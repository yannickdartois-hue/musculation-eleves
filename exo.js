/* =====================================================================
   exo.js — écran d'exercice (S4 à S9), v4.00, 23/12/2026
   Un écran = une seule chose à faire. Affiché à la place de la séquence « Je m'entraîne » ; l'ancien affichage reste
   accessible (Menu → Vue détaillée) et sert de repli : trinôme, projet pas encore construit, liste à corriger…
   L'étape en cours est DÉDUITE des données du carnet (rien à mémoriser) : un rechargement reprend au même endroit.
   Après le chrono, par élève : réserve → sensation → suite → conseil du partenaire. Plus de note sur 10.
   ===================================================================== */
'use strict';
let CLASSIQUE = false, EXO_SEANCE = null, EXO_CHOIX = {}, EXO_HIST = [], EXO_VU = '';
const avecP = (i, f) => {const q = P;P = i;try{return f()}finally{P = q}};
const exX = (i, at) => ((B.e[i].seances[SEANCE] || {}).exos || {})[at] || {};
const exoFait = (i, at) => !!exX(i, at).real;
const presX = () => B.e.map((e, i) => i).filter(i => !absent(B.e[i]));
const idsX = i => avecP(i, () => exosEleve(B.e[i]));

/* l'écran simple est-il possible ici ? (même séquence ouverte, carnet prêt pour les élèves présents) */
function exoPossible(){
  const n = +SEANCE.slice(1);if(!B || n < 4 || B.e.length > 2 || !window.MinuteurM || absent(EL()))return false;
  const L = sequences(n);if(seqOuverte(L, etatSeq(EL(), SEANCE)) !== 'train')return false;
  if(n < SEANCE_PROJET)return !reglesListe(SEANCE).err.some(t => !/charge max/.test(t));
  return presX().every(i => {const pr = B.e[i].projet;return pr && pr.exos && pr.exos.length >= 3 && idsX(i).length === 3 && idsX(i).every(at => prevuDe(B.e[i], SEANCE, at))});
}
/* ---------- étape en cours ---------- */
function etapeX(){
  for(const i of presX())for(const at of idsX(i)){const x = exX(i, at);if(!x.real)continue;
    if((x.ressenti || {}).note && !x.rir && (((B.e[i].seances[SEANCE] || {}).seq || {}).fini || {}).train)continue;   /* séance terminée avant la v4 (note sur 10) */
    const av = x.avis || {}, co = presX().length > 1;
    if(!x.rir)return {k:'rir', i, at, n:1};
    if(!(x.ressenti && x.ressenti.sens))return {k:'sens', i, at, n:2};
    if(x.ressenti.sens === 'douleur' && !x.stopVu)return {k:'stop', i, at};
    if(!(x.next && x.next.c))return {k:'suite', i, at, n:3};
    if(co && !av.cle)return {k:'cle', i, at, n:4};
    if(co && !(av.conseil || '').trim() && !(av.cle === '1' && av.rien))return {k:'conseil', i, at, n:4};
    if(!co && !x.vu)return {k:'retour', i, at}}
  const reste = presX().some(i => idsX(i).some(at => !exoFait(i, at)));
  return {k:reste ? 'exo' : 'fin'};
}
/* exercice affiché : celui que l'élève a touché, sinon le premier pas fait */
const choixX = i => {const l = idsX(i), c = EXO_CHOIX[(memeExo() ? '' : i + ':') + SEANCE], reste = memeExo() ? l.filter(at => presX().some(k => !exoFait(k, at))) : l.filter(at => !exoFait(i, at));
  return reste.includes(c) ? c : reste[0] || null};

/* ---------- écrans ---------- */
const COUL_X = i => COUL_EL[i] || COUL_EL[0];
const prenX = i => esc(prenom(B.e[i].nom));
function vueExo(){
  if(ONGLET !== 'seance' || !B)return '';
  if(SEANCE_JOUR_B !== B){SEANCE_JOUR = SEANCE;SEANCE_JOUR_B = B}
  if(EXO_SEANCE !== SEANCE || EXO_VU.b !== B){EXO_SEANCE = SEANCE;EXO_VU = {b:B, k:''};CLASSIQUE = false;EXO_HIST = []}
  if(CLASSIQUE || (!DEMO && SEANCE_JOUR && SEANCE !== SEANCE_JOUR) || !exoPossible())return '';
  const et = etapeX();if(et.i != null)P = et.i;
  const corps = {exo:ecranExo, fin:ecranFin, rir:ecranQ, sens:ecranQ, suite:ecranQ, cle:ecranQ, conseil:ecranQ, stop:ecranStop, retour:ecranRetour}[et.k](et);
  const cle = et.k + (et.i == null ? '' : et.i) + (et.at || '');if(EXO_VU.k !== cle){EXO_VU.k = cle;setTimeout(() => window.scrollTo(0, 0), 0)}
  return `<div class="xo">${corps}</div>`;
}
function teteX(){
  const n = +SEANCE.slice(1), mob = n < SEANCE_PROJET ? MOBILE_DU_JOUR[SEANCE] : null, l = mob ? idsX(P) : [], c = mob ? choixX(P) : null;
  return `<div class="xo-tete"><div class="xo-tt"><b>${SEANCE} · ${mob ? esc(MOBILES[mob].nom) : n === SEANCE_EVAL ? 'Évaluation' : 'Projet'}</b>
   ${l.length ? `<div class="xo-nums" role="group" aria-label="Exercices de la séance">${l.map((at, k) => {const f = presX().every(i => exoFait(i, at));return `<button type="button" class="${f ? 'ok' : ''}${at === c ? ' cur' : ''}" data-x="choisir" data-at="${at}"${f ? ' disabled' : ''} aria-label="Exercice ${k + 1} : ${esc(atelier(at).nom)}${f ? ' (fait)' : ''}">${f ? '✓' : k + 1}</button>`}).join('')}</div>` : ''}</div>
   <button type="button" class="xo-menu" data-x="menu">Menu</button></div>`;
}
function ligneX(i, at){   /* une ligne par élève : la charge et comment la monter */
  const e = B.e[i], a = atelier(at), p = prevuDe(e, SEANCE, at);if(!p)return '';
  let gros = '', det = '';
  if(a.type === 'charge'){
    if(!p.charge)return `<div class="xo-l manque" style="--ce:${COUL_X(i)}"><b class="xo-p">${prenX(i)}</b><span class="xo-d">Charge max à trouver</span><button type="button" class="bt mini act" data-x="test" data-i="${i}" data-at="${at}">Test 10 RM</button><button type="button" class="bt mini" data-x="direct" data-i="${i}" data-at="${at}">Je la connais</button></div>`;
    const sup = p.sup || supDe(e, at), S = SUPPORTS[sup], d = disquesCote(sup, p.charge.charge), hal = S && (S.unite === 'par haltère' || !!S.un);
    gros = fmtKg(p.charge.charge) + (S && S.unite === 'par haltère' ? ' <small>par haltère</small>' : '');
    const cote = d.map(x => String(x).replace('.', ',')).join(' + ') + ' kg de chaque côté';
    det = p.charge.petite ? `Petite barre de 2 kg à deux mains : ${d.length ? cote : 'sans disque'}`
      : (d.length ? cote : (S && S.fixes ? 'haltère fixe' : hal ? 'sans disque' : 'barre seule'));
  }else if(a.niveaux){gros = 'Niveau ' + (p.niv + 1);det = `${esc(a.niveaux[p.niv])} <button type="button" class="lien" data-x="niveaux" data-i="${i}" data-at="${at}">changer</button>`}
  const pr = avecP(i, () => precedent(at)), fait = exoFait(i, at), n = +SEANCE.slice(1), mal = SEANCES_IDS.filter(S => +S.slice(1) < n && (((((e.seances[S] || {}).exos || {})[at] || {}).ressenti) || {}).sens === 'douleur').pop();
  return `<div class="xo-l${fait ? ' fait' : ''}" style="--ce:${COUL_X(i)}"><b class="xo-p">${prenX(i)}</b><b class="xo-k">${gros}</b><span class="xo-d">${fait ? '✓ déjà fait' : det}</span>${mal && !fait ? `<small class="xo-c mal">Douleur articulaire en ${mal} : vois le professeur avant de commencer.</small>` : ''}${pr && pr.x.avis.conseil && !fait ? `<small class="xo-c">Conseil reçu en ${pr.S} : «\u00a0${esc(pr.x.avis.conseil)}\u00a0»</small>` : ''}</div>`;
}
const seriesX = (a, p) => a.temps ? `${p.series} × ${TEMPS[p.mob] || p.reps}` : `${p.series} × ${p.reps}`;
const svgChronoX = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="14" r="8"/><path d="M12 14V9.5M9.5 2.5h5"/></svg>';
const photoX = (at, pt) => {const im = imgAtelier(at);return `<button type="button" class="xo-photo${pt ? ' pt' : ''}" data-fiche="${at}" aria-label="Ouvrir la fiche : ${esc(atelier(at).nom)}">${im ? `<img src="${im}" alt="">` : 'Fiche'}</button>`};
function ecranExo(){
  const pres = presX();
  if(memeExo()){
    const at = choixX(pres[0]), a = atelier(at), p = prevuDe(B.e[pres[0]], SEANCE, at) || {}, M = MOBILES[p.mob] || {}, l = idsX(pres[0]), suite = l.filter(z => z !== at && pres.some(i => !exoFait(i, z)));
    /* en S6, les deux élèves n'ont pas forcément le même niveau (découverte / confirmé) */
    const ser = [...new Set(pres.map(i => {const q = prevuDe(B.e[i], SEANCE, at);return q ? seriesX(a, q) : ''}))];
    return teteX() + `<div class="xo-c1"><div class="xo-ex">${photoX(at)}<div><h2>${esc(a.nom)}</h2><p class="xo-z">${esc(a.groupe)}${at === REPERE ? '<br><b class="xo-rep">Exercice repère : le même en S4, S5 et S6</b>' : ''}</p></div></div>
     <div class="xo-ser"><b>${ser.length === 1 ? esc(ser[0]) : pres.map(i => `<small>${prenX(i)}</small> ${esc(seriesX(a, prevuDe(B.e[i], SEANCE, at)))}`).join(' · ')}</b><span>Récupération ${esc(M.recup || '')}</span></div>
     ${pres.map(i => ligneX(i, at)).join('')}
     ${pres.length > 1 || POINT_CLE[at] ? `<p class="xo-s"><b>À surveiller :</b> ${esc(POINT_CLE[at] || '')}</p>` : ''}
     <button type="button" class="xo-go" data-x="chrono">${svgChronoX}Chrono</button>
     <button type="button" class="xo-lien" data-x="sans" data-at="${at}">Fait sans le chrono</button></div>
     ${suite.length ? `<button type="button" class="xo-suite" data-x="choisir" data-at="${suite[0]}"><span><small>Atelier occupé ? Passe d'abord à</small><b>${esc(atelier(suite[0]).nom)}</b></span><i aria-hidden="true">›</i></button>` : ''}`;
  }
  /* S7 à S9 : chacun son exercice */
  const C = pres.map(i => [i, choixX(i)]).filter(c => c[1]);
  return teteX() + `<div class="xo-c1">${pres.map(i => {const at = choixX(i), l = idsX(i);
    const nums = `<div class="xo-nums">${l.map((z, k) => {const f = exoFait(i, z);return `<button type="button" class="${f ? 'ok' : ''}${z === at ? ' cur' : ''}" data-x="choisir" data-i="${i}" data-at="${z}"${f ? ' disabled' : ''} aria-label="${prenX(i)}, exercice ${k + 1} : ${esc(atelier(z).nom)}">${f ? '✓' : k + 1}</button>`}).join('')}</div>`;
    if(!at)return `<section class="xo-carte" style="--ce:${COUL_X(i)}"><div class="xo-qui"><b>${prenX(i)}</b>${nums}</div><p>Ses 3 exercices sont faits.</p></section>`;
    const a = atelier(at), p = prevuDe(B.e[i], SEANCE, at), M = MOBILES[p.mob];
    return `<section class="xo-carte" style="--ce:${COUL_X(i)}"><div class="xo-qui"><b>${prenX(i)} · ${esc(M.nom)}</b>${nums}</div><div class="xo-ex">${photoX(at, true)}<div><h2>${esc(a.nom)}</h2><p class="xo-z"><b>${esc(seriesX(a, p))}</b> · récup. ${esc(M.recup)}</p></div></div>${ligneX(i, at)}</section>`}).join('')}
   <button type="button" class="xo-go" data-x="chrono">${svgChronoX}Chrono</button>
   ${C.map(([i, at]) => `<button type="button" class="xo-lien" data-x="sans" data-i="${i}" data-at="${at}">${C.length > 1 ? prenX(i) + ' : fait' : 'Fait'} sans le chrono</button>`).join('')}</div>`;
}
function ecranQ(et){
  const {k, i, at} = et, x = exX(i, at), a = atelier(at), p = prevuDe(B.e[i], SEANCE, at) || {}, co = presX().length > 1, o = co ? 1 - i : i, coach = k === 'cle' || k === 'conseil', qui = coach ? o : i, moi = prenX(i), lui = prenX(o);
  let titre = '', boutons = [], haut = '';
  if(k === 'rir'){titre = `Tu aurais pu en faire encore combien, ${p.mob === 'puiss' ? 'aussi vite' : 'bien faites'} ?`;
    boutons = RIR_Q.map(([v, t]) => [v === '0' ? 'Aucune de plus' : t, `data-x="rir" data-v="${v}"`]).reverse();if(!a.temps)boutons.push(['Je n\'ai pas tout fini', 'data-x="rates"'])}
  if(k === 'sens'){titre = 'Qu\'est-ce que tu sens ?';boutons = SENSATIONS.map(([v, t]) => [t, `data-x="sens" data-v="${v}"`, v === 'douleur' ? 'stop' : ''])}
  if(k === 'suite'){titre = `La prochaine fois, ${a.type === 'variante' ? 'le niveau' : 'la charge'} ?`;
    const sg = suggestionRM(B.e[i], at, x, p);
    if(sg)haut = `<div class="xo-info"><p>Ta charge max semble avoir monté : <b>${fmtKg(sg.cm)} → ${fmtKg(sg.est)}</b>.</p><div class="rangee"><button type="button" class="bt mini ok" data-x="majrm">Mettre à jour</button><button type="button" class="bt mini" data-x="nonrm">Pas sûr</button></div></div>`;
    else if(x.rmMaj)haut = `<div class="xo-info"><p>Charge max mise à jour : <b>${fmtKg(x.rmMaj)}</b>. Tes charges monteront déjà.</p></div>`;
    boutons = [['chargeP', a.type === 'variante' ? 'Plus difficile' : 'Plus lourd'], ['garde', 'Pareil'], ['chargeM', a.type === 'variante' ? 'Plus facile' : 'Plus léger']].filter(([v]) => !(v === 'chargeP' && (x.ressenti || {}).sens === 'douleur')).map(([v, t]) => [t, `data-x="suite" data-v="${v}"`])}   /* jamais « plus lourd » après une douleur articulaire */
  if(k === 'cle'){titre = `${lui}, est-ce que ${moi} a tenu ?`;haut = `<div class="xo-info"><p>${esc(POINT_CLE[at] || (a.crit || [])[0] || '')}. ${esc(a.resp || '')}</p></div>`;boutons = [['✓ Tenu', 'data-x="cle" data-v="1"'], ['À revoir', 'data-x="cle" data-v="0"']]}
  if(k === 'conseil'){const rev = (x.avis || {}).cle === '0';titre = rev ? `${lui}, quel conseil pour ${moi} ?` : `${lui}, un conseil pour que ${moi} progresse ?`;haut = retourX(i, at);
    boutons = conseilsPour(x, p.mob).map(c => [esc(c), `data-x="conseil" data-v="${esc(c)}"`]);if(!rev)boutons.push(['Rien à ajouter', 'data-x="rien"', 'dis'])}
  return `<div class="xo-bande" style="--ce:${COUL_X(qui)}"><b>${coach ? lui + ', coach' : moi}</b><span>${et.n} sur ${co ? 4 : 3}</span></div>
   <div class="xo-q"><p class="xo-at">${esc(a.nom)}</p>${haut}<h2>${titre.replace(/ \?/g, '\u00a0?')}</h2><div class="xo-ch">${boutons.map(([t, d, c]) => `<button type="button" class="${c || ''}" ${d}>${t}</button>`).join('')}</div>
   ${EXO_HIST.length ? '<button type="button" class="xo-lien" data-x="arriere">Revenir en arrière</button>' : ''}</div>`;
}
/* ce que disent la réserve et la sensation, montré seulement APRÈS le choix de l'élève */
function retourX(i, at){const x = exX(i, at), p = prevuDe(B.e[i], SEANCE, at), c = p && coherenceX(p.mob, x);if(!c)return '';
  const s = (SUITE_TXT[x.next.c] || ''), juste = x.next.ok;
  return `<div class="xo-info ${c.stop ? 'stop' : c.ok ? 'ok' : 'non'}"><p>${esc(c.msg)}</p><p>${prenX(i)} a choisi : <b>${s}</b>${juste === true ? ' ✓' : juste === false ? '. À discuter ensemble.' : ''}</p></div>`}
const SUITE_TXT = {chargeP:'plus lourd', garde:'pareil', chargeM:'plus léger', serie:'+ 1 série', reps:'+ de répétitions', posture:'corriger la posture'};
function ecranRetour(et){return `<div class="xo-bande" style="--ce:${COUL_X(et.i)}"><b>${prenX(et.i)}</b></div><div class="xo-q"><p class="xo-at">${esc(atelier(et.at).nom)}</p>${retourX(et.i, et.at)}<button type="button" class="xo-go" data-x="vu">Continuer</button>${EXO_HIST.length ? '<button type="button" class="xo-lien" data-x="arriere">Revenir en arrière</button>' : ''}</div>`}
function ecranStop(et){return `<div class="xo-stop"><h2>Stop, ${prenX(et.i)}</h2><p>Arrête cet exercice et préviens le professeur maintenant.</p><button type="button" data-x="stopvu">Le professeur est prévenu</button><button type="button" class="xo-lien" data-x="arriere">Je me suis trompé</button></div>`}
function ecranFin(){
  const pres = presX(), n = +SEANCE.slice(1), nb = idsX(pres[0]).length, bil = etatSeq(EL(), SEANCE).fini.train;
  return teteX() + `<div class="xo-q"><h2>Les ${nb} exercices sont faits</h2>
   ${pres.map(i => `<div class="xo-l bilan" style="--ce:${COUL_X(i)}"><b class="xo-p">${prenX(i)}</b><ul>${idsX(i).map(at => {const x = exX(i, at);return `<li>${esc(atelier(at).nom)} : ${x.rir ? 'réserve ' + esc(libRir(x.rir)) + ', ' : ''}<b>${SUITE_TXT[(x.next || {}).c] || ''}</b></li>`}).join('')}</ul></div>`).join('')}
   <button type="button" class="xo-go" ${bil ? 'data-x="seq" data-v="bilan"' : 'data-seqfin="train"'}>Passer au bilan</button>
   ${n < SEANCE_PROJET && nb < 4 ? '<button type="button" class="bt pleine" data-act="ajouterExo">Il reste du temps : un 4e exercice</button>' : ''}
   <button type="button" class="xo-lien" data-x="classique">Corriger une réponse</button></div>`;
}

/* ---------- fenêtres ---------- */
function menuX(){
  const n = +SEANCE.slice(1), at = memeExo() ? choixX(presX()[0]) : choixX(P), mob = at ? (prevuDe(EL(), SEANCE, at) || {}).mob : null, b = (t, d) => `<button type="button" class="bt pleine" ${d}>${t}</button>`;
  fenetre(`<div class="rangee" style="justify-content:space-between"><h3>Menu</h3><button type="button" class="bt mini" data-act="fermerFen">Fermer</button></div>
   ${mob ? `<div class="xo-info"><p><b>${esc(MOBILES[mob].nom)}.</b> ${esc(MOBILES[mob].exec)}.</p><p>À sentir : ${esc(MOBILES[mob].attendu)}</p><p>Réserve visée : ${esc(reserveVisee(mob))} répétitions.</p></div>` : ''}
   <div class="xo-m">${n < SEANCE_PROJET ? b('Changer un exercice', 'data-x="changer"') : n < SEANCE_EVAL ? b('Choisir mes 3 exercices', 'data-x="classique"') : ''}
   ${n === 6 ? presX().filter(i => !B.e[i].puissOk).map(i => b(`${prenX(i)} : niveau confirmé (QR)`, `data-x="puiss" data-i="${i}"`)).join('') : ''}
   ${b('Corriger une réponse, vue détaillée', 'data-x="classique"')}
   ${b('Un élève est absent', 'data-x="seq" data-v="ech"')}</div>
   <div class="xo-m deux">${b('Échauffement', 'data-x="seq" data-v="ech"')}${b('Bilan', 'data-x="seq" data-v="bilan"')}${b('Charges max', 'data-x="onglet" data-v="charges"')}${b('Projet', 'data-x="onglet" data-v="projet"')}${b('Carnet', 'data-x="onglet" data-v="carnet"')}${b('Fiches', 'data-x="onglet" data-v="fiches"')}${b('Envoyer', 'data-x="onglet" data-v="envoyer"')}${b('Autre séance', 'data-act="seancesListe"')}</div>
   ${b('Mode d\'emploi', 'data-x="aide"')}`);
}
function sansChronoX(at, seul){const L = seul != null ? [seul] : presX().filter(i => !exoFait(i, at));
  fenetre(`<h3>${esc(atelier(at).nom)}</h3><p>Exercice fait sans le chrono.</p><button type="button" class="bt act pleine" data-x="fait" data-at="${at}" data-l="${L.join(',')}">${L.length > 1 ? 'Comme prévu, tous les deux' : 'Comme prévu'}</button>
   <div class="xo-m">${L.map(i => `<button type="button" class="bt pleine" data-x="autrement" data-i="${i}" data-at="${at}">${prenX(i)} a fait autrement</button>`).join('')}</div><button type="button" class="bt pleine" data-act="fermerFen">Annuler</button>`)}
/* « Je n'ai pas tout fini » : on baisse la ou les séries ratées ; la réserve vaut alors 0 (aussi utilisé par la vue détaillée) */
let RATES = null;
function fenRates(at, l){const p = prevuDe(EL(), SEANCE, at), r = exX(P, at).real, mx = p ? p.reps : r.reps;RATES = {at, i:P, mx, l:l || (r.l ? r.l.slice() : Array(r.series).fill(r.reps))};
  const R = RATES, ok = R.l.some(v => v < mx);
  fenetre(`<h3>${esc(prenom(EL().nom))} : répétitions faites</h3><p>Baisse la ou les séries ratées.</p>${R.l.map((v, k) => `<div class="xo-r${v < mx ? ' bas' : ''}"><span>Série ${k + 1}</span><button type="button" data-x="rate" data-k="${k}" data-v="-1" aria-label="une répétition de moins, série ${k + 1}"${v <= 1 ? ' disabled' : ''}>−</button><b>${v}</b><button type="button" data-x="rate" data-k="${k}" data-v="1" aria-label="une répétition de plus, série ${k + 1}"${v >= mx ? ' disabled' : ''}>+</button></div>`).join('')}
   <button type="button" class="bt act pleine" data-x="valRates"${ok ? '' : ' disabled'}>Enregistrer</button><button type="button" class="bt pleine" style="margin-top:8px" data-act="fermerFen">Annuler</button>`)}

/* ---------- réponses ---------- */
/* réserve choisie : si l'élève dit finalement avoir une réserve, les séries notées « ratées » sont remises au prévu */
function poserRir(at, v){const x = exoCourant(at);if(v !== '0' && x.real && x.real.l){const p = prevuDe(EL(), SEANCE, at);x.real.reps = p ? p.reps : Math.max(...x.real.l);x.real.diff = !!(p && x.real.series !== p.series);delete x.real.l}
  x.rir = v;majCoh(at)}
function photoHist(i, at){const e = B.e[i];EXO_HIST.push({S:SEANCE, i, at, x:JSON.stringify(exX(i, at)), pj:JSON.stringify(e.projet || null), aj:JSON.stringify(e.ajust || []), rm:JSON.stringify(e.rm)});if(EXO_HIST.length > 16)EXO_HIST.shift()}
function arriereX(){const h = EXO_HIST.pop();if(!h || h.S !== SEANCE)return;const e = B.e[h.i];sea(e, SEANCE).exos[h.at] = JSON.parse(h.x);const pj = JSON.parse(h.pj);if(pj)e.projet = pj;e.ajust = JSON.parse(h.aj);e.rm = JSON.parse(h.rm);P = h.i;sauver();rendre()}
function entrerTrain(){presX().forEach(i => {const sq = etatSeq(B.e[i], SEANCE);sq.ouv = 'train'})}
function exoClic(d){
  const v = d.v, i = d.i != null ? +d.i : null;
  switch(d.x){
    case 'menu': menuX();return;
    case 'aide': fermerFen();EPSAide.ouvrir();return;
    case 'classique': fermerFen();CLASSIQUE = true;rendre();window.scrollTo(0, 0);return;
    case 'simple': CLASSIQUE = false;rendre();window.scrollTo(0, 0);return;
    case 'onglet': fermerFen();ONGLET = v;rendre();window.scrollTo(0, 0);return;
    case 'seq': fermerFen();etatSeq(EL(), SEANCE).ouv = v;sauver();rendre();window.scrollTo(0, 0);return;
    case 'changer': {const f = () => changerListe();window.EPSCode && EPSCode.exiger && !DEMO ? EPSCode.exiger(f) : f();return}
    case 'puiss': P = i;debloquerPuiss();return;
    case 'choisir': EXO_CHOIX[(memeExo() ? '' : i + ':') + SEANCE] = d.at;rendre();window.scrollTo(0, 0);return;
    case 'test': P = i;ouvrirTest(d.at);return;
    case 'direct': P = i;saisieDirecte(d.at);return;
    case 'niveaux': {const a = atelier(d.at), p = prevuDe(B.e[i], SEANCE, d.at);fenetre(`<h3>${prenX(i)} · ${esc(a.nom)}</h3><div class="xo-m">${a.niveaux.map((t, k) => `<button type="button" class="bt pleine${p.niv === k ? ' act' : ''}" data-x="setniv" data-i="${i}" data-at="${d.at}" data-v="${k}">Niveau ${k + 1} · ${esc(t)}</button>`).join('')}</div>`);return}
    case 'setniv': {const e = B.e[i], pj = +SEANCE.slice(1) >= SEANCE_PROJET && e.projet && e.projet.exos.find(z => z.at === d.at);e.niv[d.at] = +v;if(pj)pj.niv = +v;sauver();fermerFen();rendre();return}
    case 'chrono': {EXO_HIST = [];entrerTrain();const pr = presX();
      const A = pr.map(k => [k, choixX(k)]).filter(([k, at]) => at && !exoFait(k, at));if(!A.length)return;
      if(A.length === 2)return lancerBinome([A[0][1], A[1][1]]);
      P = A[0][0];return lancerChrono(A[0][1], true)}
    case 'seul': fermerFen();lancerChrono(d.at, true);return;
    case 'sans': sansChronoX(d.at, i);return;
    case 'fait': fermerFen();EXO_HIST = [];entrerTrain();String(d.l).split(',').map(Number).forEach(k => {const e = B.e[k], p = prevuDe(e, SEANCE, d.at), s = sea(e, SEANCE);s.exos = s.exos || {};const x = s.exos[d.at] = s.exos[d.at] || {};x.real = {series:p.series, reps:p.reps, charge:p.charge ? p.charge.charge : null, niv:p.niv, diff:false}});sauver();rendre();return;
    case 'autrement': EXO_HIST = [];entrerTrain();P = i;modifierExo(d.at);return;
    case 'rate': {const R = RATES, l = R.l.slice(), k = +d.k;l[k] = Math.max(1, Math.min(R.mx, l[k] + +v));P = R.i;fenRates(R.at, l);return}
    case 'valRates': {const R = RATES;P = R.i;photoHist(P, R.at);const x = exoCourant(R.at);Object.assign(x.real, repsFaites(R.l));x.rir = '0';majCoh(R.at);sauver();fermerFen();rendre();return}
    case 'arriere': arriereX();return;
  }
  /* réponses de l'étape en cours */
  const et = etapeX();if(et.i == null)return;P = et.i;const at = et.at;
  if(d.x === 'rates'){fenRates(at);return}
  photoHist(P, at);const x = exoCourant(at);
  switch(d.x){
    case 'rir': poserRir(at, v);break;
    case 'sens': x.ressenti = x.ressenti || {};x.ressenti.sens = v;majCoh(at);break;
    case 'stopvu': x.stopVu = 1;break;
    case 'majrm': majRMSeance(at);break;
    case 'nonrm': x.rmNon = true;break;
    case 'suite': choisirSuite(at, v);return;
    case 'cle': avisDe(at).cle = v;break;
    case 'conseil': avisDe(at).conseil = v;break;
    case 'rien': avisDe(at).rien = 1;break;
    case 'vu': x.vu = 1;break;
  }
  sauver();rendre();
}
