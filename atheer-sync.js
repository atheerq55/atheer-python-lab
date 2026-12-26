/* ATHEER LABS progress sync - local-first, public open without registration.
   Sends log_activity only for a registered (فصلي) student session.
   English digits are preserved; existing links and rights are untouched. */
(function () {
  var SUPABASE_URL = 'https://pvzsaiqtrirbnmadazsq.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2enNhaXF0cmlyYm5tYWRhenNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMzEwNjcsImV4cCI6MjExMzcwNzA2N30.KLyDZkIZsL_6BmesMxdGqprZGJ5lPWJQbpXMBk2OgOk';
  window.atheerSyncProgress = function (lab, exercise, score) {
    var rec = { lab: lab, exercise: exercise, score: score, at: new Date().toISOString() };
    try {
      var log = JSON.parse(localStorage.getItem('atheer-lab-progress-v1')) || [];
      log.unshift(rec);
      localStorage.setItem('atheer-lab-progress-v1', JSON.stringify(log.slice(0, 200)));
    } catch (e) {}
    var session = null;
    try { session = JSON.parse(sessionStorage.getItem('atheer-cloud-session-v1')); } catch (e) {}
    if (!session || session.role !== 'student' || !session.token) return;
    fetch(SUPABASE_URL + '/rest/v1/rpc/log_activity', {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_session_token: session.token,
        p_event: 'إكمال تمرين ' + lab,
        p_detail: 'أكملت تمرين «' + exercise + '»' + (score != null ? ' بنتيجة ' + score + '%' : '')
      })
    }).catch(function () {});
  };
  var script = document.currentScript;
  var lab = (script && script.getAttribute('data-lab')) || (/sql/i.test(location.pathname) ? 'SQL' : 'Python');
  var armedUntil = 0, lastKey = '', lastAt = 0;
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('button,a,[role="button"]');
    if (!btn) return;
    var t = (btn.textContent || '').trim();
    if (/تشغيل|تحقق|فحص|إرسال|Run|Check|Submit/i.test(t)) armedUntil = Date.now() + 20000;
  }, true);
  var success = /أحسنت|إجابة صحيحة|الإجابة صحيحة|تم إكمال|اكتمل التمرين|نجحت|Correct|Well done/i;
  function exerciseName(node) {
    var el = node && node.closest && node.closest('section,article,main,div');
    var h = el && el.querySelector && el.querySelector('h1,h2,h3');
    var name = h && h.textContent.trim();
    return (name && name.length <= 120 ? name : document.title) || ('تمرين ' + lab);
  }
  function check(node) {
    if (Date.now() > armedUntil || !node) return;
    var text = (node.textContent || '').trim();
    if (!text || text.length > 500 || !success.test(text)) return;
    var m = text.match(/(\d{1,3})\s*%/);
    var score = m ? Number(m[1]) : null;
    var name = exerciseName(node);
    var key = lab + '|' + name + '|' + text.slice(0, 80);
    if (key === lastKey && Date.now() - lastAt < 60000) return;
    lastKey = key; lastAt = Date.now(); armedUntil = 0;
    window.atheerSyncProgress(lab, name, score);
  }
  function start() {
    if (!document.body || !window.MutationObserver) return;
    new MutationObserver(function (muts) {
      if (Date.now() > armedUntil) return;
      muts.forEach(function (mu) {
        if (mu.type === 'characterData') check(mu.target.parentElement);
        mu.addedNodes && mu.addedNodes.forEach(function (n) { if (n.nodeType === 1) check(n); });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ATHEER LABS offline: register same-scope service worker after first load. */
(function(){try{if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(){});});}}catch(e){}})();

/* ATHEER LABS: written + spoken explanation in Python/SQL labs. */
(function(){
  if(window.__atheerExplain) return; window.__atheerExplain=true;
  var isSql=/sql/i.test(location.pathname+document.title);
  var topics=isSql?[
    [/select|استعلام|عرض/i,'SELECT تعرض الأعمدة المطلوبة من الجدول. اكتب أسماء الأعمدة بعد SELECT، ثم FROM واسم الجدول.'],
    [/where|شرط|تصفية/i,'WHERE تصفّي الصفوف بشرط، فلا تظهر إلا الصفوف التي تحقق الشرط.'],
    [/join|ربط|جدولين/i,'JOIN يربط جدولين بعمود مشترك، وغالبًا نكتب شرط الربط بعد ON.'],
    [/group|تجميع|count|sum|avg/i,'GROUP BY تجمّع الصفوف المتشابهة، ودوال مثل COUNT وSUM وAVG تحسب نتيجة لكل مجموعة.'],
    [/order|ترتيب/i,'ORDER BY ترتّب النتائج تصاعديًا ASC أو تنازليًا DESC.'],
    [/insert|إضافة|إدخال/i,'INSERT INTO تضيف صفًا جديدًا: حدّد الجدول والأعمدة ثم القيم بعد VALUES.'],
    [/update|تحديث|تعديل/i,'UPDATE تعدّل بيانات موجودة، ولا تنسَ WHERE حتى لا تعدّل كل الصفوف.'],
    [/delete|حذف/i,'DELETE تحذف صفوفًا، وWHERE تحدد الصفوف المقصودة بدقة.'],
    [/primary|مفتاح|أساسي/i,'المفتاح الأساسي يعرّف كل صف تعريفًا فريدًا ولا يتكرر.']
  ]:[
    [/print|طباعة|إخراج/i,'print تعرض النتيجة على الشاشة. ما بين القوسين هو ما سيظهر للمستخدم.'],
    [/input|إدخال|مستخدم/i,'input تأخذ قيمة من المستخدم كنص، وحوّلها بـ int أو float عند الحاجة لحساب.'],
    [/for|تكرار|حلقة/i,'حلقة for تكرر تنفيذ الأسطر عددًا معروفًا أو على عناصر قائمة، وانتبه للمسافة البادئة.'],
    [/while|بينما/i,'حلقة while تكرر ما دام الشرط صحيحًا، وغيّر قيمة الشرط داخلها حتى لا تدور بلا نهاية.'],
    [/if|شرط|قرار/i,'if تنفّذ الأسطر التابعة إذا كان الشرط صحيحًا، وelse للحالة الأخرى.'],
    [/def|دالة/i,'def تعرّف دالة باسم ومدخلات، وreturn ترجع النتيجة لمن استدعاها.'],
    [/list|قائمة/i,'القائمة تجمع قيمًا مرتبة بين قوسين مربعين، وأول عنصر رقمه صفر.'],
    [/dict|قاموس/i,'القاموس يخزن أزواج مفتاح وقيمة، ونصل للقيمة باسم مفتاحها.'],
    [/متغير|variable/i,'المتغير اسم نخزن فيه قيمة لنستخدمها لاحقًا، وعلامة يساوي تعني التخزين لا المقارنة.'],
    [/خطأ|error|exception/i,'اقرأ آخر سطر في رسالة الخطأ أولًا: فيه نوع الخطأ وسببه، ثم راجع رقم السطر المذكور.']
  ];
  function explain(q){
    q=(q||'').trim();
    for(var i=0;i<topics.length;i++) if(topics[i][0].test(q)) return 'طيب، خلّنا نفهمها معًا على مهل، خطوة خطوة. '+topics[i][1]+' الآن جرّب بنفسك مثالًا صغيرًا واحدًا، ولاحظ النتيجة قبل ما تنتقل للخطوة اللي بعدها. إذا ضبطت معك، فأنت فهمت الفكرة.';
    var sel=(window.getSelection&&String(window.getSelection()).trim())||'';
    if(sel) return 'طيب، خلّنا نمشي على النص المحدد على مهل: «'+sel.slice(0,180)+'». أول خطوة: حدّد وش المطلوب بالضبط. ثاني خطوة: نفّذ جزءًا واحدًا صغيرًا فقط. ثالث خطوة: جرّب وشوف النتيجة، وإذا كانت صحيحة كمّل للجزء اللي بعده بنفس الطريقة.';
    return isSql?'اسأل عن أمر مثل SELECT أو WHERE أو JOIN، أو حدّد نصًا من الصفحة ثم اضغط اشرح لي. تذكّر ترتيب الاستعلام: SELECT ثم FROM ثم WHERE ثم GROUP BY ثم ORDER BY.'
                :'اسأل عن أمر مثل print أو for أو if أو الدوال، أو حدّد نصًا من الصفحة ثم اضغط اشرح لي. جرّب الكود خطوة خطوة ولاحظ النتيجة بعد كل تعديل.';
  }
  function build(){
    if(!document.body||document.getElementById('atheer-explain-btn')) return;
    var style=document.createElement('style');
    style.textContent='#atheer-explain-btn{position:fixed;bottom:18px;left:18px;z-index:99999;background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:12px 18px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}#atheer-explain-panel{position:fixed;bottom:76px;left:18px;z-index:99999;width:min(92vw,380px);background:#fff;color:var(--lab-primary);border:2px solid var(--lab-accent);border-radius:16px;padding:14px;font:17px/1.85 system-ui;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}#atheer-explain-panel textarea{width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:10px;padding:9px;font:inherit}#atheer-explain-panel button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:9px 14px;margin:6px 2px;font:700 15px system-ui;cursor:pointer}#atheer-explain-out{background:var(--lab-soft);border-radius:10px;padding:10px;min-height:52px}';
    document.head.appendChild(style);
    var btn=document.createElement('button'); btn.id='atheer-explain-btn'; btn.textContent='💬 اسأل واشرح لي';
    var panel=document.createElement('div'); panel.id='atheer-explain-panel';
    panel.innerHTML='<strong>اسأل واشرح لي</strong><textarea id="atheer-explain-q" rows="2" placeholder="اكتب سؤالك هنا"></textarea><div><button id="atheer-explain-go">✍️ اشرح لي مكتوبًا</button></div><div id="atheer-explain-out">اكتب سؤالك أو حدّد نصًا من الصفحة.</div>';
    document.body.appendChild(btn); document.body.appendChild(panel);
    var out=panel.querySelector('#atheer-explain-out'), q=panel.querySelector('#atheer-explain-q');
    btn.onclick=function(){panel.style.display=panel.style.display==='block'?'none':'block';};
    panel.querySelector('#atheer-explain-go').onclick=function(){out.textContent=explain(q.value);};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',build); else build();
})();

/* ATHEER LABS: 💡 اشرح لي عند كل تمرين — شرح مكتوب مفصل */
(function(){
  function detailed(text){
    var q=(text||'').replace(/\s+/g,' ').trim().slice(0,600);
    return '💡 شرح مفصل خطوة بخطوة:\n١) وش المطلوب؟ اقرأ نص التمرين: «'+q.slice(0,220)+'» وحدّد الناتج المطلوب بالضبط.\n٢) الفكرة: حدّد الأمر أو المفهوم الأساسي في التمرين، وراجع صيغته الصحيحة قبل الكتابة.\n٣) التنفيذ: اكتب جزءًا واحدًا صغيرًا في كل مرة، وشغّل أو تحقق بعد كل جزء.\n٤) التحقق: قارن ناتجك بالمطلوب؛ إذا اختلف، راجع أول سطر يختلف فيه الناتج عن توقعك.\n٥) خطأ شائع: تغيير أكثر من شيء دفعة واحدة؛ غيّر شيئًا واحدًا ثم جرّب.';
  }
  function scan(){
    document.querySelectorAll('section,article,.exercise,.task,.question,li').forEach(function(el){
      if(el.dataset.atheerExplainBtn) return;
      var btns=el.querySelectorAll('button');
      var hasRun=[].some.call(btns,function(b){return /تشغيل|تحقق|فحص|إرسال|Run|Check|Submit/i.test(b.textContent||'')});
      if(!hasRun) return;
      el.dataset.atheerExplainBtn='1';
      var b=document.createElement('button'); b.type='button'; b.textContent='💡 اشرح لي';
      b.style.cssText='background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:9px 16px;margin:8px 4px;font:700 15px system-ui;cursor:pointer';
      var out=document.createElement('div');
      out.style.cssText='display:none;white-space:pre-line;background:var(--lab-soft);color:var(--lab-primary);border-radius:12px;padding:12px;margin:8px 0;line-height:1.9;font:16px system-ui';
      b.onclick=function(){out.textContent=detailed(el.innerText);out.style.display=out.style.display==='block'?'none':'block';};
      el.appendChild(b); el.appendChild(out);
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
  var _scanT=null;function queueScan(){clearTimeout(_scanT);_scanT=setTimeout(scan,700)}
  if(window.MutationObserver&&document.body)new MutationObserver(queueScan).observe(document.body,{childList:true,subtree:true});
  setInterval(function(){if(!document.hidden)scan()},15000);
})();

/* ATHEER TOOLS v1 for Python/SQL labs */
(function(){var h=document.createElement('div');h.innerHTML="<!-- ATHEER TOOLS v1: font + dark + speed -->\n<script>try{var _t=localStorage.getItem('atheer-theme');if(_t==='dark'||(!_t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.setAttribute('data-atheer-theme','dark');}catch(e){}</script>\n<style id=\"atheer-readability\">\nhtml{font-size:18px;-webkit-text-size-adjust:100%}\nbody{font-size:1.05rem;line-height:1.9}\np,li,label,td,th{font-size:1.02rem}\nbutton,.btn,input,select,textarea{font-size:1.02rem}\nbutton,.btn{min-height:48px}\ninput,select,textarea{font-size:17px;min-height:48px}\nsmall,.note{font-size:.95rem}\nimg{max-width:100%}\n.atheer-tools-bar{position:fixed;top:10px;left:10px;z-index:99990;display:flex;gap:8px}\n.atheer-tools-bar button{background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:10px 16px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25);min-height:48px}\n.atheer-panel{position:fixed;top:66px;left:10px;z-index:99991;width:min(94vw,430px);max-height:82vh;overflow:auto;background:#fff;color:var(--lab-primary);border:2px solid var(--lab-accent);border-radius:18px;padding:14px;font:17px/1.8 system-ui;box-shadow:0 10px 34px rgba(0,0,0,.32);display:none}\n.atheer-panel.open{display:block}\n.atheer-panel h3{margin:4px 0 8px;font-size:1.15rem}\n.atheer-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}\n.atheer-tabs button{background:var(--lab-soft);color:var(--lab-primary);border:1.5px solid var(--lab-border);border-radius:999px;padding:8px 12px;font:700 15px system-ui;cursor:pointer;min-height:44px}\n.atheer-tabs button.on{background:var(--lab-primary);color:#fff}\n.atheer-panel input[type=search],.atheer-panel input[type=text]{width:100%;box-sizing:border-box;border:1.5px solid var(--lab-border);border-radius:12px;padding:11px;font:inherit;background:#fff;color:var(--lab-primary)}\n.atheer-item{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;border:1px solid var(--lab-soft);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--lab-soft)}\n.atheer-item button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:7px 12px;font:700 14px system-ui;cursor:pointer;min-height:40px;flex:none}\n.atheer-item .star{background:#fff;color:var(--lab-accent);border:1.5px solid var(--lab-accent)}\n.atheer-panel .act{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:10px 16px;margin:6px 2px;font:700 15px system-ui;cursor:pointer;min-height:46px}\n.atheer-panel details{border:1px dashed var(--lab-border);border-radius:12px;padding:9px 12px;margin:8px 0;background:var(--lab-soft)}\n.atheer-panel summary{cursor:pointer;font-weight:700}\n.atheer-check{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--lab-soft);border-radius:12px;padding:10px 12px;margin:8px 0;background:var(--lab-soft)}\n.atheer-check input{width:24px;height:24px;flex:none;margin-top:4px}\n.atheer-resume{position:fixed;bottom:18px;right:18px;z-index:99990;background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:11px 16px;font:700 15px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3);display:none;min-height:48px}\n.atheer-flash{outline:4px solid var(--lab-accent)!important;outline-offset:3px;border-radius:12px}\nhtml[data-atheer-theme=dark] body{background:var(--lab-dark)!important;color:var(--lab-soft)!important}\nhtml[data-atheer-theme=dark] .card,html[data-atheer-theme=dark] section,html[data-atheer-theme=dark] article,html[data-atheer-theme=dark] .ex,html[data-atheer-theme=dark] .fr-q,html[data-atheer-theme=dark] .simple-box{background:var(--lab-dark)!important;color:var(--lab-soft)!important;border-color:var(--lab-primary)!important}\nhtml[data-atheer-theme=dark] h1,html[data-atheer-theme=dark] h2,html[data-atheer-theme=dark] h3,html[data-atheer-theme=dark] h4{color:var(--lab-soft)!important}\nhtml[data-atheer-theme=dark] p,html[data-atheer-theme=dark] li,html[data-atheer-theme=dark] label,html[data-atheer-theme=dark] td,html[data-atheer-theme=dark] th,html[data-atheer-theme=dark] .note,html[data-atheer-theme=dark] small{color:var(--lab-soft)!important}\nhtml[data-atheer-theme=dark] a{color:#93c5fd!important}\nhtml[data-atheer-theme=dark] input,html[data-atheer-theme=dark] select,html[data-atheer-theme=dark] textarea{background:var(--lab-dark)!important;color:var(--lab-soft)!important;border-color:var(--lab-primary)!important}\nhtml[data-atheer-theme=dark] table{background:var(--lab-dark)!important;color:var(--lab-soft)!important}\nhtml[data-atheer-theme=dark] .atheer-panel{background:var(--lab-dark);color:var(--lab-soft)}\nhtml[data-atheer-theme=dark] .atheer-item,html[data-atheer-theme=dark] .atheer-check{background:var(--lab-dark);border-color:var(--lab-primary)}\nhtml[data-atheer-theme=dark] .atheer-panel details{background:var(--lab-dark);border-color:var(--lab-primary)}\nhtml[data-atheer-theme=dark] .atheer-tabs button{background:var(--lab-dark);color:var(--lab-soft);border-color:var(--lab-primary)}\nhtml[data-atheer-theme=dark] .atheer-tabs button.on{background:var(--lab-accent);color:var(--lab-dark)}\nhtml[data-atheer-theme=dark] footer{color:var(--lab-border)!important}\n@media(max-width:640px){html{font-size:18.5px}.atheer-panel{left:3vw;width:94vw}}\n@media print{.atheer-tools-bar,.atheer-panel,.atheer-resume,#atheer-explain-btn,#atheer-explain-panel{display:none!important}body{background:#fff!important;color:#000!important;font-size:13pt}button{display:none!important}a{color:#000!important;text-decoration:none}}\n</style>\n";[].slice.call(h.children).forEach(function(n){if(n.tagName==='SCRIPT'){try{eval(n.textContent)}catch(e){}}else document.head.appendChild(n)});})();


(function(){
if(window.__atheerTools)return;window.__atheerTools=true;
function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function norm(s){return String(s||'').toLowerCase().replace(/[ً-ٰٟ]/g,'').replace(/[إأآا]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/\s+/g,' ').trim()}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
/* ---- saved progress / resume (scroll only, no personal data) ---- */
var PKEY='atheer-resume-v1:'+location.pathname, saveT=null;
function saveProgress(){clearTimeout(saveT);saveT=setTimeout(function(){write(PKEY,{y:Math.round(scrollY),at:Date.now(),title:document.title})},400)}
addEventListener('scroll',saveProgress,{passive:true});
document.addEventListener('visibilitychange',function(){if(document.hidden)write(PKEY,{y:Math.round(scrollY),at:Date.now(),title:document.title})});
/* ---- build UI ---- */
function build(){
 if(!document.body||$('atheerToolsBar'))return;
 var bar=document.createElement('div');bar.className='atheer-tools-bar';bar.id='atheerToolsBar';
 bar.innerHTML='<button type="button" id="atheerToolsBtn" aria-label="بحث ومفضلة وأخطائي وخطتي وطباعة">🔍 أدواتي</button><button type="button" id="atheerThemeBtn" aria-label="الوضع الليلي"></button>';
 var panel=document.createElement('div');panel.className='atheer-panel';panel.id='atheerToolsPanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','أدوات المعمل');
 panel.innerHTML='<h3>🧰 أدواتي في المعمل</h3><div class="atheer-tabs" id="atheerTabs">'
  +[['search','🔍 بحث'],['fav','⭐ مفضلة'],['mistakes','📒 أخطائي'],['plan','📅 خطتي اليوم'],['print','🖨️ طباعة']].map(function(t,i){return '<button type="button" data-tab="'+t[0]+'"'+(i?'':' class="on"')+'>'+t[1]+'</button>'}).join('')
  +'</div><div id="atheerTabBody"></div><p style="font-size:.9rem;opacity:.8">تقدمك ومفضلتك وأخطاؤك محفوظة على هذا الجهاز فقط.</p>';
 var resume=document.createElement('button');resume.type='button';resume.className='atheer-resume';resume.id='atheerResume';resume.textContent='↩ أكمل من حيث وقفت';
 document.body.appendChild(bar);document.body.appendChild(panel);document.body.appendChild(resume);
 var saved=read(PKEY,null);
 if(saved&&saved.y>700&&Date.now()-(saved.at||0)<30*864e5&&scrollY<200){resume.style.display='block';resume.onclick=function(){scrollTo({top:saved.y,behavior:'smooth'});resume.style.display='none'};setTimeout(function(){resume.style.display='none'},15000)}
 function themeBtn(){$('atheerThemeBtn').textContent=document.documentElement.getAttribute('data-atheer-theme')==='dark'?'☀️ نهاري':'🌙 ليلي'}
 themeBtn();
 $('atheerThemeBtn').onclick=function(){var dark=document.documentElement.getAttribute('data-atheer-theme')==='dark';if(dark){document.documentElement.removeAttribute('data-atheer-theme');try{localStorage.setItem('atheer-theme','light')}catch(e){}}else{document.documentElement.setAttribute('data-atheer-theme','dark');try{localStorage.setItem('atheer-theme','dark')}catch(e){}}themeBtn()};
 var tab='search';
 $('atheerToolsBtn').onclick=function(){panel.classList.toggle('open');if(panel.classList.contains('open'))render()};
 $('atheerTabs').addEventListener('click',function(e){var b=e.target.closest('[data-tab]');if(!b)return;tab=b.getAttribute('data-tab');[].forEach.call($('atheerTabs').children,function(x){x.classList.toggle('on',x===b)});render()});
 function go(el){panel.classList.remove('open');if(!el)return;el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('atheer-flash');setTimeout(function(){el.classList.remove('atheer-flash')},2200)}
 function favs(){var f=read('atheer-favorites-v1',[]);return Array.isArray(f)?f:[]}
 function addFav(title,url){var f=favs().filter(function(x){return x.url!==url});f.unshift({title:title.slice(0,120),url:url,at:today()});write('atheer-favorites-v1',f.slice(0,50))}
 function mistakes(){var m=read('atheer-mistakes-v1',[]);return Array.isArray(m)?m:[]}
 function render(){
  var body=$('atheerTabBody');
  if(tab==='search'){
   body.innerHTML='<input type="search" id="atheerSearch" placeholder="ابحث داخل المعمل: درس، مهارة، زر…" aria-label="بحث داخل المعمل"><div id="atheerResults"><p>اكتب كلمة وسأبحث في عناوين وأقسام وأزرار هذا المعمل.</p></div>';
   var inp=$('atheerSearch');inp.focus();
   inp.oninput=function(){
    var q=norm(inp.value),out=$('atheerResults');if(q.length<2){out.innerHTML='<p>اكتب حرفين فأكثر.</p>';return}
    var seen={},hits=[];
    document.querySelectorAll('h1,h2,h3,h4,.card h3,section[id],button,a').forEach(function(el){
     if(el.closest('.atheer-panel,.atheer-tools-bar'))return;
     var t=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();if(!t||t.length>160)return;
     var key=norm(t);if(seen[key]||key.indexOf(q)<0)return;seen[key]=1;hits.push({el:el,t:t});
    });
    hits=hits.slice(0,20);
    out.innerHTML=hits.length?hits.map(function(h,i){return '<div class="atheer-item"><span>'+esc(h.t)+'</span><span><button type="button" data-go="'+i+'">اذهب</button> <button type="button" class="star" data-fav="'+i+'" aria-label="أضف للمفضلة">☆</button></span></div>'}).join(''):'<p>لا نتائج مطابقة هنا. جرّب كلمة أقصر.</p>';
    out.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){go(hits[+b.getAttribute('data-go')].el)}});
    out.querySelectorAll('[data-fav]').forEach(function(b){b.onclick=function(){var h=hits[+b.getAttribute('data-fav')];var id=h.el.id||(h.el.closest('[id]')||{}).id;addFav(h.t,location.pathname+(id?'#'+id:''));b.textContent='⭐'}});
   };
  }
  else if(tab==='fav'){
   var f=favs();
   body.innerHTML='<button type="button" class="act" id="atheerFavAdd">⭐ أضف هذا المكان للمفضلة</button>'
    +(f.length?f.map(function(x,i){return '<div class="atheer-item"><span>⭐ '+esc(x.title)+'</span><span><button type="button" data-open="'+i+'">افتح</button> <button type="button" data-del="'+i+'" aria-label="حذف">🗑</button></span></div>'}).join(''):'<p>لا مفضلة بعد. أضف درسًا أو قسمًا ترجع له كثيرًا.</p>');
   $('atheerFavAdd').onclick=function(){addFav(document.title,location.pathname+location.hash);render()};
   body.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){location.href=f[+b.getAttribute('data-open')].url}});
   body.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){var g=favs();g.splice(+b.getAttribute('data-del'),1);write('atheer-favorites-v1',g);render()}});
  }
  else if(tab==='mistakes'){
   var m=mistakes().slice(0,20);
   body.innerHTML=(m.length?'<p>آخر '+m.length+' خطأ محفوظ على هذا الجهاز — راجعها بهدوء:</p>'+m.map(function(x){return '<details><summary>'+esc(String(x.q||'سؤال').slice(0,110))+(x.skill?' ('+esc(x.skill)+')':'')+'</summary><p>اختيارك: '+esc(x.chosen||'—')+'<br>الصحيحة: <b>'+esc(x.correct||'—')+'</b>'+(x.explain?'<br>الشرح: '+esc(x.explain):'')+'</p></details>'}).join('')
     +'<button type="button" class="act" id="atheerMistPrint">🖨️ اطبع أخطائي</button><button type="button" class="act" id="atheerMistClear">🗑 امسح أخطائي</button>'
    :'<p>لا أخطاء محفوظة بعد على هذا الجهاز. ابدأ التدريب، وستظهر أخطاؤك هنا لمراجعتها.</p>');
   var mp=$('atheerMistPrint');if(mp)mp.onclick=function(){printSummary('mistakes')};
   var mc=$('atheerMistClear');if(mc)mc.onclick=function(){if(confirm('مسح كل الأخطاء المحفوظة على هذا الجهاز؟')){write('atheer-mistakes-v1',[]);render()}};
  }
  else if(tab==='plan'){
   var m2=mistakes(),freq={};m2.forEach(function(x){if(x.skill)freq[x.skill]=(freq[x.skill]||0)+1});
   var weak=Object.keys(freq).sort(function(a,b){return freq[b]-freq[a]})[0];
   var key='atheer-daily-check:'+today(),done=read(key,{});
   var tasks=['سؤال اليوم أو تدريب سريع (10 أسئلة)','تدريب على '+(weak?'أضعف مهارة: '+weak:'مهارة من اختيارك')+' — 10 أسئلة','مراجعة آخر 5 أخطاء من «أخطائي»','درس تأسيس واحد أو شرح «💡 اشرح لي» لسؤال صعب','محاكاة قصيرة أو تحديد مستوى عند الحاجة'];
   body.innerHTML='<p><b>خطة اليوم '+today()+'</b> — علّم على ما أنجزته، ويُحفظ تلقائيًا:</p>'
    +tasks.map(function(t,i){return '<label class="atheer-check"><input type="checkbox" data-task="'+i+'"'+(done[i]?' checked':'')+'><span>'+esc(t)+'</span></label>'}).join('')
    +'<div>'+(document.getElementById('dailyPlan')||document.getElementById('startDailyPlan')?'<button type="button" class="act" id="atheerGoPlan">📅 افتح خطة المعمل</button>':'')
    +(document.getElementById('atheerFriends')?'<button type="button" class="act" id="atheerGoFriends">👥 تحدي الأصدقاء</button>':'')
    +(document.getElementById('sugCertDownload')||document.getElementById('atheerSuggest')?'<button type="button" class="act" id="atheerGoCert">🏆 شهادة مستواي</button>':'')+'</div>';
   body.querySelectorAll('[data-task]').forEach(function(c){c.onchange=function(){var d=read(key,{});d[c.getAttribute('data-task')]=c.checked;write(key,d)}});
   var gp=$('atheerGoPlan');if(gp)gp.onclick=function(){go(document.getElementById('dailyPlan')||document.getElementById('startDailyPlan'))};
   var gf=$('atheerGoFriends');if(gf)gf.onclick=function(){go(document.getElementById('atheerFriends'))};
   var gc=$('atheerGoCert');if(gc)gc.onclick=function(){go(document.getElementById('atheerSuggest'))};
  }
  else if(tab==='print'){
   body.innerHTML='<p>اطبع الصفحة الحالية نظيفة، أو ملخصك (مفضلة + أخطاء + خطة اليوم):</p>'
    +'<button type="button" class="act" id="atheerPrintPage">🖨️ طباعة الصفحة</button>'
    +'<button type="button" class="act" id="atheerPrintSummary">🖨️ طباعة ملخصي</button>'
    +'<p>لطباعة واجب/اختبار بمفتاح إجابة، استخدم قسم الطباعة داخل المعمل إن وجد.</p>';
   $('atheerPrintPage').onclick=function(){panel.classList.remove('open');setTimeout(function(){print()},150)};
   $('atheerPrintSummary').onclick=function(){printSummary('all')};
  }
 }
 function printSummary(kind){
  var m=mistakes().slice(0,30),f=favs();
  var html='<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ملخصي — ATHEER LABS</title><style>body{font-family:system-ui;line-height:1.9;font-size:15pt;color:#111}h1{color:var(--lab-primary)}.box{border:1px solid #999;border-radius:12px;padding:12px;margin:10px 0}</style></head><body>'
   +'<h1>📒 ملخصي — ATHEER LABS</h1><p>'+esc(document.title)+' • '+today()+'</p>';
  if(kind!=='mistakes'&&f.length)html+='<h2>⭐ مفضلتي</h2>'+f.map(function(x){return '<div class="box">'+esc(x.title)+'</div>'}).join('');
  html+='<h2>📒 أخطائي للمراجعة</h2>'+(m.length?m.map(function(x){return '<div class="box"><b>'+esc(x.q||'')+'</b>'+(x.skill?' ('+esc(x.skill)+')':'')+'<br>اختياري: '+esc(x.chosen||'—')+'<br>الصحيحة: <b>'+esc(x.correct||'—')+'</b>'+(x.explain?'<br>الشرح: '+esc(x.explain):'')+'</div>'}).join(''):'<p>لا أخطاء محفوظة.</p>');
  html+='<footer>© 2026 أثير محمد عبدالله قاسم — ATHEER LABS</footer>onload=function(){print()}<\/script></body></html>';
  var w=open('','_blank');if(w){w.document.write(html);w.document.close()}else alert('اسمح بالنوافذ المنبثقة للطباعة، أو استخدم طباعة الصفحة.');
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();



/* ATHEER BUTTON HINTS v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-btn-hint{display:block;font-size:.86rem;font-weight:400;opacity:.82;line-height:1.6;margin:3px 2px 8px;text-align:right}html[data-atheer-theme=dark] .atheer-btn-hint{color:var(--lab-border)}@media print{.atheer-btn-hint{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerHints)return;window.__atheerHints=true;
var MAP=[
 [/تحديد المستوى|اختبار مستوى|مستواي/, 'يعرف مستواك الحالي ويقترح من أين تبدأ'],
 [/محاكاة/, 'اختبار تجريبي بمؤقت يشبه الاختبار الحقيقي، ونتيجته تقديرية'],
 [/خطة اليوم|خطة مذاكرة|ابدأ خطة/, 'أسئلة اليوم مركزة على أضعف مهاراتك'],
 [/سؤال اليوم/, 'سؤال واحد سريع يحافظ على استمرارك اليومي'],
 [/تحدي اليوم|تدريب سريع/, '10 أسئلة بمؤقت لقياس سرعتك ودقتك'],
 [/تحدي الأصدقاء|رمز تحدي|ابدأ التحدي/, 'نفس الأسئلة لصديقك بالرمز نفسه لمقارنة النقاط'],
 [/شهادة/, 'صورة شهادة تحفيزية بنتيجتك المحلية للمشاركة'],
 [/صوّر|تصوير|رفع صورة|اقرأ الصورة/, 'يقرأ نص السؤال من صورتك على جهازك ثم يشرحه'],
 [/اسأل واشرح|اشرح لي مكتوبًا|🧩 اشرح لي/, 'شرح مكتوب مبسط خطوة بخطوة'],
 [/الانضمام للفصل|دخول فصلي|فصلي/, 'لطلاب الفصل برمز من المعلمة فقط'],
 [/تدرّب|تدريب حسب|ابدأ التدريب|تدريب مفتوح/, 'أسئلة بتصحيح فوري وشرح لكل إجابة'],
 [/دروس|درس تأسيس|تأسيس/, 'شرح الفكرة قبل التدريب عليها'],
 [/مراجعة أخطائي|مساعد أخطائي|حدّث مراجعة/, 'يراجع أخطاءك المحفوظة ويقترح أضعف مهارة'],
 [/طباعة|اطبع/, 'نسخة نظيفة للطباعة أو الحفظ PDF'],
 [/تذكير|إشعارات|تقويم/, 'ينبهك كل يوم لوقت المذاكرة'],
 [/خريطة تقدم|حدّث الخريطة/, 'دقتك في كل مهارة من تدريبك على هذا الجهاز'],
 [/تشغيل|Run/, 'ينفّذ الكود ويعرض النتيجة فورًا'],
 [/تحقق|فحص|Check|Submit|إرسال الإجابة/, 'يصحّح إجابتك ويوضح الخطأ'],
 [/تلميح/, 'مساعدة صغيرة دون كشف الإجابة'],
 [/أدواتي/, 'بحث ومفضلة وأخطاء وخطة يوم وطباعة'],
 [/ليلي|نهاري/, 'يبدّل ألوان الصفحة ويريح العين']
];
function add(){
 var n=0;
 document.querySelectorAll('button').forEach(function(b){
  if(n>=45||b.dataset.atheerHint)return;
  if(b.closest('.atheer-panel,.atheer-tools-bar,.fr-opts')||b.classList.contains('fr-opt')||b.hasAttribute('data-i'))return;
  var t=(b.innerText||b.textContent||'').replace(/\s+/g,' ').trim();
  if(!t||t.length>60||/إغلاق|رجوع|التالي|السابق|إنهاء|حذف|مسح|نسخ/.test(t))return;
  for(var i=0;i<MAP.length;i++){
   if(MAP[i][0].test(t)){
    b.dataset.atheerHint='1';
    if(b.nextElementSibling&&b.nextElementSibling.classList.contains('atheer-btn-hint'))return;
    var s=document.createElement('span');s.className='atheer-btn-hint';s.textContent='💡 '+MAP[i][1];
    b.insertAdjacentElement('afterend',s);
    b.setAttribute('aria-label',t+' — '+MAP[i][1]);
    n++;return;
   }
  }
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
setTimeout(add,1200);setTimeout(add,3500);
})();



/* ATHEER SMART v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-smart{max-width:980px;margin:16px auto;padding:18px;border:3px solid var(--lab-accent);border-radius:20px;background:linear-gradient(180deg,var(--lab-soft),var(--lab-soft));color:var(--lab-primary);line-height:1.9;font-size:1.05rem}.atheer-smart h2{margin:0 0 6px}.atheer-smart button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}html[data-atheer-theme=dark] .atheer-smart{background:var(--lab-dark);color:var(--lab-soft)}@media print{.atheer-smart{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerSmart)return;window.__atheerSmart=true;
if(/classroom|certificate/.test(location.pathname))return;
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function weakest(){
 var rows=[];
 ['atheer-qudrat-progress-v2','atheer-qudrat-progress-v1','atheer-tachseeli-progress-v1'].forEach(function(k){
  var at=(read(k,{})||{}).attempts||{};
  Object.keys(at).forEach(function(s){var v=at[s]||{};if(v.total>=3)rows.push({skill:s,total:v.total,acc:v.correct/v.total})});
 });
 if(rows.length)return rows.sort(function(a,b){return a.acc-b.acc||b.total-a.total})[0];
 var m=read('atheer-mistakes-v1',[]),f={};
 (Array.isArray(m)?m:[]).forEach(function(x){if(x.skill)f[x.skill]=(f[x.skill]||0)+1});
 var top=Object.keys(f).sort(function(a,b){return f[b]-f[a]})[0];
 return top?{skill:top,total:f[top],acc:null}:null;
}
function build(){
 if(!document.body||document.getElementById('atheerSmart'))return;
 var w=weakest();
 var card=document.createElement('section');card.className='atheer-smart';card.id='atheerSmart';card.setAttribute('aria-label','خطوتك التالية الذكية');
 var title,body,plan;
 if(w){
  title='🧭 خطوتك التالية الذكية: تقوية «'+esc(w.skill)+'»';
  body=w.acc!=null?('دقتك فيها '+Math.round(w.acc*100)+'% من '+w.total+' محاولة على هذا الجهاز، وهي أضعف مهاراتك الآن.')
                   :('تكررت أخطاؤك فيها '+w.total+' مرة على هذا الجهاز، وهي أولى بالتقوية الآن.');
  plan='خطتك التلقائية اليوم: ١) درس تأسيس قصير في '+esc(w.skill)+' ٢) تدريب 10 أسئلة عليها ٣) مراجعة أخطائك فيها من «أدواتي ← أخطائي».';
 }else{
  title='🧭 خطوتك التالية الذكية: ابدأ بتحديد مستواك';
  body='لا توجد بيانات تدريب كافية على هذا الجهاز بعد، فأفضل بداية هي تحديد المستوى أو تدريب قصير.';
  plan='خطتك التلقائية اليوم: ١) تحديد مستوى أو 10 أسئلة تدريب ٢) راجع شرح كل خطأ ٣) عد هنا وستُبنى توصيتك على أضعف مهارة.';
 }
 card.innerHTML='<h2>'+title+'</h2><p>'+body+'</p><p>'+plan+'</p>'
  +'<button type="button" id="atheerSmartGo">🚀 ابدأ الآن</button>'
  +'<button type="button" id="atheerSmartPlan">📅 خطتي اليوم</button>';
 var main=document.querySelector('main')||document.body;
 main.insertBefore(card,main.firstChild);
 document.getElementById('atheerSmartGo').onclick=function(){
  var target=document.getElementById('startDailyPlan')||document.getElementById('dailyQBtn')
   ||[].slice.call(document.querySelectorAll('button,a')).filter(function(b){return /تحديد المستوى|ابدأ التدريب|تدريب مفتوح|تدرّب/.test(b.textContent||'')})[0];
  if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('atheer-flash');setTimeout(function(){target.classList.remove('atheer-flash')},2200)}
 };
 document.getElementById('atheerSmartPlan').onclick=function(){
  var b=document.getElementById('atheerToolsBtn');if(b)b.click();
  var tab=document.querySelector('#atheerTabs [data-tab="plan"]');if(tab)tab.click();
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
})();

/* ATHEER STUDY PATH v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-path{max-width:980px;margin:16px auto;padding:18px;border:2px solid var(--lab-border);border-radius:20px;background:#fff;color:var(--lab-primary);line-height:1.8}.atheer-path h2{margin:0 0 10px}.atheer-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.atheer-step{border:2px solid var(--lab-soft);border-radius:16px;padding:14px;background:var(--lab-soft)}.atheer-step.done{border-color:#1e7d46;background:#eefaf2}.atheer-step b{display:block;font-size:1.05rem}.atheer-step button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:10px 16px;margin-top:8px;font:700 15px system-ui;cursor:pointer;min-height:46px}html[data-atheer-theme=dark] .atheer-path,html[data-atheer-theme=dark] .atheer-step{background:var(--lab-dark);color:var(--lab-soft);border-color:var(--lab-primary)}@media print{.atheer-path{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerPath)return;window.__atheerPath=true;
if(/classroom|certificate/.test(location.pathname))return;
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function attempts(){var n=0;['atheer-qudrat-progress-v2','atheer-qudrat-progress-v1','atheer-tachseeli-progress-v1'].forEach(function(k){var at=(read(k,{})||{}).attempts||{};Object.keys(at).forEach(function(s){n+=(at[s]||{}).total||0})});var log=read('atheer-lab-progress-v1',[]);return n+(Array.isArray(log)?log.length:0)}
function goTo(sel,texts){
 var el=sel&&document.querySelector(sel);
 if(!el)el=[].slice.call(document.querySelectorAll('button,a,h2,h3')).filter(function(b){return texts.test(b.textContent||'')})[0];
 if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('atheer-flash');setTimeout(function(){el.classList.remove('atheer-flash')},2200)}
}
function build(){
 if(!document.body||document.getElementById('atheerPath'))return;
 var att=attempts(),mistakes=read('atheer-mistakes-v1',[]),state=read('atheer-path-v1',{});
 var steps=[
  {n:'١) تحديد المستوى',d:'اختبار قصير يعرف مستواك ومن أين تبدأ.',done:att>0,btn:'ابدأ تحديد المستوى',fn:function(){goTo('#level',/تحديد المستوى/)}},
  {n:'٢) درس قصير',d:'افهم الفكرة بمثال محلول قبل التدريب.',done:!!state.lesson,btn:'افتح درسًا قصيرًا',fn:function(){state.lesson=true;try{localStorage.setItem('atheer-path-v1',JSON.stringify(state))}catch(e){}goTo('#lessons',/دروس التأسيس|درس قصير|دروس/)}},
  {n:'٣) تدريب',d:'أسئلة بتصحيح فوري وشرح «💡 اشرح لي».',done:att>=10,btn:'ابدأ التدريب',fn:function(){goTo('#training',/ابدأ التدريب|تدريب حسب|تدريب مفتوح|خطة اليوم/)}},
  {n:'٤) مراجعة الأخطاء',d:'راجع أخطاءك المحفوظة وافهم سبب كل خطأ.',done:false,btn:'راجع أخطائي'+(Array.isArray(mistakes)&&mistakes.length?' ('+mistakes.length+')':''),fn:function(){var b=document.getElementById('atheerToolsBtn');if(b)b.click();var tab=document.querySelector('#atheerTabs [data-tab="mistakes"]');if(tab)tab.click()}},
  {n:'٥) إعادة التدريب',d:'تدرّب من جديد على أضعف مهارة حتى تتحسن دقتك.',done:att>=20,btn:'أعد التدريب على ضعفي',fn:function(){goTo('#training',/خطة اليوم|ابدأ التدريب|تدريب حسب|تدريب مفتوح/)}},
  {n:'٦) المحاكاة',d:'اختبار تجريبي بمؤقت يقيس جاهزيتك، ونتيجته تقديرية.',done:!!state.sim,btn:'ابدأ المحاكاة',fn:function(){state.sim=true;try{localStorage.setItem('atheer-path-v1',JSON.stringify(state))}catch(e){}goTo('#exam',/محاكاة/)}}
 ];
 var sec=document.createElement('section');sec.className='atheer-path';sec.id='atheerPath';sec.setAttribute('aria-label','مسار المذاكرة');
 sec.innerHTML='<h2>🗺️ مسار مذاكرتك الواضح</h2><div class="atheer-steps">'
  +steps.map(function(s,i){return '<div class="atheer-step'+(s.done?' done':'')+'"><b>'+(s.done?'✅ ':'')+s.n+'</b><span>'+s.d+'</span><br><button type="button" data-step="'+i+'">'+s.btn+'</button></div>'}).join('')
  +'</div>';
 var smart=document.getElementById('atheerSmart');
 if(smart&&smart.parentNode)smart.parentNode.insertBefore(sec,smart.nextSibling);
 else{var main=document.querySelector('main')||document.body;main.insertBefore(sec,main.firstChild)}
 sec.querySelectorAll('[data-step]').forEach(function(b){b.onclick=function(){steps[+b.getAttribute('data-step')].fn()}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
setTimeout(build,600);
})();



/* ATHEER LAWS PROGRESS CERT v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-lpc{max-width:980px;margin:16px auto;padding:18px;border:2px solid var(--lab-accent);border-radius:20px;background:var(--lab-soft);color:var(--lab-primary);line-height:1.9}.atheer-lpc h2{margin:0 0 8px}.atheer-lpc button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}.atheer-lpc .formula,.atheer-lpc li{font-size:1.02rem}html[data-atheer-theme=dark] .atheer-lpc{background:var(--lab-dark);color:var(--lab-soft)}@media print{.atheer-lpc button{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerLpc)return;window.__atheerLpc=true;
if(/classroom|certificate/.test(location.pathname))return;
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function formulas(){
 var seen={},out=[];
 document.querySelectorAll('.formula,.law-en li').forEach(function(el){
  var t=(el.innerText||'').replace(/\s+/g,' ').trim();
  if(t&&t.length<220&&!seen[t]){seen[t]=1;out.push(t)}
 });
 return out.slice(0,30);
}
function progress(){
 var total=0,correct=0;
 ['atheer-qudrat-progress-v2','atheer-qudrat-progress-v1','atheer-tachseeli-progress-v1'].forEach(function(k){
  var at=(read(k,{})||{}).attempts||{};
  Object.keys(at).forEach(function(s){total+=(at[s]||{}).total||0;correct+=(at[s]||{}).correct||0});
 });
 var log=read('atheer-lab-progress-v1',[]);if(Array.isArray(log))total+=log.length;
 var m=read('atheer-mistakes-v1',[]),f=read('atheer-favorites-v1',[]);
 return{total:total,acc:total&&correct?Math.round(correct/total*100):null,mistakes:Array.isArray(m)?m.length:0,favs:Array.isArray(f)?f.length:0};
}
function build(){
 if(!document.body||document.getElementById('atheerLpc'))return;
 var p=progress(),laws=formulas(),saved=read('atheer-laws-v1',[]);
 var sec=document.createElement('section');sec.className='atheer-lpc';sec.id='atheerLpc';sec.setAttribute('aria-label','قوانيني وتقدمي وشهادتي');
 sec.innerHTML='<h2>📐 قوانيني وتقدمي وشهادتي</h2>'
  +'<p><b>متابعة تقدمي:</b> '+(p.total?('أنجزت '+p.total+' محاولة/تمرينًا على هذا الجهاز'+(p.acc!=null?' بدقة '+p.acc+'%':'')+'، وأخطاء محفوظة للمراجعة: '+p.mistakes+'، ومفضلة: '+p.favs+'.'):'ابدأ التدريب وستظهر متابعة تقدمك هنا تلقائيًا.')+'</p>'
  +'<div><button type="button" id="atheerSaveLaws">💾 احفظ قوانين هذا المعمل</button>'
  +'<button type="button" id="atheerPrintLaws">🖨️ اطبع قوانيني</button>'
  +'<button type="button" id="atheerGoProgress">🗺️ خريطة تقدمي</button>'
  +'<button type="button" id="atheerShareCert">🏆 شارك شهادة مستواي</button></div>'
  +'<div id="atheerLawsList">'+(saved.length?'<p><b>قوانينك المحفوظة ('+saved.length+'):</b></p><ul>'+saved.slice(0,15).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>':'<p>اضغط «احفظ قوانين هذا المعمل» لحفظ قوانينه هنا على جهازك.</p>')+'</div>';
 var path=document.getElementById('atheerPath');
 if(path&&path.parentNode)path.parentNode.insertBefore(sec,path.nextSibling);
 else{var main=document.querySelector('main')||document.body;main.insertBefore(sec,main.firstChild)}
 document.getElementById('atheerSaveLaws').onclick=function(){
  var all=read('atheer-laws-v1',[]);laws.forEach(function(x){if(all.indexOf(x)<0)all.push(x)});
  if(!laws.length)all.push(document.title+' — راجع دروس التأسيس لقوانين هذا المعمل');
  try{localStorage.setItem('atheer-laws-v1',JSON.stringify(all.slice(0,60)))}catch(e){}
  document.getElementById('atheerLawsList').innerHTML='<p><b>تم الحفظ ✅ قوانينك المحفوظة ('+all.length+'):</b></p><ul>'+all.slice(0,15).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>';
 };
 document.getElementById('atheerPrintLaws').onclick=function(){
  var all=read('atheer-laws-v1',[]);if(!all.length)all=laws;
  var w=open('','_blank');if(!w){alert('اسمح بالنوافذ المنبثقة للطباعة');return}
  w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>قوانيني — ATHEER LABS</title><style>body{font-family:system-ui;line-height:2;font-size:15pt}</style></head><body><h1>📐 قوانيني — ATHEER LABS</h1><ul>'
   +all.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')
   +'</ul><footer>© 2026 أثير محمد عبدالله قاسم — ATHEER LABS</footer>onload=function(){print()}<\/script></body></html>');
  w.document.close();
 };
 document.getElementById('atheerGoProgress').onclick=function(){
  var el=document.getElementById('frMap')||document.getElementById('atheerFriends');
  if(el)el.scrollIntoView({behavior:'smooth',block:'center'});
  else{var b=document.getElementById('atheerToolsBtn');if(b)b.click();var tab=document.querySelector('#atheerTabs [data-tab="plan"]');if(tab)tab.click()}
 };
 document.getElementById('atheerShareCert').onclick=function(){
  var share=document.getElementById('sugCertShare'),host=document.getElementById('atheerSuggest');
  if(host)host.scrollIntoView({behavior:'smooth',block:'center'});
  if(share)setTimeout(function(){share.click()},700);
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
setTimeout(build,900);
})();



/* ATHEER BENEFITS v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-benefit{border:2px dashed var(--lab-accent);border-radius:14px;padding:12px 16px;margin:12px 0;background:var(--lab-soft);color:var(--lab-primary);line-height:1.9;font-size:1.02rem}html[data-atheer-theme=dark] .atheer-benefit{background:var(--lab-dark);color:var(--lab-soft)}";document.head.appendChild(st)})();

(function(){
if(window.__atheerBenefits)return;window.__atheerBenefits=true;
var ITEMS=[
 ['askExplain','💬 فائدة «اسأل واشرح لي»: اكتب أي سؤال أو قانون لا تفهمه، وستحصل على شرح مكتوب مبسط خطوة بخطوة من دروس المعمل — مثال: «اشرح لي النسبة المئوية».'],
 ['atheerSuggest','📷 فائدة تصوير السؤال: صوّر سؤالًا من كتابك أو واجبك، وسنقرأ نصه على جهازك (الصورة لا تُرفع لأي خادم) ثم نشرحه مكتوبًا. راجع النص المقروء وصحّحه قبل الشرح.'],
 ['atheerFriends','👥 فائدة تحدي الأصدقاء: أنشئ رمزًا وشاركه، وسيحل صديقك الأسئلة نفسها تمامًا، ثم تقارنان النقاط والوقت — تدريب ممتع دون تسجيل.']
];
function add(){
 ITEMS.forEach(function(it){
  var host=document.getElementById(it[0]);if(!host||host.querySelector('.atheer-benefit'))return;
  var d=document.createElement('div');d.className='atheer-benefit';d.textContent=it[1];
  var h=host.querySelector('h2,h3');if(h&&h.nextSibling)host.insertBefore(d,h.nextSibling);else host.insertBefore(d,host.firstChild);
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
setTimeout(add,1000);setTimeout(add,3000);
})();



/* ATHEER ENCOURAGE v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-toast{position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:99995;background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:11px 20px;font:700 16px system-ui;box-shadow:0 6px 22px rgba(0,0,0,.3);display:none;max-width:92vw;text-align:center}";document.head.appendChild(st)})();

(function(){
if(window.__atheerEncourage)return;window.__atheerEncourage=true;
var MSGS=['🌟 أحسنت! خطوة صغيرة كل يوم تصنع فرقًا.','💪 رائع! أكمل، أنت تتقدم.','⭐ ممتاز! فهمك يتحسن مع كل محاولة.','🚀 جميل! الخطوة التالية أسهل الآن.','🏆 برافو! استمر، قربت من هدفك.'];
var i=0,timer=null;
function toast(){
 var el=document.getElementById('atheerToast');
 if(!el){el=document.createElement('div');el.className='atheer-toast';el.id='atheerToast';el.setAttribute('role','status');document.body.appendChild(el)}
 el.textContent=MSGS[i++%MSGS.length];el.style.display='block';
 clearTimeout(timer);timer=setTimeout(function(){el.style.display='none'},2600);
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('#atheerPath [data-step],#atheerSmartGo,#atheerSaveLaws,#atheerShareCert');
 if(b)setTimeout(toast,350);
},true);
document.addEventListener('change',function(e){
 if(e.target&&e.target.matches&&e.target.matches('#atheerTabBody [data-task]')&&e.target.checked)toast();
},true);
})();



/* ATHEER LEVEL FUN v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-level{max-width:980px;margin:16px auto;padding:18px;border:3px solid var(--lab-accent);border-radius:20px;background:linear-gradient(180deg,var(--lab-soft),var(--lab-soft));color:var(--lab-primary);line-height:1.9}.atheer-level h2{margin:0 0 6px}.atheer-level .bar{height:16px;background:var(--lab-soft);border-radius:999px;overflow:hidden;margin:8px 0}.atheer-level .bar i{display:block;height:100%;background:linear-gradient(90deg,#c98f04,#1e7d46);border-radius:999px}.atheer-level button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}html[data-atheer-theme=dark] .atheer-level{background:var(--lab-dark);color:var(--lab-soft)}@media print{.atheer-level{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerLevel)return;window.__atheerLevel=true;
if(/classroom|certificate/.test(location.pathname))return;
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function stats(){
 var total=0,correct=0;
 ['atheer-qudrat-progress-v2','atheer-qudrat-progress-v1','atheer-tachseeli-progress-v1'].forEach(function(k){
  var at=(read(k,{})||{}).attempts||{};
  Object.keys(at).forEach(function(s){total+=(at[s]||{}).total||0;correct+=(at[s]||{}).correct||0});
 });
 var log=read('atheer-lab-progress-v1',[]);if(Array.isArray(log)){total+=log.length;correct+=log.length}
 return{total:total,correct:correct,acc:total?Math.round(correct/total*100):null};
}
var LEVELS=[[0,'🌱 بداية الطريق'],[40,'🌿 يتطور'],[60,'⭐ جيد جدًا'],[75,'🚀 متقدم'],[90,'🏆 متقن']];
var CHALLENGES=['🎯 تحدي قصير: 5 أسئلة دون خطأ واحد!','⏱️ تحدي السرعة: 10 أسئلة في 5 دقائق!','⭐ تحدي النجوم: اجمع نجمة سؤال اليوم!','👥 تحدي صديق: شارك رمزًا وقارنا النقاط!','📷 تحدي الصورة: صوّر سؤالًا صعبًا واشرحه!','📒 تحدي الأخطاء: راجع 5 أخطاء وصحّحها!'];
function build(){
 if(!document.body||document.getElementById('atheerLevel'))return;
 var s=stats(),stars=Math.floor(s.correct/5);
 var lvl=LEVELS[0],next=null;
 LEVELS.forEach(function(l,i){if(s.acc!=null&&s.acc>=l[0]){lvl=l;next=LEVELS[i+1]||null}});
 var pct=s.acc==null?0:s.acc;
 var day=Math.floor(Date.now()/864e5),challenge=CHALLENGES[day%CHALLENGES.length];
 var sec=document.createElement('section');sec.className='atheer-level';sec.id='atheerLevel';sec.setAttribute('aria-label','مستواي ونجومي');
 sec.innerHTML='<h2>🎮 مستواي: '+lvl[1]+' &nbsp;⭐ '+stars+' نجمة</h2>'
  +(s.total?('<p>دقتك <b>'+pct+'%</b> من '+s.total+' محاولة على هذا الجهاز.'
    +(next?' باقي '+(next[0]-pct)+'% دقة لتصل إلى «'+next[1]+'».':' وصلت لأعلى مستوى، حافظ عليه بالمحاكاة!')+'</p>')
   :'<p>ابدأ تحديد المستوى أو تدريبًا قصيرًا، وسيظهر مستواك ونجومك هنا.</p>')
  +'<div class="bar" role="progressbar" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div>'
  +'<p><b>تحدي اليوم الممتع:</b> '+challenge+'</p>'
  +'<button type="button" id="atheerFunGo">🎲 تحدي قصير الآن</button>'
  +'<button type="button" id="atheerFunMix">🔀 نوّع تدريبي</button>';
 var laws=document.getElementById('atheerLpc');
 if(laws&&laws.parentNode)laws.parentNode.insertBefore(sec,laws.nextSibling);
 else{var main=document.querySelector('main')||document.body;main.insertBefore(sec,main.firstChild)}
 function go(texts,sel){
  var el=sel&&document.querySelector(sel);
  if(!el)el=[].slice.call(document.querySelectorAll('button,a,h2,h3')).filter(function(b){return texts.test(b.textContent||'')})[0];
  if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('atheer-flash');setTimeout(function(){el.classList.remove('atheer-flash')},2200)}
 }
 document.getElementById('atheerFunGo').onclick=function(){go(/تحدي 5 دقائق|سؤال اليوم|تدريب سريع|تحدي الأصدقاء/,'#atheerFriends')};
 document.getElementById('atheerFunMix').onclick=function(){
  var opts=[[/تحديد المستوى/,'#level'],[/دروس التأسيس/,'#lessons'],[/تدريب حسب/,'#training'],[/محاكاة/,'#exam'],[/تصوير|صوّر السؤال/,'#atheerSuggest']];
  var pick=opts[Math.floor(Math.random()*opts.length)];go(pick[0],pick[1]);
 };
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
setTimeout(build,1100);
})();



/* ATHEER FOUNDATION v1 */
(function(){var st=document.createElement('style');st.textContent=".atheer-found{max-width:980px;margin:16px auto;padding:18px;border:2px solid var(--lab-border);border-radius:20px;background:#fff;color:var(--lab-primary);line-height:1.9}.atheer-found h2{margin:0 0 8px}.atheer-found .stages{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}.atheer-found .stage{border:2px solid var(--lab-soft);border-radius:16px;padding:14px;background:var(--lab-soft)}.atheer-found .stage.done{border-color:#1e7d46;background:#eefaf2}.atheer-found button{background:var(--lab-primary);color:#fff;border:0;border-radius:999px;padding:10px 16px;margin-top:8px;font:700 15px system-ui;cursor:pointer;min-height:46px}html[data-atheer-theme=dark] .atheer-found,html[data-atheer-theme=dark] .atheer-found .stage{background:var(--lab-dark);color:var(--lab-soft);border-color:var(--lab-primary)}@media print{.atheer-found{display:none!important}}";document.head.appendChild(st)})();

(function(){
if(window.__atheerFoundation)return;window.__atheerFoundation=true;
if(/classroom|certificate/.test(location.pathname))return;
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function attempts(){var n=0;['atheer-qudrat-progress-v2','atheer-qudrat-progress-v1','atheer-tachseeli-progress-v1'].forEach(function(k){var at=(read(k,{})||{}).attempts||{};Object.keys(at).forEach(function(s){n+=(at[s]||{}).total||0})});var log=read('atheer-lab-progress-v1',[]);return n+(Array.isArray(log)?log.length:0)}
function build(){
 if(!document.body||document.getElementById('atheerFoundation'))return;
 var att=attempts(),isCode=/python|sql/i.test(location.pathname+document.title);
 var stages=isCode?[
  {n:'١) الأساسيات',d:'المتغيرات والطباعة والإدخال والشروط.',done:att>=5,btn:'ابدأ الأساسيات'},
  {n:'٢) البناء',d:'الحلقات والدوال والقوائم/الاستعلامات والربط.',done:att>=15,btn:'أكمل البناء'},
  {n:'٣) الإتقان',d:'مشاريع قصيرة وأخطاء شائعة وتحديات.',done:att>=30,btn:'تحدَّ نفسك'}
 ]:[
  {n:'١) الأساسيات',d:'العمليات والكسور والنسب والمعادلات البسيطة.',done:att>=10,btn:'ابدأ الأساسيات'},
  {n:'٢) البناء',d:'النسبة والتناسب والهندسة والمتتابعات والاحتمال.',done:att>=30,btn:'أكمل البناء'},
  {n:'٣) الإتقان',d:'أفكار مركبة وسرعة ومحاكاة كاملة.',done:att>=60,btn:'تحدَّ نفسك'}
 ];
 var sec=document.createElement('section');sec.className='atheer-found';sec.id='atheerFoundation';sec.setAttribute('aria-label','التأسيس المتدرج');
 sec.innerHTML='<h2>🧱 تأسيس قوي متدرج — من الأساسيات للإتقان</h2><p>لا تقفز: أتقن كل مرحلة بدرس قصير ثم تدريب، وستُعلَّم المرحلة ✅ تلقائيًا مع تقدمك.</p><div class="stages">'
  +stages.map(function(s,i){return '<div class="stage'+(s.done?' done':'')+'"><b>'+(s.done?'✅ ':'')+s.n+'</b><br>'+s.d+'<br><button type="button" data-stage="'+i+'">'+s.btn+'</button></div>'}).join('')
  +'</div>';
 var lvl=document.getElementById('atheerLevel');
 if(lvl&&lvl.parentNode)lvl.parentNode.insertBefore(sec,lvl.nextSibling);
 else{var main=document.querySelector('main')||document.body;main.insertBefore(sec,main.firstChild)}
 sec.querySelectorAll('[data-stage]').forEach(function(b){b.onclick=function(){
  var i=+b.getAttribute('data-stage');
  var sel=i===0?'#lessons':i===1?'#training':'#exam';
  var el=document.querySelector(sel)||[].slice.call(document.querySelectorAll('button,a,h2,h3')).filter(function(x){return /دروس التأسيس|تدريب حسب|محاكاة|ابدأ التدريب/.test(x.textContent||'')})[0];
  if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.add('atheer-flash');setTimeout(function(){el.classList.remove('atheer-flash')},2200)}
 }});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
setTimeout(build,1300);
})();



/* ATHEER FEEDBACK BUTTONS v1 */
(function(){function build(){if(!document.body||document.getElementById('atheerFeedbackBtns'))return;
if(/classroom|certificate/.test(location.pathname))return;
var d=document.createElement('div');d.id='atheerFeedbackBtns';d.dir='rtl';
d.style.cssText='display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:22px auto;padding:16px;max-width:820px';
d.innerHTML='<a href="https://docs.google.com/forms/d/e/1FAIpQLSfmLWEpFYng74PyprCIosic6tGOwONxQQQKO4GBvPZ3vxKb-g/viewform" target="_blank" rel="noopener" style="background:var(--lab-accent);color:var(--lab-primary);border:2px solid var(--lab-primary);border-radius:999px;padding:12px 22px;font:700 17px system-ui;text-decoration:none;min-height:48px;display:inline-flex;align-items:center">⭐ قيّم تجربتك</a>'
+'<a href="https://docs.google.com/forms/d/e/1FAIpQLSfWdUsWNTLD7cZsQrUNhcI9ItoeFKHpCIb0ivrY433_2s7qdA/viewform" target="_blank" rel="noopener" style="background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:12px 22px;font:700 17px system-ui;text-decoration:none;min-height:48px;display:inline-flex;align-items:center">🛠️ الإبلاغ عن مشكلة أو تقديم اقتراح</a>';
document.body.appendChild(d);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();setTimeout(build,1200);})();
/* ATHEER LABS details v1: home, how-to, font size, device progress */
(function(){if(document.getElementById('atheer-details-bar'))return;function ready(f){document.readyState==='loading'?document.addEventListener('DOMContentLoaded',f):f()}
ready(function(){var bar=document.createElement('div');bar.id='atheer-details-bar';bar.dir='rtl';
bar.style.cssText='position:fixed;top:8px;inset-inline-start:8px;z-index:9998;display:flex;gap:6px;flex-wrap:wrap;font-family:inherit';
var fs=parseFloat(localStorage.getItem('atheer-font-scale')||'1');document.documentElement.style.fontSize=(16*fs)+'px';
function btn(t,fn){var b=document.createElement('button');b.textContent=t;b.style.cssText='background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:999px;padding:8px 12px;cursor:pointer;font-size:14px';b.onclick=fn;bar.appendChild(b);return b}
btn('🏠 الرئيسية',function(){location.href='https://atheer-labs.com/'});
btn('❓ كيف أستخدم المعمل؟',function(){alert('اختر درسًا أو تمرينًا، اكتب الحل أو الكود، اضغط تشغيل/تحقق، اقرأ الشرح المكتوب، ثم راجع أخطاءك وكرر التدريب. تقدمك محفوظ على هذا الجهاز.')});
btn('A+',function(){fs=Math.min(1.4,fs+0.1);localStorage.setItem('atheer-font-scale',fs);document.documentElement.style.fontSize=(16*fs)+'px'});
btn('A-',function(){fs=Math.max(0.85,fs-0.1);localStorage.setItem('atheer-font-scale',fs);document.documentElement.style.fontSize=(16*fs)+'px'});
var p=document.createElement('span');p.style.cssText='background:var(--lab-soft);color:var(--lab-primary);border:2px solid var(--lab-accent);border-radius:999px;padding:8px 12px;font-size:14px';
var done=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/progress|attempt|score|completed|done/i.test(k))done++}}catch(e){}
p.textContent='📈 تقدمي على هذا الجهاز: '+(done?done+' سجل تقدم':'ابدأ أول تمرين');bar.appendChild(p);
document.body.appendChild(bar)})})();


/* ATHEER 3D icon */
(function(){var sql=/sql/i.test(location.pathname);var d=document.createElement('div');d.className='lab-hero-icon';d.setAttribute('aria-hidden','true');d.style.cssText='text-align:center;padding:6px';d.innerHTML=sql?'<img class="lab3d" src="data:image/webp;base64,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" alt="" aria-hidden="true" width="260" loading="lazy" decoding="async">':'<img class="lab3d" src="data:image/webp;base64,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" alt="" aria-hidden="true" width="260" loading="lazy" decoding="async">';var s=document.createElement('style');s.textContent='.lab3d{width:104px;height:auto;object-fit:contain;filter:drop-shadow(0 10px 12px rgba(0,0,0,.18))}';document.head.appendChild(s);var h=document.querySelector('header')||document.body;h.insertBefore(d,h.firstChild);})();
/* /ATHEER 3D icon */

/* ATHEER acceptance guard: errors, accessibility, editor autosave */
(function(){if(window.__atheerAcceptance)return;window.__atheerAcceptance=1;
var st=document.createElement('style');st.textContent=':focus-visible{outline:3px solid var(--lab-accent)!important;outline-offset:2px}html{scroll-padding-bottom:45vh}textarea,input,select{font-size:max(16px,1em)}@media(max-width:640px){textarea:focus,input:focus{scroll-margin-bottom:45vh}}';document.head.appendChild(st);
var live=document.createElement('div');live.setAttribute('aria-live','polite');live.setAttribute('role','status');live.style.cssText='position:fixed;inset-inline:12px;bottom:12px;z-index:100000;display:none;background:var(--lab-primary);color:#fff;border:2px solid var(--lab-accent);border-radius:14px;padding:12px 14px;font:700 16px system-ui;line-height:1.7;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.3)';
function show(msg,retry){live.innerHTML='';var s=document.createElement('span');s.textContent=msg;live.appendChild(s);
 if(retry){var b=document.createElement('button');b.type='button';b.textContent='🔄 إعادة المحاولة';b.style.cssText='margin-inline-start:10px;min-height:44px;border:0;border-radius:999px;padding:8px 16px;font:800 15px system-ui;cursor:pointer';b.onclick=function(){location.reload()};live.appendChild(b)}
 var x=document.createElement('button');x.type='button';x.setAttribute('aria-label','إغلاق التنبيه');x.textContent='✕';x.style.cssText='margin-inline-start:8px;min-height:44px;min-width:44px;border:2px solid #fff;background:transparent;color:#fff;border-radius:999px;cursor:pointer';x.onclick=function(){live.style.display='none'};live.appendChild(x);live.style.display='block'}
function ready(){document.body.appendChild(live);
 window.addEventListener('error',function(e){if(e&&e.message&&/ResizeObserver loop/.test(e.message))return;show('حدث خطأ غير متوقع. عملك المحفوظ على هذا الجهاز لم يُحذف؛ جرّب إعادة المحاولة، وإن تكرر أبلغنا من زر الإبلاغ.',true)});
 window.addEventListener('unhandledrejection',function(){show('تعذّر إكمال عملية. تحقق من الاتصال ثم أعد المحاولة؛ عملك المحفوظ على هذا الجهاز لم يُحذف.',true)});
 window.addEventListener('offline',function(){show('انقطع الاتصال. التدريب المحمّل يعمل دون إنترنت، وسيُستأنف الاتصال تلقائيًا عند عودته.',false)});
 window.addEventListener('online',function(){show('عاد الاتصال بالإنترنت ✅',false);setTimeout(function(){live.style.display='none'},4000)});
 /* Autosave code/text editors only; never passwords, names, class codes or file inputs. */
 var page=location.pathname.replace(/[^a-z0-9]+/gi,'-');
 function eligible(el){var id=(el.id+' '+el.name+' '+el.className).toLowerCase();return el.tagName==='TEXTAREA'&&!/pass|name|class|code-|student|teacher|email|phone/.test(id)}
 function bind(){document.querySelectorAll('textarea').forEach(function(el,i){if(!eligible(el)||el.dataset.atheerSave)return;el.dataset.atheerSave=1;var k='atheer-editor-v1:'+page+':'+(el.id||i);
   try{var v=localStorage.getItem(k);if(v&&v.indexOf('atheer_audit_test.csv')<0&&v!==el.value){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}}catch(e){}
   el.addEventListener('input',function(){try{localStorage.setItem(k,el.value.slice(0,200000))}catch(e){show('تعذّر الحفظ التلقائي على هذا الجهاز. انسخ عملك أو صدّره حتى لا يضيع.',false)}})})}
 bind();new MutationObserver(function(){bind()}).observe(document.body,{childList:true,subtree:true});
 setTimeout(function(){var t=(document.body&&document.body.innerText)||'';if(/جارٍ التحميل|جاري التحميل|Loading\.\.\./i.test(t))show('طال التحميل أكثر من المعتاد. تحقق من الاتصال ثم أعد المحاولة؛ لن تُحذف بياناتك المحفوظة.',true)},25000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();})();
/* /ATHEER acceptance guard */

/* ATHEER visual system */
(function(){var sql=/sql/i.test(location.pathname);var p=sql?{a:'#6D1220',b:'#7A1626',c:'#C04A63',s:'#FBE9EC',bg:'#FFFAFA',t:'#3D0A12',bd:'#F0C4CE',d:'#2A0810',d2:'#3D0F18'}:{a:'#1D4ED8',b:'#1D4ED8',c:'#60A5FA',s:'#EFF6FF',bg:'#F8FBFF',t:'#172554',bd:'#BFDBFE',d:'#0B1B3A',d2:'#12275C'};
var st=document.createElement('style');st.id='atheer-visual-system';
st.textContent=':root{--lab-primary:'+p.a+';--lab-btn:'+p.b+';--lab-accent:'+p.c+';--lab-soft:'+p.s+';--lab-bg:'+p.bg+';--lab-text:'+p.t+';--lab-border:'+p.bd+';--lab-dark:'+p.d+';--lab-dark2:'+p.d2+';--lab-success:#1E7D46;--lab-error:#B3261E;--lab-warning:#92400E}'
+'body{background:var(--lab-bg)!important;color:var(--lab-text)}h1,h2,h3,h4{color:var(--lab-primary)!important}a{color:var(--lab-primary)}'
+'button:not(.opt):not(.choice),.btn{background:var(--lab-btn)!important;color:#fff!important;border-color:var(--lab-accent)!important;border-radius:12px}'
+'button:hover{filter:brightness(1.12)}button:active{filter:brightness(.94)}button:disabled{opacity:.55;cursor:not-allowed}'
+'input,select,textarea{border:1.5px solid var(--lab-border)!important;border-radius:10px}input:focus,select:focus,textarea:focus{outline:3px solid var(--lab-accent)}'
+'table{border-color:var(--lab-border)}th{background:var(--lab-primary)!important;color:#fff!important}td{border-color:var(--lab-border)!important}'
+'.card,.panel,.box{background:#fff;border-color:var(--lab-border)!important}progress{accent-color:var(--lab-btn)}'
+'[class*=timer]{background:var(--lab-soft)!important;color:var(--lab-primary)!important;border:2px solid var(--lab-accent)!important}'
+'dialog,[class*=modal],[class*=popup]{background:var(--lab-bg)!important;color:var(--lab-text)!important;border:2px solid var(--lab-accent)!important}'
+':focus-visible{outline:3px solid var(--lab-accent);outline-offset:2px}'
+'@media(prefers-color-scheme:dark){body{background:var(--lab-dark)!important;color:var(--lab-soft)}h1,h2,h3,h4{color:var(--lab-accent)!important}.card,.panel,.box{background:var(--lab-dark2)!important;color:var(--lab-soft)!important}input,select,textarea{background:var(--lab-dark)!important;color:var(--lab-soft)!important}}'
+'html[data-atheer-theme=dark] body{background:var(--lab-dark)!important;color:var(--lab-soft)!important}';
document.head.appendChild(st);})();
/* /ATHEER visual system */
