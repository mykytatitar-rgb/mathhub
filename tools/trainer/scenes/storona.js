// Корінь — сторона квадрата
// Сторона квадрата площі S — це √S. k=4, m=3 — √(k²m) = k√m; S=7 — між якими цілими; S=63, T=65 — яка сторона довша.
var C = S.colors, INKS = { violet: '#4B3FDB', blue: '#1358F5', green: '#0B8A4F' };
var cut = ARGS.k != null || ARGS.m != null, pair = ARGS.T != null, S0 = ARGS.S == null ? 7 : ARGS.S;
function natural(v) { return v > 0 && v % 1 === 0; }
if (cut && !(natural(ARGS.k) && natural(ARGS.m))) throw new Error('потрібні натуральні k і m, наприклад k=4, m=3 — це √48');
if (cut && ARGS.k > 12) throw new Error('показую k до 12: далі клітинки надто дрібні');
if (!cut && !(S0 > 0 && (!pair || ARGS.T > 0))) throw new Error('площа має бути додатною');

/* ---------- Слова ---------- */

function plural(n, one, few, many) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many); }
/** Чисельно: «= 1,5» або «≈ 2,65». */
function near(r) { var v = Math.round(r * 100) / 100; return (Math.abs(v - r) < 1e-9 ? ' = ' : ' ≈ ') + S.num(v); }
/** √n = 3√7 ≈ 7,94: множник із-під кореня — найбільший, який є. */
function told(n) {
  for (var k = Math.floor(Math.sqrt(n)); k > 1; k--) if (n % (k * k) === 0) break;
  return '√' + S.num(n) + (k > 1 && n > k * k && n % 1 === 0 ? ' = ' + k + '√' + n / k / k : '') + near(Math.sqrt(n));
}

/* ---------- Креслення ---------- */

function square(a, fill, edge, dashed) {
  if (fill) S.rect(0, 0, a, a, { color: fill, edges: false });
  S.polyline([[0, 0], [a, 0], [a, a], [0, a], [0, 0]], { color: edge, width: 2.8, dashed: dashed });
}
function below(a, b, text, color, size) { S.span([b, 0], [a, 0], '$' + text + '$', { size: size || 19, color: color }); }
function beside(a, text, color) { S.span([0, 0], [0, a], '$' + text + '$', { size: text.length > 3 ? 17 : 19, color: color }); }
/** Поділки квадрата a × a на n рядів і n стовпчиків. */
function grid(a, n, color) {
  for (var i = 1, L = []; i < n; i++) L.push([a * i / n, 0], [a * i / n, a], [0, a * i / n], [a, a * i / n]);
  if (L.length) S.segments(L, { color: color, width: 1.6 });
}
/** Верхні праві кути двох майже однакових квадратів — зблизька, у віконці посередині. */
function closer(a, b, fills, edges) {
  var w = 0.44 * b, x = 0.2 * b, p = [0.4 * w, 0.72 * w];
  S.rect(x, x, w, w, { color: '#FFFFFF', edges: false });
  [1, 0].forEach(function (i) {
    S.rect(x, x, p[i], p[i], { color: fills[i], edges: false });
    S.polyline([[x, x + p[i]], [x + p[i], x + p[i]], [x + p[i], x]], { color: edges[i], width: 3.4 });
  });
  S.polyline([[x, x], [x + w, x], [x + w, x + w], [x, x + w], [x, x]], { color: '#8E8BAD', width: 2 });
  S.line([x + w, x + w], [a, a], { color: '#8E8BAD', width: 1.8, dashed: true });
  S.label('кут зблизька', [x + w / 2, x + w], { at: 'n', size: 16 });
}

/* k² квадратів площі m */
function pieces(p) {
  var k = p.k, m = ARGS.m, n = k * k * m, r = Math.sqrt(n), side = r / k, i, j, px;
  square(r, '#EDEBFD', INKS.violet);
  grid(r, k, INKS.violet);
  px = side * S.window().sx;
  if (px > 24) for (i = 0; i < k; i++) for (j = 0; j < k; j++) S.label('$' + m + '$', [(i + 0.5) * side, (j + 0.5) * side], { room: [side, side] });
  beside(r, '√' + n, INKS.violet);
  if (k > 1 && px > 24 + 12 * String(m).length) for (i = 0; i < k; i++) below(i * side, (i + 1) * side, '√' + m, INKS.blue, 17);
  else if (k > 1) below(0, r, k + '√' + m, INKS.blue);
  if (k === 1) return '$√' + n + near(r) + '$\nодин квадрат площі $' + m + '$';
  return '$√' + n + ' = √(' + k + '^2·' + m + ') = ' + k + '√' + m + near(r) + '$\n' + plural(k * k, 'квадрат', 'квадрати', 'квадратів') + ' по $' + m + '$, сторона кожного $√' + m + '$';
}

/* між n² і (n + 1)² */
function between(p) {
  var r = Math.sqrt(p.S), n = Math.floor(r + 1e-9), whole = Math.abs(r - n) < 1e-9, s = S.num(p.S), root = '√' + s;
  if (!whole) {
    square(n + 1, '', INKS.green, true);
    S.label('$' + (n + 1) + '^2 = ' + (n + 1) * (n + 1) + '$', [(n + 1) / 2, n + 1], { at: 'n', size: 20, color: INKS.green });
    square(r, '#E4ECFF', INKS.blue);
  }
  if (n) {
    square(n, '#EDEBFD', INKS.violet);
    if (n < 16) grid(n, n, '#CFCBF5');
    S.label('$' + n + '^2 = ' + n * n + '$', [n / 2, n / 2], { room: [n, n], color: INKS.violet });
  }
  below(0, r, root + (whole ? ' = ' + n : ''), whole ? INKS.violet : INKS.blue);
  if (whole) return '$' + n + '^2 = ' + s + '$, тож $' + root + ' = ' + n + '$\nкорінь — ціле число';
  return '$' + n + '^2 < ' + s + ' < ' + (n + 1) + '^2$, тож $' + n + ' < ' + root + ' < ' + (n + 1) + '$\n$' + told(p.S) + '$';
}

/* два квадрати один в одному */
function compared(p) {
  var a = Math.sqrt(p.S), b = Math.sqrt(p.T), sign = p.S < p.T ? ' < ' : p.S > p.T ? ' > ' : ' = ', s = '√' + S.num(p.S), t = '√' + S.num(p.T);
  var L = [[a, '#EDEBFD', INKS.violet], [b, '#D3E0FF', INKS.blue]].sort(function (u, v) { return u[0] - v[0]; }), low = L[0], high = L[1];
  square(high[0], high[1], high[2]);
  square(low[0], low[1], low[2]);
  if (sign !== ' = ' && low[0] > 0.93 * high[0]) closer(low[0], high[0], [low[1], high[1]], [low[2], high[2]]);
  below(0, a, s, INKS.violet);
  beside(b, t, INKS.blue);
  return '$' + S.num(p.S) + sign + S.num(p.T) + '$, тож $' + s + sign + t + '$\n' + (sign === ' = ' ? 'площі рівні — і сторони рівні' : '$' + told(p.S) + '$, $' + told(p.T) + '$');
}

/** Повзунок площі: крок 1, а для дробової — такий, щоб у неї влучити. */
function area(name, v) {
  for (var d = 1; d < 100 && Math.abs(v * d - Math.round(v * d)) > 1e-9; d++);
  S.param(name, { min: 1 / d, max: Math.max(20, Math.ceil(1.6 * Math.max(S0, ARGS.T || 0) * d)) / d, step: 1 / d, value: v, label: '$' + name + '$', show: S.num });
}
S.view2d({ fit: true, pad: [cut || pair ? 70 : 58, cut || pair ? 14 : 36, 42] });
if (cut) S.param('k', { min: 1, max: Math.max(8, ARGS.k), step: 1, value: ARGS.k, label: '$k$' });
else area('S', S0);
if (pair && !cut) area('T', ARGS.T);
var draw = cut ? pieces : pair ? compared : between;
S.build(function (p) { S.caption(draw(p)); });
