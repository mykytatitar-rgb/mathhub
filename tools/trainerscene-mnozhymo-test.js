/* Сцена «Що стається з нерівністю»: додали, помножили, взяли обернені числа чи квадрати — куди перейшли точки.

   Запуск:  node tools/trainerscene-mnozhymo-test.js

   Образи й знаки пораховано руками. */
'use strict';
var X = require('./trainerscene.js'), show = X.show, ok = X.ok, refuse = X.refuse, p;
var T = 'Що стається з нерівністю';
function same(got, want, m) { X.same(got.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/²/g, '^2'), want, m); }
var paint = X.H.page('S.build(function () {});').w.THREE.Color, A = new paint('#4B3FDB').getHex(), B = new paint('#1358F5').getHex();

/** Точки на верхній і нижній прямій зліва направо: «b a / a b»; разом — «=». */
function order(p) {
  var D = p.drawn(function (x) { return x.material.uniforms && x.material.uniforms.open; }).map(function (x) { var c = x.material.uniforms.color.value.getHex(); return { x: x.position.x, y: x.position.y, n: c === A ? 'a' : c === B ? 'b' : '=' }; });
  var top = Math.max.apply(null, D.map(function (d) { return d.y; }));
  return [true, false].map(function (up) {
    return D.filter(function (d) { return (Math.abs(d.y - top) < 1e-9) === up; }).sort(function (a, b) { return a.x - b.x; }).map(function (d) { return d.n; }).join(' ');
  }).join(' / ');
}
function says(want, places, m) { same(p.caption().replace('\n', ' | '), want, m || 'підпис'); same(order(p), places, 'порядок точок'); }

console.log('\n• Множимо');
p = show('@mnozhymo a=5, b=2, c=-1', T); says('5 > 2, а −5 < −2: знак змінився | c = −1 < 0 — помінялись місцями', 'b a / a b'); same(p.sliders(), 'c', 'повзунок');
ok(/ac/.test(p.labels()) && /bc/.test(p.labels()) && /·\(−1\)/.test(p.labels()), 'образи й дію підписано: ' + p.labels());
p.drag(0, 2); says('5 > 2 і 10 > 4: знак той самий | c = 2 > 0 — порядок той самий', 'b a / b a');
p.drag(0, 0); says('5 > 2, а 0 = 0: точки злились | c = 0 — обидва добутки нулі', 'b a / ='); p.drag(0, 0.5); says('5 > 2 і 2,5 > 1: знак той самий | c = 0,5 > 0 — порядок той самий', 'b a / b a');
p = show('@mnozhymo a=-2, b=-4, c=3', T); says('−2 > −4 і −6 > −12: знак той самий | c = 3 > 0 — порядок той самий', 'b a / b a');
p = show('@mnozhymo a=2, b=7, c=-2'); says('2 < 7, а −4 > −14: знак змінився | c = −2 < 0 — помінялись місцями', 'a b / b a');
p = show('@mnozhymo множимо, a=1, b=0, c=-1'); says('1 > 0, а −1 < 0: знак змінився | c = −1 < 0 — помінялись місцями', 'b a / a b');

console.log('\n• Додаємо');
p = show('@mnozhymo додаємо, a=5, b=2, c=3', T); says('5 > 2 і 8 > 5: знак той самий | додали 3 — обидві зсунулись однаково', 'b a / b a');
p.drag(0, -4); says('5 > 2 і 1 > −2: знак той самий | додали −4 — обидві зсунулись однаково', 'b a / b a'); p.drag(0, 0); says('5 > 2 і 5 > 2: знак той самий | додали 0 — точки на місці', 'b a / b a');

console.log('\n• Обернені');
p = show('@mnozhymo обернені, a=5, b=2', T); says('5 > 2, а [1|5] < [1|2]: знак змінився | знаки однакові — порядок навпаки', 'b a / a b'); same(p.sliders(), 'a', 'повзунок');
p.drag(0, 1); says('1 < 2, а 1 > [1|2]: знак змінився | знаки однакові — порядок навпаки', 'a b / b a');
p.drag(0, 0); says('0 < 2, але число 0 оберненого не має | на нуль не ділимо', 'a b / b'); p.drag(0, -3); says('−3 < 2 і −[1|3] < [1|2]: знак той самий | знаки різні — порядок той самий', 'a b / a b');
p.drag(0, 2); says('2 = 2 і [1|2] = [1|2] | числа рівні', '= / =');
p = show('@mnozhymo обернені, a=5, b=-3', T); says('5 > −3 і [1|5] > −[1|3]: знак той самий | знаки різні — порядок той самий', 'b a / b a');
p = show('@mnozhymo обернені, a=-2, b=-4'); says('−2 > −4, а −[1|2] < −[1|4]: знак змінився | знаки однакові — порядок навпаки', 'b a / a b');

console.log('\n• Квадрати');
p = show('@mnozhymo квадрати, a=-5, b=2', T); says('−5 < 2, а 25 > 4: знак змінився | знаки різні, а |−5| > |2|', 'a b / b a');
p.drag(0, -1); says('−1 < 2 і 1 < 4: знак той самий | знаки різні, а |−1| < |2|', 'a b / a b');
p.drag(0, 4); says('4 > 2 і 16 > 4: знак той самий | обидва невідʼємні — порядок той самий', 'b a / b a'); p.drag(0, -2); says('−2 < 2, а 4 = 4: точки злились | знаки різні, а |−2| = |2|', 'a b / =');
p.drag(0, 0); says('0 < 2 і 0 < 4: знак той самий | обидва невідʼємні — порядок той самий', 'a b / a b');
p = show('@mnozhymo квадрати, a=-5, b=-2'); says('−5 < −2, а 25 > 4: знак змінився | обидва недодатні — порядок навпаки', 'a b / b a');
show('@mnozhymo', T); p = show('@mnozhymo квадрати', T); p = show('@mnozhymo обернені', T); p = show('@mnozhymo обернені, a=5, b=2.5'); ok(/(^|· )2,5 ·/.test(p.labels()) && /\[2\|5\]/.test(p.labels()), 'саме число — 2,5, обернене — дробом: ' + p.labels());
p = show('@mnozhymo a=2.5, b=1/2, c=-0.5');

/** Повзунок від краю до краю в усіх вікнах. */
function slide(line) {
  var bad = [];
  [[340, 300], [360, 420], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: z[0], h: z[1], page: true }), r = q.range(0);
    for (var k = 0; k <= 16; k++) { q.drag(0, r[0] + (r[1] - r[0]) * k / 16); X.wrong(q, z).concat(q.gone()).forEach(function (s) { bad.push(z.join('×') + ', ' + q.value(0) + ': ' + s); }); }
  });
  ok(!bad.length, line + ' — чисто всюди' + (bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''));
}
console.log('\n• Повзунки');
['a=5, b=2, c=-1', 'a=5, b=4, c=-1', 'додаємо, a=5, b=2, c=3', 'додаємо, a=5, b=4.5, c=3', 'обернені, a=5, b=2', 'обернені, a=5, b=-3', 'обернені, a=2.5, b=2', 'обернені, a=1/3, b=2', 'квадрати, a=-5, b=2', 'a=-2, b=-4, c=3'].forEach(function (s) { slide('@mnozhymo ' + s); });
refuse('@mnozhymo корені, a=5, b=2', 'квадрати');
function fails(line, want) { var e = X.H.page(X.T.sceneFor(line, X.lib).code, { page: true }).error(); ok(e.indexOf(want) >= 0, line + ': ' + e); }
fails('@mnozhymo a=5, b=y', 'числа');
X.done();
