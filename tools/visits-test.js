// Облік відвідувань дошки.  node tools/visits-test.js
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var SRC = fs.readFileSync(path.join(__dirname, '../share/engine/visits.js'), 'utf8');

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

// годинник і таймери в руках тесту
function world() {
  var now = Date.parse('2026-11-25T16:00:00Z'), timers = [], seq = 0, listeners = {};
  var doc = {
    visibilityState: 'visible',
    addEventListener: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeEventListener: function (ev, fn) { listeners[ev] = (listeners[ev] || []).filter(function (f) { return f !== fn; }); }
  };
  var win = {
    document: doc, addEventListener: doc.addEventListener, removeEventListener: doc.removeEventListener,
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14) Mobile' },
    crypto: { randomUUID: function () { return 'v' + (++seq); } }
  };
  var ctx = {
    window: win, document: doc, navigator: win.navigator, crypto: win.crypto, console: console,
    Date: class extends Date { static now() { return now; } },
    setInterval: function (fn, ms) { timers.push({ fn: fn, ms: ms, next: now + ms, on: true }); return timers.length; },
    clearInterval: function (id) { if (timers[id - 1]) timers[id - 1].on = false; },
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms, next: now + ms, on: true, once: true }); return timers.length; },
    clearTimeout: function (id) { if (timers[id - 1]) timers[id - 1].on = false; },
    Math: Math, Promise: Promise
  };
  vm.runInNewContext(SRC, ctx);
  return {
    V: win.Visits,
    pass: function (ms) {
      var end = now + ms;
      for (;;) {
        var t = timers.filter(function (x) { return x.on && x.next <= end; }).sort(function (a, b) { return a.next - b.next; })[0];
        if (!t) break;
        now = t.next; t.next += t.ms;
        if (t.once) t.on = false;
        t.fn();
      }
      now = end;
    },
    hide: function (h) {
      doc.visibilityState = h ? 'hidden' : 'visible';
      (listeners.visibilitychange || []).forEach(function (f) { f(); });
    }
  };
}

console.log('• Візит: позначка при вході й раз на хвилину');
var w = world(), sent = [];
var stop = w.V.track(function (id, device) { sent.push(id + ':' + device); return Promise.resolve(); });
ok(sent.length === 1 && sent[0] === 'v1:телефон', 'при вході — одразу, з пристроєм (є: ' + sent.join() + ')');
w.pass(3 * 60000);
ok(sent.length === 4 && sent.every(function (s) { return s.indexOf('v1:') === 0; }), '3 хв — ще три позначки того самого візиту');

console.log('• Сховали ненадовго — той самий візит; надовго — новий');
var before = sent.length;
w.hide(true);
ok(sent.length === before + 1 && sent[before].indexOf('v1:') === 0, 'сховали — одразу остання позначка: тривалість до цієї миті, а не до минулої хвилини (є: ' + (sent.length - before) + ')');
before = sent.length;
w.pass(5 * 60000);
ok(sent.length === before, 'поки сторінка схована — позначок немає (час не набігає)');
w.hide(false);
ok(sent[sent.length - 1].indexOf('v2:') === 0, 'повернулись за 5+ хв — новий візит');
w.hide(true); w.pass(60000); w.hide(false);
ok(sent[sent.length - 1].indexOf('v2:') === 0, 'повернулись за хвилину — той самий візит');

console.log('• Вийшли з дошки — більше нічого не шле');
stop();
before = sent.length;
w.pass(10 * 60000); w.hide(true); w.hide(false);
ok(sent.length === before, 'після stop — тиша');

/* 16.12: «хочу мати змогу бачити, де саме учень був на дошці». Позначка
   «ще тут» несе слайд, тож перейшов на інший — позначка трохи згодом, щоб і
   коротка зупинка лишилась у сліді; гортав швидко — одна. */
console.log('• Перейшов на інший слайд — позначка за 3 с, гортав швидко — одна');
w = world(); sent = [];
stop = w.V.track(function (id) { sent.push(id); return Promise.resolve(); });
before = sent.length;
stop.nudge(); w.pass(1000); stop.nudge(); w.pass(1000); stop.nudge();
w.pass(2999);
ok(sent.length === before, 'гортає — ще не шле (є: ' + (sent.length - before) + ')');
w.pass(1);
ok(sent.length === before + 1, 'зупинився на 3 с — одна позначка (є: ' + (sent.length - before) + ')');
w.hide(true); before = sent.length;           // сховав — остання позначка вже пішла
stop.nudge(); w.pass(10000);
ok(sent.length === before, 'сторінка схована — нічого не шле');
w.hide(false); before = sent.length;          // показали знову — позначка одразу, як і була
stop.nudge(); w.hide(true);
w.pass(10000);
ok(sent.length === before + 1, 'перейшов і одразу сховав — одна позначка, остання; відкладена вже не йде (є: ' + (sent.length - before) + ')');
w.hide(false); before = sent.length;
stop(); stop.nudge(); w.pass(10000);
ok(sent.length === before, 'після stop — тиша');

/* 17.12 (огляд коду): на живому уроці кожен штрих репетитора перемальовує той
   самий слайд у учня — і це теж «місце змінилось». Позначка — лише коли слайд
   справді інший, ніж той, що вже знає сервер; інакше година уроку — уп'ятеро
   більше запитів і записів. */
console.log('• Той самий слайд перемальовано — позначок немає; справді інший — одна');
w = world(); sent = [];
var here = 'A';
stop = w.V.track(function () { sent.push(here); return Promise.resolve(); }, function () { return here; });
before = sent.length;
for (var k = 0; k < 20; k++) { stop.nudge(); w.pass(5000); }
ok(sent.length - before === 1, 'сто секунд штрихів на тому самому слайді — лише звичайна щохвилинна позначка (є: ' + (sent.length - before) + ')');
here = 'B'; before = sent.length;
stop.nudge(); w.pass(3000);
ok(sent.slice(before).join() === 'B', 'перейшов на інший слайд — одна позначка, уже з ним (є: ' + sent.slice(before).join() + ')');
here = 'A'; stop.nudge(); w.pass(1000); here = 'B'; stop.nudge(); w.pass(5000);
ok(sent.length === before + 1, 'зазирнув на мить і повернувся — сервер і так знає цей слайд, позначки немає (є: ' + (sent.length - before) + ')');
stop();

/* 22.12: рамка «тут був учень» показувала вигляд з останньої щохвилинної
   позначки, а не той, що учень бачив, ідучи зі слайда: наблизив задачу 3 і за
   пів хвилини перейшов далі — на рамці весь слайд. Тепер перехід одразу несе
   те, що було на екрані останньої миті, а новий слайд — за 3 с, як і був. */
console.log('• Пішов зі слайда — одразу позначка з тим, що бачив там востаннє');
w = world(); sent = []; here = 'A';
stop = w.V.track(function (id, device, at) {
  sent.push(at ? 'пішов ' + at.sl + ' ' + at.v.join('/') : 'тут ' + here);
  return Promise.resolve();
}, function () { return here; });
function since() { return sent.slice(before).join(', '); }
before = sent.length;
here = 'B'; stop.nudge({ sl: 'A', v: [1, 2, 3, 4] });
ok(since() === 'пішов A 1/2/3/4', 'одразу — слайд, з якого пішов, і те, що там бачив (є: ' + since() + ')');
w.pass(3000);
ok(since() === 'пішов A 1/2/3/4, тут B', 'за 3 с — новий слайд (є: ' + since() + ')');
before = sent.length;
here = 'C'; stop.nudge({ sl: 'B', v: [5, 6, 7, 8] }); w.pass(1000);
here = 'D'; stop.nudge({ sl: 'C', v: [9, 9, 10, 10] }); w.pass(3000);
ok(since() === 'пішов B 5/6/7/8, тут D', 'прогортав крізь C — про C жодної, сервер його й не знає (є: ' + since() + ')');
before = sent.length;
stop.nudge({ sl: 'D', v: [0, 0, 5, 5] }); w.pass(5000);
ok(since() === '', 'той самий слайд перемальовано (штрих репетитора) — нічого (є: ' + since() + ')');
here = 'E'; stop.nudge({ sl: 'D', v: [2, 2, 3, 3] }); w.pass(1000);
here = 'D'; stop.nudge({ sl: 'E', v: [0, 0, 1, 1] }); w.pass(5000);
ok(since() === 'пішов D 2/2/3/3', 'зазирнув на мить і повернувся — лише те, що бачив, ідучи (є: ' + since() + ')');
before = sent.length;
w.hide(true); stop.nudge({ sl: 'D', v: [1, 1, 2, 2] });
ok(since() === 'тут D', 'сховав сторінку — остання позначка з тим, де він; більше нічого (є: ' + since() + ')');
w.hide(false); before = sent.length;
stop(); here = 'F'; stop.nudge({ sl: 'D', v: [1, 1, 2, 2] });
ok(since() === '', 'після stop — тиша (є: ' + since() + ')');

console.log('• Пристрій і тривалість');
ok(w.V.deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)') === 'компʼютер', 'Windows — компʼютер');
ok(w.V.deviceOf('Mozilla/5.0 (iPad; CPU OS 17_0)') === 'планшет', 'iPad — планшет');
ok(w.V.minutes('2026-11-25T16:00:00Z', '2026-11-25T16:49:30Z') === 50, 'тривалість у хвилинах, з округленням');
ok(w.V.minutes('2026-11-25T16:00:00Z', '2026-11-25T16:00:00Z') === 1, 'зайшов і вийшов — щонайменше хвилина');

console.log('• Підсумок для картки учня');
var rows = [
  { lesson_id: 'L2', who: 'student', device: 'телефон', started_at: '2026-11-25T09:00:00Z', last_at: '2026-11-25T09:20:00Z' },
  { lesson_id: 'L2', who: 'student', device: 'телефон', started_at: '2026-11-24T16:02:00Z', last_at: '2026-11-24T16:51:00Z' },
  { lesson_id: 'L2', who: 'tutor', device: 'компʼютер', started_at: '2026-11-24T15:58:00Z', last_at: '2026-11-24T16:52:00Z' },
  { lesson_id: 'L1', who: 'student', device: 'телефон', started_at: '2026-10-01T10:00:00Z', last_at: '2026-10-01T10:10:00Z' },
  { lesson_id: 'X', who: 'student', device: 'телефон', started_at: '2026-11-24T10:00:00Z', last_at: '2026-11-24T11:00:00Z' }
];
var s = w.V.summary(rows, ['L1', 'L2'], Date.parse('2026-11-25T12:00:00Z'));
/* Дошка одна на всі уроки (12.12.26): візити різних днів — під одним уроком,
   тож розкладаємо їх за днями, а не за уроками. */
ok(s.days.map(function (g) { return g.day; }).join() === '2026-11-25,2026-11-24,2026-10-01', 'по днях, свіжіші вище, чужого учня немає (є: ' +
  s.days.map(function (g) { return g.day; }).join() + ')');
ok(s.days[1].visits[0].who === 'tutor' && s.days[1].visits[1].who === 'student', 'у межах дня — за часом входу');
ok(s.days[1].visits[1].min === 49, 'тривалість візиту учня (є: ' + s.days[1].visits[1].min + ')');
ok(s.month.student === 69 && s.month.studentVisits === 2, 'за 30 днів учень — 69 хв, 2 візити (давній і чужий не рахуються)');
ok(s.month.tutor === 54, 'за 30 днів ви — 54 хв');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
