/* Картка біля частини фігури, якої торкнулись: сторону чи кут підписати,
   вершину назвати, провести звідси висоту. Фігуру виділено — другий дотик до
   неї і є цією карткою (рушій: Board, opts.onPart).

   22.12.2026, /grill-me: «підписи не ті, що в умові», «вершини не там»,
   «висота, медіана — далеко». Набране видно на дошці одразу; Enter чи дотик
   повз — готово, Tab — наступна сторона або кут. */
(function () {
  'use strict';

  var U = window.U, icon = window.icon;
  var C = {};
  var item = null, part = null;         // фігура чи побудова — і яка її частина (див. Board.partAt)
  var writing = false;                  // зміна йде від картки: перемальовувати поле під руками не треба

  function card() { return document.querySelector('[data-figcard]'); }
  function engine() { return window.V.boardEngine(); }
  C.isOpen = function () { var c = card(); return !!item && !!c && !c.hidden; };

  /* ---------- Що можна з кожною частиною ----------

     Відповідь: { title, value — підпис, put — змінити його, hint — виміряне,
     chips — готові підписи, name і rename — літера, ticks — рисочки рівності,
     acts — кнопки [{ label, on, run }] }. Чого немає — того й у картці немає. */

  function toggle(label, spec) {
    var had = engine().constructionsOf(item).some(function (x) { return Constructions.sameSpec(x, spec); });
    return { label: label, on: had, run: function () { engine().toggleConstruction(item, spec); } };
  }
  function available(per) {
    return Constructions.availableFor(item, Board.shapePoints(item)).filter(function (o) { return per.test(o.per); });
  }
  function rename(i) {
    return function (v) { var names = engine().namesOf(item); names[i] = v; engine().setNames(item, names); };
  }

  var PARTS = {
    // сторона
    s: function (i) {
      var names = engine().namesOf(item), n = names.length, len = Board.fmtLen(Board.shapeMeasure(item).sides[i].len, Board.unitOf(item));
      var small = (n === 3 ? names[(i + 2) % 3] : names[i]).charAt(0).toLowerCase();       // у трикутнику a — навпроти A
      return { title: Constructions.sideName(item, i, n), value: (item.sl || {})[i], hint: len, chips: ['x', small, '?', len],
        put: function (v) { engine().setPart(item, 'side', i, v); }, ticks: (item.tk || {})[i] || 0, next: n };
    },
    // вершина та її кут
    v: function (i) {
      var names = engine().namesOf(item), n = names.length, deg = String(Math.round(Board.shapeMeasure(item).angles[i].deg));
      return { title: 'Кут', value: (item.ang || {})[i], hint: deg + '°', chips: ['α', 'β', 'γ', '90', '?', deg],
        put: function (v) { engine().setPart(item, 'angle', i, v); }, name: names[i], rename: rename(i), next: n,
        acts: available(/vertex/).map(function (o) { return o.k === 'diagonal' && n === 4 ? toggle('Діагональ', { k: o.k, i: i % 2 }) : toggle(o.label, { k: o.k, i: i }); }) };
    },
    // коло: провести саме туди, де торкнулись
    r: function () {
      var a = part.a, at = { radius: { a1: a }, diameter: { a1: a }, chord: { a1: a - 50, a2: a + 50 }, tangent: { a1: a }, central: { a1: a - 50, a2: a + 50 }, inscang: { a1: a - 50, a2: a + 50 } };
      return { title: 'Центр', name: engine().namesOf(item)[0], rename: rename(0),
        acts: available(/angle/).filter(function (o) { return at[o.k]; }).map(function (o) { return toggle(o.label, Object.assign({ k: o.k }, at[o.k])); }) };
    },
    // висота, медіана, хорда…
    d: function () {
      var letters = engine().namesOf(item), V = { title: Constructions.KINDS[item.k].label };
      if (Board.constructionPrims(item).segs.length) {
        V.value = (item.sl || {})[0];
        V.chips = /central|inscang/.test(item.k) ? ['α', 'β', 'x', '?'] : ['x', 'h', '?'];
        V.put = function (v) { engine().setPart(item, 'line', 0, v); };
      }
      if (letters.length) {
        V.name = letters.join('');
        V.rename = function (v) { engine().setNames(item, v.match(/[^\d₀-₉'’′][\d₀-₉'’′]*/g) || []); };
      }
      V.acts = [{ label: 'Прибрати', run: function () {
        var e = engine(), whole = e.selectedFigure();
        e.deleteSelection();
        e.setSelection([whole]);                           // фігура під рукою — можна провести інше
        e.render();
      } }];
      return V;
    }
  };
  function view() { return PARTS[part.k](part.i || 0); }

  /* ---------- Вигляд ---------- */

  function chip(label, data, on, title) {
    return '<button class="graph-chip' + (on ? ' is-on' : '') + '" ' + data + (title ? ' title="' + title + '"' : '') + '>' + U.esc(label) + '</button>';
  }
  function input(data, value, hint, label) {
    return '<input class="input" ' + data + ' value="' + U.esc(value || '') + '" placeholder="' + U.esc(hint || '') + '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="' + label + '">';
  }
  var TICKS = [['|', 'Одна рисочка'], ['||', 'Дві рисочки'], ['|||', 'Три рисочки']];

  function html(V) {
    var chips = (V.chips || []).filter(function (x, i, all) { return all.indexOf(x) === i; });
    return '<div class="fig-card__row"><b>' + U.esc(V.title) + '</b>' + (V.rename ? input('data-cname', V.name, 'A', 'Назва') : '') +
        (V.put ? input('data-cval', V.value, V.hint || 'підпис', 'Підпис') : '') +
        '<button class="icon-btn" data-cclose title="Готово (Enter)" aria-label="Готово">' + icon('check', 16) + '</button></div>' +
      (chips.length ? '<div class="graph-chips">' + chips.map(function (c) { return chip(c, 'data-cchip="' + U.esc(c) + '"', c === V.value); }).join('') +
        (V.ticks == null ? '' : TICKS.map(function (t, i) { return chip(t[0], 'data-ctick="' + (i + 1) + '"', V.ticks === i + 1, t[1]); }).join('')) + '</div>' : '') +
      (V.acts && V.acts.length ? '<div class="graph-chips">' + V.acts.map(function (a, i) { return chip(a.label, 'data-cact="' + i + '"', a.on); }).join('') + '</div>' : '');
  }

  function render() { card().innerHTML = html(view()); C.place(); }

  /** Де частина на дошці й куди від неї назовні: { x, y, d: [dx, dy] }. */
  function anchor() {
    var P = part.k === 'd' || part.k === 'r' ? null : Board.shapePoints(item), b = Board.itemBounds(item);
    var c = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], p = [b.x2, c[1]];                // біля побудови — праворуч
    if (part.k === 'r') p = [c[0] + (b.x2 - c[0]) * Math.cos(part.a * Math.PI / 180), c[1] - (b.y2 - c[1]) * Math.sin(part.a * Math.PI / 180)];
    if (P) { var q = part.k === 's' ? P[(part.i + 1) % P.length] : P[part.i]; p = [(P[part.i][0] + q[0]) / 2, (P[part.i][1] + q[1]) / 2]; }
    var r = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
    return { x: p[0], y: p[1], d: [(p[0] - c[0]) / r, (p[1] - c[1]) / r] };
  }

  /** Картка w×h у бік d від точки s, але в межах екрана. */
  function spot(s, d, w, h) {
    var e = engine(), far = 40 + Math.abs(d[0]) * w / 2 + Math.abs(d[1]) * h / 2;
    return { x: Math.round(Math.max(8, Math.min(e.cssW - window.FigurePanel.inset() - w - 8, s.x + d[0] * far - w / 2))),
      y: Math.round(Math.max(8, Math.min(e.cssH - h - 8, s.y + d[1] * far - h / 2))) };
  }

  /** Чим погане місце p: далеко від частини s (px) чи закриває фігуру (точка сітки 9×5 — як 12 px); саму частину закривати не можна. */
  function harm(p, w, h, s, fig) {
    var gap = Math.hypot(Math.max(p.x - s.x, 0, s.x - p.x - w), Math.max(p.y - s.y, 0, s.y - p.y - h)), n = 0;
    if (gap < 24) return 1e6 - gap;
    for (var i = 0; i < 45; i++) {
      var q = engine().toWorld(p.x + w * (i % 9) / 8, p.y + h * Math.floor(i / 9) / 4);
      if (Board.insideShape(fig, q.x, q.y)) n++;
    }
    return gap + n * 12;
  }

  /** Поруч із частиною або скраю самої фігури — там, де картка найменше закриває: те, що підписують, лишається на видноті. */
  C.place = function () {
    var el = card(), w = el.offsetWidth, h = el.offsetHeight, e = engine(), a = anchor(), s = e.toScreen(a.x, a.y), best = null;
    var fig = e.selectedFigure(), b = Board.itemBounds(fig), p1 = e.toScreen(b.x1, b.y1), p2 = e.toScreen(b.x2, b.y2);
    [[s, a.d], [s, [1, 0]], [s, [0, 1]], [s, [-1, 0]], [s, [0, -1]],
      [{ x: p2.x, y: s.y }, [1, 0]], [{ x: s.x, y: p2.y }, [0, 1]], [{ x: p1.x, y: s.y }, [-1, 0]], [{ x: s.x, y: p1.y }, [0, -1]]].forEach(function (c) {
      var p = spot(c[0], c[1], w, h);
      p.harm = harm(p, w, h, s, fig);
      if (!best || p.harm < best.harm) best = p;
    });
    el.style.left = best.x + 'px';
    el.style.top = best.y + 'px';
  };

  /* ---------- Дії ---------- */

  function focusFirst() { var f = card().querySelector('[data-cval]') || card().querySelector('[data-cname]'); if (f) { f.focus(); f.select(); } }

  /** Зміна від картки: на дошці — одразу, а поле під руками лишається, як набрано. */
  function change(fn) {
    writing = true;
    try { fn(); } finally { writing = false; }
  }

  // кнопка → що зробити; v — значення її атрибута, V — що зараз у картці
  var ACTS = {
    'data-cclose': function () { C.close(); },
    'data-cchip': function (v, V) { change(function () { V.put(v === V.value ? '' : v); }); C.close(); },
    'data-ctick': function (v, V) { change(function () { engine().setTicks(item, part.i, Number(v) === V.ticks ? 0 : Number(v)); }); render(); },
    'data-cact': function (v, V) { change(V.acts[Number(v)].run); if (C.isOpen()) render(); }
  };

  function onClick(e) {
    var t = e.target.closest('button');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), view()); });
  }

  function onInput(e) {
    var t = e.target, V = view();
    change(function () { if (t.hasAttribute('data-cname')) V.rename(t.value); else V.put(t.value); });
  }

  function onKey(e) {
    var step = e.key === 'Tab' && e.target.hasAttribute('data-cval') && view().next;
    if (step) { e.preventDefault(); part = { k: part.k, i: (part.i + (e.shiftKey ? step - 1 : 1)) % step }; render(); focusFirst(); return; }
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    C.close();
  }

  /* ---------- Назовні ---------- */

  C.open = function (p, it) {
    var c = card();
    if (!c) return;
    part = p; item = it;
    if (!c.hasAttribute('data-wired')) {
      c.setAttribute('data-wired', '1');
      c.addEventListener('click', onClick);
      c.addEventListener('input', onInput);
      c.addEventListener('keydown', onKey);
    }
    c.hidden = false;
    render();
    focusFirst();
  };

  C.close = function () {
    if (!C.isOpen()) return;
    if (card().contains(document.activeElement)) document.activeElement.blur();         // клавіші — знов для дошки
    card().hidden = true;
  };

  /** Чи зникла частина, про яку картка: фігура стала трикутником, а картка — про четверту сторону. */
  function lost(it) { return it.t === 'g' && part.k !== 'r' && part.i >= engine().namesOf(it).length; }

  /** Дошка змінилась, її посунули чи виділили інше: картка — біля своєї частини, або вже й не потрібна. */
  C.sync = function () {
    if (!C.isOpen()) return;
    var s = engine().selection, it = s.length === 1 && s[0].id === item.id ? s[0] : null;
    if (!it || lost(it)) { C.close(); return; }
    item = it;                                             // після кроку назад — той самий номер, але вже інший обʼєкт
    if (writing || card().contains(document.activeElement)) C.place(); else render();
  };

  window.FigureCard = C;
})();
