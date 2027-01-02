/* Розгортка на дошці: один дотик, дорога наживо, спинитись посередині, назад — туди ж, де тіло стояло.

   Запуск:  node tools/unfoldboard-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js. Сама геометрія — tools/unfold-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/* Дошка з одним виділеним тілом; play(мс) — минає час; frame — яким його видно цієї миті; grip — повзунок розгортки. */
function desk(o) {
  var d = T.desk(), S = d.w.screen, q = [];
  S.requestAnimationFrame = function (fn) { q.push(fn); return q.length; };
  d.b._raf = null;
  d.w.part('.board-tools').getBoundingClientRect = function () { return { left: 16, right: 84, width: 68, height: 434 }; };   // інструменти — зліва
  d.flush = function () { q.splice(0).forEach(function (fn) { fn(); }); };
  d.play = async function (ms) { for (; ms > 0; ms -= 20) { await d.w.wait(20); d.flush(); } };
  d.it = Object.assign({ id: 's1', t: 's', k: 'cube', yaw: 28, pitch: 22, a: [300, 200, 480, 380], c: '#0D2149', w: 3, lb: 1, hid: 1 }, o);
  d.b.items().push(d.it);
  d.b.setTool('select'); d.b.setSelection([d.it]);
  d.now = function () { return d.b.items().filter(function (x) { return x.id === 's1'; })[0]; };
  d.btn = function () { return d.bar.querySelectorAll('button').filter(function (b) { return b.getAttribute('data-act') === 'board-unfold'; })[0]; };
  d.press = function () { d.w.V.boardActions[d.btn().getAttribute('data-act')](); };
  d.frame = function () { return S.Board.solidFrame(d.b._spun(d.now())); };
  d.size = function () { return d.frame().fit.k; };
  d.ev = function (p) { return { pointerId: 7, button: 0, clientX: p[0], clientY: p[1], preventDefault: function () {} }; };
  d.lead = function (pts) {
    d.b._pointerDown(d.ev(pts[0]));
    pts.slice(1).forEach(function (p) { d.b._pointerMove(d.ev(p)); });
    d.b._pointerUp(d.ev(pts[pts.length - 1]));
  };
  d.grip = function () { var h = d.b._handles().filter(function (x) { return x.id === 'unf'; })[0], s = h && d.b.toScreen(h.x, h.y); return h && { p: [s.x, s.y], track: h.track }; };
  return d;
}
function r1(a) { return a.map(function (x) { return Math.round(x); }).join(); }

scenario('Один дотик — розгорнуто, другий — складено туди ж', async function () {
  var d = desk(), was = d.it.a.join(), k = d.size();
  same(d.btn().getAttribute('title'), 'Розгорнути на площину', 'кнопка — над виділеним тілом');
  d.press();
  same(d.now().un, 1, 'записано одразу');
  var a = d.now().a;
  ok(a[0] >= 84 && a[1] >= 0 && a[2] <= 1000 && a[3] <= 700, 'уся на екрані, не під інструментами: ' + r1(a));
  await d.play(2500);
  ok(Math.abs(d.size() - k) < 0.5, 'грані того самого розміру, що й були: ' + d.size().toFixed(1) + ' і ' + k.toFixed(1));
  same(d.btn().getAttribute('title'), 'Скласти назад', 'та сама кнопка тепер складає');
  d.press();
  same([d.now().un, d.now().ua].join(), ',', 'сліду не лишається');
  same(d.now().a.join(), was, 'і рамка — точнісінько та');
});

scenario('Дорогу видно: грані йдуть, а не стрибають', async function () {
  var d = desk(), seen = [], x0 = d.frame().fit;
  d.press();
  d.b.render(); d.flush();
  var f = d.frame();
  ok((f.un || 0) < 0.05 && Math.abs(f.fit.k - x0.k) < 0.5 && Math.abs(f.fit.offX - x0.offX) < 8 && Math.abs(f.fit.offY - x0.offY) < 8, 'перший кадр — там, де стояло тіло');
  for (var i = 0; i < 7; i++) { await d.play(200); seen.push(Math.round((d.frame().un || 0) * 100)); }
  ok(seen[0] > 0 && seen[1] > seen[0] && seen[2] > seen[1] && seen[2] < 100 && seen[6] === 100, 'відсотків: ' + seen.join(' → '));
  d.press(); await d.play(300);
  ok(d.frame().un < 1 && d.frame().un > 0, 'назад — теж дорогою');
  await d.play(1500);
  ok(!d.frame().un && !d.frame().faces, 'і знову звичайне тіло');
});

scenario('Крок назад — один', function () {
  var d = desk(), was = JSON.stringify(d.it);
  d.press(); d.b.undo();
  same(JSON.stringify(d.now()), was, 'тіло, яким було');
  d.b.redo();
  same(d.now().un, 1, 'крок уперед — знову розгорнуте');
});

scenario('Можна спинитись посередині: маркер під розгорткою', async function () {
  var d = desk(), sent = [];
  ok(!d.grip(), 'поки складене — зайвого маркера немає');
  d.press(); await d.play(2000);
  d.b.opts.onRoll = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  same(d.b._handles().map(function (h) { return h.id; }).join(), 'nw,ne,se,sw,unf', 'кути й один повзунок: вершини й обертання — лише в складеного');
  var g = d.grip(), k = d.size(), a = d.now().a.join(), mid = (g.track[0] + g.track[1]) / 2;
  same(Math.round(g.p[0]), Math.round(g.track[1]), 'розгорнуте — праворуч');
  d.lead([g.p, [g.p[0] - 20, g.p[1]], [mid, g.p[1] + 9]]);
  ok(Math.abs(d.now().un - 0.5) < 0.02, 'до половини: ' + d.now().un);
  ok(d.size() === k && d.now().a.join() === a, 'розмір граней за дорогу не міняється');
  await d.play(200);
  ok(sent.length && Math.abs(sent[sent.length - 1].un - 0.5) < 0.02 && sent[sent.length - 1].from == null, 'учень бачить те саме положення');
  g = d.grip(); d.lead([g.p, [g.track[1] + 40, g.p[1]]]);
  same(d.now().un, 1, 'до кінця — рівно розгорнуте, далі нікуди');
  g = d.grip(); d.lead([g.p, [g.track[0] - 40, g.p[1]]]);
  same([d.now().un, d.now().a.join()].join(' '), ' 300,200,480,380', 'до початку — складене, там, де стояло');
});

scenario('Розгортку пересунули чи збільшили — складається поруч із нею', function () {
  var d = desk();
  d.press();
  var a = d.now().a;
  d.now().a = [a[0] + 50, a[1] + 30, a[2] + 50, a[3] + 30]; d.press();
  same(r1(d.now().a), '350,230,530,410', 'пересунуте — пересунуте й тіло');
  d = desk(); d.press(); a = d.now().a;
  d.now().a = [a[0], a[1], a[0] + (a[2] - a[0]) * 2, a[1] + (a[3] - a[1]) * 2]; d.press();
  a = d.now().a;
  same(r1([a[2] - a[0], a[3] - a[1]]), '360,360', 'удвічі більше — удвічі більше');
});

scenario('Велике тіло: розгортка меншає, щоб увійти в екран', async function () {
  var d = desk({ a: [200, 60, 760, 640] }), k = d.size();
  d.press(); await d.play(2500);
  var a = d.now().a;
  ok(a[0] >= 84 && a[1] >= 0 && a[2] <= 1000 && a[3] <= 700 && d.size() < k, 'рамка ' + r1(a));
  d.press();
  same(d.now().a.join(), '200,60,760,640', 'а складається до свого розміру');
});

scenario('Тіло біля краю: розгортка не ховається ні під інструменти, ні за край', function () {
  [[90, 70, 210, 190], [860, 60, 990, 190], [90, 560, 210, 680], [860, 560, 990, 690]].forEach(function (at) {
    var d = desk({ a: at });
    d.press();
    var a = d.now().a;
    ok(a[0] >= 84 && a[1] >= 48 && a[2] <= 1000 && a[3] <= 700 - 26, 'з ' + at + ' — у ' + r1(a));
  });
});

scenario('Кому розгортки немає — тому й кнопки', function () {
  ok(!desk({ k: 'sphere' }).btn(), 'куля');
  ok(!desk({ mv: { 6: [1.4, 1, 1] } }).btn(), 'зрушена вершина: грані вже не плоскі');
  ok(desk({ k: 'cyl' }).btn() && desk({ k: 'cone' }).btn() && desk({ k: 'pyr4' }).btn(), 'циліндр, конус, піраміда — є');
  var d = desk({ k: 'sphere', un: 1 });
  ok(d.frame() && !d.frame().faces, 'зіпсоване «розгорнута куля» малюється кулею');
  d = desk({ un: 'сміття' });
  ok(d.frame() && !d.frame().faces, 'і сміття замість числа — звичайним кубом');
});

scenario('Інше тіло замість розгорнутого — складене', async function () {
  var d = desk();
  d.press(); await d.play(2000);
  var shown;
  d.w.screen.C.modal = function (o) { shown = o; };
  d.w.V.boardActions['board-solid']();
  d.w.screen.C.readForm = function () { return { yaw: 0, pitch: 22, lb: 1, hid: 1 }; };
  shown.buttons[1].onClick({ getAttribute: function () { return 'sphere'; } });
  same(d.now().k, 'sphere', 'обрали кулю');
  same([d.now().un, d.now().a.join()].join(' '), ' 300,200,480,380', 'рамка — знову тіла, а не хреста');
});

scenario('Учень бачить ту саму дорогу', async function () {
  var d = desk(), S = d.w.screen, sent = [], copy = JSON.parse(JSON.stringify(d.it));
  d.b.opts.onRoll = function (m) { sent.push(JSON.stringify(m)); };
  d.press();
  same(sent.length, 1, 'одне повідомлення на всю дорогу');
  var s = new S.Board(S.document.createElement('canvas'), {}), seen = [];
  s.cssW = 1000; s.cssH = 700; s.scale = 1; s.cam = { x: 0, y: 0 };
  s.setSlide({ id: d.b.slide.id, items: [copy] }, true);
  s.showRoll(JSON.parse(sent[0]));
  function un() { return S.Board.solidFrame(s._spun(s.items()[0])).un || 0; }
  for (var i = 0; i < 6; i++) { seen.push(Math.round(un() * 100)); await d.play(300); }
  ok(seen[0] < 5 && seen[1] > seen[0] && seen[2] > seen[1] && seen[5] === 100, 'відсотків: ' + seen.join(' → '));
  same(s.items()[0].a.join(), d.now().a.join(), 'і рамка та сама');
  [{ un: 'x' }, { un: null }, {}].forEach(function (m) { s.showRoll(Object.assign({ sl: d.b.slide.id, id: 's1' }, m)); });
  same(s.items()[0].un, 1, 'порожнє й зіпсоване — повз');
  s.showRoll({ sl: d.b.slide.id, id: 's1', un: 0.5, a: [1, 2, 'x', 4] });
  same([s.items()[0].un, s.items()[0].a.join()].join(' '), '0.5 ' + d.now().a.join(), 'положення взято, зіпсовану рамку — ні');
});

scenario('На кресленні: грані залито, згини пунктиром, основи темніші', async function () {
  var d = desk();
  d.press(); await d.play(2000);
  var f = d.frame();
  same([f.faces.length, f.faces.filter(function (x) { return x.base; }).length, f.hidden.length, f.visible.length].join(), '6,2,5,14', 'шість граней, пʼять згинів, чотирнадцять розрізів');
  var fills = [], dash = [], ctx = d.b.ctx, fill = ctx.fill, sd = ctx.setLineDash;
  ctx.fill = function () { fills.push(Math.round(ctx.globalAlpha * 100)); return fill && fill.apply(ctx, arguments); };
  ctx.setLineDash = function (x) { dash.push(x.length); return sd && sd.apply(ctx, arguments); };
  d.now().hid = 0;
  S_draw(d, ctx);
  ok(fills.length >= 6 && Math.max.apply(null, fills) > Math.min.apply(null, fills), 'заливка двох сил: ' + fills.slice(0, 6).join());
  ok(dash.indexOf(2) >= 0, 'згини видно, хоч «невидимі ребра» і вимкнено');
});
function S_draw(d, ctx, scale) { d.w.screen.Board.drawItem(ctx, d.now(), scale || 1); }

scenario('Літери — поруч із вершинами, а не на лініях, хоч яке тіло завбільшки', async function () {
  for (var c of [[[300, 200, 480, 380], 1], [[300, 200, 380, 280], 1], [[100, 20, 700, 620], 1], [[300, 200, 480, 380], 0.3]]) {
    var d = desk({ a: c[0] }), scale = c[1];
    d.press(); await d.play(2000);
    var f = d.frame(), lines = f.visible.concat(f.hidden), put = [], write = d.b.ctx.fillText;
    d.b.ctx.fillText = function (s, x, y) { put.push({ x: x, y: y }); return write && write.apply(this, arguments); };
    S_draw(d, d.b.ctx, scale);
    var least = Math.min.apply(null, put.map(function (l) {
      return Math.min.apply(null, lines.map(function (e) {
        var x = e[2] - e[0], y = e[3] - e[1], t = Math.max(0, Math.min(1, ((l.x - e[0]) * x + (l.y - e[1]) * y) / (x * x + y * y)));
        return Math.hypot(l.x - e[0] - x * t, l.y - e[1] - y * t);
      }));
    }));
    ok(put.length === 14 && least > 9 / Math.min(1, scale * 2), 'грань ' + Math.round(f.fit.k * 2) + ' px, масштаб ' + scale + ': до найближчої лінії ' + least.toFixed(1) + ' px');
  }
});

scenario('Щойно поставлене тіло — одразу виділене: кнопка вже перед очима', function () {
  var d = desk();
  d.b.setTool('solid'); d.b.solidKind = 'cyl';
  d.lead([[600, 200], [650, 250], [760, 380]]);
  var it = d.b.items()[d.b.items().length - 1];
  same([it.k, d.b.tool, d.b.selection[0] === it].join(), 'cyl,select,true', 'циліндр у рамці');
  ok(d.btn(), 'і «Розгорнути» — над ним');
});

T.run();
