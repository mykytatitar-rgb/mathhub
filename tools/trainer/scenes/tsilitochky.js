// Цілі точки на кривій
// Слова: приклад2 приклад3 8.20.1 8.20.2 8.20.3 8.20.4 8.20.5 8.20.6 8.21.1 8.21.2 8.21.3 8.21.4 8.22.1 8.22.2 8.23
// Рівняння — це u · v = N, де u і v — перші степені. Перебираємо дільники N.
var C = S.colors;
/* [u, v, N]; u — [при x, при y, число]. */
var ALL = {
  'приклад2': [[1, 1, 0], [1, 0, -1], 5], 'приклад3': [[1, 1, 0], [1, -1, 0], 14],
  '8.20.1': [[3, 1, 0], [3, -1, 0], 6], '8.20.2': [[1, 0, 0], [1, 2, -2], 9], '8.20.3': [[1, 0, -1], [1, 2, 0], 4],
  '8.20.4': [[1, -1, 0], [1, -3, 0], 3], '8.20.5': [[1, 3, 0], [1, -2, 0], 6], '8.20.6': [[1, 1, 0], [1, -3, 1], 14],
  '8.21.1': [[1, 2, 0], [1, -2, 0], 5], '8.21.2': [[0, 1, 0], [3, 1, -1], 15], '8.21.3': [[1, 0, -1], [1, -3, 0], 10], '8.21.4': [[-1, 1, 0], [1, 2, 0], 2],
  '8.22.1': [[1, 0, -1], [0, 1, -1], 1], '8.22.2': [[1, 0, -2], [0, 1, -1], 7], '8.23': [[2, 0, -3], [0, 1, 1], 1]
};
var T = ALL[ARGS._ || 'приклад2'], U = T[0], V = T[1], N = T[2], DET = U[0] * V[1] - V[0] * U[1], TRY = [];
function whole(q) { return Math.abs(q[0] - Math.round(q[0])) + Math.abs(q[1] - Math.round(q[1])) < 1e-9; }
[1, -1].forEach(function (sign) {
  for (var d = 1; d <= N; d++) if (N % d === 0) {
    var u = sign * d, v = N / u, r = u - U[2], s = v - V[2];
    TRY.push({ u: u, v: v, p: [(r * V[1] - s * U[1]) / DET, (U[0] * s - V[0] * r) / DET] });
  }
});
var far = Math.max.apply(null, TRY.map(function (t) { return Math.max(Math.abs(t.p[0]), Math.abs(t.p[1])); }).concat(4)) * 1.12;
S.view2d({ x: [-far, far], y: [-far, far], fit: true });
S.param('i', { min: 1, max: TRY.length, step: 1, value: ARGS.i || 1, label: 'дільник', show: function (i) { return S.num(TRY[i - 1].u); } });
function text(a) { return S.put('a x + b y + c', { a: a[0], b: a[1], c: a[2] }); }
S.build(function (p) {
  var t = TRY[p.i - 1], ok = whole(t.p), F = function (a, x, y) { return a[0] * x + a[1] * y + a[2]; };
  S.coords();
  S.implicit(function (x, y) { return F(U, x, y) * F(V, x, y) - N; }, { color: '#B9B2F2', width: 3 });
  S.implicit(function (x, y) { return F(U, x, y) - t.u; }, { color: C.blue, width: 2, dashed: true }); S.implicit(function (x, y) { return F(V, x, y) - t.v; }, { color: C.blue, width: 2, dashed: true });
  TRY.forEach(function (q) { if (whole(q.p)) S.point(q.p, { color: C.green, r: 5 }); });
  S.point(t.p, { color: ok ? C.green : C.red, r: 8, open: !ok });
  S.caption('$' + text(U) + ' = ' + S.num(t.u) + '$, $' + text(V) + ' = ' + S.num(t.v) + '$\n' + (ok ? '$(' + S.num(t.p[0]) + '; ' + S.num(t.p[1]) + ')$ — цілі числа, розвʼязок' : 'координати не цілі — не підходить'));
});
