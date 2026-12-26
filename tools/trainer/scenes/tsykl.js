// Остачі степенів ідуть по колу
// aⁿ при діленні на m: рядок таблиці — один повний цикл. Напр. a=7, m=5, n=29.
var C = S.colors, A = Object.assign({ a: 7, m: 5, n: 29 }, ARGS), P = 1;
for (var v = A.a % A.m; v !== 1 && P < 60; P++) v = v * A.a % A.m;
var COLS = P > 10 ? 6 : P, ROWS = P > 10 ? Math.ceil(P / 6) : 3, W = Math.min(10 / COLS, 2.4), H = 1.9;
function rem(k) { for (var r = 1; k--;) r = r * A.a % A.m; return r; }
S.view2d({ x: [-5, 5], y: [-ROWS * H, 0], fit: true });
S.param('n', { min: 1, max: A.n + 12, step: 1, value: A.n, label: '$n$', show: S.num });
S.build(function (p) {
  var at = (p.n - 1) % P + 1, laps = (p.n - at) / P;
  for (var i = 0; i < COLS * ROWS; i++) {
    var k = i + 1, x = -COLS * W / 2 + (i % COLS) * W, y = -Math.floor(i / COLS) * H, on = k === at, one = rem(k) === 1;
    S.rect(x + 0.04, y - H + 0.05, W - 0.08, H - 0.1, { color: on ? '#DDF5E8' : one ? '#EDEBFD' : '#FFFFFF', edgeColor: on ? C.green : one ? C.violet : '#C9CBDD' });
    S.label('$' + A.a + '^{' + k + '}$', [x + W / 2, y - 0.5], { room: [W * 1.15, 1.05], color: '#55527A' });
    S.label('$' + rem(k) + '$', [x + W / 2, y - 1.3], { room: [W, 1.2], color: on ? '#0B8A4F' : one ? C.violet : '#1D1B3A' });
  }
  S.caption('цикл — $' + P + '$: далі остачі повторюються\n$' + (laps ? p.n + ' = ' + P + ' · ' + laps + ' + ' + at + '$, тож $' + A.a + '^{' + p.n + '} ≡ ' : '') + A.a + '^{' + at + '} ≡ ' + rem(at) + '$');
});
