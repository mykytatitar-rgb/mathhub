/* Викладка: номер версії в адресі — прохання, а не доказ.

   Запуск:  node tools/release-test.js

   22.12, за кілька секунд після викладки v288, сторінка вже була нова, а
   стиль під ?v=288 сервер віддав ще з v287: колонки розкладу стояли з
   чужими рамками. Перезавантаження це лікує — але не там, де офлайн-копія
   (sw.js) встигла такий файл зберегти: вона віддає його без мережі аж до
   наступної версії. Новому файлу ще гірше: сервер, який про нього не знає,
   віддає замість нього сторінку кабінету.

   Тут справжні bump.js, sw.js і check-live.js на тимчасовій копії сайту. */

'use strict';
var fs = require('fs');
var os = require('os');
var path = require('path');
var vm = require('vm');
var http = require('http');
var child = require('child_process');

var ROOT = path.join(__dirname, '..');
var SITE = 'https://site.example/';
var OLD = 'файл попередньої версії';

var fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } }
function settle() { return new Promise(function (r) { setTimeout(r, 60); }); }

/* ---------- Копія сайту, якій bump.js щойно підняв номер ---------- */
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vektor-release-'));
process.on('exit', function () { fs.rmSync(dir, { recursive: true, force: true }); });
['tools/bump.js', 'tools/sum.js', 'sw.js', 'index.html', 'share.html', 'assets/js', 'assets/css', 'assets/vendor', 'share/engine'].forEach(function (p) {
  if (fs.existsSync(path.join(ROOT, p))) fs.cpSync(path.join(ROOT, p), path.join(dir, p), { recursive: true });
});
// файл, який інструмент Windows переписав зі своїми кінцями рядків: у сховище й на сайт він іде з LF
var css = path.join(dir, 'assets/css/app.css');
fs.writeFileSync(css, fs.readFileSync(css, 'utf8').replace(/\r?\n/g, '\r\n'));
child.execFileSync(process.execPath, [path.join(dir, 'tools/bump.js')]);

function published(p) {
  if (p === '/') p = '/index.html';
  if (p === '/share') p = '/share.html';
  var f = path.join(dir, p);
  if (!fs.existsSync(f)) return null;
  return /\.(js|css|html)$/.test(p) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : fs.readFileSync(f);
}
var N = Number(/vektor-v(\d+)/.exec(published('/sw.js'))[1]);
function at(file) { return file + '?v=' + N; }

/* Сервер. old — скільки ще разів віддасть на цю адресу файл попередньої версії. */
function server() {
  var s = { old: {}, down: false };
  s.get = function (address) {
    if (s.down) return Promise.reject(new TypeError('Failed to fetch'));
    var p = new URL(address).pathname, body = published(p);
    if (s.old[p] > 0) { s.old[p]--; body = OLD; }
    return Promise.resolve(body === null ? new Response('немає', { status: 404 }) : new Response(body));
  };
  return s;
}

/* Браузер із нашою офлайн-копією. said — що вона сказала відкритим сторінкам. */
function browser(net) {
  var handlers = {}, stores = {}, b = { said: [], waited: 0, full: false };
  function abs(r) { return new URL(typeof r === 'string' ? r : r.url, SITE).href; }
  function get(r) { return net.get(abs(r)); }
  function open(name) {
    var s = stores[name] = stores[name] || {};
    var c = {
      match: function (r) { var t = s[abs(r)]; return Promise.resolve(t === undefined ? undefined : new Response(t)); },
      put: function (r, res) {
        if (b.full) return Promise.reject(new Error('QuotaExceededError'));
        return res.text().then(function (t) { s[abs(r)] = t; });
      },
      add: function (r) { return get(r).then(function (res) { if (!res.ok) throw new TypeError('add'); return c.put(r, res); }); }
    };
    return c;
  }
  var ctx = {
    URL: URL, console: console, crypto: require('crypto').webcrypto,
    setTimeout: function (fn, ms) { b.waited += ms; setImmediate(fn); },
    fetch: get,
    caches: {
      open: function (n) { return Promise.resolve(open(n)); },
      keys: function () { return Promise.resolve(Object.keys(stores)); },
      delete: function (n) { delete stores[n]; return Promise.resolve(true); },
      match: function (r) {
        return Promise.all(Object.keys(stores).map(function (n) { return open(n).match(r); }))
          .then(function (hits) { return hits.filter(Boolean)[0]; });
      }
    }
  };
  ctx.self = {
    location: new URL('sw.js', SITE),
    addEventListener: function (ev, fn) { handlers[ev] = fn; },
    skipWaiting: function () {},
    clients: {
      claim: function () { return Promise.resolve(); },
      matchAll: function () { return Promise.resolve([{ postMessage: function (m) { b.said.push(m); } }]); }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(published('/sw.js'), ctx, { filename: 'sw.js' });

  function fire(name) { var p; handlers[name]({ waitUntil: function (x) { p = x; } }); return p; }
  b.install = function () { return fire('install').then(function () { return fire('activate'); }).then(settle); };
  /** Сторінка просить файл: текст файлу або «немає мережі». */
  b.open = function (file) {
    var got;
    handlers.fetch({ request: { method: 'GET', url: SITE + file, mode: 'no-cors' }, respondWith: function (p) { got = p; } });
    return got.then(function (r) { return r.text(); }, function () { return 'немає мережі'; })
      .then(function (t) { return settle().then(function () { return t; }); });
  };
  return b;
}
function short(t) { return String(t).slice(0, 40).replace(/\n/g, ' '); }

function freshlyPublished() {
  console.log('\n• Щойно виклали: сервер ще віддає під новим номером попередні файли');
  var net = server(), b = browser(net);
  net.old['/assets/css/app.css'] = 2;
  net.old['/share/engine/board.js'] = 1;
  return b.install().then(function () {
    net.down = true;
    return b.open(at('assets/css/app.css'));
  }).then(function (t) {
    ok(t === published('/assets/css/app.css'), 'в офлайн-копії — стиль цієї версії (є: ' + short(t) + ')');
    return b.open(at('share/engine/board.js'));
  }).then(function (t) {
    ok(t === published('/share/engine/board.js'), 'і рушій дошки теж (є: ' + short(t) + ')');
    ok(b.said.join() === 'assets-updated', 'відкрита сторінка могла отримати ті самі старі файли — вона оновиться в тиху мить (сказано: ' + b.said.join() + ')');
  });
}

function allInPlace() {
  console.log('\n• Сервер уже оновився повністю');
  var net = server(), b = browser(net), files = [];
  published('/index.html').replace(/(?:src|href)="((?:assets|share)\/[^"?]+\?v=\d+)"/g, function (_, f) { files.push(f); });
  return b.install().then(function () {
    net.down = true;
    return Promise.all(files.map(b.open));
  }).then(function (texts) {
    var wrong = files.filter(function (f, i) { return texts[i] !== published('/' + f.split('?')[0]); });
    ok(files.length > 40 && !wrong.length, 'кабінет відкривається без мережі: ' + files.length + ' файлів зі сторінки' + (wrong.length ? ', бракує: ' + wrong.join(', ') : ''));
    return b.open('');
  }).then(function (t) {
    ok(t === published('/'), 'і сама сторінка теж (є: ' + short(t) + ')');
    ok(b.waited === 0 && !b.said.length, 'і нічого зайвого: без пауз і без перезавантаження сторінки');
  });
}

function neverUpdated() {
  console.log('\n• Один файл сервер так і не оновив');
  var net = server(), b = browser(net);
  net.old['/assets/css/app.css'] = Infinity;
  return b.install().then(function () {
    ok(b.waited >= 30000 && b.waited <= 120000, 'перепитує до двох хвилин і не довше (є: ' + b.waited / 1000 + ' с)');
    return b.open(at('assets/css/app.css'));
  }).then(function (t) {
    ok(t === OLD, 'сторінка не лишається без файлу: дістає те, що є на сервері (є: ' + short(t) + ')');
    net.old = {};
    return b.open(at('assets/css/app.css'));
  }).then(function (t) {
    ok(t === published('/assets/css/app.css'), 'старе не залипло: сервер оновився — і наступне відкриття вже правильне (є: ' + short(t) + ')');
    net.down = true;
    return b.open(at('assets/css/app.css'));
  }).then(function (t) {
    ok(t === published('/assets/css/app.css'), 'і тепер воно є й без мережі (є: ' + short(t) + ')');
  });
}

function otherFiles() {
  console.log('\n• Файли не з цієї версії й ті, що потрібні зрідка');
  var net = server(), b = browser(net), before = 'assets/css/app.css?v=' + (N - 1), later = at('assets/js/pdfpages.js');
  return b.install().then(function () { return b.open(before); }).then(function (t) {
    ok(t === published('/assets/css/app.css'), 'вкладка попередньої версії дістає свій файл із сервера');
    return b.open(later);
  }).then(function () {
    net.down = true;
    return b.open(before);
  }).then(function (t) {
    ok(t === 'немає мережі', 'але під чужим номером нічого не зберігається (є: ' + short(t) + ')');
    return b.open(later);
  }).then(function (t) {
    ok(t === published('/assets/js/pdfpages.js'), 'файл, потрібний зрідка (PDF на дошку), після першого разу є й без мережі (є: ' + short(t) + ')');
  });
}

function noRoom() {
  console.log('\n• У браузері скінчилось місце');
  var net = server(), b = browser(net);
  b.full = true;
  return b.install().then(function () { return b.open(at('assets/js/app.js')); }).then(function (t) {
    ok(t === published('/assets/js/app.js'), 'сторінка все одно дістає файл — із сервера (є: ' + short(t) + ')');
  });
}

/* 25.12 trigarc.js доданий до дошки, а до списку sw.js — ні: без мережі дошка не відкрилась би, і check-live його не звіряв. */
function nothingForgotten() {
  console.log('\n• Кожен файл сторінки й дошки є у списку офлайн-копії');
  var lazy = /var LAZY = \{[\s\S]*?\n  \};/.exec(published('/assets/js/app.js'))[0].match(/(?:assets|share)\/[^'"]+\.js/g);
  var page = published('/index.html').match(/(?:assets|share)\/[^"?]+\.(?:js|css)(?=\?v=)/g), sw = published('/sw.js');
  var lost = lazy.concat(page).filter(function (f) { return sw.indexOf("'./" + f + "'") < 0; });
  ok(lazy.length > 30 && page.length > 50 && !lost.length, 'жодного не забуто (забуто: ' + (lost.join(', ') || 'нічого') + ')');
}

/* Перевірка після викладки бачить те саме, що й браузер: кожен файл, а не лише номери. */
function liveCheck() {
  console.log('\n• check-live.js: «Гаразд» — лише коли на місці кожен файл');
  var old = '';
  var web = http.createServer(function (req, res) {
    var p = req.url.split('?')[0], body = published(p);
    res.writeHead(body === null ? 404 : 200);
    res.end(p === old ? OLD : body || '');
  });
  function run() {
    return new Promise(function (resolve) {
      child.execFile(process.execPath, [path.join(ROOT, 'tools/check-live.js'), '', 'http://127.0.0.1:' + web.address().port + '/'],
        function (err, out, errText) { resolve({ code: err ? err.code : 0, text: out + errText }); });
    });
  }
  return new Promise(function (r) { web.listen(0, '127.0.0.1', r); }).then(run).then(function (r) {
    ok(r.code === 0 && /Гаразд: .*v\d+/.test(r.text), 'усе на місці → Гаразд (є: ' + r.text.trim() + ')');
    old = '/assets/css/app.css';
    return run();
  }).then(function (r) {
    ok(r.code === 1 && r.text.indexOf('assets/css/app.css') >= 0, 'номери вже нові, а стиль старий → не гаразд, і файл названо (є: ' + r.code + ', ' + r.text.trim() + ')');
    web.close();
  });
}

freshlyPublished().then(allInPlace).then(neverUpdated).then(otherFiles).then(noRoom).then(nothingForgotten).then(liveCheck).then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
}, function (e) { console.log('  ✗ ' + (e && e.stack)); process.exit(1); });
