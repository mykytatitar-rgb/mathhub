/* Рівна фігура: штрих від руки → фігура, вершини за точками (share/engine/tidy.js).

   Запуск:  node tools/tidy-test.js */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var T = require('./cabinet'), same = T.same, ok = T.ok, scenario = T.scenario;
var ctx = { Math: Math }; ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../share/engine/tidy.js'), 'utf8'), ctx);
var Tidy = ctx.Tidy;

/* «Рука»: обвести вершини P, похитуючись на wob пікселів; start — звідки почали (частка сторони), over — на скільки перейшли за початок. */
function hand(P, o) {
  o = Object.assign({ wob: 2.5, start: 0, over: 0.02, seed: 1 }, o);
  var L = 0, edge = P.map(function (p, i) { var q = P[(i + 1) % P.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); L += d; return d; });
  var out = [], s = o.start * edge[0], end = s + L * (1 + o.over);
  for (; s <= end; s += 4) {
    var t = s % L, i = 0;
    while (t > edge[i]) { t -= edge[i]; i = (i + 1) % P.length; }
    var a = P[i], b = P[(i + 1) % P.length], k = t / edge[i];
    out.push(a[0] + (b[0] - a[0]) * k + o.wob * Math.sin(s / 37 + o.seed), a[1] + (b[1] - a[1]) * k + o.wob * Math.cos(s / 29 + o.seed * 2));
  }
  return out;
}
function ring(rx, ry, wob, n) {
  var P = [];
  for (var i = 0; i < (n || 60); i++) { var a = i / (n || 60) * 2 * Math.PI, r = 1 + wob * Math.sin(3 * a + 1); P.push([400 + rx * r * Math.cos(a), 300 + ry * r * Math.sin(a)]); }
  return P;
}
function lens(P) { return P.map(function (p, i) { var q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }); }
function deg(P, i) {
  var n = P.length, a = P[(i + n - 1) % n], v = P[i], b = P[(i + 1) % n];
  return Math.acos(((a[0] - v[0]) * (b[0] - v[0]) + (a[1] - v[1]) * (b[1] - v[1])) / Math.hypot(a[0] - v[0], a[1] - v[1]) / Math.hypot(b[0] - v[0], b[1] - v[1])) * 180 / Math.PI;
}
function near(a, b, e) { return Math.abs(a - b) <= (e || 0.01); }

/* Майже такі, як малюють: жодна сторона не рівна й жоден кут не точний. */
var DRAWN = {
  'tri-eq': [[400, 100], [505, 275], [296, 282]],
  'tri-right': [[200, 100], [207, 305], [480, 300]],
  'tri-iso': [[300, 80], [380, 330], [228, 322]],
  'tri-sca': [[240, 170], [560, 300], [100, 310]],
  'square': [[200, 100], [406, 108], [400, 304], [196, 300]],
  'rect': [[200, 100], [500, 110], [497, 262], [196, 250]],
  'rhombus': [[300, 60], [430, 256], [304, 440], [172, 252]],
  'parallel': [[260, 100], [560, 106], [470, 300], [174, 293]],
  'trap': [[280, 100], [430, 104], [520, 300], [190, 294]],
  'trap-right': [[200, 100], [380, 104], [520, 300], [204, 296]],
  'trap-free': [[330, 100], [420, 104], [640, 300], [200, 294]],
  'quad-free': [[200, 100], [420, 60], [600, 330], [160, 260]],
  'pent': ring(150, 150, 0, 5), 'hex': ring(150, 150, 0, 6)
};

scenario('Намальоване рукою впізнається — звідки б не почали й як би не хиталась рука', function () {
  Object.keys(DRAWN).forEach(function (sh) {
    var got = [];
    [0, 0.3, 0.5].forEach(function (start) { [1, 2, 3].forEach(function (seed) {
      var R = Tidy.stroke(hand(DRAWN[sh], { start: start, seed: seed, wob: 2.5 }), 1);
      got.push(R ? R.sh : 'null');
    }); });
    same(got.filter(function (x) { return x !== sh; }).join(), '', sh);
  });
});

scenario('Рамка навколо відповіді — прямокутник, а літера лишається літерою', function () {
  same(Tidy.stroke(hand([[100, 100], [420, 104], [440, 180], [80, 176]]), 1).sh, 'rect', 'довга рамка зі скошеними краями');
  same(Tidy.stroke(hand(ring(60, 150, 0.02), { over: 0.4 }), 1), null, 'петля з довгим хвостом — «l» чи «d»');
  same(Tidy.stroke(hand([[100, 100], [130, 300], [112, 304]]), 1), null, 'тонка петля — не трикутник');
});

scenario('Розпізнана фігура — точна', function () {
  function of(sh) { return Tidy.stroke(hand(DRAWN[sh]), 1).pts; }
  var P = of('tri-right'), i = [0, 1, 2].filter(function (k) { return near(deg(P, k), 90); })[0];
  ok(i != null, 'прямий кут — рівно 90°');
  var Q = P[(i + 1) % 3];
  ok(near(Q[0], P[i][0]) || near(Q[1], P[i][1]), 'і катет — рівно по клітинках');
  P = of('square'); var l = lens(P);
  ok(near(l[0], l[1]) && near(l[1], l[2]) && near(deg(P, 0), 90) && (near(P[0][1], P[1][1]) || near(P[0][0], P[1][0])), 'квадрат: сторони рівні, кути прямі, стоїть рівно');
  P = of('rect'); l = lens(P);
  ok(near(l[0], l[2]) && near(deg(P, 0), 90) && near(deg(P, 1), 90), 'прямокутник');
  P = of('rhombus'); l = lens(P);
  ok(near(l[0], l[1]) && near(l[1], l[2]) && near(l[2], l[3]), 'ромб: усі сторони рівні');
  P = of('tri-iso'); l = lens(P).sort(function (a, b) { return a - b; });
  ok(near(l[0], l[1]) || near(l[1], l[2]), 'рівнобедрений: дві сторони рівні');
  P = of('tri-eq'); l = lens(P);
  ok(near(l[0], l[1]) && near(l[1], l[2]), 'рівносторонній');
  P = of('trap'); l = lens(P);
  ok(near(l[0], l[2]) || near(l[1], l[3]), 'рівнобічна трапеція: бічні рівні');
  P = of('trap-right');
  same(P.filter(function (p, k) { return near(deg(P, k), 90); }).length, 2, 'прямокутна трапеція: два прямих кути');
  P = of('hex'); l = lens(P);
  ok(l.every(function (x) { return near(x, l[0]); }), 'шестикутник: сторони рівні');
  P = of('rect');
  ok(DRAWN.rect.every(function (v) { return P.some(function (p) { return Math.hypot(p[0] - v[0], p[1] - v[1]) < 15; }); }), 'фігура лишилась там, де намальовано');
});

scenario('Коло, еліпс, відрізок — і те, що чіпати не треба', function () {
  var R = Tidy.stroke(hand(ring(120, 128, 0.03)), 1);
  same(R.sh, 'circle', 'криве коло — коло');
  ok(near(R.a[2] - R.a[0], R.a[3] - R.a[1]) && near(R.a[2] - R.a[0], 248, 12), 'однакове вшир і вгору, того самого розміру');
  same(Tidy.stroke(hand(ring(200, 100, 0.02)), 1).sh, 'ellipse', 'видовжене — еліпс');
  R = Tidy.stroke([100, 200, 160, 203, 240, 201, 330, 206], 1);
  ok(R.a && near(R.a[1], R.a[3]) && near(R.a[0], 100, 3) && near(R.a[2], 330, 3), 'майже горизонтальна риска — рівна горизонтальна');
  R = Tidy.stroke([100, 200, 150, 251, 203, 300], 1);
  ok(R.a && !near(R.a[1], R.a[3], 20), 'навскісна — навскісна');
  same(Tidy.stroke(hand(ring(18, 18, 0.02)), 1), null, 'дрібне — це літера «о», а не коло');
  ok(Tidy.stroke(hand(ring(18, 18, 0.02), { wob: 0.4 }), 0.3), 'але на збільшеній дошці те саме — вже велике');
  same(Tidy.stroke([100, 200, 118, 201, 140, 200], 1), null, 'коротка риска — мінус чи дріб, а не відрізок');
  var S = []; for (var x = 0; x < 300; x += 5) S.push(100 + x, 200 + 60 * Math.sin(x / 40));
  same(Tidy.stroke(S, 1), null, 'хвиля лишається хвилею');
  var U = []; for (x = -100; x <= 100; x += 4) U.push(300 + x, 100 + x * x / 40);
  same(Tidy.stroke(U, 1), null, 'парабола — параболою');
  same(Tidy.stroke([100, 100, 180, 100, 180, 260], 1), null, 'розімкнутий кут — теж');
});

/** Риска від руки: нахил tilt°, прогин bow (частка довжини). */
function bar(x, y, len, tilt, bow) {
  var F = [], a = tilt * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (var i = 0; i <= 40; i++) { var t = i / 40, v = -4 * bow * len * t * (1 - t); F.push(x + c * len * t - s * v, y + s * len * t + c * v); }
  return F;
}
function box(x1, y1, x2, y2, end) { return { x1: x1, y1: y1, x2: x2, y2: y2, ends: end ? [end] : [] }; }
function even(flat, ink, px) { return Tidy.even(flat, px || 1, function () { return ink || []; }); }
function flatY(r) { return r && r.every(function (v, i) { return i % 2 === 0 || v === r[1]; }); }
var NUM = [box(110, 60, 150, 88), box(160, 60, 205, 88)];                                   // «чисельник» над рискою від 100 до 220

scenario('Риска дробу: крива й похила стає рівною, бо над нею чи під нею написано', function () {
  [-18, -10, 10, 18].forEach(function (t) {
    var r = even(bar(100, 100, 120, t, 0.07), t < 0 ? [box(110, 60, 150, 80), box(160, 40, 205, 70)] : NUM);
    ok(flatY(r), 'нахил ' + t + '° і прогин 7 % — горизонтальна');
  });
  var r = even(bar(100, 100, 120, 10, 0.05), NUM);
  ok(near(r[0], 100, 1) && near(r[r.length - 2], 218, 2) && near(r[1], 110, 2), 'від краю до краю та сама, на середній висоті');
  ok(flatY(even(bar(100, 100, 120, 14, 0.05), [box(110, 130, 205, 160)])), 'знаменник знизу — теж дріб');
  ok(flatY(even(bar(220, 100, 120, 170, 0.05), NUM)), 'справа наліво — так само');
  ok(r.length > 20, 'точок досить, щоб гумка стерла й частину');
});

scenario('Без письма поруч похилу лінію лишаємо похилою, лише рівною', function () {
  var r = even(bar(100, 100, 200, 14, 0.03));
  ok(r && !flatY(r) && near(r[1], 100, 1) && near(r[r.length - 1], 148.4, 1.5), 'сторона креслення: ті самі кінці');
  ok(near((r[11] - r[1]) / (r[10] - r[0]), (r[r.length - 1] - r[1]) / (r[r.length - 2] - r[0]), 0.01), 'і без прогину');
  ok(flatY(even(bar(100, 100, 200, 5, 0.05))), 'майже горизонтальна — горизонтальна');
  ok(flatY(even(bar(100, 100, 20, 6, 0.05))), 'і короткий мінус');
  [box(10, 60, 90, 88), box(110, 0, 205, 20), box(80, 60, 330, 88), box(110, 60, 120, 88), box(110, 60, 205, 230)].forEach(function (b, i) {
    ok(!flatY(even(bar(100, 100, 120, 14, 0.03), [b])), ['письмо збоку', 'далеко згори', 'ширше за риску', 'одна літера з краю', 'велике креслення поверх'][i] + ' — ще не дріб');
  });
  r = even(bar(100, 100, 200, 88, 0.02));
  ok(r[0] === r[r.length - 2], 'майже вертикальна — вертикальна');
});

scenario('Дашок кореня лишається при своєму корені', function () {
  var r = even(bar(100, 100, 120, -12, 0.04), [box(80, 95, 102, 140, [101, 101]), box(110, 100, 205, 128)]);
  ok(flatY(r) && r[1] === 100, 'починається там, де закінчився корінь');
});

scenario('Письмо риска не чіпає', function () {
  same(even(bar(100, 100, 8, 0, 0)), null, 'крапка');
  same(even(bar(100, 100, 30, 60, 0.03)), null, 'паличка літери');
  same(even(bar(100, 100, 120, 3, 0.2), NUM), null, 'дуга над літерами');
  same(even(bar(100, 100, 200, 30, 0.07)), null, 'гілка графіка');
  same(even([100, 100, 160, 100, 220, 100, 220, 140, 200, 120], NUM), null, 'стрілка одним рухом');
  same(even([100, 100, 200, 104, 120, 98, 230, 103], NUM), null, 'закреслене туди й назад');
  ok(even(bar(100, 100, 20, 60, 0.03), [], 0.2), 'на збільшеній дошці та сама довжина — вже лінія');
});

scenario('Вершини за точками стають рівно', function () {
  var A = [100, 300], B = [300, 300];
  same(Tidy.next([], [5, 7], 10).p.join(), '5,7', 'перша — де торкнулись');
  same(Tidy.next([A], [302, 306], 10).p.join(), '302,300', 'друга — на одній горизонталі з першою');
  same(Tidy.next([A], [302, 340], 10).p.join(), '302,340', 'далеко від рівного — точно де торкнулись');
  var R = Tidy.next([A, B], [304, 180], 10);
  same(Tidy.next([[720, 560], [900, 560], [900, 430]], [725, 432], 12).p.map(function (v) { return Math.round(v * 100) / 100; }).join(), '720,430', 'четверта вершина прямокутника — точно, хоч коло «така сама сторона» там лише дотикається');
  same(Tidy.next([A], [302, 306], 10).guides.length, 0, 'пунктир — лише до далеких вершин: від останньої і так іде сторона');
  same(R.p.map(Math.round).join(), '300,180', 'прямий кут');
  R = Tidy.next([A, B], [304, 105], 10);
  same(R.p.map(Math.round).join(), '300,100', 'прямий кут і рівна сторона разом');
  R = Tidy.next([A, B], [203, 131], 10);
  same(R.p.map(Math.round).join(), '200,127', 'рівносторонній');
  R = Tidy.next([A, B, [300, 100]], [106, 95], 10);
  same(R.p.map(Math.round).join() + ' ' + !!R.guides.length, '100,100 true', 'четверта вершина квадрата, і видно, на що вона рівняється');
  R = Tidy.next([A, B, [300, 100]], [108, 292], 10);
  ok(R.close && R.p === A, 'торкнулись першої — замкнено');
  ok(!Tidy.next([A, B], [104, 296], 10).close, 'з двох точок фігури не буває');
  same(Tidy.square([A, B, [300, 100], [100, 100]]).sh, 'square', 'назва — за тим, що вийшло');
  same(Tidy.square([A, B, [330, 100], [100, 120]]).sh, 'quad-free', 'нерівна лишається довільною');
  same(JSON.stringify(Tidy.square([A, B, [330, 100], [100, 120]]).pts), JSON.stringify([A, B, [330, 100], [100, 120]]), 'і вершини — саме там, де поставили');
});

scenario('Довільна фігура від руки: сторони, що майже по клітинках, — по клітинках', function () {
  var R = Tidy.square([[100, 300], [400, 321], [421, 121], [260, 190]], true), P = R.pts;
  same(R.sh, 'quad-free', 'довільна');
  ok(near(P[0][1], P[1][1]) && near(P[1][0], P[2][0]), 'одна сторона горизонтальна, друга прямовисна');
  ok(!near(P[2][1], P[3][1], 20) && !near(P[3][0], P[0][0], 20), 'решта — як намальовано');
  var nine = []; for (var i = 0; i < 9; i++) nine.push([300 + (100 + i * 9) * Math.cos(i * 0.698), 300 + (100 + i * 9) * Math.sin(i * 0.698)]);
  same(Tidy.square(nine).sh, 'concave', 'девʼять вершин — довільний многокутник');
});

scenario('Вершина не стає вдруге туди, де вже є', function () {
  var P = [[100, 300], [300, 300], [300, 100]], q = Tidy.next(P, [292, 306], 10).p;
  ok(Math.hypot(q[0] - 300, q[1] - 300) > 1, 'поруч із другою вершиною — але не на ній: ' + q.map(Math.round));
});

T.run();
