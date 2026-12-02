/* Запобіжник старту кабінету.

   Запуск:  node tools/bootguard-test.js

   На телефоні кабінет перезавантажувався по колу й стояв білим. Звідси дві
   вимоги, перевірені тут на справжньому assets/js/bootguard.js:
   1. Самочинне перезавантаження (нова версія, оновлений код) — не частіше
      двох разів за 10 хвилин. Третє поспіль — уже коло, його не робимо.
   2. Якщо кабінет так і не намалювався, замість білого екрана — пояснення
      з текстом помилки й кнопкою скинути кеш. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } }

/* Вкладки одного браузера: спільні localStorage і BroadcastChannel, а
   sessionStorage — у кожної своя (той самий об'єкт = та сама вкладка після
   перезавантаження). kill() — вкладка впала й більше не відповідає. */
var bus = [];
function page(ls, opts) {
  opts = opts || {};
  var ss = opts.ss || {};
  var mine = [];
  var listeners = {}, timers = [], now = opts.now || 1000000;
  var main = { children: { length: opts.drawn ? 1 : 0 } };
  var shown = null;
  var body = { appendChild: function (el) { shown = el; } };
  var ctx = {
    Date: (function () { function D(t) { return new Date(t == null ? now : t); } D.now = function () { return now; }; return D; })(),
    JSON: JSON, Math: Math, String: String, Array: Array,
    console: { warn: function () {}, error: function () {} },
    navigator: { userAgent: 'test-phone' },
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i]; },
      get length() { return Object.keys(ls).length; }
    },
    sessionStorage: {
      getItem: function (k) { return k in ss ? ss[k] : null; },
      setItem: function (k, v) { ss[k] = String(v); }
    },
    BroadcastChannel: function (name) {
      var ch = this; ch.name = name; ch.onmessage = null;
      ch.postMessage = function (data) {
        bus.forEach(function (o) { if (o !== ch && o.name === name && o.onmessage) o.onmessage({ data: data }); });
      };
      bus.push(ch); mine.push(ch);
    },
    setTimeout: function (fn) { timers.push(fn); },
    setInterval: function () { return 0; },
    addEventListener: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    document: {
      readyState: 'complete',
      visibilityState: opts.hidden ? 'hidden' : 'visible',
      body: body,
      querySelector: function (s) { return s === '#main' ? main : null; },
      createElement: function () {
        var el = { style: {}, innerHTML: '', addEventListener: function () {}, querySelector: function () { return null; } };
        return el;
      },
      addEventListener: function () {}
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/bootguard.js'), 'utf8'), ctx, { filename: 'bootguard.js' });
  return {
    G: ctx.BootGuard,
    fire: function (ev, e) { (listeners[ev] || []).forEach(function (fn) { fn(e); }); },
    wait: function () { var t = timers; timers = []; t.forEach(function (fn) { fn(); }); },
    tick: function (ms) { now += ms; },
    kill: function () { bus = bus.filter(function (c) { return mine.indexOf(c) < 0; }); },
    shown: function () { return shown; }
  };
}

console.log('\n• Самочинне перезавантаження: не по колу');
var ls = {};
var p = page(ls);
ok(p.G.mayAutoReload(), 'перше — можна');
p.G.noteAutoReload();
p.tick(30000);
ok(p.G.mayAutoReload(), 'друге за пів хвилини — ще можна (оновили двічі поспіль)');
p.G.noteAutoReload();
p.tick(30000);
ok(!p.G.mayAutoReload(), 'третє за хвилину — ні: це вже коло');
var p2 = page(ls, { now: 1000000 + 60000 });
ok(!p2.G.mayAutoReload(), 'і після самого перезавантаження памʼять про коло лишається');
var p3 = page(ls, { now: 1000000 + 11 * 60000 });
ok(p3.G.mayAutoReload(), 'за 10 хвилин — знову можна');

console.log('\n• Кабінет не намалювався — не білий екран, а пояснення');
var b = page({});
b.fire('error', { message: 'Unexpected token', filename: 'https://x/assets/js/app.js?v=1', lineno: 7 });
b.wait();
var el = b.shown();
ok(!!el, 'пояснення показано');
ok(el && /Unexpected token/.test(el.innerHTML) && /app\.js/.test(el.innerHTML), 'у ньому — текст помилки й файл');
ok(el && /data-bg-reset/.test(el.innerHTML), 'є кнопка скинути кеш і перезапустити');

var fine = page({}, { drawn: true });
fine.wait();
ok(!fine.shown(), 'кабінет намалювався — нічого зайвого не показуємо');

console.log('\n• «Чорна скринька»: сторінка впала («Aw, Snap!») — наступний запуск знає, що було перед тим');
var box = {};
var s1 = page(box);
s1.G.note('завантаження файлу 93 МБ');
s1.G.note('довге завдання 4200 мс');
// вкладка впала: pagehide не настав
s1.kill();
var s2 = page(box, { drawn: true });
s2.wait();
var crash = s2.G.lastCrash();
ok(crash && crash.length >= 2, 'минулий запуск не закрився чисто — журнал його є');
ok(crash && /93 МБ/.test(crash.join('\n')), 'у журналі — що відбувалося перед падінням');
s2.wait();
ok(s2.shown() && /Минулого разу/.test(s2.shown().innerHTML), 'показано пояснення з журналом');
s2.fire('pagehide');
s2.kill();
var s3 = page(box, { drawn: true });
ok(!s3.G.lastCrash(), 'після чистого закриття — жодних пояснень');
s3.wait();
ok(!s3.shown(), 'і нічого не показано');

/* На телефоні вкладка падала без жодного великого файлу й без довгого
   завдання, яке встигло б закінчитись, — і журнал лишався порожнім, панель
   не зʼявлялась. Тепер у журналі завжди є старт, сторінки й дотики. */
console.log('\n• Падіння без нічого важкого: журнал однаково розповідає, де людина була й що натиснула');
var box2 = {};
var q1 = page(box2);
q1.fire('hashchange');
q1.fire('click', { target: { closest: function (s) { return /data-act/.test(s) ? { getAttribute: function () { return 'board-open'; }, textContent: 'Розклад' } : null; } } });
q1.kill();
var q2 = page(box2, { drawn: true });
q2.wait();
var c2 = q2.G.lastCrash();
var text = c2 ? c2.join('\n') : '';
ok(/старт/.test(text), 'у журналі — старт сторінки');
ok(/сторінка/.test(text), '— перехід на іншу сторінку');
ok(/Розклад/.test(text), '— і що саме натиснули');
q2.wait();
ok(q2.shown() && /Минулого разу/.test(q2.shown().innerHTML), 'панель зʼявляється й без важкого');

/* Скриншот 02.12: «впала» вкладка, що 50 хвилин стояла на #/desk без
   жодного дотику, — а насправді жила у фоні. Журнал був один на всі
   вкладки, і нова вкладка читала його в живої. */
console.log('\n• Інша вкладка кабінету жива — це не падіння');
bus = [];
var box3 = {};
var t1 = page(box3);
t1.G.note('сторінка #/desk');
var t2 = page(box3, { drawn: true });
t2.wait();
ok(!t2.G.lastCrash(), 'відкрили другу вкладку, перша жива й відповіла — пояснення немає');
t2.wait();
ok(!t2.shown(), 'і нічого не показано');
var t3 = page(box3, { drawn: true, hidden: true });
t3.kill();
var t4 = page(box3, { drawn: true });
t4.wait();
ok(!t4.G.lastCrash(), 'вкладка, що відкрилась у фоні й ніколи не показувалась, — не падіння');

console.log('\n• Справжнє падіння однієї з кількох вкладок');
t1.G.note('дотик: Дошка');
t1.kill();
var t5 = page(box3, { drawn: true });
t5.wait();
var c5 = t5.G.lastCrash();
ok(c5 && /Дошка/.test(c5.join('\n')), 'перша вкладка впала — показано саме її журнал');
t5.fire('pagehide');
t5.kill();
var t6 = page(box3, { drawn: true });
t6.wait();
ok(!t6.G.lastCrash(), 'показане один раз більше не повторюється');

console.log('\n• Та сама вкладка після «Aw, Snap!» (перезавантажили її саму)');
bus = [];
var box4 = {}, tab = {};
var u1 = page(box4, { ss: tab });
u1.G.note('відправка 94 МБ');
u1.kill();
var u2 = page(box4, { ss: tab, drawn: true });
u2.wait();
ok(u2.G.lastCrash() && /94 МБ/.test(u2.G.lastCrash().join('\n')), 'журнал своєї ж вкладки — показано');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
