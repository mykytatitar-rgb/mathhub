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
     & x=4 → не корінь         у кроках про нього мова, але він сторонній
     &! every(1, 50, n => (n**3n - n) % 6n === 0n)      перевірка кодом
     &! finds(-50, 50, n => n * n < 9n)                 цілі, що підходять, — саме ті, що у відповіді
     &! is([...'око'])   &! yes(1 === 2)                відповідь — ці елементи; відповідь — «так» чи «ні» (∈ чи ∉)
     &! is({ p: 3, q: 2 })     відповідь — p = 3, q = 2
     &! more(240, 285)         кого більше: «перших більше», «порівну», «других більше»
     &- звірено з книжкою      людина глянула сама
   Нічого не вдалось — задача потрапляє в «глянути самому». */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var ctx = { Math: Math };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/plot.js', 'assets/js/spans.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
});
var Plot = ctx.Plot, Trainer = ctx.Trainer;

/* ============================================================
   Точні дроби
   ============================================================ */

function abs(n) { return n < 0n ? -n : n; }
function gcd(a, b) { a = abs(a); b = abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
function lcm(a, b) { return a && b ? abs(a * b) / gcd(a, b) : 0n; }
/** Сума цифр; у відʼємного її немає — null. */
function digits(n) { return n < 0n ? null : BigInt(n.toString().split('').reduce(function (s, d) { return s + +d; }, 0)); }
/** Просте: рівно два дільники. Шукаємо лише до кореня: у більшого дільника пара менша. */
function prime(n) { n = BigInt(n); for (var d = 2n; d * d <= n; d++) if (n % d === 0n) return false; return n > 1n; }
/** Дія лише для цілих: від дробів — null. */
function whole(act) { return function (a, b) { var v = a[1] === 1n && b[1] === 1n ? act(a[0], b[0]) : null; return v === null ? null : [v, 1n]; }; }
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
/** Цілий корінь, хоч яке число велике; null — n не квадрат. */
function root(n) {
  if (n < 2n) return n < 0n ? null : n;
  var r = 1n << BigInt((n.toString(2).length + 1) >> 1), q;            // не менше за корінь, далі — вниз (Ньютон)
  while ((q = (r + n / r) >> 1n) < r) r = q;
  return r * r === n ? r : null;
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
  log: function () { return null; },                           // точно — лише дробами; логарифм рахуємо наближено
  gcd: whole(gcd), lcm: whole(lcm)
};
var EXACT_FN = {
  abs: function (a) { return [abs(a[0]), a[1]]; },
  sqrt: function (a) { var n = root(a[0]), d = root(a[1]); return n === null || d === null ? null : [n, d]; },
  digits: whole(digits)
};

/** Літера в цьому місці дерева; '' — тут не літера. */
function nameOf(t) { return t.op === 'x' || t.op === 'v' ? t.v || 'x' : ''; }
/** Значення літери дробом; наближене (корінь, знайдений чисельно) — null. */
function fraction(v) { return Array.isArray(v) ? v : Number.isInteger(v) ? [BigInt(v), 1n] : null; }
/** Точне значення дерева; null — точно не виходить (√2, sin). env — { літера: дріб або число }. */
function exact(t, env) {
  if (t.op === 'num') return fromNumber(t.v);
  if (nameOf(t)) return fraction(env[nameOf(t)]);
  var a = exact(t.a, env), b = t.b ? exact(t.b, env) : a, by = t.op === 'fn' ? EXACT_FN[t.v] : EXACT[t.op];
  return a && b && by ? by(a, b) : null;
}

/* ============================================================
   Рівності з формул
   ============================================================ */

var WORDS = [[/\\(?:leqslant|leq|le)(?![a-z])/g, '≤'], [/\\(?:geqslant|geq|ge)(?![a-z])/g, '≥'], [/\\(?:neq|ne)(?![a-z])/g, '≠'], [/\\approx/g, '≈'], [/\\equiv/g, '≡'],
  [/\\(?:lt)(?![a-z])/g, '<'], [/\\(?:gt)(?![a-z])/g, '>'], [/\\pm(?![a-z])/g, '±'], [/\\begin\{cases\}|\\end\{cases\}/g, ''], [/\\\\/g, ';']];

/* «При x = 1», «якщо a = 3», «підставляємо b = 2» — припущення, а не твердження; «якщо a = 3 і b = 2» — обидва. */
var WHEN = /(?:^|[^а-яіїєґʼ])(?:при|якщо|коли|нехай|для|підстав\S*|візьм\S*)\s*$/i, AND = /^\s*(?:,|і|й|та|або)\s*$/i;

/** Формули рядка: [{ tex, when }]. */
function math(s) {
  var out = [], at = 0, when = false, str = String(s || '');
  str.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g, function (all, two, one, i) {
    var words = str.slice(at, i);
    when = WHEN.test(words) || (when && AND.test(words));
    out.push({ tex: two || one, when: when });
    at = i + all.length;
    return all;
  });
  return out;
}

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
var VALUE = /(?:^|[^A-Za-z\\])(?:[fgh]\s*(?:\\left)?\(|[A-Z]\(x\))/;      // f(3), S(x) — значення функції, а не добуток: рахувати нічого
var SETS = /\\(?:varnothing|mathbb|mid|cap|cup|setminus|[{}]|(?:sub|sup)set|(?:not)?in(?![a-z]))|^\s*[A-Z]\s*=\s*[A-Z]\s*$/;                  // A = B, x ∈ ℕ, {1, 2} — про множини, а не про числа
/** Число за цифрами: \overline{ab} → (10·a + b). */
function byDigits(s) {
  return s.replace(/\\overline\{([a-z\d]+)\}/g, function (all, w) {
    return '(' + w.split('').map(function (d, i) { return Math.pow(10, w.length - 1 - i) + '\\cdot ' + d; }).join('+') + ')';
  });
}
var CONG = /^([\s\S]*≡[\s\S]*?)\\pmod\{(\d+)\}\s*$/;           // a ≡ b (mod 5): модуль один на весь ланцюг
function chain(src) {
  var m = CONG.exec(src);
  if (!m) return links(src);
  return links(m[1]).map(function (f) { return f.op === '≡' ? Object.assign(f, { mod: BigInt(m[2]) }) : f; });
}
/* НСД(a; b), НСК(a; b) і S(n) — сума цифр: аргументи — окремі вирази. На час розбору на їхньому місці стоїть літера ω з номером. */
var CALL = { 'НСД': ['gcd', 2], 'НСК': ['lcm', 2], S: ['digits', 1] }, CALL_AT = /(?:\\text\{(НСД|НСК)\}|(S))\s*(?=\()/;
function approx(act) {
  return function (a, b) {
    var v = Number.isInteger(a) && (b === undefined || Number.isInteger(b)) ? act(BigInt(a), BigInt(b || 0)) : null;
    return v === null ? NaN : Number(v);
  };
}
var HOW = { fn: Object.assign({ digits: approx(digits) }, Plot.USUAL.fn), two: Object.assign({ gcd: approx(gcd), lcm: approx(lcm) }, Plot.USUAL.two) };
/** Де закривається дужка, відкрита на місці i. */
function shut(s, i) { for (var k = i, d = 0; k < s.length; k++) { d += s[k] === '(' ? 1 : s[k] === ')' ? -1 : 0; if (!d) return k; } return -1; }
function graft(t, nodes) {
  if (!t.a) return nodes[t.v] || t;
  return Object.assign({}, t, { a: graft(t.a, nodes) }, t.b ? { b: graft(t.b, nodes) } : {});
}
/** Вираз із формули: { tree, vars, f }; f — null, коли не прочитати. */
function read(tex) {
  var nodes = {}, names = [], s = tex;
  for (var m, k = 0; (m = CALL_AT.exec(s)); k++) {
    var from = m.index + m[0].length, to = shut(s, from), args = split(s.slice(from + 1, to), ';').map(read), how = CALL[m[1] || m[2]];
    if (to < 0 || args.length !== how[1] || args.some(function (e) { return !e.f; })) return { f: null };
    nodes['ω' + k] = args[1] ? { op: how[0], a: args[0].tree, b: args[1].tree } : { op: 'fn', v: how[0], a: args[0].tree };
    names = args.reduce(function (l, e) { return l.concat(e.vars); }, names);
    s = s.slice(0, m.index) + '(ω_' + k + ')' + s.slice(to + 1);
  }
  var e = Plot.expr(Plot.plainTex(byDigits(s).replace(/_([0-9a-z])/gi, '_{$1}')));      // у TeX номер без дужок — один знак
  if (!e.f || !k) return e;
  var tree = graft(e.tree, nodes);
  return { tree: tree, f: Plot.code(tree, HOW), vars: Array.from(new Set(names.concat(e.vars.filter(function (v) { return !nodes[v]; })))).sort() };
}
function links(src) {
  if (VALUE.test(src) || SETS.test(src)) return [{ junk: src }];
  var ops = src.match(/[=<>≤≥≠≈≡]/g) || [], parts = src.split(/[=<>≤≥≠≈≡]/).map(read);
  if (parts.some(function (p) { return !p.f; })) return [{ junk: src }];
  if (!ops.length) return [{ a: parts[0], src: src }];
  return ops.map(function (op, i) { return { a: parts[i], op: op, b: parts[i + 1], src: src }; });
}

/** Усі рівності й вирази рядка; when — та, що після «при», «якщо». */
function facts(s) {
  return math(s).reduce(function (out, m) {
    var tex = WORDS.reduce(function (t, w) { return t.replace(w[0], w[1]); }, m.tex).replace(/\{,\}/g, '{.}');
    var mine = split(tex, ',;').reduce(function (l, p) { return l.concat(chain(p.replace(/\{\.\}/g, '{,}'))); }, []);
    mine.forEach(function (f) { f.when = m.when; });
    return out.concat(mine);
  }, []);
}

function vars(f) { return Array.from(new Set(f.a.vars.concat(f.b ? f.b.vars : []))); }
/** Літера, що сама стоїть ліворуч: «x = 3» → x. */
function lone(f) { return f.op && nameOf(f.a.tree) ? f.a.vars[0] : ''; }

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
/** Різниця точними дробами; null — точно не виходить. */
function exactDiff(f, env) {
  var a = exact(f.a.tree, env), b = a && exact(f.b.tree, env);
  return b && Number(a[0] * b[1] - b[0] * a[1]);
}
/** Знак різниці: точно, а де ні — з плаваючою комою; null — не порахувати. */
function diff(f, env) {
  var d = exactDiff(f, env), e = floats(env);
  if (d !== null) return d;
  var p = f.a.f(e), q = f.b.f(e);
  return isNaN(p) || isNaN(q) ? null : close(p, q, 1e-9) ? 0 : p - q;
}
/** Чи однакові остачі: лише точно і лише для цілих. */
function congruent(f, env) {
  var a = exact(f.a.tree, env), b = a && exact(f.b.tree, env);
  return f.mod && b && a[1] === 1n && b[1] === 1n ? (a[0] - b[0]) % f.mod === 0n : null;
}
/** Рівність на цих числах: true, false або null — не порахувати. */
function holds(f, env) {
  if (f.op === '≡') return congruent(f, env);
  if (f.op === '≈') { var e = floats(env); return close(f.a.f(e), f.b.f(e), 0.05); }
  var d = diff(f, env);
  return d === null ? null : HOLDS[f.op](d);
}

var seed = 7;
function rnd(n) { seed = (seed * 48271) % 2147483647; return seed % n; }
/** Літери, що стоять у показнику степеня: їм — малі натуральні. */
function inPower(t, up) {
  if (!t) return [];
  if (nameOf(t)) return up ? [nameOf(t)] : [];
  return inPower(t.a, up).concat(inPower(t.b, up || t.op === '^'));
}
function sample(names, small) {
  var env = {};
  names.forEach(function (v) { env[v] = [BigInt(small.indexOf(v) >= 0 ? 2 + rnd(6) : rnd(2) ? 2 + rnd(28) : -2 - rnd(18)), 1n]; });
  return env;
}
/** Чи завжди так: на багатьох випадкових числах, що справджують умови only. null — не порахувати. */
function always(f, only) {
  var names = vars(f), small = inPower(f.a.tree).concat(inPower(f.b.tree)), seen = 0, enough = CALL_AT.test(f.src) ? 300 : 12;      // хибне про НСД часто справджується випадково
  if (!names.length) return holds(f, {});
  for (var i = 0; i < 400 && seen < enough; i++) {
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
  near: function (a, b) { return close(a, b, 1e-9); }, gcd: gcd, lcm: lcm, digits: digits, prime: prime, square: function (n) { return root(BigInt(n)) !== null; }, Math: Math,
  min: function (src, at, v) { return extreme(src, at, v, 1); }, max: function (src, at, v) { return extreme(src, at, v, -1); }
};
/** Чи справді найменше (найбільше) значення виразу — v, і саме при x = at. */
function extreme(src, at, v, sign) {
  var e = Plot.expr(src), x = Plot.expr(String(at)).f({}), y = Plot.expr(String(v)).f({}), name = e.vars[0], f = function (t) { var o = {}; o[name] = t; return e.f(o); };
  for (var i = -400; i <= 400; i++) if ((f(x + i / 20) - y) * sign < -1e-9) return false;
  return close(f(x), y, 1e-9);
}
/** { env: [числа під умову], only: [умови на літери], par: [{ env, want }], not: [сторонні числа], js: [код], seen: людина глянула } */
function notes(list) {
  var N = { env: [], only: [], par: [], not: [], js: [], seen: false };
  (list || []).forEach(function (s) {
    if (s[0] === '!') N.js.push(s.slice(1).trim());
    else if (s[0] === '-') N.seen = true;
    else if (/→\s*не корінь/.test(s)) N.not.push(envOf(s.split('→')[0]));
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
    eqs: all.filter(function (f) { return f.op && f.op !== '≡'; }), exprs: all.filter(function (f) { return !f.op; }),
    solve: /розв.?яж|кор[еі]н/i.test(q), prove: /довед/i.test(q), given: /відомо|якщо|коли|нехай|при яких|умов/i.test(q), compare: /порівня/i.test(q),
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
  N.not.forEach(function (env) { if (holds(f, env) === true) say('це справжній корінь, а не сторонній: ' + JSON.stringify(floats(env))); });
  if (N.par.length) {
    N.par.forEach(function (p) { var g = withPar(f, p.env), v = unknown(g), m = p.want ? solved(g, v, p.want) : 'не розумію відповіді'; if (m) say('при ' + p.src + ': ' + m); });
    return true;
  }
  if (!want || vars(f).length !== 1) return false;
  var m = solved(f, vars(f)[0], want);
  if (m) say(m);
  return true;
}
/* ---------- Дві невідомі: пари ---------- */

/** Невідомі рівнянь умови, за абеткою. */
function unknowns(R) { return Array.from(new Set(R.eqs.reduce(function (l, f) { return l.concat(vars(f)); }, []))).sort(); }
function pairEnv(names, p) { var e = {}; names.forEach(function (n, i) { e[n] = p[i]; }); return e; }
/** Найнижча точка поверхні g поблизу p (Нелдер — Мід): без похідних, тож і модулі не заважають. */
function lowest(g, p) {
  var T = [p, [p[0] + 1.3, p[1]], [p[0], p[1] + 1.7]].map(function (q) { return { p: q, v: g(q) }; });
  function toward(k) { var q = [0, 1].map(function (i) { var m = (T[0].p[i] + T[1].p[i]) / 2; return m + k * (T[2].p[i] - m); }); return { p: q, v: g(q) }; }
  for (var n = 0; n < 260; n++) {
    T.sort(function (a, b) { return a.v - b.v; });
    if (T[2].v - T[0].v < 1e-16) break;
    var r = toward(-1), next = r.v < T[0].v ? toward(-2) : r.v < T[1].v ? r : toward(0.5);
    if (r.v < T[0].v && r.v < next.v) next = r;
    if (next.v < T[2].v) T[2] = next;
    else T = T.map(function (t) { var q = [(t.p[0] + T[0].p[0]) / 2, (t.p[1] + T[0].p[1]) / 2]; return { p: q, v: g(q) }; });
  }
  return T[0];
}
/** Пари, що справджують усі рівняння: шукаємо з сітки по всій площині. */
function meets(eqs, names) {
  var g = function (p) { var e = pairEnv(names, p); return eqs.reduce(function (s, f) { var d = f.a.f(e) - f.b.f(e); return s + (isNaN(d) ? 1e9 : d * d); }, 0); }, out = [];
  for (var x = -24; x <= 24; x += 8) for (var y = -24; y <= 24; y += 8) {
    var t = lowest(g, [x + 0.31, y - 0.17]);
    if (t.v < 1e-10) out.push(t.p);
  }
  return out;
}
function byPairs(R, want, N, say) {
  var names = unknowns(R), pts = want && (want.k === 'none' ? [] : want.k === 'pts' ? want.v : null);
  if (!R.solve || !pts || names.length !== 2) return false;
  pts.forEach(function (p) { if (R.eqs.some(function (f) { return holds(f, pairEnv(names, p)) !== true; })) say('пара не підходить: ' + p.join('; ')); });
  var lost = meets(R.eqs, names).filter(function (q) { return !pts.some(function (p) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05; }); });
  if (lost.length) say('загублено пару ' + lost[0].map(function (v) { return v.toFixed(3); }).join('; '));
  return true;
}

/** «a = 3, b = −2,5» — ті самі числа, що на рядках «&»; чи справджують вони умову, скаже byNumbers. */
function byNames(R, want, N, say) {
  if (!want || want.k !== 'vals') return false;
  N.env.map(floats).forEach(function (env) {
    Object.keys(want.v).forEach(function (n) { if (n in env && !close(env[n], want.v[n], 1e-9)) say('відповідь не та: ' + n + ' — це ' + env[n]); });
  });
  return false;
}

/** Числа відповіді: самі корені або вираз, порахований на числах умови; null — відповідь не така. */
function numbersOf(want, envs) {
  if (want.k === 'set') return want.v;
  return want.k === 'expr' ? envs.map(function (env) { return Plot.expr(want.v).f(floats(env)); }) : null;
}
/** Чого з list немає серед other. */
function missing(list, other) { return list.filter(function (v) { return !other.some(function (g) { return close(v, g, 1e-9); }); }); }
/** Числа, що справджують умову: рівності умови, а тоді й відповідь. */
function byNumbers(R, want, N, say) {
  if (!N.env.length) return false;
  var ask = R.exprs[R.exprs.length - 1], list = want && numbersOf(want, N.env);
  N.env.forEach(function (env) {
    R.eqs.forEach(function (f) { if (holds(f, env) !== true) say('числа не справджують «' + f.src + '»'); });
  });
  if (!want || want.k === 'vals') return R.eqs.length > 0;
  if (!list || !ask) return false;
  var got = N.env.map(function (env) { return ask.a.f(floats(env)); }), miss = missing(got, list);
  if (miss.length) say('відповідь не та: виходить ' + miss.join('; '));
  else if (missing(list, got).length) say('не кожна з відповідей підтверджена числами');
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
/** Відповідь із коду так, як її набрали б: [1, 2] — «{1; 2}», { p: 3, q: 2 } — «p = 3; q = 2». */
function typed(v) {
  return v[Symbol.iterator] ? '{' + Array.from(v, String).join('; ') + '}' : Object.keys(v).map(function (n) { return n + ' = ' + v[n]; }).join('; ');
}
/** Те, що звіряє код із самою відповіддю want: елементи множини й вибір із кількох. */
function answered(want) {
  function is(v) { return Trainer.check(want, typed(v)).r === 'ok'; }
  return {
    is: is, yes: function (b) { return want.v === want.of[b ? 0 : 1]; },
    more: function (a, b) { return want.v === want.of[a > b ? 0 : a < b ? 2 : 1]; },
    finds: function (a, b, fn) { var out = []; TOOLS.every(a, b, function (n) { if (fn(n)) out.push(n); return true; }); return is(out); }
  };
}
function byCode(N, want, say) {
  var tools = Object.assign({}, TOOLS, answered(want));
  N.js.forEach(function (code) {
    var r;
    try { r = vm.runInNewContext(code, tools); } catch (e) { r = e.message; }
    if (r !== true) say('перевірка кодом: ' + code + ' → ' + r);
  });
  return N.js.length > 0;
}

/** Просте означення чи випадок: «нехай t = x²», «a > 0» — перевіряти нічого. */
function isCase(f, known) {
  var v = lone(f);
  return !!v && (known.indexOf(v) < 0 || (!f.b.vars.length && f.op !== '='));
}
function bareNumber(t) { return t.op === 'num' || (t.op === 'neg' && t.a.op === 'num'); }
/** «49 = 0», «|x| = −1»: там, де коренів немає, саме до такого й приходять. А «5 + 3 = 9» — описка. */
function impossible(f) {
  var v = vars(f);
  return v.length ? v.length === 1 && !roots(f, v[0], 60).length : bareNumber(f.a.tree) && bareNumber(f.b.tree);
}
/** Кроку, що вірний не завжди, є виправдання: він про самі корені, про випадок без розвʼязків чи про припущення. */
function excused(f, S) {
  var v = vars(f), at = S.envs.filter(function (env) { return v.every(function (x) { return x in env; }); });
  if (at.some(function (env) { return holds(f, env) === true; }) || (S.none && impossible(f))) return true;
  return v.length > 0 && (S.free || (f.when && !at.length));
}
/** Рівність у кроці: '' — вірна або не прочитати, інакше — сама вона. */
function stepWrong(f, S) {
  if (f.junk || !f.op || f.op === '≠' || isCase(f, S.known)) return '';
  return always(f, S.only) === false && !excused(f, S) ? f.src : '';
}

/** env і ще одна літера: { a: 4 } + x = 1/4. */
function plus(env, name, v) { var e = Object.assign({}, env); e[name] = v; return e; }
/** Про яку літеру відповідь: «a = 3» — про a, інакше — про невідому рівняння. */
function letter(R, answer) {
  var said = facts(answer).map(lone).filter(Boolean)[0];
  return said || (R.eqs.length ? unknown(R.eqs[R.eqs.length - 1]) : '');
}
function pairsOf(R, want) { return want && want.k === 'pts' ? want.v.map(function (p) { return pairEnv(unknowns(R), p); }) : want && want.k === 'vals' ? [want.v] : []; }
/** Числа, на яких мають триматися кроки: корені, пари, рядки «&», випадки параметра з їхніми коренями. */
function grounds(R, want, N, answer) {
  var name = letter(R, answer), eq = R.eqs[R.eqs.length - 1];
  var atRoots = function (env, w, v) { return w && w.k === 'set' && v ? w.v.map(function (x) { return plus(env, v, x); }) : []; };
  return N.par.reduce(function (l, p) { return l.concat([p.env], eq ? atRoots(p.env, p.want, unknown(withPar(eq, p.env))) : []); }, atRoots({}, want, name).concat(pairsOf(R, want), N.env, N.not));
}

/** Чи прийме суддя на сторінці саме ту відповідь, що в книжці. */
function judged(want, answer, say) {
  if (!want) return;
  if (want.k === 'expr' && math(answer).length > 1) return say('кілька виразів у відповіді суддя прочитає як один: зʼєднайте їх словом «та»');
  var v = Trainer.check(want, answer);
  if (v.r !== 'ok' && v.r !== 'look') say('відповідь: ' + v.say);
}
function checkSteps(it, S, say) {
  (it.s || []).concat(it.note || []).forEach(function (step) {
    facts(step).forEach(function (f) { var w = stepWrong(f, S); if (w) say('у кроці: ' + w); });
  });
}

/** Чому тут дорівнює y: права частина останнього «y = …»; інакше — was. */
function valueOfY(s, was) { return facts(s).reduce(function (y, f) { return lone(f) === 'y' && f.op === '=' ? f.b : y; }, was); }
/** Кінець останньої формули рядка — з нього починається наступний рядок «= …». */
function tail(s, was) { var m = math(s).pop(); return m ? split(split(m.tex, '=').pop(), ',;')[0] : was; }
/** Рядки аркуша → [{ t, only: умови гілки, y: чому досі дорівнював y (null — у кожній гілці свій) }]; на початку перед очима — умова q. */
function onSheet(z, q) {
  var out = [], S = { end: tail(q, ''), y: /\\begin\{cases\}/.test(q) ? null : valueOfY(q) };          // у функції зі шматків у кожній гілці свій «y» — перший там і є означенням
  function add(t, only) {
    var full = t.replace(/^\$=/, function () { return '$' + S.end + '='; });
    out.push({ t: full, only: only, y: S.y });
    S = { end: tail(full, S.end), y: valueOfY(full, S.y) };
  }
  z.forEach(function (row) {
    var from = S;
    if (!row.f) add(row.r || row, []);
    else row.f.forEach(function (way) {
      var only = facts(way[0]).filter(function (f) { return f.op; });
      S = from;
      way.slice(1).forEach(function (t) { add(t, only); });
    });
  });
  return out;
}
/** Те, що на аркуші: «y = …» має бути тим самим, що й y перед цим. */
function checkSheet(z, q, S, say) {
  onSheet(z, q).forEach(function (row) {
    var here = Object.assign({}, S, { only: S.only.concat(row.only) });
    facts(row.t).forEach(function (f) {
      var isY = lone(f) === 'y' && f.op === '=', w = isY && row.y === null ? '' : stepWrong(isY && row.y ? Object.assign({}, f, { a: row.y }) : f, here);
      if (w) say('на аркуші: ' + w);
    });
  });
}

function checkItem(task, it) {
  var q = (task.q || '') + ' ' + (it.q || ''), R = reading(q), N = notes(it.ck), ask = Trainer.wants(task, it), want = R.none ? { k: 'none' } : ask, bad = [];
  var say = function (m) { bad.push(m); };
  // явна перевірка кодом замінює здогад, про що питали: «якою цифрою закінчується» — не «чому дорівнює»
  var seen = N.js.length ? [byCode(N, want, say)] : [byRoots, byPairs, byNames, byNumbers, byIdentity, bySign, byValue].map(function (by) { return by(R, want, N, say, it.a); });
  judged(ask, it.a, say);
  var S = {
    only: N.only, free: N.seen, envs: grounds(R, want, N, it.a),
    none: [want].concat(N.par.map(function (p) { return p.want; })).some(function (w) { return w && w.k === 'none'; }),
    known: R.eqs.concat(R.exprs).reduce(function (l, f) { return l.concat(vars(f)); }, [])
  };
  checkSteps(it, S, say);
  checkSheet(it.z || [], q, S, say);
  return { bad: bad, ok: seen.some(Boolean), hand: N.seen };
}

/** Задача чи приклад → { bad: [«2) що не так»], eye: [чого ніхто не підтвердив], hand: [що підтвердила лише людина] }. */
function check(task) {
  var out = { bad: [], eye: [], hand: [] };
  (task.i || []).forEach(function (it, k) {
    var r = checkItem(task, it), at = task.i.length > 1 ? (k + 1) + ') ' : '';
    r.bad.forEach(function (m) { out.bad.push(at + m); });
    if (!r.bad.length && !r.ok) out[r.hand ? 'hand' : 'eye'].push(at || 'усе');
  });
  return out;
}

module.exports = { check: check, always: always, facts: facts, roots: roots, Trainer: Trainer, Plot: Plot };
