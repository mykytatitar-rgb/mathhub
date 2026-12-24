// Куб суми — вісім частин
// (a + b)³ = a³ + 3a²b + 3ab² + b³: розрізаємо куб трьома площинами й складаємо однакові частини.
var KIND = [
  { name: 'a^3', all: 'a^3', color: '#4B3FDB', ink: '#4B3FDB' }, { name: 'a^2b', all: '3a^2b', color: '#1358F5', ink: '#1358F5' },
  { name: 'ab^2', all: '3ab^2', color: '#17B26A', ink: '#0E8A50' }, { name: 'b^3', all: 'b^3', color: '#F79009', ink: '#B45309' }
];
var FACES = [[0, 1, 5, 4], [1, 3, 7, 5], [2, 6, 7, 3], [0, 4, 6, 2], [4, 5, 7, 6], [0, 2, 3, 1]];
S.param('a', { min: 1, max: 5, step: 0.5, value: Number(ARGS.a) || 3, label: '$a$' });
S.param('b', { min: 1, max: 5, step: 0.5, value: Number(ARGS.b) || 2, label: '$b$' });
S.view3d({ camera: [6, -8, 5.5], fit: 'front', pad: [22, 14, 20] });
S.steps(['$(a + b)^3$', 'розрізали', 'розсунули', 'склали однакові']);

/** Як лежать у стосику частини кожного виду: найменшим виміром угору. */
function lying(a, b) {
  return b <= a ? [[a, a, a], [a, a, b], [a, b, b], [b, b, b]] : [[a, a, a], [a, b, a], [b, b, a], [b, b, b]];
}
/** Чотири стосики в ряд упоперек погляду — уздовж (0.8; 0.6): де середина кожного й де між ними «+». */
function inRow(lie, sum) {
  var wide = lie.map(function (d) { return 0.8 * d[0] + 0.6 * d[1]; }), air = 0.22 * sum, x = -(wide[0] + wide[1] + wide[2] + wide[3] + 3 * air) / 2;
  return wide.map(function (w) { x += w + air; return { mid: x - air - w / 2, plus: x - air / 2 }; });
}
/** Точка ряду: r — уздовж нього, front — ближче до нас, z — угору. */
function rowPoint(sum, r, front, z) { return [sum / 2 + 0.8 * r + front, sum / 2 + 0.6 * r - front, z]; }

/** Вершини бруска: c — середина, d — розміри, вимірами swap повернутий на кут turn. */
function corners(c, d, swap, turn) {
  return [0, 1, 2, 3, 4, 5, 6, 7].map(function (m) {
    var q = d.map(function (v, t) { return (m >> t & 1 ? v : -v) / 2; }), u = q[swap[0]], v = q[swap[1]];
    if (swap.length) { q[swap[0]] = u * Math.cos(turn) - v * Math.sin(turn); q[swap[1]] = u * Math.sin(turn) + v * Math.cos(turn); }
    return q.map(function (v, t) { return v + c[t]; });
  });
}
/** Вісім частин: gap — наскільки розсунуто, sorted — наскільки вже складено в стосики. */
function pieces(L, gap, sorted, lie, row) {
  var sum = L[0] + L[1], done = [0, 0, 0, 0];
  for (var m = 0; m < 8; m++) {
    var up = [m & 1, m >> 1 & 1, m >> 2], kind = up[0] + up[1] + up[2], d = up.map(function (u) { return L[u]; }), low = lie[kind][2];
    var to = rowPoint(sum, row[kind].mid, 0, low / 2 + done[kind]++ * (low + 0.05 * sum)), swap = [0, 1, 2].filter(function (t) { return d[t] !== lie[kind][t]; });
    var c = up.map(function (u, t) { return S.mix(u * (L[0] + gap) + L[u] / 2, to[t], sorted); });
    S.polyhedron(corners(c, d, swap, sorted * Math.PI / 2), FACES, { color: KIND[kind].color, opacity: 1, edgeColor: '#fff', width: 1.6, label: '$' + KIND[kind].name + '$', labelColor: '#fff', labelSize: 17 });
  }
}
/** a і b уздовж трьох ребер. */
function edges(L, gap) {
  var end = L[0] + L[1] + gap;
  L.forEach(function (len, i) {
    var at = i * (L[0] + gap) + len / 2;
    [[at, 0, 0], [end, at, 0], [0, 0, at]].forEach(function (q) { S.label('$' + 'ab'.charAt(i) + '$', q, { from: [end / 2, end / 2, end / 2], size: 19, gap: 6 }); });
  });
}
/** Під стосиками — те саме, що в рівності: a³ + 3a²b + 3ab² + b³. */
function total(row, a, sum) {
  KIND.forEach(function (k, i) {
    S.label('$' + k.all + '$', rowPoint(sum, row[i].mid, a / 2, 0), { at: 's', size: 18, color: k.ink, gap: 8 });
    if (i < 3) S.label('$+$', rowPoint(sum, row[i].plus, a / 2, 0), { at: 's', size: 18, gap: 8, soft: true });
  });
}

S.build(function (p) {
  var a = p.a, b = p.b, sum = a + b, gap = 0.3 * sum * S.part(p.s, 1), sorted = S.part(p.s, 2), lie = lying(a, b), row = inRow(lie, sum);
  if (p.s < 0.5) S.box([0, 0, 0], [sum, sum, sum], { color: KIND[0].color, edgeColor: '#fff', width: 1.6 });
  else pieces([a, b], gap, sorted, lie, row);
  if (sorted < 0.5) edges([a, b], gap); else total(row, a, sum);
  var parts = [a * a * a, 3 * a * a * b, 3 * a * b * b, b * b * b].map(function (v) { return S.num(v); }).join(' + '), V = S.num(sum * sum * sum);
  S.caption(p.step ? '$(a + b)^3 = a^3 + 3a^2b + 3ab^2 + b^3$\n$' + V + ' = ' + parts + '$' : 'Куб із ребром $a + b$: обʼєм $' + S.put('(a + b)^3', p) + ' = ' + V + '$');
});
