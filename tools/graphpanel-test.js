/* Панель «Графік»: формула рядком ↔ крива на дошці, як функція зветься, кнопки під формулами.

   Запуск:  node tools/graphpanel-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js: перевірки друкують і тиснуть
   кнопки, як людина, і дивляться, що намалювалось. Самі формули — tools/plot-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/* Полотно, що памʼятає, що на ньому малювали. */
function recorder(log) {
  return new Proxy({}, {
    get: function (t, k) {
      if (k in t) return t[k];
      return function () {
        log.push([k].concat([].slice.call(arguments)));
        return k === 'measureText' ? { width: String(arguments[0]).length * 8 } : undefined;
      };
    }
  });
}

/* Дошка з відкритою панеллю: ex(i) і name(i) — формула й назва в рядку i, said() — підписи на графіку. */
function desk() {
  var d = T.desk();
  d.w.V.boardActions['board-graph']();
  function cell(sel) { return function (i) { return d.graph.querySelectorAll('[data-row]')[i].querySelector(sel); }; }
  d.ex = cell('[data-gex]'); d.name = cell('[data-gname]');
  d.write = function (i, text) { D.type(d.ex(i), text); D.key(d.ex(i), 'Enter'); };
  d.rows = function () { return d.graph.querySelectorAll('[data-row]').map(function (r, i) { return d.name(i).value + ' = ' + d.ex(i).value; }).join(' | '); };
  d.it = function () { return d.b.items().filter(function (x) { return x.t === 'f'; }).pop(); };
  d.picture = function () {
    var log = [];
    if (d.it()) d.w.screen.Board.drawItem(recorder(log), d.it(), 1);
    return log.filter(function (c) { return /^(fill|stroke|arc|(line|move|curve)To|rect)/i.test(c[0]); });          // лише те, що видно
  };
  d.said = function () { return d.picture().filter(function (c) { return c[0] === 'fillText' && !/^[−\d,]+$/.test(c[1]); }).map(function (c) { return c[1]; }).sort().join(' | '); };
  d.press = function (label) { D.click(D.button(d.graph, label)); };
  return d;
}

/* 22.12 (скрин): «в мене функція це буква "а", а не "у"». */
scenario('Функцію звуть «a»: так і пишуть — «a = x² − x − 1»', function () {
  var d = desk();
  same(d.rows(), 'y = ', 'спершу — y');
  D.type(d.ex(0), 'a = x^2 - x - 1');
  same(d.rows(), 'a = x^2 - x - 1', 'літера сама стала ліворуч, у полі лишилась формула');
  same(d.w.focused() === d.ex(0) && d.ex(0).selectionEnd, 11, 'і курсор — де був, пишемо далі');
  D.key(d.ex(0), 'Enter');
  same(d.said(), 'a | a = x² − x − 1 | x', 'на графіку — a: і в підписі, і біля осі');
  same(d.rows(), 'a = x^2 - x - 1 | a = ', 'наступна функція — теж a');
  same(d.w.focused() === d.ex(1), true, 'і курсор уже там');
  d.write(1, 'а=2х');
  same(d.rows(), 'a = x^2 - x - 1 | a = 2х | a = ', 'українська «а» — та сама літера');
  D.type(d.ex(0), 'y = x^2'); D.key(d.ex(0), 'Enter');
  same(d.name(0).value, 'y', '«y = …» — знову y');
});

scenario('Назву можна змінити й біля готової формули', async function () {
  var d = desk();
  d.write(0, 'x^2');
  D.type(d.name(0), 'f(x)');
  ok(d.said().indexOf('f(x) = x²') >= 0, 'підпис на графіку: ' + d.said());
  same(d.rows(), 'f(x) = x^2 | g(x) = ', 'наступна буде g(x)');
  D.key(d.name(0), 'Enter');
  ok(d.w.focused() === d.ex(0), 'Enter — до формули');
  d.write(1, '2x');
  same(d.rows(), 'f(x) = x^2 | g(x) = 2x | h(x) = ', 'а далі h(x)');
  D.type(d.name(1), '2'); d.name(1).fire('focusout');
  same(d.name(1).value, 'g(x)', 'не назва — лишається попередня');
  await d.w.wait(5000);
  D.type(d.name(0), ''); d.name(0).fire('focusout');
  same([d.name(0).value, d.said().indexOf('y = x²') >= 0].join(), 'y,true', 'стерли — знову y');
  d.b.undo();
  same(d.name(0).value, 'f(x)', 'крок назад — і назва назад');
  d.b.clearSelection(); D.click(D.button(d.graph, 'Новий графік'));
  same(d.rows(), 'y = ', 'новий графік — з y');
  d.b.setSelection([d.it()]);
  same(d.rows(), 'f(x) = x^2 | g(x) = 2x | h(x) = ', 'виділили попередній — його назви');
});

scenario('Інший слайд чи свіжа версія дошки — панель править те, що перед очима', async function () {
  var d = desk();
  d.write(0, 'x^2');
  var first = d.b.slide;
  d.w.V.boardActions['board-slide-add']();
  same(d.rows(), 'y = ', 'новий слайд — порожня панель');
  d.write(0, '2x');
  same([first.items.length, first.items[0].ex, d.b.items().length, d.it().ex].join(), '1,x^2,1,2x', 'графік ліг на новий слайд, а той лишився, як був');
  await d.w.wait(60000);
  d.w.S.db().boards = JSON.parse(JSON.stringify(d.w.S.db().boards));
  ok(d.w.V.boardReload(), 'дошку перечитали: обʼєкти на ній — інші');
  D.type(d.ex(0), '3x');
  same([d.it().ex, d.rows()].join(' / '), '3x / y = 3x | y = ', 'пишемо далі — змінюється той графік, що на дошці');
});

scenario('Самі осі: літеру обирають і без формули', function () {
  var d = desk();
  D.type(d.ex(0), 'a=');
  d.press('Лише осі');
  same(d.said(), 'a | x', 'осі x та a');
  D.type(d.name(0), 'S');
  same(d.said(), 'S | x', 'змінили літеру');
  d.write(0, '2x+1');
  same(d.said(), 'S | S = 2x+1 | x', 'і формула — з нею');
});

/* 22.12 (скрини): «функція перетини нічого не змінює». */
scenario('Кожна кнопка під формулами щось робить, а вдруге — повертає, як було', function () {
  [['x^2 - x - 1'], ['x^2', 'x+2']].forEach(function (exs) {
    var d = desk(), dead = [], stuck = [];
    exs.forEach(function (ex, i) { d.write(i, ex); });
    function look() { return JSON.stringify(d.picture()) + d.graph.querySelectorAll('.graph-asy').map(function (e) { return e.textContent; }).join(); }
    var was = look(), names = d.graph.querySelectorAll('[data-gchip]').map(function (c) { return c.textContent; });
    names.forEach(function (n) {
      d.press(n); if (look() === was) dead.push(n);
      d.press(n); if (look() !== was) stuck.push(n);
    });
    same([dead.join(), stuck.join()].join('|'), '|', exs.join(' і ') + ' — ' + names.join(', '));
  });
});

scenario('Перетини: з осями — завжди, графіків між собою — коли їх кілька', function () {
  var d = desk();
  function has(label) { return !!D.button(d.graph, label); }
  d.write(0, 'x^2 - x - 1');
  same([has('Перетини з осями'), has('Перетини графіків')].join(), 'true,false', 'графік один — лише з осями');
  d.press('Перетини з осями');
  ok(d.said().indexOf('(1,62; 0)') >= 0 && d.said().indexOf('(0; −1)') >= 0, 'натиснули — точки підписано: ' + d.said());
  D.type(d.ex(1), 'x+2');
  ok(has('Перетини графіків') && d.said().indexOf('(3; 5)') >= 0, 'дописують другий — кнопка вже є, і перетин видно: ' + d.said());
  D.type(d.ex(1), '');
  ok(!has('Перетини графіків'), 'другий стерли — кнопки немає');
});

/* 22.12: «хочу мати змогу і просто точку катати по графіку», «і бачити координати цієї точки». */
scenario('«Точка» — без дотичної й з координатами; «Дотична» — до тієї самої точки', function () {
  var d = desk();
  function on() { return d.graph.querySelectorAll('.graph-chip.is-on').map(function (c) { return c.textContent; }).filter(function (n) { return /Точка|Дотична/.test(n); }).join('+'); }
  d.write(0, 'x^2');
  d.press('Точка');
  same([d.said(), on()].join(' — '), '(1; 1) | x | y | y = x² — Точка', 'увімкнули — точка і її координати');
  d.press('Дотична');
  same([d.said(), on()].join(' — '), '(1; 1) | f ′(1) = 2 | x | y | y = x² — Точка+Дотична', 'дотична — в ній же');
  d.press('Дотична');
  same([d.said(), on()].join(' — '), '(1; 1) | x | y | y = x² — Точка', 'дотичну вимкнули — точка лишилась');
  d.press('Точка');
  same([d.said(), on()].join(' — '), 'x | y | y = x² — ', 'вимкнули й точку');
  d.press('Дотична');
  same(on(), 'Точка+Дотична', 'дотична без точки не буває');
  d.press('Точка');
  same(on(), '', 'прибрали точку — і дотичної немає');
  d.write(0, 'ln(x-2)');
  d.press('Точка');
  ok(/^\(2,\d+; −?\d/.test(d.said()), 'за x = 1 кривої немає — точка там, де вона є: ' + d.said());
});

scenario('Точку котять — учневі живим каналом; з прихованого слайда — ні', async function () {
  var w = T.world(), sent = [];
  w.screen.Live = { connected: function () { return true; }, available: function () { return true; },
    join: function (name) { return { send: function (ev, m) { if (ev === 'pt') sent.push([name, m.x].join()); return true; }, leave: function () {} }; } };
  w.open(w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00', { link: 'посилання' }));
  var b = w.V.boardEngine(), g = b.addGraph(['x^2']), s = b.slide;
  b.scale = 1; b.cam = { x: 0, y: 0 };
  b.setGraph(g, { a: [100, 100, 900, 740], xa: -5, xb: 5, ya: -3, yb: 5, pts: 1, one: 1, p1: 1, leg: 0 });
  function ev(x, y) { return { pointerId: 7, button: 0, clientX: x, clientY: y, preventDefault: function () {} }; }
  async function roll(x) { b._pointerDown(ev(580, 420)); b._pointerMove(ev(500 + 80 * x, 500 - 80 * x * x)); b._pointerUp(ev(500 + 80 * x, 500 - 80 * x * x)); await w.wait(500); }
  await roll(1.4);
  same(sent.join(' '), 'посилання,1.4', 'поїхала — і учень знає');
  b.setGraph(g, { p1: 1 }); s.hidden = 1; sent.length = 0;
  await roll(1.4);
  same(sent.join(' '), '', 'слайд прихований — учневі про нього ні слова');
});

T.run();
