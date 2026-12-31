/* База формул — кожна з доведенням.

   Раніше тут був «Довідник»: перенесена англомовна шпаргалка, де формули
   просто стоять стовпчиком. Для репетитора цього мало. Учень питає не
   «яка формула», а «звідки вона взялась» — і відповідь має бути під рукою
   посеред уроку, а не в пам'яті чи в підручнику на полиці.

   Тому кожна формула тут — клітинка аркуша: сама формула й коротка умова,
   а за дотиком — приклад і доведення кроками. Доведення спираються одне на одне («синус подвійного кута —
   з синуса суми»), і ці звʼязки клікабельні: можна пройти ланцюжок аж до
   першооснови. Кожна формула прив'язана до теми на карті математики й до
   задач у банку.

   Зміст лежить в окремих файлах assets/js/formulas-*.js і вантажиться,
   лише коли розділ відкривають: це кількасот кілобайт тексту, і на старті
   кабінету вони не потрібні. Старі англійські шпаргалки нікуди не ділись —
   вони в «Матеріалах» і відкриваються кнопкою в шапці. */

(function () {
  'use strict';

  var U = window.U, C = window.C, icon = window.icon;
  var V = window.V;
  var MAP = window.MATH_MAP;

  /* ============================================================
     Мова
     ============================================================

     База двомовна: українська або англійська (для учнів Cambridge і
     Precalculus). Перемкнувшись, бачиш усе однією мовою — написи, назви,
     умови, доведення й навіть позначення: tan замість tg, крапка замість
     коми в десяткових дробах. Англійський текст лежить окремо, у
     formulas-en-*.js, і вантажиться, лише коли його вибрали. Вибір — річ
     одного пристрою, тож живе в localStorage. */

  var LANG_KEY = 'mathhub.fx.lang';
  var lang = 'uk';
  try { if (localStorage.getItem(LANG_KEY) === 'en') lang = 'en'; } catch (e) { /* приватне вікно */ }

  function en() { return lang === 'en'; }
  function T(uk, eng) { return en() ? eng : uk; }
  /** Кількість зі словом: укр. — трьома формами, англ. — однина/множина. */
  function N(n, uk1, uk2, uk5, en1, enN) { return en() ? n + ' ' + (n === 1 ? en1 : enN) : U.pl(n, uk1, uk2, uk5); }

  // англійські назви кнопки доведення, коли вона називається інакше, ніж «Доведення»
  var PT_EN = {
    'Чому саме так': 'Why it is so',
    'Доведення від супротивного': 'Proof by contradiction',
    'Доведення (прийом Гаусса)': 'Proof (Gauss’s trick)',
    'Доведення (індукція)': 'Proof by induction',
    'Чому такі обмеження': 'Why these restrictions',
    'Доведення (через скалярний добуток)': 'Proof via the dot product',
    'Чому саме такі проміжки': 'Why these intervals',
    'Доведення (геометричне)': 'Geometric proof',
    'Звідки це береться': 'Where it comes from',
    'Доведення (через площі)': 'Proof by areas',
    'Чому відношення не залежить від трикутника': 'Why the ratio does not depend on the triangle',
    'Звідки': 'Where it comes from',
    'Ідея доведення': 'Idea of the proof'
  };

  /* Позначення англійською: tg → tan, ctg → cot, arctg → arctan, кома в
     десятковому дробі (0{,}5) → крапка. */
  function enTex(s) {
    return String(s)
      .replace(/\\arcctg(?![a-zA-Z])/g, '\\arccot').replace(/\\arctg(?![a-zA-Z])/g, '\\arctan')
      .replace(/\\ctg(?![a-zA-Z])/g, '\\cot').replace(/\\tg(?![a-zA-Z])/g, '\\tan')
      .replace(/\{,\}/g, '.');
  }

  var DOMAINS = [
    ['alg', 'Алгебра', 'Algebra'],
    ['trig', 'Тригонометрія', 'Trigonometry'],
    ['an', 'Початки аналізу', 'Calculus'],
    ['prob', 'Комбінаторика та ймовірність', 'Combinatorics & probability'],
    ['plane', 'Планіметрія', 'Plane geometry'],
    ['coord', 'Координати й вектори', 'Coordinates & vectors'],
    ['space', 'Стереометрія', 'Solid geometry']
  ];

  var topicName = {};
  if (MAP) MAP.topics.forEach(function (t) { topicName[t.id] = t.name; });

  var state = 'idle';           // idle | loading | ready | failed — сама база
  var stateEn = 'idle';         // те саме для англійського перекладу
  var open = {};                // розгорнуті доведення: id → true
  var byId = null, secById = null, usedBy = null;
  var placedFor = null;         // адреса, для якої вже прокрутили до формули

  function fmt(t) {
    if (t == null || t === '') return '';
    if (en()) t = enTex(t);
    return window.TexInk ? TexInk.text(t) : U.esc(t);
  }
  function tex(t) {
    if (en()) t = enTex(t);
    return window.TexInk ? TexInk.html(t, true) : U.esc(t);
  }

  /** Формула вибраною мовою. Англійський переклад заміняє всі тексти:
      чого в ньому немає, того й не показуємо — щоб не змішувати мови
      (повноту перекладу стереже tools/formulas-check.js). */
  function L(it) {
    if (!en()) return it;
    var e = (window.FORMULAS_EN && window.FORMULAS_EN.items[it.id]) || {};
    var o = {};
    Object.keys(it).forEach(function (k) { o[k] = it[k]; });
    ['w', 'ex', 'note', 'err', 'p'].forEach(function (k) { o[k] = e[k]; });
    o.t = e.t || it.en || it.t;
    o.f = e.f || it.f;
    o.pt = e.pt || (it.pt ? PT_EN[it.pt] || 'Proof' : '');
    return o;
  }
  function secTitle(s) {
    var e = en() && window.FORMULAS_EN && window.FORMULAS_EN.sections[s.id];
    return e ? e.title : s.title;
  }
  function secNote(s) {
    if (!en()) return s.note;
    var e = window.FORMULAS_EN && window.FORMULAS_EN.sections[s.id];
    return e ? e.note || '' : '';
  }

  function onPage() { return /^#\/reference/.test(location.hash); }

  /* Перший рендер іде ще під час виконання app.js, а window.App
     зʼявляється лише в кінці файлу. Тому звертаємось до нього на мить
     пізніше — коли файл уже виконано. */
  function need(group) {
    return new Promise(function (res) { setTimeout(res, 0); })
      .then(function () { return window.App.need(group || 'formulas'); });
  }
  function rerender() { if (onPage() && window.App) window.App.render(); }

  function ensure() {
    if (state === 'idle') {
      state = 'loading';
      need('formulas').then(function () { state = 'ready'; rerender(); },
                            function () { state = 'failed'; rerender(); });
    }
    if (en() && stateEn === 'idle') {
      stateEn = 'loading';
      need('formulas-en').then(function () { stateEn = 'ready'; rerender(); },
                               function () { stateEn = 'failed'; rerender(); });
    }
  }
  function isReady() { return state === 'ready' && (!en() || stateEn === 'ready'); }
  function isFailed() { return state === 'failed' || (en() && stateEn === 'failed'); }

  function index() {
    if (byId) return;
    var D = window.FORMULAS;
    byId = {}; secById = {}; usedBy = {};
    D.sections.forEach(function (s) { secById[s.id] = s; s.items = []; });
    D.items.forEach(function (it) {
      byId[it.id] = it;
      if (secById[it.sec]) secById[it.sec].items.push(it);
    });
    D.items.forEach(function (it) {
      (it.uses || []).forEach(function (u) {
        if (!byId[u]) { console.warn('formulas: невідоме посилання', it.id, '→', u); return; }
        (usedBy[u] = usedBy[u] || []).push(it.id);
      });
    });
  }

  function topicOf(it) { return it.map || (secById[it.sec] && secById[it.sec].map) || ''; }

  /* ============================================================
     Малюнки
     ============================================================

     Геометричне доведення без малюнка — це вправа на уяву, а не пояснення.
     Малюнки тут описані даними (точки, відрізки, кути), а не готовим SVG:
     так усі вони виглядають однаково, їх легко виправити й доповнити, і
     вони важать кілька десятків байтів кожен.

     Опис: v — розмір, p — точки {A:[x,y]}, s — відрізки «AB BC»,
     d — пунктирні, h — виділені кольором, vec — вектори зі стрілкою,
     c — кола [центр, радіус або точка на колі], e — еліпси [x,y,rx,ry,'half'],
     r — прямі кути «CHB» (вершина посередині), a — кути [[B,A,C,'α']],
     tk — рівні відрізки [['A','B',1]], fill — зафарбовані многокутники,
     q — точки без підпису, n — інші підписи {A1:'A₁'}, lp — зсув підпису,
     t — вільні написи [[x,y,'текст']] ([x,y,'a²','m'] — курсивом, як
     позначення). Назви з кількох знаків пишуть через
     дефіс: «A1-B». */

  function pair(tok) { return tok.indexOf('-') >= 0 ? tok.split('-') : tok.split(''); }
  function list(v) { return !v ? [] : Array.isArray(v) ? v : String(v).split(/\s+/).filter(Boolean); }
  function r1(x) { return Math.round(x * 10) / 10; }

  function figure(F) {
    var W = F.v[0], H = F.v[1], P = F.p || {};
    var names = Object.keys(P);
    var out = '';

    var cx = 0, cy = 0;
    names.forEach(function (n) { cx += P[n][0]; cy += P[n][1]; });
    if (names.length) { cx /= names.length; cy /= names.length; }

    function pt(n) { return P[n]; }
    function line(a, b, cls) {
      var A = pt(a), B = pt(b);
      if (!A || !B) return '';
      return '<line x1="' + A[0] + '" y1="' + A[1] + '" x2="' + B[0] + '" y2="' + B[1] + '" class="' + cls + '"/>';
    }

    (F.fill || []).forEach(function (poly) {
      var ps = (Array.isArray(poly) ? poly : pair(poly)).map(function (n) { return pt(n); }).filter(Boolean);
      out += '<polygon points="' + ps.map(function (p) { return p[0] + ',' + p[1]; }).join(' ') + '" class="fxg-fill"/>';
    });

    (F.c || []).forEach(function (c) {
      var O = typeof c[0] === 'string' ? pt(c[0]) : [c[0], c[1]];
      var rr = typeof c[0] === 'string'
        ? (typeof c[1] === 'string' ? Math.hypot(pt(c[1])[0] - O[0], pt(c[1])[1] - O[1]) : c[1])
        : c[2];
      out += '<circle cx="' + O[0] + '" cy="' + O[1] + '" r="' + r1(rr) + '" class="fxg-l' + (c[3] === 'd' || c[2] === 'd' ? ' fxg-d' : '') + '"/>';
    });

    // еліпс тіла обертання: передня половина суцільна, задня пунктиром
    (F.e || []).forEach(function (e) {
      var x = e[0], y = e[1], rx = e[2], ry = e[3];
      if (e[4] === 'half') {
        out += '<path d="M' + (x - rx) + ',' + y + ' A' + rx + ',' + ry + ' 0 0 0 ' + (x + rx) + ',' + y + '" class="fxg-l"/>' +
               '<path d="M' + (x - rx) + ',' + y + ' A' + rx + ',' + ry + ' 0 0 1 ' + (x + rx) + ',' + y + '" class="fxg-l fxg-d"/>';
      } else {
        out += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" class="fxg-l"/>';
      }
    });

    // дуга кола: [центр, від, до] — коротшим шляхом, радіус до першої точки
    (F.arc || []).forEach(function (a) {
      var O = pt(a[0]), A = pt(a[1]), B = pt(a[2]);
      if (!O || !A || !B) return;
      var R = Math.hypot(A[0] - O[0], A[1] - O[1]);
      var a1 = Math.atan2(A[1] - O[1], A[0] - O[0]), a2 = Math.atan2(B[1] - O[1], B[0] - O[0]);
      var dl = a2 - a1;
      while (dl > Math.PI) dl -= 2 * Math.PI;
      while (dl <= -Math.PI) dl += 2 * Math.PI;
      out += '<path d="M' + A[0] + ',' + A[1] + ' A' + r1(R) + ',' + r1(R) + ' 0 0 ' + (dl > 0 ? 1 : 0) + ' ' +
        r1(O[0] + R * Math.cos(a2)) + ',' + r1(O[1] + R * Math.sin(a2)) + '" class="fxg-l"/>';
    });

    list(F.s).forEach(function (t) { var q = pair(t); out += line(q[0], q[1], 'fxg-l'); });
    list(F.d).forEach(function (t) { var q = pair(t); out += line(q[0], q[1], 'fxg-l fxg-d'); });
    list(F.h).forEach(function (t) { var q = pair(t); out += line(q[0], q[1], 'fxg-l fxg-h'); });
    list(F.vec).forEach(function (t) {
      var q = pair(t);
      var A = pt(q[0]), B = pt(q[1]);
      if (!A || !B) return;
      var L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      var ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
      var bx = B[0] - ux * 9, by = B[1] - uy * 9;
      out += '<line x1="' + A[0] + '" y1="' + A[1] + '" x2="' + r1(bx) + '" y2="' + r1(by) + '" class="fxg-l fxg-h"/>' +
        '<polygon class="fxg-arrow" points="' + B[0] + ',' + B[1] + ' ' +
          r1(bx - uy * 4.5) + ',' + r1(by + ux * 4.5) + ' ' + r1(bx + uy * 4.5) + ',' + r1(by - ux * 4.5) + '"/>';
    });

    list(F.r).forEach(function (t) {
      var q = pair(t);
      var A = pt(q[0]), O = pt(q[1]), B = pt(q[2]);
      if (!A || !O || !B) return;
      var la = Math.hypot(A[0] - O[0], A[1] - O[1]) || 1, lb = Math.hypot(B[0] - O[0], B[1] - O[1]) || 1;
      var ux = (A[0] - O[0]) / la * 8, uy = (A[1] - O[1]) / la * 8;
      var wx = (B[0] - O[0]) / lb * 8, wy = (B[1] - O[1]) / lb * 8;
      out += '<path d="M' + r1(O[0] + ux) + ',' + r1(O[1] + uy) + ' L' + r1(O[0] + ux + wx) + ',' + r1(O[1] + uy + wy) +
        ' L' + r1(O[0] + wx) + ',' + r1(O[1] + wy) + '" class="fxg-l fxg-thin"/>';
    });

    (F.a || []).forEach(function (a) {
      var A = pt(a[0]), O = pt(a[1]), B = pt(a[2]);
      if (!A || !O || !B) return;
      var R = a[4] || 17;
      var a1 = Math.atan2(A[1] - O[1], A[0] - O[0]);
      var a2 = Math.atan2(B[1] - O[1], B[0] - O[0]);
      var dl = a2 - a1;
      while (dl > Math.PI) dl -= 2 * Math.PI;
      while (dl <= -Math.PI) dl += 2 * Math.PI;
      out += '<path d="M' + r1(O[0] + R * Math.cos(a1)) + ',' + r1(O[1] + R * Math.sin(a1)) +
        ' A' + R + ',' + R + ' 0 0 ' + (dl > 0 ? 1 : 0) + ' ' +
        r1(O[0] + R * Math.cos(a2)) + ',' + r1(O[1] + R * Math.sin(a2)) + '" class="fxg-l fxg-arc"/>';
      if (a[3]) {
        var am = a1 + dl / 2;
        out += '<text x="' + r1(O[0] + (R + 10) * Math.cos(am)) + '" y="' + r1(O[1] + (R + 10) * Math.sin(am) + 4) +
          '" class="fxg-t fxg-t--a">' + U.esc(a[3]) + '</text>';
      }
    });

    (F.tk || []).forEach(function (t) {
      var A = pt(t[0]), B = pt(t[1]), k = t[2] || 1;
      if (!A || !B) return;
      var L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      var ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L;
      var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
      for (var i = 0; i < k; i++) {
        var off = (i - (k - 1) / 2) * 4;
        var x = mx + ux * off, y = my + uy * off;
        out += '<line x1="' + r1(x - uy * 5) + '" y1="' + r1(y + ux * 5) + '" x2="' + r1(x + uy * 5) + '" y2="' + r1(y - ux * 5) + '" class="fxg-l fxg-thin"/>';
      }
    });

    var hidden = {};
    list(F.q).forEach(function (n) { hidden[n] = 1; });
    names.forEach(function (n) {
      if (hidden[n]) return;
      var p = P[n];
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.4" class="fxg-dot"/>';
      var dx, dy;
      if (F.lp && F.lp[n]) { dx = F.lp[n][0]; dy = F.lp[n][1]; }
      else {
        dx = p[0] - cx; dy = p[1] - cy;
        var L = Math.hypot(dx, dy);
        if (L < 1) { dx = 0; dy = -1; L = 1; }
        dx = dx / L * 12; dy = dy / L * 12;
      }
      out += '<text x="' + r1(p[0] + dx) + '" y="' + r1(p[1] + dy + 4.5) + '" class="fxg-t">' +
        U.esc((F.n && F.n[n]) || n) + '</text>';
    });

    // напис: четвертий елемент 'm' — позначення курсивом, як підписи точок
    (F.t || []).forEach(function (t) {
      out += '<text x="' + t[0] + '" y="' + t[1] + '" class="fxg-t' + (t[3] === 'm' ? '' : ' fxg-t--s') + '">' +
        U.esc(t[2]) + '</text>';
    });

    return '<svg class="fxg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H +
      '" role="img" aria-label="' + T('Малюнок до доведення', 'Proof diagram') + '">' + out + '</svg>';
  }

  /* ============================================================
     Картка формули
     ============================================================ */

  function chip(id) {
    var x = byId[id];
    if (!x) return '';
    return '<button class="fx-chip" data-act="fx-go" data-arg="' + id + '">' + fmt(L(x).t) + '</button>';
  }

  function letters(html) { return html.replace(/<[^>]*>/g, '').length; }
  /** Скільки місця просить формула: довга стає на весь рядок; рядки системи стоять один під одним, тож їм тісно пізніше. */
  function isWide(html) { return letters(html) > (/mf-rows/.test(html) ? 32 : 26); }
  /** Коротку умову («a ≠ 0») видно одразу: без неї формула неповна. Довга — серед пояснень. */
  function isShort(w) { return !!w && letters(fmt(w)) <= 60; }

  function relHtml(name, ids, cls) {
    return ids && ids.length ? '<div class="fx__rel' + (cls || '') + '"><span>' + name + '</span>' + ids.map(chip).join('') + '</div>' : '';
  }
  function linksHtml(topic) {
    if (!topicName[topic]) return '';
    return '<div class="fx__links">' +
      '<button class="fx__link" data-act="nav" data-arg="#/bank?topic=' + topic + '">' + icon('layers', 15) + T('Задачі', 'Problems') + '</button>' +
      '<button class="fx__link" data-act="nav" data-arg="#/mathmap?t=' + topic + '"' + (en() ? '' : ' title="' + U.esc(topicName[topic]) + '"') + '>' + icon('mathmap', 15) +
        T('Тема на карті', 'Map topic') + '</button></div>';
  }
  /** Усе, що під формулою: умова, приклад, доведення, помилка, звʼязки. */
  function moreHtml(it) {
    var steps = it.p || [];
    return '<div class="fx__more">' +
      (it.w && !isShort(it.w) ? '<p class="fx__w">' + fmt(it.w) + '</p>' : '') +
      (it.ex ? '<p class="fx__ex"><b>' + T('Приклад.', 'Example.') + '</b> ' + fmt(it.ex) + '</p>' : '') +
      (it.err ? '<p class="fx__err"><b>' + T('Типова помилка.', 'Common mistake.') + '</b> ' + fmt(it.err) + '</p>' : '') +
      (steps.length ? '<h4 class="fx__pt">' + U.esc(it.pt || T('Доведення', 'Proof')) + '</h4>' + relHtml(T('Спирається на', 'Relies on'), it.uses) +
        '<ol class="fx__steps">' + steps.map(function (s) { return '<li>' + fmt(s) + '</li>'; }).join('') + '</ol>' : '') +
      (it.note ? '<p class="fx__note">' + fmt(it.note) + '</p>' : '') +
      relHtml(T('З неї випливає', 'Used in'), usedBy[it.id], ' fx__rel--back') + linksHtml(topicOf(it)) + '</div>';
  }

  /* Аркуш формул, а не стовпчик карток (31.12.26 — «храмає і по дизайну, і по структурі»): видно назву, малюнок
     і формулу, решта — за дотиком. Увесь розділ — перед очима. */
  function card(raw, opts) {
    var it = L(raw), html = tex(it.f), isOpen = !!open[it.id];
    return '<article class="fx' + (isOpen ? ' is-open' : '') + '" id="fx-' + it.id + '"' + (isWide(html) ? ' data-wide' : '') + '>' +
      '<button class="fx__top" data-act="fx-proof" data-arg="' + it.id + '" aria-expanded="' + isOpen + '">' +
        '<span class="fx__t">' + fmt(it.t) + (opts && opts.withSec ? '<em>' + U.esc(secTitle(secById[it.sec])) + '</em>' : '') + '</span>' +
        '<span class="fx__row">' + (it.fig ? '<span class="fx__fig">' + figure(it.fig) + '</span>' : '') + '<span class="fx__f">' + html + '</span></span>' +
        (isShort(it.w) ? '<span class="fx__if">' + fmt(it.w) + '</span>' : '') +
      '</button>' + moreHtml(it) + '</article>';
  }

  /* ============================================================
     Сторінка
     ============================================================ */

  function bar(q) {
    var sheets = S.db().materials.filter(function (m) { return m.type === 'theory'; });
    return '<div class="ref__bar">' +
      '<div class="ref__title">' + T('Формули', 'Formulas') + '</div>' +
      '<input class="ref__q" data-ref-q type="search" placeholder="' + T('Знайти: синус суми, Герон, a² − b²', 'Find: sine of a sum, Heron, a² − b²') + '" ' +
        // на телефоні: клавіша «Знайти», без автозаміни й великої літери на початку запиту
        'value="' + U.esc(q || '') + '" autocomplete="off" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      /* Мову видно й перемкнути одним дотиком; кожна кнопка підписана
         своєю мовою — так її знайде й той, хто іншої не читає. */
      '<div class="fx-lang" role="group" aria-label="' + T('Мова', 'Language') + '">' +
        '<button class="' + (en() ? '' : 'is-on') + '" data-act="fx-lang" data-arg="uk" lang="uk">УКР</button>' +
        '<button class="' + (en() ? 'is-on' : '') + '" data-act="fx-lang" data-arg="en" lang="en">ENG</button>' +
      '</div>' +
      '<button class="btn btn--ghost btn--sm" data-act="sheet-print">' + icon('download', 15) + T('Друк', 'Print') + '</button>' +
      /* Англійські шпаргалки — лише в англійському режимі: в українському
         це була б єдина англійська річ на сторінці. */
      (sheets.length && en()
        ? '<button class="btn btn--ghost btn--sm" data-act="nav" data-arg="#/sheet/' + sheets[0].id + '" ' +
          'title="Cheat sheets for Cambridge and Precalculus">' + icon('book', 15) + 'Cheat sheets</button>'
        : '') +
    '</div>';
  }

  /** Сім галузей; розділи видно лише в тій, де ми зараз. */
  function nav(cur) {
    var D = window.FORMULAS;
    return DOMAINS.map(function (d) {
      var secs = D.sections.filter(function (s) { return s.dom === d[0]; }), here = !!cur && cur.dom === d[0];
      if (!secs.length) return '';
      return '<button class="fxn__dom' + (here ? ' is-on' : '') + '" data-act="fx-sec" data-arg="' + secs[0].id + '" aria-expanded="' + here + '">' + T(d[1], d[2]) + '</button>' +
        (here ? secs.map(function (s) {
          return '<button class="ref__t' + (s === cur ? ' is-on' : '') + '" data-act="fx-sec" data-arg="' + s.id + '">' + U.esc(secTitle(s)) + '</button>';
        }).join('') : '');
    }).join('');
  }

  /** Наступний розділ — унизу, щоб гортати далі, не вертаючись до переліку. */
  function nextHtml(sec) {
    var all = window.FORMULAS.sections.slice().sort(function (a, b) { return domAt(a) - domAt(b); }), next = all[all.indexOf(sec) + 1];
    return next ? '<button class="fx-next" data-act="fx-sec" data-arg="' + next.id + '">' + U.esc(secTitle(next)) + icon('chevronR', 17) + '</button>' : '';
  }
  function domAt(s) { return DOMAINS.map(function (d) { return d[0]; }).indexOf(s.dom); }

  var LAST_KEY = 'mathhub.fx.sec';       // розділ, на якому зупинились, — на цьому пристрої
  function lastSec(id) {
    try { if (id) localStorage.setItem(LAST_KEY, id); else return localStorage.getItem(LAST_KEY); } catch (e) { /* приватне вікно */ }
    return null;
  }

  /** Пошук — вибраною мовою (formulasearch.js); сам запис формули — однаковий. */
  function search(q) {
    var D = window.FORMULAS;
    return FormulaSearch.find({
      sections: D.sections.map(function (s) { return { id: s.id, title: secTitle(s) }; }),
      items: D.items.map(L)
    }, q).map(function (it) { return byId[it.id]; });
  }

  function waitHtml(q) {
    return '<div class="ref">' + bar(q) +
      (isFailed()
        ? '<div class="page"><div class="card">' +
            C.empty('alert', T('База формул не відкрилась', 'The formula base did not open'),
              T('Немає звʼязку, а на пристрої її ще немає.', 'No connection, and it is not on this device yet.'),
              '<button class="btn btn--primary" data-act="fx-retry">' + T('Спробувати ще', 'Try again') + '</button>') +
          '</div></div>'
        : '<div class="board-wait"></div>') +
      '</div>';
  }

  /* Три вигляди сторінки: знахідки, формули теми карти, розділ. Кожен — { head, body, nav }. */
  function cards(items) { return items.map(function (it) { return card(it, { withSec: true }); }).join(''); }
  function foundPage(q) {
    var found = search(q);
    return {
      head: U.esc(q) + '<span class="ref__sub">' + N(found.length, 'знахідка', 'знахідки', 'знахідок', 'result', 'results') + '</span>',
      body: found.length ? cards(found.slice(0, 60))
        : '<div class="card">' + C.empty('search', T('Нічого не знайшлося', 'Nothing found'),
            T('Шукається в назвах, ключових словах і в самому записі формули: «синус суми», «a^2-b^2», «Герон».',
              'Search looks in titles, conditions and the formula itself: “sine of a sum”, “a^2-b^2”, “Heron”.')) + '</div>',
      nav: null
    };
  }
  function topicPage(topic, sec) {
    var items = window.FORMULAS.items.filter(function (it) { return topicOf(it) === topic; });
    return {
      // назви тем карти — українські; англійською показуємо лише кількість
      head: T(U.esc(topicName[topic]), 'Map topic') + '<span class="ref__sub">' +
        N(items.length, 'формула', 'формули', 'формул', 'formula', 'formulas') + T(' теми', '') + '</span>',
      body: '<div class="fx-topicbar"><button class="btn btn--ghost btn--sm" data-act="fx-sec" data-arg="' + sec.id + '">' +
          icon('arrowLeft', 15) + T('Усі розділи', 'All sections') + '</button></div>' +
        (items.length ? cards(items) : '<div class="card">' + C.empty('book', T('До цієї теми формул ще немає', 'No formulas for this topic yet'), '') + '</div>'),
      nav: null
    };
  }
  function secPage(sec) {
    var allOpen = sec.items.every(function (it) { return open[it.id]; }), note = secNote(sec);
    return {
      head: U.esc(secTitle(sec)) + '<button class="fx-all" data-act="fx-all" data-arg="' + sec.id + '">' + (allOpen ? T('Згорнути', 'Collapse') : T('Розгорнути всі', 'Expand all')) + '</button>',
      body: (note ? '<p class="fx-intro">' + fmt(note) + '</p>' : '') + sec.items.map(function (it) { return card(it); }).join('') + nextHtml(sec),
      nav: sec
    };
  }
  /** Розділ з адреси, з формули в адресі, останній відкритий — або перший. */
  function pickSec(query) {
    var it = byId[query.f], ids = [query.s, it && it.sec, lastSec()].filter(function (id) { return secById[id]; });
    return ids.length ? secById[ids[0]] : window.FORMULAS.sections[0];
  }

  V.formulas = function (query) {
    query = query || {};
    var q = String(query.q || '').trim();

    if (window.FORMULAS && state === 'idle') state = 'ready';
    if (window.FORMULAS_EN && stateEn === 'idle') stateEn = 'ready';
    if (!isReady()) { ensure(); return waitHtml(q); }
    index();

    var sec = pickSec(query);
    lastSec(sec.id);
    var page = q.length > 1 ? foundPage(q) : topicName[query.topic] ? topicPage(query.topic, sec) : secPage(sec);
    return '<div class="ref ref--fx"' + (en() ? ' lang="en"' : '') + '>' + bar(q) +
      '<div class="ref__body">' +
        '<nav class="ref__nav fxn">' + nav(page.nav) + '</nav>' +
        '<div class="ref__main" data-fx-main>' +
          '<div class="ref__h">' + page.head + '</div>' +
          '<div class="fx-list">' + page.body + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  /** Після показу: прокрутити до формули з адреси й підсвітити її. */
  V.mountFormulas = function (query) {
    var list = document.querySelector('.fx-list');
    if (list) TexInk.grow(list.parentNode);
    if (!query || !query.f || placedFor === location.hash) return;
    var el = document.getElementById('fx-' + query.f);
    var main = document.querySelector('[data-fx-main]');
    if (!el || !main) return;
    placedFor = location.hash;
    main.scrollTop = Math.max(0, el.offsetTop - main.offsetTop - 12);
    el.classList.add('is-hit');
    setTimeout(function () { el.classList.remove('is-hit'); }, 1600);
  };

  window.addEventListener('hashchange', function () { if (!onPage()) placedFor = null; });

  /** Формули теми карти — для шухляди теми. Порожньо, поки база не приїхала. */
  V.formulasForTopic = function (topicId, cb) {
    function give() {
      index();
      cb(window.FORMULAS.items.filter(function (it) { return topicOf(it) === topicId; })
        .map(function (it) { return { id: it.id, t: it.t, f: it.f }; }));
    }
    // завжди після поточного рендеру: місце для блоку ще тільки вставляють у сторінку
    if (window.FORMULAS && state !== 'loading') { state = 'ready'; setTimeout(give, 0); return; }
    need().then(function () { state = 'ready'; give(); }, function () {});
  };

  V.formulaActions = {
    'fx-proof': function (id) {
      open[id] = !open[id];
      var el = document.getElementById('fx-' + id);
      if (!el) return;
      el.classList.toggle('is-open', !!open[id]);
      el.querySelector('.fx__top').setAttribute('aria-expanded', String(!!open[id]));
      if (open[id]) TexInk.grow(el);
      if (open[id] && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    },
    'fx-all': function (secId) {
      index();
      var s = secById[secId];
      if (!s) return;
      var allOpen = s.items.every(function (it) { return open[it.id]; });
      s.items.forEach(function (it) { open[it.id] = !allOpen; });
      window.App.render();
    },
    'fx-sec': function (id) { location.hash = '#/reference?s=' + id; },
    'fx-go': function (id) {
      index();
      var it = byId[id];
      if (!it) return;
      open[id] = true;
      var h = '#/reference?s=' + it.sec + '&f=' + id;
      if (location.hash === h) { placedFor = null; V.mountFormulas({ f: id }); }
      else location.hash = h;
    },
    'fx-retry': function () {
      if (state === 'failed') state = 'idle';
      if (stateEn === 'failed') stateEn = 'idle';
      window.App.render();
    },
    'fx-lang': function (l) {
      lang = l === 'en' ? 'en' : 'uk';
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* приватне вікно — лише до перезавантаження */ }
      window.App.render();
    }
  };

  /** Назва розділу у верхній смузі телефона — тією ж мовою, що й сама база. */
  V.formulasTitle = function () { return T('Формули', 'Formulas'); };
})();
