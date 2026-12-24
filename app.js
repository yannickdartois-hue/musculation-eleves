/* =====================================================================
   app.js — appli élève de musculation CA5 Terminale (Lycée G. Pompidou)
   Un carnet par binôme (ou trinôme), sur le téléphone d'un des élèves.
   Contenu (ateliers, mobiles, séances, calculs) : muscu-donnees.js, le même
   fichier que l'écran de cours cycle-musculation.
   Données : sur le téléphone seulement (localStorage). Envoi : fichier JSON
   (Nuage) en fin de séance.
   ===================================================================== */
'use strict';
const CLE = 'mue-carnets', CLE_DERNIER = 'mue-dernier';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lire = (k, d) => {try{const v = localStorage.getItem(k);return v ? JSON.parse(v) : d}catch(e){return d}};
const ecrire = (k, v) => {try{localStorage.setItem(k, JSON.stringify(v));return true}catch(e){toast('Mémoire du téléphone pleine : envoie et supprime les anciens carnets.');return false}};
const jour = () => {const d = new Date();return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')};
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const num = v => {const n = parseFloat(String(v == null ? '' : v).replace(',', '.'));return isFinite(n) ? n : null};
function toast(t){const d = document.createElement('div');d.textContent = t;d.className = 'toast';d.setAttribute('role', 'status');document.querySelectorAll('.toast').forEach(x => x.remove());document.body.appendChild(d);setTimeout(() => d.remove(), arguments[1] || 2000)}   /* v2.50 : message en haut, petit, un seul à la fois (il cachait le compteur) */

/* ---------- État ---------- */
let CARNETS = lire(CLE, {});
let CLASSES = lire('mue-classes', {});   // reçues par le QR de la classe : {classe:{l:[noms], u:lien Nuage}}
let SEL = {classe:'', noms:[]};          // choix en cours pour un nouveau binôme
let B = null;          // carnet ouvert
let P = 0;             // élève qui pratique (index dans B.e)
let ONGLET = 'seance';
let FICHES_LIBRES = false;   // v2.6 : onglet Fiches consultable depuis l'accueil, sans carnet
let SEANCE = 'S1';
let DEMO = false;
/* 12/12/2026 : protéger le carnet contre l'effacement automatique du navigateur (Safari peut vider le stockage
   d'un site non installé après quelques jours sans visite). Demandé une fois par ouverture de l'appli. */
let PERSIST_DEMANDE = false;
function protegerStockage(){if(PERSIST_DEMANDE || DEMO)return;PERSIST_DEMANDE = true;try{navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {})}catch(e){}}
/* v4.0 : une phrase en tête de chaque onglet pour dire à quoi il sert */
const AIDE_ONGLET = {seance:"✏️ <b>On remplit ici pendant le cours</b> : échauffement, exercices, chrono, ressentis, coaching. Tout s'enregistre dans ton carnet.",
 charges:"⚖️ <b>Tes charges max</b> (une par atelier) et la calculette : la charge à mettre selon le %.",
 projet:"🎯 <b>À partir de la S7</b> : ton programme (mobile, exercices, séries, %). L'onglet Séance le suit ensuite.",
 carnet:"📒 <b>Lecture seule</b> : le résumé de tout ce que tu as saisi dans Séance, séance par séance. Rien à remplir ici.",
 fiches:"📖 <b>Pour consulter</b> : les 3 mobiles, les fiches des ateliers et l'échauffement.",
 envoyer:"📤 <b>En fin de séance</b> : envoie ton carnet au professeur (QR code ou fichier)."};
const ONGLETS = [['seance','🏋️','Séance'],['charges','⚖️','Charges max'],['projet','🎯','Projet'],['carnet','📒','Carnet'],['fiches','📖','Fiches'],['envoyer','📤','Envoyer']];
const SEANCES_IDS = SEANCES.map(s => s.id);
/* v2.0 : S2-S3 tests, S4 tonification, S5 volume, S6 puissance et choix, S7 projet, S8-S9 évaluation */
const MOBILE_DU_JOUR = {S4:'tonif', S5:'volume', S6:'puiss'};
const SEANCE_PROJET = 7, SEANCE_MOBILE = [4, 6], SEANCE_EVAL = 9;
/* ateliers proposés pour un mobile : le menu (charges), et en Puissance seulement les 6 ateliers poussés vite */
const dispoPour = mob => ATELIERS.filter(a => a.plio ? mob === 'puiss' : a.menu && (mob !== 'puiss' || a.puissance));   // v2.5 : saut sur box, Puissance seulement
/* 23/12/2026 : Tonification à 55 % × 17 (avant 50 % × 20 : trop de réserve, constaté par le professeur). Couple du milieu : on peut encore monter ou descendre. */
const DEF_PARAM = {tonif:{pct:55, series:3, reps:17}, volume:{pct:65, series:4, reps:12}, puiss:{pct:45, series:4, reps:5}};   // v4.1 : 1er couple (2e en Puissance)
const TEMPS = {tonif:'30 à 45 s', volume:'40 à 60 s', puiss:'15 s'};
const FORME = [[1,'😫','Très fatigué'],[2,'😕','Fatigué'],[3,'😐','Normal'],[4,'🙂','En forme'],[5,'😀','Très en forme']];

const nouvelEleve = nom => ({nom, situe:null, rm:{}, tests:{}, seances:{}, niv:{}, choix:null, echelle:{}, projet:null, afl:{rep:'', role:''}, ajust:[]});
const EL = () => B.e[P];
const autre = () => B.e.length > 1 ? B.e[(P + 1) % B.e.length] : null;
/* v6.15 : élève suivant pour les saisies (« Passer aux saisies de … ») : le prochain du binôme / trinôme qui n'est pas absent */
function autresPresents(){if(!B)return [];return B.e.map((x, k) => k).filter(k => k !== P && !absent(B.e[k]))}
function iSuivant(){if(!B || B.e.length < 2)return -1;for(let k = 1;k < B.e.length;k++){const i = (P + k) % B.e.length;if(!absent(B.e[i]))return i}return -1}
function barreTour(k, bas){const i = iSuivant();if(i < 0)return '';const ot = B.e[i];
  return `<div class="tour t${'abc'[P] || 'a'}${bas ? ' bas' : ''}"><span>✏️ Saisies de <b>${esc(prenom(EL().nom))}</b></span><button type="button" class="tour-sw" data-tour="${i}" data-tseq="${k}" aria-label="Passer aux saisies de ${esc(prenom(ot.nom))}">Passer à ${esc(prenom(ot.nom))} ▶</button></div>`}
/* v6.15 : reporter les coches d'échauffement sur le partenaire en une touche (sauf la série d'échauffement d'un exercice qu'il ne fait pas) */
function cochesPour(i){const src = (sea(EL(), SEANCE).ech || {}).wc || [], ot = B.e[i], P0 = P, n = +SEANCE.slice(1);
  let jourA = [], jourB = [];try{jourA = exosDuJour(n);P = i;jourB = exosDuJour(n)}finally{P = P0}
  const memes = jourA.length === jourB.length && jourA.every(x => jourB.includes(x));
  return src.filter(k => k.startsWith('sp:') ? jourB.includes(k.slice(3)) : k === 'P5' ? memes : true)}
/* 11/12/2026 : étapes encore à cocher par le partenaire après le report (ex. ses propres séries d'échauffement, qu'on ne lui reporte pas) */
function echManque(i){const old = P;P = i;try{const wc = (sea(B.e[i], SEANCE).ech || {}).wc || [];return partiesEch(+SEANCE.slice(1)).filter(x => !x.ok(k => wc.includes(k))).map(x => x.t)}finally{P = old}}
/* 11/12/2026 : le choix du mobile doit être justifié (quelques mots au moins) */
const justifOk = e => ((e.choix && e.choix.pourquoi) || '').replace(/\s+/g, ' ').trim().length >= 10;
function cochesAJour(i){const dst = (sea(B.e[i], SEANCE).ech || {}).wc || [];return cochesPour(i).every(k => dst.includes(k))}
function sea(e, S){e.seances[S] = e.seances[S] || {};return e.seances[S]}
function sauver(){if(!B || DEMO)return;B.maj = Date.now();CARNETS[B.id] = B;ecrire(CLE, CARNETS);signeEnreg()}
/* v1.7 : petit « ✓ Enregistré » discret après chaque saisie (rassure : pas besoin de ressaisir) */
let ENR_T = 0;
function signeEnreg(){try{let d = $('enreg');if(!d){d = document.createElement('div');d.id = 'enreg';d.setAttribute('aria-live', 'polite');d.textContent = '✓ Enregistré';document.body.appendChild(d)}
  d.classList.add('on');clearTimeout(ENR_T);ENR_T = setTimeout(() => d.classList.remove('on'), 1200)}catch(e){}}
const initiales = nom => String(nom).split(/\s+/).filter(Boolean).map(m => m[0].toUpperCase()).join('');
const prenom = nom => String(nom).split(/\s+/)[0];

/* ---------- Code secret du binôme (empreinte, jamais le code en clair) ---------- */
async function empreinte(id, code){
  try{const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mue|' + id + '|' + code));return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('')}
  catch(e){let h = 0;for(const c of 'mue|' + id + '|' + code)h = (h * 31 + c.charCodeAt(0)) | 0;return 'x' + h}
}

/* ================== Rendu général ================== */
/* v6.0 : après une action, l'élément touché reste au même endroit de l'écran (plus de saut en haut de page) */
let ANCRE = null;
function selAncre(el){if(el.id)return '#' + CSS.escape(el.id);
  const a = [...el.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('');
  return a ? el.tagName.toLowerCase() + a : null}
function rendre(){
  const y = window.scrollY, main = $('main');let anc = null;
  try{if(ANCRE && main.contains(ANCRE)){const sel = selAncre(ANCRE);if(sel)anc = {sel, top:ANCRE.getBoundingClientRect().top}}}catch(e){}
  ANCRE = null;
  if(!B){document.body.classList.remove('exo-plein');cadreEleve();$('nav').hidden = true;$('btMob').hidden = true;$('sous').textContent = 'Lycée Georges Pompidou · CA5 Terminale';$('main').innerHTML = FICHES_LIBRES ? `<button type="button" class="bt" data-act="fichesRetour" style="margin:4px 0 10px">← Retour</button>` + vueFiches() : accueil();return}
  /* v4.00 : écran d'exercice (exo.js) à la place de la séance quand une séquence « Je m'entraîne » est ouverte */
  const exo = vueExo();document.body.classList.toggle('exo-plein', !!exo);
  if(exo){$('nav').hidden = true;$('btMob').hidden = true;main.innerHTML = (DEMO ? `<div class="demo-bandeau"><span>👀 <b>Mode démo</b> : rien n'est enregistré.</span><button type="button" class="bt mini" data-act="quitterDemo">Quitter</button></div>` : '') + exo;cadreEleve();return}
  $('sous').textContent = (B.classe ? B.classe + ' · ' : '') + B.e.map(x => prenom(x.nom)).join(' & ');
  $('nav').hidden = false;$('btMob').hidden = false;
  $('nav').innerHTML = ONGLETS.map(([k, i, t]) => `<button type="button" data-onglet="${k}" class="${k === ONGLET ? 'ici' : ''}"><i>${i}</i>${t}</button>`).join('');
  const qui = `<div class="qui"><span>Qui pratique ?</span>${B.e.map((x, i) => `<button type="button" data-qui="${i}" class="${i === P ? 'ici' : ''}${B.e.length > 1 ? ' el' : ''}" style="--ce:${COUL_EL[i] || COUL_EL[0]}">${esc(prenom(x.nom))}</button>`).join('')}</div>`;
  const demo = DEMO ? `<div class="demo-bandeau"><span>👀 <b>Mode démo</b> : rien n'est enregistré.</span><button type="button" class="bt mini" data-act="quitterDemo">Quitter</button></div>` : '';
  const corps = {seance:vueSeance, charges:vueCharges, projet:vueProjet, carnet:vueCarnet, fiches:vueFiches, envoyer:vueEnvoyer}[ONGLET]();
  main.style.minHeight = main.offsetHeight + 'px';
  main.innerHTML = demo + (['seance', 'envoyer', 'charges'].includes(ONGLET) ? '' : `<p class="onglet-aide">${AIDE_ONGLET[ONGLET] || ''}</p>`) + (ONGLET === 'envoyer' || ONGLET === 'fiches' ? '' : qui) + (ONGLET === 'seance' ? repriseTests() : '') + corps;
  {const q = main.querySelector('.qui');document.documentElement.style.setProperty('--qh', (q ? q.offsetHeight : 0) + 'px')}
  cadreEleve();   /* la barre des séquences se colle sous « Qui pratique ? » */
  const bs = $('btnSeance');if(bs)EPSSeances.bouton(bs, {cle:'musculation-eleves:seance', rang:SEANCES_IDS.indexOf(SEANCE), total:SEANCES_IDS.length, texte:`<span class="se-l1">Séance ${+SEANCE.slice(1)} / ${SEANCES_IDS.length}</span><span class="se-l2">Changer <span aria-hidden="true">▾</span></span>`});
  window.scrollTo(0, y);
  if(anc){try{const n = main.querySelector(anc.sel);if(n){const d = n.getBoundingClientRect().top - anc.top;if(Math.abs(d) > 1)window.scrollBy(0, d)}}catch(e){}}
  main.style.minHeight = '';
  decouverte();
}
/* v1.7 : découverte guidée — 3 écrans, une seule fois par téléphone, à la première séance ouverte (revoir : bouton « ? ») */
const DEC_CLE = 'musculation-eleves:decouverte';
const DEC = [['✏️ Qui saisit ?', 'Touche <b>ton prénom</b> en haut (« Qui pratique ? »). Quand ton partenaire passe, touche <b>« Passer à … ▶ »</b> : chacun a ses saisies.'],
  ['🔢 Les étapes', 'La barre en haut montre les étapes de la séance. La ligne <b>« ▶ À faire »</b> te dit toujours quoi faire maintenant. À la fin d’une étape : <b>« Séquence terminée »</b>.'],
  ['📤 En fin de cours', 'En bas de la dernière étape : <b>« ▦ Montrer le QR au prof »</b>. Le prof le scanne : c’est tout. Tout est enregistré sur ce téléphone au fur et à mesure (<b>✓ Enregistré</b>).']];
let DEC_I = -1;
function decouverte(){try{if(DEMO || !B || ONGLET !== 'seance' || localStorage.getItem(DEC_CLE) || document.querySelector('.fen') || DEC_I >= 0)return}catch(e){return}
  DEC_I = 0;setTimeout(decEcran, 600)}
function decEcran(){if(document.querySelector('.fen:not(.dec)')){setTimeout(decEcran, 800);return}
  const [t, x] = DEC[DEC_I];fenetre(`<div class="dec-c"><p class="dec-n">${DEC_I + 1} / ${DEC.length}</p><h3>${t}</h3><p>${x}</p><div class="rangee"><button type="button" class="bt act pleine" data-act="decSuite">${DEC_I < DEC.length - 1 ? 'Suivant ▶' : 'C’est parti !'}</button></div>${DEC_I < DEC.length - 1 ? '<button type="button" class="lien small" data-act="decFin">Passer</button>' : ''}</div>`);
  const f = document.querySelector('#couche .fen');if(f)f.classList.add('dec')}
function decFin(){DEC_I = -1;try{localStorage.setItem(DEC_CLE, '1')}catch(e){}fermerFen()}

/* ================== Accueil ================== */
/* v6.39 : accueil allégé — le carnet du binôme en premier, en grand et en couleur ; « Nouveau binôme » replié quand un carnet existe ;
   fiches en un bouton ; mobiles, calculette, démo et « Récupérer un carnet » en petit en bas. */
let NOUV_OUVERT = false;
/* Plusieurs groupes sur le même appareil : une couleur différente par groupe (toujours la même pour un groupe donné) */
const COUL_G=["#4d7c0f", "#1d4ed8", "#c2410c"];
function coulG(id){const i=Object.keys(CARNETS).sort().indexOf(id);return COUL_G[(i<0?0:i)%COUL_G.length]}
function accueil(){
  const l = Object.values(CARNETS).sort((a, b) => (b.maj || 0) - (a.maj || 0));
  const carnets = l.length ? `<section class="acc-carnets"><h3>Ton carnet</h3>${l.map(c => `<button type="button" class="acc-carnet" style="background:${coulG(c.id)}" data-carnet="${c.id}"><span class="acc-cad" aria-hidden="true">🔒</span><span class="acc-noms">${esc(c.e.map(x => x.nom).join(' & '))}</span>${c.classe ? `<span class="acc-cl">${esc(c.classe)}</span>` : ''}</button>`).join('')}</section>` : '';
  const nouveau = l.length
    ? `<details class="carte acc-nouveau"${NOUV_OUVERT || SEL.noms.length ? ' open' : ''} ontoggle="NOUV_OUVERT=this.open"><summary>＋ Nouveau binôme</summary>${blocNouveau()}</details>`
    : `<section class="carte act"><h3>＋ Nouveau binôme</h3>${blocNouveau()}</section>`;
  return `<h2>Mon carnet de musculation</h2>${bandeauVideos()}${carnets}${nouveau}
  <button type="button" class="bt pleine acc-fiches" data-act="fichesLibres">📖 Fiches d'exercice</button>
  <div class="acc-outils"><button type="button" class="bt mini" data-act="mobiles">📋 Les 3 mobiles</button><button type="button" class="bt mini" data-act="calcLibre">🧮 Calculette</button><button type="button" class="bt mini" data-act="demo">👀 Démo</button>${window.EPSMaj && EPSMaj.forcer ? '<button type="button" class="bt mini" data-act="forcerMaj" title="Recharger la dernière version (les carnets restent)">🔄 Forcer la mise à jour</button>' : ''}</div>
  <p class="center"><button type="button" class="lien small acc-recup" data-act="importer">📥 Récupérer un carnet (nouveau téléphone)</button></p>`;
}
function blocNouveau(){
  const cl = Object.keys(CLASSES).sort();
  if(cl.length && !CLASSES[SEL.classe])SEL.classe = cl.length === 1 ? cl[0] : '';
  const pris = new Set(Object.values(CARNETS).filter(c => c.classe === SEL.classe).flatMap(c => c.e.map(x => x.nom)));
  if(!cl.length)return `<button type="button" class="bt act pleine" data-act="scanClasse">📷 Scanner le QR de la classe</button><details><summary>Pas de QR ? Écrire les noms</summary>${formNoms(cl)}</details>`;
  const choix = `${cl.length > 1 ? `<p class="small">1. Ta classe :</p><div class="chips">${cl.map(c => `<button type="button" class="${c === SEL.classe ? 'ici' : ''}" data-selclasse="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
   ${SEL.classe && !CLASSES[SEL.classe].l.length ? `<p class="alerte">Ce QR ne contient pas la liste de la classe. Demande au professeur le <b>QR d’inscription</b>, puis :</p><button type="button" class="bt act pleine" data-act="scanClasse">📷 Scanner le QR d’inscription</button><details><summary>Pas de QR ? Écrire les noms</summary>${formNoms(cl)}</details>` : ''}${SEL.classe && CLASSES[SEL.classe].l.length ? `<p class="small">${cl.length > 1 ? '2. ' : ''}Touchez vos noms (2, ou 3 pour un trinôme) :</p><div class="chips">${CLASSES[SEL.classe].l.map(n => `<button type="button" class="${SEL.noms.includes(n) ? 'ici' : ''}" data-selnom="${esc(n)}"${pris.has(n) ? ' title="déjà dans un carnet sur ce téléphone"' : ''}>${pris.has(n) ? '✓ ' : ''}${esc(n)}</button>`).join('')}</div>
   ${SEL.noms.length ? `<p><b>${esc(SEL.noms.join(' & '))}</b></p>` : ''}` : ''}<p class="small"><button type="button" class="lien small" data-act="scanClasse">📷 Rescanner le QR de la classe</button></p>`;
  return `${choix}${formNoms(cl)}`;
}
function formNoms(cl){
  return `${cl.length ? '<details><summary>Un nom manque dans la liste ?</summary>' : ''}<p class="small muted">Prénom ET nom, comme sur Pronote.</p>
   ${cl.length ? '' : `<p class="small muted">La classe n’est plus à taper : elle arrive avec le QR du professeur.</p>`}   <!-- 11/12/2026 : plus de classe tapée (erreurs « TG06 » au lieu du groupe) : le 1er QR du cours la donne -->
   <label class="ch" for="nE1">Élève (prénom et nom)</label><input type="text" id="nE1" autocomplete="off" maxlength="60"><label class="ch" for="nE2">Élève (prénom et nom)</label><input type="text" id="nE2" autocomplete="off" maxlength="60">${cl.length ? '</details>' : ''}
   <p class="small">${cl.length > 1 ? '3. ' : ''}Code secret du binôme (4 chiffres) :</p><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" id="nCode" class="code" autocomplete="off">
   <p class="small muted">Oublié ? « Code oublié ? » à l'ouverture du carnet.</p>
   <button type="button" class="bt act pleine" data-act="creer">Créer le carnet</button>`;
}
async function creer(){
  const classe = SEL.classe || ($('nClasse') ? $('nClasse').value.trim() : ''), code = $('nCode').value.trim();
  const noms = SEL.noms.concat(['nE1', 'nE2'].map(i => $(i) ? $(i).value.trim().replace(/\s+/g, ' ') : '').filter(Boolean));
  if(noms.length < 2)return toast('Choisissez les deux élèves du binôme.');
  if(noms.length > 3)return toast('3 élèves au maximum.');
  if(noms.some(n => n.split(' ').length < 2))return toast('Prénom ET nom pour chaque élève, ex. Léa MARTIN.');
  if(!/^\d{4}$/.test(code))return toast('Le code secret : 4 chiffres.');
  const id = uid();
  B = {id, v:1, app:'musculation-eleves', classe, cree:jour(), maj:Date.now(), equipe:'', listes:{}, motsClasse:[], envois:[], e:noms.map(nouvelEleve), code:await empreinte(id, code)};SEL = {classe:'', noms:[]};
  P = 0;ONGLET = 'seance';SEANCE = 'S1';sauver();ecrire(CLE_DERNIER, id);protegerStockage();rendre();window.scrollTo(0, 0);
}
function ouvrir(id){
  const c = CARNETS[id];if(!c)return;
  fenetre(`<h3>🔒 ${esc(c.e.map(x => prenom(x.nom)).join(' & '))}</h3><p>Code secret du binôme :</p><input type="password" inputmode="numeric" maxlength="4" id="oCode" class="code" autocomplete="off"><p class="small" id="oErr" style="color:var(--alerte);font-weight:700;min-height:1.4em"></p><div class="rangee"><button type="button" class="bt act" data-act="valCode" data-id="${id}">Ouvrir</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div><p class="center" style="margin-top:10px"><button type="button" class="bt" data-act="codeOubli" data-id="${id}">🔑 Code oublié ?</button></p>`);
  setTimeout(() => {const i = $('oCode');if(i)i.focus()}, 50);
}
/* Code oublié (même principe que l'appli gym) : un QR à montrer au professeur, qui le scanne et lit le code.
   Le QR porte l'empreinte du code (jamais le code) : l'outil prof retrouve le code à partir de l'empreinte. */
async function codeOubli(id){
  const c = CARNETS[id];if(!c)return;
  let svg;try{svg = svgQR(await chaineQR({a:'MUS', v:1, t:'O', c:c.classe || '', n:c.e.map(x => x.nom), i:id, h:c.code}))}catch(e){return toast('QR impossible : ' + e.message)}
  fenetre(`<h3>🔑 Code oublié</h3><p><b>Montrez ce QR au professeur</b> : il le scanne et vous dit votre code.</p><div class="qr" style="max-width:300px;margin:10px auto">${svg}</div><p class="small muted">Rien à rescanner ensuite : tapez simplement le code donné par le professeur.</p><div class="rangee"><button type="button" class="bt act" data-act="carnetCode" data-id="${id}">J'ai mon code</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>`);
}
async function validerCode(id){
  const c = CARNETS[id];if(!c)return;
  if(await empreinte(id, $('oCode').value.trim()) !== c.code){$('oErr').textContent = 'Code faux.';return}
  B = c;P = 0;reprendreTests();ONGLET = 'seance';SEANCE = seanceDuQR() || seanceEnCours();ecrire(CLE_DERNIER, id);protegerStockage();fermerFen();rendre();window.scrollTo(0, 0);proposerChrono();
}
/* 24/12/2026 : séance ouverte aujourd'hui par le QR du cours (null sinon) : c'est elle qui s'affiche à l'ouverture du carnet */
function seanceDuQR(){try{const o = window.EPSCode && EPSCode.trace && EPSCode.trace();return o && seanceById(String(o.s)) ? String(o.s) : null}catch(e){return null}}
/* 24/12/2026 : chrono gardé sur le téléphone (page rechargée, appel, appli fermée) ; proposé à la réouverture du carnet, le même jour, pendant 2 h */
const CLE_CHR = id => 'muscu-chrono-en-cours-' + id;
let CHR = null;
function garderChrono(infos){const id = B && B.id, S = SEANCE;return etat => {if(DEMO || !id)return;
  try{etat ? localStorage.setItem(CLE_CHR(id), JSON.stringify({j:jour(), t:Date.now(), S, ...infos, etat})) : localStorage.removeItem(CLE_CHR(id))}catch(e){}}}
function proposerChrono(){
  CHR = null;if(!B || DEMO)return;let o = null;
  try{o = JSON.parse(localStorage.getItem(CLE_CHR(B.id)) || 'null');if(o && (o.j !== jour() || Date.now() - o.t > 2 * 3600e3 || !seanceById(o.S))){localStorage.removeItem(CLE_CHR(B.id));o = null}}catch(e){o = null}
  if(!o)return;CHR = o;
  const l = o.type === 'b' ? o.etat.st.map((s, i) => `<li><b>${esc(prenom((B.e[i] || {}).nom || ''))}</b> · ${esc(atelier(o.ats[i]).nom)} : ${s.faites} série${s.faites > 1 ? 's' : ''} faite${s.faites > 1 ? 's' : ''}</li>`).join('')
    : `<li><b>${esc(prenom((B.e[o.P] || {}).nom || ''))}</b> · ${esc(atelier(o.at).nom)} : série ${o.etat.serie}</li>`;
  fenetre(`<h3>⏱ Un chrono était en cours</h3><ul>${l}</ul><button type="button" class="bt act pleine" data-act="chronoReprendre">Reprendre le chrono</button><button type="button" class="bt pleine" style="margin-top:8px" data-act="chronoOublier">Ne pas le reprendre</button>`);
}
function reprendreChrono(){const o = CHR;CHR = null;fermerFen();if(!o || !B)return;SEANCE = o.S;ONGLET = 'seance';rendre();
  if(o.type === 'b')return lancerBinome(o.ats, o.etat);P = o.P;lancerChrono(o.at, true, o.etat)}
function seanceEnCours(){ // première séance sans saisie, sinon la dernière
  for(const S of SEANCES_IDS)if(!B.e.some(e => (e.seances[S] && Object.keys(e.seances[S]).length) || (S === 'S2' && Object.keys(e.tests).length)))return S;
  return 'S9';
}

/* ================== QR de la classe ================== */
function b64urlToBytes(t){t = t.replace(/-/g, '+').replace(/_/g, '/');while(t.length % 4)t += '=';const b = atob(t), u = new Uint8Array(b.length);for(let i = 0;i < b.length;i++)u[i] = b.charCodeAt(i);return u}
async function decoderQR(txt){
  const m = /^MUS([01]):([A-Za-z0-9_-]+)$/.exec(String(txt || '').trim());if(!m)throw new Error('Ce QR ne vient pas des applis de musculation.');
  let bytes = b64urlToBytes(m[2]);
  if(m[1] === '1'){if(typeof DecompressionStream !== 'function')throw new Error('Téléphone trop ancien pour lire ce QR : mets-le à jour.');bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
  const o = JSON.parse(new TextDecoder().decode(bytes));if(!o || o.a !== 'MUS')throw new Error('QR non reconnu.');return o;
}
async function recevoirClasse(o){
  if(o.t === 'RM')return recevoirRM(o);
  if(o.t === 'CA')return recevoirCA(o);
  if(o.t === 'T'){   // v5.0 : QR du tirage au sort (outil prof)
    if(!B)throw new Error('Ouvre d\'abord ton carnet, puis scanne le QR du tirage.');
    const n = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');let k = 0;
    B.e.forEach(e => {const x = Object.entries(o.r || {}).find(([nom]) => n(nom) === n(e.nom));if(x){e.tirage = {l:x[1], src:'qr', date:jour()};k++}});
    if(!k)throw new Error('Ce QR ne contient pas vos noms (classe ' + (o.c || '?') + ').');
    sauver();return 'Tirage reçu pour ' + k + ' élève' + (k > 1 ? 's' : '');
  }
  if(o.t !== 'C')throw new Error('Ce n\'est pas le QR de la classe.');
  /* 11/12/2026 : QR du jour « léger » (sans liste ni lien, beaucoup plus facile à lire) → on garde la liste et le lien déjà reçus */
  const av = CLASSES[o.c] || {};CLASSES[o.c] = {l:Array.isArray(o.l) && o.l.length ? o.l : (av.l || []), u:o.u != null ? (o.u || '') : (av.u || ''), ts:o.ts || av.ts || 0, g:o.g || av.g || null};ecrire('mue-classes', CLASSES);   /* 18/12/2026 : o.g = envoi en ligne (Grist) */
  if(window.EPSCode){EPSCode.memoriserCle(o.c, o.cc);if(o.cj)await EPSCode.appliquerJour(o.c, o.cj)}
  if(!B)SEL.classe = o.c;
  /* 11/12/2026 : le QR du cours décide de la séance du jour (avant : « Revenir à la S… » restait affiché si l'élève avait déjà ouvert la séance à la main) */
  if(B && o.cj && o.cj.d === jour() && seanceById(String(o.cj.s))){SEANCE = String(o.cj.s);SEANCE_JOUR = SEANCE;SEANCE_JOUR_B = B;ONGLET = 'seance'}
  return 'Classe ' + o.c + (o.l ? ' : ' + o.l.length + ' élèves' : '') + (o.cj && o.cj.d === jour() ? ' · séance ' + o.cj.s + ' ouverte' : '');
}
/* v1.7 : QR « charges max » d'un élève, affiché par l'outil prof (fiche de l'élève) — après un téléphone oublié et un groupe recréé.
   Ne remplace une charge du carnet que si celle du prof a un historique plus long (le carnet garde ce qu'il a de plus récent). */
const rmDeCourt = a => Array.isArray(a) ? {cm:a[0], dix:a[1] || null, mode:a[2] || '', S:a[3] || '', date:a[4] || '', hist:(a[5] || []).map(h => ({cm:h[0], S:h[1] || '', date:h[2] || '', mode:h[3] || ''})), ...(a[6] ? {min:1} : {})} : a;
function recevoirRM(o){
  if(!B)throw new Error('Ouvre d\'abord ton carnet, puis scanne le QR de tes charges max.');
  const n = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const e = B.e.find(x => n(x.nom) === n(o.e));if(!e)throw new Error('Ce QR est celui de ' + o.e + ', qui n\'est pas dans ce groupe.');
  if(rmVerrou(e))throw new Error('Évaluation en cours (S9) : les charges max ne bougent plus.');
  let k = 0;Object.entries(o.rm || {}).forEach(([at, a]) => {const r = rmDeCourt(a), x = e.rm[at];if(!r || !r.cm || !atelier(at))return;
    if(!x || (r.hist || []).length > (x.hist || []).length){e.rm[at] = r;k++}});
  if(!DEMO)sauver();
  return k ? `${k} charge${k > 1 ? 's' : ''} max récupérée${k > 1 ? 's' : ''} pour ${prenom(e.nom)}` : `${prenom(e.nom)} avait déjà toutes ces charges`;
}
/* 18/12/2026 : QR « Rendre ses données » de l'outil prof (t:'CA') : nouveau téléphone ou carnet recréé.
   On ne remplace jamais ce qui est déjà dans le carnet : on complète (charges max plus complètes, séances vides, projet absent). */
function recevoirCA(o){
  if(!B)throw new Error('Ouvre d\'abord ton carnet, puis scanne le QR du prof.');
  const n = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const e = B.e.find(x => n(x.nom) === n(o.e));if(!e)throw new Error('Ce QR est celui de ' + o.e + ', qui n\'est pas dans ce groupe.');
  let r = 0, s = 0;
  if(!rmVerrou(e))Object.entries(o.rm || {}).forEach(([at, a]) => {const x = rmDeCourt(a), y = e.rm[at];if(!x || !x.cm || !atelier(at))return;if(!y || (x.hist || []).length > (y.hist || []).length){e.rm[at] = x;r++}});
  Object.entries(o.se || {}).forEach(([S, d]) => {if(!SEANCES_IDS.includes(S))return;const cur = e.seances[S];if(cur && Object.keys(cur).filter(k => k !== 'seq').length)return;
    const D = Object.assign({}, cur || {});D.exos = {};
    Object.entries(d.x || {}).forEach(([at, v]) => {if(!atelier(at))return;const z = {real:{series:v[0], reps:v[1], charge:v[2] == null ? null : v[2], niv:null, diff:false}};
      if(v[3] || v[4])z.ressenti = {note:v[3] || null, sens:v[4] || ''};if(v[5])z.rir = v[5];if(v[6])z.next = {c:v[6]};D.exos[at] = z});
    if(d.b)D.bilan = {obj:d.b[0] || '', ameliorer:d.b[1] || ''};
    e.seances[S] = D;s++});
  (o.ab || []).forEach(S => {if(SEANCES_IDS.includes(S) && !(e.seances[S] && Object.keys(e.seances[S]).length)){e.abs = e.abs || {};e.abs[S] = e.abs[S] || 'prof'}});
  if(o.pr && !(e.projet && e.projet.exos && e.projet.exos.length))e.projet = o.pr;
  if(o.ch && !(e.choix && e.choix.mob))e.choix = o.ch;
  if(o.af && !(e.afl && (e.afl.rep || e.afl.role)))e.afl = o.af;
  if(o.ec && !(e.echelle && Object.values(e.echelle).some(Boolean)))e.echelle = o.ec;
  if(!DEMO)sauver();
  return `Données de ${prenom(e.nom)} récupérées : ${r} charge${r > 1 ? 's' : ''} max, ${s} séance${s > 1 ? 's' : ''}`;
}
function carteNouveauTel(){
  if(+SEANCE.slice(1) < 4)return '';
  const L = B.e.filter(e => !absent(e, SEANCE) && !Object.keys(e.rm || {}).length);if(!L.length)return '';
  return `<section class="carte alerte-c"><p><b>📱 ${L.map(e => esc(prenom(e.nom))).join(' et ')} : aucune charge max sur ce téléphone.</b> Nouveau téléphone ? Le prof a tes données.</p>
   <button type="button" class="bt act pleine" data-act="scanRM">📷 Scanner le QR du prof</button></section>`;
}
let FLUX = null;
function scanner(traiter, titre){   // traiter(texte) → message ; par défaut : QR de la classe
  traiter = traiter || (t => decoderQR(t).then(recevoirClasse));
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)return toast('Caméra indisponible sur ce téléphone.');
  fenetre(`<h3>${titre || '📷 QR de la classe'}</h3><video playsinline muted style="width:100%;border-radius:12px;background:#000"></video><p class="small" id="scMsg">Vise le QR affiché par le professeur.</p><div id="scCons"></div><button type="button" class="bt pleine" data-act="fermerScan">Fermer</button>`);
  const v = document.querySelector('.fen video'), c = document.createElement('canvas'), x = c.getContext('2d', {willReadFrequently:true});let fini = false;
  /* 11/12/2026 (eps-lecteur.js) : caméra en haute définition, décodeur du téléphone, conseils au bout de 6 s, « Le QR ne passe pas ? » au bout de 10 s */
  const L = window.EPSLecteur, secOk = L && window.EPSCode && EPSCode.secoursPossible && EPSCode.secoursPossible();
  const stopCons = L ? L.conseils($('scCons'), {secours:secOk ? () => {arreterScan();fermerFen();EPSCode.secoursDirect()} : null}) : () => {};
  (L ? L.camera() : navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})).then(st => {if(!document.querySelector('.fen video')){st.getTracks().forEach(t => t.stop());return}FLUX = st;v.srcObject = st;v.play().catch(() => {});boucle()}).catch(e => {stopCons();$('scMsg').textContent = L ? L.erreur(e) : 'Autorise la caméra pour cette page, puis réessaie.'});
  let occupe = false;
  async function boucle(){
    if(!FLUX || !document.querySelector('.fen video')){stopCons();return}
    if(v.readyState >= 2 && !occupe){occupe = true;let txt = null;
      try{if(L)txt = await L.lire(v);else{c.width = v.videoWidth;c.height = v.videoHeight;x.drawImage(v, 0, 0);const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);txt = r && r.data}}catch(e){}
      occupe = false;
      if(txt && !fini){fini = true;Promise.resolve().then(() => traiter(txt)).then(t => {stopCons();arreterScan();fermerFen();toast('✓ ' + t);rendre()}).catch(e => {$('scMsg').textContent = e.message;setTimeout(() => fini = false, 1500)})}}
    setTimeout(boucle, 120);
  }
}
function arreterScan(){if(FLUX)FLUX.getTracks().forEach(t => t.stop());FLUX = null}

/* ================== Fenêtres ================== */
function fenetre(html){$('couche').innerHTML = `<div class="fen" data-fond><div role="dialog" aria-modal="true">${html}</div></div>`}
/* v6.9 : liste des séances : grande piste (repères cliquables) + boutons, pour l'élève qui pratique */
function ouvrirSeances(){
  const e = EL(), L = SEANCES_IDS.map(S => ({id:S, n:S, etat:e.seances[S] && Object.keys(e.seances[S]).length ? 'fait' : '', abs:absent(e, S)}));
  fenetre(`<h3>Changer de séance</h3><p class="small">Touche une séance sur la piste ou dans la liste · ✓ = remplie</p>
    ${EPSSeances.piste({rang:SEANCES_IDS.indexOf(SEANCE), seances:L, centre:SEANCE + ' / ' + L.length, attr:x => `data-seance="${x.id}"`})}
    <div class="se-grille">${L.map(x => `<button type="button" data-seance="${x.id}" class="${x.id === SEANCE ? 'ici' : ''} ${x.etat}${x.abs ? ' abs' : ''}"${x.abs ? ' title="absent(e)"' : ''}>${x.id}${x.etat ? ' ✓' : ''}</button>`).join('')}</div>
    <div class="rangee"><button type="button" class="bt" data-act="fermerFen">Fermer</button></div>`);
}
/* les repères de la piste sont dans un dessin (pas des boutons) : leur toucher est traité ici */
document.addEventListener('click', ev => {const g = ev.target.closest && ev.target.closest('.eps-se-rep[data-seance]');if(!g)return;
  fermerFen();SEANCE = g.dataset.seance;rendre();window.scrollTo(0, 0)});
function fermerFen(){arreterScan();$('couche').innerHTML = ''}
function panneauMobiles(){
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>Les 3 mobiles</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>${MOBILES_ORDRE.map(mobileHTML).join('')}
   <h4>Échelle de ressentis</h4>${echelleHTML()}<h4>Sécurité</h4><ul class="ats small">${SECU.regles.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p class="small"><b>Respiration.</b> ${esc(SECU.respiration)}</p>`);
}

/* ================== Charges : calculs ================== */
/* 12/12/2026 : ateliers 10 et 13 — si la barre triceps à vide (8 kg) est trop lourde, l'élève passe à la barre droite de 1,20 m (6 kg).
   Choix gardé par élève (e.barre) : ses tests et ses charges de séance sont calculés avec cette barre. */
const BARRE_LEGERE = {extri:'b120', pullover:'b120'};
function supDe(e, at){const a = atelier(at), b = e && e.barre && e.barre[at];return b && SUPPORTS[b] ? b : a.support}
const supT = () => T.sup || atelier(T.at).support;
function cmDe(e, at){const r = e.rm[at];return r && r.cm ? r.cm : null}
/* v2.2 : charge max avec historique (rien n'est perdu), mise à jour bloquée pendant l'évaluation (S8-S9) */
function majRM(e, at, rec){const old = e.rm[at];rec.hist = ((old && old.hist) || []).concat(old ? [{cm:old.cm, date:old.date, mode:old.mode, S:old.S || ''}] : []);e.rm[at] = rec}   // v6.4 : la séance est gardée dans l'historique
const rmVerrou = e => !!(e.seances.S9 && Object.keys(e.seances.S9).length);   // v5.0 : évaluation en S9
const MODE_RM = {test:'test', direct:'saisie directe', seance:'mise à jour en séance'};
/* estimation d'après la série réalisée + les répétitions en réserve (Brzycki prolongé à 15 répétitions au total, prudent : borne basse de la réserve).
   Seulement en Volume : en Tonification (15-20 rép.) la formule ne vaut plus, en Puissance la réserve ne dit rien. */
function suggestionRM(e, at, ex, p){
  if(!ex.real || !p || p.mob !== 'volume' || rmVerrou(e) || ex.rmNon || ex.rmMaj)return null;
  const a = atelier(at), cm = cmDe(e, at), r = ex.real, plus = {12:1, 34:3, 5:5}[ex.rir];
  if(a.type !== 'charge' || !cm || !plus || !(r.charge > 0) || r.reps < p.reps || r.l || (ex.ressenti || {}).sens === 'douleur')return null;
  const tot = r.reps + plus;if(tot > 15)return null;
  const est = Math.round(r.charge * 36 / (37 - tot) * 2) / 2;
  return est >= cm * 1.05 ? {cm, est, charge:r.charge, reps:r.reps} : null;
}
function prevuDe(e, S, at){
  const a = atelier(at);let mob, p;
  if(+S.slice(1) >= SEANCE_PROJET){const pr = e.projet;mob = pr && pr.mob;let x = pr && pr.exos.find(z => z.at === at);const sx = ((e.seances[S] || {}).exos || {})[at];if(x && sx && sx.next && sx.next.avant)x = sx.next.avant;   // v2.1 : le choix « prochaine fois » ne change pas la séance en cours
    p = x ? {pct:x.pct, series:x.series, reps:x.reps, niv:x.niv} : null}
  else{mob = MOBILE_DU_JOUR[S];p = Object.assign({}, DEF_PARAM[mob]);if(S === 'S6'){const c = MOBILES.puiss.couples[e.puissOk ? 1 : 0];p.pct = c[0];p.reps = c[1]}}
  if(!mob || !p)return null;
  if(a.type === 'variante' && p.niv == null)p.niv = e.niv[at] != null ? e.niv[at] : Math.min(1, (a.niveaux || []).length - 1);
  if(mob === 'puiss' && a.puissPct)p.pct = Math.min(a.puissPct[1], Math.max(a.puissPct[0], p.pct));   // v2.0 : fourchette propre à l'atelier
  let charge = null;
  /* 18/12/2026 (règle du prof) : si la charge visée est plus légère que la barre à vide (barre triceps 8 kg, barres droites…),
     l'élève prend la petite barre de 2 kg (haltère réglable) chargée et tenue à deux mains. */
  if(a.type === 'charge'){const cm = cmDe(e, at);if(cm){const sup = supDe(e, at), cib = cm * p.pct / 100, S0 = SUPPORTS[sup];
    if(S0 && S0.disques && S0.vide > 2 && cib < S0.vide - 0.25){charge = chargeReelle('h1', cib);if(charge){charge.petite = sup;p.sup = 'h1'}}
    else charge = chargeReelle(sup, cib)}}
  return Object.assign(p, {mob, charge});
}
function prevuTexte(a, p, bouton){
  if(!p)return '';
  const m = MOBILES[p.mob];
  /* v6.52 : le prévu en 3 chiffres (séries × rép. · charge · récup) ; matériel et série d'échauffement repliés */
  const c3 = [a.temps ? [`${p.series} × ${TEMPS[p.mob]}`, 'séries'] : [`${p.series} × ${p.reps}`, 'séries × rép.']];
  if(a.type === 'charge')c3.push(p.charge ? [fmtKg(p.charge.charge), `${p.charge.unite.replace('barre chargée', 'barre').replace('au total', 'total')} · ${p.pct} %`] : ['⚠️', 'pas de charge max']);
  else if(a.niveaux)c3.push([`Niv. ${p.niv + 1}`, 'niveau']);
  c3.push([m.recup, 'récup']);   /* 19/12/2026 : « 1 min 30 à 2 min » en toutes lettres (1'30–2' se lisait mal) */
  const ap = approche(a, p), det = [];
  if(a.type !== 'charge' && a.niveaux)det.push(`<p class="compo">Niveau ${p.niv + 1} : ${esc(a.niveaux[p.niv])}</p>`);
  if(p.charge)det.push(`<p class="compo">${esc(p.charge.compo)}</p>`);
  if(ap)det.push(`<p class="small muted">Série d'échauffement : ${esc(ap.compo)}</p>`);
  /* v6.54 : la série d'échauffement reste visible (sécurité) ; seul le détail du chargement est replié */
  /* 18/12/2026 (demande du prof) : le calcul en toutes lettres — charge max × % = charge à porter */
  let calc = '', pq = '';if(a.type === 'charge' && p.charge && B){const cm = cmDe(EL(), a.id);if(cm){const th = cm * p.pct / 100, re = p.charge.charge;
    if(p.charge.petite)calc += `<p class="alerte petite-b">🏋️ La ${esc(SUPPORTS[p.charge.petite].nom.toLowerCase())} pèse déjà <b>${fmtKg(SUPPORTS[p.charge.petite].vide)}</b> à vide : trop lourde pour toi aujourd’hui.<br>Prends la <b>petite barre de 2 kg</b> (haltère réglable), charge-la à <b>${fmtKg(re)}</b> et tiens-la <b>à deux mains</b>.</p>`;
    /* 19/12/2026 (lisibilité) : l'action d'abord ; le calcul détaillé est replié sous « Pourquoi 16 kg ? », son résumé reste visible */
    pq = `<details class="pq" data-garde="pq:${a.id}"${OUV_G.has('pq:' + a.id) ? ' open' : ''}><summary>▸ Pourquoi ${fmtKg(re)} ? <span class="pq-r">${p.pct} % de ta charge max (${fmtKg(cm)})</span></summary><p class="calc">Ta charge max : <b>${fmtKg(cm)}</b> → tu travailles à <b>${p.pct} %</b> → ${fmtKg(cm)} × ${p.pct} % = ${fmtKg(th)}<br>Tu dois donc porter <b class="calc-k">${fmtKg(re)}</b> <small>${esc(p.charge.unite)}${Math.abs(re - th) >= 0.05 ? ' · arrondi au matériel disponible' : ''}</small></p></details>`}}
  const resp = a.resp ? `<p class="resp">🫁 <b>Respiration :</b> ${esc(a.resp)}</p>` : '';   /* 18/12/2026 : respiration toujours visible */
  return `<div class="prv3">${c3.map(([v, l]) => `<span><b>${v}</b><small>${esc(l)}</small></span>`).join('')}</div>${calc}${bouton || ''}${blocEchauf(ap)}${resp}${pq}${det.length ? `<details class="mat" data-garde="mat:${a.id}"${OUV_G.has('mat:' + a.id) ? ' open' : ''}><summary>▸ Matériel</summary>${det.join('')}</details>` : ''}`;
}
/* v5.1 : vocabulaire « niveau » pour les ateliers sans charge (saut sur box) */
function varianteTxt(at, t){return atelier(at).type === 'variante' ? String(t).replace(/Couple suivant \(\+ lourd\)/, 'Niveau suivant').replace(/Couple précédent \(\+ léger\)/, 'Niveau précédent').replace(/la charge/g, 'le niveau').replace(/de charge/g, 'de niveau').replace(/charge/g, 'niveau') : t}
/* v5.1 : série d'échauffement à environ 50 % de la charge de travail, 8 répétitions */
function approche(a, p){if(!p || a.type !== 'charge' || !p.charge)return null;const r = chargeReelle(p.sup || (B ? supDe(EL(), a.id) : a.support), p.charge.charge * 0.5);if(r && r.charge >= p.charge.charge * 0.8)return null;   /* 18/12/2026 : pas de série d’approche presque aussi lourde que la série de travail (barre à vide) */
  return r ? {txt:fmtKg(r.charge) + ' × 8', compo:r.compo, ch:r.charge, sup:p.sup || (B ? supDe(EL(), a.id) : a.support)} : null}
/* 18/12/2026 (demande du prof) : la série d'échauffement montre, comme la charge de travail, le dessin de la barre et les disques de chaque côté */
function coteTxt(sup, ch){const S = SUPPORTS[sup];if(!S)return '';const d = disquesCote(sup, ch), hal = S.unite === 'par haltère' || !!S.un;
  return d.length ? `Sur chaque côté${hal && !S.un ? ' de chaque haltère' : ''} : ${d.map(x => String(x).replace('.', ',') + ' kg').join(' + ')}` : (hal ? 'Haltère' : 'Barre') + ' seule, sans disque'}
function blocEchauf(ap, sombre){if(!ap)return '';const S = SUPPORTS[ap.sup], d = S ? disquesCote(ap.sup, ap.ch) : [];
  /* 18/12/2026 (lisibilité) : une ligne ; le dessin seulement s'il y a des disques à mettre */
  const hal = S && (S.unite === 'par haltère' || !!S.un), q = !S ? '' : d.length ? d.map(x => String(x).replace('.', ',')).join(' + ') + ' kg de chaque côté' : (hal ? 'haltère seule' : 'barre seule');
  let des = '';if(d.length)try{des = dessinBarre(ap.sup, ap.ch)}catch(e){}
  return `<div class="echauf${sombre ? ' sombre' : ''}"><p class="echauf-t">🔸 Échauffement : <b class="nw">${esc(ap.txt)}</b>${q ? ` <span class="echauf-c">· ${esc(q)}</span>` : ''}</p>${des ? `<div class="echauf-d">${des}</div>` : ''}</div>`}
window.blocEchauf = blocEchauf;

/* ================== Ressentis ================== */
function vocab(e){
  const perso = Object.values(e.echelle || {}).filter(Boolean);
  return [...new Set(perso.concat(B.motsClasse || [], MOTS_DEPART))].slice(0, 14);
}
/* v6.47 : ressenti en 10 boutons visage, du vert (facile) au rouge (échec) ; texte blanc lisible (contraste ≥ 4,5) */
const COUL_R = ['#14532d','#166534','#15803d','#4d7c0f','#6b6a0a','#a16207','#b45309','#c2410c','#b91c1c','#7f1d1d'];
const couleurNote = n => COUL_R[n - 1] || '#e5e7eb';
const BOUCHE_R = ['M8 14 Q12 19 16 14','M8 14 Q12 19 16 14','M8.5 14.5 Q12 17 15.5 14.5','M8.5 14.5 Q12 17 15.5 14.5','M8.5 15 L15.5 15','M8.5 15 L15.5 15','M8 16 L10 14.5 L12 16 L14 14.5 L16 16','M8 16 L10 14.5 L12 16 L14 14.5 L16 16','M8 17 Q12 13 16 17','M8 17 Q12 13 16 17'];
const visageR = n => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="9" cy="10" r="1" fill="currentColor"/><circle cx="15" cy="10" r="1" fill="currentColor"/><path d="${BOUCHE_R[n - 1]}"/></svg>`;
function viseR(cle){const q = cle.split('.');if(q[0] !== 'exos' || !EL())return null;const p = prevuDe(EL(), SEANCE, q[1]), m = p && MOBILES[p.mob];return m ? m.ressenti : null}
function ressentiHTML(cle, r, avecSens, ferme, sansMots){
  r = r || {};
  const motChoisi = r.mot ? `<span class="chip-sel">· ${esc(r.mot)}</span>` : '';
  const sensChoisi = (avecSens && r.sens) ? `<span class="chip-sel">· ${esc(SENSATIONS.find(([k])=>k===r.sens)?.[1]||r.sens)}</span>` : '';
  const ouvert = !r.mot && !ferme; // ouvert par défaut si pas encore de mot (fermé sur la fiche d'analyse v2.1)
  const v = r.note || 0;
  const vz = viseR(cle);   /* 22/12/2026 : la zone visée ne s'affiche qu'APRÈS la réponse (avant, elle soufflait la note) */
  return `<div class="rS2 ${v ? '' : 'vide'}" role="group" aria-label="Note de ressenti de 1 à 10"><div class="rB">${ECHELLE.map(([n, t]) => {const on = n === v, c = couleurNote(n);
     return `<button type="button" class="rBt${on ? ' on' : ''}" data-rnote="${n}" data-cle="${cle}" aria-pressed="${on}" aria-label="${n} : ${esc(t)}" style="${on ? `background:${c};color:#fff;border-color:${c}` : `color:${c};border-color:${c}`}">${visageR(n)}<b>${n}</b></button>`}).join('')}</div>
   <div class="rS-l" style="${v ? `background:${couleurNote(v)};color:#fff` : ''}">${v ? `<b>${v}</b><span>${esc(ECHELLE[v - 1][1])}<small>${esc(ECHELLE[v - 1][2])}${vz ? ` · Zone visée : ${vz[0]} à ${vz[1]}` : ''}</small></span>` : `<span>Touche le visage qui correspond à ton ressenti</span>`}</div></div>
   ${!avecSens ? '' : `<details class="volet-mots"${r.sens || ferme ? '' : ' open'}>
     <summary>Ce que je sens ${sensChoisi}</summary>
     ${avecSens ? `<div class="chips">${SENSATIONS.map(([k, t]) => `<button type="button" class="${r.sens === k ? 'ici' : ''}${k === 'douleur' ? ' stop' : ''}" data-sens="${k}" data-cle="${cle}">${esc(t)}</button>`).join('')}</div>` : ''}
   </details>`}`;
}
/* cle = "chemin" dans la séance de l'élève : ex. "ech.debut" ou "exos.rowh.ressenti" ou "test.dc.premiere" */
function objetCle(cle, creer){
  const e = EL(), parts = cle.split('.');
  let o = parts[0] === 'test' ? (e.tests[parts[1]] = e.tests[parts[1]] || {ressentis:{}}).ressentis : sea(e, SEANCE);
  const reste = parts[0] === 'test' ? parts.slice(2) : parts;
  for(let i = 0;i < reste.length;i++){const k = reste[i];if(!o[k]){if(!creer)return null;o[k] = {}}o = o[k]}
  return o;
}
function apresRessenti(cle){
  const p = cle.split('.');
  if(p[0] === 'exos'){const ex = sea(EL(), SEANCE).exos[p[1]], pr = prevuDe(EL(), SEANCE, p[1]);
    if(ex && ex.ressenti && pr)majCoh(p[1])}
  sauver();
}

/* ================== Vue : séance ================== */
/* v6.0 : la séance est découpée en séquences repliables (modèle de l'appli demi-fond) :
   une seule ouverte à la fois, elle se replie quand l'élève la termine et la suivante s'ouvre.
   Chaque élève a sa propre progression (seances[S].seq). */
/* v6.57 : séance proposée à l'ouverture du carnet ; si l'élève en regarde une autre, bande orange « Revenir à … » */
let SEANCE_JOUR = null, SEANCE_JOUR_B = null;
function vueSeance(){
  const s = seanceById(SEANCE), e = EL(), n = +SEANCE.slice(1);
  if(SEANCE_JOUR_B !== B){SEANCE_JOUR = SEANCE;SEANCE_JOUR_B = B}
  /* v6.9 : sélecteur de séance « piste » : séance en cours à gauche, bouton compact à droite (la liste s'ouvre au toucher) */
  const fS = e.seances[SEANCE] && Object.keys(e.seances[SEANCE]).length;
  /* 11/12/2026 : « ✓ faite » seulement quand toutes les séquences sont terminées (avant : dès la 1re coche, alors que la séance commençait) */
  const fTout = fS && (() => {try{const fi = (e.seances[SEANCE].seq || {}).fini || {};return sequences(n).every(q => fi[q.k])}catch(_){return true}})();
  const ailleurs = SEANCE_JOUR && SEANCE !== SEANCE_JOUR ? `<div class="se-ailleurs" role="status"><span>👀 Tu regardes la <b>${SEANCE}</b></span><button type="button" data-act="seJour">↩ Revenir à la ${SEANCE_JOUR}</button><button type="button" class="lien" data-act="seIci">C'est la bonne séance</button></div>` : '';
  /* v1.6 : en-tête compact (téléphone) — « Séance n/N ✓ », le titre et 📋 Mobiles sur une seule rangée */
  const puces = ailleurs + `<div class="se-bandeau se-compact"><div class="se-tt"><b class="se-num">Séance ${n}<small> / ${SEANCES_IDS.length}</small></b>${fS ? (fTout ? '<span class="se-fait">✓ faite</span>' : '<span class="se-fait" style="color:#5b6470">en cours</span>') : absent(e, SEANCE) ? '<span class="se-fait abs">absent(e)</span>' : ''}<div class="se-l2b"><h2 class="se-h2">${esc(s.titre)}</h2>${n >= 4 ? '<button type="button" class="h2-mob se-mob" data-act="mobiles">📋 Mobiles</button>' : ''}</div></div><button type="button" id="btnSeance" class="se-bt" data-act="seancesListe" aria-label="Séance ${n} sur ${SEANCES_IDS.length} : changer de séance"></button></div>`;
  /* v6.49 : bouton « Mobiles » dans le titre (plus de bouton flottant qui cache la séance) */
  let h = puces + carteAbsence() + carteNouveauTel();
  const L = sequences(n), sq = etatSeq(e, SEANCE), ouv = seqOuverte(L, sq);
  const faitesN = L.filter(x => sq.fini[x.k]).length;
  /* charte (03/12/2026) : barre compacte commune aux applis élèves : terminé = vert ✓, en cours = bleu nuit + titre, à faire = blanc ; toucher ouvre la séquence */
  /* 11/12/2026 : « séance finie » seulement quand TOUT le binôme a fini (avant : dès que l'élève affiché avait fini) */
  if(L.length && faitesN === L.length && !qrMontre(SEANCE) && !DEMO_SANS_RAPPEL() && controleFin(SEANCE).every(c => c.abs || !c.m.length))h += `<div class="fin-rappel" role="status"><span>📤 Séance finie : ${gristDe() ? 'envoie-la au prof' : 'montre le QR au prof'}</span><button type="button" class="bt act" data-qrseance="${SEANCE}">${gristDe() ? '📤 Envoyer' : '▦ QR'}</button></div>`;
  h += `<nav class="sb2" aria-label="Séquences terminées : ${faitesN} sur ${L.length}"><div class="sbar2">${L.map((x, i) => {const fini = !!sq.fini[x.k], c = x.k === ouv;
    return `<button type="button" class="sb2-c${fini ? ' ok' : ''}${c ? ' cur' : ''}" data-seqgo="${x.k}" aria-label="Séquence ${i + 1}${fini ? ' (terminée)' : ''}">${c ? `<span class="sb2-n">${fini ? '✓' : i + 1}</span><span class="sb2-t">${esc(x.t)}</span>` : fini ? '✓' : i + 1}</button>`}).join('')}</div></nav>`;
  /* v1.7 : « À faire maintenant » — une ligne, la prochaine action de l'élève qui saisit */
  if(ouv && !absent(e, SEANCE)){const x = L.find(z => z.k === ouv), i = L.indexOf(x), b = x.bouton ? x.bouton() : {txt:'Séquence terminée', ok:true};
    const sansForme = false;   /* 18/12/2026 : état de forme du jour supprimé (simplification) */   /* v2.33 : en S1-S3 il n'y a pas de carte « état de forme » : ne plus la demander */   /* 11/12/2026 : le partenaire qui arrive en séquence 2 donne aussi son état de forme */
    const quoi = sansForme ? 'touche ton état de forme du jour' : b.faire ? b.faire : b.ok ? `c'est fait : touche « ${b.txt.replace(/^✓\s*/, '')} » en bas` : b.bloque && b.aide ? x.t + ' · ' + b.aide.replace(/<[^>]+>/g, '').replace(/^\w/, c => c.toLowerCase()) : `${x.t}${b.aide && !b.aide.startsWith('⚠️') ? ' · ' + b.aide.replace(/<[^>]+>/g, '') : ''}`;
    h += `<p class="a-faire" role="status"><b>▶ À faire · ${esc(prenom(e.nom))}</b> ${esc(quoi)}</p>`;if(sansForme && i > 0)h += carteForme()}
  L.forEach((x, i) => {
    if(ouv && x.k !== ouv)return;   /* v6.49 : seule la séquence ouverte est affichée ; la barre du haut mène aux autres */
    const fini = !!sq.fini[x.k], ouvert = x.k === ouv, st = fini ? ['fini', '✓ Terminé'] : ouvert || (x.commence && x.commence()) ? ['cours', '◐ En cours'] : ['faire', '○ À réaliser'];
    h += `<section class="seq st-${st[0]}${ouvert ? ' ouv sans-tete' : ''}" id="seq-${x.k}">${ouvert ? '' : `<button type="button" class="seq-tete" data-seq="${x.k}" aria-expanded="${ouvert}"><span class="seq-n">${fini ? '✓' : i + 1}</span><span class="seq-t"><b>Séquence ${i + 1} · ${esc(x.t)}</b><small>${st[1]}</small></span><span class="seq-ch" aria-hidden="true">${ouvert ? '▴' : '▾'}</span></button>`}`;
    if(ouvert){
      const b = x.bouton ? x.bouton() : {txt:'Séquence terminée', ok:true};
      h += `<div class="seq-corps">${barreTour(x.k)}<details class="seq-info"><summary>ℹ️ Objectif et consignes</summary><p class="seq-obj">🎯 <b>Objectif :</b> ${esc(x.obj)}</p><p class="seq-faire">👉 ${x.faire}</p><p class="small"><b>Pour valider :</b> ${esc(x.valid)}</p></details>${x.corps()}
       <div class="seq-fin">${fini ? `<p class="retour ok">✓ Séquence terminée. Tu peux encore corriger ce qu'elle contient.</p>` : `<button type="button" class="bt ${b.ok ? 'ok' : ''} pleine seq-bt" data-seqfin="${x.k}"${b.bloque ? ' disabled' : ''}${b.conf ? ` data-conf="${esc(b.conf)}"` : ''}>${b.txt}</button>${b.aide ? `<p class="${b.aide.startsWith('⚠️') ? 'retour non' : 'small muted'}">${b.aide}</p>` : ''}`}${barreTour(x.k, true)}</div></div>`;
    }
    h += '</section>';
  });
  if(L.length && (!ouv || ouv === L[L.length - 1].k))h += carteFinCours(SEANCE);
  return h;
}
/* ---------- v1.6 : fin de cours — liste de contrôle par élève + QR dans la séance (plus besoin de l'onglet Envoyer) ---------- */
const DEMO_SANS_RAPPEL = () => false;
function qrMontre(S){return (B.envois || []).some(x => String(x).startsWith(S + ' QR ') || String(x).startsWith(S + ' EN '))}
function controleFin(S){
  const n = +S.slice(1), L = sequences(n, S);
  return B.e.map(e => {if(absent(e, S))return {e, abs:true, m:[]};
    const s = e.seances[S] || {}, fini = (s.seq && s.seq.fini) || {}, m = [];
    if(!Object.keys(s).length)return {e, m:['rien de rempli']};
    const nf = L.filter(x => !fini[x.k]).map(x => L.indexOf(x) + 1);if(nf.length)m.push('séquence' + (nf.length > 1 ? 's ' : ' ') + nf.join(', ') + ' à terminer');
    if(n >= SEANCE_MOBILE[0] && Object.values(s.exos || {}).some(x => x && x.real && !repondu(x)))m.push('réponses de fin d\'exercice');
    if(n >= SEANCE_MOBILE[0] && !bilanComplet(e, S))m.push('bilan');
    return {e, m}});
}
function carteFinCours(S){
  const C = controleFin(S), ok = C.every(c => c.abs || !c.m.length), der = (B.envois || []).filter(x => String(x).startsWith(S + ' QR ') || String(x).startsWith(S + ' EN ')).slice(-1)[0];
  return `<section class="carte fin-cours${ok ? ' ok' : ''}"><h3>📤 Fin de cours · ${S}</h3><ul class="fin-l">${C.map(c => `<li class="${c.abs ? 'abs' : c.m.length ? 'non' : 'ok'}">${c.abs ? '–' : c.m.length ? '⚠️' : '✓'} <b>${esc(prenom(c.e.nom))}</b> : ${c.abs ? 'absent(e)' : c.m.length ? esc(c.m.join(' · ')) : 'tout est rempli'}${!c.abs && c.m.length && c.e !== EL() ? (() => {const i = B.e.indexOf(c.e), sq = (c.e.seances[S] || {}).seq || {}, k = (sequences(+S.slice(1)).find(x => !(sq.fini || {})[x.k]) || {}).k || (c.m.includes('réponses de fin d\'exercice') ? 'train' : '');return ` <button type="button" class="bt fin-go" data-tour="${i}" data-tseq="${k}">✏️ Compléter pour ${esc(prenom(c.e.nom))} ▶</button>`})() : ''}</li>`).join('')}</ul>
   ${ok ? '' : '<p class="small">Complète ce qui manque (30 secondes), puis montre le QR.</p>'}
   <button type="button" class="bt act pleine fin-qr" data-qrseance="${S}">${gristDe() ? '📤 Envoyer au prof' : '▦ Montrer le QR au prof'}</button>${der ? `<p class="small muted">${String(der).startsWith(S + ' EN ') ? 'Déjà envoyée' : 'QR déjà montré'} (${esc(String(der).replace(S + ' QR ', '').replace(S + ' EN ', ''))}). Recommence si le prof te le demande.</p>` : ''}</section>`;
}
function etatSeq(e, S){const s = sea(e, S);s.seq = s.seq || {fini:{}};s.seq.fini = s.seq.fini || {};return s.seq}
function seqOuverte(L, sq){if(sq.ouv !== undefined && (sq.ouv === '' || L.some(x => x.k === sq.ouv)))return sq.ouv;const x = L.find(z => !sq.fini[z.k]);return x ? x.k : ''}
/* v4.00 : réponses de fin d'exercice complètes (réserve, sensation, suite) ; un carnet d'avant avec une note sur 10 reste valable */
const repondu = x => x.rir ? !!((x.ressenti || {}).sens && (x.next || {}).c) || !!(x.ressenti || {}).note : !!(x.ressenti || {}).note;
function ressentiManquant(ids){const ex = sea(EL(), SEANCE).exos || {};return ids.filter(at => ex[at] && ex[at].real && !repondu(ex[at])).map(at => atelier(at).nom)}
function exosFaits(ids){const ex = sea(EL(), SEANCE).exos || {};return ids.filter(at => ex[at] && ex[at].real).length}
/* v6.55 : au moment où l'exercice est fait, dire de tendre le téléphone au coach (s'il est là et n'a pas encore rempli) */
function rappelCoach(at){if(document.body.classList.contains('exo-plein'))return;const ot = autre();if(+SEANCE.slice(1) < 4 || !ot || absent(ot))return;const ex = (sea(EL(), SEANCE).exos || {})[at];if(!ex || (ex.avis || {}).cle)return;
  toast('📱 Tends le téléphone à ' + prenom(ot.nom) + ' : à son tour de remplir ton coaching', 4500)}
function coachManquant(ids){if(+SEANCE.slice(1) < 4 || !autre() || absent(autre()))return [];const ex = sea(EL(), SEANCE).exos || {};return ids.filter(at => ex[at] && ex[at].real && !(ex[at].avis || {}).cle).map(at => atelier(at).nom)}
function boutonEntrainement(ids){
  const f = exosFaits(ids), r = ids.length - f, cm = coachManquant(ids);
  /* v6.55 : rappel écrit quand le coach n'a pas rempli sa partie */
  /* 11/12/2026 : la réserve et la sensation servent à comparer les mobiles en S7 : sans lui, le tableau de comparaison reste vide */
  const rm = +SEANCE.slice(1) >= 4 ? ressentiManquant(ids) : [];
  if(r <= 0 && rm.length)return {txt:'✓ J\'ai fini mes exercices', ok:true, conf:`Tu n'as pas répondu aux 3 questions pour : ${rm.join(', ')}. Elles te serviront en S7 pour choisir ton mobile. Terminer quand même ?`, aide:`⚠️ Réserve, sensation et suite à noter : ${esc(rm.join(', '))}.`};
  if(r <= 0 && cm.length)return {txt:'✓ J\'ai fini mes exercices', ok:true, conf:`Le coaching n'est pas rempli pour : ${cm.join(', ')}. Terminer quand même ?`, aide:`⚠️ Coaching à remplir par ${esc(prenom(autre().nom))} : ${esc(cm.join(', '))}.`};
  return r <= 0 ? {txt:'✓ J\'ai fini mes exercices', ok:true} : {txt:`Terminer quand même (${r} exercice${r > 1 ? 's' : ''} non fait${r > 1 ? 's' : ''})`, conf:`${r} exercice(s) ne sont pas notés comme faits. Terminer quand même ?`, aide:'Coche « Fait comme prévu » ou lance le chrono sur chaque exercice.'};
}
/* S : séance voulue (par défaut celle affichée). 24/12/2026 : elle était toujours lue sur l'écran, et l'envoi d'une S4, S5 ou S6 échouait à partir de la S7. */
function sequences(n, S = SEANCE){
  const e = EL(), L = [];
  /* Séquence 1 : échauffement (toutes les séances) */
  L.push({k:'ech', t:'Je prépare mon corps à l\'effort', obj:'Élever la température du corps, mobiliser les articulations et activer les muscles du jour pour travailler en sécurité.',
    faire:`Fais les ${partiesEch(n).length} étapes dans l'ordre et coche chacune quand elle est faite. Chacun coche sur son profil ; si vous avez fait le même échauffement, une touche reporte tes coches à ton partenaire.`,
    valid:`les ${partiesEch(n).length} étapes cochées, dont le gainage obligatoire. Le bouton s'active alors.`, commence:() => ((sea(e, S).ech || {}).wc || []).length > 0,
    corps:() => carteEchauffement(n === 1),
    bouton:() => {const P_ = partiesEch(n), wc = (sea(e, S).ech || {}).wc || [], has = k => wc.includes(k), f = P_.filter(x => x.ok(has)).length;
      return f === P_.length ? {txt:'✓ TERMINER L\'ÉCHAUFFEMENT', ok:true} : {txt:`TERMINER L'ÉCHAUFFEMENT (${f} / ${P_.length})`, bloque:true, aide:`Coche d'abord les ${P_.length} étapes.`}}});
  if(n === 1){
    L.push({k:'circuit', t:'Je découvre les ateliers', obj:'Découvrir les 14 ateliers et leur placement, sans charge lourde.', faire:'Fais le circuit avec ton binôme : lis la fiche (image ou titre), fais l\'atelier, coche-le. Puis réponds à « Je me situe ».',
      valid:'le circuit et « Je me situe » remplis.', corps:() => carteCircuit() + carteSitue(), commence:() => Object.keys(sea(e, 'S1').circuit || {}).length > 0});
  }
  if(n === 2 || n === 3){
    L.push({k:'test', t:'Je détermine mes charges de référence (10 RM)', obj:'Trouver, pour chaque atelier, la charge que tu soulèves 10 fois proprement : elle sert à calculer toutes tes charges ensuite.',
      faire:`Lis le mode d'emploi, puis fais 4 à 5 tests aujourd'hui${n === 3 ? ' : seuls les ateliers qu\'il te reste sont proposés' : ''}. Ton partenaire compte et juge.`,
      valid:'tes tests du jour enregistrés. Un test non fait reste « à rattraper » plus tard.', corps:() => carteTest(), commence:() => Object.values(e.rm).some(r => r.S === S),
      bouton:() => ({txt:'✓ J\'ai fini mes tests du jour', ok:true, faire:Object.values(e.rm).some(r => r.S === S) ? '' : 'choisis un exercice et touche « ▶ Tester »'})});   /* v2.50 : ne plus dire « c'est fait » avant tout test */
  }
  if(n >= SEANCE_MOBILE[0] && n <= SEANCE_MOBILE[1]){
    adapterListe(S);
    const mob = MOBILE_DU_JOUR[S], ids = listeDe(S);
    L.push({k:'train', t:`Je m'entraîne · ${MOBILES[mob].nom}`, obj:`Découvrir le mobile ${MOBILES[mob].nom} (${MOBILES[mob].theme.toLowerCase()}) et ressentir ses effets.`,
      faire:'Vérifie tes charges, lance le chrono (binôme ou séries), puis réponds aux 3 questions après chaque exercice (réserve, sensation, suite). Ton partenaire coache.',
      valid:'chaque exercice noté comme fait, 3 réponses données.', commence:() => exosFaits(ids) > 0,
      corps:() => carteMobile(mob) + (n === 6 ? carteNiveauPuiss() : '') + carteSansMax(S) + carteReglesListe() + carteRattrapage(ids) + listeExos(LISTES_DEFAUT[S]),
      bouton:() => boutonEntrainement(ids)});
  }
  if(n === SEANCE_PROJET)L.push({k:'choix', t:'Je choisis mon mobile et je construis mon projet', obj:'Choisir un mobile en t\'appuyant sur tes ressentis des S4 à S6, et construire ton programme.',
    faire:'Compare les 3 mobiles, choisis le tien et explique pourquoi, puis construis ton projet (3 à 6 exercices) dans l\'onglet Projet.', valid:'mobile choisi et justifié, projet construit (3 exercices au moins).',
    corps:() => carteComparer() + (e.projet && e.projet.exos.length ? `<p class="retour ok">Projet construit : ${e.projet.exos.length} exercices. <button type="button" class="lien" data-onglet="projet">le voir</button></p>` : (e.choix && e.choix.mob ? `<button type="button" class="bt act pleine" data-nouveau-projet="${e.choix.mob}" data-vers="projet">🎯 Construire mon projet</button>` : `<button type="button" class="bt act pleine" data-onglet="projet">🎯 Construire mon projet</button>`)),   /* 11/12/2026 : mobile déjà choisi ici → le projet s'ouvre directement (avant : il fallait toucher le mobile une 2e fois) */
    commence:() => !!(e.choix && e.choix.mob), bouton:() => !(e.projet && e.projet.exos.length >= 3) ? {txt:'Construis d\'abord ton projet (3 exercices au moins)', bloque:true}
      : !justifOk(e) ? {txt:(e.choix && e.choix.pourquoi) ? 'Explique un peu plus ton choix (une phrase)' : 'Écris d\'abord pourquoi tu choisis ce mobile', bloque:true} : {txt:'✓ Mon projet est prêt', ok:true}});   /* 11/12/2026 : justification obligatoire */
  if(n >= SEANCE_PROJET && n < SEANCE_EVAL){
    const pr = e.projet, ids = pr && pr.exos.length ? jourDe(e, S) : [];
    L.push({k:'train', t:'Je m\'entraîne · mon projet', obj:'Réaliser ton programme et observer si tes sensations correspondent à ton mobile.', faire:'Choisis tes 3 exercices du jour, lance le chrono, réponds aux 3 questions. Ton partenaire coache.',
      valid:'tes 3 exercices notés comme faits.', commence:() => exosFaits(ids) > 0,
      corps:() => !pr || !pr.exos.length ? (n === SEANCE_PROJET && !(e.choix && e.choix.mob)   /* 11/12/2026 : le partenaire arrivé ici par « Passer à … » n'a pas encore comparé ni justifié son choix */
          ? `<section class="carte act"><h3>🎯 Choisis d'abord ton mobile</h3><p>Compare tes 3 mobiles et dis pourquoi tu choisis le tien.</p><button type="button" class="bt act" data-seqgo="choix">Choisir mon mobile</button></section>`
          : `<section class="carte act"><h3>🎯 Construis d'abord ton projet</h3><p>3 à 6 exercices, haut et bas du corps.</p><button type="button" class="bt act" data-onglet="projet">Construire mon projet</button></section>`)
        : carteMobile(pr.mob) + carteJour(e) + carteRattrapage(ids) + listeExos(ids, true),
      bouton:() => ids.length ? boutonEntrainement(ids) : {txt:'Construis d\'abord ton projet', bloque:true}});
  }
  if(n === SEANCE_EVAL){
    const pr = e.projet, t = tirageDe(e);
    L.push({k:'train', t:'Je réalise mon évaluation', obj:'Réaliser les 3 exercices tirés au sort avec les paramètres de ton projet.', faire:'Scanne le QR du tirage, puis réalise et note chaque exercice.', valid:'les 3 exercices tirés notés comme faits.',
      commence:() => t.length > 0, corps:() => pr ? carteMobile(pr.mob) + carteTirage(e) + (t.length ? listeExos(t, true) : '') : `<p class="retour non">Pas de projet dans ce carnet.</p>`,
      bouton:() => t.length ? boutonEntrainement(t) : {txt:'Scanne d\'abord le tirage', bloque:true}});
  }
  if(n >= SEANCE_MOBILE[0]){
    L.push({k:'bilan', t:'Je fais mon bilan', obj:'Observer, analyser et réguler : savoir quoi changer la prochaine fois.',
      faire:'Réponds en touchant les choix (30 secondes). C\'est ton bilan à toi, même en binôme.', valid:'les questions OBSERVER, ANALYSER et RÉGULER remplies.',
      commence:() => !!sea(e, S).bilan,
      corps:() => carteBilan() + (n >= SEANCE_PROJET && n < SEANCE_EVAL && sea(e, S).ajust && Object.keys(sea(e, S).ajust).length ? carteAjustements() : '') + (n >= SEANCE_PROJET ? carteAnalyse() : '') + (n === SEANCE_MOBILE[1] ? carteRepere(e) : '') + (n >= 4 && n <= 8 ? carteAfl() : ''),
      bouton:() => bilanComplet(e, S) ? {txt:'✓ Valider mon bilan', ok:true} : {txt:'Valider mon bilan', bloque:true, aide:'Réponds d\'abord à chaque question.'}});
  }
  return L;
}
/* ---------- v6.0 : bilan individuel (dès la S4) ---------- */
const BILAN = [
 ['OBSERVER', 'obj', 'Mon objectif de séance est-il atteint ?', [['oui','Oui'],['partiel','En partie'],['non','Non']]],
/* 18/12/2026 (simplification voulue par le prof) : le bilan se réduit à « Objectif atteint ? » + une phrase « Ce que je change la prochaine fois ».
    Les autres questions restent ici pour lire les anciens bilans. */
 ['OBSERVER', 'cons', 'Ai-je respecté les consignes de mon mobile (répétitions, rythme, récupération) ?', [['oui','Oui'],['partiel','En partie'],['non','Non']]],
 ['ANALYSER', 'vecu', 'Mon effort était…', [['facile','Trop facile'],['adapte','Adapté'],['dur','Difficile'],['trop','Trop difficile']]],
 ['RÉGULER', 'reg', 'La prochaine fois, je…', [['garder','Garde tout pareil'],['plus','Augmente un peu'],['moins','Diminue'],['tech','Travaille d\'abord la technique']]],
 ['RÉGULER', 'sur', '… sur quoi ?', [['charge','La charge'],['reps','Les répétitions'],['series','Les séries'],['recup','La récupération']]],
 ['COACHING', 'role', 'Mon rôle pour mon partenaire aujourd\'hui', [['pareur','Pareur'],['obs','Observateur'],['coach','Coach']]]];
const bilanLib = (k, v) => {const q = BILAN.find(x => x[1] === k);return q ? ((q[3].find(c => c[0] === v) || [])[1] || '') : ''};
const bilanQs = (e, b) => BILAN.filter(q => q[1] === 'obj');
function bilanComplet(e, S){const b = (e.seances[S] || {}).bilan;return !!b && !!b.obj && (b.ameliorer || '').trim().length >= 3}
function carteBilan(){
  const e = EL(), s = sea(e, SEANCE), b = s.bilan || {}, so = seanceById(SEANCE);
  let blocPrec = '', h = '';
  bilanQs(e, b).forEach(([bloc, k, q, ch]) => {
    if(bloc !== blocPrec){h += `<p class="bil-bloc">${bloc}</p>`;blocPrec = bloc}
    h += `<p class="bti">${esc(q)}</p><div class="seg${ch.length === 3 ? ' trois' : ''}">${ch.map(([v, t]) => `<button type="button" class="${b[k] === v ? 'ici' : ''}" data-bil="${k}" data-v="${v}" aria-pressed="${b[k] === v}">${esc(t)}</button>`).join('')}</div>`;
  });
  return `<section class="carte bilan"><h3>📝 Mon bilan · ${esc(prenom(e.nom))}</h3>${h}
   <label class="ch bti" for="bilA">Ce que je change la prochaine fois</label><input type="text" id="bilA" data-biltxt="ameliorer" maxlength="90" value="${esc(b.ameliorer || '')}" placeholder="ex. je ralentis la descente">
   ${bilanComplet(e, SEANCE) ? '<p class="retour ok">✓ Bilan complet.</p>' : ''}</section>`;
}
function carteForme(){
  const s = sea(EL(), SEANCE), n = +SEANCE.slice(1);
  return `<section class="carte"><h3>Mon état de forme aujourd'hui</h3><div class="forme5">${FORME.map(([v, i, t]) => `<button type="button" class="${s.forme === v ? 'ici' : ''}" data-forme="${v}" aria-pressed="${s.forme === v}"><span aria-hidden="true">${i}</span>${t}</button>`).join('')}</div>
   ${s.forme && s.forme <= 2 ? `<p class="retour non">Séance allégée aujourd'hui : une série de moins sur chaque exercice${n >= SEANCE_PROJET ? ' (ton projet ne change pas)' : ''}.</p>` : ''}</section>`;
}
function carteEchauffement(s1){   // v3.0 : échauffement guidé en 5 parties, cases à cocher, photos repliées (modèle de l'appli athlétisme)
  const S = SEANCE, n = +S.slice(1), s = sea(EL(), S), ech = s.ech || {}, wc = ech.wc || [], has = k => wc.includes(k);
  const P = partiesEch(n), faites = P.filter(x => x.ok(has)).length;
  const carte = (id, etoile) => {const it = ECH_ITEM[id];if(!it)return '';
    return `<div class="wcard info"><img src="${imgEchauf(id)}" alt="" loading="lazy"><b>${etoile ? '★ ' : ''}${esc(it[1])}</b><span>${esc(it[2])}</span></div>`};   /* 18/12/2026 : une seule coche par étape ; les exercices servent de guide */
  const parts = P.map(x => {const ok = x.ok(has);
    return `<div class="wpart${ok ? ' on' : ''}"><button type="button" class="wpart-bt" data-wc="${x.k}" aria-pressed="${has(x.k)}"><span class="wpart-c">${ok ? '✓' : ''}</span><span><b>${esc(x.t)}</b>${n === 1 ? `<br><span class="small">${esc(x.r)}</span>` : ''}</span></button>
     <button type="button" class="wpart-min" data-wtim="${x.min * 60}" aria-label="Minuteur ${x.min} min">⏱ ${x.min}′</button>
     <details class="wdet"${OUV_ECH.has(x.k) ? ' open' : ''} data-wdet="${x.k}"><summary>Détail${x.compte ? ' · ' + x.compte(has) : ''}</summary>${n === 1 ? '' : `<p class="small"><b>${esc(x.r)}</b></p>`}${x.intro ? `<p class="small muted">${esc(x.intro)}</p>` : ''}<div class="wgrid">${x.l.map(id => typeof id === 'string' ? carte(id, (x.star || []).includes(id)) : id.html).join('')}</div></details></div>`}).join('');
  const aut = autre(), renf = renfEch();
  return `<section class="carte"><h3>🔥 Mon échauffement · ${esc(prenom(EL().nom))} · ${faites}/${P.length}</h3>
   <p class="small"><a class="lien small" href="fiche-echauffement-musculation.pdf" target="_blank" rel="noopener">📄 Fiche illustrée (PDF)</a></p>
   <div class="wtimer" id="wtimer"${WT ? '' : ' hidden'}><span id="wtt">0:00</span><button type="button" class="bt mini" data-wta="stop">Arrêter</button></div>
   ${parts}
   <details class="wdet renf"${OUV_ECH.has('renf') ? ' open' : ''} data-wdet="renf"><summary>💪 Exercices au poids du corps (facultatifs)</summary><p class="small muted">Pompes, gainage, abdominaux : en complément, si tu as le temps. Ils ne comptent pas dans les 3 étapes.</p><div class="wgrid">${renf.map(id => carte(id)).join('')}</div></details>
   <div class="rangee" style="margin-top:8px"><button type="button" class="bt mini" data-act="pouls">❤️ Prendre mon pouls</button>${ech.pouls ? `<b>${ech.pouls} puls/min</b>` : ''}</div>
   ${(() => {const ks = autresPresents();if(!ks.length)return '';
     /* v2.33 : bouton toujours visible (grisé tant que rien n'est coché), en bas de la carte, juste au-dessus de « Terminer l'échauffement » */
     if(!wc.length)return `<button type="button" class="bt pleine rep-bt" disabled>📋 Reporter mes coches à ${ks.map(k => esc(prenom(B.e[k].nom))).join(' et ')}</button><p class="small muted" style="text-align:center;margin:4px 0 0">Coche d'abord tes étapes : ton partenaire les reçoit ensuite en une touche.</p>`;   /* 11/12/2026 : en trinôme, le report va à tous les présents (avant : au suivant seulement) */
     const af = ks.filter(k => !cochesAJour(k)), noms = L => L.map(k => esc(prenom(B.e[k].nom))).join(' et ');
     if(af.length)return `<button type="button" class="bt act pleine rep-bt" data-act="copierEch" data-v="tous">📋 Reporter mes ${wc.length} coche${wc.length > 1 ? 's' : ''} à ${noms(af)}</button>`;
     return ks.map(k => {const pn = esc(prenom(B.e[k].nom)), m = echManque(k);return m.length ? `<p class="retour non rep-ok">✓ ${pn} a tes coches. Il lui reste à cocher : <b>${m.map(esc).join(', ')}</b>${m.some(x => /Spécifique/.test(x)) ? ' (séries d\'approche de ses propres exercices)' : ''}.</p>` : `<p class="retour ok rep-ok">✓ ${pn} a les mêmes coches que toi.</p>`}).join('')})()}
   </section>`;   /* v2.32 (12/12/2026) : grilles « Ressenti · début / fin » de l'échauffement (S1-S3) retirées — échelle d'effort de série inadaptée, non exploitée ; le pouls reste. Les notes déjà saisies restent dans le carnet. */
}
const ECH_ITEM = {};ECHAUF_LIB.forEach(g => g.l.forEach(x => {ECH_ITEM[x[0]] = x}));
const OUV_ECH = new Set();
const ACTIV_POUR = {act_scap:['dc','dch','rowh','rowb','pullover'], act_y:['oiseau','tirage','dm'], act_pont:['hip'], act_gm:['sdtj','rowb'], act_fente:['fentes','squath'], act_squat:['squath','sbox']};
function exosDuJour(n){const e = EL();if(n === SEANCE_EVAL)return tirageDe(e);if(n >= SEANCE_PROJET)return jourDe(e, SEANCE);if(n >= 4)return B.listes[SEANCE] || LISTES_DEFAUT[SEANCE] || [];return []}
function renfEch(){const l = ['squat','pompes_mur','pompes_step','pompes_genoux','pompes','dips','gainlat','crunch','crunch_inv','deadbug','birddog','mclimb','taps','rtwist'];
  const n = +SEANCE.slice(1), puiss = SEANCE === 'S6' || (n >= SEANCE_PROJET && EL().projet && EL().projet.mob === 'puiss');if(puiss)l.unshift('sjump');return l.filter(id => ECH_ITEM[id])}
function partiesEch(n){
  const jour = exosDuJour(n), nb = (has, l) => l.filter(has).length;
  const cardio = ['corde','jjack','genoux','talons','chasses','squatjack','burpee','fente_m','chenille','ours','crabe'];   // v5.1 : 2 au choix, renforcement facultatif
  const mob = ['mob_cheville','mob_genou','mob_hanche','mob_buste','mob_epaule','mob_poignet'];
  const act = ['act_scap','act_y','act_pont','act_gm','act_fente','act_squat'];
  const star = act.filter(k => ACTIV_POUR[k].some(a => jour.includes(a)));
  const puiss = SEANCE === 'S6' || (n >= SEANCE_PROJET && EL().projet && EL().projet.mob === 'puiss');
  const P = [
   {k:'P1', t:'1 · Cardio', min:5, r:'5 à 6 min : course ou corde à sauter, puis 2 exercices au choix', intro:'Jusqu\'à la sensation de chaleur et un léger essoufflement.' + (puiss ? ' Séance Puissance : le squat jump en mise en route.' : ''), l:(puiss ? ['sjump'] : []).concat(cardio), star:puiss ? ['sjump'] : [], compte:h => nb(h, cardio.concat('sjump')) + ' / 2 au choix', ok:h => h('P1') || nb(h, cardio.concat('sjump')) >= 2},
   {k:'P2', t:'2 · Articulaire', min:2, r:'Chevilles, genoux, hanches, buste, épaules, poignets', intro:'Dans cet ordre, de bas en haut : 10 cercles dans chaque sens.', l:mob, compte:h => nb(h, mob) + ' / 6', ok:h => h('P2') || nb(h, mob) === mob.length},
   {k:'P3', t:'3 · Activation + gainage obligatoire', min:4, r:'Gainage (planche 20 à 30 s) obligatoire, puis 3 au choix' + (star.length ? ' : les ★ préparent tes exercices du jour' : ', 10 répétitions lentes'), intro:'Obligatoire pour tous : une série de gainage (planche 20 à 30 s) pour activer la sangle abdominale, sans aller jusqu\'à la fatigue : elle doit protéger ton dos pendant les charges. Puis le placement des ateliers, sans charge.', l:['gainage'].concat(act), star:['gainage'].concat(star), compte:h => (h('gainage') ? 'gainage ✓ · ' : 'gainage à faire · ') + nb(h, act) + ' / 3 au choix', ok:h => h('P3') || (h('gainage') && nb(h, act) >= 3)}];
  /* 18/12/2026 : l'étape « Spécifique » (séries d'échauffement) sort de l'échauffement : la série d'échauffement se fait sur chaque atelier, en tête d'exercice */
  /* v6.41 : en S1 à S3, plus d'étape « Spécifique » : la série à vide se fait sur l'atelier, en séquence 2 */
  return P;
}
/* minuteur d'une partie de l'échauffement */
let WT = null;
/* v6.54 : un volet ouvert (coach, matériel) reste ouvert quand on touche un bouton dedans (l'écran est redessiné à chaque saisie) */
const OUV_G = new Set();
document.addEventListener('toggle', ev => {const d = ev.target;if(d && d.dataset && d.dataset.garde)d.open ? OUV_G.add(d.dataset.garde) : OUV_G.delete(d.dataset.garde)}, true);
function wTimer(sec){clearInterval(WT && WT.i);const fin = Date.now() + sec * 1000, el = $('wtimer');if(!el)return;el.hidden = false;
  const maj = () => {const r = Math.max(0, Math.round((fin - Date.now()) / 1000)), t = $('wtt');if(t)t.textContent = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0');
    if(r <= 0){clearInterval(WT.i);WT = null;try{navigator.vibrate && navigator.vibrate(300);const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain();o.frequency.value = 1320;g.gain.value = .3;o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime + .5)}catch(e){}
      const w = $('wtimer');if(w)w.hidden = true;toast('⏱ Temps écoulé : partie suivante')}};
  WT = {fin, i:setInterval(maj, 500)};maj();
}
/* v6.0 : le titre ouvre la même fiche que l'image */
/* v6.34 : numéro de la fiche dans la salle (1 à 17) devant le nom, pour se repérer */
const numF=id=>{const a=atelier(id);return a&&a.n?`<span class="num-f" title="Fiche n° ${a.n}">${a.n}</span>`:''};
function titreFiche(id, txt){return `<button type="button" class="titre-fiche" data-fiche="${id}">${numF(id)}${esc(txt || atelier(id).nom)}</button>`}
function vignette(id){
  const im = imgAtelier(id), a = atelier(id);
  return im ? `<button type="button" class="vign-bt" data-fiche="${id}" aria-label="Fiche : ${esc(a.nom)}"><img class="vign" src="${im}" alt="" loading="lazy"></button>`
            : `<button type="button" class="bt mini fiche-bt" data-fiche="${id}">📄 Fiche</button>`;
}
function ouvrirFiche(id){
  const a = atelier(id), im = imgAtelier(id);
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>${a.n ? a.n + '. ' : ''}${esc(a.nom)}</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>${im ? `<img class="illu" src="${im}" alt="${esc(a.nom)}">` : ''}
   <p class="small muted">${esc(a.muscles)} · ${esc(SUPPORTS[a.support].nom)}</p>${videosHTML(id)}<h4>Placement</h4><ul class="ats">${a.crit.map(c => `<li>${esc(c)}</li>`).join('')}</ul><h4>Respiration</h4><p>${esc(a.resp)}</p><h4>Sécurité</h4><p>${esc(a.secu)}</p>
   ${a.niveaux ? `<h4>Niveaux</h4><ol class="ats">${a.niveaux.map(n => `<li>${esc(n)}</li>`).join('')}</ol>` : ''}${a.moins ? `<p class="small"><b>− Plus facile.</b> ${esc(a.moins)}</p>` : ''}${a.plus ? `<p class="small"><b>+ Plus difficile.</b> ${esc(a.plus)}</p>` : ''}
   ${ficheImg(id) ? `<button type="button" class="bt pleine" data-poster="${id}" style="margin-top:10px">📖 Voir la fiche complète</button>` : ''}
   <button type="button" class="bt pleine" data-act="fermerFen" style="margin-top:10px">Fermer</button>`);
}
/* ================== v5.0 : organisation du cycle ================== */
/* 17/12/2026 (demande du prof) : en S4-S6, ne pas proposer un exercice dont un élève présent n'a pas encore de charge max.
   La liste du professeur est adaptée UNE fois (remplacement par un exercice de la même zone, avec charge max pour les deux, pas déjà fait),
   puis enregistrée comme liste du binôme : elle ne bouge plus ensuite (les séances suivantes s'appuient dessus). */
const sansMaxPour = (at, S) => atelier(at).type === 'charge' ? B.e.filter(e => !absent(e, S) && !cmDe(e, at)) : [];
/* v4.00 : un binôme qui avait déjà commencé la S5 ou la S6 avec les listes d'avant garde ces exercices (sinon ils disparaîtraient de l'écran) */
function garderListesAvant(b){if(!b || !b.e)return;b.listes = b.listes || {};['S4', 'S5', 'S6'].forEach(S => {if(b.listes[S])return;
  const faits = new Set(b.e.flatMap(e => Object.entries((e.seances[S] || {}).exos || {}).filter(([, x]) => x && x.real).map(([at]) => at)));
  if([...faits].some(at => !LISTES_DEFAUT[S].includes(at)) && [...faits].every(at => LISTES_AVANT_V4[S].includes(at)))b.listes[S] = LISTES_AVANT_V4[S].slice()})}
function adapterListe(S){
  garderListesAvant(B);
  if(!B || DEMO || S !== SEANCE || (B.listes && B.listes[S]) || !LISTES_DEFAUT[S])return;
  const base = LISTES_DEFAUT[S].slice(), avant0 = S === 'S5' ? listeDe('S4') : S === 'S6' ? listeDe('S4').concat(listeDe('S5')) : [], avant = avant0.filter(at => at !== REPERE);   /* l'exercice repère revient aux 3 séances */
  const mauvais = at => sansMaxPour(at, S).length || avant.includes(at);   // sans charge max, ou déjà fait (liste adaptée d'une séance précédente)
  if(!base.some(mauvais))return;
  const plusTard = Object.entries(LISTES_DEFAUT).filter(([k]) => +k.slice(1) > +S.slice(1)).flatMap(([, v]) => v);
  const cand = dispoPour(MOBILE_DU_JOUR[S]).filter(a => !avant.includes(a.id));   // sans charge max : seulement en dernier recours (classés en dernier)
  const l = base.slice(), rempl = [];
  base.forEach((at, i) => {if(!mauvais(at))return;const z = atelier(at).zone,rg = a => sansMaxPour(a.id, S).length * 4 + (a.zone === z ? 0 : 2) + (plusTard.includes(a.id) ? 1 : 0);
    if(!avant.includes(at) && cand.every(a => l.includes(a.id) || sansMaxPour(a.id, S).length))return;   // aucun meilleur choix : on garde celui du professeur
    const c = cand.filter(a => !l.includes(a.id)).sort((x, y) => rg(x) - rg(y));
    for(const a of c){const essai = l.slice();essai[i] = a.id;B.listes = B.listes || {};B.listes[S] = essai;
      const err = reglesListe(S).err.filter(x => !/charge max|déjà fait/.test(x));delete B.listes[S];
      if(!err.length){rempl.push([at, a.id]);l[i] = a.id;break}}});
  if(!rempl.length)return;
  B.listes = B.listes || {};B.listes[S] = l;
  if(reglesListe(S).err.some(x => !/charge max/.test(x))){delete B.listes[S];return}   // liste adaptée non conforme : on garde celle du professeur
B.listesAuto = B.listesAuto || {};B.listesAuto[S] = rempl;sauver();
}
/* 22/12/2026 : l'alerte ne parle plus que des exercices DU JOUR (avant : la liste de tous les ateliers sans charge max) ; elle est dans « À corriger avant de commencer ».
   Ici, seulement un mot si la liste a été adaptée. */
function carteSansMax(S){
  const R = (B.listesAuto || {})[S] || [];
  return R.length ? `<p class="small muted">Adapté à vos charges max : ${R.map(([a, b]) => `${esc(atelier(a).nom)} → <b>${esc(atelier(b).nom)}</b>`).join(' · ')}.</p>` : '';
}

const listeDe = S => (B.listes && B.listes[S]) || LISTES_DEFAUT[S] || [];
const dejaFait = at => at === REPERE ? false : SEANCE === 'S5' ? listeDe('S4').includes(at) : SEANCE === 'S6' ? listeDe('S4').concat(listeDe('S5')).includes(at) : false;
function reglesListe(S){
  const l = listeDe(S), err = [], ok = [];
  if(l.length < 3 || l.length > 4)err.push(`3 ou 4 exercices (vous en avez ${l.length}).`);
  const z = new Set(l.map(at => atelier(at).zone));if(!z.has('haut') || !z.has('bas'))err.push('Au moins un exercice du haut et un du bas du corps.');
  if(S === 'S5'){const d = l.filter(at => at !== REPERE && listeDe('S4').includes(at));if(d.length)err.push(`Interdit : déjà fait en S4 (${d.map(at => atelier(at).nom).join(', ')}). Changez-le.`);else ok.push(l.includes(REPERE) ? 'Exercice repère, puis des exercices nouveaux ✓' : 'Tous différents de la S4 ✓')}
  /* 11/12/2026 (demande du prof) : S4, S5 et S6 sur des ateliers tous différents ; à partir de la S7, choix libre */
  if(S === 'S6'){const av = listeDe('S4').concat(listeDe('S5')), d = l.filter(at => at !== REPERE && av.includes(at));if(d.length)err.push(`Interdit : déjà fait en S4 ou S5 (${d.map(at => atelier(at).nom).join(', ')}). Changez-le.`);else ok.push(l.includes(REPERE) ? 'Exercice repère, puis des exercices nouveaux ✓' : 'Tous différents de la S4 et de la S5 ✓')}
  /* en S4 et S5 : garder assez d'ateliers de Puissance (au moins 3, dont un du haut et un du bas) pour pouvoir faire la S6 */
  if(S === 'S4' || S === 'S5'){const pris = new Set(l.concat(S === 'S5' ? listeDe('S4') : [])), r6 = dispoPour('puiss').filter(a => a.id === REPERE || !pris.has(a.id)), zz = new Set(r6.map(a => a.zone));
    if(r6.length < 3 || !zz.has('haut') || !zz.has('bas'))err.push(`Il ne resterait plus assez d’exercices de Puissance pour la S6 (il en faut 3 nouveaux, dont un du haut du corps). Gardez pour la S6 au moins un de ceux-ci : ${dispoPour('puiss').filter(a => a.zone === 'haut' && a.id !== REPERE && l.includes(a.id)).map(a => a.nom).join(', ')}.`)}
  B.e.forEach(e => {const sans = l.filter(at => atelier(at).type === 'charge' && !cmDe(e, at));if(sans.length)err.push(`${prenom(e.nom)} n'a pas de charge max sur : ${sans.map(at => atelier(at).nom).join(', ')}.`)});
  return {err, ok};
}
/* v2.33 : S4 à S6 — expliquer d'où viennent les exercices du jour et comment en changer */
/* 18/12/2026 (demande du prof) : changer un exercice et en ajouter un 4e, en boutons visibles sous les exercices (avant : cachés dans « pourquoi ceux-là ? ») */
function boutonsListe(ids){const finis = ids.every(at => etatBin(at).tous), plein = ids.length >= 4;
  return `<div class="liste-bt">${finis && !plein ? '<p class="retour ok">✓ Vos exercices sont faits. Il reste du temps ? Ajoutez-en un 4e.</p>' : ''}
   <div class="rangee">${plein ? '' : `<button type="button" class="bt ${finis ? 'act' : ''}" data-act="ajouterExo">＋ Ajouter un exercice</button>`}<button type="button" class="bt" data-act="changerListe">🔄 Changer un exercice</button></div>
   ${plein ? '<p class="small muted">4 exercices : c’est le maximum pour une séance.</p>' : '<p class="small muted">Un exercice fait aujourd’hui ne pourra plus être choisi en S4, S5 et S6, sauf l’exercice repère (${esc(atelier(REPERE).nom.toLowerCase())}).</p>'}</div>`}
function choixExosHTML(){
  const S = SEANCE, auto = !!(B.listesAuto && B.listesAuto[S]), perso = !!(B.listes && B.listes[S]) && !(B.listesAuto && B.listesAuto[S]), av = S === 'S5' ? 'de la S4' : S === 'S6' ? 'de la S4 et de la S5' : '';
  return `<details class="choix-exos"><summary>📋 ${perso ? 'Exercices choisis par votre binôme' : auto ? 'Exercices adaptés à vos charges max' : 'Exercices proposés par ton professeur'} : <u>pourquoi ceux-là ?</u></summary><ul class="ats small">
   <li>${perso ? 'Votre binôme a modifié la liste proposée par le professeur.' : auto ? 'La liste du professeur a été adaptée : un exercice sans charge max pour l’un de vous a été remplacé par un exercice de la même zone.' : 'Ton professeur propose 3 exercices : au moins un pour le <b>haut</b> et un pour le <b>bas du corps</b>.'}</li>
   <li>Le binôme peut <b>en changer</b>, en gardant : 3 ou 4 exercices, au moins un du haut et un du bas, et une charge max pour chacun de vous deux.</li>
   ${av ? `<li>Ils doivent être <b>différents ${av}</b>, sauf l’<b>exercice repère</b> (${esc(atelier(REPERE).nom.toLowerCase())}) : le même aux 3 séances, pour comparer les mobiles.</li>` : `<li>Les exercices de la S4, de la S5 et de la S6 seront différents, sauf l’<b>exercice repère</b> (${esc(atelier(REPERE).nom.toLowerCase())}), pour comparer les mobiles.</li>`}
   <li>Chaque exercice se fait avec les réglages du mobile du jour (séries, répétitions, % de ta charge max).</li></ul>
   <button type="button" class="bt mini" data-act="changerListe">Changer un exercice</button></details>`;
}
function carteReglesListe(){const r = reglesListe(SEANCE);
  return r.err.length ? `<section class="carte alerte-c"><h3>⚠️ À corriger avant de commencer</h3><ul class="ats small">${r.err.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${r.err.some(t => /charge max/.test(t)) ? '<p class="small">Change l’exercice, ou trouve la charge : onglet <b>Charges max</b> → test 10 RM (5 min environ).</p>' : ''}<button type="button" class="bt act" data-act="changerListe">Changer les exercices</button></section>` : r.ok.length ? `<p class="retour ok">${r.ok.map(esc).join(' · ')}</p>` : ''}
/* S6 : niveau de puissance (découverte pour tous, confirmé débloqué par le professeur avec son QR) */
function carteNiveauPuiss(){
  const e = EL(), c = MOBILES.puiss.couples;
  return `<section class="carte"><h3>⚡ Mon niveau en Puissance · ${esc(prenom(e.nom))}</h3><div class="chips"><span class="chip-niv${e.puissOk ? '' : ' ici'}">Découverte · ${coupleTxt(c[0])}</span><span class="chip-niv${e.puissOk ? ' ici' : ''}">${e.puissOk ? '✓' : '🔒'} Confirmé · ${coupleTxt(c[1])}, puis ${coupleTxt(c[2])}</span></div>
   <p class="small">${e.puissOk ? 'Niveau confirmé validé par ton professeur.' : 'Tout le monde commence en découverte : trajet parfait d\'abord, puis vitesse. Le niveau confirmé se débloque sur avis du professeur.'}</p>${e.puissOk ? '' : '<button type="button" class="bt mini" data-act="debloquerPuiss">Le professeur débloque (QR)</button>'}</section>`;
}
/* Chantier 9 : plus de code tapé. Le professeur montre le QR « Niveau confirmé » (classe + jour, signé avec la clé de la classe). */
async function validerPuiss(t){
  const S = ' Demande au professeur d\'afficher le QR « Niveau confirmé » du jour.';
  let o;try{o = await decoderQR(t)}catch(e){throw new Error('Ce QR n\'est pas un QR de musculation.' + S)}
  if(o.t !== 'P')throw new Error('Ce n\'est pas le QR « Niveau confirmé ».' + S);
  const c = B.classe || '';
  if(o.c !== c)throw new Error('Ce QR est celui de la classe ' + o.c + ', pas de la tienne (' + c + ').' + S);
  if(o.d !== EPSCode.jour())throw new Error('Ce QR n\'est pas celui d\'aujourd\'hui. Vérifie aussi la date du téléphone.' + S);
  const cle = (EPSCode.cleDe && EPSCode.cleDe(c)) || '';
  if(!cle)throw new Error('Scanne d\'abord le QR de la classe, puis ce QR.');
  let ok = false;try{ok = String(o.k) === await EPSCode.code(cle, c, o.d, 'PUISS')}catch(e){}
  if(!ok)throw new Error('Ce QR ne permet pas de débloquer le niveau (abîmé ou modifié).' + S);
  EL().puissOk = jour();sauver();rendre();return '⚡ Niveau confirmé débloqué pour ' + prenom(EL().nom);
}
function debloquerPuiss(){
  fenetre(`<h3>⚡ Niveau confirmé · ${esc(prenom(EL().nom))}</h3><p>Le professeur affiche le <b>QR « Niveau confirmé »</b> : scanne-le pour débloquer le niveau.</p>
   <div class="rangee"><button type="button" class="bt act" data-act="${DEMO ? 'valPuiss' : 'scanPuiss'}">📷 Scanner le QR du professeur</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>`);
}
/* S7-S8 : 3 exercices du projet par séance */
function jourDe(e, S){
  const pool = ((e.projet && e.projet.exos) || []).map(x => x.at), s = sea(e, S);
  if(s.jour && s.jour.length && s.jour.every(at => pool.includes(at)))return s.jour;
  const faitsS7 = Object.keys((e.seances.S7 || {}).exos || {}).filter(at => e.seances.S7.exos[at].real);
  const ord = S === 'S8' ? pool.filter(at => !faitsS7.includes(at)).concat(pool.filter(at => faitsS7.includes(at))) : pool;
  const r = [], zones = z => ord.find(at => atelier(at).zone === z && !r.includes(at));
  ['haut', 'bas'].forEach(z => {const at = zones(z);if(at && r.length < 3)r.push(at)});
  ord.forEach(at => {if(r.length < 3 && !r.includes(at))r.push(at)});
  return r;
}
function carteJour(e){
  const pool = e.projet.exos.map(x => x.at), j = jourDe(e, SEANCE), z = new Set(j.map(at => atelier(at).zone));
  const ok = j.length === 3 && z.has('haut') && z.has('bas');
  return `<section class="carte"><h3>Mes 3 exercices aujourd'hui · ${esc(prenom(e.nom))}</h3><p class="small muted">Choisis 3 exercices de ton projet${SEANCE === 'S8' ? ' (les mêmes qu\'en S7 ou d\'autres : le tirage de la S9 se fait parmi les exercices de ton projet travaillés depuis la S4)' : ''}.</p>
   <div class="chips">${pool.map(at => `<button type="button" class="${j.includes(at) ? 'ici' : ''}" data-jour="${at}">${j.includes(at) ? '✓ ' : ''}${esc(atelier(at).nom)}</button>`).join('')}</div>
   ${ok ? '' : `<p class="retour non">${j.length !== 3 ? '3 exercices exactement.' : 'Au moins un du haut et un du bas du corps.'}</p>`}</section>`;
}
/* S9 : exercices tirés au sort par l'outil prof (QR du tirage), ou recopiés à la main */
/* 11/12/2026 : exercices du projet travaillés de la S4 à la S8 (même règle que le tirage de l'outil prof) */
const realisesProjet = e => {const pj = ((e.projet || {}).exos || []).map(x => x.at);return [...new Set(['S4', 'S5', 'S6', 'S7', 'S8'].flatMap(S => Object.entries((e.seances[S] || {}).exos || {}).filter(([, x]) => x.real).map(([at]) => at)))].filter(at => !pj.length || pj.includes(at))};
const tirageDe = e => (e.tirage && e.tirage.l) || [];
function carteTirage(e){
  const t = tirageDe(e), r = realisesProjet(e);
  if(t.length)return `<section class="carte act"><h3>🎲 Mes 3 exercices tirés au sort</h3><p>${t.map(at => `<b>${esc(atelier(at).nom)}</b>`).join(' · ')}</p><p class="small muted">${e.tirage.src === 'qr' ? 'Reçu par le QR du professeur.' : 'Recopié à la main.'} <button type="button" class="lien" data-act="refaireTirage">corriger</button></p></section>`;
  return `<section class="carte act"><h3>🎲 Tirage au sort de l'évaluation</h3><p>Scanne le <b>QR du tirage</b> affiché par le professeur.</p><button type="button" class="bt act pleine" data-act="scanClasse">📷 Scanner le QR du tirage</button>
   <details style="margin-top:8px"><summary class="small">Pas de caméra ? Recopie les 3 exercices annoncés</summary><div class="chips">${r.map(at => `<button type="button" class="${(e.tirageMan || []).includes(at) ? 'ici' : ''}" data-tman="${at}">${esc(atelier(at).nom)}</button>`).join('')}</div>${r.length ? '' : '<p class="small muted">Aucun exercice du projet travaillé (S4 à S8) dans ce carnet.</p>'}
   <button type="button" class="bt mini" data-act="valTirage">Valider ces 3 exercices</button></details></section>`;
}
/* v4.0 : chrono binôme */
function exosEleve(e){const n = +SEANCE.slice(1);if(n === SEANCE_EVAL)return tirageDe(e);if(n >= SEANCE_PROJET)return jourDe(e, SEANCE);return B.listes[SEANCE] || LISTES_DEFAUT[SEANCE] || []}
let LEG_ATS = null;
const DEMO_TEST = () => navigator.webdriver === true;   /* pas de légende pendant les tests automatiques */
const memeExo = () => +SEANCE.slice(1) < SEANCE_PROJET;   /* 18/12/2026 (demande du prof) : jusqu'à la S7, les deux du binôme font le même exercice ensemble */
function choixBinome(pref){
  if(memeExo()){const l0 = exosEleve(B.e[0]), l1 = exosEleve(B.e[1]), comm = l0.filter(at => l1.includes(at));
    if(pref && comm.includes(pref))return lancerBinome([pref, pref]);
    const s0 = sea(B.e[0], SEANCE).exos || {}, def = comm.find(at => !(s0[at] && s0[at].real)) || comm[0];
    if(comm.length)return fenetre(`<div class="rangee" style="justify-content:space-between"><h3>⏱ Chrono binôme</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>
     <p class="small">Vous faites le même exercice. ${esc(prenom(B.e[0].nom))} commence.</p><label class="ch">Exercice</label><select id="cbm">${comm.map(at => `<option value="${at}"${at === def ? ' selected' : ''}>${esc(atelier(at).nom)}${s0[at] && s0[at].real ? ' ✓ fait' : ''}</option>`).join('')}</select>
     <button type="button" class="bt act pleine" data-act="goBinome" style="margin-top:12px">▶ Lancer</button>`)}   /* v2.65 : pref = exercice touché (bouton ⏱ Chrono d'une fiche), pré-choisi pour l'élève en cours */
  const opt = (e, i) => {const l = exosEleve(e), s = sea(e, SEANCE).exos || {}, def = (pref && i === P && l.includes(pref)) ? pref : l.find(at => !(s[at] && s[at].real)) || l[0];
    if(!l.length)return `<p class="retour non">${esc(prenom(e.nom))} n'a pas encore d'exercices pour cette séance${+SEANCE.slice(1) >= SEANCE_PROJET ? ' (projet à construire dans l\'onglet Projet)' : ''}.</p>`;
    return `<label class="ch">${esc(prenom(e.nom))}</label><select id="cb${i}">${l.map(at => `<option value="${at}"${at === def ? ' selected' : ''}>${esc(atelier(at).nom)}${s[at] && s[at].real ? ' ✓ fait' : ''}</option>`).join('')}</select>`};
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>⏱ Chrono binôme</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>
   <p class="small">Choisissez l'exercice de chacun. ${prenom(B.e[0].nom)} commence.</p>${B.e.slice(0, 2).map(opt).join('')}
   ${B.e.slice(0, 2).every(e => exosEleve(e).length) ? `<button type="button" class="bt act pleine" data-act="goBinome" style="margin-top:12px">▶ Lancer</button>` : pref ? `<button type="button" class="bt act pleine" style="margin-top:12px" data-x="seul" data-at="${pref}">▶ Chrono pour ${esc(prenom(EL().nom))} seul(e)</button>` : ''}`);   /* v4.00 : plus d'impasse quand le partenaire n'a pas encore de projet */
}
function lancerBinome(force, etat){
  const ats = Array.isArray(force) ? force : $('cbm') ? [$('cbm').value, $('cbm').value] : [$('cb0').value, $('cb1').value];
  if(window.EPSSifflet && EPSSifflet.choix() === null)return EPSSifflet.demander(() => lancerBinome(ats, etat));
  /* 19/12/2026 (lisibilité) : au tout premier chrono sur ce téléphone, le code des couleurs expliqué une fois */
  if(!etat && !lire('mue-legende', false) && !DEMO_TEST()){LEG_ATS = ats;return fenetre(`<h3>⏱ Les couleurs du chrono</h3>
    <ul class="leg"><li><span class="lg" style="background:#1d4ed8"></span><b>${esc(prenom(B.e[0].nom))}</b> : cadre bleu</li><li><span class="lg" style="background:#c2410c"></span><b>${esc(prenom((B.e[1] || {}).nom || ''))}</b> : cadre orange</li>
     <li><span class="lg" style="background:#12222b"></span>Foncé : tu prépares ta charge</li><li><span class="lg" style="background:#15803d"></span>Vert : tu fais ta série</li><li><span class="lg" style="background:#b91c1c"></span>Rouge : tu récupères</li></ul>
    <button type="button" class="bt act pleine" data-act="legendeOk">J'ai compris</button>`)}
  const E2 = B.e.slice(0, 2);fermerFen();
  const P = E2.map((e, i) => {const at = ats[i], a = atelier(at), p = prevuDe(e, SEANCE, at) || {}, M = MOBILES[p.mob] || {};
    const ch = p.charge && p.charge.charge ? fmtKg(p.charge.charge) : (a.niveaux && p.niv != null ? 'Niv. ' + (p.niv + 1) : '');
    const ap = approche(a, p);return {echCh:ap ? ap.ch : null, rappelHtml:rappelListe(p.mob), echaufHtml:blocEchauf(ap, true), prenom:prenom(e.nom), nom:a.nom, img:imgAtelier(at), mob:p.mob, mobNom:M.nom, bloque:p.mob === 'volume' || p.mob === 'puiss', approche:ap ? ap.txt : '', rappel:rappelMobile(p.mob), compo:p.charge ? p.charge.compo : '', series:p.series || 3, reps:p.reps || 10, temps:!!a.temps, chargeTxt:ch, recupS:M.recupS || 90, cle:POINT_CLE[at] || '', crit:a.crit || [], resp:a.resp || '', at, sup:p.sup || supDe(e, at), charge:p.charge && p.charge.charge ? p.charge.charge : null}});
  /* v2.60 : barre / haltères partagés — même suivi que dans le test 10 RM (B.barres) */
  const barre = i => {const q = P[i], b = q.sup && B.barres && B.barres[q.at];return b && b.sup === q.sup && Date.now() - b.t < 3 * 3600e3 ? b : null};
  const onSerie = i => {const q = P[i];if(q.charge == null || !q.sup)return;B.barres = B.barres || {};B.barres[q.at] = {ch:q.charge, sup:q.sup, el:i, t:Date.now()};sauver()};
  MinuteurM.binome(P, {barre, onSerie, etat, garder:garderChrono({type:'b', ats}), onFin:r => {
    E2.forEach((e, i) => {const at = ats[i], s = sea(e, SEANCE);s.exos = s.exos || {};const x = s.exos[at] = s.exos[at] || {}, p = prevuDe(e, SEANCE, at);
      if(r.faites[i] > 0)x.real = {series:r.faites[i], reps:p ? p.reps : 10, charge:p && p.charge ? p.charge.charge : null, niv:p ? p.niv : null, diff:!!(p && r.faites[i] !== p.series), ...repsFaites(r.reps && r.reps[i])};
      if(r.cle[i]){x.avis = x.avis || {signes:[], conseil:''};x.avis.par = E2[1 - i].nom;x.avis.cle = r.cle[i]}});
    sauver();rendre();if(!document.body.classList.contains('exo-plein'))toast('Enregistré pour vous deux : répondez aux questions.')}});
}
/* v6.0 : rappel court des attendus du mobile, affiché pendant le chrono */
/* 18/12/2026 (demande du prof) : dans le chrono, le rappel du mobile en liste à points, plus lisible qu'une longue phrase */
function rappelListe(mob){const M = MOBILES[mob];if(!M)return '';
  let L = M.exec.split(/\s*;\s*/);if(L.length === 1)L = M.exec.split(/\s*,\s*/);
  L = L.map(x => x.charAt(0).toUpperCase() + x.slice(1));if(!/récup/i.test(M.exec))L.push('Récup : ' + M.recup);
  return `<b class="rap-t">📋 ${esc(M.nom)} (${esc(M.theme.toLowerCase())})</b><ul>${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`}
function rappelMobile(mob){const M = MOBILES[mob];return M ? `${M.nom} (${M.theme.toLowerCase()}) : ${M.exec.charAt(0).toLowerCase() + M.exec.slice(1)} · récup ${M.recup}` : ''}
/* v2.12 : chrono des séries (minuteur.js) : temps de travail, récupération du mobile, dessin, point clé pour le coach */
/* 22/12/2026 : répétitions réellement faites → l = détail par série, reps = moyenne arrondie (ce que lisent les autres écrans) ; rien si tout a été fait */
function repsFaites(l){return l && l.length ? {l:l.slice(), reps:Math.round(l.reduce((a, b) => a + b, 0) / l.length), diff:true} : {}}
const reelDetail = r => r.l ? `${r.series} séries : ${r.l.join(' · ')}` : `${r.series} séries × ${r.reps}`;
function lancerChrono(at, seul, etat){
  /* v2.65 : partenaire présent → le chrono binôme (les deux élèves à l'écran), exercice déjà choisi ; seul → chrono des séries */
  if(!seul && B.e.length > 1 && P < 2 && B.e.slice(0, 2).every(x => !absent(x)) && window.MinuteurM && MinuteurM.binome)return choixBinome(at);
  const e = EL(), a = atelier(at), p = prevuDe(e, SEANCE, at);if(!p)return toast('Pas de paramètres prévus pour cet exercice.');
  const M = MOBILES[p.mob] || {}, aut = autre();
  const ch = p.charge && p.charge.charge ? fmtKg(p.charge.charge) : (a.type === 'variante' && a.niveaux && p.niv != null ? 'Niv. ' + (p.niv + 1) : '');
  if(window.EPSSifflet && EPSSifflet.choix() === null)return EPSSifflet.demander(() => lancerChrono(at, seul, etat));
  MinuteurM.ouvrir({etat, garder:garderChrono({type:'s', at, P}), at, nom:a.nom, img:imgAtelier(at), mob:p.mob, mobNom:M.nom, rappel:rappelMobile(p.mob), rappelHtml:rappelListe(p.mob), series:p.series, reps:p.reps, temps:!!a.temps, chargeTxt:ch,
    recupS:M.recupS || 90, echaufHtml:blocEchauf(approche(a, p), true), approche:(approche(a, p) || {}).txt || '', cle:POINT_CLE[at] || '', crit:a.crit || [], resp:a.resp || '', eleve:prenom(EL().nom), partenaire:aut ? prenom(aut.nom) : '',
    onFait:l => {const b = document.createElement('button');b.type = 'button';b.dataset.fait = at;b.hidden = true;document.body.appendChild(b);b.click();b.remove();
      if(l){Object.assign(exoCourant(at).real, repsFaites(l));sauver();rendre()}}});
}

/* v6.18 : vidéos des exercices (media/), gardées sur le téléphone comme en gym : bouton « Télécharger les vidéos » dans Fiches */
const VIDEOS={"dc": [["dc-1", "Barre, prise et trajet"], ["dc-2", "Développé couché"]], "dm": [["dm-1", "Développé épaules haltères"]], "oiseau": [["oiseau-1", "Oiseau debout"], ["oiseau-2", "Écartement des bras, buste penché"]], "rowh": [["rowh-1", "Tirage horizontal haltère, appui sur banc"]], "elev": [["elev-1", "Élévation latérale des bras"]], "fentes": [["fentes-1", "Fentes avant"]], "curlb": [["curlb-1", "Biceps curl barre"]], "curlh": [["curlh-1", "Curl alterné assis"]], "tirage": [["tirage-1", "Tirage vertical (menton)"]], "pullover": [["pullover-1", "Pull-over haltère"], ["pullover-2", "Pull-over bras tendus"]], "ecarte": [["ecarte-1", "Rapprochement des bras (écarté couché)"]], "squath": [["squath-1", "Squat goblet"]], "rowb": [["rowb-1", "Rowing barre buste penché"]], "hip": [["hip-1", "Hip thrust sur banc, barre"]], "extri": [["extri-1", "Extension triceps couché (variante : 2 haltères, prise marteau)"]], "sdtj": [["sdtj-1", "Soulevé de terre (variante depuis le sol ; à l’atelier, la barre se prend et se repose sur les steps)"]], "dch": [["dch-1", "Développé couché haltères (variante sur un banc)"]], "ssb": [["ssb-1", "Split squat bulgare : réglage du banc et placement (source : vidéo YouTube « Bulgarian Split Squat Setup & Form Tips (DO THIS) », utilisée avec l'accord de son auteur)"]]};
const TAILLES_V={"curlb-1.mp4": 598593, "curlh-1.mp4": 220712, "dc-1.mp4": 755079, "dc-2.mp4": 1759959, "dch-1.mp4": 1201264, "dm-1.mp4": 408993, "ecarte-1.mp4": 1921127, "elev-1.mp4": 600111, "extri-1.mp4": 176554, "fentes-1.mp4": 985232, "hip-1.mp4": 1579957, "oiseau-1.mp4": 399280, "oiseau-2.mp4": 1044452, "pullover-1.mp4": 989435, "pullover-2.mp4": 516227, "rowb-1.mp4": 871465, "rowh-1.mp4": 411625, "sdtj-1.mp4": 534652, "squath-1.mp4": 887200, "tirage-1.mp4": 245447, "ssb-1.mp4": 565494};
const MEDIA_RX=/^musculation-eleves-media-v\d+$/;
let HLV=new Set();
const moV=o=>o<1e6?(o?'< 1 Mo':'0 Mo'):Math.round(o/1e6)+' Mo';
const tousV=()=>[...new Set(Object.values(VIDEOS).flat().map(v=>v[0]+'.mp4'))];
async function etatV(){try{const ks=await caches.keys(),k=ks.find(x=>MEDIA_RX.test(x));HLV=new Set();if(k){const c=await caches.open(k);(await c.keys()).forEach(r=>HLV.add(new URL(r.url).pathname.split('/').pop()))}}catch(e){}}
function videosHTML(id,petit){const L=VIDEOS[id];if(!L)return '';
  return `<h4>🎬 Vidéo${L.length>1?'s':''}</h4>${L.map(([f,t])=>`<figure class="vid"><video src="media/${f}.mp4" poster="media/${f}.jpg" controls playsinline muted loop preload="none"></video><figcaption class="small muted">${esc(t)}${HLV.has(f+'.mp4')?'':' · <span class="alerte-txt">pas encore sur le téléphone</span>'}</figcaption></figure>`).join('')}`}
function carteVideos(){const T=tousV(),n=T.filter(f=>HLV.has(f)),reste=T.filter(f=>!HLV.has(f)),po=L=>L.reduce((a,f)=>a+(TAILLES_V[f]||0),0);
  return `<section class="carte" id="carte-vid"><h3>🎬 Vidéos des exercices</h3>${reste.length?`<p class="small"><b>⚠ ${n.length} / ${T.length} vidéos sur ce téléphone.</b> Télécharge-les une fois, <b>avec le Wi-Fi</b>, dans l’appli ouverte depuis son icône : elles marcheront ensuite en salle, sans réseau.</p>
   <div class="rangee"><button type="button" class="bt act" data-act="dlvid">⬇ Télécharger ${n.length?'le reste':'les vidéos'} (${moV(po(reste))})</button></div><div class="prog" id="progv" hidden><i></i></div>`
   :`<p class="small">✓ ${T.length} vidéos sur le téléphone : elles marchent sans réseau. <button type="button" class="lien small" data-act="videvid">Les effacer</button></p>`}</section>`}
/* v6.19 : comme en gym, message en haut de l'accueil tant que toutes les vidéos ne sont pas sur le téléphone */
const installeeV=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
function bandeauVideos(){const T=tousV(),n=T.filter(f=>HLV.has(f)),reste=T.filter(f=>!HLV.has(f)),po=L=>L.reduce((a,f)=>a+(TAILLES_V[f]||0),0);
  if(!reste.length)return '';   /* v6.39 : rien sur l'accueil quand tout est là (l'état reste visible dans l'onglet Fiches) */
  return `<section class="vidko" id="carte-vid"><b>⚠ ${n.length} / ${T.length} vidéos sur ce téléphone</b>
   <div class="rangee" style="margin-top:8px"><button type="button" class="bt act" data-act="dlvid">⬇ Télécharger ${n.length?'le reste':'les vidéos'} (${moV(po(reste))})</button></div><p class="small" style="margin:6px 0 0">Avec le Wi-Fi${installeeV()?'':', dans l’appli ouverte depuis son icône'}. Reste sur cet écran jusqu’à la fin.</p><div class="prog" id="progv" hidden><i></i></div></section>`}
async function dlVideos(){const T=tousV().filter(f=>!HLV.has(f));try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  const p=$('progv'),b=document.querySelector('[data-act="dlvid"]');if(p)p.hidden=false;if(b){b.disabled=true;b.textContent='Téléchargement… reste sur cet écran'}
  let n=0,err=0;for(const f of T){try{const r=await fetch('media/'+f);if(!r.ok)err++;else await r.arrayBuffer();await fetch('media/'+f.replace('.mp4','.jpg')).catch(()=>{})}catch(e){err++}n++;if(p)p.firstChild.style.width=Math.round(100*n/T.length)+'%'}
  await etatV();toast(err?err+' vidéo(s) non téléchargée(s) : réessaie avec le Wi-Fi.':'Vidéos gardées sur le téléphone ✓');rendre()}
async function videVideos(){try{const ks=await caches.keys();await Promise.all(ks.filter(x=>MEDIA_RX.test(x)).map(k=>caches.delete(k)))}catch(e){}HLV=new Set();toast('Vidéos effacées du téléphone.');rendre()}
etatV().then(()=>{try{rendre()}catch(e){}});
/* v6.28 : libellé clair de la charge — un seul haltère, ou la barre chargée (barre + disques) */
const libCharge=(sup,mot)=>{const S=SUPPORTS[sup]||{};return S.un?`${mot||'Charge'} de l’haltère tenu à deux mains (kg)`:S.unite==='par haltère'?`${mot||'Charge'} d’<b>un</b> haltère (kg)`:S.disques?`${mot||'Charge'} de la barre chargée (kg, barre + disques)`:`${mot||'Charge'} (kg)`};
/* v2.6 : fiches d'exercice complètes et répertoire de l'échauffement */
function ouvrirPoster(id){
  const src = ficheImg(id);
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>${numF(id)}${esc(FICHES[id])}</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>
   ${videosHTML(id)}<a href="${src}" target="_blank" rel="noopener"><img class="poster" src="${src}" alt="Fiche : ${esc(FICHES[id])}"></a>
   <p class="small muted">Touche la fiche pour l'ouvrir en grand et zoomer.</p><button type="button" class="bt pleine" data-act="fermerFen">Fermer</button>`);
}
function ouvrirEchauf(id){
  let it = null;ECHAUF_LIB.forEach(g => g.l.forEach(x => {if(x[0] === id)it = x}));if(!it)return;
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>${esc(it[1])}</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>
   <img class="illu" src="${imgEchauf(id)}" alt="${esc(it[1])}"><p>${esc(it[2])}</p><button type="button" class="bt pleine" data-act="fermerFen">Fermer</button>`);
}
function vueFiches(){
  const ids = Object.keys(FICHES);
  return `<h2>🎯 Les 3 mobiles</h2><section class="carte"><p class="small muted">Touche une affiche pour voir le tableau complet : %, séries, répétitions, récupération, sensation attendue.</p><div class="mob-choix">${MOBILES_ORDRE.map(m => `<button type="button" style="--mc:${MOBILES[m].coul}" data-act="mobiles"><img src="${MOB_IMG[m]}" alt=""><span>${MOBILES[m].nom}</span></button>`).join('')}</div></section>
   <h2>📖 Fiches d'exercice</h2>${carteVideos()}
   ${(() => {const sal = ATELIERS.filter(a => a.n).sort((x, y) => x.n - y.n).map(a => a.id);
     return sal.length ? `<section class="carte"><h3>🔢 Les ${sal.length} ateliers de la salle</h3><p class="small muted">Dans l’ordre des numéros affichés dans la salle : n° 1 côté Vitres → n° ${sal.length} côté Vestiaire.</p><div class="fiches-grille">${sal.map(id => `<button type="button" class="fiche-vig" ${FICHES[id] ? `data-poster="${id}"` : `data-fiche="${id}"`}><img src="${imgAtelier(id) || (FICHES[id] ? ficheImg(id) : '')}" alt="" loading="lazy"><span>${numF(id)}${VIDEOS[id]?'🎬 ':''}${esc(FICHES[id] || atelier(id).nom)}</span><small class="muted">${esc(atelier(id).groupe)}</small></button>`).join('')}</div></section><h2 style="font-size:18px">Autres exercices</h2>` : ''})()}
   ${[['haut','💪 Haut du corps'],['tronc','🧱 Tronc'],['bas','🦵 Bas du corps']].map(([z, t]) => {
     const l = ids.filter(id => (atelier(id) || {}).zone === z && !(atelier(id) || {}).n).sort((x, y) => atelier(x).groupe.localeCompare(atelier(y).groupe, 'fr') || FICHES[x].localeCompare(FICHES[y], 'fr'));
     const tr = z === 'tronc' ? ['gainage','gainlat','crunch','crunch_inv','deadbug','birddog','mclimb','taps','rtwist'].filter(k => ECH_ITEM[k]) : [];
     return `<section class="carte"><h3>${t}</h3>${l.length ? `<div class="fiches-grille">${l.map(id => `<button type="button" class="fiche-vig" data-poster="${id}"><img src="${imgAtelier(id) || ficheImg(id)}" alt="" loading="lazy"><span>${numF(id)}${VIDEOS[id]?'🎬 ':''}${esc(FICHES[id])}</span><small class="muted">${esc(atelier(id).groupe)}</small></button>`).join('')}</div>` : ''}
      ${tr.length ? `<p class="small muted">Pas d'atelier à charge pour le tronc : abdominaux et gainage au poids du corps.</p><div class="fiches-grille">${tr.map(k => `<button type="button" class="fiche-vig" data-ech="${k}"><img src="${imgEchauf(k)}" alt="" loading="lazy"><span>${esc(ECH_ITEM[k][1])}</span><small class="muted">Abdominaux</small></button>`).join('')}</div>` : ''}</section>`}).join('')}
   <h2>🔥 Échauffement</h2><p><a class="bt" href="fiche-echauffement-musculation.pdf" target="_blank" rel="noopener">📄 Fiche échauffement illustrée (PDF)</a></p>${ECHAUF_LIB.map(g => `<section class="carte"><h3>${esc(g.t)}</h3><p class="small muted">${esc(g.i)}</p><div class="ech-liste">${g.l.map(([id, nom, txt]) => `<button type="button" class="ech-it" data-ech="${id}"><img src="${imgEchauf(id)}" alt="" loading="lazy"><span><b>${esc(nom)}</b><br><span class="small">${esc(txt)}</span></span></button>`).join('')}</div></section>`).join('')}`;
}
function ficheAtelier(a){
  const im = imgAtelier(a.id);
  return `<details><summary>Fiche : placement, respiration, sécurité${VIDEOS[a.id]?' · 🎬 vidéo':''}</summary>${videosHTML(a.id)}${im ? `<img class="illu" src="${im}" alt="${esc(a.nom)}" loading="lazy">` : ''}<p class="small muted">${esc(a.muscles)} · ${esc(SUPPORTS[a.support].nom)}</p><ul class="ats small">${a.crit.map(c => `<li>${esc(c)}</li>`).join('')}</ul><p class="small"><b>Respiration.</b> ${esc(a.resp)}</p><p class="small"><b>Sécurité.</b> ${esc(a.secu)}</p>${a.moins ? `<p class="small"><b>− Plus facile.</b> ${esc(a.moins)}</p>` : ''}${a.plus ? `<p class="small"><b>+ Plus difficile.</b> ${esc(a.plus)}</p>` : ''}</details>`;
}
function carteCircuit(){
  const s = sea(EL(), 'S1'), c = s.circuit || {};
  const fait = CIRCUIT_S1.filter(id => c[id]).length;
  return `<section class="carte"><h3>Circuit · ${CIRCUIT_S1.length} ateliers</h3><p class="small">4 min par atelier : 2 × 10 répétitions chacun, charge légère. On apprend le geste. <b>${fait}/${CIRCUIT_S1.length}</b> faits.</p>
   ${CIRCUIT_S1.map((id, i) => {const a = atelier(id);return `<div class="ex circ${c[id] ? ' fait' : ''}"><header>${vignette(id)}${titreFiche(id)}<button type="button" class="bt mini${c[id] ? ' ok' : ''}" data-circuit="${id}">${c[id] ? '✓ Fait' : 'Fait'}</button></header></div>`}).join('')}</section>`;
}
const QUESTIONS = [
 {k:'freq', q:"Combien de fois par semaine fais-tu une activité physique (club, AS, salle, vélo, marche…) ?", o:['0','1','2','3','4','5 ou plus']},
 {k:'bien', q:"Après une activité physique, te sens-tu mieux dans ton corps et dans ta tête ?", o:['Oui','Un peu','Non']},
 {k:'ecran', q:"Combien de temps par jour passes-tu sur un écran (téléphone, console, TV) ?", o:['Moins de 2 h','2 à 4 h','Plus de 4 h']},
 {k:'envie', multi:true, q:"Pour te sentir mieux, qu'aimerais-tu ? (plusieurs choix)", o:[
   ['tonus',"Gagner en tonus, ne plus être essoufflé dans les escaliers",'tonif'],
   ['dos',"Me redresser, être moins voûté",'tonif'],
   ['defoul',"Me défouler après une journée assis",'tonif'],
   ['galbe',"Avoir des muscles plus volumineux, plus dessinés",'volume'],
   ['groupe',"Développer un groupe musculaire précis",'volume'],
   ['sport',"Améliorer ma détente, ma vitesse, être plus efficace dans mon sport",'puiss']]}
];
function suggestion(r){
  if(!r || !r.envie || !r.envie.length)return null;
  const sc = {tonif:0, volume:0, puiss:0};
  QUESTIONS[3].o.forEach(([k, , m]) => {if(r.envie.includes(k))sc[m]++});
  if(r.ecran === 'Plus de 4 h' || r.freq === '0' || r.freq === '1')sc.tonif += .5;
  return MOBILES_ORDRE.slice().sort((a, b) => sc[b] - sc[a])[0];
}
function carteSitue(){
  const e = EL(), r = e.situe || {};
  const m = suggestion(r);
  return `<section class="carte act"><h3>Je me situe · ${esc(prenom(e.nom))}</h3>
   ${QUESTIONS.map(Q => `<p><b>${esc(Q.q)}</b></p><div class="chips">${Q.o.map(o => {const [k, t] = Array.isArray(o) ? o : [o, o];const on = Q.multi ? (r[Q.k] || []).includes(k) : r[Q.k] === k;return `<button type="button" class="${on ? 'ici' : ''}" data-situe="${Q.k}" data-v="${esc(k)}"${Q.multi ? ' data-multi="1"' : ''}>${esc(t)}</button>`}).join('')}</div>`).join('')}
   ${m ? `<p class="retour ok">Mobile suggéré : <b>${MOBILES[m].nom}</b> (${MOBILES[m].theme}). Tu les essaieras tous les trois (S4 à S6) avant de choisir en S7.</p>` : ''}</section>`;
}
/* ---------- Test 10 RM ---------- */
/* ---------- v6.0 : absences et rattrapage (suivi individuel) ---------- */
const absent = (e, S) => !!(e.abs && e.abs[S || SEANCE]);
function carteAbsence(){
  if(B.e.length < 2 && !absent(EL()))return '';
  /* v6.49 : personne d'absent → une seule ligne repliée */
  if(!B.e.some(x => absent(x)))return `<details class="abs-r"><summary><span>✓ <b>${B.e.map(x => esc(prenom(x.nom))).join(' et ')}</b> présents</span><span class="abs-f" aria-hidden="true">›</span></summary><div class="abs-l"><span>Absent(e) aujourd'hui ?</span>${B.e.map((x, i) => `<button type="button" data-abs="${i}" aria-pressed="false">${esc(prenom(x.nom))}</button>`).join('')}</div></details>`;
  return `<div class="abs-l"><span>Absent(e) aujourd'hui ?</span>${B.e.map((x, i) => `<button type="button" class="${absent(x) ? 'ici' : ''}" data-abs="${i}" aria-pressed="${absent(x)}">${absent(x) ? '✗ ' : ''}${esc(prenom(x.nom))}${absent(x) ? ' absent(e)' : ''}</button>`).join('')}</div>
   ${absent(EL()) ? `<p class="retour non">${esc(prenom(EL().nom))} est noté(e) <b>absent(e) en ${SEANCE}</b> : rien n'est attendu aujourd'hui. Ce qui n'a pas été fait reste <b>à rattraper</b> plus tard, sans bloquer la suite.</p>` : ''}`;
}
/* statut d'un atelier du test pour un élève */
function statutTest(e, id){
  if(e.rm[id])return {k:'ok', t:'✓ Validé'};
  if(T && T.at === id && B.e[T.el] === e)return {k:'cours', t:'◐ En cours'};
  const n = +SEANCE.slice(1);
  if(n > 3 || (n === 3 && absent(e, 'S2')))return {k:'ratt', t:'⏳ À rattraper'};
  return {k:'faire', t:'○ À réaliser'};
}
function protocole10RM(ouvert){
  return `<details class="carte info protocole"${ouvert ? ' open' : ''}><summary>📘 Mode d'emploi du test 10 RM</summary><ol class="ats small">
   <li><b>Le 10 RM</b>, c'est la charge la plus lourde que tu soulèves <b>10 fois de suite, proprement</b>, sans aide et avec la technique de la fiche.</li>
   <li><b>Avant de commencer</b> : lis la fiche de l'exercice (touche l'image ou le titre).</li>
   <li><b>Première charge</b> : légère, une charge que tu pourrais soulever 15 fois (l'appli en propose une).</li>
   <li><b>Les 10 répétitions</b> : amplitude complète, montée et descente contrôlées. Ton partenaire compte à voix haute et touche <b>No REP</b> si une répétition est mal faite.</li>
   <li><b>La charge était-elle adaptée ?</b> Après 10 répétitions, dis combien tu aurais encore pu en faire : <b>5 ou plus</b> → grosse montée ; <b>2 à 4</b> → petite montée ; <b>0 ou 1</b> → c'est ton 10 RM. L'appli calcule la charge et te montre les disques à mettre.</li>
   <li><b>Diminuer</b> : si tu n'arrives pas à 10 répétitions propres, la série s'arrête ; ta dernière charge réussie 10 fois compte.</li>
   <li><b>Quand arrêter</b> : à la première série ratée, dès que la technique se dégrade, ou après 5 séries. 2 min de récupération entre deux séries. <b>Jamais de répétition forcée, jamais d'aide pour finir.</b></li>
   <li><b>Enregistrer</b> : ton partenaire valide. L'appli garde ton 10 RM et en déduit ta charge max estimée, qui sert à calculer tes charges en % dans les séances suivantes.</li></ol></details>`;
}
let TEST_ONG = 'faire';   // onglet des tests 10 RM : 'faire' ou 'val'
/* 04/12/2026 : ateliers déjà validés toujours visibles, une ligne chacun : charge, « Refaire », « ✎ » (corriger ou supprimer) */
function ligneValide(id){
  const a = atelier(id), r = EL().rm[id];
  return `<div class="val-l"><div class="val-h">${vignette(id)}<div class="val-t"><b>${numF(id)}${esc(a.nom)}</b><span>${r.dix ? `${lib10(r)} <b>${fmtKg(r.dix)}</b> · ` : ''}max <b>${fmtKg(r.cm)}</b></span></div></div><div class="val-bts"><button type="button" class="bt mini" data-test="${id}">Refaire</button><button type="button" class="bt mini" data-direct="${id}">Modifier</button></div></div>`;
}
/* v2.50 : lignes simples, communes à la séance et à l'onglet Charges max */
function progCharges(e){const ats = ATELIERS.filter(a => a.menu), nb = ats.filter(a => e.rm[a.id]).length, t = ATELIERS_TEST.length ? ats.length : ats.length;
  return `<div class="cm-prog"><b>${nb} trouvée${nb > 1 ? 's' : ''} sur ${t}</b> · objectif ${OBJ_TESTS[0]} à ${OBJ_TESTS[1]} avant la fin de la S3<div class="cm-pb"><i style="width:${Math.round(100 * nb / t)}%"></i></div></div>`}
function ligneATrouver(id, e){const a = atelier(id), st = statutTest(e, id), v = rmVerrou(e);
  return `<div class="cm-l cm-a"><span class="cm-v">${vignette(id)}</span><span class="cm-n">${titreFiche(id)}<small>${esc(SUPPORTS[supDe(e, id)] ? SUPPORTS[supDe(e, id)].nom : '')}</small><span class="cm-tag${st.k === 'cours' ? ' cours' : ''}">${st.k === 'cours' ? 'test en cours' : st.k === 'ratt' ? 'à rattraper' : 'à tester'}</span><button type="button" class="lien small cm-dir" data-direct="${id}"${v ? ' disabled' : ''}>je la connais déjà</button></span><button type="button" class="bt act cm-t" data-test="${id}"${v ? ' disabled' : ''}>▶ Tester</button></div>`}
function ligneTrouvee(id, e){const a = atelier(id), r = e.rm[id], h = r.hist && r.hist.length ? r.hist : null, prog = h && r.cm > h[0].cm ? Math.round(100 * (r.cm / h[0].cm - 1)) : 0;
  const im = imgAtelier(id);
  return `<button type="button" class="cm-l cm-ok" data-chfiche="${id}"><span class="cm-v">${im ? `<img class="vign" src="${im}" alt="" loading="lazy">` : ''}</span><span class="cm-n"><b>${numF(id)}${esc(a.nom)}</b><small>${r.S ? 'trouvée en ' + esc(r.S) : r.date ? 'trouvée le ' + esc(String(r.date).slice(0, 10).split('-').reverse().slice(0, 2).join('/')) : ''}${r.dix ? ` · 10 rép. à ${fmtKg(r.dix)}${r.min ? ' · <b>à refaire plus lourd</b>' : ''}` : ''}${prog ? ` · <b class="okc">↗ +${prog} %</b>` : ''}</small></span><span class="cm-kg">${fmtKg(r.cm)}</span><span class="cm-chev" aria-hidden="true">›</span></button>`}
function ficheCharge(id){const e = EL(), a = atelier(id), r = e.rm[id];if(!r)return;const v = rmVerrou(e);
  fenetre(`<h3>${numF(id)}${esc(a.nom)}</h3><p class="retour ok">${r.dix ? `${r.min ? '10 RM : au moins' : '10 RM :'} <b>${fmtKg(r.dix)}</b><br>` : ''}Charge max estimée : <b>${fmtKg(r.cm)}</b></p>
   <div class="cm-fiche"><button type="button" class="bt act pleine" data-calc="${id}">📊 Mes charges en %</button><button type="button" class="bt pleine" data-test="${id}"${v ? ' disabled' : ''}>▶ Refaire le test</button><button type="button" class="bt pleine" data-direct="${id}"${v ? ' disabled' : ''}>✎ Corriger la charge</button><button type="button" class="bt pleine" data-act="fermerFen">Fermer</button></div>`)}
function carteTest(){
  const e = EL(), restants = ATELIERS_TEST.filter(id => !e.rm[id]), faits = ATELIERS_TEST.filter(id => e.rm[id]);
  return `${progCharges(e)}${protocole10RM(false)}<section class="carte cm-liste">
   ${restants.length ? `<h4 class="cm-sec">À trouver (${restants.length})</h4>${restants.map(id => ligneATrouver(id, e)).join('')}` : `<p class="retour ok">Tous tes ateliers ont une charge de référence ✓</p>`}
   ${faits.length ? `<h4 class="cm-sec">Trouvées (${faits.length})</h4>${faits.map(id => ligneTrouvee(id, e)).join('')}` : ''}</section>`;
}
/* S4 et après : les charges de référence qui manquent pour les exercices du jour */
function carteRattrapage(ids){
  const e = EL(), m = (ids || []).filter(at => atelier(at).type === 'charge' && !e.rm[at]);
  if(!m.length || absent(e))return '';
  return `<section class="carte alerte-c"><h3>⏳ À rattraper · ${esc(prenom(e.nom))}</h3><p class="small">Pas encore de charge de référence sur ${m.length > 1 ? 'ces exercices' : 'cet exercice'} : fais le test 10 RM au début de l'exercice (5 min environ), ou une saisie directe si tu connais ta charge. Rien n'est bloqué.</p>
   ${m.map(at => `<div class="rangee ratt"><b>${esc(atelier(at).nom)}</b><button type="button" class="bt mini act" data-test="${at}">Test 10 RM</button><button type="button" class="bt mini" data-direct="${at}">Saisie directe</button></div>`).join('')}</section>`;
}
let T = null; // test en cours (élève affiché)
/* v6.26 : un test en cours par élève du binôme (TS[index]) : on passe de l'un à l'autre sans rien perdre,
   le chrono de récupération de l'un continue pendant la série de l'autre. Gardé jusqu'au lendemain (rechargement, mise à jour). */
let TS = {};
const CLE_TESTS = id => 'muscu-tests-en-cours-' + id;
function garderTests(){
  if(T)TS[T.el] = T;
  if(!B || DEMO)return;
  try{Object.keys(TS).length ? localStorage.setItem(CLE_TESTS(B.id), JSON.stringify({j:jour(), ts:TS})) : localStorage.removeItem(CLE_TESTS(B.id))}catch(e){}
}
function reprendreTests(){
  TS = {};T = null;if(!B || DEMO)return;
  try{const o = JSON.parse(localStorage.getItem(CLE_TESTS(B.id)) || 'null');if(o && o.j === jour() && o.ts)TS = o.ts}catch(e){}
}
function finirTest(el){delete TS[el];if(T && T.el === el)T = null;garderTests()}
/* partenaire présent du binôme (aucun s'il est seul ou absent) */
function iPartenaire(el){if(!B || B.e.length < 2)return -1;const i = el === 0 ? 1 : 0;return absent(B.e[i]) ? -1 : i}
const mmss = r => Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0');
function etatTest(st){
  if(!st)return {t:'à faire', k:''};   // v2.61 : « aucun test » sonnait comme une erreur
  if(st.phase === 'serie')return {t:'série ' + (st.series.length + 1), k:''};
  if(st.phase === 'recup'){const r = Math.max(0, Math.round((st.recupFin - Date.now()) / 1000));return r ? {t:'récup ' + mmss(r), k:'recup'} : {t:'prêt ✓', k:'pret'}}
  return {t:'à valider', k:''};
}
function ongletsTest(){
  const i = iPartenaire(T.el);if(i < 0)return '';
  return `<div class="tt-onglets">${[0, 1].map(k => {const st = k === T.el ? T : TS[k], r = B.e[k].rm[T.at], et = !st && r ? {t:'✓ ' + fmtKg(r.dix || r.cm), k:'fait'} : etatTest(st);
    return `<button type="button" id="tt-${k}" class="tt t${'ab'[k]}${k === T.el ? ' ici' : ''}${et.k ? ' ' + et.k : ''}" data-tsw="${k}"><b>${esc(prenom(B.e[k].nom))}</b><span>${et.t}</span></button>`}).join('')}</div>`;
}
function boutonTour(){
  const i = iPartenaire(T.el);if(i < 0)return '';
  return `<button type="button" class="bt pleine au-tour t${'ab'[i]}" data-tsw="${i}">Au tour de ${esc(prenom(B.e[i].nom))} ▶</button>`;
}
/* bandeau « Test en cours » en haut de la page séance, quand on est sorti de l'écran de test */
function repriseTests(){
  if(!B || T)return '';const enCours = Object.keys(TS).map(Number).filter(k => B.e[k] && TS[k]);if(!enCours.length)return '';
  return `<section class="carte reprise-test"><h3>⏱️ Test 10 RM en cours</h3>${enCours.map(k => `<button type="button" class="bt act pleine" data-act="reprendreTest" data-el="${k}" style="margin-top:6px">▶ ${esc(prenom(B.e[k].nom))} · ${esc(atelier(TS[k].at).nom)} · ${etatTest(TS[k]).t}</button>`).join('')}</section>`;
}
function nouveauTest(at, el){
  const a = atelier(at), sup = supDe(B.e[el], at), pas = pasMontee(sup);
  const dep = chargeReelle(sup, sup === a.support && !BARRE_LEGERE[at] ? (a.depart || SUPPORTS[sup].vide || 4) : SUPPORTS[sup].vide || 4);   /* v2.31 : ateliers 10 et 13 commencent à la barre seule */
  /* 22/12/2026 : test à refaire (« au moins ») : on repart à 80 % de la charge déjà réussie 10 fois */
  const r0 = B.e[el].rm[at], re = r0 && r0.min && r0.dix ? chargeReelle(sup, r0.dix * 0.8) : null;if(re && (!dep || re.charge > dep.charge))return Object.assign(nouveauTest0(at, el, sup, pas), {charge:re.charge, prop:re.charge});
  return Object.assign(nouveauTest0(at, el, sup, pas), {charge:dep ? dep.charge : 4, prop:dep ? dep.charge : 4});
}
function nouveauTest0(at, el, sup, pas){
  return {at, el, sup, series:[], charge:4, prop:4, cpt:0, norep:0, suite:0, phase:'serie', pas, recupFin:0, reserve:''};
}
function changerTest(i){
  garderTests();
  const at = T ? T.at : null;P = i;
  T = TS[i] || (at ? nouveauTest(at, i) : null);
  if(T)TS[i] = T;garderTests();rendreTest();rendre();
  const el = $('ecranTest');if(el)el.scrollTop = 0;
}
function ouvrirTest(at){
  const st = TS[P];
  if(st && st.at === at){T = st;rendreTest();return}   /* v6.26 : test déjà en cours sur cet atelier : on le reprend */
  if(st && st.series.length && !confirm('Un test est déjà en cours sur ' + atelier(st.at).nom + '. L\'abandonner ?'))return;
  T = nouveauTest(at, P);TS[P] = T;garderTests();
  rendreTest();
}
/* v6.0 : détail de la charge (barre, par côté, total) et réglage avec les vrais disques */
/* v6.37 : comment charger — dessin de la barre (disques de chaque côté, le plus lourd contre la barre),
   consigne d'action en gros, ce qui change depuis la série d'avant, rappel des colliers. Disques gris, taille selon le poids. */
function greedyCote(r){const l = [];r = +r.toFixed(2);for(const d of DISQUES){while(r >= d - 1e-9){l.push(d);r = +(r - d).toFixed(2)}}return r > 1e-9 ? null : l}
function compoDisques(sup, charge, avant){
  const s = SUPPORTS[sup], base = disquesCote(sup, charge);if(avant == null || !s || !s.disques)return base;
  const A = disquesCote(sup, avant), delta = +((charge - avant) / 2).toFixed(2);
  if(delta > 0){const aj = greedyCote(delta);if(aj){const l = A.concat(aj).sort((x, y) => y - x);if(l.length <= base.length + 2)return l}}
  if(delta < 0){const n = A.length, cible = -delta;for(let m = 1; m < (1 << n); m++){let t = 0;for(let i = 0; i < n; i++)if(m >> i & 1)t += A[i];
      if(Math.abs(t - cible) < 1e-9){const l = A.filter((_, i) => !(m >> i & 1));return l}}}
  return base}
/* v6.38 : un code couleur par poids de disque (même couleur sur le dessin et dans la consigne) */
const COUL_DISQUES = {15:{f:'#facc15',t:'#1c2128'}, 10:{f:'#16a34a',t:'#fff'}, 5:{f:'#2563eb',t:'#fff'}, 2:{f:'#dc2626',t:'#fff'}, 1:{f:'#f97316',t:'#1c2128'}, 0.5:{f:'#9ca3af',t:'#1c2128'}};
function coulDisque(k){return COUL_DISQUES[k] || {f:'#6b7280', t:'#fff'}}
function pastille(k){const c = coulDisque(k);return `<b class="dq" style="background:${c.f};color:${c.t}">${String(k).replace('.', ',')} kg</b>`}
function dessinBarre(sup, charge, avant){
  /* 18/12/2026 (lisibilité) : un seul chiffre par côté, en gros (« 2 + 2 »), au lieu d'un minuscule chiffre sur chaque disque */
  const s = SUPPORTS[sup], d = compoDisques(sup, charge, avant), hal = s.unite === 'par haltère' || !!s.un;
  const H = {15:74, 10:68, 5:60, 2:48, 1:40, 0.5:32}, L = {15:16, 10:15, 5:13, 2:11, 1:10, 0.5:8}, W = 340, cy = 64, demi = hal ? 34 : 64;
  let x1 = W / 2 - demi, x2 = W / 2 + demi, g = '';
  const disque = (x, w, h, k) => `<rect x="${x}" y="${cy - h / 2}" width="${w}" height="${h}" rx="3" fill="${coulDisque(k).f}" stroke="#1f2937"/>`;
  const col = x => `<rect x="${x}" y="${cy - 9}" width="5" height="18" rx="1" fill="#111827"/>`;
  let a = x1 - 6, b = x2 + 6;               // contre les butées de la barre, le plus lourd d'abord
  for(const k of d){const w = L[k] || 9, h = H[k] || 30;g += disque(a - w, w, h, k) + disque(b, w, h, k);a -= w + 2;b += w + 2}
  if(d.length){g += col(a - 5) + col(b);const lib = d.map(x => String(x).replace('.', ',')).join(' + ');
    g += `<text x="${(a + x1 - 6) / 2}" y="18" text-anchor="middle" font-size="17" font-weight="800" fill="#1c2128">${lib}</text><text x="${(b + x2 + 6) / 2}" y="18" text-anchor="middle" font-size="17" font-weight="800" fill="#1c2128">${lib}</text>`}
  const bout = 26;
  return `<svg class="barre-svg" viewBox="0 0 ${W} 122" role="img" aria-label="Barre chargée : ${d.length ? d.map(x => String(x).replace('.', ',') + ' kg').join(' + ') + ' de chaque côté' : 'sans disque'}">
    <rect x="${Math.max(4, a - bout)}" y="${cy - 3}" width="${Math.min(W - 8, b - a + 2 * bout)}" height="6" rx="3" fill="#9ca3af"/>
    <rect x="${x1}" y="${cy - 4}" width="${x2 - x1}" height="8" rx="3" fill="#4b5563"/>
    <rect x="${x1 - 6}" y="${cy - 8}" width="6" height="16" rx="1" fill="#374151"/><rect x="${x2}" y="${cy - 8}" width="6" height="16" rx="1" fill="#374151"/>
    ${g}<text x="${W / 2}" y="${cy + 54}" text-anchor="middle" font-size="16" font-weight="700" fill="#374151">${hal ? 'haltère' : 'barre'} ${fmtKg(s.vide)}</text></svg>`;
}
function diffDisques(sup, avant, apres){
  const A = disquesCote(sup, avant), B = compoDisques(sup, apres, avant), enl = [...A], aj = [];
  for(const k of B){const i = enl.indexOf(k);if(i >= 0)enl.splice(i, 1);else aj.push(k)}
  const f = l => l.map(pastille).join(' + ');
  if(!enl.length && !aj.length)return '';
  return `<p class="ch-diff">${enl.length ? `➖ Enlève de chaque côté : <b>${f(enl)}</b>` : ''}${enl.length && aj.length ? '<br>' : ''}${aj.length ? `➕ Ajoute de chaque côté : <b>${f(aj)}</b>` : ''}</p>`;
}
function detailCharge(sup, charge, avant, sansDiff){
  const s = SUPPORTS[sup];if(!s)return '';
  if(s.fixes)return `<p class="detail-ch"><span>Prends <b>deux haltères de ${fmtKg(charge)}</b></span></p>`;
  if(!s.disques)return '';
  const d = compoDisques(sup, charge, avant), hal = s.unite === 'par haltère' || !!s.un, cote = +((charge - s.vide) / 2).toFixed(2);
  return `<div class="charger">${!sansDiff && avant != null && avant !== charge ? diffDisques(sup, avant, charge) : ''}
   <p class="ch-action">${d.length ? `Sur <b>chaque</b> côté : ${d.map(pastille).join(' + ')}` : `<b>${hal ? 'L’haltère' : 'La barre'} seule</b>, sans disque`}</p>
   ${dessinBarre(sup, charge, avant)}
   <p class="small muted ch-calc">${hal ? 'Haltère' : 'Barre'} ${fmtKg(s.vide)}${cote > 0 ? ` + ${fmtKg(cote)} + ${fmtKg(cote)}` : ''} = <b>${fmtKg(charge)}</b>${s.un ? ' : un seul haltère, tenu à deux mains' : hal ? ' par haltère : prépare les deux haltères pareils' : ''}</p>
   ${d.length ? `<p class="small ch-coll">🔒 Serre les colliers des deux côtés.</p>` : ''}</div>`;
}
function reglageCharge(sup, charge){
  const s = SUPPORTS[sup];if(!s)return '';
  if(s.fixes)return `<div class="disq"><button type="button" data-tfix="-1">− haltère plus léger</button><button type="button" data-tfix="1">+ haltère plus lourd</button></div>`;
  /* 12/12/2026 (v2.30) : 4 boutons en kilos AU TOTAL (−5, −1, +1, +5) au lieu de 12 boutons de disques « de chaque côté » ;
     l'appli calcule les disques (dessin + « Sur chaque côté »). 1 kg = 0,5 kg de chaque côté. */
  const c = charge != null ? charge : s.vide, bt = (k, cl) => `<button type="button" class="${k < 0 ? 'm' : 'p'}${cl}" data-tkg="${k}"${k < 0 && c + k < s.vide - 1e-9 ? ' disabled' : ''} aria-label="${k < 0 ? 'moins' : 'plus'} ${Math.abs(k)} kilo${Math.abs(k) > 1 ? 's' : ''}">${k < 0 ? '−' : '+'}${Math.abs(k)}<small>kg</small></button>`;
  return `<div class="step-kg">${bt(-5, ' g')}${bt(-1, '')}${bt(1, '')}${bt(5, ' g')}</div>`;
}
/* v2.31 : alerte (pas d'interdiction) quand la charge dépasse nettement la charge proposée par l'appli */
function alerteMontee(){
  const sp = SUPPORTS[supT()];if(!sp || T.prop == null)return '';
  const ecart = +(T.charge - T.prop).toFixed(1), seuil = sp.vide <= 2 || sp.fixes ? 4 : 10;
  return ecart > seuil ? `<p class="retour non alerte-montee">⚠️ <b>Grosse montée : +${fmtKg(ecart)}</b> par rapport à la charge proposée (${fmtKg(T.prop)}). Vérifie avec ton partenaire${sp.vide > 2 ? ', pareur en place' : ''}.</p>` : '';
}
function libTotal(sup){const s = SUPPORTS[sup];return !s ? '' : s.fixes ? 'par haltère' : s.un ? 'haltère comprise' : s.unite === 'par haltère' ? 'par haltère, haltère comprise' : 'au total, barre comprise'}
const GRANDS_MVTS = ['dc', 'dch', 'dm', 'rowh', 'rowb', 'squath', 'ssb', 'fentes', 'sdtj', 'hip'];   // pas les bras ni les épaules isolées (curl, triceps, pull-over, oiseau, tirage menton)
/* montée conseillée selon la réserve annoncée après 10 répétitions */
function monteeConseillee(sup, base, reserve, at, nb){
  /* v6.32 : montée plus douce et plus sûre — haltère : +2 kg (5 ou plus) ou +1 kg (2 à 4) ; barre : +4 kg ou +2 kg ; haltères fixes : poids suivant */
  const s = SUPPORTS[sup], p = chargesPossibles(sup);if(!s || reserve === '01')return base;
  if(s.fixes){const i = p.indexOf(base);return p[Math.min(p.length - 1, i + 1)] != null ? p[Math.min(p.length - 1, i + 1)] : base}
  /* 22/12/2026 : « 5 ou plus » après la 1re ou la 2e série, sur les grands mouvements : montée doublée (barre + 8 kg, haltère + 4 kg), sinon un élève fort n'atteint jamais son 10 RM en 5 séries */
  const vite = reserve === '5' && nb <= 2 && GRANDS_MVTS.includes(at) ? 2 : 1;
  const cote = vite * (s.vide <= 2 ? (reserve === '5' ? 1 : 0.5) : (reserve === '5' ? 2 : 1));
  return +(base + 2 * cote).toFixed(1);
}
function rendreTest(){
  if(!T){const x = $('ecranTest');if(x)x.remove();return}
  const a = atelier(T.at), e = B.e[T.el];
  let el = $('ecranTest');if(!el){el = document.createElement('div');el.id = 'ecranTest';document.body.appendChild(el)}
  el.className = 'ecran ph-' + T.phase;
  const series = `<div class="series">${T.series.map((s, i) => `<span class="${s.valides >= 10 ? 'ok' : ''}">S${i + 1} : ${fmtKg(s.charge)} × ${s.valides}${s.norep ? ` (${s.norep} No REP)` : ''}</span>`).join('')}</div>`;
  garderTests();
  let h = ongletsTest() + `<div class="test-tete"><h3>${titreFiche(T.at)}</h3><button type="button" class="lien small" data-act="annulerTest">✕ Quitter</button></div>${T.phase === 'recup' ? '' : `<p class="muted small test-sous">Test 10 RM · série ${T.series.length + (T.phase === 'serie' ? 1 : 0)} / 5 max · ${esc(prenom(e.nom))} soulève, le partenaire compte</p>`}${T.phase === 'serie' && !T.series.length && !T.cpt && e.rm[T.at] ? `<p class="small retour">Tu as déjà ta charge de référence ici : touche <b>✕ Quitter</b> pour choisir un autre atelier, ou refais le test.</p>` : ''}${T.phase === 'recup' ? '' : series}`;
  if(T.phase === 'serie'){
    if(BARRE_LEGERE[T.at] && T.sup && T.sup !== a.support)h += `<p class="retour barre-l">🏋️ Avec la <b>barre droite de 1,20 m (${fmtKg(SUPPORTS[T.sup].vide)})</b>, à la place de la barre triceps. <button type="button" class="lien small" data-act="tBarreTri">Revenir à la barre triceps</button></p>`;
    if(!T.series.length)h += uniTest(a);
    const bq = barreDe(T.at, supT()), avant = bq ? bq.ch : T.series.length ? T.series[T.series.length - 1].charge : undefined;
    h += `${T.cpt === 0 ? etatBarre() : ''}<div class="charge-grande">${fmtKg(T.charge)}<small>${libTotal(supT())}</small></div>${T.cpt === 0 ? reglageCharge(supT(), T.charge) + alerteMontee() : ''}${detailCharge(supT(), T.charge, avant, true)}
     <div class="compteur${T.cpt === 0 && !T.norep ? ' zero' : ''}">${T.cpt}<small>répétitions valides${T.norep ? ` · ${T.norep} No REP` : ''}</small></div>
     <div class="rangee"><button type="button" class="bt ok geant" data-act="tPlus">+ 1</button><button type="button" class="bt danger geant" data-act="tNo">No REP</button></div>
     ${T.cpt < 10 ? `<button type="button" class="bt ok pleine dix-faites" data-act="tDix">✓ 10 répétitions effectuées</button>` : ''}
     <button type="button" class="bt pleine" data-act="tFinSerie" style="margin-top:8px">L'élève s'arrête : fin de la série</button>
     <p class="small muted">No REP : amplitude incomplète, trajet déformé, charge non freinée. Deux No REP de suite arrêtent la série.</p>`;
  } else if(T.phase === 'recup'){
    /* v6.30 : écran de récupération en 3 étapes, dans l'ordre où l'élève les vit (plus lisible) */
    const R = [['5', '5 ou plus', 'trop facile'], ['24', '2 à 4', 'presque'], ['01', '0 ou 1', 'c’est mon maximum']];
    /* v4.00 : le partenaire qui a déjà trouvé sa charge ici n'est plus appelé (« Au tour de… » relançait un test complet) */
    const ip = iPartenaire(T.el), part = ip >= 0 && (TS[ip] || !B.e[ip].rm[T.at]) ? prenom(B.e[ip].nom) : '';
    h += `<p class="retour ok rec-titre">✓ Série réussie : <b>10 répétitions à ${fmtKg(T.base)}</b></p>
     <div class="rec-chrono"><span>⏱ Récupération</span><b class="chrono" id="tChrono">${(r => Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'))(Math.max(0, Math.round(((T.recupFin || Date.now()) - Date.now()) / 1000)))}</b></div>
     ${T.reserve ? `<div class="rec-q1"><span><span class="rec-n">1</span> Encore possible : <b>${R.find(x => x[0] === T.reserve)[1]}</b></span><button type="button" class="lien" data-act="tReserveRaz">changer</button></div>` : `<section class="rec-etape"><h4><span class="rec-n">1</span>Combien de répétitions propres aurais-tu encore pu faire ?</h4>
      <div class="seg trois rec-choix">${R.map(([k, t, d]) => `<button type="button" class="rr${k}${T.reserve === k ? ' ici' : ''}" data-treserve="${k}"><b>${t}</b><small>${d}</small></button>`).join('')}</div></section>`}
     ${!T.reserve ? `<p class="small muted" style="text-align:center">${T.series.length >= 5 ? 'C’était ta 5e et dernière série : réponds pour voir ton résultat.' : 'Réponds d’abord à la question ① : l’appli te dira quoi faire ensuite.'}</p>`
      : T.reserve === '01' ? `<section class="rec-etape rec-fin"><h4><span class="rec-n">2</span>🎯 Tu as trouvé ton 10 RM : ${fmtKg(T.base)}</h4><p class="small">Arrête-toi ici, inutile de forcer.</p><button type="button" class="bt ok pleine" data-act="tStop">✓ Terminer : ${fmtKg(T.base)} est mon 10 RM</button></section>`
      : `<section class="rec-etape"><h4><span class="rec-n">2</span>Ta prochaine série : <span class="rec-ch">${fmtKg(T.charge)}</span></h4>
         ${part ? `${boutonTour()}<p class="small muted" style="text-align:center;margin:4px 0 8px">Pendant ta récup, ${esc(part)} fait sa série. Ton chrono continue.</p>` : ''}
         ${(() => {const bq = barreDe(T.at, supT());return detailCharge(supT(), T.charge, bq ? bq.ch : T.base)})()}
         <details class="rec-disq"${T.ouvCh ? ' open' : ''}><summary>Changer la charge</summary>${reglageCharge(supT(), T.charge)}${alerteMontee()}</details>
         <button type="button" id="tReprendre" class="bt pleine${!part || (T.recupFin || 0) <= Date.now() ? ' act' : ''}" data-act="tSuivante">${part ? 'Je reprends : ' : ''}série suivante à ${fmtKg(T.charge)}</button>
         <button type="button" class="lien small" data-act="tStop" style="display:block;margin:10px auto 0">J’arrête ici (je garde ma meilleure série)</button></section>`}`;
  } else {
    const best = bilanTest(T), dix = dixRM(T.series), der = T.series[T.series.length - 1], sp = supT();
    const tropLourde = BARRE_LEGERE[T.at] && sp === a.support && der && der.valides < 10 && der.charge <= SUPPORTS[sp].vide + 1e-9;
    if(tropLourde)
      h += `<section class="carte alerte-c barre-6"><h3>🏋️ Barre triceps trop lourde</h3><p>Pas de série de 10 avec la barre triceps <b>à vide (${fmtKg(SUPPORTS[sp].vide)})</b> : prends la <b>barre droite de 1,20 m (${fmtKg(SUPPORTS[BARRE_LEGERE[T.at]].vide)})</b> et refais le test avec elle.</p>
       <button type="button" class="bt act pleine" data-act="tBarre6">▶ Refaire le test avec la barre de ${fmtKg(SUPPORTS[BARRE_LEGERE[T.at]].vide)}</button>
       <p class="small muted">Tes charges des séances suivantes seront calculées pour cette barre.</p></section>`;
    if(best || !tropLourde)h += best ? `<p class="retour ok">${dix ? `${best.min ? 'Ton 10 RM : au moins' : 'Ton 10 RM :'} <b style="font-size:26px">${fmtKg(dix)}</b><br>${best.min ? 'Il te restait des répétitions : ton vrai 10 RM est plus haut. Refais ce test une autre fois, l’appli partira de plus haut.<br>' : ''}` : `Pas de série complète de 10 : estimation d'après ${fmtKg(best.charge)} × ${best.valides}.<br>`}<span class="small">Charge max estimée : <b>${fmtKg(best.cm)}</b> (elle sert à calculer tes charges en %).</span></p>` : `<p class="retour non">Pas de série d'au moins 3 répétitions : recommence plus léger.</p>`;
    if(best || !tropLourde)h += best ? `<button type="button" class="bt ok pleine" data-act="tValider">✓ Je valide (partenaire)</button>` : `<button type="button" class="bt act pleine" data-act="tRecommencer">Recommencer plus léger</button>`;
  }
  el.innerHTML = h;
}
const dixRM = series => {const l = series.filter(s => s.valides >= 10).map(s => s.charge);return l.length ? Math.max(...l) : null};
function meilleure(series){
  let b = null;
  series.forEach(s => {const v = Math.min(10, s.valides), cm = brzycki(s.charge, v);if(cm && (!b || cm > b.cm))b = {cm, charge:s.charge, valides:v}});
  return b;
}
/* 22/12/2026 : si le test s'arrête alors qu'il restait des répétitions, le 10 RM est « au moins » cette charge ;
   l'estimation compte la borne basse de la réserve (2 ou 5), comme suggestionRM */
function bilanTest(t){
  const b = meilleure(t.series), der = t.series[t.series.length - 1], plus = {24:2, 5:5}[t.reserve];
  if(!b || !der || der.valides < 10 || !plus)return b;
  return {cm:Math.max(b.cm, Math.round(der.charge * 36 / (37 - 10 - plus) * 2) / 2), charge:der.charge, valides:10, min:1};
}
const lib10 = r => r.min ? '10 RM : au moins' : '10 RM';
/* v2.50 : la barre est partagée par le binôme — on retient la dernière charge chargée sur cet atelier (par qui, sur quel support) */
function noterBarre(){B.barres = B.barres || {};B.barres[T.at] = {ch:T.charge, sup:supT(), el:T.el, t:Date.now()};sauver()}
function barreDe(at, sup){const b = B && B.barres && B.barres[at];return b && b.sup === sup && Date.now() - b.t < 3 * 3600e3 ? b : null}
function etatBarre(){   // bandeau « La barre est à 18 kg (série de Léa) » quand c'est le partenaire qui l'a chargée
  const sup = supT(), b = B && B.barres && B.barres[T.at];if(!b || Date.now() - b.t > 3 * 3600e3 || b.el === T.el || !B.e[b.el])return '';
  const qui = esc(prenom(B.e[b.el].nom));
  if(b.sup !== sup)return `<div class="barre-etat">🔄 ${qui} a utilisé la <b>${esc(SUPPORTS[b.sup].nom.toLowerCase())}</b> : prends la <b>${esc(SUPPORTS[sup].nom.toLowerCase())}</b>.</div>`;
  if(Math.abs(b.ch - T.charge) < 1e-9)return `<div class="barre-etat ok">✓ La barre est déjà à <b>${fmtKg(b.ch)}</b> (série de ${qui}) : rien à changer.</div>`;
  return `<div class="barre-etat">🔄 La barre est à <b>${fmtKg(b.ch)}</b> (série de ${qui}).${diffDisques(sup, b.ch, T.charge)}</div>`;
}
function finSerie(){
  noterBarre();
  T.series.push({charge:T.charge, valides:T.cpt, norep:T.norep});
  const ok = T.cpt >= 10;T.cpt = 0;T.norep = 0;T.suite = 0;
  if(ok){T.base = T.charge;T.reserve = '';T.phase = 'recup';T.recupFin = Date.now() + 120000;T.repSif = 0;rendreTest();return}
  T.phase = 'fin';rendreTest();
}
setInterval(() => {if(!T)return;for(const k of [0, 1]){const st = k === T.el ? T : TS[k], b = $('tt-' + k);if(!b || !st)continue;const et = etatTest(st);
  b.querySelector('span').textContent = et.t;b.classList.toggle('recup', et.k === 'recup');b.classList.toggle('pret', et.k === 'pret');
  if(k !== T.el && et.k === 'pret' && !st.repSif){st.repSif = 1;garderTests();try{window.EPSSifflet && EPSSifflet.reprise()}catch(e){}toast(prenom(B.e[k].nom) + ' a fini sa récupération ✓')}}}, 500);
setInterval(() => {const c = $('tChrono');if(!c || !T)return;const r = Math.max(0, Math.round((T.recupFin - Date.now()) / 1000));c.textContent = Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0');if(r === 0){c.style.color = 'var(--ok)';const j = $('tReprendre');if(j && !j.classList.contains('act')){j.classList.add('act');j.textContent = '▶ C’est reparti : ' + j.textContent.replace('Je reprends : ', '')}if(!T.repSif){T.repSif = 1;try{window.EPSSifflet && EPSSifflet.reprise()}catch(e){}}}}, 500);
function validerTest(){
  const e = B.e[T.el], best = bilanTest(T);if(!best)return;
  if(rmVerrou(e))return toast('Charges max bloquées pendant l\'évaluation (S9).');
  majRM(e, T.at, {cm:best.cm, charge:best.charge, reps:best.valides, dix:dixRM(T.series), date:jour(), mode:'test', S:SEANCE, ...(best.min ? {min:1} : {})});
  const t = e.tests[T.at] = e.tests[T.at] || {ressentis:{}};t.series = T.series;t.date = jour();
  sauver();
  /* v6.26 : on passe au partenaire : son test en cours, ou le même atelier s'il n'a pas encore sa charge */
  const at = T.at, i = iPartenaire(T.el);finirTest(T.el);
  if(i >= 0 && (TS[i] || !B.e[i].rm[at])){P = i;T = TS[i] || nouveauTest(at, i);TS[i] = T;garderTests();rendreTest();rendre();toast('Enregistré ✓ · au tour de ' + prenom(B.e[i].nom));return}
  rendreTest();rendre();toast('Charge de référence enregistrée');
}
function saisieDirecte(at){
  const a = atelier(at);
  const r0 = EL().rm[at], ch0 = r0 ? (r0.charge || r0.dix || '') : '', rp0 = r0 && r0.reps ? r0.reps : 10;
  fenetre(`<h3>${r0 ? 'Modifier' : 'Saisie directe'} · ${esc(a.nom)}</h3>${r0 ? `<p class="retour ok">Actuellement : ${r0.dix ? `10 RM <b>${fmtKg(r0.dix)}</b> · ` : ''}charge max <b>${fmtKg(r0.cm)}</b></p><p class="small">Corrige la charge ou les répétitions, puis Enregistrer.</p>` : `<p class="small">Tu connais déjà ta charge, sans refaire de test : indique une série réussie <b>proprement</b>, sans aide. Idéalement 10 répétitions (ton 10 RM) ; entre 3 et 10 accepté.</p>`}
   <label class="ch">${libCharge(supDe(EL(), at))}</label><input type="number" inputmode="decimal" id="dCh" value="${ch0}"><label class="ch">Répétitions réussies</label><input type="number" inputmode="numeric" id="dRp" min="3" max="10" value="${rp0}">
   <p class="small" id="dRes"></p><div class="rangee"><button type="button" class="bt act" data-act="valDirect" data-at="${at}">Enregistrer</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>
   ${EL().rm[at] && !rmVerrou(EL()) ? `<p style="margin-top:14px"><button type="button" class="bt mini danger" data-act="supprRM" data-at="${at}">🗑 Supprimer cette charge (atelier saisi par erreur)</button></p>` : ''}`);
}
/* ---------- défi par équipes (v6.23) et nuage de mots (v6.24) retirés ---------- */
function motsSeance(S){
  const debut = [], fin = [];
  B.e.forEach(e => {const s = e.seances[S] || {}, ech = s.ech || {};if(ech.debut && ech.debut.mot)debut.push(ech.debut.mot);if(ech.fin && ech.fin.mot)fin.push(ech.fin.mot);
    if(S === 'S2')Object.values(e.tests).forEach(t => {const r = t.ressentis || {};if(r.premiere && r.premiere.mot)debut.push(r.premiere.mot);if(r.derniere && r.derniere.mot)fin.push(r.derniere.mot)})});
  return {debut, fin};
}
async function chaineQR(o){
  const json = new TextEncoder().encode(JSON.stringify(o));
  const b64 = u => {let s = '';u.forEach(x => s += String.fromCharCode(x));return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')};
  if(typeof CompressionStream === 'function'){try{const c = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());return 'MUS1:' + b64(c)}catch(e){}}
  return 'MUS0:' + b64(json);
}
function svgQR(txt){const q = qrcode(0, 'M');q.addData(txt);q.make();return q.createSvgTag({cellSize:6, margin:2, scalable:true})}
/* ---------- v6.4 : QR de séance pour le professeur (un par binôme et par séance) ----------
   Contient seulement la séance choisie, pour chaque élève (avec son nom), + ses charges de référence
   en abrégé, son projet / choix / répartition AFL dès la S7. Si c'est trop long : plusieurs QR à la suite. */
const RM_COURT = r => {const h = (r.hist || []).map(x => [x.cm, x.S || '', x.date || '', x.mode || '']);return [r.cm, r.dix || 0, r.mode || '', r.S || '', r.date || '', h, ...(r.min ? [1] : [])]};
function donneesSeance(e, S){
  const s = JSON.parse(JSON.stringify(e.seances[S] || {}));delete s.seq;
  Object.values(s.exos || {}).forEach(x => {if(x){delete x.coh;delete x.stopVu;delete x.vu;if(x.next){delete x.next.avant;delete x.next.ok}if(x.avis){if(!(x.avis.signes || []).length)delete x.avis.signes;if(!x.avis.conseil)delete x.avis.conseil;delete x.avis.rien}if(x.real){if(x.real.niv == null)delete x.real.niv;if(!x.real.diff)delete x.real.diff}}});   /* v4.00 : l'outil prof recalcule la cohérence ; son texte grossissait le QR (2 QR au lieu d'un) */
  const o = {e:e.nom, D:s, rm:{}};
  Object.entries(e.rm || {}).forEach(([at, r]) => {if(r && r.cm)o.rm[at] = RM_COURT(r)});
  if(absent(e, S))o.ab = 1;
  if(e.barre && Object.keys(e.barre).length)o.br = e.barre;   /* 12/12/2026 : barre de 6 kg aux ateliers 10 et 13 */
  if(+S.slice(1) >= SEANCE_PROJET){if(e.projet)o.pr = Object.assign({}, e.projet, {exos:e.projet.exos.map(z => {const y = Object.assign({}, z);delete y.repris;if(y.niv == null)delete y.niv;return y})});if(e.choix)o.ch = e.choix;const aj = (e.ajust || []).filter(a => a.S === S && a.pourquoi);if(aj.length)o.aj = aj}
  if(e.afl && (e.afl.rep || e.afl.role))o.af = e.afl;
  if(e.tirage && S === 'S9')o.ti = e.tirage.l;
  if(e.echelle && Object.values(e.echelle).some(Boolean))o.ec = e.echelle;   /* 17/12/2026 : son échelle de mots, lue par l'outil prof */
  return o;
}
const QR_MAX = 900, QR_MAX_UN = 1050;   /* v4.00 : un seul QR un peu plus serré (121 carrés au lieu de 113) plutôt qu'un 2e QR presque vide en S7, S8 et S9 */
async function qrsSeance(S){
  const ts = Math.round(Date.now() / 1000), o = {a:'MUS', v:1, t:'G', c:B.classe || '', s:S, d:jour(), ts, id:B.id.slice(0, 8) + S + ts.toString(36), b:B.id, R:B.e.map(e => donneesSeance(e, S))};
  if(B.listes && B.listes[S])o.l = B.listes[S];
  let txt = await chaineQR(o);
  if(txt.length > QR_MAX){const o2 = JSON.parse(JSON.stringify(o));o2.R.forEach((r, i) => {const e = B.e[i];Object.keys(r.rm).forEach(at => {const x = e.rm[at] || {};if(x.S !== S && !(x.hist || []).some(h => h.S === S))delete r.rm[at]})});o2.rmc = 1;
    const t2 = await chaineQR(o2);if(t2.length < txt.length)txt = t2}   /* v1.6 : un trinôme tient presque toujours en un seul QR */
  if(txt.length <= QR_MAX_UN)return [txt];
  const n = Math.ceil(txt.length / QR_MAX), k8 = o.id.slice(-6), L = [];
  for(let i = 0;i < n;i++)L.push(`MUSP:${k8}:${i + 1}/${n}:` + txt.slice(i * QR_MAX, (i + 1) * QR_MAX));
  return L;
}
let QRS = null;
/* 18/12/2026 : envoi en ligne au prof (document Grist « boîte aux lettres » : on peut y ajouter des lignes, jamais les lire).
   Aucun nom ne part : chaque élève est un code (empreinte de son nom, de sa classe et d'un secret du QR du jour). Sans réseau : le QR, comme avant. */
const GRIST = 'https://grist.numerique.gouv.fr';
const gristDe = () => {const c = B && CLASSES[B.classe];return c && c.g && c.g.d && c.g.s ? c.g : null};
const nCode = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
async function codeEleve(sel, classe, nom){const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sel + '|' + nCode(classe) + '|' + nCode(nom))));return 'E' + [...h.slice(0, 6)].map(x => x.toString(16).padStart(2, '0')).join('')}
/* 22/12/2026 : le nom du coach (avis.par) partait en clair dans Donnees → remplacé par son code ; dans les textes libres, les noms du binôme deviennent des initiales */
const TXT_LIBRES = new Set(['ameliorer', 'analyse', 'pourquoi', 'pq', 'mot', 'conseil']);
function masquerNoms(t){
  const sa = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), M = new Set(B.e.flatMap(e => String(e.nom).split(/[\s'’-]+/)).map(sa).filter(x => x.length >= 2 && !['de', 'du', 'des', 'le', 'la', 'les', 'el', 'al', 'ben', 'van', 'von', 'da', 'dos'].includes(x)));   // « le », « dos » ne sont pas masqués
  return String(t).replace(/[\p{L}\p{M}]+/gu, m => M.has(sa(m)) ? m[0].toUpperCase() + '.' : m);
}
async function sansNoms(o, g, libre){
  if(typeof o === 'string')return libre ? masquerNoms(o) : o;
  if(!o || typeof o !== 'object')return o;
  if(Array.isArray(o)){const l = [];for(const x of o)l.push(await sansNoms(x, g, libre));return l}
  const r = {};for(const [k, v] of Object.entries(o))r[k] = k === 'par' ? (v ? await codeEleve(g.s, B.classe, v) : '') : await sansNoms(v, g, libre || TXT_LIBRES.has(k) || k === 'ec');
  return r;
}
async function lignesGrist(S){
  const g = gristDe(), ts = Math.round(Date.now() / 1000), id = B.id.slice(0, 8) + S + ts.toString(36);
  const codes = await Promise.all(B.e.map(e => codeEleve(g.s, B.classe, e.nom)));
  const R = [];for(const e of B.e){const r = donneesSeance(e, S);delete r.e;R.push(await sansNoms(r, g))}
  return B.e.map((e, i) => {const r = R[i];
    return {fields:{Code:codes[i], Classe:B.classe || '', Seance:S, Envoi:id, Date:jour(), Source:'telephone', Donnees:JSON.stringify({v:1, ts, l:(B.listes || {})[S] || null, bin:codes, r})}}});
}
async function posterGrist(g, records){
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
  try{const r = await fetch(GRIST + '/api/docs/' + encodeURIComponent(g.d) + '/tables/Seances/records', {method:'POST', credentials:'omit', headers:{'Content-Type':'application/json'}, body:JSON.stringify({records}), signal:ctl.signal});
    if(!r.ok)throw new Error('HTTP ' + r.status);return true}finally{clearTimeout(t)}
}
/* envois en attente (réseau tombé pendant l'envoi) : réessayés au retour du réseau */
async function renvoyerAttente(){
  if(!B || DEMO || !(B.attente || []).length || !navigator.onLine)return;
  const g = gristDe();if(!g)return;
  for(const a of [...B.attente]){try{await posterGrist(g, await lignesGrist(a.S));/* lignes refaites : un envoi mis en attente avant le 22/12/2026 contenait des noms */B.attente = B.attente.filter(x => x !== a);B.envois = (B.envois || []).concat(a.S + ' EN ' + new Date().toLocaleString('fr-FR'));sauver();toast('📤 ' + a.S + ' envoyée au prof')}catch(e){return}}
}
window.addEventListener('online', () => {renvoyerAttente()});
setInterval(() => {renvoyerAttente()}, 60000);setTimeout(() => {renvoyerAttente()}, 4000);
async function envoyerEnLigne(S){
  const g = gristDe();if(!g || DEMO)return false;
  fenetre('<h3>📤 Envoi au prof…</h3><p class="small">Un instant.</p>');
  let rec;try{rec = await lignesGrist(S)}catch(e){return false}
  try{await posterGrist(g, rec);B.attente = (B.attente || []).filter(a => a.S !== S);B.envois = (B.envois || []).concat(S + ' EN ' + new Date().toLocaleString('fr-FR'));sauver();
    fenetre(`<h3>✅ Séance ${S} envoyée au prof</h3><p>${B.e.map(e => esc(prenom(e.nom))).join(' & ')} : c'est fait, rien d'autre à faire.</p>
     <button type="button" class="bt act pleine" data-act="fermerFen">OK</button><p class="small muted" style="margin-top:10px"><button type="button" class="lien" data-qrforce="${S}">Montrer quand même le QR</button></p>`);return true}
  catch(e){B.attente = (B.attente || []).filter(a => a.S !== S).concat([{S, rec}]);sauver();return false}
}
async function afficherQRSeance(S, sansEnLigne){
  const vide = B.e.every(e => !Object.keys(e.seances[S] || {}).length && !absent(e, S));
  if(vide && !confirm(`Rien n'est rempli en ${S}. Montrer quand même le QR ?`))return;
  if(!vide){const m = controleFin(S).filter(c => !c.abs && c.m.length);if(m.length && !confirm('Il manque encore :\n' + m.map(c => '• ' + prenom(c.e.nom) + ' : ' + c.m.join(', ')).join('\n') + '\n\nMontrer quand même le QR ?'))return}
  if(!sansEnLigne && gristDe() && navigator.onLine && await envoyerEnLigne(S))return;
  if(!sansEnLigne && gristDe() && !navigator.onLine && !DEMO){try{const rec = await lignesGrist(S);B.attente = (B.attente || []).filter(a => a.S !== S).concat([{S, rec}]);sauver()}catch(e){}}   /* partira tout seul au retour du réseau */
  QRS = {S, L:await qrsSeance(S), i:0, horsLigne:!!gristDe()};
  if(!DEMO){B.envois = (B.envois || []).concat(S + ' QR ' + new Date().toLocaleString('fr-FR'));sauver()}
  dessinerQRSeance();
}
function dessinerQRSeance(){
  const q = QRS;if(!q)return;const n = q.L.length;
  fenetre(`<h3>📲 Séance ${q.S} pour le prof</h3>${q.horsLigne ? '<p class="retour non small">Pas de réseau : montre ce QR au prof. La séance partira aussi toute seule quand le réseau reviendra.</p>' : ''}<p class="small">${B.e.map(e => esc(prenom(e.nom))).join(' & ')} · montre ce QR à la tablette du professeur.</p>
   ${n > 1 ? `<p class="retour non" style="text-align:center">QR <b>${q.i + 1} sur ${n}</b> : le prof les scanne tous, dans n'importe quel ordre.</p>` : ''}
   <div class="qr">${svgQR(q.L[q.i])}</div>
   ${n > 1 ? `<div class="rangee" style="justify-content:center"><button type="button" class="bt" data-act="qrPrec"${q.i ? '' : ' disabled'}>◀ Précédent</button><button type="button" class="bt act" data-act="qrSuiv"${q.i < n - 1 ? '' : ' disabled'}>Suivant ▶</button></div>` : ''}
   <button type="button" class="bt pleine" data-act="fermerFen" style="margin-top:8px">Fermer</button>`);
}
/* ---------- Mobile du jour et exercices ---------- */
function carteMobile(mob){return mob ? `<div class="mob-bandeau"><a href="${MOB_IMG[mob]}" target="_blank" rel="noopener" data-libre aria-label="Voir l'affiche du mobile en grand"><img src="${MOB_IMG[mob]}" alt=""></a><span>${SEANCE_MOBILE[0] <= +SEANCE.slice(1) && +SEANCE.slice(1) <= SEANCE_MOBILE[1] ? 'Aujourd\'hui, je découvre le mobile' : 'Mon mobile'} ${esc(MOBILES[mob].nom)} · ${esc(MOBILES[mob].theme)}</span></div><details class="carte"><summary>📋 Le mobile ${esc(MOBILES[mob].nom)} : paramètres et sensation attendue</summary>${mobileHTML(mob)}</details>` : ''}
function listeExos(ids, projet){
  const e = EL(), S = SEANCE, s = sea(e, S);s.exos = s.exos || {};
  if(!projet){const l = B.listes[S];if(l)ids = l}
  const pres = B.e.slice(0, 2).filter(x => !absent(x));
  /* v2.66 : un seul chrono — le bouton « ⏱ Chrono » de chaque exercice (binôme si le partenaire est là, seul sinon) ; plus de « Lancer le chrono binôme » en haut */
  const bin = B.e.length > 1 && pres.length < 2 ? `<p class="small muted">Partenaire absent : le bouton « ⏱ Chrono » de chaque exercice lance ton chrono seul.</p>` : '';
  const simple = +S.slice(1) >= 4 && CLASSIQUE && exoPossible() ? `<button type="button" class="bt act pleine" data-x="simple">← Revenir à l'écran simple</button>` : '';   /* v4.00 */
  return simple + bin + `<h3 style="margin-top:16px">Les exercices · <span class="ex-qui" style="--ce:${B.e.length > 1 ? COUL_EL[P] || COUL_EL[0] : 'inherit'}">${esc(prenom(e.nom))}</span></h3>${projet ? '' : choixExosHTML()}` + (() => {const cle = s.exCle && ids.includes(s.exCle) ? s.exCle : ids[0], o = +S.slice(1) >= 4 ? ids.filter(at => !etatBin(at).tous).concat(ids.filter(at => etatBin(at).tous)) : ids;   /* 17/12/2026 : ateliers faits par le binôme en bas */
    return o.map(at => carteExo(at, at === cle)).join('')})() + (+S.slice(1) >= 4 && +S.slice(1) <= 6 ? boutonsListe(ids) : '');
}
const OUVERT = new Set();   // fiches terminées rouvertes à la main
/* v2.67 : dans chaque fiche (S4 et après), ce que le partenaire fait sur le MÊME exercice, à sa couleur ; un toucher ouvre sa fiche */
const COUL_EL = ['#1d4ed8', '#c2410c', '#15803d'];   /* charte 7 ter : A bleu, B orange, C vert (trinôme) */
/* v2.67 : cadre de l'écran à la couleur de l'élève affiché (binôme / trinôme) */
function cadreEleve(){let c = document.getElementById('cadre-el');const on = B && B.e.length > 1 && ONGLET !== 'envoyer' && ONGLET !== 'fiches';
  if(!on){if(c)c.remove();return}
  if(!c){c = document.createElement('div');c.id = 'cadre-el';c.setAttribute('aria-hidden', 'true');document.body.appendChild(c)}
  c.style.setProperty('--ce', COUL_EL[P] || COUL_EL[0])}
/* v2.67 : initiale de chaque élève (2 lettres si deux prénoms commencent pareil) */
function initiale(i){const n = B.e.map(x => prenom(x.nom).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase());
  const k = n.filter(x => x[0] === n[i][0]).length > 1 ? 2 : 1;return prenom(B.e[i].nom).slice(0, k).toUpperCase()}
/* v2.67 : une pastille par élève sur chaque exercice ; toucher l'autre = sa fiche, même exercice */
function pastilles(at){if(!B || B.e.length < 2)return '';
  return `<span class="pastilles">${B.e.map((x, i) => i !== P && absent(x) ? '' : `<button type="button" class="pas${i === P ? ' ici' : ''}" style="--ce:${COUL_EL[i] || COUL_EL[0]}" data-partex="${i}" data-at="${at}" aria-pressed="${i === P}" aria-label="${i === P ? 'Fiche de ' + esc(prenom(x.nom)) + ' (affichée)' : 'Voir la fiche de ' + esc(prenom(x.nom))}">${esc(initiale(i))}</button>`).join('')}</span>`}
function partLigne(at){
  if(+SEANCE.slice(1) < 4)return '';const i = iSuivant();if(i < 0)return '';
  const o = B.e[i], a = atelier(at);let p = null;try{p = prevuDe(o, SEANCE, at)}catch(e){}
  if(!p)return '';
  const s = a.temps ? `${p.series} × ${TEMPS[p.mob] || p.reps}` : `${p.series} × ${p.reps}`;
  const c = a.type === 'charge' ? (p.charge ? fmtKg(p.charge.charge) + (/par haltère/.test(p.charge.unite || '') ? ' par haltère' : '') : 'charge à trouver') : (a.niveaux && p.niv != null ? 'Niv. ' + (p.niv + 1) : '');
  return `<p class="part-l" style="--pc:${COUL_EL[i] || COUL_EL[0]}"><svg class="part-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4.5"/><path d="M3 21.5c0-5 4-8.5 9-8.5s9 3.5 9 8.5z"/></svg><b>${esc(prenom(o.nom))}</b> : ${esc(s)}${c ? ` · <b>${esc(c)}</b>` : ''}</p>`;
}
/* 17/12/2026 (demande du prof) : état de l'atelier pour le BINÔME — fait par les deux (vert, en bas de liste), par un seul (orange) */
function etatBin(at){const pres = B.e.filter(x => !absent(x)), fait = pres.filter(x => (((x.seances || {})[SEANCE] || {}).exos || {})[at] && x.seances[SEANCE].exos[at].real);
  return {pres, fait, tous:pres.length > 0 && fait.length === pres.length}}
function bandeauBin(at){if(+SEANCE.slice(1) < 4)return '';const b = etatBin(at);if(!b.fait.length)return '';
  if(b.tous)return `<div class="binF ok">✓ Fait${b.pres.length > 1 ? ' par ' + b.fait.map(x => esc(prenom(x.nom))).join(' et ') : ''}</div>`;
  return `<div class="binF mi">✓ ${b.fait.map(x => esc(prenom(x.nom))).join(', ')} · ${b.pres.filter(x => !b.fait.includes(x)).map(x => esc(prenom(x.nom))).join(', ')} à faire</div>`}
function carteExo(at, estCle){
  const e = EL(), a = atelier(at), p = prevuDe(e, SEANCE, at), ex = (sea(e, SEANCE).exos || {})[at] || {};
  const r = ex.ressenti || {}, coh = ex.coh, aut = autre(), n = +SEANCE.slice(1);
  const fini = n >= 4 && ex.real && ficheFinie(ex, p, aut, estCle);
  const eb = n >= 4 ? etatBin(at) : null, etat = (fini ? ' fait' : ex.real && coh && !coh.ok && n < 4 ? ' alerte' : '') + (eb && eb.tous ? ' bin-ok' : eb && eb.fait.length ? ' bin-mi' : '');
  const pa = pastilles(at);   /* v2.67 : pastilles des élèves en haut à droite, le titre dessous (pleine largeur à côté du dessin) */
  let h = `<div class="ex${etat}" id="ex-${at}"><header>${vignette(at)}${pa ? `<div class="ex-tt">${pa}${titreFiche(at)}<span class="small muted">${esc(a.groupe)}</span></div>` : `${titreFiche(at)}<span class="small muted">${esc(a.groupe)}</span>`}</header>${bandeauBin(at)}`;
  if(fini && !OUVERT.has(at) && !OUVERT.has('c-' + at))return h + resumeFiche(at, ex, p) + '</div>';
  const btHaut = !ex.real && n >= 4 && p && window.MinuteurM ? `<div class="ex-bts haut"><button type="button" class="bt act chrono-bt" data-chrono="${at}">⏱ Chrono</button></div>` : '';
  h += rappelPrec(at, ex) + prevuTexte(a, p, btHaut) + partLigne(at) + uniSerie(a);
  if(a.type === 'charge' && !(p && p.charge))h += `<p class="small">Pas encore de charge max sur cet atelier : <button type="button" class="lien" data-direct="${at}">saisie directe</button> (une série réussie entre 3 et 10 répétitions).</p>`;
  if(a.type === 'variante' && a.niveaux)h += `<div class="chips">${a.niveaux.map((t, i) => `<button type="button" class="${p && p.niv === i ? 'ici' : ''}" data-niv="${i}" data-at="${at}" title="${esc(t)}">Niv. ${i + 1}</button>`).join('')}</div>`;
  if(n >= 4 && aut){const av = ex.avis || {};
    if(ex.real && coachFini(ex, estCle) && !OUVERT.has('c-' + at))h += `<button type="button" class="resume coachR" data-ouvrir="c-${at}"><span>⏱</span><span><b>${esc(prenom(aut.nom))}</b> : ${av.cle === '1' ? 'tenu ✓' : 'à revoir'}${av.conseil ? `<br><small>« ${esc(av.conseil)} »</small>` : ''}</span><span class="small">✎</span></button>`;
    else h += carteCoachM(at, ex, p, a, aut, estCle) + (ex.real && coachFini(ex, estCle) && av.cle !== '1' ? `<button type="button" class="lien" data-replier="c-${at}">Replier le coaching</button>` : '');}
  /* v2.69 (13/12/2026) : le chrono seul en gros bouton ; « Fait comme prévu » devient un lien discret, à côté de « Fait autrement » (le chrono enregistre déjà l'exercice) */
  if(!ex.real)h += n >= 4 && p && window.MinuteurM
    ? `<p class="small" style="margin:6px 0 0"><button type="button" class="lien small" data-fait="${at}">✓ Fait comme prévu</button> · <button type="button" class="lien small" data-modif="${at}">Fait autrement</button></p>`
    : `<div class="ex-bts"><button type="button" class="bt ok" data-fait="${at}">✓ Fait comme prévu</button></div><p class="small" style="margin:2px 0 0"><button type="button" class="lien small" data-modif="${at}">Fait autrement</button></p>`;
  else{
    h += `<p class="small">✓ Réalisé : ${reelDetail(ex.real)}${a.temps ? ' s' : ' rép.'}${ex.real.charge ? ' à ' + fmtKg(ex.real.charge) : ''}${ex.real.diff ? ' <b>(différent du prévu)</b>' : ''} <button type="button" class="lien" data-modif="${at}">modifier</button></p>`;
    if(p && p.mob === 'puiss')h += `<div class="rangee"><button type="button" class="bt mini${ex.vit ? ' danger' : ''}" data-vit="${at}">⚡ ${ex.vit ? 'La vitesse a baissé (noté)' : 'La vitesse a baissé avant la fin'}</button></div>`;
    if(n >= 4)h += carteMoi(at, ex, p, estCle);
    else h += `<h4>Mon ressenti</h4>${ressentiHTML('exos.' + at + '.ressenti', r, true)}${coh ? `<p class="retour ${coh.stop ? 'stop' : coh.ok ? 'ok' : 'non'}">${esc(coh.msg)}</p>` : ''}`;
    if(fini)h += `<button type="button" class="lien" data-replier="${at}">Replier la fiche</button>`;
  }
  return h + '</div>';
}
function niveauCoach(){return NIV_COACH_M[SEANCE] || 1}
/* 18/12/2026 : le coach donne son avis UNE fois, en fin d'exercice : tenu, ou à revoir + un conseil */
function coachFini(ex, estCle){const av = ex.avis || {};return av.cle === '1' || (av.cle === '0' && !!(av.conseil || '').trim())}
function ficheFinie(ex, p, aut, estCle){
  const nx = ex.next || {}, av = ex.avis || {}, niv = niveauCoach();
  const moi = ex.ressenti && (ex.ressenti.sens || ex.ressenti.note) && ex.rir && nx.c;   /* v4.00 : réserve, sensation et suite pour chaque exercice */
  const coach = !aut || coachFini(ex, estCle);
  return !!(moi && coach);
}
function resumeFiche(at, ex, p){
  const nx = ex.next || {}, av = ex.avis || {}, rq = RIR_Q.find(q => q[0] === ex.rir) || [], nq = NEXT_Q.find(q => q[0] === nx.c) || [];
  return `<button type="button" class="resume" data-ouvrir="${at}"><span>${ex.coh ? (ex.coh.stop ? '⛔' : ex.coh.ok ? '✅' : '⚠️') : '✓'}</span><span>réserve ${esc(rq[1] || '')} · ${esc((SENSATIONS.find(z => z[0] === ex.ressenti.sens) || [])[1] || '')} · <b>${esc(nq[1] || '')}</b>${av.conseil ? `<br><small>Coach : ${av.cle === '0' ? 'point clé à revoir · ' : ''}« ${esc(av.conseil)} »</small>` : ''}</span><span class="small">✎</span></button>`;
}
/* séance précédente sur le même atelier : conseil et objectif du coach */
function precedent(at){const n = +SEANCE.slice(1), e = EL();for(let k = n - 1;k >= 4;k--){const x = ((e.seances['S' + k] || {}).exos || {})[at];if(x && x.avis && (x.avis.conseil || (x.avis.obj && x.avis.obj.k)))return {S:'S' + k, x}}return null}
function rappelPrec(at, ex){
  const pr = precedent(at);if(!pr)return '';const av = pr.x.avis, qui = av.par ? prenom(av.par) : 'Ton coach', o = av.obj && av.obj.k && av.obj.v !== '' && av.obj.v != null ? av.obj : null, lib = o ? (OBJ_M.find(z => z[0] === o.k) || [])[1] : '';
  const tenu = o && ex.real ? objTenuM(o, ex.real) : null;
  return `<div class="rappel">${av.conseil ? `<p class="small"><b>${esc(qui)}</b> t'avait conseillé (${pr.S}) : « ${esc(av.conseil)} »</p>` : ''}${o ? `<p class="small">🎯 Objectif : <b>${esc(lib)} ${esc(String(o.v))}</b>${tenu == null ? '' : tenu ? ' · <b class="okc">tenu ✓</b>' : ' · pas tenu'}</p>` : ''}
   ${av.conseil && ex.real ? `<div class="rangee"><span class="small">Ce conseil t'a aidé ?</span><span class="chips">${[['1','oui'],['0','non']].map(([v, t]) => `<button type="button" class="${ex.aide === v ? 'ici' : ''}" data-aide="${at}" data-v="${v}">${t}</button>`).join('')}</span></div>` : ''}</div>`;
}
/* 18/12/2026 (simplification voulue par le prof) : en fin d'exercice, la même chose pour TOUS les exercices (plus d'« exercice clé ») :
   ressenti 1-10, sensation, réserve, puis la suite en une touche parmi trois. Plus de mots, plus de message « dis pourquoi ». */
const SUITE3 = [['chargeM', '⬇️ Plus léger'], ['garde', '= Pareil'], ['chargeP', '⬆️ Plus lourd']];
function carteMoi(at, ex, p, estCle){
  /* v4.00 : plus de note sur 10 ; 1. réserve, 2. sensation, 3. suite. Une question à la fois ; une question répondue devient une ligne qu'on touche pour la changer. */
  const e = EL(), r = ex.ressenti || {}, nx = ex.next || {}, coh = ex.coh, va = atelier(at).type === 'variante';
  const res = (k, txt) => `<button type="button" class="qres" data-ouvrir="${k}"><span>✓</span><span>${txt}</span><span class="small">✎</span></button>`;
  const sl = (SENSATIONS.find(z => z[0] === r.sens) || [])[1] || '', rq = (RIR_Q.find(q => q[0] === ex.rir) || [])[1] || '';
  const q1 = !ex.rir || OUVERT.has('q1-' + at), q2 = !!ex.rir && (!r.sens || OUVERT.has('q2-' + at)), voir3 = !!ex.rir && !!(r.sens || r.note);
  const sg = voir3 ? suggestionRM(e, at, ex, p) : null;
  return `<div class="bcm moi"><h4><span>✎</span> Fin de l'exercice · ${esc(prenom(e.nom))}</h4>
   ${q1 ? `<p class="bti">1. Combien aurais-tu pu en faire encore, ${p && p.mob === 'puiss' ? 'aussi vite' : 'bien faites'} ?</p><div class="seg">${RIR_Q.map(([k, t]) => `<button type="button" class="${ex.rir === k ? 'ici' : ''}" data-rir="${at}" data-v="${k}">${t}</button>`).join('')}</div>${atelier(at).temps ? '' : `<button type="button" class="lien small" data-rates="${at}">Je n'ai pas tout fini</button>`}` : res('q1-' + at, `1. Réserve : <b>${esc(rq)}</b>${p ? ` <small class="muted">(visé ${esc(reserveVisee(p.mob))})</small>` : ''}`)}
   ${!ex.rir ? '' : q2 ? `<p class="bti">2. Qu'est-ce que tu sens ?</p><div class="chips">${SENSATIONS.map(([k, t]) => `<button type="button" class="${r.sens === k ? 'ici' : ''}${k === 'douleur' ? ' stop' : ''}" data-sens="${k}" data-cle="exos.${at}.ressenti">${esc(t)}</button>`).join('')}</div>` : res('q2-' + at, `2. Sensation : <b>${esc(sl)}</b>`)}${coh && coh.stop ? `<p class="retour stop">⛔ ${esc(coh.msg)}</p>` : ''}
   ${sg ? `<div class="rappel"><p class="small">📈 <b>Ta charge max semble avoir monté</b> : ${sg.reps} rép. à ${fmtKg(sg.charge)} avec de la réserve, soit environ <b>${fmtKg(sg.cm)} → ${fmtKg(sg.est)}</b>. Les charges prévues monteront.</p><div class="rangee"><button type="button" class="bt mini ok" data-majrm="${at}">Mettre à jour</button><button type="button" class="bt mini" data-nonrm="${at}">Non, pas sûr</button></div></div>` : ''}
   ${voir3 ? `<p class="bti">3. La prochaine fois, ${va ? 'le niveau' : 'la charge'} :</p><div class="seg trois">${SUITE3.filter(([k]) => !(k === 'chargeP' && r.sens === 'douleur')).map(([k, t]) => `<button type="button" class="${nx.c === k ? 'ici' : ''}" data-next="${at}" data-v="${k}">${esc(va ? t.replace('léger', 'facile').replace('lourd', 'difficile') : t)}</button>`).join('')}</div>${nx.c && coh && !coh.stop ? `<p class="retour ${coh.ok ? 'ok' : 'non'}">${esc(coh.msg)}</p>` : ''}` : ''}</div>`;
}
/* 18/12/2026 (simplification) : une touche « Tenu / À revoir » sur la respiration et les points observés pendant les séries ;
   un conseil seulement si « À revoir ». Plus de signes, de répétitions propres, d'objectif ni de « conseil utile ». */
function carteCoachM(at, ex, p, a, aut, estCle){
  const e = EL(), av = ex.avis || {}, P_ = esc(prenom(e.nom)), C_ = esc(prenom(aut.nom)), pc = POINT_CLE[at] || (a.crit || [])[0] || '';
  const etat = av.cle === '1' ? ' · ✓ tenu' : av.cle === '0' ? ' · à revoir' : '', manque = !!ex.real && !coachFini(ex);
  return `<details class="bcm coach${manque ? ' a-remplir' : ''}" data-garde="co:${at}"${manque || av.cle === '0' || OUVERT.has('c-' + at) || OUV_G.has('co:' + at) ? ' open' : ''}><summary><span>👀</span> <b>${C_} coache ${P_}</b><small>${etat}</small>${manque ? '<em class="arem">⚠️ à remplir</em>' : ''}<i aria-hidden="true">›</i></summary>
   <p class="bti">${C_}, pendant les séries, ${P_} a-t-il tenu la respiration et les points observés ?</p>
   <p class="small muted">🫁 ${esc(a.resp || 'Souffler pendant l\'effort')} · 🎯 ${esc(pc)}</p>
   <div class="seg deux">${[['1','✓ Tenu'],['0','À revoir']].map(([v, t]) => `<button type="button" class="${av.cle === v ? 'ici' + (v === '0' ? ' rouge' : '') : ''}" data-clevu="${at}" data-v="${v}">${t}</button>`).join('')}</div>
   ${av.cle === '0' ? `<p class="bti">Ton conseil à ${P_}</p><div class="chips">${conseilsPour(ex, p && p.mob).map(c => `<button type="button" class="${av.conseil === c ? 'ici' : ''}" data-conseil="${esc(c)}" data-at="${at}">${esc(c)}</button>`).join('')}</div>` : ''}
   ${av.cle === '1' ? `<p class="bti">Un conseil pour progresser ? <small class="muted">(facultatif)</small></p><div class="chips">${conseilsPour(ex, p && p.mob).map(c => `<button type="button" class="${av.conseil === c ? 'ici' : ''}" data-conseil="${esc(c)}" data-at="${at}">${esc(c)}</button>`).join('')}<button type="button" data-replier="c-${at}">Rien à ajouter</button></div>` : ''}</details>`;
}
function modifierExo(at){
  const e = EL(), a = atelier(at), p = prevuDe(e, SEANCE, at) || {}, ex = (sea(e, SEANCE).exos || {})[at] || {}, re = ex.real || {};
  fenetre(`<h3>Fait autrement · ${esc(a.nom)}</h3><p class="small muted">Note seulement ce qui a changé par rapport au prévu.</p>
   <label class="ch">Séries faites</label><input type="number" inputmode="numeric" id="mSe" value="${re.series || p.series || ''}">
   <label class="ch">${a.temps ? 'Secondes tenues' : 'Répétitions par série'}</label><input type="number" inputmode="numeric" id="mRp" value="${re.reps || p.reps || ''}">
   ${a.type === 'charge' ? `<label class="ch">${libCharge(supDe(e, at))}</label><input type="number" inputmode="decimal" id="mCh" value="${re.charge || (p.charge ? p.charge.charge : '')}">` : ''}
   <div class="rangee" style="margin-top:12px"><button type="button" class="bt act" data-act="valModif" data-at="${at}">Enregistrer</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>`);
}
function changerListe(){
  const S = SEANCE, l = B.listes[S] || LISTES_DEFAUT[S], mob = MOBILE_DU_JOUR[S];
  const dispo = dispoPour(mob);
  /* 17/12/2026 : exercice sans charge max pour un élève présent = grisé (sauf s'il ne reste pas assez de choix) */
  const sm = id => sansMaxPour(id, S).map(e => prenom(e.nom)), okN = dispo.filter(a => !dejaFait(a.id) && !sm(a.id).length).length, bloqueSM = okN >= 3;
  fenetre(`<h3>Exercices de ${S} (${esc(MOBILES[mob].nom)})</h3><p class="small muted">3 ou 4 exercices. ${S === 'S5' ? 'Aucun exercice de la S4, sauf l’exercice repère. ' : S === 'S6' ? 'Aucun exercice de la S4 ni de la S5, sauf l’exercice repère. ' : ''}Gardez si possible le ${esc(atelier(REPERE).nom.toLowerCase())} : il sert à comparer les 3 mobiles en S7. Gardez au moins un exercice du haut du corps et un du bas${mob === 'puiss' ? ' (en Puissance : squat haltères ou hip thrust)' : ''}.</p>
   ${[0, 1, 2, 3].map(i => {const id = l[i] || '';return `<label class="ch">Exercice ${i + 1}${i === 3 ? ' (facultatif)' : ''}</label><select data-liste="${i}">${i === 3 ? '<option value="">— aucun —</option>' : ''}${dispo.map(a => `<option value="${a.id}"${a.id === id ? ' selected' : ''}${(dejaFait(a.id) || bloqueSM && sm(a.id).length) && a.id !== id ? ' disabled' : ''}>${esc(a.nom)} · ${a.zone}${dejaFait(a.id) ? ' · déjà fait' : ''}${sm(a.id).length ? ' · pas de charge max : ' + sm(a.id).join(', ') : ''}</option>`).join('')}</select>`}).join('')}
   <div class="rangee" style="margin-top:12px"><button type="button" class="bt act" data-act="valListe">Enregistrer</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>`);
}
/* ---------- S6 : comparer, choisir, échelle ---------- */
/* v4.00 : la réserve et la sensation remplacent la note moyenne. Réserve et sensation = les plus fréquentes de la séance. */
const plusFreq = l => {const n = {};l.filter(Boolean).forEach(x => n[x] = (n[x] || 0) + 1);return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''};
const libRir = k => (RIR_Q.find(q => q[0] === k) || [])[1] || '';
const libSensX = k => (SENSATIONS.find(q => q[0] === k) || [])[1] || '';
function statsMobile(e, S){
  const ex = Object.values((e.seances[S] || {}).exos || {}).filter(x => x.real && (x.rir || (x.ressenti && x.ressenti.note)));
  if(!ex.length)return null;
  const mob = MOBILE_DU_JOUR[S], ok = ex.filter(x => {const c = coherenceX(mob, x);return c && c.ok}).length;
  return {rir:plusFreq(ex.map(x => x.rir)), sens:plusFreq(ex.map(x => (x.ressenti || {}).sens)), ok, n:ex.length};
}
/* l'exercice repère, fait dans les 3 mobiles : la comparaison la plus juste (seul le mobile change) */
function carteRepere(e){
  const L = Object.keys(MOBILE_DU_JOUR).map(S => [S, ((e.seances[S] || {}).exos || {})[REPERE]]).filter(([, x]) => x && x.real && (x.rir || (x.ressenti || {}).sens));
  if(L.length < 2)return '';
  return `<section class="carte"><h3>Même exercice, mobiles différents</h3><p class="small">${esc(atelier(REPERE).nom)} · ${esc(prenom(e.nom))}</p><table class="tb"><tr><th>Mobile</th><th>Réserve</th><th>Sensation</th></tr>${L.map(([S, x]) => `<tr><td><b style="color:${MOBILES[MOBILE_DU_JOUR[S]].coul}">${MOBILES[MOBILE_DU_JOUR[S]].nom}</b><br><small class="muted">${x.real.series} × ${x.real.reps}${x.real.charge ? ' à ' + fmtKg(x.real.charge) : ''}</small></td><td>${esc(libRir(x.rir)) || '—'}</td><td>${esc(libSensX((x.ressenti || {}).sens)) || '—'}</td></tr>`).join('')}</table></section>`;
}
function carteComparer(){
  const e = EL(), c = e.choix || {}, Ss = Object.keys(MOBILE_DU_JOUR);
  return carteRepere(e) + `<section class="carte act"><h3>Comparer les 3 mobiles et choisir · ${esc(prenom(e.nom))}</h3><table class="tb"><tr><th>Mobile</th><th>Réserve</th><th>Sensation</th><th>Effet obtenu</th></tr>
   ${Ss.map(S => {const m = MOBILE_DU_JOUR[S], st = statsMobile(e, S);return `<tr><td><b style="color:${MOBILES[m].coul}">${MOBILES[m].nom}</b></td><td>${st ? esc(libRir(st.rir)) || '—' : '—'}</td><td>${st ? esc(libSensX(st.sens)) || '—' : '—'}</td><td>${st ? st.ok + ' sur ' + st.n : '—'}</td></tr>`}).join('')}</table>
   <p class="small muted">Réserve et sensation les plus fréquentes. Effet obtenu : exercices où ta réserve et ta sensation étaient celles du mobile.${Ss.some(S => !statsMobile(e, S)) ? ' « — » : séance manquée ou réponses non notées.' : ''}</p>
   ${e.situe && (e.situe.envie || []).length ? `<p class="small">En S1, tu voulais : <b>${e.situe.envie.map(k => esc((QUESTIONS[3].o.find(o => o[0] === k) || [])[1] || '')).filter(Boolean).join(', ')}</b>${suggestion(e.situe) ? ` (mobile ${MOBILES[suggestion(e.situe)].nom})` : ''}. C'est toujours ton but ?</p>` : ''}
   <h4>Mon mobile pour le projet</h4>${e.projet && e.projet.exos && e.projet.exos.length ? `<p class="retour ok">Mobile définitif : <b>${MOBILES[c.mob || e.projet.mob].nom}</b>. Il ne change plus.</p>` : `<div class="mob-choix">${MOBILES_ORDRE.map(m => {const bloque = m === 'puiss' && !e.puissOk;return `<button type="button" class="${c.mob === m ? 'ici' : ''}${bloque ? ' bloque' : ''}" style="--mc:${MOBILES[m].coul}" data-choix="${m}"><img src="${MOB_IMG[m]}" alt=""><span>${c.mob === m ? '✓ ' : bloque ? '🔒 ' : ''}${MOBILES[m].nom}</span></button>`}).join('')}</div>
   ${!e.puissOk ? `<p class="small muted">🔒 Puissance : seulement si ton professeur a validé le niveau confirmé (en S6, ou maintenant avec son QR « Niveau confirmé »).</p><button type="button" class="bt mini" data-act="debloquerPuiss">Le professeur débloque (QR)</button>` : ''}<p class="small"><b>Attention :</b> ce choix est définitif dès que ton projet est construit.</p>`}
   <label class="ch" for="choixPq">Pourquoi ? Quelle sensation te le dit ?</label><textarea id="choixPq" data-texte="choix">${esc(c.pourquoi || '')}</textarea></section>`;
}
function carteEchelle(){
  const e = EL(), voc = vocab(e);
  /* v6.56 : repliée par défaut (remplie une fois, rarement modifiée) ; l'état ouvert reste après chaque saisie */
  return `<details class="carte ech-d" data-garde="ech"${OUV_G.has('ech') ? ' open' : ''}><summary>▸ <h3>Mon échelle de ressentis</h3><span class="small muted">${ECHELLE.filter(([n]) => e.echelle && e.echelle[n]).length} / 10 mots</span></summary><p class="small">Pour chaque niveau, ton mot à toi (pris dans les mots de la classe ou le tien).</p>
   ${ECHELLE.map(([n, t, d, c]) => `<div class="rangee" style="margin:4px 0"><span style="background:${c};border-radius:10px;min-width:44px;text-align:center;font:800 22px/44px var(--d);color:#1c2128">${n}</span><span class="small" style="flex:1">${esc(t)}</span><select data-echelle="${n}" style="flex:1.2;min-height:44px"><option value="">—</option>${[...new Set(voc.concat(e.echelle[n] ? [e.echelle[n]] : []))].map(m => `<option${e.echelle[n] === m ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></div>`).join('')}
   <p class="small"><button type="button" class="lien" data-autremot data-cle="echelle">✏️ ajouter un mot à ma liste</button></p></details>`;
}
/* ---------- S7-S9 : ajustements, analyse, AFL ---------- */
/* v2.1 : « La prochaine fois, je… ». En projet (S7-S9), le choix modifie les paramètres du projet (annulable). */
function exoCourant(at){const s = sea(EL(), SEANCE);s.exos = s.exos || {};return s.exos[at] = s.exos[at] || {}}
function avisDe(at){const x = exoCourant(at);x.avis = x.avis || {par:autre() ? autre().nom : '', signes:[], conseil:''};if(autre())x.avis.par = autre().nom;return x.avis}
/* v4.00 : cohérence = réserve + sensation (coherenceX) ; anciens carnets sans réserve : note + sensation */
function majCoh(at){const x = exoCourant(at), p = prevuDe(EL(), SEANCE, at);if(!p)return;const c = coherenceX(p.mob, x);if(c)x.coh = c;else delete x.coh;majOk(at)}
function majRMSeance(at){const e = EL(), x = exoCourant(at), p = prevuDe(e, SEANCE, at), sg = suggestionRM(e, at, x, p);
  if(sg){majRM(e, at, {cm:sg.est, charge:sg.charge, reps:x.real.reps, date:jour(), mode:'seance', S:SEANCE});x.rmMaj = sg.est;sauver();toast('Charge max : ' + fmtKg(sg.est))}}
function majOk(at){const x = exoCourant(at), p = prevuDe(EL(), SEANCE, at);if(x.next && x.next.c)x.next.ok = choixCoherent(p ? sensSuite(p.mob, x) : null, x.next.c)}
/* v4.00 : en S9 le choix ne change plus le projet (sinon la fiche d'épreuve du prof affichait une charge prévue différente de celle que l'élève avait eue) */
function choisirSuite(at, v){
  const e = EL(), s = sea(e, SEANCE);s.exos = s.exos || {};const x = s.exos[at] = s.exos[at] || {};
  const nx = x.next = x.next || {}, pr = e.projet, px = +SEANCE.slice(1) >= SEANCE_PROJET && +SEANCE.slice(1) < SEANCE_EVAL && pr && pr.exos ? pr.exos.find(z => z.at === at) : null;
  if(px && nx.avant){Object.assign(px, nx.avant);delete nx.avant;const i = e.ajust.map(z => z.S + z.at).lastIndexOf(SEANCE + at);if(i >= 0)e.ajust.splice(i, 1)}
  nx.c = nx.c === v ? '' : v;majOk(at);
  /* v4.00 : la charge max vient d'être relevée → « plus lourd » est déjà obtenu, on ne monte pas en plus d'un couple */
  if(px && nx.c && !(nx.c === 'chargeP' && x.rmMaj)){
    const m = MOBILES[pr.mob] || {}, b = (k, d) => Math.min(m[k][1], Math.max(m[k][0], px[k] + d));nx.avant = Object.assign({}, px);
    if(nx.c === 'serie')px.series = b('series', 1);
    if(nx.c === 'reps')px.reps = b('reps', 2);
    if(nx.c === 'chargeP' || nx.c === 'chargeM'){const c = m.couples, i = Math.min(c.length - 1, Math.max(0, coupleIdx(pr.mob, px.pct) + (nx.c === 'chargeP' ? 1 : -1)));px.pct = c[i][0];if(!atelier(at).temps)px.reps = c[i][1]}
    e.ajust = e.ajust || [];e.ajust.push({S:SEANCE, at, txt:(NEXT_Q.find(q => q[0] === nx.c) || [])[1], pourquoi:nx.pq || '', date:jour()});
  }
  sauver();rendre();
}
function carteAjustements(){
  const e = EL(), pr = e.projet, s = sea(e, SEANCE), ex = s.exos || {};
  const l = pr.exos.filter(x => ex[x.at] && ex[x.at].coh);
  if(!l.length)return `<section class="carte info"><h3>Pour la prochaine séance</h3><p class="small">Note tes ressentis : l'appli te proposera un ajustement pour chaque exercice.</p></section>`;
  s.ajust = s.ajust || {};
  return `<section class="carte act"><h3>Pour la prochaine séance</h3><p class="small muted">L'appli propose, tu décides et tu justifies en une phrase (c'est noté en analyse).</p>${l.map(x => {
    const a = atelier(x.at), coh = ex[x.at].coh, prop = ajuster(pr.mob, x, coh.sens), d = s.ajust[x.at];
    return `<div class="ex${d ? ' fait' : ''}"><header><b>${esc(a.nom)}</b></header><p class="small">${coh.ok ? '✅' : '⚠️'} ${esc(coh.msg)}</p><p><b>Proposition :</b> ${esc(prop.txt)}</p>
     ${d ? `<p class="small">✓ ${d.choix === 'ok' ? 'Accepté' : 'Gardé tel quel'}${d.pourquoi ? ' : « ' + esc(d.pourquoi) + ' »' : ''} <button type="button" class="lien" data-annuler-aj="${x.at}">changer</button></p>`
      : `<label class="ch">Pourquoi ? (une phrase)</label><input type="text" id="pq-${x.at}" maxlength="160" placeholder="ex. ça ne brûlait qu'à la dernière série"><div class="rangee" style="margin-top:8px"><button type="button" class="bt ok mini" data-aj="${x.at}" data-choix="ok">J'accepte</button><button type="button" class="bt mini" data-aj="${x.at}" data-choix="garde">Je garde</button></div>`}</div>`}).join('')}</section>`;
}
function carteAnalyse(){
  const s = sea(EL(), SEANCE);
  return `<section class="carte act"><h3>Mon analyse</h3><p class="small">En 2 phrases : ce qui était conforme à ton mobile, ce que tu changerais.</p><textarea data-texte="analyse">${esc(s.analyse || '')}</textarea></section>`;
}
function carteAfl(){
  const e = EL(), verrou = e.seances.S9 && Object.keys(e.seances.S9).length, rep = EVAL.repartitions.find(r => r[0] === e.afl.rep);
  if(rep && !OUVERT.has('afl'))return `<section class="carte"><button type="button" class="resume" data-ouvrir="afl"><span>🎯</span><span><b>Mon évaluation :</b> ${esc(rep[1])}<br><span class="afl-s">AFL2 S'entraîner : mon carnet · AFL3 Coopérer : mon coaching${verrou ? '' : ' · modifiable jusqu\'à la S9'}</span></span><span class="small">✎</span></button></section>`;
  return `<section class="carte act"><h3>Ton évaluation AFL2 et AFL3 (8 points)</h3><p class="small"><b>AFL2 – S'entraîner :</b> ce que tu notes dans ton carnet (réserve, sensation, choix de la suite).<br><b>AFL3 – Coopérer :</b> ton coaching du partenaire.<br>Choisis ta répartition. ${verrou ? '<b>Verrouillée depuis le début de la S9.</b>' : 'Tu peux la changer jusqu\'au début de la S9.'}</p>
   <div class="choix2">${EVAL.repartitions.map(([k, t]) => `<button type="button" class="${e.afl.rep === k ? 'ici' : ''}" data-afl="${k}"${verrou ? ' disabled' : ''}>${esc(t)}</button>`).join('')}</div>
   <p class="small muted">Rôle AFL3 : ${esc(EVAL.roles[0][1])} pour tous. ${esc(EVAL.roles[0][2])}</p>${rep ? `<button type="button" class="lien" data-replier="afl">Replier</button>` : ''}</section>`;
}

/* ================== Vue : charges ================== */
function vueCharges(){   /* v2.50 : « À trouver » avec ▶ Tester, « Mes charges » en lignes simples, le reste en petit en bas */
  const e = EL(), ats = ATELIERS.filter(a => a.menu), reste = ats.filter(a => !e.rm[a.id]), faits = ats.filter(a => e.rm[a.id]);
  return `<h2>Mes charges max · ${esc(prenom(e.nom))}</h2>${progCharges(e)}
   ${rmVerrou(e) ? '<p class="retour non">🔒 <b>Évaluation en cours (S9)</b> : les charges max ne bougent plus.</p>' : ''}
   <section class="carte cm-liste">${reste.length ? `<h4 class="cm-sec">À trouver (${reste.length})</h4>${reste.map(a => ligneATrouver(a.id, e)).join('')}` : ''}
   ${faits.length ? `<h4 class="cm-sec">Mes charges (${faits.length})</h4>${faits.map(a => ligneTrouvee(a.id, e)).join('')}` : ''}
   <details class="seq-info"><summary>ℹ️ C'est quoi la charge max estimée ?</summary><p class="small">Ce n'est pas le poids que tu peux soulever une fois : c'est une estimation (± 10 %) calculée à partir de ta meilleure série de 3 à 10 répétitions. Elle sert à calculer tes charges. <b>Ne la vérifie jamais.</b></p></details></section>
   <p class="cm-bas"><button type="button" class="lien" data-act="calcLibre">🧮 Calculette</button> · <button type="button" class="lien" data-act="scanRM">📷 Nouveau téléphone ? Récupérer mes données (QR du prof)</button></p>`;
}
function tableauCharges(sup, cm){
  return `<table class="tb"><tr><th>%</th><th>Charge réelle</th><th>Mobile</th></tr>${[30,40,50,55,60,65,70,75,80].map(p => {const r = chargeReelle(sup, cm * p / 100), mobs = MOBILES_ORDRE.filter(k => p >= MOBILES[k].pct[0] && p <= MOBILES[k].pct[1]);
    return `<tr><td><b>${p} %</b></td><td>${r ? `<b>${fmtKg(r.charge)}</b><br><span class="small muted">${esc(r.compo)}</span>` : '—'}</td><td>${mobs.map(k => `<span style="color:${MOBILES[k].coul};font-weight:700">${MOBILES[k].court}</span>`).join(' ')}</td></tr>`}).join('')}</table>`;
}
function calcAtelier(at){calcLibre(at)}
/* v3.7 : calculette modernisée : 2 modes (charge max → %, série → charge max), atelier ou matériel, curseur de % */
let CALC = {mode:'pct', at:'', sup:'hreg', cm:'', ch:'', rp:8, p:60};
function calcLibre(at){
  const e = B ? EL() : null;
  if(at){CALC.at = at;CALC.sup = supDe(e, at);const cm = e && cmDe(e, at);if(cm)CALC.cm = cm;CALC.mode = 'pct'}
  fenetre(`<div class="calc"><div class="rangee" style="justify-content:space-between"><h3>🧮 Calculette</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div><div id="calcZ"></div></div>`);
  rendreCalc();
}
function rendreCalc(){
  const z = $('calcZ');if(!z)return;const e = B ? EL() : null;
  const ats = ATELIERS.filter(a => a.menu && a.type === 'charge');
  const supOk = Object.entries(SUPPORTS).filter(([k, s]) => s.disques || s.fixes);
  const onglets = `<div class="calc-seg"><button type="button" class="${CALC.mode === 'pct' ? 'ici' : ''}" data-calcmode="pct">① J'ai ma charge max</button><button type="button" class="${CALC.mode === 'cm' ? 'ici' : ''}" data-calcmode="cm">② Trouver ma charge max</button></div>`;
  const choixAt = `<label class="ch">Atelier</label><select id="cAt"><option value="">— Matériel libre —</option>${ats.map(a => `<option value="${a.id}"${CALC.at === a.id ? ' selected' : ''}>${esc(a.nom)}${e && e.rm[a.id] ? ' · ' + fmtKg(e.rm[a.id].cm) : ''}</option>`).join('')}</select>
    ${CALC.at ? `<p class="small muted">${esc(SUPPORTS[CALC.sup].nom)}${SUPPORTS[CALC.sup].unite ? ' · ' + esc(SUPPORTS[CALC.sup].unite) : ''}</p>` : `<label class="ch">Matériel</label><select id="cSup">${supOk.map(([k, s]) => `<option value="${k}"${CALC.sup === k ? ' selected' : ''}>${esc(s.nom)}</option>`).join('')}</select>`}`;
  let corps = '';
  if(CALC.mode === 'cm'){
    const ch = num(CALC.ch), rp = +CALC.rp, cm = ch && brzycki(ch, rp);
    corps = `<div class="calc-serie"><div><label class="ch">${libCharge(CALC.sup,'Charge soulevée')}</label><input class="calc-gros" type="number" inputmode="decimal" id="cCh" value="${CALC.ch}" placeholder="ex. 20"></div>
      <div><label class="ch">Répétitions réussies</label><div class="calc-pas"><button type="button" data-crp="-1">−</button><b>${rp}</b><button type="button" data-crp="1">+</button></div></div></div>
      <div class="calc-res">${cm ? `<span>Ta charge max estimée (± 10 %)</span><b>${fmtKg(cm)}</b><small>${fmtKg(ch)} × ${rp} rép. → ${fmtKg(ch)} × 36 ÷ (37 − ${rp})</small><button type="button" class="bt act" data-act="calcUtiliser" data-cm="${cm}">Voir mes charges à chaque % →</button>` : `<span>Entre une charge et 3 à 10 répétitions</span>`}</div>
      <p class="small muted">Plus la série est courte (3 à 6 répétitions), plus l'estimation est juste. Au-delà de 10, elle n'est plus fiable.</p>`;
  } else {
    const cm = num(CALC.cm), p = +CALC.p, r = cm > 0 ? chargeReelle(CALC.sup, cm * p / 100) : null, mob = MOBILES_ORDRE.filter(k => p >= MOBILES[k].pct[0] && p <= MOBILES[k].pct[1]);
    corps = `<label class="ch">${libCharge(CALC.sup,'Ma charge max estimée')}</label><input class="calc-gros" type="number" inputmode="decimal" id="cCm" value="${CALC.cm}" placeholder="ex. 30">
      ${cm > 0 ? `<div class="calc-res" id="cRes"><span>À <b>${p} %</b>${mob.length ? ' · ' + mob.map(k => `<i style="background:${MOBILES[k].coul}">${MOBILES[k].nom}</i>`).join(' ') : ''}</span><b>${r ? fmtKg(r.charge) : '—'}</b>${r ? `<small>${esc(r.compo)}</small>` : ''}</div>
      <input type="range" id="cP" min="30" max="85" step="5" value="${p}" class="calc-curseur" aria-label="Pourcentage">
      <div class="calc-grille">${[40,50,55,60,65,70,75,80].map(q => {const x = chargeReelle(CALC.sup, cm * q / 100), mb = MOBILES_ORDRE.filter(k => q >= MOBILES[k].pct[0] && q <= MOBILES[k].pct[1]);
        return `<button type="button" class="${q === p ? 'ici' : ''}" data-cp="${q}" style="--mc:${mb.length ? MOBILES[mb[0]].coul : '#94a3b8'}"><span>${q} %</span><b>${x ? fmtKg(x.charge) : '—'}</b><small>${mb.map(k => MOBILES[k].court).join(' · ')}</small></button>`}).join('')}</div>` : '<div class="calc-res"><span>Tape ta charge max, ou calcule-la avec ②</span></div>'}`;
  }
  z.innerHTML = onglets + choixAt + corps;
}
function majCalcLibre(){rendreCalc()}

/* ================== Vue : projet ================== */
/* v4.00 : « la prochaine fois, plus lourd / plus léger » dit en S4-S6 est repris quand le même exercice entre dans un projet du MÊME mobile */
function reprendreChoix(e, mob, x){
  const S = Object.keys(MOBILE_DU_JOUR).find(k => MOBILE_DU_JOUR[k] === mob), d = ((e.seances[S] || {}).exos || {})[x.at], c = d && d.real && d.next && d.next.c;
  if(!c)return x;const a = atelier(x.at), pas = c === 'chargeP' ? 1 : c === 'chargeM' ? -1 : 0, L = MOBILES[mob].couples;
  if(a.type === 'variante'){const n0 = d.real.niv != null ? d.real.niv : x.niv, n = Math.min(a.niveaux.length - 1, Math.max(0, n0 + pas));x.niv = n;x.repris = {S, c, bute:pas && n === n0 ? 1 : 0};return x}
  const rm = e.rm[x.at], monte = !!d.rmMaj || !!(rm && [rm].concat(rm.hist || []).some(h => h.mode === 'seance' && h.S === S));   /* charge max relevée ce jour-là (retrouvé aussi après un changement de téléphone) */
  /* point de départ : le couple fait ce jour-là (en Puissance, il dépend du niveau) */
  const i0 = Math.max(0, L.findIndex(k => k[1] === (d.real.l ? Math.max(...d.real.l) : d.real.reps))), i = c === 'chargeP' && monte ? i0 : Math.min(L.length - 1, Math.max(0, i0 + pas));
  x.pct = L[i][0];if(!a.temps)x.reps = L[i][1];x.repris = {S, c, bute:pas && i === i0 && !(c === 'chargeP' && monte) ? 1 : 0, rm:c === 'chargeP' && monte ? 1 : 0};return x;
}
function controleProjet(pr){
  const m = MOBILES[pr.mob], l = [], zones = new Set(pr.exos.map(x => atelier(x.at).zone));
  const n = pr.exos.length;
  if(n < 3 || n > 6)l.push([false, `Projet : 3 à 6 exercices (tu en as ${n}). À chaque séance (S7, S8), tu en fais 3.`]);else l.push([true, `${n} exercices : tu en fais 3 par séance. Le tirage de la S9 se fait parmi ceux que tu as déjà travaillés (S4 à S8) : pense à faire en S8 ceux que tu n\'as jamais faits.`]);
  ['haut', 'bas'].forEach(z => {if(!zones.has(z))l.push([false, `Il manque un exercice ${z === 'haut' ? 'du haut du corps' : 'du bas du corps'} (développement harmonieux).`])});
  if(zones.has('haut') && zones.has('bas'))l.push([true, 'Haut et bas du corps : équilibré.']);
  pr.exos.forEach(x => {const a = atelier(x.at);if(a.plio){if(pr.mob !== 'puiss')l.push([false, `${a.nom} : réservé au mobile Puissance. Remplace-le.`])}else if(!a.menu)l.push([false, `${a.nom} : n'est plus proposé (poids du corps, à l'échauffement). Remplace-le.`]);else if(pr.mob === 'puiss' && !a.puissance)l.push([false, `${a.nom} : ne se travaille pas en Puissance (geste lent ou dos chargé).`])});
  pr.exos.forEach(x => {if(x.series < m.series[0])l.push([false, `${atelier(x.at).nom} : ${m.series[0]} séries au minimum.`])});   /* v4.01 : projets d'avant avec 2 séries */
  const d = dureeProjet(pr.mob, pr.exos.slice(0, 3));l.push([d <= 60, `Durée de 3 exercices en binôme : ${d} min ${d <= 60 ? '(tient dans la séance)' : '(trop long : enlève un exercice ou une série)'}.`]);
  pr.exos.forEach(x => {const a = atelier(x.at);if(a.places)l.push(['info', `${a.nom} : ${a.places} binômes au maximum en même temps, prévois une variante.`]);
    if(a.type === 'charge' && !cmDe(EL(), x.at))l.push([false, `${a.nom} : pas de charge max (saisie directe dans Charges).`])});
  return l;
}
function vueProjet(){
  const e = EL(), pr = e.projet;
  if(!pr){const m = (e.choix && e.choix.mob) || null;
    if(+SEANCE.slice(1) < SEANCE_PROJET && !m)return `<h2>Mon projet · ${esc(prenom(e.nom))}</h2><section class="carte"><p>Le projet commence en <b>S7</b> : tu choisiras alors ton mobile définitif, après avoir éprouvé les trois (S4 Tonification, S5 Volume, S6 Puissance).</p></section>${MOBILES_ORDRE.map(mobileHTML).join('')}`;
    return `<h2>Mon projet · ${esc(prenom(e.nom))}</h2><section class="carte act"><p>${m ? `Ton mobile : <b>${MOBILES[m].nom}</b>. Touche-le pour construire ton projet (il devient définitif).` : 'Choisis ton mobile définitif :'}</p><div class="mob-choix">${MOBILES_ORDRE.map(k => {const bl = k === 'puiss' && !e.puissOk;return `<button type="button" class="${m === k ? 'ici' : ''}${bl ? ' bloque' : ''}" style="--mc:${MOBILES[k].coul}" data-nouveau-projet="${k}"><img src="${MOB_IMG[k]}" alt=""><span>${bl ? '🔒 ' : ''}${MOBILES[k].nom}</span></button>`}).join('')}</div>${!e.puissOk ? '<p class="small muted">🔒 Puissance : sur avis du professeur (niveau confirmé).</p>' : ''}</section>${MOBILES_ORDRE.map(mobileHTML).join('')}`}
  const m = MOBILES[pr.mob], ctrl = controleProjet(pr);
  const dispo = dispoPour(pr.mob).filter(a => !pr.exos.some(x => x.at === a.id));
  return `<h2>Mon projet · ${esc(prenom(e.nom))}</h2>
   <div class="mob-bandeau"><img src="${MOB_IMG[pr.mob]}" alt=""><span>Mon mobile : ${esc(m.nom)} · ${esc(m.theme)}</span></div>
   <section class="carte"><p>Mobile : <b style="color:${m.coul}">${m.nom}</b> (${m.theme}) · ${m.pct[0]}-${m.pct[1]} % · ${m.series[0]}-${m.series[1]} séries · ${m.reps[0]}-${m.reps[1]} rép. · récup ${m.recup}</p><span class="small muted">· mobile définitif</span></section>
   ${pr.exos.map((x, i) => {const a = atelier(x.at);return `<div class="ex"><header><b>${i + 1}. ${esc(a.nom)}</b></header><p class="small muted">${esc(a.groupe)} · ${a.zone}</p>
     <div class="rangee">${pasHTML(i, 'series', x.series, 'séries')}${a.temps || a.type === 'charge' ? '' : pasHTML(i, 'reps', x.reps, 'rép.')}</div>
     ${a.type === 'charge' ? `<div class="chips couples">${m.couples.map((c, k) => `<button type="button" class="${x.pct === c[0] && x.reps === c[1] ? 'ici' : ''}" data-couple="${i}" data-k="${k}">${k + 1}) ${coupleTxt(c)}</button>`).join('')}</div>${m.couples.some(c => x.pct === c[0] && x.reps === c[1]) ? '' : `<p class="small muted">Actuellement ${x.pct} % × ${x.reps} : choisis un couple.</p>`}` : ''}
     ${a.niveaux ? `<div class="chips">${a.niveaux.map((t, k) => `<button type="button" class="${x.niv === k ? 'ici' : ''}" data-pniv="${i}" data-k="${k}" title="${esc(t)}">Niv. ${k + 1}</button>`).join('')}</div>` : ''}${x.repris ? `<p class="small">Tu avais dit en ${x.repris.S} : <b>${SUITE_TXT[x.repris.c] || 'pareil'}</b>${x.repris.rm ? '. Ta charge max a déjà monté.' : x.repris.bute ? x.repris.c === 'chargeM' ? '. C’est déjà le réglage le plus léger de ce mobile : si c’était trop dur, refais ton test 10 RM.' : '. C’est déjà le réglage le plus lourd de ce mobile.' : x.repris.c === 'garde' ? '.' : ' : c’est repris ici.'}</p>` : ''}<p style="margin:8px 0 0;text-align:right"><button type="button" class="lien small retirer-l" data-retirer="${i}">Retirer cet exercice</button></p></div>`}).join('')}
   <section class="carte"><label class="ch" for="ajEx">Ajouter un exercice</label><select id="ajEx"><option value="">—</option>${['haut', 'bas'].map(z => `<optgroup label="${z === 'haut' ? 'Haut du corps' : 'Bas du corps'}">${dispo.filter(a => a.zone === z).map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join('')}</optgroup>`).join('')}</select></section>
   <section class="carte ${ctrl.every(c => c[0] === true || c[0] === 'info') ? 'info' : ''}"><h3>Vérification</h3>${ctrl.map(([ok, t]) => `<p class="small">${ok === 'info' ? 'ℹ️' : ok ? '✅' : '⚠️'} ${esc(t)}</p>`).join('')}</section>
   ${e.ajust.length ? `<section class="carte"><h3>Mes ajustements</h3>${e.ajust.map(a => `<p class="small"><b>${a.S} · ${esc(atelier(a.at).nom)}</b> : ${esc(a.txt)}${a.pourquoi ? ' · « ' + esc(a.pourquoi) + ' »' : ''}</p>`).join('')}</section>` : ''}`;
}
function pasHTML(i, k, v, u){return `<span class="rangee" style="gap:4px"><button type="button" class="bt mini" data-pas="${i}" data-k="${k}" data-d="-1">−</button><b style="min-width:64px;text-align:center">${v} ${u}</b><button type="button" class="bt mini" data-pas="${i}" data-k="${k}" data-d="1">+</button></span>`}
function bornes(mob, k){const m = MOBILES[mob];return k === 'pct' ? m.pct : k === 'series' ? m.series : m.reps}

/* ================== Vue : carnet ================== */
function resumeBilan(b){return ['obj', 'cons', 'vecu', 'reg', 'sur', 'role'].filter(k => b[k]).map(k => `${{obj:'objectif', cons:'consignes', vecu:'effort', reg:'prochaine fois', sur:'sur', role:'rôle'}[k]} : ${esc(bilanLib(k, b[k]))}`).join(' · ') + (b.reussi ? ` · réussi : « ${esc(b.reussi)} »` : '') + (b.ameliorer ? ` · à améliorer : « ${esc(b.ameliorer)} »` : '')}
function carteHistoBilans(e){
  const l = SEANCES_IDS.filter(S => +S.slice(1) >= SEANCE_MOBILE[0] && (e.seances[S] || {}).bilan);
  if(!l.length)return '';
  return `<section class="carte"><h3>📝 Mes bilans</h3><div class="tb-defil"><table class="tb"><tr><th>Séance</th><th>Objectif</th><th>Consignes</th><th>Effort</th><th>Prochaine fois</th><th>Rôle</th></tr>
   ${l.map(S => {const b = e.seances[S].bilan;return `<tr><td><b>${S}</b></td><td>${esc(bilanLib('obj', b.obj))}</td><td>${esc(bilanLib('cons', b.cons))}</td><td>${esc(bilanLib('vecu', b.vecu))}</td><td>${esc(bilanLib('reg', b.reg))}${b.sur ? ' · ' + esc(bilanLib('sur', b.sur)) : ''}</td><td>${esc(bilanLib('role', b.role))}</td></tr>`}).join('')}</table></div>
   ${l.filter(S => e.seances[S].bilan.ameliorer).map(S => `<p class="small">${S} · à améliorer : « ${esc(e.seances[S].bilan.ameliorer)} »</p>`).join('')}</section>`;
}
function vueCarnet(){
  const e = EL();
  return `<h2>Carnet · ${esc(e.nom)}</h2>
   ${e.situe && suggestion(e.situe) ? `<p>Je me situe : mobile suggéré <b>${MOBILES[suggestion(e.situe)].nom}</b>.</p>` : ''}
   ${e.choix && e.choix.mob ? `<div class="mob-bandeau"><img src="${MOB_IMG[e.choix.mob]}" alt=""><span>Mon mobile : ${esc(MOBILES[e.choix.mob].nom)}</span></div><p>Mobile choisi : <b>${MOBILES[e.choix.mob].nom}</b>${e.choix.pourquoi ? ' · « ' + esc(e.choix.pourquoi) + ' »' : ''}</p>` : ''}
   ${SEANCES_IDS.map(S => {const s = e.seances[S];if(!s || !Object.keys(s).length)return '';const ex = Object.entries(s.exos || {});
     return `<section class="carte"><h3>${S} · ${esc(seanceById(S).titre)}</h3>${absent(e, S) ? '<p class="retour non">Absent(e) à cette séance.</p>' : ''}${s.forme ? `<p class="small">Forme : ${FORME[s.forme - 1][1]} ${FORME[s.forme - 1][2]}</p>` : ''}${s.ech && s.ech.pouls ? `<p class="small">Pouls d'échauffement : ${s.ech.pouls}</p>` : ''}
      ${ex.length ? `<table class="tb"><tr><th>Exercice</th><th>Réalisé</th><th>Réserve et sensation</th></tr>${ex.map(([at, x]) => `<tr><td>${esc(atelier(at).nom)}</td><td>${x.real ? `${x.real.l ? x.real.l.join('-') : `${x.real.series}×${x.real.reps}`}${x.real.charge ? ' · ' + fmtKg(x.real.charge) : ''}` : '—'}</td><td>${x.rir || (x.ressenti && (x.ressenti.note || x.ressenti.sens)) ? `${[x.rir ? 'encore ' + libRir(x.rir) : x.ressenti.note ? x.ressenti.note + '/10' : '', esc(libSensX((x.ressenti || {}).sens))].filter(Boolean).join(' · ')} ${x.coh ? (x.coh.stop ? '⛔' : x.coh.ok ? '✅' : '⚠️') : ''}` : '—'}</td></tr>`).join('')}</table>` : ''}
      ${s.analyse ? `<p class="small"><b>Analyse :</b> ${esc(s.analyse)}</p>` : ''}${s.bilan ? `<p class="small"><b>Bilan :</b> ${resumeBilan(s.bilan)}</p>` : ''}</section>`}).join('')}
   ${carteHistoBilans(e)}
   <section class="carte"><h3>Charges de référence</h3>${Object.keys(e.rm).length ? Object.entries(e.rm).map(([at, r]) => `<p class="small">${esc(atelier(at).nom)} : ${r.dix ? `${lib10(r)} <b>${fmtKg(r.dix)}</b> · ` : ''}charge max estimée <b>${fmtKg(r.cm)}</b> (${MODE_RM[r.mode] || r.mode}, ${esc(r.date)})</p>`).join('') : '<p class="small muted">Pas encore de test.</p>'}
    ${ATELIERS_TEST.some(id => !e.rm[id]) ? `<p class="small">⏳ À rattraper : ${ATELIERS_TEST.filter(id => !e.rm[id]).map(id => esc(atelier(id).nom)).join(', ')}.</p>` : ''}</section>`;
}

/* ================== Vue : envoyer ================== */
function vueEnvoyer(){
  const der = (B.envois || []).slice(-1)[0], n = +SEANCE.slice(1);
  const manque = n >= SEANCE_MOBILE[0] ? B.e.filter(x => !absent(x) && x.seances[SEANCE] && Object.keys(x.seances[SEANCE]).length && !bilanComplet(x, SEANCE)) : [];
  return `<h2>Envoyer le carnet</h2>${manque.length ? `<p class="retour non">Il manque le bilan de ${manque.map(x => esc(prenom(x.nom))).join(' et de ')} en ${SEANCE} (30 secondes) : onglet Séance, dernière séquence.</p>` : ''}
   <section class="carte act"><h3>▦ QR de la séance</h3>
    <div class="puces">${SEANCES_IDS.map(S => `<button type="button" class="${S === SEANCE ? 'ici' : ''}${B.e.some(x => Object.keys(x.seances[S] || {}).length) ? ' fait' : ''}" data-qrseance="${S}">${S}</button>`).join('')}</div>
    <button type="button" class="bt act pleine" data-qrseance="${SEANCE}">${gristDe() ? '📤 Envoyer au prof' : '▦ Montrer le QR au prof'} · ${SEANCE}</button>
    <p class="small muted">Une autre séance ? Touche son numéro.</p></section>
   ${!DEMO && !installeeV() ? `<section class="carte"><h3>📲 Installe l'appli</h3>
    <p>Ajoutée à l'écran d'accueil, elle garde ton carnet. Sinon, le téléphone peut l'effacer après quelques jours.</p>
    <details><summary>Comment ?</summary><p class="small">iPhone (Safari) : bouton Partager ⬆, puis « Sur l'écran d'accueil ».<br>Android (Chrome) : menu ⋮, puis « Ajouter à l'écran d'accueil » ou « Installer l'appli ».<br>Ensuite, ouvre toujours l'appli depuis son icône.</p></details></section>` : ''}
   <section class="carte"><h3>📤 Secours : fichier pour le Nuage</h3>
    <button type="button" class="bt act pleine" data-act="exporter">Télécharger le carnet</button>${CLASSES[B.classe] && CLASSES[B.classe].u ? `<a class="bt pleine" style="margin-top:8px" href="${esc(CLASSES[B.classe].u)}" target="_blank" rel="noopener">☁️ Ouvrir le dépôt Nuage de la classe</a>` : ''}${navigator.share ? `<button type="button" class="bt pleine" style="margin-top:8px" data-act="partager">Partager le fichier</button>` : ''}
    <p class="small muted">${der ? 'Dernier envoi : ' + esc(der) : 'Pas encore envoyé.'}</p></section>

   <details class="carte tel-d"><summary><b>Ce téléphone</b> · fermer ou supprimer le carnet</summary><p class="small">Les noms restent sur ce téléphone, dans le QR lu par la tablette du professeur et dans le fichier envoyé au professeur. Rien n'est envoyé ailleurs.</p><div class="rangee"><button type="button" class="bt mini" data-act="fermerCarnet">Fermer le carnet</button><button type="button" class="bt mini danger" data-act="supprimer">Supprimer ce carnet</button></div></details>`;
}
function fichierCarnet(){
  const o = JSON.parse(JSON.stringify(B));delete o.code;o.exporte = new Date().toISOString();o.version = MUSCU_VERSION;
  const nom = `muscu_${(B.classe || 'classe').replace(/[^\w-]+/g, '')}_${B.e.map(x => initiales(x.nom)).join('-')}_${jour()}.json`;
  return {nom, blob:new Blob([JSON.stringify(o, null, 1)], {type:'application/json'})};
}
function exporter(){
  const f = fichierCarnet(), a = document.createElement('a');a.href = URL.createObjectURL(f.blob);a.download = f.nom;document.body.appendChild(a);a.click();setTimeout(() => {URL.revokeObjectURL(a.href);a.remove()}, 1000);
  if(!DEMO){B.envois = (B.envois || []).concat(new Date().toLocaleString('fr-FR'));sauver()}toast('Fichier téléchargé : dépose-le dans le Nuage');rendre();
}
async function partager(){
  const f = fichierCarnet(), file = new File([f.blob], f.nom, {type:'application/json'});
  try{await navigator.share({files:[file], title:'Carnet de musculation'});if(!DEMO){B.envois = (B.envois || []).concat(new Date().toLocaleString('fr-FR'));sauver()}rendre()}catch(e){if(e.name !== 'AbortError')exporter()}
}

/* ================== v6.0 : récupérer un carnet (fichier JSON exporté) ================== */
let IMPORT = null;
const numVersion = v => String(v || '').replace(/^v/, '').split('.').map(x => parseInt(x, 10) || 0);
const cmpVersion = (a, b) => {const x = numVersion(a), y = numVersion(b);for(let i = 0;i < 3;i++){if((x[i] || 0) !== (y[i] || 0))return (x[i] || 0) - (y[i] || 0)}return 0};
function choisirImport(){
  const inp = document.createElement('input');inp.type = 'file';inp.accept = '.json,application/json';
  inp.onchange = () => {const f = inp.files && inp.files[0];if(!f)return;if(f.size > 3e6)return toast('Fichier trop gros pour un carnet.');
    const r = new FileReader();r.onload = () => verifierImport(String(r.result));r.onerror = () => toast('Lecture du fichier impossible.');r.readAsText(f)};
  inp.click();
}
function verifierImport(txt){
  let o = null;try{o = JSON.parse(txt)}catch(e){return fenetre(`<h3>Fichier illisible</h3><p>Ce fichier n'est pas un carnet de musculation (format JSON abîmé).</p><button type="button" class="bt pleine" data-act="fermerFen">Fermer</button>`)}
  const err = [];
  if(!o || o.app !== 'musculation-eleves')err.push('Ce fichier ne vient pas de l\'appli Musculation élève.');
  else{if(typeof o.id !== 'string' || !o.id)err.push('Identifiant du carnet manquant.');
    if(!Array.isArray(o.e) || !o.e.length || o.e.length > 3 || o.e.some(x => !x || typeof x.nom !== 'string' || typeof x.rm !== 'object' || typeof x.seances !== 'object'))err.push('Liste des élèves abîmée.');
    if(o.version && cmpVersion(o.version, MUSCU_VERSION) > 0)err.push(`Fichier fait avec une version plus récente (${esc(o.version)}) : mets d'abord l'appli à jour.`)}
  if(err.length)return fenetre(`<h3>Import impossible</h3><ul class="ats">${err.map(t => `<li>${t}</li>`).join('')}</ul><button type="button" class="bt pleine" data-act="fermerFen">Fermer</button>`);
  IMPORT = o;const deja = CARNETS[o.id], nbRm = o.e.reduce((a, x) => a + Object.keys(x.rm || {}).length, 0);
  fenetre(`<h3>📥 Récupérer ce carnet ?</h3><p><b>${esc(o.e.map(x => x.nom).join(' & '))}</b>${o.classe ? ' · ' + esc(o.classe) : ''}</p>
   <p class="small">Exporté le ${o.exporte ? esc(new Date(o.exporte).toLocaleString('fr-FR')) : '?'} · version ${esc(o.version || 'ancienne')} · ${nbRm} charge(s) de référence.</p>
   ${o.version && cmpVersion(o.version, MUSCU_VERSION) < 0 ? `<p class="small muted">Fichier d'une version plus ancienne : il reste lisible, rien n'est perdu.</p>` : ''}
   ${deja ? `<p class="retour non">⚠️ Ce carnet existe déjà sur ce téléphone (modifié le ${esc(new Date(deja.maj || 0).toLocaleString('fr-FR'))}). Il sera <b>remplacé</b> par le fichier ; l'actuel est gardé en copie de sécurité.</p>` : ''}
   <p class="small">Choisissez un code secret du binôme (4 chiffres) pour ce téléphone :</p><input type="password" inputmode="numeric" maxlength="4" id="iCode" class="code" autocomplete="off"><p class="small" id="iErr" style="color:var(--alerte);font-weight:700;min-height:1.3em"></p>
   <div class="rangee"><button type="button" class="bt act" data-act="valImport">${deja ? 'Remplacer' : 'Récupérer'}</button><button type="button" class="bt" data-act="fermerFen">Annuler</button></div>`);
}
async function validerImport(){
  const o = IMPORT, code = ($('iCode') || {}).value || '';if(!o)return;
  if(!/^\d{4}$/.test(code.trim())){$('iErr').textContent = 'Le code secret : 4 chiffres.';return}
  if(CARNETS[o.id]){const sv = lire('mue-sauvegardes', []);sv.push({date:new Date().toISOString(), carnet:CARNETS[o.id]});ecrire('mue-sauvegardes', sv.slice(-5))}
  const c = JSON.parse(JSON.stringify(o));delete c.exporte;c.importe = new Date().toISOString();c.maj = Date.now();c.code = await empreinte(c.id, code.trim());
  c.listes = c.listes || {};c.envois = c.envois || [];c.motsClasse = c.motsClasse || [];c.e.forEach(x => {x.tests = x.tests || {};x.niv = x.niv || {};x.echelle = x.echelle || {};x.afl = x.afl || {rep:'', role:''};x.ajust = x.ajust || []});
  CARNETS[c.id] = c;if(!ecrire(CLE, CARNETS))return;IMPORT = null;fermerFen();rendre();toast('Carnet récupéré : ouvre-le avec votre code.');
}

/* ================== Démo ================== */
function binomeDemo(){
  const e1 = nouvelEleve('Léa MARTIN'), e2 = nouvelEleve('Hugo BERNARD');
  e1.situe = {freq:'2', bien:'Oui', ecran:'2 à 4 h', envie:['galbe', 'tonus']};e2.situe = {freq:'4', bien:'Oui', ecran:'Moins de 2 h', envie:['sport']};
  const rm = (e, l) => l.forEach(([at, cm]) => e.rm[at] = {cm, charge:Math.round(cm * .75), reps:10, date:'2026-11-17', mode:'test'});
  rm(e1, [['dch', 14], ['dc', 24], ['rowh', 12], ['curlb', 16], ['extri', 14], ['dm', 8], ['fentes', 10], ['squath', 16], ['hip', 30], ['rowb', 20]]);
  e1.rm.dch.hist = [{cm:12, date:'2026-11-10', mode:'test'}];   // v2.2 : historique de démonstration
  rm(e2, [['dch', 22], ['dc', 40], ['rowh', 18], ['curlb', 26], ['extri', 22], ['dm', 13], ['fentes', 16], ['squath', 24], ['sdtj', 20]]);
  e1.tests.dc = {series:[{charge:12, valides:10, norep:0}, {charge:16, valides:10, norep:0}, {charge:20, valides:7, norep:1}], ressentis:{premiere:{note:4, mot:'léger'}, derniere:{note:8, mot:'ça brûle'}}};
  e1.seances.S1 = {ech:{pouls:148, debut:{note:3, mot:'chaud'}, fin:{note:5, mot:'essoufflé'}}, circuit:Object.fromEntries(CIRCUIT_S1.slice(0, 10).map(x => [x, true]))};
  e1.seances.S4 = {forme:4, exos:{dch:{real:{series:3, reps:15, charge:7}, ressenti:{note:6, mot:'ça picote', sens:'locale'}}, rowh:{real:{series:3, reps:15, charge:7}, ressenti:{note:4, mot:'léger', sens:'rien'}}}};
  e1.seances.S5 = {forme:3, exos:{dch:{real:{series:4, reps:10, charge:10}, ressenti:{note:8, mot:'ça gonfle', sens:'brulure'}}, squath:{real:{series:4, reps:10, charge:11}, ressenti:{note:8, mot:'ça brûle', sens:'brulure'}}}};
  e1.seances.S6 = {forme:4, exos:{hip:{real:{series:4, reps:5, charge:14}, ressenti:{note:6, mot:'compact', sens:'tension'}}}};
  [['S4', 'tonif'], ['S5', 'volume'], ['S6', 'puiss']].forEach(([S, m]) => Object.values(e1.seances[S].exos).forEach(x => {delete x.ressenti.note;delete x.ressenti.mot}));
  const H = 'Hugo BERNARD';   // v2.1 : analyses et coaching de démonstration
  Object.assign(e1.seances.S4.exos.dch, {rir:'34', next:{c:'garde', ok:true}, avis:{par:H, cle:'0', signes:[], conseil:'Ralentis la descente'}});
  Object.assign(e1.seances.S4.exos.rowh, {rir:'5', next:{c:'reps', ok:true}, avis:{par:H, cle:'1', signes:[], conseil:'Tu peux monter la charge'}});
  Object.assign(e1.seances.S5.exos.dch, {aide:'1', rir:'0', next:{c:'chargeP', ok:false, pq:''}, avis:{par:H, cle:'0', signes:["Dos qui s'arrondit ou se creuse"], conseil:''}});
  Object.assign(e1.seances.S6.exos.hip, {rir:'34', next:{c:'garde', ok:true}, avis:{par:H, cle:'1', signes:[], propres:5, conseil:'Plus vite à la montée', obj:{k:'reps', v:12}}});
  e1.seances.S4.exos.rowh.next.c = 'chargeP';
  Object.assign(e1.seances.S5.exos.squath, {rir:'12', next:{c:'garde', ok:true}, avis:{par:H, cle:'1', signes:[], conseil:'Ralentis la descente'}});
  e1.seances.S6.exos.dch = {real:{series:4, reps:6, charge:4}, ressenti:{sens:'tension'}, rir:'5', next:{c:'garde', ok:true}, avis:{par:H, cle:'1', signes:[], rien:1}};
  [['S4', 'tonif'], ['S5', 'volume'], ['S6', 'puiss']].forEach(([S, m]) => Object.values(e1.seances[S].exos).forEach(x => x.coh = coherenceX(m, x)));
  e1.afl = {rep:'4/4', role:'coach'};
  e1.choix = {mob:'volume', pourquoi:"C'est en Volume que j'ai senti mes muscles gonfler, et c'est ce que je cherche."};
  e1.echelle = {3:'léger', 5:'chaud', 6:'ça picote', 7:'ça brûle', 8:'ça gonfle', 10:'je bloque'};
  e1.projet = {mob:'volume', exos:[{at:'dch', series:4, reps:10, pct:70}, {at:'rowh', series:4, reps:10, pct:70}, {at:'squath', series:4, reps:10, pct:70}, {at:'hip', series:4, reps:10, pct:70}]};
  return {id:'demo0000', v:1, app:'musculation-eleves', classe:'DÉMO', cree:jour(), equipe:'B', listes:{}, motsClasse:['intense', 'lourd'], envois:[], e:[e1, e2]};
}

/* ================== Événements ================== */
document.addEventListener('toggle', ev => {const d = ev.target;if(d.dataset && d.dataset.wdet){d.open ? OUV_ECH.add(d.dataset.wdet) : OUV_ECH.delete(d.dataset.wdet)}}, true);
document.addEventListener('click', async ev => {
  const t = ev.target.closest('button,[data-fond]');if(!t)return;
  if(t.matches('[data-fond]')){if(ev.target === t)fermerFen();return}
  const d = t.dataset;ANCRE = t;
  if(d.x){ANCRE = null;exoClic(d);return}
  if(d.onglet){ONGLET = d.onglet;rendre();window.scrollTo(0, 0);return}
  if(d.qui != null){P = +d.qui;rendre();return}
  /* v2.67 : « Sa fiche › » : la fiche du partenaire pour le même exercice, même séquence ouverte, l'écran se place dessus */
  if(d.partex != null && +d.partex === P)return;
  if(d.partex != null){const sq0 = t.closest('[id^="seq-"]'), k = sq0 ? sq0.id.slice(4) : null;P = +d.partex;if(k){const sq = etatSeq(EL(), SEANCE);sq.ouv = k;sauver()}ANCRE = null;rendre();
    const el = document.getElementById('ex-' + d.at), q = document.querySelector('.qui');
    if(el)window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - (q ? q.offsetHeight : 0) - 8));
    toast('✏️ Fiche de ' + prenom(EL().nom));return}
  /* v6.15 : « Passer aux saisies de … » : même séquence ouverte chez le partenaire, l'écran se place dessus */
  if(d.tour != null){P = +d.tour;const k = d.tseq;if(k){const sq = etatSeq(EL(), SEANCE);sq.ouv = k;sauver()}ANCRE = null;rendre();
    const el = k && document.getElementById('seq-' + k), q = document.querySelector('.qui');
    if(el)window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - (q ? q.offsetHeight : 0) - 8));
    toast('✏️ Saisies de ' + prenom(EL().nom));return}
  if(d.seance){if(t.closest('.se-grille'))fermerFen();SEANCE = d.seance;rendre();window.scrollTo(0, 0);return}
  if(d.act === 'seancesListe'){ouvrirSeances();return}
  if(d.carnet){ouvrir(d.carnet);return}
  if(d.selclasse){SEL = {classe:d.selclasse, noms:[]};rendre();return}
  if(d.selnom){const i = SEL.noms.indexOf(d.selnom);i < 0 ? (SEL.noms.length < 3 ? SEL.noms.push(d.selnom) : toast('3 élèves au maximum.')) : SEL.noms.splice(i, 1);rendre();return}
  if(d.note && d.cle){const o = d.cle === 'echelle' ? null : objetCle(d.cle, true);if(o){o.note = +d.note;apresRessenti(d.cle)}T ? rendreTest() : rendre();return}
  if(d.mot != null && d.cle){const o = objetCle(d.cle, true);o.mot = o.mot === d.mot ? '' : d.mot;apresRessenti(d.cle);T ? rendreTest() : rendre();return}
  if(t.hasAttribute('data-autremot')){const m = (prompt('Ton mot :') || '').trim().slice(0, 30);if(!m)return;B.motsClasse = [...new Set((B.motsClasse || []).concat(m))];
    if(d.cle !== 'echelle'){const o = objetCle(d.cle, true);o.mot = m;apresRessenti(d.cle)}else sauver();T ? rendreTest() : rendre();return}
  if(d.rnote && d.cle){const o = objetCle(d.cle, true);o.note = +d.rnote;apresRessenti(d.cle);T ? rendreTest() : rendre();return}
  if(d.sens && d.cle){const o = objetCle(d.cle, true);o.sens = d.sens;if(d.cle.startsWith('exos.'))OUVERT.delete('q2-' + d.cle.split('.')[1]);apresRessenti(d.cle);rendre();return}
  if(d.forme){sea(EL(), SEANCE).forme = +d.forme;sauver();rendre();return}
  if(d.next && d.v){choisirSuite(d.next, d.v);return}
  if(d.rir && d.v){poserRir(d.rir, d.v);OUVERT.delete('q1-' + d.rir);sauver();rendre();return}
  if(d.rates){fenRates(d.rates);return}
  if(d.aide && d.v){const x = exoCourant(d.aide);x.aide = x.aide === d.v ? '' : d.v;sauver();rendre();return}
  if(d.clevu){const v = avisDe(d.clevu);v.cle = v.cle === d.v ? '' : d.v;OUVERT[v.cle === '1' && !v.conseil ? 'add' : 'delete']('c-' + d.clevu);/* « Tenu » : on propose un conseil facultatif avant de replier */sauver();rendre();return}
  if(d.propres){const v = avisDe(d.propres), p = prevuDe(EL(), SEANCE, d.propres), mx = p ? p.reps : 30;v.propres = Math.max(0, Math.min(mx, (v.propres != null ? v.propres : mx) + (v.propres != null ? +d.d : 0)));sauver();rendre();return}
  if(d.objk){const v = avisDe(d.objk);v.obj = v.obj && v.obj.k === d.v ? null : {k:d.v, v:''};sauver();rendre();return}
  if(d.majrm){majRMSeance(d.majrm);rendre();return}
  if(d.nonrm){exoCourant(d.nonrm).rmNon = true;sauver();rendre();return}
  if(d.excle){sea(EL(), SEANCE).exCle = d.excle;sauver();rendre();return}
  if(d.ouvrir){OUVERT.add(d.ouvrir);rendre();return}
  if(d.replier){OUVERT.delete(d.replier);rendre();const z = $('ex-' + d.replier);if(z)z.scrollIntoView({block:'nearest'});return}
  if(d.vit){const s = sea(EL(), SEANCE);s.exos = s.exos || {};const x = s.exos[d.vit] = s.exos[d.vit] || {};x.vit = !x.vit;majOk(d.vit);sauver();rendre();return}
  if(d.circuit){const s = sea(EL(), 'S1');s.circuit = s.circuit || {};s.circuit[d.circuit] = !s.circuit[d.circuit];sauver();rendre();return}
  if(d.situe){const e = EL();e.situe = e.situe || {};if(d.multi){const l = e.situe[d.situe] = e.situe[d.situe] || [];const i = l.indexOf(d.v);i < 0 ? l.push(d.v) : l.splice(i, 1)}else e.situe[d.situe] = d.v;sauver();rendre();return}
  if(d.fiche){ouvrirFiche(d.fiche);return}
  if(d.chrono){lancerChrono(d.chrono);return}
  if(d.jour){const e = EL(), s = sea(e, SEANCE), j = jourDe(e, SEANCE).slice(), i = j.indexOf(d.jour);if(i >= 0)j.splice(i, 1);else{if(j.length >= 3)return toast('3 exercices : retire-en un d\'abord.');j.push(d.jour)}s.jour = j;sauver();rendre();return}
  if(d.tman){const e = EL(), l = e.tirageMan = e.tirageMan || [], i = l.indexOf(d.tman);i >= 0 ? l.splice(i, 1) : (l.length < 3 ? l.push(d.tman) : toast('3 exercices.'));rendre();return}
  if(d.calcmode){CALC.mode = d.calcmode;rendreCalc();return}
  if(d.crp){CALC.rp = Math.min(10, Math.max(3, +CALC.rp + +d.crp));rendreCalc();return}
  if(d.cp){CALC.p = +d.cp;rendreCalc();return}
  if(d.wc){const k = d.wc, on = (sea(EL(), SEANCE).ech || {}).wc, etait = !!(on && on.includes(k));
    {const x = sea(EL(), SEANCE);x.ech = x.ech || {};x.ech.wc = x.ech.wc || [];const i = x.ech.wc.indexOf(k);if(etait && i >= 0)x.ech.wc.splice(i, 1);else if(!etait && i < 0)x.ech.wc.push(k);
     if(k === 'P3' && !etait && !x.ech.wc.includes('gainage'))x.ech.wc.push('gainage')}
    sauver();rendre();return}
  if(d.wtim){wTimer(+d.wtim);return}
  if(d.wta === 'stop'){if(WT){clearInterval(WT.i);WT = null}const w = $('wtimer');if(w)w.hidden = true;return}
  if(d.poster){ouvrirPoster(d.poster);return}
  if(d.ech){ouvrirEchauf(d.ech);return}
  if(d.test){ouvrirTest(d.test);return}
  if(d.tsw != null){const i = +d.tsw;if(T && i === T.el)return;changerTest(i);return}
  if(d.chfiche){ficheCharge(d.chfiche);return}
  if(d.direct){fermerFen();saisieDirecte(d.direct);return}
  if(d.tdisq){const sp = SUPPORTS[supT()];T.charge = Math.max(sp.vide, +(T.charge + 2 * +d.tdisq).toFixed(1));rendreTest();return}
  if(d.tkg){const sp = SUPPORTS[supT()];if(T.phase === 'recup')T.ouvCh = 1;T.charge = Math.max(sp.vide, +(T.charge + +d.tkg).toFixed(1));rendreTest();return}
  if(d.tfix){const p = chargesPossibles(supT()), k = p.indexOf(T.charge), n = p[Math.max(0, Math.min(p.length - 1, (k < 0 ? 0 : k) + +d.tfix))];if(n != null)T.charge = n;rendreTest();return}
  if(d.treserve){T.reserve = d.treserve;T.charge = monteeConseillee(supT(), T.base, d.treserve, T.at, T.series.length);T.prop = T.charge;if(T.series.length >= 5)T.phase = 'fin';   /* 5e série : on demande la réserve, puis le résultat */rendreTest();return}
  if(d.seqgo){const sq = etatSeq(EL(), SEANCE);sq.ouv = d.seqgo;sauver();rendre();setTimeout(() => {const x = document.getElementById('seq-' + d.seqgo);if(x)x.scrollIntoView({block:'start'})}, 0);return}
  if(d.seq){const sq = etatSeq(EL(), SEANCE), L = sequences(+SEANCE.slice(1)), cur = seqOuverte(L, sq);sq.ouv = cur === d.seq ? '' : d.seq;sauver();rendre();return}
  if(d.seqfin){if(d.conf && !confirm(d.conf))return;const sq = etatSeq(EL(), SEANCE), L = sequences(+SEANCE.slice(1));sq.fini[d.seqfin] = jour();
    const i = L.findIndex(x => x.k === d.seqfin), nx = L.slice(i + 1).concat(L.slice(0, i)).find(x => !sq.fini[x.k]);sq.ouv = nx ? nx.k : '';
    /* 11/12/2026 : le partenaire présent dont la séquence est aussi complète (coches reportées, exercices faits) la termine en même temps ;
       sinon, en fin de cours, « séquence 1 à terminer » restait chez lui alors que tout était fait */
    const P0 = P, aussi = [];B.e.forEach((e2, k) => {if(k === P0 || absent(e2, SEANCE))return;const s2 = etatSeq(e2, SEANCE);if(s2.fini[d.seqfin])return;
      P = k;let ok2 = false;try{const L2 = sequences(+SEANCE.slice(1)), x2 = L2.find(z => z.k === d.seqfin), b2 = x2 && x2.bouton ? x2.bouton() : {ok:true};ok2 = !!(b2 && b2.ok && !b2.bloque && !b2.conf)}catch(er){}
      P = P0;if(ok2){s2.fini[d.seqfin] = jour();if(s2.ouv === undefined || s2.ouv === d.seqfin)s2.ouv = sq.ouv;aussi.push(prenom(e2.nom))}});
    ANCRE = null;sauver();rendre();if(aussi.length)setTimeout(() => toast('✓ Terminée aussi pour ' + aussi.join(' et ')), 1600);
    const z = $('seq-' + (nx ? nx.k : d.seqfin));if(z){z.scrollIntoView({block:'start'});window.scrollBy(0, -70)}toast(nx ? 'Séquence terminée ✓ Suite : ' + nx.t : 'Toutes les séquences sont terminées ✓');return}
  if(d.bil){const s = sea(EL(), SEANCE), b = s.bilan = s.bilan || {};b[d.bil] = b[d.bil] === d.v ? '' : d.v;if(d.bil === 'reg' && !['plus', 'moins'].includes(b.reg))delete b.sur;b.date = jour();sauver();rendre();return}
  if(d.abs != null){const x = B.e[+d.abs];x.abs = x.abs || {};if(x.abs[SEANCE])delete x.abs[SEANCE];else x.abs[SEANCE] = jour();sauver();rendre();return}
  if(d.equipe){B.equipe = d.equipe;sauver();rendre();return}
  if(d.niv != null && d.at){EL().niv[d.at] = +d.niv;sauver();rendre();return}
  if(d.fait){const p = prevuDe(EL(), SEANCE, d.fait), s = sea(EL(), SEANCE);s.exos = s.exos || {};const ex = s.exos[d.fait] = s.exos[d.fait] || {};
    ex.real = {series:p ? p.series : 3, reps:p ? p.reps : 10, charge:p && p.charge ? p.charge.charge : null, niv:p ? p.niv : null, diff:false};sauver();rendre();rappelCoach(d.fait);return}
  if(d.modif){modifierExo(d.modif);return}
  if(d.signe){const v = avisDe(d.at);v.signes = v.signes || [];const i = v.signes.indexOf(d.signe);i < 0 ? v.signes.push(d.signe) : v.signes.splice(i, 1);sauver();rendre();return}
  if(d.conseil){const v = avisDe(d.at);v.conseil = v.conseil === d.conseil ? '' : d.conseil;if(v.conseil)OUVERT.delete('c-' + d.at);sauver();rendre();return}
  if(d.choix && !d.aj){const e = EL();if(e.projet && e.projet.exos && e.projet.exos.length)return toast('Mobile définitif : ton projet est construit.');if(d.choix === 'puiss' && !e.puissOk)return toast('Puissance : demande à ton professeur de débloquer le niveau confirmé.');e.choix = Object.assign(e.choix || {}, {mob:d.choix, date:jour()});sauver();rendre();return}
  if(d.aj){const e = EL(), pr = e.projet, x = pr.exos.find(z => z.at === d.aj), s = sea(e, SEANCE), coh = s.exos[d.aj].coh, prop = ajuster(pr.mob, x, coh.sens), pq = ($('pq-' + d.aj) || {}).value || '';
    if(!pq.trim() && !confirm('Sans justification, cet ajustement ne compte pas dans ton analyse. Continuer ?'))return;
    s.ajust = s.ajust || {};s.ajust[d.aj] = {choix:d.choix, pourquoi:pq.trim(), avant:Object.assign({}, x)};
    if(d.choix === 'ok')Object.assign(x, prop.p);
    e.ajust.push({S:SEANCE, at:d.aj, txt:d.choix === 'ok' ? prop.txt : 'gardé tel quel', pourquoi:pq.trim(), date:jour()});sauver();rendre();return}
  if(d.annulerAj){const e = EL(), s = sea(e, SEANCE), a = s.ajust[d.annulerAj];if(a && a.avant){const x = e.projet.exos.find(z => z.at === d.annulerAj);Object.assign(x, a.avant)}delete s.ajust[d.annulerAj];
    const i = e.ajust.map(z => z.S + z.at).lastIndexOf(SEANCE + d.annulerAj);if(i >= 0)e.ajust.splice(i, 1);sauver();rendre();return}
  if(d.afl){EL().afl.rep = d.afl;EL().afl.role = 'coach';OUVERT.delete('afl');sauver();rendre();return}
  if(d.role){EL().afl.role = d.role;sauver();rendre();return}
  if(d.calc){calcAtelier(d.calc);return}
  if(d.nouveauProjet){const m = d.nouveauProjet, dp = DEF_PARAM[m];if(m === 'puiss' && !EL().puissOk)return toast('Puissance : sur avis du professeur.');EL().choix = Object.assign(EL().choix || {}, {mob:m, date:EL().choix && EL().choix.date || jour()});EL().projet = {mob:m, exos:[], cree:jour()};if(d.vers)ONGLET = d.vers;sauver();rendre();if(d.vers)window.scrollTo(0, 0);return}
  if(d.retirer != null){if(!DEMO && !confirm('Retirer cet exercice de ton projet ?'))return;EL().projet.exos.splice(+d.retirer, 1);sauver();rendre();return}
  if(d.couple != null){const pr = EL().projet, x = pr.exos[+d.couple], c = MOBILES[pr.mob].couples[+d.k];x.pct = c[0];x.reps = c[1];delete x.repris;sauver();rendre();return}
  if(d.pas != null){const pr = EL().projet, x = pr.exos[+d.pas], k = d.k, [lo, hi] = bornes(pr.mob, k), step = k === 'pct' ? 5 : k === 'reps' ? 1 : 1;
    x[k] = Math.max(lo, Math.min(hi, x[k] + step * +d.d));sauver();rendre();return}
  if(d.pniv != null){EL().projet.exos[+d.pniv].niv = +d.k;sauver();rendre();return}
  if(d.qrseance){afficherQRSeance(d.qrseance);return}
  if(d.qrforce){fermerFen();afficherQRSeance(d.qrforce, true);return}
  switch(d.act){
    case 'creer': creer();break;
    case 'forcerMaj': if(window.EPSMaj && EPSMaj.forcer)EPSMaj.forcer();break;
    case 'scanClasse': scanner();break;
    case 'decSuite': DEC_I++;if(DEC_I >= DEC.length)decFin();else decEcran();break;
    case 'decFin': decFin();break;
    case 'scanRM': scanner(t => decoderQR(t).then(o => {if(o.t === 'CA')return recevoirCA(o);if(o.t !== 'RM')throw new Error('Ce n\'est pas le QR de tes données.');return recevoirRM(o)}), '📷 QR du prof : mes données');break;
    case 'scanPuiss': scanner(validerPuiss, '⚡ QR Niveau confirmé');break;
    case 'fermerScan': fermerFen();break;
    case 'demo': DEMO = true;T = null;TS = {};B = binomeDemo();P = 0;ONGLET = 'seance';SEANCE = 'S5';rendre();window.scrollTo(0, 0);break;
    case 'seJour': SEANCE = SEANCE_JOUR;rendre();window.scrollTo(0, 0);break;
    case 'seIci': SEANCE_JOUR = SEANCE;rendre();break;
    case 'quitterDemo': DEMO = false;B = null;T = null;TS = {};rendreTest();rendre();break;
    case 'mobiles': panneauMobiles();break;
    case 'debloquerPuiss': debloquerPuiss();break;
    case 'valPuiss': {if(!DEMO)break;EL().puissOk = jour();fermerFen();rendre();toast('⚡ Démo : niveau confirmé débloqué.');break}
    case 'valTirage': {const e = EL(), l = e.tirageMan || [];if(l.length !== 3)return toast('Choisis exactement 3 exercices.');e.tirage = {l:l.slice(), src:'manuel', date:jour()};sauver();rendre();break}
    case 'refaireTirage': if(confirm('Effacer le tirage enregistré ?')){delete EL().tirage;EL().tirageMan = [];sauver();rendre()}break;
    case 'chronoBinome': choixBinome();break;
    case 'copierEch': {const ks = d.v === 'tous' ? autresPresents() : d.v != null && d.v !== '' ? [+d.v] : [iSuivant()];const msg = [];
      ks.forEach(i => {if(i < 0 || !B.e[i] || i === P)return;const ot = B.e[i], src = cochesPour(i), x = sea(ot, SEANCE);
        x.ech = x.ech || {};const av = (x.ech.wc || []).length;x.ech.wc = [...new Set((x.ech.wc || []).concat(src))];const n = x.ech.wc.length - av;msg.push(`${n} à ${prenom(ot.nom)}`)});
      if(!msg.length)break;sauver();toast(`✓ Coches reportées : ${msg.join(', ')}`);rendre();break}
    case 'goBinome': lancerBinome();break;
    case 'chronoReprendre': reprendreChrono();return;
    case 'chronoOublier': CHR = null;try{localStorage.removeItem(CLE_CHR(B.id))}catch(e){}fermerFen();return;
    case 'legendeOk': ecrire('mue-legende', true);fermerFen();lancerBinome(LEG_ATS);break;
    case 'calcUtiliser': CALC.cm = +d.cm;CALC.mode = 'pct';rendreCalc();break;
    case 'fichesLibres': FICHES_LIBRES = true;rendre();window.scrollTo(0, 0);break;
    case 'fichesRetour': FICHES_LIBRES = false;rendre();window.scrollTo(0, 0);break;
    case 'calcLibre': calcLibre();break;
    case 'fermerFen': fermerFen();break;
    case 'supprRM': {const at = d.at, e = EL();if(!e.rm[at] || rmVerrou(e))break;if(!confirm('Supprimer la charge max de « ' + atelier(at).nom + ' » pour ' + prenom(e.nom) + ' ?'))break;
      delete e.rm[at];if(e.tests)delete e.tests[at];sauver();fermerFen();rendre();toast('Charge max supprimée : tu pourras refaire le test.');break}
    case 'dlvid': dlVideos();break;
    case 'videvid': videVideos();break;
    case 'valCode': validerCode(d.id);break;
    case 'codeOubli': codeOubli(d.id);break;
    case 'carnetCode': ouvrir(d.id);break;
    case 'pouls': if(window.EPSPouls)EPSPouls.ouvrir({titre:'Pouls en fin d\'échauffement', onFC:v => {const s = sea(EL(), SEANCE);s.ech = s.ech || {};s.ech.pouls = v;sauver();rendre()}});else{const v = parseInt(prompt('Pulsations par minute :'), 10);if(v){const s = sea(EL(), SEANCE);s.ech = s.ech || {};s.ech.pouls = v;sauver();rendre()}}break;
    case 'changerListe': changerListe();break;
    case 'ajouterExo': {changerListe();const q = document.querySelector('[data-liste="3"]');if(q){q.closest('.fen') && q.scrollIntoView({block:'center'});q.focus();q.classList.add('a-remplir')}break}
    case 'valListe': {const l = [...new Set([...document.querySelectorAll('[data-liste]')].map(s => s.value).filter(Boolean))];if(l.length < 3)return toast('3 exercices différents au minimum.');
      /* v4.00 : on ne retire pas un exercice déjà fait aujourd'hui (ses réponses disparaîtraient de l'écran) */
      {const f = listeDe(SEANCE).filter(at => !l.includes(at) && B.e.some(e => ((e.seances[SEANCE] || {}).exos || {})[at] && e.seances[SEANCE].exos[at].real));if(f.length)return alert('Déjà fait aujourd’hui, à garder : ' + f.map(at => atelier(at).nom).join(', ') + '.')}
      /* 11/12/2026 : S4, S5, S6 : un atelier déjà fait est refusé (avant : simple avertissement) */
      const av = B.listes[SEANCE];B.listes[SEANCE] = l;const bl = reglesListe(SEANCE).err.filter(x => !/charge max/.test(x));if(bl.length){if(av)B.listes[SEANCE] = av;else delete B.listes[SEANCE];return alert(bl.join('\n'))}
      if(B.listesAuto)delete B.listesAuto[SEANCE];sauver();fermerFen();rendre();break}
    case 'valModif': {const a = atelier(d.at), s = sea(EL(), SEANCE), p = prevuDe(EL(), SEANCE, d.at) || {};s.exos = s.exos || {};const ex = s.exos[d.at] = s.exos[d.at] || {};
      const se = parseInt($('mSe').value, 10), rp = parseInt($('mRp').value, 10), ch = $('mCh') ? num($('mCh').value) : null;
      if(!se || !rp)return toast('Séries et répétitions.');if(!a.temps && rp < 3)return toast('Jamais moins de 3 répétitions.');
      ex.real = {series:se, reps:rp, charge:ch, niv:p.niv, diff:true};sauver();fermerFen();rendre();rappelCoach(d.at);break}
    case 'valDirect': {const ch = num($('dCh').value), rp = parseInt($('dRp').value, 10), cm = brzycki(ch, rp);if(!cm){$('dRes').textContent = 'Une charge et 3 à 10 répétitions.';return}
      if(rmVerrou(EL()))return toast('Charges max bloquées pendant l\'évaluation (S9).');majRM(EL(), d.at, {cm, charge:ch, reps:rp, dix:rp === 10 ? ch : null, date:jour(), mode:'direct', S:SEANCE});sauver();fermerFen();rendre();toast((rp === 10 ? '10 RM : ' + fmtKg(ch) + ' · ' : '') + 'charge max estimée ' + fmtKg(cm));break}
    case 'annulerTest': if(T.series.length && !confirm('Quitter le test sans enregistrer ?'))return;finirTest(T.el);rendreTest();rendre();break;
    case 'reprendreTest': {const k = +d.el;if(TS[k]){P = k;T = TS[k];rendreTest();rendre()}break}
    case 'tPlus': T.cpt++;T.suite = 0;if(T.cpt >= 10)finSerie();else rendreTest();break;
    case 'tNo': T.norep++;T.suite++;if(T.suite >= 2)finSerie();else rendreTest();break;
    case 'tFinSerie': finSerie();break;
    case 'tDix': T.cpt = 10;T.suite = 0;finSerie();break;   /* v6.25 : série de 10 validée d'un coup, sans compter chaque répétition */
    case 'tSuivante': T.phase = 'serie';T.ouvCh = 0;rendreTest();break;
    case 'tStop': T.phase = 'fin';rendreTest();break;
    case 'tValider': validerTest();break;
    case 'tReserveRaz': T.reserve = '';T.charge = T.base;rendreTest();break;
    case 'tBarre6': case 'tBarreTri': {const e = B.e[T.el], at = T.at, el = T.el;e.barre = e.barre || {};
      if(d.act === 'tBarre6')e.barre[at] = BARRE_LEGERE[at];else delete e.barre[at];sauver();
      T = nouveauTest(at, el);TS[el] = T;garderTests();rendreTest();toast(d.act === 'tBarre6' ? 'Barre droite 1,20 m (6 kg)' : 'Barre triceps');break}
    case 'tRecommencer': {const p = chargesPossibles(supT()), c = [...p].reverse().find(x => x <= T.charge - 2 * T.pas + 1e-9);T.series = [];T.cpt = 0;T.norep = 0;T.phase = 'serie';if(c != null)T.charge = c;T.prop = T.charge;rendreTest();break}
    case 'changerMobile': if(confirm('Changer de mobile ? Tes exercices restent, leurs paramètres sont remis au milieu des fourchettes du nouveau mobile.')){const pr = EL().projet, ord = MOBILES_ORDRE, m = ord[(ord.indexOf(pr.mob) + 1) % 3];
      fenetre(`<h3>Nouveau mobile</h3><div class="mob-choix">${ord.map(k => `<button type="button" style="--mc:${MOBILES[k].coul}" data-chg-mob="${k}"><img src="${MOB_IMG[k]}" alt=""><span>${MOBILES[k].nom}</span></button>`).join('')}</div><button type="button" class="bt" data-act="fermerFen">Annuler</button>`)}break;
    case 'exporter': exporter();break;
    case 'testOng': TEST_ONG = d.v === 'val' ? 'val' : 'faire';rendre();break;
    case 'importer': choisirImport();break;
    case 'qrPrec': if(QRS && QRS.i > 0){QRS.i--;dessinerQRSeance()}break;
    case 'qrSuiv': if(QRS && QRS.i < QRS.L.length - 1){QRS.i++;dessinerQRSeance()}break;
    case 'valImport': validerImport();break;
    case 'partager': partager();break;
    case 'fermerCarnet': garderTests();B = null;DEMO = false;T = null;TS = {};rendreTest();rendre();break;
    case 'supprimer': if(DEMO){B = null;DEMO = false;rendre();break}
      if(!(B.envois || []).length && !confirm('Ce carnet n\'a jamais été envoyé. Le supprimer quand même ?'))return;
      if(prompt('Pour supprimer, tape SUPPRIMER') !== 'SUPPRIMER')return;delete CARNETS[B.id];ecrire(CLE, CARNETS);B = null;rendre();break;
  }
  if(d.chgMob){const pr = EL().projet;pr.mob = d.chgMob;const dp = DEF_PARAM[d.chgMob];pr.exos.forEach(x => Object.assign(x, {pct:dp.pct, series:dp.series, reps:dp.reps}));sauver();fermerFen();rendre()}
});
/* v4.00 : textes enregistrés à chaque lettre, et seul le bouton de fin de séquence est mis à jour (la page n'est pas réécrite).
   Avant : « Valider mon bilan » restait gris après la phrase ; et la page réécrite au moment du toucher faisait perdre l'appui (« Construire mon projet »). */
function saisieTexte(t){const d = t.dataset || {}, v = String(t.value || '').trim();
  if(d.texte === 'choix')EL().choix = Object.assign(EL().choix || {}, {pourquoi:v});
  else if(d.biltxt){const s = sea(EL(), SEANCE);s.bilan = s.bilan || {};s.bilan[d.biltxt] = v}
  else if(d.texte === 'analyse')sea(EL(), SEANCE).analyse = v;
  else return false;
  sauver();const q = t.closest('.seq-corps'), z = q && q.querySelector('.seq-fin'), L = z ? sequences(+SEANCE.slice(1)) : [], x = L.find(k => k.k === seqOuverte(L, etatSeq(EL(), SEANCE)));
  if(x && x.bouton && !etatSeq(EL(), SEANCE).fini[x.k]){const b = x.bouton(), bt = z.querySelector('.seq-bt'), p = z.querySelector(':scope > p');
    if(bt){bt.disabled = !!b.bloque;bt.classList.toggle('ok', !!b.ok);bt.textContent = b.txt;if(b.conf)bt.dataset.conf = b.conf;else delete bt.dataset.conf}
    if(p)p.hidden = !b.aide}
  return true}
document.addEventListener('input', ev => {saisieTexte(ev.target)});
document.addEventListener('change', ev => {
  const t = ev.target, d = t.dataset;ANCRE = t;
  if(saisieTexte(t)){ANCRE = null;return}
  if(d.echelle){EL().echelle[d.echelle] = t.value;sauver();return}
  if(d.pq){const x = sea(EL(), SEANCE).exos[d.pq];if(x){x.next = Object.assign(x.next || {}, {pq:t.value.trim()});sauver()}return}
  if(d.objv){const x = sea(EL(), SEANCE).exos[d.objv];if(x && x.avis && x.avis.obj){x.avis.obj.v = num(t.value);sauver()}return}
  if(t.classList.contains('rSR') && d.cle){const o = objetCle(d.cle, true);o.note = +t.value;apresRessenti(d.cle);T ? rendreTest() : rendre();return}
  if(t.id === 'ajEx' && t.value){const pr = EL().projet, a = atelier(t.value), dp = DEF_PARAM[pr.mob];pr.exos.push(reprendreChoix(EL(), pr.mob, {at:t.value, series:dp.series, reps:dp.reps, pct:dp.pct, niv:a.niveaux ? Math.min(1, a.niveaux.length - 1) : null}));sauver();rendre();return}
  if(t.id === 'lSup')majCalcLibre();
  if(t.id === 'cAt'){CALC.at = t.value;if(t.value){CALC.sup = supDe(B ? EL() : null, t.value);const cm = B && cmDe(EL(), t.value);if(cm)CALC.cm = cm}rendreCalc()}
  if(t.id === 'cSup'){CALC.sup = t.value;rendreCalc()}
});
document.addEventListener('input', ev => {if(['lCm', 'lCh', 'lRp'].includes(ev.target.id))majCalcLibre();
  {const t = ev.target, z = () => {const p = t.selectionStart;rendreCalc();const n = $(t.id);if(n){n.focus();try{n.setSelectionRange(p, p)}catch(x){}}};
   if(t.id === 'cCm'){CALC.cm = t.value;z()}else if(t.id === 'cCh'){CALC.ch = t.value;z()}else if(t.id === 'cP'){CALC.p = +t.value;const tmp = document.createElement('div');const sl = $('cP');sl.id = 'cPx';rendreCalc();const n = $('cP');n.replaceWith(sl);sl.id = 'cP'}}
  if(ev.target.classList.contains('rSR')){const v = +ev.target.value, w = ev.target.closest('.rS'), l = w.querySelector('.rS-l');w.classList.remove('vide');l.style.background = couleurNote(v);l.innerHTML = `<b>${v}</b><span>${esc(ECHELLE[v - 1][1])}<small>${esc(ECHELLE[v - 1][2])}</small></span>`;w.querySelectorAll('.rS-t span').forEach((x, i) => x.classList.toggle('on', i + 1 === v))}});
document.addEventListener('keydown', ev => {if(ev.key === 'Enter' && ev.target.id === 'oCode'){const b = document.querySelector('[data-act="valCode"]');if(b)b.click()}});
$('btMob').onclick = panneauMobiles;
window.addEventListener('eps-avant-maj', () => {sauver();garderTests()});

/* ---------- Séance du jour (eps-code.js v2) : la saisie n'est ouverte qu'en cours, avec le QR du jour du professeur ---------- */
/* v6.39 : QR du cours remis en place pour tous les carnets (fin de l'exception du 3 déc.) :
   - cleObligatoire : un carnet créé sans QR de classe (noms écrits à la main) reste fermé tant que le QR du cours n'est pas scanné ;
   - classeQR : un carnet sans classe, ou dont la classe est écrite autrement (« tg3 », « TG 3 »), prend celle du QR. */
const normCl = c => String(c || '').toUpperCase().replace(/\s+/g, '');
function classeQR(o){
  if(!B || DEMO || !o || o.t !== 'C' || !o.c || B.classe === o.c)return;
  if(!B.classe || normCl(B.classe) === normCl(o.c)){B.classe = o.c;sauver()}
  else if(window.EPSCours&&EPSCours.changerClasse(B.classe,o,B.e.map(e => e.nom))){B.classe = o.c;sauver()}   /* 10/12/2026 : groupe inscrit dans la mauvaise classe */
}
if(window.EPSCode)EPSCode.eleve({qrRelai:async o=>svgQR(await chaineQR(o)),app:'mue', qrApp:'MUS', scanner:v => scanner(async t => {let o;try{o = await decoderQR(t)}catch(e){throw new Error('Ce QR n’est pas un QR de cette appli. Demande le QR du jour à ton professeur.')}classeQR(o);await v(o);return recevoirClasse(o)}, '📷 QR du cours'), classe:() => B && !DEMO ? B.classe || '—' : '', cleObligatoire:true, seance:() => SEANCE, seances:() => SEANCES_IDS,
  nom:x => x + ' · ' + (seanceById(x) || {titre:''}).titre, ouvrir:x => {SEANCE = x;SEANCE_JOUR = x;SEANCE_JOUR_B = B;ONGLET = 'seance';rendre()}, zone:'#main',   /* 11/12/2026 : la séance du QR devient la séance du jour (plus de « Revenir à la S3 » pour un binôme absent la fois d'avant) */
  actif:() => !!B && ONGLET === 'seance', libreSel:'.seq-tete,.sb2-c,.titre-fiche,.protocole summary,.puces button,.se-bt,.qui button,[data-fiche],[data-poster],[data-ech],[data-libre],details summary,[data-act="mobiles"],[data-x="menu"],[data-x="choisir"]', demo:() => DEMO, bandeau:true});

/* ---------- Démarrage ---------- */
if(/[?&]demo\b/.test(location.search)){DEMO = true;B = binomeDemo();SEANCE = 'S5'}
rendre();
if('serviceWorker' in navigator)window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
