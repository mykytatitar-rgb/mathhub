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

   Сторінка учня шле з позначкою й те, де він на дошці (слайд і видиму
   частину, share.html), — так кабінет показує, де саме учень був. Перейшов на
   інший слайд — nudge(was): одразу позначка з тим, що бачив на попередньому
   востаннє, а з новим — трохи згодом, щоб і коротка зупинка лишилась у сліді. */
(function () {
  'use strict';

  var BEAT_MS = 60000;
  var NEW_AFTER_MS = 5 * 60000;
  var NUDGE_MS = 3000;           // перейшов на інший слайд — позначка за 3 с; гортав швидко — одна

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

  /**
   * Почати облік. Повертає stop() — викликати, коли з дошки пішли.
   * send(id, device, at) — записати позначку; помилки мовчки ковтаються:
   * облік не має заважати уроку. at — місце, з якого учень щойно пішов
   * ({ sl, v }); без нього позначка — про те, де він зараз.
   * where() — де учень зараз (слайд), якщо сторінка це знає: позначка з
   * nudge() іде лише тоді, коли місце інше, ніж у сервера. 17.12: на живому
   * уроці кожен штрих репетитора перемальовує той самий слайд, і без цього
   * година уроку давала вп'ятеро більше запитів.
   */
  function track(send, where) {
    var device = deviceOf(window.navigator && navigator.userAgent);
    var id = newId(), timer = null, nudged = null, hiddenAt = null, stopped = false, sent;

    function place() { return where ? where() : undefined; }
    function beat(at) {
      try {
        sent = at ? at.sl : place();
        var p = send(id, device, at);
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    function run() {
      if (timer) return;
      beat();
      timer = setInterval(function () { beat(); }, BEAT_MS);
    }
    function pause() {
      if (timer) { clearInterval(timer); timer = null; }
      if (nudged) { clearTimeout(nudged); nudged = null; }
    }
    function onVis() {
      if (stopped) return;
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        beat();
        pause();
      } else {
        if (hiddenAt !== null && Date.now() - hiddenAt >= NEW_AFTER_MS) id = newId();
        hiddenAt = null;
        run();
      }
    }

    document.addEventListener('visibilitychange', onVis);
    if (document.visibilityState !== 'hidden') run(); else hiddenAt = Date.now();

    function stop() {
      if (stopped) return;
      stopped = true;
      pause();
      document.removeEventListener('visibilitychange', onVis);
    }
    /** Місце на дошці змінилось: позначка за NUDGE_MS. Схована сторінка чи облік зупинено — нічого.
        was — де учень був щойно ({ sl, v }): пішов зі слайда, який знає сервер, — одразу
        позначка з тим, що там бачив, інакше лишився б вигляд з минулої хвилини. */
    stop.nudge = function (was) {
      if (!timer) return;
      if (nudged) { clearTimeout(nudged); nudged = null; }
      var here = place();
      if (was && was.sl === sent && was.sl !== here) beat(was);
      if (where && here === sent) return;             // сервер і так знає це місце
      nudged = setTimeout(function () { nudged = null; beat(); }, NUDGE_MS);
    };
    return stop;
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
  window.Visits = { track: track, deviceOf: deviceOf, minutes: minutes, summary: summary,
    NEW_AFTER_MS: NEW_AFTER_MS, BEAT_MS: BEAT_MS };
})();
