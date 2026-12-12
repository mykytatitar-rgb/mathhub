// Відправка файлів дошок у сховище.  node tools/cloudimages-test.js
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
function src(f) { return fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8'); }

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

var MB = 1048576;

// годинник, таймери й сервер у руках тесту
function world(files, answer, local) {
  local = local || {};
  var now = Date.parse('2026-11-25T16:00:00Z'), timers = [], ls = {};
  var sent = [], asked = [];       // відправлене й питання «чи є такий файл»
  var win = {
    ImgStore: {
      available: function () { return true; },
      get: function (k) { return Promise.resolve(files[k] || null); },
      put: function () { return Promise.resolve(); }
    },
    Cloud: {
      available: function () { return true; }, signedIn: function () { return true; },
      userId: function () { return 'u1'; },
      request: function (p, o) {
        var key = p.split('/').pop(), list = p.indexOf('/object/list/') >= 0;
        if (o && o.method === 'POST' && !list) sent.push(key);
        if (o && o.method === 'GET') asked.push(key);
        var a = list ? { status: 200 } : answer(key);
        return Promise.resolve({ ok: a.status === 200, status: a.status,
          text: function () { return Promise.resolve(a.body || ''); },
          blob: function () { return Promise.resolve(blob(1000)); },
          json: function () { return Promise.resolve((w.remote || []).map(function (k) { return { name: k, id: k, metadata: { size: 1000 } }; })); } });
      }
    },
    S: {
      db: function () { return {}; },
      usedImageKeys: function () { return Object.keys(files); },
      // «лише на компʼютері» — те, що тест поклав у local
      serverImageKeys: function () { return Object.keys(files).filter(function (k) { return !local[k]; }); }
    },
    addEventListener: function () {}
  };
  function timer(fn, ms, rep) { timers.push({ fn: fn, ms: ms, next: now + ms, rep: rep, on: true }); return timers.length; }
  var ctx = {
    window: win, Cloud: win.Cloud, S: win.S, console: { warn: function () {}, info: function () {} },
    localStorage: { getItem: function (k) { return ls[k] || null; }, setItem: function (k, v) { ls[k] = v; } },
    navigator: { onLine: true },
    document: { readyState: 'complete', addEventListener: function () {} },
    Date: { now: function () { return now; } },
    setTimeout: function (fn, ms) { return timer(fn, ms, false); },
    setInterval: function (fn, ms) { return timer(fn, ms, true); },
    JSON: JSON, Object: Object, Math: Math, Promise: Promise, Error: Error
  };
  vm.createContext(ctx);
  ['utils.js', 'cloudimages.js'].forEach(function (f) { vm.runInContext(src(f), ctx, { filename: f }); });
  function flush() { return new Promise(function (r) { setImmediate(r); }).then(function () { return new Promise(function (r) { setImmediate(r); }); }); }
  var w = {
    CI: win.CloudImages, sent: sent, asked: asked, flush: flush,
    remote: null,                    // що лежить у сховищі (перелік)
    get: function (k) { return win.ImgStore.get(k); },
    // прокрутити годинник, виконуючи таймери й даючи промісам доїхати
    pass: function (ms) {
      var end = now + ms;
      function step() {
        var t = timers.filter(function (x) { return x.on && x.next <= end; }).sort(function (a, b) { return a.next - b.next; })[0];
        if (!t) { now = end; return Promise.resolve(); }
        now = t.next;
        if (t.rep) t.next += t.ms; else t.on = false;
        t.fn();
        return flush().then(step);
      }
      return step();
    }
  };
  return w;
}

/* Відкрита дошка пробує незавантажені картинки ще раз кожні 20 секунд.
   Повертає, через скільки часу (мс) картинка знайшлася, або null. */
function boardOpen(w, key, ms) {
  var t = 0;
  function tick() {
    return w.get(key).then(function (b) {
      if (b) return t;
      if (t >= ms) return null;
      t += 20000;
      return w.pass(20000).then(tick);
    });
  }
  return tick();
}

function blob(size) { return { size: size, type: 'application/pdf' }; }

Promise.resolve().then(function () {
  console.log('• Книжка більша за стелю сервера — не відправляється взагалі');
  var w = world({ file_book: blob(94 * MB), file_pic: blob(200000) }, function () { return { status: 200 }; });
  return w.flush().then(function () { return w.pass(10 * 60000); }).then(function () {
    ok(w.sent.indexOf('file_book') < 0, 'файл на 94 МБ жодного разу не читався й не слався');
    ok(w.sent.indexOf('file_pic') >= 0, 'звичайна картинка поїхала');
    ok(w.CI.tooBig().indexOf('file_book') >= 0, 'книжка в списку «сервер не бере» — видно в «Чи все ціле»');
  });
}).then(function () {
  console.log('• Сервер відмовляє (402 — квота): повтори рідшають, а не йдуть кожні 20 с');
  var w = world({ file_a: blob(3 * MB) }, function () { return { status: 402 }; });
  return w.flush().then(function () { return w.pass(30 * 60000); }).then(function () {
    ok(w.sent.length >= 2, 'спроби тривають (' + w.sent.length + ')');
    ok(w.sent.length <= 6, 'за 30 хв не більше 6 спроб, а не 90 (було ' + w.sent.length + ')');
  });
}).then(function () {
  console.log('• Сервер каже «завеликий» кодом 400 з 413 усередині — більше не пробуємо');
  var w = world({ file_b: blob(30 * MB) }, function () {
    return { status: 400, body: '{"statusCode":"413","error":"Payload too large","message":"The object exceeded the maximum allowed size"}' };
  });
  return w.flush().then(function () { return w.pass(30 * 60000); }).then(function () {
    ok(w.sent.length === 1, 'одна спроба, не по колу (' + w.sent.length + ')');
    ok(w.CI.tooBig().indexOf('file_b') >= 0, 'файл у списку «сервер не бере»');
  });
}).then(function () {
  console.log('• Після вдалої відправки пауза скидається');
  var n = 0;
  var w = world({ file_c: blob(1000), file_d: blob(1000) }, function () { n++; return { status: n <= 3 ? 402 : 200 }; });
  return w.flush().then(function () { return w.pass(60 * 60000); }).then(function () {
    ok(w.CI.pending() === 0, 'усе зрештою відправлено');
  });
}).then(function () {
  console.log('• Вдала відправка забуває минулі невдачі: наступна знову коштує хвилину, а не вісім');
  var files = { file_e: blob(1000) }, n = 0;
  var w = world(files, function () { n++; return { status: n <= 3 || n === 5 ? 402 : 200 }; });   // 3 невдачі, вдача, невдача, вдача
  return w.flush().then(function () { return w.pass(30 * 60000); }).then(function () {
    ok(n === 4 && w.CI.pending() === 0, 'з четвертої спроби поїхало (' + n + ')');
    files.file_f = blob(1000);
    return w.pass(20000);                       // нову картинку помічено, і сервер відмовив
  }).then(function () {
    ok(n === 5, 'нова картинка — відмова (' + n + ')');
    return w.pass(2 * 60000);
  }).then(function () {
    ok(w.CI.pending() === 0, 'за дві хвилини вона вже на сервері (' + n + ')');
  });
}).then(function () {
  console.log('• Черга їде одна за одною, а не по картинці раз на 20 секунд');
  var files = {};
  for (var i = 0; i < 10; i++) files['img_q' + i] = blob(1000);
  var w = world(files, function () { return { status: 200 }; });
  return w.flush().then(function () { return w.pass(10000); }).then(function () {
    ok(w.sent.length === 10, '10 картинок за 10 секунд (' + w.sent.length + ')');
  });
}).then(function () {
  console.log('• Звірка зі сховищем: позначене відправленим, а там немає, — їде знову; що там є — ні');
  var w = world({ img_gone: blob(1000), img_kept: blob(1000) }, function () { return { status: 200 }; });
  return w.flush().then(function () { return w.pass(10000); }).then(function () {
    w.sent.length = 0;
    w.remote = ['img_kept'];
    return w.CI.verify();
  }).then(function () { return w.pass(10000); }).then(function () {
    ok(w.sent.join() === 'img_gone', 'поїхала лише загублена на сервері (' + w.sent.join() + ')');
  });
}).then(function () {
  console.log('• Матеріал «лише на компʼютері» — на сервер не йде, поки позначку не зняли');
  var local = { file_pc: 1 };
  var w = world({ file_pc: blob(2 * MB), file_lib: blob(2 * MB) }, function () { return { status: 200 }; }, local);
  return w.flush().then(function () { return w.pass(30 * 60000); }).then(function () {
    ok(w.sent.indexOf('file_lib') >= 0, 'звичайний матеріал поїхав');
    ok(w.sent.indexOf('file_pc') < 0, 'файл із компʼютера за пів години не послано жодного разу');
    delete local.file_pc;
    return w.pass(60000);
  }).then(function () {
    ok(w.sent.indexOf('file_pc') >= 0, 'позначку зняли — поїхав');
  });
}).then(function () {
  console.log('• Позначку поставили, поки файл чекав у черзі, — не йде');
  var local = {};
  var w = world({ file_q: blob(2 * MB) }, function () { return { status: 402 }; }, local);
  return w.flush().then(function () {
    var before = w.sent.length;
    local.file_q = 1;
    return w.pass(60 * 60000).then(function () {
      ok(w.sent.length === before, 'після позначки жодної спроби (' + before + ' → ' + w.sent.length + ')');
      ok(w.CI.pending() === 0, 'і в черзі його немає');
    });
  });
}).then(function () {
  /* Дошка з 211 картинками, яких немає ніде, питала про кожну щохвилини —
     понад 12 тисяч запитів за годину, а Cloudflare дає 100 тисяч на добу. */
  console.log('• Картинки немає ніде: відкрита дошка питає сервер дедалі рідше');
  var w = world({}, function () { return { status: 404 }; });
  return boardOpen(w, 'img_lost', 8 * 3600000).then(function (t) {
    ok(t === null, 'картинка так і не знайшлась');
    ok(w.asked.length <= 14, 'за 8 годин не більше 14 питань, а не 480 (було ' + w.asked.length + ')');
    ok(w.asked.length >= 8, 'але й не здаємось: вона може ще доїхати (' + w.asked.length + ')');
  });
}).then(function () {
  console.log('• Фото доїхало з іншого пристрою за 3 хвилини — дошка його підхоплює');
  var n = 0, w;
  w = world({}, function () { return { status: n >= 9 ? 200 : 404 }; });
  function tick() {
    return w.get('img_new').then(function (b) {
      if (b) return n;
      if (n > 60) return null;
      n++;
      return w.pass(20000).then(tick);
    });
  }
  return tick().then(function (at) {
    ok(at !== null && at <= 24, 'зʼявилось не пізніше ніж за 8 хвилин від початку (' + (at * 20 / 60).toFixed(1) + ' хв)');
  });
}).then(function () {
  console.log('• Звірка зі сховищем побачила картинку — пауза знята, вона завантажується одразу');
  var there = false;
  var w = world({ img_back: null }, function () { return { status: there ? 200 : 404 }; });
  return boardOpen(w, 'img_back', 3 * 3600000).then(function () {
    there = true;
    w.remote = ['img_back'];
    return w.get('img_back');
  }).then(function (b) {
    ok(!b, 'посеред паузи сервер не питаємо');
    return w.CI.verify();
  }).then(function () { return w.get('img_back'); })
  .then(function (b) { ok(!!b, 'після звірки — є'); });
}).then(function () {
  console.log('\n' + passes + ' пройшло, ' + fails + ' впало');
  process.exit(fails ? 1 : 0);
});
