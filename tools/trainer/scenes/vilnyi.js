// Дільники вільного члена
// Цілі корені многочлена з цілими коефіцієнтами — лише серед ±дільників вільного члена. Можна й рівнянням: 3x^2-5x=2.
// Запис: 2x^4-5x^3-2x^2-x-6
var C = S.colors, GREEN = '#0B8A4F', MOST = 24;
var sides = String(ARGS._ || '2x^4-5x^3-2x^2-x-6').split('='), text = sides[1] && +sides[1] !== 0 ? sides[0] + '-(' + sides[1] + ')' : sides[0];

/* Многочлен — коефіцієнти за степенями: p[k] стоїть біля x^k, старший не 0. */
function wrong() { throw new Error('«' + text.trim() + '» — не многочлен: можна +, −, · і натуральні степені'); }
function trim(p) { while (p.length && !p[p.length - 1]) p.pop(); return p; }
function add(p, q) { return trim((p.length > q.length ? p : q).map(function (c, k) { return (p[k] || 0) + (q[k] || 0); })); }
function mul(p, q) { return p.reduce(function (sum, a, i) { return add(sum, p.slice(0, i).map(function () { return 0; }).concat(q.map(function (b) { return a * b; }))); }, []); }
function minus(p) { return mul([-1], p); }
var DO = {
  '+': add, '-': function (p, q) { return add(p, minus(q)); }, '*': mul, neg: minus,
  '/': function (p, q) { return q.length === 1 ? mul(p, [1 / q[0]]) : wrong(); },
  '^': function (p, q) {
    var n = q[0] || 0;
    if (q.length > 1 || n < 0 || n > 40 || n % 1) wrong();
    for (var r = [1]; n > 0; n--) r = mul(r, p);
    return r;
  }
};
function poly(n) {
  if (n.op === 'num') return trim([n.v]);
  if (n.op === 'x' || n.op === 'v') return [0, 1];
  return DO[n.op] ? DO[n.op](poly(n.a), n.b && poly(n.b)) : wrong();
}
var letters = S.fn(text).vars, X = letters[0], A = poly(Plot.expr(text).tree);
if (letters.length > 1) throw new Error('потрібна одна літера, а тут ' + letters.join(', '));
if (A.length < 2) throw new Error('тут немає рівняння: потрібна літера, наприклад 3x^2-5x-2');
if (A.some(function (c) { return c % 1; })) throw new Error('коефіцієнти мають бути цілі — домножте на спільний знаменник');

/** Числа доданками: [2, −5] → «2 − 5»; tail(i) — що стоїть після i-го. */
function sum(list, tail) {
  return list.map(function (c, i) {
    var t = tail ? tail(i) : '', v = Math.abs(c) === 1 && t ? '' : S.num(Math.abs(c));
    return (c < 0 ? i ? '− ' : '−' : i ? '+ ' : '') + v + t;
  }).join(' ');
}
/** Степені ненульових коефіцієнтів, від старшого. */
function powers(p) { return p.map(function (c, k) { return k; }).filter(function (k) { return p[k]; }).reverse(); }
function power(k) { return k ? X + (k > 1 ? '^' + k : '') : ''; }
function show(p) { var K = powers(p); return sum(K.map(function (k) { return p[k]; }), function (i) { return power(K[i]); }); }
/** Множник x − a. */
function factor(a) { return a ? '(' + X + (a < 0 ? ' + ' : ' − ') + S.num(Math.abs(a)) + ')' : X; }
/** Множники list і частка q: число — попереду, решта — в дужках. */
function product(list, q) { return q.length > 1 ? list + '(' + show(q) + ')' : (q[0] === 1 ? '' : q[0] === -1 ? '−' : S.num(q[0])) + list; }

/** Ділення на x − a схемою Горнера: { q, r }. */
function divide(p, a) {
  var q = [], c = 0;
  for (var k = p.length - 1; k >= 0; k--) { c = c * a + p[k]; q[k] = c; }
  return { r: q[0], q: q.slice(1) };
}
function value(a) { return divide(A, a).r; }

/* Нуль — корінь, коли вільного члена немає; далі дивимось на дільники найменшого ненульового коефіцієнта. */
var low = powers(A).pop(), FREE = A[low], D = low ? [0] : [];
for (var d = 1; d <= Math.abs(FREE); d++) if (FREE % d === 0) D.push(d, -d);
if (D.length > MOST + 1) throw new Error('у числа ' + S.num(FREE) + ' забагато дільників — ' + (D.length - (low ? 1 : 0)) + ', показую до ' + MOST);

var roots = D.filter(function (a) { return !value(a); }), whole = '', left = A;
roots.forEach(function (a) {
  for (var n = 0; left.length > 1 && !divide(left, a).r; n++) left = divide(left, a).q;
  whole += factor(a) + (n > 1 ? '^' + n : '');
});
var name = 'A(' + X + ') = ';
function told(i) {
  var a = D[i];
  if (i === D.length) return !roots.length ? 'Жоден дільник не підходить — цілих коренів немає'
    : (roots.length > 1 ? 'Цілі корені: ' : 'Цілий корінь: ') + roots.map(function (r) { return '$' + S.num(r) + '$'; }).join(', ') + ' — інших немає\n$' + name + product(whole, left) + '$';
  if (!a) return 'Вільний член — $0$, тож $0$ — корінь\nВиносимо $' + power(low) + '$: $' + name + product(power(low), A.slice(low)) + '$';
  var parts = sum(powers(A).map(function (k) { return A[k] * Math.pow(a, k); }));
  return '$A(' + S.num(a) + ') = ' + parts + ' = ' + S.num(value(a)) + '$\n$' + S.num(a) + '$ — '
    + (value(a) ? 'дільник числа $' + S.num(FREE) + '$, але не корінь' : 'корінь: $' + name + product(factor(a), divide(A, a).q) + '$');
}

/* Креслення — у пікселях. Дільник над своїм значенням, а в низькій плитці (flat) — поруч із ним; під додатним — відʼємний.
   Рядів плиток (bands) і вигляд беремо такі, щоб написи були найбільші. */
var columns = D[0] ? [] : [[0]];
D.forEach(function (a) { if (a > 0) columns.push([a, -a]); });
function longest(list) { return Math.max.apply(null, list.map(function (v) { return S.num(v).length; })); }
var LONG = longest(D.map(value)), SHORT = longest(D);
function grid(bands, flat, W, H) {
  var cols = Math.ceil(columns.length / bands), rows = Math.ceil(columns.length / cols), head = flat ? 0 : 44, w = Math.min(150, (W - head) / cols), h = Math.min(96, (H - 14 * (rows - 1)) / 2 / rows);
  var font = flat ? Math.min((w - 6) / (LONG + SHORT + 1) / 0.6, h / 1.6) : Math.min((w - 6) / LONG / 0.6, h / 2.6);
  return { cols: cols, bands: rows, flat: flat, head: head, w: w, h: h, font: Math.min(font, 26) };
}

S.view2d({ fit: true, pad: [8, 8, 10] });
S.param('i', { min: 0, max: D.length, step: 1, value: 0, label: 'дільник', show: function (i) { return i < D.length ? '$' + S.num(D[i]) + '$' : 'разом'; } });
S.build(function (p) {
  var w = S.window(), W = (w.x1 - w.x0) * w.sx - 16, H = (w.up - w.down) * w.sy - 18;
  var g = [[1], [2], [3], [1, 1], [2, 1], [3, 1]].map(function (n) { return grid(n[0], n[1], W, H); }).reduce(function (a, b) { return b.font > a.font + 1 ? b : a; });
  S.fit([[0, 0], [W, -H]]);
  var x0 = (W - g.cols * g.w - g.head) / 2 + g.head, y0 = -(H - 2 * g.bands * g.h - 14 * (g.bands - 1)) / 2, cut = g.w * (SHORT + 0.5) / (LONG + SHORT + 1);
  function tile(a, x, y) {
    var v = value(a), on = D[p.i] === a, ink = v ? C.ink : GREEN;
    S.rect(x + 3, y - g.h + 3, g.w - 6, g.h - 6, { color: v ? on ? '#DEDBFC' : '#FFFFFF' : '#C9F0DA', edgeColor: on ? C.violet : v ? '#A9A6C8' : C.green, width: on ? 4 : 2 });
    if (g.flat) S.rect(x + 5, y - g.h + 5, cut - 5, g.h - 10, { color: v ? '#EDEBFD' : '#A9E4C3', edges: false });
    S.label('$' + S.num(a) + '$', g.flat ? [x + cut / 2 + 2, y - g.h / 2] : [x + g.w / 2, y - 0.27 * g.h], { room: g.flat ? [cut, g.h] : [g.w - 6, 0.5 * g.h], color: v ? C.violet : GREEN });
    S.label('$' + S.num(v) + '$', g.flat ? [x + (g.w + cut) / 2, y - g.h / 2] : [x + g.w / 2, y - 0.73 * g.h], { room: g.flat ? [g.w - cut - 4, g.h] : [g.w - 6, 0.5 * g.h], color: ink });
  }
  columns.forEach(function (pair, i) {
    var x = x0 + (i % g.cols) * g.w, y = y0 - Math.floor(i / g.cols) * (2 * g.h + 14);
    pair.forEach(function (a, j) {
      tile(a, x, y - j * g.h);
      if (i % g.cols || g.flat) return;
      S.label('$' + X + '$', [x - 4, y - (j + 0.27) * g.h], { at: 'w', size: 16, color: C.violet });
      S.label('$A(' + X + ')$', [x - 4, y - (j + 0.73) * g.h], { at: 'w', size: 15 });
    });
  });
  S.caption(told(p.i));
});
