// Переріз двох трикутників
// Другий трикутник зсуваємо (x, y) й повертаємо (t, градуси); спільна частина — зелена.
var C = S.colors, A = Object.assign({ x: 0, y: 0, t: 60 }, ARGS), NAMES = ['', 'точка', 'відрізок', 'трикутник', 'чотирикутник', 'пʼятикутник', 'шестикутник'];
function triangle(x, y, t) { return [90, 210, 330].map(function (a) { var r = (a + t) * Math.PI / 180; return [x + 3 * Math.cos(r), y + 3 * Math.sin(r)]; }); }
S.view2d({ x: [-4.6, 4.6], y: [-7.6, 5], fit: true });
S.param('x', { min: -4, max: 4, step: 0.5, value: A.x, label: '$x$', show: S.num });
S.param('y', { min: -5, max: 5, step: 0.5, value: A.y, label: '$y$', show: S.num });
S.param('t', { min: 0, max: 120, step: 15, value: A.t, label: 'поворот', show: function (v) { return S.num(v) + '°'; } });
S.build(function (p) {
  var P = triangle(0, 0, 0), Q = triangle(p.x, p.y, p.t), K = S.clip(P, Q);
  S.polygon(P, { color: '#EDEBFD', edges: false }); S.polygon(Q, { color: '#E6EEFF', edges: false });
  if (K.length > 2) S.polygon(K, { color: '#9BDDB9', edges: false });
  S.polyline(P.concat([P[0]]), { color: C.violet, width: 2.6 }); S.polyline(Q.concat([Q[0]]), { color: C.blue, width: 2.6 });
  if (K.length === 2) S.line(K[0], K[1], { color: C.red, width: 5 });
  if (K.length !== 2) K.forEach(function (q) { S.point(q, { color: C.red, r: K.length > 1 ? 4 : 7 }); });
  S.caption(K.length ? 'переріз — ' + NAMES[K.length] : 'спільного немає: $∅$');
});
