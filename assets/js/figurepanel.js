/* Панель «Креслення»: пишеш умову, Enter — точна фігура на дошці. Виділив
   фігуру — у полі її умова: допиши, перепиши, Enter. Тут-таки за один дотик
   висота, медіана, вписане коло; перевернути й повернути.

   22.12.2026, /grill-me: «плутаю, де що знайти», «довго налаштовувати
   параметри фігури», «висота, медіана — далеко». Умову розбирає figures.js,
   малює рушій (Board.putFigure), тож учень бачить те саме. */
(function () {
  'use strict';

  var U = window.U, icon = window.icon, F = window.Figures;
  var P = {};
  var item = null;              // фігура, чия умова в полі; null — пишемо нову
  var draft = '';               // недописана умова нової: виділили інше — не губиться
  var shown = '';               // що в поле поставили ми; інше — набрала людина
  var known = '';               // умова фігури, яку бачили востаннє
  var writing = false;          // зміна йде від панелі: перечитувати її не треба

  function box() { return document.querySelector('[data-figure]'); }
  function engine() { return window.V.boardEngine(); }
  function field() { return box().querySelector('[data-fcond]'); }
  P.isOpen = function () { var b = box(); return !!b && !b.hidden; };

  /** Скільки пікселів праворуч займає відкрита панель. */
  P.inset = function () { return P.isOpen() && window.innerWidth > 700 ? box().offsetWidth + 24 : 0; };

  /** Умова фігури з дошки; '' — такої словами не назвеш (еліпс, зірка). */
  P.textOf = function (it) {
    var pts = Board.shapePoints(it), e = engine();
    if (it.sh !== 'circle' && !(pts && pts.length <= 8)) return '';
    return F.describe({ sh: it.sh, round: !pts, names: e.namesOf(it), pts: pts, sl: it.sl, ang: it.ang, tk: it.tk, cons: e.constructionsOf(it) });
  };

  /** Виділена фігура — чи та, якій належить виділена висота. */
  function selected() {
    var e = engine(), s = e.selection.length === 1 ? e.selection[0] : null;
    if (s && s.t === 'd') s = e.items().filter(function (x) { return x.id === s.pid; })[0];
    return s && s.t === 'g' && P.textOf(s) ? s : null;
  }

  /* ---------- Вигляд ---------- */

  // з чого почати: напис на кнопці → умова
  var STARTS = [['трикутник', 'ABC'], ['прямокутний', 'прямокутний ABC'], ['рівнобедрений', 'рівнобедрений ABC'], ['рівносторонній', 'рівносторонній ABC'],
    ['квадрат', 'квадрат ABCD'], ['прямокутник', 'прямокутник ABCD'], ['паралелограм', 'паралелограм ABCD'], ['ромб', 'ромб ABCD'],
    ['трапеція', 'трапеція ABCD'], ['коло', 'коло O']];
  var EXAMPLES = ['ABC, AB=5, BC=8, B=60, висота AH', 'прямокутний ABC, AC=3, BC=4, медіана CM', 'трапеція ABCD, AD=10, BC=4, AB=CD=5', 'коло O, R=5, хорда AB=6, дотична'];
  // що провести в колі й де стане перше (кути, °); кожне наступне — далі по колу
  var ROUND = { radius: [35], diameter: [0], chord: [233, 307], tangent: [60] };

  function chip(label, data, on) {
    return '<button class="graph-chip' + (on ? ' is-on' : '') + '" ' + data + '>' + U.esc(label) + '</button>';
  }

  function startHtml() {
    return '<button class="btn btn--primary btn--sm" data-fbuild>Накреслити</button>' +
      '<div class="muted small">Або почніть з фігури</div><div class="graph-chips">' +
        STARTS.map(function (s) { return chip(s[0], 'data-fstart="' + s[1] + '"'); }).join('') + '</div>' +
      '<div class="muted small">Приклади</div>' +
        EXAMPLES.map(function (t) { return '<button class="fig-example" data-fstart="' + t + '">' + t + '</button>'; }).join('');
  }

  /** Рядок «Висота A B C»: літера — провести, ще раз — прибрати. */
  function lineRow(o, had) {
    var names = engine().namesOf(item), quad = o.k === 'diagonal' && o.count === 4, out = '';
    for (var i = 0; i < (quad ? 2 : o.count); i++) {
      var name = quad ? names[i] + names[i + 2] : o.per === 'side' ? Constructions.sideName(item, i, o.count) : names[i];
      out += chip(name, 'data-fline="' + o.k + '" data-i="' + i + '"', isDrawn(had, o.k, i));
    }
    return '<div class="fig-line"><span>' + U.esc(quad ? 'Діагональ' : o.label) + '</span>' + out + '</div>';
  }
  function isDrawn(had, k, i) { return had.some(function (x) { return x.k === k && (x.i || 0) === i; }); }

  function linesHtml() {
    var had = engine().constructionsOf(item), all = Constructions.availableFor(item, Board.shapePoints(item));
    function of(per) { return all.filter(function (o) { return per.test(o.per); }); }
    return of(/vertex|side$/).map(function (o) { return lineRow(o, had); }).join('') +
      '<div class="graph-chips">' + of(/none/).map(function (o) { return chip(o.label, 'data-fline="' + o.k + '" data-i="0"', isDrawn(had, o.k, 0)); }).join('') +
        all.filter(function (o) { return ROUND[o.k]; }).map(function (o) { return chip('+ ' + o.label, 'data-fround="' + o.k + '"'); }).join('') +
        '<button class="graph-chip" data-act="board-constr">Ще побудови…</button></div>';
  }

  function figureHtml() {
    return '<div class="graph-row"><button class="btn btn--primary btn--sm" data-fbuild title="Сторони й кути — рівно такі, як написано">Точно за умовою</button>' +
        '<button class="btn btn--soft btn--sm" data-fnew>' + icon('plus', 14) + 'Нове</button></div>' +
      linesHtml() +
      '<div class="graph-chips"><button class="graph-chip" data-fturn="x">Зліва направо</button><button class="graph-chip" data-fturn="y">Згори донизу</button>' +
        '<button class="graph-chip" data-fturn="90">На 90°</button></div>';
  }

  /** Те, що під полем: кнопки нової фігури або вже виділеної. */
  function renderTools() {
    var t = box().querySelector('[data-ftools]'), html = item ? figureHtml() : startHtml();
    if (t._html !== html) t.innerHTML = t._html = html;            // на живій дошці зміни приходять щосекунди — кнопку під пальцем не міняємо
  }

  function render() {
    box().innerHTML = '<div class="board-log__head"><b>Креслення</b><button class="icon-btn" data-act="board-figure" aria-label="Закрити" title="Закрити">' +
        icon('x', 16) + '</button></div>' +
      '<div class="graph-body"><textarea class="input fig-cond" data-fcond rows="3" placeholder="ABC, AB=5, BC=8, B=60, висота AH" autocomplete="off" autocapitalize="off" ' +
        'spellcheck="false" aria-label="Умова"></textarea><div class="fig-err" data-ferr hidden></div><div class="fig-tools" data-ftools></div></div>';
  }

  /** Напис під полем; '' — прибрати. bad — помилка, а не зауваження. */
  function say(text, bad) {
    var e = box().querySelector('[data-ferr]');
    e.hidden = !text;
    e.textContent = text;
    e.classList.toggle('is-bad', !!bad);
  }

  function put(text) { field().value = shown = text; }

  function focusField() { var f = field(); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }

  /** Показати фігуру (null — поле для нової). */
  function show(it) {
    item = it;
    known = it ? P.textOf(it) : '';
    put(it ? known : draft);
    say('');
    renderTools();
  }

  /* ---------- Дії ---------- */

  /** Накреслити те, що в полі. false — умова неможлива, на дошці все, як було. */
  function build() {
    var e = engine(), text = field().value, was = item ? e.namesOf(item) : [];
    var R = F.parse(text, { from: item && Board.shapePoints(item) });
    if (R.err) { say(R.err, true); return false; }
    writing = true;
    try {
      item = e.putFigure(R, { it: item, right: P.inset(), says: function (c) { return !!F.sayLine(c, was); } });
    } finally { writing = false; }
    draft = '';
    shown = text;
    known = P.textOf(item);
    say(R.skip.length ? 'Не зрозумів: «' + R.skip.join('», «') + '»'
      : R.undone.length ? 'Тут не провести: ' + R.undone.map(function (k) { return Constructions.KINDS[k].label.toLowerCase(); }).join(', ') : '');
    renderTools();
    return true;
  }

  function drawRound(k) {
    var a = ROUND[k], n = engine().constructionsOf(item).filter(function (x) { return x.k === k; }).length * 90;
    engine().toggleConstruction(item, a.length > 1 ? { k: k, a1: a[0] + n, a2: a[1] + n } : { k: k, a1: a[0] + n });
  }

  // кнопка → що зробити; v — значення її атрибута
  var ACTS = {
    'data-fbuild': function () { build(); focusField(); },
    'data-fnew': function () { engine().clearSelection(); engine().render(); show(null); focusField(); },
    'data-fstart': function (v) { field().value = v; build(); focusField(); },
    'data-fline': function (v, t) { engine().toggleConstruction(item, { k: v, i: Number(t.getAttribute('data-i')) }); },
    'data-fround': drawRound,
    'data-fturn': function (v) { if (v === '90') engine().turnSelection(90); else engine().mirrorSelection(v); }
  };

  function onClick(e) {
    var t = e.target.closest('button');
    if (!t) return;
    // дописане в полі, але ще не накреслене, — спершу воно: інакше дотик до «Висота» його стер би
    if (/fline|fround|fturn/.test(Object.keys(ACTS).filter(function (k) { return t.hasAttribute(k); })[0]) && field().value !== shown && !build()) return;
    Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), t); });
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); window.V.boardActions['board-figure'](); return; }
    if (e.key === 'Enter' && !e.shiftKey && e.target.hasAttribute('data-fcond')) { e.preventDefault(); build(); }
  }

  /* ---------- Назовні ---------- */

  /** Відкрити чи закрити. Виділено фігуру — одразу її умова. */
  P.toggle = function () {
    var b = box();
    if (!b || !engine()) return;
    b.hidden = !b.hidden;
    if (b.hidden) return;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.addEventListener('click', onClick);
      b.addEventListener('keydown', onKey);
      draft = '';                                          // інша дошка — інші чернетки
    }
    render();
    show(selected());
    focusField();
  };

  /** Дошка змінилась чи виділили інше: у полі — те, що є. */
  P.sync = function () {
    if (writing || !P.isOpen()) return;
    var s = selected();
    if ((s && s.id) !== (item && item.id)) {
      if (!item) draft = field().value;
      show(s);
      return;
    }
    if (!s) return;
    item = s;                                              // після кроку назад — той самий номер, але вже інший обʼєкт
    var now = P.textOf(s), typing = document.activeElement === field() && field().value !== shown;
    if (now !== known && !typing) put(now);
    known = now;
    renderTools();
  };

  window.FigurePanel = P;
})();
