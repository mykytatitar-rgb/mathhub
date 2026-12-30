/* Google Календаря у «Векторі» більше немає (30.12.2026: «прибери його взагалі»).

     node tools/nocalendar-test.js

   Лишилось одне: посилання на розклад, яке кабінет колись видав для Google, відкрите кожному, хто його має.
   Кабінет відкликає його сам, щойно відкрився. Тут — справжні app.js, cloud.js і store.js. */

'use strict';
var vm = require('vm');
var cab = require('./cabinet');
var ok = cab.ok, same = cab.same, scenario = cab.scenario, settle = cab.settle;
var LINK = 'https://new.example/storage/v1/object/public/shares/uid/cal/abc.ics';

/* Кабінет, у якого календар було ввімкнено: t.start() — відкрили сторінку, t.links() — що досі відкрите. */
function before(tutor) {
  var w = cab.world(), win = w.screen, doc = win.document, byId = doc.getElementById, server = win.fetch;
  var t = { w: w, saves: 0, asked: [] };
  Object.assign(w.S.db().tutor, { nav: ['schedule'] }, tutor);
  w.S.save();
  t.files = {}; t.files[LINK] = 1;
  win.fetch = function (url, opts) {
    if (!/\/cal\//.test(url)) return server(url, opts);
    t.asked.push(opts.method);
    if (w.down) return Promise.reject(new TypeError('Failed to fetch'));
    if (t.refuses) return Promise.resolve({ ok: false, status: 500, text: function () { return Promise.resolve(''); } });
    if (opts.method === 'DELETE') delete t.files[url.replace('/object/', '/object/public/')];
    return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(''); } });
  };
  win.RecSync.afterFirstPull = function (fn) { fn(); };
  doc.getElementById = function (x) { return x === 'main' ? w.live('#main') : byId(x); };
  doc.addEventListener = function () {};
  doc.documentElement.style = { setProperty: function () {} };
  win.scrollTo = function () {};
  win.caches = undefined;
  t.start = async function () {
    win.App = undefined;
    vm.runInContext(cab.src('assets/js/app.js'), win, { filename: 'app.js' });
    for (var i = 0; i < 6; i++) await settle();
  };
  t.links = function () { return Object.keys(t.files).length; };
  t.kept = function () { var x = w.S.db().tutor; return ['calToken', 'gcal', 'nav'].filter(function (k) { return k in x; }).join(); };
  return t;
}

scenario('Відкрили кабінет — старе посилання на розклад уже не працює, а коди забуто', async function () {
  var t = before({ calToken: 'abc', gcal: { secret: 'x', url: 'y' } });
  same(t.links(), 1, 'доти посилання відкрите');
  await t.start();
  same(t.links(), 0, 'відкликано');
  same(t.kept(), 'nav', 'у профілі лишилось решта, без кодів календаря');
  same(JSON.parse(t.w.local.getItem('mathhub.db.v1')).tutor.calToken, undefined, 'і в збереженій базі теж');
  await t.start();
  same(t.asked.join(), 'DELETE', 'вдруге сервер не турбуємо');
});

scenario('Немає мережі чи сервер відмовив — код лишається, наступного разу спробуємо ще', async function () {
  var t = before({ calToken: 'abc', gcal: { secret: 'x' } });
  t.w.down = true; await t.start(); t.w.down = false;
  same(t.kept(), 'calToken,gcal,nav', 'без мережі нічого не забуто');
  t.refuses = true; await t.start(); t.refuses = false;
  same([t.links(), t.kept()], [1, 'calToken,gcal,nav'], 'сервер відмовив — теж');
  await t.start();
  same([t.links(), t.kept()], [0, 'nav'], 'зʼявилась мережа — відкликано');
});

scenario('Був лише запис через скрипт, без посилання — код просто забуто', async function () {
  var t = before({ gcal: { secret: 'x', on: 1 } });
  await t.start();
  same([t.asked.length, t.kept()], [0, 'nav'], 'на сервері прибирати нічого');
  t.w.S.save = function () { t.saves++; };
  t.w.screen.Cloud.dropCalendar(); await settle();
  same(t.saves, 0, 'далі прибирати нічого — базу дарма не переписуємо');
});

scenario('У налаштуваннях і на уроці про Google Календар ні слова', function () {
  var w = cab.world(), id = w.lesson(w.student('Проба'), '2026-12-20T10:00:00');
  w.screen.RecSync.pending = function () { return 0; };
  ok(!/календар/i.test(w.V.settings({ query: {}, parts: ['settings'] })), 'налаштування');
  w.forms();
  w.F.lesson(id);
  var said = w.shown[0].buttons.filter(Boolean).map(function (b) { return b.label; });
  ok(said.indexOf('Видалити') >= 0 && !/календар/i.test(said.join()), 'кнопки уроку: ' + said.join(', '));
});

cab.run();
