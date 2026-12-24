// Різниця квадратів — прямокутник
// a² − b²: з квадрата вирізаємо квадрат, решту розрізаємо й складаємо прямокутник (a − b)(a + b).
var RED = '#C2343A';
S.param('a', { min: 4, max: 7, step: 0.5, value: Number(ARGS.a) || 5, label: '$a$' });
S.param('b', { min: 1, max: 3.5, step: 0.5, value: Number(ARGS.b) || 2, label: '$b$' });
S.view2d({ fit: true, pad: [66, 40, 40] });
S.steps(['$a^2$', '$a^2 - b^2$', 'розрізали', '$(a - b)(a + b)$']);
function sizes(list) { list.forEach(function (m) { S.span(m[0], m[1], '$' + m[2] + '$', { size: 18 }); }); }

/** Квадрат a × a, з кута якого виходить квадрат b × b; out — наскільки вже вийшов. */
function cutting(a, b, out) {
  var d = a - b, e = out ? d : a, off = 0.35 * a * out;
  S.polygon([[0, 0], [a, 0], [a, e], [e, e], [e, a], [0, a]], { color: '#CDC9FA', width: 2 });
  S.label(out < 0.5 ? '$a^2$' : '$a^2 - b^2$', [a / 2, d / 2], { room: [a, d] });
  if (out) S.polyline([[d, a], [a, a], [a, d]], { color: S.colors.red, dashed: true, width: 2 });
  S.rect(d + off, d + 0.6 * off, b, b, { color: '#FDE3E4', width: 2, alpha: 1 - out });
  S.label('$b^2$', [d + b / 2, d + b / 2], { room: [b, b], color: out ? RED : S.colors.ink });
  sizes([[[a, 0], [0, 0], 'a'], [[0, 0], [0, d], 'a - b'], [[0, d], [0, a], 'b']]);
}
/** Дві смужки: верхня відсувається (cut), повертається на чверть оберту й стає праворуч від нижньої (put). */
function moving(a, b, cut, put) {
  var d = a - b, up = 0.12 * a * cut, t = put * Math.PI / 2, x = S.mix(d / 2, a + b / 2, put), y = S.mix(d + b / 2 + up, d / 2, put) + a * 0.35 * Math.sin(Math.PI * put);
  S.rect(0, 0, a, d, { color: '#CDC9FA', width: 2 });
  S.polygon([[-d, -b], [d, -b], [d, b], [-d, b]].map(function (q) { return [x + (q[0] * Math.cos(t) + q[1] * Math.sin(t)) / 2, y + (q[1] * Math.cos(t) - q[0] * Math.sin(t)) / 2]; }), { color: '#C6D8FE', width: 2 });
  sizes([[[a, 0], [0, 0], 'a'], [[0, 0], [0, d], 'a - b']].concat(put < 0.5 ? [[[0, d + up], [0, a + up], 'b'], [[0, a + up], [d, a + up], 'a - b']] : [[[a + b, 0], [a, 0], 'b']]));
}

S.build(function (p) {
  var a = p.a, b = p.b, D = S.num(a * a - b * b);
  if (p.s <= 1) cutting(a, b, p.s); else moving(a, b, S.part(p.s, 1), S.part(p.s, 2));
  S.caption([
    'Квадрат $a^2$, у кутку — квадрат $b^2$',
    'Вирізали $b^2$: лишилось $a^2 - b^2 = ' + D + '$',
    'Решту розрізали на дві смужки, обидві завширшки $a - b$',
    '$a^2 - b^2 = (a - b)(a + b)$\n$' + D + ' = ' + S.num(a - b) + '·' + S.num(a + b) + '$'
  ][p.step]);
});
