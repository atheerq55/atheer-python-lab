/* اقتراحات الكلمات لمعمل أثير Python — يلتصق تلقائيًا بـ textarea#code */
(function () {
  "use strict";

  /* ===== منطق الاقتراحات (من النموذج التجريبي المختبر) ===== */
  var KEYWORDS = [
    ["import","استيراد مكتبة"],["from","استيراد من مكتبة"],["as","اسم مختصر"],
    ["if","شرط"],["elif","شرط إضافي"],["else","وإلا"],["for","حلقة تكرار"],
    ["while","حلقة بشرط"],["def","تعريف دالة"],["return","إرجاع قيمة"],
    ["class","تعريف صنف"],["try","محاولة"],["except","معالجة خطأ"],
    ["with","فتح مورد بأمان"],["lambda","دالة قصيرة"],["pass","لا شيء مؤقتًا"],
    ["break","إيقاف الحلقة"],["continue","تخطي الدورة"],["in","داخل مجموعة"],
    ["and","و"],["or","أو"],["not","نفي"],["True","صح"],["False","خطأ"],["None","لا قيمة"]
  ];
  var BUILTINS = [
    ["print","طباعة النتيجة"],["input","قراءة مدخل من المستخدم"],["len","عدد العناصر"],
    ["range","تسلسل أعداد"],["int","تحويل لعدد صحيح"],["float","تحويل لعدد عشري"],
    ["str","تحويل لنص"],["list","قائمة"],["dict","قاموس"],["set","مجموعة"],
    ["tuple","صف ثابت"],["sum","المجموع"],["min","الأصغر"],["max","الأكبر"],
    ["sorted","ترتيب"],["round","تقريب"],["abs","القيمة المطلقة"],
    ["enumerate","ترقيم العناصر"],["zip","دمج قائمتين"],["type","نوع القيمة"],
    ["open","فتح ملف"],["append","إضافة لنهاية القائمة"],["split","تقسيم النص"],
    ["join","دمج النصوص"],["strip","حذف المسافات الطرفية"],["upper","أحرف كبيرة"],
    ["lower","أحرف صغيرة"],["replace","استبدال"],["format","تنسيق نص"]
  ];
  var LIBRARIES = [
    ["pandas","مكتبة تحليل البيانات"],["numpy","مكتبة الحسابات والمصفوفات"],
    ["matplotlib","مكتبة الرسم البياني"],["math","دوال رياضية"],["random","أرقام عشوائية"],
    ["csv","قراءة ملفات CSV"],["statistics","إحصاء"],["openpyxl","ملفات Excel"]
  ];
  var METHODS = {
    pd: [["read_csv","قراءة ملف CSV"],["read_excel","قراءة ملف Excel"],["DataFrame","إنشاء جدول بيانات"],["Series","إنشاء سلسلة"],["concat","دمج جداول"],["merge","ربط جداول"],["to_datetime","تحويل لتواريخ"]],
    pandas: [["read_csv","قراءة ملف CSV"],["read_excel","قراءة ملف Excel"],["DataFrame","إنشاء جدول بيانات"],["Series","إنشاء سلسلة"],["concat","دمج جداول"],["merge","ربط جداول"]],
    np: [["array","إنشاء مصفوفة"],["mean","المتوسط"],["median","الوسيط"],["std","الانحراف المعياري"],["arange","تسلسل أعداد"],["zeros","مصفوفة أصفار"],["ones","مصفوفة آحاد"],["random","عشوائي"]],
    numpy: [["array","إنشاء مصفوفة"],["mean","المتوسط"],["median","الوسيط"],["std","الانحراف المعياري"],["arange","تسلسل أعداد"]],
    plt: [["plot","رسم خطي"],["bar","رسم أعمدة"],["scatter","رسم نقاط"],["hist","رسم تكراري"],["title","عنوان الرسم"],["xlabel","عنوان المحور الأفقي"],["ylabel","عنوان المحور العمودي"],["show","عرض الرسم"],["figure","شكل جديد"]],
    df: [["head","أول الصفوف"],["tail","آخر الصفوف"],["describe","وصف إحصائي"],["info","معلومات الجدول"],["groupby","تجميع"],["sort_values","ترتيب حسب عمود"],["dropna","حذف القيم الناقصة"],["fillna","تعويض القيم الناقصة"],["mean","متوسط الأعمدة"],["sum","مجموع الأعمدة"],["shape","أبعاد الجدول"],["columns","أسماء الأعمدة"],["to_csv","حفظ CSV"],["plot","رسم من الجدول"]],
    math: [["sqrt","الجذر التربيعي"],["pi","الثابت π"],["floor","تقريب لأسفل"],["ceil","تقريب لأعلى"],["pow","الأس"]],
    random: [["randint","عدد عشوائي"],["choice","اختيار عشوائي"],["shuffle","خلط القائمة"]]
  };
  var NO_PAREN = {};
  KEYWORDS.forEach(function (k) { NO_PAREN[k[0]] = true; });
  ["True","False","None","pi","shape","columns"].forEach(function (n) { NO_PAREN[n] = true; });

  function definedNames(code) {
    var names = {}, out = [];
    var patterns = [
      /^\s*([A-Za-z_]\w*)\s*=(?!=)/gm,
      /^\s*for\s+([A-Za-z_]\w*)\s+in\b/gm,
      /^\s*def\s+([A-Za-z_]\w*)\s*\(/gm,
      /^\s*import\s+[\w.]+\s+as\s+([A-Za-z_]\w*)/gm,
      /^\s*import\s+([A-Za-z_]\w*)/gm
    ];
    patterns.forEach(function (re) {
      var m;
      while ((m = re.exec(code)) !== null) {
        if (!names[m[1]]) { names[m[1]] = true; out.push(m[1]); }
      }
    });
    return out;
  }

  function currentWord(code, cursor) {
    var before = code.slice(0, cursor);
    var m = before.match(/([A-Za-z_]\w*)\.([A-Za-z_]\w*)?$/);
    if (m) return { owner: m[1], partial: m[2] || "", start: cursor - (m[2] || "").length };
    var w = before.match(/[A-Za-z_]\w*$/);
    if (!w) return null;
    return { owner: null, partial: w[0], start: cursor - w[0].length };
  }

  function getSuggestions(code, cursor) {
    var cur = currentWord(code, cursor);
    if (!cur) return [];
    var p = cur.partial.toLowerCase();
    var pool;
    if (cur.owner) {
      pool = (METHODS[cur.owner] || []).map(function (e) {
        return { name: e[0], desc: e[1], kind: "طريقة" };
      });
    } else {
      if (p.length < 1) return [];
      pool = KEYWORDS.map(function (e) { return { name: e[0], desc: e[1], kind: "كلمة" }; })
        .concat(BUILTINS.map(function (e) { return { name: e[0], desc: e[1], kind: "دالة" }; }))
        .concat(LIBRARIES.map(function (e) { return { name: e[0], desc: e[1], kind: "مكتبة" }; }))
        .concat(definedNames(code).map(function (name) {
          return { name: name, desc: "متغير عرّفته في كودك", kind: "متغير" };
        }));
    }
    var seen = {};
    return pool
      .filter(function (s) {
        return s.name.toLowerCase().indexOf(p) === 0 && s.name.toLowerCase() !== p;
      })
      .filter(function (s) {
        if (seen[s.name]) return false;
        seen[s.name] = true;
        return true;
      })
      .sort(function (a, b) {
        return a.name.length - b.name.length || a.name.localeCompare(b.name);
      })
      .slice(0, 8)
      .map(function (s) {
        var paren = !NO_PAREN[s.name];
        return {
          name: s.name, desc: s.desc, kind: s.kind,
          insert: paren ? s.name + "()" : s.name,
          cursorBack: paren ? 1 : 0,
          start: cur.start, end: cursor
        };
      });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { getSuggestions: getSuggestions, definedNames: definedNames, currentWord: currentWord };
  }

  /* ===== الالتصاق بالمحرر ===== */
  if (typeof document === "undefined") return;

  /* ===== شريط أزرار ظاهر أعلى الصفحة ===== */
  function addToolbar() {
    if (document.getElementById("atheerLabToolbar")) return;
    var style = document.createElement("style");
    style.textContent =
      "#atheerLabToolbar{position:sticky;top:0;z-index:999;display:flex;gap:8px;flex-wrap:wrap;" +
      "direction:rtl;padding:10px 12px;background:#ffffff;border-bottom:2px solid #006c6c;" +
      "box-shadow:0 2px 10px rgba(0,60,60,.12);" +
      "font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}" +
      "#atheerLabToolbar a,#atheerLabToolbar button{flex:1 1 30%;min-width:100px;min-height:46px;display:inline-flex;" +
      "align-items:center;justify-content:center;padding:8px 10px;border-radius:12px;border:2px solid #006c6c;" +
      "background:#e6f4f4;color:#004d4d;font-size:16px;font-weight:700;text-decoration:none;cursor:pointer;" +
      "font-family:inherit;text-align:center}" +
      "#atheerLabToolbar a:active,#atheerLabToolbar button:active{background:#006c6c;color:#fff}" +
      "#atheerLabToolbar .alt-feedback{background:#006c6c;color:#fff}";
    document.head.appendChild(style);

    var bar = document.createElement("nav");
    bar.id = "atheerLabToolbar";
    bar.setAttribute("aria-label", "روابط المعمل");

    var howto = document.createElement("button");
    howto.type = "button";
    howto.textContent = "طريقة الاستخدام";
    howto.addEventListener("click", function () {
      var summaries = document.querySelectorAll("summary");
      for (var i = 0; i < summaries.length; i++) {
        if (summaries[i].textContent.indexOf("طريقة استخدام المعمل") !== -1) {
          var section = summaries[i].closest("details") || summaries[i];
          if (section.tagName === "DETAILS") section.open = true;
          section.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    });

    var exercises = document.createElement("a");
    exercises.href = "https://github.com/atheerq55/atheer-python-lab/blob/main/EXERCISES.md";
    exercises.target = "_blank";
    exercises.rel = "noopener";
    exercises.textContent = "التمارين";

    var feedback = document.createElement("a");
    feedback.href = "feedback.html";
    feedback.target = "_blank";
    feedback.rel = "noopener";
    feedback.className = "alt-feedback";
    feedback.textContent = "التصحيح الفوري";

    function navLink(href, text) {
      var a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = text;
      return a;
    }
    bar.appendChild(howto);
    bar.appendChild(exercises);
    bar.appendChild(feedback);
    bar.appendChild(navLink("errors.html", "شرح الأخطاء"));
    bar.appendChild(navLink("levels.html", "التمارين المتدرجة"));
    bar.appendChild(navLink("datasets/", "بيانات التدريب"));
    document.body.insertBefore(bar, document.body.firstChild);
  }

  function attach() {
    addToolbar();
    var editor = document.querySelector("textarea#code");
    if (!editor || editor.dataset.atheerAutocomplete) return;
    editor.dataset.atheerAutocomplete = "1";

    var style = document.createElement("style");
    style.textContent =
      "#atheerAutocomplete{display:none;margin:8px 0;background:#fff;border:2px solid #7a1f45;" +
      "border-radius:14px;box-shadow:0 10px 28px rgba(92,14,46,.22);overflow:hidden;" +
      "font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}" +
      "#atheerAutocomplete.open{display:block}" +
      "#atheerAutocomplete .aac-sug{display:flex;align-items:baseline;gap:12px;padding:11px 16px;" +
      "cursor:pointer;border-bottom:1px solid #f3e2d8;direction:rtl;text-align:right}" +
      "#atheerAutocomplete .aac-sug:last-child{border-bottom:none}" +
      "#atheerAutocomplete .aac-sug.active{background:#7a1f45}" +
      "#atheerAutocomplete .aac-sug.active .aac-name," +
      "#atheerAutocomplete .aac-sug.active .aac-desc," +
      "#atheerAutocomplete .aac-sug.active .aac-kind{color:#fff}" +
      "#atheerAutocomplete .aac-name{direction:ltr;font-family:ui-monospace,Menlo,Consolas,monospace;" +
      "font-weight:700;color:#5c0e2e;font-size:18px;white-space:nowrap}" +
      "#atheerAutocomplete .aac-desc{color:#6b5560;font-size:15px}" +
      "#atheerAutocomplete .aac-kind{margin-inline-start:auto;font-size:13px;color:#a07c2c;white-space:nowrap}";
    document.head.appendChild(style);

    var box = document.createElement("div");
    box.id = "atheerAutocomplete";
    box.setAttribute("role", "listbox");
    /* أسفل المحرر مباشرة: بعد حاوية المحرر إن وجدت، وإلا بعد المحرر نفسه */
    var anchor = editor.parentElement || editor;
    anchor.parentNode.insertBefore(box, anchor.nextSibling);

    var items = [], active = 0, suppressRefresh = false;

    function close() { box.className = ""; box.innerHTML = ""; items = []; }
    function render() {
      if (!items.length) { close(); return; }
      box.className = "open";
      box.innerHTML = items.map(function (s, i) {
        return '<div class="aac-sug' + (i === active ? " active" : "") + '" data-i="' + i + '" role="option">' +
          '<span class="aac-name">' + s.name + '</span>' +
          '<span class="aac-desc">' + s.desc + '</span>' +
          '<span class="aac-kind">' + s.kind + "</span></div>";
      }).join("");
      Array.prototype.forEach.call(box.querySelectorAll(".aac-sug"), function (el) {
        el.addEventListener("mousedown", function (e) { e.preventDefault(); accept(+el.dataset.i); });
        el.addEventListener("touchstart", function (e) { e.preventDefault(); accept(+el.dataset.i); }, { passive: false });
      });
    }
    function refresh() {
      if (suppressRefresh) { suppressRefresh = false; return; }
      items = getSuggestions(editor.value, editor.selectionStart);
      active = 0;
      render();
    }
    function accept(i) {
      var s = items[i];
      if (!s) return;
      editor.value = editor.value.slice(0, s.start) + s.insert + editor.value.slice(s.end);
      var pos = s.start + s.insert.length - s.cursorBack;
      editor.focus();
      editor.setSelectionRange(pos, pos);
      close();
      /* إشعار المعمل بالتغيير (حفظ المسودة والتلوين) دون إعادة فتح القائمة */
      suppressRefresh = true;
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    }

    editor.addEventListener("input", refresh);
    editor.addEventListener("click", refresh);
    editor.addEventListener("blur", function () { setTimeout(close, 150); });

    /* التقاط المفاتيح قبل معالج المحرر الأصلي، وفقط عند ظهور الاقتراحات؛
       عند غيابها يمر الحدث كما هو فيبقى Tab للإزاحة وEnter للسطر الجديد */
    window.addEventListener("keydown", function (e) {
      if (e.target !== editor || !items.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault(); e.stopPropagation();
        active = (active + 1) % items.length; render();
      } else if (e.key === "ArrowUp") {
        e.preventDefault(); e.stopPropagation();
        active = (active - 1 + items.length) % items.length; render();
      } else if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault(); e.stopPropagation();
        accept(active);
      } else if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation();
        close();
      }
    }, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attach);
  } else {
    attach();
  }
})();
