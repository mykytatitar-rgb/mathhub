/* Параметр — літера у формулі, яку веде повзунок: y = (a − 1)x.

   29.12.2026: «цей пучок прямих що ти зробив вище на дошці можна робити?»

   Рядок графіка лишається таким, як набрано, — з літерою; числа стоять окремо, у площині (it.pv = { a: 3 }).
   Малює дошка рядок, де замість літер уже числа (put), тож перетини, дотична, асимптоти й система працюють самі.
   Скільки розвʼязків за кожного a — те саме Locus, що й у рівняння на площині (x; a). */
(function () {
  'use strict';

  var P = {}, LIMIT = 1000;

  /** Останні відповіді: ті самі рядки питають щокадру. */
  function memo(make) {
    var kept = Object.create(null), n = 0;
    return function (key) {
      if (!(key in kept)) { if (++n > 60) { kept = Object.create(null); n = 1; } kept[key] = make.apply(null, arguments); }
      return kept[key];
    };
  }
  var parsed = memo(function (ex) { return Plot.expr(ex); });

  function kids(n) { return [n.a, n.b].filter(Boolean); }
  function uses(n, l) { return (n.op === 'v' && n.v === l) || kids(n).some(function (k) { return uses(k, l); }); }

  /* ---------- Літери ---------- */

  /** Описка — теж літери: «sen(x)» — це s, e, n. Три підряд, яких не знаємо, — слово, а не добуток. */
  var isWord = memo(function (ex) { return /«[A-Za-z]{3,}»/.test(Plot.compile(ex).err || ''); });

  function varsOf(f) {
    if (!f.rel && isWord(f.ex)) return [];
    return Plot.parts(f.ex).reduce(function (all, p) { return all.concat(parsed(p.s).vars); }, []);
  }

  /** Літери рядків fns, які веде повзунок: усі, крім x, вертикальної осі up і назв самих функцій. */
  P.letters = function (fns, up) {
    var busy = ['x', 'y', up].concat(fns.map(function (f) { return String(f.n || '').charAt(0); }));
    return [].concat.apply([], fns.map(varsOf)).filter(function (l, i, all) { return busy.indexOf(l) < 0 && all.indexOf(l) === i; }).sort();
  };

  /** Рядок, де замість літер — числа: put('(a-1)x', { a: 3 }) → «2x». */
  P.put = function (ex, env) {
    var S = Plot.parts(ex).map(function (p) { return { op: p.op, tree: parsed(p.s).tree }; });
    if (S.some(function (p) { return !p.tree; })) return ex;
    return S.map(function (p) { return (p.op ? ' ' + p.op + ' ' : '') + Plot.show(Relation.put(p.tree, env)); }).join('');
  };

  /* ---------- Скільки розвʼязків ---------- */

  /** Рівняння, чиї корені видно: дві функції — їхні спільні точки, одна — її нулі; інакше — порожньо. */
  P.equation = function (fns) {
    var plain = fns.every(function (f) { return !f.rel && !f.op && !(f.tu && f.tu[0]); });
    return !plain || !fns.length || fns.length > 2 ? '' : P.join([fns[0].ex, fns[1] ? fns[1].ex : '0']);
  };

  var counted = memo(function (key, eq, l) {
    var R = Relation.read(eq), other = R.vars.filter(function (v) { return v !== 'x' && v !== l; });
    return R.err || other.length || R.vars.indexOf(l) < 0 ? [] : Locus.counts(Locus.system([R], l));
  });
  /** Скільки розвʼязків рівняння eq за кожного значення l — як Locus.counts; порожньо — не порахувати. */
  P.counts = function (eq, l) { return counted(l + '|' + eq, eq, l); };

  function sets(C) { return [].concat.apply([], C.map(function (g) { return g.sets.map(function (s) { return { n: g.n, s: s }; }); })); }

  function close(a, b) { return Math.abs(a - b) <= 1e-9 * (1 + Math.abs(b)); }
  /** Чи v — у проміжку s. Кінець упізнаємо, хоч він і не кругле число: 1 + 2√2 — це вже межа, а не «трохи менше». */
  P.inSet = function (s, v) { return close(s.a, v) ? s.ia : close(s.b, v) ? s.ib : PlaneSys.within(s, v); };
  /** Скільки їх при v; не знаємо — NaN. */
  P.at = function (C, v) {
    var one = sets(C).filter(function (q) { return P.inSet(q.s, v); })[0];
    return one ? one.n : NaN;
  };

  /** Значення, на яких кількість змінюється. */
  P.stops = function (C) {
    return [].concat.apply([], sets(C).map(function (q) { return [q.s.a, q.s.b]; })).filter(function (v, i, all) { return isFinite(v) && all.indexOf(v) === i; });
  };

  /** З чого почати: там, де розвʼязків найбільше, — найменше ціле не впритул до межі, а такого немає — середина. */
  P.start = function (C) {
    var wide = sets(C).filter(function (q) { return q.s.a < q.s.b && isFinite(q.n); }), most = Math.max.apply(null, wide.map(function (q) { return q.n; }));
    var best = wide.filter(function (q) { return q.n === most; }), list = [];
    if (!best.length) return 1;
    for (var v = 1; v < 10; v++) list.push(v, -v);
    return list.filter(function (v) { return best.some(function (q) { return v - q.s.a > 0.1 && q.s.b - v > 0.1; }); })[0] || PlaneSys.inside(best[0].s, { ya: -10, yb: 10 });
  };

  /* ---------- Рівняння ↔ два графіки ---------- */

  function terms(n, sign) {
    if (n.op === '+' || n.op === '-') return terms(n.a, sign).concat(terms(n.b, n.op === '+' ? sign : -sign));
    return n.op === 'neg' ? terms(n.a, -sign) : [{ n: n, sign: sign }];
  }
  function sum(list) {
    return list.reduce(function (all, t) {
      return !all ? (t.sign > 0 ? t.n : { op: 'neg', a: t.n }) : { op: t.sign > 0 ? '+' : '-', a: all, b: t.n };
    }, null);
  }
  function flipped(t) { return { n: t.n, sign: -t.sign }; }

  function isX(n) { return n.op === 'x' || kids(n).some(isX); }
  function number(t) { return Relation.value(t.n) !== null; }

  /** (m·l + n)x, коли сторона саме така: «ax − x» → «(a − 1)x» — тоді видно, що це пучок і який у прямої нахил. */
  function bracketed(n, l) {
    var g = at(Plot.show(n), l), k = g(1, 0), m = g(1, 1) - k;
    var fits = k && m && [[2, 3], [-1, 0.5], [0, 7], [3, -2]].every(function (p) { return Math.abs(g(p[0], p[1]) - (m * p[1] + k) * p[0]) < 1e-9; });
    return fits ? Plot.expr('(' + m + l + (k < 0 ? '-' : '+') + Math.abs(k) + ')x').tree : n;
  }

  /* Літера лише в одній стороні, а друга — не нуль: сторони, як записані, — тільки числа від сторони з літерою
     переходять до другої. Інакше доданки з літерою — праворуч, решта — ліворуч. */
  function halves(q, l) {
    var sides = [q.a, q.b], free = sides.filter(function (n) { return !uses(n, l); })[0], other = sides[free === q.a ? 1 : 0];
    if (free && Relation.value(free) !== 0) {
      var loose = isX(other) ? terms(other, 1).filter(number) : [], kept = terms(other, 1).filter(function (t) { return !loose.some(function (u) { return u.n === t.n; }); });
      return sides.map(function (n) { return n === free ? sum(terms(free, 1).concat(loose.map(flipped))) : bracketed(sum(kept), l); });
    }
    var all = terms(q.a, 1).concat(terms(q.b, -1)), mine = all.filter(function (t) { return uses(t.n, l); });
    var rest = all.filter(function (t) { return mine.indexOf(t) < 0 && Relation.value(t.n) !== 0; });
    return rest.length ? [sum(rest), bracketed(sum(mine.map(flipped)), l)] : sides;
  }

  /** Рівняння з x і літерою l → дві функції: [ліва, права]; не таке — null. */
  P.split = function (ex, l) {
    var R = Relation.read(ex), fit = R.kind === 'eq' && l && l !== 'y' && R.vars.indexOf('x') >= 0 && R.vars.indexOf(l) >= 0 && R.vars.indexOf('y') < 0;
    return fit ? halves(R.src, l).map(function (n) { return Plot.show(Relation.put(n, {})); }) : null;
  };
  P.join = function (exs) { return exs.join(' = '); };

  /* ---------- Лінія, поки літера змінюється ---------- */

  function at(ex, l, env) {
    var E = parsed(ex), e = Object.assign({}, env);
    return function (x, v) { e.x = x; e[l] = v; return E.tree ? E.f(e) : NaN; };
  }

  /** Пряма при l = v: [k, b]; не пряма — null. */
  function lineAt(g, v) {
    var b = g(0, v), k = g(1, v) - b;
    return [-7.1, -2, 3.3, 8].every(function (x) { return Math.abs(g(x, v) - (k * x + b)) <= 1e-9 * (1 + Math.abs(k * x) + Math.abs(b)); }) ? [k, b] : null;
  }

  /** Пучок прямих: точка [x, y], крізь яку проходять усі; прямі паралельні, криві чи без спільної точки — null. */
  P.centre = function (ex, l, env) {
    var g = at(ex, l, env), tries = [-2.3, -1.1, 0.7, 1.9, 3.1].filter(function (v) { return !isNaN(g(0, v)); });
    var L = tries.map(function (v) { return lineAt(g, v); });
    if (L.length < 3 || !L.every(Boolean) || Math.abs(L[0][0] - L[1][0]) < 1e-9) return null;
    var x = (L[1][1] - L[0][1]) / (L[0][0] - L[1][0]), y = L[0][0] * x + L[0][1];
    return L.every(function (q) { return Math.abs(q[0] * x + q[1] - y) < 1e-7; }) ? [tidy(x), tidy(y)] : null;
  };
  function tidy(v) { return Math.round(v * 1e9) / 1e9 || 0; }

  /** Яким має стати l, щоб лінія пройшла крізь (x; y): найближче до того, що є; ніяким — те, що є. */
  P.lead = function (ex, l, env, x, y) {
    var g = at(ex, l, env), was = env[l], v = was;
    for (var i = 0; i < 30; i++) {
      var h = 1e-5 * (1 + Math.abs(v)), off = g(x, v) - y, k = (g(x, v + h) - g(x, v - h)) / (2 * h);
      if (Math.abs(off) <= 1e-9 * (1 + Math.abs(y))) break;
      v -= off / k;
    }
    return Math.abs(g(x, v) - y) <= 1e-6 * (1 + Math.abs(y)) && Math.abs(v) <= LIMIT ? v : was;
  };

  window.Params = P;
})();
