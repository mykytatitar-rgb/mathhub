/* Охайний почерк: написаний знак → той самий знак рівно, на тому самому місці.

   Hand.read(штрихи) впізнає знак невеликою нейромережею, навченою на почерку репетитора (handwriting-data.js),
   а на дошці зважає ще й на те, що стоїть поруч: після «х» угорі — радше «2», ніж дужка.
   Чужий почерк і слова впізнаються гірше, тож сумнівне лишається, як написано: зіпсований знак гірший за кривий.
   Hand.memory() — те саме на дошці, штрих за штрихом.

   Перевірки: tools/hand-test.js. */
(function () {
  'use strict';

  var H = {}, N = 32;                              // точок на знак
  var DATA = window.HAND_DATA;

  /* ---------- Геометрія ---------- */

  function box(list) {
    var b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
    list.forEach(function (d) {
      for (var i = 0; i < d.length; i += 2) {
        b.x1 = Math.min(b.x1, d[i]); b.x2 = Math.max(b.x2, d[i]);
        b.y1 = Math.min(b.y1, d[i + 1]); b.y2 = Math.max(b.y2, d[i + 1]);
      }
    });
    b.w = b.x2 - b.x1; b.h = b.y2 - b.y1; b.s = Math.max(b.w, b.h); b.x = (b.x1 + b.x2) / 2; b.y = (b.y1 + b.y2) / 2;
    return b;
  }
  /** n точок уздовж штриха, через рівні відстані. */
  function spaced(d, n) {
    var at = [0], i, out = [], j = 0;
    for (i = 2; i < d.length; i += 2) at.push(at[at.length - 1] + Math.hypot(d[i] - d[i - 2], d[i + 1] - d[i - 1]));
    for (i = 0; i < n; i++) {
      var t = at[at.length - 1] * i / (n - 1);
      while (j < at.length - 2 && at[j + 1] < t) j++;
      var k = Math.min(1, Math.max(0, (t - at[j]) / ((at[j + 1] - at[j]) || 1))), a = j * 2, b = Math.min(a + 2, d.length - 2);
      out.push(d[a] + (d[b] - d[a]) * k, d[a + 1] + (d[b + 1] - d[a + 1]) * k);
    }
    return out;
  }
  /** Без тремтіння на місці: точка, ближча за near до попередньої, нічого не додає. */
  function steady(d, near) {
    var out = d.slice(0, 2), n = d.length;
    for (var i = 2; i < n - 2; i += 2) if (Math.hypot(d[i] - out[out.length - 2], d[i + 1] - out[out.length - 1]) >= near) out.push(d[i], d[i + 1]);
    return out.concat(d.slice(n - 2));
  }
  /** Куди йде перо в точці i списку координат: напрямок завдовжки ½. */
  function heading(P, i) {
    var a = Math.max(0, i - 2), z = Math.min(P.length - 2, i + 2), x = P[z] - P[a], y = P[z + 1] - P[a + 1], l = Math.hypot(x, y) * 2 || 1;
    return [x / l, y / l];
  }
  /** Форма знака без місця й розміру: точки всіх штрихів у рамці від −1 до 1, далі — напрямок пера в кожній. */
  function form(list) {
    var b = box(list), spots = [], ways = [];
    list.forEach(function (d) {
      var P = spaced(steady(d, b.s * 0.04), Math.round(N / list.length));
      for (var i = 0; i < P.length; i += 2) { spots.push((P[i] - b.x) / (b.s || 1) * 2, (P[i + 1] - b.y) / (b.s || 1) * 2); ways = ways.concat(heading(P, i)); }
    });
    return spots.concat(ways);
  }

  /* ---------- Впізнати ---------- */

  var SURE = 0.6;                                  // менша певність — лишити, як написано
  var AMID = 0.4;                                  // між двома знаками карлючка рідша
  var KIN = { '5s': 1, s5: 1, '2a': 1, a2: 1, '6b': 1, b6: 1, hn: 1, nh: 1, ce: 1, ec: 1 };       // пишуться майже однаково: береться ближчий, і помилка нічого не псує

  var ORDER = DATA.nets[1][0].signs;               // порядок знаків у DATA.after

  /** Один шар мережі: кожен вихід — зсув і сума входів з вагами. */
  function layer(x, L) {
    var n = L.b.length;
    return L.b.map(function (v, j) { for (var i = 0; i * n + j < L.w.length; i++) v += x[i] * L.w[i * n + j]; return v; });
  }
  /** Штрихи → [{ c: знак ('' — не знак), p: певність }], найпевніший — перший. place — де вони стоять, див. after(); next — який знак уже є за ними. */
  function guesses(net, list, place, next) {
    var prior = list.length === 1 && DATA.after[place], sum = 0;
    var bent = layer(form(list), net.layers[0]).map(function (v) { return Math.max(0, v); });
    var all = layer(bent, net.layers[1]).map(function (v, i) {
      var c = net.signs[i] === '·' ? '' : net.signs[i], p = Math.exp(v) * (prior ? Math.pow(1.3, (prior[ORDER.indexOf(net.signs[i])] || 5) - 5) : 1) * (next && !c ? AMID : 1);
      sum += p;
      return { c: c, p: p };
    });
    all.forEach(function (g) { g.p /= sum; });
    return all.sort(function (a, b) { return b.p - a.p; });
  }
  /** Штрихи → { c: знак, or: чим ще з пишучихся так само він міг би бути } чи null — не впевнені. */
  function nearest(list, place, next) {
    return (DATA.nets[list.length] || []).reduce(function (said, net) {
      if (said) return said;
      var g = guesses(net, list, place, next), a = g[0], b = g[1], kin = KIN[a.c + b.c] && b.p > 0.1;
      return a.c && a.p + (kin ? b.p : 0) > SURE ? { c: a.c, or: kin ? b.c : '' } : null;
    }, null);
  }
  /** Штрихи → знак; '' — не впевнені. */
  H.read = function (list) { var n = nearest(list, 'alone'); return n ? n.c : ''; };

  /* ---------- Написати рівно ---------- */

  /* Форми знаків: штрихи; штрих — ділянки через «|», ділянка — плавна крива через точки, на стиках — злам.
     Обриси — як у самого репетитора: «1» з прапорцем, «4» відкрита, «7» з рискою. Решта літер — середні з DATA.glyphs. */
  var DRAWN = {
    0: ['40,0 14,10 0,46 10,84 36,96 62,84 74,48 62,10 40,0'],
    1: ['0,48 36,0|36,0 22,100'],
    2: ['4,24 14,6 32,0 48,12 46,34 28,64 0,96|0,96 60,92'],
    3: ['4,14 18,2 36,2 46,16 36,34 18,42|18,42 42,46 52,66 40,90 16,98 0,90'],
    4: ['16,0 0,34 6,50 28,48 56,26|58,10 48,100'],
    5: ['54,2 18,2|18,2 8,42|8,42 30,34 50,46 52,70 36,92 14,98 0,90'],
    6: ['44,0 20,18 4,46 0,74 12,96 34,98 50,82 46,62 28,56 10,66 2,80'],
    7: ['0,14 6,4|6,4 58,2|58,2 20,100', '8,50 52,46'],
    8: ['28,46 10,32 10,10 28,0 46,8 48,28 28,46 6,64 2,86 22,100 46,92 52,68 28,46'],
    9: ['54,14 36,0 12,6 0,28 10,48 32,48 50,30 54,14|54,14 56,42 46,74 16,100'],
    '|': ['0,0 0,100'], '-': ['0,0 100,0'],
    '(': ['24,0 6,24 0,50 6,76 24,100'], ')': ['0,0 18,24 24,50 18,76 0,100'],
    '+': ['50,0 50,100', '0,50 100,50'], '=': ['0,0 100,0', '0,42 100,42'],
    x: ['0,6 10,0 22,14 50,82 62,98 74,90', '72,2 2,98'],
    y: ['2,0 0,22 12,36 30,28 46,4|46,4 46,56 40,88 20,100 2,90 6,70 22,60'],
    '<': ['76,0 0,38|0,38 76,76'], '>': ['0,0 76,38|76,38 0,76'],
    a: ['24,34 32,8 44,0 54,14 46,50 28,82 12,92 0,76 6,50 24,40 44,48 74,76'],
    b: ['28,44 46,22 44,4 32,2 14,20 2,52 2,82 16,98 36,96 48,80 42,64 26,60 8,72'],
    c: ['50,8 38,0 18,12 2,46 4,82 24,100 56,88'],
    d: ['30,46 18,44 4,64 0,90 10,98 30,72 54,0|54,0 42,50 42,98'],
    e: ['6,60 32,36 44,14 38,0 22,6 4,44 4,82 24,100 62,86'],
    f: ['56,8 46,0 30,10 20,44 18,76 26,100', '0,72 42,66'],
    g: ['50,10 36,0 16,4 10,22 24,32 42,22 50,10|50,10 54,50 48,86 26,100 4,92 4,76 30,56'],
    h: ['0,0 6,50 4,92|4,92 14,62 34,42 50,54 52,76 46,100'],
    k: ['0,0 4,100', '40,2 2,58|2,58 26,66 58,96'],
    ℓ: ['0,66 24,36 38,10 34,0 22,6 10,40 10,76 14,100'],
    n: ['0,6 6,44 4,100|4,100 12,50 32,8 50,2 62,24 62,60 56,96'],
    p: ['12,28 12,70 6,98 0,84 4,40 24,6 46,0 58,16 48,44 22,58'],
    q: ['44,8 26,0 6,10 0,32 14,46 34,36 46,12', '48,0 30,100'],
    s: ['44,4 34,0 16,10 10,28 26,44 44,58 44,78 26,94 2,100'],
    t: ['36,0 14,76 20,96 42,92', '0,60 54,56'],
    D: ['4,0 0,100', '4,0 34,2 62,22 70,50 58,80 32,96 0,100'],
    A: ['32,0 0,100', '32,0 60,94', '12,62 50,58'],
    R: ['8,22 12,60 6,98 0,80 6,36 26,4 46,0 54,14 42,40 18,58|18,58 60,94'],
    T: ['30,0 30,100', '0,0 62,0'],
    α: ['64,2 50,42 32,82 14,98 2,84 4,56 18,40 34,50 48,78 58,96 72,92'],
    V: ['0,0 22,100|22,100 50,0'], N: ['0,100 4,0|4,0 46,100|46,100 52,0'],
    M: ['0,100 10,0|10,0 36,70|36,70 64,0|64,0 72,100'], π: ['20,2 22,40 14,80 0,100', '44,2 40,50 42,90 54,100 66,88', '0,20 8,5 22,0|22,0 74,0'],
    '∞': ['50,26 32,4 12,2 0,24 10,46 30,46 50,26 70,4 90,4 100,26 88,46 68,46 50,26'],
    Σ: ['70,0 14,34|14,34 42,40|42,40 0,96|0,96 52,92'],
    '√': ['0,46 9,38|9,38 15,100|15,100 42,0|42,0 100,0'],
    '≤': ['76,0 0,34|0,34 76,68', '0,92 76,92'], '≥': ['0,0 76,34|76,34 0,68', '0,92 76,92']
  };
  var TALL = { '|': 1, '(': 1, ')': 1 }, SQUARE = { '+': 1 }, FLAT = { '-': 1 };

  /** Плавна крива через точки (Катмулл — Ром). */
  function curve(P) {
    if (P.length < 3) return P;
    var out = [], ring = P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1];
    for (var i = 0; i < P.length - 1; i++) {
      var a = P[i - 1] || (ring ? P[P.length - 2] : P[i]), b = P[i], c = P[i + 1], d = P[i + 2] || (ring ? P[1] : c);
      for (var k = 0; k < 8; k++) out.push([0, 1].map(function (q) { return bent(a[q], b[q], c[q], d[q], k / 8); }));
    }
    return out.concat([P[P.length - 1]]);
  }
  function bent(a, b, c, d, t) { return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }

  /** Знак → його штрихи списками координат. */
  function glyph(c) {
    return DRAWN[c] ? DRAWN[c].map(function (s) {
      return [].concat.apply([], s.split('|').map(function (part) { return [].concat.apply([], curve(part.split(' ').map(function (p) { return p.split(',').map(Number); }))); }));
    }) : DATA.glyphs[c];
  }

  function within(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /** Якого розміру рівний знак замість написаного: пропорції — майже свої, але не розтягнуті. */
  function sized(c, g, b, list) {
    if (SQUARE[c]) return { w: (b.w + b.h) / 2, h: (b.w + b.h) / 2 };
    if (FLAT[c]) return { w: b.w, h: 0 };
    if (c === '|') return { w: 0, h: b.h };
    if (c === '=') return { w: (box([list[0]]).w + box([list[1]]).w) / 2, h: Math.abs(box([list[1]]).y - box([list[0]]).y) };
    var k = within(b.w / (b.h || 1) / (g.w / g.h), 0.75, 1.3) * g.w / g.h, h = Math.sqrt(b.w * b.h / k);          // площа — та сама
    return { w: h * k, h: h };
  }

  /** Написане → той самий знак рівно: штрихів стільки ж, місце й розмір — ті самі або ті, що в рядку (seat: { x, y, w, h }). */
  H.neat = function (c, list, seat) {
    var G = glyph(c), g = box(G), b = seat || box(list), to = seat || sized(c, g, b, list);
    var out = G.map(function (d) {
      return d.map(function (v, i) { return Math.round((i % 2 ? b.y + (g.h ? (v - g.y) / g.h * to.h : 0) : b.x + (g.w ? (v - g.x) / g.w * to.w : 0)) * 10) / 10; });
    });
    return list.length > G.length ? halved(out, list) : out;
  };
  /** «х» з трьох штрихів: перша риска обірвалась і дописана третьою — рівна риска ділиться так само. */
  function halved(two, list) {
    var n = two[0].length / 2, k = within(Math.round(n * long(list[0]) / (long(list[0]) + long(list[2]))), 1, n - 2) * 2;
    return [two[0].slice(0, k + 2), two[1], two[0].slice(k)];
  }

  /* ---------- Рядок ---------- */

  /* Де знак стоїть у рядку: верх і низ від лінії письма; 1 — висота цифри. Знака немає тут — він сам собі рядок («√», «÷», «≤»). */
  var STAND = {}, HABIT = {};                      // як має стояти; як його пише рука (медіани з дошок репетитора)
  [['0123456789ABDRTVNMhktδ', -1, 0], ['x', -0.9, 0], ['acemnsuwαπ', -0.72, 0], ['bdfℓ', -1.2, 0], ['ygpq', -0.7, 0.45], ['()|', -1.2, 0.2],
    ['<>', -0.8, -0.14], ['+', -0.78, -0.16], ['=', -0.62, -0.34], ['-', -0.47, -0.47]].forEach(stands, STAND);
  [['123456789ABDTVNMhktδ', -1, 0], ['0a', -0.9, -0.2], ['x', -1.25, -0.1], ['emnuwαπ', -0.75, 0], ['sc', -1.1, 0.05], ['bdfℓR', -1.3, 0.1], ['ygpq', -1.1, 0.5], ['()|', -1.35, 0.3],
    ['<>', -0.85, -0.05], ['+', -0.89, -0.07], ['=', -0.61, -0.07], ['-', -0.45, -0.45]].forEach(stands, HABIT);
  function stands(s) { var on = this; s[0].split('').forEach(function (c) { on[c] = { low: s[2], tall: s[2] - s[1], mid: (s[1] + s[2]) / 2 }; }); }

  /* Степінь та індекс у частках цифри рядка: де рука їх пише і де вони мають стояти. Рука ставить степінь аж над основою. */
  var SCRIPT = 0.66, POWER = { hand: -0.98, y: -0.68, rare: 0.1 }, INDEX = { hand: 0.2, y: 0.28, rare: 0.25 };
  var SPAN = [0.5, 0.75];                          // довжина рисок «−» та «=»
  var LOOSE = 0.2, GROW = 1.6;                   // рука збилась не більше — стає рівно; більше — рядок іде за рукою, а знак лишається трохи більшим
  var ALIKE = 0.55;                                // несхожіше за це — не з цього рядка

  /* Рядок: { u: висота цифри, y: лінія письма, hand: де ця лінія в руки насправді, lift: наскільки y нижче за hand, коли все рівно,
     rare: наскільки такий рядок рідкісніший за звичайний }. */

  /** Як написане b лягає в рядок row знаком c: зсув від лінії руки, у скільки разів більше, наскільки не схоже. */
  function fitting(b, c, row) {
    var S = HABIT[c], off = (b.y - row.hand) / row.u - S.mid, more = FLAT[c] || c === '=' ? 1 : b.h / (S.tall * row.u);
    return { row: row, off: off, more: more, miss: Math.abs(off) + Math.abs(Math.log(more)) * (/[0a]/.test(c) ? 0.45 : 0.7) + (row.rare || 0) };
  }
  function shifted(r, to) { return { u: r.u * SCRIPT, y: r.y + r.u * to.y, hand: r.hand + r.u * to.hand, lift: r.u * (to.y - to.hand), rare: to.rare }; }
  /** Рядки, у яких міг би стояти знак праворуч від q: його власний, а біля останнього знака — ще й степінь та індекс. */
  function rowsAt(q, last) { return last && !q.row.rare && /[ad)]/.test(kind(q.c)) ? [q.row, shifted(q.row, POWER), shifted(q.row, INDEX)] : [q.row]; }
  /** Чи стоїть b поруч із готовим q: праворуч від нього, а знак дії — з будь-якого боку, але не над ним і не під ним. */
  function abreast(b, c, q) {
    var right = b.x1 - q.b.x2, left = q.b.x1 - b.x2, u = q.row.u;
    return kind(c) === 'o' ? Math.max(right, left) > -u * 0.3 && Math.max(right, left) < u * 1.6 : b.x > q.b.x && right < u * 1.6;
  }
  /** Найближчий за місцем і розміром рядок серед знаків seen; odd — рамки невпізнаного; null — жоден. */
  function rowFor(b, c, seen, odd) {
    var all = [], far = kind(c) === 'o' ? 0.22 : 0.42;
    seen.forEach(function (q, i) {
      if (!abreast(b, c, q)) return;
      var hidden = odd.some(function (o) { return o.x > q.b.x && o.x < b.x; });                   // між ними щось невпізнане: може, знак стоїть при ньому
      rowsAt(q, i === seen.length - 1).forEach(function (row) { var f = fitting(b, c, row); if (Math.abs(f.off) < (hidden ? 0.15 : far)) all.push(f); });
    });
    return all.filter(function (f) { return f.miss < ALIKE; }).sort(function (x, y) { return x.miss - y.miss; })[0] || null;
  }
  /** Рядок, який починає знак c у рамці b; null — за цим знаком зросту не видно. */
  function begun(b, c) {
    var S = HABIT[c], u = b.h / S.tall, y = b.y2 - S.low * u;
    return kind(c) === 'o' || c === '|' ? null : { row: { u: u, y: y, hand: y, lift: 0 }, off: 0, more: 1 };
  }
  /** v у межах ±by — нуль, далі — лише те, що понад межу. */
  function beyond(v, by) { return v > by ? v - by : v < -by ? v + by : 0; }

  /** Ширина знака c заввишки h у рядку з цифрою u; написаний він у рамці b. */
  function broad(c, b, h, u) {
    if (FLAT[c] || c === '=') return within(b.w, SPAN[0] * u, SPAN[1] * u);
    var g = box(glyph(c)), k = g.w / g.h;
    return /[()1+]/.test(c) ? h * k : within(h * k, b.w * 0.8, b.w * 1.2);
  }
  /** Риска b під знаком або над ним — дріб, а не мінус. */
  function barring(b, q) { return Math.min(b.x2, q.x2) - Math.max(b.x1, q.x1) > Math.min(b.w, q.w) * 0.4; }
  /** Сусіди b у рядку row: де скінчився знак ліворуч і де почався знак праворуч. */
  function between(b, row, seen) {
    var gap = { from: -Infinity, to: Infinity };
    seen.forEach(function (q) {
      if (q.on.y1 > row.y || q.on.y2 < row.y - row.u) return;
      if (q.b.x < b.x) gap.from = Math.max(gap.from, q.on.x2 + row.u * 0.06); else gap.to = Math.min(gap.to, q.on.x1 - row.u * 0.06);
    });
    return gap;
  }
  /** Відрізок завширшки w із серединою x, вкладений поміж сусідів gap: тісно — зсувається (щонайбільше на far), зовсім тісно — вужчає до least; { x, w }. */
  function squeezed(x, w, least, gap, far) {
    w = Math.max(Math.min(w, gap.to - gap.from), Math.min(w, least));
    var lo = gap.from + w / 2, hi = gap.to - w / 2;
    return { x: within(lo > hi ? (lo + hi) / 2 : within(x, lo, hi), x - far, x + far), w: w };
  }

  /** Рядок f.row після знака, який ліг у нього так, як f: лінія й розмір потроху йдуть за рукою. */
  function onward(f) {
    var r = f.row, hand = r.hand + f.off * r.u * 0.75;
    return { u: r.u * Math.pow(f.more, 0.3), y: r.y + beyond(hand + r.lift - r.y, LOOSE * r.u), hand: hand, lift: r.lift, rare: r.rare };
  }
  /** У який рядок і як лягає знак c: у готовий чи у свій власний; null — ні в який. */
  function ranked(c, b, seen, odd) {
    if (!STAND[c] || (FLAT[c] && seen.some(function (r) { return barring(b, r.b); }))) return null;
    return rowFor(b, c, seen, odd) || begun(b, c);
  }
  /** Місце знака c, написаного в рамці b, серед готових seen і невпізнаного odd: { x, y, w, h, row }; null — рівняти ні з чим. */
  function seated(c, b, seen, odd) {
    var f = ranked(c, b, seen, odd);
    if (!f) return null;
    var q = seen[seen.length - 1], S = c === '0' && q && kind(q.c) === 'a' ? STAND.a : STAND[c];  // після літери «0» — це «о»
    var u = f.row.u, row = onward(f), y = row.y;
    var h = S.tall * u * Math.exp(beyond(Math.log(f.more), Math.log(GROW))), w = broad(c, b, h, u), at = squeezed(b.x, w, kind(c) === 'o' ? u * 0.25 : w * 0.7, between(b, row, seen), u * 0.8);
    return { x: at.x, y: y + S.low * u - h / 2, w: at.w, h: h, row: row };
  }

  /* ---------- Поруч із попередніми штрихами ---------- */

  function kind(c) { return /[0-9]/.test(c) ? 'd' : /[-+=<>≤≥±÷]/.test(c) ? 'o' : /[()√|]/.test(c) ? c : 'a'; }
  /** Чи стоїть b праворуч від a й недалеко; s — розмір, від якого міряти. */
  function follows(a, b, s) { var gap = b.x1 - a.x2; return gap <= Math.max(s, b.s) * 1.1 && gap >= -s * 0.5 && b.x1 >= a.x - s * 0.1; }
  /** Менше за знак a: 'up' — степінь, 'low' — індекс, '' — ні те, ні те. */
  function script(a, b) {
    if (b.s >= a.s * 0.85 || b.s <= a.s * 0.12) return '';
    if (b.y2 < a.y + a.h * 0.1 && b.y2 > a.y1 - a.h * 0.4) return 'up';
    return b.y1 > a.y - a.h * 0.1 && b.y1 < a.y2 + a.h * 0.2 ? 'low' : '';
  }
  /** Де рамка b стоїть відносно готового знака q: 'up', 'low', 'line' — далі в рядку, '' — не поруч. */
  function spot(q, b) {
    var a = q.b, op = kind(q.c) === 'o', s = op ? Math.max(a.s, b.s) : a.s;
    if (!follows(a, b, s)) return '';
    return !op && q.c !== '(' && script(a, b) || (Math.abs(b.y - a.y) < Math.max(op ? s : a.h, b.h) * 0.5 ? 'line' : '');
  }
  /** Готовий знак, біля якого стоїть рамка b: { at: місце, q: знак }; null — поруч нічого. */
  function neighbour(b, around) {
    for (var i = (around || []).length - 1; i >= 0; i--) {
      var at = around[i].c ? spot(around[i], b) : '';
      if (at) return { at: at, q: around[i] };
    }
    return null;
  }
  /** Ключ до DATA.after: місце й рід попереднього знака. */
  function after(n) { return n ? n.at + kind(n.q.c) : 'alone'; }
  /** Крихітне біля цифри, літери чи дужки — кома або крапка множення, а не дужка й не цифра. Вгорі — градус, лежача рисочка — таки мінус, дрібне в дужках — таки знак. */
  function dot(c, b, n) {
    if (!n || n.at === 'up' || (c === '-' && b.h < b.w * 0.55) || !(TALL[c] ? /[da()|]/ : /[da]/).test(kind(n.q.c))) return false;
    return b.s < n.q.b.s * (n.at === 'line' ? 0.3 : TALL[c] ? 0.55 : 0.25);
  }

  var TIME = 4000, KEEP = 12;                      // мс між штрихами одного знака; скільки штрихів памʼятаємо
  var AGAIN = 15000;                               // мс: написане на місці щойно стертого — той самий знак удруге
  var TINY = 8, SMALL = 12, LARGE = 200, TALLEST = 700;          // px: дрібніше — крапка чи кома, більше — креслення; дужка й модуль бувають і вищі

  function crossed(a, b) {
    for (var i = 0; i + 3 < a.length; i += 2) for (var j = 0; j + 3 < b.length; j += 2) {
      var x = a[i], y = a[i + 1], X = a[i + 2] - x, Y = a[i + 3] - y, u = b[j], v = b[j + 1], U = b[j + 2] - u, V = b[j + 3] - v, D = X * V - Y * U;
      if (!D) continue;
      var t = ((u - x) * V - (v - y) * U) / D, k = ((u - x) * Y - (v - y) * X) / D;
      if (t >= 0 && t <= 1 && k >= 0 && k <= 1) return true;
    }
    return false;
  }
  function long(d) { for (var i = 2, s = 0; i < d.length; i += 2) s += Math.hypot(d[i] - d[i - 2], d[i + 1] - d[i - 1]); return s; }
  function lies(b) { return b.h < b.w * 0.45; }
  /** Частка меншого з двох, що стоїть над чи під більшим. */
  function over(a, b) { return (Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) / (Math.min(a.w, b.w) || 1); }

  /** Штрихи схожого розміру перетнулись. */
  function met(p, q, a, b) { return Math.max(a.s, b.s) < Math.min(a.s, b.s) * 3.2 && crossed(p.raw, q.raw); }
  /** Дуга q тягнеться від верху стоячої риски p до її низу — «D»; штрихи можуть і не торкнутись. */
  function hugs(p, q) {
    var a = p.b, d = q.raw, n = d.length, ends = [d[0], d[n - 2]], near = Math.max(a.h, q.b.h) * 0.32;
    return Math.abs(d[1] - a.y1) < near && Math.abs(d[n - 1] - a.y2) < near && Math.min.apply(0, ends) > a.x1 - near && Math.max.apply(0, ends) < a.x2 + near;
  }
  /** Чи можуть два штрихи бути одним знаком: перетнулись, обійняли одне одного або це дві риски одна над одною. */
  function joined(p, q) {
    var a = p.b, b = q.b, big = Math.max(a.s, b.s);
    if (!lies(a) || !lies(b)) return met(p, q, a, b) || hugs(p, q);
    return big < Math.min(a.s, b.s) * 2 && over(a, b) > 0.5 && Math.abs(a.y - b.y) < big * 0.9;
  }

  /** Одного розміру й майже на одному місці: «/» і «\» літери «А» можуть і не торкнутись. */
  function aside(a, b) {
    var big = Math.max(a.s, b.s);
    return big < Math.min(a.s, b.s) * 1.6 && Math.hypot(a.x - b.x, a.y - b.y) < big * 0.5;
  }
  /** Нахил лівих двох третин риски в градусах (угору — плюс); null — там не пряма («≈», корінь над рискою дробу). Правий кінець не рахується: хвостик у «=» — звичка руки. */
  function rise(d) {
    var P = spaced(d, 24), n = 32;
    if (P[46] < P[0]) P = P.map(function (v, i) { return P[i % 2 ? 48 - i : 46 - i]; });            // писана справа наліво
    P = P.slice(0, n);
    var chord = Math.hypot(P[n - 2] - P[0], P[n - 1] - P[1]);
    return bow(P) < 0.2 && long(P) < chord * 1.15 && P[n - 2] > P[0] ? Math.atan2(P[1] - P[n - 1], P[n - 2] - P[0]) * 180 / Math.PI : null;
  }
  /** Риска лежить або трохи піднімається: руці праворуч так зручно. */
  function level(r) { var up = rise(r.raw); return up !== null && up > -15; }
  /** Дві паралельні риски одна над одною — «=». */
  function equals(p, q) {
    var a = p.b, b = q.b, w = Math.max(a.w, b.w), dy = b.y - a.y;
    return level(p) && level(q) && Math.abs(rise(p.raw) - rise(q.raw)) < 35 && a.h < a.w && w < Math.min(a.w, b.w) * 2.5 && over(a, b) > 0 && dy > w * 0.12 && dy < w * 1.2;
  }
  /** Найдальша від прямої «початок — кінець» точка по горизонталі (її номер у списку координат). */
  function tip(P) {
    var mid = (P[0] + P[P.length - 2]) / 2, at = 0;
    for (var i = 2; i < P.length; i += 2) if (Math.abs(P[i] - mid) > Math.abs(P[at] - mid)) at = i;
    return at;
  }
  /** Кут, відкритий праворуч чи ліворуч: «<» і «>» з такими кінцями, яких немає серед зразків; '' — не кут. */
  function chevron(r) {
    if (r.c) return r.c;
    var P = spaced(r.raw, 24), b = r.b, at = tip(P), x = P[at], y = P[at + 1];
    var legs = Math.hypot(x - P[0], y - P[1]) + Math.hypot(x - P[46], y - P[47]);
    var straight = long(r.raw) < legs * 1.12 && at > 12 && at < 36;                                      // «3» над рискою дробу — ні
    var side = Math.abs(P[0] - P[46]) < b.w * 0.4 && Math.abs(P[1] - P[47]) > b.h * 0.6 && b.w > b.h * 0.5;
    return !straight || !side ? '' : x < P[0] ? '<' : '>';
  }
  /** Риска під «<» чи «>»; може бути й похила, уздовж нижньої сторони. */
  function under(p, q) {
    var a = p.b, b = q.b, up = rise(q.raw);
    return up !== null && Math.abs(up) < 50 && over(a, b) > 0.4 && b.w < a.w * 2 && b.y > a.y + a.h * 0.2 && b.y < a.y2 + a.h * 0.7 && !crossed(p.raw, q.raw);
  }
  /** Риска й крапки над її серединою й під нею; не крапки, а цифри — це дріб. */
  function divides(three, px) {
    var bar = three.slice().sort(function (a, b) { return b.b.w - a.b.w; })[0].b;
    var at = three.filter(function (r) { return r.b !== bar && r.b.s < Math.min(bar.w * 0.4, SMALL * px) && Math.abs(r.b.x - bar.x) < bar.w * 0.25; }).map(function (r) { return (r.b.y - bar.y) / bar.w; });
    return lies(bar) && at.length === 2 && at[0] * at[1] < 0 && Math.max(Math.abs(at[0]), Math.abs(at[1])) < 0.7;
  }

  /** Знаки, які видно з місця штрихів, а не з форми: ≤ ≥ = ÷. */
  function composed(list, px) {
    var q = list[list.length - 1], p = list[list.length - 2];
    if (!p) return null;
    if (/[<>]/.test(chevron(p)) && under(p, q)) return { c: chevron(p) === '<' ? '≤' : '≥', n: 2 };
    if (list.length > 2 && divides(list.slice(-3), px)) return { c: '÷', n: 3 };
    return equals(p, q) ? { c: '=', n: 2 } : null;
  }

  /** «÷»: риска лежить, крапки — рівно над нею й під нею, на однаковій відстані. */
  function divided(three) {
    var bar = three.slice().sort(function (a, b) { return b.b.w - a.b.w; })[0], far = 0;
    three.forEach(function (r) { far = Math.max(far, Math.abs(r.b.y - bar.b.y)); });
    return three.map(function (r) {
      var dx = bar.b.x - r.b.x, dy = bar.b.y + (r.b.y < bar.b.y ? -far : far) - r.b.y;
      return r === bar ? [bar.b.x1, bar.b.y, bar.b.x2, bar.b.y] : r.raw.map(function (v, i) { return v + (i % 2 ? dy : dx); });
    });
  }

  /** Чи такого розміру, як знак, на екрані. Сама собою дрібна закарлючка — радше кома. */
  function readable(c, b, px, alone) {
    var s = b.s / px;
    return s >= (/[-+=x<>]/.test(c) ? TINY : alone ? SMALL * 1.5 : SMALL) && s <= (TALL[c] ? TALLEST : LARGE);
  }
  /** Чи не розтягнутий: довгий овал — обведене, а не нуль. */
  function shapely(c, b) {
    if (TALL[c] || FLAT[c]) return true;
    var g = box(glyph(c)), k = b.w / (b.h || 1) / (g.w / g.h);
    return k > (c === '1' ? 0.25 : 0.45) && k < (c === '0' ? 2.4 : c === '1' ? 4 : 3);          // «1» буває і самою рискою, і з довгим прапорцем
  }

  /** Чи доходить штрих p котримось кінцем до q. */
  function reaches(p, q) {
    return [0, p.raw.length - 2].some(function (i) {
      for (var j = 0; j < q.raw.length; j += 2) if (Math.hypot(q.raw[j] - p.raw[i], q.raw[j + 1] - p.raw[i + 1]) < Math.min(p.b.s, q.b.s) * 0.15) return true;
      return false;
    });
  }
  /** Чи торкається штрих іншого: вістря стрілки торкається її лінії. */
  function touches(p, q) { return crossed(p.raw, q.raw) || reaches(p, q) || reaches(q, p); }
  /** Кути штрихів до лежачої, від меншого. */
  function tilts(list) {
    return list.map(function (d) { return Math.atan2(Math.abs(d[d.length - 1] - d[1]), Math.abs(d[d.length - 2] - d[0])) * 180 / Math.PI; }).sort(function (a, b) { return a - b; });
  }
  /** «+» — риска лежача й риска стояча; дві навскоси — це «х». */
  function upright(list) { var t = tilts(list); return t[0] < 35 && t[1] > 55; }
  /** Дві майже прямі риски, що перетнулись посередині: «х» чи «+», хоч би якими кривими вийшли. */
  function cross(list) {
    if (list.length !== 2 || !halves(list[0], list[1])) return '';
    var t = tilts(list);
    return upright(list) ? '+' : t[0] > 35 && t[1] < 80 && falls(list[0]) !== falls(list[1]) ? 'x' : '';
  }
  function halves(p, q) {
    var a = box([p]), b = box([q]), big = Math.max(a.s, b.s);
    return Math.max(bow(p), bow(q)) < 0.22 && big < Math.min(a.s, b.s) * 2 && Math.hypot(a.x - b.x, a.y - b.y) < big * 0.28 && crossed(p, q);
  }
  function falls(d) { return (d[d.length - 1] - d[1]) * (d[d.length - 2] - d[0]) > 0; }
  /** «5» і «s» пишуться однаково: «cos» — «s», після цифри — п'ятірка, на початку — «s» («sin»), поки далі не стане «5x», «5+» чи «5(». */
  function fiveOrS(near, before, next) {
    var last = before[before.length - 1];
    if (/c$|c0$|~0$/.test(before.map(function (r) { return r.c || '~'; }).join(''))) return 's';
    if (!near.or) return near.c;
    if (/[02-9xy(√+=<>-]/.test(next || '') || last && /[0-9]/.test(last.c)) return '5';
    return last && last.c ? near.c : 's';
  }
  /** Без чого знак — не цей знак. */
  var MUST = {
    '|': function (p) { return bow(p.raw) <= 0.03 && tilts([p.raw])[0] >= 78; },           // вигнута — дужка, похила — не модуль
    '=': function (p, q) { return rise(p.raw) !== null && rise(q.raw) !== null; },         // хвилясті — «≈»
    '+': function (p, q) { return upright([p.raw, q.raw]); },
    7: function (p, q) { return !q || q.b.y < p.b.y1 + p.b.h * 0.72; }                     // риска внизу — це «z»
  };
  /** Чи не суперечить знакові те, як саме його написано й біля чого. */
  function sound(c, part, last) {
    if (MUST[c] && !MUST[c](part[0], part[1])) return false;
    if (!/[-<>()|1]/.test(c) || !last || /[^-]/.test(last.c)) return true;
    return /[()1]/.test(c) && part[0].b.s > last.b.s || !touches(last, part[0]);            // вістря стрілки (воно менше за лінію), риска недописаного знака
  }
  /** Знак зі штрихів part, якщо сусіди before і розмір цьому не суперечать; '' — ні. */
  function symbol(part, before, px, around, next) {
    var raw = part.map(function (r) { return r.raw; }), b = box(raw), by = neighbour(b, around), near = nearest(raw, after(by), next), c = near ? near.c : cross(raw);
    if (/[5s]/.test(c)) c = fiveOrS(near, before.filter(function (r) { return r.b.s > b.s * 0.4; }), next);          // крім ком і крапок
    return c && !dot(c, b, by) && readable(c, b, px, !by) && shapely(c, b) && sound(c, part, before[before.length - 1]) ? c : '';
  }

  /** Прогин штриха — частка його довжини. */
  function bow(d) {
    var x = d[0], y = d[1], X = d[d.length - 2] - x, Y = d[d.length - 1] - y, l = Math.hypot(X, Y) || 1, far = 0;
    for (var i = 2; i < d.length; i += 2) far = Math.max(far, Math.abs((d[i] - x) * Y - (d[i + 1] - y) * X) / l);
    return far / l;
  }
  /** Кожен рівний штрих лишився там, де був написаний. */
  function stays(raw, neat, s) {
    return raw.every(function (d, i) { var a = box([d]), b = box([neat[i]]); return Math.hypot(a.x - b.x, a.y - b.y) < s * 0.4; });
  }

  /** Третій штрих — дах над двома ніжками: «π». Ніжки даху можуть і не торкатись. */
  function roofed(part) {
    var q = part.length === 3 && part[2].b;
    return !!q && part.slice(0, 2).every(function (p) { return p.b.x > q.x1 && p.b.x < q.x2 && p.b.y1 > q.y1 && p.b.y1 < q.y2 + p.b.h * 0.3; });
  }
  /** Чи можуть останні n штрихів бути цілим знаком. Не можуть, коли до них прилягає ще один, якого не впізнали («±», «А»): знак не дописаний. */
  function whole(list, n) {
    var part = list.slice(-n), last = list[list.length - n - 1];
    return n === 1 || !last || !!last.c || !part.some(function (r) { return joined(last, r) || aside(last.b, r.b); });
  }
  function chained(part) {
    return roofed(part) || part.every(function (r, i) { return !i || part.slice(0, i).some(function (p) { return joined(p, r); }); });
  }

  /** Останні штрихи (новий — останній) → { c, n: скільки з них, d: рівні штрихи } чи null. around — усе, що написано перед ними; next — знак, який уже є за ними. */
  H.find = function (list, px, around, next) {
    var made = placed(list, px);
    for (var n = Math.min(3, list.length); n > 0 && !made; n--) made = shaped(list, n, px, around, next);
    return made;
  };
  function raws(list, n) { return list.slice(-n).map(function (r) { return r.raw; }); }
  /** Знак, видний з місця штрихів. */
  function placed(list, px) {
    var made = composed(list, px);
    if (!made || !whole(list, made.n) || box(raws(list, made.n)).s >= LARGE * px) return null;
    made.d = made.c === '÷' ? divided(list.slice(-3)) : H.neat(made.c, raws(list, 2));
    return made;
  }
  /** Знак з останніх n штрихів, видний з форми. */
  function shaped(list, n, px, around, next) {
    var part = list.slice(-n), raw = raws(list, n), c = whole(list, n) && chained(part) ? symbol(part, list.slice(0, -n), px, around, next) : '';
    var d = c ? H.neat(c, raw) : null;
    return d && stays(raw, d, box(raw).s) ? { c: c, n: n, d: d } : null;
  }

  /* ---------- На дошці ---------- */

  /**
   * Памʼять про останні штрихи однієї дошки: { take(штрих, px, слайд) }.
   * take рівняє штрих { id, d } на місці, ще до того, як він ліг на слайд { id, items }, і повертає старіші штрихи,
   * які теж змінились (перша риска «+» чи «=»). px — скільки одиниць дошки в пікселі.
   */
  H.memory = function () {
    var past = [], page = null;

    /**
     * Цей лишити, як написано? Попередній знак щойно стерли чи відмінили й пишуть на його місці — отже, вийшло не те;
     * так само й решта штрихів того знака.
     */
    function refused(rec, here) {
      var r = past[past.length - 1];
      if (!r || Math.hypot(r.b.x - rec.b.x, r.b.y - rec.b.y) >= Math.max(r.b.s, rec.b.s) * 0.5) return false;
      return here(r.it.id) ? !!r.kept : !!r.c && rec.at - r.at < AGAIN;
    }

    /** Похила риска під рядком — кома, якщо вона не на весь знак над нею (тоді це дріб). */
    function comma(r, a) {
      var under = r.b.w > a.w * 0.8 && Math.abs(r.b.x - a.x) < a.w * 0.5;
      return !under && r.b.y > a.y2 - a.h * 0.2 && tilts([r.raw])[0] > 20;
    }
    /** Мінус рівний, лише коли поруч у рядку є знак (чи плюс над ним, «±»): сама собою похила риска — креслення. */
    function beside(r, q) {
      var low = q.c === '+' && over(q.b, r.b) > 0.5 ? 0.8 : 0.2, gap = Math.max(q.b.x1 - r.b.x2, r.b.x1 - q.b.x2);
      if (comma(r, q.b)) return false;
      return r.b.w < q.b.s * 1.6 && gap < q.b.s * 1.2 && r.b.y > q.b.y1 - q.b.h * 0.2 && r.b.y < q.b.y2 + q.b.h * low;
    }
    function straighten(r) { settle([r], '-', [H.neat('-', [r.raw])[0]]); r.flat = true; }
    /** Знак c зі штрихів part — на своє місце в рядку; немає рядка — як вийшов, d. */
    function settle(part, c, d) {
      var raw = part.map(function (r) { return r.raw; }), last = part[part.length - 1];
      var rest = past.filter(function (r) { return part.indexOf(r) < 0; }), odd = rest.filter(function (r) { return !r.c && !r.g; }).map(function (r) { return r.b; });
      var seat = seated(c, box(raw), rest.filter(function (r) { return r.row; }), odd);
      if (seat) d = H.neat(c, raw, seat);
      part.forEach(function (r, i) { r.it.d = d[i]; r.row = null; });
      last.on = box(d);
      last.row = seat && seat.row;
    }

    /** Новий штрих перетнув готовий знак, а разом вони невідомі: знак ще писали («х» з дужки й риски) — повернути, як написано. */
    function spoiled(rec, near) {
      var g = near.filter(function (r) { return r.g && met(r, rec, box([r.raw]), rec.b); }).map(function (r) { return r.g; })[0];
      var part = g ? past.filter(function (r) { return r.g === g; }) : [];
      part.forEach(function (r) { r.it.d = r.raw; r.c = ''; r.g = r.row = null; });
      return part.map(function (r) { return r.it; });
    }
    /** Штрихи part стають знаком R. */
    function laid(part, R) {
      var g = {}, b = box(part.map(function (r) { return r.raw; }));
      part.forEach(function (r, i) { r.g = g; r.c = i === part.length - 1 ? R.c : ''; r.b = r.c ? b : r.b; });
      settle(part, R.c, R.d);
    }
    /** Риски, біля яких тепер є знак. */
    function levelled() {
      return past.filter(function (r) { return r.c === '-' && !r.flat && past.some(function (q) { return /[^-]/.test(q.c) && beside(r, q); }); }).map(function (r) { straighten(r); return r.it; });
    }

    /** Поруч щойно впізнано знак sign — глянути ще раз на штрихи, які самі собою були непевні. */
    function again(sign, px) {
      return [].concat.apply([], past.map(function (r, i) { return doubtful(r, i, sign) ? reread(r, i, sign, px) : []; }));
    }
    function doubtful(r, i, sign) {
      return (vague(r) || first(r, past[i + 1], sign)) && !!(spot(sign, r.b) || spot({ c: 'x', b: r.b }, sign.b)) && !unfinished(r, i);
    }
    function reread(r, i, sign, px) {
      var near = past.slice(Math.max(0, i - 2), i + 1).filter(function (q) { return r.at - q.at < TIME; });
      var R = H.find(near, px, past.slice(0, i), sign.c), part = R ? near.slice(-R.n) : [];
      if (!R || R.c === '-' || R.c === r.c || (TALL[R.c] && R.n === 1 && r.b.s < sign.b.s * 0.55)) return [];          // мала «дужка» перед знаком — кома
      laid(part, R);
      return part.map(function (q) { return q.it; });
    }
    function vague(r) { return !r.g && !r.kept && (!r.c || r.c === '-'); }
    /** «s», одразу після якої — новий знак: може, це п'ятірка. */
    function first(r, q, sign) { return r.c === 's' && (q === sign || !!q && !!q.g && q.g === sign.g); }
    /** До штриха прилягає наступний, теж не впізнаний: знак ще пишуть. */
    function unfinished(r, i) {
      var q = past[i + 1];
      return !!q && !q.c && !q.g && (joined(r, q) || aside(r.b, q.b));
    }

    /** Чи лежить ще на слайді штрих з таким номером. */
    function finder(slide) {
      return function (id) { for (var i = slide.items.length - 1; i >= 0; i--) if (slide.items[i].id === id) return slide.items[i]; return null; };
    }
    /** Новий штрих rec серед недавніх near → штрихи, які змінились. */
    function fit(rec, near, px) {
      var R = H.find(near, px, past.slice(0, -1)), weak = !R || (R.n === 1 && /[-|]/.test(R.c)), back = weak ? spoiled(rec, near) : [];
      if (!R || back.length) return back;
      var part = near.slice(-R.n);
      if (R.c === '-') rec.c = '-'; else laid(part, R);
      return part.map(function (r) { return r.it; }).concat(levelled(), again(rec, px));
    }

    function take(it, px, slide) {
      var here = finder(slide), rec = { it: it, raw: it.d, b: box([it.d]), c: '', at: Date.now() };
      if (page !== slide.id) { page = slide.id; past = []; }
      rec.kept = refused(rec, here);
      past = past.filter(function (r) { r.it = here(r.it.id); return !!r.it; }).slice(-KEEP).concat(rec);
      if (rec.kept) return [];
      return fit(rec, past.slice(-3).filter(function (r) { return rec.at - r.at < TIME; }), px).filter(function (x) { return x !== it; });
    }
    return { take: take };
  };

  window.Hand = H;
})();
