// Кома й порядок
// Слова: добуток частка
// Запис: 3,6*10^-5 | 4,8*10^-6
// Одне число — кома йде до стандартного вигляду (а з нього — назад у десятковий запис), два — котре більше, «добуток» чи «частка» — дія.
var A = Object.assign({ _: '0,0046' }, ARGS), DIV = /частка/.test(A._) || A.op === 2, ACT = DIV || /добуток/.test(A._) || A.op === 1;
var INK = '#17163A', RED = S.colors.red, LOOK = { zero: ['#F6F6FB', '#C2C6DC', INK], digit: ['#EDEBFD', S.colors.violet, S.colors.violet], good: ['#C9F0DA', S.colors.green, '#0B8A4F'], less: ['#FFF4D6', S.colors.amber, '#8A5A10'] };
var NUMS = A._.replace(/добуток|частка/g, '').replace(/^[\s,]+/, '').split('|').map(read), SIGN = DIV ? ' : ' : ' · ';
if (ACT && NUMS.length < 2) throw new Error('для дії потрібні два числа через риску: добуток, 3,4*10^14 | 7*10^-8');

/* ---------- Числа: цифри d без нулів по краях і розряд останньої e: 0,0046 → { d: '46', e: −4 } ---------- */
function clean(d, e) { d = d.replace(/^0+/, ''); var t = d.replace(/0+$/, ''); return { d: t, e: e + d.length - t.length }; }
/** «250·10²» → { m: множник, k: степінь десятки, src: запис для формули }. */
function read(s) {
  var t = s.replace(/[⁰¹²³⁴-⁹⁻]+/g, function (u) { return '^' + u.normalize('NFKD').replace('−', '-'); }).replace(/[\s{}()\u202F]/g, '').replace(/[−–]/g, '-').replace(/[·×]/g, '*').replace(/\./g, ',');
  var q = /^(?:(-?\d+)(?:,(\d+))?)?(?:\*?(10)\^(-?\d+))?$/.exec(t);
  if (!t || !q || (q[1] && q[3] && t.indexOf('*') < 0)) throw new Error('не розібрав «' + s.trim() + '» — пишіть 0,0046 або 3,6*10^-5');
  var m = q[1] ? clean(q[1] + (q[2] || ''), -(q[2] || '').length) : clean('1', 0), k = +(q[4] || 0), own = q[1] && grouped(q[1]) + (q[2] ? ',' + q[2] : '');
  if (/^-/.test(t) || !m.d) throw new Error('стандартний вигляд — лише для додатних чисел, а тут ' + s.trim());
  return { m: m, k: k, src: [own, q[3] && ten(k)].filter(Boolean).join('·') };
}
function grouped(t) { return t.length > 4 ? t.replace(/\B(?=(\d{3})+$)/g, '\u202F') : t; }
function ten(k) { return '10^{' + k + '}'; }
/** Порядок: розряд першої цифри. */
function order(m) { return m.d.length - 1 + m.e; }
function moved(m, c) { return { d: m.d, e: m.e - c }; }
/** Десятковий запис; довгий ряд нулів — «000…000». */
function decimal(m) {
  if (m.e >= 0) { var t = m.d + '0'.repeat(m.e); return t.length > 15 ? t.replace(/0{8,}$/, '000…000') : grouped(t); }
  var p = '0'.repeat(Math.max(0, 1 - m.d.length - m.e)) + m.d, cut = p.length + m.e;
  return grouped(p.slice(0, cut)) + ',' + p.slice(cut).replace(/^0{12,}/, '000…000');
}
function times(m, k) { return decimal(m) + (k ? '·' + ten(k) : ''); }
function standard(n) { return decimal(moved(n.m, order(n.m))) + '·' + ten(n.k + order(n.m)); }
function whole(n) { return n.k + order(n.m); }
function f(t) { return '$' + t + '$'; }
function places(n) { var d = n % 10, t = n % 100; return n + (t > 10 && t < 15 || d === 0 || d > 4 ? ' місць' : d === 1 ? ' місце' : ' місця'); }
/** 6 і 1 → «6 + 1 = 7»; починати нема від чого — лише «1». */
function plus(a, b) { return a ? a + (b < 0 ? ' - ' : ' + ') + Math.abs(b) + ' = ' + (a + b) : String(b); }

/* ---------- Креслення рахуємо в пікселях від лівого верхнього кута ---------- */
S.view2d({ x: [0, 1], y: [0, 1], stretch: true, fit: true, pad: [10, 6, 12] });
function at(x, y) { var w = S.window(); return [x / w.sx, 1 - y / w.sy]; }
function box(x, y, w, h, look, text) {
  var z = S.window(), p = at(x, y + h);
  S.rect(p[0], p[1], w / z.sx, h / z.sy, { color: LOOK[look][0], edgeColor: LOOK[look][1], width: 2, label: text ? f(text) : null, labelColor: LOOK[look][2] });
}
/** Кома — креслена, щоб було видно й у вузькому вікні. */
function comma(x, y, color) {
  S.curve(function (t) { return at(x + 1 - 5 * t * t, y + 11 * t); }, { color: color, width: 5, n: 12 });
  S.line(at(x, y), at(x, y + 1), { color: color, width: 10 });
}

/** Розряди від hi до lo клітинками { from, to }; нулі, що не влізли, — одна клітинка «…» (from > to). stops — після цих розрядів буває кома. */
function cellsOf(list, hi, lo, stops, most) {
  var cells = [], runs = [], run = [];
  for (var c = hi; c >= lo; c--) {
    cells.push({ from: c, to: c });
    if (list.every(function (m) { return digit(m, c) === '0'; })) run.push(c); else { runs.push(run); run = []; }
    if (stops.indexOf(c) >= 0) { runs.push(run); run = []; }
  }
  runs.concat([run]).sort(function (a, b) { return b.length - a.length; }).forEach(function (r) {
    var out = Math.min(r.length - 2, Math.ceil(cells.length - most + 2));
    if (cells.length <= most || out < 2) return;
    var first = cells.map(function (q) { return q.from; }).indexOf(r[1]);
    cells.splice(first, out, { from: r[1], to: r[out], gap: true });
  });
  return cells;
}
function digit(m, c) { return m.d.charAt(order(m) - c) || '0'; }
/** Смужка: клітинки, їх ліві краї x і ширини; edge(c) — де стоїть кома після розряду c; tail — місце праворуч на множник. */
function tapeOf(list, hi, lo, stops, tail) {
  var W = S.window().sx, cells = cellsOf(list, hi, lo, stops, Math.floor((W - tail) / 25)), units = cells.reduce(function (s, q) { return s + (q.gap ? 1.4 : 1); }, 0), w = Math.min(58, (W - tail) / units), x = (W - tail - w * units) / 2;
  cells.forEach(function (q) { q.x = x; q.w = q.gap ? 1.4 * w : w; x += q.w; });
  function cell(c) { return cells.filter(function (q) { return q.from >= c && q.to <= c; })[0]; }
  return { cells: cells, w: w, cell: cell, edge: function (c) { var q = cell(c); return q.x + q.w * (q.from - c + 1) / (q.from - q.to + 1); } };
}
/** Число m рядком на висоті y; кома — після розряду c; look(c) — особливий вигляд цифри. → правий край. */
function row(T, m, c, y, h, look) {
  var hi = Math.max(order(m), c), lo = Math.min(m.e, c), end = 0;
  T.cells.forEach(function (q) {
    if (q.to > hi || q.from < lo) return;
    var on = q.from <= order(m) && q.from >= m.e;
    box(q.x + 1.5, y, q.w - 3, h, look(q.from) || (on ? 'digit' : 'zero'), q.gap ? '…' : digit(m, q.from));
    end = q.x + q.w;
  });
  return end;
}
function plain() { return ''; }
function factor(x, y, k, color) { if (k) S.label(f('·' + ten(k)), at(x + 4, y), { dir: [1, 0], at: 'e', size: 21, gap: 2, color: color }); }

/* ---------- Одне число ---------- */
var N = NUMS[0], q0 = order(N.m), BACK = !q0 && N.k, GOAL = BACK ? -N.k : q0, ALL = Math.abs(GOAL), WAY = Math.sign(GOAL);
/** Скільки коми пройдено: дужки під верхнім рядком. */
function hops(T, c, y) {
  var from = 0;
  for (var j = WAY; from !== c; j += WAY) {
    var q = T.cell(j);
    if (j !== c && q.gap && j !== q.to) continue;
    hop(T.edge(from), T.edge(j), y, j === c);
    from = j;
  }
  S.label(places(Math.abs(c)), at((T.edge(0) + T.edge(c)) / 2, y + 16), { at: 's', size: 17, color: RED });
}
function hop(a, b, y, last) {
  function p(t) { return at(a + (b - a) * t, y + 4 * 14 * t * (1 - t)); }
  S.curve(p, { t: [0, last ? 0.75 : 1], n: 24, color: RED, width: 2.6 });
  if (last) S.vector(p(0.7), p(1), { color: RED, width: 2.6 });
}
function toldOne(i, c) {
  var now = moved(N.m, c), here = times(now, N.k + c), side = WAY > 0 ? ' ліворуч' : ' праворуч';
  if (!ALL) return f(N.src + ' = ' + standard(N)) + '\nкома вже на місці: порядок ' + f(0);
  if (!i) return (BACK ? f(N.src) : f(N.src.replace(/·10.*/, '') + (q0 > 0 ? ' >= 10' : ' < 1'))) + '\n' + (BACK ? 'степінь десятки каже, куди вести кому' : 'ведемо кому до першої ненульової цифри');
  if (BACK) return f(N.src + ' = ' + here) + '\n' + (i < ALL ? 'кома пройшла ' + places(i) + ' з ' + ALL : 'порядок ' + f(N.k) + ' — це ' + places(i) + side);
  if (i < ALL) return f(N.src + ' = ' + here) + '\n' + f(decimal(now) + (q0 > 0 ? ' >= 10' : ' < 1')) + ' — кома йде далі';
  return f(N.src + ' = ' + standard(N)) + '\nкома ' + (N.k ? side.trim() + ' на ' + i : '— на ' + places(i) + side) + ': порядок ' + f(plus(N.k, q0));
}
function one(p) {
  var i = ALL ? p.i : 0, c = WAY * i, z = S.window(), T = tapeOf([N.m], Math.max(q0, 0, GOAL), Math.min(N.m.e, 0, GOAL), [0, GOAL], 46 + 9 * Math.max(String(N.k).length, String(N.k + GOAL).length)), h = Math.max(30, Math.min(64, 1.2 * T.w, (z.sy - 62) / 2)), y = Math.max(0, (z.sy - 2 * h - 62) / 2), low = y + h + 62, done = i === ALL && !BACK;
  factor(row(T, N.m, 0, y, h, plain), y + h / 2, N.k, INK);
  comma(T.edge(0), y + 0.72 * h, INK);
  if (c) hops(T, c, y + h + 7);
  var end = row(T, N.m, c, low, h, function (k) { return done && k === q0 ? 'good' : ''; });
  factor(end, low + h / 2, N.k + c, done ? LOOK.good[2] : INK);
  comma(T.edge(c), low + 0.72 * h, RED);
  S.caption(toldOne(i, c));
}

/* ---------- Два числа: розряд під розрядом ---------- */
/** Порівняти цифри: [знак, номер першої різної]. */
function versus(a, b) { for (var i = 0; i < Math.max(a.length, b.length); i++) { var d = (+a[i] || 0) - (+b[i] || 0); if (d) return [d > 0 ? '>' : '<', i]; } return ['=', -1]; }
function toldTwo(step, o, v) {
  var a = NUMS[0].src, b = NUMS[1].src, m = NUMS.map(function (n) { return decimal(moved(n.m, order(n.m))); });
  if (!step) return f(a) + ' і ' + f(b) + '\nрозряд під розрядом';
  if (step === 1 && o[0] === o[1]) return 'порядки однакові: ' + f(o[0]) + '\nпорівнюємо множники';
  var sign = ' ' + (o[0] === o[1] ? v[0] : o[0] > o[1] ? '>' : '<') + ' ';
  return (o[0] !== o[1] ? 'порядки: ' + f(o[0] + sign + o[1]) : v[1] < 0 ? 'множники однакові: ' + f(m[0]) : 'множники: ' + f(m[0] + sign + m[1])) + '\n' + f(a + sign + b);
}
function two(p) {
  var full = NUMS.map(function (n) { return moved(n.m, -n.k); }), o = full.map(order), v = versus(full[0].d, full[1].d), z = S.window(), more = o[0] > o[1] || (o[0] === o[1] && v[0] === '>') ? 0 : 1;
  var T = tapeOf(full, Math.max(o[0], o[1], 0), Math.min(full[0].e, full[1].e, 0), [0], 0), h = Math.max(28, Math.min(58, 1.2 * T.w, z.sy / 2 - 36)), gap = Math.min(26, z.sy / 2 - 32 - h);
  full.forEach(function (m, i) {
    var y = Math.max(0, (z.sy - 2 * h - 64 - gap) / 2) + i * (h + 32 + gap), n = NUMS[i], last = p.step === 2 ? v[1] : 0, clear = p.step === 2 ? v[1] >= 0 : o[0] !== o[1];
    S.label(f(n.src === standard(n) ? n.src : n.src + ' = ' + standard(n)), at(2, y + 14), { at: 'e', size: 17, color: INK });
    if (p.step) S.label('порядок ' + f(o[i]), at(z.sx - 2, y + 14), { at: 'w', size: 16, color: INK });
    row(T, m, 0, y + 30, h, function (c) { return p.step && clear && c === o[i] - last ? (i === more ? 'good' : 'less') : ''; });
    if (m.e < 0) comma(T.edge(0), y + 30 + 0.72 * h, RED);
  });
  S.caption(toldTwo(p.step, o, v));
}

/* ---------- Добуток і частка: множники окремо, степені десятки окремо ---------- */
/** Частка: точна, а нескінченна — чотирма цифрами (about). */
function over(a, b) {
  var up = BigInt(a.d) * BigInt('1' + '0'.repeat(20)), low = BigInt(b.d), t = String(up / low), about = up % low !== BigInt(0) || clean(t, 0).d.length > 8, e = a.e - b.e - 20;
  if (about) { e += t.length - 4; t = String(Math.round(+t.slice(0, 5) / 10)); }
  return Object.assign(clean(t, e), { about: about });
}
/** Знак дії між клітинками; крапка множення — помітна. */
function mark(t, x, y) { if (t === '·') S.point(at(x, y), { r: 3, color: INK }); else S.label(f(t), at(x, y), { at: 'c', size: 22, color: INK }); }
function act(p) {
  var a = NUMS[0], b = NUMS[1], m = DIV ? over(a.m, b.m) : clean(String(BigInt(a.m.d) * BigInt(b.m.d)), a.m.e + b.m.e), kb = DIV ? -b.k : b.k, k = a.k + kb, q = order(m), z = S.window();
  var rows = [[decimal(a.m), a.k, ''], [decimal(b.m), b.k, SIGN], [decimal(m), k, m.about ? '≈' : '=']].concat(q ? [[decimal(moved(m, q)), k + q, '=']] : []).slice(0, p.step + 2);
  var h = Math.min(50, (z.sy - 26) / (q ? 4 : 3) - 9), left = 26, w = Math.min(150, (z.sx - left - 56) / 2), x = Math.max(left, (z.sx - 2 * w - 26) / 2), y0 = Math.max(26, (z.sy - (q ? 4 : 3) * (h + 9)) / 2 + 13);
  ['множники', 'степені десятки'].forEach(function (t, i) { S.label(t, at(x + w / 2 + i * (w + 26), y0 - 13), { at: 'c', size: 15, color: INK }); });
  rows.forEach(function (r, i) {
    var y = y0 + i * (h + 9), look = i === (q ? 3 : 2) ? 'good' : i === 2 ? 'less' : 'digit';
    if (r[2]) mark(r[2].trim(), x - 14, y + h / 2);
    box(x, y, w, h, look, r[0]); box(x + w + 26, y, w, h, look, ten(r[1]));
    mark('·', x + w + 13, y + h / 2);
  });
  S.caption([f(held(a) + SIGN + held(b)) + '\nмножники — окремо, степені — окремо',
    f(rows[0][0] + SIGN + rows[1][0] + (m.about ? ' ≈ ' : ' = ') + decimal(m)) + '\n' + f(ten(a.k) + SIGN + ten(b.k) + ' = ' + ten(a.k + (kb < 0 ? ' - ' : ' + ') + Math.abs(kb)) + ' = ' + ten(k)),
    f(decimal(m) + (q > 0 ? ' >= 10' : ' < 1')) + ', тож порядок ' + f(plus(k, q)) + '\n' + f(decimal(m) + '·' + ten(k) + ' = ' + decimal(moved(m, q)) + '·' + ten(k + q))][p.step]);
}
function held(n) { return n.src.indexOf('·') > 0 ? '(' + n.src + ')' : n.src; }

var EQUAL = NUMS.length > 1 && whole(NUMS[0]) === whole(NUMS[1]);
if (ACT) S.steps(['окремо', DIV ? 'поділили' : 'перемножили', 'стандартний вигляд'].slice(0, order(DIV ? over(NUMS[0].m, NUMS[1].m) : clean(String(BigInt(NUMS[0].m.d) * BigInt(NUMS[1].m.d)), NUMS[0].m.e + NUMS[1].m.e)) ? 3 : 2));
else if (NUMS.length > 1) S.steps(['розряд під розрядом', 'порядки', 'множники'].slice(0, EQUAL ? 3 : 2));
else if (ALL) S.param('i', { min: 0, max: ALL, step: 1, value: ALL, label: 'кома пройшла', show: S.num });
S.build(ACT ? act : NUMS.length > 1 ? two : one);
