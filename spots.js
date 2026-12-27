/* THE GIG LEDGER spots.js v7 (Dec 13 2026) - hours shown as hours.minutes (1.10 = 1h 10m), minutes never past .59; $/hr math unchanged. Built by Fo for Kevin Copeland LLC. */
(function(){"use strict";var $=function(id){return document.getElementById(id);};openDB=function(){return new Promise(function(res,rej){var r=indexedDB.open('kcllc_gig_ledger');r.onupgradeneeded=function(){var s=r.result;if(!s.objectStoreNames.contains('entries'))s.createObjectStore('entries',{keyPath:'id',autoIncrement:true});};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});};function fmtD(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function weekBounds(ds){var d=new Date(ds+'T12:00:00');var dow=(d.getDay()+6)%7;var a=new Date(d);a.setDate(d.getDate()-dow);var b=new Date(a);b.setDate(a.getDate()+6);return[fmtD(a),fmtD(b)];}
rangeFilter=function(range,list){var t=todayStr();if(range==='day'){var d=($('rDay')&&$('rDay').value)||t;return list.filter(function(e){return e.date===d;});}
if(range==='week'){var rf=$('rFrom')&&$('rFrom').value,rt=$('rTo')&&$('rTo').value;if(rf&&rt){var a2=rf<rt?rf:rt,b2=rf<rt?rt:rf;return list.filter(function(e){return e.date>=a2&&e.date<=b2;});}
var wb=weekBounds(t);return list.filter(function(e){return e.date>=wb[0]&&e.date<=wb[1];});}
if(range==='month'){var mv=($('rMonth')&&$('rMonth').value)||t.slice(0,7);return list.filter(function(e){return e.date.slice(0,7)===mv;});}
if(range==='year')return list.filter(function(e){return e.date.slice(0,4)===t.slice(0,4);});return list.slice();};syncDayCard=function(){var r=$('rRange').value;var c=$('rDayCard');if(c)c.style.display=r==='day'?'block':'none';if(r==='day'&&$('rDay')&&!$('rDay').value)$('rDay').value=todayStr();var w=$('rWeekCard');if(w)w.style.display=r==='week'?'block':'none';if(r==='week'&&$('rFrom')&&$('rTo')&&!$('rFrom').value&&!$('rTo').value){var wb=weekBounds(todayStr());$('rFrom').value=wb[0];$('rTo').value=wb[1];}
var m=$('rMonthCard');if(m)m.style.display=r==='month'?'block':'none';if(r==='month'&&$('rMonth')&&!$('rMonth').value)$('rMonth').value=todayStr().slice(0,7);};(function buildRangeUI(){var sel=$('rRange');if(sel){var wk=sel.querySelector('option[value="week"]');if(wk)wk.textContent='Weekly — set start and finish';var mo=sel.querySelector('option[value="month"]');if(mo)mo.textContent='Monthly — pick month and year';}
var dayCard=$('rDayCard');if(dayCard&&!$('rWeekCard')){var card=document.createElement('div');card.className='card';card.id='rWeekCard';card.style.display='none';card.innerHTML='<div class="row2"><div><label>Start</label><input type="date" id="rFrom"></div><div><label>Finish</label><input type="date" id="rTo"></div></div><div class="note">Set any start and finish — 12/16 to 12/20 counts. Both days are included.</div>';dayCard.insertAdjacentElement('afterend',card);}
if(dayCard&&!$('rMonthCard')){var mc=document.createElement('div');mc.className='card';mc.id='rMonthCard';mc.style.display='none';mc.innerHTML='<div class="row2"><div><label>Month</label><input type="month" id="rMonth"></div></div><div class="note">Pick any month and year — the report runs that whole month.</div>';dayCard.insertAdjacentElement('afterend',mc);}
if($('rFrom'))$('rFrom').addEventListener('change',function(){if(typeof renderReports==='function')renderReports();});if($('rTo'))$('rTo').addEventListener('change',function(){if(typeof renderReports==='function')renderReports();});if($('rMonth'))$('rMonth').addEventListener('change',function(){if(typeof renderReports==='function')renderReports();});if(typeof syncDayCard==='function')syncDayCard();})();(function buildSpotUI(){var biz=$('f-biz');if(!biz)return;if(!$('saveSpotBtn')){var btn=document.createElement('button');btn.type='button';btn.className='btn ghost small';btn.id='saveSpotBtn';btn.textContent='Save spot';btn.style.whiteSpace='nowrap';var row=document.createElement('div');row.style.display='flex';row.style.gap='6px';biz.parentNode.insertBefore(row,biz);row.appendChild(biz);row.appendChild(btn);var dl=document.createElement('datalist');dl.id='bizList';row.insertAdjacentElement('afterend',dl);biz.setAttribute('list','bizList');}})();var SPOTS_KEY='kg_spots';function readSpots(){try{var l=JSON.parse(localStorage.getItem(SPOTS_KEY)||'[]');return Array.isArray(l)?l:[];}catch(e){return[];}}
function writeSpots(l){try{localStorage.setItem(SPOTS_KEY,JSON.stringify(l));}catch(e){}}
var spotCache=readSpots();function loadSpots(){spotCache=readSpots();buildBizList();}
function spotAddr(s){return[s.addr,s.suite,s.city,s.state,s.zip].filter(Boolean).join(', ');}
function buildBizList(){var dl=$('bizList');if(!dl)return;var typed=($('f-biz').value||'').trim().toLowerCase();var seen={},opts=[];var add=function(b,a){var k=(b||'').toLowerCase();if(!b||seen[k])return;seen[k]=1;opts.push('<option value="'+String(b).replace(/"/g,'&quot;')+'">'+(a?('&mdash; '+a):'')+'</option>');};spotCache.forEach(function(s){if(typed.length<2||(s.biz||'').toLowerCase().indexOf(typed)>=0)add(s.biz,spotAddr(s));});allEntries().then(function(list){(list||[]).forEach(function(e){if(e.biz&&(typed.length<2||e.biz.toLowerCase().indexOf(typed)>=0))add(e.biz,spotAddr(e));});dl.innerHTML=opts.slice(0,80).join('');});}
$('f-biz').addEventListener('input',buildBizList);$('f-biz').addEventListener('change',function(){var v=($('f-biz').value||'').trim().toLowerCase();if(!v)return;var hit=spotCache.find(function(s){return(s.biz||'').toLowerCase()===v;});var fill=function(h){['addr','suite','city','zip'].forEach(function(k){if(!$('f-'+k).value.trim())$('f-'+k).value=h[k]||'';});if(!$('f-state').value)$('f-state').value=h.state||'';if($('f-center')&&!$('f-center').value.trim())$('f-center').value=h.center||'';};if(hit){fill(hit);return;}
allEntries().then(function(list){var m=(list||[]).find(function(e){return e.biz&&e.biz.toLowerCase()===v;});if(m)fill(m);});});$('saveSpotBtn').onclick=function(){var s={biz:$('f-biz').value.trim(),addr:$('f-addr').value.trim(),suite:$('f-suite').value.trim(),city:$('f-city').value.trim(),state:$('f-state').value,zip:$('f-zip').value.trim(),center:(($('f-center')||{value:''}).value||'').trim()};if(!s.biz){$('oStatus').textContent='Put the business name in first — the spot saves under its name.';return;}
var l=readSpots(),dupe=null;for(var i=0;i<l.length;i++){if((l[i].biz||'').toLowerCase()===s.biz.toLowerCase()){dupe=l[i];break;}}
if(dupe){s.id=dupe.id;l=l.map(function(x){return x.id===dupe.id?s:x;});}
else{s.id=Date.now();l.push(s);}
writeSpots(l);spotCache=l;buildBizList();$('oStatus').textContent='Spot saved. Next job, type the name and the address fills itself in.';};var CENTERS_KEY='kg_centers';function readCenters(){try{var l=JSON.parse(localStorage.getItem(CENTERS_KEY)||'[]');return Array.isArray(l)?l:[];}catch(e){return[];}}
function writeCenters(l){try{localStorage.setItem(CENTERS_KEY,JSON.stringify(l));}catch(e){}}
function buildCenterUI(){var sb=$('shopBtn');if(!sb||$('f-center'))return;var row=sb.parentNode;row.insertAdjacentHTML('afterend','<label>Shopping center name</label><input type="text" id="f-center" placeholder="e.g. Crossroads Plaza" autocomplete="off"><datalist id="centerList"></datalist>');$('f-center').setAttribute('list','centerList');$('f-center').addEventListener('input',buildCenterList);}
function buildCenterList(){var dl=$('centerList');if(!dl||!$('f-center'))return;var typed=($('f-center').value||'').trim().toLowerCase();var seen={},opts=[];var add=function(n){n=(n||'').trim();if(!n)return;var k=n.toLowerCase();if(seen[k])return;seen[k]=1;opts.push('<option value="'+String(n).replace(/"/g,'&quot;')+'">');};readCenters().forEach(add);spotCache.forEach(function(sp){if(sp.center&&(!typed||(sp.center||'').toLowerCase().indexOf(typed)>=0))add(sp.center);});if(typeof allEntries==='function')allEntries().then(function(list){(list||[]).forEach(function(e){if(e.center&&(!typed||e.center.toLowerCase().indexOf(typed)>=0))add(e.center);});dl.innerHTML=opts.slice(0,80).join('');});}
function addCenter(n){n=(n||'').trim();if(!n)return;var l=readCenters(),k=n.toLowerCase();for(var i=0;i<l.length;i++){if((l[i]||'').toLowerCase()===k)return;}l.unshift(n);if(l.length>120)l=l.slice(0,120);writeCenters(l);buildCenterList();}
window.__foSave=0;if($('saveBtn'))$('saveBtn').addEventListener('pointerdown',function(){window.__foSave=Date.now();});if(typeof putEntry==='function'){var _putEntry=putEntry;putEntry=function(e){var fresh=Date.now()-window.__foSave<3000;try{if(fresh&&$('f-center'))e.center=($('f-center').value||'').trim();if(e&&e.center)addCenter(e.center);}catch(x){}
var p=_putEntry(e);if(fresh&&p&&p.then)p.then(function(){try{if($('f-center'))$('f-center').value='';}catch(x2){}}).catch(function(){});return p;};}
if(typeof editEntry==='function'&&typeof allEntries==='function'){var _editEntry=editEntry;editEntry=function(id){var r=_editEntry(id);try{allEntries().then(function(list){var e=null;for(var i=0;i<list.length;i++){if(list[i].id===id){e=list[i];break;}}if(e&&$('f-center'))$('f-center').value=e.center||'';});}catch(x){}
return r;};}
(function(){var so=$('shopOut');if(!so)return;var mo=new MutationObserver(function(){var b=$('shopUse');if(!b||b.getAttribute('data-fo')==='1')return;var c=b.cloneNode(true);c.setAttribute('data-fo','1');b.parentNode.replaceChild(c,b);c.addEventListener('click',function(){var bEl=so.querySelector('b');var name=bEl?bEl.textContent:'';var fc=$('f-center');if(fc){fc.value=name.trim();buildCenterList();}});});mo.observe(so,{childList:true,subtree:true});})();var _pendRate=null;function patchRate(){['todayTot','monthTot','yearTot','repTot'].forEach(function(id){var el=$(id);if(!el)return;var cards=el.querySelectorAll('.t');if(!cards.length)return;var earn=null,hrsV=null,i,c,l,n,lt;for(i=0;i<cards.length;i++){c=cards[i];l=c.querySelector('.l');n=c.querySelector('.n');if(!l||!n)continue;lt=(l.textContent||'').trim();if(lt.indexOf('earned')===0)earn=parseFloat((n.textContent||'').replace(/[$,]/g,''));if(lt==='on the clock'||lt==='hours'){var hv=(n.textContent||'').replace(/[^0-9.]/g,''),hp=hv.split('.');hrsV=(hp.length>1&&hp[1].length===2)?(parseInt(hp[0],10)+parseInt(hp[1],10)/60):parseFloat(hv);}}
if(earn==null||!hrsV||isNaN(hrsV)||hrsV<=0||isNaN(earn))return;var val='$'+(earn/hrsV).toFixed(2)+'/hr';var old=el.querySelector('.t-fo-rate');if(old&&(old.querySelector('.n')||{}).textContent===val)return;if(old)old.parentNode.removeChild(old);var d=document.createElement('div');d.className='t t-fo-rate';d.innerHTML='<div class="n">'+val+'</div><div class="l">per hour</div>';el.appendChild(d);});}
(function(){var mo=new MutationObserver(function(){if(_pendRate)return;_pendRate=setTimeout(function(){_pendRate=null;try{patchRate();}catch(x){}},40);});['todayTot','monthTot','yearTot','repTot'].forEach(function(id){var el=$(id);if(el)mo.observe(el,{childList:true,subtree:true});});})();setTimeout(function(){if(typeof db==='undefined'||!db){openDB().then(function(d){db=d;if(typeof render==='function')render();loadSpots();}).catch(function(){});}},300);buildCenterUI();loadSpots();})();
/* Mobile place pickers. Sources are read only. */
(function () {
  function stored(key) {
    try { var rows = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(rows) ? rows : []; }
    catch (_) { return []; }
  }
  function install(id, label, getChoices, choose) {
    var input = document.getElementById(id);
    if (!input) return;
    input.removeAttribute('list');
    var anchor = id === 'f-biz' ? input.parentElement : input;
    var row = document.createElement('div');
    row.style.margin = '4px 0 8px';
    anchor.after(row);
    var toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'btn ghost small';
    toggle.textContent = label + ' ▾';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', id + '-choices');
    var panel = document.createElement('div');
    panel.id = id + '-choices'; panel.hidden = true;
    panel.style.cssText = 'max-height:220px;overflow:auto;margin-top:4px;background:#F7F4EC;color:#1B2A4A;border:1px solid #2875A5;border-radius:6px;font-family:Arial,sans-serif';
    row.append(toggle, panel);
    var ticket = 0;
    function close() { ++ticket; panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); }
    async function open(query) {
      var turn = ++ticket;
      panel.hidden = false; toggle.setAttribute('aria-expanded', 'true');
      panel.textContent = 'Loading saved places…';
      var jobs = [];
      try { if (typeof allEntries === 'function') jobs = await allEntries(); } catch (_) {}
      if (turn !== ticket) return;
      panel.replaceChildren();
      var seen = new Set();
      getChoices(stored('kg_spots'), jobs || []).forEach(function (value) {
        if (typeof value !== 'string') return;
        var name = value.trim(), key = name.toLowerCase();
        if (!key || seen.has(key) || !key.includes(query)) return;
        seen.add(key);
        var option = document.createElement('button');
        option.type = 'button'; option.className = 'btn ghost small';
        option.style.cssText = 'display:block;width:100%;min-height:44px;text-align:left;white-space:normal;text-transform:none;color:#1B2A4A';
        option.textContent = name;
        option.addEventListener('click', function () { input.value = name; choose(input); close(); toggle.focus(); });
        panel.append(option);
      });
      if (!seen.size) panel.textContent = query ? 'No matching saved places' : 'No saved places yet';
    }
    toggle.addEventListener('click', function () { if (panel.hidden) open(''); else close(); });
    input.addEventListener('focus', function () { open(''); });
    input.addEventListener('click', function () { if (panel.hidden) open(''); });
    input.addEventListener('input', function () { open(input.value.trim().toLowerCase()); });
    document.addEventListener('pointerdown', function (event) { if (!row.contains(event.target) && event.target !== input) close(); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !panel.hidden) { close(); if (panel.contains(document.activeElement)) toggle.focus(); } });
  }
  install('f-biz', 'Choose a business', function (spots, jobs) {
    return spots.concat(jobs, jobs.flatMap(function (job) { return job.stops || []; })).map(function (place) { return place.biz; });
  }, function (input) { input.dispatchEvent(new Event('change', { bubbles: true })); });
  install('f-center', 'Choose a shopping center', function (spots, jobs) {
    return stored('kg_centers').concat(spots.concat(jobs).map(function (place) { return place.center; }));
  }, function () {});
})();
