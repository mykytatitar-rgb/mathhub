// Пробуємо малі числа
// Значення виразу для n = 1, 2, 3… і що в них спільного: точний квадрат чи куб, дільник, остача.
var text = ARGS._ || 'n(n+1)(n+2)(n+3)+1', f = S.fn(text), letter = f.vars[0] || 'n', MOST = 20, V = [];
for (var n = 1; n <= MOST; n++) V.push(f(n));
function whole(v) { return Math.abs(v) < 9e15 && Math.abs(v - Math.round(v)) < 1e-9; }
function root(v, k) { return v < 0 && k === 2 ? NaN : Math.sign(v) * Math.round(Math.pow(Math.abs(v), 1 / k)); }
function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
function times(g, m) { return S.num(g) + '·' + S.num(m); }

/** Многочлен до третього степеня через усі числа W: «n^2 + 3n + 1»; такого немає — порожньо. */
function formula(W) {
  var d = [W[0], W[1] - W[0], W[2] - 2 * W[1] + W[0], W[3] - 3 * W[2] + 3 * W[1] - W[0]];        // різниці Ньютона від n = 1
  var a = d[3] / 6, b = d[2] / 2 - 6 * a, c = d[1] - 3 * b - 7 * a, form = S.put('a x^3 + b x^2 + c x + d', { a: a, b: b, c: c, d: d[0] - a - b - c }), g = S.fn(form);
  return W.every(function (w, i) { return Math.abs(g({ x: i + 1 }) - w) < 1e-6 * (1 + Math.abs(w)); }) ? form.replace(/x/g, letter) : '';
}

/* Що помітно: { tail(v) — ще один запис значення, say — висновок }. */
function asPower(k) {
  if (!V.every(function (v) { return Math.pow(root(v, k), k) === Math.round(v); })) return null;
  var form = formula(V.map(function (v) { return root(v, k); }));
  return { tail: function (v) { return S.put('r^' + k, { r: root(v, k) }, true); },
    say: 'Щоразу точний ' + (k === 2 ? 'квадрат' : 'куб') + (form.length > 1 ? ': $(' + form + ')^' + k + '$' : '') };
}
function divided() {
  var g = V.reduce(gcd, 0);
  return g > 1 ? { tail: function (v) { return times(g, v / g); }, say: 'Щоразу ділиться на $' + S.num(g) + '$' } : null;
}
/** Найбільше число, від ділення на яке остача щоразу та сама. */
function sameRest() {
  var g = V.reduce(function (s, v) { return gcd(s, v - V[0]); }, 0), r = ((V[0] % g) + g) % g;
  return g > 1 ? { tail: function (v) { return times(g, (v - r) / g) + ' + ' + r; }, say: 'Від ділення на $' + S.num(g) + '$ остача щоразу $' + r + '$' } : null;
}
var seen = V.every(whole) ? asPower(2) || asPower(3) || divided() || sameRest() : null;

S.view2d({});
S.param('rows', { min: 3, max: MOST, step: 1, value: 6, label: 'скільки рядків' });
S.build(function (p) {
  S.table(['$' + letter + '$', '$' + f.text + '$'], V.slice(0, p.rows).map(function (v, i) {
    var env = {};
    env[letter] = i + 1;
    var chain = [S.put(text, env, true), S.num(v)].concat(seen ? seen.tail(v) : []);
    return ['$' + (i + 1) + '$', '$' + chain.filter(function (t, k) { return chain.indexOf(t) === k; }).join(' = ') + '$'];
  }), { mark: p.rows - 1 });
  S.caption(seen ? seen.say : 'Значення $' + f.text + '$ для $' + letter + ' = 1, 2, 3…$');
});
