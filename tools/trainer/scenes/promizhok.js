// Складені числа поспіль
// (n + 1)! ділиться на 2, 3, …, n + 1. Тому (n + 1)! + 2, (n + 1)! + 3, … теж діляться — кожне на своє. Напр. n=4.
var MOST = 6;
S.view2d({ x: [-5.1, 5.1], y: [-MOST * 1.15 + 0.5, 0.65], fit: true });
S.param('n', { min: 1, max: MOST, step: 1, value: ARGS.n || 4, label: 'скільки', show: S.num });
S.build(function (p) {
  var f = 1, by = [];
  for (var i = 2; i <= p.n + 1; i++) { f *= i; by.push(i); }
  by.forEach(function (k, r) {
    var y = -1.15 * r;
    S.rect(-5, y - 0.5, 5.2, 1, { color: '#EDEBFD', edgeColor: S.colors.violet, label: '$' + f + ' + ' + k + ' = ' + (f + k) + '$', labelColor: S.colors.violet });
    S.label('$= ' + k + ' · ' + (f + k) / k + '$', [2.6, y], { room: [4.6, 1], color: '#0B8A4F' });
  });
  S.caption('складених поспіль: $' + p.n + '$\n$' + (p.n + 1) + '! = ' + f + '$ ділиться на $' + by.join('$, $') + '$');
});
