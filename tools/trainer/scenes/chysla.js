// Числа: ℕ, ℤ, ℚ
// Одне число — у який із трьох гуртів, вкладених один в один, воно потрапляє.
var C = S.colors, X = typeof ARGS.x === 'number' ? ARGS.x : 0, ALL = [['5', 5, 3.1, 2], ['0', 0, 6.4, 1.4], ['−5', -5, 6.4, 3], ['−1/2', -0.5, 9.4, 1.4], ['3,14', 3.14, 9.4, 3.2], ['π', Math.PI, 11.2, 5.6]];
function same(a, b) { return Math.abs(a - b) < 1e-9; }
var at = ALL.map(function (a) { return same(a[1], X); }).indexOf(true);
if (at < 0) throw new Error('цього числа на кресленні немає: є 5, 0, −5, −1/2, 3,14 і π');
var WHY = ['натуральне, а тому й ціле, і раціональне', 'ціле, але не натуральне: лічити починаємо від 1', 'ціле, але не натуральне: воно відʼємне', 'раціональне: це дріб, а не ціле', 'раціональне: $3,14 = 314/100$', 'дробом із цілих чисел його не записати'];
var IN = [3, 2, 2, 1, 1, 0];                  // скільком гуртам належить, від найбільшого
S.view2d({ x: [-0.4, 12.4], y: [-0.6, 6.4], fit: true });
S.param('i', { min: 0, max: ALL.length - 1, step: 1, value: at, label: 'число', show: function (i) { return ALL[i][0]; } });
S.build(function (p) {
  var n = ALL[p.i], names = ['ℚ', 'ℤ', 'ℕ'];
  [[0.6, 10.4, 4.8, '#EEF1FB', C.blue], [0.9, 7, 3.9, '#E2F5EB', C.green], [1.2, 3.4, 2.5, '#FFF1CC', C.amber]].forEach(function (r, i) {
    S.rect(r[0], r[0] - 0.6, r[1], r[2], { color: r[3], edgeColor: r[4] });
    S.label(names[i], [r[0] + r[1] - 0.45, r[0] - 0.6 + r[2] - 0.42], { at: 'c', size: 20, color: r[4] });
  });
  ALL.forEach(function (a, i) {
    var on = i === p.i;
    S.label('$' + a[0] + '$', [a[2], a[3] - 0.2], { at: 'c', size: on ? 26 : 18, color: on ? C.red : undefined });
  });
  S.caption(['ℕ', 'ℤ', 'ℚ'].map(function (s, i) { return '$' + n[0] + ' ' + (IN[p.i] >= 3 - i ? '∈' : '∉') + ' ' + s + '$'; }).join(', ') + '\n' + WHY[p.i]);
});
