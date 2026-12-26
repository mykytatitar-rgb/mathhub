// Плитка: ab ділиться на mn
// a = mk, b = nl: прямокутник a × b вкрито плитками m × n без обрізання.
var A = Object.assign({ m: 3, n: 2, k: 4, l: 3 }, ARGS), C = S.colors, K = Math.max(6, A.k), L = ARGS.l === 1 ? 1 : Math.max(5, A.l);
S.view2d({ x: [-A.m * 0.6, A.m * K + 1], y: [-1.6, A.n * L + 0.8], fit: true });
S.param('k', { min: 1, max: K, step: 1, value: A.k, label: '$k$', show: S.num });
if (L > 1) S.param('l', { min: 1, max: L, step: 1, value: A.l, label: '$l$', show: S.num });
S.build(function (p) {
  var l = p.l || 1, a = A.m * p.k, b = A.n * l;
  for (var i = 0; i < p.k; i++) for (var j = 0; j < l; j++) {
    S.rect(i * A.m, j * A.n, A.m, A.n, { color: (i + j) % 2 ? '#EDEBFD' : '#DDF5E8', edgeColor: C.violet, label: '$' + A.m * A.n + '$', labelColor: C.violet });
  }
  S.span([a, 0], [0, 0], '$' + a + '$', { gap: 12 }); S.span([0, 0], [0, b], '$' + b + '$', { gap: 12 });
  S.caption('$' + a + ' = ' + A.m + ' · ' + p.k + '$, $' + b + ' = ' + A.n + ' · ' + l + '$\n$' + a + ' · ' + b + ' = ' + A.m * A.n + ' · ' + p.k * l + '$ — плитка $' + A.m + ' × ' + A.n + '$ лягає рівно $' + p.k * l + '$ разів');
});
