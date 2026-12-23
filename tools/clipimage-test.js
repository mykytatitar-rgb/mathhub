/* Копія з дошки — картинкою в буфері системи: вставляється в іншу вкладку, Telegram, Word (assets/js/clipimage.js).

   Запуск:  node tools/clipimage-test.js

   Буфера й полотна поза браузером немає: зображення тут — розмір і відтінок (tone). Кабінет — tools/cabinet.js. */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var T = require('./cabinet'), ok = T.ok, same = T.same, settle = T.settle, scenario = T.scenario;

/* Те, що є лише в браузері: полотно з відтінком, буфер обміну (sent — що в ньому), розкодування PNG. */
function browser(o) {
  var b = { sent: [], canvas: function (w, h, tone) {
    var c = { width: w, height: h, tone: tone };
    var pen = { drawImage: function (img) { c.tone = img.tone; }, getImageData: function () { return { data: new Array(1024).fill(c.tone) }; },
      measureText: function (s) { return { width: s.length * 8 }; } };
    c.getContext = function () { return new Proxy(pen, { get: function (t, k) { return k in t ? t[k] : function () {}; } }); };
    c.toBlob = function (cb, type) { setTimeout(function () { cb({ type: type, bitmap: { width: c.width, height: c.height, tone: c.tone } }); }, 1); };
    return c;
  } };
  b.env = {
    document: { createElement: function () { return b.canvas(1, 1, 0); } },
    createImageBitmap: function (f) { return f.bitmap ? Promise.resolve(f.bitmap) : Promise.reject(new Error('не картинка')); },
    ClipboardItem: function (map) { this.map = map; },
    navigator: { clipboard: { write: function (items) {
      b.sent.push(items);
      return o && o.refuse ? Promise.reject(new Error('NotAllowedError')) : items[0].map['image/png'].then(function () {});
    } } }
  };
  return b;
}
function png(w, h, tone) { return { type: 'image/png', bitmap: { width: w, height: h, tone: tone } }; }

function clip(b) {
  var ctx = Object.assign({ Promise: Promise, Math: Math }, b.env);
  ctx.window = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/clipimage.js'), 'utf8'), ctx);
  return ctx.ClipImage;
}

scenario('Картинка лягає в буфер тієї ж миті, що й дотик: пізніше браузер не дасть', async function () {
  var b = browser(), C = clip(b), done = C.put(function () { return b.canvas(300, 200, 40); });
  same(b.sent.length, 1, 'буфер отримав її одразу, хоч сама картинка ще малюється');
  same(await done, true, 'і вона доїхала');
  var got = await b.sent[0][0].map['image/png'];
  same([got.type, got.bitmap.width, got.bitmap.height, got.bitmap.tone], ['image/png', 300, 200, 40], 'PNG — той, що намалювали');
});

scenario('Вставили назад на дошку: наша це картинка чи чужа', async function () {
  var b = browser(), C = clip(b);
  same(await C.mine(png(300, 200, 40)), false, 'ще нічого не копіювали — чужа');
  var done = C.put(function () { return Promise.resolve(b.canvas(300, 200, 40)); });
  same(await C.mine(png(9, 9, 9)), true, 'своя ще в дорозі — вставляють саме її, а в буфері поки що давніше');
  await done;
  same(await C.mine(png(300, 200, 41)), true, 'та сама, хоч браузер її й перепакував');
  same(await C.mine(png(300, 200, 90)), false, 'такого самого розміру, але інша');
  same(await C.mine(png(200, 300, 40)), false, 'іншого розміру — інша');
  same(await C.mine({ type: 'image/png' }), false, 'не читається — не наша');
});

scenario('Скопіювали двічі поспіль: рахується остання', async function () {
  var b = browser(), C = clip(b), first = C.put(function () { return new Promise(function (r) { setTimeout(function () { r(b.canvas(10, 10, 10)); }, 20); }); });
  await C.put(function () { return b.canvas(20, 20, 20); });
  await first;
  same([await C.mine(png(20, 20, 20)), await C.mine(png(10, 10, 10))], [true, false], 'хоч перша й доїхала пізніше');
});

scenario('Браузер не дав буфера', async function () {
  var b = browser({ refuse: true }), C = clip(b);
  same(await C.put(function () { return b.canvas(300, 200, 40); }), false, 'так і сказано');
  same(await C.mine(png(300, 200, 40)), false, 'у буфері — не наше');
  var old = browser(); delete old.env.ClipboardItem;
  same(await clip(old).put(function () { return old.canvas(1, 1, 1); }), false, 'старий браузер картинок у буфер не кладе');
  var broken = browser(), D = clip(broken);
  same(await D.put(function () { throw new Error('фото ще не завантажилось'); }), false, 'картинки не вийшло');
  same(await D.mine(png(300, 200, 40)), false, 'і вона не «в дорозі» довіку');
});

/* ---------- На дошці ---------- */

/* Дошка з одним фото: k — ключ файлу, q — скільки разів повернули на чверть. */
function photo(q, o) {
  var d = T.desk(), b = browser(o), w = d.w;
  d.button = w.live('[data-sel-bar] [data-act="board-copy"]');
  Object.assign(w.screen, { createImageBitmap: b.env.createImageBitmap, ClipboardItem: b.env.ClipboardItem });
  w.screen.navigator.clipboard = b.env.navigator.clipboard;
  w.here.k1 = png(800, 600, 40);
  w.screen.document.createElement = (function (was) { return function (tag) { return tag === 'canvas' ? b.canvas(1, 1, 0) : was(tag); }; })(w.screen.document.createElement);
  w.screen.ImgStore.ingest = function (f) { w.here.shot = f; return Promise.resolve({ key: 'shot', w: f.bitmap.width, h: f.bitmap.height }); };
  d.it = w.draw({ id: 'it_photo', t: 'i', k: 'k1', q: q || 0, a: [100, 100, 500, 400] });
  d.b.setSelection([d.it]);
  d.sent = b.sent;
  d.photos = function () { return d.b.items().filter(function (x) { return x.t === 'i'; }).map(function (x) { return x.k; }).join(' '); };
  return d;
}

/* 23.12 (скрин: виділене фото умови): «хочу мати змогу зробити копі імедж, щоб вставити в якусь іншу вкладку у браузері і не тільки». */
scenario('Ctrl+C на фото: саме фото — в буфері', async function () {
  var d = photo();
  d.w.key('KeyC', 'с', { ctrlKey: true });                      // українська розкладка: на клавіші C — «с»
  same(d.sent.length, 1, 'картинка — в буфері системи');
  same(d.button.classList.contains('is-on'), true, 'кнопка «Копіювати» засвітилась: скопійовано');
  var got = await d.sent[0][0].map['image/png'];
  same([got.bitmap.width, got.bitmap.height, got.bitmap.tone], [800, 600, 40], 'своїми пікселями, а не знімком дошки');
  await settle();
  await d.w.paste([png(800, 600, 40)]);
  same(d.photos(), 'k1 k1', 'вставили на дошку — те саме фото, без нового файлу');
  await d.w.paste([png(300, 200, 90)]);
  same(d.photos(), 'k1 k1 shot', 'а чужий знімок екрана — новою картинкою');
  same(d.w.toasts.filter(function (t) { return /^err/.test(t); }), [], 'жодних помилок');
  await d.w.wait(1000);
  same(d.button.classList.contains('is-on'), false, 'і згасла');
  d.w.paste([png(800, 600, 40)]);
  d.w.leave();
  await settle();
  same(d.photos(), 'k1 k1 shot', 'вийшли з дошки, поки картинку розглядали, — нікуди її не кладемо');
});

scenario('Завелике фото — меншим, а якого тут немає — таким, як його видно на дошці', async function () {
  var d = photo();
  d.w.here.k1 = png(4800, 3600, 40);
  d.w.V.boardActions['board-copy']();
  var got = await d.sent[0][0].map['image/png'];
  same([got.bitmap.width, got.bitmap.height], [2400, 1800], '4800 пікселів програмі ні до чого');
  delete d.w.here.k1;
  d.w.V.boardActions['board-copy']();
  got = await d.sent[1][0].map['image/png'];
  same(got.bitmap.width > 0, true, 'файлу немає — копія все одно є');
});

scenario('Повернуте на дошці — і в буфері так само', async function () {
  var d = photo(1);
  d.w.V.boardActions['board-copy']();
  var got = await d.sent[0][0].map['image/png'];
  same([got.bitmap.width, got.bitmap.height], [600, 800], 'сторони помінялись');
});

scenario('Не фото, а намальоване — картинкою, як його видно; побудови їдуть разом із фігурою', async function () {
  var d = photo(), seen = null, was = d.w.screen.Board.renderToCanvas;
  d.w.screen.Board.renderToCanvas = function (s, max) { seen = s.items.map(function (x) { return x.t; }).join(''); return Object.assign(was(s, max), { tone: 7 }); };
  var tri = d.w.draw({ id: 'it_tri', t: 'g', sh: 'tri', c: '#000', w: 2, a: [600, 100, 800, 300] });
  d.w.draw({ id: 'it_med', t: 'd', k: 'median', pid: 'it_tri', i: 0, c: '#000', w: 2 });
  d.b.setSelection([tri]);
  d.w.V.boardActions['board-copy']();
  await d.sent[0][0].map['image/png'];
  same(seen, 'gd', 'трикутник разом із медіаною');
  d.b.setSelection([d.w.draw({ id: 'it_pen', t: 'r', c: '#000', w: 2, a: [0, 0, 40, 30] })]);
  d.w.V.boardActions['board-copy']();
  await d.sent[1][0].map['image/png'];
  same(seen, 'r', 'і один-єдиний прямокутник — теж');
});

scenario('Нічого не виділено — буфер не чіпаємо; браузер відмовив — кажемо, що саме не вийшло', async function () {
  var d = photo();
  d.b.clearSelection();
  d.w.key('KeyC', 'c', { ctrlKey: true });
  same(d.sent.length, 0, 'у буфері — те, що й було');
  d = photo(0, { refuse: true });
  d.w.key('KeyC', 'c', { ctrlKey: true });
  await settle();
  same(d.w.toasts, ['err: Браузер не дав покласти картинку в буфер: на дошку копія вставиться, в інші програми — ні'], 'сказано словами');
  await d.w.paste([]);
  same(d.photos(), 'k1 k1', 'але на дошку копія вставляється');
});

T.run();
