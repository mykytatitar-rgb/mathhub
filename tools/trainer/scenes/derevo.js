// Дерево множників
// Ділити можна як завгодно: прості числа на кінцях гілок щоразу ті самі. Напр. n=2940.
var C = S.colors, LIST = [12, 36, 60, 96, 210, 360, 1001, 2940], N = ARGS.n || 2940;
if (LIST.indexOf(N) < 0) LIST.unshift(N);
S.view2d({ x: [-5.2, 5.2], y: [-6.3, 0.6], fit: true });
S.param('i', { min: 1, max: LIST.length, step: 1, value: LIST.indexOf(N) + 1, label: 'число', show: function (v) { return S.num(LIST[v - 1]); } });
S.param('w', { min: 1, max: 3, step: 1, value: ARGS.w || 3, label: 'спосіб', show: S.num });
/** Менші дільники з кожної пари, крім 1. */
function small(n) { var L = []; for (var d = 2; d * d <= n; d++) if (n % d === 0) L.push(d); return L; }
/* На що ділимо: 1 — найменше просте, 2 — найбільше просте, 3 — якомога ближче до половини. */
var WAY = {
  1: function (n, L) { return L[0]; },
  2: function (n, L) { while (L.length) { n /= L[0]; L = small(n); } return n; },
  3: function (n, L) { return L[L.length - 1]; }
};
function grow(n, w) { var L = small(n), d = L.length && WAY[w](n, L); return d ? { n: n, kids: [grow(d, w), grow(n / d, w)] } : { n: n, kids: [] }; }
function leaves(t) { return t.kids.length ? leaves(t.kids[0]).concat(leaves(t.kids[1])) : [t.n]; }
function deep(t) { return t.kids.length ? 1 + Math.max(deep(t.kids[0]), deep(t.kids[1])) : 0; }
/** Прості з показниками: 2^2 · 3 · 5 · 7^2. */
function canon(L) {
  return L.filter(function (q, i) { return L.indexOf(q) === i; }).sort(function (a, b) { return a - b; }).map(function (q) {
    var k = L.filter(function (r) { return r === q; }).length;
    return q + (k > 1 ? '^' + k : '');
  }).join(' · ');
}
S.build(function (p) {
  var tree = grow(LIST[p.i - 1], p.w), L = leaves(tree), w = Math.min(10 / L.length, 2.4), h = Math.min(1.7, 5.6 / Math.max(1, deep(tree))), at = 0;
  /** Малює гілку й каже, де її вершина: лист — на своєму місці, вузол — посередині між двома. */
  function draw(t, y) {
    var end = !t.kids.length, X = t.kids.map(function (k) { return draw(k, y - h); }), x = end ? (at++ - (L.length - 1) / 2) * w : (X[0] + X[1]) / 2, half = end ? Math.min(w, 1.3) / 2 - 0.06 : 0.85;
    X.forEach(function (c) { S.line([x, y - 0.42], [c, y - h + 0.42], { color: '#8E8BAD', width: 2.4 }); });
    S.rect(x - half, y - 0.42, 2 * half, 0.84, { color: end ? '#C9F0DA' : '#EDEBFD', edgeColor: end ? C.green : C.violet, label: '$' + t.n + '$', labelColor: end ? '#0B8A4F' : C.violet });
    return x;
  }
  draw(tree, 0);
  S.caption('$' + tree.n + ' = ' + canon(L) + '$\nділимо інакше — прості ті самі');
});
