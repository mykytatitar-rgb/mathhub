/* Дріб у кабінеті — завжди з горизонтальною рискою, хоч де його написали.

   Запуск:  node tools/fractext-test.js

   23.12 (скрин із похилою рискою): «символ дробу усюди має бути горизонтальним! усюди!!!!»
   Кабінет — tools/cabinet.js. У кожне поле, яке заповнює людина, пишемо «x/2», відкриваємо сторінки й
   вікна й читаємо їх, як людина: «x/2» рядком не має лишитись ніде, крім полів, де його друкують.
   Самі правила, що є дробом, — tools/frac-test.js. */

'use strict';
var vm = require('vm'), T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/** Що читає людина: дріб — [чисельник|знаменник]; підказки, поля й пункти списків вибору — не текст сторінки. */
function seen(html) {
  return html.replace(/<(textarea|option|title|style|script)\b[\s\S]*?<\/\1>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<span class="mf-frac"><span class="mf-num">(.*?)<\/span><span class="mf-den">(.*?)<\/span><\/span>/g, '[$1|$2]')
    .replace(/<\/?(?:i|b|sup|sub)\b[^>]*>/g, '').replace(/<[^>]*>/g, '¦').replace(/\s+/g, ' ').replace(/(?:¦ ?)+/g, '¦');
}

/** Сторінка в порядку: написи names на ній є — і кожен із рискою. */
function reads(html, names, where) {
  var text = seen(html), left = text.match(/[^¦]*x\/2[^¦]*/g) || [], lost = names.filter(function (n) { return text.indexOf(n + ' [x|2]') < 0; });
  ok(!left.length && !lost.length, where + (left.length ? ' — рядком: ' + left.slice(0, 4).join(' ¦ ') : '') + (lost.length ? ' — немає: ' + lost.join(', ') : ''));
}

/** Кабінет, де «x/2» — у кожному полі. */
function cabinet() {
  var w = T.world(), S = w.S;
  var stu = w.student('Марія'), les = w.lesson(stu, '2026-12-13T19:00:00');
  S.update('lessons', les, { topic: 'Тема x/2', notes: 'Конспект x/2', status: 'planned' });
  S.update('lessons', w.lesson(stu, '2026-12-11T19:00:00'), { topic: 'Минула x/2', notes: 'Пройдено x/2' });
  S.add('homeworks', { studentId: stu, lessonId: les, title: 'Завдання x/2', description: 'Умова x/2', feedback: 'Відгук x/2', status: 'assigned', dueDate: '2026-12-20', photos: [], solutions: [] });
  S.add('notes', { studentId: stu, date: '2026-12-10', text: 'Спостереження x/2' });
  S.db().materials.length = 0;
  var mat = S.add('materials', { title: 'Матеріал x/2', topic: 'Розділ x/2', note: 'Опис x/2', type: 'note', students: [stu], files: [] }).id;
  var rules = [['rule', 'Правило'], ['info', 'Довідка'], ['text', 'Текст'], ['item', 'Пункт'], ['warn', 'Увага'], ['plot', 'Схема']].map(function (k) {
    return { kind: k[0], group: 'Група x/2', title: k[1] + ' x/2', note: 'Нотатка ' + k[0] + ' x/2', formula: k[0] === 'plot' ? w.screen.MathFmt.plots()[0] : 'y = x/2', example: 'x/2' };
  });
  var sheet = S.add('materials', { title: 'Аркуш x/2', topic: 'Topic x/2', note: 'Вступ x/2', type: 'theory', rules: rules, students: [], files: [] }).id;
  S.db().desk = [{ id: 'd1', title: 'Справа x/2', note: 'Думка x/2', status: 'open', links: [{ url: 'https://site.example/1/2', title: 'Стаття x/2' }, { url: 'https://site.example/1/2' }], files: [] }];
  S.db().progress.push({ id: 'p1', studentId: stu, topic: 'Прогрес x/2', level: 40 });
  return { w: w, S: S, V: w.V, F: w.F, stu: stu, les: les, mat: mat, sheet: sheet };
}

scenario('Сторінки кабінету', function () {
  var c = cabinet(), V = c.V;
  reads(V.dashboard(), ['Тема'], 'головна');
  reads(V.student(c.stu, 'overview'), ['Минула', 'Пройдено', 'Матеріал', 'Розділ', 'Прогрес'], 'учень: огляд');
  reads(V.student(c.stu, 'lessons'), ['Тема', 'Минула', 'Завдання'], 'учень: уроки');
  reads(V.student(c.stu, 'notes'), ['Спостереження'], 'учень: нотатки');
  ['day', 'week', 'list'].forEach(function (v) { reads(V.schedule({ view: v, d: '2026-12-13' }), ['Тема'], 'розклад: ' + v); });
  reads(V.materials({}), ['Матеріал', 'Розділ', 'Опис', 'Аркуш', 'Topic', 'Вступ'], 'матеріали');
  reads(V.sheet(c.sheet, {}), ['Аркуш', 'Вступ', 'Група', 'Правило', 'Нотатка rule', 'Довідка', 'Нотатка info', 'Нотатка text', 'Нотатка item', 'Нотатка warn', 'Нотатка plot'], 'аркуш теорії');
  reads(V.sheet(c.sheet, { q: 'Правило' }), ['Аркуш', 'Група', 'Правило'], 'аркуш теорії: пошук');
  reads(V.desk({}), ['Справа', 'Думка', 'Стаття'], 'робочий стіл');
  ok(/site\.example\/1\/2/.test(seen(V.desk({}))), 'адреса сайту — як була');
  // у готовому довіднику є нова тема, а «Аркуш» там довший, ніж у бібліотеці
  c.w.screen.SHEETS_DATA = [{ title: 'Свіжа x/2', rules: [] }, { title: 'Аркуш x/2', rules: c.S.get('materials', c.sheet).rules.concat({}) }];
  reads(V.sheet(c.sheet, {}), ['Свіжа', 'Аркуш'], 'аркуш теорії: що нового в довіднику');
});

scenario('Вікна', function () {
  var c = cabinet();
  c.F.lessonView(c.les);
  reads(c.w.win.html(), ['Тема', 'Конспект', 'Завдання'], 'урок');
  c.V.finStudent(c.stu + '|2026-12');
  reads(c.w.win.html(), ['Минула'], 'оплати й уроки учня за місяць');
  c.F.material(c.sheet);
  var kinds = c.w.win.find('[data-rows]').querySelectorAll('[data-prev]').map(function (p) { return p.innerHTML; });
  reads(kinds.join('<hr>'), ['Нотатка info', 'Нотатка text', 'Нотатка item', 'Нотатка warn'], 'редактор аркуша: як виглядатиме');
  c.w.screen.C.modal({ title: 'Назва x/2', sub: 'Пояснення x/2', body: '' });
  reads(c.w.win.html(), ['Назва', 'Пояснення'], 'шапка вікна');
  c.w.screen.C.confirm('Стерти?', 'Правило x/2', function () {});
  reads(c.w.win.html(), ['Правило'], 'питання');
});

/** Дошка уроку: слайд із назвою й написом; матеріали репетитор учневі відкрив. */
function board() {
  var c = cabinet(), b = c.S.getBoard(c.S.boardOf(c.les));
  b.slides[0].title = 'Слайд x/2';
  b.slides[0].items.push({ id: 'it_text', t: 'x', c: '#17163A', s: 20, v: 'Напис x/2', p: [0, 100] });
  b.slides[0].items.push({ id: 'it_axis', t: 'n', c: '#17163A', w: 2, a: [0, 200, 400, 200], from: 0, to: 4, step: 1 });
  b.share = { token: 'код', at: '2026-12-13T19:00:00', v: 0, materials: [c.mat, c.sheet] };
  c.S.saveBoard(b);
  c.S.add('materials', { title: 'Бібліотека x/2', topic: 'Розділ x/2', type: 'note', students: [], files: [] });
  c.act = c.V.boardActions;
  c.w.open(c.les);
  c.pick = function (id) { var e = c.V.boardEngine(); e.selection = e.items().filter(function (it) { return it.id === id; }); };
  return c;
}

scenario('Дошка: вікна', function () {
  var c = board();
  reads(c.V.board(c.les), ['Тема'], 'шапка');
  c.act['board-hw']();
  reads(c.w.win.html(), ['Завдання'], 'домашнє уроку');
  c.act['board-mats']();
  reads(c.w.win.html(), ['Матеріал', 'Опис', 'Розділ', 'Бібліотека', 'Аркуш', 'Вступ', 'Правило'], 'матеріали');
  c.pick('it_text');
  c.act['board-transfer']();
  reads(c.w.win.find('[data-xfer-list]').innerHTML, ['Тема'], 'на яку дошку перенести');
  D.click(c.w.win.find('[data-xfer-board="' + c.S.boardOf(c.les) + '"]'));
  reads(c.w.win.find('[data-xfer-slides]').innerHTML, ['Слайд'], 'на який слайд перенести');
  reads(c.w.win.find('[data-xfer-to]').innerHTML, ['Тема'], 'і чия вона');
  c.act['board-share']();
  reads(c.w.win.html(), ['Тема', 'Матеріал', 'Аркуш'], 'посилання для учня');
});

scenario('Числова вісь: що обіцяє вікно, те й на осі', function () {
  var c = board();
  c.pick('it_axis');
  c.act['board-numline']();
  var find = c.w.win.find, fmt = find('[name="fmt"]');
  function promised(kind) {
    fmt.value = kind;
    fmt.fire('change');
    return seen(find('[data-nl-preview]').innerHTML).replace(/¦/g, '');
  }
  D.type(find('[name="from"]'), '-2/3');
  D.type(find('[name="to"]'), '1/3');
  D.type(find('[name="step"]'), '1/3');
  same(promised('frac'), '4 поділки: −[2|3], −[1|3], 0, [1|3]', 'звичайним дробом');
  same(promised('both'), '4 поділки: −[2|3] (−0.67), −[1|3] (−0.33), 0, [1|3] (0.33)', 'обидва: зверху звичайний');
  same(promised('both-dec'), '4 поділки: −0.67 (−[2|3]), −0.33 (−[1|3]), 0, 0.33 ([1|3])', 'обидва: зверху десятковий');
  same(promised('dec'), '4 поділки: −0.67, −0.33, 0.00, 0.33', 'десятковим');
  D.type(find('[name="from"]'), '0');
  D.type(find('[name="to"]'), '2pi');
  D.type(find('[name="step"]'), 'pi/2');
  same(promised('pi'), '5 поділок: 0, [π|2], π, [3π|2] … 2π', 'через π');
  ok(!fmt.querySelectorAll('option').some(function (o) { return /[\/½]/.test(o.textContent); }), 'у списку вибору рисок немає: там дріб не намалюєш');
  same(/Дріб друкуйте.*?log/.exec(seen(c.w.win.html()).replace(/¦/g, ''))[0], 'Дріб друкуйте через «/»: 1/3 — це [1|3], 1 1/2 — 1 [1|2]. Можна й формулою: pi/2 — [π|2], sqrt(2), log', 'підказка: що друкувати — і що з цього вийде');
});

/** Копія уроку (файл чи посилання), відкрита в браузері: написи на полотні, назви слайдів у стрічці й над дошкою. */
function opened(html) {
  var ids = {}, drawn = [];
  function el() { return { style: {}, kids: [], innerHTML: '', appendChild: function (x) { this.kids.push(x); }, addEventListener: function () {},
    getBoundingClientRect: function () { return { width: 800, height: 600, left: 0, top: 0 }; }, getContext: function () { return pen; } }; }
  var pen = new Proxy({}, { get: function (t, k) { return k === 'fillText' ? function (s) { drawn.push(s); } : k in t ? t[k] : function () { return { width: 1 }; }; }, set: function (t, k, v) { t[k] = v; return true; } });
  var w = { document: { getElementById: function (id) { return (ids[id] = ids[id] || el()); }, createElement: el, querySelectorAll: function () { return []; }, addEventListener: function () {} },
    addEventListener: function () {}, setTimeout: function () {}, clearTimeout: function () {}, parent: { postMessage: function () {} }, localStorage: { getItem: function () { return null; }, setItem: function () {} }, Image: function () {}, console: console };
  w.window = w;
  vm.runInNewContext(/<script>([\s\S]*)<\/script>/.exec(html)[1], w);
  return { drawn: drawn.join('¦'), names: ids.nm.innerHTML + '¦' + ids.rail.kids.map(function (b) { return b.innerHTML; }).join('¦') };
}

scenario('Копія уроку, яку відкриває учень', async function () {
  var c = board();
  await c.V.publishLessonBoard(c.les);
  var html = c.w.page('код'), page = opened(html);
  reads(html, ['Тема', 'Конспект', 'Матеріал', 'Опис', 'Правило', 'Нотатка rule', 'Завдання', 'Умова', 'Відгук'], 'під дошкою');
  ok(html.indexOf(c.w.screen.Frac.CSS) > 0, 'вигляд дробу — той самий, що в кабінеті');
  reads(page.names, ['Слайд', '1. Слайд'], 'назви слайдів');
  ok(/Напис ¦x¦2/.test(page.drawn) && !/x\/2/.test(page.drawn), 'напис на дошці: ' + page.drawn);
});

scenario('Слайд, що зник із дошки, повертається зі сторінки учня', async function () {
  var c = board(), none = Promise.resolve([]);
  c.w.screen.BoardHistory = { available: function () { return true; }, save: function () { return none; }, list: function () { return none; } };
  await c.V.publishLessonBoard(c.les);
  c.act['board-slide-add']();
  var b = c.S.getBoard(c.S.boardOf(c.les));
  b.slides.splice(0, 1);
  c.S.saveBoard(b);
  c.w.open(c.les);
  c.act['board-history']();
  D.click(c.w.win.find('[data-act-share]'));
  await T.settle();
  var lost = c.w.win.find('[data-fromshare]');
  reads(lost.innerHTML, ['Слайд'], 'перелік загублених');
  D.click(lost.querySelector('[data-share-back]'));
  await T.settle();
  var back = c.V.boardEngine().items().filter(function (it) { return it.id === 'it_text'; })[0];
  same(back && [back.v, 'bk' in back], ['Напис x/2', false], 'напис на ньому — знову просто текст, його можна правити');
});

/** Що на сторінці лишилось рядком: дріб із косою, «x^2», «log_a». Одиниці й назви — не дроби. */
function raw(html) {
  return seen(html).replace(/(?:км|рад|km|rad)\/(?:год|с|h|s)|[мm]\/[сs]|A\/B|Z\/nZ/g, '').match(/[^¦]*(?:[\/½⅓¼]|[A-Za-zА-Яа-яіїє0-9)]\^|[A-Za-z∫]_)[^¦]*/g) || [];
}
function load(w, files) { files.forEach(function (f) { vm.runInContext(T.src('assets/js/' + f + '.js'), w.screen, { filename: f }); }); }

scenario('База формул: кожна формула з прикладом, доведенням і малюнком, обома мовами', async function () {
  var w = T.world(), ctx = w.screen, n = 0;
  var parts = ['algebra', 'trig', 'analysis', 'prob', 'plane', 'space', 'more'];
  load(w, ['mathmap-data'].concat(parts.map(function (p) { return 'formulas-' + p; }), parts.map(function (p) { return 'formulas-en-' + p; }), 'views-formulas'));
  ctx.App = { need: function () { return Promise.resolve(); }, render: function () {} };
  ctx.location.hash = '#/reference';
  for (var i = 0; i < 2; i++) {
    var bad = [], first = '';
    w.V.formulaActions['fx-lang'](i ? 'en' : 'uk');
    w.V.formulas({}); w.V.mountFormulas({});
    await T.settle(); await T.settle();
    ctx.FORMULAS.sections.forEach(function (s) {
      var html = w.V.formulas({ s: s.id });
      n += html.split('class="fx"').length - 1;
      first = first || seen(html).slice(0, 60);
      raw(html).concat((html.match(/<text[^>]*>[^<]*[\/½^_][^<]*</g) || [])).forEach(function (x) { bad.push(s.id + ': ' + x.trim()); });
    });
    ok(!bad.length, (i ? 'англійською' : 'українською') + ' (' + first + ')' + (bad.length ? ' — рядком: ' + bad.length + '\n      ' + bad.slice(0, 40).join('\n      ') : ''));
  }
  ok(n > 400, 'карток прочитано: ' + n);
});

scenario('Готовий довідник: кожен аркуш теорії', function () {
  var w = T.world(), S = w.S, bad = [], n = 0;
  load(w, ['sheets-data']);
  w.screen.SHEETS_DATA.forEach(function (sh) {
    var id = S.add('materials', Object.assign({ type: 'theory', students: [], files: [] }, sh)).id;
    n += (sh.rules || []).length;
    raw(w.V.sheet(id, {})).forEach(function (x) { bad.push(sh.title + ': ' + x.trim()); });
  });
  ok(n > 100 && !bad.length, 'аркушів ' + w.screen.SHEETS_DATA.length + ', правил ' + n + (bad.length ? ' — рядком: ' + bad.length + '\n      ' + bad.slice(0, 40).join('\n      ') : ''));
});

/* Конспекти карти — 221 тема, писана руками: тут ні дробу з косою, ні сирих «log_a b» чи «x^2». */
scenario('Карта математики: конспект кожної теми', function () {
  var w = T.world(), ctx = w.screen, drawer = w.live('#mm-drawer'), byId = ctx.document.getElementById, bad = [], n = 0;
  ctx.document.getElementById = function (id) { return id === 'mm-drawer' ? drawer : byId(id); };
  load(w, ['mathmap-data', 'mathmap-content', 'mathmap-extras', 'views-mathmap']);
  ctx.MATH_MAP.topics.forEach(function (t) {
    ctx.location.hash = '#/mathmap?t=' + t.id;
    w.V.mountMathmap({ query: { t: t.id } });
    n++;
    raw(drawer.innerHTML).forEach(function (x) { bad.push(t.id + ': ' + x.trim()); });
  });
  ok(n > 200 && !bad.length, 'тем ' + n + (bad.length ? ' — рядком: ' + bad.length + '\n      ' + bad.slice(0, 40).join('\n      ') : ''));

  // дріб може зʼявитись і там, де нині його немає: в описі теми, у поясненні розділу, у побажанні й відповіді на нього
  var t = ctx.MATH_MAP.topics[0];
  t.inside = 'Усередині 1/2'; ctx.MATH_CONTENT.sections[t.section] = 'Навіщо 1/3';
  ctx.MATH_WISHES_DONE = {}; ctx.MATH_WISHES_DONE[t.id] = { match: 'доведення', at: 'сьогодні', reply: 'Додано 1/4' };
  w.S.setMapTopic(t.id, { wish: 'доведення' }, null);
  ctx.location.hash = '#/mathmap?t=' + t.id;
  w.V.mountMathmap({ query: { t: t.id } });
  same((drawer.innerHTML.match(/(Усередині|Навіщо|Додано) <span class="mf-frac">/g) || []).length, 3, 'опис теми, пояснення розділу й відповідь');
  w.S.setMapTopic(t.id, { wish: 'ще 1/5' }, null);
  ctx.location.hash = '#/mathmap';
  ok(/<small>ще <span class="mf-frac">/.test(w.V.mathmap()), 'побажання в переліку');
});

T.run();
