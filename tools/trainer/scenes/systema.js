// Система: перетнулись, паралельні чи збіглися
// Перша пряма px + qy = r стоїть; другу ax + by = c посувають.
var A = Object.assign({ p: 1, q: -2, r: 5, a: 2, b: 1, c: 5 }, ARGS), C = S.colors;
if (!A.p && !A.q) throw Error('Перше рівняння px + qy = r: p і q не можуть бути обидва нулями');
function meet(a, b, c) { var D = A.p * b - a * A.q; return D ? [(A.r * b - c * A.q) / D, (A.p * c - a * A.r) / D] : null; }
var far = Math.max.apply(null, (meet(A.a, A.b, A.c) || [0]).map(Math.abs)), M = far > 6 && far <= 60 ? far * 1.15 : 6.4;
S.view2d({ x: [-M, M + 1], y: [-M, M], fit: true });
['a', 'b', 'c'].forEach(function (n) { var m = n === 'c' ? 10 : 4; S.param(n, { min: Math.min(-m, A[n]), max: Math.max(m, A[n]), step: 1, value: A[n], label: '$' + n + '$', show: S.num }); });
function draw(a, b, c, o) {
  var w = S.window();
  if (b) S.graph(function (t) { return (c - a * t) / b; }, o);
  else if (a) S.line([c / a, w.y0], [c / a, w.y1], o);
}
function sameLine(a, b, c) { return Math.abs(A.p * b - a * A.q) + Math.abs(A.p * c - a * A.r) + Math.abs(A.q * c - b * A.r) < 1e-9; }
/** Прямі не перетнулись — чому. */
function apart(a, b, c) {
  if (!a && !b) return c ? 'друге рівняння не справджується ніколи — розвʼязків немає' : 'друге рівняння вірне завжди — підходить уся перша пряма';
  return sameLine(a, b, c) ? 'та сама пряма — розвʼязків безліч' : 'ліві частини пропорційні, а праві — ні: паралельні, розвʼязків немає';
}
S.build(function (p) {
  var a = p.a, b = p.b, c = p.c, at = meet(a, b, c);
  S.coords();
  draw(A.p, A.q, A.r, { color: C.violet, width: sameLine(a, b, c) ? 7 : 3 });
  draw(a, b, c, { color: C.green, width: 3 });
  if (at) S.point(at, { color: C.red, r: 7 });
  var two = '$' + S.put('p x + q y', A) + ' = ' + S.num(A.r) + '$ і $' + (a || b ? S.put('a x + b y', p) : '0·x + 0·y') + ' = ' + S.num(c) + '$\n';
  S.caption(two + (at ? 'прямі перетнулись — один розвʼязок $(' + S.num(at[0], true) + '; ' + S.num(at[1], true) + ')$' : apart(a, b, c)));
});
