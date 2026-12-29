/* Ціна уроку: від тривалості, а для Preply — ще й мінус комісія майданчика.

   Запуск:  node tools/price-test.js

   Справжні store.js, forms.js, views-main.js (cabinet.js); у полях друкує й
   натискає minidom.js. Годинник кабінету — 13 грудня 2026, 15:00. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;

/* Порожній кабінет: ні учнів, ні уроків, ні оплат. */
function world() {
  var w = cab.world(), db = w.S.db();
  db.students.length = db.payments.length = db.lessons.length = 0;
  w.shown = [];
  w.refreshed = 0;
  w.screen.App = { refresh: function () { w.refreshed++; }, go: function () {} };
  w.screen.C.modal = function (o) { w.shown.push(o); };
  w.preply = function (o) { return add(w, Object.assign({ channel: 'preply', gross: 60, price: 46.8, duration: 50, currency: 'USD' }, o)); };
  w.buki = function (o) { return add(w, Object.assign({ channel: 'buki', price: 1000, duration: 50, currency: 'UAH' }, o)); };
  w.les = function (st, date, min, price, status) {
    return w.S.add('lessons', { studentId: st.id, date: date + 'T10:00', duration: min, price: price, currency: st.currency, status: status || 'planned' });
  };
  /* Відкрити останнє вікно: поля в ньому справжні, save() — кнопка «Зберегти». */
  w.form = function () {
    var o = w.shown[w.shown.length - 1], root = w.live('[data-form]');
    root.innerHTML = o.body;
    if (o.onMount) o.onMount(root);
    return {
      root: root,
      get: function (name) { return String(root.querySelector('[name="' + name + '"]').value); },
      type: function (name, v) { D.type(root.querySelector('[name="' + name + '"]'), String(v)); },
      text: function (sel) { return root.querySelector(sel).textContent.replace(/\u00a0/g, ' '); },
      shows: function (sel) { var e = root.querySelector(sel); return !!e && !e.hidden; },
      press: function (sel) { D.click(root.querySelector(sel)); },
      save: function () { o.buttons.filter(function (b) { return b.act === 'save'; })[0].onClick(root); }
    };
  };
  w.price = function (l) { return w.S.get('lessons', l.id).price; };
  return w;
}
function add(w, o) { return w.S.add('students', Object.assign({ name: 'Учень', grade: '9 клас', goal: 'НМТ', schedule: [] }, o)); }
function prices(w, st, list) { return list.map(function (m) { return w.S.priceFor(st, m); }).join(' '); }

/* ---------- Правило ---------- */

scenario('Без комісії: ціна росте разом із тривалістю', function () {
  var w = world();
  same(prices(w, w.buki(), [50, 60, 80, 25, 75]), '1000 1200 1600 500 1500', 'Букі: 1000 ₴ за 50 хв');
  same(prices(w, w.buki({ price: 170, duration: 45 }), [45, 60]), '170 227', 'гривні — цілі');
  same(prices(w, w.buki({ price: 20.5, duration: 60, currency: 'USD' }), [60, 45]), '20.5 15.38', 'долари — до цента');
  same(prices(w, w.buki({ gross: 60 }), [50, 80]), '1000 1600', 'був на Preply, тепер Букі — комісії немає');
  same(prices(w, w.buki({ duration: undefined, price: 900 }), [undefined]), '900', 'тривалості в учня немає — ціна як є');
});

scenario('Preply: година — 50 хв, 80 хв — півтори, мінус комісія', function () {
  var w = world();
  same(prices(w, w.preply(), [50, 60, 70, 80, 110, 25]), '46.8 54.6 62.4 70.2 93.6 23.4', '60 $ мінус 22 %');
  same(prices(w, w.preply({ gross: 36, price: 42, duration: 80 }), [80, 50]), '42.12 28.08', '36 $: півтори години й година');
  same(prices(w, w.preply({ gross: undefined, price: 70, duration: 80 }), [80, 50]), '70 46.67', 'ціни на Preply ще не вписано — від записаної, без другої комісії');
});

scenario('Скільки годин на Preply: 200 станом на 24.11 і все проведене відтоді', function () {
  var w = world(), S = w.S, a = w.preply(), gone = w.preply({ archived: true }), b = w.buki();
  same(S.preplyHours(), 200, 'спершу — точка відліку');
  w.les(a, '2026-11-23', 50, 45, 'done');
  same(S.preplyHours(), 200, 'раніші вже в ній');
  w.les(a, '2026-11-24', 50, 46.8, 'done');
  w.les(a, '2026-12-01', 80, 70.2, 'done');
  w.les(gone, '2026-12-02', 50, 0, 'done');
  same(S.preplyHours(), 203.5, 'урок — година, 80 хв — півтори, пробний і архівний теж рахуються');
  w.les(b, '2026-12-03', 50, 1000, 'done');
  w.les(a, '2026-12-20', 50, 46.8);
  w.les(a, '2026-12-04', 50, 46.8, 'cancelled');
  same(S.preplyHours(), 203.5, 'Букі, заплановане й скасоване — ні');
});

scenario('500 годин — комісія сама стає 18 %', function () {
  var w = world(), S = w.S, st = w.preply();
  S.setPreply({ total: 498.5 });
  same(S.preplyHours(), 498.5, 'годин стільки, скільки вписали');
  var one = w.les(st, '2026-12-11', 50, 46.8), two = w.les(st, '2026-12-12', 50, 46.8);
  var next = w.les(st, '2026-12-20', 50, 46.8), long = w.les(st, '2026-12-21', 80, 70.2), own = w.les(st, '2026-12-22', 50, 40);
  S.completeLesson(one.id, true);
  same([S.preplyCut(), w.price(next)], [22, 46.8], '499,5 — ще 22 %');
  S.completeLesson(two.id, true);
  same([S.preplyCut(), w.price(next), w.price(long)], [18, 49.2, 73.8], '500,5 — попереду вже 18 %');
  same([w.price(own), w.price(one), w.price(two)], [40, 46.8, 46.8], 'домовлена ціна й проведене — як були');
  same(S.get('students', st.id).price, 49.2, 'і ціна учня теж');
  S.uncompleteLesson(two.id);
  same([S.preplyCut(), w.price(next), S.get('students', st.id).price], [22, 46.8, 46.8], 'проведення зняли — знову 22 %');
  S.setPreply({ total: 500 });
  same(S.preplyCut(), 18, 'рівно 500 — вже 18 %');
});

scenario('Ціна на Preply за тією, що репетитор порахував сам', function () {
  var S = world().S;
  [[46, 50, 60], [70, 80, 60], [42, 80, 36], [28, 50, 36], [39, 50, 50], [31, 50, 40], [29.5, 50, 38], [46.8, 50, 60]].forEach(function (x) {
    same(S.guessGross(x[0], x[1]), x[2], x[0] + ' $ за ' + x[1] + ' хв ← ' + x[2] + ' $');
  });
  same(S.guessGross(0.5, 110), 0.32, 'цілої ціни немає — точна');
});

scenario('Учні з Preply, записані «чистою» ціною, переходять на автоматичну', function () {
  var w = world(), S = w.S, st = w.preply({ gross: undefined, price: 70, duration: 80 });
  var full = w.les(st, '2026-12-20', 80, 70), hour = w.les(st, '2026-12-21', 50, 46), own = w.les(st, '2026-12-22', 50, 40);
  var euro = w.les(Object.assign({}, st, { currency: 'EUR' }), '2026-12-24', 80, 70);
  var past = w.les(st, '2026-12-06', 80, 70, 'done'), paid = w.les(st, '2026-12-23', 80, 70);
  S.setLessonPaid(paid.id, true);
  var old = w.preply({ gross: undefined, price: 30, archived: true }), free = w.preply({ gross: undefined, price: 0 }), b = w.buki(), uah = w.preply({ gross: undefined, price: 900, currency: 'UAH' });
  same(S.refreshPreply(), 3, 'змінились ціна учня і два уроки');
  same([S.get('students', st.id).gross, S.get('students', st.id).price], [60, 70.2], '70 $ за 80 хв — це 60 $ на Preply');
  same([w.price(full), w.price(hour)], [70.2, 46.8], 'уроки попереду — до цента');
  same([w.price(own), w.price(past), w.price(paid), w.price(euro)], [40, 70, 70, 70], 'своя ціна, проведений, оплачений і в іншій валюті — як були');
  same([S.get('students', old.id).price, S.get('students', old.id).gross, S.get('students', free.id).gross || 0, S.get('students', b.id).price], [30, undefined, 0, 1000],
    'архівний, без ціни й Букі — як були');
  var before = JSON.stringify(S.db().students) + JSON.stringify(S.db().lessons);
  same(S.refreshPreply(), 0, 'удруге міняти нічого');
  same(JSON.stringify(S.db().students) + JSON.stringify(S.db().lessons) === before, true, 'удруге — нічого не міняється');
  same([S.get('students', uah.id).price, S.get('students', uah.id).gross], [900, undefined], 'гривневу ціну з Preply не вгадуємо');
});

scenario('Змінили тривалість уроку — ціна й оплата за нього теж', function () {
  var w = world(), S = w.S, st = w.preply();
  var plan = w.les(st, '2026-12-20', 50, 46.8), trial = w.les(st, '2026-12-12', 50, 0), deal = w.les(st, '2026-12-21', 50, 40), done = w.les(st, '2026-12-11', 50, 45);
  S.completeLesson(done.id, true);
  [plan, trial, deal, done].forEach(function (l) { S.setLessonDuration(l.id, 80); });
  same([w.price(plan), w.price(trial), w.price(deal), w.price(done)], [70.2, 0, 60, 67.5], 'звичайний, пробний, зі своєю ціною, давній');
  same([S.get('lessons', plan.id).duration, S.balance(st.id)], [80, 0], 'оплачений лишився оплаченим, без боргу');
  var odd = w.preply({ gross: 37 }), exact = w.les(odd, '2026-12-20', 75, S.priceFor(odd, 75));
  S.setLessonDuration(exact.id, 110);
  same(w.price(exact), 57.72, 'від ціни на Preply, а не від уже округленої');
  var part = w.les(w.buki(), '2026-12-11', 50, 1000, 'done');
  S.add('payments', { studentId: part.studentId, lessonId: part.id, date: '2026-12-11', amount: 700, currency: 'UAH' });
  S.setLessonDuration(part.id, 60);
  same(S.balance(part.studentId), -500, 'оплату на іншу суму не чіпаємо');
});

/* ---------- Форми ---------- */

scenario('Форма уроку: ставлю хвилини — ціна рахується сама', function () {
  var w = world(), st = w.preply(), l = w.les(st, '2026-12-20', 50, 46.8);
  w.F.lesson(l.id);
  var f = w.form();
  f.type('duration', 60);
  same(f.get('price'), '54.6', '60 хв');
  ok(/^70 \$ на Preply/.test(f.text('[data-price-note]')) && /22%/.test(f.text('[data-price-note]')), 'і видно, з чого: ' + f.text('[data-price-note]'));
  f.type('duration', 80);
  same(f.get('price'), '70.2', '80 хв — від початкової, а не від проміжної');
  f.type('duration', '');
  same(f.get('price'), '70.2', 'поле порожнє — ціна чекає');
  f.type('duration', 80);
  f.save();
  same([w.price(l), w.S.get('lessons', l.id).duration], [70.2, 80], 'збережено');

  w.F.lesson(l.id);
  f = w.form();
  f.type('price', 65);
  f.type('duration', 50);
  same(f.get('price'), '65', 'ціну вписали самі — її не перебиваємо');
  same(f.text('[data-price-note]'), '', 'і пояснення, якого вона не стосується, немає');

  w.S.completeLesson(l.id, true);
  w.F.lesson(l.id);
  f = w.form();
  f.type('duration', 50);
  f.save();
  same([w.price(l), w.S.balance(st.id)], [46.8, 0], 'оплаченому урокові змінили час — боргу не виникло');
});

scenario('Форма уроку: інший учень — його ціна й тривалість', function () {
  var w = world(), a = w.preply({ name: 'Аня' }), b = w.buki({ name: 'Боря' });
  w.F.lesson(null, { studentId: a.id });
  var f = w.form(), sel = f.root.querySelector('[name="studentId"]');
  same(f.get('price'), '46.8', 'новий урок — за ціною учня');
  f.type('price', 5);
  sel.value = b.id;
  sel.fire('change');
  same(f.get('price') + ' ' + f.get('duration'), '1000 50', 'Букі — 1000 ₴ за 50 хв');
  f.type('duration', 60);
  same(f.get('price'), '1200', 'і далі рахується за ним');
  same(/Preply/.test(f.text('[data-price-note]')), false, 'про комісію — нічого');
});

scenario('Форма учня з Preply: ціна на майданчику → скільки на руки', async function () {
  var w = world(), st = w.preply();
  var same50 = w.les(st, '2026-12-20', 50, 46.8), long = w.les(st, '2026-12-21', 110, 93.6), own = w.les(st, '2026-12-22', 50, 30);
  w.F.student(st.id);
  var f = w.form();
  f.save();
  await w.wait(100);
  same(w.shown.length, 1, 'нічого не змінили — нічого й не питає');
  same([f.get('gross'), f.shows('[data-gross]'), f.shows('[data-net]')], ['60', true, false], 'питає ціну на Preply, а не «чисту»');
  ok(/46,8 \$ за 50 хв/.test(f.text('[data-gross-note]')), 'на руки: ' + f.text('[data-gross-note]'));
  f.type('duration', 80);
  ok(/70,2 \$ за 80 хв/.test(f.text('[data-gross-note]')), 'інший час — інша сума: ' + f.text('[data-gross-note]'));
  f.type('gross', 50);
  ok(/58,5 \$ за 80 хв/.test(f.text('[data-gross-note]')), 'інша ціна — теж');
  f.save();
  var now = w.S.get('students', st.id);
  same([now.gross, now.duration, now.price], [50, 80, 58.5], 'збережено');
  return w.wait(100).then(function () {
    var ask = w.shown[w.shown.length - 1];
    ok(/^Оновити 2 заплановані уроки/.test(ask.title), 'уроки попереду: ' + ask.title);
    ask.buttons.filter(function (b) { return b.act === 'yes'; })[0].onClick();
    same([w.S.get('lessons', same50.id).duration, w.price(same50)], [80, 58.5], 'звичайний — з новим часом і ціною');
    same([w.S.get('lessons', long.id).duration, w.price(long)], [110, 78], 'довший — зі своїм часом і новою ціною');
    same([w.S.get('lessons', own.id).duration, w.price(own)], [50, 30], 'зі своєю ціною — як був');
  });
});

scenario('Форма учня: вибрали Preply — зʼявилась його ціна, зняли — звичайна', function () {
  var w = world(), st = w.buki({ channel: '', price: 46, currency: 'USD' });
  w.F.student(st.id);
  var f = w.form();
  same([f.shows('[data-gross]'), f.shows('[data-net]')], [false, true], 'без каналу — звичайна ціна');
  f.press('[data-ch="preply"]');
  same([f.shows('[data-gross]'), f.shows('[data-net]'), f.get('gross')], [true, false, '60'], 'Preply: 46 $ на руки — це 60 $');
  f.type('gross', 55);
  f.press('[data-ch="buki"]');
  same([f.shows('[data-gross]'), f.shows('[data-net]')], [false, true], 'Букі — без комісії');
  f.press('[data-ch="preply"]');
  same(f.get('gross'), '55', 'вписане не губиться');
  f.press('[data-ch="buki"]');
  f.type('duration', 100);
  same(f.get('price'), '92', 'удвічі довше — удвічі дорожче');
  f.save();
  var now = w.S.get('students', st.id);
  same([now.price, now.duration, now.gross], [92, 100, undefined], 'збережено без ціни на Preply');

  w.F.student(null);
  f = w.form();
  f.press('[data-ch="preply"]');
  same([f.get('gross'), f.get('currency')], ['', 'USD'], 'новий учень: ціну вписує репетитор, валюта — долари');
  f.type('name', 'Нова');
  f.type('duration', 80);
  f.type('gross', 60);
  f.save();
  now = w.S.db().students.slice(-1)[0];
  same([now.name, now.gross, now.price, now.currency], ['Нова', 60, 70.2, 'USD'], 'новий учень одразу з ціною на руки');

  w.F.student(w.buki().id);
  f = w.form();
  f.press('[data-ch="preply"]');
  same(f.get('gross'), '', 'гривневу ціну в ціну на Preply не перераховуємо');

  w.F.student(null);
  f = w.form();
  f.root.querySelector('[name="currency"]').value = 'EUR';
  f.press('[data-ch="word"]');
  same(f.get('currency'), 'EUR', 'валюту вибрали самі, канал не Preply — не чіпаємо');
  f.type('price', 900);
  f.type('duration', 50);
  same(f.get('price'), '900', 'нового учня ціну вписали — тривалість її не міняє');
});

/* ---------- Сторінки ---------- */

scenario('Канал Preply вказали одним дотиком — ціна теж перейшла', function () {
  var w = world(), st = w.buki({ channel: '', price: 46, currency: 'USD' }), box = w.live('#modal-root [data-fin]');
  w.V.financeActions['ch-set']();
  box.innerHTML = w.shown[0].body;
  D.click(box.querySelector('[data-ch="preply"]'));
  same([w.S.get('students', st.id).gross, w.S.get('students', st.id).price], [60, 46.8], '46 $ — це 60 $ на Preply');
});

scenario('«Налаштування»: комісія, поріг і години', function () {
  var w = world(), S = w.S, st = w.preply(), l = w.les(st, '2026-12-20', 50, 46.8);
  w.les(st, '2026-12-01', 50, 46.8, 'done');
  same(world().V.preplyCard(), '', 'з Preply нікого — картки немає');
  var page = w.live('#x');
  page.innerHTML = w.V.preplyCard();
  function field(n) { return page.querySelector('[name="' + n + '"]'); }
  same(['cut', 'total', 'at', 'next'].map(function (n) { return field(n).value; }), ['22', '201', '500', '18'], 'поля — як зараз');
  field('cut').value = '20';
  S.setPreply(w.screen.C.readForm(page));
  same([S.preplyCut(), w.price(l), S.get('students', st.id).price, S.preplyHours()], [20, 48, 48, 201], 'нова комісія — одразу в цінах, години ті самі');
  S.setPreply({ total: 260 });
  same([S.preplyHours(), S.preplyCut()], [260, 20], 'години вписали з Preply — решта як була');
  S.setPreply({ cut: null, next: 0, at: null, total: null });
  same([S.preplyTerms().cut, S.preplyTerms().next, S.preplyTerms().at, S.preplyHours()], [20, 0, 500, 260], 'порожнє поле нічого не стирає, нуль — це нуль');
});

scenario('Скільки лишилось до 18 % — у вікні каналу Preply', function () {
  var w = world(), st = w.preply();
  w.les(st, '2026-12-01', 80, 70.2, 'done');
  w.V.financeActions['fin-channel']('preply|2026-12');
  ok(/22%/.test(w.shown[0].body) && /201,5 год/.test(w.shown[0].body) && /298,5 год/.test(w.shown[0].body), 'комісія, проведено, лишилось');
  w.V.financeActions['fin-channel']('buki|2026-12');
  ok(!/22%/.test(w.shown[1].body), 'у Букі — ні');
  w.S.setPreply({ total: 600 });
  w.V.financeActions['fin-channel']('preply|2026-12');
  ok(/18%/.test(w.shown[2].body) && !/лишилось/.test(w.shown[2].body), 'поріг позаду — лише комісія');
});

cab.run();
