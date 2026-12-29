// Проміжки на прямій
// Умови через «і» — спільне, через «або» — усе разом, «у» — чи лежить перша в другій. «цілі» лічить цілі, літера-параметр їде повзунком.
// Запис: цілі, x>=7 і x<a, a=10.5
// Слова: .+
var C = S.colors, INKS = [[C.violet, C.violet], [C.blue, C.blue], [C.amber, '#8A5A10'], ['#B0307A', '#B0307A'], ['#0B7285', '#0B7285']], DARK = '#0B8A4F', RED = '#C2343A', SIGN = /[<>=≤≥≠]/;
var given = String(ARGS._ || 'x>=1/2 і x<=5'), whole = /(^|[\s,;])цілі(?=$|[\s,;])/.test(given), text = given.replace(/(^|[\s,;])цілі(?=$|[\s,;])/, ' ').replace(/^[\s,;]+|[\s,;]+$/g, '');
var exactly = /\d\s*\/\s*\d/.test(text) && !/\d[.,]\d/.test(text);
function num(v) { return v === Infinity ? '+∞' : S.num(v, exactly); }
function unread(s) { throw new Error('Не прочитав «' + s + '». Напишіть, наприклад, «x>=1/2 і x<=5», «x<=-2 або x=1» чи «(1; 3] ∪ [5; 7)»'); }

/* ---------- Запис → дерево умов ---------- */

/** Поділити там, де re, але не в дужках. */
function cut(s, re) {
  for (var out = [''], depth = 0, i = 0; i < s.length; i++) {
    var c = s.charAt(i), m = !depth && re.exec(s.slice(i));
    if (m) { out.push(''); i += m[0].length - 1; continue; }
    depth += '([{'.indexOf(c) >= 0 ? 1 : ')]}'.indexOf(c) >= 0 ? -1 : 0;
    if (depth < 0) return null;
    out[out.length - 1] += c;
  }
  return depth ? null : out;
}
var OR = /^(?:∪|\s(?:або|или|or)(?=\s))/, AND = /^(?:∩|;|,(?=\s)|\s(?:і|й|та|and)(?=\s))/, atoms = [];
function tree(s) {
  s = s.trim();
  var L = cut(s, OR) || unread(s), or = L.length > 1, inner = /^\((.*)\)$/.exec(s);
  if (!or) L = cut(s, AND);
  if (L.length > 1) return { or: or, kids: L.map(tree) };
  if (inner && SIGN.test(s) && cut(inner[1], /^$/)) return tree(inner[1]);
  atoms.push(atom(s));
  return atoms[atoms.length - 1];
}
/** Умова: ends — сторони нерівності чи кінці проміжка (E — вираз; ∞ його не має), ops — знаки між ними, m — дужки проміжка. */
function atom(s) {
  var m = /^([(\[])([^;]+);([^;]+)([)\]])$/.exec(s), P = Plot.parts(s), ends = (m ? m.slice(2, 4) : P.map(function (r) { return r.s; })).map(function (t) {
    return { s: t.trim(), E: /∞|^\s*[-+−]?\s*(?:inf|oo)/.test(t) ? null : Plot.expr(t) };
  });
  var clear = (m || P.length > 1) && ends.every(function (e) { return m && !e.E || e.E && !e.E.err; });
  if (!clear && !Spans.read(s)) unread(s);
  return { s: s, m: m, ends: ends, ops: P.slice(1).map(function (r) { return r.op; }), vars: clear ? ends.reduce(function (L, e) { return L.concat(e.E ? e.E.vars : []); }, []) : [],
    label: clear && !m ? ends.map(function (e, i) { return (i ? ' ' + Plot.sign(P[i].op) + ' ' : '') + Plot.show(e.E.tree); }).join('') : s.replace(/inf|oo/g, '∞') };
}
var halves = text.split(/\sу\s/), rows, inside = halves.length > 1, T;
if (halves.length > 2) throw new Error('«у» питає про рівно дві множини: «x>5 у x>2»');
T = halves.map(tree);
rows = inside ? T : atoms;
if (rows.length > 5) throw new Error('на прямій вистачить місця для пʼяти умов, а тут ' + rows.length);

var letters = atoms.reduce(function (L, q) { return L.concat(q.vars); }, []).filter(function (v, i, L) { return L.indexOf(v) === i; });
var x = letters.indexOf('x') >= 0 || !letters.length || atoms.every(function (q) { return q.m; }) ? 'x' : letters.filter(function (v) { return typeof ARGS[v] !== 'number'; })[0] || letters[0];
var extra = letters.filter(function (v) { return v !== x; }), a = extra[0];
if (extra.length > 1) throw new Error('літера-параметр може бути лише одна, а тут ' + extra.join(', '));
if (a && x !== 'x' && typeof ARGS[a] !== 'number') throw new Error('додайте число для літери-параметра, наприклад ' + a + '=5');

/* ---------- Дерево → множина чисел ---------- */

function env(t, v) { var e = {}; e[a] = t; e[x] = v; return e; }
var OK = { '<': function (d) { return d < 0; }, '>': function (d) { return d > 0; }, '<=': function (d) { return d <= 0; }, '>=': function (d) { return d >= 0; }, '=': function (d) { return !d; }, '!=': function (d) { return !!d; } };
/** Нерівність, яку ще не розвʼязано: межі — нулі різниці сторін і ОДЗ, а між ними досить проби. */
function solved(q, t) {
  var F = q.ops.map(function (op, i) { return { op: op, f: function (v) { return q.ends[i].E.f(env(t, v)) - q.ends[i + 1].E.f(env(t, v)); } }; });
  F = F.concat(Relation.read(q.s).dom.map(function (c) { var f = Plot.code({ op: '-', a: c.a, b: c.b }); return { op: c.op, f: function (v) { return f(env(t, v)); } }; }));
  function has(v) { return F.every(function (c) { var d = c.f(v); return isFinite(d) && OK[c.op](Math.abs(d) < 1e-9 ? 0 : d); }); }
  var E = F.reduce(function (L, c) { return L.concat(S.zeros(c.f, -60, 60), S.zeros(c.f, -1000, 1000)); }, []), at = [];
  for (var v = -60.03; v < 60; v += 0.1) {
    if (has(v) === has(v + 0.1)) continue;
    for (var l = v, r = v + 0.1, k = 0; k < 50; k++) { var m = (l + r) / 2; if (has(m) === has(l)) l = m; else r = m; }
    if (E.every(function (z) { return Math.abs(z - r) > 1e-6; })) at.push(Math.round(r * 27720) / 27720);
  }
  return Spans.of(E.concat(at), has);
}
function lone(e) { return e.s.replace(/х/i, 'x') === x; }
function part(q, t) {
  var moving = q.vars.some(function (v) { return v !== x; }), M = moving ? null : Spans.read(q.s);
  if (M && (q.m || !M.v || M.v === x)) return M;
  if (!q.m && (q.ends.filter(lone).length !== 1 || q.ends.some(function (e) { return !lone(e) && e.E.vars.indexOf(x) >= 0; }))) return solved(q, t);
  var N = q.ends.map(function (e) { return e.E && !lone(e) ? e.E.f(env(t)).toFixed(12) : e.s; });
  return (N.indexOf('NaN') < 0 && Spans.read(q.m ? q.m[1] + N[0] + ';' + N[1] + q.m[4] : N.map(function (s, i) { return (i ? q.ops[i - 1] : '') + s; }).join(''))) || Spans.read('∅');
}
function set(n, t) {
  if (!n.kids) return n.M && n.t === t ? n.M : (n.t = t, n.M = part(n, t));
  var L = n.kids.map(function (k) { return set(k, t); });
  return Spans.of([].concat.apply([], L.map(function (M) { return M.at; })), function (v) { return (n.or ? L.some : L.every).call(L, function (M) { return Spans.has(M, v); }); });
}
function minus(A, B) { return Spans.of(A.at.concat(B.at), function (v) { return Spans.has(A, v) && !Spans.has(B, v); }); }

/* ---------- Слова ---------- */

function show(M) {
  return Spans.parts(M).map(function (p) { return p.a === p.b ? '{' + num(p.a) + '}' : (p.ia ? '[' : '(') + num(p.a) + '; ' + num(p.b) + (p.ib ? ']' : ')'); }).join(' ∪ ') || '∅';
}
function name(M) {
  var L = Spans.parts(M), p = L[0];
  if (Spans.all(M)) return ' — усі числа';
  if (L.length !== 1) return '';
  if (p.a === p.b) return ' — одне число';
  if (!isFinite(p.b - p.a)) return p.ia || p.ib ? ' — промінь' : ' — відкритий промінь';
  return p.ia && p.ib ? ' — відрізок' : !p.ia && !p.ib ? ' — відкритий відрізок' : ' — відрізок, відкритий ' + (p.ia ? 'справа' : 'зліва');
}
/** Той самий проміжок нерівністю: 1/2 ≤ x ≤ 5. */
function chain(M) {
  var L = Spans.parts(M), p = L[0];
  if (L.length !== 1 || p.a === p.b || Spans.all(M)) return '';
  if (p.a === -Infinity || p.b === Infinity) return x + (p.b === Infinity ? (p.ia ? ' ≥ ' : ' > ') + num(p.a) : (p.ib ? ' ≤ ' : ' < ') + num(p.b));
  return num(p.a) + (p.ia ? ' ≤ ' : ' < ') + x + (p.ib ? ' ≤ ' : ' < ') + num(p.b);
}
/** Цілі числа частини p: [найменше, найбільше]. */
function ends(p) { return [p.ia ? Math.ceil(p.a - 1e-9) : Math.floor(p.a + 1e-9) + 1, p.ib ? Math.floor(p.b + 1e-9) : Math.ceil(p.b - 1e-9) - 1]; }
function integers(M, from, to) {
  return Spans.parts(M).reduce(function (L, p) { for (var e = ends(p), n = Math.max(e[0], from); n <= Math.min(e[1], to); n++) L.push(n); return L; }, []);
}
function counted(M) {
  var L = Spans.parts(M), first = L[0], last = L[L.length - 1], N;
  if (!first) return '';
  if (first.a === -Infinity || last.b === Infinity) return first.a > -Infinity ? 'найменше ціле — $' + num(ends(first)[0]) + '$' : last.b < Infinity ? 'найбільше ціле — $' + num(ends(last)[1]) + '$' : 'цілих безліч';
  N = integers(M, -1e5, 1e5).map(num);
  return N.length ? 'цілих — $' + N.length + '$: $' + (N.length > 8 ? N.slice(0, 2).concat('…', N.slice(-1)) : N).join('; ') + '$' : 'цілих чисел немає';
}
function told(M, t) {
  var lead = a ? '$' + a + ' = ' + num(t) + '$: ' : '', L = Spans.parts(M), one = !T[0].kids, both = !one && !T[0].or, flat = both && T[0].kids.every(function (k) { return !k.kids; });
  if (!L.length) return (lead ? lead + (both ? 'спільних чисел' : 'розвʼязків') : both ? 'Спільних чисел' : 'Розвʼязків') + ' немає: $∅$';
  var word = lead || (one ? '' : flat ? 'Спільне: ' : atoms.length === T[0].kids.length ? 'Разом: ' : 'Відповідь: '), more = chain(M);
  if (whole) return word + '$' + show(M) + '$\n' + counted(M);
  if (a) return word + '$' + show(M) + '$' + (L.length === 1 && L[0].b - L[0].a > 0 && isFinite(L[0].b - L[0].a) ? '\nдовжина $' + num(L[0].b - L[0].a) + '$' : '');
  return word + '$' + show(M) + '$' + name(M) + (more && more !== atoms[0].label ? '\nтобто $' + more + '$' : '');
}
/** Найпростіше число множини: ціле, ближче до нуля; цілих немає — середина першої частини. */
function sample(M) {
  var N = integers(M, -1000, 1000).sort(function (u, v) { return Math.abs(u) - Math.abs(v) || v - u; }), p = Spans.parts(M)[0];
  return N.length ? N[0] : p.a === p.b ? p.a : (p.a + p.b) / 2;
}
function verdict(A, B, out, t) {
  var yes = Spans.none(out), said = !yes ? '$' + num(sample(out)) + '$ підходить першій, другій — ні' : Spans.none(A) ? 'порожня множина — в будь-якій' : Spans.same(A, B) ? 'множини рівні' : 'друга умова — наслідок першої';
  return (a ? '$' + a + ' = ' + num(t) + '$: ' + (yes ? 'так, ' : 'ні, ') : yes ? 'Так: ' : 'Ні: ') + said + '\n$' + show(A) + '$ ' + (yes ? '' : 'не ') + 'лежить у $' + show(B) + '$';
}

/* ---------- Повзунок і вікно ---------- */

/** Особливі значення параметра: межі двох умов збіглися. */
function special() {
  var F = [].concat.apply([], atoms.map(function (q) { return q.ends.filter(function (e) { return e.E && e.E.vars.indexOf(x) < 0; }).map(function (e) { return function (t) { return e.E.f(env(t)); }; }); })), out = [];
  F.forEach(function (f, i) {
    F.slice(i + 1).forEach(function (g) {
      function d(t) { return f(t) - g(t); }
      if ([0.37, 1.73, 5.1].some(function (t) { return Math.abs(d(t) - d(0.11)) > 1e-9; })) out = out.concat(S.zeros(d, -100, 100));
    });
  });
  return out;
}
var marks = a ? special() : [], start = typeof ARGS[a] === 'number' ? ARGS[a] : 0, reach = marks.concat(start), from = Math.floor(Math.min.apply(null, reach) - 2), to = Math.ceil(Math.max.apply(null, reach) + 2);
var by = [0.1, 0.25, 0.5, 1, 2].filter(function (k) { return (to - from) / k <= 90; })[0] || 5, stops = [];
for (var k = Math.round(from / by); k * by <= to + 1e-9; k++) stops.push(Math.round(k * by * 100) / 100);
// особливе значення — кілька зупинок поспіль: так у нього легко влучити
stops = stops.concat(start, marks, marks, marks).sort(function (u, v) { return u - v; }).filter(function (t, i, L) { return Math.abs(t - L[i - 1]) > 1e-9 || !i || marks.some(function (m) { return Math.abs(m - t) < 1e-9; }); });

function borders(t) { return rows.reduce(function (L, n) { return L.concat(set(n, t).at); }, []); }
var core = [].concat.apply([], reach.map(borders)), wide = 6 + 2 * Math.max.apply(null, core.map(Math.abs).concat(0));
if (a) core = core.concat(borders(from), borders(to)).filter(function (v) { return Math.abs(v) <= wide; });
if (!core.length) core = [0];
var lo = Math.min.apply(null, core), hi = Math.max.apply(null, core), pad = Math.max(hi > lo ? (a ? 0.15 : 0.4) * (hi - lo) : 3, whole ? 1.5 : 0);
S.view2d({ x: [lo - pad, hi + pad], y: [0, 1], stretch: true, fit: true, pad: [14, 8, 6] });
if (a) S.param('i', { min: 0, max: stops.length - 1, step: 1, value: stops.indexOf(start), label: '$' + a + '$', show: function (i) { return '$' + num(stops[i]) + '$'; } });

/* ---------- Креслення ---------- */

function points(M, y, r, color, w) { M.at.forEach(function (v, i) { if (v >= w.x0 && v <= w.x1) S.point([v, y], { r: r, open: !M.on[i], color: color }); }); }
/** Видимі частини множини: [ліворуч, праворуч], не ширші за вікно. */
function seen(M, w) {
  return Spans.parts(M).map(function (p) { return [Math.max(p.a, w.x0), Math.min(p.b, w.x1)]; }).filter(function (p) { return p[0] <= p[1]; });
}
function bar(M, y, color, width, w) { seen(M, w).forEach(function (p) { if (p[0] < p[1]) S.line([p[0], y], [p[1], y], { color: color, width: width }); }); }
/** Запис умови рядка n, а рухому межу — ще й числом: x > 3a − 1 = 2. */
function written(n, t) {
  if (n.kids) return n.kids.map(function (k) { return k.kids ? '(' + written(k, t).replace(/\$/g, '') + ')' : k.label; }).join(n.or ? '$ або $' : '$ і $');
  var last = n.ends[1], moves = !n.m && n.ends.length === 2 && lone(n.ends[0]) && !lone(last) && last.E.vars.length && last.s !== a;
  return n.label + (moves ? ' = ' + num(last.E.f(env(t))) : '');
}
/** Напис умови рядка i — там, де над її лінією найширше: між пунктирами від верхніх рядків. */
function label(i, M, y, color, t, w) {
  var cuts = rows.slice(0, i).reduce(function (L, n) { return L.concat(set(n, t).at); }, []).filter(function (v) { return v > w.x0 && v < w.x1; }).concat(w.x0, w.x1).sort(function (u, v) { return u - v; }), best = [0, 0];
  seen(M, w).forEach(function (p) {
    cuts.slice(1).forEach(function (r, k) { var l = Math.max(p[0], cuts[k]); r = Math.min(p[1], r); if (r - l > best[1] - best[0]) best = [l, r]; });
  });
  if (best[0] === best[1]) best = seen(M, w)[0] || [w.x0, w.x1];
  S.label('$' + written(rows[i], t) + '$' + (Spans.none(M) ? ' — немає' : ''), [(best[0] + best[1]) / 2, y], { at: 'n', gap: 5, size: w.sy < 210 ? 16 : 19, color: color });
}
/** Рядок умови на висоті y: лінія, кінці й пунктир від них до осі. */
function row(n, i, y, axis, t, w) {
  var M = set(n, t), c = INKS[i];
  M.at.forEach(function (v) { if (v >= w.x0 && v <= w.x1) S.line([v, y], [v, axis], { color: c[0], width: 1.4, dashed: true }); });
  bar(M, y, c[0], 4, w);
  points(M, y, 6, c[0], w);
  label(i, M, y, c[1], t, w);
}
/** Числа під віссю: межі й цілі розвʼязки. */
function numbers(M, t, y, w) {
  var all = borders(t).filter(function (v, i, L) { return L.slice(0, i).every(function (u) { return Math.abs(u - v) > 1e-9; }) && v >= w.x0 && v <= w.x1; });
  all.forEach(function (v) { S.label('$' + num(v) + '$', [v, y], { at: 's', gap: 9, size: 17 }); });
  if (!whole) return;
  integers(M, Math.ceil(w.x0), Math.floor(w.x1)).forEach(function (n) {
    if (w.sx < 8) return;
    S.point([n, y], { r: 5, color: C.green });
    if (w.sx >= 22) S.label('$' + num(n) + '$', [n, y], { at: 's', gap: 9, size: 17, soft: true, color: DARK });
  });
}
S.build(function (p) {
  var t = a ? stops[p.i] : 0, w = S.window(), px = 1 / w.sy, one = rows.length < 2, A = set(T[0], t), B = inside && set(T[1], t), out = inside ? minus(A, B) : Spans.read('∅'), M = inside ? minus(A, out) : A;
  var tall = /\//.test(written(rows[0], t)) ? 46 : 30, low = (borders(t).some(function (v) { return /\//.test(num(v)); }) ? 50 : 32) * px, gap = Math.min(78 * px, (1 - low - tall * px) / rows.length), y = low + (1 - low - tall * px - gap * rows.length) / 2;
  seen(M, w).forEach(function (q) { if (q[0] < q[1]) S.rect(q[0], y, q[1] - q[0], gap * rows.length, { color: '#E3F7EC', edges: false }); });
  if (!one) rows.forEach(function (n, i) { row(n, i, y + gap * (rows.length - i), y, t, w); });
  S.vector([w.x0, y], [w.x1 - 3 / w.sx, y], { color: C.ink, width: 2 });
  bar(M, one ? y + gap : y, C.green, 6, w); bar(out, y, C.red, 6, w);
  if (one) label(0, M, y + gap, DARK, t, w);
  S.vector([w.x1 - 24 / w.sx, y], [w.x1 - 3 / w.sx, y], { color: C.ink, width: 2 });
  points(M, y, 7, C.green, w); points(out, y, 7, C.red, w);
  numbers(M, t, y, w);
  S.caption(inside ? verdict(A, B, out, t) : told(M, t));
});
