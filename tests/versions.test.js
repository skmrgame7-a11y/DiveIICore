import test from 'node:test'
import assert from 'node:assert/strict'
import {compareVersions,createSaveStore} from '../core/save.js'
import {slotStore} from '../core/slots.js'
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
test('offline branches survive skew, replay and duplicate load',()=>{
 const open=(now,raw=null)=>{
  const storage=memory(),s=createSaveStore({storage,gameId:'test',appVersion:'1.0.0',now:()=>now,validate:Number.isFinite})
  if(raw)storage.setItem(s.keys.main,raw)
  s.load();s.load();return s
 }
 const base=open(100);base.save(1)
 const {raw,record}=base.exportSave()
 const a=open(10000,raw).save(2).record,b=open(1,raw).save(3).record
 assert.deepEqual(compareVersions(a,b),{status:'conflict',keep:[a,b]})
 assert.equal(compareVersions(a,record).status,'stale')
 assert.equal(compareVersions(record,b).status,'next')
 assert.equal(compareVersions(a,structuredClone(a)).status,'duplicate')
})
test('legacy slot, stale tab and failed write',()=>{
 const m=memory(),errors=[],open=()=>slotStore('a','1.0.0',(_,v)=>!!v,e=>errors.push(e.message),()=>m)
 m.setItem('x','old');const a=open(),b=open()
 assert.equal(a.getItem('x'),'old');b.getItem('x');a.setItem('x','new')
 assert.throws(()=>b.setItem('x','lost'));m.setItem=()=>{}
 assert.throws(()=>a.setItem('x','lost'));assert.equal(a.getItem('x'),'new')
 assert.deepEqual(errors,['CONFLICT','WRITE_FAILED'])
})
import {readFileSync} from 'node:fs'
test('standalone save bundle matches shared version code',()=>{
 const content=name=>readFileSync(new URL('../core/'+name+'.js',import.meta.url),'utf8')
 assert(content('save').endsWith(content('records')))
})
