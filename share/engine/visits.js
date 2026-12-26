/* Облік відвідувань дошки: хто, коли й скільки пробув.

   Спільний для сторінки учня й кабінету репетитора. Візит — це вхід на
   дошку; поки сторінка на екрані, раз на хвилину на сервер іде позначка
   «ще тут» (кілька байтів — трафіку від неї не набігає). Тривалість —
   від входу до останньої позначки.

   Сховали сторінку (згорнули, перемкнулись, закрили) — одна остання
   позначка, і вони зупиняються: час не набігає. Повернулись за 5 хв — той
   самий візит; пізніше — новий.

   Сам запис робить send(id, device, at) — у кожної сторінки свій шлях до
   сервера (учень — за посиланням, репетитор — під своїм входом). Читати
   журнал може лише репетитор: на сервері — RLS, див. supabase/board-visits.sql.

   Сторінка учня шле з позначкою й увесь шлях від попередньої: де зупинявся
   (слайд і видима частина) і скільки там пробув — кабінет показує, де саме
   учень був. Дивимось раз на секунду; пролетів повз — не зупинка. */
(function () {
  'use strict';

  var BEAT_MS = 60000;
  var NEW_AFTER_MS = 5 * 60000;
  var LOOK_MS = 1000;            // як часто дивимось, що на екрані
  var STAY_MS = 2000;            // пробув стільки — це місце, а не гортання
  var KEEP = 100;                // місць без звʼязку памʼятаємо не більше

  function newId() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    // старі браузери: той самий вигляд uuid v4
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }

  function deviceOf(ua) {
    ua = String(ua || '');
    if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'планшет';
    if (/Mobi|iPhone|Android/i.test(ua)) return 'телефон';
    return 'компʼютер';
  }

  /** Хвилин між двома мітками часу — округлено, щонайменше одна. */
  function minutes(from, to) {
    var ms = Date.parse(to) - Date.parse(from);
    return Math.max(1, Math.round(ms / 60000));
  }

  /** Чи це той самий вигляд: спільного — щонайменше три чверті. Невідомий — такий самий, як невідомий. */
  function near(a, b) {
    if (!a || !b) return !a && !b;
    var w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
    if (w <= 0 || h <= 0) return false;
    return w * h >= 0.75 * (area(a) + area(b) - w * h);
  }
  function area(r) { return (r[2] - r[0]) * (r[3] - r[1]); }

  /**
   * Шлях по дошці: де був і скільки. where() — { sl, v } або null. Місце, з якого ще не пішов, — here;
   * закінчені — done; те й те лежить, доки сервер не скаже, що отримав.
   */
  function walk(where) {
    var done = [], here = null;
    function leave(t) {
      if (here && t - here.from >= STAY_MS) { here.to = t; done = done.concat(here).slice(-KEEP); }
      here = null;
    }
    return {
      look: function (t) {
        var p = where ? where() : null;
        if (here && p && here.sl === p.sl && near(here.v, p.v)) return;
        leave(t);
        if (p) here = { sl: p.sl, v: p.v, from: t };
      },
      leave: leave,
      /** На якому слайді вже затримався. */
      slide: function (t) { return here && t - here.from >= STAY_MS ? here.sl : null; },
      take: function () { return here ? done.concat(here) : done; },
      /** Сервер отримав ці місця станом на t. */
      sent: function (list, t) {
        done = done.filter(function (x) { return list.indexOf(x) < 0; });
        if (here && list.indexOf(here) >= 0) here.from = t;
      },
      forget: function () { done = []; here = null; }
    };
  }

  /**
   * Почати облік. Повертає stop() — викликати, коли з дошки пішли.
   * send(id, device, path) — записати позначку, повертає обіцянку відповіді; помилки мовчки
   * ковтаються: облік не має заважати уроку. path — [[слайд, вигляд, скільки секунд тому почав там
   * бути, скільки тому кінчив]]: «тому», а не години, бо годинник учня може брехати.
   * where() — де учень зараз: { sl, v }; без нього (кабінет) шлях порожній.
   * Перейшов на інший слайд і затримався — позначка одразу, а не за хвилину. Той самий слайд
   * зайвих не дає: 17.12 на живому уроці їх було вп'ятеро більше, ніж треба.
   */
  function track(send, where) {
    var device = deviceOf(window.navigator && navigator.userAgent);
    var id = newId(), timer = null, hiddenAt = null, stopped = false, path = walk(where), beatAt = 0, told = null;

    function beat() {
      var t = Date.now(), list = path.take(), visit = id;
      beatAt = t;
      if (list.length) told = list[list.length - 1].sl;
      function ago(ms) { return Math.round((t - ms) / 1000); }
      try {
        var p = send(id, device, list.map(function (x) { return [x.sl, x.v, ago(x.from), ago(x.to || t)]; }));
        if (p && p.then) p.then(function (res) { if (res && res.ok && visit === id) path.sent(list, t); }, function () {});
      } catch (e) {}
    }
    function look() {
      var t = Date.now();
      path.look(t);
      var sl = path.slide(t);
      if (t - beatAt >= BEAT_MS || (sl && sl !== told)) beat();
    }
    function run() {
      if (timer) return;
      path.look(Date.now());
      beat();
      timer = setInterval(look, LOOK_MS);
    }
    function pause() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function onVis() {
      if (stopped) return;
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        path.look(hiddenAt);
        beat();
        path.leave(hiddenAt);
        pause();
      } else {
        if (hiddenAt !== null && Date.now() - hiddenAt >= NEW_AFTER_MS) { id = newId(); path.forget(); }
        hiddenAt = null;
        run();
      }
    }

    document.addEventListener('visibilitychange', onVis);
    if (document.visibilityState !== 'hidden') run(); else hiddenAt = Date.now();

    return function stop() {
      if (stopped) return;
      stopped = true;
      pause();
      document.removeEventListener('visibilitychange', onVis);
    };
  }

  // день за місцевим часом: 2026-12-13
  function dayOf(iso) {
    var d = new Date(iso);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /**
   * Підсумок для картки учня: візити по днях (свіжі вище, у межах дня — за
   * часом входу) і скільки хвилин за останні 30 днів. По днях, а не по
   * уроках: дошка одна на всі уроки, і всі візити — під номером одного.
   */
  function summary(rows, lessonIds, now) {
    var mine = {}, by = {};
    (lessonIds || []).forEach(function (id) { mine[id] = 1; });
    var month = { student: 0, studentVisits: 0, tutor: 0, tutorVisits: 0 };
    var from = now - 30 * 86400000;
    (rows || []).forEach(function (r) {
      if (!r || !mine[r.lesson_id]) return;
      var v = { who: r.who, device: r.device || '', start: r.started_at, end: r.last_at, min: minutes(r.started_at, r.last_at) };
      var day = dayOf(v.start);
      (by[day] = by[day] || []).push(v);
      if (Date.parse(v.start) >= from) {
        if (v.who === 'student') { month.student += v.min; month.studentVisits++; }
        else { month.tutor += v.min; month.tutorVisits++; }
      }
    });
    var days = Object.keys(by).sort().reverse().map(function (day) {
      return { day: day, visits: by[day].sort(function (a, b) { return a.start < b.start ? -1 : 1; }) };
    });
    return { days: days, month: month };
  }

  /* Правила обліку — назовні: за ними ж кабінет зливає заходи в один раз
     (колонка «Що робив учень», views-board.js). */
  window.Visits = { track: track, deviceOf: deviceOf, minutes: minutes, summary: summary, near: near,
    NEW_AFTER_MS: NEW_AFTER_MS, BEAT_MS: BEAT_MS };
})();
