// Остачі степенів
// Слова: непарні
// n і nᵏ за модулем m; w — остача, яку шукаємо. Напр. k=2, m=3 або k=2, m=4, w=3. А при k = m і простому m остачі ті самі, що й у n.
var C = S.colors, ODD = ARGS._ === 'непарні', WANT = typeof ARGS.w === 'number', FIXED = WANT || ODD, W = 10;
S.view2d({ x: [-6.2, 5.2], y: [-3.3, 1], fit: true });
if (!FIXED) {
  S.param('k', { min: 1, max: Math.max(6, ARGS.k || 0), step: 1, value: ARGS.k || 2, label: 'степінь', show: S.num });
  S.param('m', { min: 2, max: Math.max(9, ARGS.m || 0), step: 1, value: ARGS.m || 3, label: '$m$', show: S.num });
}
/** Клітинка з числом; написові можна трохи ширше — тоді й двоцифрове видно на телефоні. */
function tile(x, y, w, t, fill, edge, ink) { S.rect(x - w / 2 + 0.05, y - 0.55, w - 0.1, 1.1, { color: fill, edgeColor: edge }); S.label('$' + t + '$', [x, y], { room: [w * 1.15, 1.1], color: ink }); }
function power(n, k, m) { for (var r = 1; k--;) r = r * n % m; return r; }
/** Які остачі бувають (got — у тому порядку, як ішли n) і чи є серед них потрібна. */
function told(k, m, got) {
  if (k > 1 && got.length === m && got.every(function (r, n) { return r === n; })) return '$n^{' + k + '}$ і $n$ при діленні на $' + m + '$:\nостачі однакові';
  return '$n^{' + k + '}$ при діленні на $' + m + '$' + (ODD ? ', $n$ непарне' : '') + ': остачі лише $' + got.slice().sort(function (a, b) { return a - b; }).join('$, $') + '$'
    + (WANT ? '\nпотрібна $' + ARGS.w + '$ — ' + (got.indexOf(ARGS.w) < 0 ? 'такої немає' : 'така є') : '');
}
S.build(function (p) {
  var q = FIXED ? Object.assign({ k: 2, m: 8 }, ARGS) : p, k = q.k, m = q.m, w = Math.min(W / m, 1.9), x0 = -m * w / 2, got = [];
  S.label('$n$', [-5.7, 0], { room: [1, 1.2] }); S.label('$n^{' + k + '}$', [-5.7, -2.5], { room: [1.1, 1.5] });
  for (var n = 0; n < m; n++) {
    var r = power(n, k, m), x = x0 + (n + 0.5) * w, off = ODD && n % 2 === 0, ink = off ? ['#C9CBDD', '#8E8BAD'] : [C.violet, C.violet];
    tile(x, 0, w, n, '#EDEBFD', ink[0], ink[1]);
    if (off) continue;
    if (got.indexOf(r) < 0) got.push(r);
    S.vector([x, -0.7], [x, -1.85], { color: '#8E8BAD', width: 2 });
    tile(x, -2.5, w, r, '#DDF5E8', C.green, '#0B8A4F');
  }
  S.caption(told(k, m, got));
});
