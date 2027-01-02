/* Service worker: миттєве завантаження й робота без інтернету.

   Стратегія навмисно різна для різних типів запитів:
   - index.html — спершу мережа, щоб оновлення застосунку не «залипало»;
   - файли assets/ — віддаємо з кешу одразу, а свіжу версію тягнемо у фоні;
   - усе стороннє (курс НБУ) — не чіпаємо взагалі.

   Версію треба піднімати щоразу, коли змінюється склад файлів. */

var VERSION = 'vektor-v353';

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
  './assets/js/bootguard.js': 'e63adaa97ec9f5fd',
  './assets/js/sharejump.js': '63ddf99ffa872f53',
  './assets/css/app.css': '06860c3051437e79',
  './assets/css/board.css': '801da2a8e795ab70',
  './assets/css/trainer.css': '1ea93579c3d65191',
  './assets/css/mentor.css': 'f710aed25cb3db26',
  './assets/css/promo.css': '35e0cb1a3b1c572a',
  './assets/css/study.css': 'f23fe6bfac58f0bc',
  './assets/js/icons.js': 'b9e7794dbb41496e',
  './assets/js/utils.js': '6dd6bd486e4e3251',
  './assets/js/disk.js': '2fdfde91b94ed824',
  './assets/js/store.js': '4904a99fc2b58e6c',
  './assets/js/vault.js': '90da68c317442696',
  './assets/js/cloudconfig.js': 'c9c0a21ed9ee9aff',
  './assets/js/serverswitch.js': '798fd70df26a5dc4',
  './assets/js/cloud.js': '362aa1cebc0b001e',
  './assets/js/journal.js': '56900aa5a7d5a7af',
  './assets/js/components.js': '711552fca1dd6248',
  './assets/js/forms.js': '50d6760bd45e3083',
  './assets/js/rates.js': 'ff30141b207ae297',
  './assets/js/tginbox.js': '6264272d5fe4fd8e',
  './share/engine/frac.js': 'fde02427454b1821',
  './assets/js/mathfmt.js': 'bb60f9753207e4f7',
  './assets/js/sheets-data.js': 'f9cc81e09e4c0eb3',
  './assets/js/imagestore.js': 'bab35e8ed4553f8b',
  './assets/js/imgrestore.js': 'c9a72caf1b1f8371',
  './assets/js/oldserver.js': '0f7bbccef92a5aec',
  './assets/js/matfolder.js': '47ea71832d5bece1',
  './assets/js/diskcopy.js': 'f9015e87eaf8a68b',
  './assets/js/boardhistory.js': '25046491b4913c21',
  './assets/js/boardsync.js': '12e006e1ff366628',
  './share/engine/ops.js': '19bc2961272560be',
  './share/engine/visits.js': '7300708eee1f05a1',
  './assets/js/boardops.js': '671626d1b04e03be',
  './assets/js/live.js': '5905072b22fbdaa3',
  './assets/js/recsync.js': '2647fa5c43f70817',
  './assets/js/cloudimages.js': '4687bc4e67080465',
  './assets/js/views-main.js': 'd0afea61220cd42d',
  './assets/js/views-schedule.js': 'd3cd25f86072788a',
  './assets/js/views-student.js': 'ea4e167bdcc62dd7',
  './assets/js/graphpanel.js': '82122d9912166591',
  './assets/js/trigpanel.js': '8ac132ae2d8efe42',
  './assets/js/intervalpanel.js': 'f11c4c17999b64ff',
  './assets/js/texink.js': '14e97471d21b5aba',
  './assets/js/formulasearch.js': '507265f2593bee2f',
  './assets/js/formulapanel.js': '850abb2faf4f23cb',
  './assets/js/figures.js': '71d31ea1a4e70a8d',
  './assets/js/figurepanel.js': 'a913ed49e9f90b61',
  './assets/js/figurecard.js': '3efbfd162828a594',
  './assets/js/clipimage.js': '16aae252ba0516d1',
  './assets/js/views-board.js': 'bb96ff2bd5402867',
  './assets/js/sheetmaker.js': 'd286f6cae1dcaa63',
  './assets/js/mentor.js': '0a1c5b14822053d6',
  './assets/js/cover.js': '3c115ec1f6c1dac1',
  './assets/js/promo.js': 'c31ae17487f5ce1c',
  './assets/js/study.js': 'e373d5e3b8c251c0',
  './assets/js/views-asks.js': '9638f8d45ef2ba5b',
  './assets/js/views-tg.js': 'd1b092215b00e2c7',
  './assets/js/bankseal.js': '37fc40b304ac41e2',
  './assets/js/olymp.js': '5883e59f840108af',
  './assets/js/views-olymp.js': 'da86b2344d307fd3',
  './assets/js/views-bank.js': '1b9481d1e068345a',
  './assets/js/views-formulas.js': 'f9bdb12647c8829c',
  './assets/js/mathmap-data.js': '700790e87ccf377f',
  './assets/js/mathmap-extras.js': 'ca128826134cc8bf',
  './assets/js/views-mathmap.js': 'f5be2b421a5f26ae',
  './assets/js/lessonink.js': 'd899ec699e1200da',
  './assets/js/lessontopics.js': 'cbf981a03e82dd8f',
  './assets/js/topicart.js': '0000000000000000',
  './assets/js/prep.js': 'b7a7611ecb187300',
  './assets/js/app.js': '8959f1299fec9ad6',
  // вантажаться не на старті, а коли знадобляться, — але без інтернету теж мають бути
  './assets/js/mathmap-content.js': 'abd0d45a8209f0f8',
  './assets/js/formulas-algebra.js': 'c1b20e8df25d059a',
  './assets/js/formulas-trig.js': '9fb44d081be46a08',
  './assets/js/formulas-analysis.js': '0f4154b0654a668c',
  './assets/js/formulas-prob.js': '6566cc4a9e79c2d2',
  './assets/js/formulas-plane.js': '113747c58cf8677c',
  './assets/js/formulas-space.js': '359d51de1e535b30',
  './assets/js/formulas-more.js': 'ca3534831c7c6c1f',
  './assets/js/formulas-en-algebra.js': '3e70c03136c66232',
  './assets/js/formulas-en-trig.js': '66ec121a27d8e164',
  './assets/js/formulas-en-analysis.js': 'e32c004fc272c0af',
  './assets/js/formulas-en-prob.js': 'a6b87491ffc66778',
  './assets/js/formulas-en-plane.js': '2b2a0c4045698224',
  './assets/js/formulas-en-space.js': '53f656fe91dbcbe1',
  './assets/js/formulas-en-more.js': 'fdca3226500dfe95',
  './assets/js/shapefacts.js': '93702f06fa4dd1f0',
  './share/engine/constructions.js': '308174b746de35d8',
  './share/engine/plot.js': 'b4b2fa120e9a1923',
  './share/engine/relation.js': 'e4687414b2173b37',
  './share/engine/locus.js': 'be2310070f7e9fe0',
  './share/engine/planesys.js': '763e4c09ce2086e5',
  './share/engine/params.js': 'cb590c40d8a13384',
  './share/engine/solids.js': '2108dfcda650d4c7',
  './share/engine/unfold.js': 'bac613b05fc031e3',
  './share/engine/factors.js': '99829a7e46f5a812',
  './share/engine/intervals.js': '08d93acc35927778',
  './share/engine/trig.js': '8ac48d7e7dfc8b26',
  './share/engine/trigarc.js': 'd5e9aebe248b7c7e',
  './share/engine/tidy.js': 'b560d46f3f7a2372',
  './assets/js/handwriting-data.js': 'ed39787a0eea2baf',
  './assets/js/handwriting.js': 'bda7dcdc421684e1',
  './share/engine/valtable.js': '7f31cef4f9c42d72',
  './share/engine/turn.js': '32b1aebea06cf31f',
  './share/engine/points.js': 'c055739719858412',
  './share/engine/asks.js': '412bed012e62cef4',
  './share/engine/board.js': '473f8b2c2b0b5a83',
  './assets/js/fracviz.js': 'd51d9572d57b064e',
  './assets/js/spans.js': '6e8fe2a596f0c604',
  './assets/js/trainer.js': '086d7275f9ec775f',
  './assets/js/trainer-scenes.js': 'bcdda17c032dbd3d',
  './assets/js/views-trainer.js': '652de213727b896e'
};

/* Ці зберігаються, коли вперше знадобляться: великі або зрідка потрібні. */
var LATER = {
  './assets/js/beamer.js': '3d9e586c12a7994f',
  './assets/js/sheet.js': '26230b14779de336',
  './assets/js/sheetcheck.js': 'ac608f9c1e96cd12',
  './assets/js/pdfpages.js': '644d79c32999ed38',
  './assets/vendor/mathjax/tex-svg-full.js': 'a4354ff94fd868ae',
  './assets/vendor/pdfjs/pdf.min.js': '5b5799e6f8c68066',
  './assets/vendor/pdfjs/pdf.worker.min.js': 'feabdf309770ed24'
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
