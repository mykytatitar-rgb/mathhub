// Оцінити вираз: межі в кутах
// Умови на одну чи дві літери, після риски — вираз. Прямокутник усіх пар (a; b) і лінія «вираз = k», що йде від кута до кута.
// Запис: 6<a<8, 10<b<12 | a+b
var C = S.colors, GREEN = '#0B8A4F', SIDE = 4;
var said = String(ARGS._ || '6<a<8, 10<b<12 | a+b').split(/\s\|\s/);
if (!said[1]) throw new Error('після риски потрібен вираз: 6<a<8, 10<b<12 | a+b');
var f = S.fn(said[1]), frac = /\//.test(ARGS._ || '') && !/\d[.,]\d/.test(said[0]);
function num(v) { return S.num(v, frac); }

/** «6<a<=8» → { n: 'a', lo: 6, hi: 8, il: чи входить 6, ih: чи входить 8 }. */
function range(text) {
  var P = Plot.parts(text), down = P[1] && P[1].op.charAt(0) === '>';
  if (P.length !== 3 || down !== (P[2].op.charAt(0) === '>')) throw new Error('умова має дві межі, як 6<a<8, а тут «' + text + '»');
  var v = [S.fn(P[0].s)(), S.fn(P[2].s)()], shut = [P[1].op.length > 1, P[2].op.length > 1];
  if (down) { v.reverse(); shut.reverse(); }
  if (!(v[0] < v[1])) throw new Error('ліва межа має бути менше за праву, а тут «' + text + '»');
  return { n: P[1].s, lo: v[0], hi: v[1], il: shut[0], ih: shut[1] };
}
var all = said[0].split(/;|,\s/).map(function (s) { return s.trim(); }).filter(Boolean).map(range);
if (!f.vars.length || f.vars.length > 2) throw new Error('у виразі мають бути одна чи дві літери, а тут ' + (f.vars.join(', ') || 'жодної'));
var V = f.vars.map(function (n) {
  var r = all.filter(function (o) { return o.n === n; })[0];
  if (!r) throw new Error('потрібна умова на ' + n + ', наприклад 6<' + n + '<8');
  return r;
});

/* ---------- Найменше й найбільше ---------- */

function valueAt(at) { return f.apply(null, at); }
function allowed(r, x) { return (x > r.lo || r.il) && (x < r.hi || r.ih); }
/** Усі набори: по числу з кожного списку. */
function mixed(lists) { return lists.reduce(function (L, list) { return [].concat.apply([], L.map(function (q) { return list.map(function (x) { return q.concat(x); }); })); }, [[]]); }
function edges(r) { return [r.lo, r.hi].concat(r.lo < 0 && r.hi > 0 ? [0] : []); }
var corners = mixed(V.map(edges)), every = mixed(V.map(function (r) {
  for (var k = 1, L = edges(r); k < 40; k++) L.push(r.lo + (r.hi - r.lo) * k / 40);
  return L;
}));
/** Край значень: way = 1 — найбільше, −1 — найменше. in: чи справді вираз його набуває. */
function extreme(way) {
  var at = corners.reduce(function (a, b) { return way * (valueAt(b) - valueAt(a)) > 1e-12 ? b : a; }), v = valueAt(at), near = 1e-9 * (1 + Math.abs(v));
  if (every.some(function (q) { return way * (valueAt(q) - v) > near; })) throw new Error('найменше чи найбільше значення тут усередині, а не на краю: розбийте проміжок на два');
  return { at: at, v: v, in: every.some(function (q) { return Math.abs(valueAt(q) - v) < near && q.every(function (x, i) { return allowed(V[i], x); }); }) };
}
if (!every.every(function (q) { return isFinite(valueAt(q)); })) throw new Error('на цих проміжках вираз не всюди існує: візьміть такі, де знаменник не 0');
var low = extreme(-1), high = extreme(1);
if (high.v - low.v < 1e-9) throw new Error('цей вираз сталий: ' + S.num(low.v));

/* ---------- Слова ---------- */

/** Вираз із числами замість літер: 2b/(3a) → 2·3/(3·8), відʼємні — в дужках; дріб на дріб — двокрапкою. */
function filled(at) {
  return f.text.replace(/([\da-z]{2,})\//gi, '($1)/').replace(/sqrt|[a-z]/gi, function (m, i, s) {
    var k = f.vars.indexOf(m), t = k < 0 ? '' : num(at[k]), before = s.charAt(i - 1), after = s.charAt(i + 1), first = !s.slice(0, i).replace(/[( ]/g, '');
    if (k < 0) return m;
    if ((at[k] < 0 && !(first && !/[²³^]/.test(after))) || (/\//.test(t) && (before === '/' || /[/²³^]/.test(after)))) t = '(' + t + ')';
    return (/[\da-z)]/i.test(before) ? '·' : '') + t;
  }).replace(/\((\d+\/\d+)\)\/\((\d+\/\d+)\)/g, '$1 : $2');
}
function when(at) { return '$' + at.map(function (x, i) { return V[i].n + ' = ' + num(x); }).join('$, $') + '$'; }
function rule() {
  var a = V[0], b = V[1], up = low.at.map(function (x, i) { return x === V[i].hi; });
  if ([low, high].some(function (e) { return e.at.some(function (x, i) { return x !== V[i].lo && x !== V[i].hi; }); })) return 'найменше — ' + when(low.at) + ', найбільше — ' + when(high.at);
  if (!b) return 'меншому $' + a.n + '$ — ' + (up[0] ? 'більше' : 'менше') + ' значення';
  if (low.at.some(function (x, i) { return x === high.at[i]; })) return 'знаки різні — перевіряємо всі кути';
  return (up[0] === up[1] ? 'однойменні' : 'протилежні') + ' межі: менше $' + a.n + '$ з ' + (up[0] === up[1] ? 'меншим' : 'більшим') + ' $' + b.n + '$';
}
var told = rule(), answer = '$' + num(low.v) + (low.in ? ' ≤ ' : ' < ') + f.text + (high.in ? ' ≤ ' : ' < ') + num(high.v) + '$';

/** Круглі числа між a і b разом із кінцями — стільки, щоб повзунок ішов плавно. */
function between(a, b) {
  var u = Math.pow(10, Math.floor(Math.log((b - a) / 40) / Math.LN10)), L = [a];
  u *= [1, 2, 5, 10].filter(function (m) { return m * u >= (b - a) / 40 - 1e-12; })[0];
  for (var n = Math.floor(a / u + 1e-6) + 1; n * u < b - 1e-6 * u; n++) L.push(Math.round(n * u * 1e9) / 1e9);
  return L.concat(b);
}
var two = V.length === 2, K = two ? between(low.v, high.v) : between(V[0].lo, V[0].hi);
function shown(i) { return i && i < K.length - 1 ? S.num(K[i]) : num(K[i]); }

/* ---------- Дві літери: прямокутник ---------- */

var DOWN = /\//.test(num(V[0].lo) + num(V[0].hi)) ? -4.4 : -2.8;           // під віссю — місце на числа, а на дроби — більше

function put(at) { return at.map(function (x, i) { return SIDE * (x - V[i].lo) / (V[i].hi - V[i].lo); }); }
function room() {
  var a = V[0], b = V[1], w = -0.9, d = Math.max(-2.2, DOWN + 0.9);
  S.rect(0, 0, SIDE, SIDE, { color: '#EDEBFD', edges: false });
  [[[0, 0], [0, SIDE], a.il], [[SIDE, 0], [SIDE, SIDE], a.ih], [[0, 0], [SIDE, 0], b.il], [[0, SIDE], [SIDE, SIDE], b.ih]].forEach(function (s) { S.line(s[0], s[1], { color: C.violet, width: 2.4, dashed: !s[2] }); });
  S.vector([-1.4, d], [SIDE + 1.2, d], { color: '#8E8BAD', width: 1.8 });
  S.vector([w, d - 0.5], [w, SIDE + 1.2], { color: '#8E8BAD', width: 1.8 });
  S.label('$' + a.n + '$', [SIDE + 1.1, d], { at: 'n', size: 19 });
  S.label('$' + b.n + '$', [w, SIDE + 1.1], { at: 'w', size: 19 });
  [0, SIDE].forEach(function (t) {
    S.line([t, d], [t, 0], { color: '#8E8BAD', width: 1.4, dashed: true });
    S.line([w, t], [0, t], { color: '#8E8BAD', width: 1.4, dashed: true });
    S.label('$' + num(t ? a.hi : a.lo) + '$', [t, d], { at: 's', size: 17 });
    S.label('$' + num(t ? b.hi : b.lo) + '$', [w, t], { at: 'w', size: 17 });
  });
}
/** Лінія, на якій вираз дорівнює k: у прямокутнику — товста, далі — пунктир. */
function level(i) {
  var w = S.window(), far = 0.7;
  var L = S.trace(function (u, v) { return f(V[0].lo + (V[0].hi - V[0].lo) * u / SIDE, V[1].lo + (V[1].hi - V[1].lo) * v / SIDE) - K[i]; }, { x0: -far, x1: SIDE + far, y0: -far, y1: SIDE + far, sx: 2 * w.sx, sy: 2 * w.sy });
  function inner(q) { return Math.min(q[0], q[1]) >= -0.02 && Math.max(q[0], q[1]) <= SIDE + 0.02; }
  L.forEach(function (P) {
    S.polyline(P, { color: C.blue, width: 1.8, dashed: true });
    S.segments([].concat.apply([], P.slice(1).map(function (q, n) { return inner(q) && inner(P[n]) ? [P[n], q] : []; })), { color: C.blue, width: 4 });
  });
  return '$' + f.text + ' = ' + shown(i) + '$';
}
/** Кут прямокутника: точка й обчислення в ньому, а коли на дроби тісно — саме число. */
function corner(e) {
  var q = put(e.at), text = filled(e.at) + ' = ' + num(e.v), tight = /\//.test(text) && S.window().sy < 27;
  S.point(q, { color: GREEN, r: 7, open: !e.in });
  S.label('$' + (tight ? num(e.v) : text) + '$', q, { color: GREEN, size: 18, dir: [0, q[1] > SIDE / 2 ? -1 : 1], gap: 11 });
}
function plane(i) {
  var end = i ? i === K.length - 1 && high : low;
  room();
  var name = level(i);
  if (!end) S.label(/\//.test(f.text) ? '$' + shown(i) + '$' : name, [SIDE / 2, SIDE / 2], { color: C.blue, size: 18, dir: [1, 0], gap: 9 });
  [low, high].forEach(corner);
  return end ? name + ' лише в куті, ' + (end.in ? 'і кут входить' : 'а кут не входить') : told;
}

/* ---------- Одна літера: з відрізка на відрізок ---------- */

function strip(i) {
  var r = V[0], x = K[i], v = f(x), up = 1.4;
  function top(t) { return [SIDE * (t - r.lo) / (r.hi - r.lo), up]; }
  function low2(t) { return [SIDE * (t - low.v) / (high.v - low.v), -up]; }
  [up, -up].forEach(function (y) { S.line([-0.9, y], [SIDE + 0.9, y], { color: '#8E8BAD', width: 1.8 }); });
  S.line([0, up], [SIDE, up], { color: C.violet, width: 5 }); S.line([0, -up], [SIDE, -up], { color: GREEN, width: 5 });
  [[r.lo, r.il], [r.hi, r.ih]].forEach(function (e, k) {
    S.line(top(e[0]), low2(f(e[0])), { color: '#8E8BAD', width: 1.8, dashed: true });
    S.point(top(e[0]), { color: C.violet, r: 7, open: !e[1] });
    S.label('$' + num(e[0]) + '$', top(e[0]), { at: k ? 'se' : 'sw', size: 18, color: C.violet });
  });
  [low, high].forEach(function (e, k) {
    S.point(low2(e.v), { color: GREEN, r: 7, open: !e.in });
    S.label('$' + num(e.v) + '$', low2(e.v), { at: k ? 'ne' : 'nw', size: 18, color: GREEN });
  });
  S.vector(top(x), low2(v), { color: C.blue, width: 3 });
  S.label('$' + r.n + ' = ' + shown(i) + '$', top(x), { at: 'n', size: 19, color: C.blue, gap: 11 });
  S.label('$' + f.text + ' = ' + num(v) + '$', low2(v), { at: 's', size: 19, color: C.blue, gap: 11 });
  return told;
}

S.view2d(two ? { x: [-1.9, SIDE + 1.6], y: [DOWN, SIDE + 1.4], fit: true, stretch: true, pad: [14, 12, 14] } : { x: [-1.1, SIDE + 1.1], y: [frac ? -3.6 : -2.4, 2.3], fit: true, stretch: true });
S.param('i', { min: 0, max: K.length - 1, step: 1, value: Math.floor((K.length - 1) / 2), label: '$' + (two ? f.text : V[0].n) + '$', show: function (i) { return '$' + shown(i) + '$'; } });
S.build(function (p) { S.caption((two ? plane : strip)(p.i) + '\n' + answer); });
