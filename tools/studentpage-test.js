/* Сторінка учня: що написано під дошкою (конспект, матеріали, домашнє) і в розкладі.

   Запуск:  node tools/studentpage-test.js

   Справжні share.html, share/engine/frac.js і share/engine/student.js; підставні лише сервер і сама вкладка.
   Дошка — board-test.js, надсилання — share-test.js. */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var ROOT = path.join(__dirname, '..');
function src(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

/** Що читає людина: дріб — [чисельник|знаменник], межа елементів — ¦. */
function plain(html) {
  return html.replace(/<span class="mf-frac"><span class="mf-num">(.*?)<\/span><span class="mf-den">(.*?)<\/span><\/span>/g, '[$1|$2]').replace(/<[^>]*>/g, '¦').replace(/¦+/g, '¦');
}

/** Сторінка: files — які файли рушія вона встигла завантажити. Повертає розділи: ключ → те, що читає учень. */
function read(meta, canWrite, files) {
  var w = {};
  w.window = w;
  vm.createContext(w);
  files.forEach(function (f) { vm.runInContext(src('share/engine/' + f + '.js'), w, { filename: f }); });
  var said = {};
  w.StudentBoard.sections(meta, canWrite).forEach(function (s) {
    said[s.key] = plain(s.html);
    said[s.key + ' разом'] = s.n;
  });
  return said;
}
function has(text, parts, m) { ok(parts.every(function (p) { return text.indexOf(p) >= 0; }), m + ': ' + text.replace(/\n/g, '⏎')); }

var LESSON = {
  notes: 'Повторили 1/2 + 1/3.\nШвидкість 60 км/год <script>',
  materials: [{ title: 'Парабола: x = -b/2a', note: 'Дивись 05/12', rules: [{ title: 'Половина: 1/2 бази', f: '<b>готова формула</b>', ex: '' }], files: [{ url: 'https://x/a.pdf', name: '1/2 частина.pdf' }], url: 'https://x/1/2' }],
  homework: [{ id: 'h1', title: 'Обчислити 2/3 : 1/4', desc: 'Задачі 5/6 і (a + b)/2', due: '05/12', feedback: 'У 2-й — 3/4, а не 4/3', photos: ['k'], sent: 1 }],
  images: { k: 'https://x/k.jpg' }
};

console.log('\n• Дріб — з горизонтальною рискою, хоч де його написав репетитор');
var p = read(LESSON, true, ['frac', 'student']);
has(p.notes, ['Повторили [1|2] + [1|3].\nШвидкість 60 км/год &lt;script&gt;'], 'конспект: одиниці — як були, чужі теги не проходять');
has(p.mats, ['Парабола: x = -[b|2a]', 'Дивись 05/12', 'Половина: [1|2] бази', 'готова формула', 'Відкрити посилання', '1/2 частина.pdf'], 'матеріали: дата й назва файлу — як були');
has(p.hw, ['Обчислити [2|3] : [1|4]', 'до 05/12', 'надіслано 1', '[a + b|2]', 'Відгук: У 2-й — [3|4], а не [4|3]', '+ Додати фото', 'Сфотографувати'], 'домашнє');
ok(p['mats разом'] === 1 && p['hw разом'] === 1 && !p['notes разом'], 'скільки їх — на кнопці розділу');

console.log('\n• Чого немає');
ok(Object.keys(read({}, true, ['frac', 'student'])).length === 0, 'порожній урок — жодного розділу');
ok(read(LESSON, false, ['frac', 'student']).hw.indexOf('Додати фото') < 0, 'лише для перегляду — без кнопок «Додати фото»');

/* Мить викладки: сторінка ще стара й про frac.js не знає, а student.js уже новий. */
has(read(LESSON, true, ['student']).notes, ['Повторили 1/2 + 1/3.', '&lt;script&gt;'], 'без frac.js текст рядком, а не порожня сторінка');

/** Розклад учня (share.html#portal:…): data — що відповів сервер; net — чи дійде frac.js. Повертає, що на екрані до нього й після. */
function schedule(data, net) {
  var boxes = {}, scripts = [], w = { console: console, setTimeout: function () {}, addEventListener: function () {}, location: { hash: '#portal:0123456789abcdef' },
    sessionStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} } };
  function el() { return { style: {}, innerHTML: '', addEventListener: function () {}, appendChild: function (s) { if (s.src) scripts.push(s); }, remove: function () {} }; }
  w.window = w;
  w.document = { getElementById: function (id) { return (boxes[id] = boxes[id] || el()); }, querySelector: el, createElement: el, head: el(), body: el() };
  w.fetch = function (url) {
    var rows = /portal_gate/.test(url) ? [{ needs_pin: false }] : [{ rev: 1, data: JSON.stringify(data) }];
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(rows); } });
  };
  vm.createContext(w);
  vm.runInContext(/<script>([\s\S]*)<\/script>/.exec(src('share.html'))[1], w, { filename: 'share.html' });
  return new Promise(function (r) { setTimeout(r, 5); }).then(function () {
    var before = plain(boxes.portal.innerHTML);
    scripts.forEach(function (s) {
      if (net) { vm.runInContext(src(s.src.split('?')[0]), w); s.onload(); } else s.onerror();
    });
    return new Promise(function (r) { setTimeout(r, 5); }).then(function () { return { before: before, after: plain(boxes.portal.innerHTML), asked: scripts.map(function (s) { return s.src; }).join() }; });
  });
}

/** Сторінка уроку (share.html#<репетитор>/<код>): data — що лежить за посиланням, o.board — чи є на сервері жива дошка.
    Повертає, куди вона перейшла, що показала сама і чи запустила дошку. */
function lesson(data, o) {
  var out = { went: '', shown: '', started: false }, boxes = {}, w = { console: { warn: function () {} }, setTimeout: function () {}, addEventListener: function () {},
    location: { hash: '#uid/0123456789abcdef', replace: function (to) { out.went = to; } },
    sessionStorage: { getItem: function () { return null; } }, localStorage: { getItem: function () { return null; } },
    WebSocket: function () {}, StudentBoard: { start: function () { out.started = true; } } };
  function el() { return { style: {}, innerHTML: '', addEventListener: function () {}, setAttribute: function () {}, remove: function () {}, appendChild: function (s) { if (s.src) s.onload(); } }; }
  w.window = w;
  w.document = { getElementById: function (id) { return (boxes[id] = boxes[id] || el()); }, querySelector: el, createElement: el, addEventListener: function () {}, head: el(), body: el() };
  w.fetch = function (url) {
    var rows = /share_board$/.test(url) ? (o && o.board ? [{ data: { slides: [] } }] : []) : /share_read$/.test(url) ? [{ rev: 1, data: data }] : [];
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(rows); } });
  };
  vm.createContext(w);
  vm.runInContext(/<script>([\s\S]*)<\/script>/.exec(src('share.html'))[1], w, { filename: 'share.html' });
  return new Promise(function (r) { setTimeout(r, 10); }).then(function () { out.shown = boxes.frame.srcdoc || ''; return out; });
}

/** Дошка учня: з якого слайда вона відкривається. slides — [номер, коли писали (мс), хто]; saved — де учень був востаннє на цьому пристрої. */
function opensAt(slides, saved) {
  var boxes = {}, w = { console: console, setTimeout: function () {}, setInterval: function () {}, addEventListener: function () {},
    localStorage: { getItem: function (k) { return /view/.test(k) ? saved || null : null; }, setItem: function () {} } };
  function el() { return { style: {}, classList: { add: function () {}, remove: function () {}, toggle: function () {} }, addEventListener: function () {}, appendChild: function () {},
    querySelectorAll: function () { return []; }, setAttribute: function () {}, removeAttribute: function () {} }; }
  w.window = w;
  w.document = { getElementById: function (id) { return (boxes[id] = boxes[id] || el()); }, createElement: el, addEventListener: function () {}, head: el(), body: el() };
  w.Board = function () { return new Proxy({ cssW: 800, cssH: 600, scale: 1 }, { get: function (o, k) { return k in o ? o[k] : function () {}; }, set: function (o, k, v) { o[k] = v; return true; } }); };
  vm.createContext(w);
  ['frac', 'ops', 'student'].forEach(function (f) { vm.runInContext(src('share/engine/' + f + '.js'), w, { filename: f }); });
  var data = { slides: slides.map(function (s) {
    return { id: s[0], title: s[0], items: s[1] ? [{ id: 'it_' + s[1].toString(36) + 'abcde', t: 'p', by: s[2] }] : [], hidden: s[3] };
  }) };
  return w.StudentBoard.start({ token: 'код', uid: 'uid', API: '', root: el(), live: { connect: function () {}, alive: function () { return true; } }, meta: {},
    row: { can_write: false, data: data, since: 0 },
    rpc: function () { return Promise.resolve({ ok: true, json: function () { return Promise.resolve([]); } }); } })
    .then(function () { return boxes['sb-pos'].textContent; });
}

(async function () {
  /* 23.12: давні дошки лягли слайдами перед теперішніми — новий телефон не має відкривати липневий урок. */
  console.log('\n• З якого слайда відкривається дошка в учня');
  var JULY = Date.UTC(2026, 6, 30), DEC = Date.UTC(2026, 11, 19);
  var slides = [['липень', JULY], ['грудень', DEC], ['сховане', DEC + 9, undefined, 1], ['серпень', JULY + 9], ['учень писав пізніше', DEC + 5, 'student']];
  ok(await opensAt(slides) === '2 / 4', 'уперше на цьому пристрої — де репетитор писав востаннє: ' + await opensAt(slides));
  ok(await opensAt(slides, 'липень') === '1 / 4', 'був тут — де був: ' + await opensAt(slides, 'липень'));
  ok(await opensAt(slides, 'стертий') === '2 / 4', 'той слайд стерли — як уперше: ' + await opensAt(slides, 'стертий'));
  ok(await opensAt([['а'], ['б']]) === '1 / 2', 'ще нічого не написано — перший');

  console.log('\n• Розклад учня: теми, конспекти й матеріали');
  var DATA = { student: 'Марія', lessons: [{ date: new Date().toISOString(), status: 'planned', topic: 'Функція y = k/x', notes: 'Взяти 1/2 зошита, 60 км/год' }], materials: [{ title: 'Таблиця: sin α/2', note: '3/4 сторінки <b>', files: [{ url: 'https://x/a.pdf', name: '1/2.pdf' }] }] };
  var on = await schedule(DATA, true);
  has(on.after, ['¦Функція y = [k|x]¦', 'Взяти [1|2] зошита, 60 км/год', 'Таблиця: sin [α|2]', '[3|4] сторінки &lt;b&gt;', '¦1/2.pdf¦'], 'дріб — з рискою; одиниці й назва файлу — як були');
  has(on.before, ['¦Функція y = k/x¦'], 'розклад не чекає на frac.js: спершу текст рядком');
  ok(on.asked === 'share/engine/frac.js?v=' + /ENGINE_V = (\d+)/.exec(src('share.html'))[1], 'файл — із номером версії: ' + on.asked);
  has((await schedule(DATA, false)).after, ['¦Функція y = k/x¦', 'Марія'], 'frac.js не дійшов — розклад однаково на місці');

  /* 23.12: у кожного учня дошка одна. За давнім посиланням — вона ж, а не стара копія. */
  console.log('\n• Давнє посилання веде на дошку учня');
  var to = await lesson('{"moved":"fedcba9876543210"}');
  ok(to.went === '#uid/fedcba9876543210' && !to.shown && !to.started, 'перейшли на нове посилання, старого не показали: ' + JSON.stringify(to));
  to = await lesson('{"moved":"fedcba9876543210"}', { board: true });
  ok(to.went === '#uid/fedcba9876543210' && !to.started, 'і коли стара дошка жива — теж: ' + JSON.stringify(to));
  to = await lesson('{"moved":"javascript:alert(1)"}', { board: true });
  ok(!to.went, 'не код уроку — нікуди не йдемо');
  to = await lesson('<html><title>Урок</title></html>');
  ok(!to.went && /Урок/.test(to.shown), 'звичайна сторінка показана, як завжди');

  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
})();
