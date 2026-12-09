/* Картинки зі старого сервера (Supabase, яким кабінет жив до 08.12).

   Чому. 04.12 о 18:01 у Chrome стерли всі дані сайту кабінету. Записи й
   дошки повернулися з Supabase одразу, а картинки — лише при відкритті
   дошки; 08.12 Supabase заблокував проєкт за перевищення безкоштовної
   квоти, і 358 картинок лишились тільки там. Supabase даних не видаляє й
   знімає блок на початку розрахункового місяця (у нас — 26-го).

   Що робить. Входить на старий сервер паролем, який людина вводить сама
   (ніде не зберігається), і забирає лише ключі, яких бракує в браузері:
   спершу зі свого сховища (boards/<uid>/<ключ>), а як там немає — з
   опублікованого уроку (shares) чи файлу учня (uploads). Знайдене кладе в
   ImgStore — звідти воно саме їде на новий сервер (cloudimages.js) і в теку
   на компʼютері (diskcopy.js). Запити по одному: старий сервер рахує
   трафік, і другого блокування не треба. */
(function () {
  'use strict';

  var OS = {};
  OS.url = 'https://kcxqienzhopnsqmykhqv.supabase.co';
  // публічний ключ (anon) — той самий, що стояв у cloudconfig.js до переїзду
  OS.key = 'sb_publishable_QnaXu7Prui_8orIhc7eWRA_82NAxUPc';

  function enc(s) { return encodeURIComponent(s); }

  function blocked() {
    var e = new Error('Старий сервер ще заблокований. Supabase знімає блок на початку ' +
      'розрахункового місяця — спробуйте після 26.12.');
    e.blocked = true;
    return e;
  }

  function signIn(fetchFn, email, password) {
    return fetchFn(OS.url + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: OS.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      if (res.status === 402) throw blocked();
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (res.ok && j.access_token && j.user && j.user.id) return { token: j.access_token, uid: j.user.id };
        throw new Error(res.status === 400 ? 'Невірна пошта або пароль від старого входу'
                                           : 'Старий сервер не пустив (' + res.status + ')');
      });
    });
  }

  /* Ключ картинки → посилання уроків, де вона стоїть. Лише там її копія
     могла лежати відкрито (shares — опублікований урок, uploads — від учня). */
  function sharesOf(boards) {
    var map = {};
    (boards || []).forEach(function (b) {
      var tok = b && b.share && b.share.token;
      if (!tok) return;
      (b.slides || []).forEach(function (sl) {
        (sl.items || []).forEach(function (it) {
          if (it && it.k) (map[it.k] = map[it.k] || []).push(tok);
        });
      });
    });
    return map;
  }

  /* Файл або null. JSON чи HTML у відповіді — це повідомлення сервера, не файл. */
  function grab(fetchFn, url, headers) {
    return fetchFn(url, { method: 'GET', headers: headers }).then(function (res) {
      if (res.status === 402) throw blocked();
      var type = (res.headers && res.headers.get && res.headers.get('content-type')) || '';
      return res.ok && !/json|html/i.test(type) ? res.blob() : null;
    });
  }

  function placesFor(key, s, shares) {
    var base = OS.url + '/storage/v1/object/';
    var mine = { apikey: OS.key, Authorization: 'Bearer ' + s.token };
    var open = { apikey: OS.key };
    var list = [[base + 'boards/' + enc(s.uid) + '/' + enc(key), mine]];
    (shares[key] || []).forEach(function (tok) {
      list.push([base + 'public/shares/' + enc(s.uid) + '/' + enc(tok) + '/img/' + enc(key), open]);
      list.push([base + 'public/uploads/' + enc(tok) + '/' + enc(key), open]);
    });
    return list;
  }

  /**
   * Забрати зі старого сервера ключі з want, яких немає в ImgStore.
   * opts: { email, password, want, boards, onProgress, fetch }.
   * → { found, missing:[ключі], had, total }. Блокування посеред роботи —
   * відмова з e.blocked і e.result (скільки встигло).
   */
  OS.fetchMissing = function (opts) {
    var fetchFn = opts.fetch || window.fetch.bind(window);
    var IS = window.ImgStore;
    var want = opts.want || [];
    return IS.keys().then(function (have) {
      var here = {};
      (have || []).forEach(function (k) { here[k] = 1; });
      var todo = want.filter(function (k) { return !here[k]; });
      var r = { found: 0, missing: [], had: want.length - todo.length, total: todo.length };
      if (!todo.length) return r;

      return signIn(fetchFn, opts.email, opts.password).then(function (s) {
        var shares = sharesOf(opts.boards);
        return todo.reduce(function (chain, key) {
          return chain.then(function () {
            return placesFor(key, s, shares).reduce(function (q, p) {
              return q.then(function (got) { return got || grab(fetchFn, p[0], p[1]); });
            }, Promise.resolve(null)).then(function (blob) {
              if (!blob) { r.missing.push(key); return; }
              return IS.put(key, blob).then(function () {
                r.found++;
                if (opts.onProgress) opts.onProgress(r);
              });
            });
          });
        }, Promise.resolve()).then(function () { return r; });
      }).catch(function (e) { e.result = r; throw e; });
    });
  };

  window.OldServer = OS;
})();
