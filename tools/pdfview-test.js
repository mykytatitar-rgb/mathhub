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

console.log('\n' + (fails ? '✗ ' + fails + ' з ' + (fails + passes) : '✓ усі ' + passes));
process.exit(fails ? 1 : 0);
