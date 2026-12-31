/* Набір формул.

   Навіщо взагалі. Формулу можна написати картинкою або зверстати руками —
   так зроблено на більшості шпаргалок в інтернеті. Обидва шляхи погані:
   картинку не відредагуєш і не збільшиш, ручна верстка означає, що кожну
   нову формулу доводиться складати з тегів.

   Тут формулу пишуть текстом — a^2, \frac{1}{2}, \sqrt[3]{8} — а показується
   вона як формула: степінь угорі, дріб рискою, корінь із хвостиком.

   Свій маленький набір, а не готова бібліотека. KaTeX важить більше, ніж уся
   ця програма разом, і тягне за собою шрифти з чужого сервера. Тут потрібна
   шкільна математика, а не журнальна стаття: степені, індекси, дроби,
   корені й десяток знаків. Це вміщається у сто рядків і працює без мережі.

   Дріб — завжди з горизонтальною рискою, хоч би як його записали: a/b, ½ чи
   \frac{a}{b}. Де в рядку дріб — вирішує share/engine/frac.js. */

(function () {
  'use strict';

  var M = {};

  /* Слова, які пишуть із похилою рискою. Назви ті самі, що в TeX: якщо
     людина колись бачила формули в інтернеті, вона їх уже знає. */
  var SYM = {
    cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓',
    le: '≤', ge: '≥', ne: '≠', approx: '≈', equiv: '≡',
    to: '→', Rightarrow: '⇒', Leftrightarrow: '⇔', mapsto: '↦',
    infty: '∞', deg: '°', angle: '∠', triangle: '△',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε',
    theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', omega: 'ω',
    Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω',
    in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', varnothing: '∅',
    forall: '∀', exists: '∃', sum: '∑', prod: '∏', int: '∫',
    iint: '∬', iiint: '∭', oint: '∮', oiint: '∯',
    partial: '∂', nabla: '∇', Int: '∫',
    parallel: '∥', perp: '⊥', sim: '∼', propto: '∝',
    lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋',
    langle: '⟨', rangle: '⟩', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖',
    mid: '∣', nmid: '∤', cong: '≅', simeq: '≃', ll: '≪', gg: '≫',
    subseteq: '⊆', supseteq: '⊇', supset: '⊃', setminus: '∖', emptyset: '∅',
    oplus: '⊕', otimes: '⊗', circ: '∘', bullet: '•', ast: '∗', star: '⋆',
    leq: '≤', geq: '≥', neq: '≠', leqslant: '≤', geqslant: '≥',
    nleq: '≰', ngeq: '≱', dots: '…', dotsc: '…', dotsb: '⋯',
    vdots: '⋮', ddots: '⋱', prime: '′', square: '□', blacksquare: '■',
    leftarrow: '←', rightarrow: '→', longrightarrow: '⟶', longleftarrow: '⟵', slash: '/',
    implies: '⇒', impliedby: '⇐', iff: '⇔',
    zeta: 'ζ', eta: 'η', iota: 'ι', kappa: 'κ', nu: 'ν', xi: 'ξ',
    rho: 'ρ', tau: 'τ', upsilon: 'υ', chi: 'χ', psi: 'ψ',
    varphi: 'φ', varepsilon: 'ε', vartheta: 'ϑ', varrho: 'ϱ', ell: 'ℓ',
    Gamma: 'Γ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Phi: 'Φ', Psi: 'Ψ',
    // рівність фігур, наслідування у зворотний бік, заперечення, включення
    cong: '≅', Leftarrow: '⇐', neg: '¬', subseteq: '⊆', supseteq: '⊇',
    supset: '⊃', setminus: '∖',
    ldots: '…', cdots: '⋯', quad: ' ', qquad: '  '
  };

  /* stacked — межі зверху й знизу; інакше збоку, як заведено для інтеграла. */
  var BIGOP = {
    int:   { glyph: '∫', stacked: false },
    iint:  { glyph: '∬', stacked: false },
    iiint: { glyph: '∭', stacked: false },
    oint:  { glyph: '∮', stacked: false },
    sum:   { glyph: '∑', stacked: true },
    prod:  { glyph: '∏', stacked: true },
    lim:   { glyph: 'lim', stacked: true, fn: true },
    max:   { glyph: 'max', stacked: true, fn: true },
    min:   { glyph: 'min', stacked: true, fn: true }
  };

  /** Чи «!» перед «=» — факторіал: 5!=120, (n-1)!=720, b!(a-b)!=2. А x-1!=2, f(x)!=2, a^2!=4 і k!=0 — «не дорівнює». */
  function factorial(left, right) {
    var side = left.replace(/\\(?:left|right|cdot|times|[lc]?dots|binom)/g, ' ').split(/[=<>≤≥≠]/).pop();
    if (/^\s*0/.test(right)) return false;
    if (/!/.test(side)) return true;
    return !/[a-jl-mo-zA-Zα-ωΑ-Ω]/.test(side) && (/\([^(),;]*\)$/.test(side) || (/[nk]/.test(side) ? /(?:^|[^\^_])[nk]$/ : /(?:^|[^\^_\d}])\d+$/).test(side));
  }

  /* Скорочення для тих, хто не хоче пам'ятати похилі риски. Замінюємо до
     розбору, бо після нього рядок уже містить теги. */
  var SHORT = [
    [/<=/g, '≤'], [/>=/g, '≥'], [/!=/g, function (m, at, s) { return factorial(s.slice(0, at), s.slice(at + 2)) ? m : '≠'; }], [/->/g, '→'], [/=>/g, '⇒'],
    [/\+-/g, '±'], [/\*/g, '·']
  ];

  function esc(c) {
    return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;'
         : c === '"' ? '&quot;' : c;
  }

  /** Прочитати {…} з урахуванням вкладених дужок. */
  function readGroup(s, i) {
    if (s[i] !== '{') return { body: '', end: i };
    var depth = 0, start = i + 1;
    for (var j = i; j < s.length; j++) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}') { depth--; if (!depth) return { body: s.slice(start, j), end: j + 1 }; }
    }
    return { body: s.slice(start), end: s.length };     // забули закрити — беремо решту
  }

  /** Аргумент степеня чи індексу: або {група}, або один символ. */
  function readArg(s, i) {
    if (s[i] === '{') return readGroup(s, i);
    if (i >= s.length) return { body: '', end: i };
    /* Команда як аргумент: у «60^\circ» градус — одне ціле, і читати
       лише зворотну риску означає лишити слово «circ» у тексті. */
    var cmd = /^\\[a-zA-Z]+/.exec(s.slice(i));
    if (cmd) return { body: cmd[0], end: i + cmd[0].length };
    // багатоцифрове число зверху читається як одне ціле: x^10, а не x^1 0
    var m = /^\d+/.exec(s.slice(i));
    if (m) return { body: m[0], end: i + m[0].length };
    return { body: s[i], end: i + 1 };
  }

  /** Чисельник чи знаменник: {група} або один знак — «\frac12» це ½. */
  function readPart(s, i) {
    while (s.charAt(i) === ' ') i++;
    return /\d/.test(s.charAt(i)) ? { body: s.charAt(i), end: i + 1 } : readArg(s, i);
  }

  /** Дужка, що відкривається в s[i], якщо всередині є дріб: вона стає заввишки з нього, а показник — угорі. */
  function readTall(s, i) {
    var p = /[([\\⌊⌈]/.test(s.charAt(i)) && Frac.pair(s, i);
    if (!p || !/\\[dtc]?frac/.test(s.slice(p.a, p.b))) return null;
    var at = { '^': '', '_': '' };
    for (var k; (k = s.charAt(p.end)) && k in at && !at[k];) { var arg = readArg(s, p.end + 1); at[k] = parse(arg.body); p.end = arg.end; }
    return { html: Frac.view.par(bracket(p.o), bracket(p.c), parse(s.slice(p.a, p.b)), at['^'], at._), end: p.end };
  }

  /** «\left\lfloor» → «⌊», «\right.» → нічого: сам знак дужки. */
  function bracket(tex) {
    var b = tex.replace(/^\\(?:left|right)(?![a-z])\s*/, '').replace(/^\\([a-zA-Z]+)$/, function (_, n) { return SYM[n] || ''; });
    return b === '.' ? '' : b.replace(/^\\/, '');
  }

  /* Сукупність («або») пишуть масивом із квадратною дужкою ліворуч — читаємо її як окреме середовище. */
  var ANYOF = /\\left\s*\[\s*\\begin\{array\}(?:\{[^{}]*\})?((?:(?!\\end\{array\})[\s\S])*)\\end\{array\}\s*\\right\s*\./g;

  function parse(s) {
    s = s.replace(ANYOF, '\\begin{anyof}$1\\end{anyof}');
    var out = '';
    var i = 0;

    while (i < s.length) {
      var c = s.charAt(i);
      var br = readTall(s, i);
      if (br) { out += br.html; i = br.end; continue; }

      if (c === '\\') {
        /* Проміжки й екрановані знаки. Без цього \\, перетворювалося на
           звичайну кому — і «120\\,000» читалося як «120,000», тобто зовсім
           інше число. */
        var nxt = s.charAt(i + 1);
        /* Вузький НЕрозривний пробіл: у «120\\,000» розрив між тисячами
           перетворив би одне число на два. */
        if (nxt === ',' || nxt === ':' || nxt === ';') { out += '\u202F'; i += 2; continue; }
        if (nxt === '!') { i += 2; continue; }
        /* Подвійна риска в TeX — новий рядок: у системах рівнянь і
           таблицях саме вона й розділяє рядки. */
        if (nxt === '\\') { out += '<br>'; i += 2; continue; }
        if (nxt === '{' || nxt === '}' || nxt === '%' || nxt === '&') {
          out += esc(nxt); i += 2; continue;
        }

        var m = /^\\([a-zA-Z]+)/.exec(s.slice(i));
        if (!m) { i++; continue; }
        var name = m[1];
        i += m[0].length;

        if (/^[dtc]?frac$/.test(name)) {
          var a = readPart(s, i);
          var b = readPart(s, a.end);
          i = b.end;
          out += Frac.view.frac(parse(a.body), parse(b.body));
          continue;
        }

        /* Команди TeX, що кажуть «розтягни дужку під вміст». Тут
           дужки й так звичайні, тож просто пропускаємо самі слова — інакше
           посеред формули стояли б самі ці слова. */
        if (name === 'left' || name === 'right') continue;

        /* Оформлювальні команди, які нічого не додають до змісту: розмір
           формули, примусові межі, розтягнуті дужки. Пропускаємо мовчки —
           інакше посеред умови стояли б самі ці слова. */
        if (/^(displaystyle|textstyle|limits|nolimits|bigl|bigr|Bigl|Bigr|big|Big|biggl|biggr|left\.|right\.)$/.test(name)) continue;

        /* Середовища TeX: системи, вирівняні рівності, таблиці.
           Повноцінно зверстати їх нема чим, але й показувати слова
           «begin cases» посеред умови не можна. Беремо суть: рядки
           лишаються рядками, стовпці — проміжками. */
        if (name === 'begin' || name === 'end') {
          var envg = readGroup(s, i);
          i = envg.end;
          // у array й tabular далі йде опис стовпців — він тут зайвий
          if (s.charAt(i) === '{') i = readGroup(s, i).end;
          /* Система рівнянь — з фігурною дужкою ліворуч: без неї два рядки
             читаються як дві окремі рівності, а не як «одночасно». */
          var any = envg.body === 'anyof', cases = any || envg.body === 'cases';
          if (name === 'begin' && /anyof|cases|array|tabular|matrix|aligned|align|gather/.test(envg.body)) {
            out += cases ? '<span class="mf-cases' + (any ? ' mf-cases--any' : '') + '"><span class="mf-rows">' : '<span class="mf-rows">';
          } else if (name === 'end' && /anyof|cases|array|tabular|matrix|aligned|align|gather/.test(envg.body)) {
            out += cases ? '</span></span>' : '</span>';
          }
          continue;
        }

        /* Вектор: стрілка над позначенням, як у підручнику. */
        if (name === 'vec' || name === 'overrightarrow') {
          var vg = readArg(s, i);
          i = vg.end;
          out += '<span class="mf-vec">' + parse(vg.body) + '</span>';
          continue;
        }

        if (name === 'hline' || name === 'vline' || name === 'notag' || name === 'nonumber') continue;

        /* Дуга кола: ◡AB — так її позначають у шкільних підручниках. */
        if (name === 'arc') {
          var ag = readArg(s, i);
          i = ag.end;
          out += '◡' + parse(ag.body);
          continue;
        }

        /* Множина чисел: \\mathbb{R} — дійсні, \\mathbb{Z} — цілі. */
        if (name === 'mathbb') {
          var bb = readGroup(s, i);
          i = bb.end;
          out += BB[bb.body.trim()] || esc(bb.body);
          continue;
        }

        /* Слова всередині формули — прямим шрифтом і без розбору. */
        if (name === 'text' || name === 'mathrm' || name === 'textrm' ||
            name === 'mbox' || name === 'operatorname') {
          var tg = readGroup(s, i);
          i = tg.end;
          // слова — без проміжку, що стоїть після назви функції: «(n множників)», а не «… )»
          var word = name === 'text' || name === 'textrm' || name === 'mbox';
          out += '<span class="' + (word ? 'mf-tx' : 'mf-fn') + '">' + esc(tg.body) + '</span>';
          continue;
        }

        /* Жирне й каліграфічне розбираємо як формулу: там позначення, не слова. */
        if (name === 'mathbf' || name === 'mathit' || name === 'mathcal' ||
            name === 'mathsf' || name === 'boldsymbol' ||
            name === 'added' || name === 'taken' || name === 'whole') {      // кольори доведення — лише в набраній формулі (beamer.js)
          var mg = readGroup(s, i);
          i = mg.end;
          out += parse(mg.body);
          continue;
        }

        /* Кількість сполучень. У школі це C з індексами — саме так її й
           читає учень, тому не «дужки стовпчиком», як в англійських книжках. */
        if (name === 'binom' || name === 'dbinom' || name === 'tbinom') {
          var bn = readGroup(s, i);
          var bk = readGroup(s, bn.end);
          i = bk.end;
          out += '<span class="mf-fn">C</span><sub>' + parse(bn.body) + '</sub>' +
                 '<sup>' + parse(bk.body) + '</sup>';
          continue;
        }

        /* Риска згори: спряжене число, середнє, позначення відрізка. */
        if (name === 'overline' || name === 'bar' || name === 'widebar') {
          var og = readGroup(s, i);
          i = og.end;
          out += '<span class="mf-bar" style="display:inline-block;border-top:.075em solid;line-height:1.1;margin:0 .04em">' + parse(og.body) + '</span>';
          continue;
        }

        /* Конгруенція за модулем: 7 ≡ 2 (mod 5). */
        if (name === 'pmod' || name === 'bmod' || name === 'mod') {
          var pg = s.charAt(i) === '{' ? readGroup(s, i) : null;
          if (pg) i = pg.end;
          var mod = '<span class="mf-fn">mod</span> ' + (pg ? parse(pg.body) : '');
          out += ' ' + (name === 'pmod' ? '<span style="white-space:nowrap">(' + mod + ')</span>' : mod);
          continue;
        }

        if (name === 'sqrt') {
          var idx = '';
          if (s.charAt(i) === '[') {
            var close = s.indexOf(']', i);
            if (close > 0) { idx = s.slice(i + 1, close); i = close + 1; }
          }
          var g = readGroup(s, i);
          i = g.end;
          out += Frac.view.root(parse(g.body), idx && parse(idx));
          continue;
        }

        /* Диференціал. У «dx» буква d означає дію, а не величину, тож
           курсив тут неправильний — і в підручнику вона пряма. */
        if (name === 'd') {
          var dg = s.charAt(i) === '{' ? readGroup(s, i) : null;
          if (dg) i = dg.end;
          out += '<span class="mf-d">d</span>' + (dg ? parse(dg.body) : '');
          continue;
        }

        /* Великі оператори: інтеграл, сума, добуток, границя.

           Межі в них стоять не в рядок, а біля самого знака — і по-різному:
           у суми зверху й знизу, в інтеграла збоку. Це не оформлення, а
           те, як формулу читають: «сума від i=1 до n» видно одним поглядом,
           а «∑_i=1^n» доводиться розбирати. */
        if (BIGOP[name]) {
          var sub = '', sup = '';
          for (var g2 = 0; g2 < 2; g2++) {
            if (s.charAt(i) === '_') { var ra = readArg(s, i + 1); sub = ra.body; i = ra.end; }
            else if (s.charAt(i) === '^') { var rb = readArg(s, i + 1); sup = rb.body; i = rb.end; }
            else break;
          }

          var glyph = BIGOP[name].glyph;
          var stacked = BIGOP[name].stacked;
          var head = BIGOP[name].fn
            ? '<span class="mf-fn">' + glyph + '</span>'
            : '<span class="mf-opsign">' + glyph + '</span>';

          if (!sub && !sup) { out += head; continue; }

          out += stacked
            ? '<span class="mf-big">' +
                '<span class="mf-over">' + (sup ? parse(sup) : '') + '</span>' +
                head +
                '<span class="mf-under2">' + (sub ? parse(sub) : '') + '</span>' +
              '</span>'
            : '<span class="mf-side">' + head +
                '<span class="mf-lim">' +
                  '<span class="mf-sup2">' + (sup ? parse(sup) : '') + '</span>' +
                  '<span class="mf-sub2">' + (sub ? parse(sub) : '') + '</span>' +
                '</span>' +
              '</span>';
          continue;
        }

        /* Назви функцій ставимо прямим шрифтом: sin x — це функція, а не
           добуток трьох літер, і курсив тут збиває. */
        if (/^(sin|cos|tg|ctg|tan|cot|sec|csc|cosec|sinh|cosh|tanh|log|ln|lg|arcsin|arccos|arctg|arcctg|arctan|arccot|sh|ch|th|max|min|gcd|lcm|det|exp|deg|arg|sup|inf)$/.test(name)) {
          out += '<span class="mf-fn">' + name + '</span>';
          continue;
        }

        out += SYM[name] || ('\\' + name);
        continue;
      }

      /* Фігурні дужки — це групування TeX, а не знак. Учень має побачити
         «0,2», а не «0{,}2». Літеральна дужка пишеться як \{ і вище вже
         оброблена. */
      if (c === '{' || c === '}') { i++; continue; }

      if (c === '^' || c === '_') {
        var arg = readArg(s, i + 1);
        i = arg.end;
        out += c === '^'
          ? '<sup>' + parse(arg.body) + '</sup>'
          : '<sub>' + parse(arg.body) + '</sub>';
        continue;
      }

      /* Літери курсивом, решта прямим — так набирають математику всюди,
         від підручника до статті. Це не примха: у «2x» курсивна двійка
         читається як частина позначення, а не як число, і вираз миттєво
         стає чужим. Тому нахиляємо тільки те, що позначає величину. */
      var run = '';
      while (i < s.length && isVar(s.charAt(i))) { run += s.charAt(i); i++; }
      if (run) { out += '<i class="mf-v">' + run + '</i>'; continue; }

      /* «&» у LaTeX — межа стовпців: перед знаком відношення це лише вирівнювання, деінде — проміжок. */
      if (c === '&') { out += /^\s*(?:[=<>≤≥≠≈]|\\(?:[lg]eq?|[lg]t|ne|approx|sim|equiv|iff|Rightarrow)(?![a-zA-Z]))/.test(s.slice(i + 1)) ? '' : '\u2003'; i++; continue; }

      out += esc(c) + (c === ';' && /[^\s\\]/.test(s.charAt(i + 1)) ? '\u00A0' : '');      // (a; b), а не (a;b)
      i++;
    }

    return out;
  }

  /* Множини чисел пишуть подвійною літерою. */
  var BB = { N: 'ℕ', Z: 'ℤ', Q: 'ℚ', R: 'ℝ', C: 'ℂ', P: 'ℙ', F: 'F' };

  /* Латиниця й мала грека — величини. Велика грека (Δ, Σ, Ω) традиційно
     лишається прямою, як і цифри та знаки дій. */
  function isVar(ch) {
    return /[A-Za-z\u03B1-\u03C9]/.test(ch);
  }

  /** Знаки, набрані двома клавішами, — одним: «<=» → «≤». */
  M.signs = function (s) { return SHORT.reduce(function (t, r) { return t.replace(r[0], r[1]); }, s); };

  /**
   * Формула в HTML. Порожнє на вході — порожнє на виході, без «undefined»
   * посеред аркуша.
   */
  M.render = function (src) {
    var s = String(src == null ? '' : src);
    if (!s.trim()) return '';
    var html = parse(Frac.tex(M.signs(s))), short = html.replace(/<[^>]*>|\u00A0/g, '').length <= 18;
    return '<span class="mf' + (short ? ' mf--one' : '') + '">' + html + '</span>';
  };

  /**
   * Текст, усередині якого є формули.
   *
   * Умови задач — звичайні речення, а формули в них стоять між доларами
   * або дужками TeX. Показувати таке як є не можна: учень читав би
   * «$x^2$» замість x². Тому ріжемо на шматки: слова лишаються словами
   * (з екрануванням), формули віддаємо набірнику.
   */
  var MATHCUT = /\$\$([\s\S]*?)\$\$|\$([^$]+)\$|\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;

  M.text = function (src, draw) {
    var str = String(src == null ? '' : src);
    if (!str.trim()) return '';
    var put = typeof draw === 'function' ? draw : M.render;      // draw — інший набір формул (texink.js)
    if (isFormula(str)) return put(str);

    var out = '';
    var at = 0;
    str.replace(MATHCUT, function (whole, d2, d1, par, brk, idx) {
      out += plain(str.slice(at, idx));
      var body = d2 != null ? d2 : d1 != null ? d1 : par != null ? par : brk;
      var block = d2 != null || brk != null;
      var html = put(body);
      out += block ? '<div class="mf-block">' + html + '</div>' : html;
      at = idx + whole.length;
      return whole;
    });
    out += plain(str.slice(at));
    return out;
  };

  /**
   * Те саме, але звичайним текстом — для дошки й буфера обміну.
   *
   * На дошці немає набірника формул, а в буфері — тегів. Лишати там
   * «\frac{2}{5}» не можна: учень має побачити дріб, а не команду. Тому
   * переводимо TeX у те, що читається без нічого: 2/5, √9, x², ≤.
   */
  M.plain = function (src) {
    var t = String(src == null ? '' : src);

    t = t.replace(/\$\$?/g, '');
    // літеральні фігурні дужки ховаємо, щоб їх не з'їло прибирання груп TeX
    t = t.replace(/\\\{/g, '').replace(/\\\}/g, '');
    t = t.replace(/\\(?:vec|overrightarrow)\{([^{}]*)\}/g, '$1⃗');
    t = t.replace(/\\(left|right|displaystyle|textstyle|limits|!)\b/g, '');
    t = t.replace(/\\begin\{[^}]*\}(\{[^}]*\})?/g, '\n').replace(/\\end\{[^}]*\}/g, '\n');
    t = t.replace(/\\\\/g, '\n');

    // дроби й корені — доти, доки є вкладені
    for (var k = 0; k < 6; k++) {
      var before = t;
      t = t.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
      t = t.replace(/\\sqrt\[([^\]]*)\]\{([^{}]*)\}/g, '$1√($2)');
      t = t.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)');
      t = t.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$1');
      t = t.replace(/\\binom\{([^{}]*)\}\{([^{}]*)\}/g, 'C($1,$2)');
      if (t === before) break;
    }
    t = t.replace(/\\mathbb\{([A-Z])\}/g, function (_, c) { return BB[c] || c; });
    t = t.replace(/\\pmod\{([^{}]*)\}/g, ' (mod $1)');

    // степені й індекси: одна цифра піднімається, решта лишається з дашком
    var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
                '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', 'n': 'ⁿ' };
    t = t.replace(/\^\{?(\\circ|[0-9n])\}?/g, function (_, c) {
      if (c === '\\circ') return '°';
      return SUP[c] || ('^' + c);
    });
    t = t.replace(/_\{([^{}]*)\}/g, '_$1');

    // назви символів словника — тими самими знаками, що й на екрані
    t = t.replace(/\\([a-zA-Z]+)/g, function (whole, name) {
      return SYM[name] !== undefined ? (SYM[name] || '') : name;
    });

    return t.replace(/[{}]/g, '').replace(//g, '{').replace(//g, '}')
      .replace(/[ \t]{2,}/g, ' ').trim();
  };

  /** Відповідь із банку — «(-1+\sqrt{7})/2» — теж формула, хоч доларів довкола немає: жодного слова в ній. */
  function isFormula(s) {
    return /[\\/^_]/.test(s) && !/[$\nА-Яа-яІіЇїЄєҐґ]|\\[()[\]]|:\/\/|\[asy\]/.test(s) && !/[A-Za-z]{3}/.test(s.replace(/\\[a-zA-Z]+/g, ''));
  }

  /** Слова навколо формул: екранування, дроби з рискою і перенесення рядків. */
  function plain(t) { return Frac.html(t).replace(/\n/g, '<br>'); }

  /** Те саме, але цілим блоком по центру — для головної формули картки. */
  M.block = function (src) {
    var html = M.render(src);
    return html ? '<div class="mf-block">' + html + '</div>' : '';
  };

  /* ============================================================
     Схеми графіків
     ============================================================

     Маленький малюнок замість слів «парабола вітками вгору». Форму графіка
     впізнають оком за мить, а з опису доводиться її відновлювати — саме
     тому в паперових шпаргалках ці ескізи є завжди.

     Намальовано вручну кривими, а не бібліотекою графіків: тут не потрібна
     точність по точках, потрібен упізнаваний силует. Він масштабується,
     друкується й важить кілька сотень байтів.

     Колір береться від тексту (currentColor), тож схема однаково доречна і
     в кабінеті, і на сторінці учня, і на папері. */

  var PLOTS = {
    'parabola-up':   'M26,16 Q60,78 94,16',
    'parabola-down': 'M26,68 Q60,6 94,68',
    'abs':           'M28,14 L60,62 L92,14',
    'line-up':       'M14,68 L106,16',
    'line-down':     'M14,16 L106,68',
    'exp-up':        'M12,70 C46,69 68,62 98,8',
    'exp-down':      'M22,8 C52,62 74,69 108,70',
    'sqrt':          'M60,62 C72,44 88,34 114,26',
    'cubic':         'M18,72 C44,70 76,14 102,12',
    'sin':           'M8,42 C20,8 32,8 44,42 C56,76 68,76 80,42 C92,8 104,8 114,42',
    'cos':           'M8,12 C20,12 32,72 44,72 C56,72 68,12 80,12 C92,12 104,72 114,72'
  };

  /* Гіпербола — дві гілки, тому окремо. */
  var TWO = {
    'hyperbola': ['M66,10 C80,34 84,38 114,41', 'M6,43 C36,46 40,50 54,74']
  };

  /**
   * Схема графіка як SVG. Невідома назва — порожньо, а не поламана картинка
   * посеред аркуша.
   */
  M.plot = function (name) {
    var d = PLOTS[name];
    var two = TWO[name];
    if (!d && !two) return '';

    var lines = two || [d];
    var body = lines.map(function (p) {
      return '<path d="' + p + '" fill="none" stroke="currentColor" stroke-width="2.4" ' +
             'stroke-linecap="round"/>';
    }).join('');

    return '<svg class="mf-plot" viewBox="0 0 120 84" width="120" height="84" ' +
      'role="img" aria-hidden="true">' +
      '<path d="M6,42 H114 M60,6 V78" stroke="#CBD5E1" stroke-width="1.4" fill="none"/>' +
      body +
      '</svg>';
  };

  /** Які схеми взагалі є — для підказки в редакторі. */
  M.plots = function () {
    return Object.keys(PLOTS).concat(Object.keys(TWO));
  };

  window.MathFmt = M;
})();
