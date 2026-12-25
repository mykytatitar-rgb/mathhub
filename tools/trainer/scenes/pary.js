// Пари: кожному — рівно один
// «10 11 … 99 | 101 111 … 991» — хто з ким; зайві лишаються без пари. «…» — і так далі.
var C = S.colors, L = (ARGS._ || '1 2 3 | a b c').split('|').map(function (s) { return s.split(/\s+/).filter(Boolean); });
var A = L[0], B = L[1], n = Math.min(A.length, B.length), rows = Math.max(A.length, B.length), X = 2.6;
// Дріб заввишки в півтора рядка, довгий запис — дрібнішим; стрілка бере те, що лишилось між стовпчиками.
var tall = /\//.test(ARGS._ || '') ? 1.6 : 1, long = Math.max.apply(null, A.concat(B).map(function (s) { return s.replace(/_/g, '').length; }));
var size = tall > 1 ? 14 : long > 8 ? 16 : 20, half = Math.min(1.1, X - 0.15 - long * size * 0.0095);
function row(i) { return -i * tall - (tall > 1 ? 0.8 : 0.4); }
S.view2d({ x: [-4.6, 4.6], y: [row(rows - 1) - 0.7 * tall, 1.2], fit: true });
S.param('k', { min: 0, max: n, step: 1, value: typeof ARGS.k === 'number' ? ARGS.k : n, label: 'склали пар', show: S.num });
function side(list, x, color, k) {
  list.forEach(function (e, i) { S.label('$' + e + '$', [x, row(i)], { at: 'c', size: size, color: k === n && i >= n ? C.red : color }); });
}
function told() {
  var more = A.length > n ? A : B, rest = more.slice(n);
  return rest.length ? 'без пари в $' + (more === A ? 'A' : 'B') + '$: $' + rest.join('$, $') + '$\n$n(A) ' + (more === A ? '>' : '<') + ' n(B)$' : 'усі в парах\n$n(A) = n(B)$';
}
S.build(function (p) {
  S.label('$A$', [-X, 0.7], { at: 'c', size: 22, color: C.violet }); S.label('$B$', [X, 0.7], { at: 'c', size: 22, color: C.blue });
  side(A, -X, C.violet, p.k); side(B, X, C.blue, p.k);
  for (var i = 0; i < p.k; i++) if (A[i] !== '…') {
    S.vector([0, row(i)], [half, row(i)], { color: C.green, width: 2.4 }); S.vector([0, row(i)], [-half, row(i)], { color: C.green, width: 2.4 });
  }
  S.caption(p.k < n ? 'склали пари: $' + p.k + '$\nбез пари: $' + (A.length - p.k) + '$ і $' + (B.length - p.k) + '$' : told());
});
