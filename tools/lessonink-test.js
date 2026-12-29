/* Що було на дошці саме на цьому уроці — і теми, прочитані з неї.

   Запуск:  node tools/lessonink-test.js

   Справжні store.js, рушій дошки, lessonink.js і lessontopics.js (cabinet.js);
   підставний лише розпізнавач. Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var n = 0;

/** Номер обʼєкта, намальованого в цю мить, — такий, як дає U.uid. */
function idAt(when) { return 'it_' + Date.parse(when).toString(36) + ('0000' + (n++).toString(36)).slice(-5); }

function world() {
  var w = cab.world(), S = w.S;
  w.forms();
  w.screen.App.need = function () { return Promise.resolve(); };
  w.I = w.screen.LessonInk; w.T = w.screen.LessonTopics;
  w.st = S.add('students', { name: 'Учень', grade: '8 клас', price: 500, currency: 'UAH', schedule: [] });
  w.les = function (date, o) { return S.add('lessons', Object.assign({ studentId: w.st.id, date: date, duration: 60, price: 500, topic: '', status: 'done' }, o)); };
  w.first = w.les('2026-12-01T10:00');                       // дошка учня — одна, живе на першому уроці
  w.board = S.ensureBoard(w.first.id);
  /** Штрих 20 × h заввишки в точці (x, y), намальований у мить when. */
  w.ink = function (when, x, y, h) { return w.put({ id: idAt(when), t: 'p', c: '#000', w: 2, d: [x, y, x + 20, y + (h || 16)] }); };
  w.put = function (it, slide) { w.board.slides[slide || 0].items.push(it); S.saveBoard(w.board); return it; };
  /* Розпізнавач: що спитали — у w.sent, що каже — w.says (обʼєкт або помилка). */
  w.sent = []; w.says = { topics: [] };
  w.V.readBoard = function (ask) { w.sent.push(ask); return w.says instanceof Error ? Promise.reject(w.says) : Promise.resolve(w.says); };
  return w;
}
function ids(list) { return list.map(function (x) { return x.items.map(function (it) { return it.id; }); }); }
function plain(b) { return [b.x1, b.y1, b.x2, b.y2]; }

scenario('Коли намальовано: видно з номера', function () {
  var I = world().I, t = Date.parse('2026-12-12T10:30');
  same(I.at('it_' + t.toString(36) + 'ab3cd'), t, 'мить із номера');
  same([I.at('it_ink'), I.at(''), I.at(undefined), I.at('it_' + t.toString(36))], [0, 0, 0, 0], 'старий чи чужий номер — невідомо');
});

scenario('Написане на уроці: від 10 хв до початку до 15 хв після кінця', function () {
  var w = world(), l = w.les('2026-12-12T10:00');
  w.ink('2026-12-12T09:49', 0, 0);
  var a = w.ink('2026-12-12T09:51', 0, 0), b = w.ink('2026-12-12T11:14', 0, 0);
  w.ink('2026-12-12T11:16', 0, 0);
  same(ids(w.I.drawn(l)), [[a.id, b.id]], 'дошка спільна — берем лише своє');
  same(w.I.drawn(w.les('2026-12-10T10:00')), [], 'на тому уроці не писали');
  w.board.slides.push({ id: 's2', items: [] });
  var c = w.put({ id: idAt('2026-12-12T10:20'), t: 'r', c: '#000', w: 2, a: [0, 0, 9, 9] }, 1);
  same(ids(w.I.drawn(l)), [[a.id, b.id], [c.id]], 'і з другого слайда');
  same(ids(w.I.drawn(w.les('2026-12-12T09:00', { duration: 30 }))), [[]].slice(1), 'півгодинний скінчився о 9:30 — 9:49 уже не його');
});

scenario('Шматки: поруч — разом, далеко — окремо, порядок — як писали', function () {
  var I = world().I;
  function box(it) { return it.b; }
  function at(x, y, o) { return Object.assign({ t: 'p', b: { x1: x, y1: y, x2: x + 10, y2: y + 10 } }, o); }
  var got = I.pieces([at(0, 0), at(5000, 0), at(80, 40), at(5010, 30), { t: 'p', b: null }], box, 100, 60);
  same(got.map(function (p) { return [plain(p.box), p.n]; }), [[[0, 0, 90, 50], 2], [[5000, 0, 5020, 40], 2]], 'два місця — два шматки; порожнє не рахується');
  same(I.pieces([at(0, 0), at(91, 0)], box, 100, 60).length, 2, 'ширше за екран — новий шматок');
  same(I.pieces([at(0, 0), at(0, 51)], box, 100, 60).length, 2, 'вище — теж');
  same(I.pieces([at(0, 0), at(90, 50)], box, 100, 60).length, 1, 'рівно вміщається — той самий');
  ok(I.pieces([at(0, 0, { t: 'i' })], box, 100, 60)[0].n > 10, 'умова знімком важить більше за штрих');
});

scenario('Картинка уроку: порожньо, один шматок, багато', function () {
  var w = world(), l = w.les('2026-12-12T10:00');
  return w.I.picture(l).then(function (cv) {
    same(cv, null, 'не писали — немає');
    w.ink('2026-12-12T10:01', 0, 0);
    return w.I.picture(l);
  }).then(function (cv) {
    same([cv.width, cv.height], [800, 500], 'одне місце — одна клітинка');
    for (var i = 1; i < 9; i++) { w.ink('2026-12-12T10:0' + i, i * 9000, 0); w.ink('2026-12-12T10:0' + i, i * 9000 + 30, 0); }
    return w.I.picture(l);
  }).then(function (cv) { same([cv.width, cv.height], [1600, 1500], 'багато — шість, по дві в рядок'); });
});

scenario('Крупний почерк — далі відходимо, дрібний — ближче', function () {
  /** Скільки клітинок займуть штрихи такої висоти на відстані 1200 один від одного. */
  function cells(hs) {
    var w = world(), l = w.les('2026-12-12T10:00');
    hs.forEach(function (h, i) { w.ink('2026-12-12T10:05', i % 2 * 1200, 0, h); });
    return w.I.picture(l).then(function (cv) { return cv.width / 800; });
  }
  return Promise.all([cells([32, 32]), cells([16, 16]), cells([8, 32, 32]), cells([32, 8, 8])]).then(function (n) {
    same(n, [1, 2, 1, 2], 'мірка — звичайний штрих, а не найменший чи найбільший');
  });
});

scenario('На картинці видно й умову, покладену раніше; чуже місце не вантажиться', function () {
  var w = world(), l = w.les('2026-12-12T10:00'), B = w.screen.Board, seen = [], loaded = [];
  w.put({ id: idAt('2026-12-01T10:00'), t: 'i', k: 'умова', a: [-20, -20, 40, 10] });
  [[9000, 0], [-9000, 0], [0, 9000], [0, -9000]].forEach(function (p) {
    w.put({ id: idAt('2026-12-01T10:00'), t: 'i', k: 'чуже', a: [p[0], p[1], p[0] + 100, p[1] + 100] });
  });
  w.ink('2026-12-12T10:05', 0, 0);
  var draw = B.drawItem, load = B.preloadImages;
  B.drawItem = function (ctx, it) { seen.push(it.k || it.t); };
  B.preloadImages = function (s) { loaded = B.imageKeysIn(s); return Promise.resolve([]); };
  return w.I.picture(l).then(function () {
    B.drawItem = draw; B.preloadImages = load;
    same([seen, loaded], [['умова', 'p'], ['умова']], 'умова під написаним — на картинці');
    ok(B.imageSource && B.imageSource === w.V.boardImages, 'картинки знаходяться і без відкритої дошки');
  });
});

scenario('Прочитати з дошки: тема стає першою, в запиті — лише клас', function () {
  var w = world(), l = w.les('2026-12-12T10:00'), other = w.les('2026-12-11T10:00');
  w.ink('2026-12-12T10:05', 0, 0);
  same([w.T.canGuess(l), w.T.canGuess(other)], [true, false], 'можна лише там, де писали');
  var signed = w.screen.Cloud.signedIn;
  w.screen.Cloud.signedIn = function () { return false; };
  same(w.T.canGuess(l), false, 'не увійшли — читати нікому');
  w.screen.Cloud.signedIn = signed;
  w.T.hint(l.id, ['an.log']);
  w.says = { topics: ['geo.pythagoras', 'alg.quadratic'] };
  return w.T.guess([l.id]).then(function () {
    var now = w.S.get('lessons', l.id), ask = w.sent[0];
    same(w.T.suggest(now, 3).map(function (t) { return t.id; }), ['geo.pythagoras', 'alg.quadratic', 'an.log'], 'спершу прочитане, тоді тема задачі з дошки');
    same([ask.mode, ask.grade, ask.image.length >= 0], ['topics', '8 клас', true], 'режим, клас, картинка');
    ok(ask.topics.indexOf('geo.pythagoras — Теорема Піфагора') >= 0, 'і перелік тем');
    ok(JSON.stringify(ask).indexOf('Учень') < 0, 'імені учня в запиті немає');
    same([now.topic, w.T.canGuess(now)], ['', false], 'сама не вписується; вдруге не питає');
  });
});

scenario('Кілька уроків: зірвалось на другому — перший лишається, вдруге читається лише другий', function () {
  var w = world(), a = w.les('2026-12-12T10:00'), b = w.les('2026-12-11T10:00');
  w.ink('2026-12-12T10:05', 0, 0);
  w.ink('2026-12-11T10:05', 0, 0);
  w.V.readBoard = function (ask) { w.sent.push(ask); return w.sent.length === 2 ? Promise.reject(new Error('busy')) : Promise.resolve({ topics: ['alg.quadratic'] }); };
  return w.T.guess([a.id, b.id]).then(function () { ok(false, 'мала бути помилка'); }, function (e) {
    same([e.message, w.S.get('lessons', a.id).guess, w.S.get('lessons', b.id).guess], ['busy', ['alg.quadratic'], undefined], 'перший прочитано');
    return w.T.guess([a.id, b.id]);
  }).then(function () { same([w.sent.length, w.S.get('lessons', b.id).guess], [3, ['alg.quadratic']], 'читався лише другий'); });
});

scenario('Кнопка: на картці — для всіх, де писали; у вікні — з картинкою уроку', function () {
  var w = world(), a = w.les('2026-12-12T10:00'), b = w.les('2026-12-11T10:00');
  ok(w.T.card().indexOf('topic-guess') < 0, 'ніде не писали — кнопки немає');
  w.ink('2026-12-12T10:05', 0, 0);
  ok(w.T.card().indexOf('data-act="topic-guess" data-arg="' + a.id + '"') > 0, 'лише урок із дошкою');
  /** Кнопка картки, натиснута спільною дією кабінету: чи почала читати. */
  function pressed(html) {
    var box = w.live('[data-x]');
    box.innerHTML = html;
    var on = box.querySelector('[data-act="topic-guess"]');
    w.says = new Error('busy');
    w.V.topicActions['topic-guess'](a.id, on);
    return on.disabled;
  }
  same([pressed('<div class="modal">' + w.T.card() + '</div>'), pressed(w.T.card())], [false, true], 'на картці читає одразу; у вікні — справа самого вікна');
  w.toasts.length = 0;
  w.T.ask(b.id);
  ok(w.form().root.innerHTML.indexOf('topic-guess') < 0, 'без дошки — без кнопки');
  w.T.ask(a.id);
  var root = w.form().root, btn = root.querySelector('[data-act="topic-guess"]');
  w.says = new Error('busy');
  D.click(btn);
  same([btn.disabled, btn.textContent], [true, 'Читаю дошку…'], 'читає');
  return cab.settle().then(function () {
    ok(root.querySelector('[data-topic-ink]').innerHTML.indexOf('<img') === 0, 'видно, що писали');
    same([btn.disabled, btn.textContent], [false, 'Прочитати з дошки'], 'не вийшло — можна ще раз');
    ok(/ліміт/.test(w.toasts[0]), 'і чому: ' + w.toasts[0]);
    w.toasts.length = 0;
    w.says = { topics: ['geo.pythagoras'] };
    D.click(btn);
    return cab.settle();
  }).then(function () {
    same([!!root.querySelector('[data-act="topic-guess"]'), root.querySelector('[data-topic-found]').querySelector('[data-act]').textContent], [false, 'Теорема Піфагора'], 'тема перша, кнопка зникла');
    var c = w.les('2026-12-10T10:00');
    w.ink('2026-12-10T10:05', 0, 0);
    w.says = { topics: [] };
    w.T.ask(c.id);
    D.click(w.form().root.querySelector('[data-act="topic-guess"]'));
    return cab.settle();
  }).then(function () { ok(/не зрозуміло/.test(w.toasts[0]), 'не розібрав — так і каже'); });
});

scenario('«Огляд»: «Найближчі уроки» лише в «Розкладі»', function () {
  var w = world();
  w.les('2026-12-14T10:00', { status: 'planned' });
  ok(w.V.dashboard().indexOf('Найближчі уроки') < 0, 'на «Огляді» немає');
  ok(w.V.schedule({}).indexOf('Найближчі уроки') > 0, 'у «Розкладі» є');
});

cab.run();
