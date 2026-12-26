/* Тренажер у «Моє»: чи робить сторінка те, чого від неї чекає людина.

   Запуск:  node tools/trainerview-test.js

   Справжні store.js, trainer.js, views-main.js, views-trainer.js і розмітка (minidom.js); підставні — банк
   задач і вікно сцени. app.js теж підставний: лише перемальовує сторінку й веде за адресою; справжній —
   в останніх сценаріях (shell). Книжка вигадана. Годинник — 23.12.2026, 15:00. */

'use strict';
var vm = require('vm'), cab = require('./cabinet'), D = require('./minidom');
var ok = cab.ok, same = cab.same, scenario = cab.scenario, settle = cab.settle, DAY = 1440 * cab.MINUTE;

/* ---------- Вигадана книжка ---------- */

function num(n, l, a, o) { return Object.assign({ n: n, l: l, q: 'Обчисліть.', h: 'Почніть із дужок.', i: [{ s: ['Перший крок ' + n + '.', 'Другий крок ' + n + '.'], a: '$' + a + '$' }] }, o); }
var INDEX = { v: 1, books: [
  { id: 'a7', c: 7, s: 'alg', t: 'Алгебра', sub: '7 клас', by: 'Автор', y: 2015, files: ['Алгебра_7_кл_2015.pdf'], off: 0,
    sec: [{ n: '1', t: 'Початок', p: [{ n: '1', t: 'Вступ', pg: [3, 8], k: 0 }] }] },
  { id: 'a8', c: 8, s: 'alg', t: 'Алгебра', sub: '8 клас · поглиблене вивчення', by: 'Мерзляк', y: 2016, files: ['Алгебра_поглиблене_2016А_Г_Мерзляк.pdf'], off: 2,
    sec: [{ n: '1', t: 'Рівняння', p: [{ n: '1', t: 'Лінійне рівняння', pg: [5, 12], k: 12, full: 1 }, { n: '2', t: 'Функція $y=\\frac{k}{x}$', pg: [13, 19], k: 3 }] },
      { n: '2', t: 'Множини', p: [{ n: '3', t: 'Множина', pg: [20, 24], k: 0 }] }] },
  { id: 'g8', c: 8, s: 'geo', t: 'Геометрія', sub: '8 клас', by: 'Мерзляк', y: 2016, files: ['Геометрія_2016.pdf'], off: 0,
    sec: [{ n: '1', t: 'Трикутники', p: [{ n: '1', t: 'Ознаки', pg: [6, 7], k: 2 }] }] }
] };
var POINT = { t: 'Лінійне рівняння', pg: [5, 12],
  lead: { q: 'Скільки важить коробка?', think: ['Що можна зняти з обох шальок?', 'А якби їх було порівну?'], v: 'terezy' },
  th: [{ h: 'Терези', b: 'Перший рядок.\n\n**Корінь** — число $x$.\n\n- додати $\\frac{1}{2}$;\n- відняти.\n\n> Міняємо знак.\n> Не на нуль.', say: 'Одне й те саме з обох боків.', v: 'terezy' },
    { h: 'Випадки $ax=b$', b: 'Їх три.', say: 'Четвертого немає.' }],
  ex: [{ n: '1', q: 'Розвʼяжіть $2x=6$.', i: [{ s: ['Ділимо на 2.', 'Маємо 3.', 'Перевіряємо.'], a: '$x=3$', note: 'Перевірка коротка.' }] },
    { n: '2', q: 'Розвʼяжіть $3x=6$.', i: [{ s: ['Ділимо на 3.'], a: '$x=2$', v: '3x = 6' }] }, { n: '3', q: 'Розкладіть.', i: [{ s: ['Ось так.'], v: '@modul c=0, r=2' }] }],
  ts: [
    { n: '1.1', l: 1, q: 'Розвʼяжіть рівняння:', h: 'Зберіть ікси ліворуч.', i: [{ q: '$x-1=2$', s: ['Переносимо.', 'Маємо 3.'], a: '$x=3$' }, { q: '$|x-1|=5$', s: ['Два випадки.'], a: '$6;\\ -4$', note: 'Це відстань.', v: '@modul c=1, r=5' }] },
    num('1.2', 1, 'x=4', { home: 1 }), num('1.3', 1, '7'), num('1.4', 1, '8', { home: 1 }),
    num('1.5', 2, '1\\frac{1}{2}', { key: 1 }), num('1.6', 2, '\\frac{3}{4}', { home: 1 }),
    { n: '1.7', l: 2, q: 'Доведіть, що сума двох парних чисел парна.', i: [{ s: ['Запишемо $2a+2b$.', 'Виносимо 2.'], note: 'Так само для трьох.' }] },
    { n: '1.8', l: 2, home: 1, q: 'Подайте у вигляді суми квадратів:', i: [{ q: '$5a^2-2a+1$', h: 'Один із них — $(a-1)^2$.', s: ['Ділимо $5a^2$.'], a: '$(a-1)^2+(2a)^2$' }, { q: '$3^{200}-2^{n+1}\\cdot x_1^2$ і $a^{\\frac{1}{2}}$ при $\\alpha=60^\\circ$', s: ['Порівну.'], a: '$a^2+a^2$' }] },
    num('1.9', 3, '11'), num('1.10', 3, '12', { home: 1 }), num('1.11', 4, '13'), num('1.12', 4, '14', { home: 1 })] };
var BARE = { t: 'Функція', pg: [13, 19], bare: 1, ts: [{ n: '2.1', l: 1, q: '1) $y(1)$; 2) $y(2)$', i: [{ a: '5' }] }, { n: '2.2', l: 2, q: 'Накресліть.', i: [{}] }, { n: '2.3', l: 2, q: 'Умова без малюнка', pic: 1, i: [{}] }] };
var GEO = { t: 'Ознаки', pg: [6, 7], bare: 1, ts: [{ n: '1.1', l: 1, q: 'Скільки сторін?', i: [{ a: '3' }] }, { n: '1.2', l: 1, home: 1, q: 'Скільки кутів?', i: [{ a: '3' }] }] };
var SCENES = { terezy: { t: 'Терези', code: 'S.терези()' }, modul: { t: 'Модуль', code: 'S.модуль()' } };

/* ---------- Кабінет ---------- */

/* Банк задач: t.asked — що просили; t.offline — немає звʼязку. */
function bank(t, win) {
  win.Olymp = { failText: function () { return ['Банк задач закритий', 'Немає ключа.']; } };
  win.BankSeal = { json: function (rel) {
    t.asked.push(rel);
    var f = t.bank[rel.replace(/^trainer\/|\.json$/g, '')];
    return f && !t.offline ? Promise.resolve(JSON.parse(JSON.stringify(f))) : Promise.reject(new Error('немає'));
  } };
}
var used = {};                          // значки, які показали сторінки в усіх сценаріях
function icon(name) { used[name] = 1; return ''; }
var BANK = { index: INDEX, 'a8/1': POINT, 'a8/2': BARE, 'g8/1': GEO, scenes: SCENES };

function start(o) {
  o = o || {};
  var w = cab.world(), win = w.screen, doc = win.document, main = w.live('#main'), on = {};
  var t = { w: w, S: w.S, win: win, main: main, asked: [], went: [], opened: [], bank: Object.assign({}, BANK, o.bank) };
  w.wait(10 * DAY);                    // годинник кабінету починає з 13 грудня
  if (o.db) t.S.importJSON(o.db);
  doc.body = main;
  Object.getPrototypeOf(main).scrollIntoView = function () { t.shown = this; };
  doc.querySelector = function (sel) { return main.querySelector(sel); };
  doc.querySelectorAll = function (sel) { return main.querySelectorAll(sel); };
  doc.addEventListener = function (type, fn) { (on[type] = on[type] || []).push(fn); };
  win.addEventListener = function (type, fn) { (on[type] = on[type] || []).push(fn); };
  // подія спливає від елемента до сторінки, а там її чекає сам тренажер
  ['input', 'focusin', 'keydown'].forEach(function (type) { main.addEventListener(type, function (e) { (on[type] || []).forEach(function (fn) { fn(e); }); }); });
  win.scrollTo = function (x, y) { t.y = y; };
  win.open = function () { var x = { document: { body: { style: {} } }, location: {}, close: function () { x.closed = true; } }; t.opened.push(x); return x; };
  bank(t, win);
  win.icon = icon;
  function route() {
    var h = win.location.hash.replace(/^#/, ''), at = h.indexOf('?'), q = {};
    if (at >= 0) { h.slice(at + 1).split('&').forEach(function (p) { p = p.split('='); q[p[0]] = p[1]; }); h = h.slice(0, at); }
    return { parts: h.split('/').filter(Boolean), query: q, path: h };
  }
  win.App = {
    render: function () { var r = route(); main.innerHTML = r.parts[0] === 'desk' ? w.V.desk(r.query) : r.parts[0] === 'trainer' ? w.V.trainer(r) : ''; if (r.parts[0] !== 'board') w.V.mountTrainer(r); },
    go: function (hash, replace) { t.went.push([hash, !!replace]); win.location.hash = hash; win.App.render(); },
    quietQuery: function (p) {
      var r = route(); Object.keys(p).forEach(function (k) { if (p[k]) r.query[k] = p[k]; else delete r.query[k]; });
      win.location.hash = '#' + r.path + (Object.keys(r.query).length ? '?' + Object.keys(r.query).map(function (k) { return k + '=' + r.query[k]; }).join('&') : '');
      return route();
    }
  };
  ['assets/js/spans.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js', 'assets/js/views-trainer.js'].forEach(function (f) { vm.runInContext(cab.src(f), win, { filename: f }); });
  // набір умови для дошки (MathJax) — лише там, де сценарій його дає
  win.App.need = function (what) { return t.tex && what === 'beamer' ? Promise.resolve() : Promise.reject(new Error('немає звʼязку')); };
  if (o.scenes) win.Trainer.sceneFor = function (line, lib) {
    var m = /^@(\w+)/.exec(line), s = m && lib[m[1]];
    if (!m && /=/.test(line)) return { t: 'Обидва боки', code: 'S.графік() // ' + line };
    return s ? { t: s.t, code: s.code + ' // ' + line } : { say: 'Не розібрав «' + line + '». Напишіть, наприклад, y = x².', ask: 1 };
  };

  t.open = async function (hash) { win.location.hash = hash; win.App.render(); for (var i = 0; i < 4; i++) await settle(); return t; };
  t.rest = async function () { for (var i = 0; i < 4; i++) await settle(); };
  t.day = function (n) { return w.wait(n * DAY); };
  t.text = function (sel) { var e = sel ? main.querySelector(sel) : main; return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  t.all = function (sel) { return main.querySelectorAll(sel); };
  /* Кнопка чи посилання — за тим, що на ньому написано. */
  t.see = function (label) {
    return main.querySelectorAll('button, a').filter(function (b) { var s = b.textContent.replace(/\s+/g, ' ').trim(); return s === label || b.getAttribute('aria-label') === label; })[0] || null;
  };
  /* Натиснути: клавішею чи (mouse) мишею. */
  t.press = async function (label, mouse) {
    var el = typeof label === 'string' ? t.see(label) : label;
    if (!el) throw new Error('немає кнопки «' + label + '» серед: ' + main.querySelectorAll('button, a').map(function (b) { return b.textContent.trim(); }).join(' | '));
    if (el.disabled) throw new Error('кнопка «' + label + '» вимкнена');
    el.focus();
    if (el.tag === 'a') { t.went.push([el.getAttribute('href'), false]); win.location.hash = el.getAttribute('href'); win.App.render(); }
    else { var act = el.getAttribute('data-act'), fn = act === 'nav' ? function (a) { win.App.go(a); } : w.V.trainerActions[act]; if (!fn) throw new Error('немає дії ' + act); fn(el.getAttribute('data-arg') || '', el, { detail: mouse ? 1 : 0 }); }
    await t.rest();
  };
  t.field = function (i) { return main.querySelectorAll('.tr-ans__f')[i || 0]; };
  t.type = function (i, s) { D.type(t.field(i), s); };
  /* Клавіша: там, де зараз фокус, а далі — вгору до сторінки. */
  t.key = async function (key, o) {
    var at = main.contains(w.focused()) ? w.focused() : main, e = D.key(at, key, o);
    if (/^( |Enter)$/.test(key) && at.tag === 'button' && !e.defaultPrevented) await t.press(at);      // так робить сам браузер
    await t.rest();
    return e.defaultPrevented;
  };
  t.answer = async function (i, s) { t.type(i, s); await t.key('Enter'); };
  t.focused = w.focused;
  /* Провести пальцем по елементу. */
  t.swipe = function (sel, dx, dy) {
    var el = t.all(sel)[0], point = function (x, y) { return [{ clientX: x, clientY: y }]; };
    [['touchstart', { touches: point(200, 200) }], ['touchend', { changedTouches: point(200 + dx, 200 + dy) }]].forEach(function (e) { (on[e[0]] || []).forEach(function (fn) { fn(Object.assign({ target: el }, e[1])); }); });
  };
  t.steps = function () { return t.all('li').filter(function (l) { return l.closest('.tr-steps'); }); };
  t.message = function (from, data) { (on.message || []).forEach(function (fn) { fn({ source: from, data: data }); }); };
  t.marks = function (id) { return (t.S.trainerRec(id) || {}).t || {}; };
  /* Стан задачі словом, як його бачить людина на кнопках «Як вийшло». */
  t.how = function () { var b = main.querySelectorAll('.tr-mark').filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }); return b.map(function (x) { return x.textContent.trim(); }).join('+'); };
  return t;
}

/* ---------- Полиця ---------- */

scenario('Полиця: з чого почати, де продовжити, що повторити', async function () {
  var t = await start().open('#/desk');
  ok(/Мерзляк, поглиблений рівень/.test(t.text('[data-tr-shelf]')) && t.all('.tr-book').length === 3, 'книжки на полиці');
  ok(/Тут порожньо/.test(t.text()), 'власні справи — нижче, як були');
  same([t.see('Продовжити'), /Повторити/.test(t.text('[data-tr-shelf]'))], [null, false], 'ще не починали — ні «Продовжити», ні «Повторити»');
  await t.press('Почати Алгебра 8 · тема 1');
  same(t.win.location.hash, '#/trainer/a8/1', '«Почати» — з пункту, де є пояснення, а не з першої-ліпшої книжки');
  t.S.trainerMark('a8.1', '1.1', 'ok'); t.S.trainerMark('a8.1', '1.2', 'no');
  await t.open('#/desk');
  ok(t.see('Продовжити Алгебра 8 · 1.3'), 'видно, куди саме: перша задача, якої ще не брали');
  await t.day(1);
  await t.open('#/desk');
  await t.press('Повторити: 1');
  same(t.win.location.hash, '#/trainer/due', 'що не вийшло вчора — сьогодні повторити');
  POINT.ts.forEach(function (x) { t.S.trainerMark('a8.1', x.n, 'ok'); });
  await t.open('#/desk');
  await t.press('Продовжити Алгебра 8 · тема 2');
  same(t.win.location.hash, '#/trainer/a8/2', 'усе розвʼязано — далі наступний пункт');
  t.w.wait(cab.MINUTE);
  t.S.trainerRead('a8.3', true);
  await t.open('#/desk');
  ok(t.see('Продовжити Алгебра 8 · тема 2'), 'дочитали до кінця, а другий пункт минули — до нього й веде');
  BARE.ts.forEach(function (x) { t.S.trainerMark('a8.2', x.n, 'ok'); });
  await t.open('#/desk');
  ok(t.see('Продовжити Алгебра 8'), 'книжку пройдено — просто книжка');
  await t.press('Продовжити Алгебра 8');
  ok(/Пройдено 3 з 3/.test(t.text()) && !/Продовжити/.test(t.text()), 'а в ній «Продовжити» вже нікуди не веде — її й немає');
});

scenario('Полиця без звʼязку чи ключа — спокійно, і файл не просить по колу', async function () {
  var t = start(); t.offline = true;
  await t.open('#/desk');
  ok(/Банк задач закритий/.test(t.text('[data-tr-shelf]')) && /Тут порожньо/.test(t.text()), 'сказано людською мовою, решта «Моє» на місці');
  t.win.App.render(); t.win.App.render(); await t.rest();
  same(t.asked.length, 1, 'сторінку перемальовано ще двічі — файл просили один раз');
  t.offline = false;
  await t.press('Спробувати ще');
  same(t.all('.tr-book').length, 3, 'звʼязок є — полиця на місці');
});

/* ---------- Книжка й пункт ---------- */

scenario('Книжка: пункти, що в них є, скільки пройдено', async function () {
  var t = start();
  t.S.trainerRead('a8.3', true);
  t.w.wait(cab.MINUTE);
  POINT.ts.slice(0, 6).forEach(function (x) { t.S.trainerMark('a8.1', x.n, 'ok'); });
  await t.open('#/trainer/a8');
  var rows = t.all('.tr-point').map(function (r) { return r.textContent.replace(/\s+/g, ' ').trim(); });
  ok(/^Тема 1 Лінійне рівняння с. 5–12 · пояснення й розвʼязання/.test(rows[0]) && /6 з 12/.test(rows[0]), rows[0]);
  ok(/лише умови/.test(rows[1]) && /лише сторінка книжки/.test(rows[2]) && /прочитано/.test(rows[2]), 'інші — лише умови, лише сторінка');
  ok(!/\$|frac/.test(rows[1]) && t.all('.mf-frac').length === 1, 'формула в назві набрана, дріб — з рискою');
  ok(/Пройдено 1 з 3 тем/.test(t.text()), 'пройдено той, що прочитаний: у ньому задач немає; пункт, розвʼязаний наполовину, — ще ні');
  same(t.all('[data-act="tr-want"]').map(function (b) { return b.getAttribute('aria-pressed'); }), ['false', 'false'], '«Хочу наступним» — лише на неписаних, і чути, що це вмикач');
  await t.press(t.all('[data-act="tr-want"]')[0]);
  same([t.S.trainerRec('a8.2').want, t.all('[data-act="tr-want"]')[0].getAttribute('aria-pressed')], [1, 'true'], 'побажання записано');
  await t.press(t.all('[data-act="tr-want"]')[0]);
  same(t.S.trainerRec('a8.2'), null, 'ще раз — зняли');
  ok(!/пункт|п\. \d/i.test(t.text()), '25.12: «пункт» плутали з параграфом — лишились § і теми');
  await t.press('Продовжити: 1.7');
  same(t.win.location.hash, '#/trainer/a8/1/1.7', 'продовжити — у цій книжці');
});

scenario('Теорія: правила, перелік, жирне; прочитано — до задач', async function () {
  var t = await start().open('#/trainer/a8/1');
  ok(/Скільки важить коробка\?.*Що можна зняти/.test(t.text()) && !/Корінь/.test(t.text()), 'спершу — гачок із запитаннями, і лише він');
  await t.press('Далі');
  same(t.all('.tr-rule').map(function (r) { return r.textContent; }), ['Міняємо знак.Не на нуль.'], 'рядки правила — в одній рамці');
  same([t.all('li').filter(function (l) { return /додати|відняти/.test(l.textContent); }).length, t.all('b').some(function (b) { return b.textContent === 'Корінь'; }), /\*\*|\$/.test(t.text())], [2, true, false], 'перелік, жирне, і жодного сліду розмітки');
  ok(/Корінь — число x/.test(t.text()), 'проміжки довкола жирного цілі');
  ok(/Одне й те саме з обох боків\./.test(t.text('.tr-one')) && t.see('Показати') && !t.see('Прочитано, до задач'), '«Одним реченням» і кнопка показу');
  await t.press('Далі');
  await t.press('Прочитано, до задач');
  same([t.win.location.hash, t.S.trainerRec('a8.1').th], ['#/trainer/a8/1/tasks', 356], 'позначено й перейшли');
});

/* Пункт, записаний аркушами: рядки, гілки, рамка, а те саме словами — за кнопкою. */
function sheeted() {
  var P = JSON.parse(JSON.stringify(POINT));
  P.th = [{ h: 'Модуль', z: ['$|x|$', { f: [['$x\\ge 0$', '$x$'], ['$x<0$', '$-x$']] }, { r: '**Два** випадки' }], b: 'Довше про відстань.', say: 'Кроки до нуля.', v: 'modul' }, { h: 'Далі', z: ['$x=1$'] }];
  P.th.push({ h: 'Три шляхи', z: [{ f: [['$a$', '1'], ['$b$', '2'], ['$c$', '3']] }] });
  P.ts[0].i = [{ q: '$|x|-x$', fig: '<svg class="намальовано"></svg>', z: [{ f: [['$x\\ge 0$', '= $0$'], ['$x<0$', '= $-2x$']] }], s: ['Довше про гілки.'], a: '$0$ або $-2x$' }, { q: '$x+1=2$', z: ['$x=2-1$', '$x=1$'], s: ['Переносимо одиницю.'], a: '$x=1$' }];
  return { 'a8/1': P };
}

scenario('Теорія аркушами: одна думка на аркуш, гортають стрілками й пальцем, довше — за кнопкою', async function () {
  var t = await start({ bank: sheeted() }).open('#/trainer/a8/1');
  function at() { return [t.text('.tr-card__t'), t.text('.tr-leaf__n')]; }
  same([await t.key('ArrowLeft'), t.text('.tr-leaf__n')], [false, '1 / 4'], 'перший — ліворуч нікуди');
  await t.key('ArrowRight');
  same(at(), ['Модуль', '2 / 4'], '→ — наступний аркуш');
  same(t.all('.tr-pip').map(function (p) { return p.getAttribute('aria-current'); }), [null, 'true', null, null], 'на якому стоїмо — видно з крапок');
  await t.key('ArrowLeft'); same(at()[1], '1 / 4', '← — назад'); await t.key('ArrowRight');
  same([t.all('.tr-way').map(function (w) { return w.textContent.replace(/\s+/g, ' ').trim(); }), t.text('.tr-box'), t.all('.tr-box b').length], [['x ≥ 0x', 'x < 0−x'], 'Два випадки', 1], 'гілки поруч, головне — у рамці');
  ok(!/Довше про відстань|Кроки до нуля/.test(t.text()), 'довге пояснення не заважає');
  await t.press('Докладніше');
  ok(/Довше про відстань/.test(t.text()) && /Кроки до нуля/.test(t.text()), 'і відкривається кнопкою');
  await t.press('Докладніше');
  ok(!/Довше про відстань/.test(t.text()), 'ще раз — сховати');
  t.swipe('[data-tr-leaf]', -120, 10);
  same([at(), t.see('Докладніше')], [['Далі', '3 / 4'], null], 'пальцем ліворуч — далі; словами тут нічого немає — і кнопки теж');
  t.swipe('[data-tr-leaf]', 90, 200); t.swipe('[data-tr-leaf]', 20, 0); t.swipe('.tr-tabs', -120, 0);
  same(at()[1], '3 / 4', 'униз, ледь-ледь чи повз аркуш — то не гортання');
  t.swipe('[data-tr-leaf]', -120, 10); t.swipe('[data-tr-leaf]', -120, 10);
  same(at()[1], '4 / 4', 'за останнім — нічого');
  var arrows = t.all('.tr-way__a').map(function (a) { return a.innerHTML; });
  same(arrows.filter(function (d, i) { return arrows.indexOf(d) === i; }).length, 3, 'три гілки — три різні стрілки: ліворуч, униз, праворуч');
  t.swipe('[data-tr-leaf]', 120, 0);
  same(at()[1], '3 / 4', 'праворуч — назад');
  await t.press('Далі'); await t.press('Прочитано, до задач');
  same(t.win.location.hash, '#/trainer/a8/1/tasks', 'з останнього — до задач');
  await t.open('#/trainer/a8/1');
  same(at()[1], '4 / 4', 'повернулись — на тому самому аркуші');
  await t.press('1. Початок');
  same(at()[1], '1 / 4', 'крапки під аркушем — на будь-який');
});

scenario('План теми: про що вона, що вже пройдено, — і звідти на будь-який аркуш', async function () {
  var bank = sheeted();
  same((await start({ bank: bank }).open('#/trainer/a8/1')).all('.tr-pip').length, 4, 'три аркуші видно й із крапок — плану немає');
  bank['a8/1'].th.push({ h: 'Перевірка $x$', z: ['$x=1$'] });
  var t = await start({ bank: bank }).open('#/trainer/a8/1');
  function plan() { return t.all('.tr-plan')[0].kids.map(function (li) { return li.textContent.trim() + (/is-done/.test(li.getAttribute('class')) ? ' ✓' : ''); }); }
  await t.key('ArrowRight');
  same([t.text('.tr-card__t'), t.text('.tr-leaf__n'), plan()], ['План', '2 / 6', ['Модуль', 'Далі', 'Три шляхи', 'Перевірка x']], 'план — одразу за початком, ще нічого не пройдено');
  await t.key('ArrowRight'); await t.key('ArrowRight');
  same(t.text('.tr-card__t'), 'Далі', 'пройшли перший аркуш');
  await t.press('План');
  same(plan(), ['Модуль ✓', 'Далі', 'Три шляхи', 'Перевірка x'], 'пройдене закреслено, а те, на чому стоїмо, — ще ні');
  same(t.see('План'), null, 'на самому плані кнопки «План» немає');
  await t.press('Три шляхи');
  same([t.text('.tr-card__t'), t.text('.tr-leaf__n')], ['Три шляхи', '5 / 6'], 'з плану — просто на аркуш');
  await t.key('ArrowLeft'); await t.press('План');
  same(plan()[2], 'Три шляхи', 'повернулись назад — аркуш не пройдено');
  t.S.trainerRead('a8.1', true); t.win.App.render();
  same(plan().join('').match(/✓/g).length, 4, 'теорію прочитано — закреслено все');
});

scenario('Креслення аркуша: гачка — завжди, решти — де є місце збоку', async function () {
  var t = await start({ scenes: true, bank: sheeted() }).open('#/trainer/a8/1');
  same(t.text('.tr-scene__t'), 'Терези', 'гачок показує своє одразу');
  await t.press('Далі');
  same([!!t.see('Показати'), t.text('.tr-scene__t')], [true, null], 'колонка під текстом — креслення чекає на кнопку');
  var proto = Object.getPrototypeOf(t.all('.tr-leaf')[0]);
  proto.getBoundingClientRect = function () { return { left: this.getAttribute('data-tr-side') === null ? 0 : 900, top: 0, width: 300, height: 300 }; };
  await t.press('Назад'); await t.press('Далі');
  same(t.text('.tr-scene__t'), 'Модуль', 'колонка поруч — креслення вже там');
});

scenario('Розвʼязання аркушем: рядок за рядком, відповідь у рамці, словами — за кнопкою', async function () {
  var t = await start({ bank: sheeted() }).open('#/trainer/a8/1/1.1');
  same(t.all('.tr-sheet').length, 0, 'нічого не відкрито — порожнього аркуша немає');
  await t.press(t.all('[data-act="tr-step"]')[0]);
  same(t.all('.tr-sheet').map(function (s) { return /<svg class="намальовано"/.test(s.innerHTML); }), [true], 'а рисунок до відповіді — на ній');
  same(t.all('[data-tr-i="1.1:0"]')[0].querySelectorAll('button').filter(function (b) { return /Підказка/.test(b.textContent); }).length, 0, 'розвʼязання перед очима — підказка вже ні до чого');
  same([t.all('.tr-box').map(function (b) { return b.textContent; }), t.all('.tr-answer').length], [['0', '−2x'], 0], 'відповідь уже стоїть у гілках — удруге її не пишемо');
  same([t.see('Докладніше') !== null, /Довше про гілки/.test(t.text())], [true, false], 'словами — лише коли попросять');
  await t.press('Докладніше');
  ok(/Довше про гілки/.test(t.text()), 'попросили');
  await t.press('Докладніше'); ok(!/Довше про гілки/.test(t.text()), 'і сховали'); await t.press('Докладніше');
  await t.press(t.all('[data-act="tr-step"]')[0]);
  same([t.steps().length, t.all('[data-act="tr-words"]').length], [2, 1], 'другий пункт: лише перший рядок, і «докладніше» ще не пропонуємо — там відповідь');
  await t.press(t.all('[data-act="tr-all"]')[0]);
  same([t.all('.tr-answer').length, t.all('[data-act="tr-words"]').length], [1, 2], 'відкрито все');
});

scenario('Формули — з повітрям: дія відбита проміжками, знак числа — ні, мінус — мінус, а не дефіс', async function () {
  var list = [
    ['(a-3)x=a-3', '(a − 3)x = a − 3'], ['-x=-5', '−x = −5'], ['x = 3', 'x = 3'], ['|x|-3\\ne -|x|', '|x| − 3 ≠ −|x|'], ['2|-3|', '2|−3|'],
    ['\\left|x-1\\right|=-2', '|x − 1| = −2'], ['x=\\pm 2', 'x = ±2'], ['x\\cdot 0=0', 'x · 0 = 0'], ['(-2)\\cdot(-3)', '(−2) · (−3)'], ['6;\\ -4', '6; −4'],
    ['2^{n-1}+1', '2n−1 + 1'], ['\\frac{-a-1}{2}', '−a − 12'], ['12:4<=5', '12 : 4 ≤ 5'], ['\\ast-3a', '∗ − 3a'], ['1{,}5-x>-1', '1,5 − x > −1'],
    ['\\begin{cases}-x+y=1\\\\-y=2\\end{cases}', '−x + y = 1−y = 2'], ['\\text{не-число}', 'не-число'], ['x_1-x_2=', 'x1 − x2 ='],
    ['A\\cap B=\\varnothing', 'A ∩ B = ∅'], ['A\\cup B\\supset A', 'A ∪ B ⊃ A'], ['\\mathbb{Z}\\setminus\\mathbb{N}\\subset\\mathbb{Z}', 'ℤ ∖ ℕ ⊂ ℤ'],
    ['5!=1\\cdot 2=2', '5! = 1 · 2 = 2'], ['(n-1)!+2!=n!', '(n − 1)! + 2! = n!'], ['x!=3', 'x ≠ 3'], ['x != -3', 'x ≠ −3'], ['a>=2=>a->b', 'a ≥ 2 ⇒ a → b']
  ];
  var card = { h: 'Знаки', b: list.map(function (p) { return '- $' + p[0] + '$'; }).join('\n') };
  var t = await start({ bank: { 'a8/1': Object.assign({}, POINT, { lead: null, th: [card] }) } }).open('#/trainer/a8/1');
  same(t.all('li').map(function (l) { return l.textContent; }), list.map(function (p) { return p[1]; }), 'кожна — як у підручнику');
});

/* 25.12: «якщо якась задача на дошці, то щоб було тут це підмічено синім кольором». */
scenario('Задачі: що вже на дошці — видно в сітці', async function () {
  var t = start();
  t.S.trainerMark('a8.1', '1.2', 'ok');
  function blue() { return t.all('.tr-cell.on-desk').map(function (c) { return c.getAttribute('aria-label'); }); }
  await t.open('#/trainer/a8/1/tasks');
  same([blue(), t.S.deskItems().length, /на дошці/.test(t.text('.tr-legend'))], [[], 0, false], 'дошки книжки ще немає — нічого не підмічено, і нової справи від цього не зʼявилось');
  await t.open('#/trainer/a8/1/1.1'); await t.press('На дошку');
  await t.open('#/trainer/a8/1/1.2'); await t.press('На дошку');
  await t.open('#/trainer/a8/1/tasks');
  same(blue(), ['1.1, рівень 1, на дошці, не бралась', '1.2, рівень 1, на дошці, сам'], 'обидві підмічено, і «сам» лишилось');
  ok(/на дошці 2/.test(t.text('.tr-legend')), 'і під сіткою: ' + t.text('.tr-legend'));
  var b = t.S.getBoard(t.S.deskItems()[0].id);
  b.slides.shift();
  await t.open('#/trainer/a8/1/tasks');
  same(blue().length, 1, 'слайд видалили — позначка зникла');
});

scenario('Приклади: кроки по одному', async function () {
  var t = await start().open('#/trainer/a8/1/examples');
  same(t.steps().length, 0, 'спершу — лише умова');
  await t.press(t.all('button').filter(function (b) { return b.textContent.trim() === 'Далі'; })[0]);
  same(t.steps().map(function (l) { return l.textContent; }), ['Ділимо на 2.'], '«Далі» — один крок');
  same([t.all('.tr-task')[0].querySelectorAll('li, button').map(function (e) { return e.textContent.trim(); }), t.shown.textContent.trim()],
    [['Ділимо на 2.', 'Далі', 'Усе одразу'], 'ДаліУсе одразу'], 'кнопки — під кроком, і видно й крок, і їх');
  await t.key(' '); await t.key(' ');
  same([t.steps().length, /Відповідь/.test(t.text('.tr-steps'))], [3, false], 'пробіл — наступні');
  await t.key(' ');
  ok(/Відповідь x = 3/.test(t.text()) && /Варто знати/.test(t.text()), 'за кроками — відповідь і «варто знати»');
  await t.key(' ');
  same(t.steps().length, 4, 'приклад скінчився — пробіл відкриває наступний');
  same([Object.keys(t.marks('a8.1')).length, t.all('.tr-ans__f').length], [0, 0], 'приклад — не задача: ні поля, ні позначки');
  t = await start().open('#/trainer/a8/1/examples');
  await t.press(t.all('button').filter(function (b) { return b.textContent.trim() === 'Усе одразу'; })[0]);
  same(t.steps().length, 3, '«Усе одразу»');
});

scenario('Задачі: стан і рівень кожної, відбір', async function () {
  var t = start();
  t.S.trainerMark('a8.1', '1.1', 'ok'); t.S.trainerMark('a8.1', '1.2', 'no'); t.S.trainerMark('a8.1', '1.3', 'hint');
  await t.open('#/trainer/a8/1/tasks');
  same(t.all('.tr-cell').slice(0, 5).map(function (c) { return c.getAttribute('aria-label'); }),
    ['1.1, рівень 1, сам', '1.2, рівень 1, не вийшло', '1.3, рівень 1, з підказкою', '1.4, рівень 1, не бралась', '1.5, рівень 2, ключова, не бралась'], 'не лише кольором');
  same(t.all('.tr-cell')[4].querySelectorAll('i').map(function (i) { return i.classList.contains('is-on'); }), [true, true, false, false], 'рівень — рисками: дві з чотирьох');
  await t.press('Рівень 3');
  same(t.all('.tr-cell').map(function (c) { return c.getAttribute('href'); }), ['#/trainer/a8/1/1.9', '#/trainer/a8/1/1.10'], 'відбір за рівнем');
  await t.press('Рівень 3'); await t.press('Не вийшло 1');
  same(t.all('.tr-cell').length, 1, 'рівень зняли, «не вийшло» — одна');
  same(t.win.location.hash, '#/trainer/a8/1/tasks?s=no', 'відбір — в адресі');
  await t.press('Не вийшло 1'); await t.press('Ключові 1');
  same(t.all('.tr-cell').map(function (c) { return c.getAttribute('aria-label'); }), ['1.5, рівень 2, ключова, не бралась'], 'ключові');
  await t.press('Рівень 1');
  ok(/Таких задач немає/.test(t.text()), 'порожній відбір — сказано');
});

/* ---------- Задача ---------- */

scenario('Задача: правильно, частково, неправильно', async function () {
  var t = await start().open('#/trainer/a8/1/1.1');
  same([t.all('.tr-ans__f').length, t.focused() === t.field(0)], [2, true], 'поле на кожен пункт, перше — вже у фокусі');
  await t.answer(0, '5');
  ok(/Не збігається/.test(t.text('.tr-say')) && t.focused() === t.field(0), 'не те — і можна одразу правити');
  t.type(0, '3');
  same(t.text('.tr-say'), '', 'правлять — попередній вирок не висить');
  await t.key('Enter');
  ok(/Правильно/.test(t.text('.tr-say')) && t.focused() === t.field(1), 'правильно — фокус у наступному полі');
  same(t.marks('a8.1'), {}, 'не все готово — позначки ще немає');
  await t.answer(1, '6');
  ok(/ще не всі/.test(t.all('.tr-say')[1].textContent), 'частково');
  await t.answer(1, '6; -4');
  same([t.how(), t.marks('a8.1')['1.1']], ['Сам', ['ok', 356, 0, 0]], 'усе сходиться без підказок — «сам», позначилось саме');
  ok(/Це відстань/.test(t.text()), '«варто знати» — коли вже розвʼязано');
  await t.key('Enter');
  same([t.win.location.hash, t.went.slice(-1)[0][1]], ['#/trainer/a8/1/1.2', true], 'ще раз Enter — до наступної, і «Назад» поверне до списку, а не по всіх задачах');
});

scenario('Відповідь — одне з двох: кнопки замість поля', async function () {
  var P = Object.assign({}, POINT, { ts: [{ n: '1.1', l: 1, q: 'Чи правильно?', i: [{ q: '$5\\ast\\mathbb{N}$, $\\{x\\mid x>1\\}$, $\\{-2, -1\\}$', s: ['Натуральне.'], a: '$5\\in\\mathbb{N}$' }, { q: '$2<1$', s: ['Ні.'], a: 'ні' }, { q: '$x-1=2$', a: '$x=3$' }] }, num('1.2', 1, '7')] });
  function picks(k) { return t.all('[data-tr-i]')[k].querySelectorAll('.tr-pick').map(function (b) { return b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '!' : ''); }); }
  var t = await start({ bank: { 'a8/1': P } }).open('#/trainer/a8/1/1.1');
  ok(/5 ?∗ ?ℕ, \{x ∣ x > 1\}, \{−2, −1\}/.test(t.text('.tr-item__q')), 'умова набрана, риска «такі, що» — з проміжками: ' + t.text('.tr-item__q'));
  same([picks(0), picks(1), t.all('.tr-ans__f').length, t.see('Перевірити') && t.all('[data-act="tr-check"]').length], [['∈', '∉'], ['так', 'ні'], 1, 1], 'знак ∈ з клавіатури не набрати — його обирають; поле лише там, де відповідь пишуть');
  ok(t.focused() === t.all('.tr-pick')[0], 'фокус — на першій кнопці');
  await t.press('∈');
  ok(/Правильно/.test(t.all('.tr-say')[0].textContent) && picks(0)[0] === '∈!' && t.focused() === t.all('.tr-pick')[2], 'натиснули — одразу вирок, фокус у наступному пункті');
  await t.press('ні');
  ok(t.focused() === t.field(0), 'далі — поле');
  t.type(0, '{1/7,2/7, 1,5}');
  same([t.all('.tr-echo')[2].querySelectorAll('.mf-frac').length, t.all('.tr-echo')[2].textContent.replace(/\s+/g, ' ').trim()], [2, '{17, 27, 1,5}'], 'множина з дробів через кому без проміжків — окремі дроби, а не вежа з одного');
  t.type(0, '{√2, -1/2, x^2}');
  same(t.all('.tr-echo')[2].textContent.replace(/\s+/g, ' ').trim(), '{√2, −12, x²}', 'корінь і степінь біля самої дужки — теж набрані');
  await t.press('∉');
  await t.answer(0, '3');
  same([t.how(), picks(0)], ['Сам', ['∈!', '∉']], 'усе з першого разу — «сам»; правильне вже не перебити');
  t = await start({ bank: { 'a8/1': P } }).open('#/trainer/a8/1/1.1');
  await t.press('∉');
  ok(/Не збігається/.test(t.all('.tr-say')[0].textContent) && picks(0)[1] === '∉!' && t.all('.tr-pick.is-no').length === 1, 'не те — видно, що обрали, і червоне лише воно');
  await t.press('∈'); await t.press('ні'); await t.answer(0, '3');
  same(t.how(), 'З підказкою', 'з двох помилились — друга вже не вгадана самим');
});

scenario('Дивились підказку чи крок — «з підказкою»; людина вирішує сама', async function () {
  var t = await start().open('#/trainer/a8/1/1.3');
  await t.press('Підказка');
  ok(/Почніть із дужок/.test(t.text()) && !t.see('Підказка'), 'підказка');
  await t.answer(0, '7');
  same(t.how(), 'З підказкою', 'після підказки — «з підказкою»');
  await t.press('Сам');
  same([t.how(), t.marks('a8.1')['1.3']], ['Сам', ['ok', 356, 0, 0]], 'людина сказала «сам» — її слово');
  await t.press('Сам');
  same([t.how(), t.marks('a8.1')], ['', {}], 'ще раз — зняла');
  await t.open('#/trainer/a8/1/1.4');
  await t.press('Не вийшло');
  await t.press('Крок');
  same([t.steps().length, t.all('.tr-answer').length], [1, 0], 'крок один, відповіді ще не видно');
  await t.press('Крок');
  ok(!t.see('Крок') && !t.all('.tr-answer').length && t.see('Відповідь'), 'кроки скінчились — відповідь окремо');
  await t.press('Відповідь');
  ok(/Відповідь 8/.test(t.text('.tr-answer')), 'і відповідь');
  await t.answer(0, '8');
  same(t.how(), 'Не вийшло', 'людина вже сказала «не вийшло» — правильна відповідь цього не перебиває');
  await t.open('#/trainer/a8/1/1.9');
  await t.press('Усе розвʼязання');
  same([t.steps().length, t.all('.tr-answer').length], [2, 1], 'усе розвʼязання — кроки й відповідь разом');
  await t.answer(0, '11');
  same(t.how(), 'З підказкою', 'дивились розвʼязання — не «сам»');
});

scenario('Підказка окремого пункту; кнопка зникла — фокус лишився в тому ж пункті', async function () {
  function spot() { var box = t.focused() && t.focused().closest('[data-tr-i]'); return box && box.getAttribute('data-tr-i'); }
  var t = await start().open('#/trainer/a8/1/1.8');
  same(t.all('[data-act="tr-hint"]').length, 1, 'підказка є лише в першого');
  await t.press('Підказка');
  same([/Один із них/.test(t.all('[data-tr-i]')[0].textContent), t.see('Підказка'), spot()], [true, null, '1.8:0'], 'вона — у своєму пункті');
  ok(/^Підказка\. Один/.test(t.shown.textContent), 'і до неї прокручено: вона могла опинитись нижче краю');
  await t.press(t.all('[data-act="tr-all"]')[1]);
  same([t.steps().length, spot()], [1, '1.8:1'], 'розвʼязання другого відкрито — і Tab піде від нього, а не згори сторінки');
  await t.open('#/trainer/a8/1/1.1');
  await t.press(t.all('[data-act="tr-hint"]')[1]);
  same([t.all('.tr-hint').map(function (h) { return h.textContent + ' ← ' + h.closest('[data-tr-i]').getAttribute('data-tr-i'); }), spot()], [['Підказка. Зберіть ікси ліворуч. ← 1.1:1'], '1.1:1'],
    'спільну для задачі показуємо там, де попросили: у довгій задачі верх уже за краєм екрана');
});

scenario('Доведення й «саме такий запис»: судить людина', async function () {
  var t = await start().open('#/trainer/a8/1/1.7');
  same([t.all('.tr-ans__f').length, t.how()], [0, ''], 'порівнювати нема чого — і поля немає');
  await t.press('Показати розвʼязання');
  same([t.steps().length, t.how(), /Так само для трьох/.test(t.text())], [2, '', true], 'розвʼязання видно, позначку ставить людина');
  same(t.all('.tr-answer').length, 0, 'відповіді в доведення немає — і порожнього рядка «Відповідь» теж');
  await t.press('Сам');
  same(t.marks('a8.1')['1.7'], ['ok', 356, 0, 0], 'сам');
  await t.open('#/trainer/a8/1/1.8');
  await t.answer(0, '5a^2-2a+1');
  ok(/звірте/.test(t.text('.tr-say')) && t.all('.tr-answer').length === 1 && t.how() === '', 'рівне, але просили суму квадратів: відповідь поруч, рішення — за людиною');
});

scenario('Набране — набраним: дріб із рискою, корінь, мішане число', async function () {
  var t = await start().open('#/trainer/a8/1/1.6');
  t.type(0, '3/4');
  same(t.all('.mf-frac').filter(function (f) { return f.closest('.tr-echo'); }).length, 1, 'дріб — з рискою');
  t.type(0, 'sqrt(2)');
  same(t.text('.tr-echo'), '√2', 'корінь — знаком');
  await t.open('#/trainer/a8/1/1.5');
  await t.answer(0, '1 1/2');
  ok(/Правильно/.test(t.text('.tr-say')), 'мішане число — півтора, а не одинадцять других');
  same([t.all('.mf-frac').filter(function (f) { return f.closest('.tr-echo'); }).length, /1/.test(t.text('.tr-echo'))], [1, true], 'і видно, що зрозуміли саме так');
  await t.open('#/trainer/a8/1/1.3');
  t.type(0, '7');
  same(t.text('.tr-echo'), '', 'просте число двічі не показуємо');
});

scenario('Плюс-мінус: такої клавіші немає, тож «+-4» і «+/-4» — це 4 і −4', async function () {
  var P = Object.assign({}, POINT, { ts: [num('1.1', 1, '4;\\ -4'), num('1.2', 1, '5;\\ 3;\\ -3'), num('1.3', 1, 'a-b')] });
  var t = await start({ bank: { 'a8/1': P } }).open('#/trainer/a8/1/1.1');
  await t.answer(0, '+-4');
  same([t.text('.tr-say'), t.text('.tr-echo')], ['Правильно', '±4'], 'обидва корені одним записом, і видно, як його зрозуміли');
  await t.open('#/trainer/a8/1/1.2'); await t.answer(0, '5; x = +/- 6/2');
  same(t.text('.tr-say'), 'Правильно', 'і в переліку, і після «x =»');
  await t.open('#/trainer/a8/1/1.3'); await t.answer(0, 'a+-b');
  same(t.text('.tr-say'), 'Правильно', 'усередині виразу «+-» лишається плюсом і мінусом');
});

scenario('Відповів унизу екрана — видно і вирок, і наступне поле', async function () {
  function shown() { return (t.shown.closest('[data-tr-i]') || t.shown).getAttribute('data-tr-i') + ' ' + t.shown.getAttribute('class'); }
  var t = await start().open('#/trainer/a8/1/1.1');
  same(t.shown, undefined, 'щойно відкрили — сторінка стоїть угорі: спершу читають умову');
  await t.answer(0, '5');
  same(shown(), '1.1:0 tr-back', 'рядок під полем — у видимій частині');
  await t.answer(0, '3');
  same(shown(), '1.1:1 tr-back', 'правильно — видно наступне поле разом із рядком під ним');
  await t.open('#/trainer/a8/1/1.8'); await t.answer(0, '5a^2-2a+1');
  same(shown(), '1.8:0 tr-answer', '«звірте з відповіддю» — видно й відповідь');
});

scenario('Приїхали зміни з іншої вкладки: набране, кроки й фокус на місці', async function () {
  var t = await start().open('#/trainer/a8/1/1.1');
  await t.press('Крок');
  t.type(1, '6; -');
  t.win.App.render(); await t.rest();
  same([t.field(1).value, t.steps().length, t.focused() === t.field(1), t.field(1).selectionStart], ['6; -', 1, true, 4], 'усе як було, курсор там само');
  await t.press('Не вийшло');
  same([t.field(1).value, t.steps().length], ['6; -', 1], 'і після власної позначки');
  await t.open('#/trainer/a8/1/1.2'); await t.open('#/trainer/a8/1/1.1');
  same(t.field(1).value, '6; -', 'сходили до сусідньої й повернулись — теж');
});

scenario('Клавіші', async function () {
  var t = await start().open('#/trainer/a8/1/1.3');
  await t.key('ArrowRight');
  same(t.win.location.hash, '#/trainer/a8/1/1.4', '→ з порожнього поля — наступна');
  await t.key('ArrowLeft');
  same(t.win.location.hash, '#/trainer/a8/1/1.3', '← — попередня');
  t.type(0, '12');
  ok(!(await t.key('ArrowLeft')) && !(await t.key(' ')), 'у полі з текстом стрілки й пробіл — звичайні');
  same([t.win.location.hash, t.steps().length], ['#/trainer/a8/1/1.3', 0], 'нікуди не пішли, крок не відкрився');
  t.type(0, '');
  await t.key('ArrowRight', { ctrlKey: true });
  same(t.win.location.hash, '#/trainer/a8/1/1.3', 'Ctrl+→ — не наша');
  ok(await t.key(' '), 'пробіл — крок, і сторінка не стрибає');
  same(t.steps().length, 1, 'крок відкрито');
  t.see('Підказка').focus();
  same([await t.key(' '), t.steps().length], [false, 1], 'на кнопці пробіл натискає кнопку');
  await t.open('#/trainer/a8/1/1.1'); await t.key('ArrowLeft');
  same(t.win.location.hash, '#/trainer/a8/1/1.1', 'перша — далі нікуди');
  await t.open('#/trainer/a8/1');
  same(await t.key(' '), false, 'у теорії відкривати нема чого — пробіл гортає сторінку, як завжди');
  await t.open('#/trainer/a8/1/check'); await t.press('Почати');
  same([await t.key('ArrowRight'), /1\.2/.test(t.text('.tr-task__h'))], [true, true], 'у перевірці → — «Далі»');
});

/* ---------- Перевір себе ---------- */

scenario('«Перевір себе»: схожі на ті, що не вийшли, далі нерозвʼязані; вибір сталий', async function () {
  var t = start();
  ['1.1', '1.2', '1.4'].forEach(function (n) { t.S.trainerMark('a8.1', n, 'ok'); });
  t.S.trainerMark('a8.1', '1.5', 'no'); t.S.trainerMark('a8.1', '1.3', 'hint');
  await t.open('#/trainer/a8/1');
  await t.press('Перевір себе');
  ok(/10 задач/.test(t.text('[data-tr-main]')), 'десять задач');
  await t.press('Почати');
  var x = t.S.trainerRec('a8.1').x.map(function (r) { return r[0]; });
  same(x, ['1.3', '1.6', '1.1', '1.4', '1.7', '1.8', '1.9', '1.10', '1.11', '1.12'], 'схожа на 1.5 — це 1.6; у 1.3 схожу вже розвʼязано — вона сама; далі шість нерозвʼязаних і дві розвʼязані, рівні зростають');
  ok(/1\.3/.test(t.text('.tr-task__h')), 'перша — перед очима');
  await t.answer(0, '7');
  same([t.how(), /1\.3/.test(t.text('.tr-task__h'))], ['Сам', true], 'розвʼязали — задача лишається, доки не скажуть «Далі»');
  await t.press('Далі');
  ok(/1\.6/.test(t.text('.tr-task__h')), 'наступна');
  t = await start({ db: t.S.exportJSON() }).open('#/trainer/a8/1/check');
  same([t.S.trainerRec('a8.1').x.map(function (r) { return r[0]; }).join(), /1\.6/.test(t.text('.tr-task__h'))], [x.join(), true], 'перезавантажили — той самий набір, на тому самому місці');
  await t.press('Не вийшло'); await t.press('Далі');
  await t.press('З підказкою'); await t.press('Далі');
  for (var i = 0; i < 7; i++) { await t.press('Сам'); await t.press(i < 6 ? 'Далі' : 'Підсумок'); }
  var sum = t.text('[data-tr-main]');
  ok(/Сам — 8 з 10/.test(sum) && /З підказкою: 1\.1/.test(sum) && /Не вийшло: 1\.6/.test(sum), 'наприкінці — скільки сам: ' + sum.slice(-150));
  ok(/Повторити: завтра — 1\.6; 26 грудня — 1\.1; 30 грудня — 1\.3$/.test(sum.replace(/ ?Ще раз$/, '')), 'і що коли повторити');
  await t.press('1.6, не вийшло');
  ok(/1\.6/.test(t.text('.tr-task__h')) && t.how() === 'Не вийшло', 'за номером можна повернутись до задачі');
  await t.press('Підсумок'); await t.press('Ще раз');
  same(t.S.trainerRec('a8.1').x.slice(0, 4), [['1.1', ''], ['1.6', ''], ['1.5', ''], ['1.2', '']], 'ще раз — новий набір, спершу те, що не вийшло');
});

scenario('«Перевір себе»: новий набір з іншого пристрою; задачі, якої в книжці вже немає', async function () {
  var t = await start().open('#/trainer/a8/1/check');
  await t.press('Почати');
  ok(/1\.1/.test(t.text('.tr-task__h')), 'перша — 1.1');
  t.S.trainerRound('a8.1', ['1.9', '1.10']);
  t.win.App.render(); await t.rest();
  same([/1\.9/.test(t.text('.tr-task__h')), t.all('.tr-dot').length], [true, 2], 'почали наново деінде — тут теж новий набір');
  t.S.trainerRound('a8.1', ['1.99', '1.10']);
  t.win.App.render(); await t.rest();
  same([/1\.10/.test(t.text('.tr-task__h')), t.all('.tr-dot').length], [true, 1], 'номер у книжці виправили — перевірка йде далі без нього');
});

scenario('«Перевір себе», коли все розвʼязано, і на неписаному пункті', async function () {
  var t = start();
  POINT.ts.forEach(function (x) { t.S.trainerMark('a8.1', x.n, 'ok'); });
  await t.open('#/trainer/a8/1/check'); await t.press('Почати');
  same(t.S.trainerRec('a8.1').x.length, 10, 'усе розвʼязано — десять із них');
  await t.press('Сам');
  ok(t.see('Далі') && !t.see('Далі').disabled, 'та сама позначка того ж дня — задачу однаково пройдено');
  t = await start().open('#/trainer/a8/2/check'); await t.press('Почати');
  same(t.S.trainerRec('a8.2').x.map(function (r) { return r[0]; }), ['2.1', '2.2', '2.3'], 'у пункті лише три задачі — три');
});

/* ---------- Повторення ---------- */

scenario('Повторення: упереміш по книжках, замість задачі — схожа', async function () {
  var t = start();
  t.S.trainerMark('a8.1', '1.1', 'no'); t.S.trainerMark('a8.1', '1.3', 'no'); t.S.trainerMark('a8.1', '1.4', 'ok'); t.S.trainerMark('g8.1', '1.1', 'no');
  await t.day(1);
  await t.open('#/trainer/due');
  ok(/Алгебра 8/.test(t.text('.tr-from')) && /1\.2/.test(t.text('.tr-task__h')) && /ще 2/.test(t.text('.tr-from')), 'замість 1.1 — домашня 1.2, лишилось ще дві: ' + t.text('.tr-from'));
  same([t.how(), t.all('.tr-mark').length], ['', 3], 'учорашнє «не вийшло» — не сьогоднішня відповідь');
  await t.answer(0, '4');
  same([t.how(), t.marks('a8.1')['1.1'], t.marks('a8.1')['1.2']], ['Сам', ['ok', 357, 1, 364], ['ok', 357, 0, 0]], 'вийшло самому — ще раз за тиждень, і повторюється одна');
  ok(/1\.2/.test(t.text('.tr-task__h')), 'відповідь видно, доки не скажуть «Далі»');
  await t.press('Далі');
  ok(/Геометрія 8/.test(t.text('.tr-from')) && /1\.2/.test(t.text('.tr-task__h')), 'далі — інша книжка');
  await t.press('Далі');
  ok(/Алгебра 8/.test(t.text('.tr-from')) && /1\.3/.test(t.text('.tr-task__h')), 'пропустили — вона піде в кінець; схожу на 1.3 вже розвʼязано — отже, сама 1.3');
  await t.press('Не вийшло');
  same([t.how(), t.marks('a8.1')['1.3']], ['Не вийшло', ['no', 357, 0, 358]], 'знов не вийшло — знов завтра');
  await t.press('Далі');
  ok(/Геометрія 8/.test(t.text('.tr-from')) && !/ще/.test(t.text('.tr-from')) && !t.see('Далі'), 'пропущена повернулась; вона остання, і йти нікуди, доки не скажуть, як вийшло');
  await t.press('Сам'); await t.press('Далі');
  ok(/На сьогодні все/.test(t.text()) && /завтра/.test(t.text()), 'усе — і коли наступне: ' + t.text('[data-tr-main]'));
  await t.open('#/desk');
  ok(!/Повторити/.test(t.text('[data-tr-shelf]')), 'на полиці — теж нічого');
});

scenario('Повторення: задачі, якої в книжці вже немає, не застрягають; порожня черга файлів не просить', async function () {
  var t = start();
  t.S.trainerMark('a8.1', '1.99', 'no'); t.S.trainerMark('a7.1', '1.1', 'no'); t.S.trainerMark('g8.1', '1.1', 'no');
  await t.day(1);
  await t.open('#/trainer/due');
  ok(/Геометрія 8/.test(t.text('.tr-from')) && !/ще/.test(t.text('.tr-from')), 'номер у книжці виправили — одразу наступна: ' + t.text('.tr-from'));
  t = start();
  t.S.trainerMark('a8.1', '1.1', 'ok');
  await t.open('#/trainer/due');
  ok(/На сьогодні все/.test(t.text()), 'повторювати нема чого');
  same(t.asked, ['trainer/index.json'], 'і файлу останнього пункту для цього не треба');
});

/* ---------- Дошка, книжка, показ ---------- */

scenario('На дошку: справа на книжку, слайд на задачу', async function () {
  var t = await start().open('#/trainer/a8/1/1.1');
  await t.press('На дошку');
  var d = t.S.deskItems(), b = t.S.getBoard(d[0].id);
  same([d.length, d[0].title, t.win.location.hash, b.slides.length], [1, 'Мерзляк. Алгебра 8', '#/board/' + d[0].id, 1], 'справа одна, відкрилась її дошка, порожнього слайда попереду немає');
  ok(/Розвʼяжіть рівняння:\n1\) x\s−\s1\s=\s2\n2\) \|x\s−\s1\|\s=\s5/.test(b.slides[0].items[0].v) && !/Відповідь|\$/.test(b.slides[0].items[0].v), 'умова з пунктами, без відповіді: ' + JSON.stringify(b.slides[0].items[0].v));
  await t.open('#/trainer/a8/1/1.7'); await t.press('На дошку');
  same([t.S.deskItems().length, b.slides.map(function (s) { return s.title; })], [1, ['1.1', '1.7']], 'друга задача — другий слайд тієї самої справи');
  await t.open('#/trainer/a8/1/1.8'); await t.press('На дошку');
  same(b.slides.pop().items[0].v.replace(/\u00A0/g, '·пробіл·').split('\n').slice(1), ['1) 5a²·пробіл·−·пробіл·2a·пробіл·+·пробіл·1', '2) 3²⁰⁰·пробіл·−·пробіл·2ⁿ⁺¹·пробіл···пробіл·x₁² і a^((1)/(2)) при α·пробіл·=·пробіл·60°'],
    'показник — увесь угорі, а не лише перша цифра; формула при переносі рядка не рветься');
  b.slides[0].items.push({ id: 'it_ink', t: 'p', d: [1, 1, 2, 2] });
  await t.open('#/trainer/a8/1/1.1'); await t.press('На дошку');
  same([b.slides.length, b.slides[0].items.length, t.S.boardStarts()[d[0].id]], [2, 2, b.slides[0].id], 'вдруге — той самий слайд, написане на місці');
  t.S.removeDeskItem(d[0].id);
  await t.open('#/trainer/a8/1/1.1'); await t.press('На дошку');
  same([t.S.deskItems().length, t.S.deskItems()[0].id === d[0].id], [1, false], 'справу видалили — буде нова, а не дошка-привид');
});

scenario('Рисунок умови — на картці й на дошці, рисунок відповіді — лише з відповіддю', async function () {
  var P = JSON.parse(JSON.stringify(POINT)), svg = function (k) { return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><text>' + k + '</text></svg>'; };
  P.ts[2].fig = svg('умова'); P.ts[2].i[0].fig = svg('графік');
  P.ts[2].q = 'Дано $f(x)=\\begin{cases}x-3,\\ \\text{якщо}\\ x\\ge 0 \\\\ 8,\\ \\text{якщо}\\ x<0\\end{cases}$ Знайдіть:';
  var t = start({ bank: { 'a8/1': P } }), size = [], put = [];
  t.win.Image = function () { var im = this; Object.defineProperty(im, 'src', { set: function (v) { im.url = v; setTimeout(function () { if (t.bad) im.onerror(); else im.onload(); }); } }); };
  var real = t.win.document.createElement;
  t.win.document.createElement = function (n) { return n !== 'canvas' ? real.call(this, n) : { getContext: function () { return { fillRect: function () {}, drawImage: function (im) { size.push(this.w, /%3Csvg/.test(im.url)); } }; }, toBlob: function (cb) { cb({ png: 1 }); } }; };
  t.win.ImgStore.ingest = function (b) { put.push(b); return Promise.resolve({ key: 'k9', w: 400, h: 200 }); };
  await t.open('#/trainer/a8/1/1.3');
  same(t.all('.tr-fig').map(function (f) { return f.textContent; }), ['умова'], 'поки відповіді не видно, її рисунка теж немає');
  await t.press('Усе розвʼязання');
  same(t.all('.tr-fig').map(function (f) { return f.textContent; }), ['умова', 'графік'], 'відповідь — і її рисунок');
  await t.press('На дошку'); await settle(); await settle();
  var b = t.S.getBoard(t.S.deskItems()[0].id), im = b.slides[0].items[1];
  same(b.slides[0].items[0].v.replace(/\u00A0/g, ' ').split('\n').slice(0, 4), ['1.3. Дано f(x) =', 'x − 3, якщо x ≥ 0', '8, якщо x < 0', 'Знайдіть:'], 'функція зі шматків — рядками, без зайвих знаків');
  same([b.slides[0].items.length, im.t, im.k, im.r, im.a[2] - im.a[0], im.a[1]], [2, 'i', 'k9', 2, 200, 110 + 28 * b.slides[0].items[0].v.split('\n').length], 'на дошці — умова, а під нею рисунок, у своєму розмірі');
  t.bad = 1;
  t.S.removeDeskItem(t.S.deskItems()[0].id);
  await t.open('#/trainer/a8/1/1.3'); await t.press('На дошку'); await settle(); await settle();
  same([t.S.getBoard(t.S.deskItems()[0].id).slides[0].items.length, /^#\/board\//.test(t.win.location.hash)], [1, true], 'рисунок не склався — умова все одно на дошці');
});

scenario('На дошку: умова набрана — жирний заголовок, формули й рисунок; решта слайда вільна', async function () {
  var P = JSON.parse(JSON.stringify(POINT)), made = [];
  P.ts[2].fig = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"></svg>';
  P.ts[4] = { n: '1.5', l: 2, q: 'Дано $f=\\begin{cases}1\\\\2\\end{cases}$', i: [{ q: '$f(1)$', a: '1' }] };
  P.ts[3].q = 'Дано довгу умову, у якій багато слів, тож заголовком вона бути не може: $x=1$. Знайдіть усе інше.';
  var t = start({ bank: { 'a8/1': P } });
  t.tex = 1;
  t.win.Beamer = { renderCond: function (c) { made.push(c); return t.broken ? Promise.reject(new Error('ні')) : Promise.resolve({ blob: { cond: 1 }, w: 680, h: 170 }); } };
  t.win.ImgStore.ingest = function (b) { return Promise.resolve(b.cond ? { key: 'умова', w: 1360, h: 340 } : { key: 'рисунок', w: 400, h: 200 }); };
  t.win.Image = function () { var im = this; Object.defineProperty(im, 'src', { set: function () { setTimeout(function () { im.onload(); }); } }); };
  var real = t.win.document.createElement;
  t.win.document.createElement = function (n) { return n !== 'canvas' ? real.call(this, n) : { getContext: function () { return { fillRect: function () {}, drawImage: function () {} }; }, toBlob: function (cb) { cb({ png: 1 }); } }; };
  t.win.innerWidth = 1300; t.win.innerHeight = 900;
  function sheet(n) { return t.S.getBoard(t.S.deskItems()[0].id).slides.filter(function (s) { return s.title === n; })[0]; }
  function slide(n) { return sheet(n).items; }
  function view(n) { return sheet(n).view; }
  await t.open('#/trainer/a8/1/1.1'); await t.press('На дошку'); await t.rest();
  same(made[0], { title: '1.1. Розвʼяжіть рівняння:', blocks: [{ kind: 'text', tex: '1) $x-1=2$' }, { kind: 'text', tex: '2) $|x-1|=5$' }] }, 'завдання — заголовком, пункти — рядками');
  same(slide('1.1').map(function (it) { return [it.t, it.k, it.r, it.a]; }), [['i', 'умова', 4, [80, 80, 560, 200]]], 'на слайді — набрана умова, у розмір письма');
  var v = view('1.1');
  same([(80 - v.x) * v.s, Math.round((80 - v.y) * v.s), v.s], [280, 40, 1.25], 'слайд відкривається з умовою вгорі ліворуч, правіше від знарядь, — нижче вільно');
  await t.open('#/trainer/a8/1/1.3'); await t.press('На дошку'); await t.rest();
  same(slide('1.3').map(function (it) { return [it.k, it.a]; }), [['умова', [80, 80, 560, 200]], ['рисунок', [80, 220, 280, 320]]], 'рисунок — одразу під нею');
  function went() { return t.went.filter(function (g) { return /^#\/board/.test(g[0]); }).length; }
  await t.open('#/trainer/a8/1/1.2'); var before = went(); t.press('На дошку'); await t.press('На дошку'); await t.rest();
  same([slide('1.2').length, made.filter(function (c) { return /^1\.2/.test(c.title); }).length], [1, 1], 'натиснули двічі, поки набирається, — умова одна');
  same(went() - before, 1, 'і дошка відкривається раз — коли умова вже на ній');
  made = made.filter(function (c) { return !/^1\.2/.test(c.title); });
  t.win.innerWidth = 830;
  await t.open('#/trainer/a8/1/1.4'); await t.press('На дошку'); await t.rest();
  same(view('1.4').s, 1, 'вміщається й у вужче вікно');
  same([made[2].title, made[2].blocks.length], ['1.4', 1], 'довга умова — не заголовок: жирним лише номер');
  await t.open('#/trainer/a8/1/1.5'); await t.press('На дошку'); await t.rest();
  same(made[3], { title: '1.5', blocks: [{ kind: 'text', tex: P.ts[4].q }, { kind: 'text', tex: '$f(1)$' }] }, 'функція зі шматків — теж не заголовок; один пункт — без номера');
  t.win.innerWidth = 1300; t.win.innerHeight = 500;
  await t.open('#/trainer/a8/1/1.6'); await t.press('На дошку'); await t.rest();
  same(view('1.6').s, 1, 'і в нижче вікно теж');
  t.broken = 1;
  await t.open('#/trainer/a8/1/1.9'); await t.press('На дошку'); await t.rest();
  same([slide('1.9')[0].t, /^1\.9\./.test(slide('1.9')[0].v)], ['x', true], 'не набралось — умова звичайним написом, як раніше');
  same(view('1.9'), undefined, 'тоді й вигляд — як завжди, на весь зміст');
});

scenario('Книжка на потрібній сторінці', async function () {
  var t = start();
  t.S.addDeskItem({ title: 'Книжки', files: [{ key: 'k1', name: 'алгебра поглиблене 2016а г мерзляк (1).PDF' }, { key: 'k2', name: 'Геометрія 8 клас Мерзляк профільний.pdf' }, { key: 'k3', name: 'Алгебра 8 Істер.pdf' }] });
  t.w.here.k1 = t.w.here.k2 = t.w.here.k3 = {};
  await t.open('#/trainer/a8/1/1.1');
  await t.press('Книжка, с. 5');
  same(t.opened[0].location.href, 'pdfview.html#k=k1&n=' + encodeURIComponent('алгебра поглиблене 2016а г мерзляк (1).PDF') + '&p=7', 'за назвою файлу, хай як записаною; сторінка PDF — друкована + 2');
  await t.open('#/trainer/g8/1/1.1'); await t.press('Книжка, с. 6');
  ok(/#k=k2&/.test(t.opened[1].location.href), 'немає точної назви — за словами: ' + t.opened[1].location.href);
  await t.open('#/trainer/a7/1'); await t.press('Книжка, с. 3–8');
  same([t.opened.length, t.all('[data-act="tr-pick"]').length], [2, 3], 'не знайшли — питаємо, котрий файл');
  await t.press('Алгебра 8 Істер.pdf');
  same([t.S.trainerBook('a7'), /#k=k3&.*&p=3$/.test(t.opened[2].location.href)], ['k3', true], 'вказали — відкрилась');
  await t.press('Книжка, с. 3–8');
  same([t.opened.length, t.all('[data-act="tr-pick"]').length], [4, 0], 'далі вже не питаємо');
  delete t.w.here.k3;
  await t.press('Книжка, с. 3–8');
  ok(t.opened[4].closed && t.w.toasts.length + (t.w.win ? 1 : 0) > 0, 'файлу немає на цьому компʼютері — вкладку закрито, сказано чому');
});

scenario('Показ: сцена поруч, рядки задачі, «не вмію» — побажання', async function () {
  var t = await start({ scenes: true }).open('#/trainer/a8/1');
  same(t.all('iframe').length, 1, 'гачок — одразу зі сценою');
  same([t.all('iframe')[0].getAttribute('sandbox'), t.text('.tr-scene__t')], ['allow-scripts', 'Терези'], 'у замкненому вікні');
  await t.open('#/trainer/a8/1/1.1');
  same([t.all('iframe').length, t.all('.tr-line').map(function (b) { return b.textContent.trim(); })], [0, ['2) Модуль']], 'у задачі — запропоновано її рядок');
  await t.press('2) Модуль');
  var win = {}, sent = []; win.postMessage = function (m) { sent.push(m); };
  t.all('iframe')[0].contentWindow = win;
  t.message({}, { type: 'ready' });
  same(sent.length, 0, 'чужим вікнам не відповідаємо');
  t.message(win, { type: 'ready' });
  same([sent[0].type, sent[0].code, sent[0].state, sent[0].page], ['load', 'S.модуль() // @modul c=1, r=5', null, true], 'своєму — код сцени');
  t.message(win, { type: 'state', state: { step: 2 } });
  t.type(0, '3');
  t.win.App.render(); await t.rest();
  t.all('iframe')[0].contentWindow = win; t.message(win, { type: 'ready' });
  same(sent[1].state, { step: 2 }, 'сторінку перемальовано — сцена там, де була');
  D.type(t.all('.tr-show__f')[0], 'гіперкуб'); await t.key('Enter');
  ok(/Не розібрав «гіперкуб»/.test(t.text('.tr-show')) && t.all('iframe').length === 0, 'не вміємо — кажемо чому');
  await t.press('Запамʼятати побажання');
  same([t.S.trainerRec('a8.1').w.map(function (x) { return x.t; }), /гіперкуб/.test(t.text('.tr-wishes')), t.see('Запамʼятати побажання')], [['гіперкуб'], true, null], 'записано');
  same(t.field(0).value, '3', 'відповідь у полі нікуди не поділась');
  await t.press('Прибрати побажання «гіперкуб»');
  same(t.S.trainerRec('a8.1'), null, 'і прибрано');
  ok(!(await t.key('ArrowRight')) || t.win.location.hash === '#/trainer/a8/1/1.2', 'клавіші задачі живі');
});

scenario('Показ: чого не вміємо — з дробом як слід; приклад — формула чи готовий рядок', async function () {
  function bars(sel) { return t.all('.mf-frac').filter(function (f) { return f.closest(sel); }).length; }
  async function shows(slot) {
    await t.press(t.all('[data-act="tr-scene"]').filter(function (b) { return b.getAttribute('data-arg') === slot; })[0]);
    var win = {}, sent = []; win.postMessage = function (m) { sent.push(m.code); };
    t.all('iframe')[0].contentWindow = win; t.message(win, { type: 'ready' });
    return sent[0];
  }
  var t = await start({ scenes: true }).open('#/trainer/a8/1/examples');
  same(t.all('[data-act="tr-scene"]').map(function (b) { return b.getAttribute('data-arg'); }), ['ex2', 'ex3'], '«Показати» — лише там, де є що');
  same([await shows('ex2'), await shows('ex3')], ['S.графік() // 3x = 6', 'S.модуль() // @modul c=0, r=2'], 'формула — формулою, рядок — рядком');
  D.type(t.all('.tr-show__f')[0], '1/2 гіперкуба'); await t.key('Enter');
  same([bars('.tr-said'), /1\/2/.test(t.text('.tr-said'))], [1, false], 'дріб у відповіді — з рискою');
  await t.press('Запамʼятати побажання');
  same([bars('.tr-wishes'), t.S.trainerRec('a8.1').w[0].n], [1, undefined], 'і в побажанні; приклад — не задача, тож без номера');
  await t.open('#/trainer/a8/1/1.3');
  D.type(t.all('.tr-show__f')[0], 'тор'); await t.key('Enter');
  await t.press('Запамʼятати побажання');
  same(t.S.trainerRec('a8.1').w[1].n, '1.3', 'а в задачі — з її номером');
  await t.open('#/trainer/a8/1'); await t.press('Далі');
  same(await shows('th0'), 'S.терези() // @terezy', 'картка теорії — готова сцена за назвою');
});

/* Рушій дошки — підставний: пише, що його просили накреслити. */
function drawer(t) {
  var log = [], live = 0;
  function Fake() { live++; }
  Fake.prototype = {
    setTool: function () {}, fit: function () {}, clearSelection: function () {}, destroy: function () { live--; },
    setSlide: function (s) { this.slide = s; log.push('слайд ' + s.items.length); },
    addGraph: function (L) { var it = { fns: L.map(function (ex, i) { return { ex: ex, c: 'к' + i }; }) }; this.slide.items.push(it); log.push('графік ' + L.join(' | ')); return it; },
    setGraph: function (it, p) { it.fns = p.fns; log.push('тепер ' + p.fns.map(function (f) { return f.ex + ' ' + f.c; }).join(' | ')); }
  };
  Fake.graphFns = function (it) { return it.fns; };
  t.win.Board = Fake;
  t.win.App.need = function (g) { log.push('рушій ' + g); return t.noEngine ? Promise.reject(new Error('немає')) : Promise.resolve(); };
  t.ask = async function (line) { D.type(t.all('.tr-show__f')[0], line); await t.key('Enter'); return log.splice(0); };
  t.log = log; t.live = function () { return live; };
  return t;
}

scenario('Показ: формула — кресленням дошки, з повзунками', async function () {
  var t = drawer(start());
  await t.open('#/trainer/a8/1/1.3');
  same(await t.ask('y = x^2 - 4x + 3'), ['рушій board', 'слайд 0', 'графік x² − 4x + 3'], 'приклад із самого поля накреслено');
  same([t.text('.tr-scene__t'), t.all('iframe').length, t.all('canvas').length, t.live()], ['y = x2 - 4x + 3', 0, 1, 1], 'у тій самій картці, без вікна сцени');
  same(await t.ask('|x - 1| = 5'), ['рушій board', 'слайд 0', 'графік |x − 1| | 5 | |x − 1| = 5', 'тепер |x − 1| к0 | 5 к1'], 'рівняння: вікно — під корені, а на площині — лише дві сторони');
  same(t.live(), 1, 'попереднє креслення прибрано');
  same((await t.ask('y = ax^2 + b')).slice(2), ['графік x² + 1'], 'повзунки починають з 1');
  var a = t.all('[data-tr-par]')[0];
  D.type(a, '-0.5');
  same([t.log.splice(0).pop(), t.text('[data-tr-par-t="a"]')], ['тепер −0,5x² + 1 к0', 'a = −0,5'], 'повели повзунок — та сама крива, нове число');
  t.win.App.render(); await t.rest();
  same([t.log.splice(0), t.all('[data-tr-par]')[0].getAttribute('value'), t.live()], [['рушій board', 'слайд 1'], '-0.5', 1], 'сторінку перемальовано — креслення й повзунки ті самі');
  await t.ask('щось дивне');
  same([t.all('.tr-scene').length, t.live()], [0, 0], 'не вміємо — картки немає, рушій зупинено');
  await t.ask('y = x');
  await t.open('#/trainer/a8/1/1.4');
  same([t.all('.tr-scene').length, t.live()], [0, 0], 'інша задача — креслення прибрано');
  t.noEngine = true;
  await t.ask('y = x');
  ok(/не завантажився/.test(t.text('.tr-scene')), 'немає звʼязку — сказано');
});

/* ---------- Неписаний пункт, чужі адреси ---------- */

scenario('Неписаний пункт і пункт без умов', async function () {
  var t = await start().open('#/trainer/a8/2');
  ok(/Тема 2\. /.test(t.text()) && !/пункт/i.test(t.text()), 'заголовок — «Тема 2. …»');
  same(t.all('.tab').map(function (a) { return a.textContent.trim(); }), ['Задачі', 'Перевір себе'], 'теорії й прикладів немає — і вкладок немає');
  await t.press('2.1, рівень 1, не бралась');
  await t.answer(0, '5');
  same(t.how(), 'Сам', 'відповідь відома — звіряємо');
  await t.press('Напиши пояснення до цього');
  same([t.S.trainerRec('a8.2').want, t.see('Напиши пояснення до цього').getAttribute('aria-pressed')], [1, 'true'], 'побажання — на весь пункт');
  await t.open('#/trainer/a8/2/2.2');
  same([t.all('.tr-ans__f').length, t.see('Показати розвʼязання'), t.see('Відповідь'), t.all('.tr-mark').length], [0, null, null, 3], 'відповіді немає — лише умова й позначки');
  await t.open('#/trainer/a8/2/2.3');
  ok(/дивіться в книжці/.test(t.text('.tr-task')), 'умова з малюнком — у книжці');
  await t.open('#/trainer/a8/3');
  ok(t.see('Книжка, с. 20–24') && !t.all('.tab').length, 'умов немає — є сторінки книжки');
  await t.press('Прочитано');
  same([t.S.trainerRec('a8.3').th, t.win.location.hash], [356, '#/trainer/a8'], 'прочитано — назад до книжки');
});

scenario('Адреси, яких немає', async function () {
  var t = start();
  for (var h of ['#/trainer/zz', '#/trainer/a8/77', '#/trainer/a8/1/9.9']) {
    await t.open(h);
    ok(/Такої сторінки немає/.test(t.text()), h);
  }
  t.offline = true;
  await t.open('#/trainer/g8/1');
  ok(/Банк задач закритий/.test(t.text()), 'немає файлу пункту — сказано');
  t.offline = false;
  await t.press('Спробувати ще');
  ok(t.all('.tr-cell').length === 2, 'зʼявився — відкрилось');
  await t.open('#/trainer');
  same(t.all('.tr-book').length, 3, '#/trainer — полиця');
});

/* ---------- Справжній app.js: адреса, довантаження коду, натискання ---------- */

/* Кабінет відкрили за адресою hash. files — скрипти, які він попросив і яких ще не дістав; come() — вони приїхали,
   come(false) — немає звʼязку. */
function shell(hash) {
  var w = cab.world(), win = w.screen, doc = win.document, on = {}, byId = doc.getElementById, screen = doc.querySelector('.app');
  var t = { w: w, main: w.live('#main'), side: w.live('#sidebar'), files: [], asked: [], bank: BANK };
  bank(t, win);
  doc.getElementById = function (id) { return { main: t.main, sidebar: t.side }[id] || byId(id); };
  doc.querySelector = function (sel) { return sel === '.app' ? screen : t.main.querySelector(sel); };
  doc.querySelectorAll = function (sel) { return t.main.querySelectorAll(sel); };
  doc.addEventListener = function (type, fn) { (on[type] = on[type] || []).push(fn); };
  doc.head = { appendChild: function (el) { t.files.push(el); } };
  doc.documentElement.style = { setProperty: function () {} };
  win.scrollTo = function () {};
  t.name = function (el) { return el.src.replace(/\?v=\d+$/, ''); };
  t.come = async function (ok) {
    t.files.splice(0).forEach(function (el) {
      if (ok === false) { el.onerror(); return; }
      vm.runInContext(cab.src(t.name(el)), win, { filename: t.name(el) });
      el.onload();
    });
    for (var i = 0; i < 6; i++) await settle();
  };
  t.open = async function (hash) { win.location.hash = hash; win.App.render(); await settle(); };
  t.text = function () { return t.main.textContent.replace(/\s+/g, ' ').trim(); };
  t.click = async function (label) {
    var el = t.main.querySelectorAll('button').filter(function (b) { return b.textContent.trim() === label; })[0];
    if (!el) throw new Error('немає кнопки «' + label + '»: ' + t.text());
    var e = { target: el, detail: 1, preventDefault: function () {}, stopImmediatePropagation: function () {} };
    on.click.forEach(function (fn) { fn(e); });
    for (var i = 0; i < 4; i++) await settle();
  };
  t.section = function () { return t.side.querySelectorAll('.nav-item').filter(function (b) { return b.classList.contains('is-active'); }).map(function (b) { return b.getAttribute('aria-label'); }).join(); };
  win.location.hash = hash;
  vm.runInContext(cab.src('assets/js/app.js'), win, { filename: 'app.js' });
  return t;
}

scenario('Кабінет: код тренажера приїжджає, коли відкрили «Моє» чи сам тренажер', async function () {
  var t = shell('#/students');
  await settle();
  same(t.files.length, 0, 'на інших сторінках — ні');
  await t.open('#/desk');
  same(t.files.map(t.name), ['share/engine/plot.js', 'share/engine/relation.js', 'assets/js/spans.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js', 'assets/js/views-trainer.js'], 'на «Моє» — графіки, правила, сторінки');
  ok(/Тут порожньо/.test(t.text()) && t.main.querySelectorAll('[data-tr-shelf]').length === 1, 'власні справи видно одразу, для полиці стоїть місце');
  await t.come();
  ok(/Мерзляк, поглиблений рівень/.test(t.text()) && t.main.querySelectorAll('.tr-book').length === 3, 'код приїхав — книжки на полиці');
  t.w.screen.App.need('board').catch(function () {});
  same(t.files.map(t.name).filter(function (f) { return /plot/.test(f); }), [], 'дошка довантажує своє, а спільний файл удруге — ні');
});

scenario('Кабінет: сторінку тренажера відкрито одразу за адресою', async function () {
  var t = shell('#/trainer/a8/1/1.3');
  await settle();
  same(t.section(), 'Моє', 'у бічній панелі світиться «Моє»');
  ok(!/не знайдено|Помилка/.test(t.text()), 'поки код їде — спокійно');
  await t.come();
  ok(/1\.3/.test(t.main.querySelector('.tr-task__h').textContent), 'далі — сама задача');
  await t.click('Сам');
  same(((t.w.S.trainerRec('a8.1') || {}).t || {})['1.3'], ['ok', 346, 0, 0], 'натискання доходить до тренажера');
});

scenario('Кабінет: коду тренажера немає, і звʼязку теж', async function () {
  var t = shell('#/trainer/due');
  await settle();
  await t.come(false);
  ok(/Тренажер не відкрився/.test(t.text()), 'сказано, що сталось');
  var asked = t.files.length;
  await t.click('Спробувати ще');
  ok(t.files.length > asked, 'спроба ще — просить наново');
  await t.come();
  ok(/На сьогодні все/.test(t.text()), 'і вийшло');
  await t.open('#/students');
  ok(!/Тренажер/.test(t.text()), 'деінде — нічого зайвого');
});

scenario('Кожен значок справді намальований', async function () {
  var win = {};
  vm.runInNewContext(cab.src('assets/js/icons.js'), { window: win });
  same(Object.keys(used).filter(function (n) { return win.ICON_NAMES.indexOf(n) < 0; }), [], 'незнайома назва стала б «i» в кружечку (показано значків: ' + Object.keys(used).length + ')');
});

cab.run();
