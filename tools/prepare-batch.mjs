import fs from 'node:fs';
import path from 'node:path';
import {build} from './build.mjs';
import {check} from './check.mjs';
// Explicit list, not discovery; never publishes or modifies game sources.
try{
  const [planFile,output]=process.argv.slice(2);
  if(!planFile||!output)throw Error('Usage: node tools/prepare-batch.mjs PLAN.json NEW_OUTPUT');
  const plan=JSON.parse(fs.readFileSync(planFile,'utf8'));
  if(!Array.isArray(plan)||!plan.length||plan.some(x=>!x||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(x.id)||typeof x.source!=='string')||new Set(plan.map(x=>x.id)).size!==plan.length)throw Error('Invalid batch plan');
  const root=path.resolve(output);fs.mkdirSync(root,{recursive:false});
  const results=[];
  for(const x of plan){
    try{
      const candidate=path.join(root,x.id);
      const r=build(x.source,candidate,x.core);
      if(r.gameId!==x.id)throw Error('gameId mismatch');
      check(candidate,x.previous);
      results.push({id:x.id,status:'PASS',appVersion:r.appVersion,coreVersion:r.coreVersion});
    }catch(e){results.push({id:x.id,status:'FAIL',reason:e.message});process.exitCode=1;}
  }
  fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(results,null,2)+'\n');console.log(results);
}catch(e){console.error(e.message);process.exitCode=1;}
