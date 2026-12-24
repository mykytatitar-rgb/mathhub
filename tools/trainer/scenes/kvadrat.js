// Квадрат суми — це площа
// (a + b)², а з parts = 3 — (a + b + c)²: той самий квадрат, розрізаний на частини.
var names = ['a', 'b', 'c'].slice(0, ARGS.parts === 3 ? 3 : 2), start = [3, 2, 1], pairs = [];
var FILL = { aa: '#CDC9FA', bb: '#BFEBD4', cc: '#FDDFB3', ab: '#C6D8FE', ac: '#A9C6FE', bc: '#E0EAFF' };
names.forEach(function (n, i) {
  S.param(n, { min: 1, max: 5, step: 0.5, value: Number(ARGS[n]) || start[i], label: '$' + n + '$' });
  names.slice(i + 1).forEach(function (_, j) { pairs.push([i, i + 1 + j]); });
});
var whole = '(' + names.join(' + ') + ')^2';
var parts = names.map(function (n) { return n + '^2'; }), twos = pairs.map(function (P) { return '2' + names[P[0]] + names[P[1]]; });
parts = names.length === 2 ? [parts[0], twos[0], parts[1]] : parts.concat(twos);
S.view2d({ fit: true, pad: [40, 40, 12] });
S.steps(['$' + whole + '$', 'розрізали', 'розсунули', 'склали однакові']);
S.build(function (p) {
  var L = names.map(function (n) { return p[n]; }), sum = L.reduce(function (a, b) { return a + b; }, 0), most = Math.max.apply(null, L);
  var G = 0.16 * sum, gap = G * S.part(p.s, 1), sorted = S.part(p.s, 2), cut = p.s > 0.5;
  function offset(i, g) { return L.slice(0, i).reduce(function (a, b) { return a + b + g; }, 0); }
  /** Місце частини (i, j), коли однакові складено: угорі квадрати, під ними — пари прямокутників, у кожній парі другий повернуто. */
  function home(i, j) {
    if (i === j) return [offset(i, G) + L[i] / 2, L[i] / 2 - most];
    var x = 0, a = Math.min(i, j), b = Math.max(i, j);
    pairs.some(function (P) { if (P[0] === a && P[1] === b) return true; x += 2 * L[P[1]] + G; });
    return [x + L[b] * (i > j ? 0.5 : 1.5), -most - G - L[a] / 2];
  }
  function piece(i, j) {
    var w = L[i], h = L[j], to = home(i, j), t = i < j ? sorted * Math.PI / 2 : 0, key = [names[i], names[j]].sort().join('');
    var c = [S.mix(offset(i, gap) + w / 2, to[0], sorted), S.mix(-offset(j, gap) - h / 2, to[1], sorted)];
    S.polygon([[-w, -h], [w, -h], [w, h], [-w, h]].map(function (q) { return [c[0] + (q[0] * Math.cos(t) - q[1] * Math.sin(t)) / 2, c[1] + (q[0] * Math.sin(t) + q[1] * Math.cos(t)) / 2]; }), { color: FILL[key], width: 2 });
    S.label('$' + (i === j ? names[i] + '^2' : key) + '$', c, { room: sorted > 0.5 && i < j ? [h, w] : [w, h] });
  }
  if (cut) names.forEach(function (_, i) { names.forEach(function (_, j) { piece(i, j); }); });
  else S.rect(0, -sum, sum, sum, { color: FILL.aa, width: 2, label: '$' + whole + '$' });
  if (sorted < 0.5) names.forEach(function (n, i) {
    S.span([offset(i, gap), 0], [offset(i, gap) + L[i], 0], '$' + n + '$', { size: 18 });
    S.span([0, -offset(i, gap) - L[i]], [0, -offset(i, gap)], '$' + n + '$', { size: 18 });
  });
  if (!p.step) S.caption('Квадрат зі стороною $' + names.join(' + ') + '$: площа $' + S.put(whole, p) + ' = ' + S.num(sum * sum) + '$');
  else S.caption('$' + whole + ' = ' + parts.join(' + ') + '$' + (names.length === 2 || p.step === 3 ? '\n$' + S.num(sum * sum) + ' = ' + parts.map(function (t) { return S.num(S.fn(t)(p)); }).join(' + ') + '$' : ''));
});
