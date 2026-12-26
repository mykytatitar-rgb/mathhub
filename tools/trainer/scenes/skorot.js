// Чи можна скоротити конгруенцію
// Множимо кожну остачу k на n. Якщо n і m взаємно прості, усі результати різні — тоді на n можна скорочувати. Напр. m=7, n=3.
var C = S.colors, M0 = ARGS.m || 7, N0 = ARGS.n || 3;
S.view2d({ x: [-5, 5], y: [-2.3, 2.3], fit: true });
S.param('m', { min: 2, max: Math.max(12, M0), step: 1, value: M0, label: '$m$', show: S.num });
S.param('n', { min: 1, max: Math.max(12, N0), step: 1, value: N0, label: '$n$', show: S.num });
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
S.build(function (p) {
  var d = gcd(p.n, p.m), w = 10 / p.m, hit = [], twice = p.m / d;
  function x(k) { return -5 + (k + 0.5) * w; }
  for (var k = 0; k < p.m; k++) { var r = p.n * k % p.m; hit[r] = (hit[r] || 0) + 1; S.line([x(k), 0.85], [x(r), -0.85], { color: d === 1 ? C.violet : k % twice ? '#C9CBDD' : C.red, width: d > 1 && k % twice === 0 ? 3.4 : 2.2 }); }
  for (var i = 0; i < p.m; i++) {
    S.rect(-5 + i * w + 0.06, 0.95, w - 0.12, 1.2, { color: '#EDEBFD', edgeColor: C.violet, label: '$' + i + '$', labelColor: C.violet });
    var ink = !hit[i] ? '#C9CBDD' : hit[i] > 1 ? C.red : C.green;
    S.rect(-5 + i * w + 0.06, -2.15, w - 0.12, 1.2, { color: !hit[i] ? '#FFFFFF' : hit[i] > 1 ? '#FDE8E8' : '#DDF5E8', edgeColor: ink, label: '$' + i + '$', labelColor: ink });
  }
  S.caption('$k$ → остача $' + p.n + 'k$ при діленні на $' + p.m + '$, $НСД(' + p.n + '; ' + p.m + ') = ' + d + '$\n' + (d === 1 ? 'остачі різні — на $' + p.n + '$ можна скорочувати'
    : '$0$ і $' + twice + '$ потрапили в ту саму — скорочувати не можна'));
});
