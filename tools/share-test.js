/* Надсилання уроку учневі: що насправді бачить учень за посиланням.

   Запуск:  node tools/share-test.js

   Кабінет і сервер — tools/cabinet.js. */

'use strict';
var T = require('./cabinet');
var world = T.world, ok = T.ok, same = T.same, settle = T.settle, scenario = T.scenario, OLD = T.OLD, MINUTE = T.MINUTE;

/* 10.12.2026: «Учень бачить старе: Cannot read properties of null (reading
   'board')» — а сторінка тоді саме дійшла. */
scenario('Репетитор вийшов із дошки, поки урок ще їхав до учня', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  same(w.road.length, 1, 'урок поїхав');
  w.leave();
  await w.arrive();
  same(w.sees('код-а'), 'урок', 'учень його бачить');
  same(await w.warned(), [], 'і кабінет не каже, що учень бачить старе');
});

scenario('Поки урок їхав, репетитор відкрив дошку іншого учня', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  var b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00', { link: 'код-б', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  w.open(b);
  await w.arrive();
  same([w.sees('код-а'), w.sees('код-б')], ['урок', 'нічого'], 'дійшов лише перший урок');
  same(await w.warned(), [b], 'кабінет знає, що другого учень ще не бачить');
});

scenario('Нове посилання лишається за своїм уроком, хай би що відкрили тим часом', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00'), b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00');
  w.hold = true;
  w.open(a);
  await w.press('Створити посилання');
  w.open(b);
  await w.arrive();
  same(w.link(b), null, 'на дошці другого учня чужого посилання немає');
  ok(!!w.link(a), 'посилання є в уроці, для якого його робили');
  same(w.ofLesson(w.link(a)), a, 'і веде воно на цей урок');

  var c = w.lesson(w.student('Третій'), '2026-12-07T18:00:00');
  w.open(c);
  await w.press('Створити посилання');
  w.leave();
  await w.arrive();
  same(w.ofLesson(w.link(c)), c, 'вийшли з дошки зовсім — посилання теж не губиться');
});

scenario('Відкликали посилання й одразу відкрили дошку іншого учня', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а' });
  var b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00', { link: 'код-б' });
  w.open(a);
  await w.wait(MINUTE);
  w.hold = true;
  await w.press('Відкликати');
  w.hold = false;
  w.open(b);
  await w.arrive();
  same([w.link(a), w.sees('код-а')], [null, 'нічого'], 'відкликане не відкривається');
  same([w.link(b), w.sees('код-б')], ['код-б', 'урок'], 'посилання другого учня живе');
});

scenario('Відкликали посилання, поки сторінка ще їхала', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  await w.press('Відкликати');
  var page = w.road[0];
  same([page.what, w.road[1].what], ['сторінка', 'відкликання'], 'обидва запити в дорозі');
  w.hold = false;
  w.road[1].lands();
  await settle();
  page.lands();                                       // велика сторінка дійшла останньою
  await settle();
  same([w.link(a), w.sees('код-а')], [null, 'нічого'], 'відкликане не оживає');
});

scenario('Відкликати не вийшло: посилання й далі працює, і це видно', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а' });
  w.open(a);
  await w.wait(MINUTE);
  w.down = true;
  await w.press('Відкликати');
  same([w.link(a), w.sees('код-а')], ['код-а', 'урок'], 'посилання лишилось на місці');
  ok(/^err: Не вдалося відкликати/.test(w.toasts[w.toasts.length - 1]), 'репетитор про це знає');
});

/* 12.12.2026: після переїзду 08.12 не відкривались 11 посилань із 25 —
   сторінка переїжджала лише тоді, коли репетитор відкривав дошку. */
scenario('Сторінка лишилась на старому сервері: кабінет досилає її сам', async function () {
  var w = world(), st = w.student('Перший');
  var a = w.lesson(st, '2026-08-01T18:00:00', { link: 'код-а', on: OLD }), last = w.lesson(st, '2026-12-05T18:00:00');
  var other = w.lesson(w.student('Другий'), '2026-12-06T18:00:00');
  same(await w.warned(), [a], 'у «Чи все ціле» про це сказано');
  w.open(other);
  await w.minutes(10);
  same(w.sees('код-а'), 'нічого', 'поки дошка відкрита, урокові не заважаємо');
  w.leave();
  await w.minutes(1);
  same(w.sees('код-а'), 'урок', 'дошку закрили — за хвилину посилання відкривається');
  same(await w.warned(), [], 'і попередження зникло');
  same(w.S.studentBoard(st).lessonId, last, 'остання дошка учня та сама: досланий давній урок її не підмінив');
});

/* 23.12: «прибери купу дошок на кожен урок» — у кожного учня дошка одна. Давнє
   посилання, яке в учня лишилось, має вести на неї ж, а не на стару. */
scenario('Окремі давні дошки: кабінет сам складає їх на дошку учня, і давні посилання ведуть туди', async function () {
  var w = world(), st = w.student('Аня');
  var old = w.lesson(st, '2026-07-30T18:00:00', { link: 'код-давній', on: 'https://old.example' }), bare = w.lesson(st, '2026-08-20T18:00:00');
  var home = w.lesson(st, '2026-12-05T18:00:00', { link: 'код' }), other = w.lesson(w.student('Олег'), '2026-12-06T18:00:00');
  function strip() { return w.S.getBoard(home).slides.map(function (s) { return s.title; }).join(', '); }
  w.open(other);
  await w.minutes(5);
  same(strip(), '', 'поки дошка відкрита, нічого не рухаємо');
  w.leave();
  w.screen.BoardOps = { caughtUp: function () { return Promise.resolve(!w.down); } };
  w.down = true;
  await w.minutes(5);
  same(strip(), '', 'немає звʼязку — теж: посилання лишилось би на старій дошці');
  w.down = false;
  await w.minutes(40);
  same(strip(), '30 липня, 20 серпня, ', 'дошку закрили, звʼязок є — давні вже слайдами');
  same(JSON.parse(w.page('код-давній')), { moved: 'код' }, 'давнє посилання переадресовує на дошку учня');
  same([w.sees('код'), await w.warned()], ['урок', []], 'посилання учня живе, і «Чи все ціле» спокійне');
  same([old, bare, home].map(function (l) { return w.S.boardOf(l); }).join(), [home, home, home].join(), 'дошка одна на всі уроки');
  var n = w.tries;
  await w.minutes(30);
  same(w.tries - n, 0, 'і більше нічого не шле');
});

scenario('Посилання на дошку учня ще не дали — сам кабінет його не дає, і давня дошка з посиланням чекає', async function () {
  var w = world(), st = w.student('Аня');
  var old = w.lesson(st, '2026-07-30T18:00:00', { link: 'код-давній' });
  var home = w.lesson(st, '2026-12-05T18:00:00');
  await w.minutes(3);
  same([w.link(home) || 'немає', w.S.boardOf(old) === old, w.sees('код-давній')], ['немає', true, 'урок'], 'нічого нового учневі не відкрито, давнє посилання працює');
  await w.V.publishLessonBoard(home);
  await w.minutes(3);
  same([w.S.boardOf(old) === home, JSON.parse(w.page('код-давній')).moved === w.link(home)], [true, true], 'дали — складено, і давнє веде туди ж');
});

scenario('Матеріали, відкриті учневі за давнім посиланням, — і за новим', async function () {
  var w = world(), st = w.student('Аня'), m = w.S.add('materials', { title: 'Таблиця', type: 'link', url: 'https://x/t' }).id, k = w.S.add('materials', { title: 'Формули', type: 'link', url: 'https://x/f' }).id;
  var old = w.lesson(st, '2026-07-30T18:00:00', { link: 'код-давній' }), home = w.lesson(st, '2026-12-05T18:00:00', { link: 'код' });
  w.S.getBoard(old).share.materials = [m, k];
  w.S.getBoard(home).share.materials = [k];
  await w.minutes(3);
  same(w.S.getBoard(home).share.materials, [k, m], 'обидва, без повторів');
});

scenario('Звʼязок зник між посиланням і складанням, а давню дошку тим часом дописали', async function () {
  var w = world(), st = w.student('Аня'), here = false;
  var old = w.lesson(st, '2026-07-30T18:00:00', { link: 'код-давній' }), home = w.lesson(st, '2026-12-05T18:00:00', { link: 'код' });
  w.screen.BoardOps = { caughtUp: function () { return Promise.resolve(here); } };
  await w.minutes(1);
  await w.V.republishLesson(old);
  here = true;
  await w.minutes(30);
  same([w.S.boardOf(old) === home, w.page('код-давній')], [true, '{"moved":"код"}'], 'давнє посилання однаково веде на дошку учня');
});

scenario('Цей браузер ще не дочитав давню дошку — складати рано', async function () {
  var w = world(), st = w.student('Аня'), asked = [], fresh = false;
  var old = w.lesson(st, '2026-07-30T18:00:00'), home = w.lesson(st, '2026-12-05T18:00:00');
  var opened = false;
  function none() { return Promise.resolve(); }
  w.screen.BoardOps = { leave: none, prepare: none, pull: none, record: none, caughtUp: function (id) { asked.push(id); if (fresh && !opened) { opened = true; w.open(home); } return Promise.resolve(fresh); } };
  await w.minutes(3);
  same(w.S.getBoard(home).slides.length, 1, 'сервер не відповів, що все тут, — нічого не рухаємо');
  fresh = true;
  await w.minutes(10);
  same([w.S.getBoard(home).slides.length, opened], [1, true], 'поки сервер відповідав, дошку відкрили — під руками нічого не рухається');
  var n = asked.length;
  await w.minutes(30);
  same(asked.length - n, 0, 'і поки вона відкрита, сервер не питаємо');
  w.leave();
  await w.minutes(1);
  same([w.S.getBoard(home).slides.length, asked.indexOf(old) >= 0 && asked.indexOf(home) >= 0], [2, true], 'закрили — дочитав обидві й склав');
});

scenario('Одна дошка не складається — решті це не заважає', async function () {
  var w = world(), a = w.student('Аня'), b = w.student('Боря');
  var bad = w.lesson(a, '2026-07-01T18:00:00'), aHome = w.lesson(a, '2026-12-05T18:00:00');
  w.lesson(b, '2026-08-01T18:00:00');
  var bHome = w.lesson(b, '2026-12-06T18:00:00'), asks = 0;
  w.screen.BoardOps = { caughtUp: function (id) { if (id === bad) asks++; return Promise.resolve(id !== bad); } };
  await w.minutes(60);
  same([w.S.getBoard(aHome).slides.length, w.S.getBoard(bHome).slides.length], [1, 2], 'в Борі дошка одна, Анина чекає');
  ok(asks >= 3 && asks <= 8, 'і питаємо про неї дедалі рідше: ' + asks);
});

scenario('Немає звʼязку: пробуємо дедалі рідше, а не щохвилини', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-08-01T18:00:00', { link: 'код-а', on: OLD });
  w.down = true;
  await w.minutes(180);
  ok(w.tries >= 3 && w.tries <= 9, 'за три години — кілька спроб (було ' + w.tries + ')');
  same(await w.warned(), [a], 'недоставлений урок видно');
  same(await w.V.publishLessonBoard(a), '', 'а посилання, що не відкривається, портал учневі не дає');
  w.down = false;
  await w.minutes(180);
  same(w.sees('код-а'), 'урок', 'звʼязок повернувся — урок дійшов');
});

/* Урок від 27.08: його надіслали, коли картинок на компʼютері не було
   (пропажа 04.12), а повернуті 09.12 до учня так і не поїхали. */
scenario('Картинка знайшлась уже після того, як урок надіслали', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-08-27T18:00:00', { link: 'код-а', on: OLD, pic: 'img_a' });
  await w.minutes(1);
  same(w.sees('код-а'), 'урок', 'урок поїхав без картинки: її немає ніде');
  same(await w.warned(), [], 'досилати нічого');
  var sent = w.tries;
  await w.minutes(60);
  same(w.tries, sent, 'і дарма не надсилаємо');
  w.here.img_a = new Blob(['x'], { type: 'image/webp' });
  same(await w.warned(), [a], 'картинку повернули — кабінет знає, що учень її не бачить');
  await w.minutes(1);
  same(w.sees('код-а'), 'урок і картинку', 'і досилає сам');
  same(await w.warned(), [], 'тепер усе на місці');
});

/* Огляд v274: перша відправка зірвалась (Starlink), а посилання вже
   роздавалось — у порталі й у «Надіслати учню»; учень відкривав «Урок більше
   не доступний», а «Чи все ціле» казало про «старий сервер». */
scenario('Сторінка ще не доїхала: посилання ніде не видається, а кабінет дошле її сам', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2026-12-05T18:00:00');
  function link(p) { return p.then(function (u) { return u || 'нічого'; }, function () { return 'нічого'; }); }
  w.down = true;
  same([await link(w.V.publishLessonBoard(a)), await link(w.V.publishLessonBoard(a))], ['нічого', 'нічого'],
    'портал двічі не зміг відправити сторінку — і посилання учневі не дав');
  same((await w.V.staleForStudents()).map(function (r) { return r.why; }), ['ще не відправлено'], '«Чи все ціле» каже, як є');
  w.open(a);
  w.V.boardActions['board-share']();
  same(w.win.title, 'Надіслати дошку учню', '«Надіслати учню» не показує посилання, за яким нічого немає');
  w.win.press('Скасувати');
  w.leave();
  w.down = false;
  await w.minutes(1);
  var url = await w.V.publishLessonBoard(a);
  same([w.sees(w.link(a)), !!url], ['урок', true], 'звʼязок повернувся — кабінет дослав сам, і тепер посилання є');
});

/* Огляд v274: учня вчать без записів на дошці — її лише раз відкрили з
   розкладу, — а домашнє задають з рядка уроку. Портал не давав жодного
   посилання: дошка порожня, а завдання привʼязане до іншого уроку. */
scenario('Домашнє на уроці без записів на дошці: у порталі є посилання, на сторінці — завдання', async function () {
  var w = world(), st = w.student('Аня');
  var today = w.S.add('lessons', { studentId: st, date: '2026-12-15T19:00:00', status: 'done', price: 500 }).id;
  var next = w.S.add('lessons', { studentId: st, date: '2026-12-17T19:00:00', status: 'planned', price: 500 }).id;
  w.open(today);
  w.leave();
  w.S.add('homeworks', { studentId: st, lessonId: next, title: 'Задача 7', status: 'assigned' });
  ok(!!(await w.V.publishLessonBoard(next)), 'у порталі в учня є кнопка «Відкрити урок»');
  ok(/Задача 7/.test(w.page(w.link(w.S.boardOf(next)))), 'а на сторінці — завдання');
});

/* Огляд v274: домашнє, задане з рядка уроку чи картки учня (не з дошки),
   доходило до учня лише тоді, коли репетитор наступного разу відкривав і
   закривав дошку — зазвичай уже після терміну. */
scenario('Домашнє задали поза дошкою — сторінка учня оновлюється сама', async function () {
  var w = world(), st = w.student('Аня'), home = w.lesson(st, '2026-12-05T18:00:00', { link: 'TK' });
  var next = w.S.add('lessons', { studentId: st, date: '2026-12-17T19:00:00', status: 'planned', price: 500 }).id;
  w.open(home);
  w.V.boardActions['board-slide-add']();
  w.leave();
  await settle();
  ok(/05\.12\.26|17\.12\.26/.test(w.page('TK')) && !/Задача 9/.test(w.page('TK')), 'сторінка учня свіжа, завдання ще немає');
  w.S.add('homeworks', { studentId: st, lessonId: next, title: 'Задача 9', status: 'assigned' });
  await w.minutes(1);
  ok(/Задача 9/.test(w.page('TK')), 'за хвилину завдання на сторінці — дошку ніхто не відкривав');
  same(await w.warned(), [], 'і «Чи все ціле» спокійне');
});

/* Пауза між спробами — для сторінки, що не доходить. Нове домашнє — нова
   сторінка, її не треба тримати в черзі за попередніми. */
scenario('Домашнє міняли кілька разів поспіль: кожна зміна на сторінці за хвилину', async function () {
  var w = world(), st = w.student('Аня'), home = w.lesson(st, '2026-12-05T18:00:00', { link: 'TK' });
  var next = w.S.add('lessons', { studentId: st, date: '2026-12-17T19:00:00', status: 'planned', price: 500 }).id;
  var seen = [];
  for (var i = 1; i <= 4; i++) {
    w.S.add('homeworks', { studentId: st, lessonId: next, title: 'Задача ' + i + '0', status: 'assigned' });
    await w.minutes(1);
    seen.push(new RegExp('Задача ' + i + '0').test(w.page('TK')) ? 'є' : 'немає');
  }
  same(seen, ['є', 'є', 'є', 'є'], 'кожне нове завдання доїхало за хвилину');
  ok(home, 'урок із дошкою є');
});

T.run();
