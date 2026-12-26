// Дільники парами
// d ↔ n : d. У квадрата середній дільник сам собі пара.
var C = S.colors;
S.view2d({ x: [-0.8, 12.8], y: [-1.6, 5], fit: true });
S.param('n', { min: 1, max: 100, step: 1, value: ARGS.n || 36, label: '$n$', show: S.num });
S.build(function (p) {
  var L = [], n = p.n;
  for (var d = 1; d <= n; d++) if (n % d === 0) L.push(d);
  var c = L.length, w = 12 / Math.max(c, 4), x0 = 6 - (c - 1) * w / 2;
  function x(i) { return x0 + i * w; }
  for (var i = 0; 2 * i < c - 1; i++) {
    var a = x(i), b = x(c - 1 - i), h = 4.2 * (b - a) / 12 + 0.5, P = [];
    for (var t = 0; t <= 40; t++) P.push([(a + b) / 2 - (b - a) / 2 * Math.cos(Math.PI * t / 40), 0.45 + h * Math.sin(Math.PI * t / 40)]);
    S.polyline(P, { color: C.violet, width: 2.4 });
  }
  L.forEach(function (d, i) {
    var mid = 2 * i === c - 1;
    if (mid) S.circle([x(i), 0], 0.55, { fill: '#FDE8E8', color: C.red, width: 3 });
    S.label('$' + d + '$', [x(i), 0], { room: [w * 1.15, 1.6], color: mid ? C.red : C.violet });
  });
  S.caption('дільників: $' + c + '$ — ' + (c % 2 ? 'непарна кількість\n$' + n + ' = ' + L[(c - 1) / 2] + '^2$: $' + L[(c - 1) / 2] + '$ — сам собі пара' : 'парна кількість\nкожна дуга — добуток $' + n + '$'));
});
