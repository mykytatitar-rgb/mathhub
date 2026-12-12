/* Тека в памʼяті з тими самими викликами, що й у Chrome (File System Access
   API: FileSystemDirectoryHandle / FileSystemFileHandle). Для перевірок
   теки матеріалів: tools/matfolder-test.js, tools/matfiles-test.js. */

'use strict';

function refused(name) { var e = new Error(name); e.name = name; return Promise.reject(e); }

/** Тека в памʼяті з викликами FileSystemDirectoryHandle.
    gone — її на диску вже немає: дозвіл Chrome лишається, а відкрити не можна
    (звірено з Chrome 156); locked — диск лише для читання. */
function folder(name, perm) {
  var d = {
    kind: 'directory', name: name, kids: {}, perm: perm || 'granted', writes: 0,
    queryPermission: function () { return Promise.resolve(d.perm); },
    requestPermission: function (o) {
      if (!o || o.mode !== 'readwrite') return Promise.resolve('denied');      // лише читання — писати не дасть
      d.perm = 'granted';
      return Promise.resolve('granted');
    },
    getDirectoryHandle: function (n, o) {
      if (d.gone) return refused('NotFoundError');
      if (!d.kids[n]) {
        if (!(o && o.create)) return refused('NotFoundError');
        if ((d.root || d).locked) return refused('NoModificationAllowedError');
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
          if (d.gone) return refused('NotFoundError');
          return Promise.resolve(i < names.length ? { value: names[i++], done: false } : { value: undefined, done: true });
        }
      };
    },
    getFileHandle: function (n, o) {
      if (!d.kids[n]) {
        if (!(o && o.create)) return refused('NotFoundError');
        if ((d.root || d).locked) return refused('NoModificationAllowedError');
        var h = d.kids[n] = {
          kind: 'file', name: n, data: new Blob([]),
          getFile: function () { return Promise.resolve(new File([h.data], n)); },
          createWritable: function () {
            var parts = [];
            return Promise.resolve({
              write: function (b) { parts.push(b); return Promise.resolve(); },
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
