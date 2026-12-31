/* Дріб — завжди з горизонтальною рискою.

   22.12.26: «символ дробу усюди має бути горизонтальним! усюди!!!!»

   А приходить він звідусіль із похилою: її ставлять із клавіатури в написі на дошці, вона стоїть у
   задачниках, у формулі графіка, у числах на осі. Тут — одне рішення на весь «Вектор»: де в рядку дріб,
   що в ньому чисельник і що знаменник. Показують його троє:
     Frac.tex(s)  — набірникові формул (mathfmt.js): a/b → \frac{a}{b};
     Frac.html(s) — сторінкам: речення, у якому є дроби;
     Frac.put(ctx, s, x, y) — полотну дошки, замість ctx.fillText.

   Не кожна риска — дріб: км/год, та/або, 12/05/2026, адреси сайтів і Z/nZ лишаються, як є. Щоб риска
   лишилась рискою у формулі, пишуть \slash. */

(function () {
  'use strict';

  var F = {};
  var HAS = /[\/⁄∕¼½¾⅐-⅞]|\\over(?![a-z])/;                   // чи є тут узагалі що перетворювати
  var LAID = /[\^_√∛]/;                                          // а це — лише у формулі графіка (o.strict)

  /* ---------- Рядок → шматки ----------
     k — вид: n число, a літери, f функція, g дужка з усім умістом, b корінь чи готовий дріб, w слово,
     s пропуск, / риска, o решта. out — що показувати: рядки й вузли { k: 'frac' | 'par' | 'sup' | 'sub' | 'root' }.
     num — суто числовий: тоді «1/2ah» — це ½·ah, а «b/2a» — b/(2a). */

  var GREEK = 'alpha|beta|gamma|delta|(?:var)?epsilon|zeta|eta|(?:var)?theta|iota|kappa|lambda|mu|nu|xi|pi|(?:var)?rho|sigma|tau|upsilon|' +
    '(?:var)?phi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Phi|Psi|Omega|ell|hbar|infty|partial|nabla|angle|triangle';
  var TRIG = 'cosec|sinh|cosh|tanh|(?:arc)?(?:sin|cos|tg|ctg|tan|cot|sec|csc)|cis';

  var READ = [
    // адреса сайту чи код малюнка всередині речення — одним шматком, без розбору
    [/https?:\/\/\S+|www\.\S+|[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|ua|edu|gov|io)\/\S*|\[asy\][\s\S]*?\[\/asy\]/y, function (m, o) { return o.tex ? null : piece('w', m); }],
    [/\\(?:begin|end)\s*\{[^{}]*\}(?:\{[^{}]*\})?|\/\/+|\\\\|\\slash(?![a-z])/y, function (m) { return piece('o', m); }],
    [/(?:[ \t\u00A0\u2009\u202F~]|\\[,;:! ]|\\q?quad(?![a-z]))+/y, function (m) { return piece('s', m); }],
    [/[\/⁄∕]/y, function (m) { return piece('/', m); }],
    [/[¼½¾⅐-⅞]/y, vulgar],
    [/\d+(?:(?:\.|\{,\}|,)\d+)?/y, number],
    [new RegExp('\\\\?(?:' + TRIG + '|ln|lg|log|exp|sh|ch|th)(?![a-z]{3})|\\\\operatorname\\s*\\{[^{}]*\\}', 'y'), function (m) { return piece('f', m); }],
    [new RegExp('\\\\(?:' + GREEK + ')(?![a-zA-Z])|[α-ωΑ-Ω∂∇∆∠△∞]', 'y'), function (m) { return piece('a', m, /^(?:\\pi|π)$/.test(m[0])); }],
    [/[A-Za-z]+/y, function (m, o) { return piece(o.tex || o.strict || (/^(?:[A-Za-z]{1,3}|[A-Z]{4})$/.test(m[0]) && !WORDS.test(m[0])) ? 'a' : 'w', m); }],
    // «х/2» і «АВ/ВС», набрані українською розкладкою: літери-двійники — теж літери
    [/[А-Яа-яЁёІіЇїЄєҐґ][А-Яа-яЁёІіЇїЄєҐґʼ'’-]*/y, function (m) { return piece(/^(?:[ахусео]|[АВСЕНІКМОРТХУ]{1,3})$/.test(m[0]) ? 'a' : 'w', m); }],
    [/[⁰¹²³⁴-⁹ⁿᵏᵐ]*[√∛∜]/y, unicodeRoot],
    [/\\(?:[dtc]?frac|[dt]?binom|sqrt|over(?:line|rightarrow|brace)|under(?:line|brace)|wide(?:hat|bar|tilde)|vec|hat|bar|tilde|d?dot|math[a-z]+|boldsymbol|arc|text[a-z]*|mbox)(?![a-zA-Z])/y, command],
    [/\\left(?![a-z])|\\[l](?:floor|ceil|vert|Vert|angle|brace|brack)(?![a-z])|\\\{|[([{⌊⌈⟨]/y, group],
    [/\|/y, modulus],
    [/\\[a-zA-Z]+|\\[\s\S]|[\s\S]/y, function (m) { return piece('o', m); }]
  ];

  // короткі англійські слова й скорочення одиниць — не добуток літер
  var WORDS = /^(?:and|or|he|she|his|her|him|is|it|its|in|on|at|to|by|we|us|if|no|yes|not|the|for|one|all|km|kg|cm|mm|dm|ft|mi|ml)$/i;

  function at(re, s, i) { re.lastIndex = i; return re.exec(s); }
  function piece(k, m, num) { return { k: k, out: [m[0]], end: m.index + m[0].length, num: !!num }; }
  function number(m, o) {
    // «26,1/a» у формулі — перелік, а «0,5/2» у реченні — десятковий дріб
    if (o.tex && /,/.test(m[0]) && !/\{/.test(m[0])) m[0] = m[0].split(',')[0];
    return piece('n', m, true);
  }
  function vulgar(m) {
    var p = m[0].normalize('NFKD').split('⁄');                 // ½ → 1⁄2
    return { k: 'n', out: [{ k: 'frac', n: [p[0]], d: [p[1]] }], end: m.index + 1, num: true };
  }

  // дужки парами; пропущену чи зайву не вигадуємо — тоді це просто знак
  var BRACKET = /\\(left|right)(?![a-z])\s*(?:\\[a-zA-Z]+|\\[^a-zA-Z]|[^\\])|\\([lr])(?:floor|ceil|vert|Vert|angle|brace|brack)(?![a-z])|\\[^a-zA-Z]|[()[\]{}⌊⌋⌈⌉⟨⟩]/g;
  function side(m) {
    if (m[1]) return m[1] === 'left' ? 1 : -1;
    if (m[2]) return m[2] === 'l' ? 1 : -1;
    var c = m[0].slice(-1);
    return m[0].length > 1 && !/[{}]/.test(c) ? 0 : '([{⌊⌈⟨'.indexOf(c) >= 0 ? 1 : -1;
  }

  /** Пара дужці, що відкривається в s[i]: { o, c — самі дужки, a, b — межі змісту, end } чи null. */
  F.pair = function (s, i) {
    var re = new RegExp(BRACKET.source, 'g'), depth = 0, first = null, m;
    re.lastIndex = i;
    while ((m = re.exec(s))) {
      if (!first) { if (m.index !== i || side(m) < 1) return null; first = m; }
      depth += side(m);
      if (!depth) return { o: first[0], c: m[0], a: i + first[0].length, b: m.index, end: re.lastIndex };
    }
    return null;
  };

  function group(m, o, s) {
    var p = F.pair(s, m.index);
    return p && enclosed(p, s, o);
  }

  /* Модуль: друга риска — перша, між якою й цією зміст сам себе закриває. «P(A|B)», «a | b» — не модуль. */
  function modulus(m, o, s) {
    for (var i = m.index + 1, j = s.indexOf('|', i); j > 0; j = s.indexOf('|', j + 1)) {
      var inner = s.slice(i, j);
      if (/^[^\s=<>≤≥,;]/.test(inner) && !/[-−+·*=(,;]\s*$/.test(inner) && inner.split('|').length % 2) return enclosed({ o: '|', c: '|', a: i, b: j, end: j + 1 }, s, o);
    }
    return null;
  }

  function enclosed(p, s, o) {
    var inner = F.tree(s.slice(p.a, p.b), o), tall = !o.tex && !plain(inner);
    return { k: 'g', inner: inner, round: /^(?:\\left\s*)?[({]$/.test(p.o) && /[)}]$/.test(p.c), end: p.end,
      out: tall ? [{ k: 'par', o: p.o.slice(-1), c: p.c.slice(-1), in: inner }] : [p.o].concat(inner, p.c) };
  }

  // ∛ і ∜ — корені з показником, записаним у самому знаку
  function rootOf(sign) { return { '∛': '³', '∜': '⁴' }[sign] || sign.slice(0, -1); }

  function unicodeRoot(m, o, s) {
    var i = m.index + m[0].length, p = /[({]/.test(s.charAt(i)) && F.pair(s, i);
    function root(inner) { return [{ k: 'root', i: rootOf(m[0]), in: inner }]; }
    if (p) {
      var inner = F.tree(s.slice(p.a, p.b), o);
      return { k: 'b', num: /^[\d\s.,]*$/.test(s.slice(p.a, p.b)), end: p.end, out: plain(inner) && !o.strict ? [m[0] + p.o].concat(inner, p.c) : root(inner) };
    }
    var body = (at(/\d+(?:[.,]\d+)?|[A-Za-zα-ω]/y, s, i) || [''])[0];
    return { k: 'b', num: /^\d/.test(body), out: body && o.strict ? root([body]) : [m[0] + body], end: i + body.length };
  }

  /** Команда TeX із тим, що за нею в дужках: \frac{…}{…}, \sqrt[3]{…}, \mathrm{…}. */
  function command(m, o, s) {
    var word = /^\\(?:text|mbox|mathrm)/.test(m[0]), out = [m[0]], end = m.index + m[0].length, inner = '';
    for (var p; (p = /^\s*[{[]/.exec(s.slice(end))) && (p = F.pair(s, end + p[0].length - 1));) {
      if (p.o === '[' && !/sqrt/.test(m[0])) break;
      inner = s.slice(p.a, p.b);
      out = out.concat(s.slice(end, p.a), word ? inner : F.tree(inner, o), p.c);
      end = p.end;
    }
    // \mathrm{AB} — позначення, \mathrm{km} — одиниця
    if (word) return { k: /^\\mathrm\s*\{\s*(?:[A-Z]{1,3}|[a-z])\s*\}$/.test(out.join('')) ? 'a' : 'w', out: out, end: end };
    return { k: 'b', num: /sqrt/.test(m[0]) && /^[\d\s.,]*$/.test(inner), out: out, end: end };
  }

  /* ---------- Показник, індекс, штрих, факторіал — упритул за шматком ---------- */
  var TAIL = /[\^_](?=[{(])|[\^_](?:\\[a-zA-Z]+|[-−+]?\d+|[-−]?[A-Za-zα-ω*]|[А-Яа-яіїєґ]+)|[⁰¹²³⁴-⁹⁺⁻ⁿˣᵃᵇᵏᵐᵖˢᵗⁱ]+|[₀-₉₊₋ₙₐₑᵢⱼₖₘₚₓ]+|[′″']+|\\prime(?![a-z])|[°%]/y;

  /** «!» у реченні — факторіал лише біля дробу: «5!/3!», «xⁿ/n!» чи «x²/2! + …», а не «це 1/2!». */
  function factorial(s, i, o) {
    return at(o.tex || /!\s*[\/⁄∕][^=;,]*$|[\/⁄∕]\s*[nkm]$/.test(s.slice(0, i)) ? /!(?!=)/y : /!(?=\s*[\/⁄∕+−=·×<>≤≥≈])/y, s, i);
  }

  function tails(t, s, o) {
    for (var m; (m = at(TAIL, s, t.end) || factorial(s, t.end, o));) {
      var open = /^[\^_]$/.test(m[0]), p = open && F.pair(s, t.end + 1);
      if (open && !p) break;
      lift(t, m[0], p && { p: p, in: F.tree(s.slice(p.a, p.b), o) }, o);
      t.end = p ? p.end : t.end + m[0].length;
      t.tail = true;
    }
    return t;
  }

  /** Дописати показник. Біля дужок на всю висоту дробу він стоїть угорі, а не в рядку. */
  function lift(t, mark, g, o) {
    var last = t.out[t.out.length - 1], side = /^[_₀-₎ₐ-ₜ]/.test(mark) ? ['low', 'sub'] : ['up', 'sup'];
    if (last.k === 'par' && /^[\^_⁰¹²³⁴-⁹⁺⁻ⁿ₀-₉]/.test(mark)) last[side[0]] = g ? g.in : [mark.replace(/^[\^_]/, '').normalize('NFKD')];
    else if (small(mark, g, o)) t.out.push({ k: side[1], in: g ? g.in : [mark.slice(1).replace('-', '−')] });
    else t.out = t.out.concat(g ? [mark + g.p.o].concat(g.in, g.p.c) : mark);
  }

  /** Чи набирати показник дрібним угорі, а не знаками: у формулі графіка — завжди, у реченні — коли в ньому дріб. */
  function small(mark, g, o) { return o.strict ? /^[\^_]/.test(mark) : !!g && !o.tex && !plain(g.in); }

  function pieces(s, o) {
    var T = [];
    for (var i = 0; i < s.length;) {
      var t = null;
      for (var q = 0; !t; q++) { var m = at(READ[q][0], s, i); t = m && READ[q][1](m, o, s); }
      if (/[nafgb]/.test(t.k)) tails(t, s, o);
      t.src = s.slice(i, t.end);
      i = t.end;
      T.push(t);
    }
    return T;
  }

  /* ---------- Де чисельник, а де знаменник ---------- */

  function factor(t) { return !!t && /[nagb]/.test(t.k); }
  function isFn(t) { return !!t && t.k === 'f'; }
  function skip(T, i, d) { i += d; return T[i] && T[i].k === 's' ? i + d : i; }

  /** Сусід, що стоїть упритул. У TeX пропуск нічого не значить: «B G / G F». Назва функції — і через пропуск. */
  function next(T, i, d, o) {
    var j = skip(T, i, d);
    return o.tex || j === i + d || (d < 0 && isFn(T[j])) ? j : -1;
  }

  function numerator(T, i, o) {
    var a = i;
    for (var j = skip(T, i, -1); T[j]; j = next(T, a, -1, o)) {
      if (/^(?:·|×|\\cdot|\\times)$/.test(T[j].src) && product(T, j)) j = skip(T, j, -1);
      if (!factor(T[j]) && !takesAll(T, j, a, i, o)) break;
      a = j;
      if (T[j].k !== 'n') continue;
      // далі ліворуч від числа — інший множник: «2 1/3»; а от «ln 3/ln 2» і «sin 2x/x» — одне ціле
      j = next(T, a, -1, o);
      return takesAll(T, j, a, i, o) ? j : a;
    }
    return a;
  }

  /** «S·h/3» — риска під усім добутком; «1/3 · x/2» і «5 · 1/2» — під останнім множником. */
  function product(T, j) {
    for (var q = j - 1; T[q] && !/^(?:[-−+=<>≤≥≈±,;:]|\\(?:pm|mp|leq?|geq?|approx|equiv|neq?|to|quad|qquad))$/.test(T[q].src); q--) if (T[q].fold || T[q].k === '/' || T[q].slash) return false;
    return factor(T[skip(T, j, -1)]);
  }

  /** Чи вся функція в чисельнику: «sin x / x», «ln x/2» — так, а «sin α/2» — це синус половини кута. */
  function takesAll(T, j, a, i, o) {
    if (!isFn(T[j]) || !factor(T[a])) return false;
    return o.strict || (T[a].k === 'g' && a === j + 1) || !byNumber(T, i) || !ANGLE.test(T[j].src) || (!o.tex && T[i - 1].k === 's');
  }
  var ANGLE = new RegExp('^\\\\?(?:operatorname\\s*\\{)?(?:' + TRIG + ')');
  /** Ділять на саме число: α/2, а не x/2a. */
  function byNumber(T, i) {
    var j = skip(T, i, 1), after = T[j + 1];
    return !!T[j] && T[j].k === 'n' && !(after && after.k === 'a');
  }

  function denominator(T, i, o, bare) {
    var j = skip(T, i, 1);
    if (T[j] && /^[-−]$/.test(T[j].src)) j++;
    if (isFn(T[j])) return argument(T, j, o);
    if (!factor(T[j])) return i;
    if (o.strict || T[j].k === 'b' || (T[j].k === 'n' && bare)) return j;
    return along(T, j, o);
  }

  /** Добуток упритул: 2a, BC, f(x), n(n+1), (x+1)(x+2). */
  function along(T, j, o) {
    for (var q = next(T, j, 1, o); T[q] && ((T[q].k === 'g' && !/^\(\\b?mod/.test(T[q].src)) || (T[q].k === 'a' && T[j].k !== 'g')); q = next(T, j, 1, o)) j = q;
    return j;
  }

  /** Функція в знаменнику з аргументом. Графік рахує «1/sin(x)(x+1)» як (1/sin x)·(x+1): у нього після дужки — новий множник. */
  function argument(T, j, o) {
    var q = skip(T, j, 1);
    return !factor(T[q]) ? j : T[q].k === 'g' && o.strict ? q : along(T, q, o);
  }

  function source(T, a, b) { return T.slice(a, b).map(function (t) { return t.src; }).join('').trim(); }

  /** Чи справді це дріб. */
  function sure(T, a, i, b, o) {
    if (o.strict) return true;
    var was = T[skip(T, a, -1)] || {}, then = T[skip(T, b, 1)] || {}, n = source(T, a, i);
    if (was.slash || then.k === '/') return false;                                            // 06/18/23, 4/0/0
    if (/^(?:Z|\\ZZ|\\mathbb\s*\{\s*Z\s*\})$/.test(n)) return false;                            // Z/nZ
    return !!o.tex || speech(n + '/' + source(T, i + 1, b + 1), was.src === '№' ? was : T[a - 1], T[b + 1]);
  }

  // м/с, рад/с латиницею; w/o, с/х, а/с; 1st/2nd; 05/12; 2025/26; 24/7
  var UNIT = /^(?:m|g|mg|l|rad|J|N|W|V)[²³]?\/(?:h|hr|s|sec|min|m|g|l|day)[²³]?$/, SHORT = /^(?:w\/o|с\/х|а\/с|24\/7)$/i;
  var DATE = /(?:^|\/)(?:0\d|\d+(?:st|nd|rd|th))(?:\/|$)|^20\d\d\/(?:20)?\d\d$/;

  /** У реченні риска — не завжди дріб: дата, навчальний рік, номер, одиниця, «та/або». */
  function speech(all, before, after) {
    if (UNIT.test(all) || SHORT.test(all) || DATE.test(all)) return false;
    if (before && (before.k === 'w' || before.src === '№')) return false;                     // № 5/6, facts[n]/facts[k]
    return !(/^[A-ZА-Я]\//.test(all) && after && after.src === '-');                           // A/B-тест
  }

  /** Риска в T[i] → дріб. Повертає, де він став. */
  function fold(T, i, o) {
    var a = numerator(T, i, o), bare = a < i && T.slice(a, i).every(function (t) { return t.num || t.k === 's'; }), b = denominator(T, i, o, bare);
    if (a === i || b === i || !sure(T, a, i, b, o)) { T[i].k = 'o'; T[i].slash = true; return i; }
    T.splice(a, b - a + 1, { k: 'b', fold: true, src: source(T, a, b + 1), out: [{ k: 'frac', n: part(T.slice(a, i)), d: part(T.slice(i + 1, b + 1)) }] });
    return a;
  }

  /** Чисельник чи знаменник: дужки довкола всього зайві — межі показує риска. */
  function part(T) {
    T = T.filter(function (t, i) { return t.k !== 's' || (i && i < T.length - 1); });
    return T.length === 1 && T[0].round && !T[0].tail ? T[0].inner : flat(T);
  }

  function flat(T) {
    return T.reduce(function (all, t) {
      t.out.forEach(function (p) {
        var n = all.length - 1;
        if (typeof p === 'string' && typeof all[n] === 'string') all[n] += p; else if (p !== '') all.push(p);
      });
      return all;
    }, []);
  }
  function plain(t) { return t.every(function (p) { return typeof p === 'string'; }); }

  /** Рядок → перелік: рядки й вузли. o.tex — формула TeX; o.strict — формула графіка: читати, як Plot, а показники й корені набирати. */
  F.tree = function (s, o) {
    if (!HAS.test(s) && !(o.strict && LAID.test(s))) return s ? [s] : [];
    var T = pieces(s, o);
    for (var i = 0; i < T.length; i++) if (T[i].k === '/') i = fold(T, i, o);
    var over = T.findIndex(function (t) { return t.src === '\\over'; });            // старий запис TeX: {a \over b}
    return over < 0 ? flat(T) : [{ k: 'frac', n: part(T.slice(0, over)), d: part(T.slice(over + 1)) }];
  };

  /* ---------- Формула ---------- */
  function write(t, word) {
    function in_(x) { return '{' + write(x, word) + '}'; }
    var TEX = {
      frac: function (p) { return '\\frac' + in_(p.n) + in_(p.d); },
      root: function (p) { return '\\sqrt' + (p.i ? '[' + low(p.i) + ']' : '') + in_(p.in); },
      par: function (p) { return '\\left' + p.o + write(p.in, word) + '\\right' + p.c + (p.up ? '^' + in_(p.up) : '') + (p.low ? '_' + in_(p.low) : ''); },
      sup: function (p) { return '^' + in_(p.in); },
      sub: function (p) { return '_' + in_(p.in); }
    };
    return t.map(function (p) { return typeof p === 'string' ? (word ? word(p) : p) : TEX[p.k](p); }).join('');
  }
  F.tex = function (s) { return write(F.tree(s, { tex: 1 })); };

  // те, що в реченні пишуть знаками й словами, а в TeX — командами
  var SIGN = { '−': '-', '%': '\\%', '#': '\\#', '&': '\\&', '·': '\\cdot ', '×': '\\times ', '°': '^\\circ ', '≤': '\\le ', '≥': '\\ge ', '∞': '\\infty ',
    'α': '\\alpha ', 'β': '\\beta ', 'γ': '\\gamma ', 'π': '\\pi ', 'φ': '\\varphi ', 'ω': '\\omega ' };
  var COMMANDS = [
    [/[−%#&·×°≤≥∞αβγπφω]/g, function (c) { return SIGN[c]; }],
    [/([\^_])(?:\(([^()]*)\)|([-+]?\d+))/g, function (m, how, all, one) { return how + '{' + (all || one) + '}'; }],
    [/√(?:\(([^()]*)\)|(\d+(?:[.,]\d+)?|\\?[a-zA-Z]))/g, function (m, all, one) { return '\\sqrt{' + (all || one) + '}'; }],
    [/[⁰¹²³⁴-⁹⁺⁻ⁿˣ]+/g, function (m) { return '^{' + low(m) + '}'; }],
    [/[₀-₉₊₋ₙₐₖₘₓᵢⱼ]+/g, function (m) { return '_{' + low(m) + '}'; }],
    [/(?:arcsin|arccos|arcctg|arctg|sin|cos|ctg|tg|ln|lg|log|cosec|sec|sinh|cosh|tanh)(?![a-zA-Z])/g, '\\$&'],
    [/[А-Яа-яІіЇїЄєҐґʼ]+(?: +[А-Яа-яІіЇїЄєҐґʼ]+)*/g, '\\text{$&}']
  ];
  function low(m) { return m.normalize('NFKD').replace('−', '-'); }
  function word(s) { return COMMANDS.reduce(function (t, c) { return t.replace(c[0], c[1]); }, s); }

  // дужки довкола слів — це речення: воно має переноситись, тож формула лише всередині
  function said(p) {
    if (typeof p === 'string') return p;
    if (p.k === 'par' && !p.up && !p.low && p.in.some(function (q) { return /[а-яіїєґ]/i.test(q); })) return p.o + p.in.map(said).join('') + p.c;
    return '$' + write([p], word) + '$';
  }

  /* Набране з клавіатури, як пишуть: (−b ± √D)/(2a), x_1, lim_(x→0), {x + y = 3; x − y = 1. */
  var NAMES = [[/[{}]/g, '\\$&'], [/sqrt\s*\(/g, '√('], [/<=/g, '≤'], [/>=/g, '≥'], [/!=/g, '≠'], [/<?->/g, function (m) { return m.length > 2 ? '⇔' : '→'; }], [/=>/g, '⇒'],
    [/(^|[^A-Za-z0-9_^])([A-Za-z])(\d+(?:,\d+)?)(?![\d.,(])/g, '$1$2_($3)']];
  var LAWS = [[/(?<!_\{)(\d),(?=\d)/g, '$1{,}'], [/(^|[^\\a-zA-Z])lim(?![a-zA-Z])/g, '$1\\lim'], [/∫/g, '\\int '], [/[Σ∑](?=\s*_)/g, '\\sum '], [/(\\text\{[^{}]*\})/g, '\\;$1\\;']];
  var IS = /[=<>≤≥≠]|\\(?:le|ge|ne)(?![a-z])/;
  function each(list, s) { return list.reduce(function (t, r) { return t.replace(r[0], r[1]); }, s); }
  function typed(s) { return each(LAWS, write(F.tree(each(NAMES, s), { strict: 1 }), word)).trim(); }

  /** Набране → TeX. «{ …; …» — система, «[ …; …» — сукупність (лише коли в кожній частині є знак порівняння). TeX лишається собою. */
  F.typed = function (src) {
    var s = String(src).trim(), m = /^([{[])([^\]}]*;[^\]}]*)[}]?$/.exec(s), rows = m && m[2].split(';').map(function (r) { return r.trim(); }).filter(Boolean);
    if (/\\[a-zA-Z]/.test(s)) return F.tex(s);
    if (!m || !rows.every(function (r) { return IS.test(r); })) return typed(s);
    rows = rows.map(typed).join(' \\\\ ');
    return m[1] === '{' ? '\\begin{cases}' + rows + '\\end{cases}' : '\\left[\\begin{array}{l}' + rows + '\\end{array}\\right.';
  };

  /** Речення з формулами в $…$: дріб у словах — теж формула: «1/2 зошита» → «$\frac{1}{2}$ зошита». */
  F.mixed = function (s) {
    return String(s).split(/(\$[^$]+\$)/).map(function (part, i) { return i % 2 ? F.tex(part) : F.tree(part, {}).map(said).join(''); }).join('');
  };

  /* ---------- Сторінка ---------- */
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function span(cls, inner) { return '<span class="mf-' + cls + '">' + inner + '</span>'; }

  // вигляд дужки: дуга, кут угорі чи внизу, фігурна; решта (| ‖ ⟨) — проста риска
  var BR = { '(': 'l', ')': 'r', '[': 'lsq', ']': 'rsq', '⌊': 'lfl', '⌋': 'rfl', '⌈': 'lce', '⌉': 'rce', '{': 'lcu', '}': 'rcu' };

  /** Самі теги. Їх складає ще й набірник формул — щоб дріб усюди був один. */
  F.view = {
    frac: function (n, d) { return span('frac', span('num', n) + span('den', d)); },
    root: function (inner, i) { return span('root', (i ? span('idx', i) : '') + span('sign', '√') + span('under', inner)); },
    par: function (o, c, inner, up, low) {
      return span('par', (o && span('br mf-br--' + (BR[o] || 'bar'), esc(o))) + span('in', inner) + (c && span('br mf-br--' + (BR[c] || 'bar'), esc(c))) +
        (up || low ? span('scr', '<span>' + (up || '') + '</span>' + (low ? '<span>' + low + '</span>' : '')) : ''));
    }
  };

  var TAG = {
    frac: function (p) { return F.view.frac(html(p.n), html(p.d)); },
    root: function (p) { return F.view.root(html(p.in), esc(p.i.normalize('NFKD'))); },
    par: function (p) { return F.view.par(p.o, p.c, html(p.in), p.up && html(p.up), p.low && html(p.low)); },
    sup: function (p) { return '<sup>' + html(p.in) + '</sup>'; },
    sub: function (p) { return '<sub>' + html(p.in) + '</sub>'; }
  };
  function html(t) { return t.map(function (p) { return typeof p === 'string' ? esc(p) : TAG[p.k](p); }).join(''); }

  /** Речення → безпечний HTML, у якому дроби — з рискою. */
  F.html = function (s, o) { return html(F.tree(String(s == null ? '' : s), o || {})); };

  var LINE = 'max(1px,.09em)';
  function bracket(side, css) { return '.mf-br--' + side + '{' + css.replace(/BAR/g, LINE + ' solid') + '}'; }

  /** Вигляд дробу, кореня й дужок — один для кабінету, сторінки учня, старої копії уроку і сцен. */
  F.CSS =
    // коротка формула в реченні — одним шматком: «b > 0» не лишає нуль на наступному рядку
    '.mf--one{white-space:nowrap}' +
    // риска — на всю ширину дробу; чисельник і знаменник стоять упритул, хай який рядок довкола
    '.mf-frac{display:inline-flex;flex-direction:column;text-align:center;vertical-align:middle;margin:0 .2em;line-height:1.08}' +
    '.mf-num{padding:0 .3em 1px}.mf-den{padding:1px .3em 0;border-top:' + LINE + ' solid currentColor}' +
    // дріб у показнику: увесь вище рядка, а не навколо нього
    'sup>.mf-frac,.mf-scr .mf-frac{margin:0 .1em .7em}' +
    /* Корінь: рядок рівняється по виразу під ним, знак тягнеться на всю висоту. Сам «√» є в тексті,
       але намальований фоном — літера шрифту такою високою не буває. */
    '.mf-root{display:inline-flex;line-height:1.08}.mf-root .mf-idx{font-size:.6em;transform:translateY(.12em);margin-right:-.3em}' +
    '.mf-root .mf-sign{width:.6em;overflow:hidden;text-indent:1em;background:currentColor;print-color-adjust:exact;mask:url("data:image/svg+xml,' +
      '%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 10 20\' preserveAspectRatio=\'none\'%3E%3Cpath d=\'M.6 12.4 3 11l2.6 7.8L9.6.9\' fill=\'none\' stroke=\'%23000\' stroke-width=\'1.8\' stroke-linejoin=\'round\' vector-effect=\'non-scaling-stroke\'/%3E%3C/svg%3E") 0 0/100% 100%}' +
    '.mf-root .mf-under{align-self:baseline;border-top:' + LINE + ' solid currentColor;padding:2px .25em 0 .12em}' +
    // дужки довкола дробу — на всю його висоту; сам знак лишається в тексті (копіювання, читання вголос)
    '.mf-par{display:inline-flex;line-height:1.08;margin:0 .06em}.mf-par>.mf-in{align-self:baseline}.mf-par>.mf-in>.mf-frac{margin-top:.1em;margin-bottom:.1em}' +
    '.mf-br{flex:none;width:.3em;font-size:inherit;overflow:hidden;text-indent:2em;box-sizing:border-box}' +
    bracket('l', 'border-left:BAR;border-radius:100% 0 0 100%/50% 0 0 50%') + bracket('r', 'border-right:BAR;border-radius:0 100% 100% 0/0 50% 50% 0') +
    bracket('lsq', 'border:BAR;border-right:0;width:.24em') + bracket('rsq', 'border:BAR;border-left:0;width:.24em') +
    bracket('lfl', 'border-left:BAR;border-bottom:BAR;width:.24em') + bracket('rfl', 'border-right:BAR;border-bottom:BAR;width:.24em') +
    bracket('lce', 'border-left:BAR;border-top:BAR;width:.24em') + bracket('rce', 'border-right:BAR;border-top:BAR;width:.24em') +
    bracket('lcu', 'border:BAR;border-right:0;border-radius:.5em 0 0 .5em') + bracket('rcu', 'border:BAR;border-left:0;border-radius:0 .5em .5em 0') +
    bracket('bar', 'border-left:BAR;width:.16em;margin-left:.08em') +
    '.mf-scr{display:inline-flex;flex-direction:column;justify-content:space-between;font-size:.66em;line-height:1;margin-left:.1em}';

  if (typeof document !== 'undefined' && document.head) {
    var st = document.createElement('style');
    st.textContent = F.CSS;
    document.head.appendChild(st);
  }

  /* ---------- Полотно ----------
     Напис розкладаємо на прості: { s, x, y, px } — текст від лівого краю по рядку, { l: [[x, y], …], t } — лінія.
     Рядок — на нулі, вгору — від'ємне. Усі розміри — частки висоти шрифту. */
  var UP = 0.76, LOW = 0.56, DOWN = 0.22, FLAT = 0.03, MID = 0.31;

  function text(ctx, s, px) {
    ctx.font = ctx.font.replace(/[\d.]+px/, px + 'px');
    return { w: ctx.measureText(s).width, up: px * (/^[acemnopqrsuvwxyzαγεηικμνοπρςστυχψω−+=·\s.,]*$/.test(s) ? LOW : UP),
      down: px * (/[gjpqyQ,;()[\]{}|\/βγζημξρφχψςруцщф₀-₉ᵢⱼ]/.test(s) ? DOWN : FLAT), put: [{ s: s, x: 0, y: 0, px: px }] };
  }

  function add(box, b, x, y) {
    b.put.forEach(function (p) {
      box.put.push(p.l ? { l: p.l.map(function (q) { return [q[0] + x, q[1] + y]; }), t: p.t } : { s: p.s, x: p.x + x, y: p.y + y, px: p.px });
    });
    box.up = Math.max(box.up, b.up - y);
    box.down = Math.max(box.down, b.down + y);
    box.w = Math.max(box.w, x + b.w);
    return box;
  }
  function empty() { return { w: 0, up: 0, down: 0, put: [] }; }
  function thick(px) { return px * 0.075; }

  function lay(ctx, t, px) {
    return t.reduce(function (box, p) { return add(box, typeof p === 'string' ? text(ctx, p, px) : LAY[p.k](ctx, p, px), box.w, 0); }, empty());
  }

  /* Дужки точками: [частка ширини, частка висоти згори]. Праві — ті самі, віддзеркалені; решта знаків — пряма риска. */
  var SHAPE = {
    '(': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return [1 - 0.8 * Math.sin(Math.PI * i / 10), i / 10]; }),
    '[': [[0.9, 0], [0.3, 0], [0.3, 1], [0.9, 1]], '⌊': [[0.3, 0], [0.3, 1], [0.9, 1]], '⌈': [[0.9, 0], [0.3, 0], [0.3, 1]],
    '{': [[0.95, 0], [0.6, 0.05], [0.55, 0.42], [0.1, 0.5], [0.55, 0.58], [0.6, 0.95], [0.95, 1]]
  };
  var LEFT = { ')': '(', ']': '[', '⌋': '⌊', '⌉': '⌈', '}': '{' };

  /** Дужка заввишки від −up до down. */
  function brace(ch, up, down, w) {
    var right = ch in LEFT;
    return (SHAPE[right ? LEFT[ch] : ch] || [[0.5, 0], [0.5, 1]]).map(function (q) { return [w * (right ? 1 - q[0] : q[0]), -up + (up + down) * q[1]]; });
  }

  var LAY = {
    frac: function (ctx, p, px) {
      var small = px * 0.86, n = lay(ctx, p.n, small), d = lay(ctx, p.d, small), side = px * 0.08, gap = px * 0.11 + thick(px) / 2;
      var w = Math.max(n.w, d.w) + px * 0.24, y = -px * MID, box = empty();
      add(box, n, side + (w - n.w) / 2, y - gap - n.down);
      box.put.push({ l: [[side, y], [side + w, y]], t: thick(px) });
      add(box, d, side + (w - d.w) / 2, y + gap + d.up);
      box.w = w + side * 2;
      return box;
    },
    par: function (ctx, p, px) {
      var b = lay(ctx, p.in, px), w = px * 0.32, air = px * 0.06, box = empty(), end = b.w + 2 * w;
      box.put.push({ l: brace(p.o, b.up + air, b.down + air, w), t: thick(px) });
      add(box, b, w, 0);
      box.put.push({ l: brace(p.c, b.up + air, b.down + air, w).map(function (q) { return [q[0] + w + b.w, q[1]]; }), t: thick(px) });
      box.up += air; box.down += air; box.w = end;
      if (p.up) add(box, lay(ctx, p.up, px * 0.68), end + px * 0.05, -b.up + px * 0.4);
      if (p.low) add(box, lay(ctx, p.low, px * 0.68), end + px * 0.05, b.down);
      return box;
    },
    sup: function (ctx, p, px) { var b = lay(ctx, p.in, px * 0.68); return add(empty(), b, px * 0.03, -px * 0.28 - b.down); },
    sub: function (ctx, p, px) { var b = lay(ctx, p.in, px * 0.68); return add(empty(), b, px * 0.03, -px * 0.1 + b.up * 0.5); },
    root: function (ctx, p, px) {
      var b = lay(ctx, p.in, px), top = -b.up - px * 0.14, w = px * 0.55, h = b.up + b.down, box = empty();
      if (p.i) add(box, lay(ctx, [p.i.normalize('NFKD')], px * 0.6), 0, b.down - h * 0.55);
      var x = Math.max(0, box.w - px * 0.2);
      box.put.push({ l: [[x, b.down - h * 0.42], [x + w * 0.3, b.down - h * 0.5], [x + w * 0.6, b.down], [x + w, top], [x + w + b.w + px * 0.12, top]], t: thick(px) });
      add(box, b, x + w + px * 0.04, 0);
      box.up = Math.max(box.up, -top); box.w = x + w + b.w + px * 0.16;
      return box;
    }
  };

  // ті самі написи малюються щокадру — розбираємо раз
  var memo = new Map();
  function treeOf(s, o) {
    var key = (o && o.strict ? '1' : '0') + s, t = memo.get(key);
    if (!t) {
      if (memo.size > 400) memo.clear();
      t = F.tree(s, o || {});
      memo.set(key, t);
    }
    return t;
  }

  function measured(ctx, t) {
    var font = ctx.font, box = lay(ctx, t, parseFloat(/([\d.]+)px/.exec(font)[1]));
    ctx.font = font;
    return box;
  }

  /** Розмір напису шрифтом полотна: ширина й скільки він займає вгору та вниз від рядка. */
  F.size = function (ctx, s, o) {
    var b = measured(ctx, treeOf(String(s), o));
    return { w: b.w, up: b.up, down: b.down };
  };

  /** Чи є в написі хоч один дріб (тоді він вищий за звичайний рядок). */
  F.tall = function (s, o) { return !plain(treeOf(String(s), o)); };

  /** Те саме, що ctx.fillText, але дріб — із рискою. o.halo — спершу обводка (strokeStyle, lineWidth). */
  F.put = function (ctx, s, x, y, o) {
    var t = treeOf(s = String(s), o), halo = o && o.halo && !ctx.bake;          // стара копія уроку обводки не знає
    if (plain(t)) {
      if (halo) ctx.strokeText(s, x, y);
      ctx.fillText(s, x, y);
      return;
    }
    var box = measured(ctx, t), base = { top: box.up, bottom: -box.down, middle: parseFloat(/([\d.]+)px/.exec(ctx.font)[1]) * MID }[ctx.textBaseline] || 0;
    x -= { center: box.w / 2, right: box.w }[ctx.textAlign] || 0;
    ctx.save();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (halo) paint(ctx, box, x, y + base, 'strokeText', ctx.strokeStyle, ctx.lineWidth);
    paint(ctx, box, x, y + base, 'fillText', ctx.fillStyle, 0);
    ctx.restore();
  };

  function paint(ctx, box, x, y, how, color, wide) {
    ctx.strokeStyle = color;
    box.put.forEach(function (p) {
      ctx.lineWidth = p.l ? Math.max(p.t, wide ? 0 : 0.6) + wide : wide;
      if (!p.l) { ctx.font = ctx.font.replace(/[\d.]+px/, p.px + 'px'); ctx[how](p.s, p.x + x, p.y + y); return; }
      ctx.beginPath();
      p.l.forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0] + x, q[1] + y); });
      ctx.stroke();
    });
  }

  window.Frac = F;
})();
