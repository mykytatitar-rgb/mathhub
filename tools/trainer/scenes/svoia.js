// Кожній фігурі — своя ціла точка
// Слова: vidrizky kvadraty kola
var C = S.colors, KIND = ARGS._ || 'vidrizky', SOFT = '#EDEBFD';
function turned(c, r, a) { return [0, 1, 2, 3].map(function (i) { var t = a + Math.PI / 4 + i * Math.PI / 2; return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]; }); }
function nearest(c) { return [Math.round(c[0]), Math.round(c[1])]; }
function pair(q) { return '$(' + S.num(q[0]) + '; ' + S.num(q[1]) + ')$'; }
/** Фігури навколо центрів: draw(центр, номер, чи вона виділена). */
function around(o) {
  return { n: o.at.length, x: o.x, y: o.y, draw: function (k) {
    S.coords();
    o.at.forEach(function (c, i) { o.draw(c, i, i === k); S.point(nearest(c), { color: i === k ? C.red : C.violet, r: i === k ? 6.5 : 4.5 }); });
    S.caption('найближча до центра ціла точка — ' + pair(nearest(o.at[k])) + '\nдо неї менше за $1$, ' + o.so);
  } };
}
var SEG = [[-4.3, -3.1], [-2.6, -0.4], [0.2, 1.2], [1.5, 3.4], [3.8, 5.1]];
var KINDS = {
  vidrizky: { n: SEG.length, x: [-5, 5.8], y: [-1.6, 1.6], draw: function (k) {
    S.line([-9, 0], [9, 0], { color: '#AEB6CC', width: 1.8 });
    for (var i = -5; i <= 5; i++) { S.line([i, -0.12], [i, 0.12], { color: '#5B6380', width: 1.6 }); S.label('$' + S.num(i) + '$', [i, 0], { at: 's', gap: 12, size: 15 }); }
    SEG.forEach(function (g, i) { S.line([g[0], 0], [g[1], 0], { color: i === k ? C.red : C.violet, width: 6 }); S.point([Math.ceil(g[0]), 0], { color: C.amber, r: i === k ? 7 : 5 }); });
    S.caption('на відрізку $[' + S.num(SEG[k][0]) + '; ' + S.num(SEG[k][1]) + ']$ є ціле число $' + S.num(Math.ceil(SEG[k][0])) + '$\nвідрізки не перетинаються, тож числа різні');
  } },
  kvadraty: around({ at: [[-8.3, 7.4], [6.4, 7.7], [-7.6, -7.2], [7.3, -6.4]], x: [-16, 16], y: [-15, 15], so: 'а до сторони — $5$', draw: function (c, i, on) {
    S.polygon(turned(c, 5 * Math.SQRT2, [0.2, 0.7, 0, 0.45][i]), { color: SOFT, edges: false }); var Q = turned(c, 5 * Math.SQRT2, [0.2, 0.7, 0, 0.45][i]);
    S.polyline(Q.concat([Q[0]]), { color: on ? C.red : C.violet, width: on ? 3.4 : 2.4 });
  } }),
  kola: around({ at: [[-2.4, 1.7], [0.3, 2.4], [2.6, 0.6], [-1.5, -1.4], [1.3, -1.7]], x: [-4, 4], y: [-3.2, 3.8], so: 'тож вона в крузі', draw: function (c, i, on) {
    S.circle(c, 1, { fill: SOFT, color: on ? C.red : C.violet, width: on ? 3.4 : 2.4 });
  } })
};
var K = KINDS[KIND];
S.view2d({ x: K.x, y: K.y, fit: true });
S.param('k', { min: 1, max: K.n, step: 1, value: 1, label: 'котра', show: S.num });
S.build(function (p) { K.draw(p.k - 1); });
