// Медіана й половина сторони
// Медіана CM коротша, рівна чи довша за половину AB — від цього залежить кут C.
var C = S.colors, H = 4, T = 70 * Math.PI / 180;
S.view2d({ x: [-5, 5], y: [-1.4, 7.4], fit: true });
S.param('m', { min: 2, max: 7, step: 0.5, value: 5.5, label: 'медіана', show: S.num });
S.build(function (p) {
  var A = [-H, 0], B = [H, 0], M = [0, 0], P = [p.m * Math.cos(T), p.m * Math.sin(T)], d = p.m - H;
  S.arc(M, H, 0, Math.PI, { color: C.blue, dashed: true });
  S.polygon([A, B, P], { color: '#EDEBFD', edgeColor: C.violet });
  S.line(M, P, { color: C.red, width: 2.6, label: '$' + S.num(p.m) + '$' });
  S.span(M, A, '$4$'); S.span(B, M, '$4$');
  S.angle(A, P, B, { color: C.green, width: 2.6 });
  S.point(A, { label: '$A$', at: 'w' }); S.point(B, { label: '$B$', at: 'e' }); S.point(M, { label: '$M$', at: 'nw' }); S.point(P, { label: '$C$', at: 'n' });
  S.caption('медіана $' + S.num(p.m) + '$ ' + (d > 0 ? 'більша за половину' : d < 0 ? 'менша від половини' : 'дорівнює половині') + ' сторони $4$\n' + (d > 0 ? 'кут $C$ — гострий' : d < 0 ? 'кут $C$ — тупий' : '$C$ — на колі з діаметром $AB$: кут $C$ — прямий'));
});
