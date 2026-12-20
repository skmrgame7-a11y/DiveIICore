// Real Chromium smoke test; separate from unit tests. Requires locally installed Playwright + browser.
import {createRequire} from 'node:module';import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const dir=path.resolve(process.argv[2]||'dist/demo'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://localhost').pathname;
  if(!p.startsWith('/demo/')){res.writeHead(404).end();return;}
  const file=path.resolve(dir,p.slice(6)||'index.html');
  if(!file.startsWith(dir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext(),page=await context.newPage();
 const url='http://127.0.0.1:'+server.address().port+'/demo/';
 await page.goto(url);await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.getByRole('button',{name:'+1',exact:true}).click();
 await page.getByRole('button',{name:'保存',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent==='成功');
 await page.reload();await page.waitForFunction(()=>document.querySelector('#count').textContent==='1');
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>document.querySelector('#count').textContent==='1');
 assert.equal(await page.locator('#count').textContent(),'1');
 console.log('PASS: Chromium controlled reload, saved state and offline reload');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
