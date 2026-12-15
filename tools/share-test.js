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

scenario('Немає звʼязку: пробуємо дедалі рідше, а не щохвилини', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-08-01T18:00:00', { link: 'код-а', on: OLD });
  w.down = true;
  await w.minutes(180);
  ok(w.tries >= 3 && w.tries <= 9, 'за три години — кілька спроб (було ' + w.tries + ')');
  same(await w.warned(), [a], 'недоставлений урок видно');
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

T.run();
