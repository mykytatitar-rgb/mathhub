/* Тригонометричне коло разом із графіком — елемент дошки t: 'u'.

   23.12.26: «веду точкою на колі, і вона автоматично поруч малює функцію».

   Головне — один масштаб: 1 радіан на осі графіка дорівнює радіусу кола. Тоді дуга, яку пройшла точка, і відрізок на осі —
   однакової довжини, і видно, що коло «розмотується» на вісь; тому вони й одного кольору.

   { t: 'u', a — рамка, c — колір кута, w — товщина, th — кут у радіанах (розгорнутий: буває і −3π/4, і 13π/6),
     fn: ['sin', 'cos', 'tg', 'ctg', 'sec', 'cosec'], gr — графік поруч, ang: 'rad' | 'deg' | '' — підписи точок кола, val — значення на осях,
     full — уся крива наперед, блідо }

   Функції бувають трьох родів (T.GROUPS): на колі — від кута; обернені й гіперболічні — у trigarc.js. На одному малюнку — один
   рід: у кожного свій аргумент, і лежить він у тому самому полі th — кут, число x чи t гіперболи.

   board.js лише кличе: draw — намалювати, grab — за що взяли, drag — куди повели. Полотном буває й записувач старої копії
   уроку (Board.bakePrimitives): він знає тільки ламані, цілі кола й написи. Тому дуги тут — ламаними, а бліде — змішаним
   кольором, а не прозорістю. */
(function () {
  'use strict';

  var T = {};
  var PI = Math.PI, TURN = 2 * PI, STEP = PI / 12;
  var FAR = 40 * PI;                                           // 20 обертів: зіпсоване число не має завісити дошку
  var INK = '#17163A', PALE = '#B9BBD3', HALO = { halo: 1 };
  var FNS = ['sin', 'cos', 'tg', 'ctg', 'sec', 'cosec'];
  var KIN = Object.create(null);                                // функція → її рід
  T.GROUPS = [];
  T.COLORS = { sin: '#1358F5', cos: '#E5484D', tg: '#17B26A', ctg: '#F79009', sec: '#C026D3', cosec: '#0891B2' };
  T.SIZE = [1000, 380];                                        // нова рамка: вистачає і на sin, і на tg

  /* ---------- Обʼєкт: порожнє чи зіпсоване поле — типове ---------- */

  function number(v, dflt, most) { return typeof v === 'number' && Math.abs(v) <= most ? v : dflt; }

  /** Рід малюнка — за першою відомою функцією. */
  function kin(v) { return KIN[(Array.isArray(v) ? v : []).filter(function (f) { return KIN[f]; })[0] || 'sin']; }

  function fnsOf(v) {
    var known = kin(v).fns.filter(function (f) { return Array.isArray(v) && v.indexOf(f) >= 0; });
    return known.length || (Array.isArray(v) && !v.length) ? known : ['sin'];
  }

  /** Новий рід функцій: { fns, start — початковий аргумент, letter — його літера, go — кнопки табличних значень, clean(th, fn) — у
      межах видимого, arg(th, how) — аргумент словами, value(f, th, how), step(th, dir, fn), layout, grab, drag, draw }. */
  T.group = function (g) { T.GROUPS.push(g); g.fns.forEach(function (f) { KIN[f] = g; }); };
  T.kin = kin;

  T.of = function (it) {
    var g = kin(it.fn), fn = fnsOf(it.fn);
    return {
      c: /^#[0-9a-f]{6}$/i.test(it.c) ? it.c : '#7A5AF8', w: it.w > 0 ? number(it.w, 3, 60) : 3, th: g.clean(number(it.th, g.start, FAR), fn), fn: fn,
      gr: it.gr !== 0, ang: it.ang === 'deg' || it.ang === '' ? it.ang : 'rad', val: it.val !== 0, full: it.full === 1
    };
  };

  function on(p, f) { return p.fn.indexOf(f) >= 0; }

  T.make = function (a) { return { t: 'u', a: a, c: '#7A5AF8', w: 3, th: PI / 6, fn: ['sin'], gr: 1, ang: 'rad', val: 1, full: 0 }; };

  function frameOf(it) {
    var a = Array.isArray(it.a) && it.a.length === 4 && it.a.every(function (v) { return number(v, null, 1e9) !== null; }) ? it.a : [0, 0].concat(T.SIZE);
    return { x1: Math.min(a[0], a[2]), y1: Math.min(a[1], a[3]), x2: Math.max(a[0], a[2]), y2: Math.max(a[1], a[3]) };
  }

  /* ---------- Кут і значення словами ---------- */

  function close(a, b) { return Math.abs(a - b) < 1e-4; }
  /** Чи k·π/12 — один із 16 табличних кутів (кратний π/6 чи π/4). */
  function tabular(k) { return k % 2 === 0 || k % 3 === 0; }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function decimal(v) { return String(Math.round(v * 100) / 100).replace('.', ',').replace('-', '−'); }

  /** Кратний π/12 — точно: 13π/6, −135°; інакше — два знаки: ≈ 0,64. how: 'deg' — у градусах. */
  T.angle = function (th, how) {
    var k = Math.round(th / STEP), g = gcd(Math.abs(k), 12), n = Math.abs(k) / g;
    if (!close(th, k * STEP)) return '≈ ' + (how === 'deg' ? decimal(th * 180 / PI) + '°' : decimal(th));
    if (how === 'deg') return decimal(k * 15) + '°';
    return k ? (k < 0 ? '−' : '') + (n === 1 ? '' : n) + 'π' + (g === 12 ? '' : '/' + 12 / g) : '0';
  };

  /* Розриви: середина гілки й далеко звідти до краю ±top. */
  var BRANCH = {
    tg: { mid: 0, reach: function (top) { return Math.atan(top); } }, ctg: { mid: PI / 2, reach: function (top) { return Math.atan(top); } },
    sec: { mid: 0, reach: function (top) { return Math.acos(1 / top); } }, cosec: { mid: PI / 2, reach: function (top) { return Math.acos(1 / top); } }
  };

  /** Число або null там, де функції немає: tg π/2, ctg 0, sec π/2, cosec 0. */
  function valueAt(f, th) {
    var s = Math.sin(th), c = Math.cos(th);
    if (f === 'sin') return s;
    if (f === 'cos') return c;
    if (close(BRANCH[f].mid ? s : c, 0)) return null;
    return { tg: s / c, ctg: c / s, sec: 1 / c, cosec: 1 / s }[f];
  }

  var KNOWN = [[0, '0'], [1 / 2, '1/2'], [Math.SQRT1_2, '√2/2'], [Math.sqrt(3) / 2, '√3/2'], [1, '1'], [Math.sqrt(3) / 3, '√3/3'], [Math.sqrt(3), '√3'], [2, '2'], [Math.SQRT2, '√2'], [2 / Math.sqrt(3), '2√3/3']];

  /** Табличний кут — точне значення, решта — ≈; синус 30,1° ще не 1/2. */
  function ringValue(f, th) {
    var v = valueAt(f, th), k = Math.round(th / STEP);
    if (v === null) return 'не існує';
    var exact = close(th, k * STEP) && tabular(k) && KNOWN.filter(function (x) { return Math.abs(Math.abs(v) - x[0]) < 1e-3; })[0];
    return exact ? (v < 0 && exact[0] ? '−' : '') + exact[1] : '≈ ' + decimal(v);
  }

  // Що й як — питають малюнок, а відповідає його рід.
  T.value = function (f, th, how) { return KIN[f].value(f, th, how); };
  T.layout = function (it) { return kin(it.fn).layout(T.of(it), frameOf(it)); };
  T.grab = function (it, x, y, reach) { return kin(it.fn).grab(T.of(it), T.layout(it), x, y, reach); };
  T.drag = function (it, how, x, y, o) { return kin(it.fn).drag(T.of(it), T.layout(it), how, x, y, o); };
  T.step = function (th, dir, fn) { return kin(fn).step(th, dir, fn); };

  /* ---------- Розкладка. Усе — у радіусах кола, і лише R переводить у одиниці дошки ---------- */

  var EDGE = 0.06;                                             // крива й стрілки не торкаються самого краю

  /** Від якого кута починається вікно графіка: вийшли за [0; 2π] — воно їде слідом. */
  T.windowOf = function (th) { return Math.min(th, Math.max(0, th - TURN)); };

  function ringLayout(p, f) {
    var half = on(p, 'ctg') || on(p, 'sec') ? 2.4 : 1.5, top = p.fn.some(function (f) { return BRANCH[f]; }) ? 2.4 : 1.35;
    var wide = 2 * half + (p.gr ? 0.3 + TURN + 0.45 : 0), R = Math.min((f.x2 - f.x1) / wide, (f.y2 - f.y1) / (2 * top));
    var cx = (f.x1 + f.x2 - wide * R) / 2 + half * R, cy = (f.y1 + f.y2) / 2, t0 = T.windowOf(p.th);
    return {
      frame: f, R: R, cx: cx, cy: cy, half: half - EDGE, top: top - EDGE, t0: t0,
      sx: function (t) { return cx + (half + 0.3 + t - t0) * R; },
      sy: function (v) { return cy - v * R; },
      at: function (x, y) { return [cx + x * R, cy - y * R]; }          // точка кола
    };
  }

  /** Пропорції рамки (ширина до висоти), за яких довкола немає порожнього місця: з графіком чи лише з колом. */
  T.aspect = function (it) {
    return T.of(it).gr ? T.SIZE[0] / T.SIZE[1] : 1.5 / 1.35;
  };

  /** Значення функцій, які видно на графіку: [{ f, v }]. */
  function seen(p, L) {
    return p.fn.map(function (f) { return { f: f, v: valueAt(f, p.th) }; }).filter(function (x) { return x.v !== null && Math.abs(x.v) <= L.top; });
  }

  /* ---------- Рука ---------- */

  /** За що взяли в (x; y): 'circle' — коло, 'graph' — точка графіка чи вертикаль під нею, '' — весь малюнок. */
  function ringGrab(p, L, x, y, reach) {
    var ys = [L.cy].concat(seen(p, L).map(function (q) { return L.sy(q.v); }));
    if (Math.abs(Math.hypot(x - L.cx, y - L.cy) - L.R) <= reach) return 'circle';
    return p.gr && Math.abs(x - L.sx(p.th)) <= reach && y >= Math.min.apply(null, ys) - reach && y <= Math.max.apply(null, ys) + reach ? 'graph' : '';
  }

  function held(th) { return Math.max(-FAR, Math.min(FAR, th)); }

  /** Кут точки (x; y) від центра — той із можливих, що найближчий до th: через 0 він іде далі, а не стрибає. */
  function around(L, th, x, y) {
    if (x === L.cx && y === L.cy) return th;                   // у самому центрі напряму немає
    var d = Math.atan2(L.cy - y, x - L.cx) - th;
    return th + d - TURN * Math.round(d / TURN);
  }

  /** Новий кут, коли точку ведуть до (x; y). how — за що взяли; o: px — піксель екрана в одиницях дошки, free — без
      прилипання, t0 — вікно графіка на початку руху: воно їде слідом за точкою, а рука має йти рівно; first — щойно торкнулись. */
  function ringDrag(p, L, how, x, y, o) {
    var th = p.th, ring = how === 'circle';
    var to = ring ? around(L, th, x, y) : o.t0 + (x - L.sx(L.t0)) / L.R, k = Math.round(to / STEP) * STEP;
    if (!o.free && Math.abs(to - k) * L.R <= Math.min(6 * o.px, 0.4 * STEP * L.R)) to = k;
    // торкнулись кола далеко від точки — вона стає туди, як там підписано: від 0 до 2π
    if (o.first && ring && Math.abs(to - th) > PI / 4) to -= TURN * Math.floor(to / TURN + 1e-9);
    return held(to);
  }

  /** Сусідній кратний π/12: dir 1 — далі, −1 — назад. */
  function ringStep(th, dir) { return held(dir * (Math.floor(dir * th / STEP + 1e-3) + 1) * STEP); }

  /* ---------- Малюнок ----------
     P — усе, що треба малюванню; P.hard — лінії, яких напис не торкається, P.soft — пунктир і бліде: краще повз, але можна й
     поверх, P.boxes — зайняте кружками й написами. */

  function pale(c) {
    return '#' + [1, 3, 5].map(function (i) { return Math.round(511 - (255 - parseInt(c.substr(i, 2), 16)) * 0.42).toString(16).slice(1); }).join('');
  }

  /** Запамʼятати лінію завширшки w. Шматками: малюнок перемальовується щокадру, і написи звіряються лише з тими, що поруч. */
  function block(list, pts, w) {
    for (var i = 0; i < pts.length - 1; i += 8) {
      var p = pts.slice(i, i + 9), xs = p.map(function (q) { return q[0]; }), ys = p.map(function (q) { return q[1]; });
      list.push({ p: p, x1: Math.min.apply(null, xs) - w / 2, x2: Math.max.apply(null, xs) + w / 2, y1: Math.min.apply(null, ys) - w / 2, y2: Math.max.apply(null, ys) + w / 2, w: w / 2 });
    }
  }

  function stroke(P, pts, c, w, how) {
    var ctx = P.ctx;
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.setLineDash(how === 'dash' ? [P.fs * 0.36, P.fs * 0.32] : []);
    ctx.beginPath();
    pts.forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); });
    ctx.stroke();
    block(how ? P.soft : P.hard, pts, w);
  }

  /** Вістря в точці q, що дивиться вздовж (dx; dy) — координати дошки. */
  function head(P, q, dx, dy, c, w, size) {
    var n = Math.hypot(dx, dy), ux = size * dx / n, uy = size * dy / n;
    stroke(P, [[q[0] - ux - uy * 0.42, q[1] - uy + ux * 0.42], q, [q[0] - ux + uy * 0.42, q[1] - uy - ux * 0.42]], c, w);
  }

  function dot(P, q, r, c, ring) {
    var ctx = P.ctx;
    (ring ? [[r * 1.35, '#ffffff']] : []).concat([[r, c]]).forEach(function (d) {
      ctx.beginPath(); ctx.arc(q[0], q[1], d[0], 0, TURN); ctx.fillStyle = d[1]; ctx.fill();
    });
    P.boxes.push([q[0] - r, q[1] - r, q[0] + r, q[1] + r]);
  }

  /** Ламана за формулою: точка at(t) для t від a до b. */
  function trace(P, a, b, at) {
    var n = Math.ceil(Math.abs(b - a) / (P.ctx.bake ? 0.15 : 0.06)) + 1, out = [];
    for (var i = 0; i <= n; i++) out.push(at(a + (b - a) * i / n));
    return out;
  }

  function polar(P, a, b, r) { return trace(P, a, b, function (t) { return P.L.at(r(t) * Math.cos(t), r(t) * Math.sin(t)); }); }

  /** Проміжки [a; b], на яких крива не виходить за ±top: гілки нарізно, через розрив їх не зʼєднуємо. */
  function spans(f, from, to, top) {
    if (!BRANCH[f]) return [[from, to]];
    var mid = BRANCH[f].mid, reach = BRANCH[f].reach(top), out = [];
    for (var c = mid + PI * Math.ceil((from - mid - reach) / PI); c - reach < to; c += PI) out.push([Math.max(from, c - reach), Math.min(to, c + reach)]);
    return out;
  }

  function curve(P, f, from, to, c, w, how) {
    spans(f, from, to, P.L.top).forEach(function (s) {
      stroke(P, trace(P, s[0], s[1], function (t) { return [P.L.sx(t), P.L.sy(valueAt(f, t))]; }), c, w, how);
    });
  }

  /** Вісь зі стрілкою від q до r. */
  function axis(P, q, r) {
    stroke(P, [q, r], INK, P.line);
    head(P, r, r[0] - q[0], r[1] - q[1], INK, P.line, P.head);
  }

  function multiples(a, b, step) {
    var out = [];
    for (var k = Math.ceil(a / step - 1e-6); k * step <= b + 1e-6; k++) out.push(k);
    return out;
  }

  // Коло (і для обернених функцій): осі, лінії тангенсів і котангенсів, саме коло.
  function drawCircle(P) {
    var L = P.L, ctx = P.ctx;
    axis(P, L.at(-L.half, 0), L.at(L.half, 0));
    axis(P, L.at(0, -L.top), L.at(0, L.top));
    if (on(P.p, 'tg') || on(P.p, 'arctg')) stroke(P, [L.at(1, -L.top), L.at(1, L.top)], pale(T.COLORS.tg), P.line, 'pale');
    if (on(P.p, 'ctg') || on(P.p, 'arcctg')) stroke(P, [L.at(-L.half, 1), L.at(L.half, 1)], pale(T.COLORS.ctg), P.line, 'pale');
    ctx.strokeStyle = INK; ctx.lineWidth = P.line; ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, 0, TURN); ctx.stroke();
    block(P.hard, polar(P, 0, TURN, function () { return 1; }), P.line);
  }

  var LEVEL = { sin: 1, cos: 1, sec: 1, cosec: 1 };            // рівні ±1 — межа значень

  // Сітка графіка: осі, поділки, рівні ±1, асимптоти.
  function drawAxes(P) {
    var L = P.L, a = L.t0, b = a + TURN, left = L.sx(a) - 0.12 * L.R;
    P.p.fn.forEach(function (f) {
      if (LEVEL[f]) [1, -1].forEach(function (v) { stroke(P, [[left, L.sy(v)], [L.sx(b), L.sy(v)]], PALE, P.thin, 'dash'); });
      if (!BRANCH[f]) return;
      var gap = PI / 2 - BRANCH[f].mid;                        // перший розрив
      multiples(a - gap, b - gap, PI).forEach(function (k) {
        var x = L.sx(k * PI + gap);
        stroke(P, [[x, L.sy(-L.top)], [x, L.sy(L.top)]], pale(T.COLORS[f]), P.thin, 'dash');
      });
    });
    axis(P, [left, L.cy], [L.sx(b) + (0.45 - EDGE) * L.R, L.cy]);
    if (a <= 0 && b >= 0) axis(P, [L.sx(0), L.sy(-L.top)], [L.sx(0), L.sy(L.top)]);
    multiples(a, b, PI / 6).forEach(function (k) {
      var x = L.sx(k * PI / 6), h = P.tick * (k % 3 ? 0.55 : 1);
      stroke(P, [[x, L.cy - h], [x, L.cy + h]], INK, P.line);
    });
  }

  // Крива слідом за точкою, розмотаний відрізок на осі й точки графіка.
  function drawTrail(P) {
    var L = P.L, th = P.p.th, from = Math.max(L.t0, Math.min(0, th)), to = Math.min(L.t0 + TURN, Math.max(0, th)), x = L.sx(th), dots = seen(P.p, L);
    var ys = [L.cy].concat(dots.map(function (q) { return L.sy(q.v); }));
    P.p.fn.forEach(function (f) { if (P.p.full) curve(P, f, L.t0, L.t0 + TURN, pale(T.COLORS[f]), P.line, 'pale'); });
    stroke(P, [[x, Math.min.apply(null, ys)], [x, Math.max.apply(null, ys)]], P.p.c, P.thin, 'dash');
    stroke(P, [[L.sx(from), L.cy], [L.sx(to), L.cy]], P.p.c, P.bold);
    P.p.fn.forEach(function (f) { curve(P, f, from, to, T.COLORS[f], P.bold); });
    dot(P, [x, L.cy], P.dot * 0.7, P.p.c);
    dots.forEach(function (q) { dot(P, [x, L.sy(q.v)], P.dot * 0.85, T.COLORS[q.f], true); });
  }

  /* Значення в колі: seg — жирний відрізок; way — пунктир до осі y кола, звідки горизонтально — до графіка. cos лежить на осі
     x, а ctg — на лінії y = 1, тож їх спершу повертає на вісь y чверть дуги. */
  var PLACE = {
    sin: function (c, s) { return { seg: [[c, 0], [c, s]], from: [c, s] }; },
    cos: function (c) { return { seg: [[0, 0], [c, 0]], turn: true }; },
    tg: function (c, s, v) { return { seg: [[1, 0], [1, v]], from: [1, v] }; },
    ctg: function (c, s, v) { return { seg: [[0, 1], [v, 1]], drop: true, turn: true }; },
    sec: function (c, s, v) { return { seg: [[0, 0], [v, 0]], turn: true }; },
    cosec: function (c, s, v) { return { seg: [[0, 0], [0, v]], from: [0, v] }; }
  };

  function drawLink(P, f, v, way) {
    var L = P.L, c = T.COLORS[f], q = way.from || [0, v];
    if (way.drop) stroke(P, [L.at(v, 1), L.at(v, 0)], c, P.thin, 'dash');
    if (way.turn && v) stroke(P, trace(P, 0, PI / 2, function (t) { return L.at(v * Math.cos(t), v * Math.sin(t)); }), c, P.thin, 'dash');
    stroke(P, [L.at(q[0], q[1]), [L.sx(P.p.th), L.sy(v)]], c, P.thin, 'dash');
  }

  /** Значення, обрізане краєм малюнка: tg 80° = 5,67 на лінію не влазить. */
  function cutAt(P, f, v) { var most = f === 'ctg' || f === 'sec' ? P.L.half : P.L.top; return Math.max(-most, Math.min(most, v)); }

  function drawValue(P, f) {
    var th = P.p.th, v = valueAt(f, th);
    if (v === null) return;
    var cut = cutAt(P, f, v);
    drawSegment(P, f, v, cut, PLACE[f](Math.cos(th), Math.sin(th), cut));
  }

  /** Відрізок значення v (cut — скільки з нього влазить) і пунктир від нього до графіка. */
  function drawSegment(P, f, v, cut, way) {
    var L = P.L, c = T.COLORS[f];
    var a = L.at(way.seg[0][0], way.seg[0][1]), b = L.at(way.seg[1][0], way.seg[1][1]);
    if (P.p.gr && cut === v) drawLink(P, f, v, way);
    if (Math.abs(v) > 1e-9) stroke(P, [a, b], c, P.bold);
    if (cut !== v) head(P, b, b[0] - a[0], b[1] - a[1], c, P.bold, P.head);          // далі за край
  }

  /* Промінь до точки, а з тангенсом чи котангенсом — пунктиром до їхніх ліній (для cos t < 0 — у другий бік). Немає
     значення — пунктир на всю висоту: видно, що він паралельний лінії. */
  function drawRay(P) {
    var L = P.L, c = Math.cos(P.p.th), s = Math.sin(P.p.th), far = Math.min(L.half / Math.abs(c), L.top / Math.abs(s)), ends = [0, 1];
    P.p.fn.forEach(function (f) {
      var part = { tg: c, ctg: s }[f];
      if (part === undefined) return;
      ends = ends.concat(close(part, 0) ? [-far, far] : Math.max(-far, Math.min(far, 1 / part)));
    });
    function piece(a, b) { if (b - a > 1e-6) stroke(P, [L.at(a * c, a * s), L.at(b * c, b * s)], P.p.c, P.thin, 'dash'); }
    piece(Math.min.apply(null, ends), 0);
    piece(1, Math.max.apply(null, ends));
    stroke(P, [L.at(0, 0), L.at(c, s)], P.p.c, P.line);
  }

  /* Дотична до кола в точці: вісь x вона перетинає в (sec t; 0), вісь y — у (0; cosec t). Немає значення — на всю рамку:
     видно, що вона паралельна осі. */
  function drawTangent(P) {
    var L = P.L, c = Math.cos(P.p.th), s = Math.sin(P.p.th), ks = [0];
    function edge(from, along, most) { return Math.abs(along) < 1e-9 ? Infinity : ((along < 0 ? -most : most) - from) / along; }
    var fore = Math.min(edge(c, -s, L.half), edge(s, c, L.top)), back = -Math.min(edge(c, s, L.half), edge(s, -c, L.top));
    [['sec', c, -s], ['cosec', s, c]].forEach(function (q) {
      if (on(P.p, q[0])) ks = ks.concat(close(q[1], 0) ? [back, fore] : Math.max(back, Math.min(fore, q[2] / q[1])));
    });
    var a = Math.min.apply(null, ks), b = Math.max.apply(null, ks);
    if (b - a > 1e-6) stroke(P, [L.at(c - a * s, s + a * c), L.at(c - b * s, s + b * c)], P.p.c, P.thin, 'dash');
  }

  // Пройдена дуга на самому колі й кут біля центра — спіраллю зі стрілкою: де другий оберт, там він і зовні.
  function drawAngle(P) {
    var L = P.L, p = P.p, th = p.th, turns = Math.abs(th) / TURN, dir = th < 0 ? -1 : 1, grow = Math.min(0.07, 0.5 / (turns || 1));
    function r(t) { return 0.22 + grow * Math.abs(t) / TURN; }
    P.angle = r(th);
    if (!th) return;
    stroke(P, polar(P, 0, turns > 1 ? TURN : th, function () { return 1; }), p.c, P.bold);
    var arc = polar(P, 0, th, r);
    stroke(P, arc, p.c, P.line);
    head(P, arc[arc.length - 1], -dir * Math.sin(th), -dir * Math.cos(th), p.c, P.line, Math.min(P.head, 0.6 * r(th) * Math.abs(th) * L.R));
  }

  /* ---------- Написи ---------- */

  /** Чи заходить відрізок pq у прямокутник b. */
  function meets(b, p, q) {
    if (Math.max(p[0], q[0]) <= b[0] || Math.min(p[0], q[0]) >= b[2] || Math.max(p[1], q[1]) <= b[1] || Math.min(p[1], q[1]) >= b[3]) return false;
    var side = [[0, 1], [2, 1], [0, 3], [2, 3]].map(function (k) { return (q[0] - p[0]) * (b[k[1]] - p[1]) - (q[1] - p[1]) * (b[k[0]] - p[0]); });
    return Math.min.apply(null, side) < 0 && Math.max.apply(null, side) > 0;                // кути — по різні боки прямої
  }

  function crossed(b) {
    return function (l) {
      if (l.x1 >= b[2] || l.x2 <= b[0] || l.y1 >= b[3] || l.y2 <= b[1]) return false;
      var g = [b[0] - l.w, b[1] - l.w, b[2] + l.w, b[3] + l.w];
      return l.p.some(function (q, i) { return i && meets(g, l.p[i - 1], q); });
    };
  }

  /** Скільки коштує місце b: Infinity — за рамкою, на іншому написі чи на лінії; пунктир — небажано, але краще, ніж далеко. */
  function cost(P, b) {
    var f = P.L.frame;
    if (b[0] < f.x1 || b[1] < f.y1 || b[2] > f.x2 || b[3] > f.y2) return Infinity;
    if (P.boxes.some(function (q) { return b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]; }) || P.hard.some(crossed(b))) return Infinity;
    return P.soft.filter(crossed(b)).length * 0.5;
  }

  var NUMBERS = '650 $ Manrope, "Segoe UI", system-ui, sans-serif', FORMULA = '600 $ "Source Serif 4", Georgia, serif', LETTER = 'italic ' + FORMULA;

  /** Напис s на першому зручному з місць spots: [x, y, dx, dy] — точка в радіусах від центра кола й куди від неї (вгору —
      додатне), a [[x, y], dx, dy] — те саме від точки дошки. Не влазить ніде — пропускаємо: краще без нього, ніж купою. */
  function write(P, s, spots, o) {
    var ctx = P.ctx, px = P.fs * (o.k || 1), gap = P.fs * 0.32, best = null;
    ctx.font = (o.font || NUMBERS).replace('$', px + 'px');
    var size = Frac.size(ctx, s), w = size.w / 2, h = (size.up + size.down) / 2;
    spots.forEach(function (q, i) {
      if (best && best.c <= i * 0.12) return;                  // далі — лише дорожче
      var at = q.length === 3 ? q : [P.L.at(q[0], q[1]), q[2], q[3]];
      var x = at[0][0] + at[1] * (w + gap), y = at[0][1] - at[2] * (h + gap), b = [x - w, y - h, x + w, y + h], c = cost(P, b) + i * 0.12;
      if (c < (best ? best.c : Infinity)) best = { c: c, x: x, y: y, b: b };
    });
    if (!best) return;
    var air = o.air ? P.fs * o.air : gap * 0.5;
    P.boxes.push([best.b[0] - air, best.b[1] - gap * 0.3, best.b[2] + air, best.b[3] + gap * 0.3]);
    ctx.fillStyle = o.c || INK; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = px * 0.28; ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    Frac.put(ctx, s, best.x, best.y + (size.up - size.down) / 2, HALO);
  }

  /** Кут th — біля його дуги радіуса r0: посередині між сторонами, а як тісно — трохи далі чи вбік. */
  function sayAngle(P, th, r0, c) {
    var mid = Math.abs(th) > TURN ? th - (th < 0 ? -0.6 : 0.6) : th / 2, spots = [];
    [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3].forEach(function (turn) {
      [1.2, 1.7, 2.3, 3].forEach(function (d) { var r = r0 + d * P.fs / P.L.R, a = mid + turn; spots.push([r * Math.cos(a), r * Math.sin(a), 0, 0]); });
    });
    write(P, T.angle(th, P.p.ang), spots, { c: c });
  }

  /** Місця для напису біля відрізка seg (прямовисного чи горизонтального): посередині з боку side, далі — навпроти, ближче до
      кінців, за ними й нарешті трохи осторонь. */
  function beside(seg, side) {
    var up = seg[0][0] === seg[1][0], a = seg[0][up ? 1 : 0], b = seg[1][up ? 1 : 0], at = seg[0][up ? 0 : 1], dir = b < a ? -1 : 1, out = [];
    [1, 1.7].forEach(function (far) {
      [[0.5, 0], [0.3, 0], [0.7, 0], [0, dir], [1, dir], [1, -dir], [0, -dir]].forEach(function (k) {
        [side, -side].forEach(function (o) { var v = a + (b - a) * k[0]; out.push(up ? [at, v, o * far, k[1] * far] : [v, at, k[1] * far, o * far]); });
      });
    });
    return out;
  }

  // Значення — біля свого відрізка: sin із зовнішнього боку, cos — навпроти sin.
  function sayValue(P, f) {
    var th = P.p.th, c = Math.cos(th), s = Math.sin(th), v = valueAt(f, th), side = { sin: c < 0 ? -1 : 1, cos: s < 0 ? 1 : -1 }[f] || 1;
    if (v !== null && Math.abs(v) < 1e-9) return;              // нуль видно й так
    var spots = beside(PLACE[f](c, s, v === null ? P.L.top : cutAt(P, f, v)).seg, side);
    if (f === 'sin') spots.splice(6, 0, [side, s / 2, side, 0]);                                       // за колом
    write(P, T.value(f, th), spots, { c: T.COLORS[f] });
  }

  /** Місця для підпису кута t на осі графіка: під рисочкою, поруч, над нею. */
  function atTick(P, t) {
    return [[0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]].map(function (d) { return [[P.L.sx(t), P.L.cy - d[1] * P.tick], d[0], d[1]]; });
  }

  /** Назви кривих — рядком від right ліворуч: угорі (y1), а як тісно — унизу (y2). */
  function sayNames(P, letter, right, y1, y2) {
    P.p.fn.slice().reverse().forEach(function (f) {
      var rows = [];
      [[y1, -1], [y2, 1]].forEach(function (e) { for (var i = 0; i < 40; i++) rows.push([[right - i * 0.7 * P.fs, e[0]], -1, e[1]]); });
      write(P, 'y = ' + f + ' ' + letter, rows, { c: T.COLORS[f], font: FORMULA, air: 1 });
    });
  }

  // Графік: сам кут на осі, поділки через π/2, назви кривих (справа вгорі в тому ж порядку, що й кнопки), ±1.
  function sayGraph(P) {
    var L = P.L, p = P.p, how = p.ang || 'rad', name = T.angle(p.th, how), right = L.sx(L.t0 + TURN) + 0.4 * L.R;
    write(P, name, atTick(P, p.th), { c: p.c });
    multiples(L.t0, L.t0 + TURN, PI / 2).forEach(function (k) {
      var s = T.angle(k * PI / 2, how);
      if (s !== name) write(P, s, atTick(P, k * PI / 2), {});
    });
    sayNames(P, 't', right, L.sy(L.top), L.sy(-L.top));
    write(P, 't', [[[right, L.cy], -1, -1.4], [[right, L.cy], -1, 1.4]], { font: LETTER });
    var zero = L.t0 <= 0 && L.t0 + TURN >= 0, left = zero ? L.sx(0) : L.sx(L.t0) - 0.12 * L.R;       // нуля у вікні немає — немає й осі y
    if (zero) write(P, 'y', [[[left, L.sy(L.top)], -1.4, -1], [[left, L.sy(L.top)], 1.4, -1]], { font: LETTER });
    if (zero || p.fn.some(function (f) { return LEVEL[f]; })) ['1', '−1'].forEach(function (s, i) { write(P, s, [[[left, L.sy(i ? -1 : 1)], -1, 0]], { k: 0.88 }); });
  }

  /* Підписи 16 точок: спершу кінці осей, далі кратні π/6, потім π/4 — ті стоять по діагоналі, де місця більше, тож за потреби
     відходять далі. Точка (1; 0) — це і 0, і 2π. */
  function sayRing(P) {
    var how = P.p.ang, o = { k: 0.88 };
    if (!how) return;
    [[0, 1, 1], [6, 1, 1], [12, -1, 1], [18, 1, -1], [24, 1, -1]].forEach(function (q) {
      var c = Math.round(Math.cos(q[0] * STEP)), s = Math.round(Math.sin(q[0] * STEP));
      write(P, T.angle(q[0] * STEP, how), [[c, s, q[1], q[2]], c ? [c, s, q[1], -q[2]] : [c, s, -q[1], q[2]]], o);
    });
    [2, 4, 8, 10, 14, 16, 20, 22, 3, 9, 15, 21].forEach(function (k) {
      var c = Math.cos(k * STEP), s = Math.sin(k * STEP), spots = [];
      [1, 1.04, 1.09, 1.15, 1.22, 1.3, 1.38].forEach(function (r) { spots.push([r * c, r * s, c, s], [r * c, r * s, c * 0.5, s * 1.3]); });
      write(P, T.angle(k * STEP, how), spots, o);
    });
  }

  // Осі кола: значення ±1/2, ±√2/2, ±√3/2, ±1 — по черзі з різних боків осі, інакше їм тісно.
  function sayValues(P) {
    KNOWN.slice(1, 5).forEach(function (x, i) {
      var side = i % 2 ? 1 : -1, shifts = i < 3 ? [0, 0.2, 0.4, 0.7] : [1];
      [1, -1].forEach(function (sign) {
        var v = sign * x[0], s = (sign < 0 ? '−' : '') + x[1], o = { k: 0.8 }, along = [], up = [];
        [side, -side].forEach(function (to) {
          shifts.forEach(function (d) { along.push([v, 0, -sign * d, to]); up.push([0, v, to, -sign * d]); });
        });
        write(P, s, along, o);
        write(P, s, up, o);
      });
    });
  }

  // Крапки: 16 точок кола й значення на осях.
  function drawDots(P) {
    var L = P.L, r = P.dot * 0.45;
    multiples(0, TURN - STEP, STEP).forEach(function (k) { if (tabular(k)) dot(P, L.at(Math.cos(k * STEP), Math.sin(k * STEP)), r, INK); });
    if (P.p.val) KNOWN.slice(1, 4).forEach(function (x) {
      [[x[0], 0], [-x[0], 0], [0, x[0]], [0, -x[0]]].forEach(function (q) { dot(P, L.at(q[0], q[1]), r * 0.85, INK); });
    });
  }

  function sayAll(P) {
    sayAngle(P, P.p.th, P.angle, P.p.c);
    P.p.fn.forEach(function (f) { sayValue(P, f); });
    if (P.p.gr) sayGraph(P);
    sayPlane(P);
  }

  // Літери осей, точки кола й значення на осях.
  function sayPlane(P) {
    sayLetters(P);
    sayRing(P);
    if (P.p.val) sayValues(P);
  }

  function sayLetters(P) {
    var L = P.L;
    write(P, 'O', [[0, 0, -1, -1], [0, 0, 1, -1], [0, 0, -1, 1], [0, 0, 1, 1]], { font: LETTER, k: 0.95 });
    write(P, 'x', [[L.half, 0, -0.3, -1.4], [L.half, 0, -0.3, 1.4]], { font: LETTER });
    write(P, 'y', [[0, L.top, -1.4, -1], [0, L.top, 1.4, -1]], { font: LETTER });
  }

  /* Товщини: на екрані не тонші за волосок, хоч як віддалили дошку, а на крихітній рамці й мініатюрі слайда — у міру кола. */
  function pen(P, scale) {
    var R = P.L.R, w = P.p.w, px = Math.min(1 / scale, R / 40);
    function thick(k, least, most) { return Math.min(Math.max(w * k, least * px), most * R); }
    P.thin = thick(0.4, 0.9, 0.025); P.line = thick(0.6, 1.5, 0.035); P.bold = thick(1.3, 2.8, 0.07);
    P.head = Math.min(Math.max(7, w * 3), R * 0.13); P.dot = Math.min(Math.max(w * 2, 6 * px), R * 0.09); P.tick = R * 0.06;
    P.fs = Math.max(10, R * 0.15, Math.min(15 / scale, R * 0.2));
    return P;
  }

  T.draw = function (ctx, it, scale) {
    var L = T.layout(it), p = T.of(it), P;
    if (L.R < 1) return;                                       // рамку стиснули в риску — малювати нічого
    ctx.lineCap = ctx.lineJoin = 'round';
    P = pen({ ctx: ctx, L: L, p: p, hard: [], soft: [], boxes: [] }, scale || 1);
    kin(it.fn).draw(P);
  };

  function ringDraw(P) {
    var L = P.L, p = P.p;
    drawCircle(P);
    if (p.gr) drawAxes(P);
    drawRay(P);
    drawTangent(P);
    if (p.gr) drawTrail(P);
    drawAngle(P);
    drawDots(P);
    p.fn.slice().reverse().forEach(function (f) { drawValue(P, f); });     // cos — поверх sec, що лежить на тій самій осі
    dot(P, L.at(Math.cos(p.th), Math.sin(p.th)), P.dot, p.c, true);
    sayAll(P);
  }

  T.group({
    fns: FNS, start: PI / 6, letter: 't', go: [0, 2, 3, 4, 6, 12, 18, 24].map(function (k) { return k * STEP; }),
    clean: function (th) { return th; }, arg: T.angle, value: ringValue, step: ringStep, layout: ringLayout, grab: ringGrab, drag: ringDrag, draw: ringDraw
  });

  // чим малює trigarc.js
  T.kit = {
    EDGE: EDGE, INK: INK, PALE: PALE, LETTER: LETTER, KNOWN: KNOWN, close: close, decimal: decimal, pale: pale, stroke: stroke, head: head, dot: dot, trace: trace, polar: polar, axis: axis,
    drawCircle: drawCircle, drawDots: drawDots, drawSegment: drawSegment, write: write, beside: beside, sayAngle: sayAngle, sayNames: sayNames, sayPlane: sayPlane, sayLetters: sayLetters
  };

  window.Trig = T;
})();
