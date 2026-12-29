/* Множини розвʼязків для перевірки тренажера: чи знаходить їх там, де легко помилитись.

   Запуск:  node tools/trainersolve-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), ctx = { Math: Math }, fails = 0, passes = 0;
ctx.window = ctx; vm.createContext(ctx);
['share/engine/plot.js', 'assets/js/spans.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f }); });
var V = require('./trainer_solve.js')(ctx.Plot, ctx.Spans);
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function has(tex, want, env) { var c = V.parse(tex), got = c ? ctx.Spans.show(V.solve(c, 'x', env || {})) : 'не прочитано'; ok(got === want, tex + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
function def(tex, want) { var got = ctx.Spans.show(V.solve({ def: ctx.Plot.expr(ctx.Plot.plainTex(tex)) }, 'x', {})); ok(got === want, 'область ' + tex + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }

console.log('• Нерівності');
has('-2x\\ge 10', '(−∞; −5]'); has('x^2<x+6', '(−2; 3)'); has('x^2>4', '(−∞; −2) ∪ (2; +∞)'); has('(x-1)^2>0', '(−∞; 1) ∪ (1; +∞)'); has('(x-1)^2\\le 0', '{1}'); has('x^2+1<0', '∅'); has('x^2+1>0', '(−∞; +∞)');
has('\\frac{x+3}{x-5}\\ge 0', '(−∞; −3] ∪ (5; +∞)'); has('|x-1|\\le 2', '[−1; 3]'); has('-3<2x-1\\le 5', '(−1; 3]'); has('\\sqrt{x-1}(-5x^2+8x-5)\\ge 0', '{1}'); has('x\\ne 0, x\\ne -1', '(−∞; −1) ∪ (−1; 0) ∪ (0; +∞)'); has('ax>1', '(−∞; −0,5)', { a: -2 });
console.log('• Системи й сукупності');
has('\\begin{cases}7x>1,\\\\ 10x<13\\end{cases}', '(' + String((1 / 7).toFixed(10)).replace('.', ',') + '; 1,3)'); has('\\left[\\begin{array}{l}x<1,\\\\ x>3\\end{array}\\right.', '(−∞; 1) ∪ (3; +∞)');
has('\\begin{cases}x>2,\\\\ \\left[\\begin{array}{l}x=1,\\\\ x=3\\end{array}\\right.\\end{cases}', '{3}'); has('\\left[\\begin{array}{l}\\begin{cases}x\\ge 0,\\\\ x<1\\end{cases}\\\\ x\\ge 5\\end{array}\\right.', '[0; 1) ∪ [5; +∞)');
console.log('• Рівняння: де вираз не має змісту, там і кореня немає');
has('\\frac{x^2-25}{x-5}=10', '∅'); has('\\frac{x^2-25}{x-5}=x+5', '(−∞; 5) ∪ (5; +∞)'); has('x^2+2x+\\frac{3}{x-8}=\\frac{3}{x-8}+80', '{−10}'); has('\\frac{(x-1)^2}{x-1}=0', '∅'); has('\\sqrt{x}+\\sqrt{-x}=0', '{0}'); has('|x|+|x-6|=6', '[0; 6]'); has('x^2-5x+6=0', '{2} ∪ {3}'); has('x^3=0', '{0}'); has('(1+x+x^2)(1+x+x^2+x^3+x^4)=(1+x+x^2+x^3)^2', '{0}'); has('x^4(x^2-1)^2(3x+1)^3=0', '{−1} ∪ {−0,3333333333} ∪ {0} ∪ {1}');
console.log('• Область визначення');
def('\\frac{1}{4-\\frac{4}{x}}', '(−∞; 0) ∪ (0; 1) ∪ (1; +∞)'); def('\\sqrt{x+4}\\cdot\\frac{1}{x}', '[−4; 0) ∪ (0; +∞)'); def('\\frac{x}{|x|-3}', '(−∞; −3) ∪ (−3; 3) ∪ (3; +∞)'); def('x^2+1', '(−∞; +∞)'); def('\\frac{5}{\\sqrt{x}}', '(0; +∞)'); def('x^{-2}', '(−∞; 0) ∪ (0; +∞)');
ok(!V.parse('x+1') && !V.parse('\\begin{array}{l}x\\end{array}') && V.letters(V.parse('\\begin{cases}x>a,\\\\ y<1\\end{cases}')).join() === 'x,a,y', 'не умова — null; літери — всі');
console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
