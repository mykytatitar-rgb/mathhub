// Остачі — стовпчики
// У кожному стовпчику однакова остача при діленні на m. Напр. m=4, r=1 або m=7, a=16, b=9.
var C = S.colors, PAIR = typeof ARGS.a === 'number', M = ARGS.m || 4, LOW = PAIR ? Math.min(-1, Math.floor(Math.min(ARGS.a, ARGS.b || 0) / M)) : -2, ROWS = 7, W = 10;
S.view2d({ x: [-W / 2, W / 2], y: [-ROWS, 1.3], fit: true });
if (!PAIR) S.param('m', { min: 2, max: 9, step: 1, value: M, label: '$m$', show: S.num });
function pick(name, v) { S.param(name, { min: LOW * M, max: (LOW + ROWS) * M - 1, step: 1, value: v, label: '$' + name + '$', show: S.num }); }
if (PAIR) { pick('a', ARGS.a); pick('b', ARGS.b || 0); } else S.param('r', { min: 0, max: 8, step: 1, value: ARGS.r || 0, label: '$r$', show: S.num });
function rem(v, m) { return ((v % m) + m) % m; }
function pair(a, b) {
  var d = a - b, same = rem(a, M) === rem(b, M);
  return 'остачі: $' + rem(a, M) + '$ і $' + rem(b, M) + '$' + (same ? ' — $' + S.num(a) + ' ≡ ' + S.num(b) + '$ за модулем $' + M + '$' : ' — різні') +
    '\nрізниця $' + S.num(d) + (same ? ' = ' + M + ' · ' + (d < 0 ? '(' + S.num(d / M) + ')' : d / M) + '$' : '$ на $' + M + '$ не ділиться');
}
S.build(function (p) {
  var m = PAIR ? M : p.m, r = PAIR ? -1 : Math.min(p.r, m - 1), w = Math.min(W / m, 1.9), x0 = -m * w / 2;
  for (var j = 0; j < m; j++) {
    var on = PAIR ? j === rem(p.a, m) || j === rem(p.b, m) : j === r;
    S.label('$' + j + '$', [x0 + (j + 0.5) * w, 0.6], { room: [w, 1.2], color: on ? C.red : '#55527A' });
    for (var i = 0; i < ROWS; i++) {
      var v = (LOW + i) * m + j, hit = PAIR ? v === p.a || v === p.b : on;
      S.rect(x0 + j * w + 0.03, -i - 0.97, w - 0.06, 0.94, { color: hit ? '#DDF5E8' : PAIR && on ? '#EDEBFD' : '#FFFFFF', edgeColor: hit ? C.green : '#C9CBDD', label: '$' + S.num(v) + '$', labelColor: hit ? '#0B8A4F' : '#1D1B3A' });
    }
  }
  S.caption(PAIR ? pair(p.a, p.b) : 'червоні — остачі при діленні на $' + m + '$\nзелені числа мають вигляд $' + m + 'k' + (r ? ' + ' + r : '') + '$');
});
