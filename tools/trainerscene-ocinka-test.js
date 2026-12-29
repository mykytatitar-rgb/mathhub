/* Сцена «Оцінити вираз»: межі — у кутах прямокутника (8 клас, теми 25, 26). Запуск: node tools/trainerscene-ocinka-test.js
   Відповіді — з підручника (с. 181, 183) або пораховано руками. */
'use strict';
var X = require('./trainerscene.js'), scan = require('./trainer_look.js').scan, show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var TITLE = 'Оцінити вираз: межі в кутах', SAME = 'однойменні межі: менше a з меншим b', CROSS = 'протилежні межі: менше a з більшим b', ALL = 'знаки різні — перевіряємо всі кути';

function words(s) { return s.replace(/&gt;/g, '>').replace(/&lt;/g, '<'); }
function lines(q) { return words(q.caption()).split('\n'); }
function dots(q) { return q.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r; }).map(function (x) { return x.material.uniforms.open.value; }).join(''); }
/** Рядок → правило, відповідь і підстановки в кутах. */
function bounds(line, rule, answer, low, high) {
  var q = show('@ocinka ' + line, TITLE), L = lines(q), green = q.inked('#0B8A4F');
  same(L[0], rule, '  правило'); same(L[1], answer, '  відповідь');
  ok(green.split(',').length >= 2 && green.indexOf(low) >= 0 && green.indexOf(high) >= 0, '  у кутах ' + low + ' і ' + high + ': ' + green);
  return q;
}
function explains(line, want) {
  var R = X.T.sceneFor(line, X.lib), said = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : R.say;
  ok(words(said).indexOf(want) >= 0, line + ' — пояснення: ' + said.replace('\n', ' '));
}

console.log('\n• Приклад, с. 181');
p = bounds('6<a<8, 10<b<12 | a+b', SAME, '16 < a + b < 20', '6 + 10 = 16', '8 + 12 = 20');
same(dots(p), '11', 'обидва кути порожні');
bounds('6<a<8, 10<b<12 | a-b', CROSS, '−6 < a − b < −2', '6 − 12 = −6', '8 − 10 = −2');
bounds('6<a<8, 10<b<12 | ab', SAME, '60 < ab < 96', '6·10 = 60', '8·12 = 96');
bounds('6<a<8, 10<b<12 | a/b', CROSS, '[1|2] < [a|b] < [4|5]', '[6|12] = [1|2]', '[8|10] = [4|5]');
bounds('6<a<8, 10<b<12 | 3a-b/2', CROSS, '12 < 3a − [b|2] < 19', '3·6 − [12|2] = 12', '3·8 − [10|2] = 19');

console.log('\n• 26.6, 26.11, 26.12');
bounds('5<a<8, 3<b<6 | 2b/(3a)', CROSS, '[1|4] < [2b|3a] < [4|5]', '[2·3|3·8] = [1|4]', '[2·6|3·5] = [4|5]');
bounds('5<a<8, 3<b<6 | 4a+3b', SAME, '29 < 4a + 3b < 50', '4·5 + 3·3 = 29', '4·8 + 3·6 = 50');
bounds('5<a<8, 3<b<6 | 3a-6b', CROSS, '−21 < 3a − 6b < 6', '3·5 − 6·6 = −21', '3·8 − 6·3 = 6');
p = bounds('1/3<x<1/2, 1/7<y<1/4 | 28y-12x', CROSS.replace('a', 'x').replace(/b$/, 'y'), '−2 < 28y − 12x < 3', '= −2', '= 3');
p = show('@ocinka 1/3<x<1/2, 1/7<y<1/4 | y/x', TITLE); same(lines(p)[1], '[2|7] < [y|x] < [3|4]', 'частка дробів'); ok(p.inked('#0B8A4F').indexOf('[1|4] : [1|3] = [3|4]') >= 0, 'дріб на дріб — двокрапкою: ' + p.inked('#0B8A4F'));
p = bounds('15<=a<=19, 6<=b<=11 | 2(a+b)', SAME, '42 ≤ 2(a + b) ≤ 60', '2(15 + 6) = 42', '2(19 + 11) = 60');
same(dots(p), '00', 'нестрогий знак — кути входять');
p = show('@ocinka 2.5<x<2.7, 4.1<y<4.3 | xy', TITLE); same(lines(p)[1], '10,25 < xy < 11,61', 'площа прямокутника, с. 181');

console.log('\n• Повзунок: лінія від кута до кута');
p = show('@ocinka 6<a<8, 10<b<12 | a+b');
var r = p.range(0);
same(p.value(0), '18', 'спершу — посередині'); ok(/a \+ b = 18/.test(p.labels()), 'лінію підписано: ' + p.labels());
p.drag(0, r[0]); same(p.value(0), '16', 'ліворуч — найменше'); same(lines(p)[0], 'a + b = 16 лише в куті, а кут не входить', 'чому знак строгий');
p.drag(0, r[1]); same(p.value(0), '20', 'праворуч — найбільше'); same(lines(p)[1], '16 < a + b < 20', 'відповідь лишається');
p = show('@ocinka 6<=a<=8, 10<=b<=12 | a/b'); p.drag(0, 0); same(lines(p)[0], '[a|b] = [1|2] лише в куті, і кут входить', 'нестрогий знак');
/* товста лінія — всередині прямокутника й справді там, де a + b = 17 */
p = show('@ocinka 6<a<8, 10<b<12 | a+b'); for (var i = r[0]; i <= r[1] && p.value(0) !== '17'; i++) p.drag(0, i);
same(p.value(0), '17', 'повзунок на 17');

console.log('\n• Знак строгий хоч з одного боку — межа не входить');
p = show('@ocinka 1<=a<2, 3<b<=4 | a+b'); same(lines(p)[1], '4 < a + b < 6', '1 входить, 3 — ні');
p = show('@ocinka 1<=a<2, 3<=b<4 | a+b'); same(lines(p)[1], '4 ≤ a + b < 6', 'обидва 1 і 3 входять');
p = show('@ocinka 0<=a<=2, 1<b<3 | ab'); same(lines(p)[1], '0 ≤ ab < 6', 'a = 0 — добуток нуль за будь-якого b');

console.log('\n• Відʼємні числа');
bounds('-2<a<3, 1<b<4 | ab', ALL, '−8 < ab < 12', '−2·4 = −8', '3·4 = 12');
bounds('-5<a<-2, -4<b<-1 | ab', SAME, '2 < ab < 20', '−2·(−1) = 2', '−5·(−4) = 20');
bounds('-3<a<-1, 2<b<5 | a-b', CROSS, '−8 < a − b < −3', '−3 − 5 = −8', '−1 − 2 = −3');
p = show('@ocinka 8>a>6, 12>b>10 | a-b'); same(lines(p)[1], '−6 < a − b < −2', 'умову записано справа наліво');

console.log('\n• Одна літера: відрізок');
p = show('@ocinka 2<=x<=5 | 1/x', TITLE);
same(lines(p).join(' / '), 'меншому x — більше значення / [1|5] ≤ [1|x] ≤ [1|2]', 'обернене число');
p.drag(0, 0); ok(/x = 2 · /.test(p.labels() + ' · ') && /\[1\|x\] = \[1\|2\]/.test(p.labels()), 'x = 2 → 1/2: ' + p.labels());
p = show('@ocinka 10<b<12 | -b'); same(lines(p).join(' / '), 'меншому b — більше значення / −12 < −b < −10', 'множимо на −1');
p = show('@ocinka 6<a<8 | 3a'); same(lines(p).join(' / '), 'меншому a — менше значення / 18 < 3a < 24', 'множимо на 3');
p = show('@ocinka -3<a<2 | a^2'); same(lines(p).join(' / '), 'найменше — a = 0, найбільше — a = −3 / 0 ≤ a² < 9', 'квадрат: нуль усередині');
p = show('@ocinka 6<a<8, 10<b<12 | 2a'); same(lines(p)[1], '12 < 2a < 16', 'зайва умова не заважає');
show('@ocinka', TITLE);

console.log('\n• Чого не показуємо');
explains('@ocinka -1<=x<=5 | 1/x', 'знаменник не 0');
explains('@ocinka -2<b<3, 1<a<2 | a/b', 'знаменник не 0');
explains('@ocinka 1<a<8 | (a-5)^2', 'розбийте');
explains('@ocinka 6<a<8 | a+b', 'умова на b');
explains('@ocinka a>2, b>7 | a+b', '6<a<8');
explains('@ocinka 8<a<6 | 2a', 'менше');
explains('@ocinka 1<a<2, 1<b<2, 1<c<2 | a+b+c', 'дві літери');
explains('@ocinka 6<a<8', 'вираз');
refuse('@ocinka 6<a<8, 10<b<12 | a+(b', 'Зразок');

console.log('\n• Повзунки від краю до краю в трьох вікнах');
var bad = scan(['6<a<8, 10<b<12 | a+b', '6<a<8, 10<b<12 | a-b', '6<a<8, 10<b<12 | ab', '6<a<8, 10<b<12 | a/b', '6<a<8, 10<b<12 | 3a-b/2', '5<a<8, 3<b<6 | 2b/(3a)', '1/3<x<1/2, 1/7<y<1/4 | 28y-12x', '-2<a<3, 1<b<4 | ab', '2<=x<=5 | 1/x', '-3<a<2 | a^2', '6<a<8 | 1/a', '1/3<x<1/2, 1/7<y<1/4 | y/x'].map(function (s) { return '@ocinka ' + s; }));
Object.keys(bad).forEach(function (l) { ok(!bad[l].length, l + (bad[l].length ? ': ' + bad[l].slice(0, 4).join('; ') : '')); });
X.done();
