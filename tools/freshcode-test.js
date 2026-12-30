/* Коли відкрита вкладка сама переходить на нову версію.

     node tools/freshcode-test.js

   30.12.2026: вкладку з дошкою відкрили ввечері, за пів години вийшла версія з повзунком для літери, а вдень
   на тій самій вкладці «(a − 1)x» досі було «Невідоме позначення «a»»: відкрита дошка не оновлювалась ніколи.
   Тут — справжні app.js, cloud.js і дошка; підставні лише годинник, мережа й саме перезавантаження. */

'use strict';
var vm = require('vm');
var cab = require('./cabinet');
var same = cab.same, scenario = cab.scenario, settle = cab.settle, HOUR = 60 * cab.MINUTE;

/* Кабінет, відкритий на дошці. t.live — версія на сервері; t.reloads — скільки разів сторінка перезавантажилась. */
async function desk(o) {
  var w = cab.world(), win = w.screen, doc = win.document, on = {}, every = [], old = win.fetch, byId = doc.getElementById;
  var t = { w: w, reloads: 0, live: 0, modal: null };
  var id = w.lesson(w.student('Проба'), '2026-12-10T10:00:00');
  if (o && o.lesson) w.S.add('lessons', { studentId: w.student('Зараз'), date: o.lesson, status: o.status || 'planned', duration: 60 });
  win.fetch = function (url, opts) {
    if (!/^sw\.js/.test(url)) return old(url, opts);
    return w.down ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve({ ok: true, text: function () { return Promise.resolve("'vektor-v" + (t.live || win.App.BUILD.slice(1)) + "'"); } });
  };
  win.setInterval = function (fn, ms) { every.push({ fn: fn, ms: ms }); return every.length; };
  win.location.reload = function () { t.reloads++; t.closed = !w.V.boardMountedFor(); };
  win.caches = undefined;
  doc.getElementById = function (x) { return x === 'main' ? w.live('#main') : byId(x); };
  var find = doc.querySelector;
  doc.querySelector = function (sel) { return /modal/.test(sel) ? t.modal : find(sel); };
  doc.addEventListener = function (type, fn) { (on[type] = on[type] || []).push(fn); };
  doc.documentElement.style = { setProperty: function () {} };
  win.scrollTo = function () {};
  win.App = undefined;
  win.location.hash = '#/board/' + id;
  vm.runInContext(cab.src('assets/js/app.js'), win, { filename: 'app.js' });
  w.open(id);
  t.id = id;
  t.does = async function (type) { (on[type] || []).forEach(function (fn) { fn({ type: type, target: doc.body }); }); await t.pass(0); };
  /* Минає час: спрацьовує все, що кабінет робить за годинником. */
  t.pass = async function (ms) {
    await w.wait(ms);
    every.filter(function (e) { return e.ms <= ms; }).forEach(function (e) { e.fn(); });
    for (var i = 0; i < 4; i++) await settle();
    await w.wait(4000);                      // reloadNow чекає на збереження не довше
    if (ms) { every.filter(function (e) { return e.ms <= 5000; }).forEach(function (e) { e.fn(); }); await settle(); await w.wait(4000); }
  };
  /* Кабінет питає сервер про версію (раз на пів години). */
  t.asks = async function () { win.Cloud.checkVersion(); for (var i = 0; i < 4; i++) await settle(); };
  await t.pass(0);
  return t;
}
var INK = { id: 'it_new', t: 'r', c: '#000', w: 2, a: [5, 5, 9, 9] };
function inked(t) { return JSON.stringify(t.w.S.getBoard(t.id)).indexOf('it_new') >= 0; }

scenario('Повернулись до вчорашньої дошки, а версія вже нова — оновлюється, щойно ворухнули мишею', async function () {
  var t = await desk();
  await t.does('pointerdown'); t.w.draw(INK);
  t.w.down = true; await t.pass(16 * HOUR); t.w.down = false; t.live = 999;
  same(t.reloads, 0, 'ніч без мережі — нічого');
  await t.does('pointermove');
  same([t.reloads, inked(t), t.closed].join(), '1,true,true', 'оновилась одразу; дошку спершу закрито й збережено');
});

scenario('Нової версії немає — повернення нічого не перезавантажує', async function () {
  var t = await desk();
  await t.pass(16 * HOUR); await t.does('pointermove'); await t.does('pointerdown'); await t.pass(2 * HOUR);
  same(t.reloads, 0, 'жодного разу');
});

scenario('Малюють, а версія вийшла — не з-під руки, а на першій паузі', async function () {
  var t = await desk();
  t.live = 999; await t.does('pointerdown');
  await t.asks(); await t.does('pointermove');
  same(t.reloads, 0, 'щойно малювали — чекає');
  await t.pass(20000); same(t.reloads, 0, 'двадцять секунд паузи — ще думають');
  await t.pass(60000); same(t.reloads, 1, 'понад хвилина — оновилась');
});

scenario('Іде урок — дошка не перезавантажується, хоч як довго говорять', async function () {
  var t = await desk({ lesson: '2026-12-13T15:10:00' });
  t.live = 999; await t.does('pointerdown'); await t.asks();
  for (var i = 0; i < 8; i++) await t.pass(5 * cab.MINUTE);
  same(t.reloads, 0, 'сорок хвилин розмови');
  t.w.screen.document.hidden = true; await t.pass(10000); same(t.reloads, 0, 'і коли дошку закрило вікно дзвінка');
  t.w.screen.document.hidden = false; await t.pass(HOUR); same(t.reloads, 1, 'урок скінчився — оновилась');
});

scenario('Урок аж увечері чи відкрита не дошка — чекати нічого', async function () {
  var t = await desk({ lesson: '2026-12-13T19:00:00' });
  t.live = 999; await t.does('pointerdown'); await t.asks(); await t.pass(2 * cab.MINUTE);
  same(t.reloads, 1, 'до вечірнього уроку ще далеко — оновилась');
  t = await desk({ lesson: '2026-12-13T15:10:00' }); t.w.leave();
  t.live = 999; await t.does('pointerdown'); await t.asks(); await t.pass(2 * cab.MINUTE);
  same(t.reloads, 1, 'дошку закрито — урок не заважає');
});

scenario('Скасований урок не тримає', async function () {
  var t = await desk({ lesson: '2026-12-13T15:10:00', status: 'cancelled' });
  t.live = 999; await t.does('pointerdown'); await t.asks();
  await t.pass(5 * cab.MINUTE); same(t.reloads, 1, 'оновилась');
});

scenario('Пишуть у полі чи відкрите вікно — не чіпаємо, хай там скільки', async function () {
  var t = await desk(); t.live = 999;
  var box = t.w.live('[data-any]'); box.innerHTML = '<input><button></button>'; box.querySelector('input').focus();
  await t.pass(HOUR); await t.does('pointermove'); same(t.reloads, 0, 'курсор у полі');
  box.querySelector('button').focus(); t.modal = {}; await t.pass(HOUR); same(t.reloads, 0, 'відкрите вікно');
  t.modal = null; await t.pass(2 * cab.MINUTE); same(t.reloads, 1, 'закрили — оновилась');
});

cab.run();
