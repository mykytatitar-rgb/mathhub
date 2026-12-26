// Дві умови на одній прямій
// Остача дорівнює частці: n = (a + 1)q і n = (b + 1)p. Напр. a=9, b=14.
var C = S.colors, A = ARGS.a || 9, B = ARGS.b || 14, TOP = Math.max((A + 1) * (A - 1), (B + 1) * (B - 1)), W = 10;
var BOTH = []; for (var v = A + 1; v <= (A + 1) * (A - 1); v += A + 1) if (v % (B + 1) === 0 && v / (B + 1) < B) BOTH.push(v);
function x(v) { return -5 + W * v / TOP; }
S.view2d({ x: [-5.3, 5.3], y: [-1.6, 3.6], fit: true });
S.param('q', { min: 1, max: A - 1, step: 1, value: Math.min(ARGS.q || BOTH[0] / (A + 1), A - 1), label: '$q$', show: S.num });
S.build(function (p) {
  [[A, 2, C.violet], [B, 0, C.blue]].forEach(function (r) {
    S.line([-5, r[1]], [5, r[1]], { color: '#8E8BAD', width: 2 });
    for (var q = 1; q < r[0]; q++) S.point([x((r[0] + 1) * q), r[1]], { color: BOTH.indexOf((r[0] + 1) * q) < 0 ? r[2] : C.green, r: BOTH.indexOf((r[0] + 1) * q) < 0 ? 4 : 8 });
  });
  BOTH.forEach(function (v) { S.line([x(v), 0], [x(v), 2], { color: C.green, width: 2.4 }); S.label('$' + v + '$', [x(v), -0.85], { room: [2.4, 1.2], color: '#0B8A4F' }); });
  var n = (A + 1) * p.q;
  S.point([x(n), 2], { color: C.red, r: 8, open: true }); S.label('$' + n + '$', [x(n), 2.95], { room: [2, 1.2], color: C.red });
  S.caption('$' + n + ' = ' + A + ' · ' + p.q + ' + ' + p.q + ' = ' + (A + 1) + ' · ' + p.q + '$\n' + (BOTH.indexOf(n) < 0 ? 'на $' + (B + 1) + '$ не ділиться' : '$= ' + B + ' · ' + n / (B + 1) + ' + ' + n / (B + 1) + '$ — підходить'));
});
