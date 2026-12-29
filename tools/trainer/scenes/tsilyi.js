// Коли дріб — ціле число
// Чисельник ділимо на лінійний знаменник: знаменник має бути дільником остачі. Напр. @tsilyi (4n+7)/(2n-3)
// Запис: (3n^2+5n-13)/(n+2)
var C = S.colors, E = Plot.expr(ARGS._ || '(3n^2+5n-13)/(n+2)'), X = E.vars[0], INK = '#0B8A4F';
if (E.tree.op !== '/') throw new Error('потрібен один дріб, наприклад (4n+7)/(2n-3)');
if (E.vars.length !== 1) throw new Error('у дробі має бути одна літера, а тут ' + (E.vars.join(', ') || 'жодної'));

/* ---------- Многочлени: [вільний член, при n, при n², …] ---------- */

function add(A, B, k) { return (A.length > B.length ? A : B).map(function (_, i) { return (A[i] || 0) + k * (B[i] || 0); }); }
function times(A, B) {
  var out = [];
  A.forEach(function (a, i) { B.forEach(function (b, j) { out[i + j] = (out[i + j] || 0) + a * b; }); });
  return out;
}
var ACT = {
  num: function (n) { return [n.v]; }, x: function () { return [0, 1]; }, v: function () { return [0, 1]; },
  neg: function (n) { return times([-1], poly(n.a)); }, '+': function (n) { return add(poly(n.a), poly(n.b), 1); },
  '-': function (n) { return add(poly(n.a), poly(n.b), -1); }, '*': function (n) { return times(poly(n.a), poly(n.b)); },
  '^': function (n) { for (var out = [1], k = n.b.op === 'num' ? n.b.v : 9; k > 0; k--) out = times(out, poly(n.a)); return out; }
};
function poly(n) {
  if (!ACT[n.op]) throw new Error('у чисельнику й знаменнику — лише многочлени');
  return ACT[n.op](n);
}
function trim(A) { A = A.slice(); while (A.length > 1 && !A[A.length - 1]) A.pop(); return A; }
function at(A, x) { return A.reduceRight(function (s, c) { return s * x + c; }, 0); }
function shown(A) { return S.put('a x^4 + b x^3 + c x^2 + d x + q', { a: A[4] || 0, b: A[3] || 0, c: A[2] || 0, d: A[1] || 0, q: A[0] }).replace(/x/g, X); }
function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }

var P = trim(poly(E.tree.a)), D = trim(poly(E.tree.b)), den = Plot.show(E.tree.b);
if (D.length !== 2) throw new Error('знаменник має бути першого степеня: ' + X + ', ' + X + ' + 2, 2' + X + ' − 3');
if (P.length > 5) throw new Error('показую чисельники до четвертого степеня');
if (P.concat(D).some(function (c) { return c % 1; })) throw new Error('коефіцієнти мають бути цілі');

/** K·P = D·Q + R з цілими коефіцієнтами: K — найменше, що для цього треба. */
function divide() {
  var K = Math.pow(Math.abs(D[1]), P.length - 1), A = times([K], P), Q = [0];
  for (var i = P.length - 1; i > 0; i--) { Q[i - 1] = A[i] / D[1]; A[i - 1] -= Q[i - 1] * D[0]; }
  var g = Q.concat(A[0]).reduce(gcd, K);
  return { K: K / g, Q: Q.map(function (q) { return q / g; }), R: A[0] / g };
}
var W = divide(), R = Math.abs(W.R), whole = shown(W.Q);
if (!R && W.K > 1) throw new Error('дріб скорочується — спершу скоротіть: знаменник ділить чисельник');

/* Кандидати рядками за дільником d остачі: [−d, d]. */
var rows = [];
function candidate(d) {
  var n = (d - D[0]) / D[1], f = at(P, n) / d, int = n % 1 === 0;
  return { d: d, n: n + 0, f: f + 0, int: int, good: int && f % 1 === 0 };
}
for (var d = 1; d <= R; d++) if (R % d === 0) rows.push([candidate(-d), candidate(d)]);
if (rows.length > 12) throw new Error('в остачі ' + R + ' забагато дільників — візьміть менші числа');
var all = [].concat.apply([], rows), good = all.filter(function (q) { return q.good; }).map(function (q) { return q.n; }).sort(function (a, b) { return a - b; }), natural = good.filter(function (n) { return n > 0; });
function list(L) { return '$' + L.map(function (n) { return S.num(n); }).join('; ') + '$'; }

var rest = R + '/(' + den + ')', parts = (whole === '0' ? (W.R < 0 ? '−' : '') : whole + (W.R < 0 ? ' − ' : ' + ')) + rest;
var told = [whole === '0' ? 'Цілої частини тут немає' : W.K > 1 ? 'Домножили на $' + W.K + '$, щоб поділити націло' : '$(' + shown(P) + ')/(' + den + ') = ' + parts + '$',
  '$' + den + '$ — дільник числа $' + R + '$',
  all.every(function (q) { return q.int; }) ? 'З кожного дільника знаходимо $' + X + '$' : 'У сірих $' + X + '$ не ціле',
  good.length ? 'Цілі $' + X + '$: ' + list(good) + '\n' + (natural.length ? 'натуральні: ' + list(natural) : 'натуральних немає') : 'Жодне ціле $' + X + '$ не підходить'];

function tile(x, y, w, h, fill, edge, thick, alpha) { S.rect(x - w / 2, y - h / 2, w, h, { color: fill, edgeColor: edge, width: thick, alpha: alpha }); }
/** Дріб із двох частин: та, що завжди ціла, і та, від якої все залежить. */
function split(alpha) {
  var two = whole !== '0', x = two ? 7.8 : 5;
  if (alpha < 0.5) return;
  S.label(W.K > 1 ? '$' + W.K + ' ·$ дріб $=$' : 'дріб $=$', [5, 8.9], { at: 'c', size: 20 });
  if (two) {
    tile(2.2, 5.6, 4.2, 4, '#EDEBFD', C.violet, 3, 1);
    S.label('$' + whole + '$', [2.2, 5.6], { room: [4.2, 4], color: C.violet });
    S.label('завжди ціле', [2.2, 2.6], { at: 'c', size: 17, color: C.violet });
  }
  S.label(W.R < 0 ? '$−$' : two ? '$+$' : '', [two ? 5 : 2.2, 5.6], { at: 'c', size: 26 });
  tile(x, 5.6, 4.2, 4, '#FFF4D6', C.amber, 3, 1);
  S.label('$' + rest + '$', [x, 5.6], { at: 'c', size: 24, color: '#8A5A10' });
  S.label('чи ціле?', [x, 2.6], { at: 'c', size: 17, color: '#8A5A10' });
}
var LAST = den === X ? 2 : 3;               // знаменник — сама літера: шукати n окремим кроком нема чого
/** Що написано в картці на кроці k: рядок чи два; відкинуте — одним рядком, щоб дріб був великий. */
function lines(q, k) {
  var from = '$' + den + ' = ' + S.num(q.d) + '$', n = '$' + X + ' = ' + S.num(q.n, true) + '$', f = 'дріб $= ' + S.num(q.f, true) + '$';
  if (k < 2) return [from];
  if (!q.int) return [rows.length > 6 ? '$' + X + '$ не ціле' : n + ' — не ціле'];
  if (k === LAST && !q.good) return [n + ' → $' + S.num(q.f, true) + '$'];
  return k < LAST ? (rows.length > 4 ? [n] : [from, n]) : [n, f];
}
function card(q, x, y, w, h, k) {
  var said = lines(q, k), ink = k === LAST && q.good ? INK : C.ink, out = k > 1 && !q.int || k === LAST && !q.good, flat = rows.length > 4 && said.length > 1;
  tile(x, y, w, h, out ? '#FFFFFF' : k < LAST ? '#FFF4D6' : q.n > 0 ? '#C9F0DA' : '#FFFFFF', out ? '#8E8BAD' : k < LAST ? C.amber : C.green, out ? 2 : 3, 1);
  said.forEach(function (t, i) {
    var side = said.length < 2 ? 0 : i - 0.5, part = i ? 0.58 : 0.42;
    S.label(t, flat ? [x + side * w * (1 - part), y] : [x, y - side * h * 0.46], { room: flat ? [w * part, h * 1.2] : [w, h / said.length * 1.15], color: ink });
  });
}

S.view2d({ x: [0, 10], y: [0, 10], fit: true, stretch: true, pad: [10, 8, 10] });
if (R) S.steps(['ділимо', 'дільники остачі', 'знаходимо $' + X + '$', 'перевіряємо дріб'].filter(function (t, i) { return LAST === 3 || i !== 2; }));
S.build(function (p) {
  if (!R) {
    var root = -D[0] / D[1];
    tile(5, 5, 7, 4, '#C9F0DA', C.green, 3, 1);
    S.label('$' + whole + '$', [5, 5], { room: [7, 4], color: INK });
    S.caption('Остача $0$: ціле для всіх цілих $' + X + '$' + (root % 1 ? '' : ', крім $' + S.num(root) + '$'));
    return;
  }
  if (!p.step) split(1);
  else rows.forEach(function (pair, i) {
    var h = 10 / Math.max(rows.length, 3), y = 5 + (rows.length / 2 - i - 0.5) * h;
    pair.forEach(function (q, j) { card(q, j ? 7.55 : 2.45, y, 4.8, h * 0.88, p.step); });
  });
  S.caption(told[p.step === LAST ? 3 : p.step]);
});
