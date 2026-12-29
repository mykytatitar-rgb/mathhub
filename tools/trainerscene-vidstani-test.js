/* Сцена «Сума відстаней»: рівняння й нерівності з двома модулями на прямій і на графіку.

   Запуск:  node tools/trainerscene-vidstani-test.js

   Відповіді пораховано руками: зовні точок сума росте вдвічі швидше за x, між ними — стала. */
'use strict';
var X = require('./trainerscene.js'), show = X.show, ok = X.ok, refuse = X.refuse, p;
function same(got, want, m) { X.same(typeof got === 'string' ? got.replace(/&gt;/g, '>').replace(/&lt;/g, '<') : got, want, m); }
var paint = X.H.page('S.build(function () {});').w.THREE.Color, GREEN = new paint('#17B26A').getHex();
function n(v) { return +v.toFixed(4); }

/** Точки на осі (зелені): «●−1» — входить, «○2» — ні. */
function dots(p) {
  return p.drawn(function (x) { var u = x.material.uniforms; return u && u.open && u.color.value.getHex() === GREEN && Math.abs(x.position.y) < 1e-9 && u.r.value < 7; })
    .sort(function (a, b) { return a.position.x - b.position.x; }).map(function (x) { return (x.material.uniforms.open.value ? '○' : '●') + n(x.position.x); }).join(' ');
}
/** Зелене на осі: «−1…2»; до краю вікна й далі — ∞. */
function spans(p) {
  return p.drawn(function (x) { var a = x.geometry.attributes; return a.a && x.geometry.instanceCount === 1 && x.material.uniforms.color.value.getHex() === GREEN && !a.a.getY(0) && !a.b.getY(0); })
    .map(function (x) { var a = x.geometry.attributes, l = a.a.getX(0), r = a.b.getX(0); return (p.at([l, 0])[0] <= 0 ? '−∞' : n(l)) + '…' + (p.at([r, 0])[0] >= 344 ? '∞' : n(r)); }).filter(function (t, i, all) { return all.indexOf(t) === i; }).join(' ');       // коли a = b, графік різниці сам лежить на осі
}
function answer(line, want, points, lines) {
  p = show(line, 'Сума відстаней');
  same(p.caption().split('\n')[0], want, 'відповідь');
  same(dots(p) + ' | ' + spans(p), points + ' | ' + lines, 'на осі');
}
function told(want, m) { same(p.caption().split('\n')[1], want, m); }

console.log('\n• Рівняння: сума');
answer('@vidstani a=-1, b=2, k=3', '|x + 1| + |x − 2| = 3: x ∈ [−1; 2]', '●-1 ●2', '-1…2');
same(p.sliders(), 'x · k', 'повзунки'); same(p.value(0), '0', 'x починає між точками'); told('1 + 2 = 3 — між точками завжди 3', 'між точками');
p.drag(0, 1.5); told('2,5 + 0,5 = 3 — між точками завжди 3', 'сума та сама');
p.drag(0, 3); told('4 + 1 = 5 — зовні більше за 3', 'праворуч'); p.drag(0, -2); told('1 + 4 = 5 — зовні більше за 3', 'ліворуч'); p.drag(0, 2); told('3 + 0 = 3 — між точками завжди 3', 'у самій точці');
p.drag(1, 5); same(p.caption().split('\n')[0], '|x + 1| + |x − 2| = 5: x = −2 або 3', 'k = 5 — двоє'); p.drag(1, 2); same(p.caption().split('\n')[0], '|x + 1| + |x − 2| = 2: коренів немає', 'менше за відстань — жодного'); same(dots(p) + spans(p), '', 'і на осі порожньо');
answer('@vidstani a=2, b=4, k=3', '|x − 2| + |x − 4| = 3: x = 1,5 або 4,5', '●1.5 ●4.5', '');
answer('@vidstani a=-1, b=5, k=20', '|x + 1| + |x − 5| = 20: x = −8 або 12', '●-8 ●12', '');
answer('@vidstani a=5, b=-1, k=6', '|x − 5| + |x + 1| = 6: x ∈ [−1; 5]', '●-1 ●5', '-1…5');
answer('@vidstani a=0, b=3', '|x| + |x − 3| = 3: x ∈ [0; 3]', '●0 ●3', '0…3');

console.log('\n• Нерівності');
answer('@vidstani <=, a=-1, b=1, k=2', '|x + 1| + |x − 1| ≤ 2: x ∈ [−1; 1]', '●-1 ●1', '-1…1');
answer('@vidstani >=, a=-1, b=1, k=2', '|x + 1| + |x − 1| ≥ 2: x — будь-яке число', '', '−∞…∞');
answer('@vidstani >=, a=-1, b=1, k=4', '|x + 1| + |x − 1| ≥ 4: x ∈ (−∞; −2] ∪ [2; +∞)', '●-2 ●2', '−∞…-2 2…∞');
answer('@vidstani <, a=-1, b=1, k=4', '|x + 1| + |x − 1| < 4: x ∈ (−2; 2)', '○-2 ○2', '-2…2');
answer('@vidstani >, a=-1, b=1, k=2', '|x + 1| + |x − 1| > 2: x ∈ (−∞; −1) ∪ (1; +∞)', '○-1 ○1', '−∞…-1 1…∞');
answer('@vidstani <, a=-1, b=1, k=2', '|x + 1| + |x − 1| < 2: розвʼязків немає', '', '');

console.log('\n• Різниця');
answer('@vidstani різниця, a=0, b=2, k=2', '|x| − |x − 2| = 2: x ∈ [2; +∞)', '●2', '2…∞');
told('1 − 1 = 0 — між точками росте', 'між точками'); p.drag(0, 3); told('3 − 1 = 2 — праворуч від точок завжди 2', 'праворуч'); p.drag(0, -1); told('1 − 3 = −2 — ліворуч від точок завжди −2', 'ліворуч');
p.drag(1, -2); same(p.caption().split('\n')[0], '|x| − |x − 2| = −2: x ∈ (−∞; 0]', 'k = −2'); p.drag(1, 0); same(p.caption().split('\n')[0], '|x| − |x − 2| = 0: x = 1', 'посередині'); p.drag(1, 3); same(p.caption().split('\n')[0], '|x| − |x − 2| = 3: коренів немає', 'більше за відстань не буває');
answer('@vidstani різниця, a=5, b=1, k=4', '|x − 5| − |x − 1| = 4: x ∈ (−∞; 1]', '●1', '−∞…1'); p.drag(0, 2); told('3 − 1 = 2 — між точками спадає', 'спадає');
answer('@vidstani різниця <, a=0, b=2, k=1', '|x| − |x − 2| < 1: x ∈ (−∞; 1,5)', '○1.5', '−∞…1.5');

console.log('\n• Крайні випадки');
answer('@vidstani a=1, b=1, k=4', '|x − 1| + |x − 1| = 4: x = −1 або 3', '●-1 ●3', ''); told('0 + 0 = 0 — точки збіглись', 'a = b');
answer('@vidstani різниця, a=1, b=1, k=0', '|x − 1| − |x − 1| = 0: x — будь-яке число', '', '−∞…∞');
answer('@vidstani a=1/3, b=1, k=2/3', '|x − 1/3| + |x − 1| = 2/3: x ∈ [1/3; 1]'.replace(/1\/3/g, '[1|3]').replace('2/3', '[2|3]'), '●0.3333 ●1', '0.3333…1');
show('@vidstani');

/** Повзунки від краю до краю в усіх вікнах. */
function slide(line) {
  var bad = [];
  [[340, 300], [360, 420], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: z[0], h: z[1], page: true });
    q.sliders().split(' · ').forEach(function (name, i) {
      var r = q.range(i);
      for (var k = 0; k <= 8; k++) { q.drag(i, r[0] + (r[1] - r[0]) * k / 8); X.wrong(q, z).concat(q.gone()).forEach(function (s) { bad.push(z.join('×') + ', ' + name + ' = ' + q.value(i) + ': ' + s); }); }
      q.drag(i, r[2]);
    });
  });
  ok(!bad.length, line + ' — чисто всюди' + (bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''));
}
slide('@vidstani a=-1, b=2, k=3'); slide('@vidstani a=2, b=4, k=3'); slide('@vidstani a=-1, b=5, k=20'); slide('@vidstani a=-1.5, b=1'); slide('@vidstani a=1, b=1, k=4'); slide('@vidstani a=1/3, b=1, k=2/3'); slide('@vidstani >=, a=-1, b=1, k=2'); slide('@vidstani різниця, a=0, b=2, k=2');
refuse('@vidstani a=y+1, b=2', 'числа'); refuse('@vidstani (x', 'Зразок');
p = X.H.page(X.T.sceneFor('@vidstani x+5', X.lib).code, { page: true }); ok(/слова/.test(p.error()), 'зайвий вираз: ' + p.error());
X.done();
