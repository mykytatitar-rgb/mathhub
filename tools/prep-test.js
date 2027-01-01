/* «Підготувати урок»: тема, формули й задачі → слайд на дошці учня.

   Запуск:  node tools/prep-test.js

   Справжні store.js, forms.js, lessontopics.js, prep.js (cabinet.js); банк задач, набір формул
   і сховище картинок — підставні. Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var QUAD = 'alg.quadratic';

/** Задача банку: довільні поля поверх звичайної української з 8 класу. */
function task(i, o) { return Object.assign({ i: i, bank: 'book', s: 'i8a', g: 8, d: 1, t: [QUAD], n: 1, a: 'відп. ' + i, p: 'Знайдіть корінь рівняння номер ' + i + '.' }, o); }
function bank() {
  var out = [];
  [1, 2, 3].forEach(function (d) { for (var k = 1; k <= 6; k++) out.push(task('d' + d + '-' + k, { d: d })); });
  return out;
}

function world(tasks, grade) {
  var w = cab.world(), S = w.S, db = S.db(), ctx = w.screen;
  db.students.length = db.payments.length = db.lessons.length = 0;
  w.forms();
  w.P = ctx.Prep;
  w.went = [];
  w.drawn = [];
  ctx.App.go = function (h) { w.went.push(h); };
  ctx.App.need = function () { return w.offline ? Promise.reject(new Error('немає звʼязку')) : Promise.resolve(); };
  ctx.App.render = function () {};
  w.tasks = tasks || bank();
  ctx.Olymp = {
    forTopic: function (t, cb) { setTimeout(function () { cb(w.tasks && w.tasks.filter(function (p) { return p.t.indexOf(t) >= 0; })); }, t === w.slow ? 15 : 0); },
    get: function (id) { return w.tasks.filter(function (p) { return p.i === id; })[0] || null; },
    lang: function (p) { return /[іїєґ]/i.test(p.p) ? 'uk' : /[а-я]/i.test(p.p) ? 'ru' : 'en'; },
    primary: function (p, t) { return p.t.indexOf(t) < p.n ? 1 : 0; },
    where: function (p) { return 'Збірник, № ' + p.i; },
    failText: function () { return ['Банк задач закритий', 'Потрібен ключ.']; }
  };
  ctx.FORMULAS = {
    sections: [{ id: 'q', title: 'Квадратні рівняння', map: QUAD }, { id: 'z', title: 'Інше', map: 'an.log' }],
    items: [{ id: 'disc', sec: 'q', t: 'Дискримінант $D$', f: 'D = b^2 - 4ac' }, { id: 'viet', sec: 'q', t: 'Теорема Вієта', f: 'x_1 + x_2 = -p' },
      { id: 'vert', sec: 'q', t: 'Вершина', f: 'x_0', map: 'an.quadraticfn' }, { id: 'log', sec: 'z', t: 'Логарифм', f: '\\log_a b' }]
  };
  ctx.Beamer = {
    render: function (p) { w.drawn.push(p); return Promise.resolve({ sheet: p }); },
    renderCond: function (p) { w.drawn.push(p); return Promise.resolve({ blob: { cond: p }, w: 680, h: 68 }); }
  };
  ctx.ImgStore.ingest = function (b) { return Promise.resolve(b.sheet ? { key: 'sheet', w: 1000, h: 500 } : { key: 'k' + w.drawn.length, w: 1360, h: 136 }); };
  w.st = S.add('students', { name: 'Учень', grade: grade || '8 клас', goal: 'Школа', price: 500, currency: 'UAH', schedule: [] });
  w.les = function (at, o) { return S.add('lessons', Object.assign({ studentId: w.st.id, date: at, duration: 60, price: 500, topic: '', status: 'planned' }, o)); };
  w.now = function (l) { return S.get('lessons', l.id); };
  w.beat = async function () { for (var k = 0; k < 6; k++) { await w.wait(1); } };
  /** Відкрити вікно й дочекатися задач. */
  w.prep = async function (l) { w.P.open(l.id); var f = w.form(); await w.beat(); return f; };
  w.button = function (act) { return w.shown[w.shown.length - 1].buttons.filter(function (b) { return b.act === act; })[0]; };
  return w;
}
/** Поставити чи зняти позначку в рядку. */
function tick(row, on) { var c = row.querySelector('input'); c.checked = on; c.fire('change'); }
function rows(f, kind) { return f.root.querySelectorAll('[data-prep-' + kind + ']'); }
function ids(f) { return rows(f, 'task').map(function (e) { return e.getAttribute('data-prep-task'); }); }

scenario('Умова з книжки — чистою: пропуски біля формул, пункти по черзі', function () {
  var P = cab.world().screen.Prep;
  function c(p) { return P.clean(task('1', { p: p })); }
  same(c('За яких значень $b$і $c$числа 1 і 3 є коренями рівняння?'), { head: 'За яких значень $b$ і $c$ числа 1 і 3 є коренями рівняння?', items: [] }, 'слово не злипається з формулою');
  same(c('Розкладіть на множники:\n1) $x^{2} – 8x;$3) $2x$;\n2) $x + 1;$4) $7x$.'), { head: 'Розкладіть на множники:', items: ['$x^{2} - 8x$', '$x + 1$', '$2x$', '$7x$'] }, 'два стовпчики книжки — по черзі, без «;» у кінці');
  same(c('Обчисліть значення:\n' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return k + ') $' + k + '$;'; }).join(' ')).items.length, 6, 'пунктів — не більше шести');
});

scenario('Зіпсовані умови не беремо', function () {
  var P = cab.world().screen.Prep;
  function bad(p, o) { return P.clean(task('1', Object.assign({ p: p }, o))) === null; }
  [['Знайдіть дискримінант і визначте кількість коренів рів-', 'обірвана на переносі'],
    ['Для кожного значення параметра а розвʼяжіть рівняння:', 'після двокрапки нічого'],
    ['Розташуйте в порядку спадання числа', 'без кінця речення'],
    ['Знайдіть кут $A$ на рисунку 13.', 'потрібен рисунок'],
    ['Знайдіть кут $A$ (рис. 7).', 'потрібен рисунок (рис.)'],
    ['Розвʼяжіть рівняння $x^2 = 4.', 'формула не закрита'],
    ['Побудуйте графік функції , якщо $x ≤ 0$.', 'формула випала'],
    ['Розвʼяжіть нерівність log$_{12} (x – 8) > 3$.', 'розірвана формула'],
    ['Розвʼяжіть:\n1) $x = 1;$3) $x = 2$.', 'пункту 2 немає'],
    ['Розвʼяжіть:\n1) $x = 1$;\n2) .', 'порожній пункт'],
    ['Розвʼяжіть:\n1) $x = 1$.', 'решта пунктів загубилась'],
    ['Розвʼяжіть:\n1) $x = 1$;\n2) $x = 2; 3)$.', 'пункт застряг у формулі'],
    ['Розвʼяжіть систему:\n1) $\\begin{cases}x = 1;\\end{cases} 3) \\begin{cases}x = 2;\\end{cases}$\n2) $x = 3$.', 'пункт застряг між системами'],
    ['Знайдіть корені \u0001 рівняння.', 'службовий знак замість літери'],
    ['Спростіть вираз: $\\sqrt{5} \\sqrt{5}^{2}$\n1) $(a + 2)(a - 2)$;\n2) $a^{3} - a$.', 'показники пунктів зсипались у початок'],
    ['Розвʼяжіть нерівність $4^{1-x} ≥ 1. \\sqrt{x}$.', 'після кінця речення — уламок'],
    ['Знайдіть значення $(_{a}\\sqrt{3}_{+b}\\sqrt{2})^{2}$.', 'показник став індексом'],
    ['Розвʼяжіть рівняння $\\sqrt[,]{3} + x = 2$.', 'корінь зі сміттям замість показника'],
    ['Розвʼяжіть рівняння $2^{c} + 2^{s} = x$.', 'від синуса в показнику лишилась літера'],
    ['Побудуйте графік функції $y = \\frac{1}{x x}$.', 'модулі зникли'],
    ['Розвʼяжіть рівняння sin2 $πx +$ cos $πx = 1$.', 'квадрат синуса зник'],
    ['Доведіть тотожність виразів .', 'формули немає'],
    ['Спростіть вираз та знайдіть його значення, якщо $x = 17, y =$.', 'значення немає'],
    ['Знайдіть відстань від центра до точки кола. $A$', 'літера з рисунка'],
    ['Точка $A$ лежить між точками $B$ і $C. K$', 'літера з рисунка — в самій формулі'],
    ['Знайдіть область визначення функції $y = x$. 24. Функції та графіки.', 'прилип заголовок сторінки'],
    ['Виразіть вектор $\\vec{AA}$ через вектор $\\vec{BD}$.', 'індекс вершини зник'],
    ['Для якого значення змінної значення дробу дорівнює:\n1) 2;\n2) 9?', 'самого дробу немає'],
    ['Доведіть, що значення виразу для всіх значень змінної є додатним.', 'самого виразу немає'],
    ['Знайдіть область визначення функції:\n1) $y = \\sqrt{x}$;\n2) $y = \\sqrt{x}$.', 'пункти однакові — показник кореня зник'],
    ['Розвʼяжіть нерівність $3^{x+} < 9$.', 'показник обірвано'],
    ['Розвʼяжіть рівняння $7^{x2-2x} = 1$.', 'квадрат у показнику зник'],
    ['Знайдіть область визначення функції $y =$ log $x$.', 'логарифм без основи'],
    ['Розвʼяжіть нерівність 3 $-3^{2} ≤ 8$.', 'у нерівності немає невідомого'],
    ['Дослідіть на парність функцію $y = x + 1) - x$.', 'дужки не сходяться'],
    ['Доберіть до початку речення його закінчення так, щоб утворилося правильне твердження.', 'частин речень немає'],
    ['Установи відповідність між виразами та їх числовими значеннями.', 'таблиця відповідностей зникла'],
    ['а) $2^{2} + 2^{2} = 12^{2}$; б) так само.', 'без початку'],
    ['Наведіть приклад таких чисел, що число $a^{b}$ — ö³ëå.', 'зіпсоване кодування'],
    ['Спростіть вираз $\\frac{^{log}_{a}b}{2}$.', 'логарифм зсунувся в показник'],
    ['Знайдіть суму $4^{n}^{1} + 1$.', 'два показники поспіль'],
    ['Знайдіть площу, якщо $a = 3\\sqrt[22]{2}$ см.', 'корінь із чужим показником'],
    ['Знайдіть кут трикутника. 16.16 Точка М — середина сторони.', 'злиплася з наступною']
  ].forEach(function (b) { ok(bad(b[0]), b[1]); });
  ok(bad('Знайдіть корені рівняння.', { img: 'a.png' }), 'з малюнком');
  ok(bad('Знайдіть корені рівняння.', { s: 'm8a16' }), 'зі сканованої книжки');
  ['Знайдіть три числа, сума яких дорівнює 12.', 'Розвʼяжіть рівняння $\\sqrt[3]{x + 1} = \\log_{2} 8$.', 'Знайдіть найменше значення функції $y = x^{2}$ на проміжку (-2; 1].',
    'Обчисліть: а) $2^{3}$; б) $(1 + 2)^{2}$.', 'Розвʼяжіть рівняння:\n1) $2x = 4$;\n2) $x^{2} = 9$.'].forEach(function (p) { ok(!bad(p), 'годиться: ' + p.slice(0, 40).replace('\n', ' ')); });
});

scenario('Відповідь із книжки — теж чистою', function () {
  var P = cab.world().screen.Prep;
  [['12 і 15.', '12 і 15.'], ['$20 л. $', '20 л.'], ['1) \\frac{1}{2}; 2) 3.', '$1) \\frac{1}{2}; 2) 3.$'],
    ['12. 46.25$. Ні. Вказівка. Подібні міркування', '12.'], ['$\\frac{24}{7}$см. $Bka-$зівка. Скористайтеся', '$\\frac{24}{7}$ см.'],
    ['Прямокутник. Вказівка. Покажіть.', 'Прямокутник.'], ['$Вказівка. Доведіть, що $x$', ''], ['5 \\sqrt[2]{2} см^{3}.', '$5 \\sqrt{2}$ см³.'], ['Див. рисунок.', ''], ['', '']
  ].forEach(function (a) { same(P.answer(task('1', { a: a[0] })), a[1], a[0].slice(0, 30) || 'без відповіді'); });
});

scenario('Добірка: 8 задач від легших до складніших, без повторів', function () {
  var w = world(), P = w.P;
  function pick(list, o) { return P.pick(list, Object.assign({ topic: QUAD, grade: '8 клас', used: {} }, o)); }
  var got = pick(w.tasks);
  same(got.map(function (p) { return p.d; }), [1, 1, 1, 2, 2, 2, 3, 3], '3 прості, 3 середні, 2 складні');
  var used = {};
  got.forEach(function (p) { used[p.i] = 1; });
  var more = pick(w.tasks, { used: used });
  ok(more.length === 8 && more.every(function (p) { return !used[p.i]; }), 'наступного разу — інші');
  same(pick(w.tasks.slice(0, 5)).length, 5, 'мало — скільки є');
  same(pick(w.tasks.slice(0, 6).concat(w.tasks.slice(6, 8))).map(function (p) { return p.d; }), [1, 1, 1, 1, 1, 1, 2, 2], 'складних немає — добираємо з тих, що є');
  var other = [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return task('g9-' + k, { g: 9 }); });
  ok(pick(other.concat([1, 2, 3].map(function (k) { return task('g8-' + k); }))).slice(0, 3).every(function (p) { return p.g === 8; }), 'спершу — зі свого класу');
  same(pick([task('ru', { p: 'Решите уравнение.' }), task('en', { p: 'Solve the equation.' })]).length, 0, 'школяреві — лише українською');
  same(pick([task('en', { p: 'Solve the equation.', g: 'uni' })], { grade: 'Студент' }).length, 1, 'студентові — будь-якою');
  same(pick([task('g9', { g: 9 }), task('g10', { g: 10 }), task('g11', { g: 11 })]).map(function (p) { return p.i; }), ['g9', 'g10'], 'старше, ніж на два класи, — ні');
  same(pick([task('side', { t: ['an.log', QUAD], n: 1 }), task('main')], { n: 1 })[0].i, 'main', 'ця тема в задачі головна — перша');
  same(pick([task('mix', { t: ['an.log', QUAD], n: 2 }), task('own')], { n: 1 })[0].i, 'own', 'про цю тему, а не про дві, — перша');
  same(pick([task('extra', { t: ['an.log', QUAD], n: 1, g: '8' }), task('main', { g: '6' })], { n: 1 })[0].i, 'main', 'тему лише згадано — поступається молодшому класу');
  same(pick([task('no', { a: '' }), task('yes')], { n: 1 })[0].i, 'yes', 'з відповіддю — перша');
});

scenario('Вікно: минула тема, формули й задачі; лягає слайдом на дошку учня', async function () {
  var w = world(), prev = w.les('2026-12-10T10:00', { status: 'done' }), l = w.les('2026-12-14T10:00');
  w.screen.LessonTopics.toggle(prev.id, QUAD);
  var f = await w.prep(l);
  same([w.shown[0].title, f.root.querySelector('.is-active').textContent], ['Підготувати урок', 'Квадратні рівняння'], 'тема минулого уроку вже вибрана');
  same(rows(f, 'formula').map(function (e) { return e.getAttribute('data-prep-formula'); }), ['disc', 'viet'], 'формули цієї теми — і лише вони');
  same(ids(f).length, 8, 'вісім задач');
  ok(f.root.innerHTML.indexOf('відп. ' + ids(f)[0]) > 0, 'відповідь видно тут');
  ok(rows(f, 'formula')[0].textContent.indexOf('$') < 0, 'літери в назві формули — набрані, без «$»');
  tick(rows(f, 'formula')[1], false);
  tick(rows(f, 'task')[7], false);
  var want = ids(f).slice(0, 7);
  w.button('save').onClick(f.root);
  same(w.button('save').onClick(f.root), false, 'вікно чекає, доки набереться');
  await w.beat();
  var b = w.S.getBoard(w.S.boardOf(l.id)), s = b.slides[b.slides.length - 1];
  same([s.title, s.items.length, s.items.every(function (it) { return it.t === 'i'; })], ['Квадратні рівняння', 8, true], 'слайд із назвою теми: аркуш формул і 7 задач');
  same([w.drawn[0].title, w.drawn[0].look, w.drawn[0].blocks.length], ['Квадратні рівняння', 'sheet', 2], 'на аркуші — назва й одна вибрана формула');
  same([b.slides.length, w.S.boardStarts()[w.S.boardOf(l.id)], s.items[0].tx.title], [1, s.id, 'Квадратні рівняння'], 'двічі натиснули — слайд один, дошка відкриється на ньому, аркуш можна правити');
  ok(JSON.stringify(s).indexOf('відп.') < 0 && JSON.stringify(w.drawn).indexOf('відп.') < 0, 'відповідей на дошці немає: її бачить учень');
  var boxes = s.items.map(function (it) { return it.a; });
  ok(boxes.slice(1).every(function (a, i) { return a[0] > boxes[0][2] && (!i || a[1] >= boxes[i][3] + 150); }), 'задачі — праворуч від формул, під кожною — місце для розвʼязання');
  var right = Math.max.apply(null, boxes.map(function (a) { return a[2]; }));
  ok(s.view.x < 80 && s.view.s <= 1 && (right - s.view.x) * s.view.s <= w.screen.innerWidth, 'відкривається на початку: видно і формули, і першу задачу на всю ширину');
  same([w.now(l).prep, w.now(l).hint], [{ t: QUAD, f: ['disc'], ids: want, s: s.id }, [QUAD]], 'урок памʼятає, що підготовлено; тему запропонує після уроку');
  same([w.went, w.closed === w.shown[0]], [['#/board/' + l.id], true], 'відкрилась дошка, вікно закрилось');
});

scenario('Тему уроку вписали своїми словами — іншої не підставляємо', async function () {
  async function look(topic) {
    var w = world(), f = await w.prep(w.les('2026-12-14T10:00', { topic: topic })), on = f.root.querySelector('.chip.is-active');
    return { w: w, f: f, on: on && on.textContent, n: ids(f).length, text: f.root.textContent, chips: f.root.querySelectorAll('[data-prep-topic]').map(function (e) { return e.getAttribute('data-prep-topic'); }) };
  }
  var a = await look('Geometry and Shapes');
  same([a.on, a.n], [null, 0], 'широка тема — сама нічого не вибирає');
  ok(a.text.indexOf('Geometry and Shapes') >= 0 && a.chips.length > 3 && a.chips.every(function (t) { return /^geo\./.test(t); }), 'показує її й пропонує лише геометрію: ' + a.chips.join(' '));
  a.w.button('save').onClick(a.f.root);
  await a.w.beat();
  same([a.w.went.length, a.w.toasts.length], [0, 1], 'без теми на дошку не кладе');
  D.click(a.f.root.querySelector('[data-prep-topic]'));
  await a.w.beat();
  ok(!!a.f.root.querySelector('.chip.is-active'), 'вибрали — пішло');
  a = await look('Quadratic equations. Revision');
  same([a.on, a.n], ['Квадратні рівняння', 8], 'точна назва, хай і англійською, — одразу');
  a = await look('04.12.2026');
  same([a.on, a.n, a.chips.length > 0], [null, 0, true], 'незрозуміле — питає');
});

scenario('Повторно: підготовлене з відповідями, а нова добірка — з інших задач', async function () {
  var w = world(), l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' }), next = w.les('2026-12-16T10:00', { topic: 'Квадратні рівняння' });
  var f = await w.prep(l), first = ids(f);
  w.button('save').onClick(f.root);
  await w.beat();
  f = await w.prep(l);
  same([ids(f), !!w.button('save'), !!w.button('board')], [first, false, true], 'ті самі задачі, замість «На дошку» — «Відкрити дошку»');
  ok(f.root.innerHTML.indexOf('відп. ' + first[0]) > 0, 'з відповідями');
  w.button('board').onClick(f.root);
  same(w.went, ['#/board/' + l.id, '#/board/' + l.id], 'веде на дошку');
  f = await w.prep(next);
  ok(ids(f).length === 8 && ids(f).every(function (i) { return first.indexOf(i) < 0; }), 'на наступний урок — задачі, яких учень ще не мав');
});

scenario('Дроби в умовах на дошці — на повний зріст', async function () {
  var w = world([task('f', { p: 'Обчисліть суму:\n1) $\\frac{1}{2} + 1$;\n2) $2$.' })]), l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' });
  var f = await w.prep(l);
  w.button('save').onClick(f.root);
  await w.beat();
  same(w.drawn[1].blocks.map(function (b) { return b.tex; }), ['1. Обчисліть суму:', '1) $\\dfrac{1}{2} + 1$', '2) $2$'], 'номер, умова, пункти');
});

scenario('Замінити одну задачу й вибрати іншу тему', async function () {
  var w = world(bank().concat([task('lg1', { t: ['an.log'] })])), l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' });
  var f = await w.prep(l), was = ids(f);
  D.click(rows(f, 'task')[0].querySelector('[data-prep-swap]'));
  var now = ids(f);
  ok(now[0] !== was[0] && was.indexOf(now[0]) < 0 && /^d1/.test(now[0]), 'інша такої самої складності');
  same(now.slice(1), was.slice(1), 'решта на місці');
  D.click(rows(f, 'task')[0].querySelector('[data-prep-swap]'));
  ok([was[0], now[0]].indexOf(ids(f)[0]) < 0, 'ще раз — знову інша, а не та сама');
  D.click(rows(f, 'task')[7].querySelector('[data-prep-swap]'));
  ok(/^d3/.test(ids(f)[7]) && was.indexOf(ids(f)[7]) < 0, 'складна — на складну');
  D.type(f.root.querySelector('[data-prep-q]'), 'логарифм');
  D.click(f.root.querySelector('[data-prep-topic="an.log"]'));
  await w.beat();
  same([ids(f), rows(f, 'formula').length], [['lg1'], 1], 'нова тема — її формули й задачі');
  w.slow = QUAD;
  w.P.open(l.id);
  f = w.form();
  D.type(f.root.querySelector('[data-prep-q]'), 'логарифм');
  D.click(f.root.querySelector('[data-prep-topic="an.log"]'));
  await w.beat();
  same(ids(f), ['lg1'], 'задачі попередньої теми доїхали пізніше — вибраної не затерли');
});

scenario('Немає задач, банку чи звʼязку', async function () {
  var w = world([]), l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' }), f = await w.prep(l);
  ok(/У банку немає задач/.test(f.root.textContent) && rows(f, 'formula').length === 2, 'задач немає — сказано, формули є');
  w.button('save').onClick(f.root);
  await w.beat();
  same(w.now(l).prep.ids, [], 'можна покласти й самі формули');
  w = world(); w.tasks = null; l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' });
  f = await w.prep(l);
  ok(/Банк задач закритий/.test(f.root.textContent), 'банк закритий — сказано чому');
  w = world(); l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' });
  f = await w.prep(l);
  w.offline = true;
  w.button('save').onClick(f.root);
  await w.beat();
  same([w.now(l).prep, w.S.getBoard(l.id), w.went.length], [undefined, null, 0], 'не набралось — дошка ціла, урок не «підготовлено»');
  ok(/^err:/.test(w.toasts[0]), 'і про це сказано: ' + w.toasts[0]);
  w.offline = false;
  w.button('save').onClick(f.root);
  await w.beat();
  same(w.went.length, 1, 'друга спроба вдається');
  w = world(); l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' }); f = await w.prep(l);
  rows(f, 'formula').concat(rows(f, 'task')).forEach(function (r) { tick(r, false); });
  w.button('save').onClick(f.root);
  await w.beat();
  same([w.now(l).prep, w.went.length], [undefined, 0], 'нічого не вибрано — класти нічого');
});

scenario('Кнопка — у вікні запланованого уроку', async function () {
  var w = world(), l = w.les('2026-12-14T10:00', { topic: 'Квадратні рівняння' }), done = w.les('2026-12-10T10:00', { status: 'done' });
  w.F.lessonView(done.id);
  ok(w.shown[0].body.indexOf('data-prep-open') < 0, 'проведений уже не готують');
  w.F.lessonView(l.id);
  var f = w.form(), b = f.root.querySelector('[data-prep-open]');
  same(b.textContent.trim(), 'Підготувати', 'назва');
  D.click(b);
  await w.wait(60);
  same(w.shown[w.shown.length - 1].title, 'Підготувати урок', 'відкриває вікно');
  w.S.update('lessons', l.id, { prep: { t: QUAD, f: [], ids: ['d1-1', 'd1-2'], s: 'x' } });
  w.F.lessonView(l.id);
  same(w.form().root.querySelector('[data-prep-open]').textContent.trim(), 'Підготовлено: 2 задачі', 'після підготовки — скільки задач');
});

cab.run();
