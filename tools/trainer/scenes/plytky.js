// Множники — плитки
// «2 a b / 3 a» — скорочуємо дріб, «3 a | 2 a a» — спільний знаменник. Множники — через пропуск, у самих множниках пропусків немає.
// Запис: 3 3 a a b | 2 3 a+1
var C = S.colors, text = ARGS._ || '2 3 a a a b b / 2 2 2 3 a a b b b b', two = / \| /.test(text), PARTS = text.split(two ? / \| / : / \/ /);
var LOOK = { top: ['#EDEBFD', C.violet, C.violet], low: ['#E4ECFF', C.blue, C.blue], pair: ['#FDE8E8', C.red, '#C2343A'], done: ['#C9F0DA', C.green, '#0B8A4F'], lack: ['#FFF4D6', C.amber, '#8A5A10'] };
if (two && / \/ /.test(text)) throw new Error('або дріб «2 a / 3 b», або два знаменники «2 a | 3 b»');
if (PARTS.length !== 2) throw new Error('чисельник і знаменник розділяємо рискою з пропусками: «2 a / 3 b»');

/* ---------- Запис → множники ---------- */

var kinds = [], POINTS = [1, 2, 3].map(function (k) { return 'abcdefghijklmnopqrstuvwxyz'.split('').reduce(function (o, l, i) { o[l] = 1.7 + (i * i + 1) * k / 7.3; return o; }, {}); });
/** Різновид множника v (числа v у пробних точках): такий самий чи протилежний уже може бути. */
function kindOf(v, make) {
  function same(s) { return kinds.filter(function (q) { return q.v.every(function (w, i) { return Math.abs(w - s * v[i]) < 1e-9 * (1 + Math.abs(w)); }); })[0]; }
  var k = same(1), o = !k && Math.abs(v[0]) !== 1 && same(-1);
  if (!k && !o) kinds.push(k = Object.assign({ v: v }, make));
  return { k: k || o, s: k ? 1 : -1, t: make.t };
}
function number(n) {
  if (n % 1) throw new Error('числові множники — цілі, а тут ' + S.num(n));
  if (!n) throw new Error('ділити на нуль не можна, а множити на нуль нецікаво');
  for (var out = n < 0 ? [-1] : [], d = 2, m = Math.abs(n); m > 1; d++) for (; m % d === 0; m /= d) out.push(d);
  return out.map(function (q) { return kindOf([q, q, q], { t: S.num(q), num: q }); });
}
function whole(n) { return n.op === 'num' && n.v > 0 && n.v < 10 && n.v % 1 === 0; }
/** Дерево запису → множники: 6a^2 — це 2, 3, a, a. */
function split(n) {
  if (n.op === 'num') return number(n.v);
  if (n.op === 'neg') return number(-1).concat(split(n.a));
  if (n.op === '*') return split(n.a).concat(split(n.b));
  if (n.op === '^' && whole(n.b)) { for (var out = [], i = 0; i < n.b.v; i++) out = out.concat(split(n.a)); return out; }
  return [kindOf(POINTS.map(Plot.code(n)), { t: Plot.show(n), letter: n.op === 'x' || n.op === 'v' })];
}
function read(part) {
  return [].concat.apply([], part.trim().split(/\s+/).map(function (s) {
    var E = Plot.expr(s);
    if (E.err) throw new Error('множник пишемо без пропусків: «a+b», а тут «' + s + '»');
    return split(E.tree);
  }));
}
/** Множники списком → добуток, як його пишуть: 6a²(a + b). */
function product(L) {
  var n = 1, letters = '', rest = '', seen = [];
  L.forEach(function (f) {
    if (f.k.num) { n *= f.k.num; return; }
    if (seen.some(function (g) { return g.t === f.t; })) return;
    seen.push(f);
    var m = L.filter(function (g) { return g.t === f.t; }).length, up = m > 1 ? '^' + m : '';
    if (f.k.letter) letters += f.t + up; else rest += (L.length > 1 ? '(' + f.t + ')' : f.t) + up;
  });
  return (Math.abs(n) > 1 || !(letters + rest) ? S.num(n) : n < 0 ? '−' : '') + letters + rest;
}
function fraction(N, D) {
  var minus = N.concat(D).reduce(function (s, f) { return f.k.num === -1 ? -s : s; }, 1) < 0;
  function plain(L) { return product(L.filter(function (f) { return f.k.num !== -1; })); }
  if (plain(D) === '1') return minus ? product(N.concat(D)) : plain(N);
  return (minus ? '−' : '') + '(' + plain(N) + ')/(' + plain(D) + ')';
}

/* ---------- Місця: однакові множники — один під одним ---------- */

var F = PARTS.map(read), MINUS = number(-1)[0];
function rank(k) { return k.num ? [0, k.num] : k.letter ? [1, k.t.charCodeAt(0)] : [2, 0]; }
kinds.sort(function (a, b) { var p = rank(a), q = rank(b); return p[0] - q[0] || p[1] - q[1]; });
F.forEach(function (L) { L.sort(function (a, b) { return kinds.indexOf(a.k) - kinds.indexOf(b.k); }); });
var slots = [], U = 0;
kinds.forEach(function (k) {
  var L = F.map(function (M) { return M.filter(function (f) { return f.k === k; }); });
  for (var i = 0; i < Math.max(L[0].length, L[1].length); i++) {
    var a = L[0][i], b = L[1][i], w = Math.max.apply(null, [a, b].map(function (f) { return !f || f.t.length < 2 ? 1 : 0.8 + 0.5 * f.t.length; }));
    slots.push({ f: [a, b], x: U + w / 2, w: w, against: a && b && a.s !== b.s });
    U += w;
  }
});
if (U > 19) throw new Error('забагато множників для одного рядка — візьміть менші степені');
var pairs = slots.filter(function (s) { return s.f[0] && s.f[1]; }), odd = pairs.filter(function (s) { return s.against; })[0], WIDE = Math.max(U, 7.5), M = U / 2;

function tile(x, y, w, h, t, look, alpha) {
  if (alpha < 0.02) return;
  S.rect(x - w / 2 + 0.05, y - h / 2, w - 0.1, h, { color: LOOK[look][0], edgeColor: LOOK[look][1], width: 2, alpha: alpha });
  if (alpha > 0.5) S.label('$' + t + '$', [x, y], { room: [w, h], color: LOOK[look][2] });
}
function name(t, x, y, look) { S.label('$' + t + '$', [x, y], { at: 'c', size: 19, color: LOOK[look][2] }); }

/* ---------- Дріб ---------- */

/** Що лишається: [{ f, x, w }] угорі й унизу; порожньо — одиниця. */
function remains() {
  return [0, 1].map(function (row) {
    var L = slots.filter(function (s) { return s.f[row] && !(s.f[0] && s.f[1]); }).map(function (s) { return { f: s.f[row], x: s.x, w: s.w }; });
    if (!row) L = pairs.filter(function (s) { return s.against; }).map(function (s) { return { f: MINUS, x: s.x, w: 1.2, born: true }; }).concat(L);
    if (!L.length) L = [{ f: { k: { num: 1 }, t: '1' }, x: M, w: 1, born: true }];
    var sum = L.reduce(function (s, r) { return s + r.w; }, 0), at = M - sum / 2;
    L.forEach(function (r) { r.to = at + r.w / 2; at += r.w; });
    return L;
  });
}
function factors(L) { return L.map(function (r) { return r.f; }); }
function reduced() {
  var R = remains(), H = 1.5, given = fraction(F[0], F[1]), left = fraction(factors(R[0]), factors(R[1]));
  var told = ['Чисельник і знаменник — добутки', odd ? '$' + odd.f[0].t + ' = −(' + odd.f[1].t + ')$ — лишиться $−1$' : 'Спільне — $' + product(pairs.map(function (s) { return s.f[0]; })) + '$', '$' + given + ' = ' + left + '$'];
  S.view2d({ x: [M - WIDE / 2, M + WIDE / 2], y: [-4.2, 2.8], fit: true, pad: [10, 6, 8] });
  if (pairs.length) S.steps(['множники', 'однакові пари', 'скоротили']);
  S.build(function (p) {
    var on = S.part(p.s, 0), off = S.part(p.s, 1);
    S.line([M - Math.max(U, 2) / 2, 0], [M + Math.max(U, 2) / 2, 0], { width: 4 });
    [0, 1].forEach(function (row) {
      var y = (row ? -1 : 1) * (H / 2 + 0.2), look = row ? 'low' : 'top';
      if (off < 0.5) name(product(F[row]), M, row ? -2.35 : 2.35, look);
      pairs.forEach(function (s) { tile(s.x, y, s.w, H, s.f[row].t, on < 0.5 ? look : 'pair', 1 - off); });
      R[row].forEach(function (r) { tile(S.mix(r.x, r.to, off), y, r.w, H, r.f.t, off < 0.5 ? look : 'done', r.born ? off : 1); });
    });
    if (on > 0.5 && off < 0.5) pairs.forEach(function (s) { S.line([s.x - 0.35, -H - 0.1], [s.x + 0.35, H + 0.1], { color: C.red, width: 2.4 }); });
    if (off > 0.5) S.label('$' + left + '$', [M, -3.2], { at: 'c', size: 26, color: LOOK.done[2] });
    S.caption(pairs.length ? told[p.step] : 'Спільних множників немає');
  });
}

/* ---------- Два знаменники ---------- */

function common() {
  var same = slots.every(function (s) { return s.f[0] && s.f[1]; }) && !odd, x0 = odd ? -1.3 : 0, Y = [0, -2.75, -5.5];
  var all = slots.map(function (s) { return s.f[0] || s.f[1]; }), lack = [0, 1].map(function (row) {
    var L = slots.filter(function (s) { return !s.f[row]; }).map(function (s) { return s.f[1 - row]; });
    return (row && pairs.filter(function (s) { return s.against; }).length % 2 ? [MINUS] : []).concat(L);
  });
  function missing(L) { return L.length ? '$' + (L[0] === MINUS && L.length === 2 && !L[1].k.letter && !L[1].k.num ? '−(' + L[1].t + ')' : product(L)) + '$' : 'нічого'; }
  var told = ['Два знаменники: $' + product(F[0]) + '$ і $' + product(F[1]) + '$', 'Кожного беремо найбільше: $' + product(all) + '$', 'Бракує: першому ' + missing(lack[0]) + ', другому ' + missing(lack[1])];
  S.view2d({ x: [Math.min(x0, M - WIDE / 2), Math.max(U, M + WIDE / 2)], y: [-6.25, 1.75], fit: true, pad: [10, 6, 8] });
  if (!same) S.steps(['знаменники', 'спільний знаменник', 'чого бракує']);
  S.build(function (p) {
    var take = S.part(p.s, 0), add = S.part(p.s, 1);
    [0, 1].forEach(function (row) {
      name(product(F[row]), M, Y[row] + 1.27, row ? 'low' : 'top');
      slots.forEach(function (s, i) {
        if (take && s.f[row]) tile(s.x, S.mix(Y[row], Y[2], take), s.w, 1.4, all[i].t, 'done', take < 1 ? take : 0);
        if (s.f[row]) tile(s.x, Y[row], s.w, 1.4, s.f[row].t, row ? 'low' : 'top', 1);
        else S.polyline([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(function (c) { return [s.x + c[0] * (s.w / 2 - 0.05), Y[row] + c[1] * 0.7]; }), { color: '#8E8BAD', width: 1.6, dashed: true });
        if (!s.f[row]) tile(s.x, S.mix(Y[2], Y[row], add), s.w, 1.4, s.f[1 - row].t, 'lack', add);
      });
      if (lack[row][0] === MINUS) tile(-0.65, Y[row], 1.2, 1.4, '−1', 'lack', add);
    });
    if (take > 0.5) name(product(all), M, Y[2] + 1.27, 'done');
    if (take === 1) slots.forEach(function (s, i) { tile(s.x, Y[2], s.w, 1.4, all[i].t, 'done', 1); });
    S.caption(same ? 'Знаменники однакові: $' + product(F[0]) + '$' : told[p.step]);
  });
}
if (two) common(); else reduced();
