// Корені й параметр
// Площина (a; x): корені — суцільні лінії, заборонені значення — червоний пунктир; вертикаль a = … показує, які корені є зараз.
// Запис: x=4; x=-a-1 | x=1-a; x=-1
var C = S.colors, COLOR = [C.violet, C.blue, C.ink], HALF = [ARGS._ || (ARGS.x != null ? String(ARGS.x) : 'x=4; x=-a-1 | x=1-a; x=-1')][0].split('|').map(read), R = HALF[0], F = HALF[1] || [];
function read(s) { return s.split(';').map(function (r) { return r.trim().replace(/^x\s*(?:=|≠|!=)/, ''); }).filter(Boolean).map(function (s) { var f = S.fn(s); f.src = s; return f; }); }
var letters = R.concat(F).reduce(function (all, f) { return all.concat(f.vars); }, []).filter(function (v, i, all) { return all.indexOf(v) === i; }), A = letters[0] || 'a';
if (!R.length) throw new Error('до риски потрібні корені: @oax x=4; x=-a-1 | x=1-a; x=-1');
if (letters.length > 1) throw new Error('параметр — одна літера, а тут ' + letters.join(', '));
function val(f, a) { var env = {}; env[A] = a; return f(env); }
function near(u, v) { return Math.abs(u - v) < 1e-9 * (1 + Math.abs(u)); }

/** Де f = g; однакові всюди — ніде. */
function meet(f, g) {
  if ([0.37, 1.91, 5.13].every(function (a) { return near(val(f, a), val(g, a)); })) return [];
  return S.zeros(function (a) { return val(f, a) - val(g, a); }, -100, 100);
}
/** Знаменники виразу. */
function under(t) { return t && t.a ? (t.op === '/' ? [Plot.code(t.b)] : []).concat(under(t.a), under(t.b)) : []; }
/** Де значення f немає, бо знаменник — нуль. */
function poles(f) { return under(Plot.expr(f.src).tree).reduce(function (all, g) { return all.concat(S.zeros(function (a) { return val(g, a); }, -100, 100)); }, []); }
function distinct(list) { return list.sort(function (u, v) { return u - v; }).filter(function (v, i, all) { return !i || !near(v, all[i - 1]); }); }
var HOLES = [], JOINS = [], GAPS = [];
R.forEach(function (f, i) {
  F.forEach(function (g) { meet(f, g).forEach(function (a) { HOLES.push([a, val(g, a)]); }); });
  R.slice(i + 1).forEach(function (g) { meet(f, g).forEach(function (a) { JOINS.push([a, val(f, a)]); }); });
  GAPS = GAPS.concat(poles(f));
});
var SPECIAL = distinct(HOLES.concat(JOINS).map(function (q) { return q[0]; }).concat(GAPS));

/* Зупинки повзунка: рівні кроки й усі особливі значення — точно. */
var lo = Math.floor(SPECIAL.length ? SPECIAL[0] : 0) - 3, hi = Math.ceil(SPECIAL.length ? SPECIAL[SPECIAL.length - 1] : 0) + 3, step = hi - lo > 24 ? 1 : 0.5, STOPS = SPECIAL.concat(isFinite(ARGS[A]) ? Number(ARGS[A]) : []);
for (var v = lo; v <= hi; v += step) STOPS.push(v);
STOPS = distinct(STOPS);
/** Звідки почати: ціле значення посередині, де все звичайно. */
function usual() {
  var mid = (lo + hi) / 2;
  return STOPS.filter(function (a) { return a % 1 === 0 && SPECIAL.indexOf(a) < 0; }).sort(function (u, v) { return Math.abs(u - mid) - Math.abs(v - mid) || v - u; })[0];
}
var start = isFinite(ARGS[A]) ? Number(ARGS[A]) : usual();
S.param('i', { min: 0, max: STOPS.length - 1, step: 1, value: STOPS.findIndex(function (a) { return near(a, start); }), label: '$' + A + '$', show: function (i) { return S.num(STOPS[i]); } });

/** По висоті — усі лінії, лише біля розриву не до кінця. */
function tall() {
  var V = [];
  R.concat(F).forEach(function (f) { for (var k = 0, L = []; k <= 80; k++) L.push(val(f, lo + (hi - lo) * k / 80)); L = L.filter(isFinite).sort(function (u, v) { return u - v; }); V.push(L[Math.floor(L.length * 0.04)], L[Math.ceil(L.length * 0.96) - 1]); });
  V = V.concat(0, HOLES.concat(JOINS).map(function (q) { return q[1]; })).filter(isFinite);
  var y0 = Math.min.apply(null, V), y1 = Math.max.apply(null, V), air = 0.08 * (y1 - y0) || 1;
  return [y0 - air, y1 + air];
}
S.view2d({ x: [lo, hi], y: tall(), fit: true, stretch: true, pad: [14, 22, 14] });

/** Корені для цього a: [{ v, by: які лінії, bad — заборонено }], різні значення — окремо. */
function now(a) {
  var out = [];
  R.forEach(function (f) {
    var x = val(f, a), same = out.filter(function (r) { return near(r.v, x); })[0];
    if (!(Math.abs(x) < 1e9)) return;
    if (same) same.by.push(f); else out.push({ v: x, by: [f], bad: F.some(function (g) { return near(val(g, a), x); }) });
  });
  return out.sort(function (u, w) { return u.v - w.v; });
}
function why(r) {
  var f = r.by[0], twice = r.by.length > 1;
  if (!r.bad) return twice ? 'корені збіглись' : '';
  return (twice ? 'корені збіглись: $x = ' + S.num(r.v) : '$x = ' + f.text + (f.vars.length ? ' = ' + S.num(r.v) : '')) + '$ — заборонене значення';
}
function told(a, L) {
  var good = L.filter(function (r) { return !r.bad; }), say = L.map(why).concat(R.filter(function (f) { return !(Math.abs(val(f, a)) < 1e9); }).map(function (f) { return '$x = ' + f.text + '$ не існує'; })).filter(Boolean);
  if (!say.length && SPECIAL.length) say = ['особливі $' + A + '$: ' + SPECIAL.map(function (v) { return '$' + S.num(v) + '$'; }).join('; ')];
  return 'Якщо $' + A + ' = ' + S.num(a) + '$, то ' + (good.length ? good.map(function (r) { return '$x = ' + S.num(r.v) + '$'; }).join(' або ') : 'коренів немає') + '\n' + say.join('; ');
}

function field() {
  var w = S.window();
  S.coords({ names: [A, 'x'] });
  GAPS.forEach(function (a) { S.line([a, w.y0], [a, w.y1], { color: C.amber, width: 1.8, dashed: true }); });
  HOLES.concat(JOINS).forEach(function (q) { S.line(q, [q[0], 0], { color: C.amber, width: 1.8, dashed: true }); });
  R.forEach(function (f, i) { S.graph(function (a) { return val(f, a); }, { color: COLOR[i % 3], width: 3.4, label: '$x = ' + f.text + '$' }); });
  F.forEach(function (f) { S.graph(function (a) { return val(f, a); }, { color: C.red, width: 2.6, dashed: true, label: '$x ≠ ' + f.text + '$', labelColor: '#C2343A' }); });
}
S.build(function (p) {
  var a = STOPS[p.i], w = S.window(), L = now(a);
  field();
  S.line([a, w.y0], [a, w.y1], { color: C.ink, width: 2 });
  JOINS.forEach(function (q) { S.point(q, { color: C.amber, r: 5 }); });
  HOLES.forEach(function (q) { S.point(q, { color: C.red, r: 7, open: true }); });
  SPECIAL.forEach(function (v) { S.label('$' + S.num(v) + '$', [v, 0], { at: 's', color: '#8A5A10', size: 18, gap: 7 }); });
  L.forEach(function (r) { if (!r.bad) S.point([a, r.v], { color: C.green, r: 8 }); });
  L.forEach(function (r) { if (!r.bad) S.label('$' + S.num(r.v) + '$', [a, r.v], { at: 'ne', color: '#0B8A4F', size: 19, gap: 10 }); });
  S.caption(told(a, L));
});
