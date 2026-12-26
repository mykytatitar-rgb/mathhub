/* Тренажер: «Що показати?» — рядок, як у зошиті, стає сценою для scene.html.

     Trainer.sceneFor(line, lib) → { t: 'заголовок', code: 'код сцени' }
                                 | { t, draw: {…} } — креслить рушій дошки (views-trainer.js):
                                     { rows, fit, vars } — графіки, рівняння, нерівності; fit — чиї корені мають бути у вікні;
                                       vars — літери для повзунків;
                                     { solid }, { figure }, { trig } — тіло, фігура за умовою, тригонометричне коло
                                 | { say: 'чому не показую', ask: 1 }

     Trainer.rowsAt(rows, vars) → ті самі рядки з числами замість літер.
     Trainer.pieces(line) → функція зі шматків: «x − 3: x ≥ 0; −2x − 3: x < 0» (нею ж креслить tools/trainer_fig.js).

   line — «@modul c=1, r=5» (сцена бібліотеки), «y = x² − 2x», «|x − 1| = 5», «куб»…
   lib — scenes.json: { "terezy": { t, code }, … } із tools/trainer/scenes. */
(function () {
  'use strict';

  var T = window.Trainer = window.Trainer || {};

  function ask(say) { return { say: say, ask: 1 }; }

  /* ---------- Формули ---------- */

  function kids(n) { return [n.a, n.b].filter(Boolean); }
  /** Чи всі дії у формулі — з цього переліку. */
  function only(n, ops) { return ops.indexOf(n.op) >= 0 && kids(n).every(function (k) { return only(k, ops); }); }
  /** Літери кількох виразів, кожна раз. */
  function lettersOf(list) {
    return list.reduce(function (all, E) { return all.concat(E.vars); }, []).filter(function (v, i, all) { return all.indexOf(v) === i; }).sort();
  }

  /* ---------- Сцени бібліотеки ---------- */

  /** «c=1/3, r=2/3» → { c: 0.333…, r: 0.666… }; решта, без «назва=», — у _. */
  function argsOf(s) {
    var args = {}, rest = [];
    String(s || '').split(/,\s*(?=[a-z]\w*\s*=)/i).forEach(function (part) {
      var m = /^\s*([a-z]\w*)\s*=\s*([^=;|]+)$/i.exec(part);
      if (m) args[m[1]] = value(m[2]); else if (part.trim()) rest.push(part.trim());
    });
    if (rest.length) args._ = rest.join(', ');
    return args;
  }
  function value(s) {
    var E = window.Plot.expr(s);
    return E.err || E.vars.length ? s.trim() : E.f({});
  }

  /** Вираз з однією літерою для сцени; what — для чого він: «Остання цифра». Порожньо — усе гаразд. */
  function single(s, what, sample) {
    var E = s && window.Plot.expr(s);
    if (!s || (!E.err && E.vars.length === 1)) return '';
    return what + ' — для виразу з однією літерою, наприклад ' + sample + ', а тут «' + s + '»';
  }
  function umova(s) {
    var part = s.split('|'), rows = part[0].split(';'), sample = ', наприклад «@umova a+b=5; ab=3 | a^2+b^2»';
    if (!(part[1] || '').trim()) return 'Вираз, значення якого шукаємо, пишемо після риски' + sample;
    if (rows.some(function (r) { return r.split('=').length !== 2 || /[<>≤≥]/.test(r); })) return 'Умови мають бути рівностями' + sample;
    var E = rows.join('=').split('=').concat(part[1]).map(window.Plot.expr), bad = E.filter(function (e) { return e.err; })[0], letters = lettersOf(E);
    if (bad) return 'Не розібрав умову «' + s + '»: ' + bad.err;
    return letters.length === 2 ? '' : 'Показую умови з двома літерами' + sample + ', а тут їх ' + letters.length;
  }
  /** Умова на x для відбору чисел: рівність, нерівність чи «x⋮3». */
  function vidbir(s) {
    var sample = ', наприклад «@vidbir |x|<3» чи «@vidbir x<=15; x⋮7, n=1»', bad = '';
    (s || '').split(';').forEach(function (r) {
      if (/^\s*x\s*⋮\s*\d+\s*$/.test(r)) return;
      var side = r.split(/<=|>=|!=|[=≠<>≤≥]/), E = side.map(window.Plot.expr), err = E.filter(function (e) { return e.err; })[0];
      if (side.length < 2) bad = 'Умову пишемо знаком =, <, > або ⋮' + sample;
      else if (err) bad = 'Не розібрав умову «' + r.trim() + '»: ' + err.err;
      else if (lettersOf(E).join() !== 'x') bad = 'В умові може бути лише x' + sample;
    });
    return bad;
  }
  /** Круги один в одному: до пʼяти вглиб або двоє поруч; «A&D(…)» — перекрились. */
  var KOLA = /^.(?:&.(?=\())?(?:\(.(?:\(.(?:\(.(?:\(.\))?\))?\))?\)|\(. .\))?$/;
  function pieces(s) { return s.split(/\s+/).filter(Boolean); }
  function natural(v) { return v >= 0 && v % 1 === 0; }

  /* Чого потребує сцена: перевірка параметрів → що не так; порожньо — усе гаразд. */
  var NEEDS = {
    terezy: function (o) {
      var A = Object.assign({ a: 3, b: 2, c: 1, d: 8 }, o), x = (A.d - A.b) / (A.a - A.c);
      return [A.a, A.b, A.c, A.d, x].every(natural) && x ? '' : 'На терезах — лише натуральні числа й натуральний корінь, наприклад «@terezy a=3, b=2, c=1, d=8» — це 3x + 2 = x + 8';
    },
    kolo: function (o) {
      var bad = single(o._, 'Остання цифра', '3^(n+2)·7^n');
      return bad || (o._ && !only(window.Plot.expr(o._).tree, ['num', 'x', 'v', '+', '-', '*', '^', 'neg']) ? 'Коли є ділення чи корінь, остання цифра не ходить по колу: потрібні лише +, −, · і степені' : '');
    },
    sproby: function (o) { return single(o._, 'Таблиця', 'n(n+1)(n+2)(n+3) + 1'); },
    umova: function (o) { return o._ ? umova(o._) : ''; },
    vidbir: function (o) { return vidbir(o._); },
    eiler: function (o) {
      var L = (o._ || '|').split('|');
      if (L.length !== 2) return 'Дві множини розділяємо рискою: «@eiler 1 2 3 | 2 3 4»';
      return L.some(function (s) { return pieces(s).length > 8; }) ? 'У крузі вистачить місця до восьми елементів' : '';
    },
    pary: function (o) {
      var L = (o._ || '|').split('|');
      if (L.length !== 2) return 'Хто з ким у парі: дві множини розділяємо рискою, «@pary 1 2 3 | a b c»';
      return L.some(function (s) { return pieces(s).length > 7; }) ? 'Показую до семи рядків; решту замінить «…»' : '';
    },
    kola: function (o) { return !o._ || KOLA.test(o._) ? '' : 'Круги пишемо так: «@kola A(B)», «@kola A(C B)», «@kola A&D(C(B))» — що в чому лежить'; },
    pidmnozhyny: function (o) { return pieces(o._ || '').length > 4 ? 'Підмножини показую для множин до чотирьох елементів' : ''; }
  };
  /** Решті сцен — лише числа з назвами. */
  function named(o) {
    var bad = Object.keys(o).filter(function (k) { return typeof o[k] !== 'number'; })[0];
    return bad ? 'Цій сцені потрібні числа з назвами, наприклад «@modul c=1, r=5», а тут «' + o[bad] + '»' : '';
  }

  /** Назва сцени: рядок «// v=2: Лінія б» у коді — назва для самого цього параметра. */
  function titleOf(s, args) {
    var own = /^\/\/ (\w+)=(\d+): (.+)$/gm, m;
    while ((m = own.exec(s.code))) if (args[m[1]] === +m[2]) return m[3].trim();
    return s.t;
  }

  /** Рядок «// Слова: kola bik» у коді — чим буває запис до «|» і після нього; o — параметри. Порожньо — усе гаразд. */
  function wordy(o, words) {
    var L = o._ === undefined ? [] : String(o._).split('|').map(function (s) { return s.trim(); });
    if (L.length > 2) return 'Показую щонайбільше дві множини поруч';
    var bad = L.filter(function (s) { return words.indexOf(s) < 0; })[0];
    return bad === undefined ? '' : 'Слова «' + bad + '» ця сцена не знає. Є: ' + words.join(', ');
  }

  /** Перше, що в записі part не читається: «1/(x»: Не вистачає закритої дужки; порожньо — усе ясно. */
  function unclear(part) {
    var P = window.Plot, err = P.parts(part).map(function (r) { return P.expr(r.s).err; }).filter(Boolean)[0];
    return err ? 'Не розібрав «' + part + '»: ' + err : '';
  }
  /** Частини запису: риска з пропусками обабіч ділить, а |x| — модуль. */
  function parted(s) { return s.split(/\s\|\s/); }
  /** Рядок «// Запис: 1/x + 3/(x-5) | x» у коді — зразок того, що пише людина; words — слова, які теж можна. */
  function written(o, sample, words) {
    var L = parted(o._ || ''), said = new RegExp('(^|[\\s,])(?:' + words.join('|') + ')(?=$|[\\s,])', 'g');
    if (L.length > parted(sample).length) return 'Тут забагато рисок «|»';
    var each = [].concat.apply([], L.map(function (s) { return (words.length ? s.replace(said, ';') : s).split(/;|,\s/); }));
    return each.map(function (s) { return s.trim(); }).filter(Boolean).map(unclear).filter(Boolean)[0] || '';
  }
  /** Чого бракує рядку сцени name — за її власним записом у коді, за NEEDS чи просто числа з назвами. */
  function lacking(name, code, args) {
    var words = /^\/\/ Слова: (.+)$/m.exec(code), sample = /^\/\/ Запис: (.+)$/m.exec(code), list = words ? pieces(words[1]) : [];
    if (!sample) return words ? wordy(args, list) : (NEEDS[name] || named)(args);
    var bad = written(args, sample[1], list), own = Object.assign({}, args);
    delete own._;
    return bad ? bad + '. Зразок: «@' + name + ' ' + sample[1] + '»' : named(own);
  }

  /** Сцена name з параметрами. Рядок «// = інша параметри» в коді — та сама сцена, що й інша. */
  function fromLibrary(lib, name, args) {
    var twin = /^\s*\/\/ = (\S+) *(.*)$/m.exec(lib[name].code), bad = lacking(name, lib[name].code, args);
    if (bad) return ask(bad);
    var code = twin ? lib[twin[1]].code : lib[name].code;
    return { t: titleOf(lib[name], args), code: 'var ARGS = ' + JSON.stringify(Object.assign(twin ? argsOf(twin[2]) : {}, args)) + ';\n' + code };
  }

  /** Сцена, яку назвали: «@modul c=1», «terezy», «Терези»; рядок не про неї — null. */
  function byName(line, lib) {
    var m = /^\s*@\s*([\w-]+)\s*(.*)$/.exec(line), said = line.trim().toLowerCase();
    if (m) return lib[m[1]] ? fromLibrary(lib, m[1], argsOf(m[2])) : ask('Сцени «' + m[1] + '» немає. Є, наприклад, «@terezy» чи «@modul c=1, r=5»');
    var name = said.length > 3 && Object.keys(lib).filter(function (k) { return k === said || lib[k].t.toLowerCase().indexOf(said) >= 0; })[0];
    return name ? fromLibrary(lib, name, {}) : null;
  }

  /* ---------- Функція зі шматків ----------
     «x − 3: x ≥ 0; −2x − 3: x < 0» — формула, двокрапка (чи «якщо»), де вона діє. Де — нерівність з x, «x = 1», «x ≠ 1», «1..9»
     або слово: цілі, нецілі, парні, непарні, натуральні. Після «|» — вікно: «| −5..7, −2..16». */

  var ENDLESS = null, FAR = 40;                      // стільки цілих в обидва боки — більше у вікно не влізе
  var WHERE = [
    [/^x\s*=\s*(\S+)$/, function (m) { return { only: value(m[1]) }; }],
    [/^x\s*(?:≠|!=)\s*(\S+)$/, function (m) { return { lo: ENDLESS, hi: ENDLESS, not: value(m[1]) }; }],
    [/^x\s*(<=?|≤|>=?|≥)\s*(\S+)$/, function (m) {
      var v = value(m[2]), shut = m[1].length > 1 || /[≤≥]/.test(m[1]);
      return /[<≤]/.test(m[1]) ? { lo: ENDLESS, hi: v, hs: shut } : { lo: v, hi: ENDLESS, ls: shut };
    }],
    [/^(\S+)\s*(<=?|≤)\s*x\s*(<=?|≤)\s*(\S+)$/, function (m) { return { lo: value(m[1]), hi: value(m[4]), ls: m[2] !== '<', hs: m[3] !== '<' }; }],
    [/^(-?\d+)\s*\.\.\s*(-?\d+)$/, function (m) { return { from: +m[1], to: +m[2], by: 1 }; }],
    [/^натуральні$/, function () { return { from: 1, to: FAR, by: 1 }; }],
    [/^цілі$/, function () { return { from: -FAR, to: FAR, by: 1 }; }],
    [/^парні$/, function () { return { from: 2, to: FAR, by: 2 }; }],
    [/^непарні$/, function () { return { from: 1, to: FAR, by: 2 }; }],
    [/^нецілі$/, function () { return { lo: ENDLESS, hi: ENDLESS, but: 1 }; }]
  ];
  function numeric(o) { return ['lo', 'hi', 'not', 'only'].every(function (k) { return o[k] == null || typeof o[k] === 'number'; }); }
  /** Де діє шматок; null — не схоже на умову. */
  function where(s) {
    s = s.trim().replace(/[−–]/g, '-');
    for (var i = 0; i < WHERE.length; i++) { var m = WHERE[i][0].exec(s); if (m) { var o = WHERE[i][1](m); return numeric(o) ? o : null; } }
    return null;
  }
  function whole(v) { return Math.abs(v - Math.round(v)) < 1e-9; }
  /** Окремі точки, а не лінія. */
  function lone(p) { return p.by != null || p.only != null; }
  function past(lo, closed, x) { return lo === ENDLESS || x > lo || (!!closed && x === lo); }
  function short(hi, closed, x) { return hi === ENDLESS || x < hi || (!!closed && x === hi); }
  /** Чи діє шматок саме при x. */
  function holds(p, x) {
    if (p.only != null) return x === p.only;
    if (p.by) return x >= p.from && x <= p.to && whole((x - p.from) / p.by);
    return past(p.lo, p.ls, x) && short(p.hi, p.hs, x) && x !== p.not && !(p.but && whole(x));
  }
  /** Чи підходить графік шматка впритул до точки (x, y). */
  function reaches(p, x, y) {
    return !lone(p) && past(p.lo, true, x) && short(p.hi, true, x) && Math.abs(p.at(x) - y) < 1e-9;
  }
  /** Кружечки: де графік починається, уривається чи має дірку. o — порожній. Гладке місце кружечка не має. */
  function dotsOf(L) {
    var out = [];
    function put(p, x, open) {
      var y = p.at(x), taken = L.some(function (q) { return holds(q, x) && Math.abs(q.at(x) - y) < 1e-9; });
      if (open && taken) return;
      if (!open && !lone(p) && L.some(function (q) { return q !== p && reaches(q, x, y); })) return;
      if (!out.some(function (d) { return d.x === x && d.y === y; })) out.push({ x: x, y: y, o: open ? 1 : 0 });
    }
    L.forEach(function (p) {
      if (p.only != null) put(p, p.only, false);
      for (var x = p.by ? p.from : FAR + 1; x <= Math.min(FAR, p.to); x += p.by) put(p, x, false);
      if (typeof p.lo === 'number') put(p, p.lo, !p.ls);
      if (typeof p.hi === 'number') put(p, p.hi, !p.hs);
      if (typeof p.not === 'number') put(p, p.not, true);
      for (var k = -FAR; p.but && k <= FAR; k++) put(p, k, true);
    });
    return out;
  }
  function span(s) { var m = /^\s*(\S+)\s*\.\.\s*(\S+)\s*$/.exec(s || ''); return m && [value(m[1]), value(m[2])]; }

  /** → { list: [шматок: f — формула, at — вона ж функцією, де діє, t — умова], dots, x, y — вікно, holds(шматок, x) }; не про шматки — null; помилка — { err }. */
  T.pieces = function (line) {
    var side = line.replace(/,?\s*якщо\s+/g, ': ').split('|'), size = /\.\./.test(side[side.length - 1]) && !/:/.test(side[side.length - 1]) ? side.pop().split(',') : [];
    var parts = side.join('|').replace(/^\s*(?:y|f\(x\))\s*=\s*/, '').split(';').map(function (s) { var i = s.lastIndexOf(':'); return i < 0 ? [s] : [s.slice(0, i), s.slice(i + 1)]; });
    if (!parts.some(function (p) { return p[1] && where(p[1]); })) return null;
    var bad = '', L = parts.map(function (p) {
      var o = p[1] && where(p[1]), E = window.Plot.expr(p[0]);
      if (!o) bad = bad || 'після формули «' + p[0].trim() + '» має бути двокрапка й умова: «x ≥ 0», «x = 1», «цілі»';
      else if (E.err || E.vars.some(function (v) { return v !== 'x'; })) bad = bad || 'формула «' + p[0].trim() + '»: ' + (E.err || 'тут може бути лише x');
      return Object.assign({ f: E.err ? '' : window.Plot.show(E.tree), src: p[0].trim(), at: function (x) { return E.f({ x: x }); }, t: (p[1] || '').trim() }, o);
    });
    return bad ? { err: bad } : { list: L, dots: dotsOf(L), x: span(size[0]) || [-6, 6], y: span(size[1]) || [-5, 7], holds: holds };
  };

  /** Сцена зі шматків; рядок не про них — null. */
  function byPieces(line, lib) {
    var P = lib.shmatky && T.pieces(line.replace(/^\s*@\s*shmatky\s+/, ''));
    if (!P) return null;
    if (P.err) return ask('Не розібрав «' + line + '»: ' + P.err);
    return { t: lib.shmatky.t, code: 'var ARGS = ' + JSON.stringify(P) + ';\n' + lib.shmatky.code };
  }

  /* ---------- Креслення рушієм дошки ---------- */

  var SOLIDS = [[/зрізан\S* пірамід/, 'frust4'], [/шести\S* призм|призм\S* шести/, 'prism6'], [/призм/, 'prism3'], [/шести\S* пірамід/, 'pyr6'],
    [/трикут\S* пірамід|тетраедр/, 'pyr3'], [/пірамід/, 'pyr4'], [/паралелепіпед/, 'box'], [/^куб(?![а-яіїєґ])/, 'cube'], [/циліндр/, 'cyl'], [/конус/, 'cone'], [/^(куля|сфера)/, 'sphere']];

  function solid(said) {
    var k = SOLIDS.filter(function (s) { return s[0].test(said); })[0];
    return k && { solid: k[1] };
  }
  function figure(line) { return window.Figures && !window.Figures.parse(line).err ? { figure: line } : null; }
  function trig(said) { return /тригонометричн\S* кол|одиничн\S* кол|кол\S* (sin|cos|tg|синус|косинус|тангенс)/.test(said) ? { trig: 1 } : null; }

  function has(L, v) { return L.indexOf(v) >= 0; }
  /** Немає ні x, ні y — віссю стає перша літера: n(n + 1) — теж графік. */
  function axis(L) { return !L.length || has(L, 'x') || has(L, 'y') ? 'x' : L[0]; }
  function write(E, one) {
    var env = {};
    env[one] = { op: 'x' };
    return window.Plot.show(one === 'x' ? E.tree : window.Relation.put(E.tree, env));
  }

  /** Умова лише з x: рівняння — дві сторони двома графіками (fit — саме воно), нерівність — ще й де вона виконується. */
  function sides(text, whole, equal) {
    return { rows: text.filter(function (t) { return t !== '0'; }).concat(equal ? [] : whole), fit: equal ? [whole] : [] };
  }

  /** Рядок → що креслити (поруч із y «x = −5» — вертикальна пряма, а не дві сторони): { rows: [текст], fit: [текст], vars: [літери] }; помилка — { err }. */
  function rowsOf(line, _, lines) {
    var name = window.Plot.split(line), P = window.Plot.parts(name.n && name.op === '=' ? name.ex : line);
    var E = P.map(function (p) { return window.Plot.expr(p.s); }), bad = E.filter(function (e) { return e.err; })[0];
    if (bad) return { err: bad.err };
    var L = lettersOf(E), one = axis(L);
    if (!L.length && P.length > 1) return { err: 'немає літери' };
    var text = E.map(function (e) { return write(e, one); });
    var whole = text.map(function (t, i) { return (P[i].op ? ' ' + window.Plot.sign(P[i].op) + ' ' : '') + t; }).join('');
    var D = P.length === 2 && !/y/.test(lines.join()) ? sides(text, whole, P[1].op === '=') : { rows: [whole], fit: [] };
    D.vars = L.filter(function (v) { return !has(['x', 'y', one], v); });
    return D;
  }

  function plane(line) {
    var all = line.split(/\s*(?:;|\n)\s*/).filter(Boolean).map(rowsOf), bad = all.filter(function (r) { return r.err; })[0];
    if (bad) return bad;
    function every(k) { return all.reduce(function (out, r) { return out.concat(r[k]); }, []).filter(function (v, i, list) { return list.indexOf(v) === i; }); }
    return { rows: every('rows'), fit: every('fit'), vars: every('vars') };
  }

  /** Чи схоже це на формулу: слів кирилицею в ній немає. */
  function words(line) { return /[а-яіїєґ]{3}/i.test(line); }

  function drawn(line) {
    var said = line.trim().toLowerCase(), D = solid(said) || trig(said) || figure(line) || (words(line) ? null : plane(line));
    if (!D) return ask('Не знаю, як показати «' + line + '». Спробуйте формулу «y = ax² + bx», нерівність «|x − 1| < 5», фігуру «трикутник 3 4 5» чи тіло «конус»');
    return D.err ? ask('Не розібрав «' + line + '»: ' + D.err) : { t: line.trim(), draw: D };
  }

  T.rowsAt = function (rows, vars) {
    return rows.map(function (row) {
      return window.Plot.parts(row).map(function (p) {
        return (p.op ? ' ' + window.Plot.sign(p.op) + ' ' : '') + window.Plot.show(window.Relation.put(window.Plot.expr(p.s).tree, vars));
      }).join('');
    });
  };

  /* ---------- Назовні ---------- */

  T.sceneFor = function (line, lib) {
    if (!line.trim()) return ask('Напишіть, що показати: «y = x²», «трикутник 3 4 5», «конус»');
    return byPieces(line, lib) || byName(line, lib) || drawn(line);
  };
})();
