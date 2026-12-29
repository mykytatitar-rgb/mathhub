// Що стається з нерівністю
// Угорі a і b, унизу — їхні образи: множимо на c (без слова), додаємо c, обернені чи квадрати. Напр. @mnozhymo додаємо, a=5, b=2, c=3
// Слова: множимо додаємо обернені квадрати
var A = Object.assign({ _: 'множимо', a: 5, b: 2 }, ARGS), way = A._, shift = way === 'додаємо', C = S.colors, VIOLET = '#4B3FDB', AMBER = '#8A5A10';
if (A.c == null) A.c = shift ? 3 : -1;
if (![A.a, A.b, A.c].every(function (v) { return typeof v === 'number'; })) throw new Error('a, b і c мають бути числа, наприклад a=5, b=2, c=-1');
var byC = shift || way === 'множимо', most = Math.max(Math.abs(A.a), Math.abs(A.b), byC ? 0 : 3), far = Math.max(shift ? 4 : 2, Math.abs(A.c));

/** Крок, яким повзунок влучає в кожне з чисел list. */
function step(list, least) {
  var n = [1, 2, 3, 4, 5, 6, 8, 10].filter(function (n) { return n >= least && list.every(function (v) { return Math.abs(v * n - Math.round(v * n)) < 1e-9; }); })[0] || 10;
  return 1 / n;
}
if (byC) S.param('c', { min: -far, max: far, step: step([A.c, far], shift ? 1 : 2), value: A.c, label: '$c$', show: S.num });
else S.param('a', { min: -most, max: most, step: step([A.a, most], 1), value: A.a, label: '$a$', show: S.num });
S.view2d({ x: [-1, 1], y: [-1, 1], fit: true });

/** Саме число — як звично (2,5), обернене до нього — дробом (2/5). */
function image(v) { return S.num(v, way === 'обернені'); }
function sign(d) { return Math.abs(d) < 1e-9 ? '=' : d > 0 ? '>' : '<'; }

/* Дія: of — образ числа, name — його запис, mark — позначка між прямими, why — чому порядок такий;
   top, low — що видно на верхній і нижній прямій. */
var both = [A.a, A.b, 0], wide = most * Math.max(1, far) || 1;
var ACT = {
  'множимо': { of: function (x, c) { return x * c; }, name: function (t) { return t + 'c'; }, mark: function (c) { return '·' + (c < 0 ? '(' + S.num(c) + ')' : S.num(c)); }, top: [-wide, wide], low: [-wide, wide],
    why: function (a, b, c) { return '$c = ' + S.num(c) + (!c ? '$ — обидва добутки нулі' : c < 0 ? ' < 0$ — помінялись місцями' : ' > 0$ — порядок той самий'); } },
  'додаємо': { of: function (x, c) { return x + c; }, name: function (t) { return t + ' + c'; }, mark: function (c) { return (c < 0 ? '− ' : '+ ') + S.num(Math.abs(c)); },
    top: [Math.min.apply(null, both) - far, Math.max.apply(null, both) + far],
    why: function (a, b, c) { return 'додали $' + S.num(c) + '$ — ' + (c ? 'обидві зсунулись однаково' : 'точки на місці'); } },
  'обернені': { of: function (x) { return x ? 1 / x : NaN; }, mark: function () { return '1/x'; }, top: [-most, most],
    why: function (a, b) { return !(a * b) ? 'на нуль не ділимо' : a * b > 0 ? 'знаки однакові — порядок навпаки' : 'знаки різні — порядок той самий'; } },
  'квадрати': { of: function (x) { return x * x; }, name: function (t) { return t + '^2'; }, mark: function () { return 'x^2'; }, top: [-most, most], low: [0, most * most],
    why: function (a, b) {
      if (Math.min(a, b) >= 0) return 'обидва невідʼємні — порядок той самий';
      if (Math.max(a, b) <= 0) return 'обидва недодатні — порядок навпаки';
      return 'знаки різні, а $|' + S.num(a) + '| ' + sign(Math.abs(a) - Math.abs(b)) + ' |' + S.num(b) + '|$';
    } }
}[way];
if (shift) ACT.low = ACT.top;
if (way === 'обернені') { var unit = Math.max(1 / step([A.a, most], 1), 1 / (Math.abs(A.b) || 1)); ACT.low = [-unit, unit]; }

function said(a, b, u, v, c) {
  var up = sign(a - b), low = sign(u - v), first = '$' + S.num(a) + ' ' + up + ' ' + S.num(b) + '$', then = ' $' + image(u) + ' ' + low + ' ' + image(v) + '$';
  if (isNaN(u + v)) return first + ', але число $0$ оберненого не має\n' + ACT.why(a, b);
  if (up === '=') return first + ' і' + then + '\nчисла рівні';
  return first + (up === low ? ' і' + then + ': знак той самий' : ', а' + then + (low === '=' ? ': точки злились' : ': знак змінився')) + '\n' + ACT.why(a, b, c);
}

/* ---------- Креслення: у пікселях від лівого верхнього кута ---------- */

S.build(function (p) {
  var a = byC ? A.a : p.a, b = A.b, u = ACT.of(a, p.c), v = ACT.of(b, p.c);
  S.caption(said(a, b, u, v, p.c));
  var w = S.window(), W = (w.x1 - w.x0) * w.sx, H = (w.up - w.down) * w.sy, tall = Math.min(H, 330), y1 = (H - tall) / 2 + (/\//.test(S.num(A.a) + S.num(b)) ? 70 : 52), y2 = (H + tall) / 2 - 54;
  function P(x, y) { return [w.x0 + x / w.sx, w.up - y / w.sy]; }
  function on(R) { return function (x) { return 30 + (x - R[0]) / (R[1] - R[0]) * (W - 60); }; }
  function axis(R, y, q) {
    var X = on(R), zero = X(0), one = Math.abs(X(1) - zero);
    S.vector(P(-4, y), P(W - 3, y), { color: C.ink, width: 2 });
    for (var k = Math.ceil(R[0]); one > 7 && k <= R[1]; k++) S.line(P(X(k), y - 4), P(X(k), y + 4), { width: 1.6 });
    S.line(P(zero, y - 7), P(zero, y + 7), { width: 2.4 });
    (way === 'обернені' ? [0, 1, -1] : [0]).forEach(function (k) {                 // у обернених нижня пряма має свій масштаб
      if (q.indexOf(k) < 0) S.label('$' + S.num(k) + '$', P(X(k), y), { at: y === y1 ? 's' : 'n', soft: true, gap: 9, size: 16 });
    });
    return X;
  }
  /** Два написи поруч: де точки близько, написи розсуваємо, не міняючи порядку. */
  function pair(t, x, y) {
    var need = (t[0].length + t[1].length) * 5 + 8, gap = x[1] - x[0], push = Math.max(0, need - Math.abs(gap)) / 2 * (gap < 0 ? -1 : 1);
    var at = [x[0] - push, x[1] + push], half = t.map(function (s) { return 5 * s.length + 4; });
    var back = Math.max(0, at[0] + half[0] - W, at[1] + half[1] - W) - Math.max(0, half[0] - at[0], half[1] - at[1]);      // вилазить за край — відступають обидва
    t.forEach(function (s, i) { S.label('$' + s + '$', P(at[i] - back, y), { at: 'c', size: 18, color: i ? C.blue : VIOLET }); });
  }
  /** Точки q на прямій y; dir — куди від неї написи: спершу число, далі назва (у дробів її немає: два дроби один над одним не прочитати). */
  function points(q, names, X, y, dir) {
    var L = [0, 1].filter(function (i) { return !isNaN(q[i]); }), x = q.map(X), t = q.map(function (v) { return dir < 0 ? S.num(v) : image(v); }), first = /\//.test(t.join('')) ? 28 : 20, next = first + (first > 20 ? 32 : 21);
    if (L.length === 2 && Math.abs(q[0] - q[1]) < 1e-9) {
      S.point(P(x[0], y), { color: C.ink, r: 7 });
      S.label('$' + t[0] + '$', P(x[0], y + dir * first), { at: 'c', size: 18 });
      if (names) S.label('$' + names.join(' = ') + '$', P(Math.max(50, Math.min(W - 50, x[0])), y + dir * next), { at: 'c', size: 18 });
      return;
    }
    L.forEach(function (i) { S.point(P(x[i], y), { color: i ? C.blue : VIOLET, r: 7 }); });
    if (L.length === 2) { pair(t, x, y + dir * first); if (names) pair(names, x, y + dir * next); return; }
    L.forEach(function (i) { [[t[i], first]].concat(names ? [[names[i], next]] : []).forEach(function (s) { S.label('$' + s[0] + '$', P(x[i], y + dir * s[1]), { at: 'c', size: 18, color: i ? C.blue : VIOLET }); }); });
  }
  var X1 = axis(ACT.top, y1, [a, b]), X2 = axis(ACT.low, y2, [u, v]), mid = [];
  [[a, u, VIOLET], [b, v, C.blue]].forEach(function (q) {
    if (isNaN(q[1])) return;
    mid.push((X1(q[0]) + X2(q[1])) / 2);
    S.vector(P(X1(q[0]), y1 + 10), P(X2(q[1]), y2 - 10), { color: q[2], width: 3 });
  });
  var left = Math.min.apply(null, mid) > W - Math.max.apply(null, mid);
  S.label('$' + ACT.mark(p.c) + '$', P(left ? 40 : W - 40, (y1 + y2) / 2), { at: 'c', size: 20, color: AMBER });
  points([a, b], ['a', 'b'], X1, y1, -1);
  points([u, v], ACT.name && ['a', 'b'].map(ACT.name), X2, y2, 1);
});
