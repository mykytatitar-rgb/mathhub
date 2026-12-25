/* Обернені тригонометричні й гіперболічні функції — той самий елемент дошки t: 'u', що й тригонометричне коло (trig.js).

   25.12.26: «додати ще секант, косекант, інверсивні тригонометричні функції а також sinh cosh».

   arcsin x — це дуга: число x відкладено на осі (для arctg — на лінії тангенсів), а відповідь — дуга кола від (1; 0) до
   точки над ним. Бліда дуга — головний проміжок: інших дуг функція не дає. На графіку поруч той самий масштаб, тож дуга
   й прямовисний відрізок під точкою — однакової довжини.

   sinh t і cosh t на колі немає: це координати точки гіперболи x² − y² = 1, як sin t і cos t — точки кола. Там t — подвоєна
   площа сектора; віяло ліній її показує. */
(function () {
  'use strict';

  var T = window.Trig, K = T && T.kit;
  if (!K) return;
  var PI = Math.PI, HALF = PI / 2;

  /* ---------- Числа словами ---------- */

  /** Табличне число — точно (√3/2), до сотих — як є, решта — ≈. */
  function plain(v) {
    var known = K.KNOWN.filter(function (k) { return K.close(Math.abs(v), k[0]); })[0], short = Math.round(v * 100) / 100;
    if (known) return (v < 0 && known[0] ? '−' : '') + known[1];
    return (K.close(v, short) ? '' : '≈ ') + K.decimal(v);
  }

  /** Наступне за v число переліку в бік dir; далі немає — крайнє. */
  function next(list, v, dir) {
    var rest = list.filter(function (k) { return dir * (k - v) > 1e-4; });
    return rest.length ? (dir > 0 ? Math.min : Math.max).apply(null, rest) : v;
  }

  /** Липне до числа переліку за 6 px, але не далі, ніж пів дороги до сусіднього. */
  function snap(list, v, R, o) {
    var k = list.slice().sort(function (a, b) { return Math.abs(a - v) - Math.abs(b - v); })[0];
    return !o.free && Math.abs(k - v) * R <= Math.min(6 * o.px, 0.05 * R) ? k : v;
  }

  function both(list) { return list.map(function (v) { return -v; }).reverse().concat(0, list); }
  function clamp(v, most) { return Math.max(-most, Math.min(most, v)); }
  function off(L, p, x, y) { return Math.hypot(x - L.at(p[0], p[1])[0], y - L.at(p[0], p[1])[1]); }

  /** Найдовші — першими: коротші відрізки на тій самій прямій лишаються видними. */
  function longFirst(list) { return list.slice().sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); }); }

  /* ---------- Обернені ----------
     of — число кута, back — кут числа; lo, hi — головний проміжок; seat — де число x лежить у колі; how — куди його ведуть:
     'up' — угору-вниз, 'across' — уздовж осі x. */
  var S3 = Math.sqrt(3), UNIT = both([1 / 2, Math.SQRT1_2, S3 / 2, 1]), LINE = both([S3 / 3, 1, S3]), FAR = 2.2;
  var ARC = {
    arcsin: { of: Math.sin, back: Math.asin, lo: -HALF, hi: HALF, how: 'up', most: 1, table: UNIT, seat: function (x) { return [[0, 0], [0, x]]; } },
    arccos: { of: Math.cos, back: Math.acos, lo: 0, hi: PI, how: 'across', most: 1, table: UNIT, seat: function (x) { return [[0, 0], [x, 0]]; } },
    arctg: { of: Math.tan, back: Math.atan, lo: -HALF, hi: HALF, how: 'up', most: FAR, table: LINE, limits: [-HALF, HALF], seat: function (x) { return [[1, 0], [1, x]]; } },
    arcctg: { of: function (a) { return 1 / Math.tan(a); }, back: function (x) { return HALF - Math.atan(x); }, lo: 0, hi: PI, how: 'across', most: FAR, table: LINE, limits: [0, PI],
      seat: function (x) { return [[0, 1], [x, 1]]; } }
  };
  T.COLORS.arcsin = T.COLORS.sin; T.COLORS.arccos = T.COLORS.cos; T.COLORS.arctg = T.COLORS.tg; T.COLORS.arcctg = T.COLORS.ctg;

  function most(fn) { return Math.max.apply(null, fn.map(function (f) { return ARC[f].most; })); }
  function tableOf(fn) { return fn.reduce(function (all, f) { return all.concat(ARC[f].table); }, []); }

  /** Кут або null: arcsin 2 не існує. */
  function arcAt(f, x) { return Math.abs(x) <= 1 + 1e-6 || ARC[f].most > 1 ? ARC[f].back(ARC[f].most > 1 ? x : clamp(x, 1)) : null; }

  function arcLayout(p, f) {
    var wide = most(p.fn) > 1, half = p.fn.indexOf('arcctg') >= 0 ? 2.4 : 1.5, top = p.fn.indexOf('arctg') >= 0 ? 2.4 : 1.35, reach = wide ? FAR + 0.3 : 1.6;
    var lo = Math.min.apply(null, p.fn.map(function (n) { return ARC[n].lo; })), hi = Math.max.apply(null, p.fn.map(function (n) { return ARC[n].hi; }));
    var W = 2 * half + (p.gr ? 0.3 + 2 * reach : 0), H = Math.max(2 * top, p.gr ? hi - lo + 0.8 : 0), R = Math.min((f.x2 - f.x1) / W, (f.y2 - f.y1) / H);
    var cx = (f.x1 + f.x2 - W * R) / 2 + half * R, cy = (f.y1 + f.y2) / 2;
    return {
      frame: f, R: R, cx: cx, cy: cy, half: half - K.EDGE, top: top - K.EDGE, t0: 0, lo: lo, hi: hi, reach: reach - K.EDGE,
      sx: function (x) { return cx + (half + 0.3 + reach + x) * R; },
      sy: function (a) { return cy + ((lo + hi) / 2 - a) * R; },
      at: function (x, y) { return [cx + x * R, cy - y * R]; }
    };
  }

  /** За що взяли: 'up', 'across' — число на осі чи лінії, 'ray' — коло, 'graph' — точка графіка чи вертикаль під нею. */
  function arcGrab(p, L, x, y, reach) {
    var hit = p.fn.filter(function (f) { return off(L, ARC[f].seat(p.th)[1], x, y) <= reach; })[0], ys = [L.sy(0)];
    if (hit) return ARC[hit].how;
    if (Math.abs(Math.hypot(x - L.cx, y - L.cy) - L.R) <= reach) return 'ray';
    p.fn.forEach(function (f) { var a = arcAt(f, p.th); if (a !== null) ys.push(L.sy(a)); });
    return p.gr && Math.abs(x - L.sx(p.th)) <= reach && y >= Math.min.apply(null, ys) - reach && y <= Math.max.apply(null, ys) + reach ? 'graph' : '';
  }

  function arcDrag(p, L, how, x, y, o) {
    var right = (x - L.cx) / L.R, up = (L.cy - y) / L.R;
    var to = { up: up, across: right, graph: (x - L.sx(0)) / L.R, ray: ARC[p.fn[0]].of(Math.atan2(up, right)) }[how];
    return snap(tableOf(p.fn), clamp(to, most(p.fn)), L.R, o);
  }

  /** Крива y = f(x) для кутів від a до b — за кутом, а не за x: біля x = ±1 вона прямовисна. */
  function arcCurve(P, f, a, b, c, w, how) {
    var L = P.L;
    if (Math.abs(b - a) > 1e-6) K.stroke(P, K.trace(P, a, b, function (t) { return [L.sx(ARC[f].of(t)), L.sy(t)]; }), c, w, how);
  }

  function drawArcAxes(P) {
    var L = P.L, x0 = L.sx(0), end = Math.floor(L.reach);
    P.p.fn.forEach(function (f) {
      (ARC[f].limits || []).forEach(function (a) { K.stroke(P, [[L.sx(-L.reach), L.sy(a)], [L.sx(L.reach), L.sy(a)]], K.pale(T.COLORS[f]), P.thin, 'dash'); });
    });
    K.axis(P, [L.sx(-L.reach), L.sy(0)], [L.sx(L.reach), L.sy(0)]);
    K.axis(P, [x0, L.sy(L.lo - 0.34)], [x0, L.sy(L.hi + 0.34)]);
    both([1, 2].slice(0, end)).forEach(function (x) { K.stroke(P, [[L.sx(x), L.sy(0) - P.tick], [L.sx(x), L.sy(0) + P.tick]], K.INK, P.line); });
    heights(L).forEach(function (a) { K.stroke(P, [[x0 - P.tick, L.sy(a)], [x0 + P.tick, L.sy(a)]], K.INK, P.line); });
  }

  /** Поділки осі кутів: −π/2, π/2, π. */
  function heights(L) { return [-HALF, HALF, PI].filter(function (a) { return a >= L.lo && a <= L.hi; }); }

  function drawArcGraph(P, seen) {
    var L = P.L, x = P.p.th;
    drawArcAxes(P);
    if (P.p.full) P.p.fn.forEach(function (f) {
      var A = ARC[f], end = A.most > 1 ? L.reach : 1;
      arcCurve(P, f, A.back(-end), A.back(end), K.pale(T.COLORS[f]), P.line, 'pale');
    });
    longFirst(seen).forEach(function (s) { K.stroke(P, [[L.sx(x), L.sy(0)], [L.sx(x), L.sy(s.v)]], s.c, P.line); });
    seen.forEach(function (s) {
      K.stroke(P, [[L.sx(x), L.sy(s.v)], [L.sx(0), L.sy(s.v)]], s.c, P.thin, 'dash');
      arcCurve(P, s.f, ARC[s.f].back(0), s.v, s.c, P.bold);
    });
    K.dot(P, [L.sx(x), L.sy(0)], P.dot * 0.7, P.p.c);
    seen.forEach(function (s) { K.dot(P, [L.sx(x), L.sy(s.v)], P.dot * 0.85, s.c, true); });
  }

  /* У колі: число на своїй осі, звідти — точка кола, промінь і дуга-відповідь. Друга функція малює свою дугу трохи ближче до
     центра, щоб обидві було видно. */
  function drawArcs(P, seen) {
    var L = P.L, x = P.p.th;
    seen.forEach(function (s, i) {
      var A = ARC[s.f], seat = A.seat(x), q = [Math.cos(s.v), Math.sin(s.v)], r = 1 - 0.1 * i;
      function near() { return r; }
      K.stroke(P, K.polar(P, A.lo, A.hi, near), K.pale(s.c), P.bold, 'pale');
      K.stroke(P, [L.at(q[0], q[1]), L.at(seat[1][0], seat[1][1])], s.c, P.thin, 'dash');
      K.stroke(P, [L.at(0, 0), L.at(q[0], q[1])], s.c, P.line);
      if (Math.abs(s.v) < 1e-6) return;
      K.stroke(P, K.polar(P, 0, s.v, near), s.c, P.bold);
      s.r = 0.2 + 0.13 * i;
      K.stroke(P, K.polar(P, 0, s.v, function () { return s.r; }), s.c, P.line);
    });
    P.p.fn.forEach(function (f) {
      var seat = ARC[f].seat(x);
      if (Math.abs(x) > 1e-9) K.stroke(P, [L.at(seat[0][0], seat[0][1]), L.at(seat[1][0], seat[1][1])], T.COLORS[f], P.bold);
    });
  }

  function drawArcDots(P, seen) {
    var L = P.L;
    seen.forEach(function (s) { K.dot(P, L.at(Math.cos(s.v), Math.sin(s.v)), P.dot * 0.85, s.c, true); });
    P.p.fn.forEach(function (f) { var q = ARC[f].seat(P.p.th)[1]; K.dot(P, L.at(q[0], q[1]), P.dot, P.p.c, true); });
  }

  function sayArcs(P, seen) {
    var L = P.L, x = P.p.th, lost = P.p.fn.filter(function (f) { return arcAt(f, x) === null; });
    seen.forEach(function (s) { K.sayAngle(P, s.v, s.r || 0.2, s.c); });
    P.p.fn.forEach(function (f) {
      var seat = ARC[f].seat(x), side = ARC[f].how === 'up' ? 1 : -1;
      K.write(P, lost.indexOf(f) >= 0 ? 'не існує' : plain(x), K.beside(seat, side), { c: lost.indexOf(f) >= 0 ? T.COLORS[f] : P.p.c });
    });
    if (P.p.gr) sayArcGraph(P, seen);
    K.sayPlane(P);
  }

  function sayArcGraph(P, seen) {
    var L = P.L, x = P.p.th, how = P.p.ang || 'rad', y0 = L.sy(0), x0 = L.sx(0), under = [[0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]];
    function atX(v) { return under.map(function (d) { return [[L.sx(v), y0 - d[1] * P.tick], d[0], d[1]]; }); }
    function atY(a) { return [-1, 1].reduce(function (all, d) { return all.concat([[[x0 + d * P.tick, L.sy(a)], d, 0], [[x0 + d * P.tick, L.sy(a)], d, 0.8], [[x0 + d * P.tick, L.sy(a)], d, -0.8]]); }, []); }
    K.write(P, plain(x), atX(x), { c: P.p.c });
    seen.forEach(function (s) { if (Math.abs(s.v) > 1e-6) K.write(P, T.angle(s.v, how), atY(s.v), { c: s.c }); });
    both([1, 2].slice(0, Math.floor(L.reach))).forEach(function (v) { if (v && !K.close(v, x)) K.write(P, plain(v), atX(v), {}); });
    heights(L).forEach(function (a) { if (!seen.some(function (s) { return K.close(s.v, a); })) K.write(P, T.angle(a, how), atY(a), {}); });
    K.sayNames(P, 'x', L.sx(L.reach), L.sy(L.hi + 0.34), L.sy(L.lo - 0.34));
    K.write(P, 'x', [[[L.sx(L.reach), y0], -0.3, -1.4], [[L.sx(L.reach), y0], -0.3, 1.4]], { font: K.LETTER });
    K.write(P, 'y', [[[x0, L.sy(L.hi + 0.34)], -1.4, -1], [[x0, L.sy(L.hi + 0.34)], 1.4, -1]], { font: K.LETTER });
  }

  T.group({
    fns: Object.keys(ARC), start: 1 / 2, letter: 'x', goFor: function (fn) { return most(fn) > 1 ? LINE : UNIT; },
    clean: function (x, fn) { return clamp(x, most(fn)); },
    arg: plain,
    value: function (f, x, how) { var a = arcAt(f, x); return a === null ? 'не існує' : T.angle(a, how); },
    step: function (x, dir, fn) { return next(tableOf(fn), x, dir); },
    layout: arcLayout, grab: arcGrab, drag: arcDrag,
    draw: function (P) {
      var seen = P.p.fn.map(function (f) { return { f: f, v: arcAt(f, P.p.th), c: T.COLORS[f] }; }).filter(function (s) { return s.v !== null; });
      K.drawCircle(P);
      if (P.p.gr) drawArcGraph(P, seen);
      drawArcs(P, seen);
      K.drawDots(P);
      drawArcDots(P, seen);
      sayArcs(P, seen);
    }
  });

  /* ---------- Гіперболічні ---------- */

  var LN2 = Math.log(2), LN3 = Math.log(3), HYP = { sinh: Math.sinh, cosh: Math.cosh }, LAST = 1.5, STOPS = both([0.5, LN2, 1, LN3, 1.5]);
  // за цих t значення — точні дроби: e^(ln 2) = 2, тож sinh = (2 − 1/2) : 2 = 3/4
  var EXACT = [[0, '0', '1'], [LN2, '3/4', '5/4'], [LN3, '4/3', '5/3']];
  T.COLORS.sinh = T.COLORS.sin; T.COLORS.cosh = T.COLORS.cos;

  function hypArg(t) {
    var ln = [[LN2, 'ln 2'], [LN3, 'ln 3']].filter(function (k) { return K.close(Math.abs(t), k[0]); })[0];
    return ln ? (t < 0 ? '−' : '') + ln[1] : plain(t);
  }

  function hypValue(f, t) {
    var row = EXACT.filter(function (k) { return K.close(Math.abs(t), k[0]); })[0];
    if (!row) return '≈ ' + K.decimal(HYP[f](t));
    return f === 'cosh' ? row[2] : (t < 0 && row[0] ? '−' : '') + row[1];
  }

  function hypLayout(p, f) {
    var half = 2.7, top = 2.5, reach = 1.95, W = 2 * half + (p.gr ? 0.3 + 2 * reach : 0), R = Math.min((f.x2 - f.x1) / W, (f.y2 - f.y1) / (2 * top));
    var cx = (f.x1 + f.x2 - W * R) / 2 + half * R, cy = (f.y1 + f.y2) / 2;
    return {
      frame: f, R: R, cx: cx, cy: cy, half: half - K.EDGE, top: top - K.EDGE, t0: 0, reach: reach - K.EDGE,
      sx: function (t) { return cx + (half + 0.3 + reach + t) * R; },
      sy: function (v) { return cy - v * R; },
      at: function (x, y) { return [cx + x * R, cy - y * R]; }
    };
  }

  function hypGrab(p, L, x, y, reach) {
    var up = clamp((L.cy - y) / L.R, L.top), ys = [L.cy].concat(p.fn.map(function (f) { return L.sy(HYP[f](p.th)); }));
    if (off(L, [Math.sqrt(1 + up * up), up], x, y) <= reach) return 'circle';
    return p.gr && Math.abs(x - L.sx(p.th)) <= reach && y >= Math.min.apply(null, ys) - reach && y <= Math.max.apply(null, ys) + reach ? 'graph' : '';
  }

  function hypDrag(p, L, how, x, y, o) {
    return snap(STOPS, clamp(how === 'graph' ? (x - L.sx(0)) / L.R : Math.asinh((L.cy - y) / L.R), LAST), L.R, o);
  }

  /** Гілка гіперболи від t = a до b; side −1 — ліва. */
  function branch(P, a, b, side) { return K.trace(P, a, b, function (t) { return P.L.at(side * Math.cosh(t), Math.sinh(t)); }); }

  function drawHyperbola(P) {
    var L = P.L, t = P.p.th, far = Math.asinh(L.top), n = Math.ceil(Math.abs(t) / 0.12);
    [1, -1].forEach(function (k) { K.stroke(P, [L.at(-L.top, -k * L.top), L.at(L.top, k * L.top)], K.PALE, P.thin, 'dash'); });
    K.axis(P, L.at(-L.half, 0), L.at(L.half, 0));
    K.axis(P, L.at(0, -L.top), L.at(0, L.top));
    for (var i = 1; i < n; i++) K.stroke(P, [L.at(0, 0), L.at(Math.cosh(t * i / n), Math.sinh(t * i / n))], K.pale(P.p.c), P.thin, 'pale');
    [1, -1].forEach(function (side) { K.stroke(P, branch(P, -far, far, side), K.INK, P.line); });
    if (t) K.stroke(P, branch(P, 0, t, 1), P.p.c, P.bold);
    K.stroke(P, [L.at(0, 0), L.at(Math.cosh(t), Math.sinh(t))], P.p.c, P.line);
  }

  function hypCurve(P, f, a, b, c, w, how) {
    if (Math.abs(b - a) > 1e-6) K.stroke(P, K.trace(P, a, b, function (t) { return [P.L.sx(t), P.L.sy(HYP[f](t))]; }), c, w, how);
  }

  function drawHypGraph(P) {
    var L = P.L, t = P.p.th, ys = [L.cy].concat(P.p.fn.map(function (f) { return L.sy(HYP[f](t)); }));
    K.axis(P, [L.sx(-L.reach), L.cy], [L.sx(L.reach), L.cy]);
    K.axis(P, [L.sx(0), L.sy(-L.top)], [L.sx(0), L.sy(L.top)]);
    [-1, 1].forEach(function (v) { K.stroke(P, [[L.sx(v), L.cy - P.tick], [L.sx(v), L.cy + P.tick]], K.INK, P.line); });
    [-2, -1, 1, 2].forEach(function (v) { K.stroke(P, [[L.sx(0) - P.tick, L.sy(v)], [L.sx(0) + P.tick, L.sy(v)]], K.INK, P.line); });
    if (P.p.full) P.p.fn.forEach(function (f) { var far = f === 'sinh' ? Math.asinh(L.top) : Math.acosh(L.top); hypCurve(P, f, -far, far, K.pale(T.COLORS[f]), P.line, 'pale'); });
    K.stroke(P, [[L.sx(t), Math.min.apply(null, ys)], [L.sx(t), Math.max.apply(null, ys)]], P.p.c, P.thin, 'dash');
    if (t) K.stroke(P, [[L.sx(0), L.cy], [L.sx(t), L.cy]], P.p.c, P.bold);
    P.p.fn.forEach(function (f) { hypCurve(P, f, 0, t, T.COLORS[f], P.bold); });
    K.dot(P, [L.sx(t), L.cy], P.dot * 0.7, P.p.c);
    P.p.fn.forEach(function (f) { K.dot(P, [L.sx(t), L.sy(HYP[f](t))], P.dot * 0.85, T.COLORS[f], true); });
  }

  /** Де в площині гіперболи лежить значення й звідки пунктир до графіка (як у trig.js для sin і cos). */
  function hypSeat(f, t) {
    var c = Math.cosh(t), s = Math.sinh(t);
    return f === 'sinh' ? { seg: [[c, 0], [c, s]], from: [c, s] } : { seg: [[0, 0], [c, 0]], turn: true };
  }

  function sayHyp(P) {
    var L = P.L, t = P.p.th, up = t < 0 ? -1 : 1, mid = t / 2, x0 = L.sx(0), under = [[0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]];
    P.p.fn.forEach(function (f) {
      if (Math.abs(HYP[f](t)) > 1e-9) K.write(P, hypValue(f, t), K.beside(hypSeat(f, t).seg, f === 'sinh' ? 1 : -up), { c: T.COLORS[f] });
    });
    if (t) K.write(P, 'S = ' + (t < 0 ? '−' : '') + 't/2', [0.62, 0.5, 0.75, 0.9].map(function (k) { return [k * Math.cosh(mid), k * Math.sinh(mid), 0, 0]; })
      .concat([[Math.cosh(mid), Math.sinh(mid), 1, 0], [Math.cosh(mid), Math.sinh(mid), 1, up], [Math.cosh(t) / 2, Math.sinh(t) / 2, -1, up]]), { c: P.p.c });
    K.write(P, 'x² − y² = 1', [[0, -1.9, -1, 0], [0, 1.9, -1, 0], [0, -1.9, 1, 0], [0, 1.9, 1, 0]], {});
    [1, -1].forEach(function (v) { K.write(P, plain(v), [[v, 0, -v, -1], [v, 0, -v, 1]], { k: 0.88 }); });
    K.sayLetters(P);
    if (!P.p.gr) return;
    function atX(v) { return under.map(function (d) { return [[L.sx(v), L.cy - d[1] * P.tick], d[0], d[1]]; }); }
    K.write(P, hypArg(t), atX(t), { c: P.p.c });
    [-1, 1].forEach(function (v) { if (!K.close(v, t)) K.write(P, plain(v), atX(v), {}); });
    [-2, -1, 1, 2].forEach(function (v) { K.write(P, plain(v), [[[x0 - P.tick, L.sy(v)], -1, 0], [[x0 + P.tick, L.sy(v)], 1, 0]], { k: 0.88 }); });
    K.sayNames(P, 't', L.sx(L.reach), L.sy(L.top), L.sy(-L.top));
    K.write(P, 't', [[[L.sx(L.reach), L.cy], -0.3, -1.4], [[L.sx(L.reach), L.cy], -0.3, 1.4]], { font: K.LETTER });
    K.write(P, 'y', [[[x0, L.sy(L.top)], -1.4, -1], [[x0, L.sy(L.top)], 1.4, -1]], { font: K.LETTER });
  }

  T.group({
    fns: Object.keys(HYP), start: 1, letter: 't', go: [-1, 0, 0.5, LN2, 1, LN3, 1.5], plain: true,
    clean: function (t) { return clamp(t, LAST); }, arg: hypArg, value: hypValue,
    step: function (t, dir) { return next(STOPS, t, dir); },
    layout: hypLayout, grab: hypGrab, drag: hypDrag,
    draw: function (P) {
      var t = P.p.th;
      drawHyperbola(P);
      if (P.p.gr) drawHypGraph(P);
      P.p.fn.forEach(function (f) {
        var v = HYP[f](t);
        K.drawSegment(P, f, v, v, hypSeat(f, t));
      });
      K.dot(P, P.L.at(Math.cosh(t), Math.sinh(t)), P.dot, P.p.c, true);
      sayHyp(P);
    }
  });
})();
