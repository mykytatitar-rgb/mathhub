// Таблиця сум степенів
// У клітинці — остача aᵏ + bᵏ при діленні на m. Напр. k=2, m=3 або k=3, m=9.
var C = S.colors, K = ARGS.k || 2, M = ARGS.m || 3, N = M + 1;
function power(n, k) { for (var r = 1; k--;) r = r * n % M; return r; }
var SEEN = [], ZERO = [];
for (var a = 0; a < M; a++) for (var b = 0; b < M; b++) { var v = (power(a, K) + power(b, K)) % M; SEEN[v] = 1; if (!v) ZERO.push([a, b]); }
S.view2d({ x: [0, N], y: [-N, 0], fit: true });
S.param('w', { min: 0, max: M - 1, step: 1, value: ARGS.w || 0, label: 'остача', show: S.num });
S.build(function (p) {
  for (var i = 0; i < M; i++) {
    S.label('$' + i + '$', [i + 1.5, -0.5], { room: [1, 1.2], color: C.violet }); S.label('$' + i + '$', [0.5, -i - 1.5], { room: [1, 1.2], color: C.violet });
    for (var j = 0; j < M; j++) {
      var v = (power(i, K) + power(j, K)) % M, on = v === p.w;
      S.rect(j + 1.03, -i - 1.97, 0.94, 0.94, { color: on ? '#DDF5E8' : '#FFFFFF', edgeColor: on ? C.green : '#C9CBDD', label: '$' + v + '$', labelColor: on ? '#0B8A4F' : '#1D1B3A' });
    }
  }
  var none = !SEEN[p.w];
  S.caption('$a^' + K + ' + b^' + K + '$ при діленні на $' + M + '$\n' + (none ? 'остачі $' + p.w + '$ немає в жодній клітинці' : p.w === 0 && ZERO.length === 1 ? 'остача $0$ — лише коли $a$ і $b$ діляться на $' + M + '$' : 'зелені — де остача $' + p.w + '$'));
});
