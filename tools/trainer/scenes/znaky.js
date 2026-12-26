// Різниця сум цифр
// Цифри 1–6 на шести місцях: три зі знаком «+», три зі знаком «−». Різниця непарна й не більша за 9.
var C = S.colors, PICKS = [];
for (var a = 1; a < 5; a++) for (var b = a + 1; b < 6; b++) for (var c = b + 1; c < 7; c++) PICKS.push([a, b, c]);
S.view2d({ x: [-5.6, 5.6], y: [-3.6, 0.7], fit: true });
S.param('i', { min: 1, max: PICKS.length, step: 1, value: ARGS.i || PICKS.length, label: 'вибір', show: S.num });
function sum(t) { return t[0] + t[1] + t[2]; }
S.build(function (p) {
  var plus = PICKS[p.i - 1], minus = [1, 2, 3, 4, 5, 6].filter(function (d) { return plus.indexOf(d) < 0; }), diff = sum(plus) - sum(minus);
  for (var i = 0; i < 6; i++) {
    var up = i % 2, ink = up ? C.violet : '#8A5A10';
    S.rect(-4.2 + 1.4 * i + 0.06, -0.5, 1.28, 1, { color: up ? '#EDEBFD' : '#FFF4D6', edgeColor: ink, label: '$' + (up ? plus : minus)[(i - up) / 2] + '$', labelColor: ink });
    S.label(up ? '$+$' : '$−$', [-3.5 + 1.4 * i, -0.95], { room: [1, 0.7], color: ink });
  }
  S.line([-5.5, -2.2], [5.5, -2.2], { width: 2, color: '#8E8BAD' });
  for (var v = -11; v <= 11; v++) {
    var bad = v % 11 === 0, can = v % 2 !== 0 && Math.abs(v) <= 9;
    if (bad || can) S.circle([v * 0.47, -2.2], bad ? 0.2 : 0.14, { fill: bad ? '#FDE8E8' : v === diff ? C.violet : '#FFFFFF', color: bad ? C.red : C.violet, width: 3 });
    if (bad || v === diff) S.label('$' + S.num(v) + '$', [v * 0.47, bad ? -3 : -1.6], { room: [1.2, 0.8], color: bad ? C.red : C.violet });
  }
  S.caption('$(' + plus.join(' + ') + ') − (' + minus.join(' + ') + ') = ' + S.num(diff) + '$\nнепарна, до $9$ — у червоні не влучає');
});
