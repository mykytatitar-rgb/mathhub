/* Графіки: як читаються формули — набрані, з рукопису — і яке вікно їм дібрати.

   Запуск:  node tools/plot-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/plot.js'), 'utf8'), ctx);
var Plot = ctx.Plot, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function near(a, b) { return Math.abs(a - b) < 1e-6; }
function val(src, x, want) {
  var r = Plot.compile(src), got = r.f ? r.f(x) : r.err;
  ok(r.f ? near(got, want) : false, src + ' при x = ' + x + ' → ' + want + (r.f && near(got, want) ? '' : '   (є ' + got + ')'));
}
function err(src, part) { var r = Plot.compile(src); ok(r.err && r.err.indexOf(part) >= 0, src + ' — «' + part + '»' + (r.err ? '   (є «' + r.err + '»)' : '   (прочиталось)')); }

console.log('• Формули, як їх пишуть на уроці');
val('y = x^2', 3, 9); val('f(x)=x²-1', 3, 8); val('у = 2х', 4, 8); val('x³', 2, 8);
val('√x', 9, 3); val('2√(x+1)', 8, 6); val('sin x', 1, Math.sin(1)); val('sin 2x', 1, Math.sin(2));
val('sin 2x + 1', 1, Math.sin(2) + 1); val('2sin x cos x', 1, 2 * Math.sin(1) * Math.cos(1));
val('sin^2 x', 1, Math.pow(Math.sin(1), 2)); val('sin²x + cos²x', 1, 1); val('sin x^2', 2, Math.sin(4)); val('sin^2(2x)+1', 1, Math.pow(Math.sin(2), 2) + 1);
val('tg x', 1, Math.tan(1)); val('ctg(x)', 1, 1 / Math.tan(1)); val('arctg x', 1, Math.atan(1)); val('arcsin(x)', 0.5, Math.asin(0.5));
val('|x|', -3, 3); val('|x-2|+1', 0, 3); val('2|x|', -3, 6); val('xsin(x)', 2, 2 * Math.sin(2)); val('ln x', 2, Math.log(2));
val('log2(x)', 8, 3); val('log10(x)', 100, 2); val('sin x / x', 2, Math.sin(2) / 2); val('e^x', 1, Math.E); val('-x^2', 3, -9);
val('2^3^2', 0, 512); val('1,5x', 2, 3);
err('x2', 'x^2'); err('', 'порожня'); err('x^', 'обірвалася'); err('qx', 'q'); err('|x', '|'); err('constructor', 'Невідоме');

console.log('• Формула з рукопису (LaTeX розпізнавача)');
function tex(src, x, want) { var ex = Plot.fromTex(src), r = ex && Plot.compile(ex); ok(r && r.f && near(r.f(x), want), src + ' → ' + ex + (r && r.err ? '   («' + r.err + '»)' : '')); }
tex('y = x^{2} - 3x + 1', 2, -1); tex('f(x)=\\frac{x+1}{x-1}', 3, 2); tex('y=\\sqrt{x+1}', 8, 3); tex('y=\\sqrt[3]{x}', 27, 3);
tex('y = 2\\sin\\left(x\\right)', 1, 2 * Math.sin(1)); tex('y=\\tg x', 1, Math.tan(1)); tex('y = |x-1|', -1, 2); tex('y=\\left|x\\right|', -1, 1);
tex('y = \\log_{2} x', 8, 3); tex('y=\\frac{1}{2}x\\cdot x', 4, 8); tex('$y = e^{-x}$', 1, 1 / Math.E); tex('y=\\dfrac{\\sin x}{x}', 2, Math.sin(2) / 2);
tex('\\begin{aligned} y &= x^2 \\end{aligned}', 3, 9); tex('y=\\log_{5}{x}', 25, 2); tex('y=\\log_2(x+1)', 7, 3);
ok(Plot.fromTex('y=\\frac{1}{x}') === '1/x' && Plot.fromTex('y=2\\frac{3}{x}') === '2(3/x)' && Plot.fromTex('y=\\frac{x+1}{2}') === '(x+1)/2', 'дріб — без зайвих дужок');
ok(Plot.fromTex('AB = 5') === null, 'не функція від x — нічого');
var many = Plot.functionsIn([{ kind: 'text', tex: 'Побудуйте $y=x^2$ і $y=2x+3$' }, { kind: 'math', tex: '\\begin{aligned} y&=x \\\\ y&=\\sin x\\end{aligned}' }, { kind: 'figure', tex: 'y=x' }]);
ok(many.length === 4 && near(Plot.compile(many[1]).f(1), 5), 'кілька формул у тексті й рядками — усі (' + many.join('; ') + ')');

console.log('• Вікно: графік видно, осі в кадрі, клітинки квадратні');
function win(list) { return Plot.autoWindow(list.map(function (s) { return Plot.compile(s).f; }), list.join(' ')); }
function shown(list) { var w = win(list), f = Plot.compile(list[0]).f, n = 0; for (var i = 0; i <= 100; i++) { var y = f(w.xa + (w.xb - w.xa) * i / 100); if (y >= w.ya && y <= w.yb) n++; } return n; }
var p = win(['x^2']); ok(p.ya === -1 && p.xb - p.xa === 10 && p.yb - p.ya === 8, 'парабола: вершина внизу кадру, 10 × 8 одиниць (є ' + JSON.stringify(p) + ')');
ok(win(['-x^2']).yb === 1, 'вітками вниз — вершина вгорі');
ok(win(['sin x']).xb === 7, 'синус — ширше: видно цілий період');
var s0 = win(['x']); ok(s0.ya === -4 && s0.yb === 4, 'пряма — початок координат посередині');
['x^2+20', '100x', '(x-30)^2', '2^x', '1/x', 'x^3-3x', 'ln x'].forEach(function (s) { var w = win([s]); ok(shown([s]) >= 15 && w.ya < 0 && w.yb > 0, s + ' — у кадрі (' + shown([s]) + '% кривої, y від ' + w.ya + ' до ' + w.yb + ')'); });
ok(win([]).xb === 5, 'без формул — звичайні осі');

console.log('• Сума прямокутників');
function rs(k) { return Plot.riemann(Plot.compile('x^2').f, 0, 2, 4, k); }
ok(near(rs('l').sum, 1.75) && near(rs('r').sum, 3.75) && near(rs('m').sum, 2.625), 'x² від 0 до 2, чотири: ліві 1,75, праві 3,75, середні 2,625');
ok(rs('l').rects.length === 4 && near(rs('l').rects[1].h, 0.25) && near(rs('l').rects[1].a, 0.5), 'висота — у лівому кінці');
ok(isNaN(Plot.riemann(Plot.compile('ln x').f, -2, 1, 4, 'l').sum), 'де функції немає — числа немає');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
