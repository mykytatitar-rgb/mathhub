// Одне число — різні дільники
// Слова: 9.8 9.9 9.35
// Стовпчик висотою d: зафарбовано остачу, верх лишається порожнім завжди.
var C = S.colors, KEY = ARGS._ || '9.8', T = { '9.8': [[2, 3, 6, 9], 18, 11], '9.9': [[2, 4, 8], 16, 9], '9.35': [[3, 6, 9], 1, 0] }[KEY], D = T[0], SUM = KEY === '9.35';
S.view2d({ x: [-0.4, D.length * 2.4], y: [-1.5, 10], fit: true });
S.param('k', { min: SUM ? 1 : 0, max: SUM ? 40 : 10, step: 1, value: typeof ARGS.k === 'number' ? ARGS.k : SUM ? 17 : 1, label: SUM ? '$n$' : '$k$', show: S.num });
S.build(function (p) {
  var v = T[1] * p.k + T[2], R = D.map(function (d) { return v % d; }), total = R.reduce(function (a, b) { return a + b; }, 0);
  D.forEach(function (d, i) {
    var x = i * 2.4;
    for (var j = 0; j < d; j++) S.rect(x + 0.2, j + 0.05, 1.5, 0.9, { color: j < R[i] ? '#DDF5E8' : '#FFFFFF', edgeColor: j < R[i] ? C.green : '#C9CBDD', label: j === R[i] - 1 ? '$' + R[i] + '$' : '', labelColor: '#0B8A4F' });
    S.label('на $' + d + '$', [x + 0.95, -0.8], { room: [2.3, 1.9], color: C.violet });
  });
  S.caption((SUM ? '$n = ' + v + '$' : '$' + T[1] + ' · ' + p.k + ' + ' + T[2] + ' = ' + v + '$') + '\nостачі: $' + R.join(SUM ? ' + ' : '$, $') + (SUM ? ' = ' + total + '$' + (total === 15 ? ' — найбільша можлива' : ', а треба $15$') : '$'));
});
