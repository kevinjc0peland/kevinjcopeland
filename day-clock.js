/* ---------- day clock (added Dec 8, 2026; odometer + editable times Dec 19, 2026; edit button per entry Dec 19, 2026): punch in, punch out, start/end odometer, day miles and earnings, $ per mile ---------- */
(function(){
"use strict";
function el(id){return document.getElementById(id);}
const money=n=>'$'+(Number(n)||0).toFixed(2);
function num(v){const n=parseFloat(v);return isNaN(n)?null:n;}
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmtDay(s){const p=s.split('-');return new Date(+p[0],p[1]-1,p[2]).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});}
function fmtClock(hm){if(!hm)return '';const p=hm.split(':').map(Number);const h12=(p[0]%12)||12;return h12+':'+String(p[1]).padStart(2,'0')+(p[0]<12?' AM':' PM');}
function thou(n){return Number(n).toLocaleString('en-US');}
function dayHrs(e){if(!e.inTime||!e.outTime)return null;const a=e.inTime.split(':').map(Number),b=e.outTime.split(':').map(Number);let d=(b[0]*60+b[1])-(a[0]*60+a[1]);if(d<=0)d+=1440;return d/60;}
function odoMiles(e){return (e.startMiles!=null&&e.endMiles!=null)?(e.endMiles-e.startMiles):null;}

const KEY='kcllc_dayclock';
function loadAll(){try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return[];}}
function saveAll(a){try{localStorage.setItem(KEY,JSON.stringify(a));}catch(e){}}
function getDay(k){return loadAll().find(x=>x.date===k)||null;}
function putDay(d){const a=loadAll();const i=a.findIndex(x=>x.date===d.date);if(i>=0)a[i]=d;else a.push(d);saveAll(a);}

let today=null;
let editingDate=null;

const SECTION_HTML=
'<section class="view" id="v-clock">'+
'<h2 class="sec anton">Day clock</h2>'+
'<div class="card">'+
  '<div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">'+
    '<button class="btn" id="punchBtn" type="button">Punch in</button>'+
    '<span id="clockStatus" style="font-size:12px; color:#5A6B80;">day not started yet</span>'+
  '</div>'+
  '<div class="row2">'+
    '<div><label>Start miles (odometer)</label><input type="number" id="c-odo-start" step="1" min="0" inputmode="numeric" placeholder="91125"></div>'+
    '<div><label>End miles (odometer)</label><input type="number" id="c-odo-end" step="1" min="0" inputmode="numeric" placeholder="91325"></div>'+
  '</div>'+
  '<div class="row2">'+
    '<div><label>Start time</label><input type="time" id="c-in"></div>'+
    '<div><label>End time</label><input type="time" id="c-out"></div>'+
  '</div>'+
  '<div class="row2">'+
    '<div><label>Miles driven today</label><input type="number" id="c-miles" step="0.1" min="0" placeholder="0.0"></div>'+
    '<div><label>Earned today $</label><input type="number" id="c-earn" step="0.01" min="0" placeholder="0.00"></div>'+
  '</div>'+
  '<div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">'+
    '<button class="btn ghost small" id="pullDay" type="button">Pull today\'s jobs</button>'+
    '<button class="btn" id="cSaveBtn" type="button">Save the day</button>'+
    '<button class="btn ghost small" id="cCancelBtn" type="button" style="display:none">Cancel edit</button>'+
  '</div>'+
  '<div class="note">Punch in when your day starts, punch out when it ends, or type the start and end times by hand. Type the odometer at start and at end and the clock works out the miles. Pay you type or pull off the jobs you logged, and the clock does the math: hours on the clock, dollars per mile, dollars per hour. Every day in the log has an Edit button too.</div>'+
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
  el('cCancelBtn').onclick=cancelEdit;
  ['c-miles','c-earn'].forEach(id=>{el(id).addEventListener('input',drawTot);});
  ['c-odo-start','c-odo-end'].forEach(id=>{el(id).addEventListener('input',recalcMiles);});
  ['c-in','c-out'].forEach(id=>{['input','change'].forEach(ev=>el(id).addEventListener(ev,onTimeEdit));});
}

function onTimeEdit(){
  const i=el('c-in').value||null,o=el('c-out').value||null;
  if(!today)return;
  today.inTime=i;today.outTime=o;
  if(i||o)putDay(today);
  const btn=el('punchBtn');
  if(i&&o){btn.style.display='none';el('clockStatus').textContent='day closed: '+fmtClock(i)+' to '+fmtClock(o);}
  else if(i&&!o){btn.textContent='Punch out';btn.style.display='inline-block';el('clockStatus').textContent='punched in at '+fmtClock(i);}
  drawTot();
}
function recalcMiles(){
  if(!today)return;
  const s=num(el('c-odo-start').value),e2=num(el('c-odo-end').value);
  today.startMiles=s;today.endMiles=e2;
  const st=el('clockStatus');
  if(s!=null&&e2!=null){
    if(e2>=s){
      const m=e2-s;
      el('c-miles').value=m.toFixed(1);
      today.miles=m;putDay(today);
      st.textContent='odometer math: '+thou(s)+' to '+thou(e2)+' = '+thou(m)+' mi';
    }else{
      st.textContent='end miles below start miles: double-check the odometer';
    }
  }else if(s!=null){
    st.textContent='start miles saved at '+thou(s)+'. Punch out and type the end odometer when you are home.';
    putDay(today);
  }
  drawTot();
}

function refreshClock(){
  editingDate=null;
  el('cSaveBtn').textContent='Save the day';
  el('cCancelBtn').style.display='none';
  const t=todayKey();
  today=getDay(t)||{date:t,inTime:null,outTime:null,startMiles:null,endMiles:null,miles:null,earned:null};
  const btn=el('punchBtn'),st=el('clockStatus');
  if(!today.inTime){btn.textContent='Punch in';btn.style.display='inline-block';st.textContent='day not started yet';}
  else if(!today.outTime){btn.textContent='Punch out';btn.style.display='inline-block';st.textContent='punched in at '+fmtClock(today.inTime);}
  else{btn.style.display='none';st.textContent='day closed: '+fmtClock(today.inTime)+' to '+fmtClock(today.outTime);}
  el('c-in').value=today.inTime||'';
  el('c-out').value=today.outTime||'';
  if(today.startMiles!=null)el('c-odo-start').value=today.startMiles;
  if(today.endMiles!=null)el('c-odo-end').value=today.endMiles;
  if(today.miles!=null)el('c-miles').value=today.miles;
  if(today.earned!=null)el('c-earn').value=today.earned;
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
    const h=dayHrs(e);const mi=(odoMiles(e)!=null?odoMiles(e):e.miles);const perMi=(e.earned!=null&&mi>0)?e.earned/mi:null;
    const odo=(e.startMiles!=null&&e.endMiles!=null)?(thou(e.startMiles)+'\u2192'+thou(e.endMiles)):null;
    return '<div class="entry"><div class="top"><span class="pf">'+fmtDay(e.date)+'</span><span class="amt">'+(perMi!=null?money(perMi):'')+'</span></div>'+
    '<div class="meta">'+[e.inTime&&e.outTime?fmtClock(e.inTime)+' to '+fmtClock(e.outTime):(e.inTime?'punched in '+fmtClock(e.inTime):null),h?h.toFixed(1)+' hrs':null,odo,mi!=null?thou(mi)+' mi':null,e.earned!=null?money(e.earned):null].filter(Boolean).join(' &middot; ')+'</div>'+
    '<div class="acts"><button class="btn ghost small" data-edit="'+e.date+'">Edit</button><button class="btn ghost small" data-day="'+e.date+'">Delete</button></div></div>';
  }).join(''):'<div class="empty">No days on the clock yet. Punch in to start one.</div>';
  box.querySelectorAll('button[data-edit]').forEach(b=>{b.onclick=()=>editDay(b.dataset.edit);});
  box.querySelectorAll('button[data-day]').forEach(b=>{b.onclick=()=>{if(!confirm('Delete this day from the clock log?'))return;saveAll(loadAll().filter(x=>x.date!==b.dataset.day));refreshClock();};});
}
function editDay(d){
  const rec=loadAll().find(x=>x.date===d);
  if(!rec)return;
  editingDate=d;
  today=JSON.parse(JSON.stringify(rec));
  el('c-in').value=rec.inTime||'';
  el('c-out').value=rec.outTime||'';
  el('c-odo-start').value=rec.startMiles!=null?rec.startMiles:'';
  el('c-odo-end').value=rec.endMiles!=null?rec.endMiles:'';
  el('c-miles').value=rec.miles!=null?rec.miles:'';
  el('c-earn').value=rec.earned!=null?rec.earned:'';
  el('punchBtn').style.display='none';
  el('cSaveBtn').textContent='Save changes';
  el('cCancelBtn').style.display='inline-block';
  el('clockStatus').textContent='editing '+fmtDay(d)+' — change anything and save';
  drawTot();
  try{el('v-clock').scrollIntoView({behavior:'smooth',block:'start'});}catch(e){}
}
function cancelEdit(){
  editingDate=null;
  ['c-in','c-out','c-odo-start','c-odo-end','c-miles','c-earn'].forEach(i=>el(i).value='');
  refreshClock();
}
function punch(){
  if(!today.inTime){today.inTime=nowHM();putDay(today);el('c-in').value=today.inTime;try{el('c-odo-start').focus();}catch(e){}}
  else if(!today.outTime){today.outTime=nowHM();putDay(today);el('c-out').value=today.outTime;try{el('c-odo-end').focus();}catch(e){}}
  refreshClock();
}
function saveDay(){
  const mi=num(el('c-miles').value),en=num(el('c-earn').value);
  const s=num(el('c-odo-start').value),e2=num(el('c-odo-end').value);
  if(mi==null&&en==null&&s==null&&e2==null){el('clockStatus').textContent='Type the miles or the earnings first.';return;}
  today.startMiles=s;today.endMiles=e2;today.miles=mi;today.earned=en;putDay(today);
  if(editingDate){
    editingDate=null;
    ['c-in','c-out','c-odo-start','c-odo-end','c-miles','c-earn'].forEach(i=>el(i).value='');
    el('cSaveBtn').textContent='Save the day';
    el('cCancelBtn').style.display='none';
  }
  refreshClock();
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
