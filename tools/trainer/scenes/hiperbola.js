// Гіпербола: добуток сталий
// y = k/x: точка (x; y) і прямокутник від осей площі |k|. З px, py — чи лежить ця точка на графіку. Напр. @hiperbola k=6, x=2 або k=28, px=-4, py=-7
var C = S.colors, GREEN = '#0B8A4F', RED = '#C2343A';
var given = ARGS.px != null || ARGS.py != null, P = [ARGS.px, ARGS.py], k0 = ARGS.k == null ? 6 : ARGS.k, x0 = ARGS.x == null ? 2 : ARGS.x;
if (given && !(isFinite(P[0]) && isFinite(P[1]))) throw new Error('щоб перевірити точку, потрібні обидві координати: px і py');
if (!x0) throw new Error('потрібне x ≠ 0: на нуль не ділимо, точки з x = 0 на графіку немає');

/** Кругле число, не менше за v: 1, 2, 5, 10… */
function round(v) { var u = Math.pow(10, Math.floor(Math.log(v) / Math.LN10 + 1e-9)); return u * [1, 2, 5, 10].filter(function (m) { return m * u >= v * (1 - 1e-9); })[0]; }
/** Найбільший крок 1/d, який влучає в k. */
function stepFor(k) { for (var d = 1; d < 100; d++) if (Math.abs(k * d - Math.round(k * d)) < 1e-9) return 1 / d; return Math.abs(k); }
/** Числа повзунка x: від найменшого до найбільшого з обох боків від нуля, самого нуля немає. */
function along(least, most) {
  var u = round(most / 12), L = [Math.abs(x0)];
  for (var n = Math.ceil(least / u - 1e-9); n * u <= most + 1e-9; n++) if (Math.abs(n * u - L[0]) > 1e-9) L.push(Math.round(n * u * 1e9) / 1e9);
  L.sort(function (a, b) { return a - b; });
  return L.map(function (v) { return -v; }).reverse().concat(L);
}

var size = Math.abs(k0) || 6, step = stepFor(k0), K = step * Math.ceil(1.5 * size / step - 1e-9);
var least = Math.min(Math.abs(x0), 0.7 * Math.sqrt(size)), xs = along(least, Math.max(K / least, Math.abs(x0)));
var far = given ? Math.max(Math.abs(P[0]), Math.abs(P[1]), 1.4 * Math.sqrt(size)) : Math.max(xs[xs.length - 1], K / xs[xs.length / 2]), R = 1.15 * far;
S.view2d({ x: [-R, R], y: [-R, R], fit: true });
S.param('k', { min: -K, max: K, step: step, value: k0, label: '$k$', show: S.num });
if (!given) S.param('i', { min: 0, max: xs.length - 1, step: 1, value: xs.indexOf(x0), label: '$x$', show: function (i) { return S.num(xs[i]); } });

function pair(q) { return '$(' + S.num(q[0]) + '; ' + S.num(q[1]) + ')$'; }
function braced(v) { return v < 0 ? '(' + S.num(v) + ')' : S.num(v); }
/** Точка з підписом назовні від початку координат. */
function mark(q, color) { S.point(q, { color: color, r: 7 }); S.label(pair(q), q, { color: color, size: 18, from: [0, 0], gap: 10 }); }
/** Прямокутник від осей до точки q із площею всередині. */
function area(q, fill, edge) {
  var w = Math.abs(q[0]), h = Math.abs(q[1]), text = S.num(w * h), px = S.window().sx;
  var roomy = w * px > 12 * text.length + 12 && h * px > (/\//.test(text) ? 56 : 28);
  if (w && h) S.rect(Math.min(0, q[0]), Math.min(0, q[1]), w, h, { color: fill, edgeColor: edge, width: 2.4, label: roomy ? '$' + text + '$' : null });
}
function none() {
  S.line([-3 * R, 0], [3 * R, 0], { color: C.violet, width: 4 });
  S.point([0, 0], { color: C.violet, r: 7, open: true });
  return '$k = 0$: добуток нуль — гіперболи немає\nлишається вісь $x$ без точки $0$';
}
/** Чи належить графіку дана точка P. */
function check(k) {
  var v = P[0] * P[1], on = Math.abs(v - k) < 1e-9, ink = on ? GREEN : RED;
  area(P, on ? '#C9F0DA' : '#FDE8E8', ink);
  mark(P, ink);
  return '$' + braced(P[0]) + ' · ' + braced(P[1]) + ' = ' + S.num(v) + (on ? '' : ' ≠ ' + S.num(k)) + '$ — ' + (on ? 'на графіку' : 'не на графіку');
}
/** Рухома точка графіка і симетрична їй. */
function moving(k, x) {
  var y = k / x;
  area([-x, -y], '#F6F5FE', '#8E8BAD');
  area([x, y], '#EDEBFD', C.violet);
  mark([-x, -y], C.blue);
  mark([x, y], C.violet);
  return '$' + braced(x) + ' · ' + braced(y) + ' = ' + S.num(k) + '$, площа завжди $' + S.num(Math.abs(k)) + '$';
}

S.build(function (p) {
  S.coords();
  if (!p.k) { S.caption(none()); return; }
  S.graph(function (x) { return p.k / x; }, { color: C.violet, width: 3.4 });
  var told = given ? check(p.k) : moving(p.k, xs[p.i]);
  S.caption(told + '\n' + (p.k > 0 ? '$k > 0$ — вітки в I і III чвертях' : '$k < 0$ — вітки у II і IV чвертях'));
});
