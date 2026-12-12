/* Надсилання уроку учневі: що насправді бачить учень за посиланням.

   Запуск:  node tools/share-test.js

   Справжні store.js, cloud.js, forms.js, views-board.js і рушій дошки.
   Підставне лише те, чого поза браузером немає: сторінка (fakedom.js),
   сховище картинок і сервер. Сервер можна «притримати» (w.hold): сторінка
   ще їде, а репетитор уже вийшов із дошки чи відкрив іншу, — або
   вимкнути (w.down). */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var fakedom = require('./fakedom');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  a = JSON.stringify(a); b = JSON.stringify(b);
  ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')'));
}
function settle() { return new Promise(function (r) { setTimeout(r, 5); }); }

var HERE = 'https://new.example', OLD = 'https://old.example', MINUTE = 60000;

/* Елемент сторінки: виклики не падають. */
function element() {
  var n = fakedom.node(), no = function () {};
  n.classList = { add: no, remove: no, toggle: no, contains: function () { return false; } };
  n.dataset = {};
  n.removeEventListener = n.focus = n.scrollIntoView = n.removeAttribute = no;
  n.getAttribute = n.closest = function () { return null; };
  n.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1000, height: 700 }; };
  return n;
}

/* Частина екрана дошки: що на ній не шукай — «є», і більше від неї нічого не треба. */
function part() {
  var n = element();
  n.querySelectorAll = function () { return []; };
  n.querySelector = function () { return part(); };
  return n;
}

/* Полотно, на якому нічого не видно. */
function canvas() {
  var ctx = new Proxy({}, {
    get: function (t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return function (s) { return { width: String(s).length * 8 }; };
      if (k === 'getImageData') return function () { return { data: [] }; };
      if (/Gradient$/.test(String(k))) return function () { return { addColorStop: function () {} }; };
      return function () {};
    },
    set: function (t, k, v) { t[k] = v; return true; }
  });
  var c = part();
  c.width = 1000; c.height = 700;
  c.parentNode = part();
  c.getContext = function () { return ctx; };
  c.setPointerCapture = c.releasePointerCapture = function () {};
  c.toDataURL = function () { return 'data:,'; };
  return c;
}

/* Сервер: сторінки уроків (код посилання → рядок) і файли за адресами. */
function server(w) {
  var pages = {}, files = {};
  function reply(body) {
    return { ok: true, status: 200, headers: { get: function () { return null; } },
             json: function () { return Promise.resolve(body || []); }, text: function () { return Promise.resolve(''); } };
  }
  /* Запит у дорозі: дійде чи зірветься, коли скаже сценарій. */
  function travel(what, token, land) {
    w.tries++;
    if (w.down) return Promise.reject(new TypeError('Failed to fetch'));
    if (!w.hold) { land(); return Promise.resolve(reply()); }
    return new Promise(function (yes, no) {
      w.road.push({
        what: what, token: token,
        lands: function () { land(); yes(reply()); },
        breaks: function () { no(new TypeError('Failed to fetch')); }
      });
    });
  }
  return {
    pages: pages, files: files,
    fetch: function (url, opts) {
      var m = (opts && opts.method) || 'GET', row, gone = /\/rest\/v1\/shares\?token=eq\.([^&]+)/.exec(url);
      if (m === 'POST' && url.indexOf('/rest/v1/shares?') > 0) {
        row = JSON.parse(opts.body);
        return travel('сторінка', row.token, function () { pages[row.token] = row; });
      }
      if (m === 'DELETE' && gone) return travel('відкликання', decodeURIComponent(gone[1]), function () { delete pages[decodeURIComponent(gone[1])]; });
      if (w.down) return Promise.reject(new TypeError('Failed to fetch'));
      if (m === 'HEAD') return Promise.resolve({ ok: !!files[url], status: files[url] ? 200 : 404 });
      if (m === 'POST' && url.indexOf('/storage/v1/object/shares/') > 0) files[url.replace('/object/', '/object/public/')] = 1;
      return Promise.resolve(reply());
    }
  };
}

function world() {
  var ls = {}, timers = [], now = Date.parse('2026-12-13T15:00:00');
  var w = { road: [], hold: false, down: false, tries: 0, here: {}, win: null, toasts: [] };
  var srv = server(w), page = fakedom.page(function (win) { w.win = win; });
  var screen = part(), board = canvas(), byId = page.getElementById;
  page.getElementById = function (id) { return id === 'board-canvas' ? board : byId(id); };
  page.querySelector = function () { return screen; };
  page.createElement = function (tag) { return tag === 'canvas' ? canvas() : element(); };
  page.removeEventListener = function () {};
  page.body = part();
  page.visibilityState = 'visible';

  class Clock extends Date {
    constructor() { if (arguments.length) super(...arguments); else super(now); }
    static now() { return now; }
  }
  var ctx = {
    console: { log: console.log, warn: function () {}, info: function () {}, error: console.error },
    setTimeout: function (fn, ms) { timers.push({ at: now + (ms || 0), fn: fn }); return timers.length; },
    clearTimeout: function (id) { if (timers[id - 1]) timers[id - 1].fn = null; },
    setInterval: function () { return 0; }, clearInterval: function () {},
    requestAnimationFrame: function () { return 1; }, cancelAnimationFrame: function () {},
    Promise: Promise, JSON: JSON, Math: Math, Date: Clock, Object: Object, Array: Array, String: String,
    Number: Number, RegExp: RegExp, Error: Error, TypeError: TypeError, Intl: Intl, WeakMap: WeakMap, Map: Map, Set: Set,
    Uint8Array: Uint8Array, Blob: Blob, AbortController: AbortController,
    isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt, escape: escape,
    encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent,
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    crypto: { getRandomValues: function (a) { for (var i = 0; i < a.length; i++) a[i] = Math.random() * 256; return a; } },
    devicePixelRatio: 1, innerWidth: 1400, innerHeight: 800,
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i] || null; },
      get length() { return Object.keys(ls).length; }
    },
    navigator: { onLine: true, userAgent: 'node' },
    location: { hash: '', href: 'https://site.example/', pathname: '/', origin: 'https://site.example' },
    matchMedia: function () { return { matches: false }; },
    addEventListener: function () {}, removeEventListener: function () {},
    document: page,
    icon: function () { return ''; },
    CLOUD_CONFIG: { url: HERE, anonKey: 'k' },
    fetch: srv.fetch,
    ImgStore: {
      available: function () { return true; },
      get: function (k) { return Promise.resolve(w.here[k] || null); },
      keys: function () { return Promise.resolve(Object.keys(w.here)); }
    },
    RecSync: { mark: function () {}, markDeleted: function () {}, hasPulled: function () { return true; }, KINDS: [] },
    V: {}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['assets/js/utils.js', 'assets/js/cloud.js', 'assets/js/store.js', 'assets/js/components.js', 'assets/js/forms.js',
    'share/engine/points.js', 'share/engine/constructions.js', 'share/engine/board.js', 'assets/js/views-board.js'].forEach(function (f) {
    vm.runInContext(src(f), ctx, { filename: f });
  });
  ls[ctx.Cloud.authKey] = JSON.stringify({
    access_token: 'a.' + Buffer.from(JSON.stringify({ sub: 'uid' })).toString('base64') + '.c', refresh_token: 'r', email: 'x@y' });
  var S = ctx.S, V = ctx.V;
  S.load();
  S.db().boards.length = 0;
  S.db().lessons.length = 0;
  ctx.U.toast = function (t, kind) { w.toasts.push((kind || '') + ': ' + t); };
  var viewer = Number(/var VIEWER_VERSION = (\d+);/.exec(src('assets/js/views-board.js'))[1]);

  w.S = S; w.V = V;
  w.student = function (name) { return S.add('students', { name: name, grade: '9 клас', price: 500, schedule: [] }).id; };
  /* Урок із написаною дошкою. link — код посилання, яке вже видали; on —
     сервер, де його сторінка (за домовчанням цей); pic — картинка на дошці. */
  w.lesson = function (student, date, o) {
    o = o || {};
    var l = S.add('lessons', { studentId: student, date: date, status: 'done', price: 500 }), b = S.ensureBoard(l.id);
    b.slides[0].items.push({ id: 'it_ink', t: 'r', c: '#000', w: 2, a: [0, 0, 10, 10] });
    if (o.pic) b.slides[0].items.push({ id: 'it_pic', t: 'i', k: o.pic, a: [20, 20, 120, 120] });
    if (o.link) {
      b.share = { token: o.link, at: date, v: viewer, srv: o.on || HERE };
      if (!o.on) srv.pages[o.link] = { token: o.link, lesson_id: l.id, data: '' };
    }
    S.saveBoard(b);
    now += MINUTE;
    return l.id;
  };
  w.link = function (id) { var b = S.getBoard(id); return (b && b.share && b.share.token) || null; };
  /* Що за цим посиланням бачить учень. */
  w.sees = function (token) {
    var p = srv.pages[token];
    if (!p) return 'нічого';
    var pics = Object.keys(srv.files).filter(function (u) { return p.data.indexOf(u) >= 0; }).length;
    return 'урок' + (pics ? ' і картинку' : '');
  };
  w.ofLesson = function (token) { return srv.pages[token] ? srv.pages[token].lesson_id : null; };
  w.open = function (id) { V.unmountBoard(); V.mountBoard(id); };
  w.leave = function () { V.unmountBoard(); };
  w.press = function (label) { V.boardActions['board-share'](); w.win.press(label); return settle(); };
  w.wait = function (ms) {
    now += ms;
    timers.slice().forEach(function (t) { if (t.fn && t.at <= now) { var fn = t.fn; t.fn = null; fn(); } });
    return settle();
  };
  w.arrive = function () { w.road.splice(0).forEach(function (x) { x.lands(); }); return settle(); };
  /* Кабінет відкритий ще стільки-то хвилин: що хвилини він сам досилає недоставлене. */
  w.minutes = async function (n) {
    for (; n > 0; n--) { await w.wait(MINUTE); if (V.resendStale) await V.resendStale(); await settle(); }
  };
  /* Уроки, про які «Чи все ціле» каже «учень бачить старе». */
  w.warned = async function () {
    return (await V.staleForStudents()).map(function (x) { return x.lessonId || x; }).sort();
  };
  return w;
}

var list = [];
function scenario(name, fn) { list.push({ name: name, fn: fn }); }

/* 10.12.2026: «Учень бачить старе: Cannot read properties of null (reading
   'board')» — а сторінка тоді саме дійшла. */
scenario('Репетитор вийшов із дошки, поки урок ще їхав до учня', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  same(w.road.length, 1, 'урок поїхав');
  w.leave();
  await w.arrive();
  same(w.sees('код-а'), 'урок', 'учень його бачить');
  same(await w.warned(), [], 'і кабінет не каже, що учень бачить старе');
});

scenario('Поки урок їхав, репетитор відкрив дошку іншого учня', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  var b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00', { link: 'код-б', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  w.open(b);
  await w.arrive();
  same([w.sees('код-а'), w.sees('код-б')], ['урок', 'нічого'], 'дійшов лише перший урок');
  same(await w.warned(), [b], 'кабінет знає, що другого учень ще не бачить');
});

scenario('Нове посилання лишається за своїм уроком, хай би що відкрили тим часом', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00'), b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00');
  w.hold = true;
  w.open(a);
  await w.press('Створити посилання');
  w.open(b);
  await w.arrive();
  same(w.link(b), null, 'на дошці другого учня чужого посилання немає');
  ok(!!w.link(a), 'посилання є в уроці, для якого його робили');
  same(w.ofLesson(w.link(a)), a, 'і веде воно на цей урок');

  var c = w.lesson(w.student('Третій'), '2026-12-07T18:00:00');
  w.open(c);
  await w.press('Створити посилання');
  w.leave();
  await w.arrive();
  same(w.ofLesson(w.link(c)), c, 'вийшли з дошки зовсім — посилання теж не губиться');
});

scenario('Відкликали посилання й одразу відкрили дошку іншого учня', async function () {
  var w = world();
  var a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а' });
  var b = w.lesson(w.student('Другий'), '2026-12-06T18:00:00', { link: 'код-б' });
  w.open(a);
  await w.wait(MINUTE);
  w.hold = true;
  await w.press('Відкликати');
  w.hold = false;
  w.open(b);
  await w.arrive();
  same([w.link(a), w.sees('код-а')], [null, 'нічого'], 'відкликане не відкривається');
  same([w.link(b), w.sees('код-б')], ['код-б', 'урок'], 'посилання другого учня живе');
});

scenario('Відкликали посилання, поки сторінка ще їхала', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а', on: OLD });
  w.hold = true;
  w.open(a);
  await w.wait(MINUTE);
  await w.press('Відкликати');
  var page = w.road[0];
  same([page.what, w.road[1].what], ['сторінка', 'відкликання'], 'обидва запити в дорозі');
  w.hold = false;
  w.road[1].lands();
  await settle();
  page.lands();                                       // велика сторінка дійшла останньою
  await settle();
  same([w.link(a), w.sees('код-а')], [null, 'нічого'], 'відкликане не оживає');
});

scenario('Відкликати не вийшло: посилання й далі працює, і це видно', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-12-05T18:00:00', { link: 'код-а' });
  w.open(a);
  await w.wait(MINUTE);
  w.down = true;
  await w.press('Відкликати');
  same([w.link(a), w.sees('код-а')], ['код-а', 'урок'], 'посилання лишилось на місці');
  ok(/^err: Не вдалося відкликати/.test(w.toasts[w.toasts.length - 1]), 'репетитор про це знає');
});

/* 12.12.2026: після переїзду 08.12 не відкривались 11 посилань із 25 —
   сторінка переїжджала лише тоді, коли репетитор відкривав дошку. */
scenario('Сторінка лишилась на старому сервері: кабінет досилає її сам', async function () {
  var w = world(), st = w.student('Перший');
  var a = w.lesson(st, '2026-08-01T18:00:00', { link: 'код-а', on: OLD }), last = w.lesson(st, '2026-12-05T18:00:00');
  var other = w.lesson(w.student('Другий'), '2026-12-06T18:00:00');
  same(await w.warned(), [a], 'у «Чи все ціле» про це сказано');
  w.open(other);
  await w.minutes(10);
  same(w.sees('код-а'), 'нічого', 'поки дошка відкрита, урокові не заважаємо');
  w.leave();
  await w.minutes(1);
  same(w.sees('код-а'), 'урок', 'дошку закрили — за хвилину посилання відкривається');
  same(await w.warned(), [], 'і попередження зникло');
  same(w.S.studentBoard(st).lessonId, last, 'остання дошка учня та сама: досланий давній урок її не підмінив');
});

scenario('Немає звʼязку: пробуємо дедалі рідше, а не щохвилини', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-08-01T18:00:00', { link: 'код-а', on: OLD });
  w.down = true;
  await w.minutes(180);
  ok(w.tries >= 3 && w.tries <= 9, 'за три години — кілька спроб (було ' + w.tries + ')');
  same(await w.warned(), [a], 'недоставлений урок видно');
  w.down = false;
  await w.minutes(180);
  same(w.sees('код-а'), 'урок', 'звʼязок повернувся — урок дійшов');
});

/* Урок від 27.08: його надіслали, коли картинок на компʼютері не було
   (пропажа 04.12), а повернуті 09.12 до учня так і не поїхали. */
scenario('Картинка знайшлась уже після того, як урок надіслали', async function () {
  var w = world(), a = w.lesson(w.student('Перший'), '2026-08-27T18:00:00', { link: 'код-а', on: OLD, pic: 'img_a' });
  await w.minutes(1);
  same(w.sees('код-а'), 'урок', 'урок поїхав без картинки: її немає ніде');
  same(await w.warned(), [], 'досилати нічого');
  var sent = w.tries;
  await w.minutes(60);
  same(w.tries, sent, 'і дарма не надсилаємо');
  w.here.img_a = new Blob(['x'], { type: 'image/webp' });
  same(await w.warned(), [a], 'картинку повернули — кабінет знає, що учень її не бачить');
  await w.minutes(1);
  same(w.sees('код-а'), 'урок і картинку', 'і досилає сам');
  same(await w.warned(), [], 'тепер усе на місці');
});

list.reduce(function (p, s) {
  return p.then(function () { console.log('\n• ' + s.name); return s.fn(); })
    .catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
}, Promise.resolve()).then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
