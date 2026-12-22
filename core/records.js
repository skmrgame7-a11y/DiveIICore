// DiveⅡCore 0.2.0. Revision identity is independent of device clocks.
export function stamp(previous, slot='main') {
  return {slot,versionId:crypto.randomUUID(),parentVersionId:previous?.versionId??null}
}
export function identityOK(r,slot) {
  const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x)
  return r.slot===slot && id(r.versionId) && (r.parentVersionId===null||id(r.parentVersionId)) && r.parentVersionId!==r.versionId
}
// Compare validated snapshots only. Unknown ancestry must never discard either branch.
export function compareVersions(a,b){
  if(!a||!b||!identityOK(a,a.slot)||!identityOK(b,a.slot)||a.gameId!==b.gameId||a.schemaVersion!==b.schemaVersion)throw Error('incompatible')
  if(a.versionId===b.versionId&&JSON.stringify(a)===JSON.stringify(b))return {status:'duplicate',keep:[a]}
  if(a.parentVersionId===b.versionId&&a.revision===b.revision+1)return {status:'stale',keep:[a]}
  if(b.parentVersionId===a.versionId&&b.revision===a.revision+1)return {status:'next',keep:[b]}
  return {status:'conflict',keep:[a,b]}
}
