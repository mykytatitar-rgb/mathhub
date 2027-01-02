/* Екран дошки уроку: слайди, інструменти, автозбереження, експорт */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, icon = window.icon;
  var V = window.V;

  var PEN_COLORS = ['#17163A', '#4B3FDB', '#E5484D', '#17B26A',
                    '#F79009', '#7A5AF8', '#DD2590', '#7E90AE'];
  var PEN_WIDTHS = [2, 4, 8];
  var TEXT_SIZES = [{ v: 12, l: 'XS' }, { v: 18, l: 'S' }, { v: 26, l: 'M' }, { v: 40, l: 'L' },
                  { v: 64, l: 'XL' }, { v: 110, l: '2XL' }, { v: 180, l: '3XL' }];

  /* Інструменти лівої колонки. opts — які налаштування показувати в підменю. */
  /* Інструментів стало багато, і суцільним стовпцем вони вже не читаються.
     У панелі лишається те, чим користуються щохвилини, а решта живе у двох
     групах. Група не ховає інструмент, а називає його: коли шукаєш, де тут
     перерізи, думаєш «це геометрія», а не перебираєш тринадцять однакових
     кружечків. */
  var TOOLS = [
    { id: 'select',  icon: 'cursor',     label: 'Вибір і переміщення (V)' },
    { id: 'pen',     icon: 'pen',        label: 'Олівець (P) — притримайте перо в кінці, і фігура чи лінія стане рівною',    opts: 'stroke' },
    { id: 'eraser',  icon: 'eraser',     label: 'Гумка — стирає написане олівцем: частину або весь штрих (E)', opts: 'eraser' },
    { id: 'text',    icon: 'textT',      label: 'Текст (T)',      opts: 'text' },

    { id: 'shape',   icon: 'shapes',     label: 'Фігури (S)',       opts: 'shape',  group: 'geo' },
    { id: 'poly',    icon: 'polygon',    label: 'Фігура за точками (B)', opts: 'stroke', group: 'geo' },
    { id: 'point',   icon: 'dot',        label: 'Точка (O)',        opts: 'point',  group: 'geo' },
    { id: 'link',    icon: 'link2',      label: 'Провести від точки (C)', opts: 'link', group: 'geo' },
    { id: 'line',    icon: 'shapeLine',  label: 'Лінія (L)',        opts: 'stroke', group: 'geo' },
    // як циркулем: центр → початок → по колу; і дуга радіусом, і позначка будь-якого кута
    { id: 'arc',     icon: 'arc',        label: 'Дуга (U)',         opts: 'stroke', group: 'geo' },
    { id: 'arrow',   icon: 'arrowRight', label: 'Стрілка (A)',      opts: 'stroke', group: 'geo' },
    { id: 'solid',   icon: 'cube3d',     label: 'Стереометрія (J)', opts: 'solid', group: 'geo' },

    { id: 'numline', icon: 'ruler',      label: 'Числова вісь (N)', opts: 'stroke', group: 'alg' },

    // показати, а не написати: точка з хвостиком, що згасає; учень бачить її в себе
    { id: 'laser',   icon: 'laser',      label: 'Указка — показати учневі (Z)', opts: 'laser' },
    { id: 'hand',    icon: 'hand',       label: 'Рука — рух по полотну (H)' }
  ];

  var GROUPS = [
    { id: 'geo', icon: 'shapes', label: 'Геометрія' },
    { id: 'alg', icon: 'trig',   label: 'Алгебра' }
  ];

  function toolsOf(gid) {
    return TOOLS.filter(function (t) { return t.group === gid; });
  }

  function groupOf(toolId) {
    for (var i = 0; i < TOOLS.length; i++) {
      if (TOOLS[i].id === toolId) return TOOLS[i].group || null;
    }
    return null;
  }

  var LINK_HINT = 'mathhub.hint.link';
  function linkHinted() {
    try { return localStorage.getItem(LINK_HINT) === '1'; } catch (e) { return true; }
  }

  var TOOL_OPTS = {};
  TOOLS.forEach(function (t) { if (t.opts) TOOL_OPTS[t.id] = t.opts; });

  /** Головний вказівник — палець: телефон чи планшет, а не миша. */
  function fingers() {
    try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
  }

  /* Системне «Поділитися» (Telegram, Viber, пошта) — лише під пальцем.
     Chrome у Windows його теж має, але на компʼютері звичніше копіювати. */
  function phoneShare() {
    return !!(navigator.share && fingers());
  }

  /* Компактна дошка: телефон стоячи (вузько) або лежачи (низько й пальцем).
     Та сама межа, що й у board.css, — шапка в один рядок, решта кнопок у «⋯»,
     один рядок слайдів. */
  function compactBoard() {
    try { return window.matchMedia('(max-width: 700px), (max-height: 500px) and (pointer: coarse)').matches; }
    catch (e) { return window.innerWidth <= 700; }
  }

  /**
   * Смугу кнопок, що не вміщається, гортають свайпом (15.12.26: на ноутбуці
   * картинка, кошик і крок назад лишались за нижнім краєм панелі). Палець
   * браузер гортає й сам, а перо поводиться як миша — його тягнемо самі.
   * Повели далі ніж на 8 px — це гортання, а не натискання: кнопка під пером
   * не спрацює. onSwipe() — гортати почали (панель групи біля кнопки, що
   * поїхала, треба закрити).
   */
  function swipeToScroll(bar, onSwipe) {
    var drag = null, swiped = false;
    function overflows() { return bar.scrollHeight > bar.clientHeight || bar.scrollWidth > bar.clientWidth; }
    bar.addEventListener('pointerdown', function (e) {
      swiped = false;
      drag = e.pointerType === 'pen' && overflows()
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, left: bar.scrollLeft, top: bar.scrollTop, moved: false }
        : null;
    });
    bar.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        drag.moved = true;
        try { bar.setPointerCapture(e.pointerId); } catch (err) {}
        onSwipe();
      }
      bar.scrollTop = drag.top - dy;          // стоячи — угору-вниз,
      bar.scrollLeft = drag.left - dx;        // смугою внизу — уліво-вправо
    });
    bar.addEventListener('pointerup', function () { swiped = !!(drag && drag.moved); drag = null; });
    // браузер узяв дотик на себе й гортає сам — це теж свайп
    bar.addEventListener('pointercancel', function () {
      if (!(drag && drag.moved) && overflows()) onSwipe();
      drag = null;
    });
    bar.addEventListener('click', function (e) {
      if (!swiped) return;
      swiped = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);
  }

  var cur = null;

  /* ============================================================
     Розмітка екрана
     ============================================================ */

  /* Під назвою — чий урок і коли. В учня кілька дошок (з часів, коли в
     кожного уроку була своя) — видно, яку з них відкрив цей урок. */
  function boardSub(lesson, st, deskItem) {
    if (!lesson) return 'Моя справа' + (deskItem.tag ? ' · ' + deskItem.tag : '');
    var home = S.get('lessons', S.boardOf(lesson.id));
    return (st ? st.name : '—') + ' · ' + U.fmtDateTime(lesson.date) +
      (home !== lesson && S.boardsOf(lesson.studentId).length > 1 ? ' · дошка від ' + U.fmtDate(home.date) : '');
  }

  V.board = function (lessonId) {
    var lesson = S.get('lessons', lessonId);
    /* Дошка обслуговує не лише уроки: та сама потрібна для власних справ.
       Вона прив'язана до власника за ідентифікатором, тож досить знайти,
       кому саме належить ця дошка. */
    var deskItem = lesson ? null : S.get('desk', lessonId);

    if (!lesson && !deskItem) {
      return '<div class="page"><div class="card">' +
        C.empty('alert', 'Дошку не знайдено', 'Можливо, її було видалено.',
          '<button class="btn btn--primary" data-act="nav" data-arg="#/">На головну</button>') +
        '</div></div>';
    }
    var st = lesson ? S.get('students', lesson.studentId) : null;

    function toolBtn(t) {
      return '<button class="tool-btn' + (t.id === 'pen' ? ' is-active' : '') + '" data-tool="' + t.id +
        '" title="' + U.esc(t.label) + '">' + icon(t.icon, 20) +
        (t.opts ? '<i class="tool-btn__dot"></i>' : '') + '</button>';
    }

    var base = TOOLS.filter(function (t) { return !t.group; });

    /* Кнопки груп стоять у рейці, а самі панелі — поруч із нею.

       Усередині рейки їх обрізало: у неї прокрутка, а прокрутка ріже все,
       що виходить за межі, навіть якщо воно розташоване абсолютно. Панель
       ставала шматком завширшки з рейку, і від слова «Алгебра» лишалося
       «Ал». */
    var tools =
      base.slice(0, 4).map(toolBtn).join('') +
      '<div class="tool-sep"></div>' +
      '<button class="tool-btn" data-act="board-graph" title="Графік за формулою (G)">' + icon('graph', 20) + '</button>' +
      '<button class="tool-btn" data-act="board-figure" title="Креслення за умовою (F)">' + icon('figure', 20) + '</button>' +
      '<button class="tool-btn" data-act="board-formula" title="Друкована формула (Q)">' + icon('formula', 20) + '</button>' +
      GROUPS.map(function (g) {
        return '<button class="tool-btn tool-grp" data-group="' + g.id + '" ' +
          'title="' + U.esc(g.label) + '">' +
          icon(g.icon, 20) + '<i class="tool-btn__caret"></i></button>';
      }).join('') +
      base.slice(4).map(toolBtn).join('');

    var flys = GROUPS.map(function (g) {
      return '<div class="tool-fly" data-fly="' + g.id + '" hidden>' +
        '<div class="tool-fly__name">' + U.esc(g.label) + '</div>' +
        '<div class="tool-fly__row">' + toolsOf(g.id).map(toolBtn).join('') +
          (g.id === 'alg' ? '<button class="tool-btn" data-act="board-trig" title="Тригонометричне коло">' + icon('trig', 20) + '</button>' +
            '<button class="tool-btn" data-act="board-iv" title="Метод інтервалів">' + icon('intervals', 20) + '</button>' : '') + '</div>' +
      '</div>';
    }).join('');

    return '<div class="board">' +

      '<div class="board-top">' +
        '<button class="icon-btn" data-act="board-exit" title="Вийти з дошки">' + icon('arrowLeft', 20) + '</button>' +
        /* Телефон: крок назад і вперед — у шапці, де їх видно завжди. На
           панелі інструментів вони стояли останніми й ховались за краєм
           екрана, хоча це найчастіші кнопки. На компʼютері їх тут немає
           (board.css), там вони на панелі, як і були. */
        '<button class="icon-btn board-top__ph" data-act="board-undo" disabled aria-label="Крок назад" title="Крок назад">' +
          icon('undo', 20) + '</button>' +
        '<button class="icon-btn board-top__ph" data-act="board-redo" disabled aria-label="Крок вперед" title="Крок вперед">' +
          icon('redo', 20) + '</button>' +
        (st ? C.avatar(st, 32) : '') +
        '<div class="board-top__head" style="min-width:0">' +
          '<div class="board-top__title truncate">' +
          Frac.html(lesson ? (lesson.topic || 'Урок без теми') : (deskItem.title || 'Моя справа')) + '</div>' +
          '<div class="board-top__sub">' + U.esc(boardSub(lesson, st, deskItem)) + '</div>' +
        '</div>' +
        (lesson ? C.lessonDone(lesson) : '') +

        '<div class="spacer row board-top__acts">' +
          '<button class="board-top__saved" data-saved data-act="board-saved" hidden></button>' +
          // учень зараз на дошці: де він — і перейти туди (як аватари в Miro)
          '<button class="board-peer" data-peer data-act="board-peer" hidden></button>' +
          // зустріч і поділитися — лише для уроку: власну справу нікому не шлють
          (lesson && S.meetUrlFor(lesson.studentId)
            ? '<a class="btn btn--ghost btn--sm" href="' + U.esc(S.meetUrlFor(lesson.studentId)) +
              '" target="_blank" rel="noopener" title="Відкрити зустріч">' +
              icon('present', 15) + 'Зустріч</a>' : '') +
          '<button class="btn btn--ghost btn--sm" data-act="board-measures" hidden ' +
            'title="Підписати на кресленні довжини сторін і кути — або сховати підписи (M)">' + icon('checklist', 15) + 'Розміри</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-save-view" ' +
            'title="Запам’ятати цей вигляд як початковий для слайда">' + icon('target', 15) + 'Вигляд</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-rename" title="Назва слайда">' +
            icon('edit', 15) + '<span data-slide-name>Слайд</span></button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-bg" title="Фон слайда">' +
            icon('grid', 15) + 'Фон</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-history" ' +
            'title="Попередні версії цієї дошки">' + icon('refresh', 15) + 'Історія</button>' +
          (lesson
            ? '<button class="btn btn--ghost btn--sm" data-act="board-hw" title="Домашнє завдання цього уроку">' +
              icon('note', 15) + 'ДЗ<span data-hw-count></span></button>'
            : '') +
          // що робив учень: коли й де — колонка праворуч (stLog)
          (lesson
            ? '<button class="btn btn--ghost btn--sm" data-act="board-stlog" ' +
              'title="Коли учень заходив і що писав: дата, час, перейти туди">' + icon('clock', 15) +
              'Учень<span data-stlog-count></span></button>'
            : '') +
          '<button class="btn btn--ghost btn--sm board-asks" data-act="board-asks" data-ask-btn hidden ' +
            'title="Питання учня на всіх слайдах цієї дошки">' + icon('ask', 15) + 'Питання<span></span></button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-mats" ' +
            'title="Файли й посилання з бібліотеки матеріалів">' + icon('folder', 15) + 'Матеріали</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-tg" ' +
            'title="Завдання, переслані в Telegram, — рівною сіткою на дошку">' + icon('send', 15) +
            'Telegram<span data-tg-count></span></button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-sheet-open" ' +
            'title="Скріни або відео — красиво оформленим розвʼязанням на дошку">' + icon('sheet', 15) + 'Аркуш</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-visualize" ' +
            'title="Візуалізувати задачу: Claude будує 3D-модель, графік чи анімацію">' +
            '<b style="font-size:12px;letter-spacing:-.3px">3D</b>Візуалізувати</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="board-png" title="Зберегти слайд картинкою">' + icon('image', 15) + 'PNG</button>' +
          (lesson
            ? '<button class="btn btn--primary btn--sm" data-act="board-share" title="Надіслати учню">' +
              icon('share', 15) + 'Надіслати учню</button>'
            : '<button class="btn btn--primary btn--sm" data-act="nav" data-arg="#/desk">' +
              icon('folder', 15) + 'До моїх справ</button>') +
          // телефон: решта кнопок шапки — у шторці «⋯» (див. board-more)
          '<button class="icon-btn board-top__ph" data-act="board-more" aria-label="Ще" title="Ще">' +
            icon('dots', 20) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="board-body">' +
        '<canvas class="board-canvas" id="board-canvas"></canvas>' +

        '<div class="board-empty-hint" data-empty hidden>' +
          '<b>Порожній слайд</b>' +
          /* Пальцем немає ні колеса, ні пробілу — підказка про те, чим тут
             справді рухають полотно. */
          (fingers()
            ? '<span>Пишіть пальцем або стилусом. Двома пальцями — рух і масштаб. ' +
              'У «Геометрії» й «Алгебрі» — точки, лінії, площина.</span>'
            : '<span>Пишіть олівцем, додавайте текст, фігури й картинки. ' +
              'У групі «Геометрія» — точки та лінії між ними, у «Алгебрі» — координатна ' +
              'площина й числова пряма. Колесо миші — масштаб, пробіл або права кнопка — ' +
              'рух по полотну. Місця тут стільки, скільки треба.</span>') +
        '</div>' +

        '<div class="board-tools">' + tools +
          '<div class="tool-sep"></div>' +
          '<button class="tool-btn" data-act="board-image" title="Вставити картинку чи PDF (Ctrl+V або перетягніть файл)">' +
            icon('image', 20) + '</button>' +
          '<button class="tool-btn" data-act="board-clear" title="Очистити слайд">' + icon('trash', 20) + '</button>' +
          '<div class="tool-sep"></div>' +
          '<button class="tool-btn" data-act="board-undo" disabled title="Крок назад (Ctrl+Z)">' +
            icon('undo', 20) + '</button>' +
          '<button class="tool-btn" data-act="board-redo" disabled title="Крок вперед (Ctrl+Shift+Z)">' +
            icon('redo', 20) + '</button>' +
        '</div>' +

        flys +

        /* Окремої кнопки «показати налаштування» немає навмисно: вона робила
           те саме, що клік по вже активному інструменту, і просто висіла
           поруч із панеллю зайвою крапкою. */
        '<div class="board-opts" data-opts hidden></div>' +

        // картка — одразу перед панеллю виділеного: відкрита ховає її (board.css)
        '<div class="fig-card" data-figcard hidden></div>' +
        '<div class="sel-bar" data-sel-bar hidden></div>' +

        // журнал учня: що робив, коли й де (stLog)
        '<aside class="board-log" data-stlog hidden></aside>' +
        '<aside class="board-log graph-panel" data-graph hidden aria-label="Графік"></aside>' +
        '<aside class="board-log graph-panel" data-figure hidden aria-label="Креслення"></aside>' +
        '<aside class="board-log graph-panel" data-formula hidden aria-label="Формула"></aside>' +
        '<aside class="board-log graph-panel" data-trig hidden aria-label="Тригонометричне коло"></aside>' +
        '<aside class="board-log graph-panel" data-iv hidden aria-label="Метод інтервалів"></aside>' +

        // multiple — інакше кілька картинок за раз просто не позначити
        // PDF — теж сюди: розрізається на сторінки-картинки (insertPdfFiles)
        '<input type="file" accept="image/*,video/*,application/pdf,.pdf" multiple data-img-input hidden>' +
        '<input type="file" accept="image/*" multiple data-multi-input hidden>' +
        // телефон: «Сфотографувати» відкриває камеру одразу, без вибору джерела
        '<input type="file" accept="image/*" capture="environment" data-cam-input hidden>' +

        '<div class="board-zoom">' +
          '<button class="icon-btn" data-act="board-zoom-out" title="Зменшити">' + icon('zoomOut', 18) + '</button>' +
          '<button class="board-zoom__val" data-zoom data-act="board-zoom-reset" title="Скинути масштаб">100%</button>' +
          '<button class="icon-btn" data-act="board-zoom-in" title="Збільшити">' + icon('zoomIn', 18) + '</button>' +
          '<button class="icon-btn" data-act="board-fit" title="Вмістити все">' + icon('fit', 18) + '</button>' +
        '</div>' +

        '<div class="board-hint" data-hint></div>' +
      '</div>' +

      '<div class="board-rail-wrap" data-rail-wrap>' +
        '<button class="board-rail__toggle" data-act="board-rail-toggle" ' +
          'title="Згорнути або показати слайди">' +
          icon('chevronD', 15) + '<span data-rail-count></span></button>' +
        /* На телефоні видно один рядок слайдів (board.css), а цей перемикач
           над стрічкою каже, який саме, і скільки слайдів в обох. Досі до ДЗ
           вела лише вузька вертикальна назва рядка — без стрілки й без
           числа, і слайди ДЗ здавались зниклими. На компʼютері видно обидва
           рядки, і перемикача немає. Кнопки — справжні, тож читалка екрана
           їх бачить; число й «натиснуто» малює paintRailKind(). */
        '<div class="rail-kinds" data-rail-kinds>' +
          '<button class="rail-kinds__b" data-act="board-rail-kind" data-arg="lesson" ' +
            'aria-pressed="true">Урок <b data-rail-n="lesson"></b></button>' +
          '<button class="rail-kinds__b rail-kinds__b--hw" data-act="board-rail-kind" data-arg="hw" ' +
            'aria-pressed="false">ДЗ <b data-rail-n="hw"></b></button>' +
        '</div>' +
        '<div class="board-rails">' +
          '<div class="board-rail-row">' +
            '<span class="rail-tag">Урок</span>' +
            '<div class="board-rail" data-rail="lesson"></div>' +
          '</div>' +
          '<div class="board-rail-row board-rail-row--hw">' +
            '<span class="rail-tag rail-tag--hw">ДЗ</span>' +
            '<div class="board-rail" data-rail="hw"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  /* ============================================================
     Монтування
     ============================================================ */

  /* Звідки взяти картинку дошки, якої на цьому пристрої немає.

     Спершу — своє сховище (IndexedDB), за ним — ваше сховище на сервері
     (це робить cloudimages.js, перехоплюючи ImgStore.get). Якщо й там
     немає — ще два місця, де фото лежить від самого початку: копія в
     опублікованому уроці (shares) і файл, який надіслав учень (uploads).
     Знайдене кладемо собі — звідти воно ж поїде й у ваше сховище, і
     наступний пристрій уже не шукатиме. Досі телефон дивився лише у ваше
     сховище: фото ДЗ, яке компʼютер туди так і не відправив, на телефоні
     не зʼявлялося ніколи, хоча лежало на сервері в двох інших місцях. */
  function cabinetImageSource(key, item) {
    if (!window.ImgStore || !ImgStore.available()) return null;
    return ImgStore.get(key).then(function (blob) {
      if (blob) return blob;
      if (!(window.Cloud && Cloud.available())) return null;
      var pub = Cloud.base() + '/storage/v1/object/public/';
      var token = cur && cur.board && cur.board.share && cur.board.share.token;
      var urls = [];
      if (item && item.src) urls.push(item.src);
      if (token && Cloud.userId()) {
        urls.push(pub + 'shares/' + encodeURIComponent(Cloud.userId()) + '/' +
          encodeURIComponent(token) + '/img/' + encodeURIComponent(key));
      }
      if (token) urls.push(pub + 'uploads/' + encodeURIComponent(token) + '/' + encodeURIComponent(key));

      return urls.reduce(function (chain, url) {
        return chain.then(function (got) { return got || Cloud.publicFile(url); });
      }, Promise.resolve(null)).then(function (got) {
        if (got) ImgStore.put(key, got).catch(function () {});
        return got;
      });
    });
  }

  V.boardImages = cabinetImageSource;      // картинки дошки поза самою дошкою (lessonink.js)

  /* Коли учень це опублікував: навели мишку на учнівське — підказка
     «Учень · сьогодні 14:32». Лише тут, у кабінеті: учень її не бачить.
     На дотику мишки немає — там той самий підпис у панелі виділеного. */
  function watchPubTip(canvas, engine) {
    var tip = document.createElement('div');
    tip.className = 'board-pubtip';
    tip.hidden = true;
    canvas.parentNode.appendChild(tip);
    var last = 0;
    canvas.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'mouse' || ev.buttons) { tip.hidden = true; return; }
      var now = Date.now();
      if (now - last < 80) return;
      last = now;
      // перевіряємо влучання, лише коли на слайді взагалі є що підписати
      var any = engine.items().some(function (i) { return i.by === 'student' && i.pubAt; });
      var p = engine.eventPos(ev), w = engine.toWorld(p.x, p.y);
      var text = any ? window.Board.pubInfo([engine._hitTest(w.x, w.y)].filter(Boolean)) : '';
      if (!text) { tip.hidden = true; return; }
      var cr = canvas.getBoundingClientRect(), pr = canvas.parentNode.getBoundingClientRect();
      tip.textContent = text;
      tip.style.left = Math.round(cr.left - pr.left + p.x + 14) + 'px';
      tip.style.top = Math.round(cr.top - pr.top + p.y + 18) + 'px';
      tip.hidden = false;
    });
    canvas.addEventListener('pointerleave', function () { tip.hidden = true; });
  }

  /* visitId — урок, з якого відкрили, і про нього шапка, «Проведено» та ДЗ.
     Дошка ж в учня одна на всі уроки (S.boardOf): cur.lessonId — її номер,
     за ним ідуть обмін, історія й посилання. */
  V.mountBoard = function (visitId) {
    var canvas = document.getElementById('board-canvas');
    if (!canvas) return;

    if (window.Board) window.Board.imageSource = cabinetImageSource;
    var lessonId = S.boardOf(visitId);
    S.sortBook(lessonId);
    var board = S.ensureBoard(lessonId);
    var engine = new window.Board(canvas, {
      onChange: function () { markDirty(); refreshUndo(); refreshEmpty(); scheduleThumb(); updateSelBar(); stLogSoon(); syncPanels(); },
      onViewChange: function () { updateZoom(); updateSelBar(); FigureCard.sync(); },
      onSelect: function (sel) { if (swapPicked(sel)) return; refreshUndo(); updateSelBar(); syncPanels(); },
      // торкнулись сторони, кута чи висоти вже виділеної фігури — картка поруч
      onPart: function (part, at, it) { FigureCard.open(part, it); },
      onToolChange: function (t) {
        syncToolButtons(t); renderOpts(); FigureCard.close();
        if (t === 'arc') hint('Дуга: натисніть у центрі й ведіть до початку дуги, далі — ведіть по колу');
      },
      // указка; точка, що котиться по графіку; відео чи GIF — учень бачить те саме
      onLaser: function (m) { showStudent('lz', m); },
      onRoll: function (m) { showStudent('pt', m); },
      onMedia: function (m) { if (showStudent('md', m) && m.op !== 'scene') updateSelBar(); },
      // сцена намалювала перший кадр — на обкладинку; не побудувалась — запамʼятати чому
      onScenePoster: function (id, url) { scenePoster(id, url); },
      onSceneError: function (id, msg) { sceneErr[id] = msg; updateSelBar(); },
      // вершину фігури за точками поставили чи зняли
      onPoly: refreshUndo,
      // перший рух дуги закінчено — підказати другий, тихо, внизу дошки
      onArcStage: function (n) {
        if (n === 2) hint('Тепер ведіть по колу — дуга піде за рукою; біля 90°, 180° і ліній прилипає');
      },
      /* Точку підвели до місця дотику — про це треба сказати. Але тихо:
         підказкою внизу дошки, а не повідомленням поверх креслення посеред
         уроку. Скасовується, як і все, кроком назад. */
      onTangent: function (info) {
        if (!info) return;
        var n = info.name && info.name !== '·' ? 'точка ' + info.name : 'точку';
        hint(info.kind === 'center'
          ? 'Привʼязано до центра кола: ' + n + ' тепер рухається разом із ним'
          : 'Дотичну вирівняно: ' + n + ' стала точкою дотику');
      },
      onTextPlace: function (world, screen, kind) { openTextInput(world, screen, kind); }
    });

    cur = {
      lessonId: lessonId,
      visitId: visitId,
      board: board,
      index: S.boardStart(lessonId),          // де лишили востаннє
      engine: engine,
      dirty: false,
      saveTimer: null,
      thumbTimer: null,
      thumbs: {},
      shapeGroup: 0
    };

    try { engine.solidKind = localStorage.getItem(SOLID_KIND) || 'cube'; } catch (e) {}
    try { engine.setEraserSize(localStorage.getItem(ERASER_SIZE)); } catch (e) {}
    try { engine.setEraserWhole(localStorage.getItem(ERASER_WHOLE) === '1'); } catch (e) {}
    var hand = HAND_LEVELS.length - 1;
    try { hand = Number(localStorage.getItem(HAND_LEVEL) || hand); } catch (e) {}
    setHand(engine, hand);
    engine.evenLines = true;
    try { engine.evenLines = localStorage.getItem(EVEN_LINES) !== '0'; } catch (e) {}
    try { engine.laserColor = localStorage.getItem(LASER_COLOR) || LASER_COLORS[0]; } catch (e) {}
    engine.setSlide(board.slides[cur.index]);
    cur.said = board.slides[cur.index] && board.slides[cur.index].id;   // див. rememberSlide
    if (cur.said) S.boardOpened(lessonId, cur.said);                     // «відкривали щойно» — для останніх дошок учня
    S.keepStudentBoard(lessonId);            // відкрили дошку учня — записати; окрема давня себе такою не зробить
    engine.applyCursor();
    watchPubTip(canvas, engine);
    setTimeout(stLogUpdate, 0);              // лічильник на кнопці «Учень»
    cur.asks = window.Asks && canvas.parentElement ? Asks.layer(engine, askEnv()) : null;      // питання учня: позначки поверх дошки
    setTimeout(askGoal, 0);

    /* Знімок стану, з яким дошку відкрили. Найгірше — коли за урок усе
       зникло; тоді ця точка й буде тим, до чого повертатись. */
    snapshot(true);

    /* Як у Miro: дошка відкривається миттєво з того, що є тут, а все, що
       тим часом намалювали деінде, дочитується з журналу й лягає поверх.
       Відраховувати свої зміни починаємо саме від цієї миті. */
    if (window.BoardOps) {
      if (BoardOps.prepare(board)) S.touchBoards();
      BoardOps.view = {
        id: lessonId,
        busy: function () { return engineBusy(); },
        before: function () { if (cur && cur.engine.sealHistory) cur.engine.sealHistory(); },
        refresh: function () { refreshFromSync(); }
      };
    }
    /* Перше читання, а за ним — звірка з сервером: якщо памʼять цього
       пристрою про сервер колись розійшлася з правдою, тут це й лікується —
       своє доїжджає на сервер, пропущене приходить сюди. */
    if (window.BoardOps) {
      BoardOps.pull(lessonId, cur.board).then(function () {
        // звірка тягне цілу дошку з сервера — не на кожне відкриття, а раз на тиждень
        if (cur && cur.lessonId === lessonId && BoardOps.verify &&
            (!BoardOps.verifyDue || BoardOps.verifyDue(lessonId))) return BoardOps.verify(lessonId);
      });
    }

    updateHwCount();
    updateTgCount();

    healStudentImages();

    /* Стан відправки змінюється й без нас — зникла мережа, спрацював
       повтор, сервер нарешті прийняв. Напис має це показувати одразу. */
    if (window.BoardSync && BoardSync.onChange) {
      cur.savedOff = BoardSync.onChange(function (id) {
        if (cur && (!id || id === cur.lessonId)) paintSaved();
      });
    }
    paintSaved();
    joinLive();

    /* Облік відвідувань: коли ви заходили на дошку уроку й скільки пробули
       (видно в картці учня). Лише для уроків, і лише з входом. */
    if (window.Visits && S.get('lessons', lessonId) && window.Cloud && Cloud.signedIn()) {
      cur.visitStop = Visits.track(function (id, device) {
        return Cloud.request('/rest/v1/rpc/visit_beat', {
          method: 'POST', body: JSON.stringify({ p_visit: id, p_lesson: lessonId, p_device: device })
        });
      });
    }

    // поки дошка відкрита — забираємо те, що пише учень за посиланням
    /* Про нове кажуть самі живі канали: канал уроку — про учня (на кожен
       його штрих кличе pullContributions і pullOps), свій (joinOwn) — про
       інші ваші пристрої. Опитування лише страхує, і раз на 30 с досить.
       Кожні 3 с — це 1200 запитів на годину з однієї відкритої дошки, навіть
       якщо її нікому не надіслано, а в сервера на Cloudflare 100 тисяч на
       добу на все. */
    var tick = 0;
    cur.pullTimer = setInterval(function () {
      tick++;
      var insured = cur && cur.own && (cur.live || !cur.board.share) && window.Live && Live.connected();
      if (!insured || tick % 10 === 0) {
        pullContributions();
        pullOps();
      }
      pollManim();                           // відео Manim у черзі — чи вже готове
      // картинки, що не завантажились, — ще раз: інший пристрій міг довантажити їх на сервер
      if (cur && window.Board && Board.retryFailedImages && Board.retryFailedImages(20000)) {
        cur.engine.ensureImages();
        cur.engine.render();
        scheduleThumb();                     // і мініатюри — фото могли доїхати й на інших слайдах
      }
    }, PULL_MS);

    /* Урок, опублікований старішою версією програми, оновлюємо мовчки: учень
       має бачити те саме, що й ми, а сам він на це вплинути не може — у нього
       збережений знімок сторінки. */
    // без синхронізації scheduleRepublish сам запише причину; застарілий урок — перевидає
    if (cur.board.share && cur.board.share.token &&
        (!(window.Cloud && Cloud.available() && Cloud.signedIn()) || !published(cur.board))) {
      scheduleRepublish();
    }
    applyRail();
    renderRail();
    renderOpts();
    updateZoom();
    refreshEmpty();
    updateSlideName();

    // дошку відкрили, щоб покласти сюди набір з іншої дошки
    if (pendingTransfer && pendingTransfer.to === lessonId) {
      var tr = pendingTransfer;
      pendingTransfer = null;
      if (Date.now() - tr.at < 20000) {
        setTimeout(function () { if (cur && cur.lessonId === lessonId) beginPlacing(tr); }, 0);
      }
    }

    var root = document.querySelector('.board');

    /* Закрити відкриту панель групи. true — якщо котрась була відкрита. */
    function closeFlies() {
      var open = !!root.querySelector('.tool-fly:not([hidden])');
      U.$$('.tool-fly', root).forEach(function (f) { f.hidden = true; });
      U.$$('[data-group]', root).forEach(function (b) { b.classList.remove('is-open'); });
      return open;
    }

    swipeToScroll(root.querySelector('.board-tools'), function () { if (closeFlies()) renderOpts(); });

    /* Як у Miro: клік по вже активному інструменту згортає/розгортає його
       підменю, а перехід на інший інструмент завжди показує його налаштування. */
    /* Клік повз панель закриває її. Без цього вона висить над кресленням,
       поки не ткнеш у групу вдруге, — а рука в цей час уже малює. */
    root.addEventListener('pointerdown', function (e) {
      if (!(e.target.closest && (e.target.closest('.tool-fly') || e.target.closest('[data-group]'))) && closeFlies()) {
        renderOpts();
      }
      /* Телефон і планшет: панель налаштувань лежить поверх креслення, і
         досі закривалась лише повторним дотиком до інструмента. Тепер
         перший штрих її прибирає — колір і товщину обирають до письма, а
         не під час. Дотик до активного інструмента поверне її. На
         компʼютері — як було, хіба що вікно вужче за 700 px (тоді й
         розкладка телефонна): напівекранне вікно мишею панель не ховає. */
      if (e.target === canvas && (fingers() || compactBoard())) {
        var op = root.querySelector('[data-opts]');
        if (op && !op.hidden) { op.hidden = true; cur.optsTapHidden = true; }
      }
    }, true);

    U.onClick(root, '[data-group]', function (el) {
      var box = root.querySelector('[data-fly="' + el.dataset.group + '"]');
      var open = box && box.hidden;

      // відкрита завжди одна: дві розкриті панелі перекривають одна одну
      closeFlies();

      /* Поки група відкрита, налаштування інструмента ховаємо. Вони стоять
         у тому самому місці біля рейки, і разом виходить дві картки одна на
         одній — не зрозуміти, де що. Щойно інструмент обрано, налаштування
         повертаються самі, уже для нього. */
      var opts = root.querySelector('[data-opts]');
      if (opts) opts.hidden = true;

      if (!open || !box) { renderOpts(); return; }

      box.hidden = false;
      el.classList.add('is-open');

      /* Ставимо панель навпроти самої кнопки. Рахуємо, а не покладаємось на
         CSS: панель тепер не всередині рейки, і «сто відсотків» їй більше
         ні від чого рахувати. */
      /* Шукаємо вгору від самої кнопки, а не вниз від кореня: кнопка вже
         всередині дошки, і пошук серед нащадків її не знаходив — через це
         положення не рахувалося зовсім. */
      var wrap = el.closest ? el.closest('.board') : null;
      var rail = wrap ? wrap.querySelector('.board-tools') : null;
      if (!wrap || !rail) return;
      var wb = wrap.getBoundingClientRect();
      var bb = el.getBoundingClientRect();
      var rb = rail.getBoundingClientRect();

      /* Телефон і планшет: рейка лежить смугою знизу на всю ширину, і
         праворуч від неї — вже за краєм екрана. Панель «Геометрія» чи
         «Алгебра» ставала невидимою, а з нею — фігури, точки, лінії,
         координатна площина. Тут її місце — над кнопкою, у межах дошки. */
      var horizontal = getComputedStyle(rail).flexDirection === 'row';
      box.style.transform = horizontal ? 'none' : '';
      if (horizontal) {
        var area = (box.offsetParent || wrap).getBoundingClientRect();
        box.style.left = '0px';
        box.style.top = '0px';
        var g0 = box.getBoundingClientRect();         // де стоїть «нуль» і який розмір
        var left = bb.left + bb.width / 2 - g0.width / 2;
        left = Math.max(area.left + 8, Math.min(area.right - 8 - g0.width, left));
        var top = Math.max(area.top + 8, rb.top - 10 - g0.height);
        box.style.left = (left - g0.left) + 'px';
        box.style.top = (top - g0.top) + 'px';
        return;
      }

      box.style.left = (rb.right - wb.left + 10) + 'px';
      box.style.top = (bb.top - wb.top + bb.height / 2) + 'px';

      /* Тепер міряємо, куди панель справді стала, і доводимо на різницю.
         Відлік іде від найближчого розташованого предка, а він не завжди
         той, який ми взяли, — і панель сідала навскіс від кнопки. Замість
         вгадувати предка, просто дивимось на результат. */
      var got = box.getBoundingClientRect();
      var dy = (bb.top + bb.height / 2) - (got.top + got.height / 2);
      var dx = (rb.right + 10) - got.left;
      box.style.top = (parseFloat(box.style.top) + dy) + 'px';
      box.style.left = (parseFloat(box.style.left) + dx) + 'px';

      // якщо знизу не влазить — піднімаємо, щоб не ховалася за краєм
      var fin = box.getBoundingClientRect();
      if (fin.bottom > wb.bottom - 8) {
        box.style.top = (parseFloat(box.style.top) - (fin.bottom - (wb.bottom - 8))) + 'px';
      }
      if (fin.top < wb.top + 8) {
        box.style.top = (parseFloat(box.style.top) + ((wb.top + 8) - fin.top)) + 'px';
      }
    });

    U.onClick(root, '.tool-fly [data-act]', closeFlies);

    U.onClick(root, '[data-tool]', function (el) {
      var id = el.dataset.tool;
      if (id === engine.tool && TOOL_OPTS[id]) { toggleOpts(); return; }
      setOptsHidden(false);
      setTool(id);

      /* Підказка на перший раз. Інструмент працює у два кліки, і без слова
         про це людина клацає один раз, нічого не бачить і вирішує, що він
         не працює. Далі підказка не повторюється — вона потрібна, поки
         правило не відоме. */
      if (id === 'link' && !linkHinted()) {
        U.toast('Клацніть точку, потім другу — між ними зʼявиться лінія. ' +
                'Клік у порожньому місці створить точку сам.', 'ok');
        try { localStorage.setItem(LINK_HINT, '1'); } catch (e) {}
      }

      // інструмент обрано — панель групи більше не потрібна
      closeFlies();
    });

    U.onClick(root, '[data-color]', function (el) {
      engine.color = el.dataset.color;
      renderOpts();                       // кружечки товщини теж перефарбовуються
      applyToSelection({ c: el.dataset.color });
    });

    U.onClick(root, '[data-width]', function (el) {
      engine.width = +el.dataset.width;
      renderOpts();
      applyToSelection({ w: +el.dataset.width });
    });

    /* Шкала товщини. Перемальовувати всю панель на кожен рух повзунка не
       можна — браузер загубив би сам повзунок під пальцем, тому оновлюємо
       лише кружечок і число поруч. */
    root.addEventListener('input', function (e) {
      var el = e.target.closest ? e.target.closest('[data-width-range]') : null;
      if (!el) return;
      var w = +el.value;
      engine.width = w;
      el.title = 'Товщина ' + w + ' px';

      var dot = root.querySelector('[data-width-dot]');
      if (dot) {
        var d = Math.max(4, Math.min(26, w * 1.25 + 3));
        dot.style.width = d + 'px';
        dot.style.height = d + 'px';
      }
      var val = root.querySelector('[data-width-val]');
      if (val) val.textContent = w;

      applyToSelection({ w: w });
    });

    U.onClick(root, '[data-eraser-whole]', function (el) {
      engine.setEraserWhole(el.dataset.eraserWhole === '1');
      try { localStorage.setItem(ERASER_WHOLE, engine.eraserWhole ? '1' : '0'); } catch (e) {}
      renderOpts();
    });

    /* Розмір гумки: справжній розмір показує коло на дошці, тож тут лише число. */
    root.addEventListener('input', function (e) {
      var el = e.target.closest ? e.target.closest('[data-eraser-range]') : null;
      if (!el) return;
      engine.setEraserSize(el.value);
      el.title = 'Розмір гумки ' + engine.eraserSize + ' px';
      var val = root.querySelector('[data-eraser-val]');
      if (val) val.textContent = engine.eraserSize;
      try { localStorage.setItem(ERASER_SIZE, engine.eraserSize); } catch (err) {}
    });

    /* Шкала розміру точки. Як і з товщиною, панель на кожен рух не
       перемальовуємо — інакше повзунок вислизає з-під пальця. */
    root.addEventListener('input', function (e) {
      var pe = e.target.closest ? e.target.closest('[data-psize-range]') : null;
      if (!pe) return;
      var r = +pe.value;
      engine.setPointSize(r);
      pe.title = 'Розмір точки ' + r + ' px';

      var pd = root.querySelector('[data-psize-dot]');
      if (pd) {
        var dd = Math.max(4, Math.min(28, r * 2));
        pd.style.width = dd + 'px';
        pd.style.height = dd + 'px';
      }
      var pv = root.querySelector('[data-psize-val]');
      if (pv) pv.textContent = r;

      /* Поки товщину лінії не задали руками, вона йде за точкою — і це
         видно тут же, на сусідній шкалі. Інакше людина ставить великі
         вершини, зʼєднує їх і аж потім помічає, що лінія волосяна. */
      var lr = root.querySelector('[data-lw-range]');
      if (lr && !engine.linkWidth) {
        var lw = engine.linkW();
        lr.value = lw;
        lr.title = 'Товщина лінії ' + lw + ' px';
        var ld = root.querySelector('[data-lw-dot]');
        if (ld) {
          var dd2 = Math.max(4, Math.min(26, lw * 1.25 + 3));
          ld.style.width = dd2 + 'px';
          ld.style.height = dd2 + 'px';
        }
        var lv2 = root.querySelector('[data-lw-val]');
        if (lv2) lv2.textContent = lw;
      }

      applyToSelection({ r: r }, 'o');
    });

    root.addEventListener('input', function (e) {
      var le = e.target.closest ? e.target.closest('[data-lw-range]') : null;
      if (!le) return;
      var lw = +le.value;
      engine.setLinkWidth(lw);
      le.title = 'Товщина лінії ' + lw + ' px';

      var ld = root.querySelector('[data-lw-dot]');
      if (ld) {
        var ld2 = Math.max(4, Math.min(26, lw * 1.25 + 3));
        ld.style.width = ld2 + 'px';
        ld.style.height = ld2 + 'px';
      }
      var lv = root.querySelector('[data-lw-val]');
      if (lv) lv.textContent = lw;

      applyToSelection({ w: lw }, 'c');
    });

    U.onClick(root, '[data-size]', function (el) {
      engine.fontSize = +el.dataset.size;
      U.$$('[data-size]', root).forEach(function (x) { x.classList.remove('is-active'); });
      el.classList.add('is-active');
      applyToSelection({ s: +el.dataset.size }, 'x');
    });

    U.onClick(root, '[data-shape]', function (el) {
      engine.setShape(el.dataset.shape);
      renderOpts();
    });

    U.onClick(root, '[data-lzcolor]', function (el) {
      engine.laserColor = el.dataset.lzcolor;
      try { localStorage.setItem(LASER_COLOR, engine.laserColor); } catch (e) {}
      renderOpts();
    });

    U.onClick(root, '[data-solidkind]', function (el) {
      engine.solidKind = el.dataset.solidkind;
      try { localStorage.setItem(SOLID_KIND, engine.solidKind); } catch (e) {}
      renderOpts();
    });

    U.onClick(root, '[data-linkkind]', function (el) {
      engine.setLinkKind(el.dataset.linkkind);
      renderOpts();
    });

    root.addEventListener('change', function (e) {
      var box = e.target.closest ? e.target.closest('[data-linkdash]') : null;
      if (!box) return;
      engine.setLinkDash(box.checked);
    });

    U.onClick(root, '[data-shape-group]', function (el) {
      cur.shapeGroup = +el.dataset.shapeGroup;
      renderOpts();
    });

    U.onClick(root, '[data-size-step]', function (el) { stepFont(+el.dataset.sizeStep); });

    // розмір можна й просто вписати
    root.addEventListener('input', function (e) {
      if (!e.target.matches('[data-size-val]')) return;
      var v = parseInt(e.target.value, 10);
      if (!v) return;
      engine.fontSize = U.clamp(v, 6, 800);
      U.$$('[data-size]', root).forEach(function (x) {
        x.classList.toggle('is-active', +x.dataset.size === engine.fontSize);
      });
      applyToSelection({ s: engine.fontSize }, 'x');
    });

    U.onClick(root, '[data-fill]', function () {
      engine.fillOn = !engine.fillOn;
      renderOpts();
    });

    U.onClick(root, '[data-smooth]', function () {
      setHand(engine, (handLevel() + 1) % HAND_LEVELS.length);
      try { localStorage.setItem(HAND_LEVEL, String(handLevel())); } catch (e) {}
      renderOpts();                          // рівень видно на самій кнопці — без повідомлення
    });

    U.onClick(root, '[data-even]', function () {
      engine.evenLines = !engine.evenLines;
      try { localStorage.setItem(EVEN_LINES, engine.evenLines ? '1' : '0'); } catch (e) {}
      renderOpts();
    });

    U.onClick(root, '[data-measures]', function () {
      engine.showMeasures = !engine.showMeasures;
      renderOpts();
      // якщо щось виділено — застосовуємо й до нього
      var sel = engine.selection.filter(function (i) { return i.t === 'g'; });
      if (sel.length) {
        engine.snapshot();
        sel.forEach(function (i) { i.m = engine.showMeasures ? 1 : 0; });
        engine.changed();
      }
    });

    U.onClick(root, '[data-flip]', function () {
      /* Виділені фігури перевертаємо одразу, інакше готуємо наступну. */
      var selF = engine.selection.filter(function (i) { return i.t === 'g'; });
      if (selF.length) {
        engine.snapshot();
        selF.forEach(function (i) { i.fx = i.fx ? 0 : 1; });
        engine.changed();                     // відзеркалене видно одразу — без повідомлення
        return;
      }
      engine.flipX = !engine.flipX;
      renderOpts();
    });

    U.onClick(root, '[data-labels]', function () {
      engine.showLabels = !engine.showLabels;
      renderOpts();
      var selL = engine.selection.filter(function (i) { return i.t === 'g'; });
      if (selL.length) {
        engine.snapshot();
        selL.forEach(function (i) { i.lb = engine.showLabels ? 1 : 0; });
        engine.changed();
      }
    });

    U.onClick(root, '[data-facts]', function (el) { factsModal(el.dataset.facts); });

    U.onClick(root, '[data-slide-index]', function (el) {
      var i = +el.dataset.slideIndex;
      /* Телефон: кнопкам правки слайда поруч зі стрічкою місця немає —
         дотик до вже відкритого слайда показує їх шторкою. */
      if (i === cur.index && compactBoard()) { slideSheet(); return; }
      selectSlide(i);
    });

    /* --- картинки --- */

    var fileInput = root.querySelector('[data-img-input]');
    fileInput.addEventListener('change', function () {
      var fs = Array.prototype.slice.call(fileInput.files || []);
      fileInput.value = '';
      if (fs.length) insertImageFiles(fs);
    });

    var camInput = root.querySelector('[data-cam-input]');
    camInput.addEventListener('change', function () {
      var fs = Array.prototype.slice.call(camInput.files || []);
      camInput.value = '';
      if (fs.length) insertImageFiles(fs);
    });

    var multiInput = root.querySelector('[data-multi-input]');
    multiInput.addEventListener('change', function () {
      var files = Array.prototype.slice.call(multiInput.files || []);
      multiInput.value = '';
      if (files.length) photosToSlidesDialog(files);
    });

    cur.pasteHandler = function (e) {
      if (!cur) return;
      var items = (e.clipboardData && e.clipboardData.items) || [], text = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
      // у буфері може бути кілька картинок — беремо всі
      var pasted = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) pasted.push(f);
        }
      }
      if (SheetMaker.take(e, pasted, text)) return;         // відкрите вікно «Аркуш» — вставка туди
      if (e.target && e.target.matches && e.target.matches('input, textarea')) return;
      if (pasted.length) { e.preventDefault(); pastePictures(pasted); return; }
      if (SheetMaker.paste(text, cur.engine.hasClipboard())) { e.preventDefault(); return; }
      // картинки в буфері немає — вставляємо скопійовані об'єкти дошки
      if (cur.engine.hasClipboard()) {
        e.preventDefault();
        cur.engine.pasteClipboard();           // вставлене одразу виділене — видно й так
      }
    };
    window.addEventListener('paste', cur.pasteHandler);

    var body = root.querySelector('.board-body');
    cur.dragOver = function (e) { e.preventDefault(); body.classList.add('is-dropping'); };
    cur.dragLeave = function (e) { if (e.target === body) body.classList.remove('is-dropping'); };
    cur.drop = function (e) {
      e.preventDefault();
      body.classList.remove('is-dropping');
      // усі перетягнуті файли, а не лише перший
      var fs = (e.dataTransfer && e.dataTransfer.files)
        ? Array.prototype.slice.call(e.dataTransfer.files) : [];
      if (!fs.length) return;
      // ставимо саме туди, куди відпустили файли
      var r = canvas.getBoundingClientRect();
      insertImageFiles(fs, { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    body.addEventListener('dragover', cur.dragOver);
    body.addEventListener('dragleave', cur.dragLeave);
    body.addEventListener('drop', cur.drop);

    window.addEventListener('keydown', onKey);
    cur.keyHandler = onKey;

    cur.beforeUnload = function () { flushSave(); };
    window.addEventListener('beforeunload', cur.beforeUnload);
    /* Телефон не попереджає, що застосунок закривають: beforeunload там не
       приходить, коли перемкнулись на інший застосунок, а потім система
       тихо вивантажує вкладку. Тож записуємо все, щойно дошку сховали, —
       і зміни для учня відправляємо зараз, не чекаючи паузи. */
    cur.onHide = function () {
      if (!cur || document.visibilityState !== 'hidden') return;
      flushSave();
      snapshot(false);
      if (cur.board.share && cur.republishTimer) {
        clearTimeout(cur.republishTimer);
        cur.republishTimer = null;
        resend();
      }
    };
    document.addEventListener('visibilitychange', cur.onHide);
    window.addEventListener('pagehide', cur.beforeUnload);

    pinchLock(true);
    hint(fingers()
      ? 'Двома пальцями — рух і масштаб'
      : 'Колесо — масштаб · пробіл або права кнопка — рух по полотну');
  };

  /* На дошці сторінка не масштабується: масштаб — справа полотна, а поле
     тексту на ньому буває дрібним (розмір самого тексту), і iPhone при
     дотику до нього збільшував би всю сторінку. Поза дошкою — як звичайно:
     сторінку можна збільшити пальцями. */
  var VIEWPORT = 'width=device-width, initial-scale=1, viewport-fit=cover';
  function pinchLock(on) {
    var m = document.querySelector('meta[name=viewport]');
    if (m) m.setAttribute('content', on ? VIEWPORT + ', maximum-scale=1' : VIEWPORT);
  }

  V.unmountBoard = function () {
    if (!cur) return;
    rememberIfMoved();        // номер міг змінитися й без вибору: відкат, зміна з іншого пристрою
    S.flushSlides();          // і одразу — для інших пристроїв
    pinchLock(false);
    flushSave();
    snapshot(true);           // підсумок уроку — в історію обов'язково
    if (cur.keyHandler) window.removeEventListener('keydown', cur.keyHandler);
    if (cur.beforeUnload) {
      window.removeEventListener('beforeunload', cur.beforeUnload);
      window.removeEventListener('pagehide', cur.beforeUnload);
    }
    if (cur.onHide) document.removeEventListener('visibilitychange', cur.onHide);
    if (cur.vvOff) { cur.vvOff(); cur.vvOff = null; }
    if (cur.pasteHandler) window.removeEventListener('paste', cur.pasteHandler);
    var body = document.querySelector('.board-body');
    if (body && cur.dragOver) {
      body.removeEventListener('dragover', cur.dragOver);
      body.removeEventListener('dragleave', cur.dragLeave);
      body.removeEventListener('drop', cur.drop);
    }
    if (cur.saveTimer) clearTimeout(cur.saveTimer);
    if (cur.thumbTimer) clearTimeout(cur.thumbTimer);
    if (cur.pullTimer) clearInterval(cur.pullTimer);
    if (cur.visitStop) { cur.visitStop(); cur.visitStop = null; }
    if (cur.savedOff) { cur.savedOff(); cur.savedOff = null; }
    if (cur.pres) { cur.pres.stop(); cur.pres = null; }     // «бувай» — до виходу з каналу
    if (cur.live) { cur.live.leave(); cur.live = null; }
    if (cur.own) { cur.own.leave(); cur.own = null; }

    /* Усе своє — в журнал, свіжий знімок — на сервер: з нього почнуть інший
       пристрій і сторінка учня. */
    if (window.BoardOps) {
      if (BoardOps.view && BoardOps.view.id === cur.lessonId) BoardOps.view = null;
      BoardOps.leave(cur.lessonId);
    }

    /* Виходимо з дошки — урок скінчився. Якщо на нього видано посилання,
       оновлюємо його негайно, не чекаючи хвилинної паузи: саме тепер
       учень і піде дивитися. */
    if (cur.republishTimer) { clearTimeout(cur.republishTimer); cur.republishTimer = null; }
    if (cur.board.share && window.Cloud && Cloud.available() && Cloud.signedIn()) resend();

    cur.engine.destroy();
    cur = null;
  };

  V.boardMountedFor = function () { return cur ? cur.visitId : null; };
  V.boardEngine = function () { return cur ? cur.engine : null; };
  /** Обʼєкт відкритої дошки — той, у якому зараз малюють. */
  V.boardCurrent = function () { return cur ? cur.board : null; };

  /**
   * Перечитати відкриту дошку після того, як дані оновилися з сервера.
   *
   * Потрібно тому, що синхронізація замінює всю базу цілком, і об'єкт дошки,
   * який тримає ця сторінка, після цього вказує на старі дані. Повне
   * перемальовування сторінки теж спрацювало б, але скинуло б масштаб і
   * повернуло на перший слайд — а саме так учень і дивиться урок.
   *
   * Повертає true, якщо дошку оновлено; false — якщо дошка не відкрита
   * або зараз не час її чіпати.
   */
  V.boardReload = function () {
    if (!cur) return false;

    // не влазимо посеред штриха чи перетягування — інакше лінія обірветься
    if (cur.engine.draft || cur.engine.band || cur.dirty) return false;

    var fresh = S.getBoard(cur.lessonId);
    if (!fresh || !fresh.slides || !fresh.slides.length) return false;

    cur.board = fresh;
    if (cur.index >= fresh.slides.length) cur.index = fresh.slides.length - 1;

    putSlide(true);                             // true — лишити масштаб і позицію
    renderRail();
    refreshEmpty();
    updateSlideName();
    return true;
  };

  /* ============================================================
     Збереження
     ============================================================ */

  function markDirty() {
    if (!cur) return;
    if (!cur.dirty) cur.dirtyAt = Date.now();
    cur.dirty = true;
    paintSaved();
    if (cur.saveTimer) clearTimeout(cur.saveTimer);
    // кожен штрих переносить запис — але не далі, ніж на 5 с від першої незаписаної зміни
    cur.saveTimer = setTimeout(saveWhenQuiet, Math.min(700, Math.max(0, cur.dirtyAt + 5000 - Date.now())));
    // на сервер — не чекаючи запису в браузер
    if (window.BoardSync && BoardSync.soon) BoardSync.soon(cur.lessonId);
  }

  /* Запис у браузер — у паузі між штрихами, а не посеред наступного: на
     списаній дошці це мілісекунди, і посеред лінії вони були помітні
     ривком. Але не довше за 5 с від першої незаписаної зміни — щоб
     безперервне письмо не лишало дошку незаписаною. */
  function saveWhenQuiet() {
    if (!cur) return;
    cur.saveTimer = null;
    if (engineBusy() && Date.now() - (cur.dirtyAt || 0) < 5000) {
      cur.saveTimer = setTimeout(saveWhenQuiet, 200);
      return;
    }
    flushSave();
  }

  /* ============================================================
     Де саме збережена дошка
     ============================================================

     Напис «Збережено» довго означав лише «записано в цей браузер». Якщо
     дошка не доїжджала на сервер — не було входу, зник інтернет, сервер
     відмовив — про це знала тільки консоль. Людина малювала далі й
     дізнавалася про втрату з іншого пристрою, коли вже пізно.

     Тепер напис говорить правду про обидва місця, а причину показує
     повідомленням — один раз на причину, щоб не сипати те саме на кожен
     штрих. */

  var SAVED_LOOK = {
    saved:  { cls: '',          ic: 'check', text: 'Збережено' },
    sending:{ cls: 'is-dirty',  ic: 'clock', text: 'Зберігається…' },
    queue:  { cls: 'is-dirty',  ic: 'clock', text: 'Надсилаю на сервер…' },
    local:  { cls: 'is-warn',   ic: 'alert', text: 'Лише на цьому пристрої' },
    fail:   { cls: 'is-fail',   ic: 'alert', text: 'Не доїхало на сервер' }
  };

  function savedState() {
    if (!cur) return { key: 'saved', note: '' };
    if (cur.dirty) return { key: 'sending', note: 'Записую зміни' };

    var st = (window.BoardSync && BoardSync.state)
      ? BoardSync.state(cur.lessonId) : { mode: 'idle' };

    if (st.mode === 'local') {
      return { key: 'local', note: st.why + '. Дошка є лише в цьому браузері: ' +
        'на іншому пристрої й в учня її не буде.' };
    }
    if (st.mode === 'fail') {
      return { key: 'fail', note: 'Сервер не прийняв дошку: ' + st.why +
        '. Намальоване тут ціле, спроба повториться сама.' };
    }
    if (st.mode === 'queue') return { key: 'queue', note: st.why || 'Чекає на відправку' };
    if (st.mode === 'sent') {
      return { key: 'saved', note: 'Записано тут і на сервері' +
        (st.at ? ' — ' + U.fmtDateTime(new Date(st.at).toISOString()) : '') + '.' };
    }
    return { key: 'saved', note: 'Записано в цьому браузері й на сервері.' };
  }

  /* Як у Miro: коли все працює, про збереження не видно нічого. Людина
     малює — і воно просто є. Напис зʼявляється лише тоді, коли справді
     щось не так і це триває: зник інтернет або сервер довго не приймає.
     Хвилинна затримка посеред уроку — не привід відволікати. */
  var QUIET_MS = 45000;

  function paintSaved() {
    var el = document.querySelector('[data-saved]');
    if (!el || !cur) return;
    var s2 = savedState();
    var trouble = s2.key === 'fail' || (s2.key === 'queue' && !navigator.onLine);

    if (!trouble) {
      cur.troubleSince = 0;
      el.hidden = true;
      return;
    }
    if (!cur.troubleSince) {
      cur.troubleSince = Date.now();
      // перевіримо ще раз, коли мине терпіння: може, саме минеться
      setTimeout(function () { if (cur) paintSaved(); }, QUIET_MS + 500);
    }
    if (Date.now() - cur.troubleSince < QUIET_MS) { el.hidden = true; return; }

    el.hidden = false;
    el.className = 'board-top__saved is-warn';
    el.innerHTML = icon('cloud', 15) + (navigator.onLine ? 'Сервер не відповідає' : 'Немає інтернету');
    el.title = 'Намальоване ціле й лежить тут. Щойно звʼязок повернеться, усе поїде саме.';
  }

  /* Якщо на урок уже видано посилання, воно має показувати те, що є зараз.
     Інакше учень бачить знімок того моменту, коли посилання створили —
     домалював слайд, а в нього досі старе. Покладатися на те, що репетитор
     не забуде натиснути «Оновити», не можна.

     Пауза коротка: оновлюється лише сам урок (кілька кілобайтів), картинки
     вже лежать на сервері й повторно не їдуть. Тому учень бачить написане
     майже одразу, як на другому пристрої репетитора. */
  var REPUBLISH_MS = 2500;
  var REPUBLISH_LAZY_MS = 20000;   // коли штрихи й так летять живим каналом

  /* Версія сторінки уроку.
     Опублікований урок — це знімок HTML на сервері, а не жива сторінка. Тому
     коли переглядач змінюється (нові інструменти, інша нумерація), уже
     опубліковані уроки лишаються старими, скільки б учень не оновлював
     браузер. Це число підіймається разом із переглядачем, і за ним видно,
     які уроки треба перевидати.

     Підіймати щоразу, коли міняється VIEWER_SCRIPT або розмітка переглядача. */
  var VIEWER_VERSION = 9;

  /* Сторінка учня опублікована цією версією переглядача — і на цьому
     сервері. Після переїзду (08.12.26) новий сервер старих сторінок не
     має: учень за старим посиланням бачив «не знайдено», доки репетитор
     не змінить щось на дошці. Тепер відкриття дошки перевидає її туди. */
  function published(board) {
    var sh = board && board.share;
    return !!(sh && sh.v === VIEWER_VERSION && sh.srv === server());
  }
  /* Посилання відкривається: сторінка є на цьому сервері, хай і давньої
     збірки. Лише таке й можна давати учневі (огляд v274: давали посилання
     на сторінку, що так і не доїхала, — учень бачив «урок недоступний»). */
  function landed(share) { return !!(share && share.v && share.srv === server()); }
  function markPublished(share) {
    share.v = VIEWER_VERSION;
    share.srv = server();
  }
  function server() { return window.Cloud && Cloud.base ? Cloud.base() : ''; }

  /* Дошка уроку зараз: та, в якій малюють, або з бази. Після відправки —
     лише так, а не взята до неї: поки сторінка їхала, базу могли
     перечитати, і той обʼєкт уже нічий. */
  function boardOf(id) { return cur && cur.lessonId === id ? cur.board : S.getBoard(id); }

  /* Посилання дошки змінилось — записати, але без S.saveBoard: це не правка
     дошки. Інакше давній урок, дісланий фоном, ставав би в учня останньою
     дошкою, і її відкривали б нові уроки. */
  function saveLink(id) {
    S.touchBoards(id);
    S.saveBoards();
    if (window.BoardSync) BoardSync.mark(id);
  }

  /**
   * Надіслати урок учневі — з відкритої дошки, при виході з неї, фоном і з
   * панелі «Чи все ціле». Одна на всіх: поки сторінка їде, репетитор може
   * вийти з дошки чи відкрити дошку іншого учня, тож усе, що записуємо
   * після відправки, — про цей урок, а не про відкритий.
   */
  function sendLesson(board, share) {
    var id = board.lessonId;
    var l = S.boardLesson(id), st = l ? S.get('students', l.studentId) : null, hw = l ? homeworkSig(l) : '';
    return publishLesson(board, l, st, share.token).then(function (url) {
      var b = boardOf(id);
      // відкликали, поки сторінка їхала: вона дійшла останньою й знову відкривалась би
      if (!b || !b.share || b.share.token !== share.token) return Cloud.revokeShare(share.token);
      publogSet(id, true, '', hw);
      if (!published(b)) { markPublished(b.share); saveLink(id); }
      if (cur && cur.lessonId === id) {
        cur.republishedAt = Date.now();
        if (cur.live) cur.live.send('republished', {});   // сторінка учня підхопить нове одразу, не чекаючи свого опитування
      }
      return url;
    }, function (e) {
      /* Не лише в консоль: застрягле видно в «Чи все ціле», інакше репетитор
         упевнений, що учень бачить свіже, хоча в того старий знімок. */
      publogSet(id, false, e && e.message ? e.message : 'немає звʼязку');
      console.warn('Не вдалося оновити урок для учня:', e && e.message);
      if (cur && cur.lessonId === id) cur.structural = true;   // спробуємо ще раз терміново
      throw e;
    });
  }

  /** Відкрита дошка → учневі. Невдачу вже записано (sendLesson), далі її досилає V.resendStale. */
  function resend() {
    cur.structural = false;
    sendLesson(cur.board, cur.board.share).catch(function () {});
  }

  /* Стан копії учня на дошці не показується: написи «учень бачить це» і
     «учень бачить старе» на кожен штрих лише відволікали. Оновлення
     повторюється само, а застрягле записується (publogSet) і видно в
     «Чи все ціле». */
  function scheduleRepublish() {
    if (!cur || !cur.board.share) return;

    /* Раніше тут був мовчазний вихід. Через це напис лишався зеленим —
       програма запевняла, що учень бачить свіже, хоча нічого не
       відправлялося взагалі. */
    if (!(window.Cloud && Cloud.available())) {
      publogSet(cur.lessonId, false, 'синхронізацію не налаштовано');
      return;
    }
    if (!Cloud.signedIn()) {
      publogSet(cur.lessonId, false, 'сесія скінчилася');
      return;
    }
    /* Коли живий канал працює, звичайні штрихи учень уже бачить миттєво —
       перевидавати для них усю сторінку нема чого. Сторінка потрібна лише
       для того, чого каналом не передати: нового слайда, картинки, — і для
       того, хто відкриє урок пізніше. Тому перевидаємо одразу лише при
       таких змінах, а в решті випадків — рідко, коли все вщухне. */
    var urgent = !(window.Live && Live.connected()) || cur.structural;
    var pause = urgent ? REPUBLISH_MS : REPUBLISH_LAZY_MS;

    if (cur.republishTimer) {
      if (!urgent || cur.republishUrgent) return;   // одне заплановане перевидання за раз
      clearTimeout(cur.republishTimer);             // термінове випереджає ліниве
      cur.republishTimer = null;
    }

    var wait = Math.max(0, pause - (Date.now() - (cur.republishedAt || 0)));
    cur.republishUrgent = urgent;
    cur.republishTimer = setTimeout(function () {
      cur.republishTimer = null;
      if (cur.board.share) resend();
    }, wait);
  }

  /* ============================================================
     Живий канал уроку
     ============================================================

     Дошка з виданим посиланням тримає постійне зʼєднання з каналом уроку.
     Туди миттєво летить кожна зміна репетитора, а звідти приходить сигнал,
     що учень щось написав чи надіслав фото. Сам сигнал нічого не вписує в
     дошку — за ним ми одразу забираємо внесок із бази, як і раніше, лише
     без трисекундного очікування. */

  /* Свій канал дошки — між вашими ж пристроями, для будь-якого уроку, а не
     лише надісланого учневі. У ньому немає вмісту дошки, лише «на сервері
     нове, до номера N»: пристрій, який це чує, одразу забирає зміни з бази
     своїм входом. Тож чужий, навіть знаючи назву каналу, нічого не
     прочитає — і нічого не впише. */
  function joinOwn() {
    if (!cur || cur.own || !window.Live || !(window.Cloud && Cloud.userId && Cloud.userId())) return;
    var lessonId = cur.lessonId;
    cur.own = Live.join('own-' + Cloud.userId() + '-' + lessonId, function (event, data) {
      if (!cur || cur.lessonId !== lessonId || event !== 'saved') return;
      var seen = window.BoardOps && BoardOps.seenAt ? BoardOps.seenAt(lessonId) : 0;
      if (!data || !data.upto || data.upto > seen) pullOps();
    });
  }

  function pullSoon() {
    pullOps();
    // сигнал міг прийти раніше, ніж запис став видимий у базі, — ще раз трохи згодом
    setTimeout(pullOps, 800);
  }

  /* Канал уроку прив'язаний до коду посилання: посилання відкликали чи
     видали нове — старий канал покидаємо, інакше курсор і «я тут» далі
     їхали б туди, де сидить учень зі скасованим посиланням. */
  function leaveLive() {
    if (!cur) return;
    if (cur.pres) { cur.pres.stop(); cur.pres = null; }
    if (cur.live) { cur.live.leave(); cur.live = null; }
    cur.liveToken = null;
    paintPeer();
  }

  /** Показати учневі одразу, живим каналом уроку. З прихованого слайда нікуди не їде: учень його не бачить. */
  function showStudent(event, m) {
    var s = cur && cur.live && cur.board.slides[cur.index];
    if (!s || s.hidden || s.id !== m.sl) return false;
    cur.live.send(event, m, true);
    return true;
  }

  function joinLive() {
    joinOwn();
    if (!cur || !window.Live) return;
    var token = cur.board.share && cur.board.share.token;
    if (cur.live && cur.liveToken === token) return;
    if (cur.live) leaveLive();
    if (!token) return;
    var lessonId = cur.lessonId;

    cur.liveToken = token;
    cur.live = Live.join(token, function (event, data) {
      if (!cur || cur.lessonId !== lessonId) return;
      if (cur.pres && cur.pres.message(event, data)) return;     // курсор і «я тут» учня
      if (event === 'ink' || event === 'hw') pullContributions();
      // хтось (учень чи інший пристрій) записав дії в журнал — забираємо одразу
      if (event === 'ops') pullSoon();
      if (event === 'saved') pullOps();
      // сторінці учня бракує нового слайда чи картинки — перевидаємо негайно
      if (event === 'need') {
        cur.structural = true;
        cur.republishedAt = 0;
        scheduleRepublish();
      }
    }, function () {
      if (cur && cur.lessonId === lessonId && cur.pres) cur.pres.joined();
    });
    startPresence();
  }

  /* ---------- Учень на дошці: його курсор і де він, як у Miro ----------
     Рушій малює курсор учня поверх дошки; тут — канал і позначки: значок
     учня в шапці (натиснули — дошка переходить туди, де він) і крапка на
     мініатюрі слайда, де він зараз. В один бік: учень ні курсора
     репетитора, ні його слайда не бачить — кабінет каже лише «я тут»,
     щоб сторінка учня знала, що курсор є кому показувати. */
  var PEER_COLOR = '#E5484D';

  function startPresence() {
    if (!cur || cur.pres || !cur.live || !window.Board || !Board.presence) return;
    var live = cur.live;
    cur.pres = Board.presence(cur.engine, {
      me: 'tutor', other: 'student', color: PEER_COLOR, mine: false,
      send: function (ev, d, now) { live.send(ev, d, now); },
      name: peerName,
      onPeer: paintPeer
    });
  }

  /** Урок, з якого відкрили дошку (у власної справи — null). */
  function lessonHere() { return cur && S.get('lessons', cur.visitId); }

  function peerStudent() {
    var l = lessonHere();
    return l && l.studentId ? S.get('students', l.studentId) : null;
  }

  /** Ім'я учня на курсорі — лише ім'я, без прізвища. */
  function peerName() {
    var st = peerStudent();
    var n = st && st.name ? String(st.name).trim().split(/\s+/)[0] : '';
    return n || 'Учень';
  }

  function slideIndexById(id) {
    if (!cur || !id) return -1;
    for (var i = 0; i < cur.board.slides.length; i++) if (cur.board.slides[i].id === id) return i;
    return -1;
  }

  /** «слайд 3» або «ДЗ 2» — як підписано в стрічці слайдів. */
  function slidePlace(i) {
    var kind = S.slideKind(cur.board.slides[i]);
    var n = railIndexes(kind).indexOf(i) + 1;
    return (kind === 'hw' ? 'ДЗ ' : 'слайд ') + n;
  }

  function paintPeer() {
    if (!cur) return;
    var info = cur.pres ? cur.pres.peer() : null;
    var sl = info && info.sl ? info.sl : null;
    if ((cur.peerSl || null) !== sl) { cur.peerSl = sl; paintPeerMark(); }
    var b = document.querySelector('[data-peer]');
    if (!b) return;
    if (!info) { b.hidden = true; return; }
    var i = slideIndexById(sl);
    var away = i >= 0 && i !== cur.index;
    var name = peerName();
    var label = name + (away ? ' · ' + slidePlace(i) : '');
    if (b._label !== label) {
      b._label = label;
      b.innerHTML = '<span class="board-peer__dot">' + U.esc(name.charAt(0).toUpperCase()) + '</span>' +
        '<span class="board-peer__txt">' + U.esc(label) + '</span>';
    }
    b.classList.toggle('is-away', away);
    // слайда учня тут ще немає (щойно доданий на іншому пристрої) — просто «на дошці»
    b.title = i < 0 ? name + ' зараз на дошці'
      : away ? name + ' зараз на іншому слайді — перейти туди' : name + ' на цьому слайді — показати, де';
    b.hidden = false;
  }

  /* Крапку учня переставляємо в готовій стрічці, а не перебудовуємо її:
     учень перейшов на інший слайд, поки ми пишемо, — і перебудова з
     мініатюрами посеред штриха смикнула б перо. renderRail малює ту саму
     крапку сам (slideCardHtml), тож одне одному вони не суперечать. */
  function paintPeerMark() {
    U.$$('.board-rail .slide-card__peer').forEach(function (e) { e.remove(); });
    var i = slideIndexById(cur.peerSl);
    var card = i >= 0 && document.querySelector('.board-rail .slide-card[data-slide-index="' + i + '"]');
    if (card) {
      card.insertAdjacentHTML('beforeend', '<span class="slide-card__peer" title="Тут зараз учень">' +
        U.esc(peerName().charAt(0).toUpperCase()) + '</span>');
    }
  }

  /** До учня: його слайд і його курсор посередині екрана. */
  function goToPeer() {
    var info = cur && cur.pres ? cur.pres.peer() : null;
    if (!info) return;
    var i = slideIndexById(info.sl);
    if (i < 0) return;                    // його слайда тут немає — і вести нікуди
    if (i !== cur.index) selectSlide(i);
    if (isFinite(info.x) && isFinite(info.y)) cur.engine.lookAt(info.x, info.y);
  }

  if (window.BoardOps) {
    BoardOps.onSaved = function (boardId, upto) {
      if (!cur || cur.lessonId !== boardId) return;
      if (cur.own) cur.own.send('saved', { upto: upto });
      if (cur.live) cur.live.send('saved', { upto: upto });
    };

    BoardOps.onDiff = function (boardId, ops) {
      if (!cur || cur.lessonId !== boardId) return;
      var structural = ops.some(function (op) {
        return op.t === 's+' || op.t === 's-' ||
          ((op.t === 'i+' || op.t === 'i~') && op.it && op.it.t === 'i');
      });
      if (structural) cur.structural = true;
      if (!cur.live) return;

      /* Прихований слайд учневі не показується ніде — і в каналі теж.
         Сама зміна видимості їде: учень має прибрати слайд чи попросити його. */
      var hidden = {};
      cur.board.slides.forEach(function (s) { if (s.hidden) hidden[s.id] = 1; });
      var shown = ops.filter(function (op) {
        if (op.t === 's+') return !(op.sl && op.sl.hidden);
        if (op.t === 's~') return true;
        return !(op.s && hidden[op.s]);
      });
      if (shown.length) cur.live.send('ops', { ops: shown });
    };
  }

  /* Забираємо написане учнем і вливаємо в дошку.

     Внески лежать в окремій таблиці саме тому, що база репетитора їде на
     сервер одним документом цілком: якби записи учня були в тому ж документі,
     наступне збереження репетитора просто затерло б їх. */
  var PULL_MS = 3000;

  function mergeContributions(rows) {
    // повертаємо ту саму форму, що й у звичайному разі: інакше виклик
    // res.ids нижче падав, і внески ніколи не позначалися опрацьованими
    if (!cur || !rows || !rows.length) return { changed: false, ids: [] };
    // написане учнем — не своя дія: «крок назад» його не прибиратиме
    if (cur.engine.sealHistory) cur.engine.sealHistory();
    var changed = false;
    var ids = [];
    var pics = [];   // картинки від учня — їх треба забрати до себе

    rows.forEach(function (row) {
      /* Раніше id додавався тут — до будь-якої обробки. Через це внесок,
         який не вдалося застосувати, все одно позначався прийнятим і більше
         ніколи не читався. Тепер id потрапляє в список лише наприкінці, і
         лише якщо все справді лягло на місце. */
      var ok = true;
      var msgs;
      try { msgs = JSON.parse(row.payload); } catch (e) { return; }
      if (!Array.isArray(msgs)) msgs = [msgs];

      msgs.forEach(function (m) {
        if (m.mathhub === 'ink' && m.item) {
          /* Спершу за id слайда: приховані слайди не публікуються, тому
             номер у учня свій, і за ним запис ліг би не туди. Номер лишаємо
             запасним — для сторінок, опублікованих до цієї зміни. */
          var s = null;
          if (m.sid) {
            s = cur.board.slides.filter(function (x) { return x.id === m.sid; })[0] || null;
          }
          if (!s && m.sid == null) s = cur.board.slides[m.slide];
          // слайда немає — можливо, дошка тут ще стара; спробуємо наступного разу
          if (!s) { ok = false; return; }
          if (!s.items) s.items = [];
          // позначаємо чиє це — щоб на дошці було видно, що писав учень
          var it = m.item;
          it.by = 'student';
          // коли учень надіслав — для підпису «Учень · 14:32» (Board.pubInfo)
          if (!it.pubAt && row.created_at) it.pubAt = Date.parse(row.created_at) || undefined;

          /* Якщо запис уже на дошці, далі працюємо саме з ним, а не з
             копією з повідомлення. Інакше при повторній спробі адресу
             прибрало б із копії, а на дошці вона висіла б вічно. */
          var was = s.items.filter(function (x) { return x.id === it.id; })[0];
          if (was) {
            it = was;
          } else {
            s.items.push(it);
            changed = true;
          }

          /* Учень міг вставити фото чи скріншот. Файлу в нас ще немає — у
             повідомленні лише адреса, і вона єдиний шлях до нього. Поки
             файл не ляже у сховище, стерти адресу означає втратити фото
             назавжди. Приберемо її тоді, коли файл справді доїде. */
          if (it.t === 'i' && it.src) pics.push({ key: it.k, url: it.src, item: it });
        } else if (m.mathhub === 'ink-undo' && m.id) {
          cur.board.slides.forEach(function (s) {
            if (!s.items) return;
            var before = s.items.length;
            s.items = s.items.filter(function (x) { return x.id !== m.id; });
            if (s.items.length !== before) changed = true;
          });
        }
      });
      if (ok) ids.push(row.id);
    });

    /* Файли чекаємо, а не відпускаємо у фон. Раніше внесок позначався
       прийнятим одразу, а завантаження йшло слідом: одна невдала спроба —
       і фото не лишалося ніде, бо адресу вже стерто, а внесок більше не
       читався. Тепер «прийнято» настає лише після того, як файл ліг у
       сховище. */
    if (!pics.length || !window.ImgStore || !window.ImgStore.available()) {
      return Promise.resolve({ changed: changed, ids: ids });
    }

    return Promise.all(pics.map(function (p) {
      if (!p.key || !p.url) return null;
      return window.ImgStore.get(p.key).then(function (have) {
        if (have) { delete p.item.src; return null; }        // уже забрали раніше
        return fetch(p.url).then(function (res) {
          if (!res.ok) throw new Error('http ' + res.status);
          return res.blob();
        }).then(function (blob) {
          return window.ImgStore.put(p.key, blob);
        }).then(function () {
          delete p.item.src;                                 // тепер адреса не потрібна
        });
      }).catch(function (e) {
        console.warn('Картинка від учня не забралася:', e && e.message);
        p.failed = true;
      });
    })).then(function () {
      if (cur) {
        cur.engine.ensureImages();
        cur.engine.render();
        markDirty();
      }
      /* Хоч одне фото не доїхало — увесь внесок лишається неприйнятим і
         буде спробуваний ще раз. Повторна спроба нічого не зіпсує: усе, що
         вже лягло, пропускається. */
      if (pics.some(function (p) { return p.failed; })) ids = [];
      return { changed: changed, ids: ids };
    });
  }

  /**
   * Фото розв'язань від учня. Забираємо файл до себе й кладемо в те саме
   * сховище картинок, що й решту — тоді вони поводяться як звичайні фото
   * завдання: видно в програмі, їдуть у резервну копію й синхронізуються.
   */
  function mergeHomework(rows) {
    var jobs = [];
    var touched = 0;
    var failed = {};        // внески, які не вдалося прийняти повністю

    rows.forEach(function (row) {
      var m;
      try { m = JSON.parse(row.payload); } catch (e) { failed[row.id] = 1; return; }
      if (!m || !m.hw || !m.photos) { failed[row.id] = 1; return; }

      var hw = S.get('homeworks', m.hw);
      /* Завдання ще немає — найімовірніше, воно просто не доїхало з іншого
         пристрою. Це не привід викидати фото: лишаємо внесок неприйнятим,
         і він застосується, щойно завдання з'явиться. */
      if (!hw) { failed[row.id] = 1; return; }
      /* Розвʼязання учня лежать ОКРЕМО від фото завдання. Раніше вони падали
         в один список, і відрізнити «що я задав» від «що учень надіслав»
         було неможливо — на вигляд просто набір картинок. */
      if (!hw.solutions) hw.solutions = [];
      var has = function (k) {
        return hw.solutions.some(function (s) { return s.key === k; });
      };

      m.photos.forEach(function (p) {
        if (!p || !p.key || !p.url) return;
        if (has(p.key)) return;                          // уже забрали
        jobs.push(
          fetch(p.url).then(function (res) {
            if (!res.ok) throw new Error('http ' + res.status);
            return res.blob();
          }).then(function (blob) {
            return window.ImgStore.put(p.key, blob);
          }).then(function () {
            if (has(p.key)) return;
            hw.solutions.push({ key: p.key, at: row.created_at || new Date().toISOString() });
            // надіслав — отже здано; репетитор одразу бачить це в списку
            if (hw.status === 'assigned') hw.status = 'submitted';
            touched++;
          }).catch(function (e) {
            console.warn('Фото від учня не забралося:', e && e.message);
            failed[row.id] = 1;
          })
        );
      });
    });

    return Promise.all(jobs).then(function () {
      return {
        n: touched,
        ids: rows.filter(function (r) { return !failed[r.id]; })
                 .map(function (r) { return r.id; })
      };
    });
  }

  /**
   * Забрати дії, зроблені деінде, і показати їх тут.
   *
   * Не влазимо посеред штриха чи рамки виділення: інакше лінія обірветься
   * просто під рукою. Дії нікуди не подінуться — заберемо їх наступного
   * разу, за три секунди.
   */
  function pullOps() {
    if (!cur || !window.BoardOps) return;
    BoardOps.pull(cur.lessonId, cur.board);     // перемалює сам, через refreshFromSync
  }

  /** Рука зараз на дошці: штрих, рамка, перетягування чи набір тексту. */
  function engineBusy() {
    if (!cur) return false;
    var e = cur.engine;
    if (e.draft || e.band) return true;
    if (e._pointers && Object.keys(e._pointers).length) return true;
    return !!document.querySelector('.board-text-input');
  }

  /**
   * Дошка отримала зміни з журналу — показати їх, не збиваючи роботи.
   * Той самий слайд лишається перед очима, навіть якщо деінде додали
   * слайди перед ним.
   */
  function refreshFromSync() {
    if (!cur) return;
    if (engineBusy()) { setTimeout(refreshFromSync, 300); return; }
    var shown = cur.engine.slide;
    var at = shown ? cur.board.slides.indexOf(shown) : -1;
    if (at < 0 && shown) {
      cur.board.slides.forEach(function (s, i) { if (s.id === shown.id) at = i; });
    }
    cur.index = at >= 0 ? at : Math.min(cur.index, cur.board.slides.length - 1);
    if (cur.index < 0) cur.index = 0;
    putSlide(true);
    renderRail();
    refreshEmpty();
    updateSlideName();
    updateHwCount();
    // виділення лишилось (за номерами) — панель і кнопки кроку мають це знати
    updateSelBar();
    refreshUndo();
    stLogSoon();
    // учень міг покласти на живу дошку фото — забираємо файл собі
    healStudentImages();
  }

  /**
   * Доносимо фото учня, які колись не доїхали.
   *
   * Тепер адреса лишається на обʼєкті, доки файл не ляже у сховище. Отже,
   * кожне відкриття дошки — ще одна спроба. Було офлайн, впав інтернет,
   * закінчилося місце — фото зʼявиться саме, без жодних дій і без питань
   * до людини.
   */
  function healStudentImages() {
    if (!cur || !window.ImgStore || !ImgStore.available()) return;

    var need = [];
    (cur.board.slides || []).forEach(function (sl) {
      (sl.items || []).forEach(function (it) {
        if (it && it.t === 'i' && it.src && it.k) need.push(it);
      });
    });
    if (!need.length) return;

    Promise.all(need.map(function (it) {
      return ImgStore.get(it.k).then(function (have) {
        if (have) { delete it.src; return true; }
        return fetch(it.src).then(function (r) {
          if (!r.ok) throw new Error('http ' + r.status);
          return r.blob();
        }).then(function (b) {
          return ImgStore.put(it.k, b);
        }).then(function () { delete it.src; return true; });
      }).catch(function () { return false; });
    })).then(function (res) {
      var got = res.filter(Boolean).length;
      if (!got || !cur) return;
      cur.engine.ensureImages();
      cur.engine.render();
      markDirty();
      flushSave();
      // фото просто зʼявляється на дошці — без повідомлення посеред уроку
    });
  }

  function pullContributions() {
    if (!cur || !cur.board.share) return;
    if (!(window.Cloud && Cloud.available() && Cloud.signedIn())) return;
    var lessonId = cur.lessonId;

    window.Cloud.shareContributions(cur.board.share.token).then(function (rows) {
      if (!cur || cur.lessonId !== lessonId || !rows || !rows.length) return;
      /* Рука на дошці — чекаємо: перечитування слайда обірвало б лінію,
         яку саме ведуть. Внески не позначені прийнятими, тож прийдуть із
         наступною перевіркою, за кілька секунд. */
      if (engineBusy()) return;

      var ink = rows.filter(function (r) { return r.kind === 'ink'; });
      var hw  = rows.filter(function (r) { return r.kind === 'homework'; });

      return mergeContributions(ink).then(function (res) {
        if (res.changed && cur) {
          markDirty();
          flushSave();
          /* Перечитати слайд — через refreshFromSync: він чекає, поки рука
             не на дошці. Поки вантажилось фото учня, репетитор міг почати
             лінію, і пряме перечитування обірвало б її. Без повідомлення:
             написане учнем і так видно, а урок має бути тихим. */
          refreshFromSync();
        }

        return mergeHomework(hw).then(function (h) {
          if (h.n) {
            S.save();
            updateHwCount();                     // лічильник на кнопці «ДЗ» — без повідомлення
          }

          /* Позначаємо прийнятими лише те, що справді прийнято. Решта
             лишається на сервері й буде спробувана знову — краще зайва
             спроба, ніж зникле фото. */
          var ids = res.ids.concat(h.ids);
          var stuck = (ink.length + hw.length) - ids.length;
          if (stuck > 0) {
            console.warn('Внесків учня не прийнято:', stuck, '— спробуємо ще раз');
          }
          if (ids.length) window.Cloud.markContributionsMerged(ids);
        });
      });
    }).catch(function (e) {
      // без цього будь-яка помилка тут гинула тихо — саме так і сховалася
      // помилка з невідміченими внесками
      console.warn('Не вдалося забрати те, що надіслав учень:', e && e.message);
    });
  }

  /* ---- Історія дошки -----------------------------------------------------

     Знімок лягає в браузер поруч із самою дошкою й ні від чого не залежить:
     ні від мережі, ні від входу в акаунт. Це остання лінія — коли зникло
     просто так, повернути можна самому й одразу, не чекаючи нічиєї допомоги.

     Не частіше ніж раз на хвилину: інакше сорок місць в історії з'їв би
     один урок, і в ній не лишилося б нічого, крім останніх п'яти хвилин. */
  var SNAP_MS = 60000;

  /* ---- Журнал відправлень учню -------------------------------------------

     Позначку «востаннє дійшло» не можна тримати в самій дошці: її запис
     рахувався б зміною дошки й тягнув би наступне відправлення, а те —
     наступну позначку, і так по колу. Тому журнал лежить окремо, у цьому
     браузері, і потрібен рівно для одного — щоб у Налаштуваннях було видно,
     чи бачить учень свіже, не відкриваючи кожен урок. */
  var PUBLOG = 'vektor.publog.v1';

  function publogAll() {
    try { return JSON.parse(localStorage.getItem(PUBLOG) || '{}'); } catch (e) { return {}; }
  }

  function publogSet(lessonId, ok, err, hw) {
    if (!lessonId) return;
    var m = publogAll();
    m[lessonId] = { at: new Date().toISOString(), ok: ok ? 1 : 0, err: err || '' };
    if (ok && hw !== undefined) m[lessonId].hw = hw;
    try { localStorage.setItem(PUBLOG, JSON.stringify(m)); } catch (e) {}
  }

  /** Повертає обіцянку: знімок уже в сховищі. Потрібно тим, хто одразу читає список. */
  function snapshot(force) {
    if (!cur || !window.BoardHistory || !BoardHistory.available()) return Promise.resolve(false);
    var now = Date.now();
    if (!force && cur.snapAt && now - cur.snapAt < SNAP_MS) return Promise.resolve(false);
    cur.snapAt = now;
    return BoardHistory.save(cur.lessonId, cur.board);
  }

  /** Список збережених версій із можливістю повернутись до будь-якої. */
  function historyDialog() {
    if (!cur) return;
    if (!window.BoardHistory || !BoardHistory.available()) {
      U.toast('Цей браузер не вміє зберігати історію дошки', 'err');
      return;
    }

    flushSave();
    /* Спершу записуємо те, що зараз на екрані, і лише потім читаємо список.
       Інакше читання встигало б раніше за запис — і власна щойно збережена
       версія у списку не з'являлась. */
    var boardKey = cur.lessonId;
    var ready = snapshot(true);

    C.modal({
      title: 'Історія дошки',
      sub: 'Версії зберігаються у цьому браузері',
      wide: true,
      body:
        '<p style="line-height:1.65;color:var(--ink-2);margin:4px 0 14px">' +
        'Знімок робиться при відкритті дошки, далі — не частіше ніж раз на хвилину, ' +
        'і обов’язково при виході. Зберігаються останні 40 версій кожної дошки. ' +
        'Перед поверненням поточний стан теж записується, тож відкат можна відкотити.</p>' +
        '<div data-hist class="muted" style="padding:8px 0">Читаю історію…</div>' +
        '<div style="height:1px;background:var(--line);margin:18px 0 14px"></div>' +
        '<p style="line-height:1.65;color:var(--ink-2);margin:0 0 10px">' +
        '<b>Слайд зник, а в історії його немає?</b><br>' +
        'На сервері є журнал: він тільки дописується й памʼятає кожен слайд, ' +
        'який колись існував на цій дошці. Пошук нічого не змінює — він лише ' +
        'показує, чого зараз бракує.</p>' +
        '<button class="btn btn--ghost btn--sm" data-act-find>Пошукати втрачені слайди</button>' +
        '<div data-lost style="margin-top:12px"></div>' +
        '<div style="height:1px;background:var(--line);margin:18px 0 14px"></div>' +
        '<p style="line-height:1.65;color:var(--ink-2);margin:0 0 10px">' +
        '<b>Слайда немає ніде, а фото на ньому були?</b><br>' +
        'Картинки лежать у сховищі окремо від дошок, і їх не видаляє ніщо — ' +
        'навіть коли слайд зник. Тут показані ті, на які зараз не посилається ' +
        'жоден слайд, домашнє чи матеріал.</p>' +
        '<button class="btn btn--ghost btn--sm" data-act-orphans>Пошукати загублені картинки</button>' +
        '<div data-orphans style="margin-top:12px"></div>' +
        (cur.board.share && cur.board.share.token
          ? '<div style="height:1px;background:var(--line);margin:18px 0 14px"></div>' +
            '<p style="line-height:1.65;color:var(--ink-2);margin:0 0 10px">' +
            '<b>Урок надіслано учневі.</b><br>' +
            'Його сторінка — окрема повна копія слайдів на сервері. Якщо слайд зник, ' +
            'а публікація після того не встигла оновитись, він там ще лежить.</p>' +
            '<button class="btn btn--ghost btn--sm" data-act-share>Подивитись у сторінці учня</button>' +
            '<div data-fromshare style="margin-top:12px"></div>'
          : ''),
      buttons: [{ label: 'Закрити', kind: 'btn--ghost', act: 'cancel' }],
      onMount: function (wrap, close) {
        var box = wrap.querySelector('[data-hist]');

        ready.then(function () { return BoardHistory.list(boardKey); }).then(function (rows) {
          if (!rows.length) {
            box.className = '';
            box.innerHTML = C.empty('clock', 'Версій поки немає',
              'Перша з’явиться, щойно ви щось намалюєте.');
            return;
          }

          box.className = '';
          box.innerHTML = '<div class="list">' + rows.map(function (r, i) {
            return '<div class="list__item">' +
              '<div style="flex:1;min-width:0">' +
              '<div class="truncate"><b>' + U.esc(U.fmtDateTime(r.at)) + '</b>' +
              (i === 0 ? ' ' + C.badge('зараз', 'badge--green') : '') + '</div>' +
              '<div class="muted" style="font-size:12px">' +
              U.pl(r.slides, 'слайд', 'слайди', 'слайдів') + ' · ' +
              U.pl(r.items, 'об’єкт', 'об’єкти', 'об’єктів') +
              (r.images ? ' · ' + U.pl(r.images, 'картинка', 'картинки', 'картинок') : '') +
              '</div></div>' +
              (i === 0 ? '' :
                '<button class="btn btn--ghost btn--sm" data-restore="' + r.id + '">' +
                'Повернути</button>') +
              '</div>';
          }).join('') + '</div>';

          U.$$('[data-restore]', box).forEach(function (btn) {
            btn.addEventListener('click', function () {
              var id = Number(btn.getAttribute('data-restore'));
              btn.disabled = true;
              BoardHistory.get(id).then(function (snap) {
                if (!snap || !snap.slides || !snap.slides.length) {
                  U.toast('Цю версію не вдалося прочитати', 'err');
                  btn.disabled = false;
                  return;
                }
                restoreVersion(snap);
                close();
              });
            });
          });
        });

        mountLostSlides(wrap, boardKey);
        mountLostImages(wrap);
        mountFromShare(wrap);
      }
    });
  }

  /**
   * Дістати слайд зі сторінки, надісланої учневі.
   *
   * Ще одна копія, незалежна і від історії в браузері, і від журналу: те, що
   * поїхало до учня, лежить на сервері окремим документом.
   *
   * Картинки там уже мають власні адреси, тож повертаємо не лише слайд, а й
   * самі файли — інакше повернувся б слайд із порожніми рамками.
   */
  function mountFromShare(wrap) {
    var btn = wrap.querySelector('[data-act-share]');
    var box = wrap.querySelector('[data-fromshare]');
    if (!btn || !box) return;

    btn.addEventListener('click', function () {
      var token = cur && cur.board.share && cur.board.share.token;
      if (!token || !window.Cloud || !Cloud.shareData) {
        box.innerHTML = '<div class="muted">Посилання для учня не знайдено.</div>';
        return;
      }
      btn.disabled = true;
      box.innerHTML = '<div class="muted">Читаю сторінку учня…</div>';

      Cloud.shareData(token).then(function (row) {
        btn.disabled = false;
        var data = row && parseViewerData(row.data);
        if (!data || !data.slides) {
          box.innerHTML = '<div class="muted">Сторінку не прочитано. ' +
            'Потрібні інтернет і вхід у синхронізацію.</div>';
          return;
        }

        var have = {};
        (cur.board.slides || []).forEach(function (s) { if (s && s.id) have[s.id] = 1; });
        var lost = data.slides.filter(function (s) {
          return s && s.id && !have[s.id] && (s.items || []).length;
        });

        var коли = row.updated_at ? U.fmtDateTime(row.updated_at) : '';
        if (!lost.length) {
          box.innerHTML = '<div class="muted">У сторінці учня' +
            (коли ? ' (оновлена ' + U.esc(коли) + ')' : '') +
            ' немає нічого, чого не було б на дошці.</div>';
          return;
        }

        box.innerHTML = '<div class="muted" style="margin-bottom:8px">Сторінка оновлена ' +
            U.esc(коли) + '</div>' +
          '<div class="list">' + lost.map(function (s, i) {
            var imgs = (s.items || []).filter(function (it) { return it && it.t === 'i'; }).length;
            return '<div class="list__item">' +
              '<div style="flex:1;min-width:0">' +
              '<div class="truncate"><b>' + Frac.html(s.title || 'Слайд без назви') + '</b> ' +
              C.badge(s.kind === 'hw' ? 'ДЗ' : 'урок', s.kind === 'hw' ? 'badge--amber' : '') +
              '</div><div class="muted" style="font-size:12px">' +
              U.pl((s.items || []).length, 'об’єкт', 'об’єкти', 'об’єктів') +
              (imgs ? ' · ' + U.pl(imgs, 'картинка', 'картинки', 'картинок') : '') +
              '</div></div>' +
              '<button class="btn btn--primary btn--sm" data-share-back="' + i + '">Повернути</button>' +
              '</div>';
          }).join('') + '</div>';

        U.$$('[data-share-back]', box).forEach(function (b) {
          b.addEventListener('click', function () {
            var s = lost[Number(b.getAttribute('data-share-back'))];
            if (!s) return;
            b.disabled = true;
            b.textContent = 'Повертаю…';
            restoreFromShare(s, data.images || {}).then(function () {
              b.textContent = 'Повернуто';
            });
          });
        });
      });
    });
  }

  /* Знімок сторінки учня — це готовий HTML із даними всередині. Дістаємо
     саме їх: рядок починається з відомої мітки й займає рівно один рядок. */
  function parseViewerData(html) {
    if (!html) return null;
    var at = html.indexOf('var DATA = ');
    if (at < 0) return null;
    var from = at + 'var DATA = '.length;
    var end = html.indexOf('\n', from);
    var line = (end < 0 ? html.slice(from) : html.slice(from, end)).replace(/;\s*$/, '');
    try { return JSON.parse(line); } catch (e) { return null; }
  }

  /** Повернути слайд зі сторінки учня разом із його картинками. */
  function restoreFromShare(slide, images) {
    var keys = (slide.items || [])
      .filter(function (it) { return it && it.t === 'i' && it.k; })
      .map(function (it) { return it.k; });

    /* Тягнемо лише те, чого справді немає: якщо картинка вже у сховищі,
       чіпати її нема потреби. */
    var jobs = keys.map(function (k) {
      return ImgStore.getLocal ? ImgStore.getLocal(k) : ImgStore.get(k);
    });

    return Promise.all(jobs).then(function (blobs) {
      var need = [];
      blobs.forEach(function (b, i) { if (!b && images[keys[i]]) need.push(keys[i]); });

      return Promise.all(need.map(function (k) {
        return fetch(images[k]).then(function (r) { return r.ok ? r.blob() : null; })
          .then(function (b) { return b ? ImgStore.put(k, b) : null; })
          .catch(function () { return null; });
      }));
    }).then(function () {
      snapshot(true);
      var kind = slide.kind === 'hw' ? 'hw' : 'lesson';
      var pos = -1;
      for (var i = cur.board.slides.length - 1; i >= 0; i--) {
        if (S.slideKind(cur.board.slides[i]) === kind) { pos = i + 1; break; }
      }
      if (pos < 0) pos = kind === 'hw' ? cur.board.slides.length : 0;

      cur.board.slides.splice(pos, 0, {
        id: slide.id, title: slide.title || '', bg: slide.bg || 'grid',
        kind: kind, hidden: 0,
        items: JSON.parse(JSON.stringify(slide.items || [], function (k, v) { return k === 'bk' ? undefined : v; }))
      });

      if (window.BoardOps && BoardOps.keep) BoardOps.keep(slide.id);
      cur.thumbs = {};
      markDirty();
      flushSave();
      selectSlide(pos);
      U.toast('Слайд повернувся зі сторінки учня', 'ok');
    });
  }

  /**
   * Картинки, на які вже ніщо не посилається.
   *
   * Останній рубіж, коли слайда немає ні в історії, ні в журналі. Сховище
   * картинок нічого не видаляє саме — тож фото зі зниклого слайда майже
   * напевно лежить на місці й чекає, поки його впізнають в обличчя.
   *
   * Показуємо саме зображення, а не список ключів: ключ нікому нічого не
   * каже, а по картинці одразу видно, та вона чи ні.
   */
  function mountLostImages(wrap) {
    var btn = wrap.querySelector('[data-act-orphans]');
    var box = wrap.querySelector('[data-orphans]');
    if (!btn || !box) return;

    var LIMIT = 60;
    var urls = [];

    btn.addEventListener('click', function () {
      if (!window.ImgStore || !ImgStore.available()) {
        box.innerHTML = '<div class="muted">Цей браузер не дає читати сховище картинок.</div>';
        return;
      }
      btn.disabled = true;
      box.innerHTML = '<div class="muted">Переглядаю сховище…</div>';

      /* Дивимось і в цей браузер, і на сервер. Картинку могли додати з
         телефона — тоді тут її немає зовсім, хоч вона й ціла. */
      var local = S.unusedImages();
      var remote = (window.CloudImages && CloudImages.listRemote)
        ? CloudImages.listRemote() : Promise.resolve([]);

      Promise.all([local, remote]).then(function (both) {
        var used = {};
        S.usedImageKeys().forEach(function (k) { used[k] = 1; });

        var keys = both[0].slice();
        both[1].forEach(function (r) {
          if (!used[r.key] && keys.indexOf(r.key) < 0) keys.push(r.key);
        });
        return keys;
      }).then(function (keys) {
        btn.disabled = false;
        if (!keys.length) {
          box.innerHTML = '<div class="muted">Безхазяйних картинок немає: ' +
            'усе, що лежить у сховищі, десь використовується.</div>';
          return;
        }

        var show = keys.slice(0, LIMIT);
        return Promise.all(show.map(function (k) {
          return ImgStore.get(k).then(function (blob) {
            return blob ? { key: k, blob: blob } : null;
          }).catch(function () { return null; });
        })).then(function (found) {
          var live = found.filter(Boolean);
          if (!live.length) {
            box.innerHTML = '<div class="muted">Ключі є, а самих файлів не знайшлося.</div>';
            return;
          }

          box.innerHTML =
            '<div class="muted" style="margin-bottom:10px">' +
              'Знайдено ' + U.pl(keys.length, 'картинку', 'картинки', 'картинок') +
              ', на які зараз ніщо не посилається' +
              (keys.length > LIMIT ? ' — показано перші ' + LIMIT : '') +
              '. Натисніть на ту, що з того слайда.</div>' +
            '<div data-grid style="display:grid;gap:10px;' +
              'grid-template-columns:repeat(auto-fill,minmax(120px,1fr))"></div>' +
            '<button class="btn btn--primary btn--sm" data-all style="margin-top:12px">' +
              'Зібрати слайд ДЗ з усіх показаних</button>';

          var grid = box.querySelector('[data-grid]');
          live.forEach(function (m, i) {
            var url = URL.createObjectURL(m.blob);
            urls.push(url);

            var cell = document.createElement('button');
            cell.type = 'button';
            cell.className = 'btn btn--ghost';
            cell.setAttribute('data-put', String(i));
            cell.style.cssText = 'padding:6px;height:auto;display:block;text-align:center';

            var img = document.createElement('img');
            img.alt = '';
            img.style.cssText = 'width:100%;height:88px;object-fit:contain;' +
              'border-radius:var(--r-sm);background:var(--bg);display:block';
            /* Заразом дізнаємось справжні розміри: без них картинка лягла б
               на дошку квадратом, а розтягнутий скріншот не прочитати. */
            img.addEventListener('load', function () {
              m.w = img.naturalWidth || 0;
              m.h = img.naturalHeight || 0;
            });
            img.src = url;

            var cap = document.createElement('span');
            cap.className = 'muted';
            cap.style.cssText = 'font-size:11px;display:block;margin-top:5px';
            cap.textContent = m.blob.size < 1048576
              ? Math.round(m.blob.size / 1024) + ' КБ'
              : (m.blob.size / 1048576).toFixed(1) + ' МБ';

            cell.appendChild(img);
            cell.appendChild(cap);
            grid.appendChild(cell);
          });

          U.$$('[data-put]', grid).forEach(function (cell) {
            cell.addEventListener('click', function () {
              placeImages([live[Number(cell.getAttribute('data-put'))]], false);
            });
          });
          box.querySelector('[data-all]').addEventListener('click', function () {
            placeImages(live, true);
          });
        });
      }).catch(function () {
        btn.disabled = false;
        box.innerHTML = '<div class="muted">Сховище картинок не прочиталося.</div>';
      });
    });

    /* Прибираємо посилання на файли, щойно вікно зникає з сторінки: інакше
       браузер тримає їх у памʼяті до перезавантаження. */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (document.body.contains(wrap)) return;
        urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
        urls = [];
        mo.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  /**
   * Покласти знайдені картинки назад на дошку.
   *
   * newSlide — зібрати з них окремий слайд ДЗ, тобто відтворити зниклий.
   * Інакше кладемо на той слайд, що зараз відкритий.
   */
  function placeImages(list, newSlide) {
    if (!cur || !list.length) return;
    snapshot(true);

    var target = cur.index;
    if (newSlide) {
      var s = S.newSlide('Домашнє завдання', 'hw');
      var pos = -1;
      for (var i = cur.board.slides.length - 1; i >= 0; i--) {
        if (S.slideKind(cur.board.slides[i]) === 'hw') { pos = i + 1; break; }
      }
      if (pos < 0) pos = cur.board.slides.length;
      cur.board.slides.splice(pos, 0, s);
      target = pos;
    }

    var slideTo = cur.board.slides[target];
    slideTo.items = slideTo.items || [];

    var cols = Math.ceil(Math.sqrt(list.length));
    var cell = 560, gap = 40;

    /* Кладемо нижче за все, що вже є на слайді, а не поверх: повернення
       втраченого не має нічого затуляти. */
    var below = 0;
    slideTo.items.forEach(function (it) {
      if (it && it.a) below = Math.max(below, it.a[1], it.a[3]);
    });
    var top = slideTo.items.length ? below + gap * 2 : 0;

    list.forEach(function (m, i) {
      var cx = (i % cols) * (cell + gap);
      var cy = top + Math.floor(i / cols) * (cell + gap);
      // справжні пропорції взято з мініатюри; без них скріншот розтягнеться
      var ratio = (m.w && m.h) ? m.w / m.h : 1;
      var w = ratio >= 1 ? cell : cell * ratio;
      var h = ratio >= 1 ? cell / ratio : cell;
      slideTo.items.push({ t: 'i', id: U.uid('it'), k: m.key, r: ratio,
                           a: [cx + (cell - w) / 2, cy + (cell - h) / 2,
                               cx + (cell + w) / 2, cy + (cell + h) / 2] });
    });

    cur.thumbs = {};
    markDirty();
    flushSave();
    selectSlide(target);
    if (cur.engine && cur.engine.fit) cur.engine.fit();
    U.toast(newSlide
      ? 'Слайд ДЗ зібрано з ' + U.pl(list.length, 'картинки', 'картинок', 'картинок')
      : U.pl(list.length, 'картинку покладено', 'картинки покладено', 'картинок покладено'), 'ok');
  }

  /**
   * Пошук слайдів, які зникли з дошки, але лишилися в журналі.
   *
   * Повертаємо лише те, чого зараз немає, і лише додаванням: кнопка, яка
   * рятує втрачене, не має права сама щось затерти.
   */
  function mountLostSlides(wrap, boardKey) {
    var btn = wrap.querySelector('[data-act-find]');
    var box = wrap.querySelector('[data-lost]');
    if (!btn || !box) return;

    btn.addEventListener('click', function () {
      if (!window.BoardOps || !BoardOps.rebuild) {
        box.innerHTML = '<div class="muted">Ця сторінка працює на старому коді й журналу ще не знає. ' +
          'Оновіть сторінку.</div>';
        return;
      }
      btn.disabled = true;
      box.innerHTML = '<div class="muted">Читаю журнал…</div>';

      BoardOps.rebuild(boardKey).then(function (old) {
        btn.disabled = false;
        if (!old) {
          box.innerHTML = '<div class="muted">Журнал не прочитався. Він живе на сервері, ' +
            'тож для пошуку потрібні інтернет і вхід у синхронізацію.</div>';
          return;
        }

        var have = {};
        (cur.board.slides || []).forEach(function (s) { if (s && s.id) have[s.id] = 1; });
        var lost = (old.slides || []).filter(function (s) {
          return s && s.id && !have[s.id] && (s.items || []).length;
        });

        if (!lost.length) {
          box.innerHTML = '<div class="muted">Нічого не бракує: у журналі ' +
            U.pl(old.ops || 0, 'дія', 'дії', 'дій') + ', і всі слайди з нього на місці.</div>';
          return;
        }

        box.innerHTML = '<div class="list">' + lost.map(function (s, i) {
          var imgs = (s.items || []).filter(function (it) { return it && it.t === 'i'; }).length;
          return '<div class="list__item">' +
            '<div style="flex:1;min-width:0">' +
            '<div class="truncate"><b>' + Frac.html(s.title || 'Слайд без назви') + '</b> ' +
            C.badge(S.slideKind(s) === 'hw' ? 'ДЗ' : 'урок',
                    S.slideKind(s) === 'hw' ? 'badge--amber' : '') + '</div>' +
            '<div class="muted" style="font-size:12px">' +
            U.pl((s.items || []).length, 'об’єкт', 'об’єкти', 'об’єктів') +
            (imgs ? ' · ' + U.pl(imgs, 'картинка', 'картинки', 'картинок') : '') +
            '</div></div>' +
            '<button class="btn btn--primary btn--sm" data-back="' + i + '">Повернути</button>' +
            '</div>';
        }).join('') + '</div>';

        U.$$('[data-back]', box).forEach(function (b) {
          b.addEventListener('click', function () {
            var s = lost[Number(b.getAttribute('data-back'))];
            if (!s) return;
            b.disabled = true;
            b.textContent = 'Повернуто';

            /* У журналі лишилася й дія, якою слайд зник. Без цієї позначки
               вона програлася б знову при першому ж читанні — і слайд зник
               би вдруге, тільки-но його врятували. */
            if (BoardOps.keep) BoardOps.keep(s.id);

            snapshot(true);
            var kind = S.slideKind(s);
            var pos = -1;
            for (var i = cur.board.slides.length - 1; i >= 0; i--) {
              if (S.slideKind(cur.board.slides[i]) === kind) { pos = i + 1; break; }
            }
            if (pos < 0) pos = kind === 'hw' ? cur.board.slides.length : 0;
            cur.board.slides.splice(pos, 0, s);

            cur.thumbs = {};
            markDirty();
            flushSave();
            selectSlide(pos);
            U.toast('Слайд повернувся з журналу', 'ok');
          });
        });
      });
    });
  }

  /**
   * Повернути дошку до збереженої версії.
   *
   * Замінюємо тільки вміст: сама дошка, її ідентифікатор і посилання для учня
   * лишаються теперішніми. Інакше відкат воскрешав би старий токен — і учень
   * опинявся б на сторінці, якої вже немає.
   */
  function restoreVersion(snap) {
    snapshot(true);                             // щоб і сам відкат можна було відкотити
    // відкат, що зменшує дошку, — звичайні дії стирання в журналі, дозволу не треба
    cur.board.slides = snap.slides;
    cur.index = 0;
    cur.thumbs = {};
    cur.snapAt = 0;                             // нова версія має потрапити в історію
    putSlide();
    markDirty();
    flushSave();
    renderRail();
    updateZoom();
    refreshEmpty();
    refreshUndo();
    updateSlideName();
    updateSelBar();
    scheduleThumb();
    U.toast('Дошку повернуто до збереженої версії', 'ok');
  }

  function flushSave() {
    if (!cur || !cur.dirty) return;
    if (cur.saveTimer) { clearTimeout(cur.saveTimer); cur.saveTimer = null; }
    try {
      S.saveBoard(cur.board);
      cur.dirty = false;
      snapshot(false);
      /* Журнал дій — те саме збереження, але словами «що саме змінилось».
         Знімок дошки лишається для швидкого відкриття, а правда про кожен
         рух лежить у журналі, який уміє тільки дописувати. */
      if (window.BoardOps) BoardOps.record(cur.lessonId, cur.board);
      scheduleRepublish();
      paintSaved();
    } catch (e) {
      var el2 = document.querySelector('[data-saved]');
      if (el2) {
        el2.className = 'board-top__saved is-fail';
        el2.innerHTML = icon('alert', 15) + 'Не збережено';
        el2.title = 'Місце в сховищі браузера закінчилось';
      }
      console.warn('Дошка не записалась у браузер (на сервер іде з памʼяті):', e);
    }
  }

  /* ============================================================
     Слайди
     ============================================================ */

  function slide() { return cur.board.slides[cur.index]; }

  /** Слайд cur.index — на полотно. Панелі поруч дивляться на обʼєкти слайда, тож і їм — нові. */
  function putSlide(keepView) {
    cur.engine.setSlide(slide(), keepView);
    syncPanels();
  }

  /* cur.said — слайд, про який ця дошка востаннє «сказала»: відкрилась на
     ньому чи перемкнула на нього. Вихід пише лише тоді, коли слайд відтоді
     змінився сам (відкат, зміна з іншого пристрою). Інакше дошка, що
     весь час простояла на першому слайді в іншій вкладці чи на іншому
     пристрої, закриваючись, перебивала б свіжий вибір «слайд 2». */
  function rememberSlide() {
    var s = cur && cur.board.slides[cur.index];
    if (!s) return;
    S.rememberSlide(cur.lessonId, s.id);
    cur.said = s.id;
  }

  function rememberIfMoved() {
    var s = cur && cur.board.slides[cur.index];
    if (s && s.id !== cur.said) rememberSlide();
  }

  function selectSlide(i) {
    if (!cur || i < 0 || i >= cur.board.slides.length) return;
    flushSave();
    cur.index = i;
    cur.railKind = null;                 // на телефоні видно рядок того слайда, який відкрили
    putSlide();
    rememberSlide();
    renderRail();
    updateZoom();
    refreshEmpty();
    refreshUndo();
    updateSlideName();
    updateSelBar();
    paintPeer();
  }

  /** Наступний або попередній слайд у тому самому рядку. */
  function stepSlide(dir) {
    var idx = railIndexes(curKind());
    var pos = idx.indexOf(cur.index) + dir;
    if (pos < 0 || pos >= idx.length) return;
    selectSlide(idx[pos]);
  }

  /** Куди класти новий слайд рядка kind: одразу за поточним або в кінець рядка. */
  function insertPos(kind) {
    if (curKind() === kind) return cur.index + 1;
    var idx = railIndexes(kind);
    return idx.length ? idx[idx.length - 1] + 1 : cur.board.slides.length;
  }

  function addSlide(copyFrom, kind) {
    kind = kind || (copyFrom ? S.slideKind(copyFrom) : curKind());
    var s = S.newSlide('', kind);
    if (copyFrom) {
      // питання учня в копії було б ще одним питанням
      s.items = JSON.parse(JSON.stringify(copyFrom.items || [])).filter(function (it) { return it.t !== 'ask'; });
      s.bg = copyFrom.bg;
      s.hidden = copyFrom.hidden ? 1 : 0;
      s.title = (copyFrom.title || 'Слайд') + ' — копія';
    }
    var at = insertPos(kind);
    cur.board.slides.splice(at, 0, s);
    markDirty();
    flushSave();
    selectSlide(at);
  }

  /** Перекинути поточний слайд в інший рядок — у його кінець. */
  function moveSlideRow() {
    var s = cur.board.slides[cur.index];
    var to = S.slideKind(s) === 'hw' ? 'lesson' : 'hw';
    cur.board.slides.splice(cur.index, 1);
    s.kind = to;
    var idx = railIndexes(to);
    var at = idx.length ? idx[idx.length - 1] + 1 : cur.board.slides.length;
    cur.board.slides.splice(at, 0, s);
    cur.thumbs = {};
    markDirty(); flushSave();
    selectSlide(at);
    U.toast(to === 'hw' ? 'Слайд перенесено в ДЗ' : 'Слайд перенесено в урок');
  }

  function toggleSlideHidden() {
    var s = cur.board.slides[cur.index];
    s.hidden = s.hidden ? 0 : 1;
    markDirty(); flushSave();
    renderRail();
    U.toast(s.hidden ? 'Слайд прихований від учня' : 'Слайд знову видно учневі');
    scheduleRepublish();
  }

  function deleteSlide() {
    if (cur.board.slides.length <= 1) {
      U.toast('Це єдиний слайд — його не можна видалити', 'err');
      return;
    }
    var n = cur.index + 1;
    C.confirm('Видалити слайд ' + n + '?',
      'Усі записи на цьому слайді зникнуть без можливості відновлення.',
      function () {
        var gone = cur.board.slides[cur.index];
        cur.board.slides.splice(cur.index, 1);
        cur.thumbs = {};
        // видаляє сама людина — захист «повернутого» більше не потрібен
        if (window.BoardOps && BoardOps.unkeep && gone) BoardOps.unkeep(gone.id);
        markDirty();
        flushSave();
        selectSlide(Math.max(0, cur.index - 1));
        U.toast('Слайд видалено');
      });
  }

  /* Пересуваємо в межах свого рядка: сусід — це сусідній слайд того самого
     виду, а не наступний у спільному масиві. */
  function moveSlide(dir) {
    var idx = railIndexes(curKind());
    var pos = idx.indexOf(cur.index);
    var j = pos + dir;
    if (pos < 0 || j < 0 || j >= idx.length) return;
    var arr = cur.board.slides, a = idx[pos], b = idx[j];
    var tmp = arr[a]; arr[a] = arr[b]; arr[b] = tmp;
    cur.thumbs = {};
    markDirty(); flushSave();
    selectSlide(b);
  }

  function updateSlideName() {
    var el = document.querySelector('[data-slide-name]');
    if (!el || !cur) return;
    var s = slide();
    el.textContent = s.title || ('Слайд ' + (cur.index + 1));
  }

  /* Відбиток вмісту слайда — дешевший за малювання й PNG у сотні разів. */
  function slideSig(s) {
    var str = (s.bg || '') + JSON.stringify(s.items || []);
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h.toString(36) + ':' + str.length;
  }

  /* Мініатюра — окремо для кожного слайда, за відбитком вмісту. Досі кеш
     тримав лише одну: кожне оновлення рейки перемальовувало й кодувало в
     PNG усі слайди, а на живому уроці — після кожного штриха учня. Ще й
     ключ брав лише кількість обʼєктів, і пересунуте мініатюра не бачила. */
  /* Відбиток — переписати в текст усі обʼєкти слайда й пройти рядок
     посимвольно; для всіх слайдів після кожного штриха це було понад 10 мс.
     Тому для слайдів, крім того, де пишуть, памʼятаємо відбиток разом зі
     списком самих обʼєктів: чуже (putContent) кладе змінене новими
     обʼєктами, тож ті самі обʼєкти — той самий вміст. Слайд під рукою
     рушій змінює на місці — його рахуємо щоразу. */
  var sigMemo = new WeakMap();      // слайд → { bg, refs, sig }
  function slideSigFast(s, isCurrent) {
    var items = s.items || [];
    var m = sigMemo.get(s);
    if (!isCurrent && m && m.bg === s.bg && m.refs.length === items.length &&
        m.refs.every(function (x, i) { return x === items[i]; })) return m.sig;
    var sig = slideSig(s);
    sigMemo.set(s, { bg: s.bg, refs: items.slice(), sig: sig });
    return sig;
  }

  function thumbFor(i) {
    var s = cur.board.slides[i];
    if (!(s.items || []).length) return null;
    var sig = slideSigFast(s, i === cur.index);
    var got = cur.thumbs[s.id];
    if (got && got.sig === sig) return got.url;
    if (got && got.pending === sig) return got.url;     // ця вже малюється у фоні
    var canvas;
    try { canvas = window.Board.renderToCanvas(s, 420); }
    catch (e) { return null; }
    /* Фото ще вантажаться — на мініатюрі замість них заглушки. Таку не
       запамʼятовуємо, а перемальовуємо, щойно фото приїдуть. */
    var loading = window.Board.imagesReady && !window.Board.imagesReady([s]);
    if (loading && window.Board.preloadImages) window.Board.preloadImages([s]).then(function () { scheduleThumb(); });
    /* Фото не завантажилось (ще не доїхало на сервер) — теж не
       запамʼятовуємо: повтор (retryFailedImages) його підтягне, і мініатюра
       має показати фото, а не лишитися з заглушкою до наступної правки. */
    var keep = !loading && !(window.Board.imagesFailed && window.Board.imagesFailed([s]));

    /* Уже є попередня — кодуємо нову у фоні (toBlob не тримає сторінку), а
       поки показуємо стару. Кодування PNG — понад 20 мс, і досі воно
       припадало саме на паузу між штрихами. Першу — одразу, щоб у стрічці
       не мигнуло «порожній». */
    if (got && got.url && canvas.toBlob) {
      var slideId = s.id;
      got.pending = sig;
      canvas.toBlob(function (blob) {
        if (!cur || !blob) return;
        var now = cur.thumbs[slideId];
        if (!now || now.pending !== sig) return;          // тим часом намалювали новішу
        var url = URL.createObjectURL(blob);
        if (now.url && now.url.indexOf('blob:') === 0) URL.revokeObjectURL(now.url);
        cur.thumbs[slideId] = keep ? { sig: sig, url: url } : { sig: null, url: url };
        U.$$('.slide-card[data-slide-index]').forEach(function (card) {
          var k = +card.getAttribute('data-slide-index');
          var img = card.querySelector('.slide-card__thumb');
          if (img && cur.board.slides[k] && cur.board.slides[k].id === slideId) img.src = url;
        });
      }, 'image/png');
      return got.url;
    }

    var first;
    try { first = canvas.toDataURL('image/png'); } catch (e) { return null; }
    cur.thumbs[s.id] = keep ? { sig: sig, url: first } : { sig: null, url: first };
    return first;
  }

  /** Номери слайдів одного рядка — у порядку загального масиву. */
  function railIndexes(kind) {
    var out = [];
    cur.board.slides.forEach(function (s, i) { if (S.slideKind(s) === kind) out.push(i); });
    return out;
  }

  /** Рядок, у якому зараз стоїмо. */
  function curKind() {
    return cur ? S.slideKind(cur.board.slides[cur.index]) : 'lesson';
  }

  function slideCardHtml(i, nInRow) {
    var s = cur.board.slides[i];
    var url = thumbFor(i);
    var name = s.title || ('Слайд ' + nInRow);
    return '<button class="slide-card' + (i === cur.index ? ' is-active' : '') +
      (s.hidden ? ' is-hidden-slide' : '') +
      '" data-slide-index="' + i + '" title="' + U.esc(name) +
      (s.hidden ? ' — учень цього не бачить' : '') + '">' +
      (url ? '<img class="slide-card__thumb" src="' + url + '" alt="">'
           : '<div class="slide-card__empty">порожній</div>') +
      (s.hidden ? '<span class="slide-card__eye" title="Прихований від учня">' +
        icon('eyeOff', 13) + '</span>' : '') +
      (cur.peerSl && cur.peerSl === s.id
        ? '<span class="slide-card__peer" title="Тут зараз учень">' + U.esc(peerName().charAt(0).toUpperCase()) + '</span>'
        : '') +
      '<div class="slide-card__foot">' +
        '<span class="slide-card__num">' + nInRow + '</span>' +
        '<span class="slide-card__name">' + U.esc(name) + '</span>' +
      '</div></button>';
  }

  function renderRailRow(kind) {
    var rail = document.querySelector('[data-rail="' + kind + '"]');
    if (!rail || !cur) return;

    var idx = railIndexes(kind);
    var html = idx.map(function (i, n) { return slideCardHtml(i, n + 1); }).join('');

    /* Кнопки правки стосуються поточного слайда, тому їх показуємо
       лише в тому рядку, де він стоїть — інакше незрозуміло, що видалиться. */
    var isCur = curKind() === kind;

    var full = html +
      '<button class="slide-add" data-act="board-slide-add" data-arg="' + kind + '" ' +
        'title="Додати слайд у цей рядок">' + icon('plus', 20) + '</button>' +
      (kind === 'hw'
        ? '<button class="slide-add" data-act="board-slides-photos" ' +
            'title="Слайди з фото завдання">' + icon('image', 18) + '</button>'
        : '') +
      (isCur
        ? '<div class="rail-tools">' +
            '<button class="icon-btn" data-act="board-slide-hide" title="Показувати учневі чи ні">' +
              icon(cur.board.slides[cur.index].hidden ? 'eyeOff' : 'eye', 16) + '</button>' +
            '<button class="icon-btn" data-act="board-slide-move-row" ' +
              'title="Перенести в інший рядок">' + icon('swap', 16) + '</button>' +
          '</div>' +
          '<div class="rail-tools">' +
            '<button class="icon-btn" data-act="board-slide-dup" title="Дублювати слайд">' + icon('copy', 16) + '</button>' +
            '<button class="icon-btn icon-btn--danger" data-act="board-slide-del" title="Видалити слайд">' + icon('trash', 16) + '</button>' +
          '</div>' +
          '<div class="rail-tools">' +
            '<button class="icon-btn" data-act="board-slide-left" title="Перемістити ліворуч">' + icon('chevronL', 16) + '</button>' +
            '<button class="icon-btn" data-act="board-slide-right" title="Перемістити праворуч">' + icon('chevronR', 16) + '</button>' +
          '</div>'
        : '');

    /* Стрічку перебудовує кожне оновлення — на живому уроці це кожен штрих
       учня. Досі вона щоразу відскакувала до відкритого слайда, і гортати
       слайди пальцем посеред уроку було неможливо. Тепер: те саме — не
       чіпаємо, інше — малюємо, лишаючи прокрутку там, де її залишили. */
    if (rail._html === full) return;
    var keep = rail.scrollLeft;
    rail.innerHTML = full;
    rail._html = full;
    rail.scrollLeft = keep;
  }

  /* До відкритого слайда стрічка прокручується лише тоді, коли відкрили
     інший слайд, і лише якщо він за краєм — як scrollIntoView «nearest»,
     але без прокрутки решти сторінки. */
  function revealActiveCard() {
    var sid = cur.board.slides[cur.index] && cur.board.slides[cur.index].id;
    if (!sid || cur.railShown === sid) return;
    var active = document.querySelector('.board-rail .slide-card.is-active');
    var rail = active && active.parentNode;
    if (!rail || !rail.clientWidth) return;          // рядок зараз схований — покажемо, коли зʼявиться
    cur.railShown = sid;
    var rb = rail.getBoundingClientRect(), ab = active.getBoundingClientRect();
    if (ab.left < rb.left) rail.scrollLeft -= (rb.left - ab.left) + 8;
    else if (ab.right > rb.right) rail.scrollLeft += (ab.right - rb.right) + 8;
  }

  /* Телефон: видно один рядок слайдів — того, де відкритий слайд, або
     той, на який перемкнули перемикачем «Урок · ДЗ». */
  function paintRailKind() {
    var rails = document.querySelector('.board-rails');
    if (!rails || !cur) return;
    var shown = cur.railKind || curKind();
    rails.classList.toggle('is-hw', shown === 'hw');
    U.$$('[data-rail-kinds] [data-arg]').forEach(function (b) {
      var k = b.dataset.arg;
      b.classList.toggle('is-on', k === shown);
      b.setAttribute('aria-pressed', k === shown ? 'true' : 'false');
      var n = b.querySelector('[data-rail-n]');
      if (n) n.textContent = railIndexes(k).length;
    });
    paintRailCount(shown);
  }

  /* Лічильник на язичку стрічки. На компʼютері — місце відкритого слайда
     в його рядку, як було. На телефоні — про той рядок, який видно: досі
     після перемикання на ДЗ він і далі казав «1 / 3» про слайди уроку. */
  function paintRailCount(shown) {
    var cnt = document.querySelector('[data-rail-count]');
    if (!cnt || !cur) return;
    var row = railIndexes(compactBoard() ? shown : curKind());
    var pos = row.indexOf(cur.index);
    var hid = cur.board.slides.filter(function (s) { return s.hidden; }).length;
    cnt.textContent = (pos >= 0 ? (pos + 1) + ' / ' + row.length
                                : U.pl(row.length, 'слайд', 'слайди', 'слайдів')) +
      (hid ? ' · ' + hid + ' прихов.' : '');
  }

  function renderRail() {
    if (!cur) return;
    renderRailRow('lesson');
    renderRailRow('hw');
    paintRailKind();
    revealActiveCard();
  }

  /* ---------- Згортання стрічки слайдів ---------- */

  var RAIL_KEY = 'mathhub.boardRail';

  function railHidden() {
    try { return localStorage.getItem(RAIL_KEY) === 'hidden'; } catch (e) { return false; }
  }

  function applyRail() {
    var board = document.querySelector('.board');
    if (board) board.classList.toggle('is-rail-collapsed', railHidden());
    if (cur) cur.engine.resize();   // полотно стало вище або нижче
  }

  function toggleRail() {
    try { localStorage.setItem(RAIL_KEY, railHidden() ? 'shown' : 'hidden'); } catch (e) {}
    applyRail();
  }

  function scheduleThumb() {
    if (!cur) return;
    if (cur.thumbTimer) clearTimeout(cur.thumbTimer);
    // мініатюра — малювання цілого слайда; не посеред штриха
    cur.thumbTimer = setTimeout(function later() {
      if (!cur) return;
      if (engineBusy()) { cur.thumbTimer = setTimeout(later, 400); return; }
      cur.thumbTimer = null;
      renderRail();
    }, 1200);
  }

  /* ============================================================
     Панель налаштувань інструмента (підменю, як у Miro)
     ============================================================ */

  var OPTS_KEY = 'mathhub.boardOpts';

  function optsHidden() {
    try { return localStorage.getItem(OPTS_KEY) === 'hidden'; } catch (e) { return false; }
  }

  function setOptsHidden(v) {
    try { localStorage.setItem(OPTS_KEY, v ? 'hidden' : 'shown'); } catch (e) {}
  }

  function colorsHtml() {
    return '<div><div class="board-opts__label">Колір</div>' +
      '<div class="pen-colors">' + PEN_COLORS.map(function (c) {
        return '<button class="pen-color' + (c === cur.engine.color ? ' is-active' : '') +
          '" data-color="' + c + '" style="background:' + c + '" title="' + c + '"></button>';
      }).join('') + '</div></div>';
  }

  function widthsHtml() {
    return '<div><div class="board-opts__label">Товщина</div>' +
      '<div class="pen-widths">' + PEN_WIDTHS.map(function (w) {
        return '<button class="pen-width' + (w === cur.engine.width ? ' is-active' : '') +
          '" data-width="' + w + '" title="Товщина ' + w + '">' +
          '<i style="width:' + (w + 6) + 'px;height:' + (w + 1) + 'px"></i></button>';
      }).join('') + '</div></div>';
  }

  function sizesHtml() {
    return '<div><div class="board-opts__label">Розмір тексту</div>' +
      '<div class="size-row">' + TEXT_SIZES.map(function (s) {
        return '<button class="size-btn' + (s.v === cur.engine.fontSize ? ' is-active' : '') +
          '" data-size="' + s.v + '" title="' + s.v + ' px">' + s.l + '</button>';
      }).join('') + '</div>' +
      '<div class="stepper">' +
        '<button class="stepper__btn" data-size-step="-1" title="Дрібніше (Ctrl+[)">−</button>' +
        '<input class="stepper__inp" type="number" min="6" max="800" step="1" data-size-val ' +
          'value="' + cur.engine.fontSize + '" title="Розмір у пікселях, 6…800">' +
        '<button class="stepper__btn" data-size-step="1" title="Більше (Ctrl+])">+</button>' +
      '</div></div>';
  }

  /** У фігури підписуються сторони й кути, у дуги — градуси. */
  function measurable(i) { return i.t === 'g' || i.t === 'q'; }

  /**
   * Показати або сховати підписи сторін і кутів. Якщо фігури виділені —
   * перемикаємо саме їх; інакше вмикаємо/вимикаємо для всіх на слайді
   * і для нових фігур.
   */
  function toggleMeasures() {
    if (!cur) return;
    var e = cur.engine;
    var sel = e.selection.filter(measurable);
    e.snapshot();
    if (sel.length) {
      var on = !sel[0].m;
      sel.forEach(function (i) { i.m = on ? 1 : 0; });
    } else {
      var shapes = e.items().filter(measurable);
      var anyOn = shapes.some(function (i) { return i.m; });
      var next = !anyOn;
      shapes.forEach(function (i) { i.m = next ? 1 : 0; });
      e.showMeasures = next;
    }
    // розміри зʼявляються чи зникають на кресленні — повідомлення зайве
    e.changed();
    renderOpts();
    updateSelBar();
  }

  /** Крок розміру шрифту — множенням, щоб і дрібні, і великі змінювались відчутно. */
  function stepFont(dir) {
    if (!cur) return;
    var e = cur.engine;
    holdSelBar();
    var next = dir > 0 ? Math.ceil(e.fontSize * 1.18) : Math.floor(e.fontSize / 1.18);
    e.fontSize = U.clamp(next, 6, 800);
    var out = document.querySelector('[data-size-val]');
    if (out) out.value = e.fontSize;
    U.$$('[data-size]').forEach(function (x) {
      x.classList.toggle('is-active', +x.dataset.size === e.fontSize);
    });
    applyToSelection({ s: e.fontSize }, 'x');
    updateSelBar();
  }

  /* Змінює розмір виділених точок.
     Кожна точка росте від власного розміру, а не від спільного: якщо на
     кресленні центр кола зумисне більший за вершини, після «+» він має
     лишитися більшим. */
  function stepPoint(dir) {
    if (!cur) return;
    var e = cur.engine;
    var touched = 0;
    if (!e.selection.some(function (it) { return it.t === 'o'; })) return;
    e.beginEdit('point-size');               // знімок — до зміни

    e.selection.forEach(function (it) {
      if (it.t !== 'o') return;
      var r = (window.Board && Board.pointR) ? Board.pointR(it) : (it.r || 6);
      var next = dir > 0 ? Math.ceil(r * 1.25) : Math.floor(r / 1.25);
      it.r = U.clamp(next, R_MIN, R_MAX);
      touched++;
    });

    if (!touched) return;
    // наступна точка ставиться таким самим розміром, як щойно налаштована
    var last = e.selection.filter(function (it) { return it.t === 'o'; }).pop();
    if (last) e.setPointSize(last.r);

    holdSelBar();
    e.changed();
    renderOpts();
    updateSelBar();
  }

  /**
   * Перероблює вже проведені лінії на інший вид.
   *
   * Відрізок, промінь, пряма й вектор відрізняються лише тим, як далеко
   * тягнуться від своїх двох точок. Самі точки лишаються на місці, тож
   * перемикати вид можна скільки завгодно й нічого не губиться.
   */
  function setLinkKindOf(kind) {
    if (!cur || !window.Board.LINK_KINDS[kind]) return;
    var e = cur.engine;
    var touched = 0;

    holdSelBar();
    if (!e.selection.some(function (it) { return it.t === 'c' && (it.k || 'seg') !== kind; })) return;
    e.beginEdit(null);                        // знімок — до зміни
    e.selection.forEach(function (it) {
      if (it.t !== 'c') return;
      if ((it.k || 'seg') === kind) return;
      if (kind === 'seg') delete it.k; else it.k = kind;
      touched++;
    });
    if (!touched) return;

    // наступна лінія проводиться така сама
    e.setLinkKind(kind);
    e.changed();
    updateSelBar();
  }

  /** Суцільна лінія чи допоміжна пунктирна. */
  function toggleLinkDash() {
    if (!cur) return;
    var e = cur.engine;
    var lines = e.selection.filter(function (it) { return it.t === 'c'; });
    if (!lines.length) return;

    var on = !lines.every(function (it) { return it.dash; });
    holdSelBar();
    e.beginEdit(null);                        // знімок — до зміни
    lines.forEach(function (it) { if (on) it.dash = 1; else delete it.dash; });
    e.setLinkDash(on);
    e.changed();
    updateSelBar();
  }

  /* Змінює товщину виділених ліній.

     Потрібне тим самим, чим кнопки розміру точки: креслення вже зроблене,
     і виявилося, що сторони надто тонкі поруч із вершинами. Без цього
     довелося б перемальовувати все заново. */
  function stepStroke(dir) {
    if (!cur) return;
    var e = cur.engine;
    var touched = 0;

    holdSelBar();
    if (!e.selection.some(function (it) { return it.t !== 'x' && it.t !== 'i' && it.t !== 'o'; })) return;
    e.beginEdit('stroke');                    // знімок — до зміни
    e.selection.forEach(function (it) {
      if (it.t === 'x' || it.t === 'i' || it.t === 'o') return;
      var w = it.w || 3;
      var next = dir > 0 ? Math.ceil(w * 1.3) : Math.floor(w / 1.3);
      it.w = U.clamp(next, W_MIN, W_MAX);
      touched++;
    });

    if (!touched) return;
    // наступна лінія проводиться такою ж, як щойно налаштована
    var last = e.selection.filter(function (it) {
      return it.t !== 'x' && it.t !== 'i' && it.t !== 'o';
    }).pop();
    if (last) {
      if (last.t === 'c') e.setLinkWidth(last.w);
      else e.width = last.w;
    }

    e.changed();
    renderOpts();
    updateSelBar();
  }

  /* --- Панель олівця, лінії та стрілки --- */

  var W_MIN = 1, W_MAX = 24;

  /* Товщина — плавна шкала, а не три готові розміри. Три кроки завжди
     виявлялися або замалими, або завеликими: для підпису під фігурою
     потрібне одне, для виділення відповіді — інше. */
  function strokeWidthHtml() {
    var w = cur.engine.width;
    var d = Math.max(4, Math.min(26, w * 1.25 + 3));
    return '<div><div class="board-opts__label">Товщина</div>' +
      '<div class="w-row">' +
        '<span class="w-preview"><i class="w-dot" data-width-dot style="width:' + d +
          'px;height:' + d + 'px;background:' + cur.engine.color + '"></i></span>' +
        '<input class="w-range" type="range" data-width-range min="' + W_MIN + '" max="' + W_MAX +
          '" step="1" value="' + w + '" title="Товщина ' + w + ' px">' +
        '<span class="w-val" data-width-val>' + w + '</span>' +
      '</div></div>';
  }

  /* Гумка: яка саме (22.12: «обирати, яку гумку хочу в моменті») і якого розміру. */
  function eraserHtml() {
    var d = cur.engine.eraserSize, whole = cur.engine.eraserWhole;
    function kind(v, label, title) {
      var on = whole === (v === '1');
      return '<button class="seg__btn' + (on ? ' is-active' : '') + '" data-eraser-whole="' + v + '" aria-pressed="' + on +
        '" title="' + title + '">' + label + '</button>';
    }
    return '<div class="seg">' + kind('0', 'Під колом', 'Стирає лише ту частину штриха, що під колом') +
        kind('1', 'Весь штрих', 'Стирає цілком кожен штрих, якого торкнеться') + '</div>' +
      '<div><div class="board-opts__label">Розмір гумки</div>' +
      '<div class="w-row">' +
        '<input class="w-range" type="range" data-eraser-range min="' + Board.ERASER_MIN + '" max="' + Board.ERASER_MAX +
          '" step="2" value="' + d + '" title="Розмір гумки ' + d + ' px">' +
        '<span class="w-val" data-eraser-val>' + d + '</span>' +
      '</div></div>';
  }

  var R_MIN = 2, R_MAX = 40;

  /* Розмір точки — окрема шкала, не товщина лінії.
     Точка на кресленні виконує іншу роботу, ніж штрих: вершину треба бачити
     здалеку, а сторони при цьому лишати тонкими. Поки розмір був похідним
     від товщини пера, збільшити точку означало потовщити все інше. */
  function pointSizeHtml() {
    var r = cur.engine.pointSize || 6;
    var d = Math.max(4, Math.min(28, r * 2));
    return '<div><div class="board-opts__label">Розмір точки</div>' +
      '<div class="w-row">' +
        '<span class="w-preview"><i class="w-dot" data-psize-dot style="width:' + d +
          'px;height:' + d + 'px;background:' + cur.engine.color + '"></i></span>' +
        '<input class="w-range" type="range" data-psize-range min="' + R_MIN + '" max="' + R_MAX +
          '" step="1" value="' + r + '" title="Розмір точки ' + r + ' px">' +
        '<span class="w-val" data-psize-val>' + r + '</span>' +
      '</div></div>';
  }

  /* У зʼєднання власна товщина, не спільна з олівцем.
     Спільна означала б, що товсті сторони фігури роблять товстим і почерк,
     а це різні речі. Поки її не чіпали, вона йде за розміром точки. */
  function linkWidthHtml() {
    var w = cur.engine.linkW();
    var d = Math.max(4, Math.min(26, w * 1.25 + 3));
    return '<div><div class="board-opts__label">Товщина лінії</div>' +
      '<div class="w-row">' +
        '<span class="w-preview"><i class="w-dot" data-lw-dot style="width:' + d +
          'px;height:' + d + 'px;background:' + cur.engine.color + '"></i></span>' +
        '<input class="w-range" type="range" data-lw-range min="' + W_MIN + '" max="' + W_MAX +
          '" step="1" value="' + w + '" title="Товщина лінії ' + w + ' px">' +
        '<span class="w-val" data-lw-val>' + w + '</span>' +
      '</div></div>';
  }

  function stripColorsHtml() {
    return '<div class="strip-group">' + PEN_COLORS.map(function (c) {
      return '<button class="dot-btn dot-btn--color' + (c === cur.engine.color ? ' is-active' : '') +
        '" data-color="' + c + '" title="' + c + '"><i style="background:' + c + '"></i></button>';
    }).join('') + '</div>';
  }

  /* Почерк: що робити зі штрихом, щойно перо піднялось. */
  var HAND_LEVEL = 'mathhub.handwriting';
  var HAND_LEVELS = ['як написано', 'рівніша лінія', 'охайно — цифри, знаки й літери стають рівними самі'];
  function setHand(engine, level) {
    engine.smoothing = level ? 1 : 0;
    engine.hand = level === 2 && window.Hand ? Hand.memory() : null;
  }
  function handLevel() { return cur.engine.hand ? 2 : cur.engine.smoothing; }

  function stripEvenHtml() {
    var on = cur.engine.evenLines;
    return '<button class="dot-btn dot-btn--icon' + (on ? ' is-active' : '') + '" data-even aria-pressed="' + on +
      '" title="Рівні риски: ' + (on ? 'риска дробу й відрізок стають рівними самі' : 'вимкнено — лишаються, як провели') + '">' + icon('minus', 18) + '</button>';
  }

  function stripSmoothHtml() {
    var lv = handLevel();
    return '<button class="dot-btn dot-btn--icon' + (lv ? ' is-active' : '') +
      (lv === 2 ? ' is-strong' : '') + '" data-smooth title="Почерк: ' + HAND_LEVELS[lv] +
      ' (клік — наступний рівень)">' + icon('sparkles', 18) +
      (lv ? '<b class="dot-btn__lv">' + lv + '</b>' : '') + '</button>';
  }

  /* Які тіла можна поставити — усі з Solids.KINDS. Вибір памʼятається:
     наступне тіло буде того ж виду. */
  /* Колір указки — свій, окремо від пера: показали зеленим і пишемо далі
     тим, чим писали. Лише яскраві: темна указка губиться серед написаного. */
  var LASER_COLOR = 'mathhub.laserColor';
  var LASER_COLORS = ['#FF2D3C', '#17B26A', '#2E7DFF', '#F79009', '#DD2590', '#7A5AF8'];
  function laserColorsHtml() {
    return '<div class="strip-group">' + LASER_COLORS.map(function (c) {
      return '<button class="dot-btn dot-btn--color' + (c === cur.engine.laserColor ? ' is-active' : '') +
        '" data-lzcolor="' + c + '" title="Колір указки"><i style="background:' + c + '"></i></button>';
    }).join('') + '</div>';
  }

  var SOLID_KIND = 'mathhub.solidKind';
  var ERASER_SIZE = 'mathhub.eraserSize';
  var ERASER_WHOLE = 'mathhub.eraserWhole';       // '1' — гумка стирає весь штрих
  var EVEN_LINES = 'mathhub.evenLines';       // '0' — риски лишати кривими, як провели
  function solidKindsHtml() {
    var K = window.Solids ? Solids.KINDS : {};
    var on = cur.engine.solidKind || 'cube';
    return '<div class="shape-grid shape-grid--wide solid-kinds">' + Object.keys(K).map(function (k) {
      return '<button class="shape-btn' + (k === on ? ' is-active' : '') + '" data-solidkind="' + k +
        '" title="' + U.esc(K[k].label) + '">' + U.esc(K[k].short || K[k].label) + '</button>';
    }).join('') + '</div>';
  }

  function shapesHtml() {
    var groups = window.Board.SHAPE_GROUPS;
    var tabs = '<div class="shape-tabs">' + groups.map(function (g, i) {
      return '<button class="shape-tab' + (i === cur.shapeGroup ? ' is-active' : '') +
        '" data-shape-group="' + i + '">' + U.esc(g.label) + '</button>';
    }).join('') + '</div>';

    var g = groups[cur.shapeGroup] || groups[0];
    var grid = '<div class="shape-grid">' + g.ids.map(function (id) {
      var sh = window.Board.SHAPES[id];
      return '<button class="shape-btn' + (id === cur.engine.shape ? ' is-active' : '') +
        '" data-shape="' + id + '" title="' + U.esc(sh.label) + '">' +
        window.Board.shapeIcon(id, 24) + '</button>';
    }).join('') + '</div>';

    var fill = '<button class="fill-toggle' + (cur.engine.fillOn ? ' is-active' : '') + '" data-fill>' +
      '<span class="fill-toggle__box" style="background:' +
      (cur.engine.fillOn ? 'rgba(75,63,219,.18)' : 'transparent') + '"></span>' +
      (cur.engine.fillOn ? 'Із заливкою' : 'Без заливки') + '</button>';

    var meas = '<button class="fill-toggle' + (cur.engine.showMeasures ? ' is-active' : '') +
      '" data-measures title="Підписувати сторони й кути">' +
      '<span class="fill-toggle__box" style="background:' +
      (cur.engine.showMeasures ? 'rgba(122,90,248,.18)' : 'transparent') +
      ';border-color:var(--violet)"></span>' +
      (cur.engine.showMeasures ? 'Розміри видно' : 'Розміри сховані') + '</button>';

    var labs = '<button class="fill-toggle' + (cur.engine.showLabels ? ' is-active' : '') +
      '" data-labels title="Підписувати вершини літерами A, B, C">' +
      '<span class="fill-toggle__box" style="background:' +
      (cur.engine.showLabels ? 'rgba(75,63,219,.18)' : 'transparent') +
      ';border-color:var(--blue-600)"></span>' +
      (cur.engine.showLabels ? 'Вершини A, B, C' : 'Без підписів') + '</button>';

    var flip = '<button class="fill-toggle' + (cur.engine.flipX ? ' is-active' : '') +
      '" data-flip title="Дзеркально: прямий кут з іншого боку">' +
      '<span class="fill-toggle__box" style="background:' +
      (cur.engine.flipX ? 'rgba(240,138,44,.20)' : 'transparent') +
      ';border-color:var(--orange, #F08A2C)"></span>' +
      (cur.engine.flipX ? 'Дзеркально' : 'Звичайно') + '</button>';

    var info = '<button class="facts-btn" data-facts="' + cur.engine.shape + '">' +
      icon('info', 15) + 'Властивості фігури</button>';

    return '<div><div class="board-opts__label">Фігура</div>' +
      tabs + grid + fill + meas + labs + flip + info + '</div>';
  }

  /* Що проводимо від точки. Малюємо самі значки, а не підписи: між
     відрізком, променем і прямою різниця саме у вигляді, і побачити її
     швидше, ніж прочитати. */
  /* Значки видів ліній. Винесені окремо, бо потрібні двічі: у панелі
     інструмента — щоб обрати, що проводити, і в панелі виділеного — щоб
     передумати вже після побудови. */
  var LINK_GLYPHS = {
      seg:  '<svg viewBox="0 0 34 20" width="34" height="20"><circle cx="7" cy="10" r="2.6" fill="currentColor"/>' +
            '<circle cx="27" cy="10" r="2.6" fill="currentColor"/>' +
            '<path d="M7 10h20" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
      ray:  '<svg viewBox="0 0 34 20" width="34" height="20"><circle cx="7" cy="10" r="2.6" fill="currentColor"/>' +
            '<path d="M7 10h26" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>',
      line: '<svg viewBox="0 0 34 20" width="34" height="20">' +
            '<path d="M1 10h32" stroke="currentColor" stroke-width="1.8" fill="none"/>' +
            '<circle cx="12" cy="10" r="2.6" fill="currentColor"/>' +
            '<circle cx="24" cy="10" r="2.6" fill="currentColor"/></svg>',
      vec:  '<svg viewBox="0 0 34 20" width="34" height="20"><circle cx="6" cy="10" r="2.6" fill="currentColor"/>' +
            '<path d="M6 10h20M22 6l5 4-5 4" stroke="currentColor" stroke-width="1.8" fill="none"/></svg>'
  };

  function linkKindsHtml() {
    var cur2 = cur.engine.linkKind || 'seg';
    var glyphs = LINK_GLYPHS;

    var row = Object.keys(window.Board.LINK_KINDS).map(function (k) {
      return '<button class="shape-btn' + (k === cur2 ? ' is-active' : '') +
        '" data-linkkind="' + k + '" title="' + U.esc(Board.LINK_KINDS[k].label) + '">' +
        glyphs[k] + '</button>';
    }).join('');

    return '<div class="board-opts__label">Що проводимо</div>' +
      '<div class="shape-grid shape-grid--wide">' + row + '</div>' +
      '<label class="check" style="padding:6px 2px 0">' +
        '<input type="checkbox" data-linkdash' + (cur.engine.linkDash ? ' checked' : '') + '>' +
        '<span>Пунктиром — допоміжна</span></label>';
  }

  function renderOpts() {
    if (!cur) return;
    var panel = document.querySelector('[data-opts]');
    if (!panel) return;

    var kind = TOOL_OPTS[cur.engine.tool];

    // у інструментів без налаштувань підменю просто немає
    if (!kind) { panel.hidden = true; return; }

    // згорнули — відкриється кліком по тому самому інструменту
    if (optsHidden()) { panel.hidden = true; return; }
    panel.hidden = false;
    cur.optsTapHidden = false;

    var inner = '';
    if (kind === 'stroke') {
      // шкала товщини, під нею кольори, а для олівця ще й корекція почерку
      inner = strokeWidthHtml() +
        '<div class="w-sep"></div>' + stripColorsHtml() +
        (cur.engine.tool === 'pen'
          ? '<div class="w-sep"></div><div class="w-smooth">' + stripEvenHtml() + stripSmoothHtml() + '</div>'
          : '');
    }
    // тіло: яке ставити (досі — лише куб), товщина ребер, колір
    else if (kind === 'solid') inner = solidKindsHtml() + '<div class="w-sep"></div>' +
      strokeWidthHtml() + '<div class="w-sep"></div>' + stripColorsHtml();
    else if (kind === 'point') inner = pointSizeHtml() +
      '<div class="w-sep"></div>' + stripColorsHtml();
    else if (kind === 'link') inner = linkKindsHtml() + '<div class="w-sep"></div>' +
      pointSizeHtml() + '<div class="w-sep"></div>' + linkWidthHtml() +
      '<div class="w-sep"></div>' + stripColorsHtml();
    else if (kind === 'text') inner = colorsHtml() + sizesHtml();
    else if (kind === 'laser') inner = laserColorsHtml();
    else if (kind === 'eraser') inner = eraserHtml();
    else if (kind === 'shape') inner = shapesHtml() + colorsHtml() + widthsHtml();

    panel.innerHTML = inner;
    panel.classList.toggle('board-opts--wide', kind === 'shape');
    panel.classList.toggle('board-opts--stroke', kind === 'stroke' || kind === 'point' || kind === 'solid' || kind === 'laser' || kind === 'eraser');
    panel.classList.toggle('board-opts--solid', kind === 'solid');
    panel.classList.toggle('board-opts--eraser', kind === 'eraser');
  }

  function toggleOpts() {
    /* На телефоні панель ховає перший штрих, нічого не записуючи. Тоді
       дотик до інструмента має її показати, а не «сховати» вже сховане. */
    if (cur && cur.optsTapHidden) setOptsHidden(false);
    else setOptsHidden(!optsHidden());
    renderOpts();
  }

  /** Зміна кольору/товщини застосовується і до вже виділених об'єктів. */
  function applyToSelection(patch, onlyType) {
    if (!cur) return;
    var sel = cur.engine.selection;
    if (!sel.length) return;
    var touched = 0;
    /* Знімок — ДО зміни (раніше робився після, і «крок назад» нічого не
       повертав). Повзунок кличе це на кожен рух — одна правка поспіль
       однієї властивості стає одним кроком. */
    if (sel.some(function (it) { return it.t !== 'i' && (!onlyType || it.t === onlyType); })) {
      cur.engine.beginEdit('style:' + Object.keys(patch).sort().join(',') + ':' + (onlyType || ''));
    }
    sel.forEach(function (it) {
      if (onlyType && it.t !== onlyType) return;
      if (it.t === 'i') return;                         // у картинки немає кольору
      Object.keys(patch).forEach(function (k) {
        if (k === 's' && it.t !== 'x') return;
        if (k === 'w' && it.t === 'x') return;
        if (k === 'r' && it.t !== 'o') return;
        it[k] = patch[k];
        if (k === 'c' && it.t === 'g' && it.f) it.f = fillFromColor(patch[k]);
      });
      touched++;
    });
    if (touched) cur.engine.changed();
  }

  function fillFromColor(color) {
    var m = /^#([0-9a-f]{6})$/i.exec(color || '');
    if (!m) return 'rgba(75,63,219,.15)';
    var n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.15)';
  }

  /* ============================================================
     Панель дій над виділеним
     ============================================================ */

  /* Поки людина натискає кнопки розміру, панель стоїть на місці.

     Кнопки «більше/менше» змінюють сам виділений обʼєкт, той росте, межі
     ростуть разом із ним — і панель тікає з-під пальця вже після першого
     натискання. Другий клік потрапляв у полотно й знімав виділення, тож
     збільшити щось на кілька кроків було неможливо.

     Тримаємо позицію короткий час після кожного кроку: цього досить, щоб
     серія натискань спрацювала, і мало, щоб панель не застрягла осторонь,
     коли людина перейшла до іншого обʼєкта. */
  var barHold = 0;

  function holdSelBar() { barHold = Date.now(); }

  /* Колір виділеного. Кольори пера живуть у панелі інструмента, а при
     «Виділенні» її не видно — перефарбувати написане було нічим. Кнопка
     розкриває рядок кольорів просто в панелі над виділеним. Колір пера
     вона не чіпає: перефарбували формулу — і пишемо далі тим, чим писали. */
  var selColors = false;

  function selColorBtns(sel) {
    var colored = sel.filter(function (i) { return i.t !== 'i'; });
    if (!colored.length) return '';
    var c0 = colored[0].c;
    var same = colored.every(function (i) { return i.c === c0; }) ? c0 : null;
    var html =
      '<button class="sel-bar__btn' + (selColors ? ' is-on' : '') +
        '" data-act="board-sel-colors" title="Колір виділеного">' +
        '<i class="sel-bar__swatch" style="background:' +
          U.esc(same || 'conic-gradient(#E5484D,#F79009,#17B26A,#4B3FDB,#DD2590,#E5484D)') +
        '"></i></button>';
    if (selColors) {
      html += PEN_COLORS.map(function (c) {
        return '<button class="sel-bar__btn' + (c === same ? ' is-on' : '') +
          '" data-act="board-sel-color" data-arg="' + c + '" title="' + c + '">' +
          '<i class="sel-bar__swatch" style="background:' + c + '"></i></button>';
      }).join('');
    }
    return html + '<span class="sel-bar__sep"></span>';
  }

  /* «Поміняти з…» чекає на дотик до іншого обʼєкта. Торкнулись — міняємо
     й кажемо true (панель уже оновлено). Порожнє місце чи той самий —
     режим знято, і все йде як завжди. */
  function swapPicked(sel) {
    if (!cur || !cur.swapFrom) return false;
    var from = cur.swapFrom;
    cur.swapFrom = null;
    var to = sel.length === 1 ? sel[0] : null;
    var a = to && to.id !== from && cur.engine.items().filter(function (i) { return i.id === from; })[0];
    if (!a) return false;
    cur.engine.swapWith(a, to);
    return true;
  }

  /* Одна виділена фігура. Трикутник, чотирикутник, коло — усе в «Кресленні»;
     окремі вікна лишаються тим, кого умовою не назвеш: еліпс, зірка. */
  function figureBtns(it, nameBtn) {
    var known = !!FigurePanel.textOf(it), more = known
      ? (columnHidden('figure') ? '<button class="sel-bar__btn" data-act="board-figure" title="Креслення: умова, висота, медіана…">' + icon('figure', 16) + '</button>' : '')
      : '<button class="sel-bar__btn" data-act="board-constr" title="Побудови: висота, медіана, коло…">' + icon('compass', 16) + '</button>' +
        '<button class="sel-bar__btn" data-act="board-dims" title="Задати сторони й кути">' + icon('target', 16) + '</button>' + nameBtn;
    return more +
      '<button class="sel-bar__btn" data-act="board-facts-sel" title="Властивості фігури">' + icon('info', 16) + '</button>' +
      '<button class="sel-bar__btn' + (it.m ? ' is-on' : '') + '" data-act="board-toggle-measures" title="Показати або сховати розміри">' +
        icon('checklist', 16) + '</button>';
  }

  /* Кнопка, за якою дошку читає Claude: поки читає — крутиться, повторний дотик нічого не шле. */
  function readerButton(act, title, label, kind) {
    return '<button class="sel-bar__btn' + (kind || '') + (typesetBusy ? ' is-busy" disabled' : '"') + ' data-act="' + act + '" title="' + title + '">' +
      (typesetBusy ? '<span class="sel-bar__spin"></span>' : label) + '</button>';
  }
  /** Рукопис → охайний напис його кольором, друкований слайд Beamer чи графік; умова на картинці → графік; готовий напис чи слайд — поправити, файл .tex. */
  function readerButtons(sel) {
    var ink = sel.some(function (i) { return i.t === 'p'; }), ready = ink && !typesetBusy, tx = sel.some(function (i) { return i.t === 'i' && i.tx; });
    var photo = !ink && sel.some(function (i) { return i.t === 'i' && i.k && !i.tx && !i.m && !i.sc; });
    var out = [
      [ready, readerButton('board-calligraphy', 'Каліграфія — переписати розбірливо й охайно',
        '<b style="font-family:\'Segoe Print\',\'Segoe Script\',cursive;font-size:13px;font-weight:600">Аа</b>', ' sel-bar__btn--tex')],
      [SheetMaker.readable(sel) && !typesetBusy, readerButton('board-sheet', 'Аркуш — красиво оформити розвʼязання з виділеного', icon('sheet', 16) + 'Аркуш', ' sel-bar__btn--word')],
      [ink, readerButton('board-typeset', 'Друкований вигляд — слайд LaTeX Beamer', '<b>T<sub>E</sub>X</b>', ' sel-bar__btn--tex')],
      [ready, readerButton('board-ink-graph', 'Графік за написаною формулою', icon('graph', 16))],
      [photo, readerButton('board-ink-graph', 'Графік за умовою з картинки', icon('graph', 16))],
      [tx && sel.length === 1, '<button class="sel-bar__btn" data-act="board-tx-edit" title="Поправити напис">' + icon('edit', 16) + '</button>'],
      [tx, '<button class="sel-bar__btn" data-act="board-tex" title="Завантажити файл Beamer (.tex)">' + icon('download', 16) + '</button>']
    ].filter(function (b) { return b[0]; }).map(function (b) { return b[1]; }).join('');
    return out && out + '<span class="sel-bar__sep"></span>';
  }

  // [на кнопці, що друкує, підказка]; курсор стає в дужки
  var NUM_KEYS = [['√', '√()'], ['∛', '∛()'], ['xⁿ', '^()', 'Степінь; корінь n-го степеня — ^(1/n)'], ['log', 'log_2()', 'Основа — після log_: log_5(7)'], ['ln', 'ln()'], ['sin', 'sin()'], ['cos', 'cos()'], ['tg', 'tg()'],
    ['π', 'π'], ['°', '°', 'Градуси: sin 30°']];
  function numKey(text) {
    var f = document.querySelector('[data-sel-bar]').querySelector('[data-num]'), a = f.selectionStart, at = a + text.length - (/\)$/.test(text) ? 1 : 0);
    f.value = f.value.slice(0, a) + text + f.value.slice(f.selectionEnd);
    f.focus();
    f.setSelectionRange(at, at);
  }

  /* Числа на осі: поле просто в панелі виділеного, поставлені — кнопками поруч (дотик прибирає). */
  function numberField(it) {
    return '<span class="sel-bar__numbox"><span class="sel-bar__numrow">' +
      '<input class="input sel-bar__num" data-num aria-label="Число на прямій" placeholder="Число чи вираз" autocomplete="off" spellcheck="false">' +
      '<button class="sel-bar__btn" data-act="board-num-add" title="Поставити на пряму (Enter)">' + icon('plus', 16) + '</button></span>' +
      '<span class="sel-bar__keys">' + NUM_KEYS.map(function (k) {
        return '<button data-act="board-num-key" data-arg="' + k[1] + '"' + (k[2] ? ' title="' + k[2] + '"' : '') + '>' + k[0] + '</button>';
      }).join('') + '</span></span>' +
      '<span class="sel-bar__nums"><span class="sel-bar__err" data-num-err role="status" hidden></span>' +
      window.Board.numsOf(it).map(function (n, i) {
        return '<button class="graph-chip" data-act="board-num-del" data-arg="' + i + '" title="≈ ' + U.esc(window.Board.num(n.x)) + ' · прибрати з прямої">' + Frac.html(n.s, { strict: 1 }) + ' ×</button>';
      }).join('') + '</span>';
  }
  function putNumber() {
    var it = cur && cur.engine.selection[0], bar = document.querySelector('[data-sel-bar]'), f = bar.querySelector('[data-num]');
    if (!it || it.t !== 'n' || !f) return;
    var bad = cur.engine.addNumbers(it, f.value);
    if (!bad) f.value = '';
    updateSelBar();
    f = bar.querySelector('[data-num]');
    var e = bar.querySelector('[data-num-err]');
    e.textContent = bad; e.hidden = !bad;
    updateSelBar();                                              // панель стала вищою — над підписами, а не на них
    f.focus();
  }
  function onNumKey(e) {
    if (!e.target.hasAttribute || !e.target.hasAttribute('data-num')) return;
    e.stopPropagation();                                          // літери — у поле, а не гарячими клавішами дошки
    if (e.key === 'Enter') { e.preventDefault(); putNumber(); }
    if (e.key === 'Escape') e.target.blur();
  }

  /** Кнопка розгортки — для тіла, яке можна розгорнути; та сама й складає. */
  function unfoldBtn(it) {
    if (!Board.canUnfold(it)) return '';
    var on = Board.unfolded(it) > 0, title = on ? 'Скласти назад' : 'Розгорнути на площину';
    return '<button class="sel-bar__btn' + (on ? ' is-on' : '') + '" data-act="board-unfold" title="' + title + '" aria-label="' + title + '">' + icon('net', 16) + '</button>';
  }

  function updateSelBar() {
    if (!cur) return;
    var bar = document.querySelector('[data-sel-bar]');
    if (!bar) return;
    var e = cur.engine;
    var n = e.selection.length;

    if (!n || e.band) { bar.hidden = true; selColors = false; return; }

    var b = e.selectionBounds(), frame = e.selectionFrame();
    if (!b) { bar.hidden = true; return; }

    /* Товщина — для всього, що має обведення. Розмір точки живе поруч,
       бо на кресленні їх і підбирають разом: вершини помітні, сторони
       тонші за них. */
    var strokeBtns =
      '<button class="sel-bar__btn" data-act="board-stroke-down" title="Тонші лінії">' +
        '<b style="font-size:13px">−</b></button>' +
      '<button class="sel-bar__btn" data-act="board-stroke-up" title="Товщі лінії">' +
        '<b style="font-size:13px">+</b></button>';

    var hasStroke = e.selection.some(function (i) {
      return i.t !== 'x' && i.t !== 'i' && i.t !== 'o';
    });
    var hasPoint = e.selection.some(function (i) { return i.t === 'o'; });

    // точка, фігура чи тіло — своя назва замість A, B, C
    var nameBtn = n === 1 && e.namesOf(e.selection[0]).length
      ? '<button class="sel-bar__btn" data-act="board-names" title="' + namesTitle(e.selection[0]) + '">' + icon('edit', 16) + '</button>'
      : '';

    // контекстні дії: залежать від того, що саме виділено
    var extra = '';
    if (n === 1 && e.selection[0].t === 'g') {
      extra = figureBtns(e.selection[0], nameBtn) + '<span class="sel-bar__sep"></span>';
    } else if (n === 1 && e.selection[0].t === 's') {
      // ребра тіла — товщі й тонші, як лінії; поруч — вибір тіла, кути й підписи
      extra =
        '<button class="sel-bar__btn" data-act="board-solid" title="Тіло, кути, підписи">' +
          icon('target', 16) + '</button>' + unfoldBtn(e.selection[0]) + nameBtn +
        strokeBtns +
        '<span class="sel-bar__sep"></span>';
    } else if (n > 1 && e.selection.every(function (i) { return i.t === 'f'; })) {
      extra = '<button class="sel-bar__btn" data-act="board-graph-join" title="На одні осі">' + icon('graph', 16) + '</button><span class="sel-bar__sep"></span>';
    } else if (n === 1 && e.selection[0].t === 'f') {
      extra =
        '<button class="sel-bar__btn" data-act="board-graph-more" title="Ще графік на цих осях">' + icon('plus', 16) + '</button>' +
        (GraphPanel.canTurn(e.selection[0])
          ? '<button class="sel-bar__btn' + (e.selection[0].turn ? ' is-on' : '') + '" data-act="board-graph-turn" title="Крутити рукою">' + icon('angle', 16) + '</button>'
          : '') +
        (columnHidden('graph')
          ? '<button class="sel-bar__btn" data-act="board-graph" title="Формули: додати чи змінити">' + icon('graph', 16) + '</button>'
          : '') +
        '<button class="sel-bar__btn" data-act="board-plane" title="Точні межі, січна, учень рухає точку">' +
          icon('target', 16) + '</button>' +
        '<span class="sel-bar__sep"></span>';
    } else if (n === 1 && e.selection[0].t === 'u') {
      extra =
        (columnHidden('trig')
          ? '<button class="sel-bar__btn" data-act="board-trig-panel" title="Тригонометричне коло">' + icon('trig', 16) + '</button>'
          : '') +
        strokeBtns +
        '<span class="sel-bar__sep"></span>';
    } else if (n === 1 && e.selection[0].t === 'v') {
      extra = columnHidden('iv')
        ? '<button class="sel-bar__btn" data-act="board-iv-panel" title="Нерівність, кроки, таблиця знаків">' + icon('intervals', 16) + '</button><span class="sel-bar__sep"></span>'
        : '';
    } else if (n === 1 && e.selection[0].t === 'n') {
      extra =
        '<button class="sel-bar__btn" data-act="board-numline" title="Діапазон і крок осі">' +
          icon('target', 16) + '</button>' +
        '<button class="sel-bar__btn" data-act="board-ineq" title="Нерівність: точки та інтервали">' +
          icon('sigma', 16) + '</button>' + numberField(e.selection[0]) +
        '<span class="sel-bar__sep"></span>';
    } else if (e.selection.every(function (i) { return i.t === 'c'; })) {
      /* Що саме проводили — відрізок, промінь чи пряму — видно аж на
         кресленні, і передумати тут природніше, ніж перемальовувати.
         Значок показує поточний вид, підсвічений — обраний. */
      var kinds = {};
      e.selection.forEach(function (i) { kinds[i.k || 'seg'] = 1; });
      var one = Object.keys(kinds).length === 1 ? Object.keys(kinds)[0] : null;

      extra = Object.keys(window.Board.LINK_KINDS).map(function (k) {
        return '<button class="sel-bar__btn sel-bar__btn--kind' +
          (k === one ? ' is-on' : '') + '" data-act="board-link-kind" data-arg="' + k +
          '" title="' + U.esc(Board.LINK_KINDS[k].label) + '">' + LINK_GLYPHS[k] + '</button>';
      }).join('') +
        '<button class="sel-bar__btn' +
          (e.selection.every(function (i) { return i.dash; }) ? ' is-on' : '') +
          '" data-act="board-link-dash" title="Пунктиром — допоміжна">' +
          '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M2 10h4M9 10h3M15 10h3" ' +
          'stroke="currentColor" stroke-width="2" fill="none"/></svg></button>' +
        strokeBtns +
        '<span class="sel-bar__sep"></span>';
    } else if (hasPoint) {
      extra =
        '<button class="sel-bar__btn" data-act="board-point-down" title="Менші точки">' +
          '<b style="font-size:9px">●−</b></button>' +
        '<button class="sel-bar__btn" data-act="board-point-up" title="Більші точки">' +
          '<b style="font-size:14px">●+</b></button>' + nameBtn +
        (hasStroke ? strokeBtns : '') +
        '<span class="sel-bar__sep"></span>';
    } else if (hasStroke) {
      extra = strokeBtns + '<span class="sel-bar__sep"></span>';
    } else if (e.selection.some(function (i) { return i.t === 'x'; })) {
      extra =
        '<button class="sel-bar__btn" data-act="board-font-down" title="Дрібніший текст">' +
          '<b style="font-size:12px">A−</b></button>' +
        '<button class="sel-bar__btn" data-act="board-font-up" title="Більший текст">' +
          '<b style="font-size:15px">A+</b></button>' +
        '<span class="sel-bar__sep"></span>';
    }

    /* Розмір виділеного — і групи, і одного обʼєкта. Кути рамки теж
       тягнуться, а кнопки — для пальця й точних кроків по 10 %. */
    var sizeBtns = n >= 1
      ? '<button class="sel-bar__btn" data-act="board-scale" data-arg="0.9" title="Зменшити виділене">' +
          icon('zoomOut', 16) + '</button>' +
        '<button class="sel-bar__btn" data-act="board-scale" data-arg="1.1" title="Збільшити виділене">' +
          icon('zoomIn', 16) + '</button>' +
        '<span class="sel-bar__sep"></span>'
      : '';

    /* Кілька обʼєктів (фото з зошита, що прийшли кожне свого розміру):
       однаковий розмір і рівні проміжки — у рядок чи стовпчиком. */
    var svg = function (d) {
      return '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" ' +
        'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
    };
    var tidyBtns = n >= 2
      ? '<button class="sel-bar__btn" data-act="board-equalize" title="Однаковий розмір">' +
          svg('<rect x="2" y="5" width="6" height="10" rx="1"/><rect x="12" y="5" width="6" height="10" rx="1"/>' +
              '<path d="M10 2v16" stroke-dasharray="1.5 2"/>') + '</button>' +
        '<button class="sel-bar__btn" data-act="board-distribute" data-arg="x" title="Рівні проміжки по горизонталі">' +
          svg('<rect x="1.5" y="6" width="4" height="8" rx="1"/><rect x="8" y="6" width="4" height="8" rx="1"/>' +
              '<rect x="14.5" y="6" width="4" height="8" rx="1"/><path d="M5.5 17h2.5M12 17h2.5"/>') + '</button>' +
        '<button class="sel-bar__btn" data-act="board-distribute" data-arg="y" title="Рівні проміжки по вертикалі">' +
          svg('<rect x="6" y="1.5" width="8" height="4" rx="1"/><rect x="6" y="8" width="8" height="4" rx="1"/>' +
              '<rect x="6" y="14.5" width="8" height="4" rx="1"/><path d="M17 5.5v2.5M17 12v2.5"/>') + '</button>' +
        // відстані між обʼєктами (а не їхній розмір): зсунути й розсунути, рівно
        '<button class="sel-bar__btn" data-act="board-space" data-arg="-1" title="Зсунути ближче одне до одного">' +
          svg('<rect x="1.5" y="6" width="4" height="8" rx="1"/><rect x="14.5" y="6" width="4" height="8" rx="1"/>' +
              '<path d="M7 10h2.2M8 8.5 9.5 10 8 11.5M13 10h-2.2M12 8.5 10.5 10 12 11.5"/>') + '</button>' +
        '<button class="sel-bar__btn" data-act="board-space" data-arg="1" title="Розсунути далі одне від одного">' +
          svg('<rect x="7" y="6" width="2.5" height="8" rx="1"/><rect x="10.5" y="6" width="2.5" height="8" rx="1"/>' +
              '<path d="M5 10H1.5M3 8.5 1.5 10 3 11.5M15 10h3.5M17 8.5l1.5 1.5-1.5 1.5"/>') + '</button>' +
        '<button class="sel-bar__btn" data-act="board-align" data-arg="top" title="Вирівняти по верху">' +
          svg('<path d="M2 3h16"/><rect x="4" y="6" width="4" height="11" rx="1"/><rect x="12" y="6" width="4" height="7" rx="1"/>') +
          '</button>' +
        '<button class="sel-bar__btn" data-act="board-align" data-arg="middle" title="Вирівняти по центру">' +
          svg('<path d="M2 10h16" stroke-dasharray="1.5 2"/><rect x="4" y="3" width="4" height="14" rx="1"/>' +
              '<rect x="12" y="6" width="4" height="8" rx="1"/>') + '</button>' +
        '<span class="sel-bar__sep"></span>'
      : '';

    // відео чи GIF: пустити поверх обкладинки або закрити (учень бачить те саме)
    var mediaIt = n === 1 && e.selection[0].t === 'i' && (e.selection[0].m || e.selection[0].sc) ? e.selection[0] : null;
    var playing = mediaIt && e.mediaOpen && e.mediaOpen(mediaIt.id);
    var isScene = mediaIt && mediaIt.sc;
    var mediaBtn = mediaIt
      ? '<button class="sel-bar__btn' + (playing ? ' is-on' : '') + '" data-act="board-media" title="' +
          (playing ? (isScene ? 'Закрити сцену' : 'Закрити відео') : (isScene ? 'Відкрити сцену' : 'Відтворити')) + '">' +
          (playing
            ? svg('<rect x="5" y="5" width="10" height="10" rx="1.5" fill="currentColor"/>')
            : svg('<path d="M7 4.5v11l8.5-5.5z" fill="currentColor"/>')) + '</button>' +
        (isScene
          ? (sceneErr[mediaIt.id]
              ? '<button class="sel-bar__btn sel-bar__btn--tex" data-act="board-scene-fix" title="Сцена не побудувалась — Claude виправить">' +
                  '<b style="font-size:12px;color:#E5484D">Виправити</b></button>'
              : '') +
            '<button class="sel-bar__btn sel-bar__btn--tex' + (sceneBusy ? ' is-busy' : '') + '" data-act="board-scene-text" ' +
              'title="Змінити сцену словами"' + (sceneBusy ? ' disabled' : '') + '>' +
              (sceneBusy ? '<span class="sel-bar__spin"></span>' : '<b style="font-size:12px">Змінити</b>') + '</button>' +
            '<button class="sel-bar__btn" data-act="board-scene-code" title="Код сцени — правити вручну">' +
              svg('<path d="M7 6l-4 4 4 4M13 6l4 4-4 4"/>') + '</button>'
          : '') +
        '<span class="sel-bar__sep"></span>'
      : '';

    // фото з телефона часто лягає боком — поворот на чверть в обидва боки
    var hasImg = e.selection.some(function (i) { return i.t === 'i'; });
    /* «Поміняти місцями» — поруч із поворотами: обидві дії переставляють
       самі фото, а не вирівнюють групу. Двоє — навхрест, більше — по колу. */
    var swapIcon = svg('<rect x="1.5" y="5" width="5" height="10" rx="1"/><rect x="13.5" y="5" width="5" height="10" rx="1"/>' +
      '<path d="M8.5 8h3.5l-1.5-1.5M11.5 12H8l1.5 1.5"/>');
    /* Одне фото — «Поміняти з…»: натиснули, торкнулись іншого, і вони
       помінялись. Так міняють далекі фото: рамкою їх двох не виділити,
       вона захоплює все між ними, а Shift пером не натиснеш. */
    var swapBtn = n >= 2
      ? '<button class="sel-bar__btn" data-act="board-swap" title="Поміняти місцями">' + swapIcon + '</button>'
      : n === 1 && e.selection[0].t === 'i'
        ? '<button class="sel-bar__btn' + (cur.swapFrom === e.selection[0].id ? ' is-on' : '') +
          '" data-act="board-swap-pick" title="Поміняти з… — далі торкніться іншого фото">' + swapIcon + '</button>'
        : '';
    // одне фото (не відео й не сцена) — зберегти собі на компʼютер
    var saveImg = n === 1 && e.selection[0].t === 'i' && e.selection[0].k && !e.selection[0].m && !e.selection[0].sc;
    // креслення: перевернути й повернути — разом з усім, що виділено
    var hasFig = !hasImg && e.selection.some(function (i) { return i.t === 'g'; });
    var rotBtns = (hasFig
        ? '<button class="sel-bar__btn" data-act="board-mirror" data-arg="x" title="Перевернути зліва направо">' +
            svg('<path d="M10 2v16" stroke-dasharray="1.5 2"/><path d="M7 5v10H1.5z"/><path d="M13 5v10h5.5z" fill="currentColor"/>') + '</button>' +
          '<button class="sel-bar__btn" data-act="board-mirror" data-arg="y" title="Перевернути згори донизу">' +
            svg('<path d="M2 10h16" stroke-dasharray="1.5 2"/><path d="M5 7h10V1.5z"/><path d="M5 13h10v5.5z" fill="currentColor"/>') + '</button>' +
          '<button class="sel-bar__btn" data-act="board-turn" title="Повернути на 90°">' + icon('rotR', 16) + '</button>'
        : '') +
      (hasImg
        ? '<button class="sel-bar__btn" data-act="board-rotate" data-arg="-1" title="Повернути ліворуч на 90°">' +
            icon('rotL', 16) + '</button>' +
          '<button class="sel-bar__btn" data-act="board-rotate" data-arg="1" title="Повернути праворуч на 90°">' +
            icon('rotR', 16) + '</button>'
        : '') + swapBtn +
      (saveImg
        ? '<button class="sel-bar__btn" data-act="board-img-save" title="Зберегти фото на компʼютер">' +
            icon('download', 16) + '</button>'
        : '');
    if (rotBtns) rotBtns += '<span class="sel-bar__sep"></span>';

    var typesetBtns = readerButtons(e.selection);

    var delBtn =
      '<button class="sel-bar__btn sel-bar__btn--danger" data-act="board-delete" title="Видалити (Delete)">' +
        icon('trash', 16) + '</button>';
    /* На телефоні клавіші Delete немає, а гумка бере лише штрихи. Кнопка
       «Видалити» стояла останньою, і на 375 px панель вилазила за край —
       фігуру, текст чи фото було не прибрати. Тут вона одразу після
       лічильника, а панель переноситься в кілька рядків (board.css). */
    var narrow = e.cssW < 560;
    bar.classList.toggle('sel-bar--narrow', narrow);
    // коли учень це опублікував — бачить лише репетитор
    var pub = window.Board.pubInfo(e.selection);
    var barHtml =
      '<span class="sel-bar__count">' + U.pl(n, 'об’єкт', 'об’єкти', 'об’єктів') +
        (pub ? '<span class="sel-bar__pub">' + U.esc(pub) + '</span>' : '') + '</span>' +
      (narrow ? delBtn + '<span class="sel-bar__sep"></span>' : '') +
      mediaBtn +
      sizeBtns +
      tidyBtns +
      rotBtns +
      selColorBtns(e.selection) +
      extra +
      typesetBtns +
      '<button class="sel-bar__btn" data-act="board-copy" title="Копіювати (Ctrl+C): на дошку, а в інші вкладки й програми — картинкою">' +
        icon('copy', 16) + '</button>' +
      '<button class="sel-bar__btn" data-act="board-duplicate" title="Дублювати (Ctrl+D)">' +
        icon('layers', 16) + '</button>' +
      '<button class="sel-bar__btn" data-act="board-transfer" title="Перенести на іншу дошку">' +
        icon('moveOut', 16) + '</button>' +
      (narrow ? '' : delBtn);
    /* Той самий вміст — кнопки не перебудовуємо. На живому уроці чуже
       приходить щосекунди, і кнопка, підмінена між натисканням і
       відпусканням, «ковтала» дотик: «Видалити» не спрацьовувало. */
    if (!bar._numKey) { bar._numKey = 1; bar.addEventListener('keydown', onNumKey); }
    if (bar._html !== barHtml) {
      bar.innerHTML = barHtml;
      bar._html = barHtml;
    }

    var tl = e.toScreen(b.x1, b.y1);
    var tr = e.toScreen(b.x2, b.y1);
    bar.hidden = false;
    if (bar.style.left && Date.now() - barHold < 900) return;

    var w = bar.offsetWidth || 190;
    var h = bar.offsetHeight || 40;
    var cx = (tl.x + tr.x) / 2;
    var left = Math.max(8, Math.min(e.cssW - w - 8, cx - w / 2));
    var top = frame.y1 - h - 12;
    if (top < 8) top = Math.min(e.cssH - 50, frame.y2 + 14);
    /* Телефон: інструменти лежать смугою внизу, і панель над виділеним, що
       стоїть низько, ховалась під ними — кнопки було не натиснути. Тримаємо
       її над смугою. Інструменти збоку (компʼютер) не заважають. */
    var tools = document.querySelector('.board-tools');
    var cvs = e.canvas.getBoundingClientRect();
    var tb = tools ? tools.getBoundingClientRect() : null;
    if (tb && tb.width > tb.height && tb.top > cvs.top) {
      top = Math.max(8, Math.min(tb.top - cvs.top - h - 8, top));
    }

    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }

  /* ============================================================
     Дрібні оновлення
     ============================================================ */

  function setTool(id) { if (cur) cur.engine.setTool(id); }

  function syncToolButtons(id) {
    U.$$('[data-tool]').forEach(function (x) {
      x.classList.toggle('is-active', x.dataset.tool === id);
    });

    /* Кнопка групи світиться, коли обраний інструмент саме з неї, і
       показує його значок. Інакше після закриття панелі незрозуміло, чим
       ти зараз малюєш. */
    var g = groupOf(id);
    U.$$('[data-group]').forEach(function (b) {
      var mine = b.dataset.group === g;
      b.classList.toggle('is-active', mine);
      var def = GROUPS.filter(function (x) { return x.id === b.dataset.group; })[0];
      var want = mine ? id : (def && def.icon);
      var t = TOOLS.filter(function (x) { return x.id === want; })[0];
      var glyph = mine && t ? t.icon : (def && def.icon);
      if (glyph && b.dataset.glyph !== glyph) {
        b.dataset.glyph = glyph;
        b.innerHTML = icon(glyph, 20) + '<i class="tool-btn__caret"></i>';
      }
    });
  }

  function updateZoom() {
    var el = document.querySelector('[data-zoom]');
    if (el && cur) el.textContent = Math.round(cur.engine.scale * 100) + '%';
  }

  function refreshUndo() {
    if (!cur) return;
    U.$$('[data-act="board-undo"]').forEach(function (b) { b.disabled = !cur.engine.canUndo(); });
    U.$$('[data-act="board-redo"]').forEach(function (b) { b.disabled = !cur.engine.canRedo(); });
  }

  function refreshEmpty() {
    if (!cur) return;
    var items = slide().items || [];
    var el = document.querySelector('[data-empty]'), sizes = document.querySelector('[data-act="board-measures"]');
    // поки кладуть набір з іншої дошки, підказка лягала б поверх нього
    if (el) el.hidden = items.length > 0 || !!cur.engine.placing;
    // «Розміри» — лише там, де є що підписати: 12.12 кнопку натискали на слайді без креслень, і нічого не мінялось
    if (sizes) sizes.hidden = !items.some(measurable);
  }

  var hintTimer = null;
  function hint(text) {
    var el = document.querySelector('[data-hint]');
    if (!el) return;
    el.textContent = text;
    el.classList.add('is-on');
    if (hintTimer) clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { el.classList.remove('is-on'); }, 4200);
  }

  /* ============================================================
     Вставка картинки
     ============================================================ */

  /**
   * Додати одну або кілька картинок.
   *
   * Раніше з кількох файлів бралася лише перша, і решта зникали без жодного
   * слова — саме звідси «не всі файли зберігаються на дошці». Тепер беремо
   * всі, по черзі: паралельно вони змагалися б за одну й ту саму позицію.
   *
   * at — необов'язкова точка на полотні; без неї беремо позицію курсора.
   */
  /* ============================================================
     Рукопис → друкований слайд LaTeX Beamer
     ============================================================

     Виділяєш написане (як для копіювання) і тиснеш «Друкований вигляд».
     Виділене малюється в картинку й іде на розпізнавання до Claude
     (функція Supabase board-latex, ключ лежить лише там). Відповідь —
     зміст слайда; з нього набирається кадр Beamer і лягає на дошку на
     місце рукопису. Рукопис прибирається одним кроком історії: Ctrl+Z
     повертає все як було. Якщо серед написаного є малюнок (графік,
     креслення), рукопис лишається, а слайд стає поруч — малюнок
     формулами не перепишеш.

     Зміст слайда зберігається в самій картинці (поле tx), тож пізніше з
     виділених слайдів можна вивантажити файл .tex. */

  var typesetBusy = false;

  var TYPESET_ERRORS = {
    'not-deployed': 'Розпізнавання ще не підключене: у Supabase немає функції board-latex.',
    'no-key': 'Розпізнавання не підключене: у секретах Supabase немає ключа Gemini чи Anthropic.',
    'bad-key': 'Ключ розпізнавання в секретах Supabase не підходить — перевірте його.',
    'auth': 'Вхід застарів — увійдіть у кабінет ще раз.',
    // у безкоштовного Gemini так виглядає й вичерпаний денний ліміт
    'busy': 'Розпізнавання зараз перевантажене або вичерпано ліміт — спробуйте пізніше.',
    'refusal': 'Розпізнавач відмовився розбирати це виділене.',
    'api': 'Розпізнавач повернув помилку — спробуйте ще раз.',
    'empty': 'Не вдалося розібрати написане — спробуйте виділити менший шматок.',
    'net': 'Немає інтернету.',
    /* Нерозгорнута функція не відповідає навіть на попередній запит
       браузера, тож і «404» ми не бачимо — лише обірване зʼєднання. */
    'unreachable': 'Розпізнавання не відповідає — перевірте, що функцію board-latex розгорнуто в Supabase.'
  };

  /* ============================================================
     «Візуалізувати»: задача → інтерактивна сцена
     ============================================================

     Умову пишуть словами або виділяють на дошці (виділене їде картинкою).
     Claude (функція board-latex, режим scene) повертає код сцени; на слайд
     лягає обкладинка з кодом (it.sc), сцена одразу відкривається поверх
     неї в ізольованому вікні (scene.html). Що не так — «Змінити словами»,
     «Виправити» (Claude бачить помилку) або «Код» (вручну). */

  var sceneBusy = false;
  var sceneErr = {};                       // id сцени → текст помилки, якщо не побудувалась

  function sceneRequest(body) {
    return Cloud.request('/functions/v1/board-latex', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ mode: 'scene' }, body))
    }).then(function (res) {
      if (res.ok) return res.json();
      return res.json().catch(function () { return {}; }).then(function (j) {
        var er = new Error(res.status === 404 ? 'not-deployed' : (j && j.error) || 'net');
        er.detail = j && j.detail;
        throw er;
      });
    }, function () { throw new Error(navigator.onLine === false ? 'net' : 'unreachable'); })
      .then(function (r) {
        if (!r || typeof r.code !== 'string' || !r.code.trim()) throw new Error('empty');
        return r;
      });
  }

  function sceneFail(err) {
    var code = err && err.message;
    var msg = code === 'empty' ? 'Claude не повернув сцену — спробуйте описати задачу інакше.'
      : (TYPESET_ERRORS[code] || 'Не вдалося побудувати сцену: ' + (code || 'невідома помилка'));
    if (code === 'not-deployed' || code === 'unreachable') {
      msg = 'Сцени ще не підключені: функцію board-latex у Supabase треба перевикласти з новим кодом.';
    }
    if (err && err.detail) msg += ' (' + String(err.detail).slice(0, 160) + ')';
    U.toast(msg, 'err');
    console.warn('scene', err);
  }

  /** Тимчасова обкладинка, поки сцена не намалювала свій перший кадр. */
  function scenePlaceholder(title) {
    var c = document.createElement('canvas');
    c.width = 960; c.height = 600;
    var g = c.getContext('2d');
    g.fillStyle = '#F4F3FE'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#4B3FDB'; g.font = '700 64px Manrope, "Segoe UI", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('3D', c.width / 2, c.height / 2 - 60);
    g.fillStyle = '#17163A'; g.font = '600 34px Manrope, "Segoe UI", sans-serif';
    g.fillText(String(title || 'Сцена').slice(0, 48), c.width / 2, c.height / 2 + 40);
    return new Promise(function (res) { c.toBlob(res, 'image/png'); });
  }

  function visualizeDialog() {
    if (!cur) return;
    // Claude — лише з входом; «Дроби» малюються тут же, без мережі
    function signed() {
      if (window.Cloud && Cloud.signedIn()) return true;
      U.toast('Щоб Claude побудував сцену, увійдіть у кабінет', 'err');
      return false;
    }
    var e = cur.engine;
    var sel = e.selection.slice();
    C.modal({
      title: 'Візуалізувати задачу',
      sub: sel.length ? 'Виділене на дошці піде картинкою — можна дописати, що саме показати' : '',
      body:
        '<textarea class="input" data-scene-prompt rows="5" style="width:100%;resize:vertical" placeholder="' +
          (sel.length ? 'Наприклад: покажи переріз площиною через A, C і середину ребра SB'
                      : 'Умова задачі або що показати: «конус, вписаний у кулю радіуса R, з повзунком висоти»') +
        '"></textarea>' +
        '<div class="field__hint mt-2">Claude напише сцену: 3D-модель, графік, кроки розвʼязання чи анімацію — ' +
        'з повзунками, які можна тягнути. Учень бачить те саме, що й ви.</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        // множення й ділення дробів предметами — готова сцена, без Claude
        { label: 'Дроби', kind: 'btn--ghost', act: 'frac',
          onClick: function () { setTimeout(function () { fracDialog(sel.length ? e.selectionBounds() : null); }, 0); } },
        /* Відео Manim — красиве пояснення-анімація; рендериться на ноутбуці
           репетитора (tools/manim-worker) за чергою, тож замовити можна й з
           телефона. Сцена — інтерактивна й одразу. */
        { label: 'Відео Manim', kind: 'btn--ghost', act: 'manim',
          onClick: function (root) {
            if (!signed()) return false;
            var prompt = (root.querySelector('[data-scene-prompt]').value || '').trim();
            if (!prompt && !sel.length) { U.toast('Опишіть задачу або виділіть її на дошці', 'err'); return false; }
            var image = sel.length ? Board.renderToCanvas({ items: sel }, 1400).toDataURL('image/png').split(',')[1] : '';
            makeManim(prompt, image, sel.length ? e.selectionBounds() : null);
          } },
        { label: 'Візуалізувати', kind: 'btn--primary', act: 'go',
          onClick: function (root) {
            if (!signed()) return false;
            var prompt = (root.querySelector('[data-scene-prompt]').value || '').trim();
            if (!prompt && !sel.length) { U.toast('Опишіть задачу або виділіть її на дошці', 'err'); return false; }
            var image = '';
            if (sel.length) image = Board.renderToCanvas({ items: sel }, 1400).toDataURL('image/png').split(',')[1];
            var b = sel.length ? e.selectionBounds() : null;
            makeScene(prompt, image, b);
          } }
      ]
    });
  }

  function makeScene(prompt, image, near) {
    if (sceneBusy) return;
    sceneBusy = true;
    var slideRef = cur.engine.slide;
    U.toast('Claude будує сцену — це хвилина-дві…');
    sceneRequest({ prompt: prompt, image: image }).then(function (r) {
      return placeScene(r.code, r.title, near, slideRef);
    }).catch(function (err) {
      if (err && err.message === 'moved') return;
      sceneFail(err);
    }).then(function () { sceneBusy = false; updateSelBar(); });
  }

  /** Готова сцена — на слайд обкладинкою (it.sc — її код) і одразу відкрита. */
  function placeScene(code, title, near, slideRef) {
    return scenePlaceholder(title).then(function (blob) { return ImgStore.ingest(blob); }).then(function (meta) {
      if (!cur || cur.engine.slide !== slideRef) throw new Error('moved');
      var e = cur.engine;
      var at = near ? { x: near.x2 + 40 + 240, y: (near.y1 + near.y2) / 2 } : null;
      var item = e.addImage(meta, at);
      if (!item) return;
      item.sc = code;
      item.tt = title;
      e.changed();
      e.render();
      flushSave();
      e.openMedia(item.id);
      updateSelBar();
    });
  }

  /* ---------- Дроби предметами (assets/js/fracviz.js) ----------
     Без Claude й мережі: план і сцену складає FracViz, а показує те саме
     вікно сцени, що й решту — учень бачить кроки разом із репетитором. */
  var fracLast = { a: '6', op: ':', b: '0,36', skin: 'melon' };

  function fracDialog(near) {
    if (!cur || !window.FracViz) return;
    var slideRef = cur.engine.slide;
    var skins = Object.keys(FracViz.SKINS).map(function (k) {
      return '<option value="' + k + '"' + (k === fracLast.skin ? ' selected' : '') + '>' +
        FracViz.SKINS[k].emoji + ' ' + U.esc(FracViz.SKINS[k].label) + '</option>';
    }).join('');
    C.modal({
      title: 'Дроби предметами',
      sub: 'Множення й ділення — кроками, як на уроці',
      body:
        '<div class="row" style="gap:8px;align-items:center">' +
          '<input class="input" data-fr-a value="' + U.esc(fracLast.a) + '" style="flex:1;min-width:0" inputmode="decimal">' +
          '<select class="input" data-fr-op style="width:64px">' +
            '<option value=":"' + (fracLast.op === ':' ? ' selected' : '') + '>:</option>' +
            '<option value="×"' + (fracLast.op === '×' ? ' selected' : '') + '>×</option>' +
          '</select>' +
          '<input class="input" data-fr-b value="' + U.esc(fracLast.b) + '" style="flex:1;min-width:0" inputmode="decimal">' +
        '</div>' +
        '<label class="field mt-3"><span class="field__label">Чим показувати</span>' +
          '<select class="input" data-fr-skin>' + skins + '</select></label>' +
        '<div class="field__hint mt-2">Числа: 6, 0,36, 2/3 або 1 1/2. Ділення — «скільки порцій по другому числу в першому».</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Показати', kind: 'btn--primary', act: 'go', onClick: function (root) {
            var v = {
              a: root.querySelector('[data-fr-a]').value, op: root.querySelector('[data-fr-op]').value,
              b: root.querySelector('[data-fr-b]').value, skin: root.querySelector('[data-fr-skin]').value
            };
            var plan = FracViz.plan(v.a, v.op, v.b);
            if (plan.error) { U.toast(plan.error, 'err'); return false; }
            fracLast = v;
            placeScene(FracViz.code(plan, v.skin), FracViz.title(plan), near, slideRef)
              .catch(function (err) { if (!err || err.message !== 'moved') U.toast('Не вдалося поставити сцену', 'err'); });
          } }
      ]
    });
  }

  /* ---------- Відео Manim за чергою ----------

     Claude пише сцену Manim (режим manim), кабінет кладе її в таблицю
     manim_jobs, а на слайд — обкладинку «рендериться» з номером завдання
     (it.mj). Програма на ноутбуці (tools/manim-worker) рендерить і кладе
     відео в сховище; кабінет, поки дошка відкрита, раз на 15 с питає
     чергу й, щойно готово, робить з обкладинки відео (it.m). */

  function manimPlaceholder(title, text) {
    var c = document.createElement('canvas');
    c.width = 960; c.height = 540;
    var g = c.getContext('2d');
    g.fillStyle = '#17163A'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 40px Manrope, "Segoe UI", sans-serif';
    g.fillText(String(title || 'Відео Manim').slice(0, 44), c.width / 2, c.height / 2 - 30);
    g.fillStyle = '#B9B4FF'; g.font = '600 26px Manrope, "Segoe UI", sans-serif';
    g.fillText(text, c.width / 2, c.height / 2 + 30);
    return new Promise(function (res) { c.toBlob(res, 'image/png'); });
  }

  function makeManim(prompt, image, near) {
    if (sceneBusy) return;
    sceneBusy = true;
    var slideRef = cur.engine.slide;
    U.toast('Claude пише відео Manim…');
    sceneRequest({ mode: 'manim', prompt: prompt, image: image }).then(function (r) {
      return Cloud.request('/rest/v1/manim_jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ title: r.title || '', code: r.code, quality: 'm' })
      }).then(function (res) {
        if (res.status === 404) throw new Error('no-queue');
        if (!res.ok) throw new Error('queue');
        return res.json();
      }).then(function (rows) {
        var job = rows && rows[0];
        if (!job) throw new Error('queue');
        return manimPlaceholder(r.title, 'рендериться на ноутбуці…').then(function (b) { return ImgStore.ingest(b); })
          .then(function (meta) {
            if (!cur || cur.engine.slide !== slideRef) throw new Error('moved');
            var e = cur.engine;
            var item = e.addImage(meta, near ? { x: near.x2 + 40 + 240, y: (near.y1 + near.y2) / 2 } : null);
            if (!item) return;
            item.mj = job.id;
            item.tt = r.title || '';
            e.changed(); e.render(); flushSave();
            U.toast('Відео в черзі — зʼявиться тут, щойно ноутбук його відрендерить', 'ok');
          });
      });
    }).catch(function (err) {
      var code = err && err.message;
      if (code === 'moved') return;
      if (code === 'no-queue') { U.toast('Черги Manim ще немає: треба виконати SQL із supabase/manim.sql', 'err'); return; }
      if (code === 'queue') { U.toast('Не вдалося поставити відео в чергу', 'err'); return; }
      sceneFail(err);
    }).then(function () { sceneBusy = false; updateSelBar(); });
  }

  var manimAsked = 0;
  function pollManim() {
    if (!cur || !window.Cloud || !Cloud.signedIn() || Date.now() - manimAsked < 14000) return;
    var waiting = cur.engine.items().filter(function (it) { return it.t === 'i' && it.mj; });
    if (!waiting.length) return;
    manimAsked = Date.now();
    var ids = waiting.map(function (it) { return it.mj; }).filter(function (x) { return /^[0-9a-f-]{36}$/.test(x); });
    if (!ids.length) return;
    Cloud.request('/rest/v1/manim_jobs?select=id,status,video_key,error&id=in.(' + ids.join(',') + ')', { method: 'GET' })
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (rows) {
        (rows || []).forEach(function (j) {
          var it = waiting.filter(function (x) { return x.mj === j.id; })[0];
          if (!it || !cur) return;
          if (j.status === 'done' && j.video_key) finishManim(it, j.video_key);
          else if (j.status === 'error' && !it.mjErr) {
            it.mjErr = String(j.error || '').slice(0, 300);
            console.warn('Manim:', j.error);
            manimPlaceholder(it.tt, 'не відрендерилось — див. журнал на ноутбуці').then(function (b) { return ImgStore.ingest(b); })
              .then(function (meta) { if (!cur) return; it.k = meta.key; cur.engine.changed(); cur.engine.render(); flushSave(); });
          }
        });
      }).catch(function () {});
  }

  function finishManim(it, key) {
    ImgStore.get(key).then(function (blob) {
      if (!blob || !cur) return null;
      var file;
      try { file = new File([blob], 'manim.mp4', { type: 'video/mp4' }); } catch (e) { file = blob; }
      return posterOf(file).then(function (p) { return ImgStore.ingest(p); });
    }).then(function (meta) {
      if (!cur || !it.mj) return;
      cur.engine.snapshot();
      if (meta) it.k = meta.key;
      it.m = key;
      it.mt = 'video/mp4';
      delete it.mj; delete it.mjErr;
      cur.engine.changed(); cur.engine.render(); flushSave();
      updateSelBar();
    }).catch(function (e) { console.warn('Manim: відео не підвантажилось', e); });
  }

  /** Переписати сцену: словами (prompt) або виправити помилку (error). */
  function reworkScene(item, prompt, error) {
    if (sceneBusy || !item) return;
    sceneBusy = true;
    updateSelBar();
    U.toast(error ? 'Claude виправляє сцену…' : 'Claude змінює сцену…');
    sceneRequest({ prompt: prompt || '', code: item.sc, error: error || '' }).then(function (r) {
      applySceneCode(item, r.code, r.title);
    }).catch(sceneFail).then(function () { sceneBusy = false; updateSelBar(); });
  }

  function applySceneCode(item, code, title) {
    if (!cur) return;
    var e = cur.engine;
    e.snapshot();
    item.sc = code;
    if (title) item.tt = title;
    delete sceneErr[item.id];
    e.changed();
    flushSave();
    // відкрите вікно — наново з новим кодом
    if (e.mediaOpen(item.id)) e.closeMedia(item.id);
    e.openMedia(item.id);
    updateSelBar();
  }

  function sceneTextDialog(item) {
    C.modal({
      title: 'Змінити сцену',
      body: '<textarea class="input" data-scene-prompt rows="4" style="width:100%" ' +
        'placeholder="Наприклад: додай висоту з вершини S і підпиши її довжину"></textarea>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Змінити', kind: 'btn--primary', act: 'go', onClick: function (root) {
          var p = (root.querySelector('[data-scene-prompt]').value || '').trim();
          if (!p) return false;
          reworkScene(item, p, '');
        } }
      ]
    });
  }

  function sceneCodeDialog(item) {
    C.modal({
      title: 'Код сцени',
      sub: 'Команди S (див. assets/js/scene-runtime.js) і THREE',
      body: '<textarea class="input" data-scene-code rows="18" spellcheck="false" ' +
        'style="width:100%;font:12.5px/1.45 ui-monospace,Consolas,monospace;white-space:pre">' +
        U.esc(item.sc || '') + '</textarea>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Застосувати', kind: 'btn--primary', act: 'go', onClick: function (root) {
          applySceneCode(item, root.querySelector('[data-scene-code]').value, '');
        } }
      ]
    });
  }

  /* Перший кадр сцени — на обкладинку (на мініатюрі й у PNG видно саму
     сцену, а не заглушку). Лише раз на код: наступні кадри не потрібні. */
  function scenePoster(id, url) {
    if (!cur) return;
    var it = cur.engine.items().filter(function (x) { return x.id === id; })[0];
    if (!it || !it.sc || it.posterOf === it.sc.length + ':' + it.sc.slice(0, 40)) return;
    // data: — не через fetch: захист кабінету (CSP) таких запитів не пускає
    var bin = atob(url.split(',')[1] || ''), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    Promise.resolve(new Blob([bytes], { type: /png/.test(url.slice(0, 20)) ? 'image/png' : 'image/jpeg' }))
      .then(function (blob) { return ImgStore.ingest(blob); })
      .then(function (meta) {
        if (!cur) return;
        it.k = meta.key;
        it.posterOf = it.sc.length + ':' + it.sc.slice(0, 40);
        cur.engine.changed();
        cur.engine.render();
        flushSave();
      }).catch(function () {});
  }

  /** Прочитати рукопис виділеного (функція board-latex): зміст блоками. Помилка — код у message. */
  function recognize(sel) {
    // картинка виділеного — те, що бачить розпізнавач
    return V.readBoard({ image: Board.renderToCanvas({ items: sel }, 1000).toDataURL('image/png').split(',')[1] });
  }

  /** Чи щось саме читає дошку; з аргументом — сказати це панелі виділеного. */
  V.boardBusy = function (on) {
    if (on !== undefined) { typesetBusy = on; if (cur) updateSelBar(); }
    return typesetBusy;
  };

  /** Запит до розпізнавача (server/src/latex.ts): відповідь — розібраний JSON, помилка — код у message. */
  V.readBoard = function (ask) {
    return Cloud.request('/functions/v1/board-latex', {
      method: 'POST',
      body: JSON.stringify(ask)
    }).then(function (res) {
      if (res.ok) return res.json();
      return res.json().catch(function () { return {}; }).then(function (j) {
        var code = res.status === 404 ? 'not-deployed' : (j && j.error) || 'net';
        var er = new Error(code);
        er.detail = j && j.detail;            // що саме сказав Google чи Anthropic
        throw er;
      });
    }, function () { throw new Error(navigator.onLine === false ? 'net' : 'unreachable'); });
  };

  V.readFailed = recognizeFailed;
  function recognizeFailed(err) {
    var code = err && err.message;
    if (code === 'moved') return;       // перейшли на інший слайд — мовчки нічого не кладемо
    var msg = TYPESET_ERRORS[code] || 'Не вдалося перетворити: ' + (code || 'невідома помилка');
    // без причини від постачальника «повернув помилку» нічого не пояснює
    if (err.detail && /^(api|busy|bad-key|server)$/.test(code)) msg += ' (' + String(err.detail).slice(0, 180) + ')';
    U.toast(msg, 'err');
    console.warn('рукопис', err);
  }

  /** Написане від руки «y = x²» чи умова на картинці (система з параметром теж) → графік поруч. Саме виділене лишається. */
  function inkGraph() {
    if (!cur || typesetBusy) return;
    var e = cur.engine, sel = e.selection.slice(), near = e.selectionBounds(), slideRef = e.slide;
    if (!near) return;
    if (!window.Cloud || !Cloud.signedIn()) { U.toast('Щоб читати рукопис, увійдіть у кабінет', 'err'); return; }
    typesetBusy = true;
    updateSelBar();
    recognize(sel).then(function (slide) {
      if (!cur || cur.engine.slide !== slideRef) return;
      var exs = PlaneSys.rowsIn(slide.blocks), one = exs.length ? '' : Intervals.inBlocks(slide.blocks);
      if (one) { addIntervals(one); return; }                       // (x − 1)(x + 2) > 0: площини не просить
      if (!exs.length) { U.toast('У виділеному не видно ні формули на зразок y = x² + 1, ні рівняння чи нерівності з двома літерами', 'err'); return; }
      GraphPanel.fromInk(exs, near);
    }).catch(recognizeFailed).then(function () {
      typesetBusy = false;
      updateSelBar();
    });
  }

  /* mode 'ink' — каліграфія: той самий розпізнаний зміст, але не слайд
     Beamer, а охайний напис кольором рукопису на місці написаного. */
  function typesetSelection(mode) {
    if (!cur || typesetBusy) return;
    var e = cur.engine;
    var sel = e.selection.slice();
    var strokes = sel.filter(function (it) { return it.t === 'p'; });
    if (!strokes.length) return;
    if (!window.Cloud || !Cloud.signedIn()) {
      U.toast('Щоб перетворювати рукопис, увійдіть у кабінет', 'err');
      return;
    }
    var b = e.selectionBounds();
    if (!b) return;
    var slideRef = e.slide;

    typesetBusy = true;
    updateSelBar();
    var recognized = recognize(sel);

    // набирач слайда вантажимо, поки розпізнавач читає
    var engine = App.need('beamer').then(function () { return window.Beamer.ready(); });

    Promise.all([recognized, engine]).then(function (r) {
      var slide = r[0];
      /* Хто розпізнав і за скільки — у журнал; а якщо Claude збився і
         виручав запасний Gemini, — сказати чому: інакше «довго й криво»
         не відрізнити від звичайної роботи. */
      console.info('розпізнавання:', slide.via || '?', slide.ms ? Math.round(slide.ms / 1000) + ' с' : '');
      if (slide.fallback) U.toast('Claude не відповів (' + String(slide.fallback).slice(0, 120) + ') — розпізнав запасний Gemini', 'err');
      if (mode === 'ink') {
        return window.Beamer.renderInk(slide, inkColor(strokes)).then(function (out) {
          return ImgStore.ingest(out.blob).then(function (meta) {
            if (!cur || cur.engine.slide !== slideRef) throw new Error('moved');
            placeInk(meta, out, slide, strokes, b);
          });
        });
      }
      return window.Beamer.render(slide).then(function (blob) {
        return ImgStore.ingest(blob);
      }).then(function (meta) {
        if (!cur || cur.engine.slide !== slideRef) throw new Error('moved');
        placeTypeset(meta, slide, strokes, b);
      });
    }).catch(recognizeFailed).then(function () {
      typesetBusy = false;
      updateSelBar();
    });
  }

  /** Колір, яким написано найбільше, — ним і буде охайний напис. */
  function inkColor(strokes) {
    var n = {}, best = '#17163A', top = 0;
    strokes.forEach(function (it) {
      var c = it.c || '#17163A', len = (it.d && it.d.length) || 1;
      n[c] = (n[c] || 0) + len;
      if (n[c] > top) { top = n[c]; best = c; }
    });
    return best;
  }

  /* Охайний напис лягає на місце рукопису: висота — як у написаного, але
     не ширший за нього більше ніж у півтора раза. Рукопис прибирається
     одним кроком (Ctrl+Z повертає); малюнок серед написаного — лишаємо
     рукопис, напис ставимо поруч. */
  function placeInk(meta, out, slide, strokes, b) {
    var e = cur.engine;
    var selW = b.x2 - b.x1, selH = b.y2 - b.y1;
    var ratio = out.w / out.h;
    var h = Math.max(30, selH), w = h * ratio;
    if (w > selW * 1.5) { w = selW * 1.5; h = w / ratio; }
    var keep = !!slide.drawings;
    var box = keep ? { x: b.x2 + 30, y: b.y1, w: w, h: h } : { x: b.x1, y: b.y1 + (selH - h) / 2, w: w, h: h };
    e.snapshot();
    if (!keep) e.slide.items = e.items().filter(function (it) { return strokes.indexOf(it) < 0; });
    var item = e.placeImage(meta, box);
    if (!item) return;
    item.tx = { title: slide.title || '', blocks: slide.blocks || [], lang: slide.lang || 'uk' };
    item.tx.ink = inkColor(strokes);                // це напис, а не слайд, — для правки
    e.setTool('select');
    e.setSelection([item]);
    e.changed();
    e.render();
    flushSave();
    renderRail();
    if (keep) U.toast('На виділеному є малюнок — рукопис лишився, напис поруч', 'ok');
  }

  /* Ручна правка готового напису чи слайда: зміст рядками, поруч — живий
     перегляд; «Готово» перемальовує на тому самому місці й у тому самому
     масштабі. Напис до v208 не знав свого кольору — беремо його з картинки. */
  function inkOf(item) {
    if (item.tx.ink) return Promise.resolve(item.tx.ink);
    return ImgStore.get(item.k).then(function (blob) {
      return blob ? createImageBitmap(blob) : null;
    }).then(function (bmp) {
      if (!bmp) return null;
      var cv = document.createElement('canvas');
      cv.width = bmp.width; cv.height = bmp.height;
      var ctx = cv.getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      var d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      if (d[3] > 0) return null;                    // непрозорий кут — слайд
      for (var i = 3; i < d.length; i += 4) {
        if (d[i] > 250) return '#' + [d[i - 3], d[i - 2], d[i - 1]].map(function (v) {
          return (v < 16 ? '0' : '') + v.toString(16);
        }).join('');
      }
      return '#17163A';
    });
  }

  function editTx(item) {
    if (!cur || !item || !item.tx) return;
    var e = cur.engine, slideRef = e.slide;
    Promise.all([App.need('beamer').then(function () { return window.Beamer.ready(); }), inkOf(item)])
      .then(function (r) {
        var color = r[1], B = window.Beamer, timer = 0, sheet = item.tx.look === 'sheet';
        C.modal({
          title: color ? 'Поправити напис' : sheet ? 'Поправити аркуш' : 'Поправити слайд',
          sub: 'Рядок — блок: $$ формула $$, - пункт, # заголовок, решта — текст із $…$' +
            (sheet ? '. На аркуші ще: [випадок] формула, ! головне в рамці, (гілки: … || …), (вісь x: 1; 2 | - + -)' : ''),
          wide: true,
          body: '<textarea class="input" data-tx-src rows="7" spellcheck="false" ' +
              'style="width:100%;font:13px/1.5 ui-monospace,Consolas,monospace">' +
              U.esc(B.toLines(item.tx)) + '</textarea>' +
            '<div data-tx-view style="margin-top:12px;padding:10px;border:1px solid var(--line,#e4e4ee);' +
              'border-radius:10px;background:#fff;overflow:auto;max-height:42vh"></div>',
          buttons: [
            { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
            { label: 'Готово', kind: 'btn--primary', act: 'go', onClick: function (root) {
              var tx = B.fromLines(root.querySelector('[data-tx-src]').value, item.tx);
              if (!tx.blocks.length && !tx.title) return false;
              applyTx(item, tx, color, slideRef);
            } }
          ]
        });
        var root = document.getElementById('modal-root').lastElementChild;
        var src = root.querySelector('[data-tx-src]'), view = root.querySelector('[data-tx-view]');
        function show() {
          try {
            var svg = B.previewSvg(B.fromLines(src.value, item.tx), color);
            var was = view.querySelector('img');
            if (was) URL.revokeObjectURL(was.src);
            view.innerHTML = '<img alt="" style="max-width:100%;display:block;margin:auto" src="' +
              URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) + '">';
          } catch (err) { /* недописана формула — лишаємо попередній вигляд */ }
        }
        src.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(show, 250); });
        show();
        src.focus();
      }, function () { U.toast('Немає звʼязку — правка не відкрилась', 'err'); });
  }

  /** Напис чи слайд перемалювати за змістом tx — на тому самому місці й у тому самому масштабі. */
  V.redrawTx = applyTx;
  function applyTx(item, tx, color, slideRef) {
    var B = window.Beamer;
    var made = color
      ? B.renderInk(tx, color).then(function (out) { return out.blob; })
      : B.render(tx);
    Promise.all([made.then(function (blob) { return ImgStore.ingest(blob); }),
                 ImgStore.get(item.k).then(function (b) { return b ? createImageBitmap(b) : null; })])
      .then(function (r) {
        var meta = r[0], old = r[1];
        if (!cur || cur.engine.slide !== slideRef) return;
        var e = cur.engine, a = item.a;
        // той самий масштаб: висота росте чи меншає разом зі змістом
        var h = (a[3] - a[1]) * (old ? meta.h / old.height : 1), w = h * meta.w / meta.h;
        e.snapshot();
        item.k = meta.key;
        item.r = meta.w / meta.h;
        item.a = [a[0], a[1], Math.round(a[0] + w), Math.round(a[1] + h)];
        item.tx = tx;
        if (color) item.tx.ink = color;
        e.changed(); e.render(); flushSave(); renderRail(); updateSelBar();
      }).catch(function (err) {
        console.warn('tx-edit', err);
        U.toast('Не вдалося перемалювати напис', 'err');
      });
  }

  function placeTypeset(meta, slide, strokes, b) {
    var e = cur.engine;
    var selW = b.x2 - b.x1, selH = b.y2 - b.y1;
    /* Розмір — від висоти рукопису: друкований текст має бути приблизно
       такого ж кегля, як написаний. Але не вужчий за написане. */
    var ratio = meta.w / meta.h;
    var h = Math.max(selH * 1.1, 140);
    var w = h * ratio;
    if (w < selW) { w = selW; h = w / ratio; }
    var keep = !!slide.drawings;
    var box = keep
      ? { x: b.x2 + 40, y: b.y1, w: w, h: h }
      : { x: b.x1, y: b.y1, w: w, h: h };

    e.snapshot();
    if (!keep) {
      e.slide.items = e.items().filter(function (it) { return strokes.indexOf(it) < 0; });
    }
    var item = e.placeImage(meta, box);
    if (!item) return;
    item.tx = { title: slide.title || '', blocks: slide.blocks || [], lang: slide.lang || 'uk' };
    e.setTool('select');
    e.setSelection([item]);
    e.changed();
    e.render();
    flushSave();
    renderRail();
    if (keep) U.toast('На виділеному є малюнок — рукопис лишився, слайд поруч', 'ok');
  }

  /** Виділені слайди → файл Beamer .tex (кадри — зверху вниз, зліва направо). */
  function downloadTex() {
    if (!cur) return;
    var frames = cur.engine.selection
      .filter(function (it) { return it.t === 'i' && it.tx; })
      .sort(function (a, c) { return (a.a[1] - c.a[1]) || (a.a[0] - c.a[0]); })
      .map(function (it) { return it.tx; });
    if (!frames.length) return;
    App.need('beamer').then(function () {
      var tex = window.Beamer.toTex(frames);
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([tex], { type: 'application/x-tex;charset=utf-8' }));
      a.download = 'slides-' + U.ymd(new Date()) + '.tex';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }, function () { U.toast('Немає звʼязку — файл не зібрався', 'err'); });
  }

  /* ============================================================
     Перенесення на іншу дошку
     ============================================================ */

  /* Набір, що чекає, поки відкриється інша дошка, — там його кладуть туди,
     куди покаже людина. Живе лише в памʼяті: звідки брали, прибираємо
     тільки після того, як поклали, тож скасування нічого не губить. */
  var pendingTransfer = null;

  /** Чия дошка і який урок (чи власна справа) — словами; такого немає — null. */
  function boardName(l, d) {
    if (l) {
      var st = S.get('students', l.studentId);
      return { st: st, name: st ? st.name : '—', sub: U.fmtDateTime(l.date) + (l.topic ? ' · ' + l.topic : '') };
    }
    return d && { st: null, name: d.title || 'Моя справа', sub: 'Моя справа' + (d.tag ? ' · ' + d.tag : '') };
  }

  /** Рядок переліку: дошка, яку відкриває цей урок чи справа. */
  function boardInfo(id) {
    var key = S.boardOf(id), r = boardName(S.boardLesson(key), S.get('desk', key));
    if (!r) return null;
    var stats = S.boardStats(key);
    r.id = key;
    r.slides = stats ? stats.slides : 0;
    r.items = stats ? stats.items : 0;
    return r;
  }

  /* Куди найчастіше несуть: ця сама дошка (інший слайд), найближчі уроки
     й дошки, над якими працювали нещодавно. Пошук — по всіх уроках. */
  function transferTargets(q, here, studentId) {
    var out = [], seen = {};
    function push(id, group) {
      var r = id && boardInfo(id);
      if (!r || seen[r.id]) return;
      seen[r.id] = 1;
      r.group = group;
      out.push(r);
    }
    q = String(q || '').trim().toLowerCase();
    if (q) {
      S.db().lessons.slice()
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
        .map(function (l) { return l.id; })
        .concat(S.deskItems().map(function (d) { return d.id; }))
        .forEach(function (id) {
          if (out.length >= 40) return;
          var r = boardName(S.get('lessons', id), S.get('desk', id));
          if (r && (r.name + ' ' + r.sub).toLowerCase().indexOf(q) >= 0) push(id, 'found');
        });
      return out;
    }
    if (here) push(here, 'this');
    if (studentId) {
      // учневе — спершу на його дошки: відкрита востаннє, далі решта, свіжі вгорі
      var last = S.studentBoard(studentId);
      if (last && S.getBoard(last.lessonId)) push(last.lessonId, 'student');
      S.db().lessons
        .filter(function (l) { return l.studentId === studentId && S.getBoard(l.id); })
        .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
        .slice(0, 8)
        .forEach(function (l) { push(l.id, 'student'); });
    }
    var now = Date.now();
    S.db().lessons
      .filter(function (l) {
        var t = U.toDate(l.date).getTime();
        return l.status === 'planned' && t > now - 3 * 3600e3 && t < now + 14 * 864e5 &&
          (!studentId || l.studentId === studentId);
      })
      .sort(function (a, b) { return U.toDate(a.date) - U.toDate(b.date); })
      .slice(0, 8)
      .forEach(function (l) { push(l.id, 'soon'); });
    S.allBoards().slice(0, 25).forEach(function (b) { push(b.lessonId, 'recent'); });
    return out;
  }

  /* src — що й звідки. Без нього — виділене на цій дошці. З-поза дошки
     (фото учня з Telegram) — {items, title, sub, studentId, prefer:
     {lessonId, slideId}, lastSlide: true, onPlaced}: вікно одразу на
     дошці prefer і її слайді, а «назад» — до списку дошок учня. */
  function transferDialog(src) {
    if (!src) {
      if (!cur) return;
      var payload = cur.engine.exportSelection();
      if (!payload) return;
      src = { items: payload.items, ids: payload.ids, from: cur.lessonId, fromSlide: slide().id,
        title: 'Перенести на іншу дошку',
        // скільки виділила людина; точки й побудови, що їдуть слідом, не рахуємо
        sub: U.pl(cur.engine.selection.length, 'об’єкт', 'об’єкти', 'об’єктів') };
    }
    var here = cur ? cur.lessonId : null;
    var st = { to: null, slideId: null, move: false };
    var GROUP = { 'this': 'Ця дошка', student: 'Дошки учня', soon: 'Найближчі уроки', recent: 'Недавні дошки' };

    function listHtml(rows) {
      if (!rows.length) return '<div class="xfer__none">Нічого не знайдено</div>';
      var html = '', last = null;
      rows.forEach(function (r) {
        if (r.group !== last) {
          last = r.group;
          if (GROUP[r.group]) html += '<div class="xfer__group">' + GROUP[r.group] + '</div>';
        }
        html += '<button class="xfer__row" data-xfer-board="' + U.esc(r.id) + '">' +
          (r.st ? C.avatar(r.st, 32) : '<span class="xfer__ico">' + icon('folder', 17) + '</span>') +
          '<span class="xfer__txt"><b class="truncate">' + Frac.html(r.name) + '</b>' +
            '<span class="truncate">' + Frac.html(r.sub) + '</span></span>' +
          '<span class="xfer__n">' + (r.items ? U.pl(r.slides, 'слайд', 'слайди', 'слайдів') : 'порожня') + '</span>' +
          icon('chevronR', 16) +
        '</button>';
      });
      return html;
    }

    // слайди тієї дошки; якої ще немає — матиме перший слайд із відомим номером
    function slidesOf(id) {
      var b = S.getBoard(id);
      return b && b.slides.length ? b.slides : [{ id: 'sl0-' + id, items: [], kind: 'lesson' }];
    }

    function slidesHtml(id) {
      var rows = { lesson: [], hw: [] };
      slidesOf(id).forEach(function (s) { var k = S.slideKind(s); rows[k].push({ s: s, n: rows[k].length + 1 }); });
      function tile(x, kind) {
        var here = !!src.from && id === src.from && x.s.id === src.fromSlide;
        return '<button class="xfer__slide' + (st.slideId === x.s.id ? ' is-on' : '') +
          '" data-xfer-slide="' + U.esc(x.s.id) + '">' +
          '<span class="xfer__thumb" data-thumb="' + U.esc(x.s.id) + '"></span>' +
          '<span class="xfer__cap truncate">' +
            Frac.html(x.s.title || ((kind === 'hw' ? 'ДЗ ' : 'Слайд ') + x.n)) + (here ? ' · тут' : '') +
          '</span></button>';
      }
      var html = '<div class="xfer__group">Урок</div><div class="xfer__grid">' +
        rows.lesson.map(function (x) { return tile(x, 'lesson'); }).join('') +
        '<button class="xfer__slide xfer__slide--new' + (st.slideId === 'new' ? ' is-on' : '') +
          '" data-xfer-slide="new"><span class="xfer__thumb">' + icon('plus', 22) + '</span>' +
          '<span class="xfer__cap">Новий слайд</span></button>' +
        '</div>';
      if (rows.hw.length) {
        html += '<div class="xfer__group">ДЗ</div><div class="xfer__grid">' +
          rows.hw.map(function (x) { return tile(x, 'hw'); }).join('') + '</div>';
      }
      return html;
    }

    function drawThumbs(box, id) {
      var byId = {};
      slidesOf(id).forEach(function (s) { byId[s.id] = s; });
      U.$$('[data-thumb]', box).forEach(function (el) {
        var s = byId[el.dataset.thumb];
        if (!s || !(s.items || []).length) return;
        function paint() {
          if (!el.isConnected) return;
          try { el.innerHTML = ''; el.appendChild(window.Board.renderToCanvas(s, 240)); } catch (e) { /* лишається порожнім */ }
        }
        paint();
        if (window.Board.preloadImages) window.Board.preloadImages([s]).then(paint, function () {});
      });
    }

    function go() {
      var t = {
        from: src.from, fromSlide: src.fromSlide, ids: src.ids, items: src.items, onPlaced: src.onPlaced,
        move: st.move, to: st.to, slideId: st.slideId === 'new' ? null : st.slideId, at: Date.now()
      };
      if (cur && t.to === cur.lessonId) { setTimeout(function () { beginPlacing(t); }, 0); return; }
      if (cur) flushSave();
      pendingTransfer = t;
      /* Нова дошка стає на місце цієї, а не поверх неї: інакше «Вийти»
         з неї вело б назад на дошку, з якої переносили (див. App.go).
         З-поза дошки — звичайний перехід: «Назад» повертає, звідки прийшли. */
      var l = S.boardLesson(t.to), where = '#/board/' + (l ? l.id : t.to);
      if (window.App && App.go) App.go(where, cur ? 'page' : undefined);
      else location.hash = where;
    }

    C.modal({
      title: src.title,
      sub: src.sub,
      body:
        '<div class="xfer">' +
          '<div data-step="board">' +
            '<label class="xfer__search">' + icon('search', 16) +
              '<input type="search" data-xfer-q placeholder="Учень, тема або дата" autocomplete="off"></label>' +
            '<div class="xfer__list" data-xfer-list></div>' +
          '</div>' +
          '<div data-step="slide" hidden>' +
            '<button class="xfer__back" data-xfer-back>' + icon('chevronL', 16) +
              '<span class="truncate" data-xfer-to></span></button>' +
            '<div class="xfer__slides" data-xfer-slides></div>' +
            (src.from ? '<label class="check xfer__move"><input type="checkbox" data-xfer-move>' +
              'Прибрати звідси — перенести, а не скопіювати</label>' : '') +
          '</div>' +
        '</div>',
      buttons: [
        { label: 'Скасувати', act: 'xfer-cancel' },
        { label: 'Обрати місце', kind: 'btn--primary', act: 'xfer-go', icon: 'arrowRight',
          onClick: function () {
            if (!st.to || !st.slideId) return false;
            go();
          } }
      ],
      onMount: function (wrap) {
        var list = wrap.querySelector('[data-xfer-list]');
        var q = wrap.querySelector('[data-xfer-q]');
        var goBtn = wrap.querySelector('[data-mb="xfer-go"]');
        var stepB = wrap.querySelector('[data-step="board"]');
        var stepS = wrap.querySelector('[data-step="slide"]');
        var slides = wrap.querySelector('[data-xfer-slides]');

        function sync() { goBtn.disabled = !(st.to && st.slideId); }
        function fill() { list.innerHTML = listHtml(transferTargets(q.value, here, src.studentId)); }
        function showSlides() {
          slides.innerHTML = slidesHtml(st.to);
          drawThumbs(slides, st.to);
          sync();
        }

        fill();
        sync();
        q.addEventListener('input', fill);

        function openBoard(id, slideId) {
          var info = boardInfo(id);
          st.to = id;
          /* Порожня дошка — одразу на її перший слайд; на заповненій
             безпечніше новий слайд, щоб нічого не лягло поверх. Учневе —
             на слайд, де цю дошку лишили (так просили). */
          var last = src.lastSlide && S.getBoard(id) ? S.getBoard(id).slides[S.boardStart(id)] : null;
          st.slideId = slideId || (last && last.id) || (info && info.items ? 'new' : slidesOf(id)[0].id);
          wrap.querySelector('[data-xfer-to]').innerHTML = info ? Frac.html(info.name + ' · ' + info.sub) : '';
          stepB.hidden = true;
          stepS.hidden = false;
          showSlides();
        }
        U.onClick(list, '[data-xfer-board]', function (el) { openBoard(el.dataset.xferBoard); });
        if (src.prefer && boardInfo(src.prefer.lessonId)) openBoard(src.prefer.lessonId, src.prefer.slideId);
        U.onClick(slides, '[data-xfer-slide]', function (el) {
          st.slideId = el.dataset.xferSlide;
          U.$$('[data-xfer-slide]', slides).forEach(function (b) { b.classList.toggle('is-on', b === el); });
          sync();
        });
        wrap.querySelector('[data-xfer-back]').addEventListener('click', function () {
          st.to = null; st.slideId = null;
          stepS.hidden = true;
          stepB.hidden = false;
          sync();
          q.focus();
        });
        var mv = wrap.querySelector('[data-xfer-move]');
        if (mv) mv.addEventListener('change', function (e) { st.move = e.target.checked; });
        if (stepS.hidden) setTimeout(function () { q.focus(); }, 30);
      }
    });
  }

  /** На відкритій дошці: обрати слайд і дати покласти набір, куди треба. */
  function beginPlacing(t) {
    if (!cur) return;
    var i = t.slideId ? cur.board.slides.findIndex(function (s) { return s.id === t.slideId; }) : -1;
    var made = null, back = cur.index;
    if (i >= 0) {
      if (i !== cur.index) selectSlide(i);
    } else if (!t.slideId) {
      // новий слайд — у кінець рядка уроку
      var idx = railIndexes('lesson');
      var at = idx.length ? idx[idx.length - 1] + 1 : cur.board.slides.length;
      made = S.newSlide('', 'lesson');
      cur.board.slides.splice(at, 0, made);
      markDirty();
      flushSave();
      selectSlide(at);
    }
    placeBar(true);
    var ok = cur.engine.startPlacing(t.items, function (placed) {
      placeBar(false);
      if (!placed || !placed.length) {
        // скасували — порожній слайд, зроблений під набір, не лишаємо
        var mi = made ? cur.board.slides.indexOf(made) : -1;
        if (mi >= 0 && !(made.items || []).length && cur.board.slides.length > 1) {
          cur.board.slides.splice(mi, 1);
          cur.thumbs = {};
          markDirty();
          flushSave();
          selectSlide(Math.min(back, cur.board.slides.length - 1));
        }
        refreshEmpty();
        return;
      }
      if (t.move) removeFromSource(t);
      flushSave();
      if (t.onPlaced) t.onPlaced(placed);
    });
    if (!ok) placeBar(false);
    refreshEmpty();
  }

  function placeBar(on) {
    var body = document.querySelector('.board-body');
    var bar = body && body.querySelector('[data-place-bar]');
    if (!on) { if (bar) bar.remove(); return; }
    if (!body || bar) return;
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    bar = document.createElement('div');
    bar.className = 'place-bar';
    bar.setAttribute('data-place-bar', '');
    bar.innerHTML = '<span>' + (touch
      ? 'Торкніться там, куди покласти'
      : 'Клацніть там, куди покласти · Enter — сюди · Esc — скасувати') + '</span>' +
      '<button class="btn btn--ghost btn--sm" data-act="board-place-cancel">Скасувати</button>';
    body.appendChild(bar);
  }

  // прибрати з однієї сторінки слайда; відрізки без точок ідуть слідом
  function stripItems(sl, ids) {
    var gone = {};
    ids.forEach(function (id) { gone[id] = 1; });
    var n = (sl.items || []).length;
    sl.items = (sl.items || []).filter(function (it) { return !gone[it.id]; });
    var alive = {};
    sl.items.forEach(function (it) { if (it.t === 'o' && it.id) alive[it.id] = 1; });
    sl.items = sl.items.filter(function (it) { return it.t !== 'c' || (alive[it.a1] && alive[it.a2]); });
    return sl.items.length !== n;
  }

  /* «Перенести, а не скопіювати»: прибираємо там, звідки взяли, — вже
     після того, як поклали. На тому самому слайді це крок історії
     (Ctrl+Z поверне), на іншому — звичайний запис дошки. */
  function removeFromSource(t) {
    if (t.from === cur.lessonId) {
      var i = cur.board.slides.findIndex(function (s) { return s.id === t.fromSlide; });
      if (i < 0) return;
      if (i === cur.index) { cur.engine.removeByIds(t.ids); return; }
      if (stripItems(cur.board.slides[i], t.ids)) { cur.thumbs = {}; markDirty(); renderRail(); }
      return;
    }
    var src = S.getBoard(t.from);
    var sl = src && src.slides.filter(function (s) { return s.id === t.fromSlide; })[0];
    if (!sl || !stripItems(sl, t.ids)) return;
    S.saveBoard(src);
    if (window.BoardOps) BoardOps.record(t.from, src);
  }

  /** Вставили картинки. Та сама, що щойно скопіювали з дошки, — це самі обʼєкти, а не їхній знімок. */
  function pastePictures(files) {
    var eng = cur.engine, own = files.length === 1 && eng.hasClipboard() ? ClipImage.mine(files[0]) : Promise.resolve(false);
    own.then(function (yes) {
      if (!cur || cur.engine !== eng) return;
      if (yes) eng.pasteClipboard(); else insertImageFiles(files);
    });
  }

  function insertImageFiles(files, at) {
    if (!cur) return;
    if (!window.ImgStore || !window.ImgStore.available()) {
      U.toast('Браузер не дає зберігати картинки (немає IndexedDB)', 'err');
      return;
    }

    var all = Array.prototype.slice.call(files || []);
    // PDF — сторінками-картинками в рядок
    var pdfs = all.filter(function (f) { return f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')); });
    if (pdfs.length) insertPdfFiles(pdfs, at);
    // відео й GIF — окремою дорогою: на слайд лягає обкладинка, а файл грає поверх неї
    var media = all.filter(function (f) { return f && (/^video\//.test(f.type || '') || f.type === 'image/gif'); });
    if (media.length) insertMediaFiles(media, at);
    var list = all.filter(function (f) { return f && /^image\//.test(f.type || '') && f.type !== 'image/gif'; });

    if (!list.length) {
      if (!media.length && !pdfs.length) U.toast('Це не картинка — підійдуть PNG, JPG, WebP, GIF, PDF чи відео', 'err');
      return;
    }

    // кілька фото — рівною сіткою в порядку файлів, а не віялом одне на одному
    if (list.length > 1) { insertImageGrid(window.Board.fileOrder(list), at); return; }

    // позицію фіксуємо зараз: поки картинка стискається, курсор може зʼїхати
    var spot = at || (cur.engine.lastPointer
      ? { x: cur.engine.lastPointer.x, y: cur.engine.lastPointer.y } : null);

    U.toast(list.length > 1
      ? 'Обробляю ' + U.pl(list.length, 'картинку', 'картинки', 'картинок') + '…'
      : 'Обробляю картинку…');

    var added = 0, failed = 0, bytes = 0;
    var chain = Promise.resolve();

    list.forEach(function (file, i) {
      chain = chain.then(function () {
        return window.ImgStore.ingest(file).then(function (meta) {
          if (!cur) return;
          // кожну наступну зсуваємо, щоб вони не лягали одна на одну
          var at2 = spot ? { x: spot.x + i * 28, y: spot.y + i * 28 } : null;
          cur.engine.addImage(meta, at2);
          added++;
          bytes += meta.bytes || 0;
        }).catch(function (e) {
          failed++;
          console.warn('Картинка не додалася:', file.name, e && e.message);
        });
      });
    });

    chain.then(function () {
      if (!cur) return;
      flushSave();
      renderRail();
      if (added) {
        U.toast('Додано ' + U.pl(added, 'картинку', 'картинки', 'картинок') +
          ' · ' + Math.max(1, Math.round(bytes / 1024)) + ' КБ', 'ok');
      }
      // про невдачі кажемо окремо: мовчки втрачати файли не можна
      if (failed) {
        U.toast('Не вдалося додати ' + U.pl(failed, 'файл', 'файли', 'файлів') +
          ' — можливо, це не картинки', 'err');
      }
    });
  }

  /* Кілька фото з компʼютера: однакова висота, рядками, з рівними
     проміжками, у порядку назв файлів (як у теці). Кинули мишею — лягають
     туди, куди кинули; вибрали кнопкою — висять під курсором, і клік
     кладе їх, куди треба (як матеріали). Висота стала, а не від масштабу:
     на віддаленій дошці фото не стають велетенськими. */
  var IMG_ROW_H = 520, IMG_GAP = 26;

  function insertImageGrid(files, at) {
    var host = cur, slideRef = cur.engine.slide;
    var drop = at ? cur.engine.dropPoint(at) : null;
    if (files.length > 3) U.toast('Обробляю ' + U.pl(files.length, 'картинку', 'картинки', 'картинок') + '…');
    var metas = [], failed = 0;
    var chain = Promise.resolve();
    files.forEach(function (file) {
      chain = chain.then(function () {
        if (cur !== host) return;
        return window.ImgStore.ingest(file).then(function (meta) { metas.push(meta); }, function (e) {
          failed++;
          console.warn('Картинка не додалася:', file.name, e && e.message);
        });
      });
    });
    chain.then(function () {
      if (failed) U.toast('Не вдалося додати ' + U.pl(failed, 'файл', 'файли', 'файлів') + ' — можливо, це не картинки', 'err');
      if (cur !== host || cur.engine.slide !== slideRef || !metas.length) return;
      var boxes = window.Board.gridBoxes(metas, IMG_ROW_H, IMG_GAP);
      var W = 0, H = 0;
      var items = metas.map(function (m, i) {
        var b = boxes[i];
        W = Math.max(W, b.x + b.w); H = Math.max(H, b.y + b.h);
        return { t: 'i', k: m.key, r: m.w / m.h,
                 a: [Math.round(b.x), Math.round(b.y), Math.round(b.x + b.w), Math.round(b.y + b.h)] };
      });
      if (drop) {
        cur.engine.importItems(items, Math.round(drop.x - W / 2), Math.round(drop.y - H / 2));
        flushSave();
        renderRail();
        updateSelBar();
      } else {
        beginPlacing({ items: items, slideId: slideRef.id });
      }
    });
  }

  /* PDF на дошку: кожна сторінка — окрема картинка, усі в один рядок
     праворуч від точки вставки, однакової висоти й одразу виділені —
     можна тягнути цілим рядком або розставляти поштучно. Кілька PDF —
     кожен своїм рядком нижче. Спершу питаємо, які сторінки; з довгого
     файлу типово лише перші PdfPages.MANY (підручник цілим — це хвилини
     й сотні мегабайт). */
  var pdfBusy = false;

  function insertPdfFiles(files, at) {
    if (pdfBusy) { U.toast('Попередній PDF ще розрізається', 'err'); return; }
    var host = cur, slideRef = cur.engine.slide;
    var spot = cur.engine.dropPoint(at);              // точку світу фіксуємо зараз
    var chain = Promise.resolve();
    files.forEach(function (file) {
      chain = chain.then(function () {
        if (cur !== host) return;
        return App.need('pdf')
          .then(function () { return PdfPages.open(file); })
          .then(function (doc) {
            var n = doc.numPages;
            /* Питаємо завжди: часто з файлу треба лише кілька сторінок.
               Типово — усі (а з довгого — перші PdfPages.MANY). */
            return new Promise(function (resolve) {
              C.modal({
                title: 'Які сторінки додати?',
                sub: (file.name || 'PDF') + ' · ' + U.pl(n, 'сторінка', 'сторінки', 'сторінок'),
                body: '<input class="input" data-pdf-range value="' + (n === 1 ? '1' : '1-' + Math.min(n, PdfPages.MANY)) +
                  '" style="width:100%" inputmode="numeric">' +
                  '<div class="field__hint mt-2">Наприклад: 12-18 або 3, 5, 40-42 · Enter — додати</div>',
                buttons: [
                  { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
                  { label: 'Додати', kind: 'btn--primary', act: 'go', onClick: function (root) {
                      var pages = PdfPages.parseRange(root.querySelector('[data-pdf-range]').value, n);
                      if (!pages.length) { U.toast('Таких сторінок у файлі немає', 'err'); return false; }
                      resolve(placePdf(doc, pages, file));
                    } }
                ]
              });
              // одразу друкувати: поле вже виділене, Enter — «Додати»
              var fld = document.querySelector('[data-pdf-range]');
              if (fld) {
                fld.focus(); fld.select();
                fld.addEventListener('keydown', function (ev) {
                  if (ev.key !== 'Enter') return;
                  ev.preventDefault();
                  var go = fld.closest('.modal').querySelector('[data-mb="go"]');
                  if (go) go.click();
                });
              }
            });
          })
          .catch(function (err) {
            console.warn('PDF не додався:', file.name, err);
            U.toast(PdfPages.whyFailed(err, file.name, (err && err.stage) || 'open'), 'err');
          });
      });
    });

    function placePdf(doc, pages, file) {
      pdfBusy = true;
      if (pages.length > 3) U.toast('Розрізаю «' + (file.name || 'PDF') + '» на сторінки…');
      var metas = [];
      var each = Promise.resolve();
      pages.forEach(function (num) {
        each = each.then(function () {
          if (cur !== host) return;
          return PdfPages.pageImage(doc, num)
            .then(function (img) { return ImgStore.ingest(img.file); })
            .then(function (meta) { metas.push(meta); });
        });
      });
      return each.then(function () {
        if (cur !== host || cur.engine.slide !== slideRef || !metas.length) return;
        var e = cur.engine;
        var H = PdfPages.PAGE_H;
        var boxes = PdfPages.place(metas, spot);
        e.snapshot();
        var items = metas.map(function (m, i) { return e.placeImage(m, boxes[i]); }).filter(Boolean);
        e.setTool('select');
        e.setSelection(items);
        e.changed();
        // увесь рядок у кадрі: віддаляємо, якщо не вліз; наближаємо не далі 100 %
        var last = boxes[boxes.length - 1];
        e.showBounds({ x1: boxes[0].x, y1: boxes[0].y, x2: last.x + last.w, y2: last.y + last.h }, 1);
        e.render();
        flushSave();
        renderRail();
        updateSelBar();
        spot = { x: spot.x, y: spot.y + H * 1.15 };      // наступний PDF — рядком нижче
      }).then(function () { pdfBusy = false; doc.destroy(); },
              function (err) {
                pdfBusy = false; doc.destroy();
                if (err && typeof err === 'object') { try { err.stage = 'pages'; } catch (e) {} }
                throw err;
              });
    }
  }

  /* Відео чи GIF на дошку. Сам файл кладемо як є (it.m), а на слайд —
     кадр-обкладинку звичайною картинкою (it.k): так його можна рухати,
     масштабувати, і він їде учневі так само, як фото. Пустити — кнопкою
     «Відтворити» на панелі над виділеним. */
  var MEDIA_BIG = 50 * 1048576;

  function posterOf(file) {
    if (file.type === 'image/gif') return Promise.resolve(file);   // перший кадр GIF дасть сам ingest
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var v = document.createElement('video');
      var done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        if (!ok) { URL.revokeObjectURL(url); reject(new Error('кадр не взявся')); return; }
        var c = document.createElement('canvas');
        c.width = v.videoWidth || 640; c.height = v.videoHeight || 360;
        try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch (e) {}
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (!b) { reject(new Error('кадр не взявся')); return; }
          var f;
          try { f = new File([b], 'poster.jpg', { type: 'image/jpeg' }); } catch (e) { f = b; }
          resolve(f);
        }, 'image/jpeg', 0.85);
      }
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadeddata = function () {
        try { v.currentTime = Math.min(0.5, (v.duration || 1) / 3); } catch (e) { finish(true); }
      };
      v.onseeked = function () { finish(true); };
      v.onerror = function () { finish(false); };
      setTimeout(function () { finish(v.readyState >= 2); }, 8000);
      v.src = url;
    });
  }

  function insertMediaFiles(files, at) {
    var spot = at || (cur.engine.lastPointer ? { x: cur.engine.lastPointer.x, y: cur.engine.lastPointer.y } : null);
    if (files.some(function (f) { return f.size > MEDIA_BIG; })) {
      U.toast('Файл понад 50 МБ сервер може не прийняти — тоді він буде лише на цьому пристрої', 'err');
    }
    var chain = Promise.resolve();
    files.forEach(function (file, i) {
      chain = chain.then(function () {
        var key = 'med_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        return window.ImgStore.put(key, file)
          .then(function () { return posterOf(file); })
          .then(function (poster) { return window.ImgStore.ingest(poster); })
          .then(function (meta) {
            if (!cur) return;
            var at2 = spot ? { x: spot.x + i * 28, y: spot.y + i * 28 } : null;
            var item = cur.engine.addImage(meta, at2);
            if (!item) return;
            item.m = key;
            item.mt = file.type || 'video/mp4';
            cur.engine.changed();
            cur.engine.render();
          })
          .catch(function (e) {
            console.warn('Відео не додалося:', file.name, e && e.message);
            U.toast('Не вдалося додати ' + file.name, 'err');
          });
      });
    });
    chain.then(function () {
      if (!cur) return;
      flushSave();
      renderRail();
      updateSelBar();
    });
  }

  /* ============================================================
     Введення тексту прямо на полотні
     ============================================================ */

  function openTextInput(world, screen, kind) {
    var body = document.querySelector('.board-body');
    if (!body) return;

    /* Пальцем чи стилусом телефона рушій кличе нас, коли їх підняли (див.
       textOnLift у board.js), — це дія людини, і лише тоді iPhone відкриває
       клавіатуру. Тоді й фокус — одразу (lifted). А як поводиться поле —
       залежить від пристрою, а не від того, чим торкнулись: клавіатура на
       екрані (softKb) — лише на телефоні й планшеті. Перо графічного
       планшета на компʼютері — як миша: «Ввід» ставить напис, як було. */
    var lifted = window.Board && Board.textOnLift ? Board.textOnLift(kind) : (!!kind && kind !== 'mouse');
    var softKb = fingers();

    var old = body.querySelector('.board-text-input');
    if (old && old._commit) {
      var typed = /\S/.test(old.value || '');
      old._commit();
      /* Пальцем дотик поруч із набраним — це «готово», а не «ще одне поле
         тут»: iPhone, торкнувшись полотна, поле сам не відпускає, і досі
         кожне «готово» відкривало нове порожнє. Порожнє ж поле просто
         переїжджає туди, куди торкнулись. Мишею — як було: клік деінде
         записує набране й одразу починає наступний напис. */
      if (softKb && typed) return;
    }

    var ta = document.createElement('textarea');
    ta.className = 'board-text-input';
    ta.rows = 1;
    var size = cur.engine.fontSize * cur.engine.scale;
    var left = screen.x, top = screen.y - size;
    if (softKb) {
      /* Телефон: поле не вилазить за край екрана — інакше набране ховалося
         б праворуч, а клавіатура вже закрила низ. Сам напис ляже там, де
         торкнулись. */
      var bw = body.clientWidth;
      ta.style.maxWidth = Math.max(120, bw - 16) + 'px';
      left = Math.max(8, Math.min(left, bw - 168));
      top = Math.max(8, top);
      // підпис клавіші «Ввід» — «новий рядок»: готово — дотик повз поле або «Готово» над клавіатурою
      ta.setAttribute('enterkeyhint', 'enter');
    }
    ta.style.left = left + 'px';
    ta.style.top = top + 'px';
    ta.style.fontSize = Math.max(11, size) + 'px';
    ta.style.color = cur.engine.color;
    ta.placeholder = 'Текст…';
    body.appendChild(ta);

    function grow() {
      ta.style.height = 'auto';
      ta.style.height = (ta.scrollHeight + 2) + 'px';
    }
    ta.addEventListener('input', grow);

    var done = false, armed = false;

    function cleanup() {
      if (cur && cur.vvOff === unlift) cur.vvOff = null;
      unlift();
    }
    function commit() {
      if (done) return;
      done = true;
      cleanup();
      var v = ta.value.replace(/\s+$/, '');
      ta.remove();
      if (v && cur) cur.engine.addText(world, v);
    }
    function cancel() {
      if (done) return;
      done = true;
      cleanup();
      ta.remove();
    }
    ta._commit = commit;

    /* Закриваємо по blur лише після «озброєння» — інакше стандартна дія
       mousedown, що знімає фокус одразу, закрила б поле порожнім.
       Озброюємось за таймером, а не по події focus: у деяких станах
       (наприклад, коли вікно браузера не активне) focus не приходить,
       і текст губився б при переході до іншого елемента. */
    ta.addEventListener('focus', function () { armed = true; });
    ta.addEventListener('blur', function () { if (armed) commit(); });

    ta.addEventListener('keydown', function (e) {
      e.stopPropagation();
      /* На клавіатурі телефона немає Shift+Enter, тож «Ввід» там — новий
         рядок, як у будь-якому полі для тексту. Інакше напис у два рядки
         пальцем не набрати взагалі. */
      if (e.key === 'Enter' && !e.shiftKey && !softKb) { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    });

    /* Клавіатура телефона наїжджає на полотно, не зменшуючи його. Якщо поле
       опинилось під нею — піднімаємо креслення разом із полем рівно на
       стільки, щоб його було видно. Напис однаково ляже туди, де торкнулись. */
    var vv = softKb ? window.visualViewport : null;
    function lift() {
      if (done || !vv || !cur) return;
      var r = ta.getBoundingClientRect();
      var over = r.bottom - (vv.offsetTop + vv.height) + 12;
      // не вище за верх полотна: поле має лишитися на екрані
      var room = r.top - body.getBoundingClientRect().top - 8;
      over = Math.min(over, room);
      if (over <= 1) return;
      var e = cur.engine;
      e.cam.y += over / e.scale;
      e.viewChanged();
      ta.style.top = (parseFloat(ta.style.top) - over) + 'px';
    }
    function unlift() { if (vv) vv.removeEventListener('resize', lift); }
    if (vv) {
      if (cur.vvOff) cur.vvOff();          // попереднє поле вже закрите — його слухача прибираємо
      vv.addEventListener('resize', lift);
      cur.vvOff = unlift;
    }

    if (lifted) {
      /* Пальцем — фокус одразу, у тій самій дії людини: фокус із таймера
         iPhone ігнорує, і клавіатура не відкривалась. Таймер нижче —
         запасний, для браузерів, що таки скасують цей фокус. */
      ta.focus();
      lift();
    }

    /* Фокус — наступним тіком. Синхронний focus() браузер скасовує,
       завершуючи обробку mousedown, і поле закривалося б порожнім. */
    setTimeout(function () {
      if (done) return;
      if (document.activeElement !== ta) ta.focus();
      armed = true;
    }, 0);
    grow();
  }

  /* ============================================================
     Клавіатура
     ============================================================ */

  /* Яку літеру натиснули — за місцем на клавіатурі, а не за тим, що вона
     друкує: в українській розкладці Z — це «я», а F — «а». */
  function letterOf(e) { return (/^Key([A-Z])$/.test(e.code) ? e.code.charAt(3) : e.key).toLowerCase(); }

  /** ← і → ведуть точку виділеного тригонометричного кола на π/12 (число — до сусіднього табличного). */
  function stepCircle(e, eng) {
    var it = eng.selection.length === 1 && eng.selection[0], way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!way || it.t !== 'u') return;
    e.preventDefault();
    eng.setTrig(it, { th: Trig.step(Trig.of(it).th, way, it.fn) });
  }

  function onKey(e) {
    if (!cur) return;
    if (e.target && e.target.matches && e.target.matches('input, textarea, select')) return;
    var mr = document.getElementById('modal-root');
    if (mr && !mr.hidden) return;

    var eng = cur.engine;

    if (e.key === ' ') { eng.spaceDown = true; eng.canvas.style.cursor = 'grab'; return; }

    // поки набір з іншої дошки висить під вказівником, решта клавіш не діє
    if (eng.placing) {
      if (e.key === 'Escape') { e.preventDefault(); eng.cancelPlacing(); }
      else if (e.key === 'Enter') { e.preventDefault(); eng.placeHere(); }
      return;
    }

    if (e.ctrlKey || e.metaKey) {
      var k = letterOf(e);
      if (k === 'z') {
        e.preventDefault();
        if (e.shiftKey) eng.redo(); else eng.undo();
        refreshUndo(); refreshEmpty(); scheduleThumb();
        return;
      }
      if (k === 'y') { e.preventDefault(); eng.redo(); refreshUndo(); refreshEmpty(); scheduleThumb(); return; }
      if (k === 'a') { e.preventDefault(); eng.selectAll(); return; }
      if (e.key === ']' || e.key === '}') { e.preventDefault(); stepFont(1); return; }
      if (e.key === '[' || e.key === '{') { e.preventDefault(); stepFont(-1); return; }
      // копіювання й дублювання — мовчки, як скрізь: дубль і так видно виділеним
      if (k === 'c') {
        if (copySelected()) e.preventDefault();
        return;
      }
      if (k === 'd') {
        e.preventDefault();
        eng.duplicateSelection();
        return;
      }
      return;   // Ctrl+V ловить обробник paste
    }
    if (e.altKey) return;

    var map = { v: 'select', p: 'pen', e: 'eraser', t: 'text', s: 'shape',
                l: 'line', a: 'arrow', n: 'numline', j: 'solid', o: 'point', c: 'link', h: 'hand',
                u: 'arc', z: 'laser', b: 'poly' };
    var kk = letterOf(e);
    if (kk === 'g' || kk === 'k') { e.preventDefault(); columnToggle('graph'); return; }      // K — колишня «Координатна площина»
    if (kk === 'f') { e.preventDefault(); columnToggle('figure'); return; }
    if (kk === 'q') { e.preventDefault(); columnToggle('formula'); return; }
    if (map[kk]) { e.preventDefault(); setTool(map[kk]); return; }
    if (kk === 'r') { e.preventDefault(); eng.setShape('rect'); renderOpts(); return; }
    // «O» зайнята точкою (див. map вище) — коло обирається в панелі фігур
    if (kk === 'm') { e.preventDefault(); toggleMeasures(); return; }

    stepCircle(e, eng);
    if (e.key === 'Enter' && eng.polyEnd()) { e.preventDefault(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (eng.polyBack() || eng.deleteSelection()) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (eng.cancelArc() || eng.cancelPoly()) return;     // недомальована дуга чи фігура — лише її
      if (eng.selection.length) { eng.clearSelection(); eng.render(); return; }
      document.querySelector('[data-act="board-exit"]').click();
      return;
    }
    if (e.key === '+' || e.key === '=') { e.preventDefault(); eng.zoomBy(1.2); return; }
    if (e.key === '-' || e.key === '_') { e.preventDefault(); eng.zoomBy(1 / 1.2); return; }
    if (e.key === '0') { e.preventDefault(); eng.resetView(); return; }
    // гортаємо свій рядок, а не перескакуємо з уроку в ДЗ посеред пояснення
    if (e.key === 'PageDown') { e.preventDefault(); stepSlide(1); return; }
    if (e.key === 'PageUp') { e.preventDefault(); stepSlide(-1); return; }
  }

  window.addEventListener('keyup', function (e) {
    if (e.key === ' ' && cur) {
      cur.engine.spaceDown = false;
      cur.engine.applyCursor();
    }
  });

  /* ============================================================
     Дії
     ============================================================ */

  /**
   * Діапазон і крок числової осі.
   *
   * Три числа, бо саме їх і міняють: від, до, крок. Решта — підписи,
   * ділення, стрілка — рахується сама, і питати про це означало б
   * перекладати на людину роботу програми.
   */
  /**
   * Що не так із числами осі. Порожній рядок означає «все гаразд».
   *
   * Найважливіший тут третій випадок. «Крок» природно прочитати як
   * «кількість ділень», і тоді на діапазоні від −5 до 5 з'являється крок
   * 100 — а вісь виходить порожня, бо в десятку сто не вміщається жодного
   * разу. Тому повідомлення не просто відмовляє, а називає те число, яке
   * людина насправді мала на увазі.
   */
  function numlineProblem(from, to, step) {
    if (!isFinite(from) || !isFinite(to)) return 'Введіть числа для «Від» і «До»';
    if (!(to > from)) return '«До» має бути більше за «Від»';
    if (!(step > 0)) return 'Крок має бути додатним';

    var span = to - from;
    if (step > span) {
      var want = trimNum(span / 100);
      return 'Крок ' + trimNum(step) + ' більший за весь діапазон (' + trimNum(span) +
        ') — жодного ділення не вийде. Крок — це відстань між поділками. ' +
        'Для ста ділень тут потрібен крок ' + want;
    }
    if (span / step > 400) return 'Забагато ділень — збільште крок';
    return '';
  }

  /** Коротке число без хвоста нулів: 0.1, а не 0.10000000000000001. */
  function trimNum(n) {
    if (!isFinite(n)) return '?';
    return String(Math.round(n * 1e6) / 1e6);
  }

  /**
   * Прочитати число з поля, де дозволено писати дробом.
   *
   * Приймає «0.5», «1/3», «-2/3» і мішане «1 1/2». Кома як десятковий
   * роздільник — теж: на українській розкладці її натискають частіше за
   * крапку, і мовчазне NaN через це виглядало б як зламане поле.
   */
  function numValue(text) {
    var s = String(text == null ? '' : text).trim().replace(/,/g, '.').replace(/\s+/g, ' ');
    if (!s) return NaN;

    var mixed = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
      var whole = Number(mixed[1]), den0 = Number(mixed[3]);
      if (!den0) return NaN;
      var part = Number(mixed[2]) / den0;
      return whole < 0 ? whole - part : whole + part;
    }

    var frac = s.match(/^(-?\d*\.?\d+)\s*\/\s*(-?\d*\.?\d+)$/);
    if (frac) {
      var den = Number(frac[2]);
      return den ? Number(frac[1]) / den : NaN;
    }

    if (/^-?\d*\.?\d+$/.test(s)) return Number(s);

    /* Усе складніше віддаємо обчислювачу формул: sqrt(5), pi/3, log2(8),
       2^(1/3). Інакше такі числа неможливо було б поставити на пряму —
       а саме вони й стоять у задачах про корені та логарифми. */
    if (window.Plot && Plot.compile) {
      var r = Plot.compile(s);
      if (r.f) {
        var v = r.f(0);
        if (isFinite(v)) return v;
      }
    }
    return NaN;
  }

  /**
   * Як показати збережене число в полі.
   *
   * Десятковим — коли він записує число точно. Інакше дробом: ⅓ у полі як
   * «0.333333» при наступному «Застосувати» збереглося б саме таким, і
   * підписи дробами мовчки перетворилися б на десяткові.
   */
  function numText(v) {
    if (v == null || !isFinite(v)) return '';
    var t = trimNum(v);
    if (Number(t) === v) return t;
    var f = window.Board && Board.toFraction ? Board.toFraction(v) : null;
    return (f && f.d !== 1) ? f.n + '/' + f.d : String(v);
  }

  function numFmtOf(it) {
    var f = it && it.fmt;
    return (f === 'frac' || f === 'both' || f === 'both-dec' ||
            f === 'pi' || f === 'root' || f === 'auto') ? f : 'dec';
  }

  /** Що вийде з цих чисел — видно ще до натискання «Застосувати». */
  function numlinePreview(from, to, step, fmt) {
    var bad = numlineProblem(from, to, step);
    if (bad) return '<span style="color:var(--red-ink)">' + U.esc(bad) + '</span>';

    // підписи — ті самі, що намалює дошка; другий рядок підпису тут у дужках
    function label(v) {
      return Board.tickLines(v, step, fmt).map(function (l, i) { return i ? ' (' + Frac.html(l.s) + ')' : Frac.html(l.s); }).join('');
    }

    var count = Math.round((to - from) / step);
    var sample = [];
    for (var k = 0; k <= count && sample.length < 4; k++) {
      sample.push(label(from + k * step));
    }
    // якщо показали не всі — кінець осі має бути видно, інакше число поділок
    // і перелік суперечать одне одному
    var tail = sample.length <= count ? ' … ' + label(to) : '';

    return '<b>' + U.pl(count + 1, 'поділка', 'поділки', 'поділок') + '</b>: ' +
      sample.join(', ') + tail;
  }

  /**
   * Налаштування координатної площини.
   *
   * Формула перевіряється просто під час набирання: порожній графік без
   * пояснення — найгірше, що може статися, бо не видно, чи справа в формулі,
   * чи у вікні.
   */
  /**
   * Яке тіло, під яким кутом і з якими підписами.
   *
   * Кути числами — на додачу до маркера обертання: «поверни рівно на 45»
   * мишею не зробиш, а на уроці це трапляється постійно.
   */
  function solidDialog(it) {
    var K = window.Solids ? Solids.KINDS : {};
    var list = Object.keys(K);

    function tiles() {
      return '<div class="solid-grid">' + list.map(function (k) {
        return '<button type="button" class="solid-tile' + (it.k === k ? ' is-on' : '') +
          '" data-kind="' + k + '">' + U.esc(K[k].label) + '</button>';
      }).join('') + '</div>';
    }

    C.modal({
      title: 'Стереометрія',
      sub: 'тіло, кути й підписи',
      wide: true,
      body:
        tiles() +
        '<div class="field-row" style="margin-top:14px">' +
          C.field('Поворот, °', C.input('yaw', Math.round(it.yaw || 0), 'type="number" step="5"')) +
          C.field('Нахил, °', C.input('pitch', Math.round(typeof it.pitch === 'number' ? it.pitch : 22),
            'type="number" step="5" min="-80" max="80"')) +
        '</div>' +
        '<div class="check-row">' +
          '<label class="check"><input type="checkbox" name="lb"' + (it.lb !== 0 ? ' checked' : '') +
            '><span>Підписи вершин</span></label>' +
          '<label class="check"><input type="checkbox" name="hid"' + (it.hid !== 0 ? ' checked' : '') +
            '><span>Невидимі ребра пунктиром</span></label>' +
          '<label class="check"><input type="checkbox" name="live"' + (it.live ? ' checked' : '') +
            '><span>Учень може обертати</span></label>' +
        '</div>' +
        '<div class="field__hint" style="margin-top:10px">Тіло можна обертати й мишею — ' +
        'помаранчевий маркер над ним: убік крутить, вгору-вниз нахиляє. ' +
        'Зелені маркери на вершинах тягнуть саму вершину: мишею — у площині ' +
        'екрана, із Shift — угору-вниз по висоті.' +
        (it.mv && Object.keys(it.mv).length
          ? ' <button type="button" class="btn btn--ghost btn--sm" data-reset-mv ' +
            'style="margin-top:8px">Повернути правильну форму</button>'
          : '') + '</div>' +
        '<div data-solid-extra></div>',
      onMount: function (root) {
        var extra = root.querySelector('[data-solid-extra]');

        /* Побудови й переріз показуємо лише для многогранників: у кулі
           немає ні вершин, ні граней, тож і різати її через три вершини
           нема через що. */
        function renderExtra(kind) {
          var d = K[kind];
          if (!d || !window.Solids) { extra.innerHTML = ''; return; }

          /* У кулі, циліндра й конуса граней немає, тож переріз через три
             вершини до них не застосовний. Зате саме для них у школі
             потрібні два свої: осьовий і паралельний основі. */
          if (d.round) {
            var cur0 = (it.rsec && it.rsec.k) || '';
            extra.innerHTML =
              '<div class="dim-sep" style="margin:16px 0 12px"></div>' +
              '<div class="board-opts__label" style="margin-bottom:8px">Переріз</div>' +
              '<div class="field-row">' +
                C.field('', C.select('rk', cur0, [
                  { value: '', label: 'Без перерізу' },
                  { value: 'axial', label: Solids.RSEC.axial },
                  { value: 'parallel', label: Solids.RSEC.parallel }
                ])) +
                C.field('Висота, % від низу',
                  C.input('rt', Math.round(((it.rsec && it.rsec.t) || 0.5) * 100),
                          'type="number" min="2" max="98" step="5"')) +
              '</div>' +
              '<div class="field__hint">Висота стосується лише перерізу, ' +
              'паралельного основі. Осьовий проходить через вісь і збігається з ' +
              'обрисом тіла — тому він залитий, інакше його не було б видно.</div>';
            return;
          }

          var have = {};
          (it.cons || []).forEach(function (c) { have[c.k] = 1; });

          var opts = Board.solidPoints(it, kind).map(function (p) {
            return { value: p.id, label: p.name };
          });
          var picked = (it.sec && it.sec.length === 3) ? it.sec
            : [opts[0] && opts[0].value, opts[1] && opts[1].value, opts[2] && opts[2].value];

          extra.innerHTML =
            '<div class="dim-sep" style="margin:16px 0 12px"></div>' +
            '<div class="board-opts__label" style="margin-bottom:8px">Побудови</div>' +
            '<div class="check-row">' +
              Object.keys(Solids.CONS).map(function (ck) {
                return '<label class="check"><input type="checkbox" name="c_' + ck + '"' +
                  (have[ck] ? ' checked' : '') + '><span>' + U.esc(Solids.CONS[ck]) +
                  '</span></label>';
              }).join('') +
            '</div>' +
            '<div class="board-opts__label" style="margin:16px 0 8px">Переріз через три точки</div>' +
            '<div class="field-row field-row--4">' +
              C.field('', C.select('s1', picked[0], opts)) +
              C.field('', C.select('s2', picked[1], opts)) +
              C.field('', C.select('s3', picked[2], opts)) +
              C.field('', '<label class="check" style="padding-top:9px">' +
                '<input type="checkbox" name="secOn"' + (it.sec && it.sec.length === 3 ? ' checked' : '') +
                '><span>Показати</span></label>') +
            '</div>' +
            '<div data-sec-note class="field__hint"></div>';

          function note() {
            var vv = C.readForm(root);
            var box = extra.querySelector('[data-sec-note]');
            if (!box) return;
            var r = Solids.section(kind, [vv.s1, vv.s2, vv.s3]);
            /* Число тут — частина слова («6-кутник»), а не окрема кількість,
               тож відмінювати нічого не треба: «6-кутників» — це нісенітниця. */
            box.innerHTML = r
              ? 'Вийде ' + r.poly.length + '-кутник.'
              : '<span style="color:var(--red-ink)">Ці три точки лежать на одній прямій — ' +
                'площину через них не провести.</span>';
          }
          U.$$('select', extra).forEach(function (sel) { sel.addEventListener('change', note); });
          note();
        }

        U.onClick(root, '[data-reset-mv]', function (el) {
          cur.engine.snapshot();
          delete it.mv;
          cur.engine.changed();
          el.disabled = true;
          el.textContent = 'Повернуто';
        });

        U.onClick(root, '[data-kind]', function (el) {
          U.$$('[data-kind]', root).forEach(function (b) { b.classList.remove('is-on'); });
          el.classList.add('is-on');
          root.setAttribute('data-picked', el.dataset.kind);
          var d = K[el.dataset.kind];
          if (d && d.yaw0 != null) root.querySelector('[name="yaw"]').value = d.yaw0;
          renderExtra(el.dataset.kind);
        });

        renderExtra(it.k || 'cube');
      },
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Застосувати', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var vv = C.readForm(root);
            var picked = root.getAttribute('data-picked') || it.k || 'cube';
            if (!K[picked]) { U.toast('Такого тіла немає', 'err'); return false; }

            cur.engine.snapshot();
            if (picked !== (it.k || 'cube')) { it.vn = null; Board.fold(it); }      // в іншого тіла інші вершини й інша розгортка
            it.k = picked;
            it.yaw = Number(vv.yaw) || 0;
            it.pitch = Math.max(-80, Math.min(80, Number(vv.pitch) || 0));
            it.lb = vv.lb ? 1 : 0;
            it.hid = vv.hid ? 1 : 0;
            it.live = vv.live ? 1 : 0;

            var cons = [];
            if (window.Solids) {
              Object.keys(Solids.CONS).forEach(function (ck) {
                if (vv['c_' + ck]) cons.push({ k: ck, i: 0 });
              });
            }
            it.cons = cons;
            it.sec = (vv.secOn && vv.s1 && vv.s2 && vv.s3) ? [vv.s1, vv.s2, vv.s3] : null;
            it.rsec = vv.rk
              ? { k: vv.rk, t: Math.max(0.02, Math.min(0.98, (Number(vv.rt) || 50) / 100)) }
              : null;

            cur.engine.changed();
          } }
      ]
    });
  }

  function planeDialog(it) {
    var first = Board.graphFns(it)[0], own = !first || !(first.rel || first.op || Board.params(it).length);      // нерівності, рівняння й літери правлять у панелі «Графік»
    function chk(name, on, label) {
      return '<label class="check"><input type="checkbox" name="' + name + '"' +
        (on ? ' checked' : '') + '><span>' + label + '</span></label>';
    }

    C.modal({
      title: 'Координатна площина',
      sub: 'формула, вікно й що показувати',
      wide: true,
      body:
        (own ? C.field('Формула f(x)', C.input('ex', it.ex == null ? 'x^2' : it.ex, 'inputmode="text"'),
          'Можна писати як звично: x^2-3x+1, 2sin(x), sqrt(x), 1/x') +
        '<div data-plane-check style="margin:-4px 0 14px;line-height:1.5"></div>' : '') +

        '<div class="board-opts__label" style="margin:6px 0 8px">Вікно</div>' +
        '<div class="field-row field-row--4">' +
          C.field('x від', C.input('xa', it.xa, 'inputmode="text"')) +
          C.field('x до', C.input('xb', it.xb, 'inputmode="text"')) +
          C.field('y від', C.input('ya', it.ya, 'inputmode="text"')) +
          C.field('y до', C.input('yb', it.yb, 'inputmode="text"')) +
        '</div>' +

        '<div class="board-opts__label" style="margin:6px 0 8px">Точки на графіку</div>' +
        '<div class="field-row field-row--3">' +
          C.field('x₁', C.input('p1', Board.planePoints(it)[0], 'inputmode="text"')) +
          C.field('x₂', C.input('p2', Board.planePoints(it)[1], 'inputmode="text"')) +
          C.field('', '<div class="field__hint" style="padding-top:9px">Точки ' +
            'можна просто тягнути мишею на самій площині.</div>') +
        '</div>' +

        '<div class="board-opts__label" style="margin:6px 0 8px">Показувати</div>' +
        '<div class="check-row">' +
          chk('grid', it.grid !== 0, 'Сітку') +
          chk('nums', it.nums !== 0, 'Числа на осях') +
          chk('pts', it.pts !== 0, 'Точки й проєкції') +
          chk('hlab', it.hlab !== 0, 'Приріст h') +
          chk('sec', !!it.sec, 'Січну через дві точки') +
          chk('tan', !!it.tan, 'Дотичну в x₁') +
          chk('quot', !!it.quot, 'Різницеве відношення') +
          chk('integ', !!it.integ, 'Визначений інтеграл — площа') +
          chk('live', !!it.live, 'Учень може рухати точку') +
        '</div>' +
        '<div class="field-row" style="margin-top:10px">' +
          C.field('Інтеграл від', C.input('ia', it.ia != null ? it.ia : it.xa, 'inputmode="text"')) +
          C.field('до', C.input('ib', it.ib != null ? it.ib : it.xb, 'inputmode="text"')) +
        '</div>' +
        '<div class="field__hint">Площа рахується між графіком і віссю: там, де ' +
        'крива нижча за нуль, вона віднімається — така частина фарбується червоним. ' +
        'Число видно в кутку.</div>',
      onMount: function (root) {
        var box = root.querySelector('[data-plane-check]');
        function refresh() {
          var r = formula(C.readForm(root).ex);
          box.innerHTML = r.err
            ? '<span style="color:var(--red-ink)">' + U.esc(r.err) + '</span>'
            : '<span class="muted">Формула читається: f(1) = ' +
              U.esc(String(Math.round(r.f(1) * 1000) / 1000)) + ', f(2) = ' +
              U.esc(String(Math.round(r.f(2) * 1000) / 1000)) + '</span>';
        }
        if (!own) return;
        var inp = root.querySelector('[name="ex"]');
        inp.addEventListener('input', refresh);
        refresh();
      },
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Застосувати', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root), n = planeNumbers(v), ex = own ? v.ex : it.ex;
            var err = own && ex ? formula(ex).err || n.err : n.err;      // порожньо — самі осі
            if (err) { U.toast(err, 'err'); return false; }

            cur.engine.snapshot();
            it.ex = ex;
            if (PLANE_EDGES.some(function (k) { return it[k] !== n[k]; })) it.auto = 0;
            PLANE_EDGES.concat('p1', 'p2', 'ia', 'ib').forEach(function (k) { it[k] = n[k]; });
            if (v.pts && ['sec', 'quot', 'hlab'].some(function (k) { return v[k]; })) it.one = 0;      // січній потрібні обидві точки
            ['grid', 'nums', 'pts', 'hlab', 'sec', 'tan', 'quot', 'integ', 'live'].forEach(function (k) {
              it[k] = v[k] ? 1 : 0;
            });
            cur.engine.changed();
          } }
      ]
    });
  }
  var PLANE_EDGES = ['xa', 'xb', 'ya', 'yb'];
  function formula(ex) { return window.Plot ? Plot.compile(ex) : { err: 'Модуль формул не завантажився' }; }
  /** Числа з вікна «Координатна площина»: межі, точки й площа — у межах x; err — чого бракує. */
  function planeNumbers(v) {
    var n = {};
    function within(k, dflt) { var x = numValue(v[k]); return isNaN(x) ? dflt : Math.max(n.xa, Math.min(n.xb, x)); }
    PLANE_EDGES.forEach(function (k) { n[k] = numValue(v[k]); });
    n.p1 = within('p1', NaN); n.p2 = within('p2', NaN);
    n.ia = within('ia', n.xa); n.ib = within('ib', n.xb);
    n.err = !(n.xb > n.xa) ? 'По x: «до» має бути більше за «від»' : !(n.yb > n.ya) ? 'По y: «до» має бути більше за «від»' :
      isNaN(n.p1 + n.p2) ? 'x₁ і x₂ мають бути числами' : '';
    return n;
  }

  /**
   * Нерівність на числовій прямій — метод інтервалів.
   *
   * Вводиться так, як стоїть у задачі: вираз і знак. Далі програма робить
   * те саме, що робить рука на дошці, — знаходить нулі й розриви, ставить
   * точки, розставляє знаки й підкреслює відповідь. Вручну теж можна: не
   * кожна нерівність зводиться до одного виразу.
   */
  function ineqDialog(it) {
    C.modal({
      title: 'Нерівність на прямій',
      sub: 'метод інтервалів',
      wide: true,
      body:
        '<div class="field-row" style="grid-template-columns:3fr 1fr">' +
          C.field('Вираз', C.input('ex', it.ex || 'x^2-5x+6', 'inputmode="text"'),
            'Ліва частина, коли справа нуль: x^2-5x+6, (x-1)/(x-2), (x+3)(x-4)') +
          C.field('Знак', C.select('op', it.op || '>', [
            { value: '>', label: '> 0' }, { value: '>=', label: '≥ 0' },
            { value: '<', label: '< 0' }, { value: '<=', label: '≤ 0' }
          ])) +
        '</div>' +
        '<div data-ineq-out style="margin:2px 0 14px;line-height:1.6"></div>' +
        '<div class="check-row">' +
          '<label class="check"><input type="checkbox" name="showSigns"' +
            (it.showSigns !== 0 ? ' checked' : '') + '><span>Знаки + і − між точками</span></label>' +
          '<label class="check"><input type="checkbox" name="fit"' +
            ' checked><span>Підігнати діапазон осі під точки</span></label>' +
        '</div>' +
        '<div class="field__hint" style="margin-top:10px">Нулі й розриви шукаються перебором, ' +
        'тож розкладати на множники не потрібно. Розрив ніколи не входить у відповідь, ' +
        'навіть при знаку ≥.</div>',
      onMount: function (root) {
        var box = root.querySelector('[data-ineq-out]');
        function refresh() {
          var v = C.readForm(root);
          var r = window.Plot ? Plot.compile(v.ex) : { err: 'Модуль формул не завантажився' };
          if (r.err) {
            box.innerHTML = '<span style="color:var(--red-ink)">' + U.esc(r.err) + '</span>';
            return null;
          }
          var lo = typeof it.from === 'number' ? it.from : -5;
          var hi = typeof it.to === 'number' ? it.to : 5;
          var wide = Math.max(20, (hi - lo) * 3);
          var sol = Plot.solveIneq(r.f, v.op, -wide, wide);

          var pts = sol.points.map(function (p) {
            return trimNum(p.x) + (p.kind === 'pole' ? ' (розрив)' : '');
          });
          box.innerHTML =
            '<div class="muted">' + (pts.length
              ? 'Точки: ' + U.esc(pts.join(', '))
              : 'Особливих точок немає — вираз не змінює знак') + '</div>' +
            '<div style="color:var(--blue-600);font-weight:700;margin-top:4px">' +
              U.esc(answerText(sol, -wide, wide)) + '</div>';
          return { sol: sol, lo: -wide, hi: wide };
        }
        U.$$('input, select', root).forEach(function (i) {
          i.addEventListener('input', refresh);
          i.addEventListener('change', refresh);
        });
        refresh();
      },
      buttons: [
        { label: 'Прибрати позначки', kind: 'btn--ghost', act: 'clear',
          onClick: function () {
            cur.engine.snapshot();
            it.marks = []; it.spans = []; it.signs = []; it.ans = '';
            cur.engine.changed();
          } },
        { label: 'Побудувати', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            var r = window.Plot ? Plot.compile(v.ex) : { err: 'Модуль формул не завантажився' };
            if (r.err) { U.toast(r.err, 'err'); return false; }

            var lo = typeof it.from === 'number' ? it.from : -5;
          var hi = typeof it.to === 'number' ? it.to : 5;
            var wide = Math.max(20, (hi - lo) * 3);
            var sol = Plot.solveIneq(r.f, v.op, -wide, wide);

            cur.engine.snapshot();

            /* Вісь підганяємо під знайдені точки: інакше найчастіший
               випадок — усі корені за краєм видимого шматка прямої. */
            if (v.fit && sol.points.length) {
              var xs = sol.points.map(function (p) { return p.x; });
              var mn = Math.min.apply(null, xs), mx = Math.max.apply(null, xs);
              var pad = Math.max(1, (mx - mn) * 0.45);
              it.from = Math.floor(mn - pad);
              it.to = Math.ceil(mx + pad);
              if (it.to - it.from < 2) { it.from -= 1; it.to += 1; }

              /* Крок цілий, поки вісь не надто довга: корені зазвичай цілі,
                 і вони мають стояти саме на поділках. При кроці 1.5 точка
                 −3 опинялася між рисками, і побудова читалася як неточна. */
              var wide2 = it.to - it.from;
              it.step = wide2 <= 24 ? 1 : Math.ceil(wide2 / 12);
            }

            it.ex = String(v.ex).trim();
            it.op = v.op;
            it.showSigns = v.showSigns ? 1 : 0;
            it.marks = sol.marks;
            it.signs = sol.signs;
            it.spans = sol.spans;
            it.ans = answerText(sol, -wide, wide);
            cur.engine.changed();
          } }
      ]
    });
  }

  /** Відповідь у звичному записі: x ∈ (−∞; 2) ∪ [3; +∞). */
  function answerText(sol, lo, hi) {
    if (!sol.spans.length) return 'Розвʼязків немає';
    // мінус усюди один і той самий: поруч із −∞ дефіс виглядає як помилка
    function num(v) { return trimNum(v).replace('-', '−'); }
    return 'x ∈ ' + sol.spans.map(function (g) {
      var aInf = g.a <= lo + 1e-9, bInf = g.b >= hi - 1e-9;
      var openA = true, openB = true;
      sol.marks.forEach(function (m) {
        if (Math.abs(m.x - g.a) < 1e-9) openA = !!m.o;
        if (Math.abs(m.x - g.b) < 1e-9) openB = !!m.o;
      });
      return (aInf || openA ? '(' : '[') + (aInf ? '−∞' : num(g.a)) + '; ' +
             (bInf ? '+∞' : num(g.b)) + (bInf || openB ? ')' : ']');
    }).join(' ∪ ');
  }

  function numlineDialog(it) {
    C.modal({
      title: 'Числова вісь',
      sub: 'діапазон і крок',
      body:
        /* Поля текстові, а не числові. Числове не пускає скісну риску, а
           без неї крок ⅓ ввести неможливо — тобто підписи звичайними
           дробами не мали б звідки взятися. */
        '<div class="field-row field-row--3">' +
          C.field('Від', C.input('from', numText(it.from), 'inputmode="text"')) +
          C.field('До', C.input('to', numText(it.to), 'inputmode="text"')) +
          C.field('Крок', C.input('step', numText(it.step), 'inputmode="text"')) +
        '</div>' +
        '<div class="field__hint">Крок — це відстань між сусідніми поділками, ' +
        'а не їх кількість. Дріб друкуйте через «/»: <b>1/3</b> — це ' + Frac.html('1/3') + ', <b>1 1/2</b> — ' + Frac.html('1 1/2') + '. ' +
        'Можна й формулою: <b>pi/2</b> — ' + Frac.html('π/2') + ', <b>sqrt(2)</b>, <b>log2(8)</b>.</div>' +
        C.field('Підписи', C.select('fmt', numFmtOf(it), [
          { value: 'auto',     label: 'Сама — π, корінь, дріб або десятковий' },
          { value: 'dec',      label: 'Десятковим дробом — 0.5' },
          { value: 'frac',     label: 'Звичайним дробом' },
          { value: 'pi',       label: 'Через π — π, 2π' },
          { value: 'root',     label: 'Через корінь — √2, 2√3' },
          { value: 'both',     label: 'Обидва: зверху звичайний, під ним десятковий' },
          { value: 'both-dec', label: 'Обидва: зверху десятковий, під ним звичайний' }
        ])) +
        '<div data-nl-preview style="margin-top:10px;padding:10px 12px;' +
          'background:var(--bg);border-radius:var(--r-sm);line-height:1.55"></div>' +
        '<div class="field__hint" style="margin-top:10px">Підписи ставляться через стільки ' +
        'ділень, скільки вміщається, — щоб числа не наповзали. Стрілка завжди праворуч.</div>',
      onMount: function (root) {
        var box = root.querySelector('[data-nl-preview]');
        function refresh() {
          var v = C.readForm(root);
          box.innerHTML = numlinePreview(numValue(v.from), numValue(v.to), numValue(v.step), v.fmt);
        }
        U.$$('input, select', root).forEach(function (i) {
          i.addEventListener('input', refresh);
          i.addEventListener('change', refresh);
        });
        refresh();
      },
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Застосувати', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            var from = numValue(v.from), to = numValue(v.to), step = numValue(v.step);
            var bad = numlineProblem(from, to, step);
            if (bad) { U.toast(bad, 'err'); return false; }

            cur.engine.snapshot();
            it.from = from; it.to = to; it.step = step;
            it.fmt = ['frac', 'both', 'both-dec', 'pi', 'root', 'auto'].indexOf(v.fmt) >= 0
              ? v.fmt : 'dec';
            cur.engine.changed();
          } }
      ]
    });
  }

  /* ============================================================
     Шторки телефона: «⋯» шапки, дії слайда, джерело картинки
     ============================================================ */

  function sheetRow(act, ic, label, arg) {
    return '<button class="act-list__i" data-act="' + act + '"' +
      (arg ? ' data-arg="' + U.esc(arg) + '"' : '') + '>' +
      icon(ic, 20) + '<span>' + U.esc(label) + '</span></button>';
  }

  /* Список дій шторкою. Дотик до рядка спершу закриває шторку, а потім
     спільний диспетчер виконує саму дію — вона часто відкриває свою шторку
     (назва слайда, фон, ДЗ), і та стає на місце цієї, а не поверх неї. */
  function actSheet(title, sub, rows) {
    C.modal({
      title: title,
      sub: sub,
      body: '<div class="act-list">' + rows + '</div>',
      onMount: function (wrap, close) {
        wrap.addEventListener('click', function (e) {
          if (!e.target.closest) return;
          /* Посилання (зустріч) — закриваємо після кліку: вийняте зі сторінки
             посилання браузер уже не відкриває. */
          if (e.target.closest('a[href]')) { setTimeout(close, 0); return; }
          if (e.target.closest('[data-act]')) close();
        });
      }
    });
  }

  /* «⋯» у шапці дошки на телефоні: усе, що на компʼютері стоїть кнопками з
     підписами. Досі ці дев'ять кнопок були безіменними значками в смужці,
     що гортається вбік, — і «Надіслати учню» стояла за краєм екрана. */
  function boardMoreSheet() {
    if (!cur) return;
    var lesson = lessonHere();
    var meet = lesson ? S.meetUrlFor(lesson.studentId) : '';
    var hwN = lesson ? lessonHomework().length : 0;
    var s = slide();
    // номер — у своєму рядку, як на картці слайда (див. slideCardHtml)
    var pos = railIndexes(curKind()).indexOf(cur.index);
    actSheet('Дошка', s.title || ('Слайд ' + (pos + 1)),
      (meet
        ? '<a class="act-list__i" href="' + U.esc(meet) + '" target="_blank" rel="noopener">' +
          icon('present', 20) + '<span>Зустріч</span></a>'
        : '') +
      (lesson ? sheetRow('board-hw', 'note', 'Домашнє завдання' + (hwN ? ' · ' + hwN : '')) : '') +
      (lesson ? sheetRow('board-stlog', 'clock', 'Що робив учень') : '') +
      (cur.asks && cur.asks.tally().open ? sheetRow('board-asks', 'ask', 'Питання учня · ' + cur.asks.tally().open) : '') +
      sheetRow('board-mats', 'folder', 'Матеріали') +
      sheetRow('board-tg', 'send', 'Завдання з Telegram') +
      sheetRow('board-image', 'image', 'Вставити картинку') +
      sheetRow('board-rename', 'edit', 'Назва слайда') +
      sheetRow('board-bg', 'grid', 'Фон слайда') +
      sheetRow('board-measures', 'checklist', 'Розміри сторін і кутів') +
      sheetRow('board-save-view', 'target', 'Запамʼятати цей вигляд слайда') +
      sheetRow('board-sheet-open', 'sheet', 'Аркуш: розвʼязання зі скрінів чи відео') +
      sheetRow('board-visualize', 'target', 'Візуалізувати (3D)') +
      sheetRow('board-png', 'download', 'Слайд картинкою') +
      sheetRow('board-history', 'refresh', 'Попередні версії') +
      sheetRow('board-clear', 'trash', 'Очистити слайд'));
  }

  /* Дотик до вже відкритого слайда на телефоні: усе, що на компʼютері
     стоїть кнопками праворуч від стрічки. */
  function slideSheet() {
    if (!cur) return;
    var s = slide();
    var kind = curKind();
    var row = railIndexes(kind), pos = row.indexOf(cur.index);
    actSheet(s.title || ('Слайд ' + (pos + 1)),
      (kind === 'hw' ? 'ДЗ' : 'Урок') + ' · ' + (pos + 1) + ' з ' + row.length,
      sheetRow('board-rename', 'edit', 'Назва слайда') +
      sheetRow('board-slide-hide', s.hidden ? 'eye' : 'eyeOff',
        s.hidden ? 'Показувати учневі' : 'Сховати від учня') +
      sheetRow('board-slide-dup', 'copy', 'Дублювати') +
      sheetRow('board-slide-move-row', 'swap', kind === 'hw' ? 'Перенести в урок' : 'Перенести в ДЗ') +
      (pos > 0 ? sheetRow('board-slide-left', 'chevronL', 'Пересунути ліворуч') : '') +
      (pos >= 0 && pos < row.length - 1 ? sheetRow('board-slide-right', 'chevronR', 'Пересунути праворуч') : '') +
      sheetRow('board-slide-del', 'trash', 'Видалити слайд'));
  }

  /* Картинка пальцем: найчастіше це фото зошита чи підручника просто
     зараз, тож камера — першою й одразу, без системного вибору джерела. */
  function imageSourceSheet() {
    C.modal({
      title: 'Картинка на слайд',
      body: '<div class="act-list">' +
        '<button class="act-list__i" data-pick="cam">' + icon('camera', 20) + '<span>Сфотографувати</span></button>' +
        '<button class="act-list__i" data-pick="file">' + icon('image', 20) + '<span>З галереї або файлів</span></button>' +
      '</div>',
      onMount: function (wrap, close) {
        U.onClick(wrap, '[data-pick]', function (el) {
          var inp = document.querySelector(el.dataset.pick === 'cam' ? '[data-cam-input]' : '[data-img-input]');
          close();
          if (inp) inp.click();             // той самий дотик — інакше браузер вікно вибору не відкриє
        });
      }
    });
  }

  V.boardActions = {
    /* Вихід — туди, звідки прийшли (розклад, учень, «Моє»), тією ж
       історією, що й «Назад» телефона: досі ← додавала новий запис сторінки
       учня, і «Назад» після неї вертав на дошку. Коли позаду нічого
       нашого (дошку відкрили посиланням) — на уроки учня, як було. */
    'board-exit': function () {
      var lesson = lessonHere();
      V.unmountBoard();
      var fallback = lesson ? '#/student/' + lesson.studentId + '/lessons' : '#/';
      if (window.App && App.back) App.back(fallback);
      else location.hash = fallback;
    },
    'board-undo': function () { cur.engine.undo(); refreshUndo(); refreshEmpty(); scheduleThumb(); },
    'board-redo': function () { cur.engine.redo(); refreshUndo(); refreshEmpty(); scheduleThumb(); },
    'board-image': function () {
      // пальцем — спершу звідки: камера чи галерея (див. imageSourceSheet)
      if (fingers()) { imageSourceSheet(); return; }
      document.querySelector('[data-img-input]').click();
    },
    'board-more': function () { boardMoreSheet(); },
    'board-rail-kind': function (arg) {
      if (!cur) return;
      cur.railKind = arg === 'hw' ? 'hw' : 'lesson';
      paintRailKind();
      revealActiveCard();              // повернулись до рядка відкритого слайда — він на видноті
    },
    'board-rail-toggle': function () { toggleRail(); },
    'board-save-view': function () {
      if (cur.engine.saveCurrentView()) {
        flushSave();
        U.toast('Цей вигляд слайда стане початковим', 'ok');
      }
    },
    'board-solid': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.t === 's') solidDialog(it);
    },
    'board-unfold': function () {
      var it = cur && cur.engine.selection[0];
      if (!it || !Board.canUnfold(it)) return;
      cur.engine.unfold(it, !Board.unfolded(it), { left: toolsInset() });
      updateSelBar();
    },
    'board-plane': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.t === 'f') planeDialog(it);
    },
    'board-ineq': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.t === 'n') ineqDialog(it);
    },
    'board-numline': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.t === 'n') numlineDialog(it);
    },
    'board-saved': function () {
      var s2 = savedState();
      U.toast(SAVED_LOOK[s2.key].text + '. ' + (s2.note || ''), s2.key === 'saved' ? 'ok' : 'err');
      // «не доїхало» — найчастіше просто зник зв'язок; пробуємо ще раз одразу
      if ((s2.key === 'fail' || s2.key === 'queue') && window.BoardSync && cur) {
        BoardSync.push(cur.lessonId).then(paintSaved);
      }
    },
    'board-history': function () { historyDialog(); },
    'board-measures': function () { toggleMeasures(); },
    // міняється лише сама позначка: дошку посеред уроку не перемальовуємо й нічим не перекриваємо
    'board-done': function (id, el) {
      S.setLessonDone(id, el.getAttribute('aria-checked') !== 'true');
      var l = S.get('lessons', id);
      if (l) el.outerHTML = C.lessonDone(l);
    },
    'board-copy': function () { copySelected(); },
    'board-typeset': function () { typesetSelection(); },
    'board-calligraphy': function () { typesetSelection('ink'); },
    'board-tx-edit': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.tx && it.tx.src != null) { if (columnHidden('formula')) columnToggle('formula'); }      // набрана в панелі — там і правимо
      else if (it) editTx(it);
    },
    'board-tex': function () { downloadTex(); },
    'board-img-save': function () { saveImageFile(cur && cur.engine.selection[0]); },
    'board-duplicate': function () { cur.engine.duplicateSelection(); },
    'board-delete': function () { cur.engine.deleteSelection(); },
    'board-link-kind': function (arg) { setLinkKindOf(arg); },
    'board-link-dash': function () { toggleLinkDash(); },
    'board-scale': function (arg) {
      var k = Number(arg);
      if (!cur || !(k > 0)) return;
      holdSelBar();                        // панель лишається під пальцем між натисканнями
      cur.engine.scaleSelection(k);
    },
    'board-equalize': function () {
      if (!cur) return;
      holdSelBar();
      cur.engine.equalizeSelection();
    },
    'board-distribute': function (arg) {
      if (!cur || (arg !== 'x' && arg !== 'y')) return;
      holdSelBar();
      cur.engine.distributeSelection(arg);
    },
    'board-space': function (arg) {
      if (!cur) return;
      holdSelBar();                        // тиснуть кілька разів поспіль — панель лишається
      cur.engine.spaceSelection(Number(arg));
    },
    'board-swap': function () {
      if (!cur) return;
      holdSelBar();                        // по колу — тиснуть кілька разів
      cur.engine.swapSelection();
    },
    'board-swap-pick': function () {
      var it = cur && cur.engine.selection[0];
      if (!it) return;
      holdSelBar();
      cur.swapFrom = cur.swapFrom === it.id ? null : it.id;   // удруге — передумав
      updateSelBar();
    },
    'board-visualize': function () { visualizeDialog(); },
    'board-scene-text': function () { if (cur && cur.engine.selection[0]) sceneTextDialog(cur.engine.selection[0]); },
    'board-scene-code': function () { if (cur && cur.engine.selection[0]) sceneCodeDialog(cur.engine.selection[0]); },
    'board-scene-fix': function () {
      var it = cur && cur.engine.selection[0];
      if (it && it.sc) reworkScene(it, '', sceneErr[it.id] || 'сцена не побудувалась');
    },
    'board-media': function () {
      if (!cur) return;
      var e = cur.engine, it = e.selection[0];
      if (!it || !(it.m || it.sc)) return;
      holdSelBar();
      if (e.mediaOpen(it.id)) e.closeMedia(it.id);
      else {
        var el = e.openMedia(it.id);
        // відео — одразу пустити (дотик людини дозволяє звук)
        if (el && el.play) { var pr = el.play(); if (pr && pr.catch) pr.catch(function () {}); }
      }
      updateSelBar();
    },
    'board-align': function (arg) {
      if (!cur || (arg !== 'top' && arg !== 'middle')) return;
      holdSelBar();
      cur.engine.alignSelection(arg);
    },
    'board-sel-colors': function () {
      if (!cur) return;
      holdSelBar();
      selColors = !selColors;
      updateSelBar();
    },
    'board-sel-color': function (arg) {
      if (!cur || PEN_COLORS.indexOf(arg) < 0) return;
      holdSelBar();
      applyToSelection({ c: arg });
      updateSelBar();
    },
    'board-transfer': function () { transferDialog(); },
    'board-place-cancel': function () { if (cur) cur.engine.cancelPlacing(); },
    'board-rotate': function (arg) {
      var d = Number(arg);
      if (!cur || (d !== 1 && d !== -1)) return;
      holdSelBar();
      cur.engine.rotateImages(d);
    },
    'board-mirror': function (axis) { holdSelBar(); cur.engine.mirrorSelection(axis); },
    'board-turn': function () { holdSelBar(); cur.engine.turnSelection(90); },
    'board-stroke-up': function () { stepStroke(1); },
    'board-stroke-down': function () { stepStroke(-1); },
    'board-point-up': function () { stepPoint(1); },
    'board-point-down': function () { stepPoint(-1); },
    'board-font-up': function () { stepFont(1); },
    'board-font-down': function () { stepFont(-1); },
    'board-names': function () {
      var it = cur.engine.selection.length === 1 && cur.engine.selection[0];
      if (it && cur.engine.namesOf(it).length) namesDialog(it);
    },
    'board-dims': function () {
      var it = cur.engine.selectedFigure();
      if (it) dimensionsDialog(it);
    },
    'board-constr': function () {
      var it = cur.engine.selectedFigure();
      if (it) constructionsDialog(it);
    },
    'board-facts-sel': function () {
      var it = cur.engine.selection[0];
      if (it && it.t === 'g') factsModal(it.sh);
    },
    'board-toggle-measures': function () {
      var it = cur.engine.selection[0];
      if (!it || it.t !== 'g') return;
      cur.engine.snapshot();
      it.m = it.m ? 0 : 1;
      cur.engine.changed();
    },
    'board-clear': function () {
      if (!(slide().items || []).length) { U.toast('Слайд і так порожній'); return; }
      C.confirm('Очистити слайд?', 'Усі записи на поточному слайді буде стерто. Скасувати можна через Ctrl+Z.',
        function () { cur.engine.clearSlide(); refreshUndo(); refreshEmpty(); renderRail(); },
        'Так, очистити');
    },
    'board-zoom-in': function () { cur.engine.zoomBy(1.25); },
    'board-zoom-out': function () { cur.engine.zoomBy(1 / 1.25); },
    'board-zoom-reset': function () { cur.engine.resetView(); },
    'board-fit': function () { cur.engine.fit(); },
    'board-slide-add': function (arg) { addSlide(null, arg || null); },
    'board-slides-photos': function () { document.querySelector('[data-multi-input]').click(); },
    'board-slide-dup': function () { addSlide(slide()); },
    'board-slide-hide': function () { toggleSlideHidden(); },
    'board-peer': function () { goToPeer(); },
    'board-slide-move-row': function () { moveSlideRow(); },
    'board-slide-del': function () { deleteSlide(); },
    'board-slide-left': function () { moveSlide(-1); },
    'board-slide-right': function () { moveSlide(1); },
    'board-rename': function () { renameSlide(); },
    'board-bg': function () { changeBg(); },
    'board-png': function () { exportPNG(); },
    'board-hw': function () { homeworkDialog(); },
    'board-mats': function () { materialsDialog(); },
    'board-tg': function () { tgDialog(); },
    'board-stlog': function () { columnToggle('stlog'); },
    'board-asks': function () { if (cur && cur.asks) cur.asks.list(); },
    'board-graph': function () { columnToggle('graph'); },
    'board-graph-more': function () { if (columnHidden('graph')) columnToggle('graph'); GraphPanel.more(); },
    'board-graph-join': function () { cur.engine.joinGraphs(cur.engine.selection.slice()); },
    'board-graph-turn': function () { GraphPanel.turn(cur.engine.selection[0]); updateSelBar(); },
    'board-figure': function () { columnToggle('figure'); },
    'board-formula': function () { columnToggle('formula'); },
    'board-trig-panel': function () { columnToggle('trig'); },
    'board-trig': function () { addTrigCircle(); },
    'board-num-key': function (arg) { numKey(arg); },
    'board-num-add': function () { putNumber(); },
    'board-num-del': function (arg) { cur.engine.dropNumber(cur.engine.selection[0], Number(arg)); },
    'board-iv-panel': function () { columnToggle('iv'); },
    'board-iv': function () { addIntervals('(x + 2)²(x − 1)/(x − 3) ≥ 0'); IntervalPanel.edit(); },
    'board-graph-iv': function () { addIntervals(GraphPanel.oneLetter()); },
    'board-ink-graph': function () { inkGraph(); },
    'board-stlog-go': function (arg) { stLogGo(Number(arg)); },
    'board-stvisit-go': function (arg) { stVisitGo(arg); },
    'board-hw-edit': function (hwId) {
      F.homework(hwId, {}, function () { afterHomeworkChange(); homeworkDialog(); });
    },
    'board-share': function () { shareDialog(); }
  };

  function renameSlide() {
    var s = slide();
    C.modal({
      title: 'Назва слайда',
      sub: 'Слайд ' + (cur.index + 1) + ' з ' + cur.board.slides.length,
      body: C.field('Назва', C.input('title', s.title,
        'placeholder="Напр. Теорія: похідна складеної функції"'),
        'Видно у стрічці слайдів і в тому, що бачить учень.'),
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти', kind: 'btn--primary', act: 'ok', icon: 'check',
          onClick: function (root) {
            s.title = C.readForm(root).title;
            markDirty(); flushSave(); renderRail(); updateSlideName();
          } }
      ]
    });
  }

  /* ============================================================
     Слайди з фото домашнього завдання
     ============================================================ */

  function photosToSlidesDialog(files) {
    C.modal({
      title: 'Слайди з фото',
      sub: U.pl(files.length, 'фото', 'фото', 'фото') + ' — як розкласти?',
      body:
        '<div class="seg" data-modes>' +
          '<button class="seg__btn is-active" data-mode="each">Окремий слайд на кожне</button>' +
          '<button class="seg__btn" data-mode="one">Усі на один слайд</button>' +
        '</div>' +
        '<div class="field__hint mt-2">Якщо на одне завдання кілька фото — вибирайте «усі на один слайд»: ' +
        'вони ляжуть сіткою, і ви зможете писати поверх них. Слайди додаються після поточного.</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Створити', kind: 'btn--primary', act: 'go', icon: 'sparkles',
          onClick: function (root) {
            var mode = root.querySelector('.seg__btn.is-active').dataset.mode;
            buildSlidesFromPhotos(files, mode);
          } }
      ],
      onMount: function (root) {
        U.onClick(root, '[data-mode]', function (el) {
          U.$$('.seg__btn', root).forEach(function (x) { x.classList.remove('is-active'); });
          el.classList.add('is-active');
        });
      }
    });
  }

  function buildSlidesFromPhotos(files, mode) {
    if (!cur) return;
    if (!window.ImgStore || !window.ImgStore.available()) {
      U.toast('Браузер не дає зберігати фото', 'err');
      return;
    }
    U.toast('Обробляю ' + U.pl(files.length, 'фото', 'фото', 'фото') + '…');

    Promise.all(files.map(function (f) {
      return window.ImgStore.ingest(f).then(function (m) { return m; }).catch(function () { return null; });
    })).then(function (metas) {
      var ok = metas.filter(Boolean);
      if (!ok.length) { U.toast('Не вдалося прочитати жодного файлу', 'err'); return; }

      var e = cur.engine;
      // це фото завдання — тож слайди йдуть у рядок ДЗ, а не в рядок уроку
      var base = insertPos('hw');
      if (mode === 'each') {
        ok.forEach(function (m, i) {
          var s = S.newSlide('Фото ' + (i + 1), 'hw');
          cur.board.slides.splice(base + i, 0, s);
          // кладемо фото в природному розмірі навколо початку координат
          var w = Math.min(900, m.w), h = w / (m.w / m.h);
          s.items.push({ t: 'i', k: m.key, r: m.w / m.h,
                         a: [-w / 2, -h / 2, w / 2, h / 2] });
          s.view = { x: -w / 2 - 60, y: -h / 2 - 60, s: 1 };
        });
        markDirty(); flushSave();
        selectSlide(base);
      } else {
        var s2 = S.newSlide('Домашнє завдання', 'hw');
        cur.board.slides.splice(base, 0, s2);
        var cols = Math.ceil(Math.sqrt(ok.length));
        var cell = 560, gap = 40;
        ok.forEach(function (m, i) {
          var cx = (i % cols) * (cell + gap);
          var cy = Math.floor(i / cols) * (cell + gap);
          var k = Math.min(cell / m.w, cell / m.h);
          var w = m.w * k, h = m.h * k;
          s2.items.push({ t: 'i', k: m.key, r: m.w / m.h,
                          a: [cx + (cell - w) / 2, cy + (cell - h) / 2,
                              cx + (cell + w) / 2, cy + (cell + h) / 2] });
        });
        var rows = Math.ceil(ok.length / cols);
        s2.view = { x: -60, y: -60, s: Math.min(1, 700 / (rows * (cell + gap))) };
        markDirty(); flushSave();
        selectSlide(base);
      }

      cur.thumbs = {};
      renderRail();
      e.ensureImages();
      e.render();
      U.toast(mode === 'each'
        ? 'Створено ' + U.pl(ok.length, 'слайд', 'слайди', 'слайдів')
        : 'Слайд із ' + U.pl(ok.length, 'фото', 'фото', 'фото') + ' готовий', 'ok');
    });
  }

  /* ============================================================
     Розміри фігури: показ і точне задання
     ============================================================ */

  /* Підписи кутів вручну.

     Потрібно на кресленнях до задачі: за умовою кут 30°, а намальований
     від руки — 34°, і показувати треба саме умову. Сама фігура при цьому
     не змінюється: це підпис, а не геометрія. Порожнє поле означає
     «як виміряно». */
  function manualAnglesHtml(it, m) {
    if (m.round || !m.angles || !m.angles.length || m.pts.length > 8) return '';
    var man = it.ang || {};

    return '<div class="dim-sep" style="margin:16px 0 12px"></div>' +
      '<div class="board-opts__label" style="margin-bottom:8px">Підписати кути вручну</div>' +
      '<div class="ang-grid">' + m.angles.map(function (A, i) {
        return '<label class="ang-cell"><span>' + U.esc(Board.vertexName(it, i)) + '</span>' +
          '<input class="input" data-ang="' + i + '" value="' + U.esc(man[i] == null ? '' : man[i]) +
          '" placeholder="' + Math.round(A.deg) + '"></label>';
      }).join('') + '</div>' +
      '<div class="field__hint mt-1">Порожнє поле — показувати виміряний кут. ' +
      'Можна вписати не лише число, а й позначення: α, 2x.</div>';
  }

  function namesTitle(it) { return it.t === 'o' ? 'Назва точки' : cur.engine.namesOf(it).length > 1 ? 'Назви вершин' : 'Назва центра'; }

  /** Перейменувати точку чи вершини фігури. */
  function namesDialog(it) {
    var one = it.t === 'o', names = cur.engine.namesOf(it);
    C.modal({
      title: namesTitle(it),
      body: '<div class="ang-grid">' + names.map(function (nm, i) {
          return '<label class="ang-cell">' + (one ? '' : '<span>' + U.esc(nm) + '</span>') +
            '<input class="input" data-name="' + i + '" value="' + U.esc(nm) + '" maxlength="12" autocomplete="off"></label>';
        }).join('') + '</div>' +
        '<div class="field__hint mt-1">M1 стане M₁. ' +
          (one ? 'Порожнє поле — точка без назви.' : 'Порожнє поле — звична літера.') + '</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти', kind: 'btn--primary', act: 'ok', icon: 'check',
          onClick: function (root) {
            cur.engine.setNames(it, U.$$('[data-name]', root).map(function (el) { return el.value; }));
            updateSelBar();
          } }
      ],
      onMount: function (root) {
        var first = root.querySelector('[data-name]');
        first.focus(); first.select();
        root.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && e.target.hasAttribute('data-name')) { e.preventDefault(); root.querySelector('[data-mb="ok"]').click(); }
        });
      }
    });
  }

  /** Підписи кутів із полів «Розмірів» — у фігуру. Полів немає — підписи як були. */
  function readAngles(it, fields) {
    var ang = {};
    fields.forEach(function (el) { if (el.value.trim()) ang[el.dataset.ang] = el.value.trim(); });
    if (fields.length) it.ang = Object.keys(ang).length ? ang : null;
  }

  function dimensionsDialog(it) {
    var B = window.Board;
    var m = B.shapeMeasure(it);
    if (!m) { U.toast('Для цієї фігури розміри недоступні', 'err'); return; }
    var sh = B.SHAPES[it.sh] || {};
    var isTri = !m.round && m.pts && m.pts.length === 3;
    var unit = B.unitOf(it);                 // фігура за умовою міряється в її одиницях
    var u = function (v) { return B.fmtLen(v, unit); };

    /* --- поточні виміри --- */
    var info;
    if (m.round) {
      info = '<div class="dim-list">' +
        row('Радіус по горизонталі', u(m.rx)) +
        row('Радіус по вертикалі', u(m.ry)) +
        row('Площа', u2(Math.PI * m.rx * m.ry)) +
        '</div>';
    } else {
      var sides = m.sides.map(function (s, i) {
        return row('Сторона ' + sideName(i), u(s.len));
      }).join('');
      var angles = m.angles.map(function (A, i) {
        return row('Кут ' + B.vertexName(it, i), Math.round(A.deg) + '°');
      }).join('');
      info = '<div class="dim-list">' + sides +
        '<div class="dim-sep"></div>' + angles +
        '<div class="dim-sep"></div>' +
        row('Периметр', u(m.perimeter)) +
        row('Площа', u2(m.area)) +
        row('Сума кутів', Math.round(m.angles.reduce(function (a, x) { return a + x.deg; }, 0)) + '°') +
        '</div>';
    }

    function row(k, v) {
      return '<div class="dim-row"><span>' + U.esc(k) + '</span><b>' + U.esc(v) + '</b></div>';
    }
    function sideName(i) { return window.Constructions.sideName(it, i, m.sides.length); }
    function u2(area) { return (Math.round(area / (unit * unit) * 10) / 10).toString().replace('.', ',') + ' од²'; }

    /* --- режими задання --- */
    var modes = [{ v: 'box', l: 'Рамка' }];
    if (isTri) { modes.push({ v: 'sss', l: '3 сторони' }); modes.push({ v: 'sas', l: '2 сторони + кут' }); }
    if (!m.round && !isTri) modes.push({ v: 'side', l: 'За стороною' });
    if (m.round) modes.push({ v: 'circle', l: 'Радіус' });

    function fields(mode) {
      if (mode === 'box') {
        if (sh.lock) {
          return C.field('Ширина, од', C.input('w', dec(m.w / unit), 'type="number" min="0.1" step="0.5"'),
            'Це правильна фігура, тому висота підбирається сама — інакше вона перестане бути правильною.');
        }
        return '<div class="field-row">' +
          C.field('Ширина, од', C.input('w', dec(m.w / unit), 'type="number" min="0.1" step="0.5"')) +
          C.field('Висота, од', C.input('h', dec(m.h / unit), 'type="number" min="0.1" step="0.5"')) +
          '</div>';
      }
      if (mode === 'sss') {
        return '<div class="field-row field-row--3">' +
          C.field('Сторона ' + sideName(0), C.input('s1', dec(m.sides[0].len / unit), 'type="number" min="0.1" step="0.5"')) +
          C.field('Сторона ' + sideName(1), C.input('s2', dec(m.sides[1].len / unit), 'type="number" min="0.1" step="0.5"')) +
          C.field('Сторона ' + sideName(2), C.input('s3', dec(m.sides[2].len / unit), 'type="number" min="0.1" step="0.5"')) +
          '</div><div class="field__hint">Сума будь-яких двох сторін мусить бути більшою за третю.</div>';
      }
      if (mode === 'sas') {
        return '<div class="field-row field-row--3">' +
          C.field('Сторона ' + sideName(0), C.input('s1', dec(m.sides[0].len / unit), 'type="number" min="0.1" step="0.5"')) +
          C.field('Сторона ' + sideName(1), C.input('s2', dec(m.sides[1].len / unit), 'type="number" min="0.1" step="0.5"')) +
          C.field('Кут між ними, °', C.input('deg', Math.round(m.angles[1].deg), 'type="number" min="1" max="179" step="1"')) +
          '</div><div class="field__hint">Кут між ними — це кут ' + U.esc(B.vertexName(it, 1)) + '.</div>';
      }
      if (mode === 'side') {
        var opts = m.sides.map(function (s, i) {
          return { value: String(i), label: 'Сторона ' + sideName(i) + ' (зараз ' + u(s.len) + ')' };
        });
        return '<div class="field-row">' +
          C.field('Яку сторону', C.select('idx', '0', opts)) +
          C.field('Зробити рівною, од', C.input('len', dec(m.sides[0].len / unit), 'type="number" min="0.1" step="0.5"')) +
          '</div><div class="field__hint">Фігура масштабується пропорційно, тому решта сторін і всі кути збережуться.</div>';
      }
      if (mode === 'circle') {
        return it.sh === 'circle'
          ? C.field('Радіус, од', C.input('r', dec(m.rx / unit), 'type="number" min="0.1" step="0.5"'))
          : '<div class="field-row">' +
            C.field('Піввісь a, од', C.input('rx', dec(m.rx / unit), 'type="number" min="0.1" step="0.5"')) +
            C.field('Піввісь b, од', C.input('ry', dec(m.ry / unit), 'type="number" min="0.1" step="0.5"')) +
            '</div>';
      }
      return '';
    }

    function dec(v) { return Math.round(v * 10) / 10; }

    C.modal({
      title: 'Розміри: ' + (sh.label || 'фігура'),
      sub: it.u ? '' : '1 умовна одиниця = ' + B.UNIT + ' пікселів полотна',
      wide: true,
      body:
        '<div class="dim-cols">' +
          '<div><div class="board-opts__label" style="margin-bottom:10px">Зараз</div>' + info + '</div>' +
          '<div><div class="board-opts__label" style="margin-bottom:10px">Задати точно</div>' +
            '<div class="seg" data-modes>' + modes.map(function (o, i) {
              return '<button class="seg__btn' + (i === 0 ? ' is-active' : '') +
                '" data-mode="' + o.v + '">' + o.l + '</button>';
            }).join('') + '</div>' +
            '<div class="mt-2" data-fields>' + fields('box') + '</div>' +
            manualAnglesHtml(it, m) +
          '</div>' +
        '</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Застосувати', kind: 'btn--primary', act: 'ok', icon: 'check',
          onClick: function (root) {
            /* Підписи кутів застосовуємо завжди — навіть якщо розміри
               лишили без змін: людина могла зайти саме заради них.
               Крок назад — до будь-якої зміни, інакше підписи не скасовувались. */
            cur.engine.snapshot();
            var was = it.ang;
            readAngles(it, U.$$('[data-ang]', root));

            var mode = root.querySelector('.seg__btn.is-active').dataset.mode;
            var v = C.readForm(root);
            var spec = null;
            if (mode === 'box') spec = { w: v.w, h: v.h };
            else if (mode === 'sss') spec = { sides: [v.s1, v.s2, v.s3] };
            else if (mode === 'sas') spec = { sas: { s1: v.s1, s2: v.s2, deg: v.deg } };
            else if (mode === 'side') spec = { scaleToSide: { i: +v.idx, len: v.len } };
            else if (mode === 'circle') spec = it.sh === 'circle' ? { r: v.r } : { rx: v.rx, ry: v.ry };

            var ok = cur.engine.setShapeGeometry(it, spec);
            if (!ok) {
              it.ang = was;                    // нічого не застосовано — і підписи як були
              cur.engine.history.pop();
              U.toast(mode === 'sss'
                ? 'Такого трикутника не існує: перевірте нерівність трикутника'
                : 'Перевірте введені числа', 'err');
              return false;
            }
            it.m = 1;                        // після точного задання показуємо підписи
            cur.engine.changed();
            updateSelBar();
            U.toast('Розміри застосовано', 'ok');
          } }
      ],
      onMount: function (root) {
        U.onClick(root, '[data-mode]', function (el) {
          U.$$('.seg__btn', root).forEach(function (x) { x.classList.remove('is-active'); });
          el.classList.add('is-active');
          root.querySelector('[data-fields]').innerHTML = fields(el.dataset.mode);
        });
      }
    });
  }

  /* ============================================================
     Побудови: висота, медіана, бісектриса, коло тощо
     ============================================================ */

  function constructionsDialog(shape) {
    var B = window.Board, Cn = window.Constructions;
    if (!Cn) { U.toast('Модуль побудов не завантажився', 'err'); return; }
    var pts = B.shapePoints(shape);
    var avail = Cn.availableFor(shape, pts);
    var shDef = B.SHAPES[shape.sh] || {};

    if (!avail.length) {
      U.toast('Для цієї фігури побудов немає', 'err');
      return;
    }

    function rowsHtml() {
      return avail.map(function (o) {
        var ctrl;
        if (o.per === 'vertex' || o.per === 'side') {
          /* Підписуємо літерами так само, як вони стоять на самій фігурі —
             інакше доводиться подумки перекладати «сторона 2» у «BC». */
          var isV = o.per === 'vertex';
          var word = isV ? 'вершини' : 'сторони';
          var btns = '';
          for (var i = 0; i < o.count; i++) {
            var nm = U.esc(isV ? Cn.vertexName(shape, i) : Cn.sideName(shape, i, o.count));
            btns += '<button class="constr-num" data-add="' + o.k + '" data-i="' + i + '" ' +
              'title="Від ' + word + ' ' + nm + '">' + nm + '</button>';
          }
          btns += '<button class="constr-num constr-num--all" data-add-all="' + o.k +
            '" data-count="' + o.count + '">усі</button>';
          ctrl = '<div class="constr-nums">' + btns + '</div>';
        } else if (o.per === 'angle') {
          ctrl = '<div class="constr-angle">' +
            '<input class="input" type="number" value="35" min="0" max="360" step="5" data-a1="' + o.k + '">' +
            '<span class="muted small">°</span>' +
            '<button class="btn btn--soft btn--sm" data-add="' + o.k + '">Додати</button></div>';
        } else if (o.per === 'angle2') {
          ctrl = '<div class="constr-angle">' +
            '<input class="input" type="number" value="35" min="0" max="360" step="5" data-a1="' + o.k + '">' +
            '<input class="input" type="number" value="160" min="0" max="360" step="5" data-a2="' + o.k + '">' +
            '<span class="muted small">°</span>' +
            '<button class="btn btn--soft btn--sm" data-add="' + o.k + '">Додати</button></div>';
        } else if (o.per === 'sides') {
          /* Кількість сторін — кнопками, а не полем: у школі потрібні три,
             чотири й шість, і тицьнути в них має бути швидше, ніж набрати. */
          var quick = '';
          [3, 4, 5, 6, 8, 12].forEach(function (nn) {
            quick += '<button class="constr-num" data-add="' + o.k + '" data-n="' + nn +
              '" title="' + nn + ' сторони">' + nn + '</button>';
          });
          ctrl = '<div class="constr-angle">' + quick +
            '<span class="muted small">поворот</span>' +
            '<input class="input" type="number" value="90" min="0" max="360" step="5" data-a1="' + o.k + '">' +
            '<span class="muted small">°</span></div>';
        } else if (o.per === 'ratio') {
          ctrl = '<div class="constr-angle">' +
            '<input class="input" type="number" value="60" min="5" max="300" step="5" data-r2="' + o.k + '">' +
            '<span class="muted small">% радіуса</span>' +
            '<button class="btn btn--soft btn--sm" data-add="' + o.k + '">Додати</button></div>';
        } else {
          ctrl = '<button class="btn btn--soft btn--sm" data-add="' + o.k + '">Побудувати</button>';
        }
        return '<div class="constr-row">' +
          '<div class="constr-row__name">' + U.esc(o.label) +
          (o.hint ? ' <span class="muted small">(' + U.esc(o.hint) + ')</span>' : '') + '</div>' +
          ctrl + '</div>';
      }).join('');
    }

    function existingHtml() {
      var list = cur.engine.constructionsOf(shape);
      if (!list.length) {
        return '<div class="field__hint">Ще нічого не побудовано.</div>';
      }
      var vcount = (B.shapePoints(shape) || []).length;
      return '<div class="constr-list">' + list.map(function (x, n) {
        var kind = Cn.KINDS[x.k] || {};
        var lbl = kind.label || x.k;
        var extra = '';
        if (x.i != null && vcount) {
          if (x.k === 'midline') extra = ' ∥ ' + Cn.sideName(shape, x.i, vcount);
          else if (kind.per === 'side') extra = ' до ' + Cn.sideName(shape, x.i, vcount);
          else extra = ' з ' + Cn.vertexName(shape, x.i);
        } else if (x.n != null) {
          extra = ' · ' + U.pl(x.n, 'сторона', 'сторони', 'сторін');
        } else if (x.r2 != null) {
          extra = ' · ' + Math.round(x.r2 * 100) + '%';
        } else if (x.a2 != null) {
          extra = ' ' + x.a1 + '°…' + x.a2 + '°';
        } else if (x.a1 != null) {
          extra = ' ' + x.a1 + '°';
        }
        return '<span class="constr-chip"><i style="background:' + (x.c || '#17163A') + '"></i>' +
          U.esc(lbl + extra) +
          '<button data-del-constr="' + n + '" title="Прибрати">' + icon('x', 12) + '</button></span>';
      }).join('') + '</div>';
    }

    C.modal({
      title: 'Побудови: ' + (shDef.label || 'фігура'),
      sub: 'Показані лише ті, що для цієї фігури мають сенс',
      wide: true,
      body:
        '<div data-constr-rows>' + rowsHtml() + '</div>' +
        '<div class="dim-sep" style="margin:16px 0 12px"></div>' +
        '<div class="board-opts__label" style="margin-bottom:8px">Уже побудовано</div>' +
        '<div data-constr-existing>' + existingHtml() + '</div>',
      buttons: [{ label: 'Готово', kind: 'btn--primary', act: 'ok' }],
      onMount: function (root) {
        function refresh() {
          root.querySelector('[data-constr-existing]').innerHTML = existingHtml();
        }

        function addOne(kind, idx, sides) {
          var spec = { k: kind };
          if (idx != null) spec.i = idx;
          if (sides != null) spec.n = sides;
          var a1 = root.querySelector('[data-a1="' + kind + '"]');
          var a2 = root.querySelector('[data-a2="' + kind + '"]');
          var r2 = root.querySelector('[data-r2="' + kind + '"]');
          if (a1) spec.a1 = +a1.value;
          if (a2) spec.a2 = +a2.value;
          if (r2) spec.r2 = (+r2.value) / 100;
          var made = cur.engine.addConstruction(shape, spec);
          if (!made) { U.toast('Така побудова тут неможлива', 'err'); return false; }
          return true;
        }

        U.onClick(root, '[data-add]', function (el) {
          var idx = el.hasAttribute('data-i') ? +el.dataset.i : null;
          var sides = el.hasAttribute('data-n') ? +el.dataset.n : null;
          if (addOne(el.dataset.add, idx, sides)) {
            U.toast('Додано', 'ok'); refresh(); updateSelBar();
          }
        });

        U.onClick(root, '[data-add-all]', function (el) {
          var k = el.dataset.addAll, n = +el.dataset.count;
          var was = cur.engine.constructionsOf(shape).length;
          for (var i = 0; i < n; i++) addOne(k, i);
          var made = cur.engine.constructionsOf(shape).length - was;
          if (made > 0) { U.toast('Додано ' + made, 'ok'); refresh(); updateSelBar(); }
          else U.toast('Усе це вже побудовано');
        });

        U.onClick(root, '[data-del-constr]', function (el) {
          var list = cur.engine.constructionsOf(shape);
          var target = list[+el.dataset.delConstr];
          if (!target) return;
          var e = cur.engine;
          e.snapshot();
          e.slide.items = e.items().filter(function (x) { return x !== target; });
          e.clearSelection();
          e.setSelection([shape]);
          e.changed();
          refresh();
        });
      }
    });
  }

  /* ============================================================
     Властивості фігури
     ============================================================ */

  function factsModal(shapeId) {
    var facts = (window.SHAPE_FACTS || {})[shapeId];
    if (!facts) {
      U.toast('Для цієї фігури опис ще не додано', 'err');
      return;
    }

    function part(title, items) {
      return '<h3 class="facts-h">' + title + '</h3>' +
        '<ul class="facts-list">' + items.map(function (t) { return '<li>' + MathFmt.text(t) + '</li>'; }).join('') + '</ul>';
    }

    C.modal({
      title: facts.name,
      wide: true,
      body:
        '<div class="facts-head">' +
          '<div class="facts-icon">' + window.Board.shapeIcon(shapeId, 56) + '</div>' +
          '<div class="facts-note">' + MathFmt.text(facts.notes) + '</div>' +
        '</div>' +
        '<div class="facts-cols">' +
          '<div>' + part('Властивості', facts.props) + '</div>' +
          '<div>' + part('Формули', facts.formulas) + '</div>' +
        '</div>' +
        /* Окремим блоком на всю ширину, бо саме ці факти й потрібні на
           уроці: фігуру рідко розглядають саму собою, а щойно проводиш у
           ній відрізок — починається теорема. */
        '<div class="facts-more">' + part('Побудови: відрізки, діагоналі, дотичні', facts.lines) + '</div>',
      buttons: [
        { label: 'Закрити', kind: 'btn--primary', act: 'ok' }
      ]
    });
  }

  function changeBg() {
    var s = slide();
    var opts = [
      { v: 'grid', l: 'Клітинка' },
      { v: 'dots', l: 'Крапки' },
      { v: 'blank', l: 'Чистий аркуш' }
    ];
    C.modal({
      title: 'Фон слайда',
      body: '<div class="seg">' + opts.map(function (o) {
        return '<button class="seg__btn' + (s.bg === o.v ? ' is-active' : '') +
          '" data-bg="' + o.v + '">' + o.l + '</button>';
      }).join('') + '</div>' +
      '<div class="field__hint mt-2">Клітинка зручна для графіків і геометрії, крапки — для схем, чистий аркуш — для тексту.</div>',
      buttons: [{ label: 'Готово', kind: 'btn--primary', act: 'ok' }],
      onMount: function (root) {
        U.onClick(root, '[data-bg]', function (el) {
          U.$$('.seg__btn', root).forEach(function (x) { x.classList.remove('is-active'); });
          el.classList.add('is-active');
          s.bg = el.dataset.bg;
          cur.engine.render();
          markDirty();
        });
      }
    });
  }

  /* ============================================================
     Експорт
     ============================================================ */

  function download(name, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function lessonSlug() {
    var l = lessonHere();
    var st = l ? S.get('students', l.studentId) : null;
    var name = (st ? st.name.split(' ')[0] : 'урок');
    return name + '-' + (l ? U.ymd(l.date) : U.ymd(new Date()));
  }

  function exportPNG() {
    var s = slide();
    if (!(s.items || []).length) { U.toast('Слайд порожній — нема чого зберігати', 'err'); return; }
    var n = cur.index + 1;
    window.Board.preloadImages([s]).then(function () {
      var cv = window.Board.renderToCanvas(s, 2400);
      cv.toBlob(function (blob) {
        var name = lessonSlug() + '-слайд-' + n + '.png';
        function save() {
          download(name, blob);
          U.toast('Зображення збережено', 'ok');
        }
        /* Телефон: «завантажене» там губиться в теці завантажень, а слайд
           картинкою зазвичай одразу шлють учневі. Тож — системне
           «Поділитися»: Telegram, Viber чи «Зберегти зображення». Якщо
           браузер не дав (минуло забагато часу від дотику) — звичайне
           збереження файлом. */
        var file = null;
        try { file = phoneShare() && blob ? new File([blob], name, { type: 'image/png' }) : null; } catch (e) { file = null; }
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file] }).catch(function (e) {
            if (!(e && e.name === 'AbortError')) save();   // відмовились у меню — нічого не робимо
          });
          return;
        }
        save();
      }, 'image/png');
    });
  }

  /* ------------------------------------------------------------
     Домашнє завдання просто з уроку

     Раніше по нього треба було виходити з дошки в окрему вкладку учня.
     Але завдання дають саме на уроці — тож логічніше, щоб воно було тут.
     ------------------------------------------------------------ */

  /** Завдання, що стосуються цього уроку: його власні плюс незакриті цього учня. */
  function lessonHomework() {
    var l = lessonHere();
    if (!l) return [];
    return S.db().homeworks.filter(function (h) {
      if (h.lessonId === l.id) return true;
      if (h.studentId !== l.studentId) return false;
      return h.status === 'assigned' || h.status === 'submitted';
    });
  }

  function updateHwCount() {
    var el = document.querySelector('[data-hw-count]');
    if (!el) return;
    var n = lessonHomework().length;
    el.textContent = n ? ' ' + n : '';
  }

  /* ============ Завдання з Telegram (tginbox.js) ============

     Переслане боту лежить у скриньці; тут його позначають і кладуть на
     дошку рівною сіткою — однакова ширина, однакові проміжки, верхи
     рядків на одній лінії. Завдання з тегом цього учня (#Софія) стоять
     першими й уже позначені. */
  var TG_W = 560, TG_GAP = 40, TG_SHOW = 60;

  /* ============================================================
     Що робив учень — колонка праворуч
     ============================================================
     Усе, що учень написав чи вставив на цій дошці: що, коли (pubAt) і на
     якому слайді. Натиснув рядок — слайд відкривається, дошка наїжджає
     на це місце й виділяє його. Бачить лише репетитор. Список
     збирає Board.studentLog. Поки колонка відкрита, вона оновлюється
     сама: учень може дописувати просто зараз. */
  var stLogTimer = null, stLogTick = null, stLogSig = '';

  function stLogEl() { return document.querySelector('[data-stlog]'); }

  function stLogUpdate() {
    if (!cur || !window.Board || !Board.studentLog) return;
    cur.stlog = Board.studentLog(cur.board.slides);
    var cnt = document.querySelector('[data-stlog-count]');
    if (cnt) cnt.textContent = cur.stlog.length ? ' ' + cur.stlog.length : '';
    updateAskBtn();
    var box = stLogEl();
    if (box && !box.hidden) { stVisitsLoad(); stLogRender(box); }
  }

  /* Коли учень заходив на цю дошку — навіть якщо нічого не написав (13.12:
     «учень до речі був на дошці сьогодні, але не відмічено це»). Заходи пише
     сторінка учня (share/engine/visits.js) під ключем дошки. Сервер питаємо,
     лише поки колонка відкрита, і не частіше ніж раз на хвилину: сама колонка
     оновлюється кожні 4 с. */
  var stVisits = { key: null, at: 0, list: [] };

  function stVisitsLoad() {
    var key = cur.lessonId;
    if (!window.Cloud || !Cloud.available() || !Cloud.signedIn()) return;
    if (stVisits.key === key && Date.now() - stVisits.at < 60000) return;
    stVisits = { key: key, at: Date.now(), list: stVisits.key === key ? stVisits.list : [] };
    // select=* — і старий сервер (без сліду) віддає заходи: кабінет не залежить від порядку викладки
    Cloud.request('/rest/v1/board_visits?select=*&lesson_id=eq.' + encodeURIComponent(key) +
        '&who=eq.student&order=started_at.desc&limit=50', { method: 'GET' })
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (rows) {
        if (stVisits.key !== key) return;                 // тим часом відкрили іншу дошку
        stVisits.list = sittings((rows || []).map(function (r) {
          var from = Date.parse(r.started_at);
          return { from: from, to: Date.parse(r.last_at), device: r.device || '', places: placesOf(r.trail, from) };
        }).filter(function (v) { return v.from > 0 && v.to >= v.from; }).reverse());
        stLogUpdate();
      }).catch(function () {});
  }

  function isRect(v) {
    return Array.isArray(v) && v.length === 4 && v.every(function (n) { return typeof n === 'number' && isFinite(n); }) &&
      v[2] > v[0] && v[3] > v[1];
  }

  /* Відколи сторінка учня шле весь шлях. До того на кожному слайді записано лише останнє місце, а час — на
     весь слайд: підписати ним рамку було б неправдою. */
  var PATH_SINCE = Date.parse('2026-12-26T11:20:00Z');

  /**
   * Де був учень за цей захід — зі сліду, який пише сервер (visit_beat):
   * [{ sid, at, sec, view }] у тому порядку, як заходив; at — мс, sec — скільки там
   * пробув (0 — невідомо), view — [x1, y1, x2, y2] на дошці або null. Сміття
   * відкидаємо тут, де дані входять.
   */
  function placesOf(trail, from) {
    return (Array.isArray(trail) ? trail : []).filter(function (p) {
      return p && typeof p.s === 'string' && p.s && isFinite(p.a);
    }).map(function (p) {
      return { sid: p.s, at: from + p.a * 1000, sec: from >= PATH_SINCE && p.b > p.a ? p.b - p.a : 0, view: isRect(p.v) ? p.v : null };
    });
  }

  /**
   * Слайди, де був, у порядку першого заходу: [{ sid, sec, spots: [{ n, view, sec }] }]. spots — місця на
   * слайді, теж за порядком; повернувся туди, де вже був, — той самий номер, час разом.
   */
  function visitedSlides(places) {
    var out = [], by = Object.create(null);         // слайд «__proto__» зі сліду — звичайний ключ, а не прототип
    places.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (p) {
      var s = by[p.sid];
      if (!s) { s = by[p.sid] = { sid: p.sid, sec: 0, spots: [] }; out.push(s); }
      s.sec += p.sec;
      if (!p.view) return;
      var spot = s.spots.filter(function (x) { return Visits.near(x.view, p.view); })[0];
      if (!spot) s.spots.push(spot = { n: s.spots.length + 1, view: p.view, sec: 0 });
      spot.sec += p.sec;
    });
    return out;
  }

  /**
   * Заходи учня — рядками колонки: один рядок на один раз, коли він сидів
   * над дошкою. visits — від давніх до свіжих, [{ from, to, device }], час у
   * мс. Перезавантажив сторінку чи телефон на хвилину заснув — сервер пише
   * це новим заходом (новий номер візиту), а для вас це той самий раз.
   * Повертає такий самий список, де такі заходи злито в один.
   */
  function sittings(visits) {
    /* Рішення 16.12.26: той самий раз — перерва до 6 хв. Це правило самої
       сторінки учня (схована довше 5 хв — новий захід) плюс хвилина: «ще тут»
       іде раз на хвилину, тож записаний кінець заходу відстає до хвилини.
       Пристрої злитих заходів — через « + », у тому порядку, як заходив. */
    var gap = Visits.NEW_AFTER_MS + Visits.BEAT_MS, out = [];
    visits.forEach(function (v) {
      var last = out[out.length - 1];
      if (last && v.from - last.to < gap) {
        last.to = Math.max(last.to, v.to);       // з двох пристроїв разом: коротший захід кінця не зсуває
        if (v.device && last.devices.indexOf(v.device) < 0) last.devices.push(v.device);
        last.places = last.places.concat(v.places || []);
      } else {
        out.push({ from: v.from, to: v.to, devices: v.device ? [v.device] : [], places: (v.places || []).slice() });
      }
    });
    return out.map(function (s) {
      return { from: s.from, to: s.to, device: s.devices.join(' + '), places: s.places, slides: visitedSlides(s.places) };
    });
  }

  /** Те саме за всі рази разом, слайди — як на стрічці; один раз — нічого додавати. */
  function allSittings(list) {
    if (list.length < 2) return null;
    return { from: 'all', min: list.reduce(function (n, v) { return n + sittingMin(v); }, 0),
      slides: visitedSlides([].concat.apply([], list.map(function (v) { return v.places; })))
        .sort(function (a, b) { return slideIndexById(a.sid) - slideIndexById(b.sid); }) };
  }
  function sittingMin(v) { return Math.max(1, Math.round((v.to - v.from) / 60000)); }

  // штрих за штрихом не перераховуємо: раз на секунду досить
  function stLogSoon() {
    clearTimeout(stLogTimer);
    stLogTimer = setTimeout(stLogUpdate, 1000);
  }

  function stLogWhat(e) {
    if (e.kind === 'photo') return 'Фото';
    if (e.kind === 'text') return 'Текст «' + (e.text || '…') + '»';
    if (e.kind === 'ask') return 'Питання «' + (e.text || '…') + '»';
    return e.ink ? 'Писав · ' + U.pl(e.n, 'штрих', 'штрихи', 'штрихів')
                 : 'Креслив · ' + U.pl(e.n, 'обʼєкт', 'обʼєкти', 'обʼєктів');
  }

  var ST_ICONS = {
    photo: '<rect x="2.5" y="4.5" width="15" height="11" rx="2"/><circle cx="7" cy="8.5" r="1.5"/><path d="M17.5 13l-4-4-6 6.5"/>',
    text: '<path d="M4 5h12M10 5v11M7.5 16h5"/>',
    draw: '<path d="M3 15c3-1 4-7 7-7s2 6 7 3"/>',
    ask: '<path d="M7 7.5a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M10 15.6v.1"/>',
    visit: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.3"/>'
  };

  function stIco(kind) {
    return '<svg class="board-log__ico" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" ' +
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + ST_ICONS[kind] + '</svg>';
  }

  /** Як слайд зветься в колонці: назва, а без неї — як на стрічці й у значку учня («Слайд 2», «ДЗ 1»). */
  function stSlideName(i) {
    var place = slidePlace(i);
    return cur.board.slides[i].title || place.charAt(0).toUpperCase() + place.slice(1);
  }

  /**
   * Захід учня: скільки пробув, коли й з чого, а під ним — слайди, де був
   * (16.12: «хочу бачити, де саме учень був на дошці»). Натиснув слайд — дошка
   * там і рамки всіх місць (stVisitGo). Слайди, яких на дошці вже немає, не показуємо.
   */
  function stVisitRow(v, now) {
    return visitRow('Був на дошці · ' + sittingMin(v) + ' хв', Board.pubWhen(v.from, v.to, now) + (v.device ? ' · ' + v.device : ''), v,
      '<span class="board-log__to">→</span>');
  }
  function stTotalRow(v, times) { return visitRow('За всі рази · ' + v.min + ' хв', U.pl(times, 'раз', 'рази', 'разів') + ' на дошці', v, ''); }

  function visitRow(title, sub, v, between) {
    var where = v.slides.map(function (p) { return stPlace(v.from + ':' + p.sid, slideIndexById(p.sid), p.sec); })
      .filter(Boolean).join(between);
    return '<div class="board-log__row is-visit">' + stIco('visit') +
      '<span class="board-log__main"><b>' + title + '</b><small>' + U.esc(sub) + '</small>' +
        (where ? '<span class="board-log__places">' + where + '</span>' : '') + '</span>' +
    '</div>';
  }

  function stPlace(arg, i, sec) {
    if (i < 0) return '';
    var on = stShown === arg && cur.engine.spots().length;
    return '<button type="button" class="board-log__place' + (on ? ' is-on' : '') + '" data-act="board-stvisit-go" data-arg="' +
      U.esc(arg) + '">' + U.esc(stSlideName(i)) + (sec ? ' <small>' + spent(sec) + '</small>' : '') + '</button>';
  }

  /** Скільки пробув: «40 с», «3 хв». */
  function spent(sec) { return sec < 60 ? sec + ' с' : Math.round(sec / 60) + ' хв'; }

  function stLogRender(box) {
    var list = cur.stlog || [];
    var many = cur.board.slides.length > 1;
    var now = Date.now();
    var rows = list.map(function (e, i) {
      var where = many ? stSlideName(e.slide) : '';
      var when = e.from ? Board.pubWhen(e.from, e.to, now) : 'час невідомий';
      return { at: e.from || 0, html: '<button type="button" class="board-log__row' + (e.from ? '' : ' is-old') + '" data-act="board-stlog-go" data-arg="' + i + '">' +
        stIco(e.kind) +
        '<span class="board-log__main"><b>' + U.esc(stLogWhat(e)) + '</b>' +
          '<small>' + U.esc(when + (where ? ' · ' + where : '')) + '</small></span>' +
      '</button>' };
    });
    var all = null;
    if (stVisits.key === cur.lessonId) {
      all = allSittings(stVisits.list);
      stVisits.list.forEach(function (v) { rows.push({ at: v.to, html: stVisitRow(v, now) }); });
    }
    // свіжіше вгорі; записане до 2 грудня (без часу) — унизу, у своєму порядку
    var html = (all && all.slides.length ? stTotalRow(all, stVisits.list.length) : '') +
      rows.sort(function (a, b) { return b.at - a.at; }).map(function (r) { return r.html; }).join('');
    var sig = html;
    if (sig === stLogSig && box.childNodes.length) return;      // без змін — не перебудовуємо (не збиває прокрутку)
    stLogSig = sig;
    var old = list.some(function (e) { return !e.from; });
    box.innerHTML =
      '<div class="board-log__head"><b>Що робив учень</b>' +
        '<button type="button" class="icon-btn" data-act="board-stlog" aria-label="Закрити" title="Закрити">' + icon('x', 16) + '</button></div>' +
      (rows.length
        ? '<div class="board-log__list">' + html + '</div>' +
          (old ? '<div class="board-log__note">«Час невідомий» — записано до 2 грудня, тоді час ще не зберігався.</div>' : '')
        : '<div class="board-log__empty">Учень на цій дошці ще нічого не писав і не вставляв.</div>');
  }

  /* «Графік», «Креслення», «Формула», «Тригонометричне коло», «Метод інтервалів» і «Що робив учень» — та сама колонка: відкрита лише одна. */
  var COLUMN = { stlog: function () { stLogToggle(); }, graph: function () { GraphPanel.toggle(); }, figure: function () { FigurePanel.toggle(); }, trig: function () { TrigPanel.toggle(); },
    iv: function () { IntervalPanel.toggle(); }, formula: function () { FormulaPanel.toggle(); } };
  function columnHidden(name) { var el = document.querySelector('[data-' + name + ']'); return !el || el.hidden; }
  function columnToggle(name) {
    Object.keys(COLUMN).forEach(function (k) { if (k !== name && !columnHidden(k)) COLUMN[k](); });
    COLUMN[name]();
    updateSelBar();                                        // відкрите — уже не пропонуємо відкрити
  }
  function syncPanels() { GraphPanel.sync(); FigurePanel.sync(); FigureCard.sync(); TrigPanel.sync(); IntervalPanel.sync(); FormulaPanel.sync(); }

  /* Один дотик — коло вже на дошці, поруч його панель. У вузькому вікні панель лягає поверх дошки й сховала б саме коло,
     тож там її відкривають кнопкою на панелі виділеного. */
  function addTrigCircle() { cur.engine.addTrig(besidePanel('trig', TrigPanel)); }
  function addIntervals(ex) { cur.engine.addIntervals(ex, besidePanel('iv', IntervalPanel)); }
  /** Відкрити панель name і сказати, скільки місця з боків зайнято. */
  function besidePanel(name, panel) {
    if (columnHidden(name) && window.innerWidth > 700) columnToggle(name);
    return { left: toolsInset(), right: panel.inset() };
  }
  /** Скільки місця ліворуч займають інструменти; унизу (вузьке вікно) — жодного. */
  function toolsInset() {
    var tools = document.querySelector('.board-tools').getBoundingClientRect();
    return tools.height > tools.width ? tools.right - cur.engine.canvas.getBoundingClientRect().left : 0;
  }

  function stLogToggle() {
    var box = stLogEl();
    if (!box || !cur) return;
    box.hidden = !box.hidden;
    stLogSig = '';
    if (box.hidden) { cur.engine.hideSpots(); return; }
    stLogUpdate();
    /* Учнівське приходить живим каналом і не завжди проходить через
       onChange — поки колонка відкрита, перевіряємо раз на 4 с. */
    var host = cur;
    clearInterval(stLogTick);
    stLogTick = setInterval(function () {
      var b = stLogEl();
      if (cur !== host || !b || b.hidden) { clearInterval(stLogTick); return; }
      stLogUpdate();
    }, 4000);
  }

  function stLogGo(i) {
    var e = cur && cur.stlog && cur.stlog[i];
    if (!e) return;
    // слайди могли зсунутись — шукаємо за id, номер лише запасний
    var si = -1;
    cur.board.slides.forEach(function (s, k) { if (s.id === e.sid) si = k; });
    if (si < 0) si = e.slide;
    if (si !== cur.index) selectSlide(si);
    var eng = cur.engine;
    var ids = {};
    e.ids.forEach(function (id) { ids[id] = 1; });
    var items = eng.items().filter(function (it) { return ids[it.id]; });
    if (e.bounds) stShow(e.bounds);
    if (items.length) eng.setSelection(items);
    updateZoom();
  }

  /** Показати місце дошки поруч із колонкою «Що робив учень», а не під нею. */
  function stShow(b) {
    var eng = cur.engine, box = stLogEl();
    // на телефоні колонка накриває дошку — ховаємо, щоб було видно місце
    if (box && window.innerWidth < 700) box.hidden = true;
    /* На компʼютері колонка лежить поверх правого краю дошки: вписуємо
       знайдене у вільну частину, а не під колонку. */
    eng.showBounds(b, 1, box && !box.hidden ? (box.offsetWidth || 0) + 12 : 0);
  }

  var stShown = null;            // який слайд якого заходу показано рамками: «початок заходу:слайд», «all:слайд»
  var SPOTS_MAX = 40;            // рамок на дошці — не більше: найдовші

  /** Натиснули слайд під заходом учня: дошка там, рамки — усі місця, де він зупинявся. Ще раз — рамок немає. */
  function stVisitGo(arg) {
    var cut = String(arg).indexOf(':'), from = String(arg).slice(0, cut), sid = String(arg).slice(cut + 1);
    var v = [allSittings(stVisits.list)].concat(stVisits.list).filter(function (x) { return x && String(x.from) === from; })[0];
    var p = v && v.slides.filter(function (x) { return x.sid === sid; })[0];
    var i = p ? slideIndexById(p.sid) : -1;
    if (i < 0) return;
    var again = stShown === arg && cur.engine.spots().length;
    if (i !== cur.index) selectSlide(i);
    cur.engine.hideSpots();                       // рамки з попереднього натискання тут уже не про те
    stShown = arg;
    if (!again && p.spots.length) showVisited(p.spots);
    updateZoom();
    stLogUpdate();
  }

  function showVisited(spots) {
    var most = Math.max.apply(null, spots.map(function (s) { return s.sec; }));
    var list = spots.slice().sort(function (a, b) { return b.sec - a.sec; }).slice(0, SPOTS_MAX).sort(function (a, b) { return a.n - b.n; });
    function edge(k, far) { return far.apply(null, list.map(function (s) { return s.view[k]; })); }
    stShow({ x1: edge(0, Math.min), y1: edge(1, Math.min), x2: edge(2, Math.max), y2: edge(3, Math.max) });
    cur.engine.showSpots(list.map(function (s) {
      var name = spots.length > 1 ? s.n : peerName();
      return { r: s.view, label: name + (s.sec ? ' · ' + spent(s.sec) : ''), part: most ? s.sec / most : 0.5 };
    }), { color: PEER_COLOR, ms: window.innerWidth < 700 ? 8000 : 0 });      // колонка сховалась — прибрати рамки нічим
  }

  /* Питання учня на цій дошці (asks.js): де їх шукати й скільки місця з боків зайнято. */
  function askEnv() {
    return {
      me: 'tutor',
      slides: function () { return cur.board.slides.map(function (s, i) { return { s: s, name: stSlideName(i) }; }); },
      go: function (sl, it) {
        var i = slideIndexById(sl), a = it.a;
        if (i !== cur.index) selectSlide(i);
        stShow({ x1: a[0] - 150, y1: a[1] - 100, x2: a[2] + 150, y2: a[3] + 250 });
        updateZoom();
      },
      edge: function () {
        var box = stLogEl(), tools = document.querySelector('.board-tools').getBoundingClientRect(), left = cur.engine.canvas.getBoundingClientRect().left;
        return { l: tools.height > tools.width ? tools.right - left + 10 : 10, r: box && !box.hidden ? (box.offsetWidth || 0) + 26 : 16, t: 16, b: 80 };
      }
    };
  }
  /** «Питання · 2» у шапці: скільки чекає відповіді; усе вирішено — кнопка лишається, щоб знайти давнє. */
  function updateAskBtn() {
    var b = document.querySelector('[data-ask-btn]');
    if (!b || !cur) return;
    var n = cur.asks ? cur.asks.tally() : { open: 0, answered: 0, solved: 0 };
    b.hidden = !(n.open + n.answered + n.solved);
    b.classList.toggle('is-waiting', n.open > 0);
    b.querySelector('span').textContent = n.open ? ' ' + n.open : '';
  }

  /** Прийшли з «Питання» (views-asks.js) — показати саме це, з місцем навколо й відкритою карткою. */
  function askGoal() {
    var g = V.askGoal;
    if (!cur || !cur.asks || !g || g.board !== cur.lessonId) return;
    V.askGoal = null;
    cur.asks.find(g.id);
  }

  function updateTgCount() {
    var el = document.querySelector('[data-tg-count]');
    if (!el || !window.TgInbox) return;
    var n = TgInbox.enabled() ? TgInbox.fresh(TgInbox.tasks(TgInbox.list())) : 0;
    el.textContent = n ? ' ' + n : '';
  }
  window.addEventListener('tginbox', updateTgCount);

  // для кого ця дошка: учень уроку, а у власної справи — її назва й мітка
  function boardNames() {
    if (!cur) return [];
    var l = lessonHere();
    if (l) { var st = S.get('students', l.studentId); return st ? [st.name] : []; }
    var d = S.get('desk', cur.lessonId);
    return d ? [d.title, d.tag].filter(Boolean) : [];
  }

  function tgSetupDialog(then) {
    var on = TgInbox.enabled(), st = TgInbox.state();
    C.modal({
      title: 'Завдання з Telegram',
      sub: on ? 'Підключено бота @' + TgInbox.bot() : 'Підключити бота — один раз',
      body:
        (on && st.ok === false ? '<div class="field__hint tg-err">Останнє читання не вдалося: ' + U.esc(st.err) + '</div>' : '') +
        '<ol class="setup-steps">' +
          '<li>У Telegram відкрийте <b>@BotFather</b>, надішліть <b>/newbot</b> і придумайте назву — ' +
            'він відповість токеном (рядок на кшталт <b>123456789:AA…</b>).</li>' +
          '<li>Вставте токен сюди й натисніть «Підключити». Він лишається лише у ваших налаштуваннях.</li>' +
          '<li>Напишіть боту будь-що першим — після цього він прийматиме повідомлення лише від вас.</li>' +
          '<li>Пересилайте завдання боту. Або створіть канал, додайте бота адміністратором і пересилайте туди.</li>' +
          '<li>Перший рядок підпису <b>#Імʼя</b> (наприклад, #Софія) — і на дошці цього учня завдання буде першим і вже позначеним.</li>' +
        '</ol>' +
        '<input class="input mt-2" data-tg-token placeholder="' + (on ? 'Новий токен, якщо треба замінити' : '123456789:AA…') +
          '" autocomplete="off" spellcheck="false" style="width:100%">',
      buttons: [
        on ? { label: 'Відключити бота', act: 'del', onClick: function () {
          TgInbox.disconnect(); updateTgCount(); U.toast('Бота відключено');
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Підключити', kind: 'btn--primary', act: 'go', onClick: function (root, close) {
          var btn = root.querySelector('[data-mb="go"]');
          btn.disabled = true;
          TgInbox.connect(root.querySelector('[data-tg-token]').value).then(function (me) {
            close();
            U.toast('Підключено: @' + me.username, 'ok');
            updateTgCount();
            if (then) then();
          }, function (e) {
            btn.disabled = false;
            U.toast(e.code === 401 ? 'Telegram не впізнав цей токен' : (e.message || 'Немає звʼязку з Telegram'), 'err');
          });
          return false;
        } }
      ]
    });
  }

  function tgDialog() {
    if (!window.TgInbox || !cur) return;
    if (!TgInbox.enabled()) { tgSetupDialog(tgDialog); return; }
    var host = cur;
    var spot = cur.engine.dropPoint(null);          // точку світу фіксуємо зараз
    var names = boardNames();
    // свіже — одразу, але вікно не чекає Telegram довше за дві секунди
    Promise.race([TgInbox.poll(), new Promise(function (r) { setTimeout(r, 2000); })])
      .then(function () { if (cur === host) tgPick(host, spot, names); });
  }

  function tgPick(host, spot, names) {
    var bot = TgInbox.bot(), st = TgInbox.state();
    var items = TgInbox.order(TgInbox.tasks(TgInbox.list()), names).slice(0, TG_SHOW);
    var picked = TgInbox.preselect(items, names);

    function row(it) {
      var own = it.tag && TgInbox.matches(it.tag, names);
      var text = it.text ? (it.text.length > 180 ? it.text.slice(0, 180) + '…' : it.text) : 'Фото';
      return '<label class="tg-item' + (it.used ? ' is-used' : '') + '">' +
        '<input type="checkbox" data-tg-id="' + U.esc(it.id) + '"' + (picked.indexOf(it.id) >= 0 ? ' checked' : '') + '>' +
        (it.photo ? '<span class="tg-thumb" data-tg-th="' + U.esc(it.id) + '"></span>' : '') +
        '<span class="tg-body">' +
          (it.tag ? '<b class="tg-tag' + (own ? ' is-own' : '') + '">#' + U.esc(it.tag) + '</b> ' : '') +
          '<span class="tg-text">' + U.esc(text) + '</span>' +
          '<span class="tg-when">' + U.esc(U.fmtDateTime(it.at)) + (it.used ? ' · уже вставлене' : '') + '</span>' +
        '</span>' +
      '</label>';
    }

    C.modal({
      title: 'Завдання з Telegram',
      sub: '@' + bot + (items.length ? ' · позначте, що покласти на дошку' : ''),
      wide: true,
      body:
        (st.ok === false ? '<div class="field__hint tg-err">Telegram: ' + U.esc(st.err) + '</div>' : '') +
        (items.length
          ? '<div class="tg-list">' + items.map(row).join('') + '</div>'
          : '<div class="tg-empty">Поки порожньо. Перешліть завдання боту @' + U.esc(bot) +
            ' — і воно зʼявиться тут за хвилину.</div>'),
      buttons: [
        { label: 'Налаштування бота', act: 'conf', menu: true, icon: 'settings', onClick: function () {
          setTimeout(function () { tgSetupDialog(); }, 0);
        } },
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        items.length ? { label: 'Покласти на дошку', kind: 'btn--primary', act: 'go', onClick: function (root) {
          var ids = U.$$('[data-tg-id]', root).filter(function (x) { return x.checked; })
            .map(function (x) { return x.getAttribute('data-tg-id'); });
          if (!ids.length) { U.toast('Позначте хоч одне завдання', 'err'); return false; }
          placeTg(items.filter(function (it) { return ids.indexOf(it.id) >= 0; }), spot, host);
        } } : null
      ],
      onMount: function (root) {
        items.forEach(function (it) {
          if (!it.photo) return;
          TgInbox.thumbUrl(it).then(function (url) {
            var el = root.querySelector('[data-tg-th="' + it.id + '"]');
            if (el) el.innerHTML = '<img src="' + U.esc(url) + '" alt="">';
          }, function () {});
        });
      }
    });
  }

  var tgBusy = false;

  function placeTg(list, spot, host) {
    if (tgBusy) { U.toast('Попередні завдання ще кладуться', 'err'); return; }
    tgBusy = true;
    var slideRef = host.engine.slide;
    if (list.length > 2) U.toast('Беру з Telegram ' + U.pl(list.length, 'завдання', 'завдання', 'завдань') + '…');
    var metas = [], done = [], failed = 0;
    var chain = Promise.resolve();
    list.forEach(function (it) {
      chain = chain.then(function () {
        if (cur !== host) return;
        return TgInbox.image(it)
          .then(function (file) { return ImgStore.ingest(file); })
          .then(function (meta) { metas.push(meta); done.push(it.id); })
          .catch(function (e) { failed++; console.warn('Завдання з Telegram не лягло:', it.id, e && e.message); });
      });
    });
    chain.then(function () {
      tgBusy = false;
      if (cur !== host || cur.engine.slide !== slideRef) return;
      if (metas.length) {
        var e = cur.engine;
        var boxes = TgInbox.grid(metas, spot, TG_W, TG_GAP);
        e.snapshot();
        var placed = metas.map(function (m, i) { return e.placeImage(m, boxes[i]); }).filter(Boolean);
        e.setTool('select');
        e.setSelection(placed);
        e.changed();
        var b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
        boxes.forEach(function (x) {
          b.x1 = Math.min(b.x1, x.x); b.y1 = Math.min(b.y1, x.y);
          b.x2 = Math.max(b.x2, x.x + x.w); b.y2 = Math.max(b.y2, x.y + x.h);
        });
        e.showBounds(b, 1);                        // уся сітка в кадрі, не ближче 100 %
        e.render();
        flushSave();
        renderRail();
        updateSelBar();
        TgInbox.markUsed(done);
      }
      if (failed) U.toast('Не вдалося взяти з Telegram ' + U.pl(failed, 'завдання', 'завдання', 'завдань'), 'err');
    });
  }

  /**
   * Фото учня з Telegram → на дошку. Спершу тягнемо їх із Telegram у сховище
   * картинок (рівною сіткою, як завдання), далі — вікно «куди», одразу на
   * дошці учня, відкритій востаннє, і її останньому слайді; там набір висить
   * під вказівником, доки не покажуть місце. Вставлене позначаємо лише
   * після того, як поклали: скасували — фото чекають далі.
   */
  V.tgPhotosToBoard = function (list, studentId, onPlaced) {
    if (!window.ImgStore || !ImgStore.available()) {
      U.toast('Браузер не дає зберігати картинки (немає IndexedDB)', 'err');
      return Promise.resolve(false);
    }
    var st = S.get('students', studentId);
    var metas = [], done = [], failed = 0;
    var chain = Promise.resolve();
    list.forEach(function (it) {
      chain = chain.then(function () {
        return TgInbox.image(it)
          .then(function (file) { return ImgStore.ingest(file); })
          .then(function (meta) { metas.push(meta); done.push(it.id); })
          .catch(function (e) { failed++; console.warn('Фото з Telegram не взялось:', it.id, e && e.message); });
      });
    });
    return chain.then(function () {
      if (failed) U.toast('Не вдалося взяти з Telegram ' + U.pl(failed, 'фото', 'фото', 'фото'), 'err');
      if (!metas.length) return false;
      var boxes = TgInbox.grid(metas, { x: 0, y: 0 }, TG_W, TG_GAP);
      var items = metas.map(function (m, i) {
        var b = boxes[i];
        return { t: 'i', k: m.key, r: m.w / m.h,
                 a: [Math.round(b.x), Math.round(b.y), Math.round(b.x + b.w), Math.round(b.y + b.h)] };
      });
      transferDialog({
        items: items, studentId: studentId, lastSlide: true, prefer: S.studentBoard(studentId),
        title: 'Куди покласти фото',
        sub: (st ? st.name + ' · ' : '') + U.pl(items.length, 'фото', 'фото', 'фото'),
        onPlaced: function () { TgInbox.markUsed(done); if (onPlaced) onPlaced(); }
      });
      return true;
    });
  };

  function homeworkDialog() {
    flushSave();
    var l = lessonHere();
    var st = l ? S.get('students', l.studentId) : null;
    var list = lessonHomework();

    var rows = list.length
      ? list.map(function (h) {
          var overdue = h.status === 'assigned' && U.daysBetween(U.today(), h.dueDate) < 0;
          return '<button class="hw-row" data-act="board-hw-edit" data-arg="' + h.id + '">' +
            '<div style="min-width:0;text-align:left">' +
              '<div class="hw-row__t">' + Frac.html(h.title) + '</div>' +
              '<div class="small muted" style="margin-top:3px">до ' + U.esc(U.fmtDate(h.dueDate)) +
              (h.lessonId !== cur.visitId ? ' · з іншого уроку' : '') +
              ((h.solutions || []).length
                ? ' · учень надіслав ' + U.pl(h.solutions.length, 'фото', 'фото', 'фото')
                : ' · ще не надіслав') +
              '</div>' +
            '</div>' +
            '<span class="spacer">' + C.hwBadge(overdue ? 'skipped' : h.status) + '</span>' +
          '</button>';
        }).join('')
      : '<div class="field__hint">Для цього уроку завдань ще немає.</div>';

    C.modal({
      title: 'Домашнє завдання',
      sub: (st ? st.name : '') + (l ? ' · урок ' + U.fmtDate(l.date) : ''),
      body:
        '<div class="hw-list">' + rows + '</div>' +
        '<div class="field__hint mt-2">Учень бачить ці завдання на сторінці уроку й може ' +
        'надіслати фото розв\'язання до кожного окремо.</div>',
      buttons: [
        { label: 'Закрити', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Задати ДЗ', kind: 'btn--primary', act: 'add', icon: 'plus',
          onClick: function () {
            F.homework(null, { studentId: l ? l.studentId : '', lessonId: cur.visitId, lockStudent: true },
              function () { afterHomeworkChange(); });
          } }
      ]
    });
  }

  /* ============================================================
     Матеріали — просто з дошки
     ============================================================

     Учень на своїй сторінці відкриває лише те, що репетитор позначив для
     уроку. Репетиторові ж на дошці доступна вся бібліотека: знайти файл
     посеред уроку, не виходячи з дошки. Файли лежать у сховищі браузера,
     а яких тут немає (додані на іншому пристрої) — тихо доїжджають із
     сервера (ImgStore.get, див. cloudimages.js). */

  var MAT_EXT_TYPE = {
    pdf: 'application/pdf', txt: 'text/plain;charset=utf-8',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
    bmp: 'image/bmp', avif: 'image/avif',
    mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4'
  };

  function matExt(name) {
    var m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  }

  /* Що браузер покаже сам. SVG і HTML — ні, лише завантаженням: відкриті з
     кабінету, вони виконали б вписаний у них код від імені кабінету. */
  function matViewKind(type, name) {
    type = String(type || '').toLowerCase().split(';')[0];
    var ext = matExt(name);
    if (type === 'image/svg+xml' || ext === 'svg' || /html|xml/.test(type)) return '';
    // PDF — лише там, де браузер сам його показує (Chrome на Android, напр., ні: там — завантаження)
    if (type === 'application/pdf' || ext === 'pdf') return navigator.pdfViewerEnabled === false ? '' : 'pdf';
    if (/^image\//.test(type) || /^(png|jpe?g|gif|webp|bmp|avif)$/.test(ext)) return 'img';
    if (/^video\//.test(type) || /^(mp4|m4v|webm|mov)$/.test(ext)) return 'video';
    if (/^audio\//.test(type) || /^(mp3|wav|ogg|m4a)$/.test(ext)) return 'audio';
    if (type === 'text/plain' || ext === 'txt') return 'text';
    return '';
  }

  function findMatFile(key) {
    var out = null;
    S.db().materials.forEach(function (m) {
      (m.files || []).forEach(function (f) { if (f.key === key) out = f; });
    });
    return out;
  }

  /** Фото полотном — так, як воно стоїть на дошці (q — чверті оберту), і не більше за max пікселів. */
  function photoCanvas(blob, q, max) {
    return createImageBitmap(blob).then(function (bm) {
      var k = Math.min(1, max / Math.max(bm.width, bm.height)), w = Math.round(bm.width * k), h = Math.round(bm.height * k);
      var c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = q % 2 ? h : w;
      c.height = q % 2 ? w : h;
      g.fillStyle = '#fff';                               // прозорий напис у темному вікні іншої програми був би не видний
      g.fillRect(0, 0, c.width, c.height);
      g.translate(c.width / 2, c.height / 2);
      g.rotate(q * Math.PI / 2);
      g.drawImage(bm, -w / 2, -h / 2, w, h);
      return c;
    });
  }

  function quarters(it) { return ((it.q || 0) % 4 + 4) % 4; }

  var COPY_MAX = 2400;                                    // довша сторона картинки в буфері: читається і на великому екрані

  /** Скопійоване — картинкою: одне фото — своїми пікселями, решта — як на дошці. */
  function pictureOf(items) {
    var it = items[0], seen = { items: items };
    if (items.length > 1 || it.t !== 'i') return Board.renderToCanvas(seen, COPY_MAX);
    return ImgStore.get(it.k).then(function (blob) { return blob ? photoCanvas(blob, quarters(it), COPY_MAX) : Board.renderToCanvas(seen, COPY_MAX); });
  }

  /** Копіювати виділене: для дошок — самими обʼєктами, для решти вкладок і програм — картинкою. */
  function copySelected() {
    if (!cur.engine.copySelection()) return false;
    flashCopy();
    ClipImage.put(function () { return pictureOf(Board.clipboard); }).then(function (ok) {
      if (!ok) U.toast('Браузер не дав покласти картинку в буфер: на дошку копія вставиться, в інші програми — ні', 'err');
    });
    return true;
  }

  /* Скопіювалось — кнопка коротко підсвічується, без повідомлення. */
  function flashCopy() {
    var el = document.querySelector('[data-sel-bar] [data-act="board-copy"]');
    if (!el) return;
    holdSelBar();
    el.classList.add('is-on');
    setTimeout(function () { el.classList.remove('is-on'); }, 700);
  }

  /* Фото з дошки — файлом на компʼютер. Повернуте на дошці зберігається так, як його видно, а не як прийшло з телефона. */
  function saveImageFile(it) {
    if (!it || it.t !== 'i' || !it.k) return;
    var lesson = lessonHere();
    var base = ((lesson && lesson.topic) || 'фото').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60);
    window.ImgStore.get(it.k).then(function (blob) {
      if (!blob) throw new Error('немає');
      var q = quarters(it);
      if (!q || !window.createImageBitmap) return blob;
      return photoCanvas(blob, q, Infinity).then(function (c) {
        return new Promise(function (res) { c.toBlob(function (b) { res(b || blob); }, 'image/jpeg', 0.92); });
      });
    }).then(function (blob) {
      var ext = (/\/(png|gif|webp|jpe?g|svg)/.exec(blob.type || '') || [, 'jpg'])[1].replace('jpeg', 'jpg');
      downloadBlob(blob, base + ' ' + it.id.slice(-4) + '.' + ext);
    }).catch(function () {
      U.toast('Цього фото тут немає — воно ще не завантажилось на цей пристрій', 'error');
    });
  }

  function downloadBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name || 'файл';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* Як відкривається файл.

     Спершу — копія в цьому браузері: файл же завантажували саме звідси.
     PDF показує власний переглядач (pdfview.html, pdf.js) — правила
     захисту кабінету не дають браузеру показати PDF із локальної копії
     самому. Картинку, відео, звук і текст вкладка показує сама.

     Сервер — лише коли копії тут немає (файл додали з іншого пристрою).
     Досі було навпаки: кожне відкриття тягнуло файл із Supabase, і
     8-мегабайтний PDF на кожному уроці з'їдав квоту (Egress). */
  function openMatFile(f) {
    if (!f) { U.toast('Файл не знайдено — можливо, його прибрали з матеріалу', 'err'); return; }
    if (!window.ImgStore || !window.ImgStore.available()) { U.toast('Сховище файлів недоступне', 'err'); return; }
    var kind = matViewKind(f.type, f.name);
    /* Вкладку відкриваємо одразу, ще в самому натисканні: якби вона
       відкривалась після запиту до сервера, браузер заблокував би її як
       спливне вікно. Поки шукаємо файл, у ній — лише назва. */
    var w = kind ? window.open('', '_blank') : null;
    if (w) {
      try {
        w.opener = null;                          // відкрита сторінка не дістане до кабінету
        w.document.title = f.name || 'Файл';
        w.document.body.style.cssText = 'margin:0;padding:28px;font:15px system-ui,sans-serif;color:#7e90ae';
        w.document.body.textContent = 'Відкриваю «' + (f.name || 'файл') + '»…';
      } catch (e) {}
    }
    /* Сховище віддає файл із тим типом, з яким його вивантажили. Лише коли
       цей тип браузер покаже сам; текст — завжди з копії тут (там ми
       задаємо кодування, інакше українське бувало кракозябрами). */
    var srvType = String(f.type || '').toLowerCase();
    var viaServer = w && kind !== 'text' &&
      /^(application\/pdf|image\/(png|jpe?g|gif|webp|bmp|avif)|video\/|audio\/)/.test(srvType);
    window.ImgStore.get(f.key).then(function (blob) {
      if (!blob) {
        var signed = (viaServer && window.Cloud && Cloud.signedFileUrl) ? Cloud.signedFileUrl(f.key) : Promise.resolve(null);
        return signed.then(function (url) {
          if (url && w && !w.closed) { w.location.href = url; return; }
          if (w) w.close();
          F.fileMissing(f.key, f.name || 'файл', function () { openMatFile(f); });
        });
      }
      if (w && !w.closed && kind === 'pdf') {
        // адреса — після «#» (PdfView.hash): назва файлу нікуди не їде
        w.location.href = 'pdfview.html#k=' + encodeURIComponent(f.key) + '&n=' + encodeURIComponent(f.name || '');
        return;
      }
      if (w && !w.closed) {
        var type = (kind === 'text' ? MAT_EXT_TYPE.txt : '') || blob.type || f.type || MAT_EXT_TYPE[matExt(f.name)] || '';
        if (type && blob.type !== type) blob = new Blob([blob], { type: type });
        var local = URL.createObjectURL(blob);
        w.location.href = local;
        setTimeout(function () { URL.revokeObjectURL(local); }, 5 * 60000);
        return;
      }
      if (w) w.close();
      downloadBlob(blob, f.name);
    }).catch(function (e) {
      if (w) w.close();
      U.toast('Не вдалося відкрити файл: ' + ((e && e.message) || e), 'err');
    });
  }

  function matSize(n) {
    if (!n) return '';
    return n < 1024 ? n + ' Б' : n < 1048576 ? Math.round(n / 1024) + ' КБ' : (n / 1048576).toFixed(1) + ' МБ';
  }
  function matUrlText(u) {
    var s = String(u || '');
    try { s = decodeURI(s); } catch (e) { /* зіпсоване кодування — як є */ }
    return s.replace(/^https?:\/\/(www\.)?/, '');
  }

  function materialRow(m, fresh) {
    var files = m.files || [];
    var rules = (m.type === 'theory' && m.rules) || [];
    var typeIcon = { link: 'link', file: 'file', note: 'note', theory: 'book' };
    var find = [m.title, m.topic, m.note, m.url].concat(files.map(function (f) { return f.name; }))
      .concat(rules.map(function (r) { return r.title; })).join(' ').toLowerCase();

    return '<div class="bm-item' + (fresh ? ' is-new' : '') + '" data-find="' + U.esc(find) + '">' +
      '<div class="bm-item__h">' + icon(typeIcon[m.type] || 'file', 16) +
        '<span class="bm-item__t">' + Frac.html(m.title || 'Без назви') + '</span>' +
        '<button type="button" class="icon-btn bm-item__del" data-bm-del="' + U.esc(m.id) + '" ' +
          'title="Видалити матеріал" aria-label="Видалити матеріал">' + icon('trash', 15) + '</button></div>' +
      (m.note ? '<div class="bm-item__note">' + Frac.html(m.note) + '</div>' : '') +
      (files.length || m.url
        ? '<div class="file-list">' +
          files.map(function (f) {
            var view = !!matViewKind(f.type, f.name);
            return '<button type="button" class="file-row" data-mf="' + U.esc(f.key) + '" ' +
              'title="' + (view ? 'Відкрити в новій вкладці' : 'Завантажити') + '">' +
              '<span class="file-row__i">' + icon('file', 15) + '</span>' +
              '<span class="file-row__n">' + U.esc(f.name || 'файл') + '</span>' +
              '<span class="small muted spacer">' + matSize(f.size) + '</span>' +
              '<span class="file-row__d">' + icon(view ? 'eye' : 'download', 15) + '</span></button>';
          }).join('') +
          (m.url
            ? '<a class="file-row" href="' + U.esc(m.url) + '" target="_blank" rel="noopener">' +
              '<span class="file-row__i">' + icon('link', 15) + '</span>' +
              '<span class="file-row__n">' + U.esc(matUrlText(m.url)) + '</span></a>'
            : '') +
          '</div>'
        : '') +
      (rules.length && window.MathFmt
        ? '<details class="bm-rules"><summary>' + U.pl(rules.length, 'правило', 'правила', 'правил') + '</summary>' +
          rules.map(function (r) {
            var f = r.kind === 'plot' ? MathFmt.plot((r.formula || '').trim()) : MathFmt.render(r.formula);
            return '<div class="bm-rule">' +
              (r.title ? '<div class="bm-rule__h">' + Frac.html(r.title) + '</div>' : '') +
              (f ? '<div>' + f + '</div>' : '') +
              (r.example ? '<div class="bm-rule__e">' + MathFmt.render(r.example) + '</div>' : '') +
            '</div>';
          }).join('') + '</details>'
        : '') +
    '</div>';
  }

  function materialsDialog() {
    flushSave();
    /* Першим — відкрите учневі на цьому уроці, другим — закріплене за
       учнем (картка учня), далі вся бібліотека категоріями (S.materialGroups). */
    var forLesson = (cur.board && cur.board.share && cur.board.share.materials) || [];
    var lesson = lessonHere();
    var studentId = lesson ? lesson.studentId : null;

    // fresh — id щойно доданих: підсвічені
    function listHtml(fresh) {
      var groups = S.materialGroups(forLesson, studentId);
      if (!groups.length) {
        return '<div class="field__hint">Бібліотека матеріалів порожня. Додайте файл кнопкою внизу або ' +
          'зайдіть у розділ «Матеріали».</div>';
      }
      return groups.map(function (g) {
        return '<div class="bm-group"><div class="bm-group__h">' + Frac.html(g.title) + '</div>' +
          g.items.map(function (m) { return materialRow(m, (fresh || []).indexOf(m.id) > -1); }).join('') + '</div>';
      }).join('') +
      '<div class="field__hint" data-bm-none hidden>Нічого не знайдено.</div>';
    }

    C.modal({
      title: 'Матеріали',
      sub: 'уся бібліотека · файли відкриваються в новій вкладці',
      wide: true,
      body: (C.handheld() ? '' : F.folderNoteHtml()) +
        '<input class="input bm-search" type="search" data-bm-q placeholder="Пошук: назва, тема, файл" aria-label="Пошук матеріалів">' +
        '<div class="bm-list">' + listHtml() + '</div>',
      buttons: [
        { label: C.handheld() ? 'Додати файл' : 'Додати з компʼютера', kind: 'btn--soft spacer', icon: 'upload', act: 'file', close: false },
        { label: 'Закрити', kind: 'btn--ghost', act: 'cancel' }
      ],
      onMount: function (root) {
        var list = root.querySelector('.bm-list');
        var q = root.querySelector('[data-bm-q]');
        F.fillFolderNotes(root);
        var btn = root.querySelector('[data-mb="file"]');

        /* Матеріал, якого в бібліотеці ще немає: вибрав файл (чи кинув його
           мишею просто у вікно) — і він уже серед закріплених за учнем. */
        function add(files) {
          if (!files.length) return;
          btn.disabled = true;
          F.addFiles(files, studentId).then(function (added) {
            btn.disabled = false;
            if (!added.length) return;
            q.value = '';
            list.innerHTML = listHtml(added.map(function (m) { return m.id; }));
            var el = list.querySelector('.is-new');
            if (el) el.scrollIntoView({ block: 'center' });
          });
        }
        btn.addEventListener('click', function () { F.pickFiles(add); });

        /* Без цього файл, кинутий у вікно, браузер відкривав би замість
           кабінету — посеред уроку. */
        function withFiles(e) {
          return Array.prototype.indexOf.call((e.dataTransfer && e.dataTransfer.types) || [], 'Files') > -1;
        }
        root.addEventListener('dragover', function (e) {
          if (!withFiles(e)) return;
          e.preventDefault();
          root.classList.add('is-dropping');
        });
        root.addEventListener('dragleave', function (e) {
          if (!root.contains(e.relatedTarget)) root.classList.remove('is-dropping');
        });
        root.addEventListener('drop', function (e) {
          if (!withFiles(e)) return;
          e.preventDefault();
          root.classList.remove('is-dropping');
          add(Array.prototype.slice.call(e.dataTransfer.files));
        });

        root.addEventListener('click', function (e) {
          var d = e.target.closest('[data-bm-del]');
          if (d) { deleteMaterial(d); return; }
          var b = e.target.closest('[data-mf]');
          if (b) openMatFile(findMatFile(b.getAttribute('data-mf')));
        });

        /* Видалити — другим дотиком: перший робить кошик червоним
           «Видалити?» на 3 секунди. Друге вікно поверх цього не
           відкриваємо. Копія в теці на компʼютері лишається — це файли
           людини, кабінет їх не стирає. */
        function deleteMaterial(btn) {
          var id = btn.getAttribute('data-bm-del');
          if (!btn.classList.contains('is-armed')) {
            btn.classList.add('is-armed');
            btn.innerHTML = icon('trash', 15) + '<span>Видалити?</span>';
            setTimeout(function () {
              if (!btn.isConnected) return;
              btn.classList.remove('is-armed');
              btn.innerHTML = icon('trash', 15);
            }, 3000);
            return;
          }
          // у списку «відкрито учневі» id лишиться, але S.materialGroups таких і так не показує
          S.remove('materials', id);
          S.gcImages();
          var item = btn.closest('.bm-item');
          if (item) item.remove();
        }
        q.addEventListener('input', function () {
          var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
          var shown = 0;
          U.$$('.bm-group', root).forEach(function (g) {
            var n = 0;
            U.$$('.bm-item', g).forEach(function (it) {
              var hay = it.getAttribute('data-find') || '';
              var ok = words.every(function (w) { return hay.indexOf(w) >= 0; });
              it.style.display = ok ? '' : 'none';
              if (ok) n++;
            });
            g.style.display = n ? '' : 'none';
            shown += n;
          });
          var none = root.querySelector('[data-bm-none]');
          if (none) none.hidden = shown > 0;
        });
      }
    });
  }

  /* Після зміни завдань оновлюємо лічильник і, якщо урок опубліковано,
     одразу перевидаємо — інакше учень побачив би старий список. */
  function afterHomeworkChange() {
    updateHwCount();
    if (!cur || !cur.board.share) return;
    if (window.Cloud && Cloud.available() && Cloud.signedIn()) resend();
  }

  /* Вибір матеріалів, які поїдуть учневі разом з уроком.
     Бібліотека — робоча кухня репетитора, тому відкриваємо тільки те,
     що він позначив сам, і для кожного уроку окремо. */
  /* Матеріали цього учня — ті, що вже прив'язані до нього (m.students).
     Ідуть першими: їх і шукають найчастіше. Прив'язка ставиться сама, коли
     матеріал позначають для учня (readPicked), і видно її в картці учня. */
  function linkedTo(m, studentId) {
    return !!studentId && (m.students || []).indexOf(studentId) > -1;
  }

  function materialPicker(chosen, studentId) {
    var all = S.db().materials;
    if (!all.length) {
      return '<div class="field__hint mt-2">Матеріалів у бібліотеці ще немає.</div>';
    }
    var OWN = '\u0001';                       // ключ групи «Матеріали учня» — завжди перша
    var byTopic = {};
    all.forEach(function (m) {
      var t = linkedTo(m, studentId) ? OWN : (m.topic || 'Загальне');
      (byTopic[t] = byTopic[t] || []).push(m);
    });
    return '<details class="sync-more mt-2"' + (chosen.length ? ' open' : '') + '>' +
      '<summary>Матеріали для учня' + (chosen.length ? ' · ' + chosen.length : '') + '</summary>' +
      // пошук: матеріалів бувають сотні, гортати їх — довго
      '<input class="input mt-2" type="search" data-mat-q placeholder="Пошук матеріалу — назва чи тема">' +
      '<div class="mat-pick">' +
      '<div class="small muted" data-mat-none hidden style="padding:10px 4px">Нічого не знайшлося</div>' +
      Object.keys(byTopic).sort(function (a, b) { return a.localeCompare(b, 'uk'); }).map(function (t) {
        return '<div class="mat-pick__h" data-mat-h>' + (t === OWN ? 'Матеріали учня' : Frac.html(t)) + '</div>' +
          byTopic[t].map(function (m) {
            var n = (m.files || []).length;
            var nr = (m.type === 'theory' && (m.rules || []).length) || 0;
            /* Матеріал без посилання, файлів і правил учневі показувати нема
               сенсу: він побачить назву, під якою нічого не відкривається.
               Краще попередити тут, ніж щоб учень тицяв у порожнє. */
            var empty = !n && !m.url && !nr;
            var tail = nr
              ? ' <span class="muted">· ' + U.pl(nr, 'правило', 'правила', 'правил') + '</span>'
              : n
                ? ' <span class="muted">· ' + U.pl(n, 'файл', 'файли', 'файлів') + '</span>'
                : m.url ? ' <span class="muted">· посилання</span>'
                        : ' <span class="mat-pick__empty">· порожній</span>';
            var heavy = (m.files || []).some(function (f) { return f.size > Cloud.FILE_MAX; });
            if (heavy) tail += ' <span class="mat-pick__empty">· понад 50 МБ, учневі не піде</span>';
            var find = ((m.title || '') + ' ' + (m.topic || '') + ' ' + (m.note || '')).toLowerCase();
            return '<label class="mat-pick__r' + (empty ? ' is-empty' : '') + '" data-find="' + U.esc(find) + '"' +
              (empty ? ' title="Ні файлу, ні посилання — учневі нічого відкривати"' : '') + '>' +
              '<input type="checkbox" data-mat="' + m.id + '"' +
              (chosen.indexOf(m.id) > -1 ? ' checked' : '') + '>' +
              '<span>' + Frac.html(m.title) + tail + '</span></label>';
          }).join('');
      }).join('') +
      '</div>' +
      '<div class="field__hint mt-2">Учень побачить лише позначене, і лише за цим посиланням. ' +
      'Позначені «порожній» відкрити не вийде — до них спершу треба додати файл або посилання.</div>' +
      '</details>';
  }

  /** Позначені матеріали. З учнем — ще й прив'язати їх до нього (його розділ). */
  function readPicked(root, studentId) {
    var ids = U.$$('[data-mat]', root).filter(function (el) { return el.checked; })
      .map(function (el) { return el.dataset.mat; });
    if (studentId) linkMaterials(studentId, ids);
    return ids;
  }

  function linkMaterials(studentId, ids) {
    ids.forEach(function (id) { S.pinMaterial(id, studentId); });
  }
  V.linkMaterials = linkMaterials;

  /* Пошук у списку матеріалів: рядки, що не підходять, ховаються разом
     із порожніми заголовками тем. Слухач один на всю сторінку — список
     малюється в різних вікнах. */
  document.addEventListener('input', function (e) {
    var q = e.target;
    if (!q || !q.matches || !q.matches('[data-mat-q]')) return;
    var box = q.parentNode && q.parentNode.querySelector('.mat-pick');
    if (!box) return;
    var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0, head = null, inHead = 0;
    function closeHead() { if (head) head.hidden = !inHead; }
    Array.prototype.forEach.call(box.children, function (el) {
      if (el.hasAttribute('data-mat-h')) { closeHead(); head = el; inHead = 0; return; }
      if (!el.hasAttribute('data-find')) return;
      var hay = el.getAttribute('data-find');
      var ok = words.every(function (w) { return hay.indexOf(w) >= 0; });
      el.hidden = !ok;
      if (ok) { inHead++; shown++; }
    });
    closeHead();
    var none = box.querySelector('[data-mat-none]');
    if (none) none.hidden = shown > 0;
  });

  /* Той самий вибір матеріалів потрібен і в порталі учня — щоб репетитор
     не вчився двом різним спискам, віддаємо його назовні. */
  V.materialPicker = materialPicker;
  V.readPickedMaterials = readPicked;

  /**
   * Опублікувати дошку уроку, не відкриваючи її. Потрібно порталу:
   * учень має заходити в самі уроки, а не лише бачити їх у розкладі.
   *
   * Уже опубліковані не чіпаємо: поки репетитор працює на дошці, вона
   * оновлюється сама, і смикати її звідси — зайвий трафік.
   * Повертає адресу або '' , якщо публікувати нема чого.
   */
  /**
   * Чи є що показувати учневі в цьому уроці. Не лише записи на дошці:
   * урок із заданим домашнім теж варто відкрити, навіть якщо дошка чиста —
   * саме там учень побачить завдання й надішле розв'язання.
   */
  V.lessonHasContent = function (lessonId) {
    var key = S.boardOf(lessonId), board = S.getBoard(key);
    var ink = board && (board.slides || []).some(function (s) {
      return !s.hidden && (s.items || []).length;
    });
    if (ink) return true;
    // дошка одна на всі уроки: завдання будь-якого з них — на її сторінці (огляд v274)
    var l = S.boardLesson(key);
    return !!l && pageHomework(l).length > 0;
  };

  /**
   * Перевидати урок, не відкриваючи дошку: кнопка в «Чи все ціле» і
   * V.resendStale. На відміну від publishLessonBoard, шле беззастережно:
   * тут ми вже знаємо, що в учня старе.
   */
  /* Перевидання «запікає» фігури рушієм дошки, а його на старті кабінету
     немає — він підвантажується окремо (App.need у app.js). */
  function withEngine(fn) {
    return function () {
      var args = arguments, self = this;
      if (window.Board || !window.App || !App.need) return fn.apply(self, args);
      return App.need('board').then(function () { return fn.apply(self, args); });
    };
  }

  V.republishLesson = withEngine(function (lessonId) {
    var board = S.getBoard(lessonId);
    if (!board || !board.share || !board.share.token) return Promise.resolve(false);
    if (!(window.Cloud && Cloud.available() && Cloud.signedIn())) {
      return Promise.reject(new Error('Немає входу в синхронізацію'));
    }
    return sendLesson(board, board.share);
  });

  var HW_MOVED = 'змінилось домашнє';

  /* Чому за посиланням не те, що на дошці, — або ''. */
  function whyStale(board, sent) {
    if (!board.share.v) return 'ще не відправлено';      // посилання є, а сторінка жодного разу не доїхала
    if (!published(board)) {
      return landed(board.share)
        ? 'сторінка зі старої версії кабінету'
        : 'сторінка лишилась на старому сервері, посилання не відкривається';
    }
    // не відомо, що там (слали з іншого браузера чи до v275), — порівнюємо з часом посилання
    if (!sent || sent.ok) return homeworkMoved(board, sent || { at: board.share.at }) ? HW_MOVED : '';
    return /fetch|network|abort/i.test(sent.err || '') ? 'останнього разу не було звʼязку' : sent.err || 'не дійшло';
  }

  /**
   * Уроки, де учень бачить не те, що на дошці: → [{lessonId, why}].
   * Сторінки немає на цьому сервері; остання відправка зірвалась; картинка
   * тут є, а до учня не поїхала (повернули її чи дотягли вже після
   * відправки). Картинка, якої немає й тут, — не причина: слати нічого.
   */
  V.staleForStudents = withEngine(function () {
    var log = publogAll(), rows = [];
    return S.sharedBoards().reduce(function (chain, b) {
      return chain.then(function () {
        var why = whyStale(b, log[b.lessonId]);
        if (why) { rows.push({ lessonId: b.lessonId, why: why }); return null; }
        var left = Cloud.notShared(b.share.token, window.Board.imageKeysIn(b.slides.filter(function (s) { return !s.hidden; })));
        return left.length && F.absentKeys(left).then(function (absent) {
          var n = absent ? left.length - absent.length : 0;
          if (n) rows.push({ lessonId: b.lessonId, why: U.pl(n, 'картинка не дійшла', 'картинки не дійшли', 'картинок не дійшло') });
        });
      });
    }, Promise.resolve()).then(function () { return rows; });
  });

  var resendPause = U.pauses(60000, 6 * 3600000), resending = false;

  /* Що досилаємо. Пауза росте, поки не доходить та сама сторінка; нове
     домашнє — уже інша сторінка, і чекати за попередніми їй нічого. */
  function delivery(row) {
    var l = row.why === HW_MOVED && S.boardLesson(row.lessonId);
    return l ? row.lessonId + ' ' + homeworkSig(l) : row.lessonId;
  }

  /**
   * Досилаємо самі, без жодної кнопки: по одному уроку за раз, лише коли
   * жодної дошки не відкрито (збірка великої сторінки забирає процесор), а
   * той самий урок — дедалі рідше. Кличе app.js щохвилини.
   */
  function idle() {
    return !resending && !cur && Cloud.available() && Cloud.signedIn() && navigator.onLine !== false &&
      document.visibilityState === 'visible' && !C.handheld();
  }

  V.resendStale = function () {
    if (!idle()) return Promise.resolve();
    resending = true;
    return V.staleForStudents().then(function (rows) {
      var next = rows.filter(function (r) { return !resendPause.left(delivery(r)); })[0];
      if (!next || cur) return null;                // дошку відкрили, поки ми дивились
      resendPause.miss(delivery(next));
      return V.republishLesson(next.lessonId);
    }).catch(function () {}).then(function () { resending = false; });
  };

  /* ---------- У кожного учня дошка одна (23.12.26) ----------
     Окремі дошки, зроблені до 12.12 на кожен урок, кабінет сам складає
     слайдами на дошку учня (S.foldBoard) — у тій самій тиші, що й
     досилання: жодної дошки не відкрито, звʼязок є. */

  /* Посилання на давню дошку в учня лишається робочим: відтепер воно веде на
     дошку учня (moved у share.html). Матеріали, відкриті за ним, — теж туди. */
  function moveLink(board, home) {
    var from = board.share, to = home.share;
    if (!from || !from.token) return Promise.resolve();
    return Cloud.publishShareData(from.token, board.lessonId, '', JSON.stringify({ moved: to.token })).then(function () {
      from.moved = to.token;
      to.materials = to.materials || [];
      (from.materials || []).forEach(function (m) { if (to.materials.indexOf(m) < 0) to.materials.push(m); });
      saveLink(board.lessonId);
      saveLink(home.lessonId);
    });
  }

  /* Переносимо те, що є насправді, а не те, що памʼятає цей браузер: обидві
     дошки спершу дочитано й звірено. Не вийшло чи дошку саме відкрили — згодом. */
  function foldOne(lesson) {
    var home = S.getBoard(S.studentBoard(lesson.studentId).lessonId), ids = [home.lessonId, lesson.id];
    return moveLink(S.getBoard(lesson.id), home).then(function () {
      return Promise.all(ids.map(function (id) { return !window.BoardOps || BoardOps.caughtUp(id); }));
    }).then(function (ready) {
      if (cur || ready.indexOf(false) >= 0) throw new Error('не зараз');
      S.foldBoard(lesson.id);
    });
  }

  var foldAll = withEngine(function (lessons) {
    return lessons.reduce(function (chain, l) {
      resendPause.miss('fold ' + l.id);
      return chain.then(function () { return foldOne(l); }).catch(function () {});     // не склалась — решті не заважає
    }, Promise.resolve());
  });

  V.foldBoards = function () {
    var all = idle() ? S.looseBoards() : [];
    var loose = all.filter(function (l) { return !resendPause.left('fold ' + l.id); });
    if (!loose.length) return Promise.resolve();
    resending = true;
    return foldAll(loose).catch(function () {}).then(function () {
      resending = false;
      // «Архів дошок» на екрані спорожнів
      if (window.App && App.render && !cur && S.looseBoards().length !== all.length) App.render();
    });
  };

  /** Щохвилини (app.js): скласти окремі дошки, дослати недоставлене. */
  V.tidyBoards = function () { return V.foldBoards().then(V.resendStale); };

  var publishing = {};                      // дошка → обіцянка посилання

  V.publishLessonBoard = withEngine(function (id) {
    if (!window.Cloud || !Cloud.available() || !Cloud.signedIn()) return Promise.resolve('');
    // портал питає про всі уроки разом, а дошка в них одна — і посилання має бути одне
    var key = S.boardOf(id);
    if (!publishing[key]) {
      publishing[key] = publishBoard(key);
      publishing[key].catch(function () {}).then(function () { delete publishing[key]; });
    }
    return publishing[key];
  });

  function publishBoard(lessonId) {
    var board = S.getBoard(lessonId);

    /* Уже опублікований урок перевидаємо лише тоді, коли він зроблений
       старішим переглядачем. Інакше учень нових можливостей не побачить,
       скільки б не оновлював сторінку: у нього збережений знімок. */
    if (board && board.share && board.share.token) {
      var url = Cloud.shareUrl(board.share.token);
      if (published(board)) return Promise.resolve(url);

      // не вийшло — хай лишається стара сторінка, якщо вона тут є; немає — посилання вести нікуди
      return sendLesson(board, board.share).catch(function () { return landed(board.share) ? url : ''; });
    }

    // порожній урок відкривати нема сенсу — учень побачить білий аркуш
    if (!V.lessonHasContent(lessonId)) return Promise.resolve('');

    // дошки може ще не бути — урок міг мати тільки домашнє
    if (!board) board = S.ensureBoard(lessonId);

    board.share = { token: Cloud.newShareToken(), at: new Date().toISOString(), materials: [] };
    saveLink(lessonId);
    return sendLesson(board, board.share);
  }

  /** Опублікувати урок і покласти посилання в буфер обміну. */
  function publishShare(st, token, isUpdate, root) {
    var id = cur.lessonId, share = cur.board.share || { token: token, at: new Date().toISOString() };
    share.materials = readPicked(root, st && st.id);
    /* Посилання — на свою дошку ще до відправки: що відкриють тим часом,
       неважливо, а зірветься відправка — її дошле V.resendStale. */
    cur.board.share = share;
    S.saveBoard(cur.board);
    U.toast(isUpdate ? 'Оновлюю урок…' : 'Готую урок для учня…');
    return sendLesson(cur.board, share).then(function (url) {
      if (!cur || cur.lessonId !== id) return url;        // уже на іншій сторінці: посилання чекає у вікні «Надіслати учню»
      joinLive();
      /* Телефон: iPhone не дає писати в буфер після мережевого запиту —
         дотик, що його дозволяв, уже «прохолов», і посилання не копіювалось.
         Тож нове посилання показуємо у вікні з «Поділитися…»: це свіжий
         дотик, і системне меню (Telegram, Viber, пошта) відкривається. */
      if (phoneShare()) {
        if (isUpdate) U.toast('Урок оновлено', 'ok');
        else shareDialog();
        return url;
      }
      // копіюємо одразу: людина щойно натиснула кнопку, отже дозвіл є
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          U.toast('Посилання скопійовано', 'ok');
        }).catch(function () {
          U.toast('Готово. Скопіюйте посилання з вікна', 'ok');
        });
      } else {
        U.toast('Готово', 'ok');
      }
      return url;
    }).catch(function (e) {
      U.toast('Не вдалося опублікувати: ' + (e && e.message ? e.message : e), 'err');
    });
  }

  function shareDialog() {
    flushSave();
    var id = cur.lessonId;
    var l = lessonHere();
    var st = l ? S.get('students', l.studentId) : null;
    var filled = cur.board.slides.filter(function (s) { return (s.items || []).length; }).length;

    var canLink = !!(window.Cloud && Cloud.available() && Cloud.signedIn());
    var share = cur.board.share || null;
    /* Сторінка ще жодного разу не доїхала — посилання ще немає: «Створити
       посилання» дошле її з тим самим кодом. Лишилась на старому сервері —
       посилання в учня є, і його можна оновити чи відкликати. */
    var url = (canLink && share && share.v) ? Cloud.shareUrl(share.token) : '';

    var facts =
      '<div class="card" style="padding:14px 16px">' +
        '<div class="row small" style="padding:5px 0"><span class="muted">Урок</span>' +
        '<span class="spacer bold right">' + Frac.html(l ? (l.topic || 'без теми') : '—') + '</span></div>' +
        '<div class="row small" style="padding:5px 0"><span class="muted">Слайдів із записами</span>' +
        '<span class="spacer bold">' + filled + ' з ' + cur.board.slides.length + '</span></div>' +
      '</div>';

    /* Синхронізації немає — лишається старий спосіб, файлом. */
    if (!canLink) {
      C.modal({
        title: 'Надіслати дошку учню',
        sub: st ? st.name : '',
        body:
          '<p style="line-height:1.65;color:var(--ink-2);margin:4px 0 16px">' +
          'Програма збере <b>окремий HTML-файл</b> з усіма слайдами цього уроку — ' +
          'надішліть його в Telegram чи поштою. Учень відкриє файл у будь-якому браузері, ' +
          'зможе гортати слайди й наближати записи. Редагувати не зможе.' +
          '<br><br>Щоб замість файлу давати посилання, увімкніть синхронізацію в Налаштуваннях.</p>' +
          facts,
        buttons: [
          { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
          { label: 'Зібрати файл', kind: 'btn--primary', act: 'go', icon: 'download',
            onClick: function () { downloadViewer(l, st); } }
        ]
      });
      return;
    }

    /* Посилання вже створене — показуємо його, даємо оновити або відкликати. */
    if (share && url) {
      C.modal({
        title: 'Посилання для учня',
        sub: st ? st.name : '',
        body:
          '<p style="line-height:1.65;color:var(--ink-2);margin:4px 0 12px">' +
          'Учень відкриє цю сторінку без жодного входу й побачить <b>тільки цей урок</b>. ' +
          'До решти ваших даних доступу немає.</p>' +
          '<input class="input" readonly value="' + U.esc(url) + '" ' +
          'data-selectall style="font-size:12px">' +
          '<div class="field__hint mt-2">Сторінка оновлюється сама: під час роботи — ' +
          'приблизно раз на хвилину, і одразу коли ви виходите з дошки. ' +
          'Кнопка «Оновити» потрібна лише якщо хочете не чекати.</div>' +
          facts +
          materialPicker((share && share.materials) || [], st && st.id),
        buttons: [
          { label: 'Закрити', kind: 'btn--ghost', act: 'cancel' },
          { label: 'Відкликати', kind: 'btn--danger', act: 'revoke',
            onClick: function () {
              /* Відкликання стирає й те, що надіслав учень. Якщо щось із
                 надісланого ще не забрано до себе, воно зникне назавжди —
                 і людина про це не дізнається. Тому спершу дивимось, чи
                 порожньо, і лише потім питаємо. */
              window.Cloud.shareContributions(share.token).then(function (rows) {
                var n = (rows || []).length;
                /* З дошки посилання зникає ще до запиту: інакше вихід із неї
                   встигав надіслати сторінку знову — вже після відкликання. */
                function keep(link) {
                  var b = boardOf(id);
                  if (!b) return;
                  if (link) b.share = link; else delete b.share;
                  S.saveBoard(b);
                  if (cur && cur.lessonId === id) { leaveLive(); joinLive(); }
                }
                function doRevoke() {
                  keep(null);
                  window.Cloud.revokeShare(share.token).then(function () {
                    U.toast('Посилання більше не працює', 'ok');
                  }).catch(function (e) {
                    keep(share);
                    U.toast('Не вдалося відкликати: ' + (e && e.message ? e.message : e), 'err');
                  });
                }
                if (!n) { doRevoke(); return; }
                C.confirm('Учень надіслав ' + U.pl(n, 'запис', 'записи', 'записів') +
                  ', які ще не забрані',
                  'Відкликання прибере їх разом із посиланням, і повернути їх буде ' +
                  'нізвідки. Спершу відкрийте дошку й дочекайтеся, поки вони зʼявляться.',
                  doRevoke, 'Все одно відкликати');
              });
            } },
          { label: 'Оновити', kind: phoneShare() ? 'btn--ghost' : 'btn--primary', act: 'go', icon: 'refresh',
            onClick: function (root) { publishShare(st, share.token, true, root); } },
          /* Телефон: посилання — одразу в Telegram чи Viber системним
             «Поділитися», без копіювання з поля. Вікно лишається: якщо
             людина передумала в системному меню, посилання на місці. */
          phoneShare()
            ? { label: 'Поділитися…', kind: 'btn--primary', act: 'share', icon: 'share', close: false,
                onClick: function () {
                  navigator.share({ title: (l && l.topic) || 'Урок', url: url }).catch(function () {});
                  return false;
                } }
            : null
        ]
      });
      return;
    }

    /* Посилання ще немає. */
    C.modal({
      title: 'Надіслати дошку учню',
      sub: st ? st.name : '',
      body:
        '<p style="line-height:1.65;color:var(--ink-2);margin:4px 0 16px">' +
        'Створіть <b>посилання</b> — учень відкриє його в будь-якому браузері й побачить ' +
        'тільки цей урок: слайди, теорію та домашнє завдання. Ні входу, ні паролів, ' +
        'ні доступу до решти ваших даних.</p>' +
        facts +
        materialPicker([], st && st.id) +
        '<div class="field__hint mt-2">Код у посиланні випадковий, підібрати його неможливо. ' +
        'Доступ можна відкликати будь-коли — тоді сторінка перестане відкриватися.</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зібрати файл', kind: 'btn--ghost', act: 'file', icon: 'download',
          onClick: function () { downloadViewer(l, st); } },
        { label: 'Створити посилання', kind: 'btn--primary', act: 'go', icon: 'share',
          onClick: function (root) { publishShare(st, window.Cloud.newShareToken(), false, root); } }
      ]
    });
  }

  function downloadViewer(l, st) {
    var name = lessonSlug() + '.html';
    U.toast('Збираю файл…');
    buildViewerHTML(cur.board, l, st).then(function (html) {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      download(name, blob);
      U.toast('Файл готовий (' + Math.max(1, Math.round(blob.size / 1024)) +
        ' КБ) — надішліть його учню', 'ok');
    }).catch(function (e) {
      U.toast('Не вдалося зібрати файл: ' + (e && e.message ? e.message : e), 'err');
    });
  }

  /* ------------------------------------------------------------
     Самодостатній переглядач. Геометричні фігури «запікаються»
     у готові вершини, щоб файл не залежав від таблиці фігур —
     це архів, який має відкриватись і через роки.
     ------------------------------------------------------------ */

  /** Побудови «запікаються» в звичайні лінії й кола — файл для учня статичний. */
  function bakeSlideItems(items) {
    var byId = {}, out = [];
    items.forEach(function (it) { if (it.id) byId[it.id] = it; });

    /* Точки й відрізки посилаються на сусідів по слайду, тож малюванню
       потрібен увесь список. Без цього вони запікалися б у порожнечу. */
    if (window.Board && Board.setDrawScope) Board.setDrawScope(items);

    items.forEach(function (it) {
      if (it.t === 'd') {
        var parent = byId[it.pid];
        var g = (parent && window.Constructions) ? window.Constructions.resolve(it, parent) : null;
        if (!g) return;
        var thin = Math.max(1, (it.w || 2) * 0.7);
        g.segs.forEach(function (s) {
          out.push({ t: 'l', c: it.c, w: it.w, a: [s[0], s[1], s[2], s[3]] });
        });
        /* Допоміжні лінії побудови досі не доїжджали до учня взагалі: у
           списку видів їх не було, тож хорда під вписаним кутом чи основа
           висоти в нього просто зникали. Пунктиру сторінка учня не вміє,
           тож лінія суцільна — але вона є, а це важливіше. */
        (g.dashed || []).forEach(function (s) {
          out.push({ t: 'l', c: it.c, w: it.w, a: [s[0], s[1], s[2], s[3]] });
        });
        g.circles.forEach(function (c) {
          out.push({ t: 'e', c: it.c, w: it.w, f: null,
                     a: [c.c[0] - c.r, c.c[1] - c.r, c.c[0] + c.r, c.c[1] + c.r] });
        });
        g.right.forEach(function (r) {
          var m = 11;
          var p1 = [r.at[0] + r.d1[0] * m, r.at[1] + r.d1[1] * m];
          var p2 = [r.at[0] + r.d2[0] * m, r.at[1] + r.d2[1] * m];
          var p3 = [p1[0] + r.d2[0] * m, p1[1] + r.d2[1] * m];
          out.push({ t: 'l', c: it.c, w: thin, a: [p1[0], p1[1], p3[0], p3[1]] });
          out.push({ t: 'l', c: it.c, w: thin, a: [p3[0], p3[1], p2[0], p2[1]] });
        });
        g.ticks.forEach(function (t) {
          var tl = 7;
          out.push({ t: 'l', c: it.c, w: thin,
                     a: [t[0] - t[2] * tl, t[1] - t[3] * tl, t[0] + t[2] * tl, t[1] + t[3] * tl] });
        });
        return;
      }
      var baked = bakeItem(it);
      if (!baked) return;
      // складний обʼєкт розкладається на кілька простих
      if (Array.isArray(baked)) out.push.apply(out, baked); else out.push(baked);
    });
    return out;
  }

  function bakeItem(it) {
    /* Числова вісь і координатна площина — складніші за все, що вміє
       сторінка учня, тож розкладаємо їх на прості лінії й написи. Доти вони
       їхали до учня як є й не малювалися взагалі. */
    /* Площину й тіло віддаємо кадрами: учень зможе тягнути точку й
       обертати тіло, хоч у нього немає ні обчислювача формул, ні
       стереометрії. Сторінка уроку — один самодостатній файл, і вантажити
       в неї модулі не можна: сайт за захистом, а учень не входить. */
    /* Кадри для тягання робимо лише тоді, коли їх справді просили.

       Вони важать десятки кілобайтів на обʼєкт, а урок перевидається учневі
       через кілька секунд після кожної правки. Вмикати це всім означало б
       гнати мережею зайве при кожному штриху — заради можливості, яка на
       більшості уроків не потрібна. */
    if ((it.t === 'f' || it.t === 's') && it.live && window.Board.bakeFrames) {
      var fr = window.Board.bakeFrames(it);
      if (fr) {
        return [{ t: 'q', k: fr.kind, st: fr.stat, fr: fr.frames,
                  box: fr.box, id: it.id || U.uid('q') }];
      }
    }
    if (it.t === 'n' || it.t === 'f' || it.t === 's' || it.t === 'o' || it.t === 'c' || it.t === 'u' || it.t === 'v') {
      var parts = window.Board.bakePrimitives ? window.Board.bakePrimitives(it) : [];
      return parts.length ? parts : null;
    }
    /* Дріб копія складає з готового: чисельник, риска, знаменник. Сам напис лишається при них —
       повернутий на дошку (restoreFromShare), він знову просто текст. */
    if (it.t === 'x' && Frac.tall(it.v)) return Object.assign({}, it, { bk: window.Board.bakePrimitives(it) });
    if (it.t !== 'g') return it;
    var sh = window.Board.SHAPES[it.sh];
    if (!sh) return null;
    if (sh.round) return { t: 'e', c: it.c, w: it.w, f: it.f || null, a: it.a.slice() };
    var pts = window.Board.shapePoints(it);
    if (!pts) return null;
    return {
      t: 'y', c: it.c, w: it.w, f: it.f || null,
      p: pts.map(function (p) { return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; })
    };
  }

  /* Завдання на сторінці уроку: не лише цього уроку, а й усі незакриті учня.
     Причина: завдання, задане з картки учня, не привʼязане до жодного уроку —
     і раніше учень не побачив би його ніде взагалі. */
  function pageHomework(lesson) {
    var sid = lesson.studentId;
    return S.db().homeworks.filter(function (h) {
      if (h.lessonId === lesson.id) return true;                 // завдання саме цього уроку
      if (h.studentId !== sid) return false;                     // чуже — ніколи
      return h.status === 'assigned' || h.status === 'submitted'; // ще в роботі
    });
  }

  /* Відбиток завдань на сторінці: змінився — сторінку треба дослати, навіть
     якщо дошку не чіпали (огляд v274: задане з рядка уроку чекало, поки
     репетитор відкриє дошку). */
  function homeworkSig(lesson) {
    return pageHomework(lesson).map(function (h) {
      return [h.id, h.status, h.updatedAt || h.createdAt || '', (h.solutions || []).length].join(':');
    }).sort().join(',');
  }
  function homeworkMoved(board, sent) {
    var l = S.boardLesson(board.lessonId);
    if (!l) return false;
    if (sent.hw !== undefined) return sent.hw !== homeworkSig(l);
    // відправлено до v275, відбитка немає — чи мінялось щось після відправки
    return pageHomework(l).some(function (h) { return String(h.updatedAt || h.createdAt || '') > String(sent.at || ''); });
  }

  /** Сам урок без картинок: слайди, теорія, домашні завдання. */
  function buildPayload(board, lesson, student) {
    var hw = lesson ? pageHomework(lesson) : [];

    /* Слайди з позначкою «приховано» не публікуються взагалі: не ховаються
       в інтерфейсі учня, а просто не потрапляють у те, що йому надсилається. */
    var shown = board.slides.filter(function (s) { return !s.hidden; });

    var payload = {
      title: lesson ? (lesson.topic || 'Урок') : 'Урок',
      student: student ? student.name : '',
      date: lesson ? U.fmtDateTime(lesson.date) : '',
      notes: lesson ? (lesson.notes || '') : '',
      homework: hw.map(function (h) {
        return {
          id: h.id,
          title: h.title || '', desc: h.description || '',
          due: h.dueDate ? U.fmtDate(h.dueDate) : '',
          feedback: h.feedback || '',
          photos: (h.photos || []).slice(),
          // те, що учень уже надіслав — щоб він бачив, за що можна не хвилюватися
          sent: (h.solutions || []).length
        };
      }),
      images: {},
      slides: shown.map(function (s) {
        return {
          /* id обовʼязковий: учень надсилає, на якому слайді він писав, а
             приховані слайди зсувають нумерацію — по номеру не знайдемо. */
          id: s.id,
          title: s.title || '', name: Frac.html(s.title), bg: s.bg || 'grid',
          kind: S.slideKind(s),
          items: bakeSlideItems(s.items || [])
        };
      })
    };

    // картинки беремо теж лише з відкритих слайдів — інакше приховане поїхало б у файл
    var keys = window.Board.imageKeysIn(shown);
    payload.homework.forEach(function (h) {
      h.photos.forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    });

    /* Матеріали, які репетитор навмисно відкрив для цього учня.
       Не всі підряд: бібліотека — його робоча кухня, і учневі там не місце. */
    var matKeys = [];
    var chosen = (board.share && board.share.materials) || [];
    payload.materials = chosen.map(function (mid) {
      var m = S.get('materials', mid);
      if (!m) return null;
      /* Формули малюємо тут, а не в учня: сторінку збирає репетитор, тож
         до учня доїжджає готовий HTML. Йому не треба ні набору формул, ні
         бібліотеки — лише кілька правил оформлення. */
      var rules = (m.type === 'theory' && window.MathFmt)
        ? (m.rules || []).map(function (r) {
            return {
              title: r.title || '',
              note: r.note || '',
              kind: r.kind || 'rule',
              // схема малюється тут-таки: до учня їде готовий SVG
              plot: r.kind === 'plot' ? MathFmt.plot((r.formula || '').trim()) : '',
              f: r.kind === 'plot' ? '' : MathFmt.render(r.formula),
              ex: MathFmt.render(r.example)
            };
          })
        : [];

      return {
        title: m.title || '', note: m.note || '', url: m.url || '',
        rules: rules,
        files: (m.files || []).map(function (f) {
          if (matKeys.indexOf(f.key) < 0) matKeys.push(f.key);
          return { key: f.key, name: f.name || 'файл', size: f.size || 0 };
        })
      };
    }).filter(Boolean);

    return { payload: payload, keys: keys, matKeys: matKeys };
  }

  /** Файл для надсилання: картинки вшиваються всередину, щоб працювало без мережі. */
  function buildViewerHTML(board, lesson, student) {
    var built = buildPayload(board, lesson, student);
    return Promise.all(built.keys.map(function (k) {
      return window.ImgStore.get(k).then(function (blob) {
        if (!blob) return null;
        return window.ImgStore.toDataURL(blob).then(function (url) { built.payload.images[k] = url; });
      }).catch(function () { return null; });
    })).then(function () {
      return renderViewerHTML(built.payload);
    });
  }

  /**
   * Урок для посилання.
   *
   * Сторінка та сама, що й у файлі, але картинки в неї не вшиваються:
   * вони вивантажуються окремо й один раз, а в сторінці лишаються самі адреси.
   * Через це сторінка важить кілька кілобайтів замість сотень — і саме тому
   * її можна оновлювати кожні пару секунд, щоб учень бачив урок наживо.
   */
  function publishLesson(board, lesson, student, token) {
    var built = buildPayload(board, lesson, student);
    // учневі дозволено писати, якщо репетитор не вимкнув це для цього уроку
    built.payload.canWrite = !(board.share && board.share.readOnly);
    /* Код уроку потрібен самій сторінці: за ним вона тримає написане учнем
       у його браузері окремо для кожного уроку. Нового доступу це не дає —
       код і так стоїть в адресі, за якою сторінку відкривають. */
    built.payload.token = token;

    var matUrls = {};
    /* Файл, що вже лежить на сервері, не читаємо зовсім (Cloud.shareHas —
       лише заголовок). Досі кожен файл спершу діставали цілим — а на
       телефоні, де його не було, ще й завантажували, — і лише тоді
       зʼясовували, що він уже відправлений. Книжки матеріалів по 90 МБ,
       та ще всі разом, валили вкладку («Aw, Snap!»). */
    var IS = window.ImgStore;
    function one(k, folder) {
      /* Картинку дошки, якої тут немає, можна й завантажити — вона мала.
         Файл матеріалу — лише з цього пристрою: книжку не тягнемо. */
      var read = folder === 'mat'
        ? function (key) { return (IS.getLocal || IS.get).call(IS, key); }
        : function (key) { return IS.get(key); };
      return window.Cloud.ensureShareFile(token, k, folder, read);
    }
    var jobs = built.keys.map(function (k) {
      return one(k, 'img').then(function (url) { if (url) built.payload.images[k] = url; });
    });
    // матеріали — по одному: два великі файли разом у памʼяті телефону вже забагато
    jobs.push(built.matKeys.reduce(function (chain, k) {
      return chain.then(function () {
        return one(k, 'mat').then(function (url) { if (url) matUrls[k] = url; });
      });
    }, Promise.resolve()));

    return Promise.all(jobs).then(function () {
      built.payload.materials.forEach(function (m) {
        m.files = m.files.filter(function (f) { return matUrls[f.key]; })
          .map(function (f) { return { name: f.name, size: f.size, url: matUrls[f.key] }; });
      });
      return null;
    }).then(function () {
      return window.Cloud.publishShareData(
        token,
        lesson ? board.lessonId : '',
        (lesson && lesson.topic) || 'Урок',
        renderViewerHTML(built.payload)
      );
    });
  }

  function renderViewerHTML(payload) {
    var json = JSON.stringify(payload)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

    return '<!DOCTYPE html>\n<html lang="uk"><head><meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
'<title>' + U.esc(payload.title) + ' — дошка уроку</title>\n' +
'<style>\n' +
'*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:Manrope,"Segoe UI",system-ui,sans-serif;background:#F6F5FB;color:#17163A}\n' +
'.wrap{display:flex;flex-direction:column;height:100%}\n' +
'.top{display:flex;align-items:center;gap:14px;padding:12px 18px;background:#fff;border-bottom:1px solid #E7E5F2;flex-wrap:wrap}\n' +
'.ttl{font-weight:750;font-size:15px}.sub{font-size:12px;color:#7E90AE;margin-top:2px}\n' +
'.sp{margin-left:auto;display:flex;align-items:center;gap:8px}\n' +
'.btn{border:1.5px solid #E7E5F2;background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;font-weight:650;cursor:pointer;color:#3D3B63}\n' +
'.btn:hover{background:#F1EFFE;border-color:#8FB4FF;color:#3A31B0}\n' +
'.btn:disabled{opacity:.4;cursor:not-allowed}\n' +
'.pos{font-size:13px;font-weight:700;min-width:74px;text-align:center}\n' +
'.body{flex:1;position:relative;min-height:0}\n' +
'canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;background:#fff}\n' +
'canvas.drag{cursor:grabbing}\n' +
'.name{position:absolute;left:16px;top:14px;background:rgba(255,255,255,.94);border:1px solid #E7E5F2;border-radius:999px;padding:7px 16px;font-size:13px;font-weight:700;box-shadow:0 4px 14px rgba(23,22,58,.07);max-width:calc(100% - 32px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n' +
'.zoom{position:absolute;left:16px;bottom:16px;background:#fff;border-radius:999px;box-shadow:0 6px 24px rgba(23,22,58,.12);padding:5px;display:flex;gap:2px;align-items:center}\n' +
'.zoom button{width:34px;height:34px;border:0;background:none;border-radius:50%;cursor:pointer;font-size:17px;font-weight:700;color:#3D3B63}\n' +
'.zoom button:hover{background:#F1EFFE;color:#3A31B0}\n' +
'.zv{min-width:52px;text-align:center;font-size:12.5px;font-weight:700}\n' +
'.rail{flex:0 0 auto;display:flex;gap:8px;padding:10px 14px;background:#fff;border-top:1px solid #E7E5F2;overflow-x:auto}\n' +
'.sc{flex:0 0 auto;border:2px solid #E7E5F2;background:#fff;border-radius:10px;padding:7px 13px;cursor:pointer;font:inherit;font-size:12px;font-weight:650;color:#3D3B63;white-space:nowrap}\n' +
'.sc.on{border-color:#4B3FDB;color:#3A31B0;background:#F1EFFE}\n' +
'.sc-tag{flex:0 0 auto;align-self:center;font-size:10.5px;font-weight:800;letter-spacing:.7px;' +
'text-transform:uppercase;color:#AAA8C2;padding:0 4px 0 8px;border-left:2px solid #E7E5F2;white-space:nowrap}\n' +
'.sc-tag:first-child{border-left:0;padding-left:0}\n' +
'.sc-tag.hw{color:#B06A10}\n' +
'.note{padding:12px 18px;background:#F1EFFE;border-top:1px solid #E7E5F2;font-size:13px;line-height:1.6;white-space:pre-wrap}\n' +
'.extra{max-height:34vh;overflow-y:auto;border-top:1px solid #E7E5F2;background:#fff}\n' +
'.extra h3{margin:0;padding:12px 18px 6px;font-size:13px;letter-spacing:.6px;text-transform:uppercase;color:#AAA8C2}\n' +
'.hw{padding:10px 18px 14px;border-bottom:1px solid #E7E5F2}\n' +
'.hw:last-child{border-bottom:0}\n' +
'.hw b{font-size:14px}\n' +
'.hw .meta{font-size:12px;color:#7E90AE;margin-top:3px}\n' +
'.hw .desc{font-size:13px;line-height:1.6;margin-top:7px;white-space:pre-wrap;background:#F1EFFE;padding:10px 12px;border-radius:10px}\n' +
'.hw .shots{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}\n' +
'.hw .shots a{display:block;width:96px;height:96px;border:1.5px solid #E7E5F2;border-radius:10px;overflow:hidden}\n' +
'.hw .shots img{width:100%;height:100%;object-fit:cover;display:block}\n' +
'.btn.on{background:#4B3FDB;border-color:#4B3FDB;color:#fff}\n' +
'.addshot{display:inline-block;margin-top:9px;cursor:pointer}\n' +
'.addshot input{display:none}\n' +
'.addshot span{display:inline-block;border:1.5px dashed #8FB4FF;border-radius:999px;padding:8px 15px;font-size:12.5px;font-weight:650;color:#3A31B0;background:#F7FAFF}\n' +
'.addshot span:hover{background:#F1EFFE}\n' +
'.tools{position:absolute;left:14px;top:50%;transform:translateY(-50%);background:#fff;border-radius:16px;box-shadow:0 6px 24px rgba(23,22,58,.13);padding:6px;display:flex;flex-direction:column;gap:3px;z-index:3}\n' +
'.tl{width:40px;height:40px;border:0;background:none;border-radius:11px;cursor:pointer;font-size:17px;line-height:1;color:#3D3B63;display:flex;align-items:center;justify-content:center}\n' +
'.tl:hover{background:#F1EFFE;color:#3A31B0}\n' +
'.tl.on{background:#4B3FDB;color:#fff}\n' +
'.opts{position:absolute;left:66px;top:50%;transform:translateY(-50%);background:#fff;border-radius:14px;box-shadow:0 6px 24px rgba(23,22,58,.13);padding:9px;display:flex;flex-direction:column;gap:9px;z-index:3}\n' +
'.opts.hide{display:none}\n' +
'.opts__row{display:flex;flex-direction:column;gap:5px;align-items:center}\n' +
'.sw{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}\n' +
'.sw.on{border-color:#17163A}\n' +
'.wd{width:30px;height:26px;border:0;background:none;cursor:pointer;border-radius:8px;display:flex;align-items:center;justify-content:center}\n' +
'.wd:hover{background:#F1EFFE}\n' +
'.wd.on{background:#F1EFFE}\n' +
'.wd i{display:block;background:#3D3B63;border-radius:99px}\n' +
'@media(max-width:640px){.tools{left:8px;padding:4px}.tl{width:34px;height:34px;font-size:15px}.opts{left:52px;padding:7px}}\n' +
'.tin{position:absolute;z-index:4;min-width:170px;min-height:34px;border:2px solid #4B3FDB;border-radius:8px;padding:5px 8px;font-family:Manrope,"Segoe UI",system-ui,sans-serif;font-weight:500;line-height:1.25;background:rgba(255,255,255,.97);outline:none;resize:none;overflow:hidden}\n' +
'.sent{color:#16A34A;font-weight:700}\n' +
'.mats{display:flex;flex-wrap:wrap;gap:8px;margin-top:9px}\n' +
'.matf{display:inline-block;border:1.5px solid #E7E5F2;border-radius:10px;padding:8px 14px;font-size:12.5px;font-weight:650;color:#3A31B0;text-decoration:none;background:#fff}\n' +
'.matf:hover{background:#F1EFFE;border-color:#8FB4FF}\n' +

/* Аркуш теорії. Формули приїжджають уже намальованими, тут лише правила
   оформлення — щоб дріб стояв рискою, а степінь угорі. */
'.sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin-top:10px}\n' +
'.rule{border:1px solid #E7E5F2;border-radius:12px;padding:10px;background:#fff}\n' +
'.rule__h{font-weight:700;font-size:12px;color:#3A31B0;margin-bottom:7px}\n' +
'.rule__n{font-size:11.5px;color:#6B6982;line-height:1.5;margin-bottom:6px}\n' +
'.rule__f{text-align:center;font-size:17px;padding:9px 8px;background:#F7F6FD;border-radius:9px;overflow-x:auto}\n' +
'.rule__e{text-align:center;font-size:13px;padding:6px 8px;margin-top:6px;background:#E9F8F0;border-radius:9px;overflow-x:auto}\n' +
'.rule__p{text-align:center;padding:6px 0;color:#3A31B0}\n' +
'.rule__p svg{max-width:100%;height:auto}\n' +
'.mf{font-family:"Source Serif 4","Cambria Math",Georgia,"Times New Roman",serif;font-weight:600;line-height:1.32;color:#101010;white-space:normal;overflow-wrap:normal}\n' +
'.mf .mf-v{font-style:italic}\n' +
'.mf sup,.mf sub{font-size:.66em;line-height:1}\n' +
'.mf .mf-fn{padding-right:.18em}.mf .mf-fn+sub,.mf .mf-fn+sup{margin:0 .1em 0 -.27em}\n' +
Frac.CSS + '\n' +
'.addshot.busy span{opacity:.55;border-style:solid}\n' +
'.shots a.mine{border-color:#8FB4FF}\n' +
'canvas.pen{cursor:crosshair}\n' +
'.saved{position:absolute;right:16px;bottom:16px;background:rgba(255,255,255,.95);border:1px solid #E7E5F2;border-radius:999px;padding:6px 14px;font-size:12.5px;font-weight:650;color:#7E90AE;opacity:0;transition:opacity .2s}\n' +
'.saved.show{opacity:1}\n' +
'@media(max-width:640px){.top{padding:10px 12px}.sp{width:100%;justify-content:space-between}}\n' +
'</style></head><body>\n' +
'<div class="wrap">\n' +
'  <div class="top">\n' +
'    <div><div class="ttl">' + Frac.html(payload.title) + '</div>\n' +
'    <div class="sub">' + U.esc([payload.student, payload.date].filter(Boolean).join(' · ')) + '</div></div>\n' +
'    <div class="sp">\n' +
(payload.canWrite
  ? '      <button class="btn" id="undo" title="Скасувати (Ctrl+Z)" disabled>↶</button>\n' +
    '      <button class="btn" id="redo" title="Повернути (Ctrl+Y)" disabled>↷</button>\n'
  : '') +
'      <button class="btn" id="prev">← Назад</button>\n' +
'      <span class="pos" id="pos"></span>\n' +
'      <button class="btn" id="next">Далі →</button>\n' +
'    </div>\n' +
'  </div>\n' +
'  <div class="body">\n' +
'    <canvas id="c"></canvas>\n' +
'    <div class="name" id="nm"></div>\n' +
'    <div class="saved" id="sv">Надіслано репетитору</div>\n' +
(payload.canWrite
  ? '    <div class="tools" id="tools">\n' +
    '      <button class="tl" data-tool="hand" title="Рух по полотну">✋</button>\n' +
    '      <button class="tl on" data-tool="pen" title="Олівець">✎</button>\n' +
    '      <button class="tl" data-tool="erase" title="Гумка — стирає ваші записи">◻</button>\n' +
    '      <button class="tl" data-tool="text" title="Текст">T</button>\n' +
    '      <button class="tl" data-tool="line" title="Лінія">╱</button>\n' +
    '      <button class="tl" data-tool="arrow" title="Стрілка">→</button>\n' +
    '      <button class="tl" data-tool="rect" title="Прямокутник">▭</button>\n' +
    '      <button class="tl" data-tool="ell" title="Коло">◯</button>\n' +
    /* Своє фото на дошку. На комп\'ютері швидше Ctrl+V, але на телефоні
       вставки з буфера немає — тому ще й кнопка. */
    '      <label class="tl" id="pic" title="Додати фото або скріншот (можна Ctrl+V)">🖼' +
    '<input type="file" accept="image/*" multiple hidden id="picinp"></label>\n' +
    '    </div>\n' +
    '    <div class="opts" id="opts">\n' +
    '      <div class="opts__row" id="cols"></div>\n' +
    '      <div class="opts__row" id="wids"></div>\n' +
    '    </div>\n'
  : '') +
'    <div class="zoom"><button id="zo">−</button><span class="zv" id="zv">100%</span>' +
'<button id="zi">+</button><button id="zf" title="Вмістити" style="font-size:13px">⤢</button></div>\n' +
'  </div>\n' +
'  <div class="rail" id="rail"></div>\n' +
(payload.notes ? '  <div class="note"><b>Конспект уроку:</b>\n' + Frac.html(payload.notes) + '</div>\n' : '') +
((payload.materials && payload.materials.length)
  ? '  <div class="extra"><h3>Матеріали</h3>\n' + payload.materials.map(function (m) {
      return '    <div class="hw"><b>' + Frac.html(m.title) + '</b>' +
        (m.note ? '<div class="desc">' + Frac.html(m.note) + '</div>' : '') +
        ((m.rules || []).length
          ? '<div class="sheet">' + m.rules.map(function (r) {
              return '<div class="rule">' +
                '<div class="rule__h">' + Frac.html(r.title || 'Правило') + '</div>' +
                (r.note ? '<div class="rule__n">' + Frac.html(r.note) + '</div>' : '') +
                (r.plot ? '<div class="rule__p">' + r.plot + '</div>' : '') +
                (r.f ? '<div class="rule__f">' + r.f + '</div>' : '') +
                (r.ex ? '<div class="rule__e">' + r.ex + '</div>' : '') +
                '</div>';
            }).join('') + '</div>'
          : '') +
        (m.url ? '<div class="meta" style="margin-top:6px"><a href="' + U.esc(m.url) +
          '" target="_blank" rel="noopener">Відкрити посилання</a></div>' : '') +
        (m.files.length
          ? '<div class="mats">' + m.files.map(function (f) {
              return '<a class="matf" href="' + U.esc(f.url) + '" download="' + U.esc(f.name) +
                '" target="_blank" rel="noopener">' + U.esc(f.name) + '</a>';
            }).join('') + '</div>'
          : '') +
        '</div>\n';
    }).join('') + '  </div>\n'
  : '') +
(payload.homework.length
  ? '  <div class="extra"><h3>Домашнє завдання</h3>\n' + payload.homework.map(function (h) {
      return '    <div class="hw"><b>' + Frac.html(h.title) + '</b>' +
        '<div class="meta">' +
        (h.due ? 'до ' + U.esc(h.due) : '') +
        (h.sent ? ' · <span class="sent">надіслано ' + h.sent + '</span>' : '') + '</div>' +
        (h.desc ? '<div class="desc">' + Frac.html(h.desc) + '</div>' : '') +
        (h.feedback ? '<div class="meta" style="margin-top:6px">Відгук: ' + Frac.html(h.feedback) + '</div>' : '') +
        '<div class="shots" data-shots="' + U.esc(h.id || '') + '">' +
          h.photos.map(function (k) {
            return '<a href="#" data-shot="' + U.esc(k) + '" target="_blank" rel="noopener">' +
              '<img alt="Фото завдання"></a>';
          }).join('') +
        '</div>' +
        (payload.canWrite
          ? '<label class="addshot">' +
              '<input type="file" accept="image/*" multiple data-hw="' + U.esc(h.id || '') + '">' +
              '<span>+ Додати фото розв\'язання</span>' +
            '</label>'
          : '') +
        '</div>\n';
    }).join('') + '  </div>\n'
  : '') +
'</div>\n' +
'<script>\n' +
'var DATA = ' + json + ';\n' +
VIEWER_SCRIPT +
'\n<\/script></body></html>';
  }

  var VIEWER_SCRIPT = [
'(function(){',
'var cv=document.getElementById("c"),ctx=cv.getContext("2d");',
'var idx=0,scale=1,cam={x:0,y:0},W=0,H=0,dpr=1;',
'var IMGS={};',
// MY — написане учнем, ще не влите репетитором; cur — штрих, який малюється зараз
'var MY={},cur=null,mine=[],erasing=false;',

/* Написане учнем живе в його ж браузері, поки репетитор його не забере.
   Без цього оновлення сторінки стирало все: MY існував лише в памʼяті, а
   на сервері лежить знімок дошки репетитора, де записів учня ще немає.
   Ключ — по коду уроку, щоб різні уроки не змішувалися. */
/* Без коду уроку не зберігаємо: так буває у файлі, надісланому окремо,
   і там писати однаково не можна. */
'var MYKEY=DATA.token?("vektor.my."+DATA.token):null;',
'function saveMine(){if(!MYKEY)return;',
'try{localStorage.setItem(MYKEY,JSON.stringify(MY));}catch(e){}}',
'function loadMine(){',
'if(!MYKEY)return;',
'try{var raw=localStorage.getItem(MYKEY);if(raw)MY=JSON.parse(raw)||{};}catch(e){MY={};}',
/* Те, що репетитор уже влив у дошку, приходить у DATA — тоді свою копію
   прибираємо, інакше той самий запис малювався б двічі. */
'var have={};DATA.slides.forEach(function(s){(s.items||[]).forEach(function(it){if(it.id)have[it.id]=1;});});',
'Object.keys(MY).forEach(function(k){',
'MY[k]=(MY[k]||[]).filter(function(it){return it&&it.id&&!have[it.id];});',
'if(!MY[k].length)delete MY[k];});',
// картинки треба перезавантажити: у памʼяті їх уже немає
'Object.keys(MY).forEach(function(k){MY[k].forEach(function(it){',
'if(it.t==="i"&&it.src&&!IMGS[it.k]){var im=new Image();im.onload=function(){draw();};im.src=it.src;IMGS[it.k]=im;}',
'});});',
'saveMine();}',
'var tool="pen",PENC="#E11D48",PENW=3;',
'var QPOS={};',                       // який кадр показуємо для кожного рухомого обʼєкта
'var qdrag=null;',

/* Підказка під обʼєктом. Без неї учень не здогадається, що тут можна
   тягнути: на вигляд це звичайний малюнок. */
'function drawGrab(ctx,it){var x1=Math.min(it.box[0],it.box[2]),x2=Math.max(it.box[0],it.box[2]);',
'var y2=Math.max(it.box[1],it.box[3]);',
'ctx.save();ctx.fillStyle="#7E90AE";ctx.font=\'600 13px Manrope,"Segoe UI",system-ui,sans-serif\';',
'ctx.textAlign="center";ctx.textBaseline="top";',
'var t=it.k==="plane"?"\\u270B тягніть \\u2014 точка поїде графіком":"\\u270B тягніть \\u2014 тіло обернеться";',
'if(!QCAN())t+=" (візьміть \\u270B на панелі)";',
'ctx.fillText(t,(x1+x2)/2,y2+8);ctx.restore();}',

/* Тягнути можна рукою або коли писати нема чим: інакше рухомий обʼєкт
   крав би кожен штрих, який учень хотів зробити поверх нього. */
'function QCAN(){return tool==="hand"||!CANW;}',
'function qAt(wx,wy){var found=null;',
'((DATA.slides[idx]||{}).items||[]).forEach(function(it){if(it.t!=="q")return;',
'var x1=Math.min(it.box[0],it.box[2]),x2=Math.max(it.box[0],it.box[2]);',
'var y1=Math.min(it.box[1],it.box[3]),y2=Math.max(it.box[1],it.box[3]);',
'if(wx>=x1&&wx<=x2&&wy>=y1&&wy<=y2)found=it;});return found;}',
'var CANW=!!DATA.canWrite;',
'function seq(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}',
'function toWorld(sx,sy){return[sx/scale+cam.x,sy/scale+cam.y];}',
'function say(o){try{parent.postMessage(o,"*")}catch(e){}}',
/* Де саме учень зараз дивиться. Сторінка-обгортка це запам'ятовує й повертає
   після оновлення уроку — інакше кожна зміна від репетитора викидала б учня
   на початок першого слайда. Повідомляємо із затримкою, бо рух і масштаб
   змінюються десятки разів на секунду. */
'var keepT=null;',
'function keep(){if(keepT)clearTimeout(keepT);',
'keepT=setTimeout(function(){keepT=null;',
'say({mathhub:"view",idx:idx,scale:scale,cam:{x:cam.x,y:cam.y}});},250);}',
// без тексту — звичайне «надіслано»; з текстом — своє повідомлення
'function flash(msg){var s=document.getElementById("sv");if(!s)return;',
's.textContent=msg||"Надіслано репетитору";s.className="saved show";',
'setTimeout(function(){s.className="saved"},msg?2200:1400);}',
'Object.keys(DATA.images||{}).forEach(function(k){var im=new Image();im.onload=function(){draw();};im.src=DATA.images[k];IMGS[k]=im;});',
'function bounds(it){var xs=[],ys=[],i;',
'if(it.t==="p"){for(i=0;i<it.d.length;i+=2){xs.push(it.d[i]);ys.push(it.d[i+1]);}}',
'else if(it.t==="y"){it.p.forEach(function(q){xs.push(q[0]);ys.push(q[1]);});}',
'else if(it.t==="q"){xs=[it.box[0],it.box[2]];ys=[it.box[1],it.box[3]];}',
'else if(it.t==="x"){var ls=String(it.v).split("\\n"),m=0;ls.forEach(function(l){m=Math.max(m,l.length)});',
'xs=[it.p[0],it.p[0]+m*it.s*0.55];ys=[it.p[1]-it.s,it.p[1]+(ls.length-1)*it.s*1.25+it.s*0.3];}',
'else{xs=[it.a[0],it.a[2]];ys=[it.a[1],it.a[3]];}',
'if(!xs.length)return null;return{x1:Math.min.apply(null,xs),y1:Math.min.apply(null,ys),x2:Math.max.apply(null,xs),y2:Math.max.apply(null,ys)};}',
'function drawItem(ctx,it){',
/* Рухомий обʼєкт: стала частина плюс поточний кадр. Кадри намальовані
   заздалегідь у репетитора, тож учень бачить точно те саме, що й він. */
'if(it.t==="q"){var qi=QPOS[it.id]||0;',
'(it.st||[]).forEach(function(p){drawItem(ctx,p);});',
'var f2=it.fr[qi];if(f2)f2.p.forEach(function(p){drawItem(ctx,p);});',
'drawGrab(ctx,it);return;}',
'ctx.strokeStyle=it.c;ctx.fillStyle=it.c;ctx.lineWidth=it.w||3;ctx.lineCap="round";ctx.lineJoin="round";var i;',
'if(it.t==="p"){if(it.d.length<4){ctx.beginPath();ctx.arc(it.d[0],it.d[1],(it.w||3)/2,0,Math.PI*2);ctx.fill();return;}',
'ctx.beginPath();ctx.moveTo(it.d[0],it.d[1]);',
'for(i=2;i<it.d.length-2;i+=2){var mx=(it.d[i]+it.d[i+2])/2,my=(it.d[i+1]+it.d[i+3])/2;ctx.quadraticCurveTo(it.d[i],it.d[i+1],mx,my);}',
'ctx.lineTo(it.d[it.d.length-2],it.d[it.d.length-1]);ctx.stroke();return;}',
'if(it.t==="l"||it.t==="a"){ctx.beginPath();ctx.moveTo(it.a[0],it.a[1]);ctx.lineTo(it.a[2],it.a[3]);ctx.stroke();',
'if(it.t==="a"){var an=Math.atan2(it.a[3]-it.a[1],it.a[2]-it.a[0]),hd=Math.max(10,(it.w||3)*3.4);',
'ctx.beginPath();ctx.moveTo(it.a[2],it.a[3]);ctx.lineTo(it.a[2]-hd*Math.cos(an-0.42),it.a[3]-hd*Math.sin(an-0.42));',
'ctx.moveTo(it.a[2],it.a[3]);ctx.lineTo(it.a[2]-hd*Math.cos(an+0.42),it.a[3]-hd*Math.sin(an+0.42));ctx.stroke();}return;}',
'if(it.t==="r"){ctx.beginPath();ctx.rect(Math.min(it.a[0],it.a[2]),Math.min(it.a[1],it.a[3]),Math.abs(it.a[2]-it.a[0]),Math.abs(it.a[3]-it.a[1]));ctx.stroke();return;}',
'if(it.t==="e"){ctx.beginPath();ctx.ellipse((it.a[0]+it.a[2])/2,(it.a[1]+it.a[3])/2,Math.abs(it.a[2]-it.a[0])/2,Math.abs(it.a[3]-it.a[1])/2,0,0,Math.PI*2);',
'if(it.f){ctx.fillStyle=it.f;ctx.fill();}ctx.strokeStyle=it.c;ctx.stroke();return;}',
'if(it.t==="y"){ctx.beginPath();ctx.moveTo(it.p[0][0],it.p[0][1]);',
'for(i=1;i<it.p.length;i++)ctx.lineTo(it.p[i][0],it.p[i][1]);ctx.closePath();',
'if(it.f){ctx.fillStyle=it.f;ctx.fill();}ctx.strokeStyle=it.c;ctx.stroke();return;}',
'if(it.bk){it.bk.forEach(function(p){drawItem(ctx,p);});return;}',
'if(it.t==="x"){ctx.font=\'500 \'+it.s+\'px Manrope,"Segoe UI",system-ui,sans-serif\';ctx.textBaseline="alphabetic";ctx.textAlign="left";',
'String(it.v).split("\\n").forEach(function(l,n){ctx.fillText(l,it.p[0],it.p[1]+n*it.s*1.25);});return;}',
'if(it.t==="i"){var x=Math.min(it.a[0],it.a[2]),y=Math.min(it.a[1],it.a[3]),w=Math.abs(it.a[2]-it.a[0]),h=Math.abs(it.a[3]-it.a[1]);',
'var im=IMGS[it.k];if(im&&im.complete&&im.naturalWidth){if(!it.q)ctx.drawImage(im,x,y,w,h);',
'else{var o=it.q%2;ctx.save();ctx.translate(x+w/2,y+h/2);ctx.rotate(it.q*Math.PI/2);',
'ctx.drawImage(im,-(o?h:w)/2,-(o?w:h)/2,o?h:w,o?w:h);ctx.restore();}}',
'else{ctx.save();ctx.fillStyle="#F1EFFE";ctx.strokeStyle="#8FB4FF";ctx.lineWidth=2;ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);ctx.restore();}return;}}',
'function bg(b){ctx.fillStyle="#fff";ctx.fillRect(0,0,W,H);if(b==="blank")return;',
'var st=40*scale;while(st<14)st*=2;while(st>150)st/=2;',
'var ox=(-cam.x*scale)%st,oy=(-cam.y*scale)%st;if(ox<0)ox+=st;if(oy<0)oy+=st;var x,y;',
'if(b==="dots"){ctx.fillStyle="#C9D6EA";var r=Math.max(0.8,Math.min(1.8,scale*1.2));',
'for(x=ox;x<W;x+=st)for(y=oy;y<H;y+=st){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}return;}',
'ctx.strokeStyle="#E7E5F2";ctx.lineWidth=1;ctx.beginPath();',
'for(x=ox;x<W;x+=st){ctx.moveTo(Math.round(x)+.5,0);ctx.lineTo(Math.round(x)+.5,H);}',
'for(y=oy;y<H;y+=st){ctx.moveTo(0,Math.round(y)+.5);ctx.lineTo(W,Math.round(y)+.5);}ctx.stroke();}',
'function draw(){var s=DATA.slides[idx];ctx.setTransform(dpr,0,0,dpr,0,0);bg(s.bg);',
'ctx.save();ctx.scale(scale,scale);ctx.translate(-cam.x,-cam.y);',
'(s.items||[]).forEach(function(it){drawItem(ctx,it)});',
// написане учнем малюємо поверх — воно ще не встигло дійти до репетитора
'(MY[idx]||[]).forEach(function(it){drawItem(ctx,it)});',
'if(cur&&(cur.t!=="p"||cur.d.length>=4))drawItem(ctx,cur);',
'ctx.restore();',
'document.getElementById("zv").textContent=Math.round(scale*100)+"%";}',
'function resize(){var r=cv.getBoundingClientRect();dpr=window.devicePixelRatio||1;W=r.width;H=r.height;',
'cv.width=Math.max(1,Math.round(W*dpr));cv.height=Math.max(1,Math.round(H*dpr));draw();}',
'function fit(){var s=DATA.slides[idx],b=null;(s.items||[]).forEach(function(it){var ib=bounds(it);if(!ib)return;',
'if(!b){b={x1:ib.x1,y1:ib.y1,x2:ib.x2,y2:ib.y2};return;}b.x1=Math.min(b.x1,ib.x1);b.y1=Math.min(b.y1,ib.y1);b.x2=Math.max(b.x2,ib.x2);b.y2=Math.max(b.y2,ib.y2);});',
'if(!b){scale=1;cam={x:-W/2,y:-H/2};draw();return;}var p=60,w=Math.max(1,b.x2-b.x1),h=Math.max(1,b.y2-b.y1);',
'scale=Math.max(MINS,Math.min(2,Math.min((W-p*2)/w,(H-p*2)/h)));',
'cam.x=(b.x1+b.x2)/2-W/(2*scale);cam.y=(b.y1+b.y2)/2-H/(2*scale);draw();}',
/* Нумерація в кожному рядку своя: домашнє завдання теж починається
   з першого слайда, а не продовжує наскрізний рахунок уроку. Рахуємо
   один раз наперед, бо ці числа потрібні і стрічці, і підпису зверху. */
'var ROW={lesson:0,hw:0};',
'DATA.slides.forEach(function(s){var k=s.kind==="hw"?"hw":"lesson";s.__k=k;s.__n=++ROW[k];});',
'function slideName(s){return s.name||("Слайд "+s.__n);}',

'function go(i,noFit){if(i<0||i>=DATA.slides.length)return;idx=i;',
'var s=DATA.slides[idx];',
'document.getElementById("pos").textContent=s.__n+" / "+ROW[s.__k];',
'document.getElementById("nm").innerHTML=slideName(s);',
'document.getElementById("prev").disabled=idx===0;',
'document.getElementById("next").disabled=idx===DATA.slides.length-1;',
'[].forEach.call(document.querySelectorAll(".sc"),function(b,n){b.className="sc"+(n===idx?" on":"")});',
'if(noFit){draw();}else{fit();}keep();}',
'var rail=document.getElementById("rail");',
// у стрічці слайди уроку й слайди ДЗ розділені підписом, як і в репетитора
'var lastKind=null;',
'DATA.slides.forEach(function(s,i){',
'if(s.__k!==lastKind){var t=document.createElement("span");t.className="sc-tag"+(s.__k==="hw"?" hw":"");',
't.textContent=s.__k==="hw"?"Домашнє завдання":"Урок";rail.appendChild(t);lastKind=s.__k;}',
'var b=document.createElement("button");b.className="sc";',
'b.innerHTML=s.__n+". "+slideName(s);b.onclick=function(){go(i)};rail.appendChild(b);});',
'document.getElementById("prev").onclick=function(){go(idx-1)};',
'document.getElementById("next").onclick=function(){go(idx+1)};',
'document.getElementById("zi").onclick=function(){zoomAt(1.25,W/2,H/2)};',
'document.getElementById("zo").onclick=function(){zoomAt(1/1.25,W/2,H/2)};',
'document.getElementById("zf").onclick=fit;',
// межі ті самі, що й на дошці репетитора — інакше учень не може роздивитися так само
'var MINS=0.02,MAXS=32;',
'function zoomAt(f,sx,sy){var wx=sx/scale+cam.x,wy=sy/scale+cam.y;scale=Math.max(MINS,Math.min(MAXS,scale*f));',
'cam.x=wx-sx/scale;cam.y=wy-sy/scale;draw();keep();}',
'cv.addEventListener("wheel",function(e){e.preventDefault();var r=cv.getBoundingClientRect();',
'zoomAt(Math.pow(0.999,e.deltaY*(e.ctrlKey?2.4:1)),e.clientX-r.left,e.clientY-r.top);},{passive:false});',
'var pan=null,pts={},pinch=null;',

/* Інструменти ті самі, що й у репетитора: олівець, гумка, текст, лінія,
   стрілка, прямокутник, коло — з вибором кольору й товщини. Формати записів
   збігаються з дошкою, тому написане учнем виглядає в репетитора так само. */
'var COLS=["#17163A","#4B3FDB","#E11D48","#16A34A","#F59E0B","#7C3AED"];',
'var WIDS=[2,3,5,9,14];',
'var undone=[];',

'function setTool(t){tool=t;',
'[].forEach.call(document.querySelectorAll(".tl"),function(b){b.className="tl"+(b.dataset.tool===t?" on":"")});',
'var o=document.getElementById("opts");if(o)o.className="opts"+(t==="hand"||t==="erase"?" hide":"");',
'cv.className=(t==="hand")?"":"pen";}',

'function paintOpts(){var cw=document.getElementById("cols"),ww=document.getElementById("wids");',
'if(!cw)return;',
'cw.innerHTML=COLS.map(function(c){return \'<button class="sw\'+(c===PENC?" on":"")+\'" data-c="\'+c+\'" style="background:\'+c+\'"></button>\';}).join("");',
'ww.innerHTML=WIDS.map(function(w){var d=Math.min(16,4+w);',
'return \'<button class="wd\'+(w===PENW?" on":"")+\'" data-w="\'+w+\'"><i style="width:\'+d+\'px;height:\'+Math.max(2,w)+\'px"></i></button>\';}).join("");}',

'function sidOf(i){var s=DATA.slides[i];return s&&s.id?s.id:null;}',
'function pushMine(it){if(!MY[idx])MY[idx]=[];MY[idx].push(it);mine.push({s:idx,id:it.id});undone=[];',
'saveMine();',
'say({mathhub:"ink",slide:idx,sid:sidOf(idx),item:it});flash();syncUndo();draw();}',
'function syncUndo(){var u=document.getElementById("undo"),r=document.getElementById("redo");',
'if(u)u.disabled=!mine.length;if(r)r.disabled=!undone.length;}',

'function eraseAt(wx,wy){var list=MY[idx]||[];var hit=null;var tol=12/scale;',
'for(var i=list.length-1;i>=0;i--){var b=bounds(list[i]);if(!b)continue;',
'if(wx>=b.x1-tol&&wx<=b.x2+tol&&wy>=b.y1-tol&&wy<=b.y2+tol){hit=list[i];break;}}',
'if(!hit)return;MY[idx]=list.filter(function(x){return x.id!==hit.id});',
'mine=mine.filter(function(m){return m.id!==hit.id});',
'saveMine();',
'say({mathhub:"ink-undo",id:hit.id});syncUndo();draw();}',

'cv.addEventListener("pointerdown",function(e){try{cv.setPointerCapture(e.pointerId)}catch(x){}var r=cv.getBoundingClientRect();',
'var sx=e.clientX-r.left,sy=e.clientY-r.top;var w0=toWorld(sx,sy);',
/* Рухомий обʼєкт перехоплюємо першим — але лише коли він має право
   ловити: інакше він крав би кожен штрих поверх себе. */
'if(QCAN()&&e.button!==2){var qh=qAt(w0[0],w0[1]);',
'if(qh){e.preventDefault();qdrag={it:qh,sx:sx,i0:QPOS[qh.id]||0};return;}}',
'if(CANW&&tool!=="hand"&&e.button!==2){e.preventDefault();',
'if(tool==="erase"){erasing=true;eraseAt(w0[0],w0[1]);return;}',
'if(tool==="text"){placeText(sx,sy,w0);return;}',
'if(tool==="pen"){cur={t:"p",c:PENC,w:PENW,d:[w0[0],w0[1]],id:seq()};return;}',
'cur={t:(tool==="line"?"l":tool==="arrow"?"a":tool==="rect"?"r":"e"),c:PENC,w:PENW,',
'a:[w0[0],w0[1],w0[0],w0[1]],id:seq()};return;}',
'pts[e.pointerId]={x:sx,y:sy};',
'if(Object.keys(pts).length===2){var k=Object.keys(pts),a=pts[k[0]],b2=pts[k[1]];',
'pan=null;pinch={d:Math.hypot(a.x-b2.x,a.y-b2.y)};return;}',
'pan={sx:sx,sy:sy,cx:cam.x,cy:cam.y};cv.className="drag";});',

'cv.addEventListener("pointermove",function(e){var r=cv.getBoundingClientRect();var p={x:e.clientX-r.left,y:e.clientY-r.top};',
/* Площину рухаємо за самою точкою: скільки пікселів пройшла миша по
   ширині обʼєкта, стільки кадрів і перегортаємо. Тіло — за горизонтальним
   зсувом: так само, як у репетитора. */
'if(qdrag){var it=qdrag.it,N=it.fr.length-1;',
'var x1=Math.min(it.box[0],it.box[2]),x2=Math.max(it.box[0],it.box[2]);',
'var wq=toWorld(p.x,p.y);var k2;',
'if(it.k==="plane"){k2=Math.round((wq[0]-x1)/Math.max(1,x2-x1)*N);}',
'else{k2=qdrag.i0+Math.round((p.x-qdrag.sx)/26);k2=((k2%(N+1))+(N+1))%(N+1);}',
'QPOS[it.id]=Math.max(0,Math.min(N,k2));draw();return;}',
'if(erasing){var we=toWorld(p.x,p.y);eraseAt(we[0],we[1]);return;}',
'if(cur){var wp=toWorld(p.x,p.y);',
'if(cur.t==="p"){var n=cur.d.length;',
// не пишемо точку, поки палець не зрушив помітно — інакше лінія «мохната»
'if(n<2||Math.hypot(wp[0]-cur.d[n-2],wp[1]-cur.d[n-1])>1.2/scale){cur.d.push(wp[0],wp[1]);draw();}return;}',
'cur.a[2]=wp[0];cur.a[3]=wp[1];',
// з Shift фігура виходить правильною: квадрат і коло замість витягнутих
'if(e.shiftKey&&(cur.t==="r"||cur.t==="e")){var dx=wp[0]-cur.a[0],dy=wp[1]-cur.a[1];',
'var m=Math.max(Math.abs(dx),Math.abs(dy));cur.a[2]=cur.a[0]+(dx<0?-m:m);cur.a[3]=cur.a[1]+(dy<0?-m:m);}',
'draw();return;}',
'if(pts[e.pointerId])pts[e.pointerId]=p;var k=Object.keys(pts);',
'if(k.length===2&&pinch){var a=pts[k[0]],b2=pts[k[1]],d=Math.hypot(a.x-b2.x,a.y-b2.y);',
'if(pinch.d>0)zoomAt(d/pinch.d,(a.x+b2.x)/2,(a.y+b2.y)/2);pinch.d=d;return;}',
'if(!pan)return;cam.x=pan.cx-(p.x-pan.sx)/scale;cam.y=pan.cy-(p.y-pan.sy)/scale;draw();keep();});',

'function up(e){',
'if(qdrag){qdrag=null;return;}',
'if(erasing){erasing=false;return;}',
'if(cur){var it=cur;cur=null;',
'var okItem=(it.t==="p")?it.d.length>=4:(Math.hypot(it.a[2]-it.a[0],it.a[3]-it.a[1])>3/scale);',
'if(okItem)pushMine(it);else draw();return;}',
'delete pts[e.pointerId];if(Object.keys(pts).length<2)pinch=null;pan=null;',
'cv.className=(CANW&&tool!=="hand")?"pen":"";}',
'cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);',

/* Текст пишемо прямо на полотні: поле зʼявляється там, де клікнули,
   і зникає, щойно людина клацнула повз. */
'function placeText(sx,sy,w0){var ta=document.createElement("textarea");',
'ta.className="tin";ta.style.left=sx+"px";ta.style.top=(sy-12)+"px";',
'ta.style.fontSize=Math.max(11,Math.round(24*scale))+"px";ta.style.color=PENC;',
'document.querySelector(".body").appendChild(ta);',
'setTimeout(function(){ta.focus();},30);',
'var done=false;',
'function finish(){if(done)return;done=true;var v=ta.value.trim();ta.remove();',
'if(v)pushMine({t:"x",c:PENC,s:24,p:[w0[0],w0[1]],v:v,id:seq()});}',
'ta.addEventListener("blur",finish);',
'ta.addEventListener("keydown",function(ev){if(ev.key==="Escape"){ta.value="";finish();}',
'if(ev.key==="Enter"&&(ev.ctrlKey||ev.metaKey))finish();});}',

'var undoB=document.getElementById("undo"),redoB=document.getElementById("redo");',
'function doUndo(){if(!mine.length)return;var last=mine.pop();',
'var arr=MY[last.s]||[];var it=arr.filter(function(x){return x.id===last.id;})[0];',
'MY[last.s]=arr.filter(function(x){return x.id!==last.id});',
'if(it)undone.push({s:last.s,item:it});',
'saveMine();',
'say({mathhub:"ink-undo",id:last.id});syncUndo();draw();}',
'function doRedo(){if(!undone.length)return;var back=undone.pop();',
'if(!MY[back.s])MY[back.s]=[];MY[back.s].push(back.item);',
'mine.push({s:back.s,id:back.item.id});',
'saveMine();',
'say({mathhub:"ink",slide:back.s,sid:sidOf(back.s),item:back.item});syncUndo();draw();}',
'if(undoB)undoB.onclick=doUndo;',
'if(redoB)redoB.onclick=doRedo;',

'[].forEach.call(document.querySelectorAll(".tl"),function(b){',
'b.onclick=function(){setTool(b.dataset.tool);};});',
'var optsEl=document.getElementById("opts");',
'if(optsEl)optsEl.addEventListener("click",function(e){',
'var c=e.target.closest("[data-c]");if(c){PENC=c.dataset.c;paintOpts();return;}',
'var w=e.target.closest("[data-w]");if(w){PENW=+w.dataset.w;paintOpts();}});',
'if(CANW){paintOpts();setTool("pen");}',
'window.addEventListener("keydown",function(e){',
'if(e.target&&e.target.tagName==="TEXTAREA")return;',   // поки пишуть текст — гарячі клавіші мовчать
'var mod=e.ctrlKey||e.metaKey;',
'if(mod&&e.key.toLowerCase()==="z"&&!e.shiftKey){e.preventDefault();doUndo();return;}',
'if(mod&&(e.key.toLowerCase()==="y"||(e.key.toLowerCase()==="z"&&e.shiftKey))){e.preventDefault();doRedo();return;}',
'if(CANW&&!mod){var m={p:"pen",e:"erase",t:"text",l:"line",a:"arrow",r:"rect",o:"ell",h:"hand"}[e.key.toLowerCase()];',
'if(m){e.preventDefault();setTool(m);return;}}',
'if(e.key==="ArrowRight"||e.key==="PageDown"||e.key===" "){e.preventDefault();go(idx+1);}',
'else if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();go(idx-1);}',
'else if(e.key==="+"||e.key==="="){zoomAt(1.25,W/2,H/2);}',
'else if(e.key==="-"){zoomAt(1/1.25,W/2,H/2);}',
'else if(e.key==="0"){fit();}});',
'window.addEventListener("resize",resize);',
'[].forEach.call(document.querySelectorAll("[data-shot]"),function(a){',
'var u=DATA.images[a.getAttribute("data-shot")];',
'if(u){a.querySelector("img").src=u;a.href=u;}});',
// фото рішень: самі файли віддаємо назовні, бо ця сторінка не знає ні адреси
// бази, ні ключа — вивантаженням займається сторінка, що нас показує
/* ---- Свої фото та скріншоти на дошці ----

   Сама сторінка не знає ні адреси бази, ні ключа: файли віддаємо обгортці,
   вона їх стискає й вивантажує, а нам повертає готові адреси. Далі картинка
   стає таким самим об'єктом дошки, як лінія чи напис, і їде до репетитора
   тим самим шляхом. */
'function addPics(files){',
'if(!CANW)return;',
'var fs=[].slice.call(files||[]).filter(function(f){return f&&/^image\\//.test(f.type);});',
'if(!fs.length)return;',
'flash("Надсилаю "+fs.length+" фото…");',
'say({mathhub:"pic",files:fs});}',

'window.addEventListener("paste",function(e){',
'if(!CANW)return;',
'if(e.target&&e.target.tagName==="TEXTAREA")return;',   // поки пишуть текст — вставляється текст
'var items=(e.clipboardData||{}).items;if(!items)return;',
'var fs=[];for(var i=0;i<items.length;i++){if(items[i].type&&items[i].type.indexOf("image/")===0){',
'var f=items[i].getAsFile();if(f)fs.push(f);}}',
'if(!fs.length)return;e.preventDefault();addPics(fs);});',

'var picInp=document.getElementById("picinp");',
'if(picInp)picInp.onchange=function(){addPics(picInp.files);picInp.value="";};',

/* Дії репетитора, що приходять наживо.

   Досі учень бачив урок лише таким, яким його востаннє перевидали. Через
   це й існувала ціла категорія «учень бачить старе»: перевидання могло не
   дійти, а помітити це було нічим.

   Тепер сторінка-обгортка читає журнал дій і передає їх сюди, а тут вони
   лягають на слайди — без перезавантаження й без перевидання.

   Межа проведена свідомо. Наживо застосовуємо те, що стосується об'єктів
   на наявних слайдах. Поява чи зникнення цілого слайда і нова картинка
   вимагають повного оновлення: у першому випадку треба перебудувати
   стрічку, у другому — привезти сам файл, якого в цієї сторінки немає.
   Тоді просимо обгортку принести урок цілком. */
'function slById(id){for(var i=0;i<DATA.slides.length;i++)if(DATA.slides[i].id===id)return DATA.slides[i];return null;}',
'var NEEDFULL=false;',
'function applyOp(op){if(!op)return false;',
'if(op.t==="s+"||op.t==="s-"){NEEDFULL=true;return false;}',
'var sl=slById(op.s);if(!sl)return false;sl.items=sl.items||[];',
'if(op.t==="s~"){var p=op.p||{};Object.keys(p).forEach(function(k){sl[k]=p[k];});return true;}',
'if(op.t==="i-"){var kill={};(op.ids||[]).forEach(function(x){kill[x]=1;});',
'var n0=sl.items.length;sl.items=sl.items.filter(function(it){return !kill[it&&it.id];});',
'return sl.items.length!==n0;}',
'if(op.t==="i+"||op.t==="i~"){var it=op.it;if(!it||!it.id)return false;',
'if(it.t==="i"&&it.k&&!IMGS[it.k]){NEEDFULL=true;return false;}',
'var at=-1;for(var q=0;q<sl.items.length;q++)if(sl.items[q]&&sl.items[q].id===it.id)at=q;',
'if(at>=0)sl.items[at]=it;else sl.items.push(it);return true;}',
'return false;}',

'window.addEventListener("message",function(e){var d=e.data;if(!d||d.mathhub!=="ops")return;',
'NEEDFULL=false;var ch=0;',
'(d.ops||[]).forEach(function(op){if(applyOp(op))ch++;});',
/* Своє, ще не влите репетитором, могло щойно приїхати назад уже його
   рукою. Лишати обидві копії не можна — на дошці двоїлося б. */
'if(ch){var have={};DATA.slides.forEach(function(s){(s.items||[]).forEach(function(it){if(it.id)have[it.id]=1;});});',
'Object.keys(MY).forEach(function(k){MY[k]=(MY[k]||[]).filter(function(it){return it&&it.id&&!have[it.id];});',
'if(!MY[k].length)delete MY[k];});saveMine();',
'go(idx,true);}',
'if(NEEDFULL)say({mathhub:"need-full"});});',

'window.addEventListener("message",function(e){var d=e.data;if(!d||d.mathhub!=="pic-done")return;',
'if(d.error||!d.items||!d.items.length){flash("Не вдалося надіслати фото");return;}',
'var c=[cam.x+W/(2*scale),cam.y+H/(2*scale)];',
'd.items.forEach(function(p,n){',
'var key="img_"+seq();',
// вписуємо в видиму область, щоб вставлене не полетіло за край екрана
'var maxW=Math.min(900,(W/scale)*0.6);',
'var w=Math.min(maxW,p.w||600),h=w*((p.h||400)/(p.w||600));',
'var x=c[0]-w/2+n*26,y=c[1]-h/2+n*26;',
'var im=new Image();im.onload=function(){draw();};im.src=p.url;IMGS[key]=im;',
'pushMine({t:"i",id:seq(),k:key,src:p.url,r:(p.w||600)/(p.h||400),',
'a:[Math.round(x),Math.round(y),Math.round(x+w),Math.round(y+h)]});});',
'flash("Надіслано репетитору");});',

'[].forEach.call(document.querySelectorAll("input[data-hw]"),function(inp){',
'inp.onchange=function(){var fs=[].slice.call(inp.files||[]);if(!fs.length)return;',
'var lab=inp.parentNode;lab.className="addshot busy";',
'lab.querySelector("span").textContent="Надсилаю "+fs.length+"…";',
'say({mathhub:"hw",hw:inp.getAttribute("data-hw"),files:fs});inp.value="";};});',
// сторінка-обгортка звітує, чим усе скінчилося
'window.addEventListener("message",function(e){var d=e.data;if(!d||d.mathhub!=="hw-done")return;',
'var inp=document.querySelector(\'input[data-hw="\'+d.hw+\'"]\');if(!inp)return;',
'var lab=inp.parentNode;lab.className="addshot";',
'lab.querySelector("span").textContent=d.error?"Не вдалося — спробуйте ще":"+ Додати фото розв\'язання";',
'if(d.error)return;',
'var box=document.querySelector(\'[data-shots="\'+d.hw+\'"]\');',
'(d.urls||[]).forEach(function(u){var a=document.createElement("a");a.className="mine";a.href=u;',
'a.target="_blank";a.rel="noopener";a.innerHTML=\'<img alt="Фото розв\\\'язання">\';',
'a.querySelector("img").src=u;if(box)box.appendChild(a);});});',
// спершу повертаємо написане учнем — інакше перший малюнок буде без нього
'loadMine();',
'resize();',
/* Якщо обгортка передала, де учень був до оновлення — повертаємось туди,
   а не на початок. Слайд обмежуємо: репетитор міг його видалити. */
'var V0=window.__VIEW;',
'if(V0&&DATA.slides.length){var i0=Math.max(0,Math.min(V0.idx|0,DATA.slides.length-1));',
'go(i0,true);',
'if(V0.scale)scale=Math.max(MINS,Math.min(MAXS,V0.scale));',
'if(V0.cam)cam={x:V0.cam.x,y:V0.cam.y};',
'draw();}else{go(0);}',
'})();'
  ].join('\n');

})();
