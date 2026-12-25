// Два промені на прямій
// Перший — від A праворуч, другий — від B: s=1 ліворуч, s=0 праворуч. u=1 — обʼєднання, а не переріз.
var C = S.colors, U = ARGS.u, FAR = 9;
S.view2d({ x: [-6, 6], y: [-2.4, 2.4], fit: true });
S.param('b', { min: -4, max: 4, step: 1, value: typeof ARGS.b === 'number' ? ARGS.b : 3, label: 'де $B$', show: S.num });
S.param('s', { min: 0, max: 1, step: 1, value: ARGS.s === 0 ? 0 : 1, label: 'напрям $B$', show: function (s) { return s ? '←' : '→'; } });
/** Переріз → [назва, частини прямої]. */
function common(b, left) {
  if (!left) return ['промінь', [[Math.max(0, b), FAR]]];
  return b > 0 ? ['відрізок', [[0, b]]] : b < 0 ? ['$∅$', []] : ['точка', [[0, 0]]];
}
function union(b, left) {
  if (!left) return ['промінь', [[Math.min(0, b), FAR]]];
  return b < 0 ? ['два промені', [[-FAR, b], [0, FAR]]] : ['уся пряма', [[-FAR, FAR]]];
}
S.build(function (p) {
  var R = (U ? union : common)(p.b, p.s), end = p.s ? -FAR : FAR;
  S.line([-FAR, 0], [FAR, 0], { color: '#AEB6CC', width: 1.6 });
  S.line([0, 0.9], [FAR, 0.9], { color: C.violet, width: 4 }); S.line([p.b, -0.9], [end, -0.9], { color: C.blue, width: 4 });
  [[0, 0.9, C.violet, 'A'], [p.b, -0.9, C.blue, 'B']].forEach(function (q) {
    S.line([q[0], 0], [q[0], q[1]], { color: q[2], width: 1.4, dashed: true });
    S.point([q[0], q[1]], { color: q[2], r: 6, label: '$' + q[3] + '$', at: q[1] > 0 ? 'n' : 's' });
  });
  R[1].forEach(function (g) {
    if (g[0] < g[1]) S.line([g[0], 0], [g[1], 0], { color: C.red, width: 6 });
    g.forEach(function (v) { if (Math.abs(v) < FAR) S.point([v, 0], { color: C.red, r: 6 }); });
  });
  S.caption('промені ' + (!p.s ? 'дивляться в один бік' : p.b >= 0 ? 'дивляться назустріч' : 'дивляться в різні боки') + '\n' + (U ? 'обʼєднання — ' : 'переріз — ') + R[0]);
});
