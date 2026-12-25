// Графік руху автобуса
var C = S.colors, K = [[0, 0], [2, 120], [3.5, 120], [4.5, 75], [5.5, 75], [6.5, 45], [7, 0]], Q = 30;       // 30 км — одна клітинка вгору
S.view2d({ x: [-0.9, 7.9], y: [-1.9, 4.8], fit: true });
S.param('t', { min: 0, max: 7, step: 0.25, value: 1, label: '$t$, год', show: S.num });
function leg(t) { for (var i = 0; i < K.length - 2 && t >= K[i + 1][0]; i++); return i; }
function at(t) { var i = leg(t), a = K[i], b = K[i + 1]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
S.build(function (p) {
  var i = leg(p.t), v = (K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]), s = at(p.t), road = -1.25;
  for (var x = 0; x <= 7; x += 0.5) S.line([x, 0], [x, 4.4], { color: '#E6EAF4', width: 1 });
  for (var y = 0.5; y <= 4; y += 0.5) S.line([0, y], [7.3, y], { color: '#E6EAF4', width: 1 });
  S.vector([0, 0], [7.7, 0], { color: '#5B6380', width: 1.6 });
  S.vector([0, 0], [0, 4.7], { color: '#5B6380', width: 1.6 });
  for (var h = 1; h <= 7; h++) S.label('$' + h + '$', [h, 0], { at: 's', size: 15, soft: true });
  [30, 60, 90, 120].forEach(function (d) { S.label('$' + d + '$', [0, d / Q], { at: 'w', size: 15 }); });
  S.label('$s$, км', [0, 4.7], { at: 'e', gap: 8 });
  S.polyline(K.map(function (q) { return [q[0], q[1] / Q]; }), { color: C.violet, width: 3.2 });
  S.polyline([K[i], K[i + 1]].map(function (q) { return [q[0], q[1] / Q]; }), { color: C.red, width: 5 });
  S.line([p.t, 0], [p.t, s / Q], { color: C.red, dashed: true });
  S.line([0, s / Q], [p.t, s / Q], { color: C.red, dashed: true });
  S.point([p.t, s / Q], { color: C.red, r: 6 });
  // дорога: школа ліворуч, замки — за 75 і 120 км
  function along(d) { return 0.4 + d / 120 * 6.4; }
  S.line([along(0), road], [along(120), road], { color: '#8A93B2', width: 5 });
  [[0, 'школа'], [75, '2-й замок'], [120, '1-й замок']].forEach(function (q) { S.point([along(q[0]), road], { color: '#5B6380', r: 5 }); S.label(q[1], [along(q[0]), road], { at: 's', size: 15, gap: 8 }); });
  S.point([along(s), road], { color: C.red, r: 8 });
  S.caption('Минуло $' + S.num(p.t) + '$ год, до школи $' + S.num(s) + '$ км\n' + (v ? 'лінія ' + (v > 0 ? 'йде вгору — їдуть від школи' : 'йде вниз — повертаються') + ', $' + S.num(Math.abs(v)) + '$ км/год' : 'лінія горизонтальна — автобус стоїть, оглядають замок'));
});
