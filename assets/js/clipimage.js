/* Копія з дошки — картинкою в буфері системи: її вставляють в іншу вкладку, Telegram чи Word.

   23.12.26: «хочу мати змогу зробити копі імедж, щоб вставити в якусь іншу вкладку у браузері і не тільки».

   Буфер у компʼютера один на всіх. Тож коли на дошку вставляють картинку, спершу питаємо, чи не та це сама,
   яку звідси щойно взяли: тоді вставляємо самі обʼєкти — їх можна правити, — а не їхній знімок. */
(function () {
  'use strict';

  var C = {}, SMALL = 16;
  var last = null;              // відбиток картинки, яку поклали останньою
  var way = null;               // картинка ще в дорозі до буфера: { print }

  /* PNG у буфері браузер перепаковує, а пікселі лишаються ті самі: розмір і зменшений вигляд. */
  function printOf(img) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = SMALL;
    var g = cv.getContext('2d');
    g.drawImage(img, 0, 0, SMALL, SMALL);
    return { w: img.width, h: img.height, px: g.getImageData(0, 0, SMALL, SMALL).data };
  }

  function alike(a, b) {
    if (a.w !== b.w || a.h !== b.h) return false;
    for (var i = 0, off = 0; i < a.px.length; i++) off += Math.abs(a.px[i] - b.px[i]);
    return off <= a.px.length * 2;
  }

  function toPng(cv) {
    return new Promise(function (yes, no) {
      cv.toBlob(function (blob) { if (blob) yes(blob); else no(new Error('картинка завелика')); }, 'image/png');
    });
  }

  /**
   * Покласти в буфер картинку: draw() → полотно або обіцянка полотна. Відповідь — чи вдалося.
   * Кличемо одразу з дотику чи клавіші, не чекаючи полотна: за мить браузер уже не дозволить.
   */
  C.put = function (draw) {
    if (!window.ClipboardItem || !navigator.clipboard) return Promise.resolve(false);
    var mine = way = {};
    var png = Promise.resolve().then(draw).then(function (cv) { mine.print = printOf(cv); return toPng(cv); });
    function arrived(ok) {
      if (way !== mine) return ok;              // тим часом скопіювали ще щось
      way = null;
      last = mine.print;
      return ok;
    }
    png.catch(function () {});                  // про невдачу скаже сам буфер
    return navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      .then(function () { return arrived(true); }, function () { return arrived(false); });
  };

  /** Чи вставляють те, що звідси скопіювали. */
  C.mine = function (file) {
    var ours = last;
    if (way || !ours) return Promise.resolve(!!way);
    return createImageBitmap(file).then(function (img) { return alike(printOf(img), ours); }, function () { return false; });
  };

  window.ClipImage = C;
})();
