/* Перевірка запису в Google Календар (gcal.js) без справжнього Google.

     node tools/gcal-test.js

   Справжні utils.js, store.js і gcal.js — у vm на демо-даних; сервер — справжні
   функції calendar_* з server/src/rpc.js над базою в памʼяті. Скрипт для Google,
   який кабінет видає репетиторові (GCal.scriptCode), виконується тут же проти
   імітації Apps Script (CalendarApp, UrlFetchApp, ScriptApp…). Так перевіряється
   весь шлях: увімкнули, вставили код, натиснули Run — і далі щохвилини. */

'use strict';

var fs = require('fs');
var path = require('path');
var vm = require('vm');
var crypto = require('crypto');

var HOME = 'https://server.test';
var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

/* ---------- Імітація Apps Script ---------- */

function appsScript(server) {
  var cals = {}, seq = 0, props = {};
  function Cal(name) {
    var id = 'cal' + (++seq) + '@group.calendar.google.com';
    var events = {};
    var c = {
      events: events,
      getId: function () { return id; },
      getName: function () { return name; },
      createEvent: function (title, s, e, o) {
        var eid = 'ev' + (++seq) + '@google.com';
        /* Як у справжньому Google: видалена подія (руками в календарі чи
           скриптом) лишається доступною через getEventById, але будь-яка
           правка її кидає. 16.12.2026 саме це зупинило запис у кабінета. */
        function alive(fn) {
          return function () {
            if (ev.deleted) throw new Error('The calendar event does not exist or it has already been deleted.');
            return fn.apply(null, arguments);
          };
        }
        var ev = {
          title: title, start: s, end: e, desc: (o && o.description) || '', loc: (o && o.location) || '', deleted: false,
          getId: function () { return eid; },
          getStartTime: function () { return ev.start; },
          getEndTime: function () { return ev.end; },
          getTitle: function () { return ev.title; },
          isRecurringEvent: function () { return !!ev.recurring; },
          // повтор цілком: усі його події мають той самий id
          getEventSeries: function () {
            return { deleteEventSeries: function () {
              Object.keys(events).forEach(function (k) { if (events[k].getId() === eid) events[k].deleted = true; });
            } };
          },
          setTime: alive(function (a, b) { ev.start = a; ev.end = b; }),
          setTitle: alive(function (t) { ev.title = t; }),
          setDescription: alive(function (d) { ev.desc = d; }),
          setLocation: alive(function (l) { ev.loc = l; }),
          deleteEvent: alive(function () { ev.deleted = true; })
        };
        events[eid] = ev;
        return ev;
      },
      /* Як руками в Google: «Repeat weekly» на події — вона стає повтором
         із тим самим id, і в календарі зʼявляються її копії щотижня. */
      makeWeekly: function (ev, weeks) {
        ev.recurring = true;
        for (var k = 1; k < weeks; k++) {
          var copy = Object.assign({}, ev, {
            start: new Date(ev.start.getTime() + k * 7 * 86400000),
            end: new Date(ev.end.getTime() + k * 7 * 86400000)
          });
          copy.getStartTime = (function (x) { return function () { return x.start; }; })(copy);
          copy.getEndTime = (function (x) { return function () { return x.end; }; })(copy);
          events[ev.getId() + '#' + k] = copy;
        }
      },
      getEventById: function (eid) { return events[eid] || null; },
      // а getEvents віддає лише живі події, що перетинають проміжок
      getEvents: function (a, b) {
        return Object.keys(events).map(function (k) { return events[k]; })
          .filter(function (ev) { return !ev.deleted && ev.start < b && ev.end > a; });
      }
    };
    cals[id] = c;
    return c;
  }
  var g = {
    CalendarApp: {
      getCalendarById: function (id) { return cals[id] || null; },
      createCalendar: function (name) { return Cal(name); }
    },
    PropertiesService: {
      getScriptProperties: function () {
        return {
          getProperty: function (k) { return k in props ? props[k] : null; },
          setProperty: function (k, v) { props[k] = String(v); },
          deleteProperty: function (k) { delete props[k]; },
          getProperties: function () { return Object.assign({}, props); }
        };
      }
    },
    LockService: { getScriptLock: function () { return { tryLock: function () { return !g.busy; }, releaseLock: function () {} }; } },
    ScriptApp: {
      getProjectTriggers: function () { return g.alarms.slice(); },
      deleteTrigger: function (t) { g.alarms.splice(g.alarms.indexOf(t), 1); },
      newTrigger: function (fn) {
        return { timeBased: function () { return { everyMinutes: function (n) { return { create: function () {
          g.alarms.push({ every: n, getHandlerFunction: function () { return fn; } });
        } }; } }; } };
      }
    },
    /* Справжні функції сервера (server/src/rpc.js) — без входу, як і прийде Google. */
    UrlFetchApp: { fetch: function (url, o) {
      g.trips++;
      if (g.offline) throw new Error('Address unavailable');
      if (url !== HOME + '/rest/v1/rpc/calendar_pull' || !o.muteHttpExceptions || o.contentType !== 'application/json') throw new Error('не та адреса: ' + url);
      var r = server.ask('calendar_pull', JSON.parse(o.payload), null);
      return { getResponseCode: function () { return r.status; }, getContentText: function () { return r.text; } };
    } },
    Utilities: {
      DigestAlgorithm: { MD5: 'md5' }, Charset: { UTF_8: 'utf8' },
      computeDigest: function (alg, s) { return Array.from(crypto.createHash('md5').update(s, 'utf8').digest()); },
      base64Encode: function (bytes) { return Buffer.from(bytes.map(function (b) { return b & 255; })).toString('base64'); }
    },
    console: { log: function () {} },
    JSON: JSON, Date: Clock, Object: Object, Number: Number, String: String
  };
  function Clock(a) { return arguments.length ? new Date(a) : new Date(Clock.now()); }
  Clock.now = function () { return Date.now() + g.later; };
  g.cals = cals; g.props = props; g.alarms = []; g.trips = 0; g.later = 0;
  return g;
}

/* ---------- Кабінет ---------- */

function cabinet(server) {
  var ls = {};
  var el = function () { return { appendChild: function () {}, remove: function () {}, style: {}, setAttribute: function () {} }; };
  var ctx = {
    console: { log: console.log, warn: function () {}, info: function () {}, error: console.error },
    setTimeout: setTimeout, clearTimeout: clearTimeout, setInterval: function () { return 0; }, clearInterval: function () {},
    Promise: Promise, JSON: JSON, Math: Math, Date: Date, Object: Object, Array: Array, Uint8Array: Uint8Array,
    String: String, Number: Number, RegExp: RegExp, Error: Error, Intl: Intl,
    isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
    encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent,
    crypto: crypto.webcrypto,
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i] || null; },
      get length() { return Object.keys(ls).length; }
    },
    navigator: { onLine: true },
    document: { addEventListener: function () {}, querySelector: function () { return null; }, getElementById: el, createElement: el },
    addEventListener: function () {},
    icon: function () { return ''; }
  };
  ctx.window = ctx;
  ctx.RecSync = { KINDS: ['students', 'lessons', 'payments', 'homeworks', 'progress', 'roadmap', 'desk', 'materials', 'notes', 'mathmap', 'stumap', 'meta'],
                  mark: function () {}, markDeleted: function () {} };
  ctx.Rates = { get: function () { return 40; }, forDate: function () { return 40; }, isHistoric: function () { return true; }, isFresh: function () { return true; } };
  ctx.online = true; ctx.logged = true;
  ctx.Cloud = {
    available: function () { return true; }, signedIn: function () { return ctx.logged; }, base: function () { return HOME; },
    request: function (at, o) {
      if (!ctx.online) return Promise.reject(new TypeError('Failed to fetch'));
      var r = server.ask(at.replace('/rest/v1/rpc/', ''), JSON.parse(o.body), 'me');
      return Promise.resolve({ ok: r.status < 300, status: r.status, json: function () { return Promise.resolve(JSON.parse(r.text)); } });
    }
  };
  vm.createContext(ctx);
  vm.runInContext(src('assets/js/utils.js'), ctx, { filename: 'utils.js' });
  vm.runInContext(src('assets/js/store.js'), ctx, { filename: 'store.js' });
  vm.runInContext(src('assets/js/gcal.js'), ctx, { filename: 'gcal.js' });
  ctx.S.load();
  return ctx;
}

/* Скрипт, який кабінет видає репетиторові, — у його власному «Google». */
function deploy(code, g) {
  var sb = Object.assign({}, g);
  vm.createContext(sb);
  vm.runInContext(code, sb, { filename: 'apps-script.gs' });
  return sb;
}

/* ---------- Сервер ---------- */

var parts;                                 // модулі сервера: завантажуються раз, перед сценаріями
function loadServer() {
  var at = function (f) { return import(require('url').pathToFileURL(path.join(ROOT, 'server', f)).href); };
  return Promise.all([at('src/rpc.js'), at('src/db.js'), at('test/nodesql.js')]).then(function (m) { parts = m; });
}
function fresh() {
  var q = parts[2].nodeSql(), db = new parts[1].Db(q.sql, q.tx);
  return { db: db, puts: 0, ask: function (fn, args, who) {
    if (fn === 'calendar_put') this.puts++;
    try { return parts[0].rpc(db, fn, args, { caller: who, ownerId: 'me' }); }
    catch (e) { return { status: e.status || 500, text: JSON.stringify({ message: e.message }) }; }
  } };
}

/* Репетитор: кабінет, його Google і сервер між ними. */
function tutor() {
  var server = fresh(), c = cabinet(server), g = appsScript(server), t = { server: server, c: c, S: c.S, G: c.GCal, g: g };
  t.paste = function () { t.script = deploy(c.GCal.scriptCode(), g); };          // вставив код і зберіг
  t.minute = function (n) { for (var i = 0; i < (n || 1); i++) g.alarms.forEach(function (a) { t.script[a.getHandlerFunction()](); }); };
  t.lesson = function (name, days, hhmm) {
    var st = t.S.add('students', { name: name, grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
    return t.S.add('lessons', { studentId: st.id, date: isoIn(days, hhmm), status: 'planned', duration: 60 });
  };
  t.named = function (name) { return events(g).filter(function (e) { return e.title === name; }); };
  t.kind = function () { return c.GCal.look().then(function (s) { return s.kind; }); };
  /** Увімкнув, вставив код, натиснув Run — і минуло стільки хвилин, щоб ліг увесь розклад. */
  t.connect = function () { return c.GCal.enable().then(function () { t.paste(); t.script.start(); t.minute(10); }); };
  /** Кабінет поклав зміни, минула хвилина. */
  t.sync = function () { return c.GCal.push().then(function () { t.minute(); }); };
  return t;
}
function at(e) { return e && e.start.getTime(); }
function ms(days, hhmm) { return new Date(isoIn(days, hhmm)).getTime(); }

var fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); } }
function same(a, b, msg) { ok(a === b, msg + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')')); }
var queue = [];
function scenario(name, fn) { queue.push({ name: name, fn: fn }); }

function pad(n) { return ('0' + n).slice(-2); }
function isoIn(days, hhmm) {
  var d = new Date(); d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + hhmm;
}
function weekday(iso) { var d = new Date(iso); return d.getDay() === 0 ? 7 : d.getDay(); }
function events(g) {
  var all = [];
  Object.keys(g.cals).forEach(function (id) {
    var c = g.cals[id];
    Object.keys(c.events).forEach(function (k) { if (!c.events[k].deleted) all.push(c.events[k]); });
  });
  return all;
}
/* Годинник під контролем тесту: «хвилина» кабінету минає миттєво. */
function fakeClock(ctx) {
  var now = 0, seq = 0, timers = [];
  ctx.setTimeout = function (fn, ms) { var id = ++seq; timers.push({ id: id, at: now + (ms || 0), fn: fn }); return id; };
  ctx.clearTimeout = function (id) { timers = timers.filter(function (t) { return t.id !== id; }); };
  function settle() { return new Promise(function (r) { setImmediate(r); }); }
  return {
    run: function (ms) {
      var end = now + ms;
      function step() {
        return settle().then(function () {
          timers.sort(function (a, b) { return a.at - b.at || a.id - b.id; });
          var t = timers[0];
          if (!t || t.at > end) { now = end; return; }
          timers.shift(); now = t.at; t.fn();
          return step();
        });
      }
      return step();
    }
  };
}

scenario('Що їде в календар: уроки у вікні, постійний розклад далі за заповнене, без скасованих', function () {
  var c = cabinet(fresh()), S = c.S;
  var iso = isoIn(50, '16:20');                        // далі за межу заповнення (28 днів)
  var st = S.add('students', { name: 'Слот', grade: '9 клас', price: 500, currency: 'UAH',
    schedule: [{ day: weekday(iso), time: '16:20' }] });
  var cancelled = S.add('lessons', { studentId: st.id, date: isoIn(3, '12:00'), status: 'cancelled' });
  var b = c.GCal.build();
  var ids = b.events.map(function (e) { return e.id; });
  ok(ids.indexOf(cancelled.id) < 0, 'скасованого немає');
  var tpl = b.events.filter(function (e) { return e.id.indexOf('tpl_' + st.id + '_') === 0; });
  ok(tpl.length >= 10, 'постійний розклад — на 12 тижнів уперед (' + tpl.length + ')');
  ok(tpl.every(function (e) { return e.title === 'Слот'; }), 'назва — імʼя учня');
  // коли урок слота справді створиться — номер той самий: у календарі не задвоїться
  S.fillStudentTemplate(st.id, 60);
  var made = S.db().lessons.filter(function (l) { return l.studentId === st.id && l.fromTemplate; })
    .map(function (l) { return l.id; });
  ok(made.length > 0 && made.every(function (id) { return ids.indexOf(id) >= 0; }), 'створені уроки — ті самі події');
  same(c.GCal.build().events.length, b.events.length, 'після заповнення подій стільки ж');
});

scenario('Урок, створений руками на час слота й перенесений, не лишає фантома на старому місці', function () {
  var c = cabinet(fresh()), S = c.S;
  var iso = isoIn(3, '16:40');
  var st = S.add('students', { name: 'Ручний', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  var l = S.add('lessons', { studentId: st.id, date: iso, status: 'planned' });     // без fromTemplate
  S.update('students', st.id, { schedule: [{ day: weekday(iso), time: '16:40' }] });
  S.db().fillUntil = undefined;
  S.autoFillTemplates();                                                            // межа заповнення
  S.update('lessons', l.id, { date: isoIn(4, '17:00') });                           // перетягнули
  var at = c.GCal.build().events.filter(function (e) { return e.start === new Date(iso).toISOString(); });
  same(at.length, 0, 'на старому місці в календарі нічого');
});

scenario('Заплановане архівного учня в календар не йде', function () {
  var c = cabinet(fresh()), S = c.S;
  var st = S.add('students', { name: 'Архівний', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  var l = S.add('lessons', { studentId: st.id, date: isoIn(5, '10:00'), status: 'planned', topic: 'Тема' });
  S.update('students', st.id, { archived: true });
  ok(c.GCal.build().events.every(function (e) { return e.id !== l.id; }), 'урок архівного — не в календарі');
});

/* 30.12.2026: «знову не працює гугл календар, лагодь». Утретє Google закрив адресу скрипта
   («Хто має доступ: усі» злітає), а кабінет стукав саме туди. Тепер скрипт приходить сам. */
scenario('Увімкнув, вставив код, натиснув Run — уроки в календарі; розгортати нічого не треба', function () {
  var t = tutor(), l = t.lesson('Роман', 2, '18:00');
  same(t.G.status().kind, 'off', 'спершу вимкнено');
  return t.G.enable().then(t.kind).then(function (k) {
    same(k, 'never', 'увімкнули — чекаємо на скрипт');
    t.paste(); ok(!t.script.doPost && !t.script.doGet, 'адреси для сторонніх у скрипта немає');
    same(/^function (\w+)/m.exec(t.G.scriptCode())[1], 'start', 'у списку функцій Google перша — start');
    t.script.start();
    same(t.g.alarms.map(function (a) { return a.getHandlerFunction() + a.every; }).join(), 'tick1', 'далі — сам, щохвилини');
    same(events(t.g).length, 60, 'перший захід — порція: сотні подій поспіль Google не любить');
    return t.kind();
  }).then(function (k) {
    same(k, 'soon', 'картка: решта в дорозі');
    t.minute(10);
    var n = t.G.build().events.length;
    same(events(t.g).length, n, 'усі уроки вікна — у календарі (' + n + ')');
    same(at(t.named('Роман')[0]), ms(2, '18:00'), 'урок Романа на своєму місці');
    same(Object.keys(t.g.cals).map(function (id) { return t.g.cals[id].getName(); }).join(), 'Уроки · Вектор', 'окремий календар');
    return t.kind();
  }).then(function (k) {
    same([k, t.G.status().n].join(), 'ok,' + t.G.build().events.length, 'картка: працює, стільки ж уроків');
    t.script.start(); same(t.g.alarms.length, 1, 'Run удруге — будильник однаково один');
    t.S.update('lessons', l.id, { date: isoIn(3, '19:00') });        // перетягнули картку
    return t.G.push();
  }).then(function () {
    same(t.G.status().kind, 'soon', 'перенесли — зміна в дорозі, картка знає це й без запиту');
    t.minute();
    same(t.named('Роман').map(at).join(), String(ms(3, '19:00')), 'за хвилину — одна подія на новому місці');
    t.S.update('lessons', l.id, { status: 'cancelled' });
    return t.sync().then(t.kind);
  }).then(function (k) {
    same([k, t.named('Роман').length].join(), 'ok,0', 'скасований зник');
  });
});

scenario('Змінили, поки попередній розклад ще їхав, — на сервер ліг останній', function () {
  var t = tutor(), l = t.lesson('Швидкий', 2, '18:00');
  return t.connect().then(function () {
    t.S.update('lessons', l.id, { date: isoIn(3, '10:00') }); t.G.push();
    t.S.update('lessons', l.id, { date: isoIn(4, '11:00') });
    return t.sync();
  }).then(function () { same(t.named('Швидкий').map(at).join(), String(ms(4, '11:00')), 'у Google — остання зміна'); });
});

scenario('Нічого не змінилось — розклад двічі не возимо', function () {
  var t = tutor();
  return t.connect().then(function () {
    var puts = t.server.puts;
    return t.G.push().then(function (r) {
      same([r, t.server.puts - puts].join(), 'true,0', 'кабінет не кладе те саме');
      var trips = t.g.trips, listed = 0, cal0 = t.g.cals[Object.keys(t.g.cals)[0]], real = cal0.getEvents;
      cal0.getEvents = function (a, b) { listed++; return real(a, b); };
      t.minute(5); same([t.g.trips - trips, listed].join(), '5,0', 'скрипт лише питає, календаря не чіпає');
      return t.G.push(true).then(function () { same(t.server.puts - puts, 1, '«Оновити зараз» — кладе'); });
    });
  });
});

scenario('Старе підключення (з адресою скрипта): розклад уже чекає на сервері, лишилось замінити код', function () {
  var t = tutor(), secret = t.G.secret();
  t.S.db().tutor.gcal = { secret: secret, url: 'https://script.google.com/macros/s/OLD/exec' };
  t.c.fetch = function () { throw new Error('за старою адресою більше не ходимо'); };
  same(t.G.enabled(), true, 'лишається ввімкненим');
  return t.G.push().then(t.kind).then(function (k) {
    same(k, 'never', 'картка просить вставити код');
    return t.connect();
  }).then(t.kind).then(function (k) {
    same(k, 'ok', 'працює');
    same(JSON.stringify(t.S.db().tutor.gcal), JSON.stringify({ secret: secret, on: 1 }), 'секрет той самий, стара адреса зникла');
  });
});

scenario('Події, що вже стояли від старого скрипта, не двояться', function () {
  var t = tutor();
  return t.connect().then(function () {
    var n = events(t.g).length;
    delete t.g.props.seen;                                    // той самий проєкт у Google, новий код: записи про події є, а «seen» ще ні
    t.paste(); t.script.start(); t.minute(5);
    same(events(t.g).length, n, 'стільки ж подій');
  });
});

scenario('Скрипт зник, мовчить чи старий — картка каже, що саме', function () {
  var t = tutor();
  function aged(min) { t.server.db.run('update calendar_feed set seen_at = ?', new Date(Date.now() - min * 60000).toISOString()); }
  return t.connect().then(function () { aged(10); return t.kind(); }).then(function (k) {
    same(k, 'ok', 'десять хвилин тиші — ще не біда');
    aged(16); return t.kind();
  }).then(function (k) {
    same(k, 'lost', 'шістнадцять — уже так');
    ok(t.G.status().at instanceof t.c.Date, 'і видно, відколи');
    t.minute(); return t.kind();
  }).then(function (k) {
    same(k, 'ok', 'прийшов — знову працює');
    var seen = JSON.parse(t.g.props.seen); seen.v = 3; t.server.ask('calendar_pull', { p_token: t.G.secret(), p_have: seen.sig, p_seen: seen }, null);
    return t.kind();
  }).then(function (k) { same(k, 'stale', 'старий код'); });
});

scenario('Сервера немає — кабінет спробує ще, скрипт спитає за хвилину', function () {
  var t = tutor(), clock = fakeClock(t.c);
  return t.connect().then(function () {
    t.lesson('Вітер', 2, '18:00');
    t.c.online = false; t.g.offline = true;
    return t.G.push().then(function (r) {
      same([r, t.G.status().kind].join(), 'false,err', 'кабінет каже, що не дійшло: ' + t.G.status().note);
      t.minute(2); same(t.named('Вітер').length, 0, 'скрипт не падає');
      t.c.online = true; t.g.offline = false;
      return clock.run(60000);
    }).then(function () {
      t.minute(); same(t.named('Вітер').length, 1, 'звʼязок повернувся — урок у календарі сам');
      return t.kind();
    }).then(function (k) {
      same(k, 'ok', 'і картка знову спокійна');
    });
  });
});

scenario('Старт кабінету й кожне збереження — розклад їде сам; без входу — нікуди', function () {
  var t = tutor(), clock = fakeClock(t.c);
  t.c.logged = false; t.G.secret(); t.S.db().tutor.gcal.on = 1;
  t.G.start();
  return clock.run(5000).then(function () {
    same([t.server.puts, t.G.status().kind].join(), '0,login', 'незалогінена копія кабінету чужого календаря не чіпає');
    t.c.logged = true; t.lesson('Збережений', 3, '12:00');
    return clock.run(1000);
  }).then(function () {
    same(t.server.puts, 0, 'зміни йдуть пачкою');
    return clock.run(2000);
  }).then(function () { same(t.server.puts, 1, 'дві секунди тиші — розклад на сервері'); });
});

scenario('На сервері розкладу немає (базу відновили) — картка кладе його знову', function () {
  var t = tutor();
  return t.connect().then(function () {
    t.server.db.run('delete from calendar_feed');
    return t.kind();
  }).then(function () { t.minute(); return t.kind(); }).then(function (k) { same(k, 'ok', 'і скрипт знову забирає'); });
});

scenario('Вимкнули — код більше нічого не дістане, а Run каже, що робити', function () {
  var t = tutor();
  return t.connect().then(function () { return t.G.disconnect(); }).then(function () {
    same([t.G.enabled(), t.G.status().kind].join(), 'false,off', 'вимкнено');
    var n = events(t.g).length; t.minute(); same(events(t.g).length, n, 'події лишились');
    var said = ''; try { t.script.start(); } catch (e) { said = e.message; }
    ok(/Скопіюйте код у кабінеті ще раз/.test(said), 'Run: ' + said);
    return t.connect();
  }).then(t.kind).then(function (k) { same(k, 'ok', 'увімкнули знову'); });
});

scenario('Історія поза вікном лишається, а давній урок, перенесений у вікно, — та сама подія', function () {
  var t = tutor(), day = 86400000, now = Date.now();
  t.paste();
  function plan(shift, list) {
    var from = now + (shift - 7) * day;
    return t.script.sync({ from: new Date(from).toISOString(), to: new Date(from + 91 * day).toISOString(), events: list.map(function (x) {
      var s = now + x[1] * day; return { id: x[0], start: new Date(s).toISOString(), end: new Date(s + 3600000).toISOString(), title: x[2], desc: '', location: '' };
    }) });
  }
  function did(r) { return [r.created, r.updated, r.deleted].join('/'); }
  same(did(plan(0, [['a', 1, 'A'], ['b', 2, 'B']])), '2/0/0', 'дві нові');
  same(did(plan(0, [['a', 1, 'A'], ['b', 2, 'B']])), '0/0/0', 'повтор — жодної зміни');
  same(did(plan(0, [['a', 1, 'A2'], ['b', 2, 'B']])), '0/1/0', 'назва — одна правка');
  same(did(plan(20, [])), '0/0/0', 'за двадцять днів обидві — вже історія, не прибираємо');
  same(did(plan(20, [['a', 25, 'A3']])) + ' ' + events(t.g).length, '0/1/0 2', 'давню подію пересунуто, нової не створено');
});

scenario('Календар чи подію прибрали руками в Google — за годину все на місці знову', function () {
  var t = tutor(), total;
  return t.connect().then(function () {
    total = events(t.g).length;
    Object.keys(t.g.cals).forEach(function (id) { delete t.g.cals[id]; });
    t.minute(); same(events(t.g).length, 0, 'щохвилини календаря не перечитуємо');
    t.g.later = 3700000; t.minute(10); same(events(t.g).length, total, 'за годину — новий календар з усіма');
    events(t.g)[0].deleteEvent(); t.g.later *= 2; t.minute(); same(events(t.g).length, total, 'і одну видалену — теж');
  });
});

scenario('Збій запису про подію не плодить копій, а картка каже, що завадило', function () {
  var t = tutor(), real = t.g.PropertiesService.getScriptProperties, broken = true;
  t.g.PropertiesService.getScriptProperties = function () {
    var p = real(), set = p.setProperty;
    p.setProperty = function (k, v) { if (broken && k.indexOf('e:') === 0) throw new Error('Service invoked too many times'); return set(k, v); };
    return p;
  };
  return t.G.enable().then(function () { t.paste(); t.script.start(); return t.kind(); }).then(function (k) {
    same([k, t.G.status().note, events(t.g).length].join(), 'wait,Service invoked too many times,0', 'Google просить почекати');
    broken = false; t.minute(10);
    same(events(t.g).length, t.G.build().events.length, 'дописав сам, без двійників');
    return t.kind();
  }).then(function (k) { same(k, 'ok', 'і картка: працює'); });
});

/* 16.12.2026: подію прибрали руками в Google, а скрипт за старим записом брався її правити й падав на ній щоразу. */
scenario('Подію видалили руками в Google — скасування й перенесення не застрягають', function () {
  var t = tutor(), a = t.lesson('Зник', 2, '18:00'), b = t.S.add('lessons', { studentId: a.studentId, date: isoIn(4, '18:00'), status: 'planned', duration: 60 });
  return t.connect().then(function () {
    same(t.named('Зник').length, 2, 'спершу обидва');
    t.named('Зник').forEach(function (e) { e.deleteEvent(); });
    t.S.update('lessons', a.id, { status: 'cancelled' }); t.S.update('lessons', b.id, { date: isoIn(5, '19:00') });
    return t.sync().then(t.kind);
  }).then(function (k) { same([k, t.named('Зник').map(at)].join(), 'ok,' + ms(5, '19:00'), 'лише перенесений, на новому місці'); });
});

/* 17.12.2026: «Вікрама» в Google пересунули руками на 20:00, а в кабінеті він стояв о 12:00. Кабінет — правда. */
scenario('Подію пересунули, перейменували чи подовжили руками в Google — повертаємо як у кабінеті', function () {
  var t = tutor(); t.lesson('Рух', 3, '20:00'); var other = t.lesson('Інший', 5, '18:00');
  return t.connect().then(function () {
    var e = t.named('Рух')[0], noon = new Date(isoIn(3, '12:00'));
    e.setTime(noon, new Date(noon.getTime() + 3600000)); e.setTitle('Рух (перенесено)');
    t.S.update('lessons', other.id, { date: isoIn(6, '18:00') });
    return t.sync();
  }).then(function () {
    same(t.named('Рух').map(at).join(), String(ms(3, '20:00')), 'час і назва — з кабінету');
    var e = t.named('Рух')[0]; e.setTime(e.start, new Date(e.end.getTime() + 1800000));
    t.g.later = 3700000; t.minute(); same(e.end - e.start, 3600000, 'подовжене — знову година');
  });
});

/* 17.12.2026: дві «Софії» щочетверга — події, зроблені в Google щотижневими. */
scenario('Урок у Google зробили щотижневим — повтор зникає, уроки стоять окремо', function () {
  var t = tutor(), l = t.lesson('Повтор', 2, '16:00');
  t.S.add('lessons', { studentId: l.studentId, date: isoIn(9, '16:00'), status: 'planned', duration: 60 });
  return t.connect().then(function () {
    t.g.cals[Object.keys(t.g.cals)[0]].makeWeekly(t.named('Повтор')[0], 4);
    ok(t.named('Повтор').length > 2, 'повтор поверх уроків');
    t.g.later = 3700000; t.minute(3);
    same(t.named('Повтор').map(at).sort().join(), [ms(2, '16:00'), ms(9, '16:00')].sort().join(), 'кожен — однією подією');
  });
});

scenario('Попередній захід ще працює — другий не заважає', function () {
  var t = tutor();
  return t.connect().then(function () { t.g.busy = true; var n = t.g.trips; t.minute(2); same(t.g.trips - n, 0, 'не питає й не падає'); });
});

scenario('Картка в налаштуваннях: стан словами й кроки, коли від людини щось треба', function () {
  var t = tutor();
  vm.runInContext(src('assets/js/views-main.js'), t.c, { filename: 'views-main.js' });
  function card() { return t.c.V.gcalBody(t.G.status()); }
  ok(/data-act="gcal-code"/.test(card()) && /start/.test(card()) && !/озгорн/.test(card()), 'вимкнено: кроки без розгортання');
  return t.G.enable().then(t.kind).then(function () {
    ok(/guard--warn/.test(card()) && /script\.google\.com/.test(card()), 'чекаємо на скрипт: ті самі кроки');
    return t.connect();
  }).then(t.kind).then(function () {
    ok(/Працює/.test(card()) && card().indexOf(t.G.build().events.length + ' ') > 0 && !/<ol/.test(card()), 'працює: скільки уроків, без кроків');
    t.server.db.run('update calendar_feed set seen_at = ?', '2026-01-02T10:00:00.000Z'); return t.kind();
  }).then(function () {
    ok(/guard--off/.test(card()) && /<ol/.test(card()) && /2 січня/.test(card()), 'зник: відколи й кроки');
  });
});

/* ============================================================ */

queue.reduce(function (chain, s) {
  return chain.then(function () {
    console.log('\n• ' + s.name);
    return Promise.resolve().then(s.fn).catch(function (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); });
  });
}, loadServer()).then(function () {
  console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
  process.exit(fails ? 1 : 0);
});
