/* Модель координатної площини: літера осі, підписи рівня a = …, проміжки у відповіді, рядки з розпізнаної картинки
   (share/engine/planesys.js). Що намальовано — у board-test.js, панель — у graphpanel-test.js.

   Запуск:  node tools/planesys-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
['plot', 'relation', 'locus', 'planesys'].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); });
var S = ctx.PlaneSys, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
/** Рядки панелі: 'y > x^2' чи { ex, op } — як їх зберігає дошка. */
function rel(ex) { return { ex: ex, rel: 1 }; }
var W = { xa: -5, xb: 5, ya: -4, yb: 4 };

console.log('• Літера вертикальної осі');
[[['x^2+y^2 = 9'], 'y'], [['x^2-4x = a'], 'a'], [['x^2 = b'], 'b'], [['x^2-3x <= 0'], ''], [['x^2-3x <= 0', 'x+a = 1'], 'a'], [['x^2+y^2 = b'], 'y'], [['x+a = b'], 'a']]
  .forEach(function (c) { same(S.letter(c[0].map(rel)), c[1], c[0].join('; ')); });
same(S.letter([{ ex: 'x^2' }, { ex: 'x', op: '<' }]), '', 'самі функції — вирішать їхні назви');
same([S.wrong(rel('x^2+y^2 = b'), ''), S.wrong(rel('x+y = 1'), 'a'), S.wrong(rel('x+a = 1'), 'a'), S.wrong(rel('x = '), 'a') !== ''].join('|'),
  'На площині дві літери: x і y, а тут ще b|На площині дві літери: x і a, а тут ще y||true', 'третя літера — пояснюємо, яка саме');

console.log('• Скільки розвʼязків — словами');
same([0, 1, 2, 5, 11, 12, 21, 22, 111, Infinity].map(S.amount).join(', '), 'розв’язків немає, 1 розв’язок, 2 розв’язки, 5 розв’язків, 11 розв’язків, 12 розв’язків, 21 розв’язок, 22 розв’язки, 111 розв’язків, безліч розв’язків', 'за правилами мови');
same(S.amount(NaN), '', 'не порахувати — мовчимо');

console.log('• Проміжок значень a');
function num(v) { return String(v).replace('-', '−'); }
var I = Infinity;
same([[1, 1, 1, 1], [-1, 2, 1, 0], [-1, 2, 0, 1], [-I, 2, 0, 1], [-I, 2, 0, 0], [3, I, 1, 0], [3, I, 0, 0], [-I, I, 0, 0]].map(function (s) { return S.range({ a: s[0], b: s[1], ia: s[2], ib: s[3] }, 'a', num); }).join(' | '),
  'a = 1 | a ∈ [−1; 2) | a ∈ (−1; 2] | a ≤ 2 | a < 2 | a ≥ 3 | a > 3 | a — будь-яке', 'як у відповіді');
function inside(a, b) { return S.inside({ a: a, b: b }, W); }
same([inside(2, 2), inside(-1, 1), inside(1, I), inside(-I, 1), inside(-0.875, -0.8284), inside(6, I), inside(-I, -7), inside(5, 6), inside(-I, I)].join(' '), '2 0 3 -1 -0.85 7 -8 5.5 0', 'кругле число з проміжку — у рамці, коли проміжок у ній видно');
function within(ia, ib, p) { return S.within({ a: 1, b: 2, ia: ia, ib: ib }, p) ? 1 : 0; }
same([within(1, 0, 1), within(1, 0, 2), within(0, 1, 1), within(0, 1, 2), within(0, 0, 1.5), within(1, 1, 0.9), within(1, 1, 2.1)].join(), '1,0,0,1,1,0,0', 'чи a — у проміжку');

console.log('• Рівень: куди стати й де зупинитись');
function model(exs, up) { return S.of(exs.map(rel), up || 'a', true); }
var EGE = ['(log_|x|(x^2-2x-a) - log_|x|(2|x-1|+a))/√(7x-4a) = 0', 'x^2-3x-4 <= 0'];
same(S.start(model(EGE), { xa: -2, xb: 5, ya: -1.5, yb: 1.5 }), -0.9, 'вмикається там, де розвʼязків найбільше: між −1 і −7/8');
same(S.start(model(EGE), { xa: -2, xb: 5, ya: 0, yb: 1.5 }), 1, 'у рамці видно лише верх — стає в ній');
same(S.stops(model(['x^2-2x = a']), W).join(), '-1', 'зупиняється у вершині'); same(S.stops(model(['2sin(x)+x = a']), W).length > 1, true, 'немає таблиці — зупиняється на вершинах, які видно');

/* 23.12 (скрин задачі №19 КИМ ЕГЭ): «щоб можна було малювати графіки такий завдань». Умова — картинкою: розпізнане йде прямо на площину. */
console.log('• Рядки з розпізнаної картинки');
function rows(blocks) { return S.rowsIn(blocks.map(function (b) { return typeof b === 'string' ? { kind: 'math', tex: b } : b; })).join(' ; '); }
var task = S.rowsIn([
  { kind: 'text', tex: 'Найдите все значения параметра $a$, при каждом из которых система' },
  { kind: 'math', tex: '\\begin{cases} \\dfrac{\\log_{|x|}\\left(x^2-2x-a\\right)-\\log_{|x|}(2|x-1|+a)}{\\sqrt{7x-4a}} = 0, \\\\[4pt] x^2-3x-4 \\leqslant 0 \\end{cases}' },
  { kind: 'text', tex: 'имеет единственное решение.' }]);
same(task.length, 2, 'система з картинки — два рядки: ' + task.join(' ; '));
same(JSON.stringify(S.counts(model(task))), JSON.stringify(S.counts(model(EGE))), 'і відповідь та сама, що в набраної руками');
same(rows(['\\dfrac{\\log_{|x|}(x^2-2x-a)-\\log_{|x|}(2|x-1|+a)}{\\sqrt{7x-4a}} = 0,']), '(log_|x|(x^2-2x-a)-log_|x|(2|x-1|+a))/(sqrt(7x-4a)) = 0', 'записано, як набрали б руками: без зайвих дужок');
same(rows(['y \\geq x^{2}', 'y < x+2']), 'y ≥ x^2 ; y < x+2', 'нерівності'); same(rows(['\\left\\{\\begin{array}{l} x^2+y^2 \\le 9 \\\\ y > |x| \\end{array}\\right.']), 'x^2+y^2 ≤ 9 ; y > |x|', 'система таблицею');
same(rows(['y = x^2', 'g(x) = \\frac{1}{x}']), 'x^2 ; g(x) = 1/x', 'функції');
[['a = x^{2} - x - 1', 'a = x^2 - x - 1'], ['a=\\frac{1}{x}', 'a = 1/x'], ['f_{1}(x) = 2x', 'f₁(x) = 2x'], ['y = 2x', '2x'], ['\\begin{aligned} y&=x \\\\ y&=\\sin x\\end{aligned}', 'x ; sin x']].forEach(function (c) { same(rows([c[0]]), c[1], c[0]); });
same(rows([{ kind: 'text', tex: 'Побудуйте $y=x^2$ і $y=2x+3$' }, 'y = x', { kind: 'figure', tex: '$y = 5x$' }]), 'x^2 ; 2x+3 ; x', 'і в тексті, і рядками');
 same(rows([{ kind: 'text', tex: 'Побудуйте $y=x^2$ при $x \\ge 0$, де $m \\ne 0$, і знайдіть $x$' }]), 'x^2 ; x ≥ 0', 'посеред речення; умова про третю літеру й сама літера — не сюди');
same(rows(['-2 \\leq x \\leq 3', 'x + a = 1']), '-2 ≤ x ≤ 3 ; x + a = 1', 'подвійна нерівність'); same(rows(['m \\neq 1', 'y = 2', 'x^2 = a', 'x+a > 1']), 'x^2 = a ; x+a > 1', 'вісь — літера, що стоїть поруч з x; решта рядків — не сюди');
same(rows(['x^2-5x+6 = 0']) + rows(['AB = 5', '\\triangle ABC']) + rows([{ kind: 'figure', tex: 'графік $y=x^2$' }]) + rows([]), '', 'немає двох літер — немає й площини');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
if (fails) process.exit(1);
