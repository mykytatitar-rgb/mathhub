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
// 25.12: «додати ще секант, косекант, інверсивні тригонометричні функції а також sinh cosh»
val('sec x', 1, 1 / Math.cos(1)); val('y = cosec 2x', 1, 1 / Math.sin(2)); val('csc(x)', 2, 1 / Math.sin(2)); val('a = sec^2 x - tg^2 x', 1, 1); val('2sec x cos x', 1, 2);
val('sinh x', 1, Math.sinh(1)); val('cosh^2 x - sinh^2 x', 1, 1); val('tanh(x)', 1, Math.tanh(1)); val('arccos x', 0.5, Math.acos(0.5)); val('arcctg x', -1, 3 * Math.PI / 4);
err('x2', 'x^2'); err('', 'порожня'); err('x^', 'обірвалася'); err('qx', 'q'); err('|x', '|'); err('constructor', 'Невідоме');

/* 22.12 (скрин): «в мене функція це буква а, а не у» — задачі з параметром малюють у площині xOa. */
console.log('• Як функція зветься: ліва частина рівності');
function split(src, want) { var r = Plot.split(src); ok(r.n + ' | ' + r.ex === want, src + ' → ' + r.n + ' | ' + r.ex + (r.n + ' | ' + r.ex === want ? '' : '   (має бути ' + want + ')')); }
split('a = x^2 - x - 1', 'a | x^2 - x - 1'); split('а=х^2', 'a | х^2'); split('y=2x', 'y | 2x'); split('у = 2х', 'y | 2х');
split('f(x) = x^2', 'f(x) | x^2'); split('g ( х ) = 1/x', 'g(x) | 1/x'); split('S = 2x', 'S | 2x'); split('y1 = x', 'y₁ | x'); split('f_2(x)=x', 'f₂(x) | x');
split('α = x', 'α | x'); split('a=', 'a | '); split('x^2-1', ' | x^2-1'); split('x = 3', ' | x = 3'); split('sin x', ' | sin x'); split('', ' | ');
val('a = x^2 - x - 1', 3, 5); val('S(x) = 2x', 3, 6);
err('x = 3', '=');

console.log('• Формула з рукопису (LaTeX розпізнавача)');
function tex(src, x, want) { var ex = Plot.fromTex(src), r = ex && Plot.compile(ex); ok(r && r.f && near(r.f(x), want), src + ' → ' + ex + (r && r.err ? '   («' + r.err + '»)' : '')); }
tex('y = x^{2} - 3x + 1', 2, -1); tex('f(x)=\\frac{x+1}{x-1}', 3, 2); tex('y=\\sqrt{x+1}', 8, 3); tex('y=\\sqrt[3]{x}', 27, 3);
tex('y = 2\\sin\\left(x\\right)', 1, 2 * Math.sin(1)); tex('y=\\tg x', 1, Math.tan(1)); tex('y=\\sec x', 1, 1 / Math.cos(1)); tex('y=2\\cosh x', 1, 2 * Math.cosh(1)); tex('y=\\operatorname{cosec} x', 1, 1 / Math.sin(1)); tex('y = |x-1|', -1, 2); tex('y=\\left|x\\right|', -1, 1);
tex('y = \\log_{2} x', 8, 3); tex('y=\\frac{1}{2}x\\cdot x', 4, 8); tex('$y = e^{-x}$', 1, 1 / Math.E); tex('y=\\dfrac{\\sin x}{x}', 2, Math.sin(2) / 2);
tex('\\begin{aligned} y &= x^2 \\end{aligned}', 3, 9); tex('y=\\log_{5}{x}', 25, 2); tex('y=\\log_2(x+1)', 7, 3);
ok(Plot.fromTex('y=\\frac{1}{x}') === '1/x' && Plot.fromTex('y=2\\frac{3}{x}') === '2(3/x)' && Plot.fromTex('y=\\frac{x+1}{2}') === '(x+1)/2', 'дріб — без зайвих дужок');
ok(Plot.fromTex('AB = 5') === null, 'не функція від x — нічого');
ok(['x = 2', 'AB = x', 'y < x+2', 'y \\ge x^2'].every(function (t) { return Plot.fromTex(t) === null; }), 'рівняння чи нерівність — теж не функція');

/* 23.12, тренажер: відповідь «(x − 1)(x − 4)» чи «a^2 − b^2» треба не показати, а порахувати — щоб порівняти з правильною. */
console.log('• Вираз із будь-якими буквами');
function expr(src, env, want) { var r = Plot.expr(src), got = r.f ? r.f(env) : r.err; ok(r.f && near(got, want), src + ' → ' + want + (r.f && near(got, want) ? '' : '   (є ' + got + ')')); }
expr('a^2 - b^2', { a: 3, b: 2 }, 5); expr('2ab(a-b)', { a: 3, b: 2 }, 12); expr('(x-1)(x-4)', { x: 6 }, 10); expr('x⁴ + y¹⁰', { x: 2, y: 1 }, 17);
expr('x_1x_2^2', { x1: 2, x2: 3 }, 18); expr('x₁ + x₂', { x1: 2, x2: 3 }, 5); expr('x^{n+1}'.replace(/[{}]/g, function (c) { return c === '{' ? '(' : ')'; }), { x: 2, n: 3 }, 16);
expr('а + с', { a: 1, c: 2 }, 3); expr('|a - b|', { a: 1, b: 4 }, 3); expr('3/8', {}, 0.375); expr('-3,5', {}, -3.5); expr('2√3', {}, 2 * Math.sqrt(3)); expr('sin t', { t: 1 }, Math.sin(1));
ok(Plot.expr('b^2 + ax').vars.join() === 'a,b,x', 'з яких букв складено: ' + Plot.expr('b^2 + ax').vars.join());
ok(isNaN(Plot.expr('1/a').f({ a: 0 })) && isNaN(Plot.expr('a+b').f({ a: 1 })), 'не порахувати — не число');
ok(Plot.expr('a2').err.indexOf('a^2') >= 0 && Plot.expr('(a').err && Plot.expr('').err && Plot.expr('a = b').err, 'помилка — словами: ' + Plot.expr('a2').err);
ok(near(Plot.compile('x⁴').f(2), 16) && near(Plot.compile('2^(-x)').f(1), 0.5), 'і у графіку: x⁴');
function plain(t, env, want) { var p = Plot.plainTex(t), r = Plot.expr(p); ok(r.f && near(r.f(env), want), t + ' → ' + p + (r.f ? ' = ' + r.f(env) : '   («' + r.err + '»)')); }
plain('\\frac{2x-1}{8} - \\frac{x+2}{4}', { x: 3 }, -0.625); plain('0{,}6x - 3', { x: 5 }, 0); plain('-2\\frac{2}{5}c^{6}', { c: 1 }, -2.4); plain('x^2\\frac{1}{2}', { x: 2 }, 2);
plain('\\left(-\\frac{1}{2}cd^2\\right)^{2}', { c: 2, d: 1 }, 1); plain('3^{n+3} - 5\\cdot 3^{n+2}', { n: 1 }, -54); plain('\\left|x-1\\right|', { x: -4 }, 5); plain('2\\sqrt{3}\\,a', { a: 1 }, 2 * Math.sqrt(3));
tex('y = 1\\frac{1}{2}x', 4, 6);

/* 26.12, «Алгебра 8», § 4–7: у книжці й на клавіатурі пишуть коротше, ніж чекав читач. */
console.log('• Дріб без дужок, період, корінь і дужка поруч');
plain('\\frac14', {}, 0.25); plain('4\\frac14', {}, 4.25); plain('\\left(2\\frac14\\right)^{-2}', {}, 16 / 81); plain('\\frac1{2a-1}', { a: 3 }, 0.2); plain('\\frac{a+1}2', { a: 5 }, 3); plain('\\dfrac ab', { a: 3, b: 4 }, 0.75);
plain('\\frac\\pi2', {}, Math.PI / 2); plain('\\sqrt2', {}, Math.SQRT2); plain('5\\pm2\\sqrt6'.replace('\\pm', '+'), {}, 5 + 2 * Math.sqrt(6)); plain('\\sqrt[3]8', {}, 2); plain('\\frac{\\sqrt3}{\\sqrt[3]{27}}', {}, Math.sqrt(3) / 3); plain('\\sqrt a b', { a: 9, b: 2 }, 6);
plain('0{,}(3)', {}, 1 / 3); plain('3{,}(24)', {}, 3 + 24 / 99); plain('-1{,}2(7)', {}, -(1.2 + 7 / 90)); plain('2{,}(136)-2', {}, 136 / 999); expr('0,(3)', {}, 1 / 3); expr('3,1(6)', {}, 3 + 1 / 6); expr('0,(9)', {}, 1); expr('0.(3)x', { x: 6 }, 2);
val('√x(√x-1)', 9, 6); expr('√2(√2+1)', {}, 2 + Math.SQRT2); expr('√(a)(b+1)', { a: 4, b: 2 }, 6); expr('∛8(2+1)', {}, 6); expr('√2x', { x: 8 }, 4); expr('√a√b', { a: 4, b: 9 }, 6); val('sin x(x+1)', 0, 0);
expr('2(3)', {}, 6); expr('1,5(2)', {}, 1.5 + 2 / 90); expr('1,5(2x)', { x: 1 }, 3); show('3,(16)x+1', '3,(16)x + 1'); ok(Plot.expr('1,(2').err, 'незакритий період — словами: ' + Plot.expr('1,(2').err);

/* 23.12 (скрин задачі з параметром): «щоб можна було малювати графіки таких завдань, з урахуванням ОДЗ». */
console.log('• Логарифм за будь-якою основою');
val('log_2 x', 8, 3); val('log₂(x)', 8, 3); val('log_{3}(x)', 9, 2); val('log_(x)(8)', 2, 3); val('log_|x|(9)', -3, 2); val('log_x 8', 2, 3); val('log_2 x^2', 4, 4);
val('log_0,5(x)', 4, -2); val('log_2 8 + x', 1, 4); val('log_2^2 x', 8, 9); val('log_(x-1)(x+6)', 3, Math.log(9) / Math.log(2)); val('log_|x-1|(|x|+2)', 4, Math.log(6) / Math.log(3));
expr('log_a b', { a: 2, b: 8 }, 3); expr('log_|x|(x^2-2x-a)', { x: 3, a: -6 }, 2);
[['log_0(x)', 3], ['log_x(5)', 1], ['log_x(5)', -2], ['log_2(x)', -1]].forEach(function (c) { var r = Plot.expr(c[0]); ok(isNaN(r.f({ x: c[1] })), c[0] + ' при x = ' + c[1] + ' не існує' + (r.err ? '   («' + r.err + '»)' : '')); });
err('log_', 'основ'); err('log_(2', 'дужки'); err('log_2', 'аргумент');
plain('\\log_{|x|}(x^2-2x-a)', { x: 3, a: -6 }, 2); plain('\\log_2 x^2', { x: 4 }, 4); plain('\\log_{\\left|x\\right|}\\left(2|x-1|+a\\right)', { x: 3, a: 5 }, 2); plain('\\log_{\\frac{1}{2}} x', { x: 4 }, -2);

console.log('• Знак між назвою й формулою, знаки нерівності');
function split3(src, want) { var r = Plot.split(src), got = [r.n, r.op, r.ex].join(' | '); ok(got === want, src + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
split3('y > x^2', 'y | > | x^2'); split3('y<=2x+1', 'y | <= | 2x+1'); split3('a ≥ x²', 'a | >= | x²'); split3('f(x) < 3', 'f(x) | < | 3'); split3('y = 2x', 'y | = | 2x'); split3('y =< 2', 'y | <= | 2'); split3('y ⩾ x', 'y | >= | x');
split3('x^2 + y^2 <= 9', ' |  | x^2 + y^2 <= 9'); split3('x > 2', ' |  | x > 2'); split3('y = x + y^2', ' |  | y = x + y^2'); split3('1 < y < 3', ' |  | 1 < y < 3'); split3('y ≠ 2', ' |  | y ≠ 2'); split3('y != 2', ' |  | y != 2'); split3('y₁ = x + y₁^2', ' |  | y₁ = x + y₁^2'); split3('x^2', ' |  | x^2');
function parts(src, want) { var r = Plot.parts(src), got = r.map(function (p) { return p.op ? p.op + p.s : p.s; }).join(' '); ok(got === want, src + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
parts('x^2-3x-4 ⩽ 0', 'x^2-3x-4 <=0'); parts('1<x≤3', '1 <x <=3'); parts('x != 1', 'x !=1'); parts('x≠1', 'x !=1'); parts('x>=y=>2', 'x >=y >=2'); parts('x+1', 'x+1');

console.log('• Формула — назад у запис, як її пишуть від руки');
function show(src, want) {
  var e = Plot.expr(src), s = e.tree ? Plot.show(e.tree) : e.err, back = Plot.expr(s), env = { x: 0.7, a: 1.3, b: 2.1, y: 0.4, n: 3 };
  ok(s === want && back.f && near(back.f(env), e.f(env)) || (s === want && isNaN(e.f(env)) && isNaN(back.f(env))), src + ' → ' + s + (s === want ? back.err ? '   (назад не читається: ' + back.err + ')' : '' : '   (має бути ' + want + ')'));
}
show('x^2-2x-a', 'x² − 2x − a'); show('2|x-1|+a', '2|x − 1| + a'); show('log_|x|(x^2-2x-a)', 'log_{|x|}(x² − 2x − a)'); show('sqrt(7x-4a)', '√(7x − 4a)'); show('√x', '√x'); show('√12', '√12');
show('(x+1)/(x-2)', '(x + 1)/(x − 2)'); show('1/2x', '1/2x'); show('x/(2a)', 'x/(2a)'); show('2*(x/3)', '2(x/3)'); show('-x^2+3', '−x² + 3'); show('x-(a-1)', 'x − (a − 1)'); show('x-(-2)', 'x − (−2)'); show('x*(-2)', 'x·(−2)');
show('2*3', '2·3'); show('a*b*x', 'abx'); show('x*2', 'x·2'); show('0.5x', '0,5x'); show('2^x', '2^{x}'); show('2^(x+1)', '2^{x + 1}'); show('x^10', 'x¹⁰'); show('x^(-2)', 'x⁻²'); show('(x+1)^2', '(x + 1)²'); show('(-x)^2', '(−x)²'); show('x^(1/3)', 'x^{1/3}');
show('sin 2x', 'sin 2x'); show('sin(x+1)', 'sin(x + 1)'); show('sin^2 x', 'sin² x'); show('2sin x cos x', '2 sin x·cos x'); show('x sin x', 'x sin x'); show('sin(x)/x', 'sin x/x'); show('ln(x/2)', 'ln(x/2)'); show('log_2 x', 'log_{2} x'); show('lg x^2', 'lg x²'); show('(sin x)^3', 'sin³ x');
show('π x', 'πx'); show('e^x', 'e^{x}'); show('|x||a|', '|x|·|a|'); show('(x-1)(x+2)', '(x − 1)(x + 2)'); show('a(x+1)', 'a(x + 1)'); show('x^2 y', 'x²y'); show('(1/2)^x', '(1/2)^{x}'); show('2^3^2', '2^{3²}'); show('sqrt(x)^2', '(√x)²'); show('√(x)·√(a)', '√x·√a'); show('cbrt(x)', '∛x'); show('3+(x+2)', '3 + (x + 2)');
show('log2(x)', 'log_{2} x'); show('log_2^2 x', 'log_{2}² x'); show('exp(x)', 'e^{x}'); show('tg^2 x', 'tg² x'); show('sin(x)*a', 'sin x·a'); show('sin^2(x)*a', 'sin² x·a'); show('x*b', 'xb'); show('x^0.5', 'x^{0,5}'); show('√x*a', '√x·a'); show('2√x', '2√x'); show('sin(x)^x', '(sin x)^{x}'); show('|x|^2', '|x|²');
show('l*n*x', 'l·nx'); show('p*i*x', 'p·ix'); show('a-(b+x)', 'a − (b + x)'); show('a-b+x', 'a − b + x'); show('a/(b/x)', 'a/(b/x)'); show('a/b/x', '(a/b)/x'); show('-(a+b)', '−(a + b)'); show('-x/2', '−x/2'); show('(x^2)^3', '(x²)³'); show('(-2)^2', '(−2)²'); show('-2x', '−2x');
show('a*(b*x)', 'abx'); show('(x+1)*sin(x)', '(x + 1) sin x'); show('√(x^2)', '√(x²)'); show('√(2x)', '√(2x)'); show('e^(-x/2)', 'e^{−x/2}'); show('||x|-1|', '||x| − 1|'); show('x-(-a)', 'x − (−a)'); show('-(-x)', '−(−x)'); show('floor(x/2)', 'floor(x/2)');
show('a*sin(x)', 'a·sin x'); show('c*tg(x)', 'c·tg x'); show('a sin x', 'a·sin x'); show('2a cos x', '2a·cos x'); show('asin x', 'asin x'); show('2 sec x', '2 sec x'); show('a cosh x', 'a·cosh x'); show('arc sin x', 'arcsin x');       // 24.12: «a sin x» читалось арксинусом
show('-√3*x+1', '−√3·x + 1'); show('√3*x+3', '√3·x + 3'); show('-sin(x)*a', '−sin x·a'); show('a*(-√3)*x', 'a·(−√3)·x');       // мінус перед коренем множника під корінь не затягує
ok(Plot.show(Plot.expr('x_1+x_2^2').tree) === 'x₁ + x₂²', 'номер літери — унизу: ' + Plot.show(Plot.expr('x_1+x_2^2').tree));

console.log('• Корені: досить точні, щоб упізнати √2 чи 1/3');
function root(src, want) { var r = Plot.roots(Plot.compile(src).f, -5, 5).map(function (p) { return p.x; }); ok(r.length === want.length && r.every(function (x, i) { return Math.abs(x - want[i]) < 1e-11; }), src + ' → ' + r.join('; ')); }
root('x^2-2', [-Math.SQRT2, Math.SQRT2]); root('3x-1', [1 / 3]); root('x^2-4', [-2, 2]);
/* 29.12: пряма торкалась кривої в (√2; 4), а позначки не було: знак у дотику не міняється. */
function touch(src, want, a, b) { var r = Plot.roots(Plot.compile(src).f, a == null ? -5 : a, b == null ? 5 : b).map(function (p) { return p.x; }); ok(r.length === want.length && r.every(function (x, i) { return Math.abs(x - want[i]) < 1e-6; }), 'дотик: ' + src + ' → ' + r.join('; ')); }
touch('(x-√2)^2', [Math.SQRT2]); touch('-(x-√2)^2', [Math.SQRT2]); touch('x^2-2x+1', [1], -5.1, 5.1); touch('x|x|+2-2√2*x', [-Math.SQRT2 - 2, Math.SQRT2]); touch('|x-√3|', [Math.sqrt(3)]); touch('(x-√2)^2(x-3)', [Math.SQRT2, 3]); touch('sin(x)^2', [-Math.PI, 0, Math.PI]);
touch('(x-√2)^2+0,001', []); touch('x^2+1', []); touch('1/x^2', [0]); touch('e^x', []); touch('5', []);
var two = Plot.solveIneq(Plot.compile('(x-√2)^2').f, '>', -5, 5); ok(two.spans.length === 2 && two.marks.length === 1 && two.marks[0].o === 1, '(x − √2)² > 0 — усі, крім √2');

console.log('• Вікно: графік видно, осі в кадрі, клітинки квадратні');
function win(list) { return Plot.autoWindow(list.map(function (s) { return Plot.compile(s).f; }), list.join(' ')); }
function shown(list) { var w = win(list), f = Plot.compile(list[0]).f, n = 0; for (var i = 0; i <= 100; i++) { var y = f(w.xa + (w.xb - w.xa) * i / 100); if (y >= w.ya && y <= w.yb) n++; } return n; }
var p = win(['x^2']); ok(p.ya === -1 && p.xb - p.xa === 10 && p.yb - p.ya === 8, 'парабола: вершина внизу кадру, 10 × 8 одиниць (є ' + JSON.stringify(p) + ')');
ok(win(['-x^2']).yb === 1, 'вітками вниз — вершина вгорі');
ok(win(['x^2-4']).ya === -5 && win(['4-x^2']).yb === 5, 'вершина x² − 4 — у кадрі, а не на самому краю (y від ' + win(['x^2-4']).ya + ')');
ok(win(['0,8x']).ya === -4 && win(['-4']).ya === -5, 'пряма лишається посередині, а стала −4 — не на краю');
/* Вершини — те, заради чого графік і дивляться. Вісь x на краю — теж погано: чисел під нею не видно. */
['x^2-4', '10-x^2', '12-x^2', '20-x^2', 'x^2-6x+5', '-x^2+4x+5', '7-x^2/2', '|x|-7', 'x^3-9x', 'x^4-8x^2', 'x^4-6x^2+9', 'x^3-3x^2+6', '4sin x', '5sin x', '7cos x', 'x^2+20'].forEach(function (s) {
  var w = win([s]), f = Plot.compile(s).f, edge = (w.yb - w.ya) / 40, lost = [], h = 0.01;
  for (var x = w.xa + h; x < w.xb - h; x += h) { var y = f(x); if ((y - f(x - h)) * (f(x + h) - y) <= 0 && (y < w.ya + edge || y > w.yb - edge)) lost.push(Math.round(y * 100) / 100); }
  ok(!lost.length && w.ya < -edge && w.yb > edge && shown([s]) >= 40, s + ' — вершини й вісь у кадрі: x від ' + w.xa + ' до ' + w.xb + ', y від ' + w.ya + ' до ' + w.yb + ', ' + shown([s]) + '% кривої' + (lost.length ? '   за кадром ' + lost[0] : ''));
});
['20-x^2', 'x^4-8x^2', '10-x^2', 'x^3-9x'].forEach(function (s) { var w = win([s]); ok(!w.square || w.yb - w.ya <= 1.5 * (w.xb - w.xa), s + ' — рамка не вузька й висока: ' + (w.xb - w.xa) + ' × ' + (w.yb - w.ya)); });
ok(win(['7cos x']).xb === 10.5, 'кадр ширшає лише доти, доки треба');
ok(win(['100x']).yb === 450 && win(['x^3-9x']).yb === 15, 'пряма 100x — майже вся, а в x³ − 9x великим планом вершини, а не вітки');
['1/(x-0,33)^2', 'tg x', '1/x'].forEach(function (s) { var w = win([s]); ok(w.yb - w.ya === 8, s + ' — край розриву не вершина: кадр звичайний (y від ' + w.ya + ' до ' + w.yb + ')'); });
ok(win(['sin x']).xb === 7, 'синус — ширше: видно цілий період');
var s0 = win(['x']); ok(s0.ya === -4 && s0.yb === 4, 'пряма — початок координат посередині');
['x^2+20', '100x', '(x-30)^2', '2^x', '1/x', 'x^3-3x', 'ln x'].forEach(function (s) { var w = win([s]); ok(shown([s]) >= 15 && w.ya < 0 && w.yb > 0, s + ' — у кадрі (' + shown([s]) + '% кривої, y від ' + w.ya + ' до ' + w.yb + ')'); });
ok(win([]).xb === 5, 'без формул — звичайні осі');
var hyp = win(['(x^2+1)/(x-1)']);
ok(hyp.ya < -3 && hyp.yb > 6 && Math.abs((hyp.xb - hyp.xa) / (hyp.yb - hyp.ya) - 10 / 8) < 1e-9, 'дві гілки далеко одна від одної — видно обидві, клітинки квадратні (y від ' + hyp.ya + ' до ' + hyp.yb + ')');
ok(win(['x^3-3x']).xb === 5 && win(['tg x']).xb === 7, 'а де й так добре — вікно звичайне');

/* 22.12: «асимптоти теж треба, усі 3 види». Рядок очікування: вертикальні через
   кому; далі прямі «k b де» — на якій нескінченності графік до неї наближається. */
console.log('• Асимптоти: вертикальні, горизонтальні, похилі');
function n(v) { return String(Math.round(v * 1000) / 1000).replace('-0', '0').replace(/^0(\d)/, '-0$1'); }
function asy(src, want, xa, xb) {
  var A = Plot.asymptotes(Plot.compile(src).f, xa == null ? -5 : xa, xb == null ? 5 : xb);
  var got = A.x.map(function (v) { return Math.round(v * 1000) / 1000 + 0; }).join(',') + ' | ' +
    A.lines.map(function (l) { return (Math.round(l.k * 1000) / 1000 + 0) + ' ' + (Math.round(l.b * 1000) / 1000 + 0) + ' ' + l.at; }).join(', ');
  ok(got === want, src + ' → ' + (got === ' | ' ? 'немає' : got) + (got === want ? '' : '   (має бути ' + want + ')'));
}
asy('1/x', '0 | 0 0 ±'); asy('(x+1)/(x-2)', '2 | 0 1 ±'); asy('1/(x^2-4)', '-2,2 | 0 0 ±');
asy('x + 1/x', '0 | 1 0 ±'); asy('(x^2+1)/(x-1)', '1 | 1 1 ±'); asy('(2x^2-3x)/(x+1)', '-1 | 2 -5 ±'); asy('x^3/(x^2-1)', '-1,1 | 1 0 ±');
asy('1/x^2', '0 | 0 0 ±'); asy('1/(x-0.30017)^2', '0.3 | 0 0 ±'); asy('-3/(x+1.7)^4+2', '-1.7 | 0 2 ±');
asy('ln x', '0 | '); asy('ln(x-1)', '1 | '); asy('log2(3-x)', '3 | '); asy('1/ln x', '1 | ');
asy('tg x', '-4.712,-1.571,1.571,4.712 | ', -7, 7); asy('ctg x', '-6.283,-3.142,0,3.142,6.283 | ', -7, 7); asy('1/cos x', '-1.571,1.571 | ', -3, 3);
asy('e^x', ' | 0 0 -'); asy('2^x-3', ' | 0 -3 -'); asy('e^(-x)', ' | 0 0 +'); asy('e^x/(e^x+1)', ' | 0 0 -, 0 1 +'); asy('ln(e^x+1)', ' | 0 0 -, 1 0 +');
asy('arctg x', ' | 0 -1.571 -, 0 1.571 +'); asy('x arctg x', ' | -1.571 -1 -, 1.571 -1 +'); asy('sqrt(x^2+1)', ' | -1 0 -, 1 0 +'); asy('sqrt(x^2+x)-x', ' | -2 -0.5 -, 0 0.5 +');
asy('sin(x)/x', ' | 0 0 ±'); asy('10sin(x)/x + 2', ' | 0 2 ±'); asy('1/(x^2+1)', ' | 0 0 ±'); asy('1/sqrt(x)', '0 | 0 0 +'); asy('100/x', '0 | 0 0 ±');
asy('x*e^(1/x)', '0 | 1 1 ±'); asy('e^(1/x)', '0 | 0 1 ±'); asy('1/(3x-1)', '0.333 | 0 0 ±');
console.log('• Асимптот немає — і вигаданих теж');
['x^2', 'x^3-3x', 'sin x', '2x+1', '3', '|x|', 'sqrt(x)', '(x^2-1)/(x-1)', 'x+sin x', 'floor(x)', 'x^2 sin x', 'cbrt(x)', 'x ln x', '|x-2|+|x+1|', 'sin(1/x)+x^2'].forEach(function (s) { asy(s, ' | '); });
var third = Plot.asymptotes(Plot.compile('x/(3x-1)').f, -5, 5);
ok(Math.abs(third.x[0] - 1 / 3) < 1e-12 && Math.abs(third.lines[0].b - 1 / 3) < 1e-9, 'точність — досить, щоб підписати 1/3, а не 0,33');
var pi = Plot.asymptotes(Plot.compile('arctg x').f, -5, 5).lines[1].b, tg = Plot.asymptotes(Plot.compile('tg x').f, 0, 3).x[0];
ok(Math.abs(pi - Math.PI / 2) < 1e-10 && Math.abs(tg - Math.PI / 2) < 1e-10, 'і π/2');
var t0 = Date.now(); for (var w0 = 0; w0 < 20; w0++) Plot.asymptotes(Plot.compile('tg x + 1/(x-1)').f, -7 - w0, 7);
ok((Date.now() - t0) / 20 < 60, 'швидко: ' + Math.round((Date.now() - t0) / 20) + ' мс на функцію');

console.log('• Основа одразу після log і градуси');
val('log5(x)', 25, 2); val('log0,5(x)', 8, -3); val('log7 x', 49, 2); val('log(5x)', 20, 2); val('log 5x', 20, 2); val('log5x', 20, 2); val('log2(x)', 8, 3); val('log 5 (x)', 20, 2);
val('sin 30°', 0, 0.5); val('x·cos(60°)', 4, 2); val('tg 45º', 0, 1); val('sin(x + 90°)', 0, 1);
show('log5(x)', 'log_{5} x'); show('sin 30°', 'sin 30°'); show('sin(22,5°)', 'sin 22,5°'); show('2sin 30°*3', '2 sin 30°·3');

console.log('• Сума прямокутників');
function rs(k) { return Plot.riemann(Plot.compile('x^2').f, 0, 2, 4, k); }
ok(near(rs('l').sum, 1.75) && near(rs('r').sum, 3.75) && near(rs('m').sum, 2.625), 'x² від 0 до 2, чотири: ліві 1,75, праві 3,75, середні 2,625');
ok(rs('l').rects.length === 4 && near(rs('l').rects[1].h, 0.25) && near(rs('l').rects[1].a, 0.5), 'висота — у лівому кінці');
ok(isNaN(Plot.riemann(Plot.compile('ln x').f, -2, 1, 4, 'l').sum), 'де функції немає — числа немає');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
