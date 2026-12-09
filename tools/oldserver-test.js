/* Картинки зі старого сервера (assets/js/oldserver.js).

   Запуск:  node tools/oldserver-test.js

   04.12 у Chrome стерли дані сайту кабінету; картинки, яких не відкривали
   до блокування Supabase (08.12), лишились тільки там — 358 штук. Supabase
   даних не видаляє і знімає блок на початку місяця (~26.12). Ця кнопка
   забирає з нього лише те, чого бракує, і кладе в ImgStore — звідти воно
   саме їде на новий сервер і в теку на диску.

   Справжній oldserver.js; мережа й сховище браузера — підставні. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  ok(a === b, m + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}

function res(status, body, type) {
  return {
    status: status, ok: status >= 200 && status < 300,
    headers: { get: function (h) { return /content-type/i.test(h) ? (type || 'application/json') : null; } },
    json: function () { return Promise.resolve(typeof body === 'string' ? JSON.parse(body) : body); },
    blob: function () { return Promise.resolve(new Blob([body], { type: type })); }
  };
}

/* Старий сервер: auth — 'ok' | 'blocked' | 'wrong'; files — шлях → вміст;
   blockAfter — після стількох запитів файлів починає відповідати 402. */
function oldServer(opts) {
  var log = [];
  var n = 0;
  function fetch(url, o) {
    var u = url.replace(/^https:\/\/kcxqienzhopnsqmykhqv\.supabase\.co/, '');
    log.push({ url: u, method: o.method, headers: o.headers || {}, body: o.body });
    if (u.indexOf('/auth/v1/token') === 0) {
      if (opts.auth === 'blocked') return Promise.resolve(res(402, { message: 'Service restricted' }));
      if (opts.auth === 'wrong') return Promise.resolve(res(400, { error_description: 'Invalid login credentials' }));
      return Promise.resolve(res(200, { access_token: 'tok-1', user: { id: 'u-1' } }));
    }
    n++;
    if (opts.blockAfter && n > opts.blockAfter) return Promise.resolve(res(402, { message: 'Service restricted' }));
    var f = (opts.files || {})[u];
    return Promise.resolve(f ? res(200, f, 'image/png') : res(404, { message: 'Object not found' }));
  }
  return { fetch: fetch, log: log };
}

function world(local) {
  var idb = {};
  (local || []).forEach(function (k) { idb[k] = new Blob(['вже є']); });
  var ctx = { console: console, Promise: Promise, JSON: JSON, Blob: Blob, encodeURIComponent: encodeURIComponent };
  ctx.window = ctx;
  ctx.ImgStore = {
    keys: function () { return Promise.resolve(Object.keys(idb)); },
    put: function (k, b) { idb[k] = b; return Promise.resolve(); }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/oldserver.js'), 'utf8'), ctx, { filename: 'oldserver.js' });
  return { OS: ctx.OldServer, idb: idb };
}

function text(b) { return b ? b.text() : Promise.resolve(null); }

var tests = [];
function scenario(name, fn) { tests.push([name, fn]); }

scenario('Старий сервер ще заблокований — чесна відмова, нічого не записано', function () {
  var w = world([]);
  var srv = oldServer({ auth: 'blocked' });
  return w.OS.fetchMissing({ email: 'a@b.c', password: 'p', want: ['img_a'], fetch: srv.fetch }).then(function () {
    ok(false, 'мало відмовити');
  }, function (e) {
    ok(e.blocked === true, 'помилка позначена як «заблоковано»');
    ok(/заблокований/.test(e.message) && /26\.12/.test(e.message), 'людині сказано, що чекати до ~26.12: ' + e.message);
    same(Object.keys(w.idb).length, 0, 'у браузер нічого не лягло');
  });
});

scenario('Неправильний пароль — зрозуміла відмова', function () {
  var w = world([]);
  var srv = oldServer({ auth: 'wrong' });
  return w.OS.fetchMissing({ email: 'a@b.c', password: 'x', want: ['img_a'], fetch: srv.fetch }).then(function () {
    ok(false, 'мало відмовити');
  }, function (e) {
    ok(!e.blocked, 'це не блокування');
    ok(/пароль/i.test(e.message), 'сказано про пароль: ' + e.message);
  });
});

scenario('Забирає лише відсутні: зі свого сховища, а як там немає — з уроку учня', function () {
  var w = world(['img_have']);
  var srv = oldServer({
    files: {
      '/storage/v1/object/boards/u-1/img_a': 'трикутник',
      '/storage/v1/object/public/shares/u-1/shr/img/img_b': 'парабола'
    }
  });
  var boards = [{ lessonId: 'L1', share: { token: 'shr' }, slides: [{ items: [{ t: 'i', k: 'img_b' }, { t: 'i', k: 'img_c' }] }] }];
  return w.OS.fetchMissing({
    email: 'a@b.c', password: 'p', want: ['img_have', 'img_a', 'img_b', 'img_c'], boards: boards, fetch: srv.fetch
  }).then(function (r) {
    same(r.found, 2, 'повернуто 2');
    same(r.had, 1, 'одна вже була');
    same(r.missing.join(' '), 'img_c', 'не знайшлося лише img_c');
    ok(!srv.log.some(function (q) { return /img_have/.test(q.url); }), 'наявну не питали');
    var priv = srv.log.filter(function (q) { return /\/object\/boards\//.test(q.url); })[0];
    ok(priv && priv.headers.Authorization === 'Bearer tok-1' && !!priv.headers.apikey, 'своє сховище — з входом');
    ok(srv.log.every(function (q) { return !q.body || q.url.indexOf('/auth/') === 0; }), 'пароль іде лише на вхід');
    return Promise.all([text(w.idb.img_a), text(w.idb.img_b)]);
  }).then(function (t) {
    same(t.join('|'), 'трикутник|парабола', 'вміст той самий');
  });
});

scenario('Блокування посеред роботи — зупинка, вже забране лишається, людині сказано скільки', function () {
  var w = world([]);
  var srv = oldServer({
    blockAfter: 1,
    files: { '/storage/v1/object/boards/u-1/img_a': 'a', '/storage/v1/object/boards/u-1/img_b': 'b' }
  });
  return w.OS.fetchMissing({ email: 'a@b.c', password: 'p', want: ['img_a', 'img_b'], fetch: srv.fetch }).then(function () {
    ok(false, 'мало зупинитися');
  }, function (e) {
    ok(e.blocked === true, 'зупинилось на блокуванні');
    same(e.result && e.result.found, 1, 'одна встигла');
    ok(!!w.idb.img_a && !w.idb.img_b, 'забрана лежить у браузері');
  });
});

scenario('Нічого не бракує — на старий сервер навіть не ходимо', function () {
  var w = world(['img_a']);
  var srv = oldServer({});
  return w.OS.fetchMissing({ email: 'a@b.c', password: 'p', want: ['img_a'], fetch: srv.fetch }).then(function (r) {
    same(r.found, 0, 'нічого не повернуто');
    same(srv.log.length, 0, 'жодного запиту');
  });
});

(function next(i) {
  if (i >= tests.length) {
    console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
    process.exit(fails ? 1 : 0);
  }
  console.log('\n• ' + tests[i][0]);
  Promise.resolve().then(tests[i][1]).catch(function (e) { ok(false, 'впало: ' + (e && e.stack || e)); })
    .then(function () { next(i + 1); });
})(0);
