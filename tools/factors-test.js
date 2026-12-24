/* Розклад на множники для методу інтервалів (share/engine/factors.js).

   Запуск:  node tools/factors-test.js

   Правильні розклади — пораховані руками. А ще кожен перевіряємо підстановкою: добуток множників у багатьох точках
   мусить дорівнювати самому виразові. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
['plot', 'relation', 'factors'].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); });
var Plot = ctx.Plot, Factors = ctx.Factors, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }

var XS = [-7.3, -3.9, -2.2, -1.4, -0.6, 0.17, 0.83, 1.37, 2.45, 3.3, 4.7, 11.9];
/** Чи добуток множників — те саме число, що й вираз, у кожній точці, де він є. */
function equal(tree, S) {
  var f = Plot.code(tree), parts = S.parts.map(function (e) { return { f: Plot.code(e.n), pow: e.pow }; });
  return XS.every(function (x) {
    var v = f({ x: x }), w = parts.reduce(function (p, e) { return p * Math.pow(e.f({ x: x }), e.pow); }, S.k);
    return !isFinite(v) || Math.abs(v - w) <= 1e-9 * (1 + Math.abs(v));
  });
}
/** want — множники, а перед ними число через « · », коли воно не одиниця. */
function split(src, want) {
  var e = Plot.expr(src);
  if (e.err) return ok(false, src + ' не читається: ' + e.err);
  var S = Factors.split(e.tree), k = String(Math.round(S.k * 1e6) / 1e6).replace('-', '−').replace('.', ',');
  var s = S.parts.length ? Plot.show(Factors.tree(S.parts)) : '';
  if (k !== '1' && S.parts.length === 1 && S.parts[0].pow === 1 && /^[+-]$/.test(S.parts[0].n.op)) s = '(' + s + ')';
  same([k === '1' && s ? '' : k, s].filter(Boolean).join(' · ') + (equal(e.tree, S) ? '' : '  — НЕ дорівнює виразові'), want, src);
}

console.log('• Многочлени');
split('x^2-5x+6', '(x − 2)(x − 3)'); split('x^2-1', '(x + 1)(x − 1)'); split('x^2+x', 'x(x + 1)'); split('2x^2-5x+2', '(2x − 1)(x − 2)'); split('-x^2+5x-6', '−1 · (x − 2)(x − 3)');
split('x^3-3x+2', '(x + 2)(x − 1)²'); split('x^4-5x^2+4', '(x + 2)(x + 1)(x − 1)(x − 2)'); split('x^4-1', '(x + 1)(x − 1)(x² + 1)'); split('x^3-6x^2+12x-8', '(x − 2)³'); split('x^5-2x^3+x', 'x(x + 1)²(x − 1)²');
split('3x^2-12', '3 · (x + 2)(x − 2)'); split('4x^2-4x+1', '(2x − 1)²'); split('6x^2+x-2', '(3x + 2)(2x − 1)'); split('x^3', 'x³'); split('x^3-x^2', 'x²(x − 1)'); split('12x^3-4x^2-3x+1', '(2x + 1)(3x − 1)(2x − 1)');
split('1000000x^2-1', '(1000x + 1)(1000x − 1)'); split('x^2-10001x+10000', '(x − 1)(x − 10000)'); split('(x-1)^2-4', '(x + 1)(x − 3)'); split('x(x+1)-6', '(x + 3)(x − 2)'); split('x^2-x-x^2+3', '−1 · (x − 3)');

console.log('• Далі не розкладається — лишається, як написано');
['x^2-2', 'x^2+1', 'x^2-2x-1', 'x^3-x-1', 'x-3', '3-x', '2x-4', '2x^2+2', 'x^2+x+1', 'x^4+x^2+1', '5-x^2'].forEach(function (s) { split(s, Plot.show(Plot.expr(s).tree)); });

console.log('• Від x²: теж множники');
split('x^4-5x^2+6', '(x² − 2)(x² − 3)'); split('x^4+5x^2+6', '(x² + 2)(x² + 3)'); split('x^4+2x^2+1', '(x² + 1)²'); split('x^6-6x^4+11x^2-6', '(x + 1)(x − 1)(x² − 2)(x² − 3)'); split('x^4-x^2-2', '(x² + 1)(x² − 2)');
split('2x^4-7x^2+3', '(2x² − 1)(x² − 3)'); split('(x^2+x+1)^2', '(x² + x + 1)²'); split('x^4+2x^3+3x^2+2x+1', '(x² + x + 1)²');

console.log('• Дроби: спільний знаменник, скорочення');
split('(x-1)(x+2)^2/(x-3)', '(x − 1)(x + 2)²/(x − 3)'); split('(x^2-5x+6)/(x^2-1)', '(x − 2)(x − 3)/((x + 1)(x − 1))'); split('1/x-2', '−1 · (2x − 1)/x'); split('(x^2-1)/(x-1)', 'x + 1');
split('1/(x-1)-1/(x-1)^2', '(x − 2)/(x − 1)²'); split('1/(x-1)+2/(x+3)-1', '−1 · (x² − x − 4)/((x + 3)(x − 1))'); split('x/(x^2+1)-x', '−1 · x³/(x² + 1)'); split('(x^2+x+1)/(x-1)+(x^2+x+1)', 'x(x² + x + 1)/(x − 1)');
split('(x-3)/(x-3)', '1'); split('(x-2)/(x+1)-(x+3)/(x-4)', '−1 · (10x − 5)/((x + 1)(x − 4))'); split('1/x+1/(x+1)-1/(x+2)', '(x² + 4x + 2)/(x(x + 2)(x + 1))'); split('x-4/x', '(x + 2)(x − 2)/x'); split('1/(x^2-5x+6)', '1/((x − 2)(x − 3))');
split('(x-1)(x+2)/(x-1)^2', '(x + 2)/(x − 1)'); split('(x^2-4)^2/(x+2)', '(x + 2)(x − 2)²'); split('(x^2-5x+6)^(-1)', '1/((x − 2)(x − 3))'); split('1/(1/x)', 'x'); split('(x/2-1)(x+1)', '(x/2 − 1)(x + 1)');

console.log('• Числа — окремо, їхній знак перевертає нерівність');
split('-(x-1)(x-2)', '−1 · (x − 1)(x − 2)'); split('(x-1)·(-2)', '−2 · (x − 1)'); split('-2(x-1)^2/(-4)', '0,5 · (x − 1)²'); split('(-x)^2', 'x²'); split('(-x)^3', '−1 · x³'); split('(-(x-1))^3·2', '−2 · (x − 1)³');
split('5', '5'); split('x-x', '0'); split('0·(x-1)', '0'); split('x-x+2', '2'); split('0.5x^2-2', '0,5 · (x + 2)(x − 2)'); split('x^2/3-x', '0,333333 · x(x − 3)'); split('x^2-0.3x+0.02', '0,02 · (10x − 1)(5x − 1)');

console.log('• Корені, логарифми, модулі — цілими множниками');
split('√(x-1)·(x-3)', '√(x − 1)(x − 3)'); split('(x^2-9)·√(x+1)', '(x + 3)(x − 3)√(x + 1)'); split('2^x-8', '2^{x} − 8'); split('x·ln x-ln x', 'x ln x − ln x'); split('(x-1)·|x+2|/ln x', '(x − 1)|x + 2|/ln x');
split('√2·x-2', '√2·x − 2'); split('√2·x^2-x', '√2·x² − x'); split('√4·x^2-8', '2 · (x + 2)(x − 2)'); split('π·x^2-x', 'πx² − x'); split('x^x·(x^2-1)', 'x^{x}(x + 1)(x − 1)'); split('√x·√x·(x-1)', '(√x)²(x − 1)'); split('(x^2-4)·(x-2)^(1/2)', '(x + 2)(x − 2)(x − 2)^{1/2}');

console.log('• Однакові множники — степенем');
split('(x-2)(x-2)', '(x − 2)²'); split('(x^2-1)(x-1)', '(x + 1)(x − 1)²'); split('x·x^2', 'x³'); split('(x-1)(x-3)(x-1)', '(x − 1)²(x − 3)'); split('(x-1)^20·(x+1)', '(x − 1)^{20}(x + 1)'.replace('^{20}', '²⁰'));

console.log('• Завеликі числа — чесно лишаємо, як є');
split('(x-1000000)(x-3)^2-1', '(x − 1000000)(x − 3)² − 1'); split('(x+123456789)^3-x', '(x + 123456789)³ − x'); split('x^2-0.00001x', 'x² − 0,00001x');

console.log('• Усе ліворуч — звичним записом');
function simple(src, want) { var t = Factors.simple(Plot.expr(src).tree); same(t ? Plot.show(t) : '—', want, src); }
simple('x^2-(5x-6)', 'x² − 5x + 6'); simple('5x-(x^2+6)', '−x² + 5x − 6'); simple('2x^2-4x', '2x² − 4x'); simple('x^2/2-x', '(x² − 2x)/2'); simple('(x-1)^2-4', 'x² − 2x − 3'); simple('1/x-2', '—'); simple('√x-1', '—'); simple('x^3-x', 'x³ − x'); simple('x-x', '0');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
if (fails) process.exit(1);
