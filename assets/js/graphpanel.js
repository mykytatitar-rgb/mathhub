/* Панель «Графік»: пишеш формулу, Enter — графік на дошці; ще рядок — ще
   одна крива на тій самій площині. Рядок — функція (y = x²), нерівність
   (y > x²) чи рівняння з двома літерами (x² + y² = 9, √(x + a) = x); кілька
   таких — система. Тут-таки вмикається решта: ОДЗ, пряма a = … і скільки
   розвʼязків, перетини, нулі, похідна, площа, прямокутники, масштаб осей.

   22.12.2026, /grill-me: «плутаю, де що знайти», «забагато кроків», «лише
   одна формула», «беру Desmos». Малює все рушій (share/engine/board.js,
   addGraph і setGraph), тож учень бачить те саме. */
(function () {
  'use strict';

  var U = window.U, icon = window.icon;
  var G = {};
  var item = null;              // площина, яку правимо; null — графіка ще немає
  /* [{ n — як зветься (y, a, f(x)), op — знак після назви (порожньо — «=»), src — як набрано, ex — остання справна формула, c — колір }].
     Рівняння чи нерівність цілком («x² + y² = 9») — усе в src і ex, назва й знак їй ні до чого. tu — поворот (turn.js);
     up — прямовисна: у src «x = 2», а в ex її висота. */
  var rows = [];
  var writing = false;          // зміна йде від панелі: перечитувати її не треба

  function box() { return document.querySelector('[data-graph]'); }
  function engine() { return window.V.boardEngine(); }
  function isOpen() { var b = box(); return !!b && !b.hidden; }

  /** Скільки пікселів праворуч займає відкрита панель. */
  function inset() { return isOpen() && window.innerWidth > 700 ? box().offsetWidth + 24 : 0; }

  function freeColor() {
    return Board.GRAPH_COLORS.filter(function (c) { return !rows.some(function (r) { return r.c === c; }); })[0] || Board.GRAPH_COLORS[0];
  }

  /** Наступна функція: після f(x) — g(x), після y₁ — y₂, а просто «a» — знову a: параметр у задачі один. */
  function nextName(n) {
    var at = ['f(x)', 'g(x)', 'h(x)'].indexOf(n);
    return at >= 0 ? ['g(x)', 'h(x)', 'p(x)'][at] : n.replace(/[₀-₈]/, function (d) { return String.fromCharCode(d.charCodeAt(0) + 1); });
  }

  /** Чи запис — рівняння або нерівність цілком: знак уже в ньому самому. */
  function isWhole(src) { return Plot.parts(src).length > 1; }

  /** Наступний порожній рядок: після рівняння з x і a — теж a, після f(x) — g(x). */
  function blankRow() {
    var last = rows[rows.length - 1], n = !last ? (item && item.n) || 'y' : item && isWhole(last.src) ? Board.axisLetter(item) : nextName(last.n);
    return { n: n, src: '', ex: '', c: freeColor() };
  }

  function fnsOf() { return rows.filter(function (r) { return r.ex; }).map(function (r) { return { ex: r.ex, c: r.c, n: r.n, op: r.op, tu: r.tu }; }); }

  /** Функції рядком — порівняти, чи на дошці те саме, що в панелі. up — літера осі: так зветься функція без назви. */
  function sig(fns, up) {
    return fns.map(Board.graphRow).map(function (f) { return [f.ex, f.c].concat(f.rel ? [] : [f.n || up, f.op || '=', f.tu]).join('\n'); }).join('\n');
  }

  /* ---------- Вигляд ---------- */

  // що на кнопці (HTML) і що вона друкує
  var KEYS = [['x²', '^2'], ['xⁿ', '^'], ['√', 'sqrt('], ['|x|', '|x|'], [Frac.html('a/b'), '/'], ['≤', '≤'], ['≥', '≥'], ['π', 'π'], ['sin', 'sin '], ['cos', 'cos '], ['tg', 'tg '], ['ln', 'ln '], ['log', 'log_2(']];
  // @ — літера вертикальної осі
  var CHIPS = [['zero', 'Перетини з осями', 'Нулі функції й точка на вертикальній осі'], ['cross', 'Перетини графіків', 'Спільні точки графіків'],
    ['sys', 'Система', 'Усі рядки разом: видно лише спільне. Вимкнути — кожен окремо'], ['two', 'Двома графіками', 'Ліва й права частини — окремо, @ веде повзунок'], ['fam', 'Увесь пучок', 'Блідо — прямі за інших @ і точка, крізь яку всі проходять'],
    ['odz', 'ОДЗ', 'Заборонене — заштриховано, умови — словами'],
    ['lev', 'Пряма @ = …', 'Тягніть її вгору-вниз: видно, скільки розв’язків'], ['cnt', 'Скільки розв’язків', 'За кожного @ — таблицею'], ['xy', 'Координати', 'Координати точок на графіку'],
    ['asy', 'Асимптоти'], ['der', 'Похідна f ′'],
    ['turn', 'Крутити', 'Візьміть пряму чи криву й ведіть: видно, на скільки градусів вона стоїть'],
    ['tab', 'Таблиця', 'Значення функції — під графіком, її точки — на кривій'],
    ['dot', 'Точка', 'Котиться по графіку, поруч — її координати'], ['same', 'Усі x', 'Усі x, за яких значення таке саме, як у точці'], ['tan', 'Дотична'], ['integ', 'Площа'], ['rn', 'Прямокутники'],
    ['grid', 'Сітка'], ['nums', 'Числа'], ['leg', 'Формули']];
  // з чого почати, коли панель порожня: [як видно, що надрукувати]
  var EXAMPLES = [['y = x²', 'x^2'], ['y > x²', 'y > x^2'], ['x² + y² = 9', 'x^2+y^2 = 9'], ['√(x + a) = x', '√(x+a) = x'], ['y = a(x − 3) + 2', 'a(x-3)+2']];

  /* Кнопка, що нічого б не змінила, лише збиває. Тож кожна — лише там, де з неї є толк: похідна й площа — для функції
     в першому рядку, точка й асимптоти — для будь-якої, система — коли є що складати, ОДЗ — коли є що забороняти. */
  /** Перший рядок-нерівність з однією літерою: її показує й метод інтервалів; немає — порожньо. */
  G.oneLetter = function () { return Board.graphFns(item).filter(function (f) { return f.rel && !Intervals.of(f.ex).err; }).map(function (f) { return f.ex; })[0] || ''; };

  /** Літера, яку ведуть повзунком: { l, v, counts }; немає — null. */
  function led() { return Board.params(item).filter(function (p) { return p.led; })[0] || null; }
  /** Чи площина — рівняння з параметром, розкладене на дві функції (item.whole — яким воно було). */
  function isPair(fns) { return !!item.whole && fns.length === 2 && !!led() && !!Params.equation(fns); }
  /** Єдине рівняння площини — двома функціями: [ліва, права]; не таке — null. */
  function halves(fns) { return fns.length === 1 && fns[0].rel ? Params.split(fns[0].ex, Board.axisLetter(item)) : null; }

  function usable(k) {
    var fns = Board.graphFns(item), M = Board.system(item), curves = M.on ? 0 : fns.filter(function (f) { return !f.rel; }).length, p = led();
    var first = curves && !fns[0].rel;
    var need = { zero: curves, cross: curves > 1, asy: curves, dot: curves, tab: curves, tan: curves, same: curves && isOn('dot'), der: first, integ: first, rn: first,
      sys: M.open && fns.length > 1, odz: M.all.dom.length, xy: M.open, lev: fns.length, cnt: p ? p.counts.length : fns.length,
      two: halves(fns) || isPair(fns), fam: Board.hasPencil(item),
      turn: Board.turnables(item).length };
    return !(k in need) || !!need[k];
  }

  var IS_ON = {
    dot: function () { return !!item.one && item.pts !== 0; },
    same: function () { return Board.showsAll(item); },
    tan: function () { return !!item.tan && item.pts !== 0; },
    odz: function () { return PlaneSys.showsOdz(item, Board.system(item)); },
    lev: function () { return Board.levelShown(item); },
    two: function () { return isPair(Board.graphFns(item)); }
  };
  ['grid', 'nums', 'sys', 'xy', 'fam'].forEach(function (k) { IS_ON[k] = function () { return item[k] !== 0; }; });      // увімкнені, доки не вимкнуть
  function isOn(k) { return IS_ON[k] ? IS_ON[k]() : !!item[k]; }

  function rowHtml(r, i) {
    var whole = isWhole(r.src) ? ' hidden' : '';
    return '<div class="graph-row' + (r.src ? '' : ' graph-row--new') + '" data-row="' + i + '">' +
      '<button class="graph-row__c" data-gcolor style="background:' + U.esc(r.c) + '" title="Інший колір"></button>' +
      '<input class="graph-row__n" data-gname value="' + U.esc(r.n) + '" size="3" maxlength="6" autocomplete="off" autocapitalize="off" spellcheck="false"' +
        ' aria-label="Назва функції" title="Як зветься функція: y, a, f(x)…"' + whole + '>' +
      '<button class="graph-row__y" data-gsign title="Знак: рівність чи нерівність"' + whole + '>' + signOf(r) + '</button>' +
      '<input class="input" data-gex value="' + U.esc(r.src) + '" placeholder="' + (i ? 'ще один графік' : 'x^2, sin x, √x') +
        '" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Формула">' +
      '<button class="icon-btn" data-gdel title="Прибрати"' + (r.src ? '' : ' hidden') + '>' + icon('x', 15) + '</button>' +
      '<div class="graph-signs" data-gsigns hidden>' + ['=', '<', '<=', '>', '>='].map(function (op) {
        return '<button data-gop="' + U.esc(op) + '">' + signOf({ op: op }) + '</button>';
      }).join('') + '</div>' +
      '<div class="graph-row__err" data-gerr hidden></div></div>';
  }
  function signOf(r) { return U.esc(Plot.sign(r.op)); }

  /* Перелік асимптот за видами: на графіку видно лише ті, що у вікні, та й
     «немає» треба сказати словом — інакше кнопка ніби не спрацювала. */
  function asyHtml() {
    if (!item.asy) return '';
    var KINDS = [['v', 'вертикальна', 'вертикальні'], ['h', 'горизонтальна', 'горизонтальні'], ['o', 'похила', 'похилі']];
    return '<div class="graph-asy">' + Board.asymptotes(item).map(function (A) {
      var said = KINDS.filter(function (k) { return A[k[0]].length; }).map(function (k) {
        return '<span class="muted">' + (A[k[0]].length > 1 ? k[2] : k[1]) + '</span> ' + Frac.html(A[k[0]].join(', '));
      }).join('<br>');
      return '<div><i style="background:' + U.esc(A.c) + '"></i><div>' + (said || '<span class="muted">асимптот немає</span>') + '</div></div>';
    }).join('') + '</div>';
  }

  /** ОДЗ кожного рядка словами й до чого з нею зводиться рівняння. */
  function domHtml() {
    if (!usable('odz') || !isOn('odz')) return '';
    var fns = Board.graphFns(item);
    return '<div class="graph-dom">' + PlaneSys.steps(fns, Board.axisLetter(item)).map(function (s) {
      return '<div><i style="background:' + U.esc(fns[s.row].c) + '"></i><div><b>ОДЗ:</b> ' + Frac.html(s.dom) +
        s.eqs.map(function (e) { return '<p>' + Frac.html(e) + '</p>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  /** Скільки розвʼязків за кожного a; рядок — кнопка: пряма a = … стає туди. */
  function countHtml() {
    if (!item.cnt) return '';
    var p = led();
    return p ? countRows(p.counts, p.l, { ya: -10, yb: 10 }, 'data-gpto', function (s) { return Params.inSet(s, p.v); }) : levelCounts();
  }
  function levelCounts() {
    var M = Board.system(item), list = PlaneSys.counts(M);
    if (!list.length) return '<div class="graph-cnt"><p>Таблицею цього не записати. Увімкніть пряму ' + U.esc(M.up) + ' = … і ведіть її: корені видно на графіку.</p></div>';
    return countRows(list, M.up, Board.planeWin(item), 'data-glev', function (s) { return Board.levelShown(item) && PlaneSys.within(s, item.lev); });
  }
  /** Таблиця: скільки розвʼязків — і за яких l. Кнопка (attr) ставить l туди; W — які l видно, isOn — чи воно вже там. */
  function countRows(list, l, W, attr, isOn) {
    return '<div class="graph-cnt">' + list.map(function (g) {
      return '<div><b>' + PlaneSys.amount(g.n) + '</b><span>' + g.sets.map(function (s) {
        return '<button ' + attr + '="' + PlaneSys.inside(s, W) + '"' + (isOn(s) ? ' class="is-on"' : '') + ' title="Поставити ' + l + ' сюди">' +
          Frac.html(PlaneSys.range(s, l, function (v) { return Board.num(v, 1000); })) + '</button>';
      }).join(' ') + '</span></div>';
    }).join('') + '</div>';
  }

  /** Поле з числом: межі площі, рівень. */
  function num(k, label, dflt) {
    return '<label>' + label + ' <input class="input" data-gnum="' + k + '" inputmode="text" value="' +
      U.esc(typeof item[k] === 'number' ? Board.num(item[k], 1000) : String(dflt)) + '"></label>';
  }
  function levelHtml() { return isOn('lev') ? '<div class="graph-area">' + num('lev', 'Пряма ' + U.esc(Board.axisLetter(item)) + ' =') + '</div>' : ''; }

  /** Таблиця: які x (можна вписати свої) і чи видно y. */
  function tableHtml() {
    if (!item.tab || !usable('tab')) return '';
    return '<div class="graph-area graph-tab"><label>x: <input class="input" data-gtabx value="' + U.esc(ValTable.xs(item).map(function (x) { return Board.num(x, 1000); }).join('; ')) +
        '" title="Свої числа — через «;»" autocomplete="off"></label>' +
      '<button class="graph-chip' + (item.tab === 2 ? ' is-on' : '') + '" data-gblank aria-pressed="' + (item.tab === 2) + '" title="Рядок y порожній: рахує учень">Сховати y</button></div>';
  }

  /** Літера у формулі: повзунок і число. */
  function paramsHtml() {
    return (item ? Board.params(item) : []).map(function (p) {
      var far = Math.max(10, Math.ceil(Math.abs(p.v)));
      return '<div class="graph-turn" data-gpar="' + U.esc(p.l) + '"><span>' + Plot.show({ op: 'v', v: p.l }) + ' =</span>' +
        '<input class="w-range" type="range" data-gpr min="' + -far + '" max="' + far + '" step="0.1" value="' + p.v + '" aria-label="' + U.esc(p.l) + '">' +
        '<input class="input" data-gpv value="' + Board.num(p.v, 1000) + '" title="Число чи вираз: 3; −1/2; 1+2√2"></div>';
    }).join('');
  }

  /** Кут кожного рядка: повзунок і число. У прямої — кут нахилу, у решти — поворот. */
  function turnHtml() {
    if (!item.turn) return '';
    var fns = Board.graphFns(item);
    return Board.turnables(item).map(function (t) {
      var deg = degOf(t);
      return '<div class="graph-turn" data-gturn="' + t.i + '"><i style="background:' + U.esc(fns[t.i].c) + '"></i>' +
        '<input class="w-range" type="range" data-gspin min="' + (t.line ? 0 : -180) + '" max="' + (t.line ? 179 : 180) + '" value="' + deg + '" aria-label="Повернути">' +
        '<input class="input" data-gdeg value="' + Board.num(deg, 10) + '" title="' + (t.line ? 'Кут нахилу прямої' : 'На скільки повернуто; з мінусом — за годинниковою') + '" aria-label="Градуси">°' +
        '<b data-gnote>' + Frac.html(t.note) + '</b></div>';
    }).join('');
  }
  function degOf(t) { return Math.round(t.deg * 10) / 10; }

  function areaHtml() {
    if (!item.integ && !(item.rn > 0)) return '';
    return '<div class="graph-area">' + num('ia', 'від', 0) + num('ib', 'до', 2) + '</div>' +
      (item.rn > 0
        ? '<div class="graph-area"><input class="w-range" type="range" data-grn min="1" max="60" value="' + item.rn + '" title="Скільки прямокутників">' +
          '<span class="w-val" data-grnval>' + item.rn + '</span></div>' +
          '<div class="seg">' + [['l', 'ліві'], ['m', 'середні'], ['r', 'праві']].map(function (x) {
            return '<button class="seg__btn' + ((item.rk || 'l') === x[0] ? ' is-active' : '') + '" data-grk="' + x[0] + '">' + x[1] + '</button>';
          }).join('') + '</div>'
        : '');
  }

  function toolsHtml() {
    if (!item) return '<div class="field__hint">Напишіть формулу й натисніть Enter — графік з’явиться на дошці. Або торкніться прикладу:</div>' +
      '<div class="graph-chips graph-eg">' + EXAMPLES.map(function (e) { return '<button class="graph-chip" data-geg="' + U.esc(e[1]) + '">' + U.esc(e[0]) + '</button>'; }).join('') +
      '<button class="graph-chip" data-gaxes>Лише осі</button></div>';
    var up = U.esc(Board.axisLetter(item)), p = led();
    function lettered(s, k) { return s.replace('@', p && /^(two|fam|cnt)$/.test(k) ? p.l : up); }
    // масштаб осей — одразу під формулами: по нього ходять найчастіше
    return '<div class="graph-area"><span class="muted small">Осі</span>' +
        '<button class="btn btn--soft btn--sm" data-gzoom="0.5" title="Ближче">' + icon('zoomIn', 15) + '</button>' +
        '<button class="btn btn--soft btn--sm" data-gzoom="2" title="Далі">' + icon('zoomOut', 15) + '</button>' +
        '<button class="btn btn--ghost btn--sm" data-gfit title="Повернути вигляд, де графік видно найкраще">Підібрати</button>' +
        '<button class="btn btn--ghost btn--sm" data-act="board-plane">Точно…</button></div>' + turnHtml() +
      '<div class="graph-chips">' + CHIPS.filter(function (c) { return usable(c[0]); }).map(function (c) {
        return '<button class="graph-chip' + (isOn(c[0]) ? ' is-on' : '') + '" data-gchip="' + c[0] + '" aria-pressed="' + isOn(c[0]) + '"' +
          (c[2] ? ' title="' + lettered(c[2], c[0]) + '"' : '') + '>' + c[1].replace('@', up) + '</button>';
      }).join('') + (G.oneLetter() ? '<button class="graph-chip" data-act="board-graph-iv" title="Вісь, знаки, відповідь">Метод інтервалів</button>' : '') + '</div>' + domHtml() + levelHtml() + '<div data-gcounts>' + countHtml() + '</div>' + asyHtml() + tableHtml() + areaHtml() +
      '<button class="btn btn--ghost btn--sm graph-new" data-gnew title="Поруч, на своїх осях">' + icon('graph', 14) + 'Новий графік</button>';
  }

  function render() {
    var b = box();
    if (!b) return;
    if (!rows.length || rows[rows.length - 1].src) rows.push(blankRow());
    b.innerHTML = '<div class="board-log__head"><b>Графік</b><button class="icon-btn" data-act="board-graph" aria-label="Закрити" title="Закрити">' +
        icon('x', 16) + '</button></div>' +
      '<div class="graph-body"><div data-grows>' + rows.map(rowHtml).join('') + '</div><div data-gletters>' + paramsHtml() + '</div>' +
      (item ? '<button class="btn btn--soft btn--sm graph-more" data-gmore>' + icon('plus', 14) + 'Ще графік на цих осях</button>' : '') +
      '<div class="graph-keys">' + KEYS.map(function (k) { return '<button data-gkey="' + U.esc(k[1]) + '">' + k[0] + '</button>'; }).join('') + '</div>' +
      '<div data-gtools>' + toolsHtml() + '</div></div>';
  }

  function renderTools() {
    var t = box() && box().querySelector('[data-gtools]');
    if (!t) return;
    t.innerHTML = toolsHtml();
    box().querySelector('[data-gletters]').innerHTML = paramsHtml();
  }

  /* ---------- Дії ---------- */

  /** Зміна від самої панелі: дошка покличе sync, а перемальовувати поля під руками не треба. */
  function quietly(fn) {
    writing = true;
    try { return fn(); } finally { writing = false; }
  }

  function change(patch) { if (item) quietly(function () { engine().setGraph(item, patch); }); }

  /** Формули з рядків — на графік; без жодної формули лишається літера осі. */
  function redraw() { change({ n: rows[0].n, fns: fnsOf() }); }

  function load(it) {
    item = it;
    var up = it && Board.axisLetter(it);
    rows = it ? Board.graphFns(it).map(function (f) { return taken({ n: f.n || up, op: f.op, c: f.c }, f); }) : [];
    render();
  }
  /** Формула й поворот рядка r — такі, як на дошці (f). */
  function taken(r, f) {
    var x = Board.uprightText(f);
    return Object.assign(r, { ex: f.ex, src: x || f.ex, tu: f.tu, up: !!x });
  }

  function create(exs) {
    item = quietly(function () { return engine().addGraph(exs, { right: inset() }); });
    if (item) redraw();
  }

  function focusRow(i) {
    var inp = box().querySelectorAll('[data-gex]')[i];
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }

  /** Порожній рядок — під руку, і видно, котрий він. */
  function showBlank() {
    var all = box().querySelectorAll('[data-row]'), el = all[all.length - 1];
    focusRow(all.length - 1);
    el.classList.remove('is-here');
    void el.offsetWidth;                                         // щоб підсвітка спалахнула й удруге
    el.classList.add('is-here');
  }

  /** Функція в рядку i тепер зветься n; порожній рядок під нею — наступна. */
  function called(i, n) {
    var next = box().querySelectorAll('[data-gname]')[i + 1];
    rows[i].n = n;
    if (next && !rows[i + 1].src) next.value = rows[i + 1].n = nextName(n);
  }

  /** Набране на початку рядка: { n — назва, op — знак, ex — решта }. Знак міг прийти й по частинах: «>» уже ліворуч, дописали «=» — це ≥. */
  function opening(r, text) {
    var S = Plot.split(text), lone = /^\s*(<=|>=|[<>=≤≥])\s*/.exec(text);
    if (S.n) return S;
    if (!lone) return { ex: text.replace(/^\s+/, '') };
    return { op: lone[1] === '=' && /^[<>]$/.test(r.op) ? r.op + '=' : { '≤': '<=', '≥': '>=' }[lone[1]] || lone[1], ex: text.slice(lone[0].length) };
  }

  /** Набрали «a = …» чи «y > …» у полі формули: назва й знак ідуть ліворуч, у полі лишається формула, курсор — де був. */
  function takeName(el, input, i) {
    var S = opening(rows[i], input.value), at = Math.max(0, S.ex.length - (input.value.length - input.selectionEnd));
    if (S.ex === input.value) return;
    if (S.n) { called(i, S.n); el.querySelector('[data-gname]').value = S.n; }
    if (S.op) signed(el, rows[i], S.op);
    input.value = S.ex;
    input.setSelectionRange(at, at);
  }

  /** Знак між назвою й формулою. */
  function signed(el, r, op) {
    r.op = op === '=' ? '' : op;
    el.querySelector('[data-gsign]').innerHTML = signOf(r);
    el.querySelector('[data-gsigns]').hidden = true;
  }

  /** Чого рядок не намалювати; порожньо — усе гаразд. Умови ділять одну пару літер — x і ту, що вже на осі. */
  function wrong(r) {
    var whole = isWhole(r.src), others = rows.filter(function (q) { return q !== r && q.ex; }).map(function (q) { return { ex: q.ex, n: q.n, rel: isWhole(q.ex) }; });
    var all = others.concat({ ex: r.src, n: r.n, rel: whole }), letters = Params.letters(all, PlaneSys.letter(all)), up = PlaneSys.letter(others);
    /** Чого не намалювати, коли всі літери — v. */
    function at(v) {
      var env = {};
      letters.forEach(function (l) { env[l] = v; });
      var ex = letters.length ? Params.put(r.src, env) : r.src;
      return whole || r.op ? PlaneSys.wrong({ ex: ex, op: r.op, rel: whole }, up) : Plot.compile(ex).err || '';
    }
    return letters.length && [-0.7, 2].some(function (v) { return !at(v); }) ? '' : at(0.7);      // √(−a) чи 1/(a − 1): досить, щоб хоч десь щось було
  }

  /** Змінили назву біля формули. Недописану чи дивну («f(») не беремо: лишається попередня. */
  function renamed(input) {
    var i = Number(input.closest('[data-row]').getAttribute('data-row')), n = Plot.split(input.value + '=').n;
    if (!n || n === rows[i].n) return;
    called(i, n);
    redraw();
  }

  /** Новий текст рядка → чого його не намалювати (порожньо — гаразд). Недописане лишає попередню криву. */
  function rewrite(r, text) {
    if (r.up && text === r.src) return '';                       // Enter на «x = 2»: пряма стоїть, як стояла
    // центр повороту й прямовисне положення — від старої формули; поворот кривої лишається
    if (text !== r.src && (r.up || !(r.tu && r.tu[0]))) r.tu = null;
    r.up = false;
    r.src = text;
    var bad = text ? wrong(r) : '';
    if (!bad) r.ex = text;
    return bad;
  }

  /** Рядок змінили. enter — людина закінчила: тоді й помилку показуємо, і графік створюємо. */
  function typed(input, enter) {
    var el = input.closest('[data-row]'), i = Number(el.getAttribute('data-row')), r = rows[i];
    takeName(el, input, i);
    var bad = rewrite(r, input.value.trim()), err = el.querySelector('[data-gerr]');
    el.querySelector('[data-gname]').hidden = el.querySelector('[data-gsign]').hidden = isWhole(r.src);
    err.hidden = !enter || !bad;
    err.textContent = bad;
    el.querySelector('[data-gdel]').hidden = !r.src;
    redraw();
    if (item) renderTools();
    if (enter && r.src && !bad) entered(i);
  }

  /** Enter у дописаній формулі: графік — на дошці, курсор — у наступному рядку. */
  function entered(i) {
    if (!item) create([rows[i].ex]);
    render();
    focusRow(i + 1);
  }

  /** Рівень — туди; як за рамкою — показати й той край. */
  function levelAt(v) {
    var W = Board.planeWin(item), room = (W.yb - W.ya) * 0.1;
    change(v >= W.ya && v <= W.yb ? { lev: v } : { lev: v, auto: 0, ya: Math.min(W.ya, v - room), yb: Math.max(W.yb, v + room) });
  }

  /** Рядок повернули числом чи повзунком (t): формула й сусідні поля — нові, а те, що під рукою, не чіпаємо. */
  function spun(t, deg) {
    var el = t.closest('[data-gturn]'), i = Number(el.getAttribute('data-gturn')), r = rows.filter(function (x) { return x.ex; })[i];
    quietly(function () { engine().turnGraph(item, i, deg); });
    taken(r, Board.graphFns(item)[i]);
    var row = box().querySelectorAll('[data-row]')[rows.indexOf(r)], now = Board.turnables(item).filter(function (x) { return x.i === i; })[0];
    row.querySelector('[data-gex]').value = r.src;
    row.querySelector('[data-gname]').hidden = row.querySelector('[data-gsign]').hidden = r.up;
    el.querySelector('[data-gnote]').innerHTML = Frac.html(now.note);
    if (!t.hasAttribute('data-gspin')) el.querySelector('[data-gspin]').value = degOf(now);
    if (!t.hasAttribute('data-gdeg')) el.querySelector('[data-gdeg]').value = Board.num(degOf(now), 10);
  }

  /** Літеру l поставили на v — числом, повзунком чи з таблиці: усе, крім того, що під рукою (t), — нове. */
  function setLetter(l, v, t) {
    quietly(function () { engine().setParam(item, l, v); });
    showLetters(t);
  }
  function showLetters(t) {
    Board.params(item).forEach(function (p) {
      var el = box().querySelector('[data-gpar="' + p.l + '"]'), bar = el && el.querySelector('[data-gpr]'), inp = el && el.querySelector('[data-gpv]');
      if (bar && bar !== t) bar.value = String(p.v);
      if (inp && inp !== t) inp.value = Board.num(p.v, 1000);
    });
    box().querySelector('[data-gcounts]').innerHTML = countHtml();
  }
  /** Повзунок біля значення, на якому відповідь змінюється, стає рівно на нього; цілі — самі собою. */
  function caught(l, v) {
    var p = Board.params(item).filter(function (q) { return q.l === l; })[0];
    return v === Math.round(v) ? v : Params.stops(p.counts).filter(function (s) { return Math.abs(s - v) < 0.06; })[0] || v;
  }

  /** Рівняння ↔ дві функції; a лишається те саме: було прямою a = … — стало повзунком, і навпаки. */
  function halved(on) { return on ? apart(Board.graphFns(item)[0]) : together(Board.graphFns(item)); }
  /* whole — яким було рівняння й чи стояла на ньому пряма a = …: кнопка вдруге повертає саме його. */
  function apart(f) {
    var up = Board.axisLetter(item), shown = Board.levelShown(item), pv = {};
    if (shown) pv[up] = item.lev;
    return { fns: halves([f]).map(function (ex, i) { return { ex: ex, c: i ? Board.GRAPH_COLORS.filter(function (c) { return c !== f.c; })[0] : f.c }; }),
      n: 'y', pv: pv, pl: up, lev: null, auto: 1, whole: [f.ex, shown] };
  }
  function together(fns) {
    var p = led(), ex = Params.join([fns[0].ex, fns[1].ex]), was = Params.join(Params.split(item.whole[0], p.l) || []) === ex ? item.whole : [ex, true];
    return { fns: [{ ex: was[0], c: fns[0].c }], lev: was[1] ? p.v : null, auto: 1, whole: null };
  }

  /* Точка на графіку одна, її вмикають і «Точка», і «Дотична». dot — просили саме точку: тоді без дотичної вона лишається. */
  function point(patch) { return Object.assign({ pts: 1, one: 1, sec: 0, quot: 0, hlab: 0, p1: Board.dotStart(item) }, patch); }
  var CHIP_ACT = {
    dot: function (on) { return on ? point({ dot: 1 }) : { dot: 0, tan: 0, pts: 0 }; },
    tan: function (on) { return on ? point({ tan: 1 }) : { tan: 0, pts: item.dot ? 1 : 0 }; },
    integ: function (on) { return Object.assign({ integ: on ? 1 : 0 }, bounds()); },
    rn: function (on) { return Object.assign({ rn: on ? 6 : 0 }, bounds()); },
    tab: function (on) { return { tab: on ? 1 : 0, tabx: null }; },
    turn: function (on) { return on ? Board.turnStart(item) : Board.turnStop(item); },
    lev: function (on) { return { lev: on ? Board.levelStart(item) : null }; },
    two: halved
  };
  function bounds() {
    return typeof item.ia === 'number' && typeof item.ib === 'number' ? {} : { ia: 0, ib: 2 };
  }

  // кнопка → що зробити; v — значення її атрибута, t — вона сама, r — її рядок
  var ACTS = {
    'data-gcolor': function (v, t, r) {
      var cs = Board.GRAPH_COLORS;
      r.c = cs[(cs.indexOf(r.c) + 1) % cs.length];
      t.style.background = r.c;
      redraw();
    },
    'data-gsign': function (v, t) { var s = t.closest('[data-row]').querySelector('[data-gsigns]'); s.hidden = !s.hidden; },
    'data-gop': function (op, t, r) { signed(t.closest('[data-row]'), r, op); redraw(); if (item) renderTools(); },
    'data-geg': function (ex) { var inp = box().querySelector('[data-gex]'); inp.value = ex; typed(inp, true); },
    'data-glev': function (v) { levelAt(Number(v)); renderTools(); },
    'data-gpto': function (v) { setLetter(led().l, Number(v)); },
    'data-gdel': function (v, t, r) { rows.splice(rows.indexOf(r), 1); redraw(); render(); },
    'data-gkey': function (v) { insert(v); },
    'data-gchip': function (k) {
      var on = !isOn(k), patch = {};
      patch[k] = on ? 1 : 0;
      change(CHIP_ACT[k] ? CHIP_ACT[k](on) : patch);
      if (k === 'two') load(item); else renderTools();
    },
    'data-gblank': function () { change({ tab: item.tab === 2 ? 1 : 2 }); renderTools(); },
    'data-grk': function (v) { change({ rk: v }); renderTools(); },
    'data-gzoom': function (v) { quietly(function () { engine().zoomGraph(item, Number(v)); }); renderTools(); },
    'data-gfit': function () { change({ auto: 1, fns: fnsOf() }); renderTools(); },
    'data-gaxes': function () { create([]); render(); focusRow(0); },
    'data-gmore': showBlank,
    'data-gnew': function () { engine().clearSelection(); engine().render(); load(null); focusRow(0); }
  };

  function onClick(e) {
    var t = e.target.closest('button'), row = t && t.closest('[data-row]');
    if (t) Object.keys(ACTS).forEach(function (k) { if (t.hasAttribute(k)) ACTS[k](t.getAttribute(k), t, row && rows[Number(row.getAttribute('data-row'))]); });
  }

  /** Кнопка символа: у рядок, де курсор (або останній). */
  var lastInput = null;
  function insert(text) {
    var all = box().querySelectorAll('[data-gex]');
    var inp = lastInput && box().contains(lastInput) ? lastInput : all[all.length - 1];
    var a = inp.selectionStart, b = inp.selectionEnd;
    // степінь без основи — це степінь ікса
    var put = text.charAt(0) === '^' && !inp.value.slice(0, a).trim() ? 'x' + text : text;
    inp.value = inp.value.slice(0, a) + put + inp.value.slice(b);
    inp.focus();
    inp.setSelectionRange(a + put.length, a + put.length);
    typed(inp, false);
  }

  /** Число з поля: π, 3/2, 1,5 — теж числа. */
  function typedNum(t) { return numberIn(t.value); }
  function numberIn(s) { var c = Plot.compile(s + '+0x'); return c.f ? c.f(0) : NaN; }
  /** «−2; 0; 1/2» — числа через «;» чи пропуск; недописане пропускаємо, порожнє — null: підберуться самі. */
  function numbersIn(s) {
    var list = s.split(/[;\s]+/).filter(Boolean).map(numberIn).filter(isFinite);
    return list.length ? list : null;
  }

  function onInput(e) {
    var t = e.target;
    if (t.hasAttribute('data-gex')) typed(t, false);
    else if (t.hasAttribute('data-gname')) renamed(t);
    else if (t.hasAttribute('data-grn')) {
      change({ rn: Number(t.value) });
      box().querySelector('[data-grnval]').textContent = t.value;
    } else if (t.hasAttribute('data-gtabx')) change({ tabx: numbersIn(t.value) });
    else if (t.closest('[data-gpar]')) letterMoved(t, t.closest('[data-gpar]').getAttribute('data-gpar'));
    else if (isFinite(typedNum(t))) numberTyped(t, typedNum(t));
  }
  /** Повели повзунок літери l (липне до межі) чи вписали її число. */
  function letterMoved(t, l) {
    var n = t.hasAttribute('data-gpr') ? caught(l, Number(t.value)) : typedNum(t);
    if (isFinite(n)) setLetter(l, n, t);
  }
  function numberTyped(t, v) {
    if (t.closest('[data-gturn]')) return spun(t, v);
    var k = t.getAttribute('data-gnum'), p = {};
    if (k === 'lev') return levelAt(v);
    p[k] = v;
    if (k) change(p);
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); G.toggle(); return; }
    if (e.key !== 'Enter') return;
    if (e.target.hasAttribute('data-gex')) { e.preventDefault(); typed(e.target, true); }
    if (e.target.hasAttribute('data-gname')) focusRow(Number(e.target.closest('[data-row]').getAttribute('data-row')));
  }

  /** Пішли з поля назви: порожнє — це y, недописане — те, що було. */
  function onLeave(e) {
    if (!e.target.hasAttribute('data-gname')) return;
    if (!e.target.value.trim()) { e.target.value = 'y'; renamed(e.target); }
    e.target.value = rows[Number(e.target.closest('[data-row]').getAttribute('data-row'))].n;
  }

  /* ---------- Назовні ---------- */

  /** Відкрити чи закрити. Одразу — формули виділеної площини, а не виділено — тієї, що перед очима: дописувати частіше, ніж починати. */
  G.toggle = function () {
    var b = box();
    if (!b || !engine()) return;
    b.hidden = !b.hidden;
    if (b.hidden) return;
    if (!b.hasAttribute('data-wired')) {
      b.setAttribute('data-wired', '1');
      b.addEventListener('click', onClick);
      b.addEventListener('input', onInput);
      b.addEventListener('keydown', onKey);
      b.addEventListener('focusout', onLeave);
      b.addEventListener('focusin', function (e) { if (e.target.hasAttribute('data-gex')) lastInput = e.target; });
    }
    var it = selected() || engine().planeInView();
    if (it && !selected()) { engine().setTool('select'); engine().setSelection([it]); }
    load(it);
    focusRow(rows.length - 1);
  };

  /** Кнопка «Ще графік» на панелі виділеного: порожній рядок — під руку. */
  G.more = function () { if (isOpen()) showBlank(); };

  /** Крутити чи ні — кнопкою біля самого графіка. */
  G.turn = function (it) {
    engine().setGraph(it, it.turn ? Board.turnStop(it) : Board.turnStart(it));
    if (isOpen() && item) renderTools();
  };
  G.canTurn = function (it) { return Board.turnables(it).length > 0; };

  function selected() {
    var s = engine().selection;
    return s.length === 1 && s[0].t === 'f' ? s[0] : null;
  }

  /** Площина, про яку панель: виділена, а зняли виділення — та сама, поки вона є на слайді. */
  function current() {
    return selected() || engine().items().filter(function (x) { return item && x.id === item.id; })[0] || null;
  }
  function loaded(it) {
    var up = it && Board.axisLetter(it);
    return it && item && it.id === item.id && sig(Board.graphFns(it), up) === sig(fnsOf(), up);
  }

  /** Дошка змінилась чи виділили інше: панель показує те, що є (крок назад, інший графік). */
  G.sync = function () {
    if (writing || !isOpen()) return;
    var it = current();
    if (loaded(it)) { item = it; if (!box().contains(document.activeElement)) renderTools(); else if (it) showLetters(); }
    else if (it || item) load(it);
  };

  /** Кілька формул одразу — з рукопису: near — де він лежить. */
  G.fromInk = function (exs, near) { return engine().addGraph(exs, { near: near, right: inset() }); };

  window.GraphPanel = G;
})();
