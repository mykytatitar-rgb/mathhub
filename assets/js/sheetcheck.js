/* Чи сходиться аркуш розвʼязання сам із собою — числами, без моделі.

   29.12.26 Gemini двічі поспіль загубив край проміжку: −1 < 3/(1 − 2a) ≤ 1 справджується при a = −1, а
   у відповідь випадку число не потрапило. Око такого не ловить, а підставити число — ловить одразу.

   Дивимось два звʼязки, і лише ті, що напевно мають бути:
     множина (рядок «!» чи штриховка осі) — та сама, що в нерівності перед нею, у підписі осі або в умові
       випадку для цього кореня (x ≤ 1, x = 3 − 2a → 3 − 2a ≤ 1);
     корінь x = f(a) задовольняє рівняння свого випадку й саму умову.
   Чого не прочитали або де звʼязок непевний (текст між рядками, «або», корені й логарифми) — мовчимо:
   хибна тривога гірша за пропуск.

   Перевірки: tools/sheetcheck-test.js. */

(function () {
  'use strict';

  var C = {}, SAMPLES = [-7.3, -2.6, -0.9, 0.35, 1.7, 4.4, 8.9], WIDE = 60;

  /* ---------- Формула → умови ---------- */

  function kids(n) { return [n.a, n.b].filter(Boolean); }
  function name(n) { return n.op === 'x' ? 'x' : n.op === 'v' ? n.v : ''; }
  function letters(n) {
    return kids(n).reduce(function (out, k) { return out.concat(letters(k)); }, name(n) ? [name(n)] : []).filter(function (v, i, all) { return all.indexOf(v) === i; });
  }
  function only(conds, v) { return conds.length > 0 && conds.every(function (c) { return letters(c).join() === v; }); }
  /** Те саме з деревом t замість літери v. */
  function put(n, v, t) {
    return name(n) === v ? t : Object.assign({}, n, n.a && { a: put(n.a, v, t) }, n.b && { b: put(n.b, v, t) });
  }

  /** Формула → умови, що діють разом: [{ op, a, b }]. Не прочиталась (і сукупність «[» теж) — null. */
  function facts(tex) {
    var rows = tex.replace(/\\cut\s*(?=\{)/g, '').split(/\\\\(?:\s*\[[^\]]*\])?/).map(function (s) { return window.Relation.read(window.Plot.plainTex(s)); });
    return rows.some(function (r) { return r.err; }) ? null : rows.reduce(function (out, r) { return out.concat(r.kind === 'eq' ? r.src : r.rel); }, []);
  }
  /** x = f(a) → { v: 'x', f: дерево, p: 'a' чи '' }; не розвʼязане відносно літери — null. */
  function solved(conds) {
    var c = conds.length === 1 && conds[0], v = c && c.op === '=' && name(c.a), of = v ? letters(c.b) : [];
    return v && of.indexOf(v) < 0 ? { v: v, f: c.b, p: of[0] || '' } : null;
  }

  function env(v, x) { var e = {}; e[v] = x; return e; }
  function gap(c, v) {
    var g = window.Relation.gap(c);
    return function (x) { var d = g(env(v, x)); return isFinite(d) ? d : NaN; };
  }

  /* ---------- Множина проти умов ---------- */

  /** Корінь, знайдений перебором, — точним числом, якщо це дріб; інакше null. */
  function exact(x) {
    for (var d = 1; d <= 60; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-8) return Math.round(x * d) / d;
    return null;
  }
  function known(x) { return x !== null; }

  /** Перше число, на якому множина A і умови розходяться: { x, fits — чи справджуються умови, all — уся їхня множина }. */
  function differ(A, conds, v) {
    function fits(x) { return conds.every(function (c) { return window.Relation.holds(c, env(v, x)); }); }
    var found = conds.reduce(function (out, c) { return out.concat(window.Plot.roots(gap(c, v), -WIDE, WIDE).map(function (r) { return r.x; })); }, []);
    var sure = A.at.concat(found.map(exact).filter(known));
    var cuts = A.at.concat(found).sort(function (p, q) { return p - q; }).filter(function (x, i, all) { return !i || x - all[i - 1] > 1e-6; });
    var between = cuts.length ? [cuts[0] - 1].concat(cuts.map(function (x, i) { return i + 1 < cuts.length ? (x + cuts[i + 1]) / 2 : x + 1; })) : [0.5];
    var bad = sure.concat(between).filter(function (x) { return fits(x) !== window.Spans.has(A, x); });
    return bad.length ? { x: bad[0], fits: fits(bad[0]), all: window.Spans.of(sure.concat(found), fits) } : null;
  }

  /* ---------- Корінь проти рівнянь ---------- */

  /** Чи корінь r не підходить до рівняння c — при жодному зі значень параметра (там, де справджується when). */
  function fails(r, c, when, at) {
    var e = put(c, r.v, r.f), v = r.p || 'a', g = gap(e, v), rest = letters(e);
    if (letters(c).indexOf(r.v) < 0 || rest.length > 1 || (rest[0] && rest[0] !== v)) return false;
    var off = at.filter(function (x) { return when.every(function (w) { return window.Relation.holds(put(w, r.v, r.f), env(v, x)); }); }).map(g).filter(function (d) { return !isNaN(d); });
    return off.length > 0 && off.every(function (d) { return Math.abs(d) > 1e-6; });
  }
  function alike(r, q) {
    var f = window.Plot.code(r.f), g = window.Plot.code(q.f), d = r.v === q.v && r.p === q.p ? SAMPLES.map(function (x) { return Math.abs(f(env(r.p, x)) - g(env(q.p, x))); }).filter(isFinite) : [];
    return d.length > 0 && d.every(function (x) { return x < 1e-9; });
  }

  /* ---------- Аркуш по рядках ---------- */

  var GRID = []; for (var t = -30; t <= 30; t += 0.37) GRID.push(t);
  // після піднесення до квадрата чи потенціювання бувають сторонні корені: вони й мають не підходити
  var LOOSE = /\\(?:sqrt|log|ln|lg|sin|cos|t[ga]n?|ctg|cot)(?![a-z])/;

  function number(x) { var r = Math.round(x * 1e4) / 1e4; return (Math.abs(r - x) < 1e-9 ? '= ' : '≈ ') + String(r).replace('-', '−').replace('.', ','); }
  function inside(s) { return (s.match(/\$[^$]+\$/g) || []).map(function (f) { return f.slice(1, -1); }); }

  /**
   * Аркуші (Sheet.pages) → суперечності: [{ say — людині, tell — моделі }].
   *   now — поточний випадок: tag — його умова, eqs — рівняння, less — нерівності після останнього «!»
   *   (null — між ними було щось, чого не розуміємо).
   */
  C.faults = function (pages) {
    var out = [], roots = [], given = null, first = true, sheet = 0, now;

    function fresh(tag) { now = { tag: tag, eqs: [], less: [] }; }
    function fault(say, tell) { out.push({ say: 'аркуш ' + sheet + ': ' + say, tell: 'Sheet ' + sheet + ': ' + tell }); }

    function root(r, tex) {
      var bad = now.eqs.filter(function (q) { return fails(r, q.c, [], SAMPLES); })[0] || (now.tag.length && given && fails(r, given.c, now.tag, GRID) ? given : null);
      roots.push(Object.assign({ tag: now.tag }, r));
      if (bad) fault('корінь не задовольняє рівняння', '"' + tex + '" does not satisfy "' + bad.tex + '"');
    }
    function equation(F, tex) { return F.length === 1 && F[0].op === '=' && !LOOSE.test(tex) ? { c: F[0], tex: tex } : null; }
    function read(F, tex) {
      var r = solved(F), eq = equation(F, tex);
      if (r) root(r, tex);
      else if (eq) now.eqs.push(eq);                                                // x = 2 — корінь, а не рівняння для x = −1
      if (first) given = eq;
      if (now.less && F[0].op !== '=') now.less.push(F);
    }
    function formula(tex) {
      var F = facts(tex);
      if (F) read(F, tex); else now.less = null;
      first = false;
    }

    /** Умови, з якими має збігтися множина для v: досить одного збігу. */
    function wanted(v, label) {
      var F = label ? facts(label) : null, r = F && solved(F);
      if (F && only(F, v)) return [F];
      if (r && r.p === v) return roots.filter(function (q) { return only(q.tag, q.v) && alike(q, r); }).map(function (q) { return q.tag.map(function (c) { return put(c, q.v, q.f); }); });
      return before(v);
    }
    /** Нерівності перед множиною: остання або всі разом, з умовою випадку чи без неї. */
    function before(v) {
      var less = (now.less || []).filter(function (L) { return only(L, v); }), last = less[less.length - 1], every = [].concat.apply([], less);
      return !last ? [] : only(now.tag, v) ? [last, every, last.concat(now.tag), every.concat(now.tag)] : [last, every];
    }
    function set(tex, v, label) {
      var A = window.Spans.read(tex);
      v = v || (A && A.v);
      if (!A || !v) return;
      var want = wanted(v, label), off = want.map(function (conds) { return differ(A, conds, v); });
      if (!off.length || !off.every(Boolean)) return;
      var d = off[0], at = v + ' ' + number(d.x);
      fault(at + (d.fits ? ' підходить, а в розвʼязку його немає' : ' не підходить, а в розвʼязку воно є'),
        'the set "' + tex + '" is wrong at ' + v + ' = ' + d.x + ': ' + window.Relation.list(want[0]).join(', ') + (d.fits ? ' holds' : ' does not hold') + ' there. Its numeric solution set is ' + window.Spans.show(d.all));
    }

    var READ = {
      math: function (b) { formula(b.tex); },
      case: function (b) { fresh(facts(b.tag) || []); formula(b.tex); },
      fork: function (b) {
        b.ways.forEach(function (way) {
          var when = facts(inside(way[0])[0] || '');
          if (!when || when[0].op === '=') return;                                  // при a = 2 рівняння вже інше
          way.slice(1).forEach(function (s) { inside(s).forEach(function (tex) { var F = facts(tex), r = F && solved(F); if (r) root(r, tex); }); });
        });
        now.less = [];
      },
      axis: function (b) { if (b.on) set(b.on, b.name, inside(b.tag || '')[0]); },
      key: function (b) { set(b.tex.replace(/^[^$]*:\s*/, ''), ''); now.less = []; }
    };

    fresh([]);
    pages.forEach(function (p) {
      sheet++;
      if (p.title) fresh([]);
      p.blocks.forEach(function (b) {
        if (READ[b.kind]) READ[b.kind](b);
        else { now.eqs = []; now.less = null; }                                     // слова могли змінити умову
      });
    });
    return out;
  };

  window.SheetCheck = C;
})();
