// Позначки на стрічці
// Сині — через кожні a, червоні — через кожні b. Рухаємо синю позначку й дивимося, де найближча червона. Напр. a=25, b=36.
var C = S.colors, A = ARGS.a || 25, B = ARGS.b || 36;
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
var D = gcd(A, B), HIT = 1;
while ((A * HIT) % B !== D % B) HIT++;
S.view2d({ x: [-5.2, 5.2], y: [-2.2, 2.2], fit: true });
S.param('x', { min: 1, max: B, step: 1, value: ARGS.x || HIT, label: 'синя №', show: S.num });
S.build(function (p) {
  var at = A * p.x, y = Math.max(1, Math.round(at / B)), red = B * y, off = Math.abs(at - red), U = 4.6 / (1.3 * Math.max(A, B));
  S.line([-5, 0], [5, 0], { color: '#1D1B3A', width: 2.4 });
  [[A, 1, C.blue], [B, -1, C.red]].forEach(function (t) {
    for (var v = Math.max(t[0], Math.ceil((at - 5 / U) / t[0]) * t[0]); (v - at) * U <= 5; v += t[0]) {
      var x = (v - at) * U, near = v === (t[1] > 0 ? at : red);
      S.line([x, 0], [x, 0.75 * t[1]], { color: t[2], width: near ? 5 : 2.4 });
      S.label('$' + S.num(v) + '$', [x, 1.35 * t[1]], { room: [t[0] * U, near ? 1.3 : 0.95], color: near ? t[2] : '#55527A' });
    }
  });
  if (off) S.line([0, 0], [(red - at) * U, 0], { color: off === D ? C.green : '#B7791F', width: 8 });
  S.caption('$' + A + ' · ' + p.x + ' = ' + S.num(at) + '$, $' + B + ' · ' + y + ' = ' + S.num(red) + '$\nвідстань $' + off + '$' + (off === D ? ' — менше, ніж НСД, не буває' : ''));
});
