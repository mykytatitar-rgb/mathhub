// Відрізали смужку: що лишилось
var C = S.colors, A = 40;
S.view2d({ x: [-7, 47], y: [-8, 44], fit: true });
S.param('x', { min: 1, max: 39, step: 1, value: 15, label: '$x$', show: S.num });
S.build(function (p) {
  S.rect(p.x, 0, A - p.x, A, { color: '#DDF5E8', edgeColor: C.green, label: p.x < 32 ? '$S$' : undefined, labelColor: '#0B8A4F' });
  S.rect(0, 0, p.x, A, { color: '#FFE9A8', edgeColor: '#B7791F' });
  S.span([p.x, 0], [0, 0], '$x$', { gap: 12 });
  S.span([A, 0], [p.x, 0], '$40 − x$', { gap: 12 });
  S.span([0, 0], [0, A], '$40$', { gap: 12 });
  S.caption('$S = 40·(40 − ' + S.num(p.x) + ') = ' + S.num(A * (A - p.x)) + '$ см²\nсмужка має бути, і щось має лишитись, тож $0 < x < 40$');
});
