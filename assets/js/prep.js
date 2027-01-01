/* Підготувати урок: тема → формули й задачі → слайд на дошці учня.

   Кнопка «Підготувати» — у вікні запланованого уроку. Тема вже вибрана (минула, lessontopics.js), формули —
   з бази, задачі — з банку: від легших до складніших і ті, яких цей учень ще не мав. Зайве знімають, задачу
   замінюють. Відповіді — лише в цьому вікні: дошку бачить учень.

   Урок памʼятає підготовлене: l.prep = { t: тема, f: [формули], ids: [задачі], s: слайд }.

   Перевірки: tools/prep-test.js. */

(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, T = window.LessonTopics, P = {};
  var COUNT = 8, FORMULAS = 6, ITEMS = 6;          // задач, формул на аркуші, пунктів в одній задачі
  var OLDER = 2;                                   // задачі старших класів — не далі, ніж на два
  var MIX = [[1, 3], [2, 3], [3, 2]];              // складність книжки → скільки таких задач
  var STUDENT = 'Студент';

  /* ---------- Умова з книжки ---------- */

  /* Сканований текст: літери переплутані («ZCAM = 30°»), умови обірвані. На дошку перед учнем такому не можна. */
  var SCANNED = { m8a16: 1, m8g16: 1, ister6: 1 };
  var LETTER = 'A-Za-zА-Яа-яІіЇїЄєҐґ0-9';
  var PICTURE = /рис\.|рисун|малюн|мал\. ?\d|відповідність між|речення/i;
  var TORN = new RegExp([
    '\\$\\s*[\\^_]', '[a-z]\\$[\\^_]',             // показник відірвався від основи
    '\\s,', 'xxx',                                 // формула випала
    '\\^\\{log', '\\^\\{[^{}]*\\}\\s*\\^',             // основа логарифма чи показник — не на місці
    'sqrt\\[(?![3-9n]\\])',                        // корінь із показником, якого не буває
    '[+=-]\\}', '\\^\\{[^{}]*[a-z]\\d',              // показник обірвано; «x²» у показнику стало «x2»
    '(?:^|[^\\\\])log(?!_)',                       // логарифм без основи
    '\\^\\{[cs]\\}', '\\{([a-z]) \\1\\}', '(?:sin|cos|tg)2 \\$',      // «sin x» у показнику, модулі, квадрат синуса
    '[а-яіїєґ] \\.(?!\\.)', '=\\s*\\$[.;,]', '\\. \\$?[A-Z]\\$$',       // формула чи значення випали; літера з рисунка
    'vec\\{([A-Z])\\2\\}', 'значення (?:дробу|виразу) ?(?:дорівню|для|є|:)',     // індекс вершини чи сам вираз зник
    '[(+\\s$]_\\{', '_\\{[+−-]',                      // показник став індексом
    '[.;] \\\\(?:sqrt|frac)',                       // уламок сусіднього пункту після кінця речення
    '[\\u0000-\\u0008À-ÿ]', '^[^А-ЯІЇЄҐA-Z\\d]',                 // чуже кодування; умова без початку
    '[.$)] \\d+\\. [А-ЯІЇЄҐ]', '\\d+\\.\\d+\\.? [А-ЯІЇЄҐ]'          // прилип заголовок чи наступна задача: «16.16 Точка…»
  ].join('|'));
  var STUCK = /(?:[;.,]|\\end\{\w+\})\s*\d{1,2}\)/;     // пункт застряг у формулі
  var ITEM = /(^|[\s;.])(\d{1,2})\)(?=\s|$)/g, MARK = '\u0001';

  /** Формули й слова порізно: непарні шматки — формули. Між словом і формулою — пропуск. */
  function joined(parts) {
    return parts.reduce(function (out, s, i) {
      if (i % 2) return out + (new RegExp('[' + LETTER + ';:.,)]$').test(out) ? ' ' : '') + '$' + s.trim().replace(/[–−]/g, '-') + '$';        // тире замість мінуса набирається впритул
      return out + (i && new RegExp('^[' + LETTER + '(—–]').test(s) ? ' ' : '') + s;
    }, '');
  }
  function tail(s) { return s.trim().replace(/[\s;.,]+(\$?)$/, '$1').trim(); }

  /** Пункти «1) … 2) …» по черзі: у книжці вони стоять стовпчиками, тож у тексті йдуть 1, 3, 2, 4. Бракує пункту — null. */
  function items(bits) {
    var out = [];
    for (var i = 1; i < bits.length; i += 2) out[Number(bits[i]) - 1] = tail(bits[i + 1]);
    if (out.length !== (bits.length - 1) / 2) return null;
    for (i = 0; i < out.length; i++) if (!out[i] || !new RegExp('[' + LETTER + ']').test(out[i])) return null;
    return out;
  }

  /** Дужок, що відкриваються, стільки ж, скільки тих, що закриваються; «а)» — не дужка. */
  function even(s) {
    s = s.replace(/(^|\s)[а-яґ]\)/g, '$1');
    return s.split(/[([]/).length === s.split(/[)\]]/).length;
  }
  /** «Розвʼяжіть рівняння», а букви у формулах немає — показник з «x» загубився. */
  function unknown(s) {
    return /^Розв.{0,2}яж\S* (?:рівн|нерівн)/.test(s) && !/[a-zα-ω]/i.test(s.split('$').filter(function (x, i) { return i % 2; }).join(' ').replace(/\\[a-z]+/gi, ''));
  }

  function twice(list) { return list.some(function (s, i) { return list.indexOf(s) !== i; }); }

  function whole(head) { return /[.?!)°%$]$/.test(head) && head.length >= 15; }

  /** Початок умови, за яким ідуть пункти: їх хоча б два. Закінчується формулою — то показники пунктів зсипались сюди: «Спростіть вираз: √5 √5²». */
  function leads(head, list) { return list.length > 1 && /[:.?]$/.test(head); }

  /** Потрібен рисунок, текст сканований чи розірваний; parts — умова, розрізана за «$». */
  function spoiled(p, parts) {
    return !!p.img || !!SCANNED[p.s] || p.p.length > 600 || parts.length % 2 === 0 || PICTURE.test(p.p) || TORN.test(p.p) ||
      parts.some(function (s, i) { return i % 2 && STUCK.test(s); });
  }

  /** Задача банку → { head, items } для дошки; умова зіпсована чи потрібен рисунок — null. */
  P.clean = function (p) {
    var parts = p.p.trim().split('$');
    if (spoiled(p, parts)) return null;
    var bits = joined(parts.map(function (s, i) { return i % 2 ? s : s.replace(ITEM, '$1' + MARK + '$2' + MARK); })).split(MARK);
    var head = bits[0].trim(), list = items(bits);
    if (!list || !(list.length ? leads(head, list) : whole(head))) return null;
    var all = [head].concat(list);
    if (!all.every(even) || unknown(all.join(' ')) || twice(list)) return null;
    return { head: head, items: list.slice(0, ITEMS) };
  };

  /** Відповідь без того, що до неї прилипло: вказівки, наступного номера, «$» навколо слів. */
  P.answer = function (p) {
    var a = p.a.split(/\s\d+\.\d+\$?\.|\$?(?:Вказівка|B[кk]a-)|Див\. рисун/)[0].trim().replace(/\\sqrt\[(?:[12]|\d\d+|[a-z])\]/g, '\\sqrt')
      .replace(/м\^\{([23])\}/g, function (_, n) { return n === '2' ? 'м²' : 'м³'; }), cyr = /[а-яіїєґ]/i;
    var parts = a.split('$');
    if (parts.length % 2 === 0) { a = parts.join(''); parts = [a]; }
    if (parts.length === 1) return a.replace(/[^а-яіїєґ]*\\[^а-яіїєґ]*/gi, function (f) { return ' $' + f.trim() + '$ '; }).trim();       // формули без «$»
    return parts.reduce(function (out, s, i) {
      var word = i % 2 && s.indexOf('\\') < 0 && (cyr.test(s) || !/[a-z]/i.test(s));
      return out + (!(i % 2) || word ? (i && /^[а-яіїєґ]/i.test(s) ? ' ' : '') + s : '$' + s.trim() + '$');
    }, '').trim();
  };

  /* ---------- Добірка ---------- */

  /** Наскільки задача не для цього учня; менше — краще. */
  function far(p, o) {
    var own = parseInt(o.grade, 10), g = Number(p.g);
    var byGrade = !own ? 0 : !g ? 4 : g <= own ? own - g : 3 + g - own;
    return byGrade + Math.min(2, p.t.indexOf(o.topic)) + (Olymp.primary(p, o.topic) ? 0 : 8) + (P.answer(p) ? 0 : 0.5);
  }
  function fits(p, o) {
    if (o.used[p.i] || Number(p.g) > parseInt(o.grade, 10) + OLDER) return false;
    return (o.grade === STUDENT || (p.bank === 'book' && p.g !== 'uni' && Olymp.lang(p) === 'uk')) && !!P.clean(p);
  }
  function level(p) { return p.bank === 'book' ? Math.min(3, Math.max(1, Number(p.d) || 1)) : 3; }

  /** n із найближчих — не поспіль, бо сусідні задачі книжки однакові. */
  function spread(list, n) {
    var near = list.filter(function (x) { return x.far <= list[0].far + 0.5; });
    if (near.length < n) near = list.slice(0, n);
    return near.filter(function (x, i) { return Math.floor(i * n / near.length) !== Math.floor((i - 1) * n / near.length); });
  }

  /** Задачі теми → добірка. o: { topic, grade, used: { номер: 1 }, n, d — лише такої складності }. */
  P.pick = function (list, o) {
    var left = U.sortBy(list.filter(function (p) { return fits(p, o) && (!o.d || level(p) === o.d); })
      .map(function (p) { return { p: p, far: far(p, o), d: level(p) }; }), function (x) { return x.far; });
    var max = o.n || COUNT, out = [];
    function take(from, n) {
      if (!from.length || n <= 0) return;
      var got = spread(from, n);
      out = out.concat(got);
      left = left.filter(function (x) { return got.indexOf(x) < 0; });
    }
    if (max === COUNT) MIX.forEach(function (m) { take(left.filter(function (x) { return x.d === m[0]; }), m[1]); });
    take(left, max - out.length);
    return U.sortBy(out, function (x) { return x.d; }).map(function (x) { return x.p; });
  };

  /** Формули теми, головні — першими. */
  P.formulas = function (topic) {
    var D = window.FORMULAS, map = {};
    D.sections.forEach(function (s) { map[s.id] = s.map; });
    return D.items.filter(function (it) { return (it.map || map[it.sec]) === topic; }).slice(0, FORMULAS);
  };

  /** Що цей учень уже мав на підготовлених уроках. */
  function given(studentId) {
    var out = {};
    S.lessonsOf(studentId).forEach(function (l) { ((l.prep && l.prep.ids) || []).forEach(function (id) { out[id] = 1; }); });
    return out;
  }

  /* ---------- На дошку ---------- */

  var LEFT = 80, TOP = 80, SHEET = 560, ROOM = 220;    // аркуш формул; під задачею — місце для розвʼязання
  var SMALL = 24 / 34;                                 // умову набрано кеглем 34, на дошці вона — 24

  function pic(blob, x, y, w, h) {
    return ImgStore.ingest(blob).then(function (m) {
      return { id: U.uid('it'), t: 'i', k: m.key, r: m.w / m.h, a: [x, y, x + Math.round(w), y + Math.round(h || w * m.h / m.w)] };
    });
  }
  function sheetOf(title, formulas) {
    var page = { title: title, look: 'sheet', lang: 'uk', blocks: [] };
    formulas.forEach(function (it) { page.blocks.push({ kind: 'text', tex: it.t }, { kind: 'math', tex: it.f }); });
    return Beamer.render(page).then(function (blob) { return pic(blob, LEFT, TOP, SHEET); })
      .then(function (it) { it.tx = page; return it; });
  }
  function condition(p, i) {
    var c = P.clean(p);
    return Beamer.renderCond({ title: '', blocks: [(i + 1) + '. ' + c.head].concat(c.items.map(function (s, k) { return (k + 1) + ') ' + s; }))
      .map(function (s) { return { kind: 'text', tex: s.replace(/\\frac(?![a-z])/g, '\\dfrac') }; }) });
  }

  /** Набрати все вибране → елементи слайда: аркуш формул ліворуч, задачі — стовпчиком праворуч. */
  function compose(title, formulas, tasks) {
    var x = formulas.length ? LEFT + SHEET + 60 : LEFT, y = TOP;
    return App.need('beamer').then(function () {
      return Promise.all([formulas.length ? sheetOf(title, formulas) : null].concat(tasks.map(condition)));
    }).then(function (made) {
      return Promise.all(made.map(function (r, i) {
        if (!i) return r;
        var at = y;
        y += Math.round(r.h * SMALL) + ROOM;
        return pic(r.blob, x, at, r.w * SMALL, r.h * SMALL);
      }));
    }).then(function (all) { return all.filter(Boolean); });
  }

  /** Перший погляд на слайд: від лівого верхнього краю, правіше від знарядь і панелі пера, на всю ширину задач. */
  function openAt(list) {
    var s = Math.min(1, (window.innerWidth - 330) / (Math.max.apply(null, list.map(function (it) { return it.a[2]; })) - LEFT));
    return { x: LEFT - 280 / s, y: TOP - 30 / s, s: s };
  }

  /** Вибране — новим слайдом на дошку учня. Дошку беремо аж тоді, коли все набрано: не вийшло — вона ціла. */
  P.lay = function (lessonId, topic, formulas, tasks) {
    var title = T.name(topic);
    return compose(title, formulas, tasks).then(function (list) {
      var key = S.boardOf(lessonId), board = S.ensureBoard(key), first = board.slides[0];
      var blank = board.slides.length === 1 && !first.items.length && !first.title, slide = blank ? first : S.newSlide();
      slide.title = title;
      slide.items = list;
      slide.view = openAt(list);
      if (!blank) board.slides.push(slide);
      S.saveBoard(board);
      S.rememberSlide(key, slide.id);
      T.hint(lessonId, [topic]);
      S.update('lessons', lessonId, { prep: { t: topic, f: formulas.map(function (it) { return it.id; }), ids: tasks.map(function (p) { return p.i; }), s: slide.id } });
    });
  };

  /* ---------- Вікно ---------- */

  function rowOf(kind, id, ready, body, extra) {
    return '<div class="prep-row" data-prep-' + kind + '="' + U.esc(id) + '"><label class="prep-row__t">' +
      (ready ? '' : '<input type="checkbox" checked>') + '<span class="prep-row__b">' + body + '</span></label>' + (extra || '') + '</div>';
  }
  function formulaRow(it, ready) { return rowOf('formula', it.id, ready, TexInk.text(it.t) + '<span class="prep-f">' + TexInk.html(it.f) + '</span>'); }
  function taskRow(p, ready) {
    var c = P.clean(p) || { head: p.p, items: [] }, answer = P.answer(p);
    return rowOf('task', p.i, ready, TexInk.text(c.head) + c.items.map(function (s, k) { return '<span class="prep-i">' + (k + 1) + ') ' + TexInk.text(s) + '</span>'; }).join('') +
      (answer ? '<span class="prep-a">Відповідь: ' + TexInk.text(answer) + '</span>' : ''),
      ready ? '' : '<button type="button" class="icon-btn" data-prep-swap title="Інша задача">' + icon('refresh', 18) + '</button>');
  }
  function part(title, body) { return '<h3 class="prep-h">' + title + '</h3>' + body; }

  /** Теми для вибору: вибрана — першою. */
  function topicsOf(l, topic) {
    return (topic ? [topic] : []).concat(T.suggest(l, 8).map(function (t) { return t.id; }).filter(function (id) { return T.known(id) && id !== topic; })).slice(0, 5);
  }
  function chips(ids, topic) {
    return ids.map(function (id) {
      return '<button type="button" class="chip' + (id === topic ? ' is-active' : '') + '" data-prep-topic="' + U.esc(id) + '">' + U.esc(T.name(id)) + '</button>';
    }).join('');
  }

  /** З якої теми почати: вона ж у підготовленому, тема уроку, вписана своїми словами (said), минула. Незрозуміло — null. */
  function first(l, was, said) {
    if (was) return was.t;
    return T.ids(l.topic)[0] || (said ? said.sure && said.ids[0] : topicsOf(l, null)[0]) || null;
  }

  /** Оживити вікно; was — уже підготовлене. → { chosen() } */
  function mount(root, l, was) {
    var st = S.get('students', l.studentId), box = root.querySelector('[data-prep-list]'), names = root.querySelector('[data-prep-topics]'), q = root.querySelector('[data-prep-q]');
    var said = was || T.ids(l.topic).length ? null : l.topic && T.like(l.topic, st.grade);          // тему вписали своїми словами
    var topic = first(l, was, said), list = [], shown = {}, turn = 0;

    function o(more) { return Object.assign({ topic: topic, grade: st.grade, used: Object.assign(given(st.id), shown) }, more); }
    function tasksHtml(tasks) {
      if (!list) { var why = Olymp.failText(); return '<p><b>' + U.esc(why[0]) + '.</b> ' + U.esc(why[1]) + '</p>'; }
      return tasks.length ? tasks.map(function (p) { return taskRow(p, was); }).join('') : '<p>У банку немає задач на цю тему, які можна дати учневі.</p>';
    }
    function draw(tasks) {
      var formulas = P.formulas(topic).filter(function (it) { return !was || was.f.indexOf(it.id) >= 0; });
      tasks.forEach(function (p) { shown[p.i] = 1; });
      box.innerHTML = (formulas.length ? part('Формули', formulas.map(function (it) { return formulaRow(it, was); }).join('')) : '') + part('Задачі', tasksHtml(tasks));
      TexInk.grow(box);
    }
    function offer() { return said && said.ids.length > 1 ? said.ids : topicsOf(l, topic); }
    function load() {
      var mine = ++turn;
      if (names) names.innerHTML = chips(offer(), topic);
      if (!topic) { box.innerHTML = '<p class="mt-3">Тема уроку — <b>' + U.esc(l.topic) + '</b>. Виберіть, що саме готувати.</p>'; return; }
      box.innerHTML = '<p>Добираю…</p>';
      App.need('formulas').then(function () {
        Olymp.forTopic(topic, function (got) {
          if (mine !== turn) return;                     // уже вибрали іншу тему
          list = got;
          draw(was ? was.ids.map(Olymp.get).filter(Boolean) : P.pick(got || [], o()));
        });
      }, function () { if (mine === turn) box.innerHTML = '<p>Не завантажилось. Перевірте звʼязок і виберіть тему ще раз.</p>'; });
    }
    function swap(el) {
      var row = el.closest('[data-prep-task]'), p = Olymp.get(row.getAttribute('data-prep-task')), next = P.pick(list, o({ n: 1, d: level(p) }))[0] || P.pick(list, o({ n: 1 }))[0];
      if (!next) { U.toast('Інших задач на цю тему немає'); return; }
      shown[next.i] = 1;
      var hold = document.createElement('div');
      hold.innerHTML = taskRow(next);
      row.setAttribute('data-prep-task', next.i);
      row.innerHTML = hold.querySelector('[data-prep-task]').innerHTML;
      TexInk.grow(row);
    }
    function on(kind) {
      return [].slice.call(box.querySelectorAll('[data-prep-' + kind + ']')).filter(function (r) { var c = r.querySelector('input'); return c && c.checked !== false; })
        .map(function (r) { return r.getAttribute('data-prep-' + kind); });
    }

    U.onClick(root, '[data-prep-topic]', function (el) { topic = el.getAttribute('data-prep-topic'); if (q) q.value = ''; load(); });
    U.onClick(root, '[data-prep-swap]', swap);
    if (q) q.addEventListener('input', function () {
      var ids = T.find(q.value.trim(), 6).map(function (t) { return t.id; });
      names.innerHTML = chips(q.value.trim() ? ids : offer(), topic);
    });
    load();
    return {
      chosen: function () {
        var f = on('formula');
        return { topic: topic, formulas: P.formulas(topic).filter(function (it) { return f.indexOf(it.id) >= 0; }), tasks: on('task').map(Olymp.get) };
      }
    };
  }

  /** Вікно «Підготувати урок»; anew — нова добірка, хоч урок уже підготовлено. */
  P.open = function (lessonId, anew) {
    var l = S.get('lessons', lessonId), st = S.get('students', l.studentId), was = !anew && l.prep, view = null, shut = null, busy = false;

    function lay(root) {
      if (busy) return false;
      var c = view.chosen(), b = root.querySelector('[data-mb="save"]');
      if (!c.formulas.length && !c.tasks.length) { U.toast(c.topic ? 'Виберіть формули чи задачі' : 'Виберіть тему'); return false; }
      busy = true;
      if (b) b.disabled = true;
      P.lay(lessonId, c.topic, c.formulas, c.tasks).then(function () {
        shut();
        App.go('#/board/' + lessonId);
      }).catch(function (e) {
        console.warn('Підготувати урок:', e && e.message);
        busy = false;
        if (b) b.disabled = false;
        U.toast('Не набралось. Перевірте звʼязок і натисніть ще раз', 'err');
      });
      return false;
    }

    C.modal({
      title: 'Підготувати урок', sub: st.name + ' · ' + U.fmtDateTime(l.date), wide: true,
      body: (was ? '<div class="topic-row"><span class="chip is-active">' + U.esc(T.name(was.t)) + '</span></div>'
        : '<div class="topic-row" data-prep-topics></div><input class="input mt-2" type="search" data-prep-q placeholder="Інша тема — почніть писати" aria-label="Пошук теми">') +
        '<div data-prep-list></div>',
      buttons: was ? [
        { label: 'Нова добірка', kind: 'btn--ghost', act: 'again', icon: 'refresh', onClick: function () { setTimeout(function () { P.open(lessonId, true); }, 60); } },
        { label: 'Відкрити дошку', kind: 'btn--primary', act: 'board', icon: 'board', onClick: function () {
          S.rememberSlide(S.boardOf(lessonId), was.s);
          App.go('#/board/' + lessonId);
        } }
      ] : [
        { label: 'Скасувати', kind: 'btn--ghost', act: 'cancel' },
        { label: 'На дошку', kind: 'btn--primary', act: 'save', icon: 'board', onClick: lay }
      ],
      onMount: function (root, close) { shut = close; view = mount(root, l, was); }
    });
  };

  /** Кнопка у вікні уроку. */
  P.button = function (l) {
    if (l.status !== 'planned') return '';
    var n = l.prep && l.prep.ids.length;
    return '<button type="button" class="btn btn--soft btn--sm mt-3" data-prep-open>' + icon(l.prep ? 'check' : 'sparkles', 16) +
      (l.prep ? 'Підготовлено' + (n ? ': ' + U.pl(n, 'задача', 'задачі', 'задач') : '') : 'Підготувати') + '</button>';
  };

  window.Prep = P;
})();
