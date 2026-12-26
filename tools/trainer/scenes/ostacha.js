// Ділення з остачею на прямій
// Число a стоїть між сусідніми кратними числа b: a = bq + r. Напр. a=-26, b=3.
var C = S.colors, A = Object.assign({ a: -26, b: 3 }, ARGS), STEP = 2.2;
S.view2d({ x: [-5, 7.2], y: [-1.6, 2.8], fit: true });
S.param('a', { min: Math.min(-40, A.a - 20), max: Math.max(60, A.a + 20), step: 1, value: A.a, label: '$a$', show: S.num });
S.param('b', { min: 2, max: Math.max(20, A.b), step: 1, value: A.b, label: '$b$', show: S.num });
function neat(v) { return v < 0 ? '(' + S.num(v) + ')' : S.num(v); }
S.build(function (p) {
  var q = Math.floor(p.a / p.b), r = p.a - p.b * q, x = STEP * r / p.b;
  S.vector([-5, 0], [7.2, 0], { color: '#1D1B3A', width: 2.4 });
  for (var i = -2; i <= 3; i++) {
    var near = i === 0 || i === 1;
    S.line([i * STEP, -0.22], [i * STEP, 0.22], { color: near ? C.violet : '#8E8BAD', width: near ? 4 : 2.4 });
    S.label('$' + S.num(p.b * (q + i)) + '$', [i * STEP, -0.85], { room: [2.1, 1], color: near ? C.violet : '#55527A' });
  }
  if (r) {
    S.line([0, 0], [x, 0], { color: C.red, width: 7 });
    S.line([0, 1.35], [x, 1.35], { color: C.red, width: 2.4 });
    S.line([0, 0.3], [0, 1.5], { color: C.red, width: 1.6 }); S.line([x, 0.3], [x, 1.5], { color: C.red, width: 1.6 });
  }
  S.label('$r = ' + r + '$', [x / 2, 2.1], { room: [3, 1.2], color: C.red });
  S.point([x, 0], { color: C.green, r: 8 });
  S.caption('$' + S.num(p.a) + ' = ' + p.b + ' · ' + neat(q) + ' + ' + r + '$\nчастка $' + S.num(q) + '$, остача $' + r + '$' + (p.a < 0 && r ? ' — вона не буває відʼємною' : ''));
});
