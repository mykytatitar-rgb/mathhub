// Чотири вершини — одна точка
// Діагоналі опуклого n-кутника: кожна четвірка вершин дає одну точку перетину.
var C = S.colors, TURN = [0, 0.12, -0.1, 0.16, -0.14, 0.09, 0.03], FAR = [3, 2.8, 3.1, 2.9, 3, 2.75, 3.1];
S.view2d({ x: [-3.5, 3.5], y: [-3.5, 3.5], fit: true });
S.param('n', { min: 4, max: 7, step: 1, value: ARGS.n || 5, label: 'вершин', show: S.num });
S.param('k', { min: 1, max: 35, step: 1, value: ARGS.k || 1, label: 'четвірка', show: S.num });
function corners(n) {
  for (var P = [], i = 0; i < n; i++) { var t = Math.PI / 2 + 2 * Math.PI * i / n + TURN[i]; P.push([FAR[i] * Math.cos(t), FAR[i] * Math.sin(t)]); }
  return P;
}
/** Усі четвірки з n вершин. */
function fours(n) {
  var out = [[]];
  for (var i = 0; i < n; i++) out = out.concat(out.filter(function (q) { return q.length < 4; }).map(function (q) { return q.concat(i); }));
  return out.filter(function (q) { return q.length === 4; });
}
/** Де перетинаються діагоналі ac і bd. */
function cross(a, c, b, d) {
  var u = [c[0] - a[0], c[1] - a[1]], v = [d[0] - b[0], d[1] - b[1]], t = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / (u[0] * v[1] - u[1] * v[0]);
  return [a[0] + t * u[0], a[1] + t * u[1]];
}
S.build(function (p) {
  var P = corners(p.n), Q = fours(p.n), on = Q[(p.k - 1) % Q.length];
  function at(q) { return cross(P[q[0]], P[q[2]], P[q[1]], P[q[3]]); }
  S.polygon(on.map(function (i) { return P[i]; }), { color: '#FFF1CC', edges: false });
  P.forEach(function (a, i) { P.slice(i + 2).forEach(function (b, j) { if (i || j + 2 < p.n - 1) S.line(a, b, { color: '#AEB6CC', width: 1.4 }); }); });
  S.polyline(P.concat([P[0]]), { color: C.violet, width: 3 });
  Q.forEach(function (q) { S.point(at(q), { color: '#5B6380', r: 3.4 }); });
  S.line(P[on[0]], P[on[2]], { color: C.red, width: 3 }); S.line(P[on[1]], P[on[3]], { color: C.red, width: 3 });
  on.forEach(function (i) { S.point(P[i], { color: C.amber, r: 7 }); });
  S.point(at(on), { color: C.red, r: 7 });
  S.caption('4 вершини → 2 діагоналі → 1 точка\nчотирикутників $' + Q.length + '$, точок теж $' + Q.length + '$');
});
