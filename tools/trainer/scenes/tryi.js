// Три множини
// Переріз і обʼєднання трьох кругів.
var C = S.colors, ON = '#CDEFDC', K = [[-1.3, 0.8], [1.3, 0.8], [0, -1.3]], R = 2.3, NAMES = ['A', 'B', 'C'], INK = [C.violet, C.blue, C.amber];
var TAG = [[-2.6, 2], [2.6, 2], [0, -2.8]];
S.view2d({ x: [-4.2, 4.2], y: [-4.1, 3.6], fit: true });
S.param('o', { min: 0, max: 1, step: 1, value: ARGS.o || 0, label: 'дія', show: function (o) { return o ? '∪' : '∩'; } });
S.build(function (p) {
  var P = K.map(function (c) { return S.circlePoints(c, R); });
  (p.o ? P : [S.clip(S.clip(P[0], P[1]), P[2])]).forEach(function (q) { S.polygon(q, { color: ON, edges: false }); });
  K.forEach(function (c, i) {
    S.circle(c, R, { color: INK[i], width: 3 });
    S.label('$' + NAMES[i] + '$', TAG[i], { at: 'c', size: 22, color: INK[i] });
  });
  S.caption('$' + NAMES.join(p.o ? ' ∪ ' : ' ∩ ') + '$ — те, що є ' + (p.o ? 'хоча б в одній' : 'в усіх трьох'));
});
