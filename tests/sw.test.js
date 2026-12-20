import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import vm from 'node:vm';import {webcrypto} from 'node:crypto';import {build} from '../tools/build.mjs';
const scope='https://example.test/demo/';
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dive-sw-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const out=path.join(dir,'built'),r=build('template',out),handlers=new Map(),maps=new Map();
 const prefix='diveii:'+encodeURIComponent(scope)+':'+r.gameId+':',current=prefix+r.appVersion+':'+r.buildHash,old=prefix+'0.0.1:old',unrelated='diveii:other:other:0.1.0:old';
 const cache=key=>{if(!maps.has(key))maps.set(key,new Map());return maps.get(key);};
 cache(old);cache(unrelated);
 let offline=false,corrupt=false,networkCalls=0;
 const mocks={URL,Request,Response,crypto:webcrypto,self:{registration:{scope},addEventListener:(name,fn)=>handlers.set(name,fn)},caches:{open:async key=>({put:async(url,r)=>cache(key).set(url,r.clone()),match:async url=>cache(key).get(url)?.clone()}),keys:async()=>[...maps.keys()],delete:async k=>maps.delete(k)},fetch:async(req,opts)=>{networkCalls++;if(offline)throw Error('offline');const url=new URL(req.url),name=url.pathname.slice('/demo/'.length);if(corrupt&&name==='game.js')return new Response('corrupted');return new Response(fs.readFileSync(path.join(out,name)));}};
 vm.runInNewContext(fs.readFileSync(path.join(out,'sw.js'),'utf8'),mocks);
 function run(name){let pending;handlers.get(name)({waitUntil:p=>pending=p});return pending;}
 function request(url,mode='same-origin',method='GET'){let response;handlers.get('fetch')({request:{url,method,mode},respondWith:p=>response=p});return response;}
 return {r,current,old,unrelated,maps,run,request,cache,offline:()=>offline=true,corrupt:()=>corrupt=true,calls:()=>networkCalls};
}
test('SW install verifies assets, offline navigation loads pinned cache, activation removes only own old cache',async t=>{
 const f=fixture(t);await f.run('install');assert.equal(f.maps.get(f.current).size,Object.keys(f.r.hashes).length);assert.ok(f.maps.has(f.old));await f.run('activate');assert.equal(f.maps.has(f.old),false);assert.ok(f.maps.has(f.unrelated));f.offline();
 const response=await f.request(scope,'navigate');assert.equal(response.status,200);assert.match(await response.text(),/共通基盤テスト/);
 const code=await f.request(scope+'game.js');assert.match(await code.text(),/createSaveStore/);
});
test('SW hash mismatch rejects candidate without touching old cache',async t=>{const f=fixture(t);f.corrupt();await assert.rejects(f.run('install'),/Asset mismatch/);assert.ok(f.maps.has(f.old));assert.ok(f.maps.has(f.unrelated));assert.equal(f.maps.has(f.current),false);});
test('SW isolation: unrelated paths, unknown file, POST and cross-origin passed through',async t=>{const f=fixture(t);assert.equal(f.request('https://example.test/other/index.html','navigate'),undefined);assert.equal(f.request(scope+'unknown.js'),undefined);assert.equal(f.request(scope+'game.js','same-origin','POST'),undefined);assert.equal(f.request('https://other.test/demo/game.js'),undefined);});
test('SW version endpoint is network-only even with old cached value',async t=>{const f=fixture(t);await f.run('install');f.cache(f.current).set(scope+'version.json',new Response('stale'));const r=await f.request(scope+'version.json');assert.equal((await r.json()).version,'0.1.0');f.offline();await assert.rejects(f.request(scope+'version.json'),/offline/);});
test('SW missing cached asset fails closed instead of taking stale global copy or network',async t=>{const f=fixture(t);await f.run('install');f.cache(f.current).delete(scope+'game.js');f.cache(f.old).set(scope+'game.js',new Response('stale'));const calls=f.calls();assert.equal((await f.request(scope+'game.js')).status,503);assert.equal(f.calls(),calls);});
