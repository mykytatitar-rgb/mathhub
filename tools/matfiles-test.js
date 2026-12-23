/* Файли з компʼютера — одразу матеріалами учня (F.addFiles).

   Запуск:  node tools/matfiles-test.js

   Справжні utils.js, store.js, components.js і forms.js; сховище файлів
   (ImgStore) — підставне, з вмістом у памʼяті. Перевіряємо те, що бачить
   репетитор: який матеріал зʼявився, за ким закріплений, чи не лягла друга
   копія того самого файлу, яке вікно про теку відкрилось і що сказано про
   файл, який не додався. */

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
  var ls = {}, toasts = [], bytes = {}, fetched = [], windows = [], w;
  /* Справжнє вікно (C.modal) на підставній сторінці. w.answer(вікно) — що
     людина з ним зробить; не сказано — сценарій падає, а не чекає вічно. */
  function shown(win) {
    windows.push(win);
    if (!w.answer) throw new Error('несподіване вікно «' + win.title + '»');
    Promise.resolve().then(function () { w.answer(win); });
  }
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
    document: require('./fakedom').page(shown),
    addEventListener: function () {},
    // touch — телефон (палець); narrow — вузьке вікно на компʼютері
    matchMedia: function (q) {
      return { matches: !!(opts.touch && /coarse/.test(q)) || !!((opts.touch || opts.narrow) && /max-width/.test(q)) };
    },
    icon: function () { return ''; },
    ImgStore: {
      available: function () { return !opts.noStore; },
      put: function (k, f) {
        var refused = opts.refuse && opts.refuse[f.name];      // імʼя файлу → помилка сховища
        if (refused) return Promise.reject(new Error(refused));
        bytes[k] = f;
        return Promise.resolve(k);
      },
      getLocal: function (k) { return Promise.resolve(bytes[k] || null); },
      keys: function () { return Promise.resolve(Object.keys(bytes)); },
      // звичайний get тягне з сервера те, чого тут немає (cloudimages.js)
      get: function (k) { fetched.push(k); return Promise.resolve(bytes[k] || null); }
    }
  };
  ctx.window = ctx;
  ctx.Blob = Blob; ctx.File = File;
  /* Тека матеріалів (matfolder.js): disk — підключена тека в памʼяті;
     noFolders — браузер без доступу до тек (не Chrome): matfolder.js є, вибору теки немає.
     telegram — ще й скринька бота з вікном «Від учнів» (tginbox.js, views-tg.js). */
  var fakefs = require('./fakefs'), disk = opts.disk ? fakefs.folder('Вектор') : null;
  if (disk) ctx.showDirectoryPicker = function () { return Promise.resolve(disk); };
  ctx.RecSync = { mark: function () {}, markDeleted: function () {}, KINDS: [] };
  ctx.V = {};
  vm.createContext(ctx);
  vm.runInContext(src('share/engine/frac.js'), ctx, { filename: 'frac.js' });
  (disk || opts.noFolders ? ['matfolder'] : []).concat(['utils', 'store', 'components', 'forms'],
    opts.telegram ? ['tginbox', 'views-tg'] : []).forEach(function (n) {
    vm.runInContext(src('assets/js/' + n + '.js'), ctx, { filename: n + '.js' });
  });
  ctx.S.load();
  ctx.S.db().materials.length = 0;
  ctx.U.toast = function (t, kind) { toasts.push((kind || '') + ': ' + t); };
  var st = ctx.S.add('students', { name: 'Родрік', grade: '9 клас', price: 500, schedule: [] });
  if (opts.telegram) ctx.S.db().tutor.tg = { token: 'токен', bot: 'bot' };
  var lostPaths = false;              // сховище шляхів мовчки не зберігає нових (w.losePaths)
  if (disk) {
    var kv = {};
    ctx.MatFolder.useStore({
      get: function (k) { return Promise.resolve(k in kv ? kv[k] : null); },
      set: function (k, v) { if (!(lostPaths && /^p:/.test(k))) kv[k] = v; return Promise.resolve(); },
      del: function (k) { delete kv[k]; return Promise.resolve(); }
    });
  }
  w = {
    S: ctx.S, F: ctx.F, C: ctx.C, st: st, toasts: toasts, bytes: bytes, fetched: fetched, disk: disk, MF: ctx.MatFolder,
    V: ctx.V, TG: ctx.TgInbox, windows: windows, answer: null,
    mats: function () { return ctx.S.db().materials; },
    stored: function () { return Object.keys(bytes).length; },
    losePaths: function () { lostPaths = true; },
    /* Після перезапуску Chrome: тека памʼятається, але її треба дозволити. */
    restart: function () { disk.perm = 'prompt'; },
    /* Теку на диску перенесли; у вікні вибору людина вкаже нове місце. */
    moveFolder: function () { disk = w.disk = fakefs.move(disk); },
    /* Матеріали, додані ще до теки: тоді файл лягав у сховище браузера. Так
       у Chrome більше не додається, але такі книжки в кабінеті є. */
    oldBooks: function (files, studentId) {
      return Promise.resolve(files.map(function (f, i) {
        var key = 'file_old' + i + '_' + f.name;
        bytes[key] = f;
        return ctx.S.addFileMaterial({ key: key, name: f.name, size: f.size, type: f.type }, studentId, true);
      }));
    }
  };
  return w;
}

/* Відповіді на вікно: натиснути кнопку з цим написом; закрити хрестиком; Esc. */
function press(label) { return function (win) { win.press(label); }; }
function cross(win) { win.cross(); }
function esc(win) { win.esc(); }
/* Які вікна бачила людина: «заголовок [кнопки]». */
function seen(w) { return w.windows.map(function (x) { return x.title + ' [' + x.buttons.join(', ') + ']'; }).join(' | '); }
/* Дати довершитись тому, що вікно чи форма запустили самі. */
function settle() { return new Promise(function (r) { setTimeout(r, 30); }); }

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
  var w = world({ refuse: { 'Не влізло.pdf': 'QuotaExceededError', 'Зник.pdf': 'NotReadableError' } });
  var huge = { name: 'Відео.mp4', size: 350 * MB, type: 'video/mp4' };
  return w.F.addFiles([huge, pdf('Не влізло.pdf', 'x'), pdf('Зник.pdf', 'z'), pdf('Добрий.pdf', 'y')], w.st.id).then(function (a) {
    same(titles(a), 'Відео, Добрий', 'добрі файли на місці, і 350-мегабайтний теж');
    same(w.mats().length, 2, 'матеріалів без файлу не лишилось');
    same(w.toasts.join(' | '), 'err: Не вдалося додати «Не влізло.pdf» (на диску не вистачає місця), «Зник.pdf»',
      'одне повідомлення, лише про невдалі; причина — де вона відома');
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

/* Тека на компʼютері (05.12): книжки в сховищі браузера не трималися,
   тепер кожен файл учня лягає копією в його теку. */
function onDisk(w, dir, name) { var d = w.disk.kids[dir]; return !!(d && d.kids[name]); }

scenario('Тека підключена — файл у теці учня, а не в сховищі браузера', function () {
  var w = world({ disk: true });
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('AA HL 2.pdf', 'книжка')], w.st.id);
  }).then(function (added) {
    ok(onDisk(w, 'Родрік', 'AA HL 2.pdf'), 'на диску: Вектор/Родрік/AA HL 2.pdf');
    same(w.stored(), 0, 'у сховище браузера не кладемо — там книжки й губились');
    ok(added[0].local, 'як і досі — «лише на компʼютері»');
    same(w.toasts.length, 0, 'жодних повідомлень');
  });
});

scenario('Той самий матеріал для іншого учня — копія і в його теку', function () {
  var w = world({ disk: true }), anya = w.S.add('students', { name: 'Аня', price: 500, schedule: [] });
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Картка.pdf', 'дроби')], w.st.id);
  }).then(function () {
    return w.F.addFiles([pdf('Картка.pdf', 'дроби')], anya.id);
  }).then(function () {
    same(w.mats().length, 1, 'матеріал один');
    ok(onDisk(w, 'Родрік', 'Картка.pdf') && onDisk(w, 'Аня', 'Картка.pdf'), 'на диску — в обох учнів');
  });
});

/* 12.12: після перезапуску Chrome тека чекає дозволу, і доданий файл тихо
   лягав у сховище браузера — книжка на гігабайт теж, а саме воно їх і
   губило. Рішення Микити: вікно з однією кнопкою, і файли — в теку. */
scenario('Тека чекає дозволу — одне вікно «Дозволити», і всі файли в теці учня, а не в браузері', function () {
  var w = world({ disk: true });
  return w.MF.connect().then(function () {
    w.restart();
    w.answer = press('Дозволити');
    return w.F.addFiles([pdf('Книга.pdf', 'книжка'), pdf('Картка.pdf', 'дроби')], w.st.id);
  }).then(function (added) {
    same(seen(w), 'Тека з файлами учнів чекає дозволу [Скасувати, Дозволити]', 'вікно — одне на всі файли');
    same(titles(added), 'Книга, Картка', 'обидва додано: вибирати їх удруге не треба');
    ok(onDisk(w, 'Родрік', 'Книга.pdf') && onDisk(w, 'Родрік', 'Картка.pdf'), 'на диску — в теці учня');
    same(w.stored(), 0, 'у сховищі браузера — нічого');
    ok(w.windows.length && !w.windows[0].isOpen(), 'вікно закрилось саме');
    same(w.toasts.length, 0, 'жодних повідомлень');
    return w.MF.read(added[0].files[0].key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'за ключем відкривається з теки');
  });
});

scenario('Теки ще не вибрано — вікно «Вибрати теку», і файли лягають у неї', function () {
  var w = world({ disk: true });
  w.answer = press('Вибрати теку');
  return Promise.all([
    w.F.addFiles([pdf('Тиждень.pdf', 'x')], w.st.id), w.F.addFiles([pdf('Картка.pdf', 'y')], w.st.id)
  ]).then(function (r) {
    same(seen(w), 'Виберіть теку для файлів учнів [Скасувати, Вибрати теку]', 'вікно одне, хоч додавань два');
    same(titles(r[0].concat(r[1])), 'Тиждень, Картка', 'обидва додано');
    ok(onDisk(w, 'Родрік', 'Тиждень.pdf') && onDisk(w, 'Родрік', 'Картка.pdf'), 'на диску — в теці учня');
    same(w.stored(), 0, 'у сховищі браузера — нічого');
  });
});

scenario('Вікно про теку закрили — нічого не додано й нікуди не записано, а додавати можна й далі', function () {
  var w = world({ disk: true });
  function closed(how, answer) {
    w.answer = answer;
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id).then(function (added) {
      same([added.length, w.mats().length, w.stored(), w.disk.writes].join('/'), '0/0/0/0',
        how + ' — ні матеріалу, ні файлу в браузері, ні на диску');
    });
  }
  return w.MF.connect().then(function () {
    w.restart();
    return closed('«Скасувати»', press('Скасувати'));
  }).then(function () { return closed('хрестик', cross); }).then(function () { return closed('Esc', esc); }).then(function () {
    same(w.windows.length + '/' + w.toasts.length, '3/0', 'щоразу питали, і без повідомлень: людина сама передумала');
    w.answer = press('Дозволити');
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (added) { same(titles(added), 'Книга', 'наступне додавання не застрягло'); });
});

scenario('Chrome теку не дозволив — вікно лишається; закрили — нічого не додано', function () {
  var w = world({ disk: true }), stays;
  return w.MF.connect().then(function () {
    w.restart();
    w.disk.requestPermission = function () { return Promise.resolve('denied'); };
    w.answer = function (win) {
      win.press('Дозволити');
      settle().then(function () { stays = win.isOpen(); win.cross(); });
    };
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (added) {
    same(stays, true, 'вікно лишилось: можна дозволити ще раз');
    same(added.length + '/' + w.stored(), '0/0', 'ні матеріалу, ні файлу в браузері');
  });
});

/* Та сама дірка другим шляхом: додана знову книжка лягала в сховище
   браузера під своїм старим ключем. */
scenario('Книжку стерли з теки, а тека чекає дозволу — додана знову, вона в теці за старим ключем', function () {
  var w = world({ disk: true }), key;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    delete w.disk.kids['Родрік'].kids['Книга.pdf'];
    w.restart();
    w.answer = press('Дозволити');
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function () {
    same(w.mats().length + '/' + w.stored(), '1/0', 'той самий матеріал, у браузер нічого');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається за старим ключем — з теки');
  });
});

/* Дозвіл Chrome переживає саму теку: перенесена, вона вважалася готовою, і
   жоден файл не додався б, а показати нове місце було б нічим. */
scenario('Chrome перезапустили, а теку перенесли — «Дозволити» веде до вибору нового місця, і файл уже там', function () {
  var w = world({ disk: true }), old;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Стара.pdf', 'була')], w.st.id);
  }).then(function (a) {
    old = a[0].files[0].key;
    w.restart();
    w.moveFolder();
    w.answer = press('Дозволити');
    return w.F.addFiles([pdf('Нова.pdf', 'нова')], w.st.id);
  }).then(function (added) {
    same(w.windows.length, 1, 'вікно одне: дозволили, а теки там уже немає — Chrome тут же питає, де вона');
    same(titles(added) + ' / ' + w.stored() + ' / ' + w.toasts.length, 'Нова / 0 / 0', 'додано, не вибираючи файл удруге; у браузері нічого');
    ok(onDisk(w, 'Родрік', 'Нова.pdf'), 'лежить у теці учня на новому місці');
    return w.MF.read(old);
  }).then(function (f) { return f && f.text(); }).then(function (t) { same(t, 'була', 'і стара книжка відкривається звідти'); });
});

scenario('Тека на місці, а файли в неї не лягли (диск повний) — названо, чому, і в браузер нічого', function () {
  var w = world({ disk: true });
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Стара.pdf', 'книжка')], w.st.id);
  }).then(function () {
    delete w.disk.kids['Родрік'].kids['Стара.pdf'];          // стерли з теки руками
    w.disk.full = true;
    return w.F.addFiles([pdf('Стара.pdf', 'книжка'), pdf('Нова.pdf', 'інша')], w.st.id);
  }).then(function (added) {
    same([added.length, w.mats().length, w.stored()].join('/'), '0/1/0', 'не додано; матеріалу без файлу не зʼявилось; у браузері нічого');
    same(w.toasts.join(), 'err: Не вдалося додати «Стара.pdf» (у теку на компʼютері він не ліг), ' +
      '«Нова.pdf» (у теку на компʼютері він не ліг)', 'сказано, які й чому');
  });
});

/* Свіжий Chrome на Android теж уміє теки, але теки кабінету на телефоні
   немає: звідти файл їде на сервер, а для цього він потрібен у браузері. */
scenario('Телефон, що вміє теки, — без вікна: файл у сховищі браузера і їде на сервер', function () {
  var w = world({ disk: true, touch: true });
  return w.F.addFiles([pdf('А.pdf', 'x')], w.st.id).then(function (a) {
    same(w.windows.length + '/' + w.stored(), '0/1', 'вікна немає, файл у сховищі браузера');
    ok(!a[0].local && w.S.serverImageKeys().indexOf(a[0].files[0].key) >= 0, 'і їде на сервер');
  });
});

scenario('«Додати файл» у формі («Моя справа») — те саме вікно й та сама тека', function () {
  var w = world({ disk: true });
  w.answer = function (form) {
    w.answer = press('Вибрати теку');                       // наступне вікно — вже про теку
    var input = form.find('[data-file-input]');
    input.files = [pdf('Стаття.pdf', 'границя')];
    input.fire('change');
  };
  w.F.deskItem(null);
  return settle().then(function () {
    same(seen(w), 'Нова справа [Скасувати, Створити] | Виберіть теку для файлів учнів [Скасувати, Вибрати теку]', 'спершу — тека');
    ok(onDisk(w, 'Бібліотека', 'Стаття.pdf'), 'файл — у теці «Бібліотека»');
    same(w.stored(), 0, 'у сховищі браузера — нічого');
    var rows = w.windows[0].find('[data-fstrip]').children.map(function (x) { return x.innerHTML; });
    ok(rows.length === 1 && /Стаття\.pdf/.test(rows[0]), 'і рядок файлу — у формі, що лишилась відкритою');
    w.windows[0].press('Скасувати');
    ok(!w.windows[0].isOpen(), 'а форма закривається, як і раніше');
  });
});

/* Файли учня з Telegram додає той самий F.addFiles. Не додався — далі чекає
   у «Від учнів»: звідти він зникав, ніби опублікований, хоч не ліг нікуди. */
scenario('Файли учня з Telegram: не додано — далі чекають у «Від учнів», додано — вже ні', function () {
  var w = world({ disk: true, telegram: true }), offline = '';
  w.S.update('students', w.st.id, { tgId: 7 });
  ['Домашка.pdf', 'Чернетка.pdf'].forEach(function (name, i) {
    w.S.add('tginbox', { id: 'tg' + i, kind: 'business', chat: 7, at: '2026-12-12T09:00:0' + i + 'Z',
      file: { id: 'f' + i, name: name, size: 14 } });
  });
  w.TG.fileBlob = function (it) {      // без мережі
    return it.id === offline ? Promise.reject(new Error('немає звʼязку')) : Promise.resolve(pdf(it.file.name, it.id));
  };
  /* «Опублікувати позначене» у вікні «Від учнів»; обидва файли позначено.
     → скільки їх чекає / скільки матеріалів. */
  function publish(answer) {
    var section = { querySelectorAll: function () { return ['tg0', 'tg1'].map(function (id) { return { checked: true, dataset: { tgPick: id } }; }); } };
    var go = { dataset: { tgGo: '7' }, closest: function () { return section; } };
    w.answer = function (win) {
      w.answer = answer;
      win.find('[data-tg-box]').fire('click', { target: { closest: function (sel) { return sel === '[data-tg-go]' ? go : null; } } });
    };
    w.V.tgStudents();
    return settle().then(function () { return w.TG.waiting(w.TG.list(), w.TG.ignored()) + '/' + w.mats().length; });
  }
  return publish(press('Скасувати')).then(function (r) {
    same(r, '2/0', 'вікно про теку закрили — чекають і далі');
    same(w.windows.length, 2, 'і про теку спитано раз, а не на кожен файл');      // перше вікно — «Від учнів»
    w.answer = null;
    return w.MF.connect();
  }).then(function () {
    w.disk.full = true;
    return publish(null);
  }).then(function (r) {
    same(r, '2/0', 'у теку не лягли — теж чекають');
    same(w.toasts.join(), 'err: Не вдалося додати «Домашка.pdf» (у теку на компʼютері він не ліг)', 'і сказано чому');
    w.disk.full = false;
    w.toasts.length = 0;
    offline = 'tg0';
    return publish(null);
  }).then(function (r) {
    same(r, '1/1', 'один не завантажився з Telegram — чекає лише він, другий додано');
    same(w.toasts.join(), 'err: Не додалось: «Домашка.pdf»: немає звʼязку', 'і його названо');
    offline = '';
    return publish(null);
  }).then(function (r) {
    same(r, '0/2', 'додано — у «Від учнів» їх уже немає');
    ok(onDisk(w, 'Родрік', 'Домашка.pdf') && onDisk(w, 'Родрік', 'Чернетка.pdf'), 'лежать у теці учня');
  });
});

scenario('Рядок про теку біля додавання: не вибрано, чекає дозволу, готова', function () {
  var w = world({ disk: true }), el = {};
  function note(want, when) {
    w.F.fillFolderNotes({ querySelectorAll: function () { return [el]; } });
    return settle().then(function () {
      same(el.hidden ? '—' : el.innerHTML.replace(/<button[^>]*data-act="([^"]*)"[^>]*>/g, ' $1: ').replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ').trim(), want, when);
    });
  }
  return note('Файли учнів можна тримати в теці на компʼютері — для кожного учня своя. mat-folder: Вибрати теку', 'не вибрано')
    .then(w.MF.connect).then(function () { return note('—', 'готова — рядка немає'); })
    .then(function () { w.restart(); return note('Тека з файлами учнів чекає дозволу. ' + w.F.ALLOW_ALWAYS + ' mat-folder: Дозволити', 'чекає дозволу'); });
});

/* Саме те, що бачив Микита 05.12: книжка значиться, а файлу немає. Додав
   той самий файл ще раз — він має лягти в теку й далі відкриватися. */
scenario('Книжки немає на цьому компʼютері — додав її знову, і вона відкривається з теки', function () {
  var w = world({ disk: true }), key;
  return w.oldBooks([pdf('Core HL 1.pdf', 'розвʼязки')], w.st.id).then(function (a) {
    key = a[0].files[0].key;
    delete w.bytes[key];                             // браузер файлу не втримав
    return w.MF.connect();
  }).then(function () {
    return w.F.addFiles([pdf('Core HL 1.pdf', 'розвʼязки')], w.st.id);
  }).then(function () {
    same(w.mats().length, 1, 'той самий матеріал, без дубля');
    ok(onDisk(w, 'Родрік', 'Core HL 1.pdf'), 'файл — у теці учня');
    same(w.stored(), 0, 'у сховище браузера вдруге не пхаємо');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'розвʼязки', 'за старим ключем відкривається з теки');
  });
});

/* Та сама вада, що й у «Знайти на компʼютері» (K1), третім шляхом: книжку
   додали ще раз, а ключ лишився на старій теці, якої вже немає. */
scenario('Стару теку учня стерли — додав книжку знову, і вона відкривається з нової теки', function () {
  var w = world({ disk: true }), key;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    w.S.update('students', w.st.id, { name: 'Родрік Л.' });
    delete w.disk.kids['Родрік'];
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function () {
    same(w.mats().length, 1, 'той самий матеріал, без дубля');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається за старим ключем — з теки під новим імʼям');
  });
});

scenario('«Вказати файл» для зниклої книжки — у теку учня, за старим ключем', function () {
  var w = world({ disk: true }), key;
  return w.oldBooks([pdf('AA SL 2.pdf', 'книжка')], w.st.id).then(function (a) {
    key = a[0].files[0].key;
    delete w.bytes[key];
    return w.MF.connect();
  }).then(function () {
    // людина вказала файл — навіть якщо на диску він називається інакше
    return w.F.restoreFile(key, pdf('AA SL 2 (копія).pdf', 'книжка'));
  }).then(function (okd) {
    ok(okd === true, 'повернуто');
    ok(onDisk(w, 'Родрік', 'AA SL 2 (копія).pdf'), 'лежить у теці учня, за яким матеріал');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається за ключем матеріалу');
  });
});

/* 09.12: після стирання даних Chrome 04.12 бракувало 10 книжок (4–1230 МБ),
   а оригінали лежали в Завантаженнях. По одній через «Вказати файл» — довго,
   а три з них цього вікна взагалі не мали (не «лише на компʼютері»). */
scenario('«Знайти на компʼютері»: кілька зниклих книжок за один вибір — кожна у свою теку за старим ключем', function () {
  var w = world({ disk: true }), keys = {}, before;
  var other = w.S.add('students', { name: 'Аня', price: 500, schedule: [] });
  return w.oldBooks([pdf('AA HL 2.pdf', 'книжка 1'), pdf('Core SL 1.pdf', 'книжка 2')], w.st.id).then(function (a) {
    keys.hl = a[0].files[0].key; keys.sl = a[1].files[0].key;
    return w.oldBooks([pdf('Розвʼязки.pdf', 'книжка 3')], other.id);
  }).then(function (a) {
    keys.sol = a[0].files[0].key;
    [keys.hl, keys.sl, keys.sol].forEach(function (k) { delete w.bytes[k]; });   // браузер їх не втримав
    before = w.mats().length;
    return w.MF.connect();
  }).then(function () {
    return w.F.absentKeys([keys.hl, keys.sl, keys.sol]);
  }).then(function (absent) {
    same(absent.length, 3, 'до того бракує всіх трьох');
    return w.F.restoreFromPicked([
      pdf('AA HL 2.pdf', 'книжка 1'), pdf('Розвʼязки.pdf', 'книжка 3'),
      pdf('Core SL 1.pdf', 'інше видання, інший розмір'),   // те саме імʼя — але не та книжка
      pdf('Відпустка.jpg', 'не з кабінету')
    ], absent);
  }).then(function (r) {
    same(r.back.join(', '), 'AA HL 2.pdf, Розвʼязки.pdf', 'повернуто ті, що збіглися іменем і розміром');
    same(r.unmatched.join(', '), 'Core SL 1.pdf, Відпустка.jpg', 'решту названо поіменно');
    same(w.mats().length, before, 'нових матеріалів не зʼявилось');
    ok(onDisk(w, 'Родрік', 'AA HL 2.pdf') && onDisk(w, 'Аня', 'Розвʼязки.pdf'), 'кожна — у теці свого учня');
    return w.F.absentKeys([keys.hl, keys.sl, keys.sol]);
  }).then(function (absent) {
    same(absent.join(), keys.sl, 'на компʼютері бракує лише тієї, що не збіглася');
    return w.MF.read(keys.hl);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка 1', 'відкривається за старим ключем');
  });
});

/* Рецензія 09.12 (K1): книжка лежала в теці учня, а тоді учня перейменували
   (чи відкріпили) і стару теку стерли. «Знайти на компʼютері» казало
   «Повернуто», а ключ і далі вів у стару теку — картка лишалась червоною. */
scenario('«Знайти на компʼютері»: учня перейменували, стару теку стерли — ключ переходить на нову копію', function () {
  var w = world({ disk: true }), key;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    w.S.update('students', w.st.id, { name: 'Родрік Л.' });
    delete w.disk.kids['Родрік'];
    return w.F.absentKeys([key]);
  }).then(function (absent) {
    same(absent.length, 1, 'до того — бракує');
    return w.F.restoreFromPicked([pdf('Книга.pdf', 'книжка')], absent);
  }).then(function (r) {
    same(r.back.join(), 'Книга.pdf', 'повернуто');
    return w.F.absentKeys([key]);
  }).then(function (absent) {
    same(absent.length, 0, 'і справді більше не бракує');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається за старим ключем — з теки під новим імʼям');
  });
});

scenario('«Знайти на компʼютері»: учня відкріпили, його теку стерли — ключ переходить на копію в теці іншого учня', function () {
  var w = world({ disk: true }), anya = w.S.add('students', { name: 'Аня', price: 500, schedule: [] }), key, mat, writes;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    mat = a[0]; key = mat.files[0].key;
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], anya.id);       // копія й у теці Ані
  }).then(function () {
    w.S.update('materials', mat.id, { students: [anya.id] });
    delete w.disk.kids['Родрік'];
    writes = w.disk.writes;
    return w.F.restoreFromPicked([pdf('Книга.pdf', 'книжка')], [key]);
  }).then(function (r) {
    same(r.back.join(), 'Книга.pdf', 'повернуто');
    same(w.disk.writes, writes, 'книжку вдруге не переписано: у теці Ані вона вже є');
    return w.MF.read(key);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається за старим ключем — з теки Ані');
  });
});

/* «Повернуто» — лише коли за ключем справді відкривається, хай що
   завадило (тут сховище шляхів мовчки не зберегло нового шляху). */
scenario('«Знайти на компʼютері»: новий шлях не запамʼятався — файл серед невдалих, а не «повернуто»', function () {
  var w = world({ disk: true }), key;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    w.S.update('students', w.st.id, { name: 'Родрік Л.' });
    delete w.disk.kids['Родрік'];
    w.losePaths();
    return w.F.restoreFromPicked([pdf('Книга.pdf', 'книжка')], [key]);
  }).then(function (r) {
    same(r.back.length + ' / ' + r.failed.join(), '0 / Книга.pdf', 'не «повернуто», а «не вдалося зберегти»');
  });
});

/* Рецензія 09.12 (K2): теки ще не вибрано (чи її стерло разом із даними
   сайту) — і «Знайти на компʼютері» клало гігабайтні книжки в сховище
   браузера, те саме, що їх і губило. Тепер — ні: спершу тека. */
scenario('Теки ще не вибрано — «Вказати файл» і «Знайти на компʼютері» не кладуть книжку в сховище браузера', function () {
  var w = world({ disk: true }), key, err;
  return w.oldBooks([pdf('Тиждень.pdf', 'x')], w.st.id).then(function (a) {
    key = a[0].files[0].key;
    delete w.bytes[key];
    return w.F.restoreFile(key, pdf('Тиждень.pdf', 'x')).catch(function (e) { err = e; });
  }).then(function () {
    ok(!!err, 'не повернуто — і сказано чому (' + (err && err.message) + ')');
    ok(!w.bytes[key], 'у сховище браузера не покладено');
    return w.F.restoreFromPicked([pdf('Тиждень.pdf', 'x')], [key]);
  }).then(function (r) {
    same(r.back.length + ' / ' + r.failed.join(), '0 / Тиждень.pdf', 'вибраний файл — серед невдалих');
    same(w.stored() + ' / ' + Object.keys(w.disk.kids).length, '0 / 0', 'ні в браузері, ні на диску');
  });
});

/* Рецензія 09.12 (K6): вибрана книжка збіглася з тією, якої бракує, але не
   збереглася, — а повідомлення починалося з «Жоден із вибраних файлів не з
   тих, яких бракує» і тут же казало «Не вдалося зберегти» про неї ж. */
scenario('«Знайти на компʼютері»: повідомлення — з того, що сталося; збіглий, але не збережений файл — не «не з тих»', function () {
  var w = world({ disk: true }), key;
  var book = function () { return pdf('Тиждень.pdf', 'x'); }, other = function () { return pdf('Відпустка.jpg', 'не з кабінету'); };
  return w.oldBooks([book()], w.st.id).then(function (a) {
    key = a[0].files[0].key;
    delete w.bytes[key];                                  // теки ще не вибрано — книжці нема куди лягти
    return w.F.restoreFromPicked([book()], [key]);
  }).then(function (r) {
    var say = w.F.restoreToast(r);
    same(say.text + ' / ' + say.kind, 'Не вдалося зберегти: Тиждень.pdf / err', 'збіглась, але не збереглась — так і сказано');
    return w.F.restoreFromPicked([book(), other()], [key]);
  }).then(function (r) {
    same(w.F.restoreToast(r).text, 'Не вдалося зберегти: Тиждень.pdf. Не підійшли: Відпустка.jpg',
      'спершу — що не збереглося, тоді — що не підійшло');
    return w.F.restoreFromPicked([other()], [key]);
  }).then(function (r) {
    var say = w.F.restoreToast(r);
    same(say.text + ' / ' + say.kind, 'Жоден із вибраних файлів не з тих, яких бракує / err', 'не підійшов жоден — так і сказано');
    return w.MF.connect();
  }).then(function () {
    return w.F.restoreFromPicked([book(), other()], [key]);
  }).then(function (r) {
    var say = w.F.restoreToast(r);
    same(say.text + ' / ' + say.kind, 'Повернуто 1 файл. Не підійшли: Відпустка.jpg / ok', 'повернуто — зелене, зайве названо');
  });
});

scenario('«Знайти на компʼютері»: у повідомленні числа й переліки — як годиться', function () {
  var w = world({ disk: true }), keys = [];
  function many(n, name, text) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(pdf(name + ' ' + i + (name === 'Фото' ? '.jpg' : '.pdf'), text + ' ' + i));
    return out;
  }
  var books = function (n) { return many(n, 'Книга', 'книжка'); }, others = function (n) { return many(n, 'Фото', 'не з кабінету'); };
  return w.oldBooks(books(5), w.st.id).then(function (a) {
    a.forEach(function (m) { keys.push(m.files[0].key); delete w.bytes[m.files[0].key]; });   // теки ще немає — і браузер їх не втримав
    return w.F.restoreFromPicked(books(2), keys);
  }).then(function (r) {
    same(w.F.restoreToast(r).text, 'Не вдалося зберегти: Книга 1.pdf, Книга 2.pdf', 'невдалі — усі поіменно');
    return w.MF.connect();
  }).then(function () {
    return w.F.restoreFromPicked(books(5).concat(others(4)), keys);
  }).then(function (r) {
    same(w.F.restoreToast(r).text, 'Повернуто 5 файлів. Не підійшли: Фото 1.jpg, Фото 2.jpg, Фото 3.jpg та інші',
      'пʼять повернуто; із чотирьох зайвих названо три');
    delete w.disk.kids['Родрік'].kids['Книга 1.pdf'];
    delete w.disk.kids['Родрік'].kids['Книга 2.pdf'];      // дві знову зникли
    return w.F.restoreFromPicked(books(2).concat(others(3)), keys);
  }).then(function (r) {
    same(w.F.restoreToast(r).text, 'Повернуто 2 файли. Не підійшли: Фото 1.jpg, Фото 2.jpg, Фото 3.jpg',
      'три зайві — усі три, без «та інші»');
  });
});

scenario('Тека була, але файл у неї не ліг (теку перенесли чи стерли) — теж не в сховище браузера', function () {
  var w = world({ disk: true }), key, err;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    w.moveFolder();
    return w.F.restoreFile(key, pdf('Книга.pdf', 'книжка')).catch(function (e) { err = e; });
  }).then(function () {
    ok(!!err, 'не повернуто — і сказано чому (' + (err && err.message) + ')');
    same(w.stored(), 0, 'у сховище браузера не покладено');
  });
});

scenario('Браузер без доступу до тек (не Chrome) — «Вказати файл» кладе у сховище браузера, як досі', function () {
  var w = world({ noFolders: true }), key;
  return w.F.addFiles([pdf('Тиждень.pdf', 'x')], w.st.id).then(function (a) {
    key = a[0].files[0].key;
    delete w.bytes[key];
    return w.F.restoreFile(key, pdf('Тиждень.pdf', 'x'));
  }).then(function (okd) {
    ok(okd === true && !!w.bytes[key], 'у сховищі браузера під тим самим ключем');
  });
});

/* Вікно «Файлу немає на цьому компʼютері» так, як його бачить людина: що в
   ньому написано, що написано на головній кнопці й що буде, коли її
   натиснути. give — файли, які людина вибере у вікні Windows. */
function lostWindow(w, key, give) {
  var o = null, win = { opened: 0, closed: false };
  var btn = { innerHTML: '' }, text = { textContent: '' };
  var root = { querySelector: function (sel) { return /data-mb/.test(sel) ? btn : text; }, querySelectorAll: function () { return []; } };
  w.C.modal = function (opts) {
    o = opts;
    btn.innerHTML = main().label; text.textContent = plain(opts.body);
    if (opts.onMount) opts.onMount(root);
  };
  function main() { return o.buttons.filter(function (b) { return /primary/.test(b.kind || ''); })[0]; }
  function plain(s) { return String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  w.F.pickFiles = function (done) { done(give || []); };
  win.label = function () { return plain(btn.innerHTML); };
  win.says = function () { return text.textContent; };
  win.press = function () { main().onClick(root, function () { win.closed = true; }); return settle(); };
  w.F.fileMissing(key, 'Книга.pdf', function () { win.opened++; });
  return settle().then(function () { return win; });
}

/* Книжка, яку кабінет памʼятає, а браузер не втримав: додана в підключену
   теку, а без неї — ще давно, у сховище браузера. */
function lostBook(w) {
  var book = [pdf('Книга.pdf', 'книжка')];
  return w.MF.state().then(function (st) {
    return st === 'granted' ? w.F.addFiles(book, w.st.id) : w.oldBooks(book, w.st.id);
  }).then(function (a) {
    var key = a[0].files[0].key;
    delete w.bytes[key];
    return key;
  });
}

/* Рецензія 10.12: теки не вибрано чи вона чекає дозволу (а це кожен перший
   запуск Chrome) — головна кнопка «Вказати файл» завжди відповідала «Не
   вдалося зберегти файл». Тепер спершу просить саме те, чого бракує. */
scenario('«Файлу немає», теки ще не вибрано: кнопка веде до кінця — тека, файл, відкрити', function () {
  var w = world({ disk: true }), key;
  return lostBook(w).then(function (k) { key = k; return lostWindow(w, key, [pdf('Книга.pdf', 'книжка')]); }).then(function (win) {
    same(win.label(), 'Вибрати теку', 'спершу — тека');
    return win.press().then(function () {
      same(win.label(), 'Вказати файл', 'тека є, книжки в ній немає — тепер сам файл');
      return win.press();
    }).then(function () {
      same(win.label(), 'Відкрити', 'файл ліг — можна відкривати');
      return win.press();
    }).then(function () {
      same(win.opened + ' / ' + win.closed, '1 / true', 'відкрито, вікно закрилося');
      ok(onDisk(w, 'Родрік', 'Книга.pdf') && !w.bytes[key], 'книжка в теці учня, а не в сховищі браузера');
      same(w.toasts.join(), '', 'жодної відмови дорогою');
    });
  });
});

scenario('«Файлу немає», тека чекає дозволу, а книжка в ній: дозволив — і відкриває, шукати не треба', function () {
  var w = world({ disk: true }), key;
  return w.MF.connect().then(function () { return lostBook(w); }).then(function (k) {
    key = k;
    w.disk.perm = 'prompt';                       // Chrome перезапустили
    return lostWindow(w, key);
  }).then(function (win) {
    ok(/Дозволити/.test(win.label()) && /чекає дозволу/.test(win.says()), 'просить дозвіл і каже чому: ' + win.label());
    ok(/«Дозволити під час кожного відвідування»/.test(win.says()), 'і як зробити, щоб Chrome більше не питав');
    return win.press().then(function () {
      same(win.label(), 'Відкрити', 'книжка знайшлася сама');
      return win.press();
    }).then(function () { same(win.opened, 1, 'і відкрилася'); });
  });
});

scenario('«Файлу немає»: вікно вибору теки закрили — нічого не зламалось, кнопка та сама', function () {
  var w = world({ disk: true });
  return lostBook(w).then(function (key) { return lostWindow(w, key); }).then(function (win) {
    w.MF.connect = function () { return Promise.resolve(false); };
    return win.press().then(function () {
      same(win.label() + ' / ' + win.closed + ' / ' + w.toasts.length, 'Вибрати теку / false / 0', 'можна натиснути ще раз');
    });
  });
});

/* Без доступу до тек «Вказати файл» кладе файл назад у сховище браузера —
   отже, й теки не обіцяє. */
scenario('Вікно «Файлу немає на цьому компʼютері» обіцяє теку лише там, де вона буває', function () {
  var a = world({ disk: true }), b = world({ noFolders: true });
  return a.MF.connect().then(function () { return lostBook(a); }).then(function (key) {
    delete a.disk.kids['Родрік'];
    return lostWindow(a, key);
  }).then(function (win) {
    same(win.label(), 'Вказати файл', 'тека є й дозволена — одразу файл');
    ok(/копія ляже в теку на компʼютері/.test(win.says()), 'де тека буває — «копія ляже в теку на компʼютері»');
    return lostBook(b);
  }).then(function (key) { return lostWindow(b, key, [pdf('Книга.pdf', 'книжка')]).then(function (win) {
    ok(win.label() === 'Вказати файл' && !/тек/.test(win.says()), 'без доступу до тек — без цієї обіцянки: ' + win.says());
    return win.press().then(function () {
      ok(!!b.bytes[key] && win.label() === 'Відкрити', 'і файл лягає в сховище браузера, як досі');
    });
  }); });
});

scenario('Без учня — у теку «Бібліотека»', function () {
  var w = world({ disk: true });
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Довідник.pdf', 'x')], null);
  }).then(function () { ok(onDisk(w, 'Бібліотека', 'Довідник.pdf'), 'Вектор/Бібліотека/Довідник.pdf'); });
});

/* Сценарій, що чекає відповіді, якої ніхто не дасть (черга додавання
   застрягла), інакше скінчився б тихим кодом 0. */
var running = null;
process.on('exit', function () {
  if (!running) return;
  console.log('  ✗ зависло: ' + running);
  process.exitCode = 1;
});

tests.reduce(function (chain, t) {
  return chain.then(function () {
    running = t[0];
    console.log('\n• ' + t[0]);
    return Promise.resolve().then(t[1]).catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
  });
}, Promise.resolve()).then(function () {
  running = null;
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
