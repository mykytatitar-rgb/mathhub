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

/* 26.12: «хочу мати змогу бачити усюди, де був учень на дошці». Сторінка щосекунди дивиться, що на екрані, і
   з позначкою «ще тут» шле весь шлях: [слайд, вигляд, скільки секунд тому почав, скільки тому кінчив]. */
console.log('• Позначка несе весь шлях, а не лише останнє місце');
var A = [0, 0, 400, 700], B = [0, 600, 400, 1300], C = [500, 0, 900, 700], here;
function watch(answer) {
  w = world(); sent = []; here = { sl: 's1', v: A };
  stop = w.V.track(function (id, device, path) { sent.push(path.map(function (p) { return p[0] + ' ' + p[1][0] + '/' + p[1][1] + ' ' + p[2] + '-' + p[3]; }).join(', ')); return answer ? answer() : Promise.resolve({ ok: true }); },
    function () { return here; });
}
function look(v, sec, sl) { here = { sl: sl || here.sl, v: v }; w.pass(sec * 1000); }
function tick() { return new Promise(function (r) { setImmediate(r); }); }
function says(want, m) { var got = sent.splice(0).join(' | '); ok(got === want, m + ' (є: ' + got + ')'); }
async function trails() {
  watch(); says('s1 0/0 0-0', 'зайшов — одразу позначка з місцем'); await tick();
  look(A, 20); look([0, 300, 400, 1000], 1); look(B, 30); look([10, 610, 410, 1310], 9);
  says('s1 0/0 60-39, s1 0/600 38-0', 'за хвилину — обидва місця; пролетів повз — не місце, зсунув на волосину — те саме'); await tick();
  look(B, 10); look(C, 1, 's2'); says('', 'щойно перейшов на інший слайд — ще мовчить');
  look(C, 2); says('s1 0/600 13-2, s2 500/0 2-0', 'затримався — одразу позначка: і звідки пішов, і де тепер'); await tick();
  look(A, 1, 's3'); look(C, 5, 's2'); says('', 'зазирнув на мить і повернувся — сервер і так знає цей слайд');
  for (var k = 0; k < 30; k++) { here = { sl: 's2', v: C.slice() }; w.pass(1000); }
  says('', 'пів хвилини штрихів репетитора на тому самому слайді — жодної зайвої позначки');
  w.hide(true); says('s2 500/0 34-0', 'сховав сторінку — остання позначка, до цієї миті'); await tick();
  look(B, 60, 's9'); says('', 'сторінка схована — не стежимо');
  w.hide(false); says('s9 0/600 0-0', 'показав знову — нове місце, схованого часу в ньому немає'); await tick();
  stop(); look(A, 120, 's1'); says('', 'після stop — тиша');

  var down = true;
  watch(function () { return down ? Promise.reject(new Error('немає мережі')) : Promise.resolve({ ok: true }); }); await tick();
  look(A, 30); look(B, 30); sent.splice(0); await tick();
  down = false; look(B, 60); says('s1 0/0 120-89, s1 0/600 89-0', 'мережі не було хвилину — місця їдуть наступною позначкою'); await tick();
  look(B, 60); says('s1 0/600 60-0', 'доїхали — вдруге не шлемо');
  down = true; await tick(); look(C, 10); w.hide(true); sent.splice(0); await tick(); w.pass(6 * 60000); down = false;
  w.hide(false); says('s1 500/0 0-0', 'повернувся пізно — це вже новий захід, давнє до нього не чіпляємо');
  watch(function () { return Promise.resolve({ ok: false }); }); await tick(); look(A, 60); sent.splice(0); await tick();
  look(A, 60); says('s1 0/0 120-0', 'сервер відповів помилкою — теж спробуємо ще');
  w = world(); sent = []; here = null;
  stop = w.V.track(function (id, device, path) { sent.push(path.length); }, function () { return here; });
  w.pass(5000); here = { sl: 's1', v: null }; w.pass(3000); says('0 | 1', 'дошка ще вантажиться — позначка без місця; зʼявилась — одразу з ним');
}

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

trails().then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
