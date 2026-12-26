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
      "direction:rtl;padding:10px 12px;background:#ffffff !important;border-bottom:2px solid #16324F !important;" +
      "box-shadow:0 2px 10px rgba(22,50,79,.16);" +
      "font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}" +
      "#atheerLabToolbar .alt-tools-btn{flex:0 0 auto;min-height:48px;display:inline-flex;align-items:center;justify-content:center;" +
      "padding:10px 22px;border-radius:12px;border:2px solid #16324F !important;background:#16324F !important;color:#fff !important;" +
      "font-size:17px;font-weight:800;cursor:pointer;font-family:inherit}" +
      "#atheerLabToolsMenu{display:none;direction:rtl;background:#ffffff;border-bottom:2px solid #16324F;" +
      "padding:10px 12px;box-shadow:0 12px 26px rgba(22,50,79,.18);" +
      "font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}" +
      "#atheerLabToolsMenu.open{display:block}" +
      "#atheerLabToolsMenu a,#atheerLabToolsMenu button{display:flex;width:100%;box-sizing:border-box;align-items:center;" +
      "justify-content:flex-start;min-height:52px;margin:0 0 8px;padding:10px 16px;border-radius:12px;" +
      "border:2px solid #16324F;background:#EDF2F7;color:#16324F;font-size:16px;font-weight:700;" +
      "text-decoration:none;cursor:pointer;font-family:inherit;text-align:right}" +
      "#atheerLabToolsMenu .alt-feedback{background:#16324F;color:#fff}" +
      "#atheerLabToolbar a:active,#atheerLabToolbar button:active{background:#1D4568 !important;color:#fff !important}" +
      "#atheerLabToolbar .alt-feedback{background:#16324F !important;color:#fff !important;border-color:#16324F !important}" +
      "#atheerLabToolbar .alt-brand{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:10px;direction:rtl}" +
      "#atheerLabToolbar .alt-brand img{height:46px;width:auto;border-radius:10px;display:block}" +
      "#atheerLabToolbar .alt-brand .alt-name{font-size:19px;font-weight:800;letter-spacing:.04em;color:#12263A;direction:ltr}" +
      "#atheerLabToolbar .alt-brand .alt-sub{font-size:14px;font-weight:700;color:#16324F}" +
      "#atheerLabHelp{display:none;direction:rtl;text-align:right;background:#fcfbfc;border-bottom:2px solid #16324F;" +
      "padding:14px 18px;font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif;color:#12263A;line-height:1.9}" +
      "#atheerLabHelp.open{display:block}" +
      "#atheerLabHelp h2{margin:4px 0 8px;font-size:20px;color:#16324F}" +
      "#atheerLabHelp h3{margin:12px 0 4px;font-size:17px;color:#16324F}" +
      "#atheerLabHelp ol,#atheerLabHelp ul{margin:4px 0;padding-inline-start:22px}" +
      "#atheerLabHelp .alt-close{margin-top:10px;min-height:42px;padding:8px 18px;border-radius:12px;border:2px solid #16324F;background:#16324F;color:#fff;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit}";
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
      "<li>للتعلم المنظم اضغط «المنهج الشامل» (12 وحدة)، وللتدرب اضغط «التمارين» أو «التمارين المتدرجة»، وللتحقق فورًا «التصحيح الفوري»، وإذا ظهر خطأ اضغط «شرح الأخطاء»، وللتدرب على بيانات واقعية اضغط «بيانات التدريب».</li></ol>" +
      "<h3>المميزات</h3><ul>" +
      "<li>تشغيل Python داخل المتصفح دون تثبيت أي برنامج أو إنشاء حساب.</li>" +
      "<li>اقتراحات كلمات أثناء الكتابة مع شرح عربي قصير لكل اقتراح.</li>" +
      "<li>رفع ملفات البيانات وفتح ملفات ipynb وحفظ العمل لفتحه في Colab.</li>" +
      "<li>تصحيح فوري للتمارين، وشرح الأخطاء بالعربية، وتمارين متدرجة بنجوم وحفظ تقدم، وبيانات تدريب سعودية افتراضية.</li></ul>" +
      "<h3>مكتبات تحليل البيانات والرسم والتعلّم الآلي</h3><ul>" +
      "<li><bdi dir='ltr'><strong>NumPy</strong></bdi> للحسابات على المصفوفات وحساب المتوسط.</li>" +
      "<li><bdi dir='ltr'><strong>pandas</strong></bdi> لقراءة ملفات البيانات وتنظيم الجداول وتلخيصها.</li>" +
      "<li><bdi dir='ltr'><strong>SciPy</strong></bdi> للتحليل الإحصائي وحساب المئينات والوسيط.</li>" +
      "<li><bdi dir='ltr'><strong>Matplotlib</strong></bdi> لرسم المخططات وعرضها في قسم «الرسوم البيانية» وتنزيلها بصيغة PNG.</li>" +
      "<li><bdi dir='ltr'><strong>scikit-learn</strong></bdi> لتدريب نماذج التعلّم الآلي واستخدامها للتنبؤ، مثل الانحدار الخطي.</li></ul>" +
      "<p>قد يستغرق تحميل المكتبة بضع لحظات عند استخدامها لأول مرة.</p>";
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
    exercises.href = "exercises.html";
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
    var toolsBtn = document.createElement("button");
    toolsBtn.type = "button";
    toolsBtn.className = "alt-tools-btn";
    toolsBtn.textContent = "🧰 أدوات ▾";
    toolsBtn.setAttribute("aria-expanded", "false");
    var menu = document.createElement("div");
    menu.id = "atheerLabToolsMenu";
    menu.setAttribute("aria-label", "أدوات المعمل");
    function closeMenu() {
      menu.classList.remove("open");
      toolsBtn.setAttribute("aria-expanded", "false");
      toolsBtn.textContent = "🧰 أدوات ▾";
    }
    toolsBtn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      toolsBtn.setAttribute("aria-expanded", open ? "true" : "false");
      toolsBtn.textContent = open ? "🧰 أدوات ▴" : "🧰 أدوات ▾";
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest && (e.target.closest("a") || e.target.closest("button"))) closeMenu();
    });
    menu.appendChild(howto);
    menu.appendChild(navLink("curriculum.html", "المنهج الشامل"));
    menu.appendChild(exercises);
    menu.appendChild(feedback);
    menu.appendChild(navLink("errors.html", "شرح الأخطاء"));
    menu.appendChild(navLink("levels.html", "التمارين المتدرجة"));
    menu.appendChild(navLink("datasets/", "بيانات التدريب"));
    bar.appendChild(toolsBtn);
    document.body.insertBefore(bar, document.body.firstChild);
    bar.parentNode.insertBefore(menu, bar.nextSibling);
    bar.parentNode.insertBefore(help, menu.nextSibling);
  }

  function attach() {
    addToolbar();
    var editor = document.querySelector("textarea#code");
    if (!editor || editor.dataset.atheerAutocomplete) return;
    editor.dataset.atheerAutocomplete = "1";

    var style = document.createElement("style");
    style.textContent =
      "#atheerAutocomplete{display:none;margin:8px 0;background:#fff;border:2px solid #16324F;" +
      "border-radius:14px;box-shadow:0 10px 28px rgba(92,14,46,.22);overflow:hidden;" +
      "font-family:system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}" +
      "#atheerAutocomplete.open{display:block}" +
      "#atheerAutocomplete .aac-sug{display:flex;align-items:baseline;gap:12px;padding:11px 16px;" +
      "cursor:pointer;border-bottom:1px solid #EDF2F7;direction:rtl;text-align:right}" +
      "#atheerAutocomplete .aac-sug:last-child{border-bottom:none}" +
      "#atheerAutocomplete .aac-sug.active{background:#16324F}" +
      "#atheerAutocomplete .aac-sug.active .aac-name," +
      "#atheerAutocomplete .aac-sug.active .aac-desc," +
      "#atheerAutocomplete .aac-sug.active .aac-kind{color:#fff}" +
      "#atheerAutocomplete .aac-name{direction:ltr;font-family:ui-monospace,Menlo,Consolas,monospace;" +
      "font-weight:700;color:#5c0e2e;font-size:18px;white-space:nowrap}" +
      "#atheerAutocomplete .aac-desc{color:#486581;font-size:15px}" +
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
