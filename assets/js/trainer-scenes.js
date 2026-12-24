/* Тренажер: «Що показати?» — рядок, як у зошиті, стає сценою для scene.html.

     Trainer.sceneFor(line, lib) → { t: 'заголовок', code: 'код сцени' }
                                 | { say: 'чому не показую', ask: 1 }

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
    umova: function (o) { return o._ ? umova(o._) : ''; }
  };
  /** Решті сцен — лише числа з назвами. */
  function named(o) {
    var bad = Object.keys(o).filter(function (k) { return typeof o[k] !== 'number'; })[0];
    return bad ? 'Цій сцені потрібні числа з назвами, наприклад «@modul c=1, r=5», а тут «' + o[bad] + '»' : '';
  }

  /** Сцена name з параметрами. Рядок «// = інша параметри» в коді — та сама сцена, що й інша. */
  function fromLibrary(lib, name, args) {
    var twin = /^\s*\/\/ = (\S+) *(.*)$/m.exec(lib[name].code), bad = (NEEDS[name] || named)(args);
    if (bad) return ask(bad);
    var code = twin ? lib[twin[1]].code : lib[name].code;
    return { t: lib[name].t, code: 'var ARGS = ' + JSON.stringify(Object.assign(twin ? argsOf(twin[2]) : {}, args)) + ';\n' + code };
  }

  /** Сцена, яку назвали: «@modul c=1», «terezy», «Терези»; рядок не про неї — null. */
  function byName(line, lib) {
    var m = /^\s*@\s*([\w-]+)\s*(.*)$/.exec(line), said = line.trim().toLowerCase();
    if (m) return lib[m[1]] ? fromLibrary(lib, m[1], argsOf(m[2])) : ask('Сцени «' + m[1] + '» немає. Є, наприклад, «@terezy» чи «@modul c=1, r=5»');
    var name = said.length > 3 && Object.keys(lib).filter(function (k) { return k === said || lib[k].t.toLowerCase().indexOf(said) >= 0; })[0];
    return name ? fromLibrary(lib, name, {}) : null;
  }

  /* ---------- Назовні ---------- */

  T.sceneFor = function (line, lib) {
    return byName(line, lib) || ask('Не розібрав «' + line + '»');
  };
})();
