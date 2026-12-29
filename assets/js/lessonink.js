/* Що було на дошці саме на цьому уроці.

   Дошка в учня одна на всі уроки, і де чий шматок — ніде не записано. Але
   номер кожного обʼєкта починається з миті, коли його намалювали (U.uid),
   тож написане на уроці видно з самих номерів — і для давніх уроків теж.

   Написане на одному уроці розкидане на десяток екранів. picture() збирає
   його в одну картинку: шматки в порядку, як писали, кожен так, щоб
   читалось. Її бачить репетитор («Що проходили?») і — лише коли він сам
   натиснув «Вгадати за дошкою» — розпізнавач (server/src/latex.ts, режим topics).

   Перевірки: tools/lessonink-test.js. */

(function () {
  'use strict';

  var U = window.U, S = window.S, V = window.V, MAP = window.MATH_MAP;
  var I = {};
  var BEFORE = 10 * 60000, AFTER = 15 * 60000;     // готувались перед уроком і дописували після
  var COL = 800, ROW = 500, MAX = 6;               // клітинка картинки, px; скільки їх
  var READ = 16;                                   // звичайний штрих такої висоти ще читається, px
  var PHOTO = 25;                                  // умова знімком важить, як стільки штрихів

  /** Коли намалювали обʼєкт; 0 — з номера не видно. */
  I.at = function (id) {
    var m = /_([0-9a-z]{8})[0-9a-z]{2,}$/.exec(id || '');
    return m ? parseInt(m[1], 36) : 0;
  };

  /** Написане на цьому уроці: [{ slide, items }] по слайдах дошки учня. */
  I.drawn = function (lesson) {
    var b = S.getBoard(S.boardOf(lesson.id)), start = U.toDate(lesson.date).getTime();
    var from = start - BEFORE, to = start + (lesson.duration || 60) * 60000 + AFTER;
    return (b ? b.slides : []).map(function (s) {
      return { slide: s, items: (s.items || []).filter(function (it) { var t = I.at(it.id); return t >= from && t <= to; }) };
    }).filter(function (x) { return x.items.length; });
  };

  function union(a, b) {
    return { x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1), x2: Math.max(a.x2, b.x2), y2: Math.max(a.y2, b.y2) };
  }

  /** Розкласти написане на шматки не більші за w × h: [{ box, n — вага }] у порядку, як писали. */
  I.pieces = function (items, boxOf, w, h) {
    var out = [];
    items.forEach(function (it) {
      var b = boxOf(it);
      if (!b) return;
      var weight = it.t === 'i' ? PHOTO : 1;
      for (var i = out.length - 1; i >= 0; i--) {
        var u = union(out[i].box, b);
        if (u.x2 - u.x1 <= w && u.y2 - u.y1 <= h) { out[i].box = u; out[i].n += weight; return; }
      }
      out.push({ box: b, n: weight });
    });
    return out;
  };

  /** На скільки можна зменшити, щоб звичайний штрих ще читався. */
  function readScale(items, boxOf) {
    var hs = items.filter(function (it) { return it.t === 'p'; }).map(function (it) { var b = boxOf(it); return b.y2 - b.y1; }).sort(function (a, b) { return a - b; });
    return U.clamp(READ / (hs[hs.length >> 1] || READ), 0.05, 1);
  }

  /** Усе, що видно в цьому шматку: умову могли покласти й раніше за урок. */
  function seenIn(items, b, boxOf) {
    return items.filter(function (it) {
      var q = boxOf(it);
      return q && q.x2 >= b.x1 && q.x1 <= b.x2 && q.y2 >= b.y1 && q.y1 <= b.y2;
    });
  }

  function drawPiece(ctx, p, x, y, w, h) {
    var B = window.Board, b = p.box, pad = 0.04, k = Math.min(w * (1 - pad) / (b.x2 - b.x1 || 1), h * (1 - pad) / (b.y2 - b.y1 || 1), 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(k, k);
    ctx.translate(-(b.x1 + b.x2) / 2, -(b.y1 + b.y2) / 2);
    B.setDrawScope(p.slide.items);
    p.seen.forEach(function (it) { B.drawItem(ctx, it, k); });
    ctx.restore();
    ctx.strokeStyle = '#D9D6F5'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  /** Картинка написаного на уроці. null — на цьому уроці на дошці нічого не писали. */
  I.picture = function (lesson) {
    var drawn = I.drawn(lesson);
    if (!drawn.length) return Promise.resolve(null);
    return window.App.need('board').then(function () {
      var B = window.Board, all = [];
      B.imageSource = B.imageSource || V.boardImages;
      drawn.forEach(function (d) {
        B.setDrawScope(d.slide.items);
        var z = readScale(d.items, B.itemBounds);
        I.pieces(d.items, B.itemBounds, COL / z, ROW / z).forEach(function (p) {
          p.slide = d.slide;
          p.seen = seenIn(d.slide.items, p.box, B.itemBounds);
          all.push(p);
        });
      });
      var least = all.map(function (p) { return p.n; }).sort(function (a, b) { return b - a; })[MAX - 1] || 0;
      var show = all.filter(function (p) { return p.n >= least; }).slice(0, MAX);
      return B.preloadImages(show.map(function (p) { return { items: p.seen }; })).then(function () {
        var cols = show.length > 1 ? 2 : 1, cv = document.createElement('canvas'), ctx = cv.getContext('2d');
        cv.width = cols * COL;
        cv.height = Math.ceil(show.length / cols) * ROW;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        show.forEach(function (p, i) { drawPiece(ctx, p, (i % cols) * COL, Math.floor(i / cols) * ROW, COL, ROW); });
        return cv;
      });
    });
  };

  /**
   * Які теми карти видно на цій картинці: обіцянка з їхніми id, головна перша;
   * порожньо — не зрозуміло. Картинка йде розпізнавачеві на сервер, імені
   * учня в запиті немає — лише клас.
   */
  I.guess = function (lesson, canvas) {
    var st = S.get('students', lesson.studentId);
    return V.readBoard({
      mode: 'topics', image: canvas.toDataURL('image/png').split(',')[1], grade: st.grade,
      topics: MAP.topics.map(function (t) { return t.id + ' — ' + t.name; }).join('\n')
    }).then(function (r) { return r.topics; });
  };

  window.LessonInk = I;
})();
