/* =====================================================================
   minuteur.js — chrono des séries (appli musculation élève), v6.0, 21/11/2026
   Inspiré du chrono de l'appli cross training : plein écran, décompte 3 s, son / vibreur / muet
   (même réglage, même clé eps_sound_mode), écran gardé allumé, reprise juste après une mise en veille
   (les temps sont calculés à partir de l'heure, pas d'un compteur).
   Une série : chrono qui monte (ou qui descend pour un atelier en secondes), dessin de l'atelier,
   consignes du mobile et, pour le coach, le point clé et les signes à surveiller.
   Puis la récupération du mobile en compte à rebours (± 15 s), bips à 3-2-1, et la série suivante.
   ===================================================================== */
(function(root){
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* 18/12/2026 (demande du prof) : ce que le coach observe, AU PRÉNOM, avec la respiration à chaque série
   et un critère technique qui change : série 1 placement de départ, série 2 trajet, série 3 et suivantes le dernier critère. */
function critSerie(crit, serie){crit = crit || [];if(!crit.length)return '';const k = serie <= 1 ? 0 : serie === 2 ? Math.min(Math.floor(crit.length / 2), crit.length - 1) : crit.length - 1;return crit[k]}
function obsHTML(coach, eleve, resp, crit, serie, fort){const c = critSerie(crit, serie);
  return `<div class="obs${fort ? ' fort' : ''}"><p class="obs-t">👀 ${coach ? esc(coach) + ', o' : 'O'}bserve que ${esc(eleve || 'ton partenaire')} :</p><ul><li>🫁 <b>Respiration :</b> ${esc(resp || 'souffle pendant l’effort, inspire au retour')}</li>${c ? `<li>🎯 ${esc(c)}</li>` : ''}</ul><p class="obs-s">Série ${serie}</p></div>`}
const MODES = [['sound','🔊 Son'],['vibrate','📳 Vibreur'],['silent','🔇 Muet']];
function mode(){try{return localStorage.getItem('eps_sound_mode') || 'sound'}catch(e){return 'sound'}}
function modeSuivant(){const i = MODES.findIndex(x => x[0] === mode()), n = MODES[(i + 1) % MODES.length][0];try{localStorage.setItem('eps_sound_mode', n)}catch(e){}return n}
const libMode = () => (MODES.find(x => x[0] === mode()) || MODES[0])[1];
let ac = null, lock = null;
function son(f, d, v){const m = mode();if(m === 'silent')return;
  if(m === 'vibrate'){try{navigator.vibrate && navigator.vibrate(Math.round(Math.min(d, .5) * 400) + 40)}catch(e){}return}
  try{ac = ac || new (window.AudioContext || window.webkitAudioContext)();if(ac.state === 'suspended')ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;o.frequency.value = f;g.gain.setValueAtTime(v || .3, t);g.gain.exponentialRampToValueAtTime(.001, t + d);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t + d)}catch(e){}}
/* v6.3 : coup de sifflet + vibration (eps-sifflet.js) ; false = sons habituels */
const SIF = k => {try{return !!(root.EPSSifflet && root.EPSSifflet[k]())}catch(e){return false}};
const bip = () => son(880, .12), go = () => son(1320, .45, .4), fin = () => [[523, 0], [659, 120], [784, 240], [1047, 380]].forEach(([f, d]) => setTimeout(() => son(f, d === 380 ? .4 : .1, .45), d));
async function eveil(on){try{if(on && navigator.wakeLock)lock = await navigator.wakeLock.request('screen');else if(lock){lock.release();lock = null}}catch(e){}}
const mmss = s => {s = Math.max(0, Math.round(s));return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')};
const nb = v => Array.isArray(v) ? v[1] : (+v || 0);
const txt = v => Array.isArray(v) ? v[0] + ' à ' + v[1] : String(v);
const CONSIGNE = {
  tonif:'Vitesse régulière, respiration continue, récupération courte.',
  volume:'Descente lente (2-3 s), sans à-coup : cherche la brûlure en fin de série.',
  puiss:'Le plus vite possible à la montée. La vitesse baisse : la série s\'arrête.'};

/* o : {at, nom, img, mob, mobNom, series, reps, temps, charge, chargeTxt, recupS, cle, signes[], crit[], partenaire, onFait()} */
function ouvrir(o){
  const N = Math.max(1, nb(o.series)), PREP = 3;
  let serie = 1, phase = o.approche && o.echaufHtml ? 'echauf' : 'prep', t0 = Date.now(), recup = o.recupS || 90, tick = null, dernier = -1, voirCoach = true;
  const div = document.createElement('div');div.className = 'chm';div.setAttribute('role', 'dialog');div.setAttribute('aria-modal', 'true');
  document.body.appendChild(div);document.documentElement.classList.add('chrono-ouvert');eveil(true);
  const ecoule = () => (Date.now() - t0) / 1000;
  let miFait = false, rep = null;
  /* v6.5 : une phase qui s'enchaîne toute seule démarre à la fin PRÉVUE de la précédente (debut), pas « maintenant » :
     plus de retard qui s'ajoute à chaque transition. Après une mise en veille, toutes les phases dépassées
     sont rattrapées d'un coup et EN SILENCE (plus de rafale de bips au réveil). Un appui de l'élève part de maintenant. */
  const TARD = 1.5;   // secondes : au-delà, le signal est passé pendant la veille, on ne le joue plus
  function changer(p, debut){phase = p;t0 = debut || Date.now();dernier = -1;miFait = false;rendu()}
  function etape(){   // true si une phase s'est terminée (il faut regarder la suivante)
    const e = ecoule();
    if(phase === 'prep'){const r = PREP - e;if(r <= 0){if(-r <= TARD && !SIF('depart'))go();changer('serie', t0 + PREP * 1000);return true}
      if(Math.ceil(r) !== dernier){dernier = Math.ceil(r);bip()}}
    else if(phase === 'serie' && o.temps){const D = nb(o.reps), r = D - e;
      if(D >= 60 && !miFait && r <= D / 2){miFait = true;if(r > 0 && D / 2 - r <= TARD)SIF('mi')}
      if(r <= 0){const tard = -r > TARD, sf = tard || SIF('fin');if(!sf)go();finSerie(sf, t0 + D * 1000);return true}
      if(r <= 3 && Math.ceil(r) !== dernier){dernier = Math.ceil(r);bip()}}
    else if(phase === 'repos'){const r = recup - e;if(r <= 0){if(-r <= TARD && !SIF('reprise'))go();serie++;changer('serie', t0 + recup * 1000);return true}
      if(r <= 3 && Math.ceil(r) !== dernier){dernier = Math.ceil(r);bip()}else if(Math.round(r) === 10 && dernier !== 10){dernier = 10;son(660, .15)}}
    return false;
  }
  function maj(){
    const el = div.querySelector('.chm-temps');if(el)el.textContent = affTemps();
    const ba = div.querySelector('.chm-barre i');if(ba)ba.style.width = progr() + '%';
  }
  function boucle(){for(let g = 0; g < 50 && etape(); g++);maj()}
  function affTemps(){const e = ecoule();
    if(phase === 'prep')return String(Math.max(1, Math.ceil(PREP - e)));
    if(phase === 'serie')return o.temps ? mmss(nb(o.reps) - e) : mmss(e);
    if(phase === 'repos')return mmss(recup - e);return ''}
  function progr(){const e = ecoule();return phase === 'repos' ? Math.min(100, e / recup * 100) : phase === 'serie' && o.temps ? Math.min(100, e / nb(o.reps) * 100) : 0}
  function finSerie(dejaSiffle, debut){if(serie >= N){if(!dejaSiffle && !SIF('fin'))fin();changer('fini', debut)}else changer('repos', debut)}
  function fermer(){clearInterval(tick);eveil(false);document.removeEventListener('visibilitychange', vis);div.remove();document.documentElement.classList.remove('chrono-ouvert')}
  function vis(){if(document.visibilityState === 'visible'){eveil(true);boucle()}}
  function coach(){return obsHTML(o.partenaire, o.eleve || 'toi', o.resp, o.crit, serie)}
  function rendu(){
    const tete = `<div class="chm-tete"><div><b>${esc(o.nom)}</b><br><span>${esc(o.mobNom || '')}${o.chargeTxt ? ' · ' + esc(o.chargeTxt) : ''}</span></div>
      <div class="chm-bts">${root.EPSSifflet ? root.EPSSifflet.bouton() : ''}<button type="button" class="chm-mini" data-c="son">${libMode()}</button><button type="button" class="chm-mini" data-c="quitter">✕</button></div></div>`;
    const pastilles = `<div class="chm-series">${Array.from({length:N}, (_, i) => `<span class="${i + 1 < serie || phase === 'fini' || (phase === 'repos' && i + 1 === serie) ? 'ok' : i + 1 === serie || (phase === 'repos' && i === serie) ? 'ici' : ''}">${i + 1}</span>`).join('')}</div>`;
    let corps = '';
    if(phase === 'echauf')corps = `<p class="chm-etat">Échauffement · avant la série 1</p>${o.echaufHtml}<p class="chm-consigne">Fais-la tranquillement, sans forcer. Puis charge ta série.</p>
      <button type="button" class="chm-bt ok" data-c="echok">✓ Fait, je charge ma série</button>`;
    else if(phase === 'prep')corps = `<p class="chm-etat">Prêt ? Série ${serie}</p><div class="chm-temps chm-gros">${affTemps()}</div>${o.approche && serie === 1 && !o.echaufHtml ? `<p class="chm-consigne">🔸 Série d'échauffement avant : ${esc(o.approche)}</p>` : ''}`;
    else if(phase === 'serie')corps = `<p class="chm-etat serie">Série ${serie} / ${N} · ${o.temps ? esc(txt(o.reps)) + ' s' : esc(txt(o.reps)) + ' répétitions'}</p>
      <div class="chm-temps">${affTemps()}</div>${o.temps ? '<div class="chm-barre"><i></i></div>' : ''}
      ${o.rappelHtml ? `<div class="chm-mob rap-l">${o.rappelHtml}</div>` : `<p class="chm-mob">📋 ${o.rappel ? esc(o.rappel) : esc(CONSIGNE[o.mob] || '')}</p>`}
      <img class="chm-img grand" src="${esc(o.img || '')}" alt="" onerror="this.remove()">${coach()}
      <button type="button" class="chm-bt ok" data-c="finserie">✓ Série terminée</button>`;
    else if(phase === 'repos')corps = `<p class="chm-etat repos">Récupération${o.partenaire ? ` · au tour de ${esc(o.partenaire)}` : ''}</p>
      <div class="chm-temps">${affTemps()}</div><div class="chm-barre"><i></i></div>
      <div class="chm-rangee"><button type="button" class="chm-mini" data-c="moins">− 15 s</button><button type="button" class="chm-mini" data-c="plus">+ 15 s</button></div>
      <p class="chm-consigne">Ensuite : série ${serie + 1} / ${N}${o.chargeTxt ? ' à ' + esc(o.chargeTxt) : ''}. Respire, bois un peu, prépare la charge.</p>
      <img class="chm-img petit" src="${esc(o.img || '')}" alt="" onerror="this.remove()">
      <button type="button" class="chm-bt" data-c="pret">Je suis prêt : série suivante</button>`;
    else corps = `<p class="chm-etat ok">🎉 Exercice terminé : ${N} série${N > 1 ? 's' : ''}</p>
      <p class="chm-consigne">Note maintenant ton ressenti, ta réserve et la suite. Ton coach dit si la respiration et les points observés étaient tenus.</p>
      ${o.onFait && !o.temps ? root.RepsM.bloc('c', 0, `Toutes les répétitions faites ? <small>(${N} × ${nb(o.reps)})</small>`, rep, N, nb(o.reps)) : ''}
      ${o.onFait ? `<button type="button" class="chm-bt ok" data-c="fait"${o.temps || root.RepsM.ok(rep, nb(o.reps)) ? '' : ' disabled'}>✓ Enregistrer</button>` : ''}<button type="button" class="chm-bt" data-c="quitter">Fermer</button>`;
    div.className = 'chm ph-' + phase;
    const ruban = {echauf:'🔸 ÉCHAUFFEMENT', prep:'⏳ PRÊT ?', serie:'💪 TRAVAIL', repos:'⏸ REPOS', fini:'✓ TERMINÉ'}[phase];
    div.innerHTML = `<div class="chm-ruban">${ruban}${phase === 'serie' ? `<small>série ${serie} / ${N}</small>` : phase === 'repos' ? `<small>prochaine série : ${serie + 1} / ${N}</small>` : ''}</div><div class="chm-in">${tete}${pastilles}${corps}</div>`;
    maj();
  }
  div.addEventListener('toggle', ev => {if(ev.target.matches && ev.target.matches('.chm-coach'))voirCoach = ev.target.open}, true);
  div.addEventListener('click', ev => {const b = ev.target.closest('[data-c]');if(!b)return;const c = b.dataset.c;
    if(c === 'son'){modeSuivant();b.textContent = libMode();if(mode() !== 'silent')bip();return}
    if(c === 'quitter'){if(phase !== 'fini' && phase !== 'prep' && phase !== 'echauf' && !confirm('Quitter le chrono ?'))return;fermer();return}
    if(c === 'finserie'){finSerie();return}
    if(c === 'echok'){changer('prep');return}
    if(c === 'pret'){serie++;changer('serie');if(!SIF('depart'))go();return}
    if(c === 'moins'){recup = Math.max(15, recup - 15);boucle();return}
    if(c === 'plus'){recup += 15;boucle();return}
    if(c === 'rep'){rep = root.RepsM.clic(rep, b.dataset, N, nb(o.reps));rendu();return}
    if(c === 'fait'){fermer();o.onFait && o.onFait(root.RepsM.liste(rep));return}
  });
  document.addEventListener('visibilitychange', vis);
  tick = setInterval(boucle, 250);rendu();
}
root.MinuteurM = {ouvrir};
})(window);

/* 22/12/2026 : répétitions réellement faites. En fin d'exercice : « Toutes les répétitions faites ? » ; si « Non », − sur la ou les séries ratées.
   rep : null (pas répondu), 'oui', ou la liste des répétitions par série. attr = data-b (chrono binôme) ou data-c (chrono seul). */
(function(root){
'use strict';
const lis = v => 'aria-label="' + v + '"';
root.RepsM = {
  ok:(rep, prevu) => rep === 'oui' || (Array.isArray(rep) && rep.some(v => v < prevu)),
  liste:rep => Array.isArray(rep) ? rep : null,
  clic(rep, d, n, prevu){
    if(d.v === 'oui')return 'oui';
    if(d.v === 'non')return Array.isArray(rep) ? rep : Array(n).fill(prevu);
    const l = rep.slice(), k = +d.k;l[k] = Math.max(1, Math.min(prevu, l[k] + +d.v));return l},
  bloc(attr, o, titre, rep, n, prevu){const b = (v, t, on, cl) => `<button type="button" class="${on ? 'on ' : ''}${cl || ''}" data-${attr}="rep" data-o="${o}" data-v="${v}" aria-pressed="${!!on}">${t}</button>`;
    return `<div class="rpq"><p>${titre}</p><div class="rpq-b">${b('oui', '✓ Oui', rep === 'oui')}${b('non', 'Non', Array.isArray(rep))}</div>
      ${Array.isArray(rep) ? `<p class="rpq-a">Baisse la ou les séries ratées :</p>${rep.map((v, k) => `<div class="rpq-l${v < prevu ? ' bas' : ''}"><span>Série ${k + 1}</span><button type="button" data-${attr}="rep" data-o="${o}" data-k="${k}" data-v="-1" ${lis('une répétition de moins, série ' + (k + 1))}>−</button><b>${v}</b><button type="button" data-${attr}="rep" data-o="${o}" data-k="${k}" data-v="1" ${lis('une répétition de plus, série ' + (k + 1))}${v >= prevu ? ' disabled' : ''}>+</button></div>`).join('')}` : ''}</div>`}
};
})(window);

/* =====================================================================
   v6.0 — chrono binôme : écran coupé en deux (A en haut, B en bas).
   Celui qui travaille est en vert, celui qui récupère en rouge : il regarde son partenaire
   (point clé, ✓ tenu / ✗ à revoir). « Série finie » : au tour du partenaire, qui a d'abord un
   temps de transition (orange) pour changer les disques, puis touche « JE SUIS PRÊT » : rien ne
   démarre tout seul. La récupération minimale du mobile reste imposée en Volume et Puissance.
   Affichage : la structure n'est réécrite que quand elle change ; chaque seconde, seuls les
   chiffres changent (plus de clignotement des dessins).
   p : [{prenom, nom (exercice), img, mob, mobNom, rappel, series, reps, temps, chargeTxt, compo, recupS, cle, bloque, approche}, {...}]
   onFin({cle:[a,b], faites:[n,n]})
   ===================================================================== */
(function(root){
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* 18/12/2026 (demande du prof) : ce que le coach observe, AU PRÉNOM, avec la respiration à chaque série
   et un critère technique qui change : série 1 placement de départ, série 2 trajet, série 3 et suivantes le dernier critère. */
function critSerie(crit, serie){crit = crit || [];if(!crit.length)return '';const k = serie <= 1 ? 0 : serie === 2 ? Math.min(Math.floor(crit.length / 2), crit.length - 1) : crit.length - 1;return crit[k]}
function obsHTML(coach, eleve, resp, crit, serie, fort){const c = critSerie(crit, serie);
  return `<div class="obs${fort ? ' fort' : ''}"><p class="obs-t">👀 ${coach ? esc(coach) + ', o' : 'O'}bserve que ${esc(eleve || 'ton partenaire')} :</p><ul><li>🫁 <b>Respiration :</b> ${esc(resp || 'souffle pendant l’effort, inspire au retour')}</li>${c ? `<li>🎯 ${esc(c)}</li>` : ''}</ul><p class="obs-s">Série ${serie}</p></div>`}
const mmss = s => {s = Math.max(0, Math.round(s));return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')};
const nb = v => Array.isArray(v) ? v[1] : (+v || 0);
let ac = null, lock = null;
const SIF = k => {try{return !!(root.EPSSifflet && root.EPSSifflet[k]())}catch(e){return false}};
function son(f, d){let m = 'sound';try{m = localStorage.getItem('eps_sound_mode') || 'sound'}catch(e){}if(m === 'silent')return;
  if(m === 'vibrate'){try{navigator.vibrate && navigator.vibrate(200)}catch(e){}return}
  try{ac = ac || new (window.AudioContext || window.webkitAudioContext)();if(ac.state === 'suspended')ac.resume();const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;o.frequency.value = f;g.gain.setValueAtTime(.35, t);g.gain.exponentialRampToValueAtTime(.001, t + d);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t + d)}catch(e){}}
async function eveil(on){try{if(on && navigator.wakeLock)lock = await navigator.wakeLock.request('screen');else if(lock){lock.release();lock = null}}catch(e){}}
const CLE_TR = 'mue-transition';
const TR_DEFAUT = 60, TR_MAX = 120;   // v6.2 : 1 min pour changer les disques entre les deux élèves
function lireTr(){try{const v = parseInt(localStorage.getItem(CLE_TR), 10);return isFinite(v) ? Math.max(0, Math.min(TR_MAX, v)) : TR_DEFAUT}catch(e){return TR_DEFAUT}}
function ecrireTr(v){try{localStorage.setItem(CLE_TR, String(v))}catch(e){}}
/* chiffre qui change chaque seconde : <span class="dyn">…</span> (la structure ne bouge pas) */
const dyn = t => `<span class="dyn">${esc(t)}</span>`;

function binome(P, opts){
  const N = P.map(p => Math.max(1, nb(p.series)));
  const st = P.map(() => ({faites:0, repos:null, bip:false, depart:null, trans:null, cle:null, finTr:false, rep:null}));
  let qui = 0, tick = null, TR = lireTr(), cleStruct = '', regl = false;
  st[0].trans = Date.now();
  const div = document.createElement('div');div.className = 'chb';div.setAttribute('role', 'dialog');div.setAttribute('aria-modal', 'true');document.body.appendChild(div);
  document.documentElement.classList.add('chrono-ouvert');eveil(true);
  const fini = i => st[i].faites >= N[i];
  const repOk = i => P[i].temps || root.RepsM.ok(st[i].rep, nb(P[i].reps));
  const reposRestant = i => st[i].repos == null ? 0 : P[i].recupS - (Date.now() - st[i].repos) / 1000;
  const pills = i => `<div class="chb-pills" aria-label="séries">${Array.from({length:N[i]}, (_, k) => `<span class="${k < st[i].faites ? 'ok' : k === st[i].faites && qui === i ? 'ici' : ''}">${k + 1}</span>`).join('')}</div>`;
  const rappel = p => p.rappelHtml ? `<div class="chb-rap rap-l">${p.rappelHtml}</div>` : p.rappel ? `<p class="chb-rap">📋 ${esc(p.rappel)}</p>` : '';
  /* v2.60 : chaque moitié dit une seule chose — préparer (bleu nuit), soulever (vert), récupérer (rouge), coacher (clair).
     Le partenaire donne son avis sur la série qu'il vient de regarder en haut de SA préparation. Réglages derrière ⚙. */
  const G = root, SUPS = () => (typeof SUPPORTS !== 'undefined' ? SUPPORTS : null), kg = x => String(+(+x).toFixed(1)).replace('.', ',') + ' kg';
  const nomP = i => `<span class="chb-nom n${'AB'[i]}">${esc(P[i].prenom)}</span>`;
  const serieTxt = i => `Série ${Math.min(st[i].faites + 1, N[i])} / ${N[i]}`;
  function chargeBloc(i){const p = P[i];
    if(p.charge == null || !p.sup || !SUPS() || !SUPS()[p.sup])return `<p class="chb-charge"><b>${esc(p.chargeTxt || p.nom)}</b>${p.chargeTxt ? ' · ' + esc(p.nom) : ''}</p>`;
    const S = SUPS()[p.sup], d = G.disquesCote ? G.disquesCote(p.sup, p.charge) : [], hal = S.unite === 'par haltère' || !!S.un;
    let bar = '';try{const b = opts.barre && opts.barre(i);
      /* 19/12/2026 : après l'étape d'échauffement, la barre est à la charge d'échauffement : on part de là */
      let de = b && b.el !== i ? {ch:b.ch, qui:P[b.el] ? P[b.el].prenom : ''} : null;
      if(st[i].faites === 0 && st[i].echOk && p.echCh != null)de = {ch:p.echCh, qui:'ton échauffement'};
      if(de && Math.abs(de.ch - p.charge) > 1e-9 && G.diffDisques)bar = `<div class="chb-barre">🔄 ${hal ? 'Les haltères sont' : 'La barre est'} à <b>${kg(de.ch)}</b> (${esc(de.qui)})${G.diffDisques(p.sup, de.ch, p.charge)}</div>`;
      else if(b && b.el !== i)bar = `<div class="chb-barre ok">✓ Déjà à ${kg(p.charge)} : rien à changer.</div>`}catch(e){}
    return `<div class="chb-kg">${kg(p.charge)} <small>${esc(G.libTotal ? G.libTotal(p.sup) : '')}</small><span class="chb-ex">${esc(p.nom)}</span></div>${bar}
      ${G.dessinBarre ? `<div class="chb-dessin">${G.dessinBarre(p.sup, p.charge)}</div>` : ''}
      <p class="chb-cote">${d.length ? `Sur chaque côté${hal && !S.un ? ' de chaque haltère' : ''} : ${d.map(x => String(x).replace('.', ',') + ' kg').join(' + ')}` : (hal ? 'Haltère' : 'Barre') + ' seule, sans disque'}</p>`;
  }
  function avisSur(o){   // avis sur la série que l'on vient de regarder (o = celui qui a soulevé)
    const a = P[o];if(!a.cle || !fini(o))return '';const c = st[o].cle;   /* 18/12/2026 : avis du coach une seule fois, à la fin de toutes les séries */
    return `<div class="chb-avis"><p>${esc(a.prenom)} a tenu : 🎯 ${esc(a.cle)}</p><div class="chb-cb"><button type="button" class="${c === '1' ? 'on' : ''}" data-b="cle" data-o="${o}" data-v="1" aria-pressed="${c === '1'}">✓ Tenu</button><button type="button" class="${c === '0' ? 'on' : ''}" data-b="cle" data-o="${o}" data-v="0" aria-pressed="${c === '0'}">✗ À revoir</button></div></div>`}
  function regarde(i, fort){const o = 1 - i, a = P[o];return obsHTML(P[i].prenom, a.prenom, a.resp, a.crit, Math.min(st[o].faites + 1, N[o]), fort) + rappel(a)}
  function moitie(i){
    const p = P[i], s = st[i], o = 1 - i, autre = P[o], now = Date.now();
    if(fini(i))return `<section class="chb-m fin c${'AB'[i]}"><div class="chb-l">${nomP(i)} ✓ Terminé</div><p>${esc(p.nom)} : ${N[i]} séries faites.${!fini(o) ? ` Tu restes coach de ${esc(autre.prenom)} jusqu'à la fin.` : ''}</p>${!fini(o) ? regarde(i) + avisSur(o) : ''}</section>`;
    if(qui === i){
      /* 1. préparation (bleu nuit) : avis sur le partenaire, charge à mettre, puis « JE SUIS PRÊT » */
      if(s.depart == null && s.faites === 0 && p.approche && p.echaufHtml && !s.echOk){
        const b = opts.barre && opts.barre(i), de = b && b.el !== i ? b.ch : null;
        let ch = '';try{if(de != null && p.echCh != null && Math.abs(de - p.echCh) > 1e-9 && G.diffDisques)ch = `<div class="chb-barre">🔄 ${'La barre est'} à <b>${kg(de)}</b> (${esc(P[b.el] ? P[b.el].prenom : '')})${G.diffDisques(p.sup, de, p.echCh)}</div>`}catch(e){}
        return `<section class="chb-m prep c${'AB'[i]}"><div class="chb-l">${nomP(i)} Échauffement</div><p class="chb-sous">Avant ta série 1 · sans forcer</p>
          ${avisSur(o)}${p.echaufHtml}${ch}<button type="button" class="chb-bt" data-b="echok">✓ Fait, je charge ma série</button></section>`}
      if(s.depart == null){
        const r = reposRestant(i), tr = s.trans == null ? 0 : TR - (now - s.trans) / 1000;
        const bloque = r > 0 && (p.bloque || fini(o)) && s.repos != null, attentionRec = r > 0 && s.repos != null && !bloque;
        return `<section class="chb-m prep c${'AB'[i]}"><div class="chb-l">${nomP(i)} Prépare ta charge</div><p class="chb-sous">${serieTxt(i)}${tr > 0 && (s.faites || st[o].faites) ? ` · ${dyn(mmss(tr))} pour changer` : ''}</p>
          ${avisSur(o)}${s.faites === 0 && p.approche && !p.echaufHtml ? `<p class="chb-rap">🔸 D'abord la série d'échauffement : ${esc(p.approche)}</p>` : ''}
          <div class="chb-vigb">${p.img ? `<img class="chb-vig" src="${esc(p.img)}" alt="" onerror="this.remove()">` : ''}${chargeBloc(i)}</div>
          ${bloque ? `<p class="chb-att">⏸ Récupération obligatoire${p.bloque ? ' en ' + esc(p.mobNom || '') : ''} : encore ${dyn(mmss(r))}</p>` : attentionRec ? `<p class="chb-att">⚠️ Récupération conseillée : encore ${dyn(mmss(r))}</p>` : ''}
          <button type="button" class="chb-bt" data-b="pret"${bloque ? ' disabled' : ''}>${bloque ? 'Attends la fin de ta récupération' : '✋ JE SUIS PRÊT'}</button></section>`;
      }
      /* 2. décompte 3 s */
      if(now < s.depart)return `<section class="chb-m prep c${'AB'[i]}"><div class="chb-l">${nomP(i)} Attention…</div><div class="chb-t">${dyn(String(Math.max(1, Math.ceil((s.depart - now) / 1000))))}</div><p class="chb-sous">${serieTxt(i)} · ${esc(p.nom)}${p.chargeTxt ? ' · ' + esc(p.chargeTxt) : ''}</p></section>`;
      /* 3. effort (vert) */
      const e = (now - s.depart) / 1000;
      return `<section class="chb-m trav c${'AB'[i]}"><div class="chb-l">${nomP(i)} ${serieTxt(i)}</div><p class="chb-sous">${esc(String(nb(p.reps)))} ${p.temps ? 's' : 'répétitions'}${p.chargeTxt ? ' · ' + esc(p.chargeTxt) : ''} · ${esc(p.nom)}</p>
        <div class="chb-ligne">${p.img ? `<img src="${esc(p.img)}" alt="" onerror="this.remove()">` : ''}<div style="flex:1">${p.temps ? `<div class="chb-t chb-centre">${dyn(mmss(nb(p.reps) - e))}</div>` : `<div class="chb-t chb-centre">${esc(String(nb(p.reps)))} <small class="chb-u">répétitions</small></div><p class="chb-sous chb-centre">⏱ ${dyn(mmss(e))}</p>`}</div></div>
        ${rappel(p)}<button type="button" class="chb-bt" data-b="fin">✓ SÉRIE FINIE</button></section>`;
    }
    /* le partenaire : coach (clair) avant sa 1re série, récupération (rouge) ensuite */
    if(s.repos == null)return `<section class="chb-m coach c${'AB'[i]}"><div class="chb-l">${nomP(i)} Tu coaches ${esc(autre.prenom)}</div>${regarde(i, st[o].depart != null && now >= st[o].depart)}
      <p class="chb-sous">${st[o].depart != null && now >= st[o].depart ? 'Tu donnes ton avis quand ' + esc(autre.prenom) + ' a fini.' : 'Tu commences après ' + esc(autre.prenom) + '. Place-toi pour parer.'}</p></section>`;
    const r = reposRestant(i);
    return `<section class="chb-m rep c${'AB'[i]}"><div class="chb-l">${nomP(i)} ${r <= 0 ? 'Récupération faite ✓' : 'Récupère · ' + dyn(mmss(r))}</div><p class="chb-sous">${serieTxt(i)} ensuite · tu coaches ${esc(autre.prenom)}</p>${regarde(i)}</section>`;
  }
  /* rendu : structure réécrite seulement si elle change, sinon mise à jour des chiffres */
  function rendu(force){
    let h;
    if(fini(0) && fini(1))h = `<div class="chb-fin"><h2>🎉 Binôme terminé</h2>${P.map((p, i) => p.temps ? '' : root.RepsM.bloc('b', i, `<b>${esc(p.prenom)}</b> : ${N[i]} × ${nb(p.reps)}, tout fait ?`, st[i].rep, N[i], nb(p.reps))).join('')}
        ${P.map((p, i) => p.cle && st[i].faites ? avisSur(i) : '').join('')}<div class="chb-pied"><button type="button" class="chb-bt" data-b="ok"${repOk(0) && repOk(1) ? '' : ' disabled'}>${repOk(0) && repOk(1) ? '✓ Enregistrer les deux' : 'Réponds pour ' + P.map((p, i) => repOk(i) ? '' : esc(p.prenom)).filter(Boolean).join(' et ')}</button><button type="button" class="chb-bt sec" data-b="quit">Fermer sans enregistrer</button></div></div>`;
    else h = `<div class="chb-outils"><button type="button" class="chb-x2" data-b="regl" aria-label="Réglages : transition et sifflet" aria-expanded="${regl}">⚙</button><button type="button" class="chb-x2" data-b="quit" aria-label="Quitter">✕</button></div>${regl ? `<div class="chb-regl"><div class="chb-tr"><span>Temps pour changer les disques</span><button type="button" data-b="tr" data-v="-10" aria-label="moins 10 secondes">−10 s</button><b>${TR} s</b><button type="button" data-b="tr" data-v="10" aria-label="plus 10 secondes">+10 s</button></div>${root.EPSSifflet ? root.EPSSifflet.bouton() : ''}<button type="button" class="chb-bt sec" data-b="regl">Fermer les réglages</button></div>` : ''}${moitie(0)}${moitie(1)}`;
    const k = h.replace(/<span class="dyn">[^<]*<\/span>/g, '#');
    if(force || k !== cleStruct){cleStruct = k;const f = div.querySelector('.chb-fin'), y = f ? f.scrollTop : 0;div.innerHTML = h;const g = div.querySelector('.chb-fin');if(g)g.scrollTop = y;return}
    const v = [...h.matchAll(/<span class="dyn">([^<]*)<\/span>/g)].map(m => m[1]), els = div.querySelectorAll('.dyn');
    els.forEach((el, n) => {const t = (v[n] || '').replace(/&amp;/g, '&');if(el.textContent !== t)el.textContent = t});
  }
  function bascule(){const i = qui;try{opts.onSerie && opts.onSerie(i)}catch(e){}st[i].faites++;st[i].repos = Date.now();st[i].bip = false;st[i].depart = null;son(1320, .35);
    const o = 1 - i;if(!fini(o))qui = o;st[qui].trans = Date.now();st[qui].finTr = false;st[qui].depart = null;if(fini(0) && fini(1) && !SIF('fin'))son(880, .6);rendu()}
  div.addEventListener('click', ev => {const b = ev.target.closest('[data-b]');if(!b || b.disabled)return;const a = b.dataset.b;
    if(a === 'fin'){bascule();return}
    if(a === 'echok'){st[qui].echOk = true;rendu();return}
    if(a === 'pret'){st[qui].depart = Date.now() + 3000;son(880, .12);rendu();return}
    if(a === 'regl'){regl = !regl;rendu();return}
    if(a === 'tr'){TR = Math.max(0, Math.min(TR_MAX, TR + +b.dataset.v));ecrireTr(TR);rendu();return}
    if(a === 'cle'){const o = +b.dataset.o;st[o].cle = st[o].cle === b.dataset.v ? null : b.dataset.v;rendu();return}
    if(a === 'rep'){const o = +b.dataset.o;st[o].rep = root.RepsM.clic(st[o].rep, b.dataset, N[o], nb(P[o].reps));rendu();return}
    if(a === 'ok'){fermer();opts.onFin && opts.onFin({cle:st.map(s => s.cle), faites:st.map(s => s.faites), reps:st.map(s => root.RepsM.liste(s.rep))});return}
    if(a === 'quit'){if(!(fini(0) && fini(1)) && !confirm('Quitter le chrono binôme ? Rien ne sera enregistré.'))return;fermer();return}
  });
  let dernier = -1;
  function boucle(){const now = Date.now(), s = st[qui];
    if(s.depart != null && !fini(qui)){if(now < s.depart){const r = Math.ceil((s.depart - now) / 1000);if(r !== dernier){dernier = r;son(880, .12)}}else if(dernier !== 0){dernier = 0;if(!SIF('depart'))son(1320, .4)}}
    else dernier = -1;
    if(s.depart == null && s.trans != null && !s.finTr && TR > 0 && now - s.trans >= TR * 1000){s.finTr = true;son(660, .2)}
    P.forEach((p, i) => {if(st[i].repos != null && !st[i].bip && reposRestant(i) <= 0){st[i].bip = true;son(660, .2)}});
    rendu()}
  function vis(){if(document.visibilityState === 'visible'){eveil(true);boucle()}}
  function fermer(){clearInterval(tick);eveil(false);document.removeEventListener('visibilitychange', vis);div.remove();document.documentElement.classList.remove('chrono-ouvert')}
  document.addEventListener('visibilitychange', vis);
  tick = setInterval(boucle, 250);rendu(true);
}
root.MinuteurM = Object.assign(root.MinuteurM || {}, {binome});
})(window);
