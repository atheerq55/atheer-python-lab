// اختبارات المرحلة الثانية لمعمل القدرات — تشغيل: node tests/qudrat-phase2.test.mjs
// تعداد كامل لكل قوالب الأسئلة المولدة (1,123,896 حالة) + فحوص واجهة وتباين ثابتة.
import fs from 'node:fs';
import assert from 'node:assert';

const html = fs.readFileSync(new URL('../qudrat.html', import.meta.url), 'utf8');
const lines = html.split('\n');
const start = lines.findIndex(l => l.includes('/*GEN*/'));
const end = lines.findIndex(l => l.startsWith('const LESSONS='));
assert(start > 0 && end > start, 'GEN block found');
const gen = lines.slice(start + 1, end).join('\n');
const { TEMPLATES, TOTAL_CAPACITY } = new Function(gen + ';return {TEMPLATES,TOTAL_CAPACITY};')();

assert.equal(TEMPLATES.length, 121, 'templates');
assert.equal(TOTAL_CAPACITY, 1123896, 'capacity stays a spec, unchanged');
const skills = [...new Set(TEMPLATES.map(t => t.skill))];
assert.equal(skills.length, 46, 'skills');

// تفسير خاص بكل مهارة من 46
const trapsBlock = html.match(/const SKILL_TRAPS=\{([\s\S]*?)\n\};/)[1];
for (const sk of skills) assert(trapsBlock.includes("'" + sk + "':"), 'trap for ' + sk);

// تعداد كامل: نصوص فريدة، خيارات غير مكررة، لا قيم فاسدة، شرح وتلميح موجودان
let n = 0, dupQ = 0, dupOpt = 0, bad = 0, nan = 0, empty = 0;
const compDist = [0, 0, 0, 0]; let compCap = 0;
const phrases = ['الأولى أكبر', 'الثانية أكبر', 'متساويتان', 'لا يمكن التحديد'];
let conclBad = 0;
for (const t of TEMPLATES) {
  const seen = new Set(); const answers = new Set();
  for (let i = 0; i < t.cap; i++) {
    const q = t.fn(i); n++; answers.add(q.answer);
    if (seen.has(q.q)) dupQ++; else seen.add(q.q);
    if (new Set(q.options).size !== 4) dupOpt++;
    if (q.options.length !== 4 || !(q.answer >= 0 && q.answer <= 3)) bad++;
    if (/NaN|undefined|Infinity/.test(q.q + q.options.join(' ') + q.explain + q.hint)) nan++;
    if (!q.q || !q.explain || !q.hint || q.options.some(o => !String(o).trim())) empty++;
    if (t.topic === 'مقارنة كميات') {
      compDist[q.answer]++;
      if (!q.explain.includes(phrases[q.answer])) conclBad++;
    }
  }
  if (t.topic === 'مقارنة كميات') {
    compCap += t.cap;
    assert(answers.size >= 2, 'comparison template ' + t.idx + ' (' + t.skill + ') must not have one fixed answer');
  }
}
assert.equal(n, 1123896, 'enumerated all');
assert.equal(dupQ, 0, 'duplicate question texts');
assert.equal(dupOpt, 0, 'duplicate options');
assert.equal(bad, 0, 'invalid answer/options');
assert.equal(nan, 0, 'NaN/undefined/Infinity');
assert.equal(empty, 0, 'empty fields');
assert.equal(conclBad, 0, 'comparison explanation conclusion matches answer');

const pct = compDist.map(x => x / compCap * 100);
console.log('comparison cap', compCap, 'dist', compDist, pct.map(x => x.toFixed(2) + '%').join(' / '));
assert(pct[0] > 38 && pct[0] < 47, 'first larger share');
assert(pct[1] > 38 && pct[1] < 47, 'second larger share');
assert(pct[2] > 5 && pct[2] < 14, 'equal share');
assert(pct[3] > 5.5 && pct[3] < 6.5, 'cannot-determine ~6%');

// واجهة: لا صندوق أخضر للإجابة الخاطئة + علامات نصية + تبويبات + تقدم + قائمة عائمة
const phase2 = html.slice(html.indexOf('id="qudrat-phase2"'));
assert(phase2.includes('.feedback.wrong-answer') && phase2.includes('#FFF4E5'), 'wrong-answer amber');
assert(!/\.feedback\.no\{[^}]*#CDEEDD/.test(phase2), 'feedback.no not green in phase2');
assert(html.includes('✗ اختيارك') && html.includes('✓ الإجابة الصحيحة'), 'text marks');
assert(html.includes('role="tablist"') || html.includes("setAttribute('role','tablist')"), 'tabs');
assert(html.includes('p2Progress') && html.includes('مهارات متقنة'), 'progress indicators');
assert(html.includes('safe-area-inset-bottom') && html.includes('atheer-explain-btn'), 'floating dock safe area');
assert(html.includes('1,123,896'), 'capacity in specs');

// تباين WCAG: عنوان المعمل وشارة النسخة
function lum(hex) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
const titleCR = contrast('#FFFFFF', '#0B2A4A');
const badgeCR = contrast('#0B2A4A', '#F2C14E');
const wrongCR = contrast('#5B2C0E', '#FFF4E5');
console.log('contrast title', titleCR.toFixed(2), 'badge', badgeCR.toFixed(2), 'wrong-feedback', wrongCR.toFixed(2));
assert(titleCR >= 4.5 && badgeCR >= 4.5 && wrongCR >= 4.5, 'WCAG AA text contrast');

console.log('OK: 121 templates, 46 skills,', n, 'questions enumerated, 0 duplicates/errors');
