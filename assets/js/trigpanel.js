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

  function chips(list) { return '<div class="graph-chips">' + list.join('') + '</div>'; }

  function layout() {
    return '<div class="board-log__head"><b>Тригонометричне коло</b><button class="icon-btn" data-act="board-trig-panel" aria-label="Закрити" title="Закрити">' +
        icon('x', 16) + '</button></div><div class="graph-body">' +
      [Trig.GROUPS.slice(0, 1), Trig.GROUPS.slice(1)].map(function (part) {                    // обернені й гіперболічні — разом: так коротше
        return chips(part.reduce(function (all, g) { return all.concat(g.fns); }, []).map(function (f) {
          return '<button class="graph-chip trig-fn" data-tfn="' + f + '" style="--c:' + Trig.COLORS[f] + '"><i></i>' + f + '</button>';
        }));
      }).join('') +
      '<div class="trig-vals" data-tvals></div>' +
      '<div class="graph-keys trig-go" data-tgos></div>' +
      chips(SETS.map(function (s, i) { return '<button class="graph-chip" data-tset="' + i + '" title="' + s[4] + '">' + s[3] + '</button>'; })) + '</div>';
  }

  /** « = 1/2», а наближене й «не існує» — без знака рівності. */
  function says(v) { return (/^[≈н]/.test(v) ? ' ' : ' = ') + Frac.html(v); }

  /** Значення кутом — і в радіанах, і в градусах; одне, як ні того, ні того немає. */
  function twice(say) { var a = say('rad'), b = say('deg'); return says(a) + (a === b ? '' : says(b)); }

  function valsHtml(p) {
    var g = Trig.kin(p.fn), wide = g.letter === 'x' ? ' class="trig-wide"' : '';
    return '<div data-tval><i>' + g.letter + '</i>' + twice(function (how) { return g.arg(p.th, how); }) + '</div>' + g.fns.map(function (f) {
      return '<div data-tval' + wide + '><b style="color:' + Trig.COLORS[f] + '">' + f + '</b> <i>' + g.letter + '</i>' + twice(function (how) { return Trig.value(f, p.th, how); }) + '</div>';
    }).join('');
  }

  /** Кнопки табличних аргументів — ті, що пасують увімкненим функціям; ті самі — не чіпаємо, щоб не зникли з-під пальця. */
  function showGo(p) {
    var g = Trig.kin(p.fn), list = g.goFor ? g.goFor(p.fn) : g.go, row = box().querySelector('[data-tgos]'), key = list.join();
    if (row.getAttribute('data-key') === key) return;
    row.setAttribute('data-key', key);
    row.innerHTML = list.map(function (v) { return '<button data-tgo="' + v + '">' + Frac.html(g.arg(v, 'rad')) + '</button>'; }).join('');
  }

  function show() {
    var p = Trig.of(item), b = box();
    function each(attr, fn) { b.querySelectorAll('[' + attr + ']').forEach(function (x) { fn(x, x.getAttribute(attr)); }); }
    function mark(x, on) { x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }
    each('data-tfn', function (x, f) { mark(x, p.fn.indexOf(f) >= 0); });
    each('data-tset', function (x, i) {
      mark(x, isOn(p, SETS[i]));
      // графіка немає — нема чого й домальовувати; у гіперболи немає кутів
      x.hidden = (SETS[i][0] === 'full' && !p.gr) || (/ang|val/.test(SETS[i][0]) && !!Trig.kin(p.fn).plain);
    });
    b.querySelector('[data-tvals]').innerHTML = valsHtml(p);
    showGo(p);
  }

  function isOn(p, s) { return typeof p[s[0]] === 'boolean' ? p[s[0]] : p[s[0]] === s[1]; }

  /** Натиснули функцію v. Того самого роду — додається чи зникає; іншого — новий малюнок зі своїм аргументом. Вимкнули останню
      з обернених чи гіперболічних — знову звичайне коло. */
  function chosen(v, p) {
    var g = Trig.kin([v]), left = g.fns.filter(function (f) { return (p.fn.indexOf(f) >= 0) !== (f === v); }), ring = Trig.GROUPS[0];
    if (Trig.kin(p.fn) !== g) return { fn: [v], th: g.start, full: g === ring ? 0 : 1 };
    return left.length || g === ring ? { fn: left } : { fn: ['sin'], th: ring.start };
  }

  // кнопка → що зробити; v — значення її атрибута, p — поля кола
  var ACTS = {
    'data-tfn': function (v, p) { engine().setTrig(item, chosen(v, p)); },
    'data-tset': function (v, p) { var s = SETS[v], patch = {}; patch[s[0]] = isOn(p, s) ? s[2] : s[1]; engine().setTrig(item, patch); },
    'data-tgo': function (v) { engine().turnTrig(item, Number(v)); }
  };

  function onClick(e) {
    var t = e.target.closest('button');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), Trig.of(item)); });
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); window.V.boardActions['board-trig-panel'](); }
  }

  /** Виділене коло; зняли виділення — те саме, поки воно на слайді; а як і його нема — останнє з цього слайда. */
  function current() {
    var s = engine().selection, all = engine().items().filter(function (x) { return x.t === 'u'; });
    return (s.length === 1 && s[0].t === 'u' && s[0]) || all.filter(function (x) { return item && x.id === item.id; })[0] || all.pop();
  }

  P.toggle = function () {
    var b = box();
    b.hidden = !b.hidden;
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
