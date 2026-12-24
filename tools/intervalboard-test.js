/* Метод інтервалів на дошці: один дотик, панель, пробна точка рукою, учень наживо, графік, картинка, стара копія.

   Запуск:  node tools/intervalboard-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js. Самі знаки й відповіді — tools/intervals-test.js. */
'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

function desk() {
  var d = T.desk(), S = d.w.screen;
  S.requestAnimationFrame = function () { return 1; };
  d.b._raf = null;
  d.w.part('.board-tools').getBoundingClientRect = function () { return { left: 16, right: 84, width: 68, height: 434 }; };
  d.act = function (name) { d.w.V.boardActions[name](); };
  d.it = function () { return d.b.items().filter(function (x) { return x.t === 'v'; }).pop(); };
  d.open = function () { return !d.iv.hidden; };
  d.field = function () { return d.iv.querySelector('[data-iv-ex]'); };
  d.type = function (s) { d.field().focus(); d.field().value = ''; D.type(d.field(), s); };
  d.err = function () { var e = d.iv.querySelector('[data-iv-err]'); return e.hidden ? '' : e.textContent; };
  d.press = function (label) { D.click(D.button(d.iv, label)); };
  d.ans = function () { return S.Intervals.of(d.it().ex).ans; };
  d.ratio = function () { var a = d.it().a; return Math.abs((a[2] - a[0]) / (a[3] - a[1]) - S.Intervals.aspect(d.it())) < 0.02; };
  d.said = function (it) { var out = []; S.Board.bakePrimitives(it || d.it()).forEach(function (p) { if (p.t === 'x' || p.v) out.push(p.v); }); return out; };
  d.ev = function (p, o) { return Object.assign({ pointerId: 7, button: 0, clientX: p[0], clientY: p[1], preventDefault: function () {} }, o); };
  d.lead = function (pts) {
    d.b._pointerDown(d.ev(pts[0]));
    pts.slice(1).forEach(function (p) { d.b._pointerMove(d.ev(p)); });
    d.b._pointerUp(d.ev(pts[pts.length - 1]));
  };
  /** Де на екрані число x осі. */
  d.at = function (x) {
    var L = S.Intervals.layout(d.it()), s = S.Intervals.place(L.M, x), p = d.b.toScreen(L.x + (L.left + s * L.cell) * L.k, L.y + L.axis * L.k);
    return [p.x, p.y];
  };
  return d;
}

scenario('Один дотик — зразок уже розвʼязано, а перша літера його замінить', function () {
  var d = desk();
  d.act('board-iv');
  same([d.ans(), d.b.selection[0] === d.it(), d.open(), d.ratio()].join(' | '), 'x ∈ (−∞; 1] ∪ (3; +∞) | true | true | true', 'на дошці, виділений, панель відкрита');
  ok(d.it().a[0] >= 84 && d.it().a[2] <= 1000 - 264, 'не під інструментами й не під панеллю: ' + d.it().a);
  same(d.w.focused && d.w.focused() === d.field(), true, 'курсор — у полі');
  var w = d.it().a[2] - d.it().a[0], left = d.it().a[0];
  d.type('x^2 - 5x + 6 < 0');
  same([d.it().ex, d.ans(), d.err(), d.ratio(), d.it().a[2] - d.it().a[0] === w, d.it().a[0] === left].join(' | '), 'x^2 - 5x + 6 < 0 | x ∈ (2; 3) |  | true | true | true', 'набрали свою — та сама ширина, висота за вмістом');
  d.type('x^2 - 5x + ');
  same(/обірвалася/.test(d.err()), true, 'недописане — сказано чому');
  ok(!d.w.screen.Intervals.of(d.it().ex).err, 'а на дошці — остання справна нерівність');
  d.b.undo();
  same(d.b.items().length, 1, 'набране поспіль — один крок назад');
  d.b.undo();
  same([d.b.items().length, d.open()].join(), '0,false', 'ще крок — порожньо, панель закрилась');
});

scenario('Місця на екрані немає — дошка підʼїжджає, і новий малюнок не під інструментами й не під панеллю', function () {
  var d = desk();
  d.act('board-iv'); d.act('board-iv');
  var a = d.it().a, p = d.b.toScreen(a[0], a[1]), q = d.b.toScreen(a[2], a[3]);
  ok(p.x >= 84 && q.x <= 1000 - d.w.screen.IntervalPanel.inset() && p.y >= 0 && q.y <= d.b.cssH, 'увесь на видимому: ' + [p.x, q.x, p.y, q.y].map(Math.round));
  same(d.b.scale, 1, 'масштаб — той самий');
});

scenario('Кроки, таблиця, пробна точка, графік поруч', function () {
  var d = desk();
  d.act('board-iv');
  var all = d.said().join(' ');
  ok(/−2/.test(all) && /x ∈/.test(all) && /[+]/.test(all), 'одразу видно все: ' + all.slice(0, 120));
  d.press('Умова');
  same(d.said().filter(function (s) { return /∈|^\+$/.test(s); }).length, 0, '«Умова» — ні знаків, ні відповіді');
  var h = d.it().a[3];
  d.press('Точки');
  ok(d.said().indexOf('−2') >= 0 && !/∈/.test(d.said().join()), '«Точки» — є точки, відповіді ще немає');
  d.press('Знаки');
  ok(d.said().indexOf('+') >= 0 && !/∈/.test(d.said().join()), '«Знаки» — є знаки');
  d.press('Відповідь');
  ok(/∈/.test(d.said().join()), '«Відповідь» — є й вона');
  same(d.it().a[3], h, 'висота від кроку не міняється: нічого не стрибає');
  d.press('Таблиця знаків');
  ok(d.it().a[3] > h && d.ratio() && d.said().join(' ').indexOf('x − 1') >= 0, 'таблиця — рядки множників, малюнок нижчий');
  d.press('Таблиця знаків');
  same(d.it().a[3], h, 'ще раз — прибрано');
  var wide = d.it().a[2] - d.it().a[0];
  d.b.cssH = 300; d.press('Таблиця знаків');
  ok(d.it().a[2] - d.it().a[0] < wide && d.ratio() && d.it().a[3] - d.it().a[1] <= Math.max(h - d.it().a[1], 240) + 1, 'вищий за екран — зменшується цілком');
  d.press('Таблиця знаків');
  same([Math.round(d.it().a[2] - d.it().a[0] - wide), 'fw' in d.it()].join(), '0,false', 'знову влазить — як був');
  d.press('Пробна точка');
  same([typeof d.it().pr, d.it().pr < -2].join(), 'number,true', 'пробна точка — у першому проміжку');
  d.press('Пробна точка');
  same('pr' in d.it(), false, 'і прибрана без сліду');
  d.press('Графік поруч');
  var g = d.b.items().filter(function (x) { return x.t === 'f'; });
  same([g.length, g[0].ex].join(), '1,(x + 2)²(x − 1)/(x − 3)', 'графік лівої частини');
});

scenario('Пробну точку ведуть рукою — учень бачить те саме', async function () {
  var d = desk(), sent = [];
  d.b.opts.onRoll = function (m) { sent.push(m); };
  d.act('board-iv');
  d.press('Пробна точка');
  var a = d.it().a.join();
  d.lead([d.at(d.it().pr), d.at(0), d.at(2)]);
  same([d.it().pr, d.it().a.join() === a].join(), '2,true', 'прийшла на 2, малюнок стоїть');
  ok(/x = 2: /.test(d.said().join()), 'значення написано: ' + d.said().filter(function (s) { return /x = 2/.test(s); }));
  await d.w.wait(200);
  ok(sent.length && sent[sent.length - 1].pr === 2, 'учневі поїхало: ' + JSON.stringify(sent[sent.length - 1]));
  d.b.showRoll({ sl: d.b.slide.id, id: d.it().id, pr: 5 });
  same(d.it().pr, 5, 'і в учня точка стає туди');
  d.b.showRoll({ sl: d.b.slide.id, id: d.it().id, pr: 'x' });
  same(d.it().pr, 5, 'зіпсоване — ні');
  d.b.undo();
  ok(d.it().pr < -2, 'крок назад — точка там, звідки повели');
  d.b.clearSelection();
  var was = d.it().a.slice();
  d.lead([[d.at(-2)[0], d.at(-2)[1] + 90], [d.at(-2)[0] + 40, d.at(-2)[1] + 90]]);
  ok(d.it().a[0] > was[0], 'взяли не за точку — їде весь малюнок');
});

scenario('З панелі «Графік» — для нерівності з однією літерою', function () {
  var d = desk();
  d.act('board-graph');
  d.b.addGraph(['x^2-4 > 0', 'y > x']);
  ok(D.button(d.graph, 'Метод інтервалів'), 'є кнопка');
  d.act('board-graph-iv');
  same([d.it().ex, d.ans(), d.open(), d.graph.hidden].join(' | '), 'x^2-4 > 0 | x ∈ (−∞; −2) ∪ (2; +∞) | true | true', 'той самий рядок — методом інтервалів, панель помінялась');
  d = desk();
  d.act('board-graph');
  d.b.addGraph(['x^2']);
  ok(!/Метод інтервалів/.test(d.graph.textContent), 'звичайному графіку — ні');
});

scenario('Розпізнане з картинки', function () {
  var I = desk().w.screen.Intervals;
  function read(tex) { return I.inBlocks([{ kind: 'text', tex: 'Розвʼяжіть нерівність.' }, { kind: 'math', tex: tex }]); }
  ok(/^x ∈ \(−∞; −2\) ∪ \[1; \+∞\)$/.test(I.of(read('\\frac{x-1}{x+2} \\geq 0')).ans), 'дріб із LaTeX: ' + read('\\frac{x-1}{x+2} \\geq 0'));
  same(read('x^2 + y^2 = 4') + read('x = 5'), '', 'рівняння — не сюди');
});

scenario('Шрифт формул доїхав пізніше — дошка перемальовується, закрита — вже ні', function () {
  var S = T.desk().w.screen, on = [], n = 0;
  S.document.fonts = { addEventListener: function (t, f) { if (t === 'loadingdone') on.push(f); }, removeEventListener: function (t, f) { on = on.filter(function (x) { return x !== f; }); } };
  var b = new S.Board(S.document.createElement('canvas'), {});
  b.render = function () { n++; };
  on.forEach(function (f) { f(); });
  same(n, 1, 'перемальовано');
  b.destroy();
  same(on.length, 0, 'і після закриття не слухає');
});

scenario('Порожнє, зіпсоване, чуже', function () {
  var d = desk();
  d.act('board-iv');
  d.b.setIntervals(d.it(), { ex: 'x^2 = 4' });
  ok(/нерівність/.test(d.said().join(' ')), 'не нерівність — на дошці написано, що не так');
  [{ a: [0, 0, 0, 0] }, { ex: undefined }, { pr: 'x' }, { st: 99 }, { w: 'x' }].forEach(function (p) {
    var it = Object.assign({}, d.it(), { ex: 'x>1' }, p);
    d.said(it);
    ok(true, 'не падає: ' + JSON.stringify(p));
  });
  d.b.readOnly = true;
  same(d.b.addIntervals('x > 1'), null, 'лише дивитися — нічого не ставиться');
});

T.run && T.run();
