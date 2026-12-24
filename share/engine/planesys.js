/* Нерівності, системи, ОДЗ і рівень a = … на координатній площині: що намалювати за рядками панелі «Графік».

   23.12.26: «робити графіки нерівностей», «малювати графіки таких завдань, з урахуванням ОДЗ».
   Рахує locus.js, тут — модель площини (рядки → системи) і її вигляд.

   Рядок — { ex, c, n, op, rel }: функція «n op ex» («y > x²») або, коли rel, — відношення цілком («x² + y² ≤ 9»).
   Дошка кличе back (під сіткою: області й заборонене ОДЗ) і front (над осями: криві, межі, рівень a = …, проколи).
   K — її ж помічники: x(v, loose), y(v) — числа для підпису, loose(v) — чи рівень просто округлено, label(x, y, s) —
   підпис біля точки, say(s, y) — біля лінії; обидва стають там, де нічого не закриють. */
(function () {
  'use strict';

  var S = {};
  var VIOLET = '#4B3FDB', GREEN = '#17B26A', INK = '#17163A';
  var BAN = '#475467';                 // заборонене ОДЗ — сірим: такого кольору немає в жодного рядка

  /* ---------- Модель ----------
     Розбір рядків і криві рахуються раз на набір рядків, а малюється площина щокадру. Памʼятаємо лише останні:
     і моделей, і вікон у кожної — по кілька, щоб на телефоні памʼять не росла. */

  function kept(list, max, key, make) {
    var was = list.filter(function (e) { return e.key === key; })[0];
    if (!was) { list.unshift(was = { key: key, v: make() }); list.length = Math.min(list.length, max); }
    return was.v;
  }

  var reads = [];
  function read(src) { return kept(reads, 60, src, function () { return Relation.read(src); }); }

  /** Рядок → відношення: функція «y > x²» — це «y > x²» щодо вертикальної осі up. */
  function source(f, up) { return f.rel ? f.ex : up + ' ' + (f.op || '=') + ' ' + f.ex; }
  function open(f) { return !!(f.rel || f.op); }

  /** Літера вертикальної осі серед vars: y, немає — a, немає й її — перша, що не x. */
  function axisOf(vars) {
    return ['y', 'a'].concat(vars).filter(function (v) { return v !== 'x' && vars.indexOf(v) >= 0; })[0] || '';
  }
  /** Літера осі, яку просять відношення; порожньо — вирішать назви функцій. */
  S.letter = function (fns) {
    return fns.reduce(function (up, f) { return up || (f.rel ? axisOf(read(f.ex).vars) : ''); }, '');
  };

  /** Чому рядок не намалювати; порожньо — усе гаразд. up — літера осі, якщо її вже зайняли інші рядки. */
  S.wrong = function (f, up) {
    var R = read(source(f, up || 'y')), axis = up || axisOf(R.vars), odd = R.vars.filter(function (v) { return v !== 'x' && v !== axis; });
    return R.err || (odd.length ? 'На площині дві літери: x і ' + axis + ', а тут ще ' + odd[0] : '');
  };

  /**
   * Модель площини: { up, open — є відношення чи нерівність; on — рядки разом (система);
   * parts: [{ sys, rows }] — що малюємо ми, rows — номери рядків у fns; all — усі рядки (для ОДЗ); one — на чому рахуємо рівень }.
   */
  var models = [];
  S.of = function (fns, up, on) {
    return kept(models, 24, JSON.stringify([up, !!on, fns.map(function (f) { return [f.ex, f.op, f.rel]; })]), function () { return build(fns, up, on); });
  };
  function build(fns, up, on) {
    var rows = fns.map(function (f, i) { return { i: i, f: f, src: source(f, up) }; }).filter(function (r) { return !S.wrong(r.f, up); });
    function part(list) { return { sys: Locus.system(list.map(function (r) { return read(r.src); }), up), rows: list.map(function (r) { return r.i; }) }; }
    var some = rows.filter(function (r) { return open(r.f); }), all = part(rows), M = { up: up, open: some.length > 0, all: all.sys, shapes: [], bans: [], levels: [] };
    M.on = M.open && !!on;
    M.parts = M.on ? [all] : some.map(function (r) { return part([r]); });
    // рівень: на ньому — розвʼязки системи, а самі графіки — «котрийсь із них»
    var eqs = rows.map(function (r) { return read(r.src); }).filter(function (R) { return R.kind === 'eq'; });
    M.one = M.on || !eqs.length ? all.sys : Locus.any(eqs, up);
    return M;
  }

  /**
   * Рядки площини з розпізнаного (блоки board-latex): функції, рівняння й нерівності з x та однією літерою — тією, що стоїть
   * поруч з x найчастіше. Самі умови на x (x² − 5x + 6 = 0) площини не просять: порожньо.
   */
  S.rowsIn = function (blocks) {
    var rows = Plot.texLines(blocks).map(function (t) {
      var ex = Plot.fromTex(t), n = ex && Plot.split(ex).n;
      return ex ? { ex: ex, up: /^[a-z]$/.test(n) ? n : 'y' } : { ex: Plot.typed(t), rel: 1 };
    }), score = {};
    rows.forEach(function (r) { var up = r.up || partner(read(r.ex).vars); if (up) score[up] = (score[up] || 0) + 1; });
    var best = Object.keys(score).sort(function (p, q) { return score[q] - score[p]; })[0];
    return rows.filter(function (r) { return best && (r.rel ? !S.wrong(r, best) : r.up === best); }).map(function (r) { return r.ex; });
  };
  /** Літера, з якою x у парі; літер не дві — порожньо. */
  function partner(vars) { return vars.length === 2 && vars.indexOf('x') >= 0 ? vars[vars[0] === 'x' ? 1 : 0] : ''; }

  /** Вікно, у якому розвʼязок видно цілим. */
  S.view = function (M) { return Locus.view(M.parts.length === 1 ? M.parts[0].sys : M.all); };

  function windowKey(W) { return [W.xa, W.xb, W.ya, W.yb].join('|'); }
  function shapes(M, W) { return kept(M.shapes, 3, windowKey(W), function () { return M.parts.map(function (p) { return Locus.solve(p.sys, W); }); }); }
  function bans(M, W) { return kept(M.bans, 3, windowKey(W), function () { return Locus.odz(M.all, W); }); }

  /* ---------- Рівень a = … ---------- */

  /** Розвʼязки на рівні p: { n, xs, spans }. */
  S.at = function (M, p) { return kept(M.levels, 8, String(p), function () { return Locus.at(M.one, p); }); };
  /** Скільки розвʼязків за кожного a; порожньо — точно не порахувати. */
  S.counts = function (M) { return M.counts || (M.counts = Locus.counts(M.one)); };

  /** Де рівень зупиняється сам: a, на яких змінюється відповідь; без таблиці — висоти особливих точок у вікні. */
  S.stops = function (M, W) {
    var out = [];
    S.counts(M).forEach(function (g) { g.sets.forEach(function (s) { out.push(s.a, s.b); }); });
    if (!out.length) shapes(M, W).forEach(function (G) { G.marks.forEach(function (q) { out.push(q.y); }); });
    return out.filter(function (v, i) { return isFinite(v) && out.indexOf(v) === i; });
  };

  /** «4 розв’язки», «розв’язків немає», «безліч розв’язків»; скільки їх, не порахувати (NaN) — порожньо. */
  S.amount = function (n) {
    return isNaN(n) ? '' : n ? (n === Infinity ? 'безліч' : n) + ' ' + solutions(n) : 'розв’язків немає';
  };
  function solutions(n) {
    var one = n % 10, teen = n % 100 > 10 && n % 100 < 15;
    return one === 1 && !teen ? 'розв’язок' : one > 1 && one < 5 && !teen ? 'розв’язки' : 'розв’язків';
  }

  /** Проміжок значень a — як його пишуть у відповіді: «a = −1», «a < −1», «a ∈ [2 − 2√2; 1]». num — число точним записом. */
  S.range = function (s, up, num) {
    if (s.a === s.b) return up + ' = ' + num(s.a);
    return isFinite(s.a) && isFinite(s.b) ? up + ' ∈ ' + (s.ia ? '[' : '(') + num(s.a) + '; ' + num(s.b) + (s.ib ? ']' : ')') : up + ray(s, num);
  };
  function ray(s, num) {
    return isFinite(s.a) ? (s.ia ? ' ≥ ' : ' > ') + num(s.a) : isFinite(s.b) ? (s.ib ? ' ≤ ' : ' < ') + num(s.b) : ' — будь-яке';
  }
  /** Кругле число з проміжку — туди й стає рівень, коли на нього натиснули в таблиці. W — вікно: що з проміжку видно, там і стати. */
  S.inside = function (s, W) {
    if (s.a === s.b) return s.a;
    var a = Math.max(s.a, W.ya), b = Math.min(s.b, W.yb);
    if (a >= b) { a = isFinite(s.a) ? s.a : s.b - 2; b = isFinite(s.b) ? s.b : a + 2; }       // проміжок — поза рамкою
    for (var k = 1, mid = (a + b) / 2; k < 1e9; k *= 10) { var v = Math.round(mid * k) / k; if (v > a && v < b) return v; }
    return mid;
  };
  /** Чи p — у проміжку s. */
  S.within = function (s, p) { return (p > s.a && p < s.b) || (p === s.a && s.ia) || (p === s.b && s.ib); };

  /** Де стати рівню, коли його вмикають: там, де розвʼязків найбільше (і видно), — одразу є на що дивитись. */
  S.start = function (M, W) {
    var best = { n: 0, a: -Infinity, b: Infinity };
    S.counts(M).forEach(function (g) {
      g.sets.forEach(function (s) {
        var a = Math.max(s.a, W.ya), b = Math.min(s.b, W.yb);
        if (isFinite(g.n) && g.n > best.n && a < b) best = { n: g.n, a: a, b: b };
      });
    });
    return S.inside(best, W);
  };

  /** ОДЗ рядків словами — і до чого з нею зводиться рівняння: [{ row, dom: 'x > 0; x ≠ 1', eqs: ['x² − a = 2x', 'a = x² − 2x'] }]. */
  S.steps = function (fns, up) {
    return fns.map(function (f, i) {
      var R = read(source(f, up));
      return R.err || !R.dom.length ? null : { row: i, dom: Relation.say(R.dom), eqs: f.rel && R.alts ? chain(R.alts, up) : [] };
    }).filter(Boolean);
  };
  /** Рівняння без логарифмів, коренів і знаменників — і воно ж, розвʼязане щодо up. */
  function chain(alts, up) {
    return alts.reduce(function (out, q) {
      var a = Relation.solved(q, up), need = q.need && q.need.length ? ', якщо ' + Relation.say(q.need) : '';
      return out.concat(q.s + need, a && a !== q.s ? a + need : []);
    }, []).filter(function (s, i, all) { return all.indexOf(s) === i; });
  }

  /* ---------- Малювання ---------- */

  /** Чи проходить ламана крізь прямокутник W: напис там її закрив би. */
  S.meets = function (pts, W) {
    return pts.some(function (p, i) { return i && inside(pts[i - 1], p, W); });
  };

  /** Чи весь відрізок з одного боку від вікна — тоді й рахувати нічого. */
  function beside(a, b, lo, hi) { return (a < lo && b < lo) || (a > hi && b > hi); }
  /** Частина відрізка AB у вікні W; null — увесь за ним. */
  function inside(A, B, W) {
    if (beside(A[0], B[0], W.xa, W.xb) || beside(A[1], B[1], W.ya, W.yb)) return null;
    var from = 0, to = 1, dx = B[0] - A[0], dy = B[1] - A[1];
    [[-dx, A[0] - W.xa], [dx, W.xb - A[0]], [-dy, A[1] - W.ya], [dy, W.yb - A[1]]].forEach(function (e) {
      if (!e[0]) { if (e[1] < 0) to = -1; } else if (e[0] < 0) from = Math.max(from, e[1] / e[0]); else to = Math.min(to, e[1] / e[0]);
    });
    function at(t) { return [A[0] + dx * t, A[1] + dy * t]; }
    return from > to ? null : [from ? at(from) : A, to < 1 ? at(to) : B];
  }

  /** Ламана — лише в рамці: за її край не виходить ніщо. У стару копію уроку (bake) — рідшими точками; пунктиру вона
      не знає, тож gaps — пропускати кожну третю ланку. */
  function trace(ctx, m, pts, gaps) {
    var list = ctx.bake ? sparse(m, pts) : pts, joined = false;
    for (var i = 1; i < list.length; i++) {
      var s = gaps && i % 3 === 0 ? null : inside(list[i - 1], list[i], m.win);
      if (s && !joined) ctx.moveTo(m.sx(s[0][0]), m.sy(s[0][1]));
      if (s) ctx.lineTo(m.sx(s[1][0]), m.sy(s[1][1]));
      joined = !!s && s[1] === list[i];
    }
  }
  function sparse(m, pts) {
    var was = null;
    return pts.filter(function (p, i) {
      if (was && i < pts.length - 1 && Math.abs(p[0] - was[0]) * m.kx + Math.abs(p[1] - was[1]) * m.ky < 4) return false;
      was = p;
      return true;
    });
  }

  /** Лінія: look — { c, w, a, dash }. */
  function line(ctx, m, pts, look) {
    var k = Math.max(1, m.px || 1);
    ctx.save();
    ctx.globalAlpha = look.a; ctx.lineWidth = look.w;
    ctx.strokeStyle = ctx.bake ? rgba(look.c, look.a) : look.c;                            // у старій копії прозорість — лише в самому кольорі
    ctx.setLineDash((look.dash || []).map(function (d) { return d * k; }));
    ctx.beginPath(); trace(ctx, m, pts, ctx.bake && look.dash); ctx.stroke();
    ctx.restore();
  }

  function rgba(hex, a) { return 'rgba(' + [1, 3, 5].map(function (i) { return parseInt(hex.substr(i, 2), 16); }).join(',') + ',' + a + ')'; }

  /** Залити многокутники одним разом: суміжні клаптики — без швів між ними. */
  function flood(ctx, m, polys, color) {
    ctx.beginPath();
    polys.forEach(function (P) {
      P.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](m.sx(p[0]), m.sy(p[1])); });
      ctx.closePath();
    });
    ctx.fillStyle = color;
    ctx.fill();
  }

  /** Штрихування під 45°: заборонене (ОДЗ), а в старій копії уроку, де заливки немає, — і сама область. Шматки сусідніх
      клаптиків на одній діагоналі x + y = c — одна риска. */
  function hatch(ctx, m, polys, color, step, w) {
    var rows = {};
    polys.forEach(function (P) {
      var Q = P.map(function (p) { return [m.sx(p[0]), m.sy(p[1])]; }), s = Q.map(function (q) { return q[0] + q[1]; });
      for (var c = Math.ceil(Math.min.apply(null, s) / step) * step; c < Math.max.apply(null, s); c += step) {
        var X = Q.map(function (A, i) {
          var j = (i + 1) % Q.length, a = s[i] - c, b = s[j] - c, t = a / (a - b);
          return (a < 0) !== (b < 0) && [A[0] + (Q[j][0] - A[0]) * t, A[1] + (Q[j][1] - A[1]) * t];
        }).filter(Boolean);
        if (X.length > 1) (rows[c] = rows[c] || []).push([Math.min(X[0][0], X[1][0]), Math.max(X[0][0], X[1][0])]);
      }
    });
    ctx.beginPath();
    Object.keys(rows).forEach(function (c) {
      joined(rows[c]).forEach(function (s) { ctx.moveTo(s[0], c - s[0]); ctx.lineTo(s[1], c - s[1]); });
    });
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.stroke();
  }

  /** Відрізки [від, до]: ті, що торкаються, — одним. */
  function joined(list) {
    return list.sort(function (a, b) { return a[0] - b[0]; }).reduce(function (out, s) {
      var last = out[out.length - 1];
      if (last && s[0] <= last[1] + 0.5) last[1] = Math.max(last[1], s[1]); else out.push(s);
      return out;
    }, []);
  }

  /** Колір області: одна нерівність — її власний, кілька — фіолетовий: це вже спільне. */
  function areaColor(part, fns) {
    var rows = part.sys.rel.map(function (c) { return c.row; }).filter(function (r, i, all) { return all.indexOf(r) === i; });
    return rows.length === 1 ? fns[part.rows[rows[0]]].c : VIOLET;
  }

  /** Чи показувати ОДЗ: як просили (it.odz), а не просили — у задачах-системах. */
  S.showsOdz = function (it, M) { return it.odz == null ? M.on : !!it.odz; };

  /** Під сіткою: області нерівностей і заборонене ОДЗ. */
  S.back = function (ctx, it, m, M, fns) {
    var px = Math.max(1, m.px || 1);
    ctx.save();
    shapes(M, m.win).forEach(function (G, i) {
      if (!G.area.length) return;
      var c = areaColor(M.parts[i], fns), soft = M.parts[i].sys.eqs.length > 0;            // є рівняння — головна крива, а не область
      if (ctx.bake) hatch(ctx, m, G.area, rgba(c, 0.5), 14, 1);
      else flood(ctx, m, G.area, rgba(c, soft ? 0.09 : 0.18));
    });
    if (S.showsOdz(it, M)) hatch(ctx, m, bans(M, m.win).area, rgba(BAN, 0.35), 11 * px, 1.1 * px);
    ctx.restore();
  };

  /* Крива: ok — розвʼязок, out — поза рештою умов, odz — відрізало ОДЗ. */
  var CURVE = { ok: { w: 1.4, a: 1 }, out: { w: 0.75, a: 0.4 }, odz: { w: 0.75, a: 0.5, dash: [4, 5] } };
  var BORDER = { ok: { w: 1, a: 1 }, out: { w: 0.7, a: 0.35 }, ban: { w: 0.7, a: 1 } };

  /** Над осями: межі, криві, проколи й кінці з координатами. */
  S.front = function (ctx, it, m, M, fns, K) {
    var w = Math.max(2, (it.w || 2) * 1.05, 2.2 * (m.px || 1)), G = shapes(M, m.win);
    m.lines = [];
    ctx.save();
    function draw(l, look, dash, c) {
      line(ctx, m, l.pts, { c: c, w: w * look.w, a: look.a, dash: dash || look.dash });
      if (look.a === 1) m.lines.push(l.pts);
    }
    if (S.showsOdz(it, M)) bans(M, m.win).lines.forEach(function (l) { draw(l, BORDER.ban, l.dash && [7, 5], BAN); });
    G.forEach(function (g, i) {
      function color(l) { return fns[M.parts[i].rows[l.row]].c; }
      g.edges.forEach(function (l) { if (!l.odz) draw(l, BORDER[l.st], l.dash && [9, 6], color(l)); });
      g.lines.forEach(function (l) { draw(l, CURVE[l.st], null, color(l)); });
    });
    if (S.shows(it, m.win)) level(ctx, it, m, M, K);
    G.forEach(function (g, i) {
      var P = M.parts[i], one = P.sys.eqs.length === 1;                       // точки одного рівняння — його кольору, спільні — темні
      marks(ctx, it, m, g.marks, one ? fns[P.rows[P.sys.eqs[0].row]].c : INK, w, K);
    });
    ctx.restore();
  };
  /** Кружки: повний — точка входить, порожній — прокіл чи край, що не входить. Кожен з координатами, доки їх небагато. */
  function marks(ctx, it, m, list, color, w, K) {
    var r = Math.max(4, (it.w || 2) * 1.55, 4 * (m.px || 1));
    list.slice(0, 60).forEach(function (q) { dot(ctx, m, q.x, q.y, r, color, q.full, w * 0.85); });
    if (it.xy === 0 || list.length > 12) return;
    list.forEach(function (q) { K.label(q.x, q.y, '(' + K.x(q.x) + '; ' + K.y(q.y) + ')'); });
  }
  function dot(ctx, m, x, y, r, color, full, w) {
    ctx.beginPath(); ctx.arc(m.sx(x), m.sy(y), r, 0, Math.PI * 2);
    ctx.fillStyle = full ? color : '#fff'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  }

  /** Чи видно рівень у вікні; вимкнений (null) чи зіпсований — ні. */
  S.shows = function (it, W) { return typeof it.lev === 'number' && it.lev >= W.ya && it.lev <= W.yb; };

  /**
   * Пряма a = … через усю рамку: де вона перетинає розвʼязок — зелена точка й пунктир до осі x (там і саме число),
   * цілий відрізок — смугою, а над прямою словами: «a = −0,9 · 4 розв’язки».
   */
  function level(ctx, it, m, M, K) {
    var W = m.win, p = it.lev, px = m.px || 1, w = Math.max(2, (it.w || 2) * 0.9, 2 * px), hit = S.at(M, p);
    var xs = hit.xs.filter(function (x) { return x >= W.xa && x <= W.xb; }), axis = W.ya <= 0 && W.yb >= 0;
    line(ctx, m, [[W.xa, p], [W.xb, p]], { c: GREEN, w: w, a: 1 });
    hit.spans.forEach(function (s) { line(ctx, m, [[Math.max(s[0], W.xa), p], [Math.min(s[1], W.xb), p]], { c: GREEN, w: Math.max(9, w * 4), a: 0.35 }); });
    if (axis && xs.length <= 12) xs.forEach(function (x) { line(ctx, m, [[x, p], [x, 0]], { c: GREEN, w: w * 0.7, a: 1, dash: [5, 5] }); });
    xs.forEach(function (x) { dot(ctx, m, x, p, Math.max(4.5, (it.w || 2) * 1.7, 4.5 * px), GREEN, true, 1); });
    K.say([M.up + ' = ' + K.y(p), S.amount(hit.n)].filter(Boolean).join(' · '), m.sy(p));
    if (xs.length <= 6) xs.forEach(function (x) { K.label(x, axis ? 0 : p, K.x(x, K.loose(p))); });
  }

  window.PlaneSys = S;
})();
