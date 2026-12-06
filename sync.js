/* ---------- GIG LEDGER multi-device sync (loads last) ----------
   Username + passcode sign-in, backed by the private sync service on
   Kevin's own Google Drive. Nothing already on this device is thrown
   away: the first sync marks every entry and receipt here as unsent,
   pushes them up, then pulls the other device's data and merges. */
(function(){
"use strict";
var SYNC_URL='https://script.google.com/macros/s/AKfycbwSRA5eAS8AALWlHZCrWG23wJO1y0wtf6HPXLgofYJa3xsIV_w2P7y6FoCBIvdthAnI/exec';
var LS_USER='kg_sync_user',LS_PASS='kg_sync_pass',LS_DEL='kg_sync_del',LS_DIRTY='kg_sync_del_dirty';
function creds(){try{return{u:localStorage.getItem(LS_USER)||'',p:localStorage.getItem(LS_PASS)||''};}catch(e){return{u:'',p:''};}}
function saveCreds(u,p){try{localStorage.setItem(LS_USER,u);localStorage.setItem(LS_PASS,p);}catch(e){}}
function delLog(){try{return JSON.parse(localStorage.getItem(LS_DEL)||'[]');}catch(e){return [];}}
function logDel(kind,id){try{var d=delLog(),k=kind+String(id);if(d.indexOf(k)===-1){d.push(k);localStorage.setItem(LS_DEL,JSON.stringify(d));}}catch(e){}}
function dirtyMap(){try{return JSON.parse(localStorage.getItem(LS_DIRTY)||'{}');}catch(e){return{};}}
function markDirty(id){try{var d=dirtyMap();d[String(id)]=1;localStorage.setItem(LS_DIRTY,JSON.stringify(d));}catch(e){}}
var syncT=null;
function syncSoon(){if(syncT)clearTimeout(syncT);syncT=setTimeout(syncAll,2500);}
async function syncCall(payload){var r=await fetch(SYNC_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)});return r.json();}
function openSyncExp(){return new Promise(function(res,rej){var r=indexedDB.open('kcllc_expenses',1);r.onupgradeneeded=function(){r.result.createObjectStore('expenses',{keyPath:'id',autoIncrement:true});};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
function idbPut(store,e){return new Promise(function(res,rej){var q=store.put(e);q.onsuccess=function(){res();};q.onerror=function(){rej(q.error);};});}
function idbDel(store,id){return new Promise(function(res){store.delete(id).onsuccess=function(){res();};});}
function idbAll(store){return new Promise(function(res){var q=store.getAll();q.onsuccess=function(){res(q.result||[]);};});}
function setSyncLine(t){var el=document.getElementById('syncLine');if(el)el.textContent=t;}
function whenDb(fn){var n=0;(function chk(){if(typeof db!=='undefined'&&db){fn();}else if(n++<50){setTimeout(chk,200);}})();}
async function syncAll(){
  var c=creds();if(!c.u||!c.p)return;
  if(window.navigator.onLine===false){setSyncLine('sync waiting for signal — it catches up on your next save');return;}
  try{
    var x2=await openSyncExp();
    /* first run of sync on a device: everything already here counts as unsent */
    var dmap=null;
    try{dmap=JSON.parse(localStorage.getItem(LS_DIRTY)||'null');}catch(e){dmap=null;}
    if(dmap===null){
      dmap={};
      (await allEntries()).forEach(function(e){dmap[String(e.id)]=1;});
      (await idbAll(x2.transaction('expenses','readonly').objectStore('expenses'))).forEach(function(e){dmap[String(e.id)]=1;});
      try{localStorage.setItem(LS_DIRTY,JSON.stringify(dmap));}catch(e){}
    }
    var r=await syncCall({action:'get',username:c.u,passcode:c.p});
    if(r&&r.error&&/No account with that username/.test(r.error)){
      await syncCall({action:'signup',username:c.u,passcode:c.p});
      r=await syncCall({action:'get',username:c.u,passcode:c.p});
    }
    if(!r||r.ok!==true){setSyncLine('sync trouble: '+((r&&r.error)||'no reply'));return;}
    var all=(r.entries||[]).filter(function(e){return e&&e.id!=null;});
    var sJobs=all.filter(function(e){return e.t!=='x';}),sExp=all.filter(function(e){return e.t==='x';});
    var myDel=delLog(),known={},i;
    myDel.forEach(function(k){known[k]=1;});
    (r.deleted||[]).forEach(function(k){if(!known[k]){known[k]=1;myDel.push(k);}});
    var dead={};myDel.forEach(function(k){dead[k]=1;});
    var localJobs={};(await allEntries()).forEach(function(e){localJobs[String(e.id)]=e;});
    var localExp={};(await idbAll(x2.transaction('expenses','readonly').objectStore('expenses'))).forEach(function(e){localExp[String(e.id)]=e;});
    for(i=0;i<sJobs.length;i++){var e=sJobs[i],k=String(e.id);if(dead['j'+k])continue;var cur=localJobs[k];
      if(!cur||(e.created||0)>=(cur.created||0)){await idbPut(db.transaction('entries','readwrite').objectStore('entries'),e);localJobs[k]=e;}}
    for(i=0;i<sExp.length;i++){var xe=sExp[i],k2=String(xe.id);if(dead['x'+k2])continue;var se=Object.assign({},xe);delete se.t;var cur2=localExp[k2];
      if(!cur2||(xe.created||0)>=(cur2.created||0)){await idbPut(x2.transaction('expenses','readwrite').objectStore('expenses'),se);localExp[k2]=se;}}
    for(i=0;i<myDel.length;i++){var kk=myDel[i],kind=kk.charAt(0),id=kk.slice(1),n=Number(id);
      if(kind==='j'&&(localJobs[id]||localJobs[String(n)]))await idbDel(db.transaction('entries','readwrite').objectStore('entries'),isNaN(n)?id:n);
      if(kind==='x'&&(localExp[id]||localExp[String(n)]))await idbDel(x2.transaction('expenses','readwrite').objectStore('expenses'),isNaN(n)?id:n);}
    try{localStorage.setItem(LS_DEL,JSON.stringify(myDel.slice(-3000)));}catch(e){}
    var sendJobs=(await allEntries()).filter(function(e){return dmap[String(e.id)];});
    var sendExp=(await idbAll(x2.transaction('expenses','readonly').objectStore('expenses'))).filter(function(e){return dmap[String(e.id)];});
    var payload=sendJobs.map(function(e){return Object.assign({},e);}).concat(sendExp.map(function(e){return Object.assign({t:'x'},e);}));
    var pr=await syncCall({action:'put',username:c.u,passcode:c.p,entries:payload,deleted:myDel});
    if(pr&&pr.ok){
      try{localStorage.setItem(LS_DIRTY,'{}');}catch(e){}
      var d=new Date();
      setSyncLine('synced '+d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+' · '+Object.keys(localJobs).length+' jobs · '+Object.keys(localExp).length+' receipts');
    }else setSyncLine('sync trouble: '+((pr&&pr.error)||'no reply'));
    if(typeof render==='function'){try{render();}catch(e){}}
    try{if(xdb&&typeof renderExpenses==='function'){renderExpenses();renderReports();renderPayroll();renderWeek();}}catch(e){}
  }catch(err){setSyncLine('sync waiting for signal — it catches up on your next save');}
}
/* --- gate: username field + the new handler --- */
var pw1=document.getElementById('pw1');
var gu=document.getElementById('gateUser');
if(!gu&&pw1&&pw1.parentNode){
  gu=document.createElement('input');
  gu.id='gateUser';gu.type='text';gu.spellcheck=false;gu.autocapitalize='none';
  gu.placeholder='Username';
  pw1.parentNode.insertBefore(gu,pw1);
}
var c0=creds();if(gu&&c0.u&&!gu.value)gu.value=c0.u;
if(gu)gu.addEventListener('keydown',function(ev){if(ev.key==='Enter')document.getElementById('gateBtn').click();});
var hasLocal=false;try{hasLocal=!!localStorage.getItem('kg_pass_hash');}catch(e){}
var gm=document.getElementById('gateMsg');
if(gm)gm.textContent=hasLocal
  ?'Private Kevin Copeland LLC page. Enter your username and passcode to pull the numbers up.'
  :'First time here. Pick a username and a passcode — they sign you in on every device.';
function sha256(txt){return crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt)).then(function(b){return Array.prototype.map.call(new Uint8Array(b),function(x){return x.toString(16).padStart(2,'0');}).join('');});}
function hideGate(){var g=document.getElementById('gate');if(g)g.style.display='none';boot();}
var gbtn=document.getElementById('gateBtn');
if(gbtn&&pw1&&gu)gbtn.onclick=async function(){
  var a=pw1.value,u=gu.value.trim().toLowerCase(),e=document.getElementById('gateErr');
  if(!u){e.textContent='Pick a username first — it signs you in on every device.';return;}
  if(!/^[a-z0-9_.\-]{3,24}$/.test(u)){e.textContent='Username: 3-24 letters, numbers, dots, dashes or underscores.';return;}
  if(!a){e.textContent='Type a passcode.';return;}
  if(!hasLocal){
    var b=document.getElementById('pw2').value;
    if(a!==b){e.textContent='The two do not match. Try again.';return;}
    e.textContent='Setting up sync…';
    var msg='';
    try{
      var s=await syncCall({action:'signup',username:u,passcode:a});
      if(s&&s.ok)saveCreds(u,a);
      else if(s&&/already created/.test(s.error||'')){
        var l=await syncCall({action:'login',username:u,passcode:a});
        if(l&&l.ok)saveCreds(u,a);
        else msg='That username is already on the sync and that passcode does not match it. Try another username or that account\u2019s passcode.';
      }
      else if(s&&s.error)msg=s.error;
    }catch(err){saveCreds(u,a);/* no signal: the device still sets up, sync catches up later */}
    if(msg){e.textContent=msg;return;}
    try{localStorage.setItem('kg_pass_hash',await sha256(a));}catch(e){}
    try{sessionStorage.setItem('kg_unlock','1');}catch(e){}
    hideGate();
  }else{
    if(await sha256(a)!==localStorage.getItem('kg_pass_hash')){e.textContent='That is not it. Try again.';return;}
    try{sessionStorage.setItem('kg_unlock','1');}catch(e){}
    var c=creds();
    if(!c.u||c.u!==u){
      try{
        var l2=await syncCall({action:'login',username:u,passcode:a});
        if(l2&&l2.ok)saveCreds(u,a);
        else if(l2&&l2.error&&/No account with that username/.test(l2.error)){
          var s2=await syncCall({action:'signup',username:u,passcode:a});
          if(s2&&s2.ok)saveCreds(u,a);
          else e.textContent='Unlocked. Sync note: '+((s2&&s2.error)||'could not reach the sync.');
        }
        else if(l2&&l2.error)e.textContent='Unlocked. Sync note: '+l2.error;
      }catch(err){}
    }
    hideGate();
  }
};
/* --- All data tab: note + live sync line --- */
var allSec=document.getElementById('v-all');
if(allSec){
  var notes=allSec.querySelectorAll('.note');
  if(notes.length){
    notes[0].textContent='Your numbers live in this browser and sync to your private Google Drive with your username and passcode — sign in on the next phone and the ledger follows you. Export a CSV or JSON backup now and then anyway.';
    var sl=document.createElement('div');sl.className='note';sl.id='syncLine';
    notes[0].parentNode.insertBefore(sl,notes[0].nextSibling);
  }
}
/* --- hook the existing save/delete paths (rebind the globals) --- */
if(typeof boot==='function'){var _boot=boot;boot=function(){_boot();whenDb(syncAll);};}
if(typeof putEntry==='function'){var _putEntry=putEntry;putEntry=function(e){markDirty(e&&e.id);return _putEntry(e);};}
if(typeof delEntry==='function'){var _delEntry=delEntry;delEntry=function(id){logDel('j',id);var p=_delEntry(id);p.then(function(){syncSoon();});return p;};}
if(typeof putExpense==='function'){var _putExpense=putExpense;putExpense=function(e){markDirty(e&&e.id);return _putExpense(e);};}
if(typeof delExpense==='function'){var _delExpense=delExpense;delExpense=function(id){logDel('x',id);var p=_delExpense(id);p.then(function(){syncSoon();});return p;};}
/* page reloaded with the session still open: stats.js already booted, sync once now */
try{if(sessionStorage.getItem('kg_unlock')==='1')setTimeout(function(){whenDb(syncAll);},800);}catch(e){}
})();