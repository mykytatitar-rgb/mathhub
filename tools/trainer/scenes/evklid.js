// Добуток простих плюс 1
// Перемножили перші k простих і додали 1. На жодне з них M не ділиться, а простий дільник у M є — отже, він новий.
var C = S.colors, PRIMES = [2, 3, 5, 7, 11, 13, 17];
S.view2d({ x: [-5.1, 5.1], y: [-4.8, 0.6], fit: true });
S.param('k', { min: 1, max: PRIMES.length, step: 1, value: ARGS.k || 6, label: 'простих', show: S.num });
function factors(n) { for (var L = [], d = 2; d * d <= n; d++) while (n % d === 0) { L.push(d); n /= d; } return L.concat(n); }
function row(y, list, w, ink, fill) {
  list.forEach(function (t, i) { S.rect((i - list.length / 2) * w + 0.05, y - 0.5, w - 0.1, 1, { color: fill, edgeColor: ink, label: '$' + t + '$', labelColor: ink }); });
}
S.build(function (p) {
  var L = PRIMES.slice(0, p.k), M = L.reduce(function (a, b) { return a * b; }) + 1, NEW = factors(M), w = Math.min(10 / p.k, 1.7);
  row(0, L, w, C.violet, '#EDEBFD');
  row(-1.1, L.map(function () { return 1; }), w, '#55527A', '#FFFFFF');
  S.label('$M = ' + (p.k > 3 ? '2 · 3 · … · ' + L[p.k - 1] : L.join(' · ')) + ' + 1 = ' + M + '$', [0, -2.6], { room: [10, 1.1] });
  row(-4.1, NEW, 2.6, C.green, '#C9F0DA');
  S.caption('на кожне з них $M$ дає остачу $1$\n' + (NEW.length > 1 ? 'нові прості: $' + NEW.slice(0, -1).join('$, $') + '$ і $' + NEW[NEW.length - 1] + '$' : 'нове просте — саме $M = ' + M + '$'));
});
