// Дві умови — спільні числа
// Слова: рівні
// Остача r при діленні на m і остача s при діленні на n; L — на що ділимо в запитанні. Напр. m=6, r=3, n=4, s=1.
var C = S.colors, A = Object.assign({ m: 6, r: 3, n: 4, s: 1 }, ARGS), EQUAL = ARGS._ === 'рівні', ONE = !EQUAL && typeof ARGS.m === 'number' && typeof ARGS.n !== 'number';
function gcd(a, b) { return b ? gcd(b, a % b) : a; }
var L = A.L || A.m * A.n / gcd(A.m, A.n), ROWS = Math.ceil(L / A.m), W = 9 / A.m;
S.view2d({ x: [-4.6, 4.6], y: [-ROWS * 1.15 - 0.1, 0.2], fit: true });
S.param('k', { min: 0, max: 5, step: 1, value: 0, label: 'наступні $' + L + '$', show: function (k) { return S.num(k + 1); } });
function first(v) { return EQUAL ? v % A.m === v % A.n : v % A.m === A.r; }
function second(v) { return EQUAL || ONE || v % A.n === A.s; }
S.build(function (p) {
  var got = [];
  for (var i = 0; i < L; i++) {
    var v = p.k * L + i, a = first(v), b = second(v), both = a && b;
    if (both) got.push(v % L);
    S.rect(-4.5 + (i % A.m) * W + 0.04, -1.15 * Math.floor(i / A.m) - 1.1, W - 0.08, 1.05, {
      color: both ? '#DDF5E8' : a ? '#EDEBFD' : b && !EQUAL && !ONE ? '#FFF4D6' : '#FFFFFF', edgeColor: both ? C.green : a ? C.violet : b && !EQUAL && !ONE ? '#B7791F' : '#C9CBDD',
      label: '$' + v + '$', labelColor: both ? '#0B8A4F' : '#1D1B3A' });
  }
  var told = EQUAL ? 'зелені: остачі на $' + A.m + '$ і на $' + A.n + '$ рівні' : ONE ? 'зелені: остача на $' + A.m + '$ дорівнює $' + A.r + '$'
    : 'фіолетові: на $' + A.m + '$ остача $' + A.r + '$; жовті: на $' + A.n + '$ остача $' + A.s + '$';
  S.caption(told + '\n' + (got.length ? 'остача при діленні на $' + L + '$: $' + got.join('$, $') + '$' : 'спільних немає — і далі так само'));
});
