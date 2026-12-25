// Коробка з листа жерсті
// Лист 100 × 100 см, у кутах вирізано квадрати x × x, краї зігнуто.
var C = S.colors, A = 100, U = 20;
S.view3d({ camera: [6, -7.5, 6.5], target: [0, 0, 0.4], fit: true });
S.param('x', { min: 5, max: 45, step: 1, value: 20, label: '$x$', show: S.num });
S.steps(['вирізали кути', 'зігнули краї']);
S.build(function (p) {
  var x = p.x / U, h = (A - 2 * p.x) / U / 2, g = p.s * Math.PI / 2, out = h + x * Math.cos(g), up = x * Math.sin(g), full = A / U / 2;
  S.polygon([[-h, -h, 0], [h, -h, 0], [h, h, 0], [-h, h, 0]], { color: '#8F86F5', opacity: 0.9 });
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (d) {
    var n = [-d[1], d[0]];
    function at(r, s, z) { return [d[0] * r + n[0] * s, d[1] * r + n[1] * s, z]; }
    S.polygon([at(h, -h, 0), at(h, h, 0), at(out, h, up), at(out, -h, up)], { color: C.violet, opacity: 0.34 });
  });
  if (p.s < 0.5) [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (q) { S.polyline([[q[0] * h, q[1] * full, 0], [q[0] * full, q[1] * full, 0], [q[0] * full, q[1] * h, 0]], { color: '#5B6380', dashed: true, width: 1.8 }); });
  S.label('$' + S.num(A - 2 * p.x) + '$', [0, -h, 0], { at: 's', size: 17, gap: 8 });
  S.label('$' + S.num(p.x) + '$', p.s < 0.5 ? [h, -(h + x / 2), 0] : [h, -h, up / 2], { at: 'e', size: 17, gap: 8, color: C.red });
  var a = A - 2 * p.x;
  S.caption('дно $' + S.num(a) + ' × ' + S.num(a) + '$, висота $' + S.num(p.x) + '$\n$V = (100 − 2·' + S.num(p.x) + ')^2 · ' + S.num(p.x) + ' = ' + S.num(a * a * p.x) + '$ см³');
});
