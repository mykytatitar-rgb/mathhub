/* Охайний почерк: написаний знак → той самий знак рівно (assets/js/handwriting.js).

   Запуск:  node tools/hand-test.js */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var T = require('./cabinet');
var same = T.same, ok = T.ok, scenario = T.scenario;
var FORMS = require('./hand-forms');

/* ---------- Сам рушій: штрих за штрихом ---------- */

/** Чиста сторінка: put(точки) — провести штрих, move(секунди) — зачекати, gone(штрих) — стерти. */
function sheet() {
  var now = 1000, FakeDate = { now: function () { return now; } };
  var ctx = { Math: Math, Date: FakeDate, Infinity: Infinity }; ctx.window = ctx;
  vm.createContext(ctx);
  ['handwriting-data.js', 'handwriting.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/', f), 'utf8'), ctx); });
  var M = ctx.Hand.memory(), P = { slide: { id: 's1', items: [] }, Hand: ctx.Hand };
  P.put = function (pts) {
    var raw = trail(pts), it = { id: 'i' + P.slide.items.length + '_' + now, d: raw, raw: raw };
    now += 400;
    P.old = M.take(it, 1, P.slide);
    P.slide.items.push(it);
    return it;
  };
  P.wait = function (ms) { now += ms; };
  P.gone = function () { [].slice.call(arguments).forEach(function (it) { P.slide.items = P.slide.items.filter(function (x) { return x !== it; }); }); };
  return P;
}
/** Ламана «x,y x,y» → точки через 3 px, як їх дає перо. */
function trail(s) {
  if (typeof s !== 'string') return s;
  var V = s.split(' ').map(function (p) { return p.split(',').map(Number); }), out = [V[0][0], V[0][1]];
  for (var i = 1; i < V.length; i++) {
    var a = V[i - 1], b = V[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (var k = 1; k <= n; k++) out.push(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
  }
  return out;
}
/** Середній знак з почерку репетитора на місці (x, y), заввишки size. */
function written(P, c, n, x, y, size) {
  var f = FORMS[n].filter(function (p) { return p.c === c; })[0].f, per = f.length / n, out = [];
  for (var i = 0; i < n; i++) out.push(f.slice(i * per, (i + 1) * per).map(function (v, k) { return v * size + (k % 2 ? y : x); }));
  return out;
}
function flat(d) { return d.every(function (v, i) { return i % 2 === 0 || Math.abs(v - d[1]) < 0.2; }); }
function plumb(d) { return d.every(function (v, i) { return i % 2 === 1 || Math.abs(v - d[0]) < 0.2; }); }
function box(d) {
  var X = d.filter(function (v, i) { return i % 2 === 0; }), Y = d.filter(function (v, i) { return i % 2; });
  return { x1: Math.min.apply(0, X), x2: Math.max.apply(0, X), y1: Math.min.apply(0, Y), y2: Math.max.apply(0, Y) };
}
function asWritten(it) { return it.d === it.raw; }

scenario('Кожен знак свого почерку впізнається і стає рівним на своєму місці', function () {
  var P = sheet(), seen = {};
  [1, 2, 3].forEach(function (n) {
    FORMS[n].forEach(function (p) {
      seen[n + p.c] = 1;
      var list = written(P, p.c, n, 300, 200, 60), neat;
      same(P.Hand.read(list), p.c, 'знак ' + p.c);
      neat = P.Hand.neat(p.c, list);
      same(neat.length, n, p.c + ': штрихів стільки ж');
      var b = box([].concat.apply([], neat));
      ok(Math.abs((b.x1 + b.x2) / 2 - 300) < 8 && Math.abs((b.y1 + b.y2) / 2 - 200) < 8, p.c + ': на тому самому місці');
      ok(Math.max(b.x2 - b.x1, b.y2 - b.y1) < 75, p.c + ': того самого розміру');
    });
  });
  '0 1 2 3 4 5 6 8 9 ( ) - | < > a b c d e n s √ Σ V N M'.split(' ').forEach(function (c) { ok(seen['1' + c], 'є зразок ' + c); });
  '+ x 7 f t k'.split(' ').forEach(function (c) { ok(seen['2' + c], 'є зразок ' + c); });
  ok(seen['3π'], 'є зразок π');
});

scenario('«+»: похилі риски стають лежачою і стоячою; «х» лишається навскіс', function () {
  var P = sheet(), a = P.put('120,80 126,130'), b = P.put('102,112 146,96');
  ok(plumb(a.d) && flat(b.d), 'хрест рівний');
  same(P.old, [a], 'про перший штрих сказано, що він змінився');
  a = P.put('420,80 426,130');
  var fresh = { id: a.id, d: a.d, raw: a.raw };
  P.slide.items[P.slide.items.length - 1] = fresh;
  P.put('402,112 446,96');
  same(P.old, [fresh], 'штрих тим часом оновився з сервера — рівняється той, що на дошці');
  a = P.put('220,80 262,132'); b = P.put('264,82 222,130');
  ok(!plumb(a.d) && !flat(b.d) && !asWritten(a) && !asWritten(b), '«х» — охайний х');
});

scenario('«=»: як би не писали — дві рівні однакові риски', function () {
  [['100,100 140,86', '102,118 142,106'], ['140,86 100,100', '104,120 140,110 144,104'], ['100,100 128,90', '112,116 136,108 146,96']].forEach(function (s) {
    var P = sheet(), a = P.put(s[0]), b = P.put(s[1]), A = box(a.d), B = box(b.d);
    ok(flat(a.d) && flat(b.d), 'рівні: ' + s);
    same([A.x1, A.x2], [B.x1, B.x2], 'одна під одною');
    ok(B.y1 > A.y1 + 8, 'не злились');
  });
});

scenario('Дві риски, але не «=»', function () {
  [['100,100 140,100', '104,150 130,112', 'друга стоїть сторч'], ['100,80 140,104', '100,100 140,124', 'обидві донизу'], ['100,134 140,100', '110,164 126,124', 'друга майже прямовисна']].forEach(function (s) {
    var P = sheet(), a = P.put(s[0]), b = P.put(s[1]);
    ok(!(flat(a.d) && flat(b.d) && !asWritten(b)), s[2]);
  });
});

scenario('Риска над цифрою — дріб, а не «=» чи «÷»', function () {
  var P = sheet(), bar = P.put('100,100 180,97');
  var two = P.put(written(P, '2', 1, 140, 135, 44)[0]);
  ok(box(two.d).y1 > 105 && !flat(two.d), 'двійка в знаменнику — двійка');
  P = sheet();
  var nine = P.put(written(P, '9', 1, 130, 60, 50)[0]);
  bar = P.put('40,100 320,104');
  P.put(written(P, '2', 1, 180, 140, 50)[0]);
  ok(Math.abs(box(nine.d).x1 - box(nine.raw).x1) < 12, 'дев\'ятка в чисельнику не зрушила');
});

scenario('«÷», «≤» і «≥»', function () {
  var P = sheet(), bar = P.put('100,100 150,94'), up = P.put('122,78 125,80'), down = P.put('128,118 131,120');
  ok(flat(bar.d), 'риска рівна');
  var U = box(up.d), W = box(down.d);
  ok(Math.abs(U.x1 + U.x2 - W.x1 - W.x2) < 0.5 && Math.abs(U.x1 + U.x2 - 250) < 0.5, 'крапки — над серединою й під нею');
  P = sheet();
  var a = P.put('150,80 104,102 148,124'), b = P.put('106,140 150,134');
  ok(flat(b.d) && !asWritten(a), '≤');
  P = sheet();
  a = P.put('100,80 146,98 102,118'); b = P.put('104,136 148,112');
  ok(flat(b.d) && !asWritten(a), '≥ із похилою рискою');
  ok(box(a.d).x2 > 140, 'і дивиться праворуч');
  P = sheet();
  a = P.put(written(P, '3', 1, 120, 100, 50)[0]); b = P.put('95,138 150,136');
  ok(box(b.d).y1 > box(a.d).y2 && P.old.length === 0, 'трійка над рискою дробу — не «≥»');
});

scenario('«±»: мінус під плюсом плюса не розбирає', function () {
  var P = sheet(), a = P.put('120,80 124,120'), b = P.put('104,102 142,98'), c = P.put('104,136 142,132');
  ok(plumb(a.d) && flat(b.d) && flat(c.d), 'усі риски рівні');
  ok(box(c.d).y1 > box(a.d).y2, 'мінус — під плюсом');
  ok(Math.abs(box(b.d).y1 - 100) < 4, 'поперечка плюса — де й була');
});

scenario('Мінус рівний лише біля знака', function () {
  var P = sheet(), dash = P.put('100,100 140,88');
  ok(asWritten(dash), 'сама риска — як провели');
  var two = P.put(written(P, '2', 1, 170, 95, 50)[0]);
  ok(flat(dash.d) && !asWritten(two), 'дописали цифру — мінус рівний');
  same(P.old, [dash], 'і про нього сказано');
  var next = P.put('205,100 240,90');
  ok(flat(next.d), 'після цифри — одразу');
  var far = P.put('600,400 640,388');
  ok(asWritten(far), 'далеко від знаків — креслення');
  ok(asWritten(P.put('150,112 250,104')), 'довга риска — теж: її рівняє дошка');
});

scenario('Рівний знак займає стільки ж місця, скільки й написаний', function () {
  var P = sheet(), two = written(P, '2', 1, 300, 200, 60)[0].map(function (v, i) { return i % 2 ? v : 300 + (v - 300) * 1.8; });
  var a = box(two), b = box(P.Hand.neat('2', [two])[0]);
  ok(Math.abs((b.x2 - b.x1) * (b.y2 - b.y1) / ((a.x2 - a.x1) * (a.y2 - a.y1)) - 1) < 0.05, 'написана широкою двійка не поменшала');
});

scenario('«х», у якого перша риска обірвалась: рівна риска — без розриву', function () {
  var three = require('./hand-samples')[0][1].slice(13, 16).map(function (s) { return s.split(' ').map(Number); });            // з логарифма, з якого й почалась скарга
  var P = sheet(), it = three.map(P.put), d = it.map(function (x) { return x.d; });
  ok(!it.some(asWritten), 'усі три штрихи рівні');
  same(d[0].slice(-2), d[2].slice(0, 2), 'друга половина починається там, де скінчилась перша');
  ok(d[0].length > 4 && d[2].length > 4, 'обидві половини — не точки');
});

scenario('Написане вдруге лишається, хоч поруч і зʼявився знак', function () {
  var P = sheet(), a = P.put(written(P, '3', 1, 120, 100, 50)[0]);
  P.gone(a);
  a = P.put(written(P, '3', 1, 122, 102, 50)[0]);
  ok(asWritten(a) && !asWritten(P.put(written(P, '2', 1, 165, 100, 50)[0])), 'двійка — рівна');
  ok(asWritten(a), 'а трійка — як написали');
});

scenario('«5» і «s»: що стоїть перед ними', function () {
  function after(before) {
    var P = sheet(), x = 100;
    before.split('').forEach(function (c) { P.put(c === '~' ? '90,100 110,70 118,120 130,76' : c === ',' ? x + ',120 ' + (x - 3) + ',126' : written(P, c, 1, x, 100, c === '0' ? 30 : 50)[0]); x += c === ',' ? 10 : 42; });
    var it = P.put(written(P, '5', 1, x, 100, 50)[0]), s = P.put(written(P, 's', 1, x + 300, 300, 50)[0]);
    return Math.abs(it.d[0] - it.d[14]) > 8 && flat(it.d.slice(0, 4)) ? '5' : 's';
  }
  same(after('c'), 's', 'c, потім s');
  same(after('c0'), 's', 'cos');
  same(after('2'), '5', '25');
  same(after('2,'), '5', '2,5');
  same(after('20'), '5', '205');
});

scenario('Одиниця над рискою дробу лишається одиницею', function () {
  var P = sheet(), one = P.put('104,84 140,60 112,110'), was = one.d;
  P.put('96,122 150,116');
  ok(one.d === was && !flat(one.d), 'не стала верхньою рискою «=»');
  P = sheet();
  one = P.put('104,86 126,56'); P.put('96,122 150,116');
  ok(!flat(one.d), 'і крута риска — теж');
});

scenario('Незрозуміле, дрібне й велике лишається, як написано', function () {
  var P = sheet();
  ok(asWritten(P.put('100,100 130,60 140,120 160,70 190,130 200,60')), 'карлючка');
  P.wait(5000);
  ok(asWritten(P.put(written(P, '0', 1, 400, 100, 8)[0])), 'крапка');
  P.wait(5000);
  ok(asWritten(P.put(written(P, '0', 1, 400, 400, 320)[0])), 'обведене коло');
  P.wait(5000);
  ok(asWritten(P.put(written(P, '0', 1, 0, 0, 60)[0].map(function (v, i) { return i % 2 ? v * 0.3 : v * 2; }))), 'сплющений овал');
});

scenario('Висока дужка — теж дужка', function () {
  var P = sheet(), it = P.put(written(P, '(', 1, 100, 300, 420)[0]);
  ok(!asWritten(it), 'на три рядки заввишки');
});

scenario('«1)» — не «D»', function () {
  [6, 14, 24].forEach(function (gap) {
    var P = sheet(), one = P.put(written(P, '1', 1, 120, 100, 60)[0]), end = P.put(written(P, ')', 1, 130 + gap, 100, 70)[0]);
    ok(box(end.d).x1 > box(one.d).x1 && one.d.length !== 4 && box(one.d).x2 - box(one.d).x1 > 8, 'одиниця з прапорцем лишилась, відступ ' + gap);
  });
});

scenario('Стрілка — не знак «більше»', function () {
  var P = sheet();
  ok(asWritten(P.put('100,100 130,112 160,90 190,104 220,100')), 'лінія');
  ok(asWritten(P.put('200,80 222,100 200,118')), 'вістря');
});

scenario('Дужку перетнули: ще писали — повернулась, як була', function () {
  var P = sheet(), a = P.put(written(P, '(', 1, 120, 100, 60)[0]);
  ok(!asWritten(a), 'дужка');
  P.put('100,70 112,118 124,76 140,130 152,90');
  same(a.d, a.raw, 'знову написане рукою');
  same(P.old, [a], 'і сказано');
});

scenario('Відмінили й написали на тому ж місці — лишається написане', function () {
  var P = sheet(), a = P.put(written(P, '5', 1, 120, 100, 50)[0]);
  ok(!asWritten(a), 'спершу рівна');
  P.gone(a);
  ok(asWritten(P.put(written(P, '5', 1, 122, 102, 50)[0])), 'удруге — як написали');
  ok(!asWritten(P.put(written(P, '3', 1, 190, 100, 50)[0])), 'сусідня — рівна');
  P = sheet();
  a = P.put('120,80 126,130'); var b = P.put('102,112 146,96');
  P.gone(a, b);
  a = P.put('120,80 126,130'); b = P.put('102,112 146,96');
  ok(asWritten(a) && asWritten(b), 'плюс із двох штрихів — теж');
  P = sheet();
  function k() { return written(P, 'k', 2, 120, 100, 60).map(P.put); }
  P.gone.apply(P, k());
  ok(k().every(asWritten), '«k» — теж, хоч друга половина й схожа на «<»');
  P = sheet();
  a = P.put(written(P, '5', 1, 120, 100, 50)[0]);
  P.gone(a); P.wait(20000);
  ok(!asWritten(P.put(written(P, '5', 1, 120, 100, 50)[0])), 'стерли давно — це вже нове');
});

scenario('Інший слайд — інша памʼять', function () {
  var P = sheet(), a = P.put(written(P, '5', 1, 120, 100, 50)[0]);
  P.slide = { id: 's2', items: [] };
  ok(!asWritten(P.put(written(P, '5', 1, 120, 100, 50)[0])), 'на тому ж місці нового слайда — рівна');
  ok(!asWritten(a), 'старий не зачеплено');
});

scenario('Штрихи з перервою — різні знаки', function () {
  var P = sheet(), a = P.put('100,100 140,86');
  P.wait(6000);
  var b = P.put('102,118 142,106');
  ok(asWritten(a) && asWritten(b), 'через шість секунд «=» не складає');
});

/** Що вийшло з кожного штриха: знак, «.» — частина наступного, «~» — як написано. */
function outcome(strokes) {
  var P = sheet(), find = P.Hand.find, said = new Map();
  P.Hand.find = function (list) {
    var R = find.apply(null, arguments);
    if (R) list.slice(-R.n).forEach(function (r, i) { said.set(r.raw, i === R.n - 1 ? R.c : '.'); });
    return R;
  };
  return strokes.map(P.put).map(function (it) { return asWritten(it) ? '~' : said.get(it.raw) || '.'; }).join(' ');
}
scenario('Справжні уривки з дошок', function () {
  require('./hand-samples').forEach(function (s, i) {
    same(outcome(s[1].map(function (d) { return d.split(' ').map(Number); })), s[0], 'уривок ' + (i + 1));
  });
});

/* ---------- Рядок ---------- */

/** Написати знаки рядком: [знак, центр x, центр y, розмір] → рамки рівних. */
function line(P, signs) { return signs.map(function (s) { return box(P.put(written(P, s[0], 1, s[1], s[2], s[3])[0]).d); }); }
function tall(b) { return b.y2 - b.y1; }
function near(a, b, by, text) { ok(Math.abs(a - b) <= by, text + ': ' + a.toFixed(2) + ' і ' + b.toFixed(2)); }

scenario('Рядок: цифри однакові заввишки й стоять на одній лінії', function () {
  var b = line(sheet(), [['2', 100, 100, 50], ['3', 145, 106, 62], ['5', 195, 95, 41], ['8', 240, 104, 57]]);
  b.slice(1).forEach(function (q, i) {
    near(tall(q), tall(b[0]), 4, 'висота ' + (i + 2));
    near(q.y2, b[0].y2, 1, 'низ ' + (i + 2));
  });
});

scenario('Рядок: степінь менший і вгорі, далі рядок — де й був', function () {
  var P = sheet(), b = line(P, [['3', 100, 100, 60], ['2', 138, 50, 44], ['5', 180, 104, 52]]);
  near(tall(b[1]) / tall(b[0]), 0.66, 0.04, 'степінь');
  ok(b[1].y2 > b[0].y1, 'не вище за основу');
  ok(b[1].y2 < (b[0].y1 + b[0].y2) / 2, 'стоїть над серединою');
  near(tall(b[2]), tall(b[0]), 1, 'наступна цифра — на весь зріст');
  near(b[2].y2, b[0].y2, 1, 'і на тій самій лінії');
  b = line(sheet(), [['3', 100, 100, 60], ['2', 138, 125, 40]]);
  near(b[1].y2 - b[0].y2, 17, 4, 'індекс — трохи нижче за рядок');
  near(tall(b[1]) / tall(b[0]), 0.66, 0.04, 'і менший');
  b = line(sheet(), [['3', 100, 100, 60], ['2', 138, 50, 44], ['5', 168, 20, 30]]);
  near((b[2].y1 + b[2].y2) / 2, 20, 3, 'над степенем — де написали');
});

scenario('Рядок: рука йде вгору — рядок за нею, без сходинок', function () {
  var signs = []; for (var i = 0; i < 9; i++) signs.push(['38256'[i % 5], 100 + i * 42, 300 - i * 9, 50]);
  var b = line(sheet(), signs);
  b.slice(1).forEach(function (q, i) { ok(b[i].y2 - q.y2 > -1 && b[i].y2 - q.y2 < 14, 'крок ' + (i + 1) + ': ' + (b[i].y2 - q.y2).toFixed(1)); });
  near(b[8].y2, 300 - 72 + 25, 14, 'останній — біля написаного');
});

scenario('Рядок: сусідній рядок, знаменник і великий напис — окремо', function () {
  var P = sheet(), b = line(P, [['3', 100, 100, 50], ['8', 104, 180, 44]]);
  near(b[1].y2, 202, 3, 'знаменник — де написали');
  near(tall(b[1]), 44, 5, 'і свого розміру');
  b = line(sheet(), [['3', 100, 100, 40], ['8', 190, 100, 110]]);
  near(tall(b[1]), 110, 10, 'утричі більша цифра — не з цього рядка');
});

scenario('Рядок: знаки не налазять один на одного', function () {
  var b = line(sheet(), [['2', 100, 100, 50], ['3', 122, 100, 50], ['8', 190, 100, 50]]);
  ok(b[1].x1 > b[0].x2, 'трійка відсунулась');
  near((b[2].x1 + b[2].x2) / 2, 190, 1, 'а далека вісімка — де й була');
});

scenario('Рядок: мінус і плюс — посередині зросту цифр', function () {
  var P = sheet(), two = P.put(written(P, '2', 1, 100, 100, 60)[0]), dash = P.put('130,112 205,104'), b = box(two.d), m = box(dash.d);
  near(m.y1, (b.y1 + b.y2) / 2, 4, 'мінус');
  ok(m.x2 - m.x1 < 60 && m.x1 > b.x2, 'не довший за цифру й не торкається її');
  P.put('240,70 242,120'); var plus = box(P.put('215,92 262,90').d);
  near((plus.y1 + plus.y2) / 2, (b.y1 + b.y2) / 2, 4, 'плюс');
});

scenario('Рядок: риска під знаком — дріб, похила збоку внизу — кома', function () {
  var P = sheet(), seven = P.put(written(P, '3', 1, 100, 100, 50)[0]), bar = P.put('78,135 122,131'), b = box(bar.d);
  ok(flat(bar.d) && Math.abs(b.y1 - 133) < 3, 'риска дробу — рівна й на своєму місці');
  P = sheet();
  seven = P.put(written(P, '3', 1, 100, 100, 50)[0]);
  var tail = P.put('132,122 114,136');
  P.put(written(P, '5', 1, 160, 100, 50)[0]);
  ok(!asWritten(seven) && asWritten(tail), 'кома — як написали');
});

scenario('Рядок: дріб після знака «=» — риска своєї довжини, «=» після дробу — навпроти риски', function () {
  var P = sheet(), b = line(P, [['2', 100, 100, 50], ['5', 162, 72, 34]]), bar = box(P.put('140,98 184,96').d);
  near(bar.x2 - bar.x1, 44, 1, 'довжина риски');
  near(bar.x1, 140, 2, 'і місце');
  line(P, [['4', 162, 124, 34]]);
  P.put('205,91 225,90'); var eq = box(P.put('205,101 225,100').d);
  near(eq.y2, 100, 6, '«=» не підскочило до чисельника');
});

scenario('Рядок: знак, вписаний між двома, не налазить на правий', function () {
  var P = sheet(), b = line(P, [['8', 100, 100, 50], ['2', 152, 100, 50]]), dash = box(P.put('117,100 133,98').d);
  ok(dash.x1 > b[0].x2 && dash.x2 < b[1].x1, 'мінус — поміж цифрами');
});

scenario('Рядок: ліворуч і далеко праворуч — інший напис', function () {
  var P = sheet(), b = line(P, [['3', 200, 100, 50], ['5', 120, 86, 50], ['8', 400, 86, 50]]);
  near(b[1].y1, 61, 2, 'лівий — де написали');
  near(b[2].y1, 61, 2, 'далекий — теж');
});

scenario('Рядок: «о» після літери — як літера, «1» — не ширша, ніж треба', function () {
  var b = line(sheet(), [['n', 100, 100, 40], ['0', 145, 102, 30]]);
  near(tall(b[1]), tall(b[0]), 4, '«о» заввишки з «n»');
  var P = sheet(); line(P, [['3', 100, 100, 50]]);
  var one = box(P.put(written(P, '1', 1, 0, 100, 50)[0].map(function (v, i) { return i % 2 ? v : 150 + v * 1.9; })).d);
  ok((one.x2 - one.x1) / tall(one) < 0.45, 'одиниця не розпласталась');
});

scenario('Рядок: знак біля невпізнаного стоїть при ньому, а не в далекому рядку', function () {
  var P = sheet(), two = P.put(written(P, '2', 1, 100, 100, 50)[0]);
  ok(asWritten(P.put('128,110 138,84 142,122 152,88 160,124 164,86')), 'карлючка');
  var up = P.put(written(P, '3', 1, 190, 84, 46)[0]), b = box(up.d);
  ok(!asWritten(up) && !asWritten(two), 'обидва знаки — рівні');
  near((b.y1 + b.y2) / 2, 84, 2, 'степінь не сповз у рядок');
});

scenario('Плюс і «=» — рівні розмірами', function () {
  var P = sheet(), a = P.put('120,70 126,130'), b = P.put('106,106 142,96'), A = box(a.d), B = box(b.d);
  ok(Math.abs((A.y2 - A.y1) - (B.x2 - B.x1)) < 0.3, 'плече плюса однакове вгору й убік');
});

/* ---------- На дошці кабінету ---------- */

function ev(x, y) { return { pointerId: 1, pointerType: 'pen', button: 0, clientX: x, clientY: y, preventDefault: function () {} }; }
function draw(d, pts) {
  var P = trail(pts);
  d.b.setTool('pen');
  d.b._pointerDown(ev(P[0], P[1]));
  for (var i = 2; i < P.length; i += 2) d.b._pointerMove(ev(P[i], P[i + 1]));
  d.b._pointerUp(ev(P[P.length - 2], P[P.length - 1]));
  return d.b.items()[d.b.items().length - 1];
}
scenario('На дошці: охайно — з першої хвилини, крок назад — звичайний', function () {
  var d = T.desk();
  ok(!!d.b.hand, 'у кабінеті увімкнено');
  draw(d, '320,280 326,330');
  draw(d, '302,312 346,296');
  var it = d.b.items();
  ok(plumb(it[0].d) && flat(it[1].d), 'плюс рівний');
  same([it[1].c, it[1].w].join(), [d.b.color, d.b.width].join(), 'колір і товщина — пера');
  d.b.undo();
  same(d.b.items().length, 1, 'крок назад прибирає один штрих');
  d.b.redo();
  same(d.b.items().length, 2, 'і повертає');
  d.b.hand = null;
  var raw = draw(d, '420,280 426,330');
  ok(!plumb(raw.d), 'вимкнено — як провели');
  d = T.desk();
  draw(d, '320,280 326,330');
  var whole = 0, render = d.b.render;
  d.b.render = function () { whole++; return render.apply(d.b, arguments); };
  draw(d, '302,312 346,296');
  ok(whole > 0, 'старий штрих змінився — дошку намальовано наново');
  d = T.desk();
  var laid = 0;
  d.b._inkAppend = function () { laid++; return true; };
  draw(d, '320,280 326,330');
  same(laid, 1, 'новий штрих лягає поверх намальованого');
  draw(d, '302,312 346,296');
  same(laid, 1, 'а коли змінився старий — ні: інакше лишився б і кривий');
  d = T.desk();
  d.b.evenLines = true;
  draw(d, '320,300 372,297');
  ok(flat(draw(d, '300,340 420,331').d), 'довга риска — рівна, як і досі');
  ok(!flat(draw(d, '430,300 445,262 452,338 470,270 490,330').d), 'карлючка — ні');
});

scenario('Перемикач «Почерк» памʼятається', function () {
  function opened(level) {
    var w = T.world();
    if (level) w.local.setItem('mathhub.handwriting', level);
    w.open(w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00'));
    var b = w.V.boardEngine();
    return [!!b.hand, b.smoothing].join();
  }
  same(opened(''), 'true,1', 'спершу — охайно');
  same(opened('2'), 'true,1', 'охайно');
  same(opened('1'), 'false,1', 'лише рівніша лінія');
  same(opened('0'), 'false,0', 'як написано');
});

T.run();
