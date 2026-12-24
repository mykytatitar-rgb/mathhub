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
same([0, 1, 2, 5, 10, 11, 12, 21, 22, 111, Infinity].map(S.amount).join(', '), 'розв’язків немає, 1 розв’язок, 2 розв’язки, 5 розв’язків, 10 розв’язків, 11 розв’язків, 12 розв’язків, 21 розв’язок, 22 розв’язки, 111 розв’язків, безліч розв’язків', 'за правилами мови');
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
same([S.start(model(['x^2 <= a']), W), S.start(model(['2sin(x)+x = a']), W)].join(), '2,0', 'лише нерівності — туди, де розвʼязки є; таблиці немає — посередині рамки');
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

same(rows(['y = x^2', 'x^2 = a', 'x+a > 1']), 'x^2 = a ; x+a > 1', 'вісь — та літера, що стоїть з x частіше');
same(rows(['a+b = 1', 'a+b = 2', 'x+y = 3']), 'x+y = 3', 'рядки без x осі не вибирають'); same(rows(['x+y+a = 1', 'x+y+a = 2', 'y = 3x']), '3x', 'і рядки з трьома літерами — теж');

/* Рядки, як їх зберігає дошка: 'x^2' — функція, '> x^2' — нерівність, решта — відношення цілком. Перший синій, другий червоний. */
var BLUE = '#1358F5', RED = '#E5484D', GREEN = '#17B26A', VIOLET = '#4B3FDB';
function fns(exs) {
  return exs.map(function (s, i) {
    var m = /^(<=|>=|<|>)\s*(.*)$/.exec(s), f = m ? { ex: m[2], op: m[1] } : /[<>=]/.test(s) ? rel(s) : { ex: s };
    f.c = [BLUE, RED][i]; return f;
  });
}
function near(v) { return num(+v.toFixed(6)); }                  // корінь рахується наближено — порівнюємо шість знаків
function short(list) { return list.map(near).join(', '); }
function plane(exs, o) { o = o || {}; return S.of(fns(exs), o.up || 'y', o.sys); }

console.log('• Модель: що малює площина, а що — звичайна крива');
same([plane(['x^2']).open, plane(['x^2', '> 3']).open, plane(['x^2', '> 3']).parts.length, plane(['x^2', '> 3'], { sys: 1 }).parts.length].join(), 'false,true,1,1', 'сама функція — не наша; поруч з нерівністю — теж, доки це не система');
same([plane(['> x^2', '< 4'], { sys: 1 }).on, plane(['> x^2', '< 4']).on, plane(['> x^2', '< 4']).parts.length].join(), 'true,false,2', 'систему вимкнули — ті самі рядки, вже кожен окремо');
same([plane(['> x^2', '< x+'], { sys: 1 }).parts[0].rows.join(), S.wrong({ ex: 'x^2' }, 'a')].join('|'), '0|', 'рядок ще дописують — решта на місці; функція годиться до будь-якої осі');
same([short(S.at(plane(['x^2', '> 3']), 4).xs), S.at(plane(['x^2', '> 3'], { sys: 1 }), 2).n, short(S.at(plane(['> x^2']), 4).spans[0])].join('|'), '−2, 2|0|−2, 2', 'рівень: на графіках — їхні корені, у системі — спільні, у нерівності — проміжок');
same(JSON.stringify(S.view(plane(['> x^2', 'x+20']))), JSON.stringify(S.view(plane(['> x^2']))), 'вікно — за нерівністю, доки це не система');
same([-1, -7 / 8, 2 - 2 * Math.SQRT2, 1].every(function (a) { return S.stops(model(EGE), W).some(function (s) { return Math.abs(s - a) < 1e-9; }); }), true, 'рівень зупиняється на кожному a, де змінюється відповідь');
same([S.stops(model(['2sin(x)+x = a']), W).length, S.stops(model(['2sin(x)+x = a']), { xa: -20, xb: 20, ya: -20, yb: 20 }).length].join(), '4,12', 'інше вікно — інші вершини');

console.log('• ОДЗ і спрощення — словами');
function steps(exs, up) { return S.steps(fns(exs), up || 'a').map(function (s) { return s.row + ': ' + s.dom + ' | ' + s.eqs.join(' | '); }).join(' || '); }
same(steps(EGE), '0: x² − 2x − a > 0; x ≠ 0; x ≠ ±1; 2|x − 1| + a > 0; 7x − 4a > 0 | x² − 2x − a = 2|x − 1| + a | a = (x² − 2x − 2|x − 1|)/2', 'задача №19: ОДЗ, рівняння без логарифмів і a через x');
same(steps(['√(x-a) = x', 'x > 1', '1/x']), '0: x − a ≥ 0 | x − a = x², якщо x ≥ 0 | a = x − x², якщо x ≥ 0 || 2: x ≠ 0 | ', 'квадрат — з умовою; рядок без ОДЗ пояснень не просить, функція каже лише її');
same(steps(['a = √x']), '0: x ≥ 0 | a = √x', 'уже виражене вдруге не пишемо');

console.log('• Чи проходить лінія крізь прямокутник');
[[[-9, 0], [9, 0], 1], [[0, 9], [0, -9], 1], [[-2, -2], [2, 2], 1], [[-10, 0], [0, 10], 0], [[10, 0], [0, 10], 0], [[-10, 0], [0, -10], 0], [[10, 0], [0, -10], 0], [[-9, 5], [9, 5], 0], [[-9, -5], [9, -5], 0], [[-6, -9], [-6, 9], 0], [[6, 9], [6, -9], 0], [[1, 1], [1, 1], 1], [[-7, 0], [0, 5], 1]]
  .forEach(function (s) { same(S.meets([s[0], s[1]], W), !!s[2], s[0].join('; ') + ' — ' + s[1].join('; ')); });
same([S.meets([], W), S.meets([[0, 0]], W), S.meets([[-9, 9], [-8, 9], [0, 0]], W)].join(), 'false,false,true', 'ланка за ланкою');

/* Полотно, що памʼятає намальоване: риска — { way: [['M', x, y], ['L', x, y]…], c, w, a, dash }, заливка — { fill }. */
function canvas(bake) {
  var st = { globalAlpha: 1, lineWidth: 1, strokeStyle: '#000', fillStyle: '#000' }, dash = [], stack = [], way = [], x = { bake: bake, out: [] };
  Object.keys(st).forEach(function (k) { Object.defineProperty(x, k, { get: function () { return st[k]; }, set: function (v) { st[k] = v; } }); });
  x.state = function () { return JSON.stringify([st, dash, stack.length]); };
  x.save = function () { stack.push(JSON.stringify([st, dash])); }; x.restore = function () { var s = JSON.parse(stack.pop()); st = s[0]; dash = s[1]; };
  x.setLineDash = function (d) { dash = d; }; x.beginPath = function () { way = []; };
  x.moveTo = function (a, b) { way.push(['M', a, b]); }; x.lineTo = function (a, b) { way.push(['L', a, b]); }; x.closePath = function () { way.push(['Z']); }; x.arc = function (a, b, r, from, to) { way.push(['O', a, b, r, to - from]); };
  x.stroke = function () { x.out.push({ way: way.slice(), c: st.strokeStyle, w: st.lineWidth, a: st.globalAlpha, dash: dash.join() }); };
  x.fill = function () { x.out.push({ way: way.slice(), fill: st.fillStyle, a: st.globalAlpha }); };
  return x;
}
/** Намалювати: одиниця — 10 px, нуль — у точці (100; 100); px — скільки одиниць дошки в пікселі екрана. */
function draw(exs, o) {
  o = o || {};
  var F = fns(exs), M = S.of(F, o.up || 'y', o.sys), x = canvas(o.bake), was = x.state(), k = o.px || 1, said = [], labels = [];
  var m = { win: o.win || W, px: o.px, kx: 10, ky: 10, sx: function (v) { return 100 + 10 * v; }, sy: function (v) { return 100 - 10 * v; } };
  var it = Object.assign({ w: 2 }, o.it), K = { x: near, y: near, loose: function () { return false; }, label: function (a, b, s) { labels.push(s + ' @ ' + [a, b].map(near).join(' ')); }, say: function (s, at) { said.push(s + ' @ ' + at); } };
  S.back(x, it, m, M, F); var back = x.out.slice(); x.out.length = 0;
  S.front(x, it, m, M, F, K);
  same(x.state(), was, exs.join('; ') + ': після малювання полотно таке, як було');
  var strokes = x.out.filter(function (s) { return s.way.length && s.way[0][0] !== 'O' && !s.fill; }), dots = x.out.filter(function (s) { return s.way.length && s.way[0][0] === 'O'; });
  return { back: back, lines: strokes, dots: dots.filter(function (s) { return s.fill; }), rims: dots.filter(function (s) { return !s.fill; }), said: said, labels: labels, m: m, k: k };
}
/** Площа під заливкою: многокутник за многокутником. */
function area(way) {
  var P = [], sum = 0;
  way.forEach(function (p) {
    if (p[0] !== 'Z') { P.push(p); return; }
    sum += Math.abs(P.reduce(function (s, a, i) { var b = P[(i + 1) % P.length]; return s + a[1] * b[2] - b[1] * a[2]; }, 0)) / 2;
    P = [];
  });
  return Math.round(sum);
}
function ends(l) { return [l.way[0], l.way[l.way.length - 1]].map(function (p) { return p[1].toFixed(1) + ',' + p[2].toFixed(1); }).join(' '); }
function moves(l) { return l.way.filter(function (p) { return p[0] === 'M'; }).length; }

console.log('• Область нерівності');
var g = draw(['> x+1']);
same([g.back.length, area(g.back[0].way), g.back[0].fill].join(), '1,3200,rgba(19,88,245,0.18)', 'усе вище від прямої — і нічого зайвого');
same([g.lines.length, ends(g.lines[0]), moves(g.lines[0]), g.lines[0].dash, g.lines[0].c, g.lines[0].a].join('|'), '1|50.0,140.0 130.0,60.0|1|9,6|' + BLUE + '|1', 'межа — від краю до краю рамки, однією лінією, пунктиром: вона не входить');
same(draw(['>= x+1']).lines[0].dash, '', 'нестрога — суцільною');
same(draw(['> x+1', '< 3'], { sys: 1 }).back[0].fill, 'rgba(75,63,219,0.18)', 'спільне двох нерівностей — фіолетовим'); same(draw(['1 < y < 3']).back[0].fill, 'rgba(19,88,245,0.18)', 'подвійна нерівність — один рядок, його й колір');
same(draw(['x^2', '> 1'], { sys: 1 }).back[0].fill, 'rgba(229,72,77,0.09)', 'є рівняння — область ледь видна: головна крива');
g = draw(['> x+1'], { px: 3 }); same([g.lines[0].dash, +g.lines[0].w.toFixed(2)].join('|'), '27,18|6.6', 'дошку віддалили втричі — лінія й пунктир на екрані такі самі');
same([1, 4].map(function (w) { return +draw(['> x+1'], { it: { w: w } }).lines[0].w.toFixed(2); }).join(), '2.2,4.2', 'товщина — з фігури, та не тонша за дві точки');

console.log('• Стара копія уроку: заливки й прозорості вона не знає');
function slanted(l) {        // риски штрихування: кожна — під 45°, усі разом — через однаковий крок
  var P = l.way, c = [];
  for (var i = 0; i < P.length; i += 2) { if (Math.abs(P[i][1] + P[i][2] - P[i + 1][1] - P[i + 1][2]) > 1e-6) return 'криво'; c.push(Math.round(P[i][1] + P[i][2])); }
  return c;
}
g = draw(['> x+1'], { bake: true });
same([g.back.length, g.back[0].c, g.back[0].w].join('|'), '1|rgba(19,88,245,0.5)|1', 'область — штрихуванням свого кольору');
var C = slanted(g.back[0]).sort(function (a, b) { return a - b; });
same([C.length === new Set(C).size, C.every(function (c) { return c % 14 === 0; }), C.length].join(), 'true,true,6', 'риски через 14 точок, на кожній діагоналі — одна, хоч клаптиків і багато');
same(g.back[0].way.every(function (p) { var x = (p[1] - 100) / 10, y = (100 - p[2]) / 10; return y >= x + 1 - 1e-6 && x >= -5 - 1e-9 && y <= 4 + 1e-9; }), true, 'і жодна не виходить за область');
same([g.lines[0].c, moves(g.lines[0]) > 3].join(), 'rgba(19,88,245,1),true', 'пунктир — пропусками'); same(moves(draw(['>= x+1'], { bake: true }).lines[0]), 1, 'суцільна — без них');
same(draw(['x^2 = y'], { bake: true }).lines[0].way.length < draw(['x^2 = y']).lines[0].way.length / 1.5, true, 'кривих точок — помітно менше');

console.log('• Криві: розвʼязок, решта, ОДЗ, проколи');
g = draw(['x^2', '> 1'], { sys: 1 });
same(g.lines.map(function (l) { return [l.c === BLUE ? 'крива' : 'межа', l.a, +l.w.toFixed(2)].join(' '); }).filter(function (s, i, all) { return all.indexOf(s) === i; }).sort().join('; '), 'крива 0.4 1.65; крива 1 3.08; межа 1 2.2', 'розвʼязок — товсто, решта кривої — блідо');
same([g.dots.map(function (d) { return [d.fill, short(d.way[0].slice(1, 4)), d.way[0][4] > 6.28].join(' '); }).join('; '), g.rims.map(function (d) { return d.c + ' ' + d.w.toFixed(2); }).join('; '), g.labels.join('; ')].join(' | '),
  '#fff 90, 90, 4 true; #fff 110, 90, 4 true | ' + BLUE + ' 1.87; ' + BLUE + ' 1.87 | (−1; 1) @ −1 1; (1; 1) @ 1 1', 'краї не входять — порожні кружки кольору кривої, з координатами');
same(draw(['x^2', '>= 1'], { sys: 1 }).dots.map(function (d) { return d.fill; }).join(), [BLUE, BLUE].join(), 'входять — повні');
same(draw(['x^2 = y', 'x+2 = y'], { sys: 1 }).dots.map(function (d) { return d.fill; }).join(), '#17163A,#17163A', 'спільні точки двох рівнянь — темні');
same([draw(['x^2', '> 1'], { sys: 1, it: { xy: 0 } }).labels.length, draw(['x^2', '> 1'], { sys: 1, px: 2 }).dots[0].way[0][3], draw(['x^2', '> 1'], { sys: 1, it: { w: 6 } }).dots[0].way[0][3].toFixed(1)].join(), '0,8,9.3', 'координати вимкнули — самі кружки; кружок не менший за чотири точки екрана');
same([3, 5].map(function (k) { var g = draw(['sin(' + k + 'x) = y', '> 0'], { sys: 1 }); return g.dots.length + ' ' + g.labels.length; }).join('; '), '9 9; 15 0', 'координати — доки точок не більше дванадцяти');
same([draw(['> sqrt(x)']).lines.length, draw(['x^2', '> 1'], { sys: 1 }).m.lines.length].join(), '1,3', 'межа ОДЗ — не межа нерівності; напис оминає лише те, що намальовано повністю');
g = draw(['sqrt(x) = y'], { it: { odz: 1 } });
same([g.back.length, g.back[0].c, g.back[0].w.toFixed(1), slanted(g.back[0]).every(function (c) { return c % 11 === 0; }), g.back[0].way.every(function (p) { return p[1] <= 100 + 1e-6; })].join('|'), '1|rgba(71,84,103,0.35)|1.1|true|true', 'заборонене ОДЗ — сірим штрихуванням, лише де x < 0');
function odz(ex) { return draw([ex], { it: { odz: 1 } }).lines.filter(function (l) { return l.c === '#475467'; }).map(function (l) { return ends(l) + ' ' + l.dash; }).join(); }
same([odz('sqrt(x) = y'), odz('ln(x) = y')].join(' | '), '100.0,140.0 100.0,60.0  | 100.0,140.0 100.0,60.0 7,5', 'її межа: x ≥ 0 — суцільна, x > 0 — пунктиром');
same([draw(['sqrt(x) = y'], { it: { odz: 1 }, px: 2 }).back[0].w, draw(['sqrt(x) = y']).back.length, draw(['sqrt(x) = y'], { sys: 1 }).back.length, draw(['sqrt(x) = y'], { sys: 1, it: { odz: 0 } }).back.length].join(), '2.2,0,1,0', 'ОДЗ — сама лише в системах, інакше як попросять');

console.log('• Рівень a = …');
function lev(exs, p, o) { return draw(exs, Object.assign({ up: 'a', it: Object.assign({ lev: p }, o && o.it) }, o && { win: o.win, px: o.px })); }
function green(g) { return g.lines.filter(function (l) { return l.c === GREEN; }); }
g = lev(['x^2 = a'], 4);
same(g.said.join() + ' | ' + g.labels.filter(function (s) { return s[0] !== '('; }).join('; '), 'a = 4 · 2 розв’язки @ 60 | −2 @ −2 0; 2 @ 2 0', 'пряма каже, скільки їх, а біля осі — самі корені');
same(green(g).map(function (l) { return ends(l) + ' ' + l.w.toFixed(2) + ' ' + l.dash; }).join('; '), '50.0,60.0 150.0,60.0 2.00 ; 80.0,60.0 80.0,100.0 1.40 5,5; 120.0,60.0 120.0,100.0 1.40 5,5', 'через усю рамку, а від коренів — пунктир до осі x');
same(g.dots.filter(function (d) { return d.fill === GREEN; }).map(function (d) { return short(d.way[0].slice(1, 4)); }).join('; '), '80, 60, 4.5; 120, 60, 4.5', 'корені — зеленими точками');
same([lev(['x^2 = a'], 5).said.length, lev(['x^2 = a'], -4).said.length, lev(['x^2 = a'], 4.5).said.length, lev(['x^2 = a'], null).said.length].join(), '0,1,0,0', 'рівень за рамкою не малюється, на самому краю — так');
g = lev(['x^2 = a'], 36, { win: { xa: -5, xb: 7, ya: 30, yb: 40 } });
same([green(g).length, g.dots.length, g.labels.join()].join('|'), '1|1|6 @ 6 36', 'осі x не видно — пунктиру немає, число біля самої точки; корінь за рамкою — без точки');
g = lev(['a > x^2'], 4); same(green(g).map(function (l) { return ends(l) + ' ' + l.w + ' ' + l.a; }).join('; '), '50.0,60.0 150.0,60.0 2 1; 80.0,60.0 120.0,60.0 9 0.35', 'у нерівності — смуга на весь проміжок'); same(green(lev(['a < x^2'], 1)).slice(1).map(ends).join('; '), '50.0,90.0 90.0,90.0; 110.0,90.0 150.0,90.0', 'проміжок без кінця — до краю рамки');
[[3, 6, 6], [6, 10, 0]].forEach(function (c) { var q = lev(['sin(' + c[0] + 'x) = a'], 0.5, { win: { xa: -3.14, xb: 3.14, ya: -2, yb: 2 } }); same([q.dots.filter(function (d) { return d.fill === GREEN; }).length > 5, q.labels.filter(function (s) { return s[0] !== '('; }).length].join(), 'true,' + c[2], 'коренів ' + (c[2] || 'більше шести') + ' — числа ' + (c[2] ? 'є' : 'зайві')); });
same([lev(['x^2 = a'], 4, { it: { w: 4 } })].map(function (g) { return [green(g)[0].w, short(g.dots.filter(function (d) { return d.fill === GREEN; })[0].way[0].slice(3, 4))].join(); }).join(), '3.6,6.8', 'і товщають разом із фігурою');
same([lev(['x^2 = a'], 4, { px: 3 })].map(function (g) { return [green(g)[0].w, g.dots.filter(function (d) { return d.fill === GREEN; })[0].way[0][3]].join(); }).join(), '6,13.5', 'дошку віддалили — пряма й точки на екрані такі самі');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
if (fails) process.exit(1);
