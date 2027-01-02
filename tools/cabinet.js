/* Кабінет із дошкою — для перевірок (share-test.js, boardview-test.js, figurepanel-test.js, graphpanel-test.js).

   Справжні store.js, cloud.js, forms.js, views-board.js і рушій дошки.
   Підставне лише те, чого поза браузером немає: сторінка (fakedom.js),
   сховище картинок і сервер. Сервер можна «притримати» (w.hold): сторінка
   ще їде, а репетитор уже вийшов із дошки чи відкрив іншу, — або
   вимкнути (w.down). */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var fakedom = require('./fakedom'), minidom = require('./minidom');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

/* Перевірки: ok / same, сценарії по черзі, підсумок і код виходу. */
var fails = 0, passes = 0, list = [];
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) {
  a = JSON.stringify(a); b = JSON.stringify(b);
  ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')'));
}
function settle() { return new Promise(function (r) { setTimeout(r, 5); }); }
function scenario(name, fn) { list.push({ name: name, fn: fn }); }
function run() {
  list.reduce(function (p, s) {
    return p.then(function () { console.log('\n• ' + s.name); return s.fn(); })
      .catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
  }, Promise.resolve()).then(function () {
    console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
    process.exit(fails ? 1 : 0);
  });
}

var HERE = 'https://new.example', OLD = 'https://old.example', MINUTE = 60000;

/* Елемент сторінки: виклики не падають. */
function element() {
  var n = fakedom.node(), no = function () {};
  n.classList = { add: no, remove: no, toggle: no, contains: function () { return false; } };
  n.dataset = {};
  n.childNodes = [];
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
  c.toDataURL = function () { return 'data:image/jpeg;base64,AA'; };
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
      var m = (opts && opts.method) || 'GET', row, sent = /\/rest\/v1\/shares\?select=.*&token=eq\.([^&]+)/.exec(url), gone = /\/rest\/v1\/shares\?token=eq\.([^&]+)/.exec(url);
      if (m === 'POST' && url.indexOf('/rest/v1/shares?') > 0) {
        row = JSON.parse(opts.body);
        return travel('сторінка', row.token, function () { pages[row.token] = row; });
      }
      if (m === 'DELETE' && gone) return travel('відкликання', decodeURIComponent(gone[1]), function () { delete pages[decodeURIComponent(gone[1])]; });
      if (w.down) return Promise.reject(new TypeError('Failed to fetch'));
      /* Відвідування дошки (board_visits) — лише ті фільтри, якими користується кабінет. */
      if (m === 'GET' && url.indexOf('/rest/v1/board_visits?') > 0) {
        w.asked.push(url);
        var q = new URL(url).searchParams;
        return Promise.resolve(reply(w.visits.filter(function (v) {
          return ['lesson_id', 'who'].every(function (c) { return !q.get(c) || q.get(c) === 'eq.' + v[c]; });
        })));
      }
      if (m === 'GET' && sent) return Promise.resolve(reply([pages[decodeURIComponent(sent[1])]].filter(Boolean)));
      if (m === 'HEAD') return Promise.resolve({ ok: !!files[url], status: files[url] ? 200 : 404 });
      if (m === 'POST' && url.indexOf('/storage/v1/object/shares/') > 0) files[url.replace('/object/', '/object/public/')] = 1;
      return Promise.resolve(reply());
    }
  };
}

function world() {
  var ls = {}, timers = [], now = Date.parse('2026-12-13T15:00:00');
  var w = { road: [], hold: false, down: false, tries: 0, here: {}, win: null, toasts: [], parts: {}, visits: [], asked: [], keys: [], pastes: [] };
  var srv = server(w), page = fakedom.page(function (win) { w.win = win; });
  var screen = part(), board = canvas(), byId = page.getElementById, real = minidom.page();
  Object.defineProperty(page, 'activeElement', { get: function () { return real.activeElement; } });
  page.getElementById = function (id) { return id === 'board-canvas' ? board : byId(id); };
  page.querySelector = function (sel) { return w.parts[sel] || screen; };
  page.createElement = function (tag) { return tag === 'canvas' ? canvas() : real.el(); };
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
    Event: Event, encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent,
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
    history: { state: null, pushState: function () {}, back: function () {} },   // вікно закрили — шторка прибирає свій запис
    matchMedia: function () { return { matches: false }; },
    addEventListener: function (type, fn) { if (type === 'keydown') w.keys.push(fn); else if (type === 'paste') w.pastes.push(fn); },
    removeEventListener: function (type, fn) { ['keys', 'pastes'].forEach(function (k) { w[k] = w[k].filter(function (f) { return f !== fn; }); }); },
    document: page,
    icon: function () { return ''; },
    CLOUD_CONFIG: { url: HERE, anonKey: 'k' },
    fetch: srv.fetch,
    ImgStore: {
      available: function () { return true; },
      get: function (k) { return k ? Promise.resolve(w.here[k] || null) : Promise.reject(new Error('DataError')); },      // без ключа — помилка, як у IndexedDB
      keys: function () { return Promise.resolve(Object.keys(w.here)); }
    },
    RecSync: { mark: function () {}, markDeleted: function () {}, hasPulled: function () { return true; }, KINDS: [] },
    V: {}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ['assets/js/utils.js', 'assets/js/store.js', 'assets/js/cloud.js', 'assets/js/components.js', 'assets/js/forms.js', 'share/engine/frac.js', 'assets/js/mathfmt.js', 'assets/js/shapefacts.js',
    'assets/js/views-main.js', 'share/engine/plot.js', 'share/engine/relation.js', 'share/engine/locus.js', 'share/engine/planesys.js', 'share/engine/params.js', 'share/engine/factors.js', 'share/engine/intervals.js', 'share/engine/points.js', 'share/engine/constructions.js', 'share/engine/solids.js', 'share/engine/unfold.js', 'share/engine/trig.js', 'share/engine/trigarc.js', 'share/engine/turn.js', 'share/engine/board.js', 'share/engine/tidy.js', 'assets/js/handwriting-data.js', 'assets/js/handwriting.js', 'share/engine/valtable.js', 'share/engine/visits.js', 'share/engine/ops.js',
    'assets/js/figures.js', 'assets/js/graphpanel.js', 'assets/js/trigpanel.js', 'assets/js/intervalpanel.js', 'assets/js/texink.js', 'assets/js/formulasearch.js', 'assets/js/formulapanel.js', 'assets/js/figurepanel.js', 'assets/js/figurecard.js', 'assets/js/clipimage.js', 'assets/js/views-board.js', 'assets/js/sheetmaker.js', 'assets/js/views-student.js', 'assets/js/views-schedule.js',
    'assets/js/mathmap-data.js', 'assets/js/lessonink.js', 'assets/js/lessontopics.js', 'assets/js/topicart.js', 'assets/js/prep.js', 'assets/js/mentor.js', 'assets/js/cover.js', 'assets/js/promo.js', 'assets/js/study.js'].forEach(function (f) {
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

  w.S = S; w.V = V; w.F = ctx.F; w.local = ctx.localStorage;
  w.screen = ctx;                     // вікно кабінету: ширина екрана тощо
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
  /* Сторінка учня як є: шапка (назва, дата) — у ній текстом. */
  w.page = function (token) { return srv.pages[token] ? srv.pages[token].data : ''; };
  w.pages = function () { return Object.keys(srv.pages).length; };
  /* Куди повела б дія кабінету (App.go). app.js тут не вантажиться — лише запамʼятовуємо адресу. */
  w.goes = function (fn) {
    var to = null;
    ctx.App = { go: function (hash) { to = hash; } };
    try { fn(); } finally { delete ctx.App; }
    return to;
  };
  w.open = function (id) { V.unmountBoard(); V.mountBoard(id); };
  w.leave = function () { V.unmountBoard(); };
  /* Кнопка чи напис екрана — за тим, як його шукає кабінет. */
  w.part = function (sel) { return (w.parts[sel] = element()); };
  /* Частина екрана зі справжнім деревом: у ній можна друкувати й натискати (minidom.js). */
  w.live = function (sel) { return (w.parts[sel] = real.el()); };
  w.focused = function () { return real.activeElement; };
  /* Вікна кабінету — не на екран, а в w.shown; w.form() відкриває останнє:
     поля в ньому справжні, save() — кнопка «Зберегти» (false — не пустила). */
  w.forms = function () {
    w.shown = [];
    w.refreshed = 0;
    ctx.App = { refresh: function () { w.refreshed++; }, go: function () {} };
    ctx.C.modal = function (o) { w.shown.push(o); };
    w.form = function () {
      var o = w.shown[w.shown.length - 1], root = w.live('[data-form]');
      root.innerHTML = o.body;
      if (o.onMount) o.onMount(root, function () { w.closed = o; });
      return {
        root: root,
        get: function (name) { return String(root.querySelector('[name="' + name + '"]').value); },
        type: function (name, v) { minidom.type(root.querySelector('[name="' + name + '"]'), String(v)); },
        text: function (sel) { return root.querySelector(sel).textContent.replace(/\u00a0/g, ' '); },
        shows: function (sel) { var e = root.querySelector(sel); return !!e && !e.hidden; },
        press: function (sel) { minidom.click(root.querySelector(sel)); },
        save: function () {                 // як у справжньому вікні: пустила — закрилось
          var said = o.buttons.filter(function (b) { return b.act === 'save'; })[0].onClick(root);
          if (said !== false && o.onClose) o.onClose();
          return said;
        }
      };
    };
  };
  /* Клавіша на сторінці: code — яка саме на клавіатурі, key — що вона друкує в цій розкладці. */
  w.key = function (code, key, o) {
    var e = Object.assign({ code: code, key: key, target: real.body, preventDefault: function () {} }, o);
    w.keys.slice().forEach(function (fn) { fn(e); });
  };
  /* Ctrl+V: у буфері — ці файли. */
  w.paste = function (files) {
    var e = { clipboardData: { items: files.map(function (f) { return { type: f.type, getAsFile: function () { return f; } }; }), getData: function () { return ''; } }, preventDefault: function () {} };
    w.pastes.slice().forEach(function (fn) { fn(e); });
    return settle();
  };
  /* Намалювати на відкритому слайді. */
  w.draw = function (it) { var e = V.boardEngine(); e.items().push(it); e.changed(); return it; };
  w.press = function (label) { V.boardActions['board-share'](); w.win.press(label); return settle(); };
  w.wait = function (ms) {
    now += ms;
    timers.slice().forEach(function (t) { if (t.fn && t.at <= now) { var fn = t.fn; t.fn = null; fn(); } });
    return settle();
  };
  w.arrive = function () { w.road.splice(0).forEach(function (x) { x.lands(); }); return settle(); };
  /* Кабінет відкритий ще стільки-то хвилин: що хвилини він сам досилає недоставлене. */
  w.minutes = async function (n) {
    for (; n > 0; n--) { await w.wait(MINUTE); if (V.tidyBoards) await V.tidyBoards(); await settle(); }
  };
  /* Уроки, про які «Чи все ціле» каже «учень бачить старе». */
  w.warned = async function () {
    return (await V.staleForStudents()).map(function (x) { return x.lessonId || x; }).sort();
  };
  return w;
}

/* Відкрита дошка з порожнім слайдом: b — рушій; panel («Креслення»), card (картка частини фігури), graph, trig, log — панелі,
   усі закриті; bar — панель виділеного. */
function desk() {
  var w = world(), les = w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00');
  var d = { w: w, panel: w.live('[data-figure]'), card: w.live('[data-figcard]'), graph: w.live('[data-graph]'), trig: w.live('[data-trig]'), iv: w.live('[data-iv]'), formula: w.live('[data-formula]'), log: w.live('[data-stlog]'), bar: w.live('[data-sel-bar]') };
  ['panel', 'card', 'graph', 'trig', 'iv', 'log', 'formula'].forEach(function (k) { d[k].hidden = true; });
  w.open(les);
  w.V.boardActions['board-slide-add']();
  d.b = w.V.boardEngine();
  d.b.scale = 1; d.b.cam = { x: 0, y: 0 };
  return d;
}

module.exports = { world: world, desk: desk, ok: ok, same: same, settle: settle, scenario: scenario, run: run, OLD: OLD, MINUTE: MINUTE, src: src };
