// Стрибки, що зустрічаються
// Згори стрибаємо по a, знизу — по b. Зустрічі — спільні кратні, і всі вони діляться на найменше. Напр. a=8, b=12.
var C = S.colors, A = ARGS.a || 8, B = ARGS.b || 12;
S.view2d({ x: [-0.7, 10.7], y: [-2.7, 2.1], fit: true });
S.param('a', { min: 2, max: Math.max(12, A), step: 1, value: A, label: '$a$', show: S.num });
S.param('b', { min: 2, max: Math.max(12, B), step: 1, value: B, label: '$b$', show: S.num });
S.param('n', { min: 1, max: 3, step: 1, value: ARGS.n || 2, label: 'зустрічей', show: S.num });
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
S.build(function (p) {
  var d = gcd(p.a, p.b), k = p.a * p.b / d, top = k * p.n, u = 10 / top;
  S.line([0, 0], [10, 0], { color: '#1D1B3A', width: 2.4 });
  [[p.a, 1, C.violet], [p.b, -1, C.blue]].forEach(function (t) {
    var w = t[0] * u, h = Math.min(1.1, w * 0.75);
    for (var v = 0; v < top; v += t[0]) {
      var P = [];
      for (var i = 0; i <= 24; i++) P.push([v * u + w * (1 - Math.cos(Math.PI * i / 24)) / 2, t[1] * h * Math.sin(Math.PI * i / 24)]);
      S.polyline(P, { color: t[2], width: 2.4 });
      if (w > 0.95 && (v + t[0]) % k) S.label('$' + (v + t[0]) + '$', [(v + t[0]) * u, (h + 0.5) * t[1]], { room: [w * 0.9, 0.8], color: t[2] });
    }
  });
  for (var i = 1; i <= p.n; i++) { S.point([k * i * u, 0], { color: C.green, r: 8 }); S.label('$' + k * i + '$', [k * i * u, -2.1], { room: [10 / p.n, 1.1], color: '#0B8A4F' }); }
  S.caption('$НСК(' + p.a + '; ' + p.b + ') = ' + k + '$, $НСД(' + p.a + '; ' + p.b + ') = ' + d + '$\n$' + k + ' · ' + d + ' = ' + p.a + ' · ' + p.b + '$');
});
