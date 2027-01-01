/* Що проходили: тема уроку за один дотик і карта учня за нею.

   Запуск:  node tools/topics-test.js

   Справжні store.js, forms.js, lessontopics.js (cabinet.js); друкує й натискає
   minidom.js. Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var vm = require('vm'), fs = require('fs'), path = require('path');
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var QUAD = 'Квадратні рівняння', ROOT = 'Квадратний корінь', PYTH = 'Теорема Піфагора';

function world(grade) {
  var w = cab.world(), S = w.S, db = S.db();
  db.students.length = db.payments.length = db.lessons.length = 0;
  w.forms();
  w.T = w.screen.LessonTopics;
  w.st = S.add('students', { name: 'Учень', grade: grade || '8 клас', goal: 'Школа', price: 500, currency: 'UAH', schedule: [] });
  w.les = function (at, topic, o) {
    return S.add('lessons', Object.assign({ studentId: w.st.id, date: at.length > 10 ? at : at + 'T10:00', duration: 60, price: 500, topic: topic || '', status: 'done' }, o));
  };
  w.topic = function (l) { return S.get('lessons', l.id).topic; };
  /** Карта учня: тема → стан. */
  w.map = function () {
    var e = S.mapEntries(w.st.id), out = {};
    Object.keys(e).forEach(function (k) { out[k] = e[k].s; });
    return out;
  };
  /** Натиснути кнопку теми так, як її побачить людина: і вікно, і дія кабінету. */
  w.press = function (root, label) {
    var b = D.button(root, label);
    D.click(b);
    var act = b.getAttribute('data-act');
    if (act) w.V.topicActions[act](b.getAttribute('data-arg'));
    return w.wait(1);
  };
  return w;
}
function labels(html) { return (html.match(/<button[^>]*>.*?<\/button>/g) || []).map(function (b) { return b.replace(/<[^>]*>/g, '').trim(); }); }
function sug(w, l, n) { return w.T.suggest(w.S.get('lessons', l.id), n || 3).map(function (t) { return t.name; }); }

scenario('Дотик ставить тему, другий — прибирає; карта учня за нею', function () {
  var w = world(), a = w.les('2026-12-10'), b = w.les('2026-12-12');
  w.T.toggle(a.id, 'alg.quadratic');
  same([w.topic(a), w.map()], [QUAD, { 'alg.quadratic': 1 }], 'тема в уроці, на карті — «Вивчаємо»');
  w.T.toggle(a.id, 'geo.pythagoras');
  same(w.topic(a), QUAD + ' · ' + PYTH, 'дві теми за урок');
  w.T.toggle(b.id, 'alg.quadratic');
  w.T.toggle(a.id, 'alg.quadratic');
  same([w.topic(a), w.map()], [PYTH, { 'alg.quadratic': 1, 'geo.pythagoras': 1 }], 'прибрали, але є в іншому уроці — на карті лишається');
  w.T.toggle(b.id, 'alg.quadratic');
  same([w.topic(b), w.map()], ['', { 'geo.pythagoras': 1 }], 'ніде немає — зникла й з карти');
  w.S.setMapTopic('geo.pythagoras', { s: 2 }, w.st.id);
  w.T.toggle(a.id, 'geo.pythagoras');
  same(w.map(), { 'geo.pythagoras': 2 }, '«Знає» не чіпаємо');
  w.T.toggle(b.id, 'geo.pythagoras');
  same(w.map(), { 'geo.pythagoras': 2 }, 'і назад до «Вивчаємо» не повертаємо');
  w.T.toggle(a.id, 'Контрольна');
  same([w.topic(a), w.map()], ['Контрольна', { 'geo.pythagoras': 2 }], 'свій текст — лише в уроці');
});

scenario('Пропонує те, що найімовірніше', function () {
  var w = world('8 клас'), l = w.les('2026-12-12');
  same(sug(w, l), ['Раціональні вирази', 'Раціональні рівняння', 'Степінь із цілим показником'], 'спершу — програма класу по черзі');
  var old = w.les('2026-12-05'), prev = w.les('2026-12-10');
  w.T.toggle(prev.id, 'arith.roots');
  w.T.toggle(old.id, 'geo.quads');
  same(sug(w, l, 4), [ROOT, 'Чотирикутники', 'Вписані й центральні кути', 'Теорема Фалеса й подібність'], 'що вже вивчають — недавнє першим, далі — після останньої теми');
  w.S.setMapTopic('geo.quads', { s: 2 }, w.st.id);
  w.S.setMapTopic('geo.inscribed', { s: 3 }, w.st.id);
  same(sug(w, l, 3), [ROOT, 'Теорема Фалеса й подібність', PYTH], 'що вже знає — ні');
  w.T.hint(l.id, ['alg.sequences', 'нема-такої', 'alg.sequences']);
  w.T.hint(l.id, ['alg.sequences', 'geo.areas']);
  same([w.S.get('lessons', l.id).hint, sug(w, l, 3)], [['alg.sequences', 'geo.areas'], ['Прогресії', 'Площі многокутників', ROOT]], 'задачі з дошки цього уроку — найперші');
  w.T.toggle(l.id, 'alg.sequences');
  same(sug(w, l, 2), ['Площі многокутників', ROOT], 'вибраної не пропонує');
  same(sug(w, w.les('2026-12-01', '', { price: 0 }), 1), ['Пробний урок'], 'безкоштовний — «Пробний урок»');
  same(sug(w, w.les('2026-12-01', 'Контрольна', { price: 0 }), 1), ['Прогресії'], 'тему вже вписали — «Пробний» не пропонує');
  var all = sug(w, l, 99);
  ok(all.indexOf('Чотирикутники') < 0 && all.indexOf('Вписані й центральні кути') < 0, 'засвоєних немає й у повному списку');
  same(w.T.suggest(w.les('2026-12-02'), 99).length, w.T.suggest(w.les('2026-12-03'), 99).filter(function (t, i, all) { return all.map(function (x) { return x.id; }).indexOf(t.id) === i; }).length, 'без повторів');
});

scenario('Задача з банку на дошку — після уроку її теми перші', function () {
  var w = world(), l = w.les('2026-12-13T15:30', '', { status: 'planned' });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/views-olymp.js'), 'utf8'), w.screen);
  function put(p) {
    w.screen.Olymp = { get: function () { return Object.assign({ p: 'Умова', s: 'src' }, p); }, contest: function () { return 'Збірник'; } };
    w.V.olympActions['ol-board']('1');
  }
  put({ t: ['geo.areas', 'arith.roots'], n: 1 });
  same(w.S.get('lessons', l.id).hint, ['geo.areas'], 'лише головні теми задачі');
  put({ t: ['alg.sequences', 'geo.vectors'] });
  same(sug(w, l, 3), ['Площі многокутників', 'Прогресії', 'Вектори на площині'], 'без поділу — усі');
});

scenario('Клас без програми й усі класи — теж із темами', function () {
  ['5 клас', '6 клас', '7 клас', '8 клас', '9 клас', '10 клас', '11 клас', 'Дорослий', 'Студент'].forEach(function (g) {
    var w = world(g), got = sug(w, w.les('2026-12-12'), 3);
    ok(got.length === 3 && got.every(Boolean), g + ': ' + got.join('; '));
  });
});

scenario('Пошук: за назвою, далі — за змістом теми', function () {
  var w = world();
  function find(q) { return w.T.find(q, 3).map(function (t) { return t.name; }); }
  same(find('квадр рівн')[0], QUAD, 'частини слів');
  same(find('ПІФАГОР')[0], PYTH, 'великі літери');
  ok(find('дискримінант').indexOf(QUAD) >= 0, 'слово з опису теми: ' + find('дискримінант').join('; '));
  var hits = w.T.find('рівняння', 99).map(function (t) { return /рівняння/i.test(t.name); });
  ok(hits.indexOf(false) > 0 && hits.lastIndexOf(true) < hits.indexOf(false), 'усі з назвою — перед рештою');
  same(find('абракадабра'), [], 'немає — порожньо');
});

scenario('Тема своїми словами → теми карти', function () {
  var w = world();
  function like(text, grade) { return w.T.like(text, grade || '11 клас'); }
  [['Звичайні дроби', 'arith.fractions'], ['Linear Equations. Revision', 'alg.lineq'], ['Прямокутний трикутник(1)', 'geo.righttrig'], ['Доведення ділення дробів. Повторення з початку', 'arith.fractions'],
    ['quadratic equations', 'alg.quadratic'], ['Квадратичная функция', 'an.quadraticfn'], ['Probability', 'prob.classical'], ['Derivatives', 'an.derivative'], ['логарифми', 'an.log']
  ].forEach(function (t) { same([like(t[0]).sure, like(t[0]).ids[0]], [true, t[1]], t[0]); });
  var g = like('Geometry and Shapes');
  ok(!g.sure && g.ids[0] === 'geo.polyhedra' && g.ids.length === 12, 'ціла галузь — перелік від свого класу вниз: ' + g.ids.join(' '));
  same(like('Перерізи. Повторення').ids, ['geo.sections'], 'назва з карти');
  var alg = like('Algebra', '9 клас').ids;
  ok(alg.length > 8 && alg.every(function (t, i) { return alg.indexOf(t) === i; }), 'тема двох класів — один раз');
  same(like('Geometry', '8 клас').ids[0], 'geo.quads', 'для 8 класу — свій');
  same([like('04.12.2026'), like('ПОВТОРЕННЯ З НУЛЯ(КАПІНОСОВ)'), like('Trial')], [{ sure: false, ids: [] }, { sure: false, ids: [] }, { sure: false, ids: [] }], 'не про тему — порожньо');
});

scenario('Вікно «Що проходили?»: дотик — і готово', function () {
  var w = world(), l = w.les('2026-12-12');
  w.T.after(l.id);
  same([w.shown.length, w.shown[0].title], [1, 'Що проходили?'], 'теми немає — питає');
  var f = w.form();
  return w.press(f.root, 'Раціональні рівняння').then(function () {
    same([w.topic(l), w.closed === w.shown[0]], ['Раціональні рівняння', true], 'тема стоїть, вікно закрилось саме');
    w.T.after(l.id);
    same(w.shown.length, 1, 'тема є — не питає');
    w.T.ask(l.id);
    f = w.form();
    same(labels(f.root.innerHTML)[0], 'Раціональні рівняння', 'вибране — згори');
    D.type(f.root.querySelector('[data-topic-q]'), 'піфаг');
    same(labels(f.root.querySelector('[data-topic-found]').innerHTML), [PYTH, 'Записати «піфаг»'], 'пошук');
    D.type(f.root.querySelector('[data-topic-q]'), 'Контрольна №2');
    return w.press(f.root, 'Записати «Контрольна №2»');
  }).then(function () {
    same(w.topic(l), 'Раціональні рівняння · Контрольна №2', 'своїми словами — теж');
    w.T.ask(l.id);
    f = w.form();
    var b = f.root.querySelector('[data-topic-known="alg.ratequations"]');
    D.click(b);
    same([w.map(), b.classList.contains('is-active')], [{ 'alg.ratequations': 2 }, true], '«Що вже знає» — тема закрита на карті');
    D.click(b);
    same([w.map(), b.classList.contains('is-active')], [{ 'alg.ratequations': 1 }, false], 'передумали');
    D.type(f.root.querySelector('[data-topic-q]'), 'піфаг');
    var clicked = '';
    f.root.addEventListener('click', function (e) { clicked = e.target.textContent; });
    D.key(f.root.querySelector('[data-topic-q]'), 'Enter');
    same(clicked, PYTH, 'Enter — перша знайдена');
    clicked = '';
    D.type(f.root.querySelector('[data-topic-q]'), '');
    D.key(f.root.querySelector('[data-topic-q]'), 'Enter');
    same(clicked, '', 'Enter у порожньому полі — нічого');
  });
});

scenario('Вибране видно одразу: у рядку теми, у вікні й у списку за ним', function () {
  var w = world(), a = w.les('2026-12-10'), b = w.les('2026-12-12'), doc = w.screen.document;
  w.T.toggle(a.id, 'alg.quadratic');
  w.T.toggle(b.id, 'alg.quadratic');
  same(w.T.learning(w.st.id), ['alg.quadratic'], 'тема двох уроків — один раз');
  function row(l) { return w.screen.C.lessonRow(w.S.get('lessons', l.id), 1); }
  var bare = w.les('2026-12-11'), plan = w.les('2026-12-20', '', { status: 'planned' });
  same([/Що проходили/.test(row(bare)), /Що проходили/.test(row(plan)), /Що проходили/.test(row(a))], [true, false, false], 'питає лише проведений урок без теми');
  ok(row(plan).indexOf('Урок без теми') > 0 && row(a).indexOf(QUAD) > 0, 'решта — як була');
  var line = { dataset: { max: '3' }, outerHTML: '' }, open = false;
  doc.querySelectorAll = function (sel) { return sel === '[data-topics="' + bare.id + '"]' ? [line] : []; };
  doc.querySelector = function () { return open ? {} : null; };
  w.V.topicActions['topic-put'](bare.id + '|geo.pythagoras');
  same([labels(line.outerHTML), w.refreshed], [[PYTH, 'Тема'], 0], 'рядок став темою, сторінку не перемальовано');
  open = true;
  w.V.topicActions['topic-put'](bare.id + '|geo.pythagoras');
  same([labels(line.outerHTML)[0], w.refreshed], [QUAD, 1], 'прибрали — знову варіанти; за вікном список оновився');
});

scenario('«Огляд»: лише проведені за тиждень і без теми', function () {
  var w = world();
  same(w.T.card(), '', 'нема чого питати — немає й картки');
  w.les('2026-12-05');
  w.les('2026-12-12', QUAD);
  w.les('2026-12-12', '', { status: 'cancelled' });
  same(w.T.card(), '', 'давній, з темою, скасований — не питає');
  var a = w.les('2026-12-06'), b = w.les('2026-12-13');
  var card = w.T.card();
  ok(card.indexOf('data-topics="' + b.id) > 0 && card.indexOf('data-topics="' + b.id) < card.indexOf('data-topics="' + a.id), 'останній — згори');
  same(labels(card).slice(0, 4), ['Раціональні вирази', 'Раціональні рівняння', 'Степінь із цілим показником', 'Інша'], 'три теми й «Інша»');
  ok(w.V.dashboard().indexOf(card) > 0, 'стоїть на «Огляді»');
  [1, 2, 3].forEach(function (i) { w.les('2026-12-1' + i); });
  same(w.T.card().match(/data-topics/g).length, 4, 'не більше чотирьох');
});

scenario('Вікно уроку: тему видно й можна вибрати тут', function () {
  var w = world(), l = w.les('2026-12-12'), named = w.les('2026-12-11', QUAD);
  w.F.lessonView(l.id);
  same(labels(w.shown[0].body).slice(0, 5), ['Раціональні вирази', 'Раціональні рівняння', 'Степінь із цілим показником', 'Обернена пропорційність', 'Інша'], 'теми немає — варіанти');
  w.F.lessonView(named.id);
  same(labels(w.shown[1].body).slice(0, 2), [QUAD, 'Тема'], 'є — вона сама й «+ Тема»');
  var plan = w.les('2026-12-20', '', { status: 'planned' });
  w.F.lessonView(plan.id);
  w.shown[2].buttons.filter(function (b) { return b && b.act === 'done'; })[0].onClick();
  return w.wait(100).then(function () {
    same([w.shown.length, w.shown[3] && w.shown[3].title], [4, 'Що проходили?'], '«Проведено й оплачено» — одразу питає тему');
    var again = w.les('2026-12-21', QUAD, { status: 'planned' });
    w.F.lessonView(again.id);
    w.shown[4].buttons.filter(function (b) { return b && b.act === 'done'; })[0].onClick();
    return w.wait(100);
  }).then(function () { same(w.shown.length, 5, 'тема вже є — не питає'); });
});

scenario('Картка учня: лише те, що є', function () {
  var w = world();
  function card() { return w.V.students({}).replace(/^[^]*?<button class="stu-card"/, '').replace(/<[^>]*>/g, ' ').replace(/[\s\u00a0]+/g, ' '); }
  w.V.studentMapProgress = function () { return { pct: 0 }; };
  ok(!/0%|ДЗ|Вивчаємо/.test(card()), 'карта порожня, домашнього немає — без нулів');
  var l = w.les('2026-12-10');
  w.T.toggle(l.id, 'alg.quadratic');
  w.V.studentMapProgress = function () { return { pct: 12 }; };
  w.les('2026-12-14T19:00', '', { status: 'planned' });
  ok(/12%/.test(card()) && card().indexOf('Вивчаємо: ' + QUAD) > 0, 'є що показати — видно відсоток і тему');
  ok(/14.12.26 19:00 завтра/.test(card()), 'наступний урок — і коли це: ' + card().slice(-60));
});

scenario('Хто скасовує: скільки з усіх уроків і скільки грошей', function () {
  var w = world(), S = w.S, calm = S.add('students', { name: 'Спокійний', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  ['2026-12-01', '2026-12-03', '2026-12-05'].forEach(function (d) { w.les(d, QUAD); });
  w.les('2026-12-07', '', { status: 'cancelled' });
  w.les('2026-12-09', '', { status: 'missed' });
  w.les('2026-12-11', '', { status: 'planned' });
  w.les('2026-08-01', '', { status: 'cancelled' });
  S.add('lessons', { studentId: calm.id, date: '2026-12-02T10:00', duration: 60, price: 500, status: 'done' });
  same(S.lossReport(new Date(2026, 11, 1), new Date(2026, 11, 31)).students.map(function (x) { return [x.id === w.st.id, x.n, x.of, x.uah]; }), [[true, 2, 5, 1000]], '2 з 5: заплановане не рахується, хто не скасовує — не в списку');
  function flat(h) { return h.replace(/<[^>]*>/g, ' ').replace(/[\s\u00a0]+/g, ' '); }
  w.V.financeActions['fin-loss']('2026-12');
  var t = flat(w.shown[0].body);
  ok(/Учень 2 з 5 уроків · 2 год · 1 000 ₴/.test(t), 'у «Фінансах» — рядок учня');
  ok(t.indexOf('Хто скасовує') < t.indexOf('Скасовані й пропущені уроки'), 'і вище за довгий перелік уроків');
  ok(/Скасовано 2 40% уроків · 1 000 ₴ за 3 місяці/.test(flat(w.V.student(w.st.id))), 'на сторінці учня — за три місяці');
  ok(/Скасовано 0 жодного за 3 місяці/.test(flat(w.V.student(calm.id))), 'не скасовує — так і сказано');
});

scenario('Форма уроку: тему вписали руками — карта теж знає', function () {
  var w = world(), l = w.les('2026-12-12', QUAD);
  w.T.mark(w.st.id, '', QUAD);
  w.F.lesson(l.id);
  var f = w.form();
  ok(f.root.querySelector('[id="topic-list"]').innerHTML.indexOf(PYTH) > 0, 'підказує назви з карти');
  f.type('topic', PYTH);
  f.save();
  same([w.topic(l), w.map()], [PYTH, { 'geo.pythagoras': 1 }], 'стару знято, нову поставлено');
  w.F.lesson(null, { studentId: w.st.id, date: '2026-12-14' });
  f = w.form();
  f.type('topic', ROOT);
  f.save();
  same(w.map(), { 'geo.pythagoras': 1, 'arith.roots': 1 }, 'новий урок одразу з темою');
});

cab.run();
