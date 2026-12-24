/* Поворот функції на координатній площині: рукою чи числом, на скільки завгодно градусів.

   24.12.2026: «мати змогу крутити функцію як хочу, повернути на градуси як хочу».

   Пряма після повороту — знову функція, тож у неї міняється сама формула: кут нахилу α дає k = tg α, і перетини, нулі,
   площа, точка працюють далі. Лише прямовисну формулою «y = …» не записати. Решта кривих після повороту вже не функції:
   формула лишається, а малюнок повертається навколо центра.

   Рядок графіка несе tu = [градуси, x центра, y центра]. У прямої градуси — 0 (вони у формулі), у прямовисної — 90, а її
   формула — висота центра. Кути — проти годинникової стрілки. */
(function () {
  'use strict';

  var T = {}, D2R = Math.PI / 180;

  /** Придатний tu — три числа. Зіпсоване в базі чи в каналі рядок не бере. */
  T.ok = function (tu) { return Array.isArray(tu) && tu.length === 3 && tu.every(function (v) { return typeof v === 'number' && isFinite(v); }); };
  /** Чи малюнок стоїть не так, як записано у формулі. */
  T.moved = function (row) { return !!(row.tu && row.tu[0]); };

  /* ---------- Кути ---------- */

  /** Від −180° до 180°. */
  function norm(deg) { var d = deg % 360; return d > 180 ? d - 360 : d <= -180 ? d + 360 : d; }

  /** Кут, як його пишуть: 45°; 63,4°; −30°. */
  T.say = function (deg) { return String(Math.round(deg * 10) / 10 || 0).replace('.', ',').replace('-', '−') + '°'; };

  /** Кут нахилу прямої з коефіцієнтом k: від 0° до 180°. */
  function incline(k) { var a = Math.atan(k) / D2R; return a < 0 ? a + 180 : a; }

  /* ---------- Пряма ---------- */

  /** Чи функція — пряма: { k, b }. Прокол чи злам — уже ні: тоді вона крутиться як малюнок, з проколом разом. */
  T.line = function (f) {
    var b = f(0), k = f(1) - b;
    for (var x = -10; x <= 10; x += 0.5) {
      if (!(Math.abs(f(x) - (k * x + b)) <= 1e-9 * (1 + Math.abs(k * x) + Math.abs(b)))) return null;
    }
    return { k: k, b: b };
  };

  var SLOPES = { 0: [0, ''], 30: [Math.sqrt(3) / 3, '√3/3·x'], 45: [1, 'x'], 60: [Math.sqrt(3), '√3·x'] };

  /** k = tg α і «kx» словами; α від 0° до 180°. Табличний кут — точно, решта — до тисячних: кут із них читається той самий. */
  function slope(deg) {
    var up = deg > 90 ? 180 - deg : deg, k = Math.round(Math.tan(up * D2R) * 1000) / 1000;
    var known = SLOPES[Math.round(up * 1e6) / 1e6] || [k, k ? String(k).replace('.', ',') + 'x' : ''];
    return { k: deg > 90 ? -known[0] : known[0], s: (deg > 90 && known[1] ? '−' : '') + known[1] };
  }

  /** Права частина прямої, що йде крізь (x; y) під кутом deg. num — як писати число. */
  function through(deg, x, y, num) {
    var K = slope(deg), b = y - K.k * x, B = num(b, 1000);
    if (!K.s) return B;
    return K.s + (B === '0' ? '' : B.charAt(0) === '−' ? ' − ' + B.slice(1) : ' + ' + B);
  }

  /** Пряма словами для панелі: «k = tg 60° = √3». num — як писати число. */
  T.note = function (t, f, num) {
    if (!t.line) return '';
    if (t.deg === 90) return 'tg 90° не існує';
    var k = T.line(f).k, a = Math.round(t.deg * 10) / 10;
    return 'k = tg ' + T.say(a) + (Math.abs(Math.tan(a * D2R) - k) < 1e-9 ? ' = ' : ' ≈ ') + num(k, 1000);
  };

  /* ---------- Центр ---------- */

  function inside(W, x, y) { return x >= W.xa && x <= W.xb && y >= W.ya && y <= W.yb; }
  /** Не за межі [a; b]; хвостів на зразок 2,0299999999999994 у базу не пишемо. */
  function clamp(v, a, b) { return +Math.max(a, Math.min(b, v)).toPrecision(10); }
  /** Середина відрізка [a; b] — за змоги ціла. */
  function middle(a, b) { var m = (a + b) / 2, r = Math.round(m); return r >= a && r <= b ? r : m; }

  /** Які x прямої видно в рамці: [від, до]. */
  function seen(L, W) {
    var at = L.k ? [(W.ya - L.b) / L.k, (W.yb - L.b) / L.k] : [W.xa, W.xb];
    return [Math.max(W.xa, Math.min(at[0], at[1])), Math.min(W.xb, Math.max(at[0], at[1]))];
  }

  /** Центр, поки його не обрали: у прямої — точка на осі y, у кривої — початок координат; не видно — середина видимого. */
  function home(L, W) {
    var y = L ? L.b : 0;
    if (inside(W, 0, y)) return [0, y];
    if (!L) return [middle(W.xa, W.xb), middle(W.ya, W.yb)];
    var s = seen(L, W), x = s[1] > s[0] ? middle(s[0], s[1]) : 0;
    return [x, L.k * x + L.b];
  }

  /** Обраний центр; пряма з нього зійшла (формулу переписали) — уже не центр. */
  function pivot(L, tu, W) {
    return tu && (!L || Math.abs(L.k * tu[1] + L.b - tu[2]) <= (W.yb - W.ya) / 400) ? tu.slice(1) : home(L, W);
  }

  /**
   * Як стоїть рядок графіка: { line — чи пряма, deg — кут нахилу прямої або поворот кривої, at — центр [x, y] }.
   * Нерівність, рівняння чи недописане не крутяться — null.
   */
  T.of = function (row, f, W) {
    if (!f || row.rel || row.op) return null;
    var L = T.line(f), deg = row.tu ? row.tu[0] : 0;
    if (L && deg) return { line: true, deg: 90, at: row.tu.slice(1) };
    return { line: !!L, deg: L ? incline(L.k) : deg, at: pivot(L, row.tu, W) };
  };

  /** Повернути рядок до кута deg: { ex, tu }. num — як писати число (Board.num). */
  T.to = function (row, f, W, deg, num) {
    var t = T.of(row, f, W), x = t.at[0], y = t.at[1], a = (deg % 180 + 180) % 180;
    if (!t.line) return { ex: row.ex, tu: [norm(deg), x, y] };
    return Math.abs(a - 90) < 0.005 ? { ex: num(y, 1000), tu: [90, x, y] } : { ex: through(a, x, y, num), tu: [0, x, y] };
  };

  /** Найближче до v зі stops, якщо до нього не далі reach. */
  function snap(v, stops, reach) {
    var best = (stops || []).reduce(function (b, s) { return b === null || Math.abs(s - v) < Math.abs(b - v) ? s : b; }, null);
    return best !== null && Math.abs(best - v) <= reach ? best : v;
  }

  /** Перенести центр до (x; y): у прямої він ковзає по ній, у кривої — будь-де в рамці. o: xs, ys — куди липне, dx, dy — здалеку. */
  T.move = function (row, f, W, x, y, o, num) {
    var t = T.of(row, f, W), L = t.line && t.deg !== 90 && T.line(f);
    if (L) {
      var s = seen(L, W), p = clamp(snap((x + L.k * (y - L.b)) / (1 + L.k * L.k), o.xs, o.dx), s[0], s[1]);
      return { ex: row.ex, tu: [0, p, L.k * p + L.b] };
    }
    var py = clamp(snap(y, o.ys, o.dy), W.ya, W.yb);
    if (t.line) return { ex: num(py, 1000), tu: [90, t.at[0], py] };
    return { ex: row.ex, tu: [t.deg, clamp(snap(x, o.xs, o.dx), W.xa, W.xb), py] };
  };

  /* ---------- Сам поворот ---------- */

  function around(deg, px, py) {
    var c = Math.cos(deg * D2R), s = Math.sin(deg * D2R);
    return function (x, y) { return [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c]; };
  }
  /** Куди стає точка графіка після повороту; back — звідки вона. */
  T.go = function (tu) { return around(tu[0], tu[1], tu[2]); };
  T.back = function (tu) { return around(-tu[0], tu[1], tu[2]); };

  /** Для малювання: x — які x самої функції можуть потрапити в рамку, go — поворот, has(x, y) — чи повернута точка в рамці. */
  T.frame = function (tu, W) {
    var go = T.go(tu), back = T.back(tu);
    var xs = [[W.xa, W.ya], [W.xa, W.yb], [W.xb, W.ya], [W.xb, W.yb]].map(function (p) { return back(p[0], p[1])[0]; });
    return { x: [Math.min.apply(null, xs), Math.max.apply(null, xs)], go: go, has: function (x, y) { var p = go(x, y); return inside(W, p[0], p[1]); } };
  };

  /* ---------- Малюнок ----------
     m — перетворення площини (board.js, planeMap); далі все — в одиницях дошки. */

  /** Той самий кут на екрані: одиниці по осях бувають різні. */
  function tilt(m, deg) { return Math.atan2(Math.sin(deg * D2R) * m.ky, Math.cos(deg * D2R) * m.kx); }
  function framed(m, p) { return p[0] >= m.x1 && p[0] <= m.x2 && p[1] >= m.y1 && p[1] <= m.y2; }
  function centre(t, m) { return [m.sx(t.at[0]), m.sy(t.at[1])]; }

  /** Маркери: c — центр, e — кінець променя, за який крутять, deg — куди той промінь дивиться. Центру не видно — null. */
  T.hand = function (t, m) {
    var c = centre(t, m), r = 0.34 * Math.min(m.x2 - m.x1, m.y2 - m.y1), a = tilt(m, t.deg);
    function end(s) { return [c[0] + s * r * Math.cos(a), c[1] - s * r * Math.sin(a)]; }
    var flip = t.line && !framed(m, end(1)) && framed(m, end(-1));                     // у прямої два кінці — беремо той, що в рамці
    return framed(m, c) ? { c: c, e: end(flip ? -1 : 1), deg: t.deg + (flip ? 180 : 0) } : null;
  };

  function pale(c, alpha) { return 'rgba(' + [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }).join(',') + ',' + alpha + ')'; }

  function trace(ctx, pts) { ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); }

  /** Дуга від осі до кута b (радіани, проти годинникової) — ламаною: дуг стара копія уроку не знає. Прямий кут — квадратиком. */
  function arc(p, r, b, side) {
    if (Math.abs(Math.abs(b) - Math.PI / 2) < 1e-6) return [[p[0] + side, p[1]], [p[0] + side, p[1] - Math.sign(b) * side], [p[0], p[1] - Math.sign(b) * side]];
    for (var out = [], n = Math.max(6, Math.ceil(Math.abs(b) / 0.09)), i = 0; i <= n; i++) out.push([p[0] + r * Math.cos(b * i / n), p[1] - r * Math.sin(b * i / n)]);
    return out;
  }

  /** Де може стати число кута: посередині між сторонами, а як тісно — за стороною. */
  function spots(p, r, b, fsz) {
    return function (w, h) {
      return [[b / 2, 0.4], [b / 2, 1.3], [b * 0.35, 0.4], [b * 0.65, 0.4], [b + (b < 0 ? -0.4 : 0.4), 0.3], [b < 0 ? 0.4 : -0.4, 0.3]].map(function (s) {
        var d = r + s[1] * fsz + w / 2 * Math.abs(Math.cos(s[0])) + h * Math.abs(Math.sin(s[0]));
        return [p[0] + d * Math.cos(s[0]) - w / 2, p[1] - d * Math.sin(s[0])];
      });
    };
  }

  /** Кут із вершиною p між напрямом осі x і стороною під кутом b: заливка, дуга, число. */
  function corner(ctx, kit, p, r, b, c, deg) {
    var pts = b ? arc(p, r, b, 0.85 * kit.fsz) : [];
    if (b) {
      ctx.setLineDash([]);
      trace(ctx, [p].concat(pts)); ctx.closePath(); ctx.fillStyle = pale(c, 0.16); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = kit.w; trace(ctx, pts); ctx.stroke();
    }
    kit.label(T.say(deg), c, spots(p, r, b, kit.fsz));
  }

  /** Промінь із p під кутом a завдовжки r — пунктиром. */
  function beam(ctx, kit, p, a, r, c) {
    ctx.strokeStyle = c; ctx.lineWidth = kit.w; ctx.setLineDash([5, 5].map(function (d) { return d * kit.w / 1.4; }));
    trace(ctx, [p, [p[0] + r * Math.cos(a), p[1] - r * Math.sin(a)]]); ctx.stroke();
  }

  /** Де пряма перетинає вісь x, якщо там є місце на дугу r; інакше — null. */
  function foot(t, m, r) {
    if (!t.deg) return null;
    var x = m.sx(t.at[0] - t.at[1] / Math.tan(t.deg * D2R)), y = m.sy(0);
    return x - r >= m.x1 && x + r <= m.x2 && y <= m.y2 && y - r >= m.y1 ? [x, y] : null;
  }

  /** Кут нахилу прямої: біля її перетину з віссю x, а як його не видно — біля центра, від пунктиру, рівного осі. */
  function slanted(ctx, m, q, kit, feet) {
    var r = 2.2 * kit.fsz, at = foot(q.t, m, r), p = at || centre(q.t, m);
    if (!framed(m, p)) return;
    r += 1.3 * kit.fsz * feet.filter(function (f) { return Math.hypot(f[0] - p[0], f[1] - p[1]) < 4 * kit.fsz; }).length;      // кілька прямих з одної точки — дуги одна за одною
    feet.push(p);
    if (!at && q.t.deg) beam(ctx, kit, p, 0, r + 1.3 * kit.fsz, q.c);
    corner(ctx, kit, p, r, tilt(m, q.t.deg), q.c, q.t.deg);
  }

  /** Повернута крива, яку крутять: де вона була — блідим пунктиром, біля центра — на скільки повернуто. */
  function spun(ctx, m, q, kit) {
    var h = T.hand(q.t, m), b = tilt(m, q.t.deg);
    if (q.t.deg) kit.curve(q.f, pale(q.c, 0.5), { dash: [5, 5], w: kit.w });
    if (!h) return;
    beam(ctx, kit, h.c, b, Math.hypot(h.e[0] - h.c[0], h.e[1] - h.c[1]), q.c);
    if (!q.t.deg) return;
    beam(ctx, kit, h.c, 0, 4 * kit.fsz, q.c);
    corner(ctx, kit, h.c, 2.2 * kit.fsz, b, q.c, q.t.deg);
  }

  /**
   * Кути на площині. list — [{ c — колір, t — Turn.of, f — функція, on — чи крутять саме її }];
   * kit: fsz — кегль, w — товщина тонких ліній, curve(f, колір, вигляд), label(напис, колір, місця(w, h)).
   */
  T.draw = function (ctx, m, list, kit) {
    var feet = [];
    ctx.save();
    list.forEach(function (q) {
      if (q.t.line) slanted(ctx, m, q, kit, feet); else if (q.on) spun(ctx, m, q, kit);
      var p = centre(q.t, m);
      if (!q.on || !framed(m, p)) return;
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.4 * kit.w, 0, Math.PI * 2); ctx.fillStyle = q.c; ctx.fill();
    });
    ctx.restore();
  };

  window.Turn = T;
})();
