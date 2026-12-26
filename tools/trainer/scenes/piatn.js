// Сума цифр n і 5n
// Зелені стовпчики — суми однакові. Усі вони стоять під числами, кратними 9.
var C = S.colors, COLS = 5, W = 1.5, HEAD = 2.2;
function sum(n) { return String(n).split('').reduce(function (t, d) { return t + Number(d); }, 0); }
S.view2d({ x: [-HEAD - 0.1, COLS * W + 0.1], y: [-4.5, 0.6], fit: true });
S.param('n', { min: 1, max: 200, step: 1, value: ARGS.n || 16, label: 'від $n$', show: S.num });
S.build(function (p) {
  var found = [];
  [['n', function (n) { return n; }], ['5n', function (n) { return 5 * n; }], ['S(n)', sum], ['S(5n)', function (n) { return sum(5 * n); }]].forEach(function (t, r) {
    S.label('$' + t[0] + '$', [-HEAD / 2, -1.2 * r], { room: [HEAD - 0.1, 1.1], color: r < 2 ? C.violet : '#1D1B3A' });
    for (var c = 0; c < COLS; c++) {
      var n = p.n + c, equal = sum(n) === sum(5 * n), nine = n % 9 === 0;
      if (equal && !r) found.push(n);
      S.rect(c * W + 0.05, -1.2 * r - 0.5, W - 0.1, 1, { color: r > 1 && equal ? '#DDF5E8' : !r && nine ? '#EDEBFD' : '#FFFFFF', edgeColor: r > 1 && equal ? C.green : !r && nine ? C.violet : '#C9CBDD', label: '$' + t[1](n) + '$', labelColor: r > 1 && equal ? '#0B8A4F' : !r && nine ? C.violet : '#1D1B3A' });
    }
  });
  S.caption(found.length ? 'суми однакові: $n = ' + found.join('$, $') + '$ — кратне $9$' : 'тут суми різні');
});
