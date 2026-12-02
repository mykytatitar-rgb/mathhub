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

   Адреса: pdfview.html#k=<ключ>&n=<назва> — після «#», тож назва файлу
   нікуди не надсилається. */

(function () {
  'use strict';

  var V = {};

  V.hash = function (key, name) {
    return '#k=' + encodeURIComponent(key || '') + '&n=' + encodeURIComponent(name || '');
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

  /* Зміст із самого PDF (закладки), якщо він там є: у підручнику на
     575 сторінок так швидше, ніж згадувати номер. */
  function buildToc() {
    doc.getOutline().then(function (outline) {
      if (!outline || !outline.length) return;
      function list(items, depth) {
        var ul = document.createElement('ul');
        items.forEach(function (it) {
          var li = document.createElement('li');
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = it.title || '—';
          b.style.paddingLeft = (10 + depth * 14) + 'px';
          b.addEventListener('click', function () {
            var dest = it.dest;
            (typeof dest === 'string' ? doc.getDestination(dest) : Promise.resolve(dest))
              .then(function (d) { return d && d[0] != null ? doc.getPageIndex(d[0]) : null; })
              .then(function (i) {
                if (i == null) return;
                goTo(i + 1);
                if (window.innerWidth < 900) elToc.hidden = true;
              }, function () {});
          });
          li.appendChild(b);
          if (it.items && it.items.length && depth < 3) li.appendChild(list(it.items, depth + 1));
          ul.appendChild(li);
        });
        return ul;
      }
      elToc.appendChild(list(outline, 0));
      elTocBtn.hidden = false;
    }, function () {});
  }
  elTocBtn.addEventListener('click', function () { elToc.hidden = !elToc.hidden; });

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
    return b.arrayBuffer();
  }).then(function (data) {
    return pdfjsLib.getDocument({ data: data, isEvalSupported: false }).promise;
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
    watch();
    buildToc();
  }).catch(function (e) {
    say(e && e.message === 'local-missing'
      ? 'Цього файлу немає на цьому пристрої. Закрийте вкладку й відкрийте його ще раз — тоді він прийде з сервера.'
      : e && e.name === 'PasswordException' ? 'Файл захищений паролем.'
      : 'Не вдалося відкрити файл як PDF.');
  });
})();
