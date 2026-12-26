// Діагональ Кантора
// Список послідовностей із 0 і 1; k — з котрим рядком порівнюємо нову.
var C = S.colors, INK = '#1B2040', ROWS = ['11010', '00011', '00000', '11111', '10101'], N = ROWS.length;
var diagonal = ROWS.map(function (r, i) { return r[i]; }), fresh = diagonal.map(function (d) { return d === '1' ? '0' : '1'; });
S.view2d({ x: [-1.6, 6], y: [-6.7, 0.6], fit: true });
S.param('k', { min: 0, max: N, step: 1, value: ARGS.k || 0, label: 'порівняти з рядком', show: function (k) { return k ? S.num(k) : '—'; } });
function digit(d, i, y, color) { S.label('$' + d + '$', [i, y], { at: 'c', size: 16, color: color }); }
function row(name, digits, y, color) {
  S.label(name, [-1.1, y], { at: 'c', size: 14, color: C.violet });
  digits.forEach(function (d, i) { digit(d, i, y, color(i)); });
  S.label('…', [N, y], { at: 'c', size: 14 });
}
S.build(function (p) {
  if (p.k) [1 - p.k, -6].forEach(function (y) { S.rect(p.k - 1.4, y - 0.42, 0.8, 0.84, { color: '#FFF1CC', edgeColor: C.amber }); });
  ROWS.forEach(function (r, i) { row('$' + (i + 1) + '$', r.split(''), -i, function (j) { return i === j ? C.red : INK; }); });
  S.line([-1.5, -5], [5.5, -5], { color: '#AEB6CC', width: 1.6 });
  row('нова', fresh, -6, function () { return '#0B8A4F'; });
  S.caption(p.k ? 'це не рядок $' + p.k + '$: на місці $' + p.k + '$ інша цифра\nі так — з кожним рядком'
    : 'діагональ: $' + diagonal.join(', ') + ', …$\nміняємо кожну цифру: $' + fresh.join(', ') + ', …$');
});
