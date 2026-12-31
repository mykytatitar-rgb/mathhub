/* Таблиця значень під графіком: які x обрано, що написано, де вона стоїть (share/engine/valtable.js).

   Запуск:  node tools/valtable-test.js */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/* Дошка з графіком: write(формула), press(кнопка), table() — «x: … | y: …» з таблиці, seen() — що намальовано. */
function desk(ex) {
  var d = T.desk(), Board = d.w.screen.Board;
  d.w.V.boardActions['board-graph']();
  d.write = function (i, s) { var f = d.graph.querySelectorAll('[data-gex]')[i]; D.type(f, s); D.key(f, 'Enter'); };
  d.press = function (label) { D.click(D.button(d.graph, label)); };
  d.it = function () { return d.b.items().filter(function (x) { return x.t === 'f'; }).pop(); };
  d.field = function () { return d.graph.querySelector('[data-gtabx]'); };
  d.table = function () {
    var M = d.w.screen.ValTable.of(d.it());
    return M && ['x: ' + M.xs.join(' ')].concat(M.rows.map(function (r) { return r.n + ': ' + r.ys.join(' '); })).join(' | ');
  };
  d.drawn = function () {
    var log = [], ctx = new Proxy({ font: '16px x' }, { get: function (t, k) {
      if (k in t) return t[k];
      return function () { log.push([k].concat([].slice.call(arguments))); return k === 'measureText' ? { width: String(arguments[0]).length * 8 } : undefined; };
    } });
    Board.drawItem(ctx, d.it(), 1);
    return log;
  };
  d.under = function () { var low = d.it().a[3]; return d.drawn().filter(function (c) { return c[0] === 'fillText' && c[3] > low; }).map(function (c) { return c[1]; }); };
  if (ex) d.write(0, ex);
  return d;
}

scenario('Один дотик — таблиця: x зручні для рук, а не поспіль', function () {
  [['x^2', 'x: −3 −2 −1 0 1 2 3 | y: 9 4 1 0 1 4 9'],
    ['2x+1', 'x: −3 −2 −1 0 1 2 3 | y: −5 −3 −1 1 3 5 7'],
    ['(x-5)^2', 'x: 2 3 4 5 6 7 8 | y: 9 4 1 0 1 4 9'],
    ['0,5x', 'x: −3 −2 −1 0 1 2 3 | y: −1,5 −1 −0,5 0 0,5 1 1,5'],
    ['1/x', 'x: −3 −2 −1 1 2 3 | y: −1/3 −1/2 −1 1 1/2 1/3'],
    ['√x', 'x: 0 1 4 9 16 25 36 | y: 0 1 2 3 4 5 6'],
    ['log_2(x)', 'x: 1/8 1/4 1/2 1 2 4 8 | y: −3 −2 −1 0 1 2 3'],
    ['sin x', 'x: 0 π/6 π/4 π/3 π/2 π 3π/2 | y: 0 1/2 √2/2 √3/2 1 0 −1']
  ].forEach(function (c) {
    var d = desk(c[0]);
    d.press('Таблиця');
    same(d.table(), c[1], c[0]);
  });
  var d = desk('e^x');
  d.press('Таблиця');
  same(d.table().split(' | ')[0].split(' ').length, 8, 'круглих немає — цілі, а значення заокруглені: ' + d.table());
});

scenario('Таблиця стоїть під рамкою й належить графіку', function () {
  var d = desk('x^2'), B = d.w.screen.Board, bare = B.itemBounds(d.it());
  same(d.under().length, 0, 'без кнопки — нічого під рамкою');
  d.press('Таблиця');
  var b = B.itemBounds(d.it());
  ok(b.y2 > bare.y2 + 20 && b.x1 === bare.x1 && b.x2 === bare.x2 && b.y1 === bare.y1, 'межі виросли лише вниз');
  same(d.under().slice(0, 9).join(' '), 'x −3 −2 −1 0 1 2 3 y', 'на дошці — рядок x, далі y');
  var dots = d.drawn().filter(function (c) { return c[0] === 'arc'; }).length;
  ok(dots >= 5, 'точки таблиці — на кривій: ' + dots);
  D.type(d.field(), '0; 1; 4; 50');
  var a = d.it().a;
  ok(d.drawn().filter(function (c) { return c[0] === 'arc'; }).every(function (c) { return c[1] >= a[0] && c[1] <= a[2] && c[2] >= a[1] && c[2] <= a[3]; }), 'точки поза рамкою не малюються');
  D.type(d.field(), '');
  b = B.itemBounds(d.it());
  d.b.clearSelection();
  ok(d.b._hitTest((b.x1 + b.x2) / 2, b.y2 - 4) === d.it(), 'торкнулись таблиці — узяли графік');
  d.b.setSelection([d.it()]);
  d.press('Таблиця');
  same([d.table(), d.under().length].join(), ',0', 'ще раз — немає');
});

scenario('Сховати y — рахує учень; свої x; друга функція — свій рядок', function () {
  var d = desk('x^2');
  d.press('Таблиця');
  d.press('Сховати y');
  same(d.under().join(' '), 'x −3 −2 −1 0 1 2 3 y', 'x є, а клітинки y порожні');
  ok(!d.drawn().some(function (c) { return c[0] === 'arc'; }), 'і точки не підказують');
  d.press('Сховати y');
  D.type(d.field(), '-1; 0; 1/2; 2');
  same(d.table(), 'x: −1 0 0,5 2 | y: 1 0 1/4 4', 'свої x, дріб — теж');
  D.type(d.field(), '-1; 0; ');
  same(d.table(), 'x: −1 0 | y: 1 0', 'недописане не заважає');
  D.type(d.field(), '');
  same(d.table(), 'x: −3 −2 −1 0 1 2 3 | y: 9 4 1 0 1 4 9', 'стерли — підібралися самі');
  d.write(1, 'g(x) = 2x');
  same(d.table(), 'x: −3 −2 −1 0 1 2 3 | y: 9 4 1 0 1 4 9 | g(x): −6 −4 −2 0 2 4 6', 'друга функція — ще рядок');
  D.type(d.graph.querySelectorAll('[data-gex]')[0], '√(x-1)');
  ok(/^x: 1 2 5 10/.test(d.table()), 'змінили формулу — і таблиця інша: ' + d.table());
  ok(/ — /.test((D.type(d.field(), '0; 1; 2'), d.table()) + ' '), 'де функції немає — риска: ' + d.table());
});

scenario('Таблиця — лише там, де є функція', function () {
  var d = desk('x^2+y^2 = 9');
  same(!!D.button(d.graph, 'Таблиця'), false, 'у кола таблиці немає');
  d = desk('a*x');
  d.press('Таблиця');
  var was = d.table();
  d.b.setParam(d.it(), 'a', 3);
  ok(d.table() !== was && /y: −9 −6 −3 0 3 6 9/.test(d.table()), 'повели a — значення інші: ' + d.table());
});

T.run();
