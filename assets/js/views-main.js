/* Екрани: дашборд, учні, розклад, фінанси, матеріали, налаштування */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, icon = window.icon;
  var V = {};

  /* ============================================================
     Дашборд
     ============================================================ */

  /* ---------- Гроші на огляді ----------

     Огляд — про те, як ідуть справи, а справи в репетитора — це передусім
     гроші. Усе тут зведене в гривні за курсом дня самої оплати (минулі
     гроші не мають мінятися разом із сьогоднішнім курсом), а поруч —
     та сама сума в доларах, бо половина учнів платить у них. */

  function usdOf(uah) {
    var R = window.Rates;
    var rate = R && R.get('USD');
    return rate ? '≈' + U.money(Math.round(uah / rate), 'USD') : '';
  }

  /** Гривнева сума великим і долари поруч — однаково в усіх плитках. */
  function bothCur(uah) {
    var usd = usdOf(uah);
    return U.esc(U.money(Math.round(uah), 'UAH')) +
      (usd ? ' <span class="stat__alt">' + U.esc(usd) + '</span>' : '');
  }

  /** Скільки ще має надійти до кінця місяця за запланованими уроками. */
  function expectedRest(today, monthEnd) {
    var uah = 0, n = 0, partial = false;
    S.lessonsBetween(today, monthEnd).forEach(function (l) {
      if (l.status !== 'planned') return;
      var v = S.uahOf(l, l.price || 0, S.lessonCur(l));
      if (v == null) { partial = true; return; }
      uah += v;
      n++;
    });
    return { uah: uah, n: n, partial: partial };
  }

  /* Висота стовпчика — частка не всієї колонки, а місця під сам стовпчик:
     над ним число, під ним місяць. Від усієї колонки високі стовпчики не
     вміщались і стискались до однакової висоти. */
  function barH(pct) { return 'calc((100% - var(--chart-labels, 46px)) * ' + (pct / 100).toFixed(4) + ')'; }

  /** Дохід за півроку стовпчиками — той самий погляд, що й у фінансах. */
  function incomeBars(today) {
    var months = [];
    for (var i = 5; i >= 0; i--) {
      var ms = new Date(today.getFullYear(), today.getMonth() - i, 1);
      var me = new Date(today.getFullYear(), today.getMonth() - i + 1, 0);
      var sum = S.incomeUAHBetween(ms, me);
      months.push({ label: U.MONTHS_NOM[ms.getMonth()].slice(0, 3), value: sum.uah, cur: i === 0,
                    key: monthKey(ms), name: U.MONTHS_NOM[ms.getMonth()] });
    }
    var max = Math.max(1, Math.max.apply(null, months.map(function (m) { return m.value; })));
    // стовпчик натискається: хто скільки приніс того місяця (V.finMonth)
    return months.map(function (m) {
      var cap = m.value ? U.esc(Math.round(m.value).toLocaleString('uk-UA').replace(/[\u00A0\u202F ]/g, '\u00A0')) : '';
      return '<button type="button" class="chart__col chart__col--btn" data-act="fin-month" data-arg="' + m.key + '" ' +
        'title="' + U.esc(m.name) + ': хто скільки приніс">' +
        '<span class="chart__top">' + cap + '</span>' +
        '<span class="chart__bar" style="height:' + barH(Math.max(4, (m.value / max) * 100)) +
        (m.cur ? '' : ';background:linear-gradient(180deg,#9CC0FF,#6E9DFF)') + '"></span>' +
        '<span class="chart__cap"' + (m.cur ? ' style="color:var(--blue-600);font-weight:800"' : '') + '>' +
        m.label + '</span></button>';
    }).join('');
  }

  /** Хто приносить дохід цього місяця — кільце й імена. */
  function whoPaysCard(mStart, mEnd) {
    var by = {};
    S.paymentsBetween(mStart, mEnd).forEach(function (p) {
      var v = S.uahOf(p, p.amount, S.paymentCur(p));
      if (v == null) return;
      by[p.studentId] = (by[p.studentId] || 0) + v;
    });
    // сектори натискаються: учень → його місяць, «Інші» → увесь місяць по учнях
    var key = monthKey(mStart);
    var slices = Object.keys(by).map(function (id) {
      var st = S.get('students', id);
      return { label: st ? st.name : 'Видалений учень', value: by[id], act: 'fin-student', arg: id + '|' + key };
    });
    var total = slices.reduce(function (a, x) { return a + x.value; }, 0);
    var pie = C.donut(slices, { size: 168, fmt: function (v) { return U.money(Math.round(v), 'UAH'); },
      centerTop: U.money(Math.round(total), 'UAH'), center: 'за місяць',
      othersAct: 'fin-month', othersArg: key });
    if (!pie) return '';
    return '<div class="card">' +
      '<div class="card-head"><div><h2 class="card-title">Хто приносить дохід</h2>' +
      '<div class="card-sub">оплати цього місяця, у гривнях за курсом</div></div></div>' + pie + '</div>';
  }



  /* Телефон: найближчий урок першим на Огляді — хто, о котрій, за скільки,
     і одразу «Дошка» та «Приєднатися». У кишені шукають саме це; на
     компʼютері те саме видно в «Сьогодні» поруч, тож там картки немає (CSS). */
  function dashNext() {
    var now = new Date();
    var next = S.upcoming().filter(function (l) {
      var end = U.toDate(l.date).getTime() + (Number(l.duration) || 60) * 60000;
      return end > now.getTime();
    })[0];
    if (!next) return '';
    var st = S.get('students', next.studentId);
    var at = U.toDate(next.date);
    var mins = Math.round((at.getTime() - now.getTime()) / 60000);
    var when = mins <= 0 ? 'вже йде'
      : mins < 60 ? 'через ' + mins + ' хв'
      : U.isSameDay(at, now) ? 'сьогодні о ' + U.fmtTime(at)
      : U.fmtRelative(at) + ', ' + U.DAYS_FULL[at.getDay()].toLowerCase() + ' о ' + U.fmtTime(at);
    var meet = S.meetUrlFor(next.studentId);
    return '<div class="card dash-next">' +
      '<button class="dash-next__who" data-act="lesson-open" data-arg="' + next.id + '">' +
        C.avatar(st, 40) +
        '<span class="dash-next__t"><span class="dash-next__k">Наступний урок · ' + U.esc(when) + '</span>' +
        '<b>' + U.esc(st ? st.name : '—') + '</b>' +
        '<span class="small muted truncate">' + Frac.html(U.fmtTime(at) + ' · ' + (next.topic || 'тема не вказана')) +
        '</span></span>' +
      '</button>' +
      '<div class="dash-next__acts">' +
        '<button class="btn btn--soft" data-act="board-open" data-arg="' + next.id + '">' + icon('board', 16) + 'Дошка</button>' +
        (meet ? '<a class="btn btn--primary" href="' + U.esc(meet) + '" target="_blank" rel="noopener">' +
          icon('present', 16) + 'Приєднатися</a>' : '') +
      '</div>' +
    '</div>';
  }

  V.dashboard = function () {
    var db = S.db();
    var today = U.today();
    var h = new Date().getHours();
    var greet = h < 6 ? 'Доброї ночі' : h < 12 ? 'Доброго ранку' : h < 18 ? 'Доброго дня' : 'Доброго вечора';

    var todayLessons = S.lessonsOnDay(today);
    var monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    var monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    /* Валюти не складаємо — показуємо кожну окремо */
    var incomeMap = S.incomeMap(monthStart, monthEnd);
    var debtMap = S.debtMap();
    var hasDebt = U.mapSize(debtMap) > 0;

    /* --- Гроші місяця --- */
    var prevStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    var prevEnd = new Date(today.getFullYear(), today.getMonth(), 0);
    var incomeUah = S.incomeUAHBetween(monthStart, monthEnd);
    var earnedUah = 0;
    S.doneLessonsBetween(monthStart, monthEnd).forEach(function (l) {
      var v = S.uahOf(l, l.price || 0, S.lessonCur(l));
      if (v != null) earnedUah += v;
    });
    var doneCount = S.doneLessonsBetween(monthStart, monthEnd).length;
    var rest = expectedRest(today, monthEnd);
    var debtUah = S.debtors().reduce(function (a, d) {
      var v = toUah(d.debt, d.cur);
      return a + (v == null ? 0 : v);
    }, 0);

    /* --- Тижневий графік навантаження --- */
    var weekStart = U.startOfWeek(today);
    var days = [];
    for (var i = 0; i < 7; i++) {
      var d = U.addDays(weekStart, i);
      var ls = S.lessonsOnDay(d).filter(function (l) { return l.status !== 'cancelled'; });
      days.push({ date: d, count: ls.length });
    }
    var maxDay = Math.max(1, Math.max.apply(null, days.map(function (x) { return x.count; })));
    var chart = days.map(function (x) {
      var isToday = U.isSameDay(x.date, today);
      return '<div class="chart__col">' +
        '<div class="chart__top">' + (x.count || '') + '</div>' +
        '<div class="chart__bar" style="height:' + barH(Math.max(4, (x.count / maxDay) * 100)) +
        (isToday ? '' : ';background:linear-gradient(180deg,#9CC0FF,#6E9DFF)') + '"></div>' +
        '<div class="chart__cap"' + (isToday ? ' style="color:var(--blue-600);font-weight:800"' : '') + '>' +
        U.DAYS_SHORT[x.date.getDay()] + '</div></div>';
    }).join('');

    /* --- Уроки сьогодні --- */
    var todayHtml = todayLessons.length
      ? todayLessons.map(function (l) {
          var st = S.get('students', l.studentId);
          return '<button class="list__item list__item--btn" data-act="lesson-open" data-arg="' + l.id + '">' +
            C.avatar(st, 40) +
            '<div style="flex:1;min-width:0">' +
            '<div style="font-weight:700;font-size:14.5px">' + U.esc(st ? st.name : '—') + '</div>' +
            '<div class="small muted truncate" style="margin-top:2px">' +
            Frac.html(l.topic || 'Тема не вказана') + '</div></div>' +
            '<div style="text-align:right"><div style="font-weight:750;font-size:15px">' + U.fmtTime(l.date) + '</div>' +
            '<div style="margin-top:5px">' + C.lessonBadge(l.status) + '</div></div>' +
            '</button>';
        }).join('')
      : C.empty('calendar', 'Сьогодні уроків немає', 'Гарний день, щоб підготувати матеріали або підбити фінанси.');

    /* --- Найближчі уроки --- */
    // спершу відкинути сьогоднішні, потім обрізати: інакше при п'яти уроках сьогодні список порожній
    var upcoming = S.upcoming().filter(function (l) { return !U.isSameDay(l.date, today); }).slice(0, 5);
    var upHtml = upcoming.length
      ? upcoming.map(function (l) {
          var st = S.get('students', l.studentId);
          return '<button class="list__item list__item--btn" data-act="lesson-open" data-arg="' + l.id + '">' +
            '<div style="width:46px;text-align:center;flex:0 0 auto">' +
            '<div style="font-size:17px;font-weight:800;line-height:1">' + U.toDate(l.date).getDate() + '</div>' +
            '<div class="small muted" style="font-size:10.5px;text-transform:uppercase;font-weight:700">' +
            U.MONTHS_GEN[U.toDate(l.date).getMonth()].slice(0, 3) + '</div></div>' +
            C.avatar(st, 32) +
            '<div style="flex:1;min-width:0">' +
            '<div style="font-weight:650;font-size:14px">' + U.esc(st ? st.name : '—') + '</div>' +
            '<div class="small muted">' + U.DAYS_FULL[U.toDate(l.date).getDay()] + ', ' + U.fmtTime(l.date) + '</div>' +
            '</div>' + icon('chevronR', 16, 'style="color:var(--muted-2)"') + '</button>';
        }).join('')
      : C.empty('calendar', 'Далі порожньо', 'Створіть уроки на наступний тиждень одним натисканням.',
          '<button class="btn btn--soft" data-act="gen-week">' + icon('sparkles', 16) + 'Створити за розкладом</button>');

    return C.hero({
      title: greet + ', ' + (db.tutor.name ? U.vocative(db.tutor.name) : 'колего'),
      sub: U.DAYS_FULL[today.getDay()] + ', ' + U.fmtDateLong(today),
      /* У смузі телефона головна кнопка — «Записати урок»: це щоденна дія,
         а нового учня додають раз на місяць. Банер на компʼютері — як був. */
      actions: [
        { label: 'Записати урок', icon: 'plus', act: 'lesson-add', bar: 'solid' },
        { label: 'Новий учень', icon: 'user', act: 'student-add', solid: true, bar: 'plain' }
      ]
    }) +

    '<div class="page page--overlap dash">' +
      dashNext() +
      (V.askDashCard ? V.askDashCard() : '') +
      (V.tgDashCard ? V.tgDashCard() : '') +
      // на телефоні плитки ховаються: те саме нижче показують «Сьогодні» й «Дохід»
      '<div class="quick-row quick-row--dash mb-3">' +
        '<button class="quick" data-act="nav" data-arg="#/schedule">' +
          '<div class="quick__icon">' + icon('calendar', 21) + '</div>' +
          '<div><div class="quick__title">Уроки сьогодні' +
          (todayLessons.length ? '<span class="quick__badge">' + todayLessons.length + '</span>' : '') + '</div>' +
          '<div class="small muted" style="margin-top:2px">' +
          (todayLessons.length ? 'перший о ' + U.fmtTime(todayLessons[0].date) : 'вільний день') + '</div></div>' +
          '<span class="quick__arrow">' + icon('chevronR', 18) + '</span></button>' +

        /* Картки «На перевірку» тут немає навмисно: вона показувала саму лише
           кількість і вела в список учнів, тоді як «Потребує уваги» на цьому ж
           екрані називає, хто саме здав і яку роботу. Дві згадки про одне —
           це не подвійна увага, а зайвий крок. */

        '<button class="quick" data-act="nav" data-arg="#/finance">' +
          '<div class="quick__icon" style="background:' + (hasDebt ? 'var(--red-bg)' : 'var(--green-bg)') +
          ';color:' + (hasDebt ? 'var(--red)' : 'var(--green)') + '">' + icon('wallet', 21) + '</div>' +
          '<div style="min-width:0"><div class="quick__title">' + (hasDebt ? 'Заборгованість' : 'Дохід за місяць') + '</div>' +
          '<div class="small muted truncate" style="margin-top:2px">' +
          (hasDebt ? U.moneyMap(debtMap) + ' не сплачено' : U.moneyMap(incomeMap)) + '</div></div>' +
          '<span class="quick__arrow">' + icon('chevronR', 18) + '</span></button>' +
      '</div>' +

      /* Гроші — перше, на що дивляться. Велика сума місяця, під нею чотири
         показники, і лише потім уроки. */
      totalIncomeCard(monthStart, monthEnd, prevStart, prevEnd) +

      '<div class="grid grid--4 mb-3">' +
        C.stat('Проведено уроків', String(doneCount),
          doneCount ? 'на ' + bothCur(earnedUah) : 'цього місяця ще не було', 'book') +
        C.stat('Ще надійде до кінця місяця', rest.n ? bothCur(rest.uah) : '—',
          rest.n ? U.pl(rest.n, 'запланований урок', 'заплановані уроки', 'запланованих уроків') +
            (rest.partial ? ' · частину не порахували' : '') : 'усе, що заплановано, вже проведено',
          'calendar', 'violet') +
        C.stat('Заборгованість', debtUah ? bothCur(debtUah) : '0 ₴',
          hasDebt ? U.pl(S.debtors().length, 'учень винен', 'учні винні', 'учнів винні') : 'усі розрахувалися',
          'alert', hasDebt ? 'red' : 'green') +
        C.stat('Середній урок', doneCount ? bothCur(earnedUah / doneCount) : '—',
          doneCount ? 'за проведеними цього місяця' : 'порахуємо після першого уроку', 'target') +
      '</div>' +

      '<div class="grid grid--main">' +
        '<div class="stack">' +
          // на телефоні графік стає під уроками: у кишені шукають, хто наступний
          '<div class="card dash-chart">' +
            '<div class="card-head"><div><h2 class="card-title">Дохід за півроку</h2>' +
            '<div class="card-sub">усі валюти разом, за курсом дня оплати' +
            (incomeUah.partial ? ' · для частини валют курсу немає' : '') + '</div></div>' +
            '<button class="btn btn--ghost btn--sm spacer" data-act="nav" data-arg="#/finance">Фінанси</button></div>' +
            '<div class="chart">' + incomeBars(today) + '</div>' +
          '</div>' +

          '<div class="card card--pad0">' +
            '<div class="card-head" style="padding:22px 24px 14px;margin:0">' +
              '<div><h2 class="card-title">Сьогодні</h2>' +
              '<div class="card-sub">' + U.fmtDateLong(today) + '</div></div>' +
              '<button class="btn btn--soft btn--sm spacer" data-act="lesson-add">' + icon('plus', 15) + 'Урок</button>' +
            '</div>' +
            '<div class="list">' + todayHtml + '</div>' +
          '</div>' +
          LessonTopics.card() +

          '<div class="card card--pad0">' +
            '<div class="card-head" style="padding:22px 24px 14px;margin:0">' +
              '<div><h2 class="card-title">Найближчі уроки</h2>' +
              '<div class="card-sub">що заплановано далі</div></div>' +
              '<button class="btn btn--ghost btn--sm spacer" data-act="nav" data-arg="#/schedule">Весь розклад</button>' +
            '</div>' +
            '<div class="list">' + upHtml + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="stack">' +
          /* «Потребує уваги» з огляду прибрано на прохання власника: борги
             видно у фінансах, прострочені ДЗ — в учнів, а картка з написом
             «усе під контролем» щодня займала пів екрана ні за що. */

          // картку «Борги» прибрано на прохання власника
          whoPaysCard(monthStart, monthEnd) +

          '<div class="card">' +
            '<div class="card-head"><div><h2 class="card-title">Навантаження на тиждень</h2>' +
            '<div class="card-sub">' + U.pl(U.sum(days, function (x) { return x.count; }), 'урок', 'уроки', 'уроків') + '</div></div></div>' +
            '<div class="chart">' + chart + '</div>' +
          '</div>' +

          // «Скільки вже зібрано» прибрано на прохання власника — не потрібне

          '<div class="card">' +
            '<div class="card-head"><div><h2 class="card-title">Учні</h2>' +
            '<div class="card-sub">активні зараз</div></div>' +
            '<button class="btn btn--ghost btn--sm spacer" data-act="nav" data-arg="#/students">Усі</button></div>' +
            '<div class="row" style="justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)">' +
              '<span class="small muted">Активних</span><span class="bold">' + S.students().length + '</span></div>' +
            '<div class="row" style="justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)">' +
              '<span class="small muted">Уроків цього тижня</span><span class="bold">' +
              U.sum(days, function (x) { return x.count; }) + '</span></div>' +
            '<div class="row" style="justify-content:space-between;padding:10px 0">' +
              '<span class="small muted">В архіві</span><span class="bold">' + S.archivedStudents().length + '</span></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  /* ============================================================
     Учні
     ============================================================ */

  V.students = function (query) {
    var q = (query.q || '').toLowerCase();
    var goal = query.goal || '';

    var all = S.students();
    var list = all.filter(function (s) {
      if (goal && s.goal !== goal) return false;
      if (q && (s.name + ' ' + s.grade + ' ' + s.goal).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });

    var goals = [];
    all.forEach(function (s) { if (goals.indexOf(s.goal) < 0) goals.push(s.goal); });

    var chips = '<button class="chip' + (goal ? '' : ' is-active') + '" data-act="filter-goal" data-arg="">' +
      'Усі <span class="muted">' + all.length + '</span></button>' +
      goals.map(function (g) {
        var n = all.filter(function (s) { return s.goal === g; }).length;
        return '<button class="chip' + (goal === g ? ' is-active' : '') + '" data-act="filter-goal" data-arg="' +
          U.esc(g) + '">' + U.esc(g) + ' <span style="opacity:.6">' + n + '</span></button>';
      }).join('');

    var cards = list.length ? list.map(function (s) {
      var stat = S.studentStats(s.id);
      var next = stat.nextLesson, now = LessonTopics.learning(s.id)[0];
      var known = V.studentMapProgress ? V.studentMapProgress(s.id).pct : 0;
      return '<button class="stu-card" data-act="student-open" data-arg="' + s.id + '">' +
        '<div class="stu-card__strip" style="background:' + s.color + '"></div>' +
        '<div class="row" style="gap:13px;align-items:flex-start">' +
          C.avatar(s, 48) +
          '<div style="flex:1;min-width:0">' +
            '<div class="stu-card__name truncate">' + U.esc(s.name) + '</div>' +
            '<div class="stu-card__sub truncate" title="' + U.esc(s.goal) + '">' +
            U.esc(s.grade) + ' · ' + U.esc(s.goal) + '</div>' +
          '</div>' +
          /* Кільце — скільки з карти учень уже знає, у межах його карти. Порожнє нічого не каже, тож його й немає. */
          (known ? C.ring(known, 44, 5) : '') +
        '</div>' +

        '<div class="stu-card__badges">' + C.channelTag(s.id) + ' ' + C.balanceBadge(stat.balance, s.price, S.curOf(s.id), stat) +
        (stat.hwPending ? ' ' + C.badge(U.pl(stat.hwPending, 'ДЗ', 'ДЗ', 'ДЗ') + ' в роботі', 'badge--amber') : '') +
        '</div>' + C.preplySumOf(s) +
        (now ? '<div class="stu-card__now">Вивчаємо: <b>' + U.esc(LessonTopics.name(now)) + '</b></div>' : '') +

        '<div class="stu-card__stats">' +
          '<div><div class="stu-card__stat-v">' + stat.done + '</div>' +
          '<div class="stu-card__stat-l">уроків</div></div>' +
          '<div style="min-width:0"><div class="stu-card__stat-v" style="font-size:14px;padding-top:3px">' +
          (next ? U.fmtDate(next.date) + ' ' + U.fmtTime(next.date) : '—') + '</div>' +
          '<div class="stu-card__stat-l">' + (next ? U.fmtRelative(next.date) : 'наступного немає') + '</div></div>' +
        '</div>' +
        '</button>';
    }).join('') : C.empty('users',
        q || goal ? 'Нікого не знайдено' : 'Ще немає учнів',
        q || goal ? 'Спробуйте змінити пошук або фільтр.' : 'Додайте першого учня — і вся статистика почне збиратись автоматично.',
        '<button class="btn btn--primary" data-act="student-add">' + icon('plus', 16) + 'Додати учня</button>');

    var archived = S.archivedStudents();

    return C.hero({
      short: true,
      title: 'Учні',
      sub: U.pl(all.length, 'активний учень', 'активні учні', 'активних учнів'),
      actions: [
        { label: 'Створити уроки на тиждень', icon: 'sparkles', act: 'gen-week' },
        { label: 'Новий учень', icon: 'plus', act: 'student-add', solid: true }
      ]
    }) +

    '<div class="page">' +
      '<div class="row row--wrap mb-3 stu-filters" style="gap:10px">' +
        '<div class="stu-filters__q" style="position:relative;min-width:250px">' +
          '<span style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted)">' +
          icon('search', 17) + '</span>' +
          // клавіатура телефона — пошукова, з кнопкою «Знайти»; імена без автовиправлень
          '<input class="input" id="stu-search" placeholder="Пошук за іменем…" value="' + U.esc(query.q || '') +
          '" inputmode="search" enterkeyhint="search" autocorrect="off" autocapitalize="words"' +
          ' style="padding-left:40px;border-radius:999px;background:#fff">' +
        '</div>' +
        '<div class="row row--wrap chip-row" style="gap:10px">' + chips + '</div>' +
      '</div>' +
      '<div class="grid grid--auto">' + cards + '</div>' +

      (archived.length ? '<h2 class="card-title mt-3 mb-2">В архіві</h2>' +
        '<div class="card card--pad0"><div class="list">' +
        archived.map(function (s) {
          var stat = S.studentStats(s.id);
          // рядок відкриває картку: історія й оплати нікуди не поділися
          return '<div class="list__item">' +
            '<button class="row" data-act="student-open" data-arg="' + s.id + '" ' +
            'style="flex:1;min-width:0;border:0;background:none;cursor:pointer;padding:0;gap:10px;text-align:left">' +
            C.avatar(s, 32) +
            '<span style="min-width:0"><span style="font-weight:650;display:block">' + U.esc(s.name) + '</span>' +
            '<span class="small muted">' + U.esc(s.grade) + ' · ' +
            U.pl(stat.done, 'урок', 'уроки', 'уроків') + ' в історії</span></span></button>' +
            '<button class="btn btn--ghost btn--sm" data-act="student-restore" data-arg="' + s.id + '">Повернути</button>' +
            '</div>';
        }).join('') + '</div></div>' : '') +
    '</div>';
  };

  /* Розклад живе в окремому модулі views-schedule.js */

  /* ============================================================
     Фінанси
     ============================================================ */

  /* ============================================================
     Загальний дохід за місяць
     ============================================================

     Решта сторінки навмисно показує одну валюту за раз: складати гривні
     з доларами без курсу — брехня. Але «скільки я заробив цього місяця»
     — питання про все разом, тож окремо зводимо все за курсом НБУ і
     показуємо двома звичними мірками: у гривнях і в доларах.

     Якщо курсу якоїсь валюти немає, чесно кажемо, що сума неповна, а не
     мовчки її занижуємо. */
  /** «У гривнях», «У доларах» — щоб підпис читався, а не був кодом. */
  var IN_WORDS = { UAH: 'У гривнях', USD: 'У доларах', EUR: 'У євро', PLN: 'У злотих',
                   GBP: 'У фунтах', CZK: 'У кронах', CAD: 'У канадських доларах',
                   AUD: 'В австралійських доларах' };
  function inWords(code) { return IN_WORDS[code] || ('У валюті ' + code); }

  function totalIncomeCard(mStart, mEnd, pStart, pEnd) {
    var R = window.Rates;
    if (!R) return '';

    var map = S.incomeMap(mStart, mEnd);
    if (!U.mapSize(map)) return '';

    /* Кожна оплата за курсом свого дня: минулі гроші не мають мінятися
       разом із сьогоднішнім курсом. */
    var now = S.incomeUAHBetween(mStart, mEnd);
    var prev = S.incomeUAHBetween(pStart, pEnd);

    var usdRate = R.get('USD');
    var inUsd = usdRate ? now.uah / usdRate : null;

    var diff = (prev.uah && !prev.partial && !now.partial)
      ? Math.round((now.uah - prev.uah) / prev.uah * 100) : null;

    /* З чого склалася сума — щоб число не виглядало як здогад.

       Пробував виносити цей поділ у великі числа, а зведену суму лишати
       рядком. Вийшло гірше: заголовок питає «скільки за місяць», а великим
       стояла частина відповіді. Повне число має бути великим, а поділ —
       поясненням під ним. */
    /* Словами, чим саме прийшли гроші. Два великі числа «у гривнях» і «у
       доларах» читалися як «стільки отримав гривнями і стільки доларами» —
       і $911 виглядало як долари, яких насправді не було. Тепер велике число
       одне, долари поруч — лише перерахунок, а тут — що справді надійшло. */
    var HOW = { UAH: 'гривнями', USD: 'доларами', EUR: 'в євро', PLN: 'злотими',
                GBP: 'фунтами', CZK: 'кронами', CAD: 'канадськими доларами',
                AUD: 'австралійськими доларами' };
    var got = Object.keys(map).filter(function (k) { return Math.abs(map[k]) > 0.005; })
      .sort(function (a, b) { return a === 'UAH' ? -1 : b === 'UAH' ? 1 : 0; });
    /* Показуємо поділ і тоді, коли валюта одна, але не гривня: інакше
       «4 016 ₴ ≈ $90» виглядає як гривні, яких людина в себе не бачила. */
    var parts = (got.length > 1 || (got.length === 1 && got[0] !== 'UAH'))
      ? '<div class="tot__parts">Отримано ' + got.map(function (k) {
          return (HOW[k] || k) + ' <b>' + U.esc(U.money(map[k], k)) + '</b>';
        }).join(' · ') + '</div>'
      : '';

    var note;
    if (now.partial) {
      note = '<div class="tot__warn">' + icon('alert', 14) +
        '<span>Немає курсу для ' + U.esc(now.missing.join(', ')) +
        ' — ці оплати в суму не входять. Курс можна вписати вручну в Налаштуваннях.</span></div>';
    } else if (!usdRate) {
      note = '<div class="tot__warn">' + icon('alert', 14) +
        '<span>Немає курсу долара — показано лише гривні.</span></div>';
    } else {
      var src = R.sourceOf('USD') === 'manual' ? 'курс вписано вручну' : 'курс НБУ';
      note = '<div class="tot__src">' + U.esc(src) + ' · $1 = ' +
        U.esc(String(Math.round(usdRate * 100) / 100).replace('.', ',')) + ' ₴</div>';
    }

    return '<div class="card tot mb-3" data-act="income-what" style="cursor:pointer" ' +
      'title="Показати, з чого склалася сума">' +
      '<div class="card-head"><div><h2 class="card-title">Загальний дохід за місяць</h2>' +
      '<div class="card-sub">усі валюти разом, за курсом · натисніть, щоб побачити кожну оплату</div></div>' +
      (diff != null
        ? '<span class="spacer badge ' + (diff >= 0 ? 'badge--green' : 'badge--red') + '">' +
          (diff >= 0 ? '↑ ' : '↓ ') + Math.abs(diff) + '% до минулого</span>'
        : '') +
      '</div>' +
      /* Одне велике число — уся сума. Долари поруч дрібніше й зі знаком ≈:
         це та сама сума, перерахована за курсом, а не окремі гроші. */
      '<div class="tot__row">' +
        '<div class="tot__cell">' +
          '<div class="tot__k">Разом</div>' +
          '<div class="tot__v">' + U.esc(U.money(Math.round(now.uah), 'UAH')) + '</div>' +
        '</div>' +
        (inUsd != null
          ? '<div class="tot__cell tot__cell--eq">' +
              '<div class="tot__k">Те саме в доларах</div>' +
              '<div class="tot__v tot__v--eq">≈ ' + U.esc(U.money(Math.round(inUsd), 'USD')) + '</div>' +
            '</div>'
          : '') +
      '</div>' +
      parts + note +
      '</div>';
  }

  /**
   * З чого склався дохід місяця — кожна оплата поіменно.
   *
   * Питання «звідки ця сума, я ж усе прибрав» мусить мати відповідь на
   * місці. Тут усі валюти й усі учні, включно з архівними: саме їхні
   * оплати й зникали з очей, бо сторінка показує одну валюту за раз.
   */
  V.incomeWhat = function () {
    var today = U.today();
    var mStart = new Date(today.getFullYear(), today.getMonth(), 1);
    var mEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    var list = U.sortBy(S.paymentsBetween(mStart, mEnd), function (p) { return p.date; }, true);
    var map = S.incomeMap(mStart, mEnd);

    if (!list.length) {
      return '<div class="muted" style="padding:14px 0">За цей місяць оплат немає — дохід нульовий.</div>';
    }

    var rows = list.map(function (p) {
      var s = S.get('students', p.studentId);
      var who = s ? U.esc(s.name) + (s.archived ? ' <span class="badge badge--grey">архів</span>' : '')
                  : '<span class="muted">учня вже немає</span>';
      return '<tr><td class="nowrap">' + U.fmtDate(p.date) + '</td>' +
        '<td>' + who + '</td>' +
        '<td class="muted small">' + U.esc(p.note || p.method || '') + '</td>' +
        '<td class="num bold">' + U.esc(U.money(p.amount, S.paymentCur(p))) + '</td>' +
        '<td class="right"><button class="icon-btn" data-act="pay-drop" data-arg="' + p.id + '" ' +
        'title="Видалити цю оплату">' + icon('trash', 16) + '</button></td></tr>';
    }).join('');

    return '<div style="overflow-x:auto" tabindex="0"><table class="tbl tbl--pays">' +
      '<thead><tr><th>Дата</th><th>Учень</th><th>Коментар</th><th class="num">Сума</th><th><span class="sr-only">Дії</span></th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<div class="tot__parts mt-2">Разом: ' + U.esc(U.moneyMap(map)) + ' — ' +
      U.pl(list.length, 'оплата', 'оплати', 'оплат') + '</div>';
  };

  /* ============================================================
     Дашборди: з чого складається місяць
     ============================================================

     Стовпчики показують, СКІЛЬКИ, але не показують, ЗВІДКИ. Два питання,
     на які стовпчиками не відповісти: хто приносить дохід і як розподілені
     борги. (Третє, «скільки з нарахованого вже дійшло», власнику не
     потрібне — кільце прибрано.)

     Усі суми зводимо в гривні за курсом — інакше сектори різних валют
     не можна порівнювати між собою. Валюти без курсу відкидаємо: краще
     не показати сектор, ніж намалювати його з вигаданого числа. */
  function toUah(amount, code) {
    var R = window.Rates;
    if (!R) return code === 'UAH' ? amount : null;
    return R.toUAH(amount, code);
  }

  /* ============================================================
     Деталі за графіками: натиснули стовпчик чи сектор — і видно,
     звідки ці гроші
     ============================================================

     Стовпчик місяця → хто скільки приніс того місяця (оплати й
     проведені уроки по учнях). Учень у кільці чи в цьому списку → його
     місяць: оплати, уроки, частка, баланс і пів року його оплат.

     Одне вікно на все: гортання місяців і перехід «місяць ↔ учень»
     міняють його вміст на місці. Інакше вікно ставало б на вікно, і
     «Назад» на телефоні довелося б тиснути стільки разів, скільки
     клацали. Суми — у гривнях за курсом дня кожної оплати (як і в
     стовпчиках), а поруч — у валюті, в якій платили. */

  function monthKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }

  function monthBounds(key) {
    var m = /^(\d{4})-(\d{2})$/.exec(key || '');
    var t = U.today();
    var y = m ? +m[1] : t.getFullYear(), mo = m ? +m[2] - 1 : t.getMonth();
    return { y: y, m: mo, key: monthKey(new Date(y, mo, 1)),
             start: new Date(y, mo, 1), end: new Date(y, mo + 1, 0) };
  }

  function shiftMonth(key, n) {
    var b = monthBounds(key);
    return monthKey(new Date(b.y, b.m + n, 1));
  }

  function monthTitle(b) { return U.MONTHS_NOM[b.m] + ' ' + b.y; }
  function uahText(v) { return U.money(Math.round(v), 'UAH'); }

  /** Не лише гривні — показати, у чому саме платили. */
  function origText(map) {
    var keys = Object.keys(map).filter(function (k) { return Math.abs(map[k]) > 0.005; });
    if (!keys.length || (keys.length === 1 && keys[0] === 'UAH')) return '';
    return U.moneyMap(map);
  }

  function finShow(title, sub, body) {
    var box = document.querySelector('#modal-root [data-fin]');
    var sheet = box && box.closest('.modal');
    if (sheet) {
      sheet.querySelector('.modal__title').textContent = title;
      var s = sheet.querySelector('.modal__sub');
      if (s) s.textContent = sub;
      box.outerHTML = body;
      var mb = sheet.querySelector('.modal__body');
      if (mb) mb.scrollTop = 0;
      return;
    }
    C.modal({ title: title, sub: sub, wide: true, body: body });
  }

  // ‹ Вересень 2026 › — гортання місяців у тому самому вікні
  function finNav(act, argOf, b) {
    var now = monthKey(U.today());
    var next = shiftMonth(b.key, 1);
    return '<div class="fin-nav">' +
      '<button type="button" class="icon-btn" data-act="' + act + '" data-arg="' + argOf(shiftMonth(b.key, -1)) +
        '" aria-label="Попередній місяць" title="Попередній місяць">' + icon('chevronL', 18) + '</button>' +
      '<b>' + U.esc(monthTitle(b)) + '</b>' +
      '<button type="button" class="icon-btn" data-act="' + act + '" data-arg="' + argOf(next) + '"' +
        (next > now ? ' disabled' : '') + ' aria-label="Наступний місяць" title="Наступний місяць">' +
        icon('chevronR', 18) + '</button>' +
    '</div>';
  }

  /* Рядок «хто — скільки»: учень чи канал. mark — аватар або кружечок каналу. */
  function moneyRow(o) {
    return '<button type="button" class="fin-row" data-act="' + o.act + '" data-arg="' + U.esc(o.arg) + '">' +
      o.mark +
      '<span class="fin-row__main">' +
        '<span class="fin-row__name">' + o.name + '</span>' +
        '<span class="fin-row__meta">' + o.meta.join(' · ') + '</span>' +
        (o.uah > 0 ? '<span class="fin-row__bar"><i style="width:' + Math.max(2, o.share * 100).toFixed(1) + '%;' +
          'background:' + U.esc(o.color) + '"></i></span>' : '') +
      '</span>' +
      '<span class="fin-row__sum"><b>' + U.esc(uahText(o.uah)) + '</b>' +
        (o.sub ? '<span>' + U.esc(o.sub) + '</span>' : '') + '</span>' +
      icon('chevronR', 16) +
    '</button>';
  }

  /** Другий рядок учня: оплати, уроки, борг. */
  function finMeta(r) {
    var meta = [];
    if (r.pays.length) meta.push(U.pl(r.pays.length, 'оплата', 'оплати', 'оплат'));
    else meta.push('оплат не було');
    if (r.lessons.length) meta.push(U.pl(r.lessons.length, 'урок', 'уроки', 'уроків') + ' на ' + uahText(r.earned));
    var owed = r.earned - r.uah;
    if (r.lessons.length && owed > 0.5) meta.push('<span class="fin-owe">не оплачено ' + U.esc(uahText(owed)) + '</span>');
    if (r.noRate) meta.push('частина без курсу');
    return meta;
  }

  function finRow(r, total, key, more) {
    var st = S.get('students', r.id);
    var name = st ? st.name : 'Видалений учень';
    var share = total > 0 ? r.uah / total : 0;
    var sub = [origText(r.cur), total > 0 && r.uah > 0 ? Math.round(share * 100) + '%' : ''].filter(Boolean).join(' · ');
    return moneyRow({
      act: 'fin-student', arg: r.id + '|' + key,
      mark: st ? C.avatar(st, 32) : '<span class="fin-row__ph"></span>',
      name: U.esc(name) + (st && st.archived ? ' <span class="badge badge--grey">архів</span>' : ''),
      meta: finMeta(r).concat(more || []), uah: r.uah, share: share, color: (st && st.color) || '#6E9DFF', sub: sub
    });
  }

  /** Хто скільки приніс за місяць. */
  V.finMonth = function (key) {
    var b = monthBounds(key);
    var rows = S.moneyByStudent(b.start, b.end);
    var total = U.sum(rows, function (r) { return r.uah; });
    var earned = U.sum(rows, function (r) { return r.earned; });
    var pays = U.sum(rows, function (r) { return r.pays.length; });
    var lessons = U.sum(rows, function (r) { return r.lessons.length; });
    var paid = U.sortBy(rows.filter(function (r) { return r.pays.length; }), function (r) { return r.uah; }, true);
    var unpaid = U.sortBy(rows.filter(function (r) { return !r.pays.length; }), function (r) { return r.earned; }, true);
    var usd = usdOf(total);

    var body = '<div data-fin>' +
      finNav('fin-month', function (k) { return k; }, b) +
      '<div class="fin-sum">' +
        '<div class="fin-sum__big"><b>' + U.esc(uahText(total)) + '</b>' +
          (usd ? '<span>' + U.esc(usd) + '</span>' : '') + '</div>' +
        '<div class="fin-sum__facts">' +
          (pays ? U.pl(paid.length, 'учень', 'учні', 'учнів') + ' · ' + U.pl(pays, 'оплата', 'оплати', 'оплат')
                : 'оплат не було') +
          (lessons ? '<br>проведено ' + U.pl(lessons, 'урок', 'уроки', 'уроків') + ' на ' + U.esc(uahText(earned)) : '') +
        '</div>' +
      '</div>' +
      // кільце «хто приносить дохід» — за цей місяць, як на сторінці за поточний
      (paid.length > 1
        ? '<div class="fin-pie">' + C.donut(paid.filter(function (r) { return r.uah > 0; }).map(function (r) {
            var st = S.get('students', r.id);
            return { label: st ? st.name : 'Видалений учень', value: r.uah, act: 'fin-student', arg: r.id + '|' + b.key };
          }), { size: 150, fmt: uahText, centerTop: uahText(total), center: U.MONTHS_NOM[b.m].toLowerCase(),
                othersAct: 'fin-month', othersArg: b.key }) + '</div>'
        : '') +
      (paid.length
        ? '<div class="fin-list">' + paid.map(function (r) { return finRow(r, total, b.key); }).join('') + '</div>'
        : '<div class="muted" style="padding:10px 0 4px">Цього місяця оплат не було.</div>') +
      (unpaid.length
        ? '<div class="fin-h">Були уроки, а оплат цього місяця не було</div>' +
          '<div class="fin-list">' + unpaid.map(function (r) { return finRow(r, total, b.key); }).join('') + '</div>'
        : '') +
      '</div>';
    finShow('Звідки дохід', 'по учнях, у гривнях за курсом дня оплати', body);
  };

  /** Один учень за місяць: оплати, уроки, частка, баланс і пів року оплат. */
  V.finStudent = function (arg) {
    var parts = String(arg || '').split('|');
    var id = parts[0], b = monthBounds(parts[1]);
    var st = S.get('students', id);
    var name = st ? st.name : 'Видалений учень';
    var rows = S.moneyByStudent(b.start, b.end);
    var total = U.sum(rows, function (r) { return r.uah; });
    var r = rows.filter(function (x) { return x.id === id; })[0] ||
      { id: id, uah: 0, cur: {}, pays: [], lessons: [], earned: 0 };
    var share = total > 0 ? Math.round(r.uah / total * 100) : 0;

    // пів року його оплат, до цього місяця включно; стовпчик — у його місяць
    var hist = [];
    for (var i = 5; i >= 0; i--) {
      var hb = monthBounds(shiftMonth(b.key, -i));
      var v = 0;
      S.paymentsBetween(hb.start, hb.end).forEach(function (p) {
        if (p.studentId !== id) return;
        var u = S.uahOf(p, p.amount, S.paymentCur(p));
        if (u != null) v += u;
      });
      hist.push({ b: hb, v: v });
    }
    var maxH = Math.max(1, Math.max.apply(null, hist.map(function (h) { return h.v; })));
    var chart = hist.map(function (h) {
      var on = h.b.key === b.key;
      return '<button type="button" class="chart__col chart__col--btn' + (on ? ' is-on' : '') + '" ' +
        'data-act="fin-student" data-arg="' + U.esc(id + '|' + h.b.key) + '" title="' + U.esc(monthTitle(h.b)) + '">' +
        '<span class="chart__top">' + (h.v ? U.esc(Math.round(h.v).toLocaleString('uk-UA').replace(/[   ]/g, ' ')) : '') + '</span>' +
        '<span class="chart__bar" style="height:' + barH(h.v ? Math.max(6, h.v / maxH * 100) : 3) +
          (h.v ? (on ? '' : ';background:linear-gradient(180deg,#9CC0FF,#6E9DFF)') : ';background:var(--line)') + '"></span>' +
        '<span class="chart__cap">' + U.MONTHS_NOM[h.b.m].slice(0, 3) + '</span></button>';
    }).join('');

    var bal = st ? S.balance(id) : 0;
    var cur = st ? S.curOf(id) : 'UAH';
    var balText = Math.abs(bal) < 0.005 ? 'розраховано'
      : bal > 0 ? 'наперед ' + U.money(bal, cur) : 'борг ' + U.money(-bal, cur);

    var payRows = U.sortBy(r.pays.slice(), function (p) { return p.date; }).map(function (p) {
      var c = S.paymentCur(p);
      var u = S.uahOf(p, p.amount, c);
      return '<div class="fin-line"><span class="nowrap">' + U.fmtDate(p.date) + '</span>' +
        '<span class="muted small fin-line__note">' + U.esc(p.note || p.method || '') + '</span>' +
        '<span class="bold nowrap">' + U.esc(U.money(p.amount, c)) +
        (c !== 'UAH' && u != null ? ' <span class="muted small">≈' + U.esc(uahText(u)) + '</span>' : '') + '</span></div>';
    }).join('');
    var lessonRows = U.sortBy(r.lessons.slice(), function (l) { return l.date; }).map(function (l) {
      return '<div class="fin-line"><span class="nowrap">' + U.fmtDate(l.date) + '</span>' +
        '<span class="muted small fin-line__note">' + Frac.html(l.topic || 'без теми') + '</span>' +
        '<span class="nowrap">' + U.esc(U.money(l.price || 0, S.lessonCur(l))) + '</span></div>';
    }).join('');

    var body = '<div data-fin>' +
      finNav('fin-student', function (k) { return U.esc(id + '|' + k); }, b) +
      '<div class="fin-tiles">' +
        '<div class="fin-tile"><span>Оплатив</span><b>' + U.esc(uahText(r.uah)) + '</b>' +
          '<small>' + U.esc(origText(r.cur) || U.pl(r.pays.length, 'оплата', 'оплати', 'оплат')) + '</small></div>' +
        '<div class="fin-tile"><span>Частка місяця</span><b>' + share + '%</b>' +
          '<small>з ' + U.esc(uahText(total)) + '</small></div>' +
        '<div class="fin-tile"><span>Уроків проведено</span><b>' + r.lessons.length + '</b>' +
          '<small>на ' + U.esc(uahText(r.earned)) + '</small></div>' +
        '<div class="fin-tile"><span>Баланс зараз</span><b class="' +
          (bal < -0.005 ? 'fin-neg' : bal > 0.005 ? 'fin-pos' : '') + '">' + U.esc(balText) + '</b>' +
          '<small>оплати мінус проведені</small></div>' +
      '</div>' +
      '<div class="fin-h">Оплати за пів року</div>' +
      '<div class="chart chart--mini">' + chart + '</div>' +
      '<div class="fin-h">Оплати · ' + U.esc(U.MONTHS_NOM[b.m].toLowerCase()) + '</div>' +
      (payRows || '<div class="muted small">Оплат цього місяця не було.</div>') +
      (lessonRows ? '<div class="fin-h">Проведені уроки</div>' + lessonRows : '') +
      '<div class="fin-links">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-act="fin-month" data-arg="' + b.key + '">' +
          icon('chevronL', 15) + 'Усі учні за ' + U.esc(U.MONTHS_NOM[b.m].toLowerCase()) + '</button>' +
        (st ? '<button type="button" class="btn btn--soft btn--sm" data-act="student-open" data-arg="' + U.esc(id) + '">' +
          'Картка учня</button>' : '') +
      '</div>' +
      '</div>';
    finShow(name, monthTitle(b) + ' · у гривнях за курсом дня оплати', body);
  };

  /* ---------- Канали: звідки прийшли учні ----------
     Картка на «Фінансах» → вікно з усіма каналами (місяць і весь час) →
     учні одного каналу → учень. Рахує S.channelReport. */

  function studentsText(n) { return U.pl(n, 'учень', 'учні', 'учнів'); }

  /** Кого ще не питали, звідки він: спершу активні. */
  function noChannel(list) { return list.filter(function (s) { return S.channelOf(s.id).id === 'none'; }); }

  function askChannelBtn(list) {
    var n = noChannel(list).length;
    return n ? '<button type="button" class="btn btn--soft btn--sm" data-act="ch-set">Вказати канал · ' + studentsText(n) + '</button>' : '';
  }

  /** Картка на сторінці «Фінанси». */
  function channelCard(mStart, mEnd, fmt) {
    var key = monthKey(mStart), ask = askChannelBtn(S.students());
    var rows = S.channelReport(mStart, mEnd);
    var pie = rows.some(function (g) { return g.id !== 'none'; }) ? C.donut(rows.map(function (g) {
      return { label: g.label, value: g.uah, color: g.color, act: 'fin-channel', arg: g.id + '|' + key };
    }), { size: 168, fmt: fmt, minShare: 0, centerTop: fmt(U.sum(rows, function (g) { return g.uah; })), center: 'за місяць' }) : '';
    if (!pie && !ask) return '';
    return '<div class="card">' +
      '<div class="card-head"><div><h2 class="card-title">Звідки учні</h2>' +
        '<div class="card-sub">дохід за каналами</div></div>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-act="fin-channels" data-arg="' + key + '">' +
          'Розбір' + icon('chevronR', 15) + '</button></div>' +
      pie + preplyLost(mStart, mEnd) + (ask ? '<div class="fin-links">' + ask + '</div>' : '') + '</div>';
  }

  /** Рядок картки: скільки цього місяця забрав Preply. Натиск — розбір за учнями. */
  function preplyLost(from, to) {
    var r = S.preplyReport(from, to);
    return r.lost > 0.5 ? '<button type="button" class="preply-lost" data-act="fin-channel" data-arg="preply|' + monthKey(from) + '">' +
      '<span>Preply забрав</span><b>' + U.esc(uahText(r.lost)) + '</b><span>' + U.esc(origText(r.lostCur)) + '</span>' +
      icon('chevronR', 16) + '</button>' : '';
  }

  /** Три числа Preply: заплатили учні — забрав майданчик — лишилось. */
  function preplyTiles(r) {
    function tile(name, big, small, cls) {
      return '<div class="fin-tile"><span>' + name + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + U.esc(big) + '</b><small>' + U.esc(small) + '</small></div>';
    }
    return '<div class="fin-tiles mb-2">' +
      tile('Учні заплатили', uahText(r.paid), lessonsText(r.lessons)) +
      tile('Preply забрав', uahText(r.lost), origText(r.lostCur), r.lost > 0.5 ? 'fin-neg' : '') +
      tile('Лишилось вам', uahText(r.got), r.paid ? Math.round(r.got / r.paid * 100) + '% від заплаченого' : '') +
      tile('Пробні', String(r.trials), 'за них Preply не платить') + '</div>';
  }

  function channelRows(rows, arg, metaOf) {
    var total = U.sum(rows, function (g) { return g.uah; });
    return '<div class="fin-list">' + rows.map(function (g) {
      var share = total > 0 ? g.uah / total : 0;
      return moneyRow({
        act: 'fin-channel', arg: g.id + '|' + arg,
        mark: '<span class="ch-dot" style="--ch:' + g.color + '"></span>',
        name: U.esc(g.label), meta: [studentsText(g.students.length)].concat(metaOf(g)).filter(Boolean),
        uah: g.uah, share: share, color: g.color, sub: g.uah > 0 ? Math.round(share * 100) + '%' : ''
      });
    }).join('') + '</div>';
  }

  /** Усі канали: місяць і весь час. */
  V.finChannels = function (key) {
    var b = monthBounds(key);
    var month = S.channelReport(b.start, b.end), ever = S.channelReport();
    finShow('Звідки учні', 'дохід за каналами, у гривнях за курсом дня оплати', '<div data-fin>' +
      finNav('fin-channels', function (k) { return k; }, b) +
      (month.length ? channelRows(month, b.key, function (g) {
        return g.lessons ? [lessonsText(g.lessons), uahText(g.earned / (g.min / 60)) + ' за годину', g.fresh ? 'нових: ' + g.fresh : ''] : [];
      }) : '<div class="muted" style="padding:10px 0 4px">Цього місяця ні уроків, ні оплат.</div>') +
      (ever.length ? '<div class="fin-h">За весь час</div>' + channelRows(ever, 'all', function (g) {
        return [lessonsText(g.lessons), 'на учня ' + uahText(g.uah / g.students.length)];
      }) : '') +
      '<div class="fin-links">' + askChannelBtn(S.db().students) + '</div></div>');
  };

  /** Учні одного каналу: arg — 'preply|2026-12' або 'preply|all'. */
  V.finChannel = function (arg) {
    var parts = String(arg || '').split('|'), id = parts[0], all = parts[1] === 'all', b = monthBounds(parts[1]);
    var rows = (all ? S.channelReport() : S.channelReport(b.start, b.end)).filter(function (g) { return g.id === id; });
    var cut = id === 'preply' ? (all ? S.preplyReport() : S.preplyReport(b.start, b.end)) : null;
    finShow(S.channel(id).label, all ? 'учні каналу за весь час' : monthTitle(b) + ' · учні каналу', '<div data-fin>' +
      (all ? '' : finNav('fin-channel', function (k) { return U.esc(id + '|' + k); }, b)) +
      (cut ? preplyTiles(cut) + '<div class="price-note">' + C.preplyState() + '</div>' : '') +
      (rows.length ? '<div class="fin-list">' + rows[0].students.map(function (r) {
        return finRow(r, rows[0].uah, b.key, cut && cut.by[r.id] ? 'Preply забрав ' + uahText(cut.by[r.id]) : '');
      }).join('') + '</div>'
        : '<div class="muted" style="padding:10px 0 4px">Цього місяця з каналу нічого.</div>') +
      '<div class="fin-links"><button type="button" class="btn btn--ghost btn--sm" data-act="fin-channels" data-arg="' + b.key + '">' +
        icon('chevronL', 15) + 'Усі канали</button></div></div>');
  };

  /** Вікно «звідки прийшли»: усі, кому каналу ще не вказано. */
  V.channelSet = function () {
    var list = noChannel(S.students().concat(S.archivedStudents()));
    finShow('Звідки прийшли учні', 'натисніть канал — запишеться одразу', '<div data-fin>' + list.map(function (s) {
      return '<div class="ch-ask" data-ch-for="' + U.esc(s.id) + '"><div class="ch-ask__who">' + C.avatar(s, 32) +
        '<b>' + U.esc(s.name) + '</b>' + (s.archived ? ' <span class="badge badge--grey">архів</span>' : '') + '</div>' +
        C.channelPick('') + '</div>';
    }).join('') + '</div>');
    C.bindChannelPick(document.querySelector('#modal-root [data-fin]'), function (id, box) {
      S.update('students', box.closest('[data-ch-for]').getAttribute('data-ch-for'), { channel: id });
      S.refreshPreply();                             // «чиста» ціна учня Preply — у ціну на майданчику
      window.App.refresh();                          // сторінка позаду
    });
  };

  /* ---------- Робочі години й скасовані уроки ----------
     Скільки годин відпрацьовано, скільки забрали скасування й пропуски,
     скільки це грошей і чому. Суми — у гривнях за курсом уроку
     (S.lossReport); причину питають, коли скасовують (F.cancelLesson). */

  function hoursText(min) { return C.hours(min / 60); }

  function lessonsText(n) { return U.pl(n, 'урок', 'уроки', 'уроків'); }

  function lossTiles(r) {
    function tile(name, big, small, cls) {
      return '<div class="fin-tile"><span>' + name + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' +
        U.esc(big) + '</b><small>' + U.esc(small) + '</small></div>';
    }
    return '<div class="fin-tiles">' +
      tile('Відпрацьовано', hoursText(r.worked.min), lessonsText(r.worked.n) + ' на ' + uahText(r.worked.uah)) +
      tile('Скасовано й пропущено', hoursText(r.lost.min),
        lessonsText(r.lost.n) + (r.lost.n ? ' · ' + Math.round(r.share * 100) + '% годин' : '')) +
      tile('Втрачено', uahText(r.lost.uah),
        r.late ? U.pl(r.late, 'раз', 'рази', 'разів') + ' в останню мить' : 'жодного в останню мить',
        r.lost.uah > 0.5 ? 'fin-neg' : '') +
      tile('За годину роботи', r.worked.min ? uahText(r.perHour) : '—', 'дохід проведених ÷ години') +
    '</div>';
  }

  function lossBars(rows, nameOf) {
    var max = Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([1]));
    return '<div class="loss-list">' + rows.map(function (x) {
      return '<div class="loss-row">' +
        '<span class="loss-row__name">' + nameOf(x) + '</span>' +
        '<span class="loss-row__meta">' + (x.of ? x.n + ' з ' + U.pl(x.of, 'уроку', 'уроків', 'уроків') : lessonsText(x.n)) + ' · ' + hoursText(x.min) + ' · <b>' + U.esc(uahText(x.uah)) + '</b></span>' +
        '<span class="loss-row__bar"><i style="width:' + Math.max(3, x.n / max * 100).toFixed(1) + '%"></i></span>' +
      '</div>';
    }).join('') + '</div>';
  }

  function reasonName(x) { return U.esc(x.label); }

  /** Картка на сторінці «Фінанси» — поточний місяць. */
  function lossCard(mStart, mEnd) {
    var r = S.lossReport(mStart, mEnd);
    if (!r.worked.n && !r.lost.n) return '';
    return '<div class="card mb-3">' +
      '<div class="card-head"><div><h2 class="card-title">Робочі години й скасування</h2>' +
        '<div class="card-sub">цей місяць · втрачено — вартість скасованих і пропущених уроків</div></div>' +
        '<button type="button" class="btn btn--ghost btn--sm" data-act="fin-loss" data-arg="' + monthKey(mStart) + '">' +
          'Розбір' + icon('chevronR', 15) + '</button></div>' +
      lossTiles(r) +
      (r.reasons.length
        ? '<div class="fin-h">Чому скасовують</div>' + lossBars(r.reasons.slice(0, 4), reasonName)
        : '') +
    '</div>';
  }

  function reasonOptions(l) {
    return [{ id: '', label: 'Причину не вказано' }].concat(S.cancelReasons()).map(function (o) {
      return '<option value="' + U.esc(o.id) + '"' + (o.id === (l.cancelReason || '') ? ' selected' : '') + '>' +
        U.esc(o.label) + '</option>';
    }).join('');
  }

  /* Причина — прямо в рядку уроку. Поля без name: це не форма, вносити й
     закривати можна без «Зберегти» і без питання про незбережене. */
  function lossLine(l) {
    var st = S.get('students', l.studentId);
    var why = l.status === 'missed'
      ? '<span class="loss-line__why muted">' + U.esc(S.lossReasonLabel(l)) + '</span>'
      : '<span class="loss-line__why">' +
          '<select class="select" data-loss-reason="' + U.esc(l.id) + '" aria-label="Причина скасування">' +
            reasonOptions(l) + '</select>' +
          '<input class="input" data-loss-other="' + U.esc(l.id) + '" aria-label="Яка причина?" ' +
            'placeholder="Яка причина? Напр. «Олімпіада»"' + (l.cancelReason === 'other' ? '' : ' hidden') + '>' +
        '</span>';
    return '<div class="fin-line loss-line">' +
      '<button type="button" class="loss-line__open" data-act="lesson-open" data-arg="' + U.esc(l.id) + '">' +
        '<span class="nowrap">' + U.fmtDate(l.date) + '</span>' +
        '<span class="fin-line__note"><b>' + U.esc(st ? st.name : 'Видалений учень') + '</b>' +
          (l.cancelNote ? ' <span class="muted">· ' + U.esc(l.cancelNote) + '</span>' : '') + '</span></button>' +
      why +
      '<span class="loss-line__sum nowrap">' + U.esc(U.money(l.price || 0, S.lessonCur(l))) + '</span></div>';
  }

  /* Внесли причину — міняються смужки вгорі й варіанти в решті рядків, а сам
     список лишається на місці: можна одразу братися за наступний урок. */
  function bindLossReasons(box, b) {
    function put(id, reason) {
      S.setCancelReason(id, reason);
      box.querySelector('[data-loss-bars]').innerHTML = lossBars(S.lossReport(b.start, b.end).reasons, reasonName);
      U.$$('[data-loss-reason]', box).forEach(function (sel) {
        var l = S.get('lessons', sel.dataset.lossReason);
        if (l) sel.innerHTML = reasonOptions(l);
      });
      window.App.refresh();                         // картка на сторінці позаду
    }
    U.$$('[data-loss-reason]', box).forEach(function (sel) {
      var own = sel.parentNode.querySelector('[data-loss-other]');
      sel.addEventListener('change', function () {
        own.hidden = sel.value !== 'other';
        put(sel.dataset.lossReason, sel.value);
        if (!own.hidden) own.focus();
      });
      // «Інше» → вписав свою (Enter або перейшов далі) — вона стає варіантом
      own.addEventListener('keydown', function (e) { if (e.key === 'Enter') own.blur(); });
      own.addEventListener('change', function () {
        var id = S.addCancelReason(own.value);
        if (!id) return;
        own.hidden = id !== 'other';
        own.value = '';
        put(sel.dataset.lossReason, id);
      });
    });
  }

  /** Розбір місяця: години, втрати, причини, хто, які уроки, і пів року. */
  V.finLoss = function (key) {
    var b = monthBounds(key);
    var r = S.lossReport(b.start, b.end);

    var hist = [];
    for (var i = 5; i >= 0; i--) {
      var hb = monthBounds(shiftMonth(b.key, -i));
      hist.push({ b: hb, r: S.lossReport(hb.start, hb.end) });
    }
    var maxH = Math.max(1, Math.max.apply(null, hist.map(function (h) { return h.r.lost.uah; })));
    var chart = hist.map(function (h) {
      var on = h.b.key === b.key, v = h.r.lost.uah;
      return '<button type="button" class="chart__col chart__col--btn' + (on ? ' is-on' : '') + '" ' +
        'data-act="fin-loss" data-arg="' + h.b.key + '" title="' + U.esc(monthTitle(h.b) + ': ' +
          hoursText(h.r.lost.min) + ' скасовано, відпрацьовано ' + hoursText(h.r.worked.min)) + '">' +
        '<span class="chart__top">' + (v ? U.esc(Math.round(v).toLocaleString('uk-UA').replace(/[   ]/g, ' ')) : '') + '</span>' +
        '<span class="chart__bar" style="height:' + barH(v ? Math.max(6, v / maxH * 100) : 3) +
          (v ? (on ? ';background:linear-gradient(180deg,#F59A9C,#E5484D)' : ';background:linear-gradient(180deg,#F8C3C4,#F08A8D)')
             : ';background:var(--line)') + '"></span>' +
        '<span class="chart__cap">' + U.MONTHS_NOM[h.b.m].slice(0, 3) + '</span></button>';
    }).join('');

    var body = '<div data-fin>' +
      finNav('fin-loss', function (k) { return k; }, b) +
      lossTiles(r) +
      '<div class="fin-h">Втрачено за пів року, ₴</div>' +
      '<div class="chart chart--mini">' + chart + '</div>' +
      (r.lost.n
        ? '<div class="fin-h">Чому скасовують</div><div data-loss-bars>' + lossBars(r.reasons, reasonName) + '</div>' +
          '<div class="fin-h">Хто скасовує</div>' + lossBars(r.students, function (x) {
            var st = S.get('students', x.id);
            return U.esc(st ? st.name : 'Видалений учень');
          }) +
          '<div class="fin-h">Скасовані й пропущені уроки</div>' + r.lessons.map(lossLine).join('')
        : '<div class="muted small" style="padding:12px 0">Цього місяця жоден урок не скасовано й не пропущено.</div>') +
      (r.partial ? '<div class="field__hint mt-2">Для частини уроків у валюті немає курсу — вони в гривнях не пораховані.</div>' : '') +
      '<div class="field__hint mt-2">«В останню мить» — скасовано менш ніж за добу до початку або учень не прийшов. ' +
        'Причину можна внести чи змінити тут, у рядку уроку.</div>' +
      '</div>';
    finShow('Скасовані уроки', monthTitle(b) + ' · години й гроші, у гривнях за курсом уроку', body);
    bindLossReasons(document.querySelector('#modal-root [data-fin]'), b);
  };

  V.financeActions = {
    'fin-month': function (arg) { V.finMonth(arg); },
    'fin-student': function (arg) { V.finStudent(arg); },
    'fin-loss': function (arg) { V.finLoss(arg); },
    'fin-channels': function (arg) { V.finChannels(arg); },
    'fin-channel': function (arg) { V.finChannel(arg); },
    'ch-set': function () { V.channelSet(); }
  };

  function financePies(mStart, mEnd, code) {
    /* Рахуємо в гривнях — інакше сектори різних валют не порівняти між
       собою. Показуємо в тій валюті, яку обрано перемикачем: частки від
       цього не змінюються, змінюється лише підпис. Якщо курсу обраної
       валюти немає, чесніше лишитися в гривнях, ніж ділити на здогад. */
    var RP = window.Rates;
    var shown = (code === 'UAH' || (RP && RP.get(code))) ? code : 'UAH';
    var rate = shown === 'UAH' ? 1 : RP.get(shown);
    var uah = function (v) { return U.money(Math.round(v / rate), shown); };
    var inCur = inWords(shown).toLowerCase();

    /* 1. Хто приносить дохід */
    var byStudent = {};
    S.paymentsBetween(mStart, mEnd).forEach(function (p) {
      // за курсом дня оплати, а не сьогоднішнім
      var v = S.uahOf(p, p.amount, S.paymentCur(p));
      if (v == null) return;
      byStudent[p.studentId] = (byStudent[p.studentId] || 0) + v;
    });
    // сектори натискаються: учень → його місяць, решта → увесь місяць по учнях
    var key = monthKey(mStart);
    var studentSlices = Object.keys(byStudent).map(function (id) {
      var s = S.get('students', id);
      return { label: s ? s.name : 'Видалений учень', value: byStudent[id], act: 'fin-student', arg: id + '|' + key };
    });

    var paidUah = studentSlices.reduce(function (a, s) { return a + s.value; }, 0);

    /* Кільце «Скільки вже зібрано» прибрано на прохання власника: не
       потрібне. Хто недоплатив за місяць, видно в «Звідки дохід»
       (стовпчик місяця). Кільце й картку «Борги» теж прибрано: не потрібні. */

    var cards = [];

    var p1 = C.donut(studentSlices, { size: 168, fmt: uah,
      centerTop: uah(paidUah), center: 'за місяць', othersAct: 'fin-month', othersArg: key });
    if (p1) {
      cards.push('<div class="card">' +
        '<div class="card-head"><div><h2 class="card-title">Хто приносить дохід</h2>' +
        '<div class="card-sub">оплати цього місяця, ' + U.esc(inCur) + ' за курсом</div></div></div>' +
        p1 + '</div>');
    }
    var byChannel = channelCard(mStart, mEnd, uah);
    if (byChannel) cards.push(byChannel);

    if (!cards.length) return '';
    return '<div class="grid grid--' + Math.min(3, cards.length) + ' mb-3">' +
      cards.join('') + '</div>';
  }

  V.finance = function (query) {
    var today = U.today();
    var mStart = new Date(today.getFullYear(), today.getMonth(), 1);
    var mEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    var pStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    var pEnd = new Date(today.getFullYear(), today.getMonth(), 0);

    /* Суми різних валют не складаються — сторінка показує одну обрану валюту */
    var codes = S.currenciesInUse();
    var code = (query && query.cur && codes.indexOf(query.cur) >= 0) ? query.cur : codes[0];

    var income = S.incomeBetween(mStart, mEnd, code);
    var prevIncome = S.incomeBetween(pStart, pEnd, code);
    var earned = S.earnedBetween(mStart, mEnd, code);
    var diff = prevIncome ? Math.round((income - prevIncome) / prevIncome * 100) : null;

    var studs = S.students().filter(function (s) { return S.curOf(s.id) === code; });
    /* Боржники — з архівними разом: людина пішла, а гроші лишились винні.
       Якби ми брали лише активних, борг зникав би з очей саме тоді, коли
       про нього найлегше забути. */
    var debts = S.debtors().filter(function (d) { return d.cur === code; })
      .map(function (d) { return { s: d.s, b: -d.debt }; });
    var totalDebt = U.sum(debts, function (x) { return -x.b; });

    var curChips = codes.length > 1
      ? '<div class="row row--wrap mb-3" style="gap:9px">' +
        '<span class="small muted" style="font-weight:650;margin-right:4px">Валюта:</span>' +
        codes.map(function (c) {
          var n = S.students().filter(function (s) { return S.curOf(s.id) === c; }).length;
          return '<button class="chip' + (c === code ? ' is-active' : '') + '" data-act="filter-cur" data-arg="' + c + '">' +
            U.symbol(c) + ' ' + c + ' <span style="opacity:.6">' + n + '</span></button>';
        }).join('') +
        '<span class="small muted cur-hint" style="margin-left:6px">картки й учні нижче — у цій валюті; ' +
        'дохід угорі й список оплат — усі валюти</span></div>'
      : '';

    /* Дохід за 6 місяців — усі валюти разом.

       Раніше стовпчик рахував лише вибрану валюту. Через це «дохід за
       місяць» у діаграмі не збігався з доходом за місяць у картці зверху:
       там усе разом, тут сама одна валюта. Питання «скільки я заробив у
       серпні» має одну відповідь, а не по одній на валюту.

       Минулі місяці переводяться за сьогоднішнім курсом — історичних у нас
       немає. Для «більше чи менше, ніж торік» цього досить, і про це
       сказано в підписі. */
    var RT = window.Rates;
    var chartCur = (RT && (code === 'UAH' || RT.get(code))) ? code : null;
    var chartPartial = false;

    function monthValue(ms, me) {
      if (!chartCur) return S.incomeBetween(ms, me, code);   // без курсу — чесно лише своя валюта
      var sum = S.incomeUAHBetween(ms, me);
      if (sum.partial) chartPartial = true;
      if (chartCur === 'UAH') return sum.uah;
      var rate = RT.get(chartCur);
      return rate ? sum.uah / rate : 0;
    }

    var months = [];
    for (var i = 5; i >= 0; i--) {
      var ms = new Date(today.getFullYear(), today.getMonth() - i, 1);
      var me = new Date(today.getFullYear(), today.getMonth() - i + 1, 0);
      months.push({ label: U.MONTHS_NOM[ms.getMonth()].slice(0, 3), value: monthValue(ms, me),
                    key: monthKey(ms), name: U.MONTHS_NOM[ms.getMonth()] });
    }
    var maxM = Math.max(1, Math.max.apply(null, months.map(function (m) { return m.value; })));
    var chart = months.map(function (m, idx) {
      var isCur = idx === months.length - 1;
      /* Раніше великі суми скорочувалися до «14к». Для питання «скільки я
         заробив» це та сама неповна цифра: округлення до тисяч ховає рівно
         те, за чим сюди дивляться. Показуємо число повністю, з пробілом між
         тисячами — воно вміщається. Пробіл нерозривний: у вузькому
         стовпчику телефона «14 500» інакше ламалось на два рядки. */
      var cap = !m.value ? '' : U.esc(Math.round(m.value).toLocaleString('uk-UA').replace(/[\u00A0\u202F ]/g, '\u00A0'));
      /* Місяць без доходу малювався такою ж смужкою, як і місяць з дрібною
         сумою, — виходило «щось було», хоча не було нічого. Порожній місяць
         тепер ледь помітна риска, і сплутати їх не можна. */
      var empty = !m.value;
      // стовпчик натискається: хто скільки приніс того місяця (V.finMonth)
      return '<button type="button" class="chart__col chart__col--btn" data-act="fin-month" data-arg="' + m.key + '" ' +
        'title="' + U.esc(m.name) + ': хто скільки приніс">' +
        '<span class="chart__top">' + cap + '</span>' +
        '<span class="chart__bar" style="height:' + barH(empty ? 3 : Math.max(6, (m.value / maxM) * 100)) +
        (empty ? ';background:var(--line)' : (isCur ? '' : ';background:linear-gradient(180deg,#9CC0FF,#6E9DFF)')) + '"></span>' +
        '<span class="chart__cap">' + m.label + '</span></button>';
    }).join('');

    /* Усі оплати, незалежно від валюти.

       Раніше цей список теж слухався перемикача валют — і виходила пастка:
       людина «прибрала всі оплати за місяць», а дохід угорі лишався, бо
       доларових оплат у списку просто не було видно. Картки поруч рахують
       одну валюту (їх не скласти), а список — це те, чим перевіряють, що
       саме надійшло. Сума в кожному рядку зі своїм знаком. */
    var recent = U.sortBy(S.db().payments.slice(),
      function (p) { return p.date; }, true).slice(0, 12);

    var rows = studs.map(function (s) {
      var bal = S.balance(s.id);
      var paid = S.paidOf(s.id);
      var done = S.lessonsOf(s.id).filter(function (l) { return l.status === 'done'; }).length;
      return '<tr>' +
        '<td><button class="row" data-act="student-open" data-arg="' + s.id + '" ' +
        'style="border:0;background:none;cursor:pointer;padding:0;gap:10px">' + C.avatar(s, 32) +
        '<span style="font-weight:650">' + U.esc(s.name) + '</span></button></td>' +
        '<td class="num">' + U.money(s.price, code) + '</td>' +
        '<td class="num">' + done + '</td>' +
        '<td class="num">' + U.money(paid, code) + '</td>' +
        '<td class="num" style="color:' + (bal < 0 ? 'var(--red)' : bal > 0 ? 'var(--green)' : 'var(--muted)') + '">' +
        U.money(bal, code) + '</td>' +
        '<td class="right"><button class="btn btn--soft btn--sm" data-act="pay-add" data-arg="' + s.id + '">' +
        icon('plus', 14) + 'Оплата</button></td>' +
        '</tr>';
    }).join('');

    return C.hero({
      short: true,
      title: 'Фінанси',
      sub: U.MONTHS_NOM[today.getMonth()] + ' ' + today.getFullYear() +
        (codes.length > 1 ? ' · ' + U.symbol(code) + ' ' + code : ''),
      actions: [
        { label: 'Вивантажити', icon: 'download', act: 'pay-export' },
        { label: 'Записати оплату', icon: 'plus', act: 'pay-add', solid: true }
      ]
    }) +

    '<div class="page">' +
      curChips +
      totalIncomeCard(mStart, mEnd, pStart, pEnd) +
      '<div class="grid grid--4 mb-3">' +
        C.stat('Надійшло за місяць', U.money(income, code),
          diff != null ? (diff >= 0 ? '↑ ' : '↓ ') + Math.abs(diff) + '% до минулого' : 'перший місяць',
          'wallet', 'green') +
        C.stat('Проведено уроків на', U.money(earned, code), 'нарахована вартість', 'book') +
        C.stat('Заборгованість', U.money(totalDebt, code),
          debts.length ? U.pl(debts.length, 'учень', 'учні', 'учнів') : 'усі розрахувались',
          'alert', totalDebt ? 'red' : 'green') +
        C.stat('Середній чек', U.money(studs.length ? U.sum(studs, function (s) { return s.price; }) / studs.length : 0, code),
          'за урок', 'chart', 'violet') +
      '</div>' +

      lossCard(mStart, mEnd) +

      financePies(mStart, mEnd, code) +

      // картку «Борги» поруч прибрано на прохання власника — графік на всю ширину
      '<div class="mb-3">' +
        '<div class="card">' +
          '<div class="card-head"><div><h2 class="card-title">Дохід за півроку</h2>' +
          /* Валюту треба назвати. Стовпчики рахують лише вибрану, і без
             підпису «281» під карткою, де написано «$321», читається як
             розбіжність, хоча це просто різні речі: тут долари, там усе
             разом за курсом. */
          '<div class="card-sub">' +
          (chartCur
            ? 'усі валюти разом за курсом свого місяця, ' + U.esc(inWords(chartCur).toLowerCase())
            : 'сума отриманих оплат по місяцях, ' + U.esc(inWords(code).toLowerCase())) +
          '</div></div></div>' +
          '<div class="chart chart--wide">' + chart + '</div>' +
          (chartPartial
            ? '<div class="field__hint mt-2">Для якоїсь із валют немає курсу — ці оплати ' +
              'у стовпчики не входять. Курс можна вписати вручну в Налаштуваннях.</div>'
            : '') +
        '</div>' +
      '</div>' +

      foldHead('balances', true, 'mb-3', 'Баланси учнів', 'оплачено мінус вартість проведених уроків') +
        '<div style="overflow-x:auto" tabindex="0"><table class="tbl tbl--bal">' +
          '<thead><tr><th>Учень</th><th class="num">Ціна</th><th class="num">Уроків</th>' +
          '<th class="num">Сплачено</th><th class="num">Баланс</th><th><span class="sr-only">Дії</span></th></tr></thead>' +
          '<tbody>' + (rows || '<tr><td colspan="6" class="center muted" style="padding:30px">Немає учнів</td></tr>') + '</tbody>' +
        '</table></div>' +
      '</details>' +

      /* Згорнуто: майже всі рядки кабінет пише сам («Оплата за урок …»),
         а підсумки вже вище. Лишилось для перевірки й правки окремої
         оплати — тому за одним натиском, а не прибрано. */
      foldHead('payments', false, '', 'Останні оплати', 'усі валюти разом — тут видно кожну оплату') +
        '<div style="overflow-x:auto" tabindex="0"><table class="tbl tbl--pays6">' +
          '<thead><tr><th>Дата</th><th>Учень</th><th>Спосіб</th><th>Коментар</th><th class="num">Сума</th><th><span class="sr-only">Дії</span></th></tr></thead>' +
          '<tbody>' + (recent.length ? recent.map(function (p) {
            var s = S.get('students', p.studentId);
            return '<tr><td class="nowrap">' + U.fmtDate(p.date) + '</td>' +
              '<td>' + U.esc(s ? s.name : '—') + '</td>' +
              '<td>' + C.badge(p.method || '—', 'badge--grey') + '</td>' +
              '<td class="muted small">' + U.esc(p.note || '') + '</td>' +
              '<td class="num">' + U.money(p.amount, S.paymentCur(p)) + '</td>' +
              '<td class="right"><button class="icon-btn" data-act="pay-edit" data-arg="' + p.id + '">' +
              icon('edit', 16) + '</button></td></tr>';
          }).join('') : '<tr><td colspan="6" class="center muted" style="padding:30px">Оплат ще не було</td></tr>') + '</tbody>' +
        '</table></div>' +
      '</details>' +
    '</div>';
  };

  /* ============================================================
     Матеріали
     ============================================================ */

  /* ============================================================
     Моє: власна математика
     ============================================================

     Те, у чому репетитор розбирається сам. Окремо від учнів навмисно:
     інакше власна справа лізла б у розклад, фінанси й портал учня.
     Дошка тут та сама, що й на уроці — з усіма фігурами й побудовами. */

  V.deskCycle = function (id) {
    var order = ['open', 'stuck', 'done'];
    var d = S.get('desk', id);
    if (!d) return;
    var next = order[(order.indexOf(d.status || 'open') + 1) % order.length];
    S.update('desk', id, { status: next });
    U.toast(S.DESK_STATUS[next].label);
    App.render();
  };

  /* ============================================================
     Аркуш теорії
     ============================================================

     Окремий екран, а не вікно поверх списку. Аркуш читають: із нього
     згадують правило посеред уроку, його показують учневі, його друкують.
     Вікно для цього затісне, і його не надрукуєш. */

  V.sheet = function (id, query) {
    /* Усі аркуші разом — це довідник, а не двадцять окремих сторінок. Тому
       ліворуч завжди повний перелік тем, і перемикання між ними не веде
       назад у бібліотеку: посеред уроку згадують не «де лежав аркуш», а
       «де там про логарифми». */
    var all = S.db().materials.filter(function (m) { return m.type === 'theory'; });

    if (!all.length) {
      return '<div class="page"><div class="card">' +
        C.empty('book', 'No cheat sheets yet',
          'They are added in one click: topics, sections, formulas and examples in English.',
          '<button class="btn btn--primary" data-act="mat-add-theory">' +
          icon('book', 16) + 'Add cheat sheets</button>') +
        '</div></div>';
    }

    var m = (id && S.get('materials', id)) || all[0];
    if (m.type !== 'theory') m = all[0];

    /* Пошук по всьому довіднику, а не по відкритій темі.

       Посеред уроку потрібне не «гортати двадцять одну тему», а «де там
       різниця квадратів». Тому шукаємо в назвах розділів, підписах,
       поясненнях і в самому записі формули: «a^2 - b^2» знаходиться так
       само, як і «difference of squares». */
    var q = String((query && query.q) || '').trim();
    var ql = q.toLowerCase();

    var found = [];
    if (ql.length > 1) {
      all.forEach(function (sh) {
        (sh.rules || []).forEach(function (r) {
          var hay = [r.group, r.title, r.note, r.formula, r.example, sh.title]
            .join(' ').toLowerCase();
          if (hay.indexOf(ql) >= 0) found.push({ sheet: sh, rule: r });
        });
      });
    }

    /* Однакові назви позначаємо. Тема-близнюк у переліку — це майже завжди
       залишок: щось завели двічі, потім правили лише одну копію, а друга
       так і лежить і збиває з пантелику. Мовчки прибирати не можна — раптом
       вони різні всередині, — але сказати про це варто. */
    var seen = {};
    all.forEach(function (x) {
      var k = (x.title || '').toLowerCase().trim();
      seen[k] = (seen[k] || 0) + 1;
    });

    var nav = all.map(function (x, n) {
      var dup = seen[(x.title || '').toLowerCase().trim()] > 1;
      return '<button class="ref__t' + (x.id === m.id ? ' is-on' : '') +
        '" data-act="sheet-open" data-arg="' + x.id + '"' +
        (dup ? ' title="Another topic has the same title"' : '') + '>' +
        '<span class="ref__n">' + (n + 1) + '.</span>' +
        '<span class="truncate">' + Frac.html(x.title || 'Untitled') + '</span>' +
        (dup ? '<span class="ref__dup" title="Duplicate title">2</span>' : '') +
        icon('chevronR', 14) + '</button>';
    }).join('');

    var dupNow = seen[(m.title || '').toLowerCase().trim()] > 1;

    /* Готовий довідник поповнюється з оновленнями програми, а бібліотека —
       ні: вона ваша, і мовчки дописувати в неї не можна. Але й мовчати теж
       не можна. Раніше про нову тему дізнавалися, лише повторно натиснувши
       «Завантажити довідник», — тобто випадково. */
    var missing = (window.SHEETS_DATA || []).filter(function (sh) {
      return !seen[(sh.title || '').toLowerCase().trim()];
    });

    /* Тема могла не зʼявитися, а доповнитися: у готовому довіднику додалися
       схеми графіків, а копія в бібліотеці лишилась як була. Порівнюємо за
       кількістю блоків — цього досить, щоб помітити поповнення, і при цьому
       не чіпаємо теми, які ви правили самі під себе. */
    var builtin = {};
    (window.SHEETS_DATA || []).forEach(function (sh) {
      builtin[(sh.title || '').toLowerCase().trim()] = sh;
    });

    var fresh = builtin[(m.title || '').toLowerCase().trim()];
    var canRefresh = !!(fresh && (fresh.rules || []).length > (m.rules || []).length);

    var grown = all.filter(function (x) {
      var b = builtin[(x.title || '').toLowerCase().trim()];
      return b && (b.rules || []).length > (x.rules || []).length;
    });

    var rules = m.rules || [];

    /* Правила згруповані так само, як їх і читають: «Властивості степеня»,
       «Особливі випадки». Група — картка з шапкою, всередині блоки.
       Порядок груп той, у якому їх вписали: теорію викладають послідовно. */
    var groups = [];
    var byName = {};
    rules.forEach(function (r) {
      var g = r.group || '';
      if (!byName[g]) { byName[g] = { name: g, items: [] }; groups.push(byName[g]); }
      byName[g].items.push(r);
    });

    function fx(v) { return window.MathFmt ? MathFmt.render(v) : ''; }

    function block(r) {
      var k = r.kind || 'rule';

      /* Пари — рядок таблиці: похідна, первісна, період. Ліворуч те, що
         шукають, праворуч відповідь. */
      if (k === 'pair') {
        return '<div class="blk-pair"><div>' + fx(r.formula) + '</div>' +
               '<div>' + fx(r.example) + '</div></div>';
      }
      if (k === 'warn') {
        return '<div class="blk-warn">' + icon('alert', 15) +
               '<span>' + Frac.html(r.note || '') + '</span></div>';
      }
      /* Довідка — те саме світло-блакитне поле, але без знаку оклику.
         Різниця не косметична: попередження каже «тут помиляються», а
         довідка просто уточнює. Якби вони виглядали однаково, знак оклику
         швидко перестав би щось означати. */
      if (k === 'info') {
        return '<div class="blk-info">' +
               (r.title ? '<b>' + Frac.html(r.title) + '</b> — ' : '') +
               Frac.html(r.note || '') + '</div>';
      }
      if (k === 'text') {
        return '<div class="blk-text">' + Frac.html(r.note || '') + '</div>';
      }
      if (k === 'item') {
        return '<div class="blk-item">' + icon('chevronR', 13) +
               '<span>' + Frac.html(r.note || '') + '</span></div>';
      }
      /* Схема графіка. Назва форми лежить у полі формули: там уже є поле,
         і заводити ще одне заради одного слова не варто. */
      if (k === 'plot') {
        var svg = window.MathFmt ? MathFmt.plot((r.formula || '').trim()) : '';
        if (!svg) return '';
        return '<div class="blk-plot">' + svg +
               (r.note ? '<div class="blk-plot__c">' + Frac.html(r.note) + '</div>' : '') +
               '</div>';
      }

      return (r.title ? '<div class="blk-h">' + Frac.html(r.title) + '</div>' : '') +
        (r.note ? '<div class="blk-text">' + Frac.html(r.note) + '</div>' : '') +
        (r.formula ? '<div class="blk-f">' + fx(r.formula) + '</div>' : '') +
        (r.example ? '<div class="blk-e">' + fx(r.example) + '</div>' : '');
    }

    var cards = groups.map(function (g) {
      return '<div class="gcard">' +
        (g.name ? '<div class="gcard__h">' + Frac.html(g.name) + '</div>' : '') +
        '<div class="gcard__b">' + g.items.map(block).join('') + '</div>' +
        '</div>';
    }).join('');

    /* Шпаргалки англомовні — і вся сторінка англійською: заголовки,
       кнопки й підказки. Українські написи поруч з англійськими формулами
       читались як дві різні програми на одному екрані. Тема з
       «Матеріалів» (вона українська) показується англійською назвою. */
    var TOPIC_EN = {
      'Числа і вирази': 'Numbers and expressions', 'Функції та графіки': 'Functions and graphs',
      'Рівняння і нерівності': 'Equations and inequalities', 'Тригонометрія': 'Trigonometry',
      'Числові послідовності': 'Sequences', 'Похідна та її застосування': 'Derivatives',
      'Інтеграл і первісна': 'Integrals', 'Комбінаторика, ймовірність, статистика': 'Combinatorics, probability, statistics'
    };
    function plEn(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
    var topicEn = TOPIC_EN[m.topic] || (/[А-Яа-яІіЇїЄєҐґ]/.test(m.topic || '') ? '' : m.topic);

    return '<div class="ref" lang="en">' +
      '<div class="ref__bar">' +
        '<button class="btn btn--ghost btn--sm" data-act="nav" data-arg="#/reference">' +
          icon('arrowLeft', 15) + 'Formula base</button>' +
        '<div class="ref__title">Cheat sheets</div>' +
        '<div class="ref__count">' + plEn(all.length, 'topic', 'topics') + '</div>' +
        '<input class="ref__q" data-ref-q type="search" placeholder="Find a rule…" ' +
          'value="' + U.esc(q) + '" autocomplete="off" enterkeyhint="search" autocapitalize="off" autocorrect="off" spellcheck="false">' +
        '<button class="btn btn--ghost btn--sm" data-act="sheet-print">' +
          icon('download', 15) + 'Print</button>' +
        '<button class="btn btn--ghost btn--sm" data-act="mat-edit" data-arg="' + m.id + '">' +
          icon('edit', 15) + 'Edit</button>' +
        (canRefresh
          ? '<button class="btn btn--ghost btn--sm" data-act="sheet-refresh" data-arg="' + m.id + '">' +
            icon('refresh', 15) + 'Update topic</button>'
          : '') +
        '<button class="btn btn--ghost btn--sm" data-act="sheet-del" data-arg="' + m.id + '">' +
          icon('trash', 15) + 'Delete topic</button>' +
      '</div>' +

      '<div class="ref__body">' +
        '<nav class="ref__nav">' + nav + '</nav>' +
        '<div class="ref__main">' +
          '<div class="ref__h">' +
            (ql.length > 1
              ? U.esc(q) + '<span class="ref__sub">' + plEn(found.length, 'result', 'results') + '</span>'
              : Frac.html(m.title || '') +
                (topicEn ? '<span class="ref__sub">' + Frac.html(topicEn) + '</span>' : '')) +
          '</div>' +
          (missing.length
            ? '<div class="ref__new">' +
              '<div style="flex:1;min-width:0">' +
                '<b>' + (missing.length === 1
                  ? 'A new topic in the built-in cheat sheets'
                  : plEn(missing.length, 'new topic', 'new topics') + ' in the built-in cheat sheets') +
                '</b><br>' +
                Frac.html(missing.map(function (x) { return x.title; }).join(', ')) +
              '</div>' +
              '<button class="btn btn--primary btn--sm" data-act="mat-add-theory">' +
              icon('plus', 15) + 'Add</button>' +
              '</div>'
            : '') +

          (grown.length
            ? '<div class="ref__new">' +
              '<div style="flex:1;min-width:0">' +
                '<b>' + plEn(grown.length, 'topic was', 'topics were') +
                ' extended in the built-in cheat sheets</b><br>' +
                Frac.html(grown.map(function (x) { return x.title; }).slice(0, 6).join(', ')) +
                (grown.length > 6 ? ' and others' : '') +
              '</div>' +
              '<button class="btn btn--primary btn--sm" data-act="sheets-refresh-all">' +
              icon('refresh', 15) + 'Update all</button>' +
              '</div>'
            : '') +
          (dupNow
            ? '<div class="blk-warn mb-3">' + icon('alert', 15) +
              '<span>There is another topic with this title. Compare them and remove the extra one — ' +
              'the “Delete topic” button at the top.</span></div>'
            : '') +
          (m.note ? '<div class="blk-text mb-3">' + Frac.html(m.note) + '</div>' : '') +
          (ql.length > 1
            ? (found.length
                ? '<div class="sheet">' +
                  found.slice(0, 60).map(function (x) {
                    return '<div class="gcard">' +
                      '<button class="gcard__h gcard__h--go" data-act="sheet-open" data-arg="' +
                        x.sheet.id + '">' + Frac.html(x.sheet.title) +
                        '<span class="gcard__grp">' + Frac.html(x.rule.group || '') + '</span></button>' +
                      '<div class="gcard__b">' + block(x.rule) + '</div>' +
                      '</div>';
                  }).join('') + '</div>' +
                  (found.length > 60
                    ? '<div class="blk-text mt-2">Showing the first 60 of ' + found.length +
                      '. Refine your search.</div>' : '')
                : '<div class="card">' + C.empty('search', 'Nothing found',
                    'Try a shorter query — the search looks both in the text and in the formulas themselves.') +
                  '</div>')
            : groups.length
              ? '<div class="sheet">' + cards + '</div>'
              : '<div class="card">' + C.empty('book', 'No rules yet',
                  'Open the editor and add the first one.') + '</div>') +
        '</div>' +
      '</div>' +
      '</div>';
  };

  /* Тренажер за підручниками: полиця в «Моє» і власні сторінки. Його код довантажується, коли відкрили щось із
     цього, і ставить на місце цих заглушок своє (views-trainer.js); доти тут порожнє місце тієї самої висоти. */
  V.trainerActions = {};
  V.trainerShelf = function () { return '<section class="card tr-shelf" data-tr-shelf></section>'; };
  V.trainer = function () { return '<div class="page">' + V.trainerShelf() + '</div>'; };
  V.mountTrainer = function (route) {
    if (!/^(desk|trainer)$/.test(route.parts[0])) return;
    var at = location.hash;
    // перший рендер іде ще посеред app.js, а window.App зʼявляється в кінці файлу — тож на мить пізніше
    Promise.resolve().then(function () { return App.need('trainer'); }).then(function () { if (location.hash === at) App.render(); }, function () {
      var box = document.querySelector('[data-tr-shelf]');
      if (box) box.innerHTML = C.empty('alert', 'Тренажер не відкрився', 'Немає звʼязку, а цієї версії тренажера ще немає на пристрої.', '<button class="btn btn--primary" data-act="board-retry">Спробувати ще</button>');
    });
  };

  V.desk = function (query) {
    var tag = (query && query.tag) || '';
    var all = S.deskItems();
    var list = tag ? all.filter(function (d) { return d.tag === tag; }) : all;

    var tags = [];
    all.forEach(function (d) { if (d.tag && tags.indexOf(d.tag) < 0) tags.push(d.tag); });

    var chips = tags.length
      ? '<div class="row row--wrap mb-3" style="gap:9px">' +
        '<button class="chip' + (tag ? '' : ' is-active') + '" data-act="filter-tag" data-arg="">' +
        'Усі <span style="opacity:.6">' + all.length + '</span></button>' +
        tags.map(function (t) {
          return '<button class="chip' + (tag === t ? ' is-active' : '') +
            '" data-act="filter-tag" data-arg="' + U.esc(t) + '">' + U.esc(t) + '</button>';
        }).join('') + '</div>'
      : '';

    var cards = list.map(function (d) {
      var meta = S.DESK_STATUS[d.status] || S.DESK_STATUS.open;
      var bs = S.boardStats(d.id);
      return '<div class="card desk">' +
        '<div class="row" style="gap:10px;align-items:flex-start">' +
          '<div style="flex:1;min-width:0">' +
            '<div class="desk__t">' + Frac.html(d.title || 'Без назви') + '</div>' +
            '<div class="row row--wrap" style="gap:7px;margin-top:7px">' +
              C.badge(meta.label, meta.badge) +
              (d.tag ? '<span class="muted small">' + U.esc(d.tag) + '</span>' : '') +
              (bs && !bs.empty
                ? '<span class="muted small">' + U.pl(bs.slides, 'слайд', 'слайди', 'слайдів') + '</span>'
                : '<span class="muted small">дошка порожня</span>') +
            '</div>' +
          '</div>' +
          '<button class="icon-btn" data-act="desk-status" data-arg="' + d.id + '" ' +
            'title="Змінити стан">' + icon('check', 16) + '</button>' +
          '<button class="icon-btn" data-act="desk-edit" data-arg="' + d.id + '" ' +
            'title="Редагувати">' + icon('edit', 16) + '</button>' +
        '</div>' +
        // довга нотатка згорнута до кількох рядків; дотик — розгорнути
        (d.note ? '<div class="desk__n" data-act="note-more">' + Frac.html(d.note) + '</div>' : '') +

        /* Посилання й файли просто в картці, а не за ще одним натисканням:
           до справи повертаються саме по них — відкрити розділ підручника
           чи перечитати конспект. */
        ((d.links || []).length || (d.files || []).length
          ? '<div class="file-strip mt-2" style="border:0;padding:0">' +
            clampRows((d.links || []).map(function (l) {
              return '<a class="file-row" href="' + U.esc(l.url) + '" target="_blank" rel="noopener">' +
                '<span class="file-row__i">' + icon('link', 15) + '</span>' +
                '<span class="file-row__n truncate">' + (l.title ? Frac.html(l.title) : U.esc(prettyUrl(l.url))) + '</span></a>';
            }).concat((d.files || []).map(function (fl) {
              return '<button class="file-row" data-act="desk-file" data-arg="' + U.esc(fl.key) + '">' +
                '<span class="file-row__i">' + icon('file', 15) + '</span>' +
                '<span class="file-row__n truncate">' + U.esc(fl.name || 'файл') + '</span></button>';
            })), 4) +
            '</div>'
          : '') +

        '<button class="btn btn--soft btn--block mt-2" data-act="desk-open" data-arg="' + d.id + '">' +
          icon('board', 16) + 'Розбиратися на дошці</button>' +
      '</div>';
    }).join('');

    return C.hero({
      short: true,
      title: 'Моє',
      sub: 'математика, у якій розбираюся сам',
      actions: [{ label: 'Нова справа', icon: 'plus', act: 'desk-add', solid: true }]
    }) +

    '<div class="page">' + V.trainerShelf() + chips +
      (list.length
        ? '<div class="grid grid--auto">' + cards + '</div>'
        : '<div class="card">' + C.empty('compass', 'Тут порожньо',
            'Місце для власної математики: тема, у якій хочеться розібратися, ' +
            'задача, що не піддалася, ідея для уроку. У кожної справи своя дошка — ' +
            'та сама, що й на уроці, з фігурами й побудовами.',
            '<button class="btn btn--primary" data-act="desk-add">' +
            icon('plus', 16) + 'Створити першу</button>') + '</div>') +
    '</div>';
  };

  // розгорнуті групи «Матеріалів»: тема → true/false
  var matOpen = {};
  /* Картки «Фінансів», які згортаються за заголовком: ключ → розгорнута.
     Памʼятається між входами: що згорнув, те й лишається згорнутим, а
     після правки оплати сторінка малюється наново й не закриває список. */
  var FOLDS = 'mathhub.folds';
  var folds = (function () {
    try { return JSON.parse(localStorage.getItem(FOLDS)) || {}; } catch (e) { return {}; }
  })();
  function foldOpen(key, byDefault) {
    return Object.prototype.hasOwnProperty.call(folds, key) ? !!folds[key] : byDefault;
  }
  /** Початок картки, що згортається; закрити — '</details>'. */
  function foldHead(key, byDefault, cls, title, sub) {
    return '<details class="card card--pad0 fold ' + cls + '" data-fold="' + key + '"' +
      (foldOpen(key, byDefault) ? ' open' : '') + '>' +
      '<summary class="card-head fold__h" style="padding:22px 24px;margin:0">' +
        '<div><h2 class="card-title">' + title + '</h2>' +
        '<div class="card-sub">' + sub + '</div></div>' +
        icon('chevronR', 18) +
      '</summary>';
  }
  // подія toggle не спливає, тому ловимо на етапі занурення
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || !d.classList) return;
    if (d.classList.contains('mat-group')) matOpen[d.getAttribute('data-mg')] = d.open;
    if (d.classList.contains('fold')) {
      folds[d.getAttribute('data-fold')] = d.open;
      try { localStorage.setItem(FOLDS, JSON.stringify(folds)); } catch (er) {}
    }
  }, true);

  /* Довгий перелік файлів — перші кілька, решта за кнопкою. Картка з
     41 файлом розтягувалась на три екрани телефона, і до наступного
     матеріалу доводилося гортати через неї. */
  function clampRows(rows, limit) {
    if (rows.length <= limit + 1) return rows.join('');
    return rows.slice(0, limit).join('') +
      '<div class="more-rows" hidden>' + rows.slice(limit).join('') + '</div>' +
      '<button class="more-btn" data-act="more-rows">' + icon('chevronD', 15) +
        'Показати ще ' + (rows.length - limit) + '</button>';
  }

  /* Посилання без назви показуємо читабельно: «uk.wikipedia.org/wiki/Теорема_Безу»,
     а не «https://uk.wikipedia.org/wiki/%D0%A2%D0%B5…». */
  function prettyUrl(u) {
    var s = String(u || '');
    try { s = decodeURI(s); } catch (e) { /* зіпсоване кодування — лишаємо як є */ }
    return s.replace(/^https?:\/\/(www\.)?/, '');
  }

  V.materials = function (query) {
    var topic = query.topic || '';
    var all = S.db().materials;
    var list = topic ? all.filter(function (m) { return m.topic === topic; }) : all;

    var topics = [];
    all.forEach(function (m) { if (topics.indexOf(m.topic) < 0) topics.push(m.topic); });

    var chips = '<button class="chip' + (topic ? '' : ' is-active') + '" data-act="filter-topic" data-arg="">' +
      'Усі <span style="opacity:.6">' + all.length + '</span></button>' +
      topics.map(function (t) {
        return '<button class="chip' + (topic === t ? ' is-active' : '') + '" data-act="filter-topic" data-arg="' +
          U.esc(t) + '">' + Frac.html(t) + '</button>';
      }).join('');

    var typeIcon = { link: 'link', file: 'file', note: 'note', theory: 'book' };
    var typeLabel = { link: 'Посилання', file: 'Файл', note: 'Нотатка', theory: 'Аркуш теорії' };

    function fileSize(n) {
      if (!n) return '';
      return n < 1024 ? n + ' Б'
           : n < 1048576 ? Math.round(n / 1024) + ' КБ'
           : (n / 1048576).toFixed(1) + ' МБ';
    }

    function card(m) {
      var files = m.files || [];
      return '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="row" style="gap:12px;align-items:flex-start">' +
          '<div class="quick__icon" style="width:38px;height:38px">' + icon(typeIcon[m.type] || 'file', 19) + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div style="font-weight:700;font-size:15px;line-height:1.35">' + Frac.html(m.title) + '</div>' +
            '<div class="small muted" style="margin-top:3px">' + U.esc(typeLabel[m.type] || '') +
            (files.length ? ' · ' + U.pl(files.length, 'файл', 'файли', 'файлів') : '') + '</div>' +
          '</div>' +
          '<button class="icon-btn" data-act="mat-edit" data-arg="' + m.id + '">' + icon('edit', 16) + '</button>' +
        '</div>' +
        (m.note ? '<div class="small muted pre-wrap" style="line-height:1.55">' + Frac.html(m.note) + '</div>' : '') +
        (files.length
          ? '<div class="file-list">' + clampRows(files.map(function (f) {
              return '<button class="file-row" data-act="mat-file" data-arg="' + U.esc(f.key) + '">' +
                '<span class="file-row__i">' + icon('file', 15) + '</span>' +
                '<span class="file-row__n">' + U.esc(f.name || 'файл') + '</span>' +
                '<span class="small muted spacer">' + fileSize(f.size) + '</span>' +
                '<span class="file-row__d">' + icon('download', 15) + '</span>' +
              '</button>';
            }), 4) + '</div>'
          : '') +
        /* Аркуш показуємо не списком назв, а тим, заради чого його й
           заводили, — самими формулами. Три перші вистачає, щоб упізнати. */
        (m.type === 'theory' && (m.rules || []).length
          ? '<div class="mat-peek">' +
            (m.rules || []).slice(0, 3).map(function (r) {
              return '<div class="mat-peek__r">' + (window.MathFmt ? MathFmt.render(r.formula) : '') + '</div>';
            }).join('') +
            ((m.rules || []).length > 3
              ? '<div class="small muted">і ще ' + ((m.rules || []).length - 3) + '</div>' : '') +
            '</div>' +
            '<button class="btn btn--soft btn--sm" data-act="sheet-open" data-arg="' + m.id + '" ' +
            'style="align-self:flex-start">' + icon('board', 15) + 'Відкрити аркуш</button>'
          : '') +

        (m.url ? '<a class="btn btn--soft btn--sm" href="' + U.esc(m.url) + '" target="_blank" rel="noopener" ' +
          'style="align-self:flex-start">' + icon('link', 15) + 'Відкрити</a>' : '') +
        '</div>';
    }

    /* Групуємо за підтемами: бібліотека швидко росте, і суцільна сітка
       перестає читатися вже на двох десятках карток. */
    var groups = [];
    list.forEach(function (m) {
      var t = m.topic || 'Загальне';
      var g = groups.filter(function (x) { return x.topic === t; })[0];
      if (!g) { g = { topic: t, items: [] }; groups.push(g); }
      g.items.push(m);
    });
    groups.sort(function (a, b) { return a.topic.localeCompare(b.topic, 'uk'); });

    /* Групи розгортаються. На телефоні — згорнуті: перелік тем читається
       одним екраном, а не через десять екранів карток. Що розгорнули, те
       й лишається розгорнутим, поки кабінет відкритий. */
    var phone = window.innerWidth <= 640;
    var cards = list.length
      ? groups.map(function (g) {
          var open = Object.prototype.hasOwnProperty.call(matOpen, g.topic)
            ? matOpen[g.topic] : (!phone || groups.length === 1);
          return '<details class="mat-group" data-mg="' + U.esc(g.topic) + '"' + (open ? ' open' : '') + '>' +
            '<summary class="mat-group__h">' + icon('chevronR', 15) + '<span class="truncate">' + Frac.html(g.topic) + '</span>' +
            '<span class="mat-group__n">' + g.items.length + '</span>' +
            '<button type="button" class="mat-group__add" data-act="mat-add" data-arg="' + U.esc(g.topic) + '" ' +
              'title="Додати матеріал у «' + U.esc(g.topic) + '»" aria-label="Додати матеріал у «' + U.esc(g.topic) + '»">' +
              icon('plus', 15) + '<span>Додати</span></button></summary>' +
            '<div class="grid grid--auto">' + g.items.map(card).join('') + '</div>' +
          '</details>';
        }).join('')
      : C.empty('folder', 'Бібліотека порожня',
          'Складіть сюди посилання, файли й методичні нотатки, щоб не шукати їх щоразу.',
          '<button class="btn btn--primary" data-act="mat-add">' + icon('plus', 16) + 'Додати матеріал</button>');

    return C.hero({
      short: true,
      title: 'Матеріали',
      sub: U.pl(all.length, 'матеріал', 'матеріали', 'матеріалів') + ' у бібліотеці',
      /* «Завантажити довідник» звідси прибрано: довідником тепер є база
         формул, а англійські шпаргалки завантажуються на своїй сторінці. */
      actions: [
        // обрано категорію — новий матеріал одразу в неї
        { label: 'Додати матеріал', icon: 'plus', act: 'mat-add', arg: topic, solid: true }
      ]
    }) +

    '<div class="page">' +
      '<div class="row row--wrap mb-3" style="gap:9px">' + chips + '</div>' +
      cards +
    '</div>';
  };

  /* ============================================================
     Налаштування
     ============================================================ */

  function syncOn() {
    return !!(window.Cloud && window.Cloud.available() && window.Cloud.signedIn());
  }

  /* Людські підписи станів синхронізації. */
  var SYNC_TEXT = {
    off:       ['muted',  'не налаштована'],
    signedout: ['warn',   'потрібен вхід'],
    idle:      ['ok',     'усе збережено'],
    syncing:   ['muted',  'зберігаю…'],
    offline:   ['warn',   'немає інтернету — зміни поїдуть пізніше'],
    error:     ['err',    'не вдалося зберегти на сервер']
  };

  V.syncStatusHtml = function () {
    var st = (window.Cloud ? window.Cloud.status() : { state: 'off' });
    var pair = SYNC_TEXT[st.state] || SYNC_TEXT.off;
    var extra = '';
    // new Date(...) обов'язковий: U.toDate читає рядки як місцевий час
    // (так зберігаються дати уроків), а тут час приходить у UTC — без цього
    // показувало б на 3 години раніше
    if (st.state === 'idle' && st.lastSync) extra = ' · ' + U.fmtDateTime(new Date(st.lastSync));
    else if (st.detail) extra = ' · ' + st.detail;
    return '<span class="sync-dot sync-dot--' + pair[0] + '"></span>' +
      '<span class="small">' + U.esc(pair[1] + extra) + '</span>';
  };

  /* Акаунт — одна картка на видноті. Як у Miro: людина бачить, що вона
     увійшла й що все зберігається саме, і більше про це не думає. */
  V.accountCard = function () {
    var Cl = window.Cloud;
    if (!Cl || !Cl.available() || !Cl.signedIn()) return V.syncCard();   // форма входу
    var st = Cl.status();
    return '<div class="card">' +
      '<div class="card-head"><div><h2 class="card-title">Акаунт</h2>' +
      '<div class="card-sub">усе зберігається на сервері саме</div></div></div>' +
      '<div class="guard guard--on"><span class="guard__dot"></span><span>Ви увійшли як <b>' +
        U.esc(st.email || '') + '</b>. Учні, розклад, дошки й задачі лежать на сервері й однакові ' +
        'на всіх пристроях — нічого зберігати чи синхронізувати не треба.</span></div>' +
      '<div class="row mt-2" style="gap:8px">' +
        '<button class="btn btn--ghost btn--sm" data-act="account-password">' + icon('edit', 15) + 'Змінити пароль</button>' +
        '<button class="btn btn--ghost btn--sm" data-act="sync-signout">Вийти</button>' +
      '</div>' +
      '</div>';
  };

  V.syncCard = function () {
    var Cl = window.Cloud;
    var head = '<div class="card-head"><div><h2 class="card-title">Синхронізація</h2>' +
      '<div class="card-sub">спільні дані на всіх пристроях і автоматичні копії</div></div></div>';

    /* Немає адреси проєкту — нічого вмикати */
    if (!Cl || !Cl.available()) {
      return '<div class="card">' + head +
        '<div class="field__hint">Поки не налаштована: дані живуть тільки в цьому браузері, ' +
        'а на телефоні буде окрема порожня база.' +
        '<br><br>Щоб увімкнути, потрібен безкоштовний проєкт Supabase — покроково описано ' +
        'у файлі <b>DEPLOY.md</b>, розділ «Крок 2». Після цього адресу проєкту треба вписати ' +
        'у файл <b>assets/js/cloudconfig.js</b>.</div>' +
        '</div>';
    }

    /* Налаштована, але вхід не зроблено */
    if (!Cl.signedIn()) {
      return '<div class="card">' +
        '<div class="card-head"><div><h2 class="card-title">Вхід у кабінет</h2>' +
        '<div class="card-sub">один раз — і все зберігається на сервері саме, на всіх пристроях</div></div></div>' +
        '<div id="sync-form">' +
          C.field('Пошта', C.input('email', '', 'type="email" autocomplete="username" placeholder="ваша@пошта"')) +
          C.field('Пароль', C.input('password', '', 'type="password" autocomplete="current-password"')) +
        '</div>' +
        '<div class="row row--wrap" style="gap:10px">' +
          '<button class="btn btn--primary" data-act="sync-signin">' + icon('cloud', 16) + 'Увійти</button>' +
          '<button class="btn btn--ghost" data-act="sync-signup">Створити акаунт</button>' +
        '</div>' +
        '<div class="field__hint mt-2">Після входу все ваше приїде саме, а те, що вже є в цьому ' +
        'браузері, додасться до нього — нічого не замінюється й не губиться.</div>' +
        '</div>';
    }

    var st = Cl.status();

    /* Свідомо мінімально. Синхронізація має бути невидимою: людина вносить дані
       й працює, а не натискає кнопки й читає списки версій. Тому на видноті —
       один рядок стану. Усе службове (історія, копії, вихід) складено в
       «Подробиці» й потрібне лише коли щось пішло не так. */
    return '<div class="card">' + head +
      '<div class="row" style="gap:8px" data-sync-state>' + V.syncStatusHtml() + '</div>' +
      '<div class="field__hint">' + U.esc(st.email || '') + ' · зберігається саме, ' +
      'нічого натискати не треба</div>' +

      /* Рядок про захист бази. Потрібен тому, що захист ставиться вручну
         одним запуском файлу в Supabase, і без такого рядка дізнатися,
         чи він стоїть, можна лише читаючи SQL. */
      '<div class="guard" data-guard>' +
        '<span class="guard__dot"></span><span>Перевіряю захист даних…</span>' +
      '</div>' +

      V.syncBackups() +
      '<details class="sync-more mt-2">' +
        '<summary>Подробиці</summary>' +
        '<div class="field__hint mt-2">Дані з усіх пристроїв тримаються однаковими. ' +
        'Якщо змінити щось на двох пристроях одночасно, програма залишить новішу версію ' +
        'і не питатиме — стару збереже в історії.</div>' +
        '<div class="row row--wrap" style="gap:10px;margin-top:10px">' +
          '<button class="btn btn--ghost btn--sm" data-act="sync-now">' + icon('refresh', 15) + 'Оновити зараз</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="sync-signout">Вийти</button>' +
        '</div>' +
        '<div class="mt-2" data-sync-snaps></div>' +
      '</details>' +
      '</div>';
  };

  /* ============================================================
     Чи все ціле
     ============================================================

     Досі про втрату дізнавалися останніми: дошка порожня, учень бачить
     старе, картинка не відкривається — і все це виявлялося випадково, вже
     після того, як сталося. Ця картка збирає такі перевірки в одне місце,
     щоб питання «чи все на місці» мало відповідь до того, як щось зникне,
     а не після. */

  /* ============================================================
     Нагадування в Telegram
     ============================================================

     Картка навмисно нічого не питає й не налаштовує. Створення бота й його
     токен — те, що робиться руками один раз і чого програма не має бачити
     взагалі: токен дає повний доступ до бота, і йому не місце ні в коді,
     ні в браузері. Тут лише видно, чи все живе, і є чим це перевірити. */

  /* ============================================================
     Календар
     ============================================================

     Два різні способи, і плутати їх не можна.

     Підписка — це весь розклад одним посиланням: Google перечитує його сам
     і тримає календар у відповідності. Але перечитує за власним розкладом,
     зазвичай раз на кілька годин, тож щойно створений урок там зʼявиться
     не миттєво.

     Кнопка на уроці — навпаки: відкриває Google із заповненою подією, і
     урок опиняється в календарі за пару секунд, але руками й по одному.

     Тому в картці сказано і про те, і про те: інакше людина чекала б від
     підписки миттєвості, якої там немає. */

  V.calendarCard = function () {
    var on = window.ICS && ICS.enabled && ICS.enabled();
    var url = on ? ICS.url() : '';
    var n = window.ICS ? ICS.count() : 0;
    var slots = (window.ICS && ICS.slotCount) ? ICS.slotCount() : 0;

    var body;
    if (!window.Cloud || !Cloud.available() || !Cloud.signedIn()) {
      body = '<div class="field__hint">Спершу потрібна синхронізація: файл календаря ' +
             'лежить на сервері, звідки його читає Google.</div>';
    } else if (!on) {
      body =
        '<div class="field__hint">Один раз додаєте посилання в Google Календар — і ваші ' +
        'уроки зʼявляються там самі. Пізніше його можна відкликати одним натисканням.</div>' +
        '<div class="mt-2"><button class="btn btn--primary btn--sm" data-act="cal-on">' +
        icon('calendar', 15) + 'Увімкнути</button></div>';
    } else {
      body =
        '<div class="guard guard--on"><span class="guard__dot"></span>' +
        '<span>Працює. У файлі ' + U.pl(n, 'окремий урок', 'окремі уроки', 'окремих уроків') +
        ' — від пів року тому до року вперед' +
        (slots
          ? ', і ще ' + U.pl(slots, 'постійний слот', 'постійні слоти', 'постійних слотів') +
            ', які повторюються щотижня без кінця'
          : '') + '.</span></div>' +

        '<input class="input mt-2" readonly value="' + U.esc(url) + '" ' +
        'data-selectall style="font-size:12px">' +

        '<div class="row row--wrap mt-2" style="gap:8px">' +
          '<button class="btn btn--primary btn--sm" data-act="cal-copy">' +
            icon('link', 15) + 'Скопіювати посилання</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="cal-now">' +
            icon('refresh', 15) + 'Оновити зараз</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="cal-off">Вимкнути</button>' +
        '</div>' +

        '<div class="field__hint mt-2">' +
        '<b>Куди вставити:</b> календар Google → ліворуч «Інші календарі» → «+» → ' +
        '«Підписатися за URL‑адресою» → вставити посилання.<br>' +
        'Google перечитує підписки сам, але за власним розкладом — зазвичай раз на ' +
        'кілька годин. Якщо урок має бути в календарі просто зараз, натисніть ' +
        '«У Google Календар» на самому уроці.</div>';
    }

    return '<div class="card mt-3">' +
      '<div class="card-head"><div><h2 class="card-title">Google Календар</h2>' +
      '<div class="card-sub">розклад уроків одним посиланням</div></div></div>' +
      body +
      '</div>';
  };

  /* Google Календар напряму (gcal.js). Підписка вище оновлюється, коли
     захоче Google; тут — за кілька секунд після зміни. Підключення — один
     раз: скрипт у власному акаунті Google, без ключів і проєктів. */
  V.gcalCard = function () {
    if (!window.GCal) return '';
    var on = GCal.enabled();
    var st = GCal.state();
    var body;
    if (!on) {
      body =
        '<ol class="gcal-steps">' +
          '<li><button class="btn btn--primary btn--sm" data-act="gcal-code">' + icon('link', 15) +
            'Скопіювати код</button></li>' +
          '<li>Відкрийте <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">' +
            'новий проєкт Apps Script</a> (тим акаунтом Google, де ваш календар), зітріть усе в редакторі ' +
            'й вставте код.</li>' +
          '<li>Угорі <b>«Розгорнути» → «Нове розгортання»</b>, тип — <b>«Вебзастосунок»</b>. ' +
            '«Виконувати як» — <b>я</b>, «Хто має доступ» — <b>усі</b> → «Розгорнути». Google попросить ' +
            'дозволу на календар; якщо напише, що застосунок не перевірено, — «Додатково» → ' +
            '«Перейти до проєкту»: це ваш власний скрипт.</li>' +
          '<li>Скопіюйте <b>URL вебзастосунку</b> сюди:' +
            '<div class="row mt-1" style="gap:8px">' +
            '<input class="input" data-gcal-url placeholder="https://script.google.com/macros/s/…/exec" ' +
            'style="flex:1;font-size:12.5px">' +
            '<button class="btn btn--primary btn--sm" data-act="gcal-connect">Підключити</button></div></li>' +
        '</ol>' +
        '<div class="field__hint mt-2">У Google зʼявиться окремий календар «Уроки · Вектор». ' +
        'Підписку посиланням (картка вище) після цього в Google приберіть — інакше уроки двоїтимуться.</div>';
    } else {
      var line = st.ok === false
        ? '<div class="guard guard--off"><span class="guard__dot"></span><span>Не оновився: ' + U.esc(st.err) +
          '. Спробую ще раз за хвилину.</span></div>' +
          /* Найчастіше — після переходу акаунта в Google Workspace: доступ до
             вебзастосунку стає «лише в домені», і кабінет без входу не пускає. */
          (st.access
            ? '<ol class="gcal-steps mt-2">' +
                '<li>Відкрийте <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a> ' +
                  'тим акаунтом, де календар «Уроки · Вектор», і проєкт із кодом Вектора.</li>' +
                '<li>Угорі <b>«Розгорнути» → «Керувати розгортаннями»</b> → олівець. «Версія» — <b>«Нова версія»</b>, ' +
                  '«Хто має доступ» — <b>«Усі»</b> → «Розгорнути». Адреса лишається та сама ' +
                  '(якщо ж створили нове розгортання з новою адресою — «Вимкнути» нижче й підключіть нову).</li>' +
                '<li>Якщо «Усі» в списку немає (лише люди вашого домену) — у ' +
                  '<a href="https://admin.google.com" target="_blank" rel="noopener">admin.google.com</a> → ' +
                  'Програми → Google Workspace → Диск і Документи → Налаштування спільного доступу ' +
                  'дозвольте доступ за межами домену й повторіть крок 2.</li>' +
                '<li>Тут натисніть «Оновити зараз».</li>' +
              '</ol>'
            : '')
        : '<div class="guard guard--on"><span class="guard__dot"></span><span>Працює. ' +
          (st.at ? 'Востаннє оновлено о ' + U.fmtTime(new Date(st.at)) + ' · ' +
            U.pl(st.n, 'урок', 'уроки', 'уроків') + ' у календарі'
                 : 'Зміни розкладу потрапляють у Google за кілька секунд') + '.</span></div>';
      /* Код у Google старіший за той, що видає кабінет: новий не вставили
         або розгорнули без «нової версії». 16.12.2026 через це запис
         стояв, а картка казала лише «Google просить почекати». */
      var stale = st.stale
        ? '<div class="field__hint mt-2">У Google працює старий код скрипта — замініть його:</div>' +
          '<ol class="gcal-steps mt-1">' +
            '<li>Натисніть «Скопіювати код ще раз» нижче.</li>' +
            '<li>На <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a> ' +
              'відкрийте проєкт із кодом Вектора, клацніть у код і натисніть <b>Ctrl+A</b>, <b>Ctrl+V</b>, <b>Ctrl+S</b>.</li>' +
            '<li>Угорі <b>Deploy → Manage deployments</b> («Розгорнути» → «Керувати розгортаннями») → олівець. ' +
              '«Version» — <b>New version</b> («Нова версія») → <b>Deploy</b>. Адреса лишається та сама.</li>' +
            '<li>Тут натисніть «Оновити зараз».</li>' +
          '</ol>'
        : '';
      body = line + stale +
        '<div class="row row--wrap mt-2" style="gap:8px">' +
          '<button class="btn btn--ghost btn--sm" data-act="gcal-now">' + icon('refresh', 15) + 'Оновити зараз</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="gcal-code">' + icon('link', 15) + 'Скопіювати код ще раз</button>' +
          '<button class="btn btn--ghost btn--sm" data-act="gcal-off">Вимкнути</button>' +
        '</div>' +
        '<div class="field__hint mt-2">Календар «Уроки · Вектор» — від тижня тому на 12 тижнів уперед, ' +
        'разом із постійним розкладом. Скасоване й перенесене з нього зникає, а змінене руками ' +
        'в Google кабінет повертає до свого — уроки переносьте тут.</div>';
    }
    return '<div class="card mt-3">' +
      '<div class="card-head"><div><h2 class="card-title">Google Календар</h2>' +
      '<div class="card-sub">уроки в календарі «Уроки · Вектор» — за кілька секунд після зміни</div></div></div>' +
      body + '</div>';
  };

  V.telegramCard = function () {
    return '<div class="card mt-3">' +
      '<div class="card-head"><div><h2 class="card-title">Нагадування в Telegram</h2>' +
      '<div class="card-sub">про уроки — вам, у ваш чат із ботом</div></div></div>' +
      '<div data-tg class="muted">Перевіряю…</div>' +
      '</div>';
  };

  V.fillTelegramAsync = function () {
    var box = document.querySelector('[data-tg]');
    if (!box) return;

    if (!window.Cloud || !Cloud.available() || !Cloud.signedIn()) {
      box.innerHTML = '<div class="field__hint">Спершу потрібна синхронізація: ' +
        'нагадування шле сервер, а не браузер.</div>';
      return;
    }

    Cloud.request('/rest/v1/rpc/tg_status', { method: 'POST', body: '{}' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (rows) {
        var st = rows && rows[0];
        box.className = '';

        if (!st) {
          /* Різниці між «функції ще немає» і «рядок не заповнено» для людини
             тут немає: обидва означають «ще не під'єднано». */
          box.innerHTML =
            '<div class="guard guard--warn"><span class="guard__dot"></span>' +
            '<span>Ще не підʼєднано. Це робиться один раз і займає хвилин пʼять — ' +
            'скажіть мені, і я дам покроково.</span></div>';
          return;
        }

        box.innerHTML =
          '<div class="guard ' + (st.enabled ? 'guard--on' : 'guard--warn') + '">' +
          '<span class="guard__dot"></span><span>' +
          (st.enabled
            ? 'Працюють. Попередження за ' + U.pl(st.hours_ahead, 'годину', 'години', 'годин') +
              ' до уроку, підсумок дня о ' + st.daily_at + ':00.'
            : 'Підʼєднано, але вимкнено.') +
          '</span></div>' +
          '<div class="field__hint mt-2">Надіслано ' + (st.sent || 0) +
          ', чекає в черзі ' + (st.queued || 0) + '.</div>' +
          '<div class="mt-2"><button class="btn btn--ghost btn--sm" data-act="tg-test">' +
          'Надіслати пробне</button></div>';
      })
      .catch(function () {
        box.className = '';
        box.innerHTML = '<div class="field__hint">Не вдалося спитати сервер про нагадування.</div>';
      });
  };

  V.healthCard = function () {
    return '<div class="card">' +
      '<div class="card-head"><div><h2 class="card-title">Чи все ціле</h2>' +
      '<div class="card-sub">перевірки, які видно з одного погляду</div></div></div>' +
      '<div data-health class="muted">Перевіряю…</div>' +
      '</div>';
  };

  /** Один рядок перевірки з кольоровою позначкою. */
  function healthRow(tone, title, text) {
    return '<div class="guard guard--' + tone + '" style="align-items:flex-start">' +
      '<span class="guard__dot" style="margin-top:6px"></span>' +
      '<span><b>' + U.esc(title) + '</b><br>' + text + '</span></div>';
  }

  /* Та сама кнопка, що й у рядку картинок: читання перехоплене синхронізацією,
     тож усе, що є на сервері, дорогою повертається в цей браузер. */
  var CHECK_IMAGES = '<button class="btn btn--ghost btn--sm" data-act="check-images">' +
    'Перевірити й повернути картинки</button>';

  /** Кнопки, що повертають із серверів — нинішнього і, поки він є, старого. */
  function fromServers() {
    return CHECK_IMAGES + (window.OldServer ? ' <button class="btn btn--ghost btn--sm" data-act="images-from-old" ' +
      'title="Supabase, на якому кабінет працював до 08.12">Забрати зі старого сервера</button>' : '');
  }

  /* Чим повертати вкладення, яких бракує, — за станом теки на компʼютері
     (MatFolder.state). Теки немає (не вибрали, або браузер забув її разом зі
     своїми даними) чи вона чекає дозволу — спершу тека: без неї «Знайти на
     компʼютері» книжку нікуди не покладе, а в сховищі браузера гігабайтам не
     місце. Без доступу до тек (не Chrome) файл ляже назад у сховище браузера. */
  var FILES_BACK = {
    granted: { act: 'files-from-computer', label: 'Знайти на компʼютері',
      text: 'Якщо вони є на компʼютері (скажімо, у Завантаженнях) — натисніть «Знайти на компʼютері» ' +
        'й виберіть їх усі разом: кабінет сам розпізнає свої й покладе копії в теку на компʼютері.' },
    prompt: { act: 'mat-folder', label: 'Дозволити теку',
      text: 'Можливо, вони лежать у теці на компʼютері, але браузер чекає дозволу її читати.' },
    none: { act: 'mat-folder', label: 'Вибрати теку',
      text: 'Теку на компʼютері не вибрано (або браузер забув її разом зі своїми даними), а книжкам місце ' +
        'там, а не в браузері: виберіть теку — тоді їх можна буде знайти на компʼютері й покласти туди.' },
    unsupported: { act: 'files-from-computer', label: 'Знайти на компʼютері',
      text: 'Якщо вони є на компʼютері (скажімо, у Завантаженнях) — натисніть «Знайти на компʼютері» ' +
        'й виберіть їх усі разом: кабінет сам розпізнає свої й поверне їх у сховище браузера.' }
  };

  /* Що сказати в рядку теки про вкладення, записані за нею, поки теку не
     дозволено (prompt) чи браузер її забув (none): n — скільки їх. Зазирнути
     туди ще не можна, тож це не «Бракує», але й не обіцянка, що вони цілі. */
  var FOLDER_WAITS = {
    prompt: function (n) {
      return 'У ній за записами кабінету ' + U.pl(n, 'файл матеріалів', 'файли матеріалів', 'файлів матеріалів') +
        ' — кабінет перевірить, коли дозволите.';
    },
    none: function (n) {
      return 'За записами кабінету в теці на компʼютері ' + U.pl(n, 'файл матеріалів', 'файли матеріалів', 'файлів матеріалів') +
        ': виберіть ту саму теку — і все, що в ній є, знову відкриватиметься.';
    }
  };

  /**
   * Вкладення матеріалів і справ, яких тут ніщо не відкриває (lostKeys — з
   * F.absentKeys; attached — {ключ: вкладення}). Поки теку не дозволено чи
   * браузер її забув (disk.st — prompt, none), ті з них, що мають у ній шлях
   * (mapped — MatFolder.mapped), не зникли, а чекають теки: про них каже
   * рядок теки (folderNote), а «Бракує» — лише про решту (lost). З
   * дозволеною текою нечитане за шляхом справді зникло (стерли з диска,
   * перейменували теку).
   */
  function lostAttachments(lostKeys, attached, disk, mapped) {
    var st = disk && disk.st, inFolder = {}, out = { lost: [], waits: 0 };
    if (FOLDER_WAITS[st]) mapped.forEach(function (k) { inFolder[k] = 1; });
    (lostKeys || []).forEach(function (k) {
      if (!attached[k]) return;
      if (inFolder[k]) out.waits++; else out.lost.push(k);
    });
    out.folderNote = out.waits ? ' ' + FOLDER_WAITS[st](out.waits) : '';
    return out;
  }

  /**
   * Рядок «Бракує N файлів матеріалів»: lost — [{key, name, server}], st —
   * стан теки. server — файл міг доїхати на сервер (справа, звичайний
   * матеріал, не завеликий для сервера): тоді й кнопка перевірки — тут же,
   * а не лише в рядку картинок, якого без картинок на дошках немає.
   */
  function lostFilesRow(lost, st) {
    var names = [];
    lost.forEach(function (f) { if (names.indexOf(f.name) < 0) names.push(f.name); });
    var back = FILES_BACK[st] || FILES_BACK.unsupported;
    var server = lost.some(function (f) { return f.server; });
    return healthRow('off', 'Бракує ' + U.pl(lost.length, 'файлу матеріалів', 'файлів матеріалів', 'файлів матеріалів'),
      U.esc(names.slice(0, 4).join(', ')) + (names.length > 4 ? ' та інші' : '') + '. ' +
      (server ? 'Ті, що встигли поїхати на сервер, повернуться самі — натисніть «Перевірити й повернути картинки». '
              : 'Браузер їх не втримав. ') + back.text +
      '<div class="mt-2">' + (server ? fromServers() + ' ' : '') +
      '<button class="btn btn--ghost btn--sm" data-act="' + back.act + '">' + back.label + '</button></div>');
  }

  /**
   * Яка версія лежить на сервері.
   *
   * Питаємо sw.js і читаємо з нього рядок версії. Запит навмисно повз кеш:
   * інакше відповідь прийшла б із того самого сховища, через яке й виникає
   * проблема, і завжди збігалася б.
   */
  function serverBuild() {
    return fetch('sw.js?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        var m = t.match(/vektor-(v\d+)/);
        return m ? m[1] : null;
      })
      .catch(function () { return null; });
  }

  V.fillHealthAsync = function () {
    var box = document.querySelector('[data-health]');
    if (!box) return;

    var db = S.db();
    var used = S.imageKeysHere(C.handheld());
    var jobs = [
      window.BoardHistory && BoardHistory.available()
        ? BoardHistory.stats() : Promise.resolve(null),
      F.absentKeys(used),
      serverBuild(),
      window.BoardSync && BoardSync.serverBoards
        ? BoardSync.serverBoards() : Promise.resolve(null),
      window.MatFolder && window.DiskCopy
        ? MatFolder.state().then(function (st) {
            return MatFolder.dir().then(function (d) { return { st: st, name: d && d.name }; });
          }) : Promise.resolve(null),
      window.MatFolder
        ? MatFolder.mapped(S.attachedFiles().map(function (f) { return f.key; })) : Promise.resolve([]),
      // null — не вдалося перевірити (не завантажився рушій дошки)
      V.staleForStudents ? V.staleForStudents().catch(function () { return null; }) : Promise.resolve([])
    ];

    Promise.all(jobs).then(function (res) {
      var hist = res[0], lostKeys = res[1], onServer = res[2], srv = res[3], disk = res[4], mapped = res[5],
        stale = res[6];
      var out = '';

      /* Найважливіше — вгору. Якщо сховище не прочиталося, все інше на цій
         панелі не має значення: дані на диску цілі, але програма їх не
         бачить, і будь-який запис зараз їх би добив. */
      var failed = (S.readFailed && S.readFailed()) || {};
      if (failed.doc || failed.boards) {
        out += healthRow('off', failed.doc
            ? 'Збережені дані не прочиталися'
            : 'Дошки не прочиталися',
          'Це <b>не</b> означає, що їх немає: вони лежать на диску такими, ' +
          'якими були, просто програма не змогла їх розібрати. Запис і ' +
          'відправлення на сервер зупинено, щоб не затерти оригінал. ' +
          '<b>Не чистіть дані сайту й не видаляйте нічого.</b> ' +
          'Найшвидший шлях далі — відкрити цей самий кабінет у синхронізації ' +
          'на іншому пристрої, де дані цілі.');
      }

      /* 0. Чи це взагалі свіжий код.

         Сайт оновлюється вручну архівом, тож регулярно виходить так: зміни
         вже на сервері, а сторінка виконує старе — з кеша або тому, що
         архів ще не завантажили. Зовні це не відрізнити від «виправлення
         не працює», і кожен раз з'ясування коштує окремого кола. */
      var here = window.APP_BUILD || '?';
      if (!onServer) {
        out += healthRow('warn', 'Версію перевірити не вдалося',
          'Ця сторінка працює на збірці ' + U.esc(here) + '.');
      } else if (onServer !== here) {
        out += healthRow('off', 'Сторінка працює на старому коді',
          'Тут ' + U.esc(here) + ', а на сервері вже ' + U.esc(onServer) + '. ' +
          'Саме через це нові виправлення можуть не діяти.' +
          '<div class="mt-2"><button class="btn btn--ghost btn--sm" data-act="hard-reload">' +
          'Перезавантажити зі свіжим кодом</button></div>');
      } else {
        out += healthRow('on', 'Свіжа версія програми',
          'Збірка ' + U.esc(here) + ' — така сама, як на сервері.');
      }

      /* 1. Синхронізація. Тут коротко й по суті: подробиці — вище в картці
         синхронізації, сюди людина йде по відповідь «так чи ні». */
      if (!window.Cloud || !Cloud.available()) {
        out += healthRow('warn', 'Синхронізація не налаштована',
          'Дані живуть лише в цьому браузері. Якщо він зникне — зникнуть і вони. ' +
          'Копії в браузері та експорт у файл поки що єдиний захист.');
      } else if (!Cloud.signedIn()) {
        out += healthRow('warn', 'Немає входу',
          'Зміни залишаються тут і на сервер не їдуть. Учні свіжого не побачать. ' +
          'Увійдіть у картці «Акаунт» вище.');
      } else {
        /* Раніше тут завжди було зелене «Усе на сервері» — навіть коли
           браузер не записував зміни чи сервер днями їх відхиляв. Тепер
           спершу збої, і лише без них — «усе на сервері». */
        var trouble = false;
        var hhmm = function (t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
        if (S.lastSaveFailed && S.lastSaveFailed()) {
          trouble = true;
          out += healthRow('off', 'Браузер не записує зміни',
            'Сховище браузера переповнене або заблоковане. Зміни поки живуть у памʼяті ' +
            'й їдуть на сервер — <b>не закривайте вкладку без інтернету</b>. Звільнити місце ' +
            'допоможе «Копії в браузері» нижче: старі копії можна прибрати.');
        }
        var diskFail = window.Disk && Disk.failing && Disk.failing();
        if (diskFail) {
          trouble = true;
          out += healthRow('off', 'Дошки не записуються в браузер',
            'З ' + hhmm(diskFail) + ' запис у сховище браузера не проходить (програма повторює сама). ' +
            'Дошки їдуть на сервер із памʼяті.');
        }
        var recErr = window.RecSync && RecSync.lastError && RecSync.lastError();
        var waitFrom = window.RecSync && RecSync.pendingSince && RecSync.pendingSince();
        if (recErr) {
          trouble = true;
          out += healthRow('warn', 'Сервер не прийняв частину змін',
            'Остання відмова о ' + hhmm(recErr.at) + ': ' + U.esc(recErr.msg) + '. Зміни лишаються ' +
            'в черзі й поїдуть самі, щойно сервер прийме.');
        } else if (waitFrom && Date.now() - waitFrom > 5 * 60000) {
          trouble = true;
          out += healthRow('warn', U.pl(RecSync.pending(), 'зміна чекає', 'зміни чекають', 'змін чекають') +
            ' на відправку', 'Черга не порожніє з ' + hhmm(waitFrom) + '. Найчастіше — немає інтернету; ' +
            'поїде саме.');
        }
        // і в інший бік: чи бачить цей пристрій зміни з інших
        var rd = window.RecSync && RecSync.readState ? RecSync.readState() : null;
        if (rd && (!rd.canRead || !rd.started || rd.err || !rd.at || Date.now() - rd.at > 3 * 60000)) {
          trouble = true;
          out += healthRow('off', 'Зміни з інших пристроїв сюди не доходять',
            (rd.err ? 'Остання спроба о ' + hhmm(rd.err.at) + ': ' + U.esc(rd.err.msg) + '. ' : '') +
            (rd.at ? 'Востаннє прочитано о ' + hhmm(rd.at) + '. ' : 'Ще жодного разу не прочитано. ') +
            (rd.blocked === 'doc' ? 'База на цьому пристрої не прочиталась. ' :
              rd.blocked === 'version' ? 'Сторінка на старій версії. ' : '') +
            (!rd.started ? 'Обмін не запустився. ' : '') +
            'Зробіть скріншот цього рядка й надішліть.');
        } else if (rd) {
          out += healthRow('on', 'Зміни з інших пристроїв доходять', 'Востаннє прочитано о ' + hhmm(rd.at) + '.');
        }
        if (rd && !rd.canWrite) {
          trouble = true;
          out += healthRow('off', 'Зміни звідси не відправляються',
            (rd.blocked === 'version' ? 'Сторінка на старій версії — перезавантажте її.' :
              rd.blocked === 'doc' ? 'База на цьому пристрої не прочиталась.' : 'Обмін вимкнено.') +
            ' Зробіть скріншот і надішліть.');
        }
        if (!trouble) {
          var s = Cloud.status();
          out += healthRow('on', 'Усе на сервері',
            'Кожна зміна їде сама, окремо, і не може затерти іншу' +
            (s.dirty ? '. Кілька змін саме зараз у дорозі.' : '.'));
        }
      }

      /* 1б. Скільки кого в базі.

         Збоку рахуються лише активні учні, а в копіях і на сервері — усі.
         Через це «7» проти «4» виглядало як пропажа трьох, хоча троє просто
         в архіві. Тут числа стоять поруч і питання не виникає. */
      var all = db.students.length;
      var arch = db.students.filter(function (x) { return x.archived; }).length;
      out += healthRow('on', 'У базі ' + U.pl(all, 'учень', 'учні', 'учнів'),
        (arch ? U.pl(arch, 'з них в архіві', 'з них в архіві', 'з них в архіві') +
                ' — у списку збоку їх немає, але дані й гроші по них цілі. ' : '') +
        U.pl(db.lessons.length, 'урок', 'уроки', 'уроків') + ', ' +
        U.pl(db.payments.length, 'оплата', 'оплати', 'оплат') + ', ' +
        U.pl(db.boards.length, 'дошка', 'дошки', 'дошок') + '.');

      /* 1в. Чи справді дошки лежать на сервері.

         Найтихіша з усіх поломок: людина малює цілий урок, бачить напис
         «Збережено» — і він не бреше, бо в браузері дошка справді є. А на
         сервері її немає, і з іншого пристрою чи в учня уроку просто не
         існує. Тому тут не віра, а відповідь сервера: скільки дошок він
         знає й яких саме у нього немає. */
      var mineFilled = db.boards.filter(function (b) {
        return (b.slides || []).some(function (sl) { return (sl.items || []).length; });
      });
      var bstats = (window.BoardSync && BoardSync.stats) ? BoardSync.stats() : null;

      function boardName(b) {
        var l = S.get('lessons', b.lessonId);
        var stu = l ? S.get('students', l.studentId) : null;
        if (l) return (stu ? stu.name + ' — ' : '') + (l.topic || 'урок');
        var item = S.get('desk', b.lessonId);
        return (item && item.title) || 'моя справа';
      }

      if (!srv || srv.off) {
        // немає входу — про це вже сказано вище, другий раз не повторюємо
      } else if (srv.err) {
        out += healthRow('off', 'Дошки на сервері перевірити не вдалося',
          U.esc(srv.err) + '. Поки це так, дошки залишаються лише в цьому браузері.');
      } else {
        var known = {};
        (srv.rows || []).forEach(function (r) { known[r.board_id] = r; });
        var absent = mineFilled.filter(function (b) { return !known[b.lessonId]; });

        if (absent.length) {
          out += healthRow('off', U.pl(absent.length, 'дошка не дійшла до сервера',
              'дошки не дійшли до сервера', 'дошок не дійшли до сервера'),
            'Вони є тут і нікуди не зникли, але на сервері їх немає — отже, ' +
            'на іншому пристрої й в учня цих уроків не існує.<br>' +
            absent.slice(0, 6).map(function (b) { return '· ' + Frac.html(boardName(b)); }).join('<br>') +
            (absent.length > 6 ? '<br>· і ще ' + (absent.length - 6) : '') +
            '<div class="mt-2"><button class="btn btn--primary btn--sm" data-act="push-boards">' +
            'Відправити дошки на сервер</button></div>');
        } else if (bstats && bstats.pending) {
          out += healthRow('warn', U.pl(bstats.pending, 'дошка чекає на відправку',
              'дошки чекають на відправку', 'дошок чекають на відправку'),
            (bstats.why ? U.esc(bstats.why) + '. ' : '') +
            'Намальоване ціле, поїде саме, щойно буде звʼязок.' +
            '<div class="mt-2"><button class="btn btn--ghost btn--sm" data-act="push-boards">' +
            'Спробувати зараз</button></div>');
        } else {
          out += healthRow('on', 'Дошки лежать на сервері',
            U.pl((srv.rows || []).length, 'дошка', 'дошки', 'дошок') +
            ' на сервері, непорожніх тут — ' + mineFilled.length +
            '. Вони переживуть цей браузер.');
        }
      }

      /* 2. Історія дошок — та сама, з якої можна повернути втрачене. */
      var filled = db.boards.filter(function (b) {
        return (b.slides || []).some(function (sl) { return (sl.items || []).length; });
      }).length;

      if (!hist) {
        out += healthRow('warn', 'Історія дошок недоступна',
          'Цей браузер не дає програмі власного сховища. Відкат дошки тут не працюватиме.');
      } else if (!hist.total) {
        out += healthRow('warn', 'Історія дошок поки порожня',
          'Версії зʼявляться, щойно ви відкриєте дошку. ' +
          (filled ? 'Непорожніх дошок зараз ' + filled + '.' : ''));
      } else {
        out += healthRow('on', 'Дошки можна відкотити',
          U.pl(hist.total, 'збережена версія', 'збережені версії', 'збережених версій') +
          ' на ' + U.pl(hist.boards, 'дошці', 'дошках', 'дошках') +
          ' з ' + filled + ' непорожніх. Кнопка «Історія» — на самій дошці.');
      }

      /* 3. Що бачить учень. Найгірша з відомих поломок була саме тут:
         репетитор малює, учень дивиться на старе, і жоден не знає. Що саме
         вважати старим, вирішує V.staleForStudents, і воно ж досилається
         саме (V.resendStale) — кнопка лише для того, хто не хоче чекати. */
      var shared = S.sharedBoards();

      if (!shared.length) {
        out += healthRow('on', 'Посилань учням не видано',
          'Перевіряти нічого.');
      } else if (!stale) {
        out += healthRow('warn', 'Чи бачать учні свіже — перевірити не вдалося',
          'Не завантажився рушій дошки. Оновіть сторінку.');
      } else if (stale.length) {
        out += healthRow('off', 'Учень бачить старе: ' +
          U.pl(stale.length, 'урок', 'уроки', 'уроків'),
          stale.map(function (x) {
            var l = S.get('lessons', x.lessonId);
            var st = l ? S.get('students', l.studentId) : null;
            return '· ' + Frac.html((st ? st.name + ' — ' : '') + (l ? (l.topic || 'урок') + ', ' + U.fmtDate(l.date) : 'урок')) +
              ' <span class="muted">(' + U.esc(x.why) + ')</span>';
          }).join('<br>') +
          '<br>Кабінет дошле їх сам: по одному за хвилину, поки жодної дошки не відкрито.' +
          '<div class="mt-2"><button class="btn btn--primary btn--sm" data-act="fix-publish">' +
          'Надіслати зараз</button></div>');
      } else {
        out += healthRow('on', 'Уроки в учнів свіжі',
          U.pl(shared.length, 'урок відправлено', 'уроки відправлено', 'уроків відправлено') +
          ' без помилок.');
      }

      /* Вкладення, яких тут ніщо не відкриває: що чекає теки — у рядку теки,
         решта — «Бракує» (lostAttachments). */
      var attached = {};
      S.attachedFiles().forEach(function (f) { attached[f.key] = f; });
      var files = lostAttachments(lostKeys, attached, disk, mapped);

      /* Копія на компʼютері (diskcopy.js): картинки й щоденна база у звичайній
         теці. Браузер може загубити своє сховище — 09.12 так зникли 1252
         картинки, — тож без теки тут червоне, а не сіре. */
      if (disk && disk.st !== 'unsupported') {
        if (disk.st === 'granted') {
          out += healthRow('on', 'Копія на компʼютері',
            'Картинки дошок і щоденна копія бази лягають у теку «' + U.esc(disk.name || 'Вектор') +
            '»: підтеки «Картинки дошок» і «Копії бази».');
        } else {
          var row = disk.st === 'prompt'
            ? { title: 'Тека на компʼютері чекає дозволу', label: 'Дозволити',
                text: 'Доти нові картинки дошок і щоденна копія бази туди не лягають. ' + F.ALLOW_ALWAYS }
            : { title: 'Копії на компʼютері немає', label: 'Вибрати теку',
                text: 'Зараз картинки дошок живуть лише в браузері, а він може їх загубити. ' +
                  'Виберіть теку (скажімо, «Вектор» у Документах) — туди ляже кожна картинка й раз на день уся база.' };
          out += healthRow('off', row.title, row.text + files.folderNote +
            '<div class="mt-2"><button class="btn btn--primary btn--sm" data-act="mat-folder">' + row.label + '</button></div>');
        }
      }

      /* 4. Картинки й файли. Місцева нестача ще не втрата: якщо синхронізація
         увімкнена, файл приїде з сервера при першому ж відкритті. «На місці» —
         значить на цьому компʼютері: у сховищі браузера, у теці матеріалів,
         де книжки й живуть, чи в «Картинках дошок» (F.absentKeys). */
      if (!lostKeys) {
        out += healthRow('warn', 'Сховище картинок недоступне',
          'Картинки на дошках у цьому браузері не збережуться.');
      } else {
        /* Вкладення матеріалів і справ — окремим рядком (files.lost, вище): це
           книжки, принесені з компʼютера, і повертаються вони звідти ж чи з
           сервера, а не з копій дошок. */
        var images = used.filter(function (k) { return !attached[k]; });
        var lostImages = lostKeys.filter(function (k) { return !attached[k]; });
        /* Що могло доїхати на сервер: не «лише на компʼютері» й не завелике
           для нього (CloudImages.tooBig). */
        var big = (window.CloudImages && CloudImages.tooBig) ? CloudImages.tooBig() : [];
        var toServer = {};
        S.serverImageKeys().forEach(function (k) { if (big.indexOf(k) < 0) toServer[k] = 1; });
        if (files.lost.length) {
          out += lostFilesRow(files.lost.map(function (k) {
            return { key: k, name: attached[k].name, server: !!toServer[k] };
          }), disk ? disk.st : 'unsupported');
        }

        /* Кнопка тут завжди, а не лише коли чогось бракує. Вона не просто
           рахує: читання картинок перехоплене синхронізацією, тож кожна,
           що є на сервері, дорогою повертається в цей браузер. Це не
           діагностика, це відновлення — і воно має бути під рукою. */
        var fix = '<div class="mt-2">' + fromServers() + ' ' +
          '<button class="btn btn--ghost btn--sm" data-act="images-from-backup" ' +
          'title="Дописати з файлу копії лише картинки, яких тут бракує; уроки й записи не змінюються">' +
          'Картинки з резервної копії</button></div>';

        /* Файли, які сервер відмовився прийняти через розмір. Вони працюють
           тут і зараз, але існують в одному примірнику — і це та річ, про
           яку треба знати заздалегідь, а не тоді, коли пристрій зникне. */
        /* Фото учня, які стоять на дошці порожньою рамкою: файл ще не
           доїхав, але адреса при ньому, отже воно повернеться саме при
           наступному відкритті уроку. Мовчати про це не можна — колись саме
           така тиша й ховала зниклі фото. */
        var pend = 0, pendLes = [];
        (S.db().boards || []).forEach(function (b) {
          var n = 0;
          (b.slides || []).forEach(function (sl) {
            (sl.items || []).forEach(function (it) {
              if (it && it.t === 'i' && it.src && it.k) n++;
            });
          });
          if (!n) return;
          pend += n;
          var les = S.get('lessons', b.lessonId);
          pendLes.push(les ? (les.topic || 'урок') : 'дошка');
        });
        if (pend) {
          out += healthRow('warn', U.pl(pend, 'фото учня ще не доїхало',
              'фото учня ще не доїхали', 'фото учня ще не доїхало'),
            'Файл не завантажився, але адреса на нього збережена — ' +
            'фото стане на місце саме, щойно ви відкриєте ' +
            (pendLes.length === 1 ? 'урок «' + U.esc(pendLes[0]) + '»'
                                  : U.pl(pendLes.length, 'урок', 'уроки', 'уроків')) +
            ' за наявності інтернету. Нічого робити не треба.');
        }

        if (big.length) {
          var names = big.map(function (k) { return attached[k] ? attached[k].name : 'файл'; });
          out += healthRow('warn', U.pl(big.length, 'файл лише на цьому пристрої',
              'файли лише на цьому пристрої', 'файлів лише на цьому пристрої'),
            U.esc(names.slice(0, 5).join(', ')) + (names.length > 5 ? ' та інші' : '') +
            '. Сервер бере файли до 50 МБ, тож на інших пристроях ' +
            (big.length === 1 ? 'його не буде, і у файл резервної копії він теж не потрапить.'
                              : 'їх не буде, і у файл резервної копії вони теж не потраплять.'));
        }

        if (!images.length) {
          out += healthRow('on', 'Картинок ще немає', 'Перевіряти нічого.');
        } else if (!lostImages.length) {
          out += healthRow('on', 'Усі картинки на місці',
            U.pl(images.length, 'файл', 'файли', 'файлів') + ' у сховищі браузера.' + fix);
        } else {
          out += healthRow('off', 'Частини картинок у цьому браузері немає',
            'Не знайшлося ' + lostImages.length + ' з ' + images.length + '. ' +
            'Ті, що встигли поїхати на сервер, повернуться самі — натисніть кнопку. ' +
            'Решту — з файлу резервної копії або зі старого сервера Supabase ' +
            '(«Забрати зі старого сервера»).' + fix);
        }
      }

      box.className = '';
      box.innerHTML = out;
    }).catch(function () {
      box.innerHTML = '<div class="field__hint">Перевірку не вдалося виконати.</div>';
    });
  };

  /**
   * Копії в сховищі браузера й стан захисту від видалення.
   *
   * Дописується після рендеру, бо IndexedDB відповідає не миттєво.
   * Показуємо навіть тоді, коли все добре: людина має бачити, що копії
   * взагалі є, — інакше вона про них згадає лише тоді, коли пізно.
   */
  V.fillVaultAsync = function () {
    var box = document.querySelector('[data-vault]');
    if (!box || !window.Vault || !Vault.available()) return;

    function size(n) {
      if (!n) return '0 Б';
      return n < 1024 ? n + ' Б'
           : n < 1048576 ? Math.round(n / 1024) + ' КБ'
           : (n / 1048576).toFixed(1) + ' МБ';
    }

    Promise.all([Vault.persist(), Vault.usage(), Vault.list()]).then(function (res) {
      var p = res[0], use = res[1], list = res[2];

      var state = !p.supported
        ? '<span class="guard__dot"></span>Браузер не вміє закріплювати сховище — покладаємось на копії'
        : p.persisted
          ? '<span class="guard__dot"></span>Сховище закріплене: браузер не зможе стерти дані сайту, ' +
            'навіть коли на диску стане тісно'
          : '<span class="guard__dot"></span><b>Сховище не закріплене.</b> Браузер має право стерти ' +
            'дані сайту під тиском місця. Закріплення дається автоматично, коли сайт додано в закладки ' +
            'або встановлено як застосунок';

      var room = use && use.quota
        ? '<div class="field__hint mt-2">Зайнято ' + size(use.used) +
          ' з доступних ' + size(use.quota) + '.</div>'
        : '';

      var copies = !list.length
        ? '<div class="field__hint mt-2">Копій ще немає — перша зʼявиться завтра при відкритті.</div>'
        : '<div class="field__label" style="margin:10px 0 6px">Копії в цьому браузері · ' + list.length + '</div>' +
          '<div class="snap-list">' +
          list.slice(0, 12).map(function (b) {
            var s = b.sum || {};
            return '<div class="snap-row">' +
              '<span class="small">' + U.esc(U.fmtDateTime(new Date(b.at))) + '</span>' +
              '<span class="small muted">' + (s.lessons || 0) + ' уроків, ' +
              (s.items || 0) + ' на дошках</span>' +
              '<button class="btn btn--ghost btn--sm spacer" data-act="vault-restore" ' +
              'data-arg="' + b.id + '">Повернути</button>' +
            '</div>';
          }).join('') + '</div>' +
          '<div class="field__hint mt-2">Копія відкладається раз на добу при відкритті ' +
          'та перед кожним прийняттям версії з сервера. Тримаються останні тридцять.</div>';

      box.innerHTML = '<div class="guard ' + (p.persisted ? 'guard--on' : 'guard--off') + '">' +
        state + '</div>' + room + copies;
    }).catch(function () { box.remove(); });
  };

  /**
   * Страхові копії, зроблені перед прийняттям серверної версії.
   * Показуємо лише коли вони є — це аварійний вихід, а не щоденний інструмент.
   */
  V.syncBackups = function () {
    if (!window.Cloud || !window.Cloud.backupsWorthShowing) return '';
    // тільки копії, у яких записів більше, ніж зараз — решта лише турбує
    var list = window.Cloud.backupsWorthShowing();
    if (!list.length) return '';
    return '<div class="cal-notice" style="margin:12px 0;display:block">' +
      '<b>Якщо чогось не вистачає — поверніть звідси.</b> Програма взяла новішу версію ' +
      'з іншого пристрою, а те, що було тут, відклала про запас.' +
      '<div class="snap-list" style="margin-top:10px">' +
      list.map(function (b) {
        return '<div class="snap-row">' +
          '<span class="small">' + U.esc(U.fmtDateTime(new Date(b.at))) + '</span>' +
          /* Архівні учні рахуються теж — інакше «7 учнів» у копії проти
             чотирьох на видноті читалося б як пропажа трьох. */
          '<span class="small muted">' + U.pl(b.students, 'учень', 'учні', 'учнів') +
          (b.archived ? ' (' + b.archived + ' в архіві)' : '') +
          ', ' + b.total + ' записів</span>' +
          '<button class="btn btn--ghost btn--sm spacer" data-act="sync-restore-local" ' +
          'data-arg="' + b.i + '">Повернути</button>' +
        '</div>';
      }).join('') +
      '</div></div>';
  };

  /* Захист від затирання даних ставиться вручну — одним запуском файлу
     supabase/schema.sql у Supabase. Питаємо базу, чи він там є, і кажемо
     людською мовою: читати SQL для цього не має бути потрібно. */
  function fillGuard() {
    var el = document.querySelector('[data-guard]');
    if (!el) return;
    if (!syncOn() || !window.Cloud.guardInstalled) { el.remove(); return; }

    window.Cloud.guardInstalled().then(function (state) {
      if (state === 'on') {
        el.className = 'guard guard--on';
        el.innerHTML = '<span class="guard__dot"></span>' +
          '<span>Захист даних увімкнено — пристрій із давніми даними ' +
          'не зможе затерти свіжі</span>';
        return;
      }
      if (state === 'off') {
        el.className = 'guard guard--off';
        el.innerHTML = '<span class="guard__dot"></span>' +
          '<span><b>Захист даних не налаштований.</b> Відкрийте Supabase → SQL Editor, ' +
          'вставте вміст файлу supabase/schema.sql і натисніть Run. ' +
          'Без цього пристрій, який давно не відкривали, може затерти свіжі дані.</span>';
        return;
      }
      el.remove();     // не змогли перевірити — краще нічого, ніж хибна тривога
    });
  }

  /** Історія автоматичних копій — приходить із сервера, тому дописуємо після рендеру. */
  V.fillSyncAsync = function () {
    fillGuard();
    var box = document.querySelector('[data-sync-snaps]');
    if (!box || !syncOn()) return;
    window.Cloud.snapshots().then(function (rows) {
      if (!rows || !rows.length) {
        box.innerHTML = '<div class="field__hint">Історія поки порожня — вона з\'явиться після ' +
          'перших змін. Сервер сам зберігає попередню версію при кожному записі.</div>';
        return;
      }
      box.innerHTML = '<div class="field__label" style="margin-bottom:6px">Автоматичні копії · ' +
        rows.length + '</div>' +
        '<div class="snap-list">' +
        rows.slice(0, 10).map(function (r) {
          return '<div class="snap-row">' +
            // сервер віддає час у UTC — перетворюємо на дату, інакше U.toDate
            // прочитає його як місцевий і покаже на 3 години раніше
            '<span class="small">' + U.esc(U.fmtDateTime(new Date(r.created_at))) + '</span>' +
            '<span class="small muted snap-row__dev">' + U.esc(r.device || '') + '</span>' +
            '<button class="btn btn--ghost btn--sm spacer" data-act="sync-restore" data-arg="' + r.id + '">' +
            'Відновити</button>' +
          '</div>';
        }).join('') + '</div>' +
        '<div class="field__hint mt-2">Копії робить сервер сам при кожному збереженні. ' +
        'Тримаються останні 50 — це кілька тижнів роботи.</div>';
    }).catch(function (e) {
      box.innerHTML = '<div class="field__hint">Не вдалося прочитати історію: ' +
        U.esc(e && e.message ? e.message : String(e)) + '</div>';
    });
  };

  /* «Налаштування» — дві вкладки. «Службове» («Чи все ціле», копії, експорт)
     раніше відкривалося лише за адресою, тоді — згорнутим рядком унизу, і
     обидва рази його не знаходили саме тоді, коли треба (09.12, 12.12). */
  function settingsPage(tab, body) {
    return C.hero({
      short: true,
      title: 'Налаштування',
      // версію видно одразу — щоб без пошуків знати, чи цей пристрій уже на свіжому коді
      sub: 'версія ' + U.esc(window.APP_BUILD || '?')
    }) +
    '<div class="page"><div class="tabs mb-3">' +
      [['', 'Основне'], ['tech', 'Службове']].map(function (x) {
        return '<button class="tab' + (x[0] === tab ? ' is-active' : '') +
          '" data-act="tab" data-arg="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' + body + '</div>';
  }

  /** Комісія Preply: від неї рахуються ціни уроків. Немає учнів звідти — немає й картки. */
  V.preplyCard = function () {
    if (!S.db().students.some(function (s) { return s.channel === 'preply'; })) return '';
    var t = S.preplyTerms();
    function num(name, label, v) { return C.field(label, C.input(name, v, C.numAttrs('type="number" min="0" step="any"'))); }
    return '<div class="card">' +
      '<div class="card-head"><div><h2 class="card-title">Комісія Preply</h2>' +
      '<div class="card-sub">від неї рахуються ціни уроків</div></div></div>' +
      '<div id="preply-form">' +
        '<div class="field-row">' + num('cut', 'Комісія зараз, %', t.cut) + num('total', 'Проведено годин', S.preplyHours()) + '</div>' +
        '<div class="field-row">' + num('next', 'Комісія далі, %', t.next) + num('at', 'Від якої години', t.at) + '</div>' +
        '<button class="btn btn--primary" data-act="preply-save">' + icon('check', 16) + 'Зберегти</button>' +
      '</div>' +
      '<div class="price-note mt-2">Година на Preply — 50 хв, урок на 80 хв — півтори. Нові проведені уроки додаються самі.</div>' +
    '</div>';
  };

  V.settings = function () {
    var t = S.db().tutor;

    return settingsPage('',
      '<div class="grid grid--2">' +
        '<div class="card">' +
          '<div class="card-head"><div><h2 class="card-title">Профіль репетитора</h2>' +
          '<div class="card-sub">як вас називати в інтерфейсі</div></div></div>' +
          '<div id="tutor-form">' +
            C.field('Ім\'я', C.input('name', t.name)) +
            C.field('Предмет', C.input('subject', t.subject)) +
            '<div class="field-row field-row--3">' +
              C.field('Ціна за урок', C.input('defaultPrice', t.defaultPrice, C.numAttrs('type="number" step="any"'))) +
              C.field('Валюта', C.select('currency', t.currency || 'UAH',
                U.CURRENCY_CODES.map(function (c) { return { value: c, label: U.symbol(c) + '  ' + c }; }))) +
              C.field('Тривалість, хв', C.input('defaultDuration', t.defaultDuration, 'type="number" step="15" inputmode="numeric"')) +
            '</div>' +
            '<div class="field__hint mb-2">Ці значення підставляються в картку нового учня. ' +
            'У кожного учня валюту можна змінити окремо.</div>' +
            C.field('Постійне посилання на зустріч',
              C.input('meetUrl', t.meetUrl, 'type="url" autocapitalize="off" autocorrect="off" spellcheck="false" ' +
                'placeholder="https://meet.google.com/abc-defg-hij"'),
              'Одне посилання на всі уроки — кнопка «Приєднатися» з’явиться в уроці й на дошці. ' +
              'У окремого учня можна вказати своє в його картці.') +
            '<button class="btn btn--primary" data-act="tutor-save">' + icon('check', 16) + 'Зберегти</button>' +
          '</div>' +
        '</div>' +

        '<div class="stack">' +
          V.preplyCard() +
          (function () {
            var R = window.Rates;
            if (!R) return '';
            var st = R.state();
            var codes = S.currenciesInUse().filter(function (c) { return c !== 'UAH'; });
            if (!codes.length) codes = ['USD', 'EUR'];
            var fresh = R.isFresh();
            return '<div class="card">' +
              '<div class="card-head"><div><h2 class="card-title">Курс валют</h2>' +
              '<div class="card-sub">щоб зводити заробіток у гривні</div></div>' +
              '<button class="btn btn--soft btn--sm spacer" data-act="rates-refresh">' +
              icon('link', 15) + 'Оновити з НБУ</button></div>' +
              '<div class="row small mb-2" style="gap:8px">' +
                (fresh
                  ? C.badge('НБУ на ' + U.fmtDate(st.date), 'badge--green', 'check')
                  : C.badge(st.error ? 'НБУ недоступний' : 'курс не завантажено', 'badge--amber', 'alert')) +
              '</div>' +
              '<div id="rates-form">' +
                '<div class="field-row">' +
                  codes.slice(0, 2).map(function (c) {
                    var auto = st.map[c];
                    return C.field(U.symbol(c) + ' ' + c + ' → ₴',
                      C.input('rate_' + c, R.manual()[c] || '', C.numAttrs('type="number" step="0.01" min="0"') + ' ' +
                        'placeholder="' + (auto ? U.num(auto, 2) : 'напр. 42') + '"'));
                  }).join('') +
                '</div>' +
                '<button class="btn btn--ghost btn--sm" data-act="rates-save">' +
                icon('check', 15) + 'Зберегти вручну</button>' +
              '</div>' +
              '<div class="field__hint mt-2">Спершу програма питає курс у НБУ. Якщо інтернету немає ' +
              'або файл відкрито напряму з диска — використовується курс, введений тут вручну.</div>' +
            '</div>';
          })() +
          V.accountCard() +
          V.telegramCard() +
          /* Одна картка Google Календаря, а не дві поруч. Підключено напряму —
             підписка посиланням (повільна, Google перечитує її раз на кілька
             годин) лише згорнутим запасним способом. */
          (window.GCal && GCal.enabled()
            ? V.gcalCard() +
              '<details class="tech-zone mt-2"><summary>Запасний спосіб — підписка посиланням (оновлюється повільно)</summary>' +
                V.calendarCard() + '</details>'
            : V.gcalCard() + V.calendarCard()) +
        '</div>' +
      '</div>');
  };


  /** Вкладка «Службове»: сюди йдуть, коли щось треба перевірити чи повернути. */
  V.settingsTech = function () {
    var db = S.db();
    return settingsPage('tech', '<div class="stack" style="max-width:760px">' +
          '<div class="card">' +
            '<div class="card-head"><div><h2 class="card-title">Дані</h2>' +
            '<div class="card-sub">' + (syncOn()
            ? 'копії робляться самі, ця кнопка — про запас'
            : 'усе зберігається лише у вашому браузері') + '</div></div></div>' +
            '<div class="row row--wrap" style="gap:10px">' +
              '<button class="btn btn--soft" data-act="export">' + icon('download', 16) + 'Експорт у файл</button>' +
              '<button class="btn btn--ghost" data-act="import">' + icon('upload', 16) + 'Імпорт з файлу</button>' +
            '</div>' +
            '<div class="field__hint mt-2">' + (syncOn()
            ? 'Усе й так лежить на сервері, а кожна зміна дошки — у журналі, тож робити копії не обовʼязково. Файл — про запас: він працює й тоді, коли сервер недоступний.'
            : 'Резервну копію варто робити раз на тиждень. Файл JSON можна перенести на інший комп\'ютер або в інший браузер.') + '</div>' +
          /* Копії в браузері й стан закріплення сховища. Тут, а не всередині
             синхронізації: вони працюють і без входу, і саме сюди людина
             йде, коли щось зникло. */
            '<div class="mt-2" data-vault></div>' +
          '</div>' +

          V.healthCard() +

          '<div class="card">' +
            '<div class="card-head"><div><h2 class="card-title">Що зараз у базі</h2></div></div>' +
            '<div class="grid grid--2" style="gap:12px">' +
            ['students:Учнів:users', 'lessons:Уроків:book', 'homeworks:ДЗ:checklist',
               'payments:Оплат:wallet', 'notes:Нотаток:note', 'materials:Матеріалів:folder',
               'boards:Дошок:board']
              .map(function (x) {
                var p = x.split(':');
                return '<div class="row" style="gap:10px">' +
                    '<span style="color:var(--blue-600)">' + icon(p[2], 17) + '</span>' +
                    '<span class="small muted">' + p[1] + '</span>' +
                    '<span class="spacer bold">' + db[p[0]].length + '</span></div>';
              }).join('') +
              '<div class="row" style="gap:10px">' +
                '<span style="color:var(--blue-600)">' + icon('image', 17) + '</span>' +
                '<span class="small muted">Картинок</span>' +
                '<span class="spacer bold" data-img-usage>…</span></div>' +
            '</div>' +
            '<div class="field__hint mt-2">Усе це лежить на сервері; у браузері — копія для швидкості. ' +
            'Лише файли матеріалів (книжки) живуть на компʼютері, у теці, і відкриваються звідти.</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-head"><div><h2 class="card-title">Небезпечна зона</h2></div></div>' +
            '<div class="row row--wrap" style="gap:10px">' +
              /* Демо-дані з входом поїхали б на сервер вигаданими учнями й
                 оплатами — і змішалися б зі справжніми на всіх пристроях. */
              (window.Cloud && Cloud.available() && Cloud.signedIn() ? '' :
                '<button class="btn btn--ghost" data-act="reset-demo">' + icon('sparkles', 16) + 'Повернути демо-дані</button>') +
              '<button class="btn btn--danger" data-act="wipe">' + icon('trash', 16) + 'Очистити все</button>' +
            '</div>' +
            '<div class="field__hint mt-2">«Очистити все» видаляє учнів, уроки, оплати й нотатки' +
              (window.Cloud && Cloud.available() && Cloud.signedIn() ? ' на всіх ваших пристроях' : '') +
              ' без можливості відновлення. Профіль і налаштування лишаються. Спершу зробіть експорт.</div>' +
          '</div>' +
      '</div>');
  };

  /** Обсяг картинок дізнаємось асинхронно — дописуємо після рендеру. */
  V.fillSettingsAsync = function () {
    var el = document.querySelector('[data-img-usage]');
    if (!el) return;
    if (!window.ImgStore || !window.ImgStore.available()) { el.textContent = '—'; return; }
    Promise.all([window.ImgStore.keys(), window.ImgStore.usage()]).then(function (r) {
      var n = (r[0] || []).length, bytes = r[1] || 0;
      el.textContent = n + (bytes ? ' · ' + (bytes < 1048576
        ? Math.max(1, Math.round(bytes / 1024)) + ' КБ'
        : (bytes / 1048576).toFixed(1) + ' МБ') : '');
    }).catch(function () { el.textContent = '—'; });
  };

  /** Підвантажити фото домашніх завдань — вони лежать в IndexedDB. */
  V.hydratePhotos = function () {
    if (!window.ImgStore || !window.ImgStore.available()) return;
    U.$$('[data-hw-photos]').forEach(function (box) {
      if (box.dataset.done) return;
      box.dataset.done = '1';
      box.dataset.hwPhotos.split(',').filter(Boolean).forEach(function (k) {
        var el = document.createElement('a');
        el.className = 'photo-thumb';
        el.target = '_blank';
        el.rel = 'noopener';
        el.innerHTML = '<img alt="Фото завдання">';
        box.appendChild(el);
        window.ImgStore.get(k).then(function (blob) {
          if (!blob) { el.classList.add('is-missing'); return; }
          var url = URL.createObjectURL(blob);
          el.querySelector('img').src = url;
          el.href = url;
        }).catch(function () { el.classList.add('is-missing'); });
      });
    });
  };

  /* Пошук у довіднику. Запит живе в адресі, а не в змінній: так його можна
     лишити відкритим, перезавантажити сторінку й побачити те саме, а ще
     повернутися до результатів кнопкою «назад». */
  function bindRefSearch() {
    var q = document.querySelector('[data-ref-q]');
    if (!q || !window.App || !App.quietQuery) return;

    var timer = null;
    q.addEventListener('input', function () {
      if (timer) clearTimeout(timer);
      // не перемальовуємо на кожну літеру: двадцять одна тема — це відчутно
      timer = setTimeout(function () { refSearch(q.value.trim()); }, 220);
    });
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { clearTimeout(timer); q.value = ''; refSearch(''); }
    });
  }

  /* Знахідки — у змісті й переліку тем, а шапку з полем пошуку не чіпаємо.
     Раніше перемальовувалась уся сторінка, а поле після кожної паузи в
     наборі ставилось наново й діставало фокус із таймера: iPhone на цьому
     ховав клавіатуру, а Android її знову підкидав. */
  function refSearch(value) {
    var route = App.quietQuery({ q: value });
    if (!route) return;
    var html = route.parts[0] === 'reference' && V.formulas ? V.formulas(route.query)
      : route.parts[0] === 'sheet' ? V.sheet(route.parts[1], route.query)
      : null;
    var tmp = document.createElement('div');
    tmp.innerHTML = html || '';
    var fresh = { main: tmp.querySelector('.ref__main'), nav: tmp.querySelector('.ref__nav') };
    var main = document.querySelector('.ref__main'), nav = document.querySelector('.ref__nav');
    // база формул ще вантажиться чи сторінка інша — тоді вже як звичайно, цілою
    if (!fresh.main || !fresh.nav || !main || !nav) { App.render(); return; }
    main.innerHTML = fresh.main.innerHTML;
    main.scrollTop = 0;
    nav.innerHTML = fresh.nav.innerHTML;
    centerRefNav();
  }

  /* На вузькому екрані перелік тем — рядок, що гортається вбік, і вибрана
     тема ховалась за його краєм. Підкручуємо сам рядок (а не сторінку,
     як зробив би scrollIntoView), щоб вона стала посередині. */
  function centerRefNav() {
    if (window.innerWidth > 1000) return;
    var nav = document.querySelector('.ref__nav');
    var on = nav && nav.querySelector('.ref__t.is-on');
    if (!on) return;
    var r = on.getBoundingClientRect(), nr = nav.getBoundingClientRect();
    nav.scrollLeft += (r.left + r.width / 2) - (nr.left + nr.width / 2);
  }

  /** Спільний хук після кожного рендеру. */
  V.afterRender = function (route) {
    if (route && route.parts && route.parts[0] === 'settings') {
      V.fillSettingsAsync();
      V.fillSyncAsync();
      V.fillVaultAsync();
      V.fillHealthAsync();
      V.fillTelegramAsync();
    }
    bindRefSearch();
    centerRefNav();
    V.hydratePhotos();
    F.fillFolderNotes(document);            // «тека на компʼютері» біля додавання файлів
    // карта буває і в «Карті математики», і в картці учня; без неї — прибирає за собою шухляду
    if (V.mountMathmap) V.mountMathmap(route);
    if (V.mountOlymp && route && route.parts && route.parts[0] === 'olymp') V.mountOlymp();
    if (V.mountBank && route && route.parts && route.parts[0] === 'bank') V.mountBank();
    if (V.mountFormulas && route && route.parts && route.parts[0] === 'reference') V.mountFormulas(route.query);
    V.mountTrainer(route);
    // довгі нотатки в «Моє» згорнуті; позначаємо ті, що справді обрізані, — лише їх і розгортають
    U.$$('.desk__n').forEach(function (n) { n.classList.toggle('is-clamped', n.scrollHeight > n.clientHeight + 4); });
    if (V.scrollScheduleToWork) V.scrollScheduleToWork();

    // курс НБУ потрібен розкладу й фінансам — тягнемо один раз на день
    var needRates = route && route.parts &&
      (route.parts[0] === 'schedule' || route.parts[0] === 'finance' || !route.parts.length);
    if (needRates && window.Rates && !window.Rates.isFresh()) {
      window.Rates.refresh().then(function (ok) {
        if (ok && window.App) window.App.render();
      });
    }
  };

  window.V = V;
})();
