import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {hash} from './build.mjs';
import {makeWorker} from './sw.mjs';
const json=(dir,p)=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
export function check(dir,previous){
  const r=json(dir,'release-manifest.json'), v=json(dir,'version.json'), manifest=json(dir,'manifest.webmanifest');
  const assert=(cond,msg)=>{if(!cond)throw Error(msg);};
  for(const k of ['gameId','appVersion','coreVersion','schemaVersion','buildHash'])assert(r[k]===v[k],k+' differs');
  assert(v.version===r.appVersion,'version differs');
  const {buildHash,...detail}=r;
  assert(r.workerGeneratorHash===hash(fs.readFileSync(new URL('./sw.mjs',import.meta.url))),'Worker generator version mismatch');
  assert(hash(JSON.stringify(detail))===buildHash,'Release hash mismatch');
  const required=['index.html','common/save.js','common/update.js','common/release.js','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png'];
  for(const p of required)assert(Object.hasOwn(r.hashes,p),'Missing asset: '+p);
  const read=p=>fs.readFileSync(path.join(dir,p));
  for(const [p,h] of Object.entries(r.hashes)){
    assert(/^[a-zA-Z0-9._/-]+$/.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'),'Unsafe asset');
    assert(hash(read(p))===h,'Asset hash mismatch: '+p);
    if(p.endsWith('.js')){const x=spawnSync(process.execPath,['--input-type=module','--check'],{input:read(p)});assert(x.status===0,'JS syntax: '+p);}
  }
  const html=read('index.html').toString();
  assert(html.includes(r.appVersion)&&html.includes(r.coreVersion)&&html.includes(r.gameId)&&!/__\w+_VERSION__/.test(html),'HTML version markers missing');
  assert(manifest.scope==='./'&&manifest.start_url==='./'&&manifest.id==='./','PWA scope mismatch');
  for(const n of [192,512]){
    const p='assets/icon-'+n+'.png', b=read(p);
    assert(manifest.icons.some(i=>i.src===p&&i.sizes===n+'x'+n),'Manifest icon missing');
    assert(b.length>=24&&b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'&&b.readUInt32BE(16)===n&&b.readUInt32BE(20)===n,'PNG dimensions invalid');
  }
  assert(read('sw.js').toString()===makeWorker(r),'SW differs from generated worker');
  const result=spawnSync(process.execPath,['--check',path.join(dir,'sw.js')]);assert(result.status===0,'SW syntax');
  if(previous){const old=json(previous,'release-manifest.json');assert(old.gameId===r.gameId,'Previous game differs');assert(old.appVersion!==r.appVersion||old.buildHash===r.buildHash,'Same version with changed contents');}
  return {gameId:r.gameId,version:r.appVersion,assets:Object.keys(r.hashes).length};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const [dir,flag,previous]=process.argv.slice(2);if(!dir||(flag&&flag!=='--previous')||(flag&&!previous))throw Error('Usage: node tools/check.mjs OUTPUT [--previous OLD_OUTPUT]');console.log('PASS',check(dir,previous));}catch(e){console.error('FAIL',e.message);process.exitCode=1;}
}
