/* eps-cours.js — aides de cours communes aux applis EPS (décembre 2026, d'après Musculation v1.7)
   Original : mon-EPS/atelier/applis-eleves/eps-cours.js (recopié par synchroniser.py ; ne jamais modifier une copie).

   Côté élève
   - EPSCours.enregistre()                : petit « ✓ Enregistré » une seconde en bas à droite (à appeler après chaque sauvegarde).
   - EPSCours.aFaire(nom, texte)          : HTML de la ligne « ▶ À faire · Léa : … » (prochaine action).
   - EPSCours.decouverte({cle, ecrans})   : découverte guidée, une seule fois par téléphone ; ecrans = [[titre, html], …].
   - EPSCours.finCours({titre, lignes, bouton, deja}) : HTML de la carte « 📤 Fin de cours » ;
       lignes = [{nom, abs, manques:[…]}], bouton = HTML du bouton QR de l'appli, deja = texte « QR déjà montré … » ou ''.
   - EPSCours.rappel(texte, bouton)       : HTML du bandeau « 📤 Séance finie : … ».
   Côté prof
   - EPSCours.dejaVu(app, texte)          : true si ce QR exact a déjà été lu (et traité) aujourd'hui sur cet appareil.
   - EPSCours.retenir(app, texte)         : le retient, une fois traité sans erreur.
   - EPSCours.doublon()                   : 2 bips graves + vibration (QR déjà reçu).
   - EPSCours.changerClasse(actuelle, o, noms) : élève — QR du jour d'une autre classe : propose de corriger la classe du groupe (si un nom du groupe est dans la liste du QR).
   - EPSCours.carteCours(titre, boutons)  : HTML de la carte « 🔔 Cours du jour » ; boutons = [[attributs, libellé, sous-titre, classe], …].
*/
(function(){
  'use strict';
  var CSS = '#epsc-enreg{position:fixed;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:9000;background:#15803d;color:#fff;font:700 15px/1.2 system-ui,sans-serif;padding:6px 12px;border-radius:999px;opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none}'
    + '#epsc-enreg.on{opacity:.95;transform:none}'
    + '.epsc-afaire{margin:6px 0 10px;padding:8px 12px;border-radius:12px;background:#12222b;color:#fff;font-size:16px;line-height:1.35}.epsc-afaire b{color:#bef264;margin-right:4px}'
    + '.epsc-voile{position:fixed;inset:0;z-index:9500;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center}'
    + '.epsc-dec{background:#fff;color:#1c2128;width:100%;max-width:560px;border-radius:20px 20px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));font-family:inherit}'
    + '.epsc-dec h3{font-size:24px;margin:4px 0 8px}.epsc-dec p{font-size:18px;line-height:1.45;margin:0 0 12px}.epsc-dec .n{color:#64748b;font-size:15px;margin:0}'
    + '.epsc-dec .go{display:block;width:100%;min-height:56px;border:0;border-radius:14px;background:#15803d;color:#fff;font:800 19px inherit;font-family:inherit;cursor:pointer}'
    + '.epsc-dec .passer{background:none;border:0;color:#334155;text-decoration:underline;font-size:16px;margin-top:10px;cursor:pointer;min-height:44px}'
    + '.epsc-fin{border:2px solid #15803d;border-radius:16px;padding:12px 14px;margin:12px 0;background:#fff}.epsc-fin.ok{background:#f0fdf4}.epsc-fin h3{margin:0 0 6px}'
    + '.epsc-fin ul{list-style:none;padding:0;margin:6px 0 10px}.epsc-fin li{padding:6px 0;font-size:17px;border-bottom:1px solid #e5e7eb}.epsc-fin li.non{color:#7c2d12}.epsc-fin li.abs{color:#64748b}'
    + '.epsc-rappel{display:flex;align-items:center;gap:10px;justify-content:space-between;margin:0 0 10px;padding:8px 10px;border-radius:12px;background:#ecfccb;border:2px solid #15803d;font-weight:700;font-size:16px}'
    + '.epsc-cours{border:2px solid #15803d;border-radius:16px;padding:12px 14px;margin:0 0 14px;background:#fff}.epsc-cours h3{margin:0 0 8px}'
    + '.epsc-cours .l{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}'
    + '.epsc-cours .l>*{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:76px;font-size:19px;text-align:left;justify-content:center}.epsc-cours small{font-size:14px;font-weight:400;opacity:.85}'
    + '.scan-msg.dbl{color:#fff;background:#1d4ed8;border-radius:10px;padding:10px;font-size:19px}'
    + '@media print{#epsc-enreg,.epsc-afaire,.epsc-rappel,.epsc-cours{display:none}}';
  function style(){if(document.getElementById('epsc-css'))return;var s=document.createElement('style');s.id='epsc-css';s.textContent=CSS;(document.head||document.documentElement).appendChild(s)}
  var esc=function(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var tEnr=0;
  function enregistre(){try{style();var d=document.getElementById('epsc-enreg');if(!d){d=document.createElement('div');d.id='epsc-enreg';d.setAttribute('aria-live','polite');d.textContent='✓ Enregistré';document.body.appendChild(d)}
    d.classList.add('on');clearTimeout(tEnr);tEnr=setTimeout(function(){d.classList.remove('on')},1200)}catch(e){}}
  function aFaire(nom,texte){style();return '<p class="epsc-afaire" role="status"><b>▶ À faire'+(nom?' · '+esc(nom):'')+'</b> '+esc(texte)+'</p>'}
  var decEnCours=false;
  function decouverte(o){try{if(!o||!o.cle||!o.ecrans||!o.ecrans.length||decEnCours||localStorage.getItem(o.cle))return}catch(e){return}
    decEnCours=true;style();var i=0;
    function fin(){decEnCours=false;try{localStorage.setItem(o.cle,'1')}catch(e){}var v=document.getElementById('epsc-dec');if(v)v.remove()}
    function ecran(){var bloque=document.querySelector('.fen,.voile,.modal.on,[role="dialog"]:not(#epsc-dec *)');if(bloque&&!document.getElementById('epsc-dec')){setTimeout(ecran,900);return}
      var v=document.getElementById('epsc-dec');if(!v){v=document.createElement('div');v.id='epsc-dec';v.className='epsc-voile';document.body.appendChild(v)}
      var e=o.ecrans[i],der=i===o.ecrans.length-1;
      v.innerHTML='<div class="epsc-dec" role="dialog" aria-modal="true"><p class="n">'+(i+1)+' / '+o.ecrans.length+'</p><h3>'+e[0]+'</h3><p>'+e[1]+'</p><button type="button" class="go">'+(der?'C’est parti !':'Suivant ▶')+'</button>'+(der?'':'<button type="button" class="passer">Passer</button>')+'</div>';
      v.querySelector('.go').onclick=function(){i++;if(i>=o.ecrans.length)fin();else ecran()};var p=v.querySelector('.passer');if(p)p.onclick=fin}
    setTimeout(ecran,o.delai||700)}
  function finCours(o){style();var ok=(o.lignes||[]).every(function(c){return c.abs||!(c.manques||[]).length});
    return '<section class="epsc-fin'+(ok?' ok':'')+'"><h3>📤 '+esc(o.titre||'Fin de cours')+'</h3><ul>'+(o.lignes||[]).map(function(c){var m=c.manques||[];
      return '<li class="'+(c.abs?'abs':m.length?'non':'ok')+'">'+(c.abs?'–':m.length?'⚠️':'✓')+' <b>'+esc(c.nom)+'</b> : '+(c.abs?'absent(e)':m.length?esc(m.join(' · ')):'tout est rempli')+'</li>'}).join('')+'</ul>'
      +(ok?'':'<p style="font-size:15px;margin:0 0 8px">Complète ce qui manque (30 secondes), puis montre le QR.</p>')+(o.bouton||'')+(o.deja?'<p style="font-size:14px;color:#64748b;margin:6px 0 0">'+esc(o.deja)+'</p>':'')+'</section>'}
  function rappel(texte,bouton){style();return '<div class="epsc-rappel" role="status"><span>'+esc(texte)+'</span>'+(bouton||'')+'</div>'}
  /* prof */
  function h32(t){var h=2166136261;for(var i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
  function jour(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
  function vus(app){var k='eps-cours:vus:'+app,o={};try{o=JSON.parse(localStorage.getItem(k)||'{}')}catch(e){}if(o.j!==jour())o={j:jour(),h:[]};return [k,o]}
  function dejaVu(app,texte){try{return vus(app)[1].h.indexOf(h32(String(texte)))>=0}catch(e){return false}}
  function retenir(app,texte){try{var x=vus(app),h=h32(String(texte));if(x[1].h.indexOf(h)<0){x[1].h.push(h);if(x[1].h.length>400)x[1].h=x[1].h.slice(-400);localStorage.setItem(x[0],JSON.stringify(x[1]))}}catch(e){}}
  var AC=null;
  function doublon(){style();try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();var t=AC.currentTime+0.02;
    [0,0.2].forEach(function(dt){var o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.value=440;g.gain.setValueAtTime(0.0001,t+dt);g.gain.exponentialRampToValueAtTime(0.5,t+dt+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+dt+0.12);o.connect(g);g.connect(AC.destination);o.start(t+dt);o.stop(t+dt+0.14)})}catch(e){}
    try{navigator.vibrate&&navigator.vibrate([60,80,60])}catch(e){}}
  function carteCours(titre,boutons){style();return '<section class="epsc-cours"><h3>🔔 '+esc(titre)+'</h3><div class="l">'+(boutons||[]).map(function(b,i){
    return '<button type="button" '+b[0]+' class="'+(b[3]||'')+'"><span><b>'+'①②③④'[i]+'</b> '+b[1]+'</span>'+(b[2]?'<small>'+esc(b[2])+'</small>':'')+'</button>'}).join('')+'</div></section>'}
  /* 10/12/2026 : groupe inscrit dans la mauvaise classe — le QR du jour d'une autre classe propose de corriger la classe du groupe.
     Accepté seulement si au moins un nom du groupe est dans la liste de la classe du QR (o.l) ; toutes les saisies sont gardées. */
  function nrm(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')}
  function changerClasse(actuelle,o,noms){try{if(!o||!o.c||!actuelle||nrm(actuelle)===nrm(o.c))return false;
    if(Array.isArray(o.l)&&o.l.length){var L=o.l.map(nrm);if(!(noms||[]).some(function(n){return L.indexOf(nrm(n))>=0}))return false}
    return confirm('Ton groupe est inscrit en « '+actuelle+' », mais ce QR est celui de la classe « '+o.c+' ».\n\nTu t’es trompé de classe à l’inscription ? Touche OK pour passer ton groupe en « '+o.c+' ». Toutes vos saisies sont gardées.')}catch(e){return false}}
  /* 11/12/2026 · QR du cours « léger » (classe + séance du jour, sans liste) et QR d'inscription (avec la liste), dans les outils prof.
     leger(o) : retire la liste, le lien et la clé publique, ajoute leg:1 (l'appli élève garde ce qu'elle connaît déjà).
     boutonQR(c,complet) : bouton pour passer de l'un à l'autre ; surQR(f) : f(c,complet) rouvre le QR de la classe c. */
  function leger(o,aussi){o=Object.assign({},o);['l','u','k','ts'].concat(aussi||[]).forEach(function(k){delete o[k]});o.leg=1;return o}
  function e2(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function boutonQR(c,complet){return '<p style="text-align:center;margin:8px 0"><button type="button" data-qrins="'+e2(c)+'|'+(complet?'':'1')+'" style="min-height:48px;padding:0 16px;border-radius:12px;border:2px solid #334155;background:#fff;color:#1c2128;font-weight:700;font-size:16px;cursor:pointer">'+(complet?'← QR du cours (plus facile à lire)':'📋 Nouveau téléphone ? QR d’inscription (avec la liste)')+'</button></p>'+(complet?'<p style="text-align:center;font-size:15px;margin:0">QR d’inscription : pour créer un groupe sur un nouveau téléphone. Il ouvre aussi la séance du jour.</p>':'')}
  var SURQR=null;function surQR(f){SURQR=f}
  document.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('[data-qrins]');if(!b||!SURQR)return;e.preventDefault();e.stopPropagation();
    var v=b.getAttribute('data-qrins'),i=v.lastIndexOf('|');document.querySelectorAll('.qr-plein,.voile,.modal-bg,.modal').forEach(function(x){if(x.contains(b))x.remove()});SURQR(v.slice(0,i),v.slice(i+1)==='1')},true);
  /* 11/12/2026 · Import Pronote avec un nom de groupe (Terminale) : chaque élève garde aussi sa classe Pronote (colonne « Classe »).
     Rangée sur l'appareil du prof (eps-pronote:<appli>), refaite à chaque import. pronoteNote(groupe,nom,classe) à l'import ;
     pronoteDe / pronoteTag(groupe,nom) pour l'afficher ; pronoteResume(groupe) : « Classes Pronote : TG06 (12) · TG03 (10) ». */
  var PK='eps-pronote:'+location.pathname.replace(/[^\/]*$/,'');
  function cleN(n){return String(n||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[\s'’-]+/).filter(Boolean).sort().join(' ')}
  function lireP(){try{return JSON.parse(localStorage.getItem(PK)||'{}')||{}}catch(e){return {}}}
  function pronoteNote(g,nom,cl){cl=String(cl||'').trim();g=String(g||'').trim();if(!g||!nom||!cl||cl.toUpperCase()===g.toUpperCase())return;
    var m=lireP();(m[g]=m[g]||{})[cleN(nom)]=cl;try{localStorage.setItem(PK,JSON.stringify(m))}catch(e){}}
  function pronoteDe(g,nom){var m=lireP()[g];return m?(m[cleN(nom)]||''):''}
  function pronoteTag(g,nom){var c=pronoteDe(g,nom);return c?' <span style="font-size:.85em;color:#5b6470;font-weight:600">· '+e2(c)+'</span>':''}
  function pronoteResume(g){var m=lireP()[g];if(!m)return '';var n={};Object.keys(m).forEach(function(k){n[m[k]]=(n[m[k]]||0)+1});var L=Object.keys(n).sort();
    return L.length?'<p style="font-size:15px;color:#5b6470;margin:4px 0">Classes Pronote : '+L.map(function(c){return '<b>'+e2(c)+'</b> ('+n[c]+')'}).join(' · ')+'</p>':''}
  /* colPronote(lignes) : ajoute la colonne « Classe Pronote » après « Classe » dans un export (ligne 0 = en-têtes), s'il y en a une à mettre */
  function colPronote(L){try{if(!L||!L.length)return L;var H=L[0],ic=H.indexOf('Classe'),ie=H.indexOf('Élève');if(ie<0&&H.indexOf('Prénom')<0)ie=H.indexOf('Nom');
    if(ic<0||ie<0||H.indexOf('Classe Pronote')>=0)return L;var v=L.slice(1).map(function(r){return pronoteDe(r[ic],r[ie])});if(!v.some(Boolean))return L;
    return L.map(function(r,i){r=r.slice();r.splice(ic+1,0,i?v[i-1]:'Classe Pronote');return r})}catch(e){return L}}
  window.EPSCours={colPronote:colPronote,pronoteNote:pronoteNote,pronoteDe:pronoteDe,pronoteTag:pronoteTag,pronoteResume:pronoteResume,leger:leger,boutonQR:boutonQR,surQR:surQR,enregistre:enregistre,aFaire:aFaire,decouverte:decouverte,finCours:finCours,rappel:rappel,dejaVu:dejaVu,retenir:retenir,doublon:doublon,carteCours:carteCours,changerClasse:changerClasse};
})();
