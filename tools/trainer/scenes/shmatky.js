// Функція зі шматків
// ARGS складає Trainer.pieces: list — шматки, dots — кружечки, x, y — вікно. Без них — модуль.
var A = ARGS.list ? ARGS : { list: [{ f: 'x', src: 'x', lo: 0, hi: null, ls: true, t: 'x>=0' }, { f: '−x', src: '-x', lo: null, hi: 0, t: 'x<0' }], dots: [], x: [-6, 6], y: [-3, 6] };
var C = S.colors, INKS = [C.violet, C.green, C.blue, '#C2410C'];
var L = A.list.map(function (p, i) { return Object.assign({ at: S.fn(p.src), ink: INKS[i % INKS.length] }, p); });
var tall = (A.y[1] - A.y[0]) > 1.6 * (A.x[1] - A.x[0]), dots = L.every(function (p) { return p.by; }), half = L.some(function (p) { return p.but; });
S.view2d({ x: A.x, y: A.y, fit: true, stretch: tall });
var from = dots ? Math.max(Math.ceil(A.x[0]), Math.min.apply(null, L.map(function (p) { return p.from; }))) : A.x[0], to = dots ? Math.min(A.x[1], Math.max.apply(null, L.map(function (p) { return p.to; }))) : A.x[1];
S.param('x', { min: from, max: to, step: dots ? 1 : half ? 0.5 : 0.25, value: from + Math.round((to - from) * 0.7), label: '$x$', show: S.num });

function whole(v) { return Math.abs(v - Math.round(v)) < 1e-9; }
function holds(p, x) {
  if (p.only != null) return x === p.only;
  if (p.by) return x >= p.from && x <= p.to && whole((x - p.from) / p.by);
  return (p.lo == null || x > p.lo || (p.ls && x === p.lo)) && (p.hi == null || x < p.hi || (p.hs && x === p.hi)) && x !== p.not && !(p.but && whole(x));
}
function seen(d) { return d.x >= A.x[0] && d.x <= A.x[1]; }
function owner(d) { return L.filter(function (p) { return Math.abs(p.at(d.x) - d.y) < 1e-9 && (d.o || holds(p, d.x)); })[0] || L[0]; }
/** Умова, як її пишуть: x ≤ −2. */
function said(t) { return /[а-яіїєґ]/i.test(t) ? '$x$ — ' + ({ парні: 'парне', непарні: 'непарне', цілі: 'ціле', нецілі: 'неціле', натуральні: 'натуральне' }[t] || t) : /\.\./.test(t) ? '$x$ від ' + t.replace('..', ' до ') : '$' + t.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠').replace(/-/g, '−') + '$'; }

S.build(function (v) {
  var on = L.filter(function (p) { return holds(p, v.x); })[0];
  S.coords();
  L.forEach(function (p) {
    if (p.by || p.only != null) return;
    var a = Math.max(p.lo == null ? -1e9 : p.lo, A.x[0]), b = Math.min(p.hi == null ? 1e9 : p.hi, A.x[1]);
    if (a < b) S.graph(function (x) { return p.at(x); }, { x: [a, b], color: p.ink, width: p === on ? 4.4 : 2.8 });
  });
  A.dots.filter(seen).forEach(function (d) { S.point([d.x, d.y], { color: owner(d).ink, r: 5, open: !!d.o }); });
  if (!on) return S.caption('$x = ' + S.num(v.x) + '$: жодна з умов не підходить — тут функція не визначена');
  var y = on.at(v.x), shown = y >= A.y[0] && y <= A.y[1];
  if (shown) { S.line([v.x, 0], [v.x, y], { color: C.red, dashed: true }); S.point([v.x, y], { color: C.red, r: 6 }); }
  S.caption('$x = ' + S.num(v.x) + '$ — підходить умова ' + said(on.t) + ', тож беремо $y = ' + on.f + '$\n$f(' + S.num(v.x) + ') = ' + S.num(y) + '$');
});
