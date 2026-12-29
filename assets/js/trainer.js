/* Тренажер за підручниками Мерзляка — розділ «Моє».

   Тут лише те, що можна перевірити без сторінки: чи та сама відповідь, що
   в книжці, коли повторити задачу, що показати за набраною формулою.
   Сторінки — у views-trainer.js, зміст пунктів — у банку (trainer/…), його
   складає tools/trainer_build.js. Той самий T.expect читає відповіді й
   там: складач підставляє їх в умову, тож хибна відповідь у книжку не
   потрапить.

   Відповідь судимо за значенням, а не за записом: 3/4 і 0,75 — те саме, і
   (1 − x)(4 − x) — те саме, що (x − 1)(x − 4). */
(function () {
  'use strict';

  var T = {};

  /* ============================================================
     Запис: рядок → шматки, числа, вирази
     ============================================================ */

  var NONE = /нема|не має|порожн|жодн|не існує|(?:^|=)\s*(?:∅|\\varnothing)\s*$/i, ALL = /будь-?\s?як|усі|всі|довільн/i;
  var PAIR = /\(([^();]+(?:;[^();]+)+)\)/g, SEP = /;|,\s|\s(?:або|і|й|та|or|and)\s/i;

  /** Чистий рядок: без доларів і тонких проміжків, мінус звичайний. */
  function flat(s) {
    return String(s == null ? '' : s).replace(/\\[;, ]/g, ' ').replace(/\$/g, '').replace(/[−–]/g, '-').replace(/\\pm(?![a-z])/g, '±').replace(/\\(?:left|right)(?![a-z])\s*/g, '').trim().replace(/\.$/, '');
  }

  function plain(s) { return window.Plot.plainTex(s); }
  /** Вираз, хоч як набраний: { f, vars, tree }; f немає — не прочитати. */
  function expr(s) { return window.Plot.expr(plain(s)); }
  function num(s) { var e = expr(s); return e.f && !e.vars.length ? e.f({}) : NaN; }

  /** «x = 3», «x₁ = 3», «f(x) = 3» → «3». */
  function bare(s) { return s.replace(/^\s*[A-Za-zа-яіїєґ](?:_?\{?[\d₀-₉]\}?|\s*\(\s*[a-zа-я]\s*\))?\s*=/i, '').trim(); }

  /** Скільки різних величин названо: x₁ = 2; x₂ = 3 — одна, x = 2, y = 3 — дві. */
  function named(s) { return new Set(s.match(/[A-Za-z](?=(?:_?\{?[\d₀-₉]\}?|\([a-z]\))?\s*=)/g) || []).size; }

  /** Перелік через «;», «або», «і», кому з пробілом; «5 ± √2» — два вирази. */
  function pieces(s) {
    return [].concat.apply([], s.split(SEP).map(function (part) {
      var t = bare(part);
      return t.indexOf('±') < 0 ? [t] : [t.replace(/±/g, '+'), t.replace(/±/g, '-')];
    }));
  }
  /** Перелік чисел; null — є не число. */
  function list(s) { var out = pieces(s).map(num); return out.some(isNaN) ? null : out; }
  /** Перелік виразів; null — є не вираз (чи це про множини). */
  var ABOUT_SETS = /\\(?:(?:sub|sup)set|(?:not)?in(?![a-z])|mid|c[au]p(?![a-z])|setminus|varnothing)/;
  function exprs(s) { var out = ABOUT_SETS.test(s) ? [] : pieces(s).map(plain); return out.length && out.every(function (x) { return window.Plot.expr(x).f; }) ? out : null; }

  /** Точки: (3; −2); (0; 1). */
  function points(s) {
    var out = [];
    s.replace(PAIR, function (_, inner) { out.push(inner.split(';').map(function (x) { return num(bare(x)); })); return ''; });
    return out.length && !out.some(function (p) { return p.some(isNaN); }) ? out : null;
  }

  /** Число — числом, решта — як записано. */
  function worth(s) { var v = num(s); return isNaN(v) ? plain(s) : v; }
  /** Названі величини: a = 3, b = 2c, x₁ = 1, Q(x) = x² → { a: 3, b: '2c', x1: 1, Q: 'x^2' }; null — десь не «літера = вираз» чи літера двічі. */
  var LATIN = { а: 'a', в: 'b', с: 'c', х: 'x', у: 'y', к: 'k', м: 'm', е: 'e', о: 'o', р: 'p', т: 't', н: 'h', і: 'i' };
  function values(s) {
    var out = {}, bad = false;
    s.split(/;|,\s|\s(?:і|й|та|and)\s/i).forEach(function (part) {
      var m = /^\s*([A-Za-zа-я])(?:_?\{?([\d₀-₉])\}?|\s*\([a-zа-я]\))?\s*=(.+)$/i.exec(part);
      var n = m && (LATIN[m[1].toLowerCase()] || m[1]) + (m[2] ? '₀₁₂₃₄₅₆₇₈₉'.indexOf(m[2]) + 1 ? '₀₁₂₃₄₅₆₇₈₉'.indexOf(m[2]) : m[2] : '');
      if (!m || n in out || !expr(m[3]).f) bad = true; else out[n] = worth(m[3]);
    });
    return bad ? null : out;
  }

  /** «75 км/год», «30 м³», «20 %» → самі числа; «і», «та», «або» між ними лишаються. */
  function unitless(s) {
    return s.replace(/(\d)\s*\\?%/g, '$1').replace(/(\d)\s*(?!(?:та|або)(?![а-яіїєґ]))(?:[а-яіїєґ]{2,}|[мгтсл](?![а-яіїєґ]))\.?(?:\s*\/\s*[а-яіїєґ]+\.?)?(?:[²³]|\^\d)?/gi, '$1');
  }

  /* ---------- Знаки між виразами ---------- */

  var FLIP = { '<': '>', '>': '<', '<=': '>=', '>=': '<=', '=': '=', '!=': '!=' };
  /** «a > b», «c < 0 < b» → [{ s }, { op, s }, …]; один вираз — один шматок. */
  function chain(s) { return window.Plot.parts(plain(s)); }
  /** Самий знак чи слово про нього: «>», «більше», «рівні»; '' — ні те, ні те. */
  function onlySign(s) {
    var R = chain(s);
    if (R.length === 2 && !R[0].s && !R[1].s) return R[1].op;
    return /[\d<>=]/.test(s) ? '' : /менш/i.test(s) ? '<' : /більш/i.test(s) ? '>' : /рівн|однаков/i.test(s) ? '=' : '';
  }

  /* ---------- Множини, слова, вибір ---------- */

  /** Множина в дужках: «A = {0, 1}», «A ∩ B = {0, 1}» → «0, 1»; дужок немає — null. */
  function inside(s) { var m = /^(?:[A-ZА-Я]\s*(?:(?:\\cap|\\cup|\\setminus|[∩∪∖\\])\s*[A-ZА-Я]\s*)?=\s*)?\\?\{(.*)\}$/.exec(s); return m ? m[1].replace(/\\$/, '').trim() : null; }
  /** Множина в множині: {1} і {{1}} — різне, хоч число всередині те саме. */
  var NESTED = /\\\{|(?:^|[;,])\s*\{/;
  /** «Немає», ∅ і {} — порожня множина; а {∅} — ні: у ній один елемент. */
  function isNone(s) { var set = inside(s); return set === null ? NONE.test(s) : !set; }
  /** Відповідь одним словом: «немає» → none, «будь-яке» → all; інакше порожньо. */
  function word(s) { return isNone(s) ? 'none' : ALL.test(s) && !/крім|без\s/i.test(s) ? 'all' : ''; }
  /** Чи відповідь із книжки — лише це слово: «усі непарні числа й число 2», «точка або порожня множина» звіряє людина. */
  function onlyWord(s) { return /^[^,;]{1,40}$/.test(s) && !/\sабо\s/.test(s) && (isNone(s) || /(?:будь-?\s?як|довільн)[а-яіїєґ]*(?:\s+числ[а-яіїєґ]*)?$|^(?:усі|всі)(?:\s+числа)?$/i.test(s)); }
  /** Елементи-букви: байдуже, великі чи малі, українською чи латинкою. */
  function letters(s) { return s.toLowerCase().split(/[;,\s]+/).filter(Boolean).map(function (w) { return w.replace(/./g, function (c) { return LATIN[c] || c; }); }); }

  /** Вибір: «так» чи «ні», ∈ чи ∉, «необхідно» чи «достатньо», A чи B, кого більше, котрий рисунок. */
  var PAIRS = [['так', 'ні'], ['необхідно', 'достатньо'], ['A', 'B'], ['перших більше', 'порівну', 'других більше'], ['раціональне', 'ірраціональне'],
    ['перше', 'друге'], ['додатний', 'відʼємний'], ['додатне', 'відʼємне'], ['два додатні', 'два відʼємні', 'різних знаків'], ['а', 'б', 'в', 'г']];
  /* «б, є, ж» — котрі з перелічених в умові; одна літера — вибір кнопкою. */
  var LETTERED = /^[а-яіїєґ](?:\s*[,;]\s*[а-яіїєґ])+$/;
  function pick(s) {
    var of = PAIRS.filter(function (p) { return p.indexOf(s) >= 0; })[0], n = /^(?:(?!\\mid)[^а-яіїєґ])*\\(not)?in(?![a-z])\s*(?:\\mathbb|[A-Z])/i.exec(s);
    if (of) return { k: 'choice', v: s, of: of };
    return n ? { k: 'choice', v: n[1] ? '∉' : '∈', of: ['∈', '∉'] } : undefined;
  }
  /** Котре з них набрали; '' — не прочитати. */
  function picked(s) {
    if (/∉|\\notin|^не\s*належ/i.test(s)) return '∉';
    var t = s.toLowerCase();
    return /∈|\\in|^належ/i.test(s) ? '∈' : /^[abав]$/.test(t) ? (LATIN[t] || t).toUpperCase() : t;
  }
  /** «Порівняти неможливо». */
  var CANT = /неможлив|не\s+можна/i;

  /** Множини одна в одній, від найбільшої: «C ⊃ A ⊃ B» → CAB; «B ⊂ A ⊂ C» — те саме. */
  function order(s) {
    var t = letters(s.replace(/\\supset|⊃/g, ' ').replace(/\\subset|⊂/g, ' ')).join('').toUpperCase();
    return /\\subset|⊂/.test(s) ? t.split('').reverse().join('') : t;
  }

  /** «{b | b ≠ −4}» — те, що після риски. */
  function rule(s) { var m = /^\\?\{\s*[a-zа-я]\s*(?:\\mid|\|)\s*(.+?)\\?\}$/i.exec(s); return m ? m[1] : s; }
  /* Множину чисел видно з нескінченності, дужок і знаків; а (−2; 3) — проміжок лише тоді, коли в умові мова про проміжки. */
  var SPAN = /\\infty|∞|\\cup|∪|\[|[<>≤≥≠]|\\(?:leq?|geq?|neq?|lt|gt)(?:slant)?(?![a-z])|крім|\\mathbb\s*\{?R|\\in\s*\(/;
  function span(s, o) {
    var S = window.Spans, A = SPAN.test(s) || (o.span && /^\(/.test(s)) ? S.read(rule(s)) : null, dots = A && S.points(A);
    return !A ? undefined : S.all(A) ? { k: 'all' } : !dots ? { k: 'span', v: A } : dots.length ? { k: 'set', v: dots, look: 0 } : { k: 'none' };
  }

  /** Рівність чи нерівність двох виразів; ланцюжок c < 0 < b < a; самі числа — «більше чи менше». */
  function relation(s, o) {
    var R = chain(s), L = R.map(function (r) { return r.s; }), E = L.map(window.Plot.expr), op = R[1] && R[1].op;
    if (!op || !E.every(function (e) { return e.f; })) return undefined;
    if (R.length > 2) return { k: 'seq', v: L, op: op, strict: 1 };
    if (!E[0].vars.length && !E[1].vars.length) return { k: 'sign', v: op, ab: L };
    return op !== '=' || o.compare || bare(s) === s ? { k: 'rel', v: L, op: op, bare: op !== '=' || o.compare ? 1 : 0 } : undefined;
  }

  /** Перелік готових цілих чисел: іншого запису в них немає. */
  var WHOLE = /^[−-]?\d+(?:[;\s\\]+[−-]?\d+)*$/;
  /** Число, яке просять у певному вигляді (4√2, 3,4·10³), — вираз: 5,66 і 3400 йому рівні, та не те саме. */
  function shaped(s, o) { return o.form.length && !SEP.test(s) && s.indexOf('±') < 0 && (o.form.indexOf('std') >= 0 || /sqrt|√/.test(s)); }
  /* Як прочитати відповідь, по черзі: undefined — це не про неї, далі; null — порівнювати нічого. */
  var READ = [
    function (s) { return !s || /якщо|при /i.test(s) ? null : undefined; },
    pick,
    function (s) { return LETTERED.test(s) ? { k: 'items', v: letters(s) } : undefined; },
    function (s) { return /^[A-Z](?:\s*\\supset\s*[A-Z])+$/.test(s) ? { k: 'row', v: order(s) } : undefined; },
    function (s) { return CANT.test(s) && s.length < 40 ? { k: 'cant' } : undefined; },
    function (s) { return onlyWord(s) ? { k: word(s) } : undefined; },
    span,
    function (s) { var t = unitless(s), n = t !== s && list(t); return n ? { k: 'set', v: n, look: 0 } : undefined; },
    function (s) { return /[а-яіїєґ]{3}/i.test(s.replace(/або/g, '')) || /\\in\s*[([]/.test(s) ? null : undefined; },
    function (s) {
      var set = inside(s), n = set && list(set), p = set && points(set);
      return !set ? undefined : p ? { k: 'pts', v: p } : NESTED.test(set) ? null : n ? { k: 'set', v: n, b: 1 } : /[\\{}()]/.test(set) ? null : { k: 'items', v: letters(set) };
    },
    function (s, o) { var v = named(s) > 1 && values(s); return v ? { k: 'vals', v: v, swap: o.swap ? 1 : 0 } : v === null ? null : undefined; },
    function (s) { var p = points(s); return p ? { k: 'pts', v: p } : undefined; },
    function (s, o) { var L = o.order && exprs(s); return L && L.length > 1 ? { k: 'seq', v: L, op: o.order } : undefined; },
    function (s, o) { var n = !shaped(s, o) && list(s); return n ? { k: 'set', v: n, look: o.look && !WHOLE.test(s) ? 1 : 0 } : undefined; },
    relation,
    function (s, o) {
      var L = exprs(s), c = L && { k: L.length > 1 ? 'many' : 'expr', v: L.length > 1 ? L : L[0], form: o.form, look: o.look && !o.form.length ? 1 : 0 };
      return c;
    }
  ];

  /** «…, порядок 3» — про запис, а не про число. */
  var RANKED = /,?\s*порядок\D*?(-?\d+)\s*$/i;

  /**
   * Відповідь із книжки → { k, v }: set — числа (b — записані множиною), items — букви, pts — точки, vals — названі величини,
   * choice — одне з кількох (of), row — множини одна в одній, none, all, cant — «порівняти неможливо», span — множина чисел (Spans),
   * sign — порівняння чисел, rel — рівність чи нерівність двох виразів, seq — порядок, expr — вираз, many — кілька виразів.
   * null — порівнювати нічого (доведення, відповідь словами): тут людина судить сама.
   * o — що просили в умові (T.wants): form — яким має бути запис, look — рівне ще треба звірити очима,
   * span — мова про проміжки, order — порядок важить, compare — порівняти, only — умови на літери.
   */
  T.expect = function (answer, o) {
    var s = flat(answer), at = RANKED.exec(s), r, how = Object.assign({ form: o && o.factor ? ['factor'] : [] }, o);
    READ.some(function (read) { r = read(at ? s.slice(0, at.index) : s, how); return r !== undefined; });
    if (r && at) r.rank = +at[1];
    if (r && how.only && how.only.length) r.only = how.only;
    return r;
  };

  /** Між чим вибирати, коли відповідь — одне з кількох; інакше null. */
  T.choices = function (c) { return (c && c.of) || null; };

  /* Яким має бути запис — за словами умови; береться перше, що впізнали. */
  var FORM = [
    [/на (?:лінійні |прості )?множники|вигляді добутку|за дужки/i, ['factor']],
    [/ірраціональн[а-яіїєґ]* (?:в|у) знаменник/i, ['free', 'tidy']],
    [/множник[а-яіїєґ]* (?:з-під|під)(?![а-яіїєґ])/i, ['root']],
    [/стандартн[а-яіїєґ]* вигляд/i, ['std']],
    [/(?:не міст|без)[^.]*від.?ємн/i, ['noneg']],
    [/до (?:спільного |найменшого спільного |нового )?знаменник/i, ['den']],
    [/скорот/i, ['one', 'reduced']],
    [/виконайте (?:дії|дію|додавання|віднімання|множення|ділення|піднесення)|спрост|у вигляді (?:раціонального |нескоротного )?дробу|знайдіть (?:суму|різницю|добуток|частку)/i, ['one', 'reduced', 'tidy']]
  ];
  var BETWEEN = /нерівн|проміж|зміст|допустим|област[а-яіїєґ]* визначення|визначен/i, PLACE = /(?:^|[^а-яіїєґ])пар[аиу]?(?![а-яіїєґ])|точк|координат/i;

  /** Умови на літери з тексту — «якщо k ≤ 0», «0 < a < 1»: env → чи справджено. Літери, якої в env немає, вони не стосуються. */
  function limits(q) {
    var out = [];
    (q.match(/\$[^$]+\$/g) || []).forEach(function (m) {
      flat(m).split(SEP).forEach(function (part) {
        var R = /\\(?:infty|cup|in)(?![a-z])/.test(part) ? [] : chain(part), E = R.map(function (r) { return window.Plot.expr(r.s); });
        if (R.length < 2 || !E.every(function (e) { return e.f; }) || R.slice(1).some(function (r) { return !/[<>]/.test(r.op); })) return;
        out.push(function (env) {
          return E.some(function (e) { return e.vars.some(function (v) { return !(v in env); }); }) || R.slice(1).every(function (r, i) { return HOLDS[r.op](E[i].f(env), E[i + 1].f(env)); });
        });
      });
    });
    return out;
  }

  /** Чого чекати від цього пункту задачі: число, добуток чи саме такий запис. */
  T.wants = function (task, it) {
    var q = (task.q || '') + ' ' + (it.q || ''), form = FORM.filter(function (f) { return f[0].test(q); })[0], up = /порядку\s+(зростання|спадання)/i.exec(q);
    return T.expect(it.a, {
      form: form ? form[1] : [], look: /подайте|виділіть|запишіть у вигляді|замість зірочок|замініть/i.test(q) && !(form && form[1][0] === 'factor'), span: BETWEEN.test(q) && !PLACE.test(q),
      order: up ? (up[1].toLowerCase() === 'зростання' ? '<' : '>') : '', compare: /порівня/i.test(q), swap: !/x_\{?1/.test(q), only: limits(q)
    });
  };

  /* ============================================================
     Чи те саме
     ============================================================ */

  /** Відносна похибка: 1,6·10⁻⁹ — не 1,5·10⁻⁹. Лише поруч із нулем — звичайна. */
  function close(a, b, eps) { return Math.abs(a - b) <= eps * (a && b ? Math.max(Math.abs(a), Math.abs(b)) : 1); }
  var HOLDS = {
    '<': function (a, b) { return a < b; }, '>': function (a, b) { return a > b; }, '<=': function (a, b) { return a <= b; }, '>=': function (a, b) { return a >= b; },
    '=': function (a, b) { return close(a, b, 1e-9); }, '!=': function (a, b) { return !close(a, b, 1e-9); }
  };

  function kids(t) { return [t.a, t.b].filter(Boolean); }
  /** Чи є в дереві вузол, про який каже is. */
  function some(t, is) { return is(t) || kids(t).some(function (k) { return some(k, is); }); }
  function lettered(t) { return some(t, function (n) { return n.op === 'x' || n.op === 'v'; }); }
  function rooted(t) { return some(t, function (n) { return n.v === 'sqrt' || n.v === 'cbrt'; }); }
  function size(t) { return kids(t).reduce(function (n, k) { return n + size(k); }, 1); }
  /** Літери в показниках: їм — малі натуральні. */
  function powers(t, up) {
    if (!t.a) return up && (t.op === 'x' || t.op === 'v') ? [t.v || 'x'] : [];
    return powers(t.a, up).concat(t.b ? powers(t.b, up || t.op === '^') : []);
  }

  /* Проби: числа обох знаків, великі й малі, цілі й дробові — ті самі щоразу. */
  var RANGE = [[0.6, 1.9], [-20, 50], [-1.2, 2.4], [1, 8]];
  function probes(names, up, only) {
    var out = [], seed = 7;
    function rnd() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
    function some(v, i) {
      var r = RANGE[Math.floor(4 * rnd())], x = r[0] + r[1] * rnd();
      return up.indexOf(v) >= 0 ? 1 + Math.floor(6 * rnd()) : i % 3 ? x : Math.round(x) || 3;
    }
    for (var i = 0; i < 900 && out.length < 60; i++) {
      var env = {};
      names.forEach(function (v) { env[v] = some(v, i); });
      if (only.every(function (is) { return is(env); })) out.push(env);
    }
    return out;
  }
  function union(E) { return E.reduce(function (l, e) { return l.concat(e.vars.filter(function (v) { return l.indexOf(v) < 0; })); }, []); }
  function probesOf(E, only) { return probes(union(E), [].concat.apply([], E.map(function (e) { return powers(e.tree); })), only || []); }

  /** Найбільший із доданків: сума великих, що майже гасять одне одного, точною не буває. */
  function addends(t) {
    var fs = [];
    some(t, function (n) { if (n.op === '+' || n.op === '-') fs.push(window.Plot.code(n.a), window.Plot.code(n.b)); return false; });
    return function (env) { return fs.reduce(function (m, f) { var v = Math.abs(f(env)); return v > m && isFinite(v) ? v : m; }, 0); };
  }

  /** Чи два вирази — той самий вираз: порівнюємо на пробах, де обидва мають зміст. only — умови на літери. */
  T.same = function (a, b, only) {
    var E = [a, b].map(window.Plot.expr), seen = 0;
    if (!E[0].f || !E[1].f) return false;
    var top = E.map(function (e) { return addends(e.tree); });
    return probesOf(E, only).every(function (env) {
      var p = E[0].f(env), q = E[1].f(env);
      if (!isFinite(p) || !isFinite(q)) return true;
      seen++;
      return Math.abs(p - q) <= 1e-7 * Math.max(Math.abs(p), Math.abs(q)) + 1e-12 * Math.max(top[0](env), top[1](env));
    }) && seen > 0;
  };

  /** f(env) / g(env), коли це весь час одне й те саме число; інакше 0. Кілька проб біля нуля можуть хибити. */
  function steady(f, g, envs) {
    var r = envs.map(function (env) { return f(env) / g(env); }).filter(function (v) { return isFinite(v) && v; }).sort(function (a, b) { return a - b; }), mid = r[r.length >> 1];
    return r.length && r.filter(function (v) { return close(v, mid, 1e-6); }).length >= 0.85 * r.length ? mid : 0;
  }

  /* ============================================================
     Саме такий запис
     ============================================================ */

  /** Скільки в добутку множників із літерами чи коренями: (x−1)²(x+3) — три. Числа не рахуються. */
  function factors(t) {
    if (t.op === 'neg') return factors(t.a);
    if (t.op === '*' || t.op === '/') return factors(t.a) + factors(t.b);
    var k = t.op === '^' && !lettered(t.b) ? window.Plot.code(t.b)({}) : NaN;
    if (k === Math.round(k)) return factors(t.a) * Math.abs(k);
    return lettered(t) || rooted(t) ? 1 : 0;
  }
  /** Чисельник і знаменник добутку — переліками множників; знак байдужий. */
  function ratio(t) {
    if (t.op === 'neg') return ratio(t.a);
    if (t.op === '*' || t.op === '/') {
      var a = ratio(t.a), b = ratio(t.b), up = t.op === '*';
      return { n: a.n.concat(up ? b.n : b.d), d: a.d.concat(up ? b.d : b.n) };
    }
    return t.op === '^' && t.b.op === 'neg' ? { n: [], d: [{ op: '^', a: t.a, b: t.b.a }] } : { n: [t], d: [] };
  }
  /** Дріб із літерою в знаменнику — усередині суми, степеня чи іншого дробу. */
  function layered(t) {
    var R = ratio(t);
    return R.n.concat(R.d).some(function (x) { return some(x, function (n) { return (n.op === '/' && lettered(n.b)) || (n.op === '^' && n.b.op === 'neg' && lettered(n.a)); }); });
  }
  function product(L) { var fs = L.map(function (t) { return window.Plot.code(t); }); return function (env) { return fs.reduce(function (p, f) { return p * f(env); }, 1); }; }
  /** У скільки разів знаменник t більший за знаменник w; 0 — вони різні по суті. */
  function under(t, w) {
    var names = [], list = function (n) { if ((n.op === 'x' || n.op === 'v') && names.indexOf(n.v || 'x') < 0) names.push(n.v || 'x'); return false; };
    some(t, list); some(w, list);
    return Math.abs(steady(product(ratio(t).d), product(ratio(w).d), probes(names, powers(t).concat(powers(w)), [])));
  }
  function decimal(t) { return some(t, function (n) { return n.op === 'num' && n.v !== Math.round(n.v); }); }
  function negative(t) { return some(t, function (n) { return n.op === '^' && n.b.op === 'neg'; }); }
  /** Те, що стоїть під коренями. */
  function radicands(t) { var out = []; some(t, function (n) { if (n.v === 'sqrt' || n.v === 'cbrt') out.push(window.Plot.code(n.a)); return false; }); return out; }
  function standard(t) {
    var a = t.op === 'neg' ? t.a : t, m = a.op === '*' ? a.a : a, p = a.op === '*' ? a.b : null;
    return m.op === 'num' && m.v >= 1 && m.v < 10 && (!p || (p.op === '^' && p.a.op === 'num' && p.a.v === 10) || (p.op === 'num' && p.v === 10));
  }

  /* Рівне, але чи таке, як просили? Правило порівнює набране t із книжним w: чого немає в книжці, того й не вимагаємо. '' — усе гаразд. */
  var RULE = {
    factor: function (t, w) { return t.op === '+' || t.op === '-' ? 'це ще не добуток' : factors(t) < factors(w) ? 'можна розкласти далі' : ''; },
    one: function (t, w) { return layered(t) && !layered(w) ? 'це ще не один дріб' : ''; },
    reduced: function (t, w) { var r = under(t, w); return !r || (r > 1 + 1e-6 && !decimal(w)) ? 'дріб ще можна скоротити' : ''; },
    den: function (t, w) { return close(under(t, w), 1, 1e-6) ? '' : 'знаменник просили інший'; },
    noneg: function (t, w) { return negative(t) && !negative(w) ? 'лишився степінь із відʼємним показником' : ''; },
    free: function (t, w) { return ratio(t).d.some(rooted) && !ratio(w).d.some(rooted) ? 'у знаменнику лишився корінь' : ''; },
    root: function (t, w) {
      var W = radicands(w), envs = probes(['a', 'b', 'c', 'd', 'm', 'n', 'k', 'p', 'q', 'x', 'y', 'z', 't'], [], []);
      return radicands(t).every(function (f) { return W.some(function (g) { return close(steady(f, g, envs), 1, 1e-6); }); }) && (rooted(t) || !W.length) ? '' : 'під коренем має стояти інше';
    },
    std: function (t, w) { return standard(t) || !standard(w) ? '' : 'перший множник має бути від 1 до 10'; },
    tidy: function (t, w) { return size(t) > size(w) * 1.5 + 2 || (/^[+-]$/.test(t.op) && radicands(t).length > Math.max(radicands(w).length, 1)) ? 'можна записати коротше' : ''; }
  };
  function formed(c, src, own) {
    var t = window.Plot.expr(src).tree, w = window.Plot.expr(own).tree, bad = '';
    ((c.form && c.form.length ? c.form : null) || ['tidy']).some(function (r) { bad = RULE[r](t, w); return bad; });
    return bad ? not('form', 'Рівне, але ' + bad) : OK;
  }

  /* ============================================================
     Набране → правильно чи ні
     ============================================================ */

  var OK = { r: 'ok', say: 'Правильно' }, NO = { r: 'no', say: 'Не збігається' }, PART = { r: 'part', say: 'Правильно, але це ще не всі' }, NEAR = { r: 'near', say: 'Близько — а потрібна точна відповідь' };
  function not(r, say) { return { r: r, say: say }; }

  function unread(like) { return not('bad', 'Не можу прочитати — запишіть, наприклад: ' + (like || '3/4, −2; 5, (x−1)(x+4)')); }

  /** Два переліки: hit(очікуване, набране) — чи це воно. */
  function matchAll(want, got, hit) {
    var wrong = got.some(function (g) { return !want.some(function (w) { return hit(w, g); }); });
    var left = want.filter(function (w) { return !got.some(function (g) { return hit(w, g); }); }).length;
    return wrong ? NO : left ? PART : OK;
  }

  /** Чи це те саме число: два цілі — лише точно (1023457896 і …897 — різні), інакше з похибкою eps. */
  function alike(eps) { return function (w, g) { return Number.isInteger(w) && Number.isInteger(g) ? w === g : close(w, g, eps); }; }
  /** Числа проти чисел; трохи не те — скажемо, що близько. */
  function among(want, got) { var R = matchAll(want, got, alike(1e-9)); return R === NO && matchAll(want, got, alike(6e-3)) === OK ? NEAR : R; }
  /** Перелік чисел, набраний так; проміжок замість чисел — не те. */
  function numbers(c, s) {
    var got = list(s) || list(unitless(s)), A = !got && window.Spans.read(rule(s)), dots = A && window.Spans.points(A);
    return got || dots ? among(c.v, got || dots) : A ? NO : unread(c.b && '{1, 2, 3}');
  }
  var RANK = ['bad', 'no', 'near', 'part', 'ok'];

  /* ---------- Множина чисел ---------- */

  function near(A, B) { return A.at.length === B.at.length && A.gap.join() === B.gap.join() && A.at.every(function (x, i) { return close(x, B.at[i], 6e-3); }); }
  function at(x, y) { return x === y || close(x, y, 1e-9); }
  /** A — частина E цілими шматками: один із двох проміжків; одна з двох викинутих точок. */
  function partly(E, A) {
    var S = window.Spans, whole = S.parts(E), got = S.parts(A);
    if (E.gap.every(Boolean)) return A.gap.every(Boolean) && A.at.length > 0 && !A.on.some(Boolean) && A.at.every(function (x) { return E.at.some(function (e) { return at(e, x); }); });
    return got.length > 0 && got.every(function (p) { return whole.some(function (w) { return at(w.a, p.a) && at(w.b, p.b) && w.ia === p.ia && w.ib === p.ib; }); });
  }
  /** «1 > −a» і «a > −1»: про різні вирази, а кажуть те саме. */
  function says(E, A) {
    var L = [E, A].map(function (B) { return { e: window.Plot.expr(B.v), set: B }; }), ends = L.map(function (l) { return l.set.on.filter(Boolean).length; });
    var envs = probesOf([L[0].e, L[1].e]), half = envs.map(function (env) { return L.map(function (l) { return window.Spans.has(l.set, l.e.f(env)); }); });
    return ends[0] === ends[1] && half.every(function (h) { return h[0] === h[1]; }) && half.some(function (h) { return h[0]; });
  }
  function spanned(E, s) {
    var S = window.Spans, A = S.read(rule(s));
    if (!A) return unread('x < 3 або (−∞; 3)');
    if (A.v && E.v && !T.same(A.v, E.v)) return says(E, A) ? OK : NO;
    if (S.same(E, A)) return OK;
    if (A.gap.join() === E.gap.join() && near(E, A)) return A.on.join() === E.on.join() ? NEAR : not('no', 'Межі ті самі — перевірте, чи входять кінці');
    return partly(E, A) ? PART : NO;
  }

  /* ---------- Рівності, нерівності, порядок ---------- */

  function between(L) { var E = L.map(window.Plot.expr); return { E: E, f: function (env) { return E[0].f(env) - E[1].f(env); } }; }
  /** Той самий знак, хоч би з якого боку писали: вирази мають відрізнятися сталим множником. */
  function related(c, s) {
    var R = chain(s), op = onlySign(s), L = R.map(function (r) { return r.s; });
    if (op && c.bare) return op === c.op ? OK : NO;
    if (R.length !== 2 || !L.every(function (x) { return window.Plot.expr(x).f; })) return unread(c.op === '=' ? 'x² − 5x + 6 = 0' : 'a > b');
    var W = between(c.v), G = between(L), envs = probesOf(W.E.concat(G.E), c.only), r = steady(G.f, W.f, envs);
    if (c.op === '=') return R[1].op !== '=' || !r ? NO : close(Math.abs(r), 1, 1e-6) ? OK : not('look', 'Рівносильне. Чи саме такі коефіцієнти просили — звірте з відповіддю');
    return R[1].op.length === c.op.length && envs.every(function (env) { var w = W.f(env), g = G.f(env); return !(w && g) || HOLDS[c.op](w, 0) === HOLDS[R[1].op](g, 0); }) ? OK : NO;
  }
  /** Порядок: ланцюжок знаків чи перелік. */
  function sequence(c, s) {
    var R = chain(s), ops = R.slice(1).map(function (r) { return r.op; }), got = ops.length ? R.map(function (r) { return r.s; }) : exprs(s);
    if (!got || got.some(function (x) { return !window.Plot.expr(x).f; })) return unread('a < b < c');
    if (ops.some(function (op) { return op !== ops[0]; })) return NO;
    if (ops.length && ops[0].charAt(0) !== c.op.charAt(0)) got.reverse();
    if (ops.length && c.strict && ops[0].length !== c.op.length) return NO;
    var hit = function (w, g) { return T.same(w, g, c.only); };
    if (matchAll(c.v, got, hit) !== OK || got.length !== c.v.length) return NO;
    return c.v.every(function (w, i) { return hit(w, got[i]); }) ? OK : not('no', 'Ті самі, але порядок інший');
  }

  /* ---------- Названі величини ---------- */

  function equal(w, g) { return typeof w === 'number' && typeof g === 'number' ? close(w, g, 1e-9) : T.same(String(w), String(g)); }
  function valued(want, got) { return matchAll(Object.keys(want), Object.keys(got), function (w, g) { return w === g && equal(want[w], got[g]); }); }

  var JUDGE = {
    none: function (c, s) { var A = window.Spans.read(rule(s)); return A && window.Spans.none(A) ? OK : NO; },
    all: function (c, s) { var A = window.Spans.read(rule(s)); return A && window.Spans.all(A) ? OK : NO; },
    cant: function (c, s) { return onlySign(s) || chain(s).length > 1 ? NO : unread('порівняти неможливо'); },
    choice: function (c, s) { var got = c.of.indexOf(s) >= 0 ? s : picked(s); return got === c.v ? OK : c.of.indexOf(got) >= 0 ? NO : unread(c.of.join(' або ')); },
    span: function (c, s) { return spanned(c.v, s); },
    /* У множині «0,1» — чи то 0,1, чи то 0 і 1: беремо те читання, що ближче до правди. */
    set: function (c, s) {
      var t = inside(s) || s;
      if (NESTED.test(t)) return NO;
      var R = numbers(c, t), split = c.b ? numbers(c, t.replace(/,(?=\S)/g, ';')) : R;
      return RANK.indexOf(split.r) > RANK.indexOf(R.r) ? split : R;
    },
    items: function (c, s) { return matchAll(c.v, letters((inside(s) || s).replace(/\)/g, ' ').replace(/\s(?:і|та)\s/g, ' ')), function (w, g) { return w === g; }); },
    row: function (c, s) { var got = order(s); return got.length !== c.v.length ? unread('C ⊃ A ⊃ B') : got === c.v ? OK : NO; },
    pts: function (c, s) {
      var got = points(s) || points('(' + s.replace(/,\s/g, ';') + ')');
      return got ? matchAll(c.v, got, function (w, g) { return w.length === g.length && w.every(function (x, i) { return close(x, g[i], 1e-9); }); }) : unread('(3; −2)');
    },
    vals: function (c, s) {
      var names = Object.keys(c.v), L = /=/.test(s) ? null : exprs(s), got = values(s), swapped;
      if (L && L.length === names.length) { got = {}; names.forEach(function (n, i) { got[n] = worth(L[i]); }); }       // без назв — у тому порядку, як питали
      if (!got) return unread('a = 3, b = −2');
      if (c.swap && 'x1' in got && 'x2' in got) swapped = valued(c.v, Object.assign({}, got, { x1: got.x2, x2: got.x1 }));      // котрий корінь перший — домовленість
      return swapped === OK ? OK : valued(c.v, got);
    },
    sign: function (c, s) {
      var R = chain(s), op = onlySign(s) || (R.length === 2 ? R[1].op : '');
      if (!op) return unread();
      return (R.length === 2 && R[0].s && T.same(R[0].s, c.ab[1]) && !T.same(R[0].s, c.ab[0]) ? FLIP[op] : op) === c.v ? OK : NO;
    },
    rel: related,
    seq: sequence,
    many: function (c, s) {
      var got = exprs(s), hit = function (w, g) { return T.same(w, g, c.only); }, R = got ? matchAll(c.v, got, hit) : unread(), bad;
      if (R !== OK) return R;
      got.some(function (g) { bad = formed(c, g, c.v.filter(function (w) { return hit(w, g); })[0]); return bad !== OK; });
      return bad;
    },
    expr: function (c, s) {
      var src = plain(bare(s)), a = num(c.v), b = num(src);
      if (!window.Plot.expr(src).f) return exprs(s) ? NO : unread();
      if (!T.same(c.v, src, c.only)) return alike(6e-3)(a, b) ? NEAR : NO;
      return formed(c, src, c.v);
    }
  };

  /** Набране проти очікуваного: { r: ok | part | near | form | look | no | bad, say } */
  T.check = function (c, typed) {
    var s = flat(typed), at = RANKED.exec(s), w = word(s);
    if (!s) return unread();
    if (at && c.rank !== undefined && +at[1] !== c.rank) return NO;
    if (CANT.test(s)) return c.k === 'cant' ? OK : NO;
    if (w && c.k !== 'span') return c.k === w ? OK : NO;
    var R = JUDGE[c.k](c, at ? s.slice(0, at.index) : s);
    return c.look && (R === OK || R.r === 'form') ? not('look', 'Рівне. Чи саме такий запис просили — звірте з відповіддю') : R;
  };

  /* ============================================================
     Позначки й повторення
     ============================================================

     Запис пункту: t — { номер задачі: [як, день, скільки разів поспіль сам,
     день повторення] }. День — від 01.01.2026: у базі тисячі таких записів.

     Самі — повторювати нічого. З підказкою — за три дні, не вийшло —
     завтра; далі — за тиждень, поки двічі поспіль не вийде самим. */

  var AFTER = { hint: 3, no: 1 }, AGAIN = 7, ENOUGH = 2;

  function dayNo(iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 864e5); }

  /** Нові позначки пункту (старі не чіпаємо). how: ok — сам, hint — з підказкою, no — не вийшло, '' — зняти. */
  T.mark = function (marks, n, how, today) {
    var out = Object.assign({}, marks), was = out[n], d = dayNo(today);
    if (!how) { delete out[n]; return out; }
    var k = how === 'ok' && was && was[3] ? was[2] + 1 : 0;
    out[n] = [how, d, k, how !== 'ok' ? d + AFTER[how] : k && k < ENOUGH ? d + AGAIN : 0];
    return out;
  };

  /** Що пора повторити: [{ id, n }], найдавніше — перше. recs — { id пункту: запис }. */
  T.due = function (recs, today) {
    var d = dayNo(today), out = [];
    Object.keys(recs).forEach(function (id) {
      var t = recs[id].t || {};
      Object.keys(t).forEach(function (n) { if (t[n][3] && t[n][3] <= d) out.push({ id: id, n: n, at: t[n][3] }); });
    });
    return out.sort(function (a, b) { return a.at - b.at; }).map(function (x) { return { id: x.id, n: x.n }; });
  };

  T.stat = function (rec) {
    var out = { ok: 0, hint: 0, no: 0, seen: 0 }, t = (rec && rec.t) || {};
    Object.keys(t).forEach(function (n) { out[t[n][0]]++; out.seen++; });
    return out;
  };

  /** Перша задача пункту, якої ще не брали; null — усі. */
  T.next = function (point, rec) {
    var t = (rec && rec.t) || {}, q = point.ts.filter(function (x) { return !t[x.n]; })[0];
    return q ? q.n : null;
  };

  /** У книжці задачі йдуть парами: класна (чорна) і домашня (зелена) — та сама думка, інші числа. */
  T.twin = function (point, n) {
    var L = point.ts, i = L.map(function (x) { return x.n; }).indexOf(n), t = L[i], o = t && L[t.home ? i - 1 : i + 1];
    return o && !o.home !== !t.home ? o.n : null;
  };

  window.Trainer = T;
})();
