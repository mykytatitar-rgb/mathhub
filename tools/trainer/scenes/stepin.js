// Остачі степенів
// Слова: непарні
// n і nᵏ за модулем m; w — остача, яку шукаємо. Напр. k=2, m=3 або k=2, m=4, w=3.
var C = S.colors, ODD = ARGS._ === 'непарні', WANT = typeof ARGS.w === 'number', FIXED = WANT || ODD, W = 10;
S.view2d({ x: [-6.2, 5.2], y: [-3.3, 1], fit: true });
if (!FIXED) {
  S.param('k', { min: 1, max: 6, step: 1, value: ARGS.k || 2, label: 'степінь', show: S.num });
  S.param('m', { min: 2, max: 9, step: 1, value: ARGS.m || 3, label: '$m$', show: S.num });
}
function power(n, k, m) { for (var r = 1; k--;) r = r * n % m; return r; }
S.build(function (p) {
  var k = FIXED ? ARGS.k || 2 : p.k, m = FIXED ? ARGS.m || 8 : p.m, w = Math.min(W / m, 1.9), x0 = -m * w / 2, got = [];
  S.label('$n$', [-5.7, 0], { room: [1, 1.2] }); S.label('$n^{' + k + '}$', [-5.7, -2.5], { room: [1.1, 1.5] });
  for (var n = 0; n < m; n++) {
    var r = power(n, k, m), x = x0 + (n + 0.5) * w, off = ODD && n % 2 === 0;
    if (!off && got.indexOf(r) < 0) got.push(r);
    S.rect(x - w / 2 + 0.05, -0.55, w - 0.1, 1.1, { color: '#EDEBFD', edgeColor: off ? '#C9CBDD' : C.violet, label: '$' + n + '$', labelColor: off ? '#8E8BAD' : C.violet });
    if (off) continue;
    S.vector([x, -0.7], [x, -1.85], { color: '#8E8BAD', width: 2 });
    S.rect(x - w / 2 + 0.05, -3.05, w - 0.1, 1.1, { color: '#DDF5E8', edgeColor: C.green, label: '$' + r + '$', labelColor: '#0B8A4F' });
  }
  got.sort(function (a, b) { return a - b; });
  S.caption('$n^{' + k + '}$ при діленні на $' + m + '$' + (ODD ? ', $n$ непарне' : '') + ': остачі лише $' + got.join('$, $') + '$' + (WANT ? '\nпотрібна $' + ARGS.w + '$ — ' + (got.indexOf(ARGS.w) < 0 ? 'такої немає' : 'така є') : ''));
});
