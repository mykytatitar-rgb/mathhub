// Що розповідає графік
// Графік із рисунка 2.8: область визначення, область значень, нулі, де вище і де нижче осі.
var C = S.colors, K = [[-3, 0], [-2.5, -1.15], [-2, -1.7], [-1, -2], [0, -1.55], [1, 0], [2, 2], [3, 3.2], [4, 3.85], [5, 4], [6, 3.45], [6.5, 2.7], [7, 1]];
var D = K.map(function (p, i) {                       // нахил у вузлах: між сусідами, а на вершинах — нуль
  var a = K[i - 1], b = K[i + 1];
  if (!a) return -3.4;
  if (!b) return -5.2;
  var s = (p[1] - a[1]) / (p[0] - a[0]), t = (b[1] - p[1]) / (b[0] - p[0]);
  return s * t <= 0 ? 0 : 2 * s * t / (s + t);
});
function f(x) {
  for (var i = 0; i < K.length - 2 && x > K[i + 1][0]; i++);
  var h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, u = 1 - t;
  return K[i][1] * (1 + 2 * t) * u * u + D[i] * h * t * u * u + K[i + 1][1] * t * t * (3 - 2 * t) - D[i + 1] * h * t * t * u;
}
S.view2d({ x: [-4.2, 8], y: [-3, 5], fit: true });
S.steps(['графік', 'область визначення', 'область значень', 'нулі', 'де додатна', 'де відʼємна']);
S.param('x', { min: -3, max: 7, step: 0.25, value: 3, label: '$x$', show: S.num });
function part(a, b, color) { S.graph(f, { x: [a, b], color: color, width: 4.6 }); }
function strip(a, b, color) { S.line(a, b, { color: color, width: 6 }); }
var SHOW = [
  function (p) { S.line([p.x, 0], [p.x, f(p.x)], { color: C.red, dashed: true }); S.point([p.x, f(p.x)], { color: C.red, r: 6 }); return '$x = ' + S.num(p.x) + '$ → $y ≈ ' + S.num(Math.round(f(p.x) * 10) / 10) + '$: знайшли $x$ на осі, піднялись до графіка, подивились на висоту'; },
  function () { [-3, 7].forEach(function (x) { S.line([x, 0], [x, f(x)], { color: C.blue, dashed: true }); }); strip([-3, 0], [7, 0], C.blue); return 'Тінь графіка на осі $x$: від $−3$ до $7$. Отже, $−3 ≤ x ≤ 7$'; },
  function () { S.line([-1, -2], [0, -2], { color: C.green, dashed: true }); S.line([5, 4], [0, 4], { color: C.green, dashed: true }); strip([0, -2], [0, 4], C.green); return 'Тінь графіка на осі $y$: від найнижчої точки до найвищої. Отже, $−2 ≤ y ≤ 4$'; },
  function () { [-3, 1].forEach(function (x) { S.point([x, 0], { color: C.red, r: 7 }); }); return 'Значення нуль — там, де графік на осі $x$: $x = −3$ і $x = 1$'; },
  function () { part(1, 7, C.green); strip([1, 0], [7, 0], C.green); S.point([1, 0], { color: C.green, r: 6, open: true }); return 'Графік вище осі, коли $1 < x ≤ 7$. Самої одиниці не беремо — там нуль'; },
  function () { part(-3, 1, C.red); strip([-3, 0], [1, 0], C.red); [-3, 1].forEach(function (x) { S.point([x, 0], { color: C.red, r: 6, open: true }); }); return 'Графік нижче осі, коли $−3 < x < 1$. Обидва кінці — нулі, їх не беремо'; }
];
S.build(function (p) {
  S.coords();
  S.graph(f, { x: [-3, 7], width: 3.4 });
  S.caption(SHOW[p.step](p));
});
