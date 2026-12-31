/* ============================================================
   Вектор — «Наставник»: учитель, який памʼятає людину й веде її роками.
   ============================================================

   31.12.26: «я хочу мати учителя, сенсея, ментора, наставника… перш за все в моєму розвитку, мого
   потенціалу» — а ще в математиці, викладанні, справах і коли важко. Як має вести, людина ще не знає,
   тож манера перемикається одним дотиком.

   Записи — у db.mentor, кожен окремо (recsync.js):
     k: 'm' — репліка (who: 'me' | 'mentor', t, at);  'f' — що наставник памʼятає (t);
        's' — крок (t, st: '' | 'done' | 'skip', on: день);  'h' — як веде (id 'how', manner);
        'p' — оцінка потенціалу (side: 'strong' | 'grow', t — разом із підставою).
   Відповідає server/src/mentor.ts (Gemini). Туди йдуть розмова, памʼять, кроки й кілька чисел про роботу —
   без імен учнів і без грошей. Сервер нічого з цього не зберігає. */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, V = window.V, icon = window.icon, M = {};
  var draft = '', busy = false, failed = '', openedFor = '';     // openedFor — день, який уже пробували відкрити
  var SENT = 40, SHOWN = 60, more = 1;

  var MANNERS = [['lead', 'Веде щодня', 'Сам відкриває день, тримає напрям і пропонує крок'], ['wait', 'Чекає', 'Відповідає, коли пишуть, і нічого не вимагає'],
    ['sensei', 'Суворий сенсей', 'Мало слів, висока планка, питає про зроблене']];
  var STARTS = ['Познайомся зі мною: питай', 'Який у мене потенціал і куди його вести?', 'Хочу рости в математиці — з чого почати?', 'Був важкий урок. Як вести його краще?',
    'Хочу знімати відео з математики, але не починаю', 'Мені зараз важко'];

  var JUDGE = 'Оціни мій потенціал чесно: що вже доведено, що лише ймовірно, що мене стримує і чого ти ще не знаєш.';

  var NOTE = 'Відповідає ШІ Google Gemini. Туди йдуть ця розмова, кроки, памʼять, оцінка, кількість уроків і теми вашої карти — без імен учнів і без грошей. ' +
    'На безкоштовному тарифі Google може вчити на цьому свої моделі, тож таємниць тут краще не писати.';

  /* ---------- Записи ---------- */

  function of(k) { return S.db().mentor.filter(function (x) { return x.k === k; }).sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }); }
  function add(k, o) { return S.add('mentor', Object.assign({ k: k, at: new Date().toISOString() }, o)); }
  M.log = function () { return of('m'); };
  M.facts = function () { return of('f'); };
  M.steps = function () { return of('s'); };
  M.portrait = function () { return of('p'); };
  M.open = function () { return M.steps().filter(function (s) { return !s.st; }); };
  M.manner = function () { var h = S.get('mentor', 'how'); return h ? h.manner : 'lead'; };
  M.setManner = function (m) {
    if (S.get('mentor', 'how')) S.update('mentor', 'how', { manner: m });
    else add('h', { id: 'how', manner: m });
  };

  /* ---------- Що він бачить ---------- */

  function lessons(from, to) {
    var today = U.today(), list = S.doneLessonsBetween(U.addDays(today, from), U.addDays(today, to));
    return U.pl(list.length, 'урок', 'уроки', 'уроків') + ', ' + U.num(U.sum(list, function (l) { return l.duration || 60; }) / 60, 1) + ' год';
  }

  /** Кілька рядків про роботу: самі числа й теми карти. Імен учнів і грошей тут немає. */
  M.life = function () {
    var today = S.lessonsOnDay(U.today()).filter(function (l) { return l.status === 'planned' || l.status === 'done'; }), map = S.mapEntries(), ids = Object.keys(map);
    function at(s) { return ids.filter(function (id) { return Number(map[id].s) === s; }); }
    var out = ['Уроків сьогодні: ' + today.length, 'Проведено за останні 7 днів: ' + lessons(-6, 0), 'За 7 днів до того: ' + lessons(-13, -7), 'Активних учнів: ' + S.students().length];
    var done = M.steps().filter(function (s) { return s.st; }), learnt = S.db().study.filter(function (c) { return c.k === 'c'; });
    out.push('Усього проведено: ' + lessons(-36500, 0));
    if (done.length) out.push('Кроків наставника: зроблено ' + done.filter(function (s) { return s.st === 'done'; }).length + ' з ' + done.length);
    if (learnt.length) out.push('Нових понять розібрано: ' + learnt.length + ', із них зрозуміло ' + learnt.filter(function (c) { return c.ok; }).length);
    var now = at(1).filter(LessonTopics.known);
    if (now.length) out.push('У своїй карті математики вивчає: ' + now.slice(0, 8).map(LessonTopics.name).join(', '));
    if (at(3).length) out.push('Тем карти закрито: ' + at(3).length);
    var vids = window.Promo ? Promo.videos() : [];
    if (vids.length) out.push('Відео для YouTube: викладено ' + vids.filter(function (v) { return v.st === 'out'; }).length + ', у роботі ' + Promo.open().length + ', ідей ' + vids.filter(function (v) { return v.st === 'idea'; }).length);
    return out;
  };

  function now() {
    var d = new Date();
    return U.ymd(d) + ', ' + U.DAYS_FULL[d.getDay()] + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /* ---------- Розмова ---------- */

  function drop(list, numbers) { (numbers || []).forEach(function (n) { if (list[n - 1]) S.remove('mentor', list[n - 1].id); }); }
  function keep(facts, portrait, r) {
    drop(facts, r.forget);
    drop(portrait, r.revise);
    (r.portrait || []).forEach(function (p) { add('p', { side: p.side, t: p.t }); });
    (r.remember || []).forEach(function (t) { add('f', { t: t }); });
    if (r.step) add('s', { t: r.step, st: '' });
    add('m', { who: 'mentor', t: r.text });
  }

  /** Спитати наставника: open — хай сам відкриє день; інакше відповідає на останню репліку. */
  M.ask = function (open) {
    if (busy) return Promise.resolve();
    var facts = M.facts().slice(-80), portrait = M.portrait().slice(-20);
    busy = true; failed = '';
    paint();
    return V.readBoard({
      mode: 'mentor', open: !!open, manner: M.manner(), now: now(), life: M.life(),
      facts: facts.map(function (f) { return f.t; }),
      portrait: portrait.map(function (p) { return { side: p.side, t: p.t }; }),
      steps: M.steps().slice(-20).map(function (s) { return { t: s.t, st: s.st, on: s.on || String(s.at).slice(0, 10) }; }),
      log: M.log().slice(-SENT).map(function (m) { return { who: m.who, t: m.t }; })
    }).then(function (r) { busy = false; keep(facts, portrait, r); paint(true); }, function (e) {
      console.warn('наставник', e);
      busy = false; failed = open ? '' : FAILS[e.message] || 'Відповідь не дійшла.';   // день відкриється іншим разом — мовчки
      paint(true);
    });
  };
  var FAILS = {
    net: 'Немає інтернету.', unreachable: 'Сервер не відповідає.', auth: 'Вхід застарів — увійдіть у кабінет ще раз.',
    busy: 'Безкоштовний ліміт Gemini на зараз вичерпано. Спробуйте за кілька хвилин.', refusal: 'Gemini не взявся відповідати на це. Спробуйте сказати інакше.'
  };

  M.say = function (text) {
    var t = String(text || '').trim();
    if (!t || busy) return Promise.resolve();
    draft = '';
    add('m', { who: 'me', t: t });
    return M.ask();
  };

  function talkedToday(log) { var last = log[log.length - 1]; return !!last && U.ymd(new Date(last.at)) === U.ymd(new Date()); }

  /** Сам відкриває день — раз на день, коли веде він, і лише після першої розмови. */
  function openDay() {
    var log = M.log(), day = U.ymd(new Date());
    if (busy || openedFor === day || M.manner() === 'wait' || !log.length || talkedToday(log) || !Cloud.signedIn()) return;
    openedFor = day;
    M.ask(true);
  }

  /* ---------- Сторінка ---------- */

  function here() { return location.hash.split('?')[0] === '#/mentor'; }

  function rich(t) {
    return t.split(/\n{2,}/).map(function (p) {
      return '<p>' + p.split('\n').map(function (l) { return window.MathFmt.text(l).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); }).join('<br>') + '</p>';
    }).join('');
  }
  function dayOf(m) { return U.ymd(new Date(m.at)); }
  function logHtml() {
    var all = M.log(), log = all.slice(-SHOWN * more), day = '';
    return (all.length > log.length ? '<button class="btn btn--ghost btn--sm me-more" data-act="me-more">Раніше</button>' : '') +
      log.map(function (m) {
        var d = dayOf(m), head = d === day ? '' : '<div class="me-day">' + U.fmtDateLong(new Date(m.at)) + '</div>';
        day = d;
        return head + '<div class="me-m me-m--' + (m.who === 'me' ? 'me' : 'he') + '">' + rich(m.t) + '</div>';
      }).join('') +
      (busy ? '<div class="me-m me-m--he me-wait" role="status" aria-label="Наставник думає"><i></i><i></i><i></i></div>' : '') +
      (failed ? '<div class="me-fail">' + failed + ' <button class="btn btn--soft btn--sm" data-act="me-again">Ще раз</button></div>' : '');
  }
  function firstHtml() {
    return '<div class="me-first"><h2>Про що почнемо?</h2>' + STARTS.map(function (s) {
      return '<button class="me-start" data-act="me-start" data-arg="' + U.esc(s) + '">' + U.esc(s) + '</button>';
    }).join('') + '<p class="me-none">' + NOTE + '</p></div>';
  }

  function stepsHtml() {
    var done = M.steps().filter(function (s) { return s.st === 'done'; }), open = M.open();
    return '<div class="card"><h2 class="card-title">Кроки</h2>' +
      (open.length ? open.map(function (s) {
        return '<div class="me-step"><button class="me-check" data-act="me-done" data-arg="' + s.id + '" title="Зроблено" aria-label="Зроблено"></button><span>' + window.MathFmt.text(s.t) +
          '</span><button class="icon-btn" data-act="me-skip" data-arg="' + s.id + '" title="Прибрати" aria-label="Прибрати">' + icon('x', 15) + '</button></div>';
      }).join('') : '<p class="me-none">Крок зʼявиться, коли до нього дійде розмова.</p>') +
      (done.length ? '<details class="me-way"><summary>Зроблено: ' + done.length + '</summary>' + done.slice().reverse().map(function (s) {
        return '<div class="me-was"><b>' + U.fmtDate(new Date(s.on)) + '</b> ' + window.MathFmt.text(s.t) + '</div>';
      }).join('') + '</details>' : '') + '</div>';
  }
  function line(x, label) {
    return '<div class="me-fact"><span>' + window.MathFmt.text(x.t) + '</span><button class="icon-btn" data-act="me-forget" data-arg="' + x.id + '" title="' + label + '" aria-label="' + label + '">' + icon('x', 14) + '</button></div>';
  }
  function portraitHtml() {
    var all = M.portrait();
    return '<div class="card"><h2 class="card-title">Потенціал</h2>' + [['strong', 'Сильне'], ['grow', 'Що стримує']].map(function (s) {
      var list = all.filter(function (p) { return p.side === s[0]; });
      return list.length ? '<div class="me-side-' + s[0] + '"><h3>' + s[1] + '</h3>' + list.map(function (p) { return line(p, 'Не погоджуюсь — прибрати'); }).join('') + '</div>' : '';
    }).join('') + (all.length ? '' : '<p class="me-none">Оцінка складеться зі зробленого й сказаного, не з компліментів.</p>') +
      '<button class="btn btn--soft btn--sm me-judge" data-act="me-judge">Оцінити чесно</button></div>';
  }
  function mannerHtml() {
    var cur = M.manner();
    return '<div class="card"><h2 class="card-title">Як веде</h2><div class="me-how">' + MANNERS.map(function (m) {
      return '<button class="chip' + (m[0] === cur ? ' is-active' : '') + '" aria-pressed="' + (m[0] === cur) + '" data-act="me-manner" data-arg="' + m[0] + '" title="' + m[2] + '">' + m[1] + '</button>';
    }).join('') + '</div><p class="me-none">' + MANNERS.filter(function (m) { return m[0] === cur; })[0][2] + '.</p></div>';
  }
  function factsHtml() {
    var facts = M.facts();
    return '<div class="card"><details class="me-facts"' + (facts.length && facts.length < 6 ? ' open' : '') + '><summary class="card-title">Що памʼятає' + (facts.length ? ': ' + facts.length : '') + '</summary>' +
      facts.slice().reverse().map(function (f) { return line(f, 'Забути'); }).join('') +
      '<p class="me-none">' + (M.log().length ? NOTE : 'Поки нічого.') + '</p></details></div>';
  }

  function sideHtml() { return stepsHtml() + portraitHtml() + mannerHtml() + factsHtml(); }

  V.mentor = function () {
    return C.hero({ short: true, title: 'Наставник' }) +
      '<div class="page me"><div class="card me-talk"><div class="me-log" data-me-log>' + (M.log().length ? logHtml() : firstHtml()) + '</div>' +
        '<div class="me-write"><textarea class="textarea" data-me-in rows="1" aria-label="Написати наставнику" placeholder="Написати…"></textarea>' +
        '<button class="btn btn--primary" data-act="me-send" aria-label="Надіслати" title="Надіслати (Enter)">' + icon('send', 18) + '</button></div></div>' +
        '<div class="me-side" data-me-side>' + sideHtml() + '</div></div>';
  };

  function grow(f) { f.style.height = 'auto'; f.style.height = Math.min(f.scrollHeight + 2, 220) + 'px'; }
  function down() { var l = document.querySelector('[data-me-log]'); if (l && M.log().length) l.scrollTop = l.scrollHeight; }

  /** Оновити розмову й бічне на місці: поле, у якому пишуть, не чіпаємо. all — і бічне. */
  function paint(all) {
    if (!here()) return;
    var log = document.querySelector('[data-me-log]'), side = document.querySelector('[data-me-side]');
    if (!log) return;
    log.innerHTML = M.log().length ? logHtml() : firstHtml();
    if (all && side) side.innerHTML = sideHtml();
    down();
  }

  /** Після показу сторінки: недописане — на місце, розмова — донизу, новий день — відкрити. */
  V.mountMentor = function () {
    var f = document.querySelector('[data-me-in]');
    if (!f) return;
    f.value = draft;
    grow(f);
    f.addEventListener('input', function () { draft = f.value; grow(f); });
    f.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || C.touchy()) return;
      e.preventDefault();
      send();
    });
    down();
    openDay();
  };

  function send() {
    var f = document.querySelector('[data-me-in]'), t = f.value;
    if (busy || !t.trim()) return;
    f.value = '';
    grow(f);
    M.say(t);
  }

  /** Крок — на «Огляді», де його видно щодня; немає кроку — нічого. */
  V.mentorDashCard = function () {
    var s = M.open()[0];
    return s ? '<div class="card me-dash mb-3"><button class="me-check" data-act="me-done" data-arg="' + s.id + '" title="Зроблено" aria-label="Зроблено"></button>' +
      '<button class="me-dash__t" data-act="nav" data-arg="#/mentor"><b>Крок</b> ' + window.MathFmt.text(s.t) + '</button></div>' : '';
  };

  V.mentorActions = {
    'me-send': send,
    'me-start': function (t) { M.say(t); },
    'me-judge': function () { M.say(JUDGE); },
    'me-again': function () { M.ask(); },
    'me-more': function () { more++; paint(); document.querySelector('[data-me-log]').scrollTop = 0; },
    'me-manner': function (m) { M.setManner(m); paint(true); },
    'me-done': function (id) { S.update('mentor', id, { st: 'done', on: U.ymd(new Date()) }); if (here()) paint(true); else window.App.render(); },
    'me-skip': function (id) { S.update('mentor', id, { st: 'skip', on: U.ymd(new Date()) }); paint(true); },
    'me-forget': function (id) { S.remove('mentor', id); paint(true); }
  };

  window.Mentor = M;
})();
