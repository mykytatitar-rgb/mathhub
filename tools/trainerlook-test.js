/* «Подивитись на тему»: чи знаходить усі рядки показу, чи бачить зламане креслення, чи цілими лягають знімки.

   Запуск:  node tools/trainerlook-test.js

   Самі знімки (Chrome) тут не робляться: їх дивиться людина. */
'use strict';
var L = require('./trainer_look.js'), B = require('./trainer_build.js'), fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) { a = JSON.stringify(a); b = JSON.stringify(b); ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')')); }

console.log('• Рядки показу');
var P = B.parse(['@title Т', '@lead Гачок', '@scene terezy', '## Один', ': $1$', '@scene @modul c=1, r=5', '## Два', ': $2$', '%% 1', 'Приклад', '= $1$', '~ y = x^2',
  '== 1.1 1', 'Задача', '1) раз', '= $1$', '~ @modul c=1, r=5', '~ @axb', '2) два', '= $2$'].join('\n'));
same(L.linesOf(P), ['@terezy', '@modul c=1, r=5', 'y = x^2', '@axb'], 'гачок, аркуші, приклади, пункти задач — і кожен раз');

console.log('• Що просять показати');
function asked() { var o = L.asked([].slice.call(arguments)); return [o.id, o.what, o.phone, o.scenes.map(function (q) { return q.line + (q.step ? ' → ' + q.step : ''); })]; }
same(asked('a8/13'), ['a8/13', 'check', false, []], 'нічого — перевірка запису');
same(asked('a8/13', '--dir=C:/x', '13.1,13.5', '--phone'), ['a8/13', '13.1,13.5', true, []], 'задачі на телефоні');
same(asked('a8/13', '@odz 1/x + 3/(x-5) | x', 'y = x^2', '@terezy a=3 #2'), ['a8/13', 'scenes', false, ['@odz 1/x + 3/(x-5) | x', 'y = x^2', '@terezy a=3 → 2']], 'рядки креслень: кожен — окремо, риска в ньому своя, #2 — другий крок');

console.log('• Креслення');
var LIB = {
  dobra: { t: 'Добра', code: "S.view2d({ x: [0, 10], y: [0, 6], fit: true }); S.param('w', { min: 1, max: 9, value: 5, label: 'w' }); S.build(function (p) { S.rect(0, 0, 9, 3, { label: '$a$' }); });" },
  tisna: { t: 'Тісна', code: "S.view2d({ x: [0, 10], y: [0, 6], fit: true }); S.param('w', { min: 0.2, max: 9, value: 9, label: 'w' }); S.build(function (p) { S.rect(0, 0, p.w, 3, { label: '$abc$' }); });" },
  upala: { t: 'Упала', code: "S.steps(['раз', 'два']); S.build(function (p) { if (p.step) S.nema(); S.point([0, 0]); });" },
  naisna: { t: 'Одне на одному', code: "S.view2d({ x: [0, 4], y: [0, 4], fit: true }); S.build(function () { S.label('abc', [1, 1], { at: 'c' }); S.label('xyz', [1, 1], { at: 'c' }); });" }
};
var R = L.scan(['@dobra', '@tisna', '@upala', '@naisna', '@nema', 'y = x^2'], LIB);
same([R['@dobra'], R['y = x^2']], [[], []], 'ціле креслення й графік рушієм дошки — без зауважень');
ok(R['@tisna'].length && R['@tisna'].every(function (s) { return /: не влізло: abc$/.test(s) && !/^340/.test(s); }) && / w = 0,2: /.test(R['@tisna'][0]), 'повзунок до краю: напис не вліз — ' + R['@tisna'][0]);
ok(R['@upala'].some(function (s) { return /Крок 2.*помилка/.test(s); }), 'помилка на другому кроці — ' + R['@upala'][0]);
ok(R['@naisna'].some(function (s) { return /abc/.test(s) && /xyz/.test(s); }), 'напис на написі — ' + R['@naisna'][0]);
ok(/^не показується/.test(R['@nema'][0]), 'сцени немає — ' + R['@nema'][0]);

console.log('• Знімки поруч');
var S = [300, 1200, 500, 900, 700, 1500, 400].map(function (h) { return { w: 1000, h: h }; }), pages = L.lay(S, 0.7, 1200), all = [].concat.apply([], pages);
same(all.map(function (q) { return q.i; }), [0, 1, 2, 3, 4, 5, 6], 'кожен — раз, у тому самому порядку');
ok(pages.length > 1 && pages.every(function (p) { return p.every(function (q) { return q.y === 0 || q.y + S[q.i].h * 0.7 <= 1200; }); }), 'не вищі за аркуш: аркушів ' + pages.length);
ok(pages.every(function (p) { return p.every(function (a, i) { return p.slice(0, i).every(function (b) { return a.x !== b.x || a.y >= b.y + S[b.i].h * 0.7 || b.y >= a.y + S[a.i].h * 0.7; }); }); }), 'і не один на одному');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
