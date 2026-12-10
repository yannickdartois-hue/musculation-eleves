/* =====================================================================
   eps-lecteur.js — lecture des QR codes par la caméra, commune à toutes les applis EPS
   Source : mon-eps/atelier/applis-eleves/eps-lecteur.js (recopié par synchroniser.py
   dans chaque appli élève ET chaque outil prof, ajouté au sw.js).

   11/12/2026 : un élève n'arrivait pas à lire le QR du jour (QR dense, écran qui brille).
   - Décodeur intégré du téléphone (BarcodeDetector : Android / Chrome) quand il existe,
     bien plus fort que jsQR ; sinon jsQR.
   - Caméra demandée en haute définition (1920 × 1080 si possible), mise au point continue.
   - jsQR tourne à tour de rôle sur : l'image entière (≤ 1280 px), le centre de l'image
     à pleine définition, l'image en négatif (QR clair sur fond sombre).
   - Messages clairs quand la caméra est refusée, occupée ou absente,
     ou quand la page est ouverte dans le navigateur d'une autre appli (Snapchat, Instagram…).
   API : EPSLecteur.camera() → Promise<MediaStream>
         EPSLecteur.lire(video) → Promise<texte | null>
         EPSLecteur.erreur(e) → message à afficher
         EPSLecteur.conseils(el, opts) → affiche des conseils puis le secours si le QR ne passe pas ;
                                         renvoie une fonction pour arrêter (à appeler dès qu'un QR est lu)
   ===================================================================== */
(function(){
  'use strict';
  if(window.EPSLecteur)return;
  var BD=null,BD_TESTE=false;
  async function detecteur(){
    if(BD_TESTE)return BD;BD_TESTE=true;
    try{if('BarcodeDetector' in window){var f=await window.BarcodeDetector.getSupportedFormats();if(f&&f.indexOf('qr_code')>=0)BD=new window.BarcodeDetector({formats:['qr_code']})}}catch(e){BD=null}
    return BD;
  }
  /* navigateur intégré à une autre appli : la caméra y est souvent interdite */
  function navIntegre(){var u=navigator.userAgent||'';return /Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly|Line\/|Twitter|Pronote|; wv\)/i.test(u)}
  function camera(){
    var md=navigator.mediaDevices;
    if(!md||!md.getUserMedia){var e=new Error('absente');e.name='Absente';return Promise.reject(e)}
    return md.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})
      .catch(function(e){if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))throw e;return md.getUserMedia({video:{facingMode:'environment'},audio:false})})
      .catch(function(e){if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))throw e;return md.getUserMedia({video:true,audio:false})})
      .then(function(s){
        try{var t=s.getVideoTracks()[0],c=t&&t.getCapabilities&&t.getCapabilities();
          if(c&&c.focusMode&&c.focusMode.indexOf('continuous')>=0)t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(function(){})}catch(e){}
        return s});
  }
  function erreur(e){
    var n=e&&e.name||'';
    if(navIntegre())return 'La caméra est bloquée dans le navigateur de cette appli. Ouvre le lien dans Chrome (Android) ou Safari (iPhone), puis réessaie.';
    if(n==='NotAllowedError'||n==='SecurityError')return /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? 'La caméra est refusée. Réglages › Safari › Caméra › « Autoriser », puis recharge la page.'
      : 'La caméra est refusée. Touche le cadenas (ou ⓘ) à gauche de l’adresse › Autorisations › Caméra › Autoriser, puis recharge la page.';
    if(n==='NotReadableError'||n==='TrackStartError')return 'La caméra est occupée par une autre appli. Ferme-la (appareil photo, Snapchat…) puis réessaie.';
    if(n==='NotFoundError'||n==='Absente'||n==='OverconstrainedError')return 'Pas de caméra utilisable sur cet appareil.';
    return 'La caméra ne démarre pas. Ferme cette fenêtre et réessaie.';
  }
  var cv=null,ctx=null,tour=0;
  function jsqr(x,y,w,h,L,inv){
    var k=Math.min(1,L/Math.max(w,h));cv.width=Math.max(1,Math.round(w*k));cv.height=Math.max(1,Math.round(h*k));
    ctx.drawImage(LV,x,y,w,h,0,0,cv.width,cv.height);
    var img=ctx.getImageData(0,0,cv.width,cv.height),r=window.jsQR(img.data,cv.width,cv.height,{inversionAttempts:inv?'onlyInvert':'dontInvert'});
    return r&&r.data?r.data:null;
  }
  var LV=null;
  async function lire(video){
    if(!video||video.readyState<2||!video.videoWidth)return null;
    var d=await detecteur();
    if(d){try{var r=await d.detect(video);if(r&&r.length&&r[0].rawValue)return r[0].rawValue}catch(e){}}
    if(!window.jsQR)return null;
    if(!cv){cv=document.createElement('canvas');ctx=cv.getContext('2d',{willReadFrequently:true})}
    LV=video;var w=video.videoWidth,h=video.videoHeight,m=tour++%4;
    try{
      if(m===1||m===3){var c=Math.round(Math.min(w,h)*.7);return jsqr(Math.round((w-c)/2),Math.round((h-c)/2),c,c,1100,false)}
      return jsqr(0,0,w,h,m===2?800:1280,m===2);
    }catch(e){return null}
  }
  /* Conseils dans la fenêtre du lecteur, quand rien n'est lu :
     après 6 s → « approche / recule, incline… » ; après 10 s → bouton de secours (opts.secours = fonction)  */
  function conseils(el,opts){
    opts=opts||{};if(!el)return function(){};
    var t1=setTimeout(function(){if(!el.isConnected)return;var p=document.createElement('p');p.className='eps-lect-cons';
        p.style.cssText='margin:6px 0;padding:8px 10px;border-radius:10px;background:#fef9c3;color:#713f12;font-size:15px;line-height:1.35';
        p.innerHTML='💡 Recule un peu pour que tout le QR tienne dans le cadre, tiens le téléphone immobile, incline-le pour enlever le reflet.';
        el.appendChild(p)},6000),
      t2=opts.secours?setTimeout(function(){if(!el.isConnected)return;var b=document.createElement('button');b.type='button';b.className='eps-lect-sec';
        b.style.cssText='width:100%;min-height:48px;margin-top:6px;border-radius:12px;border:2px solid #be123c;background:#fff;color:#be123c;font:700 16px inherit;cursor:pointer';
        b.textContent='Le QR ne passe pas ? Code du professeur';b.onclick=function(){arret();opts.secours()};el.appendChild(b)},10000):0;
    function arret(){clearTimeout(t1);clearTimeout(t2)}
    return arret;
  }
  window.EPSLecteur={camera:camera,lire:lire,erreur:erreur,conseils:conseils,navIntegre:navIntegre};
})();
