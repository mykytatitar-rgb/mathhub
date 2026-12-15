/* Копія на компʼютері: картинки дошок і щоденна копія бази.

   Чому. 09.12 у Chrome не стало 1252 з 2419 картинок дошок. 894 повернула
   резервна копія від 12.11, а додані пізніше жили лише в браузері й на
   Supabase, який заблоковано. Сховище браузера — не місце, де щось має
   жити в одному примірнику.

   Як. Тека та сама, що для файлів учнів (matfolder.js): її вибирають один
   раз, Chrome памʼятає дозвіл. У ній дві підтеки:
     «Картинки дошок» — кожна картинка файлом <ключ>.png; нові пишуться
       одразу, наявні переносяться у фоні по одній;
     «Копії бази»     — раз на день уся база, сім файлів за днями тижня.
   Не знайшовши картинки в браузері, кабінет бере її з теки й кладе назад;
   книжку бере щоразу з теки: у сховищі браузера таким не місце.

   Книжки матеріалів живуть у теці, а на сервер не йдуть (DC.booksHome).

   Порожній файл на диску — слід запису, який перервали (закрили вкладку):
   це не копія, і його переписують.

   Без дозволу на теку тут нічого не пишеться й не читається, і ніщо не
   питає посеред уроку. */
(function () {
  'use strict';

  var DC = {};
  var IMG_DIR = 'Картинки дошок';
  var DB_DIR = 'Копії бази';
  var SNAP = 'mathhub.diskSnap';            // день останньої копії бази
  var DAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота'];
  var EXT = {
    'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp',
    'image/gif': '.gif', 'image/svg+xml': '.svg', 'application/pdf': '.pdf'
  };
  var EXTS = ['.png', '.jpg', '.webp', '.gif', '.svg', '.pdf', ''];

  var IS = window.ImgStore;
  var rawGet = null, rawPut = null;         // читання й запис браузера без цієї копії
  var sweeping = null;

  function warn(fallback) {
    return function (e) {
      if (window.console) console.warn('Копія на компʼютері:', e && e.message ? e.message : e);
      return fallback;
    };
  }

  function sub(name) {
    var MF = window.MatFolder;
    if (!MF || !MF.dir) return Promise.resolve(null);
    return MF.dir().then(function (root) {
      return root ? root.getDirectoryHandle(name, { create: true }) : null;
    });
  }

  function fileName(key, blob) { return key + (EXT[blob && blob.type] || ''); }

  function write(dir, name, blob) { return window.MatFolder.write(dir, name, blob); }

  /** Файл із теки або null: немає чи порожній. */
  function fileIn(dir, name) {
    return dir.getFileHandle(name).then(function (h) { return h.getFile(); })
      .then(function (f) { return f.size ? f : null; }, function () { return null; });
  }

  /** Покласти картинку файлом у теку. true — записано, false — вже є або теки немає. */
  DC.keepImage = function (key, blob) {
    if (!blob) return Promise.resolve(false);
    return sub(IMG_DIR).then(function (dir) {
      if (!dir) return false;
      var name = fileName(key, blob);
      return fileIn(dir, name).then(function (has) {
        return has ? false : write(dir, name, blob).then(function () { return true; });
      });
    }).catch(warn(false));
  };

  /** Картинка з теки за ключем або null. */
  DC.readImage = function (key) {
    return sub(IMG_DIR).then(function (dir) {
      if (!dir) return null;
      return EXTS.reduce(function (p, ext) {
        return p.then(function (got) { return got || fileIn(dir, key + ext); });
      }, Promise.resolve(null));
    }).catch(function () { return null; });
  };

  /** Сховище браузера пише й на диск, а не знайшовши в себе — читає з диска. */
  DC.hook = function (store) {
    if (!store || store._diskCopy) return;
    rawGet = store.get; rawPut = store.put;
    store.put = function (key, blob) {
      return rawPut.call(store, key, blob).then(function (r) { DC.keepImage(key, blob); return r; });
    };
    store.get = function (key) {
      return rawGet.call(store, key).then(function (b) {
        if (b) return b;
        return DC.readImage(key).then(function (f) {
          if (!f || f.type.indexOf('image/') !== 0) return f;
          return rawPut.call(store, key, f).then(function () { return f; }, function () { return f; });
        });
      });
    };
    store._diskCopy = true;
  };

  /** Що лежить у теці: ключ → імʼя файлу. */
  function names(dir) {
    var have = {}, it = dir.keys();
    function step() {
      return it.next().then(function (r) {
        if (r.done) return have;
        have[String(r.value).replace(/\.[a-z]+$/i, '')] = r.value;
        return step();
      });
    }
    return step();
  }

  /** З цих ключів — ті, що лежать файлом у «Картинках дошок». Тека
      перелічується раз на виклик, а не на кожен ключ: їх там тисячі.
      sizes — {ключ: розмір}, коли відомо, який файл там має бути (як у
      MatFolder.present). Без теки чи дозволу — жодного (і нічого не питаємо). */
  DC.present = function (keys, sizes) {
    return sub(IMG_DIR).then(function (dir) {
      if (!dir) return [];
      return names(dir).then(function (have) {
        return Promise.all((keys || []).filter(function (k) { return have[k]; }).map(function (k) {
          var want = sizes && sizes[k];
          return fileIn(dir, have[k]).then(function (f) { return f && (want == null || f.size === want) ? k : null; });
        }));
      }).then(function (found) { return found.filter(Boolean); });
    }).catch(warn([]));
  };

  var checked = false;       // чи немає порожніх — раз за запуск: далі їм узятися нізвідки (MatFolder.write)

  /**
   * Перенести на диск усе, що вже лежить у браузері, а на диску ще немає.
   * По одній: тисячі картинок разом забрали б памʼять. Скільки перенесено.
   */
  DC.sweep = function () {
    if (sweeping) return sweeping;
    sweeping = sub(IMG_DIR).then(function (dir) {
      if (!dir || !IS) return 0;
      return names(dir).then(function (have) {
        return IS.keys().then(function (keys) {
          return (keys || []).filter(function (k) { return !have[k] || !checked; }).reduce(function (p, k) {
            return p.then(function (n) {
              return (have[k] ? fileIn(dir, have[k]) : Promise.resolve(null)).then(function (there) {
                return there ? null : (rawGet || IS.get).call(IS, k);
              }).then(function (b) {
                return b ? write(dir, fileName(k, b), b).then(function () { return n + 1; }) : n;
              }).catch(function () { return n; });
            });
          }, Promise.resolve(0));
        }).then(function (n) { checked = true; return n; });
      });
    }).catch(warn(0)).then(function (n) { sweeping = null; return n; });
    return sweeping;
  };

  /**
   * Книжки живуть на компʼютері, а не на сервері. Щойно всі файли матеріалу
   * лежать у теці, він «лише на компʼютері» (m.local): кабінет бере їх з
   * диска, а на сервер їде хіба копія, відкрита учневі. Чого в теці ще
   * немає (додали з телефона, файл у дорозі), те чекаємо з сервера.
   */
  DC.booksHome = function () {
    var S = window.S, R = window.RecSync;
    // записи ще не звірені з сервером — правити їх зарано (див. recordsUnsettled у store.js)
    if (!S || !S.attachedFiles || (R && R.hasPulled && !R.hasPulled())) return Promise.resolve();
    var sizes = {}, keys = [];
    S.attachedFiles().forEach(function (f) { sizes[f.key] = f.size; });
    var mats = S.db().materials.filter(function (m) { return !m.local && (m.files || []).length; });
    mats.forEach(function (m) { m.files.forEach(function (f) { keys.push(f.key); }); });
    if (!keys.length) return Promise.resolve();
    return Promise.all([DC.present(keys, sizes), window.MatFolder.present(keys, sizes)]).then(function (found) {
      var here = found[0].concat(found[1]);
      mats.filter(function (m) { return m.files.every(function (f) { return here.indexOf(f.key) >= 0; }); })
        .forEach(function (m) { S.update('materials', m.id, { local: true }); });
    }).catch(warn());
  };

  function dayOf(d) {
    function two(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  /* Порожня чи непрочитана база в копію не йде: файл дня тижня
     перезаписується, і така «копія» затерла б добру тижневої давності. */
  function worthKeeping() {
    var S = window.S;
    if (!S || !S.exportJSON || !S.db) return false;
    var failed = (S.readFailed && S.readFailed()) || {};
    if (failed.doc || failed.boards) return false;
    var db = S.db();
    return !!(db && db.students && db.students.length);
  }

  /** Раз на день — уся база файлом «база (середа).json». true — записано. */
  DC.snapshot = function (now) {
    now = now || new Date();
    var day = dayOf(now);
    if (localStorage.getItem(SNAP) === day || !worthKeeping()) return Promise.resolve(false);
    return sub(DB_DIR).then(function (dir) {
      if (!dir) return false;
      var blob = new Blob([window.S.exportJSON()], { type: 'application/json' });
      return write(dir, 'база (' + DAYS[now.getDay()] + ').json', blob).then(function () {
        localStorage.setItem(SNAP, day);
        return true;
      });
    }).catch(warn(false));
  };

  DC.run = function () {
    return DC.sweep().then(DC.booksHome).then(function () { return DC.snapshot(); });
  };

  DC.start = function () {
    setTimeout(DC.run, 15000);                  // коли кабінет уже відкрився
    setInterval(DC.run, 30 * 60000);
  };

  window.DiskCopy = DC;
  if (IS) DC.hook(IS);
  if (window.document) {
    if (document.readyState === 'complete') DC.start();
    else window.addEventListener('load', DC.start);
  }
})();
