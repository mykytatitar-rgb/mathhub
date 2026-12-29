/* Сцена «Ділимо куточком»: частка, остача, відʼємники й порожні місця. Запуск: node tools/trainerscene-kutochok-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;

/** Написане на кресленні рядками, згори вниз: «x^3 + 1 | x + 1»; риска — де починається правий бік. */
function rows(p) {
  var B = p.boxes().map(function (b) { return { x: b[0], r: b[2], y: (b[1] + b[3]) / 2, h: b[3] - b[1], t: b[4] }; }).sort(function (a, b) { return a.y - b.y || a.x - b.x; }), out = [];
  B.forEach(function (b) {
    var last = out[out.length - 1];
    if (last && Math.abs(last[0].y - b.y) < 0.3 * b.h) last.push(b); else out.push([b]);
  });
  return out.map(function (R) { return R.sort(function (a, b) { return a.x - b.x; }).map(function (b) { return b.t; }).join(' '); });
}
function walkTo(p, n) { for (var i = 1; i < n; i++) p.next(); return p; }
/** Останній крок рядка line; скільки кроків — з «Крок 1 з n». */
function end(line, title) { var p = show(line, title); return walkTo(p, +/з (\d+)/.exec(p.step())[1]); }

console.log('\n• Приклади підручника, с. 328–329');
p = show('@kutochok x^3+1 | x+1', 'Ділимо куточком');
same(p.step(), 'Крок 1 з 8 · запис', 'три доданки частки — по два кроки');
same(rows(p).join(' / '), 'x^3 + 1 x + 1', 'на початку — лише ділене й дільник');
same(p.caption(), 'За спаданням степенів; пропущеним — порожні місця', 'пропущені степені');
p.next(); same(p.caption(), 'x^3 : x = x^2 — старший на старший', 'перший доданок частки');
same(rows(p).join(' / '), 'x^3 + 1 x + 1 / x^2', 'частка — під дільником');
p.next(); same(p.caption(), 'Множимо x^2 на дільник і віднімаємо', 'віднімаємо');
same(rows(p).join(' / '), 'x^3 + 1 x + 1 / x^3 + x^2 x^2 / −x^2 + 1', 'x³ + x² під діленим, лишилось −x² + 1');
walkTo(p, 6);
same(rows(p).join(' / '), 'x^3 + 1 x + 1 / x^3 + x^2 x^2 − x + 1 / −x^2 + 1 / −x^2 − x / x + 1 / x + 1 / 0', 'увесь куточок (без одруку книжки: −x² − x)');
same(p.step(), 'Крок 8 з 8 · відповідь', 'останній крок');
same(p.caption(), 'x^3 + 1 = (x + 1)(x^2 − x + 1)', 'A = B · Q');
same(p.inked('#0B8A4F'), '0', 'остача 0 — зелена');

p = end('@kutochok 2x^4-x^3+x^2-1 | x^2-3x+2');
same(rows(p).join(' / '), '2x^4 − x^3 + x^2 − 1 x^2 − 3x + 2 / 2x^4 − 6x^3 + 4x^2 2x^2 + 5x + 12 / 5x^3 − 3x^2 − 1 / 5x^3 − 15x^2 + 10x / 12x^2 − 10x − 1 / 12x^2 − 36x + 24 / 26x − 25', 'куточок зі с. 329');
same(p.caption(), '2x^4 − x^3 + x^2 − 1 = (x^2 − 3x + 2)(2x^2 + 5x + 12) + 26x − 25', 'рівність (1)');
p = walkTo(show('@kutochok 2x^4-x^3+x^2-1 | x^2-3x+2'), 7);
same(p.caption(), 'Лишилось 26x − 25: степінь менший, ніж у дільника, — це остача', 'чому спинились');

p = end('@kutochok 6x^4-5x^3+4x^2-x | 2x^2-x+1');
same(rows(p).join(' / '), '6x^4 − 5x^3 + 4x^2 − x 2x^2 − x + 1 / 6x^4 − 3x^3 + 3x^2 3x^2 − x / −2x^3 + x^2 − x / −2x^3 + x^2 − x / 0', 'другий куточок зі с. 328');

console.log('\n• Вправи: відповіді пораховано руками');
[
  ['-3x^5+5x^4+3x-1 | -x^2+x+1', '−3x^5 + 5x^4 + 3x − 1 = (−x^2 + x + 1)(3x^3 − 2x^2 + x − 1) + 3x'],
  ['2x^4-5x^3-2x^2-x-6 | x+1', '2x^4 − 5x^3 − 2x^2 − x − 6 = (x + 1)(2x^3 − 7x^2 + 5x − 6)'],
  ['2x^5+5x^3+6x-7 | x^3+x', '2x^5 + 5x^3 + 6x − 7 = (x^3 + x)(2x^2 + 3) + 3x − 7'],
  ['x^7-1 | x^3+x+1', 'x^7 − 1 = (x^3 + x + 1)(x^4 − x^2 − x + 1) + 2x^2 − 2'],
  ['x^4+x^2+1 | x+5', 'x^4 + x^2 + 1 = (x + 5)(x^3 − 5x^2 + 26x − 130) + 651'],
  ['x^6-3x^5-x^4+2x^3+3x^2+x-3 | x-3', 'x^6 − 3x^5 − x^4 + 2x^3 + 3x^2 + x − 3 = (x − 3)(x^5 − x^3 − x^2 + 1)'],
  ['x^5+8x^4+24x^3+35x^2+28x+12 | x+2', 'x^5 + 8x^4 + 24x^3 + 35x^2 + 28x + 12 = (x + 2)(x^4 + 6x^3 + 12x^2 + 11x + 6)'],
  ['x^2+1 | 2x+1', 'x^2 + 1 = (2x + 1)([1|2]x − [1|4]) + [5|4]']                    // дробові: x² : 2x = x/2; −x/2 : 2x = −1/4
].forEach(function (t) { same(end('@kutochok ' + t[0]).caption(), t[1], t[0]); });
/** Одразу відповідь, лише у звичайному вікні. */
function quick(a) { return X.H.page(X.T.sceneFor('@kutochok ' + a, X.lib).code, { w: 360, h: 420, page: true, state: { step: 99 } }); }
[
  ['x^6-1 | x-1', 'x^6 − 1 = (x − 1)(x^5 + x^4 + x^3 + x^2 + x + 1)'],
  ['x^3 | 3x-1', 'x^3 = (3x − 1)([1|3]x^2 + [1|9]x + [1|27]) + [1|27]'],
  ['0,5x^2-1 | x+2', '[1|2]x^2 − 1 = (x + 2)([1|2]x − 1) + 1'],
  // запис не за спаданням, дужки, інша літера
  ['1+x^3 | 1+x', 'x^3 + 1 = (x + 1)(x^2 − x + 1)'],
  ['(x-1)^2(x+2) | x-1', 'x^3 − 3x + 2 = (x − 1)(x^2 + x − 2)'],
  ['a^2-4 | a-2', 'a^2 − 4 = (a − 2)(a + 2)'],
  ['-x^2-x | x+1', '−x^2 − x = (x + 1) · (−x)'],
  ['3x^2+5 | x', '3x^2 + 5 = x · 3x + 5'],
  ['6 | 4', '6 = 4 · [3|2]'],
  ['x^2-2x | -x', 'x^2 − 2x = −x(−x + 2)'],
  ['4x^2+2 | 2', '4x^2 + 2 = 2(2x^2 + 1)']
].forEach(function (t) { var q = quick(t[0]); same(q.caption(), t[1], t[0]); ok(!X.wrong(q, [360, 420]).length, 'написи не налазять'); });

console.log('\n• Крайні випадки');
p = show('@kutochok x+1 | x^2+1');
same(p.caption(), 'Степінь діленого менший, ніж у дільника: частка 0, остача x + 1', 'ділити нічого');
same(rows(p).join(' / '), 'x + 1 x^2 + 1 / 0', 'частка 0');
ok(end('@kutochok').error() === '', 'без параметрів теж щось показує');
[['x^2+1 | 0', 'на нуль'], ['x^2+1 | x-x', 'на нуль'], ['x^2+1', 'дільник'], ['sqrt(x)+1 | x', 'многочлен'], ['x^2+a | x', 'одна літера'], ['1/x | x', 'многочлен'], ['x^9-1 | x-1', 'кроків']].forEach(function (t) {
  var R = X.T.sceneFor('@kutochok ' + t[0], X.lib), e = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : 'немає коду: ' + R.say;
  ok(/^Сцена не побудувалась:/.test(e) && e.indexOf(t[1]) > 0, t[0] + ' → ' + e.replace('\n', ' '));
});
refuse('@kutochok x^2+(1 | x', 'Зразок: «@kutochok');

console.log('\n• Стовпці й розмір');
p = X.H.page(X.T.sceneFor('@kutochok 2x^4-5x^3-2x^2-x-6 | x+1', X.lib).code, { w: 340, h: 300, page: true, state: { step: 9 } });
var B = p.boxes();
var cubes = B.filter(function (b) { return /x\^3$/.test(b[4]) && b[4] !== '2x^3'; });
ok(cubes.length >= 4 && cubes.every(function (b) { return Math.abs(b[2] - cubes[0][2]) < 3; }), 'x³ — один під одним: ' + cubes.map(function (b) { return b[4] + '→' + Math.round(b[2]); }).join(', '));
/** Останній крок у вікні телефона і найдрібніша формула на ньому. */
function end340(a) { return X.H.page(X.T.sceneFor('@kutochok ' + a, X.lib).code, { w: 340, h: 300, page: true, state: { step: 99 } }); }
function least(q) { return 1.1 * Math.min.apply(null, q.boxes().map(function (b) { return b[3] - b[1]; })) / 1.4; }
var q;
['2x^4-5x^3-2x^2-x-6 | x+1', 'x^5+8x^4+24x^3+35x^2+28x+12 | x+2', 'x^7-1 | x^3+x+1', 'x^4+x^2+1 | x+5', '-3x^5+5x^4+3x-1 | -x^2+x+1', 'x^5-9x^4+26x^3-18x^2-27x+27 | x^2-4x+3'].forEach(function (a) {
  var h = least(end340(a));
  ok(h >= 12, a + ' у вікні 340×300: формула ' + h.toFixed(1) + ' px');
});
q = end340('x^5+8x^4+24x^3+35x^2+28x+12 | x+2');
same(q.caption(), 'A = (x + 2)(x^4 + 6x^3 + 12x^2 + 11x + 6)', 'довга рівність у вузькому вікні — без діленого');
ok(least(q) >= 12, 'і куточок під нею не дрібніє: ' + least(q).toFixed(1) + ' px');
X.done();
