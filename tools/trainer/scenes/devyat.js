// Два числа з сумою цифр n
// a закінчується на 12, b — на 21; решта одиниці. Сума цифр в обох n, а різниця завжди 9.
var C = S.colors;
S.view2d({ x: [-5.1, 5.1], y: [-3.4, 0.7], fit: true });
S.param('n', { min: 1, max: 12, step: 1, value: ARGS.n || 6, label: '$n$', show: S.num });
S.build(function (p) {
  var a = p.n < 2 ? '1' : new Array(p.n - 1).join('1') + '2', b = String(Number(a) + 9), w = Math.min(0.88, 10 / b.length);
  [[a, 0, C.violet, '#EDEBFD', 'a'], [b, -1.3, C.blue, '#E2EEFE', 'b']].forEach(function (t) {
    for (var i = 0; i < t[0].length; i++) S.rect(b.length * w / 2 - (t[0].length - i) * w + 0.04, t[1] - 0.5, w - 0.08, 1, { color: t[3], edgeColor: t[2], label: '$' + t[0][i] + '$', labelColor: t[2] });
  });
  S.label('$' + b + ' − ' + a + ' = 9$', [0, -2.7], { room: [10, 1.1], color: '#0B8A4F' });
  S.caption('сума цифр в обох — $' + p.n + '$\n$9$ ' + (9 % p.n ? 'на $' + p.n + '$ не ділиться — $' + p.n + '$ не годиться' : 'на $' + p.n + '$ ділиться — може годитися'));
});
