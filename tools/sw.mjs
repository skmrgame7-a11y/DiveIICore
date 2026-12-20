// Deterministic generated service worker; activation is deliberately not forced.
export function makeWorker(info) {
  return `/* generated; do not edit */
const RELEASE = ${JSON.stringify(info)};
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'diveii:' + encodeURIComponent(SCOPE.href) + ':' + RELEASE.gameId + ':';
const CACHE = PREFIX + RELEASE.appVersion + ':' + RELEASE.buildHash;
const ASSETS = new Map(Object.entries(RELEASE.hashes).map(([p,h])=>[new URL(p,SCOPE).href,h]));
async function digest(response) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // Fetch and verify all assets before publishing this worker's cache.
  const responses=await Promise.all([...ASSETS].map(async ([url,hash])=>{
    const response=await fetch(new Request(url,{cache:'reload',credentials:'same-origin'}));
    if(!response.ok || response.redirected || await digest(response.clone())!==hash)throw Error('Asset mismatch: '+url);
    return [url,response];
  }));
  const cache=await caches.open(CACHE);
  for(const [url,response] of responses)await cache.put(url,response);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  // version.json intentionally does not appear in the precache.
  if(url.pathname===new URL('version.json',SCOPE).pathname){event.respondWith(fetch(req,{cache:'no-store'}));return;}
  let key=url.href;
  if(url.search&&ASSETS.has(url.origin+url.pathname))key=url.origin+url.pathname;
  if(req.mode==='navigate'&&(url.pathname===SCOPE.pathname||url.pathname===new URL('index.html',SCOPE).pathname))key=new URL('index.html',SCOPE).href;
  if(!ASSETS.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(key)||new Response('Cached release incomplete. Reopen online.',{status:503});
  })());
});
`;
}
