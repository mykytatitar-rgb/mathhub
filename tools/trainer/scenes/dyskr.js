// Дискримінант на параболі
// y = ax² + bx + c: від осі x = −b/(2a) до коренів — однакові відрізки √D/(2|a|). Напр. @dyskr a=1, b=-6, c=5
var A = Object.assign({ a: 1, b: -6, c: 5 }, ARGS), C = S.colors, DARK = { green: '#0B8A4F', amber: '#8A5A10' };

/** Крок повзунка: 1, а для дробового коефіцієнта — така частка, щоб стати точно на нього. */
function stepFor(v) { return 1 / ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].filter(function (d) { return Math.abs(v * d - Math.round(v * d)) < 1e-9; })[0] || 10); }
[['a', 4], ['b', 8], ['c', 12]].forEach(function (k) {
  var v = A[k[0]], most = Math.max(k[1], Math.ceil(Math.abs(v)));
  S.param(k[0], { min: -most, max: most, step: stepFor(v), value: v, label: '$' + k[0] + '$', show: S.num });
});
S.view2d({ fit: true, stretch: true, pad: [22, 20, 22] });

/** Межі вікна — на круглих числах: поки повзунок рухається потроху, рухається парабола, а не вікно. → [низ, верх]. */
function framed(x0, x1, y0, y1) {
  var gx = Math.pow(2, Math.ceil(Math.log2(x1 - x0))) / 16, gy = Math.pow(2, Math.ceil(Math.log2(y1 - y0))) / 16, Y = [Math.floor(y0 / gy) * gy, Math.ceil(y1 / gy) * gy];
  S.fit([[Math.floor(x0 / gx) * gx, Y[0]], [Math.ceil(x1 / gx) * gx, Y[1]]]);
  return Y;
}
function written(p) { return S.put('a x^2 + b x + c', { a: p.a, b: p.b, c: p.c }); }

/** a = 0: пряма замість параболи. */
function line(p) {
  var b = p.b, c = p.c, root = -c / b, far = Math.max(3, Math.abs(root) * 1.4 || 0), high = Math.max(3, Math.abs(c) * 1.4);
  framed(-far, far, -high, high);
  S.coords();
  S.graph(function (x) { return b * x + c; }, { label: '$y = ' + written(p) + '$' });
  if (b) S.point([root, 0], { color: C.green, r: 7, label: '$' + S.num(root) + '$' });
  S.caption('$a = 0$ — це вже не квадратне рівняння\n$' + written(p) + ' = 0$: ' + (b ? 'один корінь $' + S.eq('x', root) + '$' : c ? 'коренів немає' : 'підходить будь-яке число'));
}

/** Вікно параболи: вершина (m; v), корені на відстані d від осі, вісь x із числами під нею, а коли близько — то й вісь y. */
function look(a, m, v, d) {
  var w = Math.max(1.4 * d, 2.4 / Math.sqrt(Math.abs(a))), edge = a * w * w + v, near = Math.abs(m) < 2 * w, low = Math.min(0, v, edge), high = Math.max(0, v, edge), air = 0.14 * (high - low);
  return framed(near ? Math.min(0, m - w) : m - w, near ? Math.max(0, m + w) : m + w, low - (a > 0 ? air : 0), high + (a < 0 ? air : 0));
}
/** Від осі до коренів — два однакові відрізки: на лівому число, на правому формула — там, де між вітками вільно. */
function halves(m, d, up, tall) {
  var wide = tall && d * S.window().sx > 55;
  [-1, 1].forEach(function (k) {
    S.line([m, 0], [m + k * d, 0], { color: C.blue, width: 5 });
    S.label('$' + (wide && k > 0 ? '√D/(2|a|)' : S.num(d)) + '$', [m + k * d / 2, 0], { color: C.blue, size: 18, gap: 7, at: up ? 'n' : 's', soft: k > 0 && !tall });
  });
}
/** Два корені; ірраціональні — одним записом: x = (−1 ± √5)/2. */
function both(m, d) {
  var s = S.num(m + d);
  if (s.indexOf('√') < 0) return S.eq('x_1', m - d) + '$, $' + S.eq('x_2', m + d);
  return 'x = ' + (s.indexOf(' + ') < 0 ? '±' + s : s.replace(' + ', ' ± '));
}
function verdict(m, v, d, D) {
  if (D < 0) return 'коренів немає: завжди $y ' + (v > 0 ? '≥ ' : '≤ ') + S.num(v) + (v > 0 ? ' > 0$' : ' < 0$');
  return D ? 'два корені: $' + both(m, d) + '$' : 'один корінь: $' + S.eq('x', m) + '$';
}

function parabola(p) {
  var a = p.a, b = p.b, c = p.c, D = b * b - 4 * a * c, m = -b / 2 / a, v = -D / 4 / a, up = a > 0, d = D > 0 ? Math.sqrt(D) / 2 / Math.abs(a) : 0;
  var Y = look(a, m, v, d);
  var w = S.window(), tall = (w.up - w.down) * w.sy > 190;
  S.coords();
  S.line([m, Y[0]], [m, Y[1]], { color: C.amber, dashed: true });
  S.graph(function (x) { return a * x * x + b * x + c; }, { width: 3.4, label: '$y = ' + written(p) + '$' });
  if (d) halves(m, d, up, tall);
  S.label('$x = ' + (tall ? '-b/(2a) = ' : '') + S.num(m) + '$', [m, Y[up === tall ? 1 : 0]], { at: up === tall ? 'se' : 'ne', color: DARK.amber, size: 16 });
  S.point([m, v], { color: D ? C.amber : C.green, r: D ? 5 : 7 });
  (d ? [m - d, m + d] : D ? [] : [m]).forEach(function (x, i) {
    if (d) S.point([x, 0], { color: C.green, r: 7 });
    S.label('$' + (d ? 'x_' + (i + 1) : 'x_1 = x_2') + '$', [x, 0], { color: DARK.green, size: 20, gap: 11, at: (up ? 's' : 'n') + (d ? 'we'.charAt(i) : '') });
  });
  S.caption('$D = b^2 - 4ac = ' + S.num(b * b) + (a * c < 0 ? ' + ' : ' - ') + S.num(Math.abs(4 * a * c)) + ' = ' + S.num(D) + '$\n' + verdict(m, v, d, D));
}
S.build(function (p) { if (p.a) parabola(p); else line(p); });
