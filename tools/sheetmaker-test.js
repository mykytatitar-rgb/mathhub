/* Аркуш на дошку: з виділеного й з ролика.

   Запуск:  node tools/sheetmaker-test.js

   Справжні кабінет, дошка й sheetmaker.js (cabinet.js). Підставні: розпізнавач, набір формул
   (Beamer, Sheet), читання файлів і сховище картинок — «аркушем» тут є кожна частина відповіді між «|». */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var LINK = 'https://www.youtube.com/watch?v=-a-9CF4IFUk&t=10080s';

function desk() {
  var d = cab.desk(), w = d.w, x = w.screen;
  w.forms();
  x.App.need = function () { return Promise.resolve(); };
  x.Sheet = { pages: function (t) { return t.split('|').filter(Boolean).map(function (s) { return { title: s, blocks: [], look: 'sheet' }; }); }, svg: function (p) { return { h: p.title.length * 100 }; }, pack: function (p) { return d.pack ? d.pack(p) : p; } };
  x.Beamer = { ready: function () { return Promise.resolve(); }, render: function (p) { d.drawn.push(p.h); return Promise.resolve({}); } };
  x.ImgStore.ingest = function () { return Promise.resolve({ key: 'k' + d.drawn.length, w: 1000, h: 500 }); };
  d.drawn = []; d.sent = []; d.drafts = []; d.says = { lines: ['один', '|', 'два'] };
  d.theory = [];
  w.V.readBoard = function (ask) {
    if (ask.mode === 'study') { d.theory.push(ask); return new Promise(function () {}); }     // «Розбір» — study-test.js
    if ('draft' in ask) { d.drafts.push(ask); return d.checks instanceof Error ? Promise.reject(d.checks) : Promise.resolve(d.checks || { lines: ask.draft.split('\n') }); }
    d.sent.push(ask); return d.says instanceof Error ? Promise.reject(d.says) : Promise.resolve(d.says);
  };
  x.SheetCheck = { faults: function (p) { d.looked = p; return d.finds.length ? d.finds.shift() : []; } };
  d.finds = [];
  d.M = x.SheetMaker; d.B = x.Board;
  d.b.cssW = 1000; d.b.cssH = 700;
  /** Покласти на слайд і виділити. */
  d.pick = function (items) { items.forEach(function (it) { d.b.items().push(it); }); d.b.setSelection(items); return items; };
  d.sheets = function () { return d.b.items().filter(function (it) { return it.tx; }); };
  return d;
}
function pic(x, y, k) { return { id: 'p' + x + '_' + y, t: 'i', k: k || 'фото', r: 1, a: [x, y, x + 100, y + 100] }; }
function ink(x, y) { return { id: 's' + x + '_' + y, t: 'p', c: '#000', w: 2, d: [x, y, x + 20, y + 20] }; }

scenario('Час і посилання', function () {
  var M = desk().M;
  same(['2:48:00', '168', '168s', '2h48m', '2:48', '0', '', 'абв', '2:', '1:2:3:4'].map(M.seconds), [10080, 168, 168, 10080, 168, 0, null, null, null, null], 'час пишуть по-різному');
  same([10080, 168, 5, 3601].map(M.clock), ['2:48:00', '2:48', '0:05', '1:00:01'], 'показуємо, як YouTube');
  var url = 'https://www.youtube.com/watch?v=-a-9CF4IFUk';
  same([LINK, 'https://youtu.be/-a-9CF4IFUk?si=q&t=2h48m', 'https://m.youtube.com/watch?app=desktop&v=-a-9CF4IFUk', ' https://youtube.com/live/-a-9CF4IFUk?t=60 '].map(M.video),
    [{ url: url, from: 10080 }, { url: url, from: 10080 }, { url: url, from: 0 }, { url: url, from: 60 }], 'усі види посилань');
  same(['https://example.com/watch?v=-a-9CF4IFUk', 'див. ' + LINK, 'https://www.youtube.com/@channel', '', null, 'https://youtu.be/-a-9CF4IFUkx'].map(M.video), [null, null, null, null, null, null], 'решта — просто текст');
});

scenario('Знімки: кожна картинка окремо, з написаним на ній', function () {
  var d = desk(), a = pic(0, 0), b = pic(500, 0), on = ink(520, 20), off = ink(0, 900), edge = ink(90, 90);
  function names(items) { return d.M.shots(items, d.B.itemBounds).map(function (s) { return s.map(function (it) { return it.id; }); }); }
  same(names([on, b, off, a, edge]), [[b.id, on.id], [a.id, edge.id], [off.id]], 'порядок картинок — як клали; решта — останньою');
  same(names([on, off]), [[on.id, off.id]], 'самий рукопис — одним знімком');
  same(names([pic(0, 0, 'х'), pic(50, 0, 'у'), ink(60, 20)]).map(function (s) { return s.length; }), [2, 1], 'написане на двох одразу — раз');
});

scenario('Виділив знімки, натиснув «Аркуш» — оформлене праворуч', function () {
  var d = desk();
  d.pick([pic(0, 0), pic(120, 0)]);
  d.b.items().push(ink(700, 50));                         // праворуч уже щось є
  d.w.V.boardActions['board-sheet']();
  same(d.w.V.boardBusy(), true, 'поки читає — кнопка зайнята');
  d.w.V.boardActions['board-sheet']();
  return d.w.wait(1).then(function () {
    same([d.sent.length, d.sent[0].mode, d.sent[0].images.length], [1, 'sheet', 2], 'один запит, два знімки');
    var s = d.sheets();
    same([s.map(function (it) { return it.tx.title; }), d.drawn], [['один', 'два'].map(function (t, i) { return ['один\n', '\nдва'][i]; }), [500, 500]], 'два аркуші однакової висоти');
    same(s.map(function (it) { return it.a[0]; }), [760, 760 + 550 + 40], 'на вільному місці, один за одним');
    same([s[0].a[1], s[0].a[2] - s[0].a[0]], [0, 550], 'угорі — врівень із виділеним; ширина — трохи більша за пів екрана');
    same([d.w.V.boardBusy(), d.b.selection.length], [false, 2], 'готово, аркуші виділені');
    var left = (760 - d.b.cam.x) * d.b.scale;
    ok(left > 110 && left < 300, 'видно їх, і перший не під панеллю інструментів: ' + Math.round(left));
    d.b.undo();
    same(d.sheets().length, 0, 'один крок назад прибирає все');
  });
});

scenario('Поки читав, людина поїхала деінде — екран не смикаємо; те саме вдруге — читаємо наново', function () {
  var d = desk();
  d.pick([pic(0, 0)]);
  d.M.fromSelection();
  d.b.cam = { x: 5000, y: 5000 };
  return d.w.wait(1).then(function () {
    same([d.b.cam.x, d.sheets().length], [5000, 2], 'аркуші лягли, екран на місці');
    ok(/праворуч/.test(d.w.toasts[d.w.toasts.length - 1]), 'і сказано де');
    d.b.setSelection([d.b.items()[0]]);
    d.M.fromSelection();
    return d.w.wait(1);
  }).then(function () { same([d.sent.length, d.sheets().length], [2, 4], 'вдруге натискають, коли перший аркуш не влаштував'); });
});

/* Ctrl+V: text — текст у буфері, files — картинки, at — де стоїть курсор. → чи спинили звичайну вставку */
function paste(w, text, files, at) {
  var stopped = 0, items = (files || []).map(function (f) { return { type: f.type, getAsFile: function () { return f; } }; });
  w.pastes.slice().forEach(function (fn) { fn({ target: at, clipboardData: { items: items, getData: function () { return text || ''; } }, preventDefault: function () { stopped++; } }); });
  return stopped;
}
function shot(name) { return { name: name, type: 'image/png' }; }
/* Картинка з буфера чи файлу: якою її прочитали — видно з розмірів полотна. */
function readable(d, size) {
  d.w.screen.createImageBitmap = function (f) { return f.bad ? Promise.reject(new Error('bad')) : Promise.resolve({ width: size[0], height: size[1], name: f.name }); };
}
function thumbs(f) { return f.root.querySelectorAll('.photo-thumb').length; }

scenario('Кнопка «Аркуш» угорі: вікно, куди вставляють скріни', function () {
  var d = desk(), w = d.w, f;
  readable(d, [3200, 1000]);
  w.V.boardActions['board-sheet-open']();
  same([w.shown.length, w.shown[0].title], [1, 'Аркуш із розвʼязанням'], 'відкрилось вікно');
  f = w.form();
  same([thumbs(f), f.shows('[data-when]')], [0, false], 'порожнє; час питає лише для відео');
  same([f.save(), d.sent.length], [false, 0], 'нічого не дали — не пускає');
  ok(/скріни або/.test(w.toasts[w.toasts.length - 1]), 'і каже, що дати');
  same(paste(w, '', [shot('a'), shot('b')]), 1, 'Ctrl+V — перехопило вікно');
  return w.wait(1).then(function () {
    same([thumbs(f), d.b.items().length], [2, 0], 'скріни у вікні, а не на дошці під ним');
    f.press('[data-del="0"]');
    same(thumbs(f), 1, 'зайвий прибрано');
    f.save();
    return w.wait(1);
  }).then(function () {
    same([d.sent.length, d.sent[0].mode, d.sent[0].images.length, d.sheets().length], [1, 'sheet', 1, 2], 'пішов той, що лишився; аркуші на дошці');
    same(paste(w, '', [shot('c')]), 1, 'вікно закрите —');
    return w.wait(1);
  }).then(function () { same(d.sent.length, 1, 'далі Ctrl+V знову кладе на дошку'); });
});

scenario('Скріни: великі зменшуються, не картинка — пояснено, биту не губимо мовчки', function () {
  var d = desk(), w = d.w, made = [], real = w.screen.document.createElement, f;
  w.screen.document.createElement = function (n) { var c = real.call(this, n); if (n === 'canvas') made.push(c); return c; };
  readable(d, [3200, 1000]);
  w.V.boardActions['board-sheet-open']();
  f = w.form();
  made.length = 0;
  w.screen.F.pickFiles = function (done) { done([shot('a'), { name: 'v.mp4', type: 'video/mp4' }]); };
  f.press('[data-add]');
  return w.wait(1).then(function () {
    same([thumbs(f), made.map(function (c) { return [c.width, c.height]; })], [1, [[1600, 500]]], 'картинку взято, найбільший бік — 1600');
    ok(/посилання/.test(w.toasts[w.toasts.length - 1]), 'про відео сказано: ' + w.toasts[w.toasts.length - 1]);
    readable(d, [300, 200]);
    made.length = 0;
    w.screen.F.pickFiles = function (done) { done([shot('s'), Object.assign(shot('x'), { bad: true })]); };
    f.press('[data-add]');
    return w.wait(1);
  }).then(function () {
    same([thumbs(f), made.map(function (c) { return c.width; })], [2, [300]], 'малу не розтягуємо, ціла з пари лишилась');
    ok(/не вдалося/i.test(w.toasts[w.toasts.length - 1]), 'про биту сказано');
  });
});

scenario('Виділене на дошці — уже у вікні; готовий аркуш удруге не читаємо', function () {
  var d = desk(), w = d.w, f;
  d.b.items().push(ink(9000, 0));                          // далі на дошці є ще щось
  d.pick([pic(0, 0), pic(120, 0)]);
  w.V.boardActions['board-sheet-open']();
  f = w.form();
  same(thumbs(f), 2, 'обидва виділені знімки');
  f.save();
  return w.wait(1).then(function () {
    same([d.sent[0].images.length, d.sheets()[0].a[0]], [2, 260], 'аркуші — праворуч від виділеного');
    w.V.boardActions['board-sheet-open']();                  // виділені щойно покладені аркуші
    same(thumbs(w.form()), 0, 'аркуші самі себе не переписують');
    w.V.boardBusy(true);
    w.V.boardActions['board-sheet-open']();
    ok(w.shown.length === 2 && /ще/.test(w.toasts[w.toasts.length - 1]), 'поки читає — друге вікно не відкриваємо й кажемо чому');
  });
});

scenario('Забагато скрінів чи без входу — вікно лишається, нічого не пропадає', function () {
  var d = desk(), w = d.w, f, many = [];
  readable(d, [10, 10]);
  for (var i = 0; i < 13; i++) many.push(shot('s' + i));
  w.V.boardActions['board-sheet-open']();
  f = w.form();
  paste(w, '', many);
  return w.wait(1).then(function () {
    same([f.save(), d.sent.length, thumbs(f)], [false, 0, 13], '13 — не пускає');
    ok(/12/.test(w.toasts[w.toasts.length - 1]), 'і каже, скільки можна');
    f.press('[data-del="0"]');
    var was = w.screen.Cloud.signedIn;
    w.screen.Cloud.signedIn = function () { return false; };
    same(f.save(), false, 'без входу — теж');
    w.screen.Cloud.signedIn = was;
    f.save();
    return w.wait(1);
  }).then(function () { same(d.sent[0].images.length, 12, '12 — пішли'); });
});

scenario('Відео: посилання в те саме вікно або просто на дошку', function () {
  var d = desk(), w = d.w, f;
  same([paste(w, 'просто текст'), w.shown.length], [0, 0], 'звичайний текст дошка не чіпає');
  same([paste(w, LINK), w.shown.length], [1, 1], 'посилання на дошку — те саме вікно');
  f = w.form();
  same([f.get('link'), f.shows('[data-when]'), f.shows('[data-pics]')], [LINK, true, false], 'посилання вже вписане; питає час, а не скріни');
  same([f.get('from'), f.text('[data-said="from"]'), f.text('[data-said="to"]')], ['2:48:00', '2 год 48 хв', ''], 'час узято з посилання і сказано словами');
  f.type('to', '2:48');
  same(f.text('[data-said="to"]'), '2 хв 48 с', '«2:48» — це хвилини, і це видно');
  same([f.save(), d.sent.length], [false, 0], 'кінець раніше за початок — не пускає');
  f.type('to', '3:11:00');
  f.save();
  return w.wait(1).then(function () {
    same(d.sent, [{ mode: 'sheet', video: { url: 'https://www.youtube.com/watch?v=-a-9CF4IFUk', from: 10080, to: 11460 } }], 'іде лише адреса й час');
    same(d.sheets().length, 2, 'аркуші на дошці');
    same(d.theory, [{ mode: 'study', video: d.sent[0].video }], 'теорія з того самого уривка — у «Розбір»');
    d.b.setSelection([d.sheets()[0]]);
    d.b.copySelection();
    paste(w, LINK);
    same([w.shown.length, d.sheets().length], [1, 3], 'скопіював на дошці — вставляється воно, а не старе посилання');
    d.B.clipboard = null;
    paste(w, LINK);
    same(w.shown.length, 2, 'нічого не копіював — знову питає');
    f = w.form();
    f.type('from', '');
    f.save();
    return w.wait(1);
  }).then(function () { same(d.sent[1].video, { url: 'https://www.youtube.com/watch?v=-a-9CF4IFUk', from: 0, to: 0 }, 'порожньо — з початку, кінець знайде сам'); });
});

scenario('У вікні: посилання й скріни не змішуються — діє дане останнім', function () {
  var d = desk(), w = d.w, f;
  readable(d, [10, 10]);
  w.V.boardActions['board-sheet-open']();
  f = w.form();
  paste(w, '', [shot('a')]);
  return w.wait(1).then(function () {
    same([paste(w, LINK), f.get('link'), f.shows('[data-pics]')], [1, LINK, false], 'вставив посилання будь-де у вікні — воно в полі, скріни сховано');
    paste(w, '', [shot('b')]);
    return w.wait(1);
  }).then(function () {
    same([f.get('link'), f.shows('[data-pics]'), thumbs(f), f.shows('[data-when]')], ['', true, 2, false], 'вставив скрін — знову скріни');
    var at = f.root.querySelector('[name="link"]');
    at.matches = function () { return true; };
    same([paste(w, LINK, [], at), f.get('link')], [0, ''], 'курсор у полі — вставляє сам браузер, двічі не впишеться');
    f.type('link', 'youtube приклад');
    same([f.save(), d.sent.length], [false, 0], 'не посилання — не пускає');
    ok(/YouTube/.test(w.toasts[w.toasts.length - 1]), 'і каже чому');
    f.type('link', 'https://youtu.be/-a-9CF4IFUk?t=60');
    same(f.get('from'), '1:00', 'вписав руками — час теж із посилання');
    paste(w, '', [Object.assign(shot('x'), { bad: true })]);
    return w.wait(1);
  }).then(function () {
    same(f.get('link'), 'https://youtu.be/-a-9CF4IFUk?t=60', 'бита картинка посилання не стирає');
  });
});

scenario('Здалеку аркуш не стає велетенським', function () {
  var d = desk();
  d.b.scale = 0.08;                                         // уся дошка на екрані, як 29.12
  d.pick([pic(0, 0)]);
  d.M.fromSelection();
  return d.w.wait(1).then(function () { var a = d.sheets()[0].a; same(a[2] - a[0], 1100, 'завширшки як звичайний знімок на дошці'); });
});

scenario('Не вийшло: сказано чому, дошка ціла', function () {
  var d = desk(), n;
  d.pick([pic(0, 0)]);
  n = d.b.items().length;
  d.says = new Error('busy');
  d.M.fromSelection();
  return d.w.wait(1).then(function () {
    ok(/ліміт/.test(d.w.toasts[d.w.toasts.length - 1]), 'ліміт — так і каже');
    d.says = { lines: [''] };
    d.M.fromSelection();
    return d.w.wait(1);
  }).then(function () {
    ok(/розібрати/.test(d.w.toasts[d.w.toasts.length - 1]), 'порожньо — теж');
    same([d.b.items().length, d.w.V.boardBusy()], [n, false], 'на дошці нічого зайвого, кнопка вільна');
    d.w.screen.Cloud.signedIn = function () { return false; };
    d.M.fromSelection();
    same(d.sent.length, 2, 'без входу нічого не шлемо');
  });
});

scenario('Дошку закрили, поки читав: повернувся, натиснув — аркуш одразу', function () {
  var d = desk(), lesson = d.w.lesson(d.w.student('Перший'), '2026-12-13T12:00:00');
  function press() { d.w.open(lesson); d.b = d.w.V.boardEngine(); return d.M.make({ images: ['той самий'] }, null); }
  press();
  d.w.leave();
  return d.w.wait(1).then(function () { press(); return d.w.wait(1); }).then(function () {
    same([d.sent.length, d.sheets().length], [1, 2], 'прочитане не пропало й удруге не читалось');
  });
});

scenario('Прочитане перевіряється вдруге, перш ніж лягти на дошку', function () {
  var d = desk();
  d.pick([pic(0, 0)]);
  d.checks = { lines: ['виправлено'] };
  d.M.fromSelection();
  return d.w.wait(1).then(function () {
    same(d.drafts, [{ mode: 'sheet', draft: 'один\n|\nдва', faults: [] }], 'перевіряти йде сам текст');
    same(d.sheets().map(function (it) { return it.tx.title; }), ['виправлено'], 'на дошці — перевірене');
    d.b.setSelection([d.b.items()[0]]);
    d.M.fromSelection();
    return d.w.wait(1);
  }).then(function () {
    same([d.sent.length, d.drafts.length, d.sheets().length], [2, 2, 2], 'удруге — нове читання й нова перевірка');
    d.checks = new Error('busy');
    d.pick([pic(900, 900, 'інше')]);
    d.b.selection[0].a = [900, 900, 950, 1000];
    d.M.make({ images: ['інше'] }, null);
    return d.w.wait(1);
  }).then(function () {
    same(d.sheets().length, 4, 'перевірити не вийшло — прочитане не пропадає');
    ok(d.w.toasts.some(function (t) { return /звірте/.test(t); }), 'і сказано звірити самому');
  });
});

scenario('Числа не сходяться — моделі кажемо, що саме; лишилось — кажемо людині', function () {
  function fault(s) { return { say: s, tell: 'tell ' + s }; }
  function run(finds) {
    var d = desk();
    d.finds = finds;
    d.pick([pic(0, 0)]);
    d.M.fromSelection();
    return d.w.wait(1).then(function () { return [d.drafts.map(function (q) { return q.faults; }), d.w.toasts.filter(function (t) { return /Звірте/.test(t); }), d.sheets().length]; });
  }
  return run([[fault('А')], []]).then(function (r) {
    same(r, [[['tell А']], [], 2], 'виправила з першого разу — тихо');
    return run([[], [fault('Б')], []]);
  }).then(function (r) {
    same(r, [[[], ['tell Б']], [], 2], 'зламала сама — ще одна спроба');
    return run([[fault('А')], [fault('Б')], [fault('В'), fault('Г')]]);
  }).then(function (r) {
    same(r, [[['tell А'], ['tell Б']], ['err: Звірте розвʼязання: В'], 2], 'третьої немає: аркуш на дошці, а де звірити — сказано');
  });
});

scenario('Напівпорожні аркуші лягають разом', function () {
  var d = desk();
  d.pack = function (pages) { return [Object.assign({}, pages[0], { title: pages.length + ' в одному' })]; };
  d.pick([pic(0, 0)]);
  d.M.fromSelection();
  return d.w.wait(1).then(function () { same(d.sheets().map(function (it) { return it.tx.title; }), ['2 в одному'], 'один замість двох'); });
});

scenario('Дошку закрили чи перегорнули слайд', function () {
  var d = desk();
  d.pick([pic(0, 0)]);
  d.M.fromSelection();
  d.w.V.boardActions['board-slide-add']();                 // порожній слайд: у куті екрана — точка (−500; −350)
  return d.w.wait(1).then(function () {
    same(d.sheets().map(function (it) { return it.a.slice(0, 2); })[0], [-460, -310], 'інший слайд — аркуші лягають на відкритий, у кут екрана');
    d.b.setSelection([d.sheets()[0]]);
    d.says = { lines: ['три'] };
    d.b.items().push(ink(0, 0));
    d.b.setSelection([d.b.items()[2]]);
    d.M.fromSelection();
    d.w.leave();
    return d.w.wait(1);
  }).then(function () {
    ok(/поверніться/.test(d.w.toasts[d.w.toasts.length - 1]), 'закрили — нічого не пропало: ' + d.w.toasts[d.w.toasts.length - 1]);
    var one = d.w.lesson(d.w.student('Перший'), '2026-12-13T12:00:00'), two = d.w.lesson(d.w.student('Другий'), '2026-12-13T13:00:00');
    d.w.open(one);
    d.b = d.w.V.boardEngine();
    d.says = { lines: ['чотири'] };
    d.pick([pic(0, 0, 'інше')]);
    d.b.selection[0].a = [0, 0, 77, 77];
    d.M.make({ images: ['тільки для першого'] }, null);
    d.w.open(two);
    d.b = d.w.V.boardEngine();
    return d.w.wait(1);
  }).then(function () { same(d.sheets().length, 0, 'на дошку іншого учня чужий аркуш не лягає'); });
});

scenario('Зменшена картинка: тонкі мінуси й риски дробів не зникають', function () {
  var d = desk(), x = d.w.screen, cv;
  x.Image = function () { var me = this; me.naturalWidth = me.naturalHeight = 100; setTimeout(function () { me.onload(); }, 0); };
  d.B.imageSource = function () { return Promise.resolve('https://example.test/a.png'); };
  return d.B.preloadImages([{ items: [pic(0, 0)] }]).then(function () {
    cv = d.B.renderToCanvas({ items: [pic(0, 0)] }, 50);
    same(cv.getContext('2d').imageSmoothingQuality, 'medium', 'полотно зменшує згладжуючи, а не через піксель');
  });
});

scenario('Кнопка є там, де є що оформлювати', function () {
  var d = desk(), bar = d.w.live('[data-sel-bar]');
  function has(items) { d.b.items().length = 0; d.pick(items); d.w.V.boardBusy(false); return bar.innerHTML.indexOf('board-sheet') >= 0; }
  same([has([ink(0, 0)]), has([pic(0, 0)]), has([{ id: 'r', t: 'r', c: '#000', w: 2, a: [0, 0, 9, 9] }])], [true, true, false], 'рукопис, знімок — так; прямокутник — ні');
  has([pic(0, 0)]);
  ok(/data-act="board-sheet"[^>]*>.*?Аркуш/.test(bar.innerHTML), 'і підписана словом, а не самим значком');
});

cab.run();
