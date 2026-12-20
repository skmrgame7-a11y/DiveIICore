import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {makeWorker} from './sw.mjs';
export const hash = x=>createHash('sha256').update(x).digest('hex');
const here=path.dirname(fileURLToPath(import.meta.url));
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const safePath=p=>typeof p==='string'&&/^[a-zA-Z0-9._/-]+$/.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..');
const write=(base,p,s)=>{const f=path.join(base,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const writeJSON=(base,p,v)=>write(base,p,JSON.stringify(v,null,2)+'\n');
const v=/^\d+\.\d+\.\d+$/;
const id=/^[a-z0-9][a-z0-9-]{0,62}$/;
function readSafe(base,p){
  if(!safePath(p))throw Error('Unsafe path: '+p);
  const actual=path.join(base,p);
  for(let current=actual;current!==base;current=path.dirname(current))if(fs.lstatSync(current).isSymbolicLink())throw Error('Symlink not allowed: '+p);
  if(!fs.statSync(actual).isFile())throw Error('Not a file: '+p);
  return fs.readFileSync(actual);
}
export function build(source,output,coreRoot=path.resolve(here,'..')){
  source=fs.realpathSync(source);output=path.resolve(output);coreRoot=fs.realpathSync(coreRoot);
  if(fs.existsSync(output)||output===source||output.startsWith(source+path.sep))throw Error('Output already exists or is inside source');
  const cfg=JSON.parse(readSafe(source,'release.json'));
  if(!id.test(cfg.gameId)||!v.test(cfg.appVersion)||!v.test(cfg.coreVersion)||!Number.isSafeInteger(cfg.schemaVersion)||cfg.schemaVersion<1||
    typeof cfg.name!=='string'||!cfg.name.trim()||typeof cfg.shortName!=='string'||!cfg.shortName.trim()||!Array.isArray(cfg.assets)||new Set(cfg.assets).size!==cfg.assets.length)throw Error('Invalid release.json');
  if(json(path.join(coreRoot,'package.json')).version!==cfg.coreVersion)throw Error('Pinned core version does not match');
  const workerGeneratorHash=hash(fs.readFileSync(path.join(here,'sw.mjs')));
  if(hash(readSafe(coreRoot,'tools/sw.mjs'))!==workerGeneratorHash)throw Error('Use the build tools from the selected core release');
  for(const a of cfg.assets)if(!safePath(a)||['index.html','sw.js','version.json','release.json','release-manifest.json','manifest.webmanifest'].includes(a)||a==='common'||a.startsWith('common/'))throw Error('Reserved or unsafe asset: '+a);
  for(const icon of ['assets/icon-192.png','assets/icon-512.png'])if(!cfg.assets.includes(icon))throw Error('Missing icon: '+icon);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const tmp=fs.mkdtempSync(path.join(path.dirname(output),'.candidate-'));
  try{
    const info={gameId:cfg.gameId,appVersion:cfg.appVersion,coreVersion:cfg.coreVersion,schemaVersion:cfg.schemaVersion};
    let html=readSafe(source,'index.html').toString();
    for(const [label,val] of Object.entries({APP_VERSION:info.appVersion,CORE_VERSION:info.coreVersion,GAME_ID:info.gameId,SCHEMA_VERSION:info.schemaVersion})){
      const token='__'+label+'__';if(!html.includes(token))throw Error('Missing version marker '+token);html=html.replaceAll(token,String(val));
    }
    write(tmp,'index.html',html);
    for(const a of cfg.assets)write(tmp,a,readSafe(source,a));
    for(const a of ['save.js','update.js'])write(tmp,'common/'+a,readSafe(coreRoot,'core/'+a));
    write(tmp,'common/release.js','export const release = Object.freeze('+JSON.stringify(info)+');\n');
    writeJSON(tmp,'manifest.webmanifest',{id:'./',scope:'./',start_url:'./',name:cfg.name,short_name:cfg.shortName,display:'standalone',background_color:'#131b29',theme_color:'#131b29',icons:[192,512].map(n=>({src:'assets/icon-'+n+'.png',sizes:n+'x'+n,type:'image/png'}))});
    const files=['index.html',...cfg.assets,'common/save.js','common/update.js','common/release.js','manifest.webmanifest'].sort();
    const hashes=Object.fromEntries(files.map(p=>[p,hash(fs.readFileSync(path.join(tmp,p)))]));
    const detail={...info,workerGeneratorHash,hashes};
    const release={...detail,buildHash:hash(JSON.stringify(detail))};
    writeJSON(tmp,'release-manifest.json',release);
    writeJSON(tmp,'version.json',{...info,version:info.appVersion,buildHash:release.buildHash});
    write(tmp,'sw.js',makeWorker(release));
    fs.renameSync(tmp,output);
    return release;
  }catch(e){fs.rmSync(tmp,{recursive:true,force:true});throw e;}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{const [src,out,flag,core]=process.argv.slice(2);if(!src||!out||(flag&&flag!=='--core')||(flag&&!core))throw Error('Usage: node tools/build.mjs SOURCE NEW_OUTPUT [--core CORE_RELEASE]');const r=build(src,out,core);console.log(r.gameId,r.appVersion,r.coreVersion,r.buildHash);}
  catch(e){console.error(e.message);process.exitCode=1;}
}
