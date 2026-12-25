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
    for(var i=0;i<topics.length;i++) if(topics[i][0].test(q)) return topics[i][1];
    var sel=(window.getSelection&&String(window.getSelection()).trim())||'';
    if(sel) return 'النص المحدد: «'+sel.slice(0,180)+'». اقرأه جزءًا جزءًا: حدّد المطلوب أولًا، ثم نفّذ خطوة واحدة وجرّب النتيجة قبل الانتقال لما بعدها.';
    return isSql?'اسأل عن أمر مثل SELECT أو WHERE أو JOIN، أو حدّد نصًا من الصفحة ثم اضغط اشرح لي. تذكّر ترتيب الاستعلام: SELECT ثم FROM ثم WHERE ثم GROUP BY ثم ORDER BY.'
                :'اسأل عن أمر مثل print أو for أو if أو الدوال، أو حدّد نصًا من الصفحة ثم اضغط اشرح لي. جرّب الكود خطوة خطوة ولاحظ النتيجة بعد كل تعديل.';
  }
  function speak(text){
    try{
      speechSynthesis.cancel();
      var u=new SpeechSynthesisUtterance(text); u.lang='ar-SA'; u.rate=.88;
      var vs=speechSynthesis.getVoices().filter(function(v){return /^ar/i.test(v.lang)});
      var male=vs.filter(function(v){return /male|رجل|طارق|ماجد|حامد|نايف|tariq|majed|hamed/i.test(v.name)})[0];
      if(male||vs[0]) u.voice=male||vs[0];
      speechSynthesis.speak(u);
    }catch(e){}
  }
  function build(){
    if(!document.body||document.getElementById('atheer-explain-btn')) return;
    var style=document.createElement('style');
    style.textContent='#atheer-explain-btn{position:fixed;bottom:18px;left:18px;z-index:99999;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:12px 18px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}#atheer-explain-panel{position:fixed;bottom:76px;left:18px;z-index:99999;width:min(92vw,380px);background:#fff;color:#12355b;border:2px solid #d9a441;border-radius:16px;padding:14px;font:16px/1.7 system-ui;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}#atheer-explain-panel textarea{width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:10px;padding:9px;font:inherit}#atheer-explain-panel button{background:#12355b;color:#fff;border:0;border-radius:999px;padding:9px 14px;margin:6px 2px;font:700 15px system-ui;cursor:pointer}#atheer-explain-out{background:#fdf6e3;border-radius:10px;padding:10px;min-height:52px}';
    document.head.appendChild(style);
    var btn=document.createElement('button'); btn.id='atheer-explain-btn'; btn.textContent='🔊 اسمع الشرح';
    var panel=document.createElement('div'); panel.id='atheer-explain-panel';
    panel.innerHTML='<strong>اسأل واشرح لي</strong><textarea id="atheer-explain-q" rows="2" placeholder="اكتب سؤالك هنا"></textarea><div><button id="atheer-explain-go">✍️ اشرح لي مكتوبًا</button><button id="atheer-explain-voice">🔊 اسمع الشرح</button><button id="atheer-explain-stop">⏹️ إيقاف</button></div><div id="atheer-explain-out">اكتب سؤالك أو حدّد نصًا من الصفحة.</div>';
    document.body.appendChild(btn); document.body.appendChild(panel);
    var out=panel.querySelector('#atheer-explain-out'), q=panel.querySelector('#atheer-explain-q');
    btn.onclick=function(){panel.style.display=panel.style.display==='block'?'none':'block';};
    panel.querySelector('#atheer-explain-go').onclick=function(){out.textContent=explain(q.value);};
    panel.querySelector('#atheer-explain-voice').onclick=function(){var t=explain(q.value);out.textContent=t;speak(t);};
    panel.querySelector('#atheer-explain-stop').onclick=function(){try{speechSynthesis.cancel()}catch(e){}};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',build); else build();
})();

/* ATHEER LABS suggestions in Python/SQL: photo OCR + progress assistant + certificate. */
(function(){
  var isSql=/sql/i.test(location.pathname+document.title);
  window.__ATHEER_SUGGEST_CFG={lab:isSql?'SQL':'Python',labName:isSql?'معمل SQL':'معمل Python',code:true,arabicDigits:false,accent:'#b8860b',bg:'#fdf6e3',
    topics:isSql?['SELECT','WHERE','JOIN','GROUP BY','ORDER BY']:['print','input','if','for','while','def']};
  function buildHost(){
    if(!document.body||document.getElementById('atheer-suggest-btn'))return;
    var style=document.createElement('style');
    style.textContent='#atheer-suggest-btn{position:fixed;bottom:18px;right:18px;z-index:99999;background:#12355b;color:#fff;border:2px solid #d9a441;border-radius:999px;padding:12px 18px;font:700 16px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}'
      +'#atheer-suggest-panel{position:fixed;bottom:76px;right:18px;z-index:99999;width:min(94vw,430px);max-height:78vh;overflow:auto;background:#fff;border:2px solid #d9a441;border-radius:16px;box-shadow:0 8px 28px rgba(0,0,0,.3);display:none}'
      +'#atheerSuggest{border:none;margin:0;padding:16px;background:#fdf6e3;text-align:right;font:16px/1.7 system-ui;color:#12355b}'
      +'#atheerSuggest h2{margin:0 0 6px;color:#1e3a5f;font-size:1.25rem}'
      +'.sug-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}'
      +'.sug-row button,.sug-file{font:inherit;font-weight:700;padding:10px 15px;border-radius:12px;border:none;cursor:pointer;background:#1e3a5f;color:#fff}'
      +'.sug-row button.gold{background:#b8860b}.sug-row button.ghost{background:#fff;color:#1e3a5f;border:1.5px solid #1e3a5f}'
      +'.sug-mistake{background:#fff;border:1px dashed #b8860b;border-radius:12px;padding:10px 14px;margin:8px 0}';
    document.head.appendChild(style);
    var btn=document.createElement('button');btn.id='atheer-suggest-btn';btn.textContent='📷 صورة وشهادة';
    var panel=document.createElement('div');panel.id='atheer-suggest-panel';
    panel.innerHTML='<section id="atheerSuggest" aria-label="صوّر السؤال ومساعد التقدم وشهادة المستوى"></section>';
    document.body.appendChild(btn);document.body.appendChild(panel);
    btn.onclick=function(){panel.style.display=panel.style.display==='block'?'none':'block';};
    if(window.__atheerSuggestBuild)window.__atheerSuggestBuild();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildHost);else buildHost();
})();

/* ATHEER LABS suggestions: photo OCR + mistakes assistant + level certificate.
   Local only; OCR runs in the browser (Tesseract.js, needs internet first load). */
(function(){
if(window.__atheerSuggest) return; window.__atheerSuggest=true;
var CFG=window.__ATHEER_SUGGEST_CFG||{lab:'qudrat',labName:'معمل القدرات',progressKey:'atheer-qudrat-progress-v2',arabicDigits:true,accent:'#1d4ed8',bg:'#eef4ff'};
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function dig(n){var s=String(n);return CFG.arabicDigits?s.replace(/[0-9]/g,function(d){return'٠١٢٣٤٥٦٧٨٩'[+d];}):s;}
function readJSON(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}}
function stats(){
  if(CFG.code){
    var log=readJSON('atheer-lab-progress-v1',[]); if(!Array.isArray(log))log=[];
    var mine=log.filter(function(r){return r&&r.lab===CFG.lab;});
    var done={}; mine.forEach(function(r){done[String(r.exercise||'')]=1;});
    var next=(CFG.topics||[]).filter(function(t){return !Object.keys(done).some(function(d){return d.indexOf(t)>-1;});})[0];
    return{rows:[],total:mine.length,correct:mine.length,accuracy:null,
      weak:next?{skill:next,acc:null,total:0,correct:0,codeNext:true}:null,
      mistakes:mine.slice(0,5).map(function(r){return{q:'أكملت: '+(r.exercise||'تمرين'),skill:CFG.lab,chosen:'',correct:'أحسنت، أكمل التمرين التالي',explain:''};}),
      mistakeCount:0,code:true};
  }
  var p=readJSON(CFG.progressKey,{}), at=(p&&p.attempts)||{};
  var rows=Object.keys(at).map(function(k){var v=at[k]||{};return{skill:k,total:v.total||0,correct:v.correct||0};}).filter(function(r){return r.total>0;});
  var total=rows.reduce(function(a,r){return a+r.total;},0), correct=rows.reduce(function(a,r){return a+r.correct;},0);
  var mk=readJSON('atheer-mistakes-v1',[]); if(!Array.isArray(mk))mk=[];
  var mine=mk.filter(function(m){return m&&(!rows.length||rows.some(function(r){return r.skill===m.skill;}));});
  var weak=null;
  rows.filter(function(r){return r.total>=3;}).forEach(function(r){var acc=r.correct/r.total;if(!weak||acc<weak.acc)weak={skill:r.skill,acc:acc,total:r.total,correct:r.correct};});
  if(!weak&&mine.length){var cnt={};mine.forEach(function(m){cnt[m.skill]=(cnt[m.skill]||0)+1;});
    var top=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a];})[0];
    weak={skill:top,acc:null,total:cnt[top],correct:0,byMistakes:true};}
  return{rows:rows,total:total,correct:correct,accuracy:total?Math.round(correct/total*100):null,weak:weak,mistakes:mine.slice(0,5),mistakeCount:mine.length};
}
function levelName(acc){if(acc==null)return'بداية الطريق';if(acc>=90)return'متقن 🏆';if(acc>=75)return'متقدم 🚀';if(acc>=60)return'جيد جدًا ⭐';if(acc>=40)return'يتطور 🌱';return'بداية الطريق 🌱';}
function renderAssistant(){
  var box=$('sugAssistant'); if(!box)return;
  var s=stats(), h='';
  if(!s.total&&!s.mistakeCount){
    h='<p>'+(CFG.code?'لا توجد تمارين مكتملة محفوظة على هذا الجهاز بعد. أكمل تمرينًا، وسأراجع تقدمك هنا وأقترح خطوتك التالية.':'لا توجد أخطاء أو محاولات محفوظة على هذا الجهاز بعد. ابدأ التدريب أو تحديد المستوى، وسأراجع أخطاءك هنا وأقترح أضعف مهارة تحتاج تقوية.')+'</p>';
  }else{
    h= s.code? '<p>تمارين أكملتها في هذا المعمل: <b>'+dig(s.total)+'</b>.</p>' : '<p>محاولاتك المحفوظة: <b>'+dig(s.total)+'</b>، الصحيحة: <b>'+dig(s.correct)+'</b>'+(s.accuracy!=null?'، الدقة: <b>'+dig(s.accuracy)+'%</b>':'')+'، وأخطاء محفوظة للمراجعة: <b>'+dig(s.mistakeCount)+'</b>.</p>';
    if(s.weak)h+='<p>🧭 <b>'+(s.weak.codeNext?'خطوتك التالية المقترحة: ':'أضعف مهارة عندك الآن: ')+esc(s.weak.skill)+'</b>'+(s.weak.acc!=null?' (دقتك فيها '+dig(Math.round(s.weak.acc*100))+'% من '+dig(s.weak.total)+' محاولة)':(s.weak.codeNext?' — لم تُكمل تمرينًا فيها بعد على هذا الجهاز. جرّبها الآن وراجع الشرح عند الحاجة.':' (تكررت أخطاؤك فيها '+dig(s.weak.total)+' مرة)'))+(s.weak.codeNext?'':'. اقتراحي: تدرّب عليها '+dig(10)+' أسئلة الآن، وراجع شرح كل غلطة.')+'</p>'
      +(s.weak.codeNext?'':'<div class="sug-row"><button type="button" class="gold" id="sugTrainWeak">🎯 تدرّب على '+esc(s.weak.skill)+'</button></div>');
    if(s.mistakes.length){h+='<h3>'+(s.code?'📒 آخر تمارين أكملتها':'📒 آخر أخطائك — راجعها بهدوء')+'</h3>'+s.mistakes.map(function(m){
      return '<details class="sug-mistake"><summary>'+esc(String(m.q||'').slice(0,110))+' <span class="note">('+esc(m.skill||'')+')</span></summary>'
        +'<p>إجابتك: '+esc(m.chosen||'—')+'<br>الإجابة الصحيحة: <b>'+esc(m.correct||'—')+'</b>'+(m.explain?'<br>الشرح: '+esc(m.explain):'')+'</p></details>';}).join('');}
  }
  box.innerHTML=h;
  var b=$('sugTrainWeak');
  if(b)b.onclick=function(){
    var skill=s.weak.skill, btn=document.querySelector('[data-train-skill="'+CSS.escape(skill)+'"]');
    if(!btn){var cands=document.querySelectorAll('[data-train]');for(var i=0;i<cands.length;i++){if(cands[i].textContent.indexOf(skill)>-1){btn=cands[i];break;}}}
    if(btn){btn.scrollIntoView({behavior:'smooth',block:'center'});btn.click();}
    else{var t=$('training')||$('sectionGrid');if(t)t.scrollIntoView({behavior:'smooth'});}
  };
  var cert=$('sugCertInfo');
  if(cert)cert.textContent=s.total?(s.code?('أكملت '+dig(s.total)+' تمرينًا في هذا المعمل على هذا الجهاز.') : ('نتيجتك المحلية: دقة '+dig(s.accuracy)+'% من '+dig(s.total)+' محاولة — مستواك: '+levelName(s.accuracy))):'لا توجد نتيجة محفوظة بعد؛ تدرّب أولًا ثم عد لشهادتك.';
}
/* ---------- OCR ---------- */
var ocrFile=null;
function ocrMsg(t){var m=$('sugOcrMsg');if(m)m.textContent=t;}
function loadTesseract(){
  return new Promise(function(res,rej){
    if(window.Tesseract)return res(window.Tesseract);
    var sc=document.createElement('script');
    sc.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    sc.onload=function(){window.Tesseract?res(window.Tesseract):rej(new Error('load'));};
    sc.onerror=function(){rej(new Error('load'));};
    document.head.appendChild(sc);
  });
}
function runOcr(){
  if(!ocrFile){ocrMsg('اختر صورة السؤال أولًا 📷');return;}
  ocrMsg('جارٍ قراءة الصورة على جهازك… قد تأخذ لحظات، وأول مرة تحتاج إنترنت لتحميل أداة القراءة.');
  var btn=$('sugOcrGo'); if(btn)btn.disabled=true;
  var timeout=new Promise(function(_,rej){setTimeout(function(){rej(new Error('timeout'));},120000);});
  Promise.race([loadTesseract().then(function(T){
    return T.recognize(ocrFile,'ara+eng',{logger:function(m){
      if(m&&m.status==='recognizing text')ocrMsg('جارٍ قراءة الصورة… '+dig(Math.round((m.progress||0)*100))+'%');
    }});
  }),timeout]).then(function(r){
    var text=((r&&r.data&&r.data.text)||'').replace(/\s+\n/g,'\n').trim();
    if(btn)btn.disabled=false;
    if(text.length<3){ocrMsg('لم أستطع قراءة نص واضح من الصورة. جرّب صورة أوضح وأقرب، أو اكتب نص السؤال بنفسك في الخانة ثم اضغط «اشرح لي».');return;}
    $('sugOcrText').value=text;
    ocrMsg('قرأت النص التالي من صورتك — راجعه وصحّح أي كلمة، ثم اضغط «اشرح لي».');
  }).catch(function(){
    if(btn)btn.disabled=false;
    ocrMsg('تعذّرت قراءة الصورة الآن (قد تحتاج إنترنت أول مرة). الصورة معروضة أمامك؛ اكتب نص السؤال بنفسك في الخانة ثم اضغط «اشرح لي».');
  });
}
function explainOcr(speak){
  var text=($('sugOcrText').value||'').trim();
  if(!text){ocrMsg('اكتب نص السؤال أو اقرأه من الصورة أولًا.');return;}
  var q=$('askQ'), go=$('askGo');
  if(q&&go){q.value=text;go.click();$('askExplain').scrollIntoView({behavior:'smooth'});
    if(speak){var l=$('askListen');if(l)setTimeout(function(){l.click();},400);}return;}
  var eq=$('atheer-explain-q'), ego=$('atheer-explain-go'), ev=$('atheer-explain-voice');
  if(eq&&(ego||ev)){eq.value=text;var p=$('atheer-explain-panel');if(p)p.style.display='block';(speak&&ev?ev:ego).click();return;}
  ocrMsg('نص سؤالك جاهز في الخانة؛ انسخه إلى «اسأل واشرح لي».');
}
/* ---------- Certificate ---------- */
function drawCert(){
  var s=stats(), name=($('sugCertName').value||'').trim()||'طالب مجتهد';
  var c=document.createElement('canvas'); c.width=1200; c.height=850;
  var x=c.getContext('2d');
  x.fillStyle='#fffaf0'; x.fillRect(0,0,1200,850);
  x.strokeStyle='#1e3a5f'; x.lineWidth=10; x.strokeRect(35,35,1130,780);
  x.strokeStyle='#d9a441'; x.lineWidth=4; x.strokeRect(60,60,1080,730);
  x.textAlign='center'; x.direction='rtl';
  x.fillStyle='#1e3a5f'; x.font='bold 54px system-ui, sans-serif';
  x.fillText('🏆 شهادة مستوى — ATHEER LABS',600,160);
  x.font='34px system-ui, sans-serif'; x.fillStyle='#555';
  x.fillText('شهادة تحفيزية غير رسمية',600,220);
  x.fillStyle='#1e3a5f'; x.font='bold 64px system-ui, sans-serif';
  x.fillText(name,600,330);
  x.font='36px system-ui, sans-serif'; x.fillStyle='#333';
  x.fillText(CFG.labName,600,410);
  var score=s.total?(s.code?('أكمل '+dig(s.total)+' تمرينًا'):('الدقة '+dig(s.accuracy)+'% من '+dig(s.total)+' محاولة')):'بداية الطريق في التدريب';
  x.fillText(score,600,480);
  x.font='bold 42px system-ui, sans-serif'; x.fillStyle='#b8860b';
  x.fillText('المستوى: '+(s.code?(s.total>=10?'متقدم 🚀':s.total>=5?'جيد جدًا ⭐':'يتطور 🌱'):levelName(s.accuracy)),600,560);
  if(s.weak){x.font='30px system-ui, sans-serif';x.fillStyle='#555';
    x.fillText('خطوتك التالية: '+(s.weak.codeNext?'':'تقوية مهارة ')+s.weak.skill,600,625);}
  x.font='28px system-ui, sans-serif'; x.fillStyle='#555';
  x.fillText(dig(new Date().toISOString().slice(0,10)),600,695);
  x.font='bold 30px system-ui, sans-serif'; x.fillStyle='#1e3a5f';
  x.fillText('© 2026 أثير محمد عبدالله قاسم — ATHEER LABS',600,755);
  return c;
}
function certBlob(){return new Promise(function(res){drawCert().toBlob(res,'image/png');});}
function downloadCert(){
  certBlob().then(function(b){
    var a=document.createElement('a'); a.href=URL.createObjectURL(b);
    a.download='atheer-labs-certificate.png'; a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
  });
}
function shareCert(){
  certBlob().then(function(b){
    var f=new File([b],'atheer-labs-certificate.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){
      navigator.share({files:[f],title:'شهادة مستوى — ATHEER LABS',text:'شهادتي التحفيزية من ATHEER LABS 🏆'}).catch(function(){});
    }else downloadCert();
  });
}
function build(){
  var host=$('atheerSuggest');
  if(!host||host.dataset.built)return; host.dataset.built='1';
  host.innerHTML=
  '<h2>📷 صوّر السؤال واشرحه</h2>'
  +'<p class="note">صوّر سؤالًا أو ارفع صورته، وسأقرأ نصه على جهازك ثم أشرحه مكتوبًا وصوتيًا. الصورة لا تُرفع لأي خادم؛ أول قراءة تحتاج إنترنت لتحميل أداة القراءة.</p>'
  +'<div class="sug-row"><label class="sug-file">📷 تصوير / رفع صورة<input type="file" id="sugOcrFile" accept="image/*" capture="environment" hidden></label>'
  +'<button type="button" class="gold" id="sugOcrGo">🔍 اقرأ الصورة</button></div>'
  +'<img id="sugOcrImg" alt="معاينة صورة السؤال" style="display:none;max-width:100%;border-radius:14px;margin-top:12px">'
  +'<div id="sugOcrMsg" role="status" style="margin-top:8px;color:#555"></div>'
  +'<textarea id="sugOcrText" placeholder="نص السؤال سيظهر هنا بعد القراءة، أو اكتبه بنفسك" aria-label="نص السؤال" style="width:100%;box-sizing:border-box;font:inherit;font-size:1.05rem;padding:12px;border-radius:12px;border:1.5px solid '+CFG.accent+';min-height:64px;margin-top:10px"></textarea>'
  +'<div class="sug-row"><button type="button" class="gold" id="sugOcrExplain">🧩 اشرح لي مكتوبًا</button>'
  +'<button type="button" id="sugOcrSpeak">🔊 اشرح لي صوتيًا</button></div>'
  +'<hr style="border:none;border-top:2px dashed '+CFG.accent+';margin:22px 0">'
  +'<h2>🤖 مساعد أخطائي</h2><div id="sugAssistant"></div>'
  +'<div class="sug-row"><button type="button" class="ghost" id="sugRefresh">🔄 حدّث مراجعة أخطائي</button></div>'
  +'<hr style="border:none;border-top:2px dashed '+CFG.accent+';margin:22px 0">'
  +'<h2>🏆 شهادة مستواي</h2>'
  +'<p class="note" id="sugCertInfo"></p>'
  +'<input id="sugCertName" type="text" placeholder="اسمك على الشهادة (اختياري)" aria-label="الاسم على الشهادة" style="width:100%;box-sizing:border-box;font:inherit;font-size:1.05rem;padding:12px;border-radius:12px;border:1.5px solid '+CFG.accent+'">'
  +'<div class="sug-row"><button type="button" class="gold" id="sugCertDownload">⬇️ تنزيل الشهادة</button>'
  +'<button type="button" id="sugCertShare">📤 مشاركة الشهادة</button></div>'
  +'<p class="note">شهادة تحفيزية غير رسمية من نتيجتك المحلية على هذا الجهاز.</p>';
  $('sugOcrFile').addEventListener('change',function(e){
    ocrFile=e.target.files&&e.target.files[0];
    if(!ocrFile)return;
    var img=$('sugOcrImg'); img.src=URL.createObjectURL(ocrFile); img.style.display='block';
    ocrMsg('الصورة جاهزة. اضغط «اقرأ الصورة».');
  });
  $('sugOcrGo').onclick=runOcr;
  $('sugOcrExplain').onclick=function(){explainOcr(false);};
  $('sugOcrSpeak').onclick=function(){explainOcr(true);};
  $('sugRefresh').onclick=renderAssistant;
  $('sugCertDownload').onclick=downloadCert;
  $('sugCertShare').onclick=shareCert;
  renderAssistant();
}
window.__atheerSuggestBuild=build;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
window.__atheerSuggestApi={stats:stats,levelName:levelName};
})();

