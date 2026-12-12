/* Копія на компʼютері (assets/js/diskcopy.js).

   Запуск:  node tools/diskcopy-test.js

   09.12 у Chrome Микити не стало 1252 з 2419 картинок дошок; 894 вдалося
   дістати з копії від 12.11, решта (додані 13.11–04.12) жили лише в
   браузері й на заблокованому Supabase. Тепер кожна картинка лягає ще й
   файлом у теку на компʼютері, а раз на день туди ж — уся база.

   Справжні matfolder.js і diskcopy.js; сховище браузера й файлова система —
   підставні, у памʼяті (tools/fakefs.js). */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  ok(a === b, m + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}

var folder = require('./fakefs').folder;

/* Світ: тека (або її немає), сховище браузера з картинками, база. */
function world(opts) {
  opts = opts || {};
  var root = opts.noFolder ? null : folder('Вектор', opts.perm);
  var idb = opts.idb || {};
  var ls = {};
  var dbDoc = opts.db || { students: [{ id: 's1', name: 'Michael' }], lessons: [] };
  var ctx = {
    console: { log: console.log, warn: function () {}, error: console.error },
    Promise: Promise, JSON: JSON, Object: Object, String: String, Error: Error, Blob: Blob, File: File,
    Date: Date, setTimeout: function () {}, setInterval: function () {},
    showDirectoryPicker: function () { return Promise.resolve(root); },
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); }
    },
    S: {
      exportJSON: function () { return JSON.stringify(dbDoc); },
      db: function () { return dbDoc; },
      readFailed: function () { return opts.readFailed || {}; }
    },
    ImgStore: {
      available: function () { return true; },
      put: function (k, b) { idb[k] = b; return Promise.resolve(); },
      get: function (k) { return Promise.resolve(idb[k] || null); },
      keys: function () { return Promise.resolve(Object.keys(idb)); }
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['matfolder', 'diskcopy'].forEach(function (n) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/' + n + '.js'), 'utf8'), ctx, { filename: n + '.js' });
  });
  var kv = {};
  ctx.MatFolder.useStore({
    get: function (k) { return Promise.resolve(k in kv ? kv[k] : null); },
    set: function (k, v) { kv[k] = v; return Promise.resolve(); },
    del: function (k) { delete kv[k]; return Promise.resolve(); }
  });
  var w = { ctx: ctx, root: root, idb: idb, ls: ls, IS: ctx.ImgStore, DC: ctx.DiskCopy, MF: ctx.MatFolder };
  w.connect = function () { return root ? w.MF.connect() : Promise.resolve(false); };
  w.imgs = function () { return root && root.kids['Картинки дошок'] ? root.kids['Картинки дошок'].kids : {}; };
  return w;
}

function png(text) { return new Blob([text], { type: 'image/png' }); }
function text(b) { return b ? b.text() : Promise.resolve(null); }
function flush() { return new Promise(function (r) { setImmediate(r); }).then(function () { return new Promise(function (r) { setTimeout(r, 5); }); }); }

var tests = [];
function scenario(name, fn) { tests.push([name, fn]); }

scenario('Вставив картинку — вона лягає файлом у теку на компʼютері', function () {
  var w = world();
  return w.connect().then(function () {
    return w.IS.put('img_a1', png('трикутник'));
  }).then(flush).then(function () {
    ok(!!w.imgs()['img_a1.png'], 'на диску: Вектор/Картинки дошок/img_a1.png');
    return text(w.imgs()['img_a1.png'] && w.imgs()['img_a1.png'].data);
  }).then(function (t) {
    same(t, 'трикутник', 'вміст той самий');
  });
});

scenario('Браузер картинку загубив — береться з теки й повертається в браузер', function () {
  var w = world();
  return w.connect().then(function () {
    return w.IS.put('img_b2', png('парабола'));
  }).then(flush).then(function () {
    delete w.idb['img_b2'];                       // браузер «забув»
    return w.IS.get('img_b2');
  }).then(text).then(function (t) {
    same(t, 'парабола', 'дошка отримує картинку з диска');
    ok(!!w.idb['img_b2'], 'і вона знову лежить у браузері');
  });
});

scenario('Картинки, що вже були в браузері, переносяться на диск по одній, без повторів', function () {
  var w = world({ idb: { img_c1: png('1'), img_c2: png('2'), img_c3: png('3') } });
  return w.connect().then(function () {
    return w.DC.sweep();
  }).then(function (n) {
    same(n, 3, 'перенесено 3');
    same(Object.keys(w.imgs()).sort().join(' '), 'img_c1.png img_c2.png img_c3.png', 'усі три на диску');
    var before = w.root.writes;
    return w.DC.sweep().then(function (n2) {
      same(n2, 0, 'вдруге нічого не переносить');
      same(w.root.writes, before, 'і нічого не перезаписує');
      w.root.opens = 0;
      return w.DC.sweep();
    }).then(function () {
      same(w.root.opens, 0, 'і файлів, що вже на диску, не відкриває: їх там тисячі, а обхід що пів години');
    });
  });
});

/* «Чи все ціле» питає, що з бракованого в браузері лежить на диску. Картинок
   там тисячі — тека перелічується раз на запит, а не на кожен ключ. */
scenario('Які ключі мають копію в «Картинках дошок»: тека перелічується раз, без дозволу — жодного', function () {
  var w = world({ idb: { img_f1: png('1'), img_f2: png('2') } }), listed = 0;
  return w.connect().then(function () {
    return w.DC.sweep();
  }).then(function () {
    var dir = w.root.kids['Картинки дошок'], keys = dir.keys;
    dir.keys = function () { listed++; return keys.call(dir); };
    return w.DC.present(['img_f1', 'img_nope', 'img_f2']);
  }).then(function (have) {
    same(have.join(), 'img_f1,img_f2', 'лише ті, що лежать у теці');
    same(listed, 1, 'тека перелічена один раз');
    w.root.perm = 'prompt';                               // після перезапуску Chrome
    return w.DC.present(['img_f1']);
  }).then(function (have) { same(have.length, 0, 'без дозволу — нічого не обіцяємо'); });
});

/* Файл на диску зʼявляється порожнім, а вміст лягає наприкінці запису. Запис
   зірвався — і порожній файл лишався назавжди: «копія є», хоча її немає. */
scenario('Місце на диску скінчилось посеред запису — порожній файл не лишається, копія ляже згодом', function () {
  var w = world({ idb: { img_g1: png('коло') } });
  return w.connect().then(function () {
    w.root.full = true;
    return w.DC.sweep();
  }).then(function (n) {
    same(n + ' / ' + Object.keys(w.imgs()).length, '0 / 0', 'нічого не записано — і на диску нічого');
    w.root.full = false;
    return w.DC.sweep();
  }).then(function (n) {
    same(n, 1, 'місце зʼявилось — картинка перенесена');
    return text(w.imgs()['img_g1.png'].data);
  }).then(function (t) { same(t, 'коло', 'цілою'); });
});

function leftEmpty(w, name) {              // вкладку закрили посеред запису
  return w.root.getDirectoryHandle('Картинки дошок', { create: true }).then(function (d) { return d.getFileHandle(name, { create: true }); });
}

scenario('Вкладку закрили посеред запису: порожній файл на диску — не копія', function () {
  var w = world({ idb: { img_h1: png('конус') } });
  return w.connect().then(function () {
    return Promise.all([leftEmpty(w, 'img_h1.png'), leftEmpty(w, 'img_h2.png')]);
  }).then(function () {
    return w.DC.present(['img_h1', 'img_h2']);
  }).then(function (have) {
    same(have.join(), '', '«Чи все ціле» такого за копію не рахує');
    return w.IS.get('img_h2');
  }).then(function (b) {
    ok(b === null && !w.idb['img_h2'], 'дошці — «немає», а не порожня картинка, і в браузер порожнє не лягає');
    return w.DC.sweep();
  }).then(function (n) {
    same(n, 1, 'те, що є в браузері, переписано');
    return text(w.imgs()['img_h1.png'].data);
  }).then(function (t) { same(t, 'конус', 'тепер копія справжня'); });
});

scenario('Запис копії бази зірвався — копія минулої середи лишається цілою, а сьогоднішня ляже згодом', function () {
  var w = world(), wed = new Date(2026, 11, 9, 10, 0), next = new Date(2026, 11, 16, 10, 0);
  return w.connect().then(function () { return w.DC.snapshot(wed); }).then(function () {
    w.root.full = true;
    return w.DC.snapshot(next);
  }).then(function (did) {
    same(did, false, 'не записано');
    return text(w.root.kids['Копії бази'].kids['база (середа).json'].data);
  }).then(function (t) {
    ok(/Michael/.test(t || ''), 'копія минулої середи на місці');
    w.root.full = false;
    return w.DC.snapshot(next);
  }).then(function (did) { same(did, true, 'того ж дня — друга спроба вдалася'); });
});

/* Книжка на сотні мегабайтів, знайдена в «Картинках дошок», щоразу лягала
   цілою в сховище браузера — те саме, яке таких книжок і не втримало. */
scenario('Книжка з диска відкривається з диска, у сховище браузера не повертається', function () {
  var w = world({ idb: { file_k1: new Blob(['книжка'], { type: 'application/pdf' }) } });
  return w.connect().then(function () { return w.DC.sweep(); }).then(function () {
    delete w.idb['file_k1'];
    return w.IS.get('file_k1');
  }).then(text).then(function (t) {
    same(t, 'книжка', 'відкривається');
    ok(!w.idb['file_k1'], 'у браузері її немає');
  });
});

scenario('Вкладення на диску іншого розміру, ніж записано, — не воно', function () {
  var w = world({ idb: { file_m1: new Blob(['12345'], { type: 'application/pdf' }) } });
  return w.connect().then(function () { return w.DC.sweep(); }).then(function () {
    return Promise.all([w.DC.present(['file_m1'], { file_m1: 5 }), w.DC.present(['file_m1'], { file_m1: 9 }), w.DC.present(['file_m1'], {})]);
  }).then(function (r) {
    same(r.map(function (x) { return x.length; }).join(), '1,0,1', 'той самий розмір — є; інший — немає; невідомий — є');
  });
});

scenario('Теки немає — кабінет працює як досі, на диск нічого', function () {
  var w = world({ noFolder: true });
  return w.IS.put('img_d1', png('x')).then(flush).then(function () {
    return w.IS.get('img_d1');
  }).then(text).then(function (t) {
    same(t, 'x', 'картинка читається з браузера');
    return w.IS.get('img_nope');
  }).then(function (b) {
    same(b, null, 'якої немає ніде — null, без помилки');
    return w.DC.sweep();
  }).then(function (n) { same(n, 0, 'перенесення без теки — 0'); });
});

scenario('Раз на день уся база лягає в «Копії бази» з назвою дня тижня', function () {
  var w = world();
  var wed = new Date(2026, 11, 9, 10, 0);          // середа
  return w.connect().then(function () {
    return w.DC.snapshot(wed);
  }).then(function (did) {
    ok(did === true, 'записано');
    var f = w.root.kids['Копії бази'] && w.root.kids['Копії бази'].kids['база (середа).json'];
    ok(!!f, 'на диску: Вектор/Копії бази/база (середа).json');
    return text(f && f.data);
  }).then(function (t) {
    ok(/Michael/.test(t || ''), 'усередині — справжня база');
    return w.DC.snapshot(new Date(2026, 11, 9, 18, 0));
  }).then(function (again) {
    ok(again === false, 'того ж дня вдруге не пише');
    return w.DC.snapshot(new Date(2026, 11, 10, 9, 0));
  }).then(function (thu) {
    ok(thu === true && !!w.root.kids['Копії бази'].kids['база (четвер).json'], 'наступного дня — новий файл');
  });
});

scenario('Порожню або непрочитану базу в копію не пишемо — вона б затерла добру', function () {
  var empty = world({ db: { students: [], lessons: [] } });
  var broken = world({ readFailed: { doc: true } });
  return Promise.all([empty.connect(), broken.connect()]).then(function () {
    return Promise.all([empty.DC.snapshot(new Date(2026, 11, 9)), broken.DC.snapshot(new Date(2026, 11, 9))]);
  }).then(function (r) {
    ok(r[0] === false && !empty.root.kids['Копії бази'], 'порожня база — не записано');
    ok(r[1] === false && !broken.root.kids['Копії бази'], 'непрочитана база — не записано');
  });
});

scenario('Тека чекає дозволу (після перезапуску Chrome) — нічого не пишемо й не питаємо', function () {
  var w = world({ perm: 'prompt' });
  w.MF.useStore({
    get: function (k) { return Promise.resolve(k === 'root' ? w.root : null); },
    set: function () { return Promise.resolve(); }, del: function () { return Promise.resolve(); }
  });
  return w.IS.put('img_e1', png('y')).then(flush).then(function () {
    same(Object.keys(w.imgs()).length, 0, 'без дозволу на диск не пишемо');
    return w.DC.snapshot(new Date(2026, 11, 9));
  }).then(function (did) { ok(did === false, 'і копію бази теж'); });
});

(function next(i) {
  if (i >= tests.length) {
    console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
    process.exit(fails ? 1 : 0);
  }
  console.log('\n• ' + tests[i][0]);
  Promise.resolve().then(tests[i][1]).catch(function (e) { ok(false, 'впало: ' + (e && e.stack || e)); })
    .then(function () { next(i + 1); });
})(0);
