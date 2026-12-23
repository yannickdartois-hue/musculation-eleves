/* Élève virtuel · Musculation élève (12/12/2026)
   Parcours d'un binôme Léa / Hugo en démo : accueil, code du carnet, les 9 séances séquence par séquence,
   les onglets, un test 10 RM complet en binôme et le chrono binôme. Contrôles : tests/eps-verif.js.
   En local : python3 -m http.server 8830 (dossier parent), puis node musculation-eleves/tests/parcours.js */
'use strict';
const V = require('./eps-verif.js');
const js = (page, f, a) => page.evaluate(f, a);
const clic = async (page, sel) => {const ok = await page.evaluate(s => {const e = document.querySelector(s);if(!e)return false;e.click();return true}, sel);if(!ok)throw new Error('introuvable : ' + sel);await page.waitForTimeout(250)};
const demo = page => js(page, () => {DEMO = true;T = null;TS = {};B = binomeDemo();P = 0;ONGLET = 'seance';fermerFen && document.querySelector('.fen') && fermerFen();rendre()});

const ecrans = [
  {nom:'Accueil (appareil neuf)', aller:p => js(p, () => {DEMO = false;B = null;rendre && rendre()})},
  {nom:'Code du binôme (4 cases)', aller:async p => {await js(p, async () => {const id = 'verif';const c = binomeDemo();c.id = id;c.code = await empreinte(id, '1234');CARNETS[id] = c;ouvrir(id)})}},
  {nom:'Code faux', aller:async p => {await p.keyboard.type('9999');await p.waitForTimeout(1200)}},
];
/* les 9 séances, séquence par séquence (comme « Changer ▾ » puis toucher la séquence) */
for(let n = 1; n <= 9; n++)for(let k = 0; k < 4; k++)ecrans.push({nom:`S${n} · séquence ${k + 1}`, max:3, aller:async p => {
  await demo(p);
  const ok = await js(p, ({n, k}) => {SEANCE = 'S' + n;ONGLET = 'seance';B.e.forEach(e => {if(n <= 3)delete (e.seances || {})['S' + n]});rendre();CLASSIQUE = true;rendre();const b = document.querySelectorAll('[data-seqgo]');if(!b[k])return false;b[k].click();return true}, {n, k});
  if(!ok)throw new Error('SAUTER');}});
/* 19/12/2026 : règle « une carte = un écran » : le haut de chaque carte d'exercice en haut de l'écran, son bouton Chrono doit être visible */
for(const n of [4, 5, 6])for(let c = 0; c < 4; c++)ecrans.push({nom:`S${n} · carte d'exercice ${c + 1} : bouton Chrono visible`, principal:'.ex.cible .chrono-bt', garderDefilement:true, aller:async p => {
  await demo(p);
  await js(p, n => {SEANCE = 'S' + n;ONGLET = 'seance';rendre();CLASSIQUE = true;rendre();const b = document.querySelectorAll('[data-seqgo]');if(b[1])b[1].click()}, n);
  await p.waitForTimeout(900);   /* l'appli fait défiler l'écran vers la séquence : on attend qu'elle ait fini */
  const ok = await js(p, ({n, c}) => {const ex = [...document.querySelectorAll('.ex')].filter(x => x.querySelector('.chrono-bt'))[c];if(!ex)return false;ex.classList.add('cible');let x = ex.previousElementSibling;while(x){x.style.visibility = 'hidden';x = x.previousElementSibling}   /* on ne juge que cette carte */
    document.documentElement.style.scrollBehavior = 'auto';const y = ex.getBoundingClientRect().top + scrollY - 150;scrollTo({top:y, behavior:'instant'});return true}, {n, c});   /* 150 px : barre « Qui pratique ? » et progression collées en haut */
  if(!ok)throw new Error('SAUTER');}});
/* 23/12/2026 (v4.00) : écran d'exercice (exo.js), un écran = une question ; le bouton principal doit se voir sans défiler */
const exo = (S, vide) => async p => {await demo(p);await js(p, ({S, vide}) => {SEANCE = S;ONGLET = 'seance';const n = +S.slice(1);
  if(vide)B.e.forEach(e => delete e.seances[S]);if(n >= 7){const q = JSON.parse(JSON.stringify(B.e[0].projet));q.mob = 'tonif';q.exos.forEach(x => {x.pct = 55;x.reps = 17;x.series = 3});B.e[1].projet = q;B.e[1].rm.hip = {cm:40}}
  B.e.forEach(e => etatSeq(e, S).ouv = 'train');rendre();if(!document.querySelector('.xo'))throw new Error('écran d’exercice absent')}, {S, vide})};
for(const S of ['S4', 'S5', 'S6', 'S7', 'S8'])ecrans.push({nom:`Écran d'exercice ${S}`, principal:'.xo [data-x="chrono"]', max:2, aller:exo(S, true)});
ecrans.push(
  {nom:'Écran d\'exercice · menu', couche:'.fen', aller:async p => {await exo('S4', true)(p);await clic(p, '[data-x="menu"]')}},
  {nom:'Fin d\'exercice · réserve de Léa', principal:'[data-x="rates"]', max:1.3, aller:async p => {await exo('S4', true)(p);await clic(p, '[data-x="sans"]');await clic(p, '[data-x="fait"]')}},
  {nom:'Fin d\'exercice · séries ratées', couche:'.fen', aller:async p => {await clic(p, '[data-x="rates"]');await clic(p, '[data-x="rate"][data-k="2"][data-v="-1"]')}},
  {nom:'Fin d\'exercice · sensation', principal:'[data-v="douleur"]', max:1.3, aller:async p => {await clic(p, '[data-x="valRates"]')}},
  {nom:'Fin d\'exercice · douleur, stop', principal:'[data-x="stopvu"]', aller:async p => {await clic(p, '[data-v="douleur"]')}},
  {nom:'Fin d\'exercice · la suite', principal:'[data-v="chargeM"]', max:1.3, aller:async p => {await clic(p, '[data-x="arriere"]');await clic(p, '[data-v="locale"]')}},
  {nom:'Fin d\'exercice · avis du coach', principal:'[data-x="cle"][data-v="0"]', max:1.3, aller:async p => {await clic(p, '[data-v="chargeM"]')}},
  {nom:'Fin d\'exercice · conseil', max:1.6, aller:async p => {await clic(p, '[data-x="cle"][data-v="1"]')}},
  {nom:'Fin d\'exercice · au tour de Hugo', principal:'[data-x="rates"]', max:1.3, aller:async p => {await clic(p, '[data-x="rien"]')}},
  {nom:'Les 3 exercices sont faits', principal:'[data-seqfin="train"]', max:2, aller:async p => {await exo('S5', true)(p);await js(p, () => {B.e.forEach(e => {const s = sea(e, 'S5');s.exos = {};listeDe('S5').forEach(at => s.exos[at] = {real:{series:4, reps:12, charge:9}, rir:'12', ressenti:{sens:'brulure'}, next:{c:'garde'}, avis:{cle:'1', rien:1}})});rendre()})}},
);
/* les onglets */
for(const o of ['charges', 'projet', 'carnet', 'fiches', 'envoyer'])ecrans.push({nom:`Onglet ${o}`, aller:async p => {await demo(p);await js(p, o => {SEANCE = 'S5';ONGLET = o;rendre()}, o)}});
ecrans.push({nom:'Onglet charges · détail d\'une charge', aller:async p => {await demo(p);await js(p, () => {ONGLET = 'charges';rendre()});await clic(p, '[data-chfiche]')}});
/* test 10 RM en binôme, développé couché */
const test = async p => {await demo(p);await js(p, () => {SEANCE = 'S2';ONGLET = 'seance';B.e.forEach(e => {e.rm = {};e.tests = {}});B.barres = {};rendre();ouvrirTest('dc')})};
ecrans.push(
  {nom:'Test 10 RM · série 1 de Léa', principal:'[data-act="tPlus"]', aller:test},
  {nom:'Test 10 RM · récupération, question 1', aller:async p => {await clic(p, '[data-act="tDix"]')}},
  {nom:'Test 10 RM · prochaine charge', principal:'.au-tour', aller:async p => {await clic(p, '[data-treserve="5"]')}},
  {nom:'Test 10 RM · Hugo arrive', principal:'[data-act="tPlus"]', aller:async p => {await clic(p, '.au-tour')}},
  {nom:'Test 10 RM · Hugo compte 7', principal:'[data-act="tFinSerie"]', aller:async p => {for(let i = 0; i < 7; i++)await clic(p, '[data-act="tPlus"]')}},
  {nom:'Test 10 RM · fin du test de Hugo', aller:async p => {await clic(p, '[data-act="tFinSerie"]')}},
  {nom:'Test 10 RM · retour de Léa, barre de Hugo', principal:'[data-act="tPlus"]', aller:async p => {await clic(p, '[data-act="tValider"]');await p.waitForTimeout(300);/* l'appli repasse d'elle-même à Léa, en récupération */await js(p, () => {const b = document.querySelector('[data-act="tSuivante"]');b && b.click()})}},
);
/* chrono binôme (S4) */
const chrono = async p => {await demo(p);await js(p, () => {SEANCE = 'S4';ONGLET = 'seance';rendre();choixBinome();if(window.EPSSifflet)EPSSifflet.choix = () => false;lancerBinome()})};
ecrans.push(
  /* 19/12/2026 : l'échauffement est devenu une étape à part du chrono (test adapté à ce changement voulu) */
  {nom:'Chrono binôme · Léa s\'échauffe', principal:'[data-b="echok"]', aller:chrono},
  {nom:'Chrono binôme · Léa prépare', principal:'[data-b="pret"]', aller:async p => {await js(p, () => document.querySelector('[data-b="echok"]').click())}},
  {nom:'Chrono binôme · Léa soulève', principal:'[data-b="fin"]', attente:3600, aller:async p => {await js(p, () => document.querySelector('[data-b="pret"]').click())}},
  {nom:'Chrono binôme · Hugo juge et s\'échauffe', principal:'.chb-m.prep [data-b="echok"]', aller:async p => {await js(p, () => document.querySelector('[data-b="fin"]').click())}},
  {nom:'Chrono binôme · Hugo prépare', principal:'.chb-m.prep [data-b="pret"]', aller:async p => {await js(p, () => document.querySelector('.chb-m.prep [data-b="echok"]').click())}},
  {nom:'Chrono binôme · réglages', couche:'.chb-regl', aller:async p => {await js(p, () => document.querySelector('[data-b="regl"]').click())}},
  /* fin du chrono binôme : le bouton Enregistrer doit rester visible */
  {nom:'Chrono binôme · fin', principal:'.chb [data-b="ok"]', aller:async p => {await js(p, async () => {const q = s => document.querySelector('.chb ' + s), w = t => new Promise(r => setTimeout(r, t)), vrai = Date.now;let dec = 0;Date.now = () => vrai() + dec;
    for(let g = 0; g < 80 && !q('.chb-fin'); g++){const x = q('[data-b="fin"]') || q('[data-b="echok"]') || q('[data-b="pret"]:not([disabled])');if(x)x.click();dec += x ? 4000 : 64000;await w(270)}Date.now = vrai;
    })}},
);
V.lancer({appli:'musculation-eleves', ecrans});
