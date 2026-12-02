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

  window.PdfView = V;
  if (typeof document === 'undefined' || !document.getElementById('pv-pages')) return;

  /* ============ Сама сторінка ============ */

  var q = V.parseHash(location.hash);
  var name = q.n || 'PDF';
  var box = document.getElementById('pv-pages');
  var elName = document.getElementById('pv-name');
  var elPage = document.getElementById('pv-page');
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
    elPage.textContent = n + ' / ' + pages.length;
  }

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
  }).catch(function (e) {
    say(e && e.message === 'local-missing'
      ? 'Цього файлу немає на цьому пристрої. Закрийте вкладку й відкрийте його ще раз — тоді він прийде з сервера.'
      : e && e.name === 'PasswordException' ? 'Файл захищений паролем.'
      : 'Не вдалося відкрити файл як PDF.');
  });
})();
