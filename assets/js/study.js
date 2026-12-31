/* ============================================================
   Вектор — «Розбір»: уся теорія з матеріалу, поняття за поняттям.
   ============================================================

   31.12.26: «щоб з відео витягувалася вся теорія… було поняття, універсальна тригонометрична підстановка,
   я не знаю що це, і це було теж розбірано… окрема вкладка, яка буде розбирати всі матеріали, які даю у векторі».

   Матеріал — уривок ролика, скріни, сторінки PDF чи нотатка з «Матеріалів», або сама назва поняття.
   Зі всього, з чого на дошці роблять «Аркуш», теорія лягає сюди сама (sheetmaker.js).

   Записи — у db.study, кожен окремо (recsync.js):
     k: 'm' — матеріал: t — назва, src: { url, from, to } | { mat, pages } | { shots } | { q }, seen, at;
     k: 'c' — поняття: m — матеріал, n — порядок, t — назва, FIELDS — розділи, deep — розібране докладно, ok — зрозуміло.
   Відповідає server/src/study.ts (Gemini). Туди йде сам матеріал — нічого про учнів. */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, V = window.V, icon = window.icon, T = {};
  var FIELDS = ['when', 'role', 'what', 'formula', 'why', 'example', 'care', 'task', 'answer'];
  var LIMIT = 12;                                    // стільки сторінок чи скрінів бере сервер за раз (study.ts)
  var jobs = [], taken = {}, deep = {}, query = '', shown = '';
  // jobs — що зараз розбирається: { id, t, ask, src, err }; taken — що вже давали; deep — { поняття: 'busy' | причина }

  /* ---------- Записи ---------- */

  function byTime(a, b) { return a.at < b.at ? 1 : -1; }
  T.materials = function () { return S.db().study.filter(function (x) { return x.k === 'm'; }).sort(byTime); };
  T.concepts = function (m) { return S.db().study.filter(function (x) { return x.k === 'c' && x.m === m; }).sort(function (a, b) { return a.n - b.n; }); };
  /** Скільки розборів ще не відкривали. */
  T.fresh = function () { return T.materials().filter(function (m) { return !m.seen && !(here() && m.id === openId()); }).length; };

  function save(r, job) {
    var m = S.add('study', { k: 'm', t: r.title || job.t, src: job.src, seen: false, at: new Date().toISOString() });
    r.items.forEach(function (it, n) { S.add('study', Object.assign({ k: 'c', m: m.id, n: n, deep: !!job.src.q }, it)); });
    return m;
  }

  /* ---------- Розібрати ---------- */

  var FAILS = {
    net: 'Немає інтернету.', unreachable: 'Сервер не відповідає.', auth: 'Увійдіть у кабінет ще раз.', empty: 'Теорії тут не знайшлося.',
    busy: 'Безкоштовний ліміт Gemini на зараз вичерпано. Спробуйте за кілька хвилин.', refusal: 'Gemini не взявся це читати.', image: 'Завелике для одного разу — візьміть менше сторінок.'
  };
  function why(e) { console.warn('розбір', e); return FAILS[e.message] || 'Розбір не дійшов.'; }

  function run(job) {
    job.err = '';
    draw();
    return V.readBoard(Object.assign({ mode: 'study' }, job.ask)).then(function (r) {
      jobs.splice(jobs.indexOf(job), 1);
      var m = save(r, job);
      if (job.go && here() && !openId()) window.App.go('#/study/' + m.id);
      else draw();
    }, function (e) { job.err = why(e); draw(); });
  }
  /** ask — { video } | { images } | { text } | { title }; src — звідки; go — відкрити, щойно готове. */
  T.take = function (ask, src, t, go) {
    var job = { id: U.uid('job'), ask: ask, src: src, t: t, go: go };
    taken[JSON.stringify(ask)] = 1;
    jobs.push(job);
    return run(job);
  };
  /** З того, з чого зробили аркуш на дошці, — ще й теорія. Мовчки, і те саме вдруге не читаємо. */
  T.auto = function (ask) {
    var v = ask.video;
    if (taken[JSON.stringify(ask)] || (v && T.materials().some(function (m) { return m.src.url === v.url && m.src.from === v.from && m.src.to === v.to; }))) return;
    T.take(ask, v || { shots: ask.images.length }, v ? 'Ролик YouTube' : 'Скріни з дошки');
  };

  /** Одне поняття — докладно: повне виведення, два приклади, задача для себе. */
  T.deepen = function (id) {
    var c = S.get('study', id);
    if (!c || deep[id] === 'busy') return Promise.resolve();
    deep[id] = 'busy';
    draw();
    return V.readBoard({ mode: 'study', title: c.t, context: [c.role, c.what, c.formula].filter(Boolean).join('\n') }).then(function (r) {
      delete deep[id];
      var it = r.items[0], o = { deep: true };
      FIELDS.forEach(function (f) { if (it[f] && f !== 'when' && f !== 'role') o[f] = it[f]; });   // момент і роль — із самого матеріалу
      if (S.get('study', id)) S.update('study', id, o);
      draw();
    }, function (e) { deep[id] = why(e); draw(); });
  };

  /* ---------- З «Матеріалів» ---------- */

  function files(m) { return (m.files || []).filter(function (f) { return /\.(pdf|png|jpe?g|webp)$/i.test(f.name || ''); }); }
  /** Чи є в матеріалі що розбирати. */
  T.can = function (m) { return !!(window.SheetMaker.video(m.url) || files(m).length || (m.type === 'note' && m.note)); };

  function pagesWindow(m, list) {
    C.modal({
      title: 'Розібрати теорію', sub: m.title,
      body: (list.length > 1 ? '<label class="field"><span class="field__label">Файл</span><select class="select" name="file">' + list.map(function (f) {
        return '<option value="' + U.esc(f.key) + '">' + U.esc(f.name) + '</option>';
      }).join('') + '</select></label>' : '') +
        '<label class="field mt-3"><span class="field__label">Сторінки PDF, до ' + LIMIT + ' за раз</span><input class="input" name="pages" value="1-' + LIMIT + '" autocomplete="off"></label>',
      buttons: [{ label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' }, { label: 'Розібрати', kind: 'btn--primary', act: 'save', onClick: function (root) {
        var pick = root.querySelector('[name="file"]'), f = pick ? list.filter(function (x) { return x.key === pick.value; })[0] : list[0];
        readFile(m, f, root.querySelector('[name="pages"]').value);
      } }]
    });
  }
  function readFile(m, f, range) {
    window.ImgStore.get(f.key).then(function (blob) {
      if (!blob) return window.F.fileMissing(f.key, f.name, function () { readFile(m, f, range); });
      if (!/\.pdf$/i.test(f.name)) return window.SheetMaker.jpegOf(blob).then(function (shot) { return send([shot], ''); });
      return window.App.need('pdf').then(function () { return window.PdfPages.open(blob); }).then(function (doc) {
        var pages = window.PdfPages.parseRange(range, doc.numPages).slice(0, LIMIT), shots = [];
        if (!pages.length) { U.toast('Таких сторінок у файлі немає', 'err'); return; }
        return pages.reduce(function (before, n) {
          return before.then(function () { return window.PdfPages.pageImage(doc, n); }).then(function (p) { return window.SheetMaker.jpegOf(p.file); }).then(function (s) { shots.push(s); });
        }, Promise.resolve()).then(function () { return send(shots, pages.length > 1 ? pages[0] + '–' + pages[pages.length - 1] : String(pages[0])); });
      });
    }).catch(function (e) { U.toast(window.PdfPages ? window.PdfPages.whyFailed(e, f.name, 'open') : 'Не вдалося відкрити «' + f.name + '»', 'err'); });
    function send(shots, pages) {
      window.App.go('#/study');
      T.take({ images: shots.filter(Boolean) }, { mat: m.id, pages: pages }, m.title, true);
    }
  }
  T.material = function (id) {
    var m = S.get('materials', id), list = files(m);
    if (!signed()) return;
    if (window.SheetMaker.video(m.url)) openWindow(m.url);
    else if (list.length) pagesWindow(m, list);
    else { window.App.go('#/study'); T.take({ text: m.title + '\n\n' + m.note }, { mat: m.id }, m.title, true); }
  };

  function signed() {
    if (!Cloud.signedIn()) U.toast('Щоб розібрати матеріал, увійдіть у кабінет', 'err');
    return Cloud.signedIn();
  }
  function openWindow(link) {
    window.SheetMaker.window({
      title: 'Розібрати теорію', sub: 'Кожне поняття звідти — що це, звідки береться, приклад', ok: 'Розібрати', icon: 'brain', text: link,
      note: 'Дивиться й читає Gemini від Google: скріни — хвилину-дві, відео — довше. PDF — у «Матеріалах», кнопка «Розібрати».',
      onAsk: function (ask) {
        if (ask.images && ask.images.length > LIMIT) { U.toast('За раз — не більше ' + LIMIT + ' скрінів', 'err'); return false; }
        if (!here() || openId()) window.App.go('#/study');
        T.take(ask, ask.video || { shots: ask.images.length }, ask.video ? 'Ролик YouTube' : 'Скріни', true);
      }
    });
  }

  /* ---------- Сторінка ---------- */

  function here() { return /^#\/study/.test(location.hash); }
  function openId() { return location.hash.split('?')[0].split('/')[2] || ''; }
  function draw() { if (here()) window.App.render(); }
  function rich(t) { return t.split('\n').map(function (l) { return '<p>' + window.MathFmt.text(l.replace(/\$\$/g, '$')) + '</p>'; }).join(''); }

  function from(m) {
    var s = m.src || {}, mat = s.mat && S.get('materials', s.mat);
    if (s.url) return 'YouTube, ' + window.SheetMaker.clock(s.from) + (s.to ? '–' + window.SheetMaker.clock(s.to) : '');
    if (mat) return mat.title + (s.pages ? ', с. ' + s.pages : '');
    return s.shots ? U.pl(s.shots, 'скрін', 'скріни', 'скрінів') : 'Поняття';
  }

  function jobHtml(j) {
    return '<div class="card sd-job"' + (j.err ? '' : ' role="status"') + '><b>' + U.esc(j.t) + '</b><span>' + (j.err || 'Розбирається…') + '</span>' + (j.err
      ? '<button class="btn btn--soft btn--sm" data-act="sd-again" data-arg="' + j.id + '">Ще раз</button><button class="icon-btn" data-act="sd-drop" data-arg="' + j.id + '" title="Прибрати" aria-label="Прибрати">' + icon('x', 16) + '</button>' : '') + '</div>';
  }
  function cardHtml(m) {
    return '<div class="card sd-mat"><button class="sd-mat__t" data-act="nav" data-arg="#/study/' + m.id + '">' + U.esc(m.t) + (m.seen ? '' : '<i>нове</i>') + '</button><span>' + U.esc(from(m)) + ' · ' + U.fmtDate(m.at) + '</span><div class="sd-tags">' +
      T.concepts(m.id).map(function (c) { return '<button class="chip' + (c.ok ? ' sd-ok' : '') + '" data-act="nav" data-arg="#/study/' + m.id + '?c=' + c.id + '">' + U.esc(c.t) + '</button>'; }).join('') + '</div></div>';
  }
  function listPage() {
    var list = T.materials();
    return C.hero({ short: true, title: 'Розбір', actions: [{ act: 'sd-new', label: 'Розібрати матеріал', icon: 'plus', solid: true }] }) +
      '<div class="page"><form class="sd-ask" data-sd-form><input class="input" data-sd-q aria-label="Поняття, яке пояснити" placeholder="Що пояснити? Наприклад: універсальна тригонометрична підстановка" autocomplete="off">' +
        '<button class="btn btn--primary" type="submit">Пояснити</button></form>' +
      jobs.map(jobHtml).join('') + list.map(cardHtml).join('') +
      (list.length || jobs.length ? '' : '<div class="card sd-first"><h2 class="card-title">Звідки береться теорія</h2><ol><li>Ролик YouTube або скріни — «Розібрати матеріал».</li><li>PDF, фото чи нотатка — «Матеріали», кнопка «Розібрати» на картці.</li>' +
        '<li>З усього, з чого на дошці роблять «Аркуш», теорія приходить сюди сама.</li></ol></div>') + '</div>';
  }

  var PARTS = [['formula', 'Формули'], ['why', 'Звідки береться'], ['example', 'Приклад'], ['care', 'Де помиляються'], ['task', 'Спробувати самостійно']];
  /** Момент поняття в ролику: від початку всього ролика, а якщо модель порахувала від початку уривка — додаємо його. */
  T.moment = function (src, when) {
    var t = when ? window.SheetMaker.seconds(when) : null;
    if (t == null || !src || !src.url) return null;
    return t < src.from ? src.from + t : t;
  };
  function momentHtml(m, c) {
    var t = T.moment(m.src, c.when);
    return t == null ? '' : '<a class="sd-when" href="' + U.esc(m.src.url) + '&t=' + t + 's" target="_blank" rel="noopener">' + icon('video', 16) + window.SheetMaker.clock(t) + '</a>';
  }
  function deepHtml(c) {
    var d = deep[c.id];
    if (d === 'busy') return '<span role="status">Розписується докладно…</span>';
    return (c.deep ? '' : '<button class="btn btn--soft btn--sm" data-act="sd-deep" data-arg="' + c.id + '">' + icon('sparkles', 16) + 'Докладніше</button>') + (d ? '<span class="sd-err">' + d + '</span>' : '');
  }
  function conceptHtml(m, c) {
    return '<article class="card sd-c" id="sd-' + c.id + '"><header><h2>' + U.esc(c.t) + '</h2>' + momentHtml(m, c) + '</header>' +
      (c.role ? '<div class="sd-role">' + rich(c.role) + '</div>' : '') + '<div class="sd-what">' + rich(c.what) + '</div>' +
      PARTS.map(function (p) { return c[p[0]] ? '<section class="sd-p sd-p--' + p[0] + '"><h3>' + p[1] + '</h3>' + rich(c[p[0]]) + '</section>' : ''; }).join('') +
      (c.answer ? '<details class="sd-p"><summary>Відповідь</summary>' + rich(c.answer) + '</details>' : '') +
      '<footer>' + deepHtml(c) + '<button class="btn btn--sm ' + (c.ok ? 'btn--primary' : 'btn--ghost') + '" aria-pressed="' + !!c.ok + '" data-act="sd-ok" data-arg="' + c.id + '">' + icon('check', 16) + 'Зрозуміло</button></footer></article>';
  }
  function materialPage(m) {
    var list = T.concepts(m.id);
    return C.hero({ short: true, title: m.t, sub: from(m), back: { act: 'nav', arg: '#/study', label: 'Розбір' } }) +
      '<div class="page sd"><nav class="sd-nav" aria-label="Поняття">' + list.map(function (c) {
        return '<button data-act="sd-to" data-arg="' + c.id + '"' + (c.ok ? ' class="sd-ok"' : '') + '>' + U.esc(c.t) + '</button>';
      }).join('') + '<button class="sd-del" data-act="sd-del" data-arg="' + m.id + '">' + icon('trash', 15) + 'Видалити розбір</button></nav><div>' + list.map(function (c) { return conceptHtml(m, c); }).join('') + '</div></div>';
  }

  V.study = function (id) {
    var m = id && S.get('study', id);
    return m ? materialPage(m) : listPage();
  };

  function to(id) { var el = document.getElementById('sd-' + id); if (el) el.scrollIntoView({ block: 'start' }); }
  /** Після показу: поле питання живе між перемальовуваннями; прийшли до поняття — показати його, раз. */
  V.mountStudy = function () {
    var m = here() && S.get('study', openId());
    if (m && !m.seen) S.update('study', m.id, { seen: true });
    var f = document.querySelector('[data-sd-q]'), c = /[?&]c=([\w-]+)/.exec(location.hash);
    if (c && shown !== location.hash) setTimeout(function () { to(c[1]); }, 0);
    shown = location.hash;
    if (!f) return;
    f.value = query;
    f.addEventListener('input', function () { query = f.value; });
    document.querySelector('[data-sd-form]').addEventListener('submit', function (e) { e.preventDefault(); T.ask(query); });
  };
  /** Пояснити поняття за самою назвою. */
  T.ask = function (q) {
    var t = String(q || '').trim();
    if (!t || !signed()) return;
    query = '';
    return T.take({ title: t }, { q: 1 }, t, true);
  };

  function job(id) { return jobs.filter(function (j) { return j.id === id; })[0]; }
  V.studyActions = {
    'sd-new': function () { if (signed()) openWindow(''); },
    'sd-mat': function (id) { T.material(id); },
    'sd-again': function (id) { run(job(id)); },
    'sd-drop': function (id) { jobs.splice(jobs.indexOf(job(id)), 1); draw(); },
    'sd-deep': function (id) { T.deepen(id); },
    'sd-ok': function (id) { S.update('study', id, { ok: !S.get('study', id).ok }); draw(); },
    'sd-to': to,
    'sd-del': function (id) {
      C.confirm('Видалити розбір?', 'Усі його поняття зникнуть.', function () {
        T.concepts(id).forEach(function (c) { S.remove('study', c.id); });
        S.remove('study', id);
        window.App.go('#/study');
      });
    }
  };

  window.Study = T;
})();
