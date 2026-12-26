/* Множина чисел на прямій: проміжки й окремі точки.

   «x > 3», «3 < x», «(3; +∞)» і «$x\in(3;+\infty)$» — та сама множина, і суддя тренажера (trainer.js), перевірка
   розвʼязань (tools/trainer_check.js) та рисунки (tools/trainer_fig.js) мають бачити це однаково.

   Множина — { at, on, gap, v }: at — межі за зростанням, on[i] — чи належить сама межа, gap[i] — чи належить
   усе перед at[i] (останній — після всіх). Зайвих меж немає, тому рівні множини мають рівний запис.
   v — літера чи вираз, про який мова: у «16 < a + b < 20» — a + b; у проміжка — порожньо. */
(function () {
  'use strict';

  var S = {}, INF = Infinity;

  /* ---------- Множина ---------- */

  /** Менше, більше чи те саме (0) — з похибкою обчислень; нескінченність далека від кожного числа. */
  function order(x, y) { var d = x - y; return x === y || (isFinite(d) && Math.abs(d) <= 1e-11 * Math.max(1, Math.abs(x), Math.abs(y))) ? 0 : d; }
  function sorted(list) {
    return list.filter(isFinite).sort(function (a, b) { return a - b; }).filter(function (x, i, all) { return !i || order(x, all[i - 1]); });
  }
  /** Число всередині кожного з проміжків, на які пряму ділять межі: одне перед першою, …, одне після останньої. */
  function inner(at) { return at.length ? [at[0] - 1].concat(at.map(function (x, i) { return i + 1 < at.length ? (x + at[i + 1]) / 2 : x + 1; })) : [0]; }

  /** Множина, межі якої — серед edges, а has(x) каже, чи належить їй x. */
  S.of = function (edges, has, v) {
    var at = sorted(edges), on = at.map(has), gap = inner(at).map(has);
    function real(i) { return gap[i] !== on[i] || on[i] !== gap[i + 1]; }
    return { at: at.filter(function (_, i) { return real(i); }), on: on.filter(function (_, i) { return real(i); }), gap: gap.filter(function (_, i) { return !i || real(i - 1); }), v: v || '' };
  };
  S.has = function (A, x) {
    for (var i = 0; i < A.at.length; i++) {
      var d = order(x, A.at[i]);
      if (d <= 0) return d ? A.gap[i] : A.on[i];
    }
    return A.gap[A.at.length];
  };
  S.same = function (A, B) {
    return A.at.length === B.at.length && A.gap.join() === B.gap.join() && A.on.join() === B.on.join() &&
      A.at.every(function (x, i) { return Math.abs(x - B.at[i]) <= 1e-9 * Math.max(1, Math.abs(x)); });
  };
  S.all = function (A) { return !A.at.length && A.gap[0]; };
  S.none = function (A) { return !A.at.length && !A.gap[0]; };
  /** Числа, коли це лише окремі точки; є проміжок — null. */
  S.points = function (A) { return A.gap.some(Boolean) ? null : A.at.slice(); };

  /** Частини за зростанням: { a, b, ia, ib } — кінці й чи входять вони; окрема точка — a = b. */
  S.parts = function (A) {
    var out = [], from = A.gap[0] ? { a: -INF, ia: false } : null;
    A.at.concat(INF).forEach(function (x, i) {
      if (from) out.push({ a: from.a, ia: from.ia, b: x, ib: !!A.on[i] });
      else if (A.on[i] && !A.gap[i + 1]) out.push({ a: x, ia: true, b: x, ib: true });
      from = A.gap[i + 1] ? { a: x, ia: A.on[i] && !from } : null;
    });
    return out;
  };
  function num(x) { return Math.abs(x) === INF ? (x < 0 ? '−∞' : '+∞') : String(+x.toFixed(10)).replace('.', ',').replace('-', '−'); }
  /** Запис: (−∞; 1) ∪ {4}. */
  S.show = function (A) {
    return S.parts(A).map(function (p) { return p.a === p.b ? '{' + num(p.a) + '}' : (p.ia ? '[' : '(') + num(p.a) + '; ' + num(p.b) + (p.ib ? ']' : ')'); }).join(' ∪ ') || '∅';
  };

  /* ---------- Запис → множина ---------- */

  // знаки TeX і те, як їх набирають: «oo», «inf» і «беск» — нескінченність, «U» між дужками — обʼєднання
  var SIGNS = [[/\{,\}/g, '.'], [/\\(?:left|right)(?![a-z])|\\[,;! ]|\$/g, ' '], [/\\(?:varnothing|emptyset)(?![a-z])/g, '∅'], [/\\mathbb\s*\{?R\}?/g, 'ℝ'],
    [/\\cup(?![a-z])/g, '∪'], [/\\cap(?![a-z])/g, '∩'], [/\\in(?![a-z])/g, '∈'], [/\\pm(?![a-z])/g, '±'], [/\\([{}])/g, '$1'], [/[−–—]/g, '-'],
    [/\+?\s*(?:\\infty(?![a-z])|∞|(?:inf|беск|нескінч)[a-zа-яіїєґ]*)/gi, '∞'], [/(^|[-+(\[;\s])\+?[oо]{2}(?=[)\];\s]|$)/gi, '$1∞'], [/([)\]}])\s*[UuИ]\s*(?=[(\[{])/g, '$1∪']];
  function plain(s) { return SIGNS.reduce(function (t, r) { return t.replace(r[0], r[1]); }, String(s == null ? '' : s)).trim().replace(/\.$/, ''); }

  /** Поділити там, де re, але не в дужках. Дужки не сходяться — null. */
  function cut(s, re) {
    var out = [''], depth = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), m = !depth && re.exec(s.slice(i));
      if (m) { out.push(''); i += m[0].length - 1; continue; }
      depth += '([{'.indexOf(c) >= 0 ? 1 : ')]}'.indexOf(c) >= 0 ? -1 : 0;
      if (depth < 0) return null;
      out[out.length - 1] += c;
    }
    return depth ? null : out;
  }

  /** Числа запису: «±2» — двоє; літера чи порожньо — null. */
  function numbers(s) {
    var both = s.indexOf('±') < 0 ? [s] : [s.replace(/±/g, '+'), s.replace(/±/g, '-')], P = window.Plot;
    var out = both.map(function (t) { var e = P.expr(P.plainTex(t)); return e.f && !e.vars.length ? e.f({}) : NaN; });
    return out.every(isFinite) ? out : null;
  }
  function bound(s) { var t = s.replace(/\s/g, ''), n = /^-?∞$/.test(t) ? null : numbers(s); return n ? (n.length > 1 ? NaN : n[0]) : t === '∞' ? INF : t === '-∞' ? -INF : NaN; }

  /* Шматок запису — { e: межі, has, v }. */
  function dots(list) { return list && { e: list, has: function (x) { return list.some(function (p) { return !order(x, p); }); } }; }
  function between(a, b, ia, ib) {
    if (!(a < b) && !(a === b && ia && ib)) return null;                                     // і NaN — теж ні
    return { e: [a, b], has: function (x) { var l = order(x, a), r = order(x, b); return (l > 0 || (!l && ia)) && (r < 0 || (!r && ib)); } };
  }
  var REL = {
    '<': function (d) { return d < 0; }, '>': function (d) { return d > 0; }, '<=': function (d) { return d <= 0; }, '>=': function (d) { return d >= 0; },
    '=': function (d) { return !d; }, '!=': function (d) { return !!d; }
  }, FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=', '!=': '!=' };
  function side(op, vals) { return { e: vals, has: function (x) { return (op === '!=' ? vals.every : vals.some).call(vals, function (c) { return REL[op](order(x, c)); }); } }; }

  /** «2 ≤ x < 5», «x ≠ ±1»: літера чи вираз — з одного боку, числа — з решти. */
  function chain(s) {
    var P = window.Plot, R = P.parts(P.plainTex(s)), say = R.map(function (r) { return numbers(r.s); }), at = say.indexOf(null), v = at < 0 ? '' : R[at].s, E = P.expr(v), dir = R[1] && R[1].op.charAt(0);
    if (R.length < 2 || R.length > 3 || say.lastIndexOf(null) !== at || !E.f || !E.vars.length) return null;
    if (R.length === 3 && (at !== 1 || R[2].op.charAt(0) !== dir || !/[<>]/.test(dir))) return null;
    return Object.assign(meet(R.slice(1).map(function (r, i) { return i + 1 === at ? side(FLIP[r.op], say[i]) : side(r.op, say[i + 1]); })), { v: v.replace(/_\(?\d\)?$/, '').trim() });
  }
  var ATOM = [
    [/^(?:ℝ|R)$/, function () { return { e: [], has: function () { return true; } }; }],
    [/^∅$/, function () { return dots([]); }],
    [/^([(\[])([^;]+);([^;]+)([)\]])$/, function (m) { return between(bound(m[2]), bound(m[3]), m[1] === '[', m[4] === ']'); }],
    [/^\{(.*)\}$/, function (m) { return dots(each(cut(m[1], /^(?:;|,(?=\s))/), numbers, function (L) { return [].concat.apply([], L); })); }],
    [/[<>=≤≥≠⩽⩾]|\\(?:[lg]eq?|ne)/, function (m, s) { return chain(s); }],
    [/./, function (m, s) { return dots(numbers(s)); }]
  ];
  /** Прочитати кожен шматок; хоч один не прочитався — null. */
  function each(list, read, join) { var L = list && list.map(read); return L && L.every(Boolean) ? join(L) : null; }
  function atom(s) {
    var own = /^\s*([a-zа-яіїєґ](?:_?\{?\d\}?)?)\s*∈\s*(.+)$/i.exec(s), t = (own ? own[2] : s).trim(), k = ATOM.filter(function (a) { return a[0].test(t); })[0], A = k && k[1](k[0].exec(t), t);
    return A && own ? Object.assign(A, { v: own[1] }) : A;
  }

  /** Про одну й ту саму літеру; про різні — null. */
  function about(L, has) {
    var names = L.map(function (A) { return A.v; }).filter(Boolean);
    return names.some(function (n) { return n !== names[0]; }) ? null : { e: [].concat.apply([], L.map(function (A) { return A.e; })), v: names[0], has: has };
  }
  function meet(L) { return about(L, function (x) { return L.every(function (A) { return A.has(x); }); }); }
  function join(L) { return about(L, function (x) { return L.some(function (A) { return A.has(x); }); }); }
  /** Через кому чи «і»: разом. А «x < 1, x > 4» разом не буває — тоді це «або». */
  function listed(L) { var A = meet(L); return A && S.none(S.of(A.e, A.has)) ? join(L) : A; }
  function both(s) { return each(cut(s, /^∩/), atom, meet); }
  function some(s) { return each(cut(s, /^(?:;|,(?=\s)|\s(?:і|й|та|и|and)(?=\s))/), both, listed); }

  var EVERY = /^(?:([a-zа-я])\s*-\s*)?(?:будь-?\s?як|усі|всі|довільн)[а-яіїєґ]*(?:\s+дійсн[а-яіїєґ]*)?(?:\s+(?:числ|значенн)[а-яіїєґ]*)?(?:\s*,?\s*(?:о?крім|без)\s+(.+))?$/i;
  /** «Будь-яке число, крім 0 і 2». */
  function except(m) {
    var out = m[2] ? some(m[2]) : dots([]);
    return out && { e: out.e, v: m[1] || out.v, has: function (x) { return !out.has(x); } };
  }

  /** Запис → множина; не множина чисел — null. */
  S.read = function (s) {
    var t = plain(s), m = EVERY.exec(t), none = /^[^,;]*(?:нема|не має|порожн)[^,;]*$/i.test(t);
    if (!t || (!m && !none && /[а-яіїєґ]{2}/i.test(t.replace(/\s(?:або|или|та)(?=\s)/gi, ' ')))) return null;
    var A = none ? dots([]) : m ? except(m) : each(cut(t, /^(?:∪|\s(?:або|или|or)(?=\s))/), some, join);
    return A ? S.of(A.e, A.has, A.v) : null;
  };

  window.Spans = S;
})();
