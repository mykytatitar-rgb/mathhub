/* Креслення з умови задачі.

   22.12.2026, /grill-me: «довго налаштовувати параметри фігури», «зробити її
   саме такою, як треба», «підписи не ті, що в умові». Тут умова — рядком, як
   її диктують: «ABC, AB=5, BC=8, B=60, висота AH», — а виходить точна фігура
   з тими самими підписами. F.describe — навпаки: фігура → її умова, тож
   рядок і креслення можна правити навперемін.

   Кожне дане — це рівняння на вершини (довжина, кут, рівність,
   паралельність). Усі разом розвʼязуються одним способом — від звичайної
   фігури крок за кроком до тієї, що їх справджує, — тож окремих випадків
   «дві сторони й кут» чи «за медіаною» немає. Чого в умові немає, лишається
   таким, як було.

   Малює рушій (Board.putFigure); тут лише числа. */
(function () {
  'use strict';

  var F = {};
  var DEG = Math.PI / 180;

  /* ============================================================
     Рядок умови → окремі речення
     ============================================================ */

  /* Вершина — велика латинська літера; на час розбору «A1» і «B′» стають
     одним знаком із приватної частини Юнікоду (pack), тож далі вершина —
     завжди рівно один знак. У виразах нижче вона — V. */
  var LETTERS = 'A-Z\\uE000-\\uE0FF', UA = 'а-яіїєґ';
  function re(s, flags) { return new RegExp(s.replace(/V/g, '[' + LETTERS + ']'), flags); }

  function pack(text) {
    var seen = [];
    return {
      text: text.replace(/[A-Z][0-9₀-₉'’′]/g, function (nm) {
        nm = window.Points.cleanName(nm);
        if (seen.indexOf(nm) < 0) seen.push(nm);
        return String.fromCharCode(0xE000 + seen.indexOf(nm));
      }),
      back: function (s) { return s.replace(/[\uE000-\uE0FF]/g, function (c) { return seen[c.charCodeAt(0) - 0xE000]; }); }
    };
  }

  // українські великі літери, що виглядають як латинські: «АВС» — це ABC
  var LOOKS = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'К': 'K', 'М': 'M', 'О': 'O', 'Р': 'P', 'Т': 'T', 'Х': 'X', 'І': 'I', 'Д': 'D' };
  function latin(text) {
    return text.replace(/(^|[^a-zа-яіїєґ])([A-ZАВСЕНКМОРТХІД]{1,12})(?![a-zа-яіїєґ])/g, function (all, before, name) {
      return before + name.replace(/[А-ЯІ]/g, function (c) { return LOOKS[c]; });
    });
  }

  /* Набрали без Shift: «abc ab=5 b=60 висота bh». Назва є — отже, її літери
     й літери побудов — вершини, а «x» чи «a» у підписі лишаються собою. */
  function raise(text) {
    var name = /[A-Z]/.test(text) ? null : /(?:^|[\s,;])([a-z]{3,8})(?=[\s,;]|$)/.exec(text), after = new RegExp('(?:' + LINES + ')\\s+$', 'i');
    return !name ? text : text.replace(/[a-z]+/g, function (w, at) {
      var known = w.split('').every(function (c) { return name[1].indexOf(c) >= 0; });
      return (known && (w.length > 1 || /^\s*=/.test(text.slice(at + 1)))) || after.test(text.slice(0, at)) ? w.toUpperCase() : w;
    });
  }

  // слова, з яких починається окреме речення
  var LINES = '(?:висот|медіан|бісектрис|діагонал|хорд|дотичн|січн|радіус|діаметр)[' + UA + ']*|(?:центральний|вписаний)кут|середн[' + UA + ']+\\s+ліні[' + UA + ']+';
  var WORDS = LINES + '|(?:впис|опис)ан[' + UA + ']+\\s+кол[оа]|(?:катет|гіпотенуз|основ|бічн|сторон)[' + UA + ']*|кут(?:ом)?|∠';

  // що на що замінити, по черзі; коми потім розділять речення
  var TIDY = [
    [/[△∆Δ]\s*/g, ''],
    [/(центральн|вписан)[а-яіїєґ]*\s+кут[а-яіїєґ]*/gi, function (all, w) { return w.toLowerCase() + 'ийкут'; }],      // одним словом: це не кут фігури
    [/(^|\s)[Дд]ано(?![а-яіїєґ])\s*:?/g, '$1'],
    [re('(V{1,3})\\s*[-–—]\\s*\\?|[Зз]най(?:ти|діть)\\s*:?\\s*(?:кут\\s+|сторону\\s+|∠)?(V{1,3})(?!V|=)', 'g'), ',$1$2=?'],
    [/(\d),(\d)/g, '$1.$2'],                                                              // десяткова кома
    [/(\d),\s+(?=\d)/g, '$1 і '],                                                            // «сторони 5, 7 і 8»
    [/\s+([\d.]+)\s*(?:на|[×xх])\s*([\d.]+)/g, ', сторони $1 і $2'],                                // «прямокутник 4 на 6»
    [/:(?=\s)|\.(?=\s|$)/g, ','],
    [re('(^|[^' + LETTERS + '=])(VV)\\s*[-–—]\\s*(' + LINES + ')', 'g'), '$1,$3 $2'],              // «AM — медіана»
    [/\s*=\s*|\s+дорівню(?:є|ють)\s+/g, '='],
    [re('((?:' + LINES + ')(?:\\s+[ву]\\s+точ[' + UA + ']+)?)\\s+(V{1,2}(?:=[^\\s,;]+)?)\\s+(?:і|й|та)\\s+(?=V{1,2}(?:[\\s,;=]|$))', 'gi'), '$1 $2,$1 '],   // «висоти AH і BK»
    [re('(^|[\\s,;])(V{1,3})\\s+(?=[\\d√])', 'g'), '$1$2='],                                        // «AB 5» — теж «AB=5»
    [/([\d)])\s*(см|дм|мм|м|°)(?=[\s,;]|$)/g, '$1'],
    [/([Бб]ічн[а-яіїєґ]*)\s+сторон[а-яіїєґ]*/g, '$1'],
    [re('(^|[^' + UA + '])(?:[Сс]торон|[Кк]атет)[' + UA + ']*\\s+(?=VV)', 'g'), '$1'],                // «сторона AB=5» — просто AB=5
    [re('[Пп]рями[йм]\\s+кут(?:ом)?\\s*(V)(?!V)', 'g'), ',$1=90'],
    [new RegExp('(?:\\s+(?:і|й|та))?(?:\\s+зі?)?\\s+(?=(?:' + WORDS + ')(?![' + UA + ']))', 'gi'), ','],
    [re('(V{3,}|=[^\\s,;=]+|кол[оа](?:\\s+V)?)\\s+(?=V{1,3}=|[a-z]=)', 'g'), '$1,'],                    // «ABC AB=5 BC=8» — теж окремі
    [/(^|[^а-яіїєґ])[Кк]ут(?:ом)?(?![а-яіїєґ])/g, '$1∠'],                                      // але не «трикутник»
    [/∠[,\s]*/g, '∠']
  ];

  function sentences(text) {
    return TIDY.reduce(function (s, x) { return s.replace(x[0], x[1]); }, text).split(/[,;\n]+/)
      .map(function (s) { return s.trim().replace(/^[А-ЯІЇЄҐ]/, function (c) { return c.toLowerCase(); }); })
      .filter(function (s) { return s && !/^(знай|обчисл|довед)/.test(s); });
  }

  /** Число з запису «5», «2sqrt(3)», «√2/2»; буква чи вираз із буквою — NaN. */
  function numberOf(s) {
    if (s == null || /[a-zа-яіїєґα-ω?]/i.test(String(s).replace(/sqrt|π|pi/gi, ''))) return NaN;
    var c = window.Plot.compile('0x+' + String(s).replace(',', '.'));
    return c.f ? c.f(1) : NaN;
  }

  /* ============================================================
     Які бувають фігури
     ============================================================ */

  /* pts — звичайний вигляд (y донизу), від нього й починаємо шукати;
     rules — що мусить справджуватись завжди (див. MISS); even — сторони, що
     завжди рівні: їм рисочки. Вершини — як у підручнику: у трикутнику A
     ліворуч унизу, B угорі; у чотирикутнику AD — основа. sh — та сама фігура
     в панелі дошки, word — як її назвати. */
  var AB_CD = ['par', 0, 1, 3, 2], BC_AD = ['par', 1, 2, 0, 3];
  var KINDS = [
    { re: /(рівнобічн|рівнобедрен)\S*\s+трапеці/i, word: 'рівнобічна трапеція', sh: 'trap', n: 4, pts: [[0, 0], [2, -4.4], [6.4, -4.4], [8.4, 0]], rules: [BC_AD, ['eq', 0, 1, 2, 3]], even: [0, 2] },
    { re: /прямокутн\S*\s+трапеці/i, word: 'прямокутна трапеція', sh: 'trap-right', n: 4, pts: [[0, 0], [0, -4.4], [5.2, -4.4], [8.4, 0]], rules: [BC_AD, ['ang', 0, 90]] },
    { re: /трапеці/i, word: 'трапеція', sh: 'trap-free', n: 4, pts: [[0, 0], [1.8, -4.4], [6, -4.4], [9, 0]], rules: [BC_AD] },
    { re: /рівносторонн|правильн\S*\s+трикутник/i, word: 'рівносторонній', sh: 'tri-eq', n: 3, pts: [[0, 0], [3, -5.2], [6, 0]], rules: [['eq', 0, 1, 1, 2], ['eq', 1, 2, 2, 0]], even: [0, 1, 2] },
    { re: /рівнобедрен/i, word: 'рівнобедрений', sh: 'tri-iso', n: 3, pts: [[0, 0], [3, -6], [6, 0]], rules: [['eq', 0, 1, 1, 2]], even: [0, 1] },
    { re: /прямокутн(?!ик)/i, word: 'прямокутний', sh: 'tri-right', n: 3, pts: [[0, -5], [7, 0], [0, 0]], rules: [['ang', 2, 90]] },
    { re: /трикутник/i, sh: 'tri-sca', n: 3, pts: [[0, 0], [3, -5.2], [8, 0]] },
    { re: /квадрат|правильн\S*\s+чотирикутник/i, word: 'квадрат', sh: 'square', n: 4, pts: [[0, 0], [0, -5], [5, -5], [5, 0]], rules: [['eq', 0, 1, 1, 2], AB_CD, BC_AD, ['ang', 0, 90]] },
    { re: /прямокутник/i, word: 'прямокутник', sh: 'rect', n: 4, pts: [[0, 0], [0, -4.4], [7.4, -4.4], [7.4, 0]], rules: [AB_CD, BC_AD, ['ang', 0, 90]] },
    { re: /паралелограм/i, word: 'паралелограм', sh: 'parallel', n: 4, pts: [[0, 0], [2.3, -4.6], [10, -4.6], [7.7, 0]], rules: [AB_CD, BC_AD] },
    { re: /ромб/i, word: 'ромб', sh: 'rhombus', n: 4, pts: [[0, 0], [2.6, -5], [8.2, -5], [5.6, 0]], rules: [['eq', 0, 1, 1, 2], ['eq', 1, 2, 2, 3], ['eq', 2, 3, 3, 0], AB_CD], even: [0, 1, 2, 3] },
    { re: /чотирикутник/i, sh: 'quad-free', n: 4, pts: [[0, 0], [1.2, -4.6], [7, -5.4], [8.6, 0]] }
  ];
  [['п’ятикутник', 'pent', 5], ['шестикутник', 'hex', 6], ['семикутник', 'hept', 7], ['восьмикутник', 'oct', 8]].forEach(function (x) {
    var word = x[0].replace('’', '.?'), n = x[2], rules = [];
    for (var i = 1; i < n; i++) rules.push(['eq', 0, 1, i, (i + 1) % n], ['same', 0, i]);
    KINDS.push({ re: new RegExp('правильн\\S*\\s+' + word, 'i'), word: 'правильний ' + x[0], sh: x[1], n: n, pts: regular(n), rules: rules },
      { re: new RegExp(word, 'i'), sh: x[1], n: n, pts: regular(n) });
  });

  /** Правильний n-кутник: перша й остання вершини — кінці нижньої сторони. */
  function regular(n) {
    var out = [];
    for (var i = 0; i < n; i++) { var a = (90 + 180 / n + 360 * i / n) * DEG; out.push([5 * Math.cos(a), 5 * Math.sin(a)]); }
    return out;
  }

  /** Та сама фігура, але рахуючи від іншої вершини: рівняння зсунуто на k. */
  function shift(rules, k, n) {
    return (rules || []).map(function (r) { return r.map(function (x, j) { return !j || (r[0] === 'ang' && j === 2) ? x : (x + k) % n; }); });
  }

  /* Прямий кут чи паралельні сторони на дошці вже десь є — отже, умова саме
     про них, а не про «завжди C» чи «завжди AD і BC». */
  function turnFor(kind, from) {
    var best = 0, least = Infinity;
    for (var k = 0; from && kind.rules && k < kind.n; k++) {
      var off = wrong(shift(kind.rules, k, kind.n), from, extent(from));
      if (off < least - 1e-9) { least = off; best = k; }
    }
    return best;
  }

  /* ============================================================
     Розвʼязати рівняння на вершини
     ============================================================ */

  function sub(p, q) { return [p[0] - q[0], p[1] - q[1]]; }
  function dist(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }
  function mid(p, q) { return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
  function extent(P) { return Math.max.apply(null, P.map(function (p) { return dist(p, P[0]); })); }

  /** Кут між променями v→a і v→b, радіани, від 0 до π. */
  function between(v, a, b) {
    var p = sub(a, v), q = sub(b, v);
    return Math.abs(Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]));
  }
  /** Кут фігури при вершині i, радіани. */
  function corner(P, i) { var n = P.length; return between(P[i], P[(i - 1 + n) % n], P[(i + 1) % n]); }

  /* Наскільки рівняння не справджується: 0 — справджується. Довжини — у
     частках size, щоб кути й довжини важили однаково. */
  var MISS = {
    len: function (P, r, size) { return (dist(P[r[1]], P[r[2]]) - r[3]) / size; },
    eq: function (P, r, size) { return (dist(P[r[1]], P[r[2]]) - dist(P[r[3]], P[r[4]])) / size; },
    ang: function (P, r) { return corner(P, r[1]) - r[2] * DEG; },
    ang3: function (P, r) { return between(P[r[2]], P[r[1]], P[r[3]]) - r[4] * DEG; },
    same: function (P, r) { return corner(P, r[1]) - corner(P, r[2]); },
    par: function (P, r) {
      var a = sub(P[r[2]], P[r[1]]), b = sub(P[r[4]], P[r[3]]);
      return (a[0] * b[1] - a[1] * b[0]) / ((Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])) || 1);
    },
    // від вершини r[3] до сторони r[1]–r[2]: до самої прямої, до середини, до основи бісектриси
    height: function (P, r, size) {
      var A = P[r[1]], a = sub(P[r[2]], A), v = sub(P[r[3]], A);
      return (Math.abs(a[0] * v[1] - a[1] * v[0]) / (Math.hypot(a[0], a[1]) || 1) - r[4]) / size;
    },
    median: function (P, r, size) { return (dist(P[r[3]], mid(P[r[1]], P[r[2]])) - r[4]) / size; },
    bisector: function (P, r, size) {
      var A = P[r[1]], B = P[r[2]], V = P[r[3]], t = dist(V, A) / ((dist(V, A) + dist(V, B)) || 1);
      return (dist(V, [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]) - r[4]) / size;
    }
  };
  function misses(rules, P, size) { return rules.map(function (r) { return MISS[r[0]](P, r, size); }); }
  function sumSq(f) { return f.reduce(function (s, e) { return s + e * e; }, 0); }
  function wrong(rules, P, size) { return Math.sqrt(sumSq(misses(rules, P, size))); }

  function pairs(x) { var out = []; for (var i = 0; i < x.length; i += 2) out.push([x[i], x[i + 1]]); return out; }

  /* Метод Левенберга — Марквардта: щоразу крок, що найдужче зменшує
     незбіги, але найменший із можливих — тож чого умова не торкається, те й
     лишається майже таким, як було. */
  function relax(P0, rules, size) {
    var x = [].concat.apply([], P0), lam = 1e-3;
    function all(v) { return misses(rules, pairs(v), size); }
    var f = all(x), err = sumSq(f);
    for (var it = 0; it < 120 && err > 1e-24; it++) {
      var M = normal(x, f, all, size), better = false;
      for (var tries = 0; tries < 12 && !better; tries++) {
        var step = gauss(M, lam), nx = x.map(function (v, k) { return v + step[k] * size; }), nf = all(nx), ne = sumSq(nf);
        if (ne < err) { x = nx; f = nf; err = ne; lam = Math.max(1e-12, lam / 8); better = true; } else lam *= 6;
      }
      if (!better) break;
    }
    return { pts: pairs(x), err: Math.sqrt(err) };
  }

  /** Рівняння на крок: JᵀJ | −Jᵀf, де J — як незбіги f міняються від зсуву кожної координати. */
  function normal(x, f, all, size) {
    var h = 1e-6 * size;
    var J = x.map(function (_, j) {
      var up = x.slice(), dn = x.slice();
      up[j] += h; dn[j] -= h;
      var fu = all(up), fd = all(dn);
      return f.map(function (_, i) { return (fu[i] - fd[i]) / (2 * h) * size; });
    });
    function dot(a, b) { return a.reduce(function (s, v, i) { return s + v * b[i]; }, 0); }
    return J.map(function (a) { return J.map(function (b) { return dot(a, b); }).concat(-dot(a, f)); });
  }

  /** Рядок із найбільшим числом у стовпці i — на місце i. */
  function pivot(A, i) {
    var p = i;
    for (var j = i + 1; j < A.length; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    var t = A[i]; A[i] = A[p]; A[p] = t;
  }

  function gauss(M, lam) {
    var n = M.length, A = M.map(function (r, i) { var c = r.slice(); c[i] += lam; return c; }), x = [], i, j, k;
    for (i = 0; i < n; i++) {
      pivot(A, i);
      for (j = i + 1; j < n && A[i][i]; j++) {
        var q = A[j][i] / A[i][i];
        for (k = i; q && k <= n; k++) A[j][k] -= q * A[i][k];
      }
    }
    for (i = n - 1; i >= 0; i--) {
      var s = A[i][n];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = A[i][i] ? s / A[i][i] : 0;
    }
    return x;
  }

  function area(P) {
    return P.reduce(function (s, p, i) { var q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  }
  function convex(P) {
    var n = P.length;
    return P.every(function (p, i) {
      var a = sub(p, P[(i - 1 + n) % n]), b = sub(P[(i + 1) % n], p);
      return a[0] * b[1] - a[1] * b[0] > 0;
    });
  }

  /** Вершини, що справджують усі рівняння, або null. */
  function solve(start, rules) {
    // починаємо в масштабі умови: AB = 500 — то й звичайна фігура така сама велика
    var known = rules.filter(function (r) { return r[0] === 'len'; }).map(function (r) { return r[3] / dist(start[r[1]], start[r[2]]); });
    known = known.concat(rules.filter(function (r) { return /height|median|bisector/.test(r[0]); }).map(function (r) { return r[4] / extent(start) * 1.6; }));
    var k = known.length ? known.reduce(function (a, b) { return a + b; }, 0) / known.length : 1;
    var P0 = start.map(function (p) { return [p[0] * k, p[1] * k]; }), size = extent(P0), bulge = convex(start);
    /* Від звичайної фігури дорога до розвʼязку є майже завжди. Якщо ні —
       пробуємо від пошкоджених по-різному: стисненої, розтягнутої, перекошеної. */
    var tries = [[1, 1, 0], [0.5, 1, 0], [1, 0.5, 0], [1.6, 0.6, 0], [1, 1, 0.6], [1, 1, -0.6], [0.6, 1.5, 0.3], [1.5, 1, -0.9]];
    for (var i = 0; i < tries.length; i++) {
      var t = tries[i], R = relax(P0.map(function (p) { return [p[0] * t[0] + p[1] * t[2], p[1] * t[1]]; }), rules, size);
      // справжня фігура: не сплющена, не вивернута, а опукла — опуклою й лишилась
      if (R.err < 1e-7 && area(R.pts) > size * size * 1e-4 && (!bulge || convex(R.pts))) return R.pts;
    }
    return null;
  }

  /* ---------- Як вона стоїть ---------- */

  function turn(P, a, around) {
    var c = Math.cos(a), s = Math.sin(a);
    function flat(v) { return Math.abs(v) < 1e-9 ? 0 : v; }
    return P.map(function (p) { var q = sub(p, around); return [flat(q[0] * c - q[1] * s), flat(q[0] * s + q[1] * c)]; });
  }
  function heading(P, i, j) { var d = sub(P[j], P[i]); return Math.atan2(d[1], d[0]); }

  /* Нову фігуру — як її малюють: прямий кут трикутника — катетами вгору й
     убік; рівнобедрений — на своїй основі; решта — на стороні між першою й
     останньою вершиною. */
  function stand(P, c) {
    var a = 0, b = P.length - 1;
    if (P.length === 3 && c.right >= 0) { a = c.right; b = (a + 2) % 3; }
    else if (P.length === 3 && c.apex >= 0) { a = (c.apex + 2) % 3; b = (c.apex + 1) % 3; }
    return turn(P, -heading(P, a, b), P[a]);
  }

  /** Перероблена не провертається: сторона, що стояла рівно, так і стоїть. */
  function keepTurn(P, was) {
    var n = P.length, best = 0, least = Infinity;
    was.forEach(function (p, i) {
      var off = Math.abs(Math.sin(2 * heading(was, i, (i + 1) % n)));
      if (off < least - 1e-9) { least = off; best = i; }
    });
    return turn(P, heading(was, best, (best + 1) % n) - heading(P, best, (best + 1) % n), P[0]);
  }

  /* ============================================================
     Речення → рівняння й підписи
     ============================================================ */

  /** Умова, що складається: R — сама відповідь (див. F.parse), rules — рівняння на вершини. */
  function Cond(names, kind) {
    this.names = names;
    this.n = names.length;
    this.kind = kind;
    this.rules = [];
    this.right = this.apex = -1;             // вершина прямого кута; вершина між рівними сторонами
    this.later = [];                         // «катети 3 і 4»: котрі це сторони, видно аж наприкінці
    this.R = { sh: kind.sh, names: names, sl: {}, ang: {}, tk: {}, cons: [], numbers: false, skip: [] };
  }

  var AND = /\s+(?:і|й|та)\s+/;
  var LINE_KIND = { 'вис': 'height', 'мед': 'median', 'біс': 'bisector', 'діа': 'diagonal' };

  Cond.prototype = {
    at: function (ch) { return ch ? this.names.indexOf(ch) : -1; },

    /** Сторона за двома вершинами: її номер; −1 — це діагональ. */
    side: function (a, b) { return (a + 1) % this.n === b ? a : (b + 1) % this.n === a ? b : -1; },

    /** «AB» → [0, 1]; null — таких вершин немає. */
    pair: function (s) {
      var a = this.at(s.charAt(0)), b = this.at(s.charAt(1));
      return a < 0 || b < 0 || a === b ? null : [a, b];
    },

    /** Відрізок між вершинами a й b дорівнює value: підпис — завжди, рівняння — якщо це число. */
    segment: function (a, b, value, implied) {
      var s = this.side(a, b), v = numberOf(value);
      if (v > 0 && !implied) { this.rules.push(['len', a, b, v]); this.R.numbers = true; }
      if (s >= 0) this.R.sl[s] = value;
      else if (this.n === 4) this.R.cons.push(value ? { k: 'diagonal', i: Math.min(a, b), sl: { 0: value } } : { k: 'diagonal', i: Math.min(a, b) });
    },

    /** «AB=BC=5» */
    lengths: function (parts) {
      var self = this, value = '', found = [], P0;
      for (var i = 0; i < parts.length; i++) {
        if (!re('^VV$').test(parts[i])) { value = parts[i]; continue; }
        var p = this.pair(parts[i]);
        if (!p) return 'Немає такої сторони: ' + parts[i];
        found.push(p);
      }
      P0 = found[0];
      found.forEach(function (p, k) {
        if (k) self.rules.push(['eq', P0[0], P0[1], p[0], p[1]]);
        if (value) self.segment(p[0], p[1], value, k > 0);
      });
      if (found.length > 1) this.equal(found.map(function (p) { return self.side(p[0], p[1]); }));
    },

    /** Рівні сторони — однаковими рисочками; у трикутнику вершина між двома рівними — ще й верх. */
    equal: function (sides) {
      var tk = this.R.tk, mark = 1 + Object.keys(tk).reduce(function (m, i) { return Math.max(m, tk[i]); }, 0);
      sides.forEach(function (s) { if (s >= 0) tk[s] = mark; });
      if (this.n === 3 && sides.length === 2) this.apex = (sides[0] + 1) % 3 === sides[1] ? sides[1] : sides[0];
    },

    /** «B» → кут при вершині B, «ABC» → той самий, трьома вершинами; null — такого немає. */
    corner: function (s) {
      var self = this, n = this.n, idx = s.replace('∠', '').split('').map(function (ch) { return self.at(ch); });
      if ((idx.length !== 1 && idx.length !== 3) || Math.min.apply(null, idx) < 0) return null;
      return idx.length === 3 ? idx : [(idx[0] + n - 1) % n, idx[0], (idx[0] + 1) % n];
    },

    /** «A=C=50», «ABC=70», «B=α» */
    angles: function (parts) {
      var self = this, value = '', who = [];
      parts.forEach(function (p) { var w = self.corner(p); if (w) who.push(w); else value = p; });
      if (!who.length || !this.corner(parts[0])) return 'Немає такого кута: ' + parts[0].replace('∠', '');
      var v = numberOf(value);
      who.forEach(function (w, k) {
        // кут між сторонами — чи між стороною й діагоналлю, тоді підписати на фігурі його ніде
        var own = self.side(w[0], w[1]) >= 0 && self.side(w[1], w[2]) >= 0;
        if (k) self.rules.push(['same', who[0][1], w[1]]);
        if (v > 0) self.rules.push(own ? ['ang', w[1], v] : ['ang3', w[0], w[1], w[2], v]);
        if (own && value) self.R.ang[w[1]] = value;
        if (own && v === 90) self.right = w[1];
      });
    },

    /** «висота BH=4», «медіана BM», «діагональ AC=d» */
    line: function (word, name, value) {
      var k = LINE_KIND[word.slice(0, 3)], n = this.n, i = name ? this.at(name.charAt(0)) : k === 'diagonal' ? 0 : 1;
      if (i < 0) return 'Немає вершини ' + name.charAt(0);
      if (k === 'diagonal') return this.diagonal(word, name, value, i);
      if (n > 4 || (n === 4 && k !== 'height')) return 'Такого тут не проведу: ' + word;
      this.cevian(k, i, name.charAt(1), value);
    },

    /** Висота, медіана чи бісектриса від вершини i; nm — літера основи, value — довжина, як сказано. */
    cevian: function (k, i, nm, value) {
      var c = { k: k, i: i }, v = numberOf(value), self = this, n = this.n;
      if (nm) c.nm = nm;
      if (value) c.sl = { 0: value };
      if (v > 0) this.R.numbers = true;
      this.R.cons.push(c);
      this.later.push(function (by) {
        var to = (i + 1) % 3;                                      // на сторону навпроти
        if (n === 4) to = c.to = ((i - by + 4) % 4 % 3 ? 3 + by : 1 + by) % 4;      // B і C — на AD, A і D — на BC
        if (v > 0) self.rules.push([k, to, (to + 1) % n, i, v]);
      });
    },

    diagonal: function (word, name, value, i) {
      var j = name ? this.at(name.charAt(1)) : 2, vals = value.split(AND), self = this, ways = [[i, j]];
      if (this.n !== 4 || j < 0 || Math.abs(i - j) !== 2) return 'Це не діагональ: ' + (name || word);
      if (!name && (vals[1] || /і$/.test(word))) ways.push([1, 3]);          // «діагоналі» — обидві
      ways.forEach(function (w, x) { self.segment(w[0], w[1], vals[x] || ''); });
    },

    /** Котрі сторони звуться катетами, основами… by — на скільки зсунуто фігуру (див. turnFor). */
    roles: function (by) {
      var r = this.right, t = this.apex, out = { 'сто': this.n === 3 ? [0, 1, 2] : [0, 1] };
      if (this.n === 3 && r >= 0) { out['кат'] = [r, (r + 2) % 3]; out['гіп'] = [(r + 1) % 3]; }
      if (this.n === 3 && t >= 0) { out['осн'] = [(t + 1) % 3]; out['біч'] = [(t + 2) % 3, t]; }
      if (/^trap/.test(this.kind.sh)) { out['осн'] = [(3 + by) % 4, (1 + by) % 4]; out['біч'] = [by % 4, (2 + by) % 4]; }
      return out;
    },

    /** «катети 3 і 4», «основа 6», «бічна сторона 5», «сторона 4» */
    role: function (word, rest, by) {
      var sides = this.roles(by)[word.slice(0, 3)], self = this, vals = rest.split(AND);
      if (!sides || vals.length > sides.length) return 'Не видно, котра це сторона: ' + word;
      if (/^осн/.test(word) && numberOf(vals[0]) < numberOf(vals[1])) vals.reverse();       // більша основа — нижня
      vals.forEach(function (v, i) { self.segment(sides[i], (sides[i] + 1) % self.n, v); });
    },

    /** Одне речення. Незрозуміле — у skip; рядок у відповідь — помилка в умові. */
    say: function (s) {
      for (var i = 0; i < SAY.length; i++) {
        var m = SAY[i][0].exec(s), said = m && SAY[i][1].call(this, m, s);
        if (m && said !== false) return said;
      }
      this.R.skip.push(s);
    },

    /* Чого числами не сказано: «прямокутний» — де прямий кут,
       «рівнобедрений» — які сторони рівні. */
    finish: function (by) {
      var kind = this.kind, n = this.n, names = this.names, told = Object.keys(this.R.tk).length;
      if (kind.sh === 'tri-right') { if (this.right < 0) this.angles([names[(2 + by) % 3], '90']); }
      else if (kind.sh === 'tri-iso' && !told) {
        var top = this.apex >= 0 ? this.apex : (1 + by) % 3;
        this.lengths([names[(top + 2) % 3] + names[top], names[top] + names[(top + 1) % 3]]);
      } else if (kind.sh !== 'tri-iso') {
        this.rules = shift(kind.rules, by, n).concat(this.rules);
        if (kind.even && !told) this.equal(kind.even.map(function (s) { return (s + by) % n; }));
      }
      return this.later.reduce(function (said, f) { return said || f(by); }, '');
    },

    /** Найчастіші помилки в умові — зрозумілими словами. */
    impossible: function () {
      if (this.n !== 3) return '';
      var angs = this.rules.filter(function (r) { return r[0] === 'ang'; }).map(function (r) { return r[2]; }), side = {};
      var sum = angs.reduce(function (a, b) { return a + b; }, 0);
      if (angs.length === 3 ? Math.abs(sum - 180) > 0.5 : sum >= 180) return 'Так не буває: сума кутів трикутника — 180°, а тут ' + sum + '°';
      this.rules.forEach(function (r) { if (r[0] === 'len') side[Math.min(r[1], r[2]) + '' + Math.max(r[1], r[2])] = r[3]; });
      var L = Object.keys(side).map(function (k) { return side[k]; }).sort(function (a, b) { return a - b; });
      if (L.length < 3 || L[0] + L[1] > L[2]) return '';
      function t(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
      return 'Такого трикутника немає: ' + t(L[0]) + ' + ' + t(L[1]) + (L[0] + L[1] < L[2] ? ' менше за ' : ' дорівнює ') + t(L[2]);
    }
  };

  /* Речення, які розуміємо: [вираз, що робити]. Повернувся рядок — це помилка
     в умові; false — це речення не про те, шукаємо далі. */
  var SAY = [
    ['^вписан', function () { this.R.cons.push({ k: 'incircle' }); }],
    ['^описан', function () { this.R.cons.push({ k: 'circum' }); }],
    ['^середн\\S*\\s+ліні\\S*\\s*(VV)?$', function (m) {
      if (this.n !== 3) return 'Середню лінію проводжу лише в трикутнику';
      this.R.cons.push(m[1] ? { k: 'midline', i: 2, nm: m[1].split('') } : { k: 'midline', i: 2 });
    }],
    ['^((?:висот|медіан|бісектрис|діагонал)[' + UA + ']*)\\s*(V{0,2})\\s*=?\\s*(.*)$', function (m) { return this.line(m[1], m[2], m[3]); }],
    ['^(основ|гіпотенуз)[' + UA + ']*\\s+(VV)(?:=(.+))?$', function (m) {
      var p = this.pair(m[2]);
      if (!p) return 'Немає такої сторони: ' + m[2];
      if (this.n === 3 && m[1] === 'основ') this.apex = 3 - p[0] - p[1];
      if (this.n === 3 && m[1] !== 'основ') this.angles([this.names[3 - p[0] - p[1]], '90']);
      if (m[3]) this.segment(p[0], p[1], m[3]);
    }],
    ['^((?:катет|гіпотенуз|основ|бічн|сторон)[' + UA + ']*)\\s*=?\\s*(.+)$', function (m) {
      var self = this;
      this.later.push(function (by) { return self.role(m[1], m[2], by); });
    }],
    ['^∠([\\d.]+)$', function (m) { return this.angles([this.names[0], m[1]]); }],
    ['^([a-z])=(.+)$', function (m) {                         // a — сторона навпроти A
      var i = this.at(m[1].toUpperCase());
      if (i < 0 || this.n !== 3) return false;
      this.segment((i + 1) % 3, (i + 2) % 3, m[2]);
    }],
    ['^VV=', function (m, s) { return this.lengths(s.split('=')); }],
    ['^∠?V{1,3}=', function (m, s) { return /^[SPR]=/.test(s) && this.at(s.charAt(0)) < 0 ? false : this.angles(s.split('=')); }]
  ].map(function (x) { return [re(x[0]), x[1]]; });

  /* ============================================================
     Умова → фігура
     ============================================================ */

  function bad(err) { return { err: err }; }

  /** Назва фігури: літери вершин, якого вона виду, і решта речень. */
  function naming(list) {
    var kind = null, names = null, rest = [], starts = new RegExp('^(?:' + WORDS + ')', 'i'), name = re('(?:^|\\s)(V{3,})(?=\\s|$)');
    list.forEach(function (s) {
      if (/=/.test(s) || starts.test(s)) { rest.push(s); return; }         // це вже про сторони й кути
      var k = !kind && KINDS.filter(function (x) { return x.re.test(s); })[0], m = !names && name.exec(s);
      if (m) names = m[1].split('');
      if (k) kind = k; else rest.push(m ? s.replace(m[1], '').trim() : s);
    });
    rest = rest.filter(Boolean);
    return { kind: kind, names: names || (kind ? 'ABCDEFGH'.slice(0, kind.n).split('') : guess(rest)), rest: rest };
  }

  /** Назви немає — вершини з самих сторін і кутів: AB=5, BC=6, A=40 чи a=5, b=6, C=60. */
  function guess(rest) {
    var seen = {}, some = re('^∠?(V{1,3}|[abc])=');
    rest.forEach(function (s) { ((some.exec(s) || [])[1] || '').toUpperCase().split('').forEach(function (c) { seen[c] = 1; }); });
    var names = Object.keys(seen);
    if (names.length === 2 && rest.length > 1) names.push(['C', 'B', 'A'].filter(function (c) { return !seen[c]; })[0]);
    return names.sort();
  }

  /** Що не так із назвою: скільки в ній вершин і чи стільки їх у такої фігури. */
  function misnamed(N) {
    var n = N.names.length, said = N.names.join('');
    if (n < 3) return 'Не видно фігури: почніть з назви — ABC чи «ромб ABCD»';
    if (n > 8) return 'Стільки вершин не креслю: ' + said;
    return N.kind && N.kind.n !== n ? 'Вершин мало б бути ' + N.kind.n + ', а в назві — ' + said : '';
  }

  /* Звідки починати й як поставити готове: нову — від звичайного вигляду; ту,
     що на дошці, — від її вершин. Дзеркальну рахуємо прямою й вертаємо, як була. */
  function startFrom(from, kind) {
    if (!from || from.length !== kind.n) return { pts: kind.pts, now: null, place: stand };
    var side = area(from) < 0 ? -1 : 1, was = flip(from);
    function flip(P) { return P.map(function (p) { return [p[0] * side, p[1]]; }); }
    return { pts: was, now: was, place: function (P) { return flip(keepTurn(P, was)); } };
  }

  function parseFigure(list, from) {
    var N = naming(list), said = misnamed(N);
    if (said) return bad(said);
    var kind = N.kind || KINDS.filter(function (k) { return k.n === N.names.length && !k.word; })[0];
    var S = startFrom(from, kind), c = new Cond(N.names, kind);
    said = N.rest.reduce(function (err, s) { return err || c.say(s); }, '') || c.finish(turnFor(kind, S.now)) || c.impossible();
    var pts = said ? null : solve(S.pts, c.rules);
    if (!pts) return bad(said || 'Так не буває: перевірте числа в умові');
    c.R.pts = S.place(pts, c);
    return c.R;
  }

  /* ---------- Коло ---------- */

  /* Де на колі перша, друга… лінія кожного виду (у хорди — її середина): друга хорда навпроти першої, радіуси — врізнобіч.
     Спільні літери зводить рушій (meetAtLetters). */
  var PLACES = { radius: [35, 155, 275, 95], diameter: [0, 60, 120, 30], chord: [270, 90, 0, 180], tangent: [60, 300, 180, 120],
    secant: [90, 270, 0, 180], central: [270, 90, 0, 180], inscang: [270, 90, 0, 180] };

  /** Лінія кола: радіус чи діаметр із числом задають і саме коло. «R=5» і «радіус OA» — про ту саму лінію:
      назва йде до безіменної, число — до першої; сказали двічі — чинне останнє. */
  function circleLine(R, k, name, value) {
    var like = R.cons.filter(function (x) { return x.k === k; }), v = numberOf(value), per = { radius: 1, diameter: 2 }[k];
    var c = per && like.filter(function (x) { return name ? !x.nm : value; })[0];
    if (!c) R.cons.push(c = { k: k, a1: PLACES[k][like.length % 4] });
    if (name) c.nm = name.length > 1 ? name.split('') : name;
    if (value) c.sl = { 0: value };
    if (v > 0 && per) { R.r = v / per; R.numbers = true; }
  }

  /** Кут у колі: AOB — від A до B, вершина O; ACB — вершина C, а назви кінців ідуть першими (так їх веде рушій). */
  function circleAngle(R, k, name, value) {
    var L = (name || '').split('');
    circleLine(R, k, name ? (k === 'central' ? [L[0], L[2]] : [L[0], L[2], L[1]]).join('') : '', value);
  }

  // дуга під лінією з двома кінцями, °: числа немає — 100
  var ARC = {
    chord: function (v, r) { return 2 * Math.asin(Math.min(1, v / (2 * r))) / DEG; },
    central: function (v) { return v; },
    inscang: function (v) { return 2 * v; }
  };
  function impossibleLine(c, v, r) {
    if (c.k === 'chord' && v > 2 * r) return 'Хорда ' + c.sl[0] + ' довша за діаметр';
    if (c.k === 'inscang' && v >= 180) return 'Вписаний кут менший за 180°';
    return c.k === 'central' && v >= 360 ? 'Центральний кут менший за 360°' : '';
  }

  var CIRCLE = [
    ['^кол[оа](?:\\s+(?:з\\s+центром\\s+)?(V))?$', function (R, m) { if (m[1]) R.names = [m[1]]; }],
    ['^([Rr])=(.+)$', function (R, m) { circleLine(R, 'radius', '', m[2]); }],
    ['^([Dd])=(.+)$', function (R, m) { circleLine(R, 'diameter', '', m[2]); }],
    ['^радіус[' + UA + ']*\\s*(V{0,2})\\s*=?\\s*(.*)$', function (R, m) { circleLine(R, 'radius', m[1].replace(R.names[0], ''), m[2]); }],
    ['^діаметр[' + UA + ']*\\s*(VV)?\\s*=?\\s*(.*)$', function (R, m) { circleLine(R, 'diameter', m[1], m[2]); }],
    ['^хорд[' + UA + ']*\\s*(VV)?\\s*=?\\s*(.*)$', function (R, m) { circleLine(R, 'chord', m[1], m[2]); }],
    ['^дотичн[' + UA + ']*(?:\\s+[ву]\\s+точ[' + UA + ']+)?\\s*(V)?$', function (R, m) { circleLine(R, 'tangent', m[1]); }],
    ['^січн[' + UA + ']*\\s*(VV)?$', function (R, m) { circleLine(R, 'secant', m[1]); }],
    ['^(центральний|вписаний)кут\\s*(VVV)?\\s*=?\\s*(.*)$', function (R, m) { circleAngle(R, m[1] === 'вписаний' ? 'inscang' : 'central', m[2], m[3]); }],
    ['^∠(VVV)=?(.*)$', function (R, m) { circleAngle(R, m[1].charAt(1) === R.names[0] ? 'central' : 'inscang', m[1], m[2]); }]
  ].map(function (x) { return [re(x[0]), x[1]]; });

  function parseCircle(list) {
    var R = { sh: 'circle', round: true, r: 5, names: ['O'], cons: [], numbers: false, skip: [] }, said = '';
    list.forEach(function (s) {
      var hit = CIRCLE.filter(function (x) { return x[0].test(s); })[0];
      if (hit) hit[1](R, hit[0].exec(s)); else R.skip.push(s);
    });
    R.cons.forEach(function (c) {
      if (c.k !== 'secant' && !ARC[c.k]) return;
      var v = numberOf(c.sl && c.sl[0]), half = v > 0 ? ARC[c.k](v, R.r) / 2 : 50;
      said = said || impossibleLine(c, v, R.r);
      c.a2 = c.a1 + half; c.a1 -= half;
    });
    return said ? bad(said) : R;
  }

  /**
   * Умова рядком → що креслити:
   * { sh, names, pts (в одиницях умови, y донизу) — або round і r, sl, ang, tk —
   * підписи сторін, кутів і рисочки, cons — побудови, numbers — чи є хоч одна
   * довжина, skip — речення, яких не зрозуміли } — або { err }.
   * o.from — вершини фігури, яку переробляємо: міняється лише те, про що умова.
   */
  F.parse = function (text, o) {
    var P = pack(raise(latin(String(text || '')))), list = sentences(P.text);
    var nums = /^\s*([\d.,]*\d)[,;]?\s+([\d.,]*\d)[,;]?\s+([\d.,]+)\s*$/.exec(P.text);
    if (nums) list = ['ABC', 'AB=' + nums[1], 'BC=' + nums[2], 'AC=' + nums[3]];
    if (!list.length) return bad('Напишіть умову: ABC, AB=5, BC=8, B=60');
    var R = list.some(function (s) { return /^кол[оа]/.test(s); }) ? parseCircle(list) : parseFigure(list, o && o.from);
    return JSON.parse(P.back(JSON.stringify(R)));
  };

  /* ============================================================
     Фігура → її умова
     ============================================================ */

  var LINE_WORD = { height: 'висота', median: 'медіана', bisector: 'бісектриса', diagonal: 'діагональ', midline: 'середня лінія',
    incircle: 'вписане коло', circum: 'описане коло', radius: 'радіус', diameter: 'діаметр', chord: 'хорда', tangent: 'дотична',
    secant: 'січна', central: 'центральний кут', inscang: 'вписаний кут' };

  /* Побудова літерами: висота — від своєї вершини, радіус — від центра, кут — вершиною посередині.
     nm — її власні літери (порожньо — без назви), N — вершини фігури чи центр, i — від котрої вершини. */
  function fromVertex(nm, N, i) { return N[i] + nm; }
  var CALL = {
    height: fromVertex, median: fromVertex, bisector: fromVertex,
    diagonal: function (nm, N, i) { return N[i % 2] + N[i % 2 + 2]; },
    radius: function (nm, N) { return nm && N[0] + nm; },
    central: function (nm, N) { return nm && nm.charAt(0) + N[0] + nm.slice(1); },
    inscang: function (nm) { return nm && nm.charAt(0) + nm.slice(2) + nm.charAt(1); }
  };
  function lettersOf(c, names) {
    var nm = [].concat(c.nm || []).join('');
    return CALL[c.k] ? CALL[c.k](nm, names, c.i || 0) : nm;
  }

  function sayable(c, names) {
    return LINE_WORD[c.k] && (c.k !== 'midline' || c.i === 2) && (c.k !== 'diagonal' || names.length === 4);
  }

  /** Побудова словами — «висота AH=4»; '' — такої умовою не скажеш (дуга, сектор…). */
  F.sayLine = function (c, names) {
    if (!sayable(c, names)) return '';
    var nm = lettersOf(c, names), v = c.sl && c.sl[0] ? '=' + c.sl[0] : '', short = v && !nm && { radius: 'R', diameter: 'd' }[c.k];
    return short ? short + v : LINE_WORD[c.k] + (nm ? ' ' + nm : '') + v;
  };

  /**
   * Яким словом назвати фігуру: лише якщо вона й справді така (вершину могли потягнути).
   * Чотирикутник — найточнішим: розтягнутий квадрат — «прямокутник», бо про прямі кути
   * й паралельні сторони в умові більше ніде не сказано.
   */
  function wordFor(f) {
    if (!f.pts) return null;
    var n = f.pts.length, P = area(f.pts) < 0 ? f.pts.map(function (p) { return [-p[0], p[1]]; }) : f.pts, best = null;
    KINDS.forEach(function (k) {
      if (!k.word || k.n !== n || (k.sh !== f.sh && n !== 4)) return;
      // що більше сказано — то точніше; паралельність важить удвічі: паралелограм точніший за рівнобічну трапецію
      var W = { k: k, by: turnFor(k, P), exact: k.sh === f.sh ? 99 : k.rules.concat(k.rules.filter(function (r) { return r[0] === 'par'; })).length };
      if ((!best || W.exact > best.exact) && wrong(shift(k.rules, W.by, n), P, extent(P)) < 2e-3) best = W;
    });
    return best;
  }

  /** Чи про рівність саме цих сторін уже каже назва — «рівнобедрений», «ромб». */
  function named(W, sides, n) {
    var even = (W && W.k.even) || [];
    return sides.length === even.length && sides.every(function (i) { return even.indexOf((i - W.by + n) % n) >= 0; });
  }

  /** Рівні сторони: «AB=BC», «AB=BC=5». done — сторони, про які вже все сказано. */
  function sayEqual(f, W, side, done) {
    var tk = f.tk || {}, sl = f.sl || {}, n = f.names.length, groups = {}, out = [];
    Object.keys(tk).forEach(function (i) { (groups[tk[i]] = groups[tk[i]] || []).push(Number(i)); });
    Object.keys(groups).forEach(function (g) {
      var G = groups[g], v = sl[G[0]], all = v && G.every(function (i) { return sl[i] === v; });
      if (G.length < 2 || (!all && named(W, G, n))) return;
      if (all) G.forEach(function (i) { done[i] = 1; });
      out.push(G.map(side).join('=') + (all ? '=' + v : ''));
    });
    return out;
  }

  /** Фігура { sh, names, pts, sl, ang, tk, cons } → рядок, який зрозуміє parse. */
  F.describe = function (f) {
    var names = f.names, n = names.length, sl = f.sl || {}, ang = f.ang || {}, done = {}, W = wordFor(f);
    function side(i) { return i === n - 1 ? names[0] + names[i] : names[i] + names[i + 1]; }
    var out = [f.round ? 'коло ' + names[0] : (W ? W.k.word + ' ' : '') + names.join('')].concat(sayEqual(f, W, side, done));
    Object.keys(sl).forEach(function (i) { if (!done[i]) out.push(side(Number(i)) + '=' + sl[i]); });
    Object.keys(ang).forEach(function (i) {
      var known = W && W.k.sh === 'tri-right' && ang[i] === '90' && Number(i) === (2 + W.by) % 3;
      if (!known) out.push(names[i] + '=' + ang[i]);
    });
    return out.concat((f.cons || []).map(function (c) { return F.sayLine(c, names); }).filter(Boolean)).join(', ');
  };

  window.Figures = F;
})();
