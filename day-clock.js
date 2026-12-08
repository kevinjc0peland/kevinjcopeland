/* ---------- day clock (added Dec 8, 2026): punch in, punch out, day miles and earnings, $ per mile ---------- */
(function(){
"use strict";
function el(id){return document.getElementById(id);}
const money=n=>'$'+(Number(n)||0).toFixed(2);
function num(v){const n=parseFloat(v);return isNaN(n)?null:n;}
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmtDay(s){const p=s.split('-');return new Date(+p[0],p[1]-1,p[2]).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});}
function dayHrs(e){if(!e.inTime||!e.outTime)return null;const a=e.inTime.split(':').map(Number),b=e.outTime.split(':').map(Number);let d=(b[0]*60+b[1])-(a[0]*60+a[1]);if(d<=0)d+=1440;return d/60;}

const KEY='kcllc_dayclock';
function loadAll(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return[];}}
function saveAll(a){try{localStorage.setItem(KEY,JSON.stringify(a));}catch(e){}}
function getDay(k){return loadAll().find(x=>x.date===k)||null;}
function putDay(d){const a=loadAll();const i=a.findIndex(x=>x.date===d.date);if(i>=0)a[i]=d;else a.push(d);saveAll(a);}

let today=null;

const SECTION_HTML=
'<section class="view" id="v-clock">'+
'<h2 class="sec anton">Day clock</h2>'+
'<div class="card">'+
  '<div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">'+
    '<button class="btn" id="punchBtn" type="button">Punch in</button>'+
    '<span id="clockStatus" style="font-size:12px; color:#5A6B80;">day not started yet</span>'+
  '</div>'+
  '<div class="row2">'+
    '<div><label>Miles driven today</label><input type="number" id="c-miles" step="0.1" min="0" placeholder="0.0"></div>'+
    '<div><label>Earned today $</label><input type="number" id="c-earn" step="0.01" min="0" placeholder="0.00"></div>'+
  '</div>'+
  '<div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">'+
    '<button class="btn ghost small" id="pullDay" type="button">Pull today\'s jobs</button>'+
    '<button class="btn" id="cSaveBtn" type="button">Save the day</button>'+
  '</div>'+
  '<div class="note">Punch in when your day starts, punch out when it ends. Type the day\'s miles and pay, or pull them off the jobs you logged, and the clock does the math: hours on the clock, dollars per mile, dollars per hour.</div>'+
'</div>'+
'<div class="tot" id="clockTot"></div>'+
'<div id="clockList"></div>'+
'<div class="note">The day clock log lives on this device.</div>'+
'</section>';

function inject(){
  const nav=document.querySelector('nav');
  const todayBtn=nav.querySelector('button[data-v="today"]');
  const b=document.createElement('button');
  b.type='button';b.dataset.v='clock';b.textContent='Day clock';
  b.onclick=()=>{nav.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('on'));
    const s=el('v-clock');if(s)s.classList.add('on');
    refreshClock();};
  todayBtn.insertAdjacentElement('afterend',b);
  const month=el('v-month');
  month.insertAdjacentHTML('beforebegin',SECTION_HTML);
  el('punchBtn').onclick=punch;
  el('cSaveBtn').onclick=saveDay;
  el('pullDay').onclick=pullJobs;
  ['c-miles','c-earn'].forEach(id=>{el(id).addEventListener('input',drawTot);});
}

function refreshClock(){
  const t=todayKey();
  today=getDay(t)||{date:t,inTime:null,outTime:null,miles:null,earned:null};
  const btn=el('punchBtn'),st=el('clockStatus');
  if(!today.inTime){btn.textContent='Punch in';btn.style.display='inline-block';st.textContent='day not started yet';}
  else if(!today.outTime){btn.textContent='Punch out';btn.style.display='inline-block';st.textContent='punched in at '+today.inTime;}
  else{btn.style.display='none';st.textContent='day closed: '+today.inTime+' to '+today.outTime;}
  if(today.miles!=null&&el('c-miles').value==='')el('c-miles').value=today.miles;
  if(today.earned!=null&&el('c-earn').value==='')el('c-earn').value=today.earned;
  drawTot();drawList();
}
function drawTot(){
  if(!el('clockTot'))return;
  const h=dayHrs(today),mi=num(el('c-miles').value),en=num(el('c-earn').value);
  const perMi=(en!=null&&mi>0)?en/mi:null,perH=(en!=null&&h>0)?en/h:null;
  const card=(n,l)=>'<div class="t"><div class="n">'+n+'</div><div class="l">'+l+'</div></div>';
  el('clockTot').innerHTML=
    card(en!=null?money(en):'&mdash;','earned today')+
    card(mi!=null?mi.toFixed(1)+' mi':'&mdash;','miles')+
    card(h!=null?h.toFixed(1)+' h':'&mdash;','on the clock')+
    card(perMi!=null?money(perMi):'&mdash;','per mile')+
    card(perH!=null?money(perH):'&mdash;','per hour');
}
function drawList(){
  const box=el('clockList');if(!box)return;
  const a=loadAll().slice().sort((x,y)=>y.date.localeCompare(x.date));
  box.innerHTML=a.length?a.map(e=>{
    const h=dayHrs(e);const perMi=(e.earned!=null&&e.miles>0)?e.earned/e.miles:null;
    return '<div class="entry"><div class="top"><span class="pf">'+fmtDay(e.date)+'</span><span class="amt">'+(perMi!=null?money(perMi):'')+'</span></div>'+
    '<div class="meta">'+[e.inTime&&e.outTime?e.inTime+' to '+e.outTime:(e.inTime?'punched in '+e.inTime:null),h?h.toFixed(1)+' hrs':null,e.miles!=null?e.miles+' mi':null,e.earned!=null?money(e.earned):null].filter(Boolean).join(' &middot; ')+'</div>'+
    '<div class="acts"><button class="btn ghost small" data-day="'+e.date+'">Delete</button></div></div>';
  }).join(''):'<div class="empty">No days on the clock yet. Punch in to start one.</div>';
  box.querySelectorAll('button[data-day]').forEach(b=>{b.onclick=()=>{if(!confirm('Delete this day from the clock log?'))return;saveAll(loadAll().filter(x=>x.date!==b.dataset.day));refreshClock();};});
}
function punch(){
  if(!today.inTime){today.inTime=nowHM();putDay(today);}
  else if(!today.outTime){today.outTime=nowHM();putDay(today);}
  refreshClock();
}
function saveDay(){
  const mi=num(el('c-miles').value),en=num(el('c-earn').value);
  if(mi==null&&en==null){el('clockStatus').textContent='Type the miles or the earnings first.';return;}
  today.miles=mi;today.earned=en;putDay(today);refreshClock();
}
function pullJobs(){
  const t=todayKey();
  try{
    const list=allEntries();
    const js=list.filter(e=>e.date===t);
    if(!js.length){el('clockStatus').textContent='Nothing logged yet today. Type the numbers in.';return;}
    let en=0,mi=0;
    js.forEach(e=>{const xs=e.stops||[];en+=(e.earn||0)+xs.reduce((a,s)=>a+(s.earn||0),0);mi+=(e.miles||0)+xs.reduce((a,s)=>a+(s.miles||0),0);});
    if(en){el('c-earn').value=en.toFixed(2);el('c-earn').classList.add('filled');}
    if(mi){el('c-miles').value=mi.toFixed(1);el('c-miles').classList.add('filled');}
    el('clockStatus').textContent='Pulled off today\'s '+js.length+' job'+(js.length>1?'s':'')+': '+money(en)+' and '+mi.toFixed(1)+' mi.';
    drawTot();
  }catch(e){el('clockStatus').textContent='Could not read the jobs. Type the numbers in.';}
}

inject();
refreshClock();
})();
