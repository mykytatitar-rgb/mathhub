/* Тренажер у «Моє»: чи цілий прогрес.

   Запуск:  node tools/trainerstore-test.js

   Справжні store.js, recsync.js і trainer.js. Годинник стоїть на 23.12.2026 —
   це 356-й день від 01.01.2026 (у записі дні лічать від нього). */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var fails = 0, passes = 0, list = [];
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) { a = JSON.stringify(a); b = JSON.stringify(b); ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')')); }
function scenario(name, fn) { list.push({ name: name, fn: fn }); }

/* Вкладка кабінету. ls — сховище браузера: спільне в усіх його вкладок. now — годинник вкладки. */
function tab(ls, records) {
  var t = { now: Date.parse('2026-12-23T15:00:00'), ls: ls, saves: 0 }, timers = [];
  class Clock extends Date {
    constructor() { if (arguments.length) super(...arguments); else super(t.now); }
    static now() { return t.now; }
  }
  var no = function () {}, el = function () { return { appendChild: no, remove: no, style: {}, setAttribute: no }; };
  var ctx = {
    console: { log: console.log, warn: no, info: no, error: console.error }, Date: Clock,
    setTimeout: function (fn, ms) { return timers.push({ at: t.now + (ms || 0), fn: fn }); }, clearTimeout: function (id) { if (timers[id - 1]) timers[id - 1].fn = null; },
    setInterval: function () { return 0; }, clearInterval: no,
    localStorage: { getItem: function (k) { return k in ls ? ls[k] : null; }, setItem: function (k, v) { ls[k] = String(v); }, removeItem: function (k) { delete ls[k]; } },
    navigator: { onLine: true }, addEventListener: no, icon: function () { return ''; },
    document: { visibilityState: 'visible', addEventListener: no, querySelector: function () { return null; }, getElementById: el, createElement: el },
    CLOUD_CONFIG: { url: 'https://x.example', anonKey: 'k' }                 // обмін налаштовано — отже без вигаданих учнів
  };
  ctx.window = ctx;
  /* Сервер: лише те, чим записи туди й звідти їздять. */
  ctx.Cloud = {
    available: function () { return true; }, signedIn: function () { return true; }, writesBlocked: function () { return false; },
    request: function (url, o) {
      var b = o.body && JSON.parse(o.body), rows = Object.keys(records || {}).map(function (k) { return records[k]; });
      if (/save_record/.test(url)) records[b.p_kind + '/' + b.p_id] = { kind: b.p_kind, id: b.p_id, data: b.p_data, deleted: false, updated_at: new Clock().toISOString() };
      if (/delete_record/.test(url)) records[b.p_kind + '/' + b.p_id].deleted = true;
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(b ? 1 : JSON.parse(JSON.stringify(rows))); } });
    }
  };
  vm.createContext(ctx);
  ['assets/js/utils.js', 'share/engine/ops.js', 'assets/js/store.js', 'assets/js/recsync.js', 'share/engine/plot.js', 'assets/js/trainer.js']
    .forEach(function (f) { vm.runInContext(src(f), ctx, { filename: f }); });
  t.S = ctx.S; t.R = ctx.RecSync; t.T = ctx.Trainer;
  t.S.load();
  t.S.onSave(function () { t.saves++; });
  t.day = function (iso) { t.now = Date.parse(iso + 'T15:00:00'); };
  /* Інша вкладка щось зберегла — подія storage (див. watchOtherTabs у cloud.js). */
  t.sees = function () { t.R.scan(); t.S.load(); t.R.rebase(); };
  /* Минуло дві секунди: перегляд змін, відправка — у свій час, як у браузері. */
  t.rest = async function () {
    for (var end = t.now + 2000; t.now < end;) {
      t.now += 100;
      timers.forEach(function (x) { var fn = x.fn; if (fn && x.at <= t.now) { x.fn = null; fn(); } });
      await new Promise(setImmediate);
    }
  };
  t.marks = function (id) { return (t.S.trainerRec(id) || {}).t || {}; };
  return t;
}

scenario('Позначки задачі: сам, з підказкою, не вийшло; ще раз — зняти', function () {
  var t = tab({}), S = t.S;
  same([S.trainerRec('a8.1'), S.trainerRecs()], [null, {}], 'спершу запису немає');
  S.trainerMark('a8.1', '1.1', 'ok'); S.trainerMark('a8.1', '1.2', 'hint'); S.trainerMark('a8.1', '1.3', 'no');
  same(S.trainerRec('a8.1').t, { '1.1': ['ok', 356, 0, 0], '1.2': ['hint', 356, 0, 359], '1.3': ['no', 356, 0, 357] }, 'три позначки — в одному записі пункту');
  same(t.S.db().trainer.length, 1, 'запис один');
  S.trainerMark('a8.2', '2.5', 'ok');
  same(Object.keys(S.trainerRecs()).sort(), ['a8.1', 'a8.2'], 'інший пункт — інший запис');
  S.trainerMark('a8.2', '2.5', '');
  same([S.trainerRec('a8.2'), t.S.db().trainer.length], [null, 1], 'зняли єдину — запису немає зовсім');
});

scenario('Те саме вдруге — базу не переписує', function () {
  var t = tab({}), S = t.S;
  S.trainerMark('a8.1', '1.1', 'no');
  t.day('2026-12-24');
  S.trainerMark('a8.1', '1.1', 'ok');
  same(t.marks('a8.1')['1.1'], ['ok', 357, 1, 364], 'назавтра вийшло самому — ще раз за тиждень');
  var n = t.saves;
  ok(!S.trainerMark('a8.1', '1.1', 'ok'), 'того ж дня ще раз «сам» — не друга перемога поспіль');
  S.trainerRead('a8.1', true); S.trainerRead('a8.1', true);
  S.trainerWant('a8.2', true); S.trainerWant('a8.2', true);
  S.trainerWant('a8.3', false);
  same([t.saves - n, t.marks('a8.1')['1.1'], S.trainerRec('a8.3')], [2, ['ok', 357, 1, 364], null], 'записано лише два рази: теорію прочитано і «хочу наступним»');
});

scenario('Передумати щодо позначки можна скільки завгодно: рахується від тієї, що була', function () {
  var t = tab({}), S = t.S;
  S.trainerMark('a8.1', '1.3', 'no');
  t.day('2026-12-24');
  var was = { '1.3': t.marks('a8.1')['1.3'] };                     // такою її застала відкрита задача
  S.trainerMark('a8.1', '1.3', 'ok', { was: was });
  same(t.marks('a8.1')['1.3'], ['ok', 357, 1, 364], 'сам');
  S.trainerMark('a8.1', '1.3', 'hint', { was: was });
  same(t.marks('a8.1')['1.3'], ['hint', 357, 0, 360], 'ні, таки з підказкою');
  S.trainerMark('a8.1', '1.3', '', { was: was });
  same(t.marks('a8.1')['1.3'], ['no', 356, 0, 357], 'зняли — знову така, як була, і повторення не згубилось');
  S.trainerMark('a8.1', '1.3', '', { was: was });
  same(S.trainerRec('a8.1'), null, 'а зняти ту, що була, — справді зняти');
  S.trainerMark('a8.1', '1.4', 'ok', { was: { '1.4': undefined } });
  S.trainerMark('a8.1', '1.4', '', { was: { '1.4': undefined } });
  same(S.trainerRec('a8.1'), null, 'позначки не було — не стало');
});

scenario('Повторення: замість задачі дали схожу — далі повторюється та сама одна', function () {
  var t = tab({}), S = t.S;
  S.trainerMark('a8.1', '1.3', 'hint');                             // повторити 26.12
  t.day('2026-12-26');
  same(t.T.due(S.trainerRecs(), '2026-12-26'), [{ id: 'a8.1', n: '1.3' }], 'настав день');
  var was = { '1.3': t.marks('a8.1')['1.3'], '1.4': undefined };
  S.trainerMark('a8.1', '1.4', 'no', { was: was, again: '1.3' });
  same(t.marks('a8.1'), { '1.3': ['no', 359, 0, 360], '1.4': ['no', 359, 0, 0] }, 'не вийшла схожа — завтра повторити одну, а не дві');
  S.trainerMark('a8.1', '1.4', 'ok', { was: was, again: '1.3' });
  same(t.marks('a8.1'), { '1.3': ['ok', 359, 1, 366], '1.4': ['ok', 359, 0, 0] }, 'вийшла — перша самостійна, ще раз за тиждень');
  S.trainerMark('a8.1', '1.4', '', { was: was, again: '1.3' });
  same(t.marks('a8.1'), { '1.3': ['hint', 356, 0, 359] }, 'зняли — все, як було до повторення');
  S.trainerMark('a8.1', '1.3', 'ok', { was: { '1.3': t.marks('a8.1')['1.3'] }, again: '1.3' });
  same(t.marks('a8.1'), { '1.3': ['ok', 359, 1, 366] }, 'повторюють її саму — теж добре');
});

scenario('Звідки «Продовжити»: де працювали востаннє — повторення не рахується', function () {
  var t = tab({}), S = t.S;
  S.trainerMark('a8.1', '1.1', 'no');
  t.day('2026-12-24');
  S.trainerRead('g8.1', true);
  var at = S.trainerRec('a8.1').at;
  same([at.slice(0, 10), S.trainerRec('g8.1').at.slice(0, 10), S.trainerRec('g8.1').th], ['2026-12-23', '2026-12-24', 357], 'теорія теж рахується');
  t.day('2026-12-25');
  S.trainerMark('a8.1', '1.1', 'ok', { again: '1.1' });
  S.trainerWish('a8.1', 'куб у розрізі'); S.trainerWant('a8.1', true);
  same(S.trainerRec('a8.1').at, at, 'повторення й побажання місця не міняють');
  S.trainerMark('a8.1', '1.2', 'ok');
  same(S.trainerRec('a8.1').at.slice(0, 10), '2026-12-25', 'а нова задача — міняє');
});

scenario('Побажання, «Перевір себе», котрий PDF — ця книжка', function () {
  var t = tab({}), S = t.S;
  S.trainerWish('a8.1', '  куб у розрізі ');
  t.now += 1000;
  S.trainerWish('a8.1', 'гіпербола'); S.trainerWish('a8.1', 'гіпербола'); S.trainerWish('a8.1', '   ');
  same(S.trainerRec('a8.1').w.map(function (x) { return x.t; }), ['куб у розрізі', 'гіпербола'], 'те саме двічі й порожнє — не пишемо');
  S.trainerUnwish('a8.1', S.trainerRec('a8.1').w[0].at);
  same(S.trainerRec('a8.1').w.map(function (x) { return x.t; }), ['гіпербола'], 'прибрали одне');
  S.trainerUnwish('a8.1', S.trainerRec('a8.1').w[0].at);
  same(S.trainerRec('a8.1'), null, 'останнє прибрали — запису немає');
  S.trainerWish('a8.1', 'коло', '1.12');
  same(S.trainerRec('a8.1').w[0].n, '1.12', 'побажання памʼятає, біля якої задачі його лишили');
  S.trainerUnwish('a8.1', S.trainerRec('a8.1').w[0].at);
  S.trainerRead('a8.1', true); S.trainerRead('a8.1', false);
  same(S.trainerRec('a8.1'), null, '«прочитано» натиснули випадково — знімається');
  same([S.trainerSheet('a8.1', 2), S.trainerSheet('a8.1', 0), S.trainerSheet('a8.1', 2)], [true, true, false], 'аркуш теорії пройдено — пишемо раз');
  same([S.trainerRec('a8.1').pl, S.trainerRec('a8.1').at], [[2, 0], undefined], 'котрі саме; «Продовжити» це не чіпає');
  S.remove('trainer', 'a8.1');
  S.trainerRound('a8.1', ['1.4', '1.7']);
  S.trainerMark('a8.1', '1.7', 'hint', { round: true });
  same(S.trainerRec('a8.1').x, [['1.4', ''], ['1.7', 'hint']], 'у «Перевір себе» видно, що вже пройдено й як');
  S.trainerMark('a8.1', '1.4', 'no');
  same(S.trainerRec('a8.1').x, [['1.4', ''], ['1.7', 'hint']], 'розвʼязане деінде в перевірку не пишеться');
  S.trainerRound('a8.1', ['1.4']);
  S.trainerMark('a8.1', '1.4', 'no', { round: true });
  same([S.trainerRec('a8.1').x, t.marks('a8.1')['1.4']], [[['1.4', 'no']], ['no', 356, 0, 357]], 'та сама позначка того ж дня: задачу в перевірці однаково пройдено');
  S.trainerBook('a8', 'file_1');
  same([S.trainerBook('a8'), S.trainerBook('g8'), S.trainerRec('book:a8')], ['file_1', '', { id: 'book:a8', f: 'file_1' }], 'файл книжки памʼятається');
  same(t.T.due(S.trainerRecs(), '2027-01-30').map(function (x) { return x.n; }), ['1.4', '1.7'], 'і повторенням не заважає');
});

scenario('Перезавантаження й відновлення з копії', function () {
  var t = tab({});
  t.S.trainerMark('a8.1', '1.3', 'hint'); t.S.trainerRead('a8.1', true); t.S.trainerWish('a8.1', 'куб'); t.S.trainerBook('a8', 'file_1');
  var was = JSON.stringify(t.S.db().trainer);
  same(JSON.stringify(tab(t.ls).S.db().trainer), was, 'сторінку оновили — усе на місці');
  var fresh = tab({});
  fresh.S.importJSON(t.S.exportJSON());
  same(JSON.stringify(fresh.S.db().trainer), was, 'з файлу копії — теж');
  fresh = tab({});
  fresh.S.importJSON(t.S.safetyJSON());
  same(JSON.stringify(fresh.S.db().trainer), was, 'і зі щоденної страхової');
  fresh = tab({});
  fresh.S.trainerMark('a8.1', '1.9', 'ok');
  var old = JSON.parse(t.S.exportJSON()); delete old.trainer;
  fresh.S.importJSON(JSON.stringify(old));
  same(Object.keys(fresh.marks('a8.1')), ['1.9'], 'копія, старіша за тренажер, прогресу не стирає');
});

scenario('Дві вкладки й інший пристрій', async function () {
  var ls = {}, srv = {}, A = tab(ls, srv), B = tab(ls, srv), other = tab({}, srv);
  async function rest() { await A.rest(); await B.rest(); await other.rest(); }
  A.R.start(); B.R.start(); other.R.start();
  await rest();
  A.S.trainerMark('a8.1', '1.1', 'ok');
  B.sees();
  same(Object.keys(B.marks('a8.1')), ['1.1'], 'друга вкладка бачить позначку першої');
  await rest();
  B.S.trainerMark('a8.1', '1.2', 'no');
  A.sees();
  same(Object.keys(A.marks('a8.1')), ['1.1', '1.2'], 'і навпаки — нічого не затерто');
  await rest();
  await other.R.pull();
  same(Object.keys(other.marks('a8.1')), ['1.1', '1.2'], 'на іншому пристрої — те саме');
  other.S.trainerMark('a8.1', '1.3', 'ok');
  await rest();
  await A.R.pull(); await rest();
  same([Object.keys(A.marks('a8.1')), Object.keys(srv['trainer/a8.1'].data.t)], [['1.1', '1.2', '1.3'], ['1.1', '1.2', '1.3']], 'зміна звідти приходить у першу вкладку, хоч останньою запис правила друга');
  other.S.trainerMark('a8.1', '1.1', ''); other.S.trainerMark('a8.1', '1.2', ''); other.S.trainerMark('a8.1', '1.3', '');
  await rest();
  await A.R.pull(); await rest();
  same([A.S.trainerRec('a8.1'), srv['trainer/a8.1'].deleted], [null, true], 'зняте там — зникло й тут');
});

scenario('Слайди книжки — за номерами задач', async function () {
  var S = tab({}).S;
  function sl(t, kind) { return { title: t, kind: kind || 'lesson' }; }
  function order(list) { return S.inTaskOrder(list).map(function (s) { return s.title; }); }
  var three = [sl('1.10'), sl('1.1'), sl('1.84'), sl('1.9')];
  same([order(three), three[0].title], [['1.1', '1.9', '1.10', '1.84'], '1.10'], 'номер, а не рядок: 1.9 перед 1.10; сам список не чіпаємо');
  same(order([sl('10.1'), sl('2.5'), sl('2.5 — копія'), sl('2.4')]), ['2.4', '2.5', '2.5 — копія', '10.1'], 'теми теж за номером, копія — за своєю задачею');
  same(order([sl('Вступ'), sl('1.7'), sl('чернетка'), sl(''), sl('1.2')]), ['Вступ', '1.2', '1.7', 'чернетка', ''], 'свої слайди йдуть слідом за задачею, біля якої стоять');
  same(order([sl('1.7'), sl('1.9', 'hw'), sl('1.2'), sl('1.3', 'hw')]), ['1.2', '1.3', '1.7', '1.9'], 'урок і домашнє — кожен у своєму рядку');
});

list.reduce(function (p, s) {
  return p.then(function () { console.log('\n• ' + s.name); return s.fn(); }).catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
}, Promise.resolve()).then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
