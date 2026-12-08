/* Тека в памʼяті з тими самими викликами, що й у Chrome (File System Access
   API: FileSystemDirectoryHandle / FileSystemFileHandle). Для перевірок
   теки матеріалів: tools/matfolder-test.js, tools/matfiles-test.js. */

'use strict';

function notFound() { var e = new Error('not found'); e.name = 'NotFoundError'; return e; }

/** Тека в памʼяті з викликами FileSystemDirectoryHandle. */
function folder(name, perm) {
  var d = {
    kind: 'directory', name: name, kids: {}, perm: perm || 'granted', writes: 0,
    queryPermission: function () { return Promise.resolve(d.perm); },
    requestPermission: function () { d.perm = 'granted'; return Promise.resolve('granted'); },
    getDirectoryHandle: function (n, o) {
      if (!d.kids[n]) {
        if (!(o && o.create)) return Promise.reject(notFound());
        d.kids[n] = folder(n, d.perm);
        d.kids[n].root = d.root || d;
      }
      return Promise.resolve(d.kids[n]);
    },
    getFileHandle: function (n, o) {
      if (!d.kids[n]) {
        if (!(o && o.create)) return Promise.reject(notFound());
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

module.exports = { folder: folder };
