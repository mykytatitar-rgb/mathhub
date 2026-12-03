/* Файли з компʼютера — одразу матеріалами учня (F.addFiles).

   Запуск:  node tools/matfiles-test.js

   Справжні utils.js, store.js, components.js і forms.js; сховище файлів
   (ImgStore) — підставне, з вмістом у памʼяті. Перевіряємо те, що бачить
   репетитор: який матеріал зʼявився, за ким закріплений, чи не лягла друга
   копія того самого файлу й що сказано про файл, який не додався. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var MB = 1048576;
var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  ok(a === b, m + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}

function world(opts) {
  opts = opts || {};
  var ls = {}, toasts = [], bytes = {}, fetched = [];
  var el = function () {
    return { appendChild: function () {}, remove: function () {}, style: {}, setAttribute: function () {} };
  };
  var ctx = {
    console: { log: console.log, warn: function () {}, info: function () {}, error: console.error },
    setTimeout: function () { return 0; }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    Promise: Promise, JSON: JSON, Math: Math, Date: Date, Object: Object, Array: Array,
    String: String, Number: Number, RegExp: RegExp, Error: Error, Intl: Intl, Uint8Array: Uint8Array,
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i] || null; },
      get length() { return Object.keys(ls).length; }
    },
    navigator: { onLine: true },
    document: {
      addEventListener: function () {}, querySelector: function () { return null; },
      getElementById: el, createElement: el
    },
    addEventListener: function () {},
    // touch — телефон (палець); narrow — вузьке вікно на компʼютері
    matchMedia: function (q) {
      return { matches: !!(opts.touch && /coarse/.test(q)) || !!((opts.touch || opts.narrow) && /max-width/.test(q)) };
    },
    icon: function () { return ''; },
    ImgStore: {
      available: function () { return !opts.noStore; },
      put: function (k, f) {
        if (opts.full && opts.full(f)) return Promise.reject(new Error('QuotaExceededError'));
        bytes[k] = f;
        return Promise.resolve(k);
      },
      getLocal: function (k) { return Promise.resolve(bytes[k] || null); },
      // звичайний get тягне з сервера те, чого тут немає (cloudimages.js)
      get: function (k) { fetched.push(k); return Promise.resolve(bytes[k] || null); }
    }
  };
  ctx.window = ctx;
  ctx.RecSync = { mark: function () {}, markDeleted: function () {}, KINDS: [] };
  vm.createContext(ctx);
  ['utils', 'store', 'components', 'forms'].forEach(function (n) {
    vm.runInContext(src('assets/js/' + n + '.js'), ctx, { filename: n + '.js' });
  });
  ctx.S.load();
  ctx.S.db().materials.length = 0;
  ctx.U.toast = function (t, kind) { toasts.push((kind || '') + ': ' + t); };
  var st = ctx.S.add('students', { name: 'Родрік', grade: '9 клас', price: 500, schedule: [] });
  return {
    S: ctx.S, F: ctx.F, st: st, toasts: toasts, bytes: bytes, fetched: fetched,
    mats: function () { return ctx.S.db().materials; },
    stored: function () { return Object.keys(bytes).length; }
  };
}

function pdf(name, text) { return new File([text], name, { type: 'application/pdf' }); }
function titles(list) { return list.map(function (m) { return m.title; }).join(', '); }

var tests = [];
function scenario(name, fn) { tests.push([name, fn]); }

scenario('Вибрав файли — вони вже в учня, без форми й повідомлень', function () {
  var w = world();
  return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені'), pdf('Картка.pdf', 'дроби')], w.st.id).then(function (added) {
    same(titles(added), 'Тиждень 3, Картка', 'обидва додано, у порядку вибору');
    var g = w.S.materialGroups([], w.st.id)[0];
    same(g.title + ': ' + titles(g.items), 'Закріплено за учнем · Родрік: Тиждень 3, Картка', 'у вікні «Матеріали» — у групі учня');
    var f = added[0].files[0];
    ok(f.name === 'Тиждень 3.pdf' && f.type === 'application/pdf' && f.size > 0, 'імʼя, тип і розмір файлу записані');
    ok(!!w.bytes[f.key], 'сам файл — у сховищі браузера');
    ok(added.every(function (m) { return m.local; }), 'лише на компʼютері');
    same(w.toasts.length, 0, 'жодних повідомлень');
  });
});

scenario('Той самий файл ще раз — не дубль', function () {
  var w = world(), other = w.S.add('students', { name: 'Аня', price: 500, schedule: [] });
  var first;
  return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені')], w.st.id).then(function (a) {
    first = a[0];
    return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені')], w.st.id);
  }).then(function (a) {
    same(a[0].id, first.id, 'той самий матеріал');
    same(w.mats().length + '/' + w.stored(), '1/1', 'один матеріал і одна копія файлу');
    return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені')], other.id);
  }).then(function () {
    same(w.mats().length + '/' + w.stored(), '1/1', 'для іншого учня — теж без копії');
    same(w.S.get('materials', first.id).students.join(), w.st.id + ',' + other.id, 'закріплено за обома');
    return Promise.all([
      w.F.addFiles([pdf('Новий.pdf', 'x')], w.st.id), w.F.addFiles([pdf('Новий.pdf', 'x')], w.st.id)
    ]);
  }).then(function (r) {
    same(r[0][0].id, r[1][0].id, 'два додавання водночас — теж один матеріал');
  });
});

scenario('Те саме імʼя й розмір, але інший вміст — це інший файл', function () {
  var w = world();
  return w.F.addFiles([pdf('Тиждень 3.pdf', 'варіант А')], w.st.id).then(function () {
    return w.F.addFiles([pdf('Тиждень 3.pdf', 'варіант Б')], w.st.id);
  }).then(function (a) {
    same(w.mats().length + '/' + w.stored(), '2/2', 'окремий матеріал зі своїм файлом');
    return w.bytes[a[0].files[0].key].text();
  }).then(function (t) { same(t, 'варіант Б', 'відкриється саме новий'); });
});

scenario('Великий файл порівнюється до кінця, а не лише на початку', function () {
  var w = world();
  var a = new Uint8Array(9 * MB), b = new Uint8Array(9 * MB);
  b[9 * MB - 1] = 7;
  return w.F.addFiles([new File([a], 'Книга.pdf')], w.st.id).then(function () {
    return w.F.addFiles([new File([b], 'Книга.pdf')], w.st.id);
  }).then(function () {
    same(w.mats().length, 2, 'різниця в останньому байті — інший файл');
    return w.F.addFiles([new File([a], 'Книга.pdf')], w.st.id);
  }).then(function () { same(w.mats().length, 2, 'а однаковий — той самий'); });
});

scenario('Файл уже є в бібліотеці — закріплюється той матеріал, де він лежить', function () {
  var w = world();
  w.bytes.file_old = pdf('Алгебра.pdf', 'книга');
  var book = w.S.add('materials', { title: 'Мерзляк 7', type: 'file', topic: '7 клас', students: [],
    files: [{ key: 'file_old', name: 'Алгебра.pdf', size: w.bytes.file_old.size }, { key: 'file_g', name: 'Геометрія.pdf', size: 5 }] });
  return w.F.addFiles([pdf('Алгебра.pdf', 'книга')], w.st.id).then(function (a) {
    same(a[0].id, book.id, 'показано наявний матеріал');
    same(w.S.get('materials', book.id).students.join(), w.st.id, 'і закріплено за учнем');
    same(w.mats().length + '/' + w.stored(), '1/1', 'другої копії немає');
    ok(!book.local, 'звичайний матеріал таким і лишився');
  });
});

scenario('Копії на цьому пристрої немає — книжку заради порівняння не тягнемо', function () {
  var w = world();
  w.S.add('materials', { title: 'З телефона', type: 'file', topic: 'Загальне',
    files: [{ key: 'file_far', name: 'Фото.pdf', size: pdf('Фото.pdf', 'abc').size }] });
  return w.F.addFiles([pdf('Фото.pdf', 'abc')], w.st.id).then(function (a) {
    same(w.fetched.length, 0, 'до сервера не зверталися');
    ok(a[0] && a[0].title === 'Фото' && w.mats().length === 2, 'файл додано окремо');
  });
});

scenario('Файл «лише на компʼютері» зник із браузера (чи це інший компʼютер) — доданий ще раз, стає на місце', function () {
  var w = world(), first, key;
  return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені')], w.st.id).then(function (a) {
    first = a[0];
    key = first.files[0].key;
    delete w.bytes[key];
    return w.F.addFiles([pdf('Тиждень 3.pdf', 'корені')], w.st.id);
  }).then(function (a) {
    same(a[0].id, first.id, 'той самий матеріал');
    same(w.mats().length, 1, 'без двійника');
    ok(!!w.bytes[key], 'і файл знову відкривається');
    same(w.fetched.length, 0, 'до сервера не зверталися');
  });
});

scenario('Що не додалося — сказано поіменно, решта додана', function () {
  var w = world({ full: function (f) { return f.name === 'Не влізло.pdf'; } });
  var huge = { name: 'Відео.mp4', size: 350 * MB, type: 'video/mp4' };
  return w.F.addFiles([huge, pdf('Не влізло.pdf', 'x'), pdf('Добрий.pdf', 'y')], w.st.id).then(function (a) {
    same(titles(a), 'Відео, Добрий', 'добрі файли на місці, і 350-мегабайтний теж');
    same(w.mats().length, 2, 'матеріалів без файлу не лишилось');
    ok(w.toasts.length && w.toasts.every(function (t) { return /^err: /.test(t); }), 'лише повідомлення про невдачу');
    var all = w.toasts.join(' | ');
    ok(all.indexOf('Відео') < 0 && all.indexOf('«Не влізло.pdf» (на диску не вистачає місця)') >= 0, 'названо той, що не вліз, з причиною (' + all + ')');
  });
});

scenario('Браузер не дає зберігати файли', function () {
  var w = world({ noStore: true });
  return w.F.addFiles([pdf('А.pdf', 'x')], w.st.id).then(function (a) {
    same(a.length + '/' + w.mats().length, '0/0', 'нічого не додано');
    ok(/^err: /.test(w.toasts[0] || ''), 'і про це сказано');
  });
});

scenario('З телефона — звичайний матеріал: інакше на компʼютер він не потрапив би', function () {
  var w = world({ touch: true });
  return w.F.addFiles([pdf('А.pdf', 'x')], w.st.id).then(function (a) {
    ok(!a[0].local, 'не «лише тут»');
    ok(w.S.serverImageKeys().indexOf(a[0].files[0].key) >= 0, 'іде на сервер');
  });
});

scenario('Вузьке вікно на компʼютері — це все одно компʼютер', function () {
  var w = world({ narrow: true });
  return w.F.addFiles([pdf('А.pdf', 'x')], w.st.id).then(function (a) {
    ok(a[0].local, 'файл лишається на компʼютері');
  });
});

scenario('Дошка власної справи — без учня', function () {
  var w = world();
  return w.F.addFiles([pdf('А.pdf', 'x')], null).then(function (a) {
    same((a[0].students || []).length, 0, 'ні за ким не закріплено');
    same(w.S.materialGroups([], null).map(function (g) { return g.title; }).join(), 'Загальне', 'лежить у «Загальному»');
  });
});

tests.reduce(function (chain, t) {
  return chain.then(function () {
    console.log('\n• ' + t[0]);
    return Promise.resolve().then(t[1]).catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
  });
}, Promise.resolve()).then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
