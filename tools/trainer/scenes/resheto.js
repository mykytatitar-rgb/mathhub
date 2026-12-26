// Решето
// Викреслюємо кратні 2, 3, 5, 7 — лишаються прості. У шести стовпчиках (cols=6) усі прості від 5 стоять у двох.
var C = S.colors, COLS = ARGS.cols || 10, TO = ARGS.to || 100, Q = [2, 3, 5, 7, 11].filter(function (q) { return q * q <= TO; }), NEXT = [2, 3, 5, 7, 11][Q.length];
var SOFT = ['#EDEBFD', '#E2EEFE', '#FFF4D6', '#FDE8E8'], EDGE = ['#B9B2F5', '#A9C8F5', '#E3C27A', '#F0B4B4'];
S.view2d({ x: [-0.1, COLS + 0.1], y: [-Math.ceil(TO / COLS) - 0.1, 0.1], fit: true });
S.param('k', { min: 0, max: Q.length, step: 1, value: Q.length, label: 'викреслено', show: function (k) { return k ? 'кратні $' + Q.slice(0, k).join('$, $') + '$' : 'нічого'; } });
/** Котрим із перших k простих викреслено n; −1 — ніким. */
function struck(n, k) { return Q.slice(0, k).findIndex(function (q) { return n !== q && n % q === 0; }); }
function told(k, primes) {
  if (!k) return 'числа від $1$ до $' + TO + '$\nпочинаємо з найменшого простого — $2$';
  if (k < Q.length) return 'викреслено кратні $' + Q.slice(0, k).join('$, $').replace(/, (?=[^,]*$)/, ' і ') + '$, крім ' + (k > 1 ? 'них самих' : 'нього самого') + '\nдалі не викреслене — $' + Q[k] + '$, воно просте';
  if (COLS === 10) return 'до $' + TO + '$ простих — $' + primes + '$\nдалі не треба: $' + NEXT + '^2 > ' + TO + '$';
  return TO === 30 ? 'лишилися $1$ і прості\n$' + NEXT + '^2 > ' + TO + '$, тож вистачає $' + Q.join('$, $') + '$' : 'прості від $5$ — у двох стовпчиках:\n$6k + 1$ і $6k − 1$';
}
S.build(function (p) {
  var primes = 0;
  for (var n = 1; n <= TO; n++) {
    var by = struck(n, p.k), prime = by < 0 && n > 1 && p.k === Q.length;
    primes += prime;
    var x = (n - 1) % COLS, y = -Math.floor((n - 1) / COLS) - 1, ink = by >= 0 ? [SOFT[by], EDGE[by], '#A5A2BE'] : prime ? ['#C9F0DA', C.green, '#0B8A4F'] : ['#FFFFFF', '#8E8BAD', '#1D1B3A'];
    S.rect(x + 0.05, y + 0.05, 0.9, 0.9, { color: ink[0], edgeColor: ink[1], width: prime ? 3 : 2 });
    S.label('$' + n + '$', [x + 0.5, y + 0.5], { room: [1.2, 0.95], color: ink[2] });
  }
  S.caption(told(p.k, primes));
});
