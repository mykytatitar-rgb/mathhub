/* Аркуш на дошку: знімки, рукопис чи уривок ролика YouTube → оформлене розвʼязання.

   Кнопка «Аркуш» угорі — вікно: скріни або посилання на ролик. Швидше: та
   сама кнопка на панелі виділеного чи посилання, вставлене просто на дошку.
   Далі однаково: розпізнавач (server/src/latex.ts, режим sheet) пише рядки
   аркуша, sheet.js їх малює, аркуші лягають праворуч на вільне місце.
   Кожен — окрема картинка зі змістом (it.tx), тож його правлять, рухають і
   вивантажують у .tex, як і звичайний слайд.

   Перевірки: tools/sheetmaker-test.js. */

(function () {
  'use strict';

  var U = window.U, C = window.C, V = window.V, M = {};
  var GAP = 40, WIDE = 0.55;       // відступ між аркушами; ширина аркуша — частка того, що зараз видно,
  var MOST = 1100;                 // але не більша: так завширшки знімки на дошках, і рядки — як від руки
  var LIMIT = 12;                  // стільки знімків бере сервер за раз (latex.ts)
  var SHOT = 1600;                 // найбільший бік знімка для розпізнавача, px
  var done = {};                   // прочитане, але ще не покладене: дошку закрили раніше, ніж воно було готове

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

  /* ---------- Вікно: скріни або відео ---------- */

  var win = null;                  // відкрите вікно: { add(картинки), link(посилання) }

  function jpeg(canvas) { return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]; }

  /** Файл картинки → JPEG для розпізнавача; не читається — null. */
  M.jpegOf = function (file) {
    return createImageBitmap(file).then(function (img) {
      var k = Math.min(1, SHOT / Math.max(img.width, img.height)), c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);          // прозоре інакше стане чорним
      g.imageSmoothingQuality = 'medium';
      g.drawImage(img, 0, 0, c.width, c.height);
      return jpeg(c);
    }).catch(function () { return null; });
  };

  function timeField(name, label, hint) {
    return '<label class="field" style="flex:1"><span class="field__label">' + label + '</span>' +
      '<input class="input" name="' + name + '" placeholder="' + hint + '" autocomplete="off"><span class="field__hint" style="color:var(--ink)" data-said="' + name + '"></span></label>';
  }
  function thumb(shot, i) {
    return '<div class="photo-thumb"><img alt="" src="data:image/jpeg;base64,' + shot + '">' +
      '<button type="button" class="photo-del" data-del="' + i + '" title="Прибрати">' + icon('x', 13) + '</button></div>';
  }

  /** Оживити вікно; shots — знімки, змінюються на місці. */
  function mount(root, shots) {
    var strip = root.querySelector('[data-strip]'), pics = root.querySelector('[data-pics]'), when = root.querySelector('[data-when]'), link = field('link'), from = field('from');
    function field(name) { return root.querySelector('[name="' + name + '"]'); }
    function showShots() {
      strip.innerHTML = shots.map(thumb).join('') + '<button type="button" class="photo-add sheet-add" data-add>' + icon('image', 18) + '<span>Вибрати скріни або вставити: Ctrl+V</span></button>';
    }
    function showTime(el) {
      var t = M.seconds(el.value || (el === from ? '0' : ''));
      root.querySelector('[data-said="' + el.name + '"]').textContent = t == null ? '' : said(t);
    }
    function showLink() {                                  // є ролик — питаємо час, а не скріни
      var v = M.video(link.value);
      when.hidden = !v; pics.hidden = !!v;
      if (v) from.value = M.clock(v.from);
      showTime(from);
    }
    function setLink(text) { link.value = text; showLink(); }
    function add(files) {
      var good = files.filter(function (f) { return /^image\//.test(f.type); });
      if (good.length < files.length) U.toast('Тут потрібні картинки; відео — посиланням на YouTube', 'err');
      Promise.all(good.map(M.jpegOf)).then(function (read) {
        var got = read.filter(Boolean);
        if (got.length < read.length) U.toast('Не вдалося прочитати картинку', 'err');
        if (!got.length) return;
        shots.push.apply(shots, got);
        setLink('');
        showShots();
      });
    }
    strip.addEventListener('click', function (e) {
      var del = e.target.closest('[data-del]');
      if (del) { shots.splice(Number(del.dataset.del), 1); showShots(); }
      else if (e.target.closest('[data-add]')) window.F.pickFiles(add);
    });
    link.addEventListener('input', showLink);
    [from, field('to')].forEach(function (el) { el.addEventListener('input', function () { showTime(el); }); });
    // файл, кинутий у вікно, браузер інакше відкрив би замість кабінету
    root.addEventListener('dragover', function (e) { e.preventDefault(); });
    root.addEventListener('drop', function (e) { e.preventDefault(); add([].slice.call(e.dataTransfer.files)); });
    showShots();
    return { add: add, link: setLink };
  }

  function wrongTime(from, to) { return from == null || to == null || (to && to <= from); }

  /** Що просять оформити: { video } або { images }; чогось бракує — рядок, що саме. */
  function asked(root, shots) {
    function value(name) { return root.querySelector('[name="' + name + '"]').value.trim(); }
    if (!value('link')) return shots.length ? { images: shots.slice() } : 'Додайте скріни або вставте посилання на YouTube';
    var v = M.video(value('link')), from = M.seconds(value('from') || '0'), to = M.seconds(value('to') || '0');
    if (!v) return 'Це не посилання на ролик YouTube';
    if (wrongTime(from, to)) return 'Час — як на YouTube: 2:48:00; «До» — пізніше за «Від»';
    return { video: { url: v.url, from: from, to: to } };
  }

  /** Вікно «Аркуш». text — посилання на ролик, якщо вже є. Виділене на дошці — одразу в знімках, і аркуш стане поруч із ним. */
  M.open = function (text) {
    var e = V.boardEngine(), own = !!e && M.readable(e.selection), shots = own ? shotsOf(e) : [], near = own ? e.selectionBounds() : null;
    if (!e) return;
    if (V.boardBusy()) { U.toast('Попередній аркуш ще оформлюється'); return; }
    M.window({
      title: 'Аркуш із розвʼязанням', sub: 'Скріни або відео стануть оформленим розвʼязанням на дошці', ok: 'Оформити', icon: 'sheet', shots: shots, text: text,
      note: 'Gemini від Google читає й перевіряє розвʼязання: скріни — хвилину-дві, відео — довше. На дошці можна працювати далі.',
      onAsk: function (ask) { return M.make(ask, near); }
    });
  };

  /** Ctrl+V поза дошкою: на дошці вставку ловить вона сама (views-board.js). */
  function pasted(e) {
    var data = e.clipboardData;
    if (data && !V.boardEngine()) M.take(e, [].slice.call(data.files || []).filter(function (f) { return /^image\//.test(f.type); }), data.getData('text/plain'));
  }

  /** Вікно «скріни або ролик»: { title, sub, note, ok, icon, shots, text — посилання, onAsk({ video } | { images }) → false, щоб лишити відкритим }. */
  M.window = function (o) {
    var shots = o.shots || [];
    C.modal({
      title: o.title, sub: o.sub,
      body: '<div data-pics style="margin-bottom:18px"><div class="photo-strip sheet-strip" data-strip></div></div>' +
        '<label class="field"><span class="field__label">Посилання на YouTube</span>' +
          '<input class="input" name="link" placeholder="https://www.youtube.com/watch?v=…" autocomplete="off"></label>' +
        '<div data-when hidden><div class="row mt-3" style="gap:12px;align-items:flex-start">' + timeField('from', 'Від', '2:48:00') + timeField('to', 'До', 'сам знайде кінець') + '</div></div>' +
        '<p class="mt-3">' + o.note + '</p>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: o.ok, kind: 'btn--primary', act: 'save', icon: o.icon, onClick: function (root) {
          var ask = asked(root, shots);
          if (typeof ask === 'string') { U.toast(ask, 'err'); return false; }
          return o.onAsk(ask) !== false;
        } }
      ],
      onClose: function () { win = null; window.removeEventListener('paste', pasted); },
      onMount: function (root) {
        win = mount(root, shots);
        if (o.text) win.link(o.text);
        window.addEventListener('paste', pasted);
      }
    });
  };

  /**
   * Ctrl+V, поки вікно відкрите, — у вікно, а не на дошку під ним: картинки — у
   * знімки, посилання — у поле (коли курсор уже в полі, вставить сам браузер).
   * → чи вставка наша
   */
  M.take = function (e, files, text) {
    if (!win) return false;
    var typing = e.target && e.target.matches && e.target.matches('input, textarea');
    if (files.length) win.add(files);
    else if (M.video(text) && !typing) win.link(text);
    else return true;
    e.preventDefault();
    return true;
  };

  var offered = null;
  /** Вставили текст на дошку: посилання на ролик → вікно. Те саме посилання вдруге не заважає вставити скопійоване на дошці. */
  M.paste = function (text, hasOwn) {
    if (!M.video(text) || (hasOwn && text === offered)) return false;
    offered = text;
    M.open(text);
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

  /** Чи є у виділеному що читати: рукопис або знімок (готовий аркуш, відео й сцена — ні). */
  M.readable = function (sel) {
    return sel.some(function (it) { return it.t === 'p' || (it.t === 'i' && it.k && !it.tx && !it.m && !it.sc); });
  };
  function shotsOf(e) {
    var B = window.Board;
    return M.shots(e.selection, B.itemBounds).map(function (items) { return jpeg(B.renderToCanvas({ items: items }, SHOT)); });
  }

  M.fromSelection = function () {
    var e = V.boardEngine();
    if (e && e.selection.length && !V.boardBusy()) M.make({ images: shotsOf(e) }, e.selectionBounds());
  };

  /* ---------- Прочитати, намалювати, покласти ---------- */

  /** Вільне місце w × h: від (x, y) праворуч, доки нічого не заважає. */
  M.free = function (boxes, x, y, w, h) {
    var hit = boxes.filter(function (b) { return touch(b, { x1: x, y1: y, x2: x + w, y2: y + h }); });
    return hit.length ? M.free(boxes, Math.max.apply(null, hit.map(function (b) { return b.x2; })) + GAP, y, w, h) : x;
  };

  function sheetsOf(text) { var T = window.Sheet; return T.pack(T.pages(text)); }

  /** Зміст → намальовані аркуші однієї висоти: [{ page, meta }]. */
  function draw(text) {
    var T = window.Sheet, pages = sheetsOf(text);
    if (!pages.length) throw new Error('empty');
    var h = Math.max.apply(null, pages.map(function (p) { return T.svg(p).h; }));
    return Promise.all(pages.map(function (p) {
      p.h = h;
      return window.Beamer.render(p).then(function (blob) { return ImgStore.ingest(blob); }).then(function (meta) { return { page: p, meta: meta }; });
    }));
  }

  function place(e, sheets, near, still) {
    var boxes = e.items().map(window.Board.itemBounds).filter(Boolean), all = window.Board.unionBounds(e.items());
    var w = Math.min(MOST, WIDE * e.cssW / e.scale), h = w * sheets[0].meta.h / sheets[0].meta.w;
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

  /* Прочитане ще раз іде на перевірку самим текстом: модель розвʼязує задачу
     наново й виправляє, а ми кажемо, що не сходиться за числами (sheetcheck.js).
     Окремим запитом — разом вони не вкладались би в час одного. Не зійшлось і
     після цього — ще одна спроба, далі аркуш лягає, як є, а людині сказано, де
     звірити. ready — коли набір формул завантажено. */
  function read(ask, ready) {
    function text(r) { return r.lines.join('\n'); }
    function settle(t, left) {
      return ready.then(function () {
        var bad = window.SheetCheck.faults(sheetsOf(t));
        if (left < 2 && !(left && bad.length)) {
          if (bad.length) U.toast('Звірте розвʼязання: ' + bad[0].say, 'err');
          return t;
        }
        return V.readBoard({ mode: 'sheet', draft: t, faults: bad.map(function (f) { return f.tell; }) }).then(function (r) { return settle(text(r), left - 1); }, function () {
          U.toast('Перевірити розвʼязання вдруге не вийшло — звірте відповідь', 'err');
          return t;
        });
      });
    }
    return V.readBoard(Object.assign({ mode: 'sheet' }, ask)).then(function (r) { return settle(text(r), 2); });
  }

  /**
   * ask — { images } або { video }; near — рамка виділеного (аркуші стануть
   * праворуч від неї). Екран до готового аркуша переводимо, лише якщо людина
   * за цей час нікуди не поїхала. → false, якщо й не починали (причину сказано)
   */
  M.make = function (ask, near) {
    if (!Cloud.signedIn()) { U.toast('Щоб оформити аркуш, увійдіть у кабінет', 'err'); return false; }
    if (ask.images && ask.images.length > LIMIT) { U.toast('За раз — не більше ' + LIMIT + ' скрінів', 'err'); return false; }
    var e = V.boardEngine(), board = V.boardCurrent().id, view = [e.cam.x, e.cam.y, e.scale].join(), slide = e.slide, key = JSON.stringify(ask);
    var ready = window.App.need('beamer').then(function () { return window.Beamer.ready(); });
    V.boardBusy(true);
    U.toast(ask.video ? 'Дивлюся ролик і перевіряю розвʼязання — кілька хвилин' : 'Читаю й перевіряю розвʼязання — хвилину-дві');
    return Promise.all([
      done[key] || read(ask, ready),
      ready
    ]).then(function (r) {
      return draw(r[0]).then(function (sheets) {
        done[key] = r[0];
        window.Study.auto(ask);
        var now = V.boardEngine();
        if (!now || V.boardCurrent().id !== board) { U.toast('Аркуш готовий: поверніться на ту дошку й натисніть ще раз — зʼявиться одразу', 'ok'); return; }
        delete done[key];                                  // натиснуть ще раз — отже, цей не влаштував: читаємо наново
        place(now, sheets, now.slide === slide ? near : null, function () { return now.slide === slide && [now.cam.x, now.cam.y, now.scale].join() === view; });
      });
    }).catch(V.readFailed).then(function () { V.boardBusy(false); });
  };

  V.boardActions['board-sheet'] = function () { M.fromSelection(); };
  V.boardActions['board-sheet-open'] = function () { M.open(); };
  window.SheetMaker = M;
})();
