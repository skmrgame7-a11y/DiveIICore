import {createSaveStore} from './common/save.js';
import {monitorUpdate,prepareToCloseForUpdate} from './common/update.js';
import {release} from './common/release.js';
const $=id=>document.getElementById(id);
let count=0,store=null;
const status=result=>{$('status').textContent=result.ok?'成功':('停止: '+result.code);};
const render=()=>{$('count').textContent=count;};
try{
  store=createSaveStore({...release,validate:p=>p&&Number.isSafeInteger(p.count)&&p.count>=0});
  const result=store.load();
  if(result.ok)count=result.record.payload.count;
  if(!result.ok&&result.code!=='EMPTY')status(result);
  else $('status').textContent=result.ok?'保存データを読み込みました':'新規データ';
}catch{$('status').textContent='保存領域を利用できません';}
render();
for(const id of ['save','backup','restore','export','import','close'])$(id).disabled=!store;
$('add').onclick=()=>{if(count<Number.MAX_SAFE_INTEGER)count++;render();};
$('save').onclick=()=>{const r=store.save({count});status(r);if(r.ok&&!r.backupOk)$('status').textContent='保存成功、バックアップ失敗';};
$('backup').onclick=()=>status(store.manualBackup());
$('restore').onclick=()=>{const r=store.restore('manual',{confirmed:confirm('現在の保存データを手動バックアップで置き換えますか？')});status(r);if(r.ok){count=r.record.payload.count;render();}};
$('export').onclick=()=>{const r=store.exportSave();status(r);if(r.ok)$('data').value=r.raw;};
$('import').onclick=()=>{const raw=$('data').value,preview=store.previewImport(raw);if(!preview.ok){status(preview);return;}const r=store.importSave(raw,{confirmed:confirm('保存時刻 '+preview.record.savedAt+' のデータに置き換えますか？')});status(r);if(r.ok){count=r.record.payload.count;render();}};
$('close').onclick=()=>{const r=prepareToCloseForUpdate(store,{count});status(r);if(r.ok)$('status').textContent='保存確認済み。更新を適用する場合は、このアプリを開いている画面をすべて閉じてから再度開いてください。';};
monitorUpdate({onStatus:s=>{$('update').textContent=({UPDATE_WAITING:'更新候補あり。保存して全画面を閉じてください。',INSTALLING:'オフライン素材を準備中',CONTROLLED:'オフライン制御中',REOPEN_REQUIRED:'初回準備後、再度開いてください',REGISTRATION_FAILED:'オフライン準備失敗',UNSUPPORTED:'PWA非対応'})[s]??s;}});
