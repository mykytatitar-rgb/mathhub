/* Сторінка учня: що написано під дошкою — конспект, матеріали, домашнє.

   Запуск:  node tools/studentpage-test.js

   Справжні share/engine/frac.js і share/engine/student.js. Сама дошка — board-test.js, надсилання — share-test.js. */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

/** Сторінка: files — які файли рушія вона встигла завантажити. Повертає розділи: ключ → те, що читає учень. */
function read(meta, canWrite, files) {
  var w = {};
  w.window = w;
  vm.createContext(w);
  files.forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'share/engine', f + '.js'), 'utf8'), w, { filename: f }); });
  var said = {};
  w.StudentBoard.sections(meta, canWrite).forEach(function (s) {
    said[s.key] = s.html.replace(/<span class="mf-frac"><span class="mf-num">(.*?)<\/span><span class="mf-den">(.*?)<\/span><\/span>/g, '[$1|$2]').replace(/<[^>]*>/g, '¦').replace(/¦+/g, '¦');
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

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
