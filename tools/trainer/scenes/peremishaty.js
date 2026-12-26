// Точка квадрата → точка сторони
// Десяткові знаки двох координат стають через один у третьому числі.
var C = S.colors;
S.view2d({ x: [-0.22, 1.2], y: [-0.24, 1.16], fit: true });
function cut(v) { return v.toFixed(2).replace('.', ','); }
S.param('x', { min: 0, max: 0.99, step: 0.01, value: 0.37, label: '$x$', show: cut });
S.param('y', { min: 0, max: 0.99, step: 0.01, value: 0.52, label: '$y$', show: cut });
S.build(function (p) {
  var X = cut(p.x), Y = cut(p.y), z = '0,' + X[2] + Y[2] + X[3] + Y[3], K = [+z.replace(',', '.'), 0], M = [p.x, p.y];
  S.rect(0, 0, 1, 1, { color: '#EDEBFD', edgeColor: C.violet });
  S.line([0, 0], [1, 0], { color: C.green, width: 5 });
  S.line([p.x, 0], M, { color: C.blue, width: 1.6, dashed: true }); S.line([0, p.y], M, { color: C.red, width: 1.6, dashed: true });
  S.point(M, { color: C.violet, r: 7, label: '$M$', at: 'ne' }); S.point(K, { color: C.green, r: 7, label: '$K$', at: 's' });
  S.caption('$x = ' + X + '$, $y = ' + Y + '$\nцифри через одну: $z = ' + z + '$');
});
