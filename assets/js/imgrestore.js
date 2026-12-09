/* Картинки з резервної копії — лише картинки, база не міняється.

   Повна копія (S.exportBundle) — це JSON бази з розділом _images
   { "img_…": "data:…;base64,…" }. «Відновити з копії» замінює всю базу,
   а коли пропали тільки картинки, це повернуло б і старі уроки, і старі
   оплати. Тут — інше: з копії беруться лише ті картинки, яких у цьому
   браузері немає, а дошкам вони потрібні. Наявні не перезаписуються.

   Файл читається шматками: копія буває на сотні мегабайт, і прочитана
   цілим рядком вона уклала б вкладку. У памʼяті щоразу лише одна картинка. */

(function () {
  'use strict';

  var CHUNK = 4 * 1048576;
  var START = /"(img_[a-z0-9]+)":\s*"(data:)/;

  /**
   * blob — файл копії. opts.want — ключі, які потрібні дошкам.
   * → { found: картинок у копії, added: дописано, had: уже були тут }
   */
  function fromBackup(blob, opts) {
    opts = opts || {};
    var IS = window.ImgStore;
    var chunk = opts.chunk || CHUNK;
    var want = {};
    (opts.want || []).forEach(function (k) { want[k] = 1; });
    var res = { found: 0, added: 0, had: 0 };

    return IS.keys().then(function (keys) {
      var have = {};
      (keys || []).forEach(function (k) { have[k] = 1; });
      var pos = 0, buf = '';

      // одна картинка з буфера: true — знайдено й оброблено, false — треба ще шматок
      function one() {
        var m = START.exec(buf);
        if (!m) { buf = buf.slice(-80); return Promise.resolve(false); }   // хвіст — на випадок розрізаного ключа
        var from = m.index + m[0].length - 5;                               // з "data:"
        var end = buf.indexOf('"', from);
        if (end < 0) { buf = buf.slice(m.index); return Promise.resolve(false); }
        var key = m[1], url = buf.slice(from, end);
        buf = buf.slice(end + 1);
        res.found++;
        if (have[key]) { if (want[key]) res.had++; return Promise.resolve(true); }
        if (!want[key]) return Promise.resolve(true);
        return IS.fromDataURL(url).then(function (b) { return IS.put(key, b); }).then(function () {
          have[key] = 1;
          res.added++;
          return true;
        });
      }

      function drain() { return one().then(function (more) { return more ? drain() : null; }); }

      function next() {
        if (pos >= blob.size) return drain().then(function () { return res; });
        var part = blob.slice(pos, pos + chunk);
        pos += chunk;
        return part.text().then(function (t) { buf += t; return drain(); }).then(next);
      }
      return next();
    });
  }

  window.ImgRestore = { fromBackup: fromBackup };
})();
