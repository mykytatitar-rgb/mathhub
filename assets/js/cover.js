/* ============================================================
   Вектор — «Просування»: обкладинка відео.
   ============================================================

   Мова — як у діаграмах кабінету: жовте, чорне, біле, прямі кути, чорні лінії. Жовте — назва, чорне — формула,
   біле — тіло. У стрічці YouTube картинка заввишки пів сантиметра, тож літери найбільші, які влазять.

   plan(v, formula) — що на обкладинці: { form, tag, head, tex, solid }; paint(canvas, plan) — намалювати.
   v — відео з db.promo: cov — свій напис, cf — своя формула, solid — тіло; порожнє береться з назви й бази формул. */
(function () {
  'use strict';

  var C = {}, INK = '#17163A', YELLOW = '#F7EE00', WHITE = '#FFFFFF';      // ті самі, що --ink і --signal
  /* Кадр і як його поділено: y — де починається формула, x чи y2 — де тіло; pad — поля, tag — кегль мітки */
  var FORMS = {
    long:  { w: 1280, h: 720,  pad: 56, tag: 36, math: 220, side: 520 },
    short: { w: 1080, h: 1920, pad: 72, tag: 50, math: 300, side: 760 }
  };
  var TOP = 200, LOW = 40, READ = 44;                      // найбільший і найменший кегль назви; дрібнішу формулу вже не прочитати
  C.SOLIDS = [['cube', 'Куб'], ['pyr4', 'Піраміда'], ['prism3', 'Призма'], ['cyl', 'Циліндр'], ['cone', 'Конус'], ['sphere', 'Куля'], ['no', 'Без тіла']];
  var STEMS = [['pyr4', /пірамід/i], ['prism3', /призм/i], ['cyl', /циліндр/i], ['cone', /конус/i], ['sphere', /(^|[^а-яіїєґ])кул|сфер/i]];

  C.plan = function (v, formula) {
    var s = MathFmt.plain(v.cov || v.t || ''), m = /^(?:([^:]{2,24}):\s+)?(.*)$/.exec(s);
    return {
      form: FORMS[v.form] ? v.form : 'long', tag: m[1] || '', head: m[2].charAt(0).toUpperCase() + m[2].slice(1),
      tex: (v.cf || formula || '').split(/[,;]?\s*\\q?quad/)[0].trim(), solid: v.solid || named(s)
    };
  };
  /** Тіло, про яке мова; названо кілька — перше; жодного — куб. */
  function named(s) {
    var found = STEMS.filter(function (x) { return x[1].test(s); }).sort(function (a, b) { return s.search(a[1]) - s.search(b[1]); })[0];
    return found ? found[0] : 'cube';
  }

  /** Формула картинкою: { img, w, h } в em; null — немає, MathJax її не зрозумів чи немає звʼязку. */
  function formula(tex) {
    if (!tex) return Promise.resolve(null);
    return TexInk.svg(tex).then(function (s) {
      var b = s && /viewBox="([^"]+)"/.exec(s)[1].split(' ').map(Number);
      return b ? picture(s.replace(/^<svg /, '<svg xmlns="http://www.w3.org/2000/svg" width="' + b[2] / 10 + '" height="' + b[3] / 10 + '" ').replace(/currentColor/g, WHITE).replace('stroke-width="0"', 'stroke-width="24"'))
        .then(function (img) { return { img: img, w: b[2] / 1000, h: b[3] / 1000 }; }) : null;
    }).catch(function () { return null; });
  }
  function picture(svg) {
    return new Promise(function (yes, no) {
      var img = new Image();
      img.onload = function () { yes(img); };
      img.onerror = no;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  /** Намалювати план p. Обіцянка — бо шрифт і формула ще в дорозі; новіший виклик старішого не чекає. */
  C.paint = function (canvas, p) {
    var turn = canvas.turn = (canvas.turn || 0) + 1, font = document.fonts && document.fonts.load ? document.fonts.load('800 90px Manrope', 'Я').catch(function () {}) : null;
    return Promise.all([formula(p.tex), font]).then(function (r) {
      if (canvas.turn === turn) draw(canvas, p, r[0]);
    });
  };

  function draw(canvas, p, f) {
    var F = FORMS[p.form], g, right = F.w, low = F.h, side = p.solid === 'no' ? 0 : F.side;      // right, low — край назви й формули
    if (F.h > F.w) low -= side; else right -= side;
    var em = f ? Math.min((right - 2 * F.pad) / f.w, (F.math - 56) / f.h, F.math * 0.55) : 0, split = em >= READ ? low - F.math : low;
    canvas.width = F.w; canvas.height = F.h;
    g = canvas.getContext('2d');
    block(g, YELLOW, 0, 0, right, split);
    if (split < low) {
      block(g, INK, 0, split, right, F.math);
      g.drawImage(f.img, F.pad, split + (F.math - f.h * em) / 2, f.w * em, f.h * em);
    }
    if (right < F.w) { block(g, INK, right, 0, 8, F.h); body(g, p.solid, [right + 8, 0, F.w, F.h], F.pad); }
    if (low < F.h) { block(g, INK, 0, low, F.w, 8); body(g, p.solid, [0, low + 8, F.w, F.h], F.pad); }
    words(g, p, F, right - 2 * F.pad, split);
  }
  function block(g, color, x, y, w, h) { g.fillStyle = color; g.fillRect(x, y, w, h); }

  /** Мітка й назва: назва — найбільшими літерами, які влазять у w і до низу low. */
  function words(g, p, F, w, low) {
    var y = F.pad, size = TOP, lines;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (p.tag) {
      g.font = '750 ' + F.tag + 'px Manrope, "Segoe UI", sans-serif';
      block(g, INK, F.pad, y, g.measureText(p.tag).width + F.tag, F.tag * 1.7);
      g.fillStyle = YELLOW;
      g.fillText(p.tag, F.pad + F.tag / 2, y + F.tag * 1.2);
      y += F.tag * 2.4;
    }
    do {
      g.font = '800 ' + size + 'px Manrope, "Segoe UI", sans-serif';
      lines = wrap(g, p.head, w);
      size -= 2;
    } while (size > LOW && (!lines || lines.length * size * 1.08 > low - y - F.pad * 0.6));
    g.fillStyle = INK;
    (lines || [p.head]).forEach(function (s, i) { if (s) g.fillText(s, F.pad, y + (size + 2) * (0.82 + 1.08 * i)); });
  }
  /** Слова рядками не ширшими за w; null — одне слово вже ширше. */
  function wrap(g, s, w) {
    var out = [''];
    s.split(' ').forEach(function (word) {
      var last = out[out.length - 1], next = last ? last + ' ' + word : word;
      if (g.measureText(next).width <= w) out[out.length - 1] = next; else out.push(word);
    });
    return out.some(function (l) { return g.measureText(l).width > w; }) ? null : out;
  }

  var PITCH = 24;
  /** Тіло чорними лініями; одна грань жовта — верхня основа, а немає її — найбільша з видимих. */
  function body(g, kind, box, pad) {
    var K = Solids.KINDS[kind], yaw = K.yaw0 || 0, a = [box[0] + pad, box[1] + pad, box[2] - pad, box[3] - pad];
    var fr = Board.solidFrame({ t: 's', k: kind, yaw: yaw, pitch: PITCH, a: a });
    block(g, WHITE, box[0], box[1], box[2] - box[0], box[3] - box[1]);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = YELLOW;
    g.beginPath();
    bright(kind, yaw * Math.PI / 180, PITCH * Math.PI / 180).map(fr.fit.toBoard).forEach(function (q, i) { if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
    g.closePath();
    g.fill();
    g.strokeStyle = INK;
    lines(g, fr.hidden, 4, [14, 14]);
    lines(g, fr.visible, 9, []);
  }
  /** Жовта грань в умовних одиницях. Конус — від вершини S до передньої половини основи, куля — уся. */
  function bright(kind, yaw, pitch) {
    if (kind === 'sphere') return ring(2 * Math.PI, 0, 1);
    if (kind === 'cone') return [[0, -1.15]].concat(ring(Math.PI, 1, Math.sin(pitch)));
    var faces = Unfold.at(kind, 0, yaw, pitch).faces, ends = faces.filter(function (f) { return f.base; }), from = Math.sign(area(ends[0].pts));      // низ повернуто від нас: у видимих граней обхід протилежний
    if (ends.length > 1) return ends[1].pts;
    return faces.filter(function (f) { return !f.base; }).sort(function (a, b) { return (area(a.pts) - area(b.pts)) * from; })[0].pts;
  }
  /** Еліпс завширшки 2 довкола (0; y), заввишки 2ry — до кута to. */
  function ring(to, y, ry) {
    for (var out = [], i = 0; i <= 48; i++) out.push([Math.cos(to * i / 48), y + ry * Math.sin(to * i / 48)]);
    return out;
  }
  function area(p) { return p.reduce(function (s, a, i) { var b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0); }
  function lines(g, list, width, dash) {
    g.lineWidth = width; g.setLineDash(dash);
    g.beginPath();
    list.forEach(function (e) { g.moveTo(e[0], e[1]); g.lineTo(e[2], e[3]); });
    g.stroke();
  }

  window.Cover = C;
})();
