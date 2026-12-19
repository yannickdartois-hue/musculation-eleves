/* eps-verif.js — « élève virtuel » : vérifie l'affichage d'une appli élève sur téléphone (12/12/2026)
   Original : mon-EPS/atelier/applis-eleves/tests/eps-verif.js (recopié dans <appli>/tests/ par synchroniser.py).

   Chaque appli a sa fiche tests/parcours.js qui appelle :
     require('./eps-verif.js').lancer({appli, url, ecrans})
   Un écran qui n'existe pas dans cette appli (séquence absente…) : aller() lance une erreur contenant « SAUTER ».
   ecrans : liste de {nom, aller: async page => {...}, principal?: 'sélecteur', max?: nb d'écrans de défilement, couche?: 'sélecteur'}
     - couche : fenêtre posée par-dessus l'écran (réglages, menu) : seuls ses boutons sont contrôlés ;
     - aller() amène la page sur l'écran voulu (clics d'élève ou état interne de l'appli) ;
     - principal : le bouton que l'élève doit voir SANS faire défiler (avertissement sinon) ;
     - max : nombre d'écrans de défilement au-delà duquel on avertit (charte : 3 par séquence).

   Sur 3 téléphones (petit Android 360 × 640, iPhone 390 × 664 avec les barres de Safari, grand 430 × 820),
   pour chaque écran :
     ERREURS (croix rouge sur GitHub) : erreur JavaScript, page plus large que l'écran, bouton dont le texte déborde,
       bouton caché par un autre élément (message, barre fixe…), étape du parcours impossible.
     AVERTISSEMENTS (rapport seulement) : texte < 13 px, bouton < 40 px de haut, élément qui dépasse à droite,
       bouton principal hors de l'écran, page trop longue.
   Résultat : tests/verif/rapport.md + une capture par écran et par téléphone (tests/verif/<téléphone>/…png),
   téléchargeables dans l'onglet Actions (« captures-eleve-virtuel »).

   En local, depuis le dossier qui contient les dépôts :
     python3 -m http.server 8830   puis   URL=http://localhost:8830/<dépôt>/ node <dépôt>/tests/parcours.js
   (CHROME=/chemin/vers/chrome pour utiliser un Chrome déjà installé ; TELS=iphone pour un seul téléphone) */
'use strict';
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW_MODULE || 'playwright');

const TELEPHONES = [
  {id:'android-360', nom:'Petit Android (360 px)', w:360, h:640},
  {id:'iphone-390', nom:'iPhone (390 px, barres Safari)', w:390, h:664},
  {id:'grand-430', nom:'Grand téléphone (430 px)', w:430, h:820},
];

/* --- contrôles exécutés dans la page --- */
function controler(opt){
  const W = innerWidth, H = innerHeight, out = {err:[], av:[], ecrans:0};
  const txt = el => (el.innerText || el.getAttribute('aria-label') || el.value || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 60);
  const visible = el => {const r = el.getBoundingClientRect(), s = getComputedStyle(el);if(!(r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05))return false;
    /* caché par un parent replié (hauteur 0, overflow hidden, <details> fermé) */
    for(let p = el.parentElement; p && p !== document.body; p = p.parentElement){const q = getComputedStyle(p);
      if(p.tagName === 'DETAILS' && !p.open && !el.closest('summary'))return false;
      if(q.overflow !== 'visible' || q.overflowY !== 'visible'){const pr = p.getBoundingClientRect();if(r.bottom <= pr.top + 1 || r.top >= pr.bottom - 1 || r.right <= pr.left + 1 || r.left >= pr.right - 1)return false}}
    return true};
  const dansDefil = el => {for(let p = el.parentElement; p && p !== document.body; p = p.parentElement){const s = getComputedStyle(p);if(/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1)return true}return false};
  /* couche active : une fenêtre ou un écran plein (fixe, grand) posé au-dessus de la page */
  let couche = document.body;
  for(const el of document.querySelectorAll('body *')){const s = getComputedStyle(el);if(s.position !== 'fixed' || !visible(el))continue;const r = el.getBoundingClientRect();
    if(r.width >= W * .9 && r.height >= H * .5 && el.querySelector('button,input,select,a'))couche = el}
  if(opt.couche && document.querySelector(opt.couche))couche = document.querySelector(opt.couche);   // fenêtre posée par-dessus (réglages…) : on ne contrôle qu'elle
  // la page déborde à droite
  if(document.documentElement.scrollWidth > W + 1)out.err.push(`La page est plus large que l'écran (${document.documentElement.scrollWidth} px pour ${W} px) : il faut défiler de côté.`);
  // longueur
  const sc = couche === document.body ? document.documentElement : couche;
  out.ecrans = Math.round(10 * Math.max(sc.scrollHeight, H) / H) / 10;
  if(opt.max && out.ecrans > opt.max)out.av.push(`Écran long : ${out.ecrans} hauteurs d'écran à faire défiler (repère : ${opt.max} au plus).`);
  // éléments qui dépassent à droite
  let n = 0;
  for(const el of couche.querySelectorAll('*')){if(n > 4)break;if(!visible(el) || el.closest('svg'))continue;const r = el.getBoundingClientRect();
    if(r.right > W + 2 && r.left < W && !dansDefil(el) && getComputedStyle(el).position !== 'fixed'){out.av.push(`Dépasse à droite de ${Math.round(r.right - W)} px : « ${txt(el)} »`);n++}}
  /* barre fixe collée en haut ou en bas de l'écran (onglets, en-tête) : elle cache normalement ce qui défile dessous */
  /* … et bouton flottant posé en bas (chrono, pouls) : ce qui passe dessous se dégage en faisant défiler ;
     on vérifie seulement, tout en bas de la page, que rien n'y reste caché */
  const barreBord = t => {for(let p = t; p && p !== document.body; p = p.parentElement){const q = getComputedStyle(p);if(q.position === 'fixed' || q.position === 'sticky'){const pr = p.getBoundingClientRect();return pr.height < H * .4 && (pr.top <= 2 || pr.bottom >= H - 2 || (q.position === 'fixed' && pr.bottom >= H - 200))}}return false};
  const cache = b => {const r = b.getBoundingClientRect();
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2]];
    const t = pts.map(([x, y]) => document.elementFromPoint(x, y));
    return t.every(e => e && e !== b && !b.contains(e) && !e.contains(b)) ? t[0] : null};
  // boutons coupés à droite par un cadre qui masque ce qui dépasse (ex. rangée de boutons sous une vidéo)
  for(const b of couche.querySelectorAll('button')){const r = b.getBoundingClientRect();if(r.width < 2 || n > 6)continue;
    for(let p = b.parentElement; p && p !== document.body; p = p.parentElement){const q = getComputedStyle(p);
      if(/(hidden|clip)/.test(q.overflowX) && r.right > p.getBoundingClientRect().right + 2 && r.left < p.getBoundingClientRect().right){out.av.push(`Bouton coupé à droite : « ${txt(b)} »`);n++;break}}}
  // boutons
  const boutons = [...couche.querySelectorAll('button,[role=button],a.bt,select,input:not([type=hidden]):not([type=file])')].filter(visible);
  let petits = [];const toasts = new Set();
  for(const b of boutons){const r = b.getBoundingClientRect();
    if(b.tagName === 'BUTTON' && b.scrollWidth > b.clientWidth + 3 && getComputedStyle(b).overflow !== 'visible')out.err.push(`Texte coupé dans le bouton « ${txt(b)} »`);
    /* liens dans le texte, petits boutons voulus par la charte (cases de la barre de progression, boutons « mini » des actions rares) : pas d'avertissement de taille */
    const inline = /lien|link|mini|sb2-c/.test(b.className) || getComputedStyle(b).display === 'inline';
    if(!inline && r.height < 40 && !b.disabled)petits.push(`« ${txt(b)} » (${Math.round(r.height)} px)`);
    // caché par un autre élément ? (seulement les boutons dans l'écran ; une barre collée au bord ne compte pas, on peut faire défiler)
    if(r.top >= 0 && r.bottom <= H && r.left >= 0 && r.right <= W && !b.disabled){const t = cache(b);
      if(t && t.closest('[id*=toast],[class*=toast]'))toasts.add(txt(t.closest('[id*=toast],[class*=toast]')));   // message temporaire : avertissement
      else if(t && !barreBord(t))out.err.push(`Bouton « ${txt(b)} » caché par « ${txt(t)} »`)}
  }
  /* tout en bas de la page : le dernier bouton ne doit pas rester sous la barre d'onglets */
  if(couche === document.body && document.documentElement.scrollHeight > H + 4){
    const y0 = scrollY;window.scrollTo({top:document.documentElement.scrollHeight, behavior:'instant'});
    for(const b of boutons){const r = b.getBoundingClientRect();if(r.top >= 0 && r.bottom <= H && !b.disabled && r.bottom > H - 140){const t = cache(b);if(t)out.err.push(`Tout en bas de la page, le bouton « ${txt(b)} » reste caché par « ${txt(t)} »`)}}
    window.scrollTo({top:y0, behavior:'instant'})}
  toasts.forEach(m => out.av.push(`Le message « ${m} » se pose sur des boutons pendant quelques secondes.`));
  if(petits.length)out.av.push(`Boutons de moins de 40 px de haut (difficiles à toucher) : ${petits.slice(0, 6).join(', ')}${petits.length > 6 ? `… (${petits.length})` : ''}`);
  // texte trop petit
  const petitsT = new Set();
  const w = document.createTreeWalker(couche, NodeFilter.SHOW_TEXT, {acceptNode:t => t.textContent.trim().length > 2 ? 1 : 2});
  for(let t; (t = w.nextNode()) && petitsT.size < 5;){const el = t.parentElement;if(!el || el.closest('svg,script,style') || !visible(el))continue;
    const f = parseFloat(getComputedStyle(el).fontSize);if(f < 13)petitsT.add(`« ${t.textContent.trim().slice(0, 40)} » (${f} px)`)}
  if(petitsT.size)out.av.push(`Texte de moins de 13 px : ${[...petitsT].join(', ')}`);
  // bouton principal visible sans défiler
  if(opt.principal){const p = document.querySelector(opt.principal);
    if(!p)out.av.push(`Bouton principal absent (${opt.principal})`);
    else{const r = p.getBoundingClientRect();if(r.bottom > H || r.top < 0)out.av.push(`Bouton principal « ${txt(p)} » hors de l'écran : il faut défiler pour le trouver.`)}}
  return out;
}

async function lancer({appli, url, ecrans, avant}){
  const base = url || process.env.URL || `http://localhost:8830/${appli}/`;
  const dossier = process.env.SORTIE || path.join(__dirname, 'verif');
  fs.rmSync(dossier, {recursive:true, force:true});fs.mkdirSync(dossier, {recursive:true});
  const navigateur = await chromium.launch(process.env.CHROME ? {executablePath:process.env.CHROME} : {});
  const tels = TELEPHONES.filter(t => !process.env.TELS || process.env.TELS.split(',').some(k => t.id.includes(k)));
  const lignes = [`# Élève virtuel · ${appli}`, '', `Version testée : ${base}`, ''];
  let nErr = 0, nAv = 0;
  const parEcran = new Map();
  for(const tel of tels){
    fs.mkdirSync(path.join(dossier, tel.id), {recursive:true});
    const ctx = await navigateur.newContext({viewport:{width:tel.w, height:tel.h}, deviceScaleFactor:2, isMobile:true, hasTouch:true, serviceWorkers:'block', locale:'fr-FR', colorScheme:'light'});
    const page = await ctx.newPage();
    let jsErr = [];
    page.on('pageerror', e => jsErr.push(String(e.message || e)));
    page.on('dialog', d => d.accept().catch(() => {}));
    await page.goto(base, {waitUntil:'load'});await page.waitForTimeout(900);
    if(avant)await avant(page);
    for(let k = 0; k < ecrans.length; k++){
      const e = ecrans[k], num = String(k + 1).padStart(2, '0'), cle = num + ' · ' + e.nom;
      if(!parEcran.has(cle))parEcran.set(cle, []);
      const r = {tel:tel.nom, err:[], av:[], ecrans:0};let saute = false;
      try{
        await e.aller(page);await page.waitForTimeout(e.attente || 350);
        if(!e.garderDefilement)await page.evaluate(() => {document.documentElement.style.scrollBehavior = 'auto';const t = document.querySelector('[id^="ecran"].ecran,.chb,.fen,.modal.on');if(t && t.scrollTop)t.scrollTop = 0;window.scrollTo({top:0, behavior:'instant'})});
        await page.waitForTimeout(400);
        const c = await page.evaluate(controler, {max:e.max, principal:e.principal, couche:e.couche});
        Object.assign(r, c);
      }catch(x){if(/SAUTER/.test(String(x.message || x)))saute = true;else r.err.push(`Étape impossible : ${String(x.message || x).split('\n')[0].slice(0, 160)}`)}
      if(saute){parEcran.get(cle).saute = true;continue}
      if(jsErr.length){r.err.push(...jsErr.map(m => `Erreur JavaScript : ${m.slice(0, 160)}`));jsErr = []}
      await page.screenshot({path:path.join(dossier, tel.id, `${num}-${e.nom.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/-+$/, '')}.png`)}).catch(() => {});
      nErr += r.err.length;nAv += r.av.length;parEcran.get(cle).push(r);
    }
    await ctx.close();
  }
  await navigateur.close();
  lignes.push(`**${nErr === 0 ? '✅ Aucune erreur' : `❌ ${nErr} erreur${nErr > 1 ? 's' : ''}`}** · ${nAv} avertissement${nAv > 1 ? 's' : ''} · ${ecrans.length} écrans × ${tels.length} téléphones`, '');
  for(const [cle, rs] of parEcran){if(!rs.length)continue;
    const pb = rs.filter(r => r.err.length || r.av.length);
    lignes.push(`## ${pb.some(r => r.err.length) ? '❌' : pb.length ? '⚠️' : '✅'} ${cle}  _(${Math.max(...rs.map(r => r.ecrans))} écran${Math.max(...rs.map(r => r.ecrans)) > 1 ? 's' : ''})_`);
    for(const r of pb){lignes.push(`- **${r.tel}**`);r.err.forEach(m => lignes.push(`  - ❌ ${m}`));r.av.forEach(m => lignes.push(`  - ⚠️ ${m}`))}
    lignes.push('');
  }
  fs.writeFileSync(path.join(dossier, 'rapport.md'), lignes.join('\n'));
  console.log(lignes.join('\n'));
  if(process.env.GITHUB_STEP_SUMMARY)try{fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignes.join('\n') + '\n')}catch(e){}
  process.exitCode = nErr ? 1 : 0;
}
module.exports = {lancer, TELEPHONES};
