/* Множина розвʼязків: рівняння, нерівність, система, сукупність, область визначення — чисельно, з будь-якими
   знаками й вкладенням, і відповідь — множина Spans. Для перевірки тренажера (trainer_check.js).

   Умова — дерево: { all: […] }, { any: […] }, { op, a, b } чи { def: вираз } («має зміст»). Правда про неї міняється
   лише там, де ліва частина дорівнює правій, знаменник, підкореневий вираз чи те, що в модулі, — нулю. Знайшовши всі
   такі місця, досить спитати про кожне з них і про одне число в кожному проміжку між ними. */
'use strict';

module.exports = function (Plot, Spans) {
  /* Строга арифметика: поділити на нуль чи добути корінь із відʼємного не можна й усередині виразу. */
  function zero(x) { return Math.abs(x) < 1e-10; }
  var HOW = {
    two: Object.assign({}, Plot.USUAL.two, {
      '/': function (a, b) { return zero(b) ? NaN : a / b; },
      '^': function (a, b) { return zero(a) && b <= 0 ? NaN : Plot.USUAL.two['^'](a, b); }
    }),
    fn: Object.assign({}, Plot.USUAL.fn, { sqrt: function (a) { return a < -1e-10 ? NaN : Math.sqrt(Math.max(a, 0)); } })
  };
  function strict(tree) { return Plot.code(tree, HOW); }

  /* ---------- Запис → умова ---------- */

  /** Рядки системи: \\ усередині вкладеної системи не ділить. */
  function rows(s) {
    var out = [''], depth = 0;
    s.split(/(\\begin\{[a-z]+\}|\\end\{[a-z]+\}|\\\\)/).forEach(function (t) {
      depth += /^\\begin/.test(t) ? 1 : /^\\end/.test(t) ? -1 : 0;
      if (t === '\\\\' && !depth) out.push(''); else out[out.length - 1] += t;
    });
    return out.map(function (r) { return r.trim().replace(/[,;.]$/, ''); }).filter(Boolean);
  }
  function each(list) { var L = list.map(parse); return L.length && L.every(Boolean) ? L : null; }
  /** Ланцюжок a < b < c — дві умови разом; самий вираз — не умова. */
  function chain(s) {
    var R = Plot.parts(Plot.plainTex(s)), E = R.map(function (r) { return Plot.expr(r.s); });
    if (R.length < 2 || !E.every(function (e) { return e.f; })) return null;
    var L = R.slice(1).map(function (r, i) { return { op: r.op, a: E[i], b: E[i + 1] }; });
    return L.length > 1 ? { all: L } : L[0];
  }
  /** Формула → умова; null — не прочитати чи в ній немає знака. */
  function parse(tex) {
    var s = String(tex).trim().replace(/\\displaystyle/g, ''), any = /^\\left\[\s*\\begin\{(?:array|aligned|gathered)\}(?:\{[a-z]*\})?([\s\S]*)\\end\{[a-z]+\}\s*\\right\.?$/.exec(s), all = /^\\begin\{cases\}([\s\S]*)\\end\{cases\}$/.exec(s), L;
    if (any) return (L = each(rows(any[1]))) && { any: L };
    if (all) return (L = each(rows(all[1]))) && { all: L };
    if (/\\begin/.test(s)) return null;
    var parts = s.split(/;|,(?![^(]*\))(?!\})/).map(function (p) { return p.trim(); }).filter(Boolean);
    return parts.length > 1 ? (L = each(parts)) && { all: L } : chain(s);
  }

  /* ---------- Де правда міняється ---------- */

  function inside(t, out) {
    if (!t.a) return out;
    if (t.op === '/') out.push(t.b);
    if (t.op === '^' && !(t.b.op === 'num' && t.b.v > 0)) out.push(t.a);
    if (t.op === 'fn') out.push(t.a);
    inside(t.a, out);
    return t.b ? inside(t.b, out) : out;
  }
  /** Дерева, чиї нулі — межі правди. */
  function turns(c) {
    if (c.def) return inside(c.def.tree, []);
    if (c.all || c.any) return (c.all || c.any).reduce(function (l, x) { return l.concat(turns(x)); }, []);
    return [{ op: '-', a: c.a.tree, b: c.b.tree }].concat(inside(c.a.tree, []), inside(c.b.tree, []));
  }
  function letters(c) {
    var L = c.def ? [c.def] : c.all || c.any ? [] : [c.a, c.b];
    return Array.from(new Set(L.reduce(function (l, e) { return l.concat(e.vars); }, (c.all || c.any || []).reduce(function (l, x) { return l.concat(letters(x)); }, []))));
  }

  function golden(g, a, b) {
    for (var k = 0; k < 90; k++) {
      var c = b - (b - a) * 0.618034, d = a + (b - a) * 0.618034;
      if (g(c) < g(d)) b = d; else a = c;
    }
    return (a + b) / 2;
  }
  /** Нулі g на [−M; M]: і де перетинає вісь, і де лише торкається. */
  function zeros(f, M) {
    var g = function (x) { var v = f(x); return isNaN(v) ? Infinity : Math.abs(v); };
    var N = 24000, h = 2 * M / N, at = function (i) { return -M + (i + 0.137) * h; }, out = [];
    for (var i = 1, p = g(at(0)), q = g(at(1)); i < N; i++) {
      var r = g(at(i + 1));
      if (q <= p && q <= r && (q < p || q < r) && q < Infinity) {                  // де g — суцільний нуль, межі скажуть модулі й корені
        var x = golden(g, at(i - 1), at(i + 1)), near = Math.max(g(x - 0.01), g(x + 0.01), 1e-6);
        if (g(x) < 1e-6 * Math.min(near, 1e6) && !out.some(function (o) { return Math.abs(o - x) < 1e-4; })) out.push(x);
      }
      p = q; q = r;
    }
    return out;
  }
  /** Майже дріб із малим знаменником — він і є: тоді рівність у ньому точна. Кратний корінь видно лише приблизно, тож там досить, що в дробі саме нуль. */
  function snap(x, f) {
    for (var q = 1; q <= 60; q++) { var r = Math.round(x * q) / q, off = Math.abs(x - r) * q; if (off < 2e-6 || (off < 0.02 && Math.abs(f(r)) < 1e-15)) return r; }
    return x;
  }

  /* ---------- Правда ---------- */

  function close(a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }
  var TRUE = {
    '=': function (a, b) { return close(a, b); }, '!=': function (a, b) { return !close(a, b); }, '<': function (a, b) { return a < b && !close(a, b); }, '>': function (a, b) { return a > b && !close(a, b); },
    '<=': function (a, b) { return a <= b || close(a, b); }, '>=': function (a, b) { return a >= b || close(a, b); }
  };
  function compile(c) {
    var L = (c.all || c.any || []).map(compile), f, g;
    if (c.all) return function (e) { return L.every(function (t) { return t(e); }); };
    if (c.any) return function (e) { return L.some(function (t) { return t(e); }); };
    if (c.def) { f = strict(c.def.tree); return function (e) { return isFinite(f(e)); }; }
    f = strict(c.a.tree); g = strict(c.b.tree);
    return function (e) { var p = f(e), q = g(e); return isFinite(p) && isFinite(q) && TRUE[c.op](p, q); };
  }

  /** Умова c щодо літери name, решта літер — з env: множина розвʼязків на [−M; M]. */
  function solve(c, name, env, M) {
    var edges = [], put = function (x) { var e = Object.assign({}, env); e[name] = x; return e; }, is = compile(c);
    turns(c).forEach(function (t) {
      var f = Plot.code(t), g = function (x) { return f(put(x)); };
      zeros(g, M || 60).map(function (x) { return snap(x, g); }).forEach(function (x) { if (!edges.some(function (y) { return Math.abs(x - y) < 1e-6; })) edges.push(x); });
    });
    // область з однієї точки (√x + √−x) чисельно не видно: цілі й половини питаємо завжди
    for (var k = -24; k <= 24; k++) if (is(put(k / 2)) && edges.indexOf(k / 2) < 0) edges.push(k / 2);
    return Spans.of(edges, function (x) { return is(put(x)); }, name);
  }
  function same(A, B) {
    return A.at.length === B.at.length && A.gap.join() === B.gap.join() && A.on.join() === B.on.join() && A.at.every(function (x, i) { return Math.abs(x - B.at[i]) < 1e-5 * Math.max(1, Math.abs(x)); });
  }
  return { parse: parse, solve: solve, same: same, letters: letters, zeros: zeros, strict: strict, holds: compile };
};
