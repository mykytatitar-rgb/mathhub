// Кожному — свій номер
// Слова: n 2n 2n-1 3n 4n+1 2^n 1/n 0.1^n bin prosti tsili ratsionalni
// «2n» — номер і число; «2n | 2n-1» — число одного виду і число другого.
var C = S.colors, L = (ARGS._ || '2n').split('|').map(function (s) { return s.trim(); }), PAIR = L.length > 1 ? L : ['n', L[0]];
function by(k, b) { return function (n) { return String(k * n + (b || 0)); }; }
function prime(p) { for (var d = 2; d * d <= p; d++) if (p % d === 0) return false; return true; }
function nth(n, start, good) { for (var v = start; ; v++) if (good(v) && !--n) return v; }
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
/** Додатний дріб m/k, де m + k — висота, номером i за зростанням висоти. */
function fraction(i) {
  for (var h = 2; ; h++) for (var m = 1; m < h; m++) if (gcd(m, h - m) === 1 && !--i) return m === h - 1 ? String(m) : m + '/' + (h - m);
}
function signed(f) { return function (n) { return n === 1 ? '0' : (n % 2 ? '−' : '') + f(n >> 1); }; }
/* Правило: [як пишемо, число за номером, про порядок]. */
var RULE = {
  'n': ['$n$', by(1)], '2n': ['$2n$', by(2)], '2n-1': ['$2n − 1$', by(2, -1)], '3n': ['$3n$', by(3)], '4n+1': ['$4n + 1$', by(4, 1)],
  '2^n': ['$2^n$', function (n) { return n < 13 ? String(Math.pow(2, n)) : '2^{' + n + '}'; }], '1/n': ['$1/n$', function (n) { return n === 1 ? '1' : '1/' + n; }],
  '0.1^n': ['$0,00…1$', function (n) { return n < 9 ? '0,' + '0'.repeat(n - 1) + '1' : '10^{−' + n + '}'; }],
  'bin': ['з цифр $1$ і $0$', function (n) { return n.toString(2); }, 'за зростанням: $n$-те таке число — це $n$ у двійковому записі'],
  'prosti': ['просте число', function (n) { return String(nth(n, 2, prime)); }, 'виписали за зростанням — і пронумерували'],
  'tsili': ['ціле число', signed(String), 'спершу $0$, далі парами: $1$ і $−1$, $2$ і $−2$, …'],
  'ratsionalni': ['раціональне число', signed(fraction), 'спершу висота $1$, потім $2$, $3$, $4$, …', 'дріб']
};
var ONE = RULE[PAIR[0]], TWO = RULE[PAIR[1]], tall = /1\/n|ratsionalni/.test(PAIR.join()), ROWS = tall ? 4 : 6, STEP = tall ? 1.7 : 1, X = 2.4, SIZE = tall ? 13 : 15;
S.view2d({ x: [-4.4, 4.4], y: [-(ROWS + 1.3) * STEP, 1.1], fit: true });
S.param('a', { min: 1, max: 95, step: 1, value: ARGS.a || 1, label: 'починаючи з', show: S.num });
function put(text, x, y, color, size) { S.label(text, [x, y], { at: 'c', size: size, color: color }); }
S.build(function (p) {
  put(ONE[0], -X, 0.6, C.violet, 15); put(TWO[3] || TWO[0], X, 0.6, C.blue, 15);
  for (var i = 0; i < ROWS; i++) {
    var n = p.a + i, y = -(i + 0.6) * STEP;
    put('$' + ONE[1](n) + '$', -X, y, C.violet, SIZE); put('$' + TWO[1](n) + '$', X, y, C.blue, SIZE);
    S.vector([0, y], [0.9, y], { color: C.green, width: 2.4 }); S.vector([0, y], [-0.9, y], { color: C.green, width: 2.4 });
  }
  put('…', -X, -(ROWS + 0.75) * STEP, C.violet, 14); put('…', X, -(ROWS + 0.75) * STEP, C.blue, 14);
  S.caption(ONE[0] + ' ↔ ' + TWO[0] + '\n' + (TWO[2] || (L.length > 1 ? 'в обох той самий номер, тож кожному — рівно одне' : 'кожне число має свій номер, і вільних номерів немає')));
});
