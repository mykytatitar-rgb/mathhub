// Коли x — ціле
// Слова: приклад5 10.22
// Виражаємо x через y: y і знаменник взаємно прості, тож знаменник має ділити саме число.
var C = S.colors, T = ARGS._ === '10.22' ? [243, 1] : [8, -1], N = T[0], W = 2.55, H = 2.6;
S.view2d({ x: [-5.2, 5.2], y: [-H * 3 + 0.1, 0.1], fit: true });
S.param('y', { min: 1, max: 12, step: 1, value: ARGS.y || (N === 8 ? 3 : 8), label: '$y$', show: S.num });
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
S.build(function (p) {
  for (var y = 1; y <= 12; y++) {
    var q = (y + T[1]) * (y + T[1]), u = N * y, g = gcd(u, q), whole = q && u % q === 0, c = (y - 1) % 4, r = Math.floor((y - 1) / 4), now = y === p.y;
    var x0 = -5.1 + c * W, y0 = -(r + 1) * H + 0.05, ink = whole ? '#0B8A4F' : '#55527A';
    S.rect(x0, y0, W - 0.12, H - 0.15, { color: whole ? '#DDF5E8' : '#FFFFFF', edgeColor: now ? C.violet : whole ? C.green : '#C9CBDD', width: now ? 4 : 2 });
    S.label('$y = ' + y + '$', [x0 + W / 2 - 0.06, y0 + H - 0.6], { room: [W - 0.25, 0.75], color: now ? C.violet : ink });
    S.label(q ? '$' + (whole ? u / q : u / g + '/' + q / g) + '$' : '—', [x0 + W / 2 - 0.06, y0 + 0.82], { room: [W - 0.3, 1.5], color: ink });
  }
  var b = p.y + T[1], ok = b && N % (b * b) === 0;
  S.caption(b ? '$x = ' + N + ' · ' + p.y + ' : ' + b + '^2$\n$' + b * b + '$ ' + (ok ? 'ділить' : 'не ділить') + ' $' + N + '$ — ' + (ok ? 'ціле, $x = ' + N * p.y / (b * b) + '$' : 'не ціле') : '$x · 0 = 8$ — неможливо\n$y ≠ 1$');
});
