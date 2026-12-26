// Які множники взаємно прості
// НСК : НСД = k. Розкладаємо k на два множники a · b; годяться лише взаємно прості, тоді m = da, n = db. Напр. k=143, d=7.
var C = S.colors, K = ARGS.k || 16;
S.view2d({ x: [-5, 5], y: [-6.2, 0.7], fit: true });
S.param('k', { min: 2, max: Math.max(60, K), step: 1, value: K, label: '$k$', show: S.num });
S.param('d', { min: 1, max: Math.max(12, ARGS.d || 1), step: 1, value: ARGS.d || 1, label: '$d$', show: S.num });
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
S.build(function (p) {
  var L = [], good = 0;
  for (var a = 1; a * a <= p.k; a++) if (p.k % a === 0) L.push([a, p.k / a]);
  var h = Math.min(1.3, 6.4 / L.length);
  L.forEach(function (t, i) {
    var g = gcd(t[0], t[1]), ok = g === 1, y = -i * h, ink = ok ? '#0B8A4F' : C.red;
    good += ok;
    S.rect(-4.9, y - h * 0.44, 4.3, h * 0.88, { color: ok ? '#DDF5E8' : '#FDE8E8', edgeColor: ok ? C.green : C.red, label: '$' + p.k + ' = ' + t[0] + ' · ' + t[1] + '$', labelColor: ink });
    S.label(ok ? '$m = ' + p.d * t[0] + '$, $n = ' + p.d * t[1] + '$' : 'обидва діляться на $' + g + '$', [2.2, y], { room: [5.6, h * 0.9], color: ink });
  });
  S.caption('$НСК = ' + p.k + ' · НСД$, $НСД = ' + p.d + '$\n' + (good > 1 ? 'годиться пар: $' + good + '$' : 'годиться лише $1 · ' + p.k + '$ — одне число ділиться на друге'));
});
