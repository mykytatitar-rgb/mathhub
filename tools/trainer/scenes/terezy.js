// Рівняння — це терези
// a·x + b = c·x + d: коробки x і гирі по 1. Знімаємо з обох шальок однакове, доки не лишиться сама коробка.
var A = Object.assign({ a: 3, b: 2, c: 1, d: 8 }, ARGS);
var BOX = 2.3, UNIT = 1.6;

// стани: [коробок ліворуч, гир ліворуч, коробок праворуч, гир праворуч]
var states = [[A.a, A.b, A.c, A.d]], told = ['Терези в рівновазі: ліворуч і праворуч порівну'];
function take(x, u, text) {
  var s = states[states.length - 1];
  states.push([s[0] - (x[0] || 0), s[1] - (u[0] || 0), s[2] - (x[1] || 0), s[3] - (u[1] || 0)]);
  told.push(text);
}
var x = Math.min(A.a, A.c), u = Math.min(A.b, A.d), left = A.a > A.c, k = Math.abs(A.a - A.c), sum = Math.abs(A.d - A.b);
if (x) take([x, x], [0, 0], 'Зняли з обох шальок по $' + S.put('a x', { a: x }) + '$ — рівновага лишилась');
if (u) take([0, 0], [u, u], 'Зняли з обох шальок по $' + u + '$ — рівновага лишилась');
if (k > 1) take(left ? [k - 1, 0] : [0, k - 1], left ? [0, sum - sum / k] : [sum - sum / k, 0], 'На кожну коробку припадає порівну: ділимо обидві шальки на $' + k + '$');
var root = sum / k;
function side(s, i) { return S.put('a x + b', { a: s[2 * i], b: s[2 * i + 1] }); }
var titles = states.map(function (s) { return '$' + side(s, 0) + ' = ' + side(s, 1) + '$'; });
states.push(states[0]);
titles.push('перевірка');
function weighed(n, m) { return '$' + S.put('a*x + b', { a: n, x: root, b: m }) + ' = ' + (n * root + m) + '$'; }
told.push('Перевірка: у коробці $' + root + '$, тож ліворуч ' + weighed(A.a, A.b) + ' і праворуч ' + weighed(A.c, A.d));

// де стоїть i-та коробка чи гиря: коробки по три в ряд, гирі стовпчиками; самі гирі — купками, по одній на коробку
function place(s, pan, unit, i) {
  var n = s[2 * pan], m = s[2 * pan + 1], other = s[2 - 2 * pan], cols = Math.min(n, 3), rows = m > 8 ? 3 : 2, piles = !n && other > 1 && m % other === 0 ? other : 1;
  var each = Math.ceil(m / piles / rows), width = cols * BOX + piles * each * UNIT + (piles - 1) * 0.9, at = (pan ? 5 : -5) - width / 2;
  if (!unit) return [at + (i % 3) * BOX, Math.floor(i / 3) * BOX];
  var pile = Math.floor(i / (m / piles)), j = i - pile * m / piles;
  return [at + cols * BOX + pile * (each * UNIT + 0.9) + Math.floor(j / rows) * UNIT, (j % rows) * UNIT];
}

S.view2d({ x: [-10, 10], y: [-3.7, 5.6], fit: true });
S.steps(titles);
S.build(function (p) {
  var from = Math.min(Math.floor(p.s), states.length - 2), t = p.s - from, P = states[from], Q = states[from + 1], px = S.window().sx;
  var opened = p.s > states.length - 1.5;
  function box(at, alpha) {
    S.rect(at[0] + 0.1, at[1], BOX - 0.2, BOX - 0.2, { color: '#E4E1FC', edgeColor: S.colors.violet, width: 2, alpha: alpha });
    if (alpha > 0.5) S.label('$' + (opened ? root : 'x') + '$', [at[0] + BOX / 2, at[1] + BOX / 2 - 0.1], { at: 'c', color: S.colors.violet, size: Math.min(34, Math.max(17, px)) });
  }
  function unit(at, alpha) {
    var a = at[0] + 0.12, b = at[0] + UNIT - 0.12, y = at[1];
    S.circle([(a + b) / 2, y + 1.22], 0.2, { fill: '#1358F5', alpha: alpha, edges: false });
    S.polygon([[a, y], [b, y], [b - 0.14, y + 1.12], [a + 0.14, y + 1.12]], { color: '#1358F5', alpha: alpha, edges: false });
    if (alpha > 0.5) S.label('1', [(a + b) / 2, y + 0.56], { at: 'c', color: '#fff', size: Math.min(26, Math.max(15, px * 0.7)) });
  }
  [0, 1].forEach(function (pan) {
    [0, 1].forEach(function (small) {
      var n = P[2 * pan + small], m = Q[2 * pan + small];
      for (var i = 0; i < Math.max(n, m); i++) {
        var a = place(i < n ? P : Q, pan, small, i), b = place(i < m ? Q : P, pan, small, i), out = i >= m ? t : i >= n ? 1 - t : 0;
        (small ? unit : box)([S.mix(a[0], b[0], t), S.mix(a[1], b[1], t) + 2.4 * out], 1 - out);
      }
    });
    var c = pan ? 5 : -5;
    S.line([c - 4.6, -0.05], [c + 4.6, -0.05], { width: 4 });
    S.line([c, 0], [c, -1.5], { width: 3 });
    S.label('$' + side(t < 0.5 ? P : Q, pan) + '$', [c, -2.7], { at: 'c', size: Math.min(30, Math.max(18, px)) });
  });
  S.line([-5, -1.5], [5, -1.5], { width: 4 });
  S.polygon([[0, -1.5], [1.3, -3.6], [-1.3, -3.6]], { color: S.colors.ink });
  S.label('=', [0, -2.85], { at: 'c', color: '#fff', size: Math.min(40, Math.max(20, px)) });
  S.caption(told[p.step]);
});
