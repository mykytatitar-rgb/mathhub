// Сума відстаней
// |x − a| + |x − b| = k: дві відстані від x на прямій і їхня сума графіком; «різниця» — |x − a| − |x − b|. Напр. a=-1, b=2, k=3
// Слова: різниця сума <= >= < > =
// Запис: різниця <=, a=0, b=2, k=2
var A = Object.assign({ a: -1, b: 2 }, ARGS), C = S.colors, AMBER = '#8A5A10', GREEN = '#0B8A4F';
var said = String(ARGS._ || '').split(/[\s,]+/).filter(Boolean), op = said.filter(function (t) { return /[<>=]/.test(t); })[0] || '=', minus = said.indexOf('різниця') >= 0;
if (said.some(function (t) { return !/^(різниця|сума|[<>]=?|=)$/.test(t); })) throw new Error('тут лише слова «різниця», <=, >=, <, > і числа a, b, k');
var a = A.a, b = A.b, lo = Math.min(a, b), hi = Math.max(a, b), d = hi - lo, K = A.k == null ? d : A.k;
function f(x) { return Math.abs(x - a) + (minus ? -1 : 1) * Math.abs(x - b); }

/* крок повзунків: щоб влучати в a, b і k; вікно — щоб і найвищий рівень k був видний */
var part = [1, 2, 3, 4, 5, 6, 8, 10].filter(function (n) { return [a, b, K].every(function (v) { return Math.abs(v * n - Math.round(v * n)) < 1e-9; }); })[0] || 10;
var top = Math.max(minus ? 1.5 * d : 2 * d, Math.abs(K), d ? 0 : 1), side = minus ? Math.max(2, 0.75 * d) : (top - d) / 2 + 1, half = 1 / (part % 2 ? 2 * part : part);
S.param('x', { min: lo - Math.floor(side), max: hi + Math.floor(side), step: half, value: lo + Math.round((minus ? d / 2 : d / 3) * part) / part, label: '$x$', show: S.num });
S.param('k', { min: minus ? -top : 0, max: top, step: 1 / part, value: K, label: '$k$', show: S.num });
var ROW = /\//.test(S.num(a) + S.num(b)) ? [58, 96] : [37, 60];                  // відступи двох відстаней під віссю: дріб удвічі вищий за число
S.view2d({ x: [lo - side, hi + side], y: [minus ? -1.1 * top : 0, 1.12 * top], stretch: true, fit: true, pad: [12, 8, ROW[1] + 10] });

/* ---------- Які x підходять ---------- */

var FITS = { '=': function (v) { return !v; }, '<': function (v) { return v < 0; }, '>': function (v) { return v > 0; }, '<=': function (v) { return v <= 0; }, '>=': function (v) { return v >= 0; } };
function fits(x, k) { var v = f(x) - k; return FITS[op](Math.abs(v) < 1e-9 ? 0 : v); }
function answer(k) {
  var edge = minus ? [lo, (a + b) / 2 + (a < b ? k : -k) / 2, hi] : [lo - (k - d) / 2, lo, hi, hi + (k - d) / 2];
  return Spans.parts(Spans.of(edge, function (x) { return fits(x, k); }));
}
function end(v) { return isFinite(v) ? S.num(v) : v < 0 ? '−∞' : '+∞'; }
function written(L) {
  if (!L.length) return op === '=' ? 'коренів немає' : 'розвʼязків немає';
  if (L[0].a === -Infinity && L[0].b === Infinity) return '$x$ — будь-яке число';
  if (L.every(function (p) { return p.a === p.b; })) return '$x = ' + L.map(function (p) { return S.num(p.a); }).join('$ або $') + '$';
  return '$x ∈ ' + L.map(function (p) { return (p.ia ? '[' : '(') + end(p.a) + '; ' + end(p.b) + (p.ib ? ']' : ')'); }).join(' ∪ ') + '$';
}
/** Що з сумою чи різницею там, де стоїть x. */
function where(x) {
  var in_ = x >= lo && x <= hi;
  if (!d) return 'точки збіглись';
  if (!minus) return in_ ? 'між точками завжди $' + S.num(d) + '$' : 'зовні більше за $' + S.num(d) + '$';
  if (x > lo && x < hi) return 'між точками ' + (a < b ? 'росте' : 'спадає');
  return (x >= hi ? 'праворуч' : 'ліворуч') + ' від точок завжди $' + S.num(f(x)) + '$';
}

/* ---------- Креслення ---------- */

function level(k, L, w) {
  S.line([w.x0, k], [w.x1, k], { color: C.green, width: 2.4, dashed: true });
  S.label('$k = ' + S.num(k) + '$', [w.x0 + 4 / w.sx, k], { at: 'ne', color: GREEN, size: 17 });
  L.forEach(function (p) {
    var l = Math.max(p.a, w.x0 - 9 / w.sx), r = Math.min(p.b, w.x1 + 9 / w.sx);
    if (l < r) { S.graph(f, { x: [l, r], color: C.green, width: 6 }); S.line([l, 0], [Math.min(r, w.x1 - 13 / w.sx), 0], { color: C.green, width: 6 }); }
    [[p.a, p.ia], [p.b, p.ib]].slice(p.a === p.b ? 1 : 0).forEach(function (q) {
      if (!isFinite(q[0])) return;
      S.line([q[0], 0], [q[0], k], { color: C.green, width: 1.6, dashed: true });
      S.point([q[0], k], { color: C.green, r: 5, open: !q[1] });
      S.point([q[0], 0], { color: C.green, r: 6, open: !q[1] });
    });
  });
}
/** Числа під віссю: a, b і межі відповіді, кожне раз. */
function marks(L, w) {
  var seen = [];
  [[a, C.blue], [b, AMBER]].concat([].concat.apply([], L.map(function (p) { return [[p.a, GREEN], [p.b, GREEN]]; }))).forEach(function (q) {
    if (!isFinite(q[0]) || seen.indexOf(S.num(q[0])) >= 0) return;
    seen.push(S.num(q[0]));
    S.line([q[0], -5 / w.sy], [q[0], 5 / w.sy], { width: 2 });
    S.label('$' + S.num(q[0]) + '$', [q[0], 0], { at: 's', gap: 8, size: 17, color: q[1], soft: seen.length > 2 });
  });
}
/** Відстань від x до точки c: риска в пікселях під кресленням, число — на ній. */
function reach(x, c, y, color, ink) {
  if (x === c) return;
  S.line([c, y], [x, y], { color: color, width: 5 });
  S.label('$' + S.num(Math.abs(x - c)) + '$', [(x + c) / 2, y], { at: 'c', size: 17, color: ink });
}

S.build(function (p) {
  var x = p.x, L = answer(p.k), da = Math.abs(x - a), db = Math.abs(x - b), sum = f(x);
  S.caption('$' + S.put('|x - c|', { c: a }) + (minus ? ' - ' : ' + ') + S.put('|x - c|', { c: b }) + ' ' + op + ' ' + S.num(p.k) + '$: ' + written(L) +
    '\n$' + S.num(da) + (minus ? ' - ' : ' + ') + S.num(db) + ' = ' + S.num(sum) + '$ — ' + where(x));
  var w = S.window(), floor = minus ? -1.1 * top : 0, up = floor - ROW[0] / w.sy, low = floor - ROW[1] / w.sy;
  if (d) S.rect(lo, low - 8 / w.sy, d, w.up - low + 8 / w.sy, { color: '#F1F0FB', edges: false });
  S.vector([w.x0, 0], [w.x1 - 3 / w.sx, 0], { color: C.ink, width: 2 });
  S.graph(f, { width: 3.4, label: minus ? 'різниця' : 'сума' });
  level(p.k, L, w);
  marks(L, w);
  S.line([x, low], [x, minus ? sum : 0], { color: '#8E8BAD', width: 1.6, dashed: true });
  reach(x, a, up, C.blue, C.blue);
  reach(x, b, low, C.amber, AMBER);
  if (!minus) { S.line([x, 0], [x, da], { color: C.blue, width: 6 }); S.line([x, da], [x, sum], { color: C.amber, width: 6 }); }
  S.point([x, sum], { color: C.violet, r: 7, label: '$' + S.num(sum) + '$' });
  S.point([x, 0], { color: fits(x, p.k) ? C.green : C.ink, r: 7 });
});
