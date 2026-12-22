// node tools/bundle-slots.mjs game-id app-version validator.js > bridge.js
import fs from 'node:fs'
const [id,version,validator]=process.argv.slice(2)
if(!/^[a-z0-9-]+$/.test(id)||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid release')
const read=p=>fs.readFileSync(p,'utf8')
const source=['records','slots'].map(name=>read(new URL('../core/'+name+'.js',import.meta.url)).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
console.log(`const DiveSlots=(()=>{
${source}
function warn(error){
  console.warn('DiveⅡCore',error.message)
  function show(){
    if(document.getElementById('core-error'))return
    const el=document.createElement('div')
    el.id='core-error'
    el.setAttribute('role','alert')
    el.textContent='保存を確認できません。容量や他のタブを確認してください。'
    el.style.cssText='position:fixed;top:5%;left:5%;width:90%;z-index:2147483647;background:#542220;color:white;padding:8px;pointer-events:none'
    document.body.append(el)
  }
  if(document.body)show()
  else addEventListener('DOMContentLoaded',show,{once:true})
}
return slotStore('${id}','${version}',${read(validator)},warn)
})()`)
