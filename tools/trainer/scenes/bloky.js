// Два числа з однакових блоків
// Слова: сума
// m = da, n = db: блок d — НСД, а коли a і b взаємно прості, то НСК = dab. Напр. d=5, a=7, b=3.
var C = S.colors, A = Object.assign({ d: 5, a: 7, b: 3 }, ARGS), SUM = ARGS._ === 'сума';
S.view2d({ x: [-5.6, 5.1], y: [-2.6, 1.1], fit: true });
S.param('d', { min: 1, max: Math.max(12, A.d), step: 1, value: A.d, label: '$d$', show: S.num });
S.param('a', { min: 1, max: 13, step: 1, value: A.a, label: '$a$', show: S.num });
S.param('b', { min: 1, max: 13, step: 1, value: A.b, label: '$b$', show: S.num });
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
S.build(function (p) {
  var g = gcd(p.a, p.b), w = 9.6 / Math.max(p.a, p.b), m = p.d * p.a, n = p.d * p.b, D = p.d * g, K = p.d * p.a * p.b / g;
  [['m', p.a, C.violet, '#EDEBFD'], ['n', p.b, C.blue, '#E2EEFE']].forEach(function (r, i) {
    S.label('$' + r[0] + '$', [-5.1, -1.7 * i], { room: [0.9, 1.1], color: r[2] });
    for (var k = 0; k < r[1]; k++) S.rect(-4.6 + k * w, -1.7 * i - 0.6, w, 1.2, { color: r[3], edgeColor: r[2], label: w > 0.6 ? '$' + p.d + '$' : '', labelColor: r[2] });
  });
  S.caption('$m = ' + p.d + ' · ' + p.a + ' = ' + m + '$, $n = ' + p.d + ' · ' + p.b + ' = ' + n + '$\n' + (SUM ? '$НСД + НСК = ' + D + ' + ' + K + ' = ' + (D + K) + '$, а $m + n = ' + (m + n) + '$'
    : '$НСД = ' + D + '$, $НСК = ' + K + '$' + (g > 1 ? ' — у $' + p.a + '$ і $' + p.b + '$ є спільний дільник $' + g + '$' : ' $= ' + p.d + ' · ' + p.a + ' · ' + p.b + '$')));
});
