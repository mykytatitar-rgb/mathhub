// Множники поспіль
// Слова: приклад4 10.11.1 10.11.2 10.11.3 10.12.1 10.12.2 10.12.3 10.14.1 10.14.2 10.14.3 10.15.1 10.15.2 10.15.3 10.25 12.14
// Під кожним множником — які прості числа він дає; разом вони складаються в потрібний дільник.
var C = S.colors;
/* [множники, дільник, що ще додано: число · n] */
var ALL = {
  'приклад4': ['n-1 n n+1', 6], '10.11.1': ['n n+1', 2], '10.11.2': ['n n+1 n+2', 6], '10.11.3': ['n-1 n n n+1', 12],
  '10.12.1': ['n-1 n', 2], '10.12.2': ['n-1 n n+1', 6, 12], '10.12.3': ['n-2 n-1 n n+1', 24],
  '10.14.1': ['n n+1 n+2 n+3', 24], '10.14.2': ['n-1 n n+1 n^2+1', 30], '10.14.3': ['n-2 n-1 n n+1 n+2', 120],
  '10.15.1': ['n-1 n n+1', 6, 6], '10.15.2': ['n n+1 n+1 n+2', 12], '10.15.3': ['n-1 n n+1 n+2', 24], '10.25': ['n n+1 n+2 n+3 n+4', 2000], '12.14': ['n-1 n+1', 24]
};
var T = ALL[ARGS._ || 'приклад4'], F = T[0].split(' '), M = T[1], MORE = T[2], BIG = M === 2000, W = 10 / F.length;
var PRIMES = [2, 3, 5].filter(function (q) { return M % q === 0; }), INK = { 2: C.violet, 3: '#B7791F', 5: C.blue }, SOFT = { 2: '#EDEBFD', 3: '#FFF4D6', 5: '#E2EEFE' };
S.view2d({ x: [-5.1, 5.1], y: [-1.35 - PRIMES.length * 1.05, 2], fit: true });
S.param('n', { min: BIG ? 1 : -6, max: BIG ? 130 : 20, step: 1, value: ARGS.n || (BIG ? 122 : 7), label: '$n$', show: S.num });
/** Скільки разів просте q входить у v; у нуль — скільки завгодно, пишемо раз. */
function times(v, q) { for (var k = 0; v && v % q === 0; k++) v /= q; return v ? k : 1; }
S.build(function (p) {
  var V = F.map(function (f) { return S.fn(f)({ n: p.n }); }), prod = V.reduce(function (a, b) { return a * b; }, 1), all = prod + (MORE || 0) * p.n;
  V.forEach(function (v, i) {
    var x = -5 + i * W;
    S.label('$' + S.put(F[i], {}) + '$', [x + W / 2, 1.35], { room: [W, 1.1], color: '#55527A' });
    S.rect(x + 0.1, -0.6, W - 0.2, 1.35, { color: '#FFFFFF', edgeColor: '#1D1B3A', label: '$' + S.num(v) + '$', labelColor: '#1D1B3A' });
    PRIMES.forEach(function (q, r) {
      var k = times(v, q);
      if (k) S.rect(x + 0.1, -1.7 - r * 1.05, W - 0.2, 0.95, { color: SOFT[q], edgeColor: INK[q], label: '$' + q + (k > 1 ? '^' + k : '') + '$', labelColor: INK[q] });
    });
  });
  function neat(v) { return v < 0 ? '(' + S.num(v) + ')' : S.num(v); }
  S.caption('$' + V.map(neat).join(' · ') + (MORE ? ' + ' + MORE + ' · ' + neat(p.n) : '') + (BIG ? '' : ' = ' + S.num(all)) + '$\n'
    + (all % M ? 'на $' + S.num(M) + '$ не ділиться' : BIG ? 'ділиться на $' + S.num(M) + ' = 2^4 · 5^3$' : '$' + S.num(all) + ' = ' + M + ' · ' + neat(all / M) + '$'));
});
