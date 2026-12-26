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
     Відповідь із книжки → що порівнювати
     ============================================================ */

  var NONE = /нема|не має|порожн|жодн|не існує|(?:^|=)\s*(?:∅|\\varnothing)\s*$/i, ALL = /будь-?\s?як|усі|всі|довільн/i;
  var PAIR = /\(([^();]+(?:;[^();]+)+)\)/g;

  /** Чистий рядок: без доларів і тонких проміжків, мінус звичайний. */
  function flat(s) {
    return String(s == null ? '' : s).replace(/\\[;, ]/g, ' ').replace(/\$/g, '').replace(/[−–]/g, '-').replace(/\\pm/g, '±').trim().replace(/\.$/, '');
  }

  function num(s) {
    var e = window.Plot.expr(window.Plot.plainTex(s));
    return e.f && !e.vars.length ? e.f({}) : NaN;
  }

  /** «x = 3», «x₁ = 3» → «3». */
  function bare(s) { return s.replace(/^\s*[A-Za-zа-яіїєґ](?:_?\{?[\d₀-₉]\}?)?\s*=/i, '').trim(); }

  /** Скільки різних величин названо: x₁ = 2; x₂ = 3 — одна, x = 2, y = 3 — дві. */
  function named(s) { return new Set(s.match(/[A-Za-z](?=(?:_?\{?[\d₀-₉]\}?)?\s*=)/g) || []).size; }

  /** Перелік чисел: через «;», «або», «і», через кому з пробілом; ±3 — двоє. null — є не число. */
  function list(s) {
    var out = [];
    s.split(/;|,\s|\s(?:або|і|й|та|or|and)\s/i).forEach(function (part) {
      var t = bare(part), v = num(t.replace(/^±/, ''));
      out.push(v);
      if (/^±/.test(t)) out.push(-v);
    });
    return out.some(isNaN) ? null : out;
  }

  /** Точки: (3; −2); (0; 1). */
  function points(s) {
    var out = [];
    s.replace(PAIR, function (_, inner) { out.push(inner.split(';').map(function (x) { return num(bare(x)); })); return ''; });
    return out.length && !out.some(function (p) { return p.some(isNaN); }) ? out : null;
  }

  /** Названі числа: a = 3, b = −2 → { a: 3, b: −2 }; null — десь не «літера = число» чи літера двічі. */
  var LATIN = { а: 'a', в: 'b', с: 'c', х: 'x', у: 'y', к: 'k', м: 'm', е: 'e', о: 'o', р: 'p', т: 't', н: 'h', і: 'i' };
  function values(s) {
    var out = {}, bad = false;
    s.split(/;|,\s|\s(?:і|й|та|and)\s/i).forEach(function (part) {
      var m = /^\s*([A-Za-zа-я])\s*=(.+)$/i.exec(part), n = m && (LATIN[m[1].toLowerCase()] || m[1]), v = m ? num(m[2]) : NaN;
      if (isNaN(v) || n in out) bad = true; else out[n] = v;
    });
    return bad ? null : out;
  }

  /** Порівняння двох чисел чи виразів; «x > 1», «1 < x ≤ 7» — проміжок, а не порівняння. */
  function sign(s) {
    var m = /^([^<>]*)([<>])([^<>]*)$/.exec(s);
    return m && !/\\[lg]e|[≤≥]/.test(s) && !/^\s*[a-z]\s*$/i.test(m[1]) ? m[2] : null;
  }

  /** Множина в дужках: «A = {0, 1}», «A ∩ B = {0, 1}» → «0, 1»; дужок немає — null. */
  function inside(s) { var m = /^(?:[A-ZА-Я]\s*(?:(?:\\cap|\\cup|\\setminus|[∩∪∖\\])\s*[A-ZА-Я]\s*)?=\s*)?\\?\{(.*)\}$/.exec(s); return m ? m[1].replace(/\\$/, '').trim() : null; }
  /** Множина в множині: {1} і {{1}} — різне, хоч число всередині те саме. */
  var NESTED = /\\\{|(?:^|[;,])\s*\{/;
  /** «Немає», ∅ і {} — порожня множина; а {∅} — ні: у ній один елемент. */
  function isNone(s) { var set = inside(s); return set === null ? NONE.test(s) : !set; }
  /** Відповідь одним словом: «немає» → none, «будь-яке» → all; інакше порожньо. */
  function word(s) { return isNone(s) ? 'none' : ALL.test(s) ? 'all' : ''; }
  /** Чи відповідь із книжки — лише це слово: «усі непарні числа й число 2», «точка або порожня множина» звіряє людина. */
  function onlyWord(s) { return /^[^,;]{1,40}$/.test(s) && !/\sабо\s/.test(s) && (isNone(s) || /(?:будь-?\s?як|довільн)[а-яіїєґ]*(?:\s+числ[а-яіїєґ]*)?$|^(?:усі|всі)(?:\s+числа)?$/i.test(s)); }
  /** Елементи-букви: байдуже, великі чи малі, українською чи латинкою. */
  function letters(s) { return s.toLowerCase().split(/[;,\s]+/).filter(Boolean).map(function (w) { return w.replace(/./g, function (c) { return LATIN[c] || c; }); }); }

  /** Вибір: «так» чи «ні», ∈ чи ∉, «необхідно» чи «достатньо», A чи B, кого більше. */
  var PAIRS = [['так', 'ні'], ['необхідно', 'достатньо'], ['A', 'B'], ['перших більше', 'порівну', 'других більше']];
  function pick(s) {
    var of = PAIRS.filter(function (p) { return p.indexOf(s) >= 0; })[0], n = /^(?:(?!\\mid)[^а-яіїєґ])*\\(not)?in\s*(?:\\mathbb|[A-Z])/i.exec(s);
    if (of) return { k: 'choice', v: s, of: of };
    return n ? { k: 'choice', v: n[1] ? '∉' : '∈', of: ['∈', '∉'] } : undefined;
  }
  /** Котре з них набрали; '' — не прочитати. */
  function picked(s) {
    if (/∉|\\notin|^не\s*належ/i.test(s)) return '∉';
    var t = s.toLowerCase();
    return /∈|\\in|^належ/i.test(s) ? '∈' : /^[abав]$/.test(t) ? (LATIN[t] || t).toUpperCase() : t;
  }

  /** Множини одна в одній, від найбільшої: «C ⊃ A ⊃ B» → CAB; «B ⊂ A ⊂ C» — те саме. */
  function order(s) {
    var t = letters(s.replace(/\\supset|⊃/g, ' ').replace(/\\subset|⊂/g, ' ')).join('').toUpperCase();
    return /\\subset|⊂/.test(s) ? t.split('').reverse().join('') : t;
  }

  /** Перелік готових цілих чисел: іншого запису в них немає. */
  var WHOLE = /^[−-]?\d+(?:[;\s\\]+[−-]?\d+)*$/;
  /* Як прочитати відповідь, по черзі: undefined — це не про неї, далі; null — порівнювати нічого. */
  var READ = [
    function (s) { return !s || /якщо|при /i.test(s) ? null : undefined; },
    pick,
    function (s) { return /^[A-Z](?:\s*\\supset\s*[A-Z])+$/.test(s) ? { k: 'row', v: order(s) } : undefined; },
    function (s) { return onlyWord(s) ? { k: word(s) } : undefined; },
    function (s) { return /[а-яіїєґ]{3}/i.test(s.replace(/або/g, '')) || /\\in\s*[([]/.test(s) ? null : undefined; },
    function (s) {
      var set = inside(s), n = set && list(set), p = set && points(set);
      return !set ? undefined : p ? { k: 'pts', v: p } : NESTED.test(set) ? null : n ? { k: 'set', v: n, b: 1 } : /[\\{}()]/.test(set) ? null : { k: 'items', v: letters(set) };
    },
    function (s) { var v = named(s) > 1 && values(s); return v ? { k: 'vals', v: v } : v === null ? null : undefined; },
    function (s) { var p = points(s); return p ? { k: 'pts', v: p } : undefined; },
    function (s, o) { var n = list(s); return n ? { k: 'set', v: n, look: o.look && !WHOLE.test(s) ? 1 : 0 } : undefined; },
    function (s) { return sign(s) ? { k: 'sign', v: sign(s) } : undefined; },
    function (s, o) {
      var src = window.Plot.plainTex(bare(s));
      return window.Plot.expr(src).f ? { k: 'expr', v: src, f: o.factor ? 1 : 0, look: o.look ? 1 : 0 } : null;
    }
  ];

  /**
   * Відповідь із книжки → { k, v }: set — числа (b — записані множиною), items — букви, pts — точки, vals — названі числа,
   * choice — одне з кількох (of), row — множини одна в одній, none, all, sign — «більше чи менше», expr — вираз.
   * null — порівнювати нічого (доведення, відповідь словами): тут людина судить сама.
   * o.factor — просили розкласти на множники: рівного мало, має бути добуток.
   * o.look — просили саме такий запис (сума квадратів, дріб): рівне ще треба звірити очима.
   */
  T.expect = function (answer, o) {
    var s = flat(answer), r;
    READ.some(function (read) { r = read(s, o || {}); return r !== undefined; });
    return r;
  };

  /** Між чим вибирати, коли відповідь — одне з кількох; інакше null. */
  T.choices = function (c) { return (c && c.of) || null; };

  /** Чого чекати від цього пункту задачі: число, добуток чи саме такий запис. */
  T.wants = function (task, it) {
    var q = (task.q || '') + ' ' + (it.q || ''), f = /на множники|вигляді добутку|за дужки/i.test(q);
    return T.expect(it.a, { factor: f, look: !f && /подайте|виділіть|запишіть у вигляді|замість зірочок|замініть/i.test(q) });
  };

  /* ============================================================
     Набране → правильно чи ні
     ============================================================ */

  function close(a, b, eps) { return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b)); }

  /** Чи два вирази — той самий вираз: порівнюємо в кількох «випадкових» точках. */
  T.same = function (a, b) {
    var A = window.Plot.expr(a), B = window.Plot.expr(b), seen = 0;
    if (!A.f || !B.f) return false;
    var vars = A.vars.concat(B.vars), x = 0.37;
    for (var i = 0; i < 40 && seen < 6; i++) {
      var env = {};
      vars.forEach(function (v) { x = (x * 7.13 + 0.219) % 1; env[v] = 0.6 + 1.9 * x; });
      var p = A.f(env), q = B.f(env);
      if (isNaN(p) !== isNaN(q)) return false;
      if (isNaN(p)) continue;
      if (!close(p, q, 1e-7)) return false;
      seen++;
    }
    return seen > 0;
  };

  /** Скільки в добутку множників із літерами: (x−1)²(x+3) — три. Числа не рахуються. */
  function factors(t) {
    if (t.op === 'neg') return factors(t.a);
    if (t.op === '*' || t.op === '/') return factors(t.a) + factors(t.b);
    if (t.op === '^' && t.b.op === 'num' && t.b.v === Math.round(t.b.v)) return factors(t.a) * t.b.v;
    return lettered(t) ? 1 : 0;
  }
  function kids(t) { return [t.a, t.b].filter(Boolean); }
  function lettered(t) { return t.op === 'x' || t.op === 'v' || kids(t).some(lettered); }
  function size(t) { return kids(t).reduce(function (n, k) { return n + size(k); }, 1); }

  var OK = { r: 'ok', say: 'Правильно' }, NO = { r: 'no', say: 'Не збігається' };
  function not(r, say) { return { r: r, say: say }; }

  function unread(like) { return not('bad', 'Не можу прочитати — запишіть, наприклад: ' + (like || '3/4, −2; 5, (x−1)(x+4)')); }

  /** Два переліки: hit(очікуване, набране) — чи це воно. */
  function matchAll(want, got, hit) {
    var wrong = got.some(function (g) { return !want.some(function (w) { return hit(w, g); }); });
    var left = want.filter(function (w) { return !got.some(function (g) { return hit(w, g); }); }).length;
    return wrong ? NO : left ? not('part', 'Правильно, але це ще не всі') : OK;
  }

  /** Чи це те саме число: два цілі — лише точно (1023457896 і …897 — різні), інакше з похибкою eps. */
  function alike(eps) { return function (w, g) { return Number.isInteger(w) && Number.isInteger(g) ? w === g : close(w, g, eps); }; }
  /** Перелік чисел, набраний так. */
  function numbers(c, s) {
    var got = list(s);
    if (!got) return unread(c.b && '{1, 2, 3}');
    var R = matchAll(c.v, got, alike(1e-9));
    return R === NO && matchAll(c.v, got, alike(6e-3)) === OK
      ? not('near', 'Близько — а потрібна точна відповідь') : R;
  }
  var RANK = ['bad', 'no', 'near', 'part', 'ok'];

  var JUDGE = {
    none: function () { return NO; },
    all: function () { return NO; },
    choice: function (c, s) { var got = picked(s); return got === c.v ? OK : c.of.indexOf(got) >= 0 ? NO : unread(c.of.join(' або ')); },
    /* У множині «0,1» — чи то 0,1, чи то 0 і 1: беремо те читання, що ближче до правди. */
    set: function (c, s) {
      var t = inside(s) || s;
      if (NESTED.test(t)) return NO;
      var R = numbers(c, t), split = c.b ? numbers(c, t.replace(/,(?=\S)/g, ';')) : R;
      return RANK.indexOf(split.r) > RANK.indexOf(R.r) ? split : R;
    },
    items: function (c, s) { return matchAll(c.v, letters(inside(s) || s), function (w, g) { return w === g; }); },
    row: function (c, s) { var got = order(s); return got.length !== c.v.length ? unread('C ⊃ A ⊃ B') : got === c.v ? OK : NO; },
    pts: function (c, s) {
      var got = points(s) || points('(' + s.replace(/,\s/g, ';') + ')');
      return got ? matchAll(c.v, got, function (w, g) { return w.length === g.length && w.every(function (x, i) { return close(x, g[i], 1e-9); }); }) : unread('(3; −2)');
    },
    vals: function (c, s) {
      var names = Object.keys(c.v), plain = /=/.test(s) ? null : list(s), got = values(s);
      if (plain && plain.length === names.length) { got = {}; names.forEach(function (n, i) { got[n] = plain[i]; }); }       // самі числа — у тому порядку, як питали
      return got ? matchAll(names, Object.keys(got), function (w, g) { return w === g && close(c.v[w], got[g], 1e-9); }) : unread('a = 3, b = −2');
    },
    sign: function (c, s) {
      var got = sign(s) || (/менш/i.test(s) ? '<' : /більш/i.test(s) ? '>' : '');
      return !got ? unread() : got === c.v ? OK : NO;
    },
    expr: function (c, s) {
      var src = window.Plot.plainTex(bare(s)), e = window.Plot.expr(src), want = window.Plot.expr(c.v).tree;
      if (!e.f) return unread();
      if (!T.same(c.v, src)) return NO;
      if (!c.f) return size(e.tree) > size(want) * 1.5 + 2 ? not('form', 'Рівне, але можна записати коротше') : OK;
      var n = factors(e.tree), sum = e.tree.op === '+' || e.tree.op === '-';
      return sum ? not('form', 'Рівне, але це ще не добуток') : n < factors(want) ? not('form', 'Рівне, але можна розкласти далі') : OK;
    }
  };

  /** Набране проти очікуваного: { r: ok | part | near | form | no | bad, say } */
  T.check = function (c, typed) {
    var s = flat(typed);
    if (!s) return unread();
    var w = word(s);
    if (w) return c.k === w ? OK : NO;
    var R = JUDGE[c.k](c, s);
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
