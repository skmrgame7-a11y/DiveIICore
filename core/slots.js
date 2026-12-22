import {stamp,identityOK} from "./records.js"
// Adapter for games with multiple string-valued localStorage slots.
// Keep the original key and migrate on the first successful write.
export function slotStore(gameId,appVersion,validate,notify,getStorage=()=>globalThis.localStorage){
  const seen=new Map(),format='diveiigame.slot'
  function attempt(fn){
    try{return fn()}catch(error){notify(error);throw error}
  }
  function read(slot){
    const raw=getStorage().getItem(slot)
    let r=null,value=raw
    if(raw!==null){
      let parsed
      try{parsed=JSON.parse(raw)}catch{}
      if(parsed?.format===format){
        r=parsed
        if(r.gameId!==gameId||r.schemaVersion!==1||!identityOK(r,slot)||!Number.isSafeInteger(r.revision)||r.revision<1||!Number.isFinite(Date.parse(r.savedAt)))throw Error('INVALID_RECORD')
        value=r.payload
      }
      if(typeof value!=='string'||!validate(slot,value))throw Error('INVALID_DATA')
    }
    seen.set(slot,{raw,r})
    return value
  }
  return {
    getItem:key=>attempt(()=>read(key)),
    setItem:(slot,value)=>attempt(()=>{
      if(!seen.has(slot))read(slot)
      const {raw,r}=seen.get(slot),storage=getStorage()
      value=String(value)
      if(!validate(slot,value))throw Error('INVALID_DATA')
      if(storage.getItem(slot)!==raw)throw Error('CONFLICT')
      if(r?.payload===value&&r.appVersion===appVersion)return
      const next={format,gameId,appVersion,schemaVersion:1,...stamp(r,slot),
        revision:(r?.revision??0)+1,savedAt:new Date().toISOString(),payload:value}
      const encoded=JSON.stringify(next)
      storage.setItem(slot,encoded)
      if(storage.getItem(slot)!==encoded)throw Error('WRITE_FAILED')
      seen.set(slot,{raw:encoded,r:next})
    })
  }
}
