/* Сцена «Дискримінант на параболі»: число D, вісь, однакові відрізки до коренів.

   Запуск: node tools/trainerscene-dyskr-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
/** Підпис без заміни < і > на коди. */
function told(p) { return p.caption().replace(/&gt;/g, '>').replace(/&lt;/g, '<'); }
var NAME = 'Дискримінант на параболі';

/** Кружечки креслення: «1;0 5;0» — у тому порядку, як їх поставлено. */
function dots(p) {
  return p.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r; }).map(function (x) { return [x.position.x, x.position.y].map(function (v) { return Math.round(v * 1000) / 1000 + 0; }).join(';'); }).join(' ');
}
/** Чи намальована крива — справді y = ax² + bx + c. */
function curve(p, a, b, c) {
  var L = p.drawn(function (x) { return x.geometry.attributes.a && x.geometry.instanceCount > 50; })[0], P = L ? L.geometry.attributes.a.array : [], off = 0;
  for (var i = 0; i < P.length; i += 3) off = Math.max(off, Math.abs(a * P[i] * P[i] + b * P[i] + c - P[i + 1]));
  return P.length > 150 && off < 1e-3 * (1 + Math.abs(c));
}
/** Чи точка (x; y) видна між підписом і повзунками. */
function seen(p, x, y) { var q = p.at([x, y]); return q[0] > 4 && q[0] < 356 && q[1] > 60 && q[1] < 368; }
function said(line, D, answer, m) { p = show(line, NAME); same(told(p), D + '\n' + answer, m); }
function has(text, m) { ok(p.labels().split(' · ').indexOf(text) >= 0, m + ': «' + text + '» серед ' + p.labels()); }

console.log('\n• Рядки підручника');
said('@dyskr a=1, b=-6, c=5', 'D = b^2 − 4ac = 36 − 20 = 16', 'два корені: x_1 = 1, x_2 = 5', 'D > 0');
same(dots(p), '3;-4 1;0 5;0', 'вершина й корені');
ok(curve(p, 1, -6, 5), 'крива — справді парабола');
has('x = −[b|2a] = 3', 'вісь'); has('[√(D)|2|a|]', 'відрізок до правого кореня'); same(String(p.boxes().filter(function (b) { return b[4] === '2' && b[3] < p.at([0, 0])[1] && b[0] > p.at([1, 0])[0] && b[2] < p.at([3, 0])[0]; }).length), '1', 'до лівого — такий самий, його довжина 2');
said('@dyskr a=3, b=-2, c=-16', 'D = b^2 − 4ac = 4 + 192 = 196', 'два корені: x_1 = −2, x_2 = [8|3]', 'мінус на мінус — плюс');
has('x = −[b|2a] = [1|3]', 'вісь'); has('[7|3]', 'відрізок');
said('@dyskr a=1, b=-6, c=11', 'D = b^2 − 4ac = 36 − 44 = −8', 'коренів немає: завжди y ≥ 2 > 0', 'D < 0, вітки вгору');
same(dots(p), '3;2', 'лише вершина — над віссю');
said('@dyskr a=1, b=1, c=1', 'D = b^2 − 4ac = 1 − 4 = −3', 'коренів немає: завжди y ≥ 0,75 > 0', 'найменше значення 3/4');
said('@dyskr a=-2, b=3, c=-3', 'D = b^2 − 4ac = 9 − 24 = −15', 'коренів немає: завжди y ≤ −[15|8] < 0', 'D < 0, вітки вниз');
said('@dyskr a=1, b=-6, c=9', 'D = b^2 − 4ac = 36 − 36 = 0', 'один корінь: x = 3', 'D = 0');
same(dots(p), '3;0', 'вершина на осі — вона й корінь');
said('@dyskr a=1, b=1, c=-1', 'D = b^2 − 4ac = 1 + 4 = 5', 'два корені: x = [−1 ± √(5)|2]', 'ірраціональні корені — точно');
said('@dyskr a=1, b=0, c=-2', 'D = b^2 − 4ac = 0 + 8 = 8', 'два корені: x = ±√(2)', 'неповне рівняння');
said('@dyskr a=1, b=70, c=-1', 'D = b^2 − 4ac = 4900 + 4 = 4904', 'два корені: x_1 ≈ −70,01, x_2 ≈ 0,014', 'чого не впізнали — з ≈');
said('@dyskr a=1/3, b=0, c=-3', 'D = b^2 − 4ac = 0 + 4 = 4', 'два корені: x_1 = −3, x_2 = 3', 'дробовий коефіцієнт');
show('@dyskr', NAME);

console.log('\n• Повзунки');
p = show('@dyskr a=1, b=-6, c=5');
same(p.sliders(), 'a · b · c', 'три повзунки');
p.drag(2, 9); same(told(p).split('\n')[1], 'один корінь: x = 3', 'c = 9 — корені злились');
p.drag(2, 10); same(told(p).split('\n')[1], 'коренів немає: завжди y ≥ 1 > 0', 'c = 10 — відірвалась від осі');
p.drag(2, 5); p.drag(0, 0);
same(told(p), 'a = 0 — це вже не квадратне рівняння\n−6x + 5 = 0: один корінь x = [5|6]', 'a = 0');
p.drag(1, 0); same(told(p).split('\n')[1], '5 = 0: коренів немає', 'a = b = 0');
p.drag(2, 0); same(told(p).split('\n')[1], '0 = 0: підходить будь-яке число', 'усі нулі');
p = show('@dyskr a=1/3, b=0, c=-3'); same(p.value(0), '[1|3]', 'повзунок стоїть на 1/3');
p.drag(0, 2 / 3); same(told(p).split('\n')[0], 'D = b^2 − 4ac = 0 + 8 = 8', 'крок повзунка — третина');

console.log('\n• Вершина й корені завжди у вікні, написи не налазять');
var bad = [], n = 0;
['a=1, b=-6, c=5', 'a=3, b=-2, c=-16', 'a=-2, b=3, c=-3'].forEach(function (s) {
  var z = [360, 420], q = X.H.page(X.T.sceneFor('@dyskr ' + s, X.lib).code, { w: z[0], h: z[1], page: true }), R = [0, 1, 2].map(function (i) { return q.range(i); });
  [R[0][0], -1, 0, 1, R[0][1]].forEach(function (a) {
    [R[1][0], -1, 0, 3, R[1][1]].forEach(function (b) {
      [R[2][0], 0, 1, R[2][1]].forEach(function (c) {
        q.drag(0, a, 0); q.drag(1, b, 0); q.drag(2, c, 6);
        var D = b * b - 4 * a * c, m = -b / 2 / a, d = Math.sqrt(D) / 2 / a, at = a ? [[m, -D / 4 / a]].concat(D > 0 ? [[m - d, 0], [m + d, 0]] : []) : b ? [[-c / b, 0]] : [];
        n++;
        if (!at.every(function (t) { return seen(q, t[0], t[1]); }) || (a && !curve(q, a, b, c)) || X.wrong(q, z).length) bad.push([a, b, c].join(',') + ' ' + X.wrong(q, z).join('; '));
      });
    });
  });
});
ok(n === 300 && !bad.length, n + ' положень повзунків' + (bad.length ? ': ' + bad.length + ' негаразд — ' + bad.slice(0, 8).join(' | ') : ''));

console.log('\n• Чого не показуємо');
refuse('@dyskr x^2-6x+5', 'потрібні числа з назвами');
X.done();
