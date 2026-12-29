/* Сцена «Складний радикал»: √(s ± 2√d) — пара p + q = s, pq = d і квадрат зі стороною √p ± √q.
   Запуск: node tools/trainerscene-podviinyi-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, ok = X.ok, refuse = X.refuse, p;
/** Дріб — 1/2, корінь — √27, крапка — без пропусків: порівнюємо зміст, а не набір. */
function plain(s) { return String(s).replace(/√\((\d+)\)/g, '√$1').replace(/ · /g, '·').replace(/&gt;/g, '>').replace(/&lt;/g, '<'); }
function same(got, want, m) { X.same(plain(got), plain(want), m); }
function has(q, list, m) { var L = plain(q.labels()).split('·').map(function (s) { return s.trim(); }); ok(list.every(function (t) { return L.indexOf(t) >= 0; }), m + ': ' + L.join(' ; ')); }
function broken(line, want) { var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: 360, h: 420, page: true }); ok(q.error().indexOf(want) >= 0, line + ' — пояснення: ' + q.error()); }
/** Кожна пара в кожному вікні — чисто. */
function clean(line) {
  var code = X.T.sceneFor(line, X.lib).code, bad = [];
  [[340, 300], [360, 420], [1000, 460]].forEach(function (z) {
    var q = X.H.page(code, { w: z[0], h: z[1], page: true }), r = q.range(0);
    for (var i = r[0]; i <= r[1]; i++) { q.drag(0, i, 30); X.wrong(q, z).forEach(function (s) { bad.push(z.join('×') + ', q = ' + i + ': ' + s); }); }
  });
  ok(!bad.length, line + ' — чисто для кожної пари' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
}

console.log('\n• Сума');
p = show('@podviinyi s=12, d=27', 'Складний радикал');
same(p.caption(), '9 + 3 = 12, 9·3 = 27\n√(12 + 2√27) = 3 + √3', 'приклад 8: відкрито на потрібній парі');
same(p.value(0), '3', 'повзунок — менше число пари'); same(p.range(0).slice(0, 2).join(), '1,6', 'від 11 + 1 до 6 + 6');
ok(plain(p.inked('#0B8A4F')).split(',').slice(0, 2).join() === '9 + 3,27', 'пара з добутком 27 — зелена: ' + p.inked('#0B8A4F'));
has(p, ['√27', '9', '3', '√3'], 'квадрат: 9, 3 і два √27, сторони 3 і √3');
same(p.labels().split(' · ').filter(function (t) { return t === '√(27)'; }).length, '2', 'прямокутників √27 — рівно два'); has(p, ['площа 12 + 2√27'], 'разом');
p.drag(0, 2); same(p.caption(), '10 + 2 = 12, 10·2 = 20\nзамало: треба 27', '20 < 27');
p.drag(0, 4); same(p.caption(), '8 + 4 = 12, 8·4 = 32\nзабагато: треба 27', '32 > 27');
p.drag(0, 6); same(p.caption().split('\n')[0], '6 + 6 = 12, 6·6 = 36', 'найбільший добуток');
p = show('@podviinyi s=10, d=21'); same(p.caption(), '7 + 3 = 10, 7·3 = 21\n√(10 + 2√21) = √7 + √3', '35.50');
p = show('@podviinyi s=28, d=27'); same(p.caption(), '27 + 1 = 28, 27·1 = 27\n√(28 + 2√27) = √27 + 1 = 3√3 + 1', 'корінь ще й спрощується');
p = show('@podviinyi s=10, d=9'); same(p.caption().split('\n')[1], '√(10 + 2√9) = 3 + 1 = 4', 'обидва — квадрати');

console.log('\n• Різниця');
p = show('@podviinyi мінус, s=3, d=2', 'Складний радикал'); same(p.caption(), '2 + 1 = 3, 2·1 = 2\n√(3 − 2√2) = √2 − 1 > 0', 'більший корінь — перший');
p = show('@podviinyi мінус, s=28, d=27'); same(p.caption().split('\n')[1], '√(28 − 2√27) = 3√3 − 1 > 0', 'корінь спрощено'); same(p.inked('#0B8A4F').split(',').pop(), 'площа 28 − 2√(27)', 'зелений квадрат — 28 − 2√27');
p = show('@podviinyi мінус, s=10, d=21'); same(p.caption(), '7 + 3 = 10, 7·3 = 21\n√(10 − 2√21) = √7 − √3 > 0', '35.49');
p = show('@podviinyi мінус, s=10, d=9'); same(p.caption().split('\n')[1], '√(10 − 2√9) = 3 − 1 = 2 > 0', '3 − 1');
p = show('@podviinyi мінус, s=6, d=9'); same(p.caption().split('\n')[1], '√(6 − 2√9) = 0', '3 + 3: різниця — нуль');
p = show('@podviinyi мінус, s=4, d=9'); same(p.caption().split('\n')[1], 'під коренем 4 − 2√9 < 0', 'такого кореня немає');

console.log('\n• Пари немає');
p = show('@podviinyi s=12, d=30'); same(p.caption().split('\n')[1], 'добутку 30 немає — так не спростити', '27 є, 32 є, а 30 — ні'); same(p.inked('#0B8A4F'), '', 'зеленого немає');
p.drag(0, 1); same(p.caption(), '11 + 1 = 12, 11·1 = 11\nдобутку 30 немає — так не спростити', 'і за будь-якої пари');
p = show('@podviinyi s=5, d=100'); same(p.caption().split('\n')[1], 'добутку 100 немає — так не спростити', 'завелике d');
p = show('@podviinyi s=2, d=1'); same(p.caption(), '1 + 1 = 2, 1·1 = 1\n√(2 + 2√1) = 1 + 1 = 2', 'найменше s');
show('@podviinyi', 'Складний радикал');
broken('@podviinyi s=2,5, d=1', 'натуральні'); broken('@podviinyi s=1, d=1', 'натуральні'); refuse('@podviinyi щось, s=3, d=2', 'мінус');

['s=12, d=27', 's=28, d=27', 's=100, d=99', 'мінус, s=3, d=2', 'мінус, s=28, d=27', 'мінус, s=10, d=21'].forEach(function (a) { clean('@podviinyi ' + a); });
X.done();
