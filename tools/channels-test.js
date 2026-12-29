/* Звідки прийшов учень: канал у формі, на сторінці «Учні» й розріз у «Фінансах».

   Запуск:  node tools/channels-test.js

   Справжні store.js, components.js, forms.js і views-main.js (cabinet.js),
   натискання — у minidom.js. Числа каналів перевіряє store-test.js. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var ok = cab.ok, same = cab.same, scenario = cab.scenario;

/* Кабінет без уроків: учні { імʼя, канал } і їхні оплати 10 грудня 2026. */
function world(people) {
  var w = cab.world(), db = w.S.db();
  db.students.length = db.payments.length = 0;
  w.C = w.screen.C;
  w.ids = {};
  w.shown = [];
  w.refreshed = 0;
  w.screen.App = { refresh: function () { w.refreshed++; } };
  w.screen.C.modal = function (o) { w.shown.push(o); if (w.box) w.box.innerHTML = o.body; };
  people.forEach(function (p) {
    var id = w.ids[p[0]] = w.student(p[0]);
    w.S.update('students', id, { channel: p[1], archived: p[3] });
    if (p[2]) w.S.add('payments', { studentId: id, date: '2026-12-10T12:00', amount: p[2], currency: 'UAH' });
  });
  return w;
}
function text(html) { return html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/[\s ]+/g, ' ').trim(); }
function pick(w, active) {
  var box = w.live('[data-x]'), got = [];
  box.innerHTML = w.C.channelPick(active);
  w.C.bindChannelPick(box, function (id) { got.push(id); });
  return { box: box, got: got,
    press: function (sel) { D.click(box.querySelector(sel)); },
    on: function () { return box.querySelectorAll('[data-ch]').filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.getAttribute('data-ch'); }).join(); } };
}

scenario('Вибір каналу — одним дотиком', function () {
  var w = world([]), p = pick(w, '');
  same(p.on(), '', 'спершу нічого не вибрано');
  p.press('[data-ch="buki"]');
  same(p.on() + '|' + p.got.join(), 'buki|buki', 'натиснули «Букі» — вибрано');
  p.press('[data-ch="preply"]');
  same(p.on(), 'preply', 'натиснули «Preply» — лише він');
  p.press('[data-ch="preply"]');
  same(p.on() + '|' + p.got.join(), '|buki,preply,', 'ще раз — знято');
  ok(/--ch:#FF7AAC/.test(p.box.innerHTML) && /--ch:#70C516/.test(p.box.innerHTML), 'кнопки — у кольорах каналів');
});

scenario('Свій канал: «+ Свій» → вписав → вибрано', function () {
  var w = world([]), p = pick(w, 'word'), own = p.box.querySelector('[data-ch-own]');
  ok(own.hidden || own.getAttribute('hidden') != null, 'поле сховане');
  p.press('[data-ch-new]');
  ok(!own.hidden, 'натиснули — поле є');
  own.value = 'Школа №5';
  own.fire('change');
  same(w.S.channels(p.got[0]).slice(-1)[0].label, 'Школа №5', 'канал зʼявився');
  same(p.on(), p.got[0], 'і одразу вибраний');
});

scenario('Форма учня зберігає канал', function () {
  var w = world([['Аня', 'buki']]);
  w.F.student(w.ids['Аня']);
  var body = w.shown[0].body;
  ok(/name="channel"[^>]*value="buki"/.test(body), 'поле форми знає канал');
  ok(/data-ch="buki"[^>]*aria-pressed="true"/.test(body), 'і показує його вибраним');
});

scenario('Сторінка «Учні»: мітка на картці й відбір за каналом', function () {
  var w = world([['Аня', 'preply'], ['Боря', 'buki'], ['Віра', ''], ['Гліб', 'preply', 0, true]]);
  var all = w.V.students({});
  ok(/data-act="filter-ch" data-arg="preply"[^>]*>Preply <[^>]*>1</.test(all), 'кнопка «Preply 1» — без архівних');
  ok(!/data-act="filter-ch" data-arg="word"/.test(all), 'каналу, з якого нікого, немає');
  ok(/ch-tag[^>]*#FF7AAC[^>]*>Preply</.test(all), 'на картці — мітка в кольорі каналу');
  same(all.split('ch-tag').length - 1, 2, 'без каналу — без мітки');
  var one = w.V.students({ ch: 'buki' });
  ok(/Боря/.test(one) && !/Аня|Віра/.test(one.split('В архіві')[0]), 'відбір лишає тих, хто з Букі');
  ok(/data-act="filter-ch" data-arg=""[^>]*>Букі/.test(one), 'ще раз на вибраний — знову всі');
  ok(/data-act="ch-set"[^>]*>[^<]*Без каналу <[^>]*>1</.test(all), 'кого без каналу — видно числом');
  ok(!/data-act="ch-set"/.test(world([['Аня', 'preply']]).V.students({})), 'усі вказані — і кнопки немає');
});

scenario('Вікно «Звідки прийшли»: усі без каналу, відповідь одним дотиком', function () {
  var w = world([['Аня', 'preply'], ['Боря', ''], ['Віра', '', 0, true]]);
  var box = w.box = w.live('#modal-root [data-fin]');
  w.V.financeActions['ch-set']();
  ok(!/Аня/.test(w.shown[0].body), 'хто вже з каналом — не заважає');
  ok(w.shown[0].body.indexOf('Боря') < w.shown[0].body.indexOf('Віра'), 'спершу активні, далі архівні');
  var row = box.querySelector('[data-ch-for="' + w.ids['Боря'] + '"]');
  D.click(row.querySelector('[data-ch="word"]'));
  same(w.S.channelOf(w.ids['Боря']).label + '|' + w.S.channelOf(w.ids['Віра']).label, 'Сарафанка|Не вказано', 'канал — саме цьому учневі');
  ok(w.refreshed > 0, 'сторінка позаду оновилась');
});

scenario('«Фінанси»: картка «Звідки учні» і розбір каналів', function () {
  var w = world([['Аня', 'preply', 3000], ['Боря', 'buki', 1000], ['Віра', '']]);
  var page = w.V.finance({});
  var c = page.slice(page.indexOf('Звідки учні'));
  ok(/data-act="fin-channel" data-arg="preply\|2026-12"/.test(c) && /stroke="#FF7AAC"/.test(c), 'сектор Preply — рожевий і натискається');
  ok(/Вказати канал · 1 учень/.test(text(c)), 'кому ще вказати');
  ok(!/Звідки учні/.test(world([]).V.finance({})), 'немає учнів — немає картки');
  var empty = world([['Аня', '', 500]]).V.finance({});
  ok(/Звідки учні/.test(empty) && !/data-act="fin-channel"/.test(empty), 'поки канал не вказано нікому — без сірого кола, лише кнопка');

  w.V.financeActions['fin-channels']('2026-12');
  var t = text(w.shown[0].body);
  ok(/Preply 1 учень/.test(t) && /3 000 ₴ 75%/.test(t), 'рядок каналу: учні, сума, частка');
  ok(/Вказати канал · 1 учень/.test(t), 'і кому ще вказати');
  ok(/За весь час/.test(t) && /на учня 3 000 ₴/.test(t), 'і за весь час: скільки приносить один учень каналу');

  var old = world([['Аня', 'preply', 3000], ['Гліб', '', 100, true]]);
  old.V.financeActions['fin-channels']('2026-12');
  ok(/Вказати канал · 1 учень/.test(text(old.shown[0].body)), 'архівних теж можна вказати: у «за весь час» вони рахуються');

  w.V.financeActions['fin-channel']('buki|2026-12');
  t = text(w.shown[1].body);
  ok(w.shown[1].title === 'Букі' && /Боря/.test(t) && !/Аня/.test(t), 'канал відкривається списком своїх учнів');
  w.S.add('payments', { studentId: w.ids['Аня'], date: '2026-10-10T12:00', amount: 500, currency: 'UAH' });
  w.V.financeActions['fin-channel']('preply|all');
  ok(/весь час/.test(w.shown[2].sub) && /3 500 ₴/.test(text(w.shown[2].body)), 'і за весь час — з усіма місяцями');
  w.V.financeActions['fin-channel']('buki|2026-11');
  ok(/нічого/.test(text(w.shown[3].body)), 'порожній місяць — так і сказано');
});

cab.run();
