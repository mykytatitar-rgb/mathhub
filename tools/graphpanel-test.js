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
  d.picture = function () { var log = []; if (d.it()) d.w.screen.Board.drawItem(recorder(log), d.it(), 1); return log; };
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

T.run();
