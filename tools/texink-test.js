/* Формули «як у ролику»: набір MathJax замість HTML, щойно він приїхав.   node tools/texink-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var cab = require('./cabinet'), same = cab.same, ok = cab.ok, scenario = cab.scenario;

/** Світ із підставним MathJax: знак завширшки 500, «\bad» — помилка. need — чим відповідає завантаження. */
function world(need) {
  var asked = [], w = { console: console, Promise: Promise };
  w.window = w;
  w.App = { need: function () { w.needs = (w.needs || 0) + 1; return need ? need() : Promise.resolve(); } };
  w.Beamer = { ready: function () { return Promise.resolve(); } };
  w.MathJax = { tex2svg: function (tex, o) {
    asked.push(tex);
    return { querySelector: function (s) {
      if (s === 'svg') return { getAttribute: function () { return '0 -700 ' + tex.length * 500 + ' 900'; }, innerHTML: /\\foo/.test(tex) ? '<text>\\foo</text>' : '<g></g>' };
      return /\\bad/.test(tex) ? {} : null;
    } };
  } };
  w.requestAnimationFrame = function (f) { setTimeout(f, 0); };
  w.performance = { now: function () { return Date.now(); } };
  vm.createContext(w);
  ['share/engine/frac.js', 'assets/js/mathfmt.js', 'assets/js/texink.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), w, { filename: f }); });
  w.asked = asked;
  return w;
}
/** Місце на сторінці: розбираємо власну розмітку модуля. */
function spot(html, hidden) {
  var el = { innerHTML: html, dataset: { tex: /data-tex="([^"]*)"/.exec(html)[1].replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&') }, cls: / ti--main/.test(html), shut: !!hidden, isConnected: true };
  el.classList = { contains: function (c) { return c === 'ti--main' && el.cls; }, add: function (c) { el.done = c === 'is-ink'; } };
  el.closest = function () { return el.shut ? {} : null; };
  return el;
}
function root(spots) { return { querySelectorAll: function () { return spots.filter(function (s) { return !s.done; }); } }; }
function wait() { return new Promise(function (r) { setTimeout(r, 30); }); }

scenario('Поки набору немає — звичайна формула; приїхав — креслена', function () {
  var w = world(), html = w.TexInk.html('a + b = c', true);
  ok(/class="ti ti--main"/.test(html) && /mf-v/.test(html) && !/<svg/.test(html), 'спершу — звичайний вигляд, нічого не чекаємо');
  var el = spot(html);
  w.TexInk.grow(root([el, spot(html)]));
  return wait().then(function () {
    ok(/<svg/.test(el.innerHTML) && el.done, 'потім — креслена');
    same(w.asked.join(), 'a + b = c', 'головна формула — цілою');
    ok(/<svg/.test(w.TexInk.html('a + b = c', true)), 'друга поява — одразу креслена');
    same(w.asked.length, 1, 'і вдруге її не набирають');
  });
});

scenario('У реченні довга формула ламається перед знаком дії, але не в дужках', function () {
  var w = world();
  same(w.TexInk.cut('x^3 + 3\\left(a + b\\right)x - \\frac{c + 1}{a} = 0').join('|'), 'x^3|{} + 3\\left(a + b\\right)x|{} - \\frac{c + 1}{a}|{} = 0', 'дужки й дроби цілі');
  same(w.TexInk.cut('\\begin{cases} x = 1 \\\\ y = 2 \\end{cases}').length, 1, 'система — ціла');
  same(w.TexInk.cut('y = 0; \\pm 3').join('|') + ' ' + w.TexInk.cut('f = \\pm g').join('|'), 'y|{} = 0; \\pm 3 f|{} = \\pm g', '«±» перед числом — знак числа, а не дія');
  same(w.TexInk.cut('y = -2').join('|'), 'y|{} = -2', 'мінус числа лишається при числі');
  same(w.TexInk.cut('x \\added{{}+ 3} \\taken{{}- 3}').join('|'), 'x|{} \\added{{}+ 3}|{} \\taken{{}- 3}', 'і перед кольоровим доданком');
  same(w.TexInk.cut('a \\iff b').join('|'), 'a|{} \\iff b', 'і перед стрілкою');
});

scenario('Згорнуте доведення набирається лише тоді, коли його розгорнули', function () {
  var w = world(), el = spot(w.TexInk.html('p = q'), true), r = root([el]);
  w.TexInk.grow(r);
  return wait().then(function () {
    same(w.asked.length, 0, 'згорнуте не чіпаємо');
    el.shut = false; w.TexInk.grow(r);
    return wait();
  }).then(function () { ok(/<svg/.test(el.innerHTML), 'розгорнули — набрано'); });
});

scenario('Немає звʼязку чи формула з помилкою — лишається звичайний вигляд', function () {
  var w = world(function () { return Promise.reject(new Error('немає')); }), el = spot(w.TexInk.html('p = q'));
  w.TexInk.grow(root([el]));
  var w2 = world(), bad = spot(w2.TexInk.html('\\bad x'));
  var odd = spot(w2.TexInk.html('\\foo x'));
  w2.TexInk.grow(root([bad, odd]));
  return wait().then(function () {
    ok(!/<svg/.test(el.innerHTML) && /mf-v/.test(el.innerHTML), 'без звʼязку читається');
    ok(!/<svg/.test(bad.innerHTML) && /mf-v/.test(bad.innerHTML), 'помилка набору не псує сторінки');
    ok(!/<svg/.test(odd.innerHTML), 'і невідома команда теж');
    w.TexInk.grow(root([el]));
    same(w.needs, 2, 'наступного разу пробуємо знову');
  });
});

scenario('Речення: слова — як були, формули — набором, крапка не відривається', function () {
  var w = world(), html = w.TexInk.text('Тоді $x = 1$, і все.');
  ok(/^Тоді <span class="ti__k">/.test(html) && /<\/span>,<\/span> і все\.$/.test(html), 'кома — разом із формулою   (' + html + ')');
  same(w.TexInk.text(''), '', 'порожнє — порожнє');
  ok(w.TexInk.html('a < b').indexOf('data-tex="a &lt; b"') > 0, 'запис екрановано');
});

scenario('Дроби в рядках системи — на повний зріст', function () {
  var w = world();
  same(w.TexInk.rows('\\begin{array}{l} p = \\frac{c}{a} \\\\ q \\end{array}'), '\\begin{array}{l}\\displaystyle  p = \\frac{c}{a} \\\\[0.4em]\\displaystyle  q \\end{array}', 'і рядки не злипаються');
  same(w.TexInk.rows('\\begin{cases} x, & a \\\\ y \\end{cases}'), '\\begin{cases}\\displaystyle  x, &\\displaystyle  a \\\\\\displaystyle  y \\end{cases}', 'без дробів — звичайна відстань');
  same(w.TexInk.rows('a^{\\frac{2}{3}}'), 'a^{\\frac{2}{3}}', 'поза системою нічого не міняємо');
});

scenario('Кольори як у ролику: додане, відняте, зібране', function () {
  var w = world();
  same(w.MathFmt.render('\\added{+ 3x} \\taken{- 3x}').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(), '+ 3x - 3x', 'у звичайному вигляді — просто формула');
});

scenario('Кожен колір доведення має відтінок у стилях', function () {
  var read = function (f) { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); }, css = read('assets/css/app.css');
  var names = (read('assets/js/beamer.js').match(/\\\\color\{(\w+)\}/g) || []).map(function (m) { return /\{(\w+)\}/.exec(m)[1]; });
  same(names.join(), 'added,taken,whole', 'три макроси');
  names.forEach(function (n) { ok(css.indexOf('.ti [fill="' + n + '"]') > 0, n + ' — є відтінок'); });
});

cab.run();
