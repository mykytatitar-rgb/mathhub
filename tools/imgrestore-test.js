/* Картинки з резервної копії — без чіпання самої бази.

   Запуск:  node tools/imgrestore-test.js

   09.12.26 на дошці Michael 211 картинок стали порожніми рамками: у браузері
   їх немає, старий сервер їх не віддає. 137 із них лежать у копії від
   12.11 (файл на 439 МБ). Повна «Відновити з копії» замінила б усю базу
   листопадовою — тож потрібне інше: дописати лише картинки, яких бракує,
   читаючи файл шматками (цілим він уклав би вкладку). */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var passed = 0, fails = 0;
function ok(c, m) { if (c) { passed++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

function load(local) {
  var puts = {};
  var ctx = {
    console: console, Promise: Promise, JSON: JSON, Math: Math, Object: Object, Array: Array,
    String: String, RegExp: RegExp, Error: Error, setTimeout: setTimeout,
    ImgStore: {
      available: function () { return true; },
      keys: function () { return Promise.resolve(Object.keys(local)); },
      put: function (k, b) { puts[k] = b; local[k] = b; return Promise.resolve(); },
      fromDataURL: function (u) { return Promise.resolve({ from: u }); }
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'assets/js/imgrestore.js'), 'utf8'), ctx);
  return { R: ctx.ImgRestore, puts: puts };
}

var backup = JSON.stringify({
  students: [{ id: 's1', name: 'Михайло — «учень»' }],
  boards: [{ lessonId: 'L1', slides: [{ items: [{ t: 'i', k: 'img_a' }, { t: 'i', k: 'img_b' }] }] }],
  _images: { img_a: 'data:image/webp;base64,AAAA', img_b: 'data:image/png;base64,BBBBBBBB', img_c: 'data:image/webp;base64,CC' }
}, null, 2);

var runs = [3, 7, 64, 1 << 20].map(function (chunk) {
  return function () {
    console.log('\n• шматки по ' + chunk + ' байт');
    var t = load({ img_a: 'вже тут' });
    return t.R.fromBackup(new Blob([backup]), { want: ['img_a', 'img_b'], chunk: chunk }).then(function (r) {
      ok(Object.keys(t.puts).join() === 'img_b', 'дописано лише відсутню й потрібну (img_b)');
      ok(t.puts.img_b && t.puts.img_b.from === 'data:image/png;base64,BBBBBBBB', 'картинка ціла, не обрізана на межі шматків');
      ok(r.found === 3 && r.added === 1 && r.had === 1, 'підсумок: у копії 3, дописано 1, вже була 1');
    });
  };
});

runs.push(function () {
  console.log('\n• не копія — відмова без запису');
  var t = load({});
  return t.R.fromBackup(new Blob(['{"hello":1}']), { want: ['img_a'] }).then(function (r) {
    ok(r.found === 0 && r.added === 0, 'нічого не знайдено й не записано');
  });
});

runs.reduce(function (p, f) { return p.then(f); }, Promise.resolve()).then(function () {
  console.log('\n' + passed + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
}, function (e) { console.log('впало:', e && e.stack || e); process.exit(1); });
