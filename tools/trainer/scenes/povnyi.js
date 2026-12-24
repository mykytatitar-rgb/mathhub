// Виділяємо повний квадрат
// x² + px + q: дві однакові смужки hx біля квадрата x², бракує лише кутика h². Коли p < 0, смужки не прикладаємо, а забираємо.
function given(name, d) { return ARGS[name] != null && isFinite(ARGS[name]) ? Number(ARGS[name]) : d; }
var P = given('p', -10), Q = given('q', ARGS.p == null ? 27 : 0), minus = P < 0, h = Math.abs(P) / 2, need = h * h, rest = Q - need;
var part = Math.max(0, Math.min(need, Q)), high = h ? part / h : 0;       // скільки з q піде на кутик
var LOOK = { x: ['#CDC9FA', S.colors.ink, S.colors.ink], strip: ['#C6D8FE', S.colors.ink, S.colors.ink], stock: ['#BFEBD4', S.colors.ink, S.colors.ink], lack: ['#FDE3E4', S.colors.red, '#C2343A'] };
var H = S.num(h), N = S.num(need), strip = S.put('h x', { h: h }), whole = S.put('x^2 + p x + q', { p: P, q: Q });
var square = '(x ' + (minus ? '-' : '+') + ' ' + H + ')^2', full = S.put('q + r', { q: 0, r: rest }), more = Q > 0 ? ' і ще $' + S.num(Q) + '$' : '';
var told = (minus ? [
  'Маємо квадрат $x^2$' + more + ', треба забрати $' + S.num(-P) + 'x$ — двома смужками по $' + strip + '$',
  'Забрали смужку справа: $' + strip + '$',
  'Забрали й згори. Але кутик $' + H + '·' + H + '$ забрали двічі — за нами борг $' + N + '$'
] : [
  'Квадрат $x^2$, смужка $' + S.num(P) + 'x$' + more,
  'Смужку розрізали навпіл: $' + strip + '$ і $' + strip + '$',
  'Приклали з двох боків: до квадрата бракує кутика $' + H + '·' + H + ' = ' + N + '$'
]).concat('$' + whole + ' = ' + square + (rest ? (rest < 0 ? ' - ' : ' + ') + S.num(Math.abs(rest)) : '') + '$',
  'Квадрат не менший за $0$, тож найменше значення — $' + full + '$, коли $x = ' + S.num(-P / 2) + '$');
var steps = ['$' + whole + '$'].concat(minus ? ['забрали $' + strip + '$', 'ще $' + strip + '$'] : ['навпіл', 'приклали'], 'повний квадрат', 'найменше значення');
if (!h) { steps = []; told = ['Доданка з $x$ немає — квадрат уже повний. Найменше значення — $' + full + '$, коли $x = 0$']; }
S.param('x', { min: minus ? h : 1, max: Math.max(2 * h + 2, 6), step: 0.5, value: Math.ceil(minus ? Math.max(1.6 * h, h + 2) : Math.max(4, 1.2 * h)), label: '$x$' });
S.view2d({ fit: true, pad: [42, 26, 40] });
S.steps(steps);

/** Прямокутник із написом, який у ньому вміщається; turn — повернутий довкола середини. */
function tile(l, b, w, k, look, text, alpha, turn) {
  if (Math.min(w, k) < 1e-6 || !(alpha > 0)) return;
  var cx = l + w / 2, cy = b + k / 2, co = Math.cos(turn || 0), si = Math.sin(turn || 0);
  S.polygon([[-w, -k], [w, -k], [w, k], [-w, k]].map(function (q) { return [cx + (q[0] * co - q[1] * si) / 2, cy + (q[0] * si + q[1] * co) / 2]; }), { color: LOOK[look][0], edgeColor: LOOK[look][1], width: 2, alpha: alpha });
  if (text && alpha > 0.6) S.label('$' + text + '$', [cx, cy], { room: si > 0.7 ? [k, w] : [w, k], color: LOOK[look][2] });
}
/** Розміри вздовж низу (down) чи лівого боку: [від, до, напис]. */
function sizes(list, down) {
  list.forEach(function (m) { if (m[1] - m[0] > 1e-6) S.span(down ? [m[1], 0] : [0, m[0]], down ? [m[0], 0] : [0, m[1]], '$' + m[2] + '$', { size: 17 }); });
}

/* p < 0: від квадрата x² забираємо смужку справа (a: 0 → 1), тоді згори (b: 0 → 1). */
function gone(line, l, b, w, k) {
  S.polyline(line, { color: '#8B93AD', width: 1.6, dashed: true });
  S.label('$-' + strip + '$', [l + w / 2, b + k / 2], { room: [w, k] });
}
/** Сторона квадрата: ціла x чи вже без забраної смужки (збоку — лише сама смужка: там тісно). */
function left(x, t, down) { sizes(t < 0.5 ? [[0, x, 'x']] : [[0, x - h, 'x - ' + H], [x - h, x, H]].slice(down ? 0 : 1), down); }
function taken(x, a, b) {
  var d = x - h, high = b ? d : x;
  tile(0, 0, a ? d : x, high, 'x', a ? '' : 'x^2', 1);
  tile(d, 0, a && h, x, 'x', '', 1 - a);
  tile(0, d, d, b && h, 'x', '', 1 - b);
  if (a > 0.5) gone([[d, 0], [x, 0], [x, x], [d, x]], d, 0, h, high);
  if (b > 0.5) {
    gone([[0, d], [0, x], [d, x]], 0, d, d, h);
    S.label('$' + square + '$', [d / 2, d / 2], { room: [d, d] });
  }
  left(x, a, true);
  left(x, b);
}
/* p > 0: смужку px розрізаємо навпіл (a), половини приставляємо справа й згори (b). */
function added(x, a, b, left, gap) {
  tile(0, 0, x, x, 'x', 'x^2', 1);
  if (a) {
    tile(S.mix(left, x, b), 0, h, x, 'strip', strip, 1);
    tile(S.mix(left + h + gap, x / 2 - h / 2, b), S.mix(0, x / 2 + h / 2, b) + 0.3 * x * Math.sin(Math.PI * b), h, x, 'strip', strip, 1, b * Math.PI / 2);
  } else tile(left, 0, 2 * h, x, 'strip', S.num(P) + 'x', 1);
  sizes([[0, x, 'x']].concat(b > 0.5 ? [[x, x + h, H]] : a ? [[left, left + h, H], [left + h + gap, left + 2 * h + gap, H]] : [[left, left + 2 * h, S.num(P)]]), true);
  sizes([[0, x, 'x']].concat(b > 0.5 ? [[x, x + h, H]] : []));
}
/** Нестача в кутку at (для p < 0 — борг: повернули — і його немає). */
function lack(at, b, c, paid) {
  tile(at, at, h, c ? high : b && h, 'lack', c ? '' : (minus ? '-' : '') + N, b * (1 - paid));
  if (c) tile(at, at + high, h, h - high, 'lack', S.num(part - need), 1);
}
/** Запас q: частина part іде в куток at, решта лишається. */
function stock(l, at, b, c, paid) {
  var go = Math.min(1, c / 0.7), side = Math.sqrt(Math.max(0, rest)), split = b || !h;
  tile(S.mix(l, at, go), S.mix(0, at, go), h, high, 'stock', S.num(split || rest < 0 ? part : Q), 1 - paid);
  tile(l, S.mix(high, 0, c), side, side, 'stock', split ? S.num(rest) : '', 1);
  tile(l, 0, Math.sqrt(Math.max(0, -Q)), Math.sqrt(Math.max(0, -Q)), 'lack', S.num(Q), 1);
}

S.build(function (p) {
  var x = p.x, a = S.part(p.s, 0), b = S.part(p.s, 1), c = S.part(p.s, 2), g = 0.1 * x + 0.6, gap = 0.25 * g * a, at = minus ? x - h : x, paid = minus ? Math.max(0, (c - 0.7) / 0.3) : 0;
  if (minus) taken(x, a, b); else added(x, a, b, x + g, gap);
  lack(at, b, c, paid);
  stock(minus ? x + g : S.mix(x + 2 * g + 2 * h + gap, x + h + g, b), at, b, c, paid);
  S.caption(told[p.step]);
});
