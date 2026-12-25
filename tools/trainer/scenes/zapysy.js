// Два записи — одна множина
// Угорі x = ak + b, унизу x = cn + d: чи є кожне верхнє число і внизу. n=1 — номери натуральні.
var A = Object.assign({ a: 3, b: -1, c: 3, d: 2, n: 0 }, ARGS), C = S.colors, FROM = A.n ? 1 : -3, TO = A.n ? 4 : 3;
S.param('k', { min: FROM, max: TO, step: 1, value: 1, label: '$k$', show: S.num });
function top(k) { return A.a * k + A.b; }
function low(n) { return A.c * n + A.d; }
function tail(v) { return v ? (v < 0 ? ' − ' : ' + ') + S.num(Math.abs(v)) : ''; }
/** «3·(−2) − 1». */
function worked(m, t, v) { return S.num(m) + '·' + (t < 0 ? '(' + S.num(t) + ')' : S.num(t)) + tail(v); }
var L = Math.min(top(FROM), top(TO)), R = Math.max(top(FROM), top(TO)), pad = (R - L) * 0.09, H = (R - L) * 0.16;
S.view2d({ x: [L - pad, R + pad], y: [-2.4 * H, 2.4 * H], fit: true });
function row(y, at, name, color, hit) {
  var W = S.window(), k;
  S.line([W.x0, y], [W.x1, y], { width: 1.6, color: '#5B6380' });
  for (k = -60; k <= 60; k++) {
    var v = at(k);
    if ((A.n && k < 1) || v < L - 1e-9 || v > R + 1e-9) continue;
    S.point([v, y], { color: v === hit ? C.red : color, r: v === hit ? 8 : 6 });
    S.label('$' + S.num(v) + '$', [v, y], { at: y > 0 ? 'n' : 's', gap: 12, size: 17, color: v === hit ? C.red : undefined, soft: v !== hit });
  }
  S.label('$' + name + '$', [(L + R) / 2, y], { at: y > 0 ? 'n' : 's', gap: 40, size: 18, color: color });
}
S.build(function (p) {
  var x = top(p.k), n = (x - A.d) / A.c, whole = n % 1 === 0, there = whole && (!A.n || n >= 1);
  row(H, top, 'x = ' + S.put('a k + b', A), C.violet, x);
  row(-H, low, 'x = ' + S.put('c n + d', { c: A.c, d: A.d }), '#0B8A4F', there ? x : NaN);
  if (there) S.line([x, H], [x, -H], { color: C.red, dashed: true });
  S.caption('$k = ' + S.num(p.k) + '$: $x = ' + worked(A.a, p.k, A.b) + ' = ' + S.num(x) + '$\n' + (!whole ? '$' + S.num(x) + ' = ' + S.put('c n + d', { c: A.c, d: A.d }) + '$ — такого цілого $n$ немає: унизу цього числа немає'
    : '$' + S.num(x) + ' = ' + worked(A.c, n, A.d) + '$, ' + (there ? 'тож є і внизу: $n = ' + S.num(n) + '$' : 'але $' + S.num(n) + '$ не натуральне: унизу цього числа немає')));
});
