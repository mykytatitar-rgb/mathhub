/* Панель «Формула»: набрав, як пишеш, — і на дошці друкована формула. Або знайшов готову в базі — один дотик.

   31.12.26: «друковані формули на дошці» — із плану математики: без вікон і без TeX.

   Набране → TeX робить Frac.typed, картинку — Beamer.renderInk (MathJax), тож учень бачить її без жодного
   нового коду в себе. Картинка памʼятає, що набрано (tx.src): виділили — правиться в тій самій панелі. */
(function () {
  'use strict';

  var U = window.U, icon = window.icon, P = {};
  var item = null;                // формула на дошці, яку правимо; null — набираємо нову
  var last = null;                // щойно поставлена: наступна стане під нею
  var sec = '';                   // відкритий розділ бази
  var busy = false;
  var SHOWN = 12, GAP = 16;

  function box() { return document.querySelector('[data-formula]'); }
  function engine() { return window.V.boardEngine(); }
  function isOpen() { var b = box(); return !!b && !b.hidden; }
  function field() { return box().querySelector('[data-fe]'); }

  // що на кнопці (HTML) і що вона друкує; | — де стане курсор
  var KEYS = [[Frac.html('a/b'), '/'], ['√', '√(|)'], ['xⁿ', '^'], ['xₙ', '_'], ['( )', '(|)'], ['±', '±'], ['≤', '≤'], ['≥', '≥'], ['≠', '≠'], ['·', '·'], ['°', '°'], ['π', 'π'],
    ['α', 'α'], ['β', 'β'], ['Δ', 'Δ'], ['∞', '∞'], ['∈', '∈'], ['⇒', '⇒'], ['⇔', '⇔'], ['∫', '∫_a^b '], ['Σ', 'Σ_(k=1)^n '], ['lim', 'lim_(x→0) '],
    ['{ система', '{ | ; '], ['[ сукупність', '[ | ; ']];

  function layout() {
    return '<div class="board-log__head"><b>Формула</b><button class="icon-btn" data-act="board-formula" aria-label="Закрити" title="Закрити">' + icon('x', 16) + '</button></div>' +
      '<div class="graph-body"><div class="graph-row"><input class="input" data-fe aria-label="Формула або назва" placeholder="x = (−b ± √D)/(2a)  або  дискримінант" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
      '<button class="fe-view" data-fput hidden></button>' +
      '<div class="graph-keys fe-keys">' + KEYS.map(function (k) { return '<button data-fkey="' + U.esc(k[1]) + '">' + k[0] + '</button>'; }).join('') + '</div>' +
      '<div data-fbase></div></div>';
  }

  /** Шукають словом чи набирають формулу: слово — кирилицею й без знаків дій. */
  function isSearch(s) { return /[а-яіїєґ]{3}/i.test(s) && !/[=<>≤≥≠^√/+]/.test(s); }

  function showView() {
    var s = field().value.trim(), v = box().querySelector('[data-fput]');
    v.hidden = !s || isSearch(s);
    if (v.hidden) return;
    v.innerHTML = '<span class="fe-f">' + window.MathFmt.render(Frac.typed(s)) + '</span><span class="fe-go">' + (item ? 'Замінити' : 'На дошку') + ' ⏎</span>';
  }

  /* ---------- База формул ---------- */

  function row(it) {
    return '<button class="fe-row" data-fbtn="' + U.esc(it.id) + '" title="Поставити на дошку"><span class="fe-row__f">' + window.MathFmt.render(it.f) + '</span><span class="fe-row__t">' + window.MathFmt.text(it.t) + '</span></button>';
  }
  function found() {
    var D = window.FORMULAS, s = field().value.trim();
    return s ? FormulaSearch.find(D, s) : D.items.filter(function (it) { return it.sec === sec; });
  }
  function showBase() {
    var D = window.FORMULAS, el = box().querySelector('[data-fbase]'), s = field().value.trim();
    if (!D) { el.innerHTML = ''; return; }
    var list = found();
    el.innerHTML = (s ? '' : '<div class="graph-chips">' + D.sections.map(function (x) {
      return '<button class="graph-chip' + (x.id === sec ? ' is-on' : '') + '" data-fsec="' + x.id + '">' + U.esc(x.title) + '</button>';
    }).join('') + '</div>') + list.slice(0, s ? SHOWN : list.length).map(row).join('') +
      (isSearch(s) && !list.length ? '<p class="fe-none">Такої в базі немає. Наберіть її вгорі.</p>' : '');
  }
  function show() { showView(); showBase(); }

  /* ---------- На дошку ---------- */

  function fail(e) { console.warn('formula', e); U.toast('Формула не намалювалась — перевірте звʼязок і спробуйте ще', 'err'); }

  /** Ліворуч угорі видимого, а як там зайнято — нижче; за попередньою — рядком під нею. */
  function spot(e, w, h) {
    var here = last && e.items().indexOf(last) >= 0 ? last.a : null, tools = document.querySelector('.board-tools').getBoundingClientRect(), left = e.canvas.getBoundingClientRect().left;
    var x = here ? here[0] : e.toWorld(tools.height > tools.width ? tools.right - left + 24 : 24, 0).x, y = here ? here[3] + GAP : e.toWorld(0, 76).y;
    var boxes = e.items().map(Board.itemBounds).filter(Boolean);
    function hits(b) { return b.x1 < x + w && b.x2 > x && b.y1 < y + h && b.y2 > y; }
    for (var b = boxes.filter(hits)[0]; b; b = boxes.filter(hits)[0]) y = b.y2 + GAP;
    return { x: x, y: y, w: w, h: h };
  }

  /** Намалювати tex і поставити — чи перемалювати ту, що правлять. src — як набрано. */
  function put(tex, src) {
    if (busy) return;
    var e = engine(), slide = e.slide, was = item, color = was && was.tx.ink || e.color;
    var tx = { title: '', blocks: [{ kind: 'math', tex: tex }], lang: 'uk', src: src, ink: color };
    busy = true;
    box().classList.add('is-busy');
    window.App.need('beamer').then(function () {
      if (was) { window.V.redrawTx(was, tx, color, slide); return null; }
      return window.Beamer.renderInk(tx, color).then(function (out) {
        return ImgStore.ingest(out.blob).then(function (meta) { place(e, slide, meta, out, tx); });
      });
    }).then(done, function (err) { done(); fail(err); });
  }
  function place(e, slide, meta, out, tx) {
    if (engine() !== e || e.slide !== slide) return;             // перейшли на інший слайд, поки малювалось
    var k = e.fontSize / 30, at = spot(e, out.w * k, out.h * k);
    e.snapshot();
    last = e.placeImage(meta, at);
    last.tx = tx;
    e.changed();
    var low = e.toScreen(at.x, at.y + at.h).y;
    if (low > e.cssH - 90) { e.cam.y += (low - e.cssH * 0.6) / e.scale; }
    e.render();
    if (isOpen()) { field().value = ''; show(); }
  }
  function done() { busy = false; var b = box(); if (b) b.classList.remove('is-busy'); }

  function entered() {
    var s = field().value.trim(), first = window.FORMULAS && isSearch(s) && found()[0];
    if (first) put(first.f, first.f);
    else if (s && !isSearch(s)) put(Frac.typed(s), s);
  }

  // кнопка → що зробити; v — значення її атрибута
  var ACTS = {
    'data-fkey': function (v) {
      var f = field(), a = f.selectionStart, at = v.indexOf('|'), text = v.replace('|', '');
      f.value = f.value.slice(0, a) + text + f.value.slice(f.selectionEnd);
      a += at < 0 ? text.length : at;
      f.focus(); f.setSelectionRange(a, a);
      show();
    },
    'data-fput': entered,
    'data-fsec': function (v) { sec = sec === v ? '' : v; showBase(); },
    'data-fbtn': function (v) { var it = window.FORMULAS.items.filter(function (x) { return x.id === v; })[0]; put(it.f, it.f); }
  };
  function onClick(e) {
    var t = e.target.closest('button');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k)); });
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); window.V.boardActions['board-formula'](); }
    if (e.key === 'Enter' && e.target === field()) { e.preventDefault(); entered(); }
  }

  function selected() { var s = engine().selection; return s.length === 1 && s[0].tx && s[0].tx.src != null ? s[0] : null; }
  function load(it) {
    item = it;
    field().value = it ? it.tx.src : '';
    show();
  }

  P.toggle = function () {
    var b = box();
    b.hidden = !b.hidden;
    if (b.hidden) return;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.innerHTML = layout();
      b.addEventListener('click', onClick);
      b.addEventListener('keydown', onKey);
      b.addEventListener('input', show);
    }
    load(selected());
    field().focus();
    window.App.need('beamer').catch(function () {});             // 2 МБ набору — поки людина набирає
    window.App.need('formulas').then(function () { if (isOpen()) showBase(); }, function () {});
  };

  /** Виділили іншу формулу — вона в полі; зняли виділення — поле знову для нової. */
  P.sync = function () {
    if (isOpen() && selected() !== item) load(selected());
  };

  window.FormulaPanel = P;
})();
