// Таблиця знаків
// Множники, їхні корені й проміжки між ними; без знака порівняння — лише знаки. Літера a=1 — повзунок. Напр. @tablznakiv (x-a)^2(x-2)>=0, a=1
// Запис: x^2(x+1)>0
var C = S.colors, MOST = 6, SIDE = Plot.parts(ARGS._ || 'x^2(x+1)>0'), op = SIDE[1] ? SIDE[1].op : '';
if (SIDE.length > 2) throw new Error('нерівність тут подвійна: розбийте її на дві');
var source = op && S.put(SIDE[1].s, {}) !== '0' ? '(' + SIDE[0].s + ') - (' + SIDE[1].s + ')' : SIDE[0].s, letters = S.fn(source).vars;
var free = letters.filter(function (v) { return ARGS[v] == null; }), main = letters.indexOf('x') >= 0 ? 'x' : free[0] || letters[0], own = letters.filter(function (v) { return v !== main; });
if (!main || own.length > 2) throw new Error(main ? 'забагато літер: крім ' + main + ', вміщаються ще дві' : 'у записі немає літери');
S.view2d({ x: [-1, 1], y: [-1, 1], fit: true });
own.forEach(function (v) {
  var a = typeof ARGS[v] === 'number' ? ARGS[v] : 2;
  S.param(v, { min: a - 4, max: a + 4, step: a % 1 ? 0.5 : 1, value: a, label: '$' + v + '$', show: S.num });
});

/* ---------- Множники та їхні знаки ---------- */

function env(x) { var e = {}; e[main] = x; return e; }
function near(x, list) { return list.some(function (z) { return Math.abs(z - x) < 1e-7 * (1 + Math.abs(x)); }); }
/** Нулі: поруч — дрібним кроком, далі — більшим. */
function zeros(f) {
  function on(r) { return S.zeros(function (x) { return f(env(x)); }, -r, r); }
  return f.vars.length ? on(30.37).concat(on(1000.37).filter(function (x) { return Math.abs(x) > 30.37; })) : [];
}
var known = {};
/** Вираз text: нулі й умови, за яких він існує. */
function piece(text) {
  return known[text] = known[text] || { f: S.fn(text), zeros: zeros(S.fn(text)), dom: (Relation.read(text + ' > 0').dom || []).map(function (c) {
    return { c: c, edge: zeros(S.fn('(' + Plot.show(c.a) + ') - (' + Plot.show(c.b) + ')')) };
  }) };
}
function exists(P, x) { return P.dom.every(function (d) { return near(x, d.edge) ? /=/.test(d.c.op) && d.c.op !== '!=' : Relation.holds(d.c, env(x)); }); }
/** Знак: −1, 0, 1; не існує — NaN. */
function sign(P, x) { return !exists(P, x) ? NaN : near(x, P.zeros) ? 0 : Math.sign(P.f(env(x))); }

/** Добуток і частка → множники: [{ n, under — у знаменнику }]. */
function split(n, under) {
  if (n.op === '*') return split(n.a, under).concat(split(n.b, under));
  if (n.op === '/') return split(n.a, under).concat(split(n.b, !under));
  if (n.op === 'neg') return [{ n: { op: 'neg', a: { op: 'num', v: 1 } } }].concat(split(n.a, under));
  return [{ n: n, under: under }];
}
/** Сталі множники — одним числом; додатне знака не міняє, тож рядка не має. */
function rowsOf(text) {
  var all = split(Plot.expr(text).tree), k = 1;
  if (all.length === 1) return [{ name: text, P: piece(text), alone: true }];
  var L = all.filter(function (m) {
    var f = S.fn(Plot.show(m.n));
    if (!f.vars.length) k *= m.under ? 1 / f({}) : f({});
    return f.vars.length;
  }).map(function (m) { var t = Plot.show(m.n); return { name: t, P: piece(t), under: m.under }; });
  return k > 0 ? L : [{ name: S.num(k), P: piece(S.num(k)) }].concat(L);
}
function total(rows, x) { return rows.reduce(function (s, r) { var v = sign(r.P, x); return s * (r.under && !v ? NaN : v); }, 1); }

var FITS = { '>': function (s) { return s > 0; }, '<': function (s) { return s < 0; }, '>=': function (s) { return s >= 0; }, '<=': function (s) { return s <= 0; },
  '=': function (s) { return s === 0; }, '!=': function (s) { return Math.abs(s) === 1; }, '': function () { return false; } };
/** Уся таблиця для виразу text: рядки, корені at, клітинки cells — проміжок, корінь, проміжок… */
function solve(text) {
  var rows = rowsOf(text), at = rows.reduce(function (all, r) { return all.concat(r.P.zeros, [].concat.apply([], r.P.dom.map(function (d) { return d.edge; }))); }, []);
  at = at.sort(function (a, b) { return a - b; }).filter(function (x, i) { return !i || !near(x, [at[i - 1]]); });
  if (at.length > MOST) throw new Error('забагато коренів: таблиця вміщає до ' + MOST);
  var cells = at.length ? [{ x: at[0] - 1 }] : [{ x: 0 }];
  at.forEach(function (x, i) { cells.push({ x: x, root: true }, { x: i + 1 < at.length ? (x + at[i + 1]) / 2 : x + 1 }); });
  cells.forEach(function (c) { c.s = total(rows, c.x); c.fits = FITS[op](c.s); });
  return { rows: rows, at: at, cells: cells };
}

/* ---------- Відповідь словами ---------- */

/** Корінь як у зошиті; коли хоч один — нескінченний дріб, усі пишемо дробами: 1/2 поруч із −2/3. */
var broken = false;
function num(v) { return S.num(v, broken); }
function end(v) { return isFinite(v) ? num(v) : v < 0 ? '−∞' : '+∞'; }
function written(T, test, none) {
  var L = Spans.parts(Spans.of(T.at, function (x) { return test(total(T.rows, x)); })), dots = L.filter(function (p) { return p.a === p.b; });
  if (!L.length) return none;
  if (L[0].a === -Infinity && L[0].b === Infinity) return '$' + main + '$ — будь-яке число';
  if (L.length === 1 && dots.length) return '$' + main + ' = ' + num(L[0].a) + '$';
  if (dots.length === L.length) return '$' + main + ' ∈ {' + L.map(function (p) { return num(p.a); }).join('; ') + '}$';
  return '$' + main + ' ∈ ' + L.map(function (p) { return p.a === p.b ? '{' + num(p.a) + '}' : (p.ia ? '[' : '(') + end(p.a) + '; ' + end(p.b) + (p.ib ? ']' : ')'); }).join(' ∪ ') + '$';
}
function said(T, p) {
  if (!op) return 'додатний: ' + written(T, FITS['>'], 'ніколи') + '\nвідʼємний: ' + written(T, FITS['<'], 'ніколи');
  return '$' + S.put(SIDE[0].s, p) + ' ' + op + ' ' + S.put(SIDE[1].s, p) + '$\n' + written(T, FITS[op], 'розвʼязків немає');
}

/* ---------- Креслення: усе в пікселях від лівого верхнього кута ---------- */

var INK = C.ink, TEXT = { '1': ['$+$', C.blue], '0': ['$0$', INK], '-1': ['$−$', '#C2343A'] };
function draw(T) {
  var w = S.window(), W = (w.x1 - w.x0) * w.sx, H = (w.up - w.down) * w.sy, names = T.rows.map(function (r) { return r.name; }), many = !T.rows[0].alone;
  function P(x, y) { return [w.x0 + x / w.sx, w.up - y / w.sy]; }
  function box(x, y, a, b, fill) { var q = P(x, y + b); S.rect(q[0], q[1], a / w.sx, b / w.sy, { color: fill, edges: false }); }
  function text(t, x, y, a, b, color) { S.label(t, P(x, y), { room: [a / w.sx, b / w.sy], color: color }); }
  if (many) names.push('вираз');
  var gone = T.cells.some(function (c) { return isNaN(c.s); }), foot = T.at.some(function (x) { return /\//.test(num(x)); }) ? 74 : 58;
  var left = Math.min(0.31 * W, 24 + 13 * Math.max.apply(null, names.map(function (t) { return t.length; }))), size = Math.min(74, (H - foot - 14) / (names.length + (gone ? 0.3 : 0)));
  var weight = T.cells.map(function (c) { return isNaN(c.s) ? 1.7 : 1; }), unit = (W - left) / weight.reduce(function (a, b) { return a + b; }, 0), x = left;
  T.cells.forEach(function (c, i) { c.w = weight[i] * unit; c.l = x; c.m = x + c.w / 2; x += c.w; });
  var high = names.map(function (n, i) { return size * (gone && i === names.length - 1 ? 1.3 : 1); }), all = high.reduce(function (a, b) { return a + b; }, 0), top = Math.max(6, (H - foot - all) / 2), low = top + all, axis = low + 22;

  function cell(c, s, y, h) {
    if (!isNaN(s)) { text(TEXT[s][0], c.m, y, c.w, h, TEXT[s][1]); return; }
    if (c.w > 86) { text('не існує', c.m, y, c.w, h, '#C2343A'); return; }
    [['не', -1], ['існує', 1]].forEach(function (t) { S.label(t[0], P(c.m, y + t[1] * 9), { at: 'c', size: 15, color: '#C2343A' }); });
  }
  T.cells.forEach(function (c) { if (c.root) box(c.l, top, c.w, all, '#F1F0FB'); });
  names.forEach(function (name, i) {
    var y = low - high.slice(i).reduce(function (a, b) { return a + b; }, 0), h = high[i], last = i === names.length - 1;
    T.cells.forEach(function (c) { if (last && c.fits) box(c.l, y, c.w, h, '#C9F0DA'); });
    S.line(P(0, y), P(W, y), { color: last && many ? INK : '#C9C5E6', width: last && many ? 2 : 1.4 });
    text(name === 'вираз' ? name : '$' + name + '$', left / 2, y + h / 2, left, h, INK);
    T.cells.forEach(function (c) { cell(c, last ? c.s : sign(T.rows[i].P, c.x), y + h / 2, h); });
  });
  S.line(P(0, low), P(W, low), { color: '#C9C5E6', width: 1.4 });
  S.line(P(left, top), P(left, low), { color: '#C9C5E6', width: 1.4 });
  line(T, P, W, axis, low);
}
/** Числова пряма під таблицею. */
function line(T, P, W, y, low) {
  var K = T.cells;
  S.vector(P(-4, y), P(W - 3, y), { color: INK, width: 2 });
  K.forEach(function (c, i) {
    if (c.root || !c.fits) return;
    S.line(P(i ? K[i - 1].m : -6, y), P(i + 1 < K.length ? K[i + 1].m : W - 13, y), { color: C.green, width: 6 });
  });
  K.forEach(function (c, i) {
    if (!c.root) return;
    var t = num(c.x), edge = K[i - 1].fits || K[i + 1].fits;
    S.line(P(c.m, low), P(c.m, y), { color: '#8E8BAD', width: 1.6, dashed: true });
    S.point(P(c.m, y), { color: c.fits || edge ? C.green : INK, r: 6, open: !c.fits });
    S.label('$' + t + '$', P(c.m, y + (/\//.test(t) ? 31 : 22)), { at: 'c', size: 17 });
  });
  S.label('$' + main + '$', P(W - 10, y + 20), { at: 'c', size: 17 });
}

S.build(function (p) {
  var T = solve(S.put(source, p));
  broken = T.at.some(function (x) { return /^−?\d+\/\d+$/.test(S.num(x)); });
  S.caption(said(T, p));
  draw(T);
});
