/* Рівняння, нерівності й системи з двома літерами: ОДЗ, спрощення, вираження параметра (share/engine/relation.js).

   Запуск:  node tools/relation-test.js

   Правильні відповіді — пораховані руками, як на уроці. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
['plot', 'relation'].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); });
var Relation = ctx.Relation, Plot = ctx.Plot, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }

/* 23.12, задача зі скрина (№19 КИМ ЕГЭ): система з ОДЗ у площині xOa. */
var TASK = '(log_|x|(x^2-2x-a) - log_|x|(2|x-1|+a))/√(7x-4a) = 0';

console.log('• ОДЗ');
function dom(src, want) { var r = Relation.read(src); same(r.err || Relation.say(r.dom), want, src); }
dom(TASK, 'x² − 2x − a > 0; x ≠ 0; x ≠ ±1; 2|x − 1| + a > 0; 7x − 4a > 0');
dom('y = ln(x^2-4)/√(x+3)', 'x² − 4 > 0; x > −3'); dom('1/(x-2) = a', 'x ≠ 2'); dom('√(x+a) = x-1', 'x + a ≥ 0'); dom('log_x(x-1) = 2', 'x > 1'); dom('√(4-x^2) > 0', '4 − x² ≥ 0'); dom('√(4/x) = a', 'x > 0'); dom('√((-4)/x) = a', 'x < 0'); dom('ln(4/x) = a', 'x > 0'); dom('ln((-4)/x) = a', 'x < 0');
dom('tg x = a', 'cos x ≠ 0'); dom('ctg x = a', 'sin x ≠ 0'); dom('sec x = a', 'cos x ≠ 0'); dom('cosec x = a', 'sin x ≠ 0'); dom('csc x = a', 'sin x ≠ 0'); dom('x^(1/2) + x^(-2) = 3', 'x > 0'); dom('(x-2)^2/(x(x+1)) = 0', 'x ≠ 0; x ≠ −1'); dom('lg(x+a) = lg(2x)', 'x + a > 0; x > 0');
dom('x^2+y^2 <= 9', ''); dom('arcsin(x-1) = a', '|x − 1| ≤ 1'); dom('√x·√(x-2) = a', 'x ≥ 2'); dom('log_2 x > log_2 a', 'x > 0; a > 0'); dom('log_(x-1)(x+6) = 2', 'x > 1; x ≠ 2');
dom('1/(x^2-4) = a', 'x ≠ ±2'); dom('1/(x^2+1) = a', ''); dom('1/(2x-1) > 0', 'x ≠ 1/2'); dom('1/(x-a) = 2', 'x ≠ a'); dom('√(3-x) = a', 'x ≤ 3'); dom('√|x| = a', ''); dom('1/√(x-1) = a', 'x > 1'); dom('1/(|x-1|-1) = a', 'x ≠ 2; x ≠ 0');
dom('2^x = a', ''); dom('x^a = 2', 'x > 0'); dom('ln((x-1)^2) = a', 'x ≠ 1'); dom('1/2^x = a', ''); dom('√(-2) = x', 'не існує'); dom('1/ln x = a', 'x > 0; x ≠ 1'); dom('1/(3x) = a', 'x ≠ 0'); dom('√(x^2-2) = a', 'x² − 2 ≥ 0'); dom('1/(x^2-2) = a', 'x ≠ ±√2');
dom('ln(-x) = a', 'x < 0'); dom('√(x/2-1) = a', 'x ≥ 2'); dom('∛x = a', ''); dom('1/x + 1/x^2 = a', 'x ≠ 0'); dom('√(a-2x) = 1', 'a − 2x ≥ 0'); dom('ln(x^3) = a', 'x > 0'); dom('1/(x^2-3x+2) = a', 'x² − 3x + 2 ≠ 0');
dom('x^(-1/2) = y', 'x > 0'); dom('√((-2)·x-4) = y', 'x ≤ −2'); dom('1/exp(x) = y', ''); dom('1/(x-y^2) = 1', 'x ≠ y²'); dom('1/(x^2-y^2) = 1', 'x² − y² ≠ 0'); dom('ln(2^x) = y', ''); dom('√(√x) = y', 'x ≥ 0'); dom('√(2^x) = y', '');
dom('√x + 1/(x-2) + ln(x-3) = y', 'x > 3'); dom('√x + √(-x) = y', 'x ≥ 0; x ≤ 0'); dom('√x + ln(-x) = y', 'не існує'); dom('√(1-x) + 1/(x-2) = y', 'x ≤ 1'); dom('√(x-1) + √(5-x) = y', 'x ≥ 1; x ≤ 5');

console.log('• Рівняння: простіше, на ОДЗ — рівносильне');
function eq(src, want) { var r = Relation.read(src); same(r.err || r.alts.map(function (q) { return q.s + (q.need.length ? ' [' + Relation.say(q.need) + ']' : ''); }).join(' або '), want, src); }
eq(TASK, 'x² − 2x − a = 2|x − 1| + a');
eq('√(x+a) = x-1', 'x + a = (x − 1)² [x ≥ 1]'); eq('x-1 = √(x+a)', 'x + a = (x − 1)² [x ≥ 1]'); eq('√(x+a) = 3', 'x + a = 9'); eq('√x = -1', 'коренів немає'); eq('√x = √a', 'x = a');
eq('(x^2-1)/(x-1) = 2a', 'x² − 1 = 2a(x − 1)'); eq('(x^2-1)/(x-1) = a', 'a = (x² − 1)/(x − 1)'); eq('a = √x', 'a = √x'); eq('2a = √x', 'x = (2a)² [a ≥ 0]'); eq('(x-2)^2/(x(x+1)) = 0', 'x = 2'); eq('2^x = 2^(a-1)', 'x = a − 1'); eq('lg(x+a) = lg(2x)', 'x + a = 2x'); eq('√(x-1)·(x-a) = 0', 'x = 1 або x = a');
eq('log_2(x+a) = 3', 'x + a = 2³'); eq('ln x = 2a', 'x = e^{2a}'); eq('log_x y = 1', 'y = x'); eq('ln x = 1', 'x = e'); eq('log_(x-1)(x+6) = 2', 'x + 6 = (x − 1)²'); eq('|x-1| = 0', 'x = 1'); eq('0 = x·a', 'x = 0 або a = 0'); eq('2(x-a) = 0', 'x = a'); eq('x^2 + y^2 = 9', 'x² + y² = 9');
eq('3 = 3', 'будь-яке число'); eq('x = x', 'будь-яке число'); eq('2 = 3', 'коренів немає'); eq('-(x-1)=0', 'x = 1'); eq('log_x a = 0', 'a = 1'); eq('x + 2 = 0', 'x = −2'); eq('x^2 = a^2', 'x = a або x = −a'); eq('|x-1| = |a|', 'x − 1 = a або x − 1 = −a'); eq('x^2 = a^4', 'x² = a⁴'); eq('a+1 = 1/x', '(a + 1)x = 1'); eq('ln x = ln a + 1', 'x = ae');
eq('|x-a| = 2', 'x − a = 2 або x − a = −2'); eq('|x-a| = x', 'x − a = x [x ≥ 0] або x − a = −x [x ≥ 0]'); eq('|x-a| = -1', 'коренів немає'); eq('lg(x+a) + lg(x-a) = 1', '(x + a)(x − a) = 10'); eq('log_2(x-a) - log_2(x+1) = 1', 'x − a = 2(x + 1)'); eq('ln x - ln a = 0', 'x = a'); eq('log_2(x-a) = 1 + log_2 x', 'x − a = 2x'); eq('lg x + ln a = 1', 'lg x + ln a = 1'); eq('lg x + x = 1', 'lg x + x = 1'); eq('log_a x = log_a 3 + 2', 'x = 3a²'); eq('ln x = 2 + ln a', 'x = e²a'); eq('1 + lg x = lg a', '10x = a'); eq('lg x + lg a = lg 6', 'xa = 6'); eq('log_2 x = log_3 y', 'x = 2^{log_{3} y}'); eq('∛x = ∛(y+1)', 'x = y + 1'); eq('2^x = 3^y', '2^{x} = 3^{y}'); eq('x^4 = y^2', 'x⁴ = y²');
same(Relation.say(Relation.read('y = ln x').alts[0].own), 'x > 0', 'ln x: чого вимагає вже спрощене рівняння');

console.log('• Параметр — через x');
function solved(src, letter, want) { var r = Relation.read(src); same(r.alts.map(function (q) { return Relation.solved(q, letter); }).join(' | '), want, src); }
solved(TASK, 'a', 'a = (x² − 2x − 2|x − 1|)/2'); solved('(x^2-1)/(x-1) = 2a', 'a', 'a = (x² − 1)/(2(x − 1))'); solved('(x^2-1)/(x-1) = a', 'a', ''); solved('√(x+a) = x-1', 'a', 'a = (x − 1)² − x'); solved('x^2-a^2=0', 'a', 'a = x | a = −x'); solved('x^2+a^2=1', 'a', ''); solved('x-a = 3', 'a', 'a = x − 3'); solved('2x+3a = 6', 'a', 'a = (6 − 2x)/3');
solved('y = x^2', 'y', ''); solved('x^2 = 4', 'a', ''); solved('a(x-1) + 2a = x', 'a', 'a = x/(x + 1)');
solved('x = a·(x-1)', 'a', 'a = x/(x − 1)'); solved('a·a + a = x', 'a', ''); solved('(x-a)^2 = a^2+1', 'a', 'a = (x² − 1)/(2x)'); solved('(x+a)^2 = 4', 'a', ''); solved('1/a + x = 2', 'a', 'a = 1/(2 − x)'); solved('x·a = 2 - a', 'a', 'a = 2/(x + 1)'); solved('2 - a = x·a', 'a', 'a = 2/(x + 1)');

solved('√a + √x = 2', 'a', 'a = (2 − √x)²'); solved('a^x = 5', 'a', 'a = 5^{1/x}'); solved('a^3 + x^3 = 1', 'a', 'a = ∛(1 − x³)'); solved('2^a + 2^x = 4', 'a', 'a = log_{2}(4 − 2^{x})'); solved('log_a x = 3', 'a', 'a = ∛x'); solved('log_a x = x - 1', 'a', ''); solved('a^x = x', 'a', 'a = x^{1/x}'); solved('2 - √(x-a) = x', 'a', 'a = x − (2 − x)²'); solved('sin a = x', 'a', '');
solved('1/a^3 = x', 'a', 'a = ∛(1/x)'); solved('x·√a = 2', 'a', 'a = (2/x)²'); solved('x·√a = x', 'a', ''); solved('a^x = x^a', 'a', ''); solved('ln a = x', 'a', ''); solved('-√a = x', 'a', 'a = (−x)²'); solved('a·x + x^2 = x^2 + 1', 'a', 'a = 1/x'); solved('x + a = x', 'a', 'a = 0'); solved('(x+a)^2 = x^2 + a^2 + 4', 'a', 'a = 4/(2x)'); solved('5 - x^2 + a = 3 - x^2', 'a', 'a = −2'); solved('a - y = x - y', 'a', 'a = x'); solved('a - x^2 = x^2 + y', 'a', 'a = x² + y + x²'); solved('a - x^2 = 5 - (x^2+y)', 'a', 'a = 5 − y'); solved('a + x + y = 3', 'a', 'a = 3 − x − y'); solved('√a - x = 1', 'a', 'a = (1 + x)²'); solved('x - √a = 1', 'a', 'a = (x − 1)²'); solved('∛a + x = 1', 'a', 'a = (1 − x)³'); solved('exp(a) + x = 1', 'a', 'a = ln(1 − x)'); solved('ln a + x = 1', 'a', 'a = e^{1 − x}'); solved('log_x a + x = 3', 'a', 'a = x^{3 − x}'); solved('a^(3/2) + x = 1', 'a', 'a = (1 − x)^{2/3}');
function peel(src, want) { var r = Relation.read(src).alts[0], w = Relation.peel(r, 'a'); same(w ? w.map(function (q) { var c = q.own.concat(q.need); return Relation.write({ a: q.a, op: '=', b: q.b }) + (c.length ? ' [' + Relation.say(c) + ']' : ''); }).join(' або ') : '—', want, src + ': дістали a'); }
peel('√a + √x = 2', 'a = (2 − √x)² [a ≥ 0; x ≥ 0; 2 − √x ≥ 0]'); peel('a^4 = x', 'a = x^{1/4} [x ≥ 0] або a = −x^{1/4} [x ≥ 0]'); peel('a^2·x = 4', 'a = √(4/x) [x > 0] або a = −√(4/x) [x > 0]'); peel('a^x = a', '—'); peel('a^3·x = x - x^2', 'a = ∛((x − x²)/x) [x ≠ 0] або x = 0 [x − x² = 0]'); peel('a^x = 1', 'a = 1^{1/x} [a > 0; x ≠ 0] або x = 0 [a > 0]'); peel('x/a^3 = x^2', 'a = ∛(x/x²) [x ≠ 0] або x² = 0 [x = 0]'); peel('a^x = -5', ''); peel('√a = x', 'a = x² [x ≥ 0]'); peel('a^5 + x = 1', '—'); peel('a^(3/2) + x = 1', 'a = (1 − x)^{2/3} [a ≥ 0; x ≤ 1]'); peel('2^(a/x) + x = 3', 'a = log_{2}(3 − x)x [x ≠ 0; x < 3]'); peel('2^(x/a) + x = 3', 'a = x/log_{2}(3 − x) [a ≠ 0; x < 3; x ≠ 2] або x = 0 [a ≠ 0; x < 3; log_{2}(3 − x) = 0]'); peel('log_a x + x = 3', 'a = x^{1/(3 − x)} [x > 0; a > 0; a ≠ 1; x ≠ 3] або 3 − x = 0 [x > 0; a > 0; a ≠ 1; x = 1]');

console.log('• Модуль з параметром — випадками');
function cases(src, want) { var r = Relation.read(src).alts[0]; same(Relation.cases(r, 'a').map(function (q) { return Relation.write({ a: q.a, op: '=', b: q.b }) + (q.own.length ? ' [' + Relation.say(q.own) + ']' : ''); }).join(' або '), want, src); }
cases('|x| + |a| = 4', '|x| + a = 4 [a ≥ 0] або |x| + (−a) = 4 [a ≤ 0]'); cases('|x-a| + |x| = 4', 'x − a + |x| = 4 [x − a ≥ 0] або a − x + |x| = 4 [x − a ≤ 0]'); cases('|x| + a = 4', '|x| + a = 4'); cases('x = |a| + 1', 'x = a + 1 [a ≥ 0] або x = −a + 1 [a ≤ 0]'); same(Relation.cases(Relation.read('|a| + |a-1| = x').alts[0], 'a').length, 4, 'два модулі — чотири випадки');

console.log('• Рівняння степенями параметра');
function powers(src, x, want) { var P = Relation.powers(Relation.read(src).alts[0], 'a'); same(P ? P.deg + ': ' + P.c.map(function (f) { return f({ x: x }); }).join(' ') : '—', want, src + ' при x = ' + x); }
powers('x^2 = 4', 3, '0: 5 0 0'); powers('x = 3a', 6, '1: 6 -3 0'); powers('x^2 + a^2 = 1', 2, '2: 3 0 1'); powers('a^3 = x', 1, '—'); powers('(a+x)^2 = a', 2, '2: 4 3 1');

console.log('• Нерівності й ланцюжки');
function rel(src, want) { var r = Relation.read(src); same(r.err || Relation.say(r.rel), want, src); }
rel('x^2-3x-4 ⩽ 0', 'x² − 3x − 4 ≤ 0'); rel('1 < x ≤ 3', '1 < x; x ≤ 3'); rel('x^2+y^2 <= 9', 'x² + y² ≤ 9'); rel('y > x^2', 'y > x²'); rel('x ≠ 2', 'x ≠ 2'); rel('|x| + |y| < 2', '|x| + |y| < 2');
ok(Relation.read('x^2-3x-4 <= 0').kind === 'ineq' && Relation.read('x=2').kind === 'eq', 'рівняння чи нерівність');
same(Relation.read(TASK).vars.join(), 'a,x', 'які літери');
[['x + ', 'обірвалася'], ['x > ', 'порожня'], ['x + 1', 'знак'], ['x = y < 3', 'одне'], ['', 'порожня'], ['> 2', 'порожня']].forEach(function (c) { var e = Relation.read(c[0]).err; ok(e && e.indexOf(c[1]) >= 0, '«' + c[0] + '» — «' + c[1] + '»   (є «' + e + '»)'); });

console.log('• Умова числом: справджується, на межі чи ні');
function at(src, env, want) {
  var r = Relation.read(src), got = r.rel.concat(r.dom).map(function (c) { return Relation.holds(c, env); }).join(' ');
  same(got, want, src + ' при ' + JSON.stringify(env));
}
at('x^2 <= 4', { x: 1 }, 'true'); at('x^2 <= 4', { x: 2 }, 'true'); at('x^2 < 4', { x: 2 }, 'false'); at('x^2 < 4', { x: 3 }, 'false'); at('√x > 1', { x: 4 }, 'true true'); at('√x > -1', { x: -4 }, 'false false'); at('ln x < 5', { x: -3 }, 'true false'); at('1/x > 0', { x: 0 }, 'false false');
at('√x > -3', { x: -4 }, 'true false');
at('3a >= x', { x: 0.7, a: 0.7 / 3 }, 'true'); at('3a > x', { x: 0.7, a: 0.7 / 3 }, 'false'); at('3a <= x', { x: 0.7, a: 0.7 / 3 }, 'true'); at('1/x > 0', { x: 1e9 }, 'true true');
at('x^2 > 4', { x: -2 - 1e-12 }, 'true'); at('x^2 >= 4', { x: -2 + 1e-12 }, 'false');
var noisy = 0; for (var i = 1; i <= 300; i++) { var env = { x: i / 10, a: i / 30 }; noisy += Relation.holds(Relation.read('3a > x').rel[0], env) || Relation.holds(Relation.read('3a < x').rel[0], env); }
same(noisy, 0, 'на прямій a = x/3 похибка округлення не стає нерівністю');
var one = 0; for (i = 1; i <= 300; i++) ['1 < (sin x)^2 + (cos x)^2', '1 > (sin x)^2 + (cos x)^2'].forEach(function (s) { one += Relation.holds(Relation.read(s).rel[0], { x: i / 7 }); });
same(one, 0, 'і праворуч теж: sin²x + cos²x — рівно 1');

console.log('• Числа замість літер');
function put(src, env) { return Plot.show(Relation.put(Plot.expr(src).tree, env)); }
same([put('ax^2+bx+c', { a: -1, b: 0, c: 2.5 }), put('ax^2+bx+c', { a: 0, b: 0, c: 0 }), put('ax^2-bx', { a: 1, b: -2 })].join(' | '), '−x² + 2,5 | 0 | x² + 2x', 'без «1·», «0·» і «− −»');
same([put('sin(kx)', { k: 2 }), put('|x-a|', { a: -3 }), put('1/(x-a)', { a: 0 }), put('x^n', { n: 3 }), put('y-x', {})].join(' | '), 'sin 2x | |x + 3| | 1/x | x³ | y − x', 'усередині функції, модуля, дробу й степеня; решта літер — як були');
same(put('n(n+1)', { n: { op: 'x' } }), 'x(x + 1)', 'літеру — іншою літерою');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
