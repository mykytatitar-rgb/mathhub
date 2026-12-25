// Куди переїде точка графіка
// y = k·f(m·x + a) + b: кожна точка A(x₀; y₀) графіка f має там свою пару B.
var A = Object.assign({ a: 0, b: 0, k: 1, m: 1 }, Object.keys(ARGS).length ? ARGS : { a: 5 }), C = S.colors;
function f(x) { return 1.2 + Math.sin(1.4 * x) + 0.35 * x; }
function to(x, y, t) { return [x + ((x - A.a) / A.m - x) * t, y + (A.k * y + A.b - y) * t]; }
var U = [-1.6, 3.2], P = [];
for (var i = 0; i <= 80; i++) { var x = U[0] + (U[1] - U[0]) * i / 80; P.push([x, f(x)], to(x, f(x), 1)); }
function edge(k, how) { return Math[how].apply(null, P.map(function (q) { return q[k]; }).concat(0)); }
S.view2d({ x: [edge(0, 'min') - 1, edge(0, 'max') + 1.2], y: [edge(1, 'min') - 1, edge(1, 'max') + 1.2], fit: true });
S.param('x', { min: U[0], max: U[1], step: 0.1, value: 1.2, label: '$x_0$', show: S.num });
S.steps(['графік $y = f(x)$ і його точка $A$', 'новий графік і точка $B$']);
function plus(v) { return v ? (v > 0 ? ' + ' : ' − ') + S.num(Math.abs(v)) : ''; }
var inner = A.m === 1 ? 'x' + plus(A.a) : A.m < 1 ? 'x/' + S.num(1 / A.m) : S.num(A.m) + 'x';
var text = (A.k === 1 ? '' : S.num(A.k)) + 'f(' + inner + ')' + plus(A.b);
var bx = A.m === 1 ? 'x_0' + plus(-A.a) : A.m < 1 ? S.num(1 / A.m) + 'x_0' : 'x_0/' + S.num(A.m), by = (A.k === 1 ? '' : S.num(A.k)) + 'y_0' + plus(A.b);
var why = A.a ? 'щоб у дужках знову стало $x_0$, самому $x$ треба бути ' + (A.a > 0 ? 'меншим' : 'більшим') + ' на $' + S.num(Math.abs(A.a)) + '$ — графік їде ' + (A.a > 0 ? 'ліворуч' : 'праворуч')
  : A.m !== 1 ? 'щоб у дужках знову стало $x_0$, самому $x$ треба бути ' + (A.m < 1 ? 'більшим' : 'меншим') + ' у $' + S.num(A.m < 1 ? 1 / A.m : A.m) + '$ рази'
  : A.b ? 'до кожного значення додали $' + S.num(A.b) + '$ — графік їде ' + (A.b > 0 ? 'вгору' : 'вниз') : 'кожне значення помножили на $' + S.num(A.k) + '$ — висота змінилась, а $x$ той самий';
S.build(function (p) {
  function line(t, o) { S.curve(function (x) { return to(x, f(x), t); }, Object.assign({ t: U, n: 90 }, o)); }
  var a = [p.x, f(p.x)], b = to(a[0], a[1], p.s);
  S.coords();
  line(0, { color: C.violet, width: p.s ? 2.4 : 3.4 });
  if (p.s) { line(p.s, { color: C.red, width: 3.4 }); S.vector(a, b, { color: '#8A93B2', width: 2, dashed: true }); }
  S.point(a, { color: C.violet, r: 6 });
  S.label('$A$', a, { color: C.violet, size: 18, at: 'n', gap: 9 });
  if (p.s > 0.98) { S.point(b, { color: C.red, r: 6 }); S.label('$B$', b, { color: C.red, size: 18, at: A.b < 0 ? 's' : 'n', gap: 9 }); }
  S.caption(p.step ? '$y = ' + text + '$: $A(x_0; y_0)$ → $B(' + bx + '; ' + by + ')$\n' + why : '$A(x_0; y_0)$ лежить на графіку — отже, $f(x_0) = y_0$');
});
