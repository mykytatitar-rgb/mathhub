/* Ядро сцени «Візуалізувати» без браузера.

   Запуск:  node tools/scene-test.js

   Справжній assets/js/scene-runtime.js; малювання (three.js) тут не
   вмикається — перевіряється те, від чого залежить урок: повзунки й
   кроки не виходять за межі, сміття з каналу нічого не ламає, учень
   бачить стан репетитора, а покрутивши сам — відчіплюється. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

var ctx = { Math: Math, Number: Number, Object: Object, Array: Array, String: String, isFinite: isFinite };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets/js/scene-runtime.js'), 'utf8'), ctx);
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

/* Сторінка сцени цілком: ті самі скрипти й у тому ж порядку, що в scene.html, зі справжнім three.js —
   замінено лише відеокарту. Повертає те, що людина читає: написи, підпис угорі, рядок кроків. */
function page(code) {
  var DIR = path.join(__dirname, '..'), on = {};
  function el() {
    return { kids: [], style: {}, html: '', on: {}, clientWidth: 800, clientHeight: 500,
      get innerHTML() { return this.html; }, set innerHTML(v) { this.html = String(v); this.kids = []; },
      get textContent() { return this.html; }, set textContent(v) { this.innerHTML = String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
      get children() { return this.kids; }, remove: function () { this.gone = true; },
      appendChild: function (c) { this.kids.push(c); return c; }, addEventListener: function (k, f) { this.on[k] = f; }, getContext: function () { return { fillText: function () {} }; } };
  }
  function all(x, cls) { return x.gone ? [] : x.kids.reduce(function (l, k) { return l.concat(all(k, cls)); }, x.className === cls ? [x] : []); }
  var root = el(), w = { console: { warn: function () {} }, addEventListener: function (k, f) { on[k] = f; }, requestAnimationFrame: function () {}, setTimeout: function () {}, parent: { postMessage: function () {} } };
  w.window = w; w.self = w;
  w.document = { head: el(), createElement: el, getElementById: function (id) { return id === 'sc-root' ? root : null; } };
  vm.createContext(w);
  fs.readFileSync(path.join(DIR, 'scene.html'), 'utf8').replace(/<script src="([^"?]+)/g, function (m, f) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), w, { filename: f });
    if (w.THREE) w.THREE.WebGLRenderer = function () { return { domElement: el(), setPixelRatio: function () {}, setClearColor: function () {} }; };
  });
  on.message({ source: w.parent, data: { type: 'load', code: code, role: 'tutor' } });
  function short(x) { return x.html.replace(/<span class="mf-frac"><span class="mf-num">(.*?)<\/span><span class="mf-den">(.*?)<\/span><\/span>/g, '[$1|$2]'); }
  return {
    labels: function () { return all(root, 'sc-label').map(short).join(' · '); }, caption: function () { return all(root, 'sc-caption').map(short).join(); },
    step: function () { return short(all(root, 'sc-steps')[0].kids[1]); }, next: function () { all(root, 'sc-steps')[0].kids[2].on.click(); }, error: function () { return all(root, 'sc-error').map(short).join(); },
    slider: function () { return short(all(root, 'sc-slider')[0].kids[0]); }
  };
}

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
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets/js/fracviz.js'), 'utf8'), ctx);
[['2/3', ':', '1/4', 'Маємо [2|3] піци.', '[2|3] : [1|4] = 2 [2|3] ≈ 2,67', '1 · 2 · [2|3]'], ['1/2', '×', '3/4', '[1|2]', '[1|2] × [3|4] = [3|8]', '[1|2] · [3|4]'], ['3', '×', '1 1/2', '3 порції по 1 [1|2] піци', '3 × 1 [1|2] = 4 [1|2]', '']].forEach(function (c) {
  var s = page(ctx.FracViz.code(ctx.FracViz.plan(c[0], c[1], c[2]), 'pizza')), seen = [s.caption()];
  for (var i = 0; i < 3; i++) { s.next(); seen.push(s.caption() + s.step()); }
  ok(!s.error() && seen[0].indexOf(c[3]) >= 0 && s.caption() === c[4] && s.labels() === c[5] && !/\//.test(seen.join('')), c.slice(0, 3).join(' ') + ': ' + [seen[0], s.caption(), s.labels()].join(' | ') + s.error());
});

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
