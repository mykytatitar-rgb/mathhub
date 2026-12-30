/* Google Календар — за хвилину, а не «колись».

   Підписка на файл .ics (ics.js) лишається, але Google перечитує її за
   власним розкладом — раз на кілька годин, а то й рідше.

   Тому тут — запис у календар напряму. Не через Google Cloud (проєкт,
   екран згоди, ключі OAuth, токени, що спливають), а через маленький
   скрипт Google Apps Script у власному акаунті репетитора: він працює від
   його імені й сам має доступ до його календаря.

   Хто кого кличе. Кабінет кладе розклад на сервер Вектора (calendar_put),
   а скрипт щохвилини забирає його сам (calendar_pull) і приводить до нього
   окремий календар «Уроки · Вектор». До 30.12.2026 було навпаки: кабінет
   стукав у скрипт за адресою, відкритою для всіх, — і тричі (22.10, 12.12,
   29.12) Google цю адресу закривав, а календар мовчки ставав. Скрипт, який
   ходить сам, нікому нічого не відкриває, тож і закривати нічого.

   Розклад віддається лише тому, хто знає секрет: випадковий код, який
   кабінет вписує в текст скрипта, коли репетитор його копіює.

   Кладеться завжди весь розклад у вікні (тиждень тому — 12 тижнів
   уперед), а не окремі зміни: пропущена зміна не губиться — наступна
   її виправить. Скрипт сам знає, що вже стоїть у календарі, і чіпає лише
   змінене. */

(function () {
  'use strict';

  var U = window.U, S = window.S;
  var G = {};

  var PAST_DAYS = 7;
  var AHEAD_DAYS = 84;
  var DELAY = 2000;          // зміни йдуть пачкою (перетягування — кілька збережень)
  var SIG = 'mathhub.gcal.put';           // відбиток розкладу, який уже на сервері
  var LOST = 15 * 60000;                  // скрипт ходить щохвилини; мовчить стільки — щось сталося
  /* Версія коду скрипта, який видає кабінет. Скрипт у Google називає свою
     щоразу, як приходить по розклад: старіша — новий код не вставили, і
     картка каже, як його замінити. */
  var SCRIPT_V = 4;

  function conf() {
    var t = (S.db() && S.db().tutor) || {};
    return t.gcal || null;
  }

  /* url — слід старого підключення: увімкнено було, тож розклад кладемо й далі */
  G.enabled = function () { var c = conf(); return !!(c && c.secret && (c.on || c.url)); };

  function newSecret() {
    var bytes = new Uint8Array(18);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += ('0' + bytes[i].toString(16)).slice(-2);
    return out;
  }

  /** Секрет для скрипта — створюється раз і живе в налаштуваннях. */
  G.secret = function () {
    var t = S.db().tutor || (S.db().tutor = {});
    if (!t.gcal) t.gcal = {};
    if (!t.gcal.secret) {
      t.gcal.secret = newSecret();
      t.updatedAt = new Date().toISOString();
      S.save();
    }
    return t.gcal.secret;
  };

  /* ---------- Розклад ---------- */

  function minutes(l) {
    var d = Number(l && l.duration);
    if (d > 0) return d;
    var t = S.db().tutor || {};
    return Number(t.defaultDuration) > 0 ? Number(t.defaultDuration) : 60;
  }

  function eventOf(l) {
    var start = new Date(l.date);
    if (isNaN(start.getTime())) return null;
    var end = new Date(start.getTime() + minutes(l) * 60000);
    var st = S.get('students', l.studentId);
    var desc = [];
    if (l.topic) desc.push(l.topic);
    if (l.price) desc.push('Вартість: ' + U.money(l.price, S.lessonCur(l)));
    return {
      id: String(l.id),
      start: start.toISOString(),
      end: end.toISOString(),
      title: (st ? st.name : 'Урок') + (l.topic ? ' · ' + l.topic : ''),
      desc: desc.join('\n'),
      location: S.meetUrlFor(l.studentId) || ''
    };
  }

  /** Що має стояти в календарі. Скасоване й перенесене — не стоїть. */
  G.build = function () {
    var from = U.addDays(U.today(), -PAST_DAYS);
    var to = U.addDays(U.today(), AHEAD_DAYS);
    var list = (S.db().lessons || []).filter(function (l) {
      if (l.status === 'cancelled' || l.status === 'moved') return false;
      // учень в архіві: його заплановане кабінет не показує — і календар теж
      if (S.isArchived && S.isArchived(l.studentId) && l.status !== 'done' && l.status !== 'missed') return false;
      var d = new Date(l.date);
      return !isNaN(d.getTime()) && d >= from && d <= to;
    });
    // розклад триває й далі, ніж заповнено уроками
    if (S.slotOccurrences) list = list.concat(S.slotOccurrences(from, to));
    var events = list.map(eventOf).filter(Boolean);
    events.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    return { from: from.toISOString(), to: to.toISOString(), events: events };
  };

  /* ---------- Відправка ---------- */

  function fp(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + ':' + str.length;
  }

  function ready() { return !!(window.Cloud && Cloud.available() && Cloud.signedIn()); }

  function rpc(fn, body) {
    return Cloud.request('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body || {}) })
      .then(function (res) {
        if (!res.ok) throw new Error('сервер відповів ' + res.status);
        return res.status === 204 ? null : res.json();
      });
  }

  function forget() { try { localStorage.removeItem(SIG); } catch (e) {} }

  var err = '';                 // чому розклад не ліг на сервер
  var feed;                     // що сервер знає про скрипт (calendar_state); ще не питали — undefined
  var sending = null, again = false, retry = null;

  /** Покласти розклад на сервер. force — навіть якщо нічого не змінилось. true — на сервері саме він. */
  G.push = function (force) {
    if (!G.enabled() || !ready()) return Promise.resolve(false);
    if (sending) { again = true; return sending; }
    var secret = conf().secret, plan = G.build(), sig = fp(secret + JSON.stringify(plan)), last = '';
    try { last = localStorage.getItem(SIG) || ''; } catch (e) {}
    if (!force && sig === last) return Promise.resolve(true);

    if (retry) { clearTimeout(retry); retry = null; }
    sending = rpc('calendar_put', { p_token: secret, p_sig: sig, p_data: plan }).then(function () {
      err = '';
      if (feed) feed.sig = sig;
      try { localStorage.setItem(SIG, sig); } catch (e) {}
      return true;
    }, function (e) {
      err = (e && e.message) || 'немає звʼязку';
      console.warn('Розклад для Google Календаря не ліг на сервер:', err);
      retry = setTimeout(function () { retry = null; G.push(); }, 60000);
      return false;
    }).then(function (done) {
      sending = null;
      if (again) { again = false; return G.push(); }
      return done;
    });
    return sending;
  };

  /** Спитати сервер, коли скрипт заходив і що зробив. Розкладу там немає — покласти. */
  G.look = function () {
    if (!G.enabled() || !ready()) return Promise.resolve(G.status());
    return rpc('calendar_state').then(function (f) {
      feed = f;
      return f ? null : G.push(true);
    }).then(G.status);
  };

  /**
   * Стан для картки: { kind, at — коли скрипт заходив, n — уроків у календарі, note }.
   * off — вимкнено; login — немає входу; err — розклад не ліг на сервер; ask — ще не питали;
   * never — скрипт ще не приходив; lost — давно не приходив; stale — старий код;
   * wait — Google просить почекати; soon — зміна в дорозі; ok.
   */
  G.status = function () {
    var kind = kindNow(), seen = (feed && feed.seen) || {};
    return { kind: kind, at: feed && feed.seen_at ? new Date(feed.seen_at) : null, n: seen.n, note: kind === 'err' ? err : seen.note || '' };
  };
  function kindNow() {
    if (!G.enabled()) return 'off';
    if (!ready()) return 'login';
    if (err) return 'err';
    return feed === undefined ? 'ask' : visitKind(feed);
  }
  function visitKind(f) {
    if (!f || !f.seen_at) return 'never';
    if (new Date(f.now) - new Date(f.seen_at) > LOST) return 'lost';
    if (!(f.seen.v >= SCRIPT_V)) return 'stale';
    return f.seen.note ? 'wait' : f.seen.sig === f.sig ? 'ok' : 'soon';
  }

  /** Увімкнути: розклад лягає на сервер і чекає на скрипт. */
  G.enable = function () {
    var secret = G.secret(), t = S.db().tutor;
    if (!t.gcal.on) {
      t.gcal = { secret: secret, on: 1 };
      t.updatedAt = new Date().toISOString();
      S.save();
    }
    return G.push();
  };

  G.disconnect = function () {
    var c = conf();
    if (c) { delete c.on; delete c.url; S.db().tutor.updatedAt = new Date().toISOString(); S.save(); }
    forget();
    feed = undefined; err = '';
    return ready() ? rpc('calendar_put', { p_data: null }).catch(function () {}) : Promise.resolve();
  };

  /* ---------- Стежити за розкладом ---------- */

  var timer = null;
  var started = false;
  G.start = function () {
    if (started || !S.onSave) return;
    started = true;
    S.onSave(function () {
      if (!G.enabled()) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { timer = null; G.push(); }, DELAY);
    });
    window.addEventListener('online', function () { if (err) G.push(); });
    /* Перша відправка — коли записи вже звірені з сервером: пристрій із
       давніми даними інакше повернув би в Google вчорашній розклад. */
    function first() { G.push(); }
    if (window.RecSync && RecSync.afterFirstPull && window.Cloud && Cloud.available() && Cloud.signedIn()) {
      RecSync.afterFirstPull(first);
    } else {
      setTimeout(first, 3000);
    }
  };

  /* ---------- Скрипт для Google ----------
     Те, що репетитор вставляє в script.google.com. Секрет уже вписаний. */
  G.scriptCode = function () {
    /* Текст скрипта для script.google.com. Секрет вписується тут. */
    return [
      "/* Вектор → Google Календар.",
      "   1. Вставте цей код у проєкт на script.google.com замість усього, що там є, і збережіть (Ctrl+S).",
      "   2. Угорі, поруч із «Run» («Виконати»), має стояти start. Натисніть «Run» і дайте дозвіл.",
      "   Розгортати нічого не треба: далі скрипт сам щохвилини забирає розклад.",
      "   Секрет нижче знає лише ваш кабінет. */",
      "",
      "var SECRET = '@@SECRET@@';",
      "var HOME = '@@HOME@@/rest/v1/rpc/calendar_pull';",
      "var CAL_NAME = 'Уроки · Вектор';",
      "var LIMIT = 60;            // змін за один захід: сотні подій поспіль Google не любить",
      "var KEEP_DAYS = 60;        // записи про давні уроки (до вікна) — забуваємо, події лишаються",
      "var WHOLE_MS = 3600000;    // раз на годину звіряємо й незмінене: подію могли пересунути руками",
      "var VERSION = " + SCRIPT_V + ";           // кабінет звіряє: старіший код тут — підкаже замінити",
      "",
      "/* Натиснути один раз. Повторно — теж можна: будильник однаково лишиться один. */",
      "function start() {",
      "  ScriptApp.getProjectTriggers().forEach(function (t) {",
      "    if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t);",
      "  });",
      "  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();",
      "  cal();",
      "  if (!tick()) throw new Error('Вектор не віддав розклад. Скопіюйте код у кабінеті ще раз і вставте сюди.');",
      "  console.log('Готово: розклад сам зʼявлятиметься в календарі «' + CAL_NAME + '».');",
      "}",
      "",
      "/* Захід: спитати, чи розклад змінився, привести до нього календар і сказати про це кабінету.",
      "   true — сервер відповів (або попередній захід ще працює). */",
      "function tick() {",
      "  var lock = LockService.getScriptLock();",
      "  if (!lock.tryLock(1000)) return true;",
      "  try {",
      "    var props = PropertiesService.getScriptProperties();",
      "    var seen = JSON.parse(props.getProperty('seen') || '{}');",
      "    seen.v = VERSION;",
      "    var got = ask(seen, Date.now() - seen.at < WHOLE_MS ? seen.sig : '');",
      "    if (!got || !got.data) return !!got;",
      "    var r = sync(got.data);",
      "    seen = { v: VERSION, at: Date.now(), n: got.data.events.length, sig: r.more ? '' : got.sig, note: r.note };",
      "    props.setProperty('seen', JSON.stringify(seen));",
      "    ask(seen, got.sig);",
      "    return true;",
      "  } finally { lock.releaseLock(); }",
      "}",
      "",
      "/* Сервер не відповів — не біда: за хвилину спитаємо знову. */",
      "function ask(seen, have) {",
      "  try {",
      "    var r = UrlFetchApp.fetch(HOME, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,",
      "      payload: JSON.stringify({ p_token: SECRET, p_have: have || '', p_seen: seen }) });",
      "    return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()) : null;",
      "  } catch (x) { return null; }",
      "}",
      "",
      "/* Окремий календар, щоб нічого свого в основному не чіпати. Якщо його",
      "   видалили в Google, створюємо наново — і забуваємо всі записи про події:",
      "   їх більше немає, і все має лягти знову. */",
      "function cal() {",
      "  var props = PropertiesService.getScriptProperties();",
      "  var id = props.getProperty('calId');",
      "  var c = id ? CalendarApp.getCalendarById(id) : null;",
      "  if (c) return c;",
      "  try { c = CalendarApp.createCalendar(CAL_NAME, { timeZone: 'Europe/Kyiv' }); }",
      "  catch (x) { c = CalendarApp.createCalendar(CAL_NAME); }",
      "  var all = props.getProperties();",
      "  Object.keys(all).forEach(function (k) { if (k.indexOf('e:') === 0) props.deleteProperty(k); });",
      "  props.setProperty('calId', c.getId());",
      "  return c;",
      "}",
      "",
      "/* Привести календар до розкладу. Для кожного уроку памʼятаємо подію й",
      "   відбиток її вмісту. Кабінет — правда, календар лише дзеркалить його:",
      "   подію, яку в Google видалили, пересунули чи перейменували руками,",
      "   повертаємо як у кабінеті, а щотижневих повторів (скрипт їх не ставить",
      "   ніколи) у календарі не лишаємо. Незмінене й на місці — не чіпаємо.",
      "   Прибираємо лише те, що в межах надісланого вікна: давніша історія лишається. */",
      "function sync(req) {",
      "  var props = PropertiesService.getScriptProperties();",
      "  var from = new Date(req.from).getTime(), to = new Date(req.to).getTime();",
      "  var forget = from - KEEP_DAYS * 86400000;",
      "  var want = {};",
      "  (req.events || []).forEach(function (w) { want[w.id] = w; });",
      "  var created = 0, updated = 0, deleted = 0, more = false, note = '';",
      "  function busy() { return created + updated + deleted >= LIMIT; }",
      "",
      "  try {",
      "    var c = cal(), all = props.getProperties();",
      "    var live = liveEvents(c, all, from, to);",
      "    var repeats = Object.keys(live.repeats);",
      "    for (var q = 0; q < repeats.length; q++) {",
      "      if (busy()) { more = true; break; }",
      "      live.repeats[repeats[q]].getEventSeries().deleteEventSeries();",
      "      deleted++;",
      "    }",
      "",
      "    var keys = Object.keys(all);",
      "    for (var i = 0; i < keys.length; i++) {",
      "      var k = keys[i];",
      "      if (k.indexOf('e:') !== 0) continue;",
      "      var id = k.slice(2);",
      "      if (want[id]) continue;",
      "      var rec = all[k].split('|');",
      "      var at = Number(rec[2]);",
      "      if (at && at < forget) { props.deleteProperty(k); continue; }",
      "      if (at && (at < from || at > to)) continue;",
      "      if (busy()) { more = true; break; }",
      "      var old = find(live, rec[0]);",
      "      if (old) old.deleteEvent();",
      "      props.deleteProperty(k);",
      "      deleted++;",
      "    }",
      "",
      "    var ids = more ? [] : Object.keys(want);",
      "    for (var j = 0; j < ids.length; j++) {",
      "      var wid = ids[j], w = want[wid], wk = 'e:' + wid, h = digest(w);",
      "      var r = all[wk] ? all[wk].split('|') : null;",
      "      var ev = r ? find(live, r[0]) : null;",
      "      if (ev && r[1] === h && matches(ev, w)) continue;   // на місці й така, як у кабінеті",
      "      if (busy()) { more = true; break; }",
      "      var s = new Date(w.start), en = new Date(w.end);",
      "      var made = !ev;",
      "      if (ev) {",
      "        ev.setTime(s, en);",
      "        ev.setTitle(w.title);",
      "        ev.setDescription(w.desc || '');",
      "        ev.setLocation(w.location || '');",
      "        updated++;",
      "      } else {",
      "        ev = c.createEvent(w.title, s, en, { description: w.desc || '', location: w.location || '' });",
      "        created++;",
      "      }",
      "      /* Подію й запис про неї — разом: якщо запис не ліг, щойно створену",
      "         подію прибираємо, інакше наступний захід створив би її вдруге. */",
      "      try {",
      "        props.setProperty(wk, ev.getId() + '|' + h + '|' + s.getTime());",
      "      } catch (x) {",
      "        if (made) { try { ev.deleteEvent(); created--; } catch (y) {} }",
      "        throw x;",
      "      }",
      "    }",
      "  } catch (x) {",
      "    // Google просить почекати (чи інша тимчасова відмова) — зроблене лишається, решта наступним заходом",
      "    more = true;",
      "    note = String((x && x.message) || x);",
      "  }",
      "",
      "  return { created: created, updated: updated, deleted: deleted, more: more, note: note };",
      "}",
      "",
      "/* Події, що справді є в календарі, — одним запитом на всю відправку.",
      "   getEventById віддає й подію, видалену руками в Google, а правка такої",
      "   кидає «The calendar event does not exist…»: відправка падала на ній",
      "   щоразу й не доходила до решти. getEvents видалених не повертає.",
      "   Проміжок — вікно й усі події, про які є записи. Повтори — окремо:",
      "   усі їхні події мають один id, і запис, що вказує на повтор, лише",
      "   ховав би урок за ним. */",
      "function liveEvents(c, all, from, to) {",
      "  var lo = from, hi = to;",
      "  Object.keys(all).forEach(function (k) {",
      "    if (k.indexOf('e:') !== 0) return;",
      "    var at = Number(all[k].split('|')[2]);",
      "    if (at && at < lo) lo = at;",
      "    if (at && at > hi) hi = at;",
      "  });",
      "  var live = { one: {}, repeats: {} };",
      "  c.getEvents(new Date(lo - 86400000), new Date(hi + 86400000)).forEach(function (e) {",
      "    if (e.isRecurringEvent()) live.repeats[e.getId()] = e; else live.one[e.getId()] = e;",
      "  });",
      "  return live;",
      "}",
      "",
      "function find(live, id) {",
      "  return (id && live.one[id]) || null;",
      "}",
      "",
      "/* Час і назва — те, що видно в календарі й що змінюють руками. */",
      "function matches(ev, w) {",
      "  return ev.getStartTime().getTime() === new Date(w.start).getTime() &&",
      "    ev.getEndTime().getTime() === new Date(w.end).getTime() && ev.getTitle() === w.title;",
      "}",
      "",
      "function digest(w) {",
      "  var s = JSON.stringify([w.start, w.end, w.title, w.desc || '', w.location || '']);",
      "  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8));",
      "}"
    ].join('\n').replace('@@SECRET@@', G.secret()).replace('@@HOME@@', Cloud.base()) + '\n';
  };

  window.GCal = G;
})();
