// Спільні дільники
// Ліворуч — дільники лише числа a, праворуч — лише числа b, посередині — спільні. Напр. a=18, b=12.
var C = S.colors, A = ARGS.a || 18, B = ARGS.b || 12;
S.view2d({ x: [-5, 5], y: [-3.2, 4.1], fit: true });
S.param('a', { min: 1, max: Math.max(48, A), step: 1, value: A, label: '$a$', show: S.num });
S.param('b', { min: 1, max: Math.max(48, B), step: 1, value: B, label: '$b$', show: S.num });
function divisors(n) { var L = []; for (var d = 1; d <= n; d++) if (n % d === 0) L.push(d); return L; }
/** Числа у два стовпчики навколо x. */
function put(L, x, color, top) {
  var rows = Math.ceil(L.length / 2), h = Math.min(1.05, 4.6 / Math.max(rows, 1));
  L.forEach(function (d, i) {
    var alone = L.length < 4, at = [alone ? x : x + (i % 2 ? 0.6 : -0.6), alone ? (L.length - 1) * 0.55 - i * 1.1 : (rows - 1) * h / 2 - Math.floor(i / 2) * h];
    if (d === top) S.circle(at, 0.52, { fill: '#DDF5E8', color: C.green, width: 3 });
    S.label('$' + S.num(d) + '$', at, { room: [1.15, h], color: d === top ? '#0B8A4F' : color });
  });
}
S.build(function (p) {
  var a = divisors(p.a), b = divisors(p.b), both = a.filter(function (d) { return p.b % d === 0; }), top = both[both.length - 1];
  S.circle([-1.75, 0], 3.05, { color: C.violet, width: 2.6 }); S.circle([1.75, 0], 3.05, { color: C.blue, width: 2.6 });
  put(a.filter(function (d) { return p.b % d; }), -3.1, C.violet); put(b.filter(function (d) { return p.a % d; }), 3.1, C.blue); put(both, 0, '#1D1B3A', top);
  S.label('$a = ' + S.num(p.a) + '$', [-3, 3.55], { room: [3.4, 1], color: C.violet }); S.label('$b = ' + S.num(p.b) + '$', [3, 3.55], { room: [3.4, 1], color: C.blue });
  S.caption('спільні дільники: $' + both.join('$, $') + '$\n$НСД(' + S.num(p.a) + '; ' + S.num(p.b) + ') = ' + S.num(top) + '$' + (top === 1 ? ' — взаємно прості' : ''));
});
