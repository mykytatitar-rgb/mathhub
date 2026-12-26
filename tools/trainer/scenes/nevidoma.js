// Девʼять кандидатів
// Слова: 9.42 9.43
// Остача 8 — отже, ділили на 9. Перебираємо невідому цифру.
var C = S.colors, KEY = ARGS._ || '9.42', NAME = KEY === '9.42' ? 'a' : 'b';
function number(d) { return KEY === '9.42' ? 110 * d + 5 : 200 + 11 * d; }
S.view2d({ x: [0, 10.2], y: [-5.4, 0], fit: true });
S.param('d', { min: 1, max: 9, step: 1, value: ARGS.d || 1, label: '$' + NAME + '$', show: S.num });
S.build(function (p) {
  for (var d = 1; d <= 9; d++) {
    var v = number(d), r = v % 9, x = ((d - 1) % 3) * 3.4, y = -Math.floor((d - 1) / 3) * 1.8, hit = r === 8, on = d === p.d;
    S.rect(x + 0.08, y - 1.7, 3.24, 1.6, { color: hit ? '#DDF5E8' : on ? '#EDEBFD' : '#FFFFFF', edgeColor: hit ? C.green : on ? C.violet : '#C9CBDD', label: '$' + v + ' → ' + r + '$', labelColor: hit ? '#0B8A4F' : '#1D1B3A' });
  }
  var n = number(p.d);
  S.caption('$' + n + ' = 9 · ' + Math.floor(n / 9) + ' + ' + n % 9 + '$\nпотрібна остача $8$');
});
