/* Від учнів у Telegram.

   Учень пише в особистий чат репетитора: фото домашки, файл, посилання.
   Бот, підключений через Telegram Business, бачить ці чати, і кабінет
   кладе матеріал у скриньку (tginbox.js). Тут — позначка «Від учнів · N»
   у бічній панелі й на «Огляді» та вікно, де репетитор вирішує: фото — на
   дошку учня (на яку й куди — показує сам), файли й посилання — у
   «Матеріали» учня. Нічого не публікується без його дозволу.

   Тихо: ні спливаючих повідомлень, ні звуків — лише лічильник, який
   видно, коли поглянеш. */

(function () {
  'use strict';

  var V = window.V;

  function on() { return !!(window.TgInbox && TgInbox.enabled()); }

  function groups() {
    return on() ? TgInbox.fromStudents(TgInbox.list(), S.db().students, TgInbox.ignored()) : [];
  }

  function waiting() { return on() ? TgInbox.waiting(TgInbox.list(), TgInbox.ignored()) : 0; }

  function parts(g) {
    return [
      g.photos.length ? U.pl(g.photos.length, 'фото', 'фото', 'фото') : '',
      g.files.length ? U.pl(g.files.length, 'файл', 'файли', 'файлів') : '',
      g.links.length ? U.pl(g.links.length, 'посилання', 'посилання', 'посилань') : ''
    ].filter(Boolean).join(', ');
  }

  /** Пункт у бічній панелі — лише коли є що вирішити. */
  V.tgSideItem = function () {
    var n = waiting();
    if (!n) return '';
    return '<button class="nav-item nav-item--tg" data-act="tg-students" aria-label="Від учнів у Telegram" ' +
      'title="Учні надіслали в Telegram фото, файли чи посилання">' + icon('send', 19) +
      '<span>Від учнів</span><span class="nav-item__count">' + n + '</span></button>';
  };

  /** Картка на «Огляді»: хто що надіслав. */
  V.tgDashCard = function () {
    var gs = groups();
    if (!gs.length) return '';
    return '<div class="card mb-3 tg-dash">' +
      '<div class="card-head"><div><h2 class="card-title">Від учнів у Telegram</h2>' +
        '<div class="card-sub">опублікуйте на дошку чи в матеріали учня</div></div>' +
        '<button type="button" class="btn btn--soft btn--sm" data-act="tg-students">Переглянути' + icon('chevronR', 15) + '</button></div>' +
      '<div class="list">' + gs.slice(0, 4).map(function (g) {
        var st = g.student ? S.get('students', g.student) : null;
        return '<button type="button" class="list__item list__item--btn" data-act="tg-students">' +
          (st ? C.avatar(st, 32) : '<span class="tg-who">' + icon('send', 16) + '</span>') +
          '<div style="flex:1;min-width:0"><div class="bold truncate">' + U.esc(g.name) +
            (st ? '' : ' <span class="muted small">· хто це?</span>') + '</div>' +
          '<div class="small muted">' + U.esc(parts(g) + ' · ' + U.fmtDateTime(g.at)) + '</div></div>' +
          icon('chevronR', 16, 'style="color:var(--muted-2)"') + '</button>';
      }).join('') + '</div></div>';
  };

  function sizeText(n) {
    return !n ? '' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' КБ' : (n / 1048576).toFixed(1) + ' МБ';
  }

  function shortUrl(u) {
    return String(u).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  }

  /* Поля без name: це не форма, і закрити вікно можна без питання про незбережене. */
  function groupHtml(g) {
    var st = g.student ? S.get('students', g.student) : null;
    var key = U.esc(String(g.chat));
    var who = st
      ? C.avatar(st, 36) + '<div class="tg-g__who"><b class="truncate">' + U.esc(st.name) + '</b>' +
          '<span class="small muted">' + U.esc((g.user ? '@' + g.user + ' · ' : '') + U.fmtDateTime(g.at)) + '</span></div>'
      : '<span class="tg-who">' + icon('send', 17) + '</span>' +
        '<div class="tg-g__who"><b class="truncate">' + U.esc(g.name) + (g.user ? ' · @' + U.esc(g.user) : '') + '</b>' +
          '<span class="small muted">Хто це з учнів?</span></div>';
    var pick = st ? '' :
      '<div class="tg-g__pick"><select class="select" data-tg-who="' + key + '" aria-label="Хто це з учнів">' +
        '<option value="">Оберіть учня…</option>' +
        S.students().map(function (s) { return '<option value="' + U.esc(s.id) + '">' + U.esc(s.name) + '</option>'; }).join('') +
      '</select><button type="button" class="btn btn--ghost btn--sm" data-tg-ignore="' + key + '">Не учень</button></div>';

    var photos = g.photos.length
      ? '<div class="tg-g__h">Фото — на дошку</div><div class="tg-g__photos">' + g.photos.map(function (it) {
          return '<label class="tg-ph"><input type="checkbox" checked data-tg-pick="' + U.esc(it.id) + '">' +
            '<span class="tg-ph__img" data-tg-th="' + U.esc(it.id) + '"></span>' +
            (it.note ? '<span class="tg-ph__note truncate">' + Frac.html(it.note) + '</span>' : '') + '</label>';
        }).join('') + '</div>' : '';
    var files = g.files.length
      ? '<div class="tg-g__h">Файли — у матеріали учня</div>' + g.files.map(function (it) {
          var big = it.file.size > 20 * 1048576;
          return '<label class="tg-row' + (big ? ' is-off' : '') + '"><input type="checkbox"' + (big ? ' disabled' : ' checked') +
            ' data-tg-pick="' + U.esc(it.id) + '">' + icon('file', 16) +
            '<span class="truncate">' + U.esc(it.file.name) + '</span>' +
            '<span class="small muted nowrap">' + U.esc(big ? 'понад 20 МБ — лише з чату' : sizeText(it.file.size)) + '</span></label>';
        }).join('') : '';
    var links = g.links.length
      ? '<div class="tg-g__h">Посилання — у матеріали учня</div>' + g.links.map(function (it) {
          return '<label class="tg-row"><input type="checkbox" checked data-tg-pick="' + U.esc(it.id) + '">' + icon('link', 16) +
            '<span class="truncate">' + U.esc(it.links.map(shortUrl).join(', ')) + '</span></label>';
        }).join('') : '';

    return '<section class="tg-g" data-tg-group="' + key + '">' +
      '<div class="tg-g__head">' + who + '</div>' + pick + photos + files + links +
      '<div class="tg-g__acts">' +
        '<button type="button" class="btn btn--ghost btn--sm" data-tg-drop="' + key + '" ' +
          'title="Не публікувати — прибрати з цього списку (у Telegram усе лишається)">Не публікувати</button>' +
        '<button type="button" class="btn btn--primary btn--sm" data-tg-go="' + key + '"' + (st ? '' : ' disabled') + '>' +
          'Опублікувати позначене</button>' +
      '</div></section>';
  }

  function setupHtml() {
    var bot = TgInbox.bot();
    return '<div class="tg-empty">Поки нічого. Щоб бачити, що учні надсилають вам у Telegram:</div>' +
      '<ol class="setup-steps">' +
        '<li>У <b>@BotFather</b>: /mybots → @' + U.esc(bot) + ' → Bot Settings → <b>Business Mode</b> → увімкнути.</li>' +
        '<li>У Telegram (потрібен Premium): Налаштування → <b>Telegram Business</b> → <b>Чат-боти</b> → вписати @' +
          U.esc(bot) + '.</li>' +
        '<li>Там же — «Доступ»: <b>лише вибрані чати</b> й додати учнів (чужі розмови боту ні до чого). ' +
          'Права відповідати не потрібні — бот лише читає.</li>' +
        '<li>Учневі у «Вектор» нічого робити не треба: хай шле вам фото, файли й посилання, як завжди. ' +
          'Упізнаю за ніком із картки учня (поле Telegram), а незнайомого спитаю.</li>' +
      '</ol>' +
      '<div class="field__hint">Читаю, поки «Вектор» відкритий на будь-якому пристрої. Telegram тримає нове лише добу — ' +
        'не відкривали довше, то надіслане за цей час лишиться тільки в чаті.</div>';
  }

  var openNow = null;          // перемалювати відкрите вікно, коли щось змінилось

  V.tgStudents = function () {
    if (!on()) { U.toast('Спершу підключіть бота: дошка → «Telegram»', 'err'); return; }
    var gs = groups();
    C.modal({
      title: 'Від учнів у Telegram',
      sub: gs.length ? 'позначте, що опублікувати; решта лишається в чаті' : '@' + TgInbox.bot(),
      wide: true,
      body: '<div data-tg-box>' + (gs.length ? gs.map(groupHtml).join('') : setupHtml()) + '</div>',
      buttons: [{ label: 'Закрити', kind: 'btn--ghost', act: 'cancel' }],
      onMount: function (root, close) {
        var box = root.querySelector('[data-tg-box]');
        openNow = function () {
          if (!box.isConnected) { openNow = null; return; }
          var now = groups();
          box.innerHTML = now.length ? now.map(groupHtml).join('') : setupHtml();
          thumbs(box, now);
        };
        thumbs(box, gs);
        box.addEventListener('change', function (e) {
          var sel = e.target.closest('[data-tg-who]');
          if (!sel || !sel.value) return;
          var chat = Number(sel.dataset.tgWho), g = find(chat), st = S.get('students', sel.value);
          var patch = { tgId: chat };
          if (st && !st.telegram && g && g.user) patch.telegram = '@' + g.user;
          S.update('students', sel.value, patch);
          openNow();
        });
        U.onClick(box, '[data-tg-ignore]', function (el) {
          var chat = Number(el.dataset.tgIgnore), g = find(chat);
          C.confirm('Це не учень?', 'Повідомлення від ' + (g ? g.name : 'цього чату') +
            ' більше не читатиму, а вже взяте звідси прибере з «Вектора». У Telegram нічого не зміниться.',
            function () { TgInbox.ignore(chat); }, 'Не учень', 'Повернутися');
        });
        U.onClick(box, '[data-tg-drop]', function (el) {
          var g = find(Number(el.dataset.tgDrop));
          if (g) TgInbox.markUsed(all(g).map(function (it) { return it.id; }));
        });
        U.onClick(box, '[data-tg-go]', function (el) {
          var g = find(Number(el.dataset.tgGo));
          if (!g || !g.student) return;
          var sec = el.closest('[data-tg-group]');
          var picked = U.$$('[data-tg-pick]', sec).filter(function (x) { return x.checked; })
            .map(function (x) { return x.dataset.tgPick; });
          if (!picked.length) { U.toast('Позначте хоч щось', 'err'); return; }
          el.disabled = true;
          publish(g, picked).then(function (photosLeft) {
            if (photosLeft) close();               // далі — вікно «куди покласти фото»
          }, function () { el.disabled = false; });
        });
      }
    });
  };

  function find(chat) { return groups().filter(function (g) { return g.chat === chat; })[0]; }

  function all(g) { return g.photos.concat(g.files, g.links); }

  function thumbs(box, gs) {
    gs.forEach(function (g) {
      g.photos.forEach(function (it) {
        TgInbox.thumbUrl(it).then(function (url) {
          var el = box.querySelector('[data-tg-th="' + it.id + '"]');
          if (el) el.innerHTML = '<img src="' + U.esc(url) + '" alt="">';
        }, function () {});
      });
    });
  }

  /* Посилання — матеріал «Посилання» в категорії учня, закріплений за ним.
     Таке саме вже є — лише закріплюємо, без двійника. */
  function addLink(url, note, studentId) {
    var have = S.db().materials.filter(function (m) { return m.type === 'link' && m.url === url; })[0];
    if (have) { S.pinMaterial(have.id, studentId); return; }
    var st = S.get('students', studentId);
    S.add('materials', {
      title: shortUrl(url).slice(0, 80), type: 'link', url: url, topic: S.matTopic(st && st.name),
      note: note || '', files: [], students: [studentId]
    });
  }

  /* Файли й посилання — одразу в матеріали; фото — далі на дошку.
     Відповідь — чи лишились фото (тоді відкривається вибір дошки). */
  function publish(g, picked) {
    var want = function (it) { return picked.indexOf(it.id) >= 0; };
    var files = g.files.filter(want), links = g.links.filter(want), photos = g.photos.filter(want);
    var done = [], failed = [];
    links.forEach(function (it) {
      it.links.forEach(function (u) { addLink(u, it.note, g.student); });
      done.push(it.id);
    });
    /* Не додався (вікно про теку закрили, у теку не ліг) — він і решта далі
       чекають тут: те саме вікно не питає на кожен файл. */
    var chain = Promise.resolve(), stop = false;
    files.forEach(function (it) {
      chain = chain.then(function () {
        if (stop) return;
        return TgInbox.fileBlob(it)
          .then(function (file) { return F.addFiles([file], g.student); })
          .then(function (added) { if (added.length) done.push(it.id); else stop = true; },
                function (e) { failed.push('«' + it.file.name + '»: ' + ((e && e.message) || 'не взявся')); });
      });
    });
    return chain.then(function () {
      if (done.length) TgInbox.markUsed(done);
      if (failed.length) U.toast('Не додалось: ' + failed.join('; '), 'err');
      if (!photos.length) { if (openNow) openNow(); return false; }
      return V.tgPhotosToBoard(photos, g.student);
    });
  }

  // нове з Telegram — лічильник у панелі, картка на «Огляді», відкрите вікно
  window.addEventListener('tginbox', function () {
    if (openNow) openNow();
    var busy = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    var modal = document.querySelector('#modal-root .modal');
    if (!busy && !modal && window.App && !/^#\/board\//.test(location.hash)) App.render();
  });

  V.tgActions = { 'tg-students': function () { V.tgStudents(); } };
})();
