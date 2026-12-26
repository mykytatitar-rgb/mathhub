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
  if (!W.BoardCore) vm.runInContext(src('share/engine/ops.js'), W, { filename: 'ops.js' });
  if (!W.Asks) vm.runInContext(src('share/engine/asks.js'), W, { filename: 'asks.js' });
  x.b.canvas.parentElement = host;
  var slides = x.slides || [x.b.slide], went = [];
  var L = W.Asks.layer(x.b, { me: me, slides: function () { return slides.map(function (s, i) { return { s: s, name: 'Слайд ' + (i + 1) }; }); },
    go: function (sl, it) { went.push(sl + ':' + it.id); x.b.setSlide(slides.filter(function (s) { return s.id === sl; })[0]); x.b.lookAt(it.a[0], it.a[1]); },
    edge: function () { return { l: 100, r: 10, t: 10, b: 80 }; }, seen: { has: function (k) { return !!seen[k]; }, add: function (k) { seen[k] = 1; } } });
  function find(s) { return host.querySelector(s); }
  return { L: L, host: host, seen: seen, went: went, find: find, text: function () { var c = find('.ask-card'); return c ? c.textContent : null; },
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

  st.L.sync(); same([st.pins(), st.L.answers()], [['is-done is-new'], [it.id]], 'в учня позначка каже «є відповідь»');
  st.find('.ask-pin').click(); ok(st.text().indexOf('бо додаємо') >= 0, 'відкрив — читає відповідь');
  same([st.pins(), st.host.querySelectorAll('textarea').length, st.L.answers()], [['is-done'], 0, []], 'прочитав — нового вже немає, відповідати нікуди');
});

/* 26.12: «мати змогу зарезолвити питання, як з боку учня, так і з мого боку». */
scenario('Вирішено — і в учня, і в репетитора; з дошки зникає, у списку лишається, можна відкрити знову', async function () {
  var x = board(), st = layer('student', x), tu = layer('tutor', x), K = x.W.BoardCore;
  function ask(v) { var it = x.b.addAsk([90, 80, 320, 220], v); it.by = 'student'; it.pubAt = 1; return it; }
  function get(it) { return x.b.items().filter(function (i) { return i.id === it.id; })[0]; }
  function waits() { return K.asks({ slides: [x.b.slide] }).map(function (q) { return q.it.v; }).join(); }
  var a = ask('перше'), b = ask('друге');
  tu.L.find(a.id); tu.press('solve'); st.L.find(b.id); st.press('solve');
  tu.L.sync(); st.L.sync();
  same([waits(), tu.pins(), st.pins(), tu.L.tally()], ['', [], [], { open: 0, answered: 0, solved: 2 }], 'обоє можуть закрити; на дошці чисто');
  tu.L.list(); ok(/Невирішених немає/.test(tu.find('.ask-list').textContent) && !/перше/.test(tu.find('.ask-list').textContent), 'у списку вирішені згорнуті');
  tu.press('more'); ok(/перше.*друге/.test(tu.find('.ask-list').textContent), 'і розгортаються');
  tu.host.querySelectorAll('[data-ask-go]')[0].click();
  same([tu.pins(), tu.find('.ask-list'), tu.host.querySelectorAll('textarea').length], [['is-done'], null, 0], 'вибрав — воно знов на дошці, картку відкрито');
  tu.press('again'); same([waits(), tu.pins()], ['перше', ['відкрите']], 'відкрили знову — знов чекає відповіді');
  tu.L.find(a.id); tu.type('ось так'); tu.press('reply'); same([waits(), K.askState(get(a))], ['', 'answered'], 'відповіли — вже не чекає');
  get(a).reAt = 5; st.L.sync(); st.L.find(a.id); st.press('again');
  same([waits(), get(a).re], ['перше', 'ось так'], '«Досі незрозуміло» — питання повертається до репетитора, відповідь на місці');
  tu.L.sync(); tu.L.find(a.id); tu.type('інакше'); tu.press('reply'); st.L.sync();
  same([waits(), st.pins()], ['', ['is-done is-new']], 'друга відповідь — знов нова для учня');
});

/* 26.12: «якщо питання не має в полі зору, тоді я маю якось бачити, як його знайти». */
scenario('Питання не на екрані: позначка на краю показує куди, список веде на інший слайд', async function () {
  var x = board(), b = x.b, other = { id: 'sl_2', items: [], bg: 'grid' };
  x.slides = [b.slide, other];
  b.scale = 1; b.cam = { x: 0, y: 0 };
  var far = b.addAsk([3000, 300, 3000, 300], 'праворуч'), up = b.addAsk([500, -900, 500, -900], 'вгорі'), near = b.addAsk([400, 300, 400, 300], 'тут');
  [far, up, near].forEach(function (i) { i.by = 'student'; });
  other.items.push({ id: 'it_o', t: 'ask', by: 'student', a: [50, 60, 70, 80], v: 'на другому' }, { id: 'it_p', t: 'ask', by: 'student', a: [0, 0, 0, 0], v: 'ще одне', re: 'є' });
  var tu = layer('tutor', x);
  function at(i) { var p = tu.host.querySelectorAll('.ask-pin')[i]; return [p.style.transform, /is-far/.test(p.getAttribute('class')), p.childNodes[1].style.transform].join(' '); }
  same(at(0), 'translate(960px,304px) true rotate(0deg) translateX(21px)', 'далеко праворуч — на правому краї, стрілка праворуч');
  same(at(1), 'translate(500px,10px) true rotate(-90deg) translateX(21px)', 'вгорі — на верхньому, стрілка вгору');
  same(at(2).split(' true')[0], 'translate(400px,304px) false ', 'те, що на екрані, — на своєму місці');
  var twin = b.addAsk([3000, 310, 3000, 310], 'поруч'); twin.by = 'student'; tu.L.sync();
  same(at(3), 'translate(960px,350px) true rotate(-1deg) translateX(21px)', 'два просяться в те саме місце краю — стають одне під одним');
  b.removeAsk(twin.id);
  b.cam = { x: 0, y: 5000 }; tu.L.sync();
  var spots = [0, 1, 2].map(function (i) { return at(i).split(')')[0]; });
  same(spots.filter(function (s, i) { return spots.indexOf(s) === i; }).length, 3, 'усі далеко — на краю не злипаються: ' + spots.join(' '));
  tu.host.querySelectorAll('.ask-pin')[0].click();
  same([tu.went, /праворуч/.test(tu.text())], [[b.slide.id + ':' + far.id], true], 'дотик веде до питання й відкриває його');
  ok(b.toScreen(3000, 300).x > 0 && b.toScreen(3000, 300).x < 1000, 'і воно вже на екрані');
  tu.L.list(); var t = tu.find('.ask-list').textContent;
  ok(/праворуч.*на другому.*ще одне/.test(t) && /Слайд 2 · є відповідь/.test(t), 'у списку — з усіх слайдів, відповіджені нижче');
  tu.host.querySelectorAll('[data-ask-go]')[3].click();
  same([b.slide.id, /на другому/.test(tu.text()), tu.find('.ask-list')], ['sl_2', true, null], 'вибрав — той слайд, відкрита картка, список сховався');
  tu.L.list(); tu.L.list(); same(tu.find('.ask-list'), null, 'вдруге — список сховано');
  var st = layer('student', x); b.setSlide(x.slides[0]); b.cam = { x: 0, y: 5000 }; st.L.sync();
  same(st.host.querySelectorAll('.is-far').length, 0, 'учневі власні питання без відповіді на край не лізуть');
  far.re = 'ось'; st.L.sync(); same(st.host.querySelectorAll('.is-far').length, 1, 'а нова відповідь — так');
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
  var tu = layer('tutor', x); tu.L.list(); tu.press('solve');
  same([it.ok, it.re, tu.pins()], [1, undefined, []], 'одне-єдине — список одразу відкриває його; вирішено без відповіді');
  tu.L.find(it.id); x.b.removeAsk(it.id); tu.L.sync(); same([tu.text(), tu.pins()], [null, []], 'питання прибрали — картка теж зникла');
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
