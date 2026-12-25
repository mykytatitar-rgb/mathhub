// Хто в кому: круги Ейлера
// «A(B)» — B в A; «A(C B)» — двоє в A; «A&D(C(B))» — A і D перекрились, спільне — C, у ньому B. Точку x водимо частинами.
var C = S.colors, INK = [C.violet, C.blue, C.green, C.amber, C.red], src = String(ARGS._ || 'A(B)').replace(/\s*([()&])\s*/g, '$1');
var pair = /^(.)&(.)\((.+)\)$/.exec(src), CIRCLES = [], SPOTS = [];
/** «A(C B)» → { n: 'A', in: [{ n: 'C' }, { n: 'B' }] } */
function read(s) {
  var m = /^(.)(?:\((.+)\))?$/.exec(s);
  return { n: m[1], in: !m[2] ? [] : /^. .$/.test(m[2]) ? m[2].split(' ').map(read) : [read(m[2])] };
}
/** Круг із назвою й місцем для x; up — усі, в кому він лежить. */
function lay(t, x, y, r, up) {
  var kids = t.in, k = r > 2 ? 0.75 : 0.7, q = r * k, left = 2 * (r - q) - 0.16, two = kids.length > 1;
  var at = !kids.length ? [x, y] : two ? [x, y + r * 0.62] : [x - r + left / 2, y];
  CIRCLES.push({ c: [x, y], r: r, n: t.n, at: [at[0], at[1] + 0.32], ink: INK[CIRCLES.length + (pair ? 2 : 0)] });
  SPOTS.push({ at: [at[0], at[1] - 0.38], n: t.n, up: up, kids: kids.map(function (s) { return s.n; }) });
  if (two) kids.forEach(function (s, i) { lay(s, x + (i ? 1 : -1) * r * 0.46, y - r * 0.22, r * 0.38, [t.n].concat(up)); });
  else if (kids[0]) lay(kids[0], x + r - q - 0.16, y, q, [t.n].concat(up));
}
function overlap(a, b, t) {
  CIRCLES.push({ c: [-1.6, 0], r: 2.8, n: a, at: [-2.9, 0.4], ink: INK[0] }, { c: [1.6, 0], r: 2.8, n: b, at: [2.9, 0.4], ink: INK[1] });
  SPOTS.push({ at: [-2.9, -0.4], n: a, up: [], lens: [t.n, a, b] }, { at: [2.9, -0.4], n: b, up: [], lens: [t.n, a, b] }, { at: [0, t.in[0] ? 0.7 : -0.4], n: t.n, up: [a, b], all: [a, b] });
  CIRCLES.push({ n: t.n, at: [0, t.in[0] ? 1.45 : 0.4], ink: INK[2] });
  if (t.in[0]) lay(t.in[0], 0, -0.75, 0.85, [t.n, a, b]);
}
if (pair) overlap(pair[1], pair[2], read(pair[3])); else lay(read(src), 0, 0, 3.3, []);
var NAMES = CIRCLES.map(function (c) { return c.n; });
function isIn(n) { return '$x ∈ ' + n + '$'; }
function why(s) {
  if (s.lens) return 'для $' + s.lens[0] + '$ треба і $' + s.lens[1] + '$, і $' + s.lens[2] + '$';
  if (s.all) return s.all.map(isIn).join(' і ') + ' — тоді й лише тоді ' + isIn(s.n);
  if (s.up.length) return isIn(s.n) + ' — цього достатньо, щоб ' + s.up.map(isIn).join(', ');
  return s.kids.length ? '$' + s.n + '$ для ' + s.kids.map(function (k) { return '$' + k + '$'; }).join(' і для ') + ' необхідно, але самого $' + s.n + '$ не досить' : 'круг один';
}
S.view2d({ x: pair ? [-4.8, 4.8] : [-3.8, 3.8], y: [-3.6, 3.6], fit: true });
S.param('i', { min: 0, max: SPOTS.length - 1, step: 1, value: ARGS.i || 0, label: 'де $x$', show: function (i) { return String(i + 1); } });
S.build(function (p) {
  var s = SPOTS[p.i], mine = [s.n].concat(s.up);
  CIRCLES.forEach(function (c) {
    if (c.r) S.circle(c.c, c.r, { color: c.ink, width: 3 });
    S.label('$' + c.n + '$', c.at, { at: 'c', size: 20, color: c.ink });
  });
  S.point(s.at, { color: C.red, r: 6, label: '$x$', at: 'e' });
  S.caption(NAMES.map(function (n) { return '$x ' + (mine.indexOf(n) >= 0 ? '∈ ' : '∉ ') + n + '$'; }).join(', ') + '\n' + why(s));
});
