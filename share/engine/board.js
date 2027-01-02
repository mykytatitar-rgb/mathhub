/* Полотно дошки: нескінченна площина з масштабуванням, інструментами та історією.
   Координати об'єктів зберігаються у «світових» одиницях і не залежать від масштабу. */
(function () {
  'use strict';

  /* ============================================================
     Формат об'єктів (компактний, щоб не роздувати сховище)
     ------------------------------------------------------------
     {t:'p', c, w, d:[x,y,x,y,…]}                — крива від руки
     {t:'l'|'a', c, w, a:[x1,y1,x2,y2]}          — лінія / стрілка
     {t:'r'|'e', c, w, a:[…]}                    — старі прямокутник / еліпс
     {t:'g', c, w, sh:'hex', f:fill, a:[…]}      — геометрична фігура
     {t:'x', c, s, p:[x,y], v:'текст'}           — напис
     {t:'i', k:'img_…', r:aspect, a:[…]}         — картинка
     {t:'u', th, fn:['sin'], gr, ang, val, full, a:[…]} — тригонометричне коло з графіком (trig.js; обернені й гіперболічні — trigarc.js)
     {t:'v', ex:'(x-1)(x+2) > 0', st, tb, pr, a:[…]} — метод інтервалів (intervals.js)
     ============================================================ */

  var MIN_SCALE = 0.02, MAX_SCALE = 32;   // від 2% до 3200%
  var HANDLE_PX = 10;
  /* Кути рамки фігури — на стільки px назовні: інакше вершина прямокутника
     стоїть точно в куті, і замість неї тягнулась уся фігура. Літери вершин —
     усередині рамки, між вершиною й маркером. */
  var CORNER_GAP = 22;
  /* Скільки пікселів палець може «проїхати», лишаючись дотиком, а не рухом.
     Так рахують і самі телефони: менше — і тремтіння руки зривало б дотик. */
  var TAP_SLOP = 8;

  function round(n) { return Math.round(n * 10) / 10; }

  /* Написи, у яких може бути дріб, пише frac.js: риска — горизонтальна. Сторінка учня, яку браузер ще тримає
     старою, того файлу не вантажить — там напис іде рядком, а дошка працює, як працювала. */
  var Text = window.Frac || {
    put: function (ctx, s, x, y, o) { if (o && o.halo) ctx.strokeText(s, x, y); ctx.fillText(s, x, y); },
    size: function (ctx, s) { var px = parseFloat(/([\d.]+)px/.exec(ctx.font)[1]); return { w: ctx.measureText(s).width, up: px * 0.76, down: px * 0.22 }; },
    tall: function () { return false; }
  };
  var HALO = { halo: 1 }, LIKE_PLOT = { strict: 1 };          // з обводкою; формулу графіка читати так, як її рахує Plot
  // «полотно», де літера — 0,55 висоти шрифту: розмір напису в частках кегля, однаковий на кожному пристрої
  var EM = { font: '1px', measureText: function (s) { return { width: s.length * 0.55 * parseFloat(this.font) }; } };

  /* Головний вказівник — палець (телефон, планшет), а не миша. Від цього
     залежать роздільність полотна й те, як воно поводиться, коли екран
     повернули. Питаємо щоразу: розмір вікна й пристрій можуть змінитися. */
  function coarse() {
    try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
    catch (e) { return false; }
  }

  /* Поле тексту зʼявляється, коли палець підняли (див. _tapWait): лише тоді
     iPhone відкриває клавіатуру. Стилус — так само, але тільки на телефоні
     чи планшеті. Перо графічного планшета на компʼютері — як миша, одразу
     на натисканні: там клавіатура справжня, і поле поводиться як завжди. */
  function textOnLift(kind) {
    return kind === 'touch' || (kind === 'pen' && coarse());
  }

  function uid(p) { return p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* Стійкий номер у кожного об'єкта на дошці.

     Досі номер був лише у фігур. Поки дошка зберігалася цілком, цього
     вистачало: запис казав «ось усе, що тепер на слайді». Але такий запис
     завжди вміє стирати, і двоє одночасно малювати не можуть — другий
     затирає першого.

     З номером можна сказати «пересунули оцей об'єкт», не згадуючи решти.
     Тоді дії двох людей просто лягають поруч.

     Копія при вставці дістає новий номер: інакше вона була б тим самим
     об'єктом, і рухати їх довелося б разом. */
  function ided(it) { if (it && !it.id) it.id = uid('it'); return it; }
  function reided(it) { if (it) it.id = uid('it'); return it; }

  /* Геометрія побудов (висота, медіана…) не зберігається у файлі, а
     перераховується з батьківської фігури. Тримаємо її поза об'єктом,
     щоб вона не потрапляла ні в localStorage, ні в знімки історії. */
  var prims = new WeakMap();

  /* ============================================================
     Геометричні фігури: нормалізовані вершини у квадраті 0..1
     ============================================================ */

  function regular(n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + i * 2 * Math.PI / n;
      pts.push([0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]);
    }
    return pts;
  }

  function star(n, inner) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var r = (i % 2) ? inner : 0.5;
      var a = -Math.PI / 2 + i * Math.PI / n;
      pts.push([0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)]);
    }
    return pts;
  }

  /**
   * Розтягнути точки на весь квадрат 0..1 і повернути природне відношення
   * сторін рамки. Для правильних фігур це відношення треба тримати, інакше
   * «правильний шестикутник» вийде зі сторонами різної довжини.
   */
  function fitPts(pts) {
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    var x1 = Math.min.apply(null, xs), x2 = Math.max.apply(null, xs);
    var y1 = Math.min.apply(null, ys), y2 = Math.max.apply(null, ys);
    var w = Math.max(1e-9, x2 - x1), h = Math.max(1e-9, y2 - y1);
    return {
      pts: pts.map(function (p) {
        return [Math.round((p[0] - x1) / w * 1e4) / 1e4, Math.round((p[1] - y1) / h * 1e4) / 1e4];
      }),
      ar: w / h
    };
  }

  /** Правильний n-кутник із зафіксованим відношенням сторін рамки. */
  function regularShape(label, n) {
    var f = fitPts(regular(n));
    return { label: label, pts: f.pts, lock: true, ar: f.ar };
  }

  function starShape(label, n, inner) {
    var f = fitPts(star(n, inner));
    return { label: label, pts: f.pts, lock: true, ar: f.ar };
  }

  var SHAPES = {
    /* --- трикутники --- */
    // рівносторонній: висота = a·√3/2, тому рамка мусить бути ширшою за висоту
    'tri-eq':    { label: 'Рівносторонній трикутник', pts: [[.5, 0], [1, 1], [0, 1]],
                   lock: true, ar: 2 / Math.sqrt(3) },
    'tri-iso':   { label: 'Рівнобедрений трикутник',  pts: [[.5, 0], [.88, 1], [.12, 1]] },
    'tri-right': { label: 'Прямокутний трикутник',    pts: [[0, 0], [0, 1], [1, 1]] },
    'tri-obt':   { label: 'Тупокутний трикутник',     pts: [[0, 0], [1, 1], [.35, 1]] },
    'tri-sca':   { label: 'Довільний (різнобічний) трикутник', pts: [[.32, 0], [1, .78], [0, 1]] },

    /* --- чотирикутники --- */
    'square':    { label: 'Квадрат',               pts: [[0, 0], [1, 0], [1, 1], [0, 1]],
                   lock: true, ar: 1 },
    'rect':      { label: 'Прямокутник',           pts: [[0, 0], [1, 0], [1, 1], [0, 1]] },
    'parallel':  { label: 'Паралелограм',          pts: [[.28, 0], [1, 0], [.72, 1], [0, 1]] },
    'rhombus':   { label: 'Ромб',                  pts: [[.5, 0], [1, .5], [.5, 1], [0, .5]] },
    'trap':      { label: 'Рівнобічна трапеція',   pts: [[.25, 0], [.75, 0], [1, 1], [0, 1]] },
    'trap-right':{ label: 'Прямокутна трапеція',   pts: [[0, 0], [.68, 0], [1, 1], [0, 1]] },
    'kite':      { label: 'Дельтоїд',              pts: [[.5, 0], [1, .38], [.5, 1], [0, .38]] },
    'quad-concave': { label: 'Неопуклий чотирикутник',
                      pts: [[0, 0], [.5, .42], [1, 0], [.5, 1]] },
    'quad-free': { label: 'Довільний чотирикутник',
                   pts: [[.12, .14], [.9, 0], [1, .8], [0, 1]] },
    'trap-free': { label: 'Довільна трапеція',
                   pts: [[.18, 0], [.62, 0], [1, 1], [0, 1]] },

    /* --- правильні багатокутники --- */
    'pent': regularShape("Правильний п'ятикутник", 5),
    'hex':  regularShape('Правильний шестикутник', 6),
    'hept': regularShape('Правильний семикутник', 7),
    'oct':  regularShape('Правильний восьмикутник', 8),

    /* --- неопуклі --- */
    // внутрішній радіус за канонічними пропорціями: пентаграма — 1/φ², зірка
    // Давида — 1/√3. З довільними числами вийшла б не зірка, а розетка.
    'star5':   starShape('Неопуклий: зірка п’ятикутна', 5, 0.5 / (1.6180339887 * 1.6180339887)),
    'star6':   starShape('Неопуклий: зірка шестикутна', 6, 0.5 / Math.sqrt(3)),
    'concave': { label: 'Неопуклий: Г-подібний',
                 pts: [[0, 0], [.42, 0], [.42, .58], [1, .58], [1, 1], [0, 1]] },
    // рівні третини — щоб усі дванадцять сторін були однакові (п'ять рівних квадратів)
    'cross':   { label: 'Неопуклий: хрест',
                 pts: [[1 / 3, 0], [2 / 3, 0], [2 / 3, 1 / 3], [1, 1 / 3], [1, 2 / 3], [2 / 3, 2 / 3],
                       [2 / 3, 1], [1 / 3, 1], [1 / 3, 2 / 3], [0, 2 / 3], [0, 1 / 3], [1 / 3, 1 / 3]],
                 lock: true, ar: 1 },
    'chevron': { label: 'Неопуклий: шеврон',
                 pts: [[0, 0], [.55, 0], [1, .5], [.55, 1], [0, 1], [.45, .5]] },

    /* --- круглі --- */
    'circle':  { label: 'Коло',   round: true, lock: true, ar: 1 },
    'ellipse': { label: 'Еліпс',  round: true }
  };

  var SHAPE_GROUPS = [
    { label: 'Трикутники',   ids: ['tri-eq', 'tri-iso', 'tri-right', 'tri-obt', 'tri-sca'] },
    { label: 'Чотирикутники', ids: ['square', 'rect', 'parallel', 'rhombus', 'trap', 'trap-right',
                                    'trap-free', 'kite', 'quad-concave', 'quad-free'] },
    { label: 'Багатокутники', ids: ['pent', 'hex', 'hept', 'oct'] },
    { label: 'Неопуклі',     ids: ['star5', 'star6', 'concave', 'cross', 'chevron'] },
    { label: 'Круглі',       ids: ['circle', 'ellipse'] }
  ];

  /**
   * Абсолютні вершини фігури за її рамкою.
   * `it.pts` (нормалізовані 0..1) перекриває типову форму — так зберігаються
   * фігури, побудовані за заданими сторонами.
   */
  function shapePoints(it) {
    var base = it.pts || (SHAPES[it.sh] && SHAPES[it.sh].pts);
    if (!base) return null;
    var x1 = Math.min(it.a[0], it.a[2]), y1 = Math.min(it.a[1], it.a[3]);
    var w = Math.abs(it.a[2] - it.a[0]), h = Math.abs(it.a[3] - it.a[1]);

    /* fx — дзеркало по горизонталі, fy — по вертикалі. Потрібне передусім
       прямокутному трикутнику: у задачах прямий кут буває і зліва, і справа.
       Робимо це для всіх фігур, бо коштує рівно нічого. */
    var out = base.map(function (p) {
      var px = it.fx ? (1 - p[0]) : p[0];
      var py = it.fy ? (1 - p[1]) : p[1];
      return [x1 + px * w, y1 + py * h];
    });

    /* Поворот застосовуємо тут, а не під час малювання. Тоді його бачать
       усі: влучання мишею, межі, підписи вершин і — головне — побудови.
       Висота поверненого трикутника лишається висотою, бо вона будується
       з тих самих точок, а не з рамки. */
    return rotatePts(out, it.rot, x1 + w / 2, y1 + h / 2);
  }

  /** Повернути набір точок навколо центра. Кут — у градусах, за годинником. */
  function rotatePts(pts, deg, cx, cy) {
    var a = (deg || 0) * Math.PI / 180;
    if (!a) return pts;
    var co = Math.cos(a), si = Math.sin(a);
    return pts.map(function (p) {
      var dx = p[0] - cx, dy = p[1] - cy;
      return [cx + dx * co - dy * si, cy + dx * si + dy * co];
    });
  }

  /** Нормалізувати набір абсолютних точок у квадрат 0..1 + рамку. */
  function normalizePoints(pts) {
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    var x1 = Math.min.apply(null, xs), x2 = Math.max.apply(null, xs);
    var y1 = Math.min.apply(null, ys), y2 = Math.max.apply(null, ys);
    var w = Math.max(1e-6, x2 - x1), h = Math.max(1e-6, y2 - y1);
    return {
      pts: pts.map(function (p) {
        return [Math.round((p[0] - x1) / w * 1e4) / 1e4, Math.round((p[1] - y1) / h * 1e4) / 1e4];
      }),
      w: w, h: h
    };
  }

  /** Маленька SVG-іконка фігури для панелі вибору. */
  function shapeIcon(id, size) {
    var sh = SHAPES[id];
    if (!sh) return '';
    var s = size || 22, pad = 2.5, inner = s - pad * 2;
    var body;
    if (sh.round) {
      var rx = inner / 2, ry = id === 'ellipse' ? inner / 2.7 : inner / 2;
      body = '<ellipse cx="' + (s / 2) + '" cy="' + (s / 2) + '" rx="' + rx + '" ry="' + ry + '"/>';
    } else {
      body = '<polygon points="' + sh.pts.map(function (p) {
        return (pad + p[0] * inner).toFixed(1) + ',' + (pad + p[1] * inner).toFixed(1);
      }).join(' ') + '"/>';
    }
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" fill="none" ' +
      'stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">' + body + '</svg>';
  }

  /* ============================================================
     Корекція почерку: прибрати дрижання й згладити лінію
     ============================================================ */

  /** Спрощення Рамера — Дугласа — Пекера: викидає точки, що майже на прямій. */
  function rdp(pts, eps) {
    if (pts.length < 3) return pts.slice();
    var first = 0, last = pts.length - 1;
    var maxD = -1, idx = -1;
    for (var i = first + 1; i < last; i++) {
      var d = distToSegment(pts[i][0], pts[i][1],
        pts[first][0], pts[first][1], pts[last][0], pts[last][1]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD <= eps) return [pts[first], pts[last]];
    var left = rdp(pts.slice(first, idx + 1), eps);
    var right = rdp(pts.slice(idx), eps);
    return left.slice(0, left.length - 1).concat(right);
  }

  /** Ковзне середнє: гасить саме дрижання руки, не змінюючи форму. */
  function movingAverage(pts, radius) {
    if (pts.length < 5) return pts;
    var out = [pts[0]];
    for (var i = 1; i < pts.length - 1; i++) {
      var sx = 0, sy = 0, n = 0;
      for (var k = -radius; k <= radius; k++) {
        var j = i + k;
        if (j < 0 || j >= pts.length) continue;
        sx += pts[j][0]; sy += pts[j][1]; n++;
      }
      out.push([sx / n, sy / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  /**
   * Погасити дрижання руки: усереднити сусідні точки й прибрати зайві (rdp). Форма букв лишається своєю:
   * сильніше згладжування перетворювало рукописний текст на друкований. Кінці — на місці.
   */
  function smoothStroke(flat, width) {
    if (!flat || flat.length < 8) return flat;      // надто короткий штрих не чіпаємо
    var pts = [];
    for (var i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
    return [].concat.apply([], rdp(movingAverage(pts, 1), Math.max(0.35, (width || 3) * 0.12))).map(round);
  }

  /* ============================================================
     Виміри фігур: умовні одиниці, довжини сторін, кути
     ============================================================ */

  var UNIT = 10;   // скільки пікселів полотна в одній умовній одиниці

  /* Скільки пікселів у одній одиниці. Фігура за умовою памʼятає ширину своєї
     рамки в одиницях умови (it.u): більшай її чи меншай — сторона «5»
     лишається 5. */
  function unitOf(it) { return it.u ? Math.abs(it.a[2] - it.a[0]) / it.u : UNIT; }

  function fmtLen(worldLen, unit) {
    var v = worldLen / (unit || UNIT);
    var s = (Math.round(v * 10) / 10).toFixed(1);
    if (s.slice(-2) === '.0') s = s.slice(0, -2);
    return s.replace('.', ',');
  }

  /** Сторони, кути, площа й периметр многокутника (абсолютні точки). */
  function polyMeasure(pts) {
    var n = pts.length, i;
    var cx = 0, cy = 0;
    for (i = 0; i < n; i++) { cx += pts[i][0]; cy += pts[i][1]; }
    cx /= n; cy /= n;

    // знак площі задає обхід — потрібен, щоб відрізнити рефлексні кути
    var area2 = 0;
    for (i = 0; i < n; i++) {
      var p1 = pts[i], p2 = pts[(i + 1) % n];
      area2 += p1[0] * p2[1] - p2[0] * p1[1];
    }
    var orient = area2 >= 0 ? 1 : -1;

    var sides = [], angles = [], perim = 0;
    for (i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      perim += len;
      sides.push({ i: i, len: len, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] });

      var prev = pts[(i - 1 + n) % n], next = pts[(i + 1) % n];
      var v1 = [prev[0] - a[0], prev[1] - a[1]];
      var v2 = [next[0] - a[0], next[1] - a[1]];
      var m1 = Math.hypot(v1[0], v1[1]) || 1, m2 = Math.hypot(v2[0], v2[1]) || 1;
      var cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (m1 * m2);
      var deg = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;

      var e1 = [a[0] - prev[0], a[1] - prev[1]];
      var e2 = [next[0] - a[0], next[1] - a[1]];
      if ((e1[0] * e2[1] - e1[1] * e2[0]) * orient < 0) deg = 360 - deg;   // рефлексний

      angles.push({ i: i, deg: deg, at: a });
    }

    return { sides: sides, angles: angles, centroid: [cx, cy],
             area: Math.abs(area2) / 2, perimeter: perim };
  }

  /** Виміри фігури у зручному для показу вигляді. */
  function shapeMeasure(it) {
    var sh = SHAPES[it.sh];
    var b = itemBounds(it);
    if (!b) return null;
    var w = b.x2 - b.x1, h = b.y2 - b.y1;

    if (sh && sh.round) {
      return { round: true, rx: w / 2, ry: h / 2, w: w, h: h,
               centroid: [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2] };
    }
    var pts = shapePoints(it);
    if (!pts) return null;
    var m = polyMeasure(pts);
    m.round = false;
    m.w = w; m.h = h;
    m.pts = pts;
    return m;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /** Зібрати підписи вимірів у світових координатах (+ зсув у пікселях екрана). */
  function collectMeasureLabels(it, out) {
    // дуга: її градуси — посередині, ззовні
    if (it.t === 'q') {
      if (!it.o || !(it.r > 0) || !it.s) return;
      var mid = (it.a0 + it.s / 2) * D2R;
      out.push({ w: arcAt(it, it.a0 + it.s / 2), off: [Math.cos(mid), Math.sin(mid)], offPx: 14,
                 text: roundDeg(Math.abs(it.s)).toString().replace('.', ',') + '°', kind: 'a' });
      return;
    }
    var m = shapeMeasure(it);
    if (!m) return;

    if (m.round) {
      var text = Math.abs(m.rx - m.ry) < 0.5
        ? 'R = ' + fmtLen(m.rx, unitOf(it))
        : 'a = ' + fmtLen(m.rx, unitOf(it)) + ' · b = ' + fmtLen(m.ry, unitOf(it));
      out.push({ w: m.centroid, text: text, kind: 's' });
      return;
    }
    // понад 8 вершин — підписи злилися б у кашу
    if (m.pts.length > 8) return;

    var c = m.centroid;
    m.sides.forEach(function (s) {
      if (it.sl && it.sl[s.i]) return;                  // підписано руками — див. partLabels
      var dx = s.mid[0] - c[0], dy = s.mid[1] - c[1];
      var d = Math.hypot(dx, dy) || 1;
      out.push({ w: s.mid, off: [dx / d, dy / d], offPx: 16, text: fmtLen(s.len, unitOf(it)), kind: 's' });
    });
    m.angles.forEach(function (A) {
      var dx = c[0] - A.at[0], dy = c[1] - A.at[1];
      var d = Math.hypot(dx, dy) || 1;
      if (it.ang && it.ang[A.i]) return;                // свій підпис кута — теж у partLabels
      out.push({ w: A.at, off: [dx / d, dy / d], offPx: 28, text: Math.round(A.deg) + '°', kind: 'a' });
    });
  }

  /* ============================================================
     Підписи частин фігури — як в умові
     ============================================================

     На кресленні до задачі сторона «5», а кут «30°», хоч би яким його
     намалювали: показувати треба умову, а не виміряне. it.sl — підписи
     сторін {номер: текст} (сторона i — від вершини i до наступної), it.ang —
     кутів {номер вершини: текст}, it.tk — рисочки рівності {номер сторони:
     скільки}. Видно завжди; виміряне (it.m) — окремо й лише там, де свого
     підпису немає. На екрані вони сталого розміру, як літери вершин. */

  // грецькі — шрифтом із засічками: у Manrope «α» не відрізнити від «a»
  function partFont(text, px) {
    return /[α-ω]/.test(text) ? 'italic 600 ' + px * 1.12 + 'px "Source Serif 4", Georgia, serif' : '650 ' + px + 'px Manrope, "Segoe UI", system-ui, sans-serif';
  }
  var measureCtx = null;

  /** Розмір підпису. Висота — px, а з дробом — скільки він справді займає. */
  function labelSize(text, px) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = partFont(text, 100);
    var b = Text.size(measureCtx, text), k = px / 100;
    return { w: b.w * k, h: Math.max(px, (b.up + b.down) * k) };
  }

  /** Підпис, як його набрали, — як у зошиті: alpha → α, sqrt(3) → √3, x^2 → x². */
  function cleanLabel(s) {
    var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', phi: 'φ', theta: 'θ' };
    return String(s == null ? '' : s).trim().slice(0, 24)
      .replace(/alpha|beta|gamma|delta|phi|theta/gi, function (g) { return GREEK[g.toLowerCase()]; })
      .replace(/sqrt\s*\((\w+)\)/g, '√$1').replace(/sqrt/g, '√').replace(/\^2(?!\d)/g, '²').replace(/\^3(?!\d)/g, '³')
      .replace(/\*/g, '·').replace(/(\d)\.(\d)/g, '$1,$2');
  }

  /** Підписи {номер: текст} — охайні, без порожніх; нічого не лишилось — null. */
  function cleanLabels(m) {
    var out = {};
    Object.keys(m || {}).forEach(function (i) { var s = cleanLabel(m[i]); if (s) out[i] = s; });
    return Object.keys(out).length ? out : null;
  }

  /** Рисочки рівних сторін {номер: скільки}; жодної — null. */
  function cleanTicks(tk) { return Object.keys(tk || {}).length ? tk : null; }

  function unit2(from, to) {
    var d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    return [(to[0] - from[0]) / d, (to[1] - from[1]) / d];
  }

  /**
   * Де стоять підписи: [{ k: 's' (сторона) | 'v' (кут), i, text, x, y, w, h }] —
   * середина й розмір напису в координатах дошки. З того самого списку їх і
   * малюють, і впізнають дотик до них. text '' — прямий кут: лише квадратик.
   */
  function partLabels(it, scale) {
    var pts = it.t === 'g' && (it.sl || it.ang) ? shapePoints(it) : null;
    if (!pts) return [];
    var s = 1 / (scale || 1), m = polyMeasure(pts), n = pts.length, sl = it.sl || {}, ang = it.ang || {};
    var area = pts.reduce(function (sum, p, i) { var q = pts[(i + 1) % n]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
    var turn = area >= 0 ? 1 : -1;
    return pts.map(function (_, i) { return sl[i] && sideLabel(pts, i, sl[i], turn, s); })
      .concat(pts.map(function (_, i) { return ang[i] && cornerLabel(pts, i, ang[i], m.angles[i].deg, turn, s); }))
      .filter(Boolean);
  }

  /** Наскільки напис w×h сягає вбік у напрямку d — щоб не заліз на лінію. */
  function reach(d, w, h) { return Math.abs(d[0]) * w / 2 + Math.abs(d[1]) * h / 2; }

  /** Підпис сторони i — посередині, назовні від фігури. */
  function sideLabel(pts, i, text, turn, s) {
    var a = pts[i], b = pts[(i + 1) % pts.length], d = unit2(a, b), out = [d[1] * turn, -d[0] * turn];
    var px = 16 * s, box = labelSize(text, px), far = 6 * s + reach(out, box.w, box.h);
    return { k: 's', i: i, text: text, px: px, w: box.w, h: box.h, x: (a[0] + b[0]) / 2 + out[0] * far, y: (a[1] + b[1]) / 2 + out[1] * far };
  }

  /** Підпис кута при вершині i — на його бісектрисі, всередині. */
  function cornerLabel(pts, i, raw, deg, turn, s) {
    var n = pts.length, v = pts[i], p = pts[(i - 1 + n) % n], q = pts[(i + 1) % n], u1 = unit2(v, p), u2 = unit2(v, q);
    var near = Math.min(Math.hypot(p[0] - v[0], p[1] - v[1]), Math.hypot(q[0] - v[0], q[1] - v[1])), r = Math.min(22 * s, near * 0.3);
    var label = degrees(raw), dir = inward(u1, u2, deg, turn), px = 14 * s;
    var L = { k: 'v', i: i, text: '', px: px, w: 14 * s, h: px, at: v, u1: u1, u2: u2, r: r, deg: deg }, dist = r * 0.6;
    if (label !== '90°') {
      // у вузькому куті напис відсуваємо туди, де він уже вміщається між сторонами
      var b = labelSize(label, px), half = Math.min(deg, 180) / 2 * D2R, side = reach([dir[1], dir[0]], b.w, b.h) + 2 * s;
      dist = Math.max(r + 5 * s + reach(dir, b.w, b.h), Math.min(side / Math.tan(half), near * 0.6));
      L.text = label;
      L.w = Math.max(b.w, L.w);
      L.h = b.h;
    }
    L.x = v[0] + dir[0] * dist;
    L.y = v[1] + dir[1] * dist;
    return L;
  }

  /** Число в підписі кута — з градусами: 60 → 60°; α лишається α. */
  function degrees(raw) { return /^-?\d+([.,]\d+)?$/.test(raw) ? raw + '°' : raw; }

  /** Куди від вершини всередину кута: бісектриса між сторонами u1 й u2. */
  function inward(u1, u2, deg, turn) {
    var d = [u1[0] + u2[0], u1[1] + u2[1]], len = Math.hypot(d[0], d[1]);
    // розгорнутий кут бісектриси з двох променів не має — беремо перпендикуляр усередину
    d = len > 1e-3 ? [d[0] / len, d[1] / len] : [-u2[1] * turn, u2[0] * turn];
    return deg > 180 ? [-d[0], -d[1]] : d;
  }

  function drawParts(ctx, it, scale) {
    var s = 1 / (scale || 1), col = it.c || '#0D2149';
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = 1.6 * s;
    partLabels(it, scale).forEach(function (L) {
      if (L.k !== 'v') return;
      ctx.strokeStyle = col;
      ctx.beginPath();
      if (!L.text) {                                      // прямий кут
        var k = L.r * 0.6, v = L.at;
        ctx.moveTo(v[0] + L.u1[0] * k, v[1] + L.u1[1] * k);
        ctx.lineTo(v[0] + (L.u1[0] + L.u2[0]) * k, v[1] + (L.u1[1] + L.u2[1]) * k);
        ctx.lineTo(v[0] + L.u2[0] * k, v[1] + L.u2[1] * k);
      } else {
        var a1 = Math.atan2(L.u1[1], L.u1[0]), a2 = Math.atan2(L.u2[1], L.u2[0]);
        ctx.arc(L.at[0], L.at[1], L.r, a1, a2, Math.abs(normDeg((a2 - a1) / D2R) - L.deg) > 1);
      }
      ctx.stroke();
    });
    ticksOf(it).forEach(function (t) {
      ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(t[2], t[3]); ctx.stroke();
    });
    function ticksOf(g) {
      var pts = g.tk && shapePoints(g), list = [];
      Object.keys((pts && g.tk) || {}).forEach(function (i) {
        var a = pts[i], b = a && pts[(Number(i) + 1) % pts.length], n = Math.min(4, Number(g.tk[i]) || 0);
        if (!a) return;
        var d = unit2(a, b), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        for (var k = 0; k < n; k++) {
          var o = (k - (n - 1) / 2) * 5 * s, x = mx + d[0] * o, y = my + d[1] * o;
          list.push([x + d[1] * 6 * s, y - d[0] * 6 * s, x - d[1] * 6 * s, y + d[0] * 6 * s]);
        }
      });
      return list;
    }
    partLabels(it, scale).forEach(function (L) { if (L.text) haloText(ctx, L.text, L.x, L.y, L.px, col); });
    ctx.restore();
  }

  /** Напис посередині точки, зі світлою обводкою: читається й поверх лінії. */
  function haloText(ctx, text, x, y, px, color) {
    ctx.font = partFont(text, px);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = px * 0.28; ctx.strokeStyle = '#fff'; ctx.fillStyle = color;
    Text.put(ctx, text, x, y, HALO);
  }

  /* Підписи побудови: літера біля основи (H, M, L) і підпис самого відрізка. */
  function drawConstructionLabels(ctx, it, g, scale) {
    var s = 1 / (scale || 1), col = it.c || '#0D2149', seg = g.segs[0];
    ctx.save();
    ctx.setLineDash([]);
    [].concat(it.nm || []).forEach(function (nm, i) {
      var at = (g.ends || g.dots)[i], from = g.mid || (seg && [seg[0], seg[1]]);
      if (!nm || !at || !from) return;
      var d = unit2(from, at);
      haloText(ctx, nm, at[0] + d[0] * 14 * s, at[1] + d[1] * 14 * s, 15 * s, col);
    });
    var L = lineLabel(it, scale, drawItems || []);
    if (L) haloText(ctx, L.text, L.x, L.y, L.px, col);
    ctx.restore();
  }

  /** Перпендикуляр до напряму u, що дивиться праворуч, а для горизонтальної лінії — вгору. */
  function sideways(u) {
    var k = u[1] > 1e-6 || (u[1] > -1e-6 && u[0] > 0) ? 1 : -1;
    return [u[1] * k, -u[0] * k];
  }

  /** Підпис кута: біля своєї дужки, а у вузькому куті — далі від вершини, туди, де вміщується між сторонами. */
  function angleLabel(it, tag, text, px, s) {
    var b = labelSize(text, px), d = tag.d, along = reach(d, b.w, b.h), off = 5 * s + along;
    var fits = (reach([-d[1], d[0]], b.w, b.h) + 3 * s) / Math.tan(tag.half) + along - tag.r;
    if (tag.half < 1) off = Math.max(off, Math.min(fits, off + 24 * s));
    return { k: 'd', it: it, text: text, px: px, w: b.w, h: b.h, x: tag.at[0] + d[0] * off, y: tag.at[1] + d[1] * off };
  }

  /**
   * Підпис лінії (висоти, радіуса, хорди…): { k: 'd', it, text, x, y, px, w, h } чи null. Біля середини, праворуч,
   * від горизонтальної — над нею; а де з того боку тісно (дуга, сторона, сусідня лінія) — з другого.
   * items — усе, що на слайді. Як і partLabels, — і для малювання, і для дотику.
   */
  function lineLabel(it, scale, items) {
    var g = prims.get(it), seg = g && g.segs[0], text = it.sl && it.sl[0];
    if (!seg || !text) return null;
    var s = 1 / (scale || 1), px = 16 * s;
    if (g.tag) return angleLabel(it, g.tag, degrees(text), px, s);
    var b = labelSize(text, px);
    var out = sideways(unit2([seg[0], seg[1]], [seg[2], seg[3]])), far = 6 * s + reach(out, b.w, b.h);
    var M = [(seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2], near = linesAround(it, items);
    function room(k) { return Math.min.apply(null, near.map(function (n) { return distTo([M[0] + out[0] * far * k, M[1] + out[1] * far * k], n); })); }
    if (room(-1) > room(1) * 1.2) far = -far;
    return { k: 'd', it: it, text: text, px: px, w: b.w, h: b.h, x: M[0] + out[0] * far, y: M[1] + out[1] * far };
  }

  function distTo(p, s) { return distToSegment(p[0], p[1], s[0], s[1], s[2], s[3]); }

  /** Лінії навколо побудови: обвід її фігури (коло — ламаною) і решта побудов на ній. */
  function linesAround(it, items) {
    var fig = items.filter(function (x) { return x.id === it.pid; })[0], out = [];
    if (!fig) return out;
    var P = shapePoints(fig) || [], b = itemBounds(fig);
    if (!P.length) for (var a = 0; a < 360; a += 10) P.push([(b.x1 + b.x2 + (b.x2 - b.x1) * Math.cos(a * D2R)) / 2, (b.y1 + b.y2 + (b.y2 - b.y1) * Math.sin(a * D2R)) / 2]);
    P.forEach(function (p, i) { out.push(p.concat(P[(i + 1) % P.length])); });
    items.forEach(function (x) { var g = x !== it && x.t === 'd' && x.pid === it.pid && prims.get(x); if (g) out.push.apply(out, g.segs); });
    return out;
  }

  /* ============================================================
     Дуга (t: 'q')
     ============================================================

     Дуга кола: центр o, радіус r, від кута a0 на s градусів. s — зі
     знаком: це напрям, у який її вели; |s| до 360 (повне коло). Кути — у
     градусах полотна: y іде донизу, тож додатний напрям на екрані — за
     годинниковою стрілкою. Малюють її як циркулем (див. _pointerDown):
     центр, далі до початку дуги, далі по колу. Так і дуга радіусом, і
     позначка будь-якого кута — гострого, розгорнутого, більшого за 180°. */

  var D2R = Math.PI / 180;

  function arcAt(it, deg) {
    return [it.o[0] + it.r * Math.cos(deg * D2R), it.o[1] + it.r * Math.sin(deg * D2R)];
  }

  function normDeg(d) { d = d % 360; return d < 0 ? d + 360 : d; }

  /** Чи кут deg лежить на дузі. */
  function onArc(it, deg) {
    if (Math.abs(it.s) >= 360) return true;
    var d = normDeg(deg - it.a0);                       // скільки від початку в додатний бік
    return it.s >= 0 ? d <= it.s + 1e-6 : (d === 0 || 360 - d <= -it.s + 1e-6);
  }

  function arcBounds(it) {
    var pts = [arcAt(it, it.a0), arcAt(it, it.a0 + it.s)];
    [0, 90, 180, 270].forEach(function (a) { if (onArc(it, a)) pts.push(arcAt(it, a)); });
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    return {
      x1: Math.min.apply(null, xs), y1: Math.min.apply(null, ys),
      x2: Math.max.apply(null, xs), y2: Math.max.apply(null, ys)
    };
  }

  function arcHit(it, x, y, tol) {
    var dx = x - it.o[0], dy = y - it.o[1];
    if (Math.abs(Math.hypot(dx, dy) - it.r) > tol + (it.w || 3) / 2) return false;
    return onArc(it, Math.atan2(dy, dx) / D2R);
  }

  /* Напрямки від точки o, уздовж яких варто класти початок і кінець дуги:
     лінії, відрізки й сторони фігур, що виходять з o або проходять через
     неї. Пряма через точку — це два протилежні промені, тобто саме
     розгорнутий кут. */
  function arcDirs(items, o, tol) {
    var out = [];
    var map = idMap(items);
    function seg(A, B) {
      if (!A || !B) return;
      if (distToSegment(o[0], o[1], A[0], A[1], B[0], B[1]) > tol) return;
      if (Math.hypot(A[0] - o[0], A[1] - o[1]) > tol) out.push(Math.atan2(A[1] - o[1], A[0] - o[0]) / D2R);
      if (Math.hypot(B[0] - o[0], B[1] - o[1]) > tol) out.push(Math.atan2(B[1] - o[1], B[0] - o[0]) / D2R);
    }
    items.forEach(function (it) {
      if (it.t === 'l' || it.t === 'a') seg([it.a[0], it.a[1]], [it.a[2], it.a[3]]);
      else if (it.t === 'c' && window.Points) {
        seg(Points.at(map[it.a1], map), Points.at(map[it.a2], map));
      } else if (it.t === 'g') {
        var pts = shapePoints(it);
        if (pts && pts.length > 1) {
          for (var i = 0; i < pts.length; i++) seg(pts[i], pts[(i + 1) % pts.length]);
        }
      }
    });
    return out;
  }

  /** Найближчий до deg напрямок із dirs у межах lim градусів, або null. */
  function nearDir(deg, dirs, lim) {
    var best = null, bd = lim;
    dirs.forEach(function (a) {
      var d = Math.abs(((deg - a) % 360 + 540) % 360 - 180);
      if (d <= bd) { bd = d; best = a; }
    });
    return best;
  }

  /* Розмах дуги від a0 до кута «туди, куди веде рука»: прилипає до ліній і
     до 90°, 180°, 270°, 360° (з Shift — кожні 15°). sign — напрям обходу. */
  function snapSweep(s, a0, dirs, shift) {
    var end = a0 + s;
    var to = nearDir(end, dirs, 8);
    if (to != null) {
      var d = normDeg(to - a0);
      if (s >= 0) s = d === 0 ? (s > 180 ? 360 : 0) : d;
      else s = d === 0 ? (s < -180 ? -360 : 0) : d - 360;
      return s;
    }
    var mag = Math.abs(s), sg = s < 0 ? -1 : 1;
    if (shift) return sg * Math.round(mag / 15) * 15;
    [90, 180, 270, 360].forEach(function (k) { if (Math.abs(mag - k) <= 5) mag = k; });
    return sg * mag;
  }

  function roundDeg(v) { return Math.round(v * 10) / 10; }

  /* Рамка дуги в полі a — для рушіїв, які дуги ще не знають (учень із
     відкритою раніше сторінкою): вони рахують межі будь-якого обʼєкта по
     a, і без нього падали б — разом з усією дошкою. Самі ми її не
     читаємо, лише оновлюємо після кожної зміни дуги. */
  function arcBox(it) {
    if (!it || it.t !== 'q' || !it.o || !(it.r > 0)) return it;
    var b = arcBounds(it);
    it.a = [round(b.x1), round(b.y1), round(b.x2), round(b.y2)];
    return it;
  }

  /* Поки дугу малюють: центр, тонке коло радіуса й перший промінь —
     щоб було видно, по чому піде дуга, ще до другого руху. */
  function drawArcGuide(ctx, g, scale) {
    var k = 1 / (scale || 1);
    ctx.save();
    ctx.strokeStyle = 'rgba(75,63,219,.5)';
    ctx.fillStyle = '#4B3FDB';
    ctx.lineWidth = 1.2 * k;
    if (g.r > 0) {
      ctx.setLineDash([5 * k, 4 * k]);
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.arc(g.o[0], g.o[1], g.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      var st = arcAt(g, g.a0);
      ctx.beginPath(); ctx.moveTo(g.o[0], g.o[1]); ctx.lineTo(st[0], st[1]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(st[0], st[1], 3 * k, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(g.o[0], g.o[1], 3.5 * k, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ============================================================
     Геометрія об'єктів
     ============================================================ */

  /* Напис рядок за рядком, у частках кегля: { rows: [{ s, y }], w, up, down } — y, up і down рахуємо від першого рядка.
     Рядок із дробом вищий за звичайний, і сусіди від нього відступають. */
  var rowsOf = new WeakMap();
  function textRows(it) {
    var R = rowsOf.get(it);
    if (!R || R.v !== it.v) rowsOf.set(it, R = layRows(it.v));
    return R;
  }
  function layRows(v) {
    var R = { v: v, rows: [], w: 0, up: 1, down: 0 }, y = 0, was = null;
    String(v).split('\n').forEach(function (s) {
      var b = Text.size(EM, s);
      if (was) y += Math.max(1.25, was.down + b.up + 0.15); else R.up = Math.max(1, b.up + 0.1);
      R.rows.push({ s: s, y: y });
      R.w = Math.max(R.w, b.w);
      R.down = y + Math.max(0.3, b.down + 0.05);
      was = b;
    });
    return R;
  }

  function itemBounds(it) {
    var xs = [], ys = [], i;
    if (it.t === 'q') return it.o && it.r > 0 ? arcBounds(it) : null;
    if (it.t === 'd') {
      var g = prims.get(it);
      if (!g) return null;
      g.segs.forEach(function (s) { xs.push(s[0], s[2]); ys.push(s[1], s[3]); });
      (g.dashed || []).forEach(function (s) { xs.push(s[0], s[2]); ys.push(s[1], s[3]); });
      g.circles.forEach(function (c) {
        xs.push(c.c[0] - c.r, c.c[0] + c.r); ys.push(c.c[1] - c.r, c.c[1] + c.r);
      });
      if (!xs.length) return null;
      return {
        x1: Math.min.apply(null, xs), y1: Math.min.apply(null, ys),
        x2: Math.max.apply(null, xs), y2: Math.max.apply(null, ys)
      };
    }
    if (it.t === 'o') {
      var op = window.Points ? Points.at(it, drawMap || {}) : it.p;
      if (!op) return null;
      var orr = Math.max(6, pointR(it) * 2);
      return { x1: op[0] - orr, y1: op[1] - orr, x2: op[0] + orr, y2: op[1] + orr };
    }
    if (it.t === 'c') {
      var cm = drawMap || {};
      var ca = window.Points ? Points.at(cm[it.a1], cm) : null;
      var cb = window.Points ? Points.at(cm[it.a2], cm) : null;
      if (!ca || !cb) return null;
      /* Межі рахуємо по самих точках, а не по намальованих кінцях: інакше
         одна пряма розтягнула б рамку на пів екрана, і «вписати в екран»
         зробило б усе інше крапкою. */
      return { x1: Math.min(ca[0], cb[0]), y1: Math.min(ca[1], cb[1]),
               x2: Math.max(ca[0], cb[0]), y2: Math.max(ca[1], cb[1]) };
    }
    if (it.t === 'p') {
      for (i = 0; i < it.d.length; i += 2) { xs.push(it.d[i]); ys.push(it.d[i + 1]); }
    } else if (it.t === 'x') {
      var R = textRows(it);
      xs = [it.p[0], it.p[0] + R.w * it.s];
      ys = [it.p[1] - R.up * it.s, it.p[1] + R.down * it.s];
    } else if (it.t === 'g' && it.rot) {
      /* У повернутої фігури рамка вже не збігається з тим, що видно. Беремо
         справжні вершини, інакше виділення й вписування в екран рахувалися б
         по місцю, де фігури немає. */
      var rp = shapePoints(it);
      if (rp) {
        rp.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); });
      } else {
        /* Коло чи еліпс: рамка самої кривої, а не її повернутої рамки — у кола
           та більша за нього, і радіуси з хордами, що беруть розмір звідси, вилазили за нього. */
        var cx0 = (it.a[0] + it.a[2]) / 2, cy0 = (it.a[1] + it.a[3]) / 2;
        var rx = (it.a[2] - it.a[0]) / 2, ry = (it.a[3] - it.a[1]) / 2, co = Math.cos(it.rot * D2R), si = Math.sin(it.rot * D2R);
        var hw = Math.hypot(rx * co, ry * si), hh = Math.hypot(rx * si, ry * co);
        xs = [cx0 - hw, cx0 + hw]; ys = [cy0 - hh, cy0 + hh];
      }
    } else {
      xs = [it.a[0], it.a[2]]; ys = [it.a[1], it.a[3]];
      if (it.t === 'f' && it.tab && window.ValTable) ys.push(ValTable.bottom(it) || ys[0]);        // і таблиця під ним
    }
    if (!xs.length) return null;
    return {
      x1: Math.min.apply(null, xs), y1: Math.min.apply(null, ys),
      x2: Math.max.apply(null, xs), y2: Math.max.apply(null, ys)
    };
  }

  function unionBounds(items) {
    var b = null;
    (items || []).forEach(function (it) {
      var ib = itemBounds(it);
      if (!ib) return;
      if (!b) { b = { x1: ib.x1, y1: ib.y1, x2: ib.x2, y2: ib.y2 }; return; }
      b.x1 = Math.min(b.x1, ib.x1); b.y1 = Math.min(b.y1, ib.y1);
      b.x2 = Math.max(b.x2, ib.x2); b.y2 = Math.max(b.y2, ib.y2);
    });
    return b;
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    var t = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    var cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  function nearPolyline(pts, x, y, tol, closed) {
    for (var i = 0; i < pts.length - 1; i++) {
      if (distToSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) <= tol) return true;
    }
    if (closed && pts.length > 2) {
      var a = pts[pts.length - 1], b = pts[0];
      if (distToSegment(x, y, a[0], a[1], b[0], b[1]) <= tol) return true;
    }
    return false;
  }

  function inBounds(b, x, y, tol) {
    return b && x >= b.x1 - tol && x <= b.x2 + tol && y >= b.y1 - tol && y <= b.y2 + tol;
  }

  /** Відстань до ліній побудови. */
  function lineDist(it, x, y) {
    var g = prims.get(it);
    if (!g) return Infinity;
    return Math.min.apply(null, g.segs.concat(g.dashed || []).map(function (s) { return distToSegment(x, y, s[0], s[1], s[2], s[3]); })
      .concat(g.circles.map(function (c) { return Math.abs(Math.hypot(x - c.c[0], y - c.c[1]) - c.r); })));
  }

  /** Чи потрапляє точка (світові координати) в об'єкт. */
  function hitItem(it, x, y, tol) {
    var i, b;
    if (it.t === 'ask') return false;                      // питання — позначка поверх дошки (asks.js), під ним усе доступне
    if (it.t === 'q') return it.o && it.r > 0 ? arcHit(it, x, y, tol) : false;
    if (it.t === 'd') return lineDist(it, x, y) <= tol + (it.w || 2) / 2;
    if (it.t === 'p') {
      for (i = 0; i < it.d.length - 2; i += 2) {
        if (distToSegment(x, y, it.d[i], it.d[i + 1], it.d[i + 2], it.d[i + 3]) <= tol + it.w / 2) return true;
      }
      if (it.d.length === 2) return Math.hypot(x - it.d[0], y - it.d[1]) <= tol + it.w;
      return false;
    }
    if (it.t === 'l' || it.t === 'a') {
      return distToSegment(x, y, it.a[0], it.a[1], it.a[2], it.a[3]) <= tol + it.w / 2;
    }
    if (it.t === 'o') {
      var hp = window.Points ? Points.at(it, drawMap || {}) : it.p;
      if (!hp) return false;
      return Math.hypot(x - hp[0], y - hp[1]) <= Math.max(9, pointR(it) * 1.8) + tol;
    }
    if (it.t === 'c') {
      var hm = drawMap || {};
      var ha = window.Points ? Points.at(hm[it.a1], hm) : null;
      var hb = window.Points ? Points.at(hm[it.a2], hm) : null;
      if (!ha || !hb) return false;
      // тицяти можна в усю намальовану лінію, а не лише між точками
      var he = linkEnds(ha, hb, it.k || 'seg');
      return distToSegment(x, y, he[0][0], he[0][1], he[1][0], he[1][1]) <= tol + (it.w || 3) / 2;
    }

    // тіло й площина — прямокутники: тицяти можна будь-де всередині
    if (it.t === 's') {
      var sx1 = Math.min(it.a[0], it.a[2]), sx2 = Math.max(it.a[0], it.a[2]);
      var sy1 = Math.min(it.a[1], it.a[3]), sy2 = Math.max(it.a[1], it.a[3]);
      return x >= sx1 - tol && x <= sx2 + tol && y >= sy1 - tol && y <= sy2 + tol;
    }
    if (it.t === 'f') {
      return inBounds(itemBounds(it), x, y, tol);
    }
    /* Вісь ловимо ширшою смугою, ніж лінію: у неї є ділення й підписи під
       нею, і тицяти треба туди, де вона виглядає, а не в саму риску. */
    if (it.t === 'n') {
      var nx1 = Math.min(it.a[0], it.a[2]), nx2 = Math.max(it.a[0], it.a[2]);
      var band = Math.max(16, (it.w || 3) * 7);
      return x >= nx1 - tol && x <= nx2 + tol &&
             y >= it.a[1] - band && y <= it.a[1] + band;
    }
    if (it.t === 'i' || it.t === 'x') return inBounds(itemBounds(it), x, y, tol);

    if (it.t === 'g') {
      var sh = SHAPES[it.sh];
      b = itemBounds(it);
      if (!sh) return inBounds(b, x, y, tol);
      if (it.f) return inBounds(b, x, y, tol);            // із заливкою — уся площа
      if (sh.round) {
        var rx = (b.x2 - b.x1) / 2 || 1, ry = (b.y2 - b.y1) / 2 || 1;
        var cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2;
        var v = Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2);
        return v <= 1.18 && v >= 0.55;                    // близько до контуру
      }
      var pts = shapePoints(it);
      return pts ? nearPolyline(pts, x, y, tol + it.w / 2, true) : false;
    }

    b = itemBounds(it);
    if (!b) return false;
    if (it.t === 'e') {
      var erx = (b.x2 - b.x1) / 2 || 1, ery = (b.y2 - b.y1) / 2 || 1;
      var ecx = (b.x1 + b.x2) / 2, ecy = (b.y1 + b.y2) / 2;
      var ev = Math.pow((x - ecx) / erx, 2) + Math.pow((y - ecy) / ery, 2);
      return ev <= 1.15;
    }
    return inBounds(b, x, y, tol);
  }

  /* Значення осі з розумними запасними: користувач міг зберегти вісь ще до
     появи якогось із полів, і вона має малюватись, а не зникати. */
  function numFrom(it) { return typeof it.from === 'number' ? it.from : -5; }
  function numTo(it)   { return typeof it.to === 'number' ? it.to : 5; }
  function numStep(it) {
    var st = Number(it.step);
    return st > 0 ? st : 1;
  }

  /* ============================================================
     Координатна площина
     ============================================================

     Один обʼєкт, а не набір ліній: осі, сітка, графік і точки на ньому
     тримаються разом і перераховуються з тих самих чисел. Тому точку можна
     тягнути й усе решта — проєкції, січна, дотична, підпис h — їде за нею.

     Формула зберігається текстом і обчислюється власним розбором (plot.js),
     а не мовою: вона повертається з сервера, а виконувати те, що приїхало
     ззовні, програма не має права. */

  /**
   * Каркас тіла, вписаний у рамку обʼєкта.
   *
   * Модуль стереометрії рахує в умовних одиницях і нічого не знає про
   * дошку. Тут ми беремо готовий каркас і вписуємо його в рамку так, щоб
   * пропорції не попливли: масштаб один на обидві осі, інакше куб
   * перестав би бути кубом.
   */
  function solidFrame(it) {
    if (!window.Solids) return null;
    var kind = it.k || 'cube';
    var def = Solids.KINDS[kind];
    if (!def) return null;

    var yaw = (typeof it.yaw === 'number' ? it.yaw : (def.yaw0 || 28)) * Math.PI / 180;
    var pitch = (typeof it.pitch === 'number' ? it.pitch : 22) * Math.PI / 180;

    var un = unfolded(it);
    if (un) return netFrame(it, kind, un, yaw, pitch);

    var raw = def.round ? Solids.buildRound(kind, pitch, it.rsec)
                        : Solids.build(kind, yaw, pitch, it.mv, it.vn);
    if (!raw) return null;

    /* Побудови й переріз рахуються в просторі й проєктуються тими самими
       кутами. Тому вони не «домальовані поверх», а справді лежать на тілі:
       обернеш його — і висота обернеться разом із ним. */
    var cons = [];
    (it.cons || []).forEach(function (spec) {
      var segs3 = Solids.cons(kind, spec, it.mv);
      if (segs3.length) cons.push({ k: spec.k, segs: Solids.projectSegs(segs3, yaw, pitch) });
    });

    var sect = null;
    if (it.sec && it.sec.length === 3) {
      var got = Solids.section(kind, it.sec, it.mv);
      if (got) sect = Solids.projectPoly(got.poly, yaw, pitch);
    }

    /* Масштаб рахуємо за НЕЗМІНЕНИМ тілом, а не за поточним.

       Інакше кожен рух вершини перемасштабовував би всю картинку: вершина
       їде за курсором, а разом із нею — і саме тіло, і вершина знову не
       там, де курсор. Тепер перетворення стале, а зрушена вершина просто
       виходить за початкові межі — як їй і належить. */
    var fitSrc = it.mv && !def.round
      ? (Solids.build(kind, yaw, pitch) || raw)
      : raw;

    var xs = [], ys = [];
    fitSrc.visible.concat(fitSrc.hidden).forEach(function (e) {
      xs.push(e[0], e[2]); ys.push(e[1], e[3]);
    });
    (fitSrc.labels || []).forEach(function (L) { xs.push(L.x); ys.push(L.y); });
    if (!xs.length) return null;

    var fit = it.fit || fitInto(it, [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]);
    fit.yaw = yaw; fit.pitch = pitch;
    return {
      visible: raw.visible.map(fit.seg),
      hidden: raw.hidden.map(fit.seg),
      labels: (raw.labels || []).map(fit.label),
      fit: fit,
      cons: cons.map(function (c) { return { k: c.k, segs: c.segs.map(fit.seg) }; }),
      section: sect || raw.fill ? (sect || raw.fill).map(fit.toBoard) : null
    };
  }

  /** Як малюнок з межами e = [x1, y1, x2, y2] лягає в рамку обʼєкта: масштаб один на обидві осі, по центру. */
  function fitInto(it, e) {
    var bx1 = Math.min(it.a[0], it.a[2]), bx2 = Math.max(it.a[0], it.a[2]);
    var by1 = Math.min(it.a[1], it.a[3]), by2 = Math.max(it.a[1], it.a[3]);
    var pad = Math.min(bx2 - bx1, by2 - by1) * 0.08;

    var kx = ((bx2 - bx1) - pad * 2) / Math.max(1e-6, e[2] - e[0]);
    var ky = ((by2 - by1) - pad * 2) / Math.max(1e-6, e[3] - e[1]);
    var k = Math.min(kx, ky);
    return placed(k, (bx1 + bx2) / 2 - (e[0] + e[2]) / 2 * k, (by1 + by2) / 2 - (e[1] + e[3]) / 2 * k);
  }

  /** Перетворення з умовних одиниць на дошку. Воно ж — для маркерів: стоять рівно там, де вершини намальовано. */
  function placed(k, offX, offY) {
    return {
      k: k, offX: offX, offY: offY,
      toBoard: function (p) { return [p[0] * k + offX, p[1] * k + offY]; },
      fromBoard: function (bx, by) { return [(bx - offX) / k, (by - offY) / k]; },
      seg: function (e) { return [e[0] * k + offX, e[1] * k + offY, e[2] * k + offX, e[3] * k + offY]; },
      label: function (L) { return { name: L.name, x: L.x * k + offX, y: L.y * k + offY, dx: L.dx || 0, dy: L.dy || 0 }; }
    };
  }

  /* ---------- Розгортка (unfold.js): it.un — наскільки розгорнуто, it.ua — рамка тіла і рамка розгортки тієї миті ---------- */

  /** 0 — тіло, 1 — лежить на аркуші. Куля, зрушена вершина, сміття в базі чи стара сторінка без unfold.js — 0. */
  function unfolded(it) {
    var un = window.Unfold && Unfold.can(it.k || 'cube', it.mv) ? Number(it.un) : 0;
    return un > 0 ? Math.min(1, un) : 0;
  }
  Board.unfolded = unfolded;
  Board.canUnfold = function (it) { return !!window.Unfold && it.t === 's' && Unfold.can(it.k || 'cube', it.mv); };

  /** Те саме, що solidFrame, — для розгорнутого: масштаб за всю дорогу один, за повною розгорткою. fit — дорогою туди чи назад. */
  function netFrame(it, kind, un, yaw, pitch) {
    var raw = Unfold.at(kind, un, yaw, pitch, it.vn), fit = it.fit || fitInto(it, netEdges(it, kind, yaw, pitch));
    return { un: un, fit: fit, visible: raw.cut.map(fit.seg), hidden: raw.fold.map(fit.seg), labels: raw.labels.map(fit.label), cons: [], section: null,
      faces: raw.faces.map(function (f) { return { pts: f.pts.map(fit.toBoard), base: f.base }; }) };
  }
  /** Межі повної розгортки разом із підписами, в умовних одиницях. */
  function netEdges(it, kind, yaw, pitch) {
    var raw = Unfold.at(kind, 1, yaw, pitch, it.vn), xs = raw.labels.map(function (l) { return l.x + l.dx * 0.25; }), ys = raw.labels.map(function (l) { return l.y + l.dy * 0.25; });
    raw.faces.forEach(function (f) { f.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  }

  /** Рамка розгортки: грані того самого розміру, що й на тілі (fit); не входить у view — меншає й підʼїжджає. */
  function netBox(e, fit, view) {
    var w = (e[2] - e[0]) * fit.k, h = (e[3] - e[1]) * fit.k, pad = Math.min(w, h) * 0.08 / 0.84;      // такий самий запас лишає fitInto
    w += pad * 2; h += pad * 2;
    var s = Math.min(1, view.w / w, view.h / h), c = fit.toBoard([(e[0] + e[2]) / 2, (e[1] + e[3]) / 2]);
    w *= s; h *= s;
    c[0] = Math.max(view.x + w / 2, Math.min(view.x + view.w - w / 2, c[0]));
    c[1] = Math.max(view.y + h / 2, Math.min(view.y + view.h - h / 2, c[1]));
    return boxAt(c[0], c[1], w, h);
  }

  /** Розгорнути тіло на v (0 — скласти). Складене стає туди, де стояло; розгортку тим часом пересунули чи збільшили — разом із нею. */
  function putUnfold(it, v, view) {
    if (v && !unfolded(it)) {
      var fr = solidFrame(it), a = it.a;
      it.ua = [Math.min(a[0], a[2]), Math.min(a[1], a[3]), Math.max(a[0], a[2]), Math.max(a[1], a[3])];
      it.a = netBox(netEdges(it, it.k || 'cube', fr.fit.yaw, fr.fit.pitch), fr.fit, view);
      it.ua = it.ua.concat(it.a);
    }
    if (!v && it.ua) {
      var u = it.ua, n = it.a, kx = (n[2] - n[0]) / (u[6] - u[4]), ky = (n[3] - n[1]) / (u[7] - u[5]);
      it.a = [n[0] + (u[0] - u[4]) * kx, n[1] + (u[1] - u[5]) * ky, n[0] + (u[2] - u[4]) * kx, n[1] + (u[3] - u[5]) * ky].map(round);
      delete it.ua;
    }
    if (v) it.un = v; else delete it.un;
  }
  /** Скласти мовчки: на місці цього тіла зараз стане інше. */
  Board.fold = function (it) { putUnfold(it, 0); };
  Board.solidFrame = solidFrame;

  /** Повзунок під розгорткою: ліворуч — складене, праворуч — розгорнуте. px — піксель екрана. */
  function unfoldGrip(it, px) {
    var a = it.a, mid = (a[0] + a[2]) / 2, half = Math.min(110 * px, Math.abs(a[2] - a[0]) / 2), x0 = mid - half, x1 = mid + half;
    return { id: 'unf', x: x0 + (x1 - x0) * unfolded(it), y: Math.max(a[1], a[3]) + 26 * px, track: [x0, x1] };
  }

  var planeCache = Object.create(null);       // формула → готова функція; розбирати щоразу дорого
  var GRAPH_COLORS = ['#1358F5', '#E5484D', '#17B26A', '#F79009', '#7A5AF8', '#DB2777', '#0BA5EC', '#93370D', '#0E7A6D', '#4F6F12', '#475467'];

  /* Рядки площини: перший — it.ex кольором it.gc, решта — it.more. Немає ex (старі площини) — x²; порожній — самі осі.
     Рядок — { ex, c, n, op, rel, tu }: функція «n op ex» («y > x²») або, коли rel, — рівняння чи нерівність цілком
     («x² + y² = 9»): тоді весь запис — в ex. tu — як її повернуто (turn.js). */
  function graphFns(it) {
    return [{ ex: it.ex == null ? 'x^2' : it.ex, c: it.gc || GRAPH_COLORS[0], n: it.n, op: it.op, tu: it.tu }]
      .concat(Array.isArray(it.more) ? it.more : []).filter(function (f) { return f && f.ex; }).map(named).filter(function (f) { return f.ex; });
  }

  /* Назва й знак — окремо від формули; «y» і «=» не пишемо, вони й так такі. */
  function named(f) {
    var S = readRow(f.ex), n = S.n || f.n, op = S.op || f.op, r = { ex: S.ex, c: f.c };
    if (S.rel) { r.rel = 1; return r; }
    if (n && n !== 'y') r.n = String(n).slice(0, 8);
    if (op && op !== '=') r.op = op;
    else if (goodTurn(S.ex, f.tu)) r.tu = f.tu;
    return r;
  }
  /** Чи придатний поворот у рядка ex. Криву під кутом переписали на пряму — вже ні: у прямої кут — у самій формулі,
      окремо буває лише прямовисна. Рядок із параметром крутить сам параметр. */
  function goodTurn(ex, tu) {
    if (!window.Turn || !Turn.ok(tu)) return false;
    var f = tu[0] && fnOf(ex), L = f && Turn.line(f);
    return !tu[0] || (!!f && (!L || (tu[0] === 90 && L.k === 0)));
  }
  /** Набране в рядку → { n, op, ex } або { ex, rel }. Рядки питають по кілька разів на кадр, а розбирати досить раз. */
  function readRow(ex) {
    return once('row|' + ex, function () {
      var S = window.Plot ? Plot.split(ex) : { ex: String(ex) };
      return window.Plot && Plot.parts(S.ex).length > 1 ? { ex: S.ex, rel: 1 } : S;
    });
  }
  function moved(f) { return !!f.tu && Turn.moved(f); }
  /** Рядки, намальовані так, як записані: повернута крива — вже не функція й не умова, вона лише малюнок. */
  function standing(it) { return liveFns(it).filter(function (f) { return !moved(f); }); }
  /** Лише функції: те, що має значення при кожному x, — по них котять точку, шукають нулі й асимптоти. */
  function curvesOf(it) { return standing(it).filter(function (f) { return !f.rel; }); }
  /** Чи рядки — одна система: є нерівність або рівняння, і розглядають їх разом (it.sys). */
  function isSystem(it) {
    var fns = standing(it);
    return it.sys !== 0 && fns.length > 1 && fns.some(function (f) { return f.op || f.rel; });
  }
  /** Модель площини для PlaneSys: нерівності, системи, ОДЗ, рівень. Звичайному графіку (й старій сторінці без того файлу) — null. */
  function planeSys(it, always) {
    var fns = standing(it), need = always || it.odz || typeof it.lev === 'number' || fns.some(function (f) { return f.op || f.rel; });
    return window.PlaneSys && need ? PlaneSys.of(fns, axisLetter(it), it.sys !== 0) : null;
  }
  /** Літера функції без «(x)» і номера. */
  function fnLetter(n) { return String(n || 'y').charAt(0); }
  /** Похідна: у «y» — f ′, у решти — своя літера. */
  function primeOf(f) { return (f && f.n ? f.n.replace('(x)', '') : 'f') + ' ′'; }
  /** Як зветься вертикальна вісь: у рівнянні з x і a — a; усі функції — «a», то й вісь a; f(x), g(x) чи різні — y. */
  function axisLetter(it) {
    var all = graphFns(it).filter(function (f) { return !moved(f); }), fns = all.filter(function (f) { return !f.rel; });      // записи з літерами: параметр і вибирають з огляду на вісь
    var names = fns.length ? fns.map(function (f) { return f.n || 'y'; }) : [it.n || 'y'];
    var same = names.every(function (n) { return n.indexOf('(') < 0 && fnLetter(n) === fnLetter(names[0]); });
    return (window.PlaneSys && PlaneSys.letter(all)) || (same ? fnLetter(names[0]) : 'y');
  }

  /* ---------- Параметр (params.js): it.pv = { a: 3 } — числа, it.pl — літера, яку ведуть ---------- */

  /** Літери в рядках площини, які веде повзунок. */
  function lettersOf(it) {
    var fns = graphFns(it), up = axisLetter(it);
    return window.Params ? once(['lets', up].concat(fns.map(function (f) { return f.ex + '|' + (f.n || '') + (f.rel || ''); })).join('\n'), function () { return Params.letters(fns, up); }) : [];
  }
  /** Число літери l; ще не обрали (чи в базі сміття) — таке, де розвʼязків найбільше. */
  function valueOf(it, l) {
    var v = Object(it.pv)[l];
    return typeof v === 'number' && isFinite(v) ? v : Params.start(countsOf(it, l, function () { return 1; }));
  }
  /** Скільки розвʼязків за кожного l; of — числа решти літер. */
  function countsOf(it, l, of) {
    var env = {};
    lettersOf(it).forEach(function (k) { if (k !== l) env[k] = of(it, k); });
    var eq = Params.equation(graphFns(it));
    return eq ? Params.counts(Params.put(eq, env), l) : [];
  }
  function envOf(it) { return lettersOf(it).reduce(function (env, l) { env[l] = valueOf(it, l); return env; }, {}); }

  /** Рядки, якими їх малювати: замість параметрів — уже числа. */
  function liveFns(it) {
    var fns = graphFns(it);
    if (lettersOf(it).length) {
      var env = envOf(it), key = JSON.stringify(env);
      fns.forEach(function (f) { f.ex = once('put|' + key + f.ex, function () { return Params.put(f.ex, env); }); });
    }
    return fns;
  }

  /** Рядки з літерою l — лише функції: { i — номер, ex — запис, c — колір, at — центр пучка або null }. */
  function rowsWith(it, l) {
    if (!l) return [];
    var env = envOf(it);
    return graphFns(it).map(function (f, i) { return { i: i, ex: f.ex, c: f.c, own: !f.rel && Params.letters([f], '').indexOf(l) >= 0 }; })
      .filter(function (r) { return r.own; }).map(function (r) { r.at = Params.centre(r.ex, l, env); return r; });
  }
  /** Літера, яку ведуть: обрана, а ні — та, що крутить пряму, інакше — перша. */
  function ledLetter(it) {
    var all = lettersOf(it);
    return all.indexOf(it.pl) >= 0 ? it.pl : all.filter(function (l) { return rowsWith(it, l).some(function (r) { return r.at; }); })[0] || all[0];
  }

  /** Для панелі: [{ l — літера, v — число, led — чи її ведуть, counts — скільки розвʼязків за кожного числа }]. */
  Board.params = function (it) {
    var led = ledLetter(it);
    return lettersOf(it).map(function (l) { return { l: l, v: valueOf(it, l), led: l === led, counts: countsOf(it, l, valueOf) }; });
  };
  function setValue(it, l, v) {
    it.pv = Object.assign({}, it.pv);
    it.pv[l] = v;
  }

  /** Пучки площини: блідо видно решту прямих і центр, доки не вимкнуть (it.fam). */
  function pencilsOf(it) { return rowsWith(it, ledLetter(it)).filter(function (r) { return r.at; }); }
  Board.hasPencil = function (it) { return pencilsOf(it).length > 0; };
  function familyOf(it) { return it.fam === 0 ? [] : pencilsOf(it); }
  function drawFamily(ctx, it, m) {
    var l = ledLetter(it), env = envOf(it);
    ctx.save();
    ctx.globalAlpha = 0.22;
    familyOf(it).forEach(function (r) {
      for (var v = -6; v <= 6; v++) {
        var at = Object.assign({}, env), f;
        at[l] = v;
        f = Math.abs(v - env[l]) > 0.05 && fnOf(Params.put(r.ex, at));
        if (f) drawCurve(ctx, it, m, f, r.c, { w: Math.max(1, (it.w || 2) * 0.5, 1.2 * (m.px || 1)) });
      }
    });
    ctx.restore();
  }

  /** Рядок із літерою, за який узялись у w (не далі reach пікселів): його номер; жодного — −1. */
  function familyUnder(it, w, px, reach) {
    var m = planeMap(it), live = liveFns(it);
    return rowsWith(it, ledLetter(it)).reduce(function (best, r) {
      var f = fnOf(live[r.i].ex), near = f && nearOnCurve(f, m, w.x, w.y, px);
      return near && near.d <= Math.min(reach, best.d) ? { i: r.i, d: near.d } : best;
    }, { i: -1, d: Infinity }).i;
  }
  /** Маркер, за який ведуть літеру: на самій лінії, ближче до краю рамки. */
  function familyHandle(it, m) {
    var r = rowsWith(it, ledLetter(it))[0], f = r && fnOf(liveFns(it)[r.i].ex), W = m.win;
    var x = f ? farthest(f, W, r.at ? r.at[0] : (W.xa + W.xb) / 2) : null;
    return x == null ? [] : [{ id: 'pv', x: m.sx(x), y: m.sy(f(x)) }];
  }
  /** Найдальше від mid місце, де крива ще в рамці й не при самому краї; немає — null. */
  function farthest(f, W, mid) {
    var best = null, edge = (W.yb - W.ya) * 0.05;
    for (var i = 2; i <= 58; i++) {
      var x = W.xa + (W.xb - W.xa) * i / 60, y = f(x);
      if (y > W.ya + edge && y < W.yb - edge && (best == null || Math.abs(x - mid) >= Math.abs(best - mid))) best = x;
    }
    return best;
  }
  /** Лінію rz.row ведуть до w: літера — така, щоб лінія йшла крізь мишу; липне до межі й до цілого (free — ні). */
  function leadFamily(it, rz, w, px, free) {
    var m = planeMap(it), l = ledLetter(it), rows = rowsWith(it, l), r = rows.filter(function (q) { return q.i === rz.row; })[0] || rows[0];
    var env = envOf(it), x = m.mx(w.x), y = m.my(w.y), v = Params.lead(r.ex, l, env, x, y);
    /** На скільки пікселів лінія за числа c розминеться з мишею. */
    function off(c) {
      var f = fnOf(Params.put(r.ex, Object.assign({}, env, pair(l, c)))), k = f ? Plot.slopeAt(f, x) * m.ky / m.kx : NaN;
      return f ? Math.abs(f(x) - y) * m.ky / px / Math.hypot(1, k) : Infinity;
    }
    var stops = free ? [] : Params.stops(countsOf(it, l, valueOf)).concat(Math.floor(v), Math.ceil(v)).filter(function (c) { return off(c) <= 6; });
    stops.sort(function (p, q) { return off(p) - off(q); });
    setValue(it, l, stops.length ? stops[0] : Math.round(v * 100) / 100);
  }
  function pair(l, v) { var o = {}; o[l] = v; return o; }

  Board.graphFns = graphFns;
  Board.graphRow = named;
  /** Прямовисна пряма — «x = 2»; решті рядків — порожньо, вони й так записані формулою. */
  Board.uprightText = function (f) { return moved(f) && Turn.line(fnOf(f.ex)) ? 'x = ' + exactNum(f.tu[1]) : ''; };
  Board.standing = standing;
  Board.axisLetter = axisLetter;
  Board.system = function (it) { return planeSys(it, true); };
  Board.GRAPH_COLORS = GRAPH_COLORS;
  Board.planeMap = planeMap;
  /** Звичайні криві площини: [{ ex, n — назва, c, f — функція }], без нерівностей і повернутих. */
  Board.plainCurves = function (it) {
    return curvesOf(it).map(function (g) { return { ex: g.ex, n: g.n || axisLetter(it), c: g.c, f: fnOf(g.ex), op: g.op }; }).filter(function (g) { return g.f && !g.op; });
  };

  /** Перша функція площини — для похідної, площі й двох точок; повернута — вже ні. */
  function planeFn(it) { var g = liveFns(it)[0]; return g && !moved(g) ? fnOf(g.ex) : null; }

  function fnOf(src) {
    if (planeCache[src] !== undefined) return planeCache[src];
    var r = (window.Plot && Plot.compile) ? Plot.compile(src) : { f: null };
    planeCache[src] = r.f;
    return r.f;
  }

  /** Межі математичного вікна з розумними запасними. */
  function planeWin(it) {
    var xa = typeof it.xa === 'number' ? it.xa : -5;
    var xb = typeof it.xb === 'number' ? it.xb : 5;
    var ya = typeof it.ya === 'number' ? it.ya : -3;
    var yb = typeof it.yb === 'number' ? it.yb : 7;
    if (!(xb > xa)) { xa = -5; xb = 5; }
    if (!(yb > ya)) { ya = -3; yb = 7; }
    return { xa: xa, xb: xb, ya: ya, yb: yb };
  }

  /** Перетворення «математика → екран» і назад. */
  function planeMap(it) {
    var x1 = Math.min(it.a[0], it.a[2]), x2 = Math.max(it.a[0], it.a[2]);
    var y1 = Math.min(it.a[1], it.a[3]), y2 = Math.max(it.a[1], it.a[3]);
    var w = planeWin(it);
    var kx = (x2 - x1) / (w.xb - w.xa);
    var ky = (y2 - y1) / (w.yb - w.ya);
    return {
      x1: x1, y1: y1, x2: x2, y2: y2, win: w, kx: kx, ky: ky,
      sx: function (mx) { return x1 + (mx - w.xa) * kx; },
      sy: function (my) { return y2 - (my - w.ya) * ky; },
      mx: function (px) { return w.xa + (px - x1) / kx; },
      my: function (py) { return w.ya + (y2 - py) / ky; }
    };
  }

  /**
   * Розмір написів на площині. Іде за рамкою (розтягнули — виросли), а на
   * екрані не дрібніший за 14 px, хоч як віддалили дошку: 22.12 на скрині
   * Микити числа були заввишки чотири пікселі. На мініатюрі слайда —
   * не більший за шістнадцяту частину рамки.
   */
  function planeFont(it, m, scale) {
    var w = m.x2 - m.x1, h = m.y2 - m.y1;
    return Math.max(10, (it.w || 2) * 4.5, Math.min(w / 30, h / 22), Math.min(14 / scale, w / 16, h / 13));
  }

  /** Через скільки поділок підписувати, щоб на число було щонайменше need: 1, 2, 5, 10, 20… */
  function everyNth(px, need) {
    for (var ten = 1; ten < 1e4; ten *= 10) {
      for (var i = 0, k = [1, 2, 5]; i < 3; i++) if (px * ten * k[i] >= need) return ten * k[i];
    }
    return 1e4;
  }

  /** Крок сітки: круглий і такий, щоб поділок було приблизно 5–10. */
  function niceStep(span) {
    var raw = span / 10;
    var pow = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));

    /* Округлення обовʼязкове: 0.35/0.1 у числах із комою дорівнює
       3.4999999999999996, і порівняння з 3.5 падає не в ту гілку. Через це
       на діапазоні 3.5 виходило вісімнадцять поділок замість семи. */
    var n = Math.round((raw / pow) * 1e6) / 1e6;
    var mult = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    var step = mult * pow;

    /* Крок мусить бути додатним скінченним числом. На виродженому діапазоні
       — нульовому, відʼємному чи нескінченному — звідси виходили 0, NaN або
       Infinity, і сітка бралася малюватися невідомо чим. */
    return (isFinite(step) && step > 0) ? step : 1;
  }

  /* Значення поділок сітки — готовим списком, а не циклом по числах.

     Цикл виду «поки k·крок ≤ межі» тримається на арифметиці з комою, і
     дивне число в кроці робить його поведінку непередбачуваною. Тут
     кількість рахується наперед і обмежена: гірше, ніж рідша сітка, з
     цього вийти не може. */
  function gridTicks(from, to, step) {
    var out = [];
    if (!(isFinite(from) && isFinite(to) && isFinite(step) && step > 0 && to > from)) return out;

    var total = Math.floor((to - from) / step) + 2;
    if (!(total > 0) || total > 2000) return out;     // такої сітки все одно не видно

    var k0 = Math.ceil(from / step);
    for (var i = 0; i < total; i++) {
      var k = k0 + i;
      var v = k * step;
      if (v > to + 1e-9) break;
      out.push({ k: k, v: v });
    }
    return out;
  }

  /** Де крива видна в рамці: x — які x самої функції туди потрапляють, go — куди стає її точка, has — чи точку видно. */
  function curveFrame(tu, W) {
    return tu ? Turn.frame(tu, W) : {
      x: [W.xa, W.xb], go: function (x, y) { return [x, y]; }, has: function (x, y) { return y >= W.ya && y <= W.yb; }
    };
  }

  /* Крива в межах рамки. Де вона виходить за край — доводимо рівно до краю
     (діленням навпіл); де між двома точками стрибок, якого функція насправді
     не проходить (1/x, tg x), — розриваємо. */
  /* look: { dash, w } — пунктир і товщина, якщо не звичайні; tu — поворот; path — куди скласти намальоване (підписи його обходять). */
  function drawCurve(ctx, it, m, f, color, look) {
    look = Object.assign({ path: [] }, look);
    var W = m.win, span = W.yb - W.ya, F = curveFrame(look.tu, W), X = F.x;
    /* На екрані — точка на кожні півтора пікселя: на віддалених осях синус
       інакше перетворюється на випадкову ламану. А в стару копію уроку
       (bake) крива їде окремими відрізками, тож там їх не більше 240:
       зайва тисяча — це зайва тисяча рядків у знімку уроку. */
    var bake = ctx.bake === true;
    var steps = Math.round((X[1] - X[0]) * m.kx / (bake ? 2 : 1.5 * (m.px || 1)));
    steps = Math.max(120, Math.min(bake ? 240 : 1500, steps));
    function edge(xin, xout) {
      for (var k = 0; k < 30; k++) { var c = (xin + xout) / 2; if (F.has(c, f(c))) xin = c; else xout = c; }
      return xin;
    }
    // стрибок лишається стрибком, хоч як близько підійти; крута крива — ні
    function torn(x0, y0, x1, y1) {
      var gap = Math.abs(y1 - y0);
      if (gap < span * 0.02) return false;
      for (var k = 0; k < 12; k++) {
        var c = (x0 + x1) / 2, yc = f(c);
        if (isNaN(yc)) return true;
        if (Math.abs(yc - y0) > Math.abs(y1 - yc)) { x1 = c; y1 = yc; } else { x0 = c; y0 = yc; }
      }
      return Math.abs(y1 - y0) > gap / 2;
    }
    var path = look.path;
    function to(x, y, line) {
      var p = F.go(x, y);
      if (!line) path.push([]);
      path[path.length - 1].push(p);
      ctx[line ? 'lineTo' : 'moveTo'](m.sx(p[0]), m.sy(p[1]));
    }
    ctx.save();
    ctx.strokeStyle = color;
    var unit = m.px || 1;                      // віддалили дошку — лінії на екрані не тоншають до волосини
    ctx.lineWidth = look.w || Math.max(2, (it.w || 2) * 1.15, 2.4 * unit);
    if (look.dash) ctx.setLineDash(look.dash.map(function (d) { return d * Math.max(1, unit); }));
    ctx.beginPath();
    var px = null, py = NaN;
    for (var q = 0; q <= steps; q++) {
      var x = X[0] + (X[1] - X[0]) * q / steps, y = f(x), was = F.has(px, py), now = F.has(x, y);
      if (was && now) {
        to(x, y, !torn(px, py, x, y));
      } else if (now) {
        var ein = px === null ? x : edge(x, px);
        to(ein, f(ein), false); to(x, y, true);
      } else if (was) {
        var eout = edge(px, x);
        to(eout, f(eout), true);
      }
      px = x; py = y;
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Формула для підпису — як її пишуть від руки: x², √(x + 1), log_{2} x. */
  function prettyEx(ex) {
    return once('show|' + ex, function () { var tree = Plot.expr(ex).tree; return tree ? Plot.show(tree) : String(ex); });
  }

  function num2(v, k) { k = k || 100; return String(Math.round(v * k) / k).replace('.', ',').replace('-', '−'); }

  /* Перетини, нулі й асимптоти шукаються перебором у тисячі точок — рахуємо
     раз на формулу й вікно, а не щокадру. */
  var graphMemo = Object.create(null), memoN = 0;
  function once(key, make) {
    if (graphMemo[key] === undefined) {
      if (++memoN > 200) { graphMemo = Object.create(null); memoN = 1; }
      graphMemo[key] = make();
    }
    return graphMemo[key];
  }

  /* Знайдене числом — точним записом, якщо він простий: 2; −0,5; 1/3; π/2; √2.
     near — чи довелось округлити (тоді в підписі «≈», а не «=»). */
  function tidyNum(v) {
    if (Math.abs(v - Math.round(v * 100) / 100) < 1e-7) return { s: num2(v) };
    var p = Math.round(v / Math.PI * 24) / 24;
    if (Math.abs(v / Math.PI - p) < 1e-8) return { s: piLabel(p * Math.PI) };
    for (var d = 3; d <= 12; d++) {
      var n = Math.round(v * d);
      if (Math.abs(v * d - n) < 1e-7) return { s: num2(n) + '/' + d };
    }
    var root = rootLabel(v);
    return root ? { s: root } : { s: num2(v), near: true };
  }

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }

  /** (p ± √D)/d — скорочено й так, як пишуть: 2 − 2√2, (√5 − 1)/2. s — знак перед коренем. */
  function surdText(p, s, D, d) {
    var k = Math.floor(Math.sqrt(D));
    while (D % (k * k)) k--;                                       // найбільший квадрат — з-під кореня
    var n = D / (k * k), g = gcd(gcd(p, k), d), minus = s < 0;
    p /= g; k /= g; d /= g;
    var top = plusRoot(p, minus, (k === 1 ? '' : k) + '√' + n);
    return d === 1 ? top : (p ? '(' + top + ')' : top) + '/' + d;
  }
  /** Число p разом із коренем: −√2; √5 − 1; 2 − 2√2. */
  function plusRoot(p, minus, root) {
    if (!p) return (minus ? '−' : '') + root;
    return p < 0 && !minus ? root + ' − ' + -p : num2(p) + (minus ? ' − ' : ' + ') + root;
  }
  /** Чи v — корінь квадратного рівняння з невеликими цілими коефіцієнтами: тоді його точний запис, інакше — порожньо. */
  function surdOf(v) {
    for (var a = 1; a <= 12; a++) {
      for (var b = -60; b <= 60; b++) {
        var D = b * b + 4 * a * Math.round((a * v + b) * v), s = 2 * a * v + b < 0 ? -1 : 1;
        if (D > 0 && D <= 1000 && Math.abs((s * Math.sqrt(D) - b) / (2 * a) - v) < 1e-9) return surdText(-b, s, D, 2 * a);
      }
    }
    return '';
  }
  /** Число, як його пишуть у відповіді: −7/8; 2 − 2√2; а не таке — k-ті частки: −0,83. */
  function exactNum(v, k) {
    var t = tidyNum(v), f = t.near && toFraction(v, 60);
    return !t.near ? t.s : f ? num2(f.n) + '/' + f.d : surdOf(v) || num2(v, k);
  }
  Board.num = exactNum;

  /** Число K перед x: одиницю не пишуть; після дробу — пропуск, щоб x не потрапив у знаменник. */
  function factor(K) { return K.s === '1' ? '' : /\//.test(K.s) ? K.s + ' ' : K.s; }

  /** Рівняння прямої y = kx + b, як його пишуть; y — літера вертикальної осі. */
  function lineEq(k, b, y) {
    var K = tidyNum(Math.abs(k)), B = tidyNum(Math.abs(b)), head = y + (K.near || B.near ? ' ≈ ' : ' = ');
    if (!k) return head + (b < 0 ? '−' : '') + B.s;
    return head + (k < 0 ? '−' : '') + factor(K) + 'x' + (B.s === '0' ? '' : (b < 0 ? ' − ' : ' + ') + B.s);
  }

  /** Асимптоти кожної функції площини, з підписами. */
  function asymptotesOf(it) {
    var W = planeWin(it), y = axisLetter(it);
    return curvesOf(it).map(function (g) {
      var f = fnOf(g.ex);
      var A = f ? once(['asy', g.ex, W.xa, W.xb].join('\n'), function () { return Plot.asymptotes(f, W.xa, W.xb); }) : { x: [], lines: [] };
      return {
        ex: g.ex, c: g.c,
        x: A.x.map(function (v) { var t = tidyNum(v); return { x: v, s: 'x ' + (t.near ? '≈ ' : '= ') + t.s }; }),
        lines: A.lines.map(function (l) { return { k: l.k, b: l.b, at: l.at, s: lineEq(l.k, l.b, y) }; })
      };
    });
  }

  /** Перелік для панелі: v — вертикальні, h — горизонтальні, o — похилі. */
  Board.asymptotes = function (it) {
    function s(a) { return a.s; }
    return asymptotesOf(it).map(function (A) {
      return { ex: A.ex, c: A.c, v: A.x.map(s),
        h: A.lines.filter(function (l) { return !l.k; }).map(s), o: A.lines.filter(function (l) { return l.k; }).map(s) };
    });
  };

  /* Асимптоти — тонким пунктиром кольору своєї кривої, кожна з рівнянням. */
  function drawAsymptotes(ctx, it, m, fsz) {
    var W = m.win, look = { dash: [5, 5], w: Math.max(1.2, (it.w || 2) * 0.6, 1.4 * (m.px || 1)) };
    function label(s, x, y, align, base) {
      ctx.textAlign = align; ctx.textBaseline = base;
      Text.put(ctx, s, x, y, HALO);
    }
    var off = 0.35 * fsz;                                          // підписи вертикальних — рядок на кожну функцію
    ctx.save();
    asymptotesOf(it).forEach(function (A) {
      ctx.strokeStyle = A.c; ctx.lineWidth = look.w; ctx.setLineDash(look.dash.map(function (d) { return d * Math.max(1, m.px || 1); }));
      A.x.forEach(function (v) {
        ctx.beginPath(); ctx.moveTo(m.sx(v.x), m.y1); ctx.lineTo(m.sx(v.x), m.y2); ctx.stroke();
      });
      A.lines.forEach(function (l) { drawCurve(ctx, it, m, function (x) { return l.k * x + l.b; }, A.c, look); });

      ctx.setLineDash([]); ctx.strokeStyle = '#fff'; ctx.lineWidth = fsz * 0.28; ctx.fillStyle = A.c;
      // підпис — там, де немає самої кривої, інакше вона його перекреслює
      var f = fnOf(A.ex), high = fsz;
      A.x.forEach(function (v) {
        var b = Text.size(ctx, v.s), d = (W.xb - W.xa) / 1000, upR = f(v.x + d) > W.yb, upL = f(v.x - d) > W.yb;       // куди злітає крива обабіч
        var fits = m.sx(v.x) + b.w + fsz < m.x2;
        high = Math.max(high, b.up + b.down);
        var low = upR && upL, right = fits && (low || !upR);
        label(v.s, m.sx(v.x) + (right ? 0.35 : -0.35) * fsz, low ? m.y2 - off : m.y1 + off, right ? 'left' : 'right', low ? 'bottom' : 'top');
      });
      off += high + 0.25 * fsz;
      A.lines.forEach(function (l) {
        // видима частина прямої; підпис — біля того краю, де графік до неї наближається
        var xs = l.k ? [(W.ya - l.b) / l.k, (W.yb - l.b) / l.k].sort(function (p, q) { return p - q; }) : [W.xa, W.xb];
        var lo = Math.max(W.xa, xs[0]), hi = Math.min(W.xb, xs[1]);
        if (!(hi > lo) || (!l.k && (l.b < W.ya || l.b > W.yb))) return;
        var left = l.at === '-', x = left ? lo + (hi - lo) * 0.08 : hi - (hi - lo) * 0.08;
        var above = f(x) > l.k * x + l.b;                            // крива над прямою — підпис під нею
        if (!l.k) return label(l.s, m.sx(x), m.sy(l.b) + (above ? 0.3 : -0.3) * fsz, left ? 'left' : 'right', above ? 'top' : 'bottom');
        // похила: над зростаючою — це ліворуч від неї, під нею — праворуч; для спадної навпаки
        var right = above === (l.k > 0), w = Text.size(ctx, l.s).w + fsz;
        x = right ? Math.min(x, m.mx(m.x2 - w)) : Math.max(x, m.mx(m.x1 + w));
        label(l.s, m.sx(x) + (right ? 0.6 : -0.6) * fsz, m.sy(l.k * x + l.b), right ? 'left' : 'right', 'middle');
      });
    });
    ctx.restore();
  }

  function crossings(a, b, W) {
    return once(['cross', a, b, W.xa, W.xb, W.ya, W.yb].join('\n'), function () {
      var f = fnOf(a), g = b === '' ? function () { return 0; } : fnOf(b), by = (W.xb - W.xa) / 100;
      // шукаємо трохи ширше за рамку: точку на самому краю пошуку Plot.roots не дає, а на краю рамки вона є
      return !f || !g ? [] : Plot.roots(function (x) { return f(x) - g(x); }, W.xa - by, W.xb + by)
        .filter(function (r) { return r.kind === 'root'; })
        .map(function (r) { return { x: r.x, y: b === '' ? 0 : f(r.x) }; })
        .filter(function (p) { return p.x >= W.xa - 1e-9 && p.x <= W.xb + 1e-9 && p.y >= W.ya && p.y <= W.yb; }).slice(0, 12);
    });
  }

  /** Спільні точки рядків p і q, хоч як їх повернуто: ідемо вздовж p і дивимось, з якого вона боку від q. */
  function meetings(p, q, W) {
    if (!moved(p) && !moved(q)) return crossings(p.ex, q.ex, W);
    return once(['meet', p.ex, p.tu, q.ex, q.tu, W.xa, W.xb, W.ya, W.yb].join('\n'), function () {
      var f = fnOf(p.ex), g = fnOf(q.ex), F = curveFrame(p.tu, W), back = Turn.back(q.tu || [0, 0, 0]);
      if (!f || !g) return [];
      return Plot.roots(function (x) { var P = F.go(x, f(x)), Q = back(P[0], P[1]); return Q[1] - g(Q[0]); }, F.x[0], F.x[1])
        .filter(function (r) { return r.kind === 'root' && F.has(r.x, f(r.x)); }).slice(0, 12)
        .map(function (r) { var P = F.go(r.x, f(r.x)); return { x: P[0], y: P[1] }; });
    });
  }
  /* Осі — як рядки графіка: вісь y — повернута на 90° вісь x. */
  var AXES = [{ ex: '0' }, { ex: '0', tu: [90, 0, 0] }];

  /** Чи видно криву при цьому x: значення є, і воно в рамці. */
  function inFrame(f, W, x) { var y = f(x); return x >= W.xa && x <= W.xb && y >= W.ya - 1e-9 && y <= W.yb + 1e-9; }

  /** Де крива виходить на осі: нулі й точка на осі y. */
  function onAxes(g, W) {
    if (moved(g)) return [].concat.apply([], AXES.map(function (axis) { return meetings(g, axis, W); }));
    var f = fnOf(g.ex), zeros = crossings(g.ex, '', W);
    return f && inFrame(f, W, 0) ? zeros.concat({ x: 0, y: f(0) }) : zeros;
  }

  function overlaps(p, q) { return p.x1 < q.x2 && p.x2 > q.x1 && p.y1 < q.y2 && p.y2 > q.y1; }

  /** Чи заходить крива f у прямокутник b (координати дошки). */
  function curveMeets(f, m, b) {
    for (var i = 0, was = null; i <= 16; i++) {
      var y = m.sy(f(m.mx(b.x1 + (b.x2 - b.x1) * i / 16))), side = y < b.y1 ? -1 : y > b.y2 ? 1 : y === y ? 0 : null;
      if (side === 0 || (side && was === -side)) return true;
      was = side;
    }
    return false;
  }

  // де може стати підпис точки (праворуч чи ліворуч, вище чи нижче): спершу впритул, тоді — через рядок
  var SPOTS = [[1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1.3], [0, 1.3], [1, -2.6], [1, 2.6], [-1, -2.6], [-1, 2.6]];

  /** Наскільки напис b заважає: вилазить за рамку, лягає на інший напис, на криву (функції й лінії m.lines), на числа осей. */
  function crowding(it, m, fsz, b) {
    var box = { xa: m.mx(b.x1), xb: m.mx(b.x2), ya: m.my(b.y2), yb: m.my(b.y1) };
    var numbers = it.nums === 0 ? [] : [{ x1: m.x1, x2: m.x2, y1: m.sy(0), y2: m.sy(0) + fsz * 1.4 }, { x1: m.sx(0) - fsz * 2, x2: m.sx(0), y1: m.y1, y2: m.y2 }];
    function on(list) { return list.filter(function (t) { return overlaps(t, b); }).length; }
    return 8 * (b.x1 < m.x1 || b.x2 > m.x2 || b.y1 < m.y1 || b.y2 > m.y2) + 4 * on(m.labels) + on(numbers) +
      2 * curvesOf(it).filter(function (g) { var f = fnOf(g.ex); return f && curveMeets(f, m, b); }).length +
      2 * (m.lines || []).filter(function (pts) { return PlaneSys.meets(pts, box); }).length;
  }

  /* Напис на площині — там, де він нічого не закриє. at(w, h) — де може стати: [[лівий край, середина], …], бажаніші — перші.
     */
  function putLabel(ctx, it, m, fsz, s, ink, at) {
    m.labels = m.labels || [];
    ctx.save();
    ctx.font = '700 ' + fsz + 'px Manrope, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = ink; ctx.strokeStyle = '#fff'; ctx.lineWidth = fsz * 0.28;      // світла обводка: читається й поверх сітки
    var size = Text.size(ctx, s), h = Math.max(fsz * 0.6, (size.up + size.down) / 2);
    var best = at(size.w, h).map(function (p) {
      var b = { s: s, x1: p[0], x2: p[0] + size.w, y1: p[1] - h, y2: p[1] + h };
      b.cost = crowding(it, m, fsz, b);
      return b;
    }).sort(function (a, b) { return a.cost - b.cost; })[0];
    m.labels.push(best);
    Text.put(ctx, s, best.x1, best.y1 + h, HALO);
    ctx.restore();
  }

  /** Підпис біля точки (x, y) графіка; той самий удруге (дві криві перетнулись на осі) не ставимо. */
  function labelPoint(ctx, it, m, fsz, x, y, s) {
    var px = m.sx(x), py = m.sy(y), gap = fsz * 0.8;
    if (m.labels && m.labels.some(function (t) { return t.s === s; })) return;
    putLabel(ctx, it, m, fsz, s, '#17163A', function (w, h) {
      return SPOTS.map(function (at) { return [px - w / 2 + at[0] * (gap + w / 2), py + at[1] * (gap + h - fsz * 0.6)]; });
    });
  }

  /** Чим PlaneSys підписує площину: числа — точні, коли вони такі; loose — рівень просто округлили, тоді й корені десяткові. */
  function planeKit(ctx, it, m, fsz) {
    var W = m.win, kx = digitsOf(W.xb - W.xa), ky = digitsOf(W.yb - W.ya);
    return {
      x: function (v, loose) { return loose ? num2(v, kx) : exactNum(v, kx); },
      y: function (v) { return exactNum(v, ky); },
      loose: function (p) { return p !== Math.round(p) && Math.abs(p * ky - Math.round(p * ky)) < 1e-9; },
      label: function (x, y, s) { labelPoint(ctx, it, m, fsz, x, y, s); },
      say: function (s, y) {                                       // рядок над лінією чи під нею, з лівого краю чи з правого
        putLabel(ctx, it, m, fsz, s, '#0B6B3A', function (w, h) {
          var l = m.x1 + fsz * 0.6, r = m.x2 - fsz * 0.6 - w, off = h + fsz * 0.35;
          return [[l, y - off], [r, y - off], [l, y + off], [r, y + off]];
        });
      }
    };
  }
  /** Частина малюнка від PlaneSys: back — під сіткою, front — над осями. */
  function drawSystem(part, ctx, it, m, fsz) {
    var M = planeSys(it);
    if (M) PlaneSys[part](ctx, it, m, M, standing(it), planeKit(ctx, it, m, fsz));
  }
  /** Звичайні функції — самі; рівняння, нерівності й усе в системі малює PlaneSys (старій сторінці без нього — хоча б межа). */
  function drawCurves(ctx, it, m) {
    var M = planeSys(it);
    drawFamily(ctx, it, m);
    curvesOf(it).forEach(function (g) { var f = fnOf(g.ex); if (f && !(M && (M.on || g.op))) drawCurve(ctx, it, m, f, g.c); });
    m.lines = m.lines || [];
    graphFns(it).filter(moved).forEach(function (g) { var f = fnOf(g.ex); if (f) drawCurve(ctx, it, m, f, g.c, { tu: g.tu, path: m.lines }); });
  }

  /* ---------- Поворот (turn.js): it.turn — увімкнено, it.ti — рядок, який крутять ---------- */

  /** Що на площині крутиться: [{ i — номер рядка, g — рядок, c — колір, f — функція, t — Turn.of }]. У системі — нічого. */
  function turnables(it) {
    if (!window.Turn || isSystem(it)) return [];
    return graphFns(it).map(function (g, i) {
      var f = g.rel ? null : fnOf(g.ex), t = Turn.of(g, f, planeWin(it));
      return t && { i: i, g: g, c: g.c, f: f, t: t };
    }).filter(Boolean);
  }
  /** Те саме, коли поворот на площині увімкнено. */
  function turned(it) { return it.turn ? turnables(it) : []; }
  /** Яку крутять: обрану, а як її немає — першу. */
  function turning(it) {
    var all = turned(it);
    return all.filter(function (q) { return q.i === it.ti; })[0] || all[0] || null;
  }
  /** Для панелі: рядок i, line — чи пряма, deg — кут нахилу прямої або поворот кривої, note — «k = tg 60° = √3». */
  Board.turnables = function (it) {
    return turnables(it).map(function (q) { return { i: q.i, line: q.t.line, deg: q.t.deg, note: Turn.note(q.t, q.f, exactNum) }; });
  };

  /** Змінити рядок i: r — його нові поля. */
  function putRow(it, i, r) {
    var fns = graphFns(it);
    Object.assign(fns[i], r);
    putRows(it, fns);
  }

  function drawTurns(ctx, it, m, fsz) {
    var on = turning(it);
    if (on) Turn.draw(ctx, m, turned(it).map(function (q) { return Object.assign(q, { on: q.i === on.i }); }), {
      fsz: fsz, w: Math.max(1.4, (it.w || 2) * 0.6, 1.4 * (m.px || 1)),
      curve: function (f, c, look) { drawCurve(ctx, it, m, f, c, look); },
      label: function (s, c, at) { putLabel(ctx, it, m, fsz, s, c, at); }
    });
  }

  /** Увімкнути поворот: 45° має й виглядати на 45°, тож одиниці по осях стають однаковими. */
  Board.turnStart = function (it) {
    var m = planeMap(it), even = Math.abs(m.kx - m.ky) < m.kx * 0.01;
    return Object.assign({ turn: 1 }, even ? {} : Object.assign(widened(m.win, it.a), { tw: m.win }));
  };
  /** Вимкнути: вікно, яке для кутів розсунули, — як було. */
  Board.turnStop = function (it) {
    var was = it.tw, wide = was && widened(was, it.a), same = wide && Object.keys(was).every(function (k) { return wide[k] === it[k]; });       // масштаб міняли руками — лишається той
    return Object.assign({ turn: 0, tw: null }, same ? was : {});
  };

  /** Напрям від центра повороту до w у градусах; над самим центром напряму немає — null. */
  function bearing(it, q, w, px) {
    var m = planeMap(it), dx = w.x - m.sx(q.t.at[0]), dy = m.sy(q.t.at[1]) - w.y;
    return Math.hypot(dx, dy) < 8 * px ? null : Math.atan2(dy / m.ky, dx / m.kx) * 180 / Math.PI;
  }

  /** Повели маркер повороту чи саму криву до w: на цілі градуси, free — на десяті. rz — що було, коли взялись. */
  function turnTo(it, rz, w, px, free) {
    var q = turning(it), th = bearing(it, q, w, px), k = free ? 10 : 1;
    rz.go = rz.go || Math.hypot(w.x - rz.from.x, w.y - rz.from.y) >= 4 * px;      // клацнули, і рука здригнулась — це ще не поворот
    if (!rz.go || th === null) return;
    if (rz.th == null) rz.th = th;
    if (rz.deg == null) rz.deg = q.t.deg;
    putRow(it, q.i, Turn.to(q.g, q.f, planeWin(it), Math.round((rz.deg + th - rz.th) * k) / k, exactNum));
  }

  /** Повели центр до (x, y): липне до сітки, нулів і перетинів з іншими графіками; free — ні. */
  function moveCentre(it, x, y, px, free) {
    var m = planeMap(it), W = m.win, q = turning(it), near = free ? 0 : 8 * px;
    function ticks(a, b) { return gridTicks(a, b, niceStep(b - a)).map(function (t) { return Math.round(t.v * 1e9) / 1e9; }); }
    var xs = curvesOf(it).reduce(function (all, g) {
      return q.t.line && g.ex !== q.g.ex ? all.concat(crossings(q.g.ex, g.ex, W).map(function (p) { return p.x; })) : all;
    }, q.t.line ? stopsOf(q.g.ex, W) : ticks(W.xa, W.xb));
    putRow(it, q.i, Turn.move(q.g, q.f, W, m.mx(x), m.my(y), { xs: xs, ys: ticks(W.ya, W.yb), dx: near / m.kx, dy: near / m.ky }, exactNum));
  }

  /** Крива, за яку взялись у w (не далі reach пікселів): її номер; жодної — −1. */
  function curveUnder(it, w, px, reach) {
    var m = planeMap(it), wide = Object.assign({}, m, { win: { xa: -Infinity, xb: Infinity, ya: -Infinity, yb: Infinity } });
    return turned(it).reduce(function (best, q) {
      var p = moved(q.g) ? Turn.back(q.g.tu)(m.mx(w.x), m.my(w.y)) : [m.mx(w.x), m.my(w.y)];
      var near = nearOnCurve(q.f, wide, m.sx(p[0]), m.sy(p[1]), px);
      return near && near.d <= Math.min(reach, best.d) ? { i: q.i, d: near.d } : best;
    }, { i: -1, d: Infinity }).i;
  }

  function inBox(W, p) { return p[0] >= W.xa && p[0] <= W.xb && p[1] >= W.ya && p[1] <= W.yb; }

  /** Особливі точки: центр пучка, перетини графіків між собою (cross) і з осями (zero). */
  function drawCrossings(ctx, it, m, fsz) {
    var fns = liveFns(it).filter(function (f) { return !f.rel; }), r = Math.max(3.5, (it.w || 2) * 1.5, 3.5 * (m.px || 1));
    function mark(p, color) {
      ctx.beginPath(); ctx.arc(m.sx(p.x), m.sy(p.y), r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
      labelPoint(ctx, it, m, fsz, p.x, p.y, '(' + tidyNum(p.x).s + '; ' + tidyNum(p.y).s + ')');
    }
    familyOf(it).forEach(function (q) { if (q.at && inBox(m.win, q.at)) mark({ x: q.at[0], y: q.at[1] }, q.c); });
    if (it.zero) fns.forEach(function (f) { onAxes(f, m.win).forEach(function (p) { mark(p, f.c); }); });
    if (it.cross && !isSystem(it)) fns.forEach(function (f, i) {      // у системі спільні точки позначить PlaneSys
      fns.slice(i + 1).forEach(function (g) { meetings(f, g, m.win).forEach(function (p) { mark(p, '#17163A'); }); });
    });
  }

  /* ---------- Точка, що котиться по графіку (it.one): x — it.p1, крива — it.pf ---------- */

  /** Крива, на якій стоїть точка; прибрали її — перша. */
  function dotFn(it) { var fns = curvesOf(it); return fns[it.pf] || fns[0] || null; }

  /* Стільки знаків, скільки розрізняє око: рамка на 10 одиниць — соті, на 100 — десяті. */
  function digitsOf(span) { return Math.pow(10, Math.max(0, Math.min(6, 2 - Math.round(Math.log(span / 10) / Math.LN10)))); }

  /* Найближче до миші місце кривої, але не далі 12 px убік: { x, d } — d у пікселях екрана. Саме «той самий x» на
     крутій ділянці — це точка за сотню пікселів від миші, і вона не котиться, а стрибає. px — піксель у одиницях дошки. */
  function nearOnCurve(f, m, wx, wy, px) {
    var best = null;
    for (var i = -48; i <= 48; i++) {
      var x = m.mx(wx + i * px / 4);
      if (!inFrame(f, m.win, x)) continue;
      var d = Math.hypot(i / 4, (m.sy(f(x)) - wy) / px);
      if (!best || d < best.d) best = { x: x, d: d };
    }
    return best;
  }

  /** Де точка зупиняється сама: лінії сітки, нулі, вершини. */
  function stopsOf(ex, W) {
    return once(['stops', ex, W.xa, W.xb].join('\n'), function () {
      var f = fnOf(ex);
      function zeros(g) {
        var r = Plot.roots(g, W.xa, W.xb).filter(function (p) { return p.kind === 'root'; });
        return r.length > 40 ? [] : r.map(function (p) { return p.x; });          // стала похідна сходинок — не вершини
      }
      return gridTicks(W.xa, W.xb, niceStep(W.xb - W.xa)).map(function (t) { return t.v; })
        .concat(zeros(f), zeros(function (x) { return Plot.slopeAt(f, x); }));
    });
  }

  /** x точки, яку тягнуть по кривій f: миша біля кривої — найближче до неї місце, далеко — просто той самий x;
     за рамкою чи областю визначення — її край. */
  function rollX(it, f, m, wx, near) {
    var want = m.mx(wx), good = it.p1, bad = want;
    if (near) {
      var x = want + (near.x - want) * Math.max(0, Math.min(1, (40 - near.d) / 28));
      return inFrame(f, m.win, x) ? x : near.x;
    }
    for (var k = 0; k < 40; k++) { var mid = (good + bad) / 2; if (inFrame(f, m.win, mid)) good = mid; else bad = mid; }
    return good;
  }

  /** Повели точку до (wx, wy). Кілька кривих — перескакує на ту, до якої підвели впритул. free — не липнути. */
  function rollPoint(it, wx, wy, px, free) {
    var m = planeMap(it), W = m.win, fns = curvesOf(it), at = fns[it.pf] ? it.pf : 0;
    var near = fns.map(function (g) { var f = fnOf(g.ex); return f && nearOnCurve(f, m, wx, wy, px); });
    var mine = near[at];
    near.forEach(function (p, i) { if (p && i !== at && p.d < 24 && (!mine || p.d + 16 < mine.d)) { at = i; mine = p; } });
    var f = fns[at] && fnOf(fns[at].ex);
    if (!f) return;
    var x = rollX(it, f, m, wx, near[at]);
    // до 4 px убік, але на крутій ділянці — не далі 15 px уздовж кривої
    function off(v) { return Math.max(Math.abs(v - x) * m.kx / 4, Math.hypot((v - x) * m.kx, (f(v) - f(x)) * m.ky) / 15) / px; }
    var stop = free ? null : stopsOf(fns[at].ex, W).filter(function (v) { return inFrame(f, W, v) && off(v) <= 1; })
      .sort(function (a, b) { return off(a) - off(b); })[0];
    var k = digitsOf(W.xb - W.xa), r = Math.round(x * k) / k;
    it.pf = at;
    it.p1 = stop != null ? stop : inFrame(f, W, r) ? r : x;
  }

  /** Рівень a = … повели до висоти wy: липне туди, де змінюється відповідь, і до поділок осі (free — ні), за рамку не виходить. */
  function slideLevel(it, wy, px, free) {
    var m = planeMap(it), W = m.win, v = m.my(wy), k = digitsOf(W.yb - W.ya);
    function off(s) { return Math.abs(s - v) * m.ky / px; }
    var ticks = gridTicks(W.ya, W.yb, niceStep(W.yb - W.ya)).map(function (t) { return Math.round(t.v * 1e9) / 1e9; });
    var stop = free ? null : PlaneSys.stops(planeSys(it), W).concat(ticks).filter(function (s) { return off(s) <= 6; })
      .sort(function (a, b) { return off(a) - off(b); })[0];
    it.lev = Math.max(W.ya, Math.min(W.yb, stop != null ? stop : Math.round(v * k) / k));
  }
  /** Де стати рівню, коли його вмикають: де був (якщо видно), інакше — там, де розвʼязків найбільше. */
  Board.levelStart = function (it) {
    var W = planeWin(it);
    return PlaneSys.shows(it, W) ? it.lev : PlaneSys.start(planeSys(it, true), W);
  };

  /** Де поставити точку, коли її вмикають: де була, інакше — біля x = 1, але там, де криву видно. */
  Board.dotStart = function (it) {
    var W = planeWin(it), g = dotFn(it), f = g && fnOf(g.ex);
    if (!f) return 1;
    var list = [it.p1, 1];
    for (var i = 1; i < 200; i++) list.push(W.xa + (W.xb - W.xa) * i / 200);
    return list.filter(function (x) { return typeof x === 'number' && inFrame(f, W, x); })
      .sort(function (a, b) { return a === it.p1 ? -1 : b === it.p1 ? 1 : Math.abs(a - 1) - Math.abs(b - 1); })[0];
  };

  /* Висота кривої через кожну тисячну рамки — раз на формулу й вікно, а не щокадру: точку ж катають. */
  function heightsOf(ex, W) {
    return once(['run', ex, W.xa, W.xb].join('\n'), function () {
      for (var f = fnOf(ex), out = [], i = 0; i <= 1000; i++) out.push(f(W.xa + (W.xb - W.xa) * i / 1000));
      return out;
    });
  }

  /** Де крива проходить крізь висоту y (діленням навпіл); стрибок і розрив — не проходить. */
  function passes(f, W, list, y) {
    var h = (W.xb - W.xa) / 1000, out = [];
    for (var i = 1; i < list.length; i++) {
      if (isNaN(list[i - 1]) || isNaN(list[i]) || (list[i - 1] < y) === (list[i] < y)) continue;
      var lo = W.xa + h * (i - 1), hi = lo + h, up = list[i] >= y;
      for (var k = 0; k < 50; k++) { var mid = (lo + hi) / 2; if ((f(mid) >= y) === up) hi = mid; else lo = mid; }
      if (Math.abs(f(hi) - f(lo)) < 1e-6 * Math.max(1, Math.abs(y))) out.push(hi);
    }
    return out;
  }

  /** Рівні ділянки кривої на висоті y: [[від, до], …]. Там підходить кожен x: |x − 1| + |x + 1| = 2 на [−1; 1]. */
  function levels(f, W, list, y) {
    var h = (W.xb - W.xa) / 1000, out = [], from = 0;
    function on(v) { return Math.abs(v - y) <= 1e-12 * Math.max(1, Math.abs(y)); }
    // край ділянки: k — останній її крок, s — куди від неї йти; за краєм крива відходить одразу, а не поволі, як x²⁰
    function end(k, s) {
      var a = W.xa + h * k, b = a + s * h;
      if (k === 0 || k === 1000) return a;
      if (Math.abs(f(b + s * h) - y) < 1e-6) return NaN;
      for (var i = 0; i < 50; i++) { var mid = (a + b) / 2; if (on(f(mid))) a = mid; else b = mid; }
      return a;
    }
    list.concat(NaN).forEach(function (v, i) {
      if (on(v)) return;
      var seg = i - from > 3 && [end(from, -1), end(i - 1, 1)];
      if (seg && !isNaN(seg[0] + seg[1])) out.push(seg);
      from = i + 1;
    });
    return out;
  }

  /** Вершини, що лише торкаються висоти y: по обидва боки крива йде в той самий бік. */
  function touches(ex, f, m, y) {
    var W = m.win, d = (W.xb - W.xa) / 400;
    return stopsOf(ex, W).filter(function (v) {
      var l = f(v - d) - f(v), r = f(v + d) - f(v);
      return Math.abs(f(v) - y) * m.ky < 0.5 && l * r > 0;
    });
  }

  /** Де ще крива ex має те саме значення, що й у точці x0: at — окремі x, flat — цілі відрізки. */
  function sameValue(ex, m, x0) {
    var f = fnOf(ex), W = m.win, y = f(x0), near = (W.xb - W.xa) / 200, list = heightsOf(ex, W), flat = levels(f, W, list, y), at = [];
    function add(gap) {
      return function (x) {
        var known = at.concat(x0).some(function (v) { return Math.abs(v - x) < (v === x0 ? near / 4 : gap); });
        if (!known && inFrame(f, W, x) && !flat.some(function (s) { return x > s[0] - near && x < s[1] + near; })) at.push(x);
      };
    }
    passes(f, W, list, y).forEach(add(near / 4));
    touches(ex, f, m, y).forEach(add(near * 3));               // нижче вершини крива вже пройшла висоту двічі — третьої точки там немає
    return { at: at.sort(function (a, b) { return a - b; }), flat: flat };
  }

  /** Сума прямокутників під першою функцією: rn — скільки, rk — де беруть висоту. */
  function drawRiemann(ctx, it, m, f, fsz) {
    var a = typeof it.ia === 'number' ? it.ia : 0, b = typeof it.ib === 'number' ? it.ib : 2;
    if (!(b > a)) return;
    var R = Plot.riemann(f, a, b, it.rn, it.rk), W = m.win;
    function y(v) { return m.sy(Math.max(W.ya, Math.min(W.yb, v))); }
    function x(v) { return m.sx(Math.max(W.xa, Math.min(W.xb, v))); }
    ctx.save();
    ctx.lineWidth = Math.max(1, (it.w || 2) * 0.5);
    R.rects.forEach(function (q) {
      if (isNaN(q.h) || q.b <= W.xa || q.a >= W.xb) return;
      ctx.beginPath();
      ctx.moveTo(x(q.a), y(0)); ctx.lineTo(x(q.a), y(q.h)); ctx.lineTo(x(q.b), y(q.h)); ctx.lineTo(x(q.b), y(0));
      ctx.closePath();
      ctx.fillStyle = q.h < 0 ? 'rgba(229,72,77,.18)' : 'rgba(247,144,9,.22)'; ctx.fill();
      ctx.strokeStyle = q.h < 0 ? '#E5484D' : '#F79009'; ctx.stroke();
    });
    if (!isNaN(R.sum)) {
      ctx.fillStyle = '#B45309'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      var n = String(R.rects.length).replace(/\d/g, function (d) { return '₀₁₂₃₄₅₆₇₈₉'.charAt(+d); });
      ctx.fillText('S' + n + ' ≈ ' + num2(R.sum), m.x1 + fsz * 0.6, m.y2 - fsz * 3.1);
    }
    ctx.restore();
  }

  /** Формули над рамкою, кожна своїм кольором: учень бачить, який графік чий. Система — стовпчиком, із фігурною дужкою. */
  function drawLegend(ctx, it, m, fsz) {
    var curly = isSystem(it) ? fsz * 0.9 : 0, low = m.y1 - fsz * 0.4, y = low;
    ctx.save();
    ctx.textAlign = 'left';
    legendRows(it, m, fsz).reverse().forEach(function (r) {
      var x = m.x1 + curly;
      ctx.textBaseline = r.base;
      r.list.forEach(function (L) { ctx.fillStyle = L.c; Text.put(ctx, L.s, x, y - r.down * fsz, LIKE_PLOT); x += Text.size(ctx, L.s, LIKE_PLOT).w + fsz * 1.4; });
      y -= (r.up + r.down + LEGEND_GAP) * fsz;
    });
    if (curly) brace(ctx, it, m.x1, y + LEGEND_GAP * fsz, low, fsz * 0.6);
    ctx.restore();
  }
  /** Фігурна дужка завширшки w: кінці — праворуч, носик — ліворуч, на x. Ламаною: дуг стара копія уроку не знає. */
  function brace(ctx, it, x, y1, y2, w) {
    var mid = (y1 + y2) / 2, r = Math.min(w, (y2 - y1) / 4);
    function bump(d) { return d < 1 ? (1 - d) * (1 - d) : 0; }
    ctx.strokeStyle = '#17163A'; ctx.lineWidth = Math.max(1.4, (it.w || 2) * 0.7);
    ctx.beginPath();
    for (var i = 0; i <= 48; i++) {
      var y = y1 + (y2 - y1) * i / 48;
      ctx[i ? 'lineTo' : 'moveTo'](x + w / 2 * (1 + bump(Math.min(y - y1, y2 - y) / r) - bump(Math.abs(y - mid) / r)), y);
    }
    ctx.stroke();
  }
  /** Рядок графіка, як його пишуть: «y > x²», «x² + y² ≤ 9». y — літера осі. */
  function rowText(f, y) {
    if (moved(f) && Board.uprightText(f)) return Board.uprightText(f);
    if (!f.rel) return (f.n || y) + ' ' + Plot.sign(f.op) + ' ' + prettyEx(f.ex) + (moved(f) ? ', поворот на ' + Turn.say(f.tu[0]) : '');
    return Plot.parts(f.ex).map(function (p) { return (p.op ? ' ' + Plot.sign(p.op) + ' ' : '') + prettyEx(p.s); }).join('');
  }
  function legendOf(it) {
    var fns = graphFns(it), y = axisLetter(it), der = it.der && planeFn(it);
    return fns.map(function (f) { return { s: rowText(f, y), c: f.c }; })
      .concat(der ? [{ s: (fns[0].n ? '' : 'y = ') + primeOf(fns[0]) + '(x)', c: '#F79009' }] : [], Board.params(it).map(function (p) { return { s: valueText(p, it.cnt), c: '#17163A' }; }));
  }
  /** «a = 3», а просили лічити — «a = 3 · 1 розв’язок». */
  function valueText(p, count) {
    var many = count && p.led ? PlaneSys.amount(Params.at(p.counts, p.v)) : '';
    return p.l + ' = ' + exactNum(p.v, 1000) + (many ? ' · ' + many : '');
  }
  /* Формули рядками: у системи — кожна умова на своєму, решта — скільки влізе в рамку. up, down — скільки рядок займає вгору
     й униз (у кеглях). Ширини — за EM: стільки ж рядків має нарахувати й той, хто полотна не має (рамка виділення). */
  var LEGEND_GAP = 0.25;
  function legendRows(it, m, fsz) {
    var each = isSystem(it), wide = (m.x2 - m.x1) / fsz, rows = [], used = 0;
    legendOf(it).forEach(function (L) {
      var w = Text.size(EM, L.s, LIKE_PLOT).w;
      if (!rows.length || each || used + w > wide) { rows.push([]); used = 0; }
      rows[rows.length - 1].push(L); used += w + 1.4;
    });
    return rows.map(function (list) {
      var tall = legendTall(list);
      return tall ? { list: list, base: 'alphabetic', up: tall.up + 0.2, down: tall.down } : { list: list, base: 'bottom', up: 1.1, down: 0 };
    });
  }
  /** Наскільки формули з дробами сягають угору й униз від спільного рядка (у висотах шрифту); дробів немає — null. */
  function legendTall(list) {
    function most(side) { return Math.max.apply(null, list.map(function (L) { return Text.size(EM, L.s, LIKE_PLOT)[side]; })); }
    return list.some(function (L) { return Text.tall(L.s, LIKE_PLOT); }) ? { up: most('up'), down: most('down') } : null;
  }
  /** Скільки місця (у висотах шрифту) займають формули над рамкою. */
  function legendRise(it, m, fsz) {
    return legendRows(it, m, fsz).reduce(function (sum, r) { return sum + r.up + r.down + LEGEND_GAP; }, 0.4 - LEGEND_GAP);
  }

  function planeP1(it) { return typeof it.p1 === 'number' ? it.p1 : 0.5; }
  function planeP2(it) { return typeof it.p2 === 'number' ? it.p2 : 2; }
  /** Точки на графіку [x₁, x₂] — і тоді, коли їх ще не ставили. */
  Board.planePoints = function (it) { return [planeP1(it), planeP2(it)]; };

  /**
   * Визначений інтеграл: заштрихована площа під кривою й саме число.
   *
   * Площа малюється до осі, а не до низу вікна: інтеграл — це площа між
   * графіком і віссю, і там, де крива йде нижче нуля, ця площа віднімається.
   * Тому нижня частина фарбується іншим кольором — інакше «мінус» у
   * відповіді виглядає як помилка обчислення.
   */
  function drawIntegral(ctx, it, m, fn, fsz) {
    var W = m.win;
    var a = typeof it.ia === 'number' ? it.ia : W.xa;
    var b = typeof it.ib === 'number' ? it.ib : W.xb;
    if (a > b) { var t = a; a = b; b = t; }
    a = Math.max(a, W.xa); b = Math.min(b, W.xb);
    if (!(b > a)) return;

    var y0 = m.sy(0);
    var N = 160;

    /* Малюємо двома смугами — над віссю й під нею. Ділимо в точках, де
       функція переходить через нуль: якщо цього не робити, одна смуга
       перекриє другу й обидві стануть однакового кольору. */
    var band = [], sign = 0;

    function flush() {
      if (band.length < 2) { band = []; return; }
      ctx.beginPath();
      ctx.moveTo(band[0][0], y0);
      band.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
      ctx.lineTo(band[band.length - 1][0], y0);
      ctx.closePath();
      ctx.fillStyle = sign < 0 ? 'rgba(229,72,77,.22)' : 'rgba(19,88,245,.20)';
      ctx.fill();
      band = [];
    }

    ctx.save();
    for (var i = 0; i <= N; i++) {
      var mx = a + (b - a) * i / N;
      var my = fn(mx);
      if (isNaN(my)) { flush(); sign = 0; continue; }
      var s2 = my < 0 ? -1 : 1;
      if (sign && s2 !== sign) { flush(); }
      sign = s2;
      band.push([m.sx(mx), m.sy(my)]);
    }
    flush();

    // межі — тонкі вертикальні риски від осі до кривої
    ctx.strokeStyle = '#1358F5';
    ctx.lineWidth = Math.max(1.2, (it.w || 2) * 0.7);
    [a, b].forEach(function (v) {
      var vy = fn(v);
      if (isNaN(vy)) return;
      ctx.beginPath();
      ctx.moveTo(m.sx(v), y0);
      ctx.lineTo(m.sx(v), m.sy(vy));
      ctx.stroke();
    });

    ctx.font = '600 ' + fsz + 'px "Source Serif 4", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#1358F5';
    if (a !== 0 || it.nums === 0) ctx.fillText(num2(a), m.sx(a), y0 + fsz * 0.3);      // нуль уже стоїть на осі
    ctx.fillText(num2(b), m.sx(b), y0 + fsz * 0.3);

    /* Саме число. Без нього площа — просто пляма: учень бачить, що щось
       зафарбовано, але не бачить, скільки це. */
    if (window.Plot && Plot.integral) {
      var val = Plot.integral(fn, a, b);
      if (!isNaN(val)) {
        ctx.textAlign = 'left';
        ctx.fillText('∫ від ' + num2(a) + ' до ' + num2(b) + ' = ' + num2(val, 1000),
                     m.x1 + fsz * 0.6, m.y2 - fsz * 1.6);
      }
    }
    ctx.restore();
  }

  /* Літери біля стрілок осей: [літера, x, y]; вісь поза рамкою — без літери. */
  function axisNames(ctx, fsz, names) {
    ctx.save();
    ctx.font = 'italic 600 ' + fsz * 1.1 + 'px "Source Serif 4", Georgia, serif';
    ctx.fillStyle = '#17163A'; ctx.strokeStyle = '#fff'; ctx.lineWidth = fsz * 0.28;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    names.filter(Boolean).forEach(function (L) { ctx.strokeText(L[0], L[1], L[2]); ctx.fillText(L[0], L[1], L[2]); });
    ctx.restore();
  }

  /* Кружок у точці (x, y) графіка з пунктиром до обох осей — щоб було видно, звідки береться число.
     also — інші x на тій самій висоті: рівна лінія йде крізь усіх, і в кожного свій кружок. */
  function drawDot(ctx, it, m, fsz, x, y, color, name, also) {
    if (isNaN(y)) return null;
    var px = m.sx(x), py = m.sy(y), dot = Math.max(3.5, (it.w || 2) * 1.7);
    var at = [x].concat(also || []).map(function (v) { return m.sx(v); }), far = at.concat(m.sx(0));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, (it.w || 2) * 0.7);
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    at.forEach(function (v) { ctx.moveTo(v, py); ctx.lineTo(v, m.sy(0)); });
    ctx.moveTo(Math.max.apply(null, far), py); ctx.lineTo(Math.min.apply(null, far), py);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = color;
    at.forEach(function (v) { ctx.beginPath(); ctx.arc(v, py, dot, 0, Math.PI * 2); ctx.fill(); });

    if (name) {
      ctx.font = '600 ' + fsz + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(name, px + dot * 1.6, m.sy(0) + fsz * 0.3);
      ctx.textBaseline = 'middle';
      ctx.fillText('f(' + name + ')', m.sx(0) + fsz * 0.4, py - fsz * 0.75);
    }
    ctx.restore();
    return [px, py];
  }

  /* Одна точка (it.one), що котиться по графіку: з координатами, а коли просять — і з дотичною.
     І всі інші x з тим самим значенням: одному y може відповідати кілька іксів. */
  /** Чи показувати їх: як просили (it.same), а не просили — так, поки немає дотичної: вона про одну точку. */
  Board.showsAll = function (it) { return it.same == null ? !it.tan : it.same !== 0; };

  function drawOnePoint(ctx, it, m, fsz) {
    var g = dotFn(it), fn = g && fnOf(g.ex), W = m.win, x = planeP1(it);
    if (!fn || !inFrame(fn, W, x)) return;                // масштаб осей змінили — точка поза рамкою
    var y = fn(x), k = it.tan ? Plot.slopeAt(fn, x) : NaN, all = Board.showsAll(it) ? sameValue(g.ex, m, x) : { at: [], flat: [] }, also = all.at;
    drawFlat(ctx, it, m, y, all.flat);
    drawDot(ctx, it, m, fsz, x, y, '#17B26A', '', also);
    if (!isNaN(k)) {
      drawCurve(ctx, it, m, function (t) { return y + k * (t - x); }, '#F79009');
      ctx.save();
      ctx.fillStyle = '#B45309'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(primeOf(g) + '(' + num2(x) + ') = ' + num2(k), m.x1 + fsz * 0.6, m.y1 + fsz * 0.5);
      ctx.restore();
    }
    function name(v) { return num2(v, digitsOf(W.xb - W.xa)); }
    function full(v) { return '(' + name(v) + '; ' + num2(y, digitsOf(W.yb - W.ya)) + ')'; }
    labelPoint(ctx, it, m, fsz, x, y, full(x));
    if (also.length <= 12) also.forEach(function (v) { labelPoint(ctx, it, m, fsz, v, y, also.length <= 3 ? full(v) : name(v)); });
    all.flat.forEach(function (s) { if (s[0] > W.xa && s[1] < W.xb) labelPoint(ctx, it, m, fsz, (s[0] + s[1]) / 2, y, 'x ∈ [' + name(s[0]) + '; ' + name(s[1]) + ']'); });
  }

  /** Рівні ділянки на висоті y — широкою світлою смугою по самій кривій. */
  function drawFlat(ctx, it, m, y, flat) {
    ctx.save();
    ctx.strokeStyle = 'rgba(23,178,106,.35)'; ctx.lineWidth = Math.max(8, (it.w || 2) * 4); ctx.lineCap = 'round';
    flat.forEach(function (s) { ctx.beginPath(); ctx.moveTo(m.sx(s[0]), m.sy(y)); ctx.lineTo(m.sx(s[1]), m.sy(y)); ctx.stroke(); });
    ctx.restore();
  }

  /**
   * Точки на графіку й усе, що з них випливає.
   *
   * Саме заради цього площина існує одним обʼєктом: січна, дотична,
   * проєкції та підпис h не зберігаються ніде — вони щоразу рахуються з
   * двох чисел. Тому вони не можуть відстати від точок.
   */
  function drawPlanePoints(ctx, it, m, fn, fsz) {
    if (it.pts === 0) return;
    if (it.one) { drawOnePoint(ctx, it, m, fsz); return; }
    if (!fn) return;

    var G = '#17B26A', R = '#E5484D';          // як у підручнику: перша зелена, друга червона
    var x1 = planeP1(it), x2 = planeP2(it);
    var y1 = fn(x1), y2 = fn(x2);
    var P1 = drawDot(ctx, it, m, fsz, x1, y1, G, 'x₁');
    var P2 = drawDot(ctx, it, m, fsz, x2, y2, R, 'x₂');

    // ---- січна через обидві точки
    if (it.sec && P1 && P2 && Math.abs(x2 - x1) > 1e-9) {
      var kSec = (y2 - y1) / (x2 - x1);
      drawCurve(ctx, it, m, function (x) { return y1 + kSec * (x - x1); }, '#7A5AF8');
    }

    // ---- дотична в першій точці
    if (it.tan && P1 && window.Plot && Plot.slopeAt) {
      var kTan = Plot.slopeAt(fn, x1);
      if (!isNaN(kTan)) drawCurve(ctx, it, m, function (x) { return y1 + kTan * (x - x1); }, '#F79009');
    }

    // ---- h під віссю: приріст аргументу, з якого й починається похідна
    if (it.hlab !== 0 && P1 && P2) {
      var hv = x2 - x1;
      ctx.save();
      ctx.strokeStyle = '#7A5AF8';
      ctx.fillStyle = '#7A5AF8';
      ctx.lineWidth = Math.max(1.4, (it.w || 2) * 0.8);
      var hy = m.sy(0) + fsz * 2.1;
      ctx.beginPath();
      ctx.moveTo(m.sx(x1), hy); ctx.lineTo(m.sx(x2), hy);
      ctx.stroke();
      ctx.font = '600 ' + fsz + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('h = ' + numLabel(hv, 0.01), (m.sx(x1) + m.sx(x2)) / 2, hy + fsz * 0.25);
      ctx.restore();
    }

    /* Різницеве відношення — те саме, що на дошці пишуть словами. Стоїть
       у кутку, щоб число мінялося на очах, поки тягнеш точку. */
    if (it.quot && P1 && P2 && Math.abs(x2 - x1) > 1e-9) {
      var q = (y2 - y1) / (x2 - x1);
      ctx.save();
      ctx.fillStyle = '#7A5AF8';
      ctx.font = '600 ' + (fsz * 1.05) + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      var tx = m.x1 + fsz * 0.6, ty = m.y1 + fsz * 0.5, quot = '(f(x₂) − f(x₁))/h = ' + numLabel(q, 0.01), box = Text.size(ctx, quot);
      Text.put(ctx, quot, tx, ty);
      if (it.tan && window.Plot && Plot.slopeAt) {
        var kt = Plot.slopeAt(fn, x1);
        ctx.fillStyle = '#F79009';
        if (!isNaN(kt)) ctx.fillText('f ′(x₁) = ' + numLabel(kt, 0.01), tx, ty + box.up + box.down + fsz * 0.4);
      }
      ctx.restore();
    }
  }

  /* ---------- Числа, які поставили на пряму: it.nums = [{ x — де, s — як записано }] ---------- */

  var NUM_INK = '#C2570C', NUM_FAR = 1e9;

  /** Розміри осі: кінці, px на одиницю, шрифт, поділка. */
  function numAxis(it, scale) {
    var x1 = Math.min(it.a[0], it.a[2]), x2 = Math.max(it.a[0], it.a[2]), w = it.w || 3, head = Math.max(9, w * 3.2), from = numFrom(it), to = numTo(it);
    return { x1: x1, x2: x2, y: it.a[1], head: head, from: from, to: to, step: numStep(it), px: (x2 - x1 - head) / (to - from),
      fs: Math.max(11, w * 4.2, Math.min(14 / (scale || 1), (x2 - x1) / 16)),                     // на екрані — не дрібніше за 14 px (як planeFont)
      tick: Math.max(5, w * 2.2) };
  }

  function numsOf(it) {
    return (Array.isArray(it.nums) ? it.nums : []).filter(function (n) { return n && typeof n.s === 'string' && isFinite(n.x) && typeof n.x === 'number'; });
  }
  Board.numsOf = numsOf;
  function numFont(px) { return '650 ' + px + 'px "Source Serif 4", Georgia, serif'; }

  /** Де підпис кожного числа: над своєю точкою, а як там уже зайнято — вище. x — точка, y — рядок. */
  function numLabels(it, A) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = numFont(100);
    var k = A.fs * 1.15 / 100, floor = A.y - A.tick - A.fs * (it.showSigns !== 0 && (it.signs || []).length ? 2.1 : 0.5), done = [];
    numsOf(it).filter(function (n) { return n.x >= A.from - 1e-9 && n.x <= A.to + 1e-9; }).sort(function (a, b) { return a.x - b.x; }).forEach(function (n) {
      var b = Text.size(measureCtx, n.s, LIKE_PLOT), x = A.x1 + (n.x - A.from) * A.px, w = b.w * k, h = (b.up + b.down) * k;
      var L = { s: n.s, x: x, x1: x - w / 2 - 4, x2: x + w / 2 + 4, y1: floor - h, y2: floor }, hit;
      while ((hit = done.filter(function (p) { return overlaps(p, L); })[0])) { L.y2 = hit.y1 - 3; L.y1 = L.y2 - h; }
      L.y = L.y2 - b.down * k;
      L.up = L.y2 < floor;
      done.push(L);
    });
    return done;
  }

  function drawNumbers(ctx, it, scale) {
    var A = numAxis(it, scale), all = numLabels(it, A);
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = NUM_INK;
    all.forEach(function (L) {
      ctx.beginPath(); ctx.arc(L.x, A.y, Math.max(4.5, (it.w || 3) * 1.9), 0, Math.PI * 2); ctx.fill();
      if (!L.up) return;                                          // піднятий підпис — ниткою до своєї точки
      ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L.x, A.y); ctx.lineTo(L.x, L.y2); ctx.stroke();
    });
    ctx.font = numFont(A.fs * 1.15); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.strokeStyle = '#fff'; ctx.lineWidth = A.fs * 0.3;
    all.forEach(function (L) { Text.put(ctx, L.s, L.x, L.y, { halo: 1, strict: 1 }); });
    ctx.restore();
  }

  /** Набране → { x — число, s — як його записати } або { err — чому ні }. */
  Board.readNumber = function (src) {
    var s = String(src || '').trim(), mix = /^([-−]?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);           // 1 1/2 — мішане число, а не 11/2
    if (!s) return { err: 'Напишіть число чи вираз' };
    var r = Plot.expr(mix ? mix[1] + '(' + mix[2] + '+' + mix[3] + '/' + mix[4] + ')' : s);
    if (r.err) return { err: r.err };
    if (r.vars.length) return { err: 'Тут літера ' + r.vars[0] + ', а на пряму стає лише число' };
    var x = r.f({});
    if (isNaN(x)) return { err: 'Такого числа не існує' };
    if (Math.abs(x) > NUM_FAR) return { err: 'Це задалеко: ' + num2(x) };
    return { x: x, s: mix ? (mix[1] && '−') + mix[2] + ' ' + mix[3] + '/' + mix[4] : Plot.show(r.tree) };
  };

  /** Дотягти вісь до числа x — цілим кроком; поділок стало б забагато — крок більший. */
  function reachTo(it, x) {
    var from = numFrom(it), to = numTo(it), step = numStep(it);
    function steps(d) { return Math.max(0, Math.ceil(d / step - 1e-9)) * step; }
    from -= steps(from - x); to += steps(x - to);
    if ((to - from) / step > 400) {
      step = niceStep(to - from);
      from = Math.floor(from / step) * step; to = Math.ceil(to / step) * step;
    }
    it.from = from; it.to = to; it.step = step;
  }

  /** Поставити на вісь число чи вираз; кілька — через крапку з комою. Повертає, що не так, або порожньо. */
  Board.prototype.addNumbers = function (it, src) {
    var got = String(src || '').split(';').filter(function (s, i, all) { return s.trim() || all.length === 1; }).map(Board.readNumber);
    var bad = got.filter(function (n) { return n.err; })[0], have = numsOf(it);
    if (bad) return bad.err;
    var fresh = got.filter(function (n, i) { return !have.concat(got.slice(0, i)).some(function (m) { return m.s === n.s; }); });
    if (!fresh.length) return '';
    this.snapshot();
    it.nums = have.concat(fresh);
    fresh.forEach(function (n) { if (n.x < numFrom(it) || n.x > numTo(it)) reachTo(it, n.x); });
    this.changed();
    return '';
  };

  Board.prototype.dropNumber = function (it, i) {
    this.snapshot();
    it.nums = numsOf(it).filter(function (n, k) { return k !== i; });
    this.changed();
  };

  /**
   * Метод інтервалів на числовій прямій.
   *
   * Три речі, які на дошці малюють крейдою: зафарбовані й виколоті точки,
   * плюси й мінуси між ними та жирна лінія над відповіддю. Разом вони і є
   * розвʼязком нерівності — окремо кожна з них нічого не доводить.
   * low — де закінчуються підписи поділок: відповідь стає під ними.
   */
  function drawIneq(ctx, it, px1, px2, y, from, to, fs, tick, low) {
    var marks = it.marks || [], spans = it.spans || [], signs = it.signs || [];
    if (!marks.length && !spans.length && !signs.length) return;

    var span = to - from;
    if (!(span > 0)) return;
    function sx(v) { return px1 + (v - from) / span * (px2 - px1); }
    function clamp(v) { return Math.max(from, Math.min(to, v)); }

    ctx.save();

    // ---- знаки між точками, над прямою
    if (it.showSigns !== 0 && signs.length) {
      ctx.font = '700 ' + (fs * 1.25) + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      signs.forEach(function (g) {
        var a = clamp(g.a), b = clamp(g.b);
        if (b - a < span * 0.004) return;
        ctx.fillStyle = g.s > 0 ? '#17B26A' : '#E5484D';
        ctx.fillText(g.s > 0 ? '+' : '−', (sx(a) + sx(b)) / 2, y - tick - fs * 0.5);
      });
    }

    // ---- відповідь: жирна лінія просто над віссю
    if (spans.length) {
      ctx.strokeStyle = '#4B3FDB';
      ctx.lineWidth = Math.max(4, (it.w || 3) * 1.8);
      ctx.lineCap = 'butt';
      var lift = tick * 0.9;
      spans.forEach(function (g) {
        var a = clamp(g.a), b = clamp(g.b);
        if (b - a < span * 0.002) return;
        ctx.beginPath();
        ctx.moveTo(sx(a), y - lift);
        ctx.lineTo(sx(b), y - lift);
        ctx.stroke();
      });
    }

    // ---- точки: зафарбована входить у відповідь, виколота — ні
    var r = Math.max(4.5, (it.w || 3) * 2.1);
    marks.forEach(function (m) {
      if (m.x < from - 1e-9 || m.x > to + 1e-9) return;
      var mx = sx(m.x);
      ctx.beginPath();
      ctx.arc(mx, y, r, 0, Math.PI * 2);
      if (m.o) {
        /* Виколоту заливаємо кольором тла, а не лишаємо прозорою: під нею
           проходить сама пряма, і без заливки коло на ній не читається. */
        ctx.fillStyle = it.bg || '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = it.c || '#17163A';
        ctx.lineWidth = Math.max(2, (it.w || 3) * 0.8);
        ctx.stroke();
      } else {
        ctx.fillStyle = it.c || '#17163A';
        ctx.fill();
      }
    });

    // ---- сама відповідь словами, під віссю
    if (it.ans) {
      ctx.fillStyle = '#4B3FDB';
      ctx.font = '600 ' + (fs * 1.15) + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      Text.put(ctx, it.ans, px1, Math.max(y + tick + fs * 2.1, low + fs * 0.4));
    }

    ctx.restore();
  }

  /* ============================================================
     Геометричні точки й відрізки між ними
     ============================================================ */

  /* Що саме проводять від точки до точки.

     Відрізок має кінці, промінь — один кінець, пряма не має жодного, а
     вектор має напрям. У геометрії це різні речі, і креслення, де пряму
     намалювали відрізком, читається неправильно. */
  var LINK_KINDS = {
    seg:  { label: 'Відрізок' },
    ray:  { label: 'Промінь' },
    line: { label: 'Пряма' },
    vec:  { label: 'Вектор' }
  };

  Board.LINK_KINDS = LINK_KINDS;

  /**
   * Кінці того, що малюємо: відрізок лишається собою, промінь тягнеться за
   * другу точку, пряма — за обидві.
   *
   * «Нескінченно» тут означає «достатньо далеко, щоб перетнути креслення».
   * Справжня нескінченність зіпсувала б і межі обʼєкта, і вписування дошки
   * в екран: одна пряма зробила б усе решта крапкою в кутку.
   */
  function linkEnds(A, B, kind) {
    if (kind !== 'ray' && kind !== 'line') return [A, B];

    var dx = B[0] - A[0], dy = B[1] - A[1];
    var L = Math.hypot(dx, dy);
    if (L < 1e-6) return [A, B];

    var ext = Math.max(700, L * 5);
    var ux = dx / L, uy = dy / L;

    var from = kind === 'line' ? [A[0] - ux * ext, A[1] - uy * ext] : A;
    var to = [B[0] + ux * ext, B[1] + uy * ext];
    return [from, to];
  }

  /**
   * Розмір точки.
   *
   * Власне поле, а не похідне від товщини пера: точка й лінія — різні речі.
   * На кресленні часто потрібні помітні точки й тонкі лінії між ними, а
   * спільна товщина такого не дозволяла — товста точка тягла за собою
   * товсті відрізки.
   */
  function pointR(it) {
    var r = Number(it && it.r);
    return r > 0 ? r : Math.max(3.5, ((it && it.w) || 3) * 1.5);
  }

  Board.pointR = pointR;

  /** Швидкий доступ до обʼєктів слайда за id — потрібен точкам. */
  function idMap(items) {
    var m = {};
    (items || []).forEach(function (it) { if (it.id) m[it.id] = it; });
    return m;
  }

  /**
   * Позначки для відрізків слайда: рисочки рівності й прямі кути.
   *
   * Рахуємо один раз на малювання й запамʼятовуємо за підписом із самих
   * координат. Без цього кожен відрізок перебирав би всі інші, і на
   * кресленні з двадцяти відрізків це чотириста перевірок на кадр.
   */
  var markCache = { sig: null, data: null };

  function linkMarks(items) {
    if (!window.Points) return { ticks: {}, right: [] };

    var by = idMap(items);
    var segs = [];
    (items || []).forEach(function (it) {
      if (it.t !== 'c' || !it.a1 || !it.a2) return;
      var A = Points.at(by[it.a1], by), B2 = Points.at(by[it.a2], by);
      if (!A || !B2) return;
      /* Рівність довжин стосується лише того, що має кінці. Промінь і
         пряма нескінченні, і порівнювати їх довжини безглуздо — але для
         прямого кута їхній напрям потрібен так само. */
      segs.push({ id: it.id, a: A, b: B2, kind: it.k || 'seg',
                  p1: by[it.a1], p2: by[it.a2],
                  len: Math.hypot(B2[0] - A[0], B2[1] - A[1]) });
    });

    var sig = segs.map(function (s) {
      return s.id + ':' + Math.round(s.a[0]) + ',' + Math.round(s.a[1]) +
             '-' + Math.round(s.b[0]) + ',' + Math.round(s.b[1]);
    }).join('|');
    if (markCache.sig === sig) return markCache.data;

    var ticks = {};
    var finite = segs.filter(function (s2) { return s2.kind === 'seg' || s2.kind === 'vec'; });
    var groups = Points.equalGroups(finite).map(function (g) {
      return g.items.map(function (s) { return s.id; });
    });

    /* Дотична дає дві теореми одразу: рівність відрізків і прямий кут із
       радіусом. Розпізнаємо їх одним рішенням, інакше креслення потрапляє
       у проміжок між двома допусками — рисочки стоять, а квадратика немає,
       хоча кажуть вони про ту саму дотичну. */
    var tang = Points.tangents(segs, by);

    /* Рівність, що випливає з побудови, а не з вимірювання: відрізки
       дотичних з однієї точки й радіуси одного кола. Обидві рівності
       очевидні тому, хто дивиться на креслення, але не збігаються до
       пікселя, бо центр і точку дотику ставлять рукою. */
    function merge(g) {
      var same = null;
      groups.forEach(function (ex, i) {
        if (same === null && g.some(function (id) { return ex.indexOf(id) >= 0; })) same = i;
      });
      if (same === null) { groups.push(g.slice()); return; }
      g.forEach(function (id) {
        if (groups[same].indexOf(id) < 0) groups[same].push(id);
      });
    }

    tang.equal.forEach(merge);
    Points.radiusGroups(segs, by).forEach(merge);

    groups.forEach(function (g, gi) {
      g.forEach(function (id) { ticks[id] = gi + 1; });
    });

    /* Прямі кути з дотичних додаємо до знайдених вимірюванням, але без
       повторів: той самий квадратик, намальований двічі, лише потовщав би. */
    var right = Points.rightAngles(segs);
    var seen = {};
    right.forEach(function (r) {
      seen[Math.round(r.at[0]) + ',' + Math.round(r.at[1])] = 1;
    });
    tang.right.forEach(function (r) {
      var k = Math.round(r.at[0]) + ',' + Math.round(r.at[1]);
      if (seen[k]) return;
      seen[k] = 1;
      right.push(r);
    });

    var data = { ticks: ticks, right: right, segs: segs };
    markCache = { sig: sig, data: data };
    return data;
  }

  Board.linkMarks = linkMarks;

  /** Як підписувати вісь. */
  function numFmt(it) {
    var f = it && it.fmt;
    return (f === 'frac' || f === 'both' || f === 'both-dec' ||
            f === 'pi' || f === 'root' || f === 'auto') ? f : 'dec';
  }

  /**
   * Число як частка π: «π/2», «3π/2», «−π», «2π».
   *
   * Тригонометрія без цього не читається: 1.5707963 на осі не каже нічого,
   * а π/2 каже все. Повертає null, коли число не кратне π із розумним
   * знаменником — тоді підпис лишається звичайним.
   */
  function piLabel(v) {
    if (!isFinite(v)) return null;
    if (Math.abs(v) < 1e-12) return '0';
    var f = toFraction(v / Math.PI, 24);
    if (!f) return null;

    var sign = f.n < 0 ? '−' : '';
    var n = Math.abs(f.n), d = f.d;
    var top = (n === 1 ? '' : String(n)) + 'π';
    return d === 1 ? sign + top : sign + top + '/' + d;
  }

  /**
   * Число як корінь: «√2», «2√3», «√5/2».
   *
   * Шукаємо серед підкорінних 2…30, бо саме вони й стоять у задачах.
   * Множник і знаменник — прості дроби; що не вкладається, лишається
   * десятковим.
   */
  function rootLabel(v) {
    if (!isFinite(v) || Math.abs(v) < 1e-12) return null;
    var sign = v < 0 ? '−' : '';
    var x = Math.abs(v);

    for (var r = 2; r <= 30; r++) {
      var sq = Math.sqrt(r);
      if (Math.abs(sq - Math.round(sq)) < 1e-12) continue;   // повний квадрат — це не корінь
      var f = toFraction(x / sq, 12);
      if (!f) continue;
      var n = f.n, d = f.d;
      var top = (n === 1 ? '' : String(n)) + '√' + r;
      return d === 1 ? sign + top : sign + top + '/' + d;
    }
    return null;
  }


  /**
   * Число як звичайний дріб.
   *
   * Через ланцюговий дріб, а не через «поділити на степінь десятки»: крок
   * ⅓ приходить сюди як 0.3333333333333333, і саме з нього має вийти 1/3,
   * а не 3333333333333333/10000000000000000.
   *
   * Знаменник обмежений: на осі потрібні дроби, які читаються вголос, а не
   * найточніше наближення. Що не наблизилось — не дріб, і підписується
   * десятковим.
   */
  function toFraction(v, maxDen) {
    maxDen = maxDen || 200;
    if (!isFinite(v)) return null;

    var sign = v < 0 ? -1 : 1, x = Math.abs(v);
    if (Math.abs(x - Math.round(x)) < 1e-10) return { n: sign * Math.round(x), d: 1 };

    var h0 = 0, h1 = 1, k0 = 1, k1 = 0, b = x;
    for (var i = 0; i < 30; i++) {
      var a = Math.floor(b);
      var h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(x - h1 / k1) < 1e-12) break;
      var rem = b - a;
      if (rem < 1e-12) break;
      b = 1 / rem;
    }

    /* Допуск вузький навмисно. Ширший перетворював би π на 355/113 —
       славетне наближення, але не той дріб, який мали на увазі. Число або
       справді дорівнює дробу (з точністю до похибки самих обчислень), або
       лишається десятковим. */
    if (!k1 || Math.abs(x - h1 / k1) > 1e-10) return null;
    return { n: sign * h1, d: k1 };
  }

  /** Точний запис числа: частка π, корінь. «Сама» пробує обидві форми — числа стоять так, як у задачі. */
  function exactLabel(v, mode) {
    if (!/^(?:pi|root|auto)$/.test(mode)) return null;
    if (Math.abs(v) < 1e-12) return '0';                    // нуль лишається нулем: «0.00» серед √2 і √3 — як недогляд
    return (mode !== 'root' && piLabel(v)) || (mode !== 'pi' && rootLabel(v)) || null;
  }

  /**
   * Підпис поділки рядками згори донизу: [{ s, k }], k — частка від висоти шрифту. Який запис — дріб чи
   * десятковий — стоїть першим, вибирає людина: це той, що на цьому уроці головний.
   */
  function tickLines(v, step, mode) {
    var exact = exactLabel(v, mode), fr = /^(?:frac|both|both-dec|auto)$/.test(mode) ? toFraction(v) : null;
    if (exact) return [{ s: exact, k: 1 }];
    // ціле серед дробів — просто ціле: «2/1» виглядає як помилка, а «2.00» — як недогляд
    if (fr && fr.d === 1) return [{ s: numLabel(fr.n, 1), k: 1 }];
    var dec = { s: numLabel(v, step), k: fr ? 0.82 : 1 }, frac = fr && { s: minus(fr.n + '/' + fr.d), k: 1 };
    if (!fr) return [dec];                                  // дробом не записується — підпис однаково має бути
    return { both: [frac, dec], 'both-dec': [dec, frac] }[mode] || [frac];
  }

  /**
   * Намалювати підпис поділки (рядки від tickLines) під точкою (x, y) й повернути його розмір.
   *
   * measure === true — лише зміряти: та сама функція рахує місце для підписів і малює їх, тож вони не
   * можуть розійтися.
   */
  function drawNumLabel(ctx, lines, x, y, fs, measure) {
    var w = 0, h = 0;
    lines.forEach(function (L) {
      ctx.font = '600 ' + fs * L.k + 'px "Source Serif 4", Georgia, serif';
      var b = Text.size(ctx, L.s);
      if (!measure) Text.put(ctx, L.s, x, y + h);
      w = Math.max(w, b.w);
      h += Math.max(fs * L.k * 1.15, b.up + b.down + fs * 0.12);
    });
    return { w: w, h: h };
  }

  /* Підпис ділення. Дробовий крок вимагає десяткових, цілий — ні: «0.0»
     замість «0» на осі виглядає як помилка. */
  /**
   * Скільки знаків після коми потрібно, щоб крок записався точно.
   *
   * Крок 2.5 — один знак, 0.25 — два, 1 — жодного. Крок ⅓ не записується
   * точно жодною кількістю, і для нього беремо два: «0.33» читається, а
   * «0.3333333333333333» — ні. Саме це й малювалося на осі.
   */
  function decimalsFor(step) {
    for (var d = 0; d <= 6; d++) {
      var m = step * Math.pow(10, d);
      if (Math.abs(m - Math.round(m)) < 1e-9) return d;
    }
    return 2;
  }

  function numLabel(v, step) {
    var dec = decimalsFor(step);
    var out = dec ? v.toFixed(dec) : String(Math.round(v));
    // «-0.00» — це нуль; мінус перед ним на осі виглядає як помилка
    return /^-0(\.0*)?$/.test(out) ? out.slice(1) : minus(out);
  }
  /** Мінус завдовжки з «+», а не дефіс: поруч із рискою дробу дефіс губиться. */
  function minus(s) { return s.replace('-', '−'); }

  function moveItem(it, dx, dy) {
    var i;
    if (it.t === 'd') return;   // побудова їде разом із фігурою, окремо не рухається
    if (it.t === 'c') return;   // відрізок їде за своїми точками

    /* Точка, прив'язана до фігури, не рухається окремо від неї: вона ж і
       стоїть «на стороні», а не «поруч». Щоб зняти прив'язку, точку треба
       перетягнути своїм маркером. */
    if (it.t === 'o') {
      if (it.on && it.on.pid) return;
      it.p[0] = round(it.p[0] + dx);
      it.p[1] = round(it.p[1] + dy);
      return;
    }
    if (it.t === 'q') {
      it.o = [round(it.o[0] + dx), round(it.o[1] + dy)];
      arcBox(it);
      return;
    }
    if (it.t === 'p') {
      for (i = 0; i < it.d.length; i += 2) { it.d[i] = round(it.d[i] + dx); it.d[i + 1] = round(it.d[i + 1] + dy); }
    } else if (it.t === 'x') {
      it.p[0] = round(it.p[0] + dx); it.p[1] = round(it.p[1] + dy);
    } else {
      it.a[0] = round(it.a[0] + dx); it.a[1] = round(it.a[1] + dy);
      it.a[2] = round(it.a[2] + dx); it.a[3] = round(it.a[3] + dy);
    }
  }

  /**
   * Масштабувати обʼєкт навколо точки (ax, ay) у k разів — від знімка src.
   *
   * Для виділення з кількох обʼєктів: усі збільшуються чи зменшуються як
   * одне ціле, пропорційно, разом із товщиною ліній і розміром тексту —
   * як група в Miro. Беремо від знімка на початку жесту, а не від поточного
   * стану: інакше похибка округлення накопичувалась би з кожним рухом миші.
   * Точки, прив'язані до фігури, і побудови їдуть за своїми фігурами самі.
   */
  function scaleItemFrom(it, src, k, ax, ay) {
    if (it.t === 'c' || it.t === 'd') return;
    if (it.t === 'o' && it.on && it.on.pid) return;
    function sx(x) { return round(ax + (x - ax) * k); }
    function sy(y) { return round(ay + (y - ay) * k); }

    if (it.t === 'o') {
      it.p = [sx(src.p[0]), sy(src.p[1])];
      return;
    }
    if (it.t === 'q' && src.o) {
      it.o = [sx(src.o[0]), sy(src.o[1])];
      it.r = Math.max(1, round(src.r * k));
      arcBox(it);
    } else if (it.t === 'p' && src.d) {
      it.d = src.d.map(function (v, i) { return i % 2 ? sy(v) : sx(v); });
    } else if (it.t === 'x' && src.p) {
      // точка тексту — лінія основи; верх = p[1] − s, тож масштабується разом
      it.s = Math.max(6, Math.min(400, Math.round(src.s * k)));
      it.p = [sx(src.p[0]), sy(src.p[1])];
      return;
    } else if (src.a) {
      it.a = [sx(src.a[0]), sy(src.a[1]), sx(src.a[2]), sy(src.a[3])];
    }
    if (typeof src.w === 'number') it.w = Math.max(0.5, Math.round(src.w * k * 10) / 10);
  }

  /** Знімок геометрії для scaleItemFrom. */
  function geomOf(it) {
    return JSON.parse(JSON.stringify({ p: it.p, d: it.d, a: it.a, s: it.s, w: it.w, o: it.o, r: it.r }));
  }

  /* ============================================================
     Кеш картинок (файли лежать в IndexedDB)
     ============================================================ */

  var imgCache = {};
  /* Скільки картинок догрузилось чи впало — для основи кадру: картинку,
     що догрузилась пізніше, основа мала б показати, хоч би хто її вантажив. */
  var imgVer = 0;

  /* Звідки брати файл картинки.

     У кабінеті файли лежать у сховищі браузера (IndexedDB). На сторінці
     учня такого сховища немає — там картинки приходять адресою з сервера.
     Тому рушій не знає, де вони: це каже той, хто його запускає, через
     Board.imageSource(ключ, обʼєкт) → обіцянка з файлом або адресою. */
  function sourceOf(key, item) {
    if (Board.imageSource) return Board.imageSource(key, item);
    if (window.ImgStore) return window.ImgStore.get(key);
    return null;
  }

  function loadImage(key, onReady, item) {
    if (imgCache[key]) return imgCache[key];
    var e = imgCache[key] = { state: 'loading', img: null };
    var src = sourceOf(key, item);
    if (!src) { e.state = 'fail'; return e; }

    function fail() { e.state = 'fail'; e.at = Date.now(); imgVer++; }

    Promise.resolve(src).then(function (got) {
      if (!got) { fail(); if (onReady) onReady(); return; }
      var own = typeof got !== 'string';
      var url = own ? URL.createObjectURL(got) : got;
      var img = new Image();
      if (!own) img.crossOrigin = 'anonymous';
      img.onload = function () { e.img = img; e.url = url; e.state = 'ok'; imgVer++; if (onReady) onReady(); };
      img.onerror = function () { fail(); if (own) URL.revokeObjectURL(url); if (onReady) onReady(); };
      img.src = url;
    }).catch(function () { fail(); if (onReady) onReady(); });

    return e;
  }

  /** Забути картинку, що не завантажилась, — наступне малювання спробує знову. */
  Board.forgetImage = function (key) {
    var e = imgCache[key];
    if (e && e.state !== 'ok') delete imgCache[key];
  };

  /* Картинки, які не завантажились давніше ніж olderMs тому, — забути,
     щоб наступне малювання спробувало ще раз. Раніше невдача була
     остаточною до перезапуску: фото, яке інший пристрій довантажив на
     сервер хвилиною пізніше, так і не зʼявлялося. Повертає, скільки забуто. */
  Board.retryFailedImages = function (olderMs) {
    var n = 0, now = Date.now();
    Object.keys(imgCache).forEach(function (k) {
      var e = imgCache[k];
      if (e && e.state === 'fail' && now - (e.at || 0) > (olderMs || 20000)) { delete imgCache[k]; n++; }
    });
    return n;
  };

  function imageKeysIn(slides) {
    var keys = [];
    (slides || []).forEach(function (s) {
      (s.items || []).forEach(function (it) {
        if (it.t === 'i' && it.k && keys.indexOf(it.k) < 0) keys.push(it.k);
        // відео чи GIF: сам файл їде разом з обкладинкою
        if (it.t === 'i' && it.m && keys.indexOf(it.m) < 0) keys.push(it.m);
      });
    });
    return keys;
  }

  /* ============================================================
     Малювання
     ============================================================ */

  /* Латиниця навмисно: у геометрії вершини підписують саме так,
     і в підручниках теж — A, B, C, а не А, Б, В. */
  var VERTEX_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  /** Назва вершини без перейменувань: A, B, C… (за абеткою — номер); у кола — центр O, у тіла — A₁, S… */
  function defaultVertexName(it, i) {
    if (it.t === 's') return Solids.names(it.k || 'cube')[i] || '';
    if ((SHAPES[it.sh] || {}).round) return 'O';
    return VERTEX_LETTERS[i] || String(i + 1);
  }

  /** Назва вершини фігури. it.vn — лише перейменовані: {номер вершини: назва}. */
  function vertexName(it, i) { return (it.vn && it.vn[i]) || defaultVertexName(it, i); }

  /* Літера центра — посередині найширшого проміжку між лініями, що виходять із центра o (за годинником від правого боку). */
  function centreDir(it, o) {
    var dirs = [];
    (drawItems || []).forEach(function (x) {
      var g = x.t === 'd' && x.pid === it.id && prims.get(x);
      (g ? g.segs : []).forEach(function (s) {
        if (distToSegment(o[0], o[1], s[0], s[1], s[2], s[3]) > 1) return;
        [[s[0], s[1]], [s[2], s[3]]].forEach(function (p) {
          if (Math.hypot(p[0] - o[0], p[1] - o[1]) > 1) dirs.push(normDeg(Math.atan2(p[1] - o[1], p[0] - o[0]) / D2R));
        });
      });
    });
    var best = { gap: 0, mid: 135 };                 // порожньо — ліворуч унизу
    dirs.sort(function (a, b) { return a - b; }).forEach(function (a, i) {
      var gap = i + 1 < dirs.length ? dirs[i + 1] - a : dirs[0] + 360 - a;
      if (gap > best.gap + 0.01) best = { gap: gap, mid: a + gap / 2 };
    });
    return [Math.cos(best.mid * D2R), Math.sin(best.mid * D2R)];
  }

  /* Біля чого стоять літери фігури. У кола вершин немає — підписуємо центр, як заведено. Але якщо в центрі вже
     стоїть справжня точка, літеру не малюємо: два підписи один на одному виглядають як брудна пляма. */
  function letteredPoints(it, round) {
    if (!round) return shapePoints(it) || [];
    var taken = (drawItems || []).some(function (x) { return x.t === 'o' && x.on && x.on.kind === 'center' && x.on.pid === it.id && x.n; });
    return taken ? [] : [[(it.a[0] + it.a[2]) / 2, (it.a[1] + it.a[3]) / 2]];
  }

  /**
   * Підписи вершин. Літера ставиться назовні від центру фігури, щоб не
   * налазити на саму лінію. Розмір і відступ ділимо на масштаб — тоді
   * підпис лишається однаковим на екрані за будь-якого наближення.
   */
  function drawVertexLabels(ctx, it, scale) {
    var s = scale || 1, round = (SHAPES[it.sh] || {}).round, pts = letteredPoints(it, round), n = pts.length;
    if (!n) return;
    var c = pts.reduce(function (a, p) { return [a[0] + p[0] / n, a[1] + p[1] / n]; }, [0, 0]), away = (round ? 15 : 13) / s;

    ctx.save();
    ctx.font = '700 ' + 15 / s + 'px Manrope, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3 / s;
    ctx.strokeStyle = '#fff';                 // світла обводка, щоб читалось на лінії
    ctx.fillStyle = it.c || '#0D2149';
    if (round) { ctx.beginPath(); ctx.arc(c[0], c[1], 3 / s, 0, Math.PI * 2); ctx.fill(); }      // сам центр
    pts.slice(0, VERTEX_LETTERS.length).forEach(function (p, i) {
      var dir = round ? centreDir(it, p) : unit2(c, p), x = p[0] + dir[0] * away, y = p[1] + dir[1] * away, ch = vertexName(it, i);
      ctx.strokeText(ch, x, y);
      ctx.fillText(ch, x, y);
    });
    ctx.restore();
  }

  /* Обгортка зі збереженням стану полотна. Потрібна тому, що всередині
     виставляються тінь, пунктир і прозорість, а виходів із функції багато —
     без цього налаштування одного об'єкта протікали б на наступний. */
  /* Що зараз малюється. Точка й відрізок посилаються на сусідів по слайду,
     тож їм потрібен весь список — а передавати його через кожен виклик
     означало б змінити підпис усього малювання заради двох видів. */
  var drawItems = null, drawMap = null;

  function setDrawScope(items) {
    drawItems = items || [];
    drawMap = idMap(drawItems);
  }

  Board.setDrawScope = setDrawScope;

  /** Точки штриха, які на цьому масштабі можна розрізнити: здалека сусідні лягають в один піксель. */
  function seenPoints(d, scale) {
    if (scale >= 0.25) return d;             // тут рукопис ще читають
    var step = 0.7 / scale, out = [d[0], d[1]], x = d[0], y = d[1], end = d.length - 2;
    for (var i = 2; i < end; i += 2) {
      if (Math.abs(d[i] - x) < step && Math.abs(d[i + 1] - y) < step) continue;
      out.push(x = d[i], y = d[i + 1]);
    }
    out.push(d[end], d[end + 1]);
    return out;
  }

  /** Штрих цілком поза прямокутником v — [x1, y1, x2, y2] у координатах дошки. */
  function strokeOutside(d, v) {
    var x1 = d[0], x2 = x1, y1 = d[1], y2 = y1;
    for (var i = 2; i < d.length; i += 2) {
      var x = d[i], y = d[i + 1];
      if (x < x1) x1 = x; else if (x > x2) x2 = x;
      if (y < y1) y1 = y; else if (y > y2) y2 = y;
    }
    return x2 < v[0] || x1 > v[2] || y2 < v[1] || y1 > v[3];
  }

  /** Грані розгортки: основи темніші за бічні — так і видно, з чого складається площа. */
  function fillFaces(ctx, frame) {
    ctx.save();
    frame.faces.forEach(function (f) {
      ctx.globalAlpha = (f.base ? 0.24 : 0.1) * Math.min(1, frame.un * 4);
      ctx.beginPath();
      f.pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  function drawItem(ctx, it, scale) {
    ctx.save();
    try { drawItemBody(ctx, it, scale); } finally { ctx.restore(); }
  }

  /* Креслення: його лінії мають бути видні з будь-якої відстані. Написане пером — ні: воно, як папір, меншає цілим. */
  var DRAWN = { g: 1, r: 1, e: 1, l: 1, a: 1, q: 1, c: 1, d: 1, s: 1 };

  /** Товщина лінії w на дошці: на екрані — не менше за 2,4 px, та в маленької фігури — не більше за сорокову її частину (мініатюра слайда). */
  function lineW(it, w, scale) {
    var least = 2.4 / (scale || 1), b = w < least && DRAWN[it.t] && itemBounds(it);
    return b ? Math.max(w, Math.min(least, Math.max(b.x2 - b.x1, b.y2 - b.y1) / 40)) : w;
  }

  function drawItemBody(ctx, it, scale) {
    if (it.t === 'ask') return;
    ctx.strokeStyle = it.c || '#0D2149';
    ctx.fillStyle = it.c || '#0D2149';
    ctx.lineWidth = lineW(it, it.w || 3, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    /* Написане учнем видно як учнівське. Позначка by:'student' ставилася
       давно, але ніде не читалася, тож на дошці все виглядало однаково —
       і відрізнити свій запис від учнівського було неможливо.
       Не перефарбовуємо: колір міг обрати сам учень. Замість цього легкий
       ореол — його видно на будь-якому кольорі й він не заважає читати. */
    if (it.by === 'student') {
      /* Розмиття — у пікселях екрана: масштаб полотна на нього не діє. Ділили
         на масштаб — і здалека ореол ставав плямою в сотні пікселів, а кадр
         тривав секунди. Далі від дошки він меншає разом із написаним. */
      var halo = 9 * Math.min(1, scale || 1);
      if (halo > 1) { ctx.shadowColor = 'rgba(147, 51, 234, .55)'; ctx.shadowBlur = halo; }
    }

    var i, x, y, w, h;

    if (it.t === 'd') {
      var g = prims.get(it);
      if (!g) return;
      var k = 1 / (scale || 1);          // позначки однакові на будь-якому масштабі
      var dw = ctx.lineWidth = lineW(it, it.w || 2, scale);
      ctx.setLineDash(it.dash ? [7 * k, 5 * k] : []);
      g.segs.forEach(function (s) {
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
      });
      // допоміжні лінії (продовження сторони) — завжди пунктиром
      if (g.dashed && g.dashed.length) {
        ctx.setLineDash([6 * k, 5 * k]);
        g.dashed.forEach(function (s) {
          ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke();
        });
        ctx.setLineDash(it.dash ? [7 * k, 5 * k] : []);
      }
      g.circles.forEach(function (c) {
        ctx.beginPath(); ctx.arc(c.c[0], c.c[1], c.r, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.setLineDash([]);

      // квадратик прямого кута
      var m = 11 * k;
      g.right.forEach(function (r) {
        var p1 = [r.at[0] + r.d1[0] * m, r.at[1] + r.d1[1] * m];
        var p2 = [r.at[0] + r.d2[0] * m, r.at[1] + r.d2[1] * m];
        var p3 = [p1[0] + r.d2[0] * m, p1[1] + r.d2[1] * m];
        ctx.lineWidth = Math.max(1, dw * 0.7);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      });

      // рисочки рівних відрізків
      var tl = 7 * k;
      ctx.lineWidth = Math.max(1, dw * 0.9);
      g.ticks.forEach(function (t) {
        ctx.beginPath();
        ctx.moveTo(t[0] - t[2] * tl, t[1] - t[3] * tl);
        ctx.lineTo(t[0] + t[2] * tl, t[1] + t[3] * tl);
        ctx.stroke();
      });

      // характерні точки
      g.dots.forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 3 * k, 0, Math.PI * 2); ctx.fill();
      });
      if (it.nm || it.sl) drawConstructionLabels(ctx, it, g, scale);
      return;
    }

    if (it.t === 'p') {
      if (it.d.length < 4) {
        ctx.beginPath();
        ctx.arc(it.d[0], it.d[1], (it.w || 3) / 2, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      var d = seenPoints(it.d, scale || 1);
      ctx.beginPath();
      ctx.moveTo(d[0], d[1]);
      for (i = 2; i < d.length - 2; i += 2) {
        ctx.quadraticCurveTo(d[i], d[i + 1], (d[i] + d[i + 2]) / 2, (d[i + 1] + d[i + 3]) / 2);
      }
      ctx.lineTo(d[d.length - 2], d[d.length - 1]);
      ctx.stroke();
      return;
    }

    if (it.t === 'q') {
      if (!it.o || !(it.r > 0) || !it.s) return;
      ctx.beginPath();
      // canvas веде дугу за годинниковою (y донизу) — це й наш додатний напрям
      ctx.arc(it.o[0], it.o[1], it.r, it.a0 * D2R, (it.a0 + it.s) * D2R, it.s < 0);
      ctx.stroke();
      return;
    }

    if (it.t === 'l' || it.t === 'a') {
      ctx.beginPath();
      ctx.moveTo(it.a[0], it.a[1]);
      ctx.lineTo(it.a[2], it.a[3]);
      ctx.stroke();
      if (it.t === 'a') {
        var ang = Math.atan2(it.a[3] - it.a[1], it.a[2] - it.a[0]);
        var head = Math.max(10, (it.w || 3) * 3.4);
        ctx.beginPath();
        ctx.moveTo(it.a[2], it.a[3]);
        ctx.lineTo(it.a[2] - head * Math.cos(ang - 0.42), it.a[3] - head * Math.sin(ang - 0.42));
        ctx.moveTo(it.a[2], it.a[3]);
        ctx.lineTo(it.a[2] - head * Math.cos(ang + 0.42), it.a[3] - head * Math.sin(ang + 0.42));
        ctx.stroke();
      }
      return;
    }

    /* Стереометричне тіло.

       Каркас будується заново на кожному малюванні з двох кутів. Тому
       обертання не «перемальовує картинку», а справді повертає тіло:
       невидимі ребра перераховуються й міняються місцями з видимими. */
    if (it.t === 's') {
      var frame = solidFrame(it);
      if (!frame) return;

      var own = Math.max(1.5, it.w || 2), sw = lineW(it, own, scale), far = sw / own;      // far — у скільки разів потовщали здалеку: стільки ж і штрихам пунктиру
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (frame.faces) fillFaces(ctx, frame);
      ctx.lineWidth = sw;
      ctx.beginPath();
      frame.visible.forEach(function (e) { ctx.moveTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); });
      ctx.stroke();

      if ((it.hid !== 0 || frame.faces) && frame.hidden.length) {      // у розгортки це згини: без них не видно, де чия грань
        /* Невидиме — тонше й пунктиром. Однакова товщина зробила б із
           каркаса плутанину: очей не розрізняє, що спереду, а що ззаду. */
        ctx.save();
        ctx.lineWidth = Math.max(1, sw * 0.62);
        ctx.setLineDash([7 * far, 5 * far]);
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        frame.hidden.forEach(function (e) { ctx.moveTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); });
        ctx.stroke();
        ctx.restore();
      }

      /* Переріз малюємо після ребер, але під підписами: заливка не має
         затуляти літери, якими його ж і називають. */
      if (frame.section && frame.section.length > 2) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(frame.section[0][0], frame.section[0][1]);
        for (var q = 1; q < frame.section.length; q++) {
          ctx.lineTo(frame.section[q][0], frame.section[q][1]);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(75,63,219,.16)';
        ctx.fill();
        ctx.strokeStyle = '#4B3FDB';
        ctx.lineWidth = Math.max(2, sw * 1.15);
        ctx.stroke();
        ctx.restore();
      }

      if (frame.cons.length) {
        ctx.save();
        ctx.lineWidth = Math.max(1.4, sw * 0.85);
        frame.cons.forEach(function (c) {
          // висота — суцільна й помітна, решта тонша: інакше каркас губиться
          ctx.strokeStyle = c.k === 'height' ? '#F79009' : '#17B26A';
          ctx.setLineDash(c.k === 'height' ? [] : [6 * far, 4 * far]);
          ctx.beginPath();
          c.segs.forEach(function (e) { ctx.moveTo(e[0], e[1]); ctx.lineTo(e[2], e[3]); });
          ctx.stroke();
        });
        ctx.restore();
      }

      if (it.lb !== 0 && frame.labels.length) {
        var lfs = Math.max(12, sw * 6);
        ctx.font = '600 ' + lfs + 'px "Source Serif 4", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // dx, dy — у який бік відсунути (розгортка): за розміром літер, щоб і на дрібній не лягали на лінії
        frame.labels.forEach(function (L) {
          if (L.name) ctx.fillText(L.name, L.x + L.dx * lfs * 0.95, L.y + L.dy * lfs * 0.8);
        });
      }
      return;
    }

    /* Координатна площина з графіком.

       Малюється кожного разу з нуля з тих самих чисел — тому досить
       посунути точку, і проєкції, січна, дотична й підпис h стають на нові
       місця самі. Нічого не «запамʼятовується» в координатах, бо все, що
       запамʼятали, рано чи пізно розходиться з тим, що показують. */
    if (it.t === 'f') {
      var m = planeMap(it);
      var W = m.win;
      var fn = planeFn(it);
      m.px = Math.min(1 / (scale || 1), (m.x2 - m.x1) / 400);      // піксель екрана в одиницях дошки (на мініатюрі — менше)
      var thin = Math.max(1, (it.w || 2) * 0.5, 0.8 * m.px);
      var fsz = planeFont(it, m, scale || 1);

      var wasCap = ctx.lineCap, wasJoin = ctx.lineJoin;
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      ctx.font = '600 ' + fsz + 'px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      /* «Лише точки» потрібне для сторінки учня: там стала частина
         (осі, сітка, графік) запікається один раз, а рухома — окремими
         кадрами. Інакше кожне положення точки везло б із собою ще й увесь
         графік, і знімок уроку розпух би в десятки разів. */
      if (it.only === 'pts') {
        drawPlanePoints(ctx, it, m, fn, fsz);
        ctx.lineCap = wasCap; ctx.lineJoin = wasJoin;
        return;
      }
      drawSystem('back', ctx, it, m, fsz);

      var stepX = niceStep(W.xb - W.xa), stepY = niceStep(W.yb - W.ya);
      if (Math.abs(m.kx - m.ky) < m.kx * 0.02) stepX = stepY = Math.min(stepX, stepY);      // однакові одиниці — квадратні клітинки

      // ---- сітка
      if (it.grid !== 0) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.lineWidth = thin;
        ctx.beginPath();
        gridTicks(W.xa, W.xb, stepX).forEach(function (t) {
          var g = m.sx(t.v);
          ctx.moveTo(g, m.y1); ctx.lineTo(g, m.y2);
        });
        gridTicks(W.ya, W.yb, stepY).forEach(function (t) {
          var g = m.sy(t.v);
          ctx.moveTo(m.x1, g); ctx.lineTo(m.x2, g);
        });
        ctx.stroke();
        ctx.restore();
      }

      // ---- осі зі стрілками й підписами
      var ox = m.sx(0), oy = m.sy(0);
      var onX = oy >= m.y1 && oy <= m.y2;
      var onY = ox >= m.x1 && ox <= m.x2;
      var head = Math.max(7, (it.w || 2) * 3);

      ctx.lineWidth = Math.max(1.4, (it.w || 2) * 0.9, 1.6 * m.px);
      ctx.beginPath();
      if (onX) { ctx.moveTo(m.x1, oy); ctx.lineTo(m.x2, oy); }
      if (onY) { ctx.moveTo(ox, m.y2); ctx.lineTo(ox, m.y1); }
      ctx.stroke();

      if (onX) {
        ctx.beginPath();
        ctx.moveTo(m.x2, oy);
        ctx.lineTo(m.x2 - head, oy - head * 0.45);
        ctx.moveTo(m.x2, oy);
        ctx.lineTo(m.x2 - head, oy + head * 0.45);
        ctx.stroke();
      }
      if (onY) {
        ctx.beginPath();
        ctx.moveTo(ox, m.y1);
        ctx.lineTo(ox - head * 0.45, m.y1 + head);
        ctx.moveTo(ox, m.y1);
        ctx.lineTo(ox + head * 0.45, m.y1 + head);
        ctx.stroke();
      }

      /* Підписи осей ставимо через стільки поділок, скільки треба, щоб
         числа не наповзали, — тим самим правилом, що й на числовій осі. */
      // leg — площину зроблено панеллю «Графік»: осі з літерами, а число на самому краю рамки не ставимо
      var letters = it.leg != null, tail = Math.max(head * 1.6, letters ? fsz * 1.5 : 0), edge = letters ? fsz * 0.7 : 0;
      if (it.nums !== 0) {
        var everyX = everyNth(m.kx * stepX, fsz * 2.6);
        var everyY = everyNth(m.ky * stepY, fsz * 1.9);

        /* Числа — завжди темні й зі світлою обводкою, хоч якого кольору осі:
           їх читають, а сітка й крива проходять просто крізь них. */
        ctx.save();
        ctx.font = '650 ' + fsz + 'px Manrope, "Segoe UI", system-ui, sans-serif';
        ctx.fillStyle = '#17163A';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = fsz * 0.28;
        var put = function (s, x, y) { ctx.strokeText(s, x, y); ctx.fillText(s, x, y); };
        var axisNum = function (v, step) { return numLabel(v, step).replace('.', ','); };
        var labY = onX ? oy : m.y2;
        gridTicks(W.xa, W.xb, stepX).forEach(function (t) {
          if (t.k % everyX || t.k === 0) return;
          var g = m.sx(t.v);
          if (g > m.x2 - tail || g < m.x1 + edge) return;
          put(axisNum(t.v, stepX), g, labY + fsz * 0.34);
        });
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        var labX = onY ? ox : m.x1;
        gridTicks(W.ya, W.yb, stepY).forEach(function (t) {
          if (t.k % everyY || t.k === 0) return;
          var g = m.sy(t.v);
          if (g < m.y1 + tail || g > m.y2 - edge) return;
          put(axisNum(t.v, stepY), labX - fsz * 0.34, g);
        });
        if (onX && onY) {
          ctx.textAlign = 'right'; ctx.textBaseline = 'top';
          put('0', ox - fsz * 0.28, oy + fsz * 0.3);
        }
        ctx.restore();
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      }

      if (letters) axisNames(ctx, fsz, [onX && ['x', m.x2 - fsz * 0.5, oy + fsz * 0.85], onY && [axisLetter(it), ox - fsz * 0.75, m.y1 + fsz * 0.55]]);

      // ---- прямокутники — під кривою
      if (fn && it.rn > 0) drawRiemann(ctx, it, m, fn, fsz);

      // ---- графіки
      drawCurves(ctx, it, m);
      drawTurns(ctx, it, m, fsz);
      if (fn && it.der) drawCurve(ctx, it, m, function (x) { return Plot.slopeAt(fn, x); }, '#F79009', { dash: [8, 6] });
      if (it.leg) drawLegend(ctx, it, m, fsz);
      drawSystem('front', ctx, it, m, fsz);

      // ---- визначений інтеграл: площа під кривою
      if (fn && it.integ) drawIntegral(ctx, it, m, fn, fsz);

      // ---- точки, проєкції, січна, дотична
      drawPlanePoints(ctx, it, m, fn, fsz);
      if (it.asy) drawAsymptotes(ctx, it, m, fsz);
      drawCrossings(ctx, it, m, fsz);
      if (it.tab && window.ValTable) ValTable.draw(ctx, it, m);

      ctx.lineCap = wasCap; ctx.lineJoin = wasJoin;
      return;
    }

    if (it.t === 'u') { if (window.Trig) Trig.draw(ctx, it, scale || 1); return; }
    if (it.t === 'v') { if (window.Intervals) Intervals.draw(ctx, it, scale || 1); return; }

    /* Геометрична точка. */
    if (it.t === 'o') {
      var pp = window.Points ? Points.at(it, drawMap) : (it.p || null);
      if (!pp) return;
      var pr = pointR(it);

      ctx.beginPath();
      ctx.arc(pp[0], pp[1], pr, 0, Math.PI * 2);
      ctx.fill();

      if (it.n && it.lb !== 0) {
        // літера росте разом із точкою: дрібний підпис біля великої крапки
        // виглядає загубленим
        var pfs = Math.max(12, pr * 2.6);
        ctx.font = '600 ' + pfs + 'px "Source Serif 4", Georgia, serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(it.n, pp[0] + pr * 1.5, pp[1] - pr * 0.8);
      }
      return;
    }

    /* Відрізок між двома точками.

       Своїх координат не має: щоразу питає їх у точок. Тому він не може
       відстати від них — ні коли точку тягнуть, ні коли рухається фігура,
       якій ця точка належить. */
    if (it.t === 'c') {
      var byc = drawMap || {};
      var A = window.Points ? Points.at(byc[it.a1], byc) : null;
      var B2 = window.Points ? Points.at(byc[it.a2], byc) : null;
      if (!A || !B2) return;

      var kd = it.k || 'seg';
      var ends = linkEnds(A, B2, kd);

      var far1 = ctx.lineWidth / (it.w || 3), wasDash = it.dash ? [7 * far1, 5 * far1] : [];
      ctx.save();
      ctx.setLineDash(wasDash);
      ctx.beginPath();
      ctx.moveTo(ends[0][0], ends[0][1]);
      ctx.lineTo(ends[1][0], ends[1][1]);
      ctx.stroke();
      ctx.setLineDash([]);

      // у вектора — вістря на другій точці
      if (kd === 'vec') {
        var an = Math.atan2(B2[1] - A[1], B2[0] - A[0]);
        var hd = Math.max(10, (it.w || 3) * 3.4);
        ctx.beginPath();
        ctx.moveTo(B2[0], B2[1]);
        ctx.lineTo(B2[0] - hd * Math.cos(an - 0.42), B2[1] - hd * Math.sin(an - 0.42));
        ctx.moveTo(B2[0], B2[1]);
        ctx.lineTo(B2[0] - hd * Math.cos(an + 0.42), B2[1] - hd * Math.sin(an + 0.42));
        ctx.stroke();
      }
      ctx.restore();

      if (it.marks === 0) return;
      var mk = linkMarks(drawItems || []);

      // рисочки рівності посередині
      var n2c = mk.ticks[it.id] || 0;
      if (n2c) {
        var mx = (A[0] + B2[0]) / 2, my = (A[1] + B2[1]) / 2;
        var dx2 = B2[0] - A[0], dy2 = B2[1] - A[1];
        var L2c = Math.hypot(dx2, dy2) || 1;
        var ux = dx2 / L2c, uy = dy2 / L2c;
        var nx = -uy, ny = ux;
        var half = Math.max(5, (it.w || 3) * 2.4);
        var gap = Math.max(3, (it.w || 3) * 1.6);

        ctx.beginPath();
        for (var q = 0; q < n2c; q++) {
          var off = (q - (n2c - 1) / 2) * gap;
          var bx = mx + ux * off, by2 = my + uy * off;
          ctx.moveTo(bx - nx * half, by2 - ny * half);
          ctx.lineTo(bx + nx * half, by2 + ny * half);
        }
        ctx.stroke();
      }

      // прямий кут малює той відрізок, який його «тримає»
      mk.right.forEach(function (r) {
        if (r.owner !== it.id) return;
        var m2 = Math.max(9, (it.w || 3) * 3.4);
        var p1 = [r.at[0] + r.d1[0] * m2, r.at[1] + r.d1[1] * m2];
        var p2 = [r.at[0] + r.d2[0] * m2, r.at[1] + r.d2[1] * m2];
        var p3 = [p1[0] + r.d2[0] * m2, p1[1] + r.d2[1] * m2];
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p3[0], p3[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      });
      return;
    }

    /* Числова вісь.

       Малюємо горизонтально від першої точки до другої, незалежно від того,
       як тягнули: похила вісь не буває, а тремтіння руки не має ставати
       частиною побудови. Вертикальна координата береться з початку.

       Ділення рахуються від from до to з кроком step; підписи ставимо не
       під кожним, а через стільки, скільки влізає — інакше на дрібному
       кроці числа наповзають одне на одне й не читаються. */
    if (it.t === 'n') {
      var A = numAxis(it, scale), x1 = A.x1, x2 = A.x2, y = A.y, from = A.from, to = A.to, step = A.step;
      var span = to - from, head = A.head, px = A.px, fs = A.fs, tick = A.tick;
      if (!(span > 0) || x2 - x1 < 4) return;

      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();

      // стрілка праворуч: вісь спрямована в бік зростання
      ctx.beginPath();
      ctx.moveTo(x2, y);
      ctx.lineTo(x2 - head * 0.9, y - head * 0.42);
      ctx.moveTo(x2, y);
      ctx.lineTo(x2 - head * 0.9, y + head * 0.42);
      ctx.stroke();

      var count = Math.round(span / step);
      if (count > 400) return;                      // безглуздо дрібний крок

      /* Крок більший за діапазон: жодне ділення в нього не вміщається, і
         вісь виходила голою рискою з однією поділкою на початку. Замість
         порожнечі показуємо хоча б кінці — з них видно, що вісь жива, а
         крок треба поправити. */
      if (count < 1) { count = 1; step = span; }

      var mode = numFmt(it);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      /* Скільки ділень пропускати між підписами: беремо перше, при якому
         сусідні числа не торкаються.

         Міряємо найширший підпис, а не розмір шрифту: «1000» удвічі ширше
         за «5», і осі на кшталт 0…1000 інакше злипаються в суцільну смугу.
         Міряє та сама функція, що й малює, — інакше вони розійшлися б,
         щойно підпис стане дробом. */
      var widest = 0, deepest = 0, top = y + tick + fs * 0.35;
      for (var w0 = 0; w0 <= count; w0++) {
        var lb = drawNumLabel(ctx, tickLines(from + w0 * step, step, mode), 0, 0, fs, true);
        widest = Math.max(widest, lb.w);
        deepest = Math.max(deepest, lb.h);
      }
      var need = widest + fs * 0.7;                 // сам підпис плюс просвіт

      var everyN = 1;
      while (px * step * everyN < need && everyN < count) everyN++;

      for (var k = 0; k <= count; k++) {
        var v = from + k * step;
        var tx = x1 + (v - from) * px;
        var big = (k % everyN) === 0;

        ctx.beginPath();
        ctx.moveTo(tx, y - (big ? tick : tick * 0.55));
        ctx.lineTo(tx, y + (big ? tick : tick * 0.55));
        ctx.stroke();

        if (big) drawNumLabel(ctx, tickLines(v, step, mode), tx, top, fs, false);
      }

      drawIneq(ctx, it, x1, x2 - head, y, from, to, fs, tick, top + deepest);
      drawNumbers(ctx, it, scale);
      return;
    }

    if (it.t === 'r') {
      ctx.beginPath();
      ctx.rect(Math.min(it.a[0], it.a[2]), Math.min(it.a[1], it.a[3]),
               Math.abs(it.a[2] - it.a[0]), Math.abs(it.a[3] - it.a[1]));
      ctx.stroke();
      return;
    }

    if (it.t === 'e') {
      ctx.beginPath();
      ctx.ellipse((it.a[0] + it.a[2]) / 2, (it.a[1] + it.a[3]) / 2,
        Math.abs(it.a[2] - it.a[0]) / 2, Math.abs(it.a[3] - it.a[1]) / 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    if (it.t === 'g') {
      var sh = SHAPES[it.sh];
      if (!sh) return;
      ctx.beginPath();
      if (sh.round) {
        // еліпс повертати нема сенсу лише тоді, коли він коло; ellipse уміє сам
        ctx.ellipse((it.a[0] + it.a[2]) / 2, (it.a[1] + it.a[3]) / 2,
          Math.abs(it.a[2] - it.a[0]) / 2, Math.abs(it.a[3] - it.a[1]) / 2,
          (it.rot || 0) * Math.PI / 180, 0, Math.PI * 2);
      } else {
        var pts = shapePoints(it);
        if (!pts) return;
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
      }
      if (it.f) { ctx.fillStyle = it.f; ctx.fill(); }
      ctx.strokeStyle = it.c || '#0D2149';
      ctx.stroke();
      if (it.lb) drawVertexLabels(ctx, it, scale);
      if (it.sl || it.ang || it.tk) drawParts(ctx, it, scale);
      return;
    }

    if (it.t === 'x') {
      ctx.font = '500 ' + it.s + 'px Manrope, "Segoe UI", system-ui, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      textRows(it).rows.forEach(function (r) { Text.put(ctx, r.s, it.p[0], it.p[1] + r.y * it.s); });
      return;
    }

    if (it.t === 'i') {
      x = Math.min(it.a[0], it.a[2]); y = Math.min(it.a[1], it.a[3]);
      w = Math.abs(it.a[2] - it.a[0]); h = Math.abs(it.a[3] - it.a[1]);
      var e = imgCache[it.k];
      if (e && e.state === 'ok') {
        ctx.imageSmoothingQuality = 'medium';            // типове «low» зменшує через піксель: зникають мінуси й риски дробів
        if (!it.q) { ctx.drawImage(e.img, x, y, w, h); if (it.m || it.sc) drawPlayBadge(ctx, x, y, w, h, it.sc ? 'scene' : it.mt); return; }
        /* Повернута на q чвертей: рамка вже рівна й помінялась сторонами,
           тож малюємо навколо її центра з розмірами «до повороту». */
        var odd = it.q % 2, dw = odd ? h : w, dh = odd ? w : h;
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(it.q * Math.PI / 2);
        ctx.drawImage(e.img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        if (it.m || it.sc) drawPlayBadge(ctx, x, y, w, h, it.sc ? 'scene' : it.mt);
        return;
      }
      ctx.save();
      ctx.fillStyle = '#F0F5FF';
      ctx.strokeStyle = '#8FB4FF';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, w, h);
      ctx.setLineDash([9, 7]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#7E90AE';
      ctx.font = '600 ' + Math.max(12, Math.min(20, h / 8)) + 'px Manrope, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(e && e.state === 'fail' ? 'картинку не знайдено' : 'завантаження…', x + w / 2, y + h / 2);
      ctx.restore();
    }
  }

  /* Значок на обкладинці відео чи GIF: видно, що це не просто фото, а
     його можна пустити. */
  function drawPlayBadge(ctx, x, y, w, h, mt) {
    var r = Math.max(10, Math.min(w, h) * 0.13);
    var cx = x + w / 2, cy = y + h / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(23,22,58,.62)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    if (/gif|scene/.test(mt || '')) {
      ctx.font = '700 ' + Math.round(r * 0.62) + 'px Manrope, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(mt === 'scene' ? '3D' : 'GIF', cx, cy + 1);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.32, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.5, cy);
      ctx.lineTo(cx - r * 0.32, cy + r * 0.45);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawBackground(ctx, bg, cam, scale, w, h) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    if (bg === 'blank') return;

    var step = 40 * scale;
    while (step < 14) step *= 2;
    while (step > 150) step /= 2;

    var ox = (-cam.x * scale) % step;
    var oy = (-cam.y * scale) % step;
    if (ox < 0) ox += step;
    if (oy < 0) oy += step;

    var x, y;
    if (bg === 'dots') {
      ctx.fillStyle = '#C9D6EA';
      var r = Math.max(0.8, Math.min(1.8, scale * 1.2));
      for (x = ox; x < w; x += step) {
        for (y = oy; y < h; y += step) {
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
      }
      return;
    }

    ctx.strokeStyle = '#E8EEF8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (x = ox; x < w; x += step) { ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, h); }
    for (y = oy; y < h; y += step) { ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(w, Math.round(y) + .5); }
    ctx.stroke();
  }

  /* ============================================================
     Board
     ============================================================ */

  function Board(canvas, opts) {
    var self = this;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = opts || {};
    this.readOnly = !!this.opts.readOnly;

    this.slide = null;
    this.cam = { x: 0, y: 0 };
    this.scale = 1;

    this.tool = 'pen';
    this.shape = 'rect';
    this.color = '#0D2149';
    this.width = 3;
    this.fontSize = 26;
    this.eraserSize = 20;       // діаметр гумки на екрані, px (setEraserSize)
    this._erGrow = 1;           // у скільки разів коло зараз більше за обране (росте зі швидкістю)
    this.eraserWhole = false;   // стирає весь штрих, якого торкнулась, а не лише те, що під колом (setEraserWhole)
    /* Розмір точки живе окремо від товщини пера. На кресленні вершини мають
       бути помітними, а відрізки між ними — тонкими, і одна спільна товщина
       такого поєднання не давала. */
    this.pointSize = 6;
    /* Товщина зʼєднань. 0 означає «рахуй від розміру точки».

       Розчепити розмір точки й товщину пера було правильно, але лишити
       їх без жодного звʼязку — ні: великі вершини й волосяна лінія між
       ними виглядають як помилка. Тож поки товщину не задали руками,
       вона йде за точкою; щойно задали — слухається тільки руки. */
    this.linkWidth = 0;
    this.fillOn = false;
    this.showMeasures = false;  // підписи сторін і кутів — лише за командою
    this.showLabels = true;     // підписи вершин A, B, C — як у підручнику
    this.flipX = false;         // наступна фігура дзеркальна (прямий кут справа)
    /* Корекція почерку вимкнена за замовчуванням: 0 вимк, 1 легка, 2 сильна.
       Раніше стояла сильна — і рукописний текст перетворювався на друкований,
       хоча людина хотіла бачити саме свій почерк. */
    this.smoothing = 0;
    this.hand = null;                              // Hand.memory(): знаки й цифри — охайно; вмикає кабінет (handwriting.js)
    this.evenLines = false;                        // рівняти риски, щойно перо піднялось: вмикає кабінет

    this.selection = [];       // масив виділених об'єктів
    this.draft = null;
    this.band = null;          // рамка виділення
    this.lastPointer = null;   // де курсор був над полотном — туди вставляємо
    this.history = [];
    this.future = [];
    this.histories = {};

    this._raf = null;
    this._pointers = {};
    this._kinds = {};          // pointerId → 'pen' | 'touch' | 'mouse'
    this._penSeen = false;     // на цьому пристрої вже писали стилусом
    this._pinch = null;
    this._touchView = null;    // вигляд полотна до першого дотику жесту — його повертає перо
    this._ink = null;          // шар слайда для письма пером (див. renderInk)
    this._inkOk = false;

    this._onDown = function (e) { self._pointerDown(e); };
    this._onMove = function (e) { self._pointerMove(e); };
    this._onUp = function (e) { self._pointerUp(e); };
    this._onWheel = function (e) { self._wheel(e); };
    this._onResize = function () { self.resize(); };
    this._onCtx = function (e) { e.preventDefault(); };
    // мишу прибрали з дошки — курсор ховається; палець і перо після дотику лишають його на місці
    this._onLeave = function (e) {
      self._hover = null;
      self._placeEraser();
      if (e && e.pointerType && e.pointerType !== 'mouse') return;
      if (self.opts.onCursor) { try { self.opts.onCursor(null); } catch (err) {} }
    };

    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this._onCtx);
    canvas.addEventListener('pointerleave', this._onLeave);
    window.addEventListener('resize', this._onResize);
    // шрифт формул доїхав після першого малюнка — перемалювати ним, а не лишати запасний
    this._onFonts = function () { self.render(); };
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', this._onFonts);
    /* Полотно міняє розмір не лише разом із вікном: телефон повертають,
       згортається стрічка слайдів, зʼявляються й зникають панелі браузера.
       Вікно про це каже не завжди, а саме полотно — завжди. */
    if (window.ResizeObserver) {
      try {
        this._ro = new ResizeObserver(function () { self.resize(); });
        this._ro.observe(canvas);
      } catch (e) { this._ro = null; }
    }

    this.resize();
  }

  Board.prototype.destroy = function () {
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointermove', this._onMove);
    this.canvas.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointercancel', this._onUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.removeEventListener('contextmenu', this._onCtx);
    this.canvas.removeEventListener('pointerleave', this._onLeave);
    this.hideSpots();
    clearTimeout(this._erPeek);
    if (this._erRaf) cancelAnimationFrame(this._erRaf);
    this._eraserEl = null;               // іде разом із шаром
    if (this._peersEl) { this._peersEl.remove(); this._peersEl = null; }
    if (this._lzCv && this._lzCv.remove) { this._lzCv.remove(); this._lzCv = null; }
    if (this._lzSend) clearTimeout(this._lzSend);
    this._closeAllMedia();
    if (this._mediaEl && this._mediaEl.remove) { this._mediaEl.remove(); this._mediaEl = null; }
    if (this._onSceneMsg) { window.removeEventListener('message', this._onSceneMsg); this._onSceneMsg = null; }
    for (var pid in (this.peers || {})) { if (this.peers[pid].timer) clearTimeout(this.peers[pid].timer); }
    this.peers = {};
    window.removeEventListener('resize', this._onResize);
    if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener('loadingdone', this._onFonts);
    if (this._ro) { try { this._ro.disconnect(); } catch (e) {} this._ro = null; }
    if (this._raf) cancelAnimationFrame(this._raf);
    this._ink = null;                    // шар — це кілька мегабайтів памʼяті
  };

  /* ---------- Координати ---------- */

  Board.prototype.toWorld = function (sx, sy) {
    return { x: sx / this.scale + this.cam.x, y: sy / this.scale + this.cam.y };
  };

  Board.prototype.toScreen = function (wx, wy) {
    return { x: (wx - this.cam.x) * this.scale, y: (wy - this.cam.y) * this.scale };
  };

  /** Видима частина слайда в координатах дошки: [x1, y1, x2, y2], цілими. */
  Board.prototype.viewRect = function () {
    var w = (this.cssW || 0) / this.scale, h = (this.cssH || 0) / this.scale;
    return [this.cam.x, this.cam.y, this.cam.x + w, this.cam.y + h].map(Math.round);
  };

  /**
   * Перо торкнулось, а долоня вже лежала й устигла щось почати: потягнути
   * обʼєкт, стерти, виділити рамкою, почати фігуру. Це не дія людини — її
   * скасовуємо цілком, разом із кроком історії. Досі дотики долоні просто
   * забувались, а почате нею лишалось: перетягування «перехоплювало» перо,
   * рамка виділення висіла назавжди, а незакритий крок історії потім
   * забирав із собою чуже під час «кроку назад».
   */
  Board.prototype._dropPalm = function (ids) {
    var self = this;
    function idsOf(list) { return (list || []).map(function (it) { return it && it.id; }); }
    var touched = null;
    if (this.draft) {
      if (this.draft.t !== 'p') this.history.pop();   // крок фігури — верхній, сама фігура ще не лягла
      this.draft = null;
      this._draftBy = null;
    }
    if (this._drag) touched = idsOf(this._drag.items);
    else if (this._resize) touched = idsOf([this._resize.item]);
    else if (this._gscale) touched = idsOf(this._gscale.items);
    else if (this._erasing) touched = (this._erasedIds || []).slice();
    this._drag = this._resize = this._gscale = null;
    this._lzOn = null;
    this._erasing = false;
    this._erasedIds = null;
    svFit = null;
    this.band = null;
    this._placeDown = null;
    this._tapWait = null;                // точка, лінія чи текст, що чекали, поки палець підніметься
    this._eraseWait = null;
    ids.forEach(function (id) { delete self._pointers[id]; delete self._kinds[id]; });
    if (!touched) return;

    // повернути зроблене долонею; чуже, що лягло тим часом, лишається (див. _rebaseTop)
    this._rebaseTop(touched);
    var top = this.history[this.history.length - 1];
    if (top && typeof top === 'object' && !top.add && top.after == null) {
      var now = JSON.stringify(this.slide.items);
      if (top.before !== now) this.slide.items = carry(this.slide.items, JSON.parse(now), JSON.parse(top.before));
      this.history.pop();
      this._replay = true;
      this.changed();
      this._replay = false;
    }
  };

  /** Перо зараз торкається екрана. */
  Board.prototype._penDown = function () {
    for (var id in this._pointers) if (this._kinds[id] === 'pen') return true;
    return false;
  };

  Board.prototype.eventPos = function (e) {
    var r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  Board.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect();
    var touch = coarse();
    /* На телефоні — щонайбільше два пікселі полотна на точку екрана, а не
       три: оком різниці не видно, а полотно разом із шаром письма важило
       втричі більше памʼяті й повільніше малювалось. */
    var dpr = Math.min(window.devicePixelRatio || 1, touch ? 2 : 3);
    // нічого не змінилось (спрацювали і вікно, і спостерігач) — полотно не чіпаємо
    if (r.width === this.cssW && r.height === this.cssH && dpr === this.dpr) return;

    /* Телефон повернули чи сховали панель — посередині екрана лишається те
       саме місце креслення, а не лівий верхній кут: інакше після повороту
       написане зʼїжджало за край. На компʼютері — як і було. */
    var moved = false;
    if (touch && this.cssW && this.cssH && r.width && r.height && this.scale) {
      this.cam.x += (this.cssW - r.width) / (2 * this.scale);
      this.cam.y += (this.cssH - r.height) / (2 * this.scale);
      moved = true;
    }
    this.cssW = r.width;
    this.cssH = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.dpr = dpr;
    // камера зсунулась — панель над виділеним і масштаб теж мають про це знати
    if (moved) this.viewChanged(); else this.render();
  };

  /* ---------- Слайд ---------- */

  Board.prototype.setSlide = function (slide, keepView) {
    if (this.slide && slide && this.slide.id !== slide.id && this.cancelArc) { this.cancelArc(); this._poly = null; }
    // інший слайд — відкриті відео цього слайда закриваються
    if (this.slide && slide && this.slide.id !== slide.id && this._media) this._closeAllMedia();
    this._spotsOnlyOn(slide);
    // ідемо з цього слайда — закріплюємо, яким він був після останньої власної дії
    if (this.slide && this.slide !== slide && this.history) this._closeTop();

    /* Той самий слайд, перечитаний після чужої зміни, — виділення лишається.
       Досі кожен штрих учня мовчки знімав його, а панель виділення висіла:
       «Видалити» чи «Задати сторони» натискались по порожньому. */
    var same = this.slide && slide && this.slide.id === slide.id;
    this.slide = slide;
    if (same) this._keepSelection(); else this.clearSelection(true);
    this.draft = null;
    this.band = null;

    var id = slide ? slide.id : '_none';
    if (!this.histories[id]) this.histories[id] = { undo: [], redo: [] };
    this.history = this.histories[id].undo;
    this.future = this.histories[id].redo;

    this.ensureImages();
    this.syncConstructions();

    if (!keepView) {
      // вигляд іншого слайда перу вже не повертаємо (див. _touchView)
      this._touchView = null;
      var v = slide && slide.view;
      /* Телефон чи планшет, а слайд готували на ноутбуці: збережений вигляд
         ширший за цей екран. Досі він відкривався тим самим масштабом від
         лівого верхнього кута — і на телефоні було видно чверть слайда.
         Тепер той самий прямокутник креслення вміщується в екран. На
         компʼютері — як і було: вигляд саме такий, яким його зберегли. */
      var small = this.cssW && (this.cssW < 700 || coarse());
      var vs = v ? (v.s || 1) : 1;
      var fitK = v && v.w && v.h ? Math.min(this.cssW / v.w, this.cssH / v.h) : 1;
      if (v && v.w && v.h && small && fitK < 1 &&
          (v.w - this.cssW > 40 || v.h - this.cssH > 40)) {
        var cx = (v.x || 0) + v.w / (2 * vs), cy = (v.y || 0) + v.h / (2 * vs);
        this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, vs * fitK));
        this.cam = { x: cx - this.cssW / (2 * this.scale), y: cy - this.cssH / (2 * this.scale) };
        this.viewChanged();
      } else if (v && !v.w && this.cssW && this.cssW < 700 && slide.items && slide.items.length) {
        /* Вигляд, збережений ще без розміру екрана, — майже напевно на
           ноутбуці: на вузькому телефоні показуємо просто все написане.
           Планшет відкриває такий вигляд, як і раніше: на ньому теж готують. */
        this.fit();
      } else if (v) {
        // слайд відкривається саме там, де його залишили при створенні вмісту
        this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, vs));
        this.cam = { x: v.x || 0, y: v.y || 0 };
        this.viewChanged();
      } else if (slide && slide.items && slide.items.length) {
        this.fit();
      } else {
        this.resetView();
      }
    }
    this.render();
  };

  Board.prototype.items = function () { return (this.slide && this.slide.items) || []; };

  /** Перерахувати геометрію всіх побудов слайда з їхніх батьківських фігур. */
  Board.prototype.syncConstructions = function () {
    var items = this.items(), i;
    if (!items.some(function (it) { return it.t === 'd'; })) return;
    var byId = idMap(items), Cn = window.Constructions;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.t !== 'd') continue;
      var parent = byId[it.pid];
      prims.set(it, (parent && Cn) ? Cn.resolve(it, parent) : null);
    }
  };

  /**
   * Додати побудову до фігури. spec: {k, i, a1, a2}.
   * Повертає створений об'єкт або null, якщо побудова неможлива.
   */
  Board.prototype.addConstruction = function (parent, spec) {
    if (!this.slide || !parent || parent.t !== 'g' || !window.Constructions) return null;
    if (!parent.id) parent.id = uid('sh');

    var it = { t: 'd', pid: parent.id, k: spec.k, c: this.color, w: Math.max(2, this.width - 1) };
    if (spec.i != null) it.i = spec.i;
    if (spec.a1 != null) it.a1 = spec.a1;
    if (spec.a2 != null) it.a2 = spec.a2;
    // n — сторін у многокутнику, r2 — частка радіуса для концентричного кола
    if (spec.n != null) it.n = spec.n;
    if (spec.r2 != null) it.r2 = spec.r2;
    if (spec.nm) it.nm = spec.nm;

    var g = window.Constructions.resolve(it, parent);
    if (!g || (!g.segs.length && !g.circles.length)) return null;

    /* Та сама побудова двічі — це просто друга лінія поверх першої: на вигляд
       нічого не змінилось, а прибирати доводиться двічі. Тому мовчки пропускаємо. */
    var dup = this.constructionsOf(parent).filter(function (x) {
      return window.Constructions.sameSpec(x, it);
    })[0];
    if (dup) return dup;

    this.snapshot();
    this.slide.items.push(ided(it));
    prims.set(it, g);
    this.rememberInitialView();
    this.changed();
    return it;
  };

  /* Якою літерою зазвичай звуть основу висоти, медіани, бісектриси. */
  var FOOT = { height: 'HKPEF', median: 'MNKPE', bisector: 'LKDEF' };

  /** Вільна літера для основи побудови: H, а як зайнята — наступна. */
  Board.prototype._footName = function (parent, k) {
    var used = {}, self = this;
    this.namesOf(parent).forEach(function (n) { used[n] = 1; });
    this.items().forEach(function (it) {
      if (it.t === 'o' || (it.t === 'd' && it.pid === parent.id)) self.namesOf(it).forEach(function (n) { used[n] = 1; });
    });
    var free = (FOOT[k] || '').split('').filter(function (c) { return !used[c]; })[0];
    return free || (FOOT[k] ? FOOT[k].charAt(0) + '₁' : '');
  };

  /** Висота, медіана… одним дотиком: немає — додати, є — прибрати. 'added' | 'removed' | null (такої тут не провести). */
  Board.prototype.toggleConstruction = function (parent, spec) {
    var same = this.constructionsOf(parent).filter(function (x) { return window.Constructions.sameSpec(x, spec); })[0];
    if (same) {
      this.snapshot();
      this.slide.items = this.items().filter(function (x) { return x !== same; });
      this.changed();
      return 'removed';
    }
    return this.addConstruction(parent, Object.assign({ nm: this._footName(parent, spec.k) }, spec)) ? 'added' : null;
  };

  /** Побудови, прив'язані до цієї фігури. */
  Board.prototype.constructionsOf = function (parent) {
    if (!parent || !parent.id) return [];
    return this.items().filter(function (x) { return x.t === 'd' && x.pid === parent.id; });
  };

  Board.prototype.ensureImages = function () {
    var self = this;
    ((this.slide && this.slide.items) || []).forEach(function (it) {
      if (it.t === 'i' && it.k && !imgCache[it.k]) loadImage(it.k, function () { self.render(); }, it);
    });
  };

  /* Чи можна цей обʼєкт виділяти, рухати й стирати.

     У кабінеті — будь-який. На сторінці учня — лише написане самим учнем:
     дошку репетитора учень бачить і доповнює, але не зіпсує. Правило задає
     той, хто запускає рушій, через opts.canEdit(обʼєкт). */
  Board.prototype.editable = function (it) {
    return !this.opts.canEdit || !!this.opts.canEdit(it);
  };

  /* ---------- Історія ---------- */

  /* Як у Miro: «крок назад» скасовує лише власну дію, а не повертає весь
     слайд до знімка. Раніше повертав — і разом зі своєю дією стирав усе,
     що тим часом прийшло з іншого пристрою чи від учня.

     Кожен крок памʼятає, яким був слайд до дії (before) і одразу після неї
     (after). Скасування переносить на теперішній слайд лише різницю між
     ними; чуже, що з'явилось пізніше, лишається на місці. */

  Board.prototype.snapshot = function () {
    if (this.readOnly || !this.slide) return;
    /* Попередня дія на цю мить закінчилась — її «одразу після» саме зараз.
       Досі вона лишалась незакритою, і «крок назад» до неї брав «зараз»
       разом із тим, що тим часом написав учень, — і стирав його. */
    // слайд у тексті вже порахований, щоб закрити попередній крок, — той самий і є «до»
    var now = this._closeTop();
    this.history.push({ before: now != null ? now : JSON.stringify(this.slide.items), after: null, ext: this._ext || 0 });
    if (this.history.length > 40) this.history.shift();
    this.future.length = 0;
  };

  /* Крок штриха пера — лише «додано цей штрих», а не копія всього слайда:
     копія — це весь слайд у тексті, на списаному слайді мілісекунди саме
     тоді, коли перо піднялось і от-от торкнеться знову. Крок назад
     прибирає штрих, крок уперед ставить його на те саме місце; чуже, що
     лягло потім, так само не зачіпається. Кликати до того, як штрих ляже. */
  Board.prototype._stepAdd = function (it) {
    if (this.readOnly || !this.slide) return;
    this._closeTop();                          // попередній крок (не штрих) закривається, як і досі
    this.history.push({ add: JSON.stringify(it), id: it.id, at: this.slide.items.length });
    if (this.history.length > 40) this.history.shift();
    this.future.length = 0;
  };

  /** Рука на дошці: жест почався, а його результат ще не лягав на слайд.
      Штрих пера сюди не входить: його крок записується, лише коли перо
      піднялось (див. _pointerUp), тож перераховувати посеред нього нічого. */
  Board.prototype._gesture = function () {
    return !!((this.draft && this.draft.t !== 'p' && this.draft.t !== 'q') || this._drag || this._resize || this._gscale || this._erasing);
  };

  /**
   * Кінець жесту, посеред якого лягло чуже. «До» кроку — стан перед жестом,
   * але без чужого, і «крок назад» від нього прибрав би чуже. Тож «до»
   * перераховуємо: теперішній стан (з чужим), у якому лише зачеплене самим
   * жестом повернуто таким, яким воно було перед ним. touched — номери
   * обʼєктів, які жест створив, змінив чи стер.
   */
  Board.prototype._rebaseTop = function (touched) {
    var top = this.history[this.history.length - 1];
    if (!top || typeof top !== 'object' || !top.rebase) return;
    top.rebase = false;
    var was = {};
    JSON.parse(top.before).forEach(function (it) { if (it && it.id) was[it.id] = it; });
    var hit = {};
    (touched || []).forEach(function (id) { if (id) hit[id] = 1; });
    var out = [], met = {};
    this.items().forEach(function (it) {
      if (!it) return;
      if (it.id && hit[it.id]) {
        met[it.id] = 1;
        if (was[it.id]) out.push(was[it.id]);        // змінене жестом — як було; створене — у «до» немає
        return;
      }
      out.push(it);                                   // решта — як зараз, разом із чужим
    });
    // стерте жестом (гумка) у «до» було
    Object.keys(hit).forEach(function (id) { if (!met[id] && was[id]) out.push(was[id]); });
    top.before = JSON.stringify(out);
    top.ext = this._ext || 0;                          // крок знову свій: changed() його відкриє
  };

  /**
   * Правка вже наявних обʼєктів: колір, товщина, розмір точки, вид лінії.
   * Кликати ДО зміни — інакше «до» вже містить нове, і крок назад нічого не
   * повертає. Серія однакових правок підряд (повзунок, кілька «+»), поки
   * не прийшло чуже, — один крок: інакше повзунок за секунду набивав
   * десятки кроків і витісняв з історії справжні. key = null — без злиття.
   */
  Board.prototype.beginEdit = function (key) {
    if (this.readOnly || !this.slide) return;
    var top = this.history[this.history.length - 1];
    var now = Date.now();
    if (key && top && typeof top === 'object' && top.edit === key && top.ext === (this._ext || 0) &&
        (top.after == null || top.open) && now - (top.at || 0) < 1500) {
      top.at = now;
      return;
    }
    this.snapshot();
    var made = this.history[this.history.length - 1];
    if (made && key) { made.edit = key; made.at = now; }
  };

  /* Закрити верхній крок, якщо він ще не закритий: стан «одразу після дії»
     — теперішній. Крок, після якого нічого не змінилося (тап по фігурі без
     руху, гумка повз, другий палець замість штриха), прибираємо: інакше
     «крок назад» витрачався б на нього, а потім хапав би чуже. */
  /* Повертає слайд у тексті, якщо довелося його порахувати (snapshot бере
     його ж за «до» наступного кроку), інакше null. */
  Board.prototype._closeTop = function () {
    var top = this.history[this.history.length - 1];
    if (!top || typeof top !== 'object' || !this.slide) return null;
    if (top.add) return null;                  // крок штриха знає, що зробив, — закривати нічого
    if (top.after != null && !top.open) return null;
    /* Жест ще триває (перетягування, гумка, фігура): його крок не закривати
       й не викидати — інакше чуже, що прийшло посеред жесту, забирало б у
       нього «крок назад». Позначаємо: наприкінці жесту «до» перерахується
       з урахуванням чужого (див. _rebaseTop). */
    if (this._gesture()) { top.rebase = true; return null; }
    var now = JSON.stringify(this.slide.items);
    if (top.before === now) { this.history.pop(); return now; }
    top.after = now;
    top.open = false;
    return now;
  };

  /* Перенести на items зміну, якою стан from став станом to. Обʼєкти, яких
     ця зміна не стосується, не чіпаємо. */
  function carry(items, from, to) {
    var f = {}, t = {}, i;
    for (i = 0; i < from.length; i++) if (from[i] && from[i].id) f[from[i].id] = from[i];
    for (i = 0; i < to.length; i++) if (to[i] && to[i].id) t[to[i].id] = to[i];
    var out = items.filter(function (it) {
      return !(it && it.id && f[it.id] && !t[it.id]);          // дія додала — прибираємо
    });
    var at = {};
    out.forEach(function (it, n) { if (it && it.id) at[it.id] = n; });
    to.forEach(function (it, n) {
      if (!it || !it.id) return;
      var was = f[it.id];
      if (!was) {                                               // дія стерла — повертаємо
        if (at[it.id] == null) out.splice(Math.min(n, out.length), 0, JSON.parse(JSON.stringify(it)));
        return;
      }
      if (JSON.stringify(was) === JSON.stringify(it)) return;   // дія не чіпала
      if (at[it.id] != null) out[at[it.id]] = JSON.parse(JSON.stringify(it));
    });
    return out;
  }

  function stepOf(e, now) {
    if (typeof e === 'string') return { before: e, after: now };   // запис старого вигляду
    return { before: e.before, after: e.open ? now : (e.after || now) };
  }

  /**
   * Зараз на слайд ляже чуже (з іншого пристрою чи від учня). Спершу
   * запамʼятовуємо, яким слайд був одразу після власної дії, — інакше
   * «крок назад» вважав би чуже своїм.
   */
  Board.prototype.sealHistory = function () {
    /* Будь-який незакритий крок, а не лише позначений «відкритим»:
       перетягування й зміна розміру закінчувались без позначки, і крок
       назад після чужої зміни прибирав чуже. */
    this._closeTop();
    this._ext = (this._ext || 0) + 1;
    this._inkOk = false;                       // і основа кадру вже не та
  };

  Board.prototype.undo = function () {
    if (!this.slide) return false;
    if (this._poly) return this.polyBack();     // недомальована фігура за точками — спершу її вершини
    this._closeTop();                          // порожній верхній крок — не крок
    if (!this.history.length) return false;
    var top = this.history.pop();
    this._replay = true;
    if (top.add) {
      // штрих — прибрати його самого; що лягло потім, лишається як є
      this.slide.items = this.slide.items.filter(function (it) { return !(it && it.id === top.id); });
      this.future.push(top);
    } else {
      var e = stepOf(top, JSON.stringify(this.slide.items));
      this.slide.items = carry(this.slide.items, JSON.parse(e.after), JSON.parse(e.before));
      this.future.push({ before: e.before, after: e.after });
    }
    this._keepSelection();
    this.changed();
    this._replay = false;
    return true;
  };

  Board.prototype.redo = function () {
    if (!this.future.length || !this.slide) return false;
    var e = this.future.pop();
    this._replay = true;
    if (e.add) {
      // штрих — на те саме місце серед інших, якщо його там ще немає
      var it = JSON.parse(e.add), items = this.slide.items;
      if (!items.some(function (x) { return x && x.id === it.id; })) items.splice(Math.min(e.at, items.length), 0, it);
      this.history.push(e);
    } else {
      this.slide.items = carry(this.slide.items, JSON.parse(e.before), JSON.parse(e.after));
      this.history.push({ before: e.before, after: e.after, ext: this._ext || 0 });
    }
    this._keepSelection();
    this.changed();
    this._replay = false;
    return true;
  };

  Board.prototype.canUndo = function () { return !!this._poly || this.history.length > 0; };
  Board.prototype.canRedo = function () { return this.future.length > 0; };

  /* inked — зміна вже домальована в основу кадру (штрих пера, див.
     _inkAppend): решту слайда не перемальовуємо. */
  Board.prototype.changed = function (inked) {
    this.syncConstructions();
    /* Стан одразу після власної дії — для «кроку назад». Лише поки між
       дією й цим моментом не приходило чуже: інакше скасування вважало б
       чуже своїм і прибрало б його. */
    if (!this._replay && this.slide) {
      var top = this.history[this.history.length - 1];
      if (top && typeof top === 'object' && top.ext === (this._ext || 0)) top.open = true;
    }
    if (inked === true) this.renderInk(); else this.render();
    if (this.opts.onChange) this.opts.onChange();
  };

  /* ---------- Вигляд ---------- */

  Board.prototype.resetView = function () {
    this.scale = 1;
    this.cam = { x: -this.cssW / 2, y: -this.cssH / 2 };
    this.viewChanged();
  };

  Board.prototype.viewChanged = function () {
    this.render();
    if (this.opts.onViewChange) this.opts.onViewChange();
  };

  Board.prototype.zoomAt = function (factor, sx, sy) {
    var before = this.toWorld(sx, sy);
    this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this.scale * factor));
    var after = this.toWorld(sx, sy);
    this.cam.x += before.x - after.x;
    this.cam.y += before.y - after.y;
    this.viewChanged();
  };

  Board.prototype.zoomBy = function (factor) {
    this.zoomAt(factor, this.cssW / 2, this.cssH / 2);
  };

  Board.prototype.fit = function () {
    var b = unionBounds(this.items());
    if (!b) { this.resetView(); return; }
    this.showBounds(b);
  };

  /** Показати рамку світу {x1,y1,x2,y2} цілою; maxScale — не наближати понад нього (типово 200 %). */
  /* right — скільки px справа закрито тим, що лежить поверх дошки (колонка
     «Що робив учень»): вписуємо у вільну частину й посередині неї. */
  Board.prototype.showBounds = function (b, maxScale, right) {
    /* Поля по краях на телефоні — від розміру екрана: 60 px з кожного боку
       зʼїдали третину ширини. На компʼютері — ті самі 60, що й були. */
    var pad = this.cssW < 700 || coarse()
      ? Math.max(12, Math.min(60, Math.min(this.cssW, this.cssH) * 0.06))
      : 60;
    var free = this.cssW - (right || 0);
    var w = Math.max(1, b.x2 - b.x1), h = Math.max(1, b.y2 - b.y1);
    var s = Math.min((free - pad * 2) / w, (this.cssH - pad * 2) / h);
    this.scale = Math.max(MIN_SCALE, Math.min(maxScale || 2, s));
    this.cam.x = (b.x1 + b.x2) / 2 - free / (2 * this.scale);
    this.cam.y = (b.y1 + b.y2) / 2 - this.cssH / (2 * this.scale);
    this.viewChanged();
  };

  /** Поставити точку світу в середину екрана, не змінюючи масштабу. */
  Board.prototype.lookAt = function (wx, wy) {
    if (!isFinite(wx) || !isFinite(wy)) return;
    this.cam.x = wx - this.cssW / (2 * this.scale);
    this.cam.y = wy - this.cssH / (2 * this.scale);
    this.viewChanged();
  };

  /* ---------- Виділення ---------- */

  Board.prototype.clearSelection = function (silent) {
    this.selection = [];
    if (!silent && this.opts.onSelect) this.opts.onSelect([]);
  };

  /**
   * Виділене разом із маркерами навколо — у px екрана; null — нічого не виділено.
   * Панель кнопок стає поза цим: лежачи впритул до фігури, вона закривала маркер повороту.
   */
  Board.prototype.selectionFrame = function () {
    var b = this.selectionBounds(), self = this;
    if (!b) return null;
    var P = [{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y2 }].concat(this._handles() || []).map(function (p) { return self.toScreen(p.x, p.y); });
    var xs = P.map(function (p) { return p.x; }), ys = P.map(function (p) { return p.y; });
    // над рамкою графіка — ще й сама формула
    ys = ys.concat(this.selection.filter(function (it) { return it.t === 'f' && it.leg; }).map(function (it) {
      var m = planeMap(it), fsz = planeFont(it, m, self.scale);
      return self.toScreen(m.x1, m.y1 - fsz * legendRise(it, m, fsz)).y;
    }));
    // над віссю — підписи поставлених чисел
    this.selection.filter(function (it) { return it.t === 'n'; }).forEach(function (it) {
      ys = ys.concat(numLabels(it, numAxis(it, self.scale)).map(function (L) { return self.toScreen(L.x, L.y1).y; }));
    });
    return { x1: Math.min.apply(null, xs), y1: Math.min.apply(null, ys), x2: Math.max.apply(null, xs), y2: Math.max.apply(null, ys) };
  };

  /** Виділена фігура — чи та, на якій проведено виділену висоту чи радіус; інакше null. */
  Board.prototype.selectedFigure = function () {
    var s = this.selection.length === 1 ? this.selection[0] : null, id = s && (s.t === 'd' ? s.pid : s.id);
    return this.items().filter(function (x) { return x.t === 'g' && x.id === id; })[0] || null;
  };

  /** Предмети слайда замінили (крок назад, свіжа версія): виділені — ті самі за номером, чого немає — те й не виділено. */
  Board.prototype._keepSelection = function () {
    var was = {};
    this.selection.forEach(function (it) { was[it.id] = 1; });
    this.selection = (this.slide.items || []).filter(function (it) { return it && it.id && was[it.id]; });
  };

  Board.prototype.setSelection = function (items) {
    this.selection = items || [];
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  Board.prototype.selectAll = function () {
    if (this.readOnly) return;
    this.setTool('select');
    this.setSelection(this.items().filter(function (it) { return it.t !== 'ask'; }));
    this.render();
  };

  /** Рамка виділення у світових координатах або null. */
  Board.prototype.selectionBounds = function () {
    this.syncConstructions();
    return unionBounds(this.selection);
  };

  /* Кути спільної рамки кількох виділених обʼєктів — за них група
     збільшується чи зменшується цілком. Рамка малюється з відступом, тож і
     маркери стоять на її кутах, а не всередині. */
  /* Обʼєкти зі своїми маркерами розміру (кути рамки, кінці лінії, вершини).
     Решту — насамперед рукописний штрих — один виділений обʼєкт масштабує
     тією самою рамкою, що й група: інакше його не було як збільшити. */
  var OWN_RESIZE = { o: 1, l: 1, a: 1, n: 1, r: 1, e: 1, i: 1, g: 1, s: 1, f: 1, x: 1, q: 1, u: 1 };
  var NO_SCALE = { c: 1, d: 1 };

  Board.prototype._framed = function () {
    var sel = this.selection;
    if (sel.length > 1) return true;
    return sel.length === 1 && !OWN_RESIZE[sel[0].t] && !NO_SCALE[sel[0].t];
  };

  Board.prototype._groupFrame = function () {
    if (!this._framed()) return null;
    var gb = unionBounds(this.selection);
    if (!gb) return null;
    var pad = 11 / this.scale;
    return { x1: gb.x1 - pad, y1: gb.y1 - pad, x2: gb.x2 + pad, y2: gb.y2 + pad };
  };

  /**
   * Збільшити чи зменшити все виділене в k разів навколо центра рамки —
   * для кнопок на панелі виділення: пальцем за кут не завжди влучиш, а
   * кроком по 10 % зручно підганяти точно.
   */
  Board.prototype.scaleSelection = function (k) {
    if (this.readOnly || !this.selection.length) return;
    var gb = unionBounds(this.selection);
    if (!gb) return;
    this.snapshot();
    var cx = (gb.x1 + gb.x2) / 2, cy = (gb.y1 + gb.y2) / 2;
    this.selection.forEach(function (it) { scaleItemFrom(it, geomOf(it), k, cx, cy); });
    this.syncConstructions();
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  /**
   * Однаковий розмір усього виділеного — висота найбільшого. Пропорції в
   * кожного свої (фото не сплющується), лівий верхній кут лишається на
   * місці. Для кількох фото зошита на одному слайді: їх кладуть як прийшли,
   * і кожне свого розміру.
   */
  Board.prototype.equalizeSelection = function () {
    if (this.readOnly || this.selection.length < 2) return;
    this.syncConstructions();
    var list = this.selection.map(function (it) { return { it: it, b: itemBounds(it) }; })
      .filter(function (e) { return e.b && e.b.y2 - e.b.y1 >= 1 && !NO_SCALE[e.it.t]; });
    if (list.length < 2) return;
    var H = Math.max.apply(null, list.map(function (e) { return e.b.y2 - e.b.y1; }));
    this.snapshot();
    list.forEach(function (e) {
      scaleItemFrom(e.it, geomOf(e.it), H / (e.b.y2 - e.b.y1), e.b.x1, e.b.y1);
    });
    this.syncConstructions();
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  /**
   * Вирівняти виділене в рядок: 'top' — верхні краї по найвищому,
   * 'middle' — середини по вертикалі на середину всієї групи. По
   * горизонталі нічого не зсувається, розміри ті самі.
   */
  Board.prototype.alignSelection = function (mode) {
    if (this.readOnly || this.selection.length < 2) return;
    if (mode !== 'top' && mode !== 'middle') return;
    this.syncConstructions();
    var list = this.selection.map(function (it) { return { it: it, b: itemBounds(it) }; })
      .filter(function (e) { return e.b && !NO_SCALE[e.it.t]; });
    if (list.length < 2) return;
    var top = Math.min.apply(null, list.map(function (e) { return e.b.y1; }));
    var mid = (top + Math.max.apply(null, list.map(function (e) { return e.b.y2; }))) / 2;
    this.snapshot();
    list.forEach(function (e) {
      var dy = mode === 'top' ? top - e.b.y1 : mid - (e.b.y1 + e.b.y2) / 2;
      if (dy) moveItem(e.it, 0, dy);
    });
    this.syncConstructions();
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  /**
   * Рівні проміжки між виділеним: axis 'x' — у рядок зліва направо, 'y' —
   * стовпчиком згори вниз. Перше (крайнє) лишається на місці, порядок той
   * самий, по іншій осі нічого не зсувається. Проміжок — середній із
   * теперішніх; якщо обʼєкти налізли одне на одне — невеликий сталий,
   * щоб вони розійшлися, а не злиплись.
   */
  var DIST_GAP = 24;

  /** Виділене вздовж осі: впорядковане, з розміром і середнім проміжком (налізлі — 0). */
  function rowOf(sel, axis) {
    var lo = axis === 'y' ? 'y1' : 'x1', hi = axis === 'y' ? 'y2' : 'x2';
    var list = sel.map(function (it) { return { it: it, b: itemBounds(it) }; })
      .filter(function (e) { return e.b && !NO_SCALE[e.it.t]; })
      .sort(function (p, q) { return p.b[lo] - q.b[lo]; });
    if (list.length < 2) return null;
    var size = 0;
    list.forEach(function (e) { size += e.b[hi] - e.b[lo]; });
    var span = Math.max.apply(null, list.map(function (e) { return e.b[hi]; })) - list[0].b[lo];
    return { list: list, lo: lo, hi: hi, axis: axis, size: size,
             gap: Math.max(0, (span - size) / (list.length - 1)) };
  }

  /** Перше лишається на місці, далі — підряд із проміжком gap. */
  Board.prototype._layRow = function (row, gap) {
    this.snapshot();
    var at = row.list[0].b[row.hi] + gap;
    for (var n = 1; n < row.list.length; n++) {
      var e = row.list[n], d = round(at - e.b[row.lo]);
      if (d) moveItem(e.it, row.axis === 'y' ? 0 : d, row.axis === 'y' ? d : 0);
      at += (e.b[row.hi] - e.b[row.lo]) + gap;
    }
    this.syncConstructions();
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  Board.prototype.distributeSelection = function (axis) {
    if (this.readOnly || this.selection.length < 2) return;
    this.syncConstructions();
    var row = rowOf(this.selection, axis);
    if (!row) return;
    var gap = Math.round(row.gap);
    this._layRow(row, gap > 0 ? gap : DIST_GAP);
  };

  /**
   * Розсунути (dir = 1) чи зсунути (−1) виділене на крок, лишивши проміжки
   * рівними: як «більше / менше», але не розміру, а відстаней. Вісь —
   * та, уздовж якої обʼєкти розкладені (рядок — вбік, стовпчик — униз);
   * крок — десята частина середнього розміру; зсуваються щонайбільше
   * впритул, не внахлест.
   */
  Board.prototype.spaceSelection = function (dir) {
    if (this.readOnly || this.selection.length < 2) return;
    this.syncConstructions();
    var cs = this.selection.map(itemBounds).filter(Boolean);
    function spread(k1, k2) {
      var c = cs.map(function (b) { return (b[k1] + b[k2]) / 2; });
      return Math.max.apply(null, c) - Math.min.apply(null, c);
    }
    var row = rowOf(this.selection, spread('y1', 'y2') > spread('x1', 'x2') ? 'y' : 'x');
    if (!row) return;
    var step = Math.max(4, row.size / row.list.length * 0.1);
    this._layRow(row, Math.max(0, round(row.gap + (dir < 0 ? -step : step))));
  };

  /**
   * Поміняти виділене місцями: двоє — навхрест, більше — по колу (кожне
   * на наступне місце в порядку читання, останнє — на перше; тиснути
   * далі — крутиться далі). Місця — рядки, як вони лежать: кожен рядок
   * починається з того самого краю, проміжки в ньому ті самі, верхи
   * стають на верхи місць. Тож вузьке й широке фото міняються, і рядок
   * лишається рівним, без дірок і нахлестів.
   */
  Board.prototype.swapSelection = function () {
    if (this.readOnly || this.selection.length < 2) return;
    this.syncConstructions();
    var list = this.selection.map(function (it) { return { it: it, b: itemBounds(it) }; })
      .filter(function (e) { return e.b && !NO_SCALE[e.it.t]; });
    /* Хто міняється. Рамкою разом із фото часто захоплюються рисочки пера
       поруч — і досі кожна ставала «місцем», а фото сідали на їхні місця
       одне на одне. Є хоч два фото — міняються лише фото; немає — лише
       помітні обʼєкти, без крихт (менше десятої частини найбільшого). */
    var area = function (e) { return (e.b.x2 - e.b.x1) * (e.b.y2 - e.b.y1); };
    var imgs = list.filter(function (e) { return e.it.t === 'i'; });
    if (imgs.length >= 2) list = imgs;
    else {
      var big = Math.max.apply(null, list.map(area).concat([0]));
      list = list.filter(function (e) { return area(e) >= big * 0.1; });
    }
    var n = list.length;
    if (n < 2) return;
    var avgH = list.reduce(function (s, e) { return s + (e.b.y2 - e.b.y1); }, 0) / n;
    var cy = function (e) { return (e.b.y1 + e.b.y2) / 2; };
    list.sort(function (p, q) { return cy(p) - cy(q); });
    var rows = [], row = null;
    list.forEach(function (e) {
      if (!row || cy(e) - row.cy > avgH / 2) { row = { cy: cy(e), list: [] }; rows.push(row); }
      row.list.push(e);
    });
    var order = [];
    rows.forEach(function (r) {
      r.list.sort(function (p, q) { return p.b.x1 - q.b.x1; });
      order = order.concat(r.list);
    });
    this.snapshot();
    var k = 0;
    rows.forEach(function (r) {
      var m = r.list.length, first = r.list[0].b, last = r.list[m - 1].b;
      var widths = r.list.reduce(function (s, e) { return s + (e.b.x2 - e.b.x1); }, 0);
      var gap = m > 1 ? (last.x2 - first.x1 - widths) / (m - 1) : 0;
      var x = first.x1;
      r.list.forEach(function (slot) {
        var e = order[(k - 1 + n) % n];      // на це місце — те, що стояло перед ним
        k++;
        var dx = round(x - e.b.x1), dy = round(slot.b.y1 - e.b.y1);
        if (dx || dy) moveItem(e.it, dx, dy);
        x += (e.b.x2 - e.b.x1) + gap;
      });
    });
    this.syncConstructions();
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  /** Поміняти місцями саме ці два — далекі, з іншими між ними. Виділеним
      лишається b: його щойно торкнулись. */
  Board.prototype.swapWith = function (a, b) {
    if (this.readOnly || !a || !b || a === b) return;
    this.selection = [a, b];
    this.swapSelection();
    this.setSelection([b]);
  };

  /**
   * Розкладка кількох фото: однакова висота H, рядками зліва направо з
   * проміжком gap; до чотирьох — одним рядком, далі — майже квадратом,
   * не ширше пʼяти. Рамки — від точки (0, 0), лівий верхній кут.
   */
  Board.gridBoxes = function (sizes, H, gap) {
    var n = sizes.length;
    var cols = n <= 4 ? n : Math.min(5, Math.ceil(Math.sqrt(n)));
    var out = [], x = 0, y = 0;
    sizes.forEach(function (s, i) {
      if (i && i % cols === 0) { x = 0; y += H + gap; }
      var w = s.h > 0 ? H * s.w / s.h : H;
      out.push({ x: x, y: y, w: w, h: H });
      x += w + gap;
    });
    return out;
  };

  /** Файли в тому порядку, що й у теці за назвою: IMG_2 раніше за IMG_10. */
  Board.fileOrder = function (files) {
    return files.slice().sort(function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' });
    });
  };

  /* Коли учень опублікував виділене — «Учень · сьогодні 14:32». Час
     ставить пристрій учня в pubAt, коли запис стає учнівським (student.js).
     Показує лише кабінет репетитора; у старих записів часу немає — тоді ''. */
  var MON = ['січ.', 'лют.', 'бер.', 'квіт.', 'трав.', 'черв.', 'лип.', 'серп.', 'вер.', 'жовт.', 'лист.', 'груд.'];
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dayOf(t, now) {
    var d = new Date(t), n = new Date(now);
    var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    var n0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    var diff = Math.round((n0 - d0) / 86400000);
    if (diff === 0) return 'сьогодні';
    if (diff === 1) return 'учора';
    return d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '');
  }
  function hm(t) { var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); }

  /** Проміжок часу словами: «сьогодні 14:32–14:40», «учора 22:00 – сьогодні 08:15». */
  Board.pubWhen = function (a, b, now) {
    now = now || Date.now();
    var da = dayOf(a, now), db = dayOf(b, now);
    var text = da + ' ' + hm(a);
    if (hm(a) !== hm(b) || da !== db) text += da === db ? '–' + hm(b) : ' – ' + db + ' ' + hm(b);
    return text;
  };

  Board.pubInfo = function (items, now) {
    var ts = (items || []).filter(function (i) { return i && i.by === 'student' && i.pubAt > 0; })
      .map(function (i) { return i.pubAt; });
    if (!ts.length) return '';
    return 'Учень · ' + Board.pubWhen(Math.min.apply(null, ts), Math.max.apply(null, ts), now);
  };

  /* Журнал учня для колонки «Учень» у кабінеті: що він робив, коли й де.
     Фото й текст — кожне окремим рядком; штрихи й креслення, що йшли одне
     за одним (перерва до трьох хвилин) на тому самому слайді, — одним
     «сеансом письма». Новіше зверху; записи до появи pubAt — наприкінці,
     без часу. bounds — куди перейти, щоб це побачити. */
  var LOG_GAP = 3 * 60000;

  Board.studentLog = function (slides) {
    var timed = [], old = [];
    (slides || []).forEach(function (sl, si) {
      var mine = (sl.items || []).filter(function (it) { return it && it.by === 'student'; });
      var draws = [], oldDraw = [];
      mine.forEach(function (it) {
        var kind = { i: 'photo', x: 'text', ask: 'ask' }[it.t] || 'draw';
        if (kind !== 'draw') {
          var e = entry(sl, si, kind, [it]);
          if (it.v) e.text = textStart(it.v);
          (it.pubAt > 0 ? timed : old).push(e);
        } else if (it.pubAt > 0) draws.push(it);
        else oldDraw.push(it);
      });
      draws.sort(function (a, b) { return a.pubAt - b.pubAt; });
      var run = [];
      draws.forEach(function (it) {
        if (run.length && it.pubAt - run[run.length - 1].pubAt > LOG_GAP) { timed.push(entry(sl, si, 'draw', run)); run = []; }
        run.push(it);
      });
      if (run.length) timed.push(entry(sl, si, 'draw', run));
      if (oldDraw.length) old.push(entry(sl, si, 'draw', oldDraw));
    });
    timed.sort(function (a, b) { return b.to - a.to; });
    return timed.concat(old);
  };

  function entry(sl, si, kind, items) {
    var ts = items.map(function (i) { return i.pubAt; }).filter(function (t) { return t > 0; });
    return {
      kind: kind, slide: si, sid: sl.id, n: items.length,
      ids: items.map(function (i) { return i.id; }),
      ink: items.every(function (i) { return i.t === 'p'; }),
      from: ts.length ? Math.min.apply(null, ts) : null,
      to: ts.length ? Math.max.apply(null, ts) : null,
      bounds: unionBounds(items)
    };
  }

  function textStart(v) {
    var s = String(v || '').replace(/\s+/g, ' ').trim();
    return s.length > 40 ? s.slice(0, 39) + '…' : s;
  }

  /**
   * Повернути виділені картинки на чверть оберту: dir = 1 — за годинниковою
   * стрілкою, −1 — проти. Фото з телефона часто лягає боком. Рамка лишається
   * рівною — її сторони міняються місцями навколо центра, а it.q (0…3)
   * каже, скількома чвертями повернуто сам файл.
   */
  Board.prototype.rotateImages = function (dir) {
    if (this.readOnly) return;
    var imgs = this.selection.filter(function (it) { return it.t === 'i'; });
    if (!imgs.length) return;
    this.snapshot();
    imgs.forEach(function (it) {
      var q = (((it.q || 0) + dir) % 4 + 4) % 4;
      if (q) it.q = q; else delete it.q;
      var cx = (it.a[0] + it.a[2]) / 2, cy = (it.a[1] + it.a[3]) / 2;
      var w = Math.abs(it.a[2] - it.a[0]), h = Math.abs(it.a[3] - it.a[1]);
      it.a = [round(cx - h / 2), round(cy - w / 2), round(cx + h / 2), round(cy + w / 2)];
    });
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  /* Перевернути чи повернути обʼєкт відносно точки c. M: { axis: 'x'|'y' } —
     дзеркало, { deg } — поворот за годинником. Написи, фото, графіки
     дзеркалити немає сенсу — вони лише переїжджають на своє місце. */
  function turnItem(it, M, c) {
    var a = (M.deg || 0) * D2R, co = Math.cos(a), si = Math.sin(a);
    function to(x, y) {
      if (M.axis) return M.axis === 'x' ? [2 * c[0] - x, y] : [x, 2 * c[1] - y];
      return [c[0] + (x - c[0]) * co - (y - c[1]) * si, c[1] + (x - c[0]) * si + (y - c[1]) * co];
    }
    function put(q, i, p) { q[i] = round(p[0]); q[i + 1] = round(p[1]); }
    if (it.t === 'c' || it.t === 'd' || (it.t === 'o' && it.on && it.on.pid)) return;      // їдуть за своїми точками й фігурами
    if (it.t === 'o') { it.p = to(it.p[0], it.p[1]).map(round); return; }
    if (it.t === 'l' || it.t === 'a') {
      var A = to(it.a[0], it.a[1]), B = to(it.a[2], it.a[3]);
      put(it.a, 0, A); put(it.a, 2, B);
      return;
    }
    if (it.t === 'p') {
      for (var i = 0; i < it.d.length; i += 2) put(it.d, i, to(it.d[i], it.d[i + 1]));
      return;
    }
    if (it.t === 'q') {
      it.o = to(it.o[0], it.o[1]).map(round);
      it.a0 = roundDeg(normDeg(M.axis === 'x' ? 180 - it.a0 : M.axis ? -it.a0 : it.a0 + M.deg));
      if (M.axis) it.s = -it.s;
      arcBox(it);
      return;
    }
    // решта — рамкою: її середина переїжджає, а поворот і дзеркало лягають на саму фігуру
    var b = it.t === 'x' ? itemBounds(it) : { x1: it.a[0], y1: it.a[1], x2: it.a[2], y2: it.a[3] };
    var m0 = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], m1 = to(m0[0], m0[1]);
    if (it.t === 'g') {
      /* Дзеркало повернутої фігури — це дзеркало самої фігури й поворот у
         другий бік: M·R(θ) = R(−θ)·M. */
      if (M.axis) { var k = M.axis === 'x' ? 'fx' : 'fy'; it[k] = it[k] ? 0 : 1; }
      it.rot = roundDeg(normDeg(M.axis ? -(it.rot || 0) : (it.rot || 0) + M.deg));
    }
    moveItem(it, m1[0] - m0[0], m1[1] - m0[1]);
  }

  /* Кут самого кола не видно — видно радіуси, хорди й точки на ньому: переводимо їхні кути (t → d + k·t).
     Дуга йде від a1 до a2 проти годинника, тож після дзеркала її кінці міняються місцями. */
  function turnOnCircle(items, host, M) {
    if (!(SHAPES[host.sh] || {}).round) return;
    var k = M.axis ? -1 : 1, d = M.axis === 'x' ? 180 : M.axis ? 0 : -M.deg;
    function to(t) { return d + k * t; }
    items.forEach(function (x) {
      if (x.t === 'o' && x.on && x.on.pid === host.id && x.on.kind === 'circle') x.on.t = roundDeg(normDeg(to(x.on.t)));
      if (x.t === 'd' && x.pid === host.id && x.a1 != null) turnEnds(x, to, M.axis);
    });
  }

  var ANGLE = { central: 1, inscang: 1 };                       // дуга від a1 до a2 — лише проти годинникової стрілки

  function turnEnds(x, to, mirror) {
    var a = to(x.a1), lap = normDeg(a) - a, ends = [a + lap];
    if (x.a2 != null) ends.push(to(x.a2) + lap);
    if (mirror && x.k !== 'chord' && x.k !== 'secant') ends.reverse();
    x.a1 = ends[0];
    if (ends.length > 1) x.a2 = ends[1];
    if (x.av != null) x.av = normDeg(to(x.av));
    if (mirror && ANGLE[x.k] && x.nm) x.nm = [x.nm[1], x.nm[0]].concat(x.nm.slice(2));       // і літери міняються кінцями
  }

  /* Що має сенс дзеркалити й крутити: креслення, а не написи й фото. */
  var TURNS = { g: 1, l: 1, a: 1, p: 1, q: 1, o: 1 };

  Board.prototype._turn = function (M) {
    var sel = this.selection, b = !this.readOnly && sel.some(function (it) { return TURNS[it.t]; }) && this.selectionBounds();
    if (!b) return false;
    var c = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    this.snapshot();
    var all = this.items();
    sel.forEach(function (it) { turnItem(it, M, c); turnOnCircle(all, it, M); });
    this.changed();
    if (this.opts.onSelect) this.opts.onSelect(sel);
    return true;
  };

  /** Перевернути виділене: 'x' — зліва направо, 'y' — згори донизу. Кілька обʼєктів — разом, як одне креслення. */
  Board.prototype.mirrorSelection = function (axis) { return this._turn({ axis: axis }); };
  /** Повернути виділене на deg градусів за годинником. */
  Board.prototype.turnSelection = function (deg) { return this._turn({ deg: deg }); };

  /** Вершини, які можна тягнути поодинці. */
  function dragVertices(it) { var P = it.t === 'g' && shapePoints(it); return P && P.length <= 12 ? P : []; }
  function cornerGap(it) { return dragVertices(it).length ? CORNER_GAP : 0; }

  Board.prototype._handles = function () {
    if (this._framed()) {
      var f = this._groupFrame();
      if (!f) return null;
      return [
        { id: 'gnw', x: f.x1, y: f.y1 }, { id: 'gne', x: f.x2, y: f.y1 },
        { id: 'gse', x: f.x2, y: f.y2 }, { id: 'gsw', x: f.x1, y: f.y2 }
      ];
    }
    if (this.selection.length !== 1) return null;
    var it = this.selection[0];
    /* У точки один маркер — вона сама. Тягнення ним не просто пересуває
       точку, а заново шукає, до чого вона липне: так її можна зняти з
       однієї сторони й посадити на іншу. */
    if (it.t === 'o') {
      var hp2 = window.Points ? Points.at(it, drawMap || {}) : it.p;
      return hp2 ? [{ id: 'pt', x: hp2[0], y: hp2[1] }] : null;
    }
    if (it.t === 'l' || it.t === 'a' || it.t === 'n') {
      return [{ id: 'p1', x: it.a[0], y: it.a[1] }, { id: 'p2', x: it.a[2], y: it.a[3] }];
    }
    // дуга: два кінці й радіус посередині
    if (it.t === 'q' && it.o && it.r > 0) {
      var q0 = arcAt(it, it.a0), q1 = arcAt(it, it.a0 + it.s), qm = arcAt(it, it.a0 + it.s / 2);
      return [{ id: 'q0', x: q0[0], y: q0[1] }, { id: 'q1', x: q1[0], y: q1[1] }, { id: 'qr', x: qm[0], y: qm[1] }];
    }
    if (it.t === 'r' || it.t === 'e' || it.t === 'i' || it.t === 'g' || it.t === 'u' || it.t === 'v') {
      var a = it.a;
      var box = [
        { id: 'nw', x: a[0], y: a[1] }, { id: 'ne', x: a[2], y: a[1] },
        { id: 'se', x: a[2], y: a[3] }, { id: 'sw', x: a[0], y: a[3] }
      ];
      if (it.t !== 'g') return box;

      /* У фігури маркерів більше: кут повороту й кожна вершина окремо.
         Кути рамки лишаються — ними міняють розмір; at — де справжній кут. */
      var cx1 = (a[0] + a[2]) / 2, cy1 = (a[1] + a[3]) / 2, gap = cornerGap(it) / this.scale;
      box = box.map(function (p) {
        var out = [p.x + gap * Math.sign(p.x - cx1), p.y + gap * Math.sign(p.y - cy1)], r = rotatePts([out, [p.x, p.y]], it.rot, cx1, cy1);
        return { id: p.id, x: r[0][0], y: r[0][1], at: r[1] };
      });

      var top = Math.min(a[1], a[3]);
      var rh = rotatePts([[cx1, top - gap - 26 / this.scale]], it.rot, cx1, cy1)[0];
      box.push({ id: 'rot', x: rh[0], y: rh[1] });

      dragVertices(it).forEach(function (p, i) { box.push({ id: 'v' + i, x: p[0], y: p[1] }); });
      return box;
    }
    /* У тіла один додатковий маркер — обертання. Він робить одразу обидва
       кути: горизонталь крутить навколо вертикалі, вертикаль нахиляє.
       Двома окремими ручками цим було б неможливо користуватися. */
    if (it.t === 's') {
      var sa = it.a;
      var scx = (sa[0] + sa[2]) / 2;
      var stop = Math.min(sa[1], sa[3]);
      var hs3 = [
        { id: 'nw', x: sa[0], y: sa[1] }, { id: 'ne', x: sa[2], y: sa[1] },
        { id: 'se', x: sa[2], y: sa[3] }, { id: 'sw', x: sa[0], y: sa[3] }
      ];
      if (unfolded(it)) return hs3.concat(unfoldGrip(it, 1 / this.scale));
      hs3.push({ id: 'spin', x: scx, y: stop - 34 });

      /* Вершини многогранника — теж маркери. У круглих тіл вершин немає,
         тож і тягати там нічого. */
      var fr3 = solidFrame(it);
      if (fr3 && fr3.fit && window.Solids && Solids.pointsOf) {
        var all3 = Solids.pointsOf(it.k || 'cube', it.mv);
        all3.forEach(function (p, i) {
          if (p.id.charAt(0) !== 'v') return;             // середини ребер не тягаємо
          var pr = Solids.project(p.p, fr3.fit.yaw, fr3.fit.pitch);
          var b3 = fr3.fit.toBoard(pr);
          hs3.push({ id: 'sv' + i, x: b3[0], y: b3[1] });
        });
      }
      return hs3;
    }

    if (it.t === 'f') return planeHandles(it);
    if (it.t === 'x') {
      // напис тягнеться за кути так само, як фігура — змінюється кегль
      var b = itemBounds(it);
      if (!b) return null;
      return [
        { id: 'nw', x: b.x1, y: b.y1 }, { id: 'ne', x: b.x2, y: b.y1 },
        { id: 'se', x: b.x2, y: b.y2 }, { id: 'sw', x: b.x1, y: b.y2 }
      ];
    }
    return null;
  };

  /* У площини маркери трьох сортів: кути змінюють розмір, а точки на графіку й рівень a = … — те, заради чого вона й
     потрібна. Тягнення йде тим самим механізмом, що й тягнення кутів, тож нічого нового вчити не треба: взявся й повів. */
  function planeHandles(it) {
    var a = it.a, m = planeMap(it);
    return [
      { id: 'nw', x: a[0], y: a[1] }, { id: 'ne', x: a[2], y: a[1] },
      { id: 'se', x: a[2], y: a[3] }, { id: 'sw', x: a[0], y: a[3] }
    ].concat(pointHandles(it, m), levelShown(it) ? { id: 'flev', x: a[2], y: m.sy(it.lev) } : [], turnHandles(it, m), familyHandle(it, m));
  }
  /** Маркери повороту: 'tu' — крутити, 'tc' — центр. */
  function turnHandles(it, m) {
    var q = turning(it), h = q && Turn.hand(q.t, m);
    return h ? [{ id: 'tu', x: h.e[0], y: h.e[1], th: h.deg }, { id: 'tc', x: h.c[0], y: h.c[1] }] : [];
  }
  /** Точка, що котиться (доки крива в рамці), або дві — кінці січної. */
  function pointHandles(it, m) {
    var g = dotFn(it), f = it.pts !== 0 && (it.one ? g && fnOf(g.ex) : planeFn(it));
    if (!f) return [];
    return [['fx1', planeP1(it)], ['fx2', planeP2(it)]].slice(0, it.one ? 1 : 2)
      .filter(function (p) { return it.one ? inFrame(f, m.win, p[1]) : !isNaN(f(p[1])); })
      .map(function (p) { return { id: p[0], x: m.sx(p[1]), y: m.sy(f(p[1])) }; });
  }

  /** Чи є на площині рівень a = … і чи видно його в рамці. */
  function levelShown(it) { return !!window.PlaneSys && PlaneSys.shows(it, planeWin(it)); }
  Board.levelShown = levelShown;
  Board.planeWin = planeWin;

  /* Точку котять, рівень тягнуть — учень бачить це одразу: де вони, їде живим каналом (opts.onRoll → showRoll). Сама правка
     записується, коли відпустили. */
  Board.prototype._rolled = function (it) {
    var self = this;
    if (!this.opts.onRoll || this._rollSend) return;
    this._rollSend = setTimeout(function () {
      self._rollSend = null;
      var x = self.items().filter(function (y) { return y.id === it.id; })[0];      // крок назад міг підмінити обʼєкт
      if (x) self.opts.onRoll(Object.assign({ sl: self.slide.id, id: x.id }, LIVE[x.t].say(x)));
    }, 70);
  };

  /* Що ведуть рукою: тип обʼєкта → say — що про це їде учневі, take — поставити так само там (false — чисел немає). */
  var LIVE = {
    f: {
      say: function (it) {
        var rows = graphFns(it).map(function (g, i) { return g.tu && [i, g.ex, g.tu]; }).filter(Boolean);
        return Object.assign({ x: it.p1, f: it.pf || 0 }, typeof it.lev === 'number' ? { p: it.lev } : {}, it.turn && rows.length ? { r: rows } : {}, it.pv ? { v: it.pv } : {});
      },
      take: function (it, m) {
        var x = parseFloat(m.x), p = parseFloat(m.p), n = takeTurns(it, m.r) || takeValues(it, m.v);
        if (isFinite(x)) { it.p1 = x; it.pf = Number(m.f) || 0; }
        if (isFinite(p)) it.lev = p;
        return isFinite(x) || isFinite(p) || n;
      }
    },
    s: {
      key: 'un',
      say: function (it) { return { un: it.un || 0, a: it.a }; },
      take: function (it, m) {
        var un = parseFloat(m.un);
        if (!isFinite(un)) return false;
        if (Array.isArray(m.a) && m.a.length === 4 && m.a.every(function (x) { return typeof x === 'number' && isFinite(x); })) it.a = m.a;
        if (un > 0) it.un = un; else delete it.un;
        return true;
      }
    },
    u: {
      key: 'th',
      say: function (it) { return { th: it.th }; },
      take: function (it, m) { var th = parseFloat(m.th); if (isFinite(th)) it.th = th; return isFinite(th); }
    },
    v: {
      say: function (it) { return { pr: it.pr }; },
      take: function (it, m) { var pr = parseFloat(m.pr); if (isFinite(pr)) it.pr = pr; return isFinite(pr); }
    }
  };

  /** Числа літер, які поставив репетитор: { a: 3 }. Чи є серед них придатні. */
  function takeValues(it, v) {
    var good = Object.keys(Object(v)).filter(function (l) { return /^[a-zα-ω]\w?$/i.test(l) && typeof v[l] === 'number' && isFinite(v[l]); });
    good.forEach(function (l) { setValue(it, l, v[l]); });
    return good.length > 0;
  }

  /** Рядки, які повернув репетитор: [[номер, формула, поворот], …]. Чи є серед них придатні. */
  function takeTurns(it, list) {
    var fns = graphFns(it), good = (Array.isArray(list) ? list : []).filter(function (r) {
      return Array.isArray(r) && typeof r[0] === 'number' && fns[r[0]] && typeof r[1] === 'string' && goodTurn(r[1], r[2]);
    });
    good.forEach(function (r) { fns[r[0]].ex = r[1]; fns[r[0]].tu = r[2]; });
    if (good.length) putRows(it, fns);
    return good.length > 0;
  }

  /** Репетитор котить точку, тягне рівень, веде точку колом: показати це там. Не правка — в історію й на сервер не йде. */
  Board.prototype.showRoll = function (m) {
    var here = m && this.slide && m.sl === this.slide.id;
    var it = here && this.items().filter(function (x) { return x.id === m.id && LIVE[x.t]; })[0];
    var fit = it && m.from != null && fitOf(this._spun(it));
    if (!it || !LIVE[it.t].take(it, m)) return;
    if (m.from != null) this._spinFrom(it, Number(m.from), fit);      // їде туди сама: точка кола (turnTrig), грані тіла (unfold)
    if (!this.draft) this.render();                              // саме пише — перемалюється разом зі штрихом
  };

  /**
   * Що на площині hit можна вести, взявши тут (w): 'flev' — рівень a = …, 'fx1' — точку, 'tu' — поворот, 'pv' —
   * літеру у формулі (усі три беруться й за саму криву); нічого — ''.
   */
  Board.prototype._gripAt = function (w, hit) {
    if (!hit || hit.t !== 'f' || this._inBunch(hit)) return '';
    var m = planeMap(hit), px = 1 / this.scale, reach = this._coarse ? 20 : 9;
    if (levelShown(hit) && Math.abs(m.sy(hit.lev) - w.y) <= reach * px) return 'flev';
    if (onCurve(hit, m, w, px, reach)) return 'fx1';
    return curveUnder(hit, w, px, reach) >= 0 ? 'tu' : familyUnder(hit, w, px, reach) >= 0 ? 'pv' : '';
  };
  /** Чи виділено обʼєкт разом з іншими: тоді тягнуть усі, а не його маркер. */
  Board.prototype._inBunch = function (it) { return this.selection.length > 1 && this.selection.indexOf(it) >= 0; };
  /** Чи є на площині точка, що котиться, а поруч із w (ближче, ніж reach пікселів) — крива: за неї точку й беруть. */
  function onCurve(it, m, w, px, reach) {
    return !!it.one && it.pts !== 0 && curvesOf(it).some(function (g) { var f = fnOf(g.ex), p = f && nearOnCurve(f, m, w.x, w.y, px); return p && p.d <= reach; });
  }

  /** Натиснули на рівень, на точку графіка чи на саму криву: далі вони йдуть за рукою. */
  Board.prototype._startRoll = function (e, w) {
    var it = !e.shiftKey && e.button === 0 && this._hitTest(w.x, w.y), id = it && this._gripAt(w, it);
    if (!id) return false;
    if (this.selection.length !== 1 || this.selection[0] !== it) this.setSelection([it]);
    this.snapshot();
    this._resize = { id: id, item: it, dx: 0, dy: 0, from: w };
    PLANE[id].grab(it, this._resize, w, 1 / this.scale);
    this.render();
    return true;
  };

  /** Хто малює й веде обʼєкт із точкою: коло — Trig, метод інтервалів — Intervals; решта — null. */
  function leader(it) { return (it && { u: window.Trig, v: window.Intervals }[it.t]) || null; }

  /** За що взяли точку на малюнку hit тут (w): 'circle', 'graph' — коло, 'pr' — пробна точка; '' — за весь малюнок або це не воно. */
  Board.prototype._turnAt = function (w, hit) {
    if (!leader(hit) || (this.selection.length > 1 && this.selection.indexOf(hit) >= 0)) return '';
    return leader(hit).grab(hit, w.x, w.y, (this._coarse ? 28 : 18) / this.scale);
  };

  /** Натиснули на точку кола, його графіка чи осі інтервалів: далі вона йде за рукою, а сам малюнок стоїть. */
  Board.prototype._startTurn = function (e, w) {
    var it = e.shiftKey ? null : this._hitTest(w.x, w.y), how = this._turnAt(w, it);
    if (!how) return false;
    this.setSelection([it]);
    this.snapshot();
    this._resize = { id: 'th', item: it, how: how, t0: leader(it).layout(it).t0, first: true };
    this._dragHandle(w, false, e.altKey);
    this.render();
    return true;
  };

  /* Що ведуть на площині. grab — узялись за саму лінію, а не за маркер; lead — веде рука w. rz — за що взялись,
     px — піксель екрана, free — не липнути. */
  var PLANE = {
    flev: {
      grab: function (it, rz, w) { rz.dy = planeMap(it).sy(it.lev) - w.y; },
      lead: function (it, rz, w, px, free) { slideLevel(it, w.y + rz.dy, px, free); }
    },
    fx1: {
      grab: function (it, rz, w, px) { rollPoint(it, w.x, w.y, px, false); },
      lead: function (it, rz, w, px, free) { rollPoint(it, w.x, w.y, px, free); }
    },
    tu: {
      grab: function (it, rz, w, px) { it.ti = curveUnder(it, w, px, Infinity); rz.th = bearing(it, turning(it), w, px); },
      lead: turnTo
    },
    pv: {
      grab: function (it, rz, w, px) { rz.row = familyUnder(it, w, px, Infinity); },
      lead: function (it, rz, w, px, free) { leadFamily(it, rz, { x: w.x + rz.dx, y: w.y + rz.dy }, px, free); }
    },
    tc: { lead: function (it, rz, w, px, free) { moveCentre(it, w.x + rz.dx, w.y + rz.dy, px, free); } }
  };

  /** Маркер, за який тягнуть, — під руку; free — без прилипання (у кола вільно з Alt). */
  Board.prototype._dragHandle = function (w, free, alt) {
    var rz = this._resize, it = rz.item, rot = it.rot || 0;
    if (rz.how) {
      if (rz.how === 'pr') it.pr = Intervals.drag(it, w.x);
      else it.th = Trig.drag(it, rz.how, w.x, w.y, { px: 1 / this.scale, free: alt, t0: rz.t0, first: rz.first });
      rz.first = false;
      this._rolled(it);
      return;
    }
    if (rz.id === 'unf') {
      var tr = unfoldGrip(it, 1 / this.scale).track, un = (w.x + rz.dx - tr[0]) / (tr[1] - tr[0]);
      it.un = un > 0.97 ? 1 : Math.max(0.01, Math.round(un * 1000) / 1000);      // нуль — лише коли відпустять (_lift): складене повзунка не має
      this._rolled(it);
      return;
    }
    var part = it.t === 'f' && (rz.id !== 'fx1' || it.one) && PLANE[rz.id];
    if (part) { part.lead(it, rz, w, 1 / this.scale, free); this._rolled(it); }
    else resizeByHandle(it, rz.id, w.x + rz.dx, w.y + rz.dy, free);
    if (rz.id === 'rot') turnOnCircle(this.items(), it, { deg: (it.rot || 0) - rot });
  };

  Board.prototype._handleAt = function (x, y) {
    var hs = this._handles();
    if (!hs) return null;
    // палець закриває маркер, у який цілиться: 24 px замість 10 (маркер і намальовано більшим)
    var tol = HANDLE_PX * (this._coarse ? 2.4 : 1) / this.scale;

    /* Беремо НАЙБЛИЖЧИЙ, а не перший підхожий. На віддаленому масштабі
       допуск у світових одиницях великий, і в нього потрапляє одразу
       кілька маркерів — тоді завжди вигравав той, що стоїть першим у
       списку, тобто кут рамки, а не та вершина, за яку взялися. */
    var best = null, bestD = Infinity;
    for (var i = 0; i < hs.length; i++) {
      var d = Math.hypot(x - hs[i].x, y - hs[i].y);
      if (d <= tol && d < bestD) { bestD = d; best = hs[i]; }
    }
    return best;
  };

  /**
   * Масштабування напису за кутовий маркер. Кегль змінюється пропорційно,
   * протилежний кут лишається на місці — як у геометричної фігури.
   */
  function resizeText(it, id, wx, wy) {
    var b = itemBounds(it);
    if (!b) return;
    var w0 = Math.max(1e-6, b.x2 - b.x1), h0 = Math.max(1e-6, b.y2 - b.y1);

    var ax, ay;
    if (id === 'nw') { ax = b.x2; ay = b.y2; }
    else if (id === 'ne') { ax = b.x1; ay = b.y2; }
    else if (id === 'se') { ax = b.x1; ay = b.y1; }
    else { ax = b.x2; ay = b.y1; }

    // беремо більшу зміну, щоб текст не деформувався
    var f = Math.max(Math.abs(wx - ax) / w0, Math.abs(wy - ay) / h0);
    f = Math.max(0.1, Math.min(30, f));

    var ns = Math.max(6, Math.min(400, Math.round(it.s * f)));
    if (ns === it.s) return;
    var k = ns / it.s;
    it.s = ns;

    var nw = w0 * k, nh = h0 * k;
    var x1 = (id === 'nw' || id === 'sw') ? ax - nw : ax;
    var y1 = (id === 'nw' || id === 'ne') ? ay - nh : ay;
    it.p[0] = round(x1);
    it.p[1] = round(y1 + textRows(it).up * it.s);
  }

  var svFit = null;      // зафіксоване перетворення, поки тягнуть вершину тіла

  function resizeByHandle(it, id, wx, wy, free) {
    if (it.t === 'x') { resizeText(it, id, wx, wy); return; }
    /* Дуга: кінець веде свій промінь, другий лишається на місці, напрям
       обходу той самий; середина — радіус. Прилипає до 90°/180°/270°. */
    if (it.t === 'q') {
      var ang = Math.atan2(wy - it.o[1], wx - it.o[0]) / D2R;
      if (id === 'qr') { it.r = Math.max(1, round(Math.hypot(wx - it.o[0], wy - it.o[1]))); arcBox(it); return; }
      var pos = it.s >= 0;
      if (id === 'q1') {
        var dd = normDeg(ang - it.a0);
        it.s = pos ? (dd || 360) : (dd ? dd - 360 : -360);
      } else if (id === 'q0') {
        var end = it.a0 + it.s;
        var d2 = normDeg(end - ang);
        it.a0 = roundDeg(free ? Math.round(ang / 15) * 15 : ang);
        it.s = pos ? (d2 || 360) : (d2 ? d2 - 360 : -360);
      }
      it.s = roundDeg(snapSweep(it.s, it.a0, [], free));
      arcBox(it);
      return;
    }

    /* Точка ходить лише вздовж графіка: вертикаль задає сама функція.
       Тому беремо з миші тільки x — інакше точка зʼїжджала б із кривої,
       а це вже не та побудова. */
    if (id === 'fx1' || id === 'fx2') {
      var pm = planeMap(it);
      var mv = pm.mx(wx);
      var lim = (pm.win.xb - pm.win.xa) * 0.002;
      mv = Math.max(pm.win.xa + lim, Math.min(pm.win.xb - lim, mv));
      mv = Math.round(mv * 1000) / 1000;
      if (id === 'fx1') it.p1 = mv; else it.p2 = mv;
      return;
    }

    /**
     * Вершина тіла в просторі.
     *
     * Мишею задаються дві координати з трьох, і третю вигадувати не можна:
     * вершина щоразу від'їжджала б у глибину сама собою. Тому глибину
     * лишаємо ту, що була, — миша рухає вершину в площині екрана. Рух
     * уздовж третьої осі є окремо: із Shift вертикаль миші стає висотою.
     */
    if (id.charAt(0) === 's' && id.charAt(1) === 'v' && it.t === 's') {
      var vi3 = Number(id.slice(2));
      /* Перетворення фіксуємо на весь час тягнення. Рух вершини змінює
         межі каркаса, а з ними масштаб і зсув — і вершина щоразу сідала б
         не туди, куди її ведуть, бо картинка під курсором уже інша. */
      if (!svFit) {
        var fr0 = solidFrame(it);
        if (!fr0 || !fr0.fit) return;
        svFit = fr0.fit;
      }
      var fr = { fit: svFit };
      if (!window.Solids) return;

      var all = Solids.pointsOf(it.k || 'cube', it.mv);
      var p0 = all[vi3];
      if (!p0 || p0.id.charAt(0) !== 'v') return;

      var yaw3 = fr.fit.yaw, pitch3 = fr.fit.pitch;
      var was3 = Solids.project(p0.p, yaw3, pitch3);
      var loc = fr.fit.fromBoard(wx, wy);

      var np;
      if (free) {
        // Shift: рухаємо лише по висоті, решта лишається
        np = [p0.p[0], p0.p[1], p0.p[2] + (was3[1] - loc[1])];
      } else {
        np = Solids.unproject(loc[0], loc[1], was3[2], yaw3, pitch3);
      }

      np = np.map(function (q) { return Math.max(-4, Math.min(4, Math.round(q * 1e4) / 1e4)); });
      it.mv = it.mv || {};
      it.mv[String(vi3)] = np;
      return;
    }

    /* Обертання тіла. Горизонтальний зсув — навколо вертикалі, вертикальний
       — нахил. Нахил обмежуємо: за межами приблизно ±80° тіло стає плоским
       і читати його неможливо. */
    if (id === 'spin' && it.t === 's') {
      var ccx = (it.a[0] + it.a[2]) / 2;
      var ctop = Math.min(it.a[1], it.a[3]);
      var base = window.Solids && Solids.KINDS[it.k || 'cube'];
      var y0 = typeof it.yaw === 'number' ? it.yaw : ((base && base.yaw0) || 28);
      it.yaw = Math.round((((wx - ccx) * 0.55) % 360 + 360) % 360 * 10) / 10;
      it.pitch = Math.max(-80, Math.min(80,
        Math.round((22 + (ctop - 34 - wy) * 0.35) * 10) / 10));
      return;
    }

    /* Поворот: кут рахуємо від центра до миші. Із Shift — кроками по 15°,
       щоб «рівно на 90» не доводилося ловити рукою. */
    if (id === 'rot') {
      var rcx = (it.a[0] + it.a[2]) / 2, rcy = (it.a[1] + it.a[3]) / 2;
      var ang = Math.atan2(wy - rcy, wx - rcx) * 180 / Math.PI + 90;
      if (!free) ang = Math.round(ang / 15) * 15;
      it.rot = Math.round(((ang % 360) + 360) % 360 * 10) / 10;
      return;
    }

    /* Тягнення однієї вершини. Фігура перестає бути «правильним
       трикутником із набору» й стає своєю власною: зберігаємо всі вершини
       як частки рамки, і далі вона живе цими числами. */
    if (id.charAt(0) === 'v' && it.t === 'g') {
      var vi = Number(id.slice(1));
      var raw = shapePoints(it);            // уже повернуті, у координатах дошки
      if (!raw || !(vi >= 0 && vi < raw.length)) return;

      raw = raw.slice();
      raw[vi] = [wx, wy];
      var px = unitOf(it);

      /* Поворот вбудовуємо у самі вершини й обнуляємо кут. Інакше після
         зміни вершин зсувається центр рамки, навколо якого крутиться
         фігура, — і точка сідає не туди, куди її вели. Фігура від цього
         нічого не втрачає: вона просто стає своєю власною. */
      it.rot = 0;

      var vxs = raw.map(function (p) { return p[0]; });
      var vys = raw.map(function (p) { return p[1]; });
      var bx1 = Math.min.apply(null, vxs), bx2 = Math.max.apply(null, vxs);
      var by1 = Math.min.apply(null, vys), by2 = Math.max.apply(null, vys);
      if (bx2 - bx1 < 8 || by2 - by1 < 8) return;    // вершини злиплися — не приймаємо

      it.pts = normalizePoints(raw).pts;
      it.a = [bx1, by1, bx2, by2];
      if (it.u) it.u = (bx2 - bx1) / px;
      it.fx = 0; it.fy = 0;      // дзеркала вже враховані у збережених вершинах
      return;
    }

    if (id === 'pt' && it.t === 'o') {
      var snap = window.Points
        ? Points.snap(wx, wy, (drawItems || []).filter(function (x) { return x !== it; }))
        : { p: [wx, wy] };
      it.p = [round(snap.p[0]), round(snap.p[1])];
      if (snap.on) it.on = snap.on; else delete it.on;
      return;
    }

    if (id === 'p1') { it.a[0] = round(wx); it.a[1] = round(wy); return; }
    if (id === 'p2') { it.a[2] = round(wx); it.a[3] = round(wy); return; }

    var x1 = Math.min(it.a[0], it.a[2]), y1 = Math.min(it.a[1], it.a[3]);
    var x2 = Math.max(it.a[0], it.a[2]), y2 = Math.max(it.a[1], it.a[3]);

    var ax, ay;
    if (id === 'nw') { ax = x2; ay = y2; }
    else if (id === 'ne') { ax = x1; ay = y2; }
    else if (id === 'se') { ax = x1; ay = y1; }
    else { ax = x2; ay = y1; }

    var nw = Math.abs(wx - ax), nh = Math.abs(wy - ay);

    var aspect = 0;
    if (it.t === 'i' && it.r) aspect = it.q % 2 ? 1 / it.r : it.r;   // r — пропорції самого файлу
    else if (it.t === 'g' && it.u) aspect = Math.abs((it.a[2] - it.a[0]) / (it.a[3] - it.a[1])) || 1;      // за умовою — точна: лише більша чи менша
    else if (it.t === 'g' && SHAPES[it.sh] && SHAPES[it.sh].lock) aspect = SHAPES[it.sh].ar || 1;
    else if (leader(it)) { aspect = leader(it).aspect(it); free = false; }
    if (aspect && !free) {
      if (nw / aspect > nh) nh = nw / aspect; else nw = nh * aspect;
    }
    nw = Math.max(10, nw); nh = Math.max(10, nh);

    var sx = wx >= ax ? 1 : -1, sy = wy >= ay ? 1 : -1;
    it.a[0] = round(ax); it.a[1] = round(ay);
    it.a[2] = round(ax + sx * nw); it.a[3] = round(ay + sy * nh);
  }

  /**
   * Якої частини фігури торкнулись: { k: 's', i } — сторона, { k: 'v', i } —
   * вершина чи її кут, { k: 'r', a } — коло (a — кут у градусах, як у школі),
   * { k: 'd', it } — її побудова it. hold — торкнулись не самої лінії, а підпису
   * чи середини кута: звичайне виділення тут нічого б не знайшло.
   */
  Board.prototype.partAt = function (it, x, y) {
    var tol = (this._coarse ? 22 : 12) / this.scale, w = [x, y], best = null, bd = tol;
    var scale = this.scale, items = this.items(), line = this._lineAt(it, x, y, tol);
    var lines = this.constructionsOf(it).map(function (c) { return lineLabel(c, scale, items); }).filter(Boolean);
    var lab = partLabels(it, scale).concat(lines).filter(function (L) {
      return Math.abs(x - L.x) <= L.w / 2 + tol / 2 && Math.abs(y - L.y) <= L.h / 2 + tol / 2;
    })[0];
    if (lab) return { k: lab.k, i: lab.i, it: lab.it, hold: true };
    if ((SHAPES[it.sh] || {}).round) {
      if (line) return line;
      var c = [(it.a[0] + it.a[2]) / 2, (it.a[1] + it.a[3]) / 2];
      return hitItem(it, x, y, tol) ? { k: 'r', a: Math.round(normDeg(Math.atan2(c[1] - y, x - c[0]) / D2R)) } : null;
    }
    var pts = shapePoints(it) || [], n = pts.length;
    pts.forEach(function (p, i) { var d = Math.hypot(p[0] - x, p[1] - y); if (d <= bd) { bd = d; best = { k: 'v', i: i }; } });
    if (best) return best;
    pts.forEach(function (p, i) {
      var q = pts[(i + 1) % n], d = distToSegment(x, y, p[0], p[1], q[0], q[1]);
      if (d <= bd) { bd = d; best = { k: 's', i: i }; }
    });
    if (line && line.d < bd) return line;
    if (best || !insidePoly(w, pts)) return best;
    // усередині: кут найближчої вершини, якщо до неї недалеко
    bd = 60 / this.scale;
    pts.forEach(function (p, i) {
      var q = pts[(i + 1) % n], o = pts[(i - 1 + n) % n];
      var near = Math.min(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(o[0] - p[0], o[1] - p[1])) * 0.45;
      var d = Math.hypot(p[0] - x, p[1] - y);
      if (d <= Math.min(bd, near)) { bd = d; best = { k: 'v', i: i, hold: true }; }
    });
    return best;
  };

  /** Побудова фігури під пальцем: найближча, а з тих, що лежать одна на одній (радіус і дотична з ним), — менша. */
  Board.prototype._lineAt = function (fig, x, y, tol) {
    var px = 2 / this.scale, best = null, self = this;
    this.constructionsOf(fig).forEach(function (it) {
      if (!self.editable(it) || !hitItem(it, x, y, tol)) return;
      var b = itemBounds(it), c = { k: 'd', it: it, d: lineDist(it, x, y), size: Math.hypot(b.x2 - b.x1, b.y2 - b.y1) };
      if (!best || c.d < best.d - px || (c.d < best.d + px && c.size < best.size)) best = c;
    });
    return best;
  };

  function insidePoly(p, pts) {
    var r = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r;
    }
    return r;
  }

  /** Чи точка всередині фігури — багатокутника чи кола. */
  function insideShape(it, x, y) {
    var pts = shapePoints(it), b = itemBounds(it);
    return pts ? insidePoly([x, y], pts) : Math.hypot((2 * x - b.x1 - b.x2) / (b.x2 - b.x1 || 1), (2 * y - b.y1 - b.y2) / (b.y2 - b.y1 || 1)) <= 1;
  }

  /** Підписати частину фігури: what — 'side', 'angle' чи 'line' (сама побудова); порожнє — прибрати. */
  Board.prototype.setPart = function (it, what, i, text) {
    this._setIn(it, what === 'angle' ? 'ang' : 'sl', i, cleanLabel(text));
  };

  /** Рисочки рівності на стороні: 0 — прибрати. */
  Board.prototype.setTicks = function (it, i, n) { this._setIn(it, 'tk', i, n); };

  Board.prototype._setIn = function (it, key, i, v) {
    this.beginEdit('part:' + it.id + ':' + key + i);       // набір літера за літерою — один крок назад
    var m = Object.assign({}, it[key]);
    if (v) m[i] = v; else delete m[i];
    it[key] = Object.keys(m).length ? m : null;
    this.changed();
  };

  Board.prototype._hitTest = function (x, y) {
    this.syncConstructions();
    // пальцем у тонку лінію з 8 px не влучити — для дотику 18
    var tol = (this._coarse ? 18 : 8) / this.scale;
    var items = this.items();

    /* Точка виграє в лінії, що крізь неї проходить.
       Звичайне «зверху лежить — того й беремо» робило вершину недосяжною:
       відрізок додається після точок, отже накриває їх, і клік по вершині
       щоразу виділяв сторону. Точка — дрібніша ціль, і якщо палець потрапив
       у неї, людина цілилася саме в неї. */
    var best = null, bestD = Infinity, hitMap = null;
    for (var j = items.length - 1; j >= 0; j--) {
      var it = items[j];
      if (it.t !== 'o' || !this.editable(it) || !hitItem(it, x, y, tol)) continue;
      if (!hitMap) hitMap = idMap(items);
      var q = window.Points ? Points.at(it, hitMap) : it.p;
      if (!q) continue;
      var d = Math.hypot(x - q[0], y - q[1]);
      if (d < bestD) { bestD = d; best = it; }
    }
    if (best) return best;

    for (var i = items.length - 1; i >= 0; i--) {
      if (!this.editable(items[i]) || !hitItem(items[i], x, y, tol)) continue;
      return items[i].t === 'd' ? this._lineAt({ id: items[i].pid }, x, y, tol).it : items[i];
    }
    return null;
  };

  /** Об'єкти, чия рамка перетинається з прямокутником виділення. */
  Board.prototype._itemsInRect = function (r) {
    var x1 = Math.min(r.x0, r.x1), x2 = Math.max(r.x0, r.x1);
    var y1 = Math.min(r.y0, r.y1), y2 = Math.max(r.y0, r.y1);
    var self = this;
    return this.items().filter(function (it) {
      if (it.t === 'ask' || !self.editable(it)) return false;
      var b = itemBounds(it);
      return b && b.x1 <= x2 && b.x2 >= x1 && b.y1 <= y2 && b.y2 >= y1;
    });
  };

  /* ---------- Ввід ---------- */

  Board.prototype._pointerDown = function (e) {
    if (!this.slide) return;
    var p = this.eventPos(e);
    this.lastPointer = p;
    var w = this.toWorld(p.x, p.y);
    var kind = e.pointerType || 'mouse';
    /* Палець товщий за курсор: у ціль, маркер і точку ним влучають з
       більшим допуском (див. _hitTest, _handleAt). */
    this._coarse = kind === 'touch';

    /* Текст мишею: полотно не має ні захоплювати вказівник, ні дозволяти
       стандартну дію mousedown — інакше вона забирає фокус
       у щойно створеного поля введення, і воно закривається порожнім.
       Пальцем і стилусом телефона — нижче: поле зʼявляється, коли їх піднімуть. */
    var textLate = textOnLift(kind);
    if (!this.readOnly && this.tool === 'text' && e.button === 0 && !this.spaceDown && !textLate) {
      e.preventDefault();
      if (this.opts.onTextPlace) this.opts.onTextPlace(w, p, kind);
      return;
    }

    /* Стилус і долоня. Пишучи стилусом, руку кладуть на екран — і досі
       долоня ставала другим «пальцем»: штрих обривався, а дошка
       масштабувалась. Як у Miro: поки перо на склі, дотики — це долоня й
       не діють; долоня, що лягла раніше за перо, прибирається, щойно перо
       торкнулось. Відколи на цьому пристрої писали стилусом, один палець
       рухає полотно, а не пише (два — як і досі, масштаб). */
    var self0 = this;
    if (kind === 'pen') {
      this._penSeen = true;
      var palms = Object.keys(this._pointers).filter(function (id) { return self0._kinds[id] === 'touch'; });
      if (palms.length) this._dropPalm(palms);
      this._pinch = null;
      /* Долоня встигла посунути чи масштабувати полотно, поки лягала, —
         повертаємо, як було: інакше дошка зсувалася щоразу, коли кладуть
         руку. Вигляд беремо з _touchView, а не з руху одним пальцем: долоня
         часто лягає двома дотиками, і тоді це вже масштаб, а не рух. */
      var tv = this._touchView;
      this._touchView = null;
      if (this._pan && this._pan.touch) {
        this._pan = null;
        this.applyCursor();
      }
      if (palms.length && tv && (tv.x !== this.cam.x || tv.y !== this.cam.y || tv.s !== this.scale)) {
        this.cam.x = tv.x;
        this.cam.y = tv.y;
        this.scale = tv.s;
        this.viewChanged();
        w = this.toWorld(p.x, p.y);
      }
    } else if (kind === 'touch' && this._penDown()) {
      return;
    } else if (kind === 'touch' && !this._touchView) {
      // перший дотик жесту: яким було полотно до нього (див. перо вище)
      this._touchView = { x: this.cam.x, y: this.cam.y, s: this.scale };
    }

    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* синтетичні події */ }
    this._pointers[e.pointerId] = p;
    this._kinds[e.pointerId] = kind;

    var ids = Object.keys(this._pointers);
    /* Третій палець — теж частина жесту, а не новий штрих: досі він починав
       писати посеред масштабу. Рух і масштаб ведуть перші два. */
    if (ids.length >= 2) {
      var a = this._pointers[ids[0]], b = this._pointers[ids[1]];
      /* Другий палець — це рух і масштаб, а не продовження того, що почав
         перший. Усе, що він устиг почати (штрих, фігуру, гумку, перетягування,
         рамку), скасовується цілком, разом із кроком історії — так само, як
         дотик долоні поруч зі стилусом. Досі лишались зайві точки, стерте й
         порожній «крок назад». */
      this._dropPalm([]);
      this._pan = null;
      // запамʼятовуємо й середину між пальцями: за нею полотно й рухається
      this._pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      this.render();
      return;
    }

    /* Текст пальцем чи стилусом: поле — коли палець піднімуть. Саме тоді
       iPhone дозволяє відкрити клавіатуру (це дія людини, а не таймер), і
       дотик, що виявився початком масштабу, нічого не ставить. Права й
       середня кнопка миші сюди не доходять — ними, як і було, рухають полотно. */
    if (!this.readOnly && this.tool === 'text' && e.button === 0 && !this.spaceDown && textLate) {
      e.preventDefault();
      this._tapWait = { id: e.pointerId, x: p.x, y: p.y, w: w, what: 'text' };
      return;
    }

    var fingerPans = kind === 'touch' && this._penSeen && ['select', 'text', 'ask'].indexOf(this.tool) < 0;
    if (e.button === 1 || e.button === 2 || this.tool === 'hand' || this.spaceDown || fingerPans) {
      this._pan = { sx: p.x, sy: p.y, camx: this.cam.x, camy: this.cam.y, touch: kind === 'touch' };
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    if (this.readOnly) return;
    if (this.tool === 'ask') { this.band = { x0: w.x, y0: w.y, x1: w.x, y1: w.y, ask: 1 }; return; }

    /* Кладемо не в мить натискання, а коли відпустили: пальцем набір
       спершу підводять до місця, а другий палець перетворює жест на масштаб. */
    if (this.placing) {
      if (e.button === 0) {
        this._placeDown = { id: e.pointerId };
        this.placing.at = w;
        this.render();
      }
      return;
    }

    if (this.tool === 'eraser') {
      /* Пальцем гумка починає стирати з першого руху, а не з дотику: дотик
         міг виявитися першим пальцем масштабу — і штрих під ним зникав. */
      if (kind === 'touch') { this._eraseWait = { id: e.pointerId, w: w }; return; }
      this._startErase(w);
      return;
    }

    /* Точку й лінію пальцем ставимо, коли його підняли, а не в мить
       дотику: дотик міг стати початком масштабу двома пальцями, і на
       кресленні лишалась би зайва точка. Миша й стилус — одразу, як було. */
    if ((this.tool === 'point' || this.tool === 'link' || this.tool === 'poly') && kind === 'touch') {
      this._tapWait = { id: e.pointerId, x: p.x, y: p.y, w: w, what: this.tool };
      return;
    }

    if (this.tool === 'select') {
      /* Дотик без руху до частини вже виділеної фігури — її можна підписати
         (opts.onPart, див. _pointerUp). Поворотний маркер — не частина. */
      var one = e.button === 0 && !e.shiftKey && this.opts.onPart ? this.selectedFigure() : null;
      var part = one && this.partAt(one, w.x, w.y);
      this._tap = part ? { id: e.pointerId, x: p.x, y: p.y, w: w, part: part, it: part.it || one, fig: one } : null;
      var handle = this._handleAt(w.x, w.y);
      if (!handle && (this._startRoll(e, w) || this._startTurn(e, w))) return;
      if (part && part.hold && !handle) return;            // чекаємо: дотик чи рамка виділення
      if (handle && handle.id.charAt(0) === 'g' && handle.id.length === 3) {
        // кут спільної рамки: уся група масштабується навколо протилежного кута
        var fr = this._groupFrame();
        if (fr) {
          this.snapshot();
          var c = handle.id.slice(1);
          this._gscale = {
            ax: c.indexOf('w') >= 0 ? fr.x2 : fr.x1,
            ay: c.indexOf('n') >= 0 ? fr.y2 : fr.y1,
            w0: Math.max(1e-6, fr.x2 - fr.x1),
            h0: Math.max(1e-6, fr.y2 - fr.y1),
            items: this.selection.slice(),
            src: this.selection.map(geomOf)
          };
        }
        return;
      }
      if (handle) {
        this.snapshot();
        var grip = handle.at || [handle.x, handle.y];        // справжній кут під маркером
        this._resize = { id: handle.id, item: this.selection[0], dx: grip[0] - handle.x, dy: grip[1] - handle.y, th: handle.th, from: w };
        return;
      }
      var hit = this._hitTest(w.x, w.y);
      if (hit) {
        var idx = this.selection.indexOf(hit);
        if (e.shiftKey) {
          if (idx >= 0) this.selection.splice(idx, 1);
          else this.selection.push(hit);
          if (this.opts.onSelect) this.opts.onSelect(this.selection);
        } else if (idx < 0) {
          this.setSelection([hit]);
        }
        if (this.selection.length) {
          this.snapshot();
          this._drag = { x: w.x, y: w.y, items: this.selection.slice() };
        }
      } else {
        if (!e.shiftKey) this.clearSelection();
        this.band = { x0: w.x, y0: w.y, x1: w.x, y1: w.y, add: e.shiftKey };
      }
      this.render();
      return;
    }

    /* Крок «назад» для штриха записується, коли перо піднялось (див.
       _pointerUp), а не тут: запамʼятати слайд — це перевести його весь у
       текст, на списаному слайді — мілісекунди саме в ту мить, коли перо
       торкнулось, і початок літери відставав. */
    // указка нічого не пише — лише веде слід (і працює на дошці «лише дивитися»)
    if (this.tool === 'laser') {
      this._lzOn = e.pointerId;
      this._lzHead = { x: w.x, y: w.y };
      this._laserMove(w, true);
      return;
    }

    if (this.tool === 'pen') {
      this.draft = { t: 'p', c: this.color, w: this.width, d: [round(w.x), round(w.y)] };
      this._draftBy = e.pointerId;
      this.renderInk();
      return;
    }

    if (this.tool === 'shape') {
      this.snapshot();
      this.draft = Object.assign({ t: 'g', id: uid('sh'), sh: this.shape, fx: this.flipX ? 1 : 0,
        a: [round(w.x), round(w.y), round(w.x), round(w.y)] }, this.shapeLook());
      return;
    }

    if (this.tool === 'point') { this._pointAt(w); return; }
    if (this.tool === 'poly') { this._polyTap(w); return; }

    if (this.tool === 'arc') { this._arcDown(w, e); return; }
    if (this.tool === 'link') { this._linkAt(w); return; }

    if (this.tool === 'solid') {
      this.snapshot();
      var sk = this.solidKind || 'cube';
      var sd = window.Solids && Solids.KINDS[sk];
      /* Ребра не тонші за 3: невидимі малюються ще тонше (×0,62), і з тонким
         пером каркас ледь видно («кубик тонкий»). Товще — кнопками на панелі. */
      this.draft = { t: 's', id: uid('sl'), c: this.color, w: Math.max(3, this.width),
                     k: sk, yaw: (sd && sd.yaw0) || 28, pitch: 22, lb: 1, hid: 1,
                     a: [round(w.x), round(w.y), round(w.x), round(w.y)] };
      return;
    }

    if (this.tool === 'numline') {
      this.snapshot();
      this.draft = { t: 'n', id: uid('nl'), c: this.color, w: this.width,
                     from: -5, to: 5, step: 1, fmt: 'dec',
                     a: [round(w.x), round(w.y), round(w.x), round(w.y)] };
      return;
    }

    var map = { line: 'l', arrow: 'a' };
    if (map[this.tool]) {
      this.snapshot();
      this.draft = { t: map[this.tool], c: this.color, w: this.width,
                     a: [round(w.x), round(w.y), round(w.x), round(w.y)] };
    }
  };

  /** Гумка торкнулась: крок історії й перше стирання. */
  Board.prototype._startErase = function (w) {
    this.snapshot();
    this._erasing = true;
    this._erasedIds = [];                 // чого торкнулась саме ця гумка, разом із новими частинами (для _rebaseTop)
    this._eraseFrom = null;
    this._erPace = null;
    this._erase(w.x, w.y);
  };

  /* Точка ставиться одним клацанням. Тягнути нічого не треба — і саме
     тому вона зручна: креслення будується швидше за розмову про нього. */
  /* ---------- Дуга, як циркулем ----------
     Перший рух: натиснути в центрі (липне до точок, вершин, кінців ліній) і
     вести до початку дуги — це радіус і перший промінь; початок липне до
     ліній, що виходять із центра. Другий рух: вести по колу — дуга йде за
     рукою в будь-який бік, до повного кола, і прилипає до ліній та до 90°,
     180°, 270°. Так малюють і дугу «радіусом», і позначку кута — будь-якого,
     зокрема розгорнутого. Escape чи інший інструмент — скасувати. */

  Board.prototype._arcCentre = function (w) {
    var tol = 14 / this.scale;
    var best = null, bd = tol;
    function offer(p) {
      if (!p) return;
      var d = Math.hypot(p[0] - w.x, p[1] - w.y);
      if (d <= bd) { bd = d; best = p; }
    }
    var items = this.items();
    var map = idMap(items);
    items.forEach(function (it) {
      if (it.t === 'o' && window.Points) offer(Points.at(it, map));
      else if (it.t === 'l' || it.t === 'a') { offer([it.a[0], it.a[1]]); offer([it.a[2], it.a[3]]); }
      else if (it.t === 'q' && it.o) offer(it.o);
    });
    if (!best && window.Points) {
      var sp = Points.snap(w.x, w.y, items, tol);
      if (sp && sp.on) best = sp.p;
    }
    /* Поруч лише лінія — центр сідає на неї: вершина розгорнутого кута
       лежить на самій прямій, і тоді обидва промені — рівно 0° і 180°. */
    if (!best) {
      var bl = tol;
      var onSeg = function (A, B) {
        if (!A || !B) return;
        var vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy;
        if (!L) return;
        var t = Math.max(0, Math.min(1, ((w.x - A[0]) * vx + (w.y - A[1]) * vy) / L));
        var q = [A[0] + vx * t, A[1] + vy * t];
        var dq = Math.hypot(q[0] - w.x, q[1] - w.y);
        if (dq <= bl) { bl = dq; best = q; }
      };
      items.forEach(function (it) {
        if (it.t === 'l' || it.t === 'a') onSeg([it.a[0], it.a[1]], [it.a[2], it.a[3]]);
        else if (it.t === 'c' && window.Points) onSeg(Points.at(map[it.a1], map), Points.at(map[it.a2], map));
      });
    }
    var p = best || [w.x, w.y];
    return [round(p[0]), round(p[1])];
  };

  Board.prototype._arcDown = function (w, e) {
    var arm = this._arcArm;
    if (!arm) {
      var o = this._arcCentre(w);
      this.draft = { t: 'q', c: this.color, w: this.width, m: this.showMeasures ? 1 : 0,
                     o: o, r: 0, a0: 0, s: 0 };
      this._draftBy = e.pointerId;
      this._arcStage = 1;
      this._arcDirs = arcDirs(this.items(), o, 10 / this.scale);
      this.render();
      return;
    }
    // другий рух: ведемо по колу від першого променя
    this.draft = { t: 'q', c: arm.c, w: arm.w, m: arm.m, o: arm.o, r: arm.r, a0: arm.a0, s: 0 };
    this._draftBy = e.pointerId;
    this._arcStage = 2;
    var a = Math.atan2(w.y - arm.o[1], w.x - arm.o[0]) / D2R;
    // рух почався не біля початку — одразу з того кута (найкоротшим шляхом)
    var d0 = ((a - arm.a0) % 360 + 540) % 360 - 180;
    this.draft.s = Math.abs(d0) > 3 ? d0 : 0;
    this._arcLast = a;
    this._arcRaw = this.draft.s;
    this.render();
  };

  Board.prototype._arcMove = function (w, e) {
    var d = this.draft;
    if (this._arcStage === 1) {
      var dx = w.x - d.o[0], dy = w.y - d.o[1];
      d.r = round(Math.hypot(dx, dy));
      var a0 = Math.atan2(dy, dx) / D2R;
      var near = nearDir(a0, this._arcDirs || [], 7);
      if (near != null) a0 = near;
      else if (e.shiftKey) a0 = Math.round(a0 / 15) * 15;
      d.a0 = roundDeg(a0);
      this.render();
      return;
    }
    // розмах — накопичений поворот руки навколо центра (може бути й понад 180°)
    var a = Math.atan2(w.y - d.o[1], w.x - d.o[0]) / D2R;
    var step = ((a - this._arcLast) % 360 + 540) % 360 - 180;
    this._arcLast = a;
    this._arcRaw = Math.max(-360, Math.min(360, (this._arcRaw || 0) + step));
    d.s = roundDeg(snapSweep(this._arcRaw, d.a0, this._arcDirs || [], e.shiftKey));
    this.render();
  };

  Board.prototype._arcUp = function () {
    var d = this.draft;
    this.draft = null;
    this._draftBy = null;
    if (this._arcStage === 1) {
      this._arcStage = 0;
      // замалий радіус — це дотик, а не циркуль
      if (!d || d.r * this.scale < 6) { this._arcArm = null; this.render(); return; }
      this._arcArm = { o: d.o, r: d.r, a0: d.a0, c: d.c, w: d.w, m: d.m };
      if (this.opts.onArcStage) this.opts.onArcStage(2);
      this.render();
      return;
    }
    this._arcStage = 0;
    this._arcArm = null;
    if (this.opts.onArcStage) this.opts.onArcStage(0);
    if (!d || !d.s || Math.abs(d.s) < 0.5) { this.render(); return; }
    this.snapshot();
    var it = { t: 'q', c: d.c, w: d.w, o: d.o, r: d.r, a0: d.a0, s: d.s };
    if (d.m) it.m = 1;
    this.slide.items.push(ided(arcBox(it)));
    this.rememberInitialView();
    this.changed();
  };

  /* ---------- Інші на дошці: курсори, як у Miro ----------
     Курсор учня в кабінеті — тонкий шар елементів
     над полотном, а не малювання на ньому: рух чужої руки ніколи не
     змушує перемальовувати дошку, тож і письму не заважає. Між
     повідомленнями (≈10 на секунду) курсор пливе сам — переходом CSS.
     Показуємо лише, коли інший на тому самому слайді; хто довго мовчить —
     зникає. peer: { x, y (світ), sl (номер слайда), name, color }. */

  /* Курсор, що стоїть, не зникає: учень думає над задачею, а рука лежить
     там, куди він дивиться. Ховається він, коли мишу прибрали з дошки
     (повідомлення від того боку), а сам — лише якщо з того боку довго
     немає жодного слова (кожні 20 с приходить «я тут» — див. presence). */
  var PEER_IDLE_MS = 50000;

  Board.prototype._peerHost = function () {
    if (this._peersEl) return this._peersEl;
    var cv = this.canvas, host = cv && cv.parentElement;
    if (!host || typeof document === 'undefined' || !document.createElement) return null;
    try {
      if (window.getComputedStyle && getComputedStyle(host).position === 'static') host.style.position = 'relative';
      var el = document.createElement('div');
      el.className = 'board-peers';
      el.setAttribute('aria-hidden', 'true');
      /* Шар розміром із полотно й обрізаний по ньому: курсор учня далеко за
         краєм екрана інакше роздував область прокрутки дошки на тисячі пікселів. */
      el.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;pointer-events:none;z-index:6';
      host.appendChild(el);
      this._peersEl = el;
      return el;
    } catch (e) { return null; }
  };

  Board.prototype.setPeer = function (id, d) {
    this.peers = this.peers || {};
    var p = this.peers[id];
    if (!d || d.gone) {
      if (p && p.timer) clearTimeout(p.timer);
      if (p && p.el) p.el.remove();
      delete this.peers[id];
      return;
    }
    if (!p) p = this.peers[id] = {};
    p.x = d.x; p.y = d.y; p.sl = d.sl;
    if (d.name) p.name = d.name;
    p.color = d.color || p.color || '#E5484D';
    p.at = Date.now();
    this._placePeer(id, true);
    var self = this;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(function () { self._placePeer(id, false); }, PEER_IDLE_MS + 50);
  };

  /** Де інший востаннє: { sl, x, y, name, age } або null. x, y — NaN, коли курсора на дошці немає. */
  Board.prototype.peer = function (id) {
    var p = this.peers && this.peers[id];
    return p ? { sl: p.sl, x: p.x, y: p.y, name: p.name, age: Date.now() - p.at } : null;
  };

  Board.prototype._placePeer = function (id, glide) {
    var p = this.peers && this.peers[id];
    if (!p) return;
    var host = this._peerHost();
    if (!host) return;
    if (!p.el) {
      p.el = document.createElement('div');
      p.el.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;transition:opacity .25s';
      p.el.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 20 20" style="display:block;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.25))">' +
        '<path d="M3 2 L16.5 10 L10.2 11.4 L7.4 17.6 Z" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>' +
        '<span style="position:absolute;left:15px;top:17px;color:#fff;font:650 11.5px Manrope,\'Segoe UI\',system-ui,sans-serif;' +
        'padding:2px 8px;border-radius:9px;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.18)"></span>';
      host.appendChild(p.el);
    }
    var path = p.el.querySelector('path'), tag = p.el.querySelector('span');
    path.setAttribute('fill', p.color);
    tag.style.background = p.color;
    tag.textContent = p.name || '';
    this._sizePeerHost(host);
    var s = this.toScreen(p.x, p.y);
    var known = isFinite(s.x) && isFinite(s.y);
    var here = !!this.slide && p.sl === this.slide.id;
    var fresh = Date.now() - p.at < PEER_IDLE_MS;
    var inView = known && s.x > -20 && s.y > -20 && s.x < (this.cssW || 0) + 20 && s.y < (this.cssH || 0) + 20;
    var show = here && fresh && inView;
    p.el.style.opacity = show ? '1' : '0';
    /* Чужа рука — плавно; рух власного полотна — одразу, інакше курсор
       «відставав» би від дошки. Щойно з'явився — теж одразу, а не пливе
       через усю дошку з місця, де зник. */
    p.el.style.transition = glide && p.vis ? 'transform .11s linear, opacity .25s' : 'opacity .25s';
    if (known) p.el.style.transform = 'translate(' + Math.round(s.x) + 'px,' + Math.round(s.y) + 'px)';
    p.vis = show;
  };

  Board.prototype._placePeers = function () {
    if (!this.peers) return;
    for (var id in this.peers) this._placePeer(id, false);
  };

  /** Шар над полотном — точно по ньому (полотно могло зсунутись чи змінити розмір). */
  Board.prototype._sizePeerHost = function (host) {
    var cv = this.canvas;
    host.style.left = (cv.offsetLeft || 0) + 'px';
    host.style.top = (cv.offsetTop || 0) + 'px';
    host.style.width = (this.cssW || 0) + 'px';
    host.style.height = (this.cssH || 0) + 'px';
  };

  /* ---------- Де був учень: рамки поверх дошки ----------
     Кабінет показує частини слайда, які бачив учень (колонка «Що робив
     учень»): пунктирні рамки в тому самому шарі, що й курсори, — дошку не
     перемальовує. Лежать, доки їх не приберуть, а на іншому слайді гаснуть одразу (setSlide).
     list — [{ r: [x1, y1, x2, y2] у координатах дошки, label, part — частка часу від 0 до 1:
     де довше, там темніше }]; o: { color, ms — згаснути самим }. */
  Board.prototype.showSpots = function (list, o) {
    o = o || {};
    this.hideSpots();
    if (!list.length || !this.slide) return;
    var self = this;
    this._spots = { list: list, sl: this.slide.id, color: o.color || '#E5484D',
      timer: o.ms ? setTimeout(function () { self.hideSpots(); }, o.ms) : null };
    this._placeSpots();
  };

  /** Які рамки зараз видно: [{ r, label, part }]. */
  Board.prototype.spots = function () { return this._spots ? this._spots.list : []; };

  /** Рамки «тут був учень» — лише на своєму слайді: перейшли на інший — гаснуть одразу. */
  Board.prototype._spotsOnlyOn = function (slide) {
    if (this._spots && (!slide || slide.id !== this._spots.sl)) this.hideSpots();
  };

  Board.prototype.hideSpots = function () {
    var sp = this._spots;
    if (!sp) return;
    clearTimeout(sp.timer);
    (sp.els || []).forEach(function (e) { e.box.remove(); if (e.tag) e.tag.remove(); });
    this._spots = null;
  };

  /** Рамка й підпис одного місця. Підпис — окремо від рамки: його відсуваємо, коли поруч інший. */
  function spotEls(s, color) {
    var box = document.createElement('div'), tag = s.label ? document.createElement('span') : null;
    box.style.cssText = 'position:absolute;left:0;top:0;box-sizing:border-box;border:2px dashed ' + color +
      ';border-radius:6px;background:' + rgba(color, 0.05 + 0.17 * (s.part || 0));
    if (tag) {
      tag.textContent = s.label;
      tag.style.cssText = 'position:absolute;left:0;top:0;background:' + color + ';color:#fff;' +
        'font:700 13px Manrope,\'Segoe UI\',system-ui,sans-serif;padding:2px 9px;border-radius:10px;white-space:nowrap';
    }
    return { box: box, tag: tag };
  }

  Board.prototype._placeSpots = function () {
    var sp = this._spots, self = this, host = sp && this._peerHost(), taken = [];
    if (!host) return;
    if (!sp.els) {
      sp.els = sp.list.map(function (s) { return spotEls(s, sp.color); });
      sp.els.forEach(function (e) { host.appendChild(e.box); });
      sp.els.forEach(function (e) { if (e.tag) host.appendChild(e.tag); });      // підписи — над усіма рамками
    }
    this._sizePeerHost(host);
    sp.list.forEach(function (s, i) {
      var a = self.toScreen(s.r[0], s.r[1]), b = self.toScreen(s.r[2], s.r[3]), e = sp.els[i];
      var x = Math.round(a.x), y = Math.round(a.y);
      e.box.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      e.box.style.width = Math.max(4, Math.round(b.x - a.x)) + 'px';
      e.box.style.height = Math.max(4, Math.round(b.y - a.y)) + 'px';
      if (e.tag) e.tag.style.transform = 'translate(' + (x + 6) + 'px,' + freeRow(taken, x, y + 6, e.tag.offsetWidth || 80) + 'px)';
    });
  };

  var TAG_H = 26;
  /** Найближче вниз місце підпису завширшки w, де ще ніхто не стоїть; taken — зайняті [x, y, w], доповнюється. */
  function freeRow(taken, x, y, w) {
    function hit(t) { return Math.abs(t[1] - y) < TAG_H && x < t[0] + t[2] && t[0] < x + w; }
    for (var t; (t = taken.filter(hit)[0]);) y = t[1] + TAG_H;
    taken.push([x, y, w]);
    return y;
  }

  /* Присутність поверх живого каналу уроку — одна на кабінет і сторінку учня.

     Курсор їде не частіше ніж раз на 90 мс і лише тоді, коли на тому боці
     хтось є: кожен бік раз на 20 с каже «я тут» (hi) разом зі своїм
     слайдом, а хто вперше почув іншого — одразу відповідає тим самим.
     Нікого немає — нічого й не шлемо. Мишу прибрали з дошки — курсор
     ховається, але слайд лишається відомим; вкладку сховали чи дошку
     закрили (bye) — інший бік прибирає гостя негайно.

     Повідомлення: cur { sl, x?, y? } — де я (без x, y — курсора на дошці
     немає); cur { gone } — мене не показувати (прихований слайд);
     hi { sl, x?, y?, re? }; bye. У кожному who — хто надіслав (другий
     пристрій того самого боку гостем не вважається) і id — котрий пристрій.

     o: { me: 'tutor'|'student', other: 'student'|'tutor',
          send(event, data) — у канал; name() і color — підпис іншого;
          mayShow(slideId) — чи можна показувати свій слайд і курсор;
          mine: false — свого курсора й слайда не показувати зовсім, лише
            «я тут» (так кабінет: учень репетитора не бачить);
          theirs: false — чужого курсора не малювати (так сторінка учня);
          onPeer(info|null) — інший з'явився, перейшов на інший слайд, зник } */
  var CUR_MS = 90, HI_MS = 20000, SEEN_MS = 45000;

  Board.presence = function (engine, o) {
    var showMine = o.mine !== false, showTheirs = o.theirs !== false;
    var last = 0, pend = null, timer = null, hi = null, stopped = false;
    var mySl = null;                    // свій слайд, якщо його можна показувати
    var at = null;                      // свій курсор на ньому { x, y }
    /* Свій пристрій. Учень може сидіти і з телефона, і з компʼютера — тоді
       в кабінеті два курсори, як у Miro, а не один, що стрибає між ними. */
    var me = Math.random().toString(36).slice(2, 10);
    var devs = {};                      // пристрій іншого → коли чули востаннє
    var moved = {};                     // … і коли востаннє рухав курсор
    var told = null;                    // що востаннє сказали onPeer

    function now() { return Date.now(); }
    function visibleNow() { return typeof document === 'undefined' || document.visibilityState !== 'hidden'; }
    /* now — лише зараз: курсор і регулярне «я тут» до приєднання до каналу
       не відкладаються, інакше після довгого обриву вони вилетіли б пачкою
       застарілих. Схована вкладка курсора не шле взагалі: вона вже сказала
       «бувай», і запізнілий курсор повернув би її на тому боці. */
    function out(ev, d, now) {
      if (stopped) return;
      if (ev === 'cur' && !visibleNow()) return;
      d.who = o.me; d.id = me;
      try { o.send(ev, d, !!now || ev === 'cur'); } catch (e) {}
    }
    function may(sl) { return !!sl && (!o.mayShow || !!o.mayShow(sl)); }
    function there() { var t = now(); for (var k in devs) if (t - devs[k] < SEEN_MS) return true; return false; }

    function where() {
      if (!showMine) return {};           // лише «я тут» — без слайда й курсора
      if (!mySl) return { gone: 1 };
      var d = { sl: mySl };
      if (at) { d.x = at.x; d.y = at.y; }
      return d;
    }

    function cancel() { pend = null; if (timer) { clearTimeout(timer); timer = null; } }

    function flush() {
      timer = null;
      if (!pend) return;
      pend = null;
      last = now();
      out('cur', where());
    }

    function soon() {
      if (!there()) return;
      pend = true;
      if (timer) return;
      var wait = CUR_MS - (now() - last);
      if (wait <= 0) flush(); else timer = setTimeout(flush, wait);
    }

    /** Свій слайд змінився (стрілки, стрічка слайдів, перевидання). */
    function slide(sl) {
      if (!showMine) return;
      var next = may(sl) ? String(sl) : null;
      if (next === mySl) return;
      mySl = next;
      at = null;
      cancel();
      if (there()) out('cur', where());
    }

    /** Рух свого курсора над дошкою; w = null — курсор пішов з дошки. */
    function cursor(w, sl) {
      if (stopped || !showMine) return;
      if (sl && String(sl) !== mySl) slide(sl);
      if (!w || !mySl) {
        if (!at) return;
        at = null;
        cancel();
        if (there()) out('cur', where());
        return;
      }
      at = { x: Math.round(w.x * 10) / 10, y: Math.round(w.y * 10) / 10 };
      soon();
    }

    function hello(re, now) {
      if (!visibleNow()) return;
      var d = where();
      if (re) d.re = 1;
      out('hi', d, now);
    }

    /** Головний пристрій іншого — той, що рухав курсор останнім (або озивався). */
    function main() {
      var best = null, bt = -1, t = now();
      for (var k in devs) {
        if (t - devs[k] >= SEEN_MS) continue;
        var w = moved[k] || 0;
        if (w > bt || (w === bt && best && devs[k] > devs[best])) { best = k; bt = w; }
      }
      return best;
    }

    function peerInfo() { var k = main(); return k ? engine.peer(k) : null; }

    // onPeer — лише коли справді щось змінилось: з'явився, перейшов, зник
    function tell() {
      var info = peerInfo();
      var sig = info ? main() + '|' + (info.sl || '') : '';
      if (sig === told) return;
      told = sig;
      if (o.onPeer) { try { o.onPeer(info); } catch (e) {} }
    }

    function num(v) { return typeof v === 'number' && isFinite(v); }

    function place(k, d, ev) {
      if (!showTheirs) return;            // знаємо, що інший тут, але не малюємо його
      // з каналу — лише рядок і числа: будь-що інше (обʼєкт із пастками) — ніби слайда немає
      var sl = !d.gone && typeof d.sl === 'string' && d.sl ? d.sl.slice(0, 80) : null;
      var has = !!sl && num(d.x) && num(d.y);
      // «головний» — той, хто РУХАЄ курсор; «я тут» із курсором, що стоїть, не рахується
      if (has && ev === 'cur') moved[k] = now();
      engine.setPeer(k, {
        x: has ? d.x : NaN, y: has ? d.y : NaN, sl: sl,
        name: o.name ? o.name() : '', color: o.color
      });
    }

    function drop(k) { delete devs[k]; delete moved[k]; engine.setPeer(k, null); }

    /** Повідомлення з каналу. true — це було про присутність (далі не розбирати). */
    function message(ev, d) {
      if (ev !== 'cur' && ev !== 'hi' && ev !== 'bye') return false;
      if (stopped || !d || d.who !== o.other) return true;
      var k = o.other + (typeof d.id === 'string' && d.id ? ':' + d.id.slice(0, 16) : '');
      if (ev === 'bye') { drop(k); tell(); return true; }
      /* Більше кількох пристроїв не буває — решта, мабуть, сміття в каналі.
         Місце звільняє той, кого найдовше не чути, а не новенький: інакше
         хтось із посиланням забив би всі місця й справжнього учня не пустило б. */
      if (!(k in devs)) {
        var ks = Object.keys(devs);
        if (ks.length >= 6) { ks.sort(function (a, b) { return devs[a] - devs[b]; }); drop(ks[0]); }
      }
      devs[k] = now();
      place(k, d, ev);
      if (ev === 'hi' && !d.re) hello(true);
      tell();
      return true;
    }

    // «бувай» — завжди: той бік може нас ще пам'ятати, навіть коли ми його вже ні
    function onVis() {
      if (visibleNow()) { hello(false); return; }
      cancel();
      out('bye', {});
    }

    if (engine.slide) mySl = may(engine.slide.id) ? String(engine.slide.id) : null;
    // канал зазвичай ще не приєднано — тоді «я тут» скаже joined(), а не черга (без повтору)
    hello(false, true);
    hi = setInterval(function () {
      hello(false, true);
      // хтось зник без «бувай» (згас ноутбук, пропав інтернет) — прибираємо
      var t = now();
      for (var k in devs) if (t - devs[k] >= SEEN_MS) drop(k);
      tell();
    }, HI_MS);
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVis);

    return {
      cursor: cursor,
      slide: slide,
      message: message,
      here: there,
      peer: peerInfo,
      /** Канал щойно (повторно) приєднано: поки зʼєднання не було, свіже
          (курсор, перехід на інший слайд) нікуди не пішло — кажемо наново. */
      joined: function () { if (!stopped) hello(false, true); },
      stop: function () {
        if (stopped) return;
        out('bye', {});
        stopped = true;
        cancel();
        if (hi) clearInterval(hi);
        if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVis);
        for (var k in devs) drop(k);
      }
    };
  };

  /* ---------- Лазерна указка ----------
     Показати, а не написати: червона точка, за якою тягнеться хвостик і за
     секунду-дві згасає сам. На слайд нічого не лягає, «крок назад» про
     указку не знає. Малюється на окремому прозорому полотні поверх дошки,
     тож слайд заради неї не перемальовується. Слід їде й іншим (onLaser →
     showLaser): учень бачить, куди показує репетитор.
     Точка: { x, y (світ), t — коли поставлена, b — початок нового сліду }. */

  var LASER_MS = 1400;        // скільки живе хвостик
  var LASER_SEND_MS = 60;     // слід їде іншим пачками, а не кожною точкою
  var LASER_COLOR = '#FF2D3C';  // звична червона: і без вибору, і коли з каналу прийшло не те
  function laserColor(c) { return typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : LASER_COLOR; }

  Board.prototype._laserAdd = function (list, x, y, t, brk, c) {
    if (!(typeof x === 'number' && isFinite(x) && typeof y === 'number' && isFinite(y))) return;
    list.push({ x: x, y: y, t: t, b: brk ? 1 : 0, c: laserColor(c) });
    if (list.length > 600) list.splice(0, list.length - 600);
  };

  /** Свій рух указкою: w — точка світу, brk — щойно натиснули. */
  Board.prototype._laserMove = function (w, brk) {
    this._lz = this._lz || [];
    this._laserAdd(this._lz, round(w.x), round(w.y), Date.now(), brk, this.laserColor);
    this._lzOut = this._lzOut || [];
    this._lzOut.push(round(w.x), round(w.y));
    if (brk) this._lzOutNew = true;
    var self = this;
    if (!this._lzSend) this._lzSend = setTimeout(function () { self._laserFlush(); }, LASER_SEND_MS);
    this._laserRun();
  };

  Board.prototype._laserFlush = function () {
    if (this._lzSend) { clearTimeout(this._lzSend); this._lzSend = null; }
    var p = this._lzOut || [];
    this._lzOut = [];
    if (!p.length || !this.opts.onLaser || !this.slide) return;
    var m = { sl: this.slide.id, p: p, c: laserColor(this.laserColor) };
    if (this._lzOutNew) m.n = 1;
    this._lzOutNew = false;
    try { this.opts.onLaser(m); } catch (e) {}
  };

  /* ============================================================
     Відео й GIF
     ============================================================

     На слайді лежить кадр-обкладинка — звичайна картинка (it.k), яку вже
     вміють рухати, масштабувати, синхронізувати й показувати учневі. Сам
     файл (it.m, тип it.mt) грає поверх неї окремим елементом сторінки,
     коли його відкрили: canvas не вміє ні звуку, ні керування відео, а
     GIF на ньому застигає на першому кадрі. Відкрили, пустили, зупинили,
     перемотали — те саме бачить учень (opts.onMedia → канал уроку →
     showMedia на його боці). */

  function mediaItem(board, id) {
    var list = (board.slide && board.slide.items) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id && list[i].t === 'i' && (list[i].m || list[i].sc)) return list[i];
    }
    return null;
  }

  Board.prototype._mediaLayer = function () {
    var cv = this.canvas, host = cv && cv.parentElement;
    if (!host || typeof document === 'undefined' || !document.createElement) return null;
    if (!this._mediaEl) {
      var d = document.createElement('div');
      d.style.cssText = 'position:absolute;pointer-events:none;z-index:4;overflow:hidden';
      host.appendChild(d);
      this._mediaEl = d;
    }
    var s = this._mediaEl.style;
    s.left = (cv.offsetLeft || 0) + 'px';
    s.top = (cv.offsetTop || 0) + 'px';
    s.width = this.cssW + 'px';
    s.height = this.cssH + 'px';
    return this._mediaEl;
  };

  Board.prototype._mediaSend = function (op, id, el, extra) {
    if (!this.opts.onMedia || !this.slide) return;
    var m = { sl: this.slide.id, id: id, op: op };
    if (extra) for (var k in extra) m[k] = extra[k];
    if (el && isFinite(el.currentTime)) m.t = Math.round(el.currentTime * 10) / 10;
    try { this.opts.onMedia(m); } catch (e) {}
  };

  /** Відкрити відео чи GIF обʼєкта id поверх його обкладинки. remote — команда з каналу. */
  Board.prototype.openMedia = function (id, remote) {
    var it = mediaItem(this, id);
    var layer = it && this._mediaLayer();
    if (!layer) return null;
    this._media = this._media || {};
    if (this._media[id]) return this._media[id].el;
    if (it.sc) return this._openScene(it, layer, remote);
    var video = /^video\//.test(it.mt || '');
    var el = document.createElement(video ? 'video' : 'img');
    el.style.cssText = 'position:absolute;pointer-events:auto;background:#000;object-fit:contain;border-radius:6px';
    var rec = this._media[id] = { el: el, url: null };
    var self = this;
    if (video) {
      try { el.controls = true; el.playsInline = true; el.preload = 'auto'; } catch (e) {}
      if (el.setAttribute) el.setAttribute('playsinline', '');
      ['play', 'pause', 'seeked'].forEach(function (ev) {
        el.addEventListener(ev, function () {
          if (el._quietUntil && Date.now() < el._quietUntil) return;   // це ми самі виконали чужу команду
          self._mediaSend(ev === 'seeked' ? (el.paused ? 'pause' : 'play') : ev, id, el);
        });
      });
    }
    var src = sourceOf(it.m, it);
    if (typeof src === 'string') el.src = src;
    else if (src) {
      Promise.resolve(src).then(function (got) {
        if (!got || !self._media || self._media[id] !== rec) return;
        if (typeof got === 'string') { el.src = got; return; }
        rec.url = URL.createObjectURL(got);
        el.src = rec.url;
      }).catch(function () {});
    }
    layer.appendChild(el);
    this._placeMedia();
    if (!remote) this._mediaSend('open', id);
    return el;
  };

  Board.prototype.closeMedia = function (id, remote) {
    var rec = this._media && this._media[id];
    if (!rec) return;
    delete this._media[id];
    try { if (rec.el.pause) rec.el.pause(); } catch (e) {}
    if (rec.el.remove) rec.el.remove();
    if (rec.url) { try { URL.revokeObjectURL(rec.url); } catch (e) {} }
    if (!remote) this._mediaSend('close', id);
  };

  /* ---------- Сцена «Візуалізувати» ----------

     Код сцени (it.sc) виконується у вікні scene.html без allow-same-origin:
     у нього своє «ніяке» походження — ні бази, ні входу кабінету, а CSP
     сцени закриває мережу. Звʼязок — лише postMessage, і приймаємо його
     тільки від свого вікна (e.source). */
  Board.sceneUrl = 'scene';

  Board.prototype._openScene = function (it, layer, remote) {
    var el = document.createElement('iframe');
    if (el.setAttribute) el.setAttribute('sandbox', 'allow-scripts');
    el.style.cssText = 'position:absolute;pointer-events:auto;border:0;background:#fff;border-radius:6px;' +
      'box-shadow:0 0 0 1px rgba(23,22,58,.12)';
    this._media[it.id] = { el: el, url: null, scene: true };
    el.src = Board.sceneUrl;
    if (!this._onSceneMsg && typeof window !== 'undefined' && window.addEventListener) {
      this._onSceneMsg = this._sceneMessage.bind(this);
      window.addEventListener('message', this._onSceneMsg);
    }
    layer.appendChild(el);
    this._placeMedia();
    if (!remote) this._mediaSend('open', it.id);
    return el;
  };

  /** Повідомлення від вікна сцени. Чуже (не з наших вікон) — ігнорується. */
  Board.prototype._sceneMessage = function (e) {
    var ids = Object.keys(this._media || {}), id = null;
    for (var i = 0; i < ids.length; i++) {
      var r = this._media[ids[i]];
      if (r.scene && r.el.contentWindow && e && e.source === r.el.contentWindow) { id = ids[i]; break; }
    }
    if (!id) return;
    var d = (e.data && typeof e.data === 'object') ? e.data : {};
    var win = this._media[id].el.contentWindow;
    var it = mediaItem(this, id);
    this._sceneLast = this._sceneLast || {};
    var role = this.opts.sceneRole === 'student' ? 'student' : 'tutor';
    if (d.type === 'ready' && it) {
      win.postMessage({ type: 'load', code: String(it.sc || ''), role: role, state: this._sceneLast[id] || null }, '*');
    } else if (d.type === 'state' && role === 'tutor' && d.state && typeof d.state === 'object') {
      this._sceneLast[id] = d.state;
      this._mediaSend('scene', id, null, { s: d.state });
    } else if (d.type === 'follow') {
      if (this._sceneLast[id]) win.postMessage({ type: 'apply', state: this._sceneLast[id] }, '*');
    } else if (d.type === 'poster' && typeof d.url === 'string' && /^data:image\/(jpeg|png);base64,/.test(d.url)) {
      if (this.opts.onScenePoster) { try { this.opts.onScenePoster(id, d.url); } catch (er) {} }
    } else if (d.type === 'error' && this.opts.onSceneError) {
      try { this.opts.onSceneError(id, String(d.message || '').slice(0, 500)); } catch (er) {}
    }
  };

  Board.prototype.mediaOpen = function (id) { return !!(this._media && this._media[id]); };

  /** Усе відкрите — закрити мовчки (інший слайд, вихід із дошки). */
  Board.prototype._closeAllMedia = function () {
    var self = this;
    Object.keys(this._media || {}).forEach(function (id) { self.closeMedia(id, true); });
  };

  /** Програвачі — на місце своїх обкладинок (рух полотна, масштаб, перетягування). */
  Board.prototype._placeMedia = function () {
    var ids = Object.keys(this._media || {});
    if (!ids.length) return;
    this._mediaLayer();
    for (var i = 0; i < ids.length; i++) {
      var it = mediaItem(this, ids[i]);
      if (!it) { this.closeMedia(ids[i], true); continue; }       // обʼєкт прибрали чи слайд інший
      var p1 = this.toScreen(Math.min(it.a[0], it.a[2]), Math.min(it.a[1], it.a[3]));
      var p2 = this.toScreen(Math.max(it.a[0], it.a[2]), Math.max(it.a[1], it.a[3]));
      var s = this._media[ids[i]].el.style;
      s.left = Math.round(p1.x) + 'px';
      s.top = Math.round(p1.y) + 'px';
      s.width = Math.round(p2.x - p1.x) + 'px';
      s.height = Math.round(p2.y - p1.y) + 'px';
    }
  };

  /** Команда з каналу: { sl, id, op: open | play | pause | close, t }. Сміття ігноруємо. */
  Board.prototype.showMedia = function (m) {
    if (!m || !this.slide || m.sl !== this.slide.id || typeof m.id !== 'string') return;
    if (m.op === 'close') { this.closeMedia(m.id, true); return; }
    // стан сцени від репетитора: запамʼятати, а відкрите вікно — одразу оновити
    if (m.op === 'scene') {
      if (!m.s || typeof m.s !== 'object') return;
      this._sceneLast = this._sceneLast || {};
      this._sceneLast[m.id] = m.s;
      var rec = this._media && this._media[m.id];
      if (rec && rec.scene && rec.el.contentWindow) rec.el.contentWindow.postMessage({ type: 'apply', state: m.s }, '*');
      return;
    }
    var el = this.openMedia(m.id, true);
    if (!el || m.op === 'open' || !el.play) return;
    el._quietUntil = Date.now() + 800;
    if (typeof m.t === 'number' && isFinite(m.t) && Math.abs((el.currentTime || 0) - m.t) > 0.3) {
      try { el.currentTime = m.t; } catch (e) {}
    }
    if (m.op === 'pause') { el.pause(); return; }
    if (m.op === 'play') {
      var pr = el.play();
      // браузер учня не дав запустити зі звуком без його дотику — тоді без звуку
      if (pr && pr.catch) pr.catch(function () { try { el.muted = true; el.play(); } catch (e) {} });
    }
  };

  /** Чужа указка з каналу: { sl, p: [x, y, …], n — новий слід }. Сміття ігноруємо. */
  Board.prototype.showLaser = function (m) {
    if (!m || !this.slide || m.sl !== this.slide.id || !Array.isArray(m.p)) return;
    this._lzR = this._lzR || [];
    var now = Date.now(), n = Math.min(m.p.length, 400) >> 1;
    // точки пачки розтягуємо на час, за який їх зібрали, — інакше хвостик згас би весь одразу
    for (var i = 0; i < n; i++) {
      this._laserAdd(this._lzR, m.p[i * 2], m.p[i * 2 + 1], now - LASER_SEND_MS + (i + 1) * LASER_SEND_MS / n, !!m.n && i === 0, m.c);
    }
    this._laserRun();
  };

  /** Що з указки ще видно в мить now: свої й чужі точки, старіші за LASER_MS — геть. */
  Board.prototype.laserTrail = function (now) {
    function alive(list) { return (list || []).filter(function (q) { return now - q.t < LASER_MS; }); }
    return alive(this._lz).concat(alive(this._lzR));
  };

  Board.prototype._laserCanvas = function () {
    var cv = this.canvas, host = cv && cv.parentElement;
    if (!host || typeof document === 'undefined' || !document.createElement) return null;
    var c = this._lzCv;
    if (!c) {
      try {
        c = document.createElement('canvas');
        if (!c || !c.getContext) return null;
        // тло — явно: сторінка учня дає полотнам біле, і цей шар ховав би під собою всю дошку
        c.style.cssText = 'position:absolute;pointer-events:none;z-index:5;background:none';
        host.appendChild(c);
        this._lzCv = c;
      } catch (e) { return null; }
    }
    var w = Math.round(this.cssW * this.dpr), h = Math.round(this.cssH * this.dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    c.style.left = (cv.offsetLeft || 0) + 'px';
    c.style.top = (cv.offsetTop || 0) + 'px';
    c.style.width = this.cssW + 'px';
    c.style.height = this.cssH + 'px';
    return c;
  };

  function rgba(hex, a) {
    var n = parseInt(laserColor(hex).slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  }

  Board.prototype._laserRun = function () {
    var self = this;
    if (this._lzRaf) return;
    this._lzRaf = requestAnimationFrame(function () { self._lzRaf = null; self._laserFrame(); });
  };

  Board.prototype._laserFrame = function () {
    var now = Date.now();
    var keep = function (q) { return now - q.t < LASER_MS; };
    this._lz = (this._lz || []).filter(keep);
    this._lzR = (this._lzR || []).filter(keep);
    var c = this._laserCanvas();
    if (!c) return;
    var ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    // указку тримають на місці — точка лишається, доки не відпустять
    var held = this._lzOn != null && this._lzHead;
    if (!this._lz.length && !this._lzR.length && !held) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var me = this;
    function trail(list) {
      for (var i = 1; i < list.length; i++) {
        var a = list[i - 1], b = list[i];
        if (b.b) continue;
        var k = 1 - (now - b.t) / LASER_MS;                  // 1 — щойно, 0 — згасло
        var p = me.toScreen(a.x, a.y), q = me.toScreen(b.x, b.y);
        ctx.strokeStyle = rgba(b.c, 0.85 * k);
        ctx.lineWidth = 1.5 + 5 * k;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
    }
    function head(q, k) {
      var s = me.toScreen(q.x, q.y);
      ctx.fillStyle = rgba(q.c, 0.22 * k);
      ctx.beginPath(); ctx.arc(s.x, s.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(q.c, k);
      ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * k).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    trail(this._lz);
    trail(this._lzR);
    if (held) head({ x: this._lzHead.x, y: this._lzHead.y, c: this.laserColor }, 1);   // тримають на місці — свого кольору
    else if (this._lz.length) { var l = this._lz[this._lz.length - 1]; head(l, Math.max(0, 1 - (now - l.t) / LASER_MS)); }
    if (this._lzR.length) { var r = this._lzR[this._lzR.length - 1]; head(r, Math.max(0, 1 - (now - r.t) / LASER_MS)); }
    this._laserRun();
  };

  /** Скасувати недомальовану дугу (Escape, інший інструмент, інший слайд). */
  Board.prototype.cancelArc = function () {
    if (!this._arcArm && !(this.draft && this.draft.t === 'q')) return false;
    this._arcArm = null;
    this._arcStage = 0;
    if (this.draft && this.draft.t === 'q') { this.draft = null; this._draftBy = null; }
    if (this.opts.onArcStage) this.opts.onArcStage(0);
    this.render();
    return true;
  };

  Board.prototype._pointAt = function (w) {
    this.snapshot();
    var snapP = window.Points
      ? Points.snap(w.x, w.y, this.items())
      : { p: [w.x, w.y] };
    var np = { t: 'o', id: uid('pt'), c: this.color, w: this.width,
               r: this.pointSize || 0,
               n: window.Points ? Points.nameFor(snapP, this.items()) : '',
               p: [round(snapP.p[0]), round(snapP.p[1])] };
    if (snapP.on) np.on = snapP.on;
    this.slide.items.push(np);
    this.changed();
  };

  /* Зʼєднання: клацнули першу точку, клацнули другу — між ними відрізок.
     Проміжний стан живе в самому рушії, бо він скороминущий: перемкнули
     інструмент — і він зник, нічого по собі не лишивши. */
  Board.prototype._linkAt = function (w) {
    /* Радіус влучання — у пікселях екрана, а не в координатах дошки.
       Інакше на віддаленому масштабі точка стає недосяжною: вона на
       вигляд там само, а зона влучання зменшується разом із кресленням.
       Пальцем — ширший: він закриває саму точку, у яку цілиться. */
    var grab = Math.max(this._coarse ? 22 : 14, this.width * 4) / this.scale;
    var byId = idMap(this.items());

    var hitP = null, bestD = Infinity;
    this.items().forEach(function (x) {
      if (x.t !== 'o') return;
      var q = window.Points ? Points.at(x, byId) : x.p;
      if (!q) return;
      var d = Math.hypot(w.x - q[0], w.y - q[1]);
      // у великої точки зона влучання не менша за саму точку
      var g = Math.max(grab, pointR(x) * 1.4);
      if (d <= g && d < bestD) { bestD = d; hitP = x; }
    });

    /* Точки поруч немає — ставимо її тут же й ведемо далі. Раніше клік
       повз точку мовчки скасовував початий звʼязок: людина клацала двічі
       й вирішувала, що інструмент не працює. Тепер провести лінію можна
       з порожнього місця, а точки зʼявляться самі. */
    if (!hitP) {
      var snapL = window.Points
        ? Points.snap(w.x, w.y, this.items())
        : { p: [w.x, w.y] };
      this.snapshot();
      hitP = { t: 'o', id: uid('pt'), c: this.color, w: this.width,
               r: this.pointSize || 0,
               n: window.Points ? Points.nameFor(snapL, this.items()) : '',
               p: [round(snapL.p[0]), round(snapL.p[1])] };
      if (snapL.on) hitP.on = snapL.on;
      this.slide.items.push(hitP);
    }

    if (!this.linkFrom) { this.linkFrom = hitP.id; this.changed(); return; }
    if (this.linkFrom === hitP.id) { this.linkFrom = null; this.render(); return; }

    var pair = [this.linkFrom, hitP.id].sort().join('|');
    var dup = this.items().some(function (x) {
      return x.t === 'c' && [x.a1, x.a2].sort().join('|') === pair;
    });
    if (!dup) {
      this.snapshot();
      var aligned = this._alignTangent(byId[this.linkFrom], hitP, byId);
      var nl = { t: 'c', id: uid('ln'), c: this.color, w: this.linkW(),
                 a1: this.linkFrom, a2: hitP.id };
      if (this.linkKind && this.linkKind !== 'seg') nl.k = this.linkKind;
      if (this.linkDash) nl.dash = 1;
      this.slide.items.push(nl);
      this.linkFrom = null;
      this.changed();
      if (aligned && this.opts.onTangent) this.opts.onTangent(aligned);
    } else {
      this.linkFrom = null;
      this.changed();          // могла зʼявитися нова точка — її треба зберегти
    }
  };

  /** Напівпрозора заливка з того ж кольору, що й контур. */
  function fillFrom(color) {
    var m = /^#([0-9a-f]{6})$/i.exec(color || '');
    if (!m) return 'rgba(75,63,219,.14)';
    var n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.15)';
  }

  Board.prototype._dragTo = function (w) {
    /* Зсув — округлений так само, як координати (до 0,1), а решта лишається
       на наступний рух: інакше округлення губилося на кожному кроці, і
       обʼєкт відставав від курсора тим більше, чим довше його тягли. */
    var dx = round(w.x - this._drag.x), dy = round(w.y - this._drag.y);
    this._drag.items.forEach(function (it) { moveItem(it, dx, dy); });
    this._drag.x += dx; this._drag.y += dy;
    this.render();
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
  };

  Board.prototype._bandTo = function (w) {
    this.band.x1 = w.x; this.band.y1 = w.y;
    if (this.band.ask) { this.render(); return; }
    var found = this._itemsInRect(this.band);
    this.selection = this.band.add
      ? this.selection.filter(function (x) { return found.indexOf(x) < 0; }).concat(found)
      : found;
    if (this.opts.onSelect) this.opts.onSelect(this.selection);
    this.render();
  };

  /* ---------- Автопрокрутка біля краю, як у Miro ----------

     Тягнуть рамку виділення чи обʼєкти, і курсор підійшов до краю
     полотна (або вийшов за нього) — дошка сама їде в той бік, а рамка
     чи обʼєкт — разом із курсором. Що глибше в край, то швидше; що довше
     тримаєш — то швидше (до ×3 за дві секунди): 9 px за кадр повзли так,
     що до сусідньої сторінки PDF не дочекатися. */
  var EDGE = 36;          // px від краю, де починає їхати
  var PAN_PX = 22;        // px екрана за кадр (16 мс) на глибині одного EDGE, на старті
  var PAN_RAMP_MS = 1000; // за стільки швидкість додає ще одну стартову, до ×3

  function edgeAxis(v, size) {
    if (size < EDGE * 4) return 0;                 // крихітне полотно — без автопрокрутки
    if (v < EDGE) return -Math.min(2, (EDGE - v) / EDGE);
    if (v > size - EDGE) return Math.min(2, (v - (size - EDGE)) / EDGE);
    return 0;
  }

  Board.prototype._edgePan = function (p) {
    var vx = edgeAxis(p.x, this.cssW) * PAN_PX, vy = edgeAxis(p.y, this.cssH) * PAN_PX;
    if (!vx && !vy) { this._autoPan = null; return; }
    var start = !this._autoPan;
    this._autoPan = { vx: vx, vy: vy, p: { x: p.x, y: p.y }, held: start ? 0 : this._autoPan.held };
    if (start) this._autoPanLoop();
  };

  Board.prototype._autoPanLoop = function () {
    var self = this, last = null;
    function frame(t) {
      if (!self._autoPan) return;
      var dt = last == null ? 16 : Math.max(0, Math.min(50, t - last));
      last = t;
      self._autoPanStep(dt);
      if (self._autoPan) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /** Один крок автопрокрутки за dt мс. */
  Board.prototype._autoPanStep = function (dt) {
    var a = this._autoPan;
    if (!a) return;
    if (!this._drag && !this.band) { this._autoPan = null; return; }
    a.held += dt;
    var k = dt / 16 * (1 + Math.min(2, a.held / PAN_RAMP_MS));
    this.cam.x += a.vx * k / this.scale;
    this.cam.y += a.vy * k / this.scale;
    var w = this.toWorld(a.p.x, a.p.y);
    if (this._drag) this._dragTo(w); else this._bandTo(w);
    if (this.opts.onViewChange) this.opts.onViewChange();
  };

  Board.prototype._pointerMove = function (e) {
    if (!this.slide) return;
    // дотик, відкинутий як долоня, нічого не рухає й не пише
    if (e.pointerType === 'touch' && !this._pointers[e.pointerId]) return;
    var p = this.eventPos(e);
    this.lastPointer = p;
    // палець без гумки в роботі нічого не показує: дотик може бути початком масштабу
    this._hover = e.pointerType === 'touch' && !this._erasing ? null : p;
    if (this._erasing && e.timeStamp != null) this._eraserPace(p, e.timeStamp);
    this._placeEraser();
    if (this._pointers[e.pointerId]) this._pointers[e.pointerId] = p;

    var ids = Object.keys(this._pointers);
    if (ids.length >= 2 && this._pinch) {
      var a = this._pointers[ids[0]], b = this._pointers[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      /* Два пальці — і масштаб, і рух, як у будь-якій карті: місце
         креслення, що було між пальцями, лишається між ними. Досі полотно
         лише масштабувалося, а рухати його на телефоні без стилуса можна
         було тільки «рукою» — останньою кнопкою на панелі. */
      var pin = this.toWorld(this._pinch.mx, this._pinch.my);
      if (this._pinch.dist > 0) {
        this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this.scale * d / this._pinch.dist));
      }
      this.cam.x = pin.x - mx / this.scale;
      this.cam.y = pin.y - my / this.scale;
      this._pinch.dist = d;
      this._pinch.mx = mx;
      this._pinch.my = my;
      this.viewChanged();
      return;
    }

    /* Палець, що мав поставити точку чи текст, поїхав далі за дотик — це
       рух полотна, а не дотик. Без цього на телефоні без стилуса полотно з
       точкою чи текстом у руці не рухалось ніяк, крім двох пальців. */
    var tw = this._tapWait;
    if (tw && tw.id === e.pointerId && Math.hypot(p.x - tw.x, p.y - tw.y) > TAP_SLOP) {
      this._tapWait = null;
      this._pan = { sx: tw.x, sy: tw.y, camx: this.cam.x, camy: this.cam.y,
                    touch: this._kinds[e.pointerId] === 'touch' };
    }

    if (this._pan) {
      this.cam.x = this._pan.camx - (p.x - this._pan.sx) / this.scale;
      this.cam.y = this._pan.camy - (p.y - this._pan.sy) / this.scale;
      this.viewChanged();
      return;
    }

    var w = this.toWorld(p.x, p.y);
    if (this.opts.onCursor && this.slide) { try { this.opts.onCursor(w, this.slide.id); } catch (err) {} }

    if (this._lzOn != null && this._lzOn === e.pointerId) {
      this._lzHead = { x: w.x, y: w.y };
      this._laserMove(w, false);
      return;
    }

    if (this.placing) { this.placing.at = w; this.render(); return; }

    // повели — це вже не дотик до частини фігури
    if (this._tap && this._tap.id === e.pointerId && Math.hypot(p.x - this._tap.x, p.y - this._tap.y) > (this._coarse ? 10 : 4)) {
      var t0 = this._tap;
      this._tap = null;
      if (t0.part.hold && !this._drag && !this._resize) {
        this.clearSelection();
        this.band = { x0: t0.w.x, y0: t0.w.y, x1: w.x, y1: w.y };
      }
    }

    // гумка пальцем: перший рух — і стирає звідти, де торкнулась
    if (this._eraseWait && this._eraseWait.id === e.pointerId) {
      var ew = this._eraseWait;
      this._eraseWait = null;
      this._startErase(ew.w);
    }

    if (this.draft && this.draft.t === 'q') {
      if (this._draftBy == null || e.pointerId === this._draftBy) this._arcMove(w, e);
      return;
    }

    if (this._erasing) { this._erase(w.x, w.y); return; }

    if (this._resize) {
      this._dragHandle(w, e.shiftKey, e.altKey);
      this.render();
      if (this.opts.onSelect) this.opts.onSelect(this.selection);
      return;
    }

    if (this._gscale) {
      var gs = this._gscale;
      // пропорційно: беремо більшу з двох змін, як у тексту
      var kf = Math.max(Math.abs(w.x - gs.ax) / gs.w0, Math.abs(w.y - gs.ay) / gs.h0);
      kf = Math.max(0.05, Math.min(40, kf));
      gs.items.forEach(function (it, i) { scaleItemFrom(it, gs.src[i], kf, gs.ax, gs.ay); });
      this.syncConstructions();
      this.render();
      if (this.opts.onSelect) this.opts.onSelect(this.selection);
      return;
    }

    if (this._drag) { this._dragTo(w); this._edgePan(p); return; }

    if (this.band) { this._bandTo(w); this._edgePan(p); return; }

    if (!this.draft) {
      if (this.tool === 'poly') this._polyHover(w);
      if (this.tool === 'select' && !this.readOnly) {
        var h = this._handleAt(w.x, w.y);
        if (h) {
          var cs = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize',
                     sw: 'nesw-resize', p1: 'crosshair', p2: 'crosshair', flev: 'ns-resize', tu: 'grab', pv: 'grab', tc: 'move',
                     gnw: 'nwse-resize', gse: 'nwse-resize', gne: 'nesw-resize', gsw: 'nesw-resize' };
          this.canvas.style.cursor = cs[h.id] || 'pointer';
        } else {
          var under = this._hitTest(w.x, w.y);
          this.canvas.style.cursor = this._turnAt(w, under) ? 'pointer' : { flev: 'ns-resize', fx1: 'pointer', tu: 'grab', pv: 'grab' }[this._gripAt(w, under)] || (under ? 'move' : 'default');
        }
      }
      return;
    }

    if (this.draft.t === 'p') {
      if (this._draftBy != null && e.pointerId !== this._draftBy) return;   // штрих пише лише те, що його почало
      if (this.draft.as) return;                 // перо притримали — фігура вже рівна (tidy.js)
      if (this._rest) this._rest(p);
      /* Усі точки, а не одна на кадр. Браузер зводить рух пера в одну
         подію на кадр (60 разів на секунду), а перо й миша дають у кілька
         разів більше. Досі бралась лише остання — і швидко написана буква
         ставала ламаною з відрізків, а дрібний почерк губив деталі.
         Проміжні точки віддає getCoalescedEvents — їх і беремо. */
      var d2 = this.draft.d;
      var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
      if (!evs.length) evs = [e];
      var rect = this.canvas.getBoundingClientRect();
      /* Ближче за 1¼ пікселя на екрані — та сама точка. Частіші нічого не
         додають до форми (кут букви відхиляється менше ніж на третину
         пікселя), а штрих від них важчав у кілька разів — і запис, і
         відправка, і «крок назад». Проріджувати ж готовий штрих не можна:
         кути букв заокруглювались. */
      var minD = 1.25 / this.scale;
      var added = false;
      for (var ci = 0; ci < evs.length; ci++) {
        var cw = this.toWorld(evs[ci].clientX - rect.left, evs[ci].clientY - rect.top);
        var lx = d2[d2.length - 2], ly = d2[d2.length - 1];
        if (Math.hypot(cw.x - lx, cw.y - ly) < minD) continue;
        d2.push(round(cw.x), round(cw.y));
        added = true;
      }
      if (added) this.renderInk();
      return;
    } else {
      var pos = { x: w.x, y: w.y };
      var dsh = this.draft.t === 'g' ? SHAPES[this.draft.sh] : null;
      var lockShape = dsh && dsh.lock;
      if (e.shiftKey || lockShape) {
        var ddx = w.x - this.draft.a[0], ddy = w.y - this.draft.a[1];
        if (this.draft.t === 'l' || this.draft.t === 'a') {
          if (Math.abs(ddx) > Math.abs(ddy)) pos = { x: w.x, y: this.draft.a[1] };
          else pos = { x: this.draft.a[0], y: w.y };
        } else {
          // тримаємо природне відношення сторін фігури (для квадрата й кола це 1)
          var ar = (lockShape && dsh.ar) ? dsh.ar : 1;
          var aw = Math.abs(ddx), ah = Math.abs(ddy), nw2, nh2;
          if (aw / ar > ah) { nw2 = aw; nh2 = aw / ar; } else { nh2 = ah; nw2 = ah * ar; }
          pos = { x: this.draft.a[0] + (ddx < 0 ? -nw2 : nw2),
                  y: this.draft.a[1] + (ddy < 0 ? -nh2 : nh2) };
        }
      }
      this.draft.a[2] = round(pos.x);
      this.draft.a[3] = round(pos.y);
    }
    this.render();
  };

  Board.prototype._pointerUp = function (e) {
    var tap = this._tap;
    this._tap = null;
    this._lift(e);
    if (tap && tap.id === e.pointerId && e.type !== 'pointercancel' && this.selectedFigure() === tap.fig) {
      if (this.selection[0] !== tap.it) { this.setSelection([tap.it]); this.render(); }
      this.opts.onPart(tap.part, { x: tap.x, y: tap.y }, tap.it);
    }
  };

  Board.prototype._lift = function (e) {
    // дотик, відкинутий як долоня (у _pointers його немає), нічого не закінчує
    if (!this._pointers[e.pointerId] && e.pointerType === 'touch') return;
    var upKind = this._kinds[e.pointerId] || e.pointerType || 'mouse';
    this._autoPan = null;                          // відпустили — дошка більше не їде
    delete this._pointers[e.pointerId];
    delete this._kinds[e.pointerId];
    var left = Object.keys(this._pointers);
    // усі пальці підняли — жест скінчився, і повертати перу вже нічого
    var touchLeft = false;
    for (var li = 0; li < left.length; li++) if (this._kinds[left[li]] === 'touch') touchLeft = true;
    if (!touchLeft) this._touchView = null;
    if (left.length < 2) this._pinch = null;
    else if (this._pinch) {
      /* Підняли один із трьох пальців — жест ведуть ті два, що лишились.
         Відлік беремо від них, інакше полотно стрибнуло б на різницю. */
      var la = this._pointers[left[0]], lb = this._pointers[left[1]];
      this._pinch = { dist: Math.hypot(la.x - lb.x, la.y - lb.y), mx: (la.x + lb.x) / 2, my: (la.y + lb.y) / 2 };
    }

    if (this._lzOn != null && this._lzOn === e.pointerId) {
      this._lzOn = null;
      this._laserFlush();
      this._laserRun();
      return;
    }

    /* Дотик без руху й без другого пальця — тепер саме час поставити точку,
       лінію чи поле тексту. Перерваний дотик (дзвінок, системний жест)
       не ставить нічого. */
    if (this._tapWait && this._tapWait.id === e.pointerId) {
      var tw = this._tapWait;
      this._tapWait = null;
      if (e.type !== 'pointercancel' && tw.what === this.tool) {
        if (tw.what === 'point') this._pointAt(tw.w);
        else if (tw.what === 'link') this._linkAt(tw.w);
        else if (tw.what === 'poly') this._polyTap(tw.w);
        else if (tw.what === 'text' && this.opts.onTextPlace) {
          this.opts.onTextPlace(tw.w, { x: tw.x, y: tw.y }, upKind);
        }
      }
      return;
    }

    // гумку пальцем торкнули й підняли, не ведучи, — стираємо там, де торкнулись
    if (this._eraseWait && this._eraseWait.id === e.pointerId) {
      var ew = this._eraseWait;
      this._eraseWait = null;
      if (e.type === 'pointercancel') return;
      this._startErase(ew.w);
    }

    if (this._placeDown) {
      var pd = this._placeDown;
      this._placeDown = null;
      if (pd.id === e.pointerId && this.placing) {
        var pp = this.eventPos(e);
        this._commitPlacing(this.toWorld(pp.x, pp.y));
      }
      return;
    }

    if (this._pan) { this._pan = null; this.canvas.style.cursor = ''; this.applyCursor(); return; }
    /* Кінець дії — через changed(), як у решти: так крок історії знає, що
       дія була, і закривається правильно. Досі тут кликали лише onChange,
       і крок перетягування лишався «порожнім» назавжди. */
    // ids — чого торкнувся жест: якщо посеред нього лягло чуже, крок перераховується
    function idsOf(list) { return (list || []).map(function (it) { return it && it.id; }); }
    if (this._erasing) {
      this._erasing = false;
      this._rebaseTop(this._erasedIds);
      this._erasedIds = null;
      this.changed();
      return;
    }
    if (this._resize) {
      var rs = this._resize;
      this._resize = null;
      svFit = null;                       // тягнення скінчилося — фіксація не потрібна
      if (rs.id === 'unf' && rs.item.un < 0.05) this._unfoldTo(rs.item, 0);
      this._rebaseTop(idsOf([rs.item]));
      this.changed();
      return;
    }
    if (this._gscale) {
      var gsl = this._gscale;
      this._gscale = null;
      this._rebaseTop(idsOf(gsl.items));
      this.changed();
      return;
    }
    if (this._drag) {
      var dr = this._drag;
      this._drag = null;
      this._rebaseTop(idsOf(dr.items));
      this.changed();
      return;
    }

    if (this.band && this.band.ask) { this._askUp(e.type === 'pointercancel'); return; }
    if (this.band) {
      this.band = null;
      if (this.opts.onSelect) this.opts.onSelect(this.selection);
      this.render();
      return;
    }

    if (this.draft && this.draft.t === 'q') {
      if (this._draftBy != null && e.pointerId !== this._draftBy) return;
      this._arcUp();
      return;
    }

    if (this.draft && this.draft.t === 'p') {
      if (this._draftBy != null && e.pointerId !== this._draftBy) return;   // піднялось не те, що пише
      var pd2 = this.draft, neat = pd2.as;
      delete pd2.as;
      this.draft = null;
      this._draftBy = null;
      /* Без корекції почерку штрих лягає точно таким, яким його бачили під
         пером: жодного «доведення» після відпускання — від нього буква
         помітно змінювала форму. */
      var even = this.evenLines && !neat && this._even(pd2);          // риска дробу, корінь, відрізок — рівні (tidy.js)
      if (even) pd2.d = even;
      else if (this.smoothing) pd2.d = smoothStroke(pd2.d, pd2.w);
      /* Крок назад — зараз, коли перо піднялось, і лише «додано цей штрих»
         (див. _stepAdd): чуже, що могло лягти посеред штриха, ним не
         зачіпається, і перераховувати нічого не треба. */
      var stroke = ided(pd2);
      var redone = this.hand && !neat ? this.hand.take(stroke, 1 / this.scale, this.slide) : [];     // перша риска «+» рівняється разом із другою
      this._stepAdd(stroke);
      this.slide.items.push(stroke);
      this.rememberInitialView();
      this.changed(!redone.length && this._inkAppend(stroke));
      if (neat) this._layNeat(stroke, neat);
      return;
    }

    if (this.draft) {
      var d = this.draft;
      var keep = true;
      if (d.t !== 'p') keep = Math.hypot(d.a[2] - d.a[0], d.a[3] - d.a[1]) * this.scale > 4;
      /* Вісь завжди горизонтальна: похилої числової осі не буває, а тягнути
         мишею рівно неможливо. Вирівнюємо в мить відпускання. */
      if (d.t === 'n') d.a[3] = d.a[1];
      /* Площина, менша за долоню, — це не побудова, а пляма. Крихітну
         розтягуємо до придатного розміру замість того, щоб викидати. */
      if (d.t === 'f') {
        if (Math.abs(d.a[2] - d.a[0]) < 120) d.a[2] = d.a[0] + 560;
        if (Math.abs(d.a[3] - d.a[1]) < 90) d.a[3] = d.a[1] + 420;
        keep = true;
      }
      if (d.t === 's') {
        if (Math.abs(d.a[2] - d.a[0]) < 90) d.a[2] = d.a[0] + 340;
        if (Math.abs(d.a[3] - d.a[1]) < 90) d.a[3] = d.a[1] + 340;
        keep = true;
      }
      if (keep) {
        this.slide.items.push(ided(d));
        this._rebaseTop([d.id]);            // посеред штриха могло лягти чуже
        this.rememberInitialView();
      } else {
        this.history.pop();                  // крок цього жесту: посеред жесту його не закривають
      }
      this.draft = null;
      /* Намальовану фігуру — одразу в рамку: далі її підписують і тягнуть, а
         не малюють другу таку саму. Вісь — теж: далі на неї ставлять числа. Лише там, де дотик до сторони щось дає. */
      if (keep && (d.t === 'g' || d.t === 'n' || d.t === 's') && this.opts.onPart) { this.setTool('select'); this.setSelection([d]); }
      this.changed();
    }
  };

  /**
   * Запам'ятати вигляд слайда в момент, коли на ньому з'явився перший об'єкт.
   * Потім при кожному відкритті слайд показується саме так — як у момент,
   * коли на нього залили скріншот або почали писати.
   */
  Board.prototype.rememberInitialView = function () {
    if (!this.slide || this.slide.view) return;
    this.slide.view = this._viewNow();
  };

  /** Перезаписати збережений вигляд слайда поточним. */
  Board.prototype.saveCurrentView = function () {
    if (!this.slide) return false;
    this.slide.view = this._viewNow();
    if (this.opts.onChange) this.opts.onChange();
    return true;
  };

  /* Вигляд — разом із розміром екрана, на якому його бачили (w, h). Без
     нього інший екран не знав, який шматок креслення мали на увазі, і
     телефон показував слайд з ноутбука тим самим масштабом — чверть. */
  Board.prototype._viewNow = function () {
    var v = { x: round(this.cam.x), y: round(this.cam.y), s: Math.round(this.scale * 1e4) / 1e4 };
    if (this.cssW && this.cssH) { v.w = Math.round(this.cssW); v.h = Math.round(this.cssH); }
    return v;
  };

  Board.prototype._wheel = function (e) {
    e.preventDefault();
    if (e.shiftKey && !e.ctrlKey) {
      this.cam.x += e.deltaY / this.scale;
      this.viewChanged();
      return;
    }
    var p = this.eventPos(e);
    this.zoomAt(Math.pow(0.999, e.deltaY * (e.ctrlKey ? 2.4 : 1)), p.x, p.y);
  };

  /* Гумка стирає лише написане від руки — штрихи олівця, як у Miro.
     Досі вона прибирала все, чого торкнулась, і разом із позначками на
     фото ДЗ зникало саме фото. Фото, текст, фігури й графіки — окремі
     обʼєкти: їх прибирають виділенням і Delete. */
  var ERASABLE = { p: 1 };
  var ERASER_MIN = 10, ERASER_MAX = 120, ERASER_PEEK_MS = 900;
  Board.ERASER_MIN = ERASER_MIN;
  Board.ERASER_MAX = ERASER_MAX;

  /** Розмір гумки — діаметр на екрані. Поки курсор не над дошкою, коло на мить показується посередині. */
  Board.prototype.setEraserSize = function (d) {
    if (!(Number(d) > 0)) return;
    this.eraserSize = Math.max(ERASER_MIN, Math.min(ERASER_MAX, Math.round(Number(d))));
    var self = this;
    clearTimeout(this._erPeek);
    this._erPeek = setTimeout(function () { self._erPeek = null; self._placeEraser(); }, ERASER_PEEK_MS);
    this._placeEraser();
  };

  /** Де показати коло гумки: під курсором, посередині (поки міняють розмір) або ніде — null. */
  Board.prototype._eraserAt = function () {
    if (this.tool !== 'eraser' || this.readOnly || this.spaceDown) return null;
    return this._hover || (this._erPeek ? { x: this.cssW / 2, y: this.cssH / 2 } : null);
  };

  /* Гумка «під колом» росте, коли нею ведуть швидко, — як у Microsoft
     Whiteboard: повільно стираєш точно, розмахнувся — змітаєш широко.
     Швидкість — у пікселях екрана за мілісекунду, згладжена: рука й планшет
     дають її ривками. «Весь штрих» не росте: зачепив би зайве. */
  var GROW = { max: 4, from: 0.5, full: 3.5, ease: 90, limit: 240 };

  Board.prototype._growEraser = function (speed, dt) {
    var k = Math.max(0, Math.min(1, (speed - GROW.from) / (GROW.full - GROW.from)));
    var want = this.eraserWhole ? 1 : 1 + (GROW.max - 1) * k;
    this._erGrow += (want - this._erGrow) * (1 - Math.exp(-dt / GROW.ease));
    if (Math.abs(this._erGrow - 1) < 0.01) this._erGrow = 1;
  };

  /** Нове місце курсора під час стирання: яка швидкість — таке й коло. */
  Board.prototype._eraserPace = function (p, t) {
    var was = this._erPace, dt = was ? t - was.t : 0;
    if (dt > 0) this._growEraser(Math.hypot(p.x - was.x, p.y - was.y) / dt, dt);
    if (dt > 0 || !was) this._erPace = { x: p.x, y: p.y, t: t };
    this._eraserCalm();
  };

  /** Один кадр спокою: рука стоїть або гумку підняли — коло меншає до обраного. true — ще не все. */
  Board.prototype._eraserRelax = function (t) {
    if (!this._erasing || !this._erPace || t - this._erPace.t > 40) { this._growEraser(0, 16); this._placeEraser(); }
    return this._erGrow > 1;
  };

  Board.prototype._eraserCalm = function () {
    if (this._erRaf || this._erGrow === 1) return;
    var self = this;
    this._erRaf = requestAnimationFrame(function frame(t) {
      self._erRaf = self._eraserRelax(t) ? requestAnimationFrame(frame) : null;
    });
  };

  /** Діаметр гумки просто зараз. */
  Board.prototype._eraserNow = function () {
    return Math.min(this.eraserSize * this._erGrow, Math.max(this.eraserSize, GROW.limit));
  };

  /** Яка гумка: true — весь штрих, якого торкнулась; false — лише те, що під колом. */
  Board.prototype.setEraserWhole = function (on) {
    this.eraserWhole = !!on;
    this._placeEraser();
  };

  /* Коло гумки: саме та площа, яку вона зітре. Лежить у шарі над полотном,
     тож рух курсора дошку не перемальовує. */
  Board.prototype._placeEraser = function () {
    var p = this._eraserAt();
    if (!p) { if (this._eraserEl) this._eraserEl.style.display = 'none'; return; }
    var host = this._peerHost();
    if (!host) return;
    var el = this._eraserEl;
    if (!el) {
      el = this._eraserEl = document.createElement('div');
      el.className = 'board-eraser';
      el.style.cssText = 'position:absolute;left:0;top:0;box-sizing:border-box;border-radius:50%;' +
        'border:1.5px solid #3D3B63;box-shadow:0 0 0 1.5px rgba(255,255,255,.85)';
      host.appendChild(el);
    }
    this._sizePeerHost(host);
    var d = Math.round(this._eraserNow() * 10) / 10;
    el.style.width = el.style.height = d + 'px';
    // залите — зітре саме цю площу; порожнє пунктирне — штрихи, яких торкнеться
    el.style.background = this.eraserWhole ? 'none' : 'rgba(75,63,219,.10)';
    el.style.borderStyle = this.eraserWhole ? 'dashed' : 'solid';
    el.style.transform = 'translate(' + Math.round(p.x - d / 2) + 'px,' + Math.round(p.y - d / 2) + 'px)';
    el.style.display = '';
  };

  /**
   * Прибрати з ламаної d те, що всередині кола. null — коло її не чіпає,
   * інакше частини, що лишились (може бути й жодної).
   */
  function cutStroke(d, x, y, r) {
    if (d.length < 4) return Math.hypot(d[0] - x, d[1] - y) <= r ? [] : null;
    var out = [], cur = [d[0], d[1]], hit = false;
    for (var i = 0; i + 3 < d.length; i += 2) {
      var ax = d[i], ay = d[i + 1], dx = d[i + 2] - ax, dy = d[i + 3] - ay;
      // де відрізок (t від 0 до 1) входить у коло й де виходить
      var A = dx * dx + dy * dy, B = (ax - x) * dx + (ay - y) * dy;
      var D = B * B - A * ((ax - x) * (ax - x) + (ay - y) * (ay - y) - r * r);
      if (!A) continue;                                  // та сама точка двічі
      var root = Math.sqrt(Math.max(0, D)), t0 = (-B - root) / A, t1 = (-B + root) / A;
      if (Math.min(1, t1) <= Math.max(0, t0)) { cur.push(d[i + 2], d[i + 3]); continue; }
      hit = true;
      if (t0 > 0) cur.push(round(ax + dx * t0), round(ay + dy * t0));
      if (cur.length >= 4) out.push(cur);
      cur = t1 < 1 ? [round(ax + dx * t1), round(ay + dy * t1), d[i + 2], d[i + 3]] : [];
    }
    if (cur.length >= 4) out.push(cur);
    return hit ? out : null;
  }

  /** Чи може коло радіуса r на шляху від a до b зачепити ламану (за рамкою). */
  function nearStroke(d, a, b, r) {
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (var i = 0; i < d.length; i += 2) {
      x1 = Math.min(x1, d[i]); x2 = Math.max(x2, d[i]);
      y1 = Math.min(y1, d[i + 1]); y2 = Math.max(y2, d[i + 1]);
    }
    return Math.max(a.x, b.x) + r >= x1 && Math.min(a.x, b.x) - r <= x2 &&
      Math.max(a.y, b.y) + r >= y1 && Math.min(a.y, b.y) - r <= y2;
  }

  /* Стирає саме те, що накрила: штрих ділиться на частини, перша лишається
     тим самим обʼєктом. А гумка «весь штрих» прибирає його цілком. Між двома положеннями курсора коло йде кроками —
     інакше після швидкого руху лишались би острівці. */
  Board.prototype._erase = function (x, y) {
    var r = this._eraserNow() / 2 / this.scale;
    var to = { x: x, y: y, r: r }, from = this._eraseFrom || to;
    this._eraseFrom = to;
    var steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (Math.min(r, from.r) / 2)));
    var items = this.items(), ids = this._erasedIds, changed = false;
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i], half = (it.w || 0) / 2;      // межу видно за краєм штриха, а не за його серединою
      if (!ERASABLE[it.t] || !this.editable(it) || !nearStroke(it.d, from, to, Math.max(r, from.r) + half)) continue;
      var parts = [it.d], hit = false;
      for (var k = 0; k <= steps; k++) {
        // коло дорогою росте чи меншає — від попереднього розміру до теперішнього
        var cx = from.x + (x - from.x) * k / steps, cy = from.y + (y - from.y) * k / steps, reach = from.r + (r - from.r) * k / steps + half;
        parts = parts.reduce(function (all, d) {
          var left = cutStroke(d, cx, cy, reach);
          if (left) hit = true;
          return all.concat(left || [d]);
        }, []);
      }
      if (!hit) continue;
      if (this.eraserWhole) parts = [];
      changed = true;
      if (ids && it.id) ids.push(it.id);
      var fresh = parts.map(function (d, n) {
        var part = Object.assign({}, it, { d: d });
        if (n) { part.id = uid('it'); if (ids) ids.push(part.id); }
        return part;
      });
      items.splice.apply(items, [i, 1].concat(fresh));
    }
    if (changed) this.render();
  };

  /* ---------- Дії ---------- */

  Board.prototype.addText = function (world, value) {
    if (!value || !this.slide) return null;
    this.snapshot();
    var it = { t: 'x', c: this.color, s: this.fontSize,
               p: [round(world.x), round(world.y)], v: value };
    this.slide.items.push(ided(it));
    this.rememberInitialView();
    this.changed();
    return it;
  };

  /* ---------- Питання учня (показує asks.js) ---------- */

  /** Обвели шматочок інструментом «Питання»; рука зрушила менш як на 8 px — це дотик у точку. */
  Board.prototype._askUp = function (dropped) {
    var r = this.band, tap = Math.hypot(r.x1 - r.x0, r.y1 - r.y0) * this.scale < 8;
    this.band = null;
    this.render();
    if (dropped || !this.opts.onAsk) return;
    this.opts.onAsk((tap ? [r.x0, r.y0, r.x0, r.y0]
      : [Math.min(r.x0, r.x1), Math.min(r.y0, r.y1), Math.max(r.x0, r.x1), Math.max(r.y0, r.y1)]).map(round));
  };

  Board.prototype.addAsk = function (a, v) {
    var it = ided({ t: 'ask', a: a, v: v });
    this._asksDo(function (items) { return items.concat(it); });
    return it;
  };

  Board.prototype.editAsk = function (id, p) {
    this._asksDo(function (items) { items.forEach(function (it) { if (it.id === id) Object.assign(it, p); }); return items; });
  };

  Board.prototype.removeAsk = function (id) {
    this._asksDo(function (items) { return items.filter(function (it) { return it.id !== id; }); });
  };

  Board.prototype._asksDo = function (change) {
    if (this.readOnly || !this.slide) return;
    this.snapshot();
    this.slide.items = change(this.slide.items);
    this.changed();
  };

  /**
   * Точка у світових координатах, куди слід щось ставити:
   * позиція курсора над полотном, а якщо її немає — центр видимої області.
   */
  Board.prototype.dropPoint = function (at) {
    var p = at || this.lastPointer;
    var inside = p && p.x >= 0 && p.y >= 0 && p.x <= this.cssW && p.y <= this.cssH;
    if (inside) return this.toWorld(p.x, p.y);
    return {
      x: this.cam.x + this.cssW / (2 * this.scale),
      y: this.cam.y + this.cssH / (2 * this.scale)
    };
  };

  /** at — необов'язкова точка екрана (пікселі полотна), напр. місце відпускання файлу. */
  Board.prototype.addImage = function (meta, at) {
    if (!this.slide || !meta || !meta.key) return null;

    var maxW = (this.cssW * 0.7) / this.scale;
    var maxH = (this.cssH * 0.7) / this.scale;
    var k = Math.min(1, maxW / meta.w, maxH / meta.h);
    var w = Math.max(20, meta.w * k), h = Math.max(20, meta.h * k);

    var at0 = this.dropPoint(at);
    var cx = at0.x, cy = at0.y;

    var item = {
      t: 'i', k: meta.key, r: meta.w / meta.h,
      a: [round(cx - w / 2), round(cy - h / 2), round(cx + w / 2), round(cy + h / 2)]
    };

    this.snapshot();
    this.slide.items.push(ided(item));
    this.rememberInitialView();
    loadImage(meta.key, this.render.bind(this));
    this.setTool('select');
    this.setSelection([item]);
    this.changed();
    return item;
  };

  /**
   * Покласти картинку в задану рамку світових координат.
   * Для пакетної розкладки фото — знімок історії й перемалювання робить викликач.
   */
  Board.prototype.placeImage = function (meta, box) {
    if (!this.slide || !meta || !meta.key) return null;
    var item = {
      t: 'i', k: meta.key, r: meta.w / meta.h,
      a: [round(box.x), round(box.y), round(box.x + box.w), round(box.y + box.h)]
    };
    this.slide.items.push(ided(item));
    loadImage(meta.key, this.render.bind(this));
    return item;
  };

  Board.prototype.deleteSelection = function () {
    if (!this.selection.length || !this.slide) return false;
    this.snapshot();
    var sel = this.selection;
    this.slide.items = this.items().filter(function (it) { return sel.indexOf(it) < 0; });

    /* Відрізок без точки — це посилання в нікуди. Прибираємо разом: інакше
       він лишався б невидимим сміттям, яке ще й заважає позначкам. */
    var alive = {};
    this.slide.items.forEach(function (it) { if (it.t === 'o' && it.id) alive[it.id] = 1; });
    this.slide.items = this.slide.items.filter(function (it) {
      return it.t !== 'c' || (alive[it.a1] && alive[it.a2]);
    });

    this.clearSelection();
    this.changed();
    return true;
  };

  /* Копіювання й дублювання беруть виділене тим самим шляхом, що й
     перенесення на іншу дошку: разом із точками на фігурах і побудовами,
     а в копії — нові номери й переписані звʼязки. Досі копія брала лише
     виділене й зі старими номерами: точки копії «сиділи» на старій фігурі,
     відрізки зʼєднували старі точки, а медіана не копіювалась зовсім. */
  Board.prototype.copySelection = function () {
    var ex = this.exportSelection();
    if (!ex) return 0;
    Board.clipboard = ex.items;
    Board.clipboardN = this.selection.length;
    return Board.clipboardN;
  };

  Board.prototype.hasClipboard = function () {
    return !!(Board.clipboard && Board.clipboard.length);
  };

  /** Вставити з внутрішнього буфера в центр видимої області. */
  Board.prototype.pasteClipboard = function (at) {
    if (!this.hasClipboard() || !this.slide || this.readOnly) return 0;
    var items = Board.clipboard;
    var b = this._scoped(items, function () { return unionBounds(items); });
    var dx = 0, dy = 0;
    if (b) {
      var target = this.dropPoint(at);
      dx = target.x - (b.x1 + b.x2) / 2;
      dy = target.y - (b.y1 + b.y2) / 2;
    }
    return this.importItems(items, dx, dy).length ? (Board.clipboardN || items.length) : 0;
  };

  Board.prototype.duplicateSelection = function () {
    if (!this.selection.length || !this.slide || this.readOnly) return 0;
    var n = this.selection.length;
    var ex = this.exportSelection();
    if (!ex) return 0;
    var off = 24 / this.scale;
    return this.importItems(ex.items, off, off).length ? n : 0;
  };

  /* ---------- Перенесення на іншу дошку ---------- */

  /* Порахувати щось для чужого набору обʼєктів: точки на фігурах, відрізки
     й побудови знаходять своїх «господарів» лише в межах поточного набору. */
  Board.prototype._scoped = function (items, fn) {
    setDrawScope(items);
    var byId = idMap(items), Cn = window.Constructions;
    items.forEach(function (it) {
      if (it.t === 'd') prims.set(it, (byId[it.pid] && Cn) ? Cn.resolve(it, byId[it.pid]) : null);
    });
    try { return fn(); } finally { setDrawScope(this.items()); }
  };

  /**
   * Виділене разом із тим, без чого воно не має сенсу, — щоб перенести на
   * іншу дошку. Побудови їдуть зі своєю фігурою, точки на фігурі — з нею,
   * відрізок — коли обидві його точки теж їдуть. Точка, чия фігура
   * лишається тут, стає вільною на тому самому місці.
   * Повертає { items: копії, ids: номери оригіналів } або null.
   */
  Board.prototype.exportSelection = function () {
    if (!this.selection.length || !this.slide) return null;
    var all = this.items(), map = idMap(all), take = {};
    var picked = this.selection.slice();
    picked.forEach(function (it) {
      if (it.id) take[it.id] = 1;
      // відрізок без своїх точок — ні до чого не привʼязаний
      if (it.t === 'c') { if (map[it.a1]) take[it.a1] = 1; if (map[it.a2]) take[it.a2] = 1; }
    });
    all.forEach(function (it) {
      if (it.t === 'o' && it.on && take[it.on.pid]) take[it.id] = 1;
    });
    all.forEach(function (it) {
      if (it.t === 'd' && take[it.pid]) take[it.id] = 1;
      if (it.t === 'c' && take[it.a1] && take[it.a2]) take[it.id] = 1;
    });

    // порядок — як на слайді, щоб верхнє лишилось верхнім
    var src = all.filter(function (it) {
      if (!(it.id ? take[it.id] : picked.indexOf(it) >= 0)) return false;
      if (it.t === 'd') return !!take[it.pid];
      if (it.t === 'c') return !!(take[it.a1] && take[it.a2]);
      return true;
    });
    if (!src.length) return null;

    var items = src.map(function (it) {
      var c = JSON.parse(JSON.stringify(it));
      if (c.t === 'o' && c.on && !take[c.on.pid]) {
        var q = window.Points ? Points.at(it, map) : it.p;
        if (q) c.p = [round(q[0]), round(q[1])];
        delete c.on;
      }
      return c;
    });
    return { items: items, ids: src.map(function (it) { return it.id; }).filter(Boolean) };
  };

  /**
   * Покласти набір обʼєктів (з exportSelection) на поточний слайд, зсунувши
   * на dx, dy. Номери — нові, звʼязки між обʼєктами переписуються на них:
   * інакше друга копія «сиділа б» на фігурах першої.
   */
  Board.prototype.importItems = function (items, dx, dy) {
    if (this.readOnly || !this.slide || !items || !items.length) return [];
    var copies = JSON.parse(JSON.stringify(items)), ren = {};
    copies.forEach(function (it) { var old = it.id; reided(it); if (old) ren[old] = it.id; });
    copies.forEach(function (it) {
      if (it.t === 'd' && ren[it.pid]) it.pid = ren[it.pid];
      else if (it.t === 'o' && it.on && ren[it.on.pid]) it.on.pid = ren[it.on.pid];
      else if (it.t === 'c') {
        if (ren[it.a1]) it.a1 = ren[it.a1];
        if (ren[it.a2]) it.a2 = ren[it.a2];
      }
      // точки на фігурах, відрізки й побудови їдуть за своїми господарями самі
      moveItem(it, dx || 0, dy || 0);
    });
    this.snapshot();
    var self = this;
    copies.forEach(function (it) {
      self.slide.items.push(it);
      if (it.t === 'i' && it.k && !imgCache[it.k]) loadImage(it.k, self.render.bind(self), it);
    });
    this.rememberInitialView();
    this.syncConstructions();
    this.setTool('select');
    this.setSelection(copies);
    this.changed();
    return copies;
  };

  /** Прибрати обʼєкти з поточного слайда за номерами — одним кроком історії. */
  Board.prototype.removeByIds = function (ids) {
    if (this.readOnly || !this.slide || !ids || !ids.length) return 0;
    var gone = {};
    ids.forEach(function (id) { gone[id] = 1; });
    var before = this.items().length;
    if (!this.items().some(function (it) { return gone[it.id]; })) return 0;
    this.snapshot();
    this.slide.items = this.items().filter(function (it) { return !gone[it.id]; });
    var alive = {};
    this.slide.items.forEach(function (it) { if (it.t === 'o' && it.id) alive[it.id] = 1; });
    this.slide.items = this.slide.items.filter(function (it) {
      return it.t !== 'c' || (alive[it.a1] && alive[it.a2]);
    });
    var sel = this.slide.items;
    this.selection = this.selection.filter(function (it) { return sel.indexOf(it) >= 0; });
    this.changed();
    return before - this.slide.items.length;
  };

  /**
   * Режим «куди покласти»: набір висить напівпрозорим під вказівником, клік
   * (дотик) кладе його туди. Колесо, пробіл і права кнопка рухають полотно
   * як завжди, а між слайдами можна перейти, не відпускаючи набору.
   * onDone(покладені обʼєкти) — або onDone(null), якщо скасували.
   */
  Board.prototype.startPlacing = function (items, onDone) {
    this.cancelPlacing(true);
    if (this.readOnly || !items || !items.length) return false;
    var ghost = JSON.parse(JSON.stringify(items));
    var b = this._scoped(ghost, function () { return unionBounds(ghost); });
    if (!b) return false;
    var self = this;
    ghost.forEach(function (it) {
      if (it.t === 'i' && it.k && !imgCache[it.k]) loadImage(it.k, self.render.bind(self), it);
    });
    this.setTool('select');
    this.clearSelection();
    this.placing = { items: ghost, b: b, at: this.dropPoint(), onDone: onDone };
    this.applyCursor();
    this.render();
    return true;
  };

  Board.prototype.cancelPlacing = function (silent) {
    var pl = this.placing;
    if (!pl) return;
    this.placing = null;
    this._placeDown = null;
    this.applyCursor();
    this.render();
    if (!silent && pl.onDone) pl.onDone(null);
  };

  /** Покласти туди, де набір висить зараз (Enter). */
  Board.prototype.placeHere = function () {
    if (this.placing) this._commitPlacing(this.placing.at);
  };

  Board.prototype._commitPlacing = function (at) {
    var pl = this.placing;
    if (!pl) return;
    this.placing = null;
    this._placeDown = null;
    var placed = this.importItems(pl.items,
      at.x - (pl.b.x1 + pl.b.x2) / 2, at.y - (pl.b.y1 + pl.b.y2) / 2);
    this.applyCursor();
    if (pl.onDone) pl.onDone(placed);
  };

  /**
   * Задати фігурі точні розміри в умовних одиницях. Центр лишається на місці.
   * spec — одне з:
   *   {w, h}                     рамка (працює для будь-якої фігури)
   *   {sides:[s1,s2,s3]}         трикутник за трьома сторонами
   *   {sas:{s1, s2, deg}}        трикутник: дві сторони й кут між ними
   *   {scaleToSide:{i, len}}     пропорційно, щоб сторона i стала len
   *   {r} | {rx, ry}             коло / еліпс
   * Повертає true, якщо застосовано.
   */
  Board.prototype.setShapeGeometry = function (it, spec) {
    if (!it || it.t !== 'g') return false;
    var b = itemBounds(it);
    if (!b) return false;
    var cx = (b.x1 + b.x2) / 2, cy = (b.y1 + b.y2) / 2, unit = unitOf(it);
    var shDef = SHAPES[it.sh] || {};

    function setBox(w, h) {
      if (it.u) it.u = w / unit;
      it.a = [round(cx - w / 2), round(cy - h / 2), round(cx + w / 2), round(cy + h / 2)];
    }

    if (spec.sides) {
      var s1 = spec.sides[0] * unit, s2 = spec.sides[1] * unit, s3 = spec.sides[2] * unit;
      if (!(s1 > 0 && s2 > 0 && s3 > 0)) return false;
      // нерівність трикутника: інакше такого трикутника не існує
      if (s1 + s2 <= s3 || s1 + s3 <= s2 || s2 + s3 <= s1) return false;
      var A = [0, 0], B = [s1, 0];
      var x = (s3 * s3 - s2 * s2 + s1 * s1) / (2 * s1);
      var y = Math.sqrt(Math.max(0, s3 * s3 - x * x));
      var norm = normalizePoints([A, B, [x, y]]);
      it.pts = norm.pts;
      setBox(norm.w, norm.h);
      // тип трикутника міг змінитись — оновлюємо, щоб назва й властивості не брехали
      it.sh = classifyTriangle([s1, s2, s3]);
      return true;
    }

    if (spec.sas) {
      var a1 = spec.sas.s1 * unit, a2 = spec.sas.s2 * unit;
      var rad = (spec.sas.deg || 0) * Math.PI / 180;
      if (!(a1 > 0 && a2 > 0) || spec.sas.deg <= 0 || spec.sas.deg >= 180) return false;
      var P = [0, 0], Q = [a1, 0];
      var R = [Q[0] + a2 * Math.cos(Math.PI - rad), Q[1] + a2 * Math.sin(Math.PI - rad)];
      var n2 = normalizePoints([P, Q, R]);
      it.pts = n2.pts;
      setBox(n2.w, n2.h);
      var s3c = Math.hypot(R[0] - P[0], R[1] - P[1]);
      it.sh = classifyTriangle([a1, a2, s3c]);
      return true;
    }

    if (spec.scaleToSide) {
      var m = shapeMeasure(it);
      if (!m || m.round || !m.sides[spec.scaleToSide.i]) return false;
      var cLen = m.sides[spec.scaleToSide.i].len;
      var want = spec.scaleToSide.len * unit;
      if (!(cLen > 0) || !(want > 0)) return false;
      var f = want / cLen;
      setBox((b.x2 - b.x1) * f, (b.y2 - b.y1) * f);
      return true;
    }

    if (spec.r != null) { var d = spec.r * unit * 2; if (!(d > 0)) return false; setBox(d, d); return true; }

    if (spec.rx != null || spec.ry != null) {
      var rx = (spec.rx != null ? spec.rx : (b.x2 - b.x1) / 2 / unit) * unit;
      var ry = (spec.ry != null ? spec.ry : (b.y2 - b.y1) / 2 / unit) * unit;
      if (!(rx > 0 && ry > 0)) return false;
      setBox(rx * 2, ry * 2);
      return true;
    }

    if (spec.w != null || spec.h != null) {
      var nw = (spec.w != null ? spec.w : (b.x2 - b.x1) / unit) * unit;
      var nh = (spec.h != null ? spec.h : (b.y2 - b.y1) / unit) * unit;
      // у правильних фігур висота підбирається сама, інакше вони перестануть бути правильними
      if (shDef.lock) nh = nw / (shDef.ar || 1);
      if (!(nw > 0 && nh > 0)) return false;
      setBox(nw, nh);
      return true;
    }
    return false;
  };

  /** До якого типу належить трикутник із такими сторонами. */
  function classifyTriangle(sides) {
    var s = sides.slice().sort(function (a, b) { return a - b; });
    var a = s[0], b = s[1], c = s[2];
    var eps = Math.max(c * 0.005, 1e-6);
    if (Math.abs(a - b) < eps && Math.abs(b - c) < eps) return 'tri-eq';
    if (Math.abs(a * a + b * b - c * c) < Math.max(c * c * 0.01, 1e-6)) return 'tri-right';
    if (a * a + b * b < c * c) return 'tri-obt';
    if (Math.abs(a - b) < eps || Math.abs(b - c) < eps) return 'tri-iso';
    return 'tri-sca';
  }

  Board.classifyTriangle = classifyTriangle;
  Board.constructionPrims = function (it) { return prims.get(it) || null; };
  /**
   * Розкласти обʼєкт на прості лінії, кола й написи.
   *
   * Потрібно для сторінки учня: вона вміє лише кілька базових видів, і все
   * складніше — числова вісь, координатна площина — до неї просто не
   * доїжджало. Мовчки: обʼєкт їхав як є, а переглядач його не впізнавав.
   *
   * Замість того щоб писати друге малювання «для учня» (а потім щоразу
   * памʼятати про обидва), підставляємо замість полотна записувач. Крізь
   * нього проходить те саме малювання, тож учень бачить рівно те, що
   * репетитор, — розійтися вони не можуть у принципі.
   */
  Board.bakePrimitives = function (it) {
    var out = [];
    var st = { stroke: it.c || '#17163A', fill: it.c || '#17163A',
               lw: it.w || 2, font: '14px serif', align: 'left', base: 'alphabetic',
               alpha: 1, dash: false };
    var stack = [];
    var path = [];          // масив підшляхів: [[x,y], [x,y], …]
    var cur = null;

    function fontSize() {
      var m = /(\d+(?:\.\d+)?)px/.exec(st.font);
      return m ? Number(m[1]) : 14;
    }

    var rec = {
      bake: true,                             // не полотно, а перелік простих фігур
      set strokeStyle(v) { st.stroke = v; }, get strokeStyle() { return st.stroke; },
      set fillStyle(v) { st.fill = v; },     get fillStyle() { return st.fill; },
      set lineWidth(v) { st.lw = v; },       get lineWidth() { return st.lw; },
      set font(v) { st.font = v; },          get font() { return st.font; },
      set textAlign(v) { st.align = v; },    get textAlign() { return st.align; },
      set textBaseline(v) { st.base = v; },  get textBaseline() { return st.base; },
      set globalAlpha(v) { st.alpha = v; },  get globalAlpha() { return st.alpha; },
      set lineCap(v) {}, get lineCap() { return 'butt'; },
      set lineJoin(v) {}, get lineJoin() { return 'round'; },

      save: function () { stack.push(JSON.parse(JSON.stringify(st))); },
      restore: function () { var p = stack.pop(); if (p) st = p; },
      setLineDash: function (a) { st.dash = !!(a && a.length); },
      beginPath: function () { path = []; cur = null; },
      closePath: function () { if (cur && cur.length > 2) cur.push(cur[0].slice()); },
      moveTo: function (x, y) { cur = [[x, y]]; path.push(cur); },
      lineTo: function (x, y) { if (!cur) { cur = [[x, y]]; path.push(cur); } else cur.push([x, y]); },
      rect: function (x, y, w, h) {
        path.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]);
        cur = null;
      },
      arc: function (x, y, r) { path.push({ circle: [x, y, r] }); cur = null; },
      ellipse: function (x, y, rx, ry) { path.push({ ell: [x, y, rx, ry] }); cur = null; },

      stroke: function () {
        path.forEach(function (sub) {
          if (sub.circle) {
            var c = sub.circle;
            out.push({ t: 'e', c: st.stroke, w: st.lw, f: null,
                       a: [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]] });
            return;
          }
          if (sub.ell) {
            var el = sub.ell;
            out.push({ t: 'e', c: st.stroke, w: st.lw, f: null,
                       a: [el[0] - el[2], el[1] - el[3], el[0] + el[2], el[1] + el[3]] });
            return;
          }
          for (var i = 1; i < sub.length; i++) {
            out.push({ t: 'l', c: st.stroke, w: st.lw,
                       a: [sub[i - 1][0], sub[i - 1][1], sub[i][0], sub[i][1]] });
          }
        });
      },

      fill: function () {
        path.forEach(function (sub) {
          if (sub.circle) {
            var c = sub.circle;
            out.push({ t: 'e', c: st.fill, w: 1, f: st.fill,
                       a: [c[0] - c[2], c[1] - c[2], c[0] + c[2], c[1] + c[2]] });
          }
        });
      },

      /* Ширину міряємо на справжньому полотні: без неї не перерахувати
         вирівнювання по центру у вирівнювання ліворуч, яке лише й розуміє
         сторінка учня. */
      measureText: function (txt) {
        var c = Board._measureCtx || (Board._measureCtx =
          document.createElement('canvas').getContext('2d'));
        c.font = st.font;
        return c.measureText(txt);
      },

      strokeText: function () {},             // обводка напису: у простих фігурах її немає
      fillText: function (txt, x, y) {
        var fs = fontSize();
        var w = rec.measureText(txt).width;
        var px = x;
        if (st.align === 'center') px = x - w / 2;
        else if (st.align === 'right') px = x - w;
        var py = y;
        if (st.base === 'top') py = y + fs * 0.82;
        else if (st.base === 'middle') py = y + fs * 0.34;
        out.push({ t: 'x', c: st.fill, v: String(txt), s: fs, p: [px, py] });
      },

      fillRect: function () {}, clearRect: function () {},
      translate: function () {}, scale: function () {}, rotate: function () {}
    };

    try { drawItemBody(rec, it, 1); } catch (e) { return []; }
    return out;
  };

  /**
   * Кадри для сторінки учня.
   *
   * Учень не має ні обчислювача формул, ні стереометрії — сторінка уроку
   * це один самодостатній файл, і вантажити в неї модулі не можна: сайт
   * за захистом, а учень не входить. Тому інтерактивність робиться інакше:
   * ми заздалегідь малюємо всі положення й кладемо їх у сторінку готовими.
   *
   * Стала частина окремо від рухомої, бо інакше кожне положення точки
   * везло б із собою весь графік із сіткою.
   */
  /* Округлення до десятої пікселя. На екрані різниці немає, а в знімку
     уроку кожен зайвий знак — це кілобайти, помножені на кількість кадрів. */
  function slimPrims(list) {
    return list.map(function (p) {
      var q = { t: p.t, c: p.c };
      if (p.w != null) q.w = Math.round(p.w * 10) / 10;
      if (p.f) q.f = p.f;
      if (p.a) q.a = p.a.map(function (n) { return Math.round(n * 10) / 10; });
      if (p.p) q.p = [Math.round(p.p[0] * 10) / 10, Math.round(p.p[1] * 10) / 10];
      if (p.v != null) q.v = p.v;
      if (p.s != null) q.s = Math.round(p.s * 10) / 10;
      return q;
    });
  }

  Board.bakeFrames = function (it) {
    if (it.t === 'f') {
      var fn0 = planeFn(it);
      if (!fn0) return null;
      var W = planeWin(it);

      var base = JSON.parse(JSON.stringify(it));
      base.pts = 0;
      var stat = slimPrims(Board.bakePrimitives(base));

      var N = 40, frames = [];
      for (var i = 0; i <= N; i++) {
        var v = W.xa + (W.xb - W.xa) * (i + 0.5) / (N + 1);
        var f2 = JSON.parse(JSON.stringify(it));
        f2.only = 'pts';
        f2.p2 = Math.round(v * 1000) / 1000;
        frames.push({ v: f2.p2, p: slimPrims(Board.bakePrimitives(f2)) });
      }
      return { kind: 'plane', stat: stat, frames: frames,
               box: it.a.slice(), xa: W.xa, xb: W.xb };
    }

    if (it.t === 's' && !unfolded(it)) {
      var frames2 = [];
      for (var y = 0; y < 360; y += 15) {
        var g2 = JSON.parse(JSON.stringify(it));
        g2.yaw = y;
        frames2.push({ v: y, p: slimPrims(Board.bakePrimitives(g2)) });
      }
      return { kind: 'solid', stat: [], frames: frames2, box: it.a.slice() };
    }

    return null;
  };

  Board.smoothStroke = smoothStroke;
  /* Потрібні діалогу осі: підказка показує те саме, що й малюнок, а не власне наближення. */
  Board.toFraction = toFraction;
  Board.tickLines = tickLines;
  Board.MIN_SCALE = MIN_SCALE;
  Board.MAX_SCALE = MAX_SCALE;

  Board.prototype.clearSlide = function () {
    if (!this.slide || !this.slide.items.length) return false;
    this.snapshot();
    this.slide.items = [];
    this.clearSelection();
    this.changed();
    return true;
  };

  /* Панель тут не перемальовуємо: розмір тягнуть повзунком, а перемальовка
     вирвала б його з-під пальця посеред руху. Підпис і кружечок поруч
     оновлює сама панель. */
  /**
   * Графік одразу з формул: площина посередині екрана, вікно дібране.
   * exs може бути порожнім — самі осі. o.right — скільки px праворуч зайнято
   * панеллю; o.near — праворуч від цього місця (рукопис). Повертає обʼєкт.
   */
  Board.prototype.addGraph = function (exs, o) {
    o = o || {};
    if (!this.slide || this.readOnly) return null;
    var fns = exs.map(function (ex, i) { return { ex: ex, c: GRAPH_COLORS[i % GRAPH_COLORS.length] }; });
    var it = { t: 'f', id: uid('pl'), c: '#0D2149', w: 3, ex: '', gc: null, more: [], auto: 1, pts: 0, hlab: 0, cross: 1, leg: 1, a: null };
    // рамка — за вікном, коли одиниці по осях однакові; інакше — звичайні 10 на 8
    var win = fitGraph(it, fns), cols = it.xb - it.xa, rows = win.square ? it.yb - it.ya : cols * 0.8;
    var free = this.cssW - (o.right || 0);
    var unit = Math.min(free * 0.6 / cols, this.cssH * 0.62 / rows) / this.scale;
    var others = this.items().filter(function (x) { return x.t === 'f'; });
    var near = o.near || (others.length ? unionBounds(others) : null);      // не поверх попереднього графіка
    var c = this.toWorld(free / 2, this.cssH / 2), w = unit * cols / 2, h = unit * rows / 2;
    if (near) c = { x: near.x2 + 40 / this.scale + w, y: near.y1 + h };       // верх у верх: під першим може бути таблиця
    it.a = [round(c.x - w), round(c.y - h), round(c.x + w), round(c.y + h)];
    this.snapshot();
    this.slide.items.push(it);
    this.setTool('select');
    this.setSelection([it]);
    this.changed();
    if (near) this.showBounds(unionBounds([it]), this.scale, o.right);
    return it;
  };

  function boundsAround(c, w, h) { return { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 }; }

  /**
   * Де поставити нове w×h, щоб не поверх написаного: посеред видимого місця, а як зайнято — найближче до середини.
   * Ніде на екрані — праворуч від усього, що в цьому рядку, і дошка туди підʼїжджає.
   */
  Board.prototype._freeSpot = function (w, h, o) {
    var s = this.scale, left = o.left || 0, wide = this.cssW - left - (o.right || 0), pad = 24 / s;
    var mid = this.toWorld(left + wide / 2, this.cssH / 2), best = null, least = Infinity;
    var dx = Math.max(0, (wide / s - w) / 2 - pad), dy = Math.max(0, (this.cssH / s - h) / 2 - pad);
    var busy = this.items().map(itemBounds).filter(Boolean);
    for (var i = -3; i <= 3; i++) {
      for (var j = -3; j <= 3; j++) {
        var x = mid.x + dx * i / 3, y = mid.y + dy * j / 3, d = Math.hypot(x - mid.x, y - mid.y);
        if (d < least && !busy.some(function (b) {
          return x - w / 2 - pad < b.x2 && x + w / 2 + pad > b.x1 && y - h / 2 - pad < b.y2 && y + h / 2 + pad > b.y1;
        })) { least = d; best = { x: x, y: y }; }
      }
    }
    if (best) return best;
    var row = busy.filter(function (b) { return mid.y - h / 2 - pad < b.y2 && mid.y + h / 2 + pad > b.y1; });
    best = { x: Math.max.apply(null, row.map(function (b) { return b.x2; })) + pad + w / 2, y: mid.y };
    if (w * s > wide || h * s > this.cssH) this.showBounds(boundsAround(best, w, h), s, o.right);
    else {                                                       // влазить — лише підʼїхати, масштаб той самий
      this.cam.x = best.x - (left + wide / 2) / s;
      this.cam.y = best.y - this.cssH / (2 * s);
      this.viewChanged();
    }
    return best;
  };

  /**
   * Фігура за умовою (R — від Figures.parse): нова або, як задано o.it, та
   * сама, перероблена — на своєму місці, свого кольору. Один крок назад.
   * o.left, o.right — скільки px з боків зайнято панелями; o.says(побудова)
   * — чи вміє умова таку назвати: чого вона вже не називає, те прибираємо,
   * а про що сказати не вміє — лишаємо. R.undone — побудови, яких у такій
   * фігурі не провести.
   */
  Board.prototype.putFigure = function (R, o) {
    o = o || {};
    if (!this.slide || this.readOnly) return null;
    var it = o.it || this._penShape(), N = R.round ? { pts: null, w: 2 * R.r, h: 2 * R.r } : normalizePoints(R.pts);
    var box = o.it ? sameSpot(it, N, R.numbers) : this._newSpot(N, o);
    this.snapshot();
    Object.assign(it, { sh: R.sh, pts: N.pts, a: box, fx: 0, fy: 0, rot: 0, u: R.numbers ? N.w : null,
      sl: cleanLabels(R.sl), ang: cleanLabels(R.ang), tk: cleanTicks(R.tk), lb: 1 });
    it.vn = ownNames(it, R.names);
    if (!o.it) { this.slide.items.push(ided(it)); this.setTool('select'); this.setSelection([it]); }
    this._putLines(it, R, o.says);
    this.rememberInitialView();
    this.changed();
    return it;
  };

  /** Яким малювати нове: колір, товщина, заливка, розміри й назви вершин — як обрано в панелі «Фігури». */
  Board.prototype.shapeLook = function () {
    return { c: this.color, w: this.width, f: this.fillOn ? fillFrom(this.color) : null, m: this.showMeasures ? 1 : 0, lb: this.showLabels ? 1 : 0 };
  };

  /** Нова фігура кольору й товщини пера; геометрії ще немає. */
  Board.prototype._penShape = function () {
    return { t: 'g', id: uid('sh'), c: this.color, w: Math.max(2, Math.min(4, this.width)), f: this.fillOn ? fillFrom(this.color) : null };
  };

  /** Рамка w×h навколо точки. */
  function boxAt(x, y, w, h) { return [round(x - w / 2), round(y - h / 2), round(x + w / 2), round(y + h / 2)]; }

  /** Рамка нової фігури N.w × N.h (в одиницях умови) — на пів видимого місця, між панелями o.left і o.right. */
  Board.prototype._newSpot = function (N, o) {
    var wide = this.cssW - (o.left || 0) - (o.right || 0), k = Math.min(wide * 0.42 / N.w, this.cssH * 0.5 / N.h) / this.scale;
    var c = this._freeSpot(N.w * k, N.h * k, o);
    return boxAt(c.x, c.y, N.w * k, N.h * k);
  };

  /** Рамка переробленої — на тому самому місці й у своєму масштабі: сторону 5 змінили на 6 — інші завдовжки як були. */
  function sameSpot(it, N, numbers) {
    var b = itemBounds(it), fit = Math.max(b.x2 - b.x1, b.y2 - b.y1) / Math.max(N.w, N.h), k = it.u && numbers ? unitOf(it) : fit;
    if (k / fit > 2.5 || fit / k > 2.5) k = fit;                 // 4 см змінили на 400 — у сто разів більшою не ставимо
    return boxAt((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, N.w * k, N.h * k);
  }

  /** Побудови фігури — ті, що в умові: наявні лишаються собою, нових додаємо, зайві прибираємо. */
  Board.prototype._putLines = function (it, R, says) {
    var self = this, had = this.constructionsOf(it), used = [];
    R.undone = [];
    R.cons.forEach(function (c) {
      var same = had.filter(function (y) { return y.k === c.k && (R.round ? used.indexOf(y) < 0 : (y.i || 0) === (c.i || 0)); })[0];
      var x = same || Object.assign({ t: 'd', pid: it.id, c: it.c, w: Math.max(2, it.w - 1) }, c);
      if (same && c.a2 != null) chordLike(x, c);
      if (!window.Constructions.resolve(x, it)) { R.undone.push(c.k); return; }
      x.nm = c.nm || x.nm || self._footName(it, c.k) || null;
      x.sl = cleanLabels(c.sl);
      used.push(x);
      if (!same) self.slide.items.push(ided(x));
    });
    if (R.round) meetAtLetters(used);
    var gone = had.filter(function (x) { return used.indexOf(x) < 0 && says && says(x); });
    this.slide.items = this.items().filter(function (x) { return gone.indexOf(x) < 0; });
  };

  /** Хорда завдовжки як c — але там, куди її повернули чи віддзеркалили. */
  function chordLike(x, c) {
    var mid = (x.a1 + x.a2) / 2, half = (c.a2 - c.a1) / 2 * (x.a2 < x.a1 ? -1 : 1);
    x.a1 = mid - half; x.a2 = mid + half;
  }

  /* Та сама літера — та сама точка кола: радіус OA, дотична в A й хорда AB сходяться в одній A.
     Місце дає діаметр, далі хорда чи кут із числом, хорда без числа; решта підходить до них. */
  function meetAtLetters(lines) {
    var at = {};
    function r(x) { return x.k === 'diameter' ? 0 : x.a2 == null ? 3 : x.sl ? 1 : 2; }
    lines.slice().sort(function (x, y) { return r(x) - r(y); }).forEach(function (x) {
      var nm = [].concat(x.nm || []), chord = x.a2 != null;
      function end(i) {
        if (i === 2) return x.av == null ? x.a1 + normDeg(x.a2 - x.a1) / 2 + 180 : x.av;      // вершина вписаного кута
        return x.k === 'diameter' ? x.a1 + 180 * (1 - i) : i ? x.a2 : x.a1;
      }
      var i = nm.findIndex(function (n) { return at[n] != null; }), by = i < 0 ? 0 : at[nm[i]] - end(i);
      x.a1 += by;
      if (chord) x.a2 = at[nm[1]] != null ? at[nm[1]] : x.a2 + by;
      if (ANGLE[x.k]) arcTheShortWay(x, nm);
      if (at[nm[2]] != null) x.av = at[nm[2]];
      nm.forEach(function (n, j) { at[n] = end(j); });
    });
  }

  /** Хорду вели від B до A — кут AOB усе одно менший за розгорнутий, якщо в умові не сказано більший. */
  function arcTheShortWay(x, nm) {
    if (normDeg(x.a2 - x.a1) <= 180 || (x.k === 'central' && x.sl && parseFloat(x.sl[0]) > 180)) return;
    var a = x.a1; x.a1 = x.a2; x.a2 = a;
    if (nm.length > 1) { a = nm[0]; nm[0] = nm[1]; nm[1] = a; x.nm = nm; }
  }

  /** Вікно, де видно все головне: у рівнянь, нерівностей і систем — їхній розвʼязок, у функцій — за Plot. */
  function bestWindow(it, fns) {
    var M = planeSys(it);
    return M && M.open ? PlaneSys.view(M) : reaching(Plot.autoWindow(fns.map(function (f) { return fnOf(f.ex); }), fns.map(function (f) { return f.ex; }).join(' ')), sharedPoints(it));
  }

  /** Спільні точки кривих із параметром (в однієї — нулі): за нинішнього числа й на межах, де їх кількість змінюється. */
  function sharedPoints(it) {
    var l = ledLetter(it), rows = graphFns(it), env = envOf(it);
    if (!l || !Params.equation(rows)) return [];
    return [].concat.apply([], [env[l]].concat(Params.stops(countsOf(it, l, valueOf)).slice(0, 4)).map(function (v) {
      var f = rows.map(function (r) { return Params.put(r.ex, Object.assign({}, env, pair(l, v))); });
      return crossings(f[0], f[1] || '', SEARCH);
    }));
  }
  var SEARCH = { xa: -12, xb: 12, ya: -15, yb: 15 };             // далі за це вікно не тягнемо: клітинки стали б дрібні
  /** Вікно w, розсунуте так, щоб точки list були в ньому не на самому краю. Одиниці по осях тоді різні: з однаковими
      високе вікно розтяглося б і вшир, а точки злиплися б. */
  function reaching(w, list) {
    list.forEach(function (p) {
      if (!inBox(w, [p.x, p.y])) w.square = false;
      w.xa = Math.min(w.xa, Math.floor(p.x - 0.5)); w.xb = Math.max(w.xb, Math.ceil(p.x + 0.5));
      w.ya = Math.min(w.ya, Math.floor(p.y - 0.5)); w.yb = Math.max(w.yb, Math.ceil(p.y + 0.5));
    });
    return w;
  }

  /** Рамка a вже на дошці: добираємо той бік вікна, якого бракує, — клітинки лишаються квадратними. */
  function widened(w, a) {
    var ratio = Math.abs((a[2] - a[0]) / (a[3] - a[1])) || 1, wide = w.xb - w.xa, high = w.yb - w.ya;
    var dx = Math.max(0, high * ratio - wide) / 2, dy = Math.max(0, wide / ratio - high) / 2;
    return { xa: w.xa - dx, xb: w.xb + dx, ya: w.ya - dy, yb: w.yb + dy };
  }

  /** Рядки (від graphFns чи named) — в обʼєкт площини: перший — у нього самого, решта — в it.more. */
  function putRows(it, fns) {
    var first = fns[0] || { ex: '', c: null };
    it.ex = first.ex;
    it.gc = first.c;
    if (fns.length) { it.n = first.n || null; it.op = first.op || null; it.tu = first.tu || null; }
    it.more = fns.slice(1);
  }

  /* Записати функції в площину; поки масштаб не обрали руками (auto), вікно — під них. */
  function fitGraph(it, fns) {
    fns = fns.map(named);
    putRows(it, fns);
    if (!it.auto) return;
    var w = bestWindow(it, liveFns(it));
    if (it.a && (w.square || it.turn)) w = widened(w, it.a);
    ['xa', 'xb', 'ya', 'yb'].forEach(function (k) { it[k] = Math.round(w[k] * 100) / 100; });
    return w;
  }

  /** Змінити графік: patch — поля обʼєкта, а fns — увесь перелік функцій [{ex, c}]. Поспіль — один крок назад. */
  Board.prototype.setGraph = function (it, patch) {
    this.beginEdit('graph:' + it.id);
    Object.keys(patch).forEach(function (k) { if (k !== 'fns') it[k] = patch[k]; });
    if (patch.fns) {
      fitGraph(it, patch.fns);
      if (it.one) it.p1 = Board.dotStart(it);              // нової кривої тут може й не бути — точка йде туди, де вона є
    }
    this.changed();
    this.render();
  };

  /** Повернути рядок i на deg градусів (пряму — до такого кута нахилу). Поспіль — один крок назад; учень бачить одразу. */
  Board.prototype.turnGraph = function (it, i, deg) {
    var q = turnables(it).filter(function (x) { return x.i === i; })[0];
    if (!q) return;
    this.beginEdit('turn:' + it.id + ':' + i);
    it.ti = i;
    putRow(it, i, Turn.to(q.g, q.f, planeWin(it), deg, exactNum));
    this._rolled(it);
    this.changed();
    this.render();
  };

  /** Поставити літеру l на v — і тепер ведуть її. Поспіль — один крок назад; учень бачить одразу. */
  Board.prototype.setParam = function (it, l, v) {
    this.beginEdit('pv:' + it.id + ':' + l);
    it.pl = l;
    setValue(it, l, v);
    this._rolled(it);
    this.changed();
    this.render();
  };

  /** Площина, яку зараз видно на екрані: остання з кількох; жодної — null. */
  Board.prototype.planeInView = function () {
    var p = this.toWorld(0, 0), q = this.toWorld(this.cssW, this.cssH);
    return this.items().filter(function (x) {
      return x.t === 'f' && x.a[0] < q.x && x.a[2] > p.x && x.a[1] < q.y && x.a[3] > p.y;
    }).pop() || null;
  };

  /** Кілька графіків — на осі першого: його рамка, усі функції; однакові кольори — різними. Повертає його. */
  Board.prototype.joinGraphs = function (list) {
    var it = list[0], rest = list.slice(1), used = [];
    this.snapshot();
    it.pv = Object.assign.apply(null, [{}].concat(list.map(function (g) { return g.pv; }).reverse()));
    fitGraph(it, [].concat.apply([], list.map(graphFns)).map(function (f) {
      var free = used.indexOf(f.c) < 0 ? f.c : GRAPH_COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || f.c;
      used.push(free);
      return Object.assign(f, { c: free });
    }));
    this.slide.items = this.items().filter(function (x) { return rest.indexOf(x) < 0; });
    this.setSelection([it]);
    this.changed();
    this.render();
    return it;
  };

  /* ---------- Тригонометричне коло (trig.js) ---------- */

  /** Коло з графіком синуса — на вільному видимому місці, виділене. o.left, o.right — скільки px з боків зайнято панелями. */
  Board.prototype.addTrig = function (o) {
    return window.Trig ? this._addSized(Trig.SIZE[0], Trig.SIZE[1], Trig.make, 'tr', o || {}) : null;
  };

  /** Новий малюнок із пропорціями W : H; make(рамка) — сам обʼєкт. */
  Board.prototype._addSized = function (W, H, make, name, o) {
    if (!this.slide || this.readOnly) return null;
    var free = this.cssW - (o.left || 0) - (o.right || 0);
    var k = Math.min(free * 0.94 / W, this.cssH * 0.74 / H, 1.2) / this.scale;       // над рамкою лишається місце для панелі виділеного
    var c = this._freeSpot(W * k, H * k, o), it = make(boxAt(c.x, c.y, W * k, H * k));
    it.id = uid(name);
    this.snapshot();
    this.slide.items.push(it);
    this.setTool('select');
    this.setSelection([it]);
    this.rememberInitialView();
    this.changed();
    return it;
  };

  /** Змінити коло: patch — поля обʼєкта. Поспіль — один крок назад. Без графіка рамка — саме коло; лівий край і висота ті самі. */
  Board.prototype.setTrig = function (it, patch) {
    var b = itemBounds(it);
    this.beginEdit('trig:' + it.id);
    Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
    if ('gr' in patch) it.a = [b.x1, b.y1, round(b.x1 + (b.y2 - b.y1) * Trig.aspect(it)), b.y2];
    this.changed();
  };

  /* ---------- Метод інтервалів (intervals.js) ---------- */

  /** Нерівність ex — віссю зі знаками й відповіддю, на вільному видимому місці. o — як у addTrig. */
  Board.prototype.addIntervals = function (ex, o) {
    if (!window.Intervals) return null;
    function make(a) { return Intervals.make(a, ex); }
    return this._addSized(1000, 1000 / Intervals.aspect(make([0, 0, 1000, 1000])), make, 'iv', o || {});
  };

  /** Змінити: patch — поля обʼєкта (null — прибрати). Поспіль — один крок назад. Лівий верхній кут той самий, висота — за
      вмістом; вищий за екран — менший цілком, а як знову влазить — як був (fw: [бажана ширина, теперішня]). */
  Board.prototype.setIntervals = function (it, patch) {
    var b = itemBounds(it), w = b.x2 - b.x1, want = it.fw && it.fw[1] === round(w) ? it.fw[0] : w;
    this.beginEdit('iv:' + it.id);
    Object.keys(patch).forEach(function (k) { if (patch[k] === null) delete it[k]; else it[k] = patch[k]; });
    var fits = Math.max(this.cssH * 0.8 / this.scale, b.y2 - b.y1) * Intervals.aspect(it);
    w = round(Math.min(want, fits));
    if (w < round(want)) it.fw = [want, w]; else delete it.fw;
    it.a = [b.x1, b.y1, b.x1 + w, round(b.y1 + w / Intervals.aspect(it))];
    this.changed();
  };

  /** Точка їде до кута to, малюючи криву. Записано одразу, дорога — лише показ (_spun): хоч що станеться посеред неї,
      записане й намальоване не розійдуться. Учень бачить ту саму дорогу (showRoll). */
  Board.prototype.turnTrig = function (it, to) {
    var from = this._spun(it).th;
    if (this.opts.onRoll) this.opts.onRoll({ sl: this.slide.id, id: it.id, th: to, from: from });
    this.setTrig(it, { th: to });
    this._spinFrom(it, from);
  };

  /** Тіло розгортається на площину (on) чи складається назад: записано одразу, дорога — лише показ, як у turnTrig.
      o — { left, right }: скільки місця з боків зайнято. */
  Board.prototype.unfold = function (it, on, o) {
    this.snapshot();
    this._unfoldTo(it, on ? 1 : 0, o);
    this.changed();
  };
  Board.prototype._unfoldTo = function (it, v, o) {
    var shown = this._spun(it), from = unfolded(shown), fit = fitOf(shown), s = this.scale, left = (o && o.left) || 0, edge = 16;
    var c = this.toWorld(left + edge, 64), w = this.cssW - left - ((o && o.right) || 0) - edge * 2;      // угорі й унизу — місце для панелі виділеного й повзунка
    putUnfold(it, v, { x: c.x, y: c.y, w: w / s, h: (this.cssH - 128) / s });
    if (this.opts.onRoll) this.opts.onRoll(Object.assign({ sl: this.slide.id, id: it.id, from: from }, LIVE.s.say(it)));
    this._spinFrom(it, from, fit);
  };
  function fitOf(it) { var f = it.t === 's' && solidFrame(it); return f ? f.fit : null; }

  /** Обʼєкт it вирушає до записаного в ньому від from: точка кола — до свого кута, тіло — до розгортки; що далі, то довше.
      fit — де тіло стояло на дошці. */
  Board.prototype._spinFrom = function (it, from, fit) {
    var key = LIVE[it.t].key, to = it[key] || 0, far = Math.abs(to - from);
    var self = this, s = this._spin = { id: it.id, key: key, from: from, to: to, fit: fit, at: Date.now(), ms: key === 'un' ? 300 + 1100 * far : Math.min(1400, 350 + 250 * far) };
    (function frame() {
      if (self._spin !== s) return;                              // уже їде до іншого кута
      if (Date.now() - s.at < s.ms) requestAnimationFrame(frame); else self._spin = null;
      if (!self.draft || !self._spin) self.render();             // саме пише — слайд перемалюється раз, коли точка вже на місці
    })();
  };

  /** Коло чи тіло, що саме їде, — таким, як його видно цієї миті. Записане тим часом змінили — вже не їде. */
  Board.prototype._spun = function (it) {
    var s = this._spin, k = s && s.id === it.id && s.to === (it[s.key] || 0) ? (Date.now() - s.at) / s.ms : 1;
    if (!(k < 1)) return it;
    var e = k * k * (3 - 2 * k), o = Object.assign({}, it), fit = s.fit && fitOf(it);
    function mix(a, b) { return a + (b - a) * e; }
    o[s.key] = mix(s.from, s.to);
    if (fit) o.fit = placed(mix(s.fit.k, fit.k), mix(s.fit.offX, fit.offX), mix(s.fit.offY, fit.offY));
    return o;
  };

  /** Масштаб осей: k > 1 — видно більше. Рамка на дошці та сама. */
  Board.prototype.zoomGraph = function (it, k) {
    var W = planeWin(it);
    /* Від нуля: осі стоять на місці, а «ближче» й «далі» точно скасовують одне
       одного. Тому й не округлюємо: округлення до сотих за кілька кроків
       згортало вікно, і графік «зповзав» униз. Нуля в кадрі немає — від середини. */
    function span(a, b) {
      var c = a <= 0 && b >= 0 ? 0 : (a + b) / 2;
      return [c + (a - c) * k, c + (b - c) * k];
    }
    var X = span(W.xa, W.xb), Y = span(W.ya, W.yb);
    function sane(s) { return s[1] - s[0] > 0.01 && s[1] - s[0] < 1e6; }
    if (!sane(X) || !sane(Y)) return;
    this.setGraph(it, { auto: 0, xa: X[0], xb: X[1], ya: Y[0], yb: Y[1] });
  };

  /** Назви, які можна змінити: у точки — одна, у фігури й тіла — вершини (у кола — центр), у решти — жодної. */
  Board.prototype.namesOf = function (it) {
    if (it.t === 'o') return [it.n || ''];
    if (it.t === 'd') return FOOT[it.k] || it.nm ? [].concat(it.nm || '') : [];
    if (it.t === 's' && window.Solids) return Solids.names(it.k || 'cube').map(function (_, i) { return vertexName(it, i); });
    if (it.t !== 'g') return [];
    if ((SHAPES[it.sh] || {}).round) return [vertexName(it, 0)];
    return (shapePoints(it) || []).slice(0, VERTEX_LETTERS.length).map(function (_, i) { return vertexName(it, i); });
  };

  /** Лише ті назви вершин, що відрізняються від звичних A, B, C. */
  function ownNames(it, names) {
    var own = {};
    names.forEach(function (nm, i) { if (nm !== defaultVertexName(it, i)) own[i] = nm; });
    return Object.keys(own).length ? own : null;
  }

  /** Назвати точку чи вершини фігури. Порожнє — точка без назви, вершина зі звичною літерою. true — щось змінилось. */
  Board.prototype.setNames = function (it, names) {
    var clean = window.Points.cleanName, was = this.namesOf(it);
    var now = was.map(function (_, i) { return clean(names[i]) || (it.t === 'o' || it.t === 'd' ? '' : defaultVertexName(it, i)); });
    if (!was.length || now.join('\n') === was.join('\n')) return false;
    this.snapshot();
    if (it.t === 'o') it.n = now[0];
    else if (it.t === 'd') it.nm = now.length > 1 ? now : now[0];
    else it.vn = ownNames(it, now);
    it.lb = 1;                             // назвали — отже, назву має бути видно
    this.changed();
    return true;
  };

  Board.prototype.setPointSize = function (r) {
    this.pointSize = Math.max(2, Math.min(40, Number(r) || 0));
  };

  /* Відрізок удвічі тонший за радіус точки: діаметр виходить учетверо
     більшим за лінію — вершина помітна, сторона не губиться. При типовому
     розмірі точки 6 це дає звичні 3 пікселі, тож старі креслення
     виглядають як раніше. */
  /**
   * Підводить точку на колі до справжнього місця дотику.
   *
   * Від руки дотичну не проводять: лінія або трішки січе коло, або не
   * достає до нього. Виправляти це рисочками «вони рівні» було б обманом —
   * позначка каже правду про креслення, а не про наміри. Тому рухаємо саму
   * точку: щойно дотик справжній, рівність відрізків виходить сама.
   *
   * Ворушимо лише те, що вже майже стоїть на місці, і лише один кінець —
   * той, що на колі. Дію видно в історії, тож скасувати її просто.
   */
  Board.prototype._alignTangent = function (p1, p2, byId) {
    if (!window.Points || !p1 || !p2) return null;
    var moved = null;

    /* Спершу центр. Його ставлять на око, і поки він ні до чого не
       привʼязаний, радіуси виходять різної довжини: рисочок рівності
       немає, прямий кут біля дотичної під питанням, а коло не посунеш —
       «центр» лишиться стояти окремо. Привʼязка лагодить усе разом. */
    [[p1, p2], [p2, p1]].forEach(function (pair) {
      if (moved) return;
      var pt = pair[0], other = pair[1];
      if (!other.on || !other.on.pid) return;

      var chost = byId[other.on.pid];
      if (!chost) return;

      var con = Points.centerSnap(pt, chost);
      if (!con) return;

      pt.on = con;
      var cp = Points.at(pt, byId);
      if (cp) pt.p = [Math.round(cp[0]), Math.round(cp[1])];
      moved = { kind: 'center', name: pt.n || '·' };
    });
    if (moved) return moved;

    [[p1, p2], [p2, p1]].forEach(function (pair) {
      if (moved) return;
      var pt = pair[0], other = pair[1];
      if (!pt.on || pt.on.kind !== 'circle') return;

      var host = byId[pt.on.pid];
      var op = Points.at(other, byId);
      if (!host || !op) return;

      var t = Points.tangentSnap(pt, host, op);
      if (t === null || t === pt.on.t) return;

      pt.on.t = t;
      var np = Points.at(pt, byId);
      if (np) pt.p = [Math.round(np[0]), Math.round(np[1])];
      moved = { kind: 'tangent', name: pt.n || '·' };
    });

    return moved;
  };

  Board.prototype.linkW = function () {
    if (this.linkWidth) return this.linkWidth;
    return Math.max(2, Math.min(24, Math.round((this.pointSize || 6) / 2)));
  };

  Board.prototype.setLinkWidth = function (w) {
    this.linkWidth = Math.max(1, Math.min(24, Number(w) || 0));
  };

  Board.prototype.setLinkKind = function (k) {
    this.linkKind = Board.LINK_KINDS[k] ? k : 'seg';
    if (this.opts.onToolChange) this.opts.onToolChange(this.tool);
  };

  Board.prototype.setLinkDash = function (on) {
    this.linkDash = !!on;
    if (this.opts.onToolChange) this.opts.onToolChange(this.tool);
  };

  Board.prototype.setTool = function (tool) {
    // незавершене зʼєднання не має переживати перемикання інструмента
    if (tool !== 'link') this.linkFrom = null;
    if (tool !== this.tool || tool !== 'arc') this.cancelArc();
    if (tool !== 'poly') this._poly = null;
    this.tool = tool;
    if (tool !== 'select') this.clearSelection();
    this.band = null;
    this._eraseWait = null;              // гумка, що чекала руху пальця, — уже не гумка
    this.applyCursor();
    this._placeEraser();
    this.render();
    if (this.opts.onToolChange) this.opts.onToolChange(tool);
  };

  Board.prototype.setShape = function (id) {
    if (!SHAPES[id]) return;
    this.shape = id;
    this.setTool('shape');
  };

  Board.prototype.applyCursor = function () {
    var c = 'crosshair';
    if (this.tool === 'hand') c = 'grab';
    else if (this.tool === 'select') c = 'default';
    else if (this.tool === 'text') c = 'text';
    else if (this.tool === 'eraser' && this._peerHost()) c = 'none';      // замість стрілки — коло (_placeEraser)
    if (this.placing) c = 'copy';
    if (this.readOnly) c = 'grab';
    this.canvas.style.cursor = c;
  };

  /* ---------- Рендер ---------- */

  Board.prototype.render = function () {
    this._inkOk = false;             // змінилось щось, крім самого штриха: шар слайда — наново
    this._schedule();
  };

  /* Поки пишуть пером, змінюється лише сам штрих. Перемальовувати заради
     нього весь слайд (фон, картинки, сотні штрихів) — це кілька
     мілісекунд щокадру, а на списаному слайді й більше: лінія відставала
     від пера й смикалась. Тому кадр — це основа (фон і всі обʼєкти
     слайда), готова в окремому шарі, і те, що поверх неї (див. _draw).
     Штрих, що ліг, домальовується в основу (_inkAppend), тож і межа між
     штрихами не перемальовує слайд. Будь-яка інша зміна (чуже, масштаб)
     кличе render(), і основа малюється заново. */
  Board.prototype.renderInk = function () { this._schedule(); };

  Board.prototype._schedule = function () {
    var self = this;
    if (this._raf) return;
    this._raf = requestAnimationFrame(function () {
      self._raf = null;
      self._frame();
    });
  };

  Board.prototype._frame = function () {
    /* Основа готова — кадр складається з неї й верхнього, слайд не
       перемальовується. Поки пишуть пером, основу варто зробити, навіть
       якщо її ще немає: далі кожен кадр — лише штрих. */
    var pen = this.draft && this.draft.t === 'p';
    if (this._inkOk && !this._inkFresh()) this._inkOk = false;
    if ((pen || this._inkOk) && this._inkLayer()) {
      if (!this._inkOk) {
        this._drawBase(this._ink.getContext('2d'));
        this._inkMark();
      }
      var ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this._ink, 0, 0);
      this._drawOver(ctx);
      this._placeMedia();
      return;
    }
    this._overDrawn = this._draw();
    this._placePeers();
    this._placeSpots();
    if (this.opts.onFrame) this.opts.onFrame();
    this._placeMedia();
    this._inkSoon();
  };

  /* Перо в руці — основу для наступного штриха готуємо в паузі, тож і
     перший кадр штриха нічого не перемальовує. Поверх слайда нічого не
     було — полотно і є основа, і копія дешевша за малювання; було
     (підписи вимірів, виділення) — малюємо саму основу. У паузі, а не
     щокадру: інакше сповільнилися б масштаб і рух полотна. */
  Board.prototype._inkSoon = function () {
    var self = this;
    var seq = this._inkSeq = (this._inkSeq || 0) + 1;
    if (this.tool !== 'pen' || this.readOnly) return;
    setTimeout(function () {
      if (seq !== self._inkSeq || self._raf || self.draft || self._inkOk || self.tool !== 'pen') return;
      if (!self._inkLayer()) return;
      try {
        var lc = self._ink.getContext('2d');
        if (self._overDrawn) {
          self._drawBase(lc);
        } else {
          lc.setTransform(1, 0, 0, 1, 0, 0);
          lc.drawImage(self.canvas, 0, 0);
        }
        self._inkMark();
      } catch (e) { self._inkOk = false; }
    }, 150);
  };

  /* Основу зібрано: з якого списку обʼєктів, скількох і за яких картинок.
     Відповідь сервера може підмінити список посеред штриха, а картинка —
     догрузитись пізніше; тоді основа вже не та, і її малюють заново. */
  Board.prototype._inkMark = function () {
    this._inkOk = true;
    this._inkArr = this.items();
    this._inkN = this._inkArr.length;
    this._inkImg = imgVer;
  };

  Board.prototype._inkFresh = function () {
    return this.items() === this._inkArr && this._inkArr.length === this._inkN && imgVer === this._inkImg;
  };

  /* Штрих ліг на слайд — домальовуємо лише його в готову основу, і вона
     лишається дійсною: наступний штрих починається без перемальовування
     всього слайда. false — основи немає чи вона застаріла: тоді, як і
     досі, малюється все. */
  Board.prototype._inkAppend = function (it) {
    // основа — саме з цього списку, і в ньому з того часу додався лише цей штрих
    if (!this._inkOk || !this._ink || this.items() !== this._inkArr ||
        this._inkArr.length !== this._inkN + 1 || imgVer !== this._inkImg) return false;
    this._inkN++;
    var lc = this._ink.getContext('2d');
    lc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    lc.save();
    lc.scale(this.scale, this.scale);
    lc.translate(-this.cam.x, -this.cam.y);
    drawItem(lc, it, this.scale);
    lc.restore();
    return true;
  };

  /** Шар слайда для письма — того самого розміру, що й полотно. null — не вийшло. */
  Board.prototype._inkLayer = function () {
    var w = this.canvas.width, h = this.canvas.height;
    if (this._ink && this._ink.width === w && this._ink.height === h) return this._ink;
    try {
      if (typeof document === 'undefined' || !document.createElement) return null;
      var c = document.createElement('canvas');
      if (!c || !c.getContext || !c.getContext('2d') || !this.ctx.drawImage) return null;
      c.width = w; c.height = h;
      this._ink = c;
      this._inkOk = false;
      return c;
    } catch (e) { return null; }
  };

  /* Увесь кадр на полотні: основа й те, що поверх неї. true — поверх
     основи щось намальовано (див. _inkSoon). */
  Board.prototype._draw = function () {
    if (!this.cssW || !this.cssH) return false;
    this._drawBase(this.ctx);
    return this._drawOver(this.ctx);
  };

  /* Основа кадру — фон і всі обʼєкти слайда. Від руху руки вона не
     залежить, тому її й тримають готовою в шарі (див. _frame). */
  Board.prototype._drawBase = function (ctx) {
    var w = this.cssW, h = this.cssH;
    if (!w || !h) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    drawBackground(ctx, this.slide ? this.slide.bg : 'grid', this.cam, this.scale, w, h);

    ctx.save();
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.cam.x, -this.cam.y);

    this.syncConstructions();
    var items = this.items();
    setDrawScope(items);
    for (var i = 0; i < items.length; i++) {
      var it = this._spin ? this._spun(items[i]) : items[i];
      if (it.t !== 'p' || this._onScreen(it)) drawItem(ctx, it, this.scale);
    }
    ctx.restore();
  };

  /* Дошка учня — на всі уроки: тисячі штрихів на сотню екранів завширшки, а
     видно з них один. Решту малювати нема чого — рух і масштаб ішли б по
     кілька кадрів на секунду. 10 — запас на ореол учнівського (9 px). */
  Board.prototype._onScreen = function (it) {
    var c = this.cam, k = 1 / this.scale, m = (it.w || 3) / 2 + 10 * k;
    return !strokeOutside(it.d, [c.x - m, c.y - m, c.x + this.cssW * k + m, c.y + this.cssH * k + m]);
  };

  /* Те, що поверх основи: штрих чи фігура, що зараз малюються, дуга,
     набір під вказівником, виділення, рамка — і підписи вимірів, які
     лишаються над усім, що намальовано. true — щось намальовано. */
  Board.prototype._drawOver = function (ctx) {
    var w = this.cssW, h = this.cssH;
    var items = this.items();
    var drew = false;
    // між кадрами могли малювати інший слайд (мініатюри) — точки й звʼязки шукаються в цьому
    if (drawItems !== items) setDrawScope(items);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.save();
    ctx.scale(this.scale, this.scale);
    ctx.translate(-this.cam.x, -this.cam.y);

    var self0 = this, i;
    if (this.draft) { drawItem(ctx, this.draft.as || this.draft, this.scale); drew = true; }
    if (this._poly && this._drawPoly(ctx)) drew = true;
    var arcG = this.draft && this.draft.t === 'q' ? this.draft : this._arcArm;
    if (arcG && arcG.o) { drawArcGuide(ctx, arcG, this.scale); drew = true; }

    // набір, який переносять з іншої дошки, — напівпрозорий під вказівником
    if (this.placing && this.placing.at) {
      drew = true;
      var pl = this.placing, pk = 1 / this.scale;
      ctx.save();
      ctx.translate(pl.at.x - (pl.b.x1 + pl.b.x2) / 2, pl.at.y - (pl.b.y1 + pl.b.y2) / 2);
      ctx.globalAlpha = 0.55;
      this._scoped(pl.items, function () {
        pl.items.forEach(function (it) { drawItem(ctx, it, self0.scale); });
      });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#1358F5';
      ctx.lineWidth = 1.5 * pk;
      ctx.setLineDash([6 * pk, 4 * pk]);
      ctx.strokeRect(pl.b.x1 - 10 * pk, pl.b.y1 - 10 * pk,
        (pl.b.x2 - pl.b.x1) + 20 * pk, (pl.b.y2 - pl.b.y1) + 20 * pk);
      ctx.setLineDash([]);
      ctx.restore();
    }

    /* Перша обрана точка зʼєднання. Без цієї позначки незрозуміло, чи
       клацання взагалі влучило, — і друге клацання робиться навмання. */
    if (this.tool === 'link') {
      drew = true;
      var lm = idMap(items);

      /* Поки інструмент активний, кожна точка обведена кільцем. Без цього
         незрозуміло, у що цілитися, — а точка на кресленні дрібна, і
         промахнутися легше, ніж влучити. */
      ctx.save();
      ctx.lineWidth = 1.6 / this.scale;
      ctx.strokeStyle = 'rgba(75,63,219,.45)';
      items.forEach(function (x) {
        if (x.t !== 'o') return;
        var q = window.Points ? Points.at(x, lm) : x.p;
        if (!q) return;
        ctx.beginPath();
        ctx.arc(q[0], q[1], Math.max(11, pointR(x) * 2), 0, Math.PI * 2);
        ctx.stroke();
      });

      // обрана перша точка — помітніше й іншим кольором
      var lf = this.linkFrom ? lm[this.linkFrom] : null;
      var lp = lf && window.Points ? Points.at(lf, lm) : null;
      if (lp) {
        ctx.strokeStyle = '#F79009';
        ctx.lineWidth = 2.5 / this.scale;
        ctx.beginPath();
        ctx.arc(lp[0], lp[1], Math.max(11, pointR(lf) * 2), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    var self = this;
    var k = 1 / this.scale;

    // підсвітка виділених
    if (this.selection.length) {
      drew = true;
      ctx.strokeStyle = '#1358F5';
      ctx.lineWidth = 1.5 * k;
      ctx.setLineDash([5 * k, 4 * k]);
      this.selection.forEach(function (it) {
        var b = itemBounds(it);
        if (!b) return;
        var pad = Math.max(5, self.selection.length === 1 ? cornerGap(it) : 0) * k;
        ctx.strokeRect(b.x1 - pad, b.y1 - pad, (b.x2 - b.x1) + pad * 2, (b.y2 - b.y1) + pad * 2);
      });
      ctx.setLineDash([]);

      // спільна рамка групи (і одного обʼєкта без власних маркерів)
      if (this._framed()) {
        var gb = unionBounds(this.selection);
        if (gb) {
          var gp = 11 * k;
          ctx.strokeStyle = 'rgba(75,63,219,.55)';
          ctx.lineWidth = 1.2 * k;
          ctx.strokeRect(gb.x1 - gp, gb.y1 - gp, (gb.x2 - gb.x1) + gp * 2, (gb.y2 - gb.y1) + gp * 2);
        }
      }

      var hs = this._handles();
      if (hs) {
        ctx.lineWidth = 2 * k;
        hs.forEach(function (hd) {
          if (hd.track) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineWidth = 4 * k;
            ctx.strokeStyle = 'rgba(75,63,219,.28)';
            ctx.beginPath(); ctx.moveTo(hd.track[0], hd.y); ctx.lineTo(hd.track[1], hd.y); ctx.stroke();
            ctx.restore();
          }
          /* Маркери різні на вигляд, бо роблять різне: кут повороту —
             помаранчевий і більший, вершини — зелені. Інакше на фігурі
             стоїть десяток однакових кружечків і незрозуміло, за що братися. */
          var isRot = hd.id === 'rot' || hd.id === 'tu' || hd.id === 'unf';
          var isV = hd.id.charAt(0) === 'v' && hd.id.length > 1;
          // після дотику пальцем маркери більші: їх видно з-під пальця, і влучати в них легше
          var hr = self._coarse ? (isRot ? 8.5 : 7) : (isRot ? 6.5 : 5);
          ctx.beginPath();
          ctx.arc(hd.x, hd.y, hr * k, 0, Math.PI * 2);
          ctx.fillStyle = isRot ? '#F79009' : (isV ? '#17B26A' : '#fff');
          ctx.fill();
          ctx.strokeStyle = isRot || isV ? '#fff' : '#1358F5';
          ctx.stroke();
        });
      }
    }

    // рамка виділення, яку зараз тягнуть
    if (this.band) {
      drew = true;
      var bx = Math.min(this.band.x0, this.band.x1), by = Math.min(this.band.y0, this.band.y1);
      var bw = Math.abs(this.band.x1 - this.band.x0), bh = Math.abs(this.band.y1 - this.band.y0);
      ctx.fillStyle = 'rgba(75,63,219,.08)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#1358F5';
      ctx.lineWidth = 1.2 * k;
      ctx.setLineDash([6 * k, 4 * k]);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);
    }

    ctx.restore();

    /* Підписи вимірів. Малюємо вже без світового перетворення, щоб текст
       мав однаковий розмір на будь-якому масштабі. */
    var labels = [];
    if (this.draft && (this.draft.t === 'g' || this.draft.t === 'q')) collectMeasureLabels(this.draft, labels);
    for (i = 0; i < items.length; i++) {
      if ((items[i].t === 'g' || items[i].t === 'q') && items[i].m) collectMeasureLabels(items[i], labels);
    }
    if (labels.length) {
      drew = true;
      ctx.save();
      ctx.font = '700 13px Manrope, "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (i = 0; i < labels.length; i++) {
        var L = labels[i];
        var sp = this.toScreen(L.w[0], L.w[1]);
        var lx = sp.x + (L.off ? L.off[0] * L.offPx : 0);
        var ly = sp.y + (L.off ? L.off[1] * L.offPx : 0);
        if (lx < -60 || ly < -30 || lx > w + 60 || ly > h + 30) continue;
        var tw = ctx.measureText(L.text).width;
        ctx.fillStyle = 'rgba(255,255,255,.93)';
        roundRectPath(ctx, lx - tw / 2 - 4, ly - 10, tw + 8, 20, 5);
        ctx.fill();
        ctx.fillStyle = L.kind === 'a' ? '#7A5AF8' : '#0B4ED6';
        ctx.fillText(L.text, lx, ly);
      }
      ctx.restore();
    }
    return drew;
  };

  /* ---------- Статичний рендер для експорту ---------- */

  Board.renderToCanvas = function (slide, maxSide) {
    var items = slide.items || [];
    var b = unionBounds(items) || { x1: 0, y1: 0, x2: 800, y2: 600 };

    var pad = 40;
    var w = (b.x2 - b.x1) + pad * 2, h = (b.y2 - b.y1) + pad * 2;
    var scale = Math.min(2, (maxSide || 2000) / Math.max(w, h));
    if (!isFinite(scale) || scale <= 0) scale = 1;

    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * scale));
    cv.height = Math.max(1, Math.round(h * scale));
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.scale(scale, scale);
    ctx.translate(-b.x1 + pad, -b.y1 + pad);
    setDrawScope(items);
    items.forEach(function (it) { drawItem(ctx, it, scale); });
    return cv;
  };

  Board.preloadImages = function (slides) {
    var keys = imageKeysIn(slides);
    if (!keys.length) return Promise.resolve([]);
    return Promise.all(keys.map(function (k) {
      return new Promise(function (resolve) {
        var e = imgCache[k];
        if (e && e.state !== 'loading') { resolve(k); return; }
        if (e && e.state === 'loading') {
          var t = setInterval(function () {
            if (imgCache[k] && imgCache[k].state !== 'loading') { clearInterval(t); resolve(k); }
          }, 60);
          setTimeout(function () { clearInterval(t); resolve(k); }, 6000);
          return;
        }
        loadImage(k, function () { resolve(k); });
      });
    }));
  };

  /** Чи всі картинки слайдів уже не вантажаться (лягли або не змогли). */
  Board.imagesReady = function (slides) {
    return imageKeysIn(slides).every(function (k) {
      var e = imgCache[k];
      return !!(e && e.state !== 'loading');
    });
  };

  /** Чи якась картинка слайдів не завантажилась (її ще спробують знову). */
  Board.imagesFailed = function (slides) {
    return imageKeysIn(slides).some(function (k) {
      var e = imgCache[k];
      return !!(e && e.state === 'fail');
    });
  };

  Board.clipboard = null;
  Board.clipboardN = 0;     // скільки обʼєктів виділила людина (без точок і побудов, що їдуть слідом)
  Board.UNIT = UNIT;
  Board.fmtLen = fmtLen;
  Board.shapeMeasure = shapeMeasure;
  Board.polyMeasure = polyMeasure;
  Board.normalizePoints = normalizePoints;
  Board.SHAPES = SHAPES;
  Board.SHAPE_GROUPS = SHAPE_GROUPS;
  Board.shapeIcon = shapeIcon;
  Board.shapePoints = shapePoints;
  Board.vertexName = vertexName;
  Board.partLabels = partLabels;
  Board.lineLabel = lineLabel;
  Board.insideShape = insideShape;
  /** Точки, через які проводять переріз тіла, — з його власними назвами. */
  Board.solidPoints = function (it, kind) {
    kind = kind || it.k || 'cube';
    return Solids.pointsOf(kind, it.mv, kind === (it.k || 'cube') ? it.vn : null);
  };
  Board.imageKeysIn = imageKeysIn;
  Board.itemBounds = itemBounds;
  Board.unitOf = unitOf;
  Board.unionBounds = unionBounds;
  Board.drawItem = drawItem;
  Board.uid = uid;
  Board.drawBackground = drawBackground;
  Board.textOnLift = textOnLift;

  window.Board = Board;
})();
