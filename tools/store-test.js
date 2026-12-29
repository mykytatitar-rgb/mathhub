/* Перевірка сховища: розклад, архів, гроші.

   Запуск:  node tools/store-test.js

   Справжні utils.js, store.js і components.js на демо-даних, без браузера.
   Сценарії — ті, на яких раніше губилися чи псувалися дані й гроші:
   двійники уроків постійного розкладу, повернення видалених уроків,
   урок із темою, прибраний зміною розкладу, діра в розкладі після архіву,
   «$40» що ставало «40 ₴», оплата архівного учня, що переїжджала до іншого,
   курс чужого дня, записаний назавжди. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
function src(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

var USD = 40;                          // «курс» у цих перевірках

function freshStore(opts) {
  opts = opts || {};
  var ls = {};
  var marks = {};
  var el = function () {
    return { appendChild: function () {}, remove: function () {}, style: {}, setAttribute: function () {} };
  };
  var ctx = {
    console: { log: console.log, warn: function () {}, info: function () {}, error: console.error },
    setTimeout: function () { return 0; }, clearTimeout: function () {},
    setInterval: function () { return 0; }, clearInterval: function () {},
    Promise: Promise, JSON: JSON, Math: Math, Date: Date, Object: Object, Array: Array,
    String: String, Number: Number, RegExp: RegExp, Error: Error, Intl: Intl,
    isNaN: isNaN, parseFloat: parseFloat, parseInt: parseInt,
    encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent,
    localStorage: {
      getItem: function (k) { return k in ls ? ls[k] : null; },
      setItem: function (k, v) { ls[k] = String(v); },
      removeItem: function (k) { delete ls[k]; },
      key: function (i) { return Object.keys(ls)[i] || null; },
      get length() { return Object.keys(ls).length; }
    },
    navigator: { onLine: true },
    document: {
      addEventListener: function () {}, querySelector: function () { return null; },
      getElementById: el, createElement: el
    },
    addEventListener: function () {},
    icon: function () { return ''; }
  };
  ctx.window = ctx;
  ctx.RecSync = {
    KINDS: ['students', 'lessons', 'payments', 'homeworks', 'progress', 'roadmap', 'desk',
            'materials', 'notes', 'mathmap', 'stumap', 'meta'],
    mark: function (k, id) { if (marks[k + '/' + id] !== 'del') marks[k + '/' + id] = 'mark'; },
    markDeleted: function (k, id) { marks[k + '/' + id] = 'del'; }
  };
  var fresh = opts.fresh !== false;
  ctx.Rates = {
    get: function (c) { return c === 'USD' ? USD : c === 'EUR' ? 45 : 0; },
    forDate: function (c) { return c === 'UAH' ? 1 : (c === 'USD' ? USD : c === 'EUR' ? 45 : 0); },
    isHistoric: function (c, d) {
      if (c === 'UAH') return true;
      return opts.historic ? opts.historic(c, d) : true;
    },
    isFresh: function () { return fresh; }
  };
  if (opts.sourceOf) ctx.Rates.sourceOf = opts.sourceOf;
  // курс НБУ на цьому пристрої вже бував (за замовчуванням так)
  var nbuMap = opts.nbuNever ? {} : { USD: USD };
  ctx.Rates.state = function () { return { map: nbuMap, manual: {} }; };
  vm.createContext(ctx);
  vm.runInContext(src('assets/js/utils.js'), ctx, { filename: 'utils.js' });
  vm.runInContext(src('share/engine/ops.js'), ctx, { filename: 'ops.js' });
  vm.runInContext(src('assets/js/store.js'), ctx, { filename: 'store.js' });
  vm.runInContext(src('assets/js/components.js'), ctx, { filename: 'components.js' });
  ctx.S.load();
  return { S: ctx.S, C: ctx.C, U: ctx.U, marks: marks, ctx: ctx, ls: ls };
}

var fails = 0, passes = 0;
function ok(cond, msg) {
  if (cond) { passes++; console.log('  ✓ ' + msg); } else { fails++; console.log('  ✗ ' + msg); }
}
function same(a, b, msg) {
  ok(a === b, msg + (a === b ? '' : '   (є ' + JSON.stringify(a) + ', має бути ' + JSON.stringify(b) + ')'));
}
function scenario(name, fn) {
  console.log('\n• ' + name);
  try { fn(); } catch (e) { fails++; console.log('  ✗ впало: ' + (e && e.stack || e)); }
}

/* Годинник сховища, що йде лише тоді, коли скажуть: tick() — секунда минула.
   Дії в тесті йдуть за мікросекунди, а «що відкрили пізніше» кабінет рахує до
   мілісекунди — без цього дві дії потрапляли в одну мілісекунду, і тест падав
   раз на кілька десятків прогонів. */
function stepClock(f) {
  var RealDate = Date, t = RealDate.now();
  function D() {
    return arguments.length
      ? new (Function.prototype.bind.apply(RealDate, [null].concat([].slice.call(arguments))))()
      : new RealDate(t);
  }
  D.now = function () { return t; };
  D.parse = RealDate.parse; D.UTC = RealDate.UTC; D.prototype = RealDate.prototype;
  f.ctx.Date = D;
  return function tick() { t += 1000; };
}

function pad(n) { return ('0' + n).slice(-2); }
function isoIn(days, hhmm) {
  var d = new Date(); d.setDate(d.getDate() + days);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + hhmm;
}
function weekday(iso) { var d = new Date(iso); return d.getDay() === 0 ? 7 : d.getDay(); }

// учень із постійним розкладом на один день, щоб дати було легко рахувати
function studentWithSlot(S, days, hhmm, extra) {
  var iso = isoIn(days, hhmm);
  var st = S.add('students', Object.assign({
    name: 'Тест ' + hhmm, grade: '9 клас', price: 500, currency: 'UAH',
    schedule: [{ day: weekday(iso), time: hhmm }]
  }, extra || {}));
  return { st: st, iso: iso };
}
function lessonsAt(S, studentId, iso) {
  return S.db().lessons.filter(function (l) { return l.studentId === studentId && l.date === iso; });
}

/* ============================================================ */

scenario('Заповнення розкладу пишеться в окреме поле й не чіпає профіль', function () {
  var t = freshStore();
  var S = t.S;
  S.db().tutor.calToken = 'cal-123';
  S.db().tutor.nav = ['schedule', 'students'];
  var before = JSON.stringify(S.db().tutor);
  S.db().fillUntil = undefined;
  S.autoFillTemplates();
  same(JSON.stringify(S.db().tutor), before, 'профіль (з calToken і nav) лишився як був');
  ok(!!S.db().fillUntil, 'межа заповнення — у db.fillUntil');
});

scenario('Той самий слот на двох пристроях — той самий номер уроку', function () {
  var a = freshStore(), b = freshStore();
  // один і той самий учень на обох
  var x = studentWithSlot(a.S, 3, '10:11');
  b.S.add('students', JSON.parse(JSON.stringify(x.st)));
  a.S.fillStudentTemplate(x.st.id, 7);
  b.S.fillStudentTemplate(x.st.id, 7);
  var la = lessonsAt(a.S, x.st.id, x.iso)[0], lb = lessonsAt(b.S, x.st.id, x.iso)[0];
  ok(la && lb, 'обидва пристрої створили урок');
  ok(la && lb && la.id === lb.id, 'номери однакові — обмін зіллє їх в один');
});

scenario('Звільнене рукою місце не заповнюється знову', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '10:13');
  S.fillStudentTemplate(x.st.id, 7);
  var l = lessonsAt(S, x.st.id, x.iso)[0];
  ok(!!l, 'урок з розкладу створено');
  S.removeLesson(l.id);                           // видалили (канікули)
  ok(S.get('students', x.st.id).slotGone.indexOf(x.iso) >= 0, 'місце позначено звільненим');
  S.fillStudentTemplate(x.st.id, 7);
  same(lessonsAt(S, x.st.id, x.iso).length, 0, 'видалений урок не повернувся');
  // перенесений урок: старе місце теж не заповнюється
  var y = studentWithSlot(S, 4, '11:17');
  S.fillStudentTemplate(y.st.id, 7);
  var m = lessonsAt(S, y.st.id, y.iso)[0];
  S.update('lessons', m.id, { date: isoIn(5, '12:00') });
  S.fillStudentTemplate(y.st.id, 7);
  same(lessonsAt(S, y.st.id, y.iso).length, 0, 'на місці перенесеного уроку двійника немає');
});

/* 22.12 (скрин Preply): «мати змогу помітити дейофф, як в преплай». */
scenario('Вихідний: постійний розклад уроків на нього не ставить, а знятий — повертає', function () {
  var t = freshStore(), S = t.S;
  var x = studentWithSlot(S, 3, '10:19'), day = x.iso.slice(0, 10), next = isoIn(10, '10:19');
  ok(!S.isDayOff(day), 'спершу день звичайний');
  S.toggleDayOff(day);
  ok(S.isDayOff(day) && !S.isDayOff(next.slice(0, 10)), 'вихідний — лише цей день, а не щотижня');
  same(t.marks['daysoff/' + day], 'mark', 'позначка їде на сервер');
  S.autoFillTemplates();
  same(lessonsAt(S, x.st.id, x.iso).length, 0, 'на вихідний уроку немає');
  same(lessonsAt(S, x.st.id, next).length, 1, 'за тиждень — як завжди');
  S.toggleDayOff(day);
  ok(!S.isDayOff(day), 'ще раз — знову робочий');
  same(t.marks['daysoff/' + day], 'del', 'і на сервері позначки немає');
  function dates() { return S.db().lessons.filter(function (l) { return l.studentId === x.st.id; }).map(function (l) { return l.date; }).sort().join(); }
  same(dates(), [3, 10, 17, 24].map(function (n) { return isoIn(n, '10:19'); }).join(), 'розклад такий, ніби дня й не позначали');
});

scenario('Вихідний не чіпає уроків, що вже стоять, і не повертає видалених', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '10:19'), y = studentWithSlot(S, 3, '12:29'), day = x.iso.slice(0, 10), n;
  studentWithSlot(S, 1, '08:11');
  S.autoFillTemplates();
  n = S.db().lessons.length;
  S.toggleDayOff(isoIn(10, '10:19').slice(0, 10));        // ще один вихідний, його не знімаємо
  S.toggleDayOff(day);
  same(lessonsAt(S, x.st.id, x.iso).length, 1, 'урок, що вже стояв, лишився: перенести його чи скасувати, вирішує репетитор');
  S.removeLesson(lessonsAt(S, y.st.id, y.iso)[0].id);
  S.toggleDayOff(day);
  same(lessonsAt(S, x.st.id, x.iso).length, 1, 'день знову робочий — двійника немає');
  same(lessonsAt(S, y.st.id, y.iso).length, 0, 'і видалений не повернувся');
  same(S.db().lessons.length, n - 1, 'в інші дні — теж нічого нового');
  same(S.get('students', y.st.id).slotGone.join(), y.iso, 'і в записі учня вихідний нічого не дописав');
});

scenario('Вихідний далеко наперед, де розклад ще не заповнено', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 45, '10:19'), day = x.iso.slice(0, 10), week = isoIn(52, '10:19');
  S.autoFillTemplates();
  S.toggleDayOff(day);
  function promised() {
    return S.slotOccurrences(new Date(isoIn(40, '00:00')), new Date(isoIn(58, '00:00')))
      .filter(function (l) { return l.studentId === x.st.id; }).map(function (l) { return l.date; }).join();
  }
  same(promised(), week, 'календарю Google того дня уроку теж не обіцяємо');
  S.toggleDayOff(day);
  same(promised(), [x.iso, week].join(), 'зняли — обіцяємо');
  same(lessonsAt(S, x.st.id, x.iso).length, 0, 'а самого уроку ще немає — як і в сусідні тижні');
});

scenario('Вихідний у стрічці календаря: щотижневе повторення того дня пропускає', function () {
  var t = freshStore(), S = t.S;
  t.ctx.Intl = { DateTimeFormat: function () { return { resolvedOptions: function () { return { timeZone: 'Europe/Kyiv' }; } }; } };
  vm.runInContext(src('assets/js/ics.js'), t.ctx, { filename: 'ics.js' });
  var x = studentWithSlot(S, 3, '10:19');
  function skipped() {
    var ev = t.ctx.ICS.build().replace(/\r\n /g, '').split('BEGIN:VEVENT').filter(function (e) { return e.indexOf('slot-' + x.st.id) > 0; })[0];
    return (/^EXDATE.*$/m.exec(ev) || [''])[0].indexOf(x.iso.replace(/[-:]/g, '')) > 0;
  }
  ok(!skipped(), 'звичайний день — у повторенні');
  S.toggleDayOff(x.iso.slice(0, 10));
  ok(skipped(), 'вихідний — виняток');
  S.toggleDayOff(x.iso.slice(0, 10));
  ok(!skipped(), 'знову робочий — знову в повторенні');
});

scenario('Вихідні між датами — за порядком і з обома краями', function () {
  var S = freshStore().S;
  ['2027-01-03', '2026-12-29', '2027-01-02', '2027-01-04', '2026-12-28'].forEach(S.toggleDayOff);
  same(S.daysOffBetween(new Date(2026, 11, 29), new Date(2027, 0, 3)).join(), '2026-12-29,2027-01-02,2027-01-03', 'лише потрібні');
});

scenario('Заповнення не створює уроків у минулому', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, -2, '09:19');
  S.fillStudentTemplate(x.st.id, 14, isoIn(-5, '00:00').slice(0, 10));
  same(lessonsAt(S, x.st.id, x.iso).length, 0, 'урок позавчора не створено');
});

scenario('Два уроки в один день: обидва створюються, прибирається лише знятий', function () {
  var S = freshStore().S;
  var morning = isoIn(3, '08:17'), evening = isoIn(3, '18:43');
  var day = weekday(morning);
  var st = S.add('students', { name: 'Двічі на день', grade: '9 клас', price: 500, currency: 'UAH',
    schedule: [{ day: day, time: '08:17' }, { day: day, time: '18:43' }] });
  S.fillStudentTemplate(st.id, 7);
  same(lessonsAt(S, st.id, morning).length, 1, 'ранковий урок створено');
  same(lessonsAt(S, st.id, evening).length, 1, 'вечірній урок того самого дня — теж');
  ok(lessonsAt(S, st.id, morning)[0].id !== lessonsAt(S, st.id, evening)[0].id, 'це два різні уроки');
  S.fillStudentTemplate(st.id, 7);
  same(lessonsAt(S, st.id, morning).length + lessonsAt(S, st.id, evening).length, 2,
    'повторне заповнення двійників не дає');
  // вечірній зняли з розкладу — ранковий лишається
  S.update('students', st.id, { schedule: [{ day: day, time: '08:17' }] });
  S.pruneStudentTemplate(st.id);
  same(lessonsAt(S, st.id, morning).length, 1, 'ранковий лишився');
  same(lessonsAt(S, st.id, evening).length, 0, 'вечірній прибрано');
});

scenario('Зміна розкладу не прибирає урок із вписаною темою', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '14:21');
  S.fillStudentTemplate(x.st.id, 7);
  var l = lessonsAt(S, x.st.id, x.iso)[0];
  S.update('lessons', l.id, { topic: 'Логарифмічні нерівності' });
  var other = isoIn(4, '14:21');
  S.update('students', x.st.id, { schedule: [{ day: weekday(other), time: '14:21' }] });
  S.pruneStudentTemplate(x.st.id);
  ok(!!S.get('lessons', l.id), 'урок із темою лишився');
  // а порожній — прибирається, як і раніше
  var y = studentWithSlot(S, 3, '15:23');
  S.fillStudentTemplate(y.st.id, 7);
  var e = lessonsAt(S, y.st.id, y.iso)[0];
  S.update('students', y.st.id, { schedule: [{ day: weekday(isoIn(4, '15:23')), time: '15:23' }] });
  S.pruneStudentTemplate(y.st.id);
  ok(!S.get('lessons', e.id), 'порожній урок старого дня прибрано');
});

scenario('Двійники: лишається той, у якому робота', function () {
  var S = freshStore().S;
  var st = S.db().students[0];
  var iso = isoIn(6, '16:27');
  var bare = S.add('lessons', { studentId: st.id, date: iso, status: 'planned', fromTemplate: 1, createdAt: '2026-01-01' });
  var work = S.add('lessons', { studentId: st.id, date: iso, status: 'planned', fromTemplate: 1, topic: 'Тема', createdAt: '2026-02-01' });
  same(S.dedupeTemplateLessons(), 1, 'прибрано одного двійника');
  ok(!S.get('lessons', bare.id) && !!S.get('lessons', work.id), 'лишився урок із темою');
  // два порожні — лишається старший
  var a = S.add('lessons', { studentId: st.id, date: isoIn(7, '16:29'), status: 'planned', fromTemplate: 1, createdAt: '2026-01-01' });
  var b = S.add('lessons', { studentId: st.id, date: isoIn(7, '16:29'), status: 'planned', fromTemplate: 1, createdAt: '2026-03-01' });
  S.dedupeTemplateLessons();
  ok(!!S.get('lessons', a.id) && !S.get('lessons', b.id), 'з двох порожніх лишився старший');
});

scenario('Архів: майбутні порожні прибираються, після повернення розклад заповнюється', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '17:31');
  S.fillStudentTemplate(x.st.id, 7);
  var l = lessonsAt(S, x.st.id, x.iso)[0];
  var kept = S.add('lessons', { studentId: x.st.id, date: isoIn(3, '18:00'), status: 'planned', fromTemplate: 1, topic: 'Своє' });
  S.setArchived(x.st.id, true);
  ok(!S.get('lessons', l.id), 'порожній майбутній урок шаблону прибрано');
  ok(!!S.get('lessons', kept.id), 'урок із темою лишився');
  ok(!!S.get('students', x.st.id).archivedAt, 'запамʼятовано, відколи в архіві');

  // поки учень в архіві, у минулому лишився порожній урок (наприклад, прийшов з іншого пристрою)
  var past = S.add('lessons', { studentId: x.st.id, date: isoIn(-1, '17:31'), status: 'planned', fromTemplate: 1 });
  S.get('students', x.st.id).archivedAt = isoIn(-3, '00:00').slice(0, 10);
  S.setArchived(x.st.id, false);
  ok(!S.get('lessons', past.id), 'порожній урок часу відсутності прибрано');
  same(lessonsAt(S, x.st.id, x.iso).length, 1, 'розклад заповнено знову');
  ok(!S.get('students', x.st.id).archived, 'учень активний');
});

scenario('Повернення без дати архіву не чіпає минуле, де учень ще ходив', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '17:37');
  S.add('lessons', { studentId: x.st.id, date: isoIn(-10, '17:37'), status: 'done', price: 500 });
  var real = S.add('lessons', { studentId: x.st.id, date: isoIn(-12, '17:37'), status: 'planned', fromTemplate: 1 });
  var gone = S.add('lessons', { studentId: x.st.id, date: isoIn(-2, '17:37'), status: 'planned', fromTemplate: 1 });
  S.update('students', x.st.id, { archived: true });           // стара версія: без archivedAt
  S.setArchived(x.st.id, false);
  ok(!!S.get('lessons', real.id), 'невідмічений урок до останнього проведеного лишився');
  ok(!S.get('lessons', gone.id), 'порожній урок після нього прибрано');
});

scenario('Зміна валюти: історія лишається, баланс — у новій валюті', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Доларовий', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  // старі записи без поля currency — брали валюту з учня
  S.add('payments', { studentId: st.id, date: isoIn(-20, '00:00').slice(0, 10), amount: 120, rate: USD });
  S.add('lessons', { studentId: st.id, date: isoIn(-15, '10:00'), status: 'done', price: 40, rate: USD });
  S.add('lessons', { studentId: st.id, date: isoIn(-8, '10:00'), status: 'done', price: 40, rate: USD });
  same(S.balance(st.id), 40, 'до зміни: $120 − 2×$40 = $40');

  same(S.setStudentCurrency(st.id, 'UAH'), true, 'валюту змінено');
  S.update('students', st.id, { currency: 'UAH', price: 1600 });
  var pays = S.paymentsOf(st.id);
  same(S.paymentCur(pays[0]), 'USD', 'стара оплата лишилась у доларах');
  ok(S.lessonsOf(st.id).every(function (l) { return S.lessonCur(l) === 'USD'; }), 'проведені уроки — у доларах');
  same(S.balance(st.id), 40 * USD, 'баланс у гривнях = $40 × курс');
  same(S.paidOf(st.id), 120 * USD, '«сплачено» у гривнях');
  // нова оплата вже в гривнях — баланс складає обидві валюти
  S.add('payments', { studentId: st.id, date: isoIn(0, '00:00').slice(0, 10), amount: 1600, currency: 'UAH' });
  same(S.balance(st.id), 40 * USD + 1600, 'нова оплата в ₴ додалася до балансу');
  same(S.setStudentCurrency(st.id, 'UAH'), false, 'повторна «зміна» на ту саму валюту нічого не робить');
});

scenario('Список учнів у формі містить учня запису, навіть архівного', function () {
  var t = freshStore();
  var S = t.S, C = t.C;
  var st = S.add('students', { name: 'Яяархівний', grade: '10 клас', price: 500, archived: true });
  var html = C.studentSelect('studentId', st.id);
  ok(html.indexOf('value="' + st.id + '" selected') >= 0, 'архівний учень є й обраний');
  ok(html.indexOf('· архів') >= 0, 'позначено «архів»');
  var active = S.students()[0];
  ok(C.studentSelect('studentId', active.id).indexOf('· архів') < 0, 'для активного учня архівних у списку немає');
});

/* «Щоб на дошці теж можна було одразу помітити проведене заняття»: позначка
   в шапці дошки. Дошка не перемальовується, тож напис на ній буває старий. */
scenario('Позначка «Проведено» на дошці: ставить і знімає те саме, що галочка в розкладі', function () {
  var t = freshStore(), S = t.S, C = t.C;
  var st = S.add('students', { name: 'Дошка', grade: '9 клас', price: 500, schedule: [] });
  var id = S.add('lessons', { studentId: st.id, date: isoIn(0, '10:00'), status: 'planned', price: 500 }).id;
  function pays() { return S.db().payments.filter(function (p) { return p.lessonId === id; }).length; }
  function state() { return S.get('lessons', id).status + ' / ' + pays(); }
  function shown() { return (/aria-checked="(\w+)"/.exec(C.lessonDone(S.get('lessons', id))) || [])[1]; }

  same(shown(), 'false', 'запланований — без галочки');
  S.setLessonDone(id, true);
  same(state() + ' / ' + shown(), 'done / 1 / true', 'дотик — проведено, оплату зараховано, галочка стоїть');
  S.setLessonDone(id, true);
  same(state(), 'done / 1', 'відмітили ще й деінде — друга оплата не зʼявилась і нічого не знялось');
  S.setLessonDone(id, false);
  same(state() + ' / ' + shown(), 'planned / 0 / false', 'зняли — знову запланований, без оплати');
  S.setLessonDone(id, false);
  same(state(), 'planned / 0', 'і вдруге — те саме');

  S.completeLesson(id, false);                        // у картці уроку: проведено, а платять потім
  S.setLessonDone(id, true);
  same(state(), 'done / 0', 'урок, відмічений без оплати, оплаченим сам не стає');
  ok(/ще не оплачено/.test(C.lessonDone(S.get('lessons', id))), 'і підказка на кнопці про це каже');
  S.update('lessons', id, { status: 'cancelled' });
  S.setLessonDone(id, false);
  same(state(), 'cancelled / 0', 'скасований деінде зі старої дошки запланованим не стає');
});

scenario('Курс заморожується лише справжній курс того дня', function () {
  var t = freshStore({ historic: function () { return false; } });   // архівного ще немає
  var S = t.S;
  var st = S.add('students', { name: 'Курс', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  var l = S.add('lessons', { studentId: st.id, date: isoIn(-4, '10:00'), status: 'planned', price: 40, currency: 'USD' });
  S.completeLesson(l.id, true);
  ok(!(S.get('lessons', l.id).rate > 0), 'урок без архівного курсу лишився без замороженого курсу');
  var pay = S.db().payments.filter(function (p) { return p.lessonId === l.id; })[0];
  ok(pay && !(pay.rate > 0), 'оплата за урок — теж без чужого курсу');

  var t2 = freshStore();                                              // архівний є
  var st2 = t2.S.add('students', { name: 'Курс2', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  var l2 = t2.S.add('lessons', { studentId: st2.id, date: isoIn(-4, '10:00'), status: 'planned', price: 40, currency: 'USD' });
  t2.S.completeLesson(l2.id, true);
  same(t2.S.get('lessons', l2.id).rate, USD, 'з архівним курсом — заморожено');

  var t3 = freshStore({ fresh: false });                             // сьогоднішній ще не оновлено
  same(t3.S.exactRate({ date: isoIn(0, '10:00') }, 'USD'), 0, 'сьогоднішній неоновлений курс не заморожується');

  // валюта лише з ручним курсом: архіву не буде ніколи — заморожуємо ручний
  var t4 = freshStore({
    historic: function () { return false; },
    sourceOf: function (c) { return c === 'EUR' ? 'manual' : 'nbu'; }
  });
  same(t4.S.exactRate({ date: isoIn(-4, '10:00') }, 'EUR'), 45, 'ручний курс заморожується');
  same(t4.S.exactRate({ date: isoIn(-4, '10:00') }, 'USD'), 0, 'курс НБУ без архіву — як і досі, ні');
  // НБУ тут ще жодного разу не відповідав — «ручний» лише запасний, не заморожуємо
  var t5 = freshStore({
    historic: function () { return false; }, nbuNever: true,
    sourceOf: function () { return 'manual'; }
  });
  same(t5.S.exactRate({ date: isoIn(-4, '10:00') }, 'USD'), 0, 'без жодної відповіді НБУ ручний курс не заморожується');
});

scenario('Баланс: однакові суми в одній валюті дають нуль, хоч курси записів різні', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Доларовий2', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  S.add('payments', { studentId: st.id, date: isoIn(-20, '00:00').slice(0, 10), amount: 80, currency: 'USD', rate: 41 });
  S.add('lessons', { studentId: st.id, date: isoIn(-15, '10:00'), status: 'done', price: 40, currency: 'USD', rate: 42 });
  S.add('lessons', { studentId: st.id, date: isoIn(-8, '10:00'), status: 'done', price: 40, currency: 'USD', rate: 43 });
  S.setStudentCurrency(st.id, 'UAH');
  S.update('students', st.id, { currency: 'UAH', price: 1600 });
  same(S.balance(st.id), 0, 'сплачено $80 за два уроки по $40 — нікому нічого не винен');
  same(S.creditOf(st.id), 0, 'запас теж нуль');

  // залишок у доларах — за нинішнім курсом, один раз
  S.add('payments', { studentId: st.id, date: isoIn(-1, '00:00').slice(0, 10), amount: 10, currency: 'USD', rate: 39 });
  same(S.balance(st.id), 10 * USD, 'аванс $10 = $10 × нинішній курс');
  S.add('lessons', { studentId: st.id, date: isoIn(-1, '12:00'), status: 'done', price: 100, currency: 'UAH' });
  same(S.balance(st.id), 10 * USD - 100, 'гривневий урок віднімається точно');

  // валюти, якої немає в нинішніх курсах, — за курсом самого запису
  var S2 = freshStore().S;
  var st2 = S2.add('students', { name: 'Фунтовий', grade: '11 клас', price: 500, currency: 'UAH', schedule: [] });
  S2.add('payments', { studentId: st2.id, date: isoIn(-3, '00:00').slice(0, 10), amount: 10, currency: 'GBP', rate: 50 });
  same(S2.balance(st2.id), 500, 'без нинішнього курсу — за курсом запису');
});

scenario('Повернення з архіву: межа — сама мить архівації', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '17:43');
  S.setArchived(x.st.id, true);
  ok(String(S.get('students', x.st.id).archivedAt).length > 10, 'запамʼятовано мить, а не лише день');

  var m = new Date(); m.setDate(m.getDate() - 2); m.setHours(12, 0, 0, 0);
  S.get('students', x.st.id).archivedAt = m.toISOString();
  var before = S.add('lessons', { studentId: x.st.id, date: isoIn(-2, '09:00'), status: 'planned', fromTemplate: 1 });
  var during = S.add('lessons', { studentId: x.st.id, date: isoIn(-2, '15:00'), status: 'planned', fromTemplate: 1 });
  S.setArchived(x.st.id, false);
  ok(!!S.get('lessons', before.id), 'урок того ж дня до архівації лишився');
  ok(!S.get('lessons', during.id), 'урок після архівації прибрано');

  // стара позначка — лише день: той день цілком лишається
  var y = studentWithSlot(S, 3, '17:47');
  S.update('students', y.st.id, { archived: true, archivedAt: isoIn(-2, '00:00').slice(0, 10) });
  var sameDay = S.add('lessons', { studentId: y.st.id, date: isoIn(-2, '15:00'), status: 'planned', fromTemplate: 1 });
  var next = S.add('lessons', { studentId: y.st.id, date: isoIn(-1, '15:00'), status: 'planned', fromTemplate: 1 });
  S.setArchived(y.st.id, false);
  ok(!!S.get('lessons', sameDay.id), 'за старою позначкою день архівації не чіпається');
  ok(!S.get('lessons', next.id), 'наступний день — прибрано');
});

scenario('Урок із дошкою несе позначку, і порожнім його не вважає жоден пристрій', function () {
  var S = freshStore().S;
  var x = studentWithSlot(S, 3, '17:51');
  S.fillStudentTemplate(x.st.id, 7);
  var l = lessonsAt(S, x.st.id, x.iso)[0];
  var b = S.ensureBoard(l.id);
  b.slides[0].items.push({ id: 'i1', t: 'p', d: [1, 2, 3] });
  S.saveBoard(b);
  same(S.get('lessons', l.id).hasBoard, 1, 'намальоване — урок позначено');

  // інший пристрій: урок із позначкою, а дошка сюди ще не доїхала
  var y = studentWithSlot(S, 4, '17:53');
  S.fillStudentTemplate(y.st.id, 7);
  var far = lessonsAt(S, y.st.id, y.iso)[0];
  S.update('lessons', far.id, { hasBoard: 1 });
  S.setArchived(y.st.id, true);
  ok(!!S.get('lessons', far.id), 'архів не прибрав урок, дошка якого є деінде');

  // дошки, намальовані ще до позначки
  var z = studentWithSlot(S, 5, '17:55');
  S.fillStudentTemplate(z.st.id, 7);
  var old = lessonsAt(S, z.st.id, z.iso)[0];
  S.db().boards.push({ id: 'bold', lessonId: old.id, slides: [{ id: 's0', items: [{ id: 'q', t: 'p', d: [1] }] }] });
  ok(S.markDrawnLessons() >= 1 && S.get('lessons', old.id).hasBoard === 1, 'давня дошка — урок позначено при перевірці');
});

scenario('Прибирання, відкладене без мережі, доробляється, щойно дошки сервера відомі', function () {
  var t = freshStore();
  var S = t.S, ctx = t.ctx;
  var server = null;                                  // список дошок сервера ще невідомий
  ctx.Cloud = { available: function () { return true; }, signedIn: function () { return true; } };
  ctx.BoardOps = { serverHas: function () { return server; } };

  // зміна розкладу
  var x = studentWithSlot(S, 3, '17:57');
  S.fillStudentTemplate(x.st.id, 7);
  var oldSlot = lessonsAt(S, x.st.id, x.iso)[0];
  S.update('students', x.st.id, { schedule: [{ day: weekday(isoIn(4, '18:00')), time: '18:00' }] });
  same(S.pruneStudentTemplate(x.st.id), 0, 'без знання дошок сервера нічого не прибрано');
  ok(!!S.get('lessons', oldSlot.id), 'старий день поки лишився');

  // архів
  var y = studentWithSlot(S, 3, '17:59');
  S.fillStudentTemplate(y.st.id, 7);
  var ahead = lessonsAt(S, y.st.id, y.iso)[0];
  S.setArchived(y.st.id, true);
  ok(!!S.get('lessons', ahead.id), 'майбутній урок архівного поки лишився');

  // повернення з архіву: урок часу відсутності
  var z = studentWithSlot(S, 3, '18:03');
  var m = new Date(); m.setDate(m.getDate() - 3);
  S.update('students', z.st.id, { archived: true, archivedAt: m.toISOString() });
  var gap = S.add('lessons', { studentId: z.st.id, date: isoIn(-1, '18:03'), status: 'planned', fromTemplate: 1 });
  S.setArchived(z.st.id, false);
  ok(!!S.get('lessons', gap.id), 'урок часу відсутності поки лишився');
  ok(!!t.ls['mathhub.tidy'], 'усе це запамʼятовано на потім');

  server = false;                                     // дошки сервера прочитано: цих уроків там немає
  ok(S.runTidy() >= 3, 'доробилось');
  ok(!S.get('lessons', oldSlot.id), 'старий день розкладу прибрано');
  ok(!S.get('lessons', ahead.id), 'майбутній урок архівного прибрано');
  ok(!S.get('lessons', gap.id), 'урок часу відсутності прибрано');
  ok(!t.ls['mathhub.tidy'], 'список відкладеного порожній');
});

scenario('Картка учня: сплачено − нараховано = баланс, і без нинішнього курсу — середній курс записів', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Змішаний', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  S.add('payments', { studentId: st.id, date: isoIn(-20, '00:00').slice(0, 10), amount: 90, currency: 'USD', rate: 41 });
  S.add('lessons', { studentId: st.id, date: isoIn(-15, '10:00'), status: 'done', price: 40, currency: 'USD', rate: 42 });
  S.setStudentCurrency(st.id, 'UAH');
  S.update('students', st.id, { currency: 'UAH', price: 1600 });
  S.add('lessons', { studentId: st.id, date: isoIn(-2, '10:00'), status: 'done', price: 700, currency: 'UAH' });
  same(Math.round((S.paidOf(st.id) - S.chargedOf(st.id)) * 100) / 100, S.balance(st.id), 'сплачено − нараховано = баланс');
  same(S.balance(st.id), 50 * USD - 700, 'залишок $50 за нинішнім курсом мінус гривневий урок');

  var S2 = freshStore().S;
  var st2 = S2.add('students', { name: 'Фунтовий2', grade: '11 клас', price: 500, currency: 'UAH', schedule: [] });
  S2.add('payments', { studentId: st2.id, date: isoIn(-9, '00:00').slice(0, 10), amount: 10, currency: 'GBP', rate: 50 });
  S2.add('payments', { studentId: st2.id, date: isoIn(-3, '00:00').slice(0, 10), amount: 10, currency: 'GBP' });
  same(S2.balance(st2.id), 1000, 'запис без курсу рахується за середнім курсом інших, а не як нуль');
});

scenario('Нова ціна учня — лише урокам зі старою ціною', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Ціна', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  var plain = S.add('lessons', { studentId: st.id, date: isoIn(2, '10:00'), status: 'planned', price: 500, currency: 'UAH' });
  var discount = S.add('lessons', { studentId: st.id, date: isoIn(3, '10:00'), status: 'planned', price: 400, currency: 'UAH' });
  var prepaid = S.add('lessons', { studentId: st.id, date: isoIn(4, '10:00'), status: 'planned', price: 500, currency: 'UAH' });
  S.setLessonPaid(prepaid.id, true);
  var past = S.add('lessons', { studentId: st.id, date: isoIn(-2, '10:00'), status: 'planned', price: 500, currency: 'UAH' });
  var list = S.plannedToReprice(st.id, 500, 'UAH').map(function (l) { return l.id; });
  same(list.join(','), plain.id, 'лише звичайний майбутній урок');
  ok(list.indexOf(discount.id) < 0 && list.indexOf(prepaid.id) < 0 && list.indexOf(past.id) < 0,
    'знижка, оплачений наперед і минулий — не чіпаються');
});

/* Дохід на телефоні й ноутбуці відрізнявся на 9 ₴. Оплата, внесена, поки
   архівного курсу того дня ще не було, лишалась без курсу назавжди — і
   кожен пристрій рахував її своїм курсом. Тепер, щойно курс дня відомий,
   перший пристрій записує його в сам запис, і запис їде на решту. */
scenario('Курс дописується в старі оплати й уроки, щойно справжній курс дня відомий', function () {
  var t = freshStore();
  var S = t.S;
  S.freezeMissingRates();                       // приклади в стартовій базі — окремо від перевірки
  var st = S.add('students', { name: 'Дозамороз', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  var pay = S.add('payments', { studentId: st.id, date: isoIn(-10, '00:00').slice(0, 10), amount: 80, currency: 'USD' });
  var done = S.add('lessons', { studentId: st.id, date: isoIn(-9, '10:00'), status: 'done', price: 40, currency: 'USD' });
  var plan = S.add('lessons', { studentId: st.id, date: isoIn(3, '10:00'), status: 'planned', price: 40, currency: 'USD' });
  var own = S.add('payments', { studentId: st.id, date: isoIn(-8, '00:00').slice(0, 10), amount: 40, currency: 'USD', rate: 39 });
  var uah = S.add('payments', { studentId: st.id, date: isoIn(-7, '00:00').slice(0, 10), amount: 500, currency: 'UAH' });
  Object.keys(t.marks).forEach(function (k) { delete t.marks[k]; });

  same(S.freezeMissingRates(), 2, 'дописано двом записам: оплаті й проведеному уроку');
  same(S.get('payments', pay.id).rate, USD, 'оплата — з курсом свого дня');
  same(S.get('lessons', done.id).rate, USD, 'проведений урок — теж');
  ok(!(S.get('lessons', plan.id).rate > 0), 'запланований урок — без курсу: гроші ще не факт');
  same(S.get('payments', own.id).rate, 39, 'уже записаний курс не чіпаємо');
  ok(!(S.get('payments', uah.id).rate > 0), 'гривнева оплата — без курсу');
  ok(t.marks['payments/' + pay.id] === 'mark', 'запис позначено до відправлення — курс поїде на інші пристрої');
  same(S.freezeMissingRates(), 0, 'вдруге — нічого');

  var t2 = freshStore({ historic: function () { return false; } });    // курсу дня ще немає
  var st2 = t2.S.add('students', { name: 'Чекає', grade: '11 клас', price: 40, currency: 'USD', schedule: [] });
  var p2 = t2.S.add('payments', { studentId: st2.id, date: isoIn(-10, '00:00').slice(0, 10), amount: 80, currency: 'USD' });
  same(t2.S.freezeMissingRates(), 0, 'без справжнього курсу дня нічого не вигадуємо');
  ok(!(t2.S.get('payments', p2.id).rate > 0), 'оплата чекає справжнього курсу');
});

/* Телефон падав («Aw, Snap!») щоразу на старті: щоденна страхова копія
   складала в один рядок усю базу з дошками — 82 МБ тексту з відступами
   на 50 МБ дошок — і памʼяті не вистачало. Дошки бережуться окремо
   (журнал на сервері, історія дошки), тож у щоденну копію їм не треба. */
scenario('Щоденна страхова копія — без дошок і без відступів', function () {
  var t = freshStore();
  var S = t.S;
  var st = S.add('students', { name: 'Копія', grade: '9 клас', price: 500, schedule: [] });
  var l = S.add('lessons', { studentId: st.id, date: isoIn(1, '10:00'), status: 'planned', price: 500 });
  var b = S.ensureBoard(l.id);
  b.slides[0].items.push({ id: 'x1', t: 'p', d: new Array(2000).fill(1) });
  var copy = S.safetyJSON();
  var back = JSON.parse(copy);
  ok(!back.boards, 'дошок у копії немає');
  ok(back.students && back.students.some(function (s) { return s.id === st.id; }), 'учні — є');
  ok(back.lessons && back.lessons.some(function (x) { return x.id === l.id; }), 'уроки — є');
  ok(copy.indexOf('\n  ') < 0, 'без відступів — удвічі менше тексту');
  ok(S.exportJSON().indexOf('\n  ') < 0, 'і файл резервної копії теж без відступів');
});

/* 02.12: на дошці учня у «Матеріалах» не було закріпленого за ним
   матеріалу — лише відкритий за посиланням на цьому уроці. */
scenario('Матеріали на дошці: відкрите на уроці, далі закріплене за учнем, далі бібліотека', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Родрік', grade: '9 клас', price: 500, schedule: [] });
  S.db().materials.length = 0;            // без демо-бібліотеки
  var other = S.add('students', { name: 'Інший', grade: '9 клас', price: 500, schedule: [] });
  var a = S.add('materials', { title: 'Тиждень 1', type: 'file', topic: 'Математика 5', students: [st.id] });
  var b = S.add('materials', { title: 'Тиждень 2', type: 'file', topic: 'Математика 5', students: [st.id, other.id] });
  var c = S.add('materials', { title: 'Карти знань', type: 'file', topic: 'Загальне' });
  var d = S.add('materials', { title: 'Чуже', type: 'file', topic: 'Загальне', students: [other.id] });
  var g = S.materialGroups([b.id], st.id);
  var names = g.map(function (x) { return x.title + ': ' + x.items.map(function (m) { return m.title; }).join(', '); });
  ok(names[0] === 'Відкрито учневі на цьому уроці: Тиждень 2', 'перше — відкрите на уроці (' + names[0] + ')');
  ok(names[1] === 'Закріплено за учнем · Родрік: Тиждень 1', 'друге — закріплене за учнем, без повтору (' + names[1] + ')');
  ok(names.slice(2).join(' | ') === 'Загальне: Карти знань, Чуже', 'решта — розділами, чуже закріплене теж там (' + names.slice(2).join(' | ') + ')');
  var none = S.materialGroups([], null);
  ok(none.map(function (x) { return x.title; }).join(',') === 'Загальне,Математика 5', 'власна справа (без учня) — лише розділи');
  ok(S.materialGroups([], st.id)[0].title === 'Закріплено за учнем · Родрік', 'нічого не відкрито — закріплене першим');
  void c; void d;
});

scenario('Скасовані й пропущені: втрачені гроші, години й причини', function () {
  var S = freshStore().S;
  var a = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  var b = S.add('students', { name: 'Бен', grade: '11 клас', price: 20, currency: 'USD', schedule: [] });
  function L(st, date, extra) {
    return S.add('lessons', Object.assign({ studentId: st.id, date: date, duration: 60, price: st.price,
      currency: st.currency, status: 'planned' }, extra || {}));
  }
  L(a, '2020-03-02T16:00', { status: 'done' });
  L(a, '2020-03-09T16:00', { status: 'done', duration: 90, price: 750 });
  L(b, '2020-03-03T18:00', { status: 'done', rate: 25 });
  var c1 = L(a, '2020-03-16T16:00');
  ok(S.cancelLesson(c1.id, 'ill', ' температура ', new Date(2020, 2, 16, 9, 0)), 'скасовано');
  var c2 = L(b, '2020-03-10T18:00', { rate: 25 });
  S.cancelLesson(c2.id, 'trip', '', new Date(2020, 2, 5, 12, 0));
  var c3 = L(a, '2020-03-23T16:00');
  S.cancelLesson(c3.id, 'ill', '', new Date(2020, 2, 22, 10, 0));
  L(a, '2020-03-30T16:00', { status: 'missed' });
  L(a, '2020-03-25T16:00', { status: 'cancelled' });                    // скасований давно, без причини
  L(a, '2020-03-26T16:00', { status: 'moved' });                        // перенесений — не втрата
  L(a, '2020-04-06T16:00', { status: 'cancelled', cancelReason: 'ill' }); // інший місяць

  var l1 = S.get('lessons', c1.id);
  same(l1.status + '|' + l1.cancelReason + '|' + l1.cancelNote, 'cancelled|ill|температура', 'урок пам’ятає причину й примітку');
  same(new Date(l1.cancelledAt).getHours(), 9, 'і коли скасували');
  ok(!S.cancelLesson(S.db().lessons.filter(function (l) { return l.status === 'done' && l.studentId === a.id; })[0].id, 'ill'),
    'проведений урок не скасовується');

  var r = S.lossReport(new Date(2020, 2, 1), new Date(2020, 2, 31));
  same(r.worked.n + ' уроків, ' + r.worked.min + ' хв, ' + r.worked.uah + ' ₴', '3 уроків, 210 хв, 1750 ₴', 'відпрацьовано');
  same(r.lost.n + ' уроків, ' + r.lost.min + ' хв, ' + r.lost.uah + ' ₴', '5 уроків, 300 хв, 2500 ₴',
    'втрачено: скасовані й пропуск, без перенесеного й чужого місяця; долари — за курсом уроку');
  same(r.late, 2, 'в останню мить: менше ніж за добу (один) і пропуск');
  same(r.reasons.map(function (x) { return x.id + ':' + x.n; }).join(','), 'ill:2,trip:1,noshow:1,none:1',
    'причини — від найчастішої; пропуск і «не вказано» окремо');
  same(r.reasons[0].label, 'Хвороба', 'з назвою');
  same(r.students.map(function (x) { return x.id + ':' + x.n; }).join(','), a.id + ':4,' + b.id + ':1', 'учні — від найбільшої втрати');
  ok(Math.abs(r.share - 300 / 510) < 1e-9, 'частка втрачених годин від запланованих');
  same(Math.round(r.perHour), 500, 'заробіток за відпрацьовану годину');
  same(r.lessons.length, 5, 'список втрачених уроків');
  same(S.lossReport(new Date(2019, 0, 1), new Date(2019, 0, 31)).lost.n, 0, 'порожній місяць — нулі');
});

scenario('Своя причина скасування: «Інше» → вписав → стала варіантом', function () {
  var S = freshStore().S;
  var id = S.addCancelReason('  Олімпіада  з математики ');
  ok(/^c_/.test(id), 'нова причина — власний id');
  var list = S.cancelReasons();
  same(list[list.length - 1].id, 'other', '«Інше» лишається останнім');
  same(list[list.length - 2].label, 'Олімпіада з математики', 'своя — перед «Інше», без зайвих пробілів');
  same(S.addCancelReason('олімпіада з математики'), id, 'та сама назва (інший регістр) — та сама причина, не дубль');
  same(S.cancelReasons().length, list.length, 'список не виріс');
  same(S.addCancelReason('хвороба'), 'ill', 'назва вбудованої — вбудована');
  same(S.addCancelReason('   '), '', 'порожнє — нічого');
  var a = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  var l = S.add('lessons', { studentId: a.id, date: '2020-05-04T16:00', duration: 60, price: 500, status: 'planned' });
  S.cancelLesson(l.id, id);
  same(S.lossReasonLabel(S.get('lessons', l.id)), 'Олімпіада з математики', 'урок показує свою причину');
  same(S.lossReport(new Date(2020, 4, 1), new Date(2020, 4, 31)).reasons[0].label, 'Олімпіада з математики', 'і розбір у «Фінансах»');
});

/* 03.12, вікно «Скасовані уроки»: «мати змогу тут внести причину». */
scenario('Причина скасування — заднім числом, з розбору у «Фінансах»', function () {
  var S = freshStore().S;
  var a = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, currency: 'UAH', schedule: [] });
  function L(date, extra) {
    return S.add('lessons', Object.assign({ studentId: a.id, date: date, duration: 60, price: 500, status: 'planned' }, extra || {}));
  }
  function why() {
    return S.lossReport(new Date(2020, 5, 1), new Date(2020, 5, 30)).reasons.map(function (x) { return x.id + ':' + x.n; }).join(',');
  }
  var l = L('2020-06-10T16:00'), missed = L('2020-06-11T16:00', { status: 'missed' }), done = L('2020-06-12T16:00', { status: 'done' });
  S.cancelLesson(l.id, '', 'лист від мами', new Date(2020, 5, 9, 12, 0));
  same(why(), 'noshow:1,none:1', 'спершу причини немає');
  var was = Object.assign({}, S.get('lessons', l.id));
  ok(S.setCancelReason(l.id, 'ill'), 'внесено');
  same(why(), 'ill:1,noshow:1', 'розбір одразу інший');
  var now = S.get('lessons', l.id);
  same([now.status, now.cancelledAt, now.cancelNote, now.price, now.date].join(),
    [was.status, was.cancelledAt, was.cancelNote, was.price, was.date].join(), 'решту уроку не зачеплено: коли скасовано, примітка, ціна');
  S.setCancelReason(l.id, S.addCancelReason('Олімпіада'));
  same(S.lossReasonLabel(S.get('lessons', l.id)), 'Олімпіада', 'своя причина теж');
  S.setCancelReason(l.id, '');
  same(why(), 'noshow:1,none:1', 'і знову «не вказано»');
  ok(!S.setCancelReason(missed.id, 'ill') && !S.setCancelReason(done.id, 'ill') && !S.setCancelReason('нема', 'ill'),
    'пропуск, проведений і неіснуючий — не чіпаємо');
  ok(!S.get('lessons', done.id).cancelReason, 'у проведеного причини не зʼявилось');
});

/* 03.12: «хочу мати змогу одразу в учні додати матеріал, який тільки на
   компі». Досі: розділ «Матеріали» → форма → картка учня → «Прикріпити». */
scenario('Файл із компʼютера — матеріал учня одразу, і лише на компʼютері', function () {
  var S = freshStore().S;
  S.db().materials.length = 0;
  var st = S.add('students', { name: 'Родрік', grade: '9 клас', price: 500, schedule: [] });
  var m = S.addFileMaterial({ key: 'file_a', name: 'Тиждень 3. Корені.pdf', size: 10, type: 'application/pdf' }, st.id, true);
  same(m.title, 'Тиждень 3. Корені', 'назва — з імені файлу, без розширення');
  same(m.type + ' / ' + m.topic, 'file / Родрік', 'у бібліотеці — в категорії з іменем учня');
  var g = S.materialGroups([], st.id)[0];
  same(g.title + ': ' + g.items[0].title, 'Закріплено за учнем · Родрік: Тиждень 3. Корені',
    'у вікні «Матеріали» — одразу серед закріплених за учнем');
  ok(S.usedImageKeys().indexOf('file_a') >= 0, 'файл вживаний: прибирання його не зачепить, у резервну копію він іде');
  ok(S.serverImageKeys().indexOf('file_a') < 0, 'на сервер не йде');
  ok(S.imageKeysHere(true).indexOf('file_a') < 0, 'на телефоні його й не шукають: «Чи все ціле» не бʼє на сполох');
  ok(S.imageKeysHere(false).indexOf('file_a') >= 0, 'а на компʼютері, якщо зникне, — видно');
  ok(/лише на компʼютері/.test(S.fileMissing('file_a', 'Тиждень 3.pdf')), 'відкрили там, де його немає, — сказано, де він');
  ok(/ні на сервері/.test(S.fileMissing('file_zzz', 'Інший.pdf')), 'звичайний зниклий файл — як і було');

  S.update('materials', m.id, { local: false });
  ok(S.serverImageKeys().indexOf('file_a') >= 0, 'позначку знято — файл піде й на сервер');
  S.update('materials', m.id, { local: true });
  S.add('materials', { title: 'Той самий файл у бібліотеці', type: 'file', topic: 'Загальне',
    files: [{ key: 'file_a', name: 'x.pdf' }] });
  ok(S.serverImageKeys().indexOf('file_a') >= 0, 'той самий файл у звичайному матеріалі — там він потрібен і на сервері');

  var free = S.addFileMaterial({ key: 'file_b', name: 'картка', size: 1 }, null, false);
  same(free.title, 'картка', 'імʼя без розширення — як є');
  ok(!(free.students || []).length && !free.local, 'без учня (власна справа) — просто в бібліотеку; не лише тут — звичайний');
  same(free.topic, 'Загальне', 'без учня — категорія «Загальне»');
  var kira = S.add('students', { name: ' кіра ', price: 500, schedule: [] });
  S.add('materials', { title: 'x', type: 'file', topic: 'Кіра' });
  same(S.addFileMaterial({ key: 'file_k', name: 'К.pdf', size: 1 }, kira.id, true).topic, 'Кіра', 'категорія учня вже є — у неї, а не в майже таку саму');
  same(S.addFileMaterial({ key: 'file_c', name: '.pdf', size: 1 }, null, false).title, '.pdf', 'імʼя з самого розширення — не порожня назва');

  S.pinMaterial(free.id, st.id);
  S.pinMaterial(free.id, st.id);
  same(S.get('materials', free.id).students.join(), st.id, 'закріпити двічі — один раз');
});

scenario('Категорії матеріалів: вибрати наявну або назвати нову', function () {
  var S = freshStore().S;
  S.db().materials.length = 0;
  same(S.matTopics().join(), 'Загальне', 'бібліотека порожня — є хоча б «Загальне»');
  ['IB', '8 клас', 'IB', '', 'Загальне', 'Kira'].forEach(function (t, i) {
    S.add('materials', { title: 'м' + i, type: 'note', topic: t });
  });
  same(S.matTopics().join(' | '), 'Загальне | 8 клас | IB | Kira', 'усі наявні, кожна раз, за абеткою, «Загальне» перша');
  same(S.matTopic('Геометрія'), 'Геометрія', 'нова назва — нова категорія');
  same(S.matTopic('  ib '), 'IB', 'майже та сама назва — наявна категорія, а не двійник');
  same(S.matTopic('Карти   доведень '), 'Карти доведень', 'зайві пробіли прибрано');
  same(S.matTopic(''), 'Загальне', 'без назви — «Загальне»');
  same(S.matTopic(undefined), 'Загальне', 'і коли поля немає взагалі');
});

/* 04.12: «коли заходжу на дошку учня, то маю потрапляти на слайд, на якому був востаннє». */
scenario('Дошка відкривається на слайді, де був востаннє', function () {
  var S = freshStore().S;
  var st = S.add('students', { name: 'Роман', grade: '9 клас', price: 500, schedule: [] });
  var a = S.add('lessons', { studentId: st.id, date: '2020-06-10T16:00', duration: 60, price: 500, status: 'done' });
  var b = S.add('lessons', { studentId: st.id, date: '2020-06-17T16:00', duration: 60, price: 500, status: 'done' });
  var board = S.ensureBoard(a.id);
  board.slides.push(S.newSlide('Другий'), S.newSlide('Третій'));
  same(S.boardStart(a.id), 0, 'ще ніде не був — перший слайд');
  S.rememberSlide(a.id, board.slides[2].id);
  same(S.boardStart(a.id), 2, 'був на третьому — відкривається третій');
  same(S.boardStart(b.id), 0, 'інша дошка — своя памʼять');
  board.slides.unshift(S.newSlide('Новий спереду'));
  same(board.slides[S.boardStart(a.id)].title, 'Третій', 'слайди пересунулись — той самий слайд, а не той самий номер');
  var gone = board.slides[S.boardStart(a.id)].id;
  board.slides = board.slides.filter(function (x) { return x.id !== gone; });
  same(S.boardStart(a.id), 0, 'слайд видалили — перший, без помилки');
  for (var i = 0; i < 400; i++) S.rememberSlide('l' + i, 'sl' + i);
  ok(localStorage_size(S) < 30000, 'памʼять не росте без кінця');
  S.rememberSlide(a.id, board.slides[1].id);
  same(S.boardStart(a.id), 1, 'найсвіжіше лишається');
});
/* 04.12: фото учня з Telegram — «зазвичай на дошку, яка вже була відкрита, і на слайд, який був останній». */
scenario('Куди класти учнівське: дошка учня, відкрита востаннє, і її останній слайд', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Роман', grade: '9 клас', price: 500, schedule: [] });
  var o = S.add('students', { name: 'Оля', grade: '9 клас', price: 500, schedule: [] });
  function L(st, d, status) { return S.add('lessons', { studentId: st.id, date: d, duration: 60, price: 500, status: status || 'done' }); }
  same(S.studentBoard(r.id), null, 'уроків немає — і дошки немає');
  var next = L(r, '2099-01-05T16:00', 'planned'), past = L(r, '2020-06-01T16:00'), older = L(r, '2020-05-01T16:00');
  same(S.studentBoard(r.id).lessonId, past.id, 'дошок ще немає — урок, що вже був, найпізніший');
  var b1 = S.ensureBoard(older.id), b2 = S.ensureBoard(past.id), ob = S.ensureBoard(L(o, '2020-06-02T16:00').id);
  b1.slides.push(S.newSlide('Другий'));
  tick(); S.rememberSlide(older.id, b1.slides[1].id);
  tick(); S.rememberSlide(ob.lessonId, ob.slides[0].id);
  var w = S.studentBoard(r.id);
  same(w.lessonId + '|' + w.slideId, older.id + '|' + b1.slides[1].id, 'дошка учня, відкрита останньою (а не чужа), і слайд, де лишили');
  tick(); S.rememberSlide(past.id, b2.slides[0].id);
  same(S.studentBoard(r.id).lessonId, past.id, 'відкрили іншу — тепер вона');
  void next;
});

/* 05.12: «з розкладу — одразу на останню використану дошку». Відкрили
   дошку й нічого не перемикали — це теж «відкривали». (Перелік уроків «за
   останніми дошками» прибрано 16.12: дошка в учня одна.) */
scenario('Дошка учня — відкрита останньою; просто відкрили — теж рахується', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Роман', grade: '9 клас', price: 500, schedule: [] });
  function L(d) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: 'done' }); }
  var a = L('2020-05-01T16:00'), b = L('2020-06-01T16:00');
  L('2020-07-01T16:00');
  var ba = S.ensureBoard(a.id), bb = S.ensureBoard(b.id);
  ba.slides.push(S.newSlide('Другий'));
  tick(); S.rememberSlide(a.id, ba.slides[1].id);
  tick(); S.boardOpened(b.id, bb.slides[0].id);
  same(S.studentBoard(r.id).lessonId, b.id, 'відкрили дошку, нічого не перемикаючи, — вона й остання');
  tick(); S.boardOpened(a.id, ba.slides[1].id);
  var w = S.studentBoard(r.id);
  same(w.lessonId + '|' + w.slideId, a.id + '|' + ba.slides[1].id, 'знову відкрили першу — вона, і слайд той самий, де лишили');
});

/* 09.12: «не працює кнопка останні дошки» — у Musaed дошка Trial (05.12)
   стояла в самому низу, під 16 уроками без дошок, а імʼя в розкладі вело на
   порожню сьогоднішню. Записи «відкривали» ведуться лише з 08.12; дошка, з
   якою працювали раніше, рахувалась «ніколи не відкритою». А кожна дошка сама
   знає, коли її востаннє змінювали (updatedAt). */
scenario('Дошка без запису «відкривали» — за останньою зміною, а не «ніколи»', function () {
  var S = freshStore().S;
  var r = S.add('students', { name: 'Мусаед', grade: 'дорослий', price: 500, schedule: [] });
  function L(d, status) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: status }); }
  var older = L('2026-12-01T19:00', 'done'), trial = L('2026-12-05T18:00', 'done');
  L('2026-12-09T15:00', 'planned'); L('2027-01-30T18:00', 'planned');
  var bo = S.ensureBoard(older.id), bt = S.ensureBoard(trial.id);
  bo.updatedAt = '2026-12-01T19:55:00.000Z';
  bt.updatedAt = '2026-12-05T18:16:06.483Z';         // працювали до 08.12 — записів «відкривали» немає
  same(S.studentBoard(r.id).lessonId, trial.id, 'імʼя в розкладі — на цю ж дошку, а не на порожню сьогоднішню');
  S.boardOpened(older.id, bo.slides[0].id);
  var w = S.studentBoard(r.id);
  same(w.lessonId + '|' + w.slideId, older.id + '|' + bo.slides[0].id, 'і з розкладу — на неї, на той самий слайд');
});

/* 12.12: «відкрив заняття за 13, але ж відкривається насправді за 5-те.
   Походу треба, щоб була одна дошка на всі заняття, буду тоді робити більше
   слайдів». */
scenario('Одна дошка на всі уроки учня: новий урок відкриває ту саму, а не порожню свою', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  function student(n) { return S.add('students', { name: n, grade: '9 клас', price: 500, schedule: [] }); }
  var r = student('Мусаед'), o = student('Оля');
  function L(st, d, status) { return S.add('lessons', { studentId: st.id, date: d, duration: 60, price: 500, status: status || 'done' }); }
  function draw(l) { tick(); var b = S.ensureBoard(l.id); b.slides[0].items.push({ t: 'p', id: 'it_' + l.id }); S.saveBoard(b); }
  var trial = L(r, '2026-12-05T18:00'), next = L(r, '2026-12-13T19:00', 'planned'), far = L(r, '2027-01-30T18:00', 'planned');
  var alien = L(o, '2026-12-13T20:00', 'planned');
  same(S.boardOf(next.id), next.id, 'дошок ще немає — перша почнеться на цьому уроці');
  draw(trial);
  same([S.boardOf(trial.id), S.boardOf(next.id), S.boardOf(far.id)].join(), [trial.id, trial.id, trial.id].join(),
    'почали на 05.12 — її ж відкривають і 13.12, і 30.01');
  same(S.boardOf(alien.id), alien.id, 'в іншого учня — своя');

  // до цього рішення урок 13.12 уже відкривали — лишилась порожня дошка, свіжіша за справжню
  tick(); S.ensureBoard(next.id); S.boardOpened(next.id, 'sl0-' + next.id);
  same(S.boardOf(next.id), trial.id, 'порожня дошка, яку колись відкрили, нічого не підміняє');
  same(S.studentBoard(r.id).lessonId, trial.id, 'і з розкладу, і фото з Telegram — теж на справжню');

  // окремі дошки, зроблені до цього рішення, лишаються на своїх уроках
  var old = L(r, '2026-09-05T18:00');
  draw(old);
  draw(trial);
  same(S.boardOf(old.id), old.id, 'давній урок зі своєю дошкою відкриває свою');
  same(S.boardOf(next.id), trial.id, 'а нові уроки — ту, з якою працювали останньою');

  var gone = L(r, '2026-10-01T18:00');
  gone.hasBoard = 1;
  same(S.boardOf(gone.id), gone.id, 'дошка уроку є, та сюди ще не доїхала — чекаємо її, а не підсовуємо іншу');
  var own = S.add('desk', { title: 'Конспект' });
  same(S.boardOf(own.id), own.id, 'власна справа — завжди своя дошка');

  /* Новому учневі посилання надсилають ще до першого штриха, а урок тим
     часом переносять: малювати треба на тій дошці, яку він бачить. */
  var sent = L(o, '2026-12-13T20:00', 'planned'), later = L(o, '2026-12-14T20:00', 'planned');
  tick(); S.ensureBoard(sent.id).share = { token: 'код' };
  same(S.boardOf(later.id), sent.id, 'ще порожня дошка — теж дошка учня, другої не заводимо');
});

/* 16.12: «коли заходжу на дошку, я можу провести останнє заняття». Досі
   брався найближчий до цієї миті урок — а вже наступного дня після уроку
   найближчим ставав майбутній, і «Проведено» в шапці позначило б його. */
scenario('Який урок зараз на дошці: сьогоднішній, а як сьогодні нема — останній, що був', function () {
  var S = freshStore().S, r = S.add('students', { name: 'Мусаед', grade: '9 клас', price: 500, schedule: [] });
  function L(d, status) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: status || 'planned' }); }
  function draw(l) { var b = S.ensureBoard(l.id); b.slides[0].items.push({ t: 'p', id: 'it_' + l.id }); S.saveBoard(b); return b; }
  var trial = L('2026-12-05T18:00', 'done'), off = L('2026-12-12T19:00', 'cancelled'), next = L('2026-12-13T19:00'), far = L('2026-12-20T19:00');
  draw(trial);
  function on(when) { var l = S.boardLesson(trial.id, new Date(when)); return l && l.id; }
  same(on('2026-12-13T19:20'), next.id, 'посеред уроку — він сам');
  same(on('2026-12-13T09:00'), next.id, 'зранку в день уроку — вже він: до нього й готуються');
  same(on('2026-12-17T10:00'), next.id, 'за кілька днів після уроку — він, хоч наступний уже ближче: «Проведено» не позначить майбутній');
  same(on('2026-12-12T21:00'), trial.id, 'напередодні ввечері — той, що був, а не завтрашній (сьогоднішній скасовано)');
  same(on('2026-12-06T10:00'), trial.id, 'назавтра після уроку — той, що був');
  trial.status = 'cancelled';
  same(on('2026-12-06T10:00'), next.id, 'урок, на якому почали дошку, скасували — дошка жива, а показуємо наступний');
  trial.status = 'done';
  var old = L('2026-09-05T18:00', 'done');
  draw(old).updatedAt = '2026-09-05T19:00:00.000Z';
  same(S.boardLesson(old.id, new Date('2026-12-13T19:20')).id, old.id, 'окрема давня дошка — завжди її урок');
  same(S.boardLesson(S.add('desk', { title: 'Конспект' }).id), null, 'власна справа — без уроку');

  // сторінка учня: «Дошка» відкриває дошку на тому самому уроці
  var morning = L('2026-12-23T09:00'), evening = L('2026-12-23T17:00');
  same(S.lessonNow(r.id, new Date('2026-12-23T10:00')).id, morning.id, 'два уроки за день: щойно був ранковий — він');
  same(S.lessonNow(r.id, new Date('2026-12-23T15:00')).id, evening.id, 'а ближче до вечірнього — вечірній');
  var n = S.add('students', { name: 'Новий', grade: '9 клас', price: 500, schedule: [] });
  same(S.lessonNow(n.id), undefined, 'уроків ще немає — і уроку для дошки немає');
  var first = S.add('lessons', { studentId: n.id, date: '2026-12-13T18:00', duration: 60, price: 500, status: 'planned' });
  S.add('lessons', { studentId: n.id, date: '2026-12-20T18:00', duration: 60, price: 500, status: 'planned' });
  draw(first);
  same(S.lessonNow(n.id, new Date('2026-12-13T19:10')).id, first.id, 'дошку почали на сьогоднішньому уроці — він і є, хоч дошка «своя»');
  // огляд 16.12: дошку почали на єдиному уроці, а його скасували — дошка є, тож є й урок, на якому її відкрити
  var lone = S.add('students', { name: 'Олег', grade: '9 клас', price: 500, schedule: [] });
  var only = S.add('lessons', { studentId: lone.id, date: '2026-12-05T18:00', duration: 60, price: 500, status: 'done' });
  draw(only); only.status = 'cancelled';
  same((S.lessonNow(lone.id, new Date('2026-12-13T15:00')) || {}).id, only.id, 'єдиний урок із дошкою скасували — дошку й далі відкриває він');
  void off; void far;
});

/* Огляд v274 (15.12): переглянув давню окрему дошку — і всі нові уроки
   відкривали вже її (вона ставала «останньою»), а учень лишався на справжній. */
scenario('Дошка учня не переїжджає від того, що давню відкрили чи поправили', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] });
  function L(d, status) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: status || 'done' }); }
  var n = 0;
  function draw(l) { tick(); var b = S.ensureBoard(l.id); b.slides[0].items.push({ t: 'p', id: 'it' + (++n) }); S.saveBoard(b); return b; }
  var sept = L('2026-09-05T18:00'), dec = L('2026-12-05T18:00'), today = L('2026-12-15T19:00', 'planned'), next = L('2026-12-22T19:00', 'planned');
  draw(sept); draw(sept); draw(dec);
  same(S.boardOf(today.id), dec.id, 'сьогоднішній урок — на дошці від 05.12');

  tick(); S.boardOpened(sept.id, 'sl0-' + sept.id);
  tick(); S.rememberSlide(sept.id, 'sl0-' + sept.id);
  same(S.boardOf(today.id), dec.id, 'відкрили давню дошку з вересня, погортали — сьогоднішній урок там само');
  same(S.studentBoard(r.id).lessonId, dec.id, 'і фото з Telegram, і задачі з олімпіад — на справжню');
  same(S.boardLesson(sept.id, new Date('2026-12-15T19:20')).id, sept.id, 'давня дошка — й далі про свій урок, а не про сьогоднішній');

  S.keepStudentBoard(dec.id);                         // сьогодні урок відкрив дошку учня
  var src = S.getBoard(sept.id); tick(); src.slides[0].items.pop(); S.saveBoard(src);
  same(S.boardOf(next.id), dec.id, 'перенесли з давньої на справжню — давня змінилась останньою, а дошка учня та сама');
  S.keepStudentBoard(sept.id);
  same(S.boardOf(next.id), dec.id, 'відкрита давня дошка себе дошкою учня не робить');
  var b = S.getBoard(dec.id); tick(); b.slides[0].items = []; S.saveBoard(b);
  same(S.boardOf(next.id), dec.id, 'стерли все з дошки учня — вона лишається його дошкою, на давню не перескакуємо');
});

scenario('Котра дошка — учнева, поки це не записано: із записами, без них — з посиланням, далі — відкрита останньою', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f), r;
  function pupil() { r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] }); }
  function L(d) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: 'done' }).id; }
  function board(d, how) {
    var id = L(d); tick(); var b = S.ensureBoard(id);
    if (how === 'записи') { b.slides[0].items.push({ t: 'p', id: 'it_' + id }); S.saveBoard(b); }
    if (how === 'посилання') b.share = { token: 'код', at: new Date(Date.now() + 9e7).toISOString() };
    if (how === 'відкрита') S.boardOpened(id, b.slides[0].id);
    return id;
  }
  function home() { return S.boardOf(L('2026-12-30T18:00')); }
  pupil();
  var ink = board('2026-09-01T18:00', 'записи');
  board('2026-10-01T18:00', 'посилання');
  same(home(), ink, 'записи важать більше за посилання на порожню, хоч воно й свіжіше');
  pupil();
  var link = board('2026-09-01T18:00', 'посилання');
  board('2026-10-01T18:00', 'відкрита');
  same(home(), link, 'обидві порожні — та, на яку в учня посилання');
  pupil();
  board('2026-09-01T18:00', 'записи');
  var away = L('2026-10-01T18:00');
  S.get('lessons', away).hasBoard = 1; tick(); S.boardOpened(away, 'sl');
  same(home(), away, 'працювали останньою з тією, що сюди ще не доїхала, — вона');
});

/* Огляд v274: в учня вже є посилання на порожню дошку уроку — надіслали до
   першого штриха, або портал колись видав урок лише з домашнім. Урок має
   відкривати саме її: інакше учень дивиться на чистий аркуш, а те, що він
   туди надішле, ніхто ніколи не побачить. */
scenario('Дошка, на яку в учня вже є посилання, — своя для свого уроку, навіть порожня', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] });
  function L(d, status) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: status || 'done' }); }
  var dec = L('2026-12-11T18:00'), hw = L('2026-12-13T18:00'), today = L('2026-12-15T19:00', 'planned'), next = L('2026-12-22T19:00', 'planned');
  tick(); var b = S.ensureBoard(dec.id); b.slides[0].items.push({ t: 'p', id: 'it1' }); S.saveBoard(b);
  tick(); S.ensureBoard(hw.id).share = { token: 'TC' };
  tick(); S.ensureBoard(today.id).share = { token: 'TT' };
  same(S.boardOf(hw.id), hw.id, 'урок лише з домашнім відкриває свою сторінку — надіслане учнем туди дійде');
  same(S.boardOf(today.id), today.id, 'сьогоднішній — ту, яку учень уже відкрив');
  same(S.boardOf(next.id), dec.id, 'наступні — дошку учня із записами');
  same(S.boardLesson(today.id, new Date('2026-12-22T19:10')).id, today.id, 'на сторінці за тим посиланням — її власний урок');
});

/* 23.12: «прибери купу дошок на кожен урок». Дошки, зроблені до 12.12 окремо на
   кожен урок, стають слайдами тієї однієї, що в учня. Нічого не стирається. */
scenario('Окремі давні дошки — слайдами на дошку учня', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] });
  function L(d, status) { return S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: status || 'done' }); }
  function ink(id) { return { t: 'p', id: id, p: [1, 2] }; }
  function board(l, slides, link) {
    tick(); var b = S.ensureBoard(l.id);
    b.slides = slides; if (link) b.share = { token: link };
    S.saveBoard(b); return b;
  }
  function strip(id) { return S.getBoard(id).slides.map(function (s) { return s.id + (s.title ? ' «' + s.title + '»' : '') + (s.kind ? ' ' + s.kind : '') + (s.hidden ? ' схований' : ''); }).join(', '); }
  var D = f.U.fmtDateLong, july = L('2026-07-30T18:00'), aug = L('2026-08-20T18:00'), sept = L('2026-09-05T18:00'), next = L('2026-12-25T19:00', 'planned');
  board(aug, [{ id: 'a1', title: '', items: [ink('i5')] }]);
  board(july, [{ id: 'j1', title: '', bg: 'dots', items: [ink('i1'), ink('i2')] }, { id: 'j2', title: '', items: [] },
    { id: 'j3', title: 'Корені', kind: 'hw', items: [ink('i3')] }], 'код');
  board(sept, [{ id: 's1', title: 'Тепер', items: [ink('i9')] }, { id: 's2', title: '', items: [] }], 'теперішній код');
  S.keepStudentBoard(sept.id);
  var was = JSON.stringify(S.getBoard(july.id).slides), saved = S.getBoard(sept.id).updatedAt;

  same(S.looseBoards().map(function (l) { return l.id; }).join(), [july.id, aug.id].join(), 'окремих дві — від давнішої');
  S.looseBoards().forEach(function (l) { tick(); S.foldBoard(l.id); });
  same(strip(sept.id), 'j1 «' + D(july.date) + ' · 1», j3 «' + D(july.date) + ' · Корені» hw, a1 «' + D(aug.date) + '» схований, s1 «Тепер», s2',
    'слайди — за датою уроків, перед теперішніми; порожніх немає; чого учень не бачив — сховане');
  ok(S.getBoard(sept.id).updatedAt > saved, 'зміну записано — вона доїде й на інші пристрої');
  same(S.getBoard(sept.id).slides[0].bg + ' ' + S.getBoard(sept.id).slides[0].items.map(function (i) { return i.id; }).join(), 'dots i1,i2', 'сам слайд — той самий');
  same([july, aug, sept, next].map(function (l) { return S.boardOf(l.id); }).join(), [sept.id, sept.id, sept.id, sept.id].join(), 'кожен урок відкриває одну дошку');
  same(S.boardLesson(sept.id, new Date('2026-08-20T18:10')).id, aug.id, 'і давні уроки — теж про неї');
  same([S.looseBoards().length, S.boardsOf(r.id).length, S.allBoards().filter(function (b) { return b.lessonId !== sept.id; }).length].join(), '0,1,0', 'окремих більше немає ніде');
  same(JSON.stringify(S.getBoard(july.id).slides), was, 'а первісна дошка лежить у базі, як лежала');

  var b = S.getBoard(sept.id); b.slides.shift(); tick(); S.saveBoard(b);
  S.looseBoards().forEach(function (l) { S.foldBoard(l.id); });
  same(strip(sept.id).slice(0, 2), 'j3', 'стертий слайд сам не повертається');
  b.slides[0].items[0].p[0] = 77;
  same(S.getBoard(july.id).slides[2].items[0].p[0], 1, 'правка на новому місці давньої дошки не чіпає');

  // дошку учня видалили разом з уроком — давня копія нею не стає
  S.removeLesson(sept.id);
  same(S.boardOf(next.id), next.id, 'після видалення дошки урок починає чисту, а не відкриває давню копію');
});

scenario('Складання обірвалось чи пішло не за порядком — слайди однаково раз і за датою', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] });
  function draw(d) {
    var l = S.add('lessons', { studentId: r.id, date: d, duration: 60, price: 500, status: 'done' });
    tick(); var b = S.ensureBoard(l.id); b.slides[0].id = d.slice(5, 10); b.slides[0].items.push({ t: 'p', id: 'it_' + l.id }); S.saveBoard(b);
    return l;
  }
  var july = draw('2026-07-30T18:00'), aug = draw('2026-08-20T18:00'), home = draw('2026-12-05T18:00');
  function strip() { return S.getBoard(home.id).slides.map(function (s) { return s.id; }).join(); }
  S.foldBoard(aug.id);
  S.foldBoard(july.id);                                 // липнева доїхала на цей пристрій пізніше
  same(strip(), '07-30,08-20,12-05', 'за датою уроків, хоч яку склали першою');
  delete S.get('lessons', aug.id).folded;               // вкладку закрили між слайдами й позначкою
  S.foldBoard(aug.id);
  same(strip(), '07-30,08-20,12-05', 'удруге тих самих слайдів не додає');
});

scenario('Що ще не можна складати: дошка в дорозі, чужа справа, єдина дошка учня', function () {
  var f = freshStore(), S = f.S, tick = stepClock(f);
  var r = S.add('students', { name: 'Аня', grade: '9 клас', price: 500, schedule: [] }), gone = S.add('students', { name: 'Олег', archived: 1, schedule: [] });
  function L(st, d) { return S.add('lessons', { studentId: st.id, date: d, duration: 60, price: 500, status: 'done' }); }
  function draw(id) { tick(); var b = S.ensureBoard(id); b.slides[0].items.push({ t: 'p', id: 'it_' + id }); S.saveBoard(b); return b; }
  function loose() { return S.looseBoards().map(function (l) { return l.id; }).join(); }
  var a = L(r, '2026-08-01T18:00'), b = L(r, '2026-09-01T18:00');
  draw(b.id); draw(S.add('desk', { title: 'Моя справа' }).id);
  a.hasBoard = 1;
  same(loose(), '', 'дошка уроку сюди ще не доїхала — чекаємо; власні справи й дошка учня — на місці');
  draw(a.id);
  same(loose(), b.id, 'доїхала й змінювалась останньою — вона і є дошкою учня, складаємо другу');
  S.getBoard(b.id).share = { token: 'код' };
  same(loose(), '', 'в учня посилання на давню, а на його дошку ще немає — чекаємо, поки репетитор його дасть');
  var x = L(gone, '2026-08-01T18:00'), y = L(gone, '2026-08-08T18:00');
  draw(x.id); draw(y.id);
  S.looseBoards().forEach(function (l) { S.foldBoard(l.id); });
  same([loose(), S.boardOf(x.id), S.get('students', gone.id).board].join(' '), [' ' + y.id, y.id].join(' '), 'в архівного учня — так само, і його дошку записано');
});

/* Огляд v274: портал і «Перенести на іншу дошку» питають про дошку кожного
   уроку, і кожне питання перечитувало всю історію учня (ще й розбирало
   записи з localStorage) — вкладка завмирала на секунди посеред уроку.
   Рахуємо прочитане, а не мілісекунди: коли процесор зайнятий, той самий код
   іде в кілька разів довше, і поріг 500 мс падав без жодної правки (17.12.26). */
scenario('Дошки всіх уроків великої бази рахуються за мить', function () {
  var f = freshStore(), S = f.S, at = {};
  var n = 0;
  for (var s = 0; s < 15; s++) {
    var st = S.add('students', { name: 'Учень ' + s, grade: '9 клас', price: 500, schedule: [] });
    for (var i = 0; i < 60; i++) {
      var l = S.add('lessons', { studentId: st.id, date: '2026-' + String(1 + (i % 12)).padStart(2, '0') + '-' + String(1 + (i % 27)).padStart(2, '0') + 'T18:00', duration: 60, price: 500, status: 'done' });
      if (i % 3 === 0) {
        var b = S.ensureBoard(l.id); b.slides[0].items.push({ t: 'p', id: 'it' + (++n) }); S.saveBoard(b);
        if (Object.keys(at).length < 300) at[l.id] = ['sl0-' + l.id, n];
      }
    }
  }
  f.ctx.localStorage.setItem('mathhub_board_at', JSON.stringify(at));

  // один прохід — прочитано стільки записів, скільки їх у списку
  function passes(name) {
    var list = S.db()[name], reads = 0;
    S.db()[name] = new Proxy(list, { get: function (t, k) { var v = t[k]; if (v && v.id) reads++; return v; } });
    return function () { return reads / list.length; };
  }
  var lessons = S.db().lessons, inLessons = passes('lessons'), inBoards = passes('boards');
  var local = f.ctx.localStorage, getItem = local.getItem, asked = 0;
  local.getItem = function (k) { asked++; return getItem(k); };
  var found = lessons.filter(function (l) { return S.boardLesson(S.boardOf(l.id)); });
  same(found.length, lessons.length, lessons.length + ' уроків: кожен знає свою дошку й урок на ній');
  function few(total, what) {
    var each = total / lessons.length;
    ok(each < 10, 'на один урок ' + what + ' — ' + each.toFixed(1) + ' (має бути менше 10, хоч уроків в учня 60)');
  }
  few(inLessons(), 'проходів списком уроків');
  few(inBoards(), 'проходів списком дошок');
  few(asked, 'читань localStorage');
});

/* 04.12: час із Telegram (ISO з «Z») показувався на дві години раніше — читався як місцевий. */
scenario('Дата з поясом (ISO із Z) — справжній момент; без поясу — місцевий час, як і було', function () {
  var U = freshStore().U;
  var z = new Date(Date.UTC(2026, 11, 4, 7, 15));
  same(U.toDate('2026-12-04T07:15:00.000Z').getTime(), z.getTime(), 'Z — той самий момент');
  same(U.toDate('2026-12-04T12:15:00+05:00').getTime(), z.getTime(), 'зсув +02:00 — теж');
  var loc = U.toDate('2026-12-04T09:15');
  same([loc.getHours(), loc.getMinutes()].join(':'), '9:15', 'урок без поясу — місцевий час');
  same(U.toDate('2026-12-04').getHours(), 0, 'лише дата — північ місцева');
});

/* 04.12: «зайшов на дошку — потрапив на слайд 1, а не на 2». Памʼять була лише
   на тому пристрої й лише з v237; на іншому пристрої чи до того — перший слайд. */
scenario('Останній слайд — на всіх пристроях, а без запису — де працювали найпізніше', function () {
  function make() {
    var S = freshStore().S;
    var st = S.add('students', { id: 'st1', name: 'Роман', grade: '9 клас', price: 500, schedule: [] });
    var l = S.add('lessons', { id: 'les1', studentId: st.id, date: '2020-06-10T16:00', duration: 60, price: 500, status: 'done' });
    var b = S.ensureBoard(l.id);
    var two = S.newSlide('Другий'); two.id = 'slB';
    var three = S.newSlide('Третій'); three.id = 'slC';
    b.slides.push(two, three);
    return { S: S, b: b };
  }
  var it = function (ms) { return { t: 'p', id: 'it_' + ms.toString(36) + 'abcde' }; };

  var a = make();
  a.b.slides[0].items.push(it(1000));
  a.b.slides[2].items.push(it(5000));
  a.b.slides[1].items.push(it(3000));
  same(a.S.boardStart('les1'), 2, 'ще ніде не запамʼятовано — слайд, на якому додано найпізніше');

  a.b.slides[0].items.push(Object.assign(it(9000), { by: 'student', pubAt: 9000 }));
  same(a.S.boardStart('les1'), 2, 'учень щось написав на першому пізніше — відкриваємо все одно там, де працювали ви');
  a.S.rememberSlide('les1', 'slB');
  same(a.S.boardStart('les1'), 1, 'тут перемкнули — одразу тут');
  a.S.flushSlides();
  var rec = a.S.get('boardat', 'les1');
  ok(rec && rec.sl === 'slB' && rec.at, 'запис для інших пристроїв (синхронізується, як решта записів)');

  var other = make();
  other.S.add('boardat', JSON.parse(JSON.stringify(rec)));
  same(other.S.boardStart('les1'), 1, 'інший пристрій — той самий слайд, хоч там його не відкривали');
  other.S.rememberSlide('les1', 'slC');
  same(other.S.boardStart('les1'), 2, 'там перемкнули пізніше — своє, свіжіше, важить більше');
  other.S.flushSlides();
  same(other.S.get('boardat', 'les1').sl, 'slC', 'і поїхало далі');
  a.S.update('boardat', 'les1', other.S.get('boardat', 'les1'));
  same(a.S.boardStart('les1'), 2, 'перший пристрій отримав — тепер і в нього третій');

  var c = make();
  c.S.rememberSlide('les1', 'slB'); c.S.rememberSlide('les1', 'slC'); c.S.rememberSlide('les1', 'slB');
  same(c.S.db().boardat.length, 0, 'поки гортають — на сервер не пишемо щоразу');
  c.S.flushSlides(); c.S.flushSlides();
  same(c.S.db().boardat.length + ':' + c.S.get('boardat', 'les1').sl, '1:slB', 'а потім — один запис, останній');
});

function localStorage_size(S) { return JSON.stringify(S.boardStarts()).length; }

/* 29.12: «поділ на канал приходу учня (Preply, Букі, сарафанка), щоб у розрізі
   звідки прийшов учень теж мати розуміння». */
scenario('Звідки прийшов учень: канали — готові й свої', function () {
  var S = freshStore().S;
  S.db().students.length = 0;
  function ids(keep) { return S.channels(keep).map(function (c) { return c.id; }).join(); }
  same(ids(), 'preply,buki,word,social', 'готові канали');
  same(S.CHANNELS[0].color + S.CHANNELS[1].color, '#FF7AAC#70C516', 'Preply — рожевий, Букі — зелений');
  var a = S.add('students', { name: 'Аня', price: 500, currency: 'UAH' });
  same(S.channelOf(a.id).id + '|' + S.channelOf(a.id).label, 'none|Не вказано', 'поки не вказано — так і сказано');
  var own = S.addChannel('  Школа   №5 ');
  same(ids(), 'preply,buki,word,social', 'свій, якого ще ні в кого немає, у списку не висить');
  same(ids(own), 'preply,buki,word,social,' + own, 'щойно вписаний — видно, поки його вибирають');
  S.update('students', a.id, { channel: own });
  same(S.channelOf(a.id).label, 'Школа №5', 'учень зі своїм каналом');
  same(ids(), 'preply,buki,word,social,' + own, 'а далі він — у списку нарівні з готовими');
  same(S.addChannel('школа №5') + '|' + S.addChannel('БУКІ') + '|' + S.addChannel('  '), own + '|buki|', 'та сама назва — той самий канал; порожнє — нічого');
  var two = S.addChannel('Instagram');
  S.update('students', a.id, { channel: two });
  var cs = S.channels(own).map(function (c) { return c.color; });
  same(cs.filter(function (c, i) { return c && cs.indexOf(c) === i; }).length, 6, 'у кожного каналу власний колір');
  S.update('students', a.id, { channel: 'c_якого_немає' });
  same(S.channelOf(a.id).id, 'none', 'невідомий канал — «не вказано», а не порожнє місце');
});

scenario('Скільки приніс кожен канал: оплати, уроки, нові учні', function () {
  var S = freshStore().S, db = S.db();
  db.students.length = db.lessons.length = db.payments.length = 0;
  function st(name, ch, x) { return S.add('students', Object.assign({ name: name, price: 500, currency: 'UAH', channel: ch, schedule: [] }, x || {})); }
  function les(s, date, x) { return S.add('lessons', Object.assign({ studentId: s.id, date: date, duration: 60, price: 500, currency: 'UAH', status: 'done' }, x || {})); }
  function pay(s, date, n, x) { return S.add('payments', Object.assign({ studentId: s.id, date: date, amount: n, currency: 'UAH' }, x || {})); }
  var p1 = st('П1', 'preply', { currency: 'USD', price: 20 }), p2 = st('П2', 'preply', { archived: true }), b = st('Б', 'buki'), n = st('Н');
  st('Без уроків', 'buki');
  les(p1, '2020-03-02T16:00', { price: 20, currency: 'USD', rate: 25 }); pay(p1, '2020-03-02T17:00', 20, { currency: 'USD', rate: 25 });
  les(p2, '2020-03-03T16:00', { duration: 90 }); les(p2, '2020-02-03T16:00'); pay(p2, '2020-03-03T17:00', 700);
  les(b, '2020-03-04T16:00'); les(b, '2020-02-05T16:00', { status: 'cancelled' });
  les(n, '2020-04-01T16:00'); pay(n, '2020-03-31T16:00', 100);

  var r = S.channelReport(new Date(2020, 2, 1), new Date(2020, 2, 31));
  same(r.map(function (c) { return c.id + ':' + c.uah; }).join(), 'preply:1200,buki:0,none:100', 'від найбільшого доходу, «не вказано» — останнім; долари — за курсом оплати');
  var p = r[0];
  same([p.label, p.color, p.students.length, p.lessons, p.min, p.earned, p.fresh].join(), 'Preply,#FF7AAC,2,2,150,1000,1',
    'Preply: два учні (один в архіві), 2 уроки, 150 хв, на 1000 ₴, нових — один');
  same(p.students.map(function (x) { return x.id; }).join(), p2.id + ',' + p1.id, 'учні каналу — від найбільшої оплати');
  same([r[1].students.length, r[1].lessons, r[1].fresh].join(), '1,1,1', 'Букі: учень з уроком, але без оплати — теж видно; без уроків і оплат — ні');
  same(r[2].fresh, 0, 'хто заплатив наперед, а почав у квітні, — новий у квітні, а не в березні');
  same(S.channelReport().map(function (c) { return c.id + ':' + c.lessons + ':' + c.students.length; }).join(), 'preply:3:2,buki:1:1,none:1:1',
    'без дат — за весь час');
  same(S.channelReport(new Date(2019, 0, 1), new Date(2019, 0, 31)).length, 0, 'порожній місяць — порожньо');
});

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
