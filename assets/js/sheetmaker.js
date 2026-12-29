/* Аркуш на дошку: знімки, рукопис чи уривок ролика YouTube → оформлене розвʼязання.

   Два входи. Виділене на дошці — кнопка «Аркуш» у панелі виділеного.
   Посилання на ролик, вставлене Ctrl+V, — віконце, звідки й доки дивитись.
   Далі однаково: розпізнавач (server/src/latex.ts, режим sheet) пише рядки
   аркуша, sheet.js їх малює, аркуші лягають праворуч на вільне місце.
   Кожен — окрема картинка зі змістом (it.tx), тож його правлять, рухають і
   вивантажують у .tex, як і звичайний слайд.

   Перевірки: tools/sheetmaker-test.js. */

(function () {
  'use strict';

  var U = window.U, C = window.C, V = window.V, M = {};
  var GAP = 40, WIDE = 0.55;       // відступ між аркушами; ширина аркуша — частка того, що зараз видно
  var SHOT = 1600;                 // найбільший бік знімка для розпізнавача, px
  var done = {};                   // що вже прочитано: той самий запит удруге нікуди не йде

  /* ---------- Ролик ---------- */

  /** '2:48:00', '168', '168s', '2h48m' → секунди; не час — null. */
  M.seconds = function (s) {
    s = String(s).trim();
    var m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(s);
    if (s && m) return (m[1] || 0) * 3600 + (m[2] || 0) * 60 + Number(m[3] || 0);
    return /^\d+(:\d{1,2}){1,2}$/.test(s) ? s.split(':').reduce(function (a, p) { return a * 60 + Number(p); }, 0) : null;
  };
  /** 10080 → '2:48:00'. */
  M.clock = function (t) {
    function two(n) { return ('0' + n).slice(-2); }
    var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
    return (h ? h + ':' + two(m) : m) + ':' + two(t % 60);
  };
  /** Посилання на ролик YouTube → { url, from }; інше — null. */
  M.video = function (text) {
    var m = /^\s*https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:\S*&)?v=|live\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])\S*\s*$/.exec(text || '');
    if (!m) return null;
    var t = /[?&#](?:t|start)=([\dhms]+)/.exec(text);
    return { url: 'https://www.youtube.com/watch?v=' + m[1], from: (t && M.seconds(t[1])) || 0 };
  };

  /** 168 → '2 хв 48 с': щоб «2:48» не сплутати з 2 год 48 хв. */
  function said(t) {
    return [[Math.floor(t / 3600), 'год'], [Math.floor(t / 60) % 60, 'хв'], [t % 60, 'с']]
      .filter(function (p) { return p[0]; }).map(function (p) { return p[0] + ' ' + p[1]; }).join(' ') || 'з початку';
  }

  M.askVideo = function (v) {
    function field(name, label, value, hint) {
      return '<label class="field" style="flex:1"><span class="field__label">' + label + '</span>' +
        '<input class="input" name="' + name + '" value="' + value + '" placeholder="' + hint + '" autocomplete="off"><span class="field__hint" style="color:var(--ink)" data-said="' + name + '"></span></label>';
    }
    C.modal({
      title: 'Аркуш із відео', sub: 'Перший приклад від цієї хвилини — від умови до відповіді',
      body: '<div class="row" style="gap:12px;align-items:flex-start">' + field('from', 'Від', M.clock(v.from), '2:48:00') + field('to', 'До', '', 'сам знайде кінець') + '</div>' +
        '<p class="mt-2">Ролик дивиться Gemini від Google, це 1–3 хвилини. На дошці можна працювати далі.</p>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Оформити', kind: 'btn--primary', act: 'save', icon: 'note', onClick: function (root) {
          var from = M.seconds(root.querySelector('[name="from"]').value || '0'), to = M.seconds(root.querySelector('[name="to"]').value || '0');
          if (from == null || to == null || (to && to <= from)) { U.toast('Час — як на YouTube: 2:48:00; «До» — пізніше за «Від»', 'err'); return false; }
          M.make({ video: { url: v.url, from: from, to: to } });
        } }
      ],
      onMount: function (root) {
        function show(el) {
          var t = M.seconds(el.value || (el.name === 'from' ? '0' : ''));
          root.querySelector('[data-said="' + el.name + '"]').textContent = t == null ? '' : said(t);
        }
        U.$$('input', root).forEach(function (el) { el.addEventListener('input', function () { show(el); }); show(el); });
      }
    });
  };

  var offered = null;
  /** Вставили текст: посилання на ролик → віконце. Те саме посилання вдруге не заважає вставити скопійоване на дошці. */
  M.paste = function (text, hasOwn) {
    var v = M.video(text);
    if (!v || (hasOwn && text === offered)) return false;
    offered = text;
    M.askVideo(v);
    return true;
  };

  /* ---------- Виділене ---------- */

  function touch(a, b) { return a && b && a.x1 <= b.x2 && a.x2 >= b.x1 && a.y1 <= b.y2 && a.y2 >= b.y1; }

  /** Виділене → знімки для розпізнавача: кожна картинка з написаним на ній — окремо, решта — разом. Порядок — як клали. */
  M.shots = function (items, boxOf) {
    var pics = items.filter(function (it) { return it.t === 'i'; }), used = [];
    var out = pics.map(function (p) {
      return [p].concat(items.filter(function (it) {
        if (it.t === 'i' || used.indexOf(it) >= 0 || !touch(boxOf(it), boxOf(p))) return false;
        used.push(it);
        return true;
      }));
    });
    var rest = items.filter(function (it) { return it.t !== 'i' && used.indexOf(it) < 0; });
    return rest.length ? out.concat([rest]) : out;
  };

  M.fromSelection = function () {
    var e = V.boardEngine(), B = window.Board;
    if (!e || !e.selection.length || V.boardBusy()) return;
    var images = M.shots(e.selection, B.itemBounds).map(function (items) {
      return B.renderToCanvas({ items: items }, SHOT).toDataURL('image/jpeg', 0.85).split(',')[1];
    });
    return M.make({ images: images }, e.selectionBounds());
  };

  /* ---------- Прочитати, намалювати, покласти ---------- */

  /** Вільне місце w × h: від (x, y) праворуч, доки нічого не заважає. */
  M.free = function (boxes, x, y, w, h) {
    var hit = boxes.filter(function (b) { return touch(b, { x1: x, y1: y, x2: x + w, y2: y + h }); });
    return hit.length ? M.free(boxes, Math.max.apply(null, hit.map(function (b) { return b.x2; })) + GAP, y, w, h) : x;
  };

  /** Зміст → намальовані аркуші однієї висоти: [{ page, meta }]. */
  function draw(text) {
    var T = window.Sheet, pages = T.pages(text);
    if (!pages.length) throw new Error('empty');
    var h = Math.max.apply(null, pages.map(function (p) { return T.svg(p).h; }));
    return Promise.all(pages.map(function (p) {
      p.h = h;
      return window.Beamer.render(p).then(function (blob) { return ImgStore.ingest(blob); }).then(function (meta) { return { page: p, meta: meta }; });
    }));
  }

  function place(e, sheets, near, still) {
    var boxes = e.items().map(window.Board.itemBounds).filter(Boolean), all = window.Board.unionBounds(e.items());
    var w = WIDE * e.cssW / e.scale, h = w * sheets[0].meta.h / sheets[0].meta.w;
    var y = near ? near.y1 : e.cam.y + GAP, from = near ? near.x2 + GAP : all ? all.x2 + GAP : e.cam.x + GAP;
    var x = M.free(boxes, from, y, sheets.length * (w + GAP), h);
    e.snapshot();
    var items = sheets.map(function (s, i) {
      var it = e.placeImage(s.meta, { x: x + i * (w + GAP), y: y, w: w, h: h });
      it.tx = s.page;
      return it;
    });
    e.setTool('select');
    e.setSelection(items);
    e.changed();
    if (still()) {
      var b = window.Board.unionBounds(items);
      b.x1 -= (b.x2 - b.x1) * 0.1;                       // ліворуч лежить панель інструментів
      e.showBounds(b);
    } else U.toast('Аркуш готовий — праворуч від написаного', 'ok');
    e.render();
  }

  /**
   * ask — { images } або { video }; near — рамка виділеного (аркуші стануть
   * праворуч від неї). Екран до готового аркуша переводимо, лише якщо людина
   * за цей час нікуди не поїхала.
   */
  M.make = function (ask, near) {
    if (!Cloud.signedIn()) { U.toast('Щоб оформити аркуш, увійдіть у кабінет', 'err'); return Promise.resolve(); }
    var e = V.boardEngine(), board = V.boardCurrent().id, view = [e.cam.x, e.cam.y, e.scale].join(), slide = e.slide, key = JSON.stringify(ask);
    V.boardBusy(true);
    U.toast(ask.video ? 'Дивлюся ролик, 1–3 хвилини' : 'Оформлюю, до хвилини');
    return Promise.all([
      done[key] || V.readBoard(Object.assign({ mode: 'sheet' }, ask)).then(function (r) { return r.lines.join('\n'); }),
      window.App.need('beamer').then(function () { return window.Beamer.ready(); })
    ]).then(function (r) {
      return draw(r[0]).then(function (sheets) {
        done[key] = r[0];
        var now = V.boardEngine();
        if (!now || V.boardCurrent().id !== board) { U.toast('Аркуш готовий: поверніться на ту дошку й натисніть ще раз — зʼявиться одразу', 'ok'); return; }
        place(now, sheets, now.slide === slide ? near : null, function () { return now.slide === slide && [now.cam.x, now.cam.y, now.scale].join() === view; });
      });
    }).catch(V.readFailed).then(function () { V.boardBusy(false); });
  };

  V.boardActions['board-sheet'] = function () { M.fromSelection(); };
  window.SheetMaker = M;
})();
