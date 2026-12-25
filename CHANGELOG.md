# سجل التغييرات | Changelog

## 0.9.0 — قيد الإعداد | In preparation

> مسودة ملاحظات إصدار: لم يُنشأ إصدار (release) بعد؛ هذا القسم يوثّق ما سيتضمنه الإصدار 0.9.0 عند اعتماده.

### تنظيف المستودع العام ونموذج الدخول المفتوح

- إزالة ملفات الفصول والتسجيل والحسابات من المستودع العام: `classroom.html` وملفات SQL الخاصة بالفصول والحسابات (`f*.sql` و`g*.sql` و`h*.sql` و`schema*.sql` و`supabase*.sql`، وعددها 63 ملف SQL)؛ تبقى متاحة في تاريخ Git. معمل القدرات (`qudrat.html`) منفصل ولم يُمس، وكذلك `certificate.html` و`levels.html` و`feedback.html` و`errors.html` و`datasets/` و`docs/`.
- تأكيد نموذج الدخول في `README.md` و`home.html`: معملا Python وSQL مفتوحان دون تسجيل ودون فصول أو مجموعات طلابية؛ تعلّم ذاتي مجهول، والتقدّم محلي أو يُصدّره المتعلم بنفسه.
- إضافة روابط [المنهج الشامل](CURRICULUM.md) و[البحث](RESEARCH.md) إلى `README.md`.

### جودة وإمكانية وصول

- إضافة فحص آلي (CI) في `.github/workflows/ci.yml` مع `scripts/check.py`: التحقق من وجود الملفات الأساسية (`index.html` و`home.html` و`CURRICULUM.md` و`EXERCISES.md` و`CITATION.cff` و`LICENSE`)، وفحص صلاحية ملفات JavaScript بـ`node --check`، وفحص الروابط الداخلية الأساسية.
- تحسين إمكانية الوصول في `home.html`: تسميات `aria-label` لروابط كل معمل، وربط الأقسام بعناوينها (`aria-labelledby`)، وإخفاء الأيقونات الزخرفية عن قارئات الشاشة (`aria-hidden`)، وإبراز تركيز الروابط عند التنقل بلوحة المفاتيح (`:focus-visible`)، مع بقاء `lang="ar"` و`dir="rtl"` والنص البديل للصورة.

### سابقًا ضمن 0.9.0

- إضافة بيانات الاستشهاد الأكاديمي في `CITATION.cff` باسم Atheer Mohammed Abdullah Qassim، مع DOI الخاص بـ ATHEER LABS.
- إضافة سجل التغييرات `CHANGELOG.md` لتوثيق تطور المعمل قبل الإصدار الرسمي `v1.0.0`.
