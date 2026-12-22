/* generated; do not edit */
const RELEASE = {"gameId":"core-demo","appVersion":"0.2.0","coreVersion":"0.2.0","schemaVersion":1,"workerGeneratorHash":"6879dd8c0aa3b0271b040a8cfbd84f686a71da999fec7ea65d7b319f84688e8a","hashes":{"assets/icon-192.png":"52b5514b3ccc50368aa5d04e606fae8b759ffbf7fb604b46914ea77af797556e","assets/icon-512.png":"e25a50d2d1e95f7100e55e8e53cef4228f9d167b381493ed81fa955c93ac26d1","common/release.js":"3f8b3ae80ae79b5e173624d0ee3a3b303fe11afdd019839f6833f08d40a900c3","common/save.js":"c04aa34ecf30535b86f6a70595ee75935e046755f9c491bf37fb9ab7ed75150b","common/update.js":"4ddb9d69bba6d433362bf4b9a3ae984b2060e9a741ed2500c3e7674e9b9b1fe1","game.js":"beed0c78107ae68ce326a503f4eab3dae01627bd70970ae4458a6e18bf68dd7f","index.html":"78b4430d55b42e1d48672c7bc7e979788eec6315e8c0255194af2a23850ee85a","manifest.webmanifest":"adc0ae6e5ac7cabbc54524e7b2483330dd0cd833b1f0c610f36ac8d424f362af","styles.css":"9ed552911aa608334610826c579f662e74f75fed11a471f1f4cc58ec389da2cc"},"buildHash":"f18c85d99b9ef5266a756bd5e0e3f8d65151cc2e12f27aee492c875d7b963764"};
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
