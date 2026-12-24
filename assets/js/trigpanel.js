/* Панель «Тригонометричне коло»: які функції, що підписано, точні значення й табличні кути одним дотиком.

   23.12.2026: «веду точкою на колі, і вона автоматично поруч малює функцію». Малює й водить точку рушій
   (share/engine/trig.js; board.js — addTrig, setTrig, turnTrig), тож учень бачить те саме.

   Кнопки збираються раз, далі міняється лише їхній стан: поки точку ведуть, панель оновлюється щокадру, і кнопка не має
   зникати з-під пальця. */
(function () {
  'use strict';

  var icon = window.icon, P = {};
  var item = null;                // коло, про яке панель

  function box() { return document.querySelector('[data-trig]'); }
  function engine() { return window.V.boardEngine(); }
  function isOpen() { var b = box(); return !!b && !b.hidden; }

  /** Скільки пікселів праворуч займає відкрита панель. */
  P.inset = function () { return isOpen() && window.innerWidth > 700 ? box().offsetWidth + 24 : 0; };

  // поле обʼєкта, увімкнено, вимкнено, напис, підказка
  var SETS = [['gr', 1, 0, 'Графік', 'Крива поруч — малюється слідом за точкою'], ['full', 1, 0, 'Увесь графік', 'Решта кривої — блідо'],
    ['ang', 'rad', '', 'Кути π', 'Підписи точок — у радіанах'], ['ang', 'deg', '', 'Кути °', 'Підписи точок — у градусах'], ['val', 1, 0, 'Значення', '±1/2, ±√2/2, ±√3/2 на осях кола']];
  var GO = [0, 2, 3, 4, 6, 12, 18, 24];                          // табличні кути — у π/12

  function chips(list) { return '<div class="graph-chips">' + list.join('') + '</div>'; }

  function layout() {
    return '<div class="board-log__head"><b>Тригонометричне коло</b><button class="icon-btn" data-act="board-trig-panel" aria-label="Закрити" title="Закрити">' +
        icon('x', 16) + '</button></div><div class="graph-body">' +
      chips(Object.keys(Trig.COLORS).map(function (f) { return '<button class="graph-chip trig-fn" data-tfn="' + f + '" style="--c:' + Trig.COLORS[f] + '"><i></i>' + f + '</button>'; })) +
      '<div class="trig-vals" data-tvals></div>' +
      '<div class="graph-keys trig-go">' + GO.map(function (k) { return '<button data-tgo="' + k + '">' + Frac.html(Trig.angle(k * Math.PI / 12, 'rad')) + '</button>'; }).join('') + '</div>' +
      chips(SETS.map(function (s, i) { return '<button class="graph-chip" data-tset="' + i + '" title="' + s[4] + '">' + s[3] + '</button>'; })) + '</div>';
  }

  /** « = 1/2», а наближене й «не існує» — без знака рівності. */
  function says(v) { return (/^[≈н]/.test(v) ? ' ' : ' = ') + Frac.html(v); }

  function valsHtml(p) {
    return '<div data-tval><i>t</i>' + says(Trig.angle(p.th, 'rad')) + says(Trig.angle(p.th, 'deg')) + '</div>' + Object.keys(Trig.COLORS).map(function (f) {
      return '<div data-tval><b style="color:' + Trig.COLORS[f] + '">' + f + '</b> <i>t</i>' + says(Trig.value(f, p.th)) + '</div>';
    }).join('');
  }

  function show() {
    var p = Trig.of(item), b = box();
    function each(attr, fn) { b.querySelectorAll('[' + attr + ']').forEach(function (x) { fn(x, x.getAttribute(attr)); }); }
    function mark(x, on) { x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }
    each('data-tfn', function (x, f) { mark(x, p.fn.indexOf(f) >= 0); });
    each('data-tset', function (x, i) {
      mark(x, isOn(p, SETS[i]));
      x.hidden = SETS[i][0] === 'full' && !p.gr;                  // графіка немає — нема чого й домальовувати
    });
    b.querySelector('[data-tvals]').innerHTML = valsHtml(p);
  }

  function isOn(p, s) { return typeof p[s[0]] === 'boolean' ? p[s[0]] : p[s[0]] === s[1]; }

  // кнопка → що зробити; v — значення її атрибута, p — поля кола
  var ACTS = {
    'data-tfn': function (v, p) {
      engine().setTrig(item, { fn: Object.keys(Trig.COLORS).filter(function (f) { return (p.fn.indexOf(f) >= 0) !== (f === v); }) });
    },
    'data-tset': function (v, p) { var s = SETS[v], patch = {}; patch[s[0]] = isOn(p, s) ? s[2] : s[1]; engine().setTrig(item, patch); },
    'data-tgo': function (v) { engine().turnTrig(item, v * Math.PI / 12); }
  };

  function onClick(e) {
    var t = e.target.closest('button');
    if (t && item) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), Trig.of(item)); });
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); window.V.boardActions['board-trig-panel'](); }
  }

  /** Виділене коло; зняли виділення — те саме, поки воно на слайді; а як і його нема — останнє з цього слайда. */
  function current() {
    var s = engine().selection, all = engine().items().filter(function (x) { return x.t === 'u'; });
    return (s.length === 1 && s[0].t === 'u' && s[0]) || all.filter(function (x) { return item && x.id === item.id; })[0] || all.pop() || null;
  }

  P.toggle = function () {
    var b = box();
    if (!b || !engine()) return;
    b.hidden = !b.hidden;
    if (b.hidden) return;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.innerHTML = layout();
      b.addEventListener('click', onClick);
      b.addEventListener('keydown', onKey);
    }
    item = current();
    if (item) show();                                            // ще немає — зараз поставлять, і дошка покличе sync
  };

  /** Дошка змінилась чи виділили інше: панель показує те, що є; кола на слайді не лишилось — закривається. */
  P.sync = function () {
    if (!isOpen()) return;
    item = current();
    if (item) show(); else box().hidden = true;
  };

  window.TrigPanel = P;
})();
