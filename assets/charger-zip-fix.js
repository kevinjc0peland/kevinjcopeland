/* Charger finder fix (Nov 30, 2026). The ZIP lookup used to hit an online geocoder
   first and only fell back to a supercharger with the exact same 5-digit ZIP, so a ZIP
   no supercharger shares (like 23325) failed. This version resolves the ZIP offline
   from the baked-in site list first: exact 5-digit match, else the busiest site
   sharing the first 3 digits; the online geocoder (with the full state name) is only
   a fallback, then the centroid of the state's sites. It waits for stats2.js to wire
   the button, then takes the handler over. */
(function(){
  var tries=0;
  (function arm(){
    var btn=document.getElementById('chgBtn');
    var all=(typeof TESLA_SITES!=='undefined')?TESLA_SITES:[];
    if(btn&&btn.onclick&&all.length){
      btn.onclick=async()=>{
        const st=$('chg-state').value,zp=$('chg-zip').value.trim();
        if(!all.length){$('chgStatus').textContent='The charger list did not load \u2014 reload the page and try again.';return;}
        if(!st&&!zp){$('chgStatus').textContent='Pick a state, or put a ZIP in.';return;}
        btn.disabled=true;$('chgStatus').textContent='Finding chargers'+(zp?' near '+zp:' in '+st)+'\u2026';
        try{
          let lat=null,lon=null;
          if(zp){
            const z5=all.find(s2=>s2.z===zp||(s2.z&&s2.z.slice(0,5)===zp.slice(0,5)));
            const z3=z5?null:all.filter(s2=>s2.z&&s2.z.slice(0,3)===zp.slice(0,3)).sort((a,b)=>b.st-a.st)[0];
            if(z5){lat=z5.la;lon=z5.lo;}
            else if(z3){lat=z3.la;lon=z3.lo;}
            if(lat==null){
              const stName=(US_STATES.find(s2=>s2[0]===st)||[])[1]||'';
              try{
                const q='https://nominatim.openstreetmap.org/search?format=json&countrycodes=us&limit=1&postalcode='+encodeURIComponent(zp)+(stName?'&state='+encodeURIComponent(stName):'');
                const geo=await fetch(q).then(r=>r.json());
                if(geo&&geo.length){lat=parseFloat(geo[0].lat);lon=parseFloat(geo[0].lon);}
              }catch(e2){}
            }
            if(lat==null&&st){const ins=all.filter(s2=>s2.t===st);if(ins.length){lat=ins.reduce((s2,x)=>s2+x.la,0)/ins.length;lon=ins.reduce((s2,x)=>s2+x.lo,0)/ins.length;}}
            if(lat==null){$('chgStatus').textContent='Could not place that ZIP on the map \u2014 check it and try again, or pick the state instead.';btn.disabled=false;return;}
            let found=[],widened=false;
            for(const rad of [40,80]){
              found=all.map(s2=>{const o=Object.assign({},s2);o.mi=hav(lat,lon,s2.la,s2.lo);return o;}).filter(s2=>s2.mi<=rad);
              if(found.length)break;
              widened=rad>=80;
            }
            if(!found.length){$('chgStatus').textContent='No superchargers within 50 miles of that ZIP \u2014 try a bigger city ZIP.';btn.disabled=false;return;}
            found.sort((a,b)=>a.mi-b.mi);found=found.slice(0,20);
            renderChg(found,lat,lon,false);
            $('chgStatus').textContent=found.length+' superchargers, nearest first'+(widened?' (widened to 50 miles)':'')+'. All '+all.length+' open US sites are preloaded, so this works even with no signal.';
          }else{
            const found=all.filter(s2=>s2.t===st).sort((a,b)=>(a.c+' '+a.n).localeCompare(b.c+' '+b.n));
            if(!found.length){$('chgStatus').textContent='No open superchargers listed in that state yet.';btn.disabled=false;return;}
            renderChg(found.slice(0,30),found[0].la,found[0].lo,true);
            $('chgStatus').textContent=found.length+' open superchargers in '+st+', alphabetical. Tap one to see it on the map.';
          }
        }catch(e){$('chgStatus').textContent='Something hiccuped \u2014 try again in a minute.';}
        btn.disabled=false;
      };
      return;
    }
    if(++tries<120)setTimeout(arm,250);
  })();
})();
