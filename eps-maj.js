/* =====================================================================
   eps-maj.js — commun à TOUTES les applis EPS (Lycée Georges Pompidou)
   Source : mon-eps/atelier/ecran-de-cours/commun/eps-maj.js (recopié tel quel).

   Problème réglé : un onglet resté ouvert, ou une tablette qui ne recharge
   jamais la page, gardait l'ancienne version de l'appli.
   - À l'ouverture, à chaque retour sur l'appli et toutes les 30 min, on
     demande s'il existe une nouvelle version (sw.js modifié).
   - Quand elle est installée, un bandeau propose « Mettre à jour ».
     Avant de recharger, l'évènement « eps-avant-maj » permet à l'appli
     d'enregistrer ce qui est en cours (les données restent sur l'appareil).
   Ne fait rien sans service worker ni sans réseau.
   Une appli qui a déjà son propre bandeau charge ce fichier avec
   data-bandeau="non" : il ne fait alors que les vérifications.
   Il pose aussi le lien « Confidentialité » en bas de page (voir plus bas)
   et invite à installer l'appli sur l'écran d'accueil (voir tout en bas, 12/12/2026).
   ===================================================================== */
/* Bord du haut net sur iPad (21/11/2026).
   Depuis iPadOS 26, une appli ouverte depuis l'écran d'accueil reçoit un voile flou en haut de l'écran,
   SAUF si un élément fixe et opaque, qui reçoit les touchers, couvre le bord supérieur.
   On pose donc une fine bande fixe de la couleur du haut de la page (relue régulièrement : elle suit l'appli). */
(function(){
  var sc=document.currentScript;if(sc&&sc.getAttribute('data-bord')==='non')return;
  function couleur(el){
    while(el&&el.nodeType===1){var c=getComputedStyle(el).backgroundColor||'',v=null,m;
      if((m=c.match(/rgba?\(([^)]+)\)/)))v=m[1].split(',').map(parseFloat);
      else if((m=c.match(/color\(srgb ([^)]+)\)/))){var t=m[1].replace('/',' ').split(/\s+/).filter(Boolean).map(parseFloat);v=[t[0]*255,t[1]*255,t[2]*255,t.length>3?t[3]:1];}
      if(v&&(v.length<4||v[3]>0.6))return 'rgb('+Math.round(v[0])+','+Math.round(v[1])+','+Math.round(v[2])+')';
      el=el.parentElement;}
    return null;
  }
  function poser(){
    if(!document.body||document.getElementById('eps-bord'))return;
    var b=document.createElement('div');b.id='eps-bord';b.setAttribute('aria-hidden','true');
    b.style.cssText='position:fixed;top:0;left:0;right:0;height:calc(env(safe-area-inset-top, 0px) + 5px);z-index:2147481000;background:#fff';
    document.body.appendChild(b);
    var st=document.createElement('style');st.textContent='@media print{#eps-bord{display:none}}';document.head.appendChild(st);
    function teinter(){
      b.style.visibility='hidden';
      var el=document.elementFromPoint(Math.round(innerWidth/2),Math.max(8,(b.offsetHeight||5)+3));
      b.style.visibility='';
      var c=couleur(el)||couleur(document.body)||couleur(document.documentElement)||'#ffffff';
      if(b.style.background!==c)b.style.background=c;
    }
    teinter();setInterval(teinter,1500);addEventListener('scroll',teinter,{passive:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',poser);else poser();
})();

/* Lien « Confidentialité » en bas de chaque appli (20/11/2026).
   Ajouté à la fin de la page ; décalé au-dessus d'une barre fixée en bas de l'écran.
   Une appli peut s'en passer avec data-confidentialite="non" sur la balise de ce script. */
(function(){
  var sc=document.currentScript;
  if(sc&&sc.getAttribute('data-confidentialite')==='non')return;
  var URL_CONF='https://yannickdartois-hue.github.io/mon-EPS/confidentialite.html';
  function poser(){
    if(document.getElementById('eps-conf')||!document.body)return;
    var st=document.createElement('style');st.id='eps-conf-style';
    st.textContent='#eps-conf{text-align:center;padding:18px 12px 22px;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;clear:both}'+
      '#eps-auteur{color:#5b6470;display:inline-block;padding:2px 6px 0}'+
      '#eps-conf a{color:#5b6470;text-decoration:underline;text-underline-offset:2px;display:inline-block;padding:8px 6px}'+
      '@media print{#eps-conf{display:none}}';
    document.head.appendChild(st);
    var d=document.createElement('div');d.id='eps-conf';
    d.innerHTML='<span id="eps-auteur">© Yannick Dartois · Tous droits réservés</span><br>'+'<a href="'+URL_CONF+'" target="_blank" rel="noopener">Confidentialité</a>'+
      ('serviceWorker' in navigator?' · <a href="#" id="eps-forcer" role="button">🔄 Forcer la mise à jour</a>':'');
    var f=d.querySelector('#eps-forcer');if(f)f.addEventListener('click',function(ev){ev.preventDefault();if(window.EPSMaj)window.EPSMaj.forcer()});
    document.body.appendChild(d);
    d.style.display='none';   /* invisible tant qu'on n'a pas choisi sa place */
    addEventListener('resize',caler);setTimeout(function(){d.style.display='';placer()},1200);
  }
  /* appli « plein écran » (la page ne défile pas, une zone intérieure défile) : le lien va au bout de cette zone,
     et revient s'il est effacé quand l'appli redessine son écran */
  var zone=null;
  function placer(){
    var d=document.getElementById('eps-conf');if(!d)return;
    var se=document.scrollingElement||document.documentElement,lim=innerHeight+4;
    /* on mesure la page SANS le lien : il ne doit jamais rendre défilante une page qui ne l'était pas */
    d.style.display='none';var defile=se.scrollHeight>lim;d.style.display='';
    if(defile){caler();return;}
    if(se.scrollHeight<=lim)return;          /* le lien tient sous le contenu sans faire défiler */
    /* écran « plein écran » : le lien va au bout de la zone intérieure qui défile (le corps de page compris) */
    var best=null,aire=0;
    [document.body].concat([].slice.call(document.body.querySelectorAll('*'))).forEach(function(e){
      if(e===d||d.contains(e))return;
      if(e!==document.body&&e.offsetParent===null&&getComputedStyle(e).position!=='fixed')return;
      var c=getComputedStyle(e);if(!/(auto|scroll)/.test(c.overflowY))return;
      var r=e.getBoundingClientRect();var a=r.width*r.height;if(r.width>innerWidth*0.6&&r.height>innerHeight*0.4&&a>aire){aire=a;best=e;}
    });
    if(!best||best===document.body&&getComputedStyle(document.body).overflowY==='visible'){document.body.appendChild(d);d.style.paddingTop='8px';caler();return;}   /* pas de place : le lien (et la mention ©) restent en bas de page, quitte à défiler un peu (12/12/2026) */
    zone=best;if(zone!==document.body)zone.appendChild(d);d.style.paddingBottom='22px';
    new MutationObserver(function(){if(!zone.contains(d))zone.appendChild(d);else if(zone.lastElementChild!==d)zone.appendChild(d);}).observe(zone,{childList:true});
  }
  /* si une barre est fixée en bas (navigation, boutons), on laisse sa hauteur sous le lien */
  function caler(){
    var d=document.getElementById('eps-conf');if(!d)return;var h=0;
    [].forEach.call(document.body.querySelectorAll('nav,footer,header,div,section'),function(e){
      if(e===d||e.contains(d))return;var c=getComputedStyle(e);if(c.position!=='fixed'&&c.position!=='sticky')return;
      var r=e.getBoundingClientRect();if(r.height>0&&r.height<innerHeight/2&&Math.abs(r.bottom-innerHeight)<4&&c.position==='fixed')h=Math.max(h,r.height);
    });
    d.style.paddingBottom=(22+h)+'px';
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',poser);else poser();
})();

(function(){
  'use strict';
  if(!('serviceWorker' in navigator)||window.__epsMaj)return;
  window.__epsMaj=true;
  var sc=document.currentScript,sansBandeau=!!(sc&&sc.getAttribute('data-bandeau')==='non');
  var avait=!!navigator.serviceWorker.controller,affiche=false;
  function bandeau(){
    if(affiche||!document.body)return;affiche=true;
    if(!document.getElementById('eps-maj-style')){
      var s=document.createElement('style');s.id='eps-maj-style';
      s.textContent='.eps-maj{position:fixed;left:12px;right:12px;bottom:max(84px,calc(env(safe-area-inset-bottom) + 84px));z-index:2147483000;display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:#fff3c4;border:2px solid #c99a00;color:#5c4300;font:700 17px/1.3 "Atkinson","Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.2)}'+
        '.eps-maj button{min-height:48px;padding:0 18px;border-radius:12px;border:0;background:#1c2128;color:#fff;font:inherit;cursor:pointer}'+
        '.eps-maj .eps-maj-x{background:transparent;color:#5c4300;padding:0 10px;min-height:44px}'+
        '@media print{.eps-maj{display:none}}';
      document.head.appendChild(s);
    }
    var d=document.createElement('div');d.className='eps-maj';d.setAttribute('role','status');
    d.innerHTML='<span>🔄 Nouvelle version de l’appli disponible.</span><span><button type="button" class="eps-maj-x" aria-label="Plus tard">Plus tard</button><button type="button" class="eps-maj-ok">Mettre à jour</button></span>';
    d.querySelector('.eps-maj-x').onclick=function(){d.remove();affiche=false};
    d.querySelector('.eps-maj-ok').onclick=function(){
      try{window.dispatchEvent(new Event('eps-avant-maj'))}catch(e){}
      setTimeout(function(){location.reload()},400);
    };
    document.body.appendChild(d);
  }
  if(!sansBandeau)navigator.serviceWorker.addEventListener('controllerchange',function(){if(avait)bandeau();avait=true});
  navigator.serviceWorker.ready.then(function(reg){
    function verifier(){if(navigator.onLine!==false)reg.update().catch(function(){})}
    verifier();
    document.addEventListener('visibilitychange',function(){if(!document.hidden)verifier()});
    setInterval(verifier,30*60*1000);
  }).catch(function(){});
})();

/* ---------------------------------------------------------------------
   Forcer la mise à jour (12/12/2026) — lien « 🔄 Forcer la mise à jour » en bas de page.
   Cas réglé : un élève (Musculation, 11/12/2026) ne récupérait pas la nouvelle version :
   appli de l'écran d'accueil sans « rafraîchir », Wi-Fi lent (on retombe sur la copie gardée).
   Ce que fait le bouton, dans l'ordre :
     1. vérifie que le serveur répond (sinon : rien n'est touché, l'appli reste utilisable hors ligne) ;
     2. prévient l'appli (évènement « eps-avant-maj ») pour qu'elle enregistre ce qui est en cours ;
     3. retélécharge la page et ses fichiers en ignorant les copies gardées ;
     4. efface la copie hors ligne de CETTE appli seulement (caches « nomappli-vX.Y ») et son service worker ;
     5. recharge la page. Les carnets et réglages (stockage local) ne sont JAMAIS effacés.
   Utilisable aussi depuis une appli : EPSMaj.forcer().
   --------------------------------------------------------------------- */
(function(){
  'use strict';
  if(window.EPSMaj&&window.EPSMaj.forcer)return;
  var enCours=false;
  function message(txt,ok){
    if(!document.body)return;
    var e=document.getElementById('eps-maj-msg');
    if(!e){e=document.createElement('div');e.id='eps-maj-msg';e.setAttribute('role','status');document.body.appendChild(e);}
    e.style.cssText='position:fixed;left:12px;right:12px;bottom:max(24px,calc(env(safe-area-inset-bottom) + 24px));z-index:2147483001;padding:12px 14px;border-radius:14px;font:700 16px/1.35 "Atkinson","Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.2);text-align:center;'+
      (ok?'background:#dcfce7;border:2px solid #15803d;color:#14532d':'background:#fff3c4;border:2px solid #c99a00;color:#5c4300');
    e.textContent=txt;clearTimeout(e._t);e._t=setTimeout(function(){e.remove()},6000);
  }
  function forcer(){
    if(enCours)return;
    if(!confirm('Forcer la mise à jour de l’appli ?\n\nTes carnets et tes saisies restent sur l’appareil.\nIl faut du réseau (Wi-Fi ou 4G).'))return;
    enCours=true;message('🔄 Mise à jour en cours…');
    var dossier=location.pathname.replace(/[^\/]*$/,'');
    /* sw.js de l'appli : celui qui pilote la page, sinon dans le dossier, sinon un dossier au-dessus (pages « prof/ ») */
    var sc=navigator.serviceWorker&&navigator.serviceWorker.controller&&navigator.serviceWorker.controller.scriptURL;
    function lireSW(u){return fetch(u.split('?')[0]+'?maj='+Date.now(),{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('serveur');return r.text()})}
    (sc?lireSW(sc):Promise.reject()).catch(function(){return lireSW(dossier+'sw.js')}).catch(function(){return lireSW(dossier+'../sw.js')}).then(function(t){
      try{window.dispatchEvent(new Event('eps-avant-maj'))}catch(e){}
      /* nom du cache de l'appli, ex. « musculation-eleves-v2.19 » → on efface les « musculation-eleves-v… » */
      var m=t.match(/['"]([A-Za-z0-9_.\-]*?)v\d+(?:\.\d+)?['"]/),prefixe=m?m[1]:null;
      var fichiers=[location.href.split('#')[0],dossier,dossier+'index.html'];
      [].forEach.call(document.querySelectorAll('script[src],link[rel=stylesheet][href],link[rel=manifest][href]'),function(x){
        var u=x.src||x.href;if(u&&u.indexOf(location.origin)===0)fichiers.push(u);
      });
      var recharger=Promise.all(fichiers.map(function(u){return fetch(u,{cache:'reload'}).catch(function(){})}));
      var vider=(window.caches&&prefixe)?caches.keys().then(function(ks){
        return Promise.all(ks.filter(function(k){return k.indexOf(prefixe)===0&&/^v\d/.test(k.slice(prefixe.length))}).map(function(k){return caches.delete(k)}));
      }):Promise.resolve();
      var desinscrire=navigator.serviceWorker?navigator.serviceWorker.getRegistration().then(function(reg){return reg&&reg.unregister()}):Promise.resolve();
      return Promise.all([recharger,vider,desinscrire]);
    }).then(function(){
      try{sessionStorage.setItem('eps-maj-forcee','1')}catch(e){}
      var u=location.pathname+location.search.replace(/([?&])maj=\d+&?/,'$1').replace(/[?&]$/,'');
      u+=(u.indexOf('?')<0?'?':'&')+'maj='+Date.now()+location.hash;
      location.replace(u);
    }).catch(function(){
      enCours=false;
      message('⚠️ Pas de réseau : mise à jour impossible pour l’instant. L’appli reste utilisable comme avant.');
    });
  }
  /* après le rechargement : message de confirmation et adresse remise au propre */
  function apres(){
    var fait=false;try{fait=sessionStorage.getItem('eps-maj-forcee')==='1';sessionStorage.removeItem('eps-maj-forcee')}catch(e){}
    if(/[?&]maj=\d+/.test(location.search)){
      var q=location.search.replace(/([?&])maj=\d+&?/,'$1').replace(/[?&]$/,'');
      try{history.replaceState(null,'',location.pathname+q+location.hash)}catch(e){}
    }
    if(fait)setTimeout(function(){message('✓ Appli mise à jour.',true)},600);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apres);else apres();
  window.EPSMaj=window.EPSMaj||{};window.EPSMaj.forcer=forcer;
})();

/* ---------------------------------------------------------------------
   Numéro de version, lisible, en haut à droite, 8 px sous le bord (21/11/2026 : collé au bord, Safari sur iPad
   le prenait pour la barre du haut et brouillait toute la bande supérieure) (ex. « v1.2 ») : 13 px sur une pastille claire (13/11/2026 : l'ancien 10 px gris était illisible).
   Version réellement installée = nom du cache de l'appli (marche hors
   ligne) ; à défaut, version lue dans sw.js. Masqué à l'impression,
   ne gêne aucun bouton (aucun clic).
   --------------------------------------------------------------------- */
(function(){
  'use strict';
  if(window.__epsVersion)return;window.__epsVersion=true;
  var cle='eps-version:'+location.pathname.replace(/[^\/]*$/,'');
  function montrer(v){
    if(!v)return;
    if(!document.body){setTimeout(function(){montrer(v)},200);return}
    var e=document.getElementById('eps-version');
    if(!e){
      e=document.createElement('div');e.id='eps-version';e.setAttribute('aria-hidden','true');
      e.style.cssText='position:fixed;top:calc(env(safe-area-inset-top, 0px) + 8px);right:6px;z-index:2147482000;font:700 13px/1.2 system-ui,Arial,sans-serif;color:#1f2937;background:#fff;border:1px solid rgba(31,41,55,.25);border-radius:7px;padding:1px 6px;pointer-events:none';
      var st=document.createElement('style');st.textContent='@media print{#eps-version{display:none}}';document.head.appendChild(st);
      document.body.appendChild(e);
    }
    e.textContent=v;
    ranger();
  }
  /* 07/12/2026 : même règle dans toutes les applis — la version s'écrit en petit dans le coin bas-droit
     de la barre du haut (comme en demi-fond) ; pastille flottante seulement si l'appli n'a pas de barre. */
  var SEL=['header.barre','body > header','header.app-header','header.top','#app > header','main > header'];
  function barre(){
    for(var i=0;i<SEL.length;i++){var h=document.querySelector(SEL[i]);if(h&&h.offsetParent!==null&&h.getBoundingClientRect().top<160)return h}
    var hs=document.querySelectorAll('header');for(var j=0;j<hs.length;j++){var r=hs[j].getBoundingClientRect();if(r.height>20&&r.top<160&&hs[j].offsetParent!==null)return hs[j]}
    return null;
  }
  var enCours=false;
  function ranger(){
    var v=document.getElementById('eps-version');if(!v)return;
    var h=barre();if(!h){if(v.classList.contains('dans-barre')){v.classList.remove('dans-barre');document.body.appendChild(v)}return}
    if(v.parentNode!==h){if(getComputedStyle(h).position==='static')h.style.position='relative';h.appendChild(v)}
    v.classList.add('dans-barre');
    /* au-dessus du filet de couleur qui borde souvent le bas de la barre (badminton, cross training…) */
    var hb=h.getBoundingClientRect().bottom,bord=parseFloat(getComputedStyle(h).borderBottomWidth)||0;
    for(var i=0;i<h.children.length;i++){var c=h.children[i];if(c===v)continue;var cr=c.getBoundingClientRect();if(Math.abs(cr.bottom-hb)<=3)bord=Math.max(bord,parseFloat(getComputedStyle(c).borderBottomWidth)||0)}
    v.style.setProperty('bottom',(Math.round(bord)+7)+'px','important');   /* 10/12/2026 : rehaussé, ne touche plus le filet */
    /* 10/12/2026 : s'il y a un bouton tout à droite de la barre (« ? »), la version se met à sa gauche, centrée en hauteur : elle ne touche ni le filet ni le bouton */
    v.style.removeProperty('right');var hr=h.getBoundingClientRect(),bt=null;
    h.querySelectorAll('button,a').forEach(function(x){if(x===v||v.contains(x))return;var r=x.getBoundingClientRect();if(r.width&&r.height&&hr.right-r.right<40&&(!bt||r.right>bt.getBoundingClientRect().right))bt=x});
    if(bt){var r=bt.getBoundingClientRect(),vr=v.getBoundingClientRect();v.style.setProperty('right',Math.round(hr.right-r.left+6)+'px','important');v.style.setProperty('bottom',Math.max(Math.round(bord)+4,Math.round(hr.bottom-r.bottom+(r.height-vr.height)/2))+'px','important');
      /* place prise par autre chose (titre, bouton « Préparer »…) : la version se pose à cheval sur le bas du bouton, comme une pastille */
      var a=v.getBoundingClientRect(),gene=false;h.querySelectorAll('*').forEach(function(x){if(gene||x===v||v.contains(x)||x===bt||bt.contains(x)||x.contains(v)||x.children.length&&x.querySelector('*:not(br)'))return;var q=x.getBoundingClientRect();if(q.width&&q.height&&q.left<a.right&&q.right>a.left&&q.top<a.bottom&&q.bottom>a.top)gene=true});
      if(gene){v.style.setProperty('right',Math.max(2,Math.round(hr.right-r.right+(r.width-a.width)/2))+'px','important');v.style.setProperty('bottom',Math.max(Math.round(bord)+3,Math.round(hr.bottom-r.bottom-a.height/2))+'px','important')}}
  }
  if(!document.getElementById('eps-version-css')){
    var cs=document.createElement('style');cs.id='eps-version-css';
    cs.textContent='#eps-version.dans-barre{position:absolute!important;top:auto!important;right:6px!important;bottom:9px!important;left:auto!important;z-index:1!important;background:rgba(255,255,255,.9)!important;border:1px solid rgba(0,0,0,.12)!important;border-radius:999px!important;padding:2px 7px!important;font:700 13px/1.1 system-ui,Arial,sans-serif!important;color:#334155!important;opacity:1}';
    (document.head||document.documentElement).appendChild(cs);
  }
  function surveiller(){if(!document.body){setTimeout(surveiller,200);return}
    new MutationObserver(function(){if(enCours)return;enCours=true;requestAnimationFrame(function(){enCours=false;ranger()})}).observe(document.body,{childList:true,subtree:true})}
  surveiller();
  function lire(k){try{return localStorage.getItem(k)}catch(e){return null}}
  function ecrire(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function depuisCache(prefixe){
    if(!prefixe||!window.caches)return Promise.resolve(null);
    return caches.keys().then(function(ks){
      var best=null;
      // « v1.10 » est plus récent que « v1.9 » : on compare majeur puis mineur
      ks.forEach(function(k){if(k.indexOf(prefixe)===0){var m=k.slice(prefixe.length).match(/^v?(\d+)(?:\.(\d+))?$/);if(!m)return;var n=[+m[1],m[2]==null?-1:+m[2],m[1]+(m[2]!=null?'.'+m[2]:'')];
        if(best===null||n[0]>best[0]||(n[0]===best[0]&&n[1]>best[1]))best=n}});
      return best===null?null:'v'+best[2];
    }).catch(function(){return null});
  }
  var memo=lire(cle);if(memo)montrer(memo.split('|')[1]);
  depuisCache(memo&&memo.split('|')[0]).then(function(v){if(v)montrer(v)});
  fetch('sw.js',{cache:'no-store'}).then(function(r){return r.ok?r.text():null}).then(function(t){
    var m=t&&t.match(/['"]([A-Za-z0-9_.\-]*?)(v\d+(?:\.\d+)?)['"]/);if(!m)return;
    depuisCache(m[1]).then(function(v){v=v||m[2];ecrire(cle,m[1]+'|'+v);montrer(v)});
  }).catch(function(){});
})();

/* ---------------------------------------------------------------------
   Installer l'appli (12/12/2026, revu le 13/12/2026) — toutes les applis EPS.
   Une appli ouverte dans le navigateur, sans être installée sur l'écran d'accueil, peut voir ses
   données effacées par le téléphone ou la tablette (Safari : après quelques jours sans visite).
   - Demande au navigateur de garder les données de l'appli (navigator.storage.persist), sans rien afficher.
   - Sur téléphone ou tablette, si l'appli n'est pas installée : fenêtre « 📲 Installer l'appli » au centre,
     À L'OUVERTURE SEULEMENT (jamais en cours d'activité : un bandeau posé sur l'écran cachait des boutons,
     ex. « Léa court » en demi-fond). Android (Chrome) : bouton « Installer » direct quand le navigateur le
     permet ; sinon « Comment ? » donne la marche à suivre (iPhone / iPad : Partager ⬆ puis « Sur l'écran d'accueil »).
     « Plus tard » : elle revient le lendemain. Une fois par ouverture au plus.
   - Rien en démo, ni dans une page intégrée (iframe), ni sur ordinateur, ni dans un navigateur piloté par un
     programme (tests automatiques : personne pour répondre), ni si l'appli est déjà installée.
   Une appli peut s'en passer avec data-installer="non" sur la balise de ce script.
   Utilisable depuis une appli : EPSMaj.installee() → true / false.
   --------------------------------------------------------------------- */
(function(){
  'use strict';
  if(window.__epsInstaller)return;window.__epsInstaller=true;
  var sc=document.currentScript,sans=!!(sc&&sc.getAttribute('data-installer')==='non');
  function installee(){try{return matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true}catch(e){return false}}
  window.EPSMaj=window.EPSMaj||{};window.EPSMaj.installee=installee;
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(function(){})}catch(e){}
  if(sans||navigator.webdriver)return;
  var ua=navigator.userAgent||'',ios=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  var tactile=ios||/Android/i.test(ua)||(navigator.maxTouchPoints>0&&matchMedia&&matchMedia('(pointer: coarse)').matches);
  var invite=null;
  addEventListener('beforeinstallprompt',function(ev){ev.preventDefault();invite=ev;var b=document.querySelector('.eps-inst-go');if(b){b.style.display='';var h=document.querySelector('.eps-inst-how');if(h)h.style.display='none'}});
  addEventListener('appinstalled',function(){var f=document.getElementById('eps-inst-fond');if(f)f.remove()});
  var CLE='eps-installer-plus-tard:'+location.pathname.replace(/[^\/]*$/,'');
  function jour(){var d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()}
  function demo(){return window.DEMO===true||!!document.querySelector('.demo-bandeau,#eps-demo,.eps-demo')||/[?&]demo\b/.test(location.search)}
  function montrer(){
    if(!tactile||installee()||demo()||!document.body||document.getElementById('eps-inst-fond'))return;
    try{if(window.top!==window.self)return}catch(e){return}
    try{if(localStorage.getItem(CLE)===jour()||sessionStorage.getItem(CLE))return;sessionStorage.setItem(CLE,'1')}catch(e){}
    if(!document.getElementById('eps-inst-style')){
      var s=document.createElement('style');s.id='eps-inst-style';
      s.textContent='#eps-inst-fond{position:fixed;inset:0;z-index:2147482500;background:rgba(28,33,40,.55);display:flex;align-items:center;justify-content:center;padding:16px}'+
        '#eps-inst{width:100%;max-width:440px;padding:18px;border-radius:16px;background:#fff;border:2px solid #1d4ed8;color:#1c2128;font:18px/1.4 "Atkinson","Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}'+
        '#eps-inst .eps-inst-t{font:700 21px/1.3 "Archivo","Segoe UI",Roboto,Arial,sans-serif;margin-bottom:6px}#eps-inst b{font-weight:700}'+
        '#eps-inst .eps-inst-r{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px}'+
        '#eps-inst button{min-height:56px;padding:0 18px;border-radius:12px;border:0;font:inherit;font-weight:700;cursor:pointer}'+
        '#eps-inst .eps-inst-go,#eps-inst .eps-inst-how{background:#1d4ed8;color:#fff}#eps-inst .eps-inst-x{background:#eef1f5;color:#1c2128}'+
        '#eps-inst .eps-inst-aide{margin-top:10px;font-size:17px;padding:10px 12px;background:#f3f5f8;border-radius:12px}'+
        '@media print{#eps-inst-fond{display:none}}';
      document.head.appendChild(s);
    }
    var etapes=ios?'Bouton <b>Partager</b> ⬆ de Safari (en bas ou en haut), puis <b>« Sur l’écran d’accueil »</b>.'
                  :'Menu <b>⋮</b> du navigateur, puis <b>« Installer l’appli »</b> ou <b>« Ajouter à l’écran d’accueil »</b>.';
    var f=document.createElement('div');f.id='eps-inst-fond';
    f.innerHTML='<div id="eps-inst" role="dialog" aria-modal="true" aria-labelledby="eps-inst-t">'+
      '<div class="eps-inst-t" id="eps-inst-t">📲 Installer l’appli</div>'+
      '<div>Sur l’écran d’accueil, elle marche sans réseau et <b>garde les données</b> sur l’appareil.</div>'+
      '<div class="eps-inst-aide" hidden>'+etapes+'<br>Ensuite, toujours ouvrir l’appli depuis son icône.</div>'+
      '<div class="eps-inst-r"><button type="button" class="eps-inst-x">Plus tard</button>'+
      '<button type="button" class="eps-inst-how">Comment ?</button><button type="button" class="eps-inst-go" style="display:none">Installer</button></div></div>';
    var go=f.querySelector('.eps-inst-go'),how=f.querySelector('.eps-inst-how');
    function fermer(){f.remove()}
    if(invite){go.style.display='';how.style.display='none'}
    go.onclick=function(){if(!invite){how.click();return}invite.prompt();(invite.userChoice||Promise.resolve()).then(function(r){if(r&&r.outcome==='accepted')fermer()});invite=null;go.style.display='none';how.style.display=''};
    how.onclick=function(){f.querySelector('.eps-inst-aide').hidden=false;how.style.display='none';var x=f.querySelector('.eps-inst-x');x.textContent='Fermer'};
    f.querySelector('.eps-inst-x').onclick=function(){try{localStorage.setItem(CLE,jour())}catch(e){}fermer()};
    document.body.appendChild(f);
    f.querySelector(invite?'.eps-inst-go':'.eps-inst-how').focus();
  }
  /* à l'ouverture seulement : peu après le chargement, jamais plus tard dans la séance.
     Si une autre fenêtre est ouverte (rappel « téléphone portable », choix du groupe…), on attend qu'elle soit fermée
     (2 s au plus après sa fermeture, 30 s d'attente en tout) : jamais deux fenêtres l'une sur l'autre. */
  function autreFenetre(){var l=document.querySelectorAll('[aria-modal="true"],[role="dialog"],dialog[open]');
    for(var i=0;i<l.length;i++){var e=l[i];if(e.id==='eps-inst')continue;var r=e.getBoundingClientRect();if(r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden')return true}return false}
  var essais=0;
  function attendre(){if(autreFenetre()){if(++essais<60)setTimeout(attendre,500);return}setTimeout(function(){if(!autreFenetre())montrer();else if(++essais<60)setTimeout(attendre,500)},essais?800:0)}
  function lancer(){setTimeout(attendre,1200)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',lancer);else lancer();
})();
