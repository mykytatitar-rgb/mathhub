// Три автомати
// Картка (m; n): I — (m − n; n), II — (m + n; n), III — (n; m). НСД на картці не змінюється.
var C = S.colors, OPS = [3, 1, 3, 1, 2, 3, 2], W = 3.45;
var DO = { 1: function (m, n) { return [m - n, n]; }, 2: function (m, n) { return [m + n, n]; }, 3: function (m, n) { return [n, m]; } };
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); return b ? gcd(b, a % b) : a; }
function pair(t) { return '$(' + S.num(t[0]) + '; ' + S.num(t[1]) + ')$'; }
S.view2d({ x: [-5.1, 5.3], y: [-7.2, 0.8], fit: true });
S.param('m', { min: 1, max: 60, step: 1, value: ARGS.m || 46, label: '$m$', show: S.num });
S.param('n', { min: 1, max: 60, step: 1, value: ARGS.n || 51, label: '$n$', show: S.num });
S.param('k', { min: 0, max: OPS.length, step: 1, value: OPS.length, label: 'кроків', show: S.num });
S.build(function (p) {
  var t = [p.m, p.n], d = gcd(p.m, p.n);
  for (var i = 0; i <= p.k; i++) {
    var c = i % 3, y = -1.8 * Math.floor(i / 3);
    if (i) { t = DO[OPS[i - 1]](t[0], t[1]); S.label(['', 'I', 'II', 'III'][OPS[i - 1]], [-4.5 + c * W, y + 0.45], { room: [1.05, 0.8], color: C.red }); S.vector([-4.95 + c * W, y - 0.15], [-4.05 + c * W, y - 0.15], { color: C.red, width: 2.4 }); }
    S.rect(-3.98 + c * W, y - 0.6, W - 1.05, 1.2, { color: '#EDEBFD', edgeColor: C.violet, label: pair(t), labelColor: C.violet });
  }
  S.label('треба', [-3.4, -6.2], { room: [2.4, 1], color: C.red });
  S.rect(-1.9, -6.8, 2.6, 1.2, { color: '#FDE8E8', edgeColor: C.red, label: pair([15, 33]), labelColor: C.red });
  S.label('$НСД = 3$', [2.9, -6.2], { room: [3.6, 1], color: C.red });
  S.caption('на кожній картці $НСД = ' + d + '$\n' + (d === 3 ? 'НСД той самий — заборони немає' : 'а в $(15; 33)$ він дорівнює $3$ — не вийде'));
});
