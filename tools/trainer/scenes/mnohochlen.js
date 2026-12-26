// Многочлен і цілі точки
// Слова: різниця 8.26 8.43
// Крок праворуч p − q, угору P(p) − P(q): друге ділиться на перше.
var C = S.colors, KEY = ARGS._ || 'різниця';
function P(x) { return x * x * x - 4 * x + 1; }
function steps(a, b, x, y, ink) {
  S.line(a, [b[0], a[1]], { color: C.blue, width: 3 }); S.line([b[0], a[1]], b, { color: ink, width: 3 });
  S.label('$' + S.num(x) + '$', [(a[0] + b[0]) / 2, a[1]], { at: y < 0 ? 'n' : 's', size: 20, color: C.blue, gap: 8 });
  S.label('$' + S.num(y) + '$', [b[0], (a[1] + b[1]) / 2], { at: 'e', size: 20, color: ink, gap: 8 });
}
var MODE = {
  'різниця': function () {
    S.view2d({ x: [-3.6, 4.4], y: [-16, 18], stretch: true });
    S.param('q', { min: -2, max: 2, step: 1, value: -1, label: '$q$', show: S.num }); S.param('p', { min: -1, max: 3, step: 1, value: 2, label: '$p$', show: S.num });
    S.build(function (p) {
      var x = p.p - p.q, y = P(p.p) - P(p.q);
      S.coords(); S.graph(P);
      if (!x) { S.point([p.p, P(p.p)], { r: 7 }); S.caption('$p = q$ — ділити немає на що'); return; }
      steps([p.q, P(p.q)], [p.p, P(p.p)], x, y, C.green);
      S.point([p.q, P(p.q)], { color: C.violet, r: 7 }); S.point([p.p, P(p.p)], { color: C.violet, r: 7 });
      S.caption('$P(x) = x^3 − 4x + 1$\n$P(p) − P(q) = ' + S.num(y) + ' = ' + (x < 0 ? '(' + S.num(x) + ')' : x) + ' · ' + (y / x < 0 ? '(' + S.num(y / x) + ')' : y / x) + '$');
    });
  },
  '8.26': function () {
    S.view2d({ x: [-1.4, 11.6], y: [-6, 84], stretch: true });
    S.param('k', { min: 1, max: 8, step: 1, value: 4, label: 'ціле число $k$', show: S.num });
    S.build(function (p) {
      var y = 17 + 8 * p.k;
      S.coords();
      steps([1, 17], [9, y], 8, 8 * p.k, C.red);
      S.point([1, 17], { color: C.violet, r: 7, label: '$17$', at: 'n' }); S.point([9, 53], { color: C.green, r: 8, label: '$53$', at: 'w' }); S.point([9, y], { color: C.red, r: 6 });
      S.caption('$P(9) = 17 + 8k = 17 + 8 · ' + p.k + ' = ' + y + '$\nа треба $53$: ' + (y < 53 ? 'мало' : 'забагато') + ' — $36$ на $8$ не ділиться');
    });
  },
  '8.43': function () {
    var R = [-2, 1, 3];
    S.view2d({ x: [-6.6, 7.6], y: [-1.4, 4], fit: true });
    S.param('x', { min: -6, max: 7, step: 1, value: 2, label: '$x_0$', show: S.num });
    S.build(function (p) {
      S.axis(0);
      R.forEach(function (r, i) {
        var y = 0.9 + 0.9 * i, d = p.x - r;
        S.line([r, 0], [r, y], { color: C.violet, dashed: true }); S.line([p.x, 0], [p.x, y], { color: C.green, dashed: true });
        if (d) S.vector([r, y], [p.x, y], { color: Math.abs(d) === 1 ? C.green : C.red, width: 3 });
        S.label('$' + S.num(d) + '$', [(r + p.x) / 2, y], { at: 'n', size: 20, color: Math.abs(d) === 1 ? '#0B8A4F' : C.red });
        S.point([r, 0], { color: C.violet, r: 6, label: '$' + 'abc'[i] + '$', at: 'nw' });
      });
      S.point([p.x, 0], { color: C.green, r: 7 });
      var ok = R.filter(function (r) { return Math.abs(p.x - r) === 1; }).length;
      S.caption('на відстані $1$ від $x_0$: ' + ok + ' з трьох\n' + 'а треба всі три — сусідів у цілого числа лише двоє');
    });
  }
};
MODE[KEY]();
