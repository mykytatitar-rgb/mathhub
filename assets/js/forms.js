/* Форми створення та редагування */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, icon = window.icon;
  var F = {};

  function refresh() { if (window.App) window.App.refresh(); }

  /* Перехід просто зі шторки — через App.go: він ставить нову сторінку на
     місце запису шторки в історії, а не поверх нього (див. app.js). */
  function go(hash) {
    if (window.App && window.App.go) window.App.go(hash);
    else location.hash = hash;
  }

  function nowTimeRounded() {
    var d = new Date();
    d.setMinutes(d.getMinutes() > 30 ? 60 : 30, 0, 0);
    return U.fmtTime(d);
  }

  /** Телефон чи інший екран, де працюють пальцем. */
  function phoneLike() {
    try { return window.matchMedia('(max-width: 640px), (pointer: coarse)').matches; }
    catch (e) { return window.innerWidth <= 640; }
  }

  /** Звична тривалість уроку: спершу в учня, потім загальна, потім година. */
  function defaultDuration(studentId) {
    var st = studentId ? S.get('students', studentId) : null;
    if (st && st.duration) return st.duration;
    var t = S.db().tutor || {};
    return t.defaultDuration || 60;
  }

  /* ============================================================
     Учень
     ============================================================ */

  /* Ціна у формі учня. Звичайний — ціна за урок, і вона росте з тривалістю,
     поки її не вписали руками. Preply — ціна на майданчику, а під нею видно,
     скільки лишиться на руки. */
  function bindStudentPrice(root, data, isNew) {
    function field(name) { return root.querySelector('[name="' + name + '"]'); }
    var byHand = false, was = data.channel === 'preply';

    function paint() {
      var v = C.readForm(root), on = v.channel === 'preply', note = root.querySelector('[data-gross-note]');
      root.querySelector('[data-net]').hidden = on;
      root.querySelector('[data-gross]').hidden = note.hidden = !on;
      note.innerHTML = C.preplySumOf(v) || 'Впишіть ціну, яку учень бачить на Preply, — тут буде, скільки забере майданчик і скільки лишиться вам.';
    }
    field('price').addEventListener('input', function () { byHand = true; });
    field('duration').addEventListener('input', function () {
      var v = C.readForm(root);
      if (byHand || v.channel === 'preply' || !(v.duration > 0)) return;
      field('price').value = S.priceFor({ price: data.price, duration: data.duration || 60, currency: v.currency }, v.duration);
    });
    root.addEventListener('input', paint);
    field('currency').addEventListener('change', paint);
    paint();

    return {
      /** Канал змінили: новому учневі Preply — долари, наявному — ціна на Preply за тією, що записана. */
      channel: function () {
        var v = C.readForm(root), on = v.channel === 'preply';
        if (isNew && on !== was) field('currency').value = on ? 'USD' : (data.currency || 'UAH');
        else if (on && !v.gross && v.price > 0 && v.currency !== 'UAH') field('gross').value = S.guessGross(v.price, v.duration);
        was = on;
        paint();
      }
    };
  }

  /* Постійний розклад учня. Натиск на день додає урок, хрестик біля часу його
     прибирає; видно лише дні, де уроки є. Набране лежить у прихованому полі
     schedule — разом з рештою форми, тож вікно бачить і незбережений розклад. */
  function slotDays() {
    return [1, 2, 3, 4, 5, 6, 7].map(function (d) {
      return '<button type="button" class="chip" data-add-slot="' + d + '" title="Додати урок">' +
        icon('plus', 15) + U.DAYS_SHORT[d % 7] + '</button>';
    }).join('');
  }

  function bySlot(a, b) { return a.day - b.day || (a.time < b.time ? -1 : a.time > b.time ? 1 : 0); }

  /** Час нового уроку: як в інші дні, а коли цього дня всі вже є — за годину після останнього. */
  function nextTime(slots, day) {
    var own = slots.filter(function (s) { return s.day === day; }).map(function (s) { return s.time; }).sort();
    var other = slots.map(function (s) { return s.time; }).sort().filter(function (t) { return t && own.indexOf(t) < 0; })[0];
    if (other) return other;
    var last = own.pop();
    return last ? ('0' + Math.min(23, +last.slice(0, 2) + 1)).slice(-2) + last.slice(2) : '16:00';
  }

  function bindSlots(root) {
    var box = root.querySelector('[data-slots]'), field = root.querySelector('[name="schedule"]');
    var slots = JSON.parse(field.value);

    function row(s, i) {
      var day = U.DAYS_SHORT[s.day % 7];
      return (i && slots[i - 1].day === s.day ? '' : (i ? '</div>' : '') + '<div class="wk-day"><b>' + day + '</b>') +
        '<span class="wk-time"><input class="input" type="time" data-slot="' + i + '" value="' + U.esc(s.time) + '" aria-label="Час, ' + day + '">' +
        '<button type="button" data-drop-slot="' + i + '" title="Прибрати ' + day + ' ' + U.esc(s.time) + '">' + icon('x', 16) + '</button></span>';
    }
    function draw() {
      slots.sort(bySlot);
      box.innerHTML = slots.map(row).join('') + (slots.length ? '</div>' : '');
    }
    function changed() {
      draw();
      field.value = JSON.stringify(slots);
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }

    box.addEventListener('input', function (e) {
      slots[e.target.dataset.slot].time = e.target.value;
      field.value = JSON.stringify(slots);
    });
    U.onClick(root, '[data-add-slot]', function (btn) {
      var day = +btn.dataset.addSlot, s = { day: day, time: nextTime(slots, day) };
      slots.push(s);
      changed();
      box.querySelector('[data-slot="' + slots.indexOf(s) + '"]').focus();
    });
    U.onClick(root, '[data-drop-slot]', function (btn) {
      slots.splice(btn.dataset.dropSlot, 1);
      changed();
    });
    draw();
  }

  /** Розклад із форми: за днем і часом, той самий час двічі — один урок. */
  function readSlots(json) {
    var seen = {};
    return JSON.parse(json).filter(function (s) {
      var k = s.day + '@' + s.time;
      return !seen[k] && (seen[k] = 1);
    }).sort(bySlot);
  }

  /** Стертий чи недописаний час: мовчки викинути — прибрати й уроки. Тож не пускаємо. */
  function blankSlot(root, schedule) {
    var blank = schedule.filter(function (s) { return !s.time; })[0];
    if (!blank) return false;
    U.toast(U.DAYS_SHORT[blank.day % 7] + ': впишіть час або приберіть урок хрестиком', 'err');
    U.$$('[data-slot]', root).filter(function (el) { return !el.value; })[0].focus();
    return true;
  }

  F.student = function (id) {
    var st = id ? S.get('students', id) : null;
    var isNew = !st;
    var data = st || {
      name: '', grade: '11 клас', goal: 'НМТ-2026',
      price: S.db().tutor.defaultPrice, currency: S.db().tutor.currency || 'UAH',
      color: S.COLORS[S.db().students.length % S.COLORS.length],
      phone: '', parent: '', telegram: '', target: '', meetUrl: '', schedule: []
    };

    /* Якщо колір учня не з нашого набору (старий запис, інша версія програми),
       треба все одно щось виділити. Інакше жоден кружечок не активний —
       і збереження падало на спробі прочитати колір із неіснуючого елемента,
       через що не зберігалося взагалі нічого. */
    var activeColor = S.COLORS.indexOf(data.color) > -1 ? data.color : S.COLORS[0];

    var swatches = S.COLORS.map(function (c) {
      return '<button type="button" class="swatch' + (c === activeColor ? ' is-active' : '') +
        '" data-color="' + c + '" style="background:' + c + '"></button>';
    }).join('');

    var body =
      C.field('Ім\'я та прізвище', C.input('name', data.name, 'placeholder="Напр. Крістіна Романюк" required')) +
      '<div class="field-row">' +
        C.field('Клас', C.select('grade', data.grade,
          ['5 клас','6 клас','7 клас','8 клас','9 клас','10 клас','11 клас','Студент','Дорослий'])) +
        C.field('Ціль',
          C.input('goal', data.goal, 'list="goal-list" placeholder="Оберіть або впишіть свою"') +
          '<datalist id="goal-list">' +
          S.allGoals().map(function (g) { return '<option value="' + U.esc(g) + '">'; }).join('') +
          '</datalist>',
          'Можна вписати будь-що своє — напр. «Вступ до Politechnika Wrocławska».') +
      '</div>' +
      C.field('Звідки прийшов учень', '<input type="hidden" name="channel" value="' + U.esc(data.channel || '') + '">' +
        C.channelPick(data.channel || '')) +
      '<div class="field-row field-row--3">' +
        '<div data-net>' + C.field('Ціна за урок', C.input('price', data.price, C.numAttrs('type="number" min="0" step="any"'))) + '</div>' +
        '<div data-gross hidden>' + C.field('Ціна на Preply, 50 хв', C.input('gross', data.gross, C.numAttrs('type="number" min="0" step="any"'))) + '</div>' +
        C.field('Валюта', C.select('currency', data.currency || 'UAH',
          U.CURRENCY_CODES.map(function (c) {
            return { value: c, label: U.symbol(c) + '  ' + c };
          }))) +
        C.field('Тривалість, хв', C.input('duration', data.duration || 60, 'type="number" min="15" step="5" inputmode="numeric"')) +
      '</div>' +
      '<div class="price-note" data-gross-note hidden></div>' +
      C.field('Колір картки', '<div class="swatches" id="sw">' + swatches + '</div>') +
      '<div class="field"><label class="field__label">Постійний розклад</label>' +
        '<input type="hidden" name="schedule" value="' + U.esc(JSON.stringify(data.schedule || [])) + '">' +
        '<div class="wk-days">' + slotDays() + '</div><div data-slots></div>' +
        '<div class="field__hint">Натисніть день, щоб додати урок. ' +
        'Уроки створюються самі — на чотири тижні вперед.</div>' +
      '</div>' +
      '<div class="field-row">' +
        C.field('Телефон учня', C.input('phone', data.phone, 'type="tel" autocomplete="tel" placeholder="+380 …"')) +
        C.field('Telegram', C.input('telegram', data.telegram,
          'autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="@nickname"')) +
      '</div>' +
      C.field('Батьки (контакт)', C.input('parent', data.parent, 'placeholder="Ім\'я, телефон"')) +
      C.field('Посилання на зустріч', C.input('meetUrl', data.meetUrl,
        'type="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://meet.google.com/…"'),
        'Якщо порожньо — використовується спільне посилання з «Налаштувань».') +
      C.field('Ціль і нотатки про учня', C.textarea('target', data.target,
        'placeholder="Напр. Мета — 185+ на НМТ. Слабкі місця: геометрія, параметри."'));

    C.modal({
      title: isNew ? 'Новий учень' : 'Редагувати учня',
      sub: isNew ? 'Заповніть базове — решту можна додати пізніше' : data.name,
      body: body,
      buttons: [
        !isNew ? { label: 'Видалити учня', kind: 'btn--danger', act: 'del', close: true, onClick: function () {
          C.confirm('Видалити учня?',
            'Разом з ним зникнуть усі уроки, домашні завдання, оплати та нотатки. Дію не можна скасувати.',
            function () { S.removeStudent(id); U.toast('Учня видалено'); go('#/students'); refresh(); });
        } } : null,

        /* Архів — для тих, хто просто перестав займатися. На відміну від
           видалення, нічого не зникає: історія, оплати й дошки лишаються,
           а учень зникає лише з розкладу й списків. */
        !isNew ? (data.archived
          ? { label: 'Повернути з архіву', kind: 'btn--ghost', act: 'unarch', close: true, menu: true, icon: 'refresh',
              onClick: function () {
                S.setArchived(id, false);
                U.toast('Учня повернуто', 'ok');
                refresh();
              } }
          : { label: 'Перевести в архів', kind: 'btn--ghost', act: 'arch', close: true, menu: true, icon: 'folder',
              onClick: function () {
                /* Скільки саме зникне з розкладу — числом. «Зникне зі
                   списків» звучить безневинно, поки не побачиш порожній
                   тиждень і не згадаєш, кого туди ставив. */
                var soon = S.upcomingOf ? S.upcomingOf(id).length : 0;
                C.confirm('Перевести ' + data.name + ' в архів?',
                  'Учень зникне з розкладу й списків' +
                  (soon ? ' — зокрема ' + U.pl(soon, 'запланований урок', 'заплановані уроки',
                    'запланованих уроків') + ' попереду' : '') +
                  ', а нові уроки за його постійним розкладом більше не створюватимуться. ' +
                  'Порожні уроки постійного розкладу попереду прибираються; уроки з темою, ' +
                  'історія, оплати й дошки лишаються. Якщо повернете учня, розклад заповниться ' +
                  'знову. Його оплати й далі рахуються в доході — гроші ж отримані.',
                  function () {
                    S.setArchived(id, true);
                    U.toast('Учня переведено в архів', 'ok');
                    go('#/students');
                    refresh();
                  }, 'Перевести в архів');
              } }) : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: isNew ? 'Додати учня' : 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.name) { U.toast('Вкажіть ім\'я учня', 'err'); return false; }
            v.schedule = readSlots(v.schedule);
            if (blankSlot(root, v.schedule)) return false;
            if (!v.goal) v.goal = 'Без конкретної цілі';
            // Preply: вписують ціну на майданчику, а ціна уроку — те, що лишається
            if (v.channel === 'preply' && v.gross > 0) v.price = S.priceFor(v);
            else v.gross = undefined;
            /* Другий запобіжник: якщо активного кружечка чомусь немає,
               беремо колишній колір, а не падаємо. Одна помилка тут зупиняла
               збереження цілком — не зберігалися ні розклад, ні решта полів. */
            var swatch = root.querySelector('.swatch.is-active') || root.querySelector('.swatch');
            v.color = swatch ? swatch.dataset.color : (data.color || S.COLORS[0]);
            var oldSchedule = JSON.stringify((data.schedule || []));
            var newSchedule = JSON.stringify(v.schedule);

            if (isNew) {
              var created = S.add('students', v);
              U.toast('Учня «' + created.name + '» додано', 'ok');
              // одразу ставимо уроки за постійним розкладом — інакше він
              // лишався б просто записом, а в календарі було б порожньо
              var made = S.fillStudentTemplate(created.id);
              if (made) U.toast('Створено ' + U.pl(made, 'урок', 'уроки', 'уроків') +
                ' за постійним розкладом', 'ok');
              go('#/student/' + created.id);
            } else {
              // усе «як було» — до збереження: data і є живий запис учня
              var oldCur = S.curOf(id);
              var newCur = v.currency || oldCur;
              var was = Object.assign({}, data, { currency: oldCur });
              var ahead = S.plannedToReprice(was);
              /* Валюта — першою: минулим урокам і оплатам, що досі брали
                 валюту з учня, вона вписується явно, стара. Історія не
                 перемічується (див. S.setStudentCurrency). */
              S.setStudentCurrency(id, newCur);
              S.update('students', id, v);

              /* Заплановані наперед уроки створені зі старою ціною, часом і
                 валютою. Без питання «Проведено й оплачено» ще місяць
                 записувало б старі гроші, а виправити можна було лише кожен
                 урок окремо. */
              var terms = function (st) { return U.money(st.price || 0, S.curOf(id)) + ' за ' + (st.duration || 60) + ' хв'; };
              var oldTerms = U.money(was.price || 0, oldCur) + ' за ' + (was.duration || 60) + ' хв';
              if (ahead.length && terms(data) !== oldTerms) {
                setTimeout(function () {
                  C.confirm('Оновити ' + U.pl(ahead.length, 'запланований урок', 'заплановані уроки',
                      'запланованих уроків') + '?',
                    'У них лишились старі умови — ' + oldTerms + '. Поставити ' + terms(data) +
                    '? Проведені уроки й оплати не змінюються.',
                    function () {
                      S.repriceAhead(ahead, was);
                      refresh();
                    }, 'Оновити', 'Лишити як є', 'btn--primary');
                }, 60);
              }
              if (newSchedule !== oldSchedule) {
                /* Спершу прибираємо майбутні уроки за старим розкладом, і лише
                   потім створюємо нові. Без прибирання зміна розкладу лише
                   додавала дні, а старі лишались — і виглядало так, ніби
                   нічого не збереглося. */
                var gone = S.pruneStudentTemplate(id);
                var n = v.schedule.length ? S.fillStudentTemplate(id) : 0;
                var parts = [];
                if (n) parts.push('додано ' + U.pl(n, 'урок', 'уроки', 'уроків'));
                if (gone) parts.push('прибрано ' + U.pl(gone, 'старий', 'старі', 'старих'));
                if (parts.length) U.toast('Розклад оновлено: ' + parts.join(', '), 'ok');
              }
            }
            refresh();
          } }
      ].filter(Boolean),
      onMount: function (root) {
        U.onClick(root, '.swatch', function (el) {
          U.$$('.swatch', root).forEach(function (x) { x.classList.remove('is-active'); });
          el.classList.add('is-active');
        });
        C.bindChannelPick(root, function (id) {
          var f = root.querySelector('[name="channel"]');
          f.value = id;
          f.dispatchEvent(new Event('change', { bubbles: true }));    // вікно знає, що є незбережене
          price.channel();
        });
        var price = bindStudentPrice(root, data, isNew);
        bindSlots(root);
      }
    });
  };

  /* ============================================================
     Урок
     ============================================================ */

  F.lesson = function (id, preset) {
    preset = preset || {};
    var ls = id ? S.get('lessons', id) : null;
    var isNew = !ls;
    var stList = S.students();
    if (!stList.length) { U.toast('Спочатку додайте учня', 'err'); return; }

    var firstId = preset.studentId || stList[0].id;
    var data = ls || {
      studentId: firstId,
      date: (preset.date || U.ymd(new Date())) + 'T' + (preset.time || nowTimeRounded()),
      topic: '', status: 'planned', notes: '', price: null,
      // звична тривалість цього учня, а не завжди година
      duration: defaultDuration(firstId)
    };

    var stud = S.get('students', data.studentId);
    var lessonCur = data.currency || S.curOf(data.studentId);
    var body =
      (preset.lockStudent ? '' : C.field('Учень', C.studentSelect('studentId', data.studentId))) +
      '<div class="field-row field-row--3">' +
        C.field('Дата', C.input('_date', data.date.slice(0, 10), 'type="date"')) +
        C.field('Час', C.input('_time', data.date.slice(11, 16) || '15:00', 'type="time"')) +
        /* Тривалість досі можна було змінити лише перетягуванням краю уроку
           в розкладі — і про це ніяк не здогадатися. Тут її видно завжди. */
        C.field('Тривалість, хв',
          C.input('duration', data.duration || 60,
            'type="number" min="15" max="480" step="5" inputmode="numeric" list="dur-list"') +
          '<datalist id="dur-list">' +
          [30, 45, 60, 90, 120].map(function (d) { return '<option value="' + d + '">'; }).join('') +
          '</datalist>') +
      '</div>' +
      C.field('Тема уроку', C.input('topic', data.topic, 'placeholder="Напр. Логарифмічні нерівності" list="topic-list"') +
        '<datalist id="topic-list">' + MATH_MAP.topics.map(function (t) { return '<option value="' + U.esc(t.name) + '">'; }).join('') + '</datalist>') +
      '<div class="field-row">' +
        C.field('Статус', C.select('status', data.status, Object.keys(S.LESSON_STATUS).map(function (k) {
          return { value: k, label: S.LESSON_STATUS[k].label };
        }))) +
        C.field('Вартість уроку',
          '<div class="row" style="gap:8px">' +
          C.input('price', data.price != null ? data.price : S.priceAt(data, data.duration),
            C.numAttrs('type="number" min="0" step="any"') + ' style="flex:1"') +
          '<span class="badge badge--grey" data-cur-tag style="height:42px;padding:0 13px;font-size:13px">' +
          U.esc(U.symbol(lessonCur) + ' ' + lessonCur) + '</span></div>' +
          '<div class="price-note" data-price-note></div>') +
      '</div>' +
      // причина — лише для скасованого; йде у «Фінанси → Скасовані уроки»
      '<div data-cancel-reason' + (data.status === 'cancelled' ? '' : ' hidden') + '>' +
        C.field('Причина скасування', C.select('cancelReason', data.cancelReason || '',
          [{ value: '', label: 'Не вказано' }].concat(S.cancelReasons().map(function (r) {
            return { value: r.id, label: r.label };
          })))) +
        // «Інше» — вписати свою; вона стане варіантом на наступні рази
        '<div data-other-reason' + (data.cancelReason === 'other' ? '' : ' hidden') + '>' +
          C.field('Яка причина?', C.input('_otherReason', '', 'placeholder="Напр. «Олімпіада» — зʼявиться серед варіантів"')) +
        '</div>' +
      '</div>' +
      C.field('Конспект уроку', C.textarea('notes', data.notes,
        'placeholder="Що розібрали, що не вийшло, на що звернути увагу наступного разу"'));

    C.modal({
      title: isNew ? 'Новий урок' : 'Редагувати урок',
      sub: preset.lockStudent && stud ? stud.name : '',
      body: body,
      buttons: [
        !isNew ? { label: 'У Google Календар', kind: 'btn--ghost', act: 'gcal', close: false,
          onClick: function () {
            var url = window.ICS ? ICS.googleUrl(S.get('lessons', id)) : '';
            if (url) window.open(url, '_blank', 'noopener');
            else U.toast('Не вдалося зібрати подію', 'err');
            return false;                       // вікно уроку лишається відкритим
          } } : null,
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', onClick: function () {
          // дошки сюди ще не доїхали — урок сам каже, що вона є (огляд v274); складена на дошку учня лишається там
          var bst = S.boardStats(id), board = !data.folded && (bst ? !bst.empty : !!data.hasBoard);
          C.confirm('Видалити урок?',
            'Запис про урок буде вилучено назавжди.' +
            (board ? ' Разом з ним зникне дошка учня' + (bst ? ': ' + U.pl(bst.slides, 'слайд', 'слайди', 'слайдів') : '') +
              '. Щоб вона лишилась, скасуйте урок замість видалення.' : ''),
            function () {
              S.removeLesson(id);
              U.toast('Урок видалено');
              refresh();
            });
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: isNew ? 'Додати урок' : 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            v.date = v._date + 'T' + (v._time || '00:00');
            delete v._date; delete v._time;
            // порожнє чи безглузде поле не має перетворювати урок на нульовий
            v.duration = U.clamp(v.duration || defaultDuration(v.studentId), 15, 480);
            if (preset.lockStudent) v.studentId = data.studentId;
            if (v.status === 'cancelled') {
              if (v.cancelReason === 'other') v.cancelReason = S.addCancelReason(v._otherReason) || 'other';
              v.cancelReason = v.cancelReason || undefined;
              if (!ls || ls.status !== 'cancelled') v.cancelledAt = new Date().toISOString();
            } else delete v.cancelReason;
            delete v._otherReason;
            /* Новий урок чи урок іншого учня — у валюті учня. Наявний
               лишається у своїй: учень міг відтоді перейти на іншу валюту,
               а історія не перемічується. */
            v.currency = (isNew || v.studentId !== ls.studentId) ? S.curOf(v.studentId) : S.lessonCur(ls);
            // заморожений курс належить дню уроку й валюті; змінився день чи валюта — курс теж
            if (!isNew && ls.rate > 0 && (v.date.slice(0, 10) !== String(ls.date).slice(0, 10) ||
                v.currency !== S.lessonCur(ls))) {
              var lr = v.currency === 'UAH' ? 0 : S.exactRate({ date: v.date }, v.currency);
              v.rate = lr > 0 ? lr : undefined;
            }
            var hadTopic = isNew ? '' : ls.topic;
            if (isNew) { S.add('lessons', v); U.toast('Урок додано', 'ok'); }
            else { S.editLesson(id, v); }
            LessonTopics.mark(v.studentId, hadTopic, v.topic);
            S.refreshPreply();                   // «Проведено» могли поставити й тут
            refresh();
          } }
      ].filter(Boolean),
      onMount: function (root) {
        var status = root.querySelector('[name=status]');
        if (status) status.addEventListener('change', function () {
          root.querySelector('[data-cancel-reason]').hidden = status.value !== 'cancelled';
        });
        var why = root.querySelector('[name=cancelReason]');
        if (why) why.addEventListener('change', function () {
          var box = root.querySelector('[data-other-reason]');
          box.hidden = why.value !== 'other';
          if (!box.hidden) box.querySelector('input').focus();
        });
        /* Ціна йде за тривалістю — від того, з чим вікно відкрили, а не від
           проміжного «6» дорогою до «60». Вписали ціну самі — не чіпаємо. */
        var sel = root.querySelector('[name="studentId"]');
        var price = root.querySelector('[name="price"]'), dur = root.querySelector('[name="duration"]');
        var from = data, byHand = false;
        function paintNote() {
          var s = S.get('students', from.studentId) || {}, min = Number(dur.value);
          root.querySelector('[data-price-note]').innerHTML = Number(price.value) === S.priceFor(s, min)
            ? C.preplySumOf(Object.assign({}, s, { duration: min })) : '';
        }
        price.addEventListener('input', function () { byHand = true; paintNote(); });
        dur.addEventListener('input', function () {
          if (!byHand && Number(dur.value) > 0) price.value = S.priceAt(from, Number(dur.value));
          paintNote();
        });
        paintNote();
        if (!sel) return;
        sel.addEventListener('change', function () {
          var s = S.get('students', sel.value);
          if (!s) return;
          var code = s.currency || 'UAH';
          root.querySelector('[data-cur-tag]').textContent = U.symbol(code) + ' ' + code;
          // тривалість теж своя в кожного учня
          from = { studentId: s.id, duration: defaultDuration(s.id) };
          byHand = false;
          dur.value = from.duration;
          price.value = S.priceAt(from, from.duration);
          paintNote();
        });
      }
    });
  };

  /* Скасувати урок — і одразу чому. Причина йде в «Фінанси → Скасовані
     уроки»: скільки годин і грошей забирає хвороба, поїздки, світло.
     Обирати не обовʼязково — тоді «Причину не вказано». */
  F.cancelLesson = function (id) {
    var ls = S.get('lessons', id);
    if (!ls) return;
    var st = S.get('students', ls.studentId);
    var body =
      '<p class="small muted" style="margin:0 0 14px">' + U.esc((st ? st.name + ' · ' : '') + U.fmtDateTime(ls.date)) +
        '. Урок лишиться в історії як скасований і не піде ні в розклад, ні в гроші.</p>' +
      '<div class="field"><label class="field__label">Чому скасовано</label>' +
      '<div class="row row--wrap" style="gap:8px">' +
        S.cancelReasons().map(function (r) {
          return '<button type="button" class="chip" data-reason="' + U.esc(r.id) + '">' + U.esc(r.label) + '</button>';
        }).join('') +
      '</div></div>' +
      // «Інше» — вписати свою; вона стане варіантом на наступні рази
      '<div data-other-reason hidden>' +
        C.field('Яка причина?', C.input('otherReason', '', 'placeholder="Напр. «Олімпіада» — зʼявиться серед варіантів"')) +
      '</div>' +
      C.field('Примітка', C.input('cancelNote', '', 'placeholder="Необовʼязково: напр. «температура», «відключення до 18:00»"'));
    C.modal({
      title: 'Скасувати урок?',
      body: body,
      buttons: [
        { label: 'Ні, лишити', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Скасувати урок', kind: 'btn--danger', act: 'cancel-confirm', icon: 'x',
          onClick: function (root) {
            var on = root.querySelector('[data-reason].is-active');
            var v = C.readForm(root);
            var reason = on ? on.dataset.reason : '';
            if (reason === 'other') reason = S.addCancelReason(v.otherReason) || 'other';
            S.cancelLesson(id, reason, v.cancelNote);
            refresh();
          } }
      ],
      onMount: function (root) {
        var other = root.querySelector('[data-other-reason]');
        U.$$('[data-reason]', root).forEach(function (b) {
          b.addEventListener('click', function () {
            var was = b.classList.contains('is-active');
            U.$$('[data-reason]', root).forEach(function (x) { x.classList.remove('is-active'); });
            if (!was) b.classList.add('is-active');
            other.hidden = was || b.dataset.reason !== 'other';
            if (!other.hidden) other.querySelector('input').focus();
          });
        });
      }
    });
  };

  /** Швидкий перегляд уроку з дією «провести». */
  F.lessonView = function (id) {
    var ls = S.get('lessons', id);
    if (!ls) return;
    var st = S.get('students', ls.studentId);
    var hw = S.db().homeworks.filter(function (h) { return h.lessonId === id; });

    var body =
      '<div class="row row--wrap mb-2" style="gap:10px 14px">' + C.avatar(st, 48) +
      // ім'я поруч з аватаркою, а позначки, коли тісно, — рядком нижче
      '<div style="flex:1 1 170px;min-width:0"><div style="font-weight:750;font-size:16px">' + U.esc(st ? st.name : '—') + '</div>' +
      '<div class="small muted">' + U.esc(st ? st.grade + ' · ' + st.goal : '') + '</div></div>' +
      '<div class="spacer row" style="gap:6px">' + C.lessonBadge(ls.status) +
      (ls.paid ? C.badge('Оплачено', 'badge--green', 'wallet') : '') + '</div></div>' +

      '<div class="card card--flat mb-2" style="padding:16px 18px">' +
      '<div class="row row--wrap" style="gap:6px 10px;color:var(--muted);font-size:13px;font-weight:600">' +
      icon('clock', 15) + U.fmtDateTime(ls.date) + ' · ' + U.fmtRelative(ls.date) +
      '<span class="spacer">' + U.money(ls.price || 0, S.lessonCur(ls)) + '</span></div>' +
      LessonTopics.block(ls, 4) +
      (ls.price > 0 && S.channelOf(ls.studentId).id === 'preply'
        ? C.preplySum(S.preplyLesson(ls), S.lessonCur(ls), ls.duration || 60) : '') +
      (ls.status === 'cancelled' || ls.status === 'missed'
        ? '<div class="small" style="margin-top:8px;color:var(--muted)">Причина: <b>' + U.esc(S.lossReasonLabel(ls)) + '</b>' +
            (ls.cancelNote ? ' · ' + U.esc(ls.cancelNote) : '') + '</div>'
        : '') +
      '</div>' +

      /* Дві незалежні позначки. Досі проведення й оплата були зчеплені: урок
         не можна було відмітити проведеним, не зарахувавши гроші, а це
         звичайна річ — заняття було, платять пізніше. Кнопка внизу лишилась
         для найчастішого випадку, коли обидва разом. */
      '<div class="marks">' +
        '<label class="mark' + (ls.status === 'done' ? ' is-on' : '') + '">' +
          '<input type="checkbox" data-mark="done"' + (ls.status === 'done' ? ' checked' : '') + '>' +
          '<span class="mark__box">' + icon('check', 14) + '</span>' +
          '<span class="mark__t">Проведено</span>' +
        '</label>' +
        '<label class="mark' + (ls.paid ? ' is-on' : '') + '">' +
          '<input type="checkbox" data-mark="paid"' + (ls.paid ? ' checked' : '') + '>' +
          '<span class="mark__box">' + icon('check', 14) + '</span>' +
          '<span class="mark__t">Оплачено</span>' +
          '<span class="mark__sum">' + U.esc(U.money(ls.price || 0, S.lessonCur(ls))) + '</span>' +
        '</label>' +
      '</div>' +

      (ls.notes ? '<div class="field"><label class="field__label">Конспект</label>' +
        '<div class="pre-wrap small" style="background:var(--blue-50);padding:14px 16px;border-radius:12px">' +
        Frac.html(ls.notes) + '</div></div>' : '') +

      (hw.length ? '<div class="field"><label class="field__label">Домашнє завдання</label>' +
        hw.map(function (h) {
          return '<div class="row" style="background:#FBFCFE;border:1.5px solid var(--line);border-radius:12px;padding:12px 14px;margin-bottom:8px">' +
            '<div style="min-width:0"><div style="font-weight:650;font-size:14px">' + Frac.html(h.title) + '</div>' +
            '<div class="small muted" style="margin-top:3px">до ' + U.fmtDate(h.dueDate) + '</div></div>' +
            '<span class="spacer">' + C.hwBadge(h.status) + '</span></div>';
        }).join('') + '</div>' : '');

    C.modal({
      title: 'Урок',
      body: body,
      buttons: [
        S.meetUrlFor(ls.studentId)
          ? { label: 'Приєднатися', kind: 'btn--ghost', act: 'meet', icon: 'present',
              onClick: function () { window.open(S.meetUrlFor(ls.studentId), '_blank', 'noopener'); } }
          : null,
        { label: 'Редагувати', act: 'edit', icon: 'edit', head: true,
          onClick: function () { setTimeout(function () { F.lesson(id); }, 60); } },
        { label: 'Дошка', kind: 'btn--soft', act: 'board', icon: 'board',
          onClick: function () { go('#/board/' + id); } },
        /* На телефоні урок інакше не перенести: у списку тягнути нічого, а
           повна форма заради дня й години — задовга. На великому екрані урок
           перетягують у сітці, і нижній ряд кнопок лишається як був. */
        (ls.status === 'planned' && phoneLike())
          ? { label: 'Перенести', kind: 'btn--ghost', act: 'move', icon: 'calendar',
              onClick: function () { setTimeout(function () { F.moveLesson(id); }, 60); } }
          : null,
        // скасувати — з картки, а не через форму, але в меню «⋯»:
        // поруч із «Проведено й оплачено» це запрошення промахнутися
        ls.status === 'planned'
          ? { label: 'Скасувати урок', kind: 'btn--danger', act: 'cancel-lesson', icon: 'x', menu: true,
              onClick: function () { setTimeout(function () { F.cancelLesson(id); }, 60); } }
          : null,
        // кнопка лише для найчастішого випадку; поодинці — позначками вище
        (ls.status === 'done' && ls.paid)
          ? null
          : { label: 'Проведено й оплачено', kind: 'btn--primary', act: 'done', icon: 'check',
              onClick: function () {
                S.completeLesson(id, true);
                U.toast('Проведено й оплачено · ' + U.money(ls.price || 0, S.lessonCur(ls)), 'ok');
                refresh();
                setTimeout(function () { LessonTopics.after(id); }, 60);
              } }
      ].filter(Boolean),

      onMount: function (root, close) {
        U.$$('[data-mark]', root).forEach(function (inp) {
          inp.addEventListener('change', function () {
            var on = inp.checked;
            if (inp.dataset.mark === 'done') {
              /* Знімаємо проведення — знімаємо й оплату: платять за урок,
                 якого тепер немає. Ставимо — оплату не чіпаємо. */
              if (on) { S.completeLesson(id, false); U.toast('Відмічено як проведений', 'ok'); }
              else { S.uncompleteLesson(id); U.toast('Урок знову запланований'); }
            } else {
              S.setLessonPaid(id, on);
              U.toast(on ? 'Оплату зараховано' : 'Оплату знято', on ? 'ok' : undefined);
            }
            refresh();
            // перевідкриваємо, щоб позначки й кнопка показували новий стан
            close();
            setTimeout(function () { F.lessonView(id); }, 60);
          });
        });
      }
    });
  };

  /**
   * Латка для уроку, що переїхав на when ('YYYY-MM-DDTHH:MM').
   * Заморожений курс належить дню уроку: переїхав урок на інший день —
   * беремо курс нового дня, як і форма уроку. Спільна для «Перенести» й
   * перетягування в розкладі, щоб обидва шляхи рахували гроші однаково.
   */
  F.lessonMovePatch = function (ls, when) {
    var patch = { date: when };
    if (ls && ls.rate > 0 && String(when).slice(0, 10) !== String(ls.date).slice(0, 10)) {
      var cur = S.lessonCur(ls);
      var r = cur === 'UAH' ? 0 : S.exactRate({ date: when }, cur);
      patch.rate = r > 0 ? r : undefined;
    }
    return patch;
  };

  /* Перенести урок — лише день і година, шторкою знизу. Найчастіше
     переносять «на завтра» чи «на той самий час наступного тижня», тож
     для цього є дві кнопки; решта — звичайні поля дати й часу. Під ними
     день тижня словами: поле дати на телефоні його не показує, а без нього
     легко поставити урок на неділю. */
  F.moveLesson = function (id) {
    var ls = S.get('lessons', id);
    if (!ls) return;
    var st = S.get('students', ls.studentId);
    var was = U.toDate(ls.date);

    /* Час із поля, а порожнє (вибирач часу на телефоні вміє його стерти) —
       стара година уроку. Один для підпису й для збереження: підпис казав
       «о 00:00», а збереглась би стара година. */
    function pickTime(time) {
      return /^\d{2}:\d{2}/.test(time || '') ? time.slice(0, 5) : U.fmtTime(was);
    }

    function whenText(day, time) {
      var d = U.toDate(day + 'T' + pickTime(time));
      if (isNaN(d.getTime())) return '';
      return U.DAYS_FULL[d.getDay()] + ', ' + U.fmtDateLong(d) + ' о ' + U.fmtTime(d);
    }

    /* Кнопки зсуву — звичайним рядком, не row--wrap: на телефоні такий ряд
       «таблеток» виходить за поля сторінки (див. app.css), а в шторці через
       це став на 16 px правіше за поля дати й часу. */
    var body =
      '<div class="field-row">' +
        C.field('Дата', C.input('_date', ls.date.slice(0, 10), 'type="date"')) +
        C.field('Час', C.input('_time', ls.date.slice(11, 16) || U.fmtTime(was), 'type="time"')) +
      '</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin:2px 0 12px">' +
        '<button type="button" class="chip" data-shift="1">+1 день</button>' +
        '<button type="button" class="chip" data-shift="7">+1 тиждень</button>' +
      '</div>' +
      '<div class="small muted" data-move-when style="font-weight:650;margin-bottom:6px">' +
        U.esc(whenText(ls.date.slice(0, 10), ls.date.slice(11, 16))) + '</div>';

    C.modal({
      title: 'Перенести урок',
      sub: (st ? st.name + ' · ' : '') + 'зараз ' + U.DAYS_SHORT[was.getDay()] + ', ' + U.fmtDateTime(was),
      body: body,
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v._date || '')) { U.toast('Вкажіть дату', 'err'); return false; }
            var when = v._date + 'T' + pickTime(v._time);
            var cur = S.get('lessons', id);
            if (!cur || when === cur.date) return;          // нічого не змінилось
            S.update('lessons', id, F.lessonMovePatch(cur, when));
            U.toast('Перенесено на ' + U.fmtDateTime(when), 'ok');
            refresh();
          } }
      ],
      onMount: function (root) {
        var dateIn = root.querySelector('[name=_date]');
        var timeIn = root.querySelector('[name=_time]');
        var out = root.querySelector('[data-move-when]');
        function show() { out.textContent = whenText(dateIn.value, timeIn.value); }
        // деякі вибирачі дати на телефоні шлють лише change, без input
        ['input', 'change'].forEach(function (t) {
          dateIn.addEventListener(t, show);
          timeIn.addEventListener(t, show);
        });
        // зсув від того, що вже стоїть у полі: двічі «+1 день» — післязавтра
        U.$$('[data-shift]', root).forEach(function (b) {
          b.addEventListener('click', function () {
            var base = /^\d{4}-\d{2}-\d{2}$/.test(dateIn.value) ? dateIn.value : ls.date.slice(0, 10);
            dateIn.value = U.ymd(U.addDays(base, +b.dataset.shift));
            show();
          });
        });
      }
    });
  };

  /* ============================================================
     Смужка фото: спільна для ДЗ і матеріалів
     ============================================================ */

  function photoStripHtml() {
    return '<div class="photo-strip" data-strip>' +
      '<button type="button" class="photo-add" data-photo-add>' + icon('image', 18) +
      '<span>Додати фото</span></button>' +
      '<input type="file" accept="image/*" multiple hidden data-photo-input>' +
      '</div>';
  }

  /**
   * Оживити смужку фото. keys — масив ключів у ImgStore, змінюється на місці.
   * Фото стискаються так само, як на дошці, і лежать в IndexedDB.
   */
  function mountPhotoStrip(root, keys) {
    var strip = root.querySelector('[data-strip]');
    var input = root.querySelector('[data-photo-input]');
    if (!strip || !input) return;

    function render() {
      U.$$('.photo-thumb', strip).forEach(function (x) { x.remove(); });
      keys.forEach(function (k) {
        var el = document.createElement('div');
        el.className = 'photo-thumb';
        el.innerHTML = '<img alt="">' +
          '<button type="button" class="photo-del" data-del="' + k + '" title="Прибрати">' +
          icon('x', 13) + '</button>';
        strip.insertBefore(el, strip.querySelector('.photo-add'));
        if (window.ImgStore && window.ImgStore.available()) {
          window.ImgStore.get(k).then(function (blob) {
            if (blob) el.querySelector('img').src = URL.createObjectURL(blob);
            else el.classList.add('is-missing');
          }).catch(function () { el.classList.add('is-missing'); });
        }
      });
    }

    strip.addEventListener('click', function (e) {
      var add = e.target.closest('[data-photo-add]');
      if (add) { e.preventDefault(); input.click(); return; }
      var del = e.target.closest('[data-del]');
      if (del) {
        e.preventDefault();
        var i = keys.indexOf(del.dataset.del);
        if (i >= 0) keys.splice(i, 1);
        render();
      }
    });

    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      input.value = '';
      if (!files.length) return;
      if (!window.ImgStore || !window.ImgStore.available()) {
        U.toast('Браузер не дає зберігати фото', 'err');
        return;
      }
      U.toast('Обробляю ' + U.pl(files.length, 'фото', 'фото', 'фото') + '…');
      Promise.all(files.map(function (f) {
        return window.ImgStore.ingest(f).then(function (m) { return m.key; })
          .catch(function () { return null; });
      })).then(function (added) {
        var ok = added.filter(Boolean);
        ok.forEach(function (k) { keys.push(k); });
        render();
        if (ok.length) U.toast('Додано ' + U.pl(ok.length, 'фото', 'фото', 'фото'), 'ok');
        if (ok.length < files.length) U.toast('Частину файлів не вдалося прочитати', 'err');
      });
    });

    // вставка скріншота прямо в діалог
    root.addEventListener('paste', function (e) {
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (!f) continue;
          e.preventDefault();
          window.ImgStore.ingest(f).then(function (m) {
            keys.push(m.key); render();
            U.toast('Скріншот додано', 'ok');
          }).catch(function () { U.toast('Не вдалося вставити скріншот', 'err'); });
          return;
        }
      }
    });

    render();
  }

  /* ============================================================
     Домашнє завдання
     ============================================================ */

  /**
   * @param onDone — викликається після збереження чи видалення. Потрібен дошці:
   *   вона не перемальовується цілком, тому має сама оновити лічильник
   *   і перевидати урок для учня.
   */
  F.homework = function (id, preset, onDone) {
    preset = preset || {};
    var done = function () { if (onDone) { try { onDone(); } catch (e) {} } };
    var hw = id ? S.get('homeworks', id) : null;
    var isNew = !hw;
    var stList = S.students();
    if (!stList.length) { U.toast('Спочатку додайте учня', 'err'); return; }

    var data = hw || {
      studentId: preset.studentId || stList[0].id,
      lessonId: preset.lessonId || '',
      title: '', description: '',
      dueDate: U.ymd(U.addDays(new Date(), 3)),
      status: 'assigned', feedback: '', photos: [], solutions: []
    };
    var photoKeys = (data.photos || []).slice();
    var solutions = (data.solutions || []).slice();

    /* Надіслане учнем показуємо окремо від фото завдання. Раніше все лежало
       в одному списку, і зрозуміти, де твоє, а де його, було неможливо. */
    /* Підпис збираємо вручну: C.field екранує його, тому значок із кількістю
       через нього вивівся б звичайним текстом. */
    var solutionsField = solutions.length
      ? '<div class="field">' +
          '<label class="field__label">Розв\'язання від учня' +
          '<span class="sol-n">' + solutions.length + '</span></label>' +
          '<div class="photo-strip photo-strip--view" data-sol></div>' +
          '<div class="field__hint">Натисніть на фото, щоб відкрити на весь екран. ' +
          'Хрестик прибирає його.</div>' +
        '</div>'
      : (isNew ? '' : '<div class="field"><label class="field__label">Розв\'язання від учня</label>' +
          '<div class="sol-empty">' + icon('clock', 15) + 'Учень ще не надіслав</div></div>');

    var body =
      (preset.lockStudent || !isNew ? '' : C.field('Учень', C.studentSelect('studentId', data.studentId))) +
      C.field('Завдання', C.input('title', data.title, 'placeholder="Напр. Збірник Істер, §12 — №4.1–4.14"')) +
      C.field('Опис / коментар', C.textarea('description', data.description,
        'placeholder="На що звернути увагу, що робити якщо не виходить"')) +
      C.field('Фото завдання', photoStripHtml(),
        'Сфотографуйте картку чи вставте скріншот через Ctrl+V — стане в пригоді, коли завдання не з підручника.') +
      solutionsField +
      '<div class="field-row">' +
        C.field('Дедлайн', C.input('dueDate', data.dueDate, 'type="date"')) +
        C.field('Статус', C.select('status', data.status, Object.keys(S.HW_STATUS).map(function (k) {
          return { value: k, label: S.HW_STATUS[k].label };
        }))) +
      '</div>' +
      C.field('Відгук для учня', C.textarea('feedback', data.feedback,
        'placeholder="Що вийшло добре, де помилка"'));

    C.modal({
      title: isNew ? 'Нове домашнє завдання' : 'Домашнє завдання',
      body: body,
      buttons: [
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', onClick: function () {
          C.confirm('Видалити ДЗ?', 'Завдання буде вилучено назавжди.', function () {
            S.remove('homeworks', id); U.toast('ДЗ видалено'); refresh(); done();
          });
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: isNew ? 'Задати' : 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.title && !photoKeys.length) {
              U.toast('Опишіть завдання або додайте фото', 'err'); return false;
            }
            if (!v.title) v.title = 'Завдання на фото';
            v.photos = photoKeys.slice();
            v.solutions = solutions.slice();
            if (isNew) {
              v.studentId = preset.lockStudent ? data.studentId : (v.studentId || data.studentId);
              v.lessonId = data.lessonId;
              S.add('homeworks', v); U.toast('ДЗ задано', 'ok');
            } else { S.update('homeworks', id, v); }
            S.gcImages();
            refresh();
            done();
          } }
      ].filter(Boolean),
      onMount: function (root) {
        mountPhotoStrip(root, photoKeys);
        mountSolutions(root, solutions);
      }
    });
  };

  /** Розв'язання від учня: показати, відкрити на весь екран, прибрати. */
  function mountSolutions(root, solutions) {
    var box = root.querySelector('[data-sol]');
    if (!box) return;

    function render() {
      box.innerHTML = '';
      solutions.forEach(function (s) {
        var el = document.createElement('div');
        el.className = 'photo-thumb';
        el.innerHTML = '<img alt="Розв\'язання">' +
          '<span class="sol-when">' + U.esc(U.fmtDate(s.at)) + '</span>' +
          '<button type="button" class="photo-del" data-soldel="' + U.esc(s.key) +
          '" title="Прибрати">' + icon('x', 13) + '</button>';
        box.appendChild(el);
        if (window.ImgStore && window.ImgStore.available()) {
          window.ImgStore.get(s.key).then(function (blob) {
            if (!blob) { el.classList.add('is-missing'); return; }
            var url = URL.createObjectURL(blob);
            el.querySelector('img').src = url;
            el.dataset.full = url;
          }).catch(function () { el.classList.add('is-missing'); });
        }
      });
    }

    box.addEventListener('click', function (e) {
      var del = e.target.closest('[data-soldel]');
      if (del) {
        e.preventDefault();
        var k = del.dataset.soldel;
        for (var i = 0; i < solutions.length; i++) {
          if (solutions[i].key === k) { solutions.splice(i, 1); break; }
        }
        render();
        return;
      }
      // клік по самій картинці — відкрити у новій вкладці, щоб роздивитися
      var thumb = e.target.closest('.photo-thumb');
      if (thumb && thumb.dataset.full) window.open(thumb.dataset.full, '_blank', 'noopener');
    });

    render();
  }

  /* ============================================================
     Оплата
     ============================================================ */

  F.payment = function (id, preset) {
    preset = preset || {};
    var p = id ? S.get('payments', id) : null;
    var isNew = !p;
    var stList = S.students();
    if (!stList.length) { U.toast('Спочатку додайте учня', 'err'); return; }

    var sid = p ? p.studentId : (preset.studentId || stList[0].id);
    var st = S.get('students', sid);
    var data = p || {
      studentId: sid, date: U.ymd(new Date()),
      amount: st ? st.price * 4 : 2000, method: 'Картка', note: 'Пакет 4 уроки'
    };

    var payCur = p ? S.paymentCur(p) : S.curOf(sid);

    /* Швидкі суми — ціна учня в його валюті. Давню оплату в іншій валюті
       (учень відтоді перейшов на гривню) ними не заповнити: «4 × 1 600 ₴»
       записалось би як 6 400 $. Тоді їх немає. */
    function quickHtml(student) {
      var price = student ? student.price : 500;
      var code = student ? S.curOf(student.id) : 'UAH';
      if (student && curFor(student.id) !== code) return '';
      return [1, 4, 8, 10].map(function (n) {
        return '<button type="button" class="chip" data-pack="' + n + '">' +
          n + ' × ' + U.money(price, code) + '</button>';
      }).join('');
    }

    var body =
      (preset.lockStudent ? '' : C.field('Учень', C.studentSelect('studentId', data.studentId))) +
      C.field('Швидко', '<div class="row row--wrap" style="gap:8px" data-quick>' + quickHtml(st) + '</div>') +
      '<div class="field-row">' +
        C.field('Сума',
          '<div class="row" style="gap:8px">' +
          C.input('amount', data.amount, C.numAttrs('type="number" min="0" step="any"') + ' style="flex:1"') +
          '<span class="badge badge--grey" data-cur-tag style="height:42px;padding:0 13px;font-size:13px">' +
          U.esc(U.symbol(payCur) + ' ' + payCur) + '</span></div>') +
        C.field('Дата', C.input('date', data.date, 'type="date"')) +
      '</div>' +
      '<div class="field-row">' +
        C.field('Спосіб', C.select('method', data.method, ['Картка', 'Готівка', 'Переказ', 'Інше'])) +
        C.field('Коментар', C.input('note', data.note, 'placeholder="Напр. пакет 4 уроки"')) +
      '</div>' +
      (st ? '<div class="card card--flat" style="padding:14px 16px">' +
        '<div class="row small"><span class="muted">Баланс зараз</span>' +
        '<span class="spacer bold" data-balance style="color:' + (S.balance(sid) < 0 ? 'var(--red)' : 'var(--green)') + '">' +
        U.money(S.balance(sid), S.curOf(sid)) + '</span></div></div>' : '');

    /* Валюта оплати: нова чи перенесена на іншого учня — у валюті учня;
       наявна лишається у своїй (гроші отримано саме в ній), навіть якщо
       учень відтоді перейшов на іншу. */
    function curFor(studentId) {
      return (isNew || studentId !== p.studentId) ? S.curOf(studentId) : S.paymentCur(p);
    }

    C.modal({
      title: isNew ? 'Записати оплату' : 'Редагувати оплату',
      sub: preset.lockStudent && st ? st.name : '',
      body: body,
      buttons: [
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', onClick: function () {
          C.confirm('Видалити оплату?', 'Запис зникне, баланс учня перерахується.', function () {
            S.remove('payments', id); U.toast('Оплату видалено'); refresh();
          });
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: isNew ? 'Записати' : 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.amount) { U.toast('Вкажіть суму', 'err'); return false; }
            if (preset.lockStudent) v.studentId = data.studentId;
            if (!v.studentId) v.studentId = data.studentId;
            v.currency = curFor(v.studentId);
            /* Курс на дату оплати — щоб сума в гривнях більше не мінялась
               разом із сьогоднішнім курсом. Лише справжній курс того дня;
               поки його немає, лишаємо порожнім (див. S.exactRate). Курс
               старої валюти до нової не пасує — тоді теж наново. */
            if (isNew || v.date !== p.date || v.currency !== S.paymentCur(p)) {
              var pr = v.currency === 'UAH' ? 0 : S.exactRate({ date: v.date }, v.currency);
              v.rate = pr > 0 ? pr : undefined;
            }
            if (isNew) { S.add('payments', v); U.toast('Оплату записано', 'ok'); }
            else { S.update('payments', id, v); }
            refresh();
          } }
      ].filter(Boolean),
      onMount: function (root) {
        var sel = root.querySelector('[name=studentId]');
        var current = st;

        function showQuick() {
          var q = root.querySelector('[data-quick]');
          var box = q.closest('.field') || q.parentElement;
          box.style.display = q.innerHTML ? '' : 'none';
        }
        showQuick();

        function sync() {
          var code = current ? curFor(current.id) : 'UAH';
          root.querySelector('[data-cur-tag]').textContent = U.symbol(code) + ' ' + code;
          root.querySelector('[data-quick]').innerHTML = quickHtml(current);
          showQuick();
          var bal = root.querySelector('[data-balance]');
          if (bal && current) {
            var b = S.balance(current.id);
            bal.textContent = U.money(b, S.curOf(current.id));
            bal.style.color = b < 0 ? 'var(--red)' : 'var(--green)';
          }
        }

        if (sel) sel.addEventListener('change', function () {
          current = S.get('students', sel.value);
          sync();
        });

        U.onClick(root, '[data-pack]', function (el) {
          var n = +el.dataset.pack;
          root.querySelector('[name=amount]').value = n * (current ? current.price : 500);
          root.querySelector('[name=note]').value = 'Пакет ' + U.pl(n, 'урок', 'уроки', 'уроків');
        });
      }
    });
  };

  /* ============================================================
     Нотатка
     ============================================================ */

  F.note = function (id, preset) {
    preset = preset || {};
    var n = id ? S.get('notes', id) : null;
    var isNew = !n;
    var data = n || { studentId: preset.studentId, date: U.ymd(new Date()), text: '' };

    C.modal({
      title: isNew ? 'Нова нотатка' : 'Нотатка',
      body:
        C.field('Дата', C.input('date', data.date, 'type="date"')) +
        C.field('Текст', C.textarea('text', data.text,
          'placeholder="Спостереження, домовленості з батьками, що працює а що ні" style="min-height:140px"')),
      buttons: [
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', onClick: function () {
          S.remove('notes', id); U.toast('Нотатку видалено'); refresh();
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.text) { U.toast('Нотатка порожня', 'err'); return false; }
            if (isNew) { v.studentId = data.studentId; S.add('notes', v); }
            else S.update('notes', id, v);
            refresh();
          } }
      ].filter(Boolean)
    });
  };

  /* ============================================================
     Матеріал
     ============================================================ */

  function fileSize(n) {
    if (!n) return '';
    return n < 1024 ? n + ' Б'
         : n < 1048576 ? Math.round(n / 1024) + ' КБ'
         : (n / 1048576).toFixed(1) + ' МБ';
  }

  /* Власної стелі тут немає (було 200 МБ — і підручник на 250 не додавався):
     скільки влізе, вирішує саме місце (putFile). Файл лягає на диск, у
     памʼять цілим не береться; переглядач теж читає його шматками. Не
     влізе — файл буде названо. */

  /* Чи місце файлів — лише тека на компʼютері (matfolder.js): так у Chrome
     на компʼютері. Сховище браузера 04.12 книжки втратило, а гігабайтні ще
     й валили сторінку. Воно лишається там, де теки не буває: інші браузери
     доступу до тек не дають, а з телефона файл їде на сервер. */
  function folderOnly() {
    return !!window.MatFolder && MatFolder.supported() && !C.handheld();
  }

  var NOT_IN_FOLDER = 'у теку на компʼютері він не ліг';

  /* Покласти файл під ключем — в одне місце, не в обидва: книжка на гігабайт
     двічі — забагато. Не ліг у теку, де лише їй і місце, — помилка.
     → true — у теці, false — у сховищі браузера. */
  function putFile(key, folder, f, opts) {
    var MF = window.MatFolder;
    return (MF ? MF.save(key, folder, f, opts) : Promise.resolve(null)).then(function (onDisk) {
      if (onDisk) return true;
      if (folderOnly()) throw new Error(NOT_IN_FOLDER);
      return window.ImgStore.put(key, f).then(function () { return false; });
    });
  }

  /** Один файл із цього пристрою: {key,name,size,type}. */
  function keepFile(f, folder) {
    var key = 'file_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return putFile(key, folder, f).then(function () {
      return { key: key, name: f.name, size: f.size, type: f.type };
    });
  }

  /** Тека на компʼютері для файлів учня: його імʼя; без учня — «Бібліотека». */
  function folderOf(studentId) {
    var st = studentId && S.get('students', studentId);
    return st ? st.name : '';
  }

  /* Chrome питає дозвіл після кожного перезапуску, поки не вибрати цього
     варіанта. Доти копії картинок і щоденна база чекають (12.12.26 виявилось,
     що останню записано 09.12). Напис — з українського Chrome 158. */
  F.ALLOW_ALWAYS = 'Щоб Chrome більше не питав, виберіть у його вікні «Дозволити під час кожного відвідування».';

  /* Що сказати про теку, якою ще не можна користуватися, — за її станом
     (MatFolder.state): рядком біля додавання (note) і вікном перед ним. */
  var FOLDER_ASK = {
    none: { button: 'Вибрати теку',
      note: 'Файли учнів можна тримати в теці на компʼютері — для кожного учня своя.',
      title: 'Виберіть теку для файлів учнів',
      text: 'Файли кожного учня лежать у ній окремою текою. Якщо вона вже була — виберіть ту саму, навіть коли ' +
        'її перенесли; якщо ні — скажімо, «Вектор» у Документах.' },
    prompt: { button: 'Дозволити',
      note: 'Тека з файлами учнів чекає дозволу. ' + F.ALLOW_ALWAYS,
      title: 'Тека з файлами учнів чекає дозволу',
      text: 'Так буває після перезапуску Chrome. Дозвольте — і файли ляжуть туди. ' + F.ALLOW_ALWAYS }
  };

  /* Тека чекає дозволу (так після перезапуску Chrome) чи її немає (не
     вибрали, перенесли) — перед додаванням вікно з однією кнопкою: про теку
     Chrome питає лише з дотику людини, а вибір файлів ним не є. true — є
     куди класти. Вікно закрили — false; Chrome теку не дозволив — вікно
     лишається. */
  function folderReady() {
    if (!folderOnly()) return Promise.resolve(true);
    return MatFolder.state().then(function (st) {
      if (st === 'granted') return true;
      var ask = FOLDER_ASK[st];
      return new Promise(function (resolve) {
        C.modal({
          title: ask.title,
          body: '<p class="small" style="margin:0 0 12px">' + ask.text + '</p>',
          buttons: [
            { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
            { label: ask.button, kind: 'btn--primary', icon: 'folder', act: 'folder', close: false,
              onClick: function (root, close) {
                F.connectFolder().then(function (ok) { if (ok) { resolve(true); close(); } });
              } }
          ],
          onClose: function () { resolve(false); }
        });
      });
    });
  }

  /* Чому файл не додався — коли причина щось каже людині (решта — в консолі). */
  function whyNot(e) {
    var said = (e && (e.name + e.message)) || '';
    return /quota/i.test(said) ? ' (на диску не вистачає місця)'
      : said.indexOf(NOT_IN_FOLDER) >= 0 ? ' (' + NOT_IN_FOLDER + ')' : '';
  }

  /** Вибрані файли — через take(файл); те, що вдалося. Нема куди класти — нічого. */
  function eachFile(picked, take) {
    if (!window.ImgStore || !window.ImgStore.available()) {
      U.toast('Браузер не дає зберігати файли', 'err');
      return Promise.resolve([]);
    }
    return folderReady().then(function (ready) { return ready ? oneByOne(picked, take) : []; });
  }

  /* По одному, і кожен сам за себе: невдалий не забирає з собою решту, а
     названий поіменно — мовчки втрачати файли не можна. Повертає те, що
     вдалося. */
  function oneByOne(picked, take) {
    var out = [], bad = [];
    return picked.reduce(function (chain, f) {
      return chain.then(function () { return take(f); }).then(
        function (r) { out.push(r); },
        function (e) {
          bad.push('«' + f.name + '»' + whyNot(e));
          console.warn('Файл не додався:', f.name, e && e.message);
        });
    }, Promise.resolve()).then(function () {
      if (bad.length) U.toast('Не вдалося додати ' + bad.join(', '), 'err');
      return out;
    });
  }

  /* Шматками: книжка на сто мегабайтів цілою в памʼять не береться. */
  function sameBytes(a, b) {
    var STEP = 4 * 1048576;
    function from(at) {
      if (at >= a.size) return Promise.resolve(true);
      return Promise.all([a.slice(at, at + STEP).arrayBuffer(), b.slice(at, at + STEP).arrayBuffer()])
        .then(function (r) {
          var x = new Uint8Array(r[0]), y = new Uint8Array(r[1]);
          for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
          return from(at + STEP);
        });
    }
    return a.size === b.size ? from(0) : Promise.resolve(false);
  }

  /** Матеріал бібліотеки, де цей файл уже лежить, — або null. Імʼя й розмір
      лише відбирають кандидатів, вирішує вміст. */
  function materialWithFile(f, folder) {
    var IS = window.ImgStore, maybe = [];
    S.db().materials.forEach(function (m) {
      (m.files || []).forEach(function (x) {
        if (x.name === f.name && x.size === f.size) maybe.push({ m: m, key: x.key });
      });
    });
    return maybe.reduce(function (chain, c) {
      return chain.then(function (found) {
        if (found) return found;
        // лише копія з цього пристрою: тягнути книжку з сервера, щоб порівняти, — ні
        return (IS.getLocal || IS.get).call(IS, c.key).then(function (blob) {
          if (blob) return sameBytes(blob, f).then(function (eq) { return eq ? c.m : null; });
          // «лише на компʼютері», а тут його немає (стерли дані сайту, інший компʼютер) — повертаємо на місце;
          // старий шлях ключа в теці веде в нікуди — на нову копію
          if (!c.m.local) return null;
          return putFile(c.key, folder, f, { remap: true }).then(function () { return c.m; });
        });
      });
    }, Promise.resolve(null));
  }

  /* Рядок «тека на компʼютері» біля додавання файлів. Видно лише тоді,
     коли від репетитора щось треба: вибрати теку (раз) чи дозволити
     знову (після перезапуску браузера, якщо Chrome не запамʼятав).
     Готово — рядка немає. Місце — '<div data-mat-folder hidden></div>'. */
  F.folderNoteHtml = function () { return '<div class="mat-folder" data-mat-folder hidden></div>'; };

  F.fillFolderNotes = function (root) {
    var MF = window.MatFolder;
    var els = (root || document).querySelectorAll('[data-mat-folder]');
    if (!MF || !els.length) return;
    MF.state().then(function (st) {
      var ask = FOLDER_ASK[st];
      var html = ask ? '<span>' + ask.note + '</span>' +
        '<button type="button" class="btn btn--soft btn--sm" data-act="mat-folder">' + icon('folder', 15) + ask.button + '</button>' : '';
      Array.prototype.forEach.call(els, function (el) { el.innerHTML = html; el.hidden = !html; });
    });
  };

  /** Матеріал, у якому лежить файл із цим ключем. */
  function materialOfKey(key) {
    return S.db().materials.filter(function (m) {
      return (m.files || []).some(function (x) { return x.key === key; });
    })[0] || null;
  }

  /**
   * Файл, якого тут немає, людина вказала сама — кладемо під тим самим
   * ключем у теку учня, за яким матеріал. Теки немає (не вибрали, чекає
   * дозволу, перенесли) — помилка (putFile).
   * Імʼя на диску — як у вказаного файлу. Старий шлях ключа вже нікуди не
   * веде (теку перейменували чи стерли) — ключ переходить на нову копію.
   * true — повернуто, тобто за ключем справді відкривається.
   */
  F.restoreFile = function (key, file) {
    var m = materialOfKey(key);
    var folder = m && (m.students || [])[0] ? folderOf(m.students[0]) : '';
    return putFile(key, folder, file, { remap: true }).then(function (onDisk) {
      return onDisk ? MatFolder.read(key) : true;
    }).then(function (f) {
      if (!f) throw new Error('з теки на компʼютері він не відкривається');
      return true;
    });
  };

  /**
   * З цих ключів — ті, яких на цьому компʼютері ніщо не відкриє: ні сховище
   * браузера, ні тека матеріалів, ні копія в «Картинках дошок» (diskcopy.js) —
   * ті самі місця й тим самим порядком, що й ImgStore.get, лише без сервера.
   * Файл у теці іншого розміру, ніж записано при додаванні, — не той файл.
   * null — сховище браузера недоступне. Одне місце для питання «чого
   * бракує», яке ставлять і «Чи все ціле», і «Знайти на компʼютері».
   */
  F.absentKeys = function (keys) {
    var IS = window.ImgStore, MF = window.MatFolder, DC = window.DiskCopy;
    if (!IS || !IS.available()) return Promise.resolve(null);
    var sizes = {};
    S.attachedFiles().forEach(function (f) { sizes[f.key] = f.size; });
    var places = [function () { return IS.keys(); }];      // кожне: ключі → ті з них, що там є
    if (MF) places.push(function (rest) { return MF.present(rest, sizes); });
    if (DC) places.push(function (rest) { return DC.present(rest, sizes); });
    return places.reduce(function (chain, place) {
      return chain.then(function (rest) {
        return rest.length ? place(rest).then(function (found) { return without(rest, found); }) : rest;
      });
    }, Promise.resolve(keys));
  };

  function without(keys, found) {
    var have = {};
    (found || []).forEach(function (k) { have[k] = 1; });
    return keys.filter(function (k) { return !have[k]; });
  }

  /**
   * «Знайти на компʼютері»: людина вибрала кілька файлів разом. Кожен, що
   * іменем і розміром до байта збігся з відсутнім вкладенням, лягає під його
   * старим ключем (F.restoreFile) — чужий файл з тим самим імʼям не
   * підміниться. По одному: книжки бувають на гігабайт.
   * → {back: [імена], unmatched: [імена], failed: [імена]}.
   */
  F.restoreFromPicked = function (picked, missingKeys) {
    var want = {};
    (missingKeys || []).forEach(function (k) { want[k] = 1; });
    var gone = S.attachedFiles().filter(function (f) { return want[f.key]; });
    var res = { back: [], unmatched: [], failed: [] };
    return (picked || []).reduce(function (chain, file) {
      var hits = gone.filter(function (f) { return f.name === file.name && f.size === file.size; });
      if (!hits.length) { res.unmatched.push(file.name); return chain; }
      return chain.then(function () {
        return hits.reduce(function (c, f) {
          return c.then(function () { return F.restoreFile(f.key, file); });
        }, Promise.resolve()).then(function () { res.back.push(file.name); },
          function () { res.failed.push(file.name); });
      });
    }, Promise.resolve()).then(function () { return res; });
  };

  /**
   * Що сказати після «Знайти на компʼютері» (app.js) — з того, що вернув
   * F.restoreFromPicked: що повернуто, що не збереглося, що не підійшло.
   * «Жоден … не з тих» — лише коли не підійшов жоден: файл, що збігся, але
   * не ліг, — це «Не вдалося зберегти», а не «не з тих».
   * → {text, kind} для U.toast.
   */
  F.restoreToast = function (r) {
    var said = [];
    if (r.back.length) said.push('Повернуто ' + U.pl(r.back.length, 'файл', 'файли', 'файлів'));
    if (r.failed.length) said.push('Не вдалося зберегти: ' + r.failed.join(', '));
    if (r.unmatched.length) {
      said.push(said.length
        ? 'Не підійшли: ' + r.unmatched.slice(0, 3).join(', ') + (r.unmatched.length > 3 ? ' та інші' : '')
        : 'Жоден із вибраних файлів не з тих, яких бракує');
    }
    return { text: said.join('. '), kind: r.back.length && !r.failed.length ? 'ok' : 'err' };
  };

  /* Вікно «Файлу немає на цьому компʼютері»: чого бракує — те й просить
     головна кнопка. Ключі — MatFolder.state() і «here»: файл уже на місці. */
  var LOST = 'Кабінет памʼятає матеріал, але сам файл браузер не втримав (з великими книжками так буває). ';
  var LOST_STEPS = {
    none: { label: 'Вибрати теку', icon: 'folder',
      say: LOST + 'Виберіть на компʼютері теку для файлів учнів: туди ляже копія, і далі він відкриватиметься звідти.' },
    prompt: { label: 'Дозволити', icon: 'folder',
      say: 'Тека з файлами учнів чекає дозволу. Якщо файл у ній — він одразу знайдеться. ' + F.ALLOW_ALWAYS },
    granted: { label: 'Вказати файл', icon: 'upload',
      say: LOST + 'Вкажіть його — копія ляже в теку на компʼютері, і далі він відкриватиметься звідти.' },
    // без доступу до тек (не Chrome) файл лягає назад у сховище браузера (F.restoreFile)
    unsupported: { label: 'Вказати файл', icon: 'upload',
      say: LOST + 'Вкажіть його на компʼютері — копія знову ляже в сховище браузера.' },
    here: { label: 'Відкрити', icon: 'eye', say: 'Файл на місці.' }
  };

  /**
   * Файлу немає ні тут, ні на сервері. Для «лише на компʼютері» на
   * компʼютері — не червоне повідомлення, а вікно, яке веде до файлу: тека
   * (коли її не вибрано чи вона чекає дозволу), тоді сам файл, тоді
   * reopen() — відкрити, вже новим дотиком: вкладку браузер відкриває лише
   * з нього. Раз показав книжку — далі вона відкривається з теки учня.
   */
  F.fileMissing = function (key, name, reopen) {
    var m = materialOfKey(key), MF = window.MatFolder;
    if (!m || !m.local || C.handheld()) { U.toast(S.fileMissing(key, name), 'err'); return; }
    (MF ? MF.state() : Promise.resolve('unsupported')).then(function (step) {
      function turn(root, close, next) {
        if (next === 'here' && !reopen) { close(); return; }
        step = next;
        root.querySelector('[data-mb="pick"]').innerHTML = icon(LOST_STEPS[step].icon, 16) + LOST_STEPS[step].label;
        root.querySelector('[data-lost-say]').textContent = LOST_STEPS[step].say;
      }
      C.modal({
        title: 'Файлу немає на цьому компʼютері',
        sub: name,
        body: '<p class="small" style="margin:0" data-lost-say>' + LOST_STEPS[step].say + '</p>',
        buttons: [
          { label: 'Закрити', kind: 'btn--ghost', act: 'cancel' },
          { label: LOST_STEPS[step].label, kind: 'btn--primary', icon: LOST_STEPS[step].icon, act: 'pick', close: false,
            onClick: function (root, close) {
              if (step === 'here') { close(); reopen(); return; }
              if (step === 'none' || step === 'prompt') {
                F.connectFolder().then(function (ok) {
                  // книжка могла весь цей час лежати в теці
                  return ok && window.ImgStore.get(key).then(function (f) { turn(root, close, f ? 'here' : 'granted'); });
                });
                return;
              }
              F.pickFiles(function (files) {
                if (!files[0]) return;
                F.restoreFile(key, files[0]).then(function () { turn(root, close, 'here'); }, function (e) {
                  U.toast('Не вдалося зберегти файл: ' + ((e && e.message) || e), 'err');
                });
              });
            } }
        ]
      });
    });
  };

  /** Дотик «Вибрати теку» / «Дозволити» — де б він не стався. */
  F.connectFolder = function () {
    var MF = window.MatFolder;
    if (!MF) return Promise.resolve(false);
    return MF.connect().then(function (ok) {
      if (ok && window.DiskCopy) DiskCopy.run();
      F.fillFolderNotes(document);
      return ok;
    });
  };

  /** Вибрати файли з пристрою. Передумали — done не викликається. */
  F.pickFiles = function (done) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.multiple = true;
    inp.addEventListener('change', function () { done(Array.prototype.slice.call(inp.files || [])); });
    inp.click();
  };

  var adding = Promise.resolve();      // додавання — по черзі: той самий файл двічі підряд — один матеріал

  /**
   * Файли з цього пристрою — одразу матеріалами учня (дошка → «Матеріали»,
   * картка учня): без форми, назва — з імені файлу. Повертає матеріали.
   *
   * Файл, що вже є в бібліотеці, вдруге не зберігаємо — закріплюємо той
   * матеріал, де він лежить. З компʼютера файл лишається на компʼютері
   * (m.local); з телефона їде на сервер, бо інакше на урок за компʼютером
   * він не потрапив би.
   */
  F.addFiles = function (picked, studentId) {
    adding = adding.then(function () {
      return eachFile(picked, function (f) {
        return materialWithFile(f, folderOf(studentId)).then(function (m) {
          if (m) {
            S.pinMaterial(m.id, studentId);
            // уже є в бібліотеці — копія ще й у теку цього учня
            var k = (m.files || []).filter(function (x) { return x.name === f.name && x.size === f.size; })[0];
            var MF = window.MatFolder;
            return (MF && k ? MF.save(k.key, folderOf(studentId), f) : Promise.resolve()).then(function () { return m; });
          }
          return keepFile(f, folderOf(studentId)).then(function (rec) { return S.addFileMaterial(rec, studentId, !C.handheld()); });
        });
      });
    });
    return adding;
  };

  function fileStripHtml() {
    return '<div class="file-strip" data-fstrip>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-file-add>' +
      icon('upload', 15) + 'Додати файл</button>' +
      '<input type="file" multiple hidden data-file-input>' +
      '</div>';
  }

  /**
   * Вкладення матеріалу. files — масив {key,name,size,type}, змінюється на місці.
   * Куди лягає сам файл — putFile.
   */
  function mountFileStrip(root, files, onAdd) {
    var strip = root.querySelector('[data-fstrip]');
    var input = root.querySelector('[data-file-input]');
    if (!strip || !input) return;

    function render() {
      U.$$('.file-row', strip).forEach(function (x) { x.remove(); });
      files.forEach(function (f) {
        var el = document.createElement('div');
        el.className = 'file-row';
        el.innerHTML = '<span class="file-row__i">' + icon('file', 16) + '</span>' +
          '<span class="file-row__n">' + U.esc(f.name || 'файл') + '</span>' +
          '<span class="small muted">' + fileSize(f.size) + '</span>' +
          '<button type="button" class="icon-btn spacer" data-fdel="' + U.esc(f.key) +
          '" title="Прибрати">' + icon('x', 15) + '</button>';
        strip.insertBefore(el, strip.querySelector('[data-file-add]'));
      });
    }

    strip.addEventListener('click', function (e) {
      var add = e.target.closest('[data-file-add]');
      if (add) { e.preventDefault(); input.click(); return; }
      var del = e.target.closest('[data-fdel]');
      if (del) {
        e.preventDefault();
        var k = del.dataset.fdel;
        for (var i = 0; i < files.length; i++) {
          if (files[i].key === k) { files.splice(i, 1); break; }
        }
        render();
      }
    });

    input.addEventListener('change', function () {
      var picked = Array.prototype.slice.call(input.files || []);
      input.value = '';
      if (!picked.length) return;
      eachFile(picked, keepFile).then(function (okFiles) {
        okFiles.forEach(function (f) { files.push(f); });
        render();
        if (onAdd && okFiles.length) onAdd(okFiles);
        if (okFiles.length) U.toast('Додано ' + U.pl(okFiles.length, 'файл', 'файли', 'файлів'), 'ok');
      });
    });

    render();
  }

  /* ============================================================
     Посилання
     ============================================================

     Матеріал має одне поле адреси, бо матеріал — це і є одне посилання.
     Справі ж їх потрібно кілька: розділ підручника, відео, обговорення на
     форумі. Тому тут окремий список, а не поле. */

  function linkStripHtml() {
    return '<div class="file-strip" data-lstrip>' +
      '<div class="row" style="gap:8px;width:100%">' +
        '<input class="input" data-link-url type="url" ' +
        'placeholder="https://… — вставте і натисніть «Додати»" style="flex:1">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-link-add>' +
        icon('plus', 15) + 'Додати</button>' +
      '</div>' +
      '</div>';
  }

  /** links — масив {url,title}, змінюється на місці. */
  function mountLinkStrip(root, links) {
    var strip = root.querySelector('[data-lstrip]');
    if (!strip) return;
    var input = strip.querySelector('[data-link-url]');
    var row = strip.querySelector('.row');

    function render() {
      U.$$('.file-row', strip).forEach(function (x) { x.remove(); });
      links.forEach(function (l, i) {
        var el = document.createElement('div');
        el.className = 'file-row';
        el.innerHTML = '<span class="file-row__i">' + icon('link', 16) + '</span>' +
          '<span class="file-row__n truncate">' + (l.title ? Frac.html(l.title) : U.esc(l.url)) + '</span>' +
          '<button type="button" class="icon-btn spacer" data-ldel="' + i +
          '" title="Прибрати">' + icon('x', 15) + '</button>';
        strip.insertBefore(el, row);
      });
    }

    function add() {
      var v = (input.value || '').trim();
      if (!v) return;
      // без схеми браузер вважає адресу відносною й посилання веде в нікуди
      if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
      links.push({ url: v, title: '' });
      input.value = '';
      render();
    }

    strip.addEventListener('click', function (e) {
      if (e.target.closest('[data-link-add]')) { e.preventDefault(); add(); return; }
      var del = e.target.closest('[data-ldel]');
      if (del) { e.preventDefault(); links.splice(Number(del.dataset.ldel), 1); render(); }
    });

    // Enter у полі адреси — те саме, що «Додати», а не «зберегти форму»
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); add(); }
    });

    render();
  }

  /* ============================================================
     Аркуш теорії
     ============================================================

     Правило — це трійка: назва, формула, приклад. Саме так теорію й
     згадують: «а як там степінь степеня… а, ось приклад». Тому редактор —
     не одне велике поле, а рядки, у кожному ці три речі, і поруч видно,
     як формула справді виглядатиме. */

  function rulesEditorHtml(en) {
    return '<div data-rules>' +
      '<div data-rows></div>' +
      '<button type="button" class="btn btn--ghost btn--sm mt-2" data-rule-add>' +
      icon('plus', 15) + (en ? 'Add block' : 'Додати правило') + '</button>' +
      '</div>';
  }

  // en — редактор відкрито зі сторінки англійських шпаргалок
  function mountRulesEditor(root, rules, en) {
    var box = root.querySelector('[data-rules]');
    if (!box) return;
    var rows = box.querySelector('[data-rows]');
    function t(uk, eng) { return en ? eng : uk; }

    function preview(el, r) {
      var p = el.querySelector('[data-prev]');
      var k = r.kind || 'rule';

      if (k === 'plot') {
        var svg = window.MathFmt ? MathFmt.plot((r.formula || '').trim()) : '';
        p.innerHTML = svg || '<span class="muted small">' + t('назва схеми: ', 'graph name: ') +
          (window.MathFmt ? MathFmt.plots().join(', ') : '') + '</span>';
        return;
      }
      if (k === 'text' || k === 'warn' || k === 'item' || k === 'info') {
        p.innerHTML = r.note
          ? Frac.html(r.note)
          : '<span class="muted small">' + t('текст', 'text') + '</span>';
        return;
      }

      var f = window.MathFmt ? MathFmt.render(r.formula) : '';
      var ex = window.MathFmt ? MathFmt.render(r.example) : '';
      p.innerHTML = (f || '<span class="muted small">' + t('формула', 'formula') + '</span>') +
        (ex ? '<span class="muted" style="margin:0 8px">' + (k === 'pair' ? '→' : '·') + '</span>' + ex : '');
    }

    /* Види блоків. Один аркуш складається з різних речей: правило з
       формулою, попередження, пункт списку, рядок таблиці похідних. Якби
       все було «правилом», довелося б підробляти одне під інше. */
    var KINDS = [
      { value: 'rule', label: t('Правило', 'Rule') },
      { value: 'text', label: t('Текст', 'Text') },
      { value: 'warn', label: t('Увага', 'Warning') },
      { value: 'info', label: t('Довідка', 'Note') },
      { value: 'item', label: t('Пункт списку', 'List item') },
      { value: 'pair', label: t('Рядок таблиці', 'Table row') },
      { value: 'plot', label: t('Схема графіка', 'Graph sketch') }
    ];

    function row(r, i) {
      var el = document.createElement('div');
      el.className = 'rule-edit';
      el.innerHTML =
        '<div class="row" style="gap:8px;align-items:center">' +
          '<input class="input" data-k="group" placeholder="' + t('Розділ (спільна шапка)', 'Section (shared heading)') +
            '" value="' + U.esc(r.group || '') + '" style="flex:1.2">' +
          C.select('kind', r.kind || 'rule', KINDS, 'data-k="kind" style="flex:0 0 132px"') +
          '<button type="button" class="icon-btn" data-rule-up title="' + t('Вище', 'Move up') + '">' +
            icon('chevronL', 15) + '</button>' +
          '<button type="button" class="icon-btn" data-rule-del title="' + t('Прибрати', 'Remove') + '">' +
            icon('x', 15) + '</button>' +
        '</div>' +
        '<input class="input mt-2" data-k="title" placeholder="' +
          t('Підпис блока — необовʼязково', 'Block caption — optional') + '" value="' +
          U.esc(r.title || '') + '">' +
        '<div class="row" style="gap:8px;margin-top:7px">' +
          '<input class="input" data-k="formula" placeholder="a^m · a^n = a^{m+n}" value="' +
            U.esc(r.formula || '') + '" style="flex:1">' +
          '<input class="input" data-k="example" placeholder="5^2 · 5 = 125" value="' +
            U.esc(r.example || '') + '" style="flex:1">' +
        '</div>' +
        '<input class="input mt-2" data-k="note" placeholder="' +
          t('Пояснення словами — воно ж текст попередження', 'Explanation in words — also the warning text') + '" value="' +
          U.esc(r.note || '') + '">' +
        '<div class="rule-edit__p" data-prev></div>';

      U.$$('[data-k]', el).forEach(function (inp) {
        var ev = inp.tagName === 'SELECT' ? 'change' : 'input';
        inp.addEventListener(ev, function () {
          r[inp.dataset.k] = inp.value;
          preview(el, r);
        });
      });
      el.querySelector('[data-rule-del]').addEventListener('click', function (e) {
        e.preventDefault(); rules.splice(i, 1); render();
      });
      el.querySelector('[data-rule-up]').addEventListener('click', function (e) {
        e.preventDefault();
        if (!i) return;
        var t = rules[i - 1]; rules[i - 1] = rules[i]; rules[i] = t; render();
      });

      preview(el, r);
      return el;
    }

    function render() {
      rows.innerHTML = '';
      rules.forEach(function (r, i) { rows.appendChild(row(r, i)); });
    }

    box.querySelector('[data-rule-add]').addEventListener('click', function (e) {
      e.preventDefault();
      var prev = rules[rules.length - 1];
      rules.push({ group: (prev && prev.group) || '', kind: 'rule',
                   title: '', formula: '', example: '', note: '' });
      render();
      var last = rows.lastChild;
      if (last) last.querySelector('input').focus();
    });

    render();
  }

  /* ============================================================
     Готовий довідник
     ============================================================

     Порожня форма з проханням «додайте перше правило» найгірше пояснює,
     навіщо ця річ. Тому теорія заводиться одразу цілим довідником — теми,
     розділи, формули, приклади. Далі його правлять під себе.

     Двічі не заводимо: якщо аркуш із такою назвою вже є, пропускаємо. Так
     кнопку можна натиснути ще раз після оновлення довідника й не
     отримати двадцять дублів. */

  /* Шпаргалки англомовні, і все, що з ними відбувається, — теж англійською:
     ці дії запускаються лише зі сторінки шпаргалок. */
  function plEn(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  F.importSheets = function () {
    var data = window.SHEETS_DATA || [];
    if (!data.length) { U.toast('The cheat sheets did not load', 'err'); return; }

    var have = {};
    S.db().materials.forEach(function (m) {
      if (m.type === 'theory' && m.title) have[m.title.toLowerCase()] = 1;
    });

    var added = 0, first = null;
    data.forEach(function (sh) {
      if (have[(sh.title || '').toLowerCase()]) return;
      var m = S.add('materials', {
        title: sh.title, type: 'theory', topic: sh.topic || 'Загальне',
        note: '', url: '', files: [],
        rules: sh.rules.map(function (x) {
          return { group: x.group || '', kind: x.kind || 'rule', title: x.title || '',
                   formula: x.formula || '', example: x.example || '', note: x.note || '' };
        })
      });
      if (!first) first = m.id;
      added++;
    });

    if (!added) { U.toast('All topics are already here', 'ok'); return; }
    U.toast('Added ' + plEn(added, 'topic', 'topics') + ' — edit them as you like', 'ok');
    /* Відкриваємо саме додане, а не перше в списку: людина натиснула
       «Додати», і показати їй треба те, що з'явилося. */
    if (first) { go('#/sheet/' + first); }
    if (window.App && App.render) App.render();
  };

  /** Взяти зміст теми з готового довідника. */
  function freshFor(title) {
    var k = String(title || '').toLowerCase().trim();
    var out = null;
    (window.SHEETS_DATA || []).forEach(function (sh) {
      if ((sh.title || '').toLowerCase().trim() === k) out = sh;
    });
    return out;
  }

  function applyFresh(m, sh) {
    S.update('materials', m.id, {
      topic: sh.topic || m.topic,
      rules: sh.rules.map(function (x) {
        return { group: x.group || '', kind: x.kind || 'rule', title: x.title || '',
                 formula: x.formula || '', example: x.example || '', note: x.note || '' };
      })
    });
  }

  /**
   * Оновити одну тему.
   *
   * Питаємо обовʼязково: зміст заміниться цілком, і якщо тему правили під
   * себе, ті правки зникнуть. Тихо перезаписувати чуже не можна навіть тоді,
   * коли нове очевидно повніше.
   */
  F.refreshSheet = function (id) {
    var m = S.get('materials', id);
    if (!m) return;
    var sh = freshFor(m.title);
    if (!sh) { U.toast('This topic is not in the built-in cheat sheets', 'err'); return; }

    C.confirm('Update “' + m.title + '”?',
      'The topic will be replaced with the built-in version: ' +
      plEn(sh.rules.length, 'block', 'blocks') + ' instead of ' + (m.rules || []).length +
      '. If you edited this topic yourself, your edits will be lost.',
      function () {
        applyFresh(m, sh);
        U.toast('Topic updated', 'ok');
        if (window.App && App.render) App.render();
      },
      'Update', 'Cancel');
  };

  /** Те саме для всіх тем, що відстали. */
  F.refreshAllSheets = function () {
    var list = S.db().materials.filter(function (m) {
      if (m.type !== 'theory') return false;
      var sh = freshFor(m.title);
      return sh && sh.rules.length > (m.rules || []).length;
    });
    if (!list.length) { U.toast('Everything is up to date', 'ok'); return; }

    C.confirm('Update ' + plEn(list.length, 'topic', 'topics') + '?',
      'These topics will be replaced with the built-in versions. If you edited them yourself, your edits will be lost.',
      function () {
        list.forEach(function (m) { applyFresh(m, freshFor(m.title)); });
        U.toast('Updated ' + plEn(list.length, 'topic', 'topics'), 'ok');
        if (window.App && App.render) App.render();
      },
      'Update', 'Cancel');
  };

  /** opts.topic — категорія нового матеріалу («+ Додати» в самій категорії). */
  F.material = function (id, opts) {
    var m = id ? S.get('materials', id) : null;
    var isNew = !m;
    var data = m || { title: '', type: 'link', url: '', topic: (opts && opts.topic) || 'Загальне', note: '', files: [] };
    var files = (data.files || []).slice();
    var rules = (data.rules || []).map(function (r) {
      return { group: r.group || '', kind: r.kind || 'rule', title: r.title,
               formula: r.formula, example: r.example, note: r.note };
    });

    // категорію вибирають із наявних; остання в списку — назвати нову
    var topics = S.matTopics();
    var topic = data.topic || 'Загальне';
    if (topics.indexOf(topic) < 0) topics.push(topic);

    /* Зі сторінки англійських шпаргалок — і форма англійською. Там правлять
       лише зміст аркуша: тип, підтема й посилання лишаються як були
       (підтема — українська категорія «Матеріалів», їй тут не місце). */
    var en = /^#\/sheet(\/|\?|$)/.test(location.hash) && data.type === 'theory';
    if (en) {
      C.modal({
        title: isNew ? 'New topic' : 'Edit topic',
        body:
          C.field('Title', C.input('title', data.title, 'placeholder="e.g. Logarithms"')) +
          '<input type="hidden" name="type" value="theory">' +
          '<input type="hidden" name="topic" value="' + U.esc(data.topic || 'Загальне') + '">' +
          '<input type="hidden" name="url" value="' + U.esc(data.url || '') + '">' +
          C.field('Blocks', rulesEditorHtml(true),
            'Formulas are typed as text: a^2, a^{m+n}, \\frac{a}{b}, \\sqrt[3]{8}, \\cdot, \\le. ' +
            'The preview under each block shows how it will look.') +
          C.field('Note', C.textarea('note', data.note, 'placeholder="Shown above the topic"')),
        buttons: [
          !isNew ? { label: 'Delete topic', kind: 'btn--danger', act: 'del', onClick: function () {
            S.remove('materials', id); S.gcImages(); U.toast('Topic deleted');
            go('#/sheet');
            refresh();
          } } : null,
          { label: 'Cancel', kind: 'btn--ghost', act: 'cancel' },
          { label: 'Save', kind: 'btn--primary', act: 'save', icon: 'check',
            onClick: function (root) {
              var v = C.readForm(root);
              if (!v.title) { U.toast('Enter a title', 'err'); return false; }
              v.files = files.slice();
              v.rules = rules.filter(function (r) {
                return (r.title || '').trim() || (r.formula || '').trim() || (r.note || '').trim();
              });
              if (isNew) S.add('materials', v); else S.update('materials', id, v);
              S.gcImages();
              refresh();
            } }
        ].filter(Boolean),
        onMount: function (root) { mountRulesEditor(root, rules, true); }
      });
      return;
    }

    C.modal({
      title: isNew ? 'Новий матеріал' : 'Матеріал',
      body:
        /* «Назва» — що це за матеріал; «Категорія» — куди він ляже в
           «Матеріалах» (групи на тій сторінці). Категорія була полем для
           тексту з підказками, а ті показували лише збіги з уже вписаним:
           у полі «Загальне» — і в списку саме «Загальне». */
        C.field('Назва', C.input('title', data.title, 'placeholder="Напр. Картки «Логарифми», рівні A/B/C"'),
          'Як цей матеріал підписаний у списку') +
        '<div class="field-row">' +
          C.field('Тип', C.select('type', data.type, [
            { value: 'link', label: 'Посилання' },
            { value: 'file', label: 'Файл / роздруківка' },
            { value: 'note', label: 'Методична нотатка' },
            { value: 'theory', label: 'Аркуш теорії' }
          ], 'data-mtype')) +
          C.field('Категорія', C.select('topic', topic, topics.concat({ value: '', label: 'Нова категорія…' })),
            'Група в «Матеріалах», куди він ляже') +
        '</div>' +
        '<div data-new-topic hidden>' +
          C.field('Назва нової категорії', C.input('_newTopic', '', 'list="mat-topics" placeholder="Напр. Тригонометрія"') +
            '<datalist id="mat-topics">' +
            S.TOPICS.filter(function (t) { return topics.indexOf(t) < 0; })
              .map(function (t) { return '<option value="' + U.esc(t) + '">'; }).join('') +
            '</datalist>') +
        '</div>' +
        '<div data-theory hidden>' +
          C.field('Правила', rulesEditorHtml(),
            'Формули пишуться текстом: a^2, a^{m+n}, \\frac{a}{b}, \\sqrt[3]{8}, ' +
            '\\cdot, \\le. Під кожним блоком одразу видно, як воно виглядатиме.') +
        '</div>' +
        C.field('Файли', fileStripHtml(),
          'PDF, документи, картинки, відео — усе, що роздаєте учням. Файли лежать у теці на компʼютері, ' +
          'а не на сервері. Учневі, якому відкриєте за посиланням, піде копія — якщо файл до 50 МБ.') +
        C.field('Посилання', C.input('url', data.url, 'placeholder="https://…"')) +
        C.field('Опис', C.textarea('note', data.note, 'placeholder="Коли і кому давати, на що звертати увагу"')),
      buttons: [
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', onClick: function () {
          S.remove('materials', id); S.gcImages(); U.toast('Матеріал видалено'); refresh();
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.title) { U.toast('Вкажіть назву', 'err'); return false; }
            if (!v.topic && !v._newTopic) { U.toast('Вкажіть назву категорії', 'err'); return false; }
            v.topic = v.topic || S.matTopic(v._newTopic);
            delete v._newTopic;
            v.files = files.slice();
            // порожні правила не зберігаємо: людина додала рядок і передумала
            v.rules = rules.filter(function (r) {
              return (r.title || '').trim() || (r.formula || '').trim() || (r.note || '').trim();
            });
            if (isNew) S.add('materials', v); else S.update('materials', id, v);
            S.gcImages();
            if (window.DiskCopy) DiskCopy.booksHome();      // файл уже в теці — на сервер не піде
            refresh();
          } }
      ].filter(Boolean),
      onMount: function (root) {
        mountRulesEditor(root, rules);

        /* Правила показуємо лише для аркуша: у посиланні чи файлі вони
           тільки б заважали. */
        var sel = root.querySelector('[data-mtype]');
        var box = root.querySelector('[data-theory]');
        function sync() { box.hidden = sel.value !== 'theory'; }
        sel.addEventListener('change', sync);
        sync();

        var cat = root.querySelector('[name="topic"]');
        cat.addEventListener('change', function () {
          var fresh = root.querySelector('[data-new-topic]');
          fresh.hidden = !!cat.value;
          if (!fresh.hidden) fresh.querySelector('input').focus();
        });

        /* Файл вибрано, а назви й типу ще не вписано — беремо з файлу. */
        mountFileStrip(root, files, function (added) {
          if (!isNew) return;
          var title = root.querySelector('[name="title"]');
          if (!title.value.trim()) title.value = S.fileTitle(added[0].name);
          if (sel.value === 'link' && !root.querySelector('[name="url"]').value.trim()) { sel.value = 'file'; sync(); }
        });
      }
    });
  };

  /* ============================================================
     Згенерувати уроки на тиждень за постійним розкладом
     ============================================================ */

  /* ============================================================
     Моя справа
     ============================================================ */

  F.deskItem = function (id) {
    var d = id ? S.get('desk', id) : null;
    var isNew = !d;
    var data = d || { title: '', note: '', tag: '', status: 'open' };

    /* Копії, а не самі масиви: поки не натиснуто «Зберегти», у базі не має
       змінитися нічого. Інакше «Скасувати» скасовувало б лише текст. */
    var links = ((data.links || [])).map(function (l) { return { url: l.url, title: l.title || '' }; });
    var files = ((data.files || [])).map(function (x) {
      return { key: x.key, name: x.name, size: x.size, type: x.type };
    });

    // теми, які вже вживалися — щоб не вигадувати назву щоразу
    var tags = [];
    S.deskItems().forEach(function (x) { if (x.tag && tags.indexOf(x.tag) < 0) tags.push(x.tag); });

    C.modal({
      title: isNew ? 'Нова справа' : 'Моя справа',
      sub: isNew ? 'те, у чому хочеться розібратися' : '',
      body:
        C.field('Про що', C.input('title', data.title,
          'placeholder="Напр. Означення границі через епсилон-дельта"')) +
        '<div class="field-row">' +
          C.field('Тема', C.input('tag', data.tag,
            'list="desk-tags" placeholder="необов’язково"') +
            '<datalist id="desk-tags">' +
            tags.concat(S.TOPICS).filter(function (t, i, a) { return a.indexOf(t) === i; })
              .map(function (t) { return '<option value="' + U.esc(t) + '">'; }).join('') +
            '</datalist>') +
          C.field('Стан', C.select('status', data.status,
            Object.keys(S.DESK_STATUS).map(function (k) {
              return { value: k, label: S.DESK_STATUS[k].label };
            }))) +
        '</div>' +
        C.field('Нотатка', C.textarea('note', data.note,
          'placeholder="Що саме незрозуміло, де застряг, що вже пробував"')) +
        C.field('Посилання', linkStripHtml()) +
        C.field('Файли', fileStripHtml()),
      onMount: function (root) {
        mountLinkStrip(root, links);
        mountFileStrip(root, files);
      },
      buttons: [
        !isNew ? { label: 'Видалити', kind: 'btn--danger', act: 'del', close: true, onClick: function () {
          C.confirm('Видалити справу?',
            'Разом з нею зникне її дошка з усіма записами. Дію не можна скасувати.',
            function () {
              S.removeDeskItem(id);
              U.toast('Справу видалено');
              go('#/desk');
              refresh();
            });
        } } : null,
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: isNew ? 'Створити' : 'Зберегти', kind: 'btn--primary', act: 'save', icon: 'check',
          onClick: function (root) {
            var v = C.readForm(root);
            if (!v.title) { U.toast('Впишіть, про що справа', 'err'); return false; }
            v.links = links;
            v.files = files;
            if (isNew) {
              var made = S.addDeskItem(v);
              /* Одразу на дошку: справу створюють, щоб розбиратися, а не
                 щоб дивитися на неї в списку. */
              S.ensureBoard(made.id);
              U.toast('Створено — розбираймося', 'ok');
              go('#/board/' + made.id);
              return;
            }
            S.update('desk', id, v);
            refresh();
          } }
      ].filter(Boolean)
    });
  };

  /* ============================================================
     Вивантаження оплат
     ============================================================

     Таблиця для звіту чи податкової. CSV, бо його відкриє і Excel, і
     Google Таблиці, і будь-що інше — на відміну від нашого формату
     резервної копії, який зрозуміла б лише сама програма. */

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    // кома, лапки й переноси рядків мають бути екрановані, інакше стовпці поїдуть
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  F.exportPayments = function () {
    var today = U.today();
    var from = new Date(today.getFullYear(), today.getMonth(), 1);
    var to = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    C.modal({
      title: 'Вивантажити оплати',
      sub: 'таблиця для звіту — відкриється в Excel чи Google Таблицях',
      body:
        '<div class="field-row">' +
          C.field('З', C.input('from', U.ymd(from), 'type="date"')) +
          C.field('По', C.input('to', U.ymd(to), 'type="date"')) +
        '</div>' +
        '<div class="field__hint">Один рядок — одна оплата: дата, учень, сума, валюта, ' +
        'спосіб і примітка. Суми лишаються у своїй валюті, без переведення — ' +
        'щоб у звіті стояли ті самі числа, які ви отримали.</div>',
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Зберегти файл', kind: 'btn--primary', act: 'go', icon: 'download',
          onClick: function (root) {
            var v = C.readForm(root);
            var a1 = U.toDate(v.from), b1 = U.toDate(v.to);
            if (!v.from || !v.to || a1 > b1) { U.toast('Перевірте дати', 'err'); return false; }

            var rows = U.sortBy(S.paymentsBetween(a1, b1), function (p) { return p.date; });
            if (!rows.length) { U.toast('За цей проміжок оплат немає', 'err'); return false; }

            var head = ['Дата', 'Учень', 'Сума', 'Валюта', 'Спосіб', 'Примітка'];
            var body = rows.map(function (p) {
              var st = S.get('students', p.studentId);
              return [
                p.date.slice(0, 10),
                st ? st.name : 'Видалений учень',
                // кома як десятковий роздільник — так очікує українська локаль Excel
                String(p.amount == null ? '' : p.amount).replace('.', ','),
                S.paymentCur(p),
                p.method || '',
                p.note || ''
              ].map(csvCell).join(';');
            });

            /* BOM на початку: без нього Excel читає файл у своєму кодуванні
               й українські імена перетворюються на кракозябри. */
            var csv = '﻿' + [head.map(csvCell).join(';')].concat(body).join('\r\n');
            var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'oplaty-' + v.from + '_' + v.to + '.csv';
            document.body.appendChild(a);
            a.click();
            setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
            U.toast('Вивантажено ' + U.pl(rows.length, 'оплату', 'оплати', 'оплат'), 'ok');
          } }
      ]
    });
  };

  F.generateWeek = function () {
    var monday = U.startOfWeek(U.addDays(new Date(), 7));
    var body =
      C.field('Починаючи з', C.input('from', U.ymd(monday), 'type="date"')) +
      /* Раніше тут був вибір із чотирьох тижнів, і це змушувало повертатися
         до вікна щомісяця. Поле вільне: скільки треба, стільки й наперед. */
      C.field('На скільки тижнів вперед',
        C.input('weeks', 4, 'type="number" min="1" max="104" step="1" inputmode="numeric" list="weeks-list"') +
        '<datalist id="weeks-list">' +
        [1, 2, 4, 8, 12, 26, 52].map(function (w) { return '<option value="' + w + '">'; }).join('') +
        '</datalist>',
        'Хоч на рік наперед — 52. Уроки можна буде переносити й скасовувати як завжди.') +
      '<div class="field__hint">Уроки створяться для всіх учнів, у яких заповнений постійний розклад. Учні в архіві й вихідні дні пропускаються. Дублікати на ту саму дату й час теж.</div>';

    C.modal({
      title: 'Створити уроки за розкладом',
      body: body,
      buttons: [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'Створити', kind: 'btn--primary', act: 'go', icon: 'sparkles',
          onClick: function (root) {
            var v = C.readForm(root);
            var from = v.from ? U.toDate(v.from) : null;
            if (!from || isNaN(from.getTime())) { U.toast('Вкажіть дату', 'err'); return false; }
            var weeks = U.clamp(+v.weeks || 4, 1, 104);
            /* Спільним шляхом із постійним розкладом: уроки отримують позначку
               шаблону (інакше зміна розкладу їх не прибирала б і в учня
               стояли б і старі дні, і нові), минуле й звільнені місця
               пропускаються, дублікатів немає. Раніше тут був свій цикл, що
               ще й відкочував дату до понеділка — у минуле. */
            var today = U.today();
            if (from < today) from = today;
            var made = 0;
            S.students().forEach(function (st) {
              made += S.fillStudentTemplate(st.id, weeks * 7, from);
            });
            U.toast(made ? 'Створено ' + U.pl(made, 'урок', 'уроки', 'уроків') : 'Нових уроків не з\'явилося', made ? 'ok' : null);
            refresh();
          } }
      ]
    });
  };

  window.F = F;
})();
