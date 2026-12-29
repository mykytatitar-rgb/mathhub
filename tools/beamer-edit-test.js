// Правка напису: зміст (tx) ↔ текст у полі й назад без втрат.
// node tools/beamer-edit-test.js
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');

// MathJax і полотно — підставні: запамʼятовуємо, які формули просили набрати
var asked = [], win = { console: console, XMLSerializer: function () {} };
win.window = win;
win.MathJax = { tex2svg: function (tex) {
  asked.push(tex);
  return { querySelector: function (s) { return s === 'svg' ? { getAttribute: function () { return '0 -700 2000 900'; }, childNodes: [] } : null; } };
} };
win.document = { createElement: function () { return { getContext: function () { return { measureText: function (s) { return { width: s.length * 17 }; } }; } }; } };
vm.createContext(win);
['share/engine/frac.js', 'assets/js/beamer.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), win, { filename: f }); });
var B = win.Beamer, fails = 0, n = 0;

function eq(name, got, want) {
  n++;
  var g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { fails++; console.log('ПРОВАЛ', name, '\n  є:    ', g, '\n  треба:', w); }
}

var tx = {
  title: 'Виділення квадрата',
  blocks: [
    { kind: 'math', tex: 'y = ax^2 + bx + c' },
    { kind: 'text', tex: 'Звідси $D = b^2 - 4ac$' },
    { kind: 'item', tex: 'перший пункт' },
    { kind: 'figure', tex: 'парабола' }
  ],
  lang: 'uk'
};

var text = B.toLines(tx);
eq('у текст', text,
  '# Виділення квадрата\n$$ y = ax^2 + bx + c $$\nЗвідси $D = b^2 - 4ac$\n- перший пункт\n(рисунок: парабола)');
eq('назад без втрат', B.fromLines(text, tx), tx);

// правка однієї формули міняє лише її
var edited = B.fromLines(text.split('+ c $$').join('+ C $$'), tx);
eq('правка формули', edited.blocks[0], { kind: 'math', tex: 'y = ax^2 + bx + C' });
eq('решта ціла', edited.blocks.slice(1), tx.blocks.slice(1));

// без заголовка; порожні рядки пропускаються; мова лишається
eq('без заголовка', B.fromLines('$$a$$\n\n$$ b $$', { lang: 'en' }),
  { title: '', blocks: [{ kind: 'math', tex: 'a' }, { kind: 'math', tex: 'b' }], lang: 'en' });

eq('заголовок — лише перший рядок', B.fromLines('$$a$$\n# b', {}).title, '');

/* 22.12: «символ дробу усюди має бути горизонтальним! усюди!!!!» — і на слайді, і в написі, і у файлі .tex. */
var fr = { title: 'Частка: 3/4 класу', blocks: [
  { kind: 'text', tex: 'Взяти 1/2 зошита і $a/b$ до 60 км/год' },
  { kind: 'item', tex: 'похила = (сума катетів + 1)/2 чи √(1/2)' },
  { kind: 'math', tex: 'x = (y^2 + 1)/2' },
  { kind: 'figure', tex: 'трикутник, x²/2' }] };
function drawn(color) {
  asked.length = 0;
  var svg = B.previewSvg(fr, color);
  return { tex: asked.slice(), words: svg.replace(/<text[^>]*>/g, '').replace(/<\/text>/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() };
}
var FR = ['\\frac{3}{4}', '\\frac{1}{2}', '\\frac{a}{b}', '\\frac{\\text{сума катетів} + 1}{2}', '\\sqrt{\\frac{1}{2}}', 'x = \\frac{y^2 + 1}{2}'];
eq('слайд: дроби набирає MathJax', drawn().tex, FR.concat('\\frac{x^{2}}{2}'));
eq('слайд: словами лишились слова й одиниці', drawn().words, 'Частка: класу Взяти зошита і до 60 км/год похила = чи (трикутник, )');
eq('напис замість почерку', drawn('#000').tex.filter(function (t, i, all) { return all.indexOf(t) === i; }), FR);
eq('поле правки — як написано', B.toLines(fr).split('\n')[1], 'Взяти 1/2 зошита і $a/b$ до 60 км/год');
eq('файл .tex', B.toTex([fr]).split('\n').filter(function (l) { return /frac/.test(l); }), [
  '\\begin{frame}[t]{Частка: $\\frac{3}{4}$ класу}', 'Взяти $\\frac{1}{2}$ зошита і $\\frac{a}{b}$ до 60 км/год',
  '  \\item похила = $\\frac{\\text{сума катетів} + 1}{2}$ чи $\\sqrt{\\frac{1}{2}}$', '  x = \\frac{y^2 + 1}{2}', '\\textit{(трикутник, $\\frac{x^{2}}{2}$)}']);

console.log(fails ? fails + ' з ' + n + ' провалено' : 'Гаразд: ' + n + ' перевірок');
process.exit(fails ? 1 : 0);
