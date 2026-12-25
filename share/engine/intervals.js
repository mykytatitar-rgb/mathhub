/* ============================================================
   Вектор — метод інтервалів, елемент дошки t: 'v'.

   23.12.26: «метод інтервалів візуалізовувати».

   { t: 'v', a — рамка, c — колір запису й осі, w — товщина, ex — нерівність, як її набрали,
     st — до якого кроку показано (немає — все): 0 умова й вісь, 1 — перетворення, ОДЗ і точки, 2 — знаки, 3 — відповідь;
     tb — таблиця знаків множників, pr — пробна точка (число) }

   Intervals.of(ex) → модель: { err } або
     { lines — запис кроками, odz, points: [{ x, s, full, even }], runs: [{ a, b, sign, out, sol }] — їх на один більше,
       rows: [{ s, signs }] — множники, ans }.
   Корені й проміжки знаходить Locus (він же рахує нерівності на графіках), множники — Factors.

   Полотном буває й записувач старої копії уроку (Board.bakePrimitives): він знає лише ламані, цілі кола й написи. Тому
   дуги тут — ламаними, а бліде — змішаним кольором.
   ============================================================ */
(function () {
  'use strict';
  var I = {}, P = window.Plot, R = window.Relation, L = window.Locus, F = window.Factors;
  var ZERO = { op: 'num', v: 0 }, FLIP = { '<': '>', '<=': '>=', '>': '<', '>=': '<=' }, MOST = 9;

  /* ---------- Модель ---------- */

  function fail(s) { throw { say: s }; }
  function near(a, b) { return Math.abs(a - b) <= 1e-6 * (1 + Math.abs(a)); }
  function inList(xs, x) { return xs.some(function (v) { return near(v, x); }); }

  var REFUSE = [
    [function (r) { return r.kind === 'eq' || r.rel[0].op === '!='; }, 'Метод інтервалів — на нерівність: поставте <, >, ≤ чи ≥'],
    [function (r) { return r.rel.length > 1; }, 'Тут подвійна нерівність, а потрібна одна: розбийте її на дві'],
    [function (r) { return !r.vars.length; }, 'У нерівності немає літери'],
    [function (r) { return r.vars.length > 1; }, 'Тут дві літери: @ — таку нерівність показує «Графік»'],
    [function (r) { return R.wild(r.rel[0].a) || R.wild(r.rel[0].b); }, 'Знаки тут міняються без кінця']
  ];
  /** Умова з однією літерою → { c, dom, v }; чого не беремо — словами. */
  function read(src) {
    src = src.trim();
    if (!src) fail('Напишіть нерівність, наприклад (x − 1)(x + 2) > 0');
    if (P.parts(src).length < 2) src += ' > 0';
    var r = R.read(src);
    if (r.err) fail(r.err);
    REFUSE.forEach(function (no) { if (no[0](r)) fail(no[1].replace('@', r.vars.join(' і '))); });
    return { c: r.rel[0], dom: r.dom, v: r.vars[0] };
  }

  /** Те саме дерево з іншою літерою: рахуємо завжди від x. */
  function letter(n, from, to) {
    if (n.op === from.op && n.v === from.v) return to;
    var out = { op: n.op, v: n.v, s: n.s };
    if (n.a) out.a = letter(n.a, from, to);
    if (n.b) out.b = letter(n.b, from, to);
    return out;
  }
  var X = { op: 'x' };
  function own(v) { return { op: 'v', v: v }; }
  function toX(v) { return function (n) { return v === 'x' ? n : letter(n, own(v), X); }; }
  function write(M, n) { return P.show(M.v === 'x' ? n : letter(n, X, own(M.v))); }

  /** Розвʼязок «n знак 0» на ОДЗ. */
  function solved(n, op, dom) {
    var r = R.read(P.show(n) + ' ' + P.sign(op) + ' 0');
    r.dom = dom.concat(r.dom);
    return L.at(L.system([r], 'y'), 0);
  }

  function ordered(xs) { return xs.filter(isFinite).sort(function (a, b) { return a - b; }).filter(function (x, i, all) { return !i || !near(all[i - 1], x); }); }

  // де пробувати на проміжку: рівномірно, а біля країв — ще й зовсім поруч (8√(x + 3) = 1 — за 1/64 від краю)
  var TRIES = [0.001, 0.003, 0.01];
  for (var i = 1; i < 40; i++) TRIES.push(i / 40);
  TRIES.push(0.99, 0.997, 0.999);

  /** Перевірка пробами: де між a і b стан усе-таки міняється (|x| − x: далі самі нулі), — точки. */
  function missed(state, a, b) {
    var out = [], was = null;
    TRIES.forEach(function (t) {
      var x = inner(a, b, t), now = state(x);
      if (was && was.s !== now) out.push(border(state, was.x, x, was.s));
      was = { x: x, s: now };
    });
    return out;
  }
  function inner(a, b, t) {
    if (isFinite(a)) return isFinite(b) ? a + (b - a) * t : a + t / (1 - t) * (1 + Math.abs(a));
    return isFinite(b) ? b - (1 / t - 1) * (1 + Math.abs(b)) : Math.tan((t - 0.5) * Math.PI);
  }
  function border(state, a, b, s) {
    for (var i = 0; i < 80; i++) { var m = (a + b) / 2; if (state(m) === s) a = m; else b = m; }
    return Math.abs(b) < 1e-9 ? 0 : +b.toPrecision(12);
  }

  /** Точки, де вираз міняє знак, торкається нуля чи перестає існувати, і його знак між ними. */
  function survey(n, dom) {
    var zero = solved(n, '=', dom), gap = R.gap({ a: n, b: ZERO });
    function state(x) { return dom.every(function (c) { return R.holds(c, { x: x }); }) && isFinite(gap({ x: x })) ? Math.sign(gap({ x: x })) : 2; }
    var all = ordered(['>', '<'].reduce(function (xs, op) { return xs.concat.apply(xs, solved(n, op, dom).spans); }, zero.xs));
    if (all.length <= MOST) all = ordered([-Infinity].concat(all).reduce(function (xs, a, i) { return xs.concat(missed(state, a, i < all.length ? all[i] : Infinity)); }, all));
    if (all.length > MOST) fail('Знаки тут міняються без кінця або понад ' + MOST + ' разів — на осі цього вже не прочитати');
    var runs = [-Infinity].concat(all).map(function (a, i) {
      var b = i < all.length ? all[i] : Infinity, x = inner(a, b, 0.5), s = state(x);
      return { a: a, b: b, x: x, sign: s % 2, out: s === 2 };
    });
    return { xs: all, runs: runs, zero: zero.xs.concat(all.filter(function (x) { return !state(x); })) };
  }

  /** Точне імʼя числа: 3/4, 2 − √2, log_{2} 3; інакше — «≈1,32». */
  function named(x, parts) {
    var s = window.Board.num(x), f = P.compile(s).f, exact = f && near(f(0), x) && Math.abs(f(0) - x) < 1e-9 * (1 + Math.abs(x));
    return exact ? s : solvedName(x, parts) || '≈' + s;
  }
  function solvedName(x, parts) {
    var out = '';
    parts.forEach(function (e) {
      (R.peel({ a: e.n, b: ZERO, own: [], need: [] }, 'x') || []).forEach(function (q) {
        var v = R.value(q.b), s = P.show(q.b);
        if (v !== null && near(v, x) && s.length < 14) out = s;
      });
    });
    return out;
  }

  /** Чи належить розвʼязку межова точка x: в ОДЗ і знак підходить (нуль — лише нестрогому). */
  function belongs(M, x) {
    var env = { x: x };
    if (!M.dom.every(function (c) { return R.holds(c, env); })) return false;
    var v = M.f(x);
    return inList(M.zero, x) ? M.soft : isFinite(v) && v * M.way > 0;
  }

  function pieces(M) {
    var out = [];
    M.runs.forEach(function (r, i) {
      var p = M.points[i], last = out[out.length - 1];
      if (r.sol) {
        if (last && last.b === r.a && last.ib) { last.b = r.b; last.ib = false; }
        else out.push(last = { a: r.a, b: r.b, ia: false, ib: false });
      }
      if (!p || !p.sol) return;
      if (last && last.b === p.x) last.ib = true; else out.push({ a: p.x, b: p.x, ia: true, ib: true });
    });
    return out;
  }
  /** Відповідь: x ∈ (−∞; −2] ∪ {1} ∪ (3; +∞). */
  function answer(M) {
    var S = pieces(M);
    function name(x) { return isFinite(x) ? M.points.filter(function (p) { return p.x === x; })[0].s : x < 0 ? '−∞' : '+∞'; }
    if (!S.length) return 'розв’язків немає';
    if (S.length === 1 && S[0].a === S[0].b) return M.v + ' = ' + name(S[0].a);
    return M.v + ' ∈ ' + S.map(function (s) {
      return s.a === s.b ? '{' + name(s.a) + '}' : (s.ia ? '[' : '(') + name(s.a) + '; ' + name(s.b) + (s.ib ? ']' : ')');
    }).join(' ∪ ');
  }

  /** Запис кроками: умова, все ліворуч, множники. */
  function record(M, c, left, op) {
    var out = [write(M, c.a) + ' ' + P.sign(c.op) + ' ' + write(M, c.b)];
    function put(n, sign) { var s = write(M, n) + ' ' + P.sign(sign) + ' 0'; if (out.indexOf(s) < 0) out.push(s); }
    if (R.value(c.b) !== 0) put(F.simple(left) || left, c.op);
    if (R.value(M.tree) === null) put(M.tree, op);
    return out;
  }

  function build(src) {
    var r = read(src), x = toX(r.v), c = { a: x(r.c.a), op: r.c.op, b: x(r.c.b) };
    var left = R.value(c.b) === 0 ? c.a : { op: '-', a: c.a, b: c.b }, S = F.split(left), flip = S.k < 0, op = flip ? FLIP[c.op] : c.op;
    var dom = r.dom.map(function (d) { return Object.assign({}, d, { a: x(d.a), b: x(d.b) }); });
    var M = { err: '', v: r.v, dom: dom, odz: R.say(r.dom), way: op.charAt(0) === '>' ? 1 : -1, soft: op.length > 1, parts: S.parts };
    M.tree = S.k ? F.tree(S.parts) : ZERO;
    M.side = P.show(left);
    var code = P.code(M.tree);
    M.f = function (v) { return code({ x: v }); };
    M.lines = record(M, c, left, op);
    var Z = survey(M.tree, dom);
    M.runs = Z.runs; M.zero = Z.zero;
    M.runs.forEach(function (q) { q.sol = !q.out && (q.sign ? q.sign === M.way : M.soft); });
    M.points = Z.xs.map(function (v, i) {
      var l = M.runs[i], g = M.runs[i + 1], sol = belongs(M, v);
      return { x: v, s: named(v, S.parts), sol: sol, full: sol || (!inList(M.zero, v) && inside(M, v)), even: !!l.sign && l.sign === g.sign };
    });
    M.rows = S.parts.map(function (e) { return row(M, e); });
    M.ans = answer(M);
    return M;
  }
  function inside(M, x) { return isFinite(M.f(x)) && M.dom.every(function (c) { return R.holds(c, { x: x }); }); }

  /** Рядок таблиці: множник у степені й знаки на кожному проміжку (0 — поза ОДЗ). */
  function row(M, e) {
    var up = Math.abs(e.pow), n = up === 1 ? e.n : { op: '^', a: e.n, b: { op: 'num', v: up } }, f = P.code(n);
    return { s: write(M, n), signs: M.runs.map(function (r) { return r.out ? 0 : Math.sign(f({ x: r.x })); }) };
  }

  var models = {}, count = 0;
  I.of = function (src) {
    src = String(src || '');
    if (!models[src]) {
      if (count++ > 40) { models = {}; count = 1; }
      try { models[src] = build(src); } catch (e) { if (!e.say) throw e; models[src] = { err: e.say }; }
    }
    return models[src];
  };

  /** Перша нерівність з однією літерою серед розпізнаного (блоки board-latex); немає — порожньо. */
  I.inBlocks = function (blocks) { return P.texLines(blocks).map(P.typed).filter(function (s) { return P.parts(s).length > 1 && !I.of(s).err; })[0] || ''; };

  /* ---------- Вісь: точки стоять рівномірно, а числа між ними — на своїх місцях ---------- */

  /** Звідки починає пробна точка: з середини першого проміжку, який є в ОДЗ. */
  I.start = function (M) {
    var i = 0;
    while (i < M.runs.length - 1 && M.runs[i].out) i++;
    return I.back(M, i + 0.5);
  };

  /** Число → місце на осі: ціла частина — номер проміжку, дробова — де в ньому. */
  I.place = function (M, x) {
    var i = 0;
    while (i < M.points.length && x > M.points[i].x) i++;
    var r = M.runs[i], a = r.a, b = r.b;
    if (isFinite(a) && isFinite(b)) return i + (x - a) / (b - a);
    if (isFinite(b)) return i + 1 / (1 + (b - x) / (1 + Math.abs(b)));
    if (isFinite(a)) { var d = (x - a) / (1 + Math.abs(a)); return i + d / (1 + d); }
    return 0.5 + Math.atan(x) / Math.PI;
  };
  /** Місце → число, яке легко підставити: найкоротше з тих, що поруч. */
  I.back = function (M, s) {
    var i = Math.max(0, Math.min(M.runs.length - 1, Math.floor(s))), t = Math.max(0.02, Math.min(0.98, s - i)), r = M.runs[i];
    if (s === i && i) return M.points[i - 1].x;
    return tidy(inner(r.a, r.b, t), r);
  };
  function tidy(x, r) {
    for (var k = -2; k < 8; k++) {
      var u = Math.pow(10, k), v = Math.round(x * u) / u, slack = isFinite(r.b - r.a) ? (r.b - r.a) * 0.04 : 0.04 * (1 + Math.abs(x));
      if (v > r.a && v < r.b && Math.abs(v - x) <= slack + 1e-12) return v;
    }
    return x;
  }

  /** Що виходить у пробній точці: «x = 0: 4/3 > 0». */
  I.probe = function (M, x) {
    var v = inside(M, x) ? M.f(x) : NaN, sign = Math.abs(v) < 1e-12 ? 0 : Math.sign(v);
    var head = M.v + ' = ' + window.Board.num(x) + ': ';
    return { sign: sign, s: head + (isNaN(v) ? 'не існує' : sign ? window.Board.num(v) + (sign > 0 ? ' > 0' : ' < 0') : '0') };
  };

  /* ---------- Обʼєкт і його розмітка ---------- */

  var INK = '#17163A', UP = '#1358F5', DOWN = '#E5484D', YES = '#0E8F52', TRY = '#C2570C', PALE = '#B9BBD3';
  var WIDE = 1000, FS = 34, ARCH = 84, EDGE = 30;               // рамка — 1000 умовних одиниць завширшки
  var TEXT = '600 $ "Source Serif 4", Georgia, serif', SIGN = '700 $ Manrope, "Segoe UI", system-ui, sans-serif';

  I.make = function (a, ex) { return { t: 'v', a: a, c: INK, w: 3, ex: ex }; };
  I.step = function (it) { return it.st >= 0 && it.st < 3 ? Math.floor(it.st) : 3; };
  function probed(it) { return typeof it.pr === 'number' && isFinite(it.pr); }

  function high(s) { return window.Frac.tall(s, { strict: 1 }) ? 92 : 58; }
  /** Рядки понад віссю: { s, h, st — з якого кроку видно }. */
  function above(M) {
    var out = M.lines.map(function (s, i) { return { s: s, st: i ? 1 : 0 }; });
    if (M.odz) out.push({ s: 'ОДЗ: ' + M.odz, st: 1, small: 1 });
    out.forEach(function (l) { l.h = high(l.s); });
    return out;
  }

  /** Де що стоїть, в умовних одиницях; k — скільки в одиниці одиниць дошки. */
  I.layout = function (it) {
    var M = I.of(it.ex), a = it.a, L0 = { M: M, x: Math.min(a[0], a[2]), y: Math.min(a[1], a[3]), k: Math.abs(a[2] - a[0]) / WIDE };
    if (M.err) { L0.h = 2 * 58; return L0; }
    L0.lines = above(M);
    L0.axis = L0.lines.reduce(function (y, l) { return y + l.h; }, 0) + ARCH + 34;
    var y = L0.axis + ARCH + 34, tab = it.tb ? M.rows : [];
    L0.rows = tab.map(function (r) { var h = high(r.s); y += h; return y - h / 2; });
    L0.left = tab.length ? 250 : EDGE;
    L0.cell = (WIDE - EDGE - L0.left) / M.runs.length;
    if (tab.length) y += 14;
    if (probed(it)) { L0.probe = y + 34; y += 92; }
    L0.ans = y + high(M.ans) / 2;
    L0.h = y + high(M.ans);
    return L0;
  };
  I.aspect = function (it) { return WIDE / I.layout(it).h; };

  /* ---------- Малюнок ---------- */

  function pen(ctx, L0, it, scale) {
    var k = L0.k, bold = Math.min(Math.max(it.w > 0 ? it.w : 3, 2 / scale), 14 * k);
    function at(x, y) { return [L0.x + x * k, L0.y + y * k]; }
    return {
      ctx: ctx, k: k, ink: /^#[0-9a-f]{6}$/i.test(it.c) ? it.c : INK, bold: bold, thin: bold * 0.6, at: at,
      line: function (pts, c, w, dash) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash ? [10 * k, 9 * k] : []);
        ctx.beginPath();
        pts.forEach(function (p, i) { var q = at(p[0], p[1]); ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); });
        ctx.stroke();
      },
      disc: function (x, y, r, c) { var q = at(x, y); ctx.beginPath(); ctx.arc(q[0], q[1], r * k, 0, 2 * Math.PI); ctx.fillStyle = c; ctx.fill(); },
      /** Напис; y — середина рядка, side: 'left' | 'center'. Ширший за most — дрібніший. */
      text: function (s, x, y, o) {
        var px = (o.fs || FS) * k, q = at(x, y), size;
        ctx.setLineDash([]);
        ctx.font = (o.font || TEXT).replace('$', px + 'px');
        size = window.Frac.size(ctx, s, { strict: 1 });
        if (o.most && size.w > o.most * k) { px *= o.most * k / size.w; ctx.font = (o.font || TEXT).replace('$', px + 'px'); size = window.Frac.size(ctx, s, { strict: 1 }); }
        ctx.fillStyle = o.c || this.ink; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = px * 0.28;
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        window.Frac.put(ctx, s, q[0] - (o.side === 'center' ? size.w / 2 : 0), q[1] + (size.up - size.down) / 2, { halo: 1, strict: 1 });
      }
    };
  }

  function place(L0, s) { return L0.left + s * L0.cell; }

  /** «Змійка» над проміжком i: між точками — арка, з краю — півхвилі. */
  function arch(L0, i) {
    var r = L0.M.runs[i], last = L0.M.runs.length - 1, from = i ? 0 : 0.5, to = i < last ? 1 : 0.5, out = [];
    for (var j = 0; j <= 24; j++) {
      var t = from + (to - from) * j / 24;
      out.push([place(L0, i + j / 24), L0.axis - r.sign * ARCH * Math.sin(Math.PI * t)]);
    }
    return out;
  }
  function hatch(G, L0, i) {
    for (var x = place(L0, i) + 10; x + 22 <= place(L0, i + 1); x += 20) G.line([[x, L0.axis + 16], [x + 22, L0.axis - 16]], PALE, G.thin);
  }

  /** Де в проміжку знак: у крайніх — ближче до краю, бо там під «змійкою» вище. */
  function within(M, i) { var n = M.runs.length - 1; return !n || (i && i < n) ? 0.5 : i ? 0.74 : 0.26; }

  function drawSnake(G, L0) {
    L0.M.runs.forEach(function (r, i) {
      if (r.out || !r.sign) return;
      G.line(arch(L0, i), r.sign > 0 ? UP : DOWN, G.bold);
      G.text(r.sign > 0 ? '+' : '−', place(L0, i + within(L0.M, i)), L0.axis - r.sign * ARCH * 0.48, { side: 'center', fs: 46, font: SIGN, c: r.sign > 0 ? UP : DOWN });
    });
  }

  function drawAxis(G, L0, st) {
    var M = L0.M, end = WIDE - EDGE + 18, y = L0.axis;
    if (st >= 1) M.runs.forEach(function (r, i) { if (r.out) hatch(G, L0, i); });
    G.line([[L0.left - 10, y], [end, y]], G.ink, G.thin);
    G.line([[end - 16, y - 9], [end, y], [end - 16, y + 9]], G.ink, G.thin);
    if (st >= 3) M.runs.forEach(function (r, i) { if (r.sol) G.line([[place(L0, i), y], [place(L0, i + 1), y]], YES, G.bold * 2.4); });
    G.text(M.v, WIDE - 14, y + 30, { side: 'center', font: 'italic ' + TEXT });
  }

  /** Підпис точки — під віссю, з того боку, де «змійка» вгорі; з обох боків унизу — над віссю. */
  function label(M, i) {
    var l = M.runs[i].sign, r = M.runs[i + 1].sign, up = l < 0 && r < 0;
    return { y: up ? -1 : 1, x: l < 0 && r >= 0 ? 0.24 : r < 0 && l >= 0 ? -0.24 : 0 };
  }
  function drawPoints(G, L0, st) {
    L0.M.points.forEach(function (p, i) {
      var x = place(L0, i + 1), y = L0.axis, at = st >= 2 ? label(L0.M, i) : { x: 0, y: 1 }, tall = window.Frac.tall(p.s, { strict: 1 }) ? 48 : 36;
      G.disc(x, y, 12, st >= 3 && p.sol ? YES : G.ink);
      if (!p.full) G.disc(x, y, 7.5, '#ffffff');
      G.text(p.s, x + at.x * Math.min(L0.cell, 150), y + at.y * tall, { side: 'center', fs: 30, most: L0.cell * 0.9 });
    });
  }

  function drawTable(G, L0, it) {
    var M = L0.M, end = L0.rows[L0.rows.length - 1] + 28;
    M.points.forEach(function (p, i) { var x = place(L0, i + 1); G.line([[x, L0.axis + ARCH + 34], [x, end]], PALE, G.thin * 0.8, true); });
    M.rows.forEach(function (r, i) {
      G.text(r.s, EDGE, L0.rows[i], { fs: 30, most: 210 });
      r.signs.forEach(function (v, j) { if (v) G.text(v > 0 ? '+' : '−', place(L0, j + 0.5), L0.rows[i], { side: 'center', fs: 36, font: SIGN, c: v > 0 ? UP : DOWN }); });
    });
  }

  function drawDrop(G, L0, it) { var x = place(L0, I.place(L0.M, it.pr)); G.line([[x, L0.axis], [x, L0.probe - 26]], TRY, G.thin, true); }
  function drawProbe(G, L0, it) {
    var x = place(L0, I.place(L0.M, it.pr)), t = I.probe(L0.M, it.pr);
    G.disc(x, L0.axis, 15, '#ffffff'); G.disc(x, L0.axis, 11.5, TRY);
    G.text(t.s, Math.max(170, Math.min(WIDE - 170, x)), L0.probe, { side: 'center', c: TRY, fs: 32 });
  }

  I.draw = function (ctx, it, scale) {
    var L0 = I.layout(it), M = L0.M;
    if (!(L0.k > 0.004)) return;                                 // рамку стиснули в риску
    ctx.lineCap = ctx.lineJoin = 'round';
    var G = pen(ctx, L0, it, scale || 1);
    if (M.err) { G.text(String(it.ex), EDGE, 29, {}); G.text(M.err, EDGE, 87, { c: DOWN, fs: 28, most: WIDE - 2 * EDGE }); }
    else drawAll(G, L0, it, I.step(it));
    ctx.setLineDash([]);
  };
  function drawLines(G, L0, st) {
    var y = 0;
    L0.lines.forEach(function (l) {
      if (st >= l.st) G.text(l.s, EDGE, y + l.h / 2, { most: WIDE - 2 * EDGE, fs: l.small ? 30 : FS });
      y += l.h;
    });
  }
  function drawAll(G, L0, it, st) {
    drawLines(G, L0, st);
    if (probed(it)) drawDrop(G, L0, it);                         // під знаками: вони важливіші
    drawAxis(G, L0, st);
    if (st >= 2) drawSnake(G, L0);
    if (st >= 1) drawPoints(G, L0, st);
    if (st >= 2 && L0.rows.length) drawTable(G, L0, it);
    if (probed(it)) drawProbe(G, L0, it);
    if (st >= 3) G.text(L0.M.ans, EDGE, L0.ans, { c: YES, most: WIDE - 2 * EDGE });
  }

  /* ---------- Рука ---------- */

  /** За пробну точку взялись тут (x; y — дошка, reach — досяжність)? */
  I.grab = function (it, x, y, reach) {
    if (!probed(it)) return '';
    var L0 = I.layout(it);
    if (L0.M.err) return '';
    var r = Math.max(reach, 20 * L0.k), px = L0.x + place(L0, I.place(L0.M, it.pr)) * L0.k;
    return Math.abs(x - px) <= r && Math.abs(y - L0.y - L0.axis * L0.k) <= r ? 'pr' : '';
  };
  /** Куди повели: число під рукою; біля точки осі — сама точка. */
  I.drag = function (it, x) {
    var L0 = I.layout(it), s = ((x - L0.x) / L0.k - L0.left) / L0.cell, i = Math.round(s);
    return I.back(L0.M, i > 0 && i <= L0.M.points.length && Math.abs(s - i) * L0.cell < 14 ? i : s);
  };

  window.Intervals = I;
})();
