/* Ядро сцени «Візуалізувати» без браузера.

   Запуск:  node tools/scene-test.js

   Справжні скрипти scene.html зі справжнім three.js — замінено лише відеокарту
   й розміри написів (у браузері їх знає сторінка). Перевіряється те, від чого
   залежить урок: повзунки й кроки не виходять за межі, сміття з каналу нічого
   не ламає, учень бачить стан репетитора; підписи не налазять, потрібне видно
   цілим і у вузькому вікні, старе звільняється.

   Саму сторінку без браузера (page) бере ще tools/trainerscene-test.js. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var DIR = path.join(__dirname, '..');

/** Написане в елементі — текстом: дріб [1|2], степінь ^2, корінь √(…). */
function short(html) {
  var was;
  html = String(html).replace(/<\/?i>|<span class="sc-f">/g, '');
  do {
    was = html;
    html = html.replace(/<span class="mf-frac"><span class="mf-num">((?:(?!<span)[\s\S])*?)<\/span><span class="mf-den">((?:(?!<span)[\s\S])*?)<\/span><\/span>/g, '[$1|$2]')
      .replace(/<span class="mf-root"><span class="mf-sign">√<\/span><span class="mf-under">((?:(?!<span)[\s\S])*?)<\/span><\/span>/g, '√($1)')
      .replace(/<sup>((?:(?!<su)[\s\S])*?)<\/sup>/g, '^$1').replace(/<sub>((?:(?!<su)[\s\S])*?)<\/sub>/g, '_$1');
  } while (html !== was);
  return html.replace(/<\/span>/g, '');
}

/* Розміри, які в браузері дає верстка: літера — 8 px, рядок — 21, дріб — на два рядки. */
function wide(html) { return short(html).replace(/&\w+;/g, '_').replace(/\[([^|\]]*)\|([^\]]*)\]/g, function (m, a, b) { return a.length > b.length ? a : b; }).length * 8; }
function tall(html) { return /mf-frac/.test(html) ? 38 : 21; }

/* Сторінка сцени цілком: ті самі скрипти й у тому ж порядку, що в scene.html, зі справжнім three.js.
   o — { w, h: розмір вікна; page: сторінка тренажера; state, role — як шле дошка }. */
function page(code, o) {
  o = o || {};
  var on = {}, queue = [], later = [], clock = 0, live = new Set(), posts = [], shot = null, size = { w: o.w || 800, h: o.h || 500 };
  var SIZE = {
    'sc-label': function (e) { return [wide(e.html), tall(e.html)]; },
    'sc-caption': function (e) { return [size.w, e.html ? Math.ceil(wide(e.html) / (size.w - 24)) * 22 + 16 : 0]; },
    'sc-panel': function (e) { return [size.w - 16, e.kids.length ? Math.ceil(e.kids.length / Math.max(1, Math.floor((size.w - 16) / 165))) * 34 + 12 : 0]; }
  };
  function el() {
    var me = {
      kids: [], style: {}, html: '', on: {}, up: null, className: '', hidden: false, disabled: false,
      get clientWidth() { return size.w; }, get clientHeight() { return size.h; },
      get offsetWidth() { return (SIZE[this.className] || function () { return [0, 0]; })(this)[0]; },
      get offsetHeight() { return (SIZE[this.className] || function () { return [0, 0]; })(this)[1]; },
      get innerHTML() { return this.html; }, set innerHTML(v) { this.html = String(v); this.kids = []; },
      get textContent() { return this.html; }, set textContent(v) { this.innerHTML = String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
      get children() { return this.kids; },
      remove: function () { if (me.up) me.up.kids.splice(me.up.kids.indexOf(me), 1); me.up = null; },
      appendChild: function (c) { if (c.remove) c.remove(); c.up = me; me.kids.push(c); return c; },
      setAttribute: function (k, v) { me[k] = v; }, addEventListener: function (k, f) { me.on[k] = f; },
      classList: { toggle: function () {}, add: function () {}, remove: function () {} },
      getContext: function () { return { fillText: function () {} }; }, setPointerCapture: function () {},
      getBoundingClientRect: function () { return { left: 0, top: 0, width: size.w, height: size.h }; },
      querySelectorAll: function () { return []; }
    };
    return me;
  }
  function all(x, cls) { return x.kids.reduce(function (l, k) { return l.concat(all(k, cls)); }, x.className.split(' ').indexOf(cls) >= 0 ? [x] : []); }
  var root = el(), cv = el(), w = { console: { warn: function () {}, log: console.log }, addEventListener: function (k, f) { on[k] = f; }, setTimeout: function (f) { later.push(f); return later.length; }, performance: { now: function () { return clock; } },
    requestAnimationFrame: function (f) { queue.push(f); return queue.length; }, parent: { postMessage: function (m) { posts.push(m); } } };
  w.window = w; w.self = w;
  w.document = { head: el(), createElement: el, getElementById: function (id) { return id === 'sc-root' ? root : null; } };
  vm.createContext(w);
  fs.readFileSync(path.join(DIR, 'scene.html'), 'utf8').replace(/<script src="([^"?]+)/g, function (m, f) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), w, { filename: f });
    if (w.THREE) w.THREE.WebGLRenderer = function () {
      return { domElement: cv, setPixelRatio: function () {}, setClearColor: function () {}, setSize: function () {}, render: function (scene, camera) {
        shot = { scene: scene, camera: camera };
        // як справжня відеокарта: памʼять під сітку виділено, коли її вперше намальовано, і до її dispose
        scene.traverse(function (x) {
          if (!x.geometry || live.has(x.geometry)) return;
          live.add(x.geometry);
          x.geometry.addEventListener('dispose', function () { live.delete(x.geometry); });
        });
      } };
    };
  });
  function frames(n) {
    for (; n > 0 && queue.length; n--) { var q = queue; queue = []; clock += 16; q.forEach(function (f) { f(clock); }); }
    later.splice(0).forEach(function (f) { f(); });
  }
  function send(m) { on.message({ source: w.parent, data: m }); }
  function fire(e, k, ev) { var got = Object.assign({ stopped: false, preventDefault: function () { got.stopped = true; } }, ev); e.on[k](got); return got; }
  function texts(cls) { return all(root, cls).filter(function (x) { return !x.hidden; }).map(function (x) { return short(x.html); }); }
  send({ type: 'load', code: code, role: o.role || 'tutor', page: o.page, state: o.state });
  frames(o.frames || 400);
  var P = {
    w: w, posts: posts, send: send, frames: frames,
    labels: function () { return texts('sc-label').join(' · '); }, caption: function () { return texts('sc-caption').join(); }, error: function () { return texts('sc-error').join(); },
    step: function () { return short(all(root, 'sc-steps')[0].kids[1].html); },
    next: function (n) { all(root, 'sc-steps')[0].kids[2].on.click(); frames(n || 400); },
    slider: function (i) { return short(all(root, 'sc-slider')[i || 0].kids[0].html); },
    value: function (i) { return short(all(root, 'sc-slider')[i || 0].kids[2].html); },
    sliders: function () { return all(root, 'sc-slider').map(function (s) { return short(s.kids[0].html); }).join(' · '); },
    /** Рух повзунка; n — скільки кадрів минуло (0 — жодного). */
    drag: function (i, v, n) { var r = all(root, 'sc-slider')[i].kids[1]; r.value = String(v); r.on.input(); frames(n === undefined ? 400 : n); },
    wheel: function (dy, ev) { var got = fire(cv, 'wheel', Object.assign({ deltaY: dy, clientX: size.w / 2, clientY: size.h / 2 }, ev)); frames(400); return got.stopped; },
    pull: function (dx, dy) {
      fire(cv, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 100, button: 0 }); fire(cv, 'pointermove', { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
      fire(cv, 'pointerup', { pointerId: 1 }); frames(400);
    },
    /** Останній стан, який сцена віддала дошці. */
    state: function () { return posts.filter(function (m) { return m.type === 'state'; }).pop().state; },
    follow: function () { var b = all(root, 'sc-follow')[0]; return { on: !b.hidden, press: function () { b.on.click(); frames(400); } }; },
    home: function () { var b = all(root, 'sc-home')[0]; return { on: !b.hidden, press: function () { b.on.click(); frames(400); } }; },
    resize: function (a, b) { size.w = a; size.h = b; on.resize(); frames(400); },
    /** Де на екрані точка сцени. */
    at: function (p) {
      var v = new w.THREE.Vector3(p[0], p[1], p[2] || 0).project(shot.camera);
      return [(v.x + 1) / 2 * size.w, (1 - v.y) / 2 * size.h];
    },
    /** Прямокутники видимих підписів: [ліво, верх, право, низ, напис]. */
    boxes: function () {
      return all(root, 'sc-label').filter(function (x) { return !x.hidden; }).map(function (x) {
        var l = parseFloat(x.style.left), t = parseFloat(x.style.top);
        return [l, t, l + x.offsetWidth, t + x.offsetHeight, short(x.html)];
      });
    },
    alive: function () { return live.size; },
    drawn: function (test) { var out = []; shot.scene.traverse(function (x) { if (x.geometry && test(x)) out.push(x); }); return out; }
  };
  return P;
}

/** Чи налазять якісь два підписи один на одного: перелік пар. */
function clashes(boxes) {
  var out = [];
  boxes.forEach(function (a, i) {
    boxes.slice(i + 1).forEach(function (b) { if (a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1) out.push(a[4] + ' × ' + b[4]); });
  });
  return out;
}

if (require.main !== module) { module.exports = { page: page, short: short, clashes: clashes }; return; }

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ': ' + got + (got === want ? '' : ' — а мало бути ' + want)); }

var ctx = { Math: Math, Number: Number, Object: Object, Array: Array, String: String, isFinite: isFinite };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'share/engine/plot.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(DIR, 'assets/js/scene-runtime.js'), 'utf8'), ctx);
var Core = ctx.SceneCore;

console.log('\n• Повзунки й кроки');
var c = new Core();
c.param('a', { min: -2, max: 2, value: 5 });
ok(c.values().a === 2, 'значення поза межами притискається до краю');
c.setParam('a', -9);
ok(c.values().a === -2, 'і при зміні теж');
ok(c.setParam('a', 'x') === false && c.values().a === -2, 'не число — не приймається');
c.stepTitles = ['Умова', 'Побудова', 'Відповідь'];
c.setStep(7);
ok(c.step === 2, 'крок не далі останнього');
c.setStep(-3);
ok(c.step === 0, 'і не раніше першого');

console.log('\n• Учень бачить репетитора, а покрутивши сам — відчіплюється');
var s = new Core();
s.role = 'student';
s.param('a', { min: 0, max: 10, value: 1 });
s.stepTitles = ['1', '2'];
ok(s.apply({ par: { a: 4 }, step: 1, cam: { p: [10, 1, 1], t: [0, 0, 0] } }) && s.values().a === 4 && s.step === 1,
   'стан репетитора застосовано: повзунок, крок, камера');
s.touched();
ok(s.detached, 'покрутив сам — відчепився');
ok(s.apply({ par: { a: 9 } }) === false && s.values().a === 4, 'чуже вже не тягне його назад');
ok(s.apply({ par: { a: 9 } }, true) && s.values().a === 9, '«До вчителя» — знову те саме, що в репетитора');
var t = new Core();
t.touched();
ok(!t.detached, 'репетитор від себе не відчіплюється');

console.log('\n• Сміття з каналу');
var g = new Core();
g.param('a', { min: 0, max: 1, value: 0.5 });
var threw = false;
try { g.apply(null); g.apply('x'); g.apply({ par: { a: 'нуль', b: 3 }, step: 'x', cam: { p: 1 } }); } catch (e) { threw = true; }
ok(!threw && g.values().a === 0.5 && g.cam === null, 'нічого не ламає й нічого не змінює');

console.log('\n• Дріб у сцені — з горизонтальною рискою');
var p = page("S.view2d({}); S.param('a', { min: 0, max: 1, label: 'кут α/2' }); S.steps(['Ділимо на 1/3', 'Відповідь']);" +
  "S.build(function (v) { S.label('1/2', [0, 0]); S.point([1, 1], { label: 'x = -1/3' }); S.label('A', [2, 2]); S.label(7, [3, 3]); S.caption(v.step ? '' : 'Їдемо 60 км/год, минуло 2/3 шляху <b>'); });");
ok(p.error() === '' && p.labels() === '[1|2] · x = -[1|3] · A · 7', 'написи біля точок: ' + p.labels() + p.error());
ok(p.caption() === 'Їдемо 60 км/год, минуло [2|3] шляху &lt;b&gt;', 'підпис угорі; одиниці — як були, чужі теги не проходять: ' + p.caption());
ok(p.slider() === 'кут [α|2]', 'назва повзунка: ' + p.slider());
ok(p.step() === 'Крок 1 з 2 · Ділимо на [1|3]', 'рядок кроків: рахунок словом, щоб не сплутати з дробом: ' + p.step());
p.next();
ok(p.step() === 'Крок 2 з 2 · Відповідь' && p.caption() === '', 'далі — наступний крок, порожній підпис — порожній: ' + p.step());

// «Дроби предметами»: що побачить людина на кожному кроці
vm.runInContext(fs.readFileSync(path.join(DIR, 'assets/js/fracviz.js'), 'utf8'), ctx);
[['2/3', ':', '1/4', 'Маємо [2|3] піци.', '[2|3] : [1|4] = 2 [2|3] ≈ 2,67', '1 · 2 · [2|3]'], ['1/2', '×', '3/4', '[1|2]', '[1|2] × [3|4] = [3|8]', '[1|2] · [3|4]'], ['3', '×', '1 1/2', '3 порції по 1 [1|2] піци', '3 × 1 [1|2] = 4 [1|2]', '']].forEach(function (c) {
  var s = page(ctx.FracViz.code(ctx.FracViz.plan(c[0], c[1], c[2]), 'pizza')), seen = [s.caption()];
  for (var i = 0; i < 3; i++) { s.next(); seen.push(s.caption() + s.step()); }
  ok(!s.error() && seen[0].indexOf(c[3]) >= 0 && s.caption() === c[4] && s.labels() === c[5] && !/\//.test(seen.join('')), c.slice(0, 3).join(' ') + ': ' + [seen[0], s.caption(), s.labels()].join(' | ') + s.error());
});

console.log('\n• Формули в підписах — набрані');
p = page("S.view2d({}); S.build(function () { S.caption('Корінь $x = b/a$, площа $(a+b)^2 - 2a*b >= 0$ <i>, коштує 5$'); S.label('$sqrt(x+1)$', [0, 0]); S.label('$sin x$', [2, 2]); });");
same(p.caption(), 'Корінь x = [b|a], площа (a+b)^2 − 2a·b ≥ 0 &lt;i&gt;, коштує 5$', 'дріб, степінь, знаки; поза $…$ — звичайний текст');
same(p.labels(), '√(x+1) · sin x', 'корінь; назва функції — словом');

console.log('\n• Числа — як у зошиті');
[[5, '5'], [-0.5, '−0,5'], [4 / 3, '4/3'], [-1 / 3, '−1/3'], [0.1 + 0.2, '0,3'], [Math.SQRT2, '√2'], [-Math.sqrt(8), '−2√2'], [Math.SQRT2 / 2, '√2/2'], [(5 - Math.sqrt(17)) / 2, '(5 − √17)/2'],
  [1 + Math.sqrt(3), '1 + √3'], [Math.PI / 6, 'π/6'], [-2 * Math.PI, '−2π'], [Math.cbrt(2), '1,26'], [12345, '12\u202F345'], [0.0034567, '0,0035'], [1e18, '10¹⁸'], [2.5e20, '2,5·10²⁰'], [0, '0'], [-1e-13, '0'], [1 / 8, '1/8'], [NaN, '—']].forEach(function (c) {
  same(Core.num(c[0]), c[1], 'число ' + c[0]);
});
same(Core.eq('x', 2) + '; ' + Core.eq('x', Math.cbrt(2)), 'x = 2; x ≈ 1,26', 'точне — «дорівнює», округлене — «наближено»');

console.log('\n• Нулі функції');
function zeros(src, a, b) { var F = ctx.Plot.expr(src); return Core.zeros(function (x) { return F.f({ x: x }); }, a, b).map(function (x) { return Core.num(x); }).join('; '); }
same(zeros('x^2 - 5x + 4', -10, 10), '1; 4', 'звичайні');
same(zeros('(3x - 1)^2', -10, 10), '1/3', 'дотик до осі — теж нуль, і точний');
same(zeros('|x + 2/7|', -10, 10), '−2/7', 'злам на осі');
same(zeros('1/x', -10, 10), '', 'розрив — не нуль');
same(zeros('sqrt(x - 2)', -10, 10) + ' | ' + zeros('sqrt(3x - 1)', -10, 10), '2 | 1/3', 'край області визначення, де значення — нуль');
same(zeros('x ln x', -10, 10) + ' | ' + zeros('x^2/x', -10, 10), '1 | ', 'де функції немає — нуля немає');
same(zeros('sin x - 1', -10, 10), '−3π/2; π/2; 5π/2', 'синус торкається одиниці');
same(zeros('x^2 + 1', -10, 10) + zeros('2^x', -10, 10), '', 'немає — то немає');

console.log('\n• Підписи: кожен біля своєї точки, але не на сусідові');
var BOX = { l: 0, t: 0, r: 300, b: 200 };
function put(list, lines) { return Core.spread(list, BOX, lines || []); }
function box(q, l) { return [q.x, q.y, q.x + l.w, q.y + l.h, l.s || '']; }
var A = { x: 100, y: 100, w: 40, h: 20, gap: 6 }, B = { x: 100, y: 100, w: 40, h: 20, gap: 6 };
var got = put([A, B]);
same(got[0].x + ', ' + got[0].y, '80, 74', 'сам-один — над точкою, посередині');
ok(!clashes([box(got[0], A), box(got[1], B)]).length, 'другий біля тієї ж точки стає поруч: ' + got[1].x + ', ' + got[1].y);
var C = { x: 150, y: 100, w: 60, h: 20, gap: 6, at: 'c' };
got = put([{ x: 150, y: 112, w: 30, h: 20, gap: 6 }, C]);
same(got[1].x + ', ' + got[1].y, '120, 90', 'підпис «по центру» стоїть рівно на точці');
ok(!clashes([box(got[0], { w: 30, h: 20 }), box(got[1], C)]).length, 'інші обходять його');
got = put([{ x: 298, y: 3, w: 50, h: 20, gap: 6 }]);
ok(got[0].x + 50 <= 300 && got[0].y >= 0, 'біля краю не обрізаний: ' + got[0].x + ', ' + got[0].y);
got = put([{ x: 100, y: 100, w: 20, h: 20, gap: 6, at: 's', soft: true }, { x: 100, y: 112, w: 40, h: 20, gap: 0, at: 'c' }, { x: 200, y: 100, w: 20, h: 20, gap: 6, at: 's', soft: true }]);
ok(got[0] === null && got[2] && got[2].y === 106, 'число на осі поступається місцем підпису, а вільне — стоїть під своєю позначкою');
got = put([{ x: 100, y: 100, w: 20, h: 20, gap: 6, dir: [1, 0] }, { x: 200, y: 100, w: 20, h: 20, gap: 6, dir: [-0.2, 1] }]);
ok(got[0].x === 106 && got[0].y === 90 && got[1].y === 106, 'назва вершини — назовні від фігури');
got = put([{ x: 100, y: 100, w: 40, h: 20, gap: 6 }], [[[60, 90], [140, 90]]]);
ok(got[0].y >= 90 || got[0].y + 20 <= 90 , 'на лінію не лягає: ' + got[0].x + ', ' + got[0].y);
got = put([{ x: 100, y: 100, w: 10, h: 18, gap: 9 }, { x: 100, y: 100, w: 8, h: 18, gap: 4, dir: [2, -3] }]);
ok(!clashes([box(got[0], { w: 10, h: 18 }), box(got[1], { w: 8, h: 18 })]).length, 'вершина C і вектор c з кінцем у ній: краєчками теж не зачіпаються');
var near = { x: 100, y: 100, w: 40, h: 20, gap: 6, was: 's' };
same(put([near])[0].way + ' ' + put([{ x: 100, y: 100, w: 40, h: 20, gap: 6 }])[0].way, 's n', 'де стояв минулого разу — там і лишається: не стрибає під час руху');
same(String(put([{ x: 420, y: 100, w: 40, h: 20, gap: 6 }])[0]), 'null', 'точка за вікном — і підпису немає');

console.log('\n• Потрібне видно цілим — і у вузькому вікні');
var AXES = "S.view2d({ x: [-5, 5], y: [-2, 2] }); S.build(function () { S.line([-5, 0], [5, 0]); });";
p = page(AXES, { w: 340, h: 300 });
ok(p.at([-5, 0])[0] >= 0 && p.at([5, 0])[0] <= 340, 'x від −5 до 5 у вікні 340: ' + p.at([-5, 0])[0].toFixed(1) + '…' + p.at([5, 0])[0].toFixed(1));
p = page(AXES, { w: 1000, h: 400 });
same(p.at([0, 2])[1].toFixed(1) + '…' + p.at([0, -2])[1].toFixed(1), '0.0…400.0', 'у широкому — як було: y на всю висоту');
var FIT = "S.view2d({ x: [0, 4], y: [0, 4], fit: true }); S.param('a', { min: 0, max: 1, label: 'a' }); S.steps(['раз', 'два']); S.build(function () { S.caption('Довгий підпис, який у вузькому вікні стане на два рядки'); S.polygon([[0, 0], [4, 0], [4, 4], [0, 4]]); });";
[[340, 300], [1000, 600]].forEach(function (z) {
  p = page(FIT, { w: z[0], h: z[1] });
  var lo = p.at([0, 0]), hi = p.at([4, 4]), top = z[0] < 400 ? 60 : 38, foot = z[1] - 8 - (z[0] < 400 ? 80 : 46);
  ok(hi[1] >= top && lo[1] <= foot && lo[0] >= 0 && hi[0] <= z[0], z.join('×') + ': квадрат між підписом і повзунками: ' + [lo[0], hi[1], hi[0], lo[1]].map(Math.round).join(', '));
  ok(Math.abs((hi[0] - lo[0]) - (lo[1] - hi[1])) < 0.01, 'і лишається квадратом');
});
p = page("S.view2d({ x: [0, 10], y: [0, 100], fit: true, stretch: true }); S.build(function () { S.graph(function (x) { return x * x; }, { x: [0, 10] }); });", { w: 500, h: 400 });
ok(p.at([10, 0])[0] - p.at([0, 0])[0] > 400 && p.at([0, 0])[1] - p.at([0, 100])[1] > 300, 'y = x² до 100: у кожної осі — свій масштаб');
p = page("S.view2d({ fit: true }); S.build(function () { S.polygon([[0, 0], [30, 0], [30, 5]]); });", { w: 340, h: 300 });
ok(p.at([0, 0])[0] > 5 && p.at([30, 0])[0] < 335 && p.at([30, 0])[0] - p.at([0, 0])[0] > 240, 'розмірів не названо — вікно саме стає по кресленню');
var CUBE = "S.view3d({ camera: [6, -8, 5], fit: true }); S.param('a', { min: 1, max: 20, value: 2, label: 'a' }); S.build(function (p) { S.caption('Куб'); S.box([0, 0, 0], [p.a, p.a, p.a]); });";
function cubeIn(q, a, z) {
  return [[0, 0, 0], [a, 0, 0], [0, a, 0], [a, a, 0], [0, 0, a], [a, 0, a], [0, a, a], [a, a, a]].every(function (P) { var s = q.at(P); return s[0] > 0 && s[0] < z[0] && s[1] > 30 && s[1] < z[1] - 54; });
}
p = page(CUBE, { w: 340, h: 300 });
ok(cubeIn(p, 2, [340, 300]), 'куб — увесь між підписом і повзунком');
p.drag(0, 20);
ok(cubeIn(p, 20, [340, 300]), 'і вдесятеро більший — теж');
p.resize(900, 300);
ok(cubeIn(p, 20, [900, 300]), 'і після зміни вікна');
p = page(CUBE, { w: 900, h: 600 });
function tallOf(q, a) { var ys = [[0, 0, 0], [a, 0, 0], [0, a, 0], [a, a, 0], [0, 0, a], [a, 0, a], [0, a, a], [a, a, a]].map(function (P) { return q.at(P)[1]; }); return Math.max.apply(null, ys) - Math.min.apply(null, ys); }
ok(tallOf(p, 2) > 0.75 * (600 - 38 - 54), 'і не дрібний посеред порожнечі: ' + Math.round(tallOf(p, 2)) + ' px заввишки у вікні 600');
p.pull(200, 0);
ok(cubeIn(p, 2, [900, 600]), 'повернули — і далі весь');

console.log('\n• Рухаємо повзунок — малюється раз на кадр, старе звільняється');
var COUNT = "window.n = 0; S.view2d({}); S.param('a', { min: 0, max: 10, value: 1, label: 'a' }); S.steps(['1', '2', '3']); S.build(function (p) { window.n++; S.line([0, 0], [p.a, 1]); S.point([p.a, 1]); S.polygon([[0, 0], [p.a, 0], [p.a, 1]]); S.label('a', [p.a, 1]); });";
p = page(COUNT);
var was = p.w.n, before = p.alive();
[2, 3, 4, 5].forEach(function (v) { p.drag(0, v, 0); });
p.frames(400);
same(p.w.n - was, 1, 'чотири рухи між кадрами — одна побудова');
for (var i = 0; i < 20; i++) p.drag(0, i / 2);
same(p.alive(), before, 'двадцять рухів — памʼяті стільки ж, скільки на початку');
p.next();
same(p.w.n - was, 22, 'крок у сцені без плавності — теж одна побудова');
p.send({ type: 'load', code: "S.view2d({}); S.build(function () { S.line([0, 0], [1, 1]); });", role: 'tutor' });
p.frames(400);
ok(p.alive() < before, 'інша сцена в тому ж вікні — від попередньої нічого: ' + p.alive() + ' проти ' + before);

console.log('\n• Намальоване поза build — нерухоме й лишається');
p = page("S.view2d({}); S.axes(4); S.param('a', { min: 0, max: 5, value: 1, label: 'a' }); S.build(function (p) { S.point([p.a, 1], { label: 'P' }); });");
before = p.alive();
p.drag(0, 3);
same(p.labels() + ' ' + (p.alive() === before), 'x · y · P true', 'осі поза build — і після руху повзунка');
p = page("S.view2d({}); S.point([1, 1], { label: 'A' });");
same(p.labels(), 'A', 'сцена зовсім без build');

console.log('\n• Плавний крок');
p = page("window.seen = []; S.view2d({}); S.steps(['разом', 'окремо']); S.build(function (p) { window.seen.push(p.s); S.line([p.s, 0], [p.s, 1]); });");
p.w.seen.length = 0;
p.next(1);
p.frames(3);
ok(p.w.seen.length >= 3 && p.w.seen[1] > 0 && p.w.seen[1] < p.w.seen[2] && p.w.seen[2] < 1, 'частини розходяться поступово: ' + p.w.seen.slice(0, 4).map(function (v) { return v.toFixed(2); }).join(' → '));
p.frames(400);
same(p.w.seen[p.w.seen.length - 1], 1, 'і стають рівно на місце');
p = page("window.seen = []; S.view2d({}); S.steps(['1', '2', '3']); S.build(function (p) { window.seen.push(p.s); S.line([0, 0], [1, 1]); });", { state: { step: 2 }, frames: 1 });
same(p.w.seen[p.w.seen.length - 1], 2, 'відкрили на третьому кроці — одразу третій, без руху');

console.log('\n• Колесо миші: на дошці — масштаб, на сторінці тренажера — гортання');
p = page(AXES);
var x0 = p.at([5, 0])[0];
ok(p.wheel(-200) && p.at([5, 0])[0] > x0 + 20, 'на дошці колесо збільшує');
p = page(AXES, { page: true });
x0 = p.at([5, 0])[0];
ok(!p.wheel(-200) && p.at([5, 0])[0] === x0, 'на сторінці — не чіпає: гортає сторінку');
ok(p.wheel(-200, { ctrlKey: true }) && p.at([5, 0])[0] > x0 + 20, 'з Ctrl — збільшує');
p = page(AXES, { state: { page: true } });
ok(!p.wheel(-200), 'те саме, коли «page» прийшло у стані');
p = page("S.view2d({ x: [-5, 5], y: [-2, 2] }); S.build(function () { S.line([0, 0], [3, 1]); });");
var m0 = p.at([3, 1]);
p.wheel(-300, { clientX: m0[0], clientY: m0[1] });
ok(Math.hypot(p.at([3, 1])[0] - m0[0], p.at([3, 1])[1] - m0[1]) < 0.5, 'збільшує туди, де миша: точка під нею лишається на місці');

console.log('\n• Вигляд іде до учня й назад');
[["S.view2d({ x: [-5, 5], y: [-2, 2] });", '2D'], ["S.view2d({ x: [-5, 5], y: [-2, 2], fit: true });", '2D з fit'], ["S.view3d({ camera: [6, 5, 7], target: [1, 0, 0] });", '3D'], ["S.view3d({ camera: [6, 5, 7], fit: true });", '3D з fit']].forEach(function (c) {
  var code = c[0] + " S.param('a', { min: 0, max: 5, value: 1, label: 'a' }); S.steps(['1', '2']); S.build(function (p) { S.caption('a = ' + p.a); S.line([0, 0, 0], [3, 1, 1]); });";
  function view(q) { return [[0, 0, 0], [3, 1, 1], [1, -1, 0]].map(function (P) { return q.at(P).map(Math.round).join(); }).join(' '); }
  var tutor = page(code), pupil = page(code, { role: 'student' }), start = view(tutor);
  tutor.drag(0, 3); tutor.next(); tutor.pull(40, 25); tutor.wheel(-250);
  pupil.send({ type: 'apply', state: JSON.parse(JSON.stringify(tutor.state())) });
  pupil.frames(400);
  ok(view(tutor) !== start && view(pupil) === view(tutor) && pupil.caption() === 'a = 3' && /^Крок 2/.test(pupil.step()), c[1] + ': учень бачить те саме: ' + view(pupil));
  ok(!pupil.follow().on, 'і поки він лише дивиться, кнопки «До вчителя» немає');
  pupil.pull(-90, 0);
  var own = view(pupil);
  pupil.send({ type: 'apply', state: tutor.state() });
  pupil.frames(400);
  ok(pupil.follow().on && view(pupil) === own, 'покрутив сам — його вигляд не смикає');
  pupil.follow().press();
  ok(!pupil.follow().on && pupil.posts[pupil.posts.length - 1].type === 'follow', '«До вчителя» просить у дошки стан');
  same(view(page(code, { state: tutor.state() })), view(tutor), 'і відкрита з дошки наступного разу — на тому ж місці');
});

console.log('\n• «На початок»');
var HOME = "S.view3d({ camera: [6, 5, 7] }); S.param('a', { min: 0, max: 10, value: 1, label: 'a' }); S.steps(['1', '2']); S.build(function (p) { S.line([0, 0, 0], [p.a, 1, 1]); S.caption('a = ' + p.a); });";
p = page(HOME);
ok(!p.home().on, 'поки нічого не змінено, кнопки немає');
var cam0 = p.at([1, 1, 1]).map(Math.round).join();
p.drag(0, 7); p.next(); p.pull(60, 25); p.wheel(-200);
ok(p.home().on && p.at([1, 1, 1]).map(Math.round).join() !== cam0, 'змінили — є');
p.home().press();
same([p.caption(), p.step(), p.at([1, 1, 1]).map(Math.round).join(), p.home().on].join(' | '), ['a = 1', 'Крок 1 з 2 · 1', cam0, false].join(' | '), 'повертає повзунок, крок і вигляд — і зникає');
p = page(HOME); p.pull(60, 0);
ok(p.home().on, 'лише покрутили — теж є');
p = page(HOME, { state: { par: { a: 5 }, step: 1 } });
ok(p.home().on && p.caption() === 'a = 5', 'відкрили посередині — теж');

console.log('\n• Формула текстом: S.fn');
p = page("var f = S.fn('a x^2 + 1'), g = S.fn('x²'), h = S.fn('a - 2b'); S.view2d({}); S.build(function () { S.caption([f({ x: 2, a: 3 }), g(3), h(5, 1), f.vars.join(), f.text, S.fn('7')(100)].join(' | ')); });");
same(p.caption() + p.error(), '13 | 9 | 3 | a,x | ax² + 1 | 7', 'літери — обʼєктом, одна — числом, кілька — за абеткою');
p = page("S.fn('x^2 +');");
ok(/x\^2 \+/.test(p.error()) && /обірвалася/.test(p.error()), 'помилка — людськими словами: ' + p.error());

console.log('\n• Підписи на екрані');
p = page("S.view2d({ x: [0, 10], y: [0, 6], fit: true }); S.build(function () { for (var i = 0; i < 6; i++) S.point([5 + i * 0.15, 3], { label: 'точка ' + i }); S.label('ab', [2, 2], { at: 'c' }); });", { w: 340, h: 300 });
same(clashes(p.boxes()).join(', '), '', 'шість точок поруч — жоден підпис не налазить');
var ab = p.boxes().filter(function (b) { return b[4] === 'ab'; })[0], mid = p.at([2, 2]);
ok(Math.abs((ab[0] + ab[2]) / 2 - mid[0]) < 0.6 && Math.abs((ab[1] + ab[3]) / 2 - mid[1]) < 0.6, 'напис «по центру» — рівно посередині');
ok(p.boxes().every(function (b) { return b[0] >= 0 && b[2] <= 340 && b[1] >= 0 && b[3] <= 300; }), 'і жоден не за краєм');
p = page("S.view2d({ x: [0, 10], y: [0, 6] }); S.build(function () { S.point([5, 3], { label: 'довгий напис' }); S.point([5, 3.4]); });", { w: 500, h: 300 });
var B2 = p.boxes()[0], spot = p.at([5, 3.4]);
ok(!(B2[0] < spot[0] + 4 && B2[2] > spot[0] - 4 && B2[1] < spot[1] && B2[3] > spot[1]), 'сусідньої точки напис не закриває: ' + B2.slice(0, 4).map(Math.round));
p = page("S.view3d({ camera: [10, 0, 2] }); S.build(function () { S.box([-1, -1, -1], [2, 2, 2], { opacity: 1 }); S.label('ззаду', [-1.01, 0, 0], { at: 'c', hide: true }); S.label('спереду', [1.01, 0, 0], { at: 'c', hide: true }); });");
same(p.labels(), 'спереду', 'напис на грані, якої не видно, не просвічує');

console.log('\n• Осі до країв вікна');
p = page("S.view2d({ x: [-5, 5], y: [-4, 4], fit: true }); S.build(function () { S.coords(); });", { w: 500, h: 400 });
ok(/−4|−2/.test(p.labels()) && !clashes(p.boxes()).length, 'числа на осях не налазять: ' + p.labels());
var EDGE = "S.view2d({ x: [-5, 5], y: [-4, 4], fit: true }); S.param('a', { min: 0, max: 1, label: 'a' }); S.build(function () { window.seen = S.window(); S.caption('Підпис'); });";
function edges(q) { var w = q.w.seen; return q.at([w.x0, w.y1]).concat(q.at([w.x1, w.y0])).map(Math.round).join(); }
var q = page(EDGE, { w: 500, h: 400 });
same(edges(q), '0,0,500,400', 'S.window() — саме те вікно, що на екрані: і одразу');
q.resize(700, 300);
same(edges(q), '0,0,700,300', 'і після зміни розміру');
p.pull(-400, 0);
ok(/10|12/.test(p.labels()), 'пересунули — осі й числа тягнуться далі: ' + p.labels());

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
