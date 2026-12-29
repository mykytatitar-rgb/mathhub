// Складний радикал
// √(s + 2√d): шукаємо p + q = s, pq = d. «мінус» — √(s − 2√d). Напр. @podviinyi s=12, d=27 чи @podviinyi мінус, s=3, d=2
// Слова: мінус
var A = Object.assign({ s: 12, d: 27 }, ARGS), s = A.s, d = A.d, minus = A._ === 'мінус', C = S.colors, GREEN = '#0B8A4F', EPS = 1e-9;
if (!(s >= 2 && d >= 1 && s % 1 === 0 && d % 1 === 0)) throw new Error('s і d — натуральні числа, s не менше за 2: √(s + 2√d)');
var most = Math.floor(s / 2), found = 0;
for (var k = 1; k <= most; k++) if (k * (s - k) === d) found = k;

/** Корінь із n, як його пишуть спершу: √9 → 3, √12 → √12. */
function root(n) { var r = Math.sqrt(n); return r % 1 === 0 ? S.num(r) : '√' + n; }
var sign = minus ? ' - ' : ' + ', inner = s + sign + '2√' + d;
/** √(s ± 2√d) = √p ± √q = …; кожен запис — раз. */
function answer(p, q) {
  var a = Math.sqrt(p), b = Math.sqrt(q), v = minus ? a - b : a + b, short = a % 1 === 0 && b % 1 === 0 ? S.num(v) : S.num(a) + sign + S.num(b);
  var list = v < EPS ? ['0'] : [root(p) + sign + root(q), short].slice(minus && short.length > 3 ? 1 : 0);
  return '$√(' + inner + ') = ' + list.filter(function (t, i) { return list.indexOf(t) === i; }).join(' = ') + (minus && v > EPS ? ' > 0' : '') + '$';
}
function verdict(p, q) {
  if (p * q === d) return answer(p, q);
  if (minus && 4 * d > s * s) return 'під коренем $' + inner + ' < 0$';
  return found ? (p * q < d ? 'замало' : 'забагато') + ': треба $' + d + '$' : 'добутку $' + d + '$ немає — так не спростити';
}

/* Ліворуч — пари, праворуч — квадрат. Масштаб квадрата для всіх пар той самий. */
var ROWS = Math.min(5, most), TOP = 5.6, AT = 5.2, unit = 5 / (minus ? Math.sqrt(s - 1) : Math.sqrt(2 * s));
S.view2d({ x: [0, 10.3], y: [-1.2, TOP + 0.45], fit: true, pad: [14, 10, 6] });
S.param('q', { min: 1, max: Math.max(2, most), step: 1, value: found || Math.min(most, 3), label: '$q$', show: function (q) { return S.num(Math.min(q, most)); } });

function column(now) {
  var from = Math.max(1, Math.min(now - 2, most - ROWS + 1));
  S.label('$p + q$', [1.35, TOP], { room: [2.4, 1] }); S.label('$pq$', [3.55, TOP], { room: [1.5, 1] });
  for (var i = 0; i < ROWS; i++) {
    var q = from + i, y = TOP - 1.05 * (i + 1), hit = q === found, ink = hit ? GREEN : C.ink;
    if (hit || q === now) S.rect(0.05, y - 0.48, 4.4, 0.96, { color: hit ? '#C9F0DA' : '#EDEBFD', edgeColor: q === now ? C.violet : C.green, width: q === now ? 3 : 2 });
    S.label('$' + (s - q) + ' + ' + q + '$', [1.35, y], { room: [2.4, 0.9], color: ink });
    S.label('$' + (s - q) * q + '$', [3.55, y], { room: [1.6, 0.9], color: ink });
  }
}
/** Плитка від (x, y) у коренях; порожня — ніяка. */
function tile(x, y, w, h, fill, text, ink) {
  if (w > EPS && h > EPS) S.rect(AT + x * unit, y * unit, w * unit, h * unit, { color: fill, edgeColor: C.ink, width: 2, label: text === '' ? null : '$' + text + '$', labelColor: ink });
}
/** Частини сторони — під квадратом. */
function sides(list) {
  list.reduce(function (from, part) {
    var a = AT + from * unit, b = a + part[0] * unit;
    if (part[0] > EPS) {
      S.segments([[a, -0.2], [b, -0.2], [a, -0.32], [a, -0.08], [b, -0.32], [b, -0.08]], { width: 1.8 });
      S.label('$' + part[1] + '$', [(a + b) / 2, -0.78], { room: [Math.max(/ /.test(part[1]) ? 2.9 : 1.2, part[0] * unit), 0.95] });
    }
    return from + part[0];
  }, 0);
}
/** Площа всього квадрата (для різниці — кольорового): s ± 2√(pq). */
function area(p, q, ink) {
  var r = root(p * q);
  S.label((S.window().sx > 28 ? 'площа ' : '') + '$' + s + sign + '2' + (r.charAt(0) === '√' ? '' : '·') + r + '$', [7.75, TOP], { room: [5.1, 1], color: ink });
}
function sum(p, q, hit) {
  var a = Math.sqrt(p), b = Math.sqrt(q), strip = hit ? '#C9F0DA' : '#FFF4D6', ink = hit ? GREEN : '#8A5A10';
  tile(0, 0, a, a, '#EDEBFD', p); tile(a, a, b, b, '#E4ECFF', q);
  tile(a, 0, b, a, strip, root(p * q), ink); tile(0, a, a, b, strip, root(p * q), ink);
  sides([[a, root(p)], [b, root(q)]]); area(p, q, C.ink);
}
/** Від квадрата p забрали дві смужки √(pq); їхній спільний кутик q — двічі, тож його повертаємо. */
function difference(p, q, hit) {
  var a = Math.sqrt(p), b = Math.sqrt(q), c = a - b;
  tile(0, 0, c, c, hit ? '#C9F0DA' : '#EDEBFD', '');
  tile(c, 0, b, c, '#FDE8E8', ''); tile(0, c, c, b, '#FDE8E8', ''); tile(c, c, b, b, '#FFF4D6', q, '#8A5A10');
  sides([[c, root(p) + ' - ' + root(q)], [b, root(q)]]); area(p, q, hit ? GREEN : C.violet);
}
S.build(function (o) {
  var q = Math.min(o.q, most), p = s - q;
  column(q);
  (minus ? difference : sum)(p, q, q === found);
  S.caption('$' + p + ' + ' + q + ' = ' + s + '$, $' + p + '·' + q + ' = ' + p * q + '$\n' + verdict(p, q));
});
