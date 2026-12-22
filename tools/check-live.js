/* Перевірка після розгортання: чи живий сайт віддає одну версію.

     node tools/check-live.js [номер] [адреса сайту]

   Номер версії живе в sw.js, у App.BUILD (app.js) і в адресах index.html.
   Якщо на сервер поїхала лише частина (sw.js новий, app.js старий),
   кожна відкрита вкладка вважає свій код застарілим і перезавантажується
   по колу. Так сталося з v154: app.js не потрапив у коміт. Цей скрипт
   ловить таке одразу після викладки. Без номера — просто звіряє частини
   між собою; з номером — ще й чекає, поки сайт віддасть саме його.

   Самих номерів замало: 22.12 усі чотири вже були v288, а стиль сервер ще
   кілька секунд віддавав із v287. Тому звіряється й кожен файл — за його
   відбитком у sw.js, як це робить браузер. */

'use strict';

var sum = require('./sum.js');

var SITE = process.argv[3] || 'https://mathhub-7dw.pages.dev/';
var web = require(new URL(SITE).protocol.slice(0, -1));
var agent = new web.Agent({ keepAlive: true, maxSockets: 6 });
var want = process.argv[2] ? Number(process.argv[2]) : null;

function get(url) {
  return new Promise(function (resolve, reject) {
    web.get(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'nc=' + Date.now(), {
      agent: agent, headers: { 'Cache-Control': 'no-cache' }
    }, function (res) {
      var parts = [];
      res.on('data', function (c) { parts.push(c); });
      res.on('end', function () { var bytes = Buffer.concat(parts); resolve({ sum: sum(bytes), body: bytes.toString('utf8') }); });
    }).on('error', reject);
  });
}

/** Файли, які сайт віддає не такими, як записано в його ж sw.js. */
function strangers(sw, v) {
  var files = [];
  sw.replace(/'\.\/([^']+)': '([0-9a-f]*)'/g, function (_, f, s) { files.push({ name: f, sum: s }); });
  return Promise.all(files.map(function (f) { return get(SITE + f.name + '?v=' + v); })).then(function (got) {
    return files.filter(function (f, i) { return got[i].sum !== f.sum; }).map(function (f) { return f.name; });
  });
}

function once() {
  return Promise.all([get(SITE + 'sw.js'), get(SITE)]).then(function (r) {
    var sw = (/vektor-v(\d+)/.exec(r[0].body) || [])[1];
    var html = r[1].body;
    var appV = (/assets\/js\/app\.js\?v=(\d+)/.exec(html) || [])[1];
    var shareP = get(SITE + 'share');          // /share.html Cloudflare переадресовує сюди
    return Promise.all([get(SITE + 'assets/js/app.js?v=' + appV), shareP, strangers(r[0].body, sw)]).then(function (r2) {
      var build = (/App\.BUILD = 'v(\d+)'/.exec(r2[0].body) || [])[1];
      var engine = (/var ENGINE_V = (\d+);/.exec(r2[1].body) || [])[1];
      return { sw: Number(sw), html: Number(appV), build: Number(build), engine: Number(engine), old: r2[2] };
    });
  });
}

function same(v) { return v.sw && v.sw === v.html && v.sw === v.build && v.sw === v.engine && !v.old.length; }

var tries = 0;
(function loop() {
  once().then(function (v) {
    var line = 'sw.js v' + v.sw + ' · index.html v' + v.html + ' · App.BUILD v' + v.build + ' · share.html v' + v.engine +
      (v.old.length ? ' · не ті файли: ' + v.old.join(', ') : '');
    if (same(v) && (!want || v.sw === want)) { console.log('Гаразд: ' + line); process.exit(0); }
    // розгортання ще йде (сайт віддає частини різних версій) — чекаємо до 5 хв
    if (want && tries < 30) {
      tries++;
      return setTimeout(loop, 10000);
    }
    console.error('РОЗБІЖНІСТЬ: ' + line);
    console.error('Якась частина версії не поїхала на сервер — перевірте, чи все закомічено (git status).');
    process.exit(1);
  }).catch(function (e) {
    if (tries++ < 3) return setTimeout(loop, 5000);
    console.error('Сайт не відповів:', e && e.message);
    process.exit(2);
  });
})();
