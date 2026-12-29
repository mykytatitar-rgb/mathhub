/* Перевірка рушія дошки без браузера.

   Запуск:  node tools/board-test.js

   Справжні share/engine/points.js, constructions.js і board.js, полотно —
   заглушка. Сценарії — ті, на яких губилося чуже чи ламалося своє:
   «крок назад» після того, як написав учень; крок, що нічого не повертав;
   копії креслень зі звʼязками; перенесення на іншу дошку. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

/* Що й куди малювали. paint = [] — і кожен виклик на будь-якому полотні
   ляже сюди: { cv: номер полотна, op: що зроблено, a: з чим }. null — не пишемо. */
var paint = null, canvasSeq = 0;

function makeCtx(cvId) {
  var noop = function () {};
  var target = {
    measureText: function (s) { return { width: String(s).length * 8 }; },
    createLinearGradient: function () { return { addColorStop: noop }; },
    createRadialGradient: function () { return { addColorStop: noop }; },
    getImageData: function () { return { data: [] }; },
    isPointInPath: function () { return false; },
    setLineDash: function (d) { target.dash = d.length ? d.join() : ''; }, getLineDash: function () { return []; },
    bake: undefined                    // позначка стирача для старої копії уроку: у справжнього полотна її немає
  };
  // як у браузері: restore вертає шрифт, кольори й вирівнювання, що були до save
  var saved = [];
  function keep(t, k) {
    if (k === 'save') saved.push(Object.assign({}, t));
    var was = k === 'restore' && saved.pop();
    if (was) { Object.keys(t).forEach(function (p) { if (!(p in was)) delete t[p]; }); Object.assign(t, was); }
  }
  return new Proxy(target, {
    get: function (t, k) {
      if (k in t) return t[k];
      return function () { keep(t, k); if (paint) paint.push({ cv: cvId, op: k, a: Array.prototype.slice.call(arguments), font: t.font, al: t.textAlign, sh: t.shadowBlur, lw: t.lineWidth, c: t.strokeStyle, fill: t.fillStyle, w: t.lineWidth, dash: t.dash || '', alpha: t.globalAlpha }); };
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
}

// size — розмір полотна на екрані; його можна змінити посеред сценарію (поворот телефона)
// контекст у полотна один, як у браузері: getContext щоразу дає той самий
function makeCanvas(size) {
  size = size || { w: 1000, h: 700 };
  var id = ++canvasSeq, ctx = makeCtx(id);
  return {
    id: id,
    width: size.w, height: size.h, style: {},
    getContext: function () { return ctx; },
    getBoundingClientRect: function () { return { left: 0, top: 0, width: size.w, height: size.h }; },
    addEventListener: function () {}, removeEventListener: function () {},
    setPointerCapture: function () {}, releasePointerCapture: function () {},
    toDataURL: function () { return 'data:,'; }
  };
}

// найпростіший елемент сторінки — для шару курсорів поверх полотна
function fakeEl() {
  var path = { attrs: {}, setAttribute: function (k, v) { this.attrs[k] = v; } };
  var span = { style: {}, textContent: '' };
  return {
    style: {}, className: '', attrs: {}, children: [], parentNode: null, innerHTML: '',
    setAttribute: function (k, v) { this.attrs[k] = v; },
    appendChild: function (c) { this.children.push(c); c.parentNode = this; return c; },
    remove: function () {
      var p = this.parentNode;
      if (p) { var i = p.children.indexOf(this); if (i >= 0) p.children.splice(i, 1); }
      this.parentNode = null;
    },
    querySelector: function (q) { return q === 'path' ? path : span; },
    // відео: play/pause і події (для програвача на дошці)
    on: {}, playing: false, currentTime: 0,
    addEventListener: function (ev, fn) { (this.on[ev] = this.on[ev] || []).push(fn); },
    emit: function (ev) { (this.on[ev] || []).forEach(function (fn) { fn(); }); },
    play: function () { this.playing = true; return Promise.resolve(); },
    pause: function () { this.playing = false; }
  };
}

/* o: { w, h — розмір полотна; touch — головний вказівник палець (телефон); setTimeout, clearTimeout — годинник тесту;
        dpr — щільність екрана; onTextPlace; dom — у полотна є батьківський
        елемент (для курсорів інших); onCursor } */
/* Скільки разів рушій переводив у текст великий список (увесь слайд, від
   100 обʼєктів) — це й є важка частина «кроку назад». */
var bigJson = 0;
var countedJSON = {
  parse: JSON.parse,
  stringify: function (v, r, s) {
    if (Array.isArray(v) && v.length >= 100) bigJson++;
    return JSON.stringify(v, r, s);
  }
};

function engine(o) {
  o = o || {};
  var size = { w: o.w || 1000, h: o.h || 700 };
  var ctx = {
    console: console, Math: Math, JSON: countedJSON, Date: Date, Object: Object, Array: Array,
    String: String, Number: Number, RegExp: RegExp, Error: Error, isNaN: isNaN, parseFloat: parseFloat,
    setTimeout: o.setTimeout || setTimeout, clearTimeout: o.clearTimeout || clearTimeout, setInterval: setInterval, clearInterval: clearInterval, Promise: Promise, WeakMap: WeakMap, Map: Map, Set: Set,
    devicePixelRatio: o.dpr || 1,
    requestAnimationFrame: function () { return 1; }, cancelAnimationFrame: function () {},
    addEventListener: function () {}, removeEventListener: function () {},
    // div — шар курсорів інших (присутність); решта — полотна
    // як у браузері: елемент без імені чи з дивним іменем не створюється
    document: { createElement: function (tag) {
      if (!/^[a-z][a-z0-9-]*$/i.test(tag)) throw new Error('InvalidCharacterError: ' + JSON.stringify(tag));
      if (tag === 'canvas') return makeCanvas(); var e = fakeEl(); e.tag = tag; return e;
    } }
  };
  if (o.touch) ctx.matchMedia = function (q) { return { matches: /coarse/.test(q) }; };
  ctx.window = ctx;
  vm.createContext(ctx);
  // noFrac, noSys — стара сторінка учня, яка про frac.js чи planesys.js (і turn.js) ще не знає
  (o.noFrac ? [] : ['share/engine/frac.js']).concat('share/engine/points.js', 'share/engine/constructions.js', o.solids ? ['share/engine/solids.js'] : [], o.plot ? ['share/engine/plot.js'] : [], o.plot && !o.noSys ? ['relation', 'locus', 'planesys', 'params', 'turn'].map(function (f) { return 'share/engine/' + f + '.js'; }) : [], 'share/engine/board.js').forEach(function (f) {
    vm.runInContext(src(f), ctx, { filename: f });
  });
  var changes = 0;
  var cv = makeCanvas(size);
  if (o.dom) cv.parentElement = fakeEl();
  var b = new ctx.Board(cv, { onChange: function () { changes++; }, onTextPlace: o.onTextPlace, onCursor: o.onCursor, onMedia: o.onMedia, onPart: o.onPart, onRoll: o.onRoll });
  if (o.imageSource) ctx.Board.imageSource = o.imageSource;
  b.setSlide({ id: 'sl1', items: [], bg: 'grid' });
  b.scale = 1; b.cam = { x: 0, y: 0 };
  return { b: b, Board: ctx.Board, Plot: ctx.Plot, size: size, canvas: cv };
}

var fails = 0, passes = 0;
function ok(cond, msg) {
  if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); }
}
function same(a, b, msg) {
  ok(a === b, msg + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}
function scenario(name, fn) {
  console.log('\n• ' + name);
  try { fn(); } catch (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); }
}

var pid = 1;
function ev(x, y, extra) {
  return Object.assign({ pointerId: pid, button: 0, clientX: x, clientY: y, shiftKey: false,
    preventDefault: function () {} }, extra || {});
}
function stroke(b, x, y) {
  b.setTool('pen');
  pid++;
  b._pointerDown(ev(x, y));
  b._pointerMove(ev(x + 30, y + 10));
  b._pointerMove(ev(x + 60, y));
  b._pointerUp(ev(x + 60, y));
}
function tap(b, x, y) {
  b.setTool('select');
  pid++;
  b._pointerDown(ev(x, y));
  b._pointerUp(ev(x, y));
}
function drag(b, x, y, dx, dy) {
  b.setTool('select');
  pid++;
  b._pointerDown(ev(x, y));
  b._pointerMove(ev(x + dx / 2, y + dy / 2));
  b._pointerMove(ev(x + dx, y + dy));
  b._pointerUp(ev(x + dx, y + dy));
}
// так чуже лягає на слайд: спершу рушій закриває свої кроки, потім зміна
function remote(b, it) {
  b.sealHistory();
  b.slide.items.push(it);
}
function ids(b) { return b.items().map(function (i) { return i.id; }).sort().join(','); }
function REMOTE() { return { id: 'remote-T', t: 'p', c: '#f00', w: 3, d: [500, 500, 520, 520] }; }

/* ============================================================ */

scenario('Два своїх штрихи, потім учень написав — два кроки назад не стирають учня', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  stroke(b, 100, 300);
  same(b.items().length, 2, 'два штрихи на дошці');
  remote(b, REMOTE());
  b.undo(); b.undo();
  same(ids(b), 'remote-T', 'лишився тільки штрих учня');
  b.redo(); b.redo();
  same(b.items().length, 3, 'крок уперед повертає обидва свої');
});

scenario('Тап по фігурі, учень написав, крок назад — учня не зачеплено', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var mine = b.items()[0].id;
  tap(b, 130, 110);                     // просто виділили, нічого не змінили
  remote(b, REMOTE());
  b.undo();
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'штрих учня на місці');
  ok(!b.items().some(function (i) { return i.id === mine; }), 'скасовано свій штрих, а не «порожній» тап');
});

scenario('Перетягнули, учень написав, крок назад — своє вернулось на місце, учень лишився', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var x0 = b.items()[0].d[0];
  drag(b, 130, 110, 200, 0);
  ok(b.items()[0].d[0] !== x0, 'штрих пересунуто');
  remote(b, REMOTE());
  b.undo();
  same(b.items().filter(function (i) { return i.id !== 'remote-T'; })[0].d[0], x0, 'штрих на старому місці');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'штрих учня на місці');
});

scenario('Зміна кольору скасовується; повзунок — одним кроком', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var it = b.items()[0];
  b.setSelection([it]);
  b.beginEdit('style:c');
  it.c = '#ff0000';
  b.changed();
  b.undo();
  ok(b.items().length === 1 && b.items()[0].c !== '#ff0000', 'колір повернувся, штрих на місці');

  var b2 = engine().b;
  stroke(b2, 100, 100);
  var w0 = b2.items()[0].w;
  b2.setSelection([b2.items()[0]]);
  for (var i = 1; i <= 6; i++) {           // повзунок: шість подій поспіль
    b2.beginEdit('style:w');
    b2.items()[0].w = w0 + i;
    b2.changed();
  }
  same(b2.history.length, 2, 'у історії: штрих + одна правка товщини');
  b2.undo();
  same(b2.items()[0].w, w0, 'один крок назад повертає товщину до початкової');
  same(b2.items().length, 1, 'сам штрих лишився');
});

scenario('Повзунок після чужої зміни — новий крок, а не злиття з попереднім', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.setSelection([b.items()[0]]);
  b.beginEdit('style:w'); b.items()[0].w = 7; b.changed();
  remote(b, REMOTE());
  b.beginEdit('style:w'); b.items().filter(function (i) { return i.id !== 'remote-T'; })[0].w = 9; b.changed();
  b.undo();
  same(b.items().filter(function (i) { return i.id !== 'remote-T'; })[0].w, 7, 'перший крок назад — лише друга правка');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'штрих учня на місці');
});

function triangle(b) {
  var tri = { id: 'sh-1', t: 'g', sh: 'tri-sca', c: '#1358F5', w: 3, a: [0, 0, 200, 150] };
  var pa = { id: 'pt-a', t: 'o', c: '#000', n: 'A', p: [0, 0], on: { pid: 'sh-1', kind: 'vertex', i: 0 } };
  var pb = { id: 'pt-b', t: 'o', c: '#000', n: 'B', p: [400, 0] };
  var seg = { id: 'sg-1', t: 'c', c: '#f00', w: 2, a1: 'pt-a', a2: 'pt-b' };
  b.slide.items.push(tri, pa, pb, seg);
  b.addConstruction(tri, { k: 'median', i: 0 });
  b.changed();
  return tri;
}

scenario('Ctrl+D фігури: копія має власні точки й побудови', function () {
  var b = engine().b;
  var tri = triangle(b);
  b.setTool('select');
  b.setSelection([tri]);
  same(b.duplicateSelection(), 1, 'дубльовано 1 (як виділено)');
  var copy = b.items().filter(function (i) { return i.t === 'g' && i.id !== 'sh-1'; })[0];
  ok(!!copy, 'є копія трикутника');
  ok(b.items().some(function (i) { return i.t === 'o' && i.on && i.on.pid === copy.id; }), 'точка копії — на копії');
  ok(b.items().some(function (i) { return i.t === 'd' && i.pid === copy.id; }), 'медіана копії — на копії');
  same(b.items().filter(function (i) { return i.t === 'o' && i.on && i.on.pid === 'sh-1'; }).length, 1, 'на оригіналі одна точка, як і була');
  b.undo();
  same(b.items().filter(function (i) { return i.t === 'g'; }).length, 1, 'крок назад прибирає копію цілком');
});

scenario('Перенесення: вивантаження й вставка переписують звʼязки', function () {
  var b = engine().b;
  triangle(b);
  b.setSelection(b.items().filter(function (i) { return i.id === 'pt-a' || i.id === 'pt-b'; }));
  var ex = b.exportSelection();
  ok(ex.items.some(function (i) { return i.t === 'c'; }), 'відрізок їде разом з обома точками');
  var a = ex.items.filter(function (i) { return i.id === 'pt-a'; })[0];
  ok(!a.on, 'точка без своєї фігури стає вільною');
  var other = engine().b;
  var placed = other.importItems(ex.items, 50, 50);
  var seg = placed.filter(function (i) { return i.t === 'c'; })[0];
  var pts = placed.filter(function (i) { return i.t === 'o'; }).map(function (i) { return i.id; });
  ok(seg && pts.indexOf(seg.a1) >= 0 && pts.indexOf(seg.a2) >= 0, 'новий відрізок зʼєднує нові точки');
  ok(pts.indexOf('pt-a') < 0, 'номери нові');
});

scenario('Видалення точки прибирає її відрізок', function () {
  var b = engine().b;
  triangle(b);
  b.setSelection(b.items().filter(function (i) { return i.id === 'pt-b'; }));
  b.deleteSelection();
  ok(!b.items().some(function (i) { return i.t === 'c'; }), 'відрізок без точки прибрано');
  b.undo();
  ok(b.items().some(function (i) { return i.t === 'c'; }), 'крок назад повертає і точку, і відрізок');
});

/* Чуже, що лягає ПОСЕРЕД жесту: живий урок, учень пише безперервно, а
   читання журналу закінчується саме тоді, коли репетитор веде лінію. */
scenario('Учень написав посеред мого штриха — крок назад прибирає саме мій штрих', function () {
  var b = engine().b;
  stroke(b, 100, 100);                              // A
  var a = b.items()[0].id;
  b.setTool('pen'); pid++;
  b._pointerDown(ev(100, 300));                     // B почався
  b._pointerMove(ev(130, 310));
  remote(b, REMOTE());                              // посеред штриха
  b._pointerMove(ev(160, 300));
  b._pointerUp(ev(160, 300));
  same(b.items().length, 3, 'на дошці A, B і учнівське');
  b.undo();
  ok(b.items().some(function (i) { return i.id === a; }), 'A лишився');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'учнівське лишилось');
  same(b.items().length, 2, 'прибрано лише B');
  b.undo();
  same(ids(b), 'remote-T', 'другий крок назад прибрав A, учнівське на місці');
});

scenario('Учень написав посеред перетягування — своє вернулось, чуже лишилось', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var x0 = b.items()[0].d[0];
  b.setTool('select'); pid++;
  b._pointerDown(ev(130, 110));
  b._pointerMove(ev(200, 110));
  remote(b, REMOTE());
  b._pointerMove(ev(300, 110));
  b._pointerUp(ev(300, 110));
  b.undo();
  same(b.items().filter(function (i) { return i.id !== 'remote-T'; })[0].d[0], x0, 'штрих на старому місці');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'учнівське на місці');
});

scenario('Учень написав посеред гумки — стерте вертається, чуже лишається', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  stroke(b, 100, 300);
  var gone = b.items()[1].id, was = JSON.stringify([b.items()[1]]);
  b.setTool('eraser'); pid++;
  b._pointerDown(ev(130, 310));
  remote(b, REMOTE());
  b._pointerMove(ev(140, 305));
  b._pointerUp(ev(140, 305));
  ok(JSON.stringify(b.items().filter(function (i) { return i.id === gone; })) !== was, 'гумка стерла частину другого штриха');
  b.undo();
  same(JSON.stringify(b.items().filter(function (i) { return i.id === gone; })), was, 'крок назад повернув стерте');
  same(b.items().length, 3, 'і не лишив шматків');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'учнівське на місці');
});

scenario('Відкинута крихітна лінія посеред чужого не зʼїдає попередній крок', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  stroke(b, 100, 300);
  b.setTool('line'); pid++;
  b._pointerDown(ev(500, 100));
  remote(b, REMOTE());
  b._pointerUp(ev(501, 100));                       // 1 пиксель — лінію відкинуто
  same(b.items().length, 3, 'лінії немає, два штрихи й учнівське');
  b.undo();
  same(b.items().length, 2, 'крок назад прибрав останній штрих, а не «нічого»');
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'учнівське на місці');
});

scenario('Порожній крок не зʼїдає «крок назад»', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.setTool('eraser');
  pid++;
  b._pointerDown(ev(800, 600));             // гумка повз
  b._pointerUp(ev(800, 600));
  b.undo();
  same(b.items().length, 0, 'перший же крок назад прибрав штрих');
});

/* ---------- Перо ---------- */

function penEv(id, x, y, kind, between) {
  var e = ev(x, y, { pointerId: id, pointerType: kind || 'pen' });
  if (between) {
    e.getCoalescedEvents = function () {
      return between.map(function (q) { return { clientX: q[0], clientY: q[1] }; }).concat([{ clientX: x, clientY: y }]);
    };
  }
  return e;
}

scenario('Перо: беруться всі проміжні точки, а не одна на кадр', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(penEv(70, 0, 0));
  b._pointerMove(penEv(70, 40, 10, 'pen', [[10, 0], [20, 5], [30, 10]]));
  b._pointerUp(penEv(70, 40, 10));
  same(b.items().length, 1, 'штрих на дошці');
  same(b.items()[0].d.length / 2, 5, 'усі 5 точок: перша й чотири з одного кадру');
});

scenario('Перо: штрих отримує крок назад лише коли перо піднялось', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var steps = b.history.length;
  b.setTool('pen');
  b._pointerDown(penEv(71, 10, 400));
  same(b.history.length, steps, 'перо торкнулось — слайд не переписується в історію');
  b._pointerMove(penEv(71, 60, 420));
  b._pointerUp(penEv(71, 60, 420));
  same(b.history.length, steps + 1, 'перо піднялось — рівно один новий крок');
  b.undo();
  same(b.items().length, 1, 'крок назад прибрав саме цей штрих');
});

scenario('Долоня поруч зі стилусом не обриває штрих і не масштабує', function () {
  var b = engine().b;
  b.setTool('pen');
  var scale0 = b.scale;
  b._pointerDown(penEv(80, 100, 100));
  b._pointerDown(penEv(81, 400, 500, 'touch'));            // долоня лягла на екран
  b._pointerMove(penEv(81, 420, 520, 'touch'));
  b._pointerMove(penEv(80, 160, 120));
  b._pointerUp(penEv(81, 420, 520, 'touch'));              // долоню прибрали
  b._pointerMove(penEv(80, 200, 100));
  b._pointerUp(penEv(80, 200, 100));
  same(b.items().length, 1, 'штрих дописано до кінця');
  same(b.items()[0].d.length / 2, 3, 'усі три точки пера, жодної від долоні');
  same(b.scale, scale0, 'масштаб не змінився');
});

scenario('Долоня, що лягла раніше за перо, — не штрих і не масштаб', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(penEv(90, 400, 500, 'touch'));            // спершу долоня
  b._pointerMove(penEv(90, 410, 505, 'touch'));
  b._pointerDown(penEv(91, 100, 100));                     // потім перо
  b._pointerMove(penEv(91, 150, 110));
  b._pointerMove(penEv(90, 430, 520, 'touch'));            // долоня ворухнулась
  b._pointerUp(penEv(91, 150, 110));
  b._pointerUp(penEv(90, 430, 520, 'touch'));
  same(b.items().length, 1, 'на дошці лише штрих пера');
  same(b.items()[0].d[0], 100, 'і почався він там, де торкнулось перо');
});

scenario('Після стилуса один палець рухає полотно, а не пише', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.setTool('pen');
  b._pointerDown(penEv(95, 10, 10));
  b._pointerUp(penEv(95, 10, 10));                         // стилус на цьому пристрої вже був
  var n = b.items().length, cx = b.cam.x;
  b._pointerDown(penEv(96, 300, 300, 'touch'));
  b._pointerMove(penEv(96, 250, 300, 'touch'));
  b._pointerUp(penEv(96, 250, 300, 'touch'));
  same(b.items().length, n, 'пальцем нічого не написано');
  same(b.cam.x, cx + 50, 'полотно зсунулось за пальцем');
});

scenario('Долоня потягнула обʼєкт, потім торкнулось перо: потягнуте вертається, чуже після «кроку назад» лишається', function () {
  var b = engine().b;
  stroke(b, 100, 100);                                    // A
  var a = b.items()[0], ax = a.d[0];
  stroke(b, 100, 300);                                    // B
  b.setTool('select');
  b._pointerDown(penEv(200, 130, 105, 'touch'));          // долоня лягла на A
  b._pointerMove(penEv(200, 150, 115, 'touch'));          // і посунула його
  b._pointerDown(penEv(201, 700, 600));                   // перо
  b._pointerUp(penEv(201, 700, 600));
  b._pointerUp(penEv(200, 150, 115, 'touch'));
  same(b.items()[0].d[0], ax, 'A на своєму місці');
  ok(!b._drag && !b.band, 'жодного незакінченого жесту');
  remote(b, REMOTE());                                    // учень написав
  b.undo(); b.undo();
  ok(b.items().some(function (i) { return i.id === 'remote-T'; }), 'два кроки назад не стерли учнівського');
});

scenario('Рамка виділення від долоні не висить після того, як торкнулось перо', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.setTool('select');
  b._pointerDown(penEv(210, 600, 500, 'touch'));          // долоня на порожньому — рамка
  b._pointerMove(penEv(210, 620, 520, 'touch'));
  b._pointerDown(penEv(211, 130, 105));                   // перо на обʼєкті
  b._pointerUp(penEv(211, 130, 105));
  b._pointerUp(penEv(210, 620, 520, 'touch'));
  same(b.band, null, 'рамки немає');
  same(Object.keys(b._pointers).length, 0, 'дотиків, що «висять», немає');
});

scenario('Долоня, що посунула полотно, поки лягала, — полотно вертається', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(penEv(220, 10, 10));
  b._pointerUp(penEv(220, 10, 10));                       // стилус на пристрої вже був
  var cx = b.cam.x, cy = b.cam.y;
  b._pointerDown(penEv(221, 600, 500, 'touch'));          // долоня
  b._pointerMove(penEv(221, 612, 507, 'touch'));          // ковзнула
  b._pointerDown(penEv(222, 300, 300));                   // перо
  b._pointerMove(penEv(222, 340, 310));
  b._pointerUp(penEv(222, 340, 310));
  same(b.cam.x + ',' + b.cam.y, cx + ',' + cy, 'полотно на місці');
  var last = b.items()[b.items().length - 1];
  same(last.d[0] + ',' + last.d[1], '300,300', 'штрих почався там, де торкнулось перо');
});

scenario('Долоня двома дотиками посунула й масштабувала полотно — перо повертає і місце, і масштаб', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(penEv(225, 10, 10));
  b._pointerUp(penEv(225, 10, 10));                       // стилус на пристрої вже був
  var view = b.cam.x + ',' + b.cam.y + ',' + b.scale;
  b._pointerDown(penEv(226, 600, 500, 'touch'));          // долоня — першим дотиком
  b._pointerDown(penEv(227, 700, 520, 'touch'));          // і другим: це вже «масштаб»
  b._pointerMove(penEv(226, 560, 470, 'touch'));          // долоня ковзнула й розійшлась
  b._pointerMove(penEv(227, 800, 560, 'touch'));
  ok(b.cam.x + ',' + b.cam.y + ',' + b.scale !== view, 'поки лягала — полотно поїхало');
  b._pointerDown(penEv(228, 300, 300));                   // перо
  same(b.cam.x + ',' + b.cam.y + ',' + b.scale, view, 'перо торкнулось — полотно й масштаб як були');
  b._pointerMove(penEv(228, 340, 310));
  b._pointerUp(penEv(228, 340, 310));
  b._pointerUp(penEv(226, 560, 470, 'touch'));
  b._pointerUp(penEv(227, 800, 560, 'touch'));
  var last = b.items()[b.items().length - 1];
  same(last.d[0] + ',' + last.d[1], '300,300', 'штрих почався там, де торкнулось перо');
  same(b._touchView, null, 'нічого не лишилось на наступний жест');
});

scenario('Свідомий масштаб двома пальцями, потім перо — масштаб лишається', function () {
  var b = engine().b;
  b.setTool('select');
  b._pointerDown(finger(229, 400, 300));
  b._pointerDown(finger(230, 600, 300));
  b._pointerMove(finger(229, 350, 300));
  b._pointerMove(finger(230, 650, 300));
  b._pointerUp(finger(229, 350, 300));
  b._pointerUp(finger(230, 650, 300));                    // пальці підняли — жест скінчився
  var view = b.cam.x + ',' + b.cam.y + ',' + b.scale;
  b.setTool('pen');
  b._pointerDown(penEv(231, 300, 300));
  b._pointerUp(penEv(231, 320, 300));
  same(b.cam.x + ',' + b.cam.y + ',' + b.scale, view, 'перо нічого не повертає');
});

/* ---------- Телефон: пальці ---------- */

function finger(id, x, y, extra) { return Object.assign(penEv(id, x, y, 'touch'), extra || {}); }

scenario('Два пальці рухають полотно за серединою між ними, а не лише масштабують', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(finger(300, 300, 300));
  b._pointerDown(finger(301, 500, 300));
  b._pointerMove(finger(300, 340, 320));
  b._pointerMove(finger(301, 540, 320));
  b._pointerUp(finger(300, 340, 320));
  b._pointerUp(finger(301, 540, 320));
  same(b.scale, 1, 'відстань між пальцями та сама — масштаб той самий');
  same(b.cam.x + ',' + b.cam.y, '-40,-20', 'полотно пішло за пальцями');
  same(b.items().length, 0, 'нічого не написано');
});

scenario('Розвели пальці — місце креслення між ними лишається між ними', function () {
  var b = engine().b;
  b.setTool('select');
  var before = b.toWorld(500, 300);
  b._pointerDown(finger(310, 400, 300));
  b._pointerDown(finger(311, 600, 300));
  b._pointerMove(finger(310, 350, 300));
  b._pointerMove(finger(311, 650, 300));
  same(b.scale, 1.5, 'масштаб за відстанню між пальцями');
  var now = b.toWorld(500, 300);
  ok(Math.abs(now.x - before.x) < 1e-6 && Math.abs(now.y - before.y) < 1e-6, 'під серединою — те саме місце');
  b._pointerUp(finger(310, 350, 300));
  b._pointerUp(finger(311, 650, 300));
});

scenario('Точка пальцем ставиться, коли його підняли; початок масштабу — жодної точки', function () {
  var b = engine().b;
  b.setTool('point');
  b._pointerDown(finger(320, 100, 100));
  same(b.items().length, 0, 'поки палець на склі — точки ще немає');
  b._pointerUp(finger(320, 100, 100));
  same(b.items().length, 1, 'підняли — точка є');
  var steps = b.history.length;
  b._pointerDown(finger(321, 200, 200));
  b._pointerDown(finger(322, 400, 400));                    // другий палець — це масштаб
  b._pointerMove(finger(321, 180, 180));
  b._pointerMove(finger(322, 420, 420));
  b._pointerUp(finger(321, 180, 180));
  b._pointerUp(finger(322, 420, 420));
  same(b.items().length, 1, 'зайвої точки немає');
  same(b.history.length, steps, 'і порожнього кроку назад теж');
});

scenario('Точка пальцем, що поїхав, — рух полотна, а не точка', function () {
  var b = engine().b;
  b.setTool('point');
  b._pointerDown(finger(330, 100, 100));
  b._pointerMove(finger(330, 130, 100));
  b._pointerMove(finger(330, 160, 100));
  b._pointerUp(finger(330, 160, 100));
  same(b.items().length, 0, 'точки немає');
  same(b.cam.x, -60, 'полотно пішло за пальцем');
});

scenario('Лінія пальцем: два дотики — дві точки й відрізок між ними', function () {
  var b = engine().b;
  b.setTool('link');
  b._pointerDown(finger(335, 100, 100)); b._pointerUp(finger(335, 100, 100));
  b._pointerDown(finger(336, 300, 100)); b._pointerUp(finger(336, 300, 100));
  same(b.items().filter(function (i) { return i.t === 'o'; }).length, 2, 'дві точки');
  same(b.items().filter(function (i) { return i.t === 'c'; }).length, 1, 'відрізок між ними');
});

scenario('Штрих першим пальцем, потім другий — штриха й кроку немає', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(finger(340, 100, 100));
  b._pointerMove(finger(340, 130, 110));
  b._pointerDown(finger(341, 400, 300));
  same(b.draft, null, 'почате першим пальцем скасовано');
  b._pointerMove(finger(340, 120, 120));
  b._pointerMove(finger(341, 420, 320));
  b._pointerUp(finger(340, 120, 120));
  b._pointerUp(finger(341, 420, 320));
  same(b.items().length, 0, 'на дошці нічого');
  same(b.history.length, 0, 'в історії нічого');
});

scenario('Фігура першим пальцем, потім масштаб — порожнього кроку назад немає', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.setTool('shape');
  b._pointerDown(finger(350, 400, 300));
  b._pointerMove(finger(350, 450, 340));
  b._pointerDown(finger(351, 600, 500));
  b._pointerUp(finger(350, 450, 340));
  b._pointerUp(finger(351, 600, 500));
  same(b.items().length, 1, 'фігури немає');
  b.undo();
  same(b.items().length, 0, 'перший же крок назад прибрав штрих, а не «нічого»');
});

scenario('Гумка пальцем: дотик першого пальця масштабу нічого не стирає, рух — стирає', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var steps = b.history.length, whole = JSON.stringify(b.items());
  b.setTool('eraser');
  b._pointerDown(finger(360, 130, 105));                   // на штриху
  same(b.items().length, 1, 'дотик сам по собі не стер');
  b._pointerDown(finger(361, 500, 500));                   // це був масштаб
  b._pointerMove(finger(360, 140, 110));
  b._pointerUp(finger(360, 140, 110));
  b._pointerUp(finger(361, 500, 500));
  same(b.items().length, 1, 'штрих цілий');
  same(b.history.length, steps, 'кроку не додалось');

  b._pointerDown(finger(362, 100, 100));
  b._pointerMove(finger(362, 130, 105));
  b._pointerUp(finger(362, 130, 105));
  ok(JSON.stringify(b.items()) !== whole, 'повели гумкою — стерла');
  b.undo();
  same(JSON.stringify(b.items()), whole, 'крок назад повернув');
});

scenario('Перетягування першим пальцем, потім масштаб — обʼєкт на своєму місці', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  var x0 = b.items()[0].d[0], steps = b.history.length;
  b.setTool('select');
  b._pointerDown(finger(370, 130, 105));
  b._pointerMove(finger(370, 170, 105));
  b._pointerDown(finger(371, 500, 500));
  same(b.items()[0].d[0], x0, 'посунуте вернулось');
  same(b.history.length, steps, 'кроку не додалось');
  b._pointerUp(finger(370, 170, 105));
  b._pointerUp(finger(371, 500, 500));
});

scenario('Текст пальцем: поле — коли підняли (тоді iPhone відкриває клавіатуру), мишею — одразу', function () {
  var placed = [];
  var b = engine({ onTextPlace: function (w, s, kind) { placed.push(kind); } }).b;
  b.setTool('text');
  b._pointerDown(finger(380, 200, 200));
  same(placed.length, 0, 'дотик — ще не поле');
  b._pointerUp(finger(380, 202, 201));
  same(placed.join(), 'touch', 'підняли — поле, і рушій каже, що це палець');
  b._pointerDown(finger(381, 200, 200));
  b._pointerUp(finger(381, 200, 200, { type: 'pointercancel' }));
  same(placed.length, 1, 'перерваний дотик поля не відкриває');
  b._pointerDown(ev(300, 300, { pointerId: 382, pointerType: 'mouse' }));
  same(placed.join(), 'touch,mouse', 'мишею — одразу, як було');
});

scenario('Текст пером графічного планшета на компʼютері — одразу, як мишею; стилусом телефона — коли підняли', function () {
  var placed = [];
  var pc = engine({ onTextPlace: function (w, s, kind) { placed.push(kind); } }).b;
  pc.setTool('text');
  pc._pointerDown(penEv(383, 200, 200));
  same(placed.join(), 'pen', 'компʼютер: поле на натисканні пера');
  pc._pointerMove(penEv(383, 240, 200));
  pc._pointerUp(penEv(383, 240, 200));
  same(pc.cam.x + ',' + pc.cam.y, '0,0', 'і перо, що поїхало, полотна не рухає');

  var got = [];
  var ph = engine({ touch: true, onTextPlace: function (w, s, kind) { got.push(kind); } }).b;
  ph.setTool('text');
  ph._pointerDown(penEv(384, 200, 200));
  same(got.length, 0, 'телефон: дотик стилусом — ще не поле');
  ph._pointerUp(penEv(384, 200, 200));
  same(got.join(), 'pen', 'підняли — поле');
});

scenario('Текст: права кнопка миші рухає полотно, а не відкриває поле', function () {
  var placed = [];
  var b = engine({ onTextPlace: function () { placed.push(1); } }).b;
  b.setTool('text');
  b._pointerDown(ev(300, 300, { pointerId: 385, pointerType: 'mouse', button: 2 }));
  b._pointerMove(ev(260, 300, { pointerId: 385, pointerType: 'mouse', button: 2 }));
  b._pointerUp(ev(260, 300, { pointerId: 385, pointerType: 'mouse', button: 2 }));
  same(placed.length, 0, 'поля немає');
  same(b.cam.x, 40, 'полотно пішло за мишею');
  b._pointerDown(ev(300, 300, { pointerId: 386, pointerType: 'mouse', button: 1 }));
  b._pointerUp(ev(300, 300, { pointerId: 386, pointerType: 'mouse', button: 1 }));
  same(placed.length, 0, 'середня кнопка без руху — теж без поля');
});

scenario('Пальцем у тонку лінію влучити легше, ніж мишею', function () {
  var b = engine().b;
  stroke(b, 100, 100);                                      // (100,100)→(130,110)→(160,100)
  b.setTool('select');
  b._pointerDown(ev(130, 124, { pointerId: 390, pointerType: 'mouse' }));
  b._pointerUp(ev(130, 124, { pointerId: 390, pointerType: 'mouse' }));
  same(b.selection.length, 0, 'мишею за 14 px — повз');
  b._pointerDown(finger(391, 130, 124));
  b._pointerUp(finger(391, 130, 124));
  same(b.selection.length, 1, 'пальцем за 14 px — влучив');
});

/* ---------- Телефон: екран ---------- */

scenario('Вигляд слайда запамʼятовує розмір екрана', function () {
  var b = engine().b;
  stroke(b, 100, 100);
  b.saveCurrentView();
  same(b.slide.view.w + 'x' + b.slide.view.h, '1000x700', 'ширина й висота екрана в збереженому вигляді');
});

scenario('Слайд, підготовлений на ноутбуці, на телефоні вміщується, а не обрізається', function () {
  var b = engine({ w: 375, h: 600 }).b;
  b.setSlide({ id: 'sl2', items: [{ id: 'q', t: 'l', c: '#000', w: 3, a: [0, 0, 1300, 700] }],
               view: { x: 0, y: 0, s: 1, w: 1300, h: 700 } });
  ok(Math.abs(b.scale - 375 / 1300) < 1e-9, 'масштаб — щоб уся ширина влізла');
  var c = b.toScreen(650, 350);
  ok(Math.abs(c.x - 187.5) < 1e-6 && Math.abs(c.y - 300) < 1e-6, 'середина збереженого вигляду — посередині екрана');

  var d = engine().b;                                     // компʼютер: як і було
  d.setSlide({ id: 'sl3', items: [{ id: 'q', t: 'l', c: '#000', w: 3, a: [0, 0, 1300, 700] }],
               view: { x: 10, y: 20, s: 1, w: 1300, h: 700 } });
  same(d.scale + ' ' + d.cam.x + ',' + d.cam.y, '1 10,20', 'на компʼютері вигляд саме такий, яким збережений');
});

scenario('Поворот телефона: посередині екрана те саме місце; полотно не важче за 2× пікселів', function () {
  var e = engine({ w: 375, h: 700, touch: true, dpr: 3 });
  var b = e.b;
  b.resize();
  same(e.canvas.width, 750, 'щільність полотна — 2, а не 3');
  b.cam = { x: 40, y: 80 }; b.scale = 2;
  var mid = b.toWorld(375 / 2, 350);
  e.size.w = 700; e.size.h = 375;
  b.resize();
  var now = b.toWorld(350, 375 / 2);
  ok(Math.abs(now.x - mid.x) < 1e-9 && Math.abs(now.y - mid.y) < 1e-9, 'центр той самий');

  var pc = engine();                                       // компʼютер: лівий верхній кут на місці
  pc.b.cam = { x: 40, y: 80 };
  pc.size.w = 800; pc.size.h = 600;
  pc.b.resize();
  same(pc.b.cam.x + ',' + pc.b.cam.y, '40,80', 'на компʼютері камера не зсувається');
});

scenario('Третій палець посеред масштабу не пише; підняли один із трьох — полотно не стрибає', function () {
  var b = engine().b;
  b.setTool('pen');
  b._pointerDown(finger(400, 300, 300));
  b._pointerDown(finger(401, 500, 300));
  b._pointerDown(finger(402, 400, 500));                   // третій
  b._pointerMove(finger(402, 420, 520));
  same(b.draft, null, 'третій палець штриха не почав');
  b._pointerUp(finger(400, 300, 300));                     // підняли один із перших двох
  var cam = b.cam.x + ',' + b.cam.y + ',' + b.scale;
  b._pointerMove(finger(401, 500, 300));                   // ті, що лишились, — на місці
  b._pointerMove(finger(402, 420, 520));
  same(b.cam.x + ',' + b.cam.y + ',' + b.scale, cam, 'без руху пальців — без руху полотна');
  b._pointerMove(finger(401, 510, 300));
  b._pointerMove(finger(402, 430, 520));
  ok(Math.abs(b.cam.x - (-10)) < 1e-6 && Math.abs(b.scale - 1) < 1e-9, 'два, що лишились, рухають полотно як звичайно');
  b._pointerUp(finger(401, 510, 300));
  b._pointerUp(finger(402, 430, 520));
  same(b.items().length, 0, 'на дошці нічого');
});

scenario('«Вмістити все»: на компʼютері поля ті самі 60 px, на телефоні — вужчі', function () {
  var item = { id: 'q', t: 'l', c: '#000', w: 3, a: [0, 0, 1000, 500] };
  var d = engine().b;
  d.slide.items.push(JSON.parse(JSON.stringify(item)));
  d.fit();
  ok(Math.abs(d.scale - Math.min(880 / 1000, 580 / 500)) < 0.02, 'компʼютер: як і було (60 px з кожного боку)');
  var p = engine({ w: 375, h: 600 }).b;
  p.slide.items.push(JSON.parse(JSON.stringify(item)));
  p.fit();
  ok(p.scale > (375 - 120) / 1000 + 0.05, 'телефон: креслення займає більше ширини');
});

scenario('Рамка виділення біля краю екрана — дошка їде сама й виділяє далі (як у Miro)', function () {
  var d = engine().b;                                     // екран 1000×700, видно x 0..1000
  d.slide.items.push({ id: 'near', t: 'l', c: '#000', w: 3, a: [100, 100, 200, 200] });
  d.slide.items.push({ id: 'far', t: 'l', c: '#000', w: 3, a: [1500, 100, 1600, 200] });
  d.setTool('select');
  pid++;
  d._pointerDown(ev(50, 50));
  d._pointerMove(ev(500, 250));
  ok(d._autoPan == null, 'посеред екрана — дошка стоїть');
  d._pointerMove(ev(995, 250));                           // упритул до правого краю
  for (var i = 0; i < 60; i++) d._autoPanStep(16);        // одна секунда
  ok(d.cam.x > 1000, 'за секунду — понад екран праворуч, а не повзком (cam.x = ' + Math.round(d.cam.x) + ')');
  var c1 = d.cam.x;
  for (i = 0; i < 60; i++) d._autoPanStep(16);
  ok(d.cam.x - c1 > c1 * 1.5, 'тримаєш довше — розганяється (' + Math.round(c1) + ' → ' + Math.round(d.cam.x - c1) + ' за другу секунду)');
  ok(Math.abs(d.cam.y) < 1e-9, 'лише туди, куди край, — не вниз');
  var ids = d.selection.map(function (x) { return x.id; }).sort().join(',');
  same(ids, 'far,near', 'рамка дотягнулась до того, чого не було видно');
  d._pointerMove(ev(500, 250));
  var cx = d.cam.x;
  d._autoPanStep(16);
  ok(d.cam.x === cx, 'повернули курсор усередину — зупинилась');
  d._pointerUp(ev(500, 250));
});

scenario('Перетягування обʼєкта до краю — дошка їде, обʼєкт лишається під курсором', function () {
  var d = engine().b;
  d.slide.items.push({ id: 'a', t: 'l', c: '#000', w: 3, a: [400, 300, 500, 300] });
  d.setTool('select');
  pid++;
  d._pointerDown(ev(450, 300));
  d._pointerMove(ev(700, 300));
  d._pointerMove(ev(5, 300));                             // до лівого краю
  for (var i = 0; i < 60; i++) d._autoPanStep(16);
  var it = d.items()[0], w = d.toWorld(5, 300);
  ok(d.cam.x < -200, 'дошка поїхала ліворуч');
  ok(Math.abs((it.a[0] + it.a[2]) / 2 - w.x) < 1, 'обʼєкт їде разом із курсором');
  d._pointerUp(ev(5, 300));
  var cx = d.cam.x;
  d._autoPanStep(16);
  ok(d.cam.x === cx && d._autoPan == null, 'відпустили — стоп');
});

scenario('Проміжки між виділеним: розсунути й зсунути, рівно, перше на місці', function () {
  var d = engine().b;
  // рядок сторінок 100 завширшки з нерівними проміжками 20 і 40
  [[0, 0, 100, 140], [120, 0, 220, 140], [260, 0, 360, 140]].forEach(function (a, i) {
    d.slide.items.push({ id: 'p' + i, t: 'l', c: '#000', w: 3, a: a.slice() });
  });
  d.setSelection(d.items().slice());
  function xs() { return d.items().map(function (x) { return x.a[0]; }).join(','); }
  d.spaceSelection(1);
  var a = d.items().map(function (x) { return x.a; });
  var g1 = a[1][0] - a[0][2], g2 = a[2][0] - a[1][2];
  ok(Math.abs(g1 - g2) < 0.2, 'проміжки рівні (' + g1 + ', ' + g2 + ')');
  ok(g1 > 30, 'розсунуло — більше за середній 30 (' + g1 + ')');
  same(a[0][0], 0, 'перша сторінка на місці');
  ok(a[0][1] === 0 && a[2][1] === 0, 'по вертикалі нічого не зсунулось');
  for (var i = 0; i < 30; i++) d.spaceSelection(-1);
  a = d.items().map(function (x) { return x.a; });
  same(a[1][0] - a[0][2], 0, 'зсувати можна до впритул, але не внахлест');
  same(xs(), '0,100,200', 'порядок той самий');
  // стовпчик — сам здогадується, що вниз
  var c = engine().b;
  [[0, 0, 100, 50], [0, 80, 100, 130]].forEach(function (a2, i) { c.slide.items.push({ id: 'c' + i, t: 'l', c: '#000', w: 3, a: a2 }); });
  c.setSelection(c.items().slice());
  c.spaceSelection(1);
  ok(c.items()[1].a[1] > 80 && c.items()[1].a[0] === 0, 'стовпчик розсувається вниз, а не вбік');
});

scenario('Поміняти місцями: двоє — навхрест, рядок лишається рівним', function () {
  var d = engine().b;
  // вужче й ширше фото в рядку, проміжок 40, верхи на одній лінії
  [[0, 0, 300, 400], [340, 0, 940, 400]].forEach(function (a, i) {
    d.slide.items.push({ id: 'p' + i, t: 'i', k: 'k' + i, r: 1, a: a });
  });
  var p0 = d.items()[0], p1 = d.items()[1];
  d.setSelection([p0, p1]);
  d.swapSelection();
  same(p1.a.join(','), '0,0,600,400', 'широке стало першим, з того самого краю');
  same(p0.a.join(','), '640,0,940,400', 'вузьке — другим, проміжок той самий (40)');
  d.undo();
  same(d.items()[0].a.join(','), '0,0,300,400', 'одним кроком назад — як було');
});

/* Скриншот 02.12: два фото зошита й чотири рисочки пера поруч, усі
   виділені рамкою. Рисочки ставали «місцями», і фото налізли одне на одне. */
scenario('Поміняти місцями: два фото серед дрібних штрихів — міняються лише фото', function () {
  var d = engine().b;
  d.slide.items.push({ id: 'f0', t: 'i', k: 'k0', r: 0.75, a: [130, 20, 300, 245] });
  d.slide.items.push({ id: 'f1', t: 'i', k: 'k1', r: 0.75, a: [420, 20, 590, 240] });
  [[10, 100, 18, 108], [380, 30, 388, 42], [560, 90, 566, 98], [700, 40, 706, 48]].forEach(function (a, i) {
    d.slide.items.push({ id: 's' + i, t: 'l', c: '#e00', w: 2, a: a });
  });
  var all = d.items().slice();
  var before = all.slice(2).map(function (x) { return x.a.join(','); }).join(' ');
  d.setSelection(all.slice());
  d.swapSelection();
  same(all[1].a.slice(0, 2).join(','), '130,20', 'праве фото стало на місце лівого');
  same(all[0].a.slice(0, 2).join(','), '420,20', 'ліве — на місце правого');
  same(all.slice(2).map(function (x) { return x.a.join(','); }).join(' '), before, 'штрихи не зрушили');
});

scenario('Поміняти місцями без фото: крихти не стають місцями', function () {
  var d = engine().b;
  d.slide.items.push({ id: 'a', t: 'l', c: '#000', w: 3, a: [0, 0, 200, 100] });
  d.slide.items.push({ id: 'b', t: 'l', c: '#000', w: 3, a: [300, 0, 500, 100] });
  d.slide.items.push({ id: 'c', t: 'l', c: '#000', w: 2, a: [240, 40, 246, 46] });
  var it = d.items().slice();
  d.setSelection(it.slice());
  d.swapSelection();
  same(it[1].a.slice(0, 2).join(',') + ' ' + it[0].a.slice(0, 2).join(','), '0,0 300,0', 'великі помінялись');
  same(it[2].a.join(','), '240,40,246,46', 'крихта лишилась');
});

/* Скриншот 05.12: чотири фото рядком, стрілки над першим і четвертим.
   Рамкою їх двох не виділити — захоплює й середні. «Поміняти з…»: одне
   виділене, дотик до іншого — міняються лише ці двоє. */
scenario('Поміняти з…: перше й четверте фото, середні на місці', function () {
  var d = engine().b;
  [[0, 0, 100, 80], [140, 0, 240, 80], [280, 0, 380, 80], [420, 0, 520, 80]].forEach(function (a, i) {
    d.slide.items.push({ id: 'r' + i, t: 'i', k: 'k' + i, r: 1.25, a: a });
  });
  var r = d.items().slice();
  d.setSelection([r[0]]);
  d.swapWith(r[0], r[3]);
  same(r[3].a.join(','), '0,0,100,80', 'четверте стало першим');
  same(r[0].a.join(','), '420,0,520,80', 'перше — на місце четвертого');
  same(r[1].a.join(',') + ' ' + r[2].a.join(','), '140,0,240,80 280,0,380,80', 'середні не зрушили');
  ok(d.selection.length === 1 && d.selection[0] === r[3], 'виділене — те, якого торкнулись');
  d.undo();
  same(d.items()[0].a.join(','), '0,0,100,80', 'одним кроком назад — як було');
});

scenario('Поміняти з…: сам із собою чи на дошці «лише дивитися» — нічого', function () {
  var d = engine().b;
  d.slide.items.push({ id: 'z', t: 'i', k: 'k', r: 1, a: [0, 0, 50, 50] });
  var z = d.items()[0];
  d.swapWith(z, z);
  same(z.a.join(','), '0,0,50,50', 'той самий обʼєкт — без змін');
});

scenario('Поміняти місцями: більше двох — по колу, рядками', function () {
  var d = engine().b;
  // сітка 2×2 однакових фото: 1 2 / 3 4
  [[0, 0, 100, 100], [120, 0, 220, 100], [0, 120, 100, 220], [120, 120, 220, 220]].forEach(function (a, i) {
    d.slide.items.push({ id: 'q' + i, t: 'i', k: 'k' + i, r: 1, a: a });
  });
  var q = d.items().slice();
  d.setSelection(q.slice());
  d.swapSelection();
  same(q[0].a.slice(0, 2).join(','), '120,0', 'перше — на місце другого');
  same(q[1].a.slice(0, 2).join(','), '0,120', 'друге — на початок наступного рядка');
  same(q[3].a.slice(0, 2).join(','), '0,0', 'останнє — на перше місце');
  ok(d.selection.length === 4, 'виділення лишається — можна тиснути ще');
});

scenario('Кілька фото з компʼютера: сітка однакової висоти, по порядку', function () {
  var B = engine().Board;
  var boxes = B.gridBoxes([{ w: 300, h: 400 }, { w: 800, h: 600 }, { w: 300, h: 400 }], 400, 40);
  same(boxes.map(function (b) { return b.h; }).join(','), '400,400,400', 'однакова висота');
  same(boxes.map(function (b) { return b.y; }).join(','), '0,0,0', 'троє — одним рядком');
  same(boxes[1].x, 300 + 40, 'друге — одразу за першим, через проміжок');
  same(Math.round(boxes[1].w), Math.round(400 * 800 / 600), 'пропорції збережено');
  var six = B.gridBoxes(new Array(6).fill({ w: 3, h: 4 }), 400, 40);
  same(six.map(function (b) { return b.y; }).join(','), '0,0,0,440,440,440', 'шість — два рядки по три');
  same(six[3].x, 0, 'новий рядок — з лівого краю');
  same(B.gridBoxes(new Array(4).fill({ w: 1, h: 1 }), 100, 10).filter(function (b) { return b.y === 0; }).length, 4,
    'четверо — ще одним рядком');
  same(B.gridBoxes(new Array(30).fill({ w: 1, h: 1 }), 100, 10).filter(function (b) { return b.y === 0; }).length, 5,
    'багато — не ширше пʼяти');
  same(B.fileOrder([{ name: 'IMG_10.jpg' }, { name: 'IMG_2.jpg' }, { name: 'IMG_1.jpg' }])
    .map(function (f) { return f.name; }).join(','), 'IMG_1.jpg,IMG_2.jpg,IMG_10.jpg', 'порядок — як у теці за назвою (2 раніше за 10)');
});

scenario('Коли учень опублікував: підпис для репетитора', function () {
  var B = engine().Board;
  var now = new Date(2026, 11, 2, 18, 0).getTime();
  function at(d, h, m) { return new Date(2026, 11, d, h, m).getTime(); }
  same(B.pubInfo([{ by: 'student', pubAt: at(2, 14, 32) }], now), 'Учень · сьогодні 14:32', 'сьогодні — лише час');
  same(B.pubInfo([{ by: 'student', pubAt: at(1, 9, 5) }], now), 'Учень · учора 09:05', 'учора');
  same(B.pubInfo([{ by: 'student', pubAt: new Date(2026, 10, 27, 20, 0).getTime() }], now), 'Учень · 27 лист. 20:00', 'раніше — дата');
  same(B.pubInfo([{ by: 'student', pubAt: new Date(2025, 10, 27, 20, 0).getTime() }], now), 'Учень · 27 лист. 2025 20:00', 'інший рік — з роком');
  same(B.pubInfo([{ by: 'student', pubAt: at(2, 14, 40) }, { by: 'student', pubAt: at(2, 14, 32) }, { t: 'p' }], now),
    'Учень · сьогодні 14:32–14:40', 'кілька — від першого до останнього, своє не рахується');
  same(B.pubInfo([{ by: 'student', pubAt: at(1, 22, 0) }, { by: 'student', pubAt: at(2, 8, 15) }], now),
    'Учень · учора 22:00 – сьогодні 08:15', 'через північ — обидві дати');
  same(B.pubInfo([{ by: 'student', pubAt: at(2, 14, 32) }, { by: 'student', pubAt: at(2, 14, 32) + 20000 }], now),
    'Учень · сьогодні 14:32', 'та сама хвилина — один час');
  same(B.pubInfo([{ t: 'p' }, { by: 'student' }], now), '', 'без часу (своє чи старе учнівське) — нічого');
});

scenario('Журнал учня: що, коли й де — для колонки «Учень»', function () {
  var B = engine().Board;
  var t0 = new Date(2026, 11, 2, 14, 0).getTime(), MIN = 60000;
  function st(id, x, at, extra) {
    return Object.assign({ id: id, t: 'p', by: 'student', d: [x, 100, x + 50, 140], w: 3, pubAt: at }, extra || {});
  }
  var slides = [
    { id: 's1', items: [
      { id: 'mine', t: 'p', d: [0, 0, 10, 10] },                        // своє — не в журналі
      st('a', 100, t0), st('b', 200, t0 + 1 * MIN), st('c', 300, t0 + 2 * MIN),   // один сеанс письма
      st('d', 900, t0 + 20 * MIN),                                      // перерва — новий запис
      { id: 'ph', t: 'i', by: 'student', a: [500, 500, 900, 800], k: 'img1', pubAt: t0 + 10 * MIN },
      { id: 'old', t: 'p', by: 'student', d: [50, 50, 60, 60] }         // до оновлення — без часу
    ] },
    { id: 's2', title: 'ДЗ', items: [
      { id: 'tx', t: 'x', by: 'student', p: [10, 40], v: 'Відповідь: x = 5, бо дискримінант дорівнює нулю', s: 20, pubAt: t0 + 21 * MIN }
    ] }
  ];
  var log = B.studentLog(slides);
  same(log.map(function (e) { return e.kind + ':' + e.ids.join('+'); }).join(' | '),
    'text:tx | draw:d | photo:ph | draw:a+b+c | draw:old', 'новіше зверху; штрихи підряд — один запис; без часу — наприкінці');
  same(log[3].from + '|' + log[3].to, t0 + '|' + (t0 + 2 * MIN), 'сеанс — від першого до останнього штриха');
  same(log[3].slide + ' ' + log[0].slide + ' ' + log[0].sid, '0 1 s2', 'номер і id слайда');
  same(JSON.stringify(log[3].bounds), JSON.stringify({ x1: 100, y1: 100, x2: 350, y2: 140 }), 'межі — усіх штрихів сеансу');
  same(log[2].bounds.x1 + ',' + log[2].bounds.y2, '500,800', 'межі фото');
  same(log[0].text, 'Відповідь: x = 5, бо дискримінант дорів…', 'текст — перші 39 знаків');
  ok(log[4].from == null, 'старе — без часу');
  same(B.studentLog([{ id: 's', items: [{ id: 'm', t: 'p', d: [0, 0, 1, 1] }] }]).length, 0, 'учень нічого не робив — порожньо');
  same(B.pubWhen(t0, t0 + 2 * MIN, t0 + 60 * MIN), 'сьогодні 14:00–14:02', 'час запису — як у підказці');
});

scenario('Показати вставлений рядок: з 2 % наближає, але не далі заданої межі', function () {
  var d = engine().b;
  d.scale = 0.02;
  d.showBounds({ x1: 0, y1: 0, x2: 2200, y2: 520 }, 1);
  ok(Math.abs(d.scale - 880 / 2200) < 0.01, 'довгий рядок — вміщено цілим (' + d.scale.toFixed(3) + ')');
  d.scale = 0.02;
  d.showBounds({ x1: 0, y1: 0, x2: 370, y2: 520 }, 1);
  ok(d.scale === 1, 'одна сторінка — не більше 100 %');
});

scenario('Вигляд без розміру екрана: на телефоні — усе написане, на планшеті — як збережено', function () {
  var it = [{ id: 'q', t: 'l', c: '#000', w: 3, a: [0, 0, 1300, 700] }];
  var ph = engine({ w: 375, h: 600 }).b;
  ph.setSlide({ id: 's1', items: JSON.parse(JSON.stringify(it)), view: { x: 0, y: 0, s: 1 } });
  ok(ph.scale < 0.5, 'телефон вмістив слайд');
  var tb = engine({ w: 1024, h: 700, touch: true }).b;
  tb.setSlide({ id: 's2', items: JSON.parse(JSON.stringify(it)), view: { x: 5, y: 6, s: 1.5 } });
  same(tb.scale + ' ' + tb.cam.x + ',' + tb.cam.y, '1.5 5,6', 'планшет відкрив збережений вигляд');
});

/* ---------- Дуга ---------- */

function arcGesture(b, cx, cy, sx, sy, path) {
  b.setTool('arc');
  pid++;
  b._pointerDown(ev(cx, cy));                 // центр
  b._pointerMove(ev(sx, sy));                 // до початку дуги
  b._pointerUp(ev(sx, sy));
  pid++;
  b._pointerDown(ev(sx, sy));                 // по колу
  path.forEach(function (q) { b._pointerMove(ev(q[0], q[1])); });
  var last = path[path.length - 1];
  b._pointerUp(ev(last[0], last[1]));
}
function arcs(b) { return b.items().filter(function (i) { return i.t === 'q'; }); }

scenario('Дуга як циркулем: центр, радіус, розмах за рукою', function () {
  var b = engine().b;
  var steps = b.history.length;
  arcGesture(b, 100, 100, 200, 100, [[171, 171], [100, 200], [29, 171], [1, 103]]);
  var q = arcs(b)[0];
  ok(!!q, 'дугу намальовано');
  same(q && q.o.join(','), '100,100', 'центр там, де натиснули');
  same(q && q.r, 100, 'радіус — до початку дуги');
  same(q && q.a0, 0, 'початок — праворуч від центра');
  same(q && q.s, 180, 'розмах ~180° прилип точно до 180°');
  same(b.history.length, steps + 1, 'один крок історії на всю дугу');
  ok(b.items().some(function (it) { return it.t === 'q'; }) && b.undo() && arcs(b).length === 0, 'крок назад прибрав дугу цілком');
});

scenario('Розгорнутий кут: точка на прямій — дуга від променя до протилежного', function () {
  var b = engine().b;
  b.slide.items.push({ id: 'ln', t: 'l', c: '#000', w: 3, a: [0, 100, 300, 100] });
  // центр трохи повз пряму, початок трохи під кутом — усе прилипає
  arcGesture(b, 101, 101, 160, 106, [[130, 150], [100, 160], [60, 140], [42, 108]]);
  var q = arcs(b)[0];
  ok(!!q, 'дугу намальовано');
  same(q && q.a0, 0, 'початок прилип до прямої');
  same(q && Math.abs(q.s), 180, 'кінець — на протилежному промені: рівно 180°');
});

scenario('Дуга: влучання лише в саму дугу, кінцем міняється розмах, Escape скасовує', function () {
  var b = engine().b;
  arcGesture(b, 100, 100, 200, 100, [[171, 171], [100, 200]]);
  var q = arcs(b)[0];
  same(q && q.s, 90, 'чверть кола');
  b.setTool('select');
  ok(b._hitTest(171, 171) === q, 'точка на дузі — влучання');
  ok(b._hitTest(100, 0) !== q, 'протилежний бік кола — повз');
  b.setSelection([q]);
  var h = b._handles().filter(function (x) { return x.id === 'q1'; })[0];
  ok(!!h, 'у дуги є ручка кінця');
  pid++;
  b._pointerDown(ev(h.x, h.y));
  b._pointerMove(ev(1, 101));
  b._pointerUp(ev(1, 101));
  same(q.s, 180, 'кінцем дотягнули до 180°');
  // недомальована дуга скасовується
  var n = b.items().length;
  b.setTool('arc');
  pid++;
  b._pointerDown(ev(300, 300)); b._pointerMove(ev(380, 300)); b._pointerUp(ev(380, 300));
  ok(b.cancelArc(), 'Escape: є що скасувати');
  same(b.items().length, n, 'нічого не додалось');
});

/* ---------- Присутність: курсор учня в кабінеті й навпаки ---------- */

// курсор гостя на дошці (перший, якщо їх кілька)
function peerEl(b) { for (var k in b.peers) return b.peers[k].el; return null; }

/* Два рушії (кабінет і сторінка учня), між ними — уявний канал: повідомлення
   копіюється, як через мережу. */
function presencePair() {
  var pT = null, pS = null, sent = [], sentData = [], peersT = [];
  var T = engine({ dom: true, onCursor: function (w, sl) { if (pT) pT.cursor(w, sl); } });
  var St = engine({ dom: true, onCursor: function (w, sl) { if (pS) pS.cursor(w, sl); } });
  // мережа: повідомлення доходять не в ту ж мить, а коли «дійде черга» (net)
  var wireQ = [], down = false;          // down — зʼєднання впало: усе, що шлють, губиться
  function wire(from, to) {
    return function (ev, d) {
      if (down) return;
      sent.push(from + ':' + ev);
      sentData.push({ from: from, ev: ev, d: JSON.parse(JSON.stringify(d)) });
      wireQ.push(function () { var p = to(); if (p) p.message(ev, JSON.parse(JSON.stringify(d))); });
    };
  }
  function net() { for (var k = 0; wireQ.length && k < 100; k++) wireQ.shift()(); }
  // як у справжніх сторінках: кабінет свого не показує, учень чужого не малює
  pT = T.Board.presence(T.b, {
    me: 'tutor', other: 'student', color: '#E5484D', name: function () { return 'Марія'; }, mine: false,
    send: wire('T', function () { return pS; }),
    onPeer: function (info) { peersT.push(info); }
  });
  pS = St.Board.presence(St.b, {
    me: 'student', other: 'tutor', theirs: false,
    send: wire('S', function () { return pT; })
  });
  net();
  return { T: T.b, S: St.b, pT: pT, pS: pS, sent: sent, sentData: sentData, peersT: peersT, net: net,
    setDown: function (v) { down = v; } };
}

scenario('Присутність: обидва знають одне про одного, курсор учня їде в кабінет', function () {
  var x = presencePair();
  ok(x.pT.here() && x.pS.here(), 'обидва знають, що інший на дошці (hi і відповідь)');
  same(x.pT.peer() && x.pT.peer().sl, 'sl1', 'репетитор знає слайд учня ще до руху мишею');
  pid++;
  x.S._pointerMove(ev(300, 200)); x.net();
  var p = x.pT.peer();
  same(p && p.x + ',' + p.y, '300,200', 'курсор учня приїхав у кабінет у координатах дошки');
  var el = peerEl(x.T);
  same(el && el.style.opacity, '1', 'той самий слайд — курсор видно');
  same(el && el.style.transform, 'translate(300px,200px)', 'курсор стоїть там, де рука учня');
  same(el && el.querySelector('span').textContent, 'Марія', 'на курсорі — ім’я учня');
  var n = x.sent.length;
  x.S._pointerMove(ev(310, 205)); x.net();
  same(x.sent.length, n, 'наступний рух у межах 90 мс чекає — канал не засипаємо');
  x.T.cam = { x: 100, y: 50 };
  x.T._placePeers();
  same(el.style.transform, 'translate(200px,150px)', 'зсунули свою дошку — курсор учня на тому ж місці креслення');
  x.pT.stop(); x.pS.stop(); x.net();
});

scenario('Присутність: інший слайд, мишу прибрали, свій же другий пристрій', function () {
  var x = presencePair();
  pid++;
  x.S._pointerMove(ev(300, 200)); x.net();
  x.S.setSlide({ id: 'sl2', items: [] });
  x.pS.slide('sl2'); x.net();
  var p = x.pT.peer();
  same(p && p.sl, 'sl2', 'учень перейшов на інший слайд — кабінет знає котрий');
  same(peerEl(x.T).style.opacity, '0', 'на чужому слайді курсора не видно');
  same(x.peersT[x.peersT.length - 1] && x.peersT[x.peersT.length - 1].sl, 'sl2', 'кабінету сказали про перехід (позначка в шапці)');
  x.pT.stop(); x.pS.stop();
  // свіжа пара: перший рух їде одразу, без 90 мс очікування
  x = presencePair();
  pid++;
  x.S._pointerMove(ev(320, 220)); x.net();
  x.S._onLeave({ pointerType: 'touch' }); x.net();
  ok(isFinite(x.pT.peer().x), 'палець відпустили — курсор лишається');
  x.S._onLeave({ pointerType: 'mouse' }); x.net();
  p = x.pT.peer();
  ok(p && !isFinite(p.x) && p.sl === 'sl1', 'мишу прибрали з дошки — курсор сховано, слайд відомий');
  ok(x.pT.message('cur', { who: 'tutor', sl: 'sl1', x: 5, y: 5 }) && x.pT.peer().x !== 5,
    'свій же другий пристрій учнем не вважається');
  same(x.pT.message('ops', {}), false, 'чужі події (ops) присутність не забирає');
  x.pT.stop(); x.pS.stop(); x.net();
});

scenario('Присутність в один бік: учень репетитора не бачить; «бувай»', function () {
  var x = presencePair();
  ok(x.pS.here(), 'сторінка учня знає, що репетитор тут (є кому слати свій курсор)');
  var n = x.sent.length;
  pid++;
  x.T._pointerMove(ev(100, 100)); x.net();
  same(x.sent.length, n, 'курсор репетитора нікуди не їде');
  x.T.setSlide({ id: 'sl2', items: [] });
  x.pT.slide('sl2'); x.net();
  same(x.sent.length, n, 'і його слайд теж');
  var fromT = x.sentData.filter(function (m) { return m.from === 'T'; });
  ok(fromT.length > 0 && fromT.every(function (m) {
    return (m.ev === 'hi' || m.ev === 'bye') && !('sl' in m.d) && !('x' in m.d) && !('gone' in m.d);
  }), 'від кабінету — лише «я тут», без слайда й курсора');
  // навіть якби старий кабінет надіслав свій курсор — сторінка учня його не малює
  x.pS.message('cur', { who: 'tutor', id: 'old', sl: 'sl1', x: 5, y: 5 });
  same(Object.keys(x.S.peers || {}).length, 0, 'на дошці учня жодного чужого курсора');
  same(x.pS.peer(), null, 'і нічого про те, де репетитор');
  x.pS.stop(); x.net();
  ok(!x.pT.peer() && !x.pT.here(), 'учень закрив дошку — кабінет одразу прибрав його');
  same(x.peersT[x.peersT.length - 1], null, 'і позначку в шапці теж');
  x.pT.stop(); x.net();
});

scenario('Присутність: репетитор пішов — учень свого курсора нікуди не шле', function () {
  var x = presencePair();
  x.pT.stop(); x.net();
  ok(!x.pS.here(), 'сторінка учня знає, що репетитора немає');
  var n = x.sent.length;
  pid++;
  x.S._pointerMove(ev(200, 200)); x.net();
  same(x.sent.length, n, 'рух учня нікуди не їде');
  x.pS.stop(); x.net();
});

scenario('Присутність: сміття в каналі, «бувай» завжди, курсор, що стоїть, не головний', function () {
  var x = presencePair();
  var threw = false;
  try {
    // обʼєкт, який не можна навіть перетворити на рядок (так буває лише навмисно)
    x.pT.message('cur', JSON.parse('{"who":"student","id":"evil","sl":{"toString":1,"valueOf":1},"x":1,"y":1}'));
  } catch (e) { threw = true; }
  ok(!threw, 'підступне повідомлення нічого не ламає');
  for (var i = 0; i < 8; i++) x.pT.message('hi', { who: 'student', id: 'junk' + i, re: 1 });
  ok(Object.keys(x.T.peers).length <= 6, 'чужих «пристроїв» не більше шести');
  ok(x.T.peers['student:junk7'], 'новенький не відкинутий — місце звільнив найстаріший');
  x.pT.stop(); x.pS.stop();

  x = presencePair();
  pid++;
  x.S._pointerMove(ev(300, 200)); x.net();
  for (var t0 = Date.now(); Date.now() - t0 < 3;) {}
  // другий пристрій учня озивається «я тут» зі своїм курсором, що стоїть
  x.pT.message('hi', { who: 'student', id: 'tablet', sl: 'sl1', x: 5, y: 5, re: 1 });
  same(x.pT.peer() && x.pT.peer().x, 300, 'головний — той, хто рухає курсор, а не той, хто озвався');
  x.pT.stop(); x.pS.stop();

  // ніхто ще не відповів, а дошку вже закрили — «бувай» однаково йде
  var sent = [];
  var lone = engine({ dom: true });
  var p = lone.Board.presence(lone.b, { me: 'student', other: 'tutor', theirs: false,
    send: function (ev) { sent.push(ev); } });
  p.stop();
  same(sent.join(','), 'hi,bye', '«бувай» іде, навіть коли того боку ще не чули');
});

scenario('Присутність: зв’язок учня блимнув саме тоді, як він перегорнув слайд', function () {
  var x = presencePair();
  pid++;
  x.S._pointerMove(ev(300, 200)); x.net();
  x.setDown(true);
  x.S.setSlide({ id: 'sl2', items: [] });
  x.pS.slide('sl2'); x.net();
  same(x.pT.peer() && x.pT.peer().sl, 'sl1', 'поки зв’язку немає, кабінет ще думає, що учень на першому слайді');
  x.setDown(false);
  x.pS.joined(); x.net();                       // канал приєднано знову
  same(x.pT.peer() && x.pT.peer().sl, 'sl2', 'щойно зв’язок повернувся — кабінет знає, де учень');
  x.pT.stop(); x.pS.stop();
});

scenario('Присутність: учень з двох пристроїв — два курсори, головний той, що рухається', function () {
  var x = presencePair();
  // другий пристрій учня (телефон) у тому ж каналі
  var St2 = engine({ dom: true });
  var pS2 = St2.Board.presence(St2.b, {
    me: 'student', other: 'tutor', theirs: false,
    send: function (ev, d) { x.pT.message(ev, JSON.parse(JSON.stringify(d))); }
  });
  // відповідь кабінету в каналі чують усі пристрої учня
  pS2.message('hi', { who: 'tutor', id: 'tut1', sl: 'sl1', re: 1 });
  pid++;
  x.S._pointerMove(ev(300, 200)); x.net();
  for (var t0 = Date.now(); Date.now() - t0 < 3;) {}      // телефон рухнув пізніше, а не в ту ж мілісекунду
  pS2.cursor({ x: 50, y: 60 }, 'sl1');
  same(Object.keys(x.T.peers).length, 2, 'у кабінеті два курсори учня, а не один, що стрибає');
  same(x.pT.peer() && x.pT.peer().x, 50, 'значок у шапці веде до того, хто рухав курсор останнім');
  pS2.stop();
  same(Object.keys(x.T.peers).length, 1, 'телефон закрили — його курсор зник, компʼютерний лишився');
  same(x.pT.peer() && x.pT.peer().x, 300, 'головним знову став компʼютер');
  x.pT.stop(); x.pS.stop();
});

/* ---------- Плавність пера: межа між штрихами ---------- */

// кадр, як його зробив би браузер: що просили намалювати — малюється зараз
/* Намальоване — назад у написи: [{ s, x, y, x1, x2 — краї, low — найнижчий рядок, bars — риски }]. Чисельник, рівна риска
   й знаменник читаються як «1/3», ламані обабіч дробу — як дужки; y дробу — місце риски. */
function read(p) {
  var out = [];
  for (var i = 0; i < p.length; i++) {
    if (p[i].op === 'fillText') {
      var a = p[i].a, wide = a[0].length * 8, x1 = a[1] - ({ center: wide / 2, right: wide }[p[i].al] || 0);
      out.push({ s: a[0], x: a[1], y: a[2], font: p[i].font, x1: x1, x2: x1 + wide, low: a[2] });
      continue;
    }
    if (p[i].op !== 'save') continue;
    var end = i, L = null;
    while (p[++end] && /^(?:strokeText|fillText|beginPath|moveTo|lineTo|stroke)$/.test(p[end].op)) { /* один напис Frac.put */ }
    if (p[end] && p[end].op === 'restore') L = label(p.slice(i + 1, end));
    if (L) { out.push(L); i = end; }
  }
  return out;
}
function label(p) {
  var halo = p.some(function (x) { return x.op === 'strokeText'; }), n = p.filter(function (x) { return x.op === 'beginPath'; }).length / (halo ? 2 : 1), line = 0, alien = false, at = [], L = { s: '', x: null, y: null, x1: Infinity, x2: -Infinity, low: -Infinity, bars: [] }, open = 0;
  p.forEach(function (x) {
    if (x.op === 'fillText') { L.s += x.a[0]; L.font = L.font || x.font; if (L.x === null) L.x = x.a[1]; if (L.y === null) L.y = x.a[2];
      L.x1 = Math.min(L.x1, x.a[1]); L.x2 = Math.max(L.x2, x.a[1] + 8 * x.a[0].length); L.low = Math.max(L.low, x.a[2]); }
    if (x.op === 'beginPath') { at = []; line++; }
    if (/To$/.test(x.op)) at.push(x.a);
    if (x.op !== 'stroke' || (halo && line <= n)) return;
    if (at.length > 2) L.s += (at.length > 5 ? '()' : '[]').charAt(open++ % 2);
    else if (at.length === 2 && at[0][1] === at[1][1] && L.s) { L.s += '/'; L.y = at[0][1]; L.bars.push(at); } else alien = true;       // поділки осі — не напис
  });
  return L.bars.length && !alien ? L : null;
}
function frameNow(b) { if (b._raf) { b._raf = null; b._frame(); } }

// штрих так, як пише людина: дотик, рух, відрив — і кадр після кожного
function write(b, x, y) {
  pid++;
  b._pointerDown(penEv(pid, x, y));
  frameNow(b);
  for (var i = 1; i <= 5; i++) { b._pointerMove(penEv(pid, x + i * 6, y + (i % 2) * 4)); frameNow(b); }
  b._pointerUp(penEv(pid, x + 30, y));
  frameNow(b);
}

// списаний слайд: n коротких штрихів
function busySlide(b, n) {
  for (var i = 0; i < n; i++) {
    b.slide.items.push({ id: 'old' + i, t: 'p', c: '#222', w: 3, d: [i * 3, 400, i * 3 + 5, 405, i * 3 + 9, 402] });
  }
}

/* Що видно на полотні — за журналом малювання. Фон на все полотно чи копія
   іншого полотна на все полотно затирають старе; кожна лінія й заливка лягає
   поверх як «path@x,y» (де почалась), напис — як «text:…». Знизу догори. */
function seen(log, canvas) {
  var content = {}, start = {};
  log.forEach(function (p) {
    var c = content[p.cv] || (content[p.cv] = []);
    if (p.op === 'fillRect' && p.a[0] === 0 && p.a[1] === 0 && p.a[2] >= 1000 && p.a[3] >= 700) { content[p.cv] = ['bg']; return; }
    if (p.op === 'drawImage' && p.a[0] && p.a[0].id && p.a[1] === 0 && p.a[2] === 0) {
      content[p.cv] = (content[p.a[0].id] || []).slice();
      return;
    }
    if (p.op === 'beginPath') { start[p.cv] = null; return; }
    if ((p.op === 'moveTo' || p.op === 'arc') && start[p.cv] == null) {
      start[p.cv] = (+p.a[0]).toFixed(1) + ',' + (+p.a[1]).toFixed(1);
      return;
    }
    if (p.op === 'stroke' || p.op === 'fill') { c.push('path@' + start[p.cv]); return; }
    if (p.op === 'fillText') c.push('text:' + p.a[0]);
  });
  return content[canvas.id] || [];
}

scenario('Письмо підряд на списаному слайді: між штрихами не перемальовується весь слайд', function () {
  var b = engine().b;
  busySlide(b, 300);
  b.setTool('pen');
  paint = [];
  b.render(); frameNow(b);
  write(b, 100, 100);                    // перший штрих — тут шар слайда ще будується
  var from = paint.length;
  write(b, 140, 100); write(b, 180, 100); write(b, 220, 100);
  var n = paint.slice(from).filter(function (p) { return p.op === 'stroke'; }).length;
  var v = seen(paint, b.canvas);
  paint = null;
  same(b.items().length, 304, 'усі чотири штрихи лягли на слайд');
  same(b.items().filter(function (it) {
    return v.indexOf('path@' + it.d[0].toFixed(1) + ',' + it.d[1].toFixed(1)) < 0;
  }).length, 0, 'і всі 304 на екрані');
  ok(n > 0 && n < 60, 'три штрихи підряд — малюється лише нове: ' + n + ' ліній, а не всі 300 старих щоразу');
});

scenario('Дошка на сто екранів: у кадрі малюється лише те, що на екрані', function () {
  var e = engine(), b = e.b, i;
  function lines() {
    paint = [];
    b.render(); frameNow(b);
    var at = paint.filter(function (p) { return p.op === 'moveTo'; }).map(function (p) { return p.a.join(); });
    paint = null;
    return b.items().filter(function (it) { return at.indexOf(it.d[0] + ',' + it.d[1]) >= 0; }).map(function (it) { return it.id; }).join(' ');
  }
  function pen(id, d, o) { b.items().push(Object.assign({ id: id, t: 'p', c: '#000', w: 4, d: d }, o)); }
  for (i = 0; i < 200; i++) pen('far' + i, [5000 + i * 90, 100, 5040 + i * 90, 130, 5060 + i * 90, 90]);
  pen('тут', [100, 100, 150, 120, 200, 90]);
  pen('навскіс', [-300, 350, 1400, 360]);                 // жодної точки на екрані, а лінія через увесь
  pen('край', [-60, 200, -30, 210, -1, 220]);             // край товстої лінії ще видно
  pen('товста', [1009, 300, 1030, 310, 1050, 300], { w: 24 });
  pen('зверху', [400, -90, 420, -70, 440, -40]);
  pen('знизу', [400, 760, 420, 780, 440, 740]);
  pen('ліворуч', [-90, 300, -70, 320, -40, 300]);
  pen('праворуч', [1040, 300, 1070, 320, 1090, 300]);
  same(lines(), 'тут навскіс край товста', 'на екрані — усе видиме, і нічого зайвого');
  b.cam = { x: 5000, y: 0 };
  same(lines(), 'far0 far1 far2 far3 far4 far5 far6 far7 far8 far9 far10 far11', 'посунули дошку — видно те, що там');
  b.cam = { x: 0, y: 0 }; b.scale = 0.1;
  ok(/^far0 .*far\d+ тут /.test(lines()) && lines().split(' ').length > 50, 'віддалили — видно більше');
  b.scale = 1;
  var cv = e.Board.renderToCanvas({ items: b.items() }, 400);
  ok(cv.width === 400, 'мініатюра — увесь слайд');
});

scenario('Ореол учнівського не росте, коли дошку віддаляють', function () {
  var e = engine(), b = e.b, C = null;
  b.items().push({ id: 'u', t: 'p', c: '#000', w: 4, d: [100, 100, 150, 120, 200, 90], by: 'student' },
    { id: 'm', t: 'p', c: '#000', w: 4, d: [100, 200, 150, 220, 200, 190] });
  function halo(scale) {
    b.scale = scale;
    paint = [];
    b.render(); frameNow(b);
    C = paint.filter(function (p) { return p.op === 'stroke' && p.lw === 4; }).map(function (p) { return p.sh || 0; });
    paint = null;
    return C.join();
  }
  same([halo(1), halo(2), halo(0.5), halo(0.1)].join(' | '), '9,0 | 9,0 | 4.5,0 | 0,0', 'зблизька — 9 px, далі меншає разом із написаним і зникає');
});

scenario('Віддалений штрих — без зайвих точок, зблизька — точка в точку', function () {
  var e = engine(), b = e.b, d = [], i;
  for (i = 0; i < 400; i++) d.push(100 + i * 2, 300 + (i % 2));
  b.items().push({ id: 'l', t: 'p', c: '#000', w: 4, d: d });
  function curve(scale) {
    b.scale = scale;
    paint = [];
    b.render(); frameNow(b);
    var got = paint.filter(function (p) { return p.op === 'quadraticCurveTo' || p.op === 'lineTo' && p.a[0] === 898; });
    paint = null;
    return got;
  }
  same([curve(1).length, curve(0.3).length].join(), '399,399', 'поки написане читається — усі точки');
  var far = curve(0.05);
  ok(far.length < 70 && far.length > 20, 'здалека — досить і ' + far.length);
  same(far[far.length - 1].a.join(), '898,301', 'а кінець — на місці');
});

scenario('Написане видно одразу й таким самим, як після повного перемальовування', function () {
  var b = engine().b;
  busySlide(b, 40);
  b.setTool('pen');
  paint = [];
  b.render(); frameNow(b);
  write(b, 100, 100);
  write(b, 300, 120);
  var now = seen(paint, b.canvas);
  b.render(); frameNow(b);                // повне перемальовування — еталон
  var full = seen(paint, b.canvas);
  paint = null;
  ok(now.indexOf('path@300.0,120.0') >= 0, 'щойно написаний штрих на екрані');
  ok(now.indexOf('path@100.0,100.0') >= 0, 'попередній теж');
  var lost = b.items().filter(function (it) {
    return now.indexOf('path@' + it.d[0].toFixed(1) + ',' + it.d[1].toFixed(1)) < 0;
  });
  same(lost.length, 0, 'усі 40 старих штрихів і 2 нові на екрані — нічого не загубилось');
  same(now.join('|'), full.join('|'), 'на екрані те саме й у тому самому порядку, що й після повного перемальовування');
});

scenario('Підпис виміру лишається поверх написаного — і поки пишуть, і після', function () {
  var b = engine().b;
  b.slide.items.push({ id: 'arcM', t: 'q', o: [200, 200], r: 80, a0: 0, s: 90, m: 1, c: '#222', w: 2 });
  b.setTool('pen');
  paint = [];
  b.render(); frameNow(b);
  function labelOnTop(when) {
    var v = seen(paint, b.canvas);
    var lab = -1, lastPath = -1;
    v.forEach(function (x, i) { if (x === 'text:90°') lab = i; if (/^path@/.test(x)) lastPath = i; });
    ok(lab >= 0 && lab > lastPath, when + ': підпис «90°» над лініями (' + v.slice(-4).join(' · ') + ')');
  }
  pid++;
  b._pointerDown(penEv(pid, 250, 250)); frameNow(b);
  b._pointerMove(penEv(pid, 262, 262)); frameNow(b);
  b._pointerMove(penEv(pid, 274, 270)); frameNow(b);
  labelOnTop('поки пишуть');
  b._pointerUp(penEv(pid, 280, 274)); frameNow(b);
  labelOnTop('після відриву пера');
  write(b, 240, 240);
  labelOnTop('наступний штрих');
  paint = null;
});

scenario('Штрихи, переміщення й чуже: назад і вперед — лише своє і на ті самі місця', function () {
  var b = engine().b;
  b.setTool('pen');
  write(b, 100, 100);                         // A
  write(b, 200, 100);                         // B
  var A = b.items()[0];
  drag(b, 112, 100, 0, 60);                   // A посунули вниз
  same(A.d[1], 160, 'A посунуто');
  remote(b, REMOTE());                        // лягло чуже
  b.setTool('pen');
  write(b, 300, 100);                         // C
  function ids() { return b.items().map(function (it) { return it.id === 'remote-T' ? 'R' : it.d[0]; }).join(','); }
  same(ids(), '100,200,R,300', 'на слайді A, B, чуже, C');
  b.undo(); b.undo(); b.undo();
  same(ids(), '100,R', 'три кроки назад: без C, A на старому місці, без B — чуже лишилось');
  same(b.items()[0].d[1], 100, 'A повернулось туди, де його написали');
  b.redo(); b.redo(); b.redo();
  same(ids(), '100,200,R,300', 'три кроки вперед: B на своєму місці (перед чужим), A посунуто, C у кінці');
  same(b.items()[0].d[1], 160, 'A знову посунуте');
});

scenario('Письмо підряд: «крок назад» не переводить у текст увесь слайд після кожного штриха', function () {
  var b = engine().b;
  busySlide(b, 300);
  b.setTool('pen');
  b.render(); frameNow(b);
  write(b, 100, 100);
  bigJson = 0;
  write(b, 140, 100); write(b, 180, 100); write(b, 220, 100);
  same(bigJson, 0, 'три штрихи підряд — увесь слайд у текст не переводився жодного разу');
  b.undo(); b.undo();
  same(b.items().length, 302, 'два кроки назад прибрали два останні штрихи');
  same(b.items()[301].d[0], 140, 'лишились старі й перші два нові');
  b.redo();
  same(b.items().length, 303, 'крок уперед повернув передостанній');
  same(b.items()[302].d[0], 180, 'на те саме місце');
});

scenario('Чуже, що лягло посеред штриха, видно одразу після відриву пера', function () {
  var b = engine().b;
  busySlide(b, 20);
  b.setTool('pen');
  paint = [];
  b.render(); frameNow(b);
  write(b, 100, 100);
  pid++;
  b._pointerDown(penEv(pid, 200, 200)); frameNow(b);
  b._pointerMove(penEv(pid, 210, 205)); frameNow(b);
  // відповідь сервера підмінила список обʼєктів, поки перо на склі
  var fresh = b.slide.items.slice(1);                  // перший старий штрих стерли
  fresh.push({ id: 'stud', t: 'p', c: '#f00', w: 3, d: [600, 500, 610, 505] });
  b.sealHistory();
  b.slide.items = fresh;
  b._pointerUp(penEv(pid, 220, 200)); frameNow(b);
  var v = seen(paint, b.canvas);
  paint = null;
  ok(v.indexOf('path@600.0,500.0') >= 0, 'новий штрих учня на екрані');
  ok(v.indexOf('path@0.0,400.0') < 0, 'стертий — зник');
});

scenario('Долоня поверх незакритого жесту, коли нагорі крок штриха, — перо не губиться', function () {
  var b = engine({ touch: true }).b;
  b.setTool('pen');
  write(b, 100, 100);
  b.setTool('select');
  b._pointerDown(finger(901, 112, 100));
  b._pointerMove(finger(901, 112, 140));
  b.undo();                                            // посеред жесту
  var threw = null;
  try { b._pointerDown(penEv(902, 300, 300)); } catch (e) { threw = e; }
  ok(!threw, 'перо торкнулось без помилки' + (threw ? ': ' + threw.message : ''));
});

/* ---------- Лазерна указка ---------- */

scenario('Указка: показує, а не пише — на слайді й в історії нічого, слід згасає', function () {
  var sent = [];
  var e = engine({ dom: true });
  var b = e.b;
  b.opts.onLaser = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  stroke(b, 50, 50);
  var items = b.items().length, steps = b.history.length;
  b.setTool('laser');
  pid++;
  b._pointerDown(ev(100, 100));
  b._pointerMove(ev(140, 120));
  b._pointerMove(ev(180, 110));
  ok(b.laserTrail(Date.now()).length >= 3, 'поки ведуть — слід є');
  b._pointerUp(ev(180, 110));
  same(b.items().length, items, 'на слайді нічого не додалось');
  same(b.history.length, steps, '«крок назад» указку не памʼятає');
  var pts = [].concat.apply([], sent.map(function (m) { return m.p; }));
  same(pts.slice(0, 2).join(','), '100,100', 'слід поїхав учневі — від місця, де натиснули');
  same(pts.slice(-2).join(','), '180,110', '…до місця, де відпустили');
  same(sent[sent.length - 1].sl, 'sl1', 'із номером слайда');
  ok(b.laserTrail(Date.now() + 500).length > 0, 'за пів секунди слід ще видно');
  same(b.laserTrail(Date.now() + 5000).length, 0, 'за кілька секунд зник сам');
});

scenario('Указка репетитора на сторінці учня: той самий слайд — видно, інший — ні', function () {
  var b = engine({ dom: true }).b;
  b.showLaser({ sl: 'sl1', p: [10, 10, 20, 20, 30, 25] });
  same(b.laserTrail(Date.now()).length, 3, 'слід репетитора показано');
  /* 22.12, на стенді: сторінка учня дає своїм полотнам біле тло, і шар указки накривав
     нею всю дошку — після першого ж сліду учень бачив білий аркуш до перезавантаження. */
  b._laserFrame();
  var layer = b.canvas.parentElement.children.filter(function (x) { return /pointer-events:none/.test(x.style.cssText || ''); });
  ok(layer.length === 1 && /background:none/.test(layer[0].style.cssText), 'шар указки прозорий, хоч яке тло в полотен на сторінці: дошка під ним лишається');
  same(b.laserTrail(Date.now() + 5000).length, 0, 'і він згасає');
  b = engine({ dom: true }).b;                 // свіжа дошка — без попереднього сліду
  b.showLaser({ sl: 'інший', p: [10, 10, 20, 20] });
  same(b.laserTrail(Date.now()).length, 0, 'указка з іншого слайда тут не малюється');
  var threw = false;
  try { b.showLaser({ sl: 'sl1', p: ['x', {}, 1] }); b.showLaser(null); } catch (err) { threw = true; }
  ok(!threw && b.laserTrail(Date.now()).length === 0, 'сміття з каналу нічого не ламає й не малює');
});

scenario('Указка обраного кольору: репетитор і учень бачать той самий колір', function () {
  var sent = [];
  var b = engine({ dom: true }).b;
  b.opts.onLaser = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  b.laserColor = '#17B26A';
  b.setTool('laser');
  pid++;
  b._pointerDown(ev(100, 100));
  b._pointerMove(ev(140, 120));
  b._pointerUp(ev(140, 120));
  ok(b.laserTrail(Date.now()).every(function (q) { return q.c === '#17B26A'; }), 'у себе — зелена');
  ok(sent.length && sent.every(function (m) { return m.c === '#17B26A'; }), 'учневі поїхав той самий колір');

  var s = engine({ dom: true }).b;
  s.showLaser({ sl: 'sl1', p: [10, 10, 20, 20], c: '#17B26A' });
  ok(s.laserTrail(Date.now()).every(function (q) { return q.c === '#17B26A'; }), 'в учня — зелена');

  var d = engine({ dom: true }).b;
  d.showLaser({ sl: 'sl1', p: [10, 10, 20, 20] });
  d.showLaser({ sl: 'sl1', p: [30, 30], c: 'red;background:url(x)' });
  var cs = d.laserTrail(Date.now()).map(function (q) { return q.c; });
  ok(cs.length === 3 && cs.every(function (c) { return c === cs[0] && /^#[0-9a-f]{6}$/i.test(c); }),
    'стара сторінка без кольору й сміття замість кольору — звична червона');
});

/* Кілька фото навмання різного розміру й навмання розкидані — як на
   скріншоті репетитора: зробити однаковими й поставити рівно. */
function photos(b, boxes) {
  var its = boxes.map(function (a, n) { return { id: 'ph' + n, t: 'i', src: 'x', a: a.slice() }; });
  its.forEach(function (it) { b.items().push(it); });
  b.setSelection(its.slice());
  return its;
}
function box(it) { return { x1: it.a[0], y1: it.a[1], x2: it.a[2], y2: it.a[3], w: it.a[2] - it.a[0], h: it.a[3] - it.a[1] }; }

scenario('Кілька фото: однаковий розмір — висота найбільшого, пропорції свої, лівий верхній кут на місці', function () {
  var b = engine().b;
  var its = photos(b, [[0, 0, 150, 200], [200, 10, 300, 150], [400, 20, 500, 130]]);
  var steps = b.history.length;
  b.equalizeSelection();
  its.forEach(function (it, n) { same(Math.round(box(it).h), 200, 'фото ' + n + ' — висотою 200'); });
  same(Math.round(box(its[1]).w), 143, 'ширина росте разом із висотою — фото не сплющене');
  same(its[2].a[0] + ',' + its[2].a[1], '400,20', 'лівий верхній кут лишився, де був');
  same(b.history.length, steps + 1, 'один крок «назад»');
  b.undo();
  same(b.items().filter(function (i) { return i.id === 'ph1'; })[0].a.join(','), '200,10,300,150', '«назад» повертає розмір');
});

scenario('Кілька фото: рівні проміжки по горизонталі — крайній лівий на місці, порядок той самий', function () {
  var b = engine().b;
  var its = photos(b, [[0, 0, 100, 100], [130, 50, 230, 150], [300, 5, 400, 105], [410, 0, 510, 100]]);
  b.distributeSelection('x');
  var bs = its.map(box);
  var gaps = [bs[1].x1 - bs[0].x2, bs[2].x1 - bs[1].x2, bs[3].x1 - bs[2].x2];
  ok(gaps[0] === gaps[1] && gaps[1] === gaps[2], 'проміжки рівні (є ' + gaps.join(', ') + ')');
  same(bs[0].x1, 0, 'крайнє ліве не рухалось');
  same(bs[1].y1 + ',' + bs[2].y1, '50,5', 'по вертикалі нічого не зсунулось');
});

scenario('Рівні проміжки: фото, що налізли одне на одне, розходяться, а не злипаються', function () {
  var b = engine().b;
  var its = photos(b, [[0, 0, 200, 100], [150, 0, 350, 100], [300, 0, 500, 100]]);
  b.distributeSelection('x');
  var bs = its.map(box);
  ok(bs[1].x1 - bs[0].x2 > 0 && bs[1].x1 - bs[0].x2 === bs[2].x1 - bs[1].x2,
     'проміжок додатний і однаковий (є ' + (bs[1].x1 - bs[0].x2) + ', ' + (bs[2].x1 - bs[1].x2) + ')');
});

scenario('Рівні проміжки по вертикалі — стовпчиком', function () {
  var b = engine().b;
  var its = photos(b, [[0, 0, 100, 100], [20, 140, 120, 240], [0, 400, 100, 500]]);
  b.distributeSelection('y');
  var bs = its.map(box);
  same(bs[1].y1 - bs[0].y2, bs[2].y1 - bs[1].y2, 'проміжки зверху вниз рівні');
  same(bs[1].x1, 20, 'по горизонталі нічого не зсунулось');
});

scenario('Вирівняти по верху: верхні краї — по найвищому, по горизонталі нічого не зсувається', function () {
  var b = engine().b;
  var its = photos(b, [[0, 80, 100, 200], [150, 100, 250, 160], [300, 90, 400, 300]]);
  var steps = b.history.length;
  b.alignSelection('top');
  same(its.map(function (it) { return box(it).y1; }).join(','), '80,80,80', 'усі верхні краї на 80');
  same(its.map(function (it) { return box(it).h; }).join(','), '120,60,210', 'розміри ті самі');
  same(its[1].a[0], 150, 'по горизонталі на місці');
  same(b.history.length, steps + 1, 'один крок «назад»');
});

scenario('Вирівняти по центру: середини по вертикалі — на середині групи', function () {
  var b = engine().b;
  var its = photos(b, [[0, 0, 100, 100], [150, 150, 250, 210], [300, 20, 400, 300]]);
  b.alignSelection('middle');   // група 0…300 → середина 150
  same(its.map(function (it) { var q = box(it); return (q.y1 + q.y2) / 2; }).join(','), '150,150,150',
       'середини всіх на 150');
});

/* Відео й GIF на дошці: на слайді лежить кадр-обкладинка (звичайна
   картинка — її вже вміють рухати, масштабувати, синхронізувати), а
   сам файл (it.m) грає поверх неї, коли його відкрили. Учень бачить
   те саме: відкрили, пустили, зупинили, перемотали. */
function mediaBoard(sent) {
  var b = engine({ dom: true, onMedia: function (m) { sent.push(m); },
                   imageSource: function (k) { return 'https://files/' + k; } }).b;
  var v = { id: 'vid1', t: 'i', k: 'poster', m: 'movie', mt: 'video/mp4', a: [100, 100, 300, 200] };
  var g = { id: 'gif1', t: 'i', k: 'gpost', m: 'anim', mt: 'image/gif', a: [400, 100, 500, 200] };
  var p = { id: 'pic1', t: 'i', k: 'photo', a: [0, 300, 100, 400] };
  b.items().push(v, g, p);
  return { b: b, v: v, g: g, p: p };
}
function mediaEls(b) { return (b._mediaEl ? b._mediaEl.children : []); }

scenario('Відео на дошці: відкривається поверх свого місця й іде учневі', function () {
  var sent = [];
  var t = mediaBoard(sent);
  t.b.openMedia('vid1');
  var el = mediaEls(t.b)[0];
  ok(el && el.tag === 'video', 'поверх слайда — програвач відео');
  same(el && [el.style.left, el.style.top, el.style.width, el.style.height].join(' '), '100px 100px 200px 100px',
       'стоїть рівно на місці обкладинки');
  same(sent[0] && sent[0].op + ' ' + sent[0].id + ' ' + sent[0].sl, 'open vid1 sl1', 'учневі: «відкрили» з номером слайда');
  t.b.scale = 2; t.b._frame();
  same(el.style.left + ' ' + el.style.width, '200px 400px', 'наблизили — програвач росте разом зі слайдом');
  el.currentTime = 7; el.emit('pause');
  same(sent[sent.length - 1].op + ' ' + sent[sent.length - 1].t, 'pause 7', 'пауза з місцем у відео — учневі');
  t.b.closeMedia('vid1');
  same(mediaEls(t.b).length, 0, 'закрили — програвача немає');
  same(sent[sent.length - 1].op, 'close', 'і учневі — «закрили»');
});

scenario('GIF грає поверх свого кадру; звичайне фото — не програвач', function () {
  var t = mediaBoard([]);
  t.b.openMedia('gif1');
  var el = mediaEls(t.b)[0];
  ok(el && el.tag === 'img' && /anim/.test(el.src || ''), 'GIF — живою картинкою з самого файлу');
  t.b.openMedia('pic1');
  same(mediaEls(t.b).length, 1, 'фото без файлу-відео нічого не відкриває');
});

scenario('Учень: відео з каналу — те саме, що в репетитора, без відлуння назад', function () {
  var sent = [];
  var t = mediaBoard(sent);
  t.b.showMedia({ sl: 'sl1', id: 'vid1', op: 'open' });
  var el = mediaEls(t.b)[0];
  ok(el && el.tag === 'video', 'відкрилось і в учня');
  t.b.showMedia({ sl: 'sl1', id: 'vid1', op: 'play', t: 12 });
  ok(el.playing && el.currentTime === 12, 'пустили з 12-ї секунди');
  el.emit('play');
  same(sent.length, 0, 'чуже не повертається відлунням назад');
  t.b.showMedia({ sl: 'інший', id: 'vid1', op: 'close' });
  same(mediaEls(t.b).length, 1, 'команда з іншого слайда нічого не робить');
  var threw = false;
  try { t.b.showMedia(null); t.b.showMedia({ sl: 'sl1', id: 'нема', op: 'open' }); t.b.showMedia({ sl: 'sl1', id: 'vid1', op: 'play', t: 'x' }); }
  catch (err) { threw = true; }
  ok(!threw, 'сміття з каналу нічого не ламає');
  t.b.showMedia({ sl: 'sl1', id: 'vid1', op: 'close' });
  same(mediaEls(t.b).length, 0, 'закрили в репетитора — закрилось і в учня');
});

/* Сцена «Візуалізувати»: на слайді обкладинка, поверх — ізольоване вікно
   scene.html. Код сцени (it.sc) їде вікну, коли воно готове; що крутить
   репетитор — учневі; учень, що відчепився, просить «До вчителя». */
function sceneBoard(sent, opts) {
  opts = opts || {};
  var t = engine({ dom: true, onMedia: function (m) { sent.push(m); } });
  var b = t.b;
  if (opts.student) b.opts.sceneRole = 'student';
  b.opts.onScenePoster = function (id, url) { (b._posters = b._posters || []).push(id + ':' + url); };
  var sc = { id: 'sc1', t: 'i', k: 'scposter', sc: 'S.axes(3);', a: [0, 0, 400, 300] };
  b.items().push(sc);
  return b;
}
function frameOf(b) {
  var el = mediaEls(b)[0];
  if (el && !el.contentWindow) {
    el.contentWindow = { got: [], postMessage: function (m) { this.got.push(m); } };
  }
  return el;
}

/* 05.12: «кубик тонкий, треба мати змогу потовщити ребра, також немає
   інших 3д фігур». Інструмент ставив лише куб, і ребра — товщиною пера. */
scenario('Стереометрія: ставиться вибране тіло, ребра помітні навіть з тонким пером', function () {
  var b = engine().b;
  b.width = 1.5;
  b.solidKind = 'cone';
  b.setTool('solid');
  pid++;
  b._pointerDown(ev(200, 200));
  b._pointerMove(ev(320, 330));
  b._pointerUp(ev(320, 330));
  var s = b.items().filter(function (i) { return i.t === 's'; })[0];
  ok(!!s, 'тіло поставлено');
  same(s && s.k, 'cone', 'саме вибране — конус, а не куб');
  ok(s && s.w >= 3, 'ребра не тонші за 3 (було 1,5 — як у пера)');
  b.width = 6;
  b.setTool('solid');
  pid++;
  b._pointerDown(ev(400, 200));
  b._pointerMove(ev(520, 330));
  b._pointerUp(ev(520, 330));
  var s2 = b.items().filter(function (i) { return i.t === 's'; })[1];
  same(s2 && s2.w, 6, 'товще перо — така й товщина');
});

scenario('Сцена: ізольоване вікно поверх обкладинки, код — коли вікно готове', function () {
  var sent = [];
  var b = sceneBoard(sent);
  b.openMedia('sc1');
  var el = frameOf(b);
  ok(el && el.tag === 'iframe', 'поверх слайда — вікно сцени');
  same(el && el.attrs.sandbox, 'allow-scripts', 'ізольоване: без доступу до кабінету (без allow-same-origin)');
  ok(/scene/.test(el.src || ''), 'сторінка сцени');
  b._sceneMessage({ source: el.contentWindow, data: { type: 'ready' } });
  var load = el.contentWindow.got[0];
  ok(load && load.type === 'load' && load.code === 'S.axes(3);' && load.role === 'tutor', 'готове — отримало код, роль «репетитор»');
  b._sceneMessage({ source: el.contentWindow, data: { type: 'state', state: { step: 2 } } });
  var last = sent[sent.length - 1];
  ok(last && last.op === 'scene' && last.s && last.s.step === 2, 'покрутив репетитор — стан іде учневі');
  b._sceneMessage({ source: { чуже: 1 }, data: { type: 'state', state: { step: 9 } } });
  same(sent[sent.length - 1].s.step, 2, 'повідомлення не з цього вікна — ігнорується');
  b._sceneMessage({ source: el.contentWindow, data: { type: 'poster', url: 'data:image/jpeg;base64,AAA' } });
  ok(b._posters && b._posters[0] === 'sc1:data:image/jpeg;base64,AAA', 'кадр сцени — на обкладинку');
});

scenario('Сцена в учня: роль «учень», стан репетитора, «До вчителя»', function () {
  var b = sceneBoard([], { student: true });
  b.showMedia({ sl: 'sl1', id: 'sc1', op: 'open' });
  var el = frameOf(b);
  ok(el && el.tag === 'iframe', 'відкрилось і в учня');
  b.showMedia({ sl: 'sl1', id: 'sc1', op: 'scene', s: { step: 1 } });
  b._sceneMessage({ source: el.contentWindow, data: { type: 'ready' } });
  var load = el.contentWindow.got.filter(function (m) { return m.type === 'load'; })[0];
  ok(load && load.role === 'student' && load.state && load.state.step === 1, 'вікно готове — код, роль «учень» і останній стан репетитора');
  b.showMedia({ sl: 'sl1', id: 'sc1', op: 'scene', s: { step: 2 } });
  var ap = el.contentWindow.got[el.contentWindow.got.length - 1];
  ok(ap.type === 'apply' && ap.state.step === 2, 'новий стан репетитора — одразу у вікно');
  b._sceneMessage({ source: el.contentWindow, data: { type: 'follow' } });
  ap = el.contentWindow.got[el.contentWindow.got.length - 1];
  ok(ap.type === 'apply' && ap.state.step === 2, '«До вчителя» — останній стан репетитора ще раз');
});

scenario('Файл відео їде разом з уроком: його ключ серед файлів слайдів', function () {
  var B = engine().Board;
  var keys = B.imageKeysIn([{ items: [{ t: 'i', k: 'poster', m: 'movie' }] }]);
  ok(keys.indexOf('poster') >= 0 && keys.indexOf('movie') >= 0, 'і обкладинка, і саме відео (є: ' + keys.join(',') + ')');
});

/* 16.12: «хочу мати змогу бачити, де саме учень був на дошці». Сторінка учня
   каже, яку частину слайда він бачить; кабінет показує її пунктирною рамкою. */
scenario('Де був учень: видима частина — числами, рамка над тим самим місцем, на іншому слайді її немає', function () {
  var e = engine({ dom: true }), b = e.b;
  b.scale = 2; b.cam = { x: 100, y: 50 };
  same(JSON.stringify(b.viewRect()), '[100,50,600,400]', 'екран 1000×700 при 200 % — видно від (100, 50) до (600, 400)');
  b.scale = 1; b.cam = { x: 0, y: 0 };
  b.showSpots([{ r: [100, 50, 600, 400], label: 'Аня' }]);
  var host = e.canvas.parentElement.children[0], spot = host && host.children[0];
  same(spot && [spot.style.transform, spot.style.width, spot.style.height].join(' '), 'translate(100px,50px) 500px 350px', 'рамка — над тим самим місцем дошки');
  b.cam = { x: 50, y: 0 }; b.render(); frameNow(b);
  same(spot && spot.style.transform, 'translate(50px,50px)', 'посунули дошку — рамка їде з нею');
  b.scale = 2; b.render(); frameNow(b);
  same(spot && spot.style.width, '1000px', 'наблизили вдвічі — і рамка вдвічі ширша');
  b.setSlide({ id: 'sl2', items: [] });
  same(host && host.children.length, 0, 'перейшли на інший слайд — рамки немає');
});

/* 26.12: «хочу мати змогу бачити усюди, де був учень на дошці». Рамок стільки, скільки місць; де пробув
   довше — там темніше; підписи одне одного не накривають; лежать, доки їх не приберуть чи не перейдуть на
   інший слайд; той самий слайд, перечитаний після чужої зміни, їх не гасить. */
scenario('Рамки «тут був учень»: усі місця нараз, підписи не злипаються, гаснуть, коли попросять', function () {
  var timers = [];
  var e = engine({ dom: true,
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms }); return timers.length; },
    clearTimeout: function (id) { if (timers[id - 1]) timers[id - 1].fn = null; } });
  var b = e.b;
  e.canvas.offsetLeft = 12; e.canvas.offsetTop = 8;
  b.hideSpots(); b.showSpots([]);
  same(b.spots().length, 0, 'місць немає — рамок немає');

  b.showSpots([{ r: [0, 0, 400, 300], label: '1 · 3 хв', part: 1 }, { r: [10, 5, 500, 400], label: '2 · 20 с', part: 0.1 }, { r: [600, 300, 900, 600] }], { color: '#7E22CE' });
  var host = e.canvas.parentElement.children[0], els = host.children;
  same([host.style.left, host.style.top, host.style.width, host.style.height].join(' '), '12px 8px 1000px 700px', 'шар рамок — точно над полотном');
  same(b.spots().map(function (s) { return s.label; }).join('|'), '1 · 3 хв|2 · 20 с|', 'видно всі три місця');
  function shade(el) { return parseFloat(/rgba?\([^)]*,\s*([\d.]+)\)/.exec(el.style.cssText)[1]); }
  var frames = els.filter(function (x) { return /dashed/.test(x.style.cssText); }), tags = els.filter(function (x) { return x.textContent; });
  ok(frames.length === 3 && shade(frames[0]) > shade(frames[1]) && shade(frames[1]) > 0, 'де пробув довше — темніше: ' + frames.map(shade).join(', '));
  same(tags.map(function (t) { return t.textContent; }).join('|'), '1 · 3 хв|2 · 20 с', 'підписано ті, де відомо що');
  function y(t) { return +/,(-?\d+)px/.exec(t.style.transform)[1]; }
  ok(Math.abs(y(tags[0]) - y(tags[1])) >= 20, 'підписи сусідніх місць не накривають одне одного: ' + tags.map(y).join(', '));
  same(timers.filter(function (t) { return t.ms > 1000; }).length, 0, 'самі не гаснуть');

  b.setSlide({ id: 'sl1', items: [] }, true); frameNow(b);
  same(host.children.length, 5, 'той самий слайд, перечитаний після штриха учня, — рамки лишаються');
  b.showSpots([{ r: [10, 10, 50, 50] }], { ms: 3000 });
  same(host.children.length, 1, 'нові рамки — замість старих, а не поруч');
  var off = timers.filter(function (t) { return t.ms === 3000; })[0];
  ok(!!off && !!off.fn, 'просили на 3 с — на 3 с');
  b.showSpots([{ r: [0, 0, 10, 10] }]);
  same(off.fn, null, 'час старих минув би — нових це не чіпає');
  b.setSlide({ id: 'sl2', items: [] });
  same([b.spots().length, host.children.length].join(), '0,0', 'перейшли на інший слайд — рамок немає');

  b.showBounds({ x1: 0, y1: 0, x2: 1000, y2: 500 }, 1, 300);
  var l = b.toScreen(0, 0), r2 = b.toScreen(1000, 500), mid = b.toScreen(500, 250);
  ok(l.x >= 0 && r2.x <= 700 && Math.abs(mid.x - 350) < 1, 'праворуч 300 px зайняті — вписано у вільну частину й посередині неї: ' +
    Math.round(l.x) + '…' + Math.round(r2.x));
  b.showBounds({ x1: 0, y1: 0, x2: 100, y2: 1000 }, 1, 300);
  var top = b.toScreen(50, 0), bottom = b.toScreen(50, 1000);
  ok(Math.abs(top.y - 60) < 1 && Math.abs(bottom.y - 640) < 1 && Math.abs(top.x - 350) < 1,
    'вузьке й високе — вписано по висоті з полями, посередині вільної частини: ' + Math.round(top.y) + '…' + Math.round(bottom.y) + ' при x ' + Math.round(top.x));

  var bare = engine();
  bare.b.showSpots([{ r: [0, 0, 10, 10], label: 'Аня' }]);
  bare.b.hideSpots();
  same(bare.b.spots().length, 0, 'сторінка без шару над полотном — рамки ховаються без помилки');
});

/* 22.12: «змінювати розмір гумки й бачити, яку площу вона зітре». Розмір —
   діаметр на екрані; досі він ішов за товщиною пера, і видно його не було. */
scenario('Гумка: власний розмір, бере рівно те, що накриває', function () {
  function dot(y) { return { id: 'd' + y, t: 'p', c: '#000', w: 2, d: [100, y, 300, y] }; }
  function wipe(b, x, y) { b.setTool('eraser'); pid++; b._pointerDown(ev(x, y)); b._pointerUp(ev(x, y)); }
  var b = engine().b;
  b.items().push(dot(118), dot(125));
  b.setEraserSize(40);
  function cut(b, y) { return b.items().some(function (i) { return i.d[1] === y && i.d[i.d.length - 2] < 300; }); }
  wipe(b, 200, 100);
  ok(cut(b, 118) && !cut(b, 125), 'діаметр 40: штрих за 18 px надрізано, за 25 px — ні');
  b.width = 24; wipe(b, 200, 100);
  ok(!cut(b, 125), 'товсте перо гумку не збільшує');
  b.setEraserSize(60); wipe(b, 200, 100);
  ok(cut(b, 125), 'більша гумка дістає далі');

  b = engine().b; b.scale = 2;
  b.items().push({ id: 'near', t: 'p', c: '#000', w: 2, d: [50, 59, 150, 59] }, { id: 'far', t: 'p', c: '#000', w: 2, d: [50, 65, 150, 65] });
  b.setEraserSize(40); wipe(b, 200, 100);
  same(b.items().filter(function (i) { return i.d[1] === 65; }).length + ',' + b.items().filter(function (i) { return i.d[1] === 59; }).length, '1,2', 'наближено вдвічі — на екрані той самий розмір, на дошці вдвічі менший');
  b.setEraserSize(1); same(b.eraserSize, 10, 'не менша за 10');
  b.setEraserSize(999); same(b.eraserSize, 120, 'і не більша за 120');
  b.setEraserSize('х'); same(b.eraserSize, 120, 'не число — лишається як було');
});

scenario('Гумка: коло показує, що вона зітре', function () {
  var timers = [], e = engine({ dom: true,
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms }); return timers.length; },
    clearTimeout: function (id) { if (timers[id - 1]) timers[id - 1].fn = null; } }), b = e.b;
  function ring() {
    var host = e.canvas.parentElement.children[0];
    var r = host && host.children.filter(function (c) { return c.className === 'board-eraser'; })[0];
    return r && r.style.display !== 'none' ? r.style.transform + ' ' + r.style.width : null;
  }
  b.setEraserSize(40);
  while (timers.length && timers.some(function (t) { return t.fn; })) timers.forEach(function (t) { var g = t.fn; t.fn = null; if (g) g(); });
  b.setTool('pen'); b._pointerMove(ev(200, 100));
  same(ring(), null, 'з пером кола немає');
  b.setTool('eraser');
  same(ring(), 'translate(180px,80px) 40px', 'узяли гумку — коло одразу під курсором, посередині — курсор');
  same(e.canvas.style.cursor, 'none', 'стрілка кола не затуляє');
  b._pointerMove(ev(300, 150));
  same(ring(), 'translate(280px,130px) 40px', 'коло їде за курсором');
  b._onLeave({ pointerType: 'mouse' });
  same(ring(), null, 'курсор пішов із дошки — кола немає');
  b.setEraserSize(80);
  same(ring(), 'translate(460px,310px) 80px', 'міняють розмір — коло показується посередині дошки');
  var last = timers.filter(function (t) { return t.fn; }).pop(); last.fn();
  same(ring(), null, 'і саме ховається');
  b._pointerMove(ev(300, 150)); b.setTool('select');
  same(ring(), null, 'інший інструмент — кола немає');

  b.setTool('eraser'); b._onLeave({ pointerType: 'mouse' });
  b._pointerDown(finger(901, 400, 300));
  same(ring(), null, 'палець лише торкнувся (може, то масштаб) — кола ще немає');
  b._pointerMove(finger(901, 410, 300)); b._pointerMove(finger(901, 420, 300));
  same(ring(), 'translate(380px,260px) 80px', 'палець стирає — коло під ним');
  b._pointerUp(finger(901, 420, 300)); b._onLeave({ pointerType: 'touch' });
  same(ring(), null, 'палець підняли — кола немає');
  b._pointerDown(finger(902, 200, 300)); b._pointerDown(finger(903, 600, 300));
  b._pointerMove(finger(902, 180, 300));
  same(ring(), null, 'два пальці масштабують — кола немає');
  b._pointerUp(finger(902, 180, 300)); b._pointerUp(finger(903, 600, 300));

  var bare = engine().b;
  bare.setTool('eraser'); bare._pointerMove(ev(10, 10));
  same(bare.canvas.style.cursor, 'crosshair', 'немає де малювати коло — лишається хрестик');
});

/* 22.12: «щоб гумка стирала лише частину штриха». */
scenario('Гумка стирає лише те, що накрила: решта штриха лишається', function () {
  function line(id, extra) { return Object.assign({ id: id, t: 'p', c: '#123456', w: 4, d: [100, 100, 200, 100, 300, 100] }, extra); }
  function wipe(b, pts) { b.setTool('eraser'); pid++; b._pointerDown(ev(pts[0][0], pts[0][1])); pts.slice(1).forEach(function (p) { b._pointerMove(ev(p[0], p[1])); }); var l = pts[pts.length - 1]; b._pointerUp(ev(l[0], l[1])); }
  function parts(b) { return b.items().map(function (i) { return i.d[0] + '…' + i.d[i.d.length - 2]; }).join(' '); }
  var b = engine().b; b.setEraserSize(40);
  b.items().push({ id: 'under', t: 'p', c: '#000', w: 2, d: [0, 0, 5, 5] }, line('L', { by: 'student' }), { id: 'over', t: 'p', c: '#000', w: 2, d: [0, 9, 5, 9] });
  wipe(b, [[200, 100]]);
  var a = b.items()[1], c = b.items()[2];
  same(parts(b), '0…5 100…178 222…300 0…5', 'посередині — дві частини, край кожної на межі кола (з товщиною пера), на місці старого штриха');
  ok(a.id === 'L' && c.id && c.id !== 'L', 'перша частина — той самий штрих, друга — новий');
  ok([a, c].every(function (i) { return i.c === '#123456' && i.w === 4 && i.by === 'student'; }), 'колір, товщина й чий — ті самі');
  var before = JSON.stringify(b.items());
  wipe(b, [[200, 100]]);
  same(JSON.stringify(b.items()), before, 'ще раз на тому самому місці — нічого не меншає');
  b.undo();
  same(b.items().length, 3, 'крок назад — штрих знову цілий');
  same(b.items()[1].d.join(), '100,100,200,100,300,100', 'з тими самими точками');

  b = engine().b; b.setEraserSize(20);
  b.items().push({ id: 'sl', t: 'p', c: '#000', w: 3, d: [0, 0, 97, 61, 203, 118] });
  wipe(b, [[97, 61]]); before = b.items()[0].d.slice(-2);
  for (var again = 0; again < 40; again++) wipe(b, [[97, 61]]);
  var end = b.items()[0].d.slice(-2);
  ok(Math.hypot(end[0] - before[0], end[1] - before[1]) < 0.3, 'косий штрих від повторів на місці не тане');

  b = engine().b; b.setEraserSize(40); b.items().push(line('L'));
  wipe(b, [[90, 100]]); same(parts(b), '112…300', 'з краю — просто коротший');
  wipe(b, [[112, 100], [300, 100]]); same(b.items().length, 0, 'швидким рухом уздовж — увесь, без острівців між точками руху');

  b = engine().b; b.setEraserSize(20);
  for (var x = 0; x < 10; x++) b.items().push({ id: 'v' + x, t: 'p', c: '#000', w: 2, d: [100 + x * 50, 0, 100 + x * 50, 200] });
  wipe(b, [[80, 100], [600, 100]]);
  same(b.items().length, 20, 'один швидкий рух упоперек десяти штрихів надрізає кожен');

  b = engine().b; b.setEraserSize(20);
  var fine = [];
  for (var q = 0; q <= 400; q++) fine.push(100 + Math.round(q * 2) / 10, 100, 100 + Math.round(q * 2) / 10, 100);
  b.items().push({ id: 'fine', t: 'p', c: '#000', w: 2, d: fine });
  wipe(b, [[140, 100]]);
  same(b.items().length, 2, 'написане зблизька (точки за 0,2 px, є повтори) теж ділиться');
  ok(!b.items().some(function (i) { for (var n = 0; n < i.d.length; n += 2) if (Math.abs(i.d[n] - 140) < 10) return true; }), 'і під колом нічого не лишилось');

  b = engine().b; b.setEraserSize(20);
  b.items().push({ id: 'dot', t: 'p', c: '#000', w: 6, d: [100, 100] }, { id: 't', t: 'x', p: [95, 95], v: 'х', s: 20 });
  wipe(b, [[106, 100]]);
  same(ids(b), 't', 'крапка зникає ціла, текст гумка не чіпає');
});

/* 22.12: «щоб гумка могла стирати і як зараз, і як було до цього, а я обирав». */
scenario('Гумка двох видів: лише під колом або весь штрих, якого торкнулась', function () {
  function line(id, y) { return { id: id, t: 'p', c: '#000', w: 4, d: [100, y, 200, y, 300, y] }; }
  function wipe(b, x, y1, y2) { b.setTool('eraser'); pid++; b._pointerDown(ev(x, y1)); b._pointerMove(ev(x, y2)); b._pointerUp(ev(x, y2)); }
  var e = engine({ dom: true }), b = e.b;
  b.setEraserSize(20);
  b.items().push(line('a', 100), line('b', 150), line('c', 300));
  b.setEraserWhole(true);
  wipe(b, 200, 90, 160);
  same(ids(b), 'c', 'весь штрих: зникли обидва, яких торкнулась, — цілком; третій на місці');
  b.undo();
  same(ids(b), 'a,b,c', 'крок назад вернув обидва');
  same(b.items().filter(function (i) { return i.id === 'a'; })[0].d.join(), '100,100,200,100,300,100', 'цілими');
  wipe(b, 200, 200, 230);
  same(ids(b), 'a,b,c', 'повз — нічого');

  b.setEraserWhole(false);
  wipe(b, 200, 90, 110);
  same(b.items().length, 4, 'під колом: той самий рух лише ділить штрих навпіл');

  function ring() { return e.canvas.parentElement.children[0].children.filter(function (c) { return c.className === 'board-eraser'; })[0].style; }
  b._pointerMove(ev(200, 200));
  var part = ring().background + ring().borderStyle;
  b.setEraserWhole(true);
  ok(ring().background + ring().borderStyle !== part, 'по колу видно, котра гумка в руці');
  same(b.eraserSize, 20, 'розмір — спільний');
});

/* 22.12: «чим швидше я стираю гумкою під колом, тим більше стає саме коло (така функція
   є на Microsoft Whiteboard)». */
scenario('Гумка «під колом»: чим швидше ведеш, тим більше коло', function () {
  function sweep(o) {
    var e = engine({ dom: true }), b = e.b, t = 1000, x;
    b.setEraserSize(o.size || 30); b.setEraserWhole(!!o.whole); b.setTool('eraser');
    for (var i = 0; i < 9; i++) b.items().push({ id: 'h' + i, t: 'p', c: '#000', w: 2, d: [500, 100 + i * 20, 510, 100 + i * 20] });
    b._pointerMove(ev(50, 200, { timeStamp: t }));
    pid++; b._pointerDown(ev(50, 200, { timeStamp: t }));
    for (x = 50; x <= 900; x += o.speed * 8) { t += 8; b._pointerMove(ev(x, 200, { timeStamp: t })); }
    function ring() { return parseFloat(e.canvas.parentElement.children[0].children.filter(function (c) { return c.className === 'board-eraser'; })[0].style.width); }
    return { e: e, b: b, t: t, ring: ring, x: x, gone: 9 - b.items().length };
  }
  var slow = sweep({ speed: 0.2 });
  same(slow.ring(), 30, 'повільно — коло таке, як обрали');
  same(slow.gone, 1, 'і стирає лише під собою');
  var mid = sweep({ speed: 1.8 }), fast = sweep({ speed: 4 });
  ok(mid.ring() > 45 && fast.ring() > mid.ring() + 20, 'швидше — більше: ' + [30, Math.round(mid.ring()), Math.round(fast.ring())].join(' → ') + ' px');
  ok(fast.ring() <= 120, 'але не більше ніж учетверо');
  ok(fast.gone >= 5, 'і зітре рівно стільки ширше: ' + fast.gone + ' рядків замість ' + slow.gone);
  ok(sweep({ size: 100, speed: 6 }).ring() <= 240, 'велика гумка не затуляє пів дошки');
  same(sweep({ speed: 4, whole: true }).ring(), 30, 'гумка «весь штрих» не росте: зачепила б зайве');

  // зупинився, не відпускаючи, — коло вертається; відпустив — теж
  var b = fast.b, t = fast.t, n;
  for (n = 0; n < 40; n++) { t += 16; b._eraserRelax(t); }
  same(Math.round(fast.ring()), 30, 'зупинився — коло знову звичайне');
  var up = sweep({ speed: 4 }); up.b._pointerUp(ev(900, 200, { timeStamp: up.t }));
  for (n = 0, t = up.t; n < 40; n++) { t += 16; up.b._eraserRelax(t); }
  same(Math.round(up.ring()), 30, 'відпустив — теж');
  same(up.b.eraserSize, 30, 'обраний розмір не змінився');
  // зітерте — рівно те, що показувало коло
  var one = engine({ dom: true }), q = one.b;
  q.setEraserSize(30); q.setTool('eraser');
  q.items().push({ id: 'L', t: 'p', c: '#000', w: 2, d: [500, 0, 500, 400] });
  pid++; q._pointerDown(ev(100, 200, { timeStamp: 0 }));
  for (var x = 100, tt = 0; x <= 500; x += 25) { tt += 8; q._pointerMove(ev(x, 200, { timeStamp: tt })); }
  var ringAt = parseFloat(one.canvas.parentElement.children[0].children[0].style.width), parts = q.items().map(function (i) { return i.d; });
  var gap = Math.min.apply(null, [parts[1][1], parts[1][3]]) - Math.max(parts[0][1], parts[0][3]);
  ok(parts.length === 2 && Math.abs(gap - (ringAt + 2)) < 2, 'розрив у штриху (' + Math.round(gap) + ') — завширшки з коло (' + Math.round(ringAt) + ')');
});

scenario('Назви вершин тіла: свої на підписах і в перерізі', function () {
  var e = engine({ solids: true }), b = e.b, s = { id: 's1', t: 's', k: 'cube', yaw: 28, pitch: 22, a: [100, 100, 300, 300], c: '#000', w: 3 };
  function shown() { paint = []; b.render(); frameNow(b); var t = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }).join(); paint = null; return t; }
  b.items().push(s);
  same(b.namesOf(s).join(), 'A,B,C,D,A₁,B₁,C₁,D₁', 'куб — вісім назв');
  b.setNames(s, ['K', 'B', 'C', 'D', 'K1', 'B1', 'C1', 'D1']);
  same(shown(), 'K,B,C,D,K₁,B₁,C₁,D₁', 'на кресленні — нові');
  same(JSON.stringify(s.vn), '{"0":"K","4":"K₁"}', 'зберігається лише змінене');
  var opts = e.Board.solidPoints(s).map(function (p) { return p.name; });
  ok(opts.indexOf('K') === 0 && opts.indexOf('сер. KB') > 0, 'у виборі точок перерізу — теж (' + opts.slice(0, 3).join() + ')');
  same(b.namesOf({ t: 's', k: 'sphere' }).length, 0, 'у кулі вершин немає');
});

/* 22.12 (/grill-me): «забагато кроків», «лише одна формула», «беру Desmos». */
scenario('Графік одразу з формули: без рамки, вікна й стрілки', function () {
  var e = engine({ plot: true }), b = e.b;
  function texts() { paint = []; b.render(); frameNow(b); var t = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }); paint = null; return t; }
  function curve(c) { paint = []; b.render(); frameNow(b); var p = paint; paint = null; return p; }
  b.scale = 2; b.cam = { x: 100, y: 50 };
  var g = b.addGraph(['x^2']);
  ok(g && b.items().indexOf(g) === 0, 'площина на дошці');
  var A = b.toScreen(g.a[0], g.a[1]), B = b.toScreen(g.a[2], g.a[3]);
  ok(A.x > 0 && A.y > 0 && B.x < 1000 && B.y < 700 && B.y - A.y > 300, 'уся в кадрі й помітного розміру');
  ok(Math.abs((g.a[2] - g.a[0]) / (g.xb - g.xa) - (g.a[3] - g.a[1]) / (g.yb - g.ya)) < 0.01, 'клітинки квадратні');
  same(g.ya, -1, 'вікно дібрано під параболу');
  same(b.selection[0], g, 'виділена — одразу можна правити');
  b.undo(); same(b.items().length, 0, 'один крок назад — і її немає');

  g = b.addGraph(['x^2', 'x+2']);
  same(e.Board.graphFns(g).map(function (f) { return f.ex; }).join(' | '), 'x^2 | x+2', 'дві функції');
  ok(e.Board.graphFns(g)[0].c !== e.Board.graphFns(g)[1].c, 'різного кольору');
  var t = texts();
  ok(t.indexOf('(−1; 1)') >= 0 && t.indexOf('(2; 4)') >= 0, 'точки перетину підписано (' + t.filter(function (x) { return /;/.test(x); }).join(' ') + ')');
  ok(t.indexOf('y = x²') >= 0 && t.indexOf('y = x + 2') >= 0, 'і самі формули');
  b.setGraph(g, { cross: 0 });
  ok(!texts().some(function (x) { return /;/.test(x); }), 'перетини вимикаються');

  b.setGraph(g, { fns: [{ ex: 'sin x', c: '#111111' }] });
  same([g.ex, g.gc, g.more.length, g.xb].join(), 'sin x,#111111,0,7', 'поміняли формулу — вікно саме підлаштувалось');
  ok(Math.abs((g.a[2] - g.a[0]) / (g.xb - g.xa) - (g.a[3] - g.a[1]) / (g.yb - g.ya)) < 0.05, 'і клітинки лишились квадратними в тій самій рамці');
  var tall = g.yb - g.ya;
  b.zoomGraph(g, 2);
  same([g.xa, g.xb, Math.abs(g.yb - g.ya - 2 * tall) < 0.05].join(), '-14,14,true', 'віддалили осі вдвічі');
  b.setGraph(g, { xa: -5, xb: 5, ya: -7, yb: 1 }); b.zoomGraph(g, 2);
  same([g.xa, g.xb, g.ya, g.yb].join(), '-10,10,-14,2', 'масштаб осей — від нуля: самі осі на екрані не рушать');
  b.setGraph(g, { xa: -14, xb: 14 });
  b.setGraph(g, { fns: [{ ex: 'x^2', c: '#111111' }] });
  same(g.xb, 14, 'масштаб обрали самі — він більше не стрибає');
  b.setGraph(g, { fns: [] });
  same(g.ex, '', 'усі формули прибрали — лишаються осі'); ok(texts().length > 0, 'і малюються');

  ['100x', 'x^2+20', '(x^2+1)/(x-1)', 'tg x'].forEach(function (ex) {
    var q = engine({ plot: true }).b.addGraph([ex]), pw = q.a[2] - q.a[0], ph = q.a[3] - q.a[1];
    ok(ph > 300 && pw / ph > 1 && pw / ph < 2, ex + ' — рамка звичайного розміру (' + Math.round(pw) + '×' + Math.round(ph) + ')');
  });
  var g2 = b.addGraph([]);
  ok(g2 && b.items().length === 2, 'без формули — порожні осі');
  ok(g2.a[0] > g.a[2], 'новий графік стає поруч, а не поверх попереднього');
  same(JSON.stringify(e.Board.graphFns({ t: 'f' })), JSON.stringify([{ ex: 'x^2', c: '#1358F5' }]), 'старі площини без формули — як і були');
  ok(e.Board.graphFns({ t: 'f', ex: '__proto__' }).length === 1, 'сміття замість формули не ламає'); b.items().push({ id: 'bad', t: 'f', ex: '__proto__', a: [0, 0, 100, 100], more: 'сміття' }); texts();
});

scenario('Крива не вилазить за рамку й не зʼєднується через розрив', function () {
  var e = engine({ plot: true }), b = e.b;
  function run(ex, w) {
    b.items().length = 0;
    b.items().push(Object.assign({ id: 'f1', t: 'f', c: '#000', w: 3, ex: ex, gc: '#AB', xa: -5, xb: 5, ya: -5, yb: 5, pts: 0, grid: 0, nums: 0, a: [0, 0, 500, 500] }, w));
    paint = []; b.render(); frameNow(b);
    var out = [], p = paint, i; paint = null;
    // остання серія moveTo/lineTo перед найдовшим stroke — крива
    var seg = []; for (i = 0; i < p.length; i++) { if (p[i].op === 'beginPath') seg = []; else if (/To$/.test(p[i].op)) seg.push(p[i]); else if (p[i].op === 'stroke' && seg.length > out.length) out = seg; }
    return out;
  }
  var c = run('x^2');
  ok(c.every(function (s) { return s.a[1] >= -0.6 && s.a[1] <= 500.6; }), 'парабола обрізана рівно по рамці');
  same(c.filter(function (s) { return s.a[1] < 1; }).length, 2, 'і доходить до самого краю з обох боків');
  paint = null;
  c = run('0x', { pts: 1, one: 1, tan: 1, p1: 1, hlab: 0, sec: 0, quot: 0 });
  b.items()[0].ex = 'x^3'; b.slide.bg = 'blank'; paint = []; b.render(); frameNow(b);
  var low = paint.filter(function (s) { return /To$/.test(s.op) && (s.a[1] < -0.6 || s.a[1] > 500.6); }).length;
  same(low, 0, 'дотична теж не вилазить за рамку');
  ok(paint.some(function (s) { return s.op === 'fillText' && s.a[0] === 'f ′(1) = 3'; }), 'і її кутовий коефіцієнт підписано'); paint = null;
  c = run('1/x');
  var jump = 0; for (var i = 1; i < c.length; i++) if (c[i].op === 'lineTo' && Math.abs(c[i].a[1] - c[i - 1].a[1]) > 250) jump++;
  same(jump, 0, '1/x — дві гілки, без вертикальної риски між ними');
  c = run('tg x'); jump = 0; for (i = 1; i < c.length; i++) if (c[i].op === 'lineTo' && Math.abs(c[i].a[1] - c[i - 1].a[1]) > 250) jump++;
  same(jump, 0, 'тангенс — так само');
  c = run('floor(x)'); jump = 0; for (i = 1; i < c.length; i++) if (c[i].op === 'lineTo' && Math.abs(c[i].a[1] - c[i - 1].a[1]) > 20) jump++;
  same(jump, 0, 'ціла частина — сходинки без вертикальних рисок');
  c = run('100x', { ya: -400, yb: 400 });
  same(c.filter(function (s) { return s.op === 'moveTo'; }).length, 1, 'крута, але суцільна пряма не рветься');
});

scenario('Віддалили осі — синус лишається синусом, а не випадковою ламаною', function () {
  var e = engine({ plot: true }), b = e.b, g = b.addGraph(['10sin x']);
  b.slide.bg = 'blank';
  b.setGraph(g, { xa: -200, xb: 200, ya: -12, yb: 12, grid: 0, nums: 0, leg: 0, a: [0, 0, 900, 720] });
  paint = []; b.render(); frameNow(b);
  var y = paint.filter(function (s) { return s.op === 'lineTo' && s.a[1] !== 360; }).map(function (s) { return s.a[1]; }), turns = 0, high = 0;
  paint = null;
  for (var i = 1; i < y.length - 1; i++) if ((y[i] - y[i - 1]) * (y[i + 1] - y[i]) < 0) { turns++; if (Math.abs(y[i] - 360) > 0.8 * 300) high++; }
  ok(turns >= 124 && turns <= 132, 'усі 127 вершин на місці (є ' + turns + ')');
  ok(high / turns > 0.95, 'і всі заввишки з амплітуду (' + Math.round(100 * high / turns) + ' %)');
  ok(e.Board.bakePrimitives(g).length < 300, 'а в стару копію уроку їде небагато ліній: ' + e.Board.bakePrimitives(g).length);
});

/* 22.12: «хочу мати змогу і просто точку катати по графіку», «і бачити координати цієї точки». */
scenario('Точка котиться по графіку й показує свої координати', function () {
  var DOT = { dot: 1, pts: 1, one: 1, same: 0, tan: 0, sec: 0, quot: 0, hlab: 0, cross: 0, leg: 0 };
  function desk(exs, o) {
    var e = engine({ plot: true }), b = e.b, g = b.addGraph(exs);
    b.setGraph(g, Object.assign({ xa: -5, xb: 5, ya: -3, yb: 5, a: [100, 100, 900, 740 ] }, DOT, { p1: 1 }, o));     // 80 px на одиницю
    return { e: e, b: b, g: g, said: function () { return words(b).filter(function (x) { return /[;=(₁]/.test(x); }).join(' '); },
      to: function (x, y) { var h = handle(b, 'fx1'); drag(b, h.x, h.y, 500 + 80 * x - h.x, 500 - 80 * y - h.y); return d.said(); } };
  }
  var d = desk(['x^2 - x - 1']);
  same(d.said(), '(1; −1)', 'лише координати — без дотичної, x₁ та f(x₁)');
  same(d.to(2.56, 2.99), '(2,56; 2,99)', 'повели — покотилась');
  same(d.to(2.31, 4.2).replace(/;.*/, ''), '(2,31', 'мишу відвели від кривої — точка на кривій, під мишею');
  d.b.undo(); same(d.said(), '(2,56; 2,99)', 'одне перетягування — один крок назад'); d.g = d.b.items()[0]; d.b.setSelection([d.g]);
  same(d.to(2.03, 1.1), '(2; 1)', 'біля цілого x — рівно на ньому');
  same([d.to(0.7, 4), d.to(0.51, 4), d.to(0.3, 4)].join(' '), '(0,7; −1,21) (0,5; −1,25) (0,3; −1,21)', 'мишу ведуть високо над параболою — точка плавно проходить вершину');
  same(d.to(0.53, -1.3), '(0,5; −1,25)', 'у вершині — рівно вершина');
  same(d.to(1.64, 0.1), '(1,62; 0)', 'на осі — рівно нуль функції');
  var top = d.to(4.5, 4.9); ok(/^\(3[;,]/.test(top) && Number(top.split('; ')[1].replace(',', '.').replace(')', '')) <= 5, 'крива вийшла за рамку — точка спинилась на краю: ' + top);

  // крута крива: точка — там, де миша торкається кривої, а не за десятки пікселів від неї
  d = desk(['x^3']); d.to(1.6, 4.5);
  var h = handle(d.b, 'fx1'); ok(Math.hypot(h.x - (500 + 80 * 1.6), h.y - (500 - 80 * 4.5)) < 12, 'на крутій — під самою мишею');
  d = desk(['sqrt(x)']); same(d.to(-1, 0), '(0; 0)', 'за край області визначення не вийде');

  // дві криві: котиться по тій, до якої підвели
  d = desk(['x^2', '4 - x']); same(d.to(-0.9, 4.9), '(−0,9; 4,9)', 'підвели до другої — котиться по другій');
  same(d.to(-1.52, 2.31), '(−1,52; 2,31)', 'і назад на першу');
  same(d.to(-4.5, 3), '(−2,24; 5)'.replace('5)', d.said().split('; ')[1]), 'перша вийшла за рамку — далека друга її не перехоплює');
  d.to(-0.9, 4.9); d.b.setGraph(d.g, { fns: [{ ex: 'x^2', c: '#000000' }] }); same(d.said(), '(−0,9; 0,81)', 'другу прибрали — точка на першій');
  d.b.setGraph(d.g, { fns: [{ ex: 'ln(x-2)', c: '#000000' }] }); ok(d.g.p1 > 2, 'формула інша, за x = −0,9 кривої немає — точка перейшла на неї: ' + d.said());
  d.b.setGraph(d.g, { one: 0, sec: 1, p1: -4, p2: 3, fns: [{ ex: 'ln x', c: '#000000' }] }); same(d.g.p1, -4, 'у січної дві точки, їх ставлять самі');

  // узяти можна криву будь-де, і площину для цього не треба виділяти; порожнє місце — рух площини
  d = desk(['x^2']); d.b.clearSelection();
  drag(d.b, 500 + 80 * -1.5, 500 - 80 * 2.25, 40, -140); ok(d.g.p1 < -0.8, 'точка перестрибнула туди, де взяли: ' + d.said());
  same(d.g.a.join(), '100,100,900,740', 'а площина не зрушила');
  drag(d.b, 760, 640, 50, 0); same(d.g.a.join(), '150,100,950,740', 'за порожнє місце — рухається площина');
  d.b.setGraph(d.g, { dot: 0, pts: 0, a: [100, 100, 900, 740] }); d.b.clearSelection();
  drag(d.b, 500 + 80 * -1.5, 500 - 80 * 2.25, 50, 0); same(d.g.a.join(), '150,100,950,740', 'точку вимкнули — за криву теж рухається площина');

  // натиснули на криву й не вели; o — чим і як: { shiftKey }, { pointerType: 'touch' }
  function press(x, y, o, to) { pid++; d.b._pointerDown(ev(500 + 80 * x, 500 - 80 * y, o)); if (to) d.b._pointerMove(ev(500 + 80 * to[0], 500 - 80 * to[1], o)); d.b._pointerUp(ev(500 + 80 * (to || [x, y])[0], 500 - 80 * (to || [x, y])[1], o)); return d.said(); }
  d = desk(['x^2']); d.b.clearSelection();
  same([press(-1.5, 2.25), d.b.selection[0] === d.g].join(), '(−1,5; 2,25),true', 'торкнулись кривої — точка вже там, і графік виділено');
  d.b.undo(); same(d.said(), '(1; 1)', 'і це теж один крок назад'); d.g = d.b.items()[0];
  var line = { id: 'L', t: 'l', c: '#000', w: 3, a: [100, 800, 300, 800] }; d.b.items().push(line); d.b.setSelection([line]);
  same([press(-1.5, 2.25, { shiftKey: true }), d.b.selection.length].join(), '(1; 1),2', 'з Shift — додали графік до виділеного, а точка стоїть');
  drag(d.b, 500 + 80 * -1.5, 500 - 80 * 2.25, 50, 0);
  same([d.said(), d.g.a[0], line.a[0]].join(), '(1; 1),150,150', 'виділено кілька — за криву їдуть усі разом');
  d = desk(['x^2']); d.b.clearSelection();
  press(-0.6, 0.6, {}, [-0.6, 1.6]); same([d.said(), d.g.a[1]].join(), '(1; 1),20', 'мишею за 15 px від кривої — узялись за площину');
  d = desk(['x^2']); d.b.clearSelection();
  same(press(-0.6, 0.6, { pointerType: 'touch' }).replace(/;.*/, ''), '(−0,72', 'пальцем туди ж — за криву: палець товщий');
  function roll(x, y, o) { var h = handle(d.b, 'fx1'); pid++; d.b._pointerDown(ev(h.x, h.y)); d.b._pointerMove(ev(500 + 80 * x, 500 - 80 * y, o)); d.b._pointerUp(ev(500 + 80 * x, 500 - 80 * y, o)); return d.said(); }
  d = desk(['x^2']);
  same([roll(1.03, 1.06), roll(1.03, 1.06, { shiftKey: true })].join(' '), '(1; 1) (1,03; 1,06)', 'біля цілого — зупинка, а з Shift — рівно де миша');
  d = desk(['20x'], { p1: 0.2 }); same(roll(0.04, 0.8), '(0,04; 0,8)', 'на крутій прямій нуль не тягне до себе з 64 px');
  d = desk(['0x', '0x+0,25']);
  same([roll(2.33, 0.15), roll(2.33, 0.25)].join(' '), '(2,33; 0) (2,33; 0,25)', 'дві лінії поруч: на другу — лише коли миша вже на ній; уздовж рівної ніде не чіпляється');
  d = desk(['x^2']); d.b.setGraph(d.g, { xa: 2, xb: 6, ya: -1, yb: 30 }); same(d.said(), '', 'масштаб змінили, точка поза рамкою — її не видно');

  // дотична — у тій самій точці
  d = desk(['x^2'], { tan: 1, p1: 1 }); same(d.said(), 'f ′(1) = 2 (1; 1)', 'з дотичною — те саме, і кутовий коефіцієнт');
  d = desk(['x^2', 'x^3'], { tan: 1, p1: 1, pf: 1, leg: 1 }); ok(d.said().indexOf('f ′(1) = 3') >= 0, 'дотична — до тієї кривої, на якій точка: ' + d.said());

  // де поставити точку спершу
  function start(ex, w) { var x = engine({ plot: true }), g = x.b.addGraph([ex]); if (w) x.b.setGraph(g, w); return x.Board.dotStart(g); }
  same([start('x^2'), start('x^2', { p1: 1.5 }), start('ln(x-2)') > 2, start('x^2+20') !== null, start('-1/x')].join(), '1,1.5,true,true,1', 'спершу — біля x = 1, але там, де криву видно');
});

/* 23.12 (скрин y = 0,5x² − x − |x − 1| + 1): «бачити що на одне значення може бути одночасно два або більше значень іксів». */
scenario('Одне значення — кілька іксів: точка показує їх усі', function () {
  /** Рамка −5…5 на −3…5, 80 px на одиницю, нуль — (500, 500). → що написано біля точок, де кружки, які пунктири. */
  function look(exs, x, o) {
    var e = engine({ plot: true }), b = e.b, g = b.addGraph(exs);
    b.setGraph(g, Object.assign({ xa: -5, xb: 5, ya: -3, yb: 5, a: [100, 100, 900, 740], pts: 1, one: 1, p1: x, cross: 0, leg: 0, grid: 0, nums: 0, auto: 0 }, o));
    b.clearSelection(); b.slide.bg = 'blank'; paint = []; b.render(); frameNow(b);
    var p = paint, lines = [], wide = '', at = null, W = [g.xa, g.xb]; paint = null;
    function u(px) { return Math.round((W[0] + (px - 100) * (W[1] - W[0]) / 800) * 100) / 100; }
    p.forEach(function (s) {
      if (s.op === 'moveTo') at = s.a;
      if (s.op === 'lineTo') { if (s.c === '#17B26A') lines.push([at, s.a]); if (/^rgba\(23,178,106/.test(s.c)) wide = u(at[0]) + '…' + u(s.a[0]); at = s.a; }              // зелене — від точки до осей
    });
    return {
      wide: wide,
      said: p.filter(function (s) { return s.op === 'fillText' && /\d/.test(s.a[0]); }).map(function (s) { return s.a[0]; }).join(' '),
      dots: p.filter(function (s) { return s.op === 'arc'; }).map(function (s) { return u(s.a[0]); }).sort(function (a, c) { return a - c; }).join(' '),
      down: lines.filter(function (l) { return l[0][0] === l[1][0]; }).map(function (l) { return u(l[0][0]); }).sort(function (a, c) { return a - c; }).join(' '),
      across: lines.filter(function (l) { return l[0][1] === l[1][1] && l[0][0] !== l[1][0]; }).map(function (l) { return [u(l[1][0]), u(l[0][0])].join('…'); }).join(' ')
    };
  }
  var his = '0.5x^2-x-|x-1|+1', s = look([his], 4.38);
  same(s.said, '(4,38; 2,83) (−2,38; 2,83)', 'його графік: на 2,83 — два ікси, обидва підписано');
  same([s.dots, s.down, s.across].join(' | '), '-2.38 4.38 | -2.38 4.38 | -2.38…4.38', 'кружок і пунктир униз — у кожного, а рівна лінія — одна, крізь усі');
  same(look([his], 1).said, '(1; 0,5) (−1; 0,5) (3; 0,5)', 'на гострій вершині — уже три');
  same(look([his], 0).said, '(0; 0) (2; 0)', 'друга западина лише торкається тієї самої висоти — її теж видно');
  same(look([his], 0.6).dots, '-0.6 0.6 1.4 2.6', 'нижче за вершину — чотири');
  same(look(['x^3-3x'], 2).said, '(2; 2) (−1; 2)', 'кубічна: дотик у вершині');
  same([look(['x^3'], 1.2).dots, look(['x^2'], 0).dots, look(['1/x'], 1).dots, look(['floor(x)'], 2.4).dots].join(' | '), '1.2 | 0 | 1 | 2.4', 'іншого ікса немає — нічого й не вигадано; розрив і сходинка — не точки');
  same(look(['tg x'], 0.5).dots, '-2.64 0.5 3.64', 'тангенс: через період, а не на асимптотах');
  same(look(['floor(x)-x/2'], 1.5).dots, '1.5', 'крива перестрибнула цю висоту, а не пройшла крізь неї — точки немає');
  same(look(['1/x'], 60, { xa: -100, xb: 100 }).dots, '60', 'майже така сама висота — ще не та сама');
  same(look([his], 2.998).dots, '-1 1 3', 'трохи нижче гострої вершини: два ікси зливаються в один кружок, третього поверх них немає');
  s = look(['sin x'], 0.52, { xa: -10, xb: 10 });
  same(s.dots.split(' ').length, 7, 'синус: усі сім у кадрі: ' + s.dots);
  same(s.said.split(' ').slice(0, 2).join(' ') + ' ' + s.said.split(' ').slice(2).sort().join(' '), '(0,52; 0,5) ' + ['2,62', '6,8', '8,9', '−3,66', '−5,76', '−9,94'].sort().join(' '), 'коли їх багато — біля решти лише x');
  same(look(['sin(10x)'], 0.05).said, '(0,05; 0,48)', 'а коли десятки — числа б лише заважали');
  same(look(['x^2', '4-x'], 1).dots, '-1 1', 'лише на своїй кривій');
  same([look([his], 4.38, { same: 0 }).said, look([his], 4.38, { same: 0 }).across].join(' '), '(4,38; 2,83) 0…4.38', 'вимкнули «Усі x» — одна точка, як була');

  // рівна ділянка: іксів безліч — видно весь відрізок
  s = look(['|x-1|+|x+1|'], 0.4);
  same([s.said, s.dots].join(' | '), '(0,4; 2) x ∈ [−1; 1] | 0.4', 'на рівній ділянці — відрізок, а не сотня кружків');
  same(s.wide, '-1…1', 'і його підсвічено на самій кривій');
  same([look(['|x-1|+|x+1|'], -2).wide, look(['|x-1|+|x+1|'], -2).dots].join(' | '), ' | -2 2', 'вище за неї — два звичайні ікси');
  s = look(['|x+1|-|x-1|'], 3); same([s.dots, s.wide].join(' | '), '3 | 1…5', 'крива піднялась на рівну ділянку — на її початку не з’являється окремий кружок');
  same(look(['x^20'], 0).wide, '', 'x²⁰ біля нуля лише здається рівним');
  s = look(['0x+2'], 1); same([s.said, s.dots, s.wide].join(' | '), '(1; 2) | 1 | -5…5', 'стала: підходить кожен x, меж немає — то й чисел немає');
  s = look(['|x|+|x-2|-x'], 3); same([s.said, s.wide].join(' | '), '(3; 1) (1; 1) | ', 'рівної ділянки на цій висоті немає');
});

/* 23.12: «робити графіки нерівностей», «щоб можна було малювати графіки такий завдань, з урахуванням одз і тд» (№19 КИМ ЕГЭ). */
var EGE = ['(log_|x|(x^2-2x-a) - log_|x|(2|x-1|+a))/√(7x-4a) = 0', 'x^2-3x-4 <= 0'];
/** Площина g очима учня — у її ж координатах: lines — [{ c, w, dash, alpha, pts }], fills — [{ c, polys }], dots — «●(2; −1)», said — написи. */
function plane(b, g) {
  var kx = (g.a[2] - g.a[0]) / (g.xb - g.xa), ky = (g.a[3] - g.a[1]) / (g.yb - g.ya), out = { lines: [], fills: [], dots: [], said: [], order: '' }, path = [], ring = null;
  function at(p) { return [g.xa + (p[0] - g.a[0]) / kx, g.ya + (g.a[3] - p[1]) / ky]; }
  function r2(v) { return String(Math.round(v * 100) / 100).replace('-', '−').replace(/^−0$/, '0'); }
  b.clearSelection();
  drawn(b).forEach(function (s) {
    if (s.op === 'beginPath') { path = []; ring = null; }
    if (s.op === 'moveTo') path.push([at(s.a)]);
    if (s.op === 'lineTo') path[path.length - 1].push(at(s.a));
    if (s.op === 'arc') ring = at(s.a);
    if (s.op === 'stroke' && !ring) out.lines.push({ c: s.c, w: s.w, dash: s.dash, alpha: s.alpha == null ? 1 : s.alpha, pts: [].concat.apply([], path), parts: path });
    if (s.op === 'fill' && ring) out.dots.push({ x: ring[0], y: ring[1], c: s.fill, s: (s.fill === '#fff' ? '○' : '●') + '(' + r2(ring[0]) + '; ' + r2(ring[1]) + ')' });
    if (s.op === 'fill' && !ring) { out.fills.push({ c: s.fill, polys: path }); out.order += 'F'; }
    if (s.op === 'stroke' && !ring) out.order += 'L';
  });
  out.said = words(b);
  out.dots.sort(function (p, q) { return p.x - q.x || p.y - q.y; });
  /** Чи зафарбовано точку (x, y) кольором c. */
  out.covers = function (x, y, c) {
    return out.fills.some(function (f) { return f.c === c && f.polys.some(function (P) {
      for (var i = 0, j = P.length - 1, on = false; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) on = !on;
      return on;
    }); });
  };
  /** Лінії кольору c, що справді лежать на кривій f(x, y) = 0 (відхилення — до e). */
  out.along = function (c, f, e) { return out.lines.filter(function (l) { return l.c === c && l.pts.length > 1 && l.pts.every(function (p) { return Math.abs(f(p[0], p[1])) <= (e || 0.03); }); }); };
  return out;
}
/** Графік із рядків rows у рамці −5…5 на −3…5 (80 px на одиницю, нуль — (500, 500)); w — інші поля. */
function graphOf(rows, w, o) {
  var e = engine(Object.assign({ plot: true }, o)), g = e.b.addGraph(rows);
  e.b.setGraph(g, Object.assign({ auto: 0, xa: -5, xb: 5, ya: -3, yb: 5, a: [100, 100, 900, 740], grid: 0, nums: 0, cross: 0 }, w));
  return { e: e, b: e.b, g: g, look: function () { return plane(e.b, g); } };
}
var BAN = '#475467', banned = function (l) { return l.c === 'rgba(71,84,103,0.35)'; };
var BLUE = '#1358F5', RED2 = '#E5484D', PURPLE = 'rgba(75,63,219,0.18)', PALE = 'rgba(19,88,245,0.18)';

scenario('Нерівність на площині: область і межа', function () {
  function parabola(x, y) { return y - x * x; }
  var d = graphOf(['y > x^2']), s = d.look(), B = s.along(BLUE, parabola);
  same([[0, 1], [0, -1], [2, 4.5], [2, 3.5], [-2, 4.5], [4, 1]].map(function (p) { return +s.covers(p[0], p[1], PALE); }).join(''), '101010', 'зафарбовано те, що над параболою, і лише те');
  same([B.length, B[0] && B[0].dash !== ''].join(), '1,true', 'межа — один раз і пунктиром: сама вона не входить');
  ok(s.lines.filter(function (l) { return l.c === BLUE; }).length === 1, 'суцільної параболи поверх пунктиру немає');
  ok(s.said.indexOf('y > x²') >= 0, 'підпис — із тим самим знаком: ' + s.said.join(' | '));
  s = graphOf(['y ≥ x^2']).look(); B = s.along(BLUE, parabola);
  same([B.length, B[0] && B[0].dash].join(), '1,', 'нестрога — суцільна межа');
  ok(s.lines.concat(s.fills.map(function (f) { return { pts: [].concat.apply([], f.polys) }; })).every(function (l) { return l.pts.every(function (p) { return p[0] > -5.01 && p[0] < 5.01 && p[1] > -3.01 && p[1] < 5.01; }); }), 'за рамку нічого не вилазить');
  s = graphOf(['y > x^2'], { grid: 1 }).look();
  ok(/^FL/.test(s.order), 'область — під сіткою: ' + s.order);
  s = graphOf(['x > 1']).look();
  same([[2, 0], [0, 0]].map(function (p) { return +s.covers(p[0], p[1], PALE); }).join(''), '10', 'і без y: x > 1 — уся права частина');
  ok(s.said.indexOf('x > 1') >= 0 && s.said.indexOf('y') >= 0, 'вісь — y: ' + s.said.join(' | '));
});

scenario('Кілька нерівностей: спільна частина — фіолетова, а не разом — кожна своя', function () {
  var d = graphOf(['y > x^2', 'y <= x+2']), s = d.look();
  same([[0, 1], [1.5, 3], [0, 3], [2.5, 4], [-2, -1]].map(function (p) { return +s.covers(p[0], p[1], PURPLE); }).join(''), '11000', 'фіолетовим — лише там, де справджуються обидві');
  same(s.fills.length, 1, 'і більше нічого не зафарбовано');
  d.b.setGraph(d.g, { sys: 0 }); s = d.look();
  same([[0, 4], [-2, -1]].map(function (p) { return +s.covers(p[0], p[1], PALE); }).join(''), '10', 'не разом: перша — своїм кольором');
  same([[0, 4], [-2, -1]].map(function (p) { return +s.covers(p[0], p[1], 'rgba(229,72,77,0.18)'); }).join(''), '01', 'друга — своїм');
});

scenario('Рівняння з двома літерами: коло, коло й пряма', function () {
  function round3(x, y) { return Math.hypot(x, y) - 3; }
  var s = graphOf(['x^2+y^2 = 9']).look(), C = s.along(BLUE, round3, 0.01);
  ok(C.length === 1 && C[0].pts.length > 40 && C[0].dash === '', 'коло радіуса 3');
  ok(s.said.indexOf('x² + y² = 9') >= 0 && s.said.indexOf('y') >= 0, 'з підписом і літерою осі: ' + s.said.join(' | '));
  s = graphOf(['x^2+y^2 = 9', 'y = x+3']).look();
  same(s.dots.map(function (p) { return p.s; }).join(' '), '●(−3; 0) ●(0; 3)', 'система двох рівнянь — точки перетину');
  same(s.said.filter(function (w) { return /;/.test(w); }).sort().join(' '), '(0; 3) (−3; 0)', 'з координатами');
  ok(s.along(RED2, function (x, y) { return y - x - 3; }).length === 1, 'і пряма є');
  s = graphOf(['x^2+a^2 = 4']).look();
  ok(s.said.indexOf('a') >= 0 && s.said.indexOf('y') < 0, 'літера a — вісь a');
});

scenario('Система з параметром: крива з ОДЗ, проколи, кінці — і точні координати', function () {
  var d = graphOf(EGE, { xa: -2, xb: 5, ya: -1.5, yb: 1.5 }), s = d.look();
  same(s.dots.map(function (p) { return p.s; }).join(' '), '○(−0.5; −0.87) ○(0; −1) ○(0.59; −0.83) ○(1.41; −0.83) ●(2; −1) ●(4; 1)', 'порожні — чого немає, повні — що входить');
  same(s.said.filter(function (w) { return /;/.test(w); }).sort().join(' '), ['(−0,5; −7/8)', '(0; −1)', '(2 − √2; 2 − 2√2)', '(√2; 2 − 2√2)', '(2; −1)', '(4; 1)'].sort().join(' '), 'числа — точні, як у відповіді');
  var ok1 = s.lines.filter(function (l) { return l.c === BLUE && l.alpha === 1 && l.pts[0][1] < 1.51; });      // риски дробу в підписі — над рамкою
  function left(x, y) { return y - (x * x - 2) / 2; }
  function rightHalf(x, y) { return y - ((x - 2) * (x - 2) - 2) / 2; }
  ok(ok1.length > 0 && ok1.every(function (l) { return l.pts.every(function (p) { return Math.min(Math.abs(left(p[0], p[1])), Math.abs(rightHalf(p[0], p[1]))) < 0.01 && p[0] > -0.51 && p[0] < 4.01 && !(p[0] > 0.6 && p[0] < 1.4); }); }), 'яскраво — лише розвʼязок');
  ok(s.lines.some(function (l) { return l.c === BLUE && l.alpha < 1; }), 'решта кривої — блідо');
  ok(s.said.indexOf('a') >= 0, 'вісь — a');
  ok(s.lines.some(function (l) { return l.c === BAN && l.dash; }) && s.lines.some(banned), 'ОДЗ: межа — сірим пунктиром, заборонене — заштриховано');
  d.b.setGraph(d.g, { odz: 0 }); s = d.look();
  ok(!s.lines.some(banned), 'ОДЗ можна прибрати');
  d.b.setGraph(d.g, { xy: 0 }); s = d.look();
  same([s.said.filter(function (w) { return /;/.test(w); }).length, s.dots.length].join(), '0,6', 'і координати теж — самі кружки лишаються');
});

scenario('ОДЗ звичайної функції — коли попросили', function () {
  var d = graphOf(['√(x-1)']);
  ok(!d.look().lines.some(banned), 'сама не зʼявляється');
  d.b.setGraph(d.g, { odz: 1 });
  var s = d.look(), H = s.lines.filter(banned)[0];
  ok(H && H.pts.length > 40 && H.pts.every(function (p) { return p[0] < 1.01; }), 'заштриховано все ліворуч від 1');
  ok(s.along(BAN, function (x) { return x - 1; }).length === 1 && s.along(BAN, function (x) { return x - 1; })[0].dash === '', 'межа x = 1 — суцільна: вона дозволена');
  ok(s.along(BLUE, function (x, y) { return y - Math.sqrt(Math.max(0, x - 1)); }).length === 1, 'а крива — як була');
});

scenario('Рівень a = …: де перетинає графік і скільки розвʼязків', function () {
  var GREEN = '#17B26A', d = graphOf(EGE, { xa: -2, xb: 5, ya: -1.5, yb: 1.5, lev: -0.9 }), s;
  function level() { s = d.look(); return s.said.filter(function (w) { return /розв/.test(w); }).join(); }
  function dots() { return s.dots.filter(function (p) { return p.c === GREEN; }).map(function (p) { return Math.round(p.x * 100) / 100; }).join(' '); }
  same([level(), dots()].join(' | '), 'a = −0,9 · 4 розв’язки | -0.45 0.45 1.55 2.45', 'чотири корені — чотири зелені точки');
  same(['−0,45', '0,45', '1,55', '2,45'].filter(function (w) { return s.said.indexOf(w) < 0; }).join(), '', 'і чотири числа — рівень тут просто округлили, тож без коренів: ' + s.said.join(' | '));
  ok(s.along(GREEN, function (x, y) { return y + 0.9; }).length >= 1, 'пряма a = −0,9 — через усю рамку');
  [[-1, 'a = −1 · 1 розв’язок'], [2 - 2 * Math.SQRT2, 'a = 2 − 2√2 · 1 розв’язок'], [-0.85, 'a = −0,85 · 3 розв’язки'], [1.2, 'a = 1,2 · розв’язків немає']].forEach(function (c) { d.b.setGraph(d.g, { lev: c[0] }); same(level(), c[1], c[1]); });
  d.b.setGraph(d.g, { lev: 3 }); same(level(), '', 'за рамкою — не видно');
  d.b.setGraph(d.g, { lev: null }); same([level(), dots()].join(' | '), ' | ', 'вимкнули — немає');
  d = graphOf(['x^2-2'], { lev: 2 }); same([level(), dots()].join(' | '), 'y = 2 · 2 розв’язки | -2 2', 'і на звичайному графіку');
  d = graphOf(['|x-1|+|x+1|'], { lev: 2 }); same([level(), dots()].join(' | '), 'y = 2 · безліч розв’язків | ', 'рівна ділянка — підсвічено цілу');
  ok(s.lines.some(function (l) { return l.c === GREEN && l.w >= 9 && Math.abs(l.pts[0][0] + 1) < 0.01 && Math.abs(l.pts[1][0] - 1) < 0.01; }), 'від −1 до 1');
  function label(ex, lev) { d = graphOf([ex], { lev: lev }); s = d.look(); return s.said.filter(function (w) { return /^a = -?−?\d/.test(w); }).join(); }
  same([label('2sin(x)+x = a', 0), label('2sin(x)+x = a', 0.5), label('sin(1/x) = a', 0.5)].join(' | '), 'a = 0 · 1 розв’язок | a = 0,5 · 1 розв’язок | a = 0,5', 'скільки їх, не порахувати, — про число мовчимо');
});

scenario('Рівень тягнуть: зупиняється там, де змінюється відповідь, і видно учневі', function () {
  var sent = [], due = [], d = graphOf(EGE, { xa: -2, xb: 5, ya: -1.5, yb: 1.5, lev: 0 }, { setTimeout: function (fn) { due.push(fn); return due.length; } }), b = d.b, g = d.g;
  function Y(a) { return 740 - (a + 1.5) * 640 / 3; }
  function pull(a, e2) { b.setTool('select'); pid++; b._pointerDown(ev(880, Y(g.lev))); b._pointerMove(ev(880, Y(a) + 0.4, e2)); b._pointerUp(ev(880, Y(a) + 0.4, e2)); return g.lev; }
  b.opts.onRoll = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  same(pull(-0.62), -0.622, 'повели пряму — рівень поїхав за мишею');
  same(b.selection[0], g, 'і графік виділено'); same(g.a.join(), '100,100,900,740', 'а рамка на місці');
  same(pull(-0.985), -1, 'біля −1 — рівно −1');
  ok(Math.abs(pull(-0.84) - (2 - 2 * Math.SQRT2)) < 1e-9, 'біля 2 − 2√2 — рівно воно, хоч такого числа на осі немає');
  ok(Math.abs(pull(-0.84, { shiftKey: true }) + 0.842) < 0.003, 'з Shift — не липне: ' + g.lev);
  same(pull(9), 1.5, 'за рамку не вийде');
  b.undo(); g = d.g = b.items()[0]; ok(Math.abs(g.lev + 0.842) < 0.003, 'одне перетягування — один крок назад');
  due.splice(0).forEach(function (fn) { fn(); }); b.setSelection([g]); sent.length = 0; pull(0.5); due.splice(0).forEach(function (fn) { fn(); });
  same(JSON.stringify(sent.map(function (m) { return [m.sl, m.id === g.id, m.p]; })), '[["sl1",true,0.5]]', 'учневі їде новий рівень');
  var s = engine({ plot: true }); s.b.setSlide({ id: 'sl1', items: [JSON.parse(JSON.stringify(g))], bg: 'blank' });
  s.b.showRoll({ sl: 'sl1', id: g.id, p: -1 }); ok(words(s.b).indexOf('a = −1 · 1 розв’язок') >= 0, 'і в нього пряма стає туди ж');
  s.b.showRoll({ sl: 'sl1', id: g.id, p: 'сміття' }); same(s.b.items()[0].lev, -1, 'зіпсоване — повз');
  b.setSelection([g]); ok(handle(b, 'flev') && Math.abs(handle(b, 'flev').y - Y(0.5)) < 0.5, 'маркер — на кінці прямої');
});

/* 24.12 (скрин прямої y = x із намальованою дугою «45°»): «мати змогу крутити функцію як хочу, повернути на градуси як хочу». */
function turnOf(rows, w, o) {
  var d = graphOf(rows, Object.assign({ turn: 1 }, w), o), b = d.b;                   // 80 px на одиницю, нуль — (500, 500)
  d.at = function (x, y) { return [500 + 80 * x, 500 - 80 * y]; };
  d.take = function () { d.g = b.items().filter(function (x) { return x.t === 'f'; })[0]; b.setSelection([d.g]); return d.g; };
  /** Узяти точку (x; y) площини й повести до (x2; y2); how — Shift чи палець. */
  d.lead = function (x, y, x2, y2, how) {
    b.setTool('select'); pid++;
    var p = d.at(x, y), q = d.at(x2, y2);
    b._pointerDown(ev(p[0], p[1])); b._pointerMove(ev((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, how)); b._pointerMove(ev(q[0], q[1], how)); b._pointerUp(ev(q[0], q[1], how));
    return d.rows();
  };
  /** Маркер id — туди. */
  d.hand = function (id, x, y, how) { d.take(); var h = handle(b, id); return d.lead((h.x - 500) / 80, (500 - h.y) / 80, x, y, how); };
  d.rows = function () { return d.e.Board.graphFns(d.g).map(function (f) { return f.ex + (f.tu && f.tu[0] ? ' ↻' + f.tu.join() : ''); }).join(' | '); };
  d.said = function (re) { return d.look().said.filter(function (s) { return (re || /°/).test(s); }).join(' '); };
  return d;
}
function ray(cx, cy, r, deg) { return [cx + r * Math.cos(deg * Math.PI / 180), cy + r * Math.sin(deg * Math.PI / 180)]; }

scenario('Пряму крутять рукою: формула, кут і підпис — одразу', function () {
  var d = turnOf(['x+3']), p;
  same(d.said(), '45°', 'увімкнули — біля прямої її кут нахилу');
  p = ray(0, 3, 2.5, 60); same(d.hand('tu', p[0], p[1]), '√3·x + 3', 'повели маркер — 60°, вільний член той самий');
  ok(d.said() === '60°' && d.look().said.join('|').indexOf('y = |3|·x + 3') >= 0, 'на площині — новий кут і нова формула (риска кореня — лінією)');
  same(d.g.a.join(), '100,100,900,740', 'сама площина не зрушила');
  p = ray(0, 3, 3, 37.3); same(d.hand('tu', p[0], p[1]), '0,754x + 3', 'зупиняється на цілих градусах');
  same(d.said(), '37°', 'і пише 37°, а не 37,016°');
  p = ray(0, 3, 3, 37.3); same(d.hand('tu', p[0], p[1], { shiftKey: true }).replace(/x.*/, ''), '0,762', 'з Shift — і десяті: 37,3°');
  same(d.said(), '37,3°', 'десяті видно');
  d.b.undo(); d.take(); same(d.rows(), '0,754x + 3', 'одне перетягування — один крок назад');
  p = ray(0, 3, -2, 120); same(d.hand('tu', -p[0], 6 - p[1]).slice(0, 5), '−√3·x', 'тупий кут — пряма спадає');
  same(d.said(), '120°', '120°');
});

scenario('Пряму беруть і за неї саму — будь-де, без маркера', function () {
  var d = turnOf(['x+3']), p = ray(0, 3, -4, 20); d.b.clearSelection();
  same(d.lead(-3, 0, p[0], p[1]), '0,364x + 3', 'узяли за лівий кінець — 20°, крутиться навколо (0; 3)');
  same(d.b.selection[0] === d.g, true, 'і графік виділено');
  same(d.lead(4, -2, 4.5, -2), '0,364x + 3', 'порожнє місце — рух площини'); same(d.g.a[0], 140, 'вона й поїхала');
  d = turnOf(['2x']); d.lead(1, 2, 1.02, 2.01); same(d.rows(), '2x', 'клацнули, рука здригнулась — формула не змінилась');
  d = turnOf(['x+3']); d.b.setGraph(d.g, { turn: 0 }); d.lead(-3, 0, -3, 1); same([d.rows(), d.g.a[1]].join(), 'x+3,20', 'вимкнено — за пряму рухається площина');
  d = turnOf(['x+3'], { dot: 1, pts: 1, one: 1, p1: 1, same: 0 }); d.lead(-3, 0, -2, 1); same([d.rows(), d.g.p1].join(), 'x+3,-2', 'увімкнено ще й точку — за криву беруть її');
  p = ray(0, 3, 3, 60); same(d.hand('tu', p[0], p[1]), '√3·x + 3', 'а крутить маркер');
});

scenario('Дуга кута — як у підручнику: від осі x до прямої', function () {
  var d = turnOf(['x+3']), s = d.look(), arcs = function (x, y) {
    return s.lines.filter(function (l) { return l.c === BLUE && l.pts.length > 4 && l.pts.every(function (p) { return Math.abs(Math.hypot(p[0] - x, p[1] - y) - Math.hypot(l.pts[0][0] - x, l.pts[0][1] - y)) < 0.01; }); });
  };
  function ends(a) { return [a.pts[0], a.pts[a.pts.length - 1]]; }
  same(arcs(-3, 0).length, 1, 'вершина — де пряма перетинає вісь x: (−3; 0)');
  var e = ends(arcs(-3, 0)[0]); ok(Math.abs(e[0][1]) < 1e-6 && e[0][0] > -3 && Math.abs(e[1][1] - (e[1][0] + 3)) < 1e-6 && e[1][1] > 0, 'від додатного напряму осі — до прямої вгору');
  d = turnOf(['-x+3']); s = d.look(); e = ends(arcs(3, 0)[0]); same(d.said(), '135°', 'спадна — тупий кут');
  ok(e[0][0] > 3 && e[1][0] < 3 && Math.abs(e[1][1] - (3 - e[1][0])) < 1e-6, 'дуга — від правого боку осі до прямої ліворуч');
  d = turnOf(['0,1x+3']); s = d.look(); same([arcs(0, 3).length, d.said()].join(), '1,5,7°', 'перетин з віссю поза рамкою — кут біля центра (0; 3)');
  ok(s.lines.some(function (l) { return l.c === BLUE && l.dash && Math.abs(l.pts[0][1] - 3) < 1e-6 && Math.abs(l.pts[1][1] - 3) < 1e-6; }), 'від пунктиру, рівного осі x');
  d = turnOf(['0x+3']); s = d.look(); same([arcs(0, 3).length, d.said()].join(), '0,0°', 'горизонтальна: 0°, дуги немає');
  d = turnOf(['x', '2x', '3x']); s = d.look(); same(d.said().split(' ').sort().join(' '), '45° 63,4° 71,6°', 'кожна пряма — зі своїм кутом');
  d = turnOf(['x', 'x+2']); same(d.said(), '45° 45°', 'паралельні — однакові кути, підписано обидва');
  d.b.setGraph(d.g, { turn: 0 }); same(d.said(), '', 'вимкнули — кутів немає');
});

scenario('Прямовисна: 90° — «x = 0», і далі крутиться як була', function () {
  var d = turnOf(['x+3', '4-x'], { cross: 1 }), p = ray(0, 3, 2, 90), s;
  same(d.hand('tu', p[0], p[1]), '3 ↻90,0,3 | 4-x', '90°');
  s = d.look(); ok(s.said.indexOf('x = 0') >= 0 && s.said.indexOf('y = 4 − x') >= 0, 'у підписі — «x = 0», друга функція на місці: ' + s.said.filter(function (w) { return /=/.test(w); }).join(', '));
  ok(s.lines.some(function (l) { return l.c === BLUE && !l.dash && l.pts.length > 1 && l.pts.every(function (q) { return Math.abs(q[0]) < 1e-9; }) && Math.min.apply(null, l.pts.map(function (q) { return q[1]; })) < -2.9 && Math.max.apply(null, l.pts.map(function (q) { return q[1]; })) > 4.9; }), 'лінія x = 0 — через усю рамку');
  ok(d.said().indexOf('90°') >= 0, 'і кут 90°');
  ok(!s.fills.some(function (f) { return f.c === PURPLE; }) && s.lines.some(function (l) { return l.c === RED2; }), 'решта графіків не стала системою');
  same(d.said(/;/), '(0; 4)', 'перетин із другою прямою — на місці');
  p = ray(0, 3, 2, 135); same(d.hand('tu', p[0], p[1]), '−x + 3 | 4-x', 'далі — знову функція, центр той самий');
});

scenario('Повернуті криві теж мають перетини: між собою, з прямою, з осями', function () {
  var tu = [90, 0, 0], d = turnOf(['x^2', 'x+2'], { cross: 1 });                       // повернута на 90° парабола y = x² — це x = −y²
  function said(rows, w) {
    d.b.setGraph(d.g, Object.assign({ fns: rows.map(function (r, i) { return { ex: r[0], tu: r[1], c: [BLUE, RED2][i] }; }), turn: 0, zero: 0, cross: 1 }, w));
    return d.said(/;/).split(') ').map(function (s) { return s.replace(')', ''); }).sort().join(' ');
  }
  same(said([['x^2', tu], ['x+2']]), '(−1; 1 (−4; −2', 'з прямою');
  same(said([['x+2'], ['x^2', tu]]), '(−1; 1 (−4; −2', 'байдуже, хто перший');
  same(said([['x^2', tu], ['x^2', [-90, 0, 0]]]), '(0; 0', 'дві повернуті: x = −y² і x = y² — лише торкаються');
  same(said([['x^2-1', tu]], { cross: 0, zero: 1 }), '(0; 1 (0; −1 (1; 0', 'з осями: x = 1 − y²');
  same(said([['3', [90, 2, 3]], ['1/x']]), '(2; 0,5', 'прямовисна x = 2 з гіперболою');
  same(said([['1/x', [90, 0, 0]], ['x']]), '', 'гіпербола xy = −1 і y = x — розрив за перетин не береться');
});

scenario('Кут стає там, де його не перекреслює сама повернута крива', function () {
  var d = turnOf(['x^2-1']), m, s; d.b.turnGraph(d.g, 0, -29);
  var P = read(drawn(d.b)).filter(function (x) { return x.s === '−29°'; })[0], out = [];
  s = plane(d.b, d.g).lines.filter(function (l) { return l.c === BLUE && !l.dash && l.pts.length > 50; })[0];
  s.pts.forEach(function (p) { m = d.at(p[0], p[1]); if (m[0] > P.x1 && m[0] < P.x2 && Math.abs(m[1] - P.y) < 7) out.push(p); });
  same(out.length, 0, 'напис ' + [P.x1, P.x2, P.y].map(Math.round));
});

scenario('Повернута парабола: малюнок обертається навколо центра', function () {
  var d = turnOf(['x^2']), p, s;
  same(d.said(), '', 'ще не повернута — кут писати нема чого');
  p = ray(0, 0, 2, 30); same(d.hand('tu', p[0], p[1]), 'x^2 ↻30,0,0', '30° навколо початку координат');
  s = d.look();
  function back(x, y) { var c = Math.cos(Math.PI / 6), q = Math.sin(Math.PI / 6), X = x * c + y * q, Y = -x * q + y * c; return (Y - X * X) / (1 + 2 * Math.abs(X)); }
  var curve = s.along(BLUE, back, 0.01).filter(function (l) { return !l.dash; });
  ok(curve.length === 1 && curve[0].pts.length > 100, 'крива — справді повернута на 30°');
  ok(curve[0].pts.every(function (q) { return q[0] >= -5.001 && q[0] <= 5.001 && q[1] >= -3.001 && q[1] <= 5.001; }), 'і не вилазить за рамку');
  same(d.said(/поворот/), 'y = x², поворот на 30°', 'у підписі сказано');
  ok(d.said().split(' ').indexOf('30°') >= 0, 'біля центра — кут');
  ok(s.lines.some(function (l) { return l.dash && l.pts.length > 50 && l.pts.every(function (q) { return Math.abs(q[1] - q[0] * q[0]) < 0.02; }); }), 'де була — блідим пунктиром');
  p = ray(0, 0, 2, -60); same(d.hand('tu', p[0], p[1]), 'x^2 ↻-60,0,0', 'і за годинниковою');
  p = ray(0, 0, 2, 0); same([d.hand('tu', p[0], p[1]), d.said()].join(), 'x^2,', 'назад у нуль — парабола як була');
});

scenario('Повернуту криву беруть за неї саму; розриви лишаються розривами', function () {
  var d = turnOf(['1/x'], { a: [100, 100, 900, 740] }), p;
  p = ray(0, 0, 2, 45); d.hand('tu', p[0], p[1]);
  var s = d.look(), lines = s.lines.filter(function (l) { return l.c === BLUE && !l.dash && l.pts.length > 30; });
  // xy = 1, повернута на 45°, — y² − x² = 2: дві гілки, вгорі й унизу
  ok(lines.length && lines.every(function (l) { return l.parts.length === 2; }), 'гіпербола — дві окремі гілки: ' + lines.map(function (l) { return l.parts.length; }));
  ok(lines[0].pts.every(function (q) { return Math.abs(q[1] * q[1] - q[0] * q[0] - 2) < 0.02 * (1 + Math.abs(q[1])); }), 'саме y² − x² = 2');
  var top = [0, Math.SQRT2], to = ray(0, 0, Math.SQRT2, 100);
  same(d.lead(top[0], top[1], to[0], to[1]), '1/x ↻55,0,0', 'узяли за вершину гілки й повели на 10° — повернулась на 10°');
});

scenario('Центр повороту переносять', function () {
  var d = turnOf(['x+1']);
  same(d.hand('tc', 2.04, 3.03), 'x+1', 'центр прямої їде по ній — формула та сама');
  var p = ray(2, 3, 2, 60); same(d.hand('tu', p[0], p[1]), '√3·x + 3 − 2√3', 'далі крутиться навколо (2; 3)');
  d = turnOf(['x+1', 'x^2-1']); d.hand('tc', 1.9, 2.98); p = ray(2, 3, 2, 135); same(d.hand('tu', p[0], p[1]), '−x + 5 | x^2-1', 'липне й до перетину з іншим графіком');
  d = turnOf(['x^2']); d.hand('tc', 1.03, 0.97); p = ray(1, 1, 2, 90); same(d.hand('tu', p[0], p[1]), 'x^2 ↻90,1,1', 'у кривої — будь-де: біля вузла сітки — рівно у вузол');
  d.hand('tc', 1.5, 2.03, { shiftKey: true }); same(d.rows(), 'x^2 ↻90,1.5,2.03', 'з Shift — де миша');
});

scenario('Кілька графіків: крутиться той, за який узялись', function () {
  var d = turnOf(['x+3', 'x^2', 'y > 2x']), n;
  same(d.b.selection.length ? 1 : 0, 1, 'графік виділено');
  d.b.setGraph(d.g, { sys: 0, fns: [{ ex: 'x+3', c: BLUE }, { ex: 'x^2', c: RED2 }] });
  var p = ray(0, 0, Math.SQRT2, 55); d.lead(1, 1, p[0], p[1]); same(d.rows(), 'x+3 | x^2 ↻10,0,0', 'узяли параболу — повернулась вона');
  d.take(); n = handle(d.b, 'tu'); ok(Math.abs(n.y - (500 - Math.tan(Math.PI / 18) * (n.x - 500))) < 1, 'і маркер тепер — на ній');
  same(turnOf(['y > x^2', 'y < 4']).e.Board.turnables(d.g).length, 2, 'дві функції — обидві крутяться');
  var sys = turnOf(['y > x^2', 'y < 4']); same([sys.e.Board.turnables(sys.g).length, sys.said()].join(), '0,', 'система нерівностей — ні');
});

scenario('Після повороту все інше на графіку працює', function () {
  var d = turnOf(['x+3', '4-x'], { cross: 1, dot: 1, pts: 1, one: 1, p1: 1, same: 0 }), p = ray(0, 3, 2, 0);
  ok(d.said(/;/).indexOf('(0,5; 3,5)') >= 0, 'перетин прямих: ' + d.said(/;/));
  d.hand('tu', p[0], p[1]); ok(d.said(/;/).indexOf('(1; 3)') >= 0, 'повернули — перетин переїхав: ' + d.said(/;/));
  d = turnOf(['x^2', 'x'], { cross: 1, zero: 1, der: 1, integ: 1, ia: 0, ib: 1, rn: 4, asy: 1, dot: 1, pts: 1, one: 1, tan: 1, p1: 1, odz: 1, lev: 1 });
  p = ray(0, 0, 2, 40); d.g.ti = 0; d.hand('tu', p[0], p[1]);
  same(d.said(/′|∫|S₄/), 'f ′(1) = 1', 'парабола вже не функція — її площі, похідної й сум немає; дотична — до прямої');
  ok(d.look().said.some(function (w) { return /1 розв/.test(w); }), 'рівень рахує лише те, що лишилось функцією');
  ['bakePrimitives', 'bakeFrames'].forEach(function (k) { d.e.Board[k](JSON.parse(JSON.stringify(d.g))); });
  var P = d.e.Board.bakePrimitives(d.g); ok(P.length > 40 && P.every(function (q) { return (q.a || q.p).every(isFinite); }), 'і в старій копії уроку: ' + P.length);
});

/* 29.12.2026: «цей пучок прямих що ти зробив вище на дошці можна робити?» */
function pencil(rows, w, o) {
  var d = turnOf(rows || ['x|x|+2', '(a-1)x'], Object.assign({ turn: 0, ya: -4, yb: 8, xa: -7.5, xb: 7.5 }, w), o), T = d.e.Board;   // 53⅓ px на одиницю
  d.a = function (l) { return T.params(d.g).filter(function (p) { return p.l === (l || 'a'); })[0].v; };
  d.at = function (x, y) { return [500 + 160 / 3 * x, 740 - 160 / 3 * (y + 4)]; };
  d.line = function (c, k, b) { return d.look().along(c, function (x, y) { return y - k * x - (b || 0); }).filter(function (l) { return l.alpha === 1; }).length; };
  return d;
}
scenario('Літера у формулі: пряма стоїть за числом, а запис лишається з літерою', function () {
  var d = pencil(null, { cross: 1 });
  same([d.a(), d.line(RED2, 3)].join(), '4,1', 'числа ще не обрали — починаємо там, де розвʼязків найбільше: a = 4, y = 3x');
  ok(d.look().said.join('|').indexOf('y = (a − 1)x') >= 0 && d.look().said.indexOf('a = 4') >= 0, 'підпис: ' + d.look().said.join(' | '));
  same(d.rows(), 'x|x|+2 | (a-1)x', 'у рядку — літера');
  function shared() { return d.look().dots.filter(function (p) { return p.c === '#17163A'; }).map(function (p) { return p.s; }).join(' '); }
  same(shared(), '●(1; 3) ●(2; 6)', 'спільні точки — на ній');
  d.b.setParam(d.g, 'a', 5); same([d.a(), d.line(RED2, 3), d.line(RED2, 4)].join(), '5,0,1', 'a = 5: пряма y = 4x');
  d.b.setParam(d.g, 'a', 1 + 2 * Math.SQRT2); ok(/●\(1.41; 4\)/.test(shared()), 'дотик теж позначено: ' + shared());
  d.b.setParam(d.g, 'a', 1); same([d.line(RED2, 0), shared()].join(), '1,●(−1.41; 0)', 'a = 1: точка одна');
  d.b.setParam(d.g, 'a', 1 + 2 * Math.SQRT2);
  ok( /a = 1 \+ 2/.test(d.look().said.join('|')), 'дотик — точним числом: ' + d.look().said.join(' | '));
  d.b.setGraph(d.g, { cnt: 1 }); ok(/a = .*· 2 розв’язки/.test(d.look().said.join('|')), 'просили лічити — скільки їх, видно на площині: ' + d.look().said.join(' | '));
  for (var i = 0; i < 4 && d.a() !== 4; i++) { d.b.undo(); d.take(); } same([d.a(), i].join(), '4,2', 'два кроки назад — як було: повзунок — один крок');
});
scenario('Вікно — таке, щоб видно було всі спільні точки й дотик', function () {
  function sees(rows, pts) {
    var e = engine({ plot: true }), g = e.b.addGraph(rows);
    return pts.every(function (p) { return p[0] > g.xa && p[0] < g.xb && p[1] > g.ya && p[1] < g.yb; }) ? '' : [g.xa, g.xb, g.ya, g.yb].join(' ');
  }
  same(sees(['x|x|+2', '(a-1)x'], [[1, 3], [2, 6], [-3.56, -10.7], [Math.SQRT2, 4]]), '', 'a = 4: усі три, і дотик при a = 1 + 2√2');
  same(sees(['x^2+ax+7'], [[-1.6, 0], [-4.41, 0]].slice(0, 1)), '', 'одна функція — її нулі');
  same(sees(['x^3', 'ax'], [[0, 0]]), '', 'і далекі точки вікна не псують');
  var e0 = engine({ plot: true }), g0 = e0.b.addGraph(['x|x|+2', '(a-1)x']); same([g0.xa, g0.xb, ((g0.a[2] - g0.a[0]) / (g0.a[3] - g0.a[1])).toFixed(2)].join(), '-5,5,1.25', 'рамка й ширина — звичайні: інакше вийшла б вузька вежа');
  e0.b.setGraph(g0, { xa: -1, auto: 1, fns: e0.Board.graphFns(g0) }); same([g0.xa, g0.xb].join(), '-5,5', 'і «Підібрати» — так само');
  function win(rows) { var g = engine({ plot: true }).b.addGraph(rows); return [g.xa, g.xb, g.ya, g.yb].join(' '); }
  same(win(['x^4', '50ax']), win(['x^4', '50x']), 'точка на висоті в сотню одиниць вікна не розтягує');
});
scenario('Пучок: блідо — решта прямих, і точка, крізь яку йдуть усі', function () {
  var d = pencil(['x|x|', 'ax-x-2']), s = d.look();
  function faint(s) { return s.lines.filter(function (l) { return l.c === RED2 && l.alpha < 0.5; }).length; }
  ok(faint(s) >= 8, 'інші прямі пучка: ' + faint(s));
  ok(s.said.indexOf('(0; −2)') >= 0, 'центр підписано: ' + s.said.join(' | '));
  d.b.setGraph(d.g, { fam: 0 }); s = d.look(); same([faint(s), s.said.indexOf('(0; −2)')].join(), '0,-1', 'вимкнули — немає');
  d = pencil(['x^2', '2x+a']); s = d.look(); same([faint(s), s.said.filter(function (w) { return /;/.test(w); }).length].join(), '0,0', 'паралельні — не пучок, самі не зʼявляються');
  same([d.e.Board.hasPencil(d.g), d.e.Board.hasPencil(pencil().g)].join(), 'false,true', 'панель теж це знає');
  d = pencil(['x^2+1']); same(faint(d.look()), 0, 'без літери — нічого');
});
scenario('Пряму пучка ведуть рукою: a — таке, щоб вона йшла крізь мишу', function () {
  var d = pencil(null, { pv: { a: 5 } });
  d.lead(1, 4, 2, 6); same(d.a(), 4, 'узяли за саму пряму, привели в (2; 6) — a = 4');
  same(d.b.selection[0] === d.g, true, 'графік виділено'); same(d.g.a.join(), '100,100,900,740', 'а рамка на місці');
  d.lead(1, 3, 2, 5.7); ok(Math.abs(d.a() - (1 + 2 * Math.SQRT2)) < 1e-9, 'біля дотику — рівно дотик: ' + d.a());
  d.lead(1, 2.83, 2, 5.7, { shiftKey: true }); same(d.a(), 3.85, 'з Shift — не липне');
  d.lead(1, 2.85, 0.01, 7); same(d.a() === 3.85 || d.a() > 100, true, 'над центром — нічого страшного: ' + d.a());
  d.b.undo(); d.take(); same(d.a(), 3.85, 'одне перетягування — один крок назад');
  d.lead(-3, 0.5, -2, 0.5); same([d.a(), d.g.a[0] > 100].join(), '3.85,true', 'порожнє місце — рух площини');
  d = pencil(null, { pv: { a: 3 } }); d.take(); var h = handle(d.b, 'pv'); var hx = (h.x - 500) * 3 / 160, hy = (740 - h.y) * 3 / 160 - 4;
  ok(Math.abs(hy - 2 * hx) < 0.02 && hx > 3 && hy < 7.5, 'і маркер — на самій прямій, далеко від центра, та не при краї: ' + [hx, hy]);
  d.lead(hx, hy, 2, 2); same(d.a(), 2, 'за маркер — так само');
  d.lead(2, 2, 2, 5.96); same(d.a(), 4, 'біля цілого — рівно ціле');
  d = pencil(['x|x|+2', '(a-1)x'], { pv: { a: 5 } }); d.lead(1, 4, 1, 2.86); ok(Math.abs(d.a() - (1 + 2 * Math.SQRT2)) < 1e-9, 'і межа, і ціле поруч — те, що ближче: ' + d.a());
  d.lead(1, 2.83, 1, 2.98); same(d.a(), 4, 'ближче до цілого — ціле');
});
scenario('Дві літери: y = kx + b; криві, кола й системи — теж', function () {
  var d = pencil(['kx+b']); same([d.a('k'), d.a('b'), d.line(BLUE, 1, 1)].join(), '1,1,1', 'обидві мають число');
  d.b.setParam(d.g, 'b', -2); same([d.line(BLUE, 1, -2), d.e.Board.params(d.g).filter(function (p) { return p.led; })[0].l].join(), '1,b', 'повели b — вона й ведеться');
  d.b.setParam(d.g, 'k', 3); same(d.line(BLUE, 3, -2), 1, 'k — а b лишилась');
  d = pencil(['x^2+y^2 = a', 'y > x'], { pv: { a: 9 } }); ok(d.look().said.join('|').indexOf('x² + y² = a') >= 0, 'коло: ' + d.look().said.join(' | '));
  ok(d.look().along(BLUE, function (x, y) { return Math.hypot(x, y) - 3; }, 0.02).length >= 1, 'радіус 3');
  d = pencil(['√(x+a) = x']); same(d.e.Board.params(d.g).length, 0, 'рівняння з x і a — як було: a на осі');
  d = pencil(null, { pv: { a: 'сміття', __proto__: null } }); same(d.a(), 4, 'зіпсоване число — як не обране');
  d = pencil(['x^2', 'ax'], { pv: { a: 2 }, one: 1, dot: 1, pts: 1, p1: 1, pf: 1, zero: 1, asy: 1, der: 1, tan: 1, integ: 1, ia: 0, ib: 1, odz: 1, turn: 1 }); d.look();
  same(d.e.Board.turnables(d.g).map(function (t) { return t.i; }).join(), '0', 'на градуси крутиться лише рядок без літери');
  ['bakePrimitives', 'bakeFrames'].forEach(function (k) { d.e.Board[k](JSON.parse(JSON.stringify(d.g))); });
});
scenario('Літеру ведуть — учень бачить це одразу', function () {
  var sent = [], due = [], d = pencil(null, { pv: { a: 5 } }, { setTimeout: function (fn) { due.push(fn); return due.length; } });
  d.b.opts.onRoll = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  due.length = 0; d.lead(1, 4, 2, 6); due.splice(0).forEach(function (fn) { fn(); });
  same(JSON.stringify(sent[sent.length - 1].v), '{"a":4}', 'їде число');
  sent.length = 0; d.b.setParam(d.g, 'a', 2); due.splice(0).forEach(function (fn) { fn(); }); same(JSON.stringify(sent[0].v), '{"a":2}', 'і з повзунка');
  var s = pencil(null, { pv: { a: 5 } }); s.g.id = d.g.id;
  s.b.showRoll(sent[0]); same(s.a(), 2, 'в учня — так само');
  [null, 'x', [1], { a: 'три' }, { a: 1 / 0 }, { __proto__: 5 }, { abc: 1 }].forEach(function (v) { s.b.showRoll({ sl: 'sl1', id: d.g.id, v: v }); });
  same(JSON.stringify(s.g.pv), '{"a":2}', 'зіпсоване — повз');
});

scenario('Повертають — учень бачить це одразу', function () {
  var sent = [], due = [], d = turnOf(['x+3', 'x^2'], {}, { setTimeout: function (fn) { due.push(fn); return due.length; } }), p = ray(0, 3, 2, 60);
  d.b.opts.onRoll = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  due.length = 0; d.hand('tu', p[0], p[1]); due.splice(0).forEach(function (fn) { fn(); });
  same(JSON.stringify(sent[sent.length - 1].r), '[[0,"√3·x + 3",[0,0,3]]]', 'їде сам рядок');
  var s = turnOf(['x+3', 'x^2']); s.g.id = d.g.id;
  s.b.showRoll(sent[sent.length - 1]); same(s.rows(), '√3·x + 3 | x^2', 'в учня — так само');
  s.b.showRoll({ sl: 'sl1', id: d.g.id, r: [[1, 'x^2', [30, 0, 0]]] }); same(s.rows(), '√3·x + 3 | x^2 ↻30,0,0', 'і крива');
  [[['__proto__', 'x', [1, 2, 3]]], [[7, 'x', [1, 2, 3]]], [[0, 5, [1, 2, 3]]], [[0, 'x', [1, 2]]], [[0, 'x', ['a', 2, 3]]], 'сміття', [null]].forEach(function (r) { s.b.showRoll({ sl: 'sl1', id: d.g.id, r: r }); });
  same([s.rows(), [].ex].join(), '√3·x + 3 | x^2 ↻30,0,0,', 'зіпсоване — повз');
});

scenario('Повернути числом: на скільки завгодно градусів', function () {
  var d = turnOf(['x+3', 'x^2']), B = d.e.Board;
  d.b.turnGraph(d.g, 0, 12.5); same([d.rows(), d.said()].join(' · '), '0,222x + 3 | x^2 · 12,5°', '12,5°');
  d.b.turnGraph(d.g, 0, -45); same(d.rows(), '−x + 3 | x^2', '−45° — це 135°');
  d.b.turnGraph(d.g, 1, 200); same(d.rows(), '−x + 3 | x^2 ↻-160,0,0', 'криву — теж');
  same(JSON.stringify(B.turnables(d.g).map(function (t) { return [t.i, t.line, Math.round(t.deg), t.note]; })), '[[0,true,135,"k = tg 135° = −1"],[1,false,-160,""]]', 'панелі — що й на скільки повернуто');
  d.b.turnGraph(d.g, 0, 37); same(B.turnables(d.g)[0].note, 'k = tg 37° ≈ 0,754', 'нетабличний — наближено');
  d.b.turnGraph(d.g, 0, 90); same(B.turnables(d.g)[0].note, 'tg 90° не існує', 'прямовисна');
  // одиниці по осях різні — кут на око не той; увімкнули поворот — одиниці однакові
  var q = graphOf(['x+3'], { xa: -5, xb: 5, ya: -30, yb: 50 }), W = B.turnStart(q.g);
  q.b.setGraph(q.g, W); ok(Math.abs((q.g.xb - q.g.xa) / 800 - (q.g.yb - q.g.ya) / 640) < 1e-9 && q.g.turn === 1, 'однакові: ' + [q.g.xa, q.g.xb, q.g.ya, q.g.yb]);
  q.b.setGraph(q.g, B.turnStop(q.g)); same([q.g.xa, q.g.xb, q.g.ya, q.g.yb, q.g.turn, q.g.tw].join(), '-5,5,-30,50,0,', 'вимкнули — вікно, як було');
  q.b.setGraph(q.g, B.turnStart(q.g)); q.g.xa = -7; q.b.setGraph(q.g, B.turnStop(q.g)); same([q.g.xa, q.g.turn].join(), '-7,0', 'а масштаб, змінений тим часом руками, — лишається');
  q = graphOf(['x+3']); same(JSON.stringify(B.turnStart(q.g)), '{"turn":1}', 'і так однакові — вікно не чіпаємо');
});

scenario('Кольорів вистачає на десять графіків', function () {
  var cs = engine({ plot: true }).Board.GRAPH_COLORS;
  ok(cs.length >= 10 && cs.every(function (c, i) { return cs.indexOf(c) === i && /^#[0-9A-F]{6}$/.test(c); }), 'різних: ' + cs.length);
  same(cs.slice(0, 6).join(), '#1358F5,#E5484D,#17B26A,#F79009,#7A5AF8,#DB2777', 'перші шість — як були');
});

scenario('Кілька графіків — на одні осі', function () {
  var d = graphOf(['x^2', 'x+1'], { auto: 1 }), b = d.b, second = b.addGraph(['y > 2x', '1/x']), e = d.e;
  ok(second !== d.g, 'два окремі');
  var one = b.joinGraphs([d.g, second]);
  same([b.items().length, one === d.g, b.selection[0] === d.g].join(), '1,true,true', 'лишився перший, він і виділений');
  same(e.Board.graphFns(d.g).map(function (f) { return (f.op || '') + f.ex; }).join(' | '), 'x^2 | x+1 | >2x | 1/x', 'на ньому — всі функції');
  var cs = e.Board.graphFns(d.g).map(function (f) { return f.c; }); ok(cs.every(function (c, i) { return cs.indexOf(c) === i; }), 'і кольори різні: ' + cs);
  b.undo(); same(b.items().length, 2, 'один крок назад — знову два');
});

scenario('Формули над рамкою: система — стовпчиком із дужкою, довгі — новим рядком', function () {
  function rows(d) { var p = read(drawn(d.b)).filter(function (x) { return /[=<>≤≥]/.test(x.s); }); return p.map(function (x) { return Math.round(x.y); }).filter(function (y, i, all) { return all.indexOf(y) === i; }).length; }
  var one = graphOf(['x^2', 'x+2']), sys = graphOf(['y > x^2', 'y <= x+2']), many = graphOf(['x^2-3x+1', 'x^3-4x^2+5x-6', 'x^4-2x^3+x-1', '(x+1)^2-3x+7', '2x^2-5x+3']);
  same([rows(one), rows(sys)].join(), '1,2', 'дві функції — в один рядок, система — кожна умова на своєму');
  ok(rows(many) > 1, 'п’ять довгих формул — у кілька рядків: ' + rows(many));
  one.b.setSelection([one.g]); sys.b.setSelection([sys.g]);
  ok(sys.b.selectionFrame().y1 < one.b.selectionFrame().y1 - 10, 'панель кнопок стає вище, коли рядків більше');
});

scenario('Знак і рівняння — у самому графіку: зберігаються, їдуть учневі, лягають у стару копію', function () {
  var d = graphOf(['y >= x^2', 'x^2+y^2 = 9', 'x+1']), G = d.e.Board.graphFns;
  same(JSON.stringify(G(d.g)), JSON.stringify([{ ex: 'x^2', c: BLUE, op: '>=' }, { ex: 'x^2+y^2 = 9', c: RED2, rel: 1 }, { ex: 'x+1', c: '#17B26A' }]), 'знак, рівняння й функція');
  same(JSON.stringify(G(JSON.parse(JSON.stringify(d.g)))), JSON.stringify(G(d.g)), 'після збереження — те саме');
  d.b.setGraph(d.g, { fns: [{ ex: 'x^2', c: BLUE, op: '<' }] }); same(JSON.stringify(G(d.g)), JSON.stringify([{ ex: 'x^2', c: BLUE, op: '<' }]), 'знак можна дати й окремо');
  d.b.setGraph(d.g, { fns: [{ ex: 'x^2', c: BLUE }] }); same(JSON.stringify(G(d.g)), JSON.stringify([{ ex: 'x^2', c: BLUE }]), 'і прибрати');
  [['y > x^2'], EGE, ['x^2+y^2 <= 9', 'y > 0']].forEach(function (r) {
    var q = graphOf(r, { lev: -0.5, odz: 1 }), P = q.e.Board.bakePrimitives(q.g);
    ok(P.length > 40 && P.length < 2500 && P.every(function (p) { return (p.a || p.p).every(isFinite); }), r[0] + ' — і в старій копії уроку: ' + P.length + ' простих фігур');
  });
  // стара сторінка учня без planesys.js
  var old = graphOf(['y > x^2', 'x^2+y^2 = 9'], {}, { noSys: true });
  ok(old.look().along(BLUE, function (x, y) { return y - x * x; }).length === 1, 'без нового файлу видно хоча б межу');
});

/* 22.12 (скрин): «в мене функція це буква "а", а не "у"» — параметр у площині xOa. */
scenario('Функцію названо «a» — так і в підписі, і біля осі', function () {
  var e = engine({ plot: true }), b = e.b, g = b.addGraph(['a = x^2 - x - 1']);
  function texts() { return words(b).filter(function (x) { return !/^[−\d,]+$/.test(x); }); }
  same(JSON.stringify(e.Board.graphFns(g)), '[{"ex":"x^2 - x - 1","c":"#1358F5","n":"a"}]', 'назва — окремо від формули');
  same(texts().slice().sort().join(' | '), 'a | a = x² − x − 1 | x', 'підпис, осі x та a — і жодного «y»');
  same([g.xa, g.ya, words(b).filter(function (x) { return x === '−5'; }).length, words(b).filter(function (x) { return x === '−3'; }).length].join(), '-5,-3,0,1', 'числа на самому краю не вилазять за рамку: −5 немає, −3 — лише на осі x');
  b.setGraph(g, { fns: [{ ex: '1/x+2', c: '#000000', n: 'a' }], asy: 1 });
  ok(texts().indexOf('a = 2') >= 0 && texts().indexOf('y = 2') < 0, 'асимптота теж «a = 2»: ' + texts().join(' '));
  same(e.Board.asymptotes(g)[0].h.join(), 'a = 2', 'і в переліку панелі');
  b.setGraph(g, { asy: 0, der: 1, tan: 1, pts: 1, one: 1, p1: 1, fns: [{ ex: 'x^2', c: '#000000', n: 'a' }] });
  ok(texts().indexOf('a ′(x)') >= 0 && texts().indexOf('a ′(1) = 2') >= 0, 'похідна — a ′: ' + texts().join(' '));
  b.setGraph(g, { der: 0, tan: 0, pts: 0, fns: [{ ex: 'x^2', c: '#000000', n: 'f(x)' }, { ex: '2x', c: '#111111', n: 'g(x)' }] });
  same(texts().filter(function (x) { return !/;/.test(x); }).sort().join(' | '), 'f(x) = x² | g(x) = 2x | x | y', 'f(x) і g(x) — вісь y');
  b.setGraph(g, { fns: [{ ex: 'x^2', c: '#000000', n: 'a' }, { ex: '2x', c: '#111111' }] });
  ok(texts().indexOf('y') >= 0 && texts().indexOf('a') < 0, 'одна «a», друга «y» — вісь лишається y');
  b.setGraph(g, { fns: [{ ex: 'x^2', c: '#000000', n: 'a₁' }, { ex: '2x', c: '#111111', n: 'a₂' }] });
  ok(texts().indexOf('a') >= 0 && texts().indexOf('y') < 0, 'a₁ і a₂ — вісь a');
  b.setGraph(g, { fns: [], n: 'a' });
  same(texts().join(' '), 'x a', 'самі осі — теж з обраною буквою');

  // старе лишається, як було
  b.items().length = 0;
  b.items().push({ id: 'o', t: 'f', c: '#000', w: 3, ex: 'f(x) = x^2', a: [0, 0, 500, 500], pts: 0 });
  same(texts().join(' '), '', 'на старій площині букв біля осей не додалось');
  same(JSON.stringify(e.Board.graphFns(b.items()[0])), '[{"ex":"x^2","c":"#1358F5","n":"f(x)"}]', 'а назва зі старої формули читається');
});

scenario('Точку котять — учень бачить це одразу, а не коли її відпустили', function () {
  var sent = [], due = [], e = engine({ plot: true, setTimeout: function (fn) { due.push(fn); return due.length; } }), b = e.b, g = b.addGraph(['x^2', '4 - x']);
  function wait() { due.splice(0).forEach(function (fn) { fn(); }); }
  b.setGraph(g, { xa: -5, xb: 5, ya: -3, yb: 5, a: [100, 100, 900, 740], pts: 1, one: 1, p1: 1, same: 0, cross: 0, leg: 0 });
  b.opts.onRoll = function (m) { sent.push(JSON.parse(JSON.stringify(m))); };
  function to(x, y) { b._pointerMove(penEv(pid, 500 + 80 * x, 500 - 80 * y)); }
  pid++; wait();
  b._pointerDown(penEv(pid, 580, 420)); to(1.2, 1.44); to(1.3, 1.69); to(1.4, 1.96);
  same(sent.length, 0, 'не на кожен рух миші');
  wait(); same(JSON.stringify(sent), JSON.stringify([{ sl: 'sl1', id: g.id, x: 1.4, f: 0 }]), 'а раз на мить — де точка тепер');
  to(-0.9, 4.9); b._pointerUp(penEv(pid, 428, 108)); wait();
  same([sent.length, sent[1].x, sent[1].f].join(), '2,-0.9,1', 'останнє місце — завжди, і на якій кривій');
  b.opts.onRoll = null; pid++;
  b._pointerDown(penEv(pid, 428, 108)); to(-1, 5); b._pointerUp(penEv(pid, 420, 100));
  same(due.length, 0, 'дивитись нікому (сама сторінка учня) — нічого й не шлемо');

  var s = engine({ plot: true }), n = 0, copy = JSON.parse(JSON.stringify(g));
  copy.p1 = 1; copy.pf = 0;
  s.b.setSlide({ id: 'sl1', items: [copy], bg: 'blank' }); s.b.opts.onChange = function () { n++; };
  function at() { return words(s.b).filter(function (x) { return /;/.test(x); }).join(); }
  same(at(), '(1; 1)', 'в учня — де була');
  s.b.showRoll(sent[0]); same(at(), '(1,4; 1,96)', 'поїхала');
  s.b.showRoll(sent[1]); same(at(), '(−0,9; 4,9)', 'і на другу криву');
  [null, {}, { sl: 'інший', id: g.id, x: 2 }, { sl: 'sl1', id: 'нема', x: 2 }, { sl: 'sl1', id: g.id, x: 'два' }, { sl: 'sl1', id: g.id, x: 1 / 0 }].forEach(function (m) { s.b.showRoll(m); });
  same([at(), n].join(' '), '(−0,9; 4,9) 0', 'чуже й зіпсоване — повз; і це не правка учня');
  s.b.showRoll({ sl: 'sl1', id: g.id, x: 1, f: '__proto__' }); same(at(), '(1; 1)', 'дивний номер кривої — перша');
  var full = 0, render = s.b.render; s.b.render = function () { full++; render.call(s.b); };
  s.b.draft = { t: 'p', c: '#000', w: 2, d: [10, 10] }; s.b.showRoll(sent[0]);
  same(full, 0, 'учень саме пише — слайд під його пером не перемальовуємо');
  s.b.draft = null; same(at(), '(1,4; 1,96)', 'дописав — точка вже там');
});

/* 22.12 (скрини): «функція перетини нічого не змінює» — графік був один, перетинати не було чого, а кнопка світилась. */
scenario('Перетини з осями: нулі й точка на осі y', function () {
  var e = engine({ plot: true }), b = e.b, g = b.addGraph(['x^2 - x - 1']);
  function marks() { return words(b).filter(function (x) { return /;/.test(x); }).sort().join(' '); }
  function one(ex) { b.setGraph(g, { auto: 1, fns: [{ ex: ex, c: '#000000' }] }); return marks(); }
  same(marks(), '', 'новий графік — без підказок');
  b.setGraph(g, { zero: 1 });
  same(marks(), '(0; −1) (1,62; 0) (−0,62; 0)', 'обидва нулі й точка на осі y');
  same(one('x^2'), '(0; 0)', 'через початок координат — одна точка, а не дві');
  same(one('3x-1'), '(0; −1) (1/3; 0)', 'дріб — дробом');
  same(one('x^2-2'), '(0; −2) (−√2; 0) (√2; 0)', 'корінь — коренем');
  same(one('sin x'), '(0; 0) (2π; 0) (π; 0) (−2π; 0) (−π; 0)', 'синус — у π');
  same(one('ln x'), '(1; 0)', 'на осі y значення немає — лише нуль');
  same(one('1/x'), '', 'осей не торкається — нічого');
  b.setGraph(g, { auto: 0, xa: -5, xb: 5, ya: -10, yb: 10, fns: [{ ex: '-x^2+4x+5', c: '#000000' }] });
  same(marks(), '(0; 5) (5; 0) (−1; 0)', 'нуль рівно на краю рамки — теж нуль');
  b.setGraph(g, { xa: -0.95, xb: 4.95 });
  same(marks(), '(0; 5)', 'а трохи за краєм — уже ні');
  b.setGraph(g, { auto: 0, xa: 1, xb: 9, ya: -1, yb: 40, fns: [{ ex: 'x^2-4', c: '#000000' }] });
  same(marks(), '(2; 0)', 'осі y в кадрі немає — і точки на ній');
  b.setGraph(g, { auto: 1, fns: [{ ex: 'x^2', c: '#000000' }, { ex: 'x', c: '#111111' }] });
  same(marks(), '(0; 0) (1; 1)', 'дві криві й вісь сходяться в одній точці — підпис один');
});

scenario('Підписи точок не лягають на криву, один на одного й за рамку', function () {
  var e = engine({ plot: true }), b = e.b;
  function meet(p, q) { return p.x1 < q.x2 && p.x2 > q.x1 && p.y1 < q.y2 && p.y2 > q.y1; }
  ['x^2 - x - 1', 'x^2-4', '4-x^2', 'x^3-3x', '2x+1', '2-x', 'sin x', 'cos x', 'sqrt(x+4)-1', '|x|-2', '2^x-1', '(x-1)^2'].forEach(function (ex) {
    b.items().length = 0;
    var g = b.addGraph([ex]);
    b.setGraph(g, { zero: 1 });
    var kx = (g.a[2] - g.a[0]) / (g.xb - g.xa), ky = (g.a[3] - g.a[1]) / (g.yb - g.ya), f = e.Plot.compile(ex).f;
    // рядок підпису: 8 px на знак (полотно перевірок), заввишки 16
    var L = drawn(b).filter(function (x) { return x.op === 'fillText' && /;/.test(x.a[0]); }).map(function (x) { return { s: x.a[0], x1: x.a[1], x2: x.a[1] + 8 * x.a[0].length, y1: x.a[2] - 8, y2: x.a[2] + 8 }; });
    var bad = L.filter(function (l, i) {
      var on = false;
      for (var px = l.x1; px <= l.x2; px += 2) { var y = g.a[3] - (f(g.xa + (px - g.a[0]) / kx) - g.ya) * ky; if (y > l.y1 && y < l.y2) on = true; }
      return on || l.x1 < g.a[0] || l.x2 > g.a[2] || l.y1 < g.a[1] || l.y2 > g.a[3] || L.some(function (q, j) { return j > i && meet(l, q); });
    });
    ok(L.length > 0 && !bad.length, ex + ': ' + L.map(function (l) { return l.s; }).join(' ') + (bad.length ? '   погано стоїть ' + bad.map(function (l) { return l.s; }).join(' ') : ''));
  });
  // кілька кривих, а рамка мала (учень дивиться здаля): напис на пів рамки, та жоден не лежить на іншому
  [['-x^2+4x+5', 'x+2'], ['x^2-x-1', 'x/2+1'], ['x^2-4', 'x', '2-x']].forEach(function (exs) {
    var hid = [], n = 0;
    [220, 240, 260, 280].forEach(function (w) {
      b.items().length = 0;
      var g = b.addGraph(exs); b.setGraph(g, { zero: 1, cross: 1, a: [300, 100, 300 + w, 100 + Math.round(w * (g.yb - g.ya) / (g.xb - g.xa))] });
      var all = drawn(b).filter(function (x) { return x.op === 'fillText' && /;/.test(x.a[0]); }).map(function (x) { return { s: x.a[0], x1: x.a[1], x2: x.a[1] + 8 * x.a[0].length, y1: x.a[2] - 8, y2: x.a[2] + 8 }; });
      n = all.length;
      all.forEach(function (p, i) { if (all.some(function (q, j) { return j > i && meet(p, q); })) hid.push(w + ' px: ' + p.s); });
    });
    ok(n >= 6 && !hid.length, exs.join(', ') + ' — ' + n + ' підписів у малій рамці' + (hid.length ? '   закрито ' + hid.join(', ') : ''));
  });
  ['x^2 - x - 1', '2x+1', '2-x'].forEach(function (ex) {
    b.items().length = 0;
    var p = b.addGraph([ex]); b.setGraph(p, { zero: 1 });
    var axis = p.a[3] - (0 - p.ya) * (p.a[3] - p.a[1]) / (p.yb - p.ya);
    ok(drawn(b).filter(function (x) { return x.op === 'fillText' && /; 0\)/.test(x.a[0]); }).every(function (x) { return x.a[2] < axis; }), ex + ': нулі підписано над віссю: під нею — числа');
  });
});

scenario('Панель виділеного — над підписом формули, а не поверх нього', function () {
  var e = engine({ plot: true }), b = e.b, g = b.addGraph(['x^2']);
  function title() { return drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === 'y = x²'; })[0].a[2]; }
  b.scale = 1; b.cam = { x: 0, y: 0 };
  ok(b.selectionFrame().y1 <= title() - 14, 'місце для напису враховано');
  b.setGraph(g, { leg: 0 });
  ok(b.selectionFrame().y1 > g.a[1] - 14, 'формули сховали — панель ближче до рамки');
});

scenario('Інтеграл прямокутниками, похідна, нулі', function () {
  var e = engine({ plot: true }), b = e.b, g = b.addGraph(['x^2']);
  function texts() { paint = []; b.render(); frameNow(b); var t = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }); paint = null; return t.join(' # '); }
  b.setGraph(g, { rn: 4, rk: 'l', ia: 0, ib: 2 });
  ok(texts().indexOf('S₄ ≈ 1,75') >= 0, 'чотири ліві прямокутники: S₄ ≈ 1,75 (' + texts() + ')');
  b.setGraph(g, { rk: 'r', rn: 10 }); ok(texts().indexOf('S₁₀ ≈ 3,08') >= 0, 'десять правих: 3,08');
  b.setGraph(g, { rn: 0, integ: 1, ib: 1 }); ok(texts().indexOf('∫ від 0 до 1 = 0,333') >= 0, 'саме число інтеграла — з комою (' + texts() + ')');
  b.setGraph(g, { integ: 0, der: 1 }); ok(texts().indexOf('y = f ′(x)') >= 0, 'похідну підписано');
  b.setGraph(g, { der: 0, zero: 1, fns: [{ ex: 'x^2-4', c: '#000000' }] });
  ok(!/x = 0/.test((b.setGraph(g, { fns: [{ ex: '1/x', c: '#000000' }] }), texts())), 'розрив 1/x — не нуль');
  b.setGraph(g, { fns: [{ ex: 'x^2-4', c: '#000000' }] });
  ok(/\(−2; 0\)/.test(texts()) && /\(2; 0\)/.test(texts()), 'нулі функції');
});

/* 22.12 (скрин): «графік зповз вниз чомусь, коли збільшив, а потім зменшив». Вікно
   округлювалось до сотих: на дванадцятому «ближче» від [−7; 7] лишалось [0; 0,01], і
   «далі» розгортало його в [0; 40,96] — вісь опинялась унизу. */
scenario('Осі: скільки ближче, стільки далі — графік на тому самому місці', function () {
  var b = engine({ plot: true }).b;
  ['sin x', 'x^2', '100x', '(x^2+1)/(x-1)'].forEach(function (ex) {
    b.items().length = 0;
    var g = b.addGraph([ex]), was = [g.xa, g.xb, g.ya, g.yb].join(), n;
    for (n = 0; n < 5; n++) b.zoomGraph(g, 0.5);
    ok(g.xb - g.xa > 0 && g.xa < 0 && g.xb > 0, ex + ': пʼять разів ближче — осі в кадрі');
    for (n = 0; n < 5; n++) b.zoomGraph(g, 2);
    same([g.xa, g.xb, g.ya, g.yb].join(), was, ex + ': пʼять ближче й пʼять далі — те саме вікно');
  });
  var s = b.addGraph(['sin x']), i;
  for (i = 0; i < 60; i++) b.zoomGraph(s, 0.5);
  ok(s.xa === -s.xb && s.xb - s.xa > 0.005 && s.yb - s.ya > 0.005, 'шістдесят разів ближче — вікно не згортається (x до ' + s.xb + ')');
  for (i = 0; i < 120; i++) b.zoomGraph(s, 2);
  ok(s.xa === -s.xb && s.xb < 1e6, 'сто двадцять далі — вісь так само посередині (x до ' + s.xb + ')');
  b.setGraph(s, { xa: 100, xb: 200, ya: -4, yb: 4 }); b.zoomGraph(s, 2);
  same([s.xa, s.xb].join(), '50,250', 'нуля в кадрі немає — від середини');
});

/* 22.12 (той самий скрин): «дуже погано видно числа на вісях, треба вглядуватися та
   приближати»: дошку віддалено, рамка велика, а числа — чотири пікселі, ще й червоні. */
scenario('Числа на осях читаються за будь-якого наближення дошки', function () {
  function axis(o) {
    var e = engine({ plot: true }), b = e.b;
    b.color = '#E24A4A';
    b.scale = o.scale;
    var g = b.addGraph(['sin x']);
    if (o.a) g.a = o.a;
    b.slide.bg = 'blank';
    b.clearSelection();
    b.setGraph(g, Object.assign({ leg: 0, cross: 0 }, o.win));
    paint = []; b.render(); frameNow(b);
    var t = paint.filter(function (x) { return x.op === 'fillText'; }); paint = null;
    return { g: g, t: t.map(function (x) { return { s: x.a[0], x: x.a[1], y: x.a[2], px: parseFloat(/([\d.]+)px/.exec(x.font)[1]) * o.scale }; }) };
  }
  [0.2, 0.35, 1, 2.5].forEach(function (scale) {
    var r = axis({ scale: scale }), min = Math.min.apply(null, r.t.map(function (x) { return x.px; }));
    ok(r.t.length >= 4 && min >= 13.9, 'дошка ' + Math.round(scale * 100) + ' % — числа щонайменше 14 px (є ' + Math.round(min) + ', написів ' + r.t.length + ')');
    same(tight(r, scale), 0, 'і не налазять одне на одне');
  });
  // скільки підписів осі x налазять: до сусіда ближче, ніж завширшки сам напис
  function tight(r, scale) {
    var row = r.t.filter(function (x) { return x.y === r.t[0].y; }).sort(function (p, q) { return p.x - q.x; }), close = 0;
    for (var i = 1; i < row.length; i++) if ((row[i].x - row[i - 1].x) * scale < row[i].s.length * row[i].px * 0.6) close++;
    return close;
  }
  var half = axis({ scale: 0.5, a: [0, 0, 500, 400] });
  ok(half.t.every(function (x) { return x.px >= 13.9; }), 'невелика рамка на віддаленій удвічі дошці — теж 14 px');
  var tightly = axis({ scale: 0.35, a: [0, 0, 500, 400], win: { xa: -100, xb: 100, ya: -100, yb: 100 } });
  ok(tight(tightly, 0.35) === 0 && tightly.t.length >= 6, 'тісно — підписано через одне, але не злипається (' + tightly.t.map(function (x) { return x.s; }).join(' ') + ')');
  var big = axis({ scale: 0.35, a: [0, 0, 2000, 1600] });
  ok(big.t.every(function (x) { return x.px >= 13.9; }), 'рамку розтягнули, дошку віддалили — так само');
  var tiny = axis({ scale: 0.04, a: [0, 0, 500, 400] });
  ok(tiny.t.every(function (x) { return x.px <= 500 * 0.04 / 10; }), 'на мініатюрі слайда числа не більші за саму рамку (' + Math.round(tiny.t[0].px * 10) / 10 + ' px у рамці ' + 500 * 0.04 + ' px)');
  // числова пряма — ті самі числа, та сама біда
  var nl = engine().b; nl.slide.bg = 'blank'; nl.scale = 0.35;
  nl.items().push({ id: 'n1', t: 'n', c: '#000', w: 3, from: -5, to: 5, step: 1, fmt: 'dec', a: [0, 100, 1200, 100] });
  paint = []; nl.render(); frameNow(nl);
  var np = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return parseFloat(/([\d.]+)px/.exec(x.font)[1]) * 0.35; }); paint = null;
  ok(np.length >= 5 && Math.min.apply(null, np) >= 13.9, 'і на числовій прямій (є ' + Math.round(Math.min.apply(null, np)) + ' px, чисел ' + np.length + ')');
  same(axis({ scale: 1 }).g.c, '#0D2149', 'перо червоне, а осі — темні: на них дивляться, а не ними пишуть');
  ok(axis({ scale: 1 }).t.some(function (x) { return x.s === '−2'; }), 'мінус — справжній, помітний');
});

/* Стара копія уроку (коли жива дошка не відкрилась) малюється з простих ліній і
   написів. Усе, що вміє графік, має проходити й туди. */
scenario('Графік з усіма можливостями лягає і в стару копію уроку', function () {
  var e = engine({ plot: true }), g = e.b.addGraph(['x^2-3', '1/x']);
  e.b.setGraph(g, { asy: 1, zero: 1, der: 1, integ: 1, rn: 5, tan: 1, pts: 1, one: 1 });
  var out = e.Board.bakePrimitives(g);
  ok(out.length > 50, 'не порожньо: ' + out.length + ' простих фігур');
  ok(out.some(function (p) { return p.t === 'x' && /^\(/.test(p.v); }), 'з підписами точок перетину');
});

/* 22.12: «символ дробу усюди має бути горизонтальним! усюди!!!!» */
scenario('Дріб на дошці — з горизонтальною рискою, хоч де він стоїть', function () {
  function px(L) { return parseFloat(/([\d.]+)px/.exec(L.font)[1]); }
  function slashes(p) { return p.filter(function (x) { return x.op === 'fillText' && /[\/⁄½]/.test(x.a[0]); }).map(function (x) { return x.a[0]; }).join(' # '); }
  function fracs(p) { return read(p).filter(function (x) { return x.bars; }).map(function (x) { return x.s; }).join(' # '); }
  function put(it, o) { var e = engine(Object.assign({ plot: true }, o)); e.b.items().push(it); return { e: e, b: e.b, p: drawn(e.b), it: it }; }
  function axis(fmt, from, to, step, w) { return put(Object.assign({ id: 'n', t: 'n', c: '#000', w: 3, from: from, to: to, step: step, fmt: fmt, a: [50, 300, 950, 300] }, w)); }

  var L, r = axis('frac', 0, 1, 1 / 3);
  same(slashes(r.p) + '|' + fracs(r.p), '|1/3 # 2/3', 'вісь із дробами');
  r = axis('pi', -Math.PI, Math.PI, Math.PI / 2); same(slashes(r.p) + '|' + fracs(r.p), '|−π/2 # π/2', 'вісь із π');
  r = axis('root', 0, Math.SQRT2, Math.SQRT2 / 2); same(slashes(r.p) + '|' + words(r.b).join(' '), '|0 √2/2 √2', 'вісь із коренями; нуль — просто нуль');
  r = axis('both', -1, 1, 0.5); same(slashes(r.p) + '|' + fracs(r.p), '|−1/2 # 1/2', 'і з десятковим під дробом');
  function at(p, s) { return p.filter(function (x) { return x.op === 'fillText' && x.a[0] === s; })[0].a[2]; }
  ok(at(r.p, '0.5') > at(r.p, '2'), 'десятковий — нижче знаменника');
  r = axis('both-dec', -1, 1, 0.5); ok(at(r.p, '0.5') < at(r.p, '1'), 'а головний десятковий — вище чисельника');
  same(words(r.b).filter(function (s) { return /\D1$|5$/.test(s); }).join(' '), '−1 −0.5 0.5', 'мінус у всіх чисел однаковий — справжній, а не дефіс');
  var ANS = { ans: 'x ∈ (−∞; −1/2] ∪ [3; +∞)', spans: [{ a: -1, b: -0.5 }, { a: 3, b: 4 }] };
  r = axis('dec', -1, 4, 1, ANS); same(slashes(r.p) + '|' + fracs(r.p), '|x ∈ (−∞; −1/2] ∪ [3; +∞)', 'відповідь нерівності, з дужками на всю висоту дробу');
  r = axis('both', -1, 4, 0.5, { ans: 'x ≥ 3', spans: ANS.spans }); ok(at(r.p, 'x ≥ 3') > at(r.p, '0.5') + 12, 'стоїть під підписами поділок, а не поверх них');
  r = axis('frac', 1000, 1010, 1 / 3); L = read(r.p); ok(L.length > 3 && L.every(function (x, i) { return !i || x.x1 > L[i - 1].x2; }), 'довгі підписи не злипаються: ' + L.length);

  // напис, набраний на дошці
  r = put({ id: 'x', t: 'x', c: '#000', s: 20, p: [100, 200], v: 'Обчисліть 1/2 + 3/4\nза 60 км/год\n(a + b)/2 = c' });
  same(slashes(r.p) + '|' + fracs(r.p), 'за 60 км/год|Обчисліть 1/2 + 3/4 # a + b/2 = c', 'напис: дроби з рискою, одиниці — як були');
  var base = function (s) { return r.p.filter(function (x) { return x.op === 'fillText' && x.a[0].indexOf(s) === 0; })[0].a[2]; };
  same(base('Обчисліть'), 200, 'перший рядок — там, де його поставили');
  ok(base('за 60') - 200 > 25 && base(' = c') - base('за 60') > 25, 'рядок під дробом відступив: ' + [200, base('за 60'), base(' = c')].map(Math.round));
  var box = r.e.Board.itemBounds(r.it), ys = r.p.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[2]; });
  ok(box.y1 <= 200 - 20 * 1.13 && box.y1 > 150 && box.x2 > 270 && box.y2 >= Math.max.apply(null, ys) && box.y2 < Math.max.apply(null, ys) + 20, 'рамка — довкола всього намальованого');
  var was = r.it.v; r.it.v = 'x = 7/8'; same(fracs(drawn(r.b)), 'x = 7/8', 'напис змінили — малюється новий'); r.it.v = was;
  tap(r.b, 105, Math.round(box.y2 - 4)); same(r.b.selection.length, 1, 'за знаменник останнього рядка напис береться');
  drag(r.b, handle(r.b, 'se').x, handle(r.b, 'se').y, 100, 60);
  var after = r.e.Board.itemBounds(r.it);
  ok(r.it.s > 20 && Math.abs(after.x1 - box.x1) < 1.5 && Math.abs(after.y1 - box.y1) < 1.5, 'тягнемо за кут — більшає, а протилежний кут на місці (' + [r.it.s, box.y1, after.y1].map(Math.round) + ')');
  same(r.e.Board.itemBounds({ t: 'x', s: 20, p: [100, 200], v: 'перший рядок\nдва' }).x2, 100 + 12 * 11, 'ширина — за найдовшим рядком');
  var one = put({ id: 'x', t: 'x', c: '#000', s: 20, p: [100, 200], v: 'умова\nдругий' });
  same(JSON.stringify(one.p.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a; })), '[["умова",100,200],["другий",100,225]]', 'без дробів — усе, як було');
  same(JSON.stringify(one.e.Board.itemBounds(one.it)), '{"x1":100,"y1":180,"x2":166,"y2":231}', 'і рамка теж');

  // стара копія уроку малює лише прості рядки й лінії
  var old = r.e.Board.bakePrimitives({ id: 'x', t: 'x', c: '#0A0', s: 20, p: [100, 200], v: 'x = 1/2' });
  same(old.map(function (x) { return x.t + (x.v || ''); }).join(), 'xx = ,x1,l,x2', 'і туди дріб їде з рискою');

  // підписи фігури
  var e = engine({ plot: true }), b = e.b, t = right(); b.items().push(t);
  b.setPart(t, 'side', 1, 'a/2'); b.setPart(t, 'angle', 2, 'α/2');
  var p = drawn(b); same(slashes(p) + '|' + fracs(p), '|a/2 # α/2', 'сторона й кут');
  var side = read(p)[0]; ok(side.bars[0][0][1] > 200 + 14, 'підпис нижньої сторони — під нею, і чисельник її не торкається');

  // графік
  function graph(w, exs) { var e = engine({ plot: true }), g = e.b.addGraph(exs); e.b.setGraph(g, w); return { b: e.b, g: g, p: drawn(e.b), e: e }; }
  r = graph({}, ['x^2/2', '1/2x+1']); same(slashes(r.p) + '|' + fracs(r.p), '|y = x²/2 # y = 1/2x + 1', 'формули над рамкою');
  L = read(r.p).filter(function (x) { return x.bars; });
  ok(L.every(function (x) { return x.low < r.g.a[1] - 0.3 * px(x); }) && L[1].x1 > L[0].x2 + 8, 'над нею й знаменники, а формули — поруч, не внакладку');
  function onLine(p) { return p.filter(function (x) { return x.op === 'fillText' && x.a[0] === 'x' && x.a[2] === at(p, 'y = '); }).length; }
  same([onLine(graph({}, ['x/2x']).p), onLine(graph({}, ['x/(2x)']).p)].join(), '1,0', 'x/2x — це (x/2)·x: так його й рахує графік');
  r.b.setSelection([r.g]); var top = Math.min.apply(null, r.p.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[2]; }));
  ok(r.b.selectionFrame().y1 <= r.b.toScreen(0, top).y - 10, 'панель виділеного — вище за чисельник');
  same(read(graph({}, ['sin(2pi*x)']).p).filter(function (x) { return /^y =/.test(x.s); })[0].s, 'y = sin 2πx', 'pi — буквою');
  r = graph({}, ['log_|x-1|(x^2+3)', '2^(x+1)']);
  same(read(r.p).filter(function (x) { return /[_^{}]/.test(x.s); }).length, 0, 'основа логарифма й показник — на своїх місцях, а не «_», «^» і дужки');
  same(read(graph({}, ['2^(x/3)', 'x']).p).filter(function (x) { return x.bars; }).map(function (x) { return x.s; }).join(), 'y = 2x/3', 'показник із дробом — угорі, з рискою');
  r = graph({ zero: 1, leg: 0 }, ['3x-1']); same(slashes(r.p) + '|' + fracs(r.p), '|(1/3; 0)', 'координати точки');
  L = read(r.p).filter(function (x) { return x.bars; })[0]; var zeroY = r.g.a[3] + r.g.ya * (r.g.a[3] - r.g.a[1]) / (r.g.yb - r.g.ya);
  ok(L.low < zeroY - 0.2 * px(L) || L.y - (L.low - L.y) > zeroY, 'знаменник не лежить на осі: ' + [L.low, zeroY].map(Math.round));
  same(r.e.Board.bakePrimitives(r.g).filter(function (x) { return x.t === 'l' && x.c === '#fff'; }).length, 0, 'у старій копії — без білих ліній замість обводки');
  r = graph({ pts: 1, sec: 1, quot: 1, tan: 1, p1: 0, p2: 1, leg: 0 }, ['x^2']); same(slashes(r.p) + '|' + fracs(r.p), '|f(x₂) − f(x₁)/h = 1.00', 'різницеве відношення');
  ok(r.p.filter(function (x) { return x.op === 'fillText' && /^f ′/.test(x.a[0]); })[0].a[2] > r.p.filter(function (x) { return x.op === 'fillText' && x.a[0] === 'h'; })[0].a[2] + 2, 'похідна — під ним, а не поверх');
  r = graph({ asy: 1, leg: 0, nums: 0 }, ['x/(3x-1)', '1/(3x-2)']); same(slashes(r.p), '', 'асимптоти');
  L = read(r.p).filter(function (x) { return /^x = ./.test(x.s); });
  same(L.map(function (x) { return x.s; }).join(), 'x = 1/3,x = 2/3', 'двох функцій');
  ok(Math.abs(L[0].y - L[1].y) > 1.7 * px(L[0]), 'підписи одна під одною, не внакладку: ' + L.map(function (x) { return Math.round(x.y); }));

  [['-1/(3x-14)', 'x = 14/3'], ['x/3+1/(x-1)', 'y = 1/3 x'], ['1/(x-4)', 'x = 4'], ['x+1/(x-3)', 'y = x'], ['-x+1/(x+3)', 'y = −x']].forEach(function (k) {
    r = graph({ asy: 1, leg: 0, nums: 0 }, [k[0]]); L = read(r.p).filter(function (x) { return x.s === k[1]; })[0];
    ok(L && L.x1 >= r.g.a[0] && L.x2 <= r.g.a[2], k[1] + ' — уся в рамці: ' + (L ? [r.g.a[0], L.x1, L.x2, r.g.a[2]].map(Math.round) : words(r.b)));
  });

  // учень зі старою сторінкою, яка ще не вантажить frac.js: напис у рядок, але дошка жива
  r = put({ id: 'x', t: 'x', c: '#000', s: 20, p: [100, 200], v: 'x = 1/2' }, { noFrac: 1 });
  same(r.p.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }).join(), 'x = 1/2', 'без frac.js — рядок, а не поламаний слайд');
  same(JSON.stringify(r.e.Board.itemBounds(r.it)), '{"x1":100,"y1":180,"x2":177,"y2":206}', 'і рамка рахується');
  t = right(); r.b.items().push(t); r.b.setPart(t, 'side', 1, 'a/2');
  p = drawn(r.b).filter(function (x) { return x.a[0] === 'a/2'; }); same(p.map(function (x) { return x.op; }).join(), 'strokeText,fillText', 'підпис фігури — з обводкою, як був');
});

scenario('Асимптоти на графіку: усі три види, з точними підписами', function () {
  var e = engine({ plot: true }), b = e.b;
  function look(ex, w) {
    b.items().length = 0;
    var g = b.addGraph([ex]);
    b.slide.bg = 'blank';
    b.setGraph(g, Object.assign({ asy: 1, grid: 0, nums: 0, leg: 0 }, w));
    paint = []; b.render(); frameNow(b);
    var p = paint; paint = null;
    // самі літери осей (x, y) тут не рахуємо
    return { g: g, p: p, t: read(p).filter(function (x) { return x.s.length > 1; }).map(function (x) { return x.s; }).join(' # ') };
  }
  var r = look('(x^2+1)/(x-1)');
  ok(/x = 1( |$)/.test(r.t) && r.t.indexOf('y = x + 1') >= 0, 'вертикальна x = 1 і похила y = x + 1 (' + r.t + ')');
  var g = r.g, sx = g.a[0] + (1 - g.xa) / (g.xb - g.xa) * (g.a[2] - g.a[0]);
  var at = r.p.map(function (x, i) { return x.op === 'moveTo' && Math.abs(x.a[0] - sx) < 0.6 && r.p[i + 1].op === 'lineTo' && Math.abs(r.p[i + 1].a[0] - sx) < 0.6 ? Math.round(Math.abs(r.p[i + 1].a[1] - x.a[1])) : 0; });
  same(Math.max.apply(null, at), Math.round(g.a[3] - g.a[1]), 'вертикальна — на всю висоту рамки, рівно на своєму місці');
  ok(r.p.every(function (s) { return !/To$/.test(s.op) || (s.a[0] >= g.a[0] - 0.6 && s.a[0] <= g.a[2] + 0.6 && s.a[1] >= g.a[1] - 0.6 && s.a[1] <= g.a[3] + 0.6); }), 'ніщо не вилазить за рамку');
  same(look('x/(3x-1)').t, 'x = 1/3 # y = 1/3', 'дріб, а не 0,33');
  same(look('1/(x^2-2)').t, 'x = −√2 # x = √2 # y = 0', 'корінь');
  same(look('arctg x').t, 'y = −π/2 # y = π/2', 'π/2 — і зліва, і справа своя');
  ok(/x = −3π\/2 # x = −π\/2 # x = π\/2 # x = 3π\/2/.test(look('tg x').t), 'тангенс (' + look('tg x').t + ')');
  same(look('e^x-2').t, 'y = −2', 'горизонтальна — навіть якщо лише з одного боку');
  ok(/x ≈ 0,57/.test(look('1/(x-0.5671)').t), 'неточне — зі знаком «≈»');
  same(look('-x/2+1/x').t, 'x = 0 # y = −0,5x', 'від’ємний нахил');
  same([look('0,777x+1/x').t, look('1/x+0,777').t].join(' | '), 'x = 0 # y ≈ 0,78x | x = 0 # y ≈ 0,78', 'неточний нахил чи висота — теж «≈»');
  same(look('x/3+1/x').t, 'x = 0 # y = 1/3 x', 'дробовий нахил — без дужок: межі дробу показує риска');
  same(look('x arctg x').t, 'y = −π/2 x − 1 # y = π/2 x − 1', 'і з мінусом перед ним');
  same(look('x^2').t, '', 'у параболи асимптот немає');
  same(look('x^', { zero: 1, cross: 1, der: 1, pts: 1, one: 1, dot: 1 }).t, '', 'зіпсована формула зі старої дошки — порожня площина, а не поламаний слайд');
  same(look('1/(x-1)', { asy: 0 }).t, '', 'не ввімкнули — не показуємо');
  /* Підпис — з того боку лінії, де немає самої кривої: інакше вона його перекреслює.
     Повертає, де напис щодо своєї лінії: для вертикальної — ліворуч чи праворуч і
     вгорі чи внизу, для решти — над чи під. */
  function where(ex, label, w) {
    var r = look(ex, w), g = r.g, L = read(r.p).filter(function (x) { return x.s === label; })[0], t = [L.s, L.x, L.y];
    var kx = (g.a[2] - g.a[0]) / (g.xb - g.xa), ky = (g.a[3] - g.a[1]) / (g.yb - g.ya);
    var x = g.xa + (t[1] - g.a[0]) / kx, y = g.ya + (g.a[3] - t[2]) / ky, A = e.Board.asymptotes(g)[0];
    if (A.v.indexOf(label) >= 0) return (x < Number(label.slice(4).replace(',', '.')) ? 'ліворуч' : 'праворуч') + (y > (g.ya + g.yb) / 2 ? ' угорі' : ' внизу');
    var m = /^y = (.*)x( [+−] .*)?$/.exec(label), k = m ? (m[1] === '' ? 1 : m[1] === '−' ? -1 : Number(m[1].replace('−', '-'))) : 0;
    var b0 = m ? Number((m[2] || '0').replace(/\s/g, '').replace('−', '-')) : label === 'y = π/2' ? Math.PI / 2 : label === 'y = −π/2' ? -Math.PI / 2 : Number(label.slice(4));
    return y > k * x + b0 ? 'над' : 'під';
  }
  same(where('(x^2+1)/(x-1)', 'x = 1'), 'ліворуч угорі', 'праворуч угорі злітає крива — підпис ліворуч');
  same(where('1/(1-x)', 'x = 1'), 'праворуч угорі', 'а тут навпаки');
  same(where('1/(x-1)^2', 'x = 1'), 'праворуч внизу', 'крива вгорі з обох боків — підпис унизу');
  same(where('(x^2+1)/(x-1)', 'y = x + 1'), 'під', 'крива над похилою — підпис під нею');
  same(where('x-1/x', 'y = x'), 'над', 'під похилою — над нею');
  same(where('-x-1/x', 'y = −x'), 'над', 'і для спадної');
  same([where('arctg x', 'y = π/2'), where('arctg x', 'y = −π/2')].join(), 'над,під', 'горизонтальні — так само');
  var lab = look('5x+1/x', { xa: -5, xb: 5, ya: -4, yb: 4 }), lx = lab.p.filter(function (x) { return x.op === 'fillText' && x.a[0] === 'y = 5x'; })[0];
  ok(lx && lx.a[1] > lab.g.a[0] && lx.a[1] < lab.g.a[2], 'підпис не вилазить за рамку');
  same(JSON.stringify(e.Board.asymptotes({ t: 'f', ex: '(x^2+1)/(x-1)', gc: '#111111', xa: -5, xb: 5, ya: -5, yb: 5 })),
    JSON.stringify([{ ex: '(x^2+1)/(x-1)', c: '#111111', v: ['x = 1'], h: [], o: ['y = x + 1'] }]), 'перелік для панелі — за видами');
  same(e.Board.asymptotes({ t: 'f', ex: '1/x + 20', xa: -5, xb: 5, ya: -5, yb: 5 })[0].h.join(), 'y = 20', 'і та, що поза вікном, у переліку є');
});

/* 22.12: «змінити назву точки». */
/* 22.12: «довго налаштовувати параметри фігури, або зробити її саме такою, як треба».
   R — те, що дає Figures.parse з рядка умови (tools/figures-test.js). */
function cond(o) {
  return Object.assign({ sh: 'tri-sca', names: ['A', 'B', 'C'], pts: [[0, 0], [0, -4], [3, 0]], sl: { 0: '4', 2: '3' }, ang: { 0: '90' }, tk: {}, numbers: true,
    cons: [{ k: 'height', i: 0, nm: 'H' }] }, o || {});
}
function sideLen(e, it, i) { var p = e.Board.shapePoints(it), q = p[(i + 1) % p.length]; return Math.hypot(p[i][0] - q[0], p[i][1] - q[1]); }

scenario('Фігура за умовою: ставиться готовою — з назвами, підписами й висотою', function () {
  var e = engine(), b = e.b;
  b.color = '#123456';
  var it = b.putFigure(cond(), { right: 300 });
  same([b.items().length, it.t, b.items()[1].k, b.items()[1].pid === it.id].join(), '2,g,height,true', 'фігура й висота');
  ok(Math.abs(sideLen(e, it, 0) / sideLen(e, it, 2) - 4 / 3) < 0.01, 'сторони — у відношенні 4 : 3');
  var box = e.Board.itemBounds(it);
  ok(box.x1 > 0 && box.x2 < 700 && box.y1 > 0 && box.y2 < 700, 'на видноті, не під панеллю праворуч: ' + Object.values(box).map(Math.round));
  ok(box.y2 - box.y1 > 200, 'і не дрібна: ' + Math.round(box.y2 - box.y1) + ' px заввишки');
  var said = words(b).join(' ');
  ok(['A', 'B', 'C', 'H', '4', '3'].every(function (w) { return said.split(' ').indexOf(w) >= 0; }), 'підписано вершини, сторони й основу висоти: ' + said);
  same([it.c, b.tool, b.selection[0] === it].join(), '#123456,select,true', 'колір — пера, фігуру виділено');
  it.m = 1; it.sl = null;
  ok(['4', '3', '5'].every(function (w) { return words(b).indexOf(w) >= 0; }), 'виміряне — в одиницях умови: 3, 4, 5');
  b.setSelection([it]);
  var before = sideLen(e, it, 0);
  drag(b, handle(b, 'ne').x, handle(b, 'ne').y, 120, -60);
  ok(sideLen(e, it, 0) > before + 40, 'тягнемо за кут рамки — більша');
  ok(Math.abs(sideLen(e, it, 0) / sideLen(e, it, 2) - 4 / 3) < 0.01, 'але та сама: кути й відношення не міняються');
  ok(['4', '3', '5'].every(function (w) { return words(b).indexOf(w) >= 0; }), 'і сторони далі 3, 4, 5');
  b.undo(); b.undo();
  same(b.items().length, 0, 'поставлено одним кроком');

  var tight = b.putFigure(cond({ pts: [[0, 0], [0, -4], [9, 0]] }), { right: 600 }), t = e.Board.itemBounds(tight);
  ok(t.x1 > 0 && t.x2 < 400, 'панель зайняла більше — фігура менша, поруч із нею: ' + [t.x1, t.x2].map(Math.round));
  tight.m = 1; tight.sl = null;
  var P = e.Board.shapePoints(tight);
  b.setSelection([tight]);
  drag(b, P[2][0], P[2][1], (P[2][0] - P[0][0]), 0);                                    // C — удвічі далі від A
  ok(['4', '18'].every(function (w) { return words(b).indexOf(w) >= 0; }), 'потягли вершину — AB далі 4, AC стала 18: ' + words(b).join(' '));
  ok(b.setShapeGeometry(tight, { sides: [8, 6, 10] }) && ['6', '8', '10'].every(function (w) { return words(b).indexOf(w) >= 0; }), 'розміри точно, з вікна, — у тих самих одиницях: ' + words(b).join(' '));
});

scenario('Фігура за умовою не лягає на написане', function () {
  var e = engine(), b = e.b;
  b.items().push({ id: 't', t: 'x', c: '#000', s: 40, p: [300, 330], v: 'Умова задачі' }, { id: 'far', t: 'r', c: '#000', w: 2, a: [5000, 5000, 5100, 5100] });
  var it = b.putFigure(cond()), a = e.Board.itemBounds(it), t = e.Board.itemBounds(b.items()[0]);
  ok(a.x1 >= t.x2 || a.x2 <= t.x1 || a.y1 >= t.y2 || a.y2 <= t.y1, 'поруч із текстом, а не поверх: ' + Object.values(a).map(Math.round));
  ok(a.x1 >= 0 && a.x2 <= 1000 && a.y1 >= 0 && a.y2 <= 700, 'і в межах екрана');

  // на екрані вже немає де: поруч, у тому самому рядку, — і дошка сама туди підʼїжджає
  var second = b.putFigure(cond(), { right: 300 }), s2 = e.Board.itemBounds(second), all = b.items().filter(function (x) { return x !== second && x.t !== 'd'; }).map(e.Board.itemBounds);
  ok(all.every(function (o) { return s2.x1 >= o.x2 || s2.x2 <= o.x1 || s2.y1 >= o.y2 || s2.y2 <= o.y1; }), 'друга — не поверх першої: ' + Object.values(s2).map(Math.round));
  var l = b.toScreen(s2.x1, s2.y1), r = b.toScreen(s2.x2, s2.y2);
  ok(l.x >= 0 && r.x <= 700 && l.y >= 0 && r.y <= 700, 'її видно цілою, не під панеллю: ' + [l.x, r.x, l.y, r.y].map(Math.round));
  ok(s2.x1 < 2000, 'і недалеко: за написаним поруч, а не за тим, що десь на іншому краю дошки');
  same(b.scale, 1, 'масштаб — той самий');
});

/* Відмінив дзеркало — фігура виділена далі, можна одразу повернути інакше. */
scenario('Крок назад не знімає виділення з того, що лишилось', function () {
  var e = engine(), b = e.b, it = b.putFigure(cond()), id = it.id;
  b.mirrorSelection('x');
  b.undo();
  same([b.selection.length, b.selection[0] && b.selection[0].id === id, b.selection[0] === b.items()[0]].join(), '1,true,true', 'фігура виділена — та, що на дошці зараз');
  b.turnSelection(90);
  same(b.items()[0].rot, 90, 'і наступна дія — з нею');
  b.undo(); b.redo();
  same(b.selection.length + ' ' + b.items()[0].rot, '1 90', 'повторити — так само');
  b.undo(); b.undo();
  same([b.items().length, b.selection.length].join(), '0,0', 'чого вже немає — те й не виділено');
});

scenario('Переробити фігуру за новою умовою: на своєму місці, зі своїми побудовами', function () {
  var e = engine(), b = e.b, it = b.putFigure(cond());
  it.c = '#E5484D';
  b.toggleConstruction(it, { k: 'perpbis', i: 1 });
  var c0 = e.Board.itemBounds(it), h = b.items()[1], n = b.items().length, u = sideLen(e, it, 0) / 4;
  function says(c) { return c.k !== 'perpbis'; }                      // про серединний перпендикуляр умова не скаже
  var same1 = b.putFigure(cond({ names: ['A', 'K', 'C'], pts: [[0, 0], [0, -4], [6, 0]], sl: { 0: '4', 2: '6' }, cons: [{ k: 'median', i: 0, nm: 'M' }] }), { it: it, says: says });
  var c1 = e.Board.itemBounds(it);
  ok(same1 === it && it.c === '#E5484D' && b.items().length === n, 'та сама фігура, той самий колір');
  same([(c0.x1 + c0.x2) / 2 - (c1.x1 + c1.x2) / 2, (c0.y1 + c0.y2) / 2 - (c1.y1 + c1.y2) / 2].map(Math.round).map(Math.abs).join(), '0,0', 'середина на місці');
  ok(Math.abs(sideLen(e, it, 0) / 4 - u) < 0.2, 'масштаб той самий: 4 лишились завдовжки як були');
  same(b.namesOf(it).join(''), 'AKC', 'нова назва вершини');
  same(b.constructionsOf(it).map(function (x) { return x.k; }).sort().join(), 'median,perpbis', 'висоту з умови прибрали — і тут прибрано, медіану додано, перпендикуляр лишився');
  b.undo();
  same([b.namesOf(b.items()[0]).join(''), b.items().some(function (x) { return x.id === h.id; })].join(), 'ABC,true', 'крок назад — усе, як було');

  // повернута й перевернута: вершини вже враховують і поворот, і дзеркало
  var t = b.items()[0]; b.setSelection([t]); b.mirrorSelection('x'); b.turnSelection(90);
  var P = e.Board.shapePoints(t);
  b.putFigure(cond({ pts: P, numbers: false, cons: [] }), { it: t, says: says });
  ok(e.Board.shapePoints(t).every(function (p, i) { return Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) < 1; }), 'повернута лишається повернутою');
  b.putFigure(cond({ cons: [] }), { it: t, says: says });
  b.putFigure(cond({ pts: [[0, 0], [0, -400], [300, 0]], cons: [] }), { it: t, says: says });
  var big = e.Board.itemBounds(t);
  ok(big.x2 - big.x1 < 1000, 'було 4 см, стало 400 — фігура не виростає у сто разів: ' + Math.round(big.x2 - big.x1) + ' px');

  b.putFigure(cond({ cons: [{ k: 'height', i: 0 }], tk: { 0: 1, 1: 1 } }), { it: t, says: says });
  same(b.constructionsOf(t).filter(function (x) { return x.k === 'height'; })[0].nm, 'H', 'висота без літери в умові — H');
  b.putFigure(cond({ cons: [{ k: 'height', i: 0, nm: 'K', sl: { 0: 'h' } }], tk: { 0: 1, 1: 1 } }), { it: t, says: says });
  var k = b.constructionsOf(t).filter(function (x) { return x.k === 'height'; });
  same([k.length, k[0].nm, k[0].sl[0], JSON.stringify(t.tk)].join(' '), '1 K h {"0":1,"1":1}', 'дописали літеру, підпис і рисочки — на тій самій висоті');
});

scenario('Побудова, якої у фігурі не провести, — про неї кажемо, решта стає', function () {
  var e = engine(), b = e.b, R = { sh: 'rect', names: ['A', 'B', 'C', 'D'], pts: [[0, 0], [0, -4], [9, -4], [9, 0]], sl: {}, ang: {}, tk: {}, numbers: true, cons: [{ k: 'incircle' }, { k: 'diagonal', i: 0 }] };
  b.putFigure(R);
  same([R.undone.join(), b.items().map(function (x) { return x.k || x.t; }).join()].join(' | '), 'incircle | g,diagonal', 'у прямокутник кола не вписати');
});

scenario('Розгорнутий кут теж можна підписати', function () {
  var b = engine().b;
  b.items().push({ id: 'q', t: 'g', sh: 'quad-free', c: '#000', w: 2, a: [100, 100, 300, 300], pts: [[0, 0], [0.5, 0], [1, 0], [0.5, 1]], ang: { 1: '180' } });
  var a = drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === '180°'; })[0].a;
  ok(Math.abs(a[1] - 200) < 1 && a[2] > 100 && a[2] < 160, 'напис — усередині, під стороною: ' + a.slice(1, 3).map(Math.round));
});

scenario('Та сама літера на колі — та сама точка', function () {
  function put(cons, it, b) { b = b || engine().b; return { b: b, it: b.putFigure({ sh: 'circle', round: true, r: 5, names: ['O'], numbers: true, cons: cons }, { it: it, says: function () { return true; } }) }; }
  function ends(D) {
    var at = {}, p = drawn(D.b).filter(function (x) { return x.op === 'fillText' && /^[A-Z]$/.test(x.a[0]) && x.a[0] !== 'O'; });
    p.forEach(function (x) { (at[x.a[0]] = at[x.a[0]] || []).push(Math.round(x.a[1]) + ':' + Math.round(x.a[2])); });
    return Object.keys(at).sort().map(function (k) { return k + at[k].filter(function (v, i, l) { return l.indexOf(v) === i; }).length; }).join(' ');
  }
  same(ends(put([{ k: 'radius', a1: 35, nm: 'A' }, { k: 'tangent', a1: 60, nm: 'A' }])), 'A1', 'радіус OA і дотична в точці A');
  same(ends(put([{ k: 'radius', a1: 35, nm: 'A' }, { k: 'radius', a1: 155, nm: 'B' }, { k: 'chord', a1: 220, a2: 320, nm: ['A', 'B'] }])), 'A1 B1', 'два радіуси до кінців хорди');
  same(ends(put([{ k: 'chord', a1: 220, a2: 320, nm: ['A', 'C'] }, { k: 'chord', a1: 40, a2: 140, nm: ['B', 'C'] }, { k: 'diameter', a1: 0, nm: ['A', 'B'] }])), 'A1 B1 C1', 'трикутник на діаметрі: AB, AC і BC сходяться');
  var D = put([{ k: 'chord', a1: 220, a2: 320, nm: ['A', 'B'] }, { k: 'radius', a1: 35, nm: 'A' }]);
  D.b.setSelection([D.it]); D.b.turnSelection(90);
  var mid = D.b.constructionsOf(D.it)[0], was = (mid.a1 + mid.a2) / 2;
  D = put([{ k: 'chord', a1: 240, a2: 300, nm: ['A', 'B'] }, { k: 'radius', a1: 35, nm: 'A' }], D.it, D.b);
  same(ends(D), 'A1 B1', 'коло повернули, хорду вкоротили — радіус усе одно до її кінця');
  mid = D.b.constructionsOf(D.it)[0]; same(Math.round((mid.a1 + mid.a2) / 2), Math.round(was), 'і хорда там, куди її повернули');
  D.b.setSelection([D.it]); D.b.mirrorSelection('x');
  var A = drawn(D.b).filter(function (x) { return x.op === 'fillText' && x.a[0] === 'A'; })[0].a.join();
  put([{ k: 'chord', a1: 240, a2: 300, nm: ['A', 'B'] }, { k: 'radius', a1: 35, nm: 'A' }], D.it, D.b);
  same(drawn(D.b).filter(function (x) { return x.op === 'fillText' && x.a[0] === 'A'; })[0].a.join(), A, 'віддзеркалили й дописали умову — A лишилась на місці');
});

scenario('Коло за умовою: радіус, хорда з кінцями, дотична', function () {
  var e = engine(), b = e.b;
  var it = b.putFigure({ sh: 'circle', round: true, r: 5, names: ['Q'], numbers: true, cons: [{ k: 'radius', a1: 35, sl: { 0: '5' } }, { k: 'chord', a1: 233, a2: 307, nm: ['A', 'B'], sl: { 0: '6' } }] });
  var w = words(b);
  ok(['Q', '5', 'A', 'B', '6'].every(function (x) { return w.indexOf(x) >= 0; }), 'центр, радіус, хорда й її кінці підписані: ' + w.join(' '));
  function outside(nm) {
    var at = drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === nm; })[0].a, bx = e.Board.itemBounds(it);
    return Math.hypot(at[1] - (bx.x1 + bx.x2) / 2, at[2] - (bx.y1 + bx.y2) / 2) > (bx.x2 - bx.x1) / 2;
  }
  ok(outside('A') && outside('B'), 'літери кінців хорди — поза колом');
  b.addConstruction(it, { k: 'radius', a1: 120, nm: 'M' }); b.addConstruction(it, { k: 'diameter', a1: 0, nm: ['K', 'L'] });
  ok(outside('M') && outside('K') && outside('L'), 'і кінці радіуса та діаметра — теж, а не в центрі');
  b.undo(); b.undo(); it = b.items()[0];
  it.m = 1;
  ok(words(b).indexOf('R = 5') >= 0, 'виміряний радіус — в одиницях умови');
  b.constructionsOf(it)[1].a1 = 90; b.constructionsOf(it)[1].a2 = 164;                     // хорду повернули руками
  b.putFigure({ sh: 'circle', round: true, r: 5, names: ['Q'], numbers: true, cons: [{ k: 'chord', a1: 217, a2: 323, nm: ['A', 'B'], sl: { 0: '8' } }] }, { it: it, says: function () { return true; } });
  var ch = b.constructionsOf(it);
  same([ch.length, ch[0].k, ch[0].a1, ch[0].a2, ch[0].sl[0]].join(), '1,chord,74,180,8', 'довша, але з того самого боку; радіус прибрано');
});

scenario('Висота чотирикутника — на ту сторону, яку назвали', function () {
  var e = engine(), b = e.b;
  var it = b.putFigure({ sh: 'parallel', names: ['A', 'B', 'C', 'D'], pts: [[0, 0], [2, -4], [10, -4], [8, 0]], sl: {}, ang: {}, tk: {}, numbers: true, cons: [{ k: 'height', i: 1, nm: 'H', to: 3 }] });
  var P = e.Board.shapePoints(it), s = e.Board.constructionPrims(b.constructionsOf(it)[0]).segs[0];
  ok(Math.abs(s[3] - P[0][1]) < 0.5 && Math.abs(s[2] - s[0]) < 0.5, 'BH падає на AD, а не на CD');
});

scenario('Намалював фігуру — вона виділена: далі торкайся сторони', function () {
  var hits = [], e = engine({ onPart: function (p) { hits.push(p.k + p.i); } }), b = e.b;
  b.setShape('tri-right');
  pid++; b._pointerDown(ev(100, 100)); b._pointerMove(ev(300, 300)); b._pointerUp(ev(300, 300));
  same([b.tool, b.selection.length, hits.length].join(), 'select,1,0', 'інструмент — «Виділення», фігура в рамці');
  pid++; b._pointerDown(ev(200, 300)); b._pointerUp(ev(200, 300));
  same(hits.join(), 's1', 'перший же дотик до сторони — про неї');

  var st = engine().b;                                                                   // сторінка учня: дотик до сторони там нічого не дає
  st.setShape('tri-right');
  pid++; st._pointerDown(ev(100, 100)); st._pointerMove(ev(300, 300)); st._pointerUp(ev(300, 300));
  same([st.tool, st.selection.length].join(), 'shape,0', 'в учня інструмент лишається — можна малювати далі');
});

/* 22.12: «вершини не там, де треба». У прямокутника й прямокутного трикутника вершина
   стоїть точно в куті рамки — і замість неї тягнулась уся фігура. */
scenario('Вершина в куті рамки: потягли за вершину — рухається вершина, за кут рамки — уся фігура', function () {
  var e = engine(), b = e.b, q = { id: 'q', t: 'g', sh: 'rect', c: '#000', w: 3, a: [500, 100, 700, 200] }, t = right('T', [100, 60, 360, 200]);
  b.items().push(q, t); b.setSelection([q]);
  drag(b, 700, 200, 40, 30);
  same(corners(e, q).split(' ').sort().join(' '), '500,100 500,200 700,100 740,230', 'у прямокутника — лише ця вершина, решта три на місці');
  b.setSelection([t]);
  drag(b, handle(b, 'se').x, handle(b, 'se').y, 260, 140);
  same(corners(e, t), '100,60 100,340 620,340', 'за кут рамки, трохи назовні, — уся, без ривка на відступ рамки');
  b.turnSelection(90);
  var P = e.Board.shapePoints(t), was = JSON.stringify(P.slice(1));
  drag(b, P[0][0], P[0][1], 30, 30);
  same(JSON.stringify(e.Board.shapePoints(t).slice(1).map(function (p) { return p.map(Math.round); })), JSON.stringify(P.slice(1).map(function (p) { return p.map(Math.round); })), 'повернута — так само: решта вершин на місці');
});

/* «Коло O» з радіусом: літера лягала просто на точку центра й читалась як кільце. */
scenario('Літера центра кола — поруч із точкою, у вільному проміжку між радіусами', function () {
  function look(lines, rot) {
    var b = engine().b, it = { id: 'K', t: 'g', sh: 'circle', c: '#000', w: 3, a: [200, 200, 500, 500], lb: 1, rot: rot || 0 };
    b.items().push(it);
    lines.forEach(function (x) { b.addConstruction(it, x); });
    var p = drawn(b), t = p.filter(function (x) { return x.op === 'fillText' && x.a[0] === 'O'; })[0].a, dx = t[1] - 350, dy = 350 - t[2];
    return { r: Math.round(Math.hypot(dx, dy)), deg: Math.round((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360),
      dot: p.some(function (x) { return x.op === 'arc' && Math.abs(x.a[0] - 350) < 0.01 && Math.abs(x.a[1] - 350) < 0.01 && x.a[2] < 6; }) };
  }
  var L = look([]);
  ok(L.dot && L.r >= 12 && L.r <= 18, 'саме коло — точка центра й літера поруч: ' + L.r + ' px');
  same(look([{ k: 'radius', a1: 90 }]).deg, 270, 'радіус угору — літера внизу');
  same([look([{ k: 'diameter', a1: 0 }, { k: 'radius', a1: 90 }]).deg, look([{ k: 'diameter', a1: 0 }, { k: 'radius', a1: 270 }]).deg].join(), '270,90', 'діаметр і радіус — по другий бік від радіуса');
  same(look([{ k: 'chord', a1: 10, a2: 80 }]).deg, L.deg, 'хорда повз центр не заважає');
  var b = engine().b;
  b.items().push({ id: 'K', t: 'g', sh: 'circle', c: '#000', w: 3, a: [200, 200, 500, 500], lb: 1 }, { id: 'P', t: 'o', n: 'S', c: '#000', on: { pid: 'K', kind: 'center' }, p: [350, 350] });
  same(words(b).join(), 'S', 'у центрі вже стоїть точка з назвою — другої літери поверх неї немає');
});

/* Кут самого кола не видно: кнопка «Повернути» крутила його, а радіуси й хорди стояли. */
scenario('Коло повертається й перевертається разом із тим, що на ньому', function () {
  function desk() {
    var b = engine().b, K = { id: 'K', t: 'g', sh: 'circle', c: '#000', w: 3, a: [200, 200, 500, 500] };
    b.items().push(K, { id: 'P', t: 'o', n: 'P', c: '#000', on: { pid: 'K', kind: 'circle', t: 45 }, p: [456, 244] });
    [{ k: 'radius', a1: 0, nm: 'M' }, { k: 'chord', a1: 100, a2: 170, nm: ['A', 'B'] }].forEach(function (x) { b.addConstruction(K, x); });
    b.setSelection([K]);
    return b;
  }
  // кут кожної літери навколо центра кола, проти годинникової стрілки
  function look(b) {
    var o = {};
    drawn(b).forEach(function (x) { if (x.op === 'fillText' && /^[MAB]$/.test(x.a[0])) o[x.a[0]] = Math.round((Math.atan2(350 - x.a[2], x.a[1] - 350) * 180 / Math.PI + 360) % 360); });
    b.setSelection([b.items()[1]]);
    var h = handle(b, 'pt'); o.P = Math.round((Math.atan2(350 - h.y, h.x - 350) * 180 / Math.PI + 360) % 360);
    if (Math.abs(Math.hypot(h.x - 350, h.y - 350) - 150) > 1) o.P += ' не на колі';
    b.setSelection([b.items()[0]]);
    return [o.M, o.A, o.B, o.P].join();
  }
  var b = desk();
  same(look(b), '0,100,170,45', 'як поставили');
  b.turnSelection(90);
  same(look(b), '270,10,80,315', 'чверть за годинником — разом радіус, хорда й точка');
  b.undo();
  same(look(b), '0,100,170,45', 'один крок назад');
  b.turnSelection(-30);
  same(look(b), '30,130,200,75', 'на 30° проти годинника — теж');
  tap(b, 350, 200 - 25); same(b.selection.length, 0, 'і саме коло лишилось тим самим: за 25 px від нього — порожньо');
  tap(b, 350, 201); same(b.selection.length, 1, 'а на ньому — воно');
  b = desk(); b.mirrorSelection('x');
  same(look(b), '180,80,10,135', 'зліва направо');
  b = desk(); b.mirrorSelection('y');
  same(look(b), '0,260,190,315', 'згори донизу');
  b = desk(); var h = handle(b, 'rot');
  drag(b, h.x, h.y, 500 - h.x, 350 - h.y);
  same(look(b), '270,10,80,315', 'маркером повороту — так само');
  b.undo(); same(look(b), '0,100,170,45', 'і назад — одним кроком');

  var el = { t: 'g', sh: 'ellipse', a: [100, 200, 500, 400] }, Bd = engine().Board;
  function frame(rot) { var f = Bd.itemBounds(Object.assign({ rot: rot }, el)); return [f.x1, f.y1, f.x2, f.y2].map(Math.round).join(); }
  same([frame(0), frame(90), frame(30)].join(' | '), '100,200,500,400 | 200,100,400,500 | 120,168,480,432', 'рамка еліпса — рівно по ньому, хоч як його повернули');

  // дуга після дзеркала — та сама дуга, а не решта кола
  b = desk(); b.addConstruction(b.items()[0], { k: 'arc', a1: 200, a2: 260 }); b.setSelection([b.items()[0]]);
  function arc() {
    var t = drawn(b).filter(function (x) { return x.op === 'lineTo' && Math.abs(Math.hypot(x.a[0] - 350, x.a[1] - 350) - 150) < 1; })
      .map(function (x) { return Math.round((Math.atan2(350 - x.a[1], x.a[0] - 350) * 180 / Math.PI + 360) % 360); })
      .filter(function (x) { return x > 202 && x < 355; });          // без хорди
    return Math.min.apply(null, t) + '…' + Math.max.apply(null, t);
  }
  same(arc(), '204…260', 'дуга від 200° до 260°'); b.mirrorSelection('x'); same(arc(), '284…340', 'віддзеркалена — від 280° до 340°');
  b.mirrorSelection('x'); b.turnSelection(-30); same(arc(), '234…290', 'повернута на 30° — від 230° до 290°, а не решта кола');

  // вписаний кут: вершина навпроти дуги — і після повороту теж; сусіднє коло стоїть
  var e = engine(); b = e.b;
  [['K', 200], ['Q', 700]].forEach(function (c) { var it = { id: c[0], t: 'g', sh: 'circle', c: '#000', w: 3, a: [c[1], 200, c[1] + 300, 500] }; b.items().push(it); b.addConstruction(it, { k: 'inscang', a1: 320, a2: 350 }); });
  function apex(i) { drawn(b); var s = e.Board.constructionPrims(b.items().filter(function (x) { return x.t === 'd'; })[i]).segs[0], c = i ? 850 : 350; return Math.round((Math.atan2(350 - s[1], s[0] - c) * 180 / Math.PI + 360) % 360); }
  same([apex(0), apex(1)].join(), '155,155', 'вершина — навпроти дуги 320°…350°');
  b.setSelection([b.items()[0]]); b.turnSelection(-90);
  same([apex(0), apex(1)].join(), '245,155', 'чверть проти годинника — кут поїхав разом із дугою, а в сусіднього кола все на місці');
});

/* Кут рамки лягав просто на літеру: виділив трикутник — і не видно, де A, а де C. */
scenario('Маркери виділеної фігури не закривають її літер', function () {
  ['tri-right', 'rect', 'tri-sca', 'trap'].forEach(function (sh) {
    var b = engine().b, it = { id: 'T', t: 'g', sh: sh, c: '#000', w: 3, a: [200, 200, 500, 400], lb: 1 };
    b.items().push(it); b.setSelection([it]);
    var L = drawn(b).filter(function (x) { return x.op === 'fillText'; }), near = L.map(function (x) {
      return Math.min.apply(null, b._handles().map(function (h) { return Math.hypot(h.x - x.a[1], h.y - x.a[2]); }));
    });
    ok(L.length > 2 && near.every(function (d) { return d >= 12.5; }), sh + ': до найближчого маркера ' + near.map(Math.round).join(', ') + ' px');
  });
  var b = engine().b, it = right('T', [200, 200, 500, 400]);
  b.items().push(it); b.setSelection([it]);
  var gaps = [0.25, 1, 4].map(function (s) { b.scale = s; return Math.round((handle(b, 'nw').y - handle(b, 'rot').y) * s); });
  ok(gaps[0] >= 18 && gaps[0] === gaps[1] && gaps[1] === gaps[2], 'маркер повороту — над рамкою, на будь-якому масштабі однаково: ' + gaps);
});

scenario('Назва точки: своя замість A, B, C; крок назад повертає', function () {
  var b = engine().b, pt = { id: 'o1', t: 'o', c: '#000', r: 6, p: [100, 100], n: 'A' };
  function shown() { paint = []; frameNow(b); var t = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }).join(); paint = null; return t; }
  b.items().push(pt); b.render();
  same(b.namesOf(pt).join(), 'A', 'назва є');
  ok(b.setNames(pt, [' M1 ']), 'змінено');
  same(pt.n, 'M₁', 'M1 — як у підручнику, з індексом');
  same(shown(), 'M₁', 'і на дошці нова');
  var steps = b.history.length;
  ok(!b.setNames(pt, ['M₁']) && b.history.length === steps, 'та сама назва — нічого не змінилось і кроку немає');
  b.setNames(pt, ["K'"]); same(b.items()[0].n, 'K′', 'штрих — справжній');
  b.undo(); same(b.items()[0].n, 'M₁', 'крок назад — попередня назва');
  b.setNames(b.items()[0], ['']); same(shown(), '', 'порожньо — точка без назви');
  var hid = { id: 'o2', t: 'o', c: '#000', r: 6, p: [10, 10], n: 'B', lb: 0 };
  b.items().push(hid); b.setNames(hid, ['C']);
  ok(hid.lb !== 0, 'назвали приховану — підпис видно');
});

scenario('Назви вершин фігури: свої, решта — як були', function () {
  var e = engine(), b = e.b;
  var g = { id: 'g1', t: 'g', sh: 'rect', c: '#000', w: 2, a: [100, 100, 300, 200] };
  function shown() { paint = []; frameNow(b); var t = paint.filter(function (x) { return x.op === 'fillText'; }).map(function (x) { return x.a[0]; }).join(); paint = null; return t; }
  b.items().push(g); b.render();
  same(b.namesOf(g).join(), 'A,B,C,D', 'типові літери');
  ok(b.setNames(g, ['K', 'B', 'M', '']), 'змінено');
  same(b.namesOf(g).join(), 'K,B,M,D', 'порожнє поле — знову типова літера');
  same(shown(), 'K,B,M,D', 'на фігурі — нові (і підписи ввімкнено)');
  same(JSON.stringify(g.vn), '{"0":"K","2":"M"}', 'зберігається лише змінене');
  b.setNames(g, ['A', 'B', 'C', 'D']);
  same(g.vn, null, 'повернули типові — нічого зайвого не лишилось');
  var c = { id: 'g2', t: 'g', sh: 'circle', c: '#000', w: 2, a: [0, 0, 50, 50], lb: 1 };
  b.items().length = 0; b.items().push(c); b.setNames(c, ['Q']);
  same(shown(), 'Q', 'у кола — назва центра');
  same(b.namesOf({ t: 'p' }).length, 0, 'у штриха назв немає');
});

/* ============================================================
   Фігури як у зошиті (/grill-me 22.12.26): «перевернути прямокутний трикутник»,
   «підписи не ті, що в умові», «висота, медіана — далеко».
   ============================================================ */

// вершини цілими числами — порівнювати
function corners(e, it) { return e.Board.shapePoints(it).map(function (p) { return Math.round(p[0]) + ',' + Math.round(p[1]); }).join(' '); }
function drawn(b) { b.slide.bg = 'blank'; paint = []; b.render(); frameNow(b); var p = paint; paint = null; return p; }
function words(b) { return read(drawn(b)).map(function (x) { return x.s; }); }
function handle(b, id) { return b._handles().filter(function (h) { return h.id === id; })[0]; }
function right(id, a) { return { id: id || 'T', t: 'g', sh: 'tri-right', c: '#000', w: 3, a: a || [100, 100, 300, 200] }; }

/* 25.12, скрин Микити: дошку віддалено, літери вершин на місці, а сторони завтовшки піксель — «ледве видно». */
scenario('Креслення на віддаленій дошці видно: лінії не тонші за 2,4 px на екрані', function () {
  var frame = [200, 200, 1400, 1100], pts = [{ id: 'A', t: 'o', p: [300, 300] }, { id: 'B', t: 'o', p: [1300, 900] }];
  var LINES = [right('T', frame), { id: 'r', t: 'r', w: 3, a: frame }, { id: 'e', t: 'e', w: 3, a: frame }, { id: 'l', t: 'l', w: 3, a: frame }, { id: 'a', t: 'a', w: 3, a: frame },
    { id: 'q', t: 'q', w: 3, o: [800, 600], r: 400, a0: 0, s: 90 }, { id: 'c', t: 'c', w: 3, a1: 'A', a2: 'B' }, { id: 's', t: 's', k: 'cube', w: 2, a: frame }];
  function line(it, scale) {                     // найтовща лінія предмета — на екрані, у пікселях
    var b = engine({ solids: true }).b; b.scale = scale; pts.concat([it]).forEach(function (x) { b.items().push(x); });
    return Math.max.apply(null, drawn(b).filter(function (p) { return p.op === 'stroke'; }).map(function (p) { return Math.round(p.w * scale * 100) / 100; }));
  }
  same(LINES.map(function (it) { return line(it, 0.3); }).join(), LINES.map(function () { return 2.4; }).join(), 'віддалили втричі — кожна лінія завтовшки 2,4 px');
  same([line(LINES[0], 1), line(LINES[0], 2)].join(), '3,6', 'зблизька — як намальовано');
  var b = engine().b, T = right('T', frame); b.scale = 0.3; b.items().push(T, { id: 'h', t: 'd', k: 'height', pid: 'T', v: 1, w: 2, c: '#111' });
  same(Math.max.apply(null, drawn(b).filter(function (p) { return p.op === 'stroke' && p.c === '#111'; }).map(function (p) { return Math.round(p.w * 30) / 100; })), 2.4, 'висота — теж');
  function dash(it) { var x = engine({ solids: true }).b; x.scale = 0.3; pts.concat([it]).forEach(function (i) { x.items().push(i); }); return drawn(x).map(function (p) { return p.dash; }).filter(Boolean)[0]; }
  same([{ id: 'c', t: 'c', w: 3, dash: 1, a1: 'A', a2: 'B' }, LINES[7]].map(function (it) { return dash(it).split(',').map(Math.round).join('+'); }).join(' '), '19+13 28+20', 'пунктир росте разом із лінією, а не зливається');
  same(line(right('t', [0, 0, 100, 100]), 0.3), 0.9, 'маленьку фігуру товсті сторони не заливають');
  same(line({ id: 'p', t: 'p', w: 3, d: [100, 100, 300, 300, 500, 100] }, 0.3), 0.9, 'написане пером масштабується, як і було');
});

scenario('Перевернути фігуру: зліва направо й згори донизу; повернути на чверть', function () {
  var e = engine(), b = e.b, t = right();
  b.items().push(t); b.setSelection([t]);
  same(corners(e, t), '100,100 100,200 300,200', 'прямий кут унизу ліворуч');
  ok(b.mirrorSelection('x'), 'перевернуто');
  same(corners(e, t), '300,100 300,200 100,200', 'зліва направо — прямий кут праворуч, на тому самому місці');
  b.mirrorSelection('y');
  same(corners(e, t), '300,200 300,100 100,100', 'і згори донизу');
  b.mirrorSelection('x'); b.mirrorSelection('y');
  same(corners(e, t), '100,100 100,200 300,200', 'двічі — як було');
  b.turnSelection(90);
  same(corners(e, t), '250,50 150,50 150,250', 'чверть за годинником — навколо середини');
  b.mirrorSelection('x');
  same(corners(e, t), '150,50 250,50 250,250', 'повернуту теж перевертає рівно, а не навскіс');
  b.mirrorSelection('x'); b.turnSelection(-90);
  same(corners(e, t), '100,100 100,200 300,200', 'назад');
  b.undo();
  ok(corners(e, b.items()[0]) !== '100,100 100,200 300,200', 'кожна дія — свій крок назад');

  // кілька обʼєктів — разом, навколо спільної середини
  b.items().length = 0;
  var g = right('G', [0, 0, 100, 100]), l = { id: 'l', t: 'l', c: '#000', w: 2, a: [100, 100, 300, 50] },
    pen = { id: 'p', t: 'p', c: '#000', w: 2, d: [0, 0, 50, 20] }, txt = { id: 'x', t: 'x', c: '#000', s: 20, p: [0, 20], v: 'умова' };
  b.items().push(g, l, pen); b.setSelection([g, l, pen]);
  b.mirrorSelection('x');
  same([g.a[0], g.a[2], l.a.join(), pen.d.join()].join(' '), '200 300 200,100,0,50 300,0,250,20', 'креслення з кількох частин перевертається цілим');
  b.items().push(txt); b.setSelection([txt]);
  ok(!b.mirrorSelection('x') && b.history.length, 'сам напис не дзеркалиться');
});

scenario('Підпис сторони й кута — як в умові, а не виміряне', function () {
  var e = engine(), b = e.b, t = right();
  b.items().push(t);
  same(words(b).join(), '', 'без підписів — чисто');
  b.setPart(t, 'side', 1, '5');
  b.setPart(t, 'side', 2, ' x ');
  b.setPart(t, 'angle', 2, '30');
  b.setPart(t, 'angle', 0, 'alpha');
  same(words(b).slice().sort().join(), '30°,5,x,α', 'видно рівно те, що підписали; число кута — з градусом, alpha — буквою');
  var fonts = drawn(b).filter(function (x) { return x.op === 'fillText'; });
  ok(/serif/.test(fonts.filter(function (x) { return x.a[0] === 'α'; })[0].font.replace('sans-serif', '')) && !/Georgia/.test(fonts.filter(function (x) { return x.a[0] === '5'; })[0].font), 'α — шрифтом, де вона не схожа на «a»');
  same(JSON.stringify([t.sl, t.ang]), '[{"1":"5","2":"x"},{"0":"α","2":"30"}]', 'зберігається лише підписане');
  b.setPart(t, 'side', 2, '');
  same(JSON.stringify(t.sl), '{"1":"5"}', 'стерли підпис — його немає');
  b.setPart(t, 'side', 1, ''); same(t.sl, null, 'жодного — поле порожнє');
  b.undo(); same(JSON.stringify(b.items()[0].sl), '{"1":"5"}', 'крок назад вертає');

  // підписане не повторюється виміряним
  t = b.items()[0]; t.m = 1; b.setPart(t, 'side', 1, '5');
  var w = words(b);
  ok(w.indexOf('5') >= 0 && w.indexOf('20') < 0 && w.indexOf('10') >= 0, 'розміри ввімкнено: підписана сторона — «5», решта — виміряна (' + w.join(' ') + ')');
  same(w.filter(function (x) { return x === '5'; }).length, 1, 'і лише раз');

  // прямий кут — квадратик, без «90°»
  b.items().length = 0; t = right('R'); b.items().push(t);
  b.setPart(t, 'angle', 1, '90');
  same(words(b).join(), '', '90 — без напису');
  var p = drawn(b), sq = p.filter(function (x) { return x.op === 'lineTo' && x.a[0] > 100 && x.a[0] < 130 && x.a[1] > 170 && x.a[1] < 200; });
  ok(sq.length === 1, 'а квадратик у самому куті, всередині фігури');
});

scenario('Підпис стоїть поза фігурою, а кут — усередині; читається за будь-якого масштабу', function () {
  var e = engine(), b = e.b;
  [['tri-right', 3], ['tri-sca', 3], ['rect', 4], ['parallel', 4], ['quad-concave', 4]].forEach(function (k) {
    [0.4, 1, 2.5].forEach(function (scale) {
      b.items().length = 0; b.scale = scale;
      var t = { id: 'f', t: 'g', sh: k[0], c: '#000', w: 3, a: [100, 100, 500, 400] };
      b.items().push(t);
      for (var i = 0; i < k[1]; i++) { b.setPart(t, 'side', i, 'с' + i); b.setPart(t, 'angle', i, 'к' + i); }
      var pts = e.Board.shapePoints(t), wrong = [];
      e.Board.partLabels(t, scale).forEach(function (L) {
        if (inside([L.x, L.y], pts) !== (L.k === 'v')) wrong.push(L.text);
      });
      same(wrong.join(), '', k[0] + ' ×' + scale);
    });
  });
  function inside(p, pts) { var r = false; for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > p[1]) !== (pts[j][1] > p[1]) && p[0] < (pts[j][0] - pts[i][0]) * (p[1] - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) r = !r; return r; }
});

scenario('Торкнулись частини виділеної фігури — кажемо, якої саме', function () {
  var got = [], e = engine({ onPart: function (part, at, it) { got.push(part.k + (part.i == null ? '' : part.i) + ' ' + it.id); } }), b = e.b, t = right();
  function tapAt(x, y) { pid++; b._pointerDown(ev(x, y)); b._pointerUp(ev(x, y)); }
  b.items().push(t); b.setTool('select');
  tapAt(200, 200); same([got.join(), b.selection.length].join(), ',1', 'перший дотик — лише виділяє');
  tapAt(200, 200); same(got.join(), 's1 T', 'другий по стороні — сторона B–C');
  tapAt(200, 150); same(got.pop(), 's2 T', 'по гіпотенузі');
  tapAt(300, 200); same(got.pop(), 'v2 T', 'по вершині');
  tapAt(120, 180); same([got.pop(), b.selection.length].join(), 'v1 T,1', 'усередині біля вершини — теж вона, і виділення лишилось');
  var steps = b.history.length, was = JSON.stringify(t.a);
  tapAt(300, 200); same([b.history.length, JSON.stringify(b.items()[0].a)].join(), [steps, was].join(), 'дотик нічого не зсунув і кроку не лишив');
  got.length = 0;
  drag2(300, 200, 40, 10); same(got.join(), '', 'потягнули вершину — це перетягування, а не дотик');
  ok(corners(e, b.items()[0]).indexOf('340,210') > 0, 'і вона поїхала');
  tapAt(700, 600); same(b.selection.length, 0, 'повз фігуру — виділення знято');
  b.setSelection([b.items()[0]]);
  drag2(130, 180, 300, 200); ok(!got.length && b.selection.length <= 1, 'повели зсередини — рамка виділення, як завжди');

  // підпис поза фігурою — теж дотик до сторони
  b.items().length = 0; t = right('L'); b.items().push(t); b.setPart(t, 'side', 1, '12'); b.setSelection([t]); got.length = 0;
  var L = e.Board.partLabels(t, 1)[0];
  tapAt(L.x, L.y); same([got.join(), b.selection.length].join(), 's1 L,1', 'торкнулись самого підпису');
  function drag2(x, y, dx, dy) { pid++; b._pointerDown(ev(x, y)); b._pointerMove(ev(x + dx / 2, y + dy / 2)); b._pointerMove(ev(x + dx, y + dy)); b._pointerUp(ev(x + dx, y + dy)); }
});

/* 22.12, на стенді: «коло O, R=5, радіус OA, дотична в точці A» — торкаєшся радіуса, а відкривалась
   дотична, що лежить на ньому; а до хорди виділеного кола — лише з другого дотику. */
scenario('Висота, радіус, хорда виділеної фігури — теж її частини', function () {
  var got = [], e = engine({ onPart: function (part, at, it) { got.push(part.k + (part.i == null ? '' : part.i) + ' ' + (it.k || it.sh)); } }), b = e.b;
  function tapAt(x, y) { pid++; got.length = 0; b._pointerDown(ev(x, y)); b._pointerUp(ev(x, y)); return got.join() + ' | ' + b.selection.map(function (x) { return x.k || x.sh; }).join(); }
  function on(a, r) { return [350 + r * Math.cos(a * Math.PI / 180), 350 - r * Math.sin(a * Math.PI / 180)]; }
  var K = { id: 'K', t: 'g', sh: 'circle', c: '#000', w: 3, a: [200, 200, 500, 500] };
  b.items().push(K);
  [{ k: 'radius', a1: 135, nm: 'A' }, { k: 'chord', a1: 225, a2: 315 }, { k: 'tangent', a1: 135, nm: 'A' }].forEach(function (x) { b.addConstruction(K, x); });
  b.setTool('select');
  var r = on(135, 75), arc = on(20, 150), touch = on(135, 150); touch = [touch[0] + 60, touch[1] - 60];
  b.clearSelection();
  same(tapAt(r[0], r[1]), ' | radius', 'нічого не виділено: на радіусі лежить і дотична — береться радіус');
  b.setSelection([K]);
  same(tapAt(350, 350 + 150 * Math.SQRT1_2), 'd chord | chord', 'виділено коло: перший же дотик до хорди — про неї');
  same(tapAt(r[0], r[1]), 'd radius | radius', 'виділено хорду, торкнулись радіуса — про радіус');
  same(tapAt(touch[0], touch[1]), 'd tangent | tangent', 'дотична там, де вона сама');
  same(tapAt(arc[0], arc[1]), 'r circle | circle', 'і назад до самого кола');

  var t = right('T', [600, 100, 900, 500]);                                               // прямий кут — унизу ліворуч
  b.items().push(t); b.addConstruction(t, { k: 'height', i: 1 }); b.setPart(t, 'side', 0, '4');
  var P = e.Board.shapePoints(t), s = e.Board.constructionPrims(b.constructionsOf(t)[0]).segs[0], L = e.Board.partLabels(t, 1)[0];
  function along(k) { return [s[0] + (s[2] - s[0]) * k, s[1] + (s[3] - s[1]) * k]; }
  b.setSelection([t]);
  same(tapAt(along(0.17)[0], along(0.17)[1]), 'd height | height', 'висота біля самої вершини — висота, а не кут');
  same(tapAt(L.x, L.y), 's0 tri-right | tri-right', 'підпис сторони, поки виділено висоту, — про сторону');
  b.setSelection([b.constructionsOf(t)[0]]);
  same(tapAt(P[2][0], P[2][1]), 'v2 tri-right | tri-right', 'і вершина');
  same(tapAt(350, 350 + 150 * Math.SQRT1_2), ' | chord', 'хорда іншої фігури — спершу лише виділяється');
  b.items().push({ id: 'P', t: 'o', n: 'P', c: '#000', p: [750, 500] }); b.setSelection([t]);
  same([tapAt(750, 500), b.selection[0].id].join(), ' | ,P', 'точка на стороні — торкнулись точки, а не сторони');
  var foot = e.Board.constructionPrims(b.constructionsOf(t)[0]).segs[0], u = [P[0][0] - foot[2], P[0][1] - foot[3]], n = Math.hypot(u[0], u[1]) / 8;
  b.setSelection([t]);
  same(tapAt(foot[2] + u[0] / n, foot[3] + u[1] / n), 's2 tri-right | tri-right', 'на стороні за 8 px від висоти — сторона');

  b.items().length = 0; b.items().push(K);
  [{ k: 'tangent', a1: 90 }, { k: 'radius', a1: 90 }, { k: 'diameter', a1: 0 }, { k: 'radius', a1: 10 }].forEach(function (x) { b.addConstruction(K, x); });
  b.setSelection([K]);
  same(tapAt(350, 260), 'd radius | radius', 'дотичну провели раніше за радіус — на радіусі все одно він');
  b.setSelection([K]);
  same(tapAt(390, 350), 'd diameter | diameter', 'рівно на діаметрі, хоч поруч і коротший радіус, — діаметр');
  b.opts.canEdit = function (x) { return x.k !== 'radius'; };
  b.clearSelection();
  same(tapAt(350, 260), ' | tangent', 'радіус чужий — береться своя лінія, що під ним');
  b.opts.canEdit = null;
});

scenario('Підпис лінії — з того боку, де просторіше; горизонтальної — над нею', function () {
  function at(spec) {
    var b = engine().b, K = { id: 'K', t: 'g', sh: 'circle', c: '#000', w: 3, a: [200, 200, 500, 500] };
    b.items().push(K); b.addConstruction(K, spec); b.setPart(b.constructionsOf(K)[0], 'line', 0, '6');
    var x = drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === '6'; })[0].a;
    return { dx: x[1] - 350, dy: x[2] - 350, r: Math.hypot(x[1] - 350, x[2] - 350) };
  }
  [270, 90, 180, 0, 233].forEach(function (a) {
    var L = at({ k: 'chord', a1: a - 37, a2: a + 37 });
    ok(L.r < 150 * Math.cos(37 * Math.PI / 180) - 6 && L.r > 90, 'хорда на ' + a + '°: підпис між нею й центром, а не на дузі (' + Math.round(L.r) + ')');
  });
  ok([0, 180].every(function (a) { return at({ k: 'radius', a1: a }).dy < -8; }), 'радіус праворуч і ліворуч — підпис над ним');
  function apexAt(k) {
    var b = engine().b, T = { id: 'T', t: 'g', sh: 'tri-sca', pts: [[k, 0], [0, 1], [1, 1]], c: '#000', w: 3, a: [200, 200, 500, 500] };
    b.items().push(T); b.setPart(b.addConstruction(T, { k: 'height', i: 0 }), 'line', 0, 'h');
    return drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === 'h'; })[0].a[1] > 200 + 300 * k ? 'праворуч' : 'ліворуч';
  }
  same([apexAt(0.5), apexAt(0.52), apexAt(0.75)].join(), 'праворуч,праворуч,ліворуч', 'майже однаково просторо — праворуч, без стрибків; помітно просторіше — туди');

  // «коло O, радіус OA=5, хорда AB=6»: обидва числа стояли в гострому куті OAB поруч і читались як 56
  var got = [], e = engine({ onPart: function (p, xy, it) { got.push(p.k + ' ' + (it.k || it.sh)); } }), b = e.b, w = [150 * 0.6, 150 * 0.8];
  function put(sh, a, lines) { var it = { id: sh, t: 'g', sh: sh, c: '#000', w: 3, a: a }; b.items().push(it); lines.forEach(function (x) { b.setPart(b.addConstruction(it, x[0]), 'line', 0, x[1]); }); return it; }
  function where(text) { var x = drawn(b).filter(function (x) { return x.op === 'fillText' && x.a[0] === text; })[0].a; return [x[1], x[2]]; }
  function off(p, q, r) { return Math.abs((r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])) / Math.hypot(r[0] - q[0], r[1] - q[1]); }
  var K = put('circle', [200, 200, 500, 500], [[{ k: 'radius', a1: 233.13 }, '5'], [{ k: 'chord', a1: 233.13, a2: 306.87 }, '6']]);
  var O = [350, 350], A = [350 - w[0], 350 + w[1]], B = [350 + w[0], 350 + w[1]], five = where('5'), six = where('6');
  ok(off(five, O, A) < 16 && off(five, A, B) > 50, '5 — біля радіуса й подалі від хорди: ' + Math.round(off(five, A, B)));
  ok(off(six, A, B) < 16 && Math.hypot(five[0] - six[0], five[1] - six[1]) > 60, '6 — біля хорди, числа не поруч: ' + Math.round(Math.hypot(five[0] - six[0], five[1] - six[1])));
  var t = put('tri-right', [600, 100, 1000, 400], [[{ k: 'height', i: 1 }, 'h']]), h = where('h'), P = e.Board.shapePoints(t);
  var gap = P.map(function (p, i) { return off(h, p, P[(i + 1) % 3]); }), line = e.Board.constructionPrims(b.constructionsOf(t)[0]).segs[0];
  ok(off(h, [line[0], line[1]], [line[2], line[3]]) < 16 && Math.min.apply(null, gap) > 50, 'h — біля висоти й не під стороною: ' + gap.map(Math.round));
  b.setTool('select'); b.setSelection([K]);
  pid++; b._pointerDown(ev(six[0], six[1])); b._pointerUp(ev(six[0], six[1]));
  same([got.join(), b.selection.map(function (x) { return x.k; }).join()].join(' | '), 'd chord | chord', 'торкнулись самого числа — правиться воно');
});

scenario('Висота, медіана, бісектриса від вершини — одним дотиком, з літерою', function () {
  var e = engine(), b = e.b, t = right('T', [0, 0, 300, 400]);
  b.items().push(t);
  same(b.toggleConstruction(t, { k: 'height', i: 1 }), 'added', 'додано');
  var h = b.constructionsOf(t)[0];
  same(h.nm, 'H', 'основа висоти — H');
  ok(words(b).indexOf('H') >= 0, 'і підписана');
  b.toggleConstruction(t, { k: 'median', i: 1 }); b.toggleConstruction(t, { k: 'height', i: 0 });
  same(b.constructionsOf(t).map(function (d) { return d.nm; }).join(), 'H,M,K', 'медіана — M; друга висота — вже не H');
  same(b.toggleConstruction(t, { k: 'height', i: 1 }), 'removed', 'та сама ще раз — прибрано');
  same(b.constructionsOf(t).map(function (d) { return d.k + d.i; }).join(), 'median1,height0', 'решта на місці');
  b.undo(); same(b.constructionsOf(b.items()[0]).length, 3, 'крок назад');
  b.setNames(b.items()[0], ['H', 'M', 'K']);
  b.toggleConstruction(b.items()[0], { k: 'bisector', i: 2 });
  same(b.constructionsOf(b.items()[0]).pop().nm, 'L', 'бісектриса — L');
  var d = b.constructionsOf(b.items()[0])[0];
  b.setPart(d, 'line', 0, 'h'); ok(words(b).indexOf('h') >= 0, 'саму висоту теж можна підписати');
  same(b.namesOf(d).join(), 'H', 'а літеру — перейменувати'); b.setNames(d, ['P']); same(d.nm, 'P', 'P');
  same(b.namesOf(right()).length, 3, 'назви вершин — як і були');
});

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
