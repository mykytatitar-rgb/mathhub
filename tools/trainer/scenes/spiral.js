// Цілі точки: обхід по спіралі
var C = S.colors, LAST = 49, WAY = [[1, 0], [0, 1], [-1, 0], [0, -1]], P = [[0, 0]];
// сторони спіралі: 1, 1, 2, 2, 3, 3, … кроків
for (var side = 0; P.length < LAST; side++) for (var k = 0; k <= side >> 1 && P.length < LAST; k++) {
  var e = P[P.length - 1], w = WAY[side % 4];
  P.push([e[0] + w[0], e[1] + w[1]]);
}
S.view2d({ x: [-3.9, 3.9], y: [-3.9, 3.9], fit: true });
S.param('n', { min: 1, max: LAST, step: 1, value: ARGS.n || 12, label: 'номер', show: S.num });
S.build(function (p) {
  var on = P[p.n - 1];
  S.line([-9, 0], [9, 0], { color: '#AEB6CC', width: 1.6 }); S.line([0, -9], [0, 9], { color: '#AEB6CC', width: 1.6 });
  P.forEach(function (q, i) { S.point(q, { color: i < p.n ? C.violet : '#AEB6CC', r: i < p.n ? 5 : 3.4 }); });
  if (p.n > 1) S.polyline(P.slice(0, p.n), { color: C.red, width: 2.6 });
  S.point(on, { color: C.red, r: 7 });
  S.caption('№ ' + p.n + ': $(' + S.num(on[0]) + '; ' + S.num(on[1]) + ')$\nкожна ціла точка дочекається свого номера');
});
