/* Картка «Чи все ціле» (V.fillHealthAsync, assets/js/views-main.js): рядки
   про файли матеріалів — чого бракує, що чекає теки й яка кнопка повертає.

   Запуск:  node tools/health-test.js

   Справжні matfolder.js, diskcopy.js, utils.js, store.js, components.js,
   forms.js і views-main.js; сховище браузера (ImgStore) і тека на диску —
   підставні, у памʼяті (tools/fakefs.js). Перевіряємо те, що бачить
   репетитор: заголовок рядка, текст і кнопки. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  ok(a === b, m + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}

/* Світ: кабінет на компʼютері з одним учнем. folders: false — браузер без
   доступу до тек (не Chrome); noStore — браузер не дає сховища для файлів.
   Теку вибирає w.MF.connect(). */
function world(opts) {
  opts = opts || {};
  var ls = {}, bytes = {};
  var box = { className: '', innerHTML: '' };
  var el = function () { return { appendChild: function () {}, remove: function () {}, style: {}, setAttribute: function () {} }; };
  var ctx = {
    console: { log: console.log, warn: function () {}, info: function () {}, error: console.error },
    setTimeout: function () { return 0; }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    Promise: Promise, JSON: JSON, Math: Math, Date: Date, Object: Object, Array: Array,
    String: String, Number: Number, RegExp: RegExp, Error: Error, Intl: Intl, Uint8Array: Uint8Array,
    Blob: Blob, File: File,
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i] || null; },
      get length() { return Object.keys(ls).length; }
    },
    navigator: { onLine: true },
    location: { hash: '#/' },
    document: {
      addEventListener: function () {},
      querySelector: function (q) { return q === '[data-health]' ? box : null; },
      querySelectorAll: function () { return []; },
      getElementById: el, createElement: el
    },
    addEventListener: function () {},
    matchMedia: function () { return { matches: false }; },
    // версія на сервері та сама, що тут
    fetch: function () { return Promise.resolve({ ok: true, text: function () { return Promise.resolve("var V='vektor-v0'"); } }); },
    APP_BUILD: 'v0',
    icon: function () { return ''; },
    ImgStore: {
      available: function () { return !opts.noStore; },
      put: function (k, f) { bytes[k] = f; return Promise.resolve(k); },
      get: function (k) { return Promise.resolve(bytes[k] || null); },
      keys: function () { return Promise.resolve(Object.keys(bytes)); }
    }
  };
  ctx.window = ctx;
  var fakefs = require('./fakefs'), disk = fakefs.folder('Вектор');
  if (opts.folders !== false) ctx.showDirectoryPicker = function () { return Promise.resolve(disk); };
  ctx.RecSync = { mark: function () {}, markDeleted: function () {}, KINDS: [] };
  vm.createContext(ctx);
  vm.runInContext(src('share/engine/frac.js'), ctx, { filename: 'frac.js' });
  ['matfolder', 'diskcopy', 'utils', 'store', 'components', 'forms', 'views-main'].forEach(function (n) {
    vm.runInContext(src('assets/js/' + n + '.js'), ctx, { filename: n + '.js' });
  });
  ctx.S.load();
  ctx.S.db().materials.length = 0;
  var kv = {};
  var store = {
    get: function (k) { return Promise.resolve(k in kv ? kv[k] : null); },
    set: function (k, v) { kv[k] = v; return Promise.resolve(); },
    del: function (k) { delete kv[k]; return Promise.resolve(); }
  };
  ctx.MatFolder.useStore(store);
  var st = ctx.S.add('students', { name: 'Родрік', price: 500, schedule: [] });
  var w = {
    ctx: ctx, S: ctx.S, F: ctx.F, MF: ctx.MatFolder, bytes: bytes, disk: disk, kv: kv, st: st,
    /* Після перезапуску Chrome: тека памʼятається, але читати її треба дозволити. */
    askPermission: function () { disk.perm = 'prompt'; },
    /* Книжка, додана ще до теки: файл — у сховищі браузера. Так у Chrome
       більше не додається, але такі в кабінеті є. → ключ файлу */
    oldBook: function (f) {
      bytes.file_old = f;
      ctx.S.addFileMaterial({ key: 'file_old', name: f.name, size: f.size, type: f.type }, st.id, true);
      return 'file_old';
    },
    /* Браузер забув саму теку (стан «none»), а шляхи файлів у ній памʼятає. */
    forgetFolder: function () { delete kv.root; ctx.MatFolder.useStore(store); },
    /* Теку на диску перенесли; у вікні вибору людина вкаже нове місце. */
    moveFolder: function () { disk = w.disk = fakefs.move(disk); },
    /* Картка, як її бачить репетитор: рядки з тоном, заголовком, текстом і кнопками. */
    card: function () {
      box.innerHTML = '';
      ctx.V.fillHealthAsync();
      return new Promise(function (r) { setTimeout(r, 30); }).then(function () { return rows(box.innerHTML); });
    }
  };
  return w;
}

function rows(html) {
  return html.split('<div class="guard guard--').slice(1).map(function (row) {
    var buttons = [];
    row.replace(/<button[^>]*data-act="([^"]+)"[^>]*>([^<]*)<\/button>/g, function (_, act, label) {
      buttons.push({ act: act, label: label });
    });
    return {
      tone: row.slice(0, row.indexOf('"')),
      title: (/<b>([^<]*)<\/b>/.exec(row) || [])[1] || '',
      text: row.slice(row.indexOf('<br>') + 4).replace(/<button[\s\S]*?<\/button>/g, ' ')
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      buttons: buttons
    };
  });
}

/* Рядок «Бракує N файлів матеріалів» або null. */
function filesRow(rs) { return rs.filter(function (r) { return /^Бракує .*файл/.test(r.title); })[0] || null; }
/* Рядок із цим заголовком або null. */
function titled(rs, title) { return rs.filter(function (r) { return r.title === title; })[0] || null; }
function acts(row) { return row ? row.buttons.map(function (b) { return b.act + ' «' + b.label + '»'; }).join(', ') : '—'; }

function pdf(name, text) { return new File([text], name, { type: 'application/pdf' }); }

var tests = [];
function scenario(name, fn) { tests.push([name, fn]); }

scenario('Тека дозволена, книжку з неї стерли — «Знайти на компʼютері» покладе її в теку учня', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function () {
    delete w.disk.kids['Родрік'].kids['Книга.pdf'];
    return w.card();
  }).then(function (rs) {
    var row = filesRow(rs);
    same(row && row.title, 'Бракує 1 файлу матеріалів', 'рядок про файли');
    same(acts(row), 'files-from-computer «Знайти на компʼютері»', 'кнопка — знайти на компʼютері');
    ok(row && /копії в теку на компʼютері/.test(row.text), 'і сказано, куди ляже: ' + (row && row.text));
  });
});

/* Рецензія 09.12 (K2): після стирання даних Chrome тека забувається
   («none»), а картка пропонувала «Знайти на компʼютері» — і книжки на
   гігабайт лягли б у сховище браузера, що їх і губило. */
scenario('Теки не вибрано, книжки бракує — рядок пропонує вибрати теку, а не «Знайти на компʼютері»', function () {
  var w = world();
  delete w.bytes[w.oldBook(pdf('Книга.pdf', 'книжка'))];      // браузер не втримав
  return w.card().then(function (rs) {
    var row = filesRow(rs);
    same(row && row.title, 'Бракує 1 файлу матеріалів', 'рядок про файли');
    same(acts(row), 'mat-folder «Вибрати теку»', 'кнопка — вибрати теку');
    ok(row && /не вибрано/.test(row.text), 'і пояснено, що теки немає: ' + (row && row.text));
    var folder = titled(rs, 'Копії на компʼютері немає');
    ok(folder && /уся база\.$/.test(folder.text), 'у рядку теки про файли в ній — ні слова (їх там немає): ' + (folder && folder.text));
  });
});

/* 12.12: дозвіл Chrome переживає саму теку — і картка зеленим казала «копії
   лягають у теку», хоч її на диску вже не було й не лягало нічого. */
scenario('Теку перенесли на диску — картка просить вибрати її, а не каже, що копії лягають туди', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function () {
    w.moveFolder();
    return w.card();
  }).then(function (rs) {
    var row = titled(rs, 'Копії на компʼютері немає');
    same(acts(row), 'mat-folder «Вибрати теку»', 'рядок теки — з кнопкою вибору');
    ok(row && /в теці на компʼютері 1 файл матеріалів: виберіть ту саму теку/.test(row.text), 'і книжка в ній не забута');
    same(filesRow(rs), null, '«Бракує» про неї не сказано');
    return w.MF.connect().then(w.card);
  }).then(function (rs) {
    ok(!!titled(rs, 'Копія на компʼютері') && !filesRow(rs), 'вибрали на новому місці — зелене, і нічого не бракує');
  });
});

scenario('Браузер без доступу до тек — «Знайти на компʼютері» без обіцянки теки учня', function () {
  var w = world({ folders: false });
  return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id).then(function (a) {
    delete w.bytes[a[0].files[0].key];
    return w.card();
  }).then(function (rs) {
    var row = filesRow(rs);
    same(acts(row), 'files-from-computer «Знайти на компʼютері»', 'кнопка — знайти на компʼютері');
    ok(row && !/тек/.test(row.text), 'про теку ні слова: ' + (row && row.text));
  });
});

/* Рецензія 09.12 (K3): книжку, додану ще до вибору теки, копія на
   компʼютері перенесла в «Картинки дошок». Браузер її загубив, але
   ImgStore.get бере її звідти — а картка казала «Бракує». */
scenario('Книжка, якої браузер не втримав, лежить у «Картинках дошок» — її не бракує', function () {
  var w = world(), key = w.oldBook(pdf('Книга.pdf', 'книжка'));      // теки ще не було — у сховищі браузера
  return w.MF.connect().then(function () {
    return w.ctx.DiskCopy.sweep();
  }).then(function () {
    delete w.bytes[key];
    return w.card();
  }).then(function (rs) {
    same(filesRow(rs), null, 'рядка «Бракує» немає');
    return w.ctx.ImgStore.get(key);
  }).then(function (b) { ok(!!b, 'і справді відкривається'); });
});

/* Рецензія 09.12 (K3): файл, що міг доїхати на сервер (справа, звичайний
   матеріал), отримував лише «Браузер їх не втримав … Знайти на компʼютері».
   Кнопка перевірки сервера жила тільки в рядку картинок — а без картинок на
   дошках («Картинок ще немає») її в картці не було взагалі. */
scenario('Файлу справи тут немає — «повернуться самі» й кнопка перевірки в самому рядку, хоч картинок немає', function () {
  var w = world();
  w.S.addDeskItem({ title: 'Справа', files: [{ key: 'file_desk1', name: 'Конспект.pdf', size: 10, type: 'application/pdf' }] });
  return w.MF.connect().then(function () { return w.card(); }).then(function (rs) {
    var row = filesRow(rs);
    ok(row && /Ті, що встигли поїхати на сервер, повернуться самі/.test(row.text),
      'сказано, що з сервера повернеться саме: ' + (row && row.text));
    same(acts(row), 'check-images «Перевірити й повернути картинки», files-from-computer «Знайти на компʼютері»',
      'кнопка перевірки — у рядку, поруч і компʼютер');
    ok(rs.some(function (r) { return r.title === 'Картинок ще немає' && !r.buttons.length; }),
      'рядок картинок — «Картинок ще немає», без кнопок');
  });
});

/* Старий сервер (Supabase) теж віддає вкладення, а його кнопка жила лише в
   рядку картинок, якого без картинок на дошках немає. */
scenario('Файлу справи тут немає, а картинок на дошках ще немає — старий сервер теж під рукою', function () {
  var w = world();
  w.ctx.OldServer = {};
  w.S.addDeskItem({ title: 'Справа', files: [{ key: 'file_desk1', name: 'Конспект.pdf', size: 10, type: 'application/pdf' }] });
  return w.MF.connect().then(function () { return w.card(); }).then(function (rs) {
    ok(/images-from-old «Забрати зі старого сервера»/.test(acts(filesRow(rs))), 'кнопка — у рядку файлів: ' + acts(filesRow(rs)));
  });
});

/* Те саме рішення з другого боку: зелений рядок картинок про файли нічого
   не каже, тож кнопка перевірки лишається й у рядку файлів. */
scenario('Файлу справи тут немає, а всі картинки дошок на місці — кнопка перевірки й у рядку файлів', function () {
  var w = world();
  w.S.db().boards.push({ lessonId: 'l_pin', slides: [{ items: [{ t: 'i', k: 'img_pin' }] }] });
  w.bytes.img_pin = new Blob(['png']);
  w.S.addDeskItem({ title: 'Справа', files: [{ key: 'file_desk1', name: 'Конспект.pdf', size: 10, type: 'application/pdf' }] });
  return w.MF.connect().then(function () { return w.card(); }).then(function (rs) {
    ok(!!titled(rs, 'Усі картинки на місці'), 'рядок картинок зелений');
    same(acts(filesRow(rs)), 'check-images «Перевірити й повернути картинки», files-from-computer «Знайти на компʼютері»',
      'а в рядку файлів — і перевірка сервера, і компʼютер');
  });
});

/* Рецензія 09.12 (K4): книжку стерли з теки руками, а тоді учневі додали
   іншу з тим самим імʼям — вона лягла на звільнене місце. Ключ старої вів
   до нової, і картка була зелена, хоч старий матеріал відкривав чужий файл. */
scenario('За шляхом книжки лежить інша з тим самим імʼям, іншого розміру — «Бракує», а не зелене', function () {
  var w = world(), keyA;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'старе видання')], w.st.id);
  }).then(function (a) {
    keyA = a[0].files[0].key;
    delete w.disk.kids['Родрік'].kids['Книга.pdf'];          // стерли з теки руками
    return w.F.addFiles([pdf('Книга.pdf', 'нове видання, інший розмір')], w.st.id);
  }).then(function () {
    same(w.kv['p:' + keyA], 'Родрік/Книга.pdf', 'ключ старої веде туди, де тепер нова');
    return w.card();
  }).then(function (rs) {
    var row = filesRow(rs);
    same(row && row.title, 'Бракує 1 файлу матеріалів', 'старої книжки бракує');
    same(acts(row), 'files-from-computer «Знайти на компʼютері»', 'кнопка — знайти на компʼютері');
    return w.F.restoreFromPicked([pdf('Книга.pdf', 'старе видання')], [keyA]);
  }).then(function (r) {
    same(r.back.join(), 'Книга.pdf', 'знайдена на компʼютері — повернуто');
    return w.card();
  }).then(function (rs) {
    same(filesRow(rs), null, 'і тепер нічого не бракує');
    return w.MF.read(keyA);
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'старе видання', 'старий матеріал відкриває свою книжку, а не нову');
  });
});

/* Рецензія 10.12: розмір міняється й тоді, коли це та сама книжка — з
   помітками — чи інше її видання, яке людина вказала сама. */
scenario('Книжку дописали в теці або вказали інше видання — картка її не шукає', function () {
  var w = world(), key;
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function (a) {
    key = a[0].files[0].key;
    w.disk.kids['Родрік'].kids['Книга.pdf'].data = new Blob(['книжка з помітками на полях']);
    return w.card();
  }).then(function (rs) {
    same(filesRow(rs), null, 'помітки — нічого не бракує');
    delete w.disk.kids['Родрік'].kids['Книга.pdf'];
    return w.F.restoreFile(key, pdf('Книга, 2-ге видання.pdf', 'друге видання, довше'));
  }).then(function () { return w.card(); }).then(function (rs) {
    same(filesRow(rs), null, 'вказали інше видання — теж');
  });
});

/* Рецензія 09.12 (K5): після перезапуску Chrome тека чекає дозволу — це
   звичайний стан, — а картка рахувала кожну книжку з неї як «Бракує».
   Справді зниклу (шляху в теці немає) від тих, що чекають, було не
   відрізнити. */
scenario('Тека чекає дозволу — книжки з неї не «Бракує», а чекають дозволу; бракує лише тієї, якої в теці не було', function () {
  var w = world();
  delete w.bytes[w.oldBook(pdf('Стара.pdf', 'до вибору теки'))];      // браузер її не втримав
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('А.pdf', 'a'), pdf('Б.pdf', 'b'), pdf('В.pdf', 'c')], w.st.id);
  }).then(function () {
    w.askPermission();
    return w.card();
  }).then(function (rs) {
    var row = filesRow(rs), folder = titled(rs, 'Тека на компʼютері чекає дозволу');
    same(row && row.title, 'Бракує 1 файлу матеріалів', 'бракує лише книжки, якої в теці не було');
    ok(row && /^Стара\.pdf\./.test(row.text), 'і названо саме її: ' + (row && row.text));
    ok(folder && /У ній за записами кабінету 3 файли матеріалів — кабінет перевірить, коли дозволите\.$/.test(folder.text),
      'про три з теки сказано в рядку теки: ' + (folder && folder.text));
    /* З 09.12 до 12.12 щоденної копії бази не було: Chrome після кожного
       перезапуску чекав дозволу, а рядок казав «Виберіть теку». */
    ok(folder && !/Виберіть теку/.test(folder.text) && /не лягають/.test(folder.text), 'теку вже вибрано — лише дозволити, бо копії не лягають');
    ok(folder && /«Дозволити під час кожного відвідування»/.test(folder.text), 'і як зробити, щоб Chrome більше не питав');
    same(acts(folder), 'mat-folder «Дозволити»', 'там же й кнопка дозволу');
  });
});

scenario('Тека чекає дозволу, а всі книжки в ній — рядка «Бракує» немає', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('А.pdf', 'a'), pdf('Б.pdf', 'b'), pdf('В.pdf', 'c')], w.st.id);
  }).then(function () {
    w.askPermission();
    return w.card();
  }).then(function (rs) {
    same(filesRow(rs), null, 'рядка «Бракує» немає');
    ok(/3 файли матеріалів/.test((titled(rs, 'Тека на компʼютері чекає дозволу') || {}).text),
      'а рядок теки їх рахує');
  });
});

scenario('Браузер забув теку, а шляхи книжок у ній памʼятає — не «Бракує», а «виберіть ту саму теку»', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.F.addFiles([pdf('Книга.pdf', 'книжка')], w.st.id);
  }).then(function () {
    w.forgetFolder();
    return w.card();
  }).then(function (rs) {
    var folder = titled(rs, 'Копії на компʼютері немає');
    same(filesRow(rs), null, 'рядка «Бракує» немає');
    ok(folder && /уся база\. За записами кабінету в теці на компʼютері 1 файл матеріалів: виберіть ту саму теку — і все, що в ній є, знову відкриватиметься\.$/.test(folder.text),
      'рядок теки каже, де книжка і як її відкрити: ' + (folder && folder.text));
    same(acts(folder), 'mat-folder «Вибрати теку»', 'кнопка — вибрати теку');
  });
});

/* Рецензія 10.12: без дозволу в теку ніхто не зазирав, тож і обіцяти «не
   зникли» нема з чого — лише те, що записано. І «21 файл» — не «він». */
scenario('Рядок теки рахує як годиться: 1 файл, 2 файли, 21 файл — і поки чекає дозволу, і коли теку забуто', function () {
  function prompt(n) { return 'У ній за записами кабінету ' + n + ' матеріалів — кабінет перевірить, коли дозволите.'; }
  function none(n) {
    return 'За записами кабінету в теці на компʼютері ' + n + ' матеріалів: виберіть ту саму теку — і все, що в ній є, знову відкриватиметься.';
  }
  var N = ['1 файл', '2 файли', '21 файл'], want = { prompt: N.map(prompt), none: N.map(none) };
  var title = { prompt: 'Тека на компʼютері чекає дозволу', none: 'Копії на компʼютері немає' };
  var cases = [];
  ['prompt', 'none'].forEach(function (st) { [1, 2, 21].forEach(function (n, i) { cases.push([st, n, want[st][i]]); }); });
  return cases.reduce(function (chain, c) {
    return chain.then(function () {
      var w = world(), books = [];
      for (var i = 1; i <= c[1]; i++) books.push(pdf(i + '.pdf', 'книжка ' + i));
      return w.MF.connect().then(function () { return w.F.addFiles(books, w.st.id); }).then(function () {
        if (c[0] === 'prompt') w.askPermission(); else w.forgetFolder();
        return w.card();
      }).then(function (rs) {
        var text = (titled(rs, title[c[0]]) || {}).text || '';
        same(text.slice(-c[2].length), c[2], c[0] + ', ' + c[1]);
      });
    });
  }, Promise.resolve());
});

scenario('Браузер не дає сховища для файлів — так і сказано, без «Бракує» й без рядка картинок', function () {
  var w = world({ noStore: true });
  w.S.addDeskItem({ title: 'Справа', files: [{ key: 'file_desk1', name: 'Конспект.pdf', size: 10, type: 'application/pdf' }] });
  return w.MF.connect().then(function () { return w.card(); }).then(function (rs) {
    ok(!!titled(rs, 'Сховище картинок недоступне'), 'рядок «Сховище картинок недоступне»');
    same(filesRow(rs), null, 'рядка «Бракує» немає');
    same(titled(rs, 'Картинок ще немає'), null, 'і рядка картинок теж');
  });
});

/* Картинки дошок — свій рядок; у «Бракує … файлів матеріалів» їм не місце. */
scenario('Картинки дошки тут немає — це рядок картинок, а не «Бракує файлів матеріалів»', function () {
  var w = world();
  w.S.db().boards.push({ lessonId: 'l_img', slides: [{ items: [{ t: 'i', k: 'img_gone' }] }] });
  return w.MF.connect().then(function () { return w.card(); }).then(function (rs) {
    same(filesRow(rs), null, 'рядка «Бракує» немає');
    ok(!!titled(rs, 'Частини картинок у цьому браузері немає'), 'про картинку — у рядку картинок');
  });
});

scenario('Звичайний матеріал — теж «повернуться самі»; завеликий для сервера — лише компʼютер', function () {
  var far = world(), big = world();
  big.ctx.CloudImages = { tooBig: function () { return ['file_big']; } };
  far.S.add('materials', { title: 'З телефона', type: 'file', topic: 'Загальне', students: [],
    files: [{ key: 'file_far', name: 'Фото.pdf', size: 3 }] });
  big.S.add('materials', { title: 'Підручник', type: 'file', topic: 'Загальне', students: [],
    files: [{ key: 'file_big', name: 'Підручник.pdf', size: 90 * 1048576 }] });
  return Promise.all([far.MF.connect(), big.MF.connect()]).then(function () {
    return Promise.all([far.card(), big.card()]);
  }).then(function (r) {
    same(acts(filesRow(r[0])), 'check-images «Перевірити й повернути картинки», files-from-computer «Знайти на компʼютері»',
      'звичайний — і сервер, і компʼютер');
    same(acts(filesRow(r[1])), 'files-from-computer «Знайти на компʼютері»', 'завеликий — лише компʼютер');
    ok(!/сервер/.test(filesRow(r[1]).text), 'і про сервер не обіцяно: ' + filesRow(r[1]).text);
  });
});

/* 12.12: панель казала «Cannot read properties of null», а про 11 посилань,
   що не відкривались після переїзду, не казала нічого. */
scenario('Учень бачить старе: названо урок і причину, і сказано, що кабінет дошле сам', function () {
  var w = world(), l = w.S.add('lessons', { studentId: w.st.id, date: '2026-08-01T18:00:00', topic: 'Вектори й 1/2', status: 'done' });
  w.S.ensureBoard(l.id).share = { token: 'код' };
  var stale = [{ lessonId: l.id, why: 'сторінка лишилась на старому сервері, посилання не відкривається' }];
  w.ctx.V.staleForStudents = function () { return Promise.resolve(stale); };
  return w.card().then(function (rs) {
    var row = titled(rs, 'Учень бачить старе: 1 урок');
    ok(row && /Родрік — Вектори й 1 ?2 ?, 01\.08\.26 \(сторінка лишилась на старому сервері/.test(row.text), 'хто, який урок (дріб — не рядком) і чому: ' + (row && row.text));
    ok(row && /дошле .*сам/.test(row.text), 'чекати нічого не треба робити');
    same(acts(row), 'fix-publish «Надіслати зараз»', 'а хто не хоче чекати — кнопка');
    stale = [];
    return w.card();
  }).then(function (rs) {
    same((titled(rs, 'Уроки в учнів свіжі') || {}).tone, 'on', 'дійшло — зелене');
    w.ctx.V.staleForStudents = function () { return Promise.reject(new Error('не завантажився рушій дошки')); };
    return w.card();
  }).then(function (rs) {
    ok(!titled(rs, 'Уроки в учнів свіжі') && rs.length > 3, 'не вдалося перевірити — зеленого не кажемо, решта картки на місці');
  });
});

/* 12.12, Микита: «я думав, книги зберігаються тільки на компі, але
   підтягуються в Вектор за запитом». Додані давніше книжки йшли й на сервер:
   він не прийняв ту, що понад 50 МБ, і панель місяцями про це нагадувала. */
scenario('Книжка лежить у теці на компʼютері — на сервер вона більше не йде', function () {
  var w = world(), book = pdf('Core Topics HL 1.pdf', 'книжка');
  w.bytes.file_old = book;
  w.S.addFileMaterial({ key: 'file_old', name: book.name, size: book.size }, w.st.id, false);
  w.S.addFileMaterial({ key: 'file_way', name: 'Ще їде з телефона.pdf', size: 9 }, w.st.id, false);
  return w.ctx.DiskCopy.run().then(function () {
    same(w.S.serverImageKeys().join(), 'file_old,file_way', 'теки немає — усе, як було');
    return w.MF.connect();
  }).then(w.ctx.DiskCopy.run).then(function () {
    same(w.S.serverImageKeys().join(), 'file_way', 'лягла в теку — з сервером більше не повʼязана; чого тут немає, те чекаємо з сервера');
    delete w.bytes.file_old;                                  // браузер її загубив
    return w.ctx.ImgStore.get('file_old');
  }).then(function (f) { return f && f.text(); }).then(function (t) {
    same(t, 'книжка', 'відкривається з теки');
  });
});

scenario('Завеликий для сервера файл: сказано, у чому річ, і без порад про Supabase', function () {
  var w = world();
  w.S.add('desk', { title: 'Моє', files: [{ key: 'file_big', name: 'Лекції.pdf', size: 90 * 1048576 }] });
  w.ctx.CloudImages = { tooBig: function () { return ['file_big']; } };
  return w.card().then(function (rs) {
    var row = titled(rs, '1 файл лише на цьому пристрої');
    ok(row && /Лекції\.pdf/.test(row.text) && /50 МБ/.test(row.text) && !/Supabase/.test(row.text), 'рядок: ' + (row && row.text));
  });
});

/* 12.12, Микита: «ця вкладка має бути доступна в налаштуваннях, а не за
   окремим посиланням». */
scenario('«Службове» — вкладка налаштувань, з обох боків', function () {
  var V = world().ctx.V;
  function tabs(html) {
    return (html.match(/<button class="tab[^>]*>[^<]*/g) || []).map(function (b) {
      return (/is-active/.test(b) ? '*' : '') + />([^<]*)$/.exec(b)[1] + ' → ' + /data-arg="([^"]*)"/.exec(b)[1];
    }).join(', ');
  }
  same(tabs(V.settings()), '*Основне → , Службове → tech', 'у налаштуваннях');
  same(tabs(V.settingsTech()), 'Основне → , *Службове → tech', 'на самій «Службовій» — ті самі вкладки');
  ok(/data-health/.test(V.settingsTech()), 'і «Чи все ціле» — там');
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
