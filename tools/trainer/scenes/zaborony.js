// Корінь чи заборона
// До риски — корені чисельника, після неї — заборонені значення або умова «дозволено лише x ≥ 0». Літера-параметр їде повзунком.
// Запис: a; 2; b/(2b+1) | 2a; x>=0
var C = S.colors, DARK = '#0B8A4F', RED = '#C2343A', AMBER = '#8A5A10', text = ARGS._ || '-2; 2 | -2', exactly = /\d\s*\/\s*\d/.test(text);
function num(v) { return S.num(v, exactly); }
/** «a; 2» → [{ s: запис, f(t) — число для значення параметра t, vars }]. */
function items(side) {
  return (side || '').split(/;|,\s/).map(function (s) { return s.trim().replace(/^x\s*(?:=|!=|≠)\s*/, ''); }).filter(Boolean).map(function (s) {
    if (/[<>≤≥]/.test(s)) return { rule: s, vars: Plot.parts(s).reduce(function (L, r) { return L.concat(Plot.expr(r.s).vars); }, []).filter(function (v) { return v !== 'x'; }) };
    var E = Plot.expr(s);
    if (E.vars.indexOf('x') >= 0) throw new Error('до риски й після неї пишемо самі корені, а не вирази з x: «-2; 2 | -2»');
    return { s: Plot.show(E.tree), src: s, vars: E.vars, f: function (t) { var env = {}, r; env[E.vars[0]] = t; r = E.f(env); return Math.abs(r) < 1e-12 ? 0 : r; } };
  });
}
var sides = text.split(/\s\|\s/), roots = items(sides[0]), right = items(sides[1]), forbidden = right.filter(function (i) { return i.f; }), rules = right.filter(function (i) { return i.rule; });
var letters = roots.concat(right).reduce(function (L, i) { return L.concat(i.vars); }, []).filter(function (v, i, L) { return L.indexOf(v) === i; }), a = letters[0];
if (letters.length > 1) throw new Error('літера-параметр може бути лише одна, а тут ' + letters.join(', '));
if (!roots.length) throw new Error('до риски потрібен хоч один корінь: «-2; 2 | -2»');

function filled(s, t) { var env = {}; env[a] = t; return Plot.parts(s).map(function (r) { return (r.op ? ' ' + Plot.sign(r.op) + ' ' : '') + S.put(r.s, env); }).join(''); }
/** Дозволена множина для t: усі умови разом. */
function permitted(t) { return rules.map(function (r) { return Spans.read(filled(r.rule, t)); }).filter(Boolean); }
function near(x, y) { return Math.abs(x - y) < 1e-9 * (1 + Math.abs(x)); }
/** Однакові числа — разом: [{ x, s: ['a', '2'] }] за зростанням. */
function merged(list, t) {
  return list.reduce(function (out, i) {
    var x = i.f(t), twin = out.filter(function (q) { return near(q.x, x); })[0];
    if (twin) twin.s.push(i.s); else if (isFinite(x)) out.push({ x: x, s: [i.s] });
    return out;
  }, []).sort(function (p, q) { return p.x - q.x; });
}
/** Що буде для значення параметра t. */
function solve(t) {
  var F = merged(forbidden, t), OK = permitted(t), R = merged(roots, t);
  R.forEach(function (r) { r.out = F.some(function (f) { return near(f.x, r.x); }) || OK.some(function (M) { return !Spans.has(M, r.x); }); });
  return { F: F, OK: OK, R: R, left: R.filter(function (r) { return !r.out; }), gone: R.filter(function (r) { return r.out; }), lost: roots.filter(function (i) { return !isFinite(i.f(t)); }) };
}

/* Особливі значення параметра: два корені збіглись, корінь став забороненим або зник. */
function special() {
  var ends = [].concat.apply([], rules.map(function (r) { return Plot.parts(r.rule).filter(function (q) { return Plot.expr(q.s).vars.indexOf('x') < 0; }).map(function (q) { return items(q.s)[0]; }); }));
  var out = [], moving = roots.concat(forbidden, ends);
  roots.forEach(function (r, i) {
    roots.slice(i + 1).concat(forbidden, ends).forEach(function (q) {
      function d(t) { return r.f(t) - q.f(t); }
      if ([0.37, 1.73, 5.1].some(function (t) { return Math.abs(d(t)) > 1e-9; })) out = out.concat(S.zeros(d, -60, 60));
    });
  });
  moving.filter(function (i) { return i.vars.length; }).forEach(function (i) {
    Relation.read(i.src + ' >= 0').dom.forEach(function (c) { var f = Plot.code({ op: '-', a: c.a, b: c.b }); out = out.concat(S.zeros(function (t) { var env = {}; env[a] = t; return f(env); }, -60, 60)); });
  });
  return out.sort(function (x, y) { return x - y; }).filter(function (x, i, L) { return !i || x - L[i - 1] > 1e-6; });
}
var marks = a ? special() : [];
function plain(t) { return marks.every(function (m) { return !near(m, t); }); }
var start = typeof ARGS[a] === 'number' ? ARGS[a] : [0, 3, 1, -1, 4, 5, 6].filter(plain)[0] || 0;

/* Зупинки повзунка: рівним кроком, а особливе значення — пʼять разів поспіль, щоб у нього легко влучити. */
var reach = marks.concat(start), wing = marks.length ? 1 : 3, from = Math.floor(Math.min.apply(null, reach) - wing), to = Math.ceil(Math.max.apply(null, reach) + wing), by = [0.1, 0.25, 0.5, 1, 2].filter(function (k) { return (to - from) / k <= 90; })[0] || 5, stops = [];
for (var k = Math.round(from / by); k * by <= to + 1e-9; k++) stops.push(Math.round(k * by * 100) / 100);
stops = stops.filter(function (t) { return Math.abs(t - start) > 0.4 * by && marks.every(function (m) { return Math.abs(t - m) > 0.4 * by; }); }).concat(marks.filter(function (m) { return !near(m, start); }), start);
stops = [].concat.apply([], stops.sort(function (x, y) { return x - y; }).map(function (t) { return plain(t) ? [t] : [t, t, t, t, t]; }));

/* Вікно: усе, що стоїть, і те, що їде, — в особливих місцях. Далеке не ловимо: замість нього стрілка. */
var seen = [].concat.apply([], reach.map(function (t) {
  return merged(roots.concat(forbidden), t).map(function (q) { return q.x; }).concat(permitted(t).reduce(function (E, M) { return E.concat(M.at); }, []));
}));
var lo = Math.min.apply(null, seen), hi = Math.max.apply(null, seen), pad = Math.max(1.2, 0.22 * (hi - lo));
S.view2d({ x: [lo - pad, hi + pad], y: [0, 1], stretch: true, fit: true, pad: [22, 8, 8] });
if (a) S.param('i', { min: 0, max: stops.length - 1, step: 1, value: stops.indexOf(start), label: '$' + a + '$', show: function (i) { return '$' + num(stops[i]) + '$'; } });
else S.steps(['чисельник', 'заборонено', 'відповідь']);

function eq(q) { return '$x = ' + num(q.x) + '$'; }
function either(L) { return L.map(eq).join(' або '); }
function cross(x, y, w) {
  var dx = 9 / w.sx, dy = 9 / w.sy;
  [[-dy, dy], [dy, -dy]].forEach(function (d) { S.line([x - dx, y + d[0]], [x + dx, y + d[1]], { color: C.red, width: 4 }); });
}
/** Напис біля точки q: «2a = 4»; точка за краєм вікна — стрілка, де вона. */
function named(q, y, at, color, w) {
  var off = q.x < w.x0 ? -1 : q.x > w.x1 ? 1 : 0, all = q.s.filter(function (s, i) { return s !== num(q.x) && q.s.indexOf(s) === i; }).concat(Plot.expr(q.s[0]).vars.length || a || !off ? num(q.x) : []);
  S.label((off < 0 ? '← ' : '') + '$' + all.join(' = ') + '$' + (off > 0 ? ' →' : ''), [off < 0 ? w.x0 + 8 / w.sx : off ? w.x1 - 8 / w.sx : q.x, y], { at: at, gap: 14, size: 18, color: color });
}
function line(y, w) { S.vector([w.x0, y], [w.x1 - 3 / w.sx, y], { color: C.ink, width: 2 }); }
/** Червоне там, куди умова не пускає. */
function closed(OK, y, w) {
  OK.forEach(function (M) {
    var cuts = [w.x0].concat(M.at, w.x1);
    M.gap.forEach(function (on, i) { if (!on) S.rect(cuts[i], y - 11 / w.sy, cuts[i + 1] - cuts[i], 22 / w.sy, { color: '#FDE8E8', edges: false }); });
    M.at.forEach(function (x, i) { S.line([x, y - 15 / w.sy], [x, y + 15 / w.sy], { color: C.red, width: 3 }); named({ x: x, s: [] }, y, 's', RED, w); });
  });
}
/** Пряма параметра: особливі значення й де ми зараз. */
function track(t, y, w) {
  function at(v) { return S.mix(w.x0 + 30 / w.sx, w.x1 - 40 / w.sx, (v - from) / (to - from)); }
  line(y, w);
  S.label('$' + a + '$', [w.x1 - 10 / w.sx, y], { at: 'n', gap: 6, size: 18 });
  if (marks.length) S.label('особливі $' + a + '$', [w.x0 + 6 / w.sx, y], { at: 'ne', gap: 6, soft: true, color: AMBER });
  marks.forEach(function (m) { S.point([at(m), y], { r: 6, color: C.amber }); S.label('$' + num(m) + '$', [at(m), y], { at: 's', gap: 8, color: AMBER }); });
  S.point([at(t), y], { r: 7, color: C.violet });
}
function draw(K, t, deep) {
  var w = S.window(), y = a ? 0.6 : 0.5;
  if (deep) closed(K.OK, y, w);
  line(y, w);
  S.label('$x$', [w.x1 - 10 / w.sx, y], { at: 'n', gap: 6, size: 18 });
  K.R.forEach(function (r) {
    var out = r.out && deep > 1;
    S.point([r.x, y], { r: out ? 11 : 9, color: out ? '#BFEBD4' : C.green });
    named(r, y, 'n', out ? RED : DARK, w);
  });
  if (deep > 1) K.gone.filter(function (r) { return K.F.every(function (f) { return !near(f.x, r.x); }); }).forEach(function (r) { cross(r.x, y, w); });
  if (deep) K.F.forEach(function (f) { cross(f.x, y, w); named(f, y, 's', RED, w); });
  if (a) track(t, 34 / w.sy, w);
}
/** Два рядки підпису для параметра: відповідь і чому саме така. */
function told(K, t) {
  var fewer = K.gone.length || K.R.length + K.lost.length < roots.length, why = K.gone.map(eq).join(' і ');
  return '$' + a + ' = ' + num(t) + '$: ' + (K.left.length ? (fewer && K.left.length === 1 ? 'лише ' : '') + either(K.left) : 'коренів немає') + '\n' +
    (why ? why + ' заборонено' : K.lost.length ? '$' + K.lost[0].s + '$ не існує' : fewer ? 'корені збіглися' : 'жоден корінь не заборонений');
}
function listed(L) { return '$' + L.map(function (q) { return num(q.x); }).join('$; $') + '$'; }
function step(K, n) {
  if (!n) return 'Чисельник дорівнює $0$: ' + either(K.R);
  if (n === 1) return (K.F.length ? 'Заборонено ' + listed(K.F) + ': знаменник дорівнює $0$' : rules.length ? '' : 'Заборонених значень немає') +
    (rules.length ? (K.F.length ? '\n' : '') + 'Дозволено лише $' + rules.map(function (r) { return filled(r.rule); }).join(', ') + '$' : '');
  return (K.gone.length ? listed(K.gone) + (K.gone.length > 1 ? ' — сторонні корені' : ' — сторонній корінь') : 'Жоден корінь не заборонений') + '\n' + (K.left.length ? 'Відповідь: ' + either(K.left) : 'Коренів немає');
}
S.build(function (p) {
  var t = a ? stops[p.i] : 0, K = solve(t);
  draw(K, t, a ? 2 : p.step);
  S.caption(a ? told(K, t) : step(K, p.step));
});
