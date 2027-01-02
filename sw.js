/* AbsoluTCG V17.2 shell only. No personal data, Google Drive or pricing API caching. */
const CACHE='absolutcg-shell-v17-2';
const scope=new URL(self.registration.scope);
const shell=new URL('index.html',scope).href;
const required=['index.html','drive.js?v=17.2','dashboard.js?v=17.2','absolutcg-v16.js?v=17.2','AbsoluTCG_TableauDeBord_V16.1.js?v=5','lock.js?v=14.4','biometric.js?v=14.4','quick-ui.js?v=14.4','analysis.js?v=15.1','quota.js?v=15.2'];
const optional=['manifest.webmanifest?v=14.4','absol-any-192-v3.png','absol-any-512-v3.png','absol-maskable-192-v3.png','absol-maskable-512-v3.png','absol-favicon-v3.ico','rgb-R.webp','rgb-G.webp','rgb-B.webp'];
const assets=new Set([...required,...optional].map(x=>new URL(x,scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(required.map(x=>new Request(new URL(x,scope),{cache:'reload'})));
 const html=await (await c.match(shell)).text();if(!html.includes('AbsoluTCG V17.2'))throw Error('Version de la page incohérente');
 await Promise.allSettled(optional.map(x=>c.add(new Request(new URL(x,scope),{cache:'reload'}))));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('absolutcg-shell-')&&k!==CACHE)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,url=new URL(r.url);if(r.method!=='GET'||url.origin!==scope.origin)return;
 if(r.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)){
  e.respondWith((async()=>{try{const res=await fetch(r,{cache:'no-cache'});if(res.ok)return res;}catch(_){}return (await (await caches.open(CACHE)).match(shell))||Response.error();})());return;
 }
 if(assets.has(r.url)&&r.url!==shell)e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(r)||fetch(r);})());
});
