/* =====================================================================
   eps-aide.js — module commun aux applis EPS de Y. Dartois (Lycée G. Pompidou)
   · bouton « ? » qui ouvre le MODE D'EMPLOI de l'appli (un onglet par public : élève, prof…)
   · option « Lecture facilitée » (dyslexie) : Atkinson Hyperlegible partout, lettres et lignes espacées, mémorisée pour
     TOUTES les applis du site (même adresse yannickdartois-hue.github.io).
   Contenu : window.EPS_AIDE = {appli, publics:[{id,titre,chapitres:[{t,html}]}], bouton:true|false, bas:'16px'}
   · bouton « 📲 Partager l'appli » dans le mode d'emploi (applis élèves, ou EPS_AIDE.partage:true) : QR de l'adresse de l'appli,
     07/12/2026 : dans les outils prof, « 📲 Partager l'appli élève » (QR + envoyer / copier le lien de l'appli élève ; EPS_AIDE.partageUrl pour une autre adresse),
     à scanner par un camarade (il lui faut internet une seule fois). Utilise qrcode.js de l'appli (chargé s'il manque).
   À charger APRÈS le fichier aide.js de l'appli. Ouvrir par code : EPSAide.ouvrir('prof').
   Fichiers à copier avec lui : polices/atkinson-400.woff2, polices/atkinson-700.woff2
   ===================================================================== */
(function(){
'use strict';
const A=window.EPS_AIDE||{appli:document.title,publics:[]};
const scr=document.currentScript;const base=scr&&scr.src?scr.src.replace(/[^/]*$/,''):'';
const CLE='eps-lisible';
const lire=()=>{try{return localStorage.getItem(CLE)==='1'}catch(e){return false}};
const ecrire=v=>{try{localStorage.setItem(CLE,v?'1':'0')}catch(e){}};
const css=`
@font-face{font-family:"Atkinson Hyperlegible";src:url(${base}polices/atkinson-400.woff2) format("woff2");font-weight:400;font-display:swap}
@font-face{font-family:"Atkinson Hyperlegible";src:url(${base}polices/atkinson-700.woff2) format("woff2");font-weight:700 900;font-display:swap}
html.epsa-lisible body,html.epsa-lisible body *:not(i):not(svg):not(svg *):not([class*="fa-"]):not(.epsa-garde){font-family:"Atkinson","Atkinson Hyperlegible",Verdana,Arial,sans-serif!important;letter-spacing:.03em;word-spacing:.12em;font-style:normal}
html.epsa-lisible body p,html.epsa-lisible body li{line-height:1.6}
.epsa-btn{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(var(--epsa-bas,16px) + env(safe-area-inset-bottom));z-index:9000;width:46px;height:46px;border-radius:50%;border:2px solid #fff;background:#1c2128;color:#fff;font:900 22px/1 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.28);cursor:pointer;display:grid;place-items:center}
.epsa-btn:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
@media print{.epsa-btn,.epsa-voile{display:none!important}}
.epsa-voile{position:fixed;inset:0;z-index:9001;background:rgba(8,20,22,.6);display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom))}
.epsa-fen{background:#fff;color:#1c2128;border-radius:20px;width:100%;max-width:820px;max-height:100%;display:flex;flex-direction:column;overflow:hidden;font:17px/1.5 "Atkinson",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}
.epsa-tete{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #dde2e8;flex-wrap:wrap}
.epsa-tete h2{margin:0;font-size:20px;flex:1 1 200px;line-height:1.2}.epsa-tete h2 small{display:block;font-size:15px;font-weight:600;color:#5b6470}
.epsa-tete button,.epsa-onglets button{font:inherit;font-weight:800;border-radius:999px;cursor:pointer}
.epsa-fermer{border:0;background:#1c2128;color:#fff;padding:8px 16px;min-height:44px}
.epsa-lis{display:flex!important;flex-direction:row!important;margin:0!important;align-items:center;gap:8px;font-size:15px;font-weight:700;padding:4px 0;cursor:pointer}.epsa-lis input{width:22px;height:22px;accent-color:var(--acc,#334155)}
.epsa-onglets{display:flex;gap:6px;padding:10px 16px;border-bottom:1px solid #dde2e8;flex-wrap:wrap}
.epsa-onglets[hidden]{display:none}
.epsa-onglets button{border:1.5px solid #dde2e8;background:#fff;color:#1c2128;padding:6px 16px;min-height:42px}
.epsa-onglets button.on{background:var(--acc,#334155);border-color:var(--acc,#334155);color:#fff}
.epsa-corps{overflow:auto;padding:8px 16px 24px;-webkit-overflow-scrolling:touch}
.epsa-corps details{border:1px solid #dde2e8;border-radius:14px;margin:10px 0;background:#f3f5f8}
.epsa-corps summary{cursor:pointer;font-weight:800;padding:12px 14px;min-height:44px;list-style:none;display:flex;align-items:center;gap:10px}
.epsa-corps summary::-webkit-details-marker{display:none}
.epsa-corps summary::before{content:"›";font-size:22px;line-height:1;transition:transform .15s;color:var(--acc,#334155)}
.epsa-corps details[open] summary::before{transform:rotate(90deg)}
.epsa-corps details>div{padding:0 16px 14px}
.epsa-corps ol,.epsa-corps ul{padding-left:22px;margin:6px 0}.epsa-corps li{margin:4px 0}
.epsa-corps .astuce{background:#f3f5f8;border-left:4px solid var(--acc,#334155);border-radius:8px;padding:8px 12px;margin:8px 0}
.epsa-corps .attention{background:#fef3c7;border-left:4px solid #d97706;border-radius:8px;padding:8px 12px;margin:8px 0}
.epsa-corps kbd,.epsa-corps .bouton{display:inline-block;border:1.5px solid #9fb3b0;border-radius:8px;padding:0 6px;font-size:.92em;font-weight:700;background:#fff;white-space:nowrap}
.epsa-partage{border:0;background:#e8eef5;color:#1c2128;padding:8px 14px;min-height:44px}
.epsa-qr{display:flex;flex-direction:column;align-items:center;text-align:center;padding:10px 0}.epsa-qr .qr{background:#fff;padding:12px;border-radius:14px;border:1px solid #dde2e8;width:min(320px,80vw);width:min(320px,80vw,max(170px,calc(100vh - 330px)));width:min(320px,80vw,max(170px,calc(100dvh - 330px)));box-sizing:border-box}
.epsa-fen.epsa-vp .epsa-pied{display:none}   /* 17/12/2026 : vue « Partager » — QR entier sans défiler (taille selon la hauteur de l'écran, pied masqué) */.epsa-qr .qr svg,.epsa-qr .qr img{width:100%;height:auto;display:block}.epsa-qr .url{font-size:14px;word-break:break-all;color:#5b6470;margin:8px 0}.epsa-qr ol{text-align:left;max-width:520px}
.epsa-pied{font-size:15px;color:#5b6470;padding:10px 16px;border-top:1px solid #dde2e8}
:root[data-theme="dark"] .epsa-fen{background:#161b22;color:#e6edf3}:root[data-theme="dark"] .epsa-corps details{background:#0d1117;border-color:#2a313b}:root[data-theme="dark"] .epsa-onglets button{background:#161b22;color:#e6edf3}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
/* 07/12/2026 : les outils prof partagent l'appli ÉLÈVE de leur activité (les élèves l'installent en scannant le QR) */
const CHEMIN=location.pathname+'/';
const PROF_ELEVE=A.partageUrl?null:(m=>m?m[1]+m[2]+'-eleves/':/\/carnet-step-\/prof\//i.test(CHEMIN)?CHEMIN.replace(/\/prof\/.*$/i,'/'):null)(CHEMIN.match(/^(.*\/)(badminton|tennis-de-table|demi-fond|gym|cross-training|musculation)-prof\//i));
const POUR_ELEVES=!!(A.partageUrl||PROF_ELEVE);
const PARTAGE=A.partage!=null?!!A.partage:(POUR_ELEVES||/-eleves\/|carnet-step-\//i.test(CHEMIN));
const adresse=()=>A.partageUrl||(PROF_ELEVE?location.origin+PROF_ELEVE:location.origin+location.pathname.replace(/index\.html$/,''));
const LIB_PARTAGE=POUR_ELEVES?'📲 Partager l’appli élève':'📲 Partager l’appli';
function chargerQR(){return window.qrcode?Promise.resolve():new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src=base+'qrcode.js';sc.onload=ok;sc.onerror=ko;document.head.appendChild(sc)})}
function vuePartage(v){const c=v.querySelector('.epsa-corps');v.querySelector('.epsa-onglets').hidden=true;v.querySelector('.epsa-fen').classList.add('epsa-vp');c.scrollTop=0;const u=adresse();
  const E=POUR_ELEVES;
  c.innerHTML=`<div class="epsa-qr"><h3 style="margin:6px 0">${LIB_PARTAGE}</h3><p style="margin:0 0 8px">${E?'Les élèves scannent ce QR avec l’appareil photo de leur téléphone (ou vous leur envoyez le lien).':'Ton camarade scanne ce QR avec l’appareil photo de son téléphone.'}</p>
    <div class="qr" aria-label="QR code de l’adresse de l’appli">…</div><div class="url">${u}</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:8px 0">${navigator.share?'<button type="button" class="epsa-partage" data-epsa-envoi>📤 Envoyer le lien</button>':''}<button type="button" class="epsa-partage" data-epsa-copie>📋 Copier le lien</button></div>
    <ol>${E?'<li>Il leur faut <b>internet une seule fois</b>, pour ce premier chargement (Wi-Fi du lycée ou partage de connexion).</li>':'<li>Il lui faut <b>internet une seule fois</b>, pour ce premier chargement. S’il n’a pas de forfait : active ton <b>partage de connexion</b> le temps de l’installation.</li>'}
    <li>L’appli s’ouvre. <b>iPhone</b> : dans <b>Safari</b>, bouton Partager → « Sur l’écran d’accueil ». <b>Android</b> : menu ⋮ de Chrome → « Ajouter à l’écran d’accueil » ou « Installer l’appli ».</li>
    ${A.partageNote?'<li>'+A.partageNote+'</li>':''}<li>Ensuite, l’appli marche <b>sans internet</b>. ${E?'Les données de chaque élève restent sur son téléphone.':'Ses données restent sur son téléphone : rien n’est copié depuis le tien.'}</li></ol>
    <button type="button" class="epsa-fermer" data-epsa-retour>← Retour au mode d’emploi</button></div>`;
  chargerQR().then(()=>{const q=qrcode(0,'M');q.addData(u);q.make();c.querySelector('.qr').innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true})})
    .catch(()=>{c.querySelector('.qr').textContent='QR indisponible hors ligne : recopie l’adresse ci-dessous.'})}
const appliquer=v=>document.documentElement.classList.toggle('epsa-lisible',!!v);
appliquer(lire());
let pub=null;
function fermer(){const v=document.querySelector('.epsa-voile');if(v)v.remove();document.removeEventListener('keydown',echap)}
function echap(e){if(e.key==='Escape')fermer()}
/* 11/12/2026 · Chapitres COMMUNS aux applis élèves et outils prof (elles fonctionnent pareil) : QR du cours / d'inscription,
   code du professeur, lecteur, import Pronote, cours du jour, mise à jour. Ajoutés seulement là où eps-code.js est chargé
   (pas dans les écrans de cours des cycles). Ils remplacent le chapitre « QR du jour » propre à l'appli. EPS_AIDE.communs:false pour les couper. */
const B=s=>'<span class="bouton">'+s+'</span>';
const COM_ELEVE=[
{k:'qr',t:'📷 Le QR du professeur : ouvrir la séance',html:`<ul>
<li>À chaque cours, le professeur affiche le <b>QR du cours</b>. Touche ${B('📷 Scanner le QR du jour')} (bandeau 🔒 de la séance) et vise-le : la séance du jour s’ouvre pendant 2 heures. Rien à taper.</li>
<li><b>Nouveau téléphone</b> (ou premier cours) : il faut le <b>QR d’inscription</b>, qui contient la liste de la classe. Le professeur l’affiche avec le bouton « 📋 Nouveau téléphone ? ». Tu choisis ensuite vos noms dans la liste.</li>
<li><b>Tu n’as jamais de classe à taper</b> : elle arrive avec le QR du professeur.</li>
<li>Sans le QR du jour, tu peux tout lire, mais rien saisir : la saisie se fait en cours.</li></ul>`},
{k:'qrnon',t:'📷 Le QR ne passe pas ?',html:`<ul>
<li><b>Rien ne se passe</b> : recule pour que tout le QR tienne dans le cadre, tiens le téléphone immobile, incline-le pour enlever le reflet. Des conseils s’affichent au bout de quelques secondes.</li>
<li><b>Message rouge</b> : lis-le. Il dit quoi faire : date du téléphone fausse (règle la date automatique), caméra refusée (autorise-la dans les réglages), page ouverte dans Snapchat ou Instagram (ouvre-la dans Chrome ou Safari).</li>
<li><b>« Ce QR est celui de la classe … »</b> : ton groupe a été inscrit dans une autre classe. L’appli propose de passer dans la bonne : <b>toutes vos saisies sont gardées</b>.</li>
<li><b>Toujours rien</b> : au bout de 10 secondes, le bouton ${B('Le QR ne passe pas ? Code du professeur')} apparaît. Le professeur tape son code sur ton téléphone : la séance s’ouvre.</li>
<li><b>Un camarade a déjà ouvert la séance</b> : sur son téléphone, ${B('📲 Faire scanner à un camarade')} affiche le QR du jour en grand pour toi.</li></ul>`},
{k:'cours',t:'✅ Pendant et en fin de cours',html:`<ul>
<li><b>✓ Enregistré</b> s’affiche après chaque saisie : tout reste sur le téléphone, même sans internet.</li>
<li>La ligne <b>▶ À faire</b> (en haut de la séance) dit ce qu’il reste à remplir. La barre de cases te montre les étapes faites (vertes ✓).</li>
<li>Plusieurs élèves sur le même téléphone : ${B('Passer aux saisies de …')} change d’élève sans perdre ta place.</li>
<li>En fin de cours : envoie ta séance (QR à montrer au professeur, ou envoi en ligne). Un bandeau rappelle une séance non envoyée.</li></ul>`},
{k:'maj',t:'🔄 Nouvelle version, numéro de version',html:`<ul>
<li>Le petit numéro (v1.52…) en haut à droite indique la version de l’appli.</li>
<li>Quand le bandeau <b>« Nouvelle version »</b> apparaît, touche ${B('Mettre à jour')} : tes saisies sont gardées.</li>
<li>Le bouton <b>?</b> ouvre ce mode d’emploi.</li></ul>`}];
const COM_PROF=[
{k:'qr',t:'▦ QR du cours et QR d’inscription',html:`<ul>
<li><b>À chaque cours</b> : affichez le <b>QR du cours</b> (bouton QR de la classe / de démarrage / du jour). Il ne contient que la classe et la séance du jour : il se lit facilement, même avec un vieux téléphone. Les boutons sous le QR choisissent la séance qu’il ouvre. « En grand » le met plein écran ; « Imprimer » le prépare pour un autre jour.</li>
<li><b>Premier cours, nouveau téléphone, nouveau groupe</b> : touchez ${B('📋 Nouveau téléphone ? QR d’inscription (avec la liste)')}. Ce QR contient la liste de la classe (les élèves choisissent leurs noms) ; il ouvre aussi la séance. ${B('← Revenir au QR du cours')} pour la suite.</li>
<li>Les élèves ne tapent <b>jamais</b> de classe : elle vient du QR. Un groupe inscrit dans une autre classe se voit proposer de passer dans la bonne en scannant votre QR (saisies gardées).</li></ul>`},
{k:'secours',t:'🔐 Code de secours du professeur',html:`<ul>
<li>Réglez-le une fois (sous le QR « imprimer / autre date » : « Code de secours · régler »). Il part, protégé, avec chaque QR du cours.</li>
<li>Un téléphone ne lit pas le QR : l’élève touche « Le QR ne passe pas ? Code du professeur » (dans le lecteur au bout de 10 s, ou dans la fenêtre du QR). <b>Tapez votre code</b> : la séance du jour s’ouvre.</li>
<li>Téléphone qui n’a jamais lu de QR : tapez le code <b>deux fois</b>. La séance est notée « ouverte au code ».</li></ul>`},
{k:'pronote',t:'📥 Import Pronote : classe et groupe',html:`<ul>
<li>Pronote : liste des élèves → Exporter (xlsx, xls ou csv). Avec une colonne « Classe », plusieurs classes d’un coup.</li>
<li><b>Seconde</b> : laissez « Nom du groupe » vide ; le groupe prend le nom de la classe.</li>
<li><b>Terminale (groupes)</b> : écrivez le nom du groupe (ex. Term13h). Chaque élève garde aussi sa <b>classe Pronote</b> (TG06…) : elle s’affiche sur la carte de la classe (« Classes Pronote : TG06 (12) · TG03 (10) »), dans « Voir la liste » et dans une colonne « Classe Pronote » des exports. Elle reste sur cet appareil : refaites l’import sur un nouvel appareil.</li>
<li>Classe déjà là : « Ajouter ces élèves » (arrivée en cours d’année) ou « Remplacer la liste ».</li></ul>`},
{k:'cours',t:'🔔 Cours du jour et scanner de fin de cours',html:`<ul>
<li>La carte <b>Cours du jour</b> donne les 3 gestes du cours : ① QR du cours ② appel ③ scanner les QR de fin de cours.</li>
<li>Dans le scanner : l’encadré « Encore N élèves à scanner » se met à jour après chaque QR (absents non comptés), puis passe au vert.</li>
<li>Un QR déjà lu aujourd’hui : <b>2 bips graves</b> et message bleu « Déjà lu » : rien n’est compté deux fois, passez au groupe suivant.</li></ul>`},
{k:'maj',t:'🔄 Mise à jour, numéro de version',html:`<ul>
<li>Le numéro de version (v1.94…) est en haut à droite. Quand le bandeau « Nouvelle version » apparaît, touchez « Mettre à jour » : les données sont gardées.</li>
<li>Faites aussi mettre à jour les téléphones des élèves au début du cours (même bandeau).</li></ul>`}];
function avecCommuns(p){
  if(!window.EPSCode||A.communs===false||!p)return p.chapitres||[];
  const prof=p.id==='prof'&&!(A.publics||[]).some(x=>x.id==='eleve');
  let com=p.id==='eleve'?COM_ELEVE:prof?COM_PROF:null;if(!com)return p.chapitres||[];
  const sauf=A.communsSauf||[],n0=p.id==='eleve'?2:3,n=com.slice(0,n0).filter(c=>sauf.indexOf(c.k)<0).length;com=com.filter(c=>sauf.indexOf(c.k)<0);   /* communsSauf:['pronote',…] : chapitres communs à ne pas mettre */
  const C=p.chapitres||[],vieux=c=>/QR du jour|Ouvrir la séance du jour/i.test(c.t||'');
  const i=C.findIndex(vieux),reste=C.filter(c=>!vieux(c));
  const j=Math.max(0,i);   /* le QR à la place de l'ancien chapitre (ou en tête), le reste à la fin */
  return reste.slice(0,j).concat(com.slice(0,n),reste.slice(j),com.slice(n));
}
function rendre(v){
  {const f=v.querySelector('.epsa-fen');if(f)f.classList.remove('epsa-vp')}
  const P=A.publics||[];if(!pub||!P.some(p=>p.id===pub))pub=(P[0]||{}).id;const p=P.find(x=>x.id===pub)||{chapitres:[]};
  v.querySelector('.epsa-onglets').innerHTML=P.length>1?P.map(x=>`<button type="button" data-epsa-pub="${x.id}" class="${x.id===pub?'on':''}">${x.titre}</button>`).join(''):'';
  v.querySelector('.epsa-onglets').hidden=P.length<2;
  v.querySelector('.epsa-corps').innerHTML=(p.intro?`<p>${p.intro}</p>`:'')+avecCommuns(p).map((c,i)=>`<details${i===0?' open':''}><summary>${c.t}</summary><div>${c.html}</div></details>`).join('');
}
function ouvrir(publicId){
  fermer();if(publicId)pub=publicId;
  const v=document.createElement('div');v.className='epsa-voile';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label','Mode d’emploi');
  v.innerHTML=`<div class="epsa-fen"><div class="epsa-tete"><h2>Mode d’emploi<small>${A.appli||''}</small></h2>
    <label class="epsa-lis"><input type="checkbox" ${lire()?'checked':''} data-epsa-lis> Lecture facilitée (dyslexie)</label>
    ${PARTAGE?'<button type="button" class="epsa-partage" data-epsa-partage>'+LIB_PARTAGE+'</button>':''}<button type="button" class="epsa-fermer" data-epsa-fermer>Fermer</button></div>
    <div class="epsa-onglets"></div><div class="epsa-corps"></div>
    <div class="epsa-pied">${A.pied||'Les données restent sur l’appareil. Une question, une idée : parlez-en à votre professeur d’EPS.'}<br><span data-epsa-stock></span></div></div>`;
  document.body.appendChild(v);rendre(v);etatStockage(v);
  v.addEventListener('click',e=>{const t=e.target;
    if(t===v||t.closest('[data-epsa-fermer]'))return fermer();
    if(t.closest('[data-epsa-partage]'))return vuePartage(v);
    if(t.closest('[data-epsa-envoi]')){navigator.share({title:A.appli||document.title,url:adresse()}).catch(()=>{});return}
    if(t.closest('[data-epsa-copie]')){const b=t.closest('[data-epsa-copie]'),u=adresse(),ok=()=>{b.textContent='✓ Lien copié'};
      (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(ok).catch(()=>{const x=document.createElement('textarea');x.value=u;document.body.appendChild(x);x.select();try{document.execCommand('copy');ok()}catch(e){}x.remove()});return}
    if(t.closest('[data-epsa-retour]')){rendre(v);return}
    const b=t.closest('[data-epsa-pub]');if(b){pub=b.dataset.epsaPub;rendre(v);v.querySelector('.epsa-corps').scrollTop=0}});
  v.querySelector('[data-epsa-lis]').addEventListener('change',e=>{ecrire(e.target.checked);appliquer(e.target.checked)});
  document.addEventListener('keydown',echap);
  const f=v.querySelector('.epsa-fermer');if(f)f.focus();
}
/* Stockage protégé : demande au navigateur de ne jamais effacer les données des applis EPS
   (Chrome les efface quand la place manque, Safari après 7 jours sans ouverture d'un site non installé).
   La protection vaut pour tout le site yannickdartois-hue.github.io, donc pour toutes les applis.
   Chrome et Safari l'accordent sans question, surtout pour une appli installée sur l'écran d'accueil. */
let protege=null;
async function proteger(){
  try{if(!navigator.storage||!navigator.storage.persist)return protege=null;
    if(await navigator.storage.persisted())return protege=true;
    return protege=await navigator.storage.persist()}catch(e){return protege=null}}
const pret=proteger();
async function etatStockage(v){const el=v.querySelector('[data-epsa-stock]');if(!el)return;await pret;
  if(protege==null&&navigator.storage&&navigator.storage.persisted)try{protege=await navigator.storage.persisted()}catch(e){}
  el.innerHTML=protege===true?'🔒 Données protégées sur cet appareil : le navigateur ne les effacera pas.'
    :protege===false?'⚠ Données non protégées : installez l’appli sur l’écran d’accueil (menu du navigateur → « Ajouter à l’écran d’accueil »), puis rouvrez-la.'
    :'Protection des données non disponible sur ce navigateur : faites des sauvegardes régulières.'}
window.EPSAide={ouvrir,partager:()=>{ouvrir();const v=document.querySelector('.epsa-voile');if(v)vuePartage(v)},fermer,lisible:v=>{ecrire(v);appliquer(v)},stockage:()=>pret.then(()=>protege),proteger};
function bouton(){if(A.bouton===false||document.querySelector('.epsa-btn'))return;
  const b=document.createElement('button');b.type='button';b.className='epsa-btn';b.textContent='?';b.title='Mode d’emploi';b.setAttribute('aria-label','Mode d’emploi');
  if(A.bas)document.documentElement.style.setProperty('--epsa-bas',A.bas);
  b.onclick=()=>ouvrir();document.body.appendChild(b)}
if(document.body)bouton();else document.addEventListener('DOMContentLoaded',bouton);
})();

/* 10/12/2026 : bouton « ? » du mode d'emploi identique dans toutes les applis (rond blanc 48 px, contour gris, « ? » noir en gras) */
(function(){
  function poser(){
    if(!document.getElementById('eps-aide-bt-css')){var s=document.createElement('style');s.id='eps-aide-bt-css';
      s.textContent='.eps-aide-bt{width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;padding:0!important;margin:0!important;border-radius:50%!important;border:2px solid #c8cfd8!important;background:#fff!important;color:#1c2128!important;font:800 24px/1 system-ui,Arial,sans-serif!important;box-shadow:none!important;display:inline-grid!important;place-items:center!important;flex:none!important;cursor:pointer}'
        +'.eps-aide-bt:hover{border-color:#94a3b8!important}.eps-aide-bt:focus-visible{outline:3px solid #2563eb!important;outline-offset:2px}'
        +'@media print{.eps-aide-bt{display:none!important}}';
      (document.head||document.documentElement).appendChild(s)}
    var L=document.querySelectorAll('[onclick*="EPSAide.ouvrir"]');
    for(var i=0;i<L.length;i++){var b=L[i];if(b.classList.contains('eps-aide-bt'))continue;if((b.textContent||'').replace(/\s+/g,'')==='?')b.classList.add('eps-aide-bt')}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',poser);else poser();
  setTimeout(poser,1500);
})();
