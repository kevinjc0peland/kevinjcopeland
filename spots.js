/* ---------- spots.js (added Dec 12 2026) ----------
   1. Reports > Weekly now takes any start and finish date (12/16 to 12/20 counts).
   2. Log a job: "Save spot" keeps a pickup location, and the business name
      field searches saved spots plus past jobs and fills the address in. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};

/* ---- weekly report: custom start and finish ---- */
function fmtD(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function weekBounds(ds){var d=new Date(ds+'T12:00:00');var dow=(d.getDay()+6)%7;var a=new Date(d);a.setDate(d.getDate()-dow);var b=new Date(a);b.setDate(a.getDate()+6);return [fmtD(a),fmtD(b)];}

rangeFilter=function(range,list){
  var t=todayStr();
  if(range==='day'){var d=($('rDay')&&$('rDay').value)||t;return list.filter(function(e){return e.date===d;});}
  if(range==='week'){
    var rf=$('rFrom')&&$('rFrom').value,rt=$('rTo')&&$('rTo').value;
    if(rf&&rt){var a2=rf<rt?rf:rt,b2=rf<rt?rt:rf;return list.filter(function(e){return e.date>=a2&&e.date<=b2;});}
    var wb=weekBounds(t);
    return list.filter(function(e){return e.date>=wb[0]&&e.date<=wb[1];});
  }
  if(range==='month')return list.filter(function(e){return e.date.slice(0,7)===t.slice(0,7);});
  if(range==='year')return list.filter(function(e){return e.date.slice(0,4)===t.slice(0,4);});
  return list.slice();
};

syncDayCard=function(){
  var r=$('rRange').value;
  var c=$('rDayCard');if(c)c.style.display=r==='day'?'block':'none';
  if(r==='day'&&$('rDay')&&!$('rDay').value)$('rDay').value=todayStr();
  var w=$('rWeekCard');if(w)w.style.display=r==='week'?'block':'none';
  if(r==='week'&&$('rFrom')&&$('rTo')&&!$('rFrom').value&&!$('rTo').value){var wb=weekBounds(todayStr());$('rFrom').value=wb[0];$('rTo').value=wb[1];}
};

(function buildRangeUI(){
  var sel=$('rRange');
  if(sel){var wk=sel.querySelector('option[value="week"]');if(wk)wk.textContent='Weekly — set start and finish';}
  var dayCard=$('rDayCard');
  if(dayCard&&!$('rWeekCard')){
    var card=document.createElement('div');card.className='card';card.id='rWeekCard';card.style.display='none';
    card.innerHTML='<div class="row2"><div><label>Start</label><input type="date" id="rFrom"></div><div><label>Finish</label><input type="date" id="rTo"></div></div><div class="note">Set any start and finish — 12/16 to 12/20 counts. Both days are included.</div>';
    dayCard.insertAdjacentElement('afterend',card);
  }
  if($('rFrom'))$('rFrom').addEventListener('change',function(){if(typeof renderReports==='function')renderReports();});
  if($('rTo'))$('rTo').addEventListener('change',function(){if(typeof renderReports==='function')renderReports();});
  if(typeof syncDayCard==='function')syncDayCard();
})();

(function buildSpotUI(){
  var biz=$('f-biz');if(!biz)return;
  if(!$('saveSpotBtn')){
    var btn=document.createElement('button');btn.type='button';btn.className='btn ghost small';btn.id='saveSpotBtn';btn.textContent='Save spot';btn.style.whiteSpace='nowrap';
    var row=document.createElement('div');row.style.display='flex';row.style.gap='6px';
    biz.parentNode.insertBefore(row,biz);
    row.appendChild(biz);row.appendChild(btn);
    var dl=document.createElement('datalist');dl.id='bizList';
    row.insertAdjacentElement('afterend',dl);
    biz.setAttribute('list','bizList');
  }
})();

/* ---- saved spots: save a pickup location once, the name fills the address next time ---- */
var spotCache=[];
function ensureLoc(){return new Promise(function(res){
  if(db&&db.objectStoreNames&&db.objectStoreNames.contains('locations'))return res(true);
  try{if(db)db.close();}catch(e){}
  var r=indexedDB.open('kcllc_gig_ledger',2);
  r.onupgradeneeded=function(){var s=r.result;
    if(!s.objectStoreNames.contains('entries'))s.createObjectStore('entries',{keyPath:'id',autoIncrement:true});
    if(!s.objectStoreNames.contains('locations'))s.createObjectStore('locations',{keyPath:'id',autoIncrement:true});};
  r.onsuccess=function(){db=r.result;res(true);};
  r.onerror=function(){res(false);};
  r.onblocked=function(){res(false);};
});}
function locTx(mode){return db.transaction('locations',mode).objectStore('locations');}
function allSpots(){if(!db)return Promise.resolve([]);return new Promise(function(res){var q;try{q=locTx('readonly').getAll();}catch(e){return res([]);}q.onsuccess=function(){res(q.result||[]);};q.onerror=function(){res([]);};});}
function putSpot(s){return new Promise(function(res,rej){var q=locTx('readwrite').put(s);q.onsuccess=function(){res(q.result);};q.onerror=function(){rej(q.error);};});}
function loadSpots(){
  var iv=setInterval(function(){
    if(!db)return;
    clearInterval(iv);
    ensureLoc().then(function(ok){if(!ok)return;allSpots().then(function(l){spotCache=l||[];buildBizList();});});
  },250);
}
function spotAddr(s){return [s.addr,s.suite,s.city,s.state,s.zip].filter(Boolean).join(', ');}
function buildBizList(){
  var dl=$('bizList');if(!dl)return;
  var typed=($('f-biz').value||'').trim().toLowerCase();
  var seen={},opts=[];
  var add=function(b,a){var k=(b||'').toLowerCase();if(!b||seen[k])return;seen[k]=1;opts.push('<option value="'+String(b).replace(/"/g,'&quot;')+'">'+(a?('&mdash; '+a):'')+'</option>');};
  spotCache.forEach(function(s){if(typed.length<2||s.biz.toLowerCase().indexOf(typed)>=0)add(s.biz,spotAddr(s));});
  allEntries().then(function(list){
    (list||[]).forEach(function(e){if(e.biz&&(typed.length<2||e.biz.toLowerCase().indexOf(typed)>=0))add(e.biz,spotAddr(e));});
    dl.innerHTML=opts.slice(0,80).join('');
  });
}
$('f-biz').addEventListener('input',buildBizList);
$('f-biz').addEventListener('change',function(){
  var v=($('f-biz').value||'').trim().toLowerCase();if(!v)return;
  var hit=spotCache.find(function(s){return s.biz.toLowerCase()===v;});
  var fill=function(h){['addr','suite','city','zip'].forEach(function(k){if(!$('f-'+k).value.trim())$('f-'+k).value=h[k]||'';});if(!$('f-state').value)$('f-state').value=h.state||'';};
  if(hit){fill(hit);return;}
  allEntries().then(function(list){var m=(list||[]).find(function(e){return e.biz&&e.biz.toLowerCase()===v;});if(m)fill(m);});
});
$('saveSpotBtn').onclick=function(){
  var s={biz:$('f-biz').value.trim(),addr:$('f-addr').value.trim(),suite:$('f-suite').value.trim(),city:$('f-city').value.trim(),state:$('f-state').value,zip:$('f-zip').value.trim()};
  if(!s.biz){$('oStatus').textContent='Put the business name in first — the spot saves under its name.';return;}
  ensureLoc().then(function(ok){if(!ok){$('oStatus').textContent='Could not open the saved-spots drawer. Try again in a second.';return;}
    var dupe=spotCache.find(function(x){return x.biz.toLowerCase()===s.biz.toLowerCase();});
    if(dupe)s.id=dupe.id;
    putSpot(s).then(function(){return allSpots();}).then(function(l){spotCache=l||[];buildBizList();$('oStatus').textContent='Spot saved. Next job, type the name and the address fills itself in.';});
  });
};
loadSpots();
})();
