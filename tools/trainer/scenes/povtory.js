// Десять цифр у числі n² + 1
// Якби всі цифри були різні, сума була б 45 і число ділилося б на 3. А n² + 1 на 3 не ділиться.
var C = S.colors, INK = [[C.violet, '#EDEBFD'], [C.blue, '#E2EEFE'], ['#8A5A10', '#FFF4D6'], [C.red, '#FDE8E8'], ['#0B8A4F', '#DDF5E8']];
S.view2d({ x: [-5.1, 5.1], y: [-1.9, 0.7], fit: true });
S.param('n', { min: 31623, max: 99999, step: 1, value: ARGS.n || 35376, label: '$n$', show: S.num });
S.build(function (p) {
  var v = p.n * p.n + 1, d = String(v).split(''), twice = [];
  d.forEach(function (c, i) { if (d.indexOf(c) < i && twice.indexOf(c) < 0) twice.push(c); });
  d.forEach(function (c, i) {
    var k = twice.indexOf(c), ink = k < 0 ? ['#C9CBDD', '#FFFFFF'] : INK[k];
    S.rect(-4.96 + i, -0.5, 0.92, 1, { color: ink[1], edgeColor: ink[0], label: '$' + c + '$', labelColor: k < 0 ? '#1D1B3A' : ink[0] });
  });
  S.label('повторюється: $' + twice.sort().join('$, $') + '$', [0, -1.35], { room: [10, 1] });
  S.caption('$' + p.n + '^2 + 1 = ' + v + '$\nна $3$ остача $' + v % 3 + '$, а з різних цифр була б $0$');
});
