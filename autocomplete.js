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
      "#atheerLabToolbar .alt-feedback{background:#006c6c;color:#fff}" +
      "#atheerLabToolbar .alt-brand{flex:1 1 100%;display:flex;align-items:center;gap:10px;direction:rtl}" +
      "#atheerLabToolbar .alt-brand img{height:46px;width:auto;border-radius:10px;display:block}" +
      "#atheerLabToolbar .alt-brand .alt-name{font-size:19px;font-weight:800;letter-spacing:.04em;color:#2a1e3f;direction:ltr}" +
      "#atheerLabToolbar .alt-brand .alt-sub{font-size:14px;font-weight:700;color:#6d1220}" +
      "#atheerLabHelp{display:none;direction:rtl;text-align:right;background:#fcfaff;border-bottom:2px solid #4c2a85;" +
      "padding:14px 18px;font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif;color:#2a1e3f;line-height:1.9}" +
      "#atheerLabHelp.open{display:block}" +
      "#atheerLabHelp h2{margin:4px 0 8px;font-size:20px;color:#4c2a85}" +
      "#atheerLabHelp h3{margin:12px 0 4px;font-size:17px;color:#6d1220}" +
      "#atheerLabHelp ol,#atheerLabHelp ul{margin:4px 0;padding-inline-start:22px}" +
      "#atheerLabHelp .alt-close{margin-top:10px;min-height:42px;padding:8px 18px;border-radius:12px;border:2px solid #4c2a85;background:#4c2a85;color:#fff;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit}";
    document.head.appendChild(style);

    var bar = document.createElement("nav");
    bar.id = "atheerLabToolbar";
    bar.setAttribute("aria-label", "روابط المعمل");

    var brand = document.createElement("div");
    brand.className = "alt-brand";
    var logo = document.createElement("img");
    logo.src = "data:image/webp;base64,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";
    logo.alt = "ATHEER LABS";
    var brandName = document.createElement("span");
    brandName.className = "alt-name";
    brandName.textContent = "ATHEER LABS";
    var brandSub = document.createElement("span");
    brandSub.className = "alt-sub";
    brandSub.textContent = "معمل Python التفاعلي";
    brand.appendChild(logo);
    brand.appendChild(brandName);
    brand.appendChild(brandSub);
    bar.appendChild(brand);

    var help = document.createElement("section");
    help.id = "atheerLabHelp";
    help.setAttribute("aria-label", "طريقة الاستخدام والمميزات");
    help.innerHTML =
      "<h2>طريقة الاستخدام والمميزات</h2>" +
      "<h3>طريقة الاستخدام</h3><ol>" +
      "<li>اكتب كود Python في المحرر، وستظهر اقتراحات كلمات عربية الشرح أثناء الكتابة؛ اختر باللمس أو Tab.</li>" +
      "<li>اضغط «تشغيل» لتنفيذ الكود داخل متصفحك مباشرة، وستظهر النتائج في قسم المخرجات.</li>" +
      "<li>لتحليل بياناتك اضغط «رفع بيانات» واختر ملفك، ثم اقرأه بـ pandas في الكود.</li>" +
      "<li>للتدرب اضغط «التمارين» أو «التمارين المتدرجة»، وللتحقق فورًا «التصحيح الفوري»، وإذا ظهر خطأ اضغط «شرح الأخطاء»، وللتدرب على بيانات واقعية اضغط «بيانات التدريب».</li></ol>" +
      "<h3>المميزات</h3><ul>" +
      "<li>تشغيل Python داخل المتصفح دون تثبيت أي برنامج أو إنشاء حساب.</li>" +
      "<li>مكتبات تحليل البيانات جاهزة: pandas وnumpy وmatplotlib للجداول والرسوم.</li>" +
      "<li>اقتراحات كلمات أثناء الكتابة مع شرح عربي قصير لكل اقتراح.</li>" +
      "<li>رفع ملفات البيانات وفتح ملفات ipynb وحفظ العمل لفتحه في Colab.</li>" +
      "<li>تصحيح فوري للتمارين، وشرح الأخطاء بالعربية، وتمارين متدرجة بنجوم وحفظ تقدم، وبيانات تدريب سعودية افتراضية.</li></ul>";
    var helpClose = document.createElement("button");
    helpClose.type = "button";
    helpClose.className = "alt-close";
    helpClose.textContent = "إغلاق";
    helpClose.addEventListener("click", function () { help.classList.remove("open"); });
    help.appendChild(helpClose);

    var howto = document.createElement("button");
    howto.type = "button";
    howto.textContent = "طريقة الاستخدام والمميزات";
    howto.addEventListener("click", function () {
      help.classList.toggle("open");
      if (help.classList.contains("open")) help.scrollIntoView({ behavior: "smooth", block: "start" });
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
    bar.parentNode.insertBefore(help, bar.nextSibling);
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
