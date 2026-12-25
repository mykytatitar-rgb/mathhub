/* Рівняння, нерівності й системи з двома літерами: ОДЗ, спрощення, вираження параметра.

   23.12.26, під задачею з параметром (система, логарифм за основою |x|): «щоб можна було малювати графіки таких
   завдань, з урахуванням ОДЗ і так далі».

   Рядок розбираємо раз (Relation.read) — на умови. Умова — { op, a, b }: a op b, де a і b — дерева Plot.
     dom  — ОДЗ: що вимагають дроби, корені, логарифми й степені, хоч що скаже саме рівняння;
     rel  — самі нерівності рядка;
     alts — рівняння, спрощене так, як на уроці: дріб = 0 → чисельник = 0, log u = log v → u = v, √u = v → u = v².
            На ОДЗ воно рівносильне; решту вимог (v ≥ 0) несе need. Кілька — це «або».
   Малює й рахує за цими умовами locus.js. */
(function () {
  'use strict';

  var R = {};
  var ZERO = { op: 'num', v: 0 }, ONE = { op: 'num', v: 1 }, E = { op: 'num', v: Math.E, s: 'e' };

  /* ---------- Дерева: числа й прості перетворення ---------- */

  function kids(n) { return [n.a, n.b].filter(Boolean); }
  function lettered(n) { return n.op === 'x' || n.op === 'v' || kids(n).some(lettered); }
  /** Число, якщо у виразі немає літер, інакше null. */
  function value(n) { return lettered(n) ? null : Plot.code(n)({}); }
  function is(n, v) { return value(n) === v; }
  function same(a, b) { return Plot.show(a) === Plot.show(b); }
  function fn(name, a) { return { op: 'fn', v: name, a: a }; }
  function pow(a, b) { return { op: '^', a: a, b: b }; }

  /** Число — деревом, яке гарно записати: −2, 3/4; інакше десяткове. */
  function tree(v) {
    if (v < 0) return { op: 'neg', a: tree(-v) };
    for (var d = 1; d <= 60; d++) {
      var n = Math.round(v * d);
      if (Math.abs(v * d - n) < 1e-9) return d === 1 ? { op: 'num', v: n } : { op: '/', a: { op: 'num', v: n }, b: { op: 'num', v: d } };
    }
    return { op: 'num', v: v };
  }

  function neg(a) {
    if (!lettered(a)) return tree(-value(a));
    return a.op === 'neg' ? a.a : a.op === '-' ? { op: '-', a: a.b, b: a.a } : { op: 'neg', a: a };
  }
  /** a + b без зайвого: нулів, «+ −», двох чисел поруч. */
  function add(a, b) {
    var k = value(b), t = tail(a);
    if (k === 0) return a;
    if (is(a, 0)) return b;
    if (k !== null && t) return add(t.a, tree(t.k + k));
    if (same(a, b)) return mul(tree(2), a);
    return without(a, b, -1) || (b.op === 'neg' ? { op: '-', a: a, b: b.a } : { op: '+', a: a, b: b });
  }
  /** Сума n без доданка s·t: (x² + 1) без x² — це 1. Немає такого — null. */
  function without(n, t, s) {
    if (same(n, t)) return s > 0 ? ZERO : null;
    if (!isSum(n)) return null;
    var plus = n.op === '+', join = plus ? add : sub, l = without(n.a, t, s), r = l || without(n.b, t, plus ? s : -s);
    return l ? join(l, n.b) : r && join(n.a, r);
  }
  /** Число на кінці суми: x − 1 → { a: x, k: −1 }. */
  function tail(n) {
    if (!lettered(n)) return { a: ZERO, k: value(n) };
    var k = isSum(n) ? value(n.b) : null;
    return k === null ? null : { a: n.a, k: n.op === '-' ? -k : k };
  }
  function sub(a, b) {
    if (!lettered(b) || is(a, 0) || b.op === 'neg') return add(a, neg(b));
    if (isSum(b)) return (b.op === '+' ? sub : add)(sub(a, b.a), b.b);
    return without(a, b, 1) || (a.op === 'neg' ? neg(add(a.a, b)) : { op: '-', a: a, b: b });
  }
  /** a·b: мінус — наперед, нуль поглинає, одиниця зникає. */
  function mul(a, b) {
    if (is(a, 0) || is(b, 0)) return ZERO;
    if (a.op === 'neg') return neg(mul(a.a, b));
    if (b.op === 'neg') return neg(mul(a, b.a));
    if (is(a, 1) || is(b, 1)) return is(a, 1) ? b : a;
    return same(a, b) ? pow(a, tree(2)) : { op: '*', a: a, b: b };
  }
  function div(a, b) { return is(b, 1) ? a : { op: '/', a: a, b: b }; }

  /* ---------- Умови ---------- */

  var FLIP = { '=': '=', '!=': '!=', '<': '>', '<=': '>=', '>': '<', '>=': '<=' };
  var TRUE = {
    '=': function (d) { return d === 0; }, '!=': function (d) { return d !== 0; }, '<': function (d) { return d < 0; },
    '<=': function (d) { return d <= 0; }, '>': function (d) { return d > 0; }, '>=': function (d) { return d >= 0; }
  };
  var NEVER = { never: true, a: ONE, op: '=', b: ZERO };          // «1 = 0»: такого не буває

  function cond(a, op, b) { return { a: a, op: op, b: b || ZERO }; }

  /** Чого вимагає функція від свого аргументу u. */
  function positive(u) { return [cond(u, '>')]; }
  function cosine(u) { return [cond(fn('cos', u), '!=')]; }
  function sine(u) { return [cond(fn('sin', u), '!=')]; }
  function unit(u) { return [cond(fn('abs', u), '<=', ONE)]; }
  var LOGS = { ln: E, lg: tree(10), log: tree(10), log10: tree(10), log2: tree(2), log3: tree(3) };
  var NEED = {
    sqrt: function (u) { return [cond(u, '>=')]; }, tan: cosine, tg: cosine, ctg: sine, cot: sine, sec: cosine, cosec: sine, csc: sine,
    asin: unit, acos: unit, arcsin: unit, arccos: unit
  };
  Object.keys(LOGS).forEach(function (k) { NEED[k] = positive; });

  /** Степінь: цілий від'ємний — основа не нуль; дробовий — не від'ємна; з літерою — додатна. */
  function powerNeeds(n) {
    var k = value(n.b);
    if (k === null) return [cond(n.a, '>')];
    if (k === Math.round(k)) return k < 0 ? [cond(n.a, '!=')] : [];
    return [cond(n.a, k > 0 ? '>=' : '>')];
  }

  /** Усе, без чого вираз не має змісту, — у тому порядку, як це читають. */
  function needs(n) {
    var deep = n.op === 'log' ? needs(n.b) : kids(n).reduce(function (all, k) { return all.concat(needs(k)); }, []);
    if (n.op === '/') return deep.concat(cond(n.b, '!='));
    if (n.op === '^') return deep.concat(powerNeeds(n));
    if (n.op === 'log') return deep.concat(cond(n.b, '>'), needs(n.a), cond(n.a, '>'), cond(n.a, '!=', ONE));
    return deep.concat(n.op === 'fn' && NEED[n.v] ? NEED[n.v](n.a) : []);
  }

  /** Перенести число праворуч: 2x − 1 > 0 → 2x > 1 → x > 1/2. Далі нікуди — null. */
  function moved(c) {
    var k = value(c.b), l = value(c.a.a || ZERO), r = c.a.b ? value(c.a.b) : null;
    var STEP = {
      neg: function () { return cond(c.a.a, FLIP[c.op], tree(-k)); },
      '+': function () { return r !== null ? cond(c.a.a, c.op, tree(k - r)) : l !== null && cond(c.a.b, c.op, tree(k - l)); },
      '-': function () { return r !== null ? cond(c.a.a, c.op, tree(k + r)) : l !== null && cond(c.a.b, FLIP[c.op], tree(l - k)); },
      '*': function () { return l && cond(c.a.b, l < 0 ? FLIP[c.op] : c.op, tree(k / l)); },
      '/': function () { return r && cond(c.a.a, r < 0 ? FLIP[c.op] : c.op, tree(k * r)); }
    };
    return (k !== null && lettered(c.a) && STEP[c.a.op] && STEP[c.a.op]()) || null;
  }
  /** Умова на саму літеру (чи модуль, квадрат), якщо до неї можна дійти; інакше — як було. */
  function isolate(c) {
    for (var t = c, next; (next = moved(t));) t = next;
    return isLetter(t.a) || isAbs(t.a) || (isEven(t.a) && c.op === '!=') || (value(c.b) === 0 && value(t.b) === 0) ? t : c;
  }

  function isSum(n) { return n.op === '+' || n.op === '-'; }
  function isLetter(n) { return n.op === 'x' || n.op === 'v'; }
  function isAbs(n) { return n.op === 'fn' && n.v === 'abs'; }
  function whole(n) { var k = value(n); return n && k !== null && k === Math.round(k) ? k : null; }
  function isEven(n) { var k = n.op === '^' ? whole(n.b) : null; return k !== null && k > 0 && k % 2 === 0; }
  function isOdd(n) { var k = n.op === '^' ? whole(n.b) : null; return k !== null && k > 0 && k % 2 === 1; }
  function isRoot(n, name) { return n.op === 'fn' && n.v === name; }
  /** Показникова з додатною основою: завжди більша за нуль. */
  function isExp(n) { return isPower(n) || isRoot(n, 'exp'); }
  function isPower(n) { return n.op === '^' && value(n.a) > 0; }
  /** Нуль — рівно тоді, коли нуль усередині: дріб, −a, степінь, модуль, корінь. */
  function zeroInside(u) { return u.op === 'fn' ? /^(abs|sqrt|cbrt)$/.test(u.v) : /^(\/|neg|\^)$/.test(u.op); }
  function logOf(n) {
    if (n.op === 'log') return { base: n.a, u: n.b };
    return n.op === 'fn' && LOGS[n.v] ? { base: LOGS[n.v], u: n.a } : null;
  }

  /* Умова «проти нуля» → простіші. Нема чого спрощувати — null. */
  var AGAINST_ZERO = {
    '!=': function (u) {
      if (isExp(u)) return [];
      if (u.op === '*') return [cond(u.a, '!='), cond(u.b, '!=')];
      if (zeroInside(u)) return [cond(u.a, '!=')];
      if (logOf(u)) return [cond(logOf(u).u, '!=', ONE)];
      return u.op === '-' && isLetter(u.a) ? [cond(u.a, '!=', u.b)] : null;
    },
    '>': function (u) {
      if (share(u)) return share(u);
      if (isAbs(u) || isEven(u)) return [cond(u.a, '!=')];
      if (isRoot(u, 'sqrt') || isRoot(u, 'cbrt') || isOdd(u)) return [cond(u.a, '>')];
      return isExp(u) ? [] : null;
    },
    '>=': function (u) {
      if (share(u)) return share(u);
      if (isAbs(u) || isEven(u) || isRoot(u, 'sqrt') || isExp(u)) return [];
      return isRoot(u, 'cbrt') || isOdd(u) ? [cond(u.a, '>=')] : null;
    }
  };

  /** 4/x > 0 чи 4/x ≥ 0 (де x ≠ 0 вже сказано) → x > 0. */
  function share(u) { var k = u.op === '/' && value(u.a); return k ? [cond(u.b, k > 0 ? '>' : '<')] : null; }

  /** |u| ≠ c → u ≠ c, u ≠ −c; u² ≠ c → те саме з √c. */
  function plusMinus(c) {
    var k = value(c.b), sq = isEven(c.a) && whole(c.a.b) === 2;
    if (c.op !== '!=' || !k || !(isAbs(c.a) || sq)) return null;
    if (k < 0) return [];
    var r = Math.sqrt(k), by = !sq ? c.b : Math.abs(r - Math.round(r * 60) / 60) < 1e-9 ? tree(r) : fn('sqrt', c.b);
    return [cond(c.a.a, '!=', by), cond(c.a.a, '!=', neg2(by))];
  }
  function neg2(n) { return n.op === 'fn' ? { op: 'neg', a: n } : neg(n); }

  function simpler(c) {
    if (c.never) return [c];
    if (!lettered(c.a) && !lettered(c.b)) return TRUE[c.op](value(c.a) - value(c.b)) ? [] : [NEVER];
    var t = isolate(c), parts = (value(t.b) === 0 && AGAINST_ZERO[t.op] && AGAINST_ZERO[t.op](t.a)) || plusMinus(t);
    return parts ? all(parts) : [t];
  }
  function all(list) { return list.reduce(function (out, c) { return out.concat(simpler(c)); }, []); }

  /* Кілька умов на одне й те саме: x ≥ 0 і x ≠ 0 — це x > 0; x > 0 і x ≥ 2 — це x ≥ 2. */
  function tidy(list) {
    return list.reduce(function (out, c) {
      for (var i = 0; i < out.length; i++) {
        var one = merged(out[i], c);
        if (one) return tidy(out.slice(0, i).concat(one, out.slice(i + 1)));          // нова, сильніша, може поглинути ще когось
      }
      return out.concat(c);
    }, []);
  }
  /** Одна умова замість двох, якщо так можна. */
  function merged(c, d) {
    if (!same(c.a, d.a)) return null;
    if (same(c.b, d.b)) return both(c, d);
    var p = value(c.b), q = value(d.b);
    if (p === null || q === null) return null;
    if (c.op === '=' && d.op === '=') return NEVER;
    return implies(c, p, d, q) ? c : implies(d, q, c, p) ? d : null;
  }
  var ALLOW = { '<': '-', '<=': '-0', '>': '+', '>=': '0+', '=': '0', '!=': '-+' };        // які знаки різниці підходять
  /** Межа та сама: лишаються знаки, що підходять обом. Лише «дорівнює» — хай буде двома: область такою умовою не обріжеш. */
  function both(c, d) {
    var left = ALLOW[c.op].split('').filter(function (s) { return ALLOW[d.op].indexOf(s) >= 0; }).join('');
    var op = Object.keys(ALLOW).filter(function (k) { return ALLOW[k] === left; })[0];
    return !op ? NEVER : op === '=' && c.op !== '=' ? null : cond(c.a, op, c.b);
  }
  /** Чи з «t c.op p» випливає «t d.op q» (p ≠ q). */
  function implies(c, p, d, q) {
    var way = c.op.charAt(0), past = way === '>' ? p > q : way === '<' && p < q;
    return past && (d.op === '!=' || d.op.charAt(0) === way);
  }

  /* ---------- Рівняння ---------- */

  function alt(a, b, need) { return { a: a, b: b, need: need }; }

  /* a = 0 — за видом дерева. */
  var FROM_ZERO = {
    '*': function (a, need) { return [a.a, a.b].reduce(function (out, f) { return out.concat(reduce(f, ZERO, need)); }, []); },
    '-': function (a, need) { return reduce(a.a, a.b, need); },
    '+': function (a, need) { return value(a.b) !== null ? reduce(a.a, tree(-value(a.b)), need) : null; }
  };
  function fromZero(a, need) {
    var L = logOf(a);
    if (FROM_ZERO[a.op]) return FROM_ZERO[a.op](a, need);
    if (L) return reduce(L.u, ONE, need);
    return zeroInside(a) ? reduce(a.a, ZERO, need) : null;
  }

  /** f(u) = f(v) → u = v для взаємно однозначних: логарифмів з однією основою, коренів, показникових. */
  function sameFn(a, b, need) {
    var A = logOf(a), B = logOf(b);
    if (A && B && same(A.base, B.base)) return reduce(A.u, B.u, need);
    if (['sqrt', 'cbrt', 'exp'].some(function (f) { return isRoot(a, f) && isRoot(b, f); })) return reduce(a.a, b.a, need);
    return isPower(a) && isPower(b) && same(a.a, b.a) ? reduce(a.b, b.b, need) : null;
  }

  /** u² = v² чи |u| = |v| → u = v або u = −v. */
  function plusOrMinus(a, b, need) {
    var twins = (isEven(a) && isEven(b) && same(a.b, b.b)) || (isAbs(a) && isAbs(b));
    return twins ? reduce(a.a, b.a, need).concat(reduce(a.a, neg2(b.a), need)) : null;
  }

  /** a = b, коли a — корінь, модуль, дріб чи логарифм: знімаємо його. */
  function undone(a, b, need) {
    if (isAbs(a)) return value(b) < 0 ? [] : reduce(a.a, b, need.concat(cond(b, '>='))).concat(reduce(a.a, neg2(b), need.concat(cond(b, '>='))));
    if (isRoot(a, 'sqrt')) return value(b) < 0 ? [] : reduce(a.a, value(b) !== null ? tree(value(b) * value(b)) : pow(b, tree(2)), need.concat(cond(b, '>=')));
    if (a.op === '/') return reduce(a.a, mul(b, a.b), need);
    var L = logOf(a);
    return L ? reduce(L.u, is(b, 1) ? L.base : pow(L.base, b), need) : null;
  }

  /** Сума й різниця логарифмів з однією основою — один логарифм: { base, u, v } — це log(u/v); число поруч — теж. Не так — null. */
  function oneLog(n) {
    var L = logOf(n);
    if (L) return { base: L.base, u: L.u, v: ONE };
    if (!isSum(n)) return null;
    var A = oneLog(n.a), B = oneLog(n.b) || asLog(n.b, A);
    A = A || asLog(n.a, B);
    if (!A || !B || !same(A.base, B.base)) return null;
    return n.op === '+' ? { base: A.base, u: mul(A.u, B.u), v: mul(A.v, B.v) } : { base: A.base, u: mul(A.u, B.v), v: mul(A.v, B.u) };
  }
  /** Число поруч із логарифмом L — теж логарифм: 1 = log₂ 2. */
  function asLog(n, L) { return L && value(n) !== null ? { base: L.base, u: power(L.base, value(n)), v: ONE } : null; }
  function power(base, k) { return k === 1 ? base : lettered(base) || base === E ? pow(base, tree(k)) : tree(Math.pow(value(base), k)); }
  function gathered(n) {
    var L = isSum(n) && oneLog(n);
    return L ? { op: 'log', a: L.base, b: div(L.u, L.v) } : null;
  }

  function reduce(a, b, need) {
    if (is(a, 0) && lettered(b)) return reduce(b, a, need);
    return settled(a, b, need) || simplified(a, b, need) || [lettered(a) ? alt(a, b, need) : alt(b, a, need)];
  }
  /** Уже ясно без спрощень: те саме з обох боків — будь-яке число, різні числа — жодного. Інакше null. */
  function settled(a, b, need) {
    var numbers = !lettered(a) && !lettered(b);
    if (same(a, b) || (numbers && Math.abs(value(a) - value(b)) < 1e-12)) return [alt(ZERO, ZERO, need)];
    return numbers ? [] : null;
  }
  function simplified(a, b, need) {
    var A = gathered(a), B = gathered(b);
    if (A || B) return reduce(A || a, B || b, need);
    return is(b, 0) ? fromZero(a, need) : opened(a, b, need);
  }
  function opened(a, b, need) {
    return sameFn(a, b, need) || plusOrMinus(a, b, need) || undone(a, b, need) || undone(b, a, need);
  }

  /** Рівняння, спрощене для креслення. Уже розвʼязане відносно літери («a = √x») — це функція, її лишаємо як є. */
  function simplest(a, b) {
    return (lone(a, b) ? [alt(a, b, [])] : lone(b, a) ? [alt(b, a, [])] : reduce(a, b, [])).map(told);
  }
  function lone(a, b) { return a.op === 'v' && !has(b, a.v); }

  /* ---------- Параметр через решту ---------- */

  /* Дії з многочленами [c₀, c₁, c₂] від p; null — вийшло щось інше: p у знаменнику, під коренем, у кубі. */
  function each(A, B, f) { return A.map(function (c, i) { return f(c, B[i]); }); }
  function times(A, B) {
    var c = [ZERO, ZERO, ZERO, ZERO, ZERO];
    A.forEach(function (a, i) { B.forEach(function (b, j) { c[i + j] = add(c[i + j], mul(a, b)); }); });
    return is(c[3], 0) && is(c[4], 0) ? c.slice(0, 3) : null;
  }
  var POLY = {
    neg: function (A) { return A.map(neg); },
    '+': function (A, B) { return each(A, B, add); },
    '-': function (A, B) { return each(A, B, sub); },
    '*': times,
    '/': function (A, B) { return is(B[1], 0) && is(B[2], 0) ? A.map(function (c) { return is(c, 0) ? c : div(c, B[0]); }) : null; },
    '^': function (A, B, n) { return whole(n.b) === 2 ? times(A, A) : null; }
  };
  /** Дерево — многочленом від p: [c₀, c₁, c₂], де в c літери p вже немає. Інакше null. */
  function poly(n, p) {
    if (isIt(n, p)) return [ZERO, ONE, ZERO];
    if (!has(n, p)) return [n, ZERO, ZERO];
    var parts = POLY[n.op] ? kids(n).map(function (k) { return poly(k, p); }) : [null];
    return parts.every(Boolean) ? POLY[n.op](parts[0], parts[1], n) : null;
  }
  function isIt(n, p) { return n.op === 'x' ? p === 'x' : n.op === 'v' && n.v === p; }
  function has(n, p) { return isIt(n, p) || kids(n).some(function (k) { return has(k, p); }); }

  /** Обидва боки рівняння многочленами від p, або null. */
  function halves(q, p) {
    var A = poly(q.a, p), B = poly(q.b, p);
    return A && B ? [A, B] : null;
  }
  /** Рівняння → { k, m }: k·p = m, коли p входить лише в першому степені. Без p узагалі k — нуль. Інакше null. */
  function alone(q, p) {
    var H = halves(q, p);
    if (!H || !is(sub(H[0][2], H[1][2]), 0)) return null;
    function side(A, B) { return { k: sub(A[1], B[1]), m: sub(B[0], A[0]) }; }
    var A = H[0], B = H[1];
    if (is(A[1], 0)) { A = H[1]; B = H[0]; }
    var E = side(A, B);
    return Plot.show(E.k).charAt(0) === '−' ? side(B, A) : E;             // −1 − x зліва — це 1 + x справа
  }

  /* p стоїть у рівнянні раз — дістаємо його, знімаючи дію за дією: √a + √x = 2 → √a = 2 − √x → a = (2 − √x)².
     OUT[дія](n, T, чи p праворуч) → [[що лишилося зліва, що праворуч, умова]] — «або»; null — так не дістати.
     Ділимо на те, що буває нулем, — додаємо і цей випадок: x·a³ = T — це a³ = T/x або x = 0, якщо й T = 0 (тоді a будь-яке). */
  function or(k, T, v) { return [k, ZERO, needs(T).concat(cond(T, '=', v))]; }
  var OUT = {
    neg: function (n, T) { return [[n.a, neg(T)]]; },
    '+': function (n, T, right) { return [right ? [n.b, sub(T, n.a)] : [n.a, sub(T, n.b)]]; },
    '-': function (n, T, right) { return [right ? [n.b, sub(n.a, T)] : [n.a, add(T, n.b)]]; },
    '*': function (n, T, right) { var k = right ? n.a : n.b; return [[right ? n.b : n.a, div(T, k)], or(k, T)]; },
    '/': function (n, T, right) { return right ? [[n.b, div(n.a, T)], or(n.a, T)] : [[n.a, mul(T, n.b)]]; },
    '^': function (n, T, right) { return right ? [[n.b, { op: 'log', a: n.a, b: T }]] : value(n.b) === null ? rooted(n.a, T, n.b) : unpowered(n, T, value(n.b)); },
    log: function (n, T, right) { return right ? [[n.b, pow(n.a, T)]] : rooted(n.a, n.b, T); },
    fn: function (n, T) {
      if (n.v === 'sqrt') return [[n.a, pow(T, tree(2)), cond(T, '>=')]];
      if (n.v === 'cbrt') return [[n.a, pow(T, tree(3))]];
      if (n.v === 'exp') return [[n.a, fn('ln', T)]];
      return LOGS[n.v] ? [[n.a, pow(LOGS[n.v], T)]] : null;
    }
  };
  /** u^k = T, де k — з літерою: u = T^(1/k) або k = 0, якщо T = 1. */
  function rooted(u, T, k) { return [[u, pow(T, div(ONE, k))], or(k, T, ONE)]; }
  /** u^k = T, де k — число: непарний степінь — один корінь, парний — два. */
  function unpowered(n, T, k) {
    var r = k === 2 ? fn('sqrt', T) : pow(T, tree(1 / k));
    if (k === 3) return [[n.a, fn('cbrt', T)]];
    if (isEven(n)) return [[n.a, r], [n.a, { op: 'neg', a: r }]];
    return k === Math.round(k) ? null : [[n.a, r]];
  }
  /** Скільки разів у дереві стоїть літера p. */
  function uses(n, p) { return isIt(n, p) ? 1 : kids(n).reduce(function (k, m) { return k + uses(m, p); }, 0); }
  /** Рівняння, де p стоїть раз, → [{ a: p, b, own, need }] — «або»; не дістати — null. */
  R.peel = function (q, p) {
    if (uses(q.a, p) + uses(q.b, p) !== 1) return null;
    /** Сама літера p або випадок без неї (x = 0): умови зійшлися — це відповідь. */
    function done(n, T, own) {
      own = tidy(all(q.own.concat(own, needs(T))));
      var clash = tidy(own.concat(cond(n, '=', T))).some(function (c) { return c.never; });
      return lettered(n) && !clash ? [{ a: n, b: T, need: q.need, own: own }] : [];
    }
    function go(n, T, own) {
      if (isIt(n, p) || !has(n, p)) return done(n, T, own);
      var ways = OUT[n.op](n, T, !!n.b && has(n.b, p));
      return ways && ways.reduce(function (out, w) {
        var got = out && go(w[0], w[1], own.concat(w[2] || []));
        return got && out.concat(got);
      }, []);
    }
    return has(q.a, p) ? go(q.a, q.b, []) : go(q.b, q.a, []);
  };

  /** Чи прямує вираз до нескінченності біля якоїсь точки x: знаменник, логарифм, тангенс. */
  function soars(n) {
    var pole = n.op === '/' ? has(n.b, 'x') : n.op === '^' ? value(n.b) < 0 : n.op === 'log' || (n.op === 'fn' && (n.v in LOGS || /^(tg|tan|ctg|cot|sec|cosec|csc)$/.test(n.v)));
    return (pole && has(n, 'x')) || kids(n).some(soars);
  }
  /** Хвилі, що згущуються біля точки: sin(1/x), cos(ln x). Коренів там без кінця, і жодна проба їх не перелічить. */
  R.wild = function (n) { return (n.op === 'fn' && /^(sin|cos|tg|tan|ctg|cot|sec|cosec|csc)$/.test(n.v) && soars(n.a)) || kids(n).some(R.wild); };

  /** Рівняння → «a = …», якщо параметр p виражається через решту (а не стоїть уже сам); інакше порожньо. */
  R.solved = function (q, p) {
    if (isIt(q.a, p) && !has(q.b, p)) return '';
    var E = alone(q, p), one = E ? [] : R.peel(q, p) || [];
    if (E) return value(E.k) !== 0 ? p + ' = ' + Plot.show(div(E.m, E.k)) : '';
    return one.length === 1 ? p + ' = ' + Plot.show(one[0].b) : '';
  };

  /* ---------- Рахувати поза ОДЗ ----------
     Криву ведемо й трохи за межу ОДЗ, а межу знаходимо діленням навпіл. Тож корінь і логарифм від'ємного тут — числа,
     продовжені неперервно: чи є точка в ОДЗ, каже умова, а не NaN. */
  var BEYOND = { fn: {}, two: {} };
  Object.keys(Plot.USUAL.fn).forEach(function (k) { BEYOND.fn[k] = Plot.USUAL.fn[k]; });
  Object.keys(Plot.USUAL.two).forEach(function (k) { BEYOND.two[k] = Plot.USUAL.two[k]; });
  BEYOND.fn.sqrt = function (v) { return v < 0 ? -Math.sqrt(-v) : Math.sqrt(v); };
  Object.keys(LOGS).forEach(function (k) { BEYOND.fn[k] = function (v) { return Plot.USUAL.fn[k](Math.abs(v)); }; });
  function pastOne(asin) { return function (v) { return Math.abs(v) <= 1 ? asin(v) : asin(v > 0 ? 1 : -1) + (v > 0 ? v - 1 : v + 1) * (asin(1) > asin(0) ? 1 : -1); }; }
  ['asin', 'acos', 'arcsin', 'arccos'].forEach(function (k) { BEYOND.fn[k] = pastOne(Plot.USUAL.fn[k]); });
  BEYOND.two.log = function (base, v) { return Math.log(Math.abs(v)) / Math.log(Math.abs(base)); };
  BEYOND.two['^'] = function (a, b) { return b === 2 ? a * a : a < 0 && b !== Math.round(b) ? -Math.pow(-a, b) : Math.pow(a, b); };

  /* Різниця, менша за похибку округлення, — нуль: на кривій y = x/3 умова 3y ≥ x мусить бути рівністю, а не раз «більше»,
     раз «менше». Похибку рахуємо окремо й лише там, де різниця підозріло мала поруч із найбільшим доданком. */
  var most = 0;
  function note(a) { if (a > most) most = a; else if (-a > most) most = -a; }
  function noted(a, b) { note(a); note(b); }
  BEYOND.two['+'] = function (a, b) { noted(a, b); return a + b; };
  BEYOND.two['-'] = function (a, b) { noted(a, b); return a - b; };

  var EPS = 1e-15;
  /** Дерево → функція літер: { v, e } — значення і його похибка: наскільки воно зсунеться, коли зсунути складники на їхню. */
  function careful(n) {
    var f = Plot.code(n), a = n.a && careful(n.a), b = n.b && careful(n.b);
    var act = b ? BEYOND.two[n.op] : n.op === 'neg' ? function (v) { return -v; } : BEYOND.fn[n.v];
    return function (env) {
      if (!a) return { v: f(env), e: n.op === 'num' && n.v === Math.round(n.v) ? 0 : EPS * Math.abs(f(env)) };
      var A = a(env), B = b ? b(env) : { v: 0, e: 0 }, v = act(A.v, B.v);
      return { v: v, e: Math.max(Math.abs(act(A.v + A.e, B.v) - v), Math.abs(act(A.v - A.e, B.v) - v)) + (B.e && Math.abs(act(A.v, B.v + B.e) - v)) + EPS * Math.abs(v) };
    };
  }

  /** a − b як функція літер, продовжена за ОДЗ; err — похибка цієї різниці. */
  R.gap = function (c) {
    var n = { op: '-', a: c.a, b: c.b }, f = Plot.code(n, BEYOND), care = careful(n);
    function gap(env) {
      most = 0;
      var d = f(env);
      return Math.abs(d) > 1e-9 * most ? d : Math.abs(d) <= care(env).e ? 0 : d;
    }
    gap.err = function (env) { return care(env).e; };
    return gap;
  };
  /** Чи справджується умова: { x: 1, a: 2 } → так чи ні. */
  R.holds = function (c, env) {
    var d = R.gap(c)(env);
    return isFinite(d) && TRUE[c.op](d);
  };
  /** Рівняння → { deg, c: [c₀, c₁, c₂] }: c₂p² + c₁p + c₀ = 0, коефіцієнти — функції решти літер. p стоїть інакше (√p, p³) — null. */
  R.powers = function (q, p) {
    var H = halves(q, p), c = H && each(H[0], H[1], sub);
    return c && { deg: !is(c[2], 0) ? 2 : is(c[1], 0) ? 0 : 1, c: c.map(function (t) { return R.gap(cond(t)); }) };
  };

  /** |u|, де всередині p, — це u, де u ≥ 0, або −u, де u ≤ 0: у кожному випадку p уже виражається, а злам стоїть точно. */
  R.cases = function (q, p) {
    var m = modulus(q.a, p) || modulus(q.b, p);
    if (!m) return [q];
    return [['>=', m.a], ['<=', neg2(m.a)]].reduce(function (out, way) {
      var one = { a: swap(q.a, m, way[1]), b: swap(q.b, m, way[1]), need: q.need, own: tidy(q.own.concat(all([cond(m.a, way[0])]))) };
      return out.concat(R.cases(one, p));
    }, []);
  };
  function modulus(n, p) {
    return isAbs(n) && has(n, p) ? n : kids(n).map(function (k) { return modulus(k, p); }).filter(Boolean)[0];
  }
  /** Те саме дерево, де замість from стоїть to. */
  function swap(n, from, to) {
    if (n.op === from.op && same(n, from)) return to;
    var out = { op: n.op, v: n.v, s: n.s };
    if (n.a) out.a = swap(n.a, from, to);
    if (n.b) out.b = swap(n.b, from, to);
    return out;
  }

  var JOIN = { '+': add, '-': sub, '*': mul, '/': div, neg: neg };
  function decimal(k) { return k < 0 ? { op: 'neg', a: decimal(-k) } : { op: 'num', v: k }; }
  /** Дерево, де замість літер — числа чи інші дерева (env: { a: −0.5 }), без зайвого: −1·x² → −x², 0·x зникає. */
  R.put = function (n, env) {
    var to = n.op === 'v' ? env[n.v] : undefined;
    if (to !== undefined) return typeof to === 'number' ? decimal(to) : to;
    var a = n.a && R.put(n.a, env), b = n.b && R.put(n.b, env);
    return JOIN[n.op] ? JOIN[n.op](a, b) : { op: n.op, v: n.v, s: n.s, a: a, b: b };
  };

  /* ---------- Рядок ---------- */

  /** Число, коли літер немає; інакше null. */
  R.value = value;
  R.write = function (c) { return Plot.show(c.a) + ' ' + Plot.sign(c.op) + ' ' + Plot.show(c.b); };

  /** Перелік умов — словами: «x² − 4 > 0; x ≠ ±1». */
  R.list = function (conds) {
    if (conds.some(function (c) { return c.never; })) return ['не існує'];
    var said = conds.map(function (c) { return { c: c, s: R.write(c) }; });
    said.forEach(function (p, i) {
      var twin = said[i + 1];
      if (!twin || p.c.op !== '!=' || twin.c.op !== '!=' || !same(p.c.a, twin.c.a) || !same(neg2(p.c.b), twin.c.b)) return;
      p.s = Plot.show(p.c.a) + ' ≠ ±' + Plot.show(p.c.b);
      twin.s = '';
    });
    return said.map(function (p) { return p.s; }).filter(Boolean);
  };
  R.say = function (conds) { return R.list(conds).join('; '); };

  /** Межа умови — рівняння a = b, уже спрощене; asIs — таке, як записане. */
  R.border = function (c) { return simplest(c.a, c.b); };
  R.asIs = function (c) { return [told(alt(c.a, c.b, []))]; };

  function told(q) {
    q.any = q.a === ZERO && q.b === ZERO;
    q.s = q.any ? 'будь-яке число' : Plot.show(q.a) + ' = ' + Plot.show(q.b);
    q.need = all(q.need);
    q.own = tidy(all(needs(q.a).concat(needs(q.b))));
    return q;
  }

  /** Сторони ланцюжка — деревами. */
  function sides(src) {
    var S = Plot.parts(src).map(function (p) {
      var e = Plot.expr(p.s);
      if (!e.tree) throw new Error(e.err);
      return { op: p.op, tree: e.tree, vars: e.vars };
    });
    if (S.length < 2) throw new Error('Потрібен знак: =, <, >, ≤ чи ≥');
    return S;
  }

  function build(src) {
    var S = sides(src), pairs = S.slice(1).map(function (s, i) { return cond(S[i].tree, s.op, s.tree); }), eq = pairs[0].op === '=';
    if (pairs.length > 1 && pairs.some(function (c) { return c.op === '='; })) throw new Error('В одному рядку — одне рівняння або нерівності');
    var vars = {};
    S.forEach(function (s) { s.vars.forEach(function (v) { vars[v] = 1; }); });
    var alts = eq ? simplest(pairs[0].a, pairs[0].b) : [];
    return {
      err: '', kind: eq ? 'eq' : 'ineq', vars: Object.keys(vars).sort(), rel: eq ? [] : pairs, src: pairs[0],
      alts: eq && !alts.length ? [{ s: 'коренів немає', none: true, need: [], own: [NEVER], a: ONE, b: ZERO }] : alts,
      dom: tidy(all(S.reduce(function (list, s) { return list.concat(needs(s.tree)); }, [])))
    };
  }

  /** Рядок «x^2 − 3x ≤ 0», «y = √x», «log_x a = 2» → { err, kind, vars, rel, alts, dom }. */
  R.read = function (src) {
    try { return build(src); } catch (e) { return { err: e.message, kind: '', vars: [], rel: [], alts: [], dom: [] }; }
  };

  window.Relation = R;
})();
