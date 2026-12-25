/* Тригонометричне коло на дошці: один дотик ставить, рука веде точку, панель, стрілки, учень наживо, стара копія уроку.

   Запуск:  node tools/trigboard-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js. Саме малювання — tools/trig-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario, PI = Math.PI;

var NAMES = 'sin cos tg ctg sec cosec arcsin arccos arctg arcctg sinh cosh';
function deg(it) { return Math.round(it.th * 1800 / PI) / 10; }

/** Напис на кнопці чи в рядку; дріб — a/b. */
function read(k) {
  if (typeof k === 'string') return k;
  if (k.classList.contains('mf-frac')) return read(k.kids[0]) + '/' + read(k.kids[1]);
  return k.kids.map(read).join('');
}

/* Дошка: ev — подія вказівника, lead — натиснути, повести через точки й відпустити; play(мс) — минає час, кадри малюються;
   seen — кут на останньому намальованому колі, frames — скільки разів його малювали, drawn — самі ті кути. */
function desk() {
  var d = T.desk(), S = d.w.screen, q = [], paint = S.Trig.draw;
  S.requestAnimationFrame = function (fn) { q.push(fn); return q.length; };
  d.b._raf = null;
  d.rail = { left: 16, right: 84, width: 68, height: 434 };                      // інструменти — стовпчиком зліва
  d.w.part('.board-tools').getBoundingClientRect = function () { return d.rail; };
  d.frames = 0; d.drawn = [];
  S.Trig.draw = function (ctx, it, scale) { d.frames++; d.last = deg(it); d.drawn.push(d.last); return paint(ctx, it, scale); };
  d.flush = function () { q.splice(0).forEach(function (fn) { fn(); }); q.splice(0).forEach(function (fn) { fn(); }); };
  d.play = async function (ms) { for (; ms > 0; ms -= 20) { await d.w.wait(20); q.splice(0).forEach(function (fn) { fn(); }); } };
  d.seen = function () { d.b.render(); d.flush(); return d.last; };
  d.ev = function (p, o) { return Object.assign({ pointerId: 7, button: 0, clientX: p[0], clientY: p[1], preventDefault: function () {} }, o); };
  d.lead = function (pts, o) {
    d.b._pointerDown(d.ev(pts[0], o));
    pts.slice(1).forEach(function (p) { d.b._pointerMove(d.ev(p, o)); });
    d.b._pointerUp(d.ev(pts[pts.length - 1], o));
  };
  d.put = function () { d.w.V.boardActions['board-trig'](); d.flush(); return d.it(); };
  d.it = function () { return d.b.items().filter(function (x) { return x.t === 'u'; }).pop(); };
  /** Точка кола на куті g (градуси), на k радіусів від центра, — де вона на екрані. */
  d.at = function (g, k) {
    var L = S.Trig.layout(d.it()), t = g * PI / 180, p = d.b.toScreen(L.cx + (k || 1) * L.R * Math.cos(t), L.cy - (k || 1) * L.R * Math.sin(t));
    return [p.x, p.y];
  };
  d.open = function () { return !d.trig.hidden; };
  d.press = function (label) { D.click(D.button(d.trig, label)); };
  d.go = function (k) { D.click(d.trig.querySelector('[data-tgo="' + k * PI / 12 + '"]')); };
  d.on = function () { return d.trig.querySelectorAll('.graph-chip.is-on').map(read).join(' '); };
  d.chips = function () { return d.trig.querySelectorAll('.graph-chip').filter(function (b) { return !b.hidden; }).map(read).join(' '); };
  d.vals = function () { return d.trig.querySelectorAll('[data-tval]').map(read).join(' | '); };
  d.bars = function () { return d.bar.querySelectorAll('button').map(function (b) { return b.getAttribute('title'); }); };
  return d;
}

/* Слова власника 23.12: «веду точкою на колі, і вона автоматично поруч малює функцію». Прохання — усе за один дотик. */
scenario('Один дотик — коло з графіком синуса вже на дошці', function () {
  var d = desk(), it = d.put();
  same([it.fn.join(), it.gr, deg(it)].join(' '), 'sin 1 30', 'синус, графік поруч, точка на π/6');
  same([d.b.tool, d.b.selection.length, d.b.selection[0] === it, d.open()].join(), 'select,1,true,true', 'виділене, панель відкрита');
  ok(it.a[0] >= 84 && it.a[1] >= 60 && it.a[2] <= 1000 - 264 && it.a[3] <= 700, 'на екрані, не під інструментами й не під панеллю: ' + it.a);
  same(Math.round(100 * (it.a[2] - it.a[0]) / (it.a[3] - it.a[1])), 263, 'рамка 1000 : 380');
  ok(it.a[2] - it.a[0] > 600, 'і не дрібне: майже на все вільне місце');
  ok(d.b.slide.view, 'слайд памʼятає, куди дивились: телефон учня відкриє той самий шматок');
  var first = it.a.join(), second = d.put();
  ok(second !== it && (second.a[0] >= it.a[2] || second.a[1] >= it.a[3] || second.a[3] <= it.a[1] || second.a[2] <= it.a[0]), 'друге — не поверх першого');
  same([it.a.join(), d.open()].join(' '), first + ' true', 'а перше й панель — де були');
  d.b.undo(); d.b.undo();
  same([d.b.items().length, d.open()].join(), '0,false', 'два кроки назад — порожньо, і панелі показувати нічого');
  d.b.redo();
  same(d.b.items().length, 1, 'крок уперед — є');
  d.b.readOnly = true;
  same([d.b.addTrig(), d.b.items().length].join(), ',1', 'на дошці «лише дивитися» нічого не ставиться');
  same(new d.w.screen.Board(d.w.screen.document.createElement('canvas'), {}).addTrig(), null, 'слайда ще немає — нікуди й ставити');
  d = desk(); it = d.b.addTrig(); d.b.clearSelection();
  same([d.put() !== it, d.open(), d.b.items().length].join(), 'true,true,2', 'коло було на слайді ще до того, як відкрили дошку, — ставиться й друге');
});

scenario('Дошку наблизили чи віддалили — нове коло того самого розміру на екрані', function () {
  [0.5, 2].forEach(function (s) {
    var d = desk();
    d.b.scale = s;
    var it = d.put();
    ok(Math.abs((it.a[2] - it.a[0]) * s - 613) < 2, 'масштаб ' + s + ': ' + Math.round((it.a[2] - it.a[0]) * s) + ' px');      // 0,94 · (1000 − 84 − 264)
  });
});

scenario('Низьке й величезне вікно', function () {
  var d = desk(), a;
  d.b.cssH = 300; a = d.put().a;
  same(Math.round(a[3] - a[1]), 222, 'низьке — за висотою, і над рамкою ще є місце для панелі виділеного');     // 0,74 · 300
  d = desk(); d.b.cssW = 3000; d.b.cssH = 1500; a = d.put().a;
  same(Math.round(a[2] - a[0]), 1200, 'величезне — не на весь екран');
});

/* Вузьке вікно: інструменти лежать смугою знизу, панель лягає поверх дошки — вона сховала б саме коло, яке щойно поставили. */
scenario('Вузьке вікно — коло на всю ширину, панель сама не відкривається', function () {
  var d = desk();
  d.w.screen.innerWidth = 400; d.b.cssW = 400; d.rail = { left: 12, right: 388, width: 376, height: 58 };
  var it = d.put(), two;
  same([Math.round(it.a[2] - it.a[0]), d.open(), d.bars().indexOf('Тригонометричне коло') >= 0].join(), '376,false,true', 'на місці, а панель — кнопкою');
  d.w.V.boardActions['board-trig-panel']();
  same([d.open(), d.vals().slice(0, 7)].join(), 'true,t = π/6', 'відкрили');
  two = d.put();
  same([d.open(), Math.round(two.a[2] - two.a[0])].join(), 'true,376', 'друге: панель не закривається, а коло — теж на всю ширину');
});

scenario('Точку ведуть по колу — кут розгортається, малюнок стоїть', function () {
  var d = desk(), it = d.put(), a = it.a.join();
  d.lead([d.at(30), d.at(60), d.at(100, 1.4), d.at(120)]);
  same([deg(it), it.a.join() === a].join(), '120,true', 'до 2π/3, рамка на місці');
  d.flush(); d.b._pointerDown(d.ev(d.at(150))); d.flush();
  same(d.last, 150, 'натиснули й ще не ведуть — точка вже під рукою');
  d.b._pointerUp(d.ev(d.at(150))); d.b.undo(); d.b.undo();
  same(deg(d.it()), 30, 'два кроки назад — знову π/6');
  d.b.redo();
  same(deg(d.it()), 120, 'і крок уперед');
  d.lead([d.at(120), d.at(200), d.at(280), d.at(350), d.at(30)]);
  same(deg(d.it()), 390, 'через 2π — далі: 13π/6');
  d.lead([d.at(30), d.at(-60), d.at(-150), d.at(-240), d.at(-330), d.at(-390), d.at(-420)]);
  same(deg(d.it()), -60, 'назад через нуль — у відʼємні');
  d.lead([d.at(75)]);
  same(deg(d.it()), 75, 'торкнулись кола деінде — точка вже там');
  d.lead([d.at(270)]);
  same(deg(d.it()), 270, 'унизу — 3π/2, як там і підписано, а не −π/2');
  d.lead([d.at(80), d.at(100), d.at(120)]);
  same(deg(d.it()), 120, 'і веде далі звідти, без зайвого оберту');
  d.lead([d.at(120), d.at(200), d.at(290), d.at(10), d.at(75)]);
  same(deg(d.it()), 435, 'а ведуть — оберти рахуються');
  d.b.clearSelection(); d.lead([d.at(75), d.at(90)]);
  same([deg(d.it()), d.b.selection[0] === d.it()].join(), '450,true', 'не виділене — теж одразу слухається, і стає виділеним');
});

scenario('Прилипає до табличних кутів; з Alt — ні', function () {
  var d = desk(), it = d.put();
  d.lead([d.at(30), d.at(47)]);
  same(deg(it), 45, '47° — це π/4');
  d.lead([d.at(45), d.at(47)], { altKey: true });
  same(deg(it), 47, 'з Alt — рівно 47°');
  d.lead([d.at(62)], { altKey: true });
  same(deg(it), 62, 'і просто торкнулись з Alt — рівно 62°');
  d.b.scale = 4;
  d.lead([d.at(62), d.at(48)]);
  same(deg(it), 48, 'наблизили в 4 рази — між кутами можна стати й без Alt');
});

scenario('Точка графіка й вертикаль під нею — теж тягнуться', function () {
  var d = desk(), it = d.put(), S = d.w.screen;
  d.lead([d.at(30), d.at(90)]);
  var L = S.Trig.layout(it), x = L.sx(PI / 2), y = L.cy - L.R / 2;
  d.lead([[x, y], [x + L.R, y]], { altKey: true });
  same(Math.round((it.th - PI / 2) * 100) / 100, 1, 'на радіус праворуч — на радіан більше');
  x = L.sx(it.th);
  d.lead([[x, L.cy], [L.sx(2 * PI), L.cy], [L.sx(2 * PI) + L.R * PI / 2, L.cy], [L.sx(PI), L.cy]]);
  same(deg(it), 180, 'за край графіка й назад — точка там, де рука');
  d.lead([d.at(180), d.at(270), d.at(0), d.at(60)]);
  L = S.Trig.layout(it); x = L.sx(it.th);
  d.lead([[x, L.cy], [x - L.R * PI / 2, L.cy]]);
  same(deg(it), 330, 'другий оберт: вікно графіка поїхало слідом, а рука веде так само рівно — 420° − 90°');
});

scenario('Узяли не за точку — переноситься весь малюнок; Shift і кілька виділених — як завжди', function () {
  var d = desk(), it = d.put(), a = it.a.slice(), L = d.w.screen.Trig.layout(it);
  d.lead([[a[2] - 30, a[1] + 12], [a[2] + 20, a[1] + 32]]);
  same([it.a[0] - a[0], it.a[1] - a[1], deg(it)].map(Math.round).join(), '50,20,30', 'перенеслось на 50 і 20, кут той самий');
  var line = d.w.draw({ id: 'ln', t: 'l', c: '#000', w: 3, a: [900, 600, 950, 600] });
  d.b.setSelection([it, line]);
  d.lead([d.at(30), [d.at(30)[0], d.at(30)[1] + 40]]);
  same([deg(it), Math.round(line.a[1])].join(), '30,640', 'виділено двоє — їдуть разом');
  d.b.setSelection([line]);
  d.lead([d.at(30)], { shiftKey: true });
  same([d.b.selection.length, deg(it)].join(), '2,30', 'Shift — додати до виділених');
  ok(L.R > 60, 'коло — не крихітне: ' + Math.round(L.R));
});

scenario('Палець: захоплення щедріше, а другий палець — це масштаб', function () {
  var d = desk(), it = d.put(), R = d.w.screen.Trig.layout(it).R, near = 1 + 25 / R, t = { pointerType: 'touch' };
  d.lead([d.at(90, near), d.at(120)]);
  same(deg(it), 30, 'мишею за 25 px — уже не точка');
  d.b.undo(); it = d.it();
  d.lead([d.at(90, near), d.at(120)], t);
  same(deg(it), 120, 'пальцем — точка');
  d.b._pointerDown(d.ev(d.at(120), t)); d.b._pointerMove(d.ev(d.at(180), t));
  d.b._pointerDown(d.ev([600, 600], Object.assign({ pointerId: 8 }, t)));
  same(deg(d.it()), 120, 'другий палець — кут повернувся, масштабують');
  d.b._pointerUp(d.ev([600, 600], Object.assign({ pointerId: 8 }, t))); d.b._pointerUp(d.ev(d.at(180), t));
  same(deg(d.it()), 120, 'і лишився');
  d.b._coarse = false; d.b.scale = 0.5;
  d.lead([d.at(120, 1 + 30 / R), d.at(60)]);
  same(deg(d.it()), 60, 'дошку віддалили вдвічі — мишею за 15 px на екрані все ще беруть точку');
});

scenario('Вказівник підказує, за що можна взяти', function () {
  var d = desk(), it = d.put(), L = d.w.screen.Trig.layout(it);
  function over(p) { d.b._pointerMove(d.ev(p)); return d.b.canvas.style.cursor; }
  same([over(d.at(200)), over([L.sx(it.th), L.cy - 5]), over([it.a[2] - 60, it.a[1] + 5]), over([5, 690])].join(), 'pointer,pointer,move,default', 'коло, точка графіка, решта малюнка, порожнє місце');
});

scenario('Кути рамки — розмір, пропорції ті самі', function () {
  var d = desk(), it = d.put(), a = it.a.slice();
  d.lead([[a[2], a[3]], [a[2] + 100, a[3] + 5]]);
  same(Math.round(100 * (it.a[2] - it.a[0]) / (it.a[3] - it.a[1])), 263, 'потягнули вбік — висота за шириною');
  same([Math.round(it.a[2] - a[2]), it.a[0] - a[0], it.a[1] - a[1]].join(), '100,0,0', 'ширша на 100, протилежний кут стоїть');
  d.lead([[it.a[2], it.a[3]], [it.a[2] - 200, it.a[3]]], { shiftKey: true });
  same(Math.round(100 * (it.a[2] - it.a[0]) / (it.a[3] - it.a[1])), 263, 'і з Shift: овал — не коло');
  d.lead([[it.a[2], it.a[3]], [it.a[0] + 3, it.a[1] + 1], [a[2], a[3]]]);
  same(Math.round(100 * (it.a[2] - it.a[0]) / (it.a[3] - it.a[1])), 263, 'стиснули в крапку й розтягнули — ті самі');
  same(deg(it), 30, 'кут не змінився');
});

scenario('Копіювати, дублювати, видалити, на інший слайд — як усе на дошці', function () {
  var d = desk(), it = d.put();
  d.lead([d.at(30), d.at(120)]);
  d.b.duplicateSelection();
  var two = d.b.items().filter(function (x) { return x.t === 'u'; });
  same([two.length, two[0].id !== two[1].id, deg(two[1]), two[1].fn.join()].join(), '2,true,120,sin', 'дубль — такий самий');
  d.lead([d.at(120), d.at(180)]);
  same(two.map(deg).join(), '120,180', 'і живе окремо');
  d.b.deleteSelection();
  same([d.b.items().length, d.open()].join(), '1,true', 'видалили дубль — панель тепер про перше');
  d.b.setSelection([it]); d.b.copySelection(); d.b.deleteSelection();
  same([d.b.items().length, d.open()].join(), '0,false', 'видалили й перше — панель закрилась');
  d.w.V.boardActions['board-slide-add'](); d.b.pasteClipboard();
  same([d.b.items().length, d.it().id !== it.id, deg(d.it()), d.it().a[2] - d.it().a[0] === it.a[2] - it.a[0]].join(), '1,true,120,true', 'скопійоване вставили на інший слайд');
});

scenario('Картинка слайда, мініатюра й стара копія уроку', async function () {
  var d = desk(), it = d.put(), B = d.w.screen.Board, before = d.frames;
  B.renderToCanvas(d.b.slide, 2000);
  same(d.frames - before, 1, 'у картинці слайда воно є');
  var out = B.bakePrimitives(it), kinds = {};
  out.forEach(function (x) { kinds[x.t] = (kinds[x.t] || 0) + 1; });
  ok(out.length > 100 && out.length < 1200 && kinds.x > 40, 'для старої копії — лінії й написи: ' + JSON.stringify(kinds));
  ok(out.every(function (x) { return [x.w, x.s].concat(x.a || x.p).every(function (n) { return n === undefined || isFinite(parseFloat(n)); }); }), 'і всі числа — числа');
  ok(out.some(function (x) { return x.c === '#1358F5'; }) && out.some(function (x) { return x.c === '#7A5AF8'; }), 'синус і кут — своїх кольорів');
  var w = T.world(), les = w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00', { link: 'посилання' });
  w.open(les); w.V.boardEngine().addTrig();
  await w.minutes(2);
  ok(/#1358F5/.test(w.page('посилання')) && /"y = sin t"/.test(w.page('посилання')), 'на сторінці уроку коло намальоване, а не пропущене');
});

scenario('Учень наживо бачить, як їде точка', async function () {
  var w = T.world(), sent = [];
  w.screen.Live = { connected: function () { return true; }, available: function () { return true; },
    join: function (name) { return { send: function (ev, m) { if (ev === 'pt') sent.push(JSON.parse(JSON.stringify(m))); return true; }, leave: function () {} }; } };
  w.open(w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00', { link: 'посилання' }));
  var b = w.V.boardEngine(); b.scale = 1; b.cam = { x: 0, y: 0 };
  var it = b.addTrig(), L = w.screen.Trig.layout(it), slide = b.slide;
  function ev(g) { var t = g * PI / 180; return { pointerId: 7, button: 0, clientX: L.cx + L.R * Math.cos(t), clientY: L.cy - L.R * Math.sin(t), preventDefault: function () {} }; }
  b._pointerDown(ev(30)); b._pointerMove(ev(60)); await w.wait(100); b._pointerMove(ev(90)); b._pointerMove(ev(120)); await w.wait(100);
  same(sent.map(function (m) { return [m.id === it.id, m.sl === slide.id, Math.round(m.th * 180 / PI)].join(); }).join(' '), 'true,true,60 true,true,120', 'поки ведуть — кут, і не частіше ніж треба');
  sent.length = 0;
  b._pointerMove(ev(150)); b.undo(); await w.wait(100);
  same(sent.map(function (m) { return Math.round(m.th * 180 / PI); }).join(), '30', 'крок назад посеред руху — учень бачить те саме, що й тут');
  b._pointerUp(ev(150)); await w.wait(500);
  slide.hidden = 1; sent.length = 0;
  b._pointerDown(ev(120)); b._pointerMove(ev(150)); await w.wait(100); b._pointerUp(ev(150)); await w.wait(500);
  same(sent.length, 0, 'слайд прихований — учневі про нього ні слова');

  // дошка учня: той самий слайд, лише дивитись
  var s = new w.screen.Board(w.screen.document.createElement('canvas'), {});
  s.setSlide(JSON.parse(JSON.stringify({ id: 'sl', items: [Object.assign({}, it, { th: 1 }), { id: 'g', t: 'f', a: [0, 0, 9, 9], p1: 1 }] })));
  function th() { return s.items()[0].th + ' ' + s.items()[1].p1; }
  s.showRoll({ sl: 'sl', id: it.id, th: 2.5 });
  same(th(), '2.5 1', 'точка в учня переїхала');
  s.showRoll({ sl: 'sl', id: 'g', x: 1 });
  same('th' in s.items()[1], false, 'точка графіка — своїм полем');
  [{ sl: 'інший', id: it.id, th: 3 }, { sl: 'sl', id: 'нема', th: 3 }, { sl: 'sl', id: 'g', th: 3 }, { sl: 'sl', id: it.id, x: 3 }, { sl: 'sl', id: it.id, th: 'три' }, { sl: 'sl', id: it.id, th: null }].forEach(function (m) { s.showRoll(m); });
  same(th(), '2.5 1', 'дивне повідомлення нічого не псує');
});

/* Сторінка учня, яку браузер ще тримає старою, trig.js не вантажить; панелі в неї немає взагалі. */
scenario('Сторінка без модуля — порожнє місце, а не помилка', function () {
  var d = desk(), it = d.put(), p = d.at(30);
  d.w.V.boardActions['board-trig-panel']();
  d.w.screen.Trig = undefined;
  d.b.render(); d.flush();
  d.lead([p, [p[0] + 40, p[1]]]);
  same([d.b.addTrig(), Math.round(it.a[0]) > 60, d.w.screen.Board.bakePrimitives(it).length].join(), ',true,0', 'малюнок лише переноситься');
});

/* 25.12: «координатна площина тут себе задублювоє, ось цю прибери». */
scenario('Координатна площина в інструментах одна — «Графік»', function () {
  var w = T.world(), les = w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00', {}), html = w.V.board(les);
  same([/data-act="board-graph"/.test(html), /data-tool="plane"|Координатна площина/.test(html)].join(), 'true,false', '«Графік» є, другої площини немає');
  same(['numline', 'board-trig', 'board-iv'].map(function (x) { return html.indexOf('"' + x + '"') >= 0; }).join(), 'true,true,true', 'решта «Алгебри» на місці');
  var d = desk(), was = d.graph.hidden;
  d.w.key('KeyK', 'л');
  same([d.b.tool === 'plane', was, d.graph.hidden].join(), 'false,true,false', 'клавіша K відкриває те саме, що й G');
});

scenario('Панель: функції, графік, підписи — кнопками', async function () {
  var d = desk(), it = d.put(), a = it.a.slice();
  same(d.on(), 'sin Графік Кути π Значення', 'ввімкнено — те, що на дошці');
  same(['sin', 'cos'].map(function (f) { return D.button(d.trig, f).getAttribute('aria-pressed'); }).join(), 'true,false', 'і хто слухає екран, це почує');
  D.click(d.trig.querySelector('[data-tvals]'));
  same(it.fn.join(), 'sin', 'натиснули повз кнопки — нічого');
  d.press('cos'); d.press('tg');
  same([it.fn.join(), d.on()].join(' — '), 'sin,cos,tg — sin cos tg Графік Кути π Значення', 'кілька функцій разом');
  d.press('sin'); d.press('ctg');
  same(it.fn.join(), 'cos,tg,ctg', 'порядок — свій, хоч коли ввімкнули');
  d.press('cos'); d.press('tg'); d.press('ctg');
  same([it.fn.length, d.on()].join(' — '), '0 — Графік Кути π Значення', 'можна й без жодної');
  d.press('Кути °');
  same([it.ang, d.on()].join(' — '), 'deg — Графік Кути ° Значення', 'градуси замість радіан');
  d.press('Кути °');
  same(it.ang, '', 'ще раз — без підписів');
  d.press('Кути π'); d.press('Значення'); d.press('Увесь графік');
  same([it.ang, it.val, it.full].join(), 'rad,0,1', 'решта');
  same(it.a.join(), a.join(), 'рамка від цього не міняється');
  d.press('Графік');
  same([it.gr, Math.round(100 * (it.a[2] - it.a[0]) / (it.a[3] - it.a[1])), it.a[0] === a[0], it.a[3] === a[3], Math.round(it.a[2] * 10) / 10 === it.a[2]].join(), '0,111,true,true,true', 'без графіка рамка — саме коло, лівий край і висота ті самі, числа короткі');
  same(d.chips(), NAMES + ' Графік Кути π Кути ° Значення', 'графіка немає — нема й «Увесь графік», решта на місці');
  d.press('Графік');
  ok(it.gr === 1 && Math.abs(it.a[2] - a[2]) < 1, 'повернули — рамка знову повна');
  same(d.chips(), NAMES + ' Графік Увесь графік Кути π Кути ° Значення', 'і «Увесь графік» — на місці');
  await d.w.wait(5000);
  d.press('sin'); d.b.undo();
  same([d.it().fn.length, d.on()].join(' — '), '0 — Графік Увесь графік Кути π', 'крок назад — і панель за ним');
});

/* 25.12: «додати ще секант, косекант, інверсивні тригонометричні функції а також sinh cosh». */
scenario('Панель: обернені й гіперболічні — у кожних свій аргумент', async function () {
  var d = desk(), it = d.put();
  function gos() { return d.trig.querySelectorAll('[data-tgo]').map(read).join(' '); }
  function lineAt(v) { var L = d.w.screen.Trig.layout(it), q = L.at(1, v), p = d.b.toScreen(q[0], q[1]); return [p.x, p.y]; }
  d.press('sec'); d.press('cosec');
  same(it.fn.join(), 'sin,sec,cosec', 'секанс і косеканс — поруч із синусом, на тому самому колі');
  d.press('arcsin');
  same([it.fn.join(), it.th, it.full, d.on()].join(' '), 'arcsin 0.5 1 arcsin Графік Увесь графік Кути π Значення', 'арксинус — уже від числа: x = 1/2');
  same(d.vals(), 'x = 1/2 | arcsin x = π/6 = 30° | arccos x = π/3 = 60° | arctg x ≈ 0,46 ≈ 26,57° | arcctg x ≈ 1,11 ≈ 63,43°', 'значення — кутами');
  same(gos(), '−1 −√3/2 −√2/2 −1/2 0 1/2 √2/2 √3/2 1', 'кнопки — табличні числа');
  d.press('arccos'); d.press('arctg');
  same([it.fn.join(), it.th, gos()].join(' '), 'arcsin,arccos,arctg 0.5 −√3 −1 −√3/3 0 √3/3 1 √3', 'разом, число те саме; з арктангенсом — його табличні');
  d.lead([lineAt(0.5), lineAt(0.374)], { altKey: true });
  same(d.vals().slice(0, 8), 'x ≈ 0,37', 'не табличне — наближено');
  D.click(d.trig.querySelector('[data-tgo="' + Math.sqrt(3) + '"]')); await d.play(1500);
  same(d.vals().slice(0, 26), 'x = √3 | arcsin x не існує', 'arcsin √3 не існує');
  d.lead([lineAt(Math.sqrt(3)), lineAt(1)]);
  same(d.vals().slice(0, 5), 'x = 1', 'число ведуть рукою по лінії тангенсів');
  d.w.key('ArrowRight', 'ArrowRight');
  same(d.vals().slice(0, 6), 'x = √3', 'і стрілками');
  d.press('sinh');
  same([it.fn.join(), it.th, d.chips(), gos()].join(' | '), 'sinh | 1 | ' + NAMES + ' Графік Увесь графік | −1 0 1/2 ln 2 1 ln 3 1,5', 'гіперболічні: кутів тут немає, тож і їхніх кнопок');
  D.click(d.trig.querySelector('[data-tgo="' + Math.log(2) + '"]'));
  same(d.vals(), 't = ln 2 | sinh t = 3/4 | cosh t = 5/4', 'точні значення');
  d.press('cos');
  same([it.fn.join(), it.full, Math.round(it.th * 180 / PI)].join(), 'cos,0,30', 'натиснули косинус — знову коло, крива малюється слідом за точкою');
  d.press('sinh'); d.press('sinh');
  same([it.fn.join(), Math.round(it.th * 180 / PI), gos()].join(' '), 'sin 30 0 π/6 π/4 π/3 π/2 π 3π/2 2π', 'вимкнули останню — знову коло');
  d.press('sin');
  same(it.fn.length, 0, 'а на колі можна й без жодної, як і було');
});

scenario('Панель показує кут і значення — точно або з ≈', function () {
  var d = desk(), it = d.put();
  same(d.vals(), 't = π/6 = 30° | sin t = 1/2 | cos t = √3/2 | tg t = √3/3 | ctg t = √3 | sec t = 2√3/3 | cosec t = 2', 'π/6');
  d.lead([d.at(30), d.at(90)]);
  same(d.vals(), 't = π/2 = 90° | sin t = 1 | cos t = 0 | tg t не існує | ctg t = 0 | sec t не існує | cosec t = 1', 'π/2: тангенса немає');
  d.lead([d.at(90), d.at(40)], { altKey: true });
  same(d.vals(), 't ≈ 0,7 ≈ 40° | sin t ≈ 0,64 | cos t ≈ 0,77 | tg t ≈ 0,84 | ctg t ≈ 1,19 | sec t ≈ 1,31 | cosec t ≈ 1,56', '40° — не табличний');
  var html = d.trig.innerHTML, btn = d.trig.querySelector('[data-tgo="' + 4 * PI / 12 + '"]');
  d.b._pointerDown(d.ev(d.at(40))); d.b._pointerMove(d.ev(d.at(75)));
  ok(/5π/.test(read(d.trig.querySelector('[data-tval]'))) && d.trig.innerHTML !== html, 'поки ведуть — числа біжать: ' + read(d.trig.querySelector('[data-tval]')));
  ok(d.trig.querySelector('[data-tgo="' + 4 * PI / 12 + '"]') === btn, 'а кнопки — ті самі, з-під пальця не зникають');
  d.b._pointerUp(d.ev(d.at(75)));
  same(it.th === d.it().th, true, 'і все про те саме коло');
});

/* Кут записується одразу, а дорога до нього — лише показ: хоч що станеться посеред неї (крок назад, рука, інший слайд),
   записане й намальоване не розходяться. */
scenario('Табличний кут — точка їде туди плавно, малюючи криву', async function () {
  var d = desk(), it = d.put(), mid;
  same(d.trig.querySelectorAll('[data-tgo]').map(read).join(' '), '0 π/6 π/4 π/3 π/2 π 3π/2 2π', 'кнопки');
  d.go(12);
  same([it.th === PI, d.vals().slice(0, 12)].join(), 'true,t = π = 180°', 'записано й підписано одразу');
  await d.play(100);
  mid = d.seen();
  ok(mid > 30 && mid < 38, 'а на дошці — рушає, і мʼяко: ' + mid + '°');
  await d.play(200);
  mid = d.seen();
  ok(mid > 40 && mid < 170, 'далі в дорозі: ' + mid + '°');
  await d.play(1000);
  same(d.seen(), 180, 'приїхала');
  var n = d.frames; await d.play(500);
  same(d.frames, n, 'далі — жодних зайвих кадрів');
  d.b.undo();
  same([d.seen(), deg(d.it())].join(), '30,30', 'уся дорога — один крок назад');
  d.go(12); await d.play(300); mid = d.seen(); d.go(4);
  ok(Math.abs(d.seen() - mid) < 1 && mid > 45, 'інший кут посеред дороги — їде звідти, де є: ' + mid + '° → ' + d.seen() + '°');
  await d.play(1500);
  same(d.seen(), 60, 'і приїжджає');
  d.go(12); await d.play(300); d.lead([d.at(170), d.at(90)]);
  same(d.seen(), 90, 'перехопили рукою — слухається руки');
  await d.play(1500);
  same(d.seen(), 90, 'і далі не їде');
  d.go(12); await d.play(300); d.b.undo();
  same(d.seen(), 90, 'крок назад посеред дороги — там, де була');
  await d.play(1500);
  d.go(4); await d.play(100); d.go(24); await d.play(600);
  ok(d.seen() < 300, 'коротка дорога скінчилась — довшої, що почалась потім, не обриває: ' + d.seen() + '°');
  await d.play(1500);
  d.go(12); await d.play(300); d.b.setSelection([d.it()]); d.b.deleteSelection();
  n = d.frames; await d.play(1500);
  same([d.b.items().length, d.frames].join(), '0,' + n, 'видалили посеред дороги — не воскресає');
});

scenario('Двоє кіл — їде лише те, яке повели', async function () {
  var d = desk();
  d.put(); d.go(12); await d.play(1500);
  d.put(); d.go(12); await d.play(300);
  d.b.render(); d.flush();
  var both = d.drawn.slice(-2);
  ok(both[0] === 180 && both[1] > 40 && both[1] < 170, 'перше стоїть на 180°, друге ще в дорозі туди ж: ' + both.join(' '));
});

scenario('Довша дорога триває довше, та чекати не доводиться', async function () {
  var d = desk();
  async function takes(k) { var t = 0; d.go(k); while (d.last !== k * 15 && t < 5000) { await d.play(20); t += 20; } await d.play(2000); return t; }
  d.put();
  var near = await takes(3), far = await takes(24);
  ok(near >= 300 && near <= 600 && far > near + 500 && far <= 1500, 'π/6 → π/4: ' + near + ' мс, π/4 → 2π: ' + far + ' мс');
});

scenario('Учень бачить ту саму дорогу, а не стрибок', async function () {
  var d = desk(), it = d.put(), S = d.w.screen, sent = [];
  d.b.opts.onRoll = function (m) { sent.push(JSON.stringify(m)); };
  var copy = JSON.parse(JSON.stringify(it));
  d.go(12); await d.play(3000);
  same(sent.length, 1, 'одне повідомлення на всю дорогу');
  var s = new S.Board(S.document.createElement('canvas'), {}), seen = [];
  s.cssW = 1000; s.cssH = 700; s.scale = 1; s.cam = { x: 0, y: 0 };
  s.setSlide({ id: d.b.slide.id, items: [copy] }, true);
  s.showRoll(JSON.parse(sent[0]));
  for (var i = 0; i < 8; i++) { await d.play(200); seen.push(d.last); }
  ok(seen[0] > 30 && seen[1] > seen[0] && seen[2] > seen[1] && seen[2] < 180 && seen[7] === 180, 'кути на дошці учня: ' + seen.join(' '));
  s.items()[0].th = PI / 6; s.showRoll(JSON.parse(sent[0]));
  await d.play(200); s.draft = { t: 'p', c: '#000', w: 3, d: [0, 0, 5, 5] };
  d.flush();
  var n = d.frames; await d.play(400);
  same(d.frames, n, 'учень саме пише — заради точки слайд не перемальовується');
  await d.play(1500);
  same([d.frames, d.last].join(), (n + 1) + ',180', 'лише раз, коли вона вже на місці');
  s.showRoll({ sl: d.b.slide.id, id: it.id, th: 1 }); d.flush();
  same([d.frames, s.items()[0].th].join(), (n + 1) + ',1', 'і коли точку ведуть рукою — теж: покажеться разом зі штрихом');
  s.draft = null; s.turnTrig(s.items()[0], PI / 2); await d.play(1500);
  same(d.last, 90, 'дошка без живого звʼязку веде точку так само');
});

scenario('Стрілки — на π/12', async function () {
  var d = desk(), it = d.put(), used = 0;
  function press(key, o) { d.w.key(key, key, Object.assign({ preventDefault: function () { used++; } }, o)); }
  press('ArrowRight'); press('ArrowRight');
  same([deg(it), used].join(), '60,2', 'двічі праворуч — 60°');
  press('ArrowUp'); press('Shift');
  same([deg(it), used].join(), '60,2', 'інші клавіші — не про кут');
  press('ArrowLeft'); press('ArrowLeft'); press('ArrowLeft'); press('ArrowLeft'); press('ArrowLeft');
  same(deg(it), -15, 'ліворуч — і за нуль');
  d.b.undo();
  same(deg(d.it()), 30, 'підряд — один крок назад');
  d.it().th = null; press('ArrowRight');
  same(deg(d.it()), 45, 'кут зіпсований — рахується від типового π/6');
  d.b.undo(); d.it().th = PI / 6;
  d.b.clearSelection(); used = 0;
  press('ArrowRight');
  same([deg(d.it()), used].join(), '30,0', 'не виділене — стрілки не його');
  d.b.setSelection([d.w.draw({ id: 'ln', t: 'l', c: '#000', w: 3, a: [900, 600, 950, 600] })]);
  press('ArrowRight');
  same([deg(d.it()), used].join(), '30,0', 'виділено інше — теж');
  d.b.setSelection([d.it(), d.b.items().filter(function (x) { return x.t === 'l'; })[0]]);
  press('ArrowRight');
  same([deg(d.it()), used].join(), '30,0', 'виділено кілька — теж');
});

scenario('Панель і кнопка на панелі виділеного', function () {
  var d = desk(), it = d.put(), title = 'Тригонометричне коло';
  same(d.bars().indexOf(title), -1, 'панель відкрита — другої кнопки не треба');
  ok(d.bars().indexOf('Товщі лінії') >= 0, 'а товщина — на панелі виділеного, як у всього');
  d.w.V.boardActions['board-stroke-up']();
  ok(it.w > 3, 'і міняється: ' + it.w);
  D.click(D.button(d.trig, 'Закрити')); d.w.V.boardActions['board-trig-panel']();
  same([d.open(), d.bars().indexOf(title) >= 0].join(), 'false,true', 'закрили — є чим відкрити знову');
  d.w.V.boardActions['board-trig-panel']();
  same([d.open(), d.vals().slice(0, 8)].join(), 'true,t = π/6 ', 'відкрили — показує виділене');
  d.w.V.boardActions['board-graph']();
  same([d.open(), d.graph.hidden].join(), 'false,false', '«Графік» — та сама колонка: коло закрилось');
  d.w.V.boardActions['board-trig-panel']();
  same([d.open(), d.graph.hidden].join(), 'true,true', 'і навпаки');
  var set = d.b.setTrig, times = 0;
  d.b.setTrig = function () { times++; return set.apply(this, arguments); };
  d.press('cos');
  same([it.fn.join(), times].join(' '), 'sin,cos 1', 'панель відкривали кілька разів, а натиск — один');
  var other = d.put(), line = d.w.draw({ id: 'ln', t: 'l', c: '#000', w: 3, a: [900, 600, 950, 600] });
  d.lead([d.at(30), d.at(60)]);
  d.b.setSelection([it]);
  same(d.vals().slice(0, 9), 't = π/6 =', 'виділили перше — числа його');
  d.b.clearSelection();
  same([d.open(), d.vals().slice(0, 9)].join(), 'true,t = π/6 =', 'зняли виділення — панель про те саме коло');
  d.b.setSelection([other]);
  same(d.vals().slice(0, 9), 't = π/3 =', 'друге — його');
  d.b.setSelection([line]);
  same(d.vals().slice(0, 9), 't = π/3 =', 'виділили лінію — панель усе ще про коло');
  d.b.setSelection([other]);
  var page = d.w.live('.outer'), heard = 0;
  page.appendChild(d.trig); page.addEventListener('keydown', function () { heard++; });
  D.key(d.trig.querySelector('button'), 'Tab');
  same([d.open(), heard].join(), 'true,1', 'Tab — іти кнопками далі, а не закрити');
  heard = 0; D.key(d.trig.querySelector('button'), 'Escape');
  same([d.open(), heard].join(), 'false,0', 'Escape — закрити; дошка його не чує, тож виділене лишається виділеним');
  d.w.V.boardActions['board-trig-panel']();
  d.w.V.boardActions['board-slide-add']();
  same(d.open(), false, 'на слайді без кола панелі показувати нічого');
});

T.run();
