// Сума цифр знову й знову
// Слова: добуток
// Число → сума цифр → її сума цифр … Остача на 9 щоразу та сама, тож останню цифру видно одразу.
var C = S.colors, MULT = ARGS._ === 'добуток', ROWS = 4;
S.view2d({ x: [-5.1, 5.1], y: [-6.4, 1.2], fit: true });
if (!MULT) S.param('a', { min: 2, max: 40, step: 1, value: ARGS.a || 28, label: 'основа', show: S.num });
S.param('k', { min: 1, max: MULT ? 99 : 101, step: 1, value: ARGS.k || (MULT ? 99 : 101), label: MULT ? 'множників до' : 'степінь', show: S.num });
function number(p) {
  if (!MULT) return BigInt(p.a) ** BigInt(p.k);
  for (var v = 1000n, i = 2; i <= p.k; i++) v *= BigInt(i);
  return v;
}
function digits(s) { return String(s.split('').reduce(function (t, d) { return t + Number(d); }, 0)); }
function short(s) { return s.length < 15 ? s : s.slice(0, 6) + '…' + s.slice(-6); }
S.build(function (p) {
  var s = String(number(p)), rest = Number(BigInt(s) % 9n), chain = [s];
  while (s.length > 1) chain.push(s = digits(s));
  S.label('остача на $9$', [3.6, 0.85], { room: [3, 0.7], color: '#0B8A4F' });
  chain.slice(0, ROWS).forEach(function (t, i) {
    var y = -1.7 * i, last = t.length === 1;
    if (i) S.vector([-1.6, y + 1.15], [-1.6, y + 0.6], { color: '#8E8BAD', width: 2.4 });
    S.rect(-5, y - 0.5, 6.8, 1, { color: last ? '#DDF5E8' : '#EDEBFD', edgeColor: last ? C.green : C.violet, label: '$' + short(t) + '$', labelColor: last ? '#0B8A4F' : C.violet });
    S.label('$' + rest + '$', [3.6, y], { room: [2, 1], color: '#0B8A4F' });
  });
  S.caption((MULT ? '$1 · 2 · … · ' + p.k + ' · 1000$' : '$' + p.a + '^{' + p.k + '}$') + ': цифр $' + chain[0].length + '$\nостача на $9$ не змінюється, тож у кінці $' + chain[chain.length - 1] + '$');
});
