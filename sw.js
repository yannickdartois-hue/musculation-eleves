/* Hors ligne : l'appli est gardée sur le téléphone après la 1re ouverture.
   À chaque mise en ligne : augmenter VERSION (musculation-eleves-vN). */
const VERSION='musculation-eleves-v4.02';
// Toutes les applis partagent le même stockage (même adresse github.io) : on n'efface QUE les anciennes versions de CETTE appli.
const MEDIA='musculation-eleves-media-v1';   // vidéos : cache à part, gardé d'une version à l'autre
const MES_CACHES=/^musculation-eleves-v\d+(?:\.\d+)?$/;
const sous3s=p=>{p.catch(()=>{});return Promise.race([p,new Promise((_,non)=>setTimeout(()=>non(new Error('réseau lent')),3000))])};
const FICHIERS=['./','index.html','manifest.webmanifest','icon-32.png','icon-180.png','icon-192.png','icon-512.png','app.js','exo.js','exo.css','fiche-echauffement-musculation.pdf','eps-seances.js','minuteur.js','eps-sifflet.js','muscu-donnees.js','aide.js','eps-aide.js','eps-maj.js','eps-demo.js','eps-rappel.js','eps-pouls.js','qrcode.js','jsqr.js','eps-code.js','eps-pin.js','eps-lecteur.js','eps-cours.js','eps-charte-v1.css',
  'img/avatars/stop.webp',
  ...['img/ateliers/crunch.jpg','img/ateliers/curlb.jpg','img/ateliers/curlh.jpg','img/ateliers/dc.jpg','img/ateliers/dch.jpg','img/ateliers/dips.jpg','img/ateliers/dm.jpg','img/ateliers/extri.jpg','img/ateliers/fentes.jpg','img/ateliers/gainage.jpg','img/ateliers/gainlat.jpg','img/ateliers/hip.jpg','img/ateliers/hip.svg','img/ateliers/oiseau.jpg','img/ateliers/pompes.jpg','img/ateliers/pullover.jpg','img/ateliers/rowb.jpg','img/ateliers/rowh.jpg','img/ateliers/sbox.jpg','img/ateliers/sdtj.jpg','img/ateliers/sjump.jpg','img/ateliers/squat.jpg','img/ateliers/squath.jpg','img/ateliers/ssb.jpg','img/ateliers/tirage.jpg','img/echauf/act_fente.jpg','img/echauf/act_gm.jpg','img/echauf/act_pont.jpg','img/echauf/act_scap.jpg','img/echauf/act_squat.jpg','img/echauf/act_y.jpg','img/echauf/birddog.jpg','img/echauf/burpee.jpg','img/echauf/chasses.jpg','img/echauf/chenille.jpg','img/echauf/corde.jpg','img/echauf/crabe.jpg','img/echauf/crunch_inv.jpg','img/echauf/deadbug.jpg','img/echauf/fente_m.jpg','img/echauf/genoux.jpg','img/echauf/jjack.jpg','img/echauf/mclimb.jpg','img/echauf/mob_buste.jpg','img/echauf/mob_cheville.jpg','img/echauf/mob_epaule.jpg','img/echauf/mob_genou.jpg','img/echauf/mob_hanche.jpg','img/echauf/mob_poignet.jpg','img/echauf/ours.jpg','img/echauf/pompes_genoux.jpg','img/echauf/pompes_mur.jpg','img/echauf/pompes_step.jpg','img/echauf/rtwist.jpg','img/echauf/squatjack.jpg','img/echauf/talons.jpg','img/echauf/taps.jpg','img/fiches/curlb.jpg','img/fiches/curlh.jpg','img/fiches/dc.jpg','img/fiches/dch.jpg','img/fiches/dm.jpg','img/fiches/extri.jpg','img/fiches/fentes.jpg','img/fiches/hip.jpg','img/fiches/oiseau.jpg','img/fiches/pullover.jpg','img/fiches/rowb.jpg','img/fiches/rowh.jpg','img/fiches/sbox.jpg','img/fiches/sdtj.jpg','img/fiches/squath.jpg','img/fiches/ssb.jpg','img/fiches/tirage.jpg','img/mobiles/puiss.jpg','img/mobiles/tonif.jpg','img/mobiles/volume.jpg'],
  'polices/archivo.woff2','polices/atkinson-400.woff2','polices/atkinson-700.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FICHIERS.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>MES_CACHES.test(k)&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Vidéos (comme en gym) : gardées entières au premier chargement, puis servies depuis le téléphone, par morceaux si le lecteur le demande.
async function media(req){const c=await caches.open(MEDIA),url=new URL(req.url).pathname;let r=await c.match(url);
  if(!r){r=await fetch(url);if(r.status!==200)return r;await c.put(url,r.clone())}
  if(!/\.mp4$/.test(url))return r;const range=req.headers.get('range');if(!range)return r;
  const buf=await r.arrayBuffer(),m=/bytes=(\d*)-(\d*)/.exec(range),tot=buf.byteLength,d=m&&m[1]?+m[1]:0,f=m&&m[2]?Math.min(+m[2],tot-1):tot-1;
  return new Response(buf.slice(d,f+1),{status:206,headers:{'Content-Type':'video/mp4','Content-Range':`bytes ${d}-${f}/${tot}`,'Content-Length':String(f-d+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  if(/\/media\/[\w-]+\.(mp4|jpg)$/.test(new URL(e.request.url).pathname)){e.respondWith(media(e.request));return}
  const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.status===200){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r});
  e.respondWith(sous3s(net).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||net)));
});
