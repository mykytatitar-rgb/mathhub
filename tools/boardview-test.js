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

/* Дотик до «Дошка» вгорі сторінки учня, як його розбирає кабінет (дія й
   аргумент кнопки): куди він поведе. Кнопки немає — null; є, а не веде нікуди, — «нікуди». */
function heroBoard(w, page) {
  var b = /data-act="(student-board)" data-arg="([^"]+)"/.exec(page.split('class="tabs')[0]);
  return b && (w.goes(function () { w.V.studentActions[b[1]](b[2]); }) || 'нікуди');
}

/* 26.12: «дошка учня не помітна, не явна» — була однією з пʼяти однакових кнопок у шапці. */
scenario('Сторінка учня: дошка — перша й найпомітніша картка, і вхід до неї один', async function () {
  var w = world(), st = w.student('Вікрам'), none = w.student('Без уроків');
  w.lesson(st, '2026-12-13T19:00:00');
  var page = w.V.student(st), cards = page.match(/<button class="quick[^>]*>/g);
  same([/quick--board/.test(cards[0]), /data-act="student-board"/.test(cards[0]), cards.length], [true, true, 3], 'перша картка, поруч «Наступний урок» і «Баланс»');
  same(page.match(/data-act="student-board"/g).length, 1, 'другої такої кнопки в шапці немає');
  same(/student-board/.test(w.V.student(none)), false, 'уроків ще не було — і дошки немає');
});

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

/* 13.12: «учень до речі був на дошці сьогодні, але не відмічено це» — колонка
   «Що робив учень» показувала лише написане, а він заходив і нічого не писав. */
scenario('Що робив учень: видно, коли заходив, навіть якщо нічого не написав', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-13T19:00:00');
  function visit(lesson, who, from, to) { w.visits.push({ lesson_id: lesson, who: who, device: 'телефон', started_at: from, last_at: to }); }
  // свіжіші — першими, як їх віддає сервер; час місцевий, щоб перевірка не залежала від поясу
  visit(a, 'student', '2026-12-13T12:41:00', '2026-12-13T12:50:00');     // перезавантажив сторінку
  visit(a, 'tutor', '2026-12-13T12:00:00', '2026-12-13T13:00:00');
  visit(a, 'student', '2026-12-13T12:05:00', '2026-12-13T12:40:00');
  visit('les_чужа', 'student', '2026-12-13T11:00:00', '2026-12-13T11:30:00');
  visit(a, 'student', '2026-12-11T17:00:00', '2026-12-11T17:20:00');
  var box = w.part('[data-stlog]');
  box.hidden = true;
  w.open(a);
  w.V.boardActions['board-stlog']();
  await settle();
  var rows = box.innerHTML.split('board-log__row').slice(1).map(function (r) { return r.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); });
  same(rows.length, 2, 'два заходи учня: 11.12 і сьогодні (перезавантажена сторінка — той самий захід, ваші й чужі не рахуються): ' + rows.join(' | '));
  ok(/сьогодні 12:05–12:50/.test(rows[0]) && /телефон/.test(rows[0]), 'свіжіший угорі — коли й з чого: ' + rows[0]);
  same(w.asked.length, 1, 'колонку відкрили — один запит на сервер');
  await w.wait(5000);
  same(w.asked.length, 1, 'поки відкрита, вона оновлюється щокілька секунд — а сервер питаємо не частіше ніж раз на хвилину');
});

/* 16.12, рішення Микити: той самий раз — перерва до 6 хв (правило сторінки
   учня плюс хвилина запасу); пристрої злитих заходів — через « + ». */
scenario('Що робив учень: телефон і компʼютер разом чи впритул — один рядок з обома, перерва 7 хв — окремо', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-13T19:00:00');
  function visit(device, from, to) { w.visits.push({ lesson_id: a, who: 'student', device: device, started_at: from, last_at: to }); }
  // свіжіші — першими, як їх віддає сервер
  visit('телефон', '2026-12-13T13:12:00', '2026-12-13T13:20:00');      // повернувся за 7 хв — новий раз
  visit('телефон', '2026-12-13T12:55:00', '2026-12-13T13:05:00');      // за 5 хв — той самий; телефон двічі не пишемо
  visit('компʼютер', '2026-12-13T12:36:00', '2026-12-13T12:45:00');    // сів і за компʼютер, телефон ще відкритий
  visit('телефон', '2026-12-13T12:05:00', '2026-12-13T12:50:00');
  var box = w.part('[data-stlog]');
  box.hidden = true;
  w.open(a);
  w.V.boardActions['board-stlog']();
  await settle();
  var rows = box.innerHTML.split('board-log__row').slice(1).map(function (r) { return r.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); });
  same(rows.length, 2, 'два рази: ' + rows.join(' | '));
  ok(/8 хв сьогодні 13:12–13:20 · телефон/.test(rows[0]), 'після перерви 7 хв — окремий рядок: ' + rows[0]);
  ok(/60 хв сьогодні 12:05–13:05 · телефон \+ компʼютер(?! \+)/.test(rows[1]),
    'разом і впритул — один рядок до останнього виходу, обидва пристрої: ' + rows[1]);
});

/** Рамки «тут був учень» на дошці: «x1,y1,x2,y2=підпис …». */
function seen(eng) { return eng.spots().map(function (s) { return s.r.join() + '=' + (s.label || ''); }).join(' '); }

/* 26.12: «хочу мати змогу бачити усюди, де був учень на дошці». Натиснув слайд під заходом — рамками всі місця,
   де учень на ньому зупинявся, і скільки там пробув; ще раз — рамок немає. Угорі колонки — те саме за всі рази. */
scenario('Що робив учень: усі місця, де був, і скільки там пробув', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2027-01-13T19:00:00'), b = w.S.getBoard(a);
  b.slides.push({ id: 'sl-2', title: 'Задачі', items: [] });
  w.S.saveBoard(b);
  var s1 = b.slides[0].id, L = [0, 0, 400, 700], M = [0, 600, 400, 1300], R = [500, 0, 900, 700];
  function visit(from, to, trail) { w.visits.push({ lesson_id: a, who: 'student', device: 'телефон', started_at: from, last_at: to, trail: trail }); }
  visit('2027-01-13T12:00:00', '2027-01-13T12:06:00', [{ s: s1, a: 0, b: 40, v: L }, { s: s1, a: 42, b: 162, v: M }, { s: 'sl-2', a: 163, b: 193, v: R },
    { s: s1, a: 195, b: 215, v: [5, 10, 405, 710] }, { s: 'sl-2', a: 300, b: 300, v: L }]);
  visit('2027-01-10T12:00:00', '2027-01-10T12:01:00', [{ s: 'sl-2', a: 0, b: 60, v: R }]);
  var box = w.part('[data-stlog]');
  box.hidden = true; box.offsetWidth = 320;
  w.open(a); w.V.boardActions['board-stlog'](); await settle();
  function rows() { return box.innerHTML.split('board-log__row').slice(1).map(function (r) { return r.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }); }
  function chips() { return box.innerHTML.match(/data-act="board-stvisit-go" data-arg="[^"]+"/g).map(function (m) { return /data-arg="([^"]+)"/.exec(m)[1]; }); }
  ok(/^За всі рази · 7 хв/.test(rows()[0]) && /Слайд 1 3 хв Задачі 2 хв/.test(rows()[0]), 'угорі — усе разом: ' + rows()[0]);
  ok(/Слайд 1 3 хв → Задачі 30 с/.test(rows()[1]), 'під заходом — скільки пробув на кожному слайді: ' + rows()[1]);
  var eng = w.V.boardEngine(), go = w.V.boardActions['board-stvisit-go'], c = chips();
  go(c[2]);
  same(seen(eng), '0,0,400,700=1 · 1 хв 0,600,400,1300=2 · 2 хв', 'два місця за порядком; повернувся туди ж — той самий час разом');
  ok(eng.spots()[1].part === 1 && eng.spots()[0].part === 0.5, 'де пробув довше — темніше');
  var p = eng.toScreen(0, 0), q = eng.toScreen(400, 1300);
  ok(p.y >= 0 && q.y <= eng.cssH && q.x <= eng.cssW - 320, 'усі місця — на екрані, поруч із колонкою');
  ok(/class="board-log__place is-on"[^>]*data-arg="/.test(box.innerHTML), 'кнопка каже, що саме показано');
  go(c[2]); same([seen(eng), /is-on/.test(box.innerHTML)].join(), ',false', 'ще раз — рамок немає');
  go(c[1]); same([eng.slide.id, seen(eng)].join(), 'sl-2,500,0,900,700=1 · 2 хв 0,0,400,700=2', 'за всі рази: час з двох днів разом; зазирнув на мить — без часу');
  w.V.boardActions['board-stlog'](); same(seen(eng), '', 'закрив колонку — рамок немає');
});

/* 26.12: «якщо питання не має в полі зору, тоді я маю якось бачити, як його знайти». */
scenario('Питання учня: кнопка в шапці каже скільки й веде до них, хоч на іншому слайді', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2027-01-13T19:00:00'), b = w.S.getBoard(a);
  function ask(id, x, v) { return { id: id, t: 'ask', by: 'student', a: [x, 0, x + 100, 50], v: v, pubAt: 1 }; }
  b.slides.push({ id: 'sl-2', title: 'Задачі', items: [ask('q2', 9000, 'звідки 3?')] });
  w.S.saveBoard(b);
  require('vm').runInContext(require('fs').readFileSync(require('path').join(__dirname, '../share/engine/asks.js'), 'utf8'), w.screen);
  var host = w.live('[data-host]'), btn = w.live('[data-ask-btn]'), label = w.live('span'), on = [];
  btn.querySelector = function () { return label; };
  w.screen.document.getElementById('board-canvas').parentElement = host;
  w.open(a); await w.wait(1000); await settle();
  var eng = w.V.boardEngine(), click = w.V.boardActions['board-asks'];
  same([btn.hidden, label.textContent], [false, ' 1'], 'питання на іншому слайді — кнопка вже каже');
  click();
  var at = eng.toScreen(9000, 0);
  ok(eng.slide.id === 'sl-2' && at.x > 0 && at.x < eng.cssW, 'натиснув — той слайд, і питання на екрані');
  ok(/звідки 3/.test(host.querySelector('.ask-card').textContent), 'картку відкрито');
  eng.lookAt(-9000, 0); click(); at = eng.toScreen(9000, 0);
  ok(at.x > 0 && at.x < eng.cssW, 'відʼїхали далеко на тому самому слайді — вертає до питання');
  host.querySelector('[data-ask-do="solve"]').click(); await w.wait(1000);
  same([btn.hidden, label.textContent], [false, ''], 'вирішено — числа немає, а кнопка лишається: давнє теж можна знайти');
  w.S.saveBoard(w.S.getBoard(a));
  eng.slide.items.length = 0; eng.opts.onChange(); await w.wait(1000);
  same(btn.hidden, true, 'питань немає зовсім — і кнопки немає');
});

scenario('Що робив учень: один раз — рядка «за всі рази» немає, а сотня місць не засипає дошку', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2027-01-13T19:00:00'), s1 = w.S.getBoard(a).slides[0].id, trail = [];
  for (var i = 0; i < 100; i++) trail.push({ s: s1, a: 10 * i, b: 10 * i + (i === 70 ? 9 : 5), v: [500 * i, 0, 500 * i + 400, 300] });
  w.visits.push({ lesson_id: a, who: 'student', device: 'телефон', started_at: '2027-01-13T12:00:00', last_at: '2027-01-13T12:20:00', trail: trail });
  var box = w.part('[data-stlog]'); box.hidden = true;
  w.open(a); w.V.boardActions['board-stlog'](); await settle();
  ok(!/За всі рази/.test(box.innerHTML), 'один захід — один рядок');
  w.V.boardActions['board-stvisit-go'](/data-act="board-stvisit-go" data-arg="([^"]+)"/.exec(box.innerHTML)[1]);
  var got = w.V.boardEngine().spots();
  ok(got.length === 40 && got.some(function (s) { return s.label === '71 · 9 с'; }), 'сорок найдовших, номери — справжні: ' + got.length);
});

/* 16.12: «хочу мати змогу бачити, де саме учень був на дошці». Під заходом —
   слайди, на яких він був; натиснув — дошка переходить туди. Заходи до 26.12 памʼятають на кожній
   зупинці лише останнє місце, тож часу на рамках немає. */
scenario('Що робив учень: де саме був — слайди заходу; натиснув — дошка там, і рамка його екрана', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2026-12-13T19:00:00');
  var b = w.S.getBoard(a);
  b.slides.push({ id: 'sl-2', items: [] }, { id: 'sl-3', title: 'Задачі ДЗ', items: [] });
  w.S.saveBoard(b);
  var s1 = b.slides[0].id;
  function visit(from, to, trail) { w.visits.push({ lesson_id: a, who: 'student', device: 'телефон', started_at: from, last_at: to, trail: trail }); }
  // свіжіші — першими, як їх віддає сервер
  visit('2026-12-13T12:25:00', '2026-12-13T12:30:00', [{ s: s1, a: 0, b: 60, v: [0, 0, 400, 700] },   // за 4 хв — той самий раз
    { s: 'sl-2', a: 100, b: 300, v: ['x', 0, 10, 10] }]);                                              // вигляд зіпсований — лише слайд
  visit('2026-12-13T12:05:00', '2026-12-13T12:21:00', [
    { s: 'sl-3', a: 0, b: 300, v: [500, 100, 900, 800] }, { s: s1, a: 360, b: 600, v: [10, 10, 300, 300] },
    { s: 'sl-gone', a: 620, b: 700, v: [0, 0, 10, 10] }, { s: 'sl-3', a: 720, b: 960, v: [600, 200, 1000, 900] }]);
  visit('2026-12-12T10:00:00', '2026-12-12T10:01:00', [{ s: s1, a: 0, b: 30, v: null }]);  // на хвилину: де саме — невідомо
  visit('2026-12-11T17:00:00', '2026-12-11T17:20:00', []);                       // давній — до сліду
  var box = w.part('[data-stlog]');
  box.hidden = true;
  w.open(a);
  w.V.boardActions['board-stlog']();
  await settle();
  function text(html) { return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  var rows = box.innerHTML.split('board-log__row').slice(1).filter(function (r) { return r.indexOf('За всі рази') < 0; });
  same(rows.length, 3, 'три рази: сьогодні (два заходи впритул), 12.12 і 11.12');
  ok(/Задачі ДЗ → Слайд 1 → Слайд 2(?! →)/.test(text(rows[0] || '')) && !/sl-gone/.test(rows[0] || ''),
    'під сьогоднішнім — слайди, де був, по разу й у тому порядку, як заходив; видаленого немає: ' + text(rows[0] || ''));
  same((rows[0] || '').split('board-stvisit-go').length - 1, 3, 'кожен слайд — один раз, хоч повертався');
  ok(!/board-stvisit-go/.test(rows[2] || ''), 'давній захід — без слайдів: тоді їх ще не записували');
  ok(/· телефон$/.test(text(rows[2] || '')), 'і рядок закінчується пристроєм — без зайвого: ' + text(rows[2] || ''));
  var go = /data-act="board-stvisit-go" data-arg="([^"]+)"[^>]*>Задачі ДЗ</.exec(rows[0] || '');
  ok(!!go, '«Задачі ДЗ» можна натиснути');
  if (go) w.V.boardActions['board-stvisit-go'](go[1]);
  var eng = w.V.boardEngine(), r = eng.viewRect();
  same(eng.slide.id, 'sl-3', 'натиснув «Задачі ДЗ» — дошка на тому слайді');
  ok(r[0] <= 600 && r[1] <= 200 && r[2] >= 1000 && r[3] >= 900, 'видно все, що він там бачив: ' + r.join(','));
  same(seen(eng), '500,100,900,800=1 600,200,1000,900=2', 'і рамки — обидва місця, де там був, за порядком');
  var one = /data-act="board-stvisit-go" data-arg="([^"]+)"[^>]*>Слайд 1</.exec(rows[0] || '');
  if (one) w.V.boardActions['board-stvisit-go'](one[1]);
  same([eng.slide.id, seen(eng)].join(), s1 + ',10,10,300,300=1 0,0,400,700=2', 'на «Слайд 1» — місця з обох заходів того самого разу');
  var two = /data-act="board-stvisit-go" data-arg="([^"]+)"[^>]*>Слайд 2</.exec(rows[0] || '');
  if (two) w.V.boardActions['board-stvisit-go'](two[1]);
  same([eng.slide.id, seen(eng)].join(), 'sl-2,', 'де саме на «Слайд 2» — невідомо: дошка на слайді, а рамки немає');
  if (one) w.V.boardActions['board-stvisit-go'](one[1]);
  var then = /data-act="board-stvisit-go" data-arg="([^"]+)"[^>]*>Слайд 1</.exec(rows[1] || '');
  if (then) w.V.boardActions['board-stvisit-go'](then[1]);
  same([eng.slide.id, seen(eng)].join(), s1 + ',', 'той самий слайд з іншого разу, де саме — невідомо: рамки від сьогоднішнього разу вже немає');
});

/* 17.12, після мутаційної перевірки: колонка витримує зіпсований слід;
   кнопки йдуть у тому порядку, як учень заходив, навіть із двох пристроїв
   нараз; рамку не ховає сама колонка (на телефоні колонка ховається);
   застаріла кнопка нічого не ламає; «Писав» — дошка на тих штрихах, і вони виділені. */
scenario('Що робив учень: зіпсований слід, два пристрої нараз, місце поруч із колонкою, «Писав» веде до штрихів', async function () {
  var w = world(), st = w.student('Аня'), a = w.lesson(st, '2026-12-13T19:00:00');
  var b = w.S.getBoard(a);
  b.slides.push({ id: 'sl-2', items: [{ id: 'st1', t: 'p', d: [700, 300, 760, 340], c: '#111', w: 3, by: 'student', pubAt: Date.parse('2026-12-13T11:00:00') }] },
    { id: 'sl-3', items: [] }, { id: 'sl-4', items: [] });
  b.slides.splice(1, 0, { id: 'hw-1', kind: 'hw', items: [] });          // ДЗ між слайдами уроку
  w.S.saveBoard(b);
  var s1 = b.slides[0].id;
  function visit(device, from, to, trail) { w.visits.push({ lesson_id: a, who: 'student', device: device, started_at: from, last_at: to, trail: trail }); }
  // свіжіші — першими. Сьогодні компʼютер з 12:00, а з 12:03 нараз і телефон
  visit('телефон', '2026-12-13T12:03:00', '2026-12-13T12:10:00', [{ s: 'sl-3', a: 0, b: 50, v: [0, 0, 300, 300] },
    { s: 'hw-1', a: 60, b: 120, v: null }, { s: '__proto__', a: 130, b: 140, v: [0, 0, 800, 600] }]);
  visit('компʼютер', '2026-12-13T12:00:00', '2026-12-13T12:10:00', [
    { s: s1, a: 0, b: 60, v: [0, 0, 400, 300] },
    null, { s: 5, a: 1 }, { s: '', a: 1 }, { s: 'sl-4', a: 'x' },            // сміття — без кнопок
    { s: 'sl-2', a: 300, b: 400, v: [0, 0, 2000, 1400] },
    { s: s1, a: 420, b: 500, v: null }]);                                      // знову слайд 1, де саме — невідомо
  var broken = [[0, 0, 10, '20'], '0,0,10,10', [0, 0, 10, 10, 10], [5, 5, 5, 10], [5, 5, 10, 5]];
  broken.forEach(function (v, i) {                                             // раніше: зіпсовані вигляди
    var day = '2026-12-0' + (8 - i);
    visit(i === 4 ? '' : 'телефон', day + 'T10:00:00', day + 'T10:05:00', [{ s: s1, a: 0, b: 60, v: v }]);   // останній — без пристрою
  });
  var box = w.part('[data-stlog]');
  box.hidden = true;
  box.offsetWidth = 320;
  w.open(a);
  w.V.boardActions['board-stlog']();
  await settle();
  function text(html) { return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function chip(row, name) { var m = new RegExp('data-act="board-stvisit-go" data-arg="([^"]+)"[^>]*>' + name + '<').exec(row || ''); return m && m[1]; }
  var rows = box.innerHTML.split('board-log__row').slice(1).filter(function (r) { return r.indexOf('За всі рази') < 0; });
  same(rows.length, 7, 'сьогоднішній раз, «Писав» і пʼять давніших разів');
  var when6 = /<small>([^<]*)<\/small>/.exec(rows[6] || '');
  ok(!!when6 && /10:00–10:05$/.test(when6[1]), 'пристрій невідомий — під заголовком лише час, без зайвого: ' + (when6 && when6[1]));
  ok(/<span class="board-log__places">(<button[^>]*>[^<]*<\/button>(<span class="board-log__to">→<\/span>)?){4}<\/span>/.test(rows[0] || ''),
    'чотири кнопки слайдів у своєму рядку, кожна закрита: ' + text(rows[0] || ''));
  ok(/Слайд 1 → Слайд 3 → ДЗ 1 → Слайд 2(?! →)/.test(text(rows[0] || '')),
    'порядок — як заходив, хоч і з двох пристроїв нараз; назви — як на стрічці (ДЗ окремо); сміття без кнопок: ' + text(rows[0] || ''));

  var eng = w.V.boardEngine();
  same('view' in eng.cam, false, 'чужий «__proto__» у сліді нічого не псує в кабінеті');
  w.V.boardActions['board-stvisit-go'](chip(rows[0], 'Слайд 1'));
  same(seen(eng), '0,0,400,300=Аня',
    'повернувся на слайд 1, а де саме — невідомо: рамка там, де бачив востаннє відомо');
  w.V.boardActions['board-stvisit-go'](chip(rows[0], 'Слайд 2'));
  var c = eng.toScreen(1000, 700);
  var c1 = eng.toScreen(0, 0), c2 = eng.toScreen(2000, 1400);
  ok(Math.abs(c.x - (eng.cssW - 332) / 2) < 1 && c1.x >= 0 && c2.x <= eng.cssW - 332,
    'усе, що бачив учень, — у вільній частині дошки й посередині неї, а не під колонкою: ' + Math.round(c1.x) + '…' + Math.round(c2.x));
  var was = [eng.slide.id, seen(eng)];
  w.V.boardActions['board-stvisit-go']('123:nope');
  w.V.boardActions['board-stvisit-go']('nope');
  same([eng.slide.id, seen(eng)].join(), was.join(), 'застаріла кнопка — нічого не стається');

  for (var i = 2; i < 7; i++) {
    w.V.boardActions['board-stvisit-go'](chip(rows[i], 'Слайд 1'));
    same([eng.slide.id, seen(eng)].join(), s1 + ',', 'зіпсований вигляд ' + JSON.stringify(broken[i - 2]) + ' — слайд є, рамки немає');
  }

  var ink = /data-act="board-stlog-go" data-arg="(\d+)"/.exec(box.innerHTML);
  w.V.boardActions['board-stlog-go'](ink && ink[1]);
  var r = eng.viewRect();
  same(eng.slide.id, 'sl-2', '«Писав» — дошка на тому слайді');
  ok(r[0] <= 700 && r[1] <= 300 && r[2] >= 760 && r[3] >= 340, 'і штрихи видно: ' + r.join(','));
  same(eng.selection.map(function (it) { return it.id; }).join(), 'st1', 'вони виділені');
  var m = eng.toScreen(730, 320);
  ok(Math.abs(m.x - (eng.cssW - 332) / 2) < 1 && Math.abs(m.y - eng.cssH / 2) < 1, 'штрихи — посередині вільної частини дошки: ' + Math.round(m.x) + ',' + Math.round(m.y));

  w.screen.innerWidth = 600;
  box.hidden = false;
  w.V.boardActions['board-stvisit-go'](chip(rows[0], 'Слайд 2'));
  c = eng.toScreen(1000, 700);
  ok(box.hidden && Math.abs(c.x - eng.cssW / 2) < 1, 'на телефоні колонка ховається, і місце — посередині: ' + Math.round(c.x));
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

/* 16.12: «коли я заходжу на урок, … що він проведений за 11.9». Зайшов зі
   сторінки учня («Уроки», порядок «Останні дошки»): зверху стояв урок 11.09,
   з якого дошку колись почали, — і шапка, і «Проведено» були про нього.
   «Купа дошок, і вони ще й не використовуються»: у того переліку кожен урок
   мав свою кнопку «Дошка», а дошка одна. */
scenario('Сторінка учня: «Дошка» — на сьогоднішньому уроці, а не на тому, з якого її почали', async function () {
  var w = world(), st = w.student('Аня'), first = w.lesson(st, '2026-09-11T09:00:00');
  var today = plan(w, st, '2026-12-13T09:00:00'), next = plan(w, st, '2026-12-16T09:00:00');
  w.local.setItem('mathhub.lessonSort', 'board');              // так було обрано в Микити
  function top(html) { return (/data-lesson="([^"]+)"/.exec(html || '') || [])[1]; }
  var page = w.V.student(st);
  same(heroBoard(w, page), '#/board/' + today, 'угорі сторінки учня — «Дошка», і відкриває вона сьогоднішній урок');
  same(header(w, today), { sub: 'Аня · 13.12.26 09:00', done: today, on: false }, 'шапка й «Проведено» — про сьогоднішній');
  ok(!/Архів дошок/.test(page), 'архіву з одним рядком «11.09» немає: дошка одна — й вона під кнопкою «Дошка»');
  var tab = w.V.student(st, 'lessons').split('class="tabs')[1];
  ok(!/Останні дошки/.test(tab), 'в «Уроках» немає переліку «останніх дошок» — дошка одна');
  same(top(tab), today, 'уроки — за датою: першим сьогоднішній, а не 11.09');
  ok(first !== today && !heroBoard(w, w.V.student(w.student('Новий'))), 'новий учень без уроків — кнопки «Дошка» немає, бо нема й уроку');

  /* Огляд 16.12: сторінку лишили відкритою на ніч — уранці «Дошка» веде на
     сьогоднішній урок, а не на той, що був «зараз», коли сторінку малювали. */
  await w.wait((2 * 24 * 60 + 17 * 60 + 50) * MINUTE);       // 16.12, 08:50
  same(heroBoard(w, page), '#/board/' + next, 'сторінка з 13.12 так і відкрита, а 16.12 зранку «Дошка» — вже на уроці 16.12');

  /* Огляд 16.12: дошку почали на єдиному уроці, а його скасували. Дошка є —
     то й кнопка має бути: інакше записи наче зникли. */
  var lone = w.student('Олег'), only = w.lesson(lone, '2026-12-05T18:00:00');
  w.S.update('lessons', only, { status: 'cancelled' });
  same(heroBoard(w, w.V.student(lone)), '#/board/' + only, 'єдиний урок із дошкою скасували — «Дошка» лишається й відкриває її');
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

/* 23.12: «прибери купу дошок на кожен урок». Дошка в учня одна, а біля кожного
   уроку стояла своя кнопка «Дошка» — вісім уроків виглядали вісьмома дошками. */
scenario('Сторінка учня: «Дошка» одна, угорі, а не біля кожного уроку', async function () {
  var w = world(), st = w.student('Аня');
  w.lesson(st, '2026-09-05T18:00:00'); w.lesson(st, '2026-12-05T18:00:00'); plan(w, st, '2026-12-13T19:00:00');
  await w.minutes(1);
  ['overview', 'lessons'].forEach(function (tab) {
    var html = w.V.student(st, tab), n = html.split('data-act="board-open"').length - 1;
    same([n, /Архів дошок|board-chip/.test(html), !!heroBoard(w, html)], [0, false, true], tab + ': у списках дошок немає, а вгорі вона є');
  });
  same(w.S.boardsOf(st).length, 1, 'дошка справді одна: вересневу складено на неї слайдом');
});

/* Поки дошки не складено (немає звʼязку) — вони, як і були, на своїх уроках. */
scenario('Окремі давні дошки до складання — на своїх уроках, і видно, яку відкрив новий урок', async function () {
  var w = world(), st = w.student('Аня'), old = w.lesson(st, '2026-09-05T18:00:00');
  await w.wait(MINUTE);
  var home = w.lesson(st, '2026-12-05T18:00:00');
  var next = plan(w, st, '2026-12-13T19:00:00');
  same(header(w, old).sub, 'Аня · 05.09.26 18:00', 'давній урок відкриває свою дошку');
  same(header(w, next).sub, 'Аня · 13.12.26 19:00 · дошка від 05.12.26', 'новий — останню, і сказано, від якого вона уроку');
  var archive = (w.V.student(st).split('Архів дошок')[1] || '').split('data-act="board-open" data-arg="').slice(1).map(function (s) { return s.split('"')[0]; });
  same(archive, [old], 'в архіві дошок — лише давня окрема, і веде на свій урок; дошка учня — під кнопкою «Дошка»');
  void home;
});

scenario('Видаляють урок, чию дошку вже складено: про дошку — ні слова, слайди лишаються', async function () {
  var w = world(), st = w.student('Аня'), old = w.lesson(st, '2026-09-05T18:00:00'), home = w.lesson(st, '2026-12-05T18:00:00');
  await w.minutes(1);
  same(w.S.getBoard(home).slides.length, 2, 'дошка вересневого уроку — вже слайд');
  w.F.lesson(old);
  w.win.press('Видалити');
  ok(!/дошк/.test(w.win.text), 'вікно: ' + w.win.text);
  w.win.press('Так, видалити');
  same([w.S.get('lessons', old), w.S.getBoard(home).slides.length], [null, 2], 'урок видалено, слайд на місці');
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

/* 25.12: «щоб тут було автоматичне сортування за номерами завдань» — задачі
   з тренажера лягають слайдами в тому порядку, як їх брали. */
scenario('Дошка книжки: слайди — за номерами задач, на кожному пристрої', async function () {
  var w = world(), book = w.S.add('desk', { title: 'Мерзляк. Алгебра 8', book: 'a8' }).id, own = w.S.add('desk', { title: 'Своє' }).id;
  function lay(id) {
    var b = w.S.ensureBoard(id);
    b.slides = ['1.10', '1.1', '1.84'].map(function (t) { var s = w.S.newSlide(t); s.items = [{ id: 'it' + t, t: 'x', p: [1, 1], v: t }]; return s; });
    w.S.saveBoard(b);
    return b.slides[2].id;
  }
  function titles(id) { return w.S.getBoard(id).slides.map(function (s) { return s.title; }).join(' '); }
  var last = lay(book); lay(own);
  w.S.rememberSlide(book, last);
  w.open(book);
  same(titles(book), '1.1 1.10 1.84', 'відкрили — уже за номерами');
  same(w.S.getBoard(book).slides[w.S.boardStart(book)].id, last, 'і на тому слайді, де були');
  await w.wait(MINUTE);
  same(titles(book), '1.1 1.10 1.84', 'обмін із сервером порядку не повертає');
  w.leave();
  var at = w.S.getBoard(book).updatedAt;
  await w.wait(MINUTE);
  w.open(book);
  same(w.S.getBoard(book).updatedAt, at, 'вже впорядковане вдруге не переписуємо');
  w.leave();
  w.open(own);
  same(titles(own), '1.10 1.1 1.84', 'своя справа — не книжка: порядок ваш');
  w.leave();
});

T.run();
