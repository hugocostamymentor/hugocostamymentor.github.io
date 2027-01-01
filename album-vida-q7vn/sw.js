var MM_MANIFESTO = "manifest.webmanifest";
var MM_PREFIXO = "mm-album-vida-q7vn-";

/* Manifesto para salvar o acesso junto com o aplicativo na tela inicial. */
self.addEventListener("message", function (e) {
  if (e.data && e.data.tipo === "mm-acesso" && e.ports && e.ports[0]) e.ports[0].postMessage({ mmAcesso: 1 });
});
function manifestoAcesso(m, t) {
  var scope = self.registration.scope;
  var original = new URL(MM_MANIFESTO, scope);
  var start = new URL(m.start_url || scope, original);
  var id = new URL(scope);
  m.id = id.href;
  var u = new URL(start.origin === self.location.origin ? start.href : scope);
  u.search = ""; u.hash = "";
  u.searchParams.set("mm_t", t);
  u.searchParams.set("mm_inicio", "1");
  m.start_url = u.href;
  m.scope = new URL(m.scope || scope, original).href;
  if (Array.isArray(m.icons)) m.icons.forEach(function (i) { i.src = new URL(i.src, original).href; });
  if (Array.isArray(m.shortcuts)) m.shortcuts.forEach(function (i) {
    i.url = new URL(i.url, original).href;
    if (Array.isArray(i.icons)) i.icons.forEach(function (x) { x.src = new URL(x.src, original).href; });
  });
  return m;
}
self.addEventListener("fetch", function (e) {
  var req = e.request, u = new URL(req.url);
  var original = new URL(MM_MANIFESTO, self.registration.scope);
  if (req.method !== "GET" || u.origin !== original.origin || u.pathname !== original.pathname || !u.searchParams.has("mm_manifesto")) return;
  e.stopImmediatePropagation();
  e.respondWith((async function () {
    var t = u.searchParams.get("mm_manifesto") || "";
    var c = await caches.open(V);
    var r = await c.match(original.href);
    if (!r) {
      for (var nome of await caches.keys()) {
        if (nome.indexOf(MM_PREFIXO) === 0) {
          r = await (await caches.open(nome)).match(original.href);
          if (r) break;
        }
      }
    }
    if (!r) r = await fetch(original.href);
    if (!r.ok) return r;
    var m = await r.json();
    if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t) && t.length <= 2000) m = manifestoAcesso(m, t);
    return new Response(JSON.stringify(m), { headers: { "Content-Type": "application/manifest+json; charset=utf-8", "Cache-Control": "no-store" } });
  })());
});
/* Álbum da Vida My Mentor: service worker restrito a esta pasta */
"use strict";
const HEX="q7vn";
const V="mm-album-vida-"+HEX+"-v7";
const FDB="mm-album-vida-"+HEX+"-arquivos";
const ARQ=["./instalar-pelo-app.js","./acesso-clientes.js","./","./index.html","./app.css","./app.js","./manifest.webmanifest","./privacidade.html","./fonts/fraunces.woff","./fonts/manrope400.woff","./fonts/manrope500.woff","./fonts/manrope700.woff","./icons/logo.png","./icons/logo-claro.png","./icons/favicon-32.png","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-192.png","./icons/maskable-512.png","./figurinhas/emo-amor.svg","./figurinhas/emo-animado.svg","./figurinhas/emo-bravo.svg","./figurinhas/emo-calmo.svg","./figurinhas/emo-cansado.svg","./figurinhas/emo-feliz.svg","./figurinhas/emo-grato.svg","./figurinhas/emo-orgulhoso.svg","./figurinhas/emo-pensativo.svg","./figurinhas/emo-rindo.svg","./figurinhas/emo-saudoso.svg","./figurinhas/emo-surpreso.svg","./figurinhas/emo-timido.svg","./figurinhas/emo-triste.svg","./figurinhas/estrelinha-01.webp","./figurinhas/estrelinha-06.webp","./figurinhas/estrelinha-07.webp","./figurinhas/estrelinha-14.webp","./figurinhas/ext-arco-iris.svg","./figurinhas/ext-aviao.svg","./figurinhas/ext-balao.svg","./figurinhas/ext-brilhos.svg","./figurinhas/ext-cafe.svg","./figurinhas/ext-casa.svg","./figurinhas/ext-confete.svg","./figurinhas/ext-coracao-rosa.svg","./figurinhas/ext-coracao.svg","./figurinhas/ext-estrela.svg","./figurinhas/ext-estrelinha.svg","./figurinhas/ext-festa.svg","./figurinhas/ext-flor.svg","./figurinhas/ext-folha.svg","./figurinhas/ext-livro.svg","./figurinhas/ext-lua.svg","./figurinhas/ext-musica.svg","./figurinhas/ext-nuvem.svg","./figurinhas/ext-presente.svg","./figurinhas/ext-sol.svg","./figurinhas/feijao-01.webp","./figurinhas/feijao-06.webp","./figurinhas/feijao-07.webp","./figurinhas/feijao-14.webp","./figurinhas/fofo-01.webp","./figurinhas/fofo-06.webp","./figurinhas/fofo-07.webp","./figurinhas/fofo-14.webp","./figurinhas/orelha-01.webp","./figurinhas/orelha-06.webp","./figurinhas/orelha-07.webp","./figurinhas/orelha-14.webp"];
function fdb(){return new Promise(function(res,rej){const q=indexedDB.open(FDB,1);q.onupgradeneeded=function(){q.result.createObjectStore("f")};q.onsuccess=function(){res(q.result)};q.onerror=function(){rej(q.error)}})}
function fput(k,v){return fdb().then(function(db){return new Promise(function(res,rej){const t=db.transaction("f","readwrite");t.objectStore("f").put(v,k);t.oncomplete=function(){res()};t.onerror=function(){rej(t.error)}})})}
function fget(k){return fdb().then(function(db){return new Promise(function(res,rej){const t=db.transaction("f").objectStore("f").get(k);t.onsuccess=function(){res(t.result)};t.onerror=function(){rej(t.error)}})})}
function chave(url){const u=new URL(url);u.search="";u.hash="";let k=u.href;if(k===self.registration.scope)k=new URL("./index.html",self.registration.scope).href;return k}
async function guardar(url,res){try{const c=await caches.open(V);await c.put(chave(url),res.clone());const b=await res.clone().arrayBuffer();await fput(chave(url),{b:b,t:res.headers.get("content-type")||""})}catch(e){}}
self.addEventListener("install",function(e){e.waitUntil((async function(){for(const a of ARQ){const url=new URL(a,self.registration.scope).href;const r=await fetch(url,{cache:"reload"});if(r.ok)await guardar(url,r)}await self.skipWaiting()})())});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf("mm-album-vida-"+HEX+"-")===0&&k!==V}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}).then(function(){return self.clients.matchAll({type:"window"}).then(function(cs){cs.forEach(function(c){try{c.postMessage({tipo:"mm-atualizado"})}catch(err){}})})}))});
self.addEventListener("fetch",function(e){
 const req=e.request;if(req.method!=="GET")return;
 if(!req.url.startsWith(self.registration.scope))return;
 e.respondWith((async function(){
  const k=chave(req.url);
  const c=await caches.open(V);
  const atual=req.mode==="navigate"||/\.(?:html|css|js)$/.test(new URL(k).pathname);
  async function daCache(){
   let r=await c.match(k);if(r)return r;
   const s=await fget(k).catch(function(){return null});
   if(s){r=new Response(s.b,{headers:{"content-type":s.t}});c.put(k,r.clone()).catch(function(){});return r}
   return null;
  }
  if(atual){
   try{const n=await fetch(req,{cache:"no-store"});if(n.ok){guardar(req.url,n.clone());return n}}catch(err){}
   const hit=await daCache();if(hit)return hit;
   if(req.mode==="navigate"){const ik=chave(new URL("./index.html",self.registration.scope).href);const i=await c.match(ik)||await fget(ik).then(function(x){return x?new Response(x.b,{headers:{"content-type":x.t}}):null}).catch(function(){return null});if(i)return i}
   return Response.error();
  }
  let r=await daCache();if(r)return r;
  try{const n=await fetch(req);if(n.ok)guardar(req.url,n.clone());return n}catch(err){
   if(req.mode==="navigate"){const ik=chave(new URL("./index.html",self.registration.scope).href);const i=await c.match(ik)||await fget(ik).then(function(x){return x?new Response(x.b,{headers:{"content-type":x.t}}):null}).catch(function(){return null});if(i)return i}
   return Response.error()}
 })())});
