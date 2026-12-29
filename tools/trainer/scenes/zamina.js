// Заміна змінної
// t = g(x): корені рівняння на t — горизонтальні рівні, а x шукаємо там, де рівень перетинає графік.
// Запис: x^2 | t^2-13t+36
var C = S.colors, INK = { lack: '#C2343A', root: '#0B8A4F' }, LEVEL = [C.blue, C.amber, C.violet], LEVEL_INK = [C.blue, '#8A5A10', C.violet];
var given = String(ARGS._ || 'x^2 | t^2-13t+36').split('|').map(function (s) { return s.trim(); });
if (!given[1]) throw new Error('після риски потрібне рівняння на t: @zamina x^2 | t^2-13t+36');
var g = S.fn(given[0]), sides = given[1].split('=').map(S.fn), letters = sides.reduce(function (all, f) { return all.concat(f.vars); }, []);
if (g.vars.join() !== 'x') throw new Error('до риски — вираз, у якому є лише x');
if (!letters.length || letters.some(function (v) { return v !== letters[0]; })) throw new Error('після риски — рівняння з однією літерою, t');
function gap(t) { var env = {}; env[letters[0]] = t; return sides[0](env) - (sides[1] ? sides[1](env) : 0); }
function num(v) { return S.num(v, true); }

function distinct(list) { return list.sort(function (a, b) { return a - b; }).filter(function (v, i, all) { return !i || v - all[i - 1] > 1e-6 * (1 + Math.abs(v)); }); }
/** Нулі f: шукаємо зблизька й дедалі далі. */
function zeros(f) { return distinct([].concat.apply([], [10, 100, 1000].map(function (r) { return S.zeros(f, -r, r); }))); }
/** Край області визначення між yes (графік є) і no (немає). */
function edge(yes, no) {
  for (var k = 0; k < 40; k++) { var m = (yes + no) / 2; if (isNaN(g(m))) no = m; else yes = m; }
  return yes;
}
/** Де графік повертає (вершина) або починається (край √): без цих місць не видно, чому рівень його минає. */
function turns() {
  for (var out = [], h = 0.05, x = -100.013; x < 100; x += h) {      // не на круглих числах: там бувають розриви
    var a = g(x - h), b = g(x), c = g(x + h), lo = x - h, hi = x + h;
    if (isNaN(a) !== isNaN(b)) out.push(edge(isNaN(a) ? x : lo, isNaN(a) ? lo : x));
    if (!((b - a) * (c - b) <= 0 && a !== b)) continue;
    for (var k = 0, s = b > a ? 1 : -1; k < 60; k++) { var u = (2 * lo + hi) / 3, v = (lo + 2 * hi) / 3; if (s * g(u) > s * g(v)) hi = v; else lo = u; }
    if (Math.abs(g(lo)) < 2 * (1 + Math.abs(a) + Math.abs(c)) && Math.abs(g(lo + 1e-5) - g(lo - 1e-5)) < 1e-3) out.push(lo);
  }
  return out.map(function (v) { return Math.round(v * 1e6) / 1e6; });
}
var T = zeros(gap), at = T.map(function (t) { return zeros(function (x) { return g(x) - t; }); }), all = distinct([].concat.apply([], at));

/** Вікно: рівні, перетини, обидві осі й вершини графіка — усі, лише коли котрийсь рівень його минає. */
function room() {
  var full = at.every(function (L) { return L.length; }), X = all.concat(turns().filter(function (x) { return !full || (x > all[0] && x < all[all.length - 1]); }), 0), x0 = Math.min.apply(null, X), x1 = Math.max.apply(null, X), pad = 0.3 * (x1 - x0) || 1, V = [];
  for (var i = 0; i <= 60; i++) V.push(g(x0 - pad + (x1 - x0 + 2 * pad) * i / 60));
  V = V.filter(isFinite).sort(function (a, b) { return a - b; });
  var Y = T.concat(X.map(g).filter(isFinite), 0, V[Math.floor(V.length / 4)], V[Math.floor(3 * V.length / 4)]), y0 = Math.min.apply(null, Y), y1 = Math.max.apply(null, Y), air = 0.14 * (y1 - y0);
  return { x: [x0 - pad, x1 + pad], y: [y0 - 1.2 * air, y1 + air], pad: [6, 22, T.length > 1 && T[0] === y0 ? 40 : 14] };
}
S.view2d(Object.assign(room(), { fit: true, stretch: true }));
function name(i) { return T.length > 1 ? 't_' + (i + 1) : 't'; }
if (T.length) S.steps(['корені для $t$'].concat(T.map(function (t, i) { return 'рівень $' + name(i) + '$'; }), 'відповідь'));

var MANY = ['спільних точок немає', 'одна спільна точка', 'дві спільні точки', 'три спільні точки', 'чотири спільні точки'];
function roots(L, sep, head) { return L.map(function (x) { return '$' + head + num(x) + '$'; }).join(sep); }
function told(k) {
  if (!T.length || !k) return '$t = ' + g.text + '$: $' + sides[0].text + ' = ' + (sides[1] ? sides[1].text : 0) + '$\n' + (T.length ? T.map(function (t, i) { return '$' + name(i) + ' = ' + num(t) + '$'; }).join(', ') : 'коренів для $t$ немає — немає й для $x$');
  if (k > T.length) return all.length ? 'Відповідь: ' + roots(all, '; ', '') : 'Жоден рівень не перетинає графіка\nкоренів немає';
  var L = at[k - 1];
  return '$' + g.text + ' = ' + num(T[k - 1]) + '$ — ' + (MANY[L.length] || 'спільних точок: ' + L.length) + '\n' + (L.length ? roots(L, ' або ', 'x = ') : '$' + name(k - 1) + '$ не дає жодного $x$');
}

/** Напис рівня — з того краю вікна, де графік далі; під лінією, коли над нею впритул інший рівень.
    У низькому вікні напис, якому тісно, зникає: рівень названо і в підписі вгорі. */
function sign(i) {
  var w = S.window(), t = T[i], lost = !at[i].length, off = [w.x0, w.x1].map(function (x) { return Math.abs(g(x) - t); }), right = off[1] > off[0], under = (T[i + 1] - t) * w.sy < 50;
  S.label('$' + name(i) + ' = ' + num(t) + '$' + (lost ? ' — коренів немає' : ''), [right ? w.x1 - 6 / w.sx : w.x0 + 6 / w.sx, t], { at: (under ? 's' : 'n') + (right ? 'w' : 'e'), color: lost ? INK.lack : LEVEL_INK[i % 3], size: 17, gap: 5, soft: (w.up - w.down) * w.sy < 240 });
}
/** Рівень t = T[i] і його перетини. */
function level(i) {
  var t = T[i], L = at[i], lost = !L.length;
  S.graph(function () { return t; }, { color: lost ? C.red : LEVEL[i % 3], width: 2.6, dashed: lost });
  L.forEach(function (x) {
    S.line([x, t], [x, 0], { color: LEVEL[i % 3], width: 1.8, dashed: true });
    S.point([x, t], { color: LEVEL[i % 3], r: 5 });
    S.point([x, 0], { color: C.green, r: 6 });
    S.label('$' + num(x) + '$', [x, 0], { at: t < 0 ? 'n' : 's', color: INK.root, size: 19, gap: 9 });
  });
}
S.build(function (p) {
  var open = Math.min(p.step, T.length), i;
  for (i = 0; i < open; i++) sign(i);                // раніше за числа на осях: у тісноті зникають вони
  S.coords({ names: ['x', 't'] });
  S.graph(g, { width: 3.4, color: C.ink, label: '$t = ' + g.text + '$' });
  if (!p.step) T.forEach(function (t, i) { S.point([0, t], { color: LEVEL[i % 3], r: 6 }); S.label('$' + name(i) + ' = ' + num(t) + '$', [0, t], { at: 'e', color: LEVEL_INK[i % 3], size: 18, gap: 10 }); });
  for (i = 0; i < open; i++) level(i);
  S.caption(told(p.step));
});
