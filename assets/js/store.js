/* Сховище: модель даних, localStorage, вибірки */
(function () {
  'use strict';

  var KEY = 'mathhub.db.v1';

  /* Дошки лежать окремо від решти бази — і тут, і на сервері.

     Раніше все було одним документом: кожен штрих на дошці означав «перепиши
     всю базу цілком». Через це помилка в будь-якому іншому місці забирала
     дошку заразом, а пристрій із давніми даними приносив старе про все одразу.
     Тепер запис дошки не торкається учнів і фінансів, а запис бази не
     торкається дошок. */
  var BOARDS_KEY = 'mathhub.boards.v1';          // давній формат: усі дошки одним записом
  /* Кожна дошка — окремим записом, плюс список їхнього порядку. Коли дошки
     лежали одним записом, збереження після кожного штриха переписувало всі
     дошки разом — 5 МБ і 70–200 мс заморозки, і олівець підвисав. Тепер
     переписується лише змінена дошка. Давній запис не стирається: з нього
     дочитується те, чого раптом бракує в новому. */
  var BOARD_PREFIX = 'mathhub.board:';
  var BOARD_ORDER = 'mathhub.boards.order';
  var U = window.U;

  var S = {};

  /* ============================================================
     Довідники
     ============================================================ */

  S.COLORS = ['#1358F5', '#7A5AF8', '#17B26A', '#F79009', '#E5484D',
              '#06AED4', '#DD2590', '#5C6C8A', '#8B5CF6', '#0E9F5B'];

  S.LESSON_STATUS = {
    planned:   { label: 'Заплановано', badge: 'badge',         slot: '' },
    done:      { label: 'Проведено',   badge: 'badge--green',  slot: 'slot--done' },
    moved:     { label: 'Перенесено',  badge: 'badge--violet', slot: 'slot--moved' },
    cancelled: { label: 'Скасовано',   badge: 'badge--grey',   slot: 'slot--cancelled' },
    missed:    { label: 'Пропуск',     badge: 'badge--red',    slot: 'slot--missed' }
  };

  /** Статуси, які не займають місце в розкладі й не йдуть у гроші. */
  S.INACTIVE_STATUS = ['cancelled', 'moved'];

  S.HW_STATUS = {
    assigned:  { label: 'Задано',      badge: 'badge--amber' },
    submitted: { label: 'Здано',       badge: 'badge--violet' },
    checked:   { label: 'Перевірено',  badge: 'badge--green' },
    skipped:   { label: 'Не виконано', badge: 'badge--red' }
  };

  S.TOPICS = [
    'Числа і вирази',
    'Рівняння і нерівності',
    'Функції та графіки',
    'Числові послідовності',
    'Тригонометрія',
    'Похідна та її застосування',
    'Інтеграл і первісна',
    'Планіметрія',
    'Стереометрія',
    'Координати і вектори',
    'Комбінаторика, ймовірність, статистика',
    'Текстові задачі та відсотки'
  ];

  /* Порядок тем у підготовці. Не абетковий і не той, що в S.TOPICS:
     тут теми стоять так, як їх реально проходять — спершу те, без чого
     не піде далі (вирази, рівняння), і аж потім те, що на них спирається. */
  S.ROADMAP_TEMPLATES = {
    nmt: [
      'Числа і вирази',
      'Рівняння і нерівності',
      'Текстові задачі та відсотки',
      'Функції та графіки',
      'Числові послідовності',
      'Тригонометрія',
      'Похідна та її застосування',
      'Інтеграл і первісна',
      'Планіметрія',
      'Стереометрія',
      'Координати і вектори',
      'Комбінаторика, ймовірність, статистика',
      'Повторення і пробні тести'
    ],
    dpa: [
      'Числа і вирази',
      'Рівняння і нерівності',
      'Текстові задачі та відсотки',
      'Функції та графіки',
      'Планіметрія',
      'Стереометрія',
      'Повторення і пробні тести'
    ]
  };

  /** Який шаблон пасує цій цілі. Нічого не вгадали — беремо теми як є. */
  S.roadmapTemplateFor = function (goal) {
    var g = String(goal || '').toLowerCase();
    if (g.indexOf('нмт') > -1 || g.indexOf('зно') > -1 || g.indexOf('вступ') > -1) {
      return S.ROADMAP_TEMPLATES.nmt;
    }
    if (g.indexOf('дпа') > -1) return S.ROADMAP_TEMPLATES.dpa;
    return S.TOPICS.slice();
  };

  /** Підказки для поля «Ціль». Користувач може вписати будь-що своє. */
  S.GOALS = ['НМТ-2026', 'НМТ-2027', 'НМТ-2028', 'ДПА', 'Шкільна програма',
             'Олімпіади', 'Вступ до вишу', 'Підготовка до SAT', 'Іспит IB / A-level',
             'Наздогнати клас', 'Математика для себе'];

  /** Стандартні цілі + усі власні, які вже трапляються в учнів. */
  S.allGoals = function () {
    var out = S.GOALS.slice();
    (db ? db.students : []).forEach(function (s) {
      if (s.goal && out.indexOf(s.goal) < 0) out.push(s.goal);
    });
    return out;
  };

  /* ============================================================
     Стан
     ============================================================ */

  var db = null;

  function blank() {
    return {
      version: 1,
      tutor: { name: 'Микита', subject: 'Математика', defaultPrice: 500, defaultDuration: 60,
               currency: 'UAH', meetUrl: '' },
      students: [],
      lessons: [],
      homeworks: [],
      payments: [],
      progress: [],   // {id, studentId, topic, level 0..100, updatedAt}
      roadmap: [],    // {id, studentId, title, topic, status, due, note, ord}
      desk: [],       // мої власні справи: {id, title, note, status, tag}
      mathmap: [],    // моя карта математики: {id: тема, s: 0..3, note, at}
      stumap: [],     // карта учня: {id: учень~тема, studentId, topic, s: 0..3, note, at}
      materials: [],
      notes: [],
      tginbox: [],    // завдання з Telegram: {id: tg+update_id, photo, text, tag, at, used} (tginbox.js)
      boardat: [],    // де лишили дошку: {id: урок, sl: слайд, at} — для інших пристроїв (S.rememberSlide)
      daysoff: [],    // вихідні: {id: '2026-12-29'} (S.toggleDayOff)
      trainer: [],    // тренажер за підручниками: {id: 'a8.1', t, th, …} — запис на пункт (S.trainerMark)
      boards: []      // {id, lessonId, slides:[{id,title,bg,items:[]}], updatedAt}
    };
  }

  /* ============================================================
     Коли прочитати не вдалося
     ============================================================

     Головне правило всього сховища: «я не зміг прочитати» ніколи не означає
     «там порожньо». Раніше означало — і саме через це зникали дошки. Якщо
     розбір збереженого падав, програма бралася за порожню базу й одразу
     записувала її поверх нечитаного. Один невдалий запуск — і на пристрої
     не лишалося нічого, причому назавжди, бо оригінал уже затерто.

     Тепер невдале читання забороняє запис. Дані лишаються на диску такими,
     якими були, і їх ще можна врятувати. Заборона окрема для документа й
     для дошок: якщо не прочиталися лише дошки, решта програми має
     працювати. */
  var readFailed = { doc: false, boards: false };

  S.readFailed = function () { return { doc: readFailed.doc, boards: readFailed.boards }; };

  var warned = false;
  function warnBlocked() {
    if (warned) return;
    warned = true;
    console.warn('Збережені дані не прочиталися — запис на цьому пристрої зупинено, щоб їх не затерти');
  }

  S.load = function () {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }

    if (raw) {
      try {
        db = JSON.parse(raw);
        var b = blank();
        Object.keys(b).forEach(function (k) { if (db[k] === undefined) db[k] = b[k]; });
        adoptBoardsStore(db);
        return db;
      } catch (e) {
        /* Запис є, але не читається. Це не порожня база — це пошкоджена,
           і найгірше, що можна зробити, — записати поверх неї порожню. */
        console.warn('Збережені дані не прочиталися:', e);
        readFailed.doc = true;
        readFailed.boards = true;
        db = blank();
        warnBlocked();
        return db;
      }
    }

    /* Порожній браузер. Демо-дані показуємо лише тоді, коли синхронізації немає:
       інакше свіжий браузер (чи інший браузер на тому самому комп'ютері)
       вигадав би шістьох неіснуючих учнів, і після входу вони — як щойно
       створені, тобто «новіші» — могли б поїхати на сервер поверх справжніх.
       Коли синхронізація налаштована, чекаємо на справжні дані з сервера. */
    var syncReady = !!(window.CLOUD_CONFIG && window.CLOUD_CONFIG.url && window.CLOUD_CONFIG.anonKey);
    db = syncReady ? blank() : seed();
    S.save();
    return db;
  };

  /**
   * Підставити дошки з їхнього власного сховища.
   *
   * Якщо окремого сховища ще немає — це перше відкриття після поділу:
   * забираємо дошки з документа й одразу відкладаємо їх на нове місце.
   * Ті, що лишилися в документі, не чіпаємо: вони знадобляться, якщо
   * доведеться відкрити цю базу старою версією програми.
   */
  function diskGet(k) { return window.Disk ? Disk.get(k) : localStorage.getItem(k); }
  function diskSet(k, v) {
    if (window.Disk) { Disk.set(k, v); return; }
    if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  }
  function diskKeys(prefix) {
    if (window.Disk && Disk.keys) return Disk.keys(prefix);
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(prefix) === 0) out.push(k);
    }
    return out;
  }
  function boardKey(b) { return b && (b.lessonId || b.id); }

  /** Дошки з окремих записів. null — нового формату ще немає. Кидає, якщо не розібрався. */
  function readSplitBoards() {
    var order = diskGet(BOARD_ORDER);
    if (!order) return null;
    var ids = JSON.parse(order);
    if (!Array.isArray(ids)) throw new Error('очікувався список дошок');
    var list = [], seen = {}, missing = [];
    ids.forEach(function (id) {
      var raw = diskGet(BOARD_PREFIX + id);
      if (raw) { list.push(JSON.parse(raw)); seen[id] = 1; } else missing.push(id);
    });
    // записані окремо, але не внесені в порядок — запис міг перерватися
    diskKeys(BOARD_PREFIX).forEach(function (key) {
      var id = key.slice(BOARD_PREFIX.length);
      if (seen[id]) return;
      var raw = diskGet(key);
      if (raw) { list.push(JSON.parse(raw)); seen[id] = 1; }
    });
    // чого бракує — з давнього спільного запису
    if (missing.length) {
      var old = [];
      try { old = JSON.parse(diskGet(BOARDS_KEY) || '[]') || []; } catch (e) { old = []; }
      old.forEach(function (b) {
        var id = boardKey(b);
        if (id && !seen[id] && missing.indexOf(id) >= 0) { list.push(b); seen[id] = 1; }
      });
      boardsDirty = true;                  // дописати його вже окремими записами
    }
    return list;
  }

  function adoptBoardsStore(doc) {
    if (window.Disk && Disk.broken()) {
      // дошки лежать в IndexedDB, який зараз не читається, — «порожньо» тут не правда
      readFailed.boards = true;
      doc.boards = [];
      warnBlocked();
      return;
    }
    try {
      var split = readSplitBoards();
      if (split) { doc.boards = split; return; }
    } catch (e) {
      console.warn('Дошки не прочиталися:', e);
      readFailed.boards = true;
      doc.boards = [];
      warnBlocked();
      return;
    }

    var raw = null;
    try { raw = window.Disk ? Disk.get(BOARDS_KEY) : localStorage.getItem(BOARDS_KEY); } catch (e) { raw = null; }

    if (raw) {
      /* Запис про дошки є. Далі можливі лише два кінці: або ми його
         прочитали, або не чіпаємо нічого. Третього — «вважати, що дошок
         немає» — не існує: саме він і стирав їх усі разом. */
      try {
        var arr = JSON.parse(raw);
        // прочитано з давнього формату — наступне збереження перекладе в новий
        if (Array.isArray(arr)) { doc.boards = arr; boardsDirty = true; return; }
        throw new Error('очікувався список дошок');
      } catch (e) {
        console.warn('Дошки не прочиталися:', e);
        readFailed.boards = true;
        doc.boards = [];          // у памʼяті порожньо, але на диск це не поїде
        warnBlocked();
        return;
      }
    }

    // запису немає взагалі — це справді перший запуск або перенесення зі старого документа
    doc.boards = Array.isArray(doc.boards) ? doc.boards : [];
    boardsDirty = true;
  }

  /* Дошки серіалізуються окремо й лише коли справді змінилися: інакше
     збереження одного учня щоразу переписувало б усі дошки цілком.
     boardsDirty — переписати всі; dirtyIds — лише названі. */
  var boardsDirty = false;
  var dirtyIds = {};
  var writtenOrder = null;

  /** Сказати сховищу, що дошка (id) або всі дошки змінилися повз S.saveBoard. */
  S.touchBoards = function (id) {
    if (id) dirtyIds[id] = 1; else boardsDirty = true;
  };

  function writeBoards() {
    var ids = db.boards.map(boardKey);
    var order = JSON.stringify(ids);
    if (boardsDirty) {
      db.boards.forEach(function (b) { diskSet(BOARD_PREFIX + boardKey(b), JSON.stringify(b)); });
      diskKeys(BOARD_PREFIX).forEach(function (key) {
        if (ids.indexOf(key.slice(BOARD_PREFIX.length)) < 0) diskSet(key, null);
      });
    } else {
      Object.keys(dirtyIds).forEach(function (id) {
        var b = null;
        for (var i = 0; i < db.boards.length; i++) if (boardKey(db.boards[i]) === id) { b = db.boards[i]; break; }
        diskSet(BOARD_PREFIX + id, b ? JSON.stringify(b) : null);
      });
    }
    // порядок — останнім: окремі записи дошок лягають раніше за список
    if (boardsDirty || order !== writtenOrder) { diskSet(BOARD_ORDER, order); writtenOrder = order; }
    boardsDirty = false;
    dirtyIds = {};
  }

  /* Хто хоче знати про зміни в базі. Потрібно тому, що портал учня —
     це знімок даних на сервері, і його треба переробляти сам, а не
     чекати, поки репетитор згадає натиснути «Оновити». */
  var saveHooks = [];
  S.onSave = function (fn) { if (typeof fn === 'function') saveHooks.push(fn); };

  var lastSaveFailed = false;

  /** Чи останній запис у браузер не вдався — тоді свіжі дані лише в пам'яті. */
  S.lastSaveFailed = function () { return lastSaveFailed; };

  /* Останній записаний документ бази (без дошок). За ним обмін записами
     одразу бачить, що змінилися лише дошки, і не перебирає всіх учнів. */
  var lastDoc = '';
  S.lastDoc = function () { return lastDoc; };

  /** База без дошок — як вона лягає в браузер і їде на сервер. */
  S.docJSON = function () {
    var doc = {};
    Object.keys(db).forEach(function (k) { if (k !== 'boards') doc[k] = db[k]; });
    return JSON.stringify(doc);
  };

  S.save = function () {
    try {
      /* Нечитане не перезаписуємо. У памʼяті зараз порожньо не тому, що
         даних немає, а тому, що ми їх не розібрали, — і запис звідси стер
         би оригінал остаточно. */
      if (readFailed.doc) { warnBlocked(); return; }

      lastDoc = S.docJSON();
      localStorage.setItem(KEY, lastDoc);
      lastSaveFailed = false;

      var anyDirty = boardsDirty || Object.keys(dirtyIds).length > 0;
      if (anyDirty && !readFailed.boards) {
        writeBoards();
      } else if (anyDirty) {
        warnBlocked();
      }
    } catch (e) {
      /* Не щоразу: при переповненому сховищі кожна дія давала нове червоне
         вікно, і посеред уроку ними засипало весь екран. Раз на 10 хвилин
         досить, щоб знати; дані тим часом ідуть на сервер із пам'яті. */
      lastSaveFailed = true;
      console.warn('S.save (локально не записалось, на сервер іде з памʼяті):', e);
    }
    // збій в одному слухачі не має валити збереження
    saveHooks.forEach(function (fn) {
      try { fn(); } catch (e) { console.warn('onSave:', e); }
    });
  };

  S.db = function () { return db; };

  S.reset = function () {
    db = seed(); boardsDirty = true; S.save();
    if (window.ImgStore && window.ImgStore.available()) window.ImgStore.gc([]);
  };

  S.wipe = function () {
    var R = window.RecSync;
    var syncing = !!(R && window.Cloud && Cloud.available() && Cloud.signedIn());
    var keepTutor = db && db.tutor;
    if (syncing) {
      /* З обміном «очистити» — отже, всюди. Досі база заміщувалась порожньою
         лише тут: сервер про видалення не знав, і наступне читання
         привозило все назад (або воно лишалось на інших пристроях). Кожен
         запис — «видалено» поіменно, кожна дошка — повним шляхом. */
      var gone = [];
      R.KINDS.forEach(function (kind) {
        if (kind === 'meta') return;
        (db[kind] || []).forEach(function (rec) { if (rec && rec.id) gone.push([kind, rec.id]); });
      });
      // одним записом черги, а не тисячею: кожен окремий перезаписував усю чергу
      if (R.markDeletedMany) R.markDeletedMany(gone);
      else gone.forEach(function (x) { R.markDeleted(x[0], x[1]); });
      S.removeBoards((db.boards || []).map(function (b) { return b && b.lessonId; }).filter(Boolean));
    }
    db = blank();
    // профіль і налаштування — не «дані» учнів: порожній профіль затер би справжній на всіх пристроях
    if (syncing && keepTutor) db.tutor = keepTutor;
    boardsDirty = true; S.save();
    if (window.ImgStore && window.ImgStore.available()) window.ImgStore.gc([]);
  };

  /* Службове поле обміну дошок (_sync) у файл не йде: воно подвоює розмір і
     має сенс лише для цього браузера. */
  function noSync(k, v) { return k === '_sync' ? undefined : v; }
  /* Без відступів: з ними текст удвічі більший (на 50 МБ дошок — 82 МБ),
     а читати файл людині все одно не треба. */
  S.exportJSON = function () { return JSON.stringify(db, noSync); };

  /* Щоденна страхова копія — база без дошок. Дошки бережуться окремо
     (журнал на сервері, історія дошки), а з ними копія важила 82 МБ, і
     телефон, складаючи її на старті, падав («Aw, Snap!») — щоразу. */
  S.safetyJSON = function () { return S.docJSON(); };

  /**
   * Замінити базу вмістом документа.
   *
   * keepBoards — для синхронізації. Документ на сервері дошок більше не
   * містить: вони їдуть окремо. Без цього прапорця прийняття версії з
   * іншого пристрою стирало б усі дошки, бо в документі їх просто немає.
   * Файл резервної копії, навпаки, дошки містить — і має право їх замінити.
   */
  S.importJSON = function (text, opts) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.students)) throw new Error('Файл не схожий на резервну копію mathhub');

    /* Порожній чи відсутній список означає не «записів немає», а «цей
       документ про них не знає».

       Так виглядає документ, збережений версією програми до того, як дошки
       й записи переїхали у власні сховища: вона просто не бачила їх на
       новому місці. Прийняти таке за правду означало б стерти все — тобто
       рівно ту втрату, заради якої переїзд і робився.

       Файл резервної копії — інша річ: там списки справжні, і він має
       право замінювати. Тому порожнеча ігнорується, а вміст ні. */
    var OWN_STORE = ['boards'].concat(window.RecSync ? RecSync.KINDS : []);
    var keep = !!(opts && opts.keepBoards);

    var incoming = {};
    OWN_STORE.forEach(function (k) {
      incoming[k] = (Array.isArray(parsed[k]) && parsed[k].length) ? parsed[k] : null;
    });

    var b = blank();
    Object.keys(b).forEach(function (k) { if (parsed[k] === undefined) parsed[k] = b[k]; });

    OWN_STORE.forEach(function (k) {
      parsed[k] = (keep || !incoming[k]) ? ((db && db[k]) || []) : incoming[k];
    });

    /* Дошки з файлу лягають поверх теперішніх, але пам'ять обміну лишається
       теперішня. Тоді повернене з копії — це звичайна зміна дошки: вона
       поїде в журнал і дійде до всіх пристроїв, а не загубиться. */
    if (!keep && incoming.boards && db && db.boards) {
      var mine = {};
      db.boards.forEach(function (b) { if (b && b._sync) mine[b.lessonId] = b._sync; });
      parsed.boards.forEach(function (b) {
        if (!b) return;
        delete b._sync;
        if (mine[b.lessonId]) b._sync = mine[b.lessonId];
      });
    }

    db = parsed;
    boardsDirty = !keep && !!incoming.boards;
    S.save();
  };

  /* ============================================================
     CRUD
     ============================================================ */

  function coll(name) { return db[name]; }

  S.get = function (name, id) {
    var list = coll(name);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };

  /* Кожна зміна називає себе поіменно: «оновився цей учень», «видалено цю
     оплату». Раніше зміна будь-чого означала «відправ усю базу», і саме
     той запис умів стирати сусіднє. */
  function sync(name, id) { if (window.RecSync) RecSync.mark(name, id); }
  function syncDel(name, id) { if (window.RecSync) RecSync.markDeleted(name, id); }

  /**
   * Матеріали для вікна «Матеріали» на дошці, групами: спершу відкрите
   * учневі на цьому уроці (lessonIds), далі закріплене за учнем (m.students)
   * — його й шукають на уроці, — далі вся бібліотека розділами. Кожен
   * матеріал — лише в одній групі. Досі закріпленого за учнем окремо не
   * було: його доводилось шукати серед усієї бібліотеки.
   */
  S.materialGroups = function (lessonIds, studentId) {
    var all = db.materials || [];
    var used = {};
    var groups = [];
    function group(title, items) {
      items.forEach(function (m) { used[m.id] = 1; });
      if (items.length) groups.push({ title: title, items: items });
    }
    group('Відкрито учневі на цьому уроці',
      (lessonIds || []).map(function (id) { return S.get('materials', id); }).filter(Boolean));
    var st = studentId ? S.get('students', studentId) : null;
    if (st) {
      group('Закріплено за учнем · ' + (st.name || ''), all.filter(function (m) {
        return !used[m.id] && (m.students || []).indexOf(st.id) > -1;
      }));
    }
    var byTopic = {};
    all.forEach(function (m) {
      if (used[m.id]) return;
      var t = m.topic || 'Загальне';
      (byTopic[t] = byTopic[t] || []).push(m);
    });
    Object.keys(byTopic).sort(function (a, b) { return a.localeCompare(b, 'uk'); })
      .forEach(function (t) { group(t, byTopic[t]); });
    return groups;
  };

  /** Назва матеріалу з імені файлу — без розширення. */
  S.fileTitle = function (name) { return String(name || '').replace(/(.)\.[^.]+$/, '$1'); };

  /** Категорії матеріалів, що вже є, — за абеткою; «Загальне» завжди перша. */
  S.matTopics = function () {
    var own = [];
    db.materials.forEach(function (m) {
      if (m.topic && m.topic !== 'Загальне' && own.indexOf(m.topic) < 0) own.push(m.topic);
    });
    return ['Загальне'].concat(own.sort(function (a, b) { return a.localeCompare(b, 'uk'); }));
  };

  /** Категорія за назвою: наявна (без огляду на регістр і пробіли) або нова. */
  S.matTopic = function (name) {
    var t = String(name || '').replace(/\s+/g, ' ').trim() || 'Загальне';
    return S.matTopics().filter(function (x) { return x.trim().toLowerCase() === t.toLowerCase(); })[0] || t;
  };

  /**
   * Файл із цього пристрою (уже в ImgStore) — матеріалом бібліотеки,
   * одразу закріпленим за учнем, у категорії з його іменем: такі репетитор
   * заводить і сам. local — лише на компʼютері, на сервер не йде
   * (S.serverImageKeys).
   */
  S.addFileMaterial = function (file, studentId, local) {
    var st = studentId ? S.get('students', studentId) : null;
    return S.add('materials', {
      title: S.fileTitle(file.name) || 'Без назви',
      type: 'file', topic: S.matTopic(st && st.name), url: '', note: '',
      files: [file], students: studentId ? [studentId] : [], local: !!local
    });
  };

  /** Закріпити матеріал за учнем (картка учня, вікно «Матеріали» на дошці). */
  S.pinMaterial = function (id, studentId) {
    var m = S.get('materials', id);
    if (!m || !studentId || (m.students || []).indexOf(studentId) > -1) return;
    S.update('materials', id, { students: (m.students || []).concat(studentId) });
  };

  S.add = function (name, obj) {
    obj.id = obj.id || U.uid(name.slice(0, 3));
    obj.createdAt = obj.createdAt || new Date().toISOString();
    coll(name).push(obj);
    S.save();
    sync(name, obj.id);
    return obj;
  };

  /* ============================================================
     Звільнені місця постійного розкладу
     ============================================================

     Постійний розклад іде в календар однією повторюваною подією: «щопонеділка
     о 17:30». Коли урок із цього слота перетягують на інший день або
     видаляють, повторення про це не знає — і в Google урок стояв далі на
     старому місці, поруч із новим. Не до наступного оновлення, а назавжди.

     Вгадати звільнене місце з порожнечі в розкладі не можна: порожньо буває
     і там, звідки урок забрали, і там, куди застосунок уроки ще не створив.
     Тому місце записуємо в момент, коли його звільняють, — прямо на учні,
     бо самого уроку після видалення вже немає. */

  function inCurrentSlot(st, iso) {
    if (!st || !st.schedule || !iso) return false;
    var d = U.toDate(iso);
    if (isNaN(d.getTime())) return false;
    var wd = d.getDay() === 0 ? 7 : d.getDay();
    var hhmm = String(iso).slice(11, 16);
    return st.schedule.some(function (s) { return Number(s.day) === wd && s.time === hhmm; });
  }

  function markSlotGone(lesson) {
    if (!lesson || !lesson.fromTemplate) return;
    var st = S.get('students', lesson.studentId);
    var iso = String(lesson.date || '').slice(0, 16);

    /* Лише місце, яке й досі є в розкладі. Коли розклад змінюють, старі
       уроки прибираються, — але їхні дні вже не повторюються, і пам'ятати
       їх нема для чого. */
    if (!inCurrentSlot(st, iso)) return;

    var now = new Date();
    if (!(U.toDate(iso) > now)) return;                  // минуле не чіпаємо

    // заразом прибираємо те, що вже минуло або випало з розкладу
    var keep = (st.slotGone || []).filter(function (x) {
      return x !== iso && U.toDate(x) > now && inCurrentSlot(st, x);
    });
    keep.push(iso);
    st.slotGone = keep.sort();
    st.updatedAt = now.toISOString();
    sync('students', st.id);
  }

  S.update = function (name, id, patch) {
    var item = S.get(name, id);
    if (!item) return null;
    var moved = name === 'lessons' && patch && patch.date && patch.date !== item.date;
    if (moved) markSlotGone(item);
    Object.keys(patch).forEach(function (k) { item[k] = patch[k]; });

    /* Урок, який переставили рукою, більше не належить шаблону. Інакше при
       наступній зміні постійного розкладу прибирання вважало його «старим
       уроком за попереднім розкладом» і мовчки видаляло — хоча його місце
       людина обрала сама. Знімаємо позначку вже після латки: форма уроку
       може повернути її назад разом з усіма полями. */
    if (moved && item.fromTemplate) delete item.fromTemplate;
    item.updatedAt = new Date().toISOString();
    S.save();
    sync(name, id);
    return item;
  };

  S.remove = function (name, id) {
    var list = coll(name);
    var i = list.findIndex(function (x) { return x.id === id; });
    if (i >= 0) { list.splice(i, 1); S.save(); syncDel(name, id); return true; }
    return false;
  };

  /* Видалення пачкою — коли прибирають учня разом з усім, що на ньому
     висіло. Кожен запис має назвати себе окремо, інакше на сервері
     лишаться сироти: уроки без учня, оплати без уроку. */
  function syncDelMany(name, list) {
    (list || []).forEach(function (x) { if (x && x.id) syncDel(name, x.id); });
  }

  /** Видалити учня разом з усім, що на нього зав'язано. */
  S.removeStudent = function (id) {
    var lessonIds = db.lessons.filter(function (l) { return l.studentId === id; })
      .map(function (l) { return l.id; });
    /* Кожну дошку — повним шляхом: разом із журналом, історією й знімком на
       сервері. Досі їх лише вирізали тут, і наступне читання з сервера
       привозило всі дошки видаленого учня назад сиротами. */
    S.removeBoards(lessonIds);
    ['lessons', 'homeworks', 'payments', 'progress', 'roadmap', 'notes', 'stumap'].forEach(function (name) {
      if (!Array.isArray(db[name])) return;
      var gone = db[name].filter(function (x) { return x.studentId === id; });
      db[name] = db[name].filter(function (x) { return x.studentId !== id; });
      syncDelMany(name, gone);
    });
    db.students = db.students.filter(function (x) { return x.id !== id; });
    syncDel('students', id);
    S.save();
    S.gcImages();
  };

  /* ============================================================
     Вибірки
     ============================================================ */

  S.students = function () {
    return U.sortBy(db.students.filter(function (s) { return !s.archived; }), function (s) { return s.name; });
  };

  S.archivedStudents = function () {
    return db.students.filter(function (s) { return s.archived; });
  };

  S.lessonsOf = function (studentId) {
    return U.sortBy(db.lessons.filter(function (l) { return l.studentId === studentId; }),
      function (l) { return l.date; }, true);
  };

  /** Заплановані уроки цього учня попереду — ті, що зникнуть із розкладу в архіві. */
  S.upcomingOf = function (studentId) {
    var now = new Date();
    return db.lessons.filter(function (l) {
      return l.studentId === studentId && l.status === 'planned' && U.toDate(l.date) >= now;
    });
  };

  S.homeworksOf = function (studentId) {
    return U.sortBy(db.homeworks.filter(function (h) { return h.studentId === studentId; }),
      function (h) { return h.dueDate; }, true);
  };

  S.paymentsOf = function (studentId) {
    return U.sortBy(db.payments.filter(function (p) { return p.studentId === studentId; }),
      function (p) { return p.date; }, true);
  };

  S.notesOf = function (studentId) {
    return U.sortBy(db.notes.filter(function (n) { return n.studentId === studentId; }),
      function (n) { return n.date; }, true);
  };

  S.progressOf = function (studentId) {
    return db.progress.filter(function (p) { return p.studentId === studentId; });
  };

  S.progressLevel = function (studentId, topic) {
    var p = db.progress.find(function (x) { return x.studentId === studentId && x.topic === topic; });
    return p ? p.level : null;
  };

  /* ============================================================
     Роудмап: план підготовки під ціль учня
     ============================================================

     Це не автоматичний розклад, а план тем у тому порядку, у якому їх
     збираються пройти. Стан кожного етапу веде репетитор; готовність
     самої теми окремо не дублюємо — вона вже є в progress. */

  S.ROADMAP_STATUS = {
    todo:  { label: 'Попереду',   badge: 'badge--grey' },
    doing: { label: 'У роботі',   badge: 'badge--violet' },
    done:  { label: 'Пройдено',   badge: 'badge--green' },
    skip:  { label: 'Пропускаємо', badge: 'badge--amber' }
  };

  S.roadmapOf = function (studentId) {
    return db.roadmap
      .filter(function (r) { return r.studentId === studentId; })
      .sort(function (a, b) { return (a.ord || 0) - (b.ord || 0); });
  };

  function nextOrd(studentId) {
    var list = S.roadmapOf(studentId);
    return list.length ? (list[list.length - 1].ord || 0) + 10 : 10;
  }

  S.addRoadmapStep = function (studentId, step) {
    return S.add('roadmap', {
      studentId: studentId,
      title: (step && step.title) || '',
      topic: (step && step.topic) || '',
      status: (step && step.status) || 'todo',
      due: (step && step.due) || '',
      note: (step && step.note) || '',
      ord: nextOrd(studentId)
    });
  };

  /**
   * Скласти план із шаблону під ціль учня. Уже наявні етапи не чіпаємо
   * і не дублюємо: людина могла дописати своє, і затирати це — образливо.
   * Повертає, скільки додано.
   */
  S.fillRoadmap = function (studentId) {
    var st = S.get('students', studentId);
    if (!st) return 0;
    var have = S.roadmapOf(studentId).map(function (r) {
      return (r.topic || r.title).toLowerCase();
    });
    var added = 0;
    S.roadmapTemplateFor(st.goal).forEach(function (t) {
      if (have.indexOf(t.toLowerCase()) > -1) return;
      S.addRoadmapStep(studentId, { title: t, topic: S.TOPICS.indexOf(t) > -1 ? t : '' });
      added++;
    });
    return added;
  };

  /** Пересунути етап на позицію вище або нижче сусіда. */
  S.moveRoadmapStep = function (id, dir) {
    var step = S.get('roadmap', id);
    if (!step) return false;
    var list = S.roadmapOf(step.studentId);
    var i = list.findIndex(function (r) { return r.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return false;
    var a = list[i].ord || 0, b = list[j].ord || 0;
    list[i].ord = b;
    list[j].ord = a;
    S.save();
    return true;
  };

  /** Скільки етапів пройдено — для смужки поступу. Пропущені не рахуємо взагалі. */
  S.roadmapStats = function (studentId) {
    var list = S.roadmapOf(studentId);
    var counted = list.filter(function (r) { return r.status !== 'skip'; });
    var done = counted.filter(function (r) { return r.status === 'done'; }).length;
    var doing = list.filter(function (r) { return r.status === 'doing'; });
    return {
      total: counted.length,
      done: done,
      doing: doing[0] || null,
      next: counted.filter(function (r) { return r.status === 'todo'; })[0] || null,
      percent: counted.length ? Math.round(done / counted.length * 100) : 0
    };
  };

  S.setProgress = function (studentId, topic, level) {
    var p = db.progress.find(function (x) { return x.studentId === studentId && x.topic === topic; });
    if (p) { p.level = level; p.updatedAt = new Date().toISOString(); }
    else { S.add('progress', { studentId: studentId, topic: topic, level: level }); }
    S.save();
  };

  /** Уроки в діапазоні [from, to] включно, за днями. */
  /** Чи учень в архіві, тобто більше не займається. */
  S.isArchived = function (studentId) {
    var s = S.get('students', studentId);
    return !!(s && s.archived);
  };

  /* Архів прибирає з розкладу лише те, чого вже не буде: заплановані уроки
     попереду. Проведене нікуди не дівається — це історія, за яку отримані
     гроші, і вона має лишатися на своєму місці в тижні. Раніше архів ховав
     усі уроки учня, і минулі тижні виглядали так, ніби тих занять не було.
     Якщо учень повернеться, його майбутній розклад повернеться разом із ним. */
  /* У розкладі архівного учня лишається лише те, що СТАЛОСЯ: проведені
     уроки й пропуски — за ними гроші й історія. Заплановані зникають усі,
     і минулі теж: їх наробив постійний розклад, вони ніколи не відбулися
     й тільки засмічують тижні. */
  var ARCHIVE_KEEP = { done: 1, missed: 1 };

  function visible(list) {
    return list.filter(function (l) {
      return !S.isArchived(l.studentId) || !!ARCHIVE_KEEP[l.status];
    });
  }

  S.lessonsBetween = function (from, to) {
    var a = U.ymd(from), b = U.ymd(to);
    return U.sortBy(visible(db.lessons.filter(function (l) {
      var d = l.date.slice(0, 10);
      return d >= a && d <= b;
    })), function (l) { return l.date; });
  };

  S.lessonsOnDay = function (day) {
    var d = U.ymd(day);
    return U.sortBy(visible(db.lessons.filter(function (l) { return l.date.slice(0, 10) === d; })),
      function (l) { return l.date; });
  };

  S.upcoming = function (limit) {
    var now = new Date();
    var list = visible(db.lessons.filter(function (l) {
      return l.status === 'planned' && U.toDate(l.date) >= new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }));
    list = U.sortBy(list, function (l) { return l.date; });
    return limit ? list.slice(0, limit) : list;
  };

  /**
   * Перевести в архів або повернути. Уроки, оплати й дошки лишаються:
   * архів — це «більше не займається», а не «видалити».
   *
   * Прибираються лише порожні уроки постійного розкладу (isBareTemplate):
   * при архівації — ті, що попереду, при поверненні — ті, що припали на час
   * відсутності. Досі вони лишались: минулі рахувались «не відміченими» й
   * з'їдали запас учня, а після повернення в розкладі зіяла діра, бо
   * заповнення вже пішло далі. Після повернення розклад заповнюється знову.
   */
  S.setArchived = function (studentId, on) {
    var st = S.get('students', studentId);
    if (!st) return null;
    var now = new Date();
    if (on) {
      tidyArchived(studentId);
      // сама мить, а не день: уроки того ж дня до архівації лишились і можуть бути справжніми
      return S.update('students', studentId, { archived: true, archivedAt: now.toISOString() });
    }
    /* Відколи учня не було. Архівовані до цього зберігали лише день — тоді
       від кінця того дня. Для заархівованих ще раніше дати немає — тоді від
       останнього проведеного чи пропущеного уроку: до нього учень ходив,
       і невідмічене там може бути справжнім. Без жодного — минуле не чіпаємо. */
    var from = null, at = String(st.archivedAt || '');
    if (at.length > 10) from = new Date(at);
    else if (at) { var day = U.toDate(at); from = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1); }
    if (from && isNaN(from.getTime())) from = null;
    var after = !!from;                                      // від миті архівації — включно
    if (!from) {
      db.lessons.forEach(function (l) {
        if (l.studentId !== studentId || !ARCHIVE_KEEP[l.status]) return;
        var d = U.toDate(l.date);
        if (!from || d > from) from = d;
      });
    }
    noteTidy({ k: 'archive', s: studentId }, false);       // учень повернувся — майбутнє вже не прибирати
    if (from) tidyGap(studentId, from, now, !after);
    var rec = S.update('students', studentId, { archived: false, archivedAt: undefined });
    S.fillStudentTemplate(studentId);
    return rec;
  };

  /* ---------- Валюта ---------- */

  /** Валюта конкретного учня; якщо не задана — валюта репетитора. */
  S.curOf = function (studentId) {
    var st = S.get('students', studentId);
    return (st && st.currency) || (db.tutor && db.tutor.currency) || 'UAH';
  };

  S.lessonCur = function (lesson) { return lesson.currency || S.curOf(lesson.studentId); };
  S.paymentCur = function (payment) { return payment.currency || S.curOf(payment.studentId); };

  /**
   * Валюти, які реально є в кабінеті.
   *
   * Раніше рахувались лише активні учні. Через це гроші учня, якого
   * заархівували, зникали з очей: його валюти не було серед перемикачів,
   * а отже й оплат — у списках. Тепер сюди йдуть і валюти самих оплат.
   */
  S.currenciesInUse = function () {
    var out = [];
    function add(c) { if (c && out.indexOf(c) < 0) out.push(c); }
    S.students().forEach(function (s) { add(s.currency || 'UAH'); });
    (db.payments || []).forEach(function (p) { add(S.paymentCur(p)); });
    return out.length ? out : [(db.tutor && db.tutor.currency) || 'UAH'];
  };

  /**
   * Змінити валюту учня. Історія лишається у своїй валюті.
   *
   * Раніше всі уроки й оплати учня перемічувались новою валютою без
   * перерахунку: «$40» ставало «40 ₴», і дохід за минулі місяці падав у
   * сорок разів. Тепер кожен запис, що досі брав валюту з учня (поля
   * currency в ньому не було), отримує її явно — стару. Нова валюта діє
   * лише на те, що створюватиметься далі; баланс зводить обидві
   * (див. S.balance). Повертає true, якщо валюта справді змінилась.
   */
  S.setStudentCurrency = function (studentId, code) {
    var st = S.get('students', studentId);
    if (!st || !code) return false;
    var old = S.curOf(studentId);
    if (old === code) return false;
    db.lessons.forEach(function (l) {
      if (l.studentId === studentId && !l.currency) { l.currency = old; l.updatedAt = new Date().toISOString(); }
    });
    db.payments.forEach(function (p) {
      if (p.studentId === studentId && !p.currency) { p.currency = old; p.updatedAt = new Date().toISOString(); }
    });
    st.currency = code;
    st.updatedAt = new Date().toISOString();
    S.save();
    return true;
  };

  /** Заплановані наперед і ще не оплачені уроки учня: у них ціну можна міняти. */
  function plannedAhead(studentId, cur) {
    var now = new Date();
    var linked = {};
    db.payments.forEach(function (p) { if (p.lessonId) linked[p.lessonId] = 1; });
    return db.lessons.filter(function (l) {
      return l.studentId === studentId && l.status === 'planned' && U.toDate(l.date) >= now &&
        !l.paid && !linked[l.id] && S.lessonCur(l) === cur;
    });
  }

  /**
   * Заплановані наперед уроки, яким можна поставити нові умови учня: лише ті,
   * що досі мають ціну за старими (was — учень, яким він був). Урок зі своєю
   * ціною (знижка) чи вже оплачений наперед не чіпаємо: там сума домовлена
   * окремо, а оплата за урок — на стару.
   */
  S.plannedToReprice = function (was) {
    return plannedAhead(was.id, was.currency || S.curOf(was.id)).filter(function (l) {
      return (Number(l.price) || 0) === S.priceFor(was, l.duration);
    });
  };

  /** Поставити цим урокам нинішні умови учня. Урок зі своїм часом лишається зі своїм. */
  S.repriceAhead = function (lessons, was) {
    var st = S.get('students', was.id);
    lessons.forEach(function (l) {
      var min = l.duration === was.duration ? st.duration : l.duration;
      S.update('lessons', l.id, { duration: min, price: S.priceFor(st, min), currency: S.curOf(st.id), rate: undefined });
    });
  };

  function cents(x) { return Math.round(x * 100) / 100; }

  /* ============================================================
     Ціна уроку: від часу й мінус комісія Preply
     ============================================================

     Звичайний учень: price — за duration хвилин, інший час — пропорційно.
     Учень із Preply: gross — ціна на майданчику за годину, а price рахується
     з неї й зберігається поруч, тож баланс, розклад і звіти беруть price, як
     у всіх. Комісію платить лише Preply; Букі — без неї.

     Комісія падає від кількості проведених годин. Кабінет знає не всі: перші
     були ще до нього. Точка відліку — 24.11.2026: саме тоді ціни, які Микита
     рахував руками, перейшли з 25 % на 22 % (28,5 → 29,5; 40,5 → 42), а Preply
     робить це на 200-й годині. Далі — усе проведене в кабінеті. */
  S.PREPLY = { cut: 22, next: 18, at: 500, hours: 200, since: '2026-11-24', before: 25 };

  /** Чинні умови: cut % зараз, next % — коли годин стане at. Свої — у «Налаштуваннях». */
  S.preplyTerms = function () { return Object.assign({}, S.PREPLY, db.tutor && db.tutor.preply); };

  function onPreply(st) { return st.channel === 'preply'; }

  /** Скільки годин Preply в уроці: 25 хв — пів, 50 — одна, 80 — півтори, 110 — дві. */
  function preplyHoursIn(min) { return min <= 50 ? min / 50 : 1 + (min - 50) / 60; }

  /** Проведені уроки учнів Preply від цього дня, за датою. */
  function taughtFrom(day) {
    var on = {};
    db.students.forEach(function (s) { if (onPreply(s)) on[s.id] = 1; });
    return U.sortBy(db.lessons.filter(function (l) {
      return l.status === 'done' && on[l.studentId] && String(l.date) >= day;
    }), function (l) { return l.date; });
  }
  function hoursOf(l) { return preplyHoursIn(l.duration || 60); }
  function taughtSince(day) { return U.sum(taughtFrom(day), hoursOf); }

  /** Скільки годин проведено на Preply за весь час. */
  S.preplyHours = function () {
    var t = S.preplyTerms();
    return cents(t.hours + taughtSince(t.since));
  };

  /** Комісія, %, для наступного уроку. */
  S.preplyCut = function () {
    var t = S.preplyTerms();
    return S.preplyHours() >= t.at ? t.next : t.cut;
  };

  function byTime(st, price, from, to) {
    if (from === to) return price;
    var x = price * (onPreply(st) ? preplyHoursIn(to) / preplyHoursIn(from) : to / from);
    return (st.currency || S.curOf(st.id)) === 'UAH' ? Math.round(x) : cents(x);
  }

  /** Скільки платить учень Preply за стільки хвилин — ще до комісії. */
  S.grossFor = function (st, minutes) { return cents(st.gross * preplyHoursIn(minutes || 60)); };

  /** Скільки отримає репетитор за урок цього учня на стільки хвилин. cut — не нинішня комісія, а ця. */
  S.priceFor = function (st, minutes, cut) {
    var min = minutes || st.duration || 0;
    if (onPreply(st) && st.gross > 0) {
      return cents(st.gross * preplyHoursIn(min || 60) * (100 - (cut == null ? S.preplyCut() : cut)) / 100);
    }
    return byTime(st, Number(st.price) || 0, st.duration || min, min);
  };

  /** Ціна цього уроку, якби він тривав стільки хвилин. Своя ціна росте так само, пробний лишається за 0. */
  S.priceAt = function (l, minutes) {
    var st = S.get('students', l.studentId) || {}, from = l.duration || 60, usual = S.priceFor(st, from);
    return l.price == null || l.price === usual ? S.priceFor(st, minutes) : byTime(st, l.price, from, minutes);
  };

  /** Змінити урок. Оплата рівно за нього йде за новою ціною — інакше «Оплачено» ставало боргом. */
  S.editLesson = function (id, patch) {
    var was = (S.get('lessons', id) || {}).price;
    var l = S.update('lessons', id, patch);
    if (l && l.price !== was) {
      db.payments.forEach(function (p) {
        if (p.lessonId === id && p.amount === was) S.update('payments', p.id, { amount: l.price || 0 });
      });
    }
    return l;
  };

  S.setLessonDuration = function (id, minutes) {
    return S.editLesson(id, { duration: minutes, price: S.priceAt(S.get('lessons', id), minutes) });
  };

  /**
   * Ціна на Preply за тією, яку репетитор порахував сам. Копійки він
   * відкидав (60 $ − 22 % = 46,80 → 46), тож підходить будь-яка ціла ціна з
   * [net; net + 1); з них береться кругла, як ставлять на майданчику.
   */
  S.guessGross = function (net, minutes, cut) {
    var share = preplyHoursIn(minutes || 60) * (100 - (cut == null ? S.preplyCut() : cut)) / 100;
    var best = 0;
    for (var g = Math.ceil(net / share - 1e-9); g < (net + 1) / share - 1e-9; g++) {
      if (!best || !(g % 5)) best = g;
    }
    return best || cents(net / share);
  };

  /* Проведеному урокові — комісія, яка тоді діяла: з неї видно, скільки забрав
     Preply, і коли вона зміниться, минуле не перерахується. */
  function stampCuts() {
    var t = S.preplyTerms(), h = t.hours;
    taughtFrom(t.since).forEach(function (l) {
      if (l.cut == null) S.update('lessons', l.id, { cut: h >= t.at ? t.next : t.cut });
      h += hoursOf(l);
    });
  }

  /**
   * Урок Preply по-чесному, у валюті уроку: paid — скільки заплатив учень,
   * got — скільки дісталось репетиторові, lost — скільки забрав майданчик.
   * Ціну на Preply могли відтоді змінити: нинішню беремо, лише коли з неї
   * виходить сума цього уроку, інакше — відновлюємо з самої суми.
   */
  S.preplyLesson = function (l) {
    var st = S.get('students', l.studentId) || {}, min = l.duration || 60, got = l.price || 0;
    var cut = l.cut != null ? l.cut : String(l.date) < S.PREPLY.since ? S.PREPLY.before : S.preplyCut();
    var usual = st.gross > 0 ? S.priceFor(st, min, cut) : 0;
    var gross = usual >= got && usual < got + 1 ? st.gross : S.guessGross(got, min, cut);
    var paid = cents(gross * preplyHoursIn(min));
    return { paid: paid, got: got, lost: cents(paid - got), cut: cut };
  };

  /**
   * Скільки забрав Preply за період (без дат — за весь час), у гривнях за
   * курсом уроку; lostCur — те саме у валютах уроків. Пробний урок Preply
   * забирає цілком, і скільки за нього заплатили, кабінет не знає — такі
   * лише рахуються: trials. by — втрачене за учнями.
   */
  S.preplyReport = function (from, to) {
    var r = { paid: 0, got: 0, lost: 0, lostCur: {}, lessons: 0, trials: 0, by: {} };
    S.doneLessonsBetween(from || new Date(2000, 0, 1), to || new Date(2100, 0, 1)).forEach(function (l) {
      if (S.channelOf(l.studentId).id !== 'preply') return;
      if (!l.price) { r.trials++; return; }
      var x = S.preplyLesson(l), cur = S.lessonCur(l);
      r.lessons++;
      r.lostCur[cur] = cents((r.lostCur[cur] || 0) + x.lost);
      ['paid', 'got', 'lost'].forEach(function (k) { r[k] += S.uahOf(l, x[k], cur) || 0; });
      r.by[l.studentId] = (r.by[l.studentId] || 0) + (S.uahOf(l, x.lost, cur) || 0);
    });
    return r;
  };

  /**
   * Ціни учнів Preply — за нинішньою комісією: в учня й у запланованих уроках.
   * Учень, у якого ціна ще «чиста», записана руками, отримує ціну на Preply
   * (у гривнях майданчик не платить — таку не чіпаємо). Удруге нічого не міняє.
   * Повертає, скільки цін змінилось. oldCuts — комісії, які щойно перестали діяти.
   */
  S.refreshPreply = function (oldCuts) {
    var changed = 0;
    stampCuts();
    var t = S.preplyTerms(), cut = S.preplyCut(), cuts = [t.cut, t.next].concat(oldCuts || []);
    S.students().filter(function (st) {
      return onPreply(st) && (st.gross > 0 || (st.price > 0 && S.curOf(st.id) !== 'UAH'));
    }).forEach(function (st) {
      var gross = st.gross > 0 ? 0 : S.guessGross(st.price, st.duration);
      var usual = plannedAhead(st.id, S.curOf(st.id)).filter(function (l) {
        return gross ? S.guessGross(l.price, l.duration) === gross
          : cuts.some(function (c) { return l.price === S.priceFor(st, l.duration, c); });
      });
      if (gross) S.update('students', st.id, { gross: gross });
      usual.concat(st).forEach(function (x) {
        var price = S.priceFor(st, x.duration, cut);
        if (x.price === price) return;
        S.update(x === st ? 'students' : 'lessons', x.id, { price: price });
        changed++;
      });
    });
    return changed;
  };

  /** Нові умови Preply: { cut, next, at, total }. total — скільки годин показує сам Preply. */
  S.setPreply = function (v) {
    var was = S.preplyTerms(), t = Object.assign({}, was);
    ['cut', 'next', 'at'].forEach(function (k) { if (v[k] != null) t[k] = v[k]; });
    if (v.total != null) t.hours = cents(v.total - taughtSince(t.since));
    db.tutor.preply = t;
    S.save();
    S.refreshPreply([was.cut, was.next]);
  };

  /* ---------- Гроші учня у його валюті ----------
     Сплачене, нараховане й баланс рахуються за одним правилом, тож на
     картці учня «сплачено − нараховано» завжди дорівнює балансу.

     Суми спершу складаються окремо в кожній валюті записів. Своя валюта
     учня — як є, без жодних округлень. Чужа (учень колись платив у
     доларах, тепер у гривнях) — одним підсумком за нинішнім курсом. Досі
     кожен запис переводився за власним курсом: доларові оплата й урок на
     ту саму суму давали в гривнях не нуль, а «борг» чи «аванс» на різницю
     курсів — у учня, який нічого не винен.

     groups — {валюта: {net: сума, recs: [[запис, сума], …]}}. */
  function addTo(groups, c, amount, rec) {
    amount = Number(amount) || 0;
    if (!amount) return;
    var g = groups[c] || (groups[c] = { net: 0, recs: [] });
    g.net += amount;
    g.recs.push([rec, amount]);
  }

  function inStudentCur(studentId, groups) {
    var cur = S.curOf(studentId);
    var total = 0;
    Object.keys(groups).forEach(function (c) {
      var g = groups[c];
      if (c === cur) { total += g.net; return; }
      if (Math.abs(g.net) < 0.005) return;
      var to = cur === 'UAH' ? 1 : ((window.Rates && Rates.get(cur)) || 0);
      if (!(to > 0)) return;                        // курсу валюти учня ще немає — не вигадуємо
      var from = c === 'UAH' ? 1 : ((window.Rates && Rates.get(c)) || 0);
      if (!(from > 0)) {
        /* Нинішнього курсу цієї валюти ще немає (НБУ не відповідав) — тоді
           за курсами самих записів, середнім, зваженим на суму. Досі такий
           запис без замороженого курсу рахувався як нуль. */
        var w = 0, sum = 0;
        g.recs.forEach(function (x) {
          var r = S.rateFor(x[0], c);
          if (r > 0) { var a = Math.abs(x[1]); w += a; sum += a * r; }
        });
        if (!w) return;
        from = sum / w;
      }
      total += g.net * from / to;
    });
    return cents(total);
  }

  function paidGroups(studentId, groups) {
    S.paymentsOf(studentId).forEach(function (p) { addTo(groups, S.paymentCur(p), p.amount, p); });
    return groups;
  }
  function chargedGroups(studentId, groups, sign) {
    db.lessons.forEach(function (l) {
      if (l.studentId === studentId && l.status === 'done') addTo(groups, S.lessonCur(l), sign * (l.price || 0), l);
    });
    return groups;
  }

  /** Скільки учень сплатив — у його валюті. */
  S.paidOf = function (studentId) {
    return inStudentCur(studentId, paidGroups(studentId, {}));
  };

  /** Вартість проведених уроків — у валюті учня. */
  S.chargedOf = function (studentId) {
    return inStudentCur(studentId, chargedGroups(studentId, {}, 1));
  };

  /** Згрупувати суми за валютами: {UAH: 12500, USD: 180}. */
  function byCurrency(items, amountFn, curFn) {
    var out = {};
    items.forEach(function (x) {
      var c = curFn(x);
      out[c] = (out[c] || 0) + (Number(amountFn(x)) || 0);
    });
    return out;
  }

  /* ---------- Фінанси ---------- */

  /* Сплачено мінус нараховано — у валюті учня (див. вище).
     extra — ще нараховане: [валюта, сума, запис]. */
  function netOf(studentId, extra) {
    var groups = chargedGroups(studentId, paidGroups(studentId, {}), -1);
    (extra || []).forEach(function (x) { addTo(groups, x[0], -x[1], x[2]); });
    return inStudentCur(studentId, groups);
  }

  /** Баланс учня: сплачено мінус вартість проведених уроків. Мінус = борг. */
  S.balance = function (studentId) {
    return netOf(studentId);
  };

  /** Скільки оплачених уроків лишилось (за поточною ціною). */
  S.lessonsLeft = function (studentId) {
    var st = S.get('students', studentId);
    var price = (st && st.price) || db.tutor.defaultPrice || 1;
    return Math.floor(S.balance(studentId) / price);
  };

  /**
   * Уроки, які вже минули, але не відмічені проведеними.
   *
   * Поки урок не відмічено, його вартість не віднімається від оплат — і
   * гроші за нього виглядають як аванс на майбутнє. Саме звідси беруться
   * «3 уроки оплачено» у того, в кого попереду неоплачений урок.
   */
  S.unmarkedOf = function (studentId) {
    var now = new Date();
    return db.lessons.filter(function (l) {
      return l.studentId === studentId && l.status === 'planned' && U.toDate(l.date) < now;
    });
  };

  /**
   * Справжній запас: оплати мінус проведені уроки мінус ті, що вже
   * відбулися, але ще не відмічені.
   */
  S.creditOf = function (studentId) {
    var st = S.get('students', studentId);
    var price = (st && st.price) || db.tutor.defaultPrice || 0;
    var cur = S.curOf(studentId);
    return netOf(studentId, S.unmarkedOf(studentId).map(function (l) {
      return l.price ? [S.lessonCur(l), l.price, l] : [cur, price, l];
    }));
  };

  /** Оплати за період. Якщо вказано code — лише в цій валюті. */
  S.paymentsBetween = function (from, to, code) {
    var a = U.ymd(from), b = U.ymd(to);
    return db.payments.filter(function (p) {
      var d = p.date.slice(0, 10);
      if (d < a || d > b) return false;
      return !code || S.paymentCur(p) === code;
    });
  };

  /** Проведені уроки за період. Якщо вказано code — лише в цій валюті. */
  S.doneLessonsBetween = function (from, to, code) {
    var a = U.ymd(from), b = U.ymd(to);
    return db.lessons.filter(function (l) {
      var d = l.date.slice(0, 10);
      if (l.status !== 'done' || d < a || d > b) return false;
      return !code || S.lessonCur(l) === code;
    });
  };

  S.incomeBetween = function (from, to, code) {
    return U.sum(S.paymentsBetween(from, to, code), function (p) { return p.amount; });
  };

  /** Зароблено (проведені уроки) за період. */
  S.earnedBetween = function (from, to, code) {
    return U.sum(S.doneLessonsBetween(from, to, code), function (l) { return l.price || 0; });
  };

  /* ---------- Скасовані уроки: що втрачено ----------
     Скасований і пропущений урок у гроші не йде — це і є втрата. Причину
     питаємо, коли скасовують (S.cancelLesson), щоб потім було видно, що
     забирає години найчастіше. Перенесений — не втрата: урок відбудеться. */

  S.CANCEL_REASONS = [
    { id: 'ill',    label: 'Хвороба' },
    { id: 'busy',   label: 'Зайнятий, інші справи' },
    { id: 'school', label: 'Школа, гуртки, контрольні' },
    { id: 'trip',   label: 'Поїздка, свята' },
    { id: 'tech',   label: 'Світло, звʼязок, техніка' },
    { id: 'forgot', label: 'Забув' },
    { id: 'tutor',  label: 'Скасував я' },
    { id: 'other',  label: 'Інше' }
  ];
  var LOSS_EXTRA = [
    { id: 'noshow', label: 'Не прийшов (пропуск)' },
    { id: 'none',   label: 'Причину не вказано' }
  ];

  /* Свої причини: «Інше» → вписав «Олімпіада» → вона стає варіантом нарівні
     з вбудованими. Лежать у tutor.cancelReasons — синхронізуються, як решта
     налаштувань. «Інше» завжди останнє. */
  S.cancelReasons = function () {
    var own = (db.tutor && db.tutor.cancelReasons) || [];
    var base = S.CANCEL_REASONS.filter(function (r) { return r.id !== 'other'; });
    return base.concat(own, S.CANCEL_REASONS.filter(function (r) { return r.id === 'other'; }));
  };

  /* Свій варіант у списку: наявний із такою назвою (без огляду на регістр) або
     новий у tutor[key]. Повертає id; порожня назва — порожньо. */
  function addOwn(key, known, label) {
    var t = String(label || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    var same = known.filter(function (r) { return r.label.toLowerCase() === t.toLowerCase(); })[0];
    if (same) return same.id;
    var rec = { id: U.uid('c'), label: t };
    db.tutor = db.tutor || {};
    db.tutor[key] = (db.tutor[key] || []).concat([rec]);
    S.save();
    return rec.id;
  }

  /** Причина за назвою: наявна або нова своя. Повертає id. */
  S.addCancelReason = function (label) { return addOwn('cancelReasons', S.cancelReasons(), label); };

  function reasonDefs() { return S.cancelReasons().concat(LOSS_EXTRA); }

  /** Назва причини втрати уроку: пропуск, причина скасування чи «не вказано». */
  S.lossReasonLabel = function (l) {
    var id = l.status === 'missed' ? 'noshow' : (l.cancelReason || 'none');
    var def = reasonDefs().filter(function (o) { return o.id === id; })[0];
    return def ? def.label : 'Інше';
  };

  /** Скасувати запланований урок із причиною. when — для перевірок. */
  S.cancelLesson = function (id, reason, note, when) {
    var l = S.get('lessons', id);
    if (!l || l.status === 'done') return false;
    var patch = { status: 'cancelled', cancelledAt: (when || new Date()).toISOString() };
    if (reason) patch.cancelReason = reason;
    var n = String(note || '').trim();
    if (n) patch.cancelNote = n;
    S.update('lessons', id, patch);
    return true;
  };

  /** Причина вже скасованого уроку — заднім числом; порожньо — «не вказано». */
  S.setCancelReason = function (id, reason) {
    var l = S.get('lessons', id);
    if (!l || l.status !== 'cancelled') return false;
    S.update('lessons', id, { cancelReason: reason || undefined });
    return true;
  };

  /** Скільки відпрацьовано й скільки втрачено за період — у гривнях за курсом уроку. */
  S.lossReport = function (from, to) {
    var a = U.ymd(from), b = U.ymd(to);
    var order = reasonDefs();
    var reasons = {}, students = {}, all = {};      // all — скільки уроків в учня було б без втрат
    var r = { worked: { n: 0, min: 0, uah: 0 }, lost: { n: 0, min: 0, uah: 0 }, late: 0,
              partial: false, lessons: [] };
    function add(sum, l) {
      var min = Number(l.duration) || 60;
      var uah = S.uahOf(l, l.price || 0, S.lessonCur(l));
      if (uah == null) { r.partial = true; uah = 0; }
      sum.n++; sum.min += min; sum.uah += uah;
      return { min: min, uah: uah };
    }
    db.lessons.forEach(function (l) {
      var d = String(l.date || '').slice(0, 10);
      if (d < a || d > b) return;
      if (l.status !== 'done' && l.status !== 'cancelled' && l.status !== 'missed') return;
      all[l.studentId] = (all[l.studentId] || 0) + 1;
      if (l.status === 'done') { add(r.worked, l); return; }
      var v = add(r.lost, l);
      var why = l.status === 'missed' ? 'noshow' : (l.cancelReason || 'none');
      var at = U.toDate(l.date).getTime();
      if (why === 'noshow' || (l.cancelledAt && at - new Date(l.cancelledAt).getTime() < 24 * 3600000)) r.late++;
      [[reasons, why], [students, l.studentId]].forEach(function (p) {
        var g = p[0][p[1]] || (p[0][p[1]] = { id: p[1], n: 0, min: 0, uah: 0 });
        g.n++; g.min += v.min; g.uah += v.uah;
      });
      r.lessons.push(l);
    });
    var rank = {};
    order.forEach(function (x, i) { rank[x.id] = i; });
    r.reasons = Object.keys(reasons).map(function (k) {
      var x = reasons[k];
      var def = order.filter(function (o) { return o.id === k; })[0];
      x.label = def ? def.label : k;
      return x;
    }).sort(function (x, y) { return y.n - x.n || (rank[x.id] == null ? 99 : rank[x.id]) - (rank[y.id] == null ? 99 : rank[y.id]); });
    r.students = Object.keys(students).map(function (k) { return Object.assign(students[k], { of: all[k] }); })
      .sort(function (x, y) { return y.uah - x.uah || y.n - x.n; });
    r.lessons.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
    var min = r.worked.min + r.lost.min;
    r.share = min ? r.lost.min / min : 0;
    r.perHour = r.worked.min ? r.worked.uah / (r.worked.min / 60) : 0;
    return r;
  };

  /* ============================================================
     Канал: звідки прийшов учень
     ============================================================

     Учень памʼятає лише id каналу (student.channel). Готові — нижче, кольори
     майданчиків — їхні власні. Свої («Instagram», «Школа №5») лежать у
     tutor.channels і синхронізуються, як решта налаштувань. */

  S.CHANNELS = [
    { id: 'preply', label: 'Preply',     color: '#FF7AAC' },
    { id: 'buki',   label: 'Букі',       color: '#70C516' },
    { id: 'word',   label: 'Сарафанка',  color: '#F79009' },
    { id: 'social', label: 'Соцмережі',  color: '#7A5AF8' }
  ];
  var OWN_COLORS = ['#06AED4', '#B54708', '#0E9384', '#D92D20', '#175CD3', '#667085'];
  var NO_CHANNEL = { id: 'none', label: 'Не вказано', color: '#AAA8C2' };

  function allChannels() {
    var own = (db.tutor && db.tutor.channels) || [];
    return S.CHANNELS.concat(own.map(function (c, i) {
      return { id: c.id, label: c.label, color: OWN_COLORS[i % OWN_COLORS.length] };
    }));
  }

  /** Канали на вибір: готові й ті свої, що в когось уже стоять. keep — ще й щойно вписаний. */
  S.channels = function (keep) {
    var used = {};
    used[keep] = 1;
    db.students.forEach(function (s) { used[s.channel] = 1; });
    return allChannels().filter(function (c, i) { return i < S.CHANNELS.length || used[c.id]; });
  };

  /** Канал за назвою: наявний або новий свій. Повертає id. */
  S.addChannel = function (label) { return addOwn('channels', allChannels(), label); };

  /** Канал за id — завжди з назвою й кольором; невідомий чи порожній — «Не вказано». */
  S.channel = function (id) {
    return allChannels().filter(function (c) { return c.id === id; })[0] || NO_CHANNEL;
  };
  S.channelOf = function (studentId) { return S.channel((S.get('students', studentId) || {}).channel); };

  /** Період по учнях: оплати й проведені уроки, у гривнях за курсом дня. */
  S.moneyByStudent = function (from, to) {
    var by = {};
    function row(id) {
      return by[id] || (by[id] = { id: id, uah: 0, cur: {}, pays: [], lessons: [], earned: 0, noRate: false });
    }
    S.paymentsBetween(from, to).forEach(function (p) {
      var r = row(p.studentId), c = S.paymentCur(p);
      r.cur[c] = (r.cur[c] || 0) + (Number(p.amount) || 0);
      r.pays.push(p);
      var v = S.uahOf(p, p.amount, c);
      if (v == null) r.noRate = true; else r.uah += v;
    });
    S.doneLessonsBetween(from, to).forEach(function (l) {
      var r = row(l.studentId);
      r.lessons.push(l);
      var v = S.uahOf(l, l.price || 0, S.lessonCur(l));
      if (v != null) r.earned += v;
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  };

  /** Перший проведений урок кожного учня: id → «2026-12-04». */
  function firstLessons() {
    var out = {};
    db.lessons.forEach(function (l) {
      var d = String(l.date || '').slice(0, 10);
      if (l.status === 'done' && !(out[l.studentId] <= d)) out[l.studentId] = d;
    });
    return out;
  }

  /**
   * Що дав кожен канал: дохід, уроки, години й скільки учнів уперше прийшло.
   * Без дат — за весь час. students — рядки S.moneyByStudent, від найбільшого.
   */
  S.channelReport = function (from, to) {
    from = from || new Date(2000, 0, 1);
    to = to || new Date(2100, 0, 1);
    var first = firstLessons(), a = U.ymd(from), b = U.ymd(to), by = {};
    U.sortBy(S.moneyByStudent(from, to), function (r) { return r.uah; }, true).forEach(function (r) {
      var c = S.channelOf(r.id);
      var g = by[c.id] || (by[c.id] = { id: c.id, label: c.label, color: c.color, students: [],
                                        uah: 0, earned: 0, lessons: 0, min: 0, fresh: 0 });
      g.students.push(r);
      g.uah += r.uah;
      g.earned += r.earned;
      g.lessons += r.lessons.length;
      g.min += U.sum(r.lessons, function (l) { return Number(l.duration) || 60; });
      if (first[r.id] >= a && first[r.id] <= b) g.fresh++;
    });
    return U.sortBy(Object.keys(by).map(function (k) { return by[k]; }),
      function (g) { return g.id === 'none' ? -1 : g.uah; }, true);          // «не вказано» — останнім
  };

  /** Надходження за період у розрізі валют: {UAH: 12500, USD: 180}. */
  S.incomeMap = function (from, to) {
    return byCurrency(S.paymentsBetween(from, to), function (p) { return p.amount; }, S.paymentCur);
  };

  /** Нарахування за проведені уроки в розрізі валют. */
  S.earnedMap = function (from, to) {
    return byCurrency(S.doneLessonsBetween(from, to), function (l) { return l.price || 0; }, S.lessonCur);
  };

  /** Сумарні борги в розрізі валют (додатні числа). */
  /**
   * Усі, хто винен, — включно з тими, хто вже не займається.
   *
   * Архів ховає учня з розкладу й списків, але не з фінансів: людина
   * пішла, а борг лишився. Якби ми брали лише активних, сума мовчки
   * зникала б з очей саме тоді, коли про неї найлегше забути.
   */
  S.debtors = function () {
    return db.students.map(function (s) {
      var b = S.balance(s.id);
      return b < 0 ? { s: s, debt: -b, cur: S.curOf(s.id) } : null;
    }).filter(Boolean);
  };

  S.debtMap = function () {
    var out = {};
    S.debtors().forEach(function (d) {
      out[d.cur] = (out[d.cur] || 0) + d.debt;
    });
    return out;
  };

  /* ---------- Статистика учня ---------- */

  S.studentStats = function (studentId) {
    var lessons = S.lessonsOf(studentId);
    var done = lessons.filter(function (l) { return l.status === 'done'; });
    var hw = S.homeworksOf(studentId);
    var prog = S.progressOf(studentId);

    return {
      total: lessons.length,
      done: done.length,
      planned: lessons.filter(function (l) { return l.status === 'planned'; }).length,
      missed: lessons.filter(function (l) { return l.status === 'missed'; }).length,
      hwTotal: hw.length,
      hwPending: hw.filter(function (h) { return h.status === 'assigned' || h.status === 'submitted'; }).length,
      hwSkipped: hw.filter(function (h) { return h.status === 'skipped'; }).length,
      hwChecked: hw.filter(function (h) { return h.status === 'checked'; }).length,
      avgProgress: prog.length ? Math.round(U.sum(prog, function (p) { return p.level; }) / prog.length) : 0,
      topicsCovered: prog.length,
      lastLesson: done.length ? done[0] : null,
      unmarked: S.unmarkedOf(studentId).length,
      credit: S.creditOf(studentId),
      nextLesson: U.sortBy(lessons.filter(function (l) {
        return l.status === 'planned' && U.toDate(l.date) >= U.today();
      }), function (l) { return l.date; })[0] || null,
      balance: S.balance(studentId)
    };
  };

  /** Речі, що потребують уваги, по всій базі. */
  S.attention = function () {
    var out = [];
    var today = U.today();

    // архівні теж: борг не зникає від того, що людина перестала займатися
    S.debtors().forEach(function (d) {
      out.push({
        kind: 'debt', studentId: d.s.id, priority: 1,
        title: d.s.name + (d.s.archived ? ' · в архіві' : ''),
        text: 'Борг ' + U.money(d.debt, d.cur)
      });
    });

    db.homeworks.forEach(function (h) {
      var st = S.get('students', h.studentId);
      if (!st || st.archived) return;
      if (h.status === 'submitted') {
        out.push({
          kind: 'check', studentId: h.studentId, priority: 2,
          title: st.name, text: 'Здав ДЗ на перевірку: ' + h.title
        });
      } else if (h.status === 'assigned' && U.daysBetween(today, h.dueDate) < 0) {
        out.push({
          kind: 'overdue', studentId: h.studentId, priority: 1,
          title: st.name, text: 'Прострочене ДЗ: ' + h.title
        });
      }
    });

    S.students().forEach(function (st) {
      var last = S.lessonsOf(st.id).filter(function (l) { return l.status === 'done'; })[0];
      if (last) {
        var gap = U.daysBetween(last.date, today);
        var hasNext = S.lessonsOf(st.id).some(function (l) {
          return l.status === 'planned' && U.toDate(l.date) >= today;
        });
        if (gap > 14 && !hasNext) {
          out.push({
            kind: 'quiet', studentId: st.id, priority: 3,
            title: st.name, text: 'Без уроків ' + U.pl(gap, 'день', 'дні', 'днів') + ', наступний не призначено'
          });
        }
      }
    });

    return U.sortBy(out, function (x) { return x.priority; });
  };

  /* ============================================================
     Дошки уроків
     ============================================================ */

  S.BOARD_BG = ['grid', 'dots', 'blank'];

  /* kind: 'lesson' — слайди уроку, 'hw' — слайди домашнього завдання.
     hidden: 1 — слайд лишається в репетитора, але учневі не публікується. */
  S.SLIDE_KINDS = ['lesson', 'hw'];

  S.newSlide = function (title, kind) {
    return {
      id: U.uid('sl'), title: title || '', bg: 'grid', items: [],
      kind: kind === 'hw' ? 'hw' : 'lesson', hidden: 0
    };
  };

  /** Слайди одного рядка, у їхньому порядку. Старі слайди без kind — урок. */
  S.slideKind = function (s) { return s && s.kind === 'hw' ? 'hw' : 'lesson'; };

  /**
   * Дохід за період у гривнях — кожна оплата за КУРСОМ СВОГО ДНЯ.
   *
   * Раніше тут була сума по валютах, переведена сьогоднішнім курсом. Через
   * це заробіток за минулий місяць мінявся щодня разом із курсом, хоча
   * гроші отримані давно й більше не змінюються.
   *
   * partial означає «щось порахували наближено»: для якоїсь валюти немає
   * курсу взагалі або архівний за той день ще не приїхав.
   */
  S.incomeUAHBetween = function (from, to) {
    var uah = 0, exact = true, missing = [];

    S.paymentsBetween(from, to).forEach(function (p) {
      var c = S.paymentCur(p);
      var v = S.uahOf(p, p.amount, c);
      if (v == null) {
        exact = false;
        if (missing.indexOf(c) < 0) missing.push(c);
        return;
      }
      uah += v;
      if (c !== 'UAH' && !(p.rate > 0) &&
          window.Rates && Rates.isHistoric && !Rates.isHistoric(c, p.date)) exact = false;
    });

    return { uah: uah, partial: !exact, missing: missing };
  };

  /**
   * Курс, за яким рахувати цей урок або оплату.
   *
   * Спершу той, що записаний у самому записі: його зберігають у мить, коли
   * урок відмічають проведеним чи вносять оплату, — точнішого джерела не
   * буває. Далі архів НБУ за той день. І лише як останній варіант —
   * сьогоднішній курс.
   *
   * Це не дрібниця. Раніше заробіток за минулий тиждень мінявся щодня разом
   * із курсом, хоча гроші давно отримані.
   */
  S.rateFor = function (rec, cur) {
    if (!cur || cur === 'UAH') return 1;
    if (rec && rec.rate > 0) return rec.rate;
    var when = rec && (rec.date || rec.createdAt);
    if (window.Rates && Rates.forDate) return Rates.forDate(cur, when);
    return (window.Rates && Rates.get(cur)) || 0;
  };

  /** Сума запису в гривнях за його власним курсом. */
  S.uahOf = function (rec, amount, cur) {
    var rate = S.rateFor(rec, cur);
    return rate > 0 ? (Number(amount) || 0) * rate : null;
  };

  /**
   * Курс того самого дня, який можна записати в запис назавжди, — або 0.
   *
   * Заморожувати можна лише справжній курс дня: архівний НБУ за ту дату або
   * сьогоднішній, якщо сьогодні курс уже оновлено. Досі урок, відмічений у
   * пʼятницю за понеділок, отримував пʼятничний курс (архівний ще не
   * приїхав, а forDate віддає поточний) — і гривневий дохід назавжди
   * рахувався неправильно, ще й без позначки «≈». Незаморожений запис
   * нічого не губить: S.uahOf візьме архівний курс, щойно він приїде.
   */
  S.exactRate = function (rec, cur) {
    var R = window.Rates;
    if (!cur || cur === 'UAH' || !R || !R.isHistoric) return 0;
    /* Валюта лише з ручним курсом: архіву для неї не буде ніколи, тож
       незаморожений запис щоразу перераховувався б за нинішнім ручним — і
       минулий дохід мінявся б із кожною його правкою. Ручний курс і є
       курсом дня, коли гроші стали фактом. Але лише коли НБУ вже відповідав
       і цієї валюти не має: на пристрої, куди курс НБУ ще жодного разу не
       приїхав, «ручний» долар — лише запасний, а справжній архівний прийде. */
    var nbu = R.state && R.state();
    if (R.sourceOf && R.sourceOf(cur) === 'manual' && nbu && nbu.map && Object.keys(nbu.map).length) {
      var own = R.get(cur);
      return own > 0 ? own : 0;
    }
    var when = rec && (rec.date || rec.createdAt);
    if (!R.isHistoric(cur, when)) return 0;
    var day = String(when || '').slice(0, 10);
    if (day >= U.ymd(new Date()) && R.isFresh && !R.isFresh()) return 0;   // сьогоднішній ще не оновлено
    var rate = R.forDate(cur, when);
    return rate > 0 ? rate : 0;
  };

  /**
   * Запамʼятати курс у записі. Викликається в мить, коли гроші стають
   * фактом: урок проведено, оплату внесено.
   */
  S.freezeRate = function (name, id, cur) {
    if (!cur || cur === 'UAH') return;
    var rec = S.get(name, id);
    if (!rec || rec.rate > 0) return;          // вже заморожено — не чіпаємо
    var rate = S.exactRate(rec, cur);
    if (rate > 0) S.update(name, id, { rate: rate });
  };

  /**
   * Дописати курс у старі записи, яким його бракує. Повертає, скільком.
   *
   * Курс заморожується в мить, коли гроші стають фактом, — але лише якщо
   * справжній курс того дня вже відомий. Оплата, внесена раніше, ніж
   * приїхав архів НБУ, лишалась без курсу назавжди, і кожен пристрій
   * рахував її своїм: дохід на телефоні й ноутбуці розходився (на 9 ₴).
   * Тепер перший пристрій, що знає курс дня, записує його в запис, а
   * обмін везе запис на решту — і рахують усі однаково.
   */
  S.freezeMissingRates = function () {
    var n = 0, touched = [];
    function fix(name, rec, cur) {
      if (!rec || !cur || cur === 'UAH' || rec.rate > 0) return;
      var rate = S.exactRate(rec, cur);
      if (!(rate > 0)) return;
      rec.rate = rate;
      touched.push([name, rec.id]);
      n++;
    }
    (db.payments || []).forEach(function (p) { fix('payments', p, S.paymentCur(p)); });
    (db.lessons || []).forEach(function (l) {
      if (l.status === 'done') fix('lessons', l, S.lessonCur(l));
    });
    if (n) {
      S.save();
      if (window.RecSync) touched.forEach(function (t) { RecSync.mark(t[0], t[1]); });
    }
    return n;
  };

  /** Дошка уроку або null, якщо її ще не створювали. */
  S.getBoard = function (lessonId) {
    return db.boards.find(function (b) { return b.lessonId === lessonId; }) || null;
  };

  /**
   * Проставити номери об'єктам, намальованим до того, як номери з'явилися.
   *
   * Без номера об'єкт не можна назвати — а отже не можна сказати «пересунули
   * оцей». Дошки, намальовані раніше, інакше лишилися б поза спільним
   * малюванням назавжди. Повертає true, якщо щось довелося дописати.
   */
  S.ensureItemIds = function (board) {
    var touched = false;
    ((board && board.slides) || []).forEach(function (sl) {
      (sl.items || []).forEach(function (it) {
        if (it && !it.id) {
          it.id = U.uid('it');
          touched = true;
        }
      });
    });
    return touched;
  };

  /** Дошка уроку; якщо немає — створюється з одним порожнім слайдом. */
  S.ensureBoard = function (lessonId) {
    var b = S.getBoard(lessonId);
    if (b) {
      if (!b.slides || !b.slides.length) b.slides = [S.newSlide()];
      if (S.ensureItemIds(b)) { S.touchBoards(boardKey(b)); S.save(); }
      return b;
    }
    /* Перший слайд має однаковий номер на всіх пристроях. Якщо дошку того
       самого уроку відкрили на двох пристроях раніше, ніж вони побачили
       одне одного, їхні перші слайди зливаються в один, а не стають двома. */
    var first = S.newSlide();
    first.id = 'sl0-' + lessonId;
    b = {
      id: U.uid('brd'),
      lessonId: lessonId,
      slides: [first],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    db.boards.push(b);
    if (window.BoardOps && BoardOps.prepare) BoardOps.prepare(b);
    S.touchBoards(boardKey(b));
    S.save();
    return b;
  };

  /* Слайд, на якому дошку лишили, — щоб наступного разу відкрити її там,
  на будь-якому пристрої. Номер слайда, а не порядковий: слайди переставляють.

  Дві памʼяті. Пристрій — одразу, на кожне перемикання (localStorage,
  дешево). Записи boardat ({id: урок, sl, at}) — для інших пристроїв, і не
  на кожне перемикання: гортання посеред уроку не має щоразу писати всю
  базу й слати її на сервер. Пишемо, коли зупинились на кілька секунд,
  вийшли з дошки чи сховали вкладку. Важить свіжіше (at), а at завжди
  більший за відоме: годинники пристроїв можуть розходитись.

  Запису немає ніде (дошку відкривали до v237 чи ні разу) — слайд, на який
  додавали найпізніше: номер обʼєкта починається з часу його появи. */
  var BOARD_AT = 'mathhub_board_at', BOARD_AT_MAX = 300, SLIDE_SYNC_MS = 4000;
  var slidePending = {}, slideTimer = null;

  function localAt() {
    var m;
    try { m = JSON.parse(localStorage.getItem(BOARD_AT) || '{}') || {}; } catch (e) { m = {}; }
    // v237 писав просто номер слайда, у порядку відкриття
    Object.keys(m).forEach(function (k, i) { if (typeof m[k] === 'string') m[k] = [m[k], i + 1]; });
    return m;
  }

  function boardAtRec(id) { return (db.boardat || []).filter(function (r) { return r.id === id; })[0] || null; }

  /** Де лишили дошки: {урок: слайд}, від давніх до свіжих. */
  S.boardStarts = function () {
    var m = localAt(), all = {};
    Object.keys(m).forEach(function (k) { all[k] = { sl: m[k][0], at: m[k][1] }; });
    (db.boardat || []).forEach(function (r) {
      if (r && r.id && r.sl && (!all[r.id] || Number(r.at) > all[r.id].at)) all[r.id] = { sl: r.sl, at: Number(r.at) || 0 };
    });
    var out = {};
    Object.keys(all).sort(function (x, y) { return all[x].at - all[y].at; }).forEach(function (k) { out[k] = all[k].sl; });
    return out;
  };

  S.rememberSlide = function (lessonId, slideId) { markSlide(lessonId, slideId, false); };

  /* Дошку відкрили. Слайд той, на якому вона відкрилась, тож нічий вибір
     не перебиває, — лише час: «відкривали щойно» (за ним вибирається
     дошка учня, див. homeLesson). */
  S.boardOpened = function (lessonId, slideId) { markSlide(lessonId, slideId, true); };

  function markSlide(lessonId, slideId, touch) {
    var m = localAt(), rec = boardAtRec(lessonId);
    var known = Math.max(m[lessonId] ? m[lessonId][1] : 0, rec ? Number(rec.at) || 0 : 0);
    if (!touch && m[lessonId] && m[lessonId][0] === slideId && known === m[lessonId][1]) return;
    delete m[lessonId];
    m[lessonId] = [slideId, Math.max(Date.now(), known + 1)];
    var keys = Object.keys(m);
    keys.slice(0, Math.max(0, keys.length - BOARD_AT_MAX)).forEach(function (k) { delete m[k]; });
    try { localStorage.setItem(BOARD_AT, JSON.stringify(m)); } catch (e) {}
    slidePending[lessonId] = m[lessonId];
    if (!slideTimer) slideTimer = setTimeout(function () { slideTimer = null; S.flushSlides(); }, SLIDE_SYNC_MS);
  }

  /* Записи «відкрито» — один раз на всі уроки, а не на кожен (портал питав
     про всі уроки — секунди). */
  function boardAtIndex() {
    var idx = {};
    (db.boardat || []).forEach(function (r) { if (r && r.id && !idx[r.id]) idx[r.id] = r; });
    return idx;
  }
  /* Коли з дошкою уроку востаннє працювали (мс): відкривали чи гортали — або
     змінювали. Записи «відкривали» ведуться лише з 08.12.26, а дошка, з якою
     працювали раніше (чи яку змінив учень, Telegram, інший пристрій), знає час
     своєї останньої зміни. Без нього вона рахувалась «ніколи не відкритою».
     Дошки й запису немає — 0. m — записи цього браузера (localAt). */
  function seenAt(id, m, recs) {
    var rec = recs[id], b = S.getBoard(id);
    return Math.max(m[id] ? Number(m[id][1]) || 0 : 0, rec ? Number(rec.at) || 0 : 0,
      b ? Date.parse(b.updatedAt) || 0 : 0);
  }

  /** Запамʼятоване тут — у записи для інших пристроїв. */
  S.flushSlides = function () {
    if (slideTimer) { clearTimeout(slideTimer); slideTimer = null; }
    var ids = Object.keys(slidePending);
    if (!ids.length || !db) return;
    db.boardat = db.boardat || [];
    ids.forEach(function (id) {
      var v = slidePending[id], rec = boardAtRec(id);
      if (rec && Number(rec.at) >= v[1]) return;              // чужий свіжіший — не перебиваємо
      if (rec) S.update('boardat', id, { sl: v[0], at: v[1] });
      else S.add('boardat', { id: id, sl: v[0], at: v[1] });
    });
    slidePending = {};
    if (db.boardat.length > BOARD_AT_MAX) {
      db.boardat.slice().sort(function (x, y) { return (Number(x.at) || 0) - (Number(y.at) || 0); })
        .slice(0, db.boardat.length - BOARD_AT_MAX)
        .forEach(function (r) { S.remove('boardat', r.id); });
    }
  };
  try {
    window.addEventListener('pagehide', function () { S.flushSlides(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') S.flushSlides();
    });
  } catch (e) {}

  /** Порядковий номер слайда, з якого відкривати дошку. */
  S.boardStart = function (lessonId) {
    var b = S.getBoard(lessonId);
    return b ? BoardCore.startAt(b.slides || [], S.boardStarts()[lessonId]) : 0;
  };

  /* ---------- Одна дошка на всі уроки учня ----------
     Рішення 12.12.26: урок відкриває дошку учня, і нові слайди лягають туди ж.
     Лежить вона й далі під номером уроку, на якому її почали: нічого не
     переїжджає, посилання учня те саме. Урок зі своєю дошкою (записи чи
     посилання) відкриває свою, — так лишаються на місці окремі дошки,
     зроблені до цього рішення. Яка дошка — учнева, записано в учні
     (st.board, з 15.12); доти — виводимо, див. homeLesson. */

  /* Своя дошка уроку — та, яку він і відкриває: на ній є записи або в учня
     вже є посилання на неї. Інакше учень дивився б на чистий аркуш, а
     надіслане ним туди ніхто б не побачив (огляд v274). Дошка сюди ще не
     доїхала, а урок каже, що є, — є. Складена на дошку учня (S.foldBoard) —
     вже не своя. */
  function hasOwnBoard(l, boards) {
    if (l.folded) return false;
    var b = boards ? boards[l.id] : S.getBoard(l.id);
    return b ? linked(b) || inked(b) : !!l.hasBoard;
  }
  /** {урок: дошка} — щоб не шукати дошку кожного уроку окремо (S.getBoard — перебір). */
  function boardsByLesson() {
    var map = {};
    db.boards.forEach(function (b) { if (!map[b.lessonId]) map[b.lessonId] = b; });
    return map;
  }
  function inked(b) { return (b.slides || []).some(function (s) { return (s.items || []).length; }); }
  function linked(b) { return !!(b.share && b.share.token); }

  /* Урок, під чиїм номером лежить дошка учня. Записана в учні — вона, поки
     її урок живий. Ні — виводимо: де востаннє змінювались записи (відкрити
     чи погортати давню дошку — не привід переїжджати, огляд v274); без
     записів — на яку вже є посилання; далі — яку відкривали. Жодної — undefined. */
  function homeLesson(studentId) {
    var st = S.get('students', studentId), kept = st && st.board ? S.get('lessons', st.board) : null;
    if (kept && kept.studentId === studentId) return kept;
    var boards = boardsByLesson(), m = null, recs = null, best, top = [0, 0, ''];
    function seen(id) {
      if (!m) { m = localAt(); recs = boardAtIndex(); }
      return seenAt(id, m, recs);
    }
    db.lessons.forEach(function (l) {
      var b = boards[l.id];
      // дошки в уроку немає (чи її вже складено) — нема чого й відкривати
      if (l.studentId !== studentId || l.folded || !(b || l.hasBoard)) return;
      var rank = homeRank(l, b, seen);
      if (!rank) return;
      rank.push(String(l.date));
      if (outranks(rank, top)) { best = l; top = rank; }
    });
    return best;
  }
  /** Наскільки дошка уроку схожа на дошку учня: [рівень, час]; null — це не вона. */
  function homeRank(l, b, seen) {
    if (b && inked(b)) return [3, Date.parse(b.updatedAt) || 0];
    if (b && linked(b)) return [2, Date.parse(b.share.at) || 0];
    var at = seen(l.id);
    return at ? [b ? 1 : 3, at] : null;                // ще не доїхала, а урок каже, що є, — як із записами
  }
  /** [рівень, час, дата уроку]: вищий рівень, тоді свіжіший час, тоді пізніший урок. */
  function outranks(a, b) { return (a[0] - b[0] || a[1] - b[1] || (a[2] > b[2]) - (a[2] < b[2])) > 0; }

  /**
   * Урок відкрив дошку учня — записати її в учні: тоді ні перегляд, ні
   * правка окремих давніх дошок її не підмінять (огляд v274: відкрив давню —
   * і всі нові уроки поїхали туди). Окрема давня дошка, відкрита зі свого
   * уроку, себе дошкою учня не робить.
   */
  S.keepStudentBoard = function (key) {
    var l = S.get('lessons', key), st = l && S.get('students', l.studentId);
    if (!st || st.board === key || homeLesson(st.id) !== l) return;
    S.update('students', st.id, { board: key });
  };

  /** Під чиїм номером лежить дошка, яку відкриває урок (чи власна справа). */
  S.boardOf = function (id) {
    var l = S.get('lessons', id);
    if (!l || hasOwnBoard(l)) return id;
    return (homeLesson(l.studentId) || l).id;
  };

  /* ---------- Окремі давні дошки — слайдами на дошку учня (23.12.26) ----------
     До 12.12 дошка була в кожного уроку, і їх лишилась купа. Кожна стає
     слайдами тієї однієї, що в учня; урок памʼятає, коли це сталось (folded),
     і відтоді відкриває її. Первісна дошка лежить у базі, як лежала: нічого
     не стирається. */

  /**
   * Уроки, чиї окремі дошки вже можна скласти, — від давніших. В учня є
   * посилання на давню дошку, а на його спільну ще ні — ця чекає: відкрити
   * учневі спільну вирішує репетитор, а не прибирання.
   */
  S.looseBoards = function () {
    var boards = boardsByLesson(), homes = {};
    function home(id) { return id in homes ? homes[id] : (homes[id] = homeLesson(id)); }
    return U.sortBy(db.lessons.filter(function (l) {
      var own = boards[l.id], h = own && hasOwnBoard(l, boards) && home(l.studentId), to = h && boards[h.id];
      return to && to !== own && (linked(to) || !linked(own));
    }), function (l) { return String(l.date); });
  };

  /* Слайди давньої дошки такими, якими стануть на дошці учня: ті самі номери
     (два пристрої складуть одне й те саме), у назві — дата уроку. Чого учень
     не бачив — посилання на ту дошку не було, — те й лишається схованим. */
  function foldedSlides(l, from, have) {
    var full = from.slides.filter(function (s) { return (s.items || []).length && !have[s.id]; });
    return full.map(function (s, i) {
      var c = JSON.parse(JSON.stringify(s)), tail = s.title || (full.length > 1 ? i + 1 : '');
      c.title = U.fmtDateLong(l.date) + (tail ? ' · ' + tail : '');
      if (!linked(from)) c.hidden = 1;
      return c;
    });
  }

  /** Окрему дошку уроку — на дошку учня: перед теперішніми слайдами, за датою уроків. */
  S.foldBoard = function (lessonId) {
    var l = S.get('lessons', lessonId), home = homeLesson(l.studentId), to = S.getBoard(home.id);
    var have = {}, older = {}, at = 0;
    db.lessons.forEach(function (x) {
      var b = x.folded && x.studentId === l.studentId && x.date < l.date && S.getBoard(x.id);
      if (b) b.slides.forEach(function (s) { older[s.id] = 1; });
    });
    to.slides.forEach(function (s, i) { have[s.id] = 1; if (older[s.id]) at = i + 1; });
    to.slides.splice.apply(to.slides, [at, 0].concat(foldedSlides(l, S.getBoard(lessonId), have)));
    S.saveBoard(to);
    S.keepStudentBoard(home.id);
    S.update('lessons', lessonId, { folded: new Date().toISOString() });
  };

  /** Дошки, за чиїм посиланням учень щось бачить (давні посилання лише переадресовують). */
  S.sharedBoards = function () {
    return db.boards.filter(function (b) { return linked(b) && !b.share.moved; });
  };

  /**
   * Який урок зараз на цій дошці (про нього шапка, «Проведено», нове ДЗ і
   * дата на сторінці учня). Окрема давня дошка — завжди її урок; власна
   * справа — null.
   */
  S.boardLesson = function (key, now) {
    var own = S.get('lessons', key);
    if (!own || homeLesson(own.studentId) !== own) return own;
    return lessonNow(own.studentId, own, now);
  };

  /** Урок, на якому відкривати дошку учня, коли заходять не з уроку (сторінка учня). Немає ні уроків, ні дошки — undefined. */
  S.lessonNow = function (studentId, now) { return lessonNow(studentId, homeLesson(studentId), now); };

  /** Під цим уроком лежить дошка учня — одна на всі його уроки, а не окрема давня. */
  S.holdsStudentBoard = function (lessonId) {
    var l = S.get('lessons', lessonId);
    return !!l && homeLesson(l.studentId) === l;
  };

  /* Сьогоднішній урок (з кількох — найближчий до цієї миті); сьогодні
     немає — останній, що вже був; і такого нема — найближчий попереду.
     Рішення 16.12.26: «коли заходжу на дошку, я можу провести останнє
     заняття». Найближчий до миті вже наступного дня після уроку ставав
     майбутнім, і «Проведено» позначило б урок, якого ще не було. Скасовані
     не беруться, як і уроки з окремими давніми дошками — ті відкривають свою.
     Не лишилось жодного — урок, на якому дошку почали, хай і скасований:
     дошка є, то й відкриватись має (огляд 16.12). */
  function lessonNow(studentId, home, now) {
    var t = (now || new Date()).getTime(), day = U.ymd(new Date(t)), boards = boardsByLesson();
    function at(l) { return U.toDate(l.date).getTime(); }
    var mine = db.lessons.filter(function (l) {
      return l.studentId === studentId && l.status !== 'cancelled' && (l === home || !hasOwnBoard(l, boards));
    });
    var today = mine.filter(function (l) { return U.ymd(l.date) === day; });
    if (today.length) return today.sort(function (a, b) { return Math.abs(at(a) - t) - Math.abs(at(b) - t); })[0];
    var past = mine.filter(function (l) { return at(l) <= t; });
    if (past.length) return past.sort(function (a, b) { return at(b) - at(a); })[0];
    return mine.sort(function (a, b) { return at(a) - at(b); })[0] || home;
  }

  /**
   * Дошка учня — та сама, яку відкривають його уроки: перелік дошок на дошці,
   * куди класти фото з Telegram. Слайд — де її лишили. Дошок немає — останній
   * урок, що вже був, а як нема — найближчий. {lessonId, slideId} або null.
   */
  S.studentBoard = function (studentId) {
    var last = homeLesson(studentId);
    if (last) {
      var sl = S.boardStarts()[last.id], b = S.getBoard(last.id);
      var has = b && (b.slides || []).some(function (x) { return x.id === sl; });
      return { lessonId: last.id, slideId: has ? sl : null };
    }
    var now = U.ymd(new Date()) + 'T23:59';
    var mine = db.lessons.filter(function (x) { return x.studentId === studentId && x.status !== 'cancelled'; });
    var past = mine.filter(function (x) { return String(x.date) <= now; })
      .sort(function (a, c) { return String(c.date).localeCompare(String(a.date)); });
    var soon = mine.filter(function (x) { return String(x.date) > now; })
      .sort(function (a, c) { return String(a.date).localeCompare(String(c.date)); });
    var pick = past[0] || soon[0];
    return pick ? { lessonId: pick.id, slideId: null } : null;
  };

  S.saveBoard = function (board) {
    board.updatedAt = new Date().toISOString();
    var i = db.boards.findIndex(function (b) { return b.id === board.id; });
    if (i < 0) db.boards.push(board);
    /* Базу могли перечитати з диска (зміна з іншої вкладки) — тоді тут
       лежить інший обʼєкт тієї самої дошки, а малюють у цьому. Без підміни
       на диск ішла стара копія, і все намальоване після перечитування жило
       лише в памʼяті. */
    else if (db.boards[i] !== board) db.boards[i] = board;
    S.touchBoards(boardKey(board));
    /* Лише дошки, а не вся база. Досі кожне збереження дошки (а на уроці —
       після кожного штриха) ще й серіалізувало всю базу в localStorage і
       будило календар та портали всіх учнів. Базу й хуки кличемо лише тоді,
       коли дошка вперше отримала вміст: тоді в порталі учня зʼявляється
       посилання на урок. */
    var has = (board.slides || []).some(function (s) { return (s.items || []).length; });
    if (has && !hadContent.get(board)) {
      hadContent.set(board, true);
      markDrawn(board.lessonId);
      S.save();
    } else {
      if (has) hadContent.set(board, true);
      saveBoardsOnly();
    }
    if (window.BoardSync) BoardSync.mark(board.lessonId);
  };

  var hadContent = new WeakMap();

  /* Обмін увімкнено, а записи ще не звірені з сервером: тутешня копія
     уроку може бути давньою, і правка в ній поїхала б поверх свіжішої. */
  function recordsUnsettled() {
    return !!(window.RecSync && RecSync.hasPulled && !RecSync.hasPulled() &&
      window.Cloud && Cloud.available && Cloud.available() && Cloud.signedIn && Cloud.signedIn());
  }

  /* Урок, на дошці якого щось є, несе про це позначку в самому записі.
     Запис уроку доходить до всіх пристроїв, а дошка — окремо й не завжди
     встигає (буває, на сервері вона лише в журналі, без знімка). Без
     позначки інший пристрій вважав урок порожнім і прибирав його разом
     із роботою: архів, зміна розкладу, двійники. */
  function markDrawn(lessonId) {
    if (recordsUnsettled()) return false;           // позначить S.markDrawnLessons після читання
    var l = S.get('lessons', lessonId);
    if (!l || l.hasBoard) return false;
    l.hasBoard = 1;
    l.updatedAt = new Date().toISOString();
    return true;
  }

  /** Позначити всі уроки з непорожніми дошками — і ті, що намальовані до позначки. */
  S.markDrawnLessons = function () {
    var n = 0;
    db.boards.forEach(function (b) {
      if ((b.slides || []).some(function (s) { return (s.items || []).length; }) && markDrawn(b.lessonId)) n++;
    });
    if (n) S.save();
    return n;
  };

  function saveBoardsOnly() {
    try {
      if (readFailed.boards) { warnBlocked(); return; }
      writeBoards();
    } catch (e) {
      lastSaveFailed = true;
      console.warn('S.saveBoard (дошки не записались, на сервер ідуть з памʼяті):', e);
    }
  }

  /**
   * Записати лише позначені дошки (S.touchBoards) — без бази й без слухачів.
   * Для обміну дошками: його стан живе в самій дошці. Досі він кликав
   * S.save() — запис усієї бази кабінету в localStorage, перегляд усіх
   * записів, календар, портали — після кожного штриха, і на великій базі
   * це були помітні паузи посеред письма.
   */
  S.saveBoards = function () { saveBoardsOnly(); };

  /** Скільки слайдів і об'єктів на дошці уроку (для індикаторів у списках). */
  S.boardStats = function (lessonId) {
    var b = S.getBoard(lessonId);
    if (!b) return null;
    var items = 0;
    b.slides.forEach(function (s) { items += (s.items || []).length; });
    return { slides: b.slides.length, items: items, empty: items === 0, updatedAt: b.updatedAt };
  };

  /** Уроки учня, на яких є непорожня дошка — від найновіших. */
  S.boardsOf = function (studentId) {
    return S.lessonsOf(studentId).filter(function (l) {
      var st = !l.folded && S.boardStats(l.id);
      return st && !st.empty;
    });
  };

  /** Усі непорожні дошки по всій базі. */
  S.allBoards = function () {
    return U.sortBy(db.boards.filter(function (b) {
      return !(S.get('lessons', b.lessonId) || {}).folded && b.slides.some(function (s) { return (s.items || []).length; });
    }), function (b) { return b.updatedAt; }, true);
  };

  /* ============================================================
     Постійний розклад: уроки з шаблону створюються самі
     ============================================================ */

  var FILL_DAYS = 28;   // на скільки днів уперед тримаємо розклад заповненим

  function slotIso(day, slot, weekStart) {
    var d = U.addDays(weekStart, slot.day - 1);
    return U.ymd(d) + 'T' + slot.time;
  }

  /** Чи вже є урок цього учня на таку саму дату й час. */
  function hasLessonAt(studentId, iso) {
    return db.lessons.some(function (l) {
      return l.studentId === studentId && l.date === iso;
    });
  }

  /* Номер уроку з постійного розкладу складається з учня й часу слота.
     Той самий слот, заповнений на двох пристроях, стає одним записом, а не
     двома: обмін зливає записи за номером. */
  function templateId(studentId, iso) {
    return 'tpl_' + studentId + '_' + String(iso).replace(/[^0-9]/g, '');
  }

  function createFromSlot(st, iso) {
    var id = templateId(st.id, iso);
    // такий номер уже є — урок із цього слота перенесли чи змінили; місце не порожнє
    if (S.get('lessons', id)) return null;
    return S.add('lessons', {
      id: id,
      studentId: st.id, date: iso, duration: st.duration || 60,
      price: st.price, currency: st.currency || 'UAH',
      topic: '', status: 'planned', notes: '', fromTemplate: 1
    });
  }

  /* Урок постійного розкладу, у якому ще нічого немає: ні теми, ні
     конспекту, ні оплати, ні ДЗ, ні записів на дошці. Лише такий програма
     має право прибрати сама — усе інше вже робота. */
  function isBareTemplate(l) { return bareState(l) === 'bare'; }

  /* 'bare' — порожній; 'work' — у ньому робота; 'unknown' — порожній, якщо
     не рахувати дошки на сервері, а список дошок сервера ще невідомий. */
  function bareState(l) {
    if (!l || !l.fromTemplate || l.status !== 'planned') return 'work';
    if (l.topic || l.notes || l.paid || l.hasBoard) return 'work';
    if (db.payments.some(function (p) { return p.lessonId === l.id; })) return 'work';
    if (db.homeworks.some(function (h) { return h.lessonId === l.id; })) return 'work';
    var b = db.boards.filter(function (x) { return x.lessonId === l.id; })[0];
    if (b && (b.slides || []).some(function (s) { return (s.items || []).length; })) return 'work';
    /* Тутешньої копії дошки може ще не бути: її малювали на іншому
       пристрої (ще до позначки hasBoard), а сюди вона не доїхала. Дошка є
       на сервері — урок не порожній. Список сервера ще невідомий (а обмін
       увімкнено) — вирішимо пізніше (див. S.runTidy): краще почекати, ніж
       стерти чужу роботу. */
    if (window.BoardOps && BoardOps.serverHas && window.Cloud && Cloud.available && Cloud.available() &&
        Cloud.signedIn && Cloud.signedIn()) {
      var onServer = BoardOps.serverHas(l.id);
      if (onServer === null) return 'unknown';
      if (onServer) return 'work';
    }
    return 'bare';
  }

  /* ---------- Відкладене прибирання ----------
     Архів, повернення з архіву й зміна розкладу прибирають порожні уроки
     шаблону. Коли про частину з них ще не можна сказати, чи вони порожні
     (без мережі дошки сервера невідомі), досі їх просто лишали — назавжди:
     після повернення з архіву «не відмічені» уроки часу відсутності
     зʼїдали запас учня, а після зміни розкладу старі дні лишались. Тепер
     така робота запамʼятовується (у цьому браузері) й доробляється, щойно
     дошки сервера прочитано (S.runTidy). */
  var TIDY = 'mathhub.tidy';
  function tidyList() {
    try { return JSON.parse(localStorage.getItem(TIDY) || '[]') || []; } catch (e) { return []; }
  }
  function saveTidy(list) {
    try {
      if (list.length) localStorage.setItem(TIDY, JSON.stringify(list));
      else localStorage.removeItem(TIDY);
    } catch (e) {}
  }
  function sameTask(a, b) { return a.k === b.k && a.s === b.s && a.from === b.from && a.to === b.to; }
  function noteTidy(task, open) {
    var list = tidyList().filter(function (x) { return !sameTask(x, task); });
    if (open) list.push(task);
    saveTidy(list);
  }

  /* Порожні уроки учня, що підходять під fits, — прибрати зараз;
     невизначені — лишити до наступного разу (task). */
  function sweepBare(studentId, fits, task) {
    var drop = [], undecided = 0;
    db.lessons.forEach(function (l) {
      if (l.studentId !== studentId || !fits(l)) return;
      var s = bareState(l);
      if (s === 'bare') drop.push(l);
      else if (s === 'unknown') undecided++;
    });
    noteTidy(task, undecided > 0);
    return drop;
  }

  // в архіві: усе майбутнє порожнє з шаблону
  function tidyArchived(studentId) {
    var now = new Date();
    return dropLessons(sweepBare(studentId, function (l) { return U.toDate(l.date) >= now; },
      { k: 'archive', s: studentId }));
  }
  // час відсутності [from, to): порожнє з шаблону, що припало на нього
  function tidyGap(studentId, from, to, strict) {
    var a = new Date(from), b = new Date(to);
    return dropLessons(sweepBare(studentId, function (l) {
      var d = U.toDate(l.date);
      return (strict ? d > a : d >= a) && d < b;
    }, { k: 'gap', s: studentId, from: a.toISOString(), to: b.toISOString(), strict: strict ? 1 : 0 }));
  }

  /** Доробити відкладене прибирання. Кличеться, коли дошки сервера вже прочитано. */
  S.runTidy = function () {
    if (recordsUnsettled()) return 0;
    var list = tidyList();
    if (!list.length) return 0;
    var n = 0;
    list.forEach(function (t) {
      var st = S.get('students', t.s);
      if (!st) { noteTidy(t, false); return; }
      if (t.k === 'archive') {
        if (st.archived) n += tidyArchived(st.id); else noteTidy(t, false);
      } else if (t.k === 'prune') {
        if (!st.archived) n += S.pruneStudentTemplate(st.id); else noteTidy(t, false);
      } else if (t.k === 'gap') {
        n += tidyGap(st.id, t.from, t.to, !!t.strict);
      } else noteTidy(t, false);
    });
    return n;
  };

  /* Прибрати уроки всюди — разом із їхніми (порожніми) дошками. Без
     позначки «місце звільнено»: це прибирання програми, а не рішення
     людини, і слот лишається доступним для постійного розкладу. */
  function dropLessons(list) {
    if (!list || !list.length) return 0;
    var gone = {};
    list.forEach(function (l) { gone[l.id] = 1; });
    S.removeBoards(Object.keys(gone));
    db.lessons = db.lessons.filter(function (l) { return !gone[l.id]; });
    Object.keys(gone).forEach(function (id) { syncDel('lessons', id); });
    S.save();
    return Object.keys(gone).length;
  }

  /**
   * Двійники уроків постійного розкладу: той самий учень і час, обидва
   * заплановані з шаблону. Лишалися з тих часів, коли два пристрої
   * заповнювали розклад, не бачачи один одного. Лишаємо той, у якому є
   * робота, а за рівних — старший; прибираємо лише порожні.
   */
  S.dedupeTemplateLessons = function () {
    var groups = {};
    var now = new Date();
    db.lessons.forEach(function (l) {
      if (!l || !l.fromTemplate || l.status !== 'planned') return;
      // лише майбутні: у минулих могла вже бути робота, про яку тут ще не знають
      if (!(U.toDate(l.date) > now)) return;
      var k = l.studentId + '|' + l.date;
      (groups[k] = groups[k] || []).push(l);
    });
    var extra = [];
    Object.keys(groups).forEach(function (k) {
      var g = groups[k];
      if (g.length < 2) return;
      g.sort(function (a, b) {
        var wa = isBareTemplate(a) ? 0 : 1, wb = isBareTemplate(b) ? 0 : 1;
        if (wa !== wb) return wb - wa;
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      });
      g.slice(1).forEach(function (l) { if (isBareTemplate(l)) extra.push(l); });
    });
    return dropLessons(extra);
  };

  /* ---------- Вихідні ----------
     Номер запису — сама дата: день, позначений двічі чи на двох пристроях,
     лишається одним записом. Уроків, що вже стоять, вихідний не чіпає —
     перенести їх чи скасувати, вирішує репетитор; нових постійний розклад
     на нього не ставить (S.freedSlots). */
  S.isDayOff = function (day) { return !!S.get('daysoff', day); };

  /** Вихідні від from до to включно: ['2026-12-29', …] за порядком. */
  S.daysOffBetween = function (from, to) {
    var a = U.ymd(from), b = U.ymd(to);
    return db.daysoff.map(function (x) { return x.id; }).filter(function (d) { return d >= a && d <= b; }).sort();
  };

  /** Позначити день вихідним; ще раз — знову робочий. */
  S.toggleDayOff = function (day) {
    if (!S.remove('daysoff', day)) { S.add('daysoff', { id: day }); return; }
    // уроки, яких через вихідний не створено, — на місце; далі за fillUntil розклад і так ще порожній
    if (day <= db.fillUntil) S.students().forEach(function (st) { S.fillStudentTemplate(st.id, 1, day); });
  };

  /** Місця постійного розкладу, які лишаються порожніми: звільнені рукою (slotGone) і всі, що припали на вихідні. */
  S.freedSlots = function (st) {
    var out = (st.slotGone || []).slice();
    db.daysoff.forEach(function (x) { st.schedule.forEach(function (s) { out.push(x.id + 'T' + s.time); }); });
    return out;
  };

  /**
   * Створити уроки за постійним розкладом одного учня — від дати `from`
   * (за замовчуванням сьогодні) на `days` уперед. Дублікати пропускаються.
   */
  S.fillStudentTemplate = function (studentId, days, from) {
    var st = S.get('students', studentId);
    if (!st || !st.schedule || !st.schedule.length) return 0;
    var start = from ? U.toDate(from) : U.today();
    var end = U.addDays(start, days || FILL_DAYS);
    var made = 0;

    var nowTs = new Date();
    // місця, звільнені рукою (урок перенесли чи видалили), і вихідні не заповнюємо
    var gone = {};
    S.freedSlots(st).forEach(function (x) { gone[x] = 1; });

    var weekStart = U.startOfWeek(start);
    while (weekStart <= end) {
      /* eslint-disable no-loop-func */
      st.schedule.forEach(function (slot) {
        var iso = slotIso(0, slot, weekStart);
        var d = U.toDate(iso);
        // і не в минулому: такий урок одразу рахувався б «не відміченим»
        if (d < start || d > end || d < nowTs) return;
        if (gone[iso] || hasLessonAt(st.id, iso)) return;
        if (createFromSlot(st, iso)) made++;
      });
      weekStart = U.addDays(weekStart, 7);
    }
    return made;
  };

  /**
   * Уроки постійного розкладу між from і to, яких ще не створено (далі за
   * межу заповнення), — з тими самими номерами, які вони отримають, коли
   * їх створять (templateId). Для календаря: розклад триває й далі, ніж
   * заповнено, а коли урок справді створиться, це буде та сама подія, а не
   * друга. Звільнені місця, вихідні й зайняті вже уроком — пропускаються.
   */
  S.slotOccurrences = function (from, to) {
    var out = [];
    var now = new Date();
    /* Лише за межею заповнення. До неї розклад уже заповнено уроками, і
       кабінет — єдина правда: урок, створений руками на час слота, могли
       перенести чи видалити, а позначки «місце звільнено» в нього немає
       (вона лише для уроків шаблону). Без цієї межі на старому місці в
       Google лишався фантом. */
    var mark = db.fillUntil || (db.tutor && db.tutor.filledUntil);
    if (mark) {
      var after = U.addDays(U.toDate(mark), 1);
      if (!isNaN(after.getTime()) && after > from) from = after;
    }
    S.students().forEach(function (st) {
      if (!st.schedule || !st.schedule.length) return;
      var gone = {};
      S.freedSlots(st).forEach(function (x) { gone[x] = 1; });
      var weekStart = U.startOfWeek(from);
      while (weekStart <= to) {
        /* eslint-disable no-loop-func */
        st.schedule.forEach(function (slot) {
          var iso = slotIso(0, slot, weekStart);
          var d = U.toDate(iso);
          if (isNaN(d.getTime()) || d < from || d > to || d < now) return;
          if (gone[iso] || hasLessonAt(st.id, iso)) return;
          var id = templateId(st.id, iso);
          if (S.get('lessons', id)) return;               // урок цього слота є, лише перенесений
          out.push({
            id: id, studentId: st.id, date: iso, duration: st.duration || 60,
            price: st.price, currency: st.currency || 'UAH', topic: '', status: 'planned', fromTemplate: 1
          });
        });
        weekStart = U.addDays(weekStart, 7);
      }
    });
    return out;
  };

  /**
   * Прибрати майбутні уроки, що лишилися від попереднього постійного розкладу.
   *
   * Без цього зміна розкладу лише ДОДАВАЛА нові дні, а старі лишалися в
   * календарі — і виглядало так, ніби зміна не збереглася.
   *
   * Чіпаємо тільки те, що напевно створене шаблоном і ще нічого не значить
   * (isBareTemplate): майбутнє, «заплановано», без теми й конспекту, без
   * оплати, домашнього й записів на дошці. Урок із вписаною наперед темою
   * — це вже робота, навіть якщо день змінився: його лишаємо.
   */
  S.pruneStudentTemplate = function (studentId) {
    var st = S.get('students', studentId);
    if (!st) return 0;

    var now = new Date();
    var slots = {};
    (st.schedule || []).forEach(function (s) { slots[s.day + '@' + s.time] = true; });

    // лише порожні з шаблону (sweepBare): вручну, проведене, з темою, оплатою… лишаються
    var doomed = sweepBare(studentId, function (l) {
      var d = U.toDate(l.date);
      if (!(d > now)) return false;                      // минуле лишається як історія

      var wd = d.getDay() === 0 ? 7 : d.getDay();
      var hhmm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      return !slots[wd + '@' + hhmm];                    // цей день і час досі в розкладі — лишаємо
    }, { k: 'prune', s: studentId });

    doomed.forEach(function (l) { S.removeLesson(l.id); });
    return doomed.length;
  };

  /**
   * Тримати розклад заповненим наперед. Заповнюємо лише той проміжок,
   * якого ще не торкались (`fillUntil`) — тому видалені вручну уроки не
   * з'являються знову.
   *
   * Межа лежить окремим полем бази, а не в профілі репетитора. У профілі
   * вона щодня змінювала весь профіль, і пристрій із давніми даними
   * відправляв разом із нею своє застаріле посилання на зустріч, ціну й
   * валюту — поверх свіжих. `tutor.filledUntil` лишається для читання.
   */
  S.autoFillTemplates = function () {
    var today = U.today();
    var horizon = U.addDays(today, FILL_DAYS);
    var mark = db.fillUntil || (db.tutor && db.tutor.filledUntil);
    var last = mark ? U.toDate(mark) : null;
    var from = (last && last > today) ? U.addDays(last, 1) : today;
    if (from > horizon) return 0;

    var made = 0;
    S.students().forEach(function (st) {
      made += S.fillStudentTemplate(st.id, U.daysBetween(from, horizon), from);
    });
    db.fillUntil = U.ymd(horizon);
    S.save();
    return made;
  };

  /* ============================================================
     Проведено й оплачено
     ============================================================ */

  /**
   * Позначити урок оплаченим. Створюється звичайний платіж, прив'язаний
   * до уроку, щоб баланс учня лишався правильним; зняття позначки його прибирає.
   */
  S.setLessonPaid = function (lessonId, paid) {
    var l = S.get('lessons', lessonId);
    if (!l) return false;
    var existing = db.payments.filter(function (p) { return p.lessonId === lessonId; });

    if (paid) {
      l.paid = 1;
      if (!existing.length) {
        var pcur = S.lessonCur(l);
        S.add('payments', {
          studentId: l.studentId, lessonId: lessonId,
          date: l.date.slice(0, 10), amount: l.price || 0,
          currency: pcur, method: 'За урок',
          /* курс беремо з уроку: оплата за нього й отримана тоді ж. Лише
             справжній курс того дня — інакше порожньо, і S.uahOf візьме
             архівний, коли той приїде. */
          rate: pcur === 'UAH' ? undefined : (l.rate > 0 ? l.rate : (S.exactRate(l, pcur) || undefined)),
          note: 'Оплата за урок ' + U.fmtDate(l.date)
        });
      }
    } else {
      delete l.paid;
      existing.forEach(function (p) { S.remove('payments', p.id); });
    }
    S.save();
    return true;
  };

  /** Провести урок і одразу відмітити оплату. */
  S.completeLesson = function (lessonId, paid) {
    var l = S.get('lessons', lessonId);
    if (!l) return false;
    l.status = 'done';
    /* Курс ДНЯ УРОКУ, а не сьогоднішній.

       Урок часто відмічають проведеним не в той самий день: у понеділок
       провів, у пʼятницю відмітив. Гроші отримані в понеділок, і курс має
       бути понеділковий. */
    var cur = S.lessonCur(l);
    if (cur !== 'UAH' && !(l.rate > 0)) {
      var rate = S.exactRate(l, cur);        // лише справжній курс дня уроку
      if (rate > 0) l.rate = rate;
    }
    S.save();
    if (window.RecSync) RecSync.mark('lessons', lessonId);
    S.setLessonPaid(lessonId, paid !== false);
    S.refreshPreply();                       // година додалась — комісія могла впасти
    return true;
  };

  /** Зняти позначку «проведено» разом з оплатою. */
  S.uncompleteLesson = function (lessonId) {
    var l = S.get('lessons', lessonId);
    if (!l) return false;
    l.status = 'planned';
    delete l.cut;
    S.setLessonPaid(lessonId, false);
    S.save();
    S.refreshPreply();
    return true;
  };

  /**
   * Позначка «Проведено» на дошці: поставити (разом з оплатою, як галочка в
   * розкладі) чи зняти. Саме «зробити таким», а не «перемкнути»: дошка не
   * перемальовується, і урок уже могли відмітити в іншій вкладці — дотик до
   * старої позначки тоді нічого не міняє, а не знімає оплату.
   */
  S.setLessonDone = function (lessonId, on) {
    var l = S.get('lessons', lessonId);
    if (!l || (l.status === 'done') === on) return false;
    return on ? S.completeLesson(lessonId, true) : S.uncompleteLesson(lessonId);
  };

  /** Постійне посилання на зустріч: у учня власне, інакше спільне з налаштувань. */
  S.meetUrlFor = function (studentId) {
    var st = studentId ? S.get('students', studentId) : null;
    return (st && st.meetUrl) || (db.tutor && db.tutor.meetUrl) || '';
  };

  /** Що сказати, коли файлу матеріалу на цьому пристрої немає. */
  S.fileMissing = function (key, name) {
    var pc = db.materials.some(function (m) {
      return m.local && (m.files || []).some(function (f) { return f.key === key; });
    });
    return pc ? 'Файлу «' + name + '» тут немає: він лише на компʼютері, де його додали'
              : 'Файлу «' + name + '» немає ні тут, ні на сервері';
  };

  /** Ключі всіх картинок — і з дошок, і з домашніх завдань. */
  S.usedImageKeys = function () { return imageKeys(function () { return true; }); };

  /** Те саме, але лише те, чому місце на сервері: матеріали «лише на
      компʼютері» (m.local) туди не йдуть. Той самий файл деінде — йде. */
  S.serverImageKeys = function () { return imageKeys(function (m) { return !m.local; }); };

  /** Чому місце на цьому пристрої: на телефоні (touch) файлів «лише на
      компʼютері» й не має бути — не шукаємо їх там. */
  S.imageKeysHere = function (touch) { return touch ? S.serverImageKeys() : S.usedImageKeys(); };

  /** Вкладення матеріалів і власних справ: {key, name, size} — те, що
      людина приносить файлами (книжки, PDF), на відміну від картинок дошок. */
  S.attachedFiles = function () {
    var out = [];
    if (!db) return out;
    function take(list) {
      (list || []).forEach(function (f) {
        if (f && f.key) out.push({ key: f.key, name: f.name || 'файл', size: f.size });
      });
    }
    db.materials.forEach(function (m) { take(m.files); });
    (db.desk || []).forEach(function (d) { take(d.files); });
    return out;
  };

  function imageKeys(wanted) {
    var keys = [];
    if (!db) return keys;               // база ще не прочитана (Disk вантажиться) — нічого не знаємо
    function add(k) { if (k && keys.indexOf(k) < 0) keys.push(k); }
    db.boards.forEach(function (b) {
      (b.slides || []).forEach(function (s) {
        (s.items || []).forEach(function (it) { if (it.t === 'i') { add(it.k); add(it.m); } });   // m — відео чи GIF
      });
    });
    db.homeworks.forEach(function (h) {
      (h.photos || []).forEach(add);
      // розвʼязання від учня лежать окремо, але в тому самому сховищі
      (h.solutions || []).forEach(function (s) { add(s && s.key); });
    });
    /* Вкладення матеріалів лежать у тому самому сховищі. Якщо їх тут не
       врахувати, прибирання невикористаних файлів мовчки їх видалить. */
    db.materials.filter(wanted).forEach(function (m) {
      (m.files || []).forEach(function (f) { add(f && f.key); });
    });
    /* Вкладення власних справ. Без цього вони не потрапляли б у
       синхронізацію картинок — тобто лишалися б тільки на цьому пристрої. */
    (db.desk || []).forEach(function (d) {
      (d.files || []).forEach(function (f) { add(f && f.key); });
    });
    return keys;
  }

  /* ============================================================
     Мої справи: те, у чому розбираюся сам
     ============================================================

     Окрема колекція, а не «учень я сам»: інакше власна робота лізла б у
     розклад, фінанси й портали. Дошка тут та сама, що й на уроці — вона
     прив'язується до будь-якого власника за ідентифікатором. */

  S.DESK_STATUS = {
    open:  { label: 'Розбираюся', badge: 'badge--violet' },
    stuck: { label: 'Застряг',    badge: 'badge--amber' },
    done:  { label: 'Розібрався', badge: 'badge--green' }
  };

  S.deskItems = function () {
    return U.sortBy(db.desk || [], function (d) { return d.updatedAt || d.createdAt; }, true);
  };

  S.addDeskItem = function (data) {
    return S.add('desk', {
      title: (data && data.title) || '',
      note: (data && data.note) || '',
      tag: (data && data.tag) || '',
      status: (data && data.status) || 'open',
      links: (data && data.links) || [],
      files: (data && data.files) || []
    });
  };

  /** «1.10», «1.10 — копія» → [1, 10]; null — слайд не задачі. */
  function taskNo(title) { var m = /^(\d+)\.(\d+)(?!\d)/.exec(title || ''); return m && [Number(m[1]), Number(m[2])]; }
  function byTaskNo(a, b) { return a.no[0] - b.no[0] || a.no[1] - b.no[1]; }
  /** Слайди за номерами задач, урок і домашнє — кожен у своєму рядку. Слайд без номера йде слідом за тим, після якого стоїть. */
  S.inTaskOrder = function (slides) {
    var row = {};
    slides.forEach(function (s) {
      var kind = S.slideKind(s), list = row[kind] = row[kind] || [], no = taskNo(s.title);
      if (no || !list.length) list.push({ no: no || [0, 0], s: [] });
      list[list.length - 1].s.push(s);
    });
    Object.keys(row).forEach(function (k) { row[k] = [].concat.apply([], row[k].sort(byTaskNo).map(function (g) { return g.s; })); });
    return slides.map(function (s) { return row[S.slideKind(s)].shift(); });
  };

  /** Дошку книжки з тренажера — за номерами задач; дошки уроків і свої справи не чіпаємо. */
  S.sortBook = function (id) {
    var d = S.get('desk', id), b = d && d.book && S.getBoard(id), next = b && S.inTaskOrder(b.slides);
    if (!b || next.every(function (s, i) { return s === b.slides[i]; })) return;
    b.slides = next;
    S.saveBoard(b);
  };

  /** Дошка справи разом із самою справою — щоб не лишалося сиріт. */
  S.removeDeskItem = function (id) {
    var b = db.boards.filter(function (x) { return x.lessonId === id; })[0];
    if (b) { db.boards = db.boards.filter(function (x) { return x !== b; }); boardsDirty = true; }
    db.desk = (db.desk || []).filter(function (d) { return d.id !== id; });
    /* Серверу треба сказати «видалено» поіменно. Без цього справа зникала
       лише тут, а наступний обмін привозив її назад із сервера. */
    syncDel('desk', id);
    S.save();
    S.gcImages();
    if (window.BoardHistory) BoardHistory.drop(id);
    if (window.BoardOps) BoardOps.drop(id);
    if (window.BoardSync) BoardSync.remove(id);
    return true;
  };

  /* ============================================================
     Карта математики — позначки репетитора й учнів
     ============================================================

     Запис на тему, а не один документ на всю карту. Так само, як учні й
     уроки: позначка «знаю» на ноутбуці й нотатка до іншої теми з телефона
     не можуть затерти одна одну, бо це різні записи.

     Мої позначки лежать у mathmap (id — сама тема), учнівські — у stumap
     (id — «учень~тема»). Окремі колекції, а не одна з полем «чиє»: мої
     записи не мають змішуватися з учнівськими ні в синхронізації, ні при
     видаленні учня.

     Тема без позначки й без нотатки запису не має зовсім: «не вивчено» —
     це відсутність, а не ще один рядок на сервері. */

  S.MAP_STATUS = ['Не вивчено', 'Вивчаю', 'Знаю', 'Можу пояснити'];
  S.STUMAP_STATUS = ['Не вивчали', 'Вивчаємо', 'Знає', 'Впевнено'];

  function mapColl(studentId) {
    var name = studentId ? 'stumap' : 'mathmap';
    if (!Array.isArray(db[name])) db[name] = [];
    return name;
  }

  function mapRecId(topicId, studentId) {
    return studentId ? studentId + '~' + topicId : topicId;
  }

  S.mapEntry = function (topicId, studentId) {
    var list = db[mapColl(studentId)];
    var id = mapRecId(topicId, studentId);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };

  S.mapStatus = function (topicId, studentId) {
    var e = S.mapEntry(topicId, studentId);
    return e ? (Number(e.s) | 0) : 0;
  };

  /** Усі позначки одним проходом: {тема: запис}. Карта питає про сотні тем за раз. */
  S.mapEntries = function (studentId) {
    var out = {};
    db[mapColl(studentId)].forEach(function (e) {
      if (!e || !e.id) return;
      if (studentId) { if (e.studentId === studentId && e.topic) out[e.topic] = e; }
      else out[e.id] = e;
    });
    return out;
  };

  /* Застосувати зміни до кількох тем одним збереженням.

     Масова позначка — «знає весь рівень» — чіпає десятки тем. Зберігати
     базу після кожної означало б десятки повних перезаписів і стільки ж
     поштовхів синхронізації, календарю й порталам. */
  S.setMapTopics = function (changes, studentId) {
    var name = mapColl(studentId);
    var list = db[name];
    var now = new Date().toISOString();
    var touched = 0;

    (changes || []).forEach(function (c) {
      if (!c || !c.id) return;
      var rid = mapRecId(c.id, studentId);
      var i = -1;
      for (var k = 0; k < list.length; k++) if (list[k].id === rid) { i = k; break; }
      var cur = i >= 0 ? list[i] : null;

      var sv = c.s !== undefined ? (Number(c.s) | 0) : (cur ? (Number(cur.s) | 0) : 0);
      var note = c.note !== undefined ? String(c.note || '') : (cur ? (cur.note || '') : '');
      /* Побажання до самого блоку теми — що в ньому доробити. Буває лише на
         власній карті репетитора: це розмова про зміст карти, а не про учня. */
      var wish = studentId ? '' :
        (c.wish !== undefined ? String(c.wish || '') : (cur ? (cur.wish || '') : ''));
      if (cur && (Number(cur.s) | 0) === sv && (cur.note || '') === note &&
          (cur.wish || '') === wish) return;

      if (!sv && !note && !wish) {
        if (i < 0) return;
        list.splice(i, 1);
        syncDel(name, rid);
        touched++;
        return;
      }

      var rec = studentId
        ? { id: rid, studentId: studentId, topic: c.id, s: sv, note: note, at: now }
        : { id: rid, s: sv, note: note, at: now };
      if (wish) {
        rec.wish = wish;
        rec.wishAt = (cur && cur.wish === wish && cur.wishAt) || now;
      }
      if (i >= 0) list[i] = rec; else list.push(rec);
      sync(name, rid);
      touched++;
    });

    if (touched) S.save();
    return touched;
  };

  S.setMapTopic = function (topicId, patch, studentId) {
    return S.setMapTopics([Object.assign({ id: topicId }, patch || {})], studentId);
  };

  /* ============================================================
     Тренажер за підручниками — прогрес
     ============================================================

     Запис на пункт книжки (id — «a8.1»), а не один на всі десять: позначки в
     різних пунктах, зроблені на двох пристроях, не затирають одна одну.
       t    — { номер задачі: [як, день, поспіль, коли повторити] } (Trainer.mark)
       th   — день, коли прочитано теорію
       pl   — пройдені аркуші теорії, номерами: у плані теми вони закреслені
       w    — побажання «що показати»: [{ t, at, n: біля якої задачі }]
       want — «хочу наступним» на ще не написаному пункті
       x    — «Перевір себе»: [[номер, як вийшло]] — добір сталий, доки не пройдено
       at   — коли тут працювали востаннє: звідси «Продовжити»
     Окремо { id: 'book:a8', f: ключ } — котрий із PDF кабінету є цією книжкою.
     «Не бралась» — це відсутність: порожнього запису немає. */

  var TRAINER_KEEP = ['t', 'th', 'pl', 'w', 'want', 'x', 'f'];

  S.trainerRec = function (id) { return S.get('trainer', id); };

  /** Усі записи одним проходом: {id: запис}. */
  S.trainerRecs = function () {
    var out = {};
    db.trainer.forEach(function (r) { if (r && r.id) out[r.id] = r; });
    return out;
  };

  function blankValue(v) { return !v || (typeof v === 'object' && !Object.keys(v).length); }
  function trainerText(r) { return JSON.stringify(TRAINER_KEEP.map(function (k) { return blankValue(r[k]) ? 0 : r[k]; })); }

  /* patch — лише те, що міняється; порожнє прибирається, а однакове не пишеться.
     work — це робота в порядку книжки, а не повторення. → чи щось змінилось */
  function setTrainer(id, patch, work) {
    var cur = S.trainerRec(id) || {}, rec = { id: id }, next = Object.assign({}, cur, patch);
    if (trainerText(next) === trainerText(cur)) return false;
    TRAINER_KEEP.forEach(function (k) { if (!blankValue(next[k])) rec[k] = next[k]; });
    if (Object.keys(rec).length === 1) return S.remove('trainer', id);
    rec.at = work ? new Date().toISOString() : cur.at;
    var i = db.trainer.indexOf(cur);
    if (i < 0) db.trainer.push(rec); else db.trainer[i] = rec;
    S.save();
    sync('trainer', id);
    return true;
  }

  // той самий рахунок днів, що й у позначках
  function trainerDay() { return Trainer.mark({}, 'd', 'ok', U.ymd(new Date())).d[1]; }

  /* Позначки після відповіді — від тих, якими вони були, коли задачу відкрили
     (o.was): передумати можна скільки завгодно, і повторення не згубиться. */
  function answered(t, n, how, o) {
    var today = U.ymd(new Date()), mine = o.was && JSON.stringify(t[n]) !== JSON.stringify(o.was[n]);
    var from = Object.assign({}, t, o.was);
    Object.keys(from).forEach(function (k) { if (!from[k]) delete from[k]; });
    if (!how && mine) return from;                          // зняли своє — лишається те, що було
    var out = Trainer.mark(from, n, how, today);
    if (!how || !o.again || o.again === n) return out;
    out = Trainer.mark(out, o.again, how, today);
    out[n][3] = 0;                                          // повторювати далі одну з пари, а не обидві
    return out;
  }

  /**
   * Позначка задачі: ok — сам, hint — з підказкою, no — не вийшло, '' — зняти.
   * o.was — позначки, з якими задачу відкрили; o.again — повторення: номер задачі, чия черга настала
   * (могли дати схожу); o.round — це «Перевір себе». → чи щось змінилось
   */
  S.trainerMark = function (id, n, how, o) {
    o = o || {};
    var cur = S.trainerRec(id) || {}, t = cur.t || {}, now = t[n];
    var again = how && now && now[0] === how && now[1] === trainerDay();            // того ж дня — та сама відповідь, а не ще одна
    var patch = again ? {} : { t: answered(t, n, how, o) };
    if (o.round) patch.x = cur.x.map(function (r) { return r[0] === n ? [n, how] : r; });
    return setTrainer(id, patch, !o.again);
  };

  S.trainerRead = function (id, on) { return setTrainer(id, { th: on ? (S.trainerRec(id) || {}).th || trainerDay() : 0 }, on); };
  S.trainerSheet = function (id, i) {
    var pl = (S.trainerRec(id) || {}).pl || [];
    return pl.indexOf(i) < 0 && setTrainer(id, { pl: pl.concat(i) });
  };
  S.trainerWant = function (id, on) { return setTrainer(id, { want: on ? 1 : 0 }); };
  S.trainerRound = function (id, list) { return setTrainer(id, { x: list.map(function (n) { return [n, '']; }) }, true); };

  function wishes(id) { return (S.trainerRec(id) || {}).w || []; }
  /** n — номер задачі, біля якої це захотілось побачити. */
  S.trainerWish = function (id, text, n) {
    var t = String(text || '').trim(), w = wishes(id);
    if (!t || w.some(function (x) { return x.t === t; })) return false;
    return setTrainer(id, { w: w.concat({ t: t, at: new Date().toISOString(), n: n }) });
  };
  S.trainerUnwish = function (id, at) { return setTrainer(id, { w: wishes(id).filter(function (x) { return x.at !== at; }) }); };

  /** Ключ PDF, який людина назвала цією книжкою; з другим аргументом — запамʼятати. */
  S.trainerBook = function (book, key) {
    if (key) setTrainer('book:' + book, { f: key });
    return (S.trainerRec('book:' + book) || {}).f || '';
  };

  /**
   * Картинки, на які вже ніхто не посилається.
   *
   * Лише рахує. Нічого не видаляє — і в цьому суть.
   *
   * Раніше це саме місце стирало «зайві» файли одразу після збереження ДЗ,
   * видалення матеріалу чи учня. Поки список дошок читався правильно, все
   * було добре. Але варто було програмі побачити нуль дошок — і всі
   * картинки з усіх дошок ставали «нікому не потрібні» й зникали.
   *
   * Саме так і сталося: після переїзду дошок в окреме сховище стара версія
   * програми, ще жива в кеші браузера, шукала дошки на старому місці, не
   * знаходила жодної й стирала фотографії з уроків.
   *
   * Ціна помилки тут несиметрична. Зайвий мегабайт на диску не коштує
   * нічого — місця в IndexedDB гігабайти. Стерта фотографія з уроку не
   * повертається ніяк. Тому автоматичного стирання більше немає взагалі:
   * прибирання лишилося, але тільки як свідома дія в Налаштуваннях.
   */
  S.unusedImages = function () {
    if (!window.ImgStore || !window.ImgStore.available()) return Promise.resolve([]);
    var used = {};
    S.usedImageKeys().forEach(function (k) { used[k] = 1; });
    return window.ImgStore.keys().then(function (keys) {
      return (keys || []).filter(function (k) { return !used[k]; });
    }).catch(function () { return []; });
  };

  /* Лишається під старою назвою: місць виклику багато, і кожне з них
     розраховувало саме на «після цієї дії підчисти». Тепер вони не роблять
     нічого руйнівного. */
  S.gcImages = function () { return Promise.resolve(0); };

  /**
   * Справді стерти непотрібні картинки. Тільки з Налаштувань, тільки руками.
   *
   * Перед стиранням переконуємось, що список дошок прочитано повністю: якщо
   * у сховищі дошки є, а в пам'яті їх нема, значить програма бачить не все —
   * і будь-яке прибирання зараз стерло б потрібне.
   */
  S.purgeUnusedImages = function () {
    if (!window.ImgStore || !window.ImgStore.available()) return Promise.resolve(0);

    var stored = [];
    try {
      stored = JSON.parse(diskGet(BOARD_ORDER) || 'null') ||
               JSON.parse(diskGet(BOARDS_KEY) || '[]') || [];
    } catch (e) { stored = []; }
    if (stored.length && !(db.boards || []).length) {
      return Promise.reject(new Error('Дошки прочитані не повністю — прибирання скасовано'));
    }

    return S.unusedImages().then(function (dead) {
      return Promise.all(dead.map(function (k) { return window.ImgStore.del(k); }))
        .then(function () { return dead.length; });
    });
  };

  /**
   * Повна резервна копія: JSON бази + картинки в base64.
   * Окремий асинхронний шлях, бо картинки лежать в IndexedDB.
   */
  S.exportBundle = function () {
    var keys = S.usedImageKeys();
    var images = {};
    if (!keys.length || !window.ImgStore || !window.ImgStore.available()) {
      return Promise.resolve(JSON.stringify(withImages(images), null, 2));
    }
    /* Дуже важкі файли у копію не вкладаємо.

       Копія — це один JSON, а файл у ньому лежить у base64, тобто на
       третину більший за себе. Одне відео на сто мегабайтів робить копію
       непридатною: браузер не збере такий рядок, а якщо збере — не
       відкриє назад.

       Тому великі лишаються поза копією, але їхні імена в неї потрапляють:
       краще знати, чого бракує, ніж думати, що збережено все. */
    var CAP = 20 * 1048576;
    var skipped = [];

    return Promise.all(keys.map(function (k) {
      return window.ImgStore.get(k).then(function (blob) {
        if (!blob) return null;
        if (blob.size > CAP) { skipped.push({ key: k, size: blob.size }); return null; }
        return window.ImgStore.toDataURL(blob).then(function (url) { images[k] = url; });
      }).catch(function () { return null; });
    })).then(function () {
      var out = withImages(images);
      if (skipped.length) out._skipped = skipped;
      return JSON.stringify(out, null, 2);
    });
  };

  function withImages(images) {
    var out = {};
    Object.keys(db).forEach(function (k) { out[k] = db[k]; });
    out._images = images;
    return out;
  }

  /** Відновлення з повної копії: спершу картинки, потім сама база. */
  S.importBundle = function (text) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.students)) {
      return Promise.reject(new Error('Файл не схожий на резервну копію mathhub'));
    }
    var images = parsed._images || {};
    delete parsed._images;

    var keys = Object.keys(images);
    var writeImages = (!keys.length || !window.ImgStore || !window.ImgStore.available())
      ? Promise.resolve()
      : Promise.all(keys.map(function (k) {
          return window.ImgStore.fromDataURL(images[k]).then(function (blob) {
            return window.ImgStore.put(k, blob);
          }).catch(function () { return null; });
        }));

    return writeImages.then(function () {
      S.importJSON(JSON.stringify(parsed));
      return keys.length;
    });
  };

  /** Видалити урок разом із його дошкою та прив'язаним платежем. */
  S.removeLesson = function (lessonId) {
    markSlotGone(S.get('lessons', lessonId));
    S.removeBoard(lessonId);
    // оплата уроку зникає всюди, а не лише тут — інакше повернулась би з іншого пристрою
    syncDelMany('payments', db.payments.filter(function (p) { return p.lessonId === lessonId; }));
    db.payments = db.payments.filter(function (p) { return p.lessonId !== lessonId; });
    return S.remove('lessons', lessonId);
  };

  /* Прибрати одну дошку без запису на диск. Позначається лише ця дошка
     (dirtyIds), а не «переписати всі»: досі кожне видалення перезаписувало
     всі дошки, і видалення учня з сотнями дошок морозило вкладку. */
  function dropBoard(lessonId) {
    var i = db.boards.findIndex(function (b) { return b.lessonId === lessonId; });
    if (i < 0) return false;
    var key = boardKey(db.boards[i]);
    db.boards.splice(i, 1);
    dirtyIds[key] = 1;                    // writeBoards прибере запис цієї дошки з диска
    if (window.BoardHistory) BoardHistory.drop(lessonId);
    if (window.BoardOps) BoardOps.drop(lessonId);
    if (window.BoardSync) BoardSync.remove(lessonId);
    return true;
  }

  S.removeBoard = function (lessonId) {
    if (!dropBoard(lessonId)) return false;
    S.save(); S.gcImages();
    return true;
  };

  /** Кілька дошок разом — один запис на диск і одне прибирання картинок. */
  S.removeBoards = function (lessonIds) {
    var n = 0;
    (lessonIds || []).forEach(function (id) { if (dropBoard(id)) n++; });
    if (n) { S.save(); S.gcImages(); }
    return n;
  };

  /* ============================================================
     Демо-дані
     ============================================================ */

  function seed() {
    var d = blank();
    var today = U.today();

    var people = [
      { name: 'Крістіна Романюк', grade: '11 клас', goal: 'НМТ-2026', price: 550, color: '#1358F5',
        days: [{ d: 2, t: '15:30' }, { d: 5, t: '19:30' }], phone: '+380 67 214 88 03',
        parent: 'Оксана Романюк, +380 50 331 77 12', tg: '@kristina_r',
        target: 'Мета — 185+ на НМТ, вступ на економіку в КНУ' },
      { name: 'Артем Ковальчук', grade: '9 клас', goal: 'ДПА', price: 450, color: '#7A5AF8',
        days: [{ d: 1, t: '17:00' }, { d: 4, t: '17:00' }], phone: '+380 63 902 41 55',
        parent: 'Ігор Ковальчук, +380 67 118 20 44', tg: '@artem_kov',
        target: 'Підтягнути алгебру до ДПА, головна проблема — дроби і рівняння' },
      { name: 'Софія Мельник', grade: '11 клас', goal: 'НМТ-2026', price: 22, currency: 'USD', color: '#17B26A',
        days: [{ d: 3, t: '18:00' }, { d: 6, t: '11:00' }], phone: '+380 95 774 12 09',
        parent: '', tg: '@sofiiam',
        target: 'Сильна учениця, ціль 195+. Робимо акцент на геометрії та параметрах.\nЖиве в Польщі, платить у доларах.' },
      { name: 'Данило Шевченко', grade: '10 клас', goal: 'Шкільна програма', price: 450, color: '#F79009',
        days: [{ d: 2, t: '18:00' }], phone: '+380 66 481 33 27',
        parent: 'Наталія Шевченко, +380 96 220 55 18', tg: '',
        target: 'Вирівняти оцінки за семестр, багато прогалин з 9 класу' },
      { name: 'Марія Бондаренко', grade: '11 клас', goal: 'НМТ-2026', price: 550, color: '#DD2590',
        days: [{ d: 1, t: '19:30' }, { d: 4, t: '19:30' }], phone: '+380 68 305 60 91',
        parent: 'Леся Бондаренко, +380 63 447 90 26', tg: '@maria_b11',
        target: 'Стартувала з нуля в лютому, прогрес хороший. Ціль 160+' },
      { name: 'Олег Ткаченко', grade: '8 клас', goal: 'Обласна олімпіада, 1 місце', price: 20, currency: 'EUR',
        color: '#06AED4', days: [{ d: 6, t: '13:00' }], phone: '+380 50 776 14 38',
        parent: 'Андрій Ткаченко, +380 50 776 14 38', tg: '',
        target: 'Готуємось до обласного етапу. Комбінаторика, теорія чисел, нерівності.\nРодина у Німеччині, розрахунок у євро.' }
    ];

    var lessonTopics = [
      'Квадратні рівняння та теорема Вієта', 'Модуль: рівняння і нерівності',
      'Показникові рівняння', 'Логарифми: властивості', 'Логарифмічні нерівності',
      'Тригонометричні формули', 'Розв\'язування тригонометричних рівнянь',
      'Похідна: правила диференціювання', 'Дослідження функції за допомогою похідної',
      'Первісна та площа криволінійної трапеції', 'Прогресії: арифметична та геометрична',
      'Трикутники: площі та подібність', 'Коло: вписані та центральні кути',
      'Чотирикутники та їх властивості', 'Многогранники: призма і піраміда',
      'Тіла обертання: циліндр, конус, куля', 'Вектори на площині',
      'Комбінаторика: перестановки і сполучення', 'Ймовірність випадкової події',
      'Текстові задачі на рух', 'Задачі на суміші та відсотки',
      'Системи рівнянь', 'Параметри в квадратних рівняннях', 'Розбір пробного НМТ'
    ];

    var hwTitles = [
      'Збірник Істер, §12 — №4.1–4.14', 'Картка «Логарифми», 10 задач',
      'Тренажер НМТ: блок «Функції»', 'Геометрія: 8 задач на подібність',
      'Демо-варіант НМТ 2024, частина 1', 'Картка «Тригонометрія», рівень B',
      'Задачі на прогресії — №205–218', 'Параметри: 5 задач із зірочкою',
      'Стереометрія: об\'єми, 6 задач', 'Відсотки і суміші — картка №7'
    ];

    var noteTexts = [
      'Плутає знак при перенесенні через рівність — повторити на наступному уроці.',
      'Дуже добре зайшов метод інтервалів, розв\'язує швидко і без підказок.',
      'Батьки просили додати ще один урок на тиждень з травня.',
      'Сильна тривожність перед контрольними. Даю більше легких задач на розігрів.',
      'Не встигає робити ДЗ у будні через секцію — переносимо дедлайни на неділю.',
      'Прорив у геометрії: сам довів теорему про висоти. Хвалити частіше.'
    ];

    // --- Учні ---
    people.forEach(function (p, idx) {
      var st = {
        id: 'stu_' + (idx + 1),
        name: p.name,
        grade: p.grade,
        goal: p.goal,
        price: p.price,
        currency: p.currency || 'UAH',
        duration: 60,
        color: p.color,
        phone: p.phone,
        parent: p.parent,
        telegram: p.tg,
        target: p.target,
        schedule: p.days.map(function (x) { return { day: x.d, time: x.t }; }),
        archived: false,
        createdAt: new Date(today.getFullYear(), today.getMonth() - 5, 3).toISOString()
      };
      d.students.push(st);

      // --- Уроки: 9 тижнів назад + 3 тижні вперед ---
      var n = 0;
      var tIdx = idx * 3;
      for (var w = -9; w <= 3; w++) {
        var weekStart = U.startOfWeek(U.addDays(today, w * 7));
        p.days.forEach(function (slot) {
          var date = U.addDays(weekStart, slot.d - 1); // d: 1=Пн … 7=Нд
          var hh = slot.t.split(':');
          date.setHours(+hh[0], +hh[1], 0, 0);
          if (date < new Date(today.getFullYear(), today.getMonth() - 5, 1)) return;

          var isPast = date < new Date();
          var status = 'planned';
          if (isPast) {
            status = 'done';
            if (n === 4) status = 'cancelled';
            if (n === 11) status = 'missed';
          }
          var topic = lessonTopics[(tIdx + n) % lessonTopics.length];

          var lesson = {
            id: U.uid('les'),
            studentId: st.id,
            date: U.ymd(date) + 'T' + U.fmtTime(date),
            duration: 60,
            price: p.price,
            currency: p.currency || 'UAH',
            topic: topic,
            status: status,
            notes: status === 'done' && n % 3 === 0
              ? 'Розібрали теорію, прорешали 6 задач. Слабке місце — оформлення розв\'язку.'
              : '',
            createdAt: date.toISOString()
          };
          d.lessons.push(lesson);

          // --- ДЗ до частини проведених уроків ---
          if (status === 'done' && n % 2 === 0) {
            var due = U.addDays(date, 3);
            var past = due < new Date();
            var hwStatus = past ? 'checked' : 'assigned';
            if (past && n % 7 === 0) hwStatus = 'skipped';
            if (!past && n % 5 === 0) hwStatus = 'submitted';

            d.homeworks.push({
              id: U.uid('hw'),
              studentId: st.id,
              lessonId: lesson.id,
              title: hwTitles[(idx + n) % hwTitles.length],
              description: 'Основне — задачі 3, 7 і 9. Якщо не виходить — фотографуй спробу, розберемо разом.',
              dueDate: U.ymd(due),
              status: hwStatus,
              feedback: hwStatus === 'checked' ? 'Добре, але в №7 загубив другий корінь.' : '',
              createdAt: date.toISOString()
            });
          }
          n++;
        });
      }

      // --- Прогрес по темах ---
      var covered = 5 + (idx % 5);
      for (var t = 0; t < covered; t++) {
        var base = p.goal === 'Олімпіади' ? 70 : p.goal === 'ДПА' ? 45 : 55;
        d.progress.push({
          id: U.uid('prg'),
          studentId: st.id,
          topic: S.TOPICS[t],
          level: U.clamp(base + ((idx * 7 + t * 13) % 45) - 10, 15, 98),
          updatedAt: new Date().toISOString()
        });
      }

      // --- Оплати ---
      var doneCount = d.lessons.filter(function (l) { return l.studentId === st.id && l.status === 'done'; }).length;
      var owed = doneCount * p.price;
      var chunks = Math.max(1, Math.round(owed / (p.price * 4)));
      var paidTotal = 0;
      for (var c = 0; c < chunks; c++) {
        var pd = U.addDays(today, -((chunks - c) * 14) + 2);
        var amount = p.price * 4;
        d.payments.push({
          id: U.uid('pay'),
          studentId: st.id,
          date: U.ymd(pd),
          amount: amount,
          currency: p.currency || 'UAH',
          method: c % 3 === 0 ? 'Готівка' : 'Картка',
          note: 'Пакет 4 уроки',
          createdAt: pd.toISOString()
        });
        paidTotal += amount;
      }
      // У двох учнів навмисно лишаємо борг — щоб було видно, як це виглядає
      if (idx === 1 || idx === 4) {
        var last = d.payments.filter(function (x) { return x.studentId === st.id; }).pop();
        if (last) {
          d.payments.splice(d.payments.indexOf(last), 1);
        }
      }

      // --- Нотатки ---
      d.notes.push({
        id: U.uid('note'),
        studentId: st.id,
        date: U.ymd(U.addDays(today, -(7 + idx * 3))),
        text: noteTexts[idx % noteTexts.length],
        createdAt: new Date().toISOString()
      });
    });

    // --- Матеріали ---
    var mats = [
      { title: 'Офіційні демо-варіанти НМТ', type: 'link', url: 'https://testportal.gov.ua/', topic: 'Загальне',
        note: 'Актуальні специфікації та зразки завдань від УЦОЯО' },
      { title: 'Формули для НМТ — одна сторінка', type: 'file', url: '', topic: 'Загальне',
        note: 'Роздруковую і даю кожному новому учню на перший урок' },
      { title: 'GeoGebra — динамічна геометрія', type: 'link', url: 'https://www.geogebra.org/', topic: 'Планіметрія',
        note: 'Показувати вписані кути та переріз піраміди' },
      { title: 'Картки «Логарифми», рівні A/B/C', type: 'file', url: '', topic: 'Функції та графіки',
        note: '3 рівні складності, по 12 задач' },
      { title: 'Банк задач з параметрами', type: 'file', url: '', topic: 'Рівняння і нерівності',
        note: 'Для сильних учнів, 40 задач з розв\'язками' },
      { title: 'Desmos — графіки функцій', type: 'link', url: 'https://www.desmos.com/calculator', topic: 'Функції та графіки',
        note: 'Найкраще для пояснення перетворень графіків' },
      { title: 'Тренажер усного рахунку', type: 'link', url: '', topic: 'Числа і вирази',
        note: '5 хвилин на початку кожного уроку з молодшими' },
      { title: 'Стереометрія: перерізи многогранників', type: 'note', url: '', topic: 'Стереометрія',
        note: 'Метод слідів + метод внутрішнього проєктування. Порядок пояснення: слід → точка → переріз' }
    ];
    mats.forEach(function (m) {
      d.materials.push({
        id: U.uid('mat'), title: m.title, type: m.type, url: m.url,
        topic: m.topic, note: m.note, createdAt: new Date().toISOString()
      });
    });

    return d;
  }

  window.S = S;
})();
