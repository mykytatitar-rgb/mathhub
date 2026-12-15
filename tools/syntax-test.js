/* Кожен скрипт, який вантажать сторінки, хоча б розбирається.

   Запуск:  node tools/syntax-test.js

   15.12, коли зміни ділились на окремі коміти, в одному проміжному стані
   app.js мав рядок посеред переліку дій — синтаксична помилка, кабінет не
   відкрився б зовсім. Усі 25 інших перевірок при цьому пройшли: app.js і ще
   15 скриптів сторінок жодна з них не завантажує. Тут — усе, що вантажать
   index.html і share.html (зі своїх файлів і вбудоване), і sw.js. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } }
function scriptsWord(n) {
  var t = n % 10, h = n % 100;
  return n + (t === 1 && h !== 11 ? ' скрипт' : t >= 2 && t <= 4 && (h < 12 || h > 14) ? ' скрипти' : ' скриптів');
}

/** '' — розбирається; інакше де й що не так. */
function problem(name, code) {
  try { new vm.Script(code, { filename: name }); return ''; }
  catch (e) { return String(e.stack).split('\n')[0] + ' — ' + e.message; }
}

/** Скрипти сторінки так, як їх бачить браузер: зі своїх файлів, вбудовані
    і ті, що вбудований код підвантажує сам (рушій дошки на сторінці учня). */
function scripts(page) {
  var html = fs.readFileSync(path.join(ROOT, page), 'utf8'), list = [];
  html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, function (all, attrs, body) {
    var type = /\btype="([^"]*)"/.exec(attrs);
    if (type && !/javascript/.test(type[1])) return all;          // дані, а не код
    var src = /\bsrc="([^"?#]+)/.exec(attrs);
    if (src && /^(https?:)?\/\//.test(src[1])) return all;         // чужий сервер — не наш код
    list.push(src ? { name: src[1], file: src[1] } : { name: page + ', вбудований №' + (list.length + 1), code: body });
    if (!src) loaded(body).forEach(function (f) { list.push({ name: f, file: f }); });
    return all;
  });
  return list;
}

/** Що підвантажує вбудований код: loadScript('share/engine/…') і перелік ENGINE. */
function loaded(code) {
  var files = [], m, re = /'(share\/engine\/[a-z0-9-]+\.js)/g;
  while ((m = re.exec(code))) files.push(m[1]);
  var engine = /var ENGINE = \[([^\]]*)\]/.exec(code);
  if (engine) engine[1].replace(/'([a-z0-9-]+)'/g, function (all, n) { files.push('share/engine/' + n + '.js'); return all; });
  return files.filter(function (f, i) { return files.indexOf(f) === i; });
}

function check(title, list) {
  console.log('• ' + title);
  var bad = list.map(function (s) {
    if (s.code !== undefined) return problem(s.name, s.code);
    var file = path.join(ROOT, s.file);
    if (!fs.existsSync(file)) return s.name + ' — файлу немає, браузер отримає 404';
    return problem(s.name, fs.readFileSync(file, 'utf8'));
  }).filter(Boolean);
  ok(!bad.length, scriptsWord(list.length) + (bad.length ? ', і не все гаразд:\n      ' + bad.join('\n      ') : ' — усі розбираються'));
}

var cabinet = scripts('index.html'), student = scripts('share.html');
check('Кабінет (index.html)', cabinet);
ok(cabinet.some(function (s) { return s.name === 'assets/js/app.js'; }), 'серед них app.js — інакше перевірка нічого б не важила');
check('Сторінка учня (share.html)', student);
ok(student.some(function (s) { return s.name === 'share/engine/board.js'; }), 'серед них рушій дошки, який сторінка підвантажує сама');
check('Офлайн-копія сайту (sw.js)', [{ name: 'sw.js', file: 'sw.js' }]);

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
