/* Тека матеріалів на компʼютері (assets/js/matfolder.js).

   Запуск:  node tools/matfolder-test.js

   Книжки на сотні мегабайтів у сховищі браузера не трималися: 05.12 у
   Chrome Микити не було жодного файлу понад 50 МБ, хоча матеріали на
   459–1230 МБ значились «лише на компʼютері». Тепер файл лягає копією у
   звичайну теку — окремо для кожного учня, — і кабінет читає його звідти.

   Справжній matfolder.js; файлова система — підставна, у памʼяті, з тим
   самим набором викликів, що й у Chrome (File System Access API). */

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

function world(opts) {
  opts = opts || {};
  var picked = opts.root === undefined ? folder('Вектор') : opts.root;
  var kv = {};
  var ctx = {
    console: { log: console.log, warn: function () {}, error: console.error },
    Promise: Promise, JSON: JSON, Object: Object, String: String, Error: Error, Blob: Blob, File: File,
    showDirectoryPicker: opts.unsupported ? undefined : function (o) {
      if (!picked) return Promise.reject(Object.assign(new Error('abort'), { name: 'AbortError' }));
      if (!o || o.mode !== 'readwrite') picked.perm = 'prompt';      // просили лише читати — писати ще не можна
      return Promise.resolve(picked);
    }
  };
  ctx.window = ctx;
  // сховище браузера — підставне: що є, те й віддає
  var idb = opts.idb || {};
  ctx.ImgStore = { get: function (k) { return Promise.resolve(idb[k] || null); } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/matfolder.js'), 'utf8'), ctx, { filename: 'matfolder.js' });
  var MF = ctx.MatFolder;
  MF.useStore({
    get: function (k) { return Promise.resolve(k in kv ? kv[k] : null); },
    set: function (k, v) { kv[k] = v; return Promise.resolve(); },
    del: function (k) { delete kv[k]; return Promise.resolve(); }
  });
  return { MF: MF, root: picked, kv: kv, IS: ctx.ImgStore, idb: idb, ctx: ctx };
}

function pdf(name, text) { return new File([text], name, { type: 'application/pdf' }); }
function text(f) { return f ? f.text() : Promise.resolve(null); }

var tests = [];
function scenario(name, fn) { tests.push([name, fn]); }

scenario('Тека ще не вибрана — нічого не пишемо, кабінет працює як досі', function () {
  var w = world();
  return w.MF.state().then(function (s) {
    same(s, 'none', 'стан — теки немає');
    return w.MF.save('file_a', 'Родрік', pdf('Книга.pdf', 'x'));
  }).then(function (p) {
    same(p, null, 'без теки — не записано');
    same(Object.keys(w.root.kids).length, 0, 'на диску порожньо');
  });
});

scenario('Вибрав теку — файл лягає в теку учня й читається звідти', function () {
  var w = world();
  return w.MF.connect().then(function (okd) {
    ok(okd === true, 'тека підключена');
    return w.MF.save('file_a', 'Родрік', pdf('Книга.pdf', 'корені'));
  }).then(function (p) {
    same(p, 'Родрік/Книга.pdf', 'шлях — тека учня й імʼя файлу');
    ok(!!w.root.kids['Родрік'] && !!w.root.kids['Родрік'].kids['Книга.pdf'], 'на диску: Вектор/Родрік/Книга.pdf');
    return w.MF.read('file_a');
  }).then(text).then(function (t) {
    same(t, 'корені', 'відкривається саме цей файл');
    return w.MF.state();
  }).then(function (s) { same(s, 'granted', 'стан — дозволено'); });
});

scenario('Сховище браузера файлу не має — бере з диска (так відкриваються книжки)', function () {
  var w = world({ idb: { file_small: new Blob(['з браузера']) } });
  w.MF.hook(w.IS);
  return w.MF.connect().then(function () {
    return w.MF.save('file_big', 'Mila', pdf('AA HL 2.pdf', 'книжка'));
  }).then(function () {
    return Promise.all([w.IS.get('file_big').then(text), w.IS.get('file_small').then(text), w.IS.get('nope')]);
  }).then(function (r) {
    same(r[0], 'книжка', 'немає в браузері — з диска');
    same(r[1], 'з браузера', 'є в браузері — як було');
    same(r[2], null, 'немає ніде — null, як досі');
  });
});

scenario('Те саме імʼя в теці учня: той самий розмір — не переписуємо, інший — поруч «(2)»', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.MF.save('k1', 'Аня', pdf('Тиждень.pdf', 'aaaa'));
  }).then(function () {
    return w.MF.save('k2', 'Аня', pdf('Тиждень.pdf', 'bbbb'));        // той самий розмір
  }).then(function (p) {
    same(p, 'Аня/Тиждень.pdf', 'той самий файл — те саме місце');
    same(w.root.writes, 1, 'вдруге не переписано (книжку на гігабайт — тим паче)');
    return w.MF.save('k3', 'Аня', pdf('Тиждень.pdf', 'інший, довший'));
  }).then(function (p) {
    same(p, 'Аня/Тиждень (2).pdf', 'інший файл з тим самим імʼям — поруч, нічого не затерто');
    return w.MF.read('k1').then(text);
  }).then(function (t) { same(t, 'aaaa', 'перший на місці'); });
});

scenario('Той самий матеріал для другого учня — копія і в його теку, читається звідти, де лежав', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.MF.save('k', 'Родрік', pdf('Картка.pdf', 'дроби'));
  }).then(function () {
    return w.MF.save('k', 'Аня', pdf('Картка.pdf', 'дроби'));
  }).then(function (p) {
    same(p, 'Аня/Картка.pdf', 'копія в теці другого учня');
    same(w.kv['p:k'], 'Родрік/Картка.pdf', 'ключ і далі веде до першої копії');
  });
});

/* Рецензія 09.12 (K1): учня перейменували, стару теку стерли — повернутий
   файл лягав у нову теку, а ключ і далі вів у стару, якої вже немає. */
scenario('Повернення зниклого файлу (remap): ключ переходить на нову копію, хоч старий шлях і памʼятався', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.MF.save('k', 'Родрік', pdf('Книга.pdf', 'корені'));
  }).then(function () {
    delete w.root.kids['Родрік'];                               // стару теку стерли з диска
    return w.MF.save('k', 'Родрік Л.', pdf('Книга.pdf', 'корені'), { remap: true });
  }).then(function (p) {
    same(p, 'Родрік Л/Книга.pdf', 'копія — у теці під новим імʼям учня');
    same(w.kv['p:k'], 'Родрік Л/Книга.pdf', 'ключ веде до неї, а не в стару теку');
    return w.MF.read('k').then(text);
  }).then(function (t) { same(t, 'корені', 'і відкривається'); });
});

/* Перевірка «Чи все ціле» питає саме це: книжки з теки в сховищі браузера
   немає — і не має бути, — але на компʼютері вона є й відкривається. */
scenario('Що відкривається з теки: є шлях і сам файл; без шляху, без файлу чи без дозволу — ні', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.MF.save('file_a', 'Родрік', pdf('Книга.pdf', 'x'));
  }).then(function () {
    return w.MF.save('file_b', 'Родрік', pdf('Зошит.pdf', 'y'));
  }).then(function () {
    delete w.root.kids['Родрік'].kids['Зошит.pdf'];          // файл стерли з диска руками
    return w.MF.present(['file_a', 'file_b', 'file_c']);
  }).then(function (keys) {
    same(keys.join(), 'file_a', 'лише той, що справді лежить у теці');
    w.root.perm = 'prompt';                                     // після перезапуску Chrome
    return w.MF.present(['file_a']);
  }).then(function (keys) {
    same(keys.length, 0, 'без дозволу — нічого не обіцяємо');
  });
});

/* Рецензія 09.12 (K4): книжку A стерли з теки руками, а тоді додали іншу з
   тим самим імʼям — вона лягла на звільнене місце, і ключ A тепер веде до
   чужого файлу. Видає це розмір, записаний при додаванні. */
scenario('Що відкривається з теки: за шляхом лежить файл іншого розміру — це вже не той файл', function () {
  var w = world(), oldBook = pdf('Книга.pdf', 'старе видання'), newBook = pdf('Книга.pdf', 'нове видання, інший розмір');
  return w.MF.connect().then(function () {
    return w.MF.save('file_a', 'Родрік', oldBook);
  }).then(function () {
    delete w.root.kids['Родрік'].kids['Книга.pdf'];          // стерли з теки руками
    return w.MF.save('file_b', 'Родрік', newBook);           // інша книжка — на звільнене імʼя
  }).then(function () {
    same(w.kv['p:file_a'], w.kv['p:file_b'], 'обидва ключі ведуть на той самий шлях');
    return w.MF.present(['file_a', 'file_b', 'file_c'], { file_a: oldBook.size, file_b: newBook.size });
  }).then(function (keys) {
    same(keys.join(), 'file_b', 'відкривається лише той, чий розмір збігся');
    return w.MF.present(['file_a']);
  }).then(function (keys) {
    same(keys.join(), 'file_a', 'розміру не дали — як досі, вистачає самого файлу');
    return w.MF.present(['file_a'], { file_a: undefined, file_b: newBook.size });
  }).then(function (keys) {
    same(keys.join(), 'file_a', 'розмір не записано — звинувачувати нема в чому');
  });
});

/* Рецензія 10.12: «Вектор» перенесли в інше місце. Chrome памʼятає дозвіл
   на стару теку, тож кабінет вважав її підключеною: нічого не читалось, а
   вибрати нову було ніде. */
scenario('Теку перенесли чи стерли — її просять вибрати знову, і після вибору книжки на місці', function () {
  var w = world(), moved, picks = 0;
  return w.MF.connect().then(function () { return w.MF.save('file_a', 'Родрік', pdf('Книга.pdf', 'книжка')); }).then(function () {
    moved = folder('Вектор');
    moved.kids = w.root.kids;
    w.root.gone = true;
    w.ctx.showDirectoryPicker = function () { picks++; return Promise.resolve(moved); };
    return w.MF.state();
  }).then(function (st) {
    same(st, 'none', 'стан — «теки немає», а не «підключено»');
    return w.MF.connect();
  }).then(function (did) {
    same(did + ' / ' + picks, 'true / 1', 'відкрилось вікно вибору теки');
    return w.MF.state();
  }).then(function (st) {
    same(st, 'granted', 'підключено');
    return w.MF.read('file_a');
  }).then(function (f) { return f && f.text(); }).then(function (t) { same(t, 'книжка', 'книжка відкривається за старим ключем'); });
});

scenario('Теку не вдалося прочитати, бо диск зайнятий, — вона є, вибирати знову не просимо', function () {
  var w = world();
  return w.MF.connect().then(function () {
    w.root.keys = function () {
      return { next: function () { return Promise.reject(Object.assign(new Error('busy'), { name: 'NotReadableError' })); } };
    };
    return w.MF.state();
  }).then(function (st) { same(st, 'granted', 'стан — підключено'); });
});

scenario('На «дозволити теку?» сказали «Ні» — не підключено, і вікна вибору теки не показуємо', function () {
  var w = world(), picks = 0;
  return w.MF.connect().then(function () {
    w.root.perm = 'prompt';                                     // після перезапуску Chrome
    w.root.refuse = true;
    w.ctx.showDirectoryPicker = function () { picks++; return Promise.resolve(w.root); };
    return w.MF.connect();
  }).then(function (did) { same(did + ' / ' + picks, 'false / 0', 'відмова — це відмова'); });
});

/* Рецензія 10.12: помітки, зроблені в книжці просто в теці, міняють її
   розмір — і вона назавжди лишалась «Бракує», хоч і відкривалась. */
scenario('Що відкривається з теки: книжку дописали просто в теці — інший розмір, але це вона; порожня — ні', function () {
  var w = world(), book = pdf('Книга.pdf', 'книжка'), file;
  return w.MF.connect().then(function () {
    return w.MF.save('file_a', 'Родрік', book);
  }).then(function () { return w.MF.save('file_b', 'Родрік', pdf('Зошит.pdf', 'інший файл')); }).then(function () {
    file = w.root.kids['Родрік'].kids['Книга.pdf'];
    file.data = new Blob(['книжка з помітками на полях']);
    return w.MF.present(['file_a'], { file_a: book.size, file_b: 10 });
  }).then(function (keys) {
    same(keys.join(), 'file_a', 'на її місце ніхто інший не претендує — отже, вона');
    file.data = new Blob([]);
    return Promise.all([w.MF.present(['file_a'], { file_a: book.size }), w.MF.read('file_a')]);
  }).then(function (r) { same(r[0].length + ' / ' + r[1], '0 / null', 'порожній файл книжкою не є — і порожнім не відкривається'); });
});

/* Рецензія 09.12 (K5): після перезапуску Chrome тека чекає дозволу, і
   прочитати з неї не можна нічого — але книжки там є. Чи має ключ шлях у
   теці, видно й без дозволу. */
scenario('Які ключі мають шлях у теці — видно й без дозволу, і дозволу ніхто не питає', function () {
  var w = world(), asked = 0;
  return w.MF.connect().then(function () {
    return w.MF.save('file_a', 'Родрік', pdf('Книга.pdf', 'x'));
  }).then(function () {
    w.root.perm = 'prompt';                                     // після перезапуску Chrome
    w.root.requestPermission = function () { asked++; return Promise.resolve('granted'); };
    return w.MF.mapped(['file_a', 'file_b']);
  }).then(function (keys) {
    same(keys.join(), 'file_a', 'лише той, що має шлях');
    same(asked + ' / ' + w.root.perm, '0 / prompt', 'дозволу не питали');
  });
});

scenario('Імена тек: заборонені у Windows знаки прибрано, порожнє — «Бібліотека»', function () {
  var w = world();
  same(w.MF.folderName('Миша (València)'), 'Миша (València)', 'звичайне — як є');
  same(w.MF.folderName('А/Б: "клас"?'), 'А Б клас', 'слеші, двокрапки, лапки — геть');
  same(w.MF.folderName('Саша. '), 'Саша', 'крапка й пробіл у кінці — геть (Windows їх не любить)');
  same(w.MF.folderName(''), 'Бібліотека', 'без учня — «Бібліотека»');
});

scenario('Після перезапуску браузера дозвіл знову питається — до того з диска не читаємо', function () {
  var w = world();
  return w.MF.connect().then(function () {
    return w.MF.save('k', 'Родрік', pdf('Книга.pdf', 'x'));
  }).then(function () {
    w.root.perm = 'prompt';
    return Promise.all([w.MF.state(), w.MF.read('k'), w.MF.save('k2', 'Родрік', pdf('Інша.pdf', 'y'))]);
  }).then(function (r) {
    same(r[0], 'prompt', 'стан — треба дозволити');
    same(r[1], null, 'без дозволу не читаємо (і не питаємо посеред уроку)');
    same(r[2], null, 'і не пишемо');
    return w.MF.connect();
  }).then(function (okd) {
    ok(okd === true, 'дотик «Дозволити» — та сама тека, без нового вибору');
    return w.MF.read('k').then(text);
  }).then(function (t) { same(t, 'x', 'знову читається'); });
});

scenario('Браузер без доступу до тек (телефон) чи передумав вибирати — тихо нічого', function () {
  var a = world({ unsupported: true });
  var b = world({ root: null });
  return Promise.all([a.MF.state(), a.MF.connect(), b.MF.connect(), b.MF.state()]).then(function (r) {
    same(r[0], 'unsupported', 'телефон — не підтримується');
    same(r[1], false, 'і підключити нічого');
    same(r[2], false, 'передумав у вікні вибору — false, без помилки');
    same(r[3], 'none', 'теки як не було');
  });
});

(function run(i) {
  if (i >= tests.length) {
    console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
    process.exit(fails ? 1 : 0);
  }
  console.log('• ' + tests[i][0]);
  Promise.resolve().then(tests[i][1]).catch(function (e) {
    fails++; console.log('  ✗ впало: ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join(' | '));
  }).then(function () { run(i + 1); });
})(0);
