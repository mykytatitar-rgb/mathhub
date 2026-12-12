/* Тека в памʼяті з тими самими викликами, що й у Chrome (File System Access
   API: FileSystemDirectoryHandle / FileSystemFileHandle). Для перевірок
   теки матеріалів: tools/matfolder-test.js, tools/matfiles-test.js. */

'use strict';

function notFound() { var e = new Error('not found'); e.name = 'NotFoundError'; return e; }
function diskFull() { var e = new Error('disk full'); e.name = 'QuotaExceededError'; return e; }

// Chrome дає файлу тип за розширенням
var TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', json: 'application/json' };

/** Тека в памʼяті з викликами FileSystemDirectoryHandle. */
function folder(name, perm) {
  var d = {
    kind: 'directory', name: name, kids: {}, perm: perm || 'granted', writes: 0,
    full: false,                                     // на кореневій теці: місце на диску скінчилося
    gone: false,                                     // на кореневій теці: її перенесли чи стерли (дозвіл Chrome памʼятає)
    refuse: false,                                   // на питання про дозвіл людина каже «Ні»
    opens: 0,                                        // на кореневій теці: скільки разів відкривали файли
    queryPermission: function () { return Promise.resolve(d.perm); },
    // писати можна лише тоді, коли просили саме 'readwrite'
    requestPermission: function (o) {
      if (d.refuse || !o || o.mode !== 'readwrite') return Promise.resolve('denied');
      d.perm = 'granted';
      return Promise.resolve('granted');
    },
    getDirectoryHandle: function (n, o) {
      if (d.gone) return Promise.reject(notFound());
      if (!d.kids[n]) {
        if (!(o && o.create)) return Promise.reject(notFound());
        d.kids[n] = folder(n, d.perm);
        d.kids[n].root = d.root || d;
      }
      return Promise.resolve(d.kids[n]);
    },
    /* Як у Chrome: асинхронний перелік імен у теці. */
    keys: function () {
      var names = Object.keys(d.kids), i = 0;
      return {
        next: function () {
          if (d.gone) return Promise.reject(notFound());
          return Promise.resolve(i < names.length ? { value: names[i++], done: false } : { value: undefined, done: true });
        }
      };
    },
    removeEntry: function (n) {
      if (!d.kids[n]) return Promise.reject(notFound());
      delete d.kids[n];
      return Promise.resolve();
    },
    getFileHandle: function (n, o) {
      (d.root || d).opens++;
      if (!d.kids[n]) {
        if (!(o && o.create)) return Promise.reject(notFound());
        var h = d.kids[n] = {
          kind: 'file', name: n, data: new Blob([]),
          getFile: function () { return Promise.resolve(new File([h.data], n, { type: TYPES[n.split('.').pop()] || '' })); },
          createWritable: function () {
            var parts = [];
            return Promise.resolve({
              // вміст міняється лише при close(): не дописали — лишається, що було
              write: function (b) { if ((d.root || d).full) return Promise.reject(diskFull()); parts.push(b); return Promise.resolve(); },
              close: function () { h.data = new Blob(parts); (d.root || d).writes++; return Promise.resolve(); }
            });
          }
        };
      }
      return Promise.resolve(d.kids[n]);
    }
  };
  return d;
}

/** Теку перенесли: памʼятається старе місце, а ті самі файли — на новому. */
function move(d) {
  var to = folder(d.name);
  to.kids = d.kids;
  d.gone = true;
  return to;
}

module.exports = { folder: folder, move: move };
