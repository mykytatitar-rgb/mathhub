/* Тренажер за підручниками («Моє»): полиця книжок → книжка → пункт → задача.

   Зміст лежить поза кодом — файли trainer/*.json у банку (BankSeal). Правила
   (чи та сама відповідь, коли повторити) — у trainer.js, прогрес — у store.js
   (S.trainer…). Тут лише сторінки. Файл довантажується, коли відкрили «Моє»
   чи сам тренажер: App.need('trainer') в app.js.

   Адреси: #/trainer/a8 — книжка; …/a8/1 — теорія пункту, …/a8/1/examples,
   tasks, check — решта вкладок; …/a8/1/1.12 — задача; #/trainer/due —
   повторення.

   Набране в полях, відкриті кроки й сцена живуть тут, а не в розмітці:
   сторінку будь-якої миті може перемалювати зміна з іншого пристрою. */
(function () {
  'use strict';

  window.V = window.V || {};
  var V = window.V, ROUND = 10;

  /* page — де ми (див. parse); sheets — набране й відкрите в задачах; run — черга повторення й «Перевір себе»;
     scene — що показує сцена; asked, said — набране в «Що показати?» і чому не вийшло; picking — книжка й сторінка,
     для яких вибирають PDF; hand — номер задачі, якої торкались останньою; seen — сторінка, яку вже показано;
     back — де був фокус перед перемальовуванням. */
  var page = { at: null }, sheets = {}, run = { due: null, skip: [], check: {} };
  var scene = null, asked = '', said = '', picking = '', hand = '', seen = null, back = null;

  function $(sel) { return document.querySelector(sel); }
  function find(list, key, v) { return list.filter(function (x) { return x[key] === v; })[0] || null; }

  /* ============================================================
     Зміст: файли банку, прочитані за цей вхід
     ============================================================ */

  var files = {};                      // 'a8/1' → { data } | { wait } | { err }

  function have(name) { return (files[name] || {}).data || null; }
  function lost(name) { return !!(files[name] || {}).err; }
  function pending(name) { return !have(name) && !lost(name); }

  /* Невдача памʼятається, доки людина не попросить ще раз чи не піде звідси:
     інакше кожне перемальовування саме просило б файл, по колу. */
  function load(name) {
    var f = files[name] = files[name] || {};
    f.wait = f.wait || BankSeal.json('trainer/' + name + '.json').then(function (d) { f.data = d; }, function () { f.err = 1; });
    return f.wait;
  }
  function forgive() { Object.keys(files).forEach(function (k) { if (lost(k)) delete files[k]; }); }

  /** Чого бракує — довантажити й намалювати ще раз, якщо людина досі тут. */
  function bring(names, draw) {
    var at = location.hash, need = names.filter(pending);
    if (need.length) Promise.all(need.map(load)).then(function () { if (location.hash === at) draw(); });
  }

  function books() { return (have('index') || { books: [] }).books; }
  function book(id) { return find(books(), 'id', id); }
  function points(b) { return b.sec.reduce(function (out, s) { return out.concat(s.p); }, []); }

  /** 'a8.1' → { id, b: книжка, p: пункт, file: файл з умовами }; немає такого — null. */
  function place(id) {
    var at = id.indexOf('.'), b = book(id.slice(0, at)), p = b && find(points(b), 'n', id.slice(at + 1));
    return p ? { id: id, b: b, p: p, file: p.k ? b.id + '/' + p.n : '' } : null;
  }

  /** Чи є така задача в книжці: номер могли виправити, коли позначка вже стояла. Файлу ще не читали — віримо позначці. */
  function real(id, n) { var file = place(id).file, P = have(file); return !!file && (!P || !!find(P.ts, 'n', n)); }

  function bookName(b) { return b.t + ' ' + b.c; }
  function pages(p) { return 'с. ' + p.pg[0] + (p.pg[1] > p.pg[0] ? '–' + p.pg[1] : ''); }
  function url(W, n) { return '#/trainer/' + W.b.id + '/' + W.p.n + (n ? '/' + n : ''); }

  /* ============================================================
     Прогрес
     ============================================================ */

  function today() { return U.ymd(new Date()); }
  function dayWord(d) { var at = U.addDays('2026-01-01', d); return U.daysBetween(new Date(), at) === 1 ? 'завтра' : U.fmtDateLong(at); }
  function rec(id) { return S.trainerRec(id) || {}; }
  function marks(id) { return rec(id).t || {}; }
  function howOf(t, n) { return t[n] ? t[n][0] : ''; }

  /** Скільки пункту пройдено, 0…1: задача рахується, коли вийшла, хай і з підказкою; де умов ще немає — коли прочитано сторінки книжки. */
  function part(p, r) {
    if (!p.k) return r && r.th ? 1 : 0;
    var s = Trainer.stat(r);
    return Math.min(1, (s.ok + s.hint) / p.k);
  }
  function progress(b) {
    var recs = S.trainerRecs(), all = points(b).map(function (p) { return part(p, recs[b.id + '.' + p.n]); });
    return { all: all.length, done: all.filter(function (x) { return x === 1; }).length, share: all.reduce(function (s, x) { return s + x; }, 0) / all.length };
  }

  /** Де працювали востаннє: { W, n: перша задача, якої ще не брали }. Усі взято — наступний непройдений пункт, по колу; пройдено все — end. */
  function resume(id) {
    var recs = S.trainerRecs(), last = Object.keys(recs).map(function (k) { return recs[k]; }).filter(function (r) {
      return r.at && place(r.id) && (!id || r.id.indexOf(id + '.') === 0);
    }).sort(function (a, b) { return a.at < b.at ? 1 : -1; })[0];
    if (!last) return null;
    var W = place(last.id), P = have(W.file), n = P ? Trainer.next(P, last) : '';       // файл ще їде — номера не знаємо
    if (W.p.k ? n !== null : !last.th) return { W: W, n: n };
    var list = points(W.b), i = list.indexOf(W.p) + 1;
    var p = list.slice(i).concat(list.slice(0, i)).filter(function (x) { return part(x, recs[W.b.id + '.' + x.n]) < 1; })[0];
    return p ? { W: place(W.b.id + '.' + p.n), n: '' } : { W: W, end: 1 };
  }

  /** З чого почати: з пункту, до якого вже є пояснення; немає такого — з першого. */
  function begin(id) {
    var all = books().filter(function (b) { return !id || b.id === id; }).reduce(function (out, b) {
      return out.concat(points(b).map(function (p) { return place(b.id + '.' + p.n); }));
    }, []);
    return { W: all.filter(function (W) { return W.p.full; })[0] || all[0], n: '', fresh: 1 };
  }

  function goTo(G) { return G.end ? '#/trainer/' + G.W.b.id : url(G.W, G.n); }
  function goName(G) { return G.end ? '' : G.n || 'тема ' + G.W.p.n; }

  function keyOf(x) { return x.id + '|' + x.n; }

  /** Черга повторення: упереміш по книжках (та, з якої щойно була задача, — пізніше), у кожній — найдавніше перше; пропущені — в кінці. */
  function queue() {
    var turn = {};
    function late(x) { return run.skip.indexOf(keyOf(x)); }
    return Trainer.due(S.trainerRecs(), today()).filter(function (x) { return place(x.id) && real(x.id, x.n); }).map(function (x, k) {
      var b = x.id.split('.')[0];
      turn[b] = (turn[b] || (b === run.last ? 1 : 0)) + 1;
      return { x: x, turn: turn[b], k: k };
    }).sort(function (a, b) { return late(a.x) - late(b.x) || a.turn - b.turn || a.k - b.k; }).map(function (r) { return r.x; });
  }

  /* ============================================================
     Набір тексту
     ============================================================ */

  /* Проміжки довкола знаків у TeX ставить сам набірник, а MathFmt показує записане як є: «a-3=0» злипалось би.
     PIECE — шматки формули; показник чи індекс — одним шматком, у ньому проміжків не ставлять. */
  var PIECE = /\\(?:text|mathrm|textrm|mbox|operatorname|begin|end)\{[^{}]*\}|\\(?:left|right)\s*(?:\\[a-z]+|.)|\\[a-zA-Z]+|\\.|[\^_]\s*(?:\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|.)|<=|>=|!=|=>|->|\s+|./g;
  var RELATION = /^(?:<=|>=|!=|=>|->|[=<>≤≥≠≈:]|\\(?:neq?|leq?|geq?|approx|equiv|in|notin|subset|supset|mid|to|Rightarrow|Leftrightarrow|vdots))$/;
  var SIGN = /^(?:[-+−±·]|\\(?:cdot|pm|mp|times|div|cap|cup|setminus))$/;
  var AHEAD = /^(?:[([{,;\/&|]|\\\{|\\(?:begin|left).*|\\[ ,;:!\\]|\\q?quad)$/;                 // значення ще попереду: мінус далі — знак числа, а не дія

  /** Формула з повітрям: дія й рівність — із проміжками, знак числа — впритул, мінус — мінусом, а не дефісом. */
  function airy(tex) {
    var out = '', value = false, bars = 0;                 // value — щойно скінчилось число, літера чи дужка; bars — відкриті «|»
    function put(s, v) { out += s; value = v; }
    function sign(p) {
      var s = p.replace('-', '−'), apart = value || RELATION.test(p);
      if (apart) out = out.replace(/\s+$/, '');
      put(apart ? ' ' + s + ' ' : s + (s.length > 1 ? '{}' : ''), false);                    // {} — щоб команда не зрослась із літерою
    }
    function bar(p) { var close = value && bars > 0; bars += close ? -1 : 1; put(p, close); }
    tex.match(PIECE).forEach(function (p) {
      if (/^\s/.test(p)) out += /(?:\s|[−+±]|\{\})$/.test(out) ? '' : ' ';
      else if (RELATION.test(p) || SIGN.test(p)) sign(p);
      else if (p === '|') bar(p);
      else put(/^[\^_]/.test(p) ? p.replace(/-/g, '−') : p, !AHEAD.test(p));
    });
    return out.trim();
  }
  function tidy(s) { return String(s).replace(/\$([^$]+)\$/g, function (_, f) { return '$' + airy(f) + '$'; }); }

  function text(s) { return MathFmt.text(tidy(s)); }

  /* MathFmt не знає жирного: ріжемо по ** ще до набору, формули лишаються цілі. */
  function bold(s) {
    return String(s).split('**').map(function (x, i) { var h = x.trim() ? text(x) : x; return i % 2 ? '<b>' + h + '</b>' : h; }).join('');
  }

  var BLOCK = {
    p: function (rows) { return '<p>' + rows.map(bold).join('<br>') + '</p>'; },
    '>': function (rows) { return '<div class="tr-rule">' + rows.map(function (r) { return '<p>' + bold(r) + '</p>'; }).join('') + '</div>'; },
    '-': function (rows) { return '<ul>' + rows.map(function (r) { return '<li>' + bold(r) + '</li>'; }).join('') + '</ul>'; }
  };

  /** Картка теорії: порожній рядок — новий абзац, «> » — правило в рамці, «- » — перелік. */
  function rich(body) {
    var blocks = [];
    String(body).split('\n').forEach(function (line) {
      var m = /^([>-]) +(.*)$/.exec(line), kind = m ? m[1] : line.trim() ? 'p' : '', last = blocks[blocks.length - 1];
      if (last && last.kind === kind) last.rows.push(m ? m[2] : line);
      else blocks.push({ kind: kind, rows: [m ? m[2] : line] });
    });
    return blocks.map(function (b) { return b.kind ? BLOCK[b.kind](b.rows) : ''; }).join('');
  }

  /* ---------- Аркуш: короткі рядки, гілки, рамка (запис — у tools/trainer_build.js) ---------- */

  function lineHtml(s) {
    var end = /^= /.test(s), h = bold(s.replace(/^= /, ''));
    return '<div class="tr-ln">' + (end ? '<span class="tr-box">' + h + '</span>' : h) + '</div>';
  }
  /** Стрілка до гілки: перша — ліворуч униз, остання — праворуч униз, між ними — прямо. */
  function arrow(k, n) {
    var to = k === 0 && n > 1 ? 'M30 3Q22 14 9 24M10 14L8 25L19 22' : k && k === n - 1 ? 'M10 3Q18 14 31 24M30 14L32 25L21 22' : 'M20 3V25M14 18L20 26L26 18';
    return '<svg class="tr-way__a" width="40" height="29" viewBox="0 0 40 29" aria-hidden="true"><path d="' + to + '"/></svg>';
  }
  function rowHtml(row) {
    if (row.r) return '<div class="tr-ln"><span class="tr-box tr-box--key">' + bold(row.r) + '</span></div>';
    if (!row.f) return lineHtml(row);
    return '<div class="tr-fork">' + row.f.map(function (way, k) {
      return '<div class="tr-way">' + arrow(k, row.f.length) + '<div class="tr-way__c">' + bold(way[0]) + '</div>' + way.slice(1).map(lineHtml).join('') + '</div>';
    }).join('') + '</div>';
  }

  /** «1 1/2» для Plot — одинадцять других: мішане число дописуємо плюсом. */
  function mixed(s) { return s.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, '($1+$2/$3)'); }
  /** Клавіші «±» немає — пишуть «+-» чи «+/-». Лише на початку числа: усередині виразу це плюс і мінус. */
  function both(s) { return s.replace(/(^|[;,=]|\s(?:або|і|й|та)\s)(\s*)\+\s*\/?\s*[-−–]\s*/g, '$1$2±'); }

  /** Набране — набраним, щоб видно було, як його зрозуміли. Перелік — частинами: Plot читає лише один вираз. */
  function echo(typed) {
    typed = both(typed).replace(/(\/\s*\d+),(?=\S)/g, '$1, ');                              // 1/7,2/7 — два дроби: у знаменнику коми не буває
    if (!/[\/^*()√±]|sqrt/.test(typed)) return '';
    return typed.split(/(;|,\s|[=<>≤≥{}]|\s(?:або|і|й|та)\s)/).map(function (s, i) {
      if (i % 2) return /[{}]/.test(s) ? s : /[;,]/.test(s) ? s.trim() + ' ' : ' ' + U.esc(s.trim()) + ' ';
      var e = mixed(s) === s ? Plot.expr(Plot.plainTex(s)) : {};
      return e.f ? text('$' + Plot.show(e.tree) + '$') : Frac.html(s.trim());
    }).join('');
  }

  function level(l) { return '<span class="tr-lvl" title="Рівень ' + l + ' з 4">' + [1, 2, 3, 4].map(function (i) { return i > l ? '<i></i>' : '<i class="is-on"></i>'; }).join('') + '</span>'; }
  function bar(share) { return '<span class="bar tr-bar"><span class="bar__fill" style="width:' + Math.round(100 * share) + '%"></span></span>'; }

  /** Кнопка; icon — значок перед написом, after — після нього; on — це вмикач, і він увімкнений чи ні.
      data-tr-k — за ним фокус повертається на неї після перемальовування. */
  function btn(act, arg, label, o) {
    o = o || {};
    var sign = o.on ? 'check' : o.icon;
    return '<button class="btn ' + (o.cls || 'btn--ghost') + '" data-act="' + act + '" data-arg="' + U.esc(arg) + '" data-tr-k="' + U.esc(act + arg) + '"' +
      (o.title ? ' title="' + U.esc(o.title) + '"' : '') + (o.on == null ? '' : ' aria-pressed="' + !!o.on + '"') + '>' + (sign ? icon(sign, 16) : '') + U.esc(label) + (o.after ? icon(o.after, 16) : '') + '</button>';
  }
  /** Кнопка-значок: підпис — голосом і при наведенні. */
  function iconBtn(act, arg, name, label) {
    return '<button class="icon-btn" data-act="' + act + '" data-arg="' + U.esc(arg) + '" title="' + U.esc(label) + '" aria-label="' + U.esc(label) + '">' + icon(name, 17) + '</button>';
  }

  /* ============================================================
     Відкрите зараз
     ============================================================ */

  var TABS = [['', 'Теорія'], ['examples', 'Приклади'], ['tasks', 'Задачі'], ['check', 'Перевір себе']];

  function parse(route) {
    var p = route.parts, tab = p[3] || '', inside = find(TABS, 0, tab) ? 'point' : 'task';
    var kind = !p[1] ? 'home' : p[1] === 'due' ? 'due' : !p[2] ? 'book' : inside;
    return { at: route.path, kind: kind, book: p[1], id: p[1] + '.' + p[2], tab: tab, q: route.query };
  }

  /** Вкладка пункту. У неписаному немає ні теорії, ні прикладів — він починається із задач. */
  function tab(W) { return W.p.full || /tasks|check/.test(page.tab) ? page.tab : 'tasks'; }

  /** Пункт, про який ця сторінка; у повторенні — той, із якого задача. */
  function here() { var D = page.kind === 'due' ? dueNow() : page; return D && place(D.id); }

  /**
   * Задача чи приклад на сторінці: { W, id, task, st, ex: приклад, round: «Перевір себе», again: повторення —
   * номер задачі, чия черга настала }. Стан (st) — на день: завтра та сама адреса починає з чистого аркуша.
   */
  function question(W, task, o) {
    var Q = Object.assign({ W: W, id: W.id, task: task }, o), k = [page.at, W.id, task.n, today()].join('|'), t = marks(W.id), was = {};
    was[task.n] = t[task.n];
    if (Q.again) was[Q.again] = t[Q.again];
    // was — позначки, з якими задачу відкрили; on — пункт під рукою; help — дивились підказку чи крок; own — позначку поставила людина
    Q.st = sheets[k] = sheets[k] || { was: was, on: 0, help: 0, own: 0, how: '', i: task.i.map(function () { return { t: '', v: null, h: 0, s: 0, a: 0 }; }) };
    return Q;
  }

  var QUESTIONS = {
    task: function (W, P) { var t = find(P.ts, 'n', page.tab); return t ? [question(W, t)] : []; },
    point: function (W, P) {
      if (tab(W) === 'examples') return P.ex.map(function (e) { return question(W, e, { ex: 1 }); });
      var n = tab(W) === 'check' && roundNow(W);
      return n ? [question(W, find(P.ts, 'n', n), { round: 1 })] : [];
    },
    due: function (W, P) { var D = dueNow(); return [question(W, find(P.ts, 'n', D.show), { again: D.n })]; }
  };

  /** Задачі на сторінці; файл ще їде чи сторінка не про задачі — порожньо. */
  function questions() {
    var W = QUESTIONS[page.kind] && have('index') ? here() : null, P = W && have(W.file);
    return P ? QUESTIONS[page.kind](W, P) : [];
  }

  /** '1.12:0' → { Q, k, it, x } — пункт задачі, якому належить кнопка чи поле. */
  function itemOf(arg) {
    var p = arg.split(':'), Q = questions().filter(function (q) { return q.task.n === p[0]; })[0], k = Number(p[1]);
    return { Q: Q, k: k, it: Q.task.i[k], x: Q.st.i[k] };
  }
  function byNumber(n) { return itemOf(n + ':0').Q; }

  /* ---------- Повторення ---------- */

  /** Задача, що перед очима: лишається й після відповіді, доки не скажуть «Далі». Замість тієї, чия черга, — схожа, якщо її ще не брали. */
  function dueNow() {
    if (run.due && run.due.day === today()) return run.due;
    var x = queue()[0], P = x && have(place(x.id).file);
    if (!P) return x;                                       // файл пункту ще їде
    var twin = Trainer.twin(P, x.n);
    run.due = { id: x.id, n: x.n, day: today(), show: twin && !marks(x.id)[twin] ? twin : x.n };
    return run.due;
  }

  /* ---------- «Перевір себе» ---------- */

  /** count штук рівномірно з усього переліку. */
  function spread(list, count) {
    if (list.length <= count) return list;
    return Array.from({ length: count }, function (_, i) { return list[Math.floor((i + 0.5) * list.length / count)]; });
  }

  /** Десять задач: спершу схожі на ті, що не вийшли чи були з підказкою, далі — яких ще не брали; бракує — із розвʼязаних. Рівні зростають. */
  function pickRound(P, t) {
    var first = [], order = P.ts.slice().sort(function (a, b) { return a.l - b.l || P.ts.indexOf(a) - P.ts.indexOf(b); }).map(function (x) { return x.n; });
    function rest(how) { return order.filter(function (n) { return howOf(t, n) === how && first.indexOf(n) < 0; }); }
    order.filter(function (n) { return /hint|no/.test(howOf(t, n)); }).forEach(function (n) {
      var twin = Trainer.twin(P, n), pick = twin && howOf(t, twin) !== 'ok' ? twin : n;
      if (first.indexOf(pick) < 0) first.push(pick);
    });
    first = first.slice(0, ROUND);
    var more = spread(rest(''), ROUND - first.length);
    more = more.concat(spread(rest('ok'), ROUND - first.length - more.length));
    return first.concat(order.filter(function (n) { return more.indexOf(n) >= 0; }));
  }

  function round(W) { return (rec(W.id).x || []).filter(function (r) { return real(W.id, r[0]); }); }

  /** Наступна без відповіді — по колу від n: пропущена ще повернеться. */
  function after(W, n) {
    var x = round(W), at = x.map(function (r) { return r[0]; }).indexOf(n) + 1;
    return (x.slice(at).concat(x.slice(0, at)).filter(function (r) { return !r[1]; })[0] || [''])[0];
  }
  /** Задача перевірки перед очима: як і в повторенні, лишається, доки не скажуть «Далі»; набір почали наново деінде — перша з нового. */
  function roundNow(W) {
    if (!find(round(W), 0, run.check[W.id])) run.check[W.id] = after(W, '');
    return run.check[W.id];
  }

  /* ============================================================
     Задача: умова, пункти, підказка, кроки, позначка
     ============================================================ */

  /** Що відкривається по одному: рядки аркуша, а де їх ще не написано — кроки словами. */
  function steps(it) { return it.z || it.s || []; }
  /** Відповідь уже стоїть у гілках — окремим рядком її не повторюємо. */
  function boxed(it) { return steps(it).some(function (row) { return row.f && row.f.some(function (way) { return way.some(function (s) { return /^= /.test(s); }); }); }); }
  /** Скільки ще можна відкрити: кроки, а за ними — відповідь. */
  function hidden(it, x) { return steps(it).length - x.s + (it.a && !x.a ? 1 : 0); }
  /** Кнопка довшого пояснення, у рядку аркуша; відкрите — під нею. */
  function moreHtml(arg, on, html) { return '<div class="tr-more">' + btn('tr-words', arg, 'Докладніше', { on: on }) + '</div>' + (on ? '<div class="tr-words">' + html + '</div>' : ''); }
  function wants(Q, it) { return Q.ex ? null : Trainer.wants(Q.task, it); }
  function right(x) { return !!x.v && x.v.r === 'ok'; }

  var SAY = { ok: 'check', no: 'x', look: 'eye' };
  function sayHtml(v) { return v ? '<span class="tr-verdict is-' + v.r + '">' + icon(SAY[v.r] || 'info', 16) + U.esc(v.say) + '</span>' : ''; }

  /** Одне з двох — кнопками: ∈ з клавіатури не набрати. Перша — ще й «поле», куди стає фокус. */
  function picksHtml(of, x, arg) {
    return '<span class="tr-picks" role="group" aria-label="Відповідь">' + of.map(function (s, i) {
      var on = x.t === s;
      return '<button class="tr-pick' + (on && x.v ? ' is-' + x.v.r : '') + '" data-act="tr-say" data-arg="' + arg + ':' + i + '"' + (i ? '' : ' data-tr-f="' + arg + '"') + ' data-tr-k="s' + arg + ':' + i + '" aria-pressed="' + on + '">' + s + '</button>';
    }).join('') + '</span>';
  }
  function inputHtml(x, arg) {
    return '<input class="input tr-ans__f' + (right(x) ? ' is-ok' : '') + '" type="text" data-tr-f="' + arg + '" data-tr-k="f' + arg + '" value="' + U.esc(x.t) + '" placeholder="Відповідь" aria-label="Відповідь" ' +
        'title="Наприклад: 3/4; −2, (x−1)(x+4), немає" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' + btn('tr-check', arg, 'Перевірити', { cls: 'btn--soft', title: 'Enter' });
  }
  function answerHtml(x, arg, help, of) {
    return '<div class="tr-ans">' + (of ? picksHtml(of, x, arg) : inputHtml(x, arg)) + help + '</div>' +
      '<div class="tr-back"><span class="tr-echo">' + echo(x.t) + '</span><span class="tr-say" role="status">' + sayHtml(x.v) + '</span></div>';      // як зрозуміли набране і що про нього скажемо
  }

  function stepName(Q, it, x) { return x.s === steps(it).length ? 'Відповідь' : Q.ex ? 'Далі' : hidden(it, x) === 1 ? 'Показати розвʼязання' : 'Крок'; }
  function allName(Q, it) { return Q.ex ? 'Усе одразу' : wants(Q, it) ? 'Усе розвʼязання' : 'Показати розвʼязання'; }

  /** Підказка до пункту: спільна для задачі й своя. */
  function hintOf(Q, it) { return [Q.task.h, it.h].filter(Boolean).map(text).join(' '); }

  /** Кнопки допомоги: підказка, далі по кроку; відповідь — окремо, після кроків. */
  function helpHtml(Q, it, x, arg) {
    var left = hidden(it, x), own = (hintOf(Q, it) && !x.h && (left || !x.s) ? btn('tr-hint', arg, 'Підказка') : '') +
      (left ? btn('tr-step', arg, stepName(Q, it, x), { cls: Q.ex ? 'btn--primary' : 'btn--ghost', title: 'Пробіл' }) : '') +
      (left > 1 ? btn('tr-all', arg, allName(Q, it)) : '');
    return own && '<span class="tr-help">' + own + '</span>';
  }

  /** Рисунок — SVG, який склав tools/trainer_fig.js. */
  function figHtml(svg) { return svg ? '<div class="tr-fig">' + svg + '</div>' : ''; }

  function wordsHtml(it, x, arg) {
    return it.z && (it.s || []).length && !hidden(it, x) ? moreHtml(arg, x.w || 0, '<ol>' + it.s.map(function (s) { return '<li>' + text(s) + '</li>'; }).join('') + '</ol>') : '';
  }

  /** Аркуш розвʼязання: відкриті рядки, відповідь у рамці, рисунок. */
  function sheetHtml(it, x) {
    var rows = steps(it), answer = x.a && (!boxed(it) || x.s < rows.length);
    if (!x.s && !x.a) return '';
    return '<div class="tr-sheet"><div class="tr-sheet__l">' + (x.s ? '<ol class="tr-steps">' + rows.slice(0, x.s).map(function (s) { return '<li>' + rowHtml(s) + '</li>'; }).join('') + '</ol>' : '') +
      (answer ? '<div class="tr-answer"><b class="sr-only">Відповідь</b> <span class="tr-box">' + text(it.a) + '</span></div>' : '') + '</div>' + (x.a ? figHtml(it.fig) : '') + '</div>';
  }

  function solutionHtml(Q, it, x, arg) {
    return (x.h ? '<div class="tr-hint"><b>Підказка.</b> ' + hintOf(Q, it) + '</div>' : '') +
      sheetHtml(it, x) + wordsHtml(it, x, arg) +
      (it.note && (right(x) || !hidden(it, x)) ? '<div class="tr-note"><b>Варто знати.</b> ' + text(it.note) + '</div>' : '');
  }

  /** Пункт задачі. Є поле — допомога поруч із ним, а кроки нижче; поля немає — кнопки йдуть слідом за кроками, як читають. */
  function itemHtml(Q, it, k) {
    var x = Q.st.i[k], arg = Q.task.n + ':' + k, field = wants(Q, it), open = solutionHtml(Q, it, x, arg), help = helpHtml(Q, it, x, arg);
    return '<div class="tr-item' + (Q.st.on === k ? ' is-on' : '') + (field ? '' : ' tr-item--open') + '" data-tr-i="' + arg + '" tabindex="-1">' +
      (it.q ? '<div class="tr-item__q">' + (Q.task.i.length > 1 ? '<b>' + (k + 1) + ')</b> ' : '') + '<div>' + text(it.q) + '</div></div>' : '') +
      (field ? answerHtml(x, arg, help, Trainer.choices(field)) + open : open + help) + (Q.ex && it.v ? showButton('ex' + Q.task.n) : '') + '</div>';
  }

  var HOW = [['ok', 'Сам', 'check'], ['hint', 'З підказкою', 'info'], ['no', 'Не вийшло', 'x']];

  /** Як вийшло зараз. У повторенні й перевірці — лише теперішнє: стара позначка — не відповідь. */
  function howNow(Q) { return Q.again ? Q.st.how : Q.round ? find(round(Q.W), 0, Q.task.n)[1] : howOf(marks(Q.id), Q.task.n); }

  function marksHtml(Q) {
    var now = howNow(Q);
    return '<div class="tr-marks" role="group" aria-label="Як вийшло"><span>Як вийшло</span>' + HOW.map(function (h) {
      return '<button class="tr-mark is-' + h[0] + '" data-act="tr-mark" data-arg="' + Q.task.n + ':' + h[0] + '" data-tr-k="m' + h[0] + '" aria-pressed="' + (now === h[0]) + '">' + icon(h[2], 15) + h[1] + '</button>';
    }).join('') + '</div>';
  }

  function headHtml(Q) {
    var T = Q.task;
    if (Q.ex) return '<div class="tr-task__h"><span class="tr-task__n">Приклад ' + U.esc(T.n) + '</span></div>';
    return '<div class="tr-task__h"><span class="tr-task__n">' + U.esc(T.n) + '</span>' + level(T.l) + (T.key ? '<span class="tr-key">' + icon('key', 15) + 'ключова</span>' : '') +
      '<span class="tr-task__a">' + btn('tr-board', T.n, 'На дошку', { icon: 'board' }) + pdfButton(Q.W, T.pg || Q.W.p.pg[0]) + '</span></div>';
  }

  function taskHtml(Q) {
    var T = Q.task;
    return '<article class="card tr-task">' + headHtml(Q) + '<div class="tr-q">' + text(T.q) + '</div>' + figHtml(T.fig) +
      (T.pic ? '<p class="tr-pic">Тут умова неповна — дивіться в книжці.</p>' : '') +
      T.i.map(function (it, k) { return itemHtml(Q, it, k); }).join('') + (Q.ex ? '' : marksHtml(Q)) + '</article>';
  }

  /* ---------- Відповідь людини ---------- */

  function setHow(Q, how) {
    Q.st.how = how;
    S.trainerMark(Q.id, Q.task.n, how, { was: Q.st.was, again: Q.again, round: Q.round });
  }

  /** Перший від k-го пункт, де відповіді ще немає; −1 — усе правильно. */
  function openItem(Q, k) {
    var L = Q.task.i, at = L.map(function (_, i) { return (k + i) % L.length; }).filter(function (i) { return wants(Q, L[i]) && !right(Q.st.i[i]); });
    return at.length ? at[0] : -1;
  }
  function solved(Q) { return Q.task.i.every(function (it, k) { return wants(Q, it) && right(Q.st.i[k]); }); }

  function take(at) { hand = at.Q.task.n; at.Q.st.on = at.k; }

  /** Людина відповіла. Усе зійшлося — позначаємо самі, але рішення, яке вона вже прийняла, не перебиваємо. */
  function check(arg) {
    var at = itemOf(arg), Q = at.Q, x = at.x;
    take(at);
    if (right(x)) { onward(Q, at.k); return; }
    x.v = Trainer.check(wants(Q, at.it), mixed(both(x.t)));
    if (x.v.r === 'look') x.a = 1;                          // звірити з відповіддю — отже, вона перед очима
    if (solved(Q) && !Q.st.own) setHow(Q, Q.st.help ? 'hint' : 'ok');
    repaint();
    lookAt(arg, x.v.r === 'look' ? '.tr-answer' : '.tr-back');
    if (right(x)) toField(Q, openItem(Q, at.k));
  }

  /** Обрали одне з двох: '1.1:0:1' — другу кнопку першого пункту. Схибили — друга вже не своя. */
  function sayOne(at) {
    var i = at.lastIndexOf(':'), arg = at.slice(0, i), p = itemOf(arg);
    if (!right(p.x)) p.x.t = Trainer.choices(wants(p.Q, p.it))[at.slice(i + 1)];
    check(arg);
    if (p.x.v.r === 'no') p.Q.st.help = 1;
  }

  function field(Q, k) { return $('[data-tr-f="' + Q.task.n + ':' + k + '"]'); }
  /** У поле — і щоб було видно рядок під ним: там зʼявиться, що про відповідь скажемо. */
  function toField(Q, k) {
    if (!field(Q, k)) return;
    field(Q, k).focus();
    lookAt(Q.task.n + ':' + k, '.tr-back');
  }

  /** Enter на вже правильному: до наступного пункту, а далі — до наступної задачі. */
  function onward(Q, k) {
    var next = openItem(Q, k);
    if (next >= 0) toField(Q, next); else if (howNow(Q)) forward();
  }

  /** Відкрити крок (all — усе) й показати його (і кнопку під ним): він міг опинитись нижче краю екрана. */
  function reveal(arg, all) {
    var at = itemOf(arg), x = at.x, n = steps(at.it).length;
    if (!right(x)) at.Q.st.help = 1;
    take(at);
    if (all || x.s === n) x.a = at.it.a ? 1 : 0;
    x.s = all ? n : Math.min(n, x.s + 1);
    if (boxed(at.it) && x.s === n) x.a = 1;
    repaint();
    lookAt(arg, 'li, .tr-answer, .tr-note, .tr-help');
  }

  /** Прокрутити до останнього з цього в пункті задачі. */
  function lookAt(arg, sel) {
    var shown = $('[data-tr-i="' + arg + '"]').querySelectorAll(sel);
    shown[shown.length - 1].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /** Що відкрив би пробіл: від задачі й пункту, де людина зараз; розвʼязане минаємо. */
  function nextHidden() {
    var L = questions(), from = L.map(function (Q) { return Q.task.n; }).indexOf(hand), out = [];
    L.slice(Math.max(0, from)).forEach(function (Q) {
      Q.task.i.forEach(function (it, k) { if (k >= Q.st.on && hidden(it, Q.st.i[k]) && !right(Q.st.i[k])) out.push(Q.task.n + ':' + k); });
    });
    return out[0];
  }

  /* ============================================================
     Сторінки
     ============================================================ */

  function waiting() { return '<div class="tr-wait" aria-busy="true"><span>Завантажую…</span></div>'; }
  function failed() {
    var why = Olymp.failText();
    return C.empty('alert', why[0], why[1], btn('tr-retry', '', 'Спробувати ще', { cls: 'btn--primary' }));
  }
  function nowhere() {
    return '<div class="card">' + C.empty('compass', 'Такої сторінки немає', 'У книжці немає теми чи задачі з такою адресою.', '<a class="btn btn--primary" href="#/desk">До полиці</a>') + '</div>';
  }

  /* ---------- Полиця ---------- */

  function shelfFiles() { var G = have('index') && resume(); return ['index'].concat(G && G.W.file || []); }

  function shelfInner() {
    if (shelfFiles().some(pending)) return waiting();
    if (lost('index')) return failed();
    var G = resume() || begin(), due = queue().length;
    return '<div class="tr-shelf__h"><h2 class="tr-shelf__t">Мерзляк, поглиблений рівень</h2><div class="tr-shelf__go">' +
        '<a class="btn btn--primary tr-go" href="' + goTo(G) + '">' + (G.fresh ? 'Почати' : 'Продовжити') + ' <span>' + U.esc([bookName(G.W.b)].concat(goName(G) || []).join(' · ')) + '</span></a>' +
        (due ? ' <a class="btn btn--soft" href="#/trainer/due">Повторити: ' + due + '</a>' : '') + '</div></div>' +
      '<div class="tr-books">' + books().map(function (b) {
        return '<a class="tr-book tr-book--' + b.s + '" href="#/trainer/' + b.id + '"><b>' + b.c + '</b> <span>' + U.esc(b.t) + '</span>' + bar(progress(b).share) + '</a>';
      }).join('') + '</div>';
  }

  /** Полиця над власними справами в «Моє» (V.desk). */
  V.trainerShelf = function () { return '<section class="card tr-shelf" data-tr-shelf>' + shelfInner() + '</section>'; };

  /** Поки файли їдуть, міняється лише сама полиця: решта «Моє» стоїть на місці. */
  function fillShelf() {
    bring(shelfFiles(), function () { $('[data-tr-shelf]').innerHTML = shelfInner(); fillShelf(); });
  }

  /* ---------- Книжка ---------- */

  function whatInside(p) { return p.full ? 'пояснення й розвʼязання' : p.k ? 'лише умови' : 'лише сторінка книжки'; }
  function wantButton(id, label) { return btn('tr-want', id, label, { cls: 'btn--ghost tr-want', icon: 'plus', on: rec(id).want || 0 }); }

  function pointRow(b, p) {
    var id = b.id + '.' + p.n, r = rec(id), s = Trainer.stat(r);
    return '<div class="tr-point"><a class="tr-point__a" href="' + url({ b: b, p: p }) + '"><b class="tr-point__n">Тема ' + U.esc(p.n) + '</b> ' +
      '<span class="tr-point__b"><span class="tr-point__t">' + text(p.t) + '</span> <span class="tr-point__m">' + pages(p) + ' · ' + whatInside(p) + '</span></span> ' +
      '<span class="tr-point__p">' + (p.k ? s.ok + s.hint + ' з ' + p.k + bar(part(p, r)) : r.th ? 'прочитано' : '') + '</span></a>' +
      (p.full ? '' : wantButton(id, 'Хочу наступним')) + '</div>';
  }

  function bookMain() {
    var b = book(page.book), pr = progress(b), f = findPdf(b);
    return '<div class="tr-sum"><span>Пройдено ' + pr.done + ' з ' + U.pl(pr.all, 'теми', 'тем', 'тем') + '</span>' + bar(pr.share) +
        '<span class="tr-file">' + (f ? icon('file', 15) + '<span>' + U.esc(f.name) + '</span>' : '') + btn('tr-file', b.id, f ? 'Інший файл' : 'Вказати книжку') + '</span></div>' +
      b.sec.map(function (s) {
        return '<section class="card tr-sec"><h2 class="tr-sec__t">§ ' + U.esc(s.n) + '. ' + text(s.t) + '</h2>' + s.p.map(function (p) { return pointRow(b, p); }).join('') + '</section>';
      }).join('');
  }

  /* ---------- Пункт ---------- */

  function tabsHtml(W) {
    return '<nav class="tabs tr-tabs" aria-label="Тема">' + TABS.slice(W.p.full ? 0 : 2).map(function (t) {
      var on = tab(W) === t[0];
      return '<a class="tab' + (on ? ' is-active' : '') + '" href="' + url(W, t[0]) + '"' + (on ? ' aria-current="page"' : '') + '>' + t[1] + '</a>';
    }).join('') + '</nav>';
  }

  /** «Показати» на картці й місце для сцени під нею (на широкому вікні сцена стоїть збоку). */
  function showButton(slot) {
    return Trainer.sceneFor ? '<div class="tr-row">' + btn('tr-scene', slot, 'Показати', { cls: 'btn--soft', icon: 'eye' }) + '</div><div data-tr-slot="' + slot + '"></div>' : '';
  }

  /* Теорія — аркуші: один перед очима, решту гортають. */
  var leaf = {}, told = {};            // на якому аркуші стоїмо в темі; де відкрито «Докладніше»

  var PLAN = { t: 'План', html: planHtml };

  /** Аркуші теми: { t — назва для крапки, slot — місце сцени, v, html }. План — від чотирьох аркушів: менше видно й із крапок. */
  function leaves(P) {
    var L = P.lead;
    return (L ? [{ t: 'Початок', slot: 'lead', v: L.v, html: function () {
      return '<div class="tr-q tr-lead">' + text(L.q) + '</div><ul class="tr-think">' + (L.think || []).map(function (q) { return '<li>' + text(q) + '</li>'; }).join('') + '</ul>';
    } }] : []).concat(P.th.length > 3 ? PLAN : [], P.th.map(function (c, i) { return { t: c.h, slot: 'th' + i, v: c.v, html: function (at) { return cardHtml(c, at); } }; }));
  }

  /** Про що тема; пройдене закреслено, рядок веде на свій аркуш. */
  function planHtml() {
    var W = here(), P = have(W.file), r = rec(W.id), from = leaves(P).indexOf(PLAN) + 1;
    return '<h2 class="tr-card__t">План</h2><ol class="tr-plan">' + P.th.map(function (c, i) {
      var done = r.th || (r.pl || []).indexOf(i) >= 0;
      return '<li' + (done ? ' class="is-done" title="Пройдено"' : '') + '><button data-act="tr-leaf" data-arg="' + (from + i) + '" data-tr-k="plan' + i + '"><span>' + text(c.h) + '</span></button></li>';
    }).join('') + '</ol>';
  }

  function cardHtml(c, at) {
    var words = (c.b ? '<div class="tr-text">' + rich(c.b) + '</div>' : '') + (c.say ? '<div class="tr-one"><b>Одним реченням.</b> ' + text(c.say) + '</div>' : '');
    return '<h2 class="tr-card__t">' + text(c.h) + '</h2>' + (c.z ? c.z.map(rowHtml).join('') + (words && moreHtml(at, told[at] || 0, words)) : words);
  }

  function leafAt(W, P) { return leaf[W.id] || 0; }

  function pipsHtml(L, k) {
    return '<span class="tr-pips">' + L.map(function (x, i) {
      var name = U.esc((i + 1) + '. ' + plain(x.t));
      return '<button class="tr-pip" data-act="tr-leaf" data-arg="' + i + '" data-tr-k="leaf' + i + '" title="' + name + '" aria-label="' + name + '"' + (i === k ? ' aria-current="true"' : '') + '></button>';
    }).join('') + '</span>';
  }

  function theoryHtml(W, P) {
    var L = leaves(P), k = leafAt(W, P), x = L[k], plan = L.indexOf(PLAN);
    return '<section class="card tr-card tr-sheet tr-leaf" data-tr-leaf>' + x.html(W.id + ':' + k) + (x.v ? showButton(x.slot) : '') +
      (plan >= 0 && k > plan ? '<button class="tr-leaf__plan" data-act="tr-leaf" data-arg="' + plan + '" data-tr-k="plan">План</button>' : '') + '<span class="tr-leaf__n">' + (k + 1) + ' / ' + L.length + '</span></section>' +
      '<nav class="tr-nav tr-nav--leaf" aria-label="Аркуші">' + (k ? btn('tr-leaf', k - 1, 'Назад', { icon: 'arrowLeft', title: '←' }) : '<span></span>') + pipsHtml(L, k) +
      (k < L.length - 1 ? btn('tr-leaf', k + 1, 'Далі', { cls: 'btn--primary', after: 'arrowRight', title: '→' }) : btn('tr-read', W.id, 'Прочитано, до задач', { cls: 'btn--primary' })) + '</nav>';
  }

  /** Гортаємо теорію: сцена й колонка збоку — вже нового аркуша. */
  function turnLeaf(k) {
    var W = here(), P = have(W.file), was = leafAt(W, P), sheet = /^th(\d+)$/.exec(leaves(P)[was].slot);
    if (sheet && k === was + 1) S.trainerSheet(W.id, +sheet[1]);         // «Далі» — цей аркуш пройдено
    leaf[W.id] = k;
    scene = null;
    placeScene();
    repaint();
    showLeaf();
    var box = $('[data-tr-leaf]');
    box.scrollIntoView({ block: box.offsetHeight + 170 > window.innerHeight ? 'start' : 'nearest', behavior: 'smooth' });      // не вміщається — хай видно початок
  }
  /** Сусідній аркуш; тут не теорія чи далі нікуди — false. */
  function leafBy(side) {
    var W = page.kind === 'point' && tab(here()) === '' && here(), P = W && W.p.k && have(W.file), k = P ? leafAt(W, P) + side : -1;
    var can = k >= 0 && k < leaves(P).length;
    if (can) turnLeaf(k);
    return can;
  }
  /** Де є місце збоку, креслення аркуша стоїть там одразу; гачок показує своє завжди. */
  function showLeaf() {
    var box = $('[data-tr-leaf]'), b = box && box.querySelector('[data-act="tr-scene"]'), slot = b && b.getAttribute('data-arg');
    if (slot && (slot === 'lead' || beside())) showCard(slot);
  }

  var POINT = { '': theoryHtml, examples: function () { return questions().map(taskHtml).join(''); }, tasks: gridHtml, check: checkHtml };

  /** Умов ще немає, лише сторінки книжки: їх можна прочитати й позначити. */
  function pageOnly(W) {
    return '<section class="card tr-card"><p class="tr-text">Умов і пояснень цієї теми тут ще немає — лише сторінки книжки.</p><div class="tr-row">' + pdfButton(W, 0, 'btn--primary') +
      btn('tr-done', W.id, 'Прочитано', { cls: 'btn--soft', on: rec(W.id).th || 0 }) + wantButton(W.id, 'Хочу наступним') + '</div></section>';
  }

  function pointMain() {
    var W = here();
    return W.p.k ? tabsHtml(W) + POINT[tab(W)](W, have(W.file)) : pageOnly(W);
  }

  /* ---------- Задачі пункту ---------- */

  var STATE = { ok: 'сам', hint: 'з підказкою', no: 'не вийшло', '': 'не бралась' };

  /** Задачі книжки, що вже на її дошці: { номер: слайд }. */
  function laid(b) {
    var d = find(S.deskItems(), 'book', b.id), board = d && S.getBoard(d.id), out = {};
    if (board) board.slides.forEach(function (s) { if (s.title) out[s.title] = s; });
    return out;
  }

  function cellHtml(W, x, how, on) {
    return '<a class="tr-cell is-' + (how || 'new') + (on ? ' on-desk' : '') + '" href="' + url(W, x.n) + '" aria-label="' + [x.n, 'рівень ' + x.l].concat(x.key ? 'ключова' : [], on ? 'на дошці' : [], STATE[how]).join(', ') + '">' +
      '<span class="tr-cell__n">' + U.esc(x.n) + '</span>' + level(x.l) + (x.key ? icon('key', 13) : '') + (how ? '<span class="tr-cell__s">' + icon(find(HOW, 0, how)[2], 12) + '</span>' : '') + '</a>';
  }

  /** Відбір живе в адресі: «Назад» із задачі повертає до того самого. */
  function chip(name, val, inner, label) {
    var on = page.q[name] === val;
    return '<button class="chip' + (on ? ' is-active' : '') + '" data-act="tr-only" data-arg="' + name + ':' + val + '" data-tr-k="o' + name + val + '" aria-pressed="' + on + '"' + (label ? ' aria-label="' + label + '"' : '') + '>' + inner + '</button>';
  }

  function fits(x, t) { var q = page.q; return (!q.l || String(x.l) === q.l) && (!q.s || howOf(t, x.n) === q.s) && (!q.key || !!x.key); }

  function chipsHtml(P, failed) {
    var keys = P.ts.filter(function (x) { return x.key; }).length;
    return '<div class="tr-chips"><span>Рівень</span>' + [1, 2, 3, 4].filter(function (l) { return find(P.ts, 'l', l); }).map(function (l) { return chip('l', String(l), level(l), 'Рівень ' + l); }).join('') +
      (failed || page.q.s ? chip('s', 'no', 'Не вийшло ' + failed) : '') + (keys ? chip('key', '1', 'Ключові ' + keys) : '') + '</div>';
  }

  function gridHtml(W, P) {
    var t = marks(W.id), st = Trainer.stat({ t: t }), list = P.ts.filter(function (x) { return fits(x, t); }), on = laid(W.b), put = P.ts.filter(function (x) { return on[x.n]; }).length;
    return '<section class="card tr-card">' + chipsHtml(P, st.no) +
      (list.length ? '<div class="tr-grid">' + list.map(function (x) { return cellHtml(W, x, howOf(t, x.n), on[x.n]); }).join('') + '</div>' : '<p class="tr-text">Таких задач немає.</p>') +
      '<div class="tr-legend">' + HOW.map(function (h) { return '<span class="is-' + h[0] + '">' + icon(h[2], 13) + STATE[h[0]] + ' ' + st[h[0]] + '</span>'; }).join('') + '<span>не бралась ' + (P.ts.length - st.seen) + '</span>' + (put ? '<span class="on-desk">' + icon('board', 14) + 'на дошці ' + put + '</span>' : '') + '</div></section>' +
      (W.p.full ? '' : wantButton(W.id, 'Напиши пояснення до цього'));
  }

  /* ---------- «Перевір себе» ---------- */

  function dotsHtml(W) {
    var now = roundNow(W);
    return '<div class="tr-dots">' + round(W).map(function (r) {
      return '<button class="tr-dot is-' + (r[1] || 'new') + (r[0] === now ? ' is-now' : '') + '" data-act="tr-turn" data-arg="' + U.esc(r[0]) + '" data-tr-k="t' + U.esc(r[0]) + '" aria-label="' + U.esc(r[0]) + ', ' + STATE[r[1]] + '">' + U.esc(r[0]) + '</button>';
    }).join('') + '</div>';
  }

  /** «завтра — 1.6; 26 грудня — 1.7» — коли повторити задачі цього набору. */
  function repeats(W) {
    var t = marks(W.id), by = {};
    round(W).forEach(function (r) { var d = (t[r[0]] || [])[3]; if (d) (by[d] = by[d] || []).push(r[0]); });
    return Object.keys(by).sort(function (a, b) { return a - b; }).map(function (d) { return dayWord(Number(d)) + ' — ' + by[d].join(', '); }).join('; ');
  }

  function resultHtml(W) {
    var x = round(W), again = repeats(W);
    function some(how) { return x.filter(function (r) { return r[1] === how; }).map(function (r) { return r[0]; }); }
    return '<section class="card tr-card"><h2 class="tr-card__t">Сам — ' + some('ok').length + ' з ' + x.length + '</h2><div class="tr-text">' +
      HOW.slice(1).map(function (h) { return some(h[0]).length ? '<p>' + h[1] + ': ' + some(h[0]).join(', ') + '</p>' : ''; }).join('') +
      (again ? '<p>Повторити: ' + again + '</p>' : '') + '</div>' + btn('tr-round', W.id, 'Ще раз', { cls: 'btn--primary' }) + '</section>';
  }

  /** «Далі» — до наступної задачі тієї самої сторінки; stay — лишилась тільки ця, і йти нікуди, доки не скажуть, як вийшло. */
  function nextNav(Q, label, stay) {
    return '<nav class="tr-nav"><span></span>' + (stay ? '' : btn('tr-next', '', label, { cls: howNow(Q) ? 'btn--primary' : 'btn--ghost', title: '→', after: 'arrowRight' })) + '</nav>';
  }

  function checkHtml(W, P) {
    var Q = questions()[0], next = Q && after(W, Q.task.n);
    if (Q) return dotsHtml(W) + taskHtml(Q) + nextNav(Q, next ? 'Далі' : 'Підсумок', next === Q.task.n);
    if (round(W).length) return dotsHtml(W) + resultHtml(W);
    return '<section class="card tr-card"><h2 class="tr-card__t">' + U.pl(Math.min(ROUND, P.ts.length), 'задача', 'задачі', 'задач') + '</h2>' + btn('tr-round', W.id, 'Почати', { cls: 'btn--primary' }) + '</section>';
  }

  /* ---------- Задача ---------- */

  /** Адреса сусідньої задачі: side — −1 чи 1. */
  function near(side) {
    var L = have(here().file).ts, t = L[L.indexOf(find(L, 'n', page.tab)) + side];
    return t ? url(here(), t.n) : '';
  }

  function nearButton(side, cls) {
    var to = near(side);
    return to ? btn('tr-go', to, to.split('/').pop(), side < 0 ? { cls: cls, icon: 'arrowLeft', title: '←' } : { cls: cls, after: 'arrowRight', title: '→' }) : '<span></span>';
  }

  function taskMain() {
    var Q = questions()[0];
    return taskHtml(Q) + '<nav class="tr-nav">' + nearButton(-1, 'btn--ghost') + nearButton(1, howNow(Q) ? 'btn--primary' : 'btn--ghost') + '</nav>' + (Q.W.p.full ? '' : wantButton(Q.id, 'Напиши пояснення до цього'));
  }

  /* ---------- Повторення ---------- */

  function nextDay() {
    var recs = S.trainerRecs(), days = [];
    Object.keys(recs).forEach(function (id) { var t = recs[id].t || {}; Object.keys(t).forEach(function (n) { if (t[n][3]) days.push(t[n][3]); }); });
    return days.length ? 'Наступне повторення — ' + dayWord(Math.min.apply(null, days)) + '.' : '';
  }

  function dueMain() {
    var Q = questions()[0];
    if (!Q) return '<div class="card">' + C.empty('check', 'На сьогодні все', nextDay(), '<a class="btn btn--primary" href="#/desk">До полиці</a>') + '</div>';
    var left = queue().filter(function (x) { return x.id !== Q.id || x.n !== Q.again; }).length;
    return '<div class="tr-from"><span>' + U.esc(bookName(Q.W.b)) + ' · ' + text(Q.W.p.t) + '</span>' + (left ? ' <span>ще ' + left + '</span>' : '') + '</div>' + taskHtml(Q) + nextNav(Q, 'Далі', !left && !howNow(Q));
  }

  /* ---------- Усе разом ---------- */

  function hero(title, sub, to, label, actions) {
    page.title = title;
    return C.hero({ tight: true, title: MathFmt.plain(title), sub: sub, back: { act: 'nav', arg: to, label: label }, actions: actions || [] });
  }
  function bookHero() {
    var b = book(page.book), G = resume(b.id) || begin(b.id), known = G.fresh || !G.W.file || !pending(G.W.file);
    return hero(bookName(b), [b.sub, b.by, b.y].filter(Boolean).join(' · '), '#/desk', 'Моє',
      known && !G.end ? [{ label: (G.fresh ? 'Почати: ' : 'Продовжити: ') + goName(G), act: 'nav', arg: goTo(G), solid: true }] : []);
  }
  function pointHero(to, label) { var W = here(); return hero('Тема ' + W.p.n + '. ' + W.p.t, bookName(W.b) + ' · ' + pages(W.p), to, label); }
  function yes() { return true; }

  /* real — чи є така сторінка (покажчик книжок уже прочитано); hero — шапка; main — вміст */
  var KINDS = {
    home: { real: yes, hero: function () { return hero('Мерзляк, поглиблений рівень', '', '#/desk', 'Моє'); }, main: V.trainerShelf },
    book: { real: function () { return book(page.book); }, hero: bookHero, main: bookMain },
    point: { real: here, hero: function () { return pointHero('#/trainer/' + page.book, 'До книжки'); }, main: pointMain },
    task: { real: function () { var W = here(); return W && W.file; }, hero: function () { return pointHero(url(here(), 'tasks'), 'До задач'); }, main: taskMain },
    due: { real: yes, hero: function () { return hero('Повторення', '', '#/desk', 'Моє'); }, main: dueMain }
  };

  /** Без чого сторінки не буде (must) і без чого можна обійтись (may: номер у «Продовжити», сцени). */
  function wanted() {
    if (!have('index')) return { must: ['index'], may: [] };
    var inside = QUESTIONS[page.kind], W = inside ? here() : (resume(page.book) || {}).W, file = W && W.file ? [W.file] : [];
    return inside ? { must: file, may: W && Trainer.sceneFor ? ['scenes'] : [] } : { must: [], may: file };
  }

  /** Не текст, а список пунктів чи сітка задач: їм потрібно ширше. */
  function wide() { return /home|book/.test(page.kind) || (page.kind === 'point' && tab(here()) === 'tasks'); }

  function mainHtml() { return pickerHtml() + KINDS[page.kind].main(); }

  function body() {
    var w = wanted();
    if (w.must.concat(w.may).some(pending)) return waiting();
    if (w.must.some(lost)) return '<div class="card">' + failed() + '</div>';
    if (!KINDS[page.kind].real() || (page.kind === 'task' && !questions().length)) return nowhere();
    var side = sided() ? '<aside class="tr-side" data-tr-side><div data-tr-slot="side"></div><section class="card tr-show" data-tr-show>' + showHtml() + '</section></aside>' : '';
    return '<div class="tr-cols' + (side ? ' has-side' : wide() ? ' is-wide' : '') + '"><div class="tr-main" data-tr-main>' + mainHtml() + '</div>' + side + '</div>';
  }

  /** Інша сторінка: недочитані файли — просити знову, сцену, вибір файлу й незапитане — забути. */
  function turnTo(next) {
    if (next.at !== page.at) { forgive(); stopDrawing(); scene = null; asked = said = picking = hand = ''; seen = null; }
    page = next;
  }

  V.trainer = function (route) {
    var next = parse(route), K = KINDS[next.kind];
    back = next.at === page.at ? focused() : null;
    turnTo(next);
    return (have('index') && K.real() ? K.hero() : hero('Тренажер', '', '#/desk', 'Моє')) + '<div class="page tr" data-tr>' + body() + '</div>';
  };

  /* ============================================================
     Показ: сцена поруч із текстом
     ============================================================ */

  /** Де показ доречний: теорія, приклади, задача перед очима — а не сітка номерів. */
  function sided() {
    var W = Trainer.sceneFor && QUESTIONS[page.kind] ? here() : null;
    return !!W && !!W.file && ((page.kind === 'point' && tab(W) === '') || !!questions().length);
  }

  function sceneFor(line) { return Trainer.sceneFor(line, have('scenes') || {}); }

  /** Рядки показу, які вже є в задачі: [{ label, line }]. */
  function suggested() {
    var Q = questions()[0], out = [];
    if (!Q || Q.ex) return out;
    Q.task.i.forEach(function (it, k) {
      String(it.v || '').split('\n').filter(Boolean).forEach(function (line) {
        var R = sceneFor(line);
        if (!R.say) out.push({ line: line, label: (Q.task.i.length > 1 ? k + 1 + ') ' : '') + R.t });
      });
    });
    return out;
  }

  function saidHtml(id, wishes) {
    return said ? '<div class="tr-said"><p>' + Frac.html(said) + '</p>' + (find(wishes, 't', asked.trim()) ? '' : btn('tr-wish', id, 'Запамʼятати побажання')) + '</div>' : '';
  }

  function showHtml() {
    var id = here().id, wishes = rec(id).w || [];
    return '<label class="tr-show__l" for="tr-ask">Що показати?</label><div class="tr-ans"><input class="input tr-show__f" id="tr-ask" type="text" data-tr-ask data-tr-k="ask" value="' + U.esc(asked) + '" placeholder="y = x² − 4x + 3" autocomplete="off" spellcheck="false">' +
        btn('tr-ask', '', 'Показати', { cls: 'btn--soft', title: 'Enter' }) + '</div>' +
      '<div class="tr-lines">' + suggested().map(function (s, i) { return '<button class="chip tr-line" data-act="tr-line" data-arg="' + i + '" data-tr-k="l' + i + '">' + text(s.label) + '</button>'; }).join('') + '</div>' +
      saidHtml(id, wishes) +
      '<ul class="tr-wishes">' + wishes.map(function (x) { return '<li><span>' + Frac.html(x.t) + '</span>' + iconBtn('tr-unwish', x.at, 'x', 'Прибрати побажання «' + x.t + '»') + '</li>'; }).join('') + '</ul>';
  }

  function sceneHtml() {
    // на сайті — без .html, як і на дошці (Board.sceneUrl): із .html Cloudflare переадресовує
    var src = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'scene.html' : 'scene';
    return '<section class="card tr-scene"><div class="tr-scene__h"><b class="tr-scene__t">' + text(scene.t) + '</b>' + iconBtn('tr-full', '', 'fit', 'На весь екран') + iconBtn('tr-hide', '', 'x', 'Закрити') + '</div>' +
      (scene.draw ? '<div class="tr-draw" data-tr-full>' + parsHtml() + '<div class="tr-draw__c" data-tr-draw><canvas></canvas></div></div>'
        : '<iframe class="tr-scene__f" data-tr-frame data-tr-full sandbox="allow-scripts" title="' + U.esc(MathFmt.plain(scene.t)) + '" src="' + src + '"></iframe>') + '</section>';
  }

  /* ---------- Креслення: рушій дошки просто на сторінці ---------- */

  var drawing = null;

  function parText(v) { return '<i>' + U.esc(v) + '</i> = ' + String(scene.vals[v]).replace('.', ',').replace('-', '−'); }
  /** Повзунки літер, які не x і не y. */
  function parsHtml() {
    return Object.keys(scene.vals).map(function (v) {
      return '<label class="tr-par"><span data-tr-par-t="' + U.esc(v) + '">' + parText(v) + '</span><input type="range" min="-5" max="5" step="0.5" value="' + scene.vals[v] + '" data-tr-par="' + U.esc(v) + '"></label>';
    }).join('');
  }

  var PUT = {
    rows: function (b, D) {
      var it = b.addGraph(Trainer.rowsAt(D.rows.concat(D.fit), scene.vals)), n = D.rows.length;
      if (D.fit.length) b.setGraph(it, { auto: 0, fns: Board.graphFns(it).slice(0, n) });       // вікно дібрано під корені, самі ж рівняння видно з графіків
    },
    figure: function (b, D) { b.putFigure(Figures.parse(D.figure)); },
    // у вузькій колонці поруч із колом графік вийшов би дрібним
    trig: function (b) { var it = b.addTrig(); if (b.cssW < 700) b.setTrig(it, { gr: 0 }); },
    solid: function (b, D) {
      b.slide.items.push({ t: 's', id: 'tr-s', c: '#0D2149', w: 3, k: D.solid, yaw: Solids.KINDS[D.solid].yaw0 || 28, pitch: 22, lb: 1, hid: 1, a: [0, 0, 300, 300] });
    }
  };

  function stopDrawing() {
    if (drawing) drawing.destroy();
    drawing = null;
  }

  /** Накреслити. Слайд живе в scene: сторінку перемалюють — точка, вигляд і повзунки лишаться, де були. */
  function startDrawing() {
    var box = $('[data-tr-draw]'), at = scene;
    if (!box) return;
    App.need('board').then(function () {
      if (scene !== at || $('[data-tr-draw]') !== box) return;
      drawing = new window.Board(box.querySelector('canvas'), {});
      drawing.setTool('select');
      var fresh = !at.slide;
      at.slide = at.slide || { id: 'tr', title: '', bg: 'plain', items: [] };
      drawing.setSlide(at.slide);
      if (fresh) { PUT[Object.keys(at.draw)[0]](drawing, at.draw); drawing.clearSelection(); }
      drawing.fit();
    }, function () { box.textContent = 'Рушій креслень не завантажився — перевірте звʼязок і натисніть ще раз.'; });
  }

  /** Повзунок літери: ті самі криві, нове число. */
  function slidePar(f) {
    var v = f.getAttribute('data-tr-par'), it = scene.slide && scene.slide.items[0];
    scene.vals[v] = Number(f.value);
    $('[data-tr-par-t="' + v + '"]').innerHTML = parText(v);
    if (!drawing || !it) return;
    var was = Board.graphFns(it);
    drawing.setGraph(it, { auto: 0, fns: Trainer.rowsAt(scene.draw.rows, scene.vals).map(function (ex, i) { return { ex: ex, c: was[i].c }; }) });
  }

  /** Місце сцени: колонки поруч — збоку, інакше під карткою, з якої її відкрили. */
  function slotFor(name) {
    var own = $('[data-tr-slot="' + name + '"]');
    return own && !beside() ? own : $('[data-tr-slot="side"]');
  }
  /** Чи стоїть колонка показу поруч із текстом, а не під ним. */
  function beside() {
    var side = $('[data-tr-side]');
    return !!side && side.getBoundingClientRect().left > $('[data-tr-main]').getBoundingClientRect().left;
  }

  function placeScene() {
    var old = $('.tr-scene'), at = scene && slotFor(scene.slot);
    stopDrawing();
    if (old) old.parentNode.innerHTML = '';
    if (at) at.innerHTML = sceneHtml();
    if (at && scene.draw) startDrawing();
  }

  /** Показати рядок; не вміємо — сказати чому. */
  function show(line, slot) {
    var R = sceneFor(line);
    said = R.say || '';
    scene = R.say ? null : { slot: slot, t: R.t, code: R.code, state: null, draw: R.draw, vals: {} };
    if (scene && R.draw) (R.draw.vars || []).forEach(function (v) { scene.vals[v] = 1; });
    placeScene();
    paintShow();
  }

  function paintShow() {
    var box = $('[data-tr-show]'), at = focused();
    if (!box) return;
    box.innerHTML = showHtml();
    refocus(at);
  }

  /** Рядок показу: у картках лежить сама назва готової сцени, у прикладах — рядок, як у задачах. */
  function lineOf(v) { return (have('scenes') || {})[v] ? '@' + v : v.split('\n')[0]; }

  /** Сцена з картки: 'lead', 'th0' — теорія, 'ex2' — приклад. */
  function showCard(slot) {
    var P = have(here().file), m = /^(th|ex)(.+)$/.exec(slot), card = !m ? P.lead : m[1] === 'th' ? P.th[m[2]] : find(P.ex, 'n', m[2]).i[0];
    show(lineOf(card.v), slot);
  }

  /* Вікно сцени — замкнене (sandbox): говоримо з ним лише повідомленнями й слухаємо тільки його. */
  function onMessage(e) {
    var f = $('[data-tr-frame]'), d = e.data || {};
    if (!scene || !f || e.source !== f.contentWindow) return;
    if (d.type === 'ready') f.contentWindow.postMessage({ type: 'load', code: scene.code, role: 'tutor', state: scene.state, page: true }, '*');
    if (d.type === 'state') scene.state = d.state;
  }

  /* ============================================================
     Книжка PDF
     ============================================================ */

  function pdfButton(W, pg, cls) { return btn('tr-pdf', W.b.id + ':' + (pg || W.p.pg[0]), 'Книжка, ' + (pg ? 'с. ' + pg : pages(W.p)), { cls: cls, icon: 'file' }); }

  function pdfs() { return S.attachedFiles().filter(function (f, i, all) { return /\.pdf$/i.test(f.name) && find(all, 'key', f.key) === f; }); }

  /** Назва без того, що міняється при копіюванні: регістр, «_» замість пробілів, « (1)». */
  function bareName(name) { return name.toLowerCase().replace(/\.pdf$/, '').replace(/\s*\(\d+\)$/, '').replace(/[^a-zа-яіїєґ0-9]+/g, ''); }

  var SUBJECT = { alg: 'алгебр', geo: 'геометр' };
  function looksLike(b, name) {
    var s = name.toLowerCase();
    return /мерзляк/.test(s) && s.indexOf(SUBJECT[b.s]) >= 0 && new RegExp('(^|\\D)(' + b.c + '|' + b.y + ')(\\D|$)').test(s) && /поглибл|профіл/.test(s);
  }

  /** PDF цієї книжки серед файлів кабінету: той, що вказала людина; з тією самою назвою; схожий за словами. */
  function findPdf(b) {
    var all = pdfs(), names = b.files.map(bareName);
    return find(all, 'key', S.trainerBook(b.id)) || all.filter(function (f) { return names.indexOf(bareName(f.name)) >= 0; })[0] || all.filter(function (f) { return looksLike(b, f.name); })[0] || null;
  }

  function pickerHtml() {
    var b = book(picking.split(':')[0]), all = pdfs();
    if (!b) return '';
    return '<section class="card tr-card tr-pick"><h2 class="tr-card__t">' + (all.length ? 'Котрий із цих файлів — ' + U.esc(bookName(b)) + '?' : 'У кабінеті ще немає жодного PDF') + '</h2>' +
      (all.length ? '<div class="tr-row">' + all.map(function (f) { return btn('tr-pick', f.key, f.name, { icon: 'file' }); }).join('') + '</div>'
        : '<p class="tr-text">Додайте книжку файлом у <a href="#/materials">«Матеріали»</a> — і вона відкриватиметься звідси на потрібній сторінці.</p>') + '</section>';
  }

  /* Вкладка — ще в самому натисканні: після читання файлу браузер уже не дав би її відкрити. */
  function openPdf(f, at) {
    var w = window.open('', '_blank');
    if (!w) { U.toast('Браузер не дав відкрити нову вкладку', 'err'); return; }
    w.opener = null;
    w.document.title = f.name;
    ImgStore.get(f.key).then(function (blob) {
      if (blob) { w.location.href = 'pdfview.html#k=' + encodeURIComponent(f.key) + '&n=' + encodeURIComponent(f.name) + '&p=' + at; return; }
      w.close();
      F.fileMissing(f.key, f.name, function () { openPdf(f, at); });
    });
  }

  /** 'a8:9' → книжка на друкованій сторінці 9; не знаємо, котрий це файл, — спитати. */
  function openBook(arg) {
    var p = arg.split(':'), b = book(p[0]), f = findPdf(b);
    picking = f ? '' : arg;
    repaint();
    if (f) openPdf(f, Number(p[1]) + b.off);
    else window.scrollTo(0, 0);
  }

  /* ============================================================
     На дошку: одна справа в «Моє» на книжку, слайд на задачу
     ============================================================ */

  /* Текст на дошці сам рядків не переносить. */
  function wrap(line, width) {
    return line.split(' ').reduce(function (rows, w) {
      var last = rows[rows.length - 1];
      if (last != null && (last + ' ' + w).length <= width) rows[rows.length - 1] = last + ' ' + w; else rows.push(w);
      return rows;
    }, []).join('\n');
  }

  /* Показник та індекс — справжніми верхніми й нижніми знаками, і всі: MathFmt.plain підіймає лише перший, і з 3^{200} вийшло б «3²00». */
  var LIFT = { '^': ['0123456789+−=()abcdeiklmnoprstuvxyz', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉⁱᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛˣʸᶻ'], '_': ['0123456789+−=()aeijkmnopstx', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑᵢⱼₖₘₙₒₚₛₜₓ'] };
  function lifted(tex) {
    return tex.replace(/([\^_])\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|(\\[a-zA-Z]+|.))/g, function (m, how, group, one) {
      var body = (group || one).replace(/\s/g, ''), from = LIFT[how][0], to = LIFT[how][1];
      if (body === '\\circ') return m;
      return body.split('').every(function (c) { return from.indexOf(c) >= 0; }) ? body.replace(/[^]/g, function (c) { return to.charAt(from.indexOf(c)); }) : how + '(' + body + ')';
    });
  }
  /** Речення для напису на дошці: формула — знаками й нерозривна. */
  function plain(s) {
    return MathFmt.plain(String(s).replace(/\$([^$]+)\$/g, function (_, f) { return lifted(airy(f)).replace(/(\\\\)|\\ /g, function (m, br) { return br || ' '; }).replace(/ /g, '\u00A0'); })).replace(/\s*\n\s*/g, '\n');
  }

  function boardText(T) {
    var rows = [T.n + '. ' + plain(T.q)].concat(T.i.filter(function (it) { return it.q; }).map(function (it, k) { return (T.i.length > 1 ? k + 1 + ') ' : '') + plain(it.q); }));
    return rows.join('\n').split('\n').map(function (r) { return wrap(r, 72); }).join('\n');
  }

  function bookDesk(b) {
    return find(S.deskItems(), 'book', b.id) || S.add('desk', { title: 'Мерзляк. ' + bookName(b), note: '', tag: 'Мерзляк', status: 'open', links: [], files: [], book: b.id });
  }

  /** Рисунок задачі — PNG удвічі більшим за свій розмір, щоб на дошці був чіткий. */
  function figPng(svg) {
    return new Promise(function (done, fail) {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas'), g = c.getContext('2d');
        c.width = im.width * 2; c.height = im.height * 2;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(done, 'image/png');
      };
      im.onerror = fail;
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  /** Картинка w × h на слайд, лівим краєм — з умовою. */
  function putPic(s, blob, y, w, h) {
    return ImgStore.ingest(blob).then(function (m) {
      s.items.push({ id: U.uid('it'), t: 'i', k: m.key, r: m.w / m.h, a: [80, y, 80 + Math.round(w || m.w / 2), y + Math.round(h || m.h / 2)] });
    });
  }
  /** Рисунок — під умовою. */
  function putFig(s, svg) {
    var q = s.items[0], y = q.t === 'i' ? q.a[3] + 20 : 110 + 28 * q.v.split('\n').length;
    return figPng(svg).then(function (b) { return putPic(s, b, y); }).catch(function () { U.toast('Рисунок на дошку не ліг — він є в самій задачі', 'err'); });
  }

  /** Умова для набору: коротке завдання — жирним заголовком, довге — звичайним текстом під номером. */
  function condition(T) {
    var asks = T.i.filter(function (it) { return it.q; }), short = T.q.length <= 80 && T.q.indexOf('cases') < 0;
    var rows = (short ? [] : T.q.split('\n')).concat(asks.map(function (it, k) { return (T.i.length > 1 ? k + 1 + ') ' : '') + it.q; }));
    return { title: T.n + (short ? '. ' + T.q : ''), blocks: rows.map(function (r) { return { kind: 'text', tex: r }; }) };
  }
  /** Набрана умова — картинкою (кегль 34 у ній — це 24 на дошці); набрати не вийшло — звичайним написом. */
  function putCondition(s, T) {
    return App.need('beamer').then(function () { return Beamer.renderCond(condition(T)); })
      .then(function (r) { return putPic(s, r.blob, 80, r.w * 24 / 34, r.h * 24 / 34); })
      .catch(function () { s.items.push({ id: U.uid('it'), t: 'x', c: '#17163A', s: 22, p: [80, 80], v: boardText(T) }); });
  }

  /** Перший погляд на слайд: умова вгорі ліворуч, правіше від знарядь і панелі пера, а нижче — вільне місце. */
  function openAt(items) {
    var w = 0, bottom = 0, s;
    items.forEach(function (it) { w = Math.max(w, it.a[2] - 80); bottom = it.a[3]; });
    s = Math.min(1.25, (window.innerWidth - 350) / w, (window.innerHeight - 380) / (bottom - 80));
    return { x: 80 - 280 / s, y: 80 - 40 / s, s: s };
  }

  var laying = false;            // умову саме набирають: перший раз — секунду-дві, доки вантажиться набір формул
  function toBoard(Q) {
    if (laying) return;
    laying = true;
    layOut(Q).then(function (id) { laying = false; App.go('#/board/' + id); }, function (e) { laying = false; throw e; });
  }
  /** Слайд задачі на дошці книжки → id справи. */
  function layOut(Q) {
    var T = Q.task, d = bookDesk(Q.W.b), board = S.ensureBoard(d.id), first = board.slides[0], s = find(board.slides, 'title', T.n), fresh = !s;
    if (fresh) {
      s = board.slides.length === 1 && !first.items.length && !first.title ? first : S.newSlide();       // порожній слайд нової дошки — під першу задачу
      if (s !== first) board.slides.push(s);
      s.title = T.n;
    }
    return (fresh ? putCondition(s, T).then(function () { return T.fig && putFig(s, T.fig); })
      .then(function () { if (s.items[0].a) s.view = openAt(s.items); S.saveBoard(board); }) : Promise.resolve())
      .then(function () { S.rememberSlide(d.id, s.id); return d.id; });
  }

  /* ============================================================
     Дії, клавіші, перемальовування
     ============================================================ */

  function focused() {
    var el = document.activeElement, k = el && el.getAttribute('data-tr-k'), box = k && el.closest('[data-tr-i]');
    return k ? { k: k, i: box && box.getAttribute('data-tr-i'), a: el.selectionStart, b: el.selectionEnd } : null;
  }
  /** Повернути фокус; кнопка зникла (кроки скінчились) — лишити його в її пункті, а не кинути на початок сторінки. */
  function refocus(at) {
    var el = at && ($('[data-tr-k="' + at.k + '"]') || $('[data-tr-i="' + at.i + '"]'));
    if (!el) return;
    el.focus({ preventScroll: true });
    if (at.a != null) el.setSelectionRange(at.a, at.b);
  }

  /** Перемалювати вміст, а не всю сторінку: сцена збоку лишається, як була. */
  function repaint() {
    var at = focused();
    $('[data-tr-main]').innerHTML = mainHtml();
    if (scene && !$('[data-tr-frame]')) placeScene();
    paintShow();
    refocus(at);
  }

  /** Наступна задача на тій самій сторінці: усе від попередньої — прибрати. */
  function fresh() {
    if (document.activeElement) document.activeElement.blur();
    scene = null;
    asked = said = '';
    seen = null;
    App.render();
    window.scrollTo(0, 0);
  }

  function nextDue() {
    var Q = questions()[0], k = keyOf({ id: Q.id, n: Q.again });
    run.skip = run.skip.filter(function (x) { return x !== k; }).concat(howNow(Q) ? [] : k);
    run.due = null;
    run.last = Q.W.b.id;
    fresh();
  }
  function nextRound() {
    var W = here();
    run.check[W.id] = after(W, roundNow(W));
    fresh();
  }

  function goNear(side) { var to = page.kind === 'task' && near(side); if (to) App.go(to, true); return !!to; }

  /** «Далі»: сусідня задача, наступна в перевірці чи в повторенні. Місце в історії — те саме, тож «Назад» веде до списку. Нікуди — false. */
  function forward() {
    if (leafBy(1)) return true;
    if (page.kind === 'task') return goNear(1);
    var more = !!$('[data-act="tr-next"]');
    if (more) (page.kind === 'due' ? nextDue : nextRound)();
    return more;
  }

  var ACTS = {
    'tr-retry': function () { forgive(); App.render(); },
    'tr-leaf': function (k) { turnLeaf(+k); },
    'tr-words': function (arg) {
      if ($('[data-tr-leaf]')) told[arg] = !told[arg];
      else { var x = itemOf(arg).x; x.w = !x.w; }
      repaint();
    },
    'tr-read': function (id) { S.trainerRead(id, true); App.go(url(place(id), 'tasks')); },
    'tr-done': function (id) {
      var on = !rec(id).th;
      S.trainerRead(id, on);
      if (on) App.go('#/trainer/' + page.book); else repaint();
    },
    'tr-want': function (id) { S.trainerWant(id, !rec(id).want); repaint(); },
    'tr-only': function (arg) {
      var p = arg.split(':'), patch = {};
      patch[p[0]] = page.q[p[0]] === p[1] ? '' : p[1];
      var route = App.quietQuery(patch);
      if (route) { page.q = route.query; repaint(); }
    },
    'tr-check': check,
    'tr-say': sayOne,
    'tr-hint': function (arg) { var at = itemOf(arg); at.Q.st.help = at.x.h = 1; take(at); repaint(); lookAt(arg, '.tr-hint'); },
    'tr-step': function (arg) { reveal(arg); },
    'tr-all': function (arg) { reveal(arg, true); },
    'tr-mark': function (arg) {
      var p = arg.split(':'), Q = byNumber(p[0]);
      Q.st.own = 1;
      setHow(Q, howNow(Q) === p[1] ? '' : p[1]);
      repaint();
    },
    'tr-go': function (to) { App.go(to, true); },
    'tr-next': forward,
    'tr-round': function (id) { var W = place(id); delete run.check[id]; S.trainerRound(id, pickRound(have(W.file), marks(id))); fresh(); },
    'tr-turn': function (n) { run.check[page.id] = n; fresh(); },
    'tr-scene': showCard,
    'tr-line': function (i) { show(suggested()[i].line, 'side'); },
    'tr-ask': function () { show(asked, 'side'); },
    'tr-hide': function () { scene = null; placeScene(); },
    'tr-full': function () { $('[data-tr-full]').requestFullscreen(); },
    'tr-wish': function (id) { var Q = questions()[0]; S.trainerWish(id, asked, Q && !Q.ex ? Q.task.n : undefined); paintShow(); },
    'tr-unwish': function (at) { S.trainerUnwish(here().id, at); paintShow(); },
    'tr-board': function (n) { toBoard(byNumber(n)); },
    'tr-pdf': openBook,
    'tr-file': function (id) { picking = picking ? '' : id + ':1'; repaint(); },
    'tr-pick': function (k) { S.trainerBook(picking.split(':')[0], k); openBook(picking); }
  };

  /** Дії тренажера для диспетчера app.js. */
  V.trainerActions = {};
  Object.keys(ACTS).forEach(function (k) {
    V.trainerActions[k] = function (arg, el, e) {
      if (e.detail) el.blur();            // натиснули мишею — пробіл далі відкриває крок, а не тисне ту саму кнопку
      ACTS[k](arg);
    };
  });

  function typed(f, arg) {
    var x = itemOf(arg).x, box = f.closest('[data-tr-i]');
    x.t = f.value;
    x.v = null;
    f.classList.remove('is-ok');
    box.querySelector('.tr-echo').innerHTML = echo(x.t);
    box.querySelector('.tr-say').innerHTML = '';
  }

  function onInput(e) {
    var arg = e.target.getAttribute('data-tr-f');
    if (arg) typed(e.target, arg);
    if (e.target.hasAttribute('data-tr-ask')) asked = e.target.value;
    if (e.target.hasAttribute('data-tr-par')) slidePar(e.target);
  }

  /** Коліщатко над кресленням гортає сторінку, а масштабує лише з Ctrl — як у готових сценах. */
  function onWheel(e) { if (!e.ctrlKey && !e.metaKey && e.target.closest && e.target.closest('[data-tr-draw]')) e.stopPropagation(); }

  /** Допомога видна лише біля пункту під рукою: вісім пунктів із трьома кнопками кожен — це стіна кнопок. */
  function onFocus(e) {
    var box = e.target.closest && e.target.closest('[data-tr-i]');
    if (!box) return;
    var at = itemOf(box.getAttribute('data-tr-i'));
    at.Q.st.on = at.k;
    at.Q.task.i.forEach(function (_, k) { $('[data-tr-i="' + at.Q.task.n + ':' + k + '"]').classList.toggle('is-on', k === at.k); });
  }

  /* Кожна каже, чи було що робити: ні — клавіша лишається браузерові (пробіл гортає теорію). */
  var KEYS = {
    ArrowRight: forward,
    ArrowLeft: function () { return leafBy(-1) || goNear(-1); },
    ' ': function () { var arg = nextHidden(); if (arg) reveal(arg); return !!arg; }
  };

  /** Enter у полі: відповідь — перевірити, «Що показати?» — показати. */
  function onEnter(e, f) {
    var arg = f.getAttribute('data-tr-f'), ask = f.hasAttribute('data-tr-ask');
    if (arg) check(arg);
    if (ask) show(asked, 'side');
    if (arg || ask) e.preventDefault();
  }

  /** Клавіша — наша: сторінка тренажера, поверх неї нічого не відкрито. */
  function ours(e) { return (e.target === document.body || e.target.closest('[data-tr]')) && $('[data-tr-main]') && !$('.modal') && !(e.ctrlKey || e.metaKey || e.altKey); }

  /* Поле відповіді, у якому ще нічого немає, — теж «поза полем»: курсор стає в нього сам. */
  function busy(f) { return !!f && (!f.hasAttribute('data-tr-f') || !!f.value); }

  function onKey(e) {
    if (!ours(e)) return;
    var f = e.target.closest('input, textarea, select'), press = e.key === ' ' && e.target.closest('button, a');
    if (e.key === 'Enter' && f) { onEnter(e, f); return; }
    if (!KEYS[e.key] || busy(f) || press) return;
    if (KEYS[e.key]()) e.preventDefault();
  }

  /* Аркуш теорії гортають і пальцем: убік, а не вниз. */
  var from = null;
  function onTouch(e) { var p = e.touches[0]; from = e.touches.length === 1 && e.target.closest('[data-tr-leaf]') ? [p.clientX, p.clientY] : null; }
  function onLift(e) {
    var p = e.changedTouches[0], dx = from ? p.clientX - from[0] : 0, dy = from ? p.clientY - from[1] : 0;
    from = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) leafBy(dx < 0 ? 1 : -1);
  }

  document.addEventListener('touchstart', onTouch, { passive: true });
  document.addEventListener('touchend', onLift);
  document.addEventListener('input', onInput);
  document.addEventListener('wheel', onWheel, true);
  document.addEventListener('focusin', onFocus);
  document.addEventListener('keydown', onKey);
  window.addEventListener('message', onMessage);

  /** Сторінку вперше видно цілою: сцена гачка — одразу, курсор — у першому полі без відповіді, але сторінка стоїть угорі: спершу
      читають умову. На дотик курсора не ставимо: виїхала б клавіатура. */
  function arrive() {
    var Q = questions()[0], f = Q && !Q.ex && !C.touchy() && field(Q, openItem(Q, 0));
    seen = page.at;
    showLeaf();
    if (f) f.focus({ preventScroll: true });
  }

  function mount() {
    if (/[$\/]/.test(page.title)) $('.hero__title').innerHTML = text(page.title);
    bring(wanted().must.concat(wanted().may), App.render);
    if (!$('[data-tr-main]')) return;
    placeScene();
    refocus(back);
    if (seen !== page.at) arrive();
  }

  /** Після кожного рендеру, на будь-якій сторінці кабінету (V.afterRender). */
  V.mountTrainer = function (route) {
    if (route.parts[0] === 'trainer') { mount(); return; }
    turnTo({ at: route.path });
    if (route.parts[0] === 'desk') fillShelf();
  };

  window.V = V;
})();
