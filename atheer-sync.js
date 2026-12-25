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
    style.textContent='#atheer-explain-btn{position:fixed;bottom:18px;left:18px;z-index:99999;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:12px 18px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}#atheer-explain-panel{position:fixed;bottom:76px;left:18px;z-index:99999;width:min(92vw,380px);background:#fff;color:#12355b;border:2px solid #d9a441;border-radius:16px;padding:14px;font:16px/1.7 system-ui;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}#atheer-explain-panel textarea{width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:10px;padding:9px;font:inherit}#atheer-explain-panel button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:9px 14px;margin:6px 2px;font:700 15px system-ui;cursor:pointer}#atheer-explain-out{background:#fdf6e3;border-radius:10px;padding:10px;min-height:52px}';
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
  setInterval(scan,3000);
})();
