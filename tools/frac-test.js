/* Дріб — завжди з горизонтальною рискою (share/engine/frac.js).

   Запуск:  node tools/frac-test.js

   22.12.26: «символ дробу усюди має бути горизонтальним! усюди!!!!»
   Зразки — справжні: з обох банків задач, карти математики, формул графіків і написів на дошці.
   Запис очікуваного: [чисельник|знаменник], (…) з дробом усередині — ⟮…⟯ (дужки на всю його висоту). */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..');

var ctx = { console: console };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/frac.js', 'share/engine/plot.js', 'assets/js/mathfmt.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
});
var Frac = ctx.Frac, Plot = ctx.Plot, MathFmt = ctx.MathFmt;

var fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } }
function same(a, b, msg) { ok(a === b, msg + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')')); }
function scenario(name, fn) { console.log('\n• ' + name); try { fn(); } catch (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); } }

/** TeX → короткий запис: \frac{a}{b} → [a|b]. */
function shortTex(s) {
  for (var was = ''; was !== s;) { was = s; s = s.replace(/\\frac\{((?:[^{}]|\{[^{}]*\}|\{(?:[^{}]|\{[^{}]*\})*\})*)\}\{((?:[^{}]|\{[^{}]*\}|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/, '[$1|$2]'); }
  return s;
}

/** Сторінка → короткий запис. */
function shortHtml(h) {
  for (var was = ''; was !== h;) {
    was = h;
    h = h.replace(/<span class="mf-frac"><span class="mf-num">((?:(?!<\/?span).)*)<\/span><span class="mf-den">((?:(?!<\/?span).)*)<\/span><\/span>/, '[$1|$2]')
      .replace(/<span class="mf-root">(?:<span class="mf-idx">(\d)<\/span>)?<span class="mf-sign">√<\/span><span class="mf-under">((?:(?!<\/?span).)*)<\/span><\/span>/, '$1√{$2}')
      .replace(/<span class="mf-par"><span class="mf-br mf-br--\w+">(.)<\/span><span class="mf-in">((?:(?!<\/?span).)*)<\/span><span class="mf-br mf-br--\w+">(.)<\/span><\/span>/, '⟮$1$2$3⟯')
      .replace(/<span class="mf-par"><span class="mf-br mf-br--\w+">(.)<\/span><span class="mf-in">((?:(?!<\/?span).)*)<\/span><span class="mf-br mf-br--\w+">(.)<\/span><span class="mf-scr"><span>((?:(?!<\/?span).)*)<\/span><\/span><\/span>/, '⟮$1$2$3⟯^$4');
  }
  return h.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
function tex(list) { list.forEach(function (r) { same(shortTex(Frac.tex(r[0])), r[1] === undefined ? r[0] : r[1], r[0]); }); }
function text(list, o) { list.forEach(function (r) { same(shortHtml(Frac.html(r[0], o)), r[1] === undefined ? r[0] : r[1], r[0]); }); }

scenario('Формула: де чисельник, де знаменник', function () {
  tex([
    ['1/2', '[1|2]'], ['S = 1/2 ab', 'S = [1|2] ab'], ['1/2ah', '[1|2]ah'], ['2 1/3', '2 [1|3]'],
    ['a^2/b^2', '[a^2|b^2]'], ['b/2a', '[b|2a]'], ['-b/2a', '-[b|2a]'], ['x/-2', '[x|-2]'],
    ['(a+b)/2', '[a+b|2]'], ['(x+4) / 2=(y+9) /(z-3)', '[x+4|2]=[y+9|z-3]'], ['(a+b)c/2', '[(a+b)c|2]'],
    ['(x+1)^2/4', '[(x+1)^2|4]'], ['f(x)/g(x)', '[f(x)|g(x)]'], ['P(1) / P(-1)', '[P(1)|P(-1)]'],
    ['1/n(n+1)', '[1|n(n+1)]'], ['1/(x+1)(x+2)', '[1|(x+1)(x+2)]'], ['1/\\ln(x)(x+1)', '[1|\\ln(x)(x+1)]'], ['(a\\,b)/2', '[a\\,b|2]'], ['||x|-1|/2', '[||x|-1||2]'], ['(n-2) 180 / n', '(n-2) [180|n]'],
    ['4!/2!', '[4!|2!]'], ['a^{\\prime} / a', '[a^{\\prime}|a]'], ['\\angle C/2', '[\\angle C|2]'],
    ['\\pi/3', '[\\pi|3]'], ['T/2\\pi', '[T|2\\pi]'], ['i \\sqrt{3} / 2', '[i \\sqrt{3}|2]'], ['\\sqrt{3}/2 a', '[\\sqrt{3}|2] a'],
    ['-b \\pm \\sqrt{D}/2a', '-b \\pm [\\sqrt{D}|2a]'], ['0{,}5/x', '[0{,}5|x]'], ['h/\\sqrt[3]{2}', '[h|\\sqrt[3]{2}]'],
    ['\\left(2^{2003}-2\\right) / 3', '[2^{2003}-2|3]'], ['[A B D] /[C D E]', '[[A B D]|[C D E]]'], ['|a-z| /|b-z|', '[|a-z||b-z|]'.replace('||', '|||')]
  ]);
});

scenario('Формула з банку: літери через пропуск, показники, дужки', function () {
  tex([
    ['B G / G F', '[B G|G F]'], ['A F / F B=(A E / E C)^{2}', '[A F|F B]=([A E|E C])^{2}'], ['5 C D / 7', '[5 C D|7]'],
    ['F_{1}F_{2}/V_{1}V_{2}', '[F_{1}F_{2}|V_{1}V_{2}]'], ['1 / 2^{n}', '[1|2^{n}]'], ['16^{1 / x}', '16^{[1|x]}'],
    ['e^{-x^2/2}', 'e^{-[x^2|2]}'], ['\\sqrt{x/2}+1', '\\sqrt{[x|2]}+1'], ['\\frac{1/2}{3}', '[[1|2]|3]'],
    ['\\left\\lfloor n / 7\\right\\rfloor', '\\left\\lfloor [n|7]\\right\\rfloor'], ['1 /\\lfloor 20 / n\\rfloor', '[1|\\lfloor [20|n]\\rfloor]'],
    ['1 / 3 \\cdot 2 / 3', '[1|3] \\cdot [2|3]'], ['D G / G A \\cdot A E / E C', '[D G|G A] \\cdot [A E|E C]'], ['a \\cdot h / 2', '[a \\cdot h|2]'],
    ['26,1 / a+1 / b', '26,[1|a]+[1|b]'], ['⌈n∕2⌉', '⌈[n|2]⌉'], ['½ab', '[1|2]ab'], ['x^{2} / 2 \\leq 1', '[x^{2}|2] \\leq 1'],
    ['1/(c x^{d', '1/(c x^{d'], ['k / 5(\\bmod 37)', '[k|5](\\bmod 37)'], ['{a+1 \\over n^2}-3', '{[a+1|n^2]}-3'], ['x = \\begin{cases} n / 2 & n>1 \\\\ 1 & n=1 \\end{cases}', 'x = \\begin{cases} [n|2] & n>1 \\\\ 1 & n=1 \\end{cases}']
  ]);
});

scenario('Функція: аргумент чи все разом', function () {
  tex([
    ['\\sin x / x', '[\\sin x|x]'], ['\\cos C/2', '\\cos [C|2]'], ['\\tan \\pi / 8', '\\tan [\\pi|8]'], ['\\sin(x)/2', '[\\sin(x)|2]'],
    ['\\ln x/2', '[\\ln x|2]'], ['\\log 3/\\log 2', '[\\log 3|\\log 2]'], ['\\ln 2014 / p', '[\\ln 2014|p]'], ['2 / \\cos C', '[2|\\cos C]'],
    ['a/\\sin A = b/\\sin B', '[a|\\sin A] = [b|\\sin B]'], ['2\\sin^2 x/\\cos 2x', '[2\\sin^2 x|\\cos 2x]'], ['\\log_a b / \\log_a c + 1', '[\\log_a b|\\log_a c] + 1']
  ]);
  text([
    ['sin x / x', '[sin x|x]'], ['sinh x / x', '[sinh x|x]'], ['x/cosec x', '[x|cosec x]'], ['sec π/3', 'sec [π|3]'], ['cosh 2x/x', '[cosh 2x|x]'], ['sin α/2', 'sin [α|2]'], ['log_a b = log_c b / log_c a', 'log_a b = [log_c b|log_c a]'], ['a/sinA = b/sinB', '[a|sinA] = [b|sinB]']
  ]);
});

scenario('Не дроби лишаються, як є', function () {
  tex([['06 / 18 / 23'], ['4 / 0 / 0'], ['\\mathbb{Z}/n\\mathbb{Z}'], ['(\\ZZ/p^e \\ZZ)^\\times'], ['90 \\mathrm{~km} / \\mathrm{h}'], ['AD//BC'], ['G \\slash H'], ['x \\text{ and/or } y']]);
  tex([['\\text{на } [1/2; 3]', '\\text{на } [[1|2]; 3]']]);
  text([
    ['60 км/год і 5 м/с'], ['та/або'], ['він/вона'], ['60 km/h, 5 m/s'], ['and/or, he/she'], ['https://geogebra.org/m/at86ez8c'], ['дивись geogebra.org/m/2'],
    ['12/05/2026'], ['до 05/12'], ['2025/2026 н. р.'], ['2025/26'], ['A/B-тест'], ['задача № 5/6'], ['24/7'], ['1st/2nd'], ['1st/4'], ['s/he'], ['1 / The Foundations'], ['w/o'], ['65 km/hin'], ['facts[n]/facts[k]'], ['а/б'], ['Z/nZ'], ['[/i]'], ['с/х'], ['грн/кг']
  ]);
});

scenario('Напис людини: дріб серед слів', function () {
  text([
    ['1/2 кг', '[1|2] кг'], ['S = ah/2, де h — висота', 'S = [ah|2], де h — висота'], ['Функція y = k/x та її графік', 'Функція y = [k|x] та її графік'],
    ['x = -b/2a', 'x = -[b|2a]'], ['BC/AB', '[BC|AB]'], ['dy/dx', '[dy|dx]'], ['n(n + 1)/2', '[n(n + 1)|2]'], ['2 1/3', '2 [1|3]'], ['2½', '2[1|2]'], ['½ab·sinγ', '[1|2]ab·sinγ'],
    ['0,5/2', '[0,5|2]'], ['(a + b)/2', '[a + b|2]'], ['5 / 12', '[5|12]'], ['х/2', '[х|2]'], ['АВ/ВС', '[АВ|ВС]'], ['1/4-фінал', '[1|4]-фінал'],
    ['5!/3!', '[5!|3!]'], ['n!/k!(n − k)!', '[n!|k!(n − k)!]'], ['Це 1/2!', 'Це [1|2]!'], ['f″(a)(x − a)²/2! + …', '[f″(a)(x − a)²|2!] + …'], ['eˣ = 1 + x + x²/2! + … + xⁿ/n!', 'eˣ = 1 + x + [x²|2!] + … + [xⁿ|n!]'], ['Яка з них 1/2! — перша', 'Яка з них [1|2]! — перша'], ['sin x / 2', '[sin x|2]'], ['a | b/2 | c', 'a | [b|2] | c'], ['x ∈ {1/2; 3}', 'x ∈ ⟮{[1|2]; 3}⟯'],
    ['1/2, 1/3.', '[1|2], [1|3].'], ['α/360° · πr²', '[α|360°] · πr²'], ['a < b/2 & c', 'a < [b|2] & c'],
    ['a^(m/n)', 'a<sup>[m|n]</sup>'], ['log_{1/2}(2x − 3)', 'log<sub>[1|2]</sub>(2x − 3)'], ['(1 + 1/n)^n', '⟮(1 + [1|n])⟯^n'], ['(1/2)²', '⟮([1|2])⟯^2'], ['√(a/b)', '√{[a|b]}'],
    ['x ∈ (−∞; −1/2] ∪ [3; +∞)', 'x ∈ ⟮(−∞; −[1|2]]⟯ ∪ [3; +∞)'], ['(1/3; 0)', '⟮([1|3]; 0)⟯'], ['V = S·h/3', 'V = [S·h|3]'], ['1/2 · 1/3', '[1|2] · [1|3]']
  ]);
  same(Frac.html('<b>x</b> & "y"'), '&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot;', 'чужі теги не проходять');
  ok(/<span class="mf-scr"><span><\/span><span>1<\/span><\/span>/.test(Frac.html('(a/b)₁')), 'індекс — унизу дужки, а не вгорі');
  same(Frac.html(null), '', 'порожнє — порожнє');
});

/* Напис над графіком читає формулу так само, як її читає сам графік. */
scenario('Формула графіка: дріб — той, який справді намальовано', function () {
  // короткий запис → вираз із дужками навколо кожного дробу
  function spelled(s) { for (var was = ''; was !== s;) { was = s; s = s.replace(/\[([^[\]|]*)\|([^[\]|]*)\]/, '(($1)/($2))').replace(/<sup>([^<]*)<\/sup>/, '^($1)').replace(/⟮|⟯/g, '').replace(/√\{([^{}]*)\}/, 'sqrt($1)'); } return s; }
  ['1/2x', 'x/2x', '1/(x-1)', '(x^2+1)/(x-1)', 'x^2/2', 'sin 2x/3', 'sin(x)/x', '1/x+2', '-x/2', 'x/2/3', '1/x(x+1)', '1/sin(x)(x+1)', '3*2x/5', 'x^(1/2)', '2^(x/3)', 'e^(-x/2)', '1/sin x', '1/2cos x', '(1+1/x)^2', '2/3x^2', 'ln x/x', 'x*x/4', 'sqrt(x/2)', '4/x^2', '0,5x/3']
    .forEach(function (ex) {
      var s = shortHtml(Frac.html(ex, { strict: 1 })), a = Plot.compile(ex).f, b = Plot.compile(spelled(s)).f;
      ok(!/\//.test(s.replace(/<.su[pb]>/g, '')) && [0.3, 1.7, 2.9].every(function (x) { return Math.abs(a(x) - b(x)) < 1e-9; }), ex + ' → ' + s);
    });
  // показник, основа логарифма й корінь — на своїх місцях, а не знаками «^», «_» і дужками
  [['log_{|x|}(x² − 2x − a)', 'log<sub>|x|</sub>(x² − 2x − a)'], ['x^{n + 1}', 'x<sup>n + 1</sup>'], ['2^x', '2<sup>x</sup>'], ['x^-2', 'x<sup>−2</sup>'], ['x^{1/3}', 'x<sup>[1|3]</sup>'], ['√(7x − 4a)', '√{7x − 4a}'], ['√x', '√{x}'], ['√√16', '√√{16}'], ['∛12', '3√{12}'], ['x_1', 'x<sub>1</sub>'],
    ['(log_{2} x)/√(7x − 4a)', '[log<sub>2</sub> x|√{7x − 4a}]'], ['x² − 2x', 'x² − 2x'], ['(1/2)^{x}', '⟮([1|2])⟯^x']].forEach(function (p) { same(shortHtml(Frac.html(p[0], { strict: 1 })), p[1], p[0]); });
  same(shortHtml(Frac.html('площа √(ab) і x^2')), 'площа √(ab) і x^2', 'у реченні — як написали');
});

scenario('Набірник: дріб і дужки на всю його висоту', function () {
  function fmt(s) { return shortHtml(MathFmt.render(s).replace(/<i class="mf-v">|<\/i>/g, '').replace(/^<span class="mf(?: mf--one)?">|<\/span>$/g, '')); }
  same(fmt('(d_1/2)^2 + (d_2/2)^2 = a^2'), '⟮([d<sub>1</sub>|2])⟯^2 + ⟮([d<sub>2</sub>|2])⟯^2 = a<sup>2</sup>', 'рядок зі скрина');
  same(fmt('\\left(\\frac{a}{b}\\right)^{n}'), '⟮([a|b])⟯^n', 'дужки \\left…\\right');
  same(fmt('(a+b)^2'), '(a+b)<sup>2</sup>', 'без дробу дужки звичайні');
  same(fmt('\\left|\\frac{x}{2}\\right|'), '⟮|[x|2]|⟯', 'модуль');
  same(fmt('\\cos(\\frac{a}{b})').replace(/<[^>]*>/g, ''), 'cos⟮([a|b])⟯', 'дужка після назви функції');
  var any = MathFmt.render('f \\iff \\left[\\begin{array}{l} a \\\\ b \\end{array}\\right.');
  ok(/mf-cases--any/.test(any) && !/[\[.]/.test(any.replace(/<[^>]*>/g, '')), 'сукупність: квадратна дужка на всю висоту рядків, без літери «[» і крапки');
  function words(tex) { return MathFmt.render(tex).replace(/<br>/g, '|').replace(/<[^>]*>/g, ''); }
  var two = words('\\begin{cases} x, & a > 1 \\\\ y, & b \\end{cases}');
  ok(!/&amp;/.test(two) && /x,\s*\u2003\s*a &gt; 1/.test(two) && /y,\s*\u2003\s*b/.test(two), 'стовпці системи: «&» — це проміжок, а не знак   (' + JSON.stringify(two) + ')');
  ok(!/&amp;|\u2003/.test(words('\\begin{aligned} x &= 1 \\\\ y &\\le 2 \\end{aligned}')), 'вирівнювання за знаком «&=» — без сліду');
  ok(/&amp;/.test(words('A \\& B')), 'справжній «\\&» лишається')
  ok(!/\./.test(MathFmt.render('\\left.\\frac{x}{2}\\right|').replace(/<[^>]*>/g, '')), 'порожня дужка \\left. — нічого, а не крапка');
  same(fmt('\\left[0; \\frac{1}{2}\\right)'), '⟮[0; [1|2])⟯', 'проміжок: дужки різні');
  same([fmt('\\dfrac{1}{2}'), fmt('\\tfrac{1}{2}'), fmt('\\frac12'), fmt('\\frac 32'), fmt('\\frac {a} {b}'), fmt('\\frac{a+1}a')].join(' '), '[1|2] [1|2] [1|2] [3|2] [a|b] [a+1|a]', 'усі записи дробу з банку');
  same(shortHtml(MathFmt.text('Відповідь: 1/2 або $x/3$')).replace(/<\/?(?:i|span)[^>]*>/g, ''), 'Відповідь: [1|2] або [x|3]', 'у реченні — і у формулі, і поза нею');
  ok(/mf-root/.test(MathFmt.text('(-1+\\sqrt{7})/2')) && MathFmt.text('(-1+\\sqrt{7})/2').indexOf('/') < 0 || !/\\sqrt/.test(MathFmt.text('(-1+\\sqrt{7})/2')), 'відповідь без доларів — теж формула');
  same(MathFmt.text('Швидкість 60 км/год\nЧас'), 'Швидкість 60 км/год<br>Час', 'одиниці й рядки — як були');
  ok(/<span class="mf-bar" style="[^"]*border-top:/.test(MathFmt.text('$\\overline{abc}$')), 'риска над цифрами видна скрізь, де є формула: стиль — у ній самій');
  ok(/ <span style="white-space:nowrap">\(<span[^>]*>mod<\/span> 37\)<\/span>/.test(MathFmt.text('$a\\equiv b\\pmod{37}$')), '(mod 37) не рветься посередині рядка');
  same(['$(16;2)$', '$\\text{НСД}(18;12)$', '$-4;\\ 4$', '$(1; 2)$'].map(function (t) { return MathFmt.text(t).replace(/<[^>]*>/g, ''); }).join(' | '), '(16;\u00A02) | НСД(18;\u00A012) | -4; 4 | (1; 2)', 'після крапки з комою — проміжок, а де він уже є, другого немає');
  function unequal(t) { return /≠/.test(MathFmt.render(t)); }
  same(['5!=120', 'P_5=5!=120', '3!=6,4!=24', '1+2!=3', '2^3\\cdot3!=48', 'n!=1\\cdot 2\\cdot 3', 'k\\cdot k!=(k+1)!-k!', '(n-1)!=720', '\\left(n-1\\right)!=720', '\\binom{n}{2}(n-2)!=6', 'b!(p-1-b)!=6', '{5}!!=15'].filter(unequal).join(' | '), '', 'факторіал і «дорівнює» — це не «не дорівнює»');
  same(['x != 3', 'x!=3', 'x!=1, m!=2', 'x-1!=2', 'n-1!=3', 'f(x)!=g(x)', 'НСД(n;k)!=1', '\\log_2(8)!=4', '(a+b)^2!=a^2+b^2', 'x^2!=4', 'n^2!=2', '2^n!=8', '2^10!=1000', '1{,}5!=2', 'x_1!=x_2', 'a_n!=1', '\\sqrt{x}!=2', '\\frac{a}{b}!=1', 'k!=0', 'k!= 0', '(n-1)!=0'].filter(function (t) { return !unequal(t); }).join(' | '), '',
    '«не дорівнює» — і після дужки, показника чи індексу; а нулю факторіал не дорівнює ніколи');
  ok(!/\\/.test(MathFmt.text('$\\cosec x + \\sinh x + \\cosh x + \\tanh x$')), 'косеканс і гіперболічні — назвами, без зворотної риски');
});

/* Полотно: пишемо, що й куди намальовано. Кожен знак — пів висоти шрифту завширшки. */
function canvas(font) {
  var log = [], pen = null, st = [];
  var c = {
    font: font || '600 20px Manrope', textAlign: 'left', textBaseline: 'alphabetic', fillStyle: '#111', strokeStyle: '#fff', lineWidth: 3, lineJoin: '', lineCap: '', log: log,
    measureText: function (s) { return { width: s.length * px() / 2 }; },
    save: function () { st.push([c.font, c.textAlign, c.textBaseline, c.fillStyle, c.strokeStyle, c.lineWidth]); },
    restore: function () { var p = st.pop(); c.font = p[0]; c.textAlign = p[1]; c.textBaseline = p[2]; c.fillStyle = p[3]; c.strokeStyle = p[4]; c.lineWidth = p[5]; },
    beginPath: function () { pen = []; }, moveTo: function (x, y) { pen.push([x, y]); }, lineTo: function (x, y) { pen.push([x, y]); },
    stroke: function () { log.push({ line: pen, c: c.strokeStyle, w: c.lineWidth }); },
    fillText: function (s, x, y) { log.push({ s: s, x: x, y: y, px: px(), al: c.textAlign, c: c.fillStyle, w: s.length * px() / 2 }); },
    strokeText: function (s, x, y) { log.push({ halo: s, x: x, y: y }); }
  };
  function px() { return parseFloat(/([\d.]+)px/.exec(c.font)[1]); }
  return c;
}

scenario('Полотно: чисельник над рискою, знаменник під нею', function () {
  var c = canvas();
  Frac.put(c, 'x = 1/3', 100, 200);
  var t = c.log.filter(function (p) { return p.s; }), bar = c.log.filter(function (p) { return p.line; });
  same(t.map(function (p) { return p.s; }).join('|'), 'x = |1|3', 'жодної похилої риски');
  same([bar.length, bar[0].line.length, bar[0].line[0][1] === bar[0].line[1][1], bar[0].c].join(), '1,2,true,#111', 'риска одна, рівна, кольору напису');
  var y = bar[0].line[0][1], x1 = bar[0].line[0][0], x2 = bar[0].line[1][0];
  ok(t[1].y < y && t[2].y - 0.7 * t[2].px > y && y < 200 && y > 200 - 12, 'чисельник вище, знаменник нижче, риска — на висоті знака «=»');
  ok([t[1], t[2]].every(function (p) { return p.x >= x1 && p.x + p.w <= x2 && Math.abs(p.x + p.w / 2 - (x1 + x2) / 2) < 0.01; }), 'обидва — посередині риски');
  ok(x1 > t[0].x + t[0].w, 'риска не торкається знака «=»');

  // вирівнювання — як у звичайного напису
  function edges(al, base) {
    var k = canvas(); k.textAlign = al; k.textBaseline = base; Frac.put(k, 'ab/c', 100, 200);
    var xs = [], ys = [];
    k.log.forEach(function (p) { if (p.s) { xs.push(p.x, p.x + p.w); ys.push(p.y - 0.74 * p.px, p.y); } else p.line.forEach(function (q) { xs.push(q[0]); ys.push(q[1]); }); });
    same(k.textAlign + k.textBaseline + k.font, al + base + '600 20px Manrope', 'полотно після напису — яким було (' + al + ', ' + base + ')');
    return { x1: Math.min.apply(null, xs), x2: Math.max.apply(null, xs), y1: Math.min.apply(null, ys), y2: Math.max.apply(null, ys) };
  }
  var L = edges('left', 'top'), R = edges('right', 'bottom'), C = edges('center', 'middle');
  ok(L.x1 >= 100 && L.x1 < 104 && L.y1 >= 200 && L.y1 < 206, 'ліворуч і вгорі: починається з точки');
  ok(R.x2 <= 100 && R.x2 > 96 && R.y2 <= 200 && R.y2 > 192, 'праворуч і внизу: закінчується точкою');
  ok(Math.abs((C.x1 + C.x2) / 2 - 100) < 0.01 && Math.abs((C.y1 + C.y2) / 2 - 200) < 3, 'посередині: точка в центрі');

  var size = Frac.size(canvas(), 'ab/c');
  ok(Math.abs(size.w - (L.x2 - L.x1)) < 6 && size.up + size.down > 28 && size.up + size.down < 45, 'розмір сходиться з намальованим: ' + JSON.stringify(size));
  same(JSON.stringify(Frac.size(canvas(), 'abcd').w), '40', 'без дробу — звичайна ширина');
});

scenario('Коротка формула в реченні не рветься між рядками, довга — може', function () {
  function whole(s) { return /class="mf mf--one"/.test(MathFmt.text(s)); }
  ok(whole('існує лише для $b > 0$.') && whole('$\\frac{a}{b} = \\frac{c}{d}$ за умовою'), '«b > 0» і рівність двох дробів — цілі');
  ok(!whole('маємо $\\sin(\\alpha+\\beta) = \\sin\\alpha\\cos\\beta + \\cos\\alpha\\sin\\beta$'), 'синус суми переноситься');
  ok(/\.mf--one\{white-space:nowrap/.test(Frac.CSS), 'вигляд — той самий і на сторінці учня');
});

scenario('Речення для MathJax і файлу .tex: дріб стає формулою, решта — слова', function () {
  [
    ['Взяти 1/2 зошита', 'Взяти $\\frac{1}{2}$ зошита'],
    ['60 км/год, (так/ні), ціна 100$/шт', '60 км/год, (так/ні), ціна 100$/шт'],
    ['$x$ + ½ − $y/z$', '$x$ + $\\frac{1}{2}$ − $\\frac{y}{z}$'],
    ['(сума катетів + 1)/2', '$\\frac{\\text{сума катетів} + 1}{2}$'],
    ['√(x+1)/2 і √3/(2√a)', '$\\frac{\\sqrt{x+1}}{2}$ і $\\frac{\\sqrt{3}}{2\\sqrt{a}}$'],
    ['√(1/2) та ∛(1/8)', '$\\sqrt{\\frac{1}{2}}$ та $\\sqrt[3]{\\frac{1}{8}}$'],
    ['(1/2)² = [1/4]', '$\\left(\\frac{1}{2}\\right)^{2}$ = $\\left[\\frac{1}{4}\\right]$'],
    ['aₙ₊₁/x²ⁿ', '$\\frac{a_{n+1}}{x^{2n}}$'],
    ['sin x/cos x, (cosec x)/2, (1 + arcsin x)/2', '$\\frac{\\sin x}{\\cos x}$, $\\frac{\\cosec x}{2}$, $\\frac{1 + \\arcsin x}{2}$'],
    ['x⁻¹/2, a^(−1)/2, x^10/b_12', '$\\frac{x^{-1}}{2}$, $\\frac{a^{-1}}{2}$, $\\frac{x^{10}}{b_{12}}$'],
    ['2^(1/2), log_(1/2) x', '2$^{\\frac{1}{2}}$, log$_{\\frac{1}{2}}$ x'],
    ['[x²/2]_0^1', '$\\left[\\frac{x^{2}}{2}\\right]^{1}_{0}$'],
    ['2π/3 і 30°/2', '$\\frac{2\\pi }{3}$ і $\\frac{30^\\circ }{2}$'],
    ['10%/2 і (a − b)/(c·d)', '$\\frac{10\\%}{2}$ і $\\frac{a - b}{c\\cdot d}$'],
    ['(довжина AB, див. 1/2 сторінки)', '(довжина AB, див. $\\frac{1}{2}$ сторінки)']
  ].forEach(function (r) { same(Frac.mixed(r[0]), r[1], r[0]); });
});

scenario('Полотно: обводка, дужки, показник, вкладений дріб', function () {
  var c = canvas();
  Frac.put(c, 'y = 1/2', 0, 0, { halo: 1 });
  var firstInk = c.log.findIndex(function (p) { return p.s; }), halos = c.log.filter(function (p) { return p.halo || (p.line && p.c === '#fff'); });
  ok(halos.length === 4 && c.log.indexOf(halos[3]) < firstInk, 'світла обводка — вся під написом, і під рискою теж');
  same(halos.filter(function (p) { return p.line; })[0].w > 3, true, 'обводка риски ширша за саму риску');

  c = canvas(); Frac.put(c, 'км/год', 5, 6); same(JSON.stringify(c.log), JSON.stringify([{ s: 'км/год', x: 5, y: 6, px: 20, al: 'left', c: '#111', w: 60 }]), 'не дріб — той самий один напис');
  c = canvas(); Frac.put(c, 'км/год', 5, 6, { halo: 1 }); same(c.log.map(function (p) { return p.halo ? 'обводка' : 'напис'; }).join(), 'обводка,напис', 'і з обводкою');

  c = canvas(); Frac.put(c, '(1/3; 0)', 0, 100);
  var br = c.log.filter(function (p) { return p.line && p.line.length > 2; }), all = c.log.filter(function (p) { return p.s; });
  function span(p) { var ys = p.line.map(function (q) { return q[1]; }); return [Math.min.apply(null, ys), Math.max.apply(null, ys)]; }
  ok(br.length === 2 && br.every(function (p) { var h = span(p); return all.every(function (t) { return h[0] <= t.y - 0.7 * t.px && h[1] >= t.y; }); }), 'дужки — на всю висоту дробу');
  same(all.map(function (p) { return p.s; }).join('|'), '1|3|; 0', 'а самих малих дужок уже немає');

  c = canvas(); Frac.put(c, '2^(1/2)', 0, 100);
  all = c.log.filter(function (p) { return p.s; });
  ok(all.length === 3 && all[1].px < 14 && all[2].y < 100 - 4, 'показник: менший і вище рядка — ' + all.map(function (p) { return p.s + '@' + Math.round(p.y); }).join(' '));

  c = canvas(); Frac.put(c, 'x/2/3', 0, 100, { strict: 1 });
  same([c.log.filter(function (p) { return p.line; }).length, c.log.filter(function (p) { return p.s; }).map(function (p) { return p.s; }).join('|')].join(), '2,x|2|3', 'дріб у дробі — дві риски');
  c = canvas(); Frac.put(c, '√(a/b)', 0, 100);
  ok(c.log.filter(function (p) { return p.line; }).length === 2 && !/[√(]/.test(c.log.map(function (p) { return p.s || ''; }).join('')), 'корінь — на всю висоту дробу');
});

console.log('\n' + (fails ? 'ПОМИЛОК: ' + fails + ', ' : 'Гаразд: ') + passes + ' перевірок пройшли');
process.exit(fails ? 1 : 0);
