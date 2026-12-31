/* ============================================================
   Вектор — таблиця значень під графіком.

   31.12.26: «таблиця значень функції» — із плану математики на дошці.

   На площині (board.js, t: 'f'):
     tab — 1: таблиця під рамкою і її точки на кривій; 2: рядок y порожній — рахує учень;
     tabx — які x: числа, як їх набрали; немає — підібрані самі.

   Рядок — на кожну криву (не нерівність і не повернуту), не більше чотирьох. Живе окремо від board.js:
   той лише питає, скільки місця вона займає, і кличе малювати.
   ============================================================ */
(function () {
  'use strict';
  var T = {}, PI = Math.PI, INK = '#17163A', MOST = 7, LINES = 4;
  var ANGLES = [0, PI / 6, PI / 4, PI / 3, PI / 2, PI, 3 * PI / 2];

  /* ---------- Які x ---------- */

  /** Число, яке легко поставити точкою: ціле або дріб із невеликим знаменником. */
  function plain(v) {
    if (!isFinite(v) || Math.abs(v) > 1000) return false;
    return [1, 2, 3, 4, 5, 6, 8, 10].some(function (d) { return Math.abs(v * d - Math.round(v * d)) < 1e-7; });
  }
  function ints(from, to) { var out = []; for (var x = from; x <= to; x++) out.push(x); return out; }
  function byZero(a, b) { return Math.abs(a) - Math.abs(b) || b - a; }
  function up(a, b) { return a - b; }

  /** Довкола чого брати цілі: у параболи — вершина, у решти — нуль, якщо його видно. */
  function middle(f, W) {
    var y = [-1, 0, 1, 2].map(f), a = (y[0] - 2 * y[1] + y[2]) / 2, b = (y[2] - y[0]) / 2;
    if (Math.abs(a) > 1e-9 && Math.abs(4 * a + 2 * b + y[1] - y[3]) < 1e-7) return Math.round(-b / (2 * a));
    return W.xa <= 0 && W.xb >= 0 ? 0 : Math.round((W.xa + W.xb) / 2);
  }

  /**
   * Сім x для функції f: цілі довкола середини; де з них значення «некругле» — ті, де кругле
   * (√x — 0, 1, 4, 9; log₂x — 1/4, 1/2, 1, 2, 4), а для тригонометрії — табличні кути.
   */
  T.pick = function (f, ex, W) {
    if (/(^|[^a-z])(sin|cos|tg|ctg|tan|cot)(?!h)/i.test(ex) && !/arc/i.test(ex)) return ANGLES;
    function good(x) { return plain(f(x)); }
    var c = middle(f, W), near = ints(c - 3, c + 3), log = /log|ln|lg/.test(ex);
    if (near.filter(good).length >= 5) return near.filter(function (x) { return isFinite(f(x)); });
    var round = (log ? [1 / 8, 1 / 4, 1 / 2] : []).concat(ints(-100, 100)).filter(good).sort(byZero).slice(0, MOST);
    if (round.length >= 3) return round.sort(up);
    return ints(Math.ceil(W.xa), Math.floor(W.xb)).filter(function (x) { return isFinite(f(x)); }).sort(function (a, b) { return Math.abs(a - c) - Math.abs(b - c); }).slice(0, MOST).sort(up);
  };

  /* ---------- Модель ---------- */

  function lines(it) {
    return window.Board.plainCurves(it).slice(0, LINES);
  }

  /** Які x у таблиці площини. */
  T.xs = function (it) {
    var own = Array.isArray(it.tabx) ? it.tabx.filter(function (x) { return typeof x === 'number' && isFinite(x); }).slice(0, 12) : [], g = lines(it)[0];
    return own.length ? own : g ? T.pick(g.f, g.ex, window.Board.planeWin(it)) : [];
  };

  /** Рядок чисел: з одним знаком після коми — десятковими, інакше все, що можна, — звичайними дробами. */
  function told(list) {
    var short = list.every(function (v) { return !isFinite(v) || Math.abs(v * 10 - Math.round(v * 10)) < 1e-7; });
    return list.map(function (v) {
      var d = short || !plain(v) ? 0 : [1, 2, 3, 4, 5, 6, 8, 10].filter(function (k) { return Math.abs(v * k - Math.round(v * k)) < 1e-7; })[0];
      if (!isFinite(v)) return '—';
      return d > 1 ? window.Board.num(Math.round(v * d)) + '/' + d : window.Board.num(v, 100);
    });
  }

  /** { xs: ['−1', …], rows: [{ n, c, ys: ['1', …] }] }; таблиці немає — null. */
  T.of = function (it) {
    var xs = it.tab ? T.xs(it) : [];
    if (!xs.length) return null;
    return { at: xs, xs: told(xs), rows: lines(it).map(function (g) { return { n: g.n, c: g.c, f: g.f, ys: told(xs.map(g.f)) }; }) };
  };

  /** Де вона: рамка під площиною, ширина стовпця, висоти рядків. */
  function layout(it, M) {
    var x1 = Math.min(it.a[0], it.a[2]), w = Math.abs(it.a[2] - it.a[0]), y = Math.max(it.a[1], it.a[3]), cell = w / (M.xs.length + 1), fs = Math.max(6, Math.min(cell * 0.34, w / 24));
    function high(list) { return fs * (list.some(function (s) { return window.Frac.tall(s, { strict: 1 }); }) ? 2.9 : 1.9); }
    return { x: x1, y: y + fs * 0.9, w: w, cell: cell, fs: fs, h: [high(M.xs)].concat(M.rows.map(function (r) { return high(r.ys); })) };
  }

  /** Нижній край таблиці; немає її — null. */
  T.bottom = function (it) {
    var M = T.of(it), L = M && layout(it, M);
    return L && L.y + L.h.reduce(function (s, h) { return s + h; }, 0);
  };

  /* ---------- Малюнок ---------- */

  function put(ctx, s, x, y, most, fs, c, face) {
    var o = { strict: 1 }, w;
    ctx.font = face + ' ' + fs + 'px Manrope, "Segoe UI", system-ui, sans-serif';
    w = window.Frac.size(ctx, s, o).w;
    if (w > most) ctx.font = face + ' ' + fs * most / w + 'px Manrope, "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = c;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    window.Frac.put(ctx, s, x, y, o);
  }

  function rule(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  T.draw = function (ctx, it, m) {
    var M = T.of(it);
    if (!M) return;
    var L = layout(it, M), y = L.y, hidden = it.tab === 2, end = T.bottom(it);
    ctx.save();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(L.x, L.y, L.w, end - L.y);
    [{ n: 'x', c: INK, ys: M.xs }].concat(M.rows).forEach(function (r, i) {
      var mid = y + L.h[i] / 2;
      put(ctx, r.n, L.x + L.cell / 2, mid, L.cell * 0.86, L.fs, r.c, 'italic 700');
      if (!i || !hidden) r.ys.forEach(function (s, k) { put(ctx, s, L.x + L.cell * (k + 1.5), mid, L.cell * 0.86, L.fs, INK, '600'); });
      y += L.h[i];
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, L.fs * 0.07);
      if (i < M.rows.length) rule(ctx, L.x, y, L.x + L.w, y);
    });
    for (var k = 1; k <= M.xs.length; k++) rule(ctx, L.x + L.cell * k, L.y, L.x + L.cell * k, end);
    if (!hidden) dots(ctx, it, m, M);
    ctx.restore();
  };

  /** Точки таблиці на кривих — ті, що в рамці. */
  function dots(ctx, it, m, M) {
    var W = window.Board.planeWin(it), r = Math.max(3.5, (it.w || 2) * 1.7);
    M.rows.forEach(function (g) {
      M.at.forEach(function (x) {
        var y = g.f(x);
        if (!(x >= W.xa && x <= W.xb && y >= W.ya && y <= W.yb)) return;
        ctx.beginPath(); ctx.arc(m.sx(x), m.sy(y), r, 0, 2 * PI);
        ctx.fillStyle = g.c; ctx.fill();
      });
    });
  }

  window.ValTable = T;
})();
