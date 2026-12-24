/* Панель «Метод інтервалів»: нерівність — рядком, решта — одним дотиком.

   23.12.2026: «метод інтервалів візуалізовувати». Малює й веде пробну точку рушій (share/engine/intervals.js;
   board.js — addIntervals, setIntervals), тож учень бачить те саме. */
(function () {
  'use strict';

  var icon = window.icon, P = {};
  var item = null;                // малюнок, про який панель

  function box() { return document.querySelector('[data-iv]'); }
  function engine() { return window.V.boardEngine(); }
  function isOpen() { var b = box(); return !!b && !b.hidden; }
  function field() { return box().querySelector('[data-iv-ex]'); }

  /** Скільки пікселів праворуч займає відкрита панель. */
  P.inset = function () { return isOpen() && window.innerWidth > 700 ? box().offsetWidth + 24 : 0; };

  var KEYS = ['<', '>', '≤', '≥', '²', '√(', '|', '/'];
  var STEPS = ['Умова', 'Точки', 'Знаки', 'Відповідь'];

  function layout() {
    return '<div class="board-log__head"><b>Метод інтервалів</b><button class="icon-btn" data-act="board-iv-panel" aria-label="Закрити" title="Закрити">' + icon('x', 16) + '</button></div>' +
      '<div class="graph-body"><div class="graph-row"><input class="input" data-iv-ex aria-label="Нерівність" placeholder="(x − 1)(x + 2) > 0" autocomplete="off" spellcheck="false">' +
        '<div class="iv-err" data-iv-err role="status" hidden></div></div>' +
      '<div class="graph-keys iv-keys">' + KEYS.map(function (k) { return '<button data-iv-key="' + U.esc(k) + '">' + U.esc(k.replace('(', '')) + '</button>'; }).join('') + '</div>' +
      '<div class="iv-l">Показати до кроку</div>' +
      '<div class="seg iv-steps">' + STEPS.map(function (s, i) { return '<button class="seg__btn" data-iv-st="' + i + '">' + s + '</button>'; }).join('') + '</div>' +
      '<div class="graph-chips"><button class="graph-chip" data-iv-tb title="Знак кожного множника — окремим рядком">Таблиця знаків</button>' +
        '<button class="graph-chip" data-iv-pr title="Ведіть її по осі: видно значення й знак">Пробна точка</button>' +
        '<button class="graph-chip" data-iv-gr title="Крива лівої частини на координатах">Графік поруч</button></div></div>';
  }

  function show() {
    var b = box(), st = Intervals.step(item);
    function mark(sel, on) { var x = b.querySelector(sel); x.classList.toggle(x.hasAttribute('data-iv-st') ? 'is-active' : 'is-on', on); x.setAttribute('aria-pressed', on); }
    STEPS.forEach(function (s, i) { mark('[data-iv-st="' + i + '"]', st === i); });
    mark('[data-iv-tb]', !!item.tb);
    mark('[data-iv-pr]', typeof item.pr === 'number');
    if (document.activeElement !== field()) { field().value = item.ex; say(''); }
  }
  function say(s) { var e = box().querySelector('[data-iv-err]'); e.textContent = s; e.hidden = !s; }

  /** Набране: справне — одразу на дошку, ні — чому. */
  function typed() {
    var ex = field().value, err = Intervals.of(ex).err;
    say(err);
    if (!err && ex !== item.ex) engine().setIntervals(item, typeof item.pr === 'number' ? { ex: ex, pr: start(ex) } : { ex: ex });
  }
  /** Звідки починає пробна точка: з середини першого проміжку, який є в ОДЗ. */
  function start(ex) { return Intervals.start(Intervals.of(ex)); }

  // кнопка → що зробити; v — значення її атрибута
  var ACTS = {
    'data-iv-key': function (v) {
      var f = field(), a = f.selectionStart, s = f.value;
      f.value = s.slice(0, a) + v + s.slice(f.selectionEnd);
      f.focus(); f.setSelectionRange(a + v.length, a + v.length);
      typed();
    },
    'data-iv-st': function (v) { engine().setIntervals(item, { st: Number(v) }); },
    'data-iv-tb': function () { engine().setIntervals(item, { tb: item.tb ? 0 : 1 }); },
    'data-iv-pr': function () { engine().setIntervals(item, { pr: typeof item.pr === 'number' ? null : start(item.ex) }); },
    'data-iv-gr': function () { engine().addGraph([Intervals.of(item.ex).side], { right: P.inset() }); }
  };

  function onClick(e) {
    var t = e.target.closest('button');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k)); });
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); window.V.boardActions['board-iv-panel'](); }
    if (e.key === 'Enter' && e.target === field()) field().blur();
  }

  /** Виділений малюнок; зняли виділення — той самий, поки він на слайді; а як і його нема — останній із цього слайда. */
  function current() {
    var s = engine().selection, all = engine().items().filter(function (x) { return x.t === 'v'; });
    return (s.length === 1 && s[0].t === 'v' && s[0]) || all.filter(function (x) { return item && x.id === item.id; })[0] || all.pop();
  }

  P.toggle = function () {
    var b = box();
    b.hidden = !b.hidden;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.innerHTML = layout();
      b.addEventListener('click', onClick);
      b.addEventListener('keydown', onKey);
      b.addEventListener('input', function (e) { if (e.target === field()) typed(); });
    }
    item = current();
    if (item) show();                                            // ще немає — зараз поставлять, і дошка покличе sync
  };

  /** Щойно поставили зразок: він виділений, тож перша ж літера його замінить. */
  P.edit = function () { if (isOpen()) { field().focus(); field().select(); } };

  /** Дошка змінилась чи виділили інше: панель показує те, що є; нічого не лишилось — закривається. */
  P.sync = function () {
    if (!isOpen()) return;
    var was = item;
    item = current();
    if (item && was && item.id !== was.id && document.activeElement === field()) field().blur();
    if (item) show(); else box().hidden = true;
  };

  window.IntervalPanel = P;
})();
