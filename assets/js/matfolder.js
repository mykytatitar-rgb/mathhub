/* Тека матеріалів на компʼютері.

   Чому окремо від сховища браузера. Книжки на сотні мегабайтів там не
   трималися: 05.12 у Chrome не було жодного файлу понад 50 МБ, хоча
   матеріали на 459–1230 МБ значились «лише на компʼютері», і кабінет
   казав «файлу тут немає». Звичайна тека на диску тримає будь-що.

   Як влаштовано. Репетитор один раз вибирає теку (скажімо, «Вектор» у
   Документах). Далі кожен файл, доданий для учня, лягає копією в теку з
   його іменем: Вектор/Родрік/Книга.pdf. Ключ файлу → шлях памʼятається
   тут, на цьому компʼютері, і сховище браузера (ImgStore.get), не
   знайшовши файлу в себе, бере його з диска. Тому з диска відкривають
   усі, хто вже вміє відкривати файли: дошка, переглядач PDF, відправка
   учневі, — без змін у кожному з них.

   Дозвіл. Chrome дає доступ до теки лише після дотику людини. Без дозволу
   тут нічого не пишеться й не читається, і саме воно не питає: кнопка
   «Дозволити» — у вікні «Матеріали» й у вікні перед додаванням файлу
   (forms.js folderReady). */
(function () {
  'use strict';

  var MF = {};
  var ROOT = 'root';
  var root = null;           // FileSystemDirectoryHandle, коли вже прочитано
  var store = null;          // {get, set, del} → Promise; IndexedDB або підставне в тестах

  /* ---------- Де памʼятати теку й шляхи ---------- */

  function idbStore() {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (resolve, reject) {
        var req = window.indexedDB.open('mathhub-matfolder', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('kv'); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (resolve, reject) {
          var t = db.transaction('kv', mode), r = fn(t.objectStore('kv'));
          t.oncomplete = function () { resolve(r && 'result' in r ? r.result : undefined); };
          t.onerror = t.onabort = function () { reject(t.error); };
        });
      });
    }
    return {
      get: function (k) { return tx('readonly', function (s) { return s.get(k); }).then(function (v) { return v == null ? null : v; }); },
      set: function (k, v) { return tx('readwrite', function (s) { return s.put(v, k); }); },
      del: function (k) { return tx('readwrite', function (s) { return s.delete(k); }); }
    };
  }

  function kv() {
    if (!store) store = window.indexedDB ? idbStore() : { get: function () { return Promise.resolve(null); }, set: none, del: none };
    return store;
  }
  function none() { return Promise.resolve(); }

  /** Для перевірок: власне сховище замість IndexedDB. */
  MF.useStore = function (s) { store = s; root = null; };

  MF.supported = function () { return typeof window.showDirectoryPicker === 'function'; };

  function rootHandle() {
    if (root) return Promise.resolve(root);
    return kv().get(ROOT).then(function (h) { root = h || null; return root; });
  }

  function permission(h) {
    return h.queryPermission ? h.queryPermission({ mode: 'readwrite' }) : Promise.resolve('granted');
  }

  /* Теку могли перенести чи стерти, а дозвіл на неї Chrome памʼятає далі. */
  function there(h) {
    return h.keys().next().then(function () { return true; }, function (e) { return !(e && e.name === 'NotFoundError'); });
  }

  /** 'unsupported' | 'none' (теку не вибрано чи її вже немає) | 'prompt' (треба дозволити) | 'granted' */
  MF.state = function () {
    if (!MF.supported()) return Promise.resolve('unsupported');
    return rootHandle().then(function (h) {
      if (!h) return 'none';
      return permission(h).then(function (p) {
        return p !== 'granted' ? 'prompt' : there(h).then(function (ok) { return ok ? 'granted' : 'none'; });
      });
    }).catch(function () { return 'none'; });
  };

  function granted() {
    if (!MF.supported()) return Promise.resolve(null);
    return rootHandle().then(function (h) {
      return h && permission(h).then(function (p) { return p === 'granted' ? h : null; });
    }).catch(function () { return null; });
  }

  /** Тека, коли її вибрано й дозволено; інакше null. Для копії на диску (diskcopy.js). */
  MF.dir = granted;

  /**
   * Лише з дотику людини: теку вже вибрано — дозволити знову; ні, чи її
   * вже немає, — вибрати. true — можна писати. Передумав у вікні — false,
   * без помилки.
   */
  MF.connect = function () {
    if (!MF.supported()) return Promise.resolve(false);
    return rootHandle().then(function (h) {
      if (!h) return choose();
      return permission(h).then(function (p) {
        return p === 'granted' ? p : h.requestPermission({ mode: 'readwrite' });
      }).then(function (p) {
        return p === 'granted' && there(h).then(function (ok) { return ok || choose(); });
      });
    }).catch(function () { return false; });
  };

  function choose() {
    return window.showDirectoryPicker({ id: 'vektor-materials', mode: 'readwrite', startIn: 'documents' })
      .then(function (picked) {
        root = picked;
        return kv().set(ROOT, picked).then(function () { return true; });
      });
  }

  /** Назва теки учня, якою її прийме Windows. */
  MF.folderName = function (name) {
    var s = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 80);
    return s || 'Бібліотека';
  };

  function splitName(name) {
    var m = /^(.*?)(\.[^.]*)?$/.exec(name);
    return { base: m[1] || name, ext: m[2] || '' };
  }

  /* Місце для файлу в теці: вільне імʼя, або те саме імʼя з тим самим
     розміром — це той самий файл, і другий раз його не пишемо (книжку на
     гігабайт тим паче). Інший файл з тим самим імʼям — поруч «(2)». */
  function placeFor(dir, name, size, n) {
    var p = splitName(name);
    var tryName = n > 1 ? p.base + ' (' + n + ')' + p.ext : name;
    return dir.getFileHandle(tryName).then(function (h) {
      return h.getFile().then(function (f) {
        if (f.size === size) return { name: tryName, have: true };
        return placeFor(dir, name, size, n + 1);
      });
    }, function (e) {
      if (!e || e.name !== 'NotFoundError') throw e;
      return dir.getFileHandle(tryName, { create: true }).then(function () {    // імʼя зайнято за нами
        return { name: tryName, have: false };
      });
    });
  }

  /**
   * Записати файл у теку (і для diskcopy.js). Chrome міняє вміст лише
   * наприкінці: зірвалось (скінчилось місце) — давній файл лишається, як
   * був, а щойно створений порожній прибираємо, бо він удавав би копію.
   */
  MF.write = function (dir, name, blob) {
    return dir.getFileHandle(name, { create: true }).then(function (h) {
      return h.createWritable().then(function (w) {
        return w.write(blob).then(function () { return w.close(); });
      }).catch(function (e) {
        return h.getFile().then(function (f) { return f.size ? null : dir.removeEntry(name); })
          .catch(none).then(function () { throw e; });
      });
    });
  };

  /**
   * Покласти копію файлу в теку учня. Шлях — 'Учень/імʼя' або null, коли
   * теки чи дозволу немає або файл не ліг (що тоді — вирішує forms.js putFile).
   * Ключ веде до першої копії; копії для інших учнів — лише на диску.
   * opts.remap — файл повертають, бо за ключем його не знайшли: старий шлях
   * веде в нікуди (теку учня перейменували чи стерли), тож ключ — на цю копію.
   */
  MF.save = function (key, folder, file, opts) {
    var remap = !!(opts && opts.remap);
    return granted().then(function (h) {
      if (!h || !file) return null;
      var dirName = MF.folderName(folder);
      return h.getDirectoryHandle(dirName, { create: true }).then(function (dir) {
        return placeFor(dir, file.name || 'файл', file.size, 1).then(function (spot) {
          return (spot.have ? Promise.resolve() : MF.write(dir, spot.name, file)).then(function () { return dirName + '/' + spot.name; });
        });
      }).then(function (p) {
        return pathOf(key).then(function (old) {
          return old && !remap ? p : kv().set('p:' + key, p).then(function () { return p; });
        });
      });
    }).catch(function (e) {
      if (window.console) console.warn('Копія в теку не лягла:', file && file.name, e && e.message);
      return null;
    });
  };

  /** Шлях файлу в теці за ключем або null. */
  function pathOf(key) { return kv().get('p:' + key); }

  /** Файл з теки за ключем або null: немає шляху, дозволу чи самого файлу,
      або він порожній (запис перервали на півдорозі). */
  MF.read = function (key) {
    return pathOf(key).then(function (p) {
      if (!p) return null;
      return granted().then(function (h) {
        if (!h) return null;
        var parts = p.split('/');
        var name = parts.pop();
        return parts.reduce(function (d, part) {
          return d.then(function (x) { return x.getDirectoryHandle(part); });
        }, Promise.resolve(h)).then(function (dir) {
          return dir.getFileHandle(name);
        }).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.size ? f : null; });
      });
    }).catch(function () { return null; });
  };

  /** З цих ключів — ті, що відкриваються з теки: є шлях, дозвіл і сам файл.
      Книжок із теки в сховищі браузера немає за задумом, тож «Чи все ціле»
      без цього вважало б їх зниклими. sizes — {ключ: розмір} усіх вкладень:
      свою книжку стерли, а на звільнене імʼя лягла інша — тоді на той самий
      шлях ведуть два ключі, і котрий із них справжній, каже розмір. Коли ж
      шлях лише її, інший розмір — це помітки, зроблені просто в теці. */
  MF.present = function (keys, sizes) {
    var all = Object.keys(sizes || {});
    return Promise.all(all.map(pathOf)).then(function (paths) {
      function shared(k) {
        var p = paths[all.indexOf(k)];
        return paths.filter(function (x) { return x === p; }).length > 1;
      }
      return Promise.all((keys || []).map(function (k) {
        return MF.read(k).then(function (f) {
          if (!f) return null;
          return !sizes || sizes[k] == null || f.size === sizes[k] || !shared(k) ? k : null;
        });
      }));
    }).then(function (found) { return found.filter(Boolean); });
  };

  /** З цих ключів — ті, що мають шлях у теці. Саму теку не читає, тож
      відповідає й без дозволу: після перезапуску Chrome книжки з теки не
      зникли, вони чекають дозволу (так і каже «Чи все ціле»). */
  MF.mapped = function (keys) {
    return Promise.all((keys || []).map(function (k) {
      return pathOf(k).then(function (p) { return p ? k : null; }, function () { return null; });
    })).then(function (found) { return found.filter(Boolean); });
  };

  /** Сховище браузера, не знайшовши файлу, питає теку. */
  MF.hook = function (IS) {
    if (!IS || IS._matFolder) return;
    var get = IS.get;
    IS.get = function (key) {
      return get.call(IS, key).then(function (b) { return b || MF.read(key); });
    };
    IS._matFolder = true;
  };

  window.MatFolder = MF;
  if (window.ImgStore) MF.hook(window.ImgStore);
})();
