// Три суми
// У вершинах — числа m, n, k, на сторонах — суми. Разом суми дають 2(m + n + k) — парне, тож усі три непарними не бувають.
var C = S.colors, V = [[-3.6, -2], [3.6, -2], [0, 2.4]], NAMES = ['m', 'n', 'k'];
S.view2d({ x: [-5.2, 5.2], y: [-3, 3.4], fit: true });
NAMES.forEach(function (t, i) { S.param(t, { min: 1, max: 9, step: 1, value: [1, 1, 2][i], label: '$' + t + '$', show: S.num }); });
function prime(n) { for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1; }
S.build(function (p) {
  var L = NAMES.map(function (t) { return p[t]; }), SUM = [0, 1, 2].map(function (i) { return L[i] + L[(i + 1) % 3]; }), all = SUM.every(prime);
  SUM.forEach(function (s, i) {
    var a = V[i], b = V[(i + 1) % 3], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, yes = prime(s);
    S.line(a, b, { color: yes ? C.green : '#C9CBDD', width: 4 });
    S.rect(x - 0.75, y - 0.5, 1.5, 1, { color: yes ? '#C9F0DA' : '#FFFFFF', edgeColor: yes ? C.green : '#8E8BAD', label: '$' + s + '$', labelColor: yes ? '#0B8A4F' : '#55527A' });
  });
  V.forEach(function (v, i) { S.circle(v, 0.75, { fill: '#EDEBFD', color: C.violet, width: 3 }); S.label('$' + L[i] + '$', v, { room: [1.3, 1.2], color: C.violet }); });
  S.caption('усі разом: $2(' + L.join(' + ') + ') = ' + 2 * (L[0] + L[1] + L[2]) + '$ — парне\n' + (all ? 'три прості: одне з них $2$' : 'простих сум — $' + SUM.filter(prime).length + '$'));
});
