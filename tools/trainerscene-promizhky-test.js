/* Сцена «Проміжки на прямій»: кожна умова своїм рядком, унизу — спільне, разом чи наслідок.
   Запуск: node tools/trainerscene-promizhky-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var GREEN = '#17B26A', RED = '#E5484D', VIOLET = '#4B3FDB', BLUE = '#1358F5', AMBER = '#F79009';

function round(v) { return Math.round(v * 1000) / 1000 + 0; }
function hex(x) { return '#' + x.material.uniforms.color.value.getHexString().toUpperCase(); }
function up(L) { return L.sort(function (a, b) { return a[0] - b[0]; }); }
/** Точки цього кольору: «○−2 ●3»; дрібних (цілі) не беремо. */
function dots(p, color) {
  return up(p.drawn(function (x) { var U = x.material.uniforms; return U && U.open && hex(x) === color && U.r.value > 5; })
    .map(function (x) { return [round(x.position.x), x.material.uniforms.open.value ? '○' : '●']; })).map(function (d) { return d[1] + d[0]; }).join(' ');
}
/** Горизонтальні товсті лінії цього кольору: «−2..3»; край вікна — «…». */
function bars(p, color) {
  var L = p.at([0, 0])[0], W = p.at([1, 0])[0] - L;
  function name(v) { var x = L + v * W; return x < 1 || x > p.width - 1 ? '…' : String(round(v)); }
  return up(p.drawn(function (x) {
    var U = x.material.uniforms, G = x.geometry.attributes;
    return U && U.dash && hex(x) === color && U.width.value >= 4 && G.a.array[1] === G.b.array[1];
  }).map(function (x) { return [x.geometry.attributes.a.array[0], x.geometry.attributes.b.array[0]]; })).map(function (d) { return name(d[0]) + '..' + name(d[1]); }).join(' ');
}
/** Скільки малих зелених кружечків — цілих чисел. */
function wholes(p) { return up(p.drawn(function (x) { var U = x.material.uniforms; return U && U.open && hex(x) === GREEN && U.r.value <= 5; }).map(function (x) { return [round(x.position.x)]; })).join(' '); }
function plain(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
function text(p) { return plain(p.caption()).replace('\n', ' | '); }
/** Написи цього кольору. */
function inked(p, color) { return plain(p.inked(color)); }
function open(line, title) { var q = show('@promizhky ' + line, title); q.width = 360; return q; }
function go(p, v) {
  for (var i = p.range(0)[0]; i <= p.range(0)[1]; i++) { p.drag(0, i, 3); if (p.value(0) === v) { p.drag(0, i); return p; } }
  ok(false, 'на повзунку немає ' + v);
  return p;
}

console.log('\n• Рядки з опису');
p = open('x>=1/2 і x<=5', 'Проміжки на прямій');
same(text(p), 'Спільне: [[1|2]; 5] — відрізок | тобто [1|2] ≤ x ≤ 5', 'вступний приклад § 29');
same(bars(p, VIOLET), '0.5..…', 'перша умова — промінь до краю'); same(bars(p, BLUE), '…..5', 'друга — з другого боку');
same(bars(p, GREEN), '0.5..5', 'спільне — між ними'); same(dots(p, GREEN), '●0.5 ●5', 'обидва кінці входять');
same(inked(p, VIOLET), 'x ≥ [1|2]', 'підпис першої її кольором'); same(inked(p, BLUE), 'x ≤ 5', 'і другої');

p = open('x>-2 і x<3'); same(text(p), 'Спільне: (−2; 3) — відкритий відрізок | тобто −2 < x < 3', 'приклад 1'); same(dots(p, GREEN), '○-2 ○3', 'кінці не входять'); same(dots(p, VIOLET), '○-2', 'і в рядку теж');
p = open('x<=-2 або x=1'); same(text(p), 'Разом: (−∞; −2] ∪ {1}', 'приклад 7: точка додається'); same(bars(p, GREEN), '…..-2', 'промінь'); same(dots(p, GREEN), '●-2 ●1', 'і точка'); same(dots(p, BLUE), '●1', 'x = 1 — сама точка'); same(bars(p, BLUE), '', 'без лінії');
p = open('x>-1 і x!=0'); same(text(p), 'Спільне: (−1; 0) ∪ (0; +∞)', 'приклад 5: точку викинуто'); same(dots(p, GREEN), '○-1 ○0', 'обидві порожні'); same(bars(p, BLUE), '…..0 0..…', 'x ≠ 0 — уся пряма без точки'); same(bars(p, GREEN), '-1..0 0..…', 'результат із двох частин');
p = open('-3<=x<2'); same(text(p), '[−3; 2) — відрізок, відкритий справа', 'подвійна нерівність'); same(dots(p, GREEN), '●-3 ○2', 'лівий кінець входить'); same(inked(p, '#0B8A4F'), '−3 ≤ x < 2', 'умова підписана');
p = open('x>5 у x>2'); same(text(p), 'Так: друга умова — наслідок першої | (5; +∞) лежить у (2; +∞)', 'наслідок'); same(bars(p, GREEN), '5..…', 'перша множина'); same(bars(p, RED), '', 'зайвого немає');
p = open('x>2 у x>5'); same(text(p), 'Ні: 3 підходить першій, другій — ні | (2; +∞) не лежить у (5; +∞)', 'навпаки — ні'); same(bars(p, RED), '2..5', 'червоне — що не влізло'); same(dots(p, RED), '○2 ●5', '5 теж не влізло');

p = open('цілі, x>=7 і x<a, a=10.5'); same(text(p), 'a = 10,5: [7; 10,5) | цілих — 4: 7; 8; 9; 10', '29.44'); same(wholes(p), '7 8 9 10', 'чотири точки');
go(p, '10'); same(text(p), 'a = 10: [7; 10) | цілих — 3: 7; 8; 9', '10 ще не входить'); go(p, '11'); same(text(p), 'a = 11: [7; 11) | цілих — 4: 7; 8; 9; 10', 'a = 11 — ще чотири');
go(p, '11,1'); same(text(p), 'a = 11,1: [7; 11,1) | цілих — 5: 7; 8; 9; 10; 11', 'далі — пʼять'); go(p, '7'); same(text(p), 'a = 7: спільних чисел немає: ∅', 'x ≥ 7 і x < 7');
p = open('x>3a-1 у x>-a/2, a=1'); same(text(p), 'a = 1: так, друга умова — наслідок першої | (2; +∞) лежить у (−0,5; +∞)', 'приклад 6 § 28'); same(inked(p, VIOLET), 'x > 3a − 1 = 2', 'межа — числом');
go(p, '2/7'.replace(/(\d)\/(\d)/, '[$1|$2]')); same(text(p), 'a = [2|7]: так, множини рівні | (−[1|7]; +∞) лежить у (−[1|7]; +∞)', 'рівні межі теж підходять');
go(p, '0'); same(text(p), 'a = 0: ні, 0 підходить першій, другій — ні | (−1; +∞) не лежить у (0; +∞)', 'a = 0');
p = open('x<9 і x>=0 і x!=4'); same(text(p), 'Спільне: [0; 4) ∪ (4; 9)', 'три умови'); same(dots(p, GREEN), '●0 ○4 ○9', 'кінці'); same(bars(p, AMBER), '…..4 4..…', 'третій рядок');
p = open('(−∞; 3] ∪ [5; 7)'); same(text(p), 'Разом: (−∞; 3] ∪ [5; 7)', 'проміжки'); same(bars(p, GREEN), '…..3 5..7', 'два шматки'); same(dots(p, GREEN), '●3 ●5 ○7', 'кінці');

console.log('\n• Задачі підручника');
p = open('x<=5 і x>=5'); same(text(p), 'Спільне: {5} — одне число', 'с. 196'); same(dots(p, GREEN), '●5', 'точка');
p = open('x>5 і x<5'); same(text(p), 'Спільних чисел немає: ∅', 'с. 196: порожньо'); same(bars(p, GREEN) + dots(p, GREEN), '', 'зеленого немає');
p = open('x!=2 або x!=7'); same(text(p), 'Разом: (−∞; +∞) — усі числа', '29.34'); same(bars(p, GREEN), '…..…', 'уся пряма');
p = open('[-1; 7] і [4; 9]'); same(text(p), 'Спільне: [4; 7] — відрізок | тобто 4 ≤ x ≤ 7', '29.6(1)');
p = open('(-inf; 2.6) і (2.8; +inf)'); same(text(p), 'Спільних чисел немає: ∅', '29.6(4)');
p = open('цілі, [-5.2; 1]'); same(text(p), '[−5,2; 1] | цілих — 7: −5; −4; −3; −2; −1; 0; 1', '29.4(3)');
p = open('цілі, [-10.8; 1.6]'); same(text(p), '[−10,8; 1,6] | цілих — 12: −10; −9; …; 1', '29.5(3): найменше й найбільше');
p = open('цілі, x>-3.4'); same(text(p), '(−3,4; +∞) | найменше ціле — −3', '28.1(3)'); p = open('цілі, x<-4'); same(text(p), '(−∞; −4) | найбільше ціле — −5', '28.2(1)');
p = open('цілі, 1/3<x<2/3'); same(text(p), '([1|3]; [2|3]) | цілих чисел немає', 'жодного');
p = open('0.2<=x<102'); same(text(p), '[0,2; 102) — відрізок, відкритий справа', '29.3(3)');
p = open('1/6<x<=15/7'); same(text(p), '([1|6]; [15|7]] — відрізок, відкритий зліва', '29.3(2)');
p = open('-10/3<x<=7.5'); same(text(p), '(−[10|3]; 7,5] — відрізок, відкритий зліва', '29.17');
p = open('2x-1>=0 і 5-x>=0'); same(text(p), 'Спільне: [0,5; 5] — відрізок | тобто 0,5 ≤ x ≤ 5', 'нерозвʼязані нерівності теж'); same(inked(p, VIOLET), '2x − 1 ≥ 0', 'підпис — як в умові');
p = open('x-2<0, -2x<=10'); same(text(p), 'Спільне: [−5; 2) — відрізок, відкритий справа | тобто −5 ≤ x < 2', '29.1: кома — теж «і»');
p = open('|x|>=1 і x!=-2 і x!=2'); same(text(p), 'Спільне: (−∞; −2) ∪ (−2; −1] ∪ [1; 2) ∪ (2; +∞)', 'тема 32: область');
p = open('x^2*(x+1)>0'); same(text(p), '(−1; 0) ∪ (0; +∞)', 'приклад 5 просто з умови');
p = open('|x-5|=x-5'); same(text(p), '[5; +∞) — промінь | тобто x ≥ 5', 'модуль');
p = open('0x>=-2'); same(text(p), '(−∞; +∞) — усі числа', '28: x зникає'); p = open('0x<-9'); same(text(p), 'Розвʼязків немає: ∅', 'і навпаки');
p = open('x>2 і (x=1 або x=3)'); same(text(p), 'Відповідь: {3} — одне число', '29.35(1)'); same(dots(p, BLUE) + dots(p, AMBER), '●1●3', 'кожна умова в дужках — свій рядок');
p = open('(x>-3 і x<0) або x>1'); same(text(p), 'Відповідь: (−3; 0) ∪ (1; +∞)', 'система в сукупності');
p = open('a<=x<=a+8 і x>=4, a=1'); same(text(p), 'a = 1: [4; 9] | довжина 5', '29.48'); go(p, '−4'); same(text(p), 'a = −4: {4}', 'дотик в одній точці');
p = open('x>=a і x>-1, a=-1'); same(text(p), 'a = −1: (−1; +∞)', '29.41: сильніша строга'); p = open('b>=2 і b<k, k=5'); same(text(p), 'k = 5: [2; 5) | довжина 3', 'змінна — b, параметр — k'); same(p.slider(0), 'k', 'повзунок — k');
p = open('(a; 5] і x>1, a=2'); same(text(p), 'a = 2: (2; 5] | довжина 3', 'літера в проміжку'); go(p, '6'); same(text(p), 'a = 6: спільних чисел немає: ∅', 'лівий кінець перейшов правий');
p = open('(x-a)^2*(x-2)>=0, a=1'); same(text(p), 'a = 1: {1} ∪ [2; +∞)', 'приклад 8'); go(p, '3'); same(text(p), 'a = 3: [2; +∞)', 'a ≥ 2');
p = open('x<1/3 у x<1'); same(text(p), 'Так: друга умова — наслідок першої | (−∞; [1|3]) лежить у (−∞; 1)', '28.28');
p = open('x>5 і x<5 у x>7'); same(text(p), 'Так: порожня множина — в будь-якій | ∅ лежить у (7; +∞)', '28.29(4)');

console.log('\n• Крайні випадки');
p = open('x>=sqrt(2) і x<100'); same(text(p), 'Спільне: [√(2); 100) — відрізок, відкритий справа | тобто √(2) ≤ x < 100', 'корінь і далека межа');
p = open('y>1 і y<2'); same(text(p), 'Спільне: (1; 2) — відкритий відрізок | тобто 1 < y < 2', 'інша літера'); open('x<1 або (2; 3) або [4; 5] або x>7'); open('');
[['x>a і x<b', 'лише одна'], ['m>2 і m<k', 'k=5'], ['x>', 'Не прочитав'], ['(x>1 і x<2', 'Не прочитав'], ['привіт', 'Не прочитав'], ['x>1 у x>2 у x>3', 'рівно дві']].forEach(function (t) {
  var R = X.T.sceneFor('@promizhky ' + t[0], X.lib), P = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : R.say;
  ok(P.indexOf(t[1]) >= 0, t[0] + ' — пояснення: ' + P.replace(/\n/g, ' '));
});
console.log('\n• Кожне положення повзунка — чисте');
['цілі, x>=7 і x<a, a=10.5', 'x>3a-1 у x>-a/2, a=1', 'a<=x<=a+8 і x>=4, a=1', 'x<2 і x<=a'].forEach(function (t) {
  [[340, 300], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor('@promizhky ' + t, X.lib).code, { w: z[0], h: z[1], page: true }), bad = [];
    for (var i = q.range(0)[0]; i <= q.range(0)[1]; i += 3) { q.drag(0, i, 60); X.wrong(q, z).forEach(function (s) { bad.push(q.value(0) + ': ' + s); }); }
    same(bad.join(' / '), '', t + ' у ' + z.join('×'));
  });
});
X.done();
