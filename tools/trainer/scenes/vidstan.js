// Точки за відстанню до O
// r — радіус; s=0: OM = r, s=1: OM > r, s=-1: OM ≤ r.
var A = Object.assign({ r: 3, s: 0 }, ARGS), C = S.colors, R = A.r, W = R + 3;
S.view2d({ x: [-W, W], y: [-W, W], fit: true });
S.param('d', { min: 0, max: R + 2.5, step: 0.5, value: R + A.s, label: '$OM$', show: S.num });
S.param('t', { min: 0, max: 360, step: 5, value: 40, label: 'напрям', show: function (v) { return S.num(v) + '°'; } });
var ALL = { '0': 'коло радіуса $' + S.num(R) + '$ см із центром $O$', '1': 'зовнішня частина круга радіуса $' + S.num(R) + '$ см, без самого кола', '-1': 'круг радіуса $' + S.num(R) + '$ см разом із колом' }[A.s];
S.build(function (p) {
  var w = S.window(), t = p.t * Math.PI / 180, M = [p.d * Math.cos(t), p.d * Math.sin(t)], ok = A.s ? (A.s > 0 ? p.d > R : p.d <= R) : p.d === R;
  if (A.s > 0) S.rect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0, { color: '#DDF5E8', edgeColor: '#DDF5E8' });
  if (A.s) S.circle([0, 0], R, { fill: A.s > 0 ? '#FFFFFF' : '#DDF5E8', color: A.s > 0 ? '#FFFFFF' : '#DDF5E8', opacity: 1 });
  S.circle([0, 0], R, { color: C.green, width: 3, dashed: A.s > 0 });
  S.line([0, 0], M, { color: ok ? '#0B8A4F' : C.red, width: 2.4 });
  S.point([0, 0], { label: '$O$', at: 'sw' });
  S.point(M, { color: ok ? '#0B8A4F' : C.red, r: 7, label: '$M$', from: [0, 0] });
  S.caption('$OM = ' + S.num(p.d) + '$ см — ' + (ok ? 'підходить' : 'не підходить') + '\nусі такі точки — ' + ALL);
});
