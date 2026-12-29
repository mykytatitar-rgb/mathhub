// Де вираз має зміст
// Вираз з однією літерою. Знаменник не дорівнює 0, під коренем не менше за 0: зелене — можна, червоне — ні.
// Запис: 1/x + 3/(x-5)
var C = S.colors, text = ARGS._ || '1/x + 3/(x-5)', E = Plot.expr(text), v = E.vars[0];
if (E.vars.length !== 1) throw new Error('потрібна рівно одна літера, а тут ' + (E.vars.join(', ') || 'жодної'));

/** Дерево n → функція літери. */
function fn(n) { var f = Plot.code(n); return function (x) { var env = {}, r; env[v] = x; r = f(env); return isFinite(r) ? r : NaN; }; }
/** Його значення для x; похибка біля нуля — нуль. */
function at(n, x) { var r = fn(n)(x); return Math.abs(r) < 1e-9 ? 0 : r; }
function lettered(n) { return n.op === 'x' || n.op === 'v' || [n.a, n.b].some(function (k) { return k && lettered(k); }); }

/** Знаменники й підкореневі вирази — від внутрішніх до зовнішніх, кожен раз: { n, root }. */
function parts(n) {
  var L = [n.a, n.b].filter(Boolean).reduce(function (all, k) { return all.concat(parts(k)); }, []);
  var own = n.op === '/' ? n.b : n.v === 'sqrt' || (n.op === '^' && !lettered(n.b) && at(n.b, 0) < 0) ? n.a : null;
  return own && lettered(own) ? L.concat({ n: own, root: n.v === 'sqrt', s: Plot.show(own) }) : L;
}
var P = parts(E.tree).filter(function (p, i, all) { return all.every(function (q, k) { return k >= i || q.s !== p.s || q.root !== p.root; }); });

/* Область визначення. Relation.read самого виразу не бере — лише запис зі знаком. */
var OK = { '!=': function (d) { return d !== 0; }, '>': function (d) { return d > 0; }, '>=': function (d) { return d >= 0; }, '<': function (d) { return d < 0; }, '<=': function (d) { return d <= 0; }, '=': function (d) { return !d; } };
var dom = Relation.read(text + ' >= 0').dom.map(function (c) { return { op: c.op, n: { op: '-', a: c.a, b: c.b } }; });
function allowed(x) { return dom.every(function (c) { return OK[c.op](at(c.n, x)); }); }
var Z = dom.reduce(function (all, c) { var f = fn(c.n); return all.concat(S.zeros(f, -60, 60), S.zeros(f, -1000, 1000)); }, []);
/** Де «можна» стає «не можна», а окремого нуля там немає: |x| + x — нуль на цілому промені. */
function borders() {
  for (var out = [], x = -60.03; x < 60; x += 0.1) {
    if (allowed(x) === allowed(x + 0.1)) continue;
    for (var a = x, b = x + 0.1, k = 0; k < 50; k++) { var m = (a + b) / 2; if (allowed(m) === allowed(a)) a = m; else b = m; }
    if (Z.every(function (z) { return Math.abs(z - b) > 1e-6; })) out.push(Math.round(b * 27720) / 27720);
  }
  return out;
}
var M = Spans.of(Z.concat(borders()), allowed), edges = M.at;
if (edges.length > 8) throw new Error('заборонених значень забагато, щоб показати їх на прямій');

function said() {
  if (Spans.none(M)) return 'не має змісту при жодному $' + v + '$';
  if (Spans.all(M)) return 'має зміст при будь-якому $' + v + '$';
  var only = Spans.points(M), list = M.gap.every(Boolean) ? edges : only;
  return 'має зміст, коли $' + (list ? list.map(function (x) { return v + (only ? ' = ' : ' ≠ ') + S.num(x); }).join(only ? '$ або $' : ', ') : v + ' ∈ ' + Spans.parts(M).map(function (p) {
    return p.a === p.b ? '{' + S.num(p.a) + '}' : (p.ia ? '[' : '(') + S.num(p.a) + '; ' + (p.b === Infinity ? '+∞' : S.num(p.b)) + (p.ib ? ']' : ')');
  }).join(' ∪ ')) + '$';
}

/* Зупинки повзунка: межі, середини між ними й цілі довкола. */
var from = edges.length ? edges[0] : -2, to = edges.length ? edges[edges.length - 1] : 2, pad = Math.max(2.4, 0.3 * (to - from)), lo = from - pad, hi = to + pad;
var by = [1, 2, 5, 10, 20, 50, 100].filter(function (k) { return (hi - lo) / k <= 20; })[0] || 200, stops = edges.concat(edges.slice(1).map(function (x, i) { return (x + edges[i]) / 2; }));
for (var k = Math.ceil(lo / by) * by; k <= hi; k += by) stops.push(k);
stops = stops.sort(function (a, b) { return a - b; }).filter(function (x, i, all) { return !i || x - all[i - 1] > 1e-9; });
var bad = edges.filter(function (x) { return !allowed(x); }), first = (bad.length ? bad : edges.length ? edges : [0])[0];

S.view2d({ x: [lo, hi], y: [0, 1], stretch: true, fit: true, pad: [22, 8, 8] });
S.param('i', { min: 0, max: stops.length - 1, step: 1, value: stops.indexOf(first), label: '$' + v + '$', show: function (i) { return '$' + S.num(stops[i]) + '$'; } });

/** Плитка p для цього x: лівий край l, ширина wide; short — тісно, тож без зайвих слів. */
function tile(p, x, l, y, wide, h, short) {
  var d = at(p.n, x), good = p.root ? d >= 0 : d < 0 || d > 0, words = good ? [p.root ? 'під коренем ' : 'знаменник ', ''] : ['', p.root ? ' — кореня не існує' : ' — дробу не існує'];
  var say = isNaN(d) ? '$' + p.s + '$ не існує' : '$' + S.eq(p.s, d) + '$';
  S.rect(l, y, wide, h, { color: good ? '#C9F0DA' : '#FDE8E8', edgeColor: good ? C.green : C.red, width: 2, label: isNaN(d) ? say : short ? (p.root ? 'під коренем ' : '') + say : words.join(say), labelColor: good ? '#0B8A4F' : '#C2343A' });
}
/** Вісь на висоті y: смуги «можна» й «не можна» заввишки h, межі з числами. */
function line(y, h) {
  var w = S.window(), cuts = [w.x0].concat(edges, w.x1);
  M.gap.forEach(function (on, i) { S.rect(cuts[i], y, cuts[i + 1] - cuts[i], h, { color: on ? '#C9F0DA' : '#FDE8E8', edges: false }); });
  M.gap.forEach(function (on, i) { if (on) S.line([cuts[i], y + h], [cuts[i + 1], y + h], { color: C.green, width: 4 }); });
  S.vector([w.x0, y], [w.x1 - 3 / w.sx, y], { color: C.ink, width: 2 });
  edges.forEach(function (x, i) {
    S.point([x, y], { r: 6, open: !M.on[i], color: M.on[i] ? C.green : C.red });
    S.label('$' + S.num(x) + '$', [x, y], { at: 's', gap: 9 });
  });
}
S.build(function (p) {
  // тісне вікно телефона: пряма нижча, щоб плитки лишились читабельні
  var x = stops[p.i], good = allowed(x), H = S.window().sy, px = 1 / H, tight = H < 240, band = tight ? 12 : 26, stick = band + (tight ? 4 : 12), fixed = tight ? 80 : 150;
  var cols = P.length > 1 && (H - fixed) / P.length < 27 ? 2 : 1, rows = Math.ceil(P.length / cols), h = Math.min(tight ? 40 : 56, (H - fixed) / Math.max(1, rows)), y = 1 - ((H - fixed - h * rows) / 2 + stick + 28) * px;
  var w = S.window(), wide = Math.min(w.x1 - w.x0 - 20 / w.sx, 460 / w.sx), gap = tight ? 4 : 8;
  line(y, band * px);
  S.line([x, y], [x, y + stick * px], { color: good ? '#0B8A4F' : C.red, width: 2.4 });
  S.point([x, y], { r: 8, open: !good, color: good ? '#0B8A4F' : C.red });
  S.label('$' + S.eq(v, x) + '$', [x, y + stick * px], { at: 'n', gap: 2, size: tight ? 16 : 20, color: good ? '#0B8A4F' : '#C2343A' });
  P.forEach(function (q, i) {
    tile(q, x, (lo + hi - wide) / 2 + (i % cols) * wide / cols, y - (fixed - stick - 28 + (Math.floor(i / cols) + 1) * h) * px, wide / cols - (cols - 1) * gap / w.sx, (h - gap) * px, cols > 1);
  });
  S.caption('$' + S.fn(text).text + '$ ' + said());
});
