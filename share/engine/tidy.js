/* Рівна фігура: з намальованого рукою (притримав перо в кінці) і за точками
   (дотик — вершина, перша вершина ще раз — замкнули).

   Геометрія тут без дошки: Tidy.stroke — штрих → фігура, Tidy.square —
   «майже прямокутник» → прямокутник, Tidy.next — куди стане наступна вершина,
   Tidy.even — риска, проведена рукою, → рівна (без притримування).
   Нижче — як це робить рушій. Одиниця px — один піксель екрана в точках дошки. */
(function () {
  'use strict';

  var T = {};
  var D2R = Math.PI / 180, N = 128, REACH = 4;        // штрих — 128 точок уздовж; злам шукаємо на відстані чотирьох

  function tenth(v) { return Math.round(v * 10) / 10; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
  function cross(a, b) { return a[0] * b[1] - a[1] * b[0]; }
  function unit(a) { var l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; }
  function along(p, d, k) { return [p[0] + d[0] * k, p[1] + d[1] * k]; }
  function mean(list) { return list.reduce(function (s, v) { return s + v; }, 0) / list.length; }
  function centre(P) { return [mean(P.map(function (p) { return p[0]; })), mean(P.map(function (p) { return p[1]; }))]; }
  function at(P, i) { return P[(i % P.length + P.length) % P.length]; }
  function lens(P) { return P.map(function (p, i) { return dist(p, at(P, i + 1)); }); }
  /** Кут між напрямами, 0…180°. */
  function between(u, v) { return Math.abs(Math.atan2(cross(u, v), dot(u, v))) / D2R; }
  /** Наскільки сторони i та j не паралельні, °. */
  function tilt(P, i, j) { var a = between(sub(at(P, i + 1), P[i]), sub(at(P, j + 1), P[j])); return Math.min(a, 180 - a); }
  function angles(P) { return P.map(function (p, i) { return between(sub(at(P, i - 1), p), sub(at(P, i + 1), p)); }); }
  /** Чи всі числа однакові з точністю до частки tol. */
  function even(list, tol) { var m = mean(list); return list.every(function (v) { return Math.abs(v - m) <= m * tol; }); }
  function turned(P, c, a) {
    var co = Math.cos(a), si = Math.sin(a);
    return P.map(function (p) { var d = sub(p, c); return [c[0] + d[0] * co - d[1] * si, c[1] + d[0] * si + d[1] * co]; });
  }
  /** Точка перетину прямих {p, d}; null — паралельні. */
  function meet(a, b) {
    var k = cross(a.d, b.d);
    return Math.abs(k) < 0.02 ? null : along(a.p, a.d, cross(sub(b.p, a.p), b.d) / k);
  }
  function foot(p, l) { return along(l.p, l.d, dot(sub(p, l.p), l.d)); }

  /* ============================================================
     Майже рівна → рівна
     ============================================================ */

  // name — фігура дошки (Board.SHAPES); is — чи схожа; fix — зробити точною
  var THREE = [
    { sh: 'tri-eq', is: function (P, a) { return angles(P).every(function (v) { return Math.abs(v - 60) <= a; }); }, fix: regular },
    { sh: 'tri-right', is: function (P, a, l) { return Math.abs(angles(P)[rightest(P)] - 90) <= (even(legs(P, apex(P)), l) ? a / 2 : a); }, fix: function (P) {
      var i = rightest(P), V = P[i], A = at(P, i + 1), B = at(P, i + 2), u = unit(sub(A, V)), v = unit(sub(B, V)), s = cross(u, v) > 0 ? 1 : -1;
      var w = unit([u[0] + v[1] * s, u[1] - v[0] * s]);                // обидва катети доповертаємо порівну
      return put(P, [[i + 1, along(V, w, dist(A, V))], [i + 2, along(V, [-w[1] * s, w[0] * s], dist(B, V))]]);
    } },
    { sh: 'tri-iso', is: function (P, a, l) { return even(legs(P, apex(P)), l * 1.5); }, fix: function (P) {
      var i = apex(P), A = at(P, i + 1), B = at(P, i + 2), M = mid(A, B), d = unit(sub(B, A));
      return put(P, [[i, foot(P[i], { p: M, d: [-d[1], d[0]] })]]);
    } }
  ];
  function rightest(P) { var a = angles(P).map(function (v) { return Math.abs(v - 90); }); return a.indexOf(Math.min.apply(null, a)); }
  function legs(P, i) { return [dist(P[i], at(P, i + 1)), dist(P[i], at(P, i + 2))]; }
  /** Вершина, з якої виходять найрівніші сторони. */
  function apex(P) {
    var d = [0, 1, 2].map(function (i) { var g = legs(P, i); return Math.abs(g[0] - g[1]) / (g[0] + g[1]); });
    return d.indexOf(Math.min.apply(null, d));
  }
  function put(P, moves) {
    var Q = P.slice();
    moves.forEach(function (m) { Q[m[0] % P.length] = m[1]; });
    return Q;
  }

  /** Правильний многокутник на місці цього: той самий центр, розмір і поворот. */
  function regular(P) {
    var c = centre(P), n = P.length, s = area(P) > 0 ? 1 : -1, r = mean(P.map(function (p) { return dist(p, c); })), x = 0, y = 0;
    P.forEach(function (p, i) { var a = Math.atan2(p[1] - c[1], p[0] - c[0]) - s * i * 2 * Math.PI / n; x += Math.cos(a); y += Math.sin(a); });
    return P.map(function (p, i) { var a = Math.atan2(y, x) + s * i * 2 * Math.PI / n; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
  }
  function area(P) { return P.reduce(function (s, p, i) { return s + cross(p, at(P, i + 1)); }, 0) / 2; }

  function boxed(P, a) { return angles(P).every(function (v) { return Math.abs(v - 90) <= a * 1.7; }); }
  /** Довга рамка навколо відповіді: довгі сторони паралельні, а короткі рукою ніколи не виходять прямовисні. */
  function frame(P) {
    var l = lens(P), i = l[0] + l[2] > l[1] + l[3] ? 0 : 1, long = [l[i], l[i + 2]], short = Math.max(l[1 - i], l[3 - i]);
    return tilt(P, i, i + 2) <= 9 && Math.min.apply(null, long) > Math.max.apply(null, long) * 0.65 && short < Math.max.apply(null, long) * 0.4;
  }
  /** Паралелограм на місці цього: діагоналі діляться навпіл. */
  function parallel(P) {
    var c = centre(P), u = mid(sub(P[0], c), sub(c, P[2])), v = mid(sub(P[1], c), sub(c, P[3]));
    return [along(c, u, 1), along(c, v, 1), along(c, u, -1), along(c, v, -1)];
  }
  function rectangle(P) {
    var Q = parallel(P), c = centre(Q), r = (dist(Q[0], c) + dist(Q[1], c)) / 2;
    return Q.map(function (p) { return along(c, unit(sub(p, c)), r); });
  }
  function rhombus(P) {
    var Q = parallel(P), c = centre(Q), u = sub(Q[0], c), v = sub(Q[1], c), s = cross(u, v) > 0 ? 1 : -1;
    var a = unit(u), b = unit(v), w = unit([a[0] + b[1] * s, a[1] - b[0] * s]), z = [-w[1] * s, w[0] * s], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
    return [along(c, w, lu), along(c, z, lv), along(c, w, -lu), along(c, z, -lv)];
  }
  /** Трапеція: сторона base й протилежна стають паралельні; leg — 'iso' (бічні рівні) чи 'right' (бічна під прямим кутом). */
  function trapezoid(P, base, leg) {
    var A = P[base], B = at(P, base + 1), C = at(P, base + 2), D = at(P, base + 3), d = unit(sub(B, A)), e = unit(sub(C, D));
    var u = unit([d[0] + e[0], d[1] + e[1]]), n = [-u[1], u[0]], M = mid(A, B), W = mid(C, D);
    function x(p) { return dot(sub(p, M), u); }
    var h = dot(sub(W, M), n), xs = [x(A), x(B), x(C), x(D)];
    if (leg === 'iso') { var top = (xs[2] - xs[3]) / 2, low = (xs[1] - xs[0]) / 2, m = (xs[0] + xs[1] + xs[2] + xs[3]) / 4; xs = [m - low, m + low, m + top, m - top]; }
    if (leg === 'right') {
      if (Math.abs(xs[1] - xs[2]) < Math.abs(xs[0] - xs[3])) xs[1] = xs[2] = (xs[1] + xs[2]) / 2; else xs[0] = xs[3] = (xs[0] + xs[3]) / 2;
    }
    function y(k, up) { return along(along(M, u, xs[k]), n, up ? h : 0); }
    return put(P, [[base, y(0)], [base + 1, y(1)], [base + 2, y(2, 1)], [base + 3, y(3, 1)]]);
  }
  /** Яка пара сторін паралельна: 0 (AB і CD) чи 1 (BC і DA). */
  function bases(P) { return tilt(P, 0, 2) <= tilt(P, 1, 3) ? 0 : 1; }
  function legsOf(P) { var b = bases(P), l = lens(P); return [l[(b + 1) % 4], l[(b + 3) % 4]]; }
  function trap(P, a) { return tilt(P, bases(P), bases(P) + 2) <= a; }
  function trapFix(leg) { return function (P) { return trapezoid(P, bases(P), leg); }; }

  var FOUR = [
    { sh: 'square', is: function (P, a, l) { return boxed(P, a) && even(lens(P), l * 2); }, fix: regular },
    { sh: 'rect', is: function (P, a) { return boxed(P, a) || (a > 1 && frame(P)); }, fix: rectangle },
    { sh: 'rhombus', is: function (P, a, l) { return even(lens(P), l * 2) && tilt(P, 0, 2) <= a && tilt(P, 1, 3) <= a; }, fix: rhombus },
    { sh: 'parallel', is: function (P, a) { return tilt(P, 0, 2) <= a && tilt(P, 1, 3) <= a; }, fix: parallel },
    { sh: 'trap-right', is: function (P, a) { return trap(P, a) && Math.abs(angles(P)[rightest(P)] - 90) <= a; }, fix: trapFix('right') },
    { sh: 'trap', is: function (P, a, l) { return trap(P, a) && even(legsOf(P), l); }, fix: trapFix('iso') },
    { sh: 'trap-free', is: trap, fix: trapFix() }
  ];
  var MANY = [{ sh: null, is: function (P, a, l) { return convex(P) && even(lens(P), l * 3) && even(angles(P), a / 60); }, fix: regular }];
  function convex(P) {
    var s = area(P) > 0 ? 1 : -1;
    return P.every(function (p, i) { return cross(sub(at(P, i + 1), p), sub(at(P, i + 2), at(P, i + 1))) * s > 0; });
  }
  var PLAIN = { 3: 'tri-sca', 4: 'quad-free', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct' };

  /** Найрівнішу зі сторін — точно по клітинках: поворот усієї фігури, не більший за deg. */
  function level(P, deg) {
    var l = lens(P), far = Math.max.apply(null, l), best = deg * D2R, by = 0;
    P.forEach(function (p, i) {
      var d = sub(at(P, i + 1), p), a = Math.atan2(d[1], d[0]), off = Math.round(a / (Math.PI / 2)) * Math.PI / 2 - a;
      if (l[i] >= far * 0.35 && Math.abs(off) < best) { best = Math.abs(off); by = off; }
    });
    return by ? turned(P, centre(P), by) : P;
  }

  /** Сторони, що майже йдуть по клітинках, — точно по клітинках; решта лишається (Г-подібна, довільна). */
  function straighten(P, deg) {
    var Q = P.map(function (p) { return p.slice(); });
    [0, 1].forEach(function (axis) {                                   // 1 — горизонтальні: спільне y; 0 — вертикальні: спільне x
      var group = P.map(function (p, i) { return i; });
      P.forEach(function (p, i) {
        var d = sub(at(P, i + 1), p), j = (i + 1) % P.length;
        if (Math.abs(d[axis]) <= Math.abs(d[1 - axis]) * Math.tan(deg * D2R)) { var g = group[j]; group = group.map(function (x) { return x === g ? group[i] : x; }); }
      });
      group.forEach(function (g, i) { Q[i][axis] = mean(P.filter(function (p, k) { return group[k] === g; }).map(function (p) { return p[axis]; })); });
    });
    return Q;
  }

  /**
   * Вершини «від руки» → { sh, pts }: рівносторонній, прямокутний, квадрат, ромб,
   * трапеція… rough — намальовано рукою (допуск великий), ні — вершини вже
   * ставали рівно, лишилось назвати.
   */
  T.square = function (P, rough) {
    var a = rough ? 9 : 0.8, l = rough ? 0.04 : 0.006;
    var K = ({ 3: THREE, 4: FOUR }[P.length] || MANY).filter(function (k) { return k.is(P, a, l); })[0];
    if (K) return { sh: K.sh || PLAIN[P.length], pts: rough ? level(K.fix(P), 9) : K.fix(P) };
    return { sh: PLAIN[P.length] || 'concave', pts: rough ? straighten(level(P, 6), 6) : P };
  };

  /* ============================================================
     Штрих → фігура
     ============================================================ */

  function points(flat) { var P = []; for (var i = 0; i + 1 < flat.length; i += 2) P.push([flat[i], flat[i + 1]]); return P; }
  function pathLen(P) { var s = 0; for (var i = 1; i < P.length; i++) s += dist(P[i], P[i - 1]); return s; }
  /** n точок через однакові відстані вздовж ламаної. */
  function spread(P, n) {
    var step = pathLen(P) / n, out = [P[0]], left = step;
    for (var i = 1; i < P.length; i++) {
      var a = P[i - 1], d = dist(a, P[i]), go = left;
      for (; go <= d && out.length < n; go += step) out.push(along(a, unit(sub(P[i], a)), go));
      left = go - d;
    }
    return out;
  }
  function box(P) {
    var x = P.map(function (p) { return p[0]; }), y = P.map(function (p) { return p[1]; });
    return { x1: Math.min.apply(null, x), y1: Math.min.apply(null, y), x2: Math.max.apply(null, x), y2: Math.max.apply(null, y) };
  }

  /** Замкнутий контур штриха — чи null: кінці не зійшлись. Перейшов за початок — зайвий хвіст відкидаємо; довгий хвіст — це літера. */
  function closed(P, size) {
    var n = P.length, cut = null, best = size * 0.2;
    for (var i = Math.floor(n * 0.85); i < n; i++) for (var j = 0; j < n * 0.12; j++) {
      var d = dist(P[i], P[j]) + (n - 1 - i + j) * size * 0.002;
      if (d < best && n - 1 - i + j < n * 0.13) { best = d; cut = [j, i]; }
    }
    return cut && P.slice(cut[0], cut[1] + 1);
  }

  /** На скільки градусів контур повертає біля точки i. */
  function bend(C, i) { return between(sub(C[i], at(C, i - REACH)), sub(at(C, i + REACH), C[i])); }

  /** Номери точок, де контур різко повертає. */
  function corners(C) {
    var n = C.length, t = C.map(function (p, i) { return bend(C, i); });
    var found = [];
    t.map(function (v, i) { return i; }).filter(function (i) { return t[i] > 26; }).sort(function (a, b) { return t[b] - t[a]; }).forEach(function (i) {
      if (found.every(function (j) { var d = Math.abs(i - j); return Math.min(d, n - d) > REACH * 1.5; })) found.push(i);
    });
    return found.sort(function (a, b) { return a - b; });
  }

  /** Пряма, що найкраще лягає на точки: { p, d, err }. */
  function fitLine(P) {
    var c = centre(P), xx = 0, xy = 0, yy = 0;
    P.forEach(function (p) { var d = sub(p, c); xx += d[0] * d[0]; xy += d[0] * d[1]; yy += d[1] * d[1]; });
    var a = Math.atan2(2 * xy, xx - yy) / 2, l = { p: c, d: [Math.cos(a), Math.sin(a)] };
    l.err = Math.max.apply(null, P.map(function (p) { return dist(p, foot(p, l)); }));
    return l;
  }

  /** Без зайвих кутів: де контур майже не повертає й де два злами — це одна вершина (там, де зійшлись кінці штриха). */
  function real(C, K, size) {
    for (var i = 0; i < K.length && K.length > 3; i++) {
      var a = C[at(K, i - 1)], b = C[K[i]], c = C[at(K, i + 1)];
      if (between(sub(b, a), sub(c, b)) < 22 || dist(b, c) < size * 0.08) { K = K.filter(function (k, j) { return j !== i; }); i = -1; }
    }
    return K;
  }

  /** Многокутник із контуру: на кожній стороні — пряма за її точками, вершини — перетини прямих. null — це не він. */
  function polygon(C, size) {
    var K = real(C, corners(C), size), m = K.length;
    if (m < 3 || m > 6) return null;
    var sides = K.map(function (from, k) {
      var to = K[(k + 1) % m] + (k === m - 1 ? C.length : 0), trim = Math.max(1, Math.round((to - from) * 0.15)), P = [];
      for (var i = from + trim; i <= to - trim; i++) P.push(at(C, i));
      return P.length > 1 ? fitLine(P) : { p: at(C, from), d: unit(sub(at(C, to), at(C, from))), err: 0 };
    });
    var P = K.map(function (i, k) {
      var v = meet(at(sides, k - 1), sides[k]);
      return v && dist(v, C[i]) < size * 0.15 ? v : C[i];
    });
    // пʼять кутів і більше — лише гострі: інакше це коло, а не шестикутник
    if (m > 4 && !K.every(function (i, k) { return bend(C, i) > (180 - angles(P)[k]) * 0.7; })) return null;
    return follows(C, P, size) ? P : null;
  }

  /** Чи справді контур іде вздовж сторін P — і чи це фігура, а не тонка петля. */
  function follows(C, P, size) {
    return Math.abs(area(P)) > size * size * 0.06 && C.every(function (p) {
      return P.some(function (a, i) { return toSide(p, a, at(P, i + 1)) < size * 0.06; });
    });
  }
  function toSide(p, a, b) {
    var d = sub(b, a), k = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
    return dist(p, along(a, d, k));
  }

  /** Коло чи еліпс: наскільки відстань до середини, міряна пів осями, однакова всюди. */
  function round(C) {
    var b = box(C), c = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], rx = (b.x2 - b.x1) / 2, ry = (b.y2 - b.y1) / 2;
    if (Math.min(rx, ry) < Math.max(rx, ry) * 0.2) return null;
    var r = C.map(function (p) { return Math.hypot((p[0] - c[0]) / rx, (p[1] - c[1]) / ry); });
    if (!even(r, 0.16)) return null;
    if (Math.min(rx, ry) / Math.max(rx, ry) > 0.8) rx = ry = (rx + ry) / 2;
    return { sh: rx === ry ? 'circle' : 'ellipse', a: [c[0] - rx, c[1] - ry, c[0] + rx, c[1] + ry] };
  }

  /** Майже пряма риска → { a: [x1, y1, x2, y2] }; майже рівна по клітинках — рівна. */
  function line(P, L) {
    var A = P[0], B = P[P.length - 1], l = { p: A, d: unit(sub(B, A)) }, d = dist(A, B);
    if (d < L * 0.92 || P.some(function (p) { return dist(p, foot(p, l)) > d * 0.06; })) return null;
    var Q = level([A, B], 4);
    return { a: Q[0].concat(Q[1]) };
  }

  /** Штрих [x, y, x, y…] → { a } — відрізок, { sh, a } — коло чи еліпс, { sh, pts } — многокутник; null — просто писали. */
  T.stroke = function (flat, px) {
    var P = points(flat), L = pathLen(P), b = box(P), size = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    if (size < 56 * px) return null;
    var one = line(P, L), C = one ? null : closed(spread(P, N), size);
    if (!C) return one;
    C = spread(C.concat([C[0]]), N);
    var poly = polygon(C, size);
    return poly ? T.square(poly, true) : round(C);
  };

  /* ============================================================
     Риска
     ============================================================

     31.12.26: «часто в мене дуже криві лінії виходять, особливо для дробів». На справжніх дошках 1391 риска дробу:
     половина нахилена до 7°, 95 % — до 18°, кривина — до 7 % довжини. Такий нахил має і звичайний відрізок
     креслення, тож горизонтальною сильно похилу риску робимо, лише коли над нею чи під нею написано. */
  var LEAST = 12, LONG = 56, JOIN = 8;                                   // px: коротше — крапка; довга лінія; дотик до чужого кінця

  /** Чи над рискою M { x1, x2, y, len } або під нею є письмо: дрібніше за неї, поруч, не з самого краю. */
  function written(M, ink) {
    return [-1, 1].some(function (side) {
      var by = ink.filter(function (b) {
        var h = b.y2 - b.y1, cx = (b.x1 + b.x2) / 2, off = ((b.y1 + b.y2) / 2 - M.y) * side;
        return cx > M.x1 && cx < M.x2 && b.x2 - b.x1 < M.len * 1.05 && h < M.len * 1.2 && off > 0 && off - h / 2 < M.len * 0.45;
      });
      return Math.max.apply(null, by.map(function (b) { return b.x2; })) - Math.min.apply(null, by.map(function (b) { return b.x1; })) > M.len * 0.3;
    });
  }

  /** Відрізок як штрих: точки часті, щоб гумка стирала й частину. */
  function dashed(A, B, step) {
    var n = Math.max(1, Math.ceil(dist(A, B) / step)), out = [];
    for (var i = 0; i <= n; i++) out.push(tenth(A[0] + (B[0] - A[0]) * i / n), tenth(A[1] + (B[1] - A[1]) * i / n));
    return out;
  }

  /** Горизонтальна замість A–B, якщо вона майже така або при ній написано; null — лежати їй не треба. */
  function lying(A, B, tilt, bow, px, near) {
    var M = { x1: Math.min(A[0], B[0]), x2: Math.max(A[0], B[0]), y: (A[1] + B[1]) / 2, len: dist(A, B) };
    if (!(tilt <= 8 && bow <= 0.06) && !written(M, near)) return null;
    // риска від чужого кінця (дашок кореня, полиця літери) там і починається
    var joined = near.some(function (b) { return b.ends.some(function (e) { return dist(e, A) < JOIN * px; }); }), y = joined ? A[1] : M.y;
    return [[A[0], y], [B[0], y]];
  }

  /** Штрих-риска → рівний штрих; null — це не риска. ink() — рамки написаного поруч: { x1, y1, x2, y2, ends }. */
  T.even = function (flat, px, ink) {
    var P = points(flat), A = P[0], B = P[P.length - 1], len = dist(A, B), l = { p: A, d: unit(sub(B, A)) };
    if (len < LEAST * px || len < pathLen(P) * 0.88) return null;
    var bow = Math.max.apply(null, P.map(function (p) { return dist(p, foot(p, l)); })) / len, tilt = Math.asin(Math.abs(l.d[1])) / D2R;
    if (bow > 0.1) return null;
    var Q = (tilt <= 20 && lying(A, B, tilt, bow, px, ink())) || (len >= LONG * px && bow <= 0.04 && level([A, B], 4));
    return Q ? dashed(Q[0], Q[1], JOIN * px) : null;
  };

  /* ============================================================
     Наступна вершина
     ============================================================ */

  /** Прямі й кола, на які варто стати: { p, d } і { c, r }. from — вершина, з якої йде підказка. */
  function tracks(P) {
    var out = [], last = P[P.length - 1], first = P[0];
    function ray(p, d) { out.push({ p: p, d: unit(d), from: p }); }
    [last].concat(P.length > 2 ? [first] : []).forEach(function (p) { ray(p, [1, 0]); ray(p, [0, 1]); });
    for (var i = 1; i < P.length; i++) {
      var d = sub(P[i], P[i - 1]);
      ray(last, d); ray(last, [-d[1], d[0]]);                            // паралельно стороні й під прямим кутом до неї
      if (P.length > 2 && i === 1) { ray(first, [-d[1], d[0]]); }
      out.push({ c: last, r: dist(P[i], P[i - 1]) });                    // така сама завдовжки
    }
    if (P.length === 2) { var m = mid(first, last), e = sub(last, first); ray(m, [-e[1], e[0]]); out.push({ c: first, r: dist(first, last) }); }
    if (P.length === 3) out.push({ c: first, r: dist(P[0], P[1]) }, { c: first, r: dist(P[1], P[2]) });
    return out;
  }
  function onto(p, t) { return t.d ? foot(p, t) : along(t.c, unit(sub(p, t.c)), t.r); }
  /** Точка поруч із p, що лежить на обох; null — такої немає чи це одна й та сама лінія. */
  function both(p, a, b) {
    if (a.d && b.d) return meet(a, b);
    if (a.c && b.c && dist(a.c, b.c) < 1) return null;
    for (var i = 0; i < 40; i++) p = onto(onto(p, a), b);
    return dist(p, onto(p, a)) < 0.05 ? p : null;
  }

  /**
   * Де стане вершина, якщо торкнулись p, а вершини P вже є: { p, close, guides }.
   * tol — як далеко тягнемо. close — торкнулись першої: фігуру замкнуто.
   */
  T.next = function (P, p, tol) {
    if (!P.length) return { p: p, guides: [] };
    if (P.length > 2 && dist(p, P[0]) < tol * 1.6) return { p: P[0], close: true, guides: [] };
    var near = tracks(P).filter(function (t) { return dist(p, onto(p, t)) < tol; }).sort(function (a, b) { return dist(p, onto(p, a)) - dist(p, onto(p, b)); });
    var best = null, off = Infinity;
    near.forEach(function (a, i) {
      near.slice(i + 1).forEach(function (b) {
        var q = both(p, a, b);
        if (!q || dist(p, q) >= tol * 1.3 || P.some(function (v) { return dist(v, q) < tol; })) return;
        var far = dist(p, q) + (a.d && b.d ? 0 : tol);                     // дві прямі — точніше: коло може лише дотикатися
        if (far < off - 0.01) { best = q; off = far; }
      });
    });
    best = best || (near.length ? onto(p, near[0]) : p);
    return { p: best, guides: near.filter(function (t) { return t.from && t.from !== P[P.length - 1] && dist(best, onto(best, t)) < 0.1; }).map(function (t) { return [t.from, best]; }) };
  };

  window.Tidy = T;

  /* ============================================================
     На дошці
     ============================================================ */

  var B = window.Board && window.Board.prototype;
  if (!B) return;

  var HOLD = 550, STILL = 4;                                             // притримав: пів секунди, не далі ніж 4 px

  /** Перо рухається (p — де воно на екрані): стало на місці на пів секунди — намальоване рівняємо. */
  B._rest = function (p) {
    var s = this._still, self = this, of = this.draft;
    if (s && s.of === of && Math.hypot(p.x - s.x, p.y - s.y) <= STILL) return;
    clearTimeout(this._stillT);
    this._still = { x: p.x, y: p.y, of: of };
    this._stillT = setTimeout(function () { if (self.draft === of) self._neat(of); }, HOLD);
  };

  /** Рівна фігура замість штриха — поки лише на очах: ляже, коли перо піднімуть. */
  B._neat = function (d) {
    var R = T.stroke(d.d, 1 / this.scale);
    if (!R) return;
    d.as = R.sh ? shape(R, { c: d.c, w: d.w }) : { t: 'l', c: d.c, w: d.w, a: R.a.map(tenth) };
    this.renderInk();
  };

  /** Точки штриха d — рівною рискою, якщо це риска; інакше — null. */
  B._even = function (d) {
    var self = this;
    return T.even(d.d, 1 / this.scale, function () {
      return self.items().map(function (it) {
        var b = window.Board.itemBounds(it), P = it.t === 'p' ? points(it.d) : [];
        return b && { x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2, ends: P.length ? [P[0], P[P.length - 1]] : [] };
      }).filter(Boolean);
    });
  };

  /** Штрих уже на дошці — ставимо на його місце рівну фігуру окремим кроком: крок назад повертає намальоване. */
  B._layNeat = function (stroke, neat) {
    this.snapshot();
    neat.id = window.Board.uid('sh');
    this.slide.items = this.items().map(function (x) { return x === stroke ? neat : x; });
    this.changed();
  };

  /** { sh, pts } чи { sh, a } → обʼєкт дошки; look — колір, товщина, заливка, підписи. */
  function shape(R, look) {
    var b = R.pts ? box(R.pts) : { x1: R.a[0], y1: R.a[1], x2: R.a[2], y2: R.a[3] }, it = { t: 'g', sh: R.sh, a: [b.x1, b.y1, b.x2, b.y2].map(tenth) };
    if (R.pts) it.pts = window.Board.normalizePoints(R.pts).pts;
    return Object.assign(it, look);
  }

  /* ---------- Фігура за точками ---------- */

  B._polyNext = function (w) {
    var tol = (this._coarse ? 20 : 12) / this.scale, P = this._poly || [], R = T.next(P, [w.x, w.y], tol);
    if (R.close) return R;
    var S = window.Points.snap(w.x, w.y, this.items(), tol);
    return S.on ? { p: S.p, guides: [] } : R;
  };

  B._polyTap = function (w) {
    var R = this._polyNext(w), P = this._poly || (this._poly = []), last = P[P.length - 1];
    if (R.close) { this.polyEnd(); return; }
    if (last && dist(last, R.p) * this.scale < 6) { this.polyEnd(); return; }      // двічі в те саме місце — теж «готово»
    P.push(R.p);
    this._polyMoved();
  };

  /** Вершин стало більше чи менше. */
  B._polyMoved = function () {
    this._polyAt = null;
    this.render();
    if (this.opts.onPoly) this.opts.onPoly();
  };

  B._polyHover = function (w) {
    if (!this._poly) return;
    this._polyAt = this._polyNext(w);
    this.render();
  };

  /** Замкнути фігуру. false — ще нема з чого. */
  B.polyEnd = function () {
    var P = this._poly;
    if (!P || P.length < 3) return false;
    this._poly = this._polyAt = null;
    this.snapshot();
    var it = shape(T.square(P), this.shapeLook());
    it.id = window.Board.uid('sh');
    this.slide.items.push(it);
    this.setTool('select');
    this.setSelection([it]);
    this.rememberInitialView();
    this.changed();
    return true;
  };

  /** Зняти останню вершину. false — вершин немає. */
  B.polyBack = function () {
    if (!this._poly) return false;
    this._poly.pop();
    if (!this._poly.length) this._poly = null;
    this._polyMoved();
    return true;
  };

  /** Покинути недомальоване. */
  B.cancelPoly = function () {
    if (!this._poly) return false;
    this._poly = null;
    this._polyMoved();
    return true;
  };

  /** Недомальована фігура: сторони, вершини й пунктир до того, на що рівняється наступна. */
  B._drawPoly = function (ctx) {
    var P = this._poly, N = this._polyAt, k = 1 / this.scale;
    if (!P) return false;
    function path(L) { ctx.beginPath(); L.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); }
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    if (N) {
      ctx.strokeStyle = '#7A5AF8';
      ctx.lineWidth = 1.4 * k;
      ctx.setLineDash([6 * k, 5 * k]);
      N.guides.forEach(path);
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = this.color;
    ctx.lineWidth = Math.max(2, this.width);
    path(N ? P.concat([N.p]) : P);
    corner(ctx, P[P.length - 2], P[P.length - 1], N && !N.close && N.p, 12 * k, k);
    P.forEach(function (p, i) {
      ctx.beginPath();
      ctx.arc(p[0], p[1], (i || !N || !N.close ? 5 : 10) * k, 0, 2 * Math.PI);
      ctx.fillStyle = i ? '#fff' : '#17B26A';                              // перша — зелена: торкніться її, щоб замкнути
      ctx.fill();
      ctx.lineWidth = 2 * k;
      ctx.stroke();
    });
    ctx.restore();
    return true;
  };

  /** Квадратик прямого кута при вершині v. */
  function corner(ctx, a, v, b, r, k) {
    if (!a || !b || Math.abs(between(sub(a, v), sub(b, v)) - 90) > 0.1) return;
    var u = along(v, unit(sub(a, v)), r), w = along(v, unit(sub(b, v)), r);
    ctx.lineWidth = 1.6 * k;
    ctx.beginPath();
    ctx.moveTo(u[0], u[1]); ctx.lineTo(u[0] + w[0] - v[0], u[1] + w[1] - v[1]); ctx.lineTo(w[0], w[1]);
    ctx.stroke();
  }
})();
