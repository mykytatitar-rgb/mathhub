// Ділимо на прості до √n
// Під кожним простим — остача. Нуль — знайшли дільник; дійшли до простого, чий квадрат більший за n, — воно просте. Напр. n=1009.
var C = S.colors, COLS = 7, W = 10 / COLS, PRIMES = [];
for (var q = 2; PRIMES.length < 15; q++) if (PRIMES.every(function (r) { return q % r; })) PRIMES.push(q);
S.view2d({ x: [-5.1, 5.1], y: [-4.3, 0.6], fit: true });
S.param('n', { min: 2, max: 2000, step: 1, value: ARGS.n || 1009, label: '$n$', show: S.num });
function tile(x, y, text, ink, fill) { S.rect(x + 0.05, y - 0.5, W - 0.1, 1, { color: fill, edgeColor: ink, label: '$' + text + '$', labelColor: ink }); }
S.build(function (p) {
  var n = p.n, TRY = PRIMES.filter(function (q) { return q * q <= n; }), hit = TRY.findIndex(function (q) { return n % q === 0; }), next = PRIMES[TRY.length];
  TRY.forEach(function (q, i) {
    var x = -5 + W * (i % COLS), y = -2.6 * Math.floor(i / COLS), off = hit >= 0 && i > hit;
    tile(x, y, q, off ? '#C9CBDD' : C.violet, off ? '#FFFFFF' : '#EDEBFD');
    if (!off) tile(x, y - 1.1, n % q, i === hit ? C.green : '#55527A', i === hit ? '#C9F0DA' : '#FFFFFF');
  });
  S.caption(hit >= 0 ? '$' + n + ' = ' + TRY[hit] + ' · ' + n / TRY[hit] + '$ — складене\nнайменший дільник $' + TRY[hit] + '$ — простий'
    : '$' + n + '$ — просте' + (TRY.length ? ': нуля немає' : '') + '\nдалі не треба: $' + next + '^2 = ' + next * next + ' > ' + n + '$');
});
