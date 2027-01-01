/* Що проходили: тема уроку — за один дотик.

   Тема уроку — текст l.topic, як і була: його показують розклад, дошка й
   календар. Назви з карти математики йдуть у ньому через « · », і за ними ж
   тема стає на карті учня «Вивчаємо». Окремого поля для цього немає навмисно:
   текст і карта не можуть розійтися.

   Пропонуємо за чергою: прочитане з дошки цього уроку (l.guess — ставить
   T.guess, lessonink.js); теми задач, які на неї поклали (l.hint); те, що з
   учнем уже вивчають; далі — за програмою його класу.

   Перевірки: tools/topics-test.js. */

(function () {
  'use strict';

  var U = window.U, S = window.S, C = window.C, V = window.V, MAP = window.MATH_MAP, I = window.LessonInk;
  var icon = window.icon;
  var T = {};
  var SEP = ' · ', TRIAL = 'Пробний урок', RECENT_DAYS = 7;

  var byId = {}, byName = {};
  MAP.topics.forEach(function (t) { byId[t.id] = t; byName[t.name] = t; });

  /* Що зазвичай проходять у цьому класі, по черзі. Для дорослих — те, на чому
     стоять GMAT і подібні іспити; для студентів — перші теми університету. */
  var PROGRAM = {
    '5 клас': 'arith.natural arith.order arith.powers arith.units geo.figures geo.basicarea arith.fractions arith.decimals arith.percent',
    '6 клас': 'arith.divisibility arith.gcd arith.fractions arith.ratio arith.percent geo.circlebasic arith.integers arith.rational arith.abs alg.lineq geo.coords',
    '7 клас': 'alg.expressions alg.lineq arith.powers alg.polys alg.formulas alg.factoring an.fnconcept an.linearfn alg.systems geo.angles geo.triangles geo.trilines geo.circle',
    '8 клас': 'alg.ratexpr alg.ratequations alg.intpowers an.hyperbola arith.numsets arith.roots arith.realnums alg.quadratic alg.wordproblems geo.quads geo.inscribed geo.similarity geo.pythagoras geo.righttrig geo.areas',
    '9 клас': 'alg.linineq an.fnconcept an.quadraticfn an.graphtransform alg.quadineq alg.nonlinsys alg.wordproblems alg.sequences disc.counting prob.classical prob.data geo.coords geo.lineeq geo.vectors geo.solvetri geo.polygons geo.transforms',
    '10 клас': 'an.fnprops an.inversefn an.powerfn an.irrational an.radian an.trigfn an.trigidentities an.trigformulas an.arcfn an.trigeq an.limitintro an.derivative an.diffrules an.fninvestigation an.extremum geo.axioms geo.perp geo.spaceangles geo.space',
    '11 клас': 'an.expfn an.log an.logfn an.antiderivative an.definite disc.combschool disc.binomial prob.events prob.sample geo.polyhedra geo.sections geo.rotation geo.volumes alg.parameters',
    'Дорослий': 'arith.percent arith.ratio arith.powers arith.divisibility alg.lineq alg.systems alg.linineq alg.quadratic alg.wordproblems alg.sequences disc.counting prob.classical prob.data'
  };
  function program(grade) {
    return PROGRAM[grade] ? PROGRAM[grade].split(' ')
      : MAP.topics.filter(function (t) { return t.stage === 4; }).map(function (t) { return t.id; });
  }

  /* ---------- Тема й карта учня ---------- */

  function names(text) { return String(text || '').split(SEP).filter(Boolean); }
  /** Теми карти, названі в темі уроку. */
  T.ids = function (text) {
    return names(text).filter(function (n) { return byName[n]; }).map(function (n) { return byName[n].id; });
  };

  /**
   * Тему уроку змінили з was на now — карта учня за нею: нова тема стає
   * «Вивчаємо»; прибрана — знову порожня, якщо її немає в інших уроках.
   * «Знає» й «Впевнено» не чіпаємо: це вже сказав репетитор.
   */
  T.mark = function (studentId, was, now) {
    var before = T.ids(was), after = T.ids(now), used = {};
    S.lessonsOf(studentId).forEach(function (l) { T.ids(l.topic).forEach(function (id) { used[id] = 1; }); });
    function state(id) { return S.mapStatus(id, studentId); }
    S.setMapTopics(after.filter(function (id) { return !state(id); }).map(function (id) { return { id: id, s: 1 }; })
      .concat(before.filter(function (id) { return !used[id] && state(id) === 1; }).map(function (id) { return { id: id, s: 0 }; })), studentId);
  };

  /** Додати тему до уроку чи прибрати, якщо вона вже є. what — id теми карти або свій текст. */
  T.toggle = function (lessonId, what) {
    var l = S.get('lessons', lessonId), was = l.topic || '', list = names(was);
    var name = byId[what] ? byId[what].name : what, at = list.indexOf(name);
    if (at < 0) list.push(name); else list.splice(at, 1);
    S.update('lessons', lessonId, { topic: list.join(SEP) });
    T.mark(l.studentId, was, list.join(SEP));
  };

  /** На дошку уроку поклали задачу з цих тем. */
  T.hint = function (lessonId, ids) {
    var l = S.get('lessons', lessonId), had = l.hint || [];
    var more = ids.filter(function (id, i) { return byId[id] && had.indexOf(id) < 0 && ids.indexOf(id) === i; });
    if (more.length) S.update('lessons', lessonId, { hint: had.concat(more) });
  };

  /** Що пропонувати для уроку: [{id, name}], найімовірніше — першим. */
  T.suggest = function (l, max) {
    var st = S.get('students', l.studentId), has = names(l.topic), out = [], seen = {};
    function state(id) { return S.mapStatus(id, st.id); }
    function add(id) {
      if (seen[id] || has.indexOf(byId[id].name) >= 0) return;
      seen[id] = 1;
      out.push({ id: id, name: byId[id].name });
    }
    if (!l.price && !has.length) out.push({ id: TRIAL, name: TRIAL });
    (l.guess || []).concat(l.hint || []).forEach(add);
    T.learning(st.id).forEach(add);
    // програма — від місця, де зупинились: спершу те, що після останньої початої теми
    var plan = program(st.grade), last = -1;
    plan.forEach(function (id, i) { if (state(id)) last = i; });
    plan.slice(last + 1).concat(plan.slice(0, last + 1)).forEach(function (id) { if (state(id) < 2) add(id); });
    return out.slice(0, max);
  };

  /** Що з учнем вивчають зараз (id тем); недавнє — першим. */
  T.learning = function (studentId) {
    var out = [];
    U.sortBy(S.lessonsOf(studentId), function (l) { return l.date; }, true).forEach(function (l) { out = out.concat(T.ids(l.topic)); });
    out = out.concat(Object.keys(S.mapEntries(studentId)));
    return out.filter(function (id, i) { return byId[id] && out.indexOf(id) === i && S.mapStatus(id, studentId) === 1; });
  };

  T.known = function (id) { return !!byId[id]; };
  T.name = function (id) { return byId[id].name; };

  /** Пошук серед усіх тем карти: спершу — за назвою, далі — за тим, що в темі. */
  T.find = function (q, max) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    function rank(t) {
      function all(text) { return words.every(function (w) { return text.toLowerCase().indexOf(w) >= 0; }); }
      return all(t.name) ? 0 : all(t.name + ' ' + (t.inside || '')) ? 1 : 2;
    }
    return U.sortBy(MAP.topics.map(function (t) { return { id: t.id, name: t.name, r: rank(t) }; })
      .filter(function (t) { return t.r < 2; }), function (t) { return t.r; }).slice(0, max);
  };

  /* Тему уроку часто пишуть своїми словами, і не лише українською: «Linear Equations. Revision», «Geometry and
     Shapes». Слово → тема карти; «geo.» — ціла галузь. Точніше — вище. */
  var WORDS = [
    [/quadratic eq|квадратн\S* рівн|квадратн\S* уравн/, 'alg.quadratic'], [/quadratic|парабол|квадратичн/, 'an.quadraticfn'],
    [/linear ineq|лінійн\S* нерівн|линейн\S* нерав/, 'alg.linineq'], [/linear eq|лінійн\S* рівн|линейн\S* уравн/, 'alg.lineq'], [/linear func|лінійн\S* функц|линейн\S* функц/, 'an.linearfn'],
    [/simultaneous|system\S* of eq|систем\S* (?:рівн|уравн)/, 'alg.systems'], [/sequence|progression|прогрес/, 'alg.sequences'], [/factori[sz]|множник|множител/, 'alg.factoring'],
    [/polynom|многочлен/, 'alg.polys'], [/word problem|текстов\S* задач/, 'alg.wordproblems'],
    [/fraction|дроб/, 'arith.fractions'], [/decimal|десятков|десятичн/, 'arith.decimals'], [/percent|відсот|процент/, 'arith.percent'], [/ratio|proportion|пропорц/, 'arith.ratio'],
    [/divisib|подільн|делимост/, 'arith.divisibility'], [/logarithm|логарифм/, 'an.log'], [/exponential|показников|показательн/, 'an.expfn'],
    [/derivativ|differenti|похідн|производн/, 'an.derivative'], [/integra|інтеграл|интеграл/, 'an.definite'], [/limit|границ|предел/, 'an.limitintro'],
    [/vector|вектор/, 'geo.vectors'], [/pythag|піфагор|пифагор/, 'geo.pythagoras'], [/similar|подібн|подоби/, 'geo.similarity'],
    [/right(?:-angled)? triang|прямокутн\S* трикутн|прямоугольн\S* треуг/, 'geo.righttrig'], [/triangl|трикутн|треугольн/, 'geo.triangles'], [/circle|коло|окружност/, 'geo.circle'],
    [/volume|обʼєм|об'єм|объем|объём/, 'geo.volumes'], [/trigonom|тригоном/, 'an.trig'], [/combinator|комбінатор|комбинатор/, 'disc.combschool'], [/probab|ймовірн|вероятн/, 'prob.classical'],
    [/statist|статист/, 'prob.'], [/geometr|shapes|геометр/, 'geo.'], [/function|calculus|функц|аналіз|анализ/, 'an.'], [/algebra|алгебр/, 'alg.']
  ], MOST = 12;

  /** Теми галузі — від програми свого класу вниз. */
  function within(head, grade) {
    var own = parseInt(grade, 10) || 11, all = [];
    for (var g = own; g >= 5; g--) all = all.concat(program(g + ' клас'));
    return all.filter(function (id, i) { return id.indexOf(head) === 0 && all.indexOf(id) === i; }).slice(0, MOST);
  }

  /** Тема своїми словами → { sure: зрозуміло, яка саме; ids: теми карти, найкраща — першою }. */
  T.like = function (text, grade) {
    var said = text.toLowerCase(), hit = MAP.topics.filter(function (t) { return said.indexOf(t.name.toLowerCase()) >= 0; })[0];
    var id = hit ? hit.id : (WORDS.filter(function (w) { return w[0].test(said); })[0] || [])[1];
    return id ? { sure: !!byId[id], ids: byId[id] ? [id] : within(id, grade) } : { sure: false, ids: [] };
  };

  /* ---------- Не памʼятаю: прочитати з дошки ---------- */

  /** На уроці писали на дошці, і її ще не читали. */
  T.canGuess = function (l) { return !l.guess && Cloud.signedIn() && I.drawn(l).length > 0; };

  /** Прочитати дошки цих уроків по черзі; що знайшли — стає першим серед варіантів. */
  T.guess = function (ids) {
    return ids.reduce(function (before, id) {
      return before.then(function () {
        var l = S.get('lessons', id);
        if (l.guess) return;                       // минулого разу зірвалось на наступному
        return I.picture(l).then(function (cv) { return I.guess(l, cv); }).then(function (found) {
          S.update('lessons', id, { guess: found });
          repaint(id);
        });
      });
    }, Promise.resolve());
  };

  function guessButton(ids) {
    return ids.length ? '<button type="button" class="btn btn--soft btn--sm" data-act="topic-guess" data-arg="' + ids.join(',') + '">' + icon('board', 15) + '<span>Прочитати з дошки</span></button>' : '';
  }

  /* ---------- На екрані ---------- */

  function chip(l, t, on) {
    return '<button type="button" class="chip' + (on ? ' is-active' : '') + '" data-act="topic-put" data-arg="' + U.esc(l.id + '|' + t.id) + '"' +
      (on ? ' title="Прибрати тему"' : '') + '>' + Frac.html(t.name) + (on ? icon('x', 14) : '') + '</button>';
  }
  function chosen(l) { return names(l.topic).map(function (n) { return chip(l, { id: byName[n] ? byName[n].id : n, name: n }, true); }).join(''); }

  /** Рядок теми уроку: тема є — вона сама; немає — найімовірніші, по дотику на кожну. */
  T.block = function (l, max) {
    return '<div class="topic-row" data-topics="' + l.id + '" data-max="' + max + '">' +
      (l.topic ? chosen(l) : T.suggest(l, max).map(function (t) { return chip(l, t); }).join('')) +
      '<button type="button" class="chip topic-more" data-act="topic-ask" data-arg="' + l.id + '">' + icon(l.topic ? 'plus' : 'search', 14) + (l.topic ? 'Тема' : 'Інша') + '</button></div>';
  };

  function repaint(id) {
    var l = S.get('lessons', id);
    U.$$('[data-topics="' + id + '"]').forEach(function (el) { el.outerHTML = T.block(l, Number(el.dataset.max)); });
  }

  /** Проведені за тиждень уроки без теми — картка на «Огляді». */
  T.card = function () {
    var from = U.ymd(U.addDays(U.today(), -RECENT_DAYS));
    var list = U.sortBy(S.db().lessons.filter(function (l) {
      return l.status === 'done' && !l.topic && l.date >= from && S.get('students', l.studentId);
    }), function (l) { return l.date; }, true).slice(0, 4);
    if (!list.length) return '';
    return '<div class="card"><div class="card-head"><h2 class="card-title">Що проходили?</h2><span class="spacer"></span>' +
      guessButton(list.filter(T.canGuess).map(function (l) { return l.id; })) + '</div>' + list.map(function (l) {
      var st = S.get('students', l.studentId);
      return '<div class="topic-line"><div class="row" style="gap:10px">' + C.avatar(st, 32) + '<b>' + U.esc(st.name) + '</b><span>' + U.fmtDateTime(l.date) + '</span></div>' + T.block(l, 3) + '</div>';
    }).join('') + '</div>';
  };

  /** Вікно «Що проходили?». */
  T.ask = function (lessonId) {
    var l = S.get('lessons', lessonId), st = S.get('students', l.studentId), known = {};

    function found(q) {
      var list = q ? T.find(q, 8) : T.suggest(l, 8);
      return list.map(function (t) { return chip(l, t); }).join('') +
        (q ? '<button type="button" class="chip topic-more" data-act="topic-put" data-arg="' + U.esc(l.id + '|' + q) + '">Записати «' + U.esc(q) + '»</button>' : '');
    }
    var now = T.learning(st.id);
    C.modal({
      title: 'Що проходили?', sub: st.name + ' · ' + U.fmtDateTime(l.date),
      body: '<div data-topic-ink></div>' + (l.topic ? '<div class="topic-row mb-2">' + chosen(l) + '</div>' : '') +
        '<div class="topic-row" data-topic-found>' + found('') + '</div>' + (T.canGuess(l) ? '<div class="mt-2">' + guessButton([l.id]) + '</div>' : '') +
        '<input class="input mt-2" type="search" data-topic-q placeholder="Інша тема — почніть писати" aria-label="Пошук теми">' +
        (now.length ? '<div class="field__label mt-2">Що вже знає</div><div class="topic-row">' + now.map(function (id) {
          return '<button type="button" class="chip" data-topic-known="' + id + '">' + U.esc(byId[id].name) + '</button>';
        }).join('') + '</div>' : ''),
      buttons: [{ label: 'Готово', kind: 'btn--primary', act: 'ok', icon: 'check' }],
      onMount: function (root, close) {
        var q = root.querySelector('[data-topic-q]'), box = root.querySelector('[data-topic-found]');
        I.picture(l).then(function (cv) {             // написане на цьому уроці — щоб згадати з одного погляду
          if (cv) root.querySelector('[data-topic-ink]').innerHTML = '<img class="topic-ink" alt="Дошка цього уроку" src="' + cv.toDataURL('image/png') + '">';
        });
        U.onClick(root, '[data-act="topic-guess"]', function (el) { reading(el).then(function () { box.innerHTML = found(q.value.trim()); }); });
        q.addEventListener('input', function () { box.innerHTML = found(q.value.trim()); });
        q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && q.value.trim()) box.querySelector('[data-act]').click(); });
        U.onClick(root, '[data-act="topic-put"]', function () { setTimeout(close, 0); });      // тему вписала дія кабінету — вікно своє зробило
        U.onClick(root, '[data-topic-known]', function (el) {
          var id = el.dataset.topicKnown;
          known[id] = !known[id];
          S.setMapTopic(id, { s: known[id] ? 2 : 1 }, st.id);
          el.classList.toggle('is-active', known[id]);
        });
      }
    });
  };
  /** Кнопка «Прочитати з дошки» працює: пише, що читає, і зникає, коли все прочитано. */
  function reading(el) {
    var ids = el.dataset.arg.split(','), label = el.querySelector('span');
    el.disabled = true;
    label.textContent = 'Читаю дошку…';
    return T.guess(ids).then(function () {
      el.remove();
      if (!ids.some(function (id) { return S.get('lessons', id).guess.length; })) U.toast('З дошки не зрозуміло, що за тема');
    }, function (e) {
      el.disabled = false;
      label.textContent = 'Прочитати з дошки';
      V.readFailed(e);
    });
  }

  /** Урок щойно відмітили: теми ще немає — спитати. */
  T.after = function (lessonId) {
    if (!S.get('lessons', lessonId).topic) T.ask(lessonId);
  };

  V.topicActions = {
    'topic-put': function (arg) {
      var cut = arg.indexOf('|'), id = arg.slice(0, cut);
      T.toggle(id, arg.slice(cut + 1));
      if (document.querySelector('#modal-root .modal')) App.refresh();     // за вікном — список, де тема теж видна
      repaint(id);
    },
    'topic-ask': function (id) { T.ask(id); },
    'topic-guess': function (arg, el) { if (!el.closest('.modal')) reading(el); }        // у вікні — своя кнопка, з переліком під нею
  };

  window.LessonTopics = T;
})();
