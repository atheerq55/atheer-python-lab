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
    style.textContent='#atheer-explain-btn{position:fixed;bottom:18px;left:18px;z-index:99999;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:12px 18px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}#atheer-explain-panel{position:fixed;bottom:76px;left:18px;z-index:99999;width:min(92vw,380px);background:#fff;color:#12355b;border:2px solid #d9a441;border-radius:16px;padding:14px;font:17px/1.85 system-ui;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}#atheer-explain-panel textarea{width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:10px;padding:9px;font:inherit}#atheer-explain-panel button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:9px 14px;margin:6px 2px;font:700 15px system-ui;cursor:pointer}#atheer-explain-out{background:#fdf6e3;border-radius:10px;padding:10px;min-height:52px}';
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
      b.style.cssText='background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:9px 16px;margin:8px 4px;font:700 15px system-ui;cursor:pointer';
      var out=document.createElement('div');
      out.style.cssText='display:none;white-space:pre-line;background:#fdf6e3;color:#12355b;border-radius:12px;padding:12px;margin:8px 0;line-height:1.9;font:16px system-ui';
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
(function(){var h=document.createElement('div');h.innerHTML="<!-- ATHEER TOOLS v1: font + dark + speed -->\n<script>try{var _t=localStorage.getItem('atheer-theme');if(_t==='dark'||(!_t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.setAttribute('data-atheer-theme','dark');}catch(e){}</script>\n<style id=\"atheer-readability\">\nhtml{font-size:18px;-webkit-text-size-adjust:100%}\nbody{font-size:1.05rem;line-height:1.9}\np,li,label,td,th{font-size:1.02rem}\nbutton,.btn,input,select,textarea{font-size:1.02rem}\nbutton,.btn{min-height:48px}\ninput,select,textarea{font-size:17px;min-height:48px}\nsmall,.note{font-size:.95rem}\nimg{max-width:100%}\n.atheer-tools-bar{position:fixed;top:10px;left:10px;z-index:99990;display:flex;gap:8px}\n.atheer-tools-bar button{background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:10px 16px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25);min-height:48px}\n.atheer-panel{position:fixed;top:66px;left:10px;z-index:99991;width:min(94vw,430px);max-height:82vh;overflow:auto;background:#fff;color:#12355b;border:2px solid #d9a441;border-radius:18px;padding:14px;font:17px/1.8 system-ui;box-shadow:0 10px 34px rgba(0,0,0,.32);display:none}\n.atheer-panel.open{display:block}\n.atheer-panel h3{margin:4px 0 8px;font-size:1.15rem}\n.atheer-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}\n.atheer-tabs button{background:#e8eff7;color:#12355b;border:1.5px solid #b9cbe2;border-radius:999px;padding:8px 12px;font:700 15px system-ui;cursor:pointer;min-height:44px}\n.atheer-tabs button.on{background:#12355b;color:#fff}\n.atheer-panel input[type=search],.atheer-panel input[type=text]{width:100%;box-sizing:border-box;border:1.5px solid #b9cbe2;border-radius:12px;padding:11px;font:inherit;background:#fff;color:#12355b}\n.atheer-item{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;border:1px solid #d7e2f0;border-radius:12px;padding:10px 12px;margin:8px 0;background:#f8fbff}\n.atheer-item button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:7px 12px;font:700 14px system-ui;cursor:pointer;min-height:40px;flex:none}\n.atheer-item .star{background:#fff;color:#b8860b;border:1.5px solid #d9a441}\n.atheer-panel .act{background:#12355b;color:#fff;border:0;border-radius:999px;padding:10px 16px;margin:6px 2px;font:700 15px system-ui;cursor:pointer;min-height:46px}\n.atheer-panel details{border:1px dashed #b9cbe2;border-radius:12px;padding:9px 12px;margin:8px 0;background:#fffdf6}\n.atheer-panel summary{cursor:pointer;font-weight:700}\n.atheer-check{display:flex;gap:10px;align-items:flex-start;border:1px solid #d7e2f0;border-radius:12px;padding:10px 12px;margin:8px 0;background:#f8fbff}\n.atheer-check input{width:24px;height:24px;flex:none;margin-top:4px}\n.atheer-resume{position:fixed;bottom:18px;right:18px;z-index:99990;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:11px 16px;font:700 15px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3);display:none;min-height:48px}\n.atheer-flash{outline:4px solid #d9a441!important;outline-offset:3px;border-radius:12px}\nhtml[data-atheer-theme=dark] body{background:#0f172a!important;color:#e5edf7!important}\nhtml[data-atheer-theme=dark] .card,html[data-atheer-theme=dark] section,html[data-atheer-theme=dark] article,html[data-atheer-theme=dark] .ex,html[data-atheer-theme=dark] .fr-q,html[data-atheer-theme=dark] .simple-box{background:#16233c!important;color:#e5edf7!important;border-color:#334a6b!important}\nhtml[data-atheer-theme=dark] h1,html[data-atheer-theme=dark] h2,html[data-atheer-theme=dark] h3,html[data-atheer-theme=dark] h4{color:#f3d27a!important}\nhtml[data-atheer-theme=dark] p,html[data-atheer-theme=dark] li,html[data-atheer-theme=dark] label,html[data-atheer-theme=dark] td,html[data-atheer-theme=dark] th,html[data-atheer-theme=dark] .note,html[data-atheer-theme=dark] small{color:#dbe7f5!important}\nhtml[data-atheer-theme=dark] a{color:#93c5fd!important}\nhtml[data-atheer-theme=dark] input,html[data-atheer-theme=dark] select,html[data-atheer-theme=dark] textarea{background:#0b1220!important;color:#e5edf7!important;border-color:#475f83!important}\nhtml[data-atheer-theme=dark] table{background:#16233c!important;color:#e5edf7!important}\nhtml[data-atheer-theme=dark] .atheer-panel{background:#16233c;color:#e5edf7}\nhtml[data-atheer-theme=dark] .atheer-item,html[data-atheer-theme=dark] .atheer-check{background:#0f1c33;border-color:#334a6b}\nhtml[data-atheer-theme=dark] .atheer-panel details{background:#0f1c33;border-color:#475f83}\nhtml[data-atheer-theme=dark] .atheer-tabs button{background:#0f1c33;color:#e5edf7;border-color:#475f83}\nhtml[data-atheer-theme=dark] .atheer-tabs button.on{background:#d9a441;color:#16233c}\nhtml[data-atheer-theme=dark] footer{color:#cbd5e1!important}\n@media(max-width:640px){html{font-size:18.5px}.atheer-panel{left:3vw;width:94vw}}\n@media print{.atheer-tools-bar,.atheer-panel,.atheer-resume,#atheer-explain-btn,#atheer-explain-panel{display:none!important}body{background:#fff!important;color:#000!important;font-size:13pt}button{display:none!important}a{color:#000!important;text-decoration:none}}\n</style>\n";[].slice.call(h.children).forEach(function(n){if(n.tagName==='SCRIPT'){try{eval(n.textContent)}catch(e){}}else document.head.appendChild(n)});})();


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
  var html='<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>ملخصي — ATHEER LABS</title><style>body{font-family:system-ui;line-height:1.9;font-size:15pt;color:#111}h1{color:#12355b}.box{border:1px solid #999;border-radius:12px;padding:12px;margin:10px 0}</style></head><body>'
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
(function(){var st=document.createElement('style');st.textContent=".atheer-btn-hint{display:block;font-size:.86rem;font-weight:400;opacity:.82;line-height:1.6;margin:3px 2px 8px;text-align:right}html[data-atheer-theme=dark] .atheer-btn-hint{color:#cbd5e1}@media print{.atheer-btn-hint{display:none!important}}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-smart{max-width:980px;margin:16px auto;padding:18px;border:3px solid #d9a441;border-radius:20px;background:linear-gradient(180deg,#fffdf6,#fdf6e3);color:#12355b;line-height:1.9;font-size:1.05rem}.atheer-smart h2{margin:0 0 6px}.atheer-smart button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}html[data-atheer-theme=dark] .atheer-smart{background:#16233c;color:#e5edf7}@media print{.atheer-smart{display:none!important}}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-path{max-width:980px;margin:16px auto;padding:18px;border:2px solid #b9cbe2;border-radius:20px;background:#fff;color:#12355b;line-height:1.8}.atheer-path h2{margin:0 0 10px}.atheer-steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.atheer-step{border:2px solid #d7e2f0;border-radius:16px;padding:14px;background:#f8fbff}.atheer-step.done{border-color:#1e7d46;background:#eefaf2}.atheer-step b{display:block;font-size:1.05rem}.atheer-step button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:10px 16px;margin-top:8px;font:700 15px system-ui;cursor:pointer;min-height:46px}html[data-atheer-theme=dark] .atheer-path,html[data-atheer-theme=dark] .atheer-step{background:#16233c;color:#e5edf7;border-color:#334a6b}@media print{.atheer-path{display:none!important}}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-lpc{max-width:980px;margin:16px auto;padding:18px;border:2px solid #d9a441;border-radius:20px;background:#fffdf6;color:#12355b;line-height:1.9}.atheer-lpc h2{margin:0 0 8px}.atheer-lpc button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}.atheer-lpc .formula,.atheer-lpc li{font-size:1.02rem}html[data-atheer-theme=dark] .atheer-lpc{background:#16233c;color:#e5edf7}@media print{.atheer-lpc button{display:none!important}}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-benefit{border:2px dashed #d9a441;border-radius:14px;padding:12px 16px;margin:12px 0;background:#fffdf6;color:#12355b;line-height:1.9;font-size:1.02rem}html[data-atheer-theme=dark] .atheer-benefit{background:#16233c;color:#e5edf7}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-toast{position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:99995;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:11px 20px;font:700 16px system-ui;box-shadow:0 6px 22px rgba(0,0,0,.3);display:none;max-width:92vw;text-align:center}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-level{max-width:980px;margin:16px auto;padding:18px;border:3px solid #d9a441;border-radius:20px;background:linear-gradient(180deg,#fffdf6,#fdf6e3);color:#12355b;line-height:1.9}.atheer-level h2{margin:0 0 6px}.atheer-level .bar{height:16px;background:#f0e2bd;border-radius:999px;overflow:hidden;margin:8px 0}.atheer-level .bar i{display:block;height:100%;background:linear-gradient(90deg,#c98f04,#1e7d46);border-radius:999px}.atheer-level button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:11px 18px;margin:6px 2px;font:700 16px system-ui;cursor:pointer;min-height:48px}html[data-atheer-theme=dark] .atheer-level{background:#16233c;color:#e5edf7}@media print{.atheer-level{display:none!important}}";document.head.appendChild(st)})();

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
(function(){var st=document.createElement('style');st.textContent=".atheer-found{max-width:980px;margin:16px auto;padding:18px;border:2px solid #b9cbe2;border-radius:20px;background:#fff;color:#12355b;line-height:1.9}.atheer-found h2{margin:0 0 8px}.atheer-found .stages{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px}.atheer-found .stage{border:2px solid #d7e2f0;border-radius:16px;padding:14px;background:#f8fbff}.atheer-found .stage.done{border-color:#1e7d46;background:#eefaf2}.atheer-found button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:10px 16px;margin-top:8px;font:700 15px system-ui;cursor:pointer;min-height:46px}html[data-atheer-theme=dark] .atheer-found,html[data-atheer-theme=dark] .atheer-found .stage{background:#16233c;color:#e5edf7;border-color:#334a6b}@media print{.atheer-found{display:none!important}}";document.head.appendChild(st)})();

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
d.innerHTML='<a href="https://docs.google.com/forms/d/e/1FAIpQLSfmLWEpFYng74PyprCIosic6tGOwONxQQQKO4GBvPZ3vxKb-g/viewform" target="_blank" rel="noopener" style="background:#d9a441;color:#12355b;border:2px solid #12355b;border-radius:999px;padding:12px 22px;font:700 17px system-ui;text-decoration:none;min-height:48px;display:inline-flex;align-items:center">⭐ قيّم تجربتك</a>'
+'<a href="https://docs.google.com/forms/d/e/1FAIpQLSfWdUsWNTLD7cZsQrUNhcI9ItoeFKHpCIb0ivrY433_2s7qdA/viewform" target="_blank" rel="noopener" style="background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:12px 22px;font:700 17px system-ui;text-decoration:none;min-height:48px;display:inline-flex;align-items:center">🛠️ الإبلاغ عن مشكلة أو تقديم اقتراح</a>';
document.body.appendChild(d);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();setTimeout(build,1200);})();
/* ATHEER LABS details v1: home, how-to, font size, device progress */
(function(){if(document.getElementById('atheer-details-bar'))return;function ready(f){document.readyState==='loading'?document.addEventListener('DOMContentLoaded',f):f()}
ready(function(){var bar=document.createElement('div');bar.id='atheer-details-bar';bar.dir='rtl';
bar.style.cssText='position:fixed;top:8px;inset-inline-start:8px;z-index:9998;display:flex;gap:6px;flex-wrap:wrap;font-family:inherit';
var fs=parseFloat(localStorage.getItem('atheer-font-scale')||'1');document.documentElement.style.fontSize=(16*fs)+'px';
function btn(t,fn){var b=document.createElement('button');b.textContent=t;b.style.cssText='background:#1e3a5f;color:#fff;border:2px solid #c9a227;border-radius:999px;padding:8px 12px;cursor:pointer;font-size:14px';b.onclick=fn;bar.appendChild(b);return b}
btn('🏠 الرئيسية',function(){location.href='https://atheer-labs.com/'});
btn('❓ كيف أستخدم المعمل؟',function(){alert('اختر درسًا أو تمرينًا، اكتب الحل أو الكود، اضغط تشغيل/تحقق، اقرأ الشرح المكتوب، ثم راجع أخطاءك وكرر التدريب. تقدمك محفوظ على هذا الجهاز.')});
btn('A+',function(){fs=Math.min(1.4,fs+0.1);localStorage.setItem('atheer-font-scale',fs);document.documentElement.style.fontSize=(16*fs)+'px'});
btn('A-',function(){fs=Math.max(0.85,fs-0.1);localStorage.setItem('atheer-font-scale',fs);document.documentElement.style.fontSize=(16*fs)+'px'});
var p=document.createElement('span');p.style.cssText='background:#fdfaf3;color:#1e3a5f;border:2px solid #c9a227;border-radius:999px;padding:8px 12px;font-size:14px';
var done=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/progress|attempt|score|completed|done/i.test(k))done++}}catch(e){}
p.textContent='📈 تقدمي على هذا الجهاز: '+(done?done+' سجل تقدم':'ابدأ أول تمرين');bar.appendChild(p);
document.body.appendChild(bar)})})();

/* ATHEER color identity */
(function(){var sql=/sql/i.test(location.pathname);var p=sql?{a:'#6d1220',b:'#9f2340',s:'#fbe9ec',bg:'#fffafa'}:{a:'#1d4ed8',b:'#2563eb',s:'#eff6ff',bg:'#ffffff'};
var st=document.createElement('style');st.id='atheer-color-identity';
st.textContent='body{background:'+p.bg+'!important}h1,h2,h3{color:'+p.a+'!important}button{background:'+p.a+'!important;color:#fff!important;border-color:'+p.b+'!important}.card,.panel{border-top:5px solid '+p.b+'!important}@media(prefers-color-scheme:dark){body{background:#10151c!important;color:#eef2f7}h1,h2,h3{color:'+p.s+'!important}}';
document.head.appendChild(st);})();
/* /ATHEER color identity */

/* ATHEER 3D icon */
(function(){var sql=/sql/i.test(location.pathname);var d=document.createElement('div');d.className='lab-hero-icon';d.setAttribute('aria-hidden','true');d.style.cssText='text-align:center;padding:6px';d.innerHTML=sql?'<svg class="lab3d" viewBox="0 0 140 110" role="img" aria-label="SQL" style="filter:drop-shadow(0 10px 12px rgba(0,0,0,.28))"><defs><linearGradient id="gsql" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c2435e"/><stop offset="1" stop-color="#6d1220"/></linearGradient></defs><ellipse cx="70" cy="26" rx="42" ry="13" fill="url(#gsql)"/><path d="M28 26 v14 a42 13 0 0 0 84 0 v-14" fill="#8e1b32"/><ellipse cx="70" cy="52" rx="42" ry="13" fill="url(#gsql)"/><path d="M28 52 v14 a42 13 0 0 0 84 0 v-14" fill="#7a1629"/><ellipse cx="70" cy="78" rx="42" ry="13" fill="url(#gsql)"/><path d="M28 78 v14 a42 13 0 0 0 84 0 v-14" fill="#6d1220"/><circle cx="98" cy="40" r="3.5" fill="#f6c453"/><circle cx="98" cy="66" r="3.5" fill="#f6c453"/><circle cx="98" cy="92" r="3.5" fill="#f6c453"/></svg>':'<svg class="lab3d" viewBox="0 0 140 110" role="img" aria-label="Python" style="filter:drop-shadow(0 10px 12px rgba(0,0,0,.28))"><defs><linearGradient id="gpy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#1d4ed8"/></linearGradient></defs><rect x="28" y="12" width="84" height="62" rx="8" fill="url(#gpy)"/><rect x="36" y="20" width="68" height="46" rx="5" fill="#0b1e4b"/><text x="70" y="54" text-anchor="middle" font-size="26" font-weight="800" fill="#67e8f9" font-family="monospace">&lt;/&gt;</text><polygon points="18,82 122,82 134,98 6,98" fill="url(#gpy)"/><rect x="58" y="86" width="24" height="5" rx="2" fill="#bfdbfe"/></svg>';var s=document.createElement('style');s.textContent='.lab3d{width:84px;height:66px}';document.head.appendChild(s);var h=document.querySelector('header')||document.body;h.insertBefore(d,h.firstChild);})();
/* /ATHEER 3D icon */

/* ATHEER acceptance guard: errors, accessibility, editor autosave */
(function(){if(window.__atheerAcceptance)return;window.__atheerAcceptance=1;
var st=document.createElement('style');st.textContent=':focus-visible{outline:3px solid #d9a441!important;outline-offset:2px}html{scroll-padding-bottom:45vh}textarea,input,select{font-size:max(16px,1em)}@media(max-width:640px){textarea:focus,input:focus{scroll-margin-bottom:45vh}}';document.head.appendChild(st);
var live=document.createElement('div');live.setAttribute('aria-live','polite');live.setAttribute('role','status');live.style.cssText='position:fixed;inset-inline:12px;bottom:12px;z-index:100000;display:none;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:14px;padding:12px 14px;font:700 16px system-ui;line-height:1.7;text-align:center;box-shadow:0 8px 30px rgba(0,0,0,.3)';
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
