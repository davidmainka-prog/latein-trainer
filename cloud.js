/* Optional classroom layer. Legacy storage is never overwritten by cloud profiles. */
(() => {
 'use strict';
 const API='https://latein-trainer-api.david-mainka.workers.dev';
 const CACHE='latein-trainer-private-v31:';
 const VAULT_ITERATIONS=600000;
 const legacyLessons=LESSONS.slice(); let legacyDB=db;
 const legacyOverview=overview, legacySave=save, legacyRecord=record;
 let releaseLock=null,syncTask=null;
 let current=null, token='', vaultKey=null, vaultSalt=null, cache=null, syncing=false, writeChain=Promise.resolve(), notice='';
 const bar=document.createElement('section');bar.className='panel';bar.id='classroom';app.before(bar);
 const staff=()=>current&&current.role!=='student';
 const message=s=>{notice=s;drawBar();};
 const safeRead=k=>localStorage.getItem(k);
 const download=(value,name)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
 function rawBackup(){const data={format:'latein-backup-3',createdAt:new Date().toISOString(),storage:{}};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('latein-'))data.storage[k]=localStorage.getItem(k);}return data;}
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const base64=a=>{let s='';for(const b of new Uint8Array(a))s+=String.fromCharCode(b);return btoa(s);};
 async function derive(password,salt){
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(salt),iterations:VAULT_ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function openVault(raw,password){const v=JSON.parse(raw);if(v.version!==1||v.iterations!==VAULT_ITERATIONS||typeof v.salt!=='string'||bytes(v.salt).length!==16)throw Error('Ungültige Offline-Kopie.');const key=await derive(password,v.salt);return {key,salt:v.salt,saved:await decodeVault(raw,key)};}
 const newSalt=()=>base64(crypto.getRandomValues(new Uint8Array(16)));
 async function acquireLock(alias){
  if(!navigator.locks)throw Error('Dieser Browser unterstützt keine sichere parallele Offline-Speicherung. Bitte Safari oder den Browser aktualisieren.');
  await new Promise((resolve,reject)=>{navigator.locks.request(CACHE+alias,{ifAvailable:true},async lock=>{
   if(!lock){reject(Error('Dieses Profil ist schon in einem anderen Tab geöffnet. Dort zuerst abmelden oder den Tab schließen.'));return;}
   await new Promise(release=>{releaseLock=release;resolve();});
  }).catch(reject);});
 }
 async function decodeVault(raw,key){const v=JSON.parse(raw);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},key,bytes(v.data))));}
 function persist(){
  if(!current)return Promise.resolve();
  const alias=current.alias,key=vaultKey,salt=vaultSalt,snapshot=JSON.stringify(cache);
  const task=writeChain.catch(()=>{}).then(async()=>{const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(snapshot));const raw=JSON.stringify({version:1,iterations:VAULT_ITERATIONS,salt,iv:base64(iv),data:base64(data)});localStorage.setItem(CACHE+alias,raw);if(localStorage.getItem(CACHE+alias)!==raw)throw Error('Speicherung nicht bestätigt.');});
  writeChain=task;task.catch(()=>{storageOK=false;message('Offline-Speichern fehlgeschlagen. Jetzt Sicherung herunterladen und diese Seite offen lassen.');});return task;
 }
 async function api(path,method='GET',body,access=token){
  const r=await fetch(API+path,{method,headers:{...(access?{Authorization:'Bearer '+access}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(path==='/v3/generate'?100000:20000)});
  const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||'Anfrage fehlgeschlagen.'),{status:r.status,result:j});return j;
 }
 function drawBar(){
  if(current)document.getElementById('storage').textContent='Verschlüsselte Offline-Kopie · Persönlicher Cloud-Lernstand';else footer();
  bar.innerHTML=current?`<strong>${esc(current.alias)}</strong> · ${esc({admin:'Admin',teacher:'Lehrkraft',parent:'Eltern',student:'Schüler'}[current.role])}<div class="note">${esc(notice||'Private Klassenbibliothek')} · ${cache.pending.length} offene Antworten</div><div class="row"><button id="classportal">Klasse</button><button id="classsync">Synchronisieren</button><button id="classlogout">Abmelden</button></div><button id="classbackup" class="wide">Sicherung herunterladen</button>`:
   `<strong>Private Klassenbibliothek · 3.1</strong><p class="note">Persönliche Anmeldung und gemeinsamer Lernstoff. Bisherige lokale Lektionen bleiben erhalten.</p><button id="classlogin" class="primary wide">Anmelden / Einrichten</button><button id="classbackup" class="wide">Alle lokalen Daten sichern</button>${notice?`<p role="status">${esc(notice)}</p>`:''}`;
  document.getElementById('classbackup').onclick=()=>download(current?{...rawBackup(),profile:current,privateData:cache}:rawBackup(),'latein-vollstaendige-sicherung.json');
  if(current){document.getElementById('classportal').onclick=portal;document.getElementById('classsync').onclick=()=>sync().catch(e=>message(e.message));document.getElementById('classlogout').onclick=logout;}
  else document.getElementById('classlogin').onclick=loginScreen;
 }
 function installLessons(){LESSONS.splice(0,LESSONS.length,...cache.lessons);if(!LESSONS.length)LESSONS.push(legacyLessons[0]);lesson=LESSONS.find(x=>x.id===lesson.id)||LESSONS[0];db=cache.progress;}
 overview=function(){legacyOverview();if(current){const ai=app.querySelector('[data-action="ai"]');if(ai){ai.hidden=!staff();ai.textContent='Bibliothek / KI';}const manage=app.querySelector('[data-action="manage"]');if(manage)manage.textContent='Klassenbibliothek';}drawBar();};
 save=function(){if(current){cache.progress=db;persist();}else legacySave();};
 function applyAnswer(progress,e){const s=progress[e.key]||{level:0,wrong:0,attempts:0,correct:0,due:0};s.attempts++;if(e.ok){s.correct++;s.level=Math.min(5,s.level+1);}else{s.wrong++;s.level=0;}s.due=(e.at||Date.now())+[0,1,3,7,14,30][s.level]*86400000;progress[e.key]=s;}
 record=function(c,ok){if(!current)return legacyRecord(c,ok);const e={id:crypto.randomUUID(),key:lesson.id+':'+c[0],ok,at:Date.now()};cache.pending.push(e);applyAnswer(cache.progress,e);db=cache.progress;persist().then(()=>{if(navigator.onLine&&token)sync().catch(e=>message(e.message));}).catch(()=>{});drawBar();};
 async function sync(){
  if(syncTask){await syncTask;if(current&&cache.pending.length)return sync();return;}
  syncTask=performSync();try{return await syncTask;}finally{syncTask=null;}
 }
 async function performSync(){
  if(!current||syncing)return;if(!token)throw Error('Für die Synchronisierung bitte erneut online anmelden.');
  syncing=true;const owner=current.id;
  try {
   message('Synchronisiere …');await writeChain;
   const lessons=await api('/v3/lessons');
   // Drain only the initial queue; answers entered during the request remain pending.
   const batch=cache.pending.slice(),acked=new Set();let server;
   if(!batch.length)server=(await api('/v3/progress')).progress;
   for(let i=0;i<batch.length;i+=50){const r=await api('/v3/progress','POST',{events:batch.slice(i,i+50).map(({id,key,ok})=>({id,key,ok}))});r.ack.forEach(id=>acked.add(id));server=r.progress;}
   if(!current||current.id!==owner)return;
   cache.pending=cache.pending.filter(e=>!acked.has(e.id));
   cache.progress=server;for(const e of cache.pending)applyAnswer(cache.progress,e);
   cache.lessons=lessons.lessons;cache.syncedAt=Date.now();await persist();
   installLessons();message('Synchronisiert '+new Date(cache.syncedAt).toLocaleTimeString('de-DE'));
   if(screen==='home')overview();
  }finally{syncing=false;}
 }
 async function logout(){
  if(syncing){message('Bitte laufende Synchronisierung abwarten.');return;}
  try{await persist();}catch{return;}
  if(cache.pending.length&&!confirm('Noch nicht alle Antworten sind synchronisiert. Die verschlüsselte Offline-Kopie bleibt erhalten. Jetzt abmelden?'))return;
  if(token)api('/v3/logout','POST').catch(()=>{});
  releaseLock?.();releaseLock=null;current=null;token='';vaultKey=null;vaultSalt=null;cache=null;notice='Abgemeldet. Offline-Daten bleiben mit deinem Passwort geschützt.';db=legacyDB;LESSONS.splice(0,LESSONS.length,...legacyLessons);lesson=LESSONS[0];session=null;overview();
 }
 async function passwordAPIReady(){const r=await api('/v3/capabilities','GET',null,'');if(r.auth!=='password-v1')throw Error('Bitte zuerst Worker 3.1 mit Passwortanmeldung bereitstellen. Lokales Lernen funktioniert weiter.');}
 function loginScreen(){
  set(`<div class="panel"><h2>In der Klasse anmelden</h2><p>Verwende nur ein Pseudonym, keinen echten Namen und keine E-Mail-Adresse.</p><form id="clogin"><label for="calias">Pseudonym</label><input id="calias" autocomplete="username" pattern="[a-z0-9_-]{3,32}" required><label for="ccode">Dein Passwort</label><input id="ccode" type="password" autocomplete="current-password" required><button class="primary wide">Anmelden (auch offline)</button></form><p id="cloginstatus" role="status"></p><button id="openactivation" class="wide">Aktivierungscode einlösen / Passwort neu setzen</button><details><summary>Ersten Admin einrichten</summary><p>Nur einmal, nach Freigabe im Cloudflare-Dashboard. Danach aktiviert auch der Admin sein Konto mit einem eigenen Passwort.</p><label for="cbootstrap">Einrichtungskennwort</label><input id="cbootstrap" type="password" autocomplete="off"><button id="bootstrap" class="wide">Ersten Admin mit obigem Pseudonym anlegen</button></details><details><summary>Technische Wiederherstellung für den Betreiber</summary><p>Nur für einen verlorenen Admin-Zugang. Im Cloudflare-Dashboard separat freischalten. Der Schlüssel ist einmal verwendbar.</p><label for="recoveryalias">Admin-Pseudonym</label><input id="recoveryalias" autocomplete="off"><label for="recoverysecret">Wiederherstellungsschlüssel</label><input id="recoverysecret" type="password" autocomplete="off"><button id="recoveradmin" class="wide">Neuen Admin-Aktivierungscode ausstellen</button></details></div>`,'cloud-login');
  const status=document.getElementById('cloginstatus');
  document.getElementById('clogin').onsubmit=async e=>{
   e.preventDefault();const button=e.submitter;button.disabled=true;
   try {
    const alias=document.getElementById('calias').value.trim(),password=document.getElementById('ccode').value;
    if([...password].length<15||[...password].length>128)throw Error('Das Passwort muss 15–128 Zeichen enthalten.');
    const raw=safeRead(CACHE+alias);let saved=null,key,salt;
    if(raw){try{const opened=await openVault(raw,password);({saved,key,salt}=opened);}catch{/* Preserve the locked original if online login later succeeds. */}}
    let r;
    try{await passwordAPIReady();r=await api('/v3/login','POST',{alias,password},'');}
    catch(err){if(err.status||!(err instanceof TypeError||['TimeoutError','AbortError'].includes(err.name)))throw err;if(!saved)throw Error('Keine passende Offline-Kopie vorhanden. Erste Anmeldung benötigt Internet.');r={profile:saved.profile,token:''};}
    if(saved&&saved.profile.id!==r.profile.id)throw Error('Offline-Kopie gehört zu einem anderen Profil. Bitte nicht überschreiben.');
    await acquireLock(alias);
    try{
     if(!key){salt=newSalt();key=await derive(password,salt);}
     if(raw&&!saved){localStorage.setItem(CACHE+alias+':archived:'+crypto.randomUUID(),raw);}
     legacyLessons.splice(0,legacyLessons.length,...LESSONS);legacyDB=db;current=r.profile;token=r.token;vaultKey=key;vaultSalt=salt;
     cache=saved||{profile:current,lessons:[],progress:{},pending:[],syncedAt:0};cache.profile=current;
     installLessons();await persist();overview();
     if(token)await sync();else message('Offline angemeldet. Antworten werden bei der nächsten Online-Anmeldung synchronisiert.');
     if(raw&&!saved)message('Die frühere Offline-Kopie bleibt gesichert. Unter Klasse kannst du offene Antworten mit dem früheren Passwort retten.');
    }catch(err){if(!current){releaseLock?.();releaseLock=null;}throw err;}
   }catch(err){if(current)message(err.message);else status.textContent=err.status===404||err.status===426?'Der bisherige Worker ist noch aktiv. Zuerst Worker 3.1 installieren. Lokales Lernen bleibt verfügbar.':err.message;}
   finally{button.disabled=false;}
  };
  document.getElementById('openactivation').onclick=()=>activationScreen(document.getElementById('calias').value.trim());
  document.getElementById('bootstrap').onclick=async()=>{try{await passwordAPIReady();const r=await api('/v3/bootstrap','POST',{alias:document.getElementById('calias').value.trim(),familyToken:document.getElementById('cbootstrap').value},'');document.getElementById('cbootstrap').value='';showCode(r,'Erster Admin angelegt. Jetzt Konto aktivieren.');}catch(e){status.textContent=e.message;}};
  document.getElementById('recoveradmin').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await passwordAPIReady();const r=await api('/v3/recover','POST',{alias:document.getElementById('recoveryalias').value.trim(),recoveryToken:document.getElementById('recoverysecret').value.trim()},'');document.getElementById('recoverysecret').value='';showCode(r,'Admin-Zugang zurückgesetzt. Jetzt neu aktivieren.');}catch(e){status.textContent=e.message;}finally{b.disabled=false;}};
 }
 function activationScreen(alias='',code=''){
  set(`<div class="panel"><h2>Konto aktivieren</h2><p>Deinen Code kannst du genau einmal verwenden. Wähle ein eigenes langes Passwort, zum Beispiel mehrere gut merkbare Wörter. Teile es nicht mit anderen.</p><form id="activateform"><label for="activatealias">Pseudonym</label><input id="activatealias" value="${esc(alias)}" autocomplete="username" pattern="[a-z0-9_-]{3,32}" required><label for="activatecode">Aktivierungscode</label><input id="activatecode" type="password" value="${esc(code)}" autocomplete="off" required><label for="activatepassword">Eigenes Passwort (15–128 Zeichen)</label><input id="activatepassword" type="password" autocomplete="new-password" required><label for="activaterepeat">Passwort wiederholen</label><input id="activaterepeat" type="password" autocomplete="new-password" required><button class="primary wide">Aktivieren und Passwort speichern</button></form><p id="activatestatus" role="status"></p></div>`,'cloud-activate');
  document.getElementById('activateform').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const alias=document.getElementById('activatealias').value.trim(),password=document.getElementById('activatepassword').value;if(password!==document.getElementById('activaterepeat').value)throw Error('Die Passwörter stimmen nicht überein.');await passwordAPIReady();await api('/v3/activate','POST',{alias,code:document.getElementById('activatecode').value.trim(),password},'');loginScreen();document.getElementById('calias').value=alias;document.getElementById('cloginstatus').textContent='Aktiviert. Melde dich jetzt mit deinem eigenen Passwort an.';}catch(e){document.getElementById('activatestatus').textContent=e.message;}finally{b.disabled=false;}};
 }
 function showCode(r,label){set(`<div class="panel"><h2>${esc(label)}</h2><p>Pseudonym: ${esc(r.profile?.alias||'wie bisher')}</p><label for="newcode">Einmaliger Aktivierungscode</label><textarea id="newcode" rows="3" readonly>${esc(r.code)}</textarea><p>Gültig bis ${esc(new Date(r.expires).toLocaleString('de-DE'))}. Privat weitergeben. Der Nutzer legt sein Passwort selbst fest.</p><button id="codeback" class="primary wide">${current?'Gesichert · Weiter':'Mein Konto jetzt aktivieren'}</button></div>`,'cloud-code');document.getElementById('codeback').onclick=()=>current?portal():activationScreen(r.profile.alias,r.code);}
 async function changePassword(){
  set(`<div class="panel"><h2>Passwort ändern</h2><p>Vor der Änderung synchronisieren wir deine Antworten. Das neue Passwort schützt anschließend auch die Offline-Kopie.</p><form id="passwordform"><label for="oldpassword">Bisheriges Passwort</label><input id="oldpassword" type="password" autocomplete="current-password" required><label for="newpassword">Neues Passwort (15–128 Zeichen)</label><input id="newpassword" type="password" autocomplete="new-password" required><label for="repeatpassword">Neues Passwort wiederholen</label><input id="repeatpassword" type="password" autocomplete="new-password" required><button class="primary wide">Passwort ändern</button></form><p id="passwordstatus" role="status"></p></div>`,'cloud-password');
  document.getElementById('passwordform').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{
   const oldPassword=document.getElementById('oldpassword').value,newPassword=document.getElementById('newpassword').value;
   if(newPassword!==document.getElementById('repeatpassword').value)throw Error('Die Passwörter stimmen nicht überein.');
   if([...newPassword].length<15||[...newPassword].length>128)throw Error('Passwort: 15–128 Zeichen.');
   await sync();if(cache.pending.length)throw Error('Bitte erst alle Antworten synchronisieren.');await persist();
   const raw=safeRead(CACHE+current.alias);if(raw)localStorage.setItem(CACHE+current.alias+':archived:'+crypto.randomUUID(),raw);
   const salt=newSalt(),key=await derive(newPassword,salt);
   await api('/v3/password','POST',{oldPassword,newPassword});
   token='';vaultKey=key;vaultSalt=salt;await persist();await logout();loginScreen();document.getElementById('cloginstatus').textContent='Passwort geändert. Bitte mit dem neuen Passwort anmelden.';
  }catch(e){document.getElementById('passwordstatus').textContent=e.message+' Bei einer unterbrochenen Verbindung kann die Änderung schon gespeichert sein; beim nächsten Login das neue Passwort versuchen.';}finally{b.disabled=false;}};
 }
 async function rescueOffline(){
  const password=document.getElementById('rescuepassword').value;document.getElementById('rescuepassword').value='';
  try{const prefix=CACHE+current.alias+':archived:',all=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(prefix))all.push(localStorage.getItem(k));}
   const pending=[];let matched=false;for(const raw of all){try{const {saved}=await openVault(raw,password);if(saved.profile?.id===current.id){matched=true;pending.push(...saved.pending);}}catch{}}
   if(!matched)throw Error('Keine passende alte Kopie mit diesem Passwort gefunden.');await restoreProfile({profile:current,pending});
  }catch(e){message(e.message);}
 }
 function portal(){
  if(!current)return loginScreen();
  set(`<div class="panel"><h2>Private Klassenbibliothek</h2><p class="note">Nur angemeldete Klassenmitglieder haben Zugriff. Lernfortschritt ist pro Profil getrennt. Offline-Kopien sind auf diesem Gerät verschlüsselt.</p>${cache.lessons.length?'':'<p>Noch keine gemeinsamen Lektionen. Bis dahin steht die bisherige Standardlektion zum Üben bereit.</p>'}${cache.lessons.map(l=>`<div class="listrow"><strong>${esc(l.title)}</strong><div class="note">${esc(l.bookKey)} · Version ${l.revision} · ${l.cards.length} Karten</div><div class="row"><button data-cloudlearn="${esc(l.id)}">Lernen</button>${staff()?`<button data-cloudedit="${esc(l.id)}">Bearbeiten</button>`:''}</div></div>`).join('')}${staff()?'<button id="cloudnew" class="primary wide">Bibliothek prüfen / KI-Lektion erstellen</button><button id="cloudusers" class="wide">Nutzer verwalten</button>':''}<button id="cloudpassword" class="wide">Passwort ändern</button><details><summary>Sicherungen und alte Daten</summary>${staff()?'<button id="cloudmigrate" class="wide">Alte Lektionen übernehmen (optional)</button>':''}<button id="cloudprogressimport" class="wide">Alten Lernstand übernehmen (optional)</button><label for="cloudrestore">Safari-/PWA-Sicherung öffnen (JSON)</label><input id="cloudrestore" type="file" accept=".json,application/json"><label for="backuppassword">Passwort der Sicherung (nur bei verschlüsselter Datei)</label><input id="backuppassword" type="password" autocomplete="off"><p class="note">Die neue Klassenbibliothek speichert Lektionen zentral. Die alte Browserlektion muss nicht übernommen werden.</p><label for="rescuepassword">Früheres Passwort einer gesicherten Offline-Kopie</label><input id="rescuepassword" type="password" autocomplete="off"><button id="rescueoffline" class="wide">Offene alte Antworten retten</button></details><details><summary>Datenschutz vor Klassennutzung</summary><p>Verantwortliche Erwachsene müssen Schule und Eltern einbeziehen, Rechtsgrundlage und Löschfristen klären und Rechte am Unterrichtsmaterial prüfen. Keine Namen oder Personen fotografieren. Fotos werden nur zur Analyse übertragen, nicht in dieser App gespeichert. Hinweise und vollständige Bereitstellungsanleitung stehen im Repository.</p></details></div>`,'cloud');
  app.querySelectorAll('[data-cloudlearn]').forEach(b=>b.onclick=()=>{lesson=LESSONS.find(l=>l.id===b.dataset.cloudlearn);overview();});
  app.querySelectorAll('[data-cloudedit]').forEach(b=>b.onclick=()=>edit(cache.lessons.find(l=>l.id===b.dataset.cloudedit)));
  if(staff()){document.getElementById('cloudnew').onclick=newLesson;document.getElementById('cloudusers').onclick=users;document.getElementById('cloudmigrate').onclick=()=>migrate(legacyLessons);}
  document.getElementById('cloudpassword').onclick=changePassword;document.getElementById('rescueoffline').onclick=rescueOffline;
  document.getElementById('cloudprogressimport').onclick=()=>importProgress(legacyDB);
  document.getElementById('cloudrestore').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>10000000)throw Error('Sicherung zu groß.');const data=JSON.parse(await f.text());if(Array.isArray(data)){if(!staff())throw Error('Ein Erwachsener muss Lektionen übernehmen.');migrate(data);return;}if(data.format!=='latein-backup-3'||!data.storage)throw Error('Keine vollständige Sicherung.');let privateData=data.privateData;if(!privateData&&data.storage[CACHE+current.alias]){const raw=data.storage[CACHE+current.alias];try{privateData=await decodeVault(raw,vaultKey);}catch{const password=document.getElementById('backuppassword').value;if(!password)throw Error('Bitte zuerst das Passwort der verschlüsselten Sicherung eingeben und die Datei erneut wählen.');privateData=(await openVault(raw,password)).saved;}document.getElementById('backuppassword').value='';}if(privateData){await restoreProfile(privateData);return;}const oldLessons=JSON.parse(data.storage['latein-trainer-custom-v2']||'[]');const oldProgress=JSON.parse(data.storage['latein-trainer-v1']||'{}');if(staff()&&oldLessons.length)migrate(oldLessons,oldProgress);else await importProgress(oldProgress);}catch(e){alert(e.message);}};
 }
 async function restoreProfile(saved){
  if(saved.profile?.id!==current.id||!Array.isArray(saved.pending)||saved.pending.some(e=>!e||typeof e.id!=='string'||!/^[a-f0-9-]{36}$/.test(e.id)||typeof e.key!=='string'||!/^[-a-zA-Z0-9_]{1,90}:[-a-zA-Z0-9_]{1,90}$/.test(e.key)||typeof e.ok!=='boolean'||!Number.isSafeInteger(e.at)))throw Error('Sicherung gehört nicht zu diesem Profil oder ist ungültig.');
  if(!token)throw Error('Zum Wiederherstellen bitte online anmelden.');
  if(!confirm('Offene Antworten aus dieser Profilsicherung wiederherstellen? Bereits übertragene Antworten werden nicht doppelt gezählt.'))return;
  await sync();download({format:'latein-backup-3',storage:rawBackup().storage,privateData:cache},'latein-vor-wiederherstellung.json');
  const seen=new Set(cache.pending.map(e=>e.id));for(const e of saved.pending)if(!seen.has(e.id)){seen.add(e.id);cache.pending.push(e);applyAnswer(cache.progress,e);}
  await persist();await sync();message('Profilsicherung synchronisiert. Gemeinsame Lektionen und Lernstand wurden vom Server geladen.');
 }
 async function importProgress(progress){
  if(!confirm('Gehört dieser alte Lernstand zu deinem angemeldeten Pseudonym? Bestehende Cloud-Einträge werden nicht überschrieben. Die Originaldaten bleiben erhalten.'))return;
  try{await sync();download({profile:current,progress},'latein-lernstand-vor-uebernahme.json');const entries=Object.entries(progress);for(let i=0;i<entries.length;i+=100)await api('/v3/progress/import','POST',{entries:entries.slice(i,i+100)});await sync();message('Lernstand übernommen. Bereits vorhandene Cloud-Karten bleiben unverändert; abweichende alte Werte bleiben in der Sicherung.');}catch(e){message(e.message);}
 }
 function migrate(incoming,progress){
  if(!Array.isArray(incoming))return alert('Ungültige Lektionsliste.');
  download({format:'latein-migration-source-3',lessons:incoming,progress:progress||legacyDB},'latein-vor-migration.json');
  set(`<div class="panel"><h2>Lokale Lektionen sicher übernehmen</h2><p>Eine Sicherung wurde zum Download angeboten. Speichere sie, bevor du fortfährst. Je Lektion denselben eindeutigen Schlüssel verwenden: Buch · Ausgabe · Lektionsnummer. Vorhandene Cloud-Lektionen werden niemals ersetzt.</p>${incoming.map((l,i)=>`<div class="listrow"><strong>${esc(l.title)}</strong><label for="mk${i}">Buch · Ausgabe · Lektion</label><input id="mk${i}" placeholder="z. B. Campus · Ausgabe A · Lektion 12"><button data-migrate="${i}" class="wide">Diese Lektion zentral sichern</button><p id="ms${i}" role="status"></p></div>`).join('')}${progress?'<button id="mprogress" class="wide">Lernstand aus dieser Sicherung übernehmen</button>':''}</div>`,'cloud-migrate');
  app.querySelectorAll('[data-migrate]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.migrate;const status=document.getElementById('ms'+i);b.disabled=true;try{const r=await api('/v3/lessons','POST',{bookKey:document.getElementById('mk'+i).value,lesson:incoming[i]});const verify=(await api('/v3/lessons')).lessons.find(l=>l.id===r.lesson.id);if(!verify||JSON.stringify(verify.cards)!==JSON.stringify(incoming[i].cards)||verify.source!==incoming[i].source||verify.title!==incoming[i].title)throw Error('Speicherung noch nicht bestätigt; Original behalten.');status.textContent='Zentral gespeichert und zurückgelesen. Original bleibt erhalten.';await sync();}catch(e){status.textContent=e.message;b.disabled=false;}});
  if(progress)document.getElementById('mprogress').onclick=()=>importProgress(progress);
 }
 function edit(l){
  const cards=l.cards.map(c=>[c[0],c[1],c[2],[...c[3]],c[4]]);
  set(`<div class="panel"><h2>Lektion bearbeiten</h2><p class="note">KI kann Fehler machen. Prüfe Vokabeln, Stammformen und Übersetzungen. Änderungen gelten für die ganze Klasse.</p><label for="etitle">Titel</label><input id="etitle" value="${esc(l.title)}"><label for="esource">Originaltext</label><textarea id="esource" rows="5">${esc(l.source)}</textarea><div id="ecards"></div><button id="eadd" class="wide">Lernkarte hinzufügen</button><button id="esave" class="primary wide">Änderungen zentral speichern</button><button id="edownload" class="wide">Entwurf sichern</button><p id="estatus" role="status"></p></div>`,'cloud-edit');
  function row(c,i){return `<div class="listrow" data-editcard="${i}"><label><input type="checkbox" class="ekeep" checked style="width:auto"> Karte behalten</label><label>Art</label><select class="ecat">${Object.entries(cat).map(([v,n])=>`<option value="${v}" ${v===c[1]?'selected':''}>${n}</option>`).join('')}</select><label>Latein</label><input class="elatin" value="${esc(c[2])}"><label>Deutsch (Alternativen mit | trennen)</label><input class="egerman" value="${esc(c[3].join(' | '))}"><label>Hinweis / Stammformen</label><input class="enote" value="${esc(c[4])}"></div>`;}
  document.getElementById('ecards').innerHTML=cards.map(row).join('');
  document.getElementById('eadd').onclick=()=>{if(cards.length>=150)return alert('Höchstens 150 Karten.');const c=[crypto.randomUUID(),'w','',[''],''];cards.push(c);document.getElementById('ecards').insertAdjacentHTML('beforeend',row(c,cards.length-1));};
  const draft=()=>({...l,title:document.getElementById('etitle').value.trim(),source:document.getElementById('esource').value,cards:[...app.querySelectorAll('[data-editcard]')].filter(el=>el.querySelector('.ekeep').checked).map(el=>[cards[+el.dataset.editcard][0],el.querySelector('.ecat').value,el.querySelector('.elatin').value.trim(),el.querySelector('.egerman').value.split('|').map(v=>v.trim()).filter(Boolean),el.querySelector('.enote').value.trim()])});
  document.getElementById('edownload').onclick=()=>download([draft()],'latein-entwurf.json');
  document.getElementById('esave').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{await api('/v3/lessons','PUT',{lesson:draft(),bookKey:l.bookKey,revision:l.revision});await sync();portal();}catch(e){document.getElementById('estatus').textContent=e.message;}finally{b.disabled=false;}};
 }
 async function compress(file){if(file.size>35*1024*1024)throw Error('Foto zu groß.');const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');let scale=Math.min(1,2000/Math.max(img.naturalWidth,img.naturalHeight));for(let i=0;i<8;i++){canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.85,.7,.55]){const data=canvas.toDataURL('image/jpeg',q);if(data.length<=540000)return data;}scale*=.78;}throw Error('Foto konnte nicht ausreichend komprimiert werden.');}finally{URL.revokeObjectURL(url);}}
 function newLesson(){
  set(`<div class="panel"><h2>Zuerst vorhandene Lektionen prüfen</h2><label for="bookkey">Buch · Ausgabe · Lektionsnummer</label><input id="bookkey" placeholder="Campus · Ausgabe A · Lektion 12"><button id="checklesson" class="primary wide">Bibliothek prüfen (ohne KI-Kosten)</button><div id="generation"></div><p id="generationstatus" role="status"></p></div>`,'cloud-generate');
  const status=document.getElementById('generationstatus'),area=document.getElementById('generation');let check=null;
  document.getElementById('bookkey').oninput=()=>{check=null;area.innerHTML='';};
  document.getElementById('checklesson').onclick=async()=>{try{const key=document.getElementById('bookkey').value;const r=await api('/v3/lessons/check','POST',{bookKey:key});if(document.getElementById('bookkey')?.value!==key)return;
   if(r.existing){await sync();status.textContent='Bereits vorhanden: '+r.existing.title+'. Keine KI-Anfrage nötig.';area.innerHTML='';return;}
   check=r.checkId;status.textContent=`Noch nicht vorhanden. Heute ${r.usage.daily}/5 · Monat ${r.usage.monthly}/50 (UTC).`;
   area.innerHTML='<p>Nur Unterrichtsmaterial ohne Namen oder Personen. Bilder werden an Cloudflare und OpenAI übertragen; die App speichert keine Fotos. KI-Ergebnis anschließend fachlich prüfen.</p><label for="cphotos">1–3 Fotos</label><input id="cphotos" type="file" accept="image/*" multiple><label for="ccamera">Oder Kamera</label><input id="ccamera" type="file" accept="image/*" capture="environment"><button id="cgeneration" class="primary wide">Bewusst eine KI-Anfrage auslösen</button>';
   document.getElementById('cgeneration').onclick=async e=>{const b=e.currentTarget;b.disabled=true;try{if(!check)throw Error('Bitte Bibliothek erneut prüfen.');const files=[...document.getElementById('cphotos').files,...document.getElementById('ccamera').files];if(!files.length||files.length>3)throw Error('1–3 Fotos wählen.');if(!confirm('Jetzt eine KI-Anfrage verbrauchen? Auch Fehlversuche können zählen.'))return;status.textContent='Fotos vorbereiten und Lektion erzeugen …';const images=[];for(const f of files)images.push(await compress(f));const r=await api('/v3/generate','POST',{checkId:check,confirm:true,images});images.length=0;area.innerHTML='';await sync();edit(r.lesson||r.existing);}catch(e){status.textContent=e.message;}finally{b.disabled=false;}};
  }catch(e){status.textContent=e.message;}};
 }
 async function users(){
  try{const r=await api('/v3/users');set(`<div class="panel"><h2>Nutzer verwalten</h2><p>Keine echten Namen. Einmalige Aktivierungscodes privat übergeben. Jeder Nutzer wählt danach selbst sein Passwort.</p>${r.users.map(u=>`<div class="listrow">${esc(u.alias)} · ${esc(u.role)} ${u.disabled?'· gesperrt':''}${u.id!==current.id&&u.role!=='admin'&&(current.role==='admin'||u.role==='student')?`<div class="row"><button data-resetuser="${esc(u.id)}">Neuer Aktivierungscode</button><button data-disableuser="${esc(u.id)}">Sperren</button></div>`:''}</div>`).join('')}<form id="createuser"><label for="ualias">Neues Pseudonym</label><input id="ualias" pattern="[a-z0-9_-]{3,32}" required><label for="urole">Rolle</label><select id="urole"><option value="student">Schüler</option>${current.role==='admin'?'<option value="teacher">Lehrkraft</option><option value="parent">Eltern</option><option value="admin">Admin</option>':''}</select><button class="primary wide">Nutzer anlegen</button></form><p id="userstatus" role="status"></p></div>`,'cloud-users');
   document.getElementById('createuser').onsubmit=async e=>{e.preventDefault();e.submitter.disabled=true;try{showCode(await api('/v3/users','POST',{alias:document.getElementById('ualias').value,role:document.getElementById('urole').value}),'Profil angelegt');}catch(e){document.getElementById('userstatus').textContent=e.message;}finally{e.submitter.disabled=false;}};
   for(const action of ['reset','disable'])app.querySelectorAll(`[data-${action}user]`).forEach(b=>b.onclick=async()=>{if(!confirm(action==='reset'?'Passwort zurücksetzen und neuen Aktivierungscode ausstellen? Offene Offline-Antworten vorher synchronisieren. Alte Offline-Kopien bleiben nur mit dem bisherigen Passwort lesbar.':'Profil sperren und Online-Sitzungen beenden? Bereits heruntergeladene Offline-Kopien können nicht aus der Ferne gelöscht werden.'))return;try{const r=await api('/v3/users/access','POST',{id:b.dataset[action+'user'],action});if(r.code)showCode(r,'Zugang erneuert');else users();}catch(e){alert(e.message);}});
  }catch(e){message(e.message);}
 }
 app.addEventListener('click',e=>{if(!current)return;const a=e.target.closest('[data-action]')?.dataset.action;if(['ai','manage','reset'].includes(a)){e.stopImmediatePropagation();e.preventDefault();if(a==='reset')alert('Cloud-Lernstand wird zum Schutz anderer Geräte nicht lokal zurückgesetzt.');else if(a==='ai'){if(staff())newLesson();}else portal();}},true);
 window.addEventListener('online',()=>{if(current&&token)sync().catch(e=>message(e.message));});
 window.addEventListener('beforeunload',e=>{if(current&&cache.pending.length){e.preventDefault();e.returnValue='';}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&current&&token)sync().catch(e=>message(e.message));});
 drawBar();
})();
