/* Екран дошки: шапка, кнопки, чию дошку відкрив урок — і що з того бачить
   учень. Які дошки чиї, вирішує store.js (store-test.js: S.boardOf,
   S.boardLesson).

   Запуск:  node tools/boardview-test.js

   Кабінет і сервер — tools/cabinet.js. */

'use strict';
var T = require('./cabinet');
var world = T.world, ok = T.ok, same = T.same, settle = T.settle, scenario = T.scenario, MINUTE = T.MINUTE;

/* Урок, на якому дошки ще не відкривали. */
function plan(w, student, date) {
  return w.S.add('lessons', { studentId: student, date: date, status: 'planned', price: 500 }).id;
}

/* Шапка дошки, як її бачить репетитор: підпис і чия в ній позначка «Проведено». */
function header(w, lesson) {
  var html = w.V.board(lesson), done = /data-act="board-done" data-arg="([^"]+)" role="checkbox" aria-checked="(\w+)"/.exec(html);
  return { sub: /board-top__sub">([^<]*)</.exec(html)[1], done: done[1], on: done[2] === 'true' };
}

/* 12.12: «а що робить ця кнопка? бо клікаючи на неї, нічого не змінилося» —
   на слайді не було жодного креслення, підписувати було нічого. */
scenario('«Розміри» — лише на слайді, де є що підписати', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-13T19:00:00'), button = w.part('[data-act="board-measures"]');
  w.open(a);
  same(button.hidden, true, 'на слайді самі записи — кнопки немає');
  var arc = w.draw({ id: 'it_arc', t: 'q', o: [300, 300], r: 80, a: 0, b: 1, c: '#000', w: 2 });
  same(button.hidden, false, 'провели дугу циркулем — кнопка зʼявилась');
  w.V.boardActions['board-measures']();
  same(arc.m, 1, 'натиснули — градуси підписано');
  w.V.boardActions['board-measures']();
  same(arc.m, 0, 'ще раз — сховано');
  w.V.boardActions['board-slide-add']();
  same(button.hidden, true, 'новий чистий слайд — кнопки знов немає');
});

/* ---------- Одна дошка на всі уроки учня (рішення 12.12.26) ---------- */

/* 12.12: «відкрив заняття за 13, але ж відкривається насправді за 5-те.
   Походу треба, щоб була одна дошка на всі заняття, буду тоді робити більше
   слайдів». У шапці стояло «05.12.26 18:00, Проведено». */
scenario('Відкрили урок 13.12: дошка та сама, що почали 05.12, а шапка — про 13.12', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-05T18:00:00'), b = plan(w, st, '2026-12-13T19:00:00');
  same(header(w, b), { sub: 'Мусаед · 13.12.26 19:00', done: b, on: false }, 'у шапці — сьогоднішній урок, і «Проведено» — про нього');
  w.open(b);
  same(w.V.boardMountedFor(), b, 'адреса лишається адресою цього уроку');
  w.V.boardActions['board-slide-add']();
  w.leave();
  same([w.S.getBoard(a).slides.length, w.S.getBoard(b)], [2, null], 'новий слайд ліг на ту саму дошку, другої не завелось');

  w.V.boardActions['board-done'](b, { getAttribute: function () { return 'false'; } });
  same([w.S.get('lessons', b).status, header(w, b).on], ['done', true], 'провели саме цей урок');
});

scenario('Посилання одне на всі уроки, а на сторінці учня — теперішній урок', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-05T18:00:00', { link: 'код' }), b = plan(w, st, '2026-12-13T19:00:00');
  w.open(b);
  w.V.boardActions['board-share']();
  same(w.win.title, 'Посилання для учня', '«Надіслати учню» показує посилання, яке в учня вже є');
  w.win.press('Закрити');
  w.V.boardActions['board-slide-add']();
  w.leave();
  await settle();
  ok(/13\.12\.26 19:00/.test(w.page('код')) && !/05\.12\.26/.test(w.page('код')), 'учень бачить дату уроку, який зараз');
  same(w.ofLesson('код'), a, 'а сервер і далі знає дошку під її номером — записи учня йдуть на неї');
});

scenario('Портал учня: урок без своєї дошки веде на ту саму, і посилання одне', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-05T18:00:00'), b = plan(w, st, '2026-12-13T19:00:00');
  var urls = await Promise.all([w.V.publishLessonBoard(a), w.V.publishLessonBoard(b)]);
  ok(urls[0] && urls[0] === urls[1], 'обидва уроки — за одним посиланням');
  same(w.pages(), 1, 'і сторінка на сервері одна');
});

scenario('Домашнє, задане на уроці 13.12, — за цим уроком', async function () {
  var w = world(), st = w.student('Мусаед'), b, given = null;
  w.lesson(st, '2026-12-05T18:00:00');
  b = plan(w, st, '2026-12-13T19:00:00');
  w.F.homework = function (id, preset) { given = preset; };
  w.open(b);
  w.V.boardActions['board-hw']();
  w.win.press('Задати ДЗ');
  same(given && [given.studentId, given.lessonId], [st, b], 'учень і урок — ті, що в шапці');
});

/* Дошка лежить під номером уроку, на якому її почали: видалити його —
   стерти всі слайди учня, а не один урок. */
scenario('Видаляють урок, на якому лежить дошка: сказано, що зникне і як її зберегти', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-05T18:00:00'), b = plan(w, st, '2026-12-13T19:00:00');
  w.F.lesson(a);
  w.win.press('Видалити');
  ok(/зникне дошка учня: 1 слайд\..*скасуйте урок замість видалення/.test(w.win.text), 'вікно: ' + w.win.text);
  w.F.lesson(b);
  w.win.press('Видалити');
  ok(!/дошк/.test(w.win.text), 'урок без своєї дошки — про дошку ні слова');
  w.win.press('Так, видалити');
  same([w.S.get('lessons', b), w.S.getBoard(a).slides.length], [null, 1], 'його видалили — дошка на місці');
});

/* Огляд v274: у браузері, куди дошки ще не доїхали (свіжий, чи після втрати
   даних), попередження не було — а видалення стирало всю дошку учня. */
scenario('Видаляють урок, під яким дошка учня, там, де її копії ще немає: попередження те саме', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-05T18:00:00');
  w.S.db().boards = w.S.db().boards.filter(function (b) { return b.lessonId !== a; });
  w.S.get('lessons', a).hasBoard = 1;
  w.F.lesson(a);
  w.win.press('Видалити');
  ok(/зникне дошка учня\..*скасуйте урок замість видалення/.test(w.win.text), 'вікно: ' + w.win.text);
});

/* У пʼяти учнів дошок кілька — з часів, коли в кожного уроку була своя. */
scenario('Окремі давні дошки лишаються на своїх уроках, і видно, яку відкрив новий урок', async function () {
  var w = world(), st = w.student('Аня'), old = w.lesson(st, '2026-09-05T18:00:00');
  await w.wait(MINUTE);
  w.lesson(st, '2026-12-05T18:00:00');
  var next = plan(w, st, '2026-12-13T19:00:00');
  same(header(w, old).sub, 'Аня · 05.09.26 18:00', 'давній урок відкриває свою дошку');
  same(header(w, next).sub, 'Аня · 13.12.26 19:00 · дошка від 05.12.26', 'новий — останню, і сказано, від якого вона уроку');
});

/* Огляд v274: репетитор відкрив давню дошку з вересня, щоб показати старе
   пояснення, щось там поправив — і наступні уроки відкривали вже її, а учень
   чекав на справжній. */
scenario('Подивились і поправили давню дошку — уроки й далі відкривають дошку учня', async function () {
  var w = world(), st = w.student('Аня'), old = w.lesson(st, '2026-09-05T18:00:00');
  await w.wait(MINUTE);
  var home = w.lesson(st, '2026-12-05T18:00:00'), today = plan(w, st, '2026-12-15T19:00:00');
  w.open(today);
  same(w.V.boardCurrent().lessonId, home, 'сьогоднішній урок — на дошці учня');
  w.leave();
  same(w.S.get('students', st).board, home, 'і це записано в учні');
  await w.wait(MINUTE);
  w.open(old);
  w.V.boardActions['board-slide-add']();
  w.leave();
  same(w.S.get('students', st).board, home, 'давня дошка, відкрита й поправлена, дошкою учня не стала');
  w.open(today);
  same(w.V.boardCurrent().lessonId, home, 'сьогоднішній урок — знову на дошці учня');
  w.leave();
});

T.run();
