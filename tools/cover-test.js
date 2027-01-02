/* Обкладинка відео: що на ній написано й чи все влазить.

   Запуск:  node tools/cover-test.js

   Кабінет — tools/cabinet.js; полотно записує, що на ньому малюють. Ширина літери — 0,56 кегля, як у жирного Manrope. */

'use strict';
var vm = require('vm'), T = require('./cabinet');
var ok = T.ok, same = T.same, scenario = T.scenario;

function world(svg) {
  var w = T.world(), x = w.screen;
  ['assets/js/formulas-algebra.js', 'assets/js/formulas-plane.js', 'assets/js/formulas-space.js', 'assets/js/formulas-trig.js', 'assets/js/formulas-more.js']
    .forEach(function (f) { vm.runInContext(T.src(f), x, { filename: f }); });
  x.TexInk.svg = function (tex) { w.tex = tex; return Promise.resolve(svg === undefined ? '<svg viewBox="0 -750 3000 1000" style="width:3em" fill="currentColor" stroke="currentColor" stroke-width="0"><path d="M0 0"></path></svg>' : svg); };
  x.Image = function () { var im = this; Object.defineProperty(im, 'src', { set: function (s) { w.img = decodeURIComponent(s); Promise.resolve().then(function () { im.onload(); }); } }); };
  w.C = x.Cover;
  /** Намалювати відео v: { w, h, words: [{ s, x, y, size }], rects, img: [x, y, w, h], polys }. */
  w.draw = async function (v, formula) {
    var out = { words: [], rects: [], polys: 0 }, g = { font: '', fillStyle: '' };
    function size() { return Number(/(\d+)px/.exec(g.font)[1]); }
    g.measureText = function (s) { return { width: s.length * size() * 0.56 }; };
    g.fillText = function (s, a, b) { out.words.push({ s: s, x: a, y: b, size: size(), to: a + s.length * size() * 0.56 }); };
    g.fillRect = function (a, b, c, d) { out.rects.push([a, b, c, d]); };
    g.drawImage = function (im, a, b, c, d) { out.img = [a, b, c, d]; };
    var path = [];
    g.beginPath = function () { path = []; };
    g.moveTo = g.lineTo = function (a, b) { path.push([a, b]); };
    g.fill = function () { out.polys++; out.face = path; };
    g.stroke = function () { out.lines = path; };
    ['closePath', 'setLineDash', 'arc', 'save', 'restore'].forEach(function (k) { g[k] = function () {}; });
    var c = { getContext: function () { return g; } };
    await w.C.paint(c, w.C.plan(v, formula));
    out.w = c.width; out.h = c.height;
    return out;
  };
  return w;
}
function head(o) { return o.words.slice(1).map(function (l) { return l.s; }).join(' '); }

scenario('Ідея з бази формул: мітка, назва, формула й тіло', async function () {
  var w = world(), o = await w.draw({ t: 'Типова помилка: формула коренів', form: 'long' }, 'x_{1,2} = \\frac{-b \\pm \\sqrt{D}}{2a}, \\quad D = b^2 - 4ac');
  same([o.w, o.h].join('×'), '1280×720', 'розмір, який просить YouTube');
  same(o.words[0].s, 'Типова помилка', 'мітка окремо');
  same(head(o), 'Формула коренів', 'назва — з великої літери');
  same(w.tex, 'x_{1,2} = \\frac{-b \\pm \\sqrt{D}}{2a}', 'формула — головна частина, без «D = …»');
  ok(o.img && Math.abs(o.img[2] / o.img[3] - 3) < 0.01, 'намальована, не розтягнута');
  ok(/stroke-width="24"/.test(w.img), 'і потовщена: волосяні лінії в стрічці губляться');
  ok(/^data:image\/svg\+xml[^<]*<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/.test(w.img) && !/currentColor/.test(w.img), 'самостійна картинка зі своїм кольором');
  ok(o.polys > 0, 'і тіло');
  ok(o.words[1].size >= 90, 'назву видно й на дрібній картинці: ' + o.words[1].size + ' px');
});

scenario('Shorts — сторч, на весь екран телефона', async function () {
  var o = await world().draw({ t: 'Звідки береться: об’єм піраміди', form: 'short' }, 'V = \\frac{1}{3}Sh');
  same([o.w, o.h].join('×'), '1080×1920', 'розмір');
  ok(o.words.every(function (l) { return l.x >= 60 && l.to <= 1020; }), 'літери не під краєм');
});

scenario('Без формули, без тіла — назва займає все місце', async function () {
  var w = world(), v = { t: 'Корінь із двох', form: 'long' };
  var all = await w.draw(v, 'x^2 = 2'), free = await w.draw(Object.assign({ solid: 'no' }, v), '');
  ok(!free.img && !free.polys, 'самі слова');
  ok(free.words[0].size > all.words[0].size, 'більші: ' + free.words[0].size + ' проти ' + all.words[0].size);
  var dead = await world('').draw(v, '\\foo');
  ok(!dead.img && dead.words.length, 'формулу не зрозуміли — обкладинка все одно є');
  var long = await world('<svg viewBox="0 -750 40000 1000" style=""><path d="M0 0"></path></svg>').draw(v, 'x');
  ok(!long.img, 'задовга, щоб її прочитати, — не ставиться');
});

scenario('Немає звʼязку чи друкують швидше, ніж малюється', async function () {
  var w = world(), slow = [], c = { getContext: function () { return g; } }, said = [], svg = w.screen.TexInk.svg;
  var g = { font: '90px', measureText: function () { return { width: 10 }; }, fillText: function (s) { said.push(s); } };
  ['fillRect', 'drawImage', 'fill', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke', 'setLineDash'].forEach(function (k) { g[k] = function () {}; });
  w.screen.TexInk.svg = function (t) { return new Promise(function (yes) { slow.push(function () { svg(t).then(yes); }); }); };
  var one = w.C.paint(c, w.C.plan({ t: 'Перша' }, 'x')), two = w.C.paint(c, w.C.plan({ t: 'Друга' }, 'x'));
  slow[1](); await two; slow[0](); await one;
  same(said.join(), 'Друга', 'запізніла перша не затирає другу');
  w.screen.TexInk.svg = function () { return Promise.reject(new Error('немає звʼязку')); };
  ok((await w.draw({ t: 'Дроби' }, 'x')).words.length, 'без звʼязку — без формули, але є');
});

scenario('Тіло — за назвою; інше — на вибір', function () {
  var C = world().C;
  function kind(t, o) { return C.plan(Object.assign({ t: t, form: 'long' }, o)).solid; }
  same([kind('Об’єм піраміди'), kind('Бічна поверхня циліндра'), kind('Конус і його розгортка'), kind('Об’єм кулі'), kind('Площа сфери'), kind('Правильна призма')].join(), 'pyr4,cyl,cone,sphere,sphere,prism3', 'з назви');
  same([kind('Формула коренів'), kind('Калькулятор дробів')].join(), 'cube,cube', 'решта — куб');
  same(kind('Конус і циліндр: чому третина?'), 'cone', 'названо двоє — перше');
  same(kind('Об’єм піраміди', { solid: 'cone' }), 'cone', 'вибране — головніше');
});

scenario('Жовта грань — та, що до нас, і рівно по лініях тіла', async function () {
  var w = world();
  function ys(l) { return l.map(function (p) { return p[1]; }); }
  function xs(l) { return l.map(function (p) { return p[0]; }); }
  function span(l) { return Math.round(Math.min.apply(null, l)) + '…' + Math.round(Math.max.apply(null, l)); }
  var o = await w.draw({ t: 'x', form: 'long', solid: 'cone' }, '');
  same([span(xs(o.face)), span(ys(o.face))].join(), [span(xs(o.lines)), span(ys(o.lines))].join(), 'конус: від вершини до переднього краю');
  var area = Math.abs(o.face.reduce(function (s, a, i) { var b = o.face[(i + 1) % o.face.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  ok(area > 0.5 * (Math.max.apply(null, xs(o.face)) - Math.min.apply(null, xs(o.face))) * (Math.max.apply(null, ys(o.face)) - Math.min.apply(null, ys(o.face))), 'уся бічна поверхня, а не саме дно');
  o = await w.draw({ t: 'x', form: 'long', solid: 'sphere' }, '');
  same(span(xs(o.face)) + span(ys(o.face)), span(xs(o.lines)) + span(ys(o.lines)), 'куля: увесь круг');
  o = await w.draw({ t: 'x', form: 'long', solid: 'pyr4' }, '');
  ok(Math.min.apply(null, ys(o.face)) === Math.min.apply(null, ys(o.lines)) && Math.max.apply(null, ys(o.face)) === Math.max.apply(null, ys(o.lines)), 'піраміда: від вершини до найближчого ребра основи');
  o = await w.draw({ t: 'x', form: 'long', solid: 'cube' }, '');
  ok(Math.min.apply(null, ys(o.face)) === Math.min.apply(null, ys(o.lines)) && Math.max.apply(null, ys(o.face)) < 360, 'куб: верхня');
});

scenario('Свій напис і своя формула', function () {
  var p = world().C.plan({ t: 'Довга назва для пошуку на YouTube', form: 'long', cov: 'стоп: не діли на нуль', cf: 'x^2 = 4' }, 'a = b');
  same([p.tag, p.head, p.tex].join('|'), 'стоп|Не діли на нуль|x^2 = 4', 'обидва — замість узятих самі');
  var q = world().C.plan({ t: '', form: 'long' });
  same([q.tag, q.head, q.tex].join('|'), '||', 'порожнє відео — порожня обкладинка, без помилки');
  same(world().C.plan({ t: 'Заміна, що прибирає $x^3$', form: 'long' }).head, 'Заміна, що прибирає x³', 'формула в назві — словами');
});

scenario('Кожна ідея з бази влазить в обидва формати', async function () {
  var w = world(), D = w.screen.FORMULAS, bad = [], small = [], n = 0;
  for (var it of D.items) {
    for (var form of ['long', 'short']) {
      var o = await w.draw({ t: 'Типова помилка: ' + it.t, form: form }, it.f), pad = 50, lines = o.words.slice(1);
      n++;
      var right = form === 'long' ? 760 : 1080, low = form === 'long' ? 500 : o.h - 300 - 760;
      if (!lines.length || lines.some(function (l) { return l.x < pad || l.to > right - pad + 1 || l.y > low - 20; })) bad.push(form + ' ' + it.t);
      if (lines.length && lines[0].size < 60) small.push(form + ' ' + it.t + ' ' + lines[0].size);
    }
  }
  ok(n > 300 && !bad.length, n + ' обкладинок, вилізло: ' + (bad.slice(0, 5).join('; ') || 'нічого'));
  ok(!small.length, 'і всі читаються: ' + (small.slice(0, 5).join('; ') || 'від 60 px'));
});

T.run();
