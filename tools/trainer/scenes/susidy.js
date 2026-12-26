// Пари сусідів
// 2n чисел поспіль — це n пар сусідів. Вибираємо n + 1 число: у якійсь парі взято обидва.
var C = S.colors;
S.view2d({ x: [-5, 5], y: [-1.6, 1.6], fit: true });
S.param('n', { min: 3, max: 10, step: 1, value: ARGS.n || 6, label: 'пар', show: S.num });
S.param('v', { min: 1, max: 30, step: 1, value: 1, label: 'вибір', show: S.num });
S.param('s', { min: 1, max: 40, step: 1, value: 1, label: 'від', show: S.num });
S.build(function (p) {
  var w = 10 / p.n, all = [], pair = 0;
  for (var i = 0; i < 2 * p.n; i++) all.push([i, (i * 53 + p.v * (i * i * 7 + 11 * i + 3)) % 101]);
  var took = all.sort(function (a, b) { return a[1] - b[1] || a[0] - b[0]; }).slice(0, p.n + 1).map(function (t) { return t[0]; });
  function has(i) { return took.indexOf(i) >= 0; }
  for (var k = 0; k < p.n; k++) {
    var both = has(2 * k) && has(2 * k + 1);
    if (both && !pair) pair = p.s + 2 * k;
    for (var j = 0; j < 2; j++) {
      var on = has(2 * k + j);
      S.rect(-5 + k * w + 0.08, 0.05 - j * 1.35, w - 0.16, 1.25, { color: both ? '#DDF5E8' : on ? '#EDEBFD' : '#FFFFFF', edgeColor: both ? C.green : on ? C.violet : '#C9CBDD', label: '$' + (p.s + 2 * k + j) + '$', labelColor: both ? '#0B8A4F' : on ? C.violet : '#8E8BAD' });
    }
  }
  S.caption('пар $' + p.n + '$, а вибрано $' + (p.n + 1) + '$\n$' + pair + '$ і $' + (pair + 1) + '$ — сусідні, їхній НСД дорівнює $1$');
});
