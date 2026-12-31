/* Панель «Формула»: набране — друкованою формулою на дошку, готова — з бази одним дотиком; і пошук у базі.

   Запуск:  node tools/formulapanel-test.js

   Справжні кабінет, дошка, база формул і перетворення набраного. Підставний лише набір картинки (Beamer). */

'use strict';
var cab = require('./cabinet'), D = require('./minidom'), vm = require('vm');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var BASE = ['algebra', 'trig', 'analysis', 'prob', 'plane', 'space'];

function desk() {
  var d = cab.desk(), x = d.w.screen;
  d.w.forms();
  d.drawn = [];
  x.App.need = function (g) {
    if (g === 'formulas' && !x.FORMULAS) BASE.forEach(function (n) { vm.runInContext(cab.src('assets/js/formulas-' + n + '.js'), x); });
    return d.offline ? Promise.reject(new Error('немає звʼязку')) : Promise.resolve();
  };
  x.Beamer = { ready: function () { return Promise.resolve(); }, renderInk: function (tx, color) { d.drawn.push(tx.blocks[0].tex + ' ' + color); return Promise.resolve({ blob: {}, w: 300, h: 60 }); } };
  x.ImgStore.ingest = function () { return Promise.resolve({ key: 'k' + d.drawn.length, w: 600, h: 120 }); };
  x.ImgStore.get = function () { return Promise.resolve(null); };
  d.b.cssW = 1200; d.b.cssH = 800;
  d.f = d.formula;
  d.open = async function () { d.w.V.boardActions['board-formula'](); await cab.settle(); };
  d.field = function () { return d.f.querySelector('[data-fe]'); };
  d.write = function (s) { D.type(d.field(), s); };
  d.enter = async function (s) { d.write(s); D.key(d.field(), 'Enter'); await cab.settle(); await cab.settle(); };
  d.rows = function () { return d.f.querySelectorAll('[data-fbtn]').map(function (b) { return b.getAttribute('data-fbtn'); }); };
  d.made = function () { return d.b.items().filter(function (it) { return it.tx; }); };
  return d;
}

scenario('Набране з клавіатури — у TeX', function () {
  var typed = cab.world().screen.Frac.typed;
  [['x1,2 = (-b ± √D)/(2a)', 'x_{1,2} = \\frac{-b ± \\sqrt{D}}{2a}'], ['x^2 + 1/2', 'x^{2} + \\frac{1}{2}'], ['sqrt(x+1) >= 0,5', '\\sqrt{x+1} \\ge  0{,}5'],
    ['a^(n+1)', 'a^{n+1}'], ['cos²x', '\\cos^{2}x'], ['lim_(x→0) sin x / x', '\\lim_{x→0} \\frac{\\sin x}{x}'], ['∫_0^1 x dx', '\\int _{0}^{1} x dx'],
    ['{x+y=3; x-y=1', '\\begin{cases}x+y=3 \\\\ x-y=1\\end{cases}'], ['{x+y=3; x-y=1}', '\\begin{cases}x+y=3 \\\\ x-y=1\\end{cases}'],
    ['[x < 1; x > 2', '\\left[\\begin{array}{l}x < 1 \\\\ x > 2\\end{array}\\right.'], ['[1; 2]', '[1; 2]'], ['{1; 2}', '\\{1; 2\\}'],
    ['a > 0, якщо b=1', 'a > 0, \\;\\text{якщо}\\; b=1'], ['\\frac{1}{2}x', '\\frac{1}{2}x'], ['3x2', '3x2']
  ].forEach(function (c) { same(typed(c[0]), c[1], c[0]); });
});

scenario('Набрали, Enter — на дошці; наступна стає під нею', async function () {
  var d = desk();
  await d.open();
  same(d.w.focused() === d.field(), true, 'курсор — уже в полі');
  d.write('x^2 = 4');
  same(d.f.querySelector('[data-fput]').hidden, false, 'видно, якою вона буде');
  await d.enter('x^2 = 4');
  same([d.made().length, d.drawn[0], d.field().value].join('|'), '1|x^{2} = 4 ' + d.b.color + '|', 'стоїть кольором пера, поле — для наступної');
  await d.enter('x = ±2');
  var a = d.made()[0].a, b = d.made()[1].a;
  ok(b[0] === a[0] && b[1] >= a[3] && b[1] < a[3] + 30, 'друга — рядком під першою');
  d.b.undo();
  same(d.made().length, 1, 'крок назад прибирає лише другу');
  d.write('y = x'); D.key(d.field(), 'Enter'); D.key(d.field(), 'Enter'); await cab.settle(); await cab.settle();
  same(d.made().length, 2, 'двічі Enter — одна формула');
  d.b.undo();
  await d.enter('   ');
  same(d.made().length, 1, 'порожнє не ставить нічого');
});

scenario('Місце зайняте — формула стає нижче, а не поверх', async function () {
  var d = desk();
  await d.open();
  d.b.items().push({ t: 'r', id: 'r', a: [0, 0, 900, 400], c: '#000', w: 2 });
  await d.enter('a+b');
  ok(d.made()[0].a[1] >= 400, 'під зайнятим: ' + d.made()[0].a);
});

scenario('Виділили формулу — правиться на місці', async function () {
  var d = desk(), sent = [];
  await d.open();
  await d.enter('x^2');
  var it = d.made()[0];
  d.w.V.redrawTx = function (item, tx) { sent.push([item === it, tx.src, tx.blocks[0].tex].join()); };
  d.b.setSelection([it]);
  same(d.field().value, 'x^2', 'те, що набрано, — у полі');
  await d.enter('x^3');
  same([sent.join(), d.made().length].join('|'), 'true,x^3,x^{3}|1', 'та сама формула, а не друга');
  d.b.clearSelection(); d.w.V.boardActions['board-formula'](); await d.open();
  same(d.field().value, '', 'нічого не виділено — поле порожнє');
  d.w.V.boardActions['board-formula']();
  d.b.setSelection([it]);
  d.w.V.boardActions['board-tx-edit']();
  same([d.f.hidden, d.field().value].join(), 'false,x^2', '«Поправити» відкриває ту саму панель');
});

scenario('База: знайти словом і поставити одним дотиком', async function () {
  var d = desk();
  await d.open();
  same(d.rows().length, 0, 'поки нічого не шукаємо — самі розділи');
  D.click(D.button(d.f, 'Степені'));
  same(d.rows()[0], 'pow-def', 'розділ розгорнувся');
  d.write('дискримінанта');
  ok(d.rows().length > 0 && d.f.querySelector('[data-fput]').hidden, 'слово — це пошук: ' + d.rows().join());
  D.key(d.field(), 'Enter'); await cab.settle(); await cab.settle();
  same(d.made().length, 1, 'Enter — перша зі знайдених уже на дошці');
  D.click(D.button(d.f, 'Степені'));
  if (!d.rows().length) D.click(D.button(d.f, 'Степені'));
  D.click(d.f.querySelector('[data-fbtn="pow-mul"]')); await cab.settle(); await cab.settle();
  same(d.drawn[1], 'a^m \\cdot a^n = a^{m+n} ' + d.b.color, 'дотик — на дошці');
  d.write('абракадабра');
  ok(/немає/.test(d.f.querySelector('[data-fbase]').textContent), 'не знайшли — кажемо');
});

scenario('Немає звʼязку — кажемо, набране лишається', async function () {
  var d = desk(), said = [];
  await d.open();
  d.offline = true;
  d.w.screen.U.toast = function (s) { said.push(s); };
  await d.enter('x^2');
  same([d.made().length, d.field().value, said.length].join(), '0,x^2,1', 'на дошці нічого, у полі — все');
  d.offline = false;
  await d.enter('x^2');
  same(d.made().length, 1, 'друга спроба вдалась');
});

scenario('Перейшли на інший слайд, поки малювалось, — туди вона не падає', async function () {
  var d = desk();
  await d.open();
  D.type(d.field(), 'x^2'); D.key(d.field(), 'Enter');
  d.w.V.boardActions['board-slide-add']();
  await cab.settle(); await cab.settle();
  same(d.made().length, 0, 'новий слайд чистий');
});

scenario('Кнопки: курсор — усередині дужок, вставка — де стояли', async function () {
  var d = desk();
  await d.open();
  d.field().setSelectionRange(0, 0);
  D.click(D.button(d.f, '√'));
  same([d.field().value, d.field().selectionStart].join(), '√(),2', 'курсор — під коренем');
  D.click(D.button(d.f, 'π'));
  same(d.field().value, '√(π)', 'і наступне — туди ж');
});

scenario('Пошук: закінчення не заважають, запис — теж шукається, назва — перша', function () {
  var x = desk().w.screen;
  x.App.need('formulas');
  function first(q) { return (x.FormulaSearch.find(x.FORMULAS, q)[0] || {}).t || ''; }
  ok(/дискримінант|Корені/i.test(first('дискримінанта')), 'дискримінанта → ' + first('дискримінанта'));
  ok(/синус суми/i.test(first('синуса суми')), 'синуса суми → ' + first('синуса суми'));
  ok(/квадратів/i.test(first('a^2-b^2')), 'a^2-b^2 → ' + first('a^2-b^2'));
  ok(/Герон/i.test(first('герона')), 'герона → ' + first('герона'));
  same(x.FormulaSearch.find(x.FORMULAS, 'Σ_(k=1)^n k = n(n+1)/2').filter(function (it) { return /sin/.test(it.t); }).length, 0, 'окремі літери — не слова');
  same(x.FormulaSearch.find({ sections: [], items: [{ t: 'Площа', w: 'за формулою Герона' }, { t: 'Формула Герона' }] }, 'герон')[0].t, 'Формула Герона', 'у назві — вище, ніж в умові');
  same(x.FormulaSearch.find(x.FORMULAS, '  ').length, 0, 'порожнє — нічого');
});

cab.run();
