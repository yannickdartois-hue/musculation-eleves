/* eps-pin.js — saisie du code secret à 4 chiffres des carnets élèves (module commun, 12/12/2026)
   Original : mon-EPS/atelier/applis-eleves/eps-pin.js (recopié par synchroniser.py).

   Rien à appeler : le module repère tout seul les champs <input inputmode="numeric" maxlength="4">
   des fenêtres de code (ouvrir un carnet, créer un code) et :
     - affiche 4 grandes cases centrées (● pour chaque chiffre tapé), la case suivante entourée ;
     - valide tout seul au 4e chiffre (le clavier numérique de l'iPhone n'a pas de touche Entrée) ;
     - masque alors le bouton « Valider / Ouvrir » devenu inutile et centre la fenêtre ;
     - vide les cases si le code est refusé (code faux), pour retaper directement.
   Bouton de validation reconnu : data-act="codeok" (carnets) ou data-act="valCode" (musculation).
   Un champ sans bouton de validation (formulaire de création avec d'autres champs) garde seulement les cases. */
(function () {
  'use strict';
  if (window.EPSPin) return;
  var VALIDE = '[data-act="codeok"],[data-act="valCode"]';
  var css = '.eps-pin{position:relative;display:grid;grid-template-columns:repeat(4,58px);gap:10px;justify-content:center;margin:14px auto 6px;width:max-content}' +
    '.eps-pin span{height:66px;border:2px solid #c8cfd8;border-radius:14px;background:#fff;display:grid;place-items:center;font:800 30px/1 system-ui,sans-serif;color:#1c2128;transition:border-color .1s}' +
    '.eps-pin span.ici{border-color:var(--act,#1d4ed8);box-shadow:0 0 0 3px color-mix(in srgb,var(--act,#1d4ed8) 25%,transparent)}' +
    '.eps-pin span.plein{border-color:#1c2128}' +
    '.eps-pin.non span{border-color:#b91c1c;animation:epsPinNon .3s}' +
    '@keyframes epsPinNon{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}' +
    '.eps-pin input{position:absolute;inset:0;width:100%;height:100%;opacity:.01;font-size:16px;border:0;padding:0;margin:0;color:transparent;caret-color:transparent;background:transparent}' +
    '.eps-pin-dlg{text-align:center}.eps-pin-dlg .rangee,.eps-pin-dlg .row{justify-content:center!important}' +
    '.eps-pin-dlg [data-act="fermer"],.eps-pin-dlg [data-act="closem"],.eps-pin-dlg [data-act="fermerFen"]{min-width:60%}' +
    '.eps-pin-cache{display:none!important}' +
    '@media (prefers-reduced-motion:reduce){.eps-pin.non span{animation:none}}';
  var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);

  function boite(i) {   // la fenêtre qui contient le champ et ses boutons
    var b = i.parentNode;
    while (b && b !== document.body) { if (b.querySelector && b.querySelector('button')) return b; b = b.parentNode; }
    return null;
  }
  function brancher(i) {
    if (i.dataset.epsPin) return; i.dataset.epsPin = '1';
    var w = document.createElement('div'); w.className = 'eps-pin';
    for (var k = 0; k < 4; k++) w.appendChild(document.createElement('span'));
    i.parentNode.insertBefore(w, i); w.appendChild(i);
    i.removeAttribute('style'); i.setAttribute('autocomplete', 'one-time-code');
    var cases = w.querySelectorAll('span'), dlg = boite(w), ok = dlg && dlg.querySelector(VALIDE), envoye = '';
    if (ok) { dlg.classList.add('eps-pin-dlg'); ok.classList.add('eps-pin-cache'); }
    function maj() {
      var v = (i.value || '').replace(/\D/g, '').slice(0, 4);
      if (v !== i.value) i.value = v;
      for (var k = 0; k < 4; k++) { cases[k].textContent = k < v.length ? '●' : ''; cases[k].className = k < v.length ? 'plein' : (k === v.length && document.activeElement === i ? 'ici' : ''); }
      if (v.length < 4) envoye = '';
      return v;
    }
    i.addEventListener('input', function () {
      var v = maj(); w.classList.remove('non');
      if (v.length === 4 && ok && envoye !== v) {
        envoye = v;
        setTimeout(function () {
          if (!document.body.contains(ok)) return;
          ok.click();
          /* code refusé : la fenêtre est toujours là avec le même code → on vide les cases pour retaper */
          setTimeout(function () { if (document.body.contains(i) && i.value === v && envoye === v) { w.classList.add('non'); i.value = ''; envoye = ''; maj(); i.focus(); } }, 700);
        }, 120);
      }
    });
    i.addEventListener('focus', maj); i.addEventListener('blur', maj);
    w.addEventListener('click', function () { i.focus(); });
    /* l'appli peut vider le champ elle-même (« Retape le même code pour confirmer ») : on suit */
    var t = setInterval(function () { if (!document.body.contains(i)) { clearInterval(t); return; } maj(); }, 200);
    maj();
  }
  function scan(r) {
    var l = (r || document).querySelectorAll ? (r || document).querySelectorAll('input[inputmode="numeric"][maxlength="4"]') : [];
    for (var k = 0; k < l.length; k++) brancher(l[k]);
  }
  new MutationObserver(function (ms) { for (var k = 0; k < ms.length; k++) if (ms[k].addedNodes.length) { scan(document); return; } })
    .observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') scan(document); else document.addEventListener('DOMContentLoaded', function () { scan(document); });
  window.EPSPin = { scan: scan };
})();
