// AbsoluTCG V11 : cache only application shell, never API requests or personal data.
const CACHE = 'absolutcg-shell-v15-6-1';
const ASSETS = [
  './',
  './index.html',
  './drive.js',
  './lock.js',
  './biometric.js',
  './quick-ui.js',
  './analysis.js',
  './dashboard.js',
  './quota.js',
  './manifest.webmanifest',
  './absol-any-192-v3.png',
  './absol-any-512-v3.png',
  './absol-maskable-192-v3.png',
  './absol-maskable-512-v3.png',
  './absol-favicon-v3.ico'
  './rgb-R.webp',
'./rgb-G.webp',
'./rgb-B.webp',
];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 if(req.mode==='navigate'){
  event.respondWith(fetch(req).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy))}return response}).catch(()=>caches.match('./index.html')));
  return;
 }
 event.respondWith(caches.match(req).then(hit=>hit||fetch(req)));
});
