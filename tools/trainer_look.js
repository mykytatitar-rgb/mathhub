/* Подивитись на тему тренажера ще до складання банку: чи вірний запис і який вона має вигляд.

     node tools/trainer_look.js a8/13 check               запис: складання й перевірка розвʼязань
     node tools/trainer_look.js a8/13 scan                усі креслення теми: помилки, написи, що налазять або не влізли
     node tools/trainer_look.js a8/13 walk                пройти кожну задачу й аркуш на 1240 і 390 пікселів: що зламане чи ширше за екран
     node tools/trainer_look.js a8/13 sheets [--phone]    знімок усіх аркушів теорії
     node tools/trainer_look.js a8/13 words [--phone]     те саме з відкритим «Докладніше»
     node tools/trainer_look.js a8/13 examples [--phone]  вкладка «Приклади», усе відкрито
     node tools/trainer_look.js a8/13 13.1,13.5 [--phone] ці задачі, усе відкрито; на широкому екрані — з кресленням
     node tools/trainer_look.js a8/13 "@terezy a=3 #2" "y = x^2" [--phone]   самі рядки «Що показати?»; #2 — одразу другий крок

   Знімки, складена тема й профіль Chrome — у теці --dir=… (типово — тимчасова тека системи), для кожної теми своя.
   Спільного скрипт не чіпає: ні assets/data, ні assets/bank, тож кілька тем можна писати водночас.
   Сторінка — справжній кабінет із вигаданою базою; з Chrome цього запуску назовні не вийти. */
'use strict';
var fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
var spawn = require('child_process').spawn;
var ROOT = path.join(__dirname, '..'), SRC = path.join(__dirname, 'books', 'trainer'), SCENES = path.join(__dirname, 'trainer', 'scenes');
var WIDE = [1240, 900], PHONE = [390, 800], SIZES = [[340, 300], [360, 420], [1000, 460]];

function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function text(f) { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); }

/* ============================================================
   Скласти саму тему в окрему теку
   ============================================================ */

/** Тема id = 'a8/13' → { ok, lines }; дані лягають у dir/out. */
function compose(id, dir) {
  var m = id.split('/'), src = path.join(dir, 'src', m[0]), file = ('0' + m[1]).slice(-2) + '.txt';
  fs.mkdirSync(src, { recursive: true });
  ['_toc.txt', file].forEach(function (f) { fs.copyFileSync(path.join(SRC, m[0], f), path.join(src, f)); });
  return require('./trainer_build.js').build({ src: path.join(dir, 'src'), raw: [], scenes: SCENES, out: path.join(dir, 'out') });
}
/** Рядки «Що показати?» теми: з гачка, аркушів, прикладів і задач, кожен раз. */
function linesOf(P) {
  var cards = [P.lead].concat(P.th).filter(Boolean).map(function (c) { return c.v; });
  P.ex.concat(P.ts).forEach(function (t) { t.i.forEach(function (it) { cards.push(it.v); }); });
  return cards.filter(Boolean).join('\n').split('\n').map(function (l) { return /^\w+$/.test(l) ? '@' + l : l; }).filter(function (l, i, all) { return all.indexOf(l) === i; });
}

/* ============================================================
   Креслення без браузера: кожен рядок, три вікна, всі кроки, кожен повзунок від краю до краю
   ============================================================ */

/** Що негаразд просто зараз. У найвужчому вікні напис може й не влізти — там дивимось лише, чи вони не налазять. */
function faults(X, p, z) {
  return X.wrong(p, z).concat(z === SIZES[0] ? [] : p.gone().map(function (t) { return 'не влізло: ' + t; }));
}
/** Повзунки по черзі: край, чверті, край; решта — як на початку. */
function slides(p) {
  var out = [];
  p.sliders().split(' · ').filter(Boolean).forEach(function (name, i) {
    var r = p.range(i);
    [0, 0.25, 0.5, 0.75, 1].forEach(function (k) { out.push({ i: i, name: name, v: r[0] + (r[1] - r[0]) * k, back: r[2] }); });
  });
  return out;
}
function scanOne(X, code, z) {
  var p = X.H.page(code, { w: z[0], h: z[1], page: true }), bad = [], m;
  function note(at) { faults(X, p, z).forEach(function (s) { bad.push(z.join('×') + ', ' + at + ': ' + s); }); }
  do {
    note(p.step() || 'на початку');
    m = /^Крок (\d+) з (\d+)/.exec(p.step());
    if (m && m[1] !== m[2]) p.next(); else m = null;
  } while (m);
  slides(p).forEach(function (s) { p.drag(s.i, s.v); note(s.name + ' = ' + p.value(s.i)); p.drag(s.i, s.back, 0); });
  return bad;
}
/** Усі креслення теми: { рядок: [що негаразд] }. */
function scan(list, lib) {
  var X = require('./trainerscene.js'), out = {};
  list.forEach(function (line) {
    var R = X.T.sceneFor(line, lib || X.lib);
    out[line] = R.draw ? [] : !R.code ? ['не показується: ' + R.say] : SIZES.reduce(function (all, z) { return all.concat(scanOne(X, R.code, z)); }, []);
  });
  return out;
}

/* ============================================================
   Стенд: репозиторій, а тренажер — зі складеної теми
   ============================================================ */

var TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** own — сторінки, яких немає на диску: { '/адреса': [тип, вміст] }. */
function serve(dir, own) {
  return new Promise(function (done) {
    var server = http.createServer(function (req, res) {
      var p = decodeURIComponent(new URL(req.url, 'http://x').pathname), data = /^\/assets\/data\/trainer\/(.+)$/.exec(p);
      function send(type, body) { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); }
      if (own[p]) return send(own[p][0], own[p][1]);
      // банку «немає» — сторінка бере відкриті файли, а вони тут зі складеної теми
      var f = /^\/assets\/bank\//.test(p) ? '' : data ? path.join(dir, 'out', data[1]) : path.join(ROOT, p);
      fs.readFile(f, function (e, b) {
        if (e || !(f.indexOf(ROOT) === 0 || f.indexOf(dir) === 0)) { res.writeHead(404); return res.end(); }
        send(TYPE[path.extname(f)] || 'application/octet-stream', b);
      });
    }).listen(0, '127.0.0.1', function () { done({ url: 'http://127.0.0.1:' + server.address().port, close: function () { server.close(); } }); });
  });
}

/** Вигадана база: без неї кабінет показує знайомство. */
var DB = { version: 1, tutor: { name: 'Стенд', subject: 'Математика', defaultPrice: 500, defaultDuration: 60, currency: 'UAH', meetUrl: '' }, students: [], lessons: [], homeworks: [], payments: [], progress: [], roadmap: [], desk: [], mathmap: [], stumap: [], materials: [], notes: [], tginbox: [], boardat: [], daysoff: [], fillUntil: '2030-01-01' };

/* ============================================================
   Chrome
   ============================================================ */

var CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/** Власний Chrome без вікна → { send, js, size, shot, close, errors }. */
async function browser(dir) {
  var child = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=0',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', '--user-data-dir=' + path.join(dir, 'profile'), '--window-size=1300,900', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  var at = await new Promise(function (res, rej) {
    var s = '';
    child.stderr.on('data', function (d) { s += d; var m = /ws:\/\/([^/\s]+)/.exec(s); if (m) res('http://' + m[1]); });
    child.on('exit', function () { rej(new Error('Chrome не запустився: ' + s.slice(-300))); });
  });
  var tab = (await (await fetch(at + '/json')).json()).filter(function (t) { return t.type === 'page'; })[0], ws = new WebSocket(tab.webSocketDebuggerUrl), id = 0, waits = {}, errors = [];
  await new Promise(function (r) { ws.onopen = r; });
  ws.onmessage = function (e) {
    var m = JSON.parse(e.data);
    if (m.id && waits[m.id]) { waits[m.id](m); delete waits[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text);
  };
  function send(method, params) { return new Promise(function (res) { waits[++id] = res; ws.send(JSON.stringify({ id: id, method: method, params: params || {} })); }); }
  await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  return {
    send: send, errors: errors,
    js: async function (code) {
      var r = await send('Runtime.evaluate', { expression: '(async function () {' + code + '\n})()', awaitPromise: true, returnByValue: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception.description);
      return r.result.result.value;
    },
    size: async function (z) {
      await send('Emulation.setDeviceMetricsOverride', { width: z[0], height: z[1], deviceScaleFactor: 1, mobile: z[0] < 700 });
      await send('Emulation.setTouchEmulationEnabled', { enabled: z[0] < 700, maxTouchPoints: z[0] < 700 ? 5 : 1 });
    },
    shot: async function (box) {
      var r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.max(0, box[0]), y: Math.max(0, box[1]), width: box[2], height: box[3], scale: 1 } });
      return { w: Math.round(box[2]), h: Math.round(box[3]), b: Buffer.from(r.result.data, 'base64') };
    },
    close: async function () { await send('Browser.close'); child.kill(); }
  };
}

/* ============================================================
   Сторінки теми
   ============================================================ */

/* Кожне готове креслення шле «poster»: за ним і знаємо, що воно вже намальоване. */
var WATCH = 'window.__drawn = 0; window.addEventListener("message", function (e) { if (e.data && e.data.type === "poster") window.__drawn++; });';
/* Нерухомі смуги кабінету (меню телефона, шапка) затуляли б картку на довгому знімку. */
var CALM = 'var c = document.createElement("style"); c.textContent = ".m-tabs, .m-bar, .toast-root { display: none !important; } .tabs, .tr-side { position: static !important; }"; document.head.appendChild(c);';
/** Дочекатись, доки намалюється креслення поруч (рушій дошки — просто почекати). */
var DRAWN = 'for (var i = 0; i < 80; i++) { if (!document.querySelector(".tr-scene iframe") || window.__drawn) break; await new Promise(function (r) { setTimeout(r, 100); }); } await new Promise(function (r) { setTimeout(r, document.querySelector(".tr-draw") ? 1500 : 250); });';
var OPEN = 'for (var g = 0; g < 80; g++) { var b = document.querySelector("[data-act=tr-all]") || document.querySelector(".tr-help [data-act=tr-step]"); if (!b) break; b.click(); await new Promise(function (r) { setTimeout(r, 40); }); } if (document.activeElement) document.activeElement.blur();';
var WORDS = 'document.querySelectorAll("[data-act=tr-words]").forEach(function (_, i) { var b = document.querySelectorAll("[data-act=tr-words]")[i]; if (b && !document.querySelectorAll(".tr-words").length) b.click(); }); if (document.activeElement) document.activeElement.blur();';
/** Що на екрані зламане: сирий TeX, NaN, ширше за своє місце. */
var BROKEN = 'var t = document.querySelector("[data-tr-main]"), out = [], raw = /[\\\\$]|undefined|NaN|\\*\\*/.exec(t.textContent.replace(/Що показати\\?[^]*/, "")); if (raw) out.push("сире «" + t.textContent.substr(Math.max(0, raw.index - 20), 45).trim() + "»");' +
  't.querySelectorAll(".tr-ln, .tr-way, .tr-box, .tr-fig, .tr-q, .tr-text, .tr-words, .tr-steps li, .tr-hint, .tr-note").forEach(function (e) { if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline") out.push("ширше за екран: «" + e.textContent.trim().slice(0, 50) + "»"); });' +
  'if (document.documentElement.scrollWidth > innerWidth + 1) out.push("сторінка ширша за екран"); return out;';
function box(sel) { return 'var b = document.querySelector("' + sel + '").getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.width, b.height];'; }

function stage(B, url, id) {
  async function ready(sel) {
    for (var i = 0; i < 150; i++) { if (await B.js('return !!document.querySelector("' + sel + '");')) return; await wait(100); }
    throw new Error('сторінка не відкрилась: ' + await B.js('return document.body.innerText.slice(0, 300);'));
  }
  var P = {
    /** Кабінет із вигаданою базою, відкрито тему. */
    begin: async function (z) {
      await B.size(z);
      await B.send('Page.navigate', { url: url + '/blank.html' }); await wait(200);
      await B.js('localStorage.clear(); localStorage.setItem("mathhub.db.v1", ' + JSON.stringify(JSON.stringify(DB)) + '); sessionStorage.setItem("vektor.askedSignIn", "1");');
      await B.send('Page.navigate', { url: url + '/index.html#/trainer/' + id }); await wait(300);
      await ready('.tr-pip');
      await B.js(WATCH + CALM);
    },
    go: async function (tail) {
      await B.js('window.__drawn = 0; location.hash = "#/trainer/' + id + tail + '"; scrollTo(0, 0);'); await wait(150);
      await ready(tail && tail !== '/examples' ? '.tr-task' : '[data-tr-main]');
    },
    leaves: function () { return B.js('return document.querySelectorAll(".tr-pip").length;'); },
    leaf: async function (i) { await B.js('window.__drawn = 0; document.querySelectorAll(".tr-pip")[' + i + '].click(); if (document.activeElement) document.activeElement.blur();'); await wait(150); },
    broken: function () { return B.js(BROKEN); },
    shot: async function (sel) { return B.shot(await B.js(box(sel))); }
  };
  return P;
}

/* ============================================================
   Кілька знімків — одним
   ============================================================ */

/** Розкласти картинки в стовпчики заввишки не більше за high: [[{ i, x, y }…]…] — аркуші. */
function lay(shots, k, high) {
  var gap = 10, cols = Math.max(1, Math.floor(2200 / (Math.max.apply(null, shots.map(function (s) { return s.w; })) * k + gap))), pages = [], tops = null;
  shots.forEach(function (s, i) {
    var w = s.w * k + gap, h = s.h * k + gap, c = tops ? tops.indexOf(Math.min.apply(null, tops)) : 0;
    if (!tops || (tops[c] && tops[c] + h > high)) { pages.push([]); tops = new Array(cols).fill(0); c = 0; }
    pages[pages.length - 1].push({ i: i, x: c * w, y: tops[c] });
    tops[c] += h;
  });
  return pages;
}
async function montage(B, url, own, shots, k, file) {
  var out = [], pages = lay(shots, k, 1600);
  shots.forEach(function (s, i) { own['/shot' + i + '.png'] = ['image/png', s.b]; });
  for (var n = 0; n < pages.length; n++) {
    own['/montage.html'] = ['text/html; charset=utf-8', '<body style="margin:0;background:#888">' + pages[n].map(function (q) {
      var s = shots[q.i];
      return '<img src="/shot' + q.i + '.png" style="position:absolute;left:' + q.x + 'px;top:' + q.y + 'px;width:' + s.w * k + 'px;height:' + s.h * k + 'px">';
    }).join('')];
    var z = [0, 1].map(function (d) { return Math.ceil(Math.max.apply(null, pages[n].map(function (q) { var s = shots[q.i]; return d ? q.y + s.h * k : q.x + s.w * k; }))); });
    await B.size([Math.max(700, z[0]), z[1]]);
    await B.send('Page.navigate', { url: url + '/montage.html' });
    for (var i = 0; i < 100 && !(await B.js('return document.images.length === ' + pages[n].length + ' && Array.from(document.images).every(function (m) { return m.complete; });')); i++) await wait(50);
    var f = file + (pages.length > 1 ? '-' + (n + 1) : '') + '.png';
    fs.writeFileSync(f, (await B.shot([0, 0, z[0], z[1]])).b);
    out.push(f + ' — ' + pages[n].map(function (q) { return shots[q.i].t; }).join(', '));
  }
  return out;
}

/* ============================================================
   Що показати
   ============================================================ */

async function leaves(P, B, words) {
  var out = [], n = await P.leaves();
  for (var i = 0; i < n; i++) {
    await P.leaf(i);
    if (words && !(await B.js(WORDS + 'return !!document.querySelector(".tr-words");'))) continue;
    await B.js(DRAWN);
    out.push(Object.assign(await P.shot(words ? '[data-tr-main]' : '.tr-cols'), { t: 'аркуш ' + (i + 1) }));
  }
  return out;
}
var SHOW = {
  sheets: function (P, B) { return leaves(P, B, false); },
  words: function (P, B) { return leaves(P, B, true); },
  examples: async function (P, B) {
    await P.go('/examples');
    await B.js(OPEN + WORDS + DRAWN);
    return [Object.assign(await P.shot('[data-tr-main]'), { t: 'приклади' })];
  }
};
async function tasks(P, B, list, wide) {
  var out = [];
  for (var i = 0; i < list.length; i++) {
    await P.go('/' + list[i]);
    await B.js(OPEN + (wide ? 'var l = Array.from(document.querySelectorAll(".tr-line")).pop(); if (l) { window.__drawn = 0; l.click(); await new Promise(function (r) { setTimeout(r, 200); }); }' + DRAWN : ''));
    out.push(Object.assign(await P.shot(wide ? '.tr-cols' : '[data-tr-main]'), { t: list[i] }));
  }
  return out;
}
/** Самі креслення: кожне у вікні 360×420, як поруч із задачею. */
async function scenes(B, url, own, asks, z) {
  var X = require('./trainerscene.js'), W = z[0], H = z[1], lines = asks.map(function (q) { return q.line; }), cols = Math.min(lines.length, 6), L = lines.map(function (l) { return X.T.sceneFor(l, X.lib); });
  L.forEach(function (R, i) { if (!R.code) console.log(lines[i] + ' — ' + (R.draw ? 'креслить рушій дошки, дивіться в задачі' : 'не показано: ' + R.say)); });
  own['/grid.html'] = ['text/html; charset=utf-8', '<body style="margin:0;background:#888"><script>' + WATCH + 'var L = ' + JSON.stringify(L.map(function (R, i) { return [R.code || '', { step: Math.max(0, asks[i].step - 1) }]; })).replace(/</g, '\\u003c') + ';' +
    'window.addEventListener("message", function (e) { if (!e.data || e.data.type !== "ready") return; var f = Array.from(document.querySelectorAll("iframe")).filter(function (x) { return x.contentWindow === e.source; })[0]; f.contentWindow.postMessage({ type: "load", role: "tutor", page: true, code: L[+f.dataset.i][0], state: L[+f.dataset.i][1] }, "*"); });' +
    'L.forEach(function (c, i) { var f = document.createElement("iframe"); f.dataset.i = i; f.style.cssText = "position:absolute;border:0;background:#fff;width:' + W + 'px;height:' + H + 'px;left:" + (i % ' + cols + ') * ' + (W + 8) + ' + "px;top:" + Math.floor(i / ' + cols + ') * ' + (H + 8) + ' + "px"; f.src = "/scene.html"; document.body.appendChild(f); });</script>'];
  await B.size([Math.max(700, cols * (W + 8)), Math.ceil(lines.length / cols) * (H + 8)]);
  await B.send('Page.navigate', { url: url + '/grid.html' }); await wait(400);
  await B.js('for (var i = 0; i < 200 && window.__drawn < ' + lines.length + '; i++) await new Promise(function (r) { setTimeout(r, 100); }); await new Promise(function (r) { setTimeout(r, 600); });');
  return B.shot([0, 0, cols * (W + 8) - 8, Math.ceil(lines.length / cols) * (H + 8) - 8]);
}
/** Пройти все: аркуші, приклади, задачі — на широкому екрані й на телефоні. → [«390, 13.4: …»]. */
async function walk(P, B, D) {
  var bad = [];
  async function look(at) { (await P.broken()).forEach(function (s) { bad.push(at + ': ' + s); }); }
  for (var z of [WIDE, PHONE]) {
    await P.begin(z);
    for (var i = 0, n = await P.leaves(); i < n; i++) { await P.leaf(i); await B.js(WORDS); await look(z[0] + ', аркуш ' + (i + 1)); }
    await P.go('/examples'); await B.js(OPEN + WORDS); await look(z[0] + ', приклади');
    for (var t of D.ts) { await P.go('/' + t.n); await B.js(OPEN); await look(z[0] + ', ' + t.n); }
  }
  return bad;
}

/* ============================================================
   Запуск
   ============================================================ */

function say(list, good) { console.log(list.length ? list.join('\n') : good); return !list.length; }

function sayScan(P) {
  var R = scan(linesOf(P)), lines = Object.keys(R), bad = lines.filter(function (l) { return R[l].length; });
  return say(bad.map(function (l) { return l + '\n    ' + R[l].slice(0, 6).join('\n    ') + (R[l].length > 6 ? '\n    … ще ' + (R[l].length - 6) : ''); }), 'креслення: ' + lines.length + ', усі гаразд');
}

async function pictures(o, dir, D) {
  var own = { '/blank.html': ['text/html; charset=utf-8', ''], '/sw.js': ['text/javascript', ''] }, S = await serve(dir, own), B = await browser(dir), P = stage(B, S.url, o.id), z = o.phone ? PHONE : WIDE;
  var stop = setTimeout(function () { console.log('час вийшов'); process.exit(1); }, 280000), png = path.join(dir, o.what.replace(/[^\w.-]+/g, '_').slice(0, 40) + (o.phone ? '-phone' : '')), good = true;
  try {
    if (o.what === 'walk') good = say(await walk(P, B, D), 'пройдено: нічого не зламано');
    else if (o.what === 'scenes') { fs.writeFileSync(png + '.png', (await scenes(B, S.url, own, o.scenes, SIZES[o.phone ? 0 : 1])).b); console.log(png + '.png'); }
    else {
      await P.begin(z);
      var shots = SHOW[o.what] ? await SHOW[o.what](P, B) : await tasks(P, B, o.what.split(','), !o.phone);
      console.log((await montage(B, S.url, own, shots, o.phone ? 1 : 0.7, png)).join('\n'));
    }
  } finally {
    clearTimeout(stop);
    if (B.errors.length) { console.log('помилки сторінки:\n' + B.errors.slice(0, 5).join('\n')); good = false; }
    await B.close(); S.close();
  }
  return good;
}

/** Рядок запуску → { id, what, scenes: [{ line, step }], phone, dir }: рядок креслення впізнаємо за знаком чи пропуском у ньому. */
function asked(args) {
  var words = args.slice(1).filter(function (a) { return a.slice(0, 2) !== '--'; }), top = args.filter(function (a) { return /^--dir=/.test(a); })[0];
  var draw = words.filter(function (w) { return /[@=<>|\s]/.test(w); }).map(function (w) { var m = /^(.*?)\s+#(\d+)$/.exec(w); return { line: m ? m[1] : w, step: m ? +m[2] : 0 }; });
  return { id: args[0], what: draw.length ? 'scenes' : words[0] || 'check', scenes: draw, phone: args.indexOf('--phone') > 0, dir: top ? top.slice(6) : path.join(os.tmpdir(), 'trainer-look') };
}

async function main(args) {
  var o = asked(args), dir = path.join(path.resolve(o.dir), o.id.replace('/', '-'));
  var R = compose(o.id, dir);
  console.log(R.lines.join('\n'));
  if (!R.ok || o.what === 'check') return R.ok;
  var P = require('./trainer_build.js').parse(text(path.join(dir, 'src', o.id.split('/')[0], ('0' + o.id.split('/')[1]).slice(-2) + '.txt')));
  return o.what === 'scan' ? sayScan(P) : pictures(o, dir, P);
}

if (require.main === module) main(process.argv.slice(2)).then(function (ok) { process.exit(ok ? 0 : 1); }, function (e) { console.log(e.stack); process.exit(1); });

module.exports = { asked: asked, linesOf: linesOf, lay: lay, scan: scan, compose: compose };
