/* Множина точок, які задовольняють систему: крива рівняння з проколами й кінцями, область нерівностей,
   і скільки розв'язків на кожному рівні — «при яких a система має єдиний розв'язок».

   Умови готує relation.js. Тут — лише числа, зате точні: криву ведемо точками, а кожну межу (ОДЗ, друга умова,
   вершина) шукаємо діленням навпіл до останнього знака. Тож прокіл стоїть у (√2; 2 − 2√2), а не «десь біля».

   Шлях — { pts, on(i, t) }: точки по порядку й сама крива між i-ю та наступною (t від 0 до 1). Ним іде і крива
   рівняння, і вертикальна пряма, і рівень a = 0,5. Усе, що на шляху міняється, знаходить одна функція cuts. */
(function () {
  'use strict';

  var L = {};
  var LINE = 1e5;                      // «уся пряма»: далі коренів не шукаємо

  /* ---------- Числа ---------- */

  /** Останнє t, де is ще справджується: is(0) — так, is(1) — ні. n — скільки разів ділити навпіл. */
  function last(is, n) {
    for (var lo = 0, hi = 1, k = n || 52; k; k--) { var m = (lo + hi) / 2; if (is(m)) lo = m; else hi = m; }
    return lo;
  }

  var GOLD = (Math.sqrt(5) - 1) / 2;
  /** Де f найменша між a і b. */
  function lowest(f, a, b) {
    var h = (b - a) * 1e-3, lo = a + h, hi = b - h, c = b - GOLD * (b - a), d = a + GOLD * (b - a), fc = f(c), fd = f(d);
    for (var k = 0; k < 70; k++) {
      if (fc < fd) { b = d; d = c; fd = fc; c = b - GOLD * (b - a); fc = f(c); }
      else { a = c; c = d; fc = fd; d = a + GOLD * (b - a); fd = f(d); }
    }
    var x = (a + b) / 2;
    return x > lo && x < hi ? polished(f, x, h) : x;                                 // за краї не заглядаємо: шляху там уже немає
  }
  /** Дно гладкої ями: поділ відрізка чує його лише до 1e−8, парабола через три точки — до кінця. Для зламу — не краще, лишаємо. */
  function polished(f, x, h) {
    var l = f(x - h), m = f(x), r = f(x + h), y = x - h / 2 * (r - l) / (r - 2 * m + l);
    return Math.abs(y - x) < h && f(y) <= m + 1e-13 * Math.max(Math.abs(l), Math.abs(r)) ? y : x;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function between(A, B, t) { return [lerp(A[0], B[0], t), lerp(A[1], B[1], t)]; }

  /* ---------- Система ---------- */

  /**
   * rows — Relation.read(…) кожного рядка, up — літера вертикальної осі.
   * → { up, eqs: [{ row, alts }], rel, dom }: умова — { op, f(x, p), row }, alts — «або» (випадки).
   */
  L.system = function (rows, up) {
    var env = {}, S = { up: up, eqs: [], rel: [], dom: [] };
    function at(f) { return function (x, p) { env.x = x; env[up] = p; return f(env); }; }
    function make(c, row) { return { op: c.op, f: at(Relation.gap(c)), row: row, c: c }; }
    S.many = function (list, row) { return list.map(function (c) { return make(c, row); }); };
    /** Рівняння — степенями letter: { deg, c }, c — функції другої літери (err — їхня похибка); deg 3 — так не записати. */
    function powers(q, letter) {
      var P = Relation.powers(q, letter), other = letter === 'x' ? up : 'x';
      function of(f) { return function (v) { env[letter] = 0; env[other] = v; return f(env); }; }
      return P ? { deg: P.deg, c: P.c.map(function (f) { var g = of(f); g.err = of(f.err); return g; }) } : { deg: 3, c: [] };
    }
    /** Випадок { eq, own, need, deg, c }: c₂p² + c₁p + c₀ = 0, c — функції x. byX — те саме щодо x, c — функції p. */
    function one(q, row) {
      var P = powers(q, up);
      return { eq: make({ op: '=', a: q.a, b: q.b }, row), own: S.many(q.own, row), need: S.many(q.need, row), deg: P.deg, c: P.c, byX: powers(q, 'x') };
    }
    function cases(qs, row) {
      function flat(list, f) { return list.reduce(function (out, q) { return out.concat(f(q)); }, []); }
      return flat(flat(qs, function (q) { return Relation.cases(q, up); }), function (q) {
        var got = one(q, row), out = got.deg > 2 && Relation.peel(q, up);
        return out ? out.map(function (w) { return one(w, row); }) : got;
      });
    }
    /** Рівняння c.a = c.b → випадки. Спрощення буває гірше: ln x = a·x стає x = e^{ax}, де a вже не виразити, — тоді беремо як є. */
    S.alts = function (c, row) {
      function odd(q) { return q.deg > 2; }
      var simple = cases(Relation.border(c), row), raw = simple.some(odd) && cases(Relation.asIs(c), row);
      return raw && !raw.some(odd) ? raw : simple;
    };
    /** 0 = 0: такий рядок нічого не вимагає. */
    function always(q) { return !q.deg && !q.byX.deg && Math.abs(q.c[0](0)) < 1e-9; }
    rows.forEach(function (r, i) {
      S.wild = S.wild || Relation.wild(r.src.a) || Relation.wild(r.src.b);
      S.dom = S.dom.concat(S.many(r.dom, i));
      S.rel = S.rel.concat(S.many(r.rel, i));
      var alts = r.kind === 'eq' ? S.alts(r.src, i) : [];
      if (r.kind === 'eq' && !alts.length) S.dom = S.dom.concat(S.many(r.alts[0].own, i));         // 1/x = 0: не справджується ніде
      if (alts.length && !alts.some(always)) S.eqs.push({ row: i, alts: alts });
    });
    return S;
  };

  /* ---------- Умови в точці ---------- */

  var FITS = { '=': [0], '!=': [-1, 1], '<': [-1], '<=': [-1, 0], '>': [1], '>=': [0, 1] };
  function state(c, P) { return Math.sign(c.f(P[0], P[1])); }
  /** tol — що ще вважати нулем: на критичному рівні точка стоїть на межі. */
  function fits(c, P, tol) {
    var v = c.f(P[0], P[1]);
    return FITS[c.op].indexOf(Math.abs(v) <= (tol || 0) ? 0 : Math.sign(v)) >= 0;
  }
  function all(conds, P, tol) { return conds.every(function (c) { return fits(c, P, tol); }); }

  /* ---------- Шлях: де на ньому щось міняється ---------- */

  function place(path, s) {
    var i = Math.min(Math.floor(s), path.pts.length - 2);
    return s === i ? path.pts[i] : s === i + 1 ? path.pts[i + 1] : path.on(i, s - i);
  }

  /** Той самий стан; NaN (0/0 уздовж усієї вертикалі) — теж стан, а не щоразу новий. */
  function still(a, b) { return a === b || (a !== a && b !== b); }

  /** Переходи умови через межу й дотики до неї. */
  function changes(path, c, k, tol, out) {
    var v = path.pts.map(function (P) { return c.f(P[0], P[1]); }), st = v.map(Math.sign);
    function size(i) { var m = Math.max(Math.abs(v[i]), Math.abs(v[i + 1])); return isFinite(m) ? m : 0; }
    for (var i = 0; i < v.length - 1; i++) {
      if (!still(st[i], st[i + 1])) { var t = passed(path, c, i, st[i], st[i + 1]); out.push({ s: i + t, P: path.on(i, t), k: k, size: size(i) }); }
      else if (touching(v, st, i)) touch(path, c, k, i, tol, size(i), out);
    }
  }
  /** Де між точками i та i + 1 умова переходить від стану was до next. Нуль має завширшки похибку округлення — беремо його середину. */
  function passed(path, c, i, was, next) {
    function is(t, st) { return still(state(c, path.on(i, t)), st); }
    var l = last(function (t) { return is(t, was); }), r = 1 - last(function (t) { return is(1 - t, next); });
    return (l + r) / 2;
  }
  /** Чи може умова між сусідами i торкнутися нуля: |v| тут найменше і досить мале. */
  function touching(v, st, i) {
    var m = Math.abs(v[i]), l = Math.abs(v[i - 1]), r = Math.abs(v[i + 1]);
    return st[i] * st[i] === 1 && st[i - 1] === st[i] && m <= l && m <= r && m < 0.9 * Math.max(l, r);
  }
  function touch(path, c, k, i, tol, size, out) {
    function far(s) { var P = place(path, s); return Math.abs(c.f(P[0], P[1])); }
    var s = lowest(far, i - 1, i + 1);
    if (far(s) <= tol + 1e-13 * size) out.push({ s: s, P: place(path, s), k: k, size: size });
  }

  var JOIN = 2e-3;                     // ближче, ніж дві тисячні кроку, — одна точка
  /** Зміни, що стоять в одному місці, — разом: { s, P, size: { номер умови: якою великою вона є поруч } }. */
  function joined(path, list) {
    var out = [];
    list.sort(function (a, b) { return a.s - b.s; }).forEach(function (c) {
      var g = out[out.length - 1];
      if (!g || c.s - g.to > JOIN) out.push(g = { all: [] });
      g.all.push(c);
      g.to = c.s;
    });
    return out.map(function (g) {
      var size = {};
      g.all.forEach(function (c) { size[c.k] = c.size; });
      return { s: g.all[0].s, P: g.all[0].P, size: size };      // P — окремо: s = 1200,5… уже без останніх знаків
    });
  }

  function cuts(path, conds, tol) {
    var out = [];
    conds.forEach(function (c, k) { changes(path, c, k, tol || 0, out); });
    return joined(path, out);
  }

  /** Чи справджуються умови в самій точці зміни: та, що тут міняється, — рівність (коли це не розрив). */
  function met(cut, conds, tol) {
    return conds.every(function (c, k) { return fits(c, cut.P, (tol || 0) + (cut.size[k] || 0) * 1e-6); });
  }

  /** Шматки між змінами: [{ a, b, mid }]. */
  function runs(path, list) {
    var s = [0].concat(list.map(function (c) { return c.s; }), path.pts.length - 1);
    return s.slice(1).map(function (b, i) { return { a: s[i], b: b, mid: (s[i] + b) / 2 }; });
  }

  /** Частина шляху від s = a до s = b — теж шлях. */
  function part(path, a, b) {
    for (var i = Math.floor(a) + 1, at = [a]; i < b; i++) at.push(i);
    at.push(b);
    return {
      noise: path.noise,
      pts: at.map(function (s) { return place(path, s); }),
      on: function (i, t) { return place(path, lerp(at[i], at[i + 1], t)); }
    };
  }

  /* ---------- Криві ---------- */

  /** Пряма p = level чи x = level — точками. */
  function straight(A, B, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) pts.push(between(A, B, i / n));
    return { pts: pts, on: function (i, t) { return between(pts[i], pts[i + 1], t); } };
  }

  var FAR = Math.log(2 * LINE / 5);    // уся пряма: густо біля нуля, далі — дедалі рідше
  function spread(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(5 * Math.sinh(-FAR + (i + 0.37) * 2 * FAR / n));
    return out;
  }
  var WHOLE = spread(2400);
  function whole(at) {
    return { wide: true, pts: WHOLE.map(at), on: function (i, t) { return at(lerp(WHOLE[i], WHOLE[i + 1], t)); } };
  }
  function level(p) { return whole(function (x) { return [x, p]; }); }

  /** p = −c₀/c₁. Де дріб скоротився (0/0), — те, до чого F прямує. Коефіцієнт c₁, менший за власну похибку, — нуль: який у нього
      знак, невідомо, і без цього крива в a·(x² − 2x + 1) = 1 біля x = 1 стрибала б угору. */
  function heights(q) {
    function raw(x) {
      var b = q.c[1](x);
      return Math.abs(b) < 1e-6 && Math.abs(b) < 4 * q.c[1].err(x) ? NaN : -q.c[0](x) / b;
    }
    raw.noise = solved(q, function (c) { return -c[0] / c[1]; }).noise;
    /** Обабіч x — те саме, і на двох відстанях: ln x² обабіч нуля теж однаковий, але тікає. */
    function around(x, v) {
      var side = [-1e-6, 1e-6, -1e-8, 1e-8].map(function (d) { return raw(x + d); }), m = (side[0] + side[1]) / 2;
      return side.every(function (w) { return Math.abs(w - m) <= 1e-3 * (1 + Math.abs(m)); }) ? m : v;
    }
    function F(x) { var v = raw(x); return isFinite(v) ? v : around(x, v); }
    F.noise = raw.noise;
    return F;
  }
  /** Коефіцієнти в точці x → число за формулою G. noise — похибка: наскільки воно зсунеться, коли зсунути коефіцієнти на їхню. */
  function solved(q, G) {
    function at(x) { return q.c.map(function (f) { return f(x); }); }
    function F(x) { return G(at(x)); }
    F.noise = function (x) {
      var c = at(x), p = G(c);
      return q.c.reduce(function (sum, f, i) { var d = c.slice(); d[i] += f.err(x); return sum + Math.abs(G(d) - p); }, 0);
    };
    return F;
  }

  /** Графік p = F(x) у вікні: злами й круті місця — густіше, на розриві — новий шлях. */
  function graph(F, W) {
    var H = W.yb - W.ya, n = 240, all = [], now = null;
    function side(p) { return isFinite(p) ? (p > W.yb + H / 4 ? 1 : p < W.ya - H / 4 ? -1 : 0) : 2; }
    /** Чи весь шматок поза вікном з одного боку. */
    function away(p, q, r) { return side(p) !== 0 && side(p) === side(q) && side(q) === side(r); }
    function split(x, p, X, P, deep) {
      var m = (x + X) / 2, q = F(m), smooth = Math.abs(q - (p + P) / 2) <= H / 2500;
      if (away(p, q, P)) now = null;
      else if (smooth || (!deep && Math.abs(P - p) <= H / 20)) add(x, p, X, P);
      else if (deep) { split(x, p, m, q, deep - 1); split(m, q, X, P, deep - 1); }
      else now = null;
    }
    function add(x, p, X, P) {
      if (!now) all.push(now = [[x, p]]);
      now.push([X, P]);
    }
    for (var i = 0; i < n; i++) {
      var x = lerp(W.xa, W.xb, i / n), X = lerp(W.xa, W.xb, (i + 1) / n);
      split(x, F(x), X, F(X), 14);
    }
    return all.map(function (pts) { return traced(F, pts); });
  }
  function traced(F, pts) {
    return { pts: pts, F: F, noise: F.noise, on: function (i, t) { var x = lerp(pts[i][0], pts[i + 1][0], t); return [x, F(x)]; } };
  }

  /* ---------- Крива, з якої параметр не виразити: коло, |x| + |y| = 2 ----------
     Сітка на вікні; на кожному її ребрі, де функція міняє знак, — точка кривої (діленням навпіл), у клітинці — відрізок
     між ними. Відрізки зчіплюємо в ланцюжки й згущуємо там, де крива від них відходить. */

  var NX = 96, NY = 72;
  function contour(f, W) {
    var hx = (W.xb - W.xa) / NX, hy = (W.yb - W.ya) / NY, v = [], links = {}, spot = {};
    // сітка трохи зсунута: щоб осі й цілі числа не лягали просто на її вузли
    function node(i, j) { return [W.xa + (i - 0.37) * hx, W.ya + (j - 0.43) * hy]; }
    for (var j = 0; j <= NY + 1; j++) for (var i = 0; i <= NX + 1; i++) { var P = node(i, j); v.push(f(P[0], P[1])); }
    function val(i, j) { return v[j * (NX + 2) + i]; }

    /** Перетин кривої з ребром від (i, j) праворуч (up = 0) чи вгору (1): його номер, або 0. */
    function edge(i, j, up) {
      var id = 2 * (j * (NX + 2) + i) + up + 1, a = val(i, j), b = val(i + 1 - up, j + up);
      if ((a >= 0) === (b >= 0)) return 0;
      if (!(id in spot)) spot[id] = rooted(f, node(i, j), node(i + 1 - up, j + up), Math.max(Math.abs(a), Math.abs(b)));
      return spot[id] ? id : 0;
    }
    function link(a, b) { if (a && b) { (links[a] = links[a] || []).push(b); (links[b] = links[b] || []).push(a); } }
    function cell(i, j) {
      var E = [edge(i, j, 0), edge(i + 1, j, 1), edge(i, j + 1, 0), edge(i, j, 1)], on = E.filter(Boolean);
      if (on.length < 4) return on.length === 2 && link(on[0], on[1]);
      var C = between(node(i, j), node(i + 1, j + 1), 0.5), same = (f(C[0], C[1]) >= 0) === (val(i, j) >= 0);
      link(E[0], E[same ? 1 : 3]);
      link(E[2], E[same ? 3 : 1]);
    }
    for (j = 0; j <= NY; j++) for (i = 0; i <= NX; i++) cell(i, j);

    return chains(links).map(function (ids) {
      return dense(f, ids.map(function (id) { return spot[id]; }), hx, hy);
    });
  }

  /** Точка між A і B, де f = 0; null — там розрив, а не нуль. size — якою великою f є на кінцях. */
  function rooted(f, A, B, size) {
    var was = f(A[0], A[1]) >= 0;
    var P = between(A, B, last(function (t) { var M = between(A, B, t); return (f(M[0], M[1]) >= 0) === was; }));
    return Math.abs(f(P[0], P[1])) <= 1e-6 * size ? P : null;
  }

  /** Звʼязки «ребро — ребро» → ланцюжки: спершу ті, що мають кінці, далі — замкнені (перша точка повторюється). */
  function chains(links) {
    var seen = {}, ids = Object.keys(links), out = [];
    function walk(id) {
      for (var way = []; id && !seen[id];) { seen[id] = 1; way.push(id); id = links[id].filter(free)[0]; }
      return way;
    }
    function free(id) { return !seen[id]; }
    ids.forEach(function (id) { if (free(id) && links[id].length === 1) out.push(walk(id)); });
    ids.forEach(function (id) { if (free(id)) { var way = walk(id); out.push(way.concat(way[0])); } });
    return out.filter(function (way) { return way.length > 1; });
  }

  /** Ламана, згущена там, де крива від неї відходить. Відхилення міряємо в клітинках сітки. */
  function dense(f, pts, hx, hy) {
    /** Точка кривої навпроти точки хорди AB: ідемо впоперек неї. */
    function foot(A, B, t) {
      var C = between(A, B, t), u = (B[0] - A[0]) / hx, w = (B[1] - A[1]) / hy;
      function off(d) { return [C[0] - w * d * hx, C[1] + u * d * hy]; }
      function sign(d) { var P = off(d); return f(P[0], P[1]) >= 0; }
      for (var d = 1 / 64, was = sign(0); d <= 1; d *= 4) {
        var to = sign(d) !== was ? d : sign(-d) !== was ? -d : 0;
        if (to) { var k = to * last(function (z) { return sign(to * z) === was; }); return { P: off(k), off: Math.abs(k) * Math.sqrt(u * u + w * w) }; }
      }
      return { P: C, off: 0 };
    }
    function fill(A, B, deep, out) {
      var M = foot(A, B, 0.5);
      if (M.off < 0.02 || !deep) return;
      fill(A, M.P, deep - 1, out); out.push(M.P); fill(M.P, B, deep - 1, out);
    }
    var all = [pts[0]];
    for (var i = 1; i < pts.length; i++) { fill(pts[i - 1], pts[i], 6, all); all.push(pts[i]); }
    return { pts: all, on: function (i, t) { return foot(all[i], all[i + 1], t).P; } };
  }

  /** Вертикалі рівняння: x, за яких підходить будь-яке p. axis — вісь x, де їх шукати. */
  function walls(q, axis) {
    var zero = q.c.slice(0, q.deg + 1).map(function (f) { return { op: '=', f: f }; });
    /** 0,9999999999999998 замість 1 — і поруч ділення на 1e−16: беремо круглий сусід, якщо нуль у ньому не гірший. */
    function round(x) {
      var r = +x.toPrecision(13);
      return zero.every(function (c) { return Math.abs(c.f(r, 0)) <= Math.abs(c.f(x, 0)); }) ? r : x;
    }
    return cuts(axis, zero).filter(function (c) { return met(c, zero); }).map(function (c) { return round(c.P[0]); });
  }
  /** Усі шляхи одного рівняння у вікні: графік p = F(x), вертикальні прямі або неявна крива. */
  function paths(q, W) {
    if (q.deg > 1) return contour(q.eq.f, W);
    var up = walls(q, straight([W.xa, 0], [W.xb, 0], 400)).map(function (x) { return straight([x, W.ya], [x, W.yb], 120); });
    return q.deg ? graph(heights(q), W).concat(up) : up;
  }

  /** Вершини й западини шляху: { P, flat } — flat, коли з одного боку він рівний: тоді це місце, де рівне кінчається. */
  function tops(path) {
    var P = path.pts, out = [];
    function put(s, flat) { out.push({ P: place(path, s), flat: flat }); }
    function rise(i) { return P[i][1] - P[i - 1][1]; }
    /** Підйом і спуск — лише брижі похибки, а не вершина. */
    function ripple(a, b, x) { return !!path.noise && Math.min(Math.abs(a || b), Math.abs(b || a)) <= 8 * path.noise(x); }
    for (var i = 1; i < P.length - 1; i++) {
      var a = rise(i), b = rise(i + 1);
      if (Math.sign(a) === Math.sign(b) || ripple(a, b, P[i][0])) continue;
      if (a && b) put(lowest(function (s) { return (a > 0 ? -1 : 1) * place(path, s)[1]; }, i - 1, i + 1), false);
      else { var s = brink(path, i, a ? -1 : 1); if (s !== null) put(s, true); }
    }
    return out;
  }
  /** Де від i-ї точки в бік way рівне кінчається. eˣ на −∞ теж рівне, але лише для машини: воно відходить від нуля ледь-ледь — тоді null. */
  function brink(path, i, way) {
    var p = path.pts[i][1], e = 1e-13 * (1 + Math.abs(p));
    function off(s) { return Math.abs(place(path, s)[1] - p); }
    var s = i + way * last(function (t) { return off(i + way * t) <= e; });
    return off(s + 0.01 * way) > 10 * e ? s : null;
  }

  /* ---------- Рівняння: де на кривій — розвʼязок ---------- */

  /** Умови до кривої q: власні (без них і спрощеного рівняння немає), ОДЗ, решта системи. */
  function terms(S, q) {
    var odz = q.need.concat(S.dom), own = q.own.length;
    return { list: q.own.concat(odz, S.rel), own: own, odz: own + odz.length };
  }
  /** Що це за місце кривої: розвʼязок, відрізане ОДЗ, поза рештою умов чи нічого. */
  function standing(T, P) {
    for (var k = 0; k < T.list.length; k++) if (!fits(T.list[k], P)) return k < T.own ? 'none' : k < T.odz ? 'odz' : 'out';
    return 'ok';
  }

  /** Сусідні шматки з однаковим станом — однією лінією. */
  function strokes(path, list, stand, row) {
    var out = [];
    runs(path, list).forEach(function (r) {
      var st = stand(place(path, r.mid)), was = out[out.length - 1];
      if (was && was.st === st) was.b = r.b; else out.push({ st: st, a: r.a, b: r.b });
    });
    return out.filter(function (r) { return r.st !== 'none'; }).map(function (r) { return { row: row, st: r.st, pts: part(path, r.a, r.b).pts }; });
  }

  /**
   * Кінці, проколи й окремі точки: [{ x, y, full }]. on(P) — чи шлях тут у розвʼязку; here(cut) — чи входить сама
   * точка зміни: так, ні чи null — тут не входить увесь шлях (межа строгої нерівності), і проколу в ньому не буває.
   */
  function turns(path, list, on, here) {
    var ok = runs(path, list).map(function (r) { return on(place(path, r.mid)); }), out = [];
    list.forEach(function (c, i) {
      var sides = ok[i] + ok[i + 1], full = here(c);
      if (sides === 1 || (sides === 2 && full === false) || (!sides && full)) out.push({ x: c.P[0], y: c.P[1], full: !!full, end: sides === 1 });
    });
    return out;
  }
  function marks(path, list, conds) {
    return turns(path, list, function (P) { return all(conds, P); }, function (c) { return met(c, conds); });
  }

  /** Усі набори «по одному рівнянню-варіанту з кожного рядка». Перше в наборі — найпростіше: ним і йдемо. */
  function choices(S) {
    return S.eqs.reduce(function (sets, e) {
      return sets.reduce(function (out, set) { return out.concat(e.alts.map(function (q) { return set.concat(q); })); }, []);
    }, [[]]).map(function (set) { return set.sort(function (a, b) { return a.deg - b.deg; }); });
  }
  /** Чого вимагає набір, крім першого рівняння: решта рівнянь, їхні умови, ОДЗ, нерівності. */
  function rest(S, set) {
    return set.reduce(function (out, q, i) { return out.concat(i ? q.eq : [], q.own, q.need); }, []).concat(S.dom, S.rel);
  }

  function curves(S, W, out) {
    S.eqs.forEach(function (e) {
      e.alts.forEach(function (q) {
        var T = terms(S, q);
        q.trace = paths(q, W);
        q.trace.forEach(function (path) {
          out.lines = out.lines.concat(strokes(path, cuts(path, T.list), function (P) { return standing(T, P); }, e.row));
        });
      });
    });
    S.eqs.forEach(function (e) { out.marks = out.marks.concat(points({ eqs: [e], dom: S.dom, rel: S.rel }, W, S.up !== 'y')); });
    // кілька рівнянь: ще й точки, де вони справджуються разом
    if (S.eqs.length > 1) out.marks = out.marks.concat(points(S, W).map(function (m) { m.sol = true; return m; }));
  }

  /** Особливі точки розвʼязку на вже прокладених кривих. high — і вершини: на осі параметра це й є «a = −1». */
  function points(S, W, high) {
    var out = [];
    choices(S).forEach(function (set) {
      var conds = rest(S, set);
      set[0].trace.forEach(function (path) {
        out = out.concat(marks(path, cuts(path, conds), conds), high ? summits(path, conds) : []);
      });
      if (set[0].deg > 1) out = out.concat(lonely(set[0].eq.f, W, conds));
    });
    return settled(S, out, W);
  }
  function summits(path, conds) {
    return tops(path).filter(function (t) { return !t.flat && all(conds, t.P); }).map(function (t) { return { x: t.P[0], y: t.P[1], full: true, top: true }; });
  }

  /** Точки у вікні, без зайвих; порожня, крізь яку проходить інша гілка розвʼязку, — не прокіл. */
  function settled(S, list, W) {
    var ex = (W.xb - W.xa) * 1e-6, ey = (W.yb - W.ya) * 1e-6;
    function here(m, n) { return n !== m && Math.abs(m.x - n.x) < ex && Math.abs(m.y - n.y) < ey; }
    /** Два кінці зійшлися — крива йде далі іншою гілкою. */
    function joint(m, n) { return m.full && m.end && n.end && m.k === n.k; }
    /** Те саме вже є; вершина — там, де кінець чи прокіл. */
    function spare(m, i) {
      return list.some(function (n, j) { return here(m, n) && ((m.top && !n.top) || (m.full === n.full && (j < i || joint(m, n)))); });
    }
    return list.filter(function (m, i) {
      if (m.x < W.xa - ex || m.x > W.xb + ex || m.y < W.ya - ey || m.y > W.yb + ey) return false;
      return !spare(m, i) && (m.full || !S.eqs.length || !solves(S, [m.x, m.y]));
    });
  }
  /** Чи точка — розвʼязок хоч якогось набору. */
  function solves(S, P) {
    return choices(S).some(function (set) { return fits(set[0].eq, P, 1e-9) && all(rest(S, set), P, 1e-9); });
  }

  /** Окремі точки, де f торкається нуля, не міняючи знака: x² + y² = 0. */
  function lonely(f, W, conds) {
    var hx = (W.xb - W.xa) / 48, hy = (W.yb - W.ya) / 36, out = [];
    function size(P) { return Math.abs(f(P[0], P[1])); }
    function round(P, r) {
      return [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(function (d) { return [P[0] + d[0] * hx * r, P[1] + d[1] * hy * r]; });
    }
    function sink(P) {
      for (var r = 1, v = size(P); r > 1e-14; r /= 2) {
        for (var go = true; go;) { go = false; round(P, r).forEach(function (Q) { if (size(Q) < v) { P = Q; v = size(Q); go = true; } }); }
      }
      return P;
    }
    for (var i = 0; i < 48; i++) for (var j = 0; j < 36; j++) {
      var P = [W.xa + (i + 0.63) * hx, W.ya + (j + 0.57) * hy], v = size(P), ring = round(P, 1), top = Math.max.apply(null, ring.map(size));
      if (ring.some(function (Q) { return size(Q) < v || (f(Q[0], Q[1]) >= 0) !== (f(P[0], P[1]) >= 0); })) continue;
      P = sink(P);
      if (size(P) <= 1e-13 * top && all(conds, P, 1e-7)) out.push({ x: P[0], y: P[1], full: true });
    }
    return out;
  }

  /* ---------- Нерівності: область ---------- */

  /** Область, де справджуються всі умови: многокутники. Клітинки, крізь які йде межа, — дрібніші. */
  function region(conds, W) {
    var nx = 80, ny = 60, hx = (W.xb - W.xa) / nx, hy = (W.yb - W.ya) / ny, out = [], solid = conds.filter(function (c) { return c.op !== '!='; });
    var nodes = solid.map(function (c) {                       // вузли — раз: сусідні клітинки мають спільні кути
      var on = [];
      for (var j = 0; j <= ny; j++) for (var i = 0; i <= nx; i++) on.push(inside(c, [W.xa + i * hx, W.ya + j * hy]) ? 1 : 0);
      return on;
    });
    /** Клітинка сітки: 4 — уся в області, 0 — поза нею, 1 — крізь неї йде межа. */
    function whole(i, j) {
      for (var k = 0, at = j * (nx + 1) + i, all = 4; k < nodes.length; k++) {
        var n = nodes[k][at] + nodes[k][at + 1] + nodes[k][at + nx + 1] + nodes[k][at + nx + 2];
        if (!n) return 0;
        if (n < 4) all = 1;
      }
      return all;
    }
    function box(x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
    function cell(x, y, w, h, deep) {
      var Q = box(x, y, w, h), mixed = [];
      for (var k = 0; k < solid.length; k++) {
        var on = Q.filter(function (P) { return inside(solid[k], P); }).length;
        if (!on) return null;
        if (on < 4) mixed.push(solid[k]);
      }
      if (!mixed.length) return Q;
      if (!deep || mixed.every(function (c) { return even(c, Q, w, h); })) { out.push(mixed.reduce(clip, Q)); return null; }
      w /= 2; h /= 2; deep--;
      [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(function (P) { var full = cell(P[0], P[1], w, h, deep); if (full) out.push(full); });
      return null;
    }
    for (var j = 0; j < ny; j++) {
      for (var i = 0, row = null; i < nx; i++) {
        var kind = whole(i, j), x = W.xa + i * hx, y = W.ya + j * hy, full = kind === 4 ? box(x, y, hx, hy) : kind ? cell(x, y, hx, hy, 3) : null;
        if (full && row) { row[1] = full[1]; row[2] = full[2]; } else if (full) out.push(row = full); else row = null;
      }
    }
    return out.filter(function (P) { return P.length > 2; });
  }
  /** Для площі: сама межа нічого не важить, тож «>» і «≥» — те саме. */
  function inside(c, P) { var v = c.f(P[0], P[1]); return c.op.charAt(0) === '>' ? v >= 0 : v <= 0; }
  /** Чи межа в клітинці w × h — майже пряма: посередині між її перетинами з краями вона теж є. */
  function even(c, Q, w, h) {
    var X = Q.map(function (A, i) { return crossed(c, A, Q[(i + 1) % 4]); }).filter(Boolean);
    var M = between(X[0], X[1], 0.5), u = (X[1][0] - X[0][0]) / w, v = (X[1][1] - X[0][1]) / h, d = 0.05 / (Math.sqrt(u * u + v * v) || 1);
    return inside(c, [M[0] - v * d * w, M[1] + u * d * h]) !== inside(c, [M[0] + v * d * w, M[1] - u * d * h]);
  }
  /** Де межа перетинає відрізок AB; null — не перетинає. */
  function crossed(c, A, B) {
    var a = inside(c, A);
    return a === inside(c, B) ? null : between(A, B, last(function (t) { return inside(c, between(A, B, t)) === a; }, 26));
  }
  function clip(Q, c) {
    var out = [];
    Q.forEach(function (A, i) {
      var X = crossed(c, A, Q[(i + 1) % Q.length]);
      if (inside(c, A)) out.push(A);
      if (X) out.push(X);
    });
    return out;
  }

  /**
   * Межі нерівностей: де межа торкається спільної області — ok; пунктир — коли сама вона в розвʼязок не входить.
   * → { edges, marks }: marks — кути області, де одна межа змінює іншу.
   */
  function borders(S, W) {
    var list = S.rel.concat(S.dom), out = { edges: [], marks: [] }, ex = (W.xb - W.xa) * 1e-5, ey = (W.yb - W.ya) * 1e-5;
    function about(P) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { return all(list, [P[0] + d[0] * ex, P[1] + d[1] * ey]); }); }
    list.forEach(function (c, i) {
      S.alts(c.c, c.row).forEach(function (q) {
        var others = q.own.concat(q.need), conds = others.concat(list.filter(function (d) { return d !== c; }));
        function stand(P) {
          if (!all(others, P)) return 'none';
          return all(list, P, 1e-9) ? 'ok' : about(P) ? 'ok dash' : 'out';
        }
        paths(q, W).forEach(function (path) {
          var at = cuts(path, conds);
          strokes(path, at, stand, c.row).forEach(function (l) {
            l.dash = l.st === 'ok dash' || (l.st === 'out' && strict(c));
            l.st = l.st.split(' ')[0];
            l.odz = i >= S.rel.length;
            out.edges.push(l);
          });
          if (c.op !== '!=') turns(path, at, function (P) { return stand(P).slice(0, 2) === 'ok'; }, function (cut) { return strict(c) ? null : met(cut, conds); })
            .forEach(function (m) { m.k = i; out.marks.push(m); });
        });
      });
    });
    out.marks = settled(S, out.marks, W);
    return out;
  }
  function strict(c) { return c.op === '<' || c.op === '>' || c.op === '!='; }

  /** Умови самих нерівностей системи (з їхнім ОДЗ) — без рядків-рівнянь. */
  function unequal(S) {
    var rows = {};
    S.eqs.forEach(function (e) { rows[e.row] = 1; });
    return { up: S.up, eqs: [], rel: S.rel, dom: S.dom.filter(function (c) { return !rows[c.row]; }), alts: S.alts, many: S.many };
  }

  /**
   * Усе, що треба намалювати у вікні W = { xa, xb, ya, yb }:
   * lines — криві рівнянь { row, st: ok | out | odz, pts }; marks — точки { x, y, full, sol, top };
   * area — многокутники області нерівностей; edges — її межі { row, st, dash, odz, pts }.
   */
  L.solve = function (S, W) {
    var out = { lines: [], marks: [], area: [], edges: [] }, U = unequal(S);
    if (S.eqs.length) curves(S, W, out);
    if (S.rel.length) {
      var B = borders(U, W);
      out.area = region(U.rel.concat(U.dom), W);
      out.edges = B.edges;
      if (!S.eqs.length) out.marks = B.marks;
    }
    return out;
  };

  /** ОДЗ на площині: area — заборонене, lines — межа дозволеного (пунктир — коли сама вона не входить). */
  L.odz = function (S, W) {
    return {
      area: S.dom.reduce(function (out, c, i) {          // що забороняє ця умова, але ще не заборонили попередні
        return c.op === '!=' ? out : out.concat(region(S.dom.slice(0, i).concat({ op: c.op.charAt(0) === '>' ? '<' : '>', f: c.f }), W));
      }, []),
      lines: borders({ up: S.up, eqs: [], rel: [], dom: S.dom, alts: S.alts }, W).edges.filter(function (l) { return l.st === 'ok'; })
    };
  };

  /** Кілька рівнянь не системою, а «котресь із них»: усі графіки площини. ОДЗ у кожного своє — воно в самих випадках (own). */
  L.any = function (rows, up) {
    var S = L.system([], up), alts = [];
    rows.forEach(function (r, i) {
      if (r.kind === 'eq') alts = alts.concat(S.alts(r.src, i));
    });
    S.eqs = [{ row: 0, alts: alts }];
    return S;
  };

  /* ---------- Рівень: розвʼязки за сталого параметра ----------
     Криву p = F(x) ділимо на шматки, де F лише росте або лише спадає: їхні межі — вершини, полюси, край ОДЗ, друга умова.
     Для кожного знаємо, звідки й докуди йде рівень, хай і до нескінченності, — тож p перетинає шматок рівно раз, якщо
     лежить між його кінцями. Так «ln x = a має корінь завжди» — рахунок, а не проба: корінь буває й за мільйон. */

  /** Одне й те саме число; p — скінченне. */
  function close(p, q) { return Math.abs(p - q) <= 1e-7 * (1 + Math.abs(p)); }

  /** Значення F дедалі ближче до x0 збоку way, доки їм можна вірити: кроки 10, 100, 10⁴, 10⁸ … (не рівно 10 — щоб круглі числа не збіглися випадком). */
  function approach(F, x0, way) {
    for (var e = 1, out = []; e <= 256; e *= 2) {
      var x = isFinite(x0) ? x0 + way * Math.pow(9.7, -e) : -way * Math.pow(9.7, e), p = F(x);
      if (isNaN(p) || Math.abs(x - x0) < 1e-13 * Math.abs(x0) || F.noise(x) > 1e-6 * (1 + Math.abs(p))) break;
      out.push(p);
      if (!isFinite(p)) break;
    }
    return out;
  }
  /** Куди прямує F на межі x0: у самій точці все гладко — її значення. */
  function limit(F, x0, way) {
    var v = approach(F, x0, way), here = isFinite(x0) ? F(x0) : NaN;
    if (isFinite(here) && Math.abs(here - v[Math.min(3, v.length - 1)]) <= 1e-2 * (1 + Math.abs(here))) return here;
    return trend(v, v.slice(1).map(function (p, i) { return p - v[i]; }));
  }
  /** v — значення дедалі ближче до межі, d — їхні різниці. Різниці меншають — є число (беремо найспокійніше місце); ні — нескінченність. */
  function trend(v, d) {
    function calm(i) { return Math.abs(d[i]) <= 1e-4 * (1 + Math.abs(v[i + 1])); }
    var best = d.reduce(function (j, s, i) { return Math.abs(s) < Math.abs(d[j]) ? i : j; }, 0), n = d.length;
    if (calm(best) && (best || n === 1 || calm(1))) return v[best + 1];
    var end = d[n - 1], r = end / d[n - 2];
    return r > 0 && r < 0.9 ? v[n] - end * end / (end - d[n - 2]) : end * Infinity;
  }

  /** Графік на всій прямій — шматками між місцями, де числа «вилітають» за машинні. from, to — краї: { x, p }. */
  function far(F) {
    var out = [], from = 0, p = WHOLE.map(F), n = WHOLE.length;
    /** Край шматка: далі — або кінець прямої, або переповнення. */
    function edge(i, next, end) {
      if (next < 0 || next === n) return { x: end, p: limit(F, end, end < 0 ? 1 : -1) };
      return { x: WHOLE[i], p: isNaN(p[next]) ? limit(F, end, end < 0 ? 1 : -1) : p[next] };
    }
    for (var i = 0; i <= n; i++) {
      if (i < n && isFinite(p[i])) continue;
      if (i - from > 1) {
        var path = traced(F, WHOLE.slice(from, i).map(function (x, j) { return [x, p[from + j]]; }));
        path.from = edge(from, from - 1, -Infinity);
        path.to = edge(i - 1, i, Infinity);
        out.push(path);
      }
      from = i + 1;
    }
    return out;
  }

  /** p через x: одна функція для c₁p + c₀ = 0, дві — для квадратного. */
  function branches(q) {
    if (q.deg < 2) return [heights(q)];
    return [1, -1].map(function (s) { return solved(q, function (c) { return root(c, s); }); });
  }
  /** Корінь c₂x² + c₁x + c₀ = 0 зі знаком s — без різниці близьких чисел. Немає такого — нескінченність чи NaN. */
  function root(c, s) {
    var D = disc(c), d = s * (D < 0 ? -Math.sqrt(-D) : Math.sqrt(D));
    return c[1] * s > 0 ? 2 * c[0] / (-c[1] - d) : (d - c[1]) / (2 * c[2]);
  }
  function disc(c) {
    var k = c[1] * c[1], m = 4 * c[2] * c[0];
    return Math.abs(k - m) <= 1e-13 * (k + Math.abs(m)) ? 0 : k - m;
  }

  /**
   * Розвʼязок рівняння q на всій прямій: pieces — { a, b, lo, hi, F }: між x = a та x = b рівень іде від lo до hi;
   * walls — вертикалі { x, lo, hi }; points — { x, p }. keep — що мусить справджуватися, watch — що ще міняє відповідь.
   */
  function chart(q, keep, watch) {
    var M = { pieces: [], walls: [], points: [], tails: [], loose: [], every: false };
    walls(q, level(0)).forEach(function (x) { wall(x, keep, watch, M); });
    if (q.deg === 1) shape(heights(q), keep, [{ op: '!=', f: q.c[1] }].concat(watch), M);
    if (q.deg === 2) branches(q).forEach(function (F) {
      shape(F, [{ op: '>=', f: solved(q, disc) }].concat(keep), [{ op: '!=', f: q.c[2] }].concat(watch), M);
    });
    return M;
  }
  function shape(F, keep, watch, M) {
    far(F).forEach(function (path) {
      path = calmed(path, keep, watch, M);
      var list = cuts(path, keep.concat(watch)), n = path.pts.length - 1, at = {};
      list.forEach(function (c) { at[c.s] = c.P[0]; });
      function stop(s, way) {
        if (s === 0) return path.from;
        if (s === n) return path.to;
        return { x: at[s], p: limit(F, at[s], way) };
      }
      runs(path, list).forEach(function (r) {
        if (!all(keep, place(path, r.mid))) return;
        var A = stop(r.a, 1), Z = stop(r.b, -1), run = part(path, r.a, r.b);
        run.pts[0] = [A.x, A.p];
        run.pts[run.pts.length - 1] = [Z.x, Z.p];
        var inner = tops(run).map(function (t) { return { x: t.P[0], p: t.P[1] }; }), stops = [A].concat(inner, Z);
        M.points = M.points.concat(inner);
        stops.slice(1).forEach(function (B, i) {
          M.pieces.push({ a: stops[i].x, b: B.x, lo: stops[i].p, hi: B.p, F: F });
        });
      });
      list.forEach(function (c) {
        if (met(c, keep)) M.points.push({ x: c.P[0], p: c.P[1] });
      });
    });
  }

  /* Хвилі: sin x, x·sin x, 2·sin x + x. Далеко від нуля проби за ними не встигають, тож шлях — лише доти, де вже все
     сталося, зате густими точками. Про решту знаємо одне з трьох:
     — крива періодична: корінь в останньому періоді (M.tails) повторюється без кінця;
     — хвилі ростуть і вгору, і вниз (M.every): кожен рівень перетнуто безліч разів;
     — інакше (M.loose) таблиці немає, а корені на рівні рахуємо, лише коли далекі хвилі до нього не дістають. */
  var NEAR = 200, WAVY = 40;
  function calmed(path, keep, watch, M) {
    var sides = [-1, 1].map(function (w) {
      var s = path.pts.filter(function (p) { return p[0] * w > 0; });
      return w < 0 ? s.reverse() : s;                                                      // від нуля вдалину
    }), wide = sides.map(function (s) { return s.filter(function (p) { return Math.abs(p[0]) > NEAR; }); });
    if (bends(wide[0]) + bends(wide[1]) < WAVY) return path;
    var T = period(path.F), R = sides.map(function (s) { return reach(s, keep.concat(watch), T); });
    wide.forEach(function (s, i) { distant(s, i ? 1 : -1, R[i], T, keep, M); });
    return nearby(path, -R[0], R[1], T ? T / 48 : 0.05);
  }
  function bends(P) {
    return P.reduce(function (n, p, i) { return n + (i > 1 && (p[1] > P[i - 1][1]) !== (P[i - 1][1] > P[i - 2][1]) ? 1 : 0); }, 0);
  }
  /** Доки вести шлях у цей бік: три періоди й усі місця, де якась з умов міняється востаннє (сама умова-хвиля — не рахується). */
  function reach(side, conds, T) {
    return conds.reduce(function (r, c) {
      var st = side.map(function (p) { return state(c, p); }), at = 0, n = 0;
      st.forEach(function (s, i) { if (i && s !== st[i - 1]) { n++; at = Math.abs(side[i][0]); } });
      return n < WAVY ? Math.max(r, 1.05 * at) : r;
    }, T ? Math.max(40, 3.37 * T) : 50);
  }
  /** Що знаємо про хвилі далі за R у бік way. */
  function distant(side, way, R, T, keep, M) {
    var on = side.filter(function (p) { return all(keep, p); });
    if (!side.slice(-WAVY).some(function (p) { return on.indexOf(p) >= 0; })) return;       // далі умови не пускають
    if (T) M.tails.push([way * R, way * (R - 1.01 * T)].sort(function (a, b) { return a - b; }));
    else if (growing(on)) M.every = true;
    else M.loose.push(on);
  }
  /** Чи що далі, то вище вгору й нижче вниз — у цей самий бік. */
  function growing(P) {
    var k = Math.floor(P.length / 3), m = [0, 1, 2].map(function (i) { return extremes(P.slice(i * k, (i + 1) * k)); });
    return m[0][0] < 0 && m[0][1] > 0 && [1, 2].every(function (i) { return m[i][0] < 1.05 * m[i - 1][0] && m[i][1] > 1.05 * m[i - 1][1]; });
  }
  /** Частина шляху від a до b — з кроком h. */
  function nearby(path, a, b, h) {
    var P = path.pts.filter(function (p) { return p[0] > a && p[0] < b; }), own = { a: path.pts[0][0] > a, b: path.pts[path.pts.length - 1][0] < b };
    var from = own.a ? P[0][0] : a, to = own.b ? P[P.length - 1][0] : b;
    h = Math.max(h, (to - from) / 20000);
    for (var i = Math.ceil(from / h); (i + 0.37) * h < to; i++) P.push([(i + 0.37) * h, path.F((i + 0.37) * h)]);      // не на круглих числах: там і полюси
    var out = traced(path.F, P.sort(function (p, q) { return p[0] - q[0]; }));
    out.from = own.a ? path.from : { x: a, p: path.F(a) };
    out.to = own.b ? path.to : { x: b, p: path.F(b) };
    return out;
  }
  function extremes(P) { return P.reduce(function (m, p) { return [Math.min(m[0], p[1]), Math.max(m[1], p[1])]; }, [Infinity, -Infinity]); }

  /* Період шукаємо пробами: у задачах це дробові частки π (sin 3x, cos x/2) або самі дроби (sin πx). */
  var PERIODS = [];
  [Math.PI, 1].forEach(function (unit) { for (var k = 1; k <= 60; k++) for (var m = 1; m <= 12; m++) PERIODS.push(unit * k / m); });
  PERIODS = PERIODS.sort(function (a, b) { return a - b; }).filter(function (T, i, all) { return !i || T - all[i - 1] > 1e-9; });
  var PROBES = [0.37, 1.21, -2.6, 5.5, 17.3, -33.1, 71.9, -0.11, 3.97, 8.43, -9.77, 12.05, -14.6, 21.9, -40.3, 2.83];
  /** Найменший період F; не періодична — 0. */
  function period(F) {
    var was = PROBES.map(F);
    return PERIODS.filter(function (T) {
      var seen = 0;
      return PROBES.every(function (x, i) {
        var v = F(x + T), both = isFinite(v) && isFinite(was[i]);
        seen += both;
        return both ? Math.abs(v - was[i]) <= 1e-8 * (1 + Math.abs(v)) : isFinite(v) === isFinite(was[i]);
      }) && seen > 2;
    })[0] || 0;
  }
  /** Вертикаль x: за яких p на ній справджуються умови. */
  function wall(x, keep, watch, M) {
    var line = whole(function (p) { return [x, p]; }), list = cuts(line, keep.concat(watch)), at = { 0: -Infinity };
    at[line.pts.length - 1] = Infinity;
    list.forEach(function (c) { at[c.s] = c.P[1]; });
    runs(line, list).forEach(function (r) { if (all(keep, place(line, r.mid))) M.walls.push({ x: x, lo: at[r.a], hi: at[r.b] }); });
    list.forEach(function (c) { if (met(c, keep)) M.points.push({ x: x, p: c.P[1] }); });
  }

  /** Точка шматка: t від 0 до 1, хоч би який край був у нескінченності. */
  function along(s, t) {
    if (isFinite(s.a)) return isFinite(s.b) ? lerp(s.a, s.b, t) : s.a + Math.sinh(700 * t);
    return isFinite(s.b) ? s.b - Math.sinh(700 * (1 - t)) : Math.sinh(700 * (2 * t - 1));
  }
  function crossing(s, p) {
    return along(s, last(function (t) { var x = along(s, t), v = s.F(x); return isNaN(v) ? x < 0 : (v > p) === (s.lo > p); }));
  }

  var SOME = 12;                       // більше коренів, та ще й далеко від нуля, — їх безліч
  /** Що рівень p має спільного з кривою: xs — окремі точки, spans — цілі проміжки, many — точок безліч, lost — скільки їх, не знаємо
      (quick — досить самої кількості). */
  function meet(M, p, quick) {
    function between(s) { return !close(p, s.lo) && !close(p, s.hi) && (s.lo < p) !== (s.hi < p); }
    if (M.every && quick) return { xs: [], spans: [], many: true };
    var out = endless({
      xs: M.points.filter(function (m) { return close(p, m.p); }).concat(M.walls.filter(between)).map(function (m) { return m.x; })
        .concat(M.pieces.filter(between).map(function (s) { return crossing(s, p); })),
      spans: M.pieces.filter(function (s) { return close(p, s.lo) && close(p, s.hi); }).map(function (s) { return [s.a, s.b]; })
    });
    out.tails = M.tails;
    out.many = out.many || M.every || repeated(out);
    out.lost = !M.every && M.loose.some(function (side) { var m = extremes(side); return p >= m[0] && p <= m[1]; });
    return out;
  }
  /** Чи є корінь в останньому періоді: далі він повторюється без кінця. */
  function repeated(out) {
    return out.xs.some(function (x) { return out.tails.some(function (t) { return x >= t[0] && x <= t[1]; }); });
  }
  /** Рівні, на яких відповідь може змінитися. */
  function heightsOf(M) {
    return [].concat.apply(M.points.map(function (m) { return m.p; }), M.pieces.concat(M.walls).map(function (s) { return [s.lo, s.hi]; }));
  }

  /**
   * Рівняння q на всіх рівнях: at(p, quick) — розвʼязки, levels — рівні, де відповідь може змінитися. keep і watch — як у chart.
   * Не виразити ні параметра, ні x (aˣ = xᵃ) — levels немає: на рівні корені знайдемо, а таблиці обіцяти не можемо.
   */
  function across(q, keep, watch) {
    if (q.deg > 2) return q.byX.deg < 3 ? sideways(q.byX, keep, watch) : { levels: null, at: function (p, quick) { return roots(p, q.eq, keep, quick); } };
    var M = chart(q, keep, watch);
    return { levels: M.loose.length && !M.every ? null : heightsOf(M), at: function (p, quick) { return meet(M, p, quick); } };
  }
  /** x² = a³ − 3a + 2: щодо x рівняння лінійне чи квадратне. Корені — за формулою, а межі знаходимо, ведучи параметр усією прямою. */
  function sideways(X, keep, watch) {
    function of(op, f) { return { op: op, f: function (x, p) { return f(p); } }; }
    var levels = [], own = X.c.slice(0, X.deg + 1).map(function (f) { return of('!=', f); }).concat(X.deg === 2 ? of('>=', solved(X, disc)) : []);
    branches(X).forEach(function (G) {
      cuts(whole(function (p) { return [G(p), p]; }), own.concat(keep, watch)).forEach(function (c) { levels.push(c.P[1]); });
    });
    /** Коефіцієнт, менший за свою похибку, — нуль. edge — рівень особливий: там точка може стояти на самій межі умови. */
    function look(p, edge) {
      var c = X.c.map(function (f) { var v = f(p); return Math.abs(v) <= 100 * f.err(p) ? 0 : v; });
      if (!c.some(Boolean)) return solid(level(p), keep);                                              // 0 = 0: будь-яке x
      return { xs: disc(c) < 0 ? [] : [root(c, 1), root(c, -1)].filter(function (x) { return isFinite(x) && all(keep, [x, p], edge ? 1e-7 : 0); }), spans: [] };
    }
    return {
      levels: endless({ xs: levels }).many ? null : levels,                                             // sin a = 0: особливих a без кінця
      at: function (p) { var l = levels.filter(function (l) { return close(p, l); })[0]; return l === undefined ? look(p) : look(l, true); }
    };
  }
  /** Рівняння з рештою умов набору. rivals — рівняння решти наборів: де криві перетнулись, корені збіглися. */
  function equation(S, set, rivals) {
    return across(set[0], rest(S, set), rivals);
  }
  /** Самі нерівності: межі ділять рівень на частини — досить глянути в кожну й у кожну точку поділу. */
  function inequalities(S) {
    var list = S.rel.concat(S.dom), sides = [];
    list.forEach(function (c, k) {
      var others = list.filter(function (d) { return d !== c; });
      S.alts(c.c, c.row).forEach(function (q) { sides.push({ k: k, q: q, others: others }); });
    });
    sides.forEach(function (s) { s.line = across(s.q, s.q.own.concat(s.q.need), s.others); });
    return {
      levels: together(sides.map(function (s) { return s.line; })),
      at: function (p) { return parted(list, sides.map(function (s) { return { k: s.k, hit: s.line.at(p) }; }), p); }
    };
  }
  /** Рівні всіх ліній разом; хоч одна їх не знає — null. */
  function together(lines) {
    return lines.reduce(function (out, l) { return out && l.levels && out.concat(l.levels); }, []);
  }
  function parted(list, sides, p) {
    var out = { xs: [], spans: [], tails: [], lost: sides.some(function (s) { return s.hit.lost; }) }, stops = [];
    sides.forEach(function (s) { out.tails = out.tails.concat(s.hit.tails || []); });
    /** x — на межі умови k. */
    function mark(x, k) {
      var s = stops.filter(function (z) { return close(x, z.x); })[0];
      if (!s) stops.push(s = { x: x, on: {} });
      s.on[k] = 1;
    }
    sides.forEach(function (s) {
      s.hit.xs.forEach(function (x) { mark(x, s.k); });
    });
    stops.sort(function (a, b) { return a.x - b.x; });
    function within(a, b) { return all(list, [isFinite(a) ? (isFinite(b) ? (a + b) / 2 : a + 1) : isFinite(b) ? b - 1 : 0, p], 1e-9); }
    var a = -Infinity;
    stops.concat({ x: Infinity, on: null }).forEach(function (s) {
      if (within(a, s.x)) out.spans.push([a, s.x]);
      if (s.on && list.every(function (c, k) { return s.on[k] ? FITS[c.op].indexOf(0) >= 0 : fits(c, [s.x, p], 1e-9); })) out.xs.push(s.x);
      a = s.x;
    });
    out.many = repeated(out);
    return out;
  }

  /** Корені й цілі відрізки на рівні p, де g = 0 і справджується решта умов. */
  function roots(p, g, conds, quick) {
    var line = level(p), many = flips(line, g) > 60;                      // sin(a·x) = 0: коренів безліч — досить тих, що поруч
    if (many && quick) return { xs: [], spans: [], many: true };
    if (many) line = straight([-30, p], [30, p], 1200);
    var eq = [g], list = cuts(line, eq), out = { xs: [], spans: [] };
    runs(line, list).forEach(function (r) {
      if (all(eq, place(line, r.mid))) out.spans = out.spans.concat(solid(straight(place(line, r.a), place(line, r.b), 200), conds).spans);
    });
    list.forEach(function (c) { if (met(c, eq) && all(conds, c.P)) out.xs.push(c.P[0]); });
    out = endless(out);
    out.many = out.many || many;
    return out;
  }
  /** Скільки разів умова на пробах міняє знак. */
  function flips(line, c) {
    var was = null, n = 0;
    line.pts.forEach(function (P) { var s = state(c, P); if (was !== null && s !== was) n++; was = s; });
    return n;
  }
  /** Де на рівні справджуються самі умови: відрізки й окремі точки. */
  function solid(line, conds) {
    var list = cuts(line, conds), out = { xs: [], spans: [] }, n = line.pts.length - 1;
    function x(s) { return line.wide && !(s % n) ? (s ? Infinity : -Infinity) : place(line, s)[0]; }
    marks(line, list, conds).forEach(function (m) { if (m.full) out.xs.push(m.x); });
    runs(line, list).forEach(function (r) { if (all(conds, place(line, r.mid))) out.spans.push([x(r.a), x(r.b)]); });
    return endless(out);
  }
  function endless(out) {
    out.many = out.xs.length >= SOME && out.xs.some(function (x) { return Math.abs(x) > 100; });
    return out;
  }

  /** Без повторів, за зростанням. */
  function unique(xs) {
    return xs.sort(function (a, b) { return a - b; }).filter(function (x, i) { return !i || !close(xs[i - 1], x); });
  }
  function amount(r) { return r.spans.length || r.many ? Infinity : r.lost ? NaN : r.xs.length; }

  /** Частини розвʼязку: кожен набір рівнянь — окремо, разом — «або». */
  function parts(S) {
    if (!S.parts) S.parts = !S.eqs.length ? [inequalities(S)] : choices(S).map(function (set, i, sets) {
      var own = set.map(function (q) { return q.eq; }), rivals = [];
      sets.forEach(function (o) { o.forEach(function (q) { if (own.indexOf(q.eq) < 0 && rivals.indexOf(q.eq) < 0) rivals.push(q.eq); }); });
      return equation(S, set, rivals);
    });
    return S.parts;
  }
  /** Розвʼязки на рівні p: n — скільки (Infinity — безліч, NaN — не порахувати), xs — окремі, spans — цілі проміжки. */
  L.at = function (S, p) { return level0(S, p); };
  function level0(S, p, quick) {
    var out = { xs: [], spans: [], many: false, lost: !!S.wild };
    parts(S).forEach(function (part) {
      var r = part.at(p, quick);
      out.xs = out.xs.concat(r.xs); out.spans = out.spans.concat(r.spans); out.many = out.many || r.many; out.lost = out.lost || r.lost;
    });
    out.spans = fused(out.spans, out.xs);
    out.xs = unique(out.xs).filter(function (x) { return !out.spans.some(function (s) { return x >= s[0] - 1e-6 && x <= s[1] + 1e-6; }); });
    out.n = amount(out);
    return out;
  }
  /** Проміжки з різних частин — разом: ті, що перекриваються чи сходяться в точці, яка теж розвʼязок. */
  function fused(spans, xs) {
    return spans.sort(function (s, z) { return s[0] - z[0]; }).reduce(function (out, s) {
      var was = out[out.length - 1];
      var one = was && (s[0] < was[1] || (close(s[0], was[1]) && xs.some(function (x) { return close(x, s[0]); })));
      if (one) was[1] = Math.max(was[1], s[1]); else out.push(s);
      return out;
    }, []);
  }

  /**
   * Скільки розвʼязків при кожному значенні параметра:
   * [{ n, sets: [{ a, b, ia, ib }] }] — n від меншого до Infinity; проміжок від a до b, ia та ib — чи входять кінці.
   * Порожньо — порахувати не вміємо: краще без таблиці, ніж із неправильною.
   */
  L.counts = function (S) {
    var found = !S.wild && together(parts(S)), a = -Infinity, spots = [], rows = {};
    var levels = found && unique(found.filter(function (p) { return Math.abs(p) < LINE; }));
    if (!levels) return [];
    function put(from, to, p) { var n = level0(S, p, true).n; rows[n] = 1; spots.push({ a: from, b: to, n: n }); }
    var readable = levels.concat(Infinity).every(function (b, i) {
      put(a, b, b === Infinity ? (i ? a + 1 + Math.abs(a) : 0) : i ? (a + b) / 2 : b - 1 - Math.abs(b));
      if (b !== Infinity) put(b, b, b);
      a = b;
      return Object.keys(rows).length <= 12;                                         // sin x / x = a: стільки рядків ніхто не прочитає
    });
    return readable ? grouped(spots) : [];
  };

  /** Сусідні місця з тим самим числом — одним проміжком; усе — за кількістю. */
  function grouped(spots) {
    var out = {}, was = null;
    spots.forEach(function (s) {
      var point = s.a === s.b;
      if (was && was.n === s.n) { was.set.b = s.b; was.set.ib = point; return; }
      was = { n: s.n, set: { a: s.a, b: s.b, ia: point, ib: point } };
      (out[s.n] = out[s.n] || { n: s.n, sets: [] }).sets.push(was.set);
    });
    return Object.keys(out).map(function (k) { return out[k]; });                         // числа-ключі йдуть за зростанням, «Infinity» — після них
  }

  /* ---------- Вікно ---------- */

  /** Точки розвʼязку у великому вікні. */
  function answer(S, G) {
    var out = G.marks.map(function (m) { return [m.x, m.y]; });
    G.lines.forEach(function (l) { if (l.st === 'ok') out = out.concat(l.pts); });
    return S.eqs.length ? out : G.area.reduce(function (all, P) { return all.concat(P); }, out);
  }
  /** Від якого до якого числа показувати: увесь розвʼязок з полем, а нескінченний бік — до звичайного краю D. */
  function extent(v, D, B) {
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), down = lo < -B + 0.5, up = hi > B - 0.5;
    if (!v.length || (down && up)) return [-D, D];
    if (down) lo = Math.min(-D, hi - D);
    if (up) hi = Math.max(D, lo + D);
    var step = nice((hi - lo) / 4), pad = 0.6 * step;
    return [Math.floor((lo - (down ? 0 : pad)) / step) * step, Math.ceil((hi + (up ? 0 : pad)) / step) * step];
  }
  /** Найближчий «круглий» крок: 1, 2 або 5 на степінь десяти. */
  function nice(v) {
    var p = Math.pow(10, Math.floor(Math.log(v || 1) / Math.LN10)), m = (v || 1) / p;
    return p * (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10);
  }

  /** Вікно, у якому розвʼязок видно цілим. Літера y — клітинки квадратні; параметр — свій масштаб по кожній осі. */
  L.view = function (S) {
    var B = 12, G = L.solve(S, { xa: -B, xb: B, ya: -B, yb: B }), P = answer(S, G);
    if (S.up === 'y') return square(within(P, B) ? P : bounded(G, B), B);
    var y = extent(P.map(function (p) { return p[1]; }), 4, B);
    var x = extent(P.filter(function (p) { return p[1] >= y[0] && p[1] <= y[1]; }).map(function (p) { return p[0]; }), 5, B);
    return { xa: x[0], xb: x[1], ya: y[0], yb: y[1] };
  };
  function within(P, B) { return P.every(function (p) { return Math.max(Math.abs(p[0]), Math.abs(p[1])) < B - 0.5; }); }
  /** Розвʼязок тягнеться за край — видно має бути хоча б те, що край має: спільні точки й цілі криві (коло поруч із прямою). */
  function bounded(G, B) {
    return G.lines.reduce(function (all, l) { return l.st === 'ok' && within(l.pts, B) ? all.concat(l.pts) : all; },
      G.marks.filter(function (m) { return m.sol; }).map(function (m) { return [m.x, m.y]; }));
  }
  /** Початок координат посередині; ширше — доки не вміститься все, що має край. */
  function square(P, B) {
    function reach(i) { return Math.max.apply(null, P.map(function (p) { return Math.abs(p[i]); }).concat(0)); }
    var k = Math.ceil(Math.max(1, (reach(0) + 0.5) / 5, (reach(1) + 0.5) / 4) * 2) / 2;
    return { xa: -5 * k, xb: 5 * k, ya: -4 * k, yb: 4 * k, square: true };
  }

  window.Locus = L;
})();
