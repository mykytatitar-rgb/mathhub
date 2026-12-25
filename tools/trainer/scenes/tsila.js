// Ціла частина числа — сходи
var C = S.colors;
S.view2d({ x: [-4.4, 4.7], y: [-4.4, 4], fit: true });
S.param('x', { min: -3.9, max: 3.9, step: 0.1, value: 3.2, label: '$x$', show: S.num });
S.build(function (p) {
  var m = Math.floor(p.x + 1e-9);
  S.coords();
  for (var k = -4; k <= 3; k++) {
    S.line([k, k], [k + 1, k], { color: k === m ? C.red : C.violet, width: k === m ? 4 : 3 });
    S.point([k, k], { color: k === m ? C.red : C.violet, r: 4.5 });
    S.point([k + 1, k], { color: k === m ? C.red : C.violet, r: 4.5, open: true });
  }
  if (m) S.line([p.x, 0], [p.x, m], { color: C.red, dashed: true });
  S.point([p.x, 0], { color: C.blue, r: 6 });
  S.point([p.x, m], { color: C.red, r: 6 });
  S.caption('$[' + S.num(p.x) + '] = ' + S.num(m) + '$: ' + (Math.abs(p.x - m) < 1e-9 ? 'саме число ціле, тож воно й є відповідь' : 'найближче ціле зліва, бо $' + S.num(m) + ' ≤ ' + S.num(p.x) + ' < ' + S.num(m + 1) + '$'));
});
