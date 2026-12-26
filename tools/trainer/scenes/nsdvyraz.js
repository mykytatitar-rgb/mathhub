// НСД для кожного n
// Слова: приклад1 10.3.1 10.3.2 10.4.1 10.4.2 10.5.1 10.5.2 10.6.1 10.6.2 10.7.1 10.7.2 10.8.1 10.8.2 10.24 12.30 12.31
// Два вирази з літерою n: рядок НСД показує, які значення взагалі бувають.
var C = S.colors, INK = ['#1D1B3A', C.violet, C.blue];
/* [перший, другий, до чого зводиться НСД, з якого n показуємо] */
var ALL = {
  'приклад1': ['6n+3', '3n', '3; 3n'], '10.3.1': ['n', 'n+1', 'n; 1'], '10.3.2': ['2n', '2n+2', '2n; 2'], '10.4.1': ['n', '2n+1', 'n; 1'], '10.4.2': ['8n+4', '4n', '4; 4n'],
  '10.5.1': ['n', 'n+2', 'n; 2'], '10.5.2': ['n', '4n+3', 'n; 3'], '10.6.1': ['2n+1', '2n+3', '2n+1; 2'], '10.6.2': ['2n+1', '8n+7', '2n+1; 3'],
  '10.7.1': ['4n+3', '20n+23', '4n+3; 8'], '10.7.2': ['12n+1', '30n+2', '1; 6n'], '10.8.1': ['3n+1', '15n+14', '3n+1; 9'], '10.8.2': ['16n+1', '40n+2', '1; 8n'],
  '10.24': ['n^4+4n^2+3', 'n^4+6n^2+8'], '12.30': ['2n-1', 'n+12', 'n+12; 25', 11], '12.31': ['5n-1', 'n-10', 'n-10; 49', 14]
};
var T = ALL[ARGS._ || 'приклад1'], COLS = T[2] ? 5 : 4, W = 1.5, HEAD = T[2] ? 3.2 : 4.4, F = [S.fn('n'), S.fn(T[0]), S.fn(T[1])];
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
function nsd(n) { return gcd(F[1]({ n: n }), F[2]({ n: n })); }
var SEEN = []; for (var i = T[3] || 1; i <= 60; i++) if (SEEN.indexOf(nsd(i)) < 0) SEEN.push(nsd(i));
SEEN.sort(function (a, b) { return a - b; });
S.view2d({ x: [-HEAD - 0.1, COLS * W + 0.1], y: [-4.5, 0.6], fit: true });
S.param('n', { min: T[3] || 1, max: T[2] ? 30 : 5, step: 1, value: ARGS.n || 1, label: 'від $n$', show: S.num });
S.build(function (p) {
  ['n', T[0], T[1], 'НСД'].forEach(function (t, r) {
    var y = -1.2 * r;
    S.label('$' + (r < 3 ? S.put(t, {}) : t) + '$', [-HEAD / 2 - 0.1, y], { room: [HEAD - 0.2, 1.1], color: INK[r] || '#0B8A4F' });
    for (var c = 0; c < COLS; c++) {
      var n = p.n + c, v = r < 3 ? F[r]({ n: n }) : nsd(n), one = v === SEEN[0];
      S.rect(c * W + 0.05, y - 0.5, W - 0.1, 1, r < 3 ? { color: '#FFFFFF', edgeColor: '#C9CBDD', label: '$' + S.num(v) + '$', labelColor: INK[r] }
        : { color: one ? '#DDF5E8' : '#FFF4D6', edgeColor: one ? C.green : '#B7791F', label: '$' + v + '$', labelColor: one ? '#0B8A4F' : '#8A5A10' });
    }
  });
  S.caption((T[2] ? '$НСД(' + T.slice(0, 2).map(function (t) { return S.put(t, {}); }).join('; ') + ') = НСД(' + T[2].split('; ').map(function (t) { return S.put(t, {}); }).join('; ') + ')$' : 'чисельник і знаменник')
    + '\nНСД буває: $' + SEEN.join('$, $') + '$');
});
