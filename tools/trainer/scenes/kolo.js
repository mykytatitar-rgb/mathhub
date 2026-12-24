// Остання цифра ходить по колу
// Останню цифру добутку дають лише останні цифри множників — тож самі числа, хоч які великі, не потрібні.
var text = ARGS._ || '7^n', f = S.fn(text), letter = f.vars[0] || 'n', LOOP = { 10: 4, 4: 2, 2: 1, 1: 1 };
function mod(v, m) { return ((v % m) + m) % m; }
/** Остача від ділення виразу на m, коли літера дорівнює n. */
function rest(node, n, m) {
  if (node.op === 'num') return mod(node.v, m);
  if (!node.a) return mod(n, m);
  if (node.op === '^') return power(rest(node.a, n, m), node.b, n, m);
  if (!/^(neg|[+*-])$/.test(node.op)) throw new Error('останню цифру рахую для +, −, · і степенів, а тут «' + text + '»');
  var a = rest(node.a, n, m);
  if (node.op === 'neg') return mod(-a, m);
  var b = rest(node.b, n, m);
  return mod(node.op === '+' ? a + b : node.op === '-' ? a - b : a * b, m);
}
/** Величезний показник (7^(7^n)) замінюємо меншим: степені за остачею повторюються через LOOP[m]. */
function power(base, up, n, m) {
  var env = {}, r = 1;
  env[letter] = n;
  var k = Plot.code(up)(env);
  if (!(k >= 0) || k % 1) throw new Error('показник має бути натуральним, а тут ' + S.num(k));
  if (k > 1000) k = rest(up, n, LOOP[m]) + 2 * LOOP[m];
  while (k-- > 0) r = mod(r * base, m);
  return r;
}
var tree = Plot.expr(text).tree, D = [null];
for (var i = 1; i <= 100; i++) D.push(rest(tree, i, 10));
/** Чи з місця s цифри повторюються через t. */
function loops(s, t) { for (var n = s; n + t <= 100; n++) if (D[n] !== D[n + t]) return false; return true; }
var start = 1, T = 1;
while (start < 20 && !loops(start, T)) { if (++T > 40) { T = 1; start++; } }

// поля — під цифру в кружку й номери n поруч із нею
S.view2d({ x: [-1, 1], y: [-1, 1], fit: true, pad: T > 8 ? [22, 20] : [T > 2 ? 102 : 36, 50] });
S.param(letter, { min: start, max: start + 39, step: 1, value: start + T + Math.min(2, T - 1), label: '$' + letter + '$' });
function angle(i) { return Math.PI / 2 - 2 * Math.PI * i / T; }
/** Стрілка від цифри i до наступної; px — радіус кола, r — кружка. */
function arrow(i, px, r, look) {
  var to = angle(i + 1) + (r + 6) / px;
  S.arc([0, 0], 1, angle(i) - (r + 5) / px, to + 0.06, look);
  S.vector([Math.cos(to + 0.07), Math.sin(to + 0.07)], [Math.cos(to), Math.sin(to)], look);
}
/** Цифра i-го місця, а поруч — при яких n вона буває. */
function digit(i, px, r, on) {
  var c = [Math.cos(angle(i)), Math.sin(angle(i))];
  S.circle(c, r / px, { fill: on ? S.colors.violet : '#fff', color: S.colors.violet, width: 2 });
  S.label(String(D[start + i]), c, { at: 'c', size: r + 1, color: on ? '#fff' : S.colors.ink });
  if (T < 9) S.label('$' + [0, 1, 2].map(function (k) { return start + i + k * T; }).join(', ') + '…$', c, { from: [0, 0], gap: r + 5, color: on ? S.colors.violet : S.colors.ink });
}
/** «23 = 4·5 + 3, тож як при n = 3» — коли остачу видно з ділення. */
function why(n, same) {
  if (n === same || same > T || (n - same) % T) return '';
  return ': $' + n + ' = ' + T + '·' + (n - same) / T + ' + ' + same + '$, тож як при $' + letter + ' = ' + same + '$';
}

S.build(function (p) {
  var n = p[letter], now = (n - start) % T, px = S.window().sx, r = T > 8 ? 15 : px < 62 ? 16 : 21, env = {};
  env[letter] = n;
  // стрілка, якою прийшли сюди, — помітна
  for (var i = 0; i < T; i++) arrow(i, px, r, (i + 1) % T === now ? { color: S.colors.violet, width: 3.4 } : { color: '#8B93AD', width: 2 });
  for (i = 0; i < T; i++) digit(i, px, r, i === now);
  S.label('$' + S.put(text, env) + '$', [0, 14 / px], { at: 'c', size: 21 });
  S.label('…' + D[n], [0, -15 / px], { at: 'c', size: 21, color: S.colors.violet });
  S.caption(T === 1 ? 'Остання цифра завжди та сама — ' + D[n] : 'Остання цифра повторюється через кожні ' + T + why(n, start + now));
});
