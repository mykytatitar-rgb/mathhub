// Половина показника
// a^{p−1} − 1 = (a^h − 1)(a^h + 1), де h — половина від p − 1: одна з дужок ділиться на p. Зелені числа дають 1, червоні −1. Напр. p=17.
var C = S.colors, PS = [5, 7, 11, 13, 17, 19, 23, 29];
var P0 = ARGS.p || 17;
S.view2d({ x: [-5.1, 5.1], y: [-4.8, 0.7], fit: true });
S.param('a', { min: 1, max: 28, step: 1, value: ARGS.a || 3, label: '$a$', show: S.num });
S.param('i', { min: 1, max: PS.length, step: 1, value: Math.max(0, PS.indexOf(P0)) + 1, label: '$p$', show: function (v) { return S.num(PS[v - 1]); } });
function half(a, q) { for (var r = 1, k = (q - 1) / 2; k--;) r = r * a % q; return r; }
S.build(function (p) {
  var q = PS[p.i - 1], h = (q - 1) / 2, cols = [8, 7, 6, 5, 4].find(function (c) { return (q - 1) % c === 0; }) || 8, w = 10 / cols, v = half(p.a, q);
  for (var a = 1; a < q; a++) {
    var x = -5 + ((a - 1) % cols) * w, y = -1.25 * Math.floor((a - 1) / cols), yes = half(a, q) === 1, on = a === p.a;
    S.rect(x + 0.06, y - 0.5, w - 0.12, 1, { color: yes ? '#C9F0DA' : '#FDE8E8', edgeColor: on ? '#1D1B3A' : yes ? C.green : C.red, width: on ? 5 : 2, label: '$' + a + '$', labelColor: yes ? '#0B8A4F' : '#A32A2A' });
  }
  S.caption('$' + p.a + '^{' + h + '} ≡ ' + (v > 1 ? '−1' : v) + '$ за модулем $' + q + '$\nзелених і червоних порівну — по $' + h + '$');
});
