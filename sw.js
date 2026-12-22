/* Service worker: миттєве завантаження й робота без інтернету.

   Стратегія навмисно різна для різних типів запитів:
   - index.html — спершу мережа, щоб оновлення застосунку не «залипало»;
   - файли assets/ — віддаємо з кешу одразу, а свіжу версію тягнемо у фоні;
   - усе стороннє (курс НБУ) — не чіпаємо взагалі.

   Версію треба піднімати щоразу, коли змінюється склад файлів. */

var VERSION = 'vektor-v288';

/* Банк задач — окремий кеш: він не залежить від версії кабінету й не
   чиститься з кожним оновленням. Кожен файл банку приходить з відбитком
   вмісту в адресі (?h=…), тож застаріти не може. */
var BANK = 'vektor-bank';

/* Код і стилі кешуються з номером версії в адресі (app.js?v=112) — той
   самий номер, що в index.html і App.BUILD; піднімає всі три tools/bump.js. */
var V = VERSION.replace(/\D/g, '');

/* './index.html' тут немає: Cloudflare переадресовує його на './', і в кеш
   лягала б переадресація — а її браузер не віддає як сторінку, тож запуск
   без мережі показав би помилку замість кабінету. */
var PAGES = [
  './',
  './assets/icon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png'
];

/* Файл → його відбиток у цій версії (tools/sum.js). Новий файл дописують із
   порожнім '': відбитки щоразу ставить tools/bump.js. */
var CODE = {
  './assets/js/bootguard.js': '',
  './assets/js/sharejump.js': '',
  './assets/css/app.css': '',
  './assets/css/board.css': '',
  './assets/js/icons.js': '',
  './assets/js/utils.js': '',
  './assets/js/disk.js': '',
  './assets/js/store.js': '',
  './assets/js/vault.js': '',
  './assets/js/cloudconfig.js': '',
  './assets/js/serverswitch.js': '',
  './assets/js/cloud.js': '',
  './assets/js/journal.js': '',
  './assets/js/components.js': '',
  './assets/js/forms.js': '',
  './assets/js/rates.js': '',
  './assets/js/ics.js': '',
  './assets/js/gcal.js': '',
  './assets/js/tginbox.js': '',
  './assets/js/mathfmt.js': '',
  './assets/js/sheets-data.js': '',
  './assets/js/imagestore.js': '',
  './assets/js/imgrestore.js': '',
  './assets/js/oldserver.js': '',
  './assets/js/matfolder.js': '',
  './assets/js/diskcopy.js': '',
  './assets/js/boardhistory.js': '',
  './assets/js/boardsync.js': '',
  './share/engine/ops.js': '',
  './share/engine/visits.js': '',
  './assets/js/boardops.js': '',
  './assets/js/live.js': '',
  './assets/js/recsync.js': '',
  './assets/js/cloudimages.js': '',
  './assets/js/views-main.js': '',
  './assets/js/views-schedule.js': '',
  './assets/js/views-student.js': '',
  './assets/js/graphpanel.js': '',
  './assets/js/figures.js': '',
  './assets/js/figurepanel.js': '',
  './assets/js/figurecard.js': '',
  './assets/js/views-board.js': '',
  './assets/js/views-tg.js': '',
  './assets/js/bankseal.js': '',
  './assets/js/olymp.js': '',
  './assets/js/views-olymp.js': '',
  './assets/js/views-bank.js': '',
  './assets/js/views-formulas.js': '',
  './assets/js/mathmap-data.js': '',
  './assets/js/mathmap-extras.js': '',
  './assets/js/views-mathmap.js': '',
  './assets/js/app.js': '',
  // вантажаться не на старті, а коли знадобляться, — але без інтернету теж мають бути
  './assets/js/mathmap-content.js': '',
  './assets/js/formulas-algebra.js': '',
  './assets/js/formulas-trig.js': '',
  './assets/js/formulas-analysis.js': '',
  './assets/js/formulas-prob.js': '',
  './assets/js/formulas-plane.js': '',
  './assets/js/formulas-space.js': '',
  './assets/js/formulas-en-algebra.js': '',
  './assets/js/formulas-en-trig.js': '',
  './assets/js/formulas-en-analysis.js': '',
  './assets/js/formulas-en-prob.js': '',
  './assets/js/formulas-en-plane.js': '',
  './assets/js/formulas-en-space.js': '',
  './assets/js/shapefacts.js': '',
  './share/engine/constructions.js': '',
  './share/engine/plot.js': '',
  './share/engine/solids.js': '',
  './share/engine/points.js': '',
  './share/engine/board.js': '',
  './assets/js/fracviz.js': ''
};

/* Ці зберігаються, коли вперше знадобляться: великі або зрідка потрібні. */
var LATER = {
  './assets/js/beamer.js': '',
  './assets/js/pdfpages.js': '',
  './assets/vendor/mathjax/tex-svg-full.js': '',
  './assets/vendor/pdfjs/pdf.min.js': '',
  './assets/vendor/pdfjs/pdf.worker.min.js': ''
};

/** Відбиток файлу — той самий, що в tools/sum.js. */
function sumOf(bytes) {
  return crypto.subtle.digest('SHA-256', bytes).then(function (h) {
    return Array.from(new Uint8Array(h, 0, 8), function (b) { return (b + 256).toString(16).slice(1); }).join('');
  });
}

/* Номер в адресі — прохання, а не доказ: кілька секунд після викладки сервер
   ще віддає під новим номером попередній файл (так 22.12 прийшов стиль v287
   під ?v=288), а замість щойно доданого — сторінку кабінету. Збережене тут
   віддається без мережі до наступної версії, тож зберігаємо лише файл зі
   своїм відбитком. → чи збережено */
function keep(address, res) {
  var url = new URL(address, self.location.href), file = '.' + url.pathname;
  if (url.searchParams.get('v') !== V) return Promise.resolve(false);
  var copy = res.clone();
  return res.clone().arrayBuffer().then(sumOf).then(function (sum) {
    return sum === (CODE[file] || LATER[file]) && caches.open(VERSION)
      .then(function (c) { return c.put(address, copy); })
      .then(function () { return true; });
  });
}

/* Під час установки сервер віддавав чужі файли — отже, міг віддати їх і
   сторінці, яка саме відкривалась. */
var late = false;

/** Зберегти файл цієї версії; сервер ще не оновився — перепитати, до хвилини. */
function bring(address, times) {
  return fetch(address).then(function (res) { return keep(address, res); }).then(function (kept) {
    if (kept || !times) return;
    late = true;
    return new Promise(function (r) { setTimeout(r, 3000); }).then(function () { return bring(address, times - 1); });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION)
      // один недоступний файл не має валити всю установку
      .then(function (c) {
        return Promise.allSettled(PAGES.map(function (u) { return c.add(u); })
          .concat(Object.keys(CODE).map(function (f) { return bring(f + '?v=' + V, 20); })));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== BANK; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
      .then(function () { if (late) tellClients(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // курс НБУ й інші зовнішні — повз кеш

  // Файл банку з відбитком: кеш банку, мережа — лише вперше
  if (url.pathname.indexOf('/assets/bank/') >= 0 && url.searchParams.has('h')) {
    e.respondWith(
      caches.open(BANK).then(function (c) {
        return c.match(req).then(function (hit) {
          return hit || fetch(req).then(function (res) {
            if (res && res.status === 200) c.put(req, res.clone());
            return res;
          });
        });
      })
    );
    return;
  }

  // Сторінка й покажчик банку: свіжа версія важливіша за швидкість, кеш — запасний варіант
  /* Відкриття застосунку з іконки: свіжа сторінка важливіша, але не ціною
     порожнього екрана. Досі на слабкому сигналі кабінет стояв білим, поки
     мережа не відповість, — 10–30 с. Тепер чекаємо мережу 2,5 с, далі —
     збережена копія (її код — у тому самому кеші, і стара версія сама
     оновиться пізніше). У кеш кладемо лише справжню сторінку: не помилку,
     не переадресацію. */
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') ||
      url.pathname.endsWith('/assets/bank/manifest.json')) {
    /* Запасний кабінет — лише для самого кабінету. Сторінка уроку (/share)
       без власної копії чекає мережу: інакше учень на повільному інтернеті
       отримував кабінет репетитора з вікном входу замість дошки. */
    var cabinet = /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function fromCache() {
        caches.match(req)
          .then(function (r) { return r || (req.mode === 'navigate' && cabinet ? caches.match('./') : null); })
          .then(function (r) { if (!done) { done = true; resolve(r || fetch(req)); } });
      }
      var timer = setTimeout(fromCache, 2500);
      fetch(req).then(function (res) {
        clearTimeout(timer);
        if (res && res.ok && res.type === 'basic' && !res.redirected) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        if (!done) { done = true; resolve(res); }
      }).catch(function () { clearTimeout(timer); fromCache(); });
    }));
    return;
  }

  /* Код із номером версії в адресі: кеш одразу, без жодного запиту.

     Такий файл не може застаріти — нова версія має нову адресу, бо
     index.html завжди береться свіжим (див. вище), а чужого під цим номером
     тут не буває (див. keep). Раніше кожне відкриття
     кабінету перепитувало сервер про всі сорок файлів і чекало відповіді
     до півтори секунди — на мобільному інтернеті це й була пауза на старті. */
  if (isCode(url) && url.searchParams.has('v')) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          keep(req.url, res).catch(function () {});   // немає місця — сторінка однаково має свій файл
          return res;
        });
      })
    );
    return;
  }

  /* Код без номера версії (сторінка учня, старі вкладки): спершу мережа,
     кеш — запасний варіант.

     Раніше було навпаки — кеш одразу, а свіже підтягувалося у фоні. Через це
     кожна зміна показувалася аж наступного відкриття, і збоку це виглядало
     так, ніби її не зробили. Пояснення й смужка «є оновлення» проблему не
     знімали: людина відкриває сторінку й бачить старе.

     Мережа з обмеженням часу: якщо інтернет повільний або його немає,
     за секунду з половиною беремо кеш і працюємо далі. */
  if (isCode(url)) {
    e.respondWith(
      fromNetworkFirst(req).catch(function () {
        /* Кешу немає (перше відкриття на повільному інтернеті) — чекаємо
           мережу, а не віддаємо помилку: інакше сторінка учня без жодної
           причини падала на запасний, старий переглядач. */
        return caches.match(req).then(function (r) { return r || fetch(req); });
      })
    );
    return;
  }

  // Решта (картинки, іконки): кеш миттєво, оновлення у фоні
  e.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});

var NET_TIMEOUT = 1500;

/** Мережа з обмеженням часу; вдале — одразу в кеш. */
function fromNetworkFirst(req) {
  return new Promise(function (resolve, reject) {
    var settled = false;
    var timer = setTimeout(function () {
      if (!settled) { settled = true; reject(new Error('timeout')); }
    }, NET_TIMEOUT);

    fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        /* Вкладку могли не закривати годинами — тоді сторінка й далі
           виконує старий код. Помічаємо, що файл на сервері змінився,
           і пропонуємо оновитися. */
        caches.match(req).then(function (old) {
          if (old && stamp(old) !== stamp(res)) tellClients();
          return caches.open(VERSION).then(function (c) { c.put(req, copy); });
        });
      }
      if (!settled) { settled = true; clearTimeout(timer); resolve(res); }
    }).catch(function (err) {
      if (!settled) { settled = true; clearTimeout(timer); reject(err); }
    });
  });
}

function isCode(url) {
  return /\.(js|css)$/.test(url.pathname);
}

/** Ознака версії файлу — те, що дає сервер: ETag або дата зміни. */
function stamp(res) {
  return (res.headers.get('etag') || '') + '|' + (res.headers.get('last-modified') || '');
}

var told = false;
function tellClients() {
  if (told) return;          // одного повідомлення на завантаження досить
  told = true;
  self.clients.matchAll().then(function (cs) {
    cs.forEach(function (c) { c.postMessage('assets-updated'); });
  });
}

/* Дозволяє сторінці попросити негайне оновлення. */
self.addEventListener('message', function (e) {
  if (e.data === 'skip-waiting') self.skipWaiting();
});
