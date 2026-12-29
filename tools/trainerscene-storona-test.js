/* Сцена «Сторона квадрата — це корінь із площі» (8 клас, теми 32, 34–36). Запуск: node tools/trainerscene-storona-test.js
   Числа пораховано руками. */
'use strict';
var X = require('./trainerscene.js'), scan = require('./trainer_look.js').scan, show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var TITLE = 'Корінь — сторона квадрата';

function words(s) { return s.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/√\((\d+(?:,\d+)?)\)/g, '√$1'); }
function told(line, want, m) { var q = show(line, TITLE); same(words(q.caption()), want, m); return q; }
function count(q, text) { return q.labels().split(' · ').filter(function (t) { return words(t) === text; }).length; }
function explains(line, want) {
  var R = X.T.sceneFor(line, X.lib), said = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : R.say;
  ok(said.indexOf(want) >= 0, line + ' — пояснення: ' + said.replace('\n', ' '));
}

console.log('\n• Виносимо множник: k² квадратів площі m');
p = told('@storona k=4, m=3', '√48 = √(4^2·3) = 4√3 ≈ 6,93\n16 квадратів по 3, сторона кожного √3', '√48');
same(count(p, '3'), 16, 'шістнадцять клітинок із площею 3');
ok(count(p, '√48') === 1 && count(p, '√3') === 4, 'сторона — √48, вона ж чотири по √3: ' + words(p.labels()));
p.drag(0, 5); same(words(p.caption()), '√75 = √(5^2·3) = 5√3 ≈ 8,66\n25 квадратів по 3, сторона кожного √3', 'повзунок k = 5');
same(count(p, '3'), 25, 'двадцять пʼять клітинок');
p.drag(0, 1); same(words(p.caption()), '√3 ≈ 1,73\nодин квадрат площі 3', 'k = 1 — нічого виносити');
told('@storona k=6, m=2', '√72 = √(6^2·2) = 6√2 ≈ 8,49\n36 квадратів по 2, сторона кожного √2', '√72');
told('@storona k=3, m=4', '√36 = √(3^2·4) = 3√4 = 6\n9 квадратів по 4, сторона кожного √4', 'm — точний квадрат');
told('@storona k=2, m=8', '√32 = √(2^2·8) = 2√8 ≈ 5,66\n4 квадрати по 8, сторона кожного √8', 'як є');
told('@storona k=5, m=1', '√25 = √(5^2·1) = 5√1 = 5\n25 квадратів по 1, сторона кожного √1', 'm = 1');
told('@storona k=10, m=7', '√700 = √(10^2·7) = 10√7 ≈ 26,46\n100 квадратів по 7, сторона кожного √7', 'k = 10');

console.log('\n• Між якими цілими');
p = told('@storona S=7', '2^2 < 7 < 3^2, тож 2 < √7 < 3\n√7 ≈ 2,65', '√7');
ok(count(p, '2^2 = 4') === 1 && count(p, '3^2 = 9') === 1 && count(p, '√7') === 1, 'квадрати 4 і 9 підписано: ' + words(p.labels()));
p.drag(0, 9); same(words(p.caption()), '3^2 = 9, тож √9 = 3\nкорінь — ціле число', 'S = 9');
p.drag(0, 10); same(words(p.caption()), '3^2 < 10 < 4^2, тож 3 < √10 < 4\n√10 ≈ 3,16', 'S = 10 — уже наступний проміжок');
p.drag(0, 1); same(words(p.caption()).split('\n')[0], '1^2 = 1, тож √1 = 1', 'S = 1');
told('@storona S=50', '7^2 < 50 < 8^2, тож 7 < √50 < 8\n√50 = 5√2 ≈ 7,07', '√50');
told('@storona S=0.5', '0^2 < 0,5 < 1^2, тож 0 < √0,5 < 1\n√0,5 ≈ 0,71', 'менше одиниці');
told('@storona S=2.25', '1^2 < 2,25 < 2^2, тож 1 < √2,25 < 2\n√2,25 = 1,5', 'корінь точний, хоч і не цілий');
told('@storona S=200', '14^2 < 200 < 15^2, тож 14 < √200 < 15\n√200 = 10√2 ≈ 14,14', '√200');

console.log('\n• Більша площа — більша сторона');
p = told('@storona S=63, T=65', '63 < 65, тож √63 < √65\n√63 = 3√7 ≈ 7,94, √65 ≈ 8,06', '3√7 і √65');
ok(count(p, '√63') >= 1 && count(p, '√65') >= 1, 'обидві сторони підписано: ' + words(p.labels()));
p.drag(0, 65); same(words(p.caption()), '65 = 65, тож √65 = √65\nплощі рівні — і сторони рівні', 'рівні площі');
p.drag(0, 80); same(words(p.caption()).split('\n')[0], '80 > 65, тож √80 > √65', 'S більше');
told('@storona S=12, T=18', '12 < 18, тож √12 < √18\n√12 = 2√3 ≈ 3,46, √18 = 3√2 ≈ 4,24', '2√3 і 3√2');
told('@storona S=16, T=15', '16 > 15, тож √16 > √15\n√16 = 4, √15 ≈ 3,87', 'точний корінь');
show('@storona', TITLE);

console.log('\n• Чого не показуємо');
explains('@storona S=-4', 'додатн');
explains('@storona S=0', 'додатн');
explains('@storona k=0, m=3', 'натуральн');
explains('@storona k=2.5, m=3', 'натуральн');
explains('@storona k=40, m=3', 'до 12');
explains('@storona k=4', 'm');
explains('@storona S=7, T=-1', 'додатн');
refuse('@storona корінь', 'числа з назвами');

console.log('\n• Повзунки від краю до краю в трьох вікнах');
var bad = scan(['@storona k=4, m=3', '@storona k=6, m=2', '@storona k=12, m=5', '@storona S=7', '@storona S=50', '@storona S=0.5', '@storona S=63, T=65', '@storona S=12, T=18']);
Object.keys(bad).forEach(function (l) { ok(!bad[l].length, l + (bad[l].length ? ': ' + bad[l].slice(0, 4).join('; ') : '')); });
X.done();
