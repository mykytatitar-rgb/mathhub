/* ============================================================
   Вектор — «Просування»: відео для YouTube від ідеї до викладеного.
   ============================================================

   31.12.26: «хочу спробувати на ютуб знімати відео по математиці, щоб просуватися». Найважче — почати й не
   кинути, тож тут: ідеї готові (з тем, які й так викладаються, і з бази формул), сценарій пише Gemini,
   а відео йде чотирма кроками.

   Записи — у db.promo, кожен окремо (recsync.js):
     k: 'v' — відео: t — назва, form: 'short' | 'long', st — крок (STAGES), hook, script, desc, titles,
              src — формула, з якої ідея, url, on — день, коли викладено, at; cov, cf, solid — обкладинка (cover.js);
     k: 'w' — скільки відео на тиждень (id 'week', n).
   Сценарій — server/src/video.ts. Туди йдуть назва й запис із бази формул — нічого про учнів. */
(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, V = window.V, icon = window.icon, P = {};
  var STAGES = [['idea', 'Ідеї'], ['script', 'Є сценарій'], ['film', 'Знято'], ['out', 'Викладено']];
  var FORMS = [['short', 'Shorts, до хвилини'], ['long', 'Довге, 5 хвилин']];
  var WEEKS = 12, SHOWN = 6, RECENT = 45;                        // тижнів у смузі; ідей за раз; за скільки днів дивимось уроки
  var page = 0, busy = '', failed = '', typed = null, timer = 0, editing = '';
  // typed — { id, v: { поле: текст } }: ще не записане; editing — відео, чий сценарій зараз правлять

  /* ---------- Записи ---------- */

  P.videos = function () { return S.db().promo.filter(function (x) { return x.k === 'v'; }); };
  P.open = function () { return P.videos().filter(function (v) { return v.st === 'script' || v.st === 'film'; }); };
  P.goal = function () { var w = S.get('promo', 'week'); return w ? w.n : 1; };
  P.setGoal = function (n) { if (S.get('promo', 'week')) S.update('promo', 'week', { n: n }); else S.add('promo', { id: 'week', k: 'w', n: n }); };
  P.add = function (o) { return S.add('promo', Object.assign({ k: 'v', form: 'short', st: 'idea', at: new Date().toISOString() }, o)); };
  P.move = function (id, st) {
    var v = S.get('promo', id);
    S.update('promo', id, { st: st, on: st === 'out' ? v.on || U.ymd(U.today()) : '' });
  };
  /** Скільки викладено за кожен з останніх тижнів; поточний — останній. */
  P.weeks = function () {
    var monday = U.startOfWeek(U.today()), out = [];
    for (var i = WEEKS - 1; i >= 0; i--) {
      var a = U.ymd(U.addDays(monday, -7 * i)), b = U.ymd(U.addDays(monday, -7 * i + 6));
      out.push(P.videos().filter(function (v) { return v.st === 'out' && v.on >= a && v.on <= b; }).length);
    }
    return out;
  };
  /** Сценарій → кадри { say, put }: що сказати і що тим часом на дошці. Рядок без мітки — теж сказати. */
  P.beats = function (script) {
    var out = [];
    String(script || '').split('\n').forEach(function (l) {
      var m = /^\s*(Кажу|Пишу)\s*:\s*(.*)$/i.exec(l), put = m && /пишу/i.test(m[1]), t = m ? m[2] : l.trim(), last = out[out.length - 1];
      if (!t) return;
      if (put && last && !last.put) last.put = t;
      else out.push({ say: put ? '' : t, put: put ? t : '' });
    });
    return out;
  };
  /** Скільки секунд читати сценарій уголос, ~2,2 слова на секунду. */
  P.seconds = function (script) {
    return Math.round((P.beats(script).map(function (b) { return b.say; }).join(' ').match(/[a-zа-яіїєґ0-9ʼ'’-]+/gi) || []).length / 2.2);
  };

  /* ---------- Ідеї ---------- */

  /** Теми карти з останніх уроків: { тема: скільки разів }. */
  function taught() {
    var n = {};
    S.doneLessonsBetween(U.addDays(U.today(), -RECENT), U.today()).forEach(function (l) {
      LessonTopics.ids(l.topic).forEach(function (id) { n[id] = (n[id] || 0) + 1; });
    });
    return n;
  }
  /** Ідеї з бази формул D: типові помилки й «звідки береться»; спершу теми, які щойно були на уроках. Узяте — не вдруге. */
  P.ideas = function (D) {
    var hot = taught(), map = {}, used = {}, seen = {};
    D.sections.forEach(function (s) { map[s.id] = s.map; });
    P.videos().forEach(function (v) { if (v.src) used[v.src] = 1; });
    return D.items.filter(function (it) { return !used[it.id] && it.t.indexOf('$') < 0 && (it.err || (it.p || []).length > 1); }).map(function (it, i) {
      var topic = it.map || map[it.sec], times = hot[topic] || 0;
      return { src: it.id, t: (it.err ? 'Типова помилка: ' : 'Звідки береться: ') + it.t.charAt(0).toLowerCase() + it.t.slice(1),
        form: it.err ? 'short' : 'long', times: times, topic: topic, w: times * 10 + (it.err ? 5 : 0), i: i };
    }).sort(function (a, b) { return b.w - a.w || a.i - b.i; }).map(function (x) {
      seen[x.topic] = (seen[x.topic] || 0) + 1;                     // з однієї теми — не підряд
      x.turn = seen[x.topic];
      return x;
    }).sort(function (a, b) { return a.turn - b.turn || b.w - a.w || a.i - b.i; });
  };
  function source(src) { return src && window.FORMULAS ? window.FORMULAS.items.filter(function (x) { return x.id === src; })[0] : null; }
  /** Що про цю ідею вже перевірено в базі формул — матеріал для сценарію. */
  function material(src) {
    var it = source(src);
    return it ? [it.t + ': $' + it.f + '$', it.w, it.ex && 'Приклад: ' + it.ex, it.err && 'Типова помилка: ' + it.err].concat(it.p || []).filter(Boolean).join('\n') : '';
  }

  /* ---------- Сценарій ---------- */

  var FAILS = {
    net: 'Немає інтернету.', unreachable: 'Сервер не відповідає.', auth: 'Увійдіть у кабінет ще раз.',
    busy: 'Безкоштовний ліміт Gemini на зараз вичерпано. Спробуйте за кілька хвилин.'
  };
  P.write = function (id) {
    var v = S.get('promo', id);
    if (busy || !v) return Promise.resolve();
    flush();
    busy = id; failed = '';
    draw();
    return base().catch(function () {}).then(function () {
      return V.readBoard({ mode: 'video', title: v.t, form: v.form, about: material(v.src) });
    }).then(function (r) {
      busy = editing = '';
      if (S.get('promo', id)) S.update('promo', id, { hook: r.hook, script: r.script, desc: r.desc, titles: r.titles, was: v.script || '', st: v.st === 'idea' ? 'script' : v.st });
      draw();
    }, function (e) {
      console.warn('сценарій', e);
      busy = ''; failed = FAILS[e.message] || 'Сценарій не дійшов.';
      draw();
    });
  };

  /* ---------- Поля, у яких пишуть ---------- */

  function flush() {
    var t = typed;
    typed = null;
    if (t && S.get('promo', t.id)) S.update('promo', t.id, t.v);
  }
  function val(v, f) { return typed && typed.id === v.id && f in typed.v ? typed.v[f] : v[f] || ''; }

  /* ---------- Сторінка ---------- */

  function draw() { if (/^#\/promo/.test(location.hash)) window.App.render(); }
  /** База формул. Перший показ буває раніше, ніж зʼявиться window.App, тож питаємо його за мить. */
  function base() { return Promise.resolve().then(function () { return window.FORMULAS || window.App.need('formulas'); }); }
  function text(t) { return window.MathFmt.text(t); }

  function colHtml(s) {
    var list = P.videos().filter(function (v) { return v.st === s[0]; }).sort(function (a, b) { return (b.on || b.at) < (a.on || a.at) ? -1 : 1; });
    return '<section class="pv-col"><h2>' + s[1] + (list.length ? '<span>' + list.length + '</span>' : '') + '</h2>' + list.map(function (v) {
      return '<button class="pv-card" data-act="nav" data-arg="#/promo/' + v.id + '"><b>' + text(v.t) + '</b><span>' + (v.st === 'out' ? U.fmtDate(v.on) : v.form === 'long' ? 'Довге' : 'Shorts') + '</span></button>';
    }).join('') + '</section>';
  }

  function ideasHtml() {
    if (!window.FORMULAS) return '<div class="card pv-ideas" data-pv-wait></div>';
    var all = P.ideas(window.FORMULAS), from = (page * SHOWN) % Math.max(1, all.length), list = all.slice(from, from + SHOWN);
    return '<div class="card pv-ideas"><div class="pv-head"><h2 class="card-title">Про що зняти</h2><button class="btn btn--ghost btn--sm" data-act="pv-more">Інші</button></div><div class="pv-grid">' +
      list.map(function (x) {
        return '<button class="pv-idea" data-act="pv-take" data-arg="' + x.src + '"><b>' + text(x.t) + '</b><span>' +
          (x.form === 'long' ? 'Довге' : 'Shorts') + (x.times ? ' · на уроках ' + U.pl(x.times, 'раз', 'рази', 'разів') + ' за півтора місяця' : '') + '</span></button>';
      }).join('') + '</div></div>';
  }

  function rhythmHtml() {
    var goal = P.goal(), w = P.weeks();
    return '<div class="card pv-week"><span>Відео на тиждень</span>' + [1, 2, 3].map(function (n) {
      return '<button class="chip' + (n === goal ? ' is-active' : '') + '" aria-pressed="' + (n === goal) + '" data-act="pv-goal" data-arg="' + n + '">' + n + '</button>';
    }).join('') + '<div class="pv-weeks" role="img" aria-label="Викладено цього тижня: ' + w[WEEKS - 1] + '">' + w.map(function (n, i) {
      return '<i class="' + (n >= goal ? 'is-full' : n ? 'is-part' : '') + (i === WEEKS - 1 ? ' is-now' : '') + '" title="' + (i === WEEKS - 1 ? 'Цей тиждень' : U.pl(WEEKS - 1 - i, 'тиждень', 'тижні', 'тижнів') + ' тому') + ': ' + n + '"></i>';
    }).join('') + '</div><b>Цього тижня: ' + w[WEEKS - 1] + ' з ' + goal + '</b></div>';
  }

  function listPage() {
    return C.hero({ title: 'Просування', actions: [{ act: 'pv-new', label: 'Своя ідея', icon: 'plus', bar: 'solid' }] }) +
      '<div class="page">' + rhythmHtml() + (P.videos().length ? '<div class="pv-cols">' + STAGES.map(colHtml).join('') + '</div>' : '') + ideasHtml() + '</div>';
  }

  function field(v, f, name, rows, hint) {
    return '<label class="pv-f"><span>' + name + '</span>' + (rows
      ? '<textarea class="textarea" data-pv="' + f + '" rows="' + rows + '"' + (hint ? ' placeholder="' + hint + '"' : '') + '>' + U.esc(val(v, f)) + '</textarea>'
      : '<input class="input" data-pv="' + f + '" value="' + U.esc(val(v, f)) + '"' + (hint ? ' placeholder="' + hint + '"' : '') + '>') + '</label>';
  }
  function chips(list, cur, act) {
    return '<div class="pv-chips">' + list.map(function (s) {
      return '<button class="chip' + (s[0] === cur ? ' is-active' : '') + '" aria-pressed="' + (s[0] === cur) + '" data-act="' + act + '" data-arg="' + s[0] + '">' + s[1] + '</button>';
    }).join('') + '</div>';
  }
  function aloud(v) {
    var sec = P.seconds(val(v, 'script'));
    return sec ? '<span>Уголос: ' + (sec < 90 ? sec + ' с' : U.num(sec / 60, 1) + ' хв') + '</span>' : '';
  }
  function writeHtml(v) {
    return '<div class="pv-write"><button class="btn ' + (v.script ? 'btn--soft' : 'btn--primary') + '" data-act="pv-write" data-arg="' + v.id + '"' + (busy ? ' disabled' : '') + '>' + icon('sparkles', 17) +
      (busy === v.id ? 'Пишеться…' : v.script ? 'Написати ще раз' : 'Написати сценарій') + '</button>' +
      (v.was && busy !== v.id ? '<button class="btn btn--ghost" data-act="pv-back" data-arg="' + v.id + '">Повернути попередній</button>' : '') +
      aloud(v) + '</div>' + (failed ? '<p class="pv-fail">' + failed + '</p>' : '');
  }
  /** Сценарій, з якого знімають: ліворуч — сказати, праворуч — написати, формули набрані. «Змінити» — той самий текст у полі. */
  function scriptHtml(v) {
    var s = val(v, 'script');
    if (!s || editing === v.id) return field(v, 'script', 'Сценарій', Math.min(26, Math.max(9, s.split('\n').length + 1)), 'Кажу: … Пишу: …') +
      (s ? '<button class="btn btn--soft btn--sm" data-act="pv-edit" data-arg="">Готово</button>' : '');
    return '<div class="pv-beats"><div class="pv-beat pv-beat--h"><span>Сказати</span><span>На дошці</span></div>' + P.beats(s).map(function (b) {
      return '<div class="pv-beat"><p>' + text(b.say) + '</p><p>' + (b.put === '—' ? '' : text(b.put)) + '</p></div>';
    }).join('') + '</div><button class="btn btn--ghost btn--sm" data-act="pv-edit" data-arg="' + v.id + '">' + icon('edit', 15) + 'Змінити</button>';
  }
  function titlesHtml(v) {
    return (v.titles || []).filter(function (t) { return t !== v.t; }).map(function (t, i) {
      return '<button class="pv-title" data-act="pv-title" data-arg="' + i + '">' + U.esc(t) + '</button>';
    }).join('');
  }
  /* ---------- Обкладинка ---------- */

  /** План обкладинки разом із тим, що саме друкують. */
  function plan(v) { return Cover.plan(Object.assign({}, v, typed && typed.id === v.id ? typed.v : null), (source(v.src) || {}).f); }
  function coverHtml(v) {
    return '<div class="card"><h2 class="card-title">Обкладинка</h2><img class="pv-cover' + (v.form === 'short' ? ' pv-cover--tall' : '') + '" data-pv-cover alt="Обкладинка відео">' +
      field(v, 'cov', 'Напис', 0, 'Як у назві') + field(v, 'cf', 'Формула', 0, 'x^2 + y^2 = r^2') + chips(Cover.SOLIDS, plan(v).solid, 'pv-solid') +
      '<button class="btn btn--soft btn--sm" data-act="pv-png">' + icon('download', 16) + 'Завантажити</button></div>';
  }
  var sheet = null;
  /** Намалювати обкладинку відкритого відео й показати. На сторінці — картинка, не полотно: зменшене полотно губить мінус і риску дробу. */
  function paintCover() {
    var el = document.querySelector('[data-pv-cover]');
    if (el) base().then(function () { return window.App.need('board'); }).then(function () {
      sheet = sheet || document.createElement('canvas');
      return Cover.paint(sheet, plan(cur())).then(function () { el.src = sheet.toDataURL(); });
    }).catch(function (e) { console.warn('обкладинка', e); });
  }

  var HOW = ['Відкрийте чистий слайд дошки, телефон — на беззвучний.', '<b>Win + Alt + R</b> — запис вікна пішов, <b>Win + Alt + M</b> — вмикає мікрофон. Ще раз <b>Win + Alt + R</b> — запис готовий, він у теці «Відео → Захоплені».',
    'Перша спроба — без зупинок, навіть із помилками. Друга вже краща.', 'YouTube → «Створити» → «Завантажити відео»: назву й опис скопіюйте звідси.'];

  function videoPage(v) {
    return C.hero({ title: 'Відео', back: { act: 'nav', arg: '#/promo', label: 'Просування' } }) +
      '<div class="page pv-one"><div class="card">' + field(v, 't', 'Назва') + titlesHtml(v) + writeHtml(v) + scriptHtml(v) + '</div>' +
      '<div class="pv-side"><div class="card"><h2 class="card-title">Де воно зараз</h2>' + chips(STAGES.map(function (s) { return s[0] === 'idea' ? ['idea', 'Ідея'] : s; }), v.st, 'pv-st') +
          (v.st === 'out' ? field(v, 'url', 'Посилання', 0, 'https://youtu.be/…') : '') + '</div>' +
        '<div class="card"><h2 class="card-title">Формат</h2>' + chips(FORMS, v.form, 'pv-form') + '</div>' + coverHtml(v) +
        '<div class="card">' + field(v, 'desc', 'Опис для YouTube', 5) + '<button class="btn btn--soft btn--sm" data-act="pv-copy" data-arg="' + v.id + '">' + icon('copy', 16) + 'Скопіювати назву й опис</button></div>' +
        '<div class="card"><details' + (v.st === 'script' ? ' open' : '') + '><summary class="card-title">Як зняти</summary><ol class="pv-how">' + HOW.map(function (h) { return '<li>' + h + '</li>'; }).join('') + '</ol></details></div>' +
        '<button class="btn btn--ghost btn--sm pv-del" data-act="pv-del" data-arg="' + v.id + '">' + icon('trash', 16) + 'Видалити</button></div></div>';
  }

  V.promo = function (id) {
    var v = id && S.get('promo', id);
    return v ? videoPage(v) : listPage();
  };

  /** Після показу: поля пишуть у запис, ідеї чекають на базу формул. */
  V.mountPromo = function () {
    U.$$('[data-pv]').forEach(function (el) {
      var id = location.hash.split('/')[2], f = el.getAttribute('data-pv');
      el.addEventListener('input', function () {
        if (!typed || typed.id !== id) { flush(); typed = { id: id, v: {} }; }
        if (f === 'script') editing = id;
        typed.v[f] = el.value;
        clearTimeout(timer);
        timer = setTimeout(flush, 700);
        if (/^(t|cov|cf)$/.test(f)) paintCover();
      });
      el.addEventListener('change', flush);
    });
    paintCover();
    if (document.querySelector('[data-pv-wait]')) base().then(draw, function () {});
  };

  function cur() { return S.get('promo', location.hash.split('/')[2]); }
  function set(o) { flush(); S.update('promo', cur().id, o); draw(); }

  V.promoActions = {
    'pv-more': function () { page++; draw(); },
    'pv-goal': function (n) { P.setGoal(Number(n)); draw(); },
    'pv-new': function () { window.App.go('#/promo/' + P.add({ t: '' }).id); },
    'pv-take': function (src) {
      var x = P.ideas(window.FORMULAS).filter(function (i) { return i.src === src; })[0];
      if (x) window.App.go('#/promo/' + P.add({ t: x.t, form: x.form, src: src }).id);
    },
    'pv-write': function (id) { P.write(id); },
    'pv-back': function (id) { var v = S.get('promo', id); set({ script: v.was, was: v.script }); },
    'pv-edit': function (id) { flush(); editing = id; draw(); },
    'pv-title': function (i) { var v = cur(); set({ t: v.titles.filter(function (t) { return t !== v.t; })[i] }); },
    'pv-st': function (st) { flush(); P.move(cur().id, st); draw(); },
    'pv-form': function (f) { set({ form: f }); },
    'pv-solid': function (k) { set({ solid: k }); },
    'pv-png': function () {
      var name = plan(cur()).head.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Обкладинка';
      if (sheet) sheet.toBlob(function (b) { window.App.giveFile(b, name + '.png'); });
    },
    'pv-copy': function (id) {
      flush();
      var v = S.get('promo', id);
      navigator.clipboard.writeText([v.t, v.desc].filter(Boolean).join('\n\n')).then(function () { U.toast('Скопійовано', 'ok'); }, function () { U.toast('Браузер не дав скопіювати', 'err'); });
    },
    'pv-del': function (id) {
      C.confirm('Видалити відео?', 'Назва й сценарій зникнуть.', function () { typed = null; S.remove('promo', id); window.App.go('#/promo'); });
    }
  };

  window.Promo = P;
})();
