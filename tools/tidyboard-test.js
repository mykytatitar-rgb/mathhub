/* Рівна фігура на дошці: притримали перо — намальоване стало рівним; «За точками» — дотик за дотиком.

   Запуск:  node tools/tidyboard-test.js

   Сама геометрія — tools/tidy-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

function ev(x, y, kind, id) { return { pointerId: id || 1, pointerType: kind || 'pen', button: 0, clientX: x, clientY: y, preventDefault: function () {} }; }
/* Провести пером через точки, по 5 px; перо лишається на склі. */
function drag(d, P, kind) {
  d.b.setTool('pen');
  d.b._pointerDown(ev(P[0][0], P[0][1], kind));
  for (var i = 1; i < P.length; i++) {
    var a = P[i - 1], b = P[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5);
    for (var k = 1; k <= n; k++) d.b._pointerMove(ev(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, kind));
  }
  return P[P.length - 1];
}
function up(d, p, kind) { d.b._pointerUp(ev(p[0], p[1], kind)); }
function tap(d, x, y, kind) { d.b._pointerDown(ev(x, y, kind || 'mouse')); d.b._pointerUp(ev(x, y, kind || 'mouse')); }
function kinds(d) { return d.b.items().map(function (x) { return x.t + (x.sh ? ':' + x.sh : ''); }).join(' '); }
var BOX = [[200, 100], [404, 108], [400, 304], [196, 300], [201, 104]];

scenario('Притримали перо в кінці — фігура рівна; не притримали — штрих як був', async function () {
  var d = T.desk(), end = drag(d, BOX);
  await d.w.wait(300);
  up(d, end);
  same(kinds(d), 'p', 'підняли одразу — лишилось написане');
  d.b.undo();
  end = drag(d, BOX);
  await d.w.wait(700);
  d.b._pointerMove(ev(260, 180));
  up(d, [260, 180]);
  same(kinds(d), 'g:square', 'притримали — квадрат, і рух після того його вже не псує');
  var it = d.b.items()[0];
  ok(Math.abs((it.a[2] - it.a[0]) - (it.a[3] - it.a[1])) < 0.2, 'сторони рівні');
  same([it.c, it.w].join(), [d.b.color, d.b.width].join(), 'колір і товщина — пера');
  same(d.b.tool, 'pen', 'перо лишається в руці — можна писати далі');
  d.b.undo();
  same(kinds(d), 'p', 'крок назад — намальоване рукою, якщо рівняти не хотіли');
  d.b.undo();
  same(kinds(d), '', 'ще крок — нічого');
  d.b.redo(); d.b.redo();
  same(kinds(d), 'g:square', 'і вперед — знову рівна');
});

scenario('Рівні риски: дріб рівний, щойно підняли перо', function () {
  var d = T.desk();
  function draw(P) { up(d, drag(d, P)); return d.b.items()[d.b.items().length - 1]; }
  function level(it) { return it.d.every(function (v, i) { return i % 2 === 0 || v === it.d[1]; }); }
  same(d.b.evenLines, true, 'у кабінеті увімкнено з першої хвилини');
  d.b.evenLines = false;
  ok(!level(draw([[300, 300], [360, 312], [430, 316]])), 'вимкнено — лишається, як провели');
  d.b.undo();
  d.b.evenLines = true;
  draw([[310, 240], [330, 280], [350, 240]]);
  draw([[370, 240], [390, 280], [420, 240]]);
  var it = draw([[300, 300], [360, 312], [430, 330]]);
  ok(it.t === 'p' && level(it), 'риска під чисельником — горизонтальна, і це звичайний штрих');
  same([it.c, it.w].join(), [d.b.color, d.b.width].join(), 'колір і товщина — пера');
  d.b.undo();
  same(d.b.items().length, 2, 'один крок назад прибирає риску цілком');
  var v = draw([[500, 200], [520, 260], [560, 200], [600, 260]]), Y = v.d.filter(function (q, i) { return i % 2; });
  ok(Math.max.apply(0, Y) - Math.min.apply(0, Y) > 50, 'літера лишається літерою');
});

scenario('Зупинились і повели далі — рівняти зарано; підняли — тим паче', async function () {
  var d = T.desk(), end = drag(d, BOX);
  await d.w.wait(300);
  d.b._pointerMove(ev(206, 112));
  await d.w.wait(350);
  up(d, [206, 112]);
  same(kinds(d), 'p', 'дві короткі зупинки — не притримування');
  await d.w.wait(400);
  same(kinds(d) + (d.b.items()[0].as ? ' as' : ''), 'p', 'і вже написане само не рівняється');
});

scenario('Перо на місці трохи тремтить — це теж «притримав»', async function () {
  var d = T.desk(), end = drag(d, BOX);
  for (var i = 0; i < 8; i++) { await d.w.wait(100); d.b._pointerMove(ev(end[0] + (i % 2) * 2, end[1] - (i % 3))); }
  up(d, end);
  same(kinds(d), 'g:square', 'тремтіння не заважає');
});

scenario('Літеру, хвилю й кут притримування не чіпає', async function () {
  var d = T.desk(), end = drag(d, [[200, 100], [300, 100], [300, 260]]);
  await d.w.wait(900);
  up(d, end);
  same(kinds(d), 'p', 'розімкнутий кут лишився написаним');
  end = drag(d, [[100, 400], [350, 405]]);
  await d.w.wait(900);
  up(d, end);
  var l = d.b.items()[1];
  same(kinds(d) + ' ' + (l.a[1] === l.a[3]), 'p l true', 'а риска стала рівною лінією');
});

scenario('За точками: дотик — вершина, перша ще раз — фігура', function () {
  var d = T.desk();
  d.b.setTool('poly');
  tap(d, 200, 400); tap(d, 402, 404); tap(d, 398, 206); tap(d, 205, 196);
  same(kinds(d), '', 'поки не замкнено — на дошці нічого');
  tap(d, 206, 394);
  same(kinds(d), 'g:square', 'замкнули — квадрат, хоч торкались приблизно');
  same([d.b.tool, d.b.selection.length].join(), 'select,1', 'фігура в рамці: далі її підписують');
  same(d.b.namesOf(d.b.items()[0]).join(''), 'ABCD', 'і вершини мають назви');
  d.b.undo();
  same(kinds(d), '', 'один крок назад прибирає її всю');
});

scenario('За точками: двічі в те саме місце — теж готово; крок назад світиться одразу', function () {
  var d = T.desk(), undo = {};
  d.w.screen.document.querySelectorAll = function (sel) { return sel === '[data-act="board-undo"]' ? [undo] : []; };
  d.b.setTool('poly');
  tap(d, 200, 400);
  same(undo.disabled, false, 'є вершина — її можна зняти');
  tap(d, 460, 400); tap(d, 330, 170); tap(d, 332, 171);
  same(d.b.items().length && d.b.items()[0].pts.length, 3, 'трикутник, а не чотирикутник із вершиною на вершині');
});

scenario('За точками: крок назад знімає вершину, Esc — усе, Enter замикає', function () {
  var d = T.desk();
  d.b.setTool('poly');
  tap(d, 200, 400); tap(d, 450, 400); tap(d, 640, 260);
  ok(d.b.canUndo(), 'крок назад доступний');
  d.w.key('KeyZ', 'z', { ctrlKey: true });
  tap(d, 300, 250);
  d.w.key('Enter', 'Enter');
  var it = d.b.items()[0];
  same(it && it.pts.length, 3, 'трикутник: зайву вершину знято');
  var P = d.w.screen.Board.shapePoints(it);
  ok(P.every(function (p) { return p[0] < 460; }), 'і саме ту, що поставили останньою');
  d.b.setTool('poly');
  tap(d, 100, 100); tap(d, 150, 100);
  d.w.key('Escape', 'Escape');
  tap(d, 500, 500); tap(d, 600, 500); tap(d, 600, 600); tap(d, 500, 500);
  same(d.b.items().length, 2, 'Esc прибрав недомальоване, далі — нова фігура');
  d.b.setTool('poly');
  tap(d, 100, 100); tap(d, 150, 100);
  d.b.setTool('pen'); d.b.setTool('poly');
  d.w.key('Enter', 'Enter');
  same(d.b.items().length, 2, 'взяли інший інструмент — недомальоване не повертається');
});

scenario('За точками: вершина чіпляється до того, що вже намальовано', function () {
  var d = T.desk();
  d.b.items().push({ t: 'g', id: 'sq', sh: 'square', a: [300, 200, 500, 400], c: '#000', w: 3 });
  d.b.setTool('poly');
  tap(d, 306, 394); tap(d, 494, 396); tap(d, 404, 60); tap(d, 304, 396);
  var P = d.w.screen.Board.shapePoints(d.b.items()[1]).map(function (p) { return p.map(Math.round).join(); });
  ok(P.indexOf('300,400') >= 0 && P.indexOf('500,400') >= 0, 'основа — рівно на вершинах квадрата');
});

scenario('Пальцем вершина стає, коли його піднято, а масштаб двома пальцями нічого не ставить', function () {
  var d = T.desk();
  d.b.setTool('poly');
  d.b._pointerDown(ev(200, 400, 'touch', 5));
  d.b._pointerDown(ev(400, 300, 'touch', 6));
  d.b._pointerUp(ev(200, 400, 'touch', 5)); d.b._pointerUp(ev(400, 300, 'touch', 6));
  ok(!d.b.canUndo(), 'масштаб — не вершина');
  [[200, 400], [400, 400], [400, 250], [200, 400]].forEach(function (p) { tap(d, p[0], p[1], 'touch'); });
  same(kinds(d), 'g:tri-right', 'а дотики — фігура');
});

T.run();
