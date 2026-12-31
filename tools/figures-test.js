/* Креслення з умови: «ABC, AB=5, BC=8, B=60, висота AH» → точна фігура з підписами.

   Запуск:  node tools/figures-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math, Object: Object, Array: Array, String: String, Number: Number, JSON: JSON };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/plot.js', 'share/engine/points.js', 'assets/js/figures.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
});
var F = ctx.Figures, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) { ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')')); }

function len(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }
/** Кут при вершині i, градуси. */
function angle(P, i) {
  var n = P.length, v = P[i], a = P[(i - 1 + n) % n], b = P[(i + 1) % n];
  var d = Math.atan2(a[1] - v[1], a[0] - v[0]) - Math.atan2(b[1] - v[1], b[0] - v[0]);
  d = Math.abs(d * 180 / Math.PI) % 360;
  return d > 180 ? 360 - d : d;
}
function r2(v) { return Math.round(v * 100) / 100; }
/** Виміряти побудоване: 'AB BC B' → «5 8 60». */
function measure(R, what) {
  return what.split(' ').map(function (w) {
    var i = w.split('').map(function (c) { return R.names.indexOf(c); });
    return r2(i.length === 2 ? len(R.pts[i[0]], R.pts[i[1]]) : angle(R.pts, i[0]));
  }).join(' ');
}
function draw(text, what, want, note) {
  var R = F.parse(text);
  same(R.err || measure(R, what), want, text + (note ? ' — ' + note : ''));
  return R;
}

console.log('• Трикутник за умовою: будь-які три дані');
draw('ABC, AB=5, BC=6, AC=7', 'AB BC AC', '5 6 7', 'три сторони');
draw('ABC AB=5 BC=8 B=60', 'AB BC B AC', '5 8 60 7', 'дві сторони й кут між ними, без ком; третя — 7');
draw('ABC, AC=10, A=30, C=60', 'AC A B C', '10 30 90 60', 'сторона й два кути');
draw('ABC, AB=10, C=30, A=70', 'AB C A', '10 30 70', 'сторона навпроти кута');
draw('ABC, C=90, AC=3, BC=4', 'AB C', '5 90', 'катети');
draw('ABC, C=90, AB=13, AC=5', 'BC C', '12 90', 'гіпотенуза й катет');
draw('ABC, C=90, AB=10, A=30', 'BC AC', '5 8.66', 'гіпотенуза й кут');
draw('Трикутник АВС, АВ = 5 см, ВС = 6 см, кут В = 45°', 'AB BC B', '5 6 45', 'українськими літерами, як у підручнику');
draw('∠A=50°, ∠B=60°, AB=4', 'A B C AB', '50 60 70 4', 'без назви фігури');
draw('AB=2sqrt(3), BC=2, C=90', 'AB AC', '3.46 2.83', 'корінь у довжині');
draw('AB=5,5; BC=7; AC=6,5', 'AB AC', '5.5 6.5', 'десяткова кома');
draw('3 4 5', 'AB BC AC', '3 4 5', 'просто три числа');
draw('ABC, AB=BC, AC=6, B=40', 'AB AC B', '8.77 6 40', 'рівнобедрений через рівність');
draw('рівнобедрений ABC, AB=5, AC=6', 'AB BC AC', '5 5 6', 'словом: рівні AB і BC');
draw('рівносторонній ABC, AB=4', 'AB BC AC A', '4 4 4 60');
draw('прямокутний трикутник ABC, AC=3, BC=4', 'AB C', '5 90', 'прямий кут — C, як заведено');
draw('прямокутний ABC, B=90, AB=6, BC=8', 'AC B', '10 90', 'або той, що сказали');
draw('ABC, AB=6, BC=8, медіана BM=5', 'AB BC AC', '6 8 10', 'за медіаною');
draw('ABC, AB=5, BC=5, висота BH=4', 'AC', '6', 'за висотою');
draw('ABC, ∠ABC=70, AB=BC, AB=3', 'B A', '70 55', 'кут трьома літерами');
draw('MNK, MN=5, NK=6, N=90', 'MN NK N', '5 6 90', 'інші літери');
draw('ABC, гіпотенуза AB=10, AC=6', 'BC C', '8 90', 'гіпотенуза AB — отже, прямий кут C');
draw('рівнобедрений ABC, основа 6, бічна сторона 5', 'AC AB BC', '6 5 5', '«бічна сторона» — одна назва, а не дві');
draw('ABC, A=C=α, AC=6', 'AC', '6'); same(angle(F.parse('ABC, A=C=α, AB=5, AC=6').pts, 0).toFixed(2), angle(F.parse('ABC, A=C=α, AB=5, AC=6').pts, 2).toFixed(2), 'A=C=α — кути рівні, хоч числа й немає');
draw('ABC, AB=7.709, BC=14.524, A=133.781', 'AB BC A', '7.71 14.52 133.78', 'тупий кут не поруч зі сторонами — теж знаходить');
draw('ABC, AB=10, BC=5, A=30', 'AB BC C', '10 5 90', 'сторона рівно така, як висота, — тоді це прямий кут');
same(F.parse('Дано: ABC, AB=5').skip.length, 0, '«Дано:» — не частина умови');

console.log('• Словами, як у підручнику');
draw('прямокутний трикутник, катети 3 і 4', 'AB AC BC C', '5 3 4 90', 'катети');
draw('Прямокутний трикутник ABC з гіпотенузою 13 і катетом 5', 'AB AC C', '13 5 90', 'гіпотенуза й катет');
draw('трикутник ABC з прямим кутом A, AB=3, AC=4', 'BC A', '5 90', 'прямий кут — словами');
draw('рівнобедрений трикутник ABC з основою AC=6, бічна сторона 5', 'AB BC AC', '5 5 6');
draw('рівнобедрений трикутник ABC, основа AB, AC=5, AB=6', 'AC BC AB', '5 5 6', 'основа — та, яку назвали');
draw('ромб зі стороною 5, кут 40', 'AB BC CD A', '5 5 5 40');
draw('трапеція ABCD, основи 4 і 10, AB=5, CD=5', 'AD BC AB CD', '10 4 5 5', 'більша основа — AD');
draw('рівнобічна трапеція, основи 10 і 4, бічна сторона 5', 'AD BC AB CD', '10 4 5 5');
draw('Дано: △ABC, ∠C = 90°, AC = 3 см, BC = 4 см. Знайти AB.', 'AB C', '5 90', 'ціла умова задачі');
same(JSON.stringify(F.parse('Дано: ABC, C=90, AC=3, BC=4. Знайти AB.').sl), '{"0":"?","1":"4","2":"3"}', 'чого шукаємо — «?»');
same(JSON.stringify(F.parse('ABC, a=5, b=6, C=60').sl), '{"1":"5","2":"6"}', 'a — сторона навпроти A');
same(JSON.stringify(F.parse('ABC, AM — медіана, BH — висота').cons), '[{"k":"median","i":0,"nm":"M"},{"k":"height","i":1,"nm":"H"}]', '«AM — медіана»');
var S1 = F.parse('трикутник A1B1C1, A1B1=3, B1C1=4, B1=90, висота B1H1');
same(JSON.stringify([S1.names, S1.sl, S1.ang, S1.cons]), '[["A₁","B₁","C₁"],{"0":"3","1":"4"},{"1":"90"},[{"k":"height","i":1,"nm":"H₁"}]]', 'A1B1C1 — теж трикутник');
same(F.parse("A'B'C', A'B'=3").names.join(), 'A′,B′,C′', 'і зі штрихами');
draw('трикутник зі сторонами 5, 7 і 8', 'AB BC AC', '5 7 8', 'перелік через кому');
draw('3, 4, 5', 'AB BC AC', '3 4 5', 'три числа через кому');
draw('У трикутнику ABC кут C дорівнює 90°, AC = 6 см, BC = 8 см. Знайдіть AB.', 'AB C', '10 90', '«дорівнює» — це «=»');
draw('ABC AB 5 BC 6 AC 7', 'AB BC AC', '5 6 7', 'без «=»');
draw('abc ab=5 bc=8 b=60 висота bh', 'AB BC B', '5 8 60', 'без Shift');
same(JSON.stringify([F.parse('abc, ab=x, висота bh').names, F.parse('abc, ab=x, висота bh').sl, F.parse('abc, ab=x, висота bh').cons]), '[["A","B","C"],{"0":"x"},[{"k":"height","i":1,"nm":"H"}]]', 'а x лишається x');
draw('прямокутник 4 на 6', 'AB BC A', '4 6 90', 'розміри через «на»');
draw('ромб, діагоналі 6 і 8', 'AC BD AB', '6 8 5', 'обидві діагоналі');
same(F.parse('ABC щось').skip.join(), 'щось', 'зайве слово біля назви не губиться мовчки');
draw('ромб з діагоналями 6 і 8', 'AC BD', '6 8', 'обидві діагоналі, «з діагоналями»');
same(F.parse('ромб ABCD, діагоналі').cons.map(function (c) { return c.k + c.i; }).join(), 'diagonal0,diagonal1', '«діагоналі» без чисел — теж обидві');

console.log('• Чотирикутники');
draw('прямокутник ABCD, AB=4, BC=6', 'AB BC CD AD A C', '4 6 4 6 90 90');
draw('квадрат ABCD, AB=3', 'AB BC A AC', '3 3 90 4.24');
draw('паралелограм ABCD, AB=5, AD=8, A=60', 'AB CD AD BC A B', '5 5 8 8 60 120');
draw('ромб ABCD, AB=5, A=40', 'AB BC CD AD A C', '5 5 5 5 40 40');
draw('трапеція ABCD, AD=10, BC=4, AB=5, CD=5', 'AD BC AB CD A D', '10 4 5 5 53.13 53.13');
draw('рівнобічна трапеція ABCD, AD=10, BC=4, висота BH=4', 'AB CD', '5 5');
R = draw('ABCD, AB=5, AD=8, ABD=90', 'BD', '6.24', 'кут між стороною й діагоналлю');
same(r2(len(R.pts[0], R.pts[1])) + ' ' + JSON.stringify(R.ang), '5 {}', 'і підписати його на фігурі ніде');
R = F.parse('паралелограм ABCD, AB=5, AD=8, висота AK=4');
same(R.cons[0].to + ' ' + r2(5 * Math.sin(angle(R.pts, 1) * Math.PI / 180)), '1 4', 'висота з A — на BC');
R = draw('ABCD, AB=11.94, BC=8.097, A=73.762, B=55.147, C=173.964', 'AB BC C', '11.94 8.1 173.96', 'майже розгорнутий кут');
ok(R.pts.every(function (p, i) { var a = R.pts[(i + 3) % 4], b = R.pts[(i + 1) % 4]; return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) > 0; }), 'і чотирикутник опуклий, не вивернутий');
draw('прямокутна трапеція ABCD, AD=8, BC=5, AB=4', 'A B CD', '90 90 5');
draw('трапеція ABCD, AD=10, BC=4, бічні сторони 5 і 7', 'AB CD AD BC', '5 7 10 4', 'бічні — AB і CD, а не AB і BC');
draw('ABCD, AB=5, BC=6, CD=7, AD=8, A=90', 'AB BC CD AD A', '5 6 7 8 90');

console.log('• Багатокутники');
draw('правильний шестикутник ABCDEF, AB=4', 'AB CD EF AD A', '4 4 4 8 120');
draw("правильний п'ятикутник, сторона 5", 'AB DE B', '5 5 108');
draw('ABCDE, AB=5, BC=6, C=100', 'AB BC C', '5 6 100', 'довільний');

console.log('• Підписи — рівно те, що в умові');
var R = F.parse('ABC, AB=5, BC=x, B=60, C=90, висота BH=h');
same(R.err || JSON.stringify([R.sl, R.ang]), '[{"0":"5","1":"x"},{"1":"60","2":"90"}]', 'числа, невідома й кути — на своїх місцях');
R = F.parse('ABC, AB=5, BC=x, B=60, висота AH=h');
same(JSON.stringify(R.cons), '[{"k":"height","i":0,"nm":"H","sl":{"0":"h"}}]', 'висота з вершини A, основа H, підписана h');
R = F.parse('ABC, AB=BC, медіана BM, бісектриса AL, вписане коло, описане коло');
same(R.cons.map(function (c) { return c.k + (c.i == null ? '' : c.i) + (c.nm || ''); }).join(), 'median1M,bisector0L,incircle,circum', 'медіана, бісектриса, кола');
same(JSON.stringify(R.tk), '{"0":1,"1":1}', 'рівні сторони — рисочками');
R = F.parse('ABC, AB=5, висота BH, B=alpha');
same(JSON.stringify([R.ang, R.cons[0].i]), '[{"1":"alpha"},1]', 'кут буквою не заважає будувати');
R = F.parse('трапеція ABCD, AD=10, BC=6, AB=5, CD=5, діагональ AC, діагональ BD');
same(R.cons.map(function (c) { return c.k + c.i; }).join(), 'diagonal0,diagonal1', 'діагоналі');
R = F.parse('ABC, AB=5, BC=6, AC=7, середня лінія MN');
same(JSON.stringify(R.cons), '[{"k":"midline","i":2,"nm":["M","N"]}]', 'середня лінія паралельна AC');

console.log('• Як стоїть на дошці (y — донизу)');
R = F.parse('ABC, AB=5, BC=6, AC=7');
ok(Math.abs(R.pts[0][1] - R.pts[2][1]) < 1e-9 && R.pts[1][1] < R.pts[0][1] && R.pts[0][0] < R.pts[2][0], 'AC — рівна основа внизу, B — угорі, A — ліворуч');
R = F.parse('ABC, C=90, AC=3, BC=4');
ok(Math.abs(R.pts[2][0] - R.pts[0][0]) < 1e-9 && Math.abs(R.pts[2][1] - R.pts[1][1]) < 1e-9, 'катети — рівно вгору й убік');
R = F.parse('ABC, AC=BC, AB=6, C=50');
ok(Math.abs(R.pts[0][1] - R.pts[1][1]) < 1e-9 && R.pts[2][1] < R.pts[0][1], 'рівнобедрений — на своїй основі AB');
R = F.parse('паралелограм ABCD, AB=5, AD=8, A=60');
ok(Math.abs(R.pts[0][1] - R.pts[3][1]) < 1e-9 && R.pts[1][1] < R.pts[0][1], 'AD — основа внизу');

console.log('• Чого немає — довільне, але пристойне');
['ABC', 'ABCD', 'ABC, AB=5', 'трапеція ABCD', 'ABC, B=120', 'ромб ABCD', 'ABC, AB=500', 'паралелограм ABCD, AB=3', 'ABC, A=20, B=30', 'ABC, AB=x, BC=y'].forEach(function (t) {
  var R = F.parse(t), P = R.pts, bad = R.err;
  if (!bad) {
    var side = P.map(function (p, i) { return len(p, P[(i + 1) % P.length]); }), min = Math.min.apply(null, side), max = Math.max.apply(null, side);
    var a = P.map(function (p, i) { return angle(P, i); });
    if (min / max < 0.15 || Math.min.apply(null, a) < 15 || Math.max.apply(null, a) > 165) bad = side.map(r2) + ' / ' + a.map(r2);
  }
  same(bad || '', '', t);
});
same(F.parse('ABC, AB=5').numbers, true, 'довжина є — її масштаб відомий');
same(F.parse('ABC, B=60').numbers, false, 'самі кути — масштабу немає');
same([F.parse('коло O, R=5').numbers, F.parse('коло R=r').numbers].join(), 'true,false', 'у колі — так само: число чи буква');

console.log('• Коло');
R = F.parse('коло O, R=5');
same(JSON.stringify([R.round, R.r, R.names, R.cons]), '[true,5,["O"],[{"k":"radius","a1":35,"sl":{"0":"5"}}]]', 'центр O, радіус підписано');
R = F.parse('коло, d=12');
same([R.r, R.cons[0].k, R.cons[0].sl[0]].join(), '6,diameter,12', 'за діаметром');
R = F.parse('коло O, R=5, хорда AB=6');
var c = R.cons.filter(function (x) { return x.k === 'chord'; })[0];
same(c.nm.join(), 'A,B', 'кінці хорди названо');
ok(c && Math.abs(2 * 5 * Math.sin((c.a2 - c.a1) * Math.PI / 360) - 6) < 1e-9 && c.sl[0] === '6', 'хорда справді 6');
R = F.parse('коло O, R=5, хорда AB=8, радіус OA, дотична в точці B');
same(R.cons.map(function (x) { return x.k + [].concat(x.nm || []).join(''); }).join(' '), 'radiusA chordAB tangentB', 'радіус OA і дотична в B — кожна зі своєю літерою');
function places(t) { return F.parse(t).cons.map(function (x) { return Math.round(x.a2 == null ? x.a1 : (x.a1 + x.a2) / 2); }); }
ok(places('коло O, хорда AB, хорда CD').join() === '270,90', 'дві хорди — одна навпроти одної, а не одна на одній');
['радіус OA, радіус OB, радіус OC', 'діаметр AB, діаметр CD', 'дотична, дотична'].forEach(function (t) {
  var p = places('коло O, ' + t); ok(p.every(function (a, i) { return p.indexOf(a) === i; }), t + ' — у різних місцях: ' + p.join(', '));
});
function lines(t) { var R = F.parse(t); return R.err || R.cons.map(function (x) { return x.k + (x.i == null ? '' : x.i) + [].concat(x.nm || []).join('') + (x.sl ? '=' + x.sl[0] : ''); }).join(' ') + (R.skip.length ? ' ?' + R.skip.join() : ''); }
same(lines('коло O, радіуси OA і OB'), 'radiusA radiusB', '«радіуси OA і OB»');
same([lines('коло O, R=5, радіус OA'), lines('коло O, радіус OA, R=5'), lines('коло O, діаметр AB, d=10')].join(' | '), 'radiusA=5 | radiusA=5 | diameterAB=10', 'число — біля названого радіуса, а не на ще одному, безіменному');
same([lines('коло O, R=5, радіус OA=5'), lines('коло O, R=5, радіус 5'), lines('коло O, R=5, радіус 7'), lines('коло O, хорда 6, хорда AB')].join(' | '), 'radiusA=5 | radius=5 | radius=7 | chord=6 chordAB', 'та сама довжина двічі — один радіус; а хорди бувають різні');
same([lines('коло O, радіус OA, радіус'), lines('коло O, R=5, радіус')].join(' | '), 'radiusA radius | radius=5 radius', 'ще один радіус, без назви й числа, — окремий');
same([lines('коло O, R=5, радіуси OA і OB'), lines('коло O, R=5, діаметр AB'), lines('коло O, радіус OA=5, радіус')].join(' | '), 'radiusA=5 radiusB | radius=5 diameterAB | radiusA=5 radius', 'решта ліній — окремі');
same(lines('коло O, хорди AB=6 і CD=8'), 'chordAB=6 chordCD=8', '«хорди AB = 6 і CD = 8»');
same(lines('коло O, дотичні в точках A та B'), 'tangentA tangentB', '«дотичні в точках A та B»');
same(lines('ABC, висоти AH і BK'), 'height0H height1K', '«висоти AH і BK»');
same(F.parse('коло R=r, дотична').cons.map(function (x) { return x.k; }).join(), 'radius,tangent', 'дотична, радіус буквою');
same(JSON.stringify(F.parse('коло O, радіус OA=5, діаметр BC').cons.map(function (x) { return [x.k, x.nm, x.sl]; })), '[["radius","A",{"0":"5"}],["diameter",["B","C"],null]]', 'радіус і діаметр — з іменами');
same([F.parse('коло радіуса 4').r, F.parse('коло діаметром 6').r].join(), '4,3', 'словами');

console.log('• Кути й січна в колі');
R = F.parse('коло O, центральний кут AOB=80');
c = R.cons[0];
same([R.err, c.k, c.nm.join(''), c.sl[0], Math.round(c.a2 - c.a1)].join(), ',central,AB,80,80', 'центральний кут: дуга між променями — 80°');
R = F.parse('коло O, R=5, вписаний кут ACB=40');
c = R.cons[1];
same([c.k, c.nm.join(''), c.sl[0], Math.round(c.a2 - c.a1)].join(), 'inscang,ABC,40,80', 'вписаний 40° спирається на дугу 80°, вершина — середня літера');
same(lines('коло O, центральний кут AOB, вписаний кут ACB'), 'centralAB inscangABC', 'без чисел — теж');
R = F.parse('коло O, центральний кут AOB=100, вписаний кут ACB=50');
same([R.cons[0].a1, R.cons[0].a2].join(), [R.cons[1].a1, R.cons[1].a2].join(), 'обидва — на ту саму дугу');
same(lines('коло O, січна AB'), 'secantAB', 'січна');
same(lines('коло O, хорда AB=6, центральний кут AOB=?'), 'chordAB=6 centralAB=?', 'знак питання');
same(lines('коло O, ∠AOB=80, ∠ACB=40'), 'centralAB=80 inscangABC=40', '∠ з вершиною в центрі — центральний, інакше — вписаний');
['вписаний кут ACB=190', 'вписаний кут ACB=180', 'вписаний кут ACB=190, хорда AB'].forEach(function (s) { err('коло O, ' + s, '180'); });
['центральний кут AOB=400', 'центральний кут AOB=360'].forEach(function (s) { err('коло O, ' + s, '360'); });
say({ sh: 'circle', round: true, names: ['O'], cons: [{ k: 'central', a1: 0, a2: 80, nm: ['A', 'B'], sl: { 0: '80' } }, { k: 'inscang', a1: 0, a2: 80, nm: ['A', 'B', 'C'], sl: { 0: 'α' } }, { k: 'central', a1: 5, a2: 60 }, { k: 'inscang', a1: 5, a2: 60 }] },
  'коло O, центральний кут AOB=80, вписаний кут ACB=α, центральний кут, вписаний кут', 'кути в колі — назад в умову, вершина посередині');
same(lines('ABC, кут B=60'), '', 'звичайний кут трикутника — як і був');

console.log('• Так не буває — кажемо чому');
function err(t, part) { var R = F.parse(t); ok(R.err && R.err.indexOf(part) >= 0, t + ' → ' + (R.err || 'намалювало')); }
err('ABC, AB=2, BC=3, AC=7', '2 + 3'); err('ABC, A=100, B=90', '180'); err('ABC, A=30, B=60, C=80', '170'); err('ABC, C=90, AB=3, AC=5', 'Так не буває');
err('', 'Напишіть'); err('ABC, AD=5', 'AD'); err('ABCDEFGHIJ', 'ABCDEFGHIJ'); err('привіт', 'фігур'); err('ABC, D=40', 'D');
R = F.parse('ABC, AB=5, щось незрозуміле, BC=6');
same([R.err, measure(R, 'AB BC'), R.skip].join(' | '), ' | 5 6 | щось незрозуміле', 'одне слово не зрозуміли — решту креслимо');
err('коло O, R=5, хорда AB=11', 'діаметр'); err('AB=5', 'фігур');

err('рівнобедрений ABC, AB=5, AC=10', 'Так не буває'); err('ABCD, AB=1, BC=1, CD=1, AD=3', 'Так не буває');       // лежить на прямій — це не фігура
err('ромб ABCD, діагональ AB', 'Це не діагональ: AB');

console.log('• Переробити фігуру, що вже на дошці');
/* from — її вершини тепер: нова умова міняє лише те, про що каже. */
function redo(text, from, what, want, note) {
  var R = F.parse(text, { from: from });
  same(R.err || measure(R, what), want, text + ' — ' + note);
  return R;
}
function dir(P, i, j) { return Math.round(Math.atan2(P[j][1] - P[i][1], P[j][0] - P[i][0]) * 180 / Math.PI); }
var tool = [[0, 0], [0, 100], [150, 100]];                       // «прямокутний» із панелі фігур: прямий кут — B, ліворуч унизу
R = redo('ABC, B=90, AB=4, BC=3', tool, 'AB BC AC B', '4 3 5 90', 'катети');
same([dir(R.pts, 1, 0), dir(R.pts, 1, 2)].join(), '-90,0', 'катети стоять, як стояли');
R = redo('прямокутний ABC, AC=10', tool, 'AC B', '10 90', 'прямий кут — той, що вже є');
ok(Math.abs(len(R.pts[1], R.pts[2]) / len(R.pts[0], R.pts[1]) - 1.5) < 1e-6, 'про катети не сказано — їхнє відношення те саме');
var mirrored = tool.map(function (p) { return [-p[0], p[1]]; });
R = redo('ABC, B=90, AB=4, BC=3', mirrored, 'AB BC', '4 3', 'перевернутий');
same([dir(R.pts, 1, 0), dir(R.pts, 1, 2)].join(), '-90,180', 'лишається перевернутим');
var top = [[250, 0], [750, 0], [1000, 400], [0, 400]];           // трапеція з панелі: основи AB і CD
R = redo('рівнобічна трапеція ABCD, CD=10, AB=5, D=50', top, 'CD AB AD BC D', '10 5 3.89 3.89 50', 'паралельні — ті, що вже паралельні');
same(dir(R.pts, 3, 2), 0, 'основа CD — рівно');
R = F.parse('ABC, B=60', { from: tool });
ok(!R.err && !R.numbers && len(R.pts[0], R.pts[2]) > 100, 'чисел немає — розмір той самий: ' + Math.round(len(R.pts[0], R.pts[2])));
R = F.parse('квадрат ABCD, AB=3', { from: tool });
same(measure(R, 'AB BC A'), '3 3 90', 'інша кількість вершин — фігура нова');

console.log('• Фігура → її умова');
function say(f, want, note) { same(F.describe(f), want, note); }
say({ sh: 'tri-sca', names: ['A', 'B', 'C'], pts: [[0, 0], [30, -50], [80, 0]], sl: { 0: '5', 1: 'x' }, ang: { 1: '60' }, cons: [{ k: 'height', i: 0, nm: 'H' }, { k: 'median', i: 1, nm: 'M', sl: { 0: '4' } }] },
  'ABC, AB=5, BC=x, B=60, висота AH, медіана BM=4', 'підписи, кути й побудови');
say({ sh: 'tri-right', names: ['A', 'B', 'C'], pts: tool }, 'прямокутний ABC', 'фігура з панелі');
say({ sh: 'tri-right', names: ['A', 'B', 'C'], pts: [[0, 0], [20, 100], [150, 100]] }, 'ABC', 'вершину потягли — уже не прямокутний');
say({ sh: 'tri-iso', names: ['A', 'B', 'C'], pts: [[50, 0], [88, 100], [12, 100]], tk: { 0: 1, 2: 1 } }, 'рівнобедрений ABC', 'рівні сторони вже сказано словом');
say({ sh: 'tri-sca', names: ['A', 'B', 'C'], pts: [[0, 0], [30, -50], [60, 0]], tk: { 0: 1, 1: 1 }, sl: { 0: '5', 1: '5' } }, 'ABC, AB=BC=5', 'рисочки — це рівність');
say({ sh: 'trap', names: ['K', 'L', 'M', 'N'], pts: top, cons: [{ k: 'diagonal', i: 1, sl: { 0: 'd' } }] }, 'рівнобічна трапеція KLMN, діагональ LN=d', 'трапеція');
say({ sh: 'circle', round: true, names: ['O'], cons: [{ k: 'radius', a1: 35, sl: { 0: '5' } }, { k: 'chord', a1: 200, a2: 300, nm: ['A', 'B'], sl: { 0: '6' } }, { k: 'tangent', a1: 60 }] },
  'коло O, R=5, хорда AB=6, дотична', 'коло');
same(F.sayLine({ k: 'midline', i: 0 }, ['A', 'B', 'C']) + F.sayLine({ k: 'diagonal', i: 0 }, 'ABCDE'.split('')) + F.sayLine({ k: 'sector', a1: 0, a2: 60 }, ['O']), '', 'чого умовою не скажеш — про те мовчить');
say({ sh: 'rhombus', names: ['A', 'B', 'C', 'D'], pts: [[0, 0], [26, -50], [82.4, -50], [56.4, 0]], tk: { 0: 1, 1: 1 } }, 'ромб ABCD, AB=BC', 'рисочки лише на двох сторонах ромба — так і лишаться');
var abcd = ['A', 'B', 'C', 'D'];
say({ sh: 'square', names: abcd, pts: [[0, 0], [0, -150], [200, -150], [200, 0]] }, 'прямокутник ABCD', 'квадрат розтягнули — він уже прямокутник, і прямі кути не загубляться');
say({ sh: 'quad-free', names: abcd, pts: [[0, 0], [40, -90], [240, -90], [200, 0]] }, 'паралелограм ABCD', 'чотирикутник — найточнішим словом');
say({ sh: 'quad-free', names: abcd, pts: [[0, 0], [0, -90], [90, -90], [90, 0]] }, 'квадрат ABCD', 'квадрат — не «ромб» і не «прямокутник»');
say({ sh: 'rect', names: abcd, pts: [[0, 0], [0, -90], [90, -90], [90, 0]] }, 'прямокутник ABCD', 'а своя назва, поки правда, — насамперед');
['ABC, AB=5, BC=8, B=60, висота AH', 'прямокутний ABC, AC=3, BC=4, медіана CM', 'рівнобедрений ABC, AC=6, B=40', 'рівносторонній ABC, AB=4, вписане коло', 'ABC, AB=BC=5, AC=6',
 'паралелограм ABCD, AB=5, AD=8, A=60, діагональ AC=d', 'рівнобічна трапеція ABCD, BC=4, AD=10, висота BH=4', 'правильний шестикутник ABCDEF, AB=4', 'A₁B₁C₁, A₁B₁=3, A₁=α', 'ABC, AC=5√2, середня лінія MN'].forEach(function (t) {
  var R = F.parse(t), again = F.describe(R);
  function parts(s) { return s.split(', ').sort().join(', '); }
  same(R.err || parts(again), parts(t), 'туди й назад: ' + t);
});

var t0 = Date.now(); for (var i = 0; i < 20; i++) F.parse('трапеція ABCD, AD=10, BC=4, AB=5, CD=5, висота BH');
ok((Date.now() - t0) / 20 < 50, 'швидко: ' + Math.round((Date.now() - t0) / 20) + ' мс');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
