// Між сусідніми простими
// Два прості числа поспіль, а між ними — лише складені. Середина стоїть між ними, тож і вона складена.
var C = S.colors, P = [], COLS = 9;
for (var n = 3; P.length < 31; n += 2) if (P.every(function (q) { return n % q; })) P.push(n);
S.view2d({ x: [-5.1, 5.1], y: [-2.4, 0.7], fit: true });
S.param('i', { min: 1, max: 30, step: 1, value: P.indexOf(ARGS.p || 23) + 1, label: 'перше просте', show: function (v) { return S.num(P[v - 1]); } });
function least(n) { for (var d = 2; n % d; d++); return d; }
S.build(function (p) {
  var a = P[p.i - 1], b = P[p.i], mid = (a + b) / 2, all = b - a + 1, wide = Math.min(all, COLS), w = 10 / wide;
  for (var i = 0; i < all; i++) {
    var v = a + i, ink = v === a || v === b ? ['#C9F0DA', C.green, '#0B8A4F'] : v === mid ? ['#EDEBFD', C.violet, C.violet] : ['#FFFFFF', '#C9CBDD', '#8E8BAD'];
    S.rect(-5 + (i % wide) * w + 0.05, -1.3 * Math.floor(i / wide) - 0.5, w - 0.1, 1, { color: ink[0], edgeColor: ink[1], width: v === mid ? 4 : 2, label: '$' + v + '$', labelColor: ink[2] });
  }
  S.caption('$(' + a + ' + ' + b + ') : 2 = ' + mid + ' = ' + least(mid) + ' · ' + mid / least(mid) + '$\nміж сусідніми простими простих немає');
});
