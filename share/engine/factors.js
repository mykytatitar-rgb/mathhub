/* ============================================================
   Вектор — розклад на множники.

   Factors.split(дерево) → { k, parts: [{ n: дерево, pow: ±ціле }] }
     вираз = k · добуток множників у їхніх степенях; відʼємний степінь — знаменник.
   Factors.tree(parts)   → одне дерево: чисельник/знаменник (без k)
   Factors.simple(дерево) → многочлен звичним записом (можливо, поділений на число) або null

   Дерево — від Plot.expr(…).tree, єдина літера — x.

   Рахуємо точно: многочлен — масив цілих коефіцієнтів [вільний, при x, при x², …], дріб — { n, d }.
   Що так не записати (корінь, логарифм, π) або де числа завеликі — лишається цілим множником, як написано.
   ============================================================ */
(function () {
  'use strict';
  var F = {}, BIG = 9e15, ONE = [1];

  /* ---------- Многочлени з цілими коефіцієнтами ---------- */

  function big(v) { if (Math.abs(v) > BIG) throw BIG; return v; }
  function trim(p) { p = p.slice(); while (p.length > 1 && !p[p.length - 1]) p.pop(); return p; }
  function deg(p) { return p.length - 1; }
  function lead(p) { return p[p.length - 1]; }
  function zero(p) { return p.length === 1 && !p[0]; }
  function times(p, q) {
    var out = [];
    p.forEach(function (a, i) { q.forEach(function (b, j) { out[i + j] = big((out[i + j] || 0) + big(a * b)); }); });
    return trim(out);
  }
  /** p + k·q */
  function plus(p, q, k) {
    var out = [];
    for (var i = 0; i < Math.max(p.length, q.length); i++) out.push(big((p[i] || 0) + big(k * (q[i] || 0))));
    return trim(out);
  }
  function gcdInt(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var r = a % b; a = b; b = r; } return a; }
  /** Спільний дільник коефіцієнтів, зі знаком старшого: p = content · primitive. */
  function content(p) { return p.reduce(gcdInt, 0) * (lead(p) < 0 ? -1 : 1) || 1; }
  function over(p, k) { return p.map(function (v) { return v / k; }); }
  function primitive(p) { return over(p, content(p)); }

  /** p : q націло; ні — null. */
  function quotient(p, q) {
    var r = p.slice(), out = [], n = deg(q);
    for (var i = deg(p) - n; i >= 0; i--) {
      out[i] = r[i + n] / lead(q);
      if (out[i] % 1) return null;
      for (var j = 0; j <= n; j++) r[i + j] = big(r[i + j] - big(out[i] * q[j]));
    }
    return r.some(Boolean) ? null : trim(out.length ? out : [0]);
  }
  /** Остача від ділення з точністю до числа. */
  function remainder(p, q) {
    while (deg(p) >= deg(q) && !zero(p)) {
      var g = gcdInt(lead(p), lead(q)), up = [];
      up[deg(p) - deg(q)] = lead(p) / g;
      for (var i = 0; i < up.length - 1; i++) up[i] = 0;
      p = primitive(plus(times(p, [lead(q) / g]), times(up, q), -1));
    }
    return p;
  }
  function gcd(p, q) {
    p = primitive(p); q = primitive(q);
    while (!zero(q)) { var r = deg(q) ? remainder(p, q) : [0]; if (!deg(q)) return ONE; p = q; q = r; }
    return p;
  }
  function slope(p) { return p.length > 1 ? p.slice(1).map(function (v, i) { return big(v * (i + 1)); }) : [0]; }

  /* ---------- Розклад многочлена (primitive, степеня ≥ 1) ---------- */

  function divisors(n) {
    var out = [];
    n = Math.abs(n);
    for (var i = 1; i * i <= n; i++) if (n % i === 0) out.push(i, n / i);
    return out;
  }
  /** Лінійний множник [−p, q] з раціональним коренем p/q; немає — null. */
  function linear(p) {
    if (!p[0]) return [0, 1];
    if (deg(p) === 2) return square(p);
    if (Math.abs(p[0]) > 1e9 || Math.abs(lead(p)) > 1e9) return null;
    var up = divisors(p[0]), down = divisors(lead(p)), found = null;
    down.some(function (q) {
      return up.some(function (a) {
        return [a, -a].some(function (s) { return near(p, s / q) && gcdInt(s, q) === 1 && quotient(p, [-s, q]) && (found = [-s, q]); });
      });
    });
    return found;
  }
  /** Чи схоже x на корінь — щоб не ділити многочлен на кожного кандидата. */
  function near(p, x) {
    var v = 0, size = 0;
    for (var i = deg(p); i >= 0; i--) { v = v * x + p[i]; size = size * Math.abs(x) + Math.abs(p[i]); }
    return Math.abs(v) <= 1e-9 * size;
  }
  function square(p) {
    var D = p[1] * p[1] - 4 * p[0] * p[2], r = Math.sqrt(D);
    if (!(D >= 0) || D > BIG || r % 1) return null;
    return primitive([p[1] + r, 2 * p[2]]);
  }

  /** Без кратних множників → нерозкладні [поліном]. */
  function pieces(p) {
    if (deg(p) < 2) return deg(p) ? [p] : [];
    var L = linear(p);
    if (L) return [L].concat(pieces(primitive(quotient(p, L))));
    return even(p) || [p];
  }
  /** Лише парні степені: розкладаємо від t = x². */
  function even(p) {
    if (p.some(function (v, i) { return i % 2 && v; })) return null;
    var T = pieces(p.filter(function (v, i) { return i % 2 === 0; }));
    return T.length < 2 ? null : T.reduce(function (out, t) {
      return out.concat([t.reduce(function (q, v, i) { q[2 * i] = v; if (i) q[2 * i - 1] = 0; return q; }, [])]);
    }, []);
  }
  /** p → [{ p, pow }]: спершу за кратністю (спільне з похідною), тоді кожен рівень — на множники. */
  function factor(p) {
    var out = [], g = gcd(p, slope(p)), rest = quotient(p, g), pow = 1;
    while (deg(rest)) {
      var next = gcd(rest, g), only = quotient(rest, next);
      out = out.concat(pieces(primitive(only)).map(function (q) { return { p: q, pow: this.pow }; }, { pow: pow }));
      g = quotient(g, next); rest = next; pow++;
    }
    return out.sort(function (a, b) { return place(a.p) - place(b.p); });
  }
  /** x — першим, далі за коренями, решта — в кінці: x² ± 2 перед x² ± 3. */
  function place(p) { return deg(p) > 1 ? deg(p) * 1e30 + Math.abs(p[0]) * 1e16 : p[0] ? -p[0] / p[1] : -1e300; }

  /* ---------- Дерево ⇄ дріб із многочленів ---------- */

  function fraction(n, d) {
    var g = zero(n) ? d : gcd(n, d);
    n = quotient(n, g); d = quotient(d, g);
    var k = gcdInt(content(n), content(d)) * (lead(d) < 0 ? -1 : 1);
    return { n: over(n, k), d: over(d, k) };
  }
  function number(v) {
    for (var q = 1; q <= 1e4; q++) {
      var p = Math.round(v * q);
      if (Math.abs(v * q - p) < 1e-12 * Math.max(1, Math.abs(v * q)) && Math.abs(p) < BIG) return fraction([p], [q]);
    }
    throw BIG;
  }
  function raised(A, k) {
    var out = { n: ONE, d: ONE };
    if (k < 0) { if (zero(A.n)) throw BIG; A = { n: A.d, d: A.n }; }
    for (var i = Math.abs(k); i; i--) out = { n: times(out.n, A.n), d: times(out.d, A.d) };
    return fraction(out.n, out.d);
  }
  function sum(A, B, k) { return fraction(plus(times(A.n, B.d), times(B.n, A.d), k), times(A.d, B.d)); }
  var DO = {
    '+': function (A, B) { return sum(A, B, 1); },
    '-': function (A, B) { return sum(A, B, -1); },
    '*': function (A, B) { return fraction(times(A.n, B.n), times(A.d, B.d)); },
    '/': function (A, B) { return DO['*'](A, raised(B, -1)); }
  };
  function power(n) {
    var k = window.Relation.value(n.b);
    if (k === null || k % 1 || Math.abs(k) > 40) throw BIG;
    return raised(rational(n.a), k);
  }
  function rational(n) {
    var v = window.Relation.value(n);
    if (v !== null) return number(v);
    if (n.op === 'x') return { n: [0, 1], d: ONE };
    if (n.op === 'neg') return sum({ n: [0], d: ONE }, rational(n.a), -1);
    if (n.op === '^') return power(n);
    if (!DO[n.op]) throw BIG;
    return DO[n.op](rational(n.a), rational(n.b));
  }
  /** Точно не порахувати — null, а не помилка. */
  function exact(fn) { try { return fn(); } catch (e) { if (e !== BIG) throw e; return null; } }

  function num(v) { return v < 0 ? { op: 'neg', a: num(-v) } : { op: 'num', v: v }; }
  function monomial(k, i) {
    var x = i > 1 ? { op: '^', a: { op: 'x' }, b: num(i) } : { op: 'x' };
    return !i ? num(k) : k === 1 ? x : { op: '*', a: num(k), b: x };
  }
  function written(p) {
    var out = null;
    for (var i = deg(p); i >= 0; i--) {
      if (!p[i]) continue;
      if (!out) out = p[i] < 0 ? { op: 'neg', a: monomial(-p[i], i) } : monomial(p[i], i);
      else out = { op: p[i] < 0 ? '-' : '+', a: out, b: monomial(Math.abs(p[i]), i) };
    }
    return out || num(0);
  }
  function plain(A) { return deg(A.d) ? null : A.d[0] === 1 ? written(A.n) : { op: '/', a: written(A.n), b: num(A.d[0]) }; }

  F.simple = function (n) { var A = exact(function () { return rational(n); }); return A && plain(A); };

  /* ---------- Множники ---------- */

  var CUT = {
    '*': function (n, pow, S) { flatten(n.a, pow, S); flatten(n.b, pow, S); return true; },
    '/': function (n, pow, S) { flatten(n.a, pow, S); flatten(n.b, -pow, S); return true; },
    neg: function (n, pow, S) { if (pow % 2) S.k *= -1; flatten(n.a, pow, S); return true; },
    '^': function (n, pow, S) {
      var e = window.Relation.value(n.b);
      if (!e || e % 1) return false;
      flatten(n.a, pow * e, S);
      return true;
    }
  };
  /** Добутки, частки, цілі степені й мінуси, які вже написано, — нарізно; числа — в k. */
  function flatten(n, pow, S) {
    var v = window.Relation.value(n);
    if (v !== null) S.k *= Math.pow(v, pow);
    else if (!CUT[n.op] || !CUT[n.op](n, pow, S)) S.parts.push({ n: n, pow: pow });
  }

  function pack(p, c, pow) { return { n: written(over(p, 1 / c)), p: p, c: c, pow: pow }; }
  function whole(e, A) {                       // не розкладається: як написано, а коли звичний запис коротший — ним
    var c = content(A.n), show = window.Plot.show, own = deg(A.d) === 0;
    if (own && show(e.n).length <= show(plain(A)).length) return { n: e.n, p: primitive(A.n), c: c / A.d[0], pow: e.pow };
    return null;
  }
  /** Множник { n, pow } → k і нерозкладні множники: { n, p: многочлен, c: n = c·p, pow }. */
  function opened(e) {
    var A = rational(e.n), up = factor(A.n), down = factor(A.d);
    if (zero(A.n)) return { k: 0, parts: [] };
    var asIs = up.length === 1 && up[0].pow === 1 && whole(e, A);
    if (asIs) return { k: 1, parts: [asIs] };
    var single = up.length === 1 && up[0].pow === 1 && deg(A.d) ? Math.abs(content(A.n)) : 1;      // (10x − 5)/(x + 1): спільне число лишається
    var k = content(A.n) / single / content(A.d);
    return { k: Math.pow(k, e.pow), parts: up.map(function (q) { return pack(q.p, single, q.pow * e.pow); }).concat(down.map(function (q) { return pack(q.p, 1, -q.pow * e.pow); })) };
  }

  function key(e) { return e.p ? e.p.join() : window.Plot.show(e.n); }
  /** Однакові множники — в один степінь. */
  function merge(S, e) {
    var old = S.parts.filter(function (o) { return key(o) === key(e); })[0];
    if (!old) { S.parts.push(e); return; }
    if (e.p && old.c !== e.c) {
      S.k *= Math.pow(old.c, old.pow) * Math.pow(e.c, e.pow);
      old.c = 1; old.n = written(old.p);
    }
    old.pow += e.pow;
  }

  F.split = function (n) {
    var typed = { k: 1, parts: [] }, S = { k: 1, parts: [] };
    flatten(n, 1, typed);
    S.k = typed.k;
    typed.parts.forEach(function (e) {
      var O = exact(function () { return opened(e); }) || { k: 1, parts: [e] };
      S.k *= O.k;
      O.parts.forEach(function (q) { merge(S, q); });
    });
    S.parts = S.k ? S.parts.filter(function (e) { return e.pow; }) : [];
    return S;
  };

  /** Множники — одним деревом; pow > 0 — у чисельнику, решта — у знаменнику. */
  F.tree = function (parts) {
    function product(s) {
      return parts.filter(function (e) { return e.pow * s > 0; }).map(function (e) {
        return e.pow * s === 1 ? e.n : { op: '^', a: e.n, b: num(e.pow * s) };
      }).reduce(function (a, b) { return a ? { op: '*', a: a, b: b } : b; }, null) || num(1);
    }
    var down = product(-1);
    return down.v === 1 ? product(1) : { op: '/', a: product(1), b: down };
  };

  window.Factors = F;
})();
