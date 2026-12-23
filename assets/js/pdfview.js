/* Переглядач PDF матеріалів — з копії на цьому пристрої.

   Файл матеріалу лежить у браузері (IndexedDB, ImgStore) і, окремо, на
   сервері — для учня й інших пристроїв. Досі кабінет відкривав його
   завжди з сервера: правила захисту кабінету не дають браузеру показати
   PDF із локальної копії. А кожне відкриття 8-мегабайтного файлу —
   8 МБ із квоти Supabase (Egress), і це повторюється на кожному уроці.

   Тут PDF малює pdf.js (уже є в проєкті для вставки PDF на дошку) прямо
   з копії: без сервера, без мережі. Сторінки малюються лише ті, що біля
   екрана, а далекі прибираються — інакше 65 сторінок на ретина-екрані —
   це понад гігабайт пам'яті.

   Адреса: pdfview.html#k=<ключ>&n=<назва>[&p=<сторінка PDF>] — після «#»,
   тож назва файлу нікуди не надсилається. */

(function () {
  'use strict';

  var V = {};

  V.hash = function (key, name, page) {
    return '#k=' + encodeURIComponent(key || '') + '&n=' + encodeURIComponent(name || '') + (page ? '&p=' + page : '');
  };

  V.parseHash = function (h) {
    var o = {};
    String(h || '').replace(/^#/, '').split('&').forEach(function (p) {
      var i = p.indexOf('=');
      if (i > 0) o[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1));
    });
    return o;
  };

  var MIN = 0.25, MAX = 4;

  /** Сторінка на ширину вікна з полями, але не більше ×1.5. */
  V.fitScale = function (pageW, viewW) {
    return Math.max(MIN, Math.min(1.5, (viewW - 32) / pageW));
  };

  V.zoomStep = function (z, dir) {
    return Math.max(MIN, Math.min(MAX, dir > 0 ? z * 1.2 : z / 1.2));
  };

  /** Що вписали в поле сторінки → номер у межах 1…n, або null. */
  V.pageOf = function (text, n) {
    var m = /^\s*(\d+)\s*$/.exec(String(text || ''));
    if (!m) return null;
    return Math.max(1, Math.min(n, Number(m[1])));
  };

  /* ---- Зміст із тексту, коли закладок у PDF немає ----
     У шкільному підручнику назва параграфа й пункту стоїть угорі кожної
     сторінки (колонтитул), а вправи «24. …» — по разу. Тож пункт — це
     рядок «N. Назва», що повторюється на кількох сторінках, а параграф —
     «§ N», «Розділ N», «Chapter N» навіть один раз. Сторінка «Зміст», де
     заголовків багато разом, не рахується — інакше все вказувало б на неї. */

  var TOP = /^(§|Розділ|РОЗДІЛ|Глава|ГЛАВА|Тема|ТЕМА|Частина|ЧАСТИНА|Chapter|CHAPTER|Unit|UNIT)\s*(\d+)(?!\d)/;
  var ITEM = /^(\d{1,3})\.\s*[A-ZА-ЯІЇЄҐ’'«]/;
  var CONTENTS_PAGE = 4;     // стільки різних заголовків на сторінці — це «Зміст»

  /* pdf.js дописує номер сторінки в рядок колонтитула — «…змінною6»,
     «8 § 1. …». Без цього кожен колонтитул був би іншим. Номер знімаємо,
     лише якщо від заголовка лишається назва («§ 1» і «Chapter 2» — ні). */
  function unpaged(s) {
    var t = s.replace(/^\d{1,4} (?=\S)/, '');
    if (t !== s && (TOP.test(t) || ITEM.test(t))) s = t;
    t = s.replace(/ ?\d{1,4}$/, '');
    var m = TOP.exec(t) || ITEM.exec(t);
    return m && /\p{L}/u.test(t.slice(m[0].length)) ? t : s;
  }

  function headingOf(line) {
    var s = unpaged(String(line || '').replace(/\s+/g, ' ').trim());
    if (s.length > 140 || /[:?]$/.test(s)) return null;   // «Обчисліть:», питання
    var m = TOP.exec(s);
    if (m) return { text: s, level: 0, num: Number(m[2]) };
    m = ITEM.exec(s);
    if (m) return { text: s, level: 1, num: Number(m[1]) };
    return null;
  }

  function bare(s) { return s.replace(/\.$/, ''); }

  /** Найдовша зростаюча послідовність номерів — індекси, що лишаються. */
  function rising(nums) {
    var len = [], prev = [], best = -1;
    for (var i = 0; i < nums.length; i++) {
      len[i] = 1; prev[i] = -1;
      for (var j = 0; j < i; j++) if (nums[j] < nums[i] && len[j] + 1 > len[i]) { len[i] = len[j] + 1; prev[i] = j; }
      if (best < 0 || len[i] > len[best]) best = i;
    }
    var keep = {};
    for (var k = best; k >= 0; k = prev[k]) keep[k] = true;
    return keep;
  }

  /** pages[i] — рядки сторінки i+1 → [{title, page, level}] за порядком. */
  V.headings = function (pages) {
    var groups = [];             // {text, level, num, pages:{}, count}
    var byText = {};
    (pages || []).forEach(function (lines, i) {
      var found = [], seen = {};
      (lines || []).forEach(function (l) {
        var h = headingOf(l);
        if (h && !seen[h.text]) { seen[h.text] = true; found.push(h); }
      });
      if (found.length >= CONTENTS_PAGE) return;
      found.forEach(function (h) {
        var g = byText[h.text];
        if (!g) { g = byText[h.text] = { text: h.text, level: h.level, num: h.num, pages: {} }; groups.push(g); }
        g.pages[i + 1] = true;
      });
    });
    groups.forEach(function (g) { g.list = Object.keys(g.pages).map(Number); g.count = g.list.length; });
    // «§ 1» на титулі й «§ 1. Алгебраїчні вирази» в колонтитулах, перенесений
    // рядок — це той самий заголовок: зливаємо в найчастіший варіант
    groups.forEach(function (a) {
      groups.forEach(function (b) {
        if (a === b || a.into || b.into || a.level !== b.level || a.num !== b.num) return;
        if (bare(b.text).indexOf(bare(a.text)) !== 0) return;
        var main = b.count > a.count || (b.count === a.count && b.text.length >= a.text.length) ? b : a;
        var other = main === a ? b : a;
        other.into = main;
        other.list.forEach(function (p) { main.pages[p] = true; });
        main.list = Object.keys(main.pages).map(Number); main.count = main.list.length;
      });
    });
    var out = groups.filter(function (g) { return !g.into && (g.level === 0 || g.count >= 2); })
      .map(function (g) { return { title: g.text, page: Math.min.apply(null, g.list), level: g.level, num: g.num }; })
      .sort(function (a, b) { return a.page - b.page || a.level - b.level; });
    // пункти всередині параграфа йдуть по зростанню — випадкові збіги геть
    var res = [], seg = [];
    function flush() {
      var keep = rising(seg.map(function (h) { return h.num; }));
      seg.forEach(function (h, i) { if (keep[i]) res.push(h); });
      seg = [];
    }
    out.forEach(function (h) { if (h.level === 0) { flush(); res.push(h); } else seg.push(h); });
    flush();
    return res.map(function (h) { return { title: h.title, page: h.page, level: h.level }; });
  };

  /** Текст сторінки з pdf.js (getTextContent) → рядки. Шматки на одній
      висоті — один рядок; між шматками з проміжком — пробіл, інакше номер
      сторінки зліва зливався з номером пункту: «171» + «19.» = «17119.». */
  V.linesOf = function (tc) {
    var lines = [], cur = '', y = null, end = null;
    (tc && tc.items || []).forEach(function (it) {
      if (typeof it.str !== 'string') return;
      var t = it.transform || [], iy = t[5] != null ? Math.round(t[5]) : y;
      if (cur && y != null && iy != null && Math.abs(iy - y) > 2) { lines.push(cur); cur = ''; end = null; }
      if (cur && end != null && Math.abs(t[4] - end) > 1 && !/\s$/.test(cur) && !/^\s/.test(it.str)) cur += ' ';
      cur += it.str;
      if (it.str) { y = iy; end = t[4] + (it.width || 0); }
      if (it.hasEOL) { if (cur) lines.push(cur); cur = ''; y = null; end = null; }
    });
    if (cur) lines.push(cur);
    return lines;
  };

  /* ---- Свої закладки: для сканів, де тексту немає ---- */

  V.addMark = function (list, page, title) {
    var t = String(title || '').replace(/\s+/g, ' ').trim() || 'Сторінка ' + page;
    return (list || []).filter(function (m) { return m.p !== page; })
      .concat([{ p: page, t: t }])
      .sort(function (a, b) { return a.p - b.p; });
  };

  V.removeMark = function (list, page) {
    return (list || []).filter(function (m) { return m.p !== page; });
  };

  window.PdfView = V;
  if (typeof document === 'undefined' || !document.getElementById('pv-pages')) return;

  /* ============ Сама сторінка ============ */

  var q = V.parseHash(location.hash);
  var name = q.n || 'PDF';
  var box = document.getElementById('pv-pages');
  var elName = document.getElementById('pv-name');
  var elNum = document.getElementById('pv-num');
  var elTotal = document.getElementById('pv-total');
  var elTocBtn = document.getElementById('pv-toc');
  var elToc = document.getElementById('pv-tocbox');
  var elZoom = document.getElementById('pv-zoom');
  document.title = name;
  elName.textContent = name;

  var doc = null, blob = null, base = null, zoom = 1;
  var pages = [];              // {n, el, canvas, task, w, h}
  var observer = null;
  var elAdd = null;            // кнопка «+ Закладка на сторінці N» — номер іде за прокруткою

  function say(text) {
    box.innerHTML = '';
    var p = document.createElement('div');
    p.className = 'pv-msg';
    p.textContent = text;
    box.appendChild(p);
  }

  function sizeOf(pg) {
    var w = (pg.w || base.w) * zoom, h = (pg.h || base.h) * zoom;
    pg.el.style.width = Math.round(w) + 'px';
    pg.el.style.height = Math.round(h) + 'px';
  }

  function drop(pg) {
    if (pg.task) { try { pg.task.cancel(); } catch (e) {} pg.task = null; }
    if (pg.canvas) { pg.canvas.width = pg.canvas.height = 0; pg.canvas.remove(); pg.canvas = null; }
    pg.z = 0;
  }

  function draw(pg) {
    if (pg.z === zoom && (pg.canvas || pg.task)) return;
    drop(pg);
    var want = zoom;
    pg.z = want;
    doc.getPage(pg.n).then(function (page) {
      if (pg.z !== want) return;
      var vp1 = page.getViewport({ scale: 1 });
      if (!pg.w) { pg.w = vp1.width; pg.h = vp1.height; sizeOf(pg); }
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var vp = page.getViewport({ scale: want * dpr });
      var c = document.createElement('canvas');
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      // 'print' — малює без requestAnimationFrame: і у фоновій вкладці теж
      pg.task = page.render({ canvasContext: g, viewport: vp, intent: 'print' });
      return pg.task.promise.then(function () {
        pg.task = null;
        if (pg.z !== want) return;
        pg.canvas = c;
        pg.el.appendChild(c);
      });
    }).catch(function (e) {
      if (e && e.name === 'RenderingCancelledException') return;
      pg.z = 0;
      console.warn('Сторінка ' + pg.n + ' не намалювалась:', e);
    });
  }

  function watch() {
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(function (list) {
      list.forEach(function (en) {
        var pg = pages[Number(en.target.getAttribute('data-n')) - 1];
        if (en.isIntersecting) draw(pg); else drop(pg);
      });
    }, { rootMargin: '1200px 0px' });
    pages.forEach(function (pg) { observer.observe(pg.el); });
  }

  function setZoom(z) {
    // та сама точка документа лишається на місці
    var mid = (window.scrollY + innerHeight / 2) / Math.max(1, document.body.scrollHeight);
    zoom = z;
    elZoom.textContent = Math.round(zoom * 100) + '%';
    pages.forEach(function (pg) { drop(pg); sizeOf(pg); });
    window.scrollTo(0, mid * document.body.scrollHeight - innerHeight / 2);
    watch();
  }

  function current() {
    var y = window.scrollY + innerHeight / 3, n = 1;
    for (var i = 0; i < pages.length; i++) { if (pages[i].el.offsetTop <= y) n = i + 1; else break; }
    if (document.activeElement !== elNum) elNum.value = String(n);
    elTotal.textContent = String(pages.length);
    if (elAdd) elAdd.textContent = '+ Закладка на сторінці ' + n;
  }

  /* Перейти на сторінку: вписали номер у полі зверху (Enter) або
     натиснули пункт змісту. */
  function goTo(n) {
    var pg = pages[n - 1];
    if (!pg) return;
    var bar = document.querySelector('.pv-bar');
    window.scrollTo(0, pg.el.offsetTop - (bar ? bar.offsetHeight : 0) - 8);
    elNum.value = String(n);
  }

  elNum.addEventListener('focus', function () { elNum.select(); });
  elNum.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      var n = V.pageOf(elNum.value, pages.length);
      if (n) goTo(n);
      elNum.blur();
    } else if (e.key === 'Escape') { elNum.blur(); current(); }
  });
  elNum.addEventListener('blur', function () { setTimeout(current, 0); });

  /* Зміст — у кожній книжці, з трьох джерел:
     1) закладки, вбудовані в PDF (як у Haese);
     2) якщо їх немає — заголовки з тексту сторінок (V.headings), зібрані
        у фоні після відкриття;
     3) скан без тексту — свої закладки, на цьому пристрої.
     Свої закладки є завжди, під змістом. */
  var outline = null;          // закладки PDF
  var auto = null;             // [{title,page,level}] із тексту, null — ще збираємо
  var scanned = 0, noText = false;
  var elMain = document.createElement('div');
  var elMarks = document.createElement('div');
  elToc.appendChild(elMain);
  elToc.appendChild(elMarks);

  function pick(page) {
    goTo(page);
    if (window.innerWidth < 900) elToc.hidden = true;
  }

  function item(title, depth, onClick) {
    var li = document.createElement('li');
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = title || '—';
    b.style.paddingLeft = (14 + depth * 14) + 'px';
    b.addEventListener('click', onClick);
    li.appendChild(b);
    return li;
  }

  function note(text) {
    var p = document.createElement('p');
    p.className = 'pv-tocnote';
    p.textContent = text;
    return p;
  }

  function outlineList(items, depth) {
    var ul = document.createElement('ul');
    items.forEach(function (it) {
      var li = item(it.title, depth, function () {
        var dest = it.dest;
        (typeof dest === 'string' ? doc.getDestination(dest) : Promise.resolve(dest))
          .then(function (d) { return d && d[0] != null ? doc.getPageIndex(d[0]) : null; })
          .then(function (i) { if (i != null) pick(i + 1); }, function () {});
      });
      if (it.items && it.items.length && depth < 3) li.appendChild(outlineList(it.items, depth + 1));
      ul.appendChild(li);
    });
    return ul;
  }

  function renderMain() {
    elMain.innerHTML = '';
    if (outline) { elMain.appendChild(outlineList(outline, 0)); return; }
    if (!auto) { elMain.appendChild(note('Збираю зміст зі сторінок… ' + scanned + ' / ' + pages.length)); return; }
    if (auto.length) {
      var ul = document.createElement('ul');
      auto.forEach(function (h) {
        ul.appendChild(item(h.title, h.level, function () { pick(h.page); }));
      });
      elMain.appendChild(ul);
      return;
    }
    elMain.appendChild(note(noText
      ? 'Сторінки цього файлу — картинки без тексту, тож зміст із нього не зібрати. Позначте потрібні сторінки закладками нижче.'
      : 'Заголовків у тексті не знайшлося. Позначте потрібні сторінки закладками нижче.'));
  }

  /* -- свої закладки -- */
  var MARKS = 'mathhub.pdfmarks.' + (q.k || '');
  function loadMarks() { try { return JSON.parse(localStorage.getItem(MARKS)) || []; } catch (e) { return []; } }
  function saveMarks(list) {
    try { if (list.length) localStorage.setItem(MARKS, JSON.stringify(list)); else localStorage.removeItem(MARKS); } catch (e) {}
  }

  function renderMarks() {
    var marks = loadMarks();
    elMarks.innerHTML = '';
    var h = document.createElement('div');
    h.className = 'pv-tochead';
    h.textContent = 'Мої закладки';
    elMarks.appendChild(h);
    var ul = document.createElement('ul');
    marks.forEach(function (m) {
      var li = item(m.t + ' · с. ' + m.p, 0, function () { pick(m.p); });
      li.className = 'pv-mark';
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'pv-markdel';
      x.title = 'Прибрати закладку';
      x.setAttribute('aria-label', 'Прибрати закладку');
      x.textContent = '×';
      x.addEventListener('click', function () { saveMarks(V.removeMark(loadMarks(), m.p)); renderMarks(); });
      li.appendChild(x);
      ul.appendChild(li);
    });
    elMarks.appendChild(ul);
    var add = elAdd = document.createElement('button');
    add.type = 'button';
    add.className = 'pv-markadd';
    add.textContent = '+ Закладка на сторінці ' + (Number(elNum.value) || 1);
    add.addEventListener('click', function () {
      var page = Number(elNum.value) || 1;
      var inp = document.createElement('input');
      inp.className = 'pv-markin';
      inp.placeholder = 'Назва, напр. «§ 3. Функції»';
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { saveMarks(V.addMark(loadMarks(), page, inp.value)); renderMarks(); }
        else if (e.key === 'Escape') renderMarks();
      });
      add.replaceWith(inp);
      inp.focus();
    });
    elMarks.appendChild(add);
  }

  /* По сторінці за раз, з паузами: читати книжку це не заважає. */
  function scanText() {
    var texts = [], withText = 0, n = doc.numPages;
    function next(i) {
      if (i > n) {
        noText = withText < Math.max(1, n / 10);
        auto = noText ? [] : V.headings(texts);
        renderMain();
        return;
      }
      doc.getPage(i).then(function (p) {
        return p.getTextContent().then(function (tc) {
          var lines = V.linesOf(tc);
          texts[i - 1] = lines;
          if (lines.join('').replace(/\s/g, '').length >= 30) withText++;
          p.cleanup();
        });
      }).catch(function () { texts[i - 1] = []; }).then(function () {
        scanned = i;
        if (!elToc.hidden && (i % 10 === 0)) renderMain();
        setTimeout(function () { next(i + 1); }, 0);
      });
    }
    next(1);
  }

  function buildToc() {
    elTocBtn.hidden = false;
    doc.getOutline().then(function (o) { return o; }, function () { return null; }).then(function (o) {
      if (o && o.length) outline = o;
      else setTimeout(scanText, 800);
      renderMain();
      renderMarks();
    });
  }
  elTocBtn.addEventListener('click', function () {
    elToc.hidden = !elToc.hidden;
    if (!elToc.hidden) { renderMain(); renderMarks(); }
  });

  /* Поки масштаб не чіпали руками — сторінка на ширину вікна, і при
     зміні розміру теж (вкладка могла відкритися ще без ширини). */
  var manual = false;
  function fit() { return V.fitScale(base.w, document.documentElement.clientWidth || window.innerWidth); }
  var refit = null;
  window.addEventListener('resize', function () {
    if (manual || !base) return;
    clearTimeout(refit);
    refit = setTimeout(function () { var z = fit(); if (Math.abs(z - zoom) > 0.01) setZoom(z); }, 150);
  });

  document.getElementById('pv-minus').addEventListener('click', function () { manual = true; setZoom(V.zoomStep(zoom, -1)); });
  document.getElementById('pv-plus').addEventListener('click', function () { manual = true; setZoom(V.zoomStep(zoom, 1)); });
  document.getElementById('pv-save').addEventListener('click', function () {
    if (!blob) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  window.addEventListener('scroll', current, { passive: true });
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) { e.preventDefault(); manual = true; setZoom(V.zoomStep(zoom, 1)); }
    if ((e.ctrlKey || e.metaKey) && e.key === '-') { e.preventDefault(); manual = true; setZoom(V.zoomStep(zoom, -1)); }
  });

  if (!q.k || !window.ImgStore || !window.pdfjsLib) { say('Не вказано, який файл відкрити.'); return; }
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdfjs/pdf.worker.min.js';

  ImgStore.get(q.k).then(function (b) {
    if (!b) throw new Error('local-missing');
    blob = b;
    /* Шматками з диска, лише потрібні сторінки: підручник на сотні
       мегабайтів цілим у памʼять не береться. */
    var range = new pdfjsLib.PDFDataRangeTransport(b.size, null);
    range.requestDataRange = function (from, to) {
      b.slice(from, to).arrayBuffer().then(function (buf) {
        range.onDataRange(from, new Uint8Array(buf));
      });
    };
    return pdfjsLib.getDocument({ range: range, rangeChunkSize: 1048576, disableAutoFetch: true,
      disableStream: true, isEvalSupported: false }).promise;
  }).then(function (d) {
    doc = d;
    return d.getPage(1);
  }).then(function (p1) {
    var vp = p1.getViewport({ scale: 1 });
    base = { w: vp.width, h: vp.height };
    zoom = fit();
    elZoom.textContent = Math.round(zoom * 100) + '%';
    box.innerHTML = '';
    for (var n = 1; n <= doc.numPages; n++) {
      var el = document.createElement('div');
      el.className = 'pv-sheet';
      el.setAttribute('data-n', String(n));
      box.appendChild(el);
      var pg = { n: n, el: el };
      if (n === 1) { pg.w = base.w; pg.h = base.h; }
      sizeOf(pg);
      pages.push(pg);
    }
    current();
    // до watch(): першими малюються ті сторінки, які просили
    var at = V.pageOf(q.p, pages.length);
    if (at) goTo(at);
    watch();
    buildToc();
  }).catch(function (e) {
    say(e && e.message === 'local-missing'
      ? 'Цього файлу немає на цьому пристрої. Закрийте вкладку й відкрийте його ще раз — тоді він прийде з сервера.'
      : e && e.name === 'PasswordException' ? 'Файл захищений паролем.'
      : 'Не вдалося відкрити файл як PDF.');
  });
})();
