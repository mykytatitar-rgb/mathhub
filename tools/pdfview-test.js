// Переглядач PDF з копії на цьому пристрої.  node tools/pdfview-test.js
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var SRC = fs.readFileSync(path.join(__dirname, '../assets/js/pdfview.js'), 'utf8');

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

var win = {};
vm.runInNewContext(SRC, { window: win, Math: Math });
var V = win.PdfView;

console.log('• Адреса переглядача');
var h = V.hash('file_ab12', 'Математика_5кл & тиждень #2.pdf');
ok(h.indexOf('#') === 0, 'усе — після #: назва файлу на сервер не їде');
var q = V.parseHash(h);
ok(q.k === 'file_ab12' && q.n === 'Математика_5кл & тиждень #2.pdf', 'ключ і назва повертаються як були');
ok(V.parseHash('').k === undefined, 'порожня адреса — без ключа');
ok(V.parseHash(V.hash('k', 'Алгебра.pdf', 9)).p === '9' && V.hash('k', 'Алгебра.pdf').indexOf('p=') < 0, 'сторінка — лише коли її назвали');

console.log('• Масштаб');
ok(V.fitScale(600, 1400) === 1.5, 'широке вікно — сторінка на всю ширину, але не більше ×1.5');
ok(Math.abs(V.fitScale(600, 400) - (400 - 32) / 600) < 1e-9, 'вузьке (телефон) — вміщається з полями');
ok(V.fitScale(600, 10) === 0.25, 'не дрібніше чверті');
ok(V.zoomStep(1, 1) > 1 && V.zoomStep(1, -1) < 1, 'плюс більшає, мінус меншає');
ok(V.zoomStep(4, 1) === 4 && V.zoomStep(0.25, -1) === 0.25, 'межі ×0.25 … ×4');

console.log('• Перейти на сторінку');
ok(V.pageOf('120', 575) === 120, 'число — та сторінка');
ok(V.pageOf(' 7 ', 575) === 7, 'пробіли не заважають');
ok(V.pageOf('900', 575) === 575, 'більше за кількість — остання');
ok(V.pageOf('0', 575) === 1, 'нуль — перша');
ok(V.pageOf('abc', 575) === null && V.pageOf('', 575) === null, 'не число — нікуди не йдемо');

console.log('• Зміст із тексту книжки (коли закладок у PDF немає)');
// Як у Мерзляка: колонтитул «§ 1. …» на парних, «N. Пункт» на непарних,
// вправи «24. …» — по разу, наприкінці сторінка «Зміст».
function book() {
  var p = [];
  for (var i = 0; i < 40; i++) p.push(['текст сторінки']);
  p[6] = ['§ 1', 'Алгебраїчні вирази'];                       // с. 7 — титул параграфа
  [8, 10, 12, 14, 16, 18, 20, 22].forEach(function (n) { p[n - 1] = ['§ 1. Алгебраїчні вирази. Рівняння', String(n)]; });
  [9, 11, 13].forEach(function (n) { p[n - 1] = ['1. Вступ до алгебри', 'Розглянемо…']; });
  p[13] = ['§ 1. Алгебраїчні вирази. Рівняння', '24. На скільки відсотків збільшиться число?', '25. Відомо, що a і b'];
  [15, 17, 19].forEach(function (n) { p[n - 1] = ['2. Лінійне   рівняння з однією змінною']; });
  p[20] = ['2. Лінійне рівняння з однією', 'змінною'];          // перенесений рядок
  [24, 26, 28].forEach(function (n) { p[n - 1] = ['§ 2. Функції', '1. Обчисліть:']; }); // «1. Обчисліть» — у тесті
  [25, 27].forEach(function (n) { p[n - 1] = ['3. Зв’язки між величинами. Функція']; });
  p[29] = ['1. Обчисліть:'];
  p[37] = ['Зміст', '§ 1. Алгебраїчні вирази. Рівняння', '1. Вступ до алгебри',
    '2. Лінійне рівняння з однією змінною', '§ 2. Функції', '3. Зв’язки між величинами. Функція'];
  return p;
}
var hs = V.headings(book());
var titles = hs.map(function (x) { return x.page + ' ' + x.level + ' ' + x.title; });
ok(titles.length === 5, 'п’ять пунктів: два параграфи й три пункти — ' + JSON.stringify(titles));
ok(titles[0] === '7 0 § 1. Алгебраїчні вирази. Рівняння', 'параграф — з титульної сторінки, повна назва з колонтитула');
ok(titles[1] === '9 1 1. Вступ до алгебри', 'пункт — де вперше з’явився, на рівень глибше');
ok(titles[2] === '15 1 2. Лінійне рівняння з однією змінною', 'пробіли вирівняні, перенесений рядок не дублює');
ok(titles[3] === '24 0 § 2. Функції' && titles[4] === '25 1 3. Зв’язки між величинами. Функція', 'другий параграф і його пункт');
ok(!titles.some(function (t) { return /24\. На скільки|Обчисліть/.test(t); }), 'вправи й завдання тестів — не зміст');
ok(V.headings([['текст'], [], ['ще текст']]).length === 0, 'без заголовків — порожньо');
// pdf.js дописує номер сторінки в рядок колонтитула: «…змінною6», «1. Вступ 7», «8 § 1. …»
var numbered = book().map(function (lines, i) {
  return lines.map(function (l, j) {
    if (j || !/^(§ 1\.|\d\. |§ 2\.)/.test(l)) return l;
    return i % 2 ? l + String(i + 1) : (i % 4 ? (i + 1) + ' ' + l : l + ' ' + (i + 1));
  });
});
ok(JSON.stringify(V.headings(numbered).map(function (x) { return x.page + ' ' + x.title; })) ===
   JSON.stringify(V.headings(book()).map(function (x) { return x.page + ' ' + x.title; })),
   'номер сторінки в колонтитулі не заважає — ' + JSON.stringify(V.headings(numbered).map(function (x) { return x.page + ' ' + x.title; })));
ok(V.headings([['§ 1'], ['Chapter 2']]).map(function (x) { return x.title; }).join('|') === '§ 1|Chapter 2',
   '«§ 1», «Chapter 2» без назви не обрізаються');
var en = [];
for (var k = 0; k < 12; k++) en.push(['body']);
en[1] = ['Chapter 1', 'Functions']; en[6] = ['Chapter 2', 'Sequences'];
hs = V.headings(en);
ok(hs.length === 2 && hs[0].page === 2 && hs[1].title === 'Chapter 2', 'англійські «Chapter N» — навіть по разу');

console.log('• Рядки з тексту pdf.js');
function it(str, x, y, w, eol) { return { str: str, transform: [1, 0, 0, 1, x, y], width: w, hasEOL: !!eol }; }
var lines = V.linesOf({ items: [
  it('171', 40, 578, 18), it('19.', 120, 579, 14), it(' ', 134, 579, 3), it('Застосування способів', 137, 579, 200),
  it('', 0, 540, 0, true), it('Розв’язання', 40, 540, 60), it('. Маємо:', 100, 540, 40, true),
  { type: 'beginMarkedContent' }, it('2)', 40, 500, 10)
] });
ok(JSON.stringify(lines) === JSON.stringify(['171 19. Застосування способів', 'Розв’язання. Маємо:', '2)']),
   'номер сторінки окремим словом, шматки впритул — разом, новий рядок за висотою — ' + JSON.stringify(lines));
ok(V.linesOf({ items: [it('173', 400, 578, 18), it('19.', 60, 579, 14), it(' Застосування', 74, 579, 90)] })[0] === '173 19. Застосування',
   'номер справа, але в потоці перший — теж окремим словом');
ok(V.headings([lines, lines]).length === 1 && V.headings([lines, lines])[0].title === '19. Застосування способів',
   'такий колонтитул стає пунктом змісту');

console.log('• Свої закладки (скан без тексту)');
var m = V.addMark([], 40, ' § 3 Функції ');
m = V.addMark(m, 12, '§ 1');
ok(m.length === 2 && m[0].p === 12 && m[1].t === '§ 3 Функції', 'за порядком сторінок, назва без зайвих пробілів');
m = V.addMark(m, 40, '§ 3. Функції');
ok(m.length === 2 && m[1].t === '§ 3. Функції', 'та сама сторінка — назва замінюється, не дублюється');
ok(V.addMark(m, 50, '   ')[2].t === 'Сторінка 50', 'без назви — «Сторінка N»');
ok(V.removeMark(m, 12).length === 1 && m.length === 2, 'видалення — новий список, старий не чіпаємо');

/* Сама сторінка переглядача: 200 аркушів по 800 px, вікно — 700. */
function open(hash) {
  var els = {}, w = { drawn: [], y: 0 }, sheets = 0;
  function el(tag) {
    var e = { tag: tag, style: {}, attrs: {}, kids: [], offsetHeight: 50, offsetTop: 0, value: '', className: '',
      setAttribute: function (k, v) { e.attrs[k] = v; }, getAttribute: function (k) { return e.attrs[k]; }, addEventListener: function () {}, remove: function () {}, blur: function () {},
      appendChild: function (c) { e.kids.push(c); if (c.className === 'pv-sheet') c.offsetTop = 60 + 800 * sheets++; return c; },
      getContext: function () { return { fillRect: function () {} }; } };
    return e;
  }
  var doc = { getElementById: function (id) { return els[id] = els[id] || el('div'); }, createElement: el, querySelector: function () { return el('div'); },
    addEventListener: function () {}, body: el('body'), documentElement: { clientWidth: 1200 } };
  var ctx = { Math: Math, console: console, setTimeout: function () {}, clearTimeout: function () {}, document: doc, location: { hash: hash }, innerHeight: 700, innerWidth: 1200, scrollY: 0,
    addEventListener: function () {}, scrollTo: function (x, y) { ctx.scrollY = w.y = y; },
    IntersectionObserver: function (fn) { this.disconnect = function () {}; this.observe = function (e) { if (Math.abs(e.offsetTop - ctx.scrollY) < 1200) fn([{ isIntersecting: true, target: e }]); }; },
    ImgStore: { get: function () { return Promise.resolve({ size: 1, slice: function () {} }); } },
    pdfjsLib: { GlobalWorkerOptions: {}, PDFDataRangeTransport: function () {}, getDocument: function () { return { promise: Promise.resolve({ numPages: 200, getOutline: function () { return Promise.resolve([]); },
      getPage: function (n) { return Promise.resolve({ getViewport: function (o) { return { width: 600 * o.scale, height: 800 * o.scale }; }, render: function () { w.drawn.push(n); return { promise: Promise.resolve() }; } }); } }) }; } } };
  ctx.window = ctx;
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  w.num = function () { return els['pv-num'].value; };
  return new Promise(function (r) { setTimeout(function () { r(w); }, 30); });
}

(async function () {
  console.log('• Відкрити одразу на сторінці');
  var a = await open('#k=x&n=y&p=120');
  ok(a.num() === '120' && a.y === 60 + 800 * 119 - 58, 'p=120 — книжка на 120-й: ' + a.num() + ', ' + a.y);
  ok(a.drawn.length && a.drawn.every(function (n) { return n > 115 && n < 125; }), 'і малює лише те, що довкола: ' + a.drawn);
  a = await open('#k=x&n=y');
  ok(a.num() === '1' && a.y === 0, 'без сторінки — з початку');
  a = await open('#k=x&n=y&p=999');
  ok(a.num() === '200', 'сторінки, якої немає, — остання');
  console.log('\n' + (fails ? '✗ ' + fails + ' з ' + (fails + passes) : '✓ усі ' + passes));
  process.exit(fails ? 1 : 0);
})();
