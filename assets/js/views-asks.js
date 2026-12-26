/* Питання учнів на дошці — у кабінеті.

   Учень лишає питання під шматочком дошки (share/engine/asks.js). Щоб репетитор дізнався про нього, не
   відкриваючи дошки: раз на хвилину питаємо сервер номер останньої дії (один рядок). Зʼявились дії
   учнів — дочитуємо ті дошки. Самі питання живуть лише на дошках, окремого списку немає: відповіли
   чи стерли — і тут їх уже немає.

   Тихо, як «Від учнів» (views-tg.js): пункт у бічній панелі, картка на «Огляді», лічильник на картці
   дошки учня. */
(function () {
  'use strict';

  var V = window.V, closeList = null, CURSOR = 'mathhub.asks.after', EVERY = 60000;

  /** Питання без відповіді, найдавніші першими: [{ board, sl, it, student }]. */
  function waiting() {
    var out = [];
    (S.db().boards || []).forEach(function (b) {
      var l = b && S.get('lessons', b.lessonId), st = l && S.get('students', l.studentId);
      if (st) BoardCore.asks(b).forEach(function (q) { out.push({ board: b.lessonId, sl: q.sl, it: q.it, student: st }); });
    });
    return U.sortBy(out, function (q) { return q.it.pubAt || 0; });
  }

  /** Скільки питань чекає від цього учня. */
  V.asksOf = function (studentId) { return waiting().filter(function (q) { return q.student.id === studentId; }).length; };

  function row(q) {
    return '<button class="list__item list__item--btn" data-act="ask-open" data-arg="' + U.esc(q.board + ':' + q.it.id) + '">' +
      '<span class="tg-who ask-who">?</span>' +
      '<div style="flex:1;min-width:0"><div class="bold truncate">' + Frac.html(q.it.v) + '</div>' +
      '<div class="small muted">' + U.esc(q.student.name + (q.it.pubAt ? ' · ' + U.fmtDateTime(new Date(q.it.pubAt).toISOString()) : '')) + '</div></div>' +
      icon('chevronR', 16, 'style="color:var(--muted-2)"') + '</button>';
  }

  V.askSideItem = function () {
    var n = waiting().length;
    return n ? '<button class="nav-item nav-item--ask" data-act="asks" aria-label="Питання учнів на дошці" title="Учні питають на дошці">' +
      icon('board', 19) + '<span>Питання</span><span class="nav-item__count">' + n + '</span></button>' : '';
  };

  V.askDashCard = function () {
    var list = waiting();
    return list.length ? '<div class="card mb-3 tg-dash"><div class="card-head"><div><h2 class="card-title">Питання на дошці</h2></div></div>' +
      '<div class="list">' + list.map(row).join('') + '</div></div>' : '';
  };

  V.askActions = {
    'asks': function () {
      var list = waiting();
      if (list.length === 1) { V.askActions['ask-open'](list[0].board + ':' + list[0].it.id); return; }
      closeList = C.modal({ title: 'Питання на дошці', body: '<div class="list">' + list.map(row).join('') + '</div>', onClose: function () { closeList = null; } });
    },
    // «дошка:питання» → дошка учня на тому слайді, картка питання відкрита
    'ask-open': function (arg) {
      var q = waiting().filter(function (x) { return x.board + ':' + x.it.id === arg; })[0];
      if (!q) return;
      if (closeList) closeList();
      S.rememberSlide(q.board, q.sl);
      V.askGoal = { board: q.board, id: q.it.id };          // дошка відкриється — покаже (views-board.js)
      App.go('#/board/' + S.lessonNow(q.student.id).id);
    }
  };

  /* ---------- Чи є нове ---------- */

  function get(query) {
    return Cloud.request('/rest/v1/board_ops?' + query, { method: 'GET' }).then(function (res) {
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    });
  }

  /** Дошки, де учні писали між діями from і to: { дошка: номер останньої дії }. */
  function touched(from, to, out) {
    return get('select=id,board&author=eq.student&id=gt.' + from + '&id=lte.' + to + '&order=id.asc&limit=1000').then(function (rows) {
      rows.forEach(function (r) { out[r.board] = r.id; });
      return rows.length < 1000 ? out : touched(rows[rows.length - 1].id, to, out);
    });
  }

  function pull(boards) {
    return Object.keys(boards).filter(function (id) { return S.getBoard(id); }).reduce(function (p, id) {
      return p.then(function (all) {
        return BoardOps.pull(id).then(function () {
          var s = S.getBoard(id)._sync;
          return all && !!s && s.seen >= boards[id];        // не дочиталась — спитаємо ще раз
        });
      });
    }, Promise.resolve(true));
  }

  function poll() {
    if (!Cloud.available() || !Cloud.signedIn()) return Promise.resolve();
    var before = waiting().length, was = localStorage.getItem(CURSOR);
    return get('select=id&order=id.desc&limit=1').then(function (rows) {
      var top = rows.length ? rows[0].id : 0;
      if (was !== null && Number(was) >= top) return;
      // перший раз на цьому пристрої: давні дошки дочитуються, коли їх відкривають
      return (was === null ? Promise.resolve(true) : touched(Number(was), top, {}).then(pull)).then(function (all) {
        if (all) localStorage.setItem(CURSOR, String(top));
      });
    }).then(function () { if (waiting().length !== before) news(); }, function () { /* немає мережі — за хвилину ще раз */ });
  }

  /** Лічильник — на екран, але не посеред набору, вікна чи дошки. */
  function news() {
    var busy = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (window.App && App.render && !busy && !document.querySelector('#modal-root .modal') && !/^#\/board\//.test(location.hash)) App.render();
  }

  window.AskInbox = {
    poll: poll,
    start: function () {
      poll();
      setInterval(function () { if (document.visibilityState !== 'hidden') poll(); }, EVERY);
      window.addEventListener('focus', poll);
    }
  };
})();
