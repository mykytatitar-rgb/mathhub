/* Множина чисел на прямій: чи однаково читаються «x > 3» і «(3; +∞)», чи видно, що кінець входить, а чи ні.

   Запуск:  node tools/spans-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx; vm.createContext(ctx);
['share/engine/plot.js', 'assets/js/spans.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f }); });
var S = ctx.Spans, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) { ok(a === b, m + ': ' + a + (a === b ? '' : ' — а мало бути ' + b)); }
/** Як прочитано: множина словами. */
function said(s) { var A = S.read(s); return A ? S.show(A) : 'не прочитано'; }

console.log('• Одна множина — різні записи');
[['(−∞; 3)', ['(−∞; 3)', '$(-\\infty;3)$', '$\\left(-\\infty;3\\right)$', 'x<3', '$x<3$', '3 > x', 'x ∈ (-∞;3)', '$x\\in(-\\infty;3)$', '(-oo;3)', '(-оо; 3)', '(-inf;3)', '(-беск;3)']],
  ['[2; 5)', ['$[2;5)$', '2<=x<5', '$2\\le x<5$', '5>x>=2', 'x>=2 і x<5', 'x<5, x>=2', '$x\\ge 2$, $x<5$', '[2;5)', '$\\left[2;5\\right)$']],
  ['(−∞; 1) ∪ (4; +∞)', ['$(-\\infty;1)\\cup(4;+\\infty)$', 'x<1 або x>4', '$x<1$ або $x>4$', 'x>4; x<1', 'x<1, x>4', '(4;∞) ∪ (-∞;1)', '(-∞;1)U(4;+∞)', 'x<1 или x>4']],
  ['(−∞; −2) ∪ (−2; 0) ∪ (0; +∞)', ['$x\\ne 0$, $x\\ne -2$', 'x≠0; x≠-2', 'x!=0 і x!=-2', 'усі числа, крім 0 і -2', 'будь-яке число, крім $-2$ і $0$', 'x — будь-яке число, крім -2; 0', '$x\\ne 0$ і $x\\ne -2$']],
  ['(−∞; −1) ∪ (−1; 0)', ['$x<0$, $x\\ne -1$', '$(-\\infty;-1)\\cup(-1;0)$']],
  ['{1} ∪ [3; +∞)', ['$\\{1\\}\\cup[3;+\\infty)$', 'x=1 або x>=3', '{1} ∪ [3;+∞)', '$x=1$ або $x\\ge 3$', '1 або x>=3']],
  ['(−∞; +∞)', ['$(-\\infty;+\\infty)$', 'x — будь-яке число', 'усі числа', '$\\mathbb{R}$', 'R', '$x\\in\\mathbb{R}$', 'довільне число', 'x>0 або x<=0']],
  ['∅', ['$\\varnothing$', 'немає', '∅', 'розвʼязків немає']],
  ['{−2} ∪ {2}', ['$x=\\pm 2$', '±2', 'x=2 або x=-2', '-2; 2', '$x_1=-2$, $x_2=2$', '{-2; 2}']],
  ['[0,5; 2,6666666667)', ['$\\left[\\frac12;\\frac83\\right)$', '1/2<=x<8/3', '$0{,}5\\le x<2\\frac{2}{3}$', '[0,5; 8/3)']],
  ['(−∞; 1,4142135624]', ['$x\\le\\sqrt{2}$', '(-∞;√2]']]
].forEach(function (T) { T[1].forEach(function (s) { same(said(s), T[0], s); }); });

console.log('• Чиє це: літера чи вираз посередині');
same(S.read('$x>3$').v, 'x', 'літера'); same(S.read('a ≤ 1').v, 'a', 'інша літера'); same(S.read('(3;+∞)').v, '', 'проміжок — нічий'); same(S.read('$16<a+b<20$').v, 'a+b', 'вираз');
same(said('$16<a+b<20$'), '(16; 20)', 'оцінка виразу'); same(said('20>a+b>16'), '(16; 20)', 'і навпаки'); same(said('$\\frac{5}{6}<\\frac{a}{b}<2$'), '(0,8333333333; 2)', 'дріб посередині');

console.log('• Не множина');
['$a>b$', '$x^2>2x$', '$\\frac{a}{b}$', '(1; 2; 3)', 'x>', '(3;1)', '$c<0<b<a$', 'Київ', 'x>1, y<2', '', '(a; 3)', '3>2', '2x+1', 'якщо a>0, то x>1', '[1;2', '1<x>3'].forEach(function (s) { ok(S.read(s) === null, '«' + s + '» — ' + said(s)); });

console.log('• Чи те саме');
function eq(a, b) { return S.same(S.read(a), S.read(b)); }
ok(eq('x>1/3', '(0,3333333333333;+∞)') && !eq('x>1/3', 'x>0,333'), 'межі — точно, а не приблизно');
ok(!eq('x>3', 'x>=3') && !eq('(1;2)', '[1;2]') && !eq('(1;2)', '(1;3)') && !eq('x>1', '(1;2)'), 'кінець входить чи ні — різне');
ok(eq('(-∞;1) ∪ [1;5)', 'x<5') && eq('[1;2] ∪ (2;3]', '[1;3]'), 'проміжки, що стикаються, — один');
ok(eq('[1;4] ∩ (2;6)', '(2;4]') && eq('(1;3) ∩ (5;6)', '∅'), 'переріз');

console.log('• За умовою');
var A = S.of([5, 1, 1 + 1e-13, 3], function (x) { return x >= 1 && x < 5 && x !== 3; });
same(S.show(A), '[1; 3) ∪ (3; 5)', 'межі — в будь-якому порядку, повтори й зайві — геть');
same(S.show(S.of([], function () { return true; })) + ' ' + S.show(S.of([2], function (x) { return x === 2; })), '(−∞; +∞) {2}', 'без меж; одна точка');
ok(S.has(A, 1) && S.has(A, 2) && !S.has(A, 3) && !S.has(A, 5) && !S.has(A, 0) && S.has(S.read('x>2'), 1e9), 'чи належить число');
same([S.all(S.read('R')), S.all(S.read('x!=1')), S.none(S.read('∅')), S.none(S.read('{1}'))].join(), 'true,false,true,false', 'усе чи нічого');
same(S.points(S.read('-2; 2')).join() + ' ' + S.points(S.read('x>2')) + ' ' + S.points(S.read('∅')).length, '-2,2 null 0', 'лише окремі точки');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
