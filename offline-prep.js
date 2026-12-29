/* ATHEER LABS — تجهيز معمل Python للعمل دون إنترنت (زر صريح + حالة جاهزية)
   يحفظ صفحات المعمل في كاش المنصة ومحرك Pyodide ومكتباته في كاش المحرك،
   بنفس أسماء الكاشات التي يقرأها sw.js، ليعمل المعمل دون اتصال بعد التجهيز. */
(function(){
  var btn=document.getElementById('athPrepBtn'), st=document.getElementById('athPrepStatus');
  if(!btn||!st) return;
  var KEY='atheer-offline-ready-python';
  var PAGES=['./','./index.html','./home.html','./qudrat.html','./tachseeli.html','./classroom.html','./curriculum.html','./exercises.html','./levels.html','./errors.html','./feedback.html','./certificate.html','./profile.html','./manifest.json','./icon-192.png','./icon-512.png','./autocomplete.js','./atheer-sync.js'];
  function setStatus(t){ st.textContent=t; }
  function swInfo(){
    return fetch('./sw.js').then(function(r){ return r.text(); }).then(function(t){
      var cache=(/var CACHE\s*=\s*'([^']+)'/.exec(t)||[])[1]||'atheer-labs-v53';
      var eng=(/var ENGINE_CACHE\s*=\s*'([^']+)'/.exec(t)||[])[1]||'atheer-engine-v1';
      var core=[]; var m=/var ENGINE_CORE\s*=\s*\[([\s\S]*?)\];/.exec(t);
      if(m){ var re=/'(https:[^']+)'/g, x; while((x=re.exec(m[1]))) core.push(x[1]); }
      return {cache:cache, eng:eng, core:core};
    }).catch(function(){ return {cache:'atheer-labs-v53', eng:'atheer-engine-v1', core:[]}; });
  }
  function probe(){
    if(!('caches' in window)) return;
    swInfo().then(function(info){
      return caches.open(info.cache).then(function(c){ return c.match(new URL('./index.html', location.href).href, {ignoreSearch:true}); });
    }).then(function(hit){
      if(!hit) return;
      var when=null; try{ when=localStorage.getItem(KEY); }catch(e){}
      setStatus('✓ جاهز للعمل دون إنترنت' + (when ? ' (آخر تجهيز: ' + when + ')' : ''));
    }).catch(function(){});
  }
  btn.addEventListener('click', function(){
    if(!('caches' in window)){ setStatus('المتصفح الحالي لا يدعم العمل دون إنترنت'); return; }
    if('serviceWorker' in navigator && !navigator.serviceWorker.controller){ navigator.serviceWorker.register('./sw.js').catch(function(){}); }
    btn.disabled=true; setStatus('جارٍ التجهيز…');
    swInfo().then(function(info){
      var total=PAGES.length+info.core.length, done=0, okPages=0;
      function tick(){ done++; setStatus('جارٍ التجهيز… ' + done + '/' + total); }
      var p1=caches.open(info.cache).then(function(cache){
        return Promise.all(PAGES.map(function(u){
          return fetch(u, {cache:'reload'}).then(function(res){ if(res && res.ok){ okPages++; return cache.put(new URL(u, location.href).href, res); } }).catch(function(){}).then(tick);
        }));
      });
      var p2=caches.open(info.eng).then(function(cache){
        return Promise.all(info.core.map(function(u){
          return cache.match(u).then(function(hit){
            if(hit) return;
            return fetch(u).then(function(res){ if(res && (res.ok || res.type==='opaque')) return cache.put(u, res); }).catch(function(){});
          }).then(tick);
        }));
      });
      return Promise.all([p1,p2]).then(function(){ return info; });
    }).then(function(info){
      return caches.open(info.cache).then(function(c){ return c.match(new URL('./index.html', location.href).href, {ignoreSearch:true}); }).then(function(hit){
        return caches.open(info.eng).then(function(ec){ return ec.keys(); }).then(function(keys){ return {hit:hit, engCount:keys.length, core:info.core.length}; });
      });
    }).then(function(res){
      if(res.hit){
        var now=new Date().toLocaleDateString('ar-SA');
        try{ localStorage.setItem(KEY, now); }catch(e){}
        if(res.core===0 || res.engCount>0) setStatus('✓ تم التجهيز: صفحات المعمل ومحرك Python محفوظة — يعمل الآن دون إنترنت');
        else setStatus('✓ صفحات المعمل محفوظة وتعمل دون إنترنت — لكن تعذّر حفظ محرك Python هذه المرة: أعد التجهيز وأنت متصل ليكتمل');
      } else setStatus('تعذّر إكمال التجهيز — تحقق من الاتصال وحاول مجددًا');
    }).catch(function(){ setStatus('تعذّر إكمال التجهيز — تحقق من الاتصال وحاول مجددًا'); })
    .then(function(){ btn.disabled=false; });
  });
  probe();
})();
