import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {D1} from './d1.mjs';
import worker from '../worker/worker.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=new URL('../',import.meta.url);
const server=createServer(async(req,res)=>{try{const path=req.url.split('?')[0];if(path.includes('..'))throw Error();const data=await readFile(new URL('.'+(path==='/'?'/index.html':path),root));res.setHeader('content-type',path.endsWith('.js')?'application/javascript':path.endsWith('.json')?'application/json':path.endsWith('.svg')?'image/svg+xml':'text/html');res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
let modern=false,offline=false;const errors=[];
const env={DB:new D1(),FAMILY_TOKEN:'fixture-family',BOOTSTRAP_ENABLED:'true',OPENAI_API_KEY:'fake-unused',AUTH_PEPPER:'a'.repeat(64)};
async function call(path,body,token){const res=await worker.fetch(new Request('https://worker.test'+path,{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'test','Authorization':'Bearer '+(token||'')},body:JSON.stringify(body)}),env);return res.json();}
const admin=await call('/v3/bootstrap',{alias:'admin-a',familyToken:env.FAMILY_TOKEN});
const password='Vier lange Wörter zum Lernen!';
await call('/v3/activate',{alias:'admin-a',code:admin.code,password});
const session=await call('/v3/login',{alias:'admin-a',password});
const pupil=await call('/v3/users',{alias:'pupil-a',role:'student'},session.token);
await call('/v3/activate',{alias:'pupil-a',code:pupil.code,password});
const legacy={id:'legacy-photo',title:'Safari-Lektion',source:'Roma.',cards:[['roma','w','Roma',['Rom'],'']]};
await context.route('https://latein-trainer-api.david-mainka.workers.dev/**',async route=>{
 if(offline)return route.abort('internetdisconnected');
 const r=route.request(),path=new URL(r.url()).pathname;
 if(!modern)return route.fulfill({status:path==='/auth'?200:404,contentType:'application/json',body:JSON.stringify(path==='/auth'?{usage:{daily:1,monthly:3,dailyLimit:5,monthlyLimit:50}}:{error:'Not found'})});
 const req=new Request(r.url(),{method:r.method(),headers:{...r.headers(),origin:'https://davidmainka-prog.github.io','CF-Connecting-IP':'browser-fixture'},...(['GET','HEAD'].includes(r.method())?{}:{body:r.postData()})});
 const response=await worker.fetch(req,env);await route.fulfill({status:response.status,headers:{...Object.fromEntries(response.headers),'access-control-allow-origin':base},body:await response.text()});
});
let page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
async function login(alias,code){await page.locator('#classlogin').click();await page.locator('#calias').fill(alias);await page.locator('#ccode').fill(code);await page.locator('#clogin button').click();await page.locator('#classportal').waitFor();}
async function answer(){await page.locator('#group').selectOption('all');await page.locator('[data-action="flash"]').click();await page.locator('[data-action="reveal"]').click();await page.locator('[data-action="yes"]').click();}
async function waitSynced(){await page.waitForFunction(()=>document.querySelector('#classroom').textContent.includes('Synchronisiert')&&document.querySelector('#classroom').textContent.includes('0 offene Antworten'));}
try {
 await page.goto(base);await page.evaluate(l=>{localStorage.setItem('latein-trainer-custom-v2',JSON.stringify([l]));localStorage.setItem('latein-trainer-active-lesson',l.id);localStorage.setItem('latein-trainer-v1',JSON.stringify({'legacy-photo:roma':{level:1,attempts:1,correct:1,wrong:0,due:0}}));},legacy);await page.reload();
 assert.ok(await page.locator('#app').textContent().then(s=>s.includes('Safari-Lektion')));
 await page.locator('[data-action="ai"]').click();await page.locator('#family').fill('fake-family');await page.locator('#checkauth').click();await page.waitForFunction(()=>document.querySelector('#aistatus').textContent.includes('Zugang OK'));
 await page.locator('#home').click();await answer();
 const before=await page.evaluate(()=>({lessons:localStorage.getItem('latein-trainer-custom-v2'),progress:localStorage.getItem('latein-trainer-v1')}));
 console.log('PASS existing worker: legacy lessons, AI authentication, flashcards and storage');
 modern=true;await page.locator('#home').click();await login('admin-a',password);await waitSynced();await page.locator('#classportal').click();await page.getByText('Sicherungen und alte Daten',{exact:true}).click();await page.locator('#cloudmigrate').click();await page.locator('#mk1').fill('Campus A Lektion 9');await page.locator('[data-migrate="1"]').click();await page.waitForFunction(()=>document.querySelector('#ms1').textContent.includes('zurückgelesen'));
 assert.equal((await page.evaluate(()=>localStorage.getItem('latein-trainer-custom-v2'))),before.lessons);
 await page.locator('#classportal').click();await page.locator('[data-cloudedit="legacy-photo"]').click();await page.locator('#etitle').fill('Gemeinsame Safari-Lektion');await page.locator('#esave').click();await page.locator('#cloudpassword').waitFor();
 await page.locator('#classlogout').click();await login('pupil-a',password);await waitSynced();
 assert.equal(await page.locator('[data-action="ai"]').isVisible(),false);await page.locator('#classportal').click();assert.equal(await page.locator('#cloudusers').count(),0);assert.equal(await page.locator('[data-cloudedit]').count(),0);await page.locator('[data-cloudlearn="legacy-photo"]').click();
 await answer();await waitSynced();assert.equal(await page.evaluate(()=>localStorage.getItem('latein-trainer-v1')),before.progress);
 const raw=await page.evaluate(()=>localStorage.getItem('latein-trainer-private-v31:pupil-a'));assert.ok(!raw.includes('Roma'));assert.ok(!raw.includes(password));
 console.log('PASS admin migration + editing, pupil read-only interface, encrypted isolated progress');
 await page.locator('#classlogout').click();await page.evaluate(()=>navigator.serviceWorker.ready);offline=true;await context.setOffline(true);await login('pupil-a',password);await answer();await page.waitForFunction(()=>document.querySelector('#classroom').textContent.includes('1 offene Antworten'));await page.reload();await login('pupil-a',password);assert.ok((await page.locator('#classroom').textContent()).includes('1 offene Antworten'));
 await page.locator('#classlogout').click();offline=false;await context.setOffline(false);await login('pupil-a',password);await waitSynced();await page.locator('#classsync').click();await waitSynced();const user=env.DB.db.prepare('SELECT id FROM lt3_users WHERE alias=?').get('pupil-a');assert.equal(env.DB.db.prepare('SELECT attempts FROM lt3_progress WHERE user_id=? AND card_key=?').get(user.id,'legacy-photo:roma').attempts,2);
 console.log('PASS fully offline app-shell reload, queued progress, online replay without double counting');
 await page.locator('#classportal').click();
 await page.getByText('Sicherungen und alte Daten',{exact:true}).click();
 const profile=JSON.parse(JSON.stringify(pupil.profile));
 const backup={format:'latein-backup-3',storage:{},privateData:{profile,pending:[{id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',key:'legacy-photo:roma',ok:true,at:Date.now()}]}};
 await page.locator('#cloudrestore').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.waitForFunction(()=>document.querySelector('#classroom').textContent.includes('Profilsicherung synchronisiert'));
 assert.equal(env.DB.db.prepare('SELECT attempts FROM lt3_progress WHERE user_id=? AND card_key=?').get(user.id,'legacy-photo:roma').attempts,3);
 await page.locator('#cloudrestore').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.waitForTimeout(500);await page.waitForFunction(()=>document.querySelector('#classroom').textContent.includes('Profilsicherung synchronisiert'));
 assert.equal(env.DB.db.prepare('SELECT attempts FROM lt3_progress WHERE user_id=? AND card_key=?').get(user.id,'legacy-photo:roma').attempts,3);
 console.log('PASS full backup restores pending answers idempotently');
 const second=await context.newPage();second.on('dialog',d=>d.accept());await second.goto(base);await second.locator('#classlogin').click();await second.locator('#calias').fill('pupil-a');await second.locator('#ccode').fill(password);await second.locator('#clogin button').click();await second.waitForFunction(()=>document.querySelector('#cloginstatus').textContent.includes('anderen Tab'));await second.close();
 console.log('PASS parallel tabs cannot overwrite the same offline profile');
 await page.locator('#classportal').click();await page.locator('#cloudpassword').click();
 const nextPassword='Ein anderes langes Passwort!';
 await page.locator('#oldpassword').fill(password);await page.locator('#newpassword').fill(nextPassword);await page.locator('#repeatpassword').fill(nextPassword);await page.locator('#passwordform button').click();await page.locator('#clogin').waitFor();
 await page.locator('#calias').fill('pupil-a');await page.locator('#ccode').fill(nextPassword);await page.locator('#clogin button').click();await page.locator('#classportal').waitFor();await waitSynced();
 await page.locator('#classlogout').click();offline=true;await context.setOffline(true);await login('pupil-a',nextPassword);await page.locator('#classlogout').click();offline=false;await context.setOffline(false);
 const fresh=await call('/v3/users',{alias:'fresh-pupil',role:'student'},session.token);
 await page.locator('#classlogin').click();await page.locator('#openactivation').click();await page.locator('#activatealias').fill('fresh-pupil');await page.locator('#activatecode').fill(fresh.code);await page.locator('#activatepassword').fill(password);await page.locator('#activaterepeat').fill(password);await page.locator('#activateform button').click();await page.locator('#clogin').waitFor();await page.locator('#ccode').fill(password);await page.locator('#clogin button').click();await page.locator('#classportal').waitFor();await waitSynced();
 console.log('PASS activation UI, password change, and offline login with the new password');

 assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'No horizontal overflow on mobile');await page.screenshot({path:fileURLToPath(new URL('../tests/browser-result.png',import.meta.url)),fullPage:true});
 console.log('PASS no browser JavaScript errors; mobile viewport checked');
} finally {await browser.close();await new Promise(r=>server.close(r));}
