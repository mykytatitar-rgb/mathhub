/* Панель «Графік»: пишеш формулу, Enter — графік на дошці; ще рядок — ще
   одна крива на тій самій площині. Тут-таки вмикається решта: перетини,
   нулі, похідна, площа, прямокутники, масштаб осей.

   22.12.2026, /grill-me: «плутаю, де що знайти», «забагато кроків», «лише
   одна формула», «беру Desmos». Малює все рушій (share/engine/board.js,
   addGraph і setGraph), тож учень бачить те саме. */
(function () {
  'use strict';

  var U = window.U, icon = window.icon;
  var G = {};
  var item = null;              // площина, яку правимо; null — графіка ще немає
  var rows = [];                // [{ n — як зветься (y, a, f(x)), src — як набрано, ex — остання справна формула, c — колір }]
  var writing = false;          // зміна йде від панелі: перечитувати її не треба

  function box() { return document.querySelector('[data-graph]'); }
  function engine() { return window.V.boardEngine(); }
  function isOpen() { var b = box(); return !!b && !b.hidden; }

  /** Скільки пікселів праворуч займає відкрита панель. */
  function inset() { return isOpen() && window.innerWidth > 700 ? box().offsetWidth + 24 : 0; }

  function freeColor() {
    return Board.GRAPH_COLORS.filter(function (c) { return !rows.some(function (r) { return r.c === c; }); })[0] || Board.GRAPH_COLORS[0];
  }

  /** Наступна функція: після f(x) — g(x), після y₁ — y₂, а просто «a» — знову a: параметр у задачі один. */
  function nextName(n) {
    var at = ['f(x)', 'g(x)', 'h(x)'].indexOf(n);
    return at >= 0 ? ['g(x)', 'h(x)', 'p(x)'][at] : n.replace(/[₀-₈]/, function (d) { return String.fromCharCode(d.charCodeAt(0) + 1); });
  }

  function fnsOf() { return rows.filter(function (r) { return r.ex; }).map(function (r) { return { ex: r.ex, c: r.c, n: r.n }; }); }

  /** Функції рядком — порівняти, чи на дошці те саме, що в панелі. */
  function sig(fns) { return fns.map(function (f) { return [f.ex, f.c, f.n || 'y'].join('\n'); }).join('\n'); }

  /* ---------- Вигляд ---------- */

  // що на кнопці (HTML) і що вона друкує
  var KEYS = [['x²', '^2'], ['xⁿ', '^'], ['√', 'sqrt('], ['|x|', '|x|'], [Frac.html('a/b'), '/'], ['π', 'π'], ['sin', 'sin '], ['cos', 'cos '], ['tg', 'tg '], ['ln', 'ln ']];
  var CHIPS = [['zero', 'Перетини з осями', 'Нулі функції й точка на вертикальній осі'], ['cross', 'Перетини графіків', 'Спільні точки графіків'], ['asy', 'Асимптоти'], ['der', 'Похідна f ′'],
    ['dot', 'Точка', 'Котиться по графіку, поруч — її координати'], ['same', 'Усі x', 'Усі x, за яких значення таке саме, як у точці'], ['tan', 'Дотична'], ['integ', 'Площа'], ['rn', 'Прямокутники'],
    ['grid', 'Сітка'], ['nums', 'Числа'], ['leg', 'Формули']];

  /** Кнопка, що нічого б не змінила, лише збиває: перетинів графіків немає, поки графік один, а «Усі x» — без точки. */
  function usable(c) { return c[0] === 'cross' ? Board.graphFns(item).length > 1 : c[0] !== 'same' || isOn('dot'); }

  function isOn(k) {
    if (k === 'grid' || k === 'nums') return item[k] !== 0;
    if (k === 'dot') return !!item.one && item.pts !== 0;
    if (k === 'same') return Board.showsAll(item);
    return !!item[k] && (k !== 'tan' || item.pts !== 0);
  }

  function rowHtml(r, i) {
    return '<div class="graph-row" data-row="' + i + '">' +
      '<button class="graph-row__c" data-gcolor style="background:' + U.esc(r.c) + '" title="Інший колір"></button>' +
      '<input class="graph-row__n" data-gname value="' + U.esc(r.n) + '" size="3" maxlength="6" autocomplete="off" autocapitalize="off" spellcheck="false"' +
        ' aria-label="Назва функції" title="Як зветься функція: y, a, f(x)…"><span class="graph-row__y">=</span>' +
      '<input class="input" data-gex value="' + U.esc(r.src) + '" placeholder="' + (i ? 'ще одна функція' : 'x^2, sin x, √x') +
        '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Формула">' +
      '<button class="icon-btn" data-gdel title="Прибрати"' + (r.src ? '' : ' hidden') + '>' + icon('x', 15) + '</button>' +
      '<div class="graph-row__err" data-gerr hidden></div></div>';
  }

  /* Перелік асимптот за видами: на графіку видно лише ті, що у вікні, та й
     «немає» треба сказати словом — інакше кнопка ніби не спрацювала. */
  function asyHtml() {
    if (!item.asy) return '';
    var KINDS = [['v', 'вертикальна', 'вертикальні'], ['h', 'горизонтальна', 'горизонтальні'], ['o', 'похила', 'похилі']];
    return '<div class="graph-asy">' + Board.asymptotes(item).map(function (A) {
      var said = KINDS.filter(function (k) { return A[k[0]].length; }).map(function (k) {
        return '<span class="muted">' + (A[k[0]].length > 1 ? k[2] : k[1]) + '</span> ' + Frac.html(A[k[0]].join(', '));
      }).join('<br>');
      return '<div><i style="background:' + U.esc(A.c) + '"></i><div>' + (said || '<span class="muted">асимптот немає</span>') + '</div></div>';
    }).join('') + '</div>';
  }

  function areaHtml() {
    if (!item.integ && !(item.rn > 0)) return '';
    function num(k, label, dflt) {
      return '<label>' + label + ' <input class="input" data-gnum="' + k + '" inputmode="text" value="' +
        U.esc(String(typeof item[k] === 'number' ? item[k] : dflt).replace('.', ',')) + '"></label>';
    }
    return '<div class="graph-area">' + num('ia', 'від', 0) + num('ib', 'до', 2) + '</div>' +
      (item.rn > 0
        ? '<div class="graph-area"><input class="w-range" type="range" data-grn min="1" max="60" value="' + item.rn + '" title="Скільки прямокутників">' +
          '<span class="w-val" data-grnval>' + item.rn + '</span></div>' +
          '<div class="seg">' + [['l', 'ліві'], ['m', 'середні'], ['r', 'праві']].map(function (x) {
            return '<button class="seg__btn' + ((item.rk || 'l') === x[0] ? ' is-active' : '') + '" data-grk="' + x[0] + '">' + x[1] + '</button>';
          }).join('') + '</div>'
        : '');
  }

  function toolsHtml() {
    if (!item) return '<div class="field__hint">Напишіть формулу й натисніть Enter — графік з’явиться на дошці.</div>' +
      '<button class="btn btn--soft btn--sm" data-gaxes>Лише осі</button>';
    // масштаб осей — одразу під формулами: по нього ходять найчастіше
    return '<div class="graph-area"><span class="muted small">Осі</span>' +
        '<button class="btn btn--soft btn--sm" data-gzoom="0.5" title="Ближче">' + icon('zoomIn', 15) + '</button>' +
        '<button class="btn btn--soft btn--sm" data-gzoom="2" title="Далі">' + icon('zoomOut', 15) + '</button>' +
        '<button class="btn btn--ghost btn--sm" data-gfit title="Повернути вигляд, де графік видно найкраще">Підібрати</button>' +
        '<button class="btn btn--ghost btn--sm" data-act="board-plane">Точно…</button></div>' +
      '<div class="graph-chips">' + CHIPS.filter(usable).map(function (c) {
        return '<button class="graph-chip' + (isOn(c[0]) ? ' is-on' : '') + '" data-gchip="' + c[0] + '" aria-pressed="' + isOn(c[0]) + '"' +
          (c[2] ? ' title="' + c[2] + '"' : '') + '>' + c[1] + '</button>';
      }).join('') + '</div>' + asyHtml() + areaHtml() +
      '<button class="btn btn--soft btn--sm graph-new" data-gnew>' + icon('plus', 14) + 'Новий графік</button>';
  }

  function render() {
    var b = box();
    if (!b) return;
    if (!rows.length || rows[rows.length - 1].src) rows.push({ n: rows.length ? nextName(rows[rows.length - 1].n) : (item && item.n) || 'y', src: '', ex: '', c: freeColor() });
    b.innerHTML = '<div class="board-log__head"><b>Графік</b><button class="icon-btn" data-act="board-graph" aria-label="Закрити" title="Закрити">' +
        icon('x', 16) + '</button></div>' +
      '<div class="graph-body"><div data-grows>' + rows.map(rowHtml).join('') + '</div>' +
      '<div class="graph-keys">' + KEYS.map(function (k) { return '<button data-gkey="' + U.esc(k[1]) + '">' + k[0] + '</button>'; }).join('') + '</div>' +
      '<div data-gtools>' + toolsHtml() + '</div></div>';
  }

  function renderTools() { var t = box() && box().querySelector('[data-gtools]'); if (t) t.innerHTML = toolsHtml(); }

  /* ---------- Дії ---------- */

  /** Зміна від самої панелі: дошка покличе sync, а перемальовувати поля під руками не треба. */
  function quietly(fn) {
    writing = true;
    try { return fn(); } finally { writing = false; }
  }

  function change(patch) { if (item) quietly(function () { engine().setGraph(item, patch); }); }

  /** Формули з рядків — на графік; без жодної формули лишається літера осі. */
  function redraw() { change({ n: rows[0].n, fns: fnsOf() }); }

  function load(it) {
    item = it;
    rows = it ? Board.graphFns(it).map(function (f) { return { n: f.n || 'y', src: f.ex, ex: f.ex, c: f.c }; }) : [];
    render();
  }

  function create(exs) {
    item = quietly(function () { return engine().addGraph(exs, { right: inset() }); });
    if (item) redraw();
  }

  function focusRow(i) {
    var inp = box().querySelectorAll('[data-gex]')[i];
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }

  /** Функція в рядку i тепер зветься n; порожній рядок під нею — наступна. */
  function called(i, n) {
    var next = box().querySelectorAll('[data-gname]')[i + 1];
    rows[i].n = n;
    if (next && !rows[i + 1].src) next.value = rows[i + 1].n = nextName(n);
  }

  /** Набрали «a = …» у полі формули: назва йде ліворуч, у полі лишається формула, курсор — де був. */
  function takeName(el, input, i) {
    var S = Plot.split(input.value), ex = S.n ? S.ex : input.value.replace(/^\s+/, '');
    var at = Math.max(0, ex.length - (input.value.length - input.selectionEnd));
    if (ex === input.value) return;
    if (S.n) { called(i, S.n); el.querySelector('[data-gname]').value = S.n; }
    input.value = ex;
    input.setSelectionRange(at, at);
  }

  /** Змінили назву біля формули. Недописану чи дивну («f(») не беремо: лишається попередня. */
  function renamed(input) {
    var i = Number(input.closest('[data-row]').getAttribute('data-row')), n = Plot.split(input.value + '=').n;
    if (!n || n === rows[i].n) return;
    called(i, n);
    redraw();
  }

  /** Рядок змінили. enter — людина закінчила: тоді й помилку показуємо, і графік створюємо. */
  function typed(input, enter) {
    var el = input.closest('[data-row]'), i = Number(el.getAttribute('data-row')), r = rows[i];
    takeName(el, input, i);
    r.src = input.value.trim();
    var bad = r.src ? Plot.compile(r.src).err || '' : '', err = el.querySelector('[data-gerr]');
    if (!bad) r.ex = r.src;                                      // з недописаною формулою лишається попередня крива
    err.hidden = !enter || !bad;
    err.textContent = bad;
    el.querySelector('[data-gdel]').hidden = !r.src;
    redraw();
    if (item) renderTools();
    if (enter && r.src && !bad) entered(i);
  }

  /** Enter у дописаній формулі: графік — на дошці, курсор — у наступному рядку. */
  function entered(i) {
    if (!item) create([rows[i].ex]);
    render();
    focusRow(i + 1);
  }

  /* Точка на графіку одна, її вмикають і «Точка», і «Дотична». dot — просили саме точку: тоді без дотичної вона лишається. */
  function point(patch) { return Object.assign({ pts: 1, one: 1, sec: 0, quot: 0, hlab: 0, p1: Board.dotStart(item) }, patch); }
  var CHIP_ACT = {
    dot: function (on) { return on ? point({ dot: 1 }) : { dot: 0, tan: 0, pts: 0 }; },
    tan: function (on) { return on ? point({ tan: 1 }) : { tan: 0, pts: item.dot ? 1 : 0 }; },
    integ: function (on) { return Object.assign({ integ: on ? 1 : 0 }, bounds()); },
    rn: function (on) { return Object.assign({ rn: on ? 6 : 0 }, bounds()); }
  };
  function bounds() {
    return typeof item.ia === 'number' && typeof item.ib === 'number' ? {} : { ia: 0, ib: 2 };
  }

  // кнопка → що зробити; v — значення її атрибута, t — вона сама, r — її рядок
  var ACTS = {
    'data-gcolor': function (v, t, r) {
      var cs = Board.GRAPH_COLORS;
      r.c = cs[(cs.indexOf(r.c) + 1) % cs.length];
      t.style.background = r.c;
      redraw();
    },
    'data-gdel': function (v, t, r) { rows.splice(rows.indexOf(r), 1); redraw(); render(); },
    'data-gkey': function (v) { insert(v); },
    'data-gchip': function (k) {
      var on = !isOn(k), patch = {};
      patch[k] = on ? 1 : 0;
      change(CHIP_ACT[k] ? CHIP_ACT[k](on) : patch);
      renderTools();
    },
    'data-grk': function (v) { change({ rk: v }); renderTools(); },
    'data-gzoom': function (v) { quietly(function () { engine().zoomGraph(item, Number(v)); }); renderTools(); },
    'data-gfit': function () { change({ auto: 1, fns: fnsOf() }); renderTools(); },
    'data-gaxes': function () { create([]); render(); focusRow(0); },
    'data-gnew': function () { engine().clearSelection(); engine().render(); load(null); focusRow(0); }
  };

  function onClick(e) {
    var t = e.target.closest('button'), row = t && t.closest('[data-row]');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), t, row && rows[Number(row.getAttribute('data-row'))]); });
  }

  /** Кнопка символа: у рядок, де курсор (або останній). */
  var lastInput = null;
  function insert(text) {
    var all = box().querySelectorAll('[data-gex]');
    var inp = lastInput && box().contains(lastInput) ? lastInput : all[all.length - 1];
    var a = inp.selectionStart, b = inp.selectionEnd;
    // степінь без основи — це степінь ікса
    var put = text.charAt(0) === '^' && !inp.value.slice(0, a).trim() ? 'x' + text : text;
    inp.value = inp.value.slice(0, a) + put + inp.value.slice(b);
    inp.focus();
    inp.setSelectionRange(a + put.length, a + put.length);
    typed(inp, false);
  }

  function onInput(e) {
    var t = e.target;
    if (t.hasAttribute('data-gex')) typed(t, false);
    else if (t.hasAttribute('data-gname')) renamed(t);
    else if (t.hasAttribute('data-grn')) {
      change({ rn: Number(t.value) });
      box().querySelector('[data-grnval]').textContent = t.value;
    } else if (t.hasAttribute('data-gnum')) {
      var c = Plot.compile(t.value + '+0x'), v = c.f ? c.f(0) : NaN;         // π, 3/2, 1,5 — теж числа
      if (isNaN(v)) return;
      var p = {}; p[t.getAttribute('data-gnum')] = v;
      change(p);
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); G.toggle(); return; }
    if (e.key !== 'Enter') return;
    if (e.target.hasAttribute('data-gex')) { e.preventDefault(); typed(e.target, true); }
    if (e.target.hasAttribute('data-gname')) focusRow(Number(e.target.closest('[data-row]').getAttribute('data-row')));
  }

  /** Пішли з поля назви: порожнє — це y, недописане — те, що було. */
  function onLeave(e) {
    if (!e.target.hasAttribute('data-gname')) return;
    if (!e.target.value.trim()) { e.target.value = 'y'; renamed(e.target); }
    e.target.value = rows[Number(e.target.closest('[data-row]').getAttribute('data-row'))].n;
  }

  /* ---------- Назовні ---------- */

  /** Відкрити чи закрити. Виділено площину — одразу її формули. */
  G.toggle = function () {
    var b = box();
    if (!b || !engine()) return;
    b.hidden = !b.hidden;
    if (b.hidden) return;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.addEventListener('click', onClick);
      b.addEventListener('input', onInput);
      b.addEventListener('keydown', onKey);
      b.addEventListener('focusout', onLeave);
      b.addEventListener('focusin', function (e) { if (e.target.hasAttribute('data-gex')) lastInput = e.target; });
    }
    load(selected());
    focusRow(rows.length - 1);
  };

  function selected() {
    var s = engine().selection;
    return s.length === 1 && s[0].t === 'f' ? s[0] : null;
  }

  /** Площина, про яку панель: виділена, а зняли виділення — та сама, поки вона є на слайді. */
  function current() {
    return selected() || engine().items().filter(function (x) { return item && x.id === item.id; })[0] || null;
  }
  function loaded(it) { return it && item && it.id === item.id && sig(Board.graphFns(it)) === sig(fnsOf()); }

  /** Дошка змінилась чи виділили інше: панель показує те, що є (крок назад, інший графік). */
  G.sync = function () {
    if (writing || !isOpen()) return;
    var it = current();
    if (loaded(it)) { item = it; if (!box().contains(document.activeElement)) renderTools(); }
    else if (it || item) load(it);
  };

  /** Кілька формул одразу — з рукопису: near — де він лежить. */
  G.fromInk = function (exs, near) { return engine().addGraph(exs, { near: near, right: inset() }); };

  window.GraphPanel = G;
})();
