/* Сцена «Заміна змінної»: корені для t — рівні, перетини з графіком t = g(x) — корені x.

   Запуск: node tools/trainerscene-zamina-test.js */
'use strict';
var X = require('./trainerscene.js'), same = X.same, ok = X.ok, refuse = X.refuse, p;
var NAME = 'Заміна змінної', RED = '#C2343A', GREEN = '#0B8A4F';

/** Кружечки зеленого кольору на осі x — корені. */
function roots(p) {
  return p.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r && x.position.y === 0 && x.material.uniforms.color.value.getHexString() === '17b26a'; }).map(function (x) { return x.position.x; }).sort(function (a, b) { return a - b; });
}
function near(a, b) { return a.length === b.length && a.every(function (v, i) { return Math.abs(v - b[i]) < 1e-6; }); }
function seen(p, x, y) { var q = p.at([x, y]); return q[0] > 2 && q[0] < 358 && q[1] > 50 && q[1] < 372; }
function says(p, want, m) { same(p.caption().replace(/²/g, '^2'), want, m); }

/** Чи між сусідніми є хоч сім пікселів. */
function apart(px) { return px.every(function (v, i) { return px.slice(0, i).every(function (w) { return Math.abs(v - w) >= 7; }); }); }

/** Рядок → підписи всіх кроків; want — [підпис, …], xs — корені, g — вираз функцією, ts — рівні. */
function walk(line, want, xs, g, ts) {
  p = X.show(line, NAME);
  want.forEach(function (w, i) {
    if (i) p.next();
    says(p, w, 'крок ' + (i + 1));
  });
  ok(near(roots(p), xs), 'корені на осі: ' + roots(p).map(function (v) { return +v.toFixed(4); }).join('; '));
  ok(apart(ts.map(function (t) { return p.at([0, t])[1]; })) && apart(xs.map(function (x) { return p.at([x, 0])[0]; })), 'рівні й корені не злились в одне місце');
  ok(ts.every(function (t) { return seen(p, 0, t); }) && xs.every(function (x) { return seen(p, x, g(x)) && seen(p, x, 0); }), 'усі рівні й перетини у вікні');
}

console.log('\n• Рядки підручника');
walk('@zamina x^2 | t^2-13t+36', ['t = x^2: t^2 − 13t + 36 = 0\nt_1 = 4, t_2 = 9', 'x^2 = 4 — дві спільні точки\nx = −2 або x = 2', 'x^2 = 9 — дві спільні точки\nx = −3 або x = 3', 'Відповідь: −3; −2; 2; 3'],
  [-3, -2, 2, 3], function (x) { return x * x; }, [4, 9]);
same(p.step(), 'Крок 4 з 4 · відповідь', 'кроків чотири');
walk('@zamina (2x-1)^2 | t^2+t-2', ['t = (2x − 1)^2: t^2 + t − 2 = 0\nt_1 = −2, t_2 = 1', '(2x − 1)^2 = −2 — спільних точок немає\nt_1 не дає жодного x', '(2x − 1)^2 = 1 — дві спільні точки\nx = 0 або x = 1', 'Відповідь: 0; 1'],
  [0, 1], function (x) { return (2 * x - 1) * (2 * x - 1); }, [-2, 1]);
ok(p.inked(RED).indexOf('коренів немає') >= 0, 'порожній рівень підписано червоним: ' + p.inked(RED));
walk('@zamina sqrt(x) | 6t^2+5t+1', ['t = √(x): 6t^2 + 5t + 1 = 0\nt_1 = −[1|2], t_2 = −[1|3]', '√(x) = −[1|2] — спільних точок немає\nt_1 не дає жодного x', '√(x) = −[1|3] — спільних точок немає\nt_2 не дає жодного x', 'Жоден рівень не перетинає графіка\nкоренів немає'],
  [], Math.sqrt, [-1 / 2, -1 / 3]);
walk('@zamina x+1/x | 2t^2-7t+5', ['t = x + [1|x]: 2t^2 − 7t + 5 = 0\nt_1 = 1, t_2 = [5|2]', 'x + [1|x] = 1 — спільних точок немає\nt_1 не дає жодного x', 'x + [1|x] = [5|2] — дві спільні точки\nx = [1|2] або x = 2', 'Відповідь: [1|2]; 2'],
  [0.5, 2], function (x) { return x + 1 / x; }, [1, 2.5]);
walk('@zamina x^2/(x+9) | t^2+18t-40', ['t = [x^2|x + 9]: t^2 + 18t − 40 = 0\nt_1 = −20, t_2 = 2', '[x^2|x + 9] = −20 — спільних точок немає\nt_1 не дає жодного x', '[x^2|x + 9] = 2 — дві спільні точки\nx = 1 − √(19) або x = 1 + √(19)', 'Відповідь: 1 − √(19); 1 + √(19)'],
  [1 - Math.sqrt(19), 1 + Math.sqrt(19)], function (x) { return x * x / (x + 9); }, [-20, 2]);
ok(seen(p, -18, -36), 'видно й нижню вітку: рівень −20 — між вітками');
walk('@zamina x^2+5x | t^2-2t-24', ['t = x^2 + 5x: t^2 − 2t − 24 = 0\nt_1 = −4, t_2 = 6', 'x^2 + 5x = −4 — дві спільні точки\nx = −4 або x = −1', 'x^2 + 5x = 6 — дві спільні точки\nx = −6 або x = 1', 'Відповідь: −6; −4; −1; 1'],
  [-6, -4, -1, 1], function (x) { return x * x + 5 * x; }, [-4, 6]);

console.log('\n• Крайні випадки');
walk('@zamina x^2 | t^2+t+1', ['t = x^2: t^2 + t + 1 = 0\nкоренів для t немає — немає й для x'], [], function (x) { return x * x; }, []);
walk('@zamina x^2 | t^2-4t', ['t = x^2: t^2 − 4t = 0\nt_1 = 0, t_2 = 4', 'x^2 = 0 — одна спільна точка\nx = 0', 'x^2 = 4 — дві спільні точки\nx = −2 або x = 2', 'Відповідь: −2; 0; 2'], [-2, 0, 2], function (x) { return x * x; }, [0, 4]);
walk('@zamina x^2-2x | t^2-6t+9', ['t = x^2 − 2x: t^2 − 6t + 9 = 0\nt = 3', 'x^2 − 2x = 3 — дві спільні точки\nx = −1 або x = 3', 'Відповідь: −1; 3'], [-1, 3], function (x) { return x * x - 2 * x; }, [3]);
walk('@zamina x^2+2x | 1/t-1/(t+1)=1/12', ['t = x^2 + 2x: [1|t] − [1|t + 1] = [1|12]\nt_1 = −4, t_2 = 3', 'x^2 + 2x = −4 — спільних точок немає\nt_1 не дає жодного x', 'x^2 + 2x = 3 — дві спільні точки\nx = −3 або x = 1', 'Відповідь: −3; 1'], [-3, 1], function (x) { return x * x + 2 * x; }, [-4, 3]);
walk('@zamina x^2 | t^2-29t+100', ['t = x^2: t^2 − 29t + 100 = 0\nt_1 = 4, t_2 = 25', 'x^2 = 4 — дві спільні точки\nx = −2 або x = 2', 'x^2 = 25 — дві спільні точки\nx = −5 або x = 5', 'Відповідь: −5; −2; 2; 5'], [-5, -2, 2, 5], function (x) { return x * x; }, [4, 25]);
walk('@zamina x+60/x | t^2-33t+272', ['t = x + [60|x]: t^2 − 33t + 272 = 0\nt_1 = 16, t_2 = 17', 'x + [60|x] = 16 — дві спільні точки\nx = 6 або x = 10', 'x + [60|x] = 17 — дві спільні точки\nx = 5 або x = 12', 'Відповідь: 5; 6; 10; 12'], [5, 6, 10, 12], function (x) { return x + 60 / x; }, [16, 17]);
X.show('@zamina', NAME);

console.log('\n• Чого не показуємо');
refuse('@zamina x^2 | t^2-(', 'Зразок');
[['@zamina x^2', 'після риски'], ['@zamina a x^2 | t^2-1', 'лише $x$'], ['@zamina x^2 | t^2-a', 'з однією літерою']].forEach(function (r) {
  var S = X.T.sceneFor(r[0], X.lib), q = S.code && X.H.page(S.code, { w: 360, h: 420, page: true });
  ok(q && q.error().replace(/x/g, 'x').indexOf(r[1].replace(/\$/g, '')) >= 0, '«' + r[0] + '»: ' + (q && q.error()));
});
X.done();
