/* Розбір і обчислення формул виду f(x) = x^2 - 3x + 1.

   Навіщо власний розбір, а не вбудований обчислювач мови. По-перше, формулу
   пише людина, і помилка в ній має ставати зрозумілим повідомленням, а не
   падінням сторінки. По-друге, формула їде в збереження й у синхронізацію,
   тобто повертається з сервера, — а виконувати те, що прийшло ззовні,
   програма не має права навіть із власного сервера.

   Розбір рекурсивний, за звичайним пріоритетом дій:
     вираз  → доданок { (+|-) доданок }
     доданок → степінь { (*|/) степінь }
     степінь → множник [ ^ степінь ]        (справа наліво: 2^3^2 = 2^9)
     множник → число | x | π | e | функція(вираз) | log_основа(вираз) | (вираз) | |вираз| | -множник
   Дужки після функції не обовʼязкові: sin x, sin 2x, sin²x, log_2 x. */
(function () {
  'use strict';

  var P = {};

  var FN = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    asin: Math.asin, acos: Math.acos, atan: Math.atan,
    // як у школі
    tg: Math.tan, ctg: function (v) { return 1 / Math.tan(v); }, cot: function (v) { return 1 / Math.tan(v); },
    sec: function (v) { return 1 / Math.cos(v); }, cosec: function (v) { return 1 / Math.sin(v); }, csc: function (v) { return 1 / Math.sin(v); },
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, arctg: Math.atan,
    arcctg: function (v) { return Math.PI / 2 - Math.atan(v); },
    sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp,
    ln: Math.log, lg: function (v) { return Math.log(v) / Math.LN10; },
    log: function (v) { return Math.log(v) / Math.LN10; },
    log10: function (v) { return Math.log(v) / Math.LN10; },
    /* Логарифм за основою 2 трапляється в задачах не рідше за десятковий,
       а писати ln(x)/ln(2) щоразу — зайва робота на уроці. */
    log2: function (v) { return Math.log(v) / Math.LN2; },
    log3: function (v) { return Math.log(v) / Math.log(3); },
    cbrt: function (v) { return Math.cbrt(v); },
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sign: function (v) { return v > 0 ? 1 : v < 0 ? -1 : 0; },
    floor: Math.floor, ceil: Math.ceil, round: Math.round
  };

  var CONST = { pi: Math.PI, 'π': Math.PI, e: Math.E };

  /* ============================================================
     Лексика
     ============================================================ */

  /** Що написано літерами з місця i: найдовша відома назва (функція, x, π, e) або null. */
  function nameAt(s, i) {
    for (var len = 6; len > 0; len--) {
      var w = s.substr(i, len).toLowerCase();
      if (w.length !== len) continue;
      if (w === 'log' && s.charAt(i + 3) === '_') return { n: 4, tok: { t: 'fn', v: w, base: 1 } };
      if (FN[w]) return { n: len, tok: { t: 'fn', v: w } };
      if (w === 'x') return { n: 1, tok: { t: 'v', v: 'x' } };
      if (CONST[w] != null) return { n: len, tok: { t: 'num', v: CONST[w], s: w === 'e' ? w : 'π' } };
    }
    return null;
  }

  // українські літери, що виглядають як латинські: набрали «а = …», а назва — «a»
  var LOOKS = { 'а': 'a', 'е': 'e', 'і': 'i', 'к': 'k', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'А': 'A', 'В': 'B', 'Е': 'E', 'І': 'I',
    'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y' };

  // знаки відношень, хоч як їх набрано: ⩽, =< і <= — те саме
  var SIGNS = '<=|=<|[≤⩽≦]|>=|=>|[≥⩾≧]|[<>=]', UNEQUAL = '!=|≠|';
  var SAME = { '=<': '<=', '≤': '<=', '⩽': '<=', '≦': '<=', '=>': '>=', '≥': '>=', '⩾': '>=', '≧': '>=', '≠': '!=' };
  var NAMED = new RegExp('^\\s*([a-zа-яіїєґα-ω])\\s*(?:_?\\(?([0-9₀-₉])\\)?)?\\s*(\\(\\s*[xх]\\s*\\))?\\s*(' + SIGNS + ')([^<>=≤⩽≦≥⩾≧≠]*)$', 'i');

  function same(op) { return SAME[op] || op; }

  /** Назва ліворуч від знака: key — як у P.expr (y1), n — для напису (y₁). x — не назва: null. */
  function nameOf(m) {
    if (!m || /[xх]/i.test(m[1])) return null;
    var letter = LOOKS[m[1]] || m[1], digit = plainDigits(m[2] || '');
    return { key: letter + digit, n: letter + small(digit, LOW) + (m[3] ? '(x)' : '') };
  }

  /**
   * «a = x^2» → { n: 'a', op: '=', ex: 'x^2' }, «y > 2x» → { n: 'y', op: '>', ex: '2x' }.
   * Назва — літера (не x), можна з номером чи «(x)». Немає її (n порожнє) — ex увесь: вираз або відношення,
   * не розвʼязане відносно літери: «x^2 + y^2 <= 9», «y = x + y^2».
   */
  P.split = function (src) {
    var s = String(src || ''), m = NAMED.exec(s), name = nameOf(m);
    if (!name || P.expr(m[5]).vars.indexOf(name.key) >= 0) return { n: '', op: '', ex: s.trim() };
    return { n: name.n, op: same(m[4]), ex: m[5].trim() };
  };

  /** Знак, як його друкують: <= → ≤; без знака — рівність. */
  P.sign = function (op) { return { '<=': '≤', '>=': '≥', '!=': '≠' }[op] || op || '='; };

  /** Ланцюжок відношень: «1 < x ≤ 3» → [{ s: '1' }, { op: '<', s: 'x' }, { op: '<=', s: '3' }]. */
  P.parts = function (src) {
    var out = [{ s: '' }];
    String(src || '').split(new RegExp('(' + UNEQUAL + SIGNS + ')')).forEach(function (t, i) {
      if (i % 2) out.push({ op: same(t), s: '' }); else out[out.length - 1].s = t.trim();
    });
    return out;
  };

  var LOW = '₀₁₂₃₄₅₆₇₈₉', HIGH = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  /** Цифри дрібним рядком: 12 → ₁₂ чи ¹². */
  function small(s, row) { return s.replace(/\d/g, function (d) { return row.charAt(+d); }).replace('-', '⁻'); }
  function plainDigits(s) { return s.replace(/[₀-₉]/g, function (d) { return LOW.indexOf(d); }); }

  /** Показник угорі: x² → x^2, x¹⁰ → x^(10). */
  function raised(run) {
    var s = run.replace(/./g, function (c) { return '0123456789n-+'.charAt('⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺'.indexOf(c)); });
    return '^' + (s.length > 1 ? '(' + s + ')' : s);
  }

  /** Літера, що стоїть тут, — з номером, як він є: a, x₁, x_2. */
  function letterAt(s, i) {
    var m = /^([A-Za-zα-ω])(?:_?([₀-₉])|_\(?([0-9a-z])\)?)?/.exec(s.slice(i));
    return m && { n: m[0].length, tok: { t: 'v', v: m[1] + (m[2] ? plainDigits(m[2]) : m[3] || '') } };
  }

  // основа логарифма без дужок: log₂x, log_2 x, log_0,5(x), log_a b, log_|x|(…)
  var BASE = /log\s*(?:([₀-₉]+)|_\s*(\d+(?:[.,]\d+)?|[a-zα-ω]|\|[^|]*\|))/gi;

  // основа впритул і далі аргумент: log5(x), log7 x; а log5x — це lg 5x. 2, 3 і 10 — готові функції
  var BASE_NEAR = /log(?!(?:2|3|10)\D)(\d+(?:[.,]\d+)?)(?=\s*\(|\s+[\da-zα-ω√])/gi;

  /** Формула однаковими знаками: крапка в числі, «*», «/», «-», показники — «^», основа логарифма — в дужках. */
  function clean(src, any) {
    var s = src.replace(/[хХ]/g, 'x').replace(/[уУ]/g, 'y');      // українська розкладка
    if (any) s = s.replace(/[А-Яа-яІі]/g, function (c) { return LOOKS[c] || c; });
    return s
      .replace(/\{/g, '(').replace(/\}/g, ')')
      // поки пропуски ще є: «log_2 x» без них — «log_2x»
      .replace(/(^|[^a-z])([ac])\s+(?=sin|cos|tan|tg)/gi, '$1$2*')         // «a sin x» — добуток, а не asin
      .replace(BASE_NEAR, 'log_($1)').replace(/[º˚]/g, '°')
      .replace(BASE, function (_, low, b) { return 'log_(' + (low ? plainDigits(low) : b) + ')'; })
      .replace(/[⁰¹²³⁴-⁹ⁿ⁻⁺]+/g, raised).replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt')
      .replace(/,/g, '.')          // кома як десяткова крапка
      .replace(/−/g, '-')          // типографський мінус
      .replace(/[×·]/g, '*')
      .replace(/[÷:]/g, '/')
      .replace(/\s+/g, '');
  }

  /** Нескінченний десятковий: 1.2(7) = (127 − 12)/90; q — той самий дріб точно. */
  function repeating(s, i) {
    var m = /^(\d+)\.(\d*)\((\d+)\)/.exec(s.slice(i));
    if (!m) return null;
    var q = [Number(m[1] + m[2] + m[3]) - Number(m[1] + m[2]), Math.pow(10, m[2].length) * (Math.pow(10, m[3].length) - 1)];
    return { n: m[0].length, tok: { t: 'num', v: q[0] / q[1], s: m[0].replace('.', ','), q: q } };
  }

  function readNumber(s, i) {
    var m = /^[0-9.]+/.exec(s.slice(i)), period = repeating(s, i);
    if (period) return period;
    if (m && !isFinite(Number(m[0]))) throw new Error('Незрозуміле число «' + m[0] + '»');
    if (m && s.charAt(i + m[0].length) === '°') return { n: m[0].length + 1, tok: { t: 'num', v: Number(m[0]) * Math.PI / 180, s: m[0].replace('.', ',') + '°' } };
    return m && { n: m[0].length, tok: { t: 'num', v: Number(m[0]) } };
  }

  /** Функція, стала чи літера. any — будь-яка літера з номером, інакше лише x. */
  function readName(s, i, any) {
    if (!(any ? /[A-Za-zα-ω]/ : /[A-Za-zπ]/).test(s.charAt(i))) return null;
    var nm = nameAt(s, i);
    if (any && (!nm || nm.tok.v === 'x')) nm = letterAt(s, i);
    if (!nm) throw new Error('Невідоме позначення «' + /^[A-Za-zπ]+/.exec(s.slice(i))[0] + '»');
    var next = s.charAt(i + nm.n), who = nm.tok.v;
    if (nm.tok.t === 'v' && /[0-9]/.test(next)) throw new Error('Після ' + who + ' потрібен знак: ' + who + '^' + next + ' або ' + who + '*' + next);
    return nm;
  }

  /** src — формула без назви; any — можна будь-які літери, а не лише x. */
  function tokenize(src, any) {
    var s = clean(src, any), out = [], i = 0, bars = 0;
    // модуль: |…| — та сама abs(…); риска закриває, якщо перед нею вже є що закрити
    function bar() {
      var shut = bars && out.length && ends(out[out.length - 1]);
      bars += shut ? -1 : 1;
      return shut ? [{ t: ')' }] : [{ t: 'fn', v: 'abs' }, { t: '(' }];
    }
    function sign(ch) {
      if ('+-*/^()'.indexOf(ch) < 0) throw new Error('Незрозумілий символ «' + ch + '»');
      return [{ t: ch }];
    }
    while (i < s.length) {
      var ch = s.charAt(i), r = readNumber(s, i) || readName(s, i, any);
      out = out.concat(r ? r.tok : ch === '|' ? bar() : sign(ch));
      i += r ? r.n : 1;
    }
    if (bars) throw new Error('Не вистачає другої риски «|»');
    return out;
  }

  /** Чи цей знак закінчує множник: після нього «(» чи «|» — уже наступний. */
  function ends(t) { return t.t === 'num' || t.t === 'v' || t.t === ')'; }

  /* Неявне множення: 2x, 3(x+1), (x+1)(x-1), 2sin(x).
     Пишуть саме так, і вимагати зірочку означало б сперечатися зі звичкою. */
  function insertMul(tok) {
    var out = [];
    for (var i = 0; i < tok.length; i++) {
      out.push(tok[i]);
      var a = tok[i], b = tok[i + 1];
      if (!b) break;
      var bStart = b.t === 'num' || b.t === 'v' || b.t === '(' || b.t === 'fn';
      if (ends(a) && bStart) out.push({ t: '*', im: 1 });       // im — знака не писали: sin 2x — це sin(2x)
    }
    return out;
  }

  /* ============================================================
     Розбір у дерево
     ============================================================ */

  function parse(tok) {
    var pos = 0;

    function peek() { return tok[pos]; }
    function eat(t) {
      if (tok[pos] && tok[pos].t === t) { pos++; return true; }
      return false;
    }

    function expr() {
      var node = term();
      for (;;) {
        if (eat('+')) node = { op: '+', a: node, b: term() };
        else if (eat('-')) node = { op: '-', a: node, b: term() };
        else return node;
      }
    }

    function term() {
      var node = unary();
      for (;;) {
        if (eat('*')) node = { op: '*', a: node, b: unary() };
        else if (eat('/')) node = { op: '/', a: node, b: unary() };
        else return node;
      }
    }

    /* Мінус слабший за степінь: −x² — це −(x²), а не (−x)². Інакше
       найзвичайніша парабола вітками вниз малювалася б вітками вгору. */
    function unary() {
      if (eat('-')) return { op: 'neg', a: unary() };
      if (eat('+')) return unary();
      return power();
    }

    function power() {
      var node = atom();
      // праворуч наліво: 2^3^2 — це 2^(3^2); показник може бути відʼємним
      if (eat('^')) return { op: '^', a: node, b: unary() };
      return node;
    }

    function atom() {
      var t = peek();
      if (!t) throw new Error('Формула обірвалася');
      pos++;
      if (t.t === 'num') return numeral(t);
      if (t.t === 'v') return t.v === 'x' ? { op: 'x' } : { op: 'v', v: t.v };
      if (t.t === 'fn') return call(t);
      if (t.t === '(') return closed(expr());
      throw new Error('Зайвий символ у формулі');
    }

    function numeral(t) { return t.q ? { op: 'num', v: t.v, s: t.s, q: t.q } : t.s ? { op: 'num', v: t.v, s: t.s } : { op: 'num', v: t.v }; }

    function closed(node) {
      if (!eat(')')) throw new Error('Не вистачає закритої дужки');
      return node;
    }

    function call(t) {
      var base = t.base ? baseOf() : null, pow = eat('^') ? atom() : null;                    // sin²x — це (sin x)²
      if (peek() && peek().im) pos++;                        // log_2 (x) — це не множення
      var arg = eat('(') ? closed(expr()) : bareArg(t), node = base ? { op: 'log', a: base, b: arg } : { op: 'fn', v: t.v, a: arg };
      return pow ? { op: '^', a: node, b: pow } : node;
    }

    function baseOf() {
      if (!eat('(')) throw new Error('Після log_ потрібна основа: log_2(x)');
      return closed(expr());
    }

    /** Аргумент без дужок: sin 2x — це sin(2x), а sin x cos x і √x(√x − 1) — добуток двох. */
    function bareArg(t) {
      if (!peek()) throw new Error('Після ' + (t.base ? 'основи' : t.v) + ' потрібен аргумент: ' + (t.base ? 'log_2' : t.v) + '(x)');
      var arg = power();
      var stop = t.v === 'sqrt' || t.v === 'cbrt' ? ['fn', '('] : ['fn'];
      while (peek() && peek().im && stop.indexOf(tok[pos + 1].t) < 0) { pos++; arg = { op: '*', a: arg, b: power() }; }
      return arg;
    }

    var root = expr();
    if (pos < tok.length) throw new Error('Зайве в кінці формули');
    return root;
  }

  var TWO = {
    '+': function (a, b) { return a + b; }, '-': function (a, b) { return a - b; },
    '*': function (a, b) { return a * b; }, '/': function (a, b) { return a / b; }, '^': Math.pow,
    log: function (base, v) { return base > 0 ? Math.log(v) / Math.log(base) : NaN; }
  };
  function minus(v) { return -v; }

  /** Дерево → функція від значень літер: code(tree)({ x: 3, a: 1 }). how — чим рахувати дії, коли не звичайними. */
  P.code = function code(n, how) {
    if (!n.a) return leaf(n);
    var a = code(n.a, how), b = n.b && code(n.b, how), T = how || P.USUAL;
    var act = b ? T.two[n.op] : n.op === 'neg' ? minus : T.fn[n.v];
    return b ? function (env) { return act(a(env), b(env)); } : function (env) { return act(a(env)); };
  };
  P.USUAL = { fn: FN, two: TWO };

  /** Число чи літера. */
  function leaf(n) {
    var name = n.v || 'x';
    return n.op === 'num' ? function () { return n.v; } : function (env) { return env[name]; };
  }

  /* ============================================================
     Дерево — назад у запис
     ============================================================
     Як пишуть від руки: x² − 2x, log_{|x|}(x² − 1), √x·√a. Його ж читає P.expr, а набирає Frac.put. */

  var RANK = { '+': 0, '-': 0, neg: 1, '*': 2, '/': 2, '^': 3 };
  function rank(n) { return n.op in RANK ? RANK[n.op] : 4; }
  /** Ціле число, хоч і з мінусом: показник угорі. */
  function whole(n) {
    var v = n.op === 'neg' ? n.a.op === 'num' && -n.a.v : n.op === 'num' && n.v;
    return typeof v === 'number' && v === Math.round(v) ? v : null;
  }
  function wrap(n, least) { var s = P.show(n); return rank(n) < least ? '(' + s + ')' : s; }

  var SPECIAL = { sqrt: '√', cbrt: '∛', log2: 'log_{2}', log3: 'log_{3}', log10: 'lg' };
  /** Функція, яку пишуть словом, — цим словом; модуль, корінь — порожньо. */
  function word(n) {
    if (n.op === 'log') return 'log_{' + P.show(n.a) + '}';
    var w = n.op === 'fn' && n.v !== 'abs' ? SPECIAL[n.v] || n.v : '';
    return /^[√∛]/.test(w) ? '' : w;
  }

  /** Назва з аргументом: sin 2x, а sin(x + 1) — у дужках. up — показник: sin² x. */
  function applied(w, arg, up) {
    var s = P.show(arg);
    return w + (up || '') + (/^[\dA-Za-zα-ω,°₀-₉⁰¹²³⁴-⁹⁻]+$/.test(s) ? ' ' + s : '(' + s + ')');
  }

  /** Чи закінчується аргументом без дужок: далі множник пишуть через крапку, інакше він теж став би аргументом. */
  function open(n) {
    if (n.op === '*') return open(n.b);
    if (n.op === 'neg') return open(n.a);
    if (n.op === '^') return !!word(n.a) && open(n.a);
    return (n.op === 'log' || (n.op === 'fn' && n.v !== 'abs')) && !/\)$/.test(P.show(n));
  }

  /** Чи на стику літер ненароком вийде назва функції: l·n, p·i. */
  function glued(L, R) {
    var a = /[A-Za-z]*$/.exec(L)[0], s = a + /^[A-Za-z]*/.exec(R)[0];
    for (var i = 0; i < a.length; i++) { var nm = nameAt(s, i); if (nm && nm.n > a.length - i) return true; }
    return false;
  }

  function product(n) {
    var L = wrap(n.a, 1), R = wrap(n.b, n.b.op === '/' ? 3 : 2), fn = nameAt(R, 0);
    if (open(n.a) || /^(?:\d|\(−)/.test(R) || /\|·\|/.test(L.slice(-1) + '·' + R.charAt(0))) return L + '·' + R;
    if (glued(L, R)) return L + '·' + R;
    return L + (fn && fn.n > 1 && fn.tok.t === 'fn' ? ' ' : '') + R;
  }

  function power(n) {
    var k = whole(n.b), up = k === null ? '^{' + P.show(n.b) + '}' : small(String(k), HIGH);
    if (k > 0 && word(n.a)) return applied(word(n.a), n.a.op === 'log' ? n.a.b : n.a.a, up);
    return (n.a.op === 'fn' && n.a.v !== 'abs' ? '(' + P.show(n.a) + ')' : wrap(n.a, 4)) + up;
  }

  function called(n) {
    var s = P.show(n.a);
    if (n.v === 'abs') return '|' + s + '|';
    if (n.v === 'exp') return 'e^{' + s + '}';
    return word(n) ? applied(word(n), n.a) : SPECIAL[n.v] + (/^(?:[\d,]+|[A-Za-zα-ω][₀-₉]*)$/.test(s) ? s : '(' + s + ')');
  }

  var WRITE = {
    num: function (n) { return n.s || String(n.v).replace('-', '−').replace('.', ','); },
    x: function () { return 'x'; },
    v: function (n) { return small(n.v, LOW); },
    neg: function (n) { return '−' + wrap(n.a, 2); },
    '+': function (n) { return P.show(n.a) + ' + ' + wrap(n.b, 2); },
    '-': function (n) { return P.show(n.a) + ' − ' + wrap(n.b, 2); },
    '*': product,
    '/': function (n) { return wrap(n.a, n.a.op === '/' ? 3 : 1) + '/' + wrap(n.b, 3); },
    '^': power,
    fn: called,
    log: function (n) { return applied(word(n), n.b); }
  };

  /** Дерево (P.expr(…).tree) → запис. */
  P.show = function (n) { return WRITE[n.op](n); };

  /* ============================================================
     Назовні
     ============================================================ */

  /**
   * Перетворити текст формули на функцію.
   *
   * Повертає {f, err}. Якщо err не порожній — формула не читається, і саме
   * цей рядок треба показати людині: «Невідоме позначення «у»» корисніше за
   * порожній графік.
   *
   * Функція завжди повертає число або NaN і ніколи не кидає: точку з NaN
   * малювання просто пропускає, і графік з розривом лишається графіком.
   */
  P.compile = function (src) {
    var R = treeOf(P.split(src).ex, false), tree = R.tree;
    if (!tree) return { f: null, err: R.err };

    var run = P.code(tree), raw = function (x) { return run({ x: x }); };
    var f = function (x) {
      var v = raw(x);
      return typeof v === 'number' && isFinite(v) ? v : NaN;
    };
    f.raw = raw;                  // нескінченність тут — не «немає значення»: асимптотам це різниця

    // перевіряємо на кількох точках: формула може розібратись, але не рахувати
    var ok = false;
    for (var i = -3; i <= 3 && !ok; i++) if (!isNaN(f(i + 0.37))) ok = true;
    if (!ok) return { f: null, err: 'Формула нічого не обчислює' };

    return { f: f, err: '' };
  };

  function treeOf(src, any) {
    try {
      var tok = insertMul(tokenize(src, any));
      return tok.length ? { tree: parse(tok), tok: tok } : { err: 'Формула порожня' };
    } catch (e) {
      return { err: e.message };
    }
  }

  /**
   * Вираз із будь-якими літерами: «2ab(a − b)», «x₁x₂²».
   * { f({ a: 3, b: 2 }) → число чи NaN, vars — з яких літер складено, tree, err }.
   * Номер літери — частина назви: x₁ і x_1 — це x1.
   */
  P.expr = function (src) {
    var R = treeOf(String(src || ''), true), seen = {};
    if (!R.tree) return { f: null, vars: [], tree: null, err: R.err };
    R.tok.forEach(function (t) { if (t.t === 'v') seen[t.v] = 1; });
    var run = P.code(R.tree);
    return { tree: R.tree, vars: Object.keys(seen).sort(), err: '', f: function (env) {
      var v = run(env);
      return typeof v === 'number' && isFinite(v) ? v : NaN;
    } };
  };

  /**
   * Нулі й розриви функції на проміжку — основа методу інтервалів.
   *
   * Шукаємо не формулою, а перебором зі згущенням: формулу пише людина, і
   * вона може бути якою завгодно. Зате розвʼязок не залежить від того, чи
   * зуміли ми розкласти многочлен на множники.
   *
   * Розрив від кореня відрізняємо за поведінкою: у корені функція
   * переходить через нуль і лишається малою, у розриві — злітає. Для
   * нерівностей це принципово різні точки: корінь може входити у
   * відповідь, розрив — ніколи.
   *
   * У дотику — (x − √2)² — знак не міняється, а крок сітки повз точку
   * проскакує. Його видає низина |f|, яка доходить до нуля (dip).
   */
  P.roots = function (f, a, b) {
    var out = [];
    var N = 4000;
    var h = (b - a) / N;

    function push(x, kind) {
      x = Math.round(x * 1e12) / 1e12;
      /* Точку на самому краю проміжку не показуємо: це не особливість
         функції, а край того, що ми взагалі дивилися. Інакше sqrt(x)
         отримувала б зайву позначку на лівому кінці осі. */
      if (Math.abs(x - a) < Math.abs(h) || Math.abs(x - b) < Math.abs(h)) return;
      for (var i = 0; i < out.length; i++) {
        if (Math.abs(out[i].x - x) < Math.abs(h) * 2) return;   // це той самий
      }
      out.push({ x: x, kind: kind });
    }

    /* Точну межу «є значення / немає значення» знаходимо діленням навпіл.
       Без цього точка сідала на вузол сітки: у (x−1)/(x−2) розрив опинявся
       в 1.995 замість 2, а 1/x давав аж два розриви обабіч нуля. */
    function edge(good, bad) {
      for (var k = 0; k < 60; k++) {
        var mid = (good + bad) / 2;
        if (isNaN(f(mid))) bad = mid; else good = mid;
      }
      return bad;
    }

    var gapL = null;                          // де почалася діра в області визначення
    var prevX = a, prevY = f(a), beforeY = NaN;
    if (!isNaN(prevY) && Math.abs(prevY) < 1e-12) push(a, 'root');
    if (isNaN(prevY)) gapL = a;

    for (var i = 1; i <= N; i++) {
      var x = a + h * i;
      var y = f(x);

      if (isNaN(y) || isNaN(prevY)) {
        if (!isNaN(prevY) && isNaN(y)) gapL = edge(prevX, x);       // входимо в діру
        else if (isNaN(prevY) && !isNaN(y)) {
          var gapR = edge(x, prevX);
          /* Діра шириною в точку — це розрив (1/x у нулі). Широка діра —
             це край області визначення, і в неї є два краї. */
          if (gapL == null || gapR - gapL < (b - a) * 1e-6) push(gapR, 'pole');
          else { push(gapL, 'pole'); push(gapR, 'pole'); }
          gapL = null;
        }
        prevX = x; beforeY = NaN; prevY = y;
        continue;
      }

      var low = dip(f, x, h, [beforeY, prevY, y]);
      if (low != null) push(low, 'root');
      beforeY = prevY;
      if (Math.abs(y) < 1e-12) { push(x, 'root'); prevX = x; prevY = y; continue; }

      if ((prevY < 0) !== (y < 0)) {
        /* Знак змінився. Ділимо навпіл і дивимось, куди йде значення: до
           нуля — корінь, у нескінченність — розрив. */
        var lo = prevX, hi = x, lv = prevY, mid = lo, mv = lv;
        for (var k = 0; k < 60; k++) {
          mid = (lo + hi) / 2;
          mv = f(mid);
          if (isNaN(mv)) break;
          if ((lv < 0) !== (mv < 0)) { hi = mid; } else { lo = mid; lv = mv; }
        }
        var jump = Math.max(Math.abs(prevY), Math.abs(y));
        push(mid, (isNaN(mv) || Math.abs(mv) > 1e-4 * jump + 1e-6) && jump > 1e3
          ? 'pole' : (isNaN(mv) ? 'pole' : 'root'));
      }

      prevX = x; prevY = y;
    }

    out.sort(function (p, q) { return p.x - q.x; });
    return out;
  };

  /** Де f торкається нуля між вузлами x − 2h, x − h, x (значення в них — v), не міняючи знака; не торкається — null. */
  function dip(f, x, h, v) {
    var side = v[1] < 0 ? -1 : 1, g = v.map(function (y) { return y * side; });
    if (!(g[1] > 0 && Math.min(g[0], g[2]) >= g[1])) return null;               // NaN чи інший знак поруч — не дотик
    var lo = x - 2 * h, hi = x;
    for (var k = 0; k < 60; k++) {
      var third = (hi - lo) / 3;
      if (f(lo + third) * side < f(hi - third) * side) hi -= third; else lo += third;
    }
    var at = (lo + hi) / 2;
    return f(at) * side < 1e-4 * Math.max(g[0], g[2]) ? at : null;              // не нуль, а низина над віссю, — не дотик
  }

  /**
   * Розвʼязати нерівність методом інтервалів.
   *
   * op — один із '>', '>=', '<', '<='. Повертає точки, проміжки-відповідь і
   * знак на кожному проміжку: рівно те, що малюють на дошці.
   */
  P.solveIneq = function (f, op, a, b) {
    var pts = P.roots(f, a, b);
    var strict = op === '>' || op === '<';
    var want = op === '>' || op === '>=' ? 1 : -1;

    // межі проміжків: краї плюс усі знайдені точки
    var cuts = [a].concat(pts.map(function (p) { return p.x; })).concat([b]);
    var spans = [], signs = [];

    for (var i = 0; i < cuts.length - 1; i++) {
      var lo = cuts[i], hi = cuts[i + 1];
      if (hi - lo < 1e-9) continue;

      /* Пробуємо кілька точок усередині: рівно посередині функція може
         випадково не визначитись, і цілий проміжок отримав би не той знак. */
      var s = 0;
      for (var t = 1; t <= 5 && !s; t++) {
        var v = f(lo + (hi - lo) * t / 6);
        if (!isNaN(v) && v !== 0) s = v > 0 ? 1 : -1;
      }
      if (!s) continue;

      signs.push({ a: lo, b: hi, s: s });
      if (s === want) spans.push({ a: lo, b: hi });
    }

    /* Точки: корінь входить у відповідь лише при нестрогому знаку, розрив —
       ніколи. Саме це найчастіше й губиться в зошиті. */
    var marks = pts.map(function (p) {
      return { x: p.x, o: p.kind === 'pole' ? 1 : (strict ? 1 : 0), pole: p.kind === 'pole' ? 1 : 0 };
    });

    return { marks: marks, spans: spans, signs: signs, points: pts };
  };

  /**
   * Визначений інтеграл — методом Сімпсона.
   *
   * Не прямокутниками: на тих самих обчисленнях Сімпсон дає похибку на
   * кілька порядків меншу, а для многочленів до третього степеня —
   * точне значення. На уроці це важливо: ∫₀¹x²dx має показати 0.333, а не
   * 0.3325, бо інакше перше питання буде про похибку, а не про інтеграл.
   */
  P.integral = function (f, a, b, n) {
    if (!(b > a)) { var t = a; a = b; b = t; }
    n = Math.max(2, (n || 400));
    if (n % 2) n++;                              // Сімпсон вимагає парної кількості

    var h = (b - a) / n;
    var s = 0, bad = 0;

    for (var i = 0; i <= n; i++) {
      var v = f(a + h * i);
      if (isNaN(v)) { bad++; continue; }
      var w = (i === 0 || i === n) ? 1 : (i % 2 ? 4 : 2);
      s += w * v;
    }
    if (bad > n * 0.02) return NaN;               // забагато розривів — числа не буде
    return s * h / 3;
  };

  /* ============================================================
     Асимптоти: вертикальні, горизонтальні, похилі
     ============================================================

     Числом, а не алгеброю: формулу пише людина, і вона може бути якою
     завгодно. Вертикальна — там, де |f| росте без упину, хоч як близько
     підійти. Горизонтальна й похила — пряма y = kx + b, до якої графік
     наближається на нескінченності (горизонтальна — коли k = 0): k і b
     беремо на дедалі більших x і дивимось, чи вони зупиняються. */

  function finite(v) { return typeof v === 'number' && isFinite(v); }
  function endless(v) { return v === Infinity || v === -Infinity; }

  /** Чи росте |g| без упину, коли x іде до c з боку side (1 — справа, −1 — зліва). */
  function growsAt(g, c, side, h) {
    var y = [];
    for (var j = 0; j <= 5; j++) {
      var v = Math.abs(g(c + side * h * Math.pow(100, -j)));
      if (isNaN(v)) return false;                              // з цього боку функції немає
      if (endless(v)) return j > 0 && y[j - 1] > 1e6;          // уже не вміщається в число
      y.push(v);
      if (j > 1 && !(v > y[j - 1])) return false;
      /* Логарифм росте щоразу на стільки само, степінь — дедалі дужче, а
         звичайний горб чи край кореня — дедалі менше. */
      if (j > 2 && v - y[j - 1] < 0.6 * (y[j - 1] - y[j - 2])) return false;
    }
    return true;
  }

  /** Вертикальні асимптоти на проміжку. */
  function verticals(g, xa, xb) {
    var N = 1500, h = (xb - xa) / N, xs = [], ys = [], out = [], i;
    for (i = -1; i <= N + 1; i++) { xs.push(xa + h * i); ys.push(g(xa + h * i)); }

    function add(c) {
      var near = Math.round(c * 1e6) / 1e6;
      if (Math.abs(near - c) < 1e-9) c = near;                 // 0,9999999999 — це 1
      if (c < xa - 1e-9 || c > xb + 1e-9) return;
      if (!out.some(function (o) { return Math.abs(o - c) < 1e-6; })) out.push(c);
    }
    function test(c) { if (growsAt(g, c, 1, h) || growsAt(g, c, -1, h)) add(c); }

    /** Межа між a, де умова справджується, і b, де ні: останнє місце, де ще так. */
    function last(a, b, is) {
      for (var k = 0; k < 100; k++) { var c = (a + b) / 2; if (is(g(c))) a = c; else b = c; }
      return a;
    }
    /* Значення не вміщаються в число (e^(1/x) біля нуля) на цілому проміжку
       навколо p. Асимптота — посередині, якщо графік злітає з обох боків, а
       як лише з одного — на протилежному краю. */
    function overflow(p, a, b) {
      function ok(v) { return !endless(v); }
      var l = last(a, p, ok), r = last(b, p, ok);
      if (r - l < 1e-9) return test((l + r) / 2);
      var L = Math.abs(g(l)) > 1e300, R = Math.abs(g(r)) > 1e300;
      if (L && R) add((l + r) / 2); else if (R) add(l); else if (L) add(r);
    }
    /** Між a і b функція міняє знак: корінь або розрив. */
    function signs(a, b, ya) {
      var lo = a, hi = b;
      for (var k = 0; k < 100; k++) {
        var c = (lo + hi) / 2, y = g(c);
        if (endless(y)) return overflow(c, a, b);
        if (isNaN(y)) return test(c);
        if ((y < 0) === (ya < 0)) lo = c; else hi = c;
      }
      test((lo + hi) / 2);
    }
    /** |g| має горб між a і b: ідемо на вершину — вона або є, або це розрив без зміни знака (1/x²). */
    function peak(a, b) {
      var lo = a, hi = b;
      for (var k = 0; k < 100; k++) {
        var c1 = lo + (hi - lo) / 3, c2 = hi - (hi - lo) / 3, y1 = g(c1), y2 = g(c2);
        if (endless(y1)) return overflow(c1, a, b);
        if (endless(y2)) return overflow(c2, a, b);
        if (Math.abs(y1) < Math.abs(y2)) lo = c1; else hi = c2;
      }
      test((lo + hi) / 2);
    }

    for (i = 1; i < xs.length; i++) {
      var y0 = ys[i - 1], y1 = ys[i];
      if (endless(y1)) {
        var j = i;
        while (j < xs.length && endless(ys[j])) j++;
        if (!endless(y0) && j < xs.length) overflow(xs[i], xs[i - 1], xs[j]);
      } else if (endless(y0)) continue;
      else if (isNaN(y0) !== isNaN(y1)) test(isNaN(y0) ? last(xs[i], xs[i - 1], finite) : last(xs[i - 1], xs[i], finite));
      else if (y0 * y1 < 0) signs(xs[i - 1], xs[i], y0);
      else if (finite(ys[i + 1]) && Math.abs(y1) > Math.abs(y0) && Math.abs(y1) >= Math.abs(ys[i + 1])) peak(xs[i - 1], xs[i + 1]);
    }
    return out.sort(function (a, b) { return a - b; });
  }

  /* Де шукаємо границю на нескінченності. Далеко — для дробів і коренів;
     близько — для показникової: далеко e^x не вміщається в число. У межах
     кожного кроку — п'ять точок: синус видає себе тим, що не вщухає. */
  var FAR = { at: [1e2, 1e3, 1e4, 1e5, 1e6], q: [1.0123457, 1.143, 1.306, 1.488, 1.731] };
  var NEAR = { at: [8, 16, 32, 64, 128], q: [1.0123457, 1.05, 1.08, 1.12, 1.16] };

  /** До чого прямує v(t), коли t росте; null — ні до чого. */
  function settles(v, S) {
    var R = [], y = [];
    for (var i = 0; i < S.at.length; i++) {
      var lo = Infinity, hi = -Infinity;
      for (var j = 0; j < S.q.length; j++) {
        var w = v(S.at[i] * S.q[j]);
        if (!finite(w)) return null;
        if (!j) y.push(w);
        lo = Math.min(lo, w); hi = Math.max(hi, w);
      }
      R.push(hi - lo);
    }
    var eps = 1e-9 * Math.max(1, Math.abs(y[4]));
    if (R[4] > 0.02 * R[0] && R[4] > eps) return null;           // не вщухає: росте чи коливається
    // останні три значення продовжуємо до границі: похибка зменшується щоразу в ту саму кількість разів
    var d1 = y[3] - y[2], d2 = y[4] - y[3], r = d2 / d1, L = y[4];
    if (Math.abs(d2) > 1e-13 && r > 0 && r < 0.6) L += d2 * r / (1 - r);
    var near = Math.round(L * 1000) / 1000;
    return Math.abs(L - near) <= Math.max(eps, 3 * R[4]) ? near : L;
  }

  /* Пряма, з якою графік просто збігається (y = 2x + 1, |x|), — не асимптота:
     наближення видно за тим, що відстань дрібнішає, а не одразу нуль. */
  function approaches(g, k, b, side) {
    var n = 0;
    for (var t = 0.5; t < 1e6; t *= 1.15) {
      var y = g(side * t), d = Math.abs(y - k * side * t - b) / Math.max(1, Math.abs(y));
      if (d > 1e-12 && d < 1e-2) n++;
    }
    return n > 1;
  }

  /** Горизонтальна чи похила з одного боку: { k, b } або null. */
  function lineAt(g, side) {
    var sets = [FAR, NEAR];
    for (var i = 0; i < sets.length; i++) {
      var k = settles(function (t) { return (g(2 * side * t) - g(side * t)) / (side * t); }, sets[i]);
      if (k === null) continue;
      if (Math.abs(k) < 1e-7) k = 0;
      var b = settles(function (t) { return g(side * t) - k * side * t; }, sets[i]);
      if (b !== null) return approaches(g, k, b, side) ? { k: k, b: b } : null;
    }
    return null;
  }

  /**
   * Усі асимптоти: x — вертикальні на проміжку [xa, xb]; lines — прямі
   * y = kx + b, at — де графік до неї наближається: '-', '+' чи '±'.
   */
  P.asymptotes = function (f, xa, xb) {
    var g = f.raw || f, l = lineAt(g, -1), r = lineAt(g, 1), lines = [];
    if (l && r && Math.abs(l.k - r.k) < 1e-7 && Math.abs(l.b - r.b) < 1e-6) lines.push({ k: l.k, b: l.b, at: '±' });
    else {
      if (l) lines.push({ k: l.k, b: l.b, at: '-' });
      if (r) lines.push({ k: r.k, b: r.b, at: '+' });
    }
    return { x: verticals(g, xa, xb), lines: lines };
  };

  /**
   * Сума прямокутників — те, з чого пояснюють інтеграл.
   * k: 'l' — висота в лівому кінці, 'r' — у правому, 'm' — посередині.
   */
  P.riemann = function (f, a, b, n, k) {
    n = Math.max(1, Math.min(200, Math.round(n) || 1));
    var w = (b - a) / n, rects = [], sum = 0;
    for (var i = 0; i < n; i++) {
      var x = a + w * i, h = f(k === 'r' ? x + w : k === 'm' ? x + w / 2 : x);
      rects.push({ a: x, b: x + w, h: h });
      sum += h * w;
    }
    return { rects: rects, sum: sum };
  };

  /**
   * Яке вікно показати, щоб графіки було видно, а клітинки були квадратні:
   * 10 одиниць на 8 (для синуса — 14 на 8). По висоті кадр стає там, де
   * кривих найбільше, осі — завжди в кадрі, вершини — теж. Далеко рознесені
   * гілки — кадр ширший; крива високо чи крута — одиниці по y стають дрібнішими.
   */
  P.autoWindow = function (fs, src) {
    var X = /(?:sin|cos)(?!h)|sec|tg|tan/i.test(src || '') ? 7 : 5, N = 200;
    function values(X) {
      var ys = [];
      fs.forEach(function (f) {
        for (var i = 0; f && i <= N; i++) { var y = f(-X + 2 * X * i / N); if (!isNaN(y)) ys.push(y); }
      });
      return ys;
    }
    /** Найкращий кадр заввишки 8k одиниць: де видно найбільшу частку кривих. */
    function frame(k) {
      var ys = values(X * k), H = 8 * k, best = -H / 2, top = share(best);
      function share(ya) { return ys.length ? ys.filter(function (y) { return y >= ya && y <= ya + H; }).length / ys.length : 1; }
      for (var ya = k - H; ya <= -k; ya += k) {
        var got = share(ya);
        if (got > top + 0.03 || (got > top - 1e-9 && Math.abs(ya + H / 2) < Math.abs(best + H / 2))) { best = ya; top = got; }
      }
      return { top: top, w: { xa: -X * k, xb: X * k, ya: best, yb: best + H, square: true } };
    }
    /** Вершини кривих між xa і xb — їхні y. Місце коло розриву (tg x, 1/x²) — не вершина. */
    function peaks(xa, xb) {
      var ys = [], h = (xb - xa) / N;
      fs.filter(Boolean).forEach(function (f) {
        var cuts = verticals(f.raw || f, xa, xb);
        for (var i = 1; i < N; i++) {
          var x = xa + h * i, y = f(x), p = f(x - h), q = f(x + h);
          if (((y >= p && y >= q) || (y <= p && y <= q)) && !cuts.some(function (c) { return Math.abs(c - x) <= h; })) ys.push(y);
        }
      });
      return ys;
    }
    /** Кадр росте вгору чи вниз, поки вершини не стануть у ньому, та ще й не на краю. null — котрась надто далеко. */
    function withPeaks(w, k) {
      var P = peaks(w.xa, w.xb), lo = Math.min.apply(null, P) - k / 2, hi = Math.max.apply(null, P) + k / 2;
      if (lo < w.ya - 5 * k || hi > w.yb + 5 * k) return null;
      while (w.ya > lo) w.ya -= k;
      while (w.yb < hi) w.yb += k;
      return w;
    }
    /** Квадратні клітинки: звичайний кадр, а як у ньому видно мало — ширший. null — так не показати. */
    function square() {
      var one = frame(1), fit = null;
      for (var k = 1.5; !fit && one.top < 0.6 && k <= 3; k += 0.5) {
        var wide = frame(k);
        if (wide.top > one.top + 0.12 && wide.top >= 0.5) fit = withPeaks(wide.w, k);
      }
      return fit || (one.top >= 0.15 ? withPeaks(one.w, 1) : null);
    }
    /** Одиниці по y — дрібніші: у кадрі всі вершини, а як їх немає — майже вся крива. */
    function squeezed() {
      var tops = peaks(-X, X), cut = tops.length ? 0.4 : 0.1, ys = values(X).sort(function (a, b) { return a - b; });
      var seen = tops.concat(0, ys[Math.floor(ys.length * cut)], ys[Math.floor(ys.length * (1 - cut))]);
      var lo = Math.min.apply(null, seen), hi = Math.max.apply(null, seen);
      var step = Math.pow(10, Math.floor(Math.log(hi - lo) / Math.LN10)) / 2;
      return { xa: -X, xb: X, ya: Math.floor(lo / step - 0.3) * step, yb: Math.ceil(hi / step + 0.3) * step };
    }
    return square() || squeezed();
  };

  /** Вміст {…} чи (…), що починається з i (після пробілів), — або один знак чи одна команда (\pi) — і де він скінчився. */
  function braces(s, i) {
    while (s.charAt(i) === ' ') i++;
    var open = s.charAt(i), close = { '{': '}', '(': ')' }[open], one = /^(?:\\[a-z]+|)/i.exec(s.slice(i))[0] || open;
    if (!close) return { in: one, end: i + one.length };
    for (var d = 0, j = i; j < s.length; j++) {
      if (s.charAt(j) === open) d++;
      else if (s.charAt(j) === close && !--d) return { in: s.slice(i + 1, j), end: j + 1 };
    }
    return { in: s.slice(i + 1), end: s.length };
  }

  /* Команда з аргументами у дужках → звичайний запис. */
  function unfold(s, cmd, n, make) {
    for (var at; (at = s.search(cmd)) >= 0;) {
      var head = cmd.exec(s), i = at + head[0].length, args = [head[1]];
      for (var k = 0; k < n; k++) { var b = braces(s, i); args.push(b.in); i = b.end; }
      s = s.slice(0, at) + make.apply(null, args) + s.slice(i);
    }
    return s;
  }

  var TEX_SIGN = { leqslant: '≤', leq: '≤', le: '≤', geqslant: '≥', geq: '≥', ge: '≥', neq: '≠', ne: '≠', lt: '<', gt: '>' };
  /** Формула LaTeX → той самий запис, яким її набирають: \frac{a}{b} → ((a)/(b)), мішане 2\frac{1}{3} → (2+1/3), 0{,}5 → 0.5. */
  P.plainTex = function (tex) {
    var s = String(tex || '').replace(/\\begin\{array\}\{[^}]*\}|\\(begin|end)\{[^}]*\}|\\left\s*\\\{|\\right\s*\./g, '')      // системи й таблиці
      .replace(/[$&]/g, '').replace(/\{,\}/g, '.')
      .replace(/\\([a-z]+)/g, function (t, w) { return TEX_SIGN[w] || t; })
      .replace(/\\(?:(?:left|right|displaystyle|quad|qquad)(?![a-z])|[,;!:])/g, ' ')
      .replace(/\\lvert|\\rvert|\\mid|\\vert/g, '|').replace(/\\cdot|\\times/g, '*').replace(/\\operatorname\s*\{([^{}]*)\}/g, '\\$1 ')
      .replace(/(^|[^\d.^_])(\d+)\s*\\[dt]?frac\s*(\d|\{\d+\})\s*(\d|\{\d+\})/g, '$1($2+$3/$4)');
    s = unfold(s, /\\[dt]?frac()/, 2, function (_, a, b) { return '((' + a + ')/(' + b + '))'; });
    s = unfold(s, /\\sqrt\s*\[([^\]]*)\]/, 1, function (n, a) { return n.trim() === '3' ? 'cbrt(' + a + ')' : '((' + a + ')^(1/(' + n + ')))'; });
    s = unfold(s, /\\sqrt()/, 1, function (_, a) { return 'sqrt(' + a + ')'; });
    s = unfold(s, /\\log\s*_()/, 1, function (_, b) { return 'log_(' + b + ')'; });
    return s.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\\/g, '').replace(/[.,;]\s*$/, '').trim();
  };

  /** Те саме без зайвих дужок — як набрали б руками: (1)/(x) → 1/x, x^(2) → x^2, log_(|x|) → log_|x|; кожен бік — без спільної пари. */
  P.typed = function (tex) {
    var s = P.plainTex(tex).replace(/(^|[(\/*+\-^=])\((\d+|x)\)/g, '$1$2').replace(/_\((\d+|[a-z]|\|[a-z]\|)\)/g, '_$1');
    return P.parts(s).map(function (p) { return (p.op ? ' ' + P.sign(p.op) + ' ' : '') + (p.s.charAt(0) === '(' && braces(p.s, 0).end === p.s.length ? p.s.slice(1, -1) : p.s); }).join('');
  };

  /** Формула LaTeX (з рукопису) → запис, який читає compile, з назвою функції, якщо вона не y. null — це не функція від x. */
  P.fromTex = function (tex) {
    var E = P.split(P.typed(tex)), ex = E.ex, ok = (!E.op || E.op === '=') && ex.indexOf('=') < 0 && /[xх]/i.test(ex) && !P.compile(ex).err;
    return ok ? (E.n && E.n !== 'y' ? E.n + ' = ' : '') + ex : null;
  };

  /** Усі формули розпізнаного (блоки board-latex), по одній: рядки math і рівності чи нерівності посеред тексту («при кожному $a$» — не формула). */
  P.texLines = function (blocks) {
    return (blocks || []).reduce(function (out, b) {
      if (b.kind === 'figure') return out;
      return out.concat(b.kind === 'math' ? String(b.tex).split(/\\\\(?:\s*\[[^\]]*\])?/) : (String(b.tex).match(/\$[^$]+\$/g) || []).filter(function (t) { return P.parts(P.plainTex(t)).length > 1; }));
    }, []);
  };

  /** Похідна за означенням — саме так, як її показують на уроці. */
  P.slopeAt = function (f, x, h) {
    h = h || 1e-6;
    var a = f(x - h), b = f(x + h);
    if (isNaN(a) || isNaN(b)) {
      // на краю області визначення беремо однобічну
      var c = f(x);
      if (isNaN(c)) return NaN;
      if (!isNaN(b)) return (b - c) / h;
      if (!isNaN(a)) return (c - a) / h;
      return NaN;
    }
    return (b - a) / (2 * h);
  };

  window.Plot = P;
})();
