/* Перевірка розвʼязань тренажера: жодна описка не має дійти до читача.

   Що перевіряється саме:
   · відповідь — підставляється в рівняння, і рахується, чи не загублено
     корінь; вираз звіряється з тим, що в умові;
   · кожна рівність у кроках — тотожність або справджується на корені
     чи на числах, які підходять під умову.
   Числа рахуються точно (дроби з BigInt), тож 7⁵⁰⁰ — теж число.

   Чого машина не бачить, те підказує сам запис задачі, рядки «&»:
     & a=5, b=1; a=7, b=2      числа, що справджують умову
     & a>0                     для яких літер вірні рівності
     & a=0 → немає             рівняння з параметром: корені при a = 0
     &! every(1, 50, n => (n**3n - n) % 6n === 0n)      перевірка кодом
     &- звірено з книжкою      людина глянула сама
   Нічого не вдалось — задача потрапляє в «глянути самому». */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var ctx = { Math: Math };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/plot.js', 'assets/js/trainer.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
});
var Plot = ctx.Plot, Trainer = ctx.Trainer;

/* ============================================================
   Точні дроби
   ============================================================ */

function abs(n) { return n < 0n ? -n : n; }
function gcd(a, b) { a = abs(a); b = abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
function rat(n, d) {
  if (!d) return null;
  var g = gcd(n, d) || 1n;
  return d < 0n ? [-n / g, -d / g] : [n / g, d / g];
}
/** Десятковий запис → точний дріб. */
function fromNumber(v) {
  var m = /^(-?\d+)(?:\.(\d+))?$/.exec(String(v));
  return m ? rat(BigInt(m[1] + (m[2] || '')), 10n ** BigInt((m[2] || '').length)) : null;
}
function root(n) {
  if (n < 0n) return null;
  var r = BigInt(Math.floor(Math.sqrt(Number(n))));
  for (var k = r > 2n ? r - 2n : 0n; k <= r + 2n; k++) if (k * k === n) return k;
  return null;
}
function power(a, b) {
  if (b[1] !== 1n || abs(b[0]) > 5000n) return null;
  var k = abs(b[0]);
  return b[0] < 0n ? rat(a[1] ** k, a[0] ** k) : rat(a[0] ** k, a[1] ** k);
}
var EXACT = {
  neg: function (a) { return [-a[0], a[1]]; },
  '+': function (a, b) { return rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); },
  '-': function (a, b) { return rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]); },
  '*': function (a, b) { return rat(a[0] * b[0], a[1] * b[1]); },
  '/': function (a, b) { return rat(a[0] * b[1], a[1] * b[0]); },
  '^': power,
  log: function () { return null; }                            // точно — лише дробами; логарифм рахуємо наближено
};
var EXACT_FN = {
  abs: function (a) { return [abs(a[0]), a[1]]; },
  sqrt: function (a) { var n = root(a[0]), d = root(a[1]); return n === null || d === null ? null : [n, d]; }
};

/** Точне значення дерева; null — точно не виходить (√2, sin). env — { літера: дріб }. */
function exact(t, env) {
  if (t.op === 'num') return fromNumber(t.v);
  if (t.op === 'x' || t.op === 'v') return env[t.v || 'x'] || null;
  var a = exact(t.a, env), b = t.b ? exact(t.b, env) : a;
  if (!a || !b) return null;
  return t.op === 'fn' ? (EXACT_FN[t.v] ? EXACT_FN[t.v](a) : null) : EXACT[t.op](a, b);
}

/* ============================================================
   Рівності з формул
   ============================================================ */

var WORDS = [[/\\(?:leqslant|leq|le)(?![a-z])/g, '≤'], [/\\(?:geqslant|geq|ge)(?![a-z])/g, '≥'], [/\\(?:neq|ne)(?![a-z])/g, '≠'], [/\\approx/g, '≈'],
  [/\\(?:lt)(?![a-z])/g, '<'], [/\\(?:gt)(?![a-z])/g, '>'], [/\\pm/g, '±'], [/\\begin\{cases\}|\\end\{cases\}/g, ''], [/\\\\/g, ';']];

function math(s) { return (String(s || '').match(/\$\$[\s\S]+?\$\$|\$[^$]+\$/g) || []).map(function (x) { return x.replace(/\$/g, ''); }); }

/** Поділити на верхньому рівні: a = 1; b = 2 → дві рівності, а (3; 2) — ціла. */
function split(s, seps) {
  var out = [''], depth = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if ('({['.indexOf(c) >= 0) depth++;
    if (')}]'.indexOf(c) >= 0) depth--;
    if (!depth && seps.indexOf(c) >= 0) out.push(''); else out[out.length - 1] += c;
  }
  return out.map(function (x) { return x.trim(); }).filter(Boolean);
}

/** «A = B < C» → [{ a, op, b }, …]; саме «A» → { a }. Не прочитати — { junk }. */
function chain(src) {
  var ops = src.match(/[=<>≤≥≠≈]/g) || [], parts = src.split(/[=<>≤≥≠≈]/).map(function (p) { return Plot.expr(Plot.plainTex(p)); });
  if (parts.some(function (p) { return !p.f; })) return [{ junk: src }];
  if (!ops.length) return [{ a: parts[0], src: src }];
  return ops.map(function (op, i) { return { a: parts[i], op: op, b: parts[i + 1], src: src }; });
}

/** Усі рівності й вирази рядка. */
function facts(s) {
  return math(s).reduce(function (out, m) {
    WORDS.forEach(function (w) { m = m.replace(w[0], w[1]); });
    m = m.replace(/\{,\}/g, '{.}');
    split(m, ',;').forEach(function (p) { out = out.concat(chain(p.replace(/\{\.\}/g, '{,}'))); });
    return out;
  }, []);
}

function vars(f) { return Array.from(new Set(f.a.vars.concat(f.b ? f.b.vars : []))); }

/* ============================================================
   Чи справджується
   ============================================================ */

function close(p, q, eps) { return Math.abs(p - q) <= eps * Math.max(1, Math.abs(p), Math.abs(q)); }
function floats(env) {
  var out = {};
  Object.keys(env).forEach(function (k) { out[k] = Array.isArray(env[k]) ? Number(env[k][0]) / Number(env[k][1]) : env[k]; });
  return out;
}
var HOLDS = {
  '=': function (d) { return d === 0; }, '≠': function (d) { return d !== 0; }, '<': function (d) { return d < 0; }, '>': function (d) { return d > 0; },
  '≤': function (d) { return d <= 0; }, '≥': function (d) { return d >= 0; }
};
/** Знак різниці: точно, а де ні — з плаваючою комою; null — не порахувати. */
function diff(f, env) {
  var ex = Object.keys(env).every(function (k) { return Array.isArray(env[k]); }), a = ex && exact(f.a.tree, env), b = a && exact(f.b.tree, env);
  if (a && b) { var d = a[0] * b[1] - b[0] * a[1]; return d < 0n ? -1 : d > 0n ? 1 : 0; }
  var e = floats(env), p = f.a.f(e), q = f.b.f(e);
  return isNaN(p) || isNaN(q) ? null : close(p, q, 1e-9) ? 0 : p - q;
}
/** Рівність на цих числах: true, false або null — не порахувати. */
function holds(f, env) {
  if (f.op === '≈') { var e = floats(env); return close(f.a.f(e), f.b.f(e), 0.05); }
  var d = diff(f, env);
  return d === null ? null : HOLDS[f.op](d);
}

var seed = 7;
function rnd(n) { seed = (seed * 48271) % 2147483647; return seed % n; }
/** Літери, що стоять у показнику степеня: їм — малі натуральні. */
function inPower(t, up) {
  if (!t) return [];
  if (t.op === 'x' || t.op === 'v') return up ? [t.v || 'x'] : [];
  return inPower(t.a, up).concat(inPower(t.b, up || t.op === '^'));
}
function sample(names, small) {
  var env = {};
  names.forEach(function (v) { env[v] = [BigInt(small.indexOf(v) >= 0 ? 2 + rnd(6) : rnd(2) ? 2 + rnd(28) : -2 - rnd(18)), 1n]; });
  return env;
}
/** Чи завжди так: на багатьох випадкових числах, що справджують умови only. null — не порахувати. */
function always(f, only) {
  var names = vars(f), small = inPower(f.a.tree).concat(inPower(f.b.tree)), seen = 0;
  if (!names.length) return holds(f, {});
  for (var i = 0; i < 400 && seen < 12; i++) {
    var env = sample(names, small);
    if (!only.every(function (c) { return holds(c, env) !== false; })) continue;
    var h = holds(f, env);
    if (h === false) return false;
    if (h) seen++;
  }
  return seen ? true : null;
}

/* ============================================================
   Корені
   ============================================================ */

function golden(g, a, b) {
  for (var k = 0; k < 90; k++) {
    var c = b - (b - a) * 0.618034, d = a + (b - a) * 0.618034;
    if (g(c) < g(d)) b = d; else a = c;
  }
  return (a + b) / 2;
}
/** Усі корені рівняння на [−M; M]: і де графік перетинає вісь, і де лише торкається. */
function roots(f, name, M) {
  var g = function (x) { var e = {}; e[name] = x; var v = f.a.f(e) - f.b.f(e); return isNaN(v) ? Infinity : Math.abs(v); };
  var N = 24000, h = 2 * M / N, at = function (i) { return -M + (i + 0.137) * h; }, out = [];
  for (var i = 1, p = g(at(0)), q = g(at(1)); i < N; i++) {
    var r = g(at(i + 1));
    if (q <= p && q <= r && q < Infinity) {
      var x = golden(g, at(i - 1), at(i + 1)), near = Math.max(g(x - 0.01), g(x + 0.01), 1e-6);
      if (g(x) < 1e-6 * Math.min(near, 1e6) && !out.some(function (o) { return Math.abs(o - x) < 1e-4; })) out.push(x);
    }
    p = q; q = r;
  }
  return out;
}

/** Рівняння проти відповіді: '' — усе так, або що саме ні. want — від Trainer.expect. */
function solved(f, name, want) {
  if (want.k === 'all') return always(f, []) ? '' : 'справджується не за всіх значень';
  if (want.k !== 'none' && want.k !== 'set') return 'відповідь — не корені';
  var list = want.k === 'none' ? [] : want.v, M = Math.max.apply(null, [60].concat(list.map(function (v) { return 3 * Math.abs(v) + 10; })));
  var wrong = list.filter(function (v) { var e = {}; e[name] = v; return holds(f, e) !== true; });
  if (wrong.length) return 'не корінь: ' + wrong.join('; ');
  var lost = roots(f, name, M).filter(function (r) { return !list.some(function (v) { return Math.abs(v - r) < 1e-3; }); });
  return lost.length ? 'загублено корінь ' + lost.map(function (r) { return r.toFixed(4); }).join('; ') : '';
}

/* ============================================================
   Рядки «&»
   ============================================================ */

function envOf(s) {
  var env = {};
  facts('$' + s.replace(/√(\d+)/g, '\\sqrt{$1}') + '$').forEach(function (f) {
    if (f.op !== '=' || !vars({ a: f.a }).length) throw new Error('рядок «&»: не розумію «' + s + '»');
    env[f.a.vars[0]] = exact(f.b.tree, env) || f.b.f(floats(env));
  });
  return env;
}
var TOOLS = {
  every: function (a, b, fn) { for (var n = BigInt(a); n <= BigInt(b); n++) if (!fn(n)) return false; return true; },
  count: function (a, b, fn) { var k = 0; for (var n = BigInt(a); n <= BigInt(b); n++) if (fn(n)) k++; return k; },
  same: function (a, b) { return always({ a: Plot.expr(a), b: Plot.expr(b), op: '=' }, []); },
  near: function (a, b) { return close(a, b, 1e-9); }, gcd: gcd, Math: Math,
  min: function (src, at, v) { return extreme(src, at, v, 1); }, max: function (src, at, v) { return extreme(src, at, v, -1); }
};
/** Чи справді найменше (найбільше) значення виразу — v, і саме при x = at. */
function extreme(src, at, v, sign) {
  var e = Plot.expr(src), x = Plot.expr(String(at)).f({}), y = Plot.expr(String(v)).f({}), name = e.vars[0], f = function (t) { var o = {}; o[name] = t; return e.f(o); };
  for (var i = -400; i <= 400; i++) if ((f(x + i / 20) - y) * sign < -1e-9) return false;
  return close(f(x), y, 1e-9);
}
/** { env: [числа під умову], only: [умови на літери], par: [{ env, want }], js: [код], seen: людина глянула } */
function notes(list) {
  var N = { env: [], only: [], par: [], js: [], seen: false };
  (list || []).forEach(function (s) {
    if (s[0] === '!') N.js.push(s.slice(1).trim());
    else if (s[0] === '-') N.seen = true;
    else if (s.indexOf('→') > 0) { var p = s.split('→'); N.par.push({ env: envOf(p[0]), src: s, want: Trainer.expect(p[1].trim()) }); }
    else if (/[<>≤≥≠]/.test(s)) N.only = N.only.concat(facts('$' + s + '$'));
    else split(s, ';').forEach(function (e) { N.env.push(envOf(e)); });
  });
  return N;
}

/* ============================================================
   Одна задача
   ============================================================ */

/** Умова: з чого складена й про що просить. */
function reading(q) {
  var all = facts(q).filter(function (f) { return !f.junk; });
  return {
    eqs: all.filter(function (f) { return f.op; }), exprs: all.filter(function (f) { return !f.op; }),
    solve: /розв.?яж|корен/i.test(q), prove: /довед/i.test(q), given: /відомо|якщо|коли|нехай|при яких|умов/i.test(q), compare: /порівня/i.test(q),
    none: /не має корен|корен\S* не має|не має розв/i.test(q)
  };
}
function withPar(f, env) {
  var put = function (e) { return { vars: e.vars.filter(function (v) { return !(v in env); }), tree: e.tree, f: function (x) { return e.f(Object.assign({}, floats(env), x)); } }; };
  return { a: put(f.a), b: put(f.b), op: f.op };
}

/** Рівняння: яка літера невідома. */
function unknown(f) { var v = vars(f); return v.length === 1 ? v[0] : v.indexOf('x') >= 0 ? 'x' : ''; }

function byRoots(R, want, N, say) {
  var f = R.eqs[R.eqs.length - 1];
  if (!R.solve || !f || f.op !== '=') return false;
  if (N.par.length) {
    N.par.forEach(function (p) { var g = withPar(f, p.env), v = unknown(g), m = p.want ? solved(g, v, p.want) : 'не розумію відповіді'; if (m) say('при ' + p.src + ': ' + m); });
    return true;
  }
  if (!want || vars(f).length !== 1) return false;
  var m = solved(f, vars(f)[0], want);
  if (m) say(m);
  return true;
}
/** Числа, що справджують умову: рівності умови, а тоді й відповідь. */
function byNumbers(R, want, N, say) {
  if (!N.env.length) return false;
  var got = [], ask = R.exprs[R.exprs.length - 1];
  N.env.forEach(function (env) {
    R.eqs.forEach(function (f) { if (holds(f, env) !== true) say('числа не справджують «' + f.src + '»'); });
    if (ask) got.push(ask.a.f(floats(env)));
  });
  if (!want) return R.eqs.length > 0;
  var list = want.k === 'set' ? want.v : want.k === 'expr' ? N.env.map(function (env) { return Plot.expr(want.v).f(floats(env)); }) : null;
  if (!list || !ask) return false;
  var miss = got.filter(function (g) { return !list.some(function (v) { return close(v, g, 1e-9); }); });
  if (miss.length) say('відповідь не та: виходить ' + miss.join('; '));
  else if (want.k === 'set' && list.some(function (v) { return !got.some(function (g) { return close(v, g, 1e-9); }); })) say('не кожна з відповідей підтверджена числами');
  return true;
}
function byIdentity(R, want, N, say) {
  if (R.given || R.none || !R.prove || !R.eqs.length) return false;
  return R.eqs.map(function (f) {
    var h = always(f, N.only);
    if (h === false) say('умова хибна: ' + f.src);
    return h;
  }).some(Boolean);
}
function bySign(R, want, N, say, answer) {
  var f = facts(answer)[0];
  if (!R.compare || !f || !f.op) return false;
  if (holds(f, {}) !== true) say('порівняння хибне');
  return true;
}
/** Вираз умови — той самий, що у відповіді. */
function byValue(R, want, N, say, answer) {
  var ask = R.exprs[R.exprs.length - 1];
  if (R.eqs.length || R.compare || !ask || !want || !/^(set|expr)$/.test(want.k)) return false;
  var right = facts(answer).filter(function (f) { return !f.junk; })[0];
  if (!right) return false;
  var h = always({ a: ask.a, op: '=', b: right.b || right.a }, N.only);
  if (h === false) say('відповідь не дорівнює виразу умови');
  return h !== null;
}
function byCode(N, say) {
  N.js.forEach(function (code) {
    var r;
    try { r = vm.runInNewContext(code, TOOLS); } catch (e) { r = e.message; }
    if (r !== true) say('перевірка кодом: ' + code + ' → ' + r);
  });
  return N.js.length > 0;
}

/** Просте означення чи випадок: «нехай t = x²», «при a = 3», «a > 0» — перевіряти нічого. */
function isCase(f, known) {
  var lone = f.a.tree.op === 'v' || f.a.tree.op === 'x' ? f.a.vars[0] : '';
  return !!lone && (known.indexOf(lone) < 0 || (f.b.tree && !f.b.vars.length && f.op !== '='));
}
/** Рівність у кроці: '' — вірна або не прочитати, інакше — сама вона. */
function stepWrong(f, S) {
  if (f.junk || !f.op || f.op === '≠' || isCase(f, S.known)) return '';
  if (always(f, S.N.only) !== false) return '';
  var some = S.envs.concat(S.N.env).some(function (env) { return vars(f).every(function (v) { return v in env; }) && holds(f, env) === true; });
  var none = S.none && vars(f).length === 1 && !roots(f, vars(f)[0], 60).length;
  return some || none || (S.free && vars(f).length) ? '' : f.src;
}

function checkItem(task, it) {
  var q = (task.q || '') + ' ' + (it.q || ''), R = reading(q), N = notes(it.ck), want = R.none ? { k: 'none' } : Trainer.wants(task, it), bad = [];
  var say = function (m) { bad.push(m); };
  // явна перевірка кодом замінює здогад, про що питали: «якою цифрою закінчується» — не «чому дорівнює»
  var seen = N.js.length ? [byCode(N, say)] : [byRoots, byNumbers, byIdentity, bySign, byValue].map(function (by) { return by(R, want, N, say, it.a); }).concat(N.seen);
  if (want && want.k === 'expr' && Trainer.check(want, it.a).r !== 'ok') say('відповідь — ще не добуток');
  var name = R.eqs.length ? unknown(R.eqs[R.eqs.length - 1]) : '';
  var S = {
    N: N, none: want && want.k === 'none', free: N.par.length > 0 || N.seen,
    known: R.eqs.concat(R.exprs).reduce(function (l, f) { return l.concat(vars(f)); }, []),
    envs: want && want.k === 'set' && name ? want.v.map(function (v) { var e = {}; e[name] = v; return e; }) : []
  };
  (it.s || []).concat(it.note || []).forEach(function (step) { facts(step).forEach(function (f) { var w = stepWrong(f, S); if (w) say('у кроці: ' + w); }); });
  return { bad: bad, ok: seen.some(Boolean) };
}

/** Задача чи приклад → { bad: [«2) що не так»], eye: [які пункти машина не підтвердила] }. */
function check(task) {
  var out = { bad: [], eye: [] };
  (task.i || []).forEach(function (it, k) {
    var r = checkItem(task, it), at = task.i.length > 1 ? (k + 1) + ') ' : '';
    r.bad.forEach(function (m) { out.bad.push(at + m); });
    if (!r.bad.length && !r.ok) out.eye.push(at || 'усе');
  });
  return out;
}

module.exports = { check: check, always: always, facts: facts, roots: roots, Trainer: Trainer, Plot: Plot };
