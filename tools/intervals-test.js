/* Метод інтервалів (share/engine/intervals.js): нерівність → запис, точки, знаки, відповідь.

   Запуск:  node tools/intervals-test.js

   Відповіді пораховано руками, як на уроці. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
['frac', 'plot', 'relation', 'locus', 'factors', 'intervals'].forEach(function (f) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' });
});
// точні числа — від рушія дошки; тут — досить дробів і коренів, які трапляються нижче
ctx.Board = { num: function (v) {
  for (var q = 1; q < 10; q++) if (Math.abs(v * q - Math.round(v * q)) < 1e-9) return (v < 0 ? '−' : '') + Math.abs(Math.round(v * q)) + (q > 1 ? '/' + q : '');
  var s = Math.round(v * v);
  return Math.abs(v * v - s) < 1e-9 ? (v < 0 ? '−' : '') + '√' + s : String(Math.round(v * 100) / 100).replace('.', ',').replace('-', '−');
} };
var I = ctx.Intervals, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }

function ans(src, want) { var M = I.of(src); same(M.err || M.ans, want, src); }
/** Знаки зліва направо: точка ● чи ○, _ — поза ОДЗ. */
function signs(src, want) {
  var M = I.of(src);
  same(M.err || M.runs.map(function (r, i) { var p = M.points[i]; return (r.out ? '_' : r.sign > 0 ? '+' : r.sign < 0 ? '−' : '0') + (p ? ' ' + (p.full ? '●' : '○') + p.s + ' ' : ''); }).join(''), want, src);
}
function lines(src, want) { var M = I.of(src); same(M.err || M.lines.join(' ⇒ ') + (M.odz ? ' | ' + M.odz : ''), want, src); }

console.log('• Відповідь');
ans('x^2-5x+6 > 0', 'x ∈ (−∞; 2) ∪ (3; +∞)');
ans('x^2-5x+6 <= 0', 'x ∈ [2; 3]');
ans('(x-1)(x+2)^2/(x-3) >= 0', 'x ∈ (−∞; 1] ∪ (3; +∞)');
ans('(x-1)(x+2)^2/(x-3) > 0', 'x ∈ (−∞; −2) ∪ (−2; 1) ∪ (3; +∞)');
ans('(x-1)(x+2)^2/(x-3) <= 0', 'x ∈ {−2} ∪ [1; 3)');
ans('(x-1)^2 <= 0', 'x = 1');
ans('(x-1)^2 < 0', 'розв’язків немає');
ans('(x-1)^2 >= 0', 'x ∈ (−∞; +∞)');
ans('x^2+1 > 0', 'x ∈ (−∞; +∞)');
ans('x^2+1 < 0', 'розв’язків немає');
ans('x^2 >= 4', 'x ∈ (−∞; −2] ∪ [2; +∞)');
ans('1/x < 1', 'x ∈ (−∞; 0) ∪ (1; +∞)');
ans('(x^2-1)/(x-1) > 0', 'x ∈ (−1; 1) ∪ (1; +∞)');
ans('x^2-2 < 0', 'x ∈ (−√2; √2)');
ans('5 > 3 - x', 'x ∈ (−2; +∞)');
ans('-(x-1)(x-2) > 0', 'x ∈ (1; 2)');
ans('t^2-1 < 0', 't ∈ (−1; 1)');

console.log('• Корені, логарифми, модулі: ОДЗ');
ans('√(x-1)(x-3) >= 0', 'x ∈ {1} ∪ [3; +∞)');
ans('√(x-1)(x-3) < 0', 'x ∈ (1; 3)');
ans('(x-3)/√(x-1) <= 0', 'x ∈ (1; 3]');
ans('√(x-2) >= 0', 'x ∈ [2; +∞)');
ans('√x + 1 > 0', 'x ∈ [0; +∞)');
ans('ln x > 0', 'x ∈ (1; +∞)');
ans('2^x < 8', 'x ∈ (−∞; 3)');
ans('|x-1| < 3', 'x ∈ (−2; 4)');
ans('|x| - x > 0', 'x ∈ (−∞; 0)');
ans('|x| - x >= 0', 'x ∈ (−∞; +∞)');
ans('|x| - x <= 0', 'x ∈ [0; +∞)');
ans('√(x^2) - x > 0', 'x ∈ (−∞; 0)');
ans('x^3-x-1 > 0', 'x ∈ (≈1,32; +∞)');
// межа зовсім поруч із краєм ОДЗ: −3 + 1/64 і −1 + 0,01
ans('8(x+3)/√(x+3) > 1', 'x ∈ (≈−2,98; +∞)');
ans('(x+1)/√(x+1) < 0.1', 'x ∈ (−1; −0,99)');

console.log('• Точки й знаки');
signs('(x-1)(x+2)^2/(x-3) >= 0', '+ ●−2 + ●1 − ○3 +');
signs('(x-1)(x+2)^2/(x-3) > 0', '+ ○−2 + ○1 − ○3 +');
signs('√(x-1)(x-3) >= 0', '_ ●1 − ●3 +');
signs('(x^2-1)/(x-1) > 0', '− ○−1 + ○1 +');
signs('-(x-1)(x-2) >= 0', '+ ●1 − ●2 +');
signs('x^2+1 > 0', '+');
signs('√x + 1 > 0', '_ ●0 +');
same(I.of('(x-1)(x+2)^2/(x-3) > 0').points.map(function (p) { return p.even ? 1 : 0; }).join(''), '100', 'кратність парна — знак не міняється, крива відбивається');

console.log('• Запис кроками й ОДЗ');
lines('x^2 >= 5x-6', 'x² ≥ 5x − 6 ⇒ x² − 5x + 6 ≥ 0 ⇒ (x − 2)(x − 3) ≥ 0');
lines('(x-1)(x-2) > 0', '(x − 1)(x − 2) > 0');
lines('-x^2+4 > 0', '−x² + 4 > 0 ⇒ (x + 2)(x − 2) < 0');
lines('1/x <= 2', '1/x ≤ 2 ⇒ 1/x − 2 ≤ 0 ⇒ (2x − 1)/x ≥ 0 | x ≠ 0');
lines('3x^2-12 < 0', '3x² − 12 < 0 ⇒ (x + 2)(x − 2) < 0');
lines('x^2-4', 'x² − 4 > 0 ⇒ (x + 2)(x − 2) > 0');
lines('x^2-2 < 0', 'x² − 2 < 0');

console.log('• Знаки множників — рядками таблиці');
same(I.of('(x-1)(x+2)^2/(x-3) >= 0').rows.map(function (r) { return r.s + ': ' + r.signs.map(function (v) { return v > 0 ? '+' : v < 0 ? '−' : '_'; }).join(''); }).join(' | '),
  'x − 1: −−++ | (x + 2)²: ++++ | x − 3: −−−+', 'кожен множник окремо');

console.log('• Чого метод не бере — словами');
[['x^2 = 4', 'нерівність'], ['1 < x < 3', 'одна'], ['x > a', 'дві літери'], ['5 > 3', 'літери'], ['x^2 +', 'обірвалася'], ['sin x > 0', 'без кінця'], ['', 'Напишіть']].forEach(function (t) {
  var e = I.of(t[0]).err || '—';
  ok(e.toLowerCase().indexOf(t[1].toLowerCase()) >= 0, '«' + t[0] + '»: ' + e);
});

console.log('• Пробна точка');
var M = I.of('(x-1)(x+2)^2/(x-3) >= 0');
same([0, 2, -7, 3, 1].map(function (x) { var t = I.probe(M, x); return t.s; }).join(' | '), 'x = 0: 4/3 > 0 | x = 2: −16 < 0 | x = −7: 20 > 0 | x = 3: не існує | x = 1: 0', 'значення й знак');
same([-7, -2, 0, 1, 2, 3, 50].map(function (x) { return I.back(M, I.place(M, x)); }).join(), '-7,-2,0,1,2,3,50', 'місце на осі ⇄ число');

// час процесора, а не годинника: поруч ідуть інші перевірки. Біля 0/0 (остання) стінку колись шукали 10 с
function busy() { return Math.round(process.cpuUsage().user / 1000); }
var t0 = busy();
['(x^2-1)(x-1)/(x+3) >= 0', '(x^4-5x^2+4)/(x^2-9) <= 0', '√(x+2)(x-1)/ln(x+5) > 0', '√(x^2-4)/(x-2) >= 0'].forEach(function (s) { I.of(s); });
var took = busy() - t0;
ok(took < 5000, 'чотири нерівності — за ' + took + ' мс');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
if (fails) process.exit(1);
