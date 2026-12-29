/* Сцена «Гіпербола: добуток сталий»: y = k/x (8 клас, тема 24). Запуск: node tools/trainerscene-hiperbola-test.js
   Числа пораховано руками. */
'use strict';
var X = require('./trainerscene.js'), scan = require('./trainer_look.js').scan, show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var TITLE = 'Гіпербола: добуток сталий', K = 0, AT = 1;

function words(q) { return q.caption().replace(/&gt;/g, '>').replace(/&lt;/g, '<'); }
function first(q) { return q.caption().split('\n')[0]; }
function second(q) { return words(q).split('\n')[1]; }
function dots(q) {
  return q.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r; }).map(function (x) { return [x.position.x, x.position.y]; });
}
function near(a, b) { return Math.abs(a - b) < 1e-9; }
function has(q, x, y) { return dots(q).some(function (d) { return near(d[0], x) && near(d[1], y); }); }
/** Поставити повзунок i там, де на ньому написано text. */
function put(q, i, text) {
  var r = q.range(i), step = i === AT ? 1 : 0.5;
  for (var v = r[0]; v <= r[1]; v += step) { q.drag(i, v); if (q.value(i) === text) return; }
  ok(false, 'на повзунку немає ' + text);
}
/** Сцена відкривається, але пояснює, чого не може. */
function explains(line, want) {
  var R = X.T.sceneFor(line, X.lib), said = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : R.say;
  ok(said.indexOf(want) >= 0, line + ' — пояснення: ' + said);
}

console.log('\n• Точка на гіперболі');
p = show('@hiperbola k=6, x=2', TITLE);
same(first(p), '2 · 3 = 6, площа завжди 6', 'добуток координат');
same(second(p), 'k > 0 — вітки в I і III чвертях', 'чверті');
ok(has(p, 2, 3) && has(p, -2, -3) && dots(p).length === 2, 'точка (2; 3) і симетрична (−2; −3)');
ok(/\(2; 3\)/.test(p.labels()) && /\(−2; −3\)/.test(p.labels()), 'обидві підписано: ' + p.labels());
put(p, AT, '4'); same(first(p), '4 · 1,5 = 6, площа завжди 6', 'удвічі ширше — удвічі нижче');
ok(has(p, 4, 1.5) && has(p, -4, -1.5), 'точки переїхали');
put(p, AT, '−3'); same(first(p), '(−3) · (−2) = 6, площа завжди 6', 'друга вітка');

console.log('\n• k через нуль');
put(p, AT, '2'); p.drag(K, 0);
same(p.value(K), '0', 'k = 0');
same(words(p), 'k = 0: добуток нуль — гіперболи немає\nлишається вісь x без точки 0', 'гіперболи немає');
ok(!/чверт/.test(p.caption()) && has(p, 0, 0), 'на осі — порожня точка 0');
p.drag(K, -6);
same(words(p), '2 · (−3) = −6, площа завжди 6\nk < 0 — вітки у II і IV чвертях', 'вітки перейшли');
p = show('@hiperbola k=-6, x=1.5', TITLE);
same(words(p), '1,5 · (−4) = −6, площа завжди 6\nk < 0 — вітки у II і IV чвертях', 'відʼємне k');
ok(has(p, 1.5, -4) && has(p, -1.5, 4), 'точка в IV чверті, симетрична — у II');

console.log('\n• Повзунок x не заходить у нуль');
var r = p.range(AT), seen = [];
for (var i = r[0]; i <= r[1]; i++) {
  p.drag(AT, i); seen.push(p.value(AT));
  var d = dots(p);
  if (!d.every(function (q) { return near(q[0] * q[1], -6); })) ok(false, 'x = ' + p.value(AT) + ': точка не на графіку');
}
ok(seen.indexOf('0') < 0 && seen.length > 12, 'серед ' + seen.length + ' значень x нуля немає: ' + seen.join(' '));
ok(seen.length % 2 === 0 && /^−/.test(seen[seen.length / 2 - 1]) && !/^−/.test(seen[seen.length / 2]), 'ліворуч відʼємні, праворуч додатні');

console.log('\n• Масштаб');
p = show('@hiperbola k=48, x=8', TITLE);
same(first(p), '8 · 6 = 48, площа завжди 48', 'велике k');
[[8, 6], [-8, -6]].forEach(function (q) { var s = p.at(q.concat(0)); ok(s[0] > 0 && s[0] < 360 && s[1] > 60 && s[1] < 340, 'точка (' + q.join('; ') + ') у вікні: ' + s.map(Math.round).join()); });
p = show('@hiperbola k=0.5, x=0.25', TITLE); same(first(p), '0,25 · 2 = 0,5, площа завжди 0,5', 'дробове k');
p = show('@hiperbola k=1/3, x=1', TITLE); same(first(p), '1 · [1|3] = [1|3], площа завжди [1|3]', 'k — звичайний дріб');
p = show('@hiperbola k=7, x=3', TITLE); same(first(p), '3 · [7|3] = 7, площа завжди 7', 'y — дріб');
p = show('@hiperbola k=0', TITLE); ok(/гіперболи немає/.test(p.caption()), 'k = 0 одразу');
show('@hiperbola', TITLE);

console.log('\n• Чи лежить точка на графіку (24.13, 24.17)');
p = show('@hiperbola k=28, px=-4, py=-7', TITLE);
same(words(p), '(−4) · (−7) = 28 — на графіку\nk > 0 — вітки в I і III чвертях', 'на графіку');
ok(has(p, -4, -7) && !has(p, 4, 7), 'лише дана точка');
ok(/\(−4; −7\)/.test(p.inked('#0B8A4F')), 'підпис зелений');
p.drag(K, 20); same(first(p), '(−4) · (−7) = 28 ≠ 20 — не на графіку', 'інше k');
ok(/\(−4; −7\)/.test(p.inked('#C2343A')), 'підпис червоний');
p = show('@hiperbola k=28, px=2, py=-14'); same(first(p), '2 · (−14) = −28 ≠ 28 — не на графіку', 'знак не той');
p = show('@hiperbola k=6, px=0, py=3'); same(first(p), '0 · 3 = 0 ≠ 6 — не на графіку', 'точка на осі');
p.drag(K, 0); same(first(p), 'k = 0: добуток нуль — гіперболи немає', 'k = 0 з точкою');

console.log('\n• Чого не показуємо');
explains('@hiperbola k=6, x=0', 'x ≠ 0');
explains('@hiperbola k=6, px=2', 'px і py');
refuse('@hiperbola 6/x', 'числа з назвами');

console.log('\n• Повзунки від краю до краю в трьох вікнах');
var bad = scan(['@hiperbola k=6, x=2', '@hiperbola k=-6, x=1.5', '@hiperbola k=48, x=8', '@hiperbola k=28, px=-4, py=-7', '@hiperbola k=1/3, x=1', '@hiperbola k=100, x=4']);
Object.keys(bad).forEach(function (l) { ok(!bad[l].length, l + (bad[l].length ? ': ' + bad[l].slice(0, 4).join('; ') : '')); });
X.done();
