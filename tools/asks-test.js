/* Питання учня під шматочком дошки: обвести чи торкнутись, написати, відповісти; у кабінеті — «Питання · N».

   Запуск:  node tools/asks-test.js

   26.12: «залишити можливість учням залишати нотатки, питання під будь яким шматочком дошки… і щоб я знав
   про ці нотатки». Справжні рушій дошки, asks.js і views-asks.js; підставні лише сторінка й сервер. */

'use strict';
var vm = require('vm'), minidom = require('./minidom'), D = minidom;
var cab = require('./cabinet'), ok = cab.ok, same = cab.same, scenario = cab.scenario, src = cab.src;

function ev(x, y, o) {
  return Object.assign({ clientX: x, clientY: y, pointerId: 1, button: 0, pointerType: 'mouse', preventDefault: function () {}, shiftKey: false }, o);
}
/* Дошка з одним прямокутником; asked — що вибрали інструментом «Питання». */
function board() {
  var d = cab.desk(), b = d.b, asked = [];
  b.canvas.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1000, height: 700 }; };
  b.cssW = 1000; b.cssH = 700;
  b.items().push({ id: 'it_rect', t: 'g', sh: 'rect', c: '#000', w: 2, f: '#eee', a: [100, 100, 300, 200] });
  b.opts.onAsk = function (a) { asked.push(a); };
  return { b: b, d: d, asked: asked, W: d.w.screen };
}
function pull(b, x0, y0, x1, y1, end) {
  b._pointerDown(ev(x0, y0)); b._pointerMove(ev(x1, y1)); b._pointerUp(ev(x1, y1, end));
}
function ids(list) { return list.map(function (i) { return i.id; }); }

scenario('Інструмент «Питання»: обвели — шматочок, торкнулись — точка', async function () {
  var x = board(), b = x.b;
  b.setTool('ask');
  pull(b, 320, 220, 90, 80);
  same(x.asked.pop(), [90, 80, 320, 220], 'обвели справа наліво — рамка однакова');
  same(b.selection.length, 0, 'обведене не виділяється');
  pull(b, 400, 300, 403, 301);
  same(x.asked.pop(), [400, 300, 400, 300], 'рука здригнулась на 3 px — це дотик');
  pull(b, 90, 80, 320, 220, { type: 'pointercancel' });
  same(x.asked.length, 0, 'дзвінок перервав дотик — нічого');
  b._pointerDown(ev(90, 80, { pointerType: 'touch' })); b._pointerDown(ev(400, 400, { pointerType: 'touch', pointerId: 2 }));
  b._pointerUp(ev(90, 80, { pointerType: 'touch' })); b._pointerUp(ev(400, 400, { pointerType: 'touch', pointerId: 2 }));
  same(x.asked.length, 0, 'другий палець — це масштаб, а не питання');
});

scenario('Питання не заважає писати: під ним усе доступне, а його самого не зітреш і не посунеш', async function () {
  var x = board(), b = x.b, it = b.addAsk([90, 80, 320, 220], 'чому тут плюс?');
  same([it.t, it.v, it.a.join()], ['ask', 'чому тут плюс?', '90,80,320,220'], 'питання лягло на слайд');
  same(b._hitTest(200, 150).id, 'it_rect', 'клік у шматочок бере фігуру, а не питання');
  b.setTool('select'); pull(b, 50, 50, 500, 400);
  same(ids(b.selection), ['it_rect'], 'рамка виділення — теж');
  b.selectAll(); same(ids(b.selection), ['it_rect'], 'і Ctrl+A');
  b.editAsk(it.id, { re: 'бо мінус на мінус' });
  same(b.items().filter(function (i) { return i.t === 'ask'; })[0].re, 'бо мінус на мінус', 'відповідь — у тому самому питанні');
  b.removeAsk(it.id); same(ids(b.items()), ['it_rect'], 'прибрали — решта на місці');
});

/* Шар питань на справжньому дереві. me — чия це сторінка. */
function layer(me, x) {
  var page = minidom.page(), host = page.el(), W = x.W, seen = {};
  W.document.createElement = (function (was) { return function (t) { return t === 'canvas' ? was(t) : page.el(t); }; })(W.document.createElement);
  if (!W.Asks) vm.runInContext(src('share/engine/asks.js'), W, { filename: 'asks.js' });
  x.b.canvas.parentElement = host;
  var L = W.Asks.layer(x.b, { me: me, seen: { has: function (k) { return !!seen[k]; }, add: function (k) { seen[k] = 1; } } });
  function find(s) { return host.querySelector(s); }
  return { L: L, host: host, seen: seen, find: find, text: function () { var c = find('.ask-card'); return c ? c.textContent : null; },
    pins: function () { return host.querySelectorAll('.ask-pin').map(function (p) { return p.getAttribute('class').replace('ask-pin', '').trim() || 'відкрите'; }); },
    press: function (d) { find('[data-ask-do="' + d + '"]').click(); }, type: function (t) { D.type(find('textarea'), t); } };
}

scenario('Учень питає, репетитор відповідає, учень бачить відповідь', async function () {
  var x = board(), st = layer('student', x), it;
  st.L.compose([90, 80, 320, 220]);
  st.press('send'); same(x.b.items().length, 1, 'порожнє питання не надсилається');
  st.type('  чому <b>плюс</b> 1/2?  '); st.press('send');
  it = x.b.items()[1]; same(it.v, 'чому <b>плюс</b> 1/2?', 'надіслано без зайвих пробілів');
  same([st.pins(), st.text()], [['відкрите'], null], 'під шматочком — позначка, картка закрилась');
  it.by = 'student'; it.pubAt = Date.now();

  var tu = layer('tutor', x);
  tu.L.sync(); tu.find('.ask-pin').click();
  ok(tu.text().indexOf('<b>плюс</b>') >= 0 && tu.host.innerHTML.indexOf('<b>плюс') < 0, 'чужі теги — текстом, а не розміткою');
  tu.type('бо додаємо'); tu.press('reply');
  same([it.re, it.by, tu.pins()], ['бо додаємо', 'student', ['is-done']], 'відповідь записано, питання закрите');

  st.L.sync(); same(st.pins(), ['is-done is-new'], 'в учня позначка каже «є відповідь»');
  st.find('.ask-pin').click(); ok(st.text().indexOf('бо додаємо') >= 0, 'відкрив — читає відповідь');
  same([st.pins(), st.host.querySelectorAll('textarea').length], [['is-done'], 0], 'прочитав — нового вже немає, відповідати нікуди');
});

scenario('Картка — під шматочком, а як унизу тісно — збоку: сам шматочок видно', async function () {
  var x = board(), st = layer('student', x);
  function at(a) { st.L.compose(a); return /translate\((.*)\)/.exec(st.find('.ask-card').style.transform)[1]; }
  same([at([90, 80, 320, 220]), at([90, 500, 320, 660]), at([600, 500, 980, 660])], ['90px,258px', '358px,500px', '292px,500px'], 'під ним; праворуч; ліворуч, коли праворуч край');
  x.b.cssW = 390; same(at([90, 500, 320, 660]), '82px,8px', 'телефон — угорі, над клавіатурою');
});

scenario('Набране не губиться, а нотатку без відповіді можна просто прочитати', async function () {
  var x = board(), st = layer('student', x), other = { id: 'sl_2', items: [], bg: 'grid' }, was = x.b.slide;
  st.L.compose([10, 10, 10, 10]); st.type('довге питання');
  st.L.compose([400, 300, 400, 300]); same(st.find('textarea').value, 'довге питання', 'показали інше місце — текст той самий');
  x.b.setSlide(other); st.L.sync(); same(st.text(), null, 'на іншому слайді картки немає');
  x.b.setSlide(was); st.L.sync(); same(st.find('textarea').value, 'довге питання', 'повернувся — усе на місці');
  D.key(st.find('textarea'), 'Enter', { ctrlKey: true });
  var it = x.b.items()[1]; same([it.v, it.a[0]], ['довге питання', 400], 'Ctrl+Enter надсилає');
  it.by = 'student';
  var tu = layer('tutor', x); tu.L.show(it.id); tu.press('seen');
  same([it.ok, it.re, tu.pins()], [1, undefined, ['is-done']], '«Прочитано» — без відповіді');
  tu.L.show(it.id); x.b.removeAsk(it.id); tu.L.sync(); same([tu.text(), tu.pins()], [null, []], 'питання прибрали — картка теж зникла');
});

/* Кабінет: rows — журнал дій на сервері; у hall — дошки, які дочитали. */
function inbox(o) {
  var w = cab.world(), W = w.screen, st = w.student('Вікрам'), les = w.lesson(st, '2026-12-12T12:00:00'), rows = [], urls = [], hall = [];
  W.Cloud.request = function (u) {
    urls.push(u);
    var q = new URL('https://x' + u).searchParams, after = 0, top = Infinity;
    q.getAll('id').forEach(function (v) { if (v.indexOf('gt.') === 0) after = +v.slice(3); else top = +v.slice(4); });
    var got = rows.filter(function (r) { return r.id > after && r.id <= top && (!q.get('author') || r.author === 'student'); });
    if (q.get('order') === 'id.desc') got = rows.slice(-1);
    return Promise.resolve({ ok: !o || !o.down, json: function () { return Promise.resolve(got); } });
  };
  W.BoardOps = { pull: function (id) {
    hall.push(id); if (w.stuck) return Promise.resolve(0);
    var b = w.S.getBoard(id); b._sync = { seen: rows[rows.length - 1].id };
    rows.forEach(function (r) { if (r.it && b.slides[0].items.indexOf(r.it) < 0) b.slides[0].items.push(r.it); });
    return Promise.resolve(1);
  } };
  vm.runInContext(src('assets/js/views-asks.js'), W, { filename: 'views-asks.js' });
  function ask(id, v) { var it = { id: 'it_' + id, t: 'ask', by: 'student', a: [0, 0, 9, 9], v: v, pubAt: 1000 * id }; rows.push({ id: id, board: les, author: 'student', it: it }); return it; }
  return { w: w, W: W, st: st, les: les, rows: rows, urls: urls, hall: hall, ask: ask, side: function () { return W.V.askSideItem().replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); } };
}

scenario('Кабінет знає про питання, хоч дошка й закрита', async function () {
  var x = inbox();
  x.rows.push({ id: 5, board: x.les, author: 'tutor' });
  await x.W.AskInbox.poll(); same([x.side(), x.hall], ['', []], 'питань немає — і пункту немає');
  var n = x.urls.length; await x.W.AskInbox.poll(); same(x.urls.length - n, 1, 'нічого нового — один крихітний запит');
  var it = x.ask(6, 'чому <i>так</i>?'); x.ask(7, 'а тут?');
  await x.W.AskInbox.poll(); same([x.side(), x.hall], ['Питання 2', [x.les]], 'два питання — у бічній панелі, дошку дочитано раз');
  var card = x.W.V.askDashCard(); ok(/Вікрам/.test(card) && /чому &lt;i&gt;так/.test(card), 'на «Огляді» — хто й що питає');
  ok(/2 питання/.test(x.W.V.student(x.st)), 'на картці дошки учня — теж');
  var to = x.w.goes(function () { x.W.V.askActions['ask-open'](x.les + ':it_7'); });
  same([to, x.w.S.boardStarts()[x.les]], ['#/board/' + x.les, x.w.S.getBoard(x.les).slides[0].id], 'дотик веде на дошку, одразу на той слайд');
  it.re = 'бо так'; same(x.side(), 'Питання 1', 'відповіли — лишилось одне');
});

scenario('Дошка не дочиталась — питання не губиться, а спробуємо ще', async function () {
  var x = inbox(); x.rows.push({ id: 1, board: x.les, author: 'tutor' }); await x.W.AskInbox.poll();
  x.ask(2, 'є хтось?'); x.w.stuck = true; await x.W.AskInbox.poll(); same(x.side(), '', 'мережа зникла посередині');
  x.w.stuck = false; await x.W.AskInbox.poll(); same(x.side(), 'Питання 1', 'наступного разу — є');
  var y = inbox({ down: true }); await y.W.AskInbox.poll(); same(y.side(), '', 'сервер не відповів — тихо');
});

cab.run();
