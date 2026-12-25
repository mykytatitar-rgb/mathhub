// Цілі точки: x² + y² = n і 2n
// Пара (x; y) одного кола → (x − y; x + y) другого.
var C = S.colors, N = ARGS.n || 5, R = Math.sqrt(2 * N) + 0.8;
S.view2d({ x: [-R, R], y: [-R, R], fit: true });
function points(n) {
  var out = [], r = Math.floor(Math.sqrt(n));
  for (var x = -r; x <= r; x++) for (var y = -r; y <= r; y++) if (x * x + y * y === n) out.push([x, y]);
  return out.sort(function (a, b) { return Math.atan2(a[1] - 0.01, a[0]) - Math.atan2(b[1] - 0.01, b[0]); });
}
var P = points(N), Q = points(2 * N), first = P.filter(function (q) { return q[0] > 0 && q[1] >= 0; })[0];
if (P.length) S.param('i', { min: 0, max: P.length - 1, step: 1, value: P.indexOf(first), label: 'котра пара', show: function (i) { return S.num(i + 1); } });
function pair(q) { return '(' + S.num(q[0]) + '; ' + S.num(q[1]) + ')'; }
function many(n) { return '$' + n + '$ ' + (n < 5 ? 'пари' : 'пар'); }
S.build(function (p) {
  S.coords();
  S.circle([0, 0], Math.sqrt(N), { color: C.violet, width: 2.4 }); S.circle([0, 0], Math.sqrt(2 * N), { color: C.blue, width: 2.4 });
  P.forEach(function (q) { S.point(q, { color: C.violet, r: 5 }); }); Q.forEach(function (q) { S.point(q, { color: C.blue, r: 5 }); });
  if (!P.length) { S.caption('$x^2 + y^2 = ' + N + '$: пар немає\n$x^2 + y^2 = ' + 2 * N + '$: теж немає'); return; }
  var a = P[p.i], b = [a[0] - a[1], a[0] + a[1]];
  S.vector(a, b, { color: C.red, width: 3 }); S.point(a, { color: C.red, r: 7 }); S.point(b, { color: C.red, r: 7 });
  S.caption('$' + pair(a) + '$ → $' + pair(b) + '$\n$x^2 + y^2 = ' + N + '$: ' + many(P.length) + ', $x^2 + y^2 = ' + 2 * N + '$: ' + many(Q.length));
});
