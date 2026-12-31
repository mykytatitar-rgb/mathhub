/* «Наставник»: розмова, памʼять, кроки, манера — і що саме йде з кабінету.

   Запуск:  node tools/mentor-test.js

   Справжні store.js і mentor.js (cabinet.js); друкує й натискає minidom.js. Відповідає підставний сервер.
   Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;

function world() {
  var w = cab.world(), S = w.S, x = w.screen, db = S.db();
  w.forms();
  db.students.length = db.lessons.length = db.payments.length = db.mentor.length = 0;
  x.location.hash = '#/mentor';
  x.Cloud.signedIn = function () { return !w.guest; };
  w.sent = [];
  w.says = { text: 'Добре.' };
  w.V.readBoard = function (ask) { w.sent.push(JSON.parse(JSON.stringify(ask))); return w.says instanceof Error ? Promise.reject(w.says) : Promise.resolve(w.says); };
  x.App.render = function () { w.drawn = (w.drawn || 0) + 1; };
  w.M = x.Mentor;
  /** Сторінка, як її відкриє людина. */
  w.open = function () {
    w.page = w.live('[data-mentor-page]');
    w.page.innerHTML = w.V.mentor();
    x.document.querySelector = function (s) { return w.page.querySelector(s); };
    w.V.mountMentor();
  };
  w.field = function () { return w.page.querySelector('[data-me-in]'); };
  w.act = function (name, arg) { w.V.mentorActions[name](arg); return cab.settle(); };
  w.write = async function (t) { D.type(w.field(), t); D.key(w.field(), 'Enter'); await cab.settle(); };
  w.said = function () { return w.page.querySelectorAll('.me-m').map(function (m) { return m.textContent; }); };
  w.past = function (at, who, t) { S.add('mentor', { k: 'm', who: who, t: t, at: at }); };
  return w;
}

scenario('Перший вхід: сам нічого не надсилає; обрали, з чого почати, — розмова пішла', async function () {
  var w = world();
  w.open();
  await cab.settle();
  same(w.sent.length, 0, 'без слова людини нічого нікуди не йде');
  var starts = w.page.querySelectorAll('[data-act="me-start"]');
  ok(starts.length >= 4, 'є з чого почати');
  same(w.page.textContent.split('Google може вчити').length, 2, 'попередження на сторінці — одне');
  ok(/Gemini/.test(w.page.querySelector('[data-me-log]').textContent), 'і куди піде написане — сказано до першого слова');
  w.says = { text: 'Що тобі вдається $x^2$ легше за інших?', remember: ['Хоче бачити свій потенціал'], step: 'Записати три речі, які вдаються' };
  await w.act('me-start', starts[0].getAttribute('data-arg'));
  same([w.sent.length, w.sent[0].mode, w.sent[0].open, w.sent[0].log.length, w.sent[0].log[0].who].join(), '1,mentor,false,1,me', 'пішла одна репліка');
  same(w.said().length, 2, 'на сторінці — обидві');
  ok(/x2/.test(w.said()[1].replace(/\s/g, '')) && !/\$/.test(w.said()[1]), 'формула — набрана');
  same([w.M.facts()[0].t, w.M.open()[0].t].join(' | '), 'Хоче бачити свій потенціал | Записати три речі, які вдаються', 'запамʼятав і дав крок');
  ok(/Записати три речі/.test(w.page.querySelector('[data-me-side]').textContent), 'крок видно поруч');
});

scenario('Наступна репліка: він знає все попереднє', async function () {
  var w = world();
  w.past('2026-12-13T10:00:00.000Z', 'me', 'Боюсь камери');
  w.S.add('mentor', { k: 'f', t: 'Викладає сам', at: '2026-12-01T10:00:00.000Z' });
  w.S.add('mentor', { k: 'f', t: 'Живе в Одесі', at: '2026-12-02T10:00:00.000Z' });
  w.S.add('mentor', { k: 's', t: 'Зняти 2 хвилини', st: 'done', on: '2026-12-12', at: '2026-12-11T10:00:00.000Z' });
  w.open();
  w.says = { text: 'Молодість минає, а відео лишиться.', forget: [2, 9] };
  await w.write('Зняв');
  var a = w.sent[0];
  same(JSON.stringify([a.facts, a.steps, a.log.map(function (m) { return m.t; })]),
    JSON.stringify([['Викладає сам', 'Живе в Одесі'], [{ t: 'Зняти 2 хвилини', st: 'done', on: '2026-12-12' }], ['Боюсь камери', 'Зняв']]), 'памʼять, кроки й розмова — всі');
  same(w.M.facts().map(function (f) { return f.t; }).join(), 'Викладає сам', 'застаріле забув — саме те, на яке вказав');
  same(w.field().value, '', 'поле вільне');
});

scenario('Про роботу йдуть числа, а не імена й не гроші', async function () {
  var w = world(), st = w.S.add('students', { name: 'Прізвищенко Олег', grade: '8 клас', price: 777, currency: 'UAH', schedule: [] });
  w.S.add('lessons', { studentId: st.id, date: '2026-12-12T10:00', duration: 90, price: 777, topic: 'Секретна тема', status: 'done' });
  w.S.add('lessons', { studentId: st.id, date: '2026-12-04T10:00', duration: 60, price: 777, topic: '', status: 'done' });
  w.S.add('mathmap', { id: 'alg.gone', s: 1 });
  ok(!/карті/.test(w.M.life().join()), 'теми, якої вже немає на карті, не називає');
  w.S.add('mathmap', { id: 'app.lp', s: 1 });
  ok(/вивчає: Лінійне програмування/.test(w.M.life().join()), 'а живу — так');
  ok(!/YouTube/.test(w.M.life().join()), 'відео ще немає — і мови немає');
  w.S.add('promo', { k: 'v', t: 'Х', st: 'out', on: '2026-12-12', at: '' }); w.S.add('promo', { k: 'v', t: 'У', st: 'film', at: '' });
  ok(/викладено 1, у роботі 1, ідей 0/.test(w.M.life().join()), 'а є — знає, скільки');
  w.open();
  await w.write('Привіт');
  var life = w.sent[0].life.join('\n'), all = JSON.stringify(w.sent[0]);
  ok(/останні 7 днів: 1 урок, 1[.,]5 год/.test(life) && /до того: 1 урок, 1 год/.test(life) && /Активних учнів: 1/.test(life), life);
  ok(!/Прізвищ|777|Секретна/.test(all), 'ні імені, ні ціни, ні теми уроку');
  ok(/13/.test(w.sent[0].now) && /Неділя/.test(w.sent[0].now), 'який день — знає: ' + w.sent[0].now);
});

scenario('Новий день відкриває сам — раз, і не тоді, коли має чекати', async function () {
  var w = world();
  w.past('2026-12-12T18:00:00.000Z', 'me', 'Втома');
  w.past('2026-12-12T18:01:00.000Z', 'mentor', 'Відпочинь.');
  w.says = { text: 'Новий день.' };
  w.open(); await cab.settle();
  same([w.sent.length, w.sent[0].open, w.said().pop()].join(), '1,true,Новий день.', 'відкрив');
  w.open(); await cab.settle();
  same(w.sent.length, 1, 'сторінку перемалювали — вдруге не питаємо');

  w = world();
  w.past('2026-12-12T18:00:00.000Z', 'me', 'Втома');
  w.M.setManner('wait');
  w.open(); await cab.settle();
  same(w.sent.length, 0, '«Чекає» — мовчить');

  w = world(); w.guest = true;
  w.past('2026-12-12T18:00:00.000Z', 'me', 'Втома');
  w.open(); await cab.settle();
  same(w.sent.length, 0, 'без входу — теж');

  w = world(); w.says = new Error('busy');
  w.past('2026-12-12T18:00:00.000Z', 'me', 'Втома');
  w.open(); await cab.settle();
  w.open(); await cab.settle();
  same([w.sent.length, w.page.querySelectorAll('.me-fail').length].join(), '1,0', 'не вийшло — мовчки, і без повторів по колу');
});

scenario('Не дійшло — сказане лишається, «Ще раз» питає знову', async function () {
  var w = world();
  w.open();
  w.says = new Error('net');
  await w.write('Чуєш?');
  same([w.M.log().length, /інтернет/.test(w.page.querySelector('.me-fail').textContent)].join(), '1,true', 'репліка є, причину сказано');
  w.says = { text: 'Чую.' };
  await w.act('me-again');
  same([w.sent.length, w.sent[1].open || w.sent[1].log.length, w.said().join(' / ')].join(), '2,1,Чуєш? / Чую.', 'та сама репліка, не друга така ж');
});

scenario('Поки думає — друга репліка не губиться й не йде вдруге', async function () {
  var w = world(), go;
  w.open();
  w.V.readBoard = function (a) { w.sent.push(a); return new Promise(function (r) { go = r; }); };
  D.type(w.field(), 'Раз'); D.key(w.field(), 'Enter');
  D.type(w.field(), 'Два'); D.key(w.field(), 'Enter');
  same([w.sent.length, w.field().value, w.page.querySelectorAll('.me-wait').length].join(), '1,Два,1', 'друге лишилось у полі');
  w.V.mentorActions['me-start']('Три');
  same([w.sent.length, w.M.log().length].join(), '1,1', 'і готове питання — не поверх');
  go({ text: 'Так.' }); await cab.settle();
  same([w.field().value, w.page.querySelectorAll('.me-wait').length].join(), 'Два,0', 'і після відповіді — теж');
  w.open();
  same(w.field().value, 'Два', 'сторінку перемалювали — недописане на місці');
  D.key(w.field(), 'Enter', { shiftKey: true });
  same(w.sent.length, 1, 'Shift+Enter — новий рядок');
});

scenario('Кроки: зроблено, прибрано, видно на «Огляді»', async function () {
  var w = world();
  same(w.V.mentorDashCard(), '', 'кроку немає — на «Огляді» нічого');
  var a = w.S.add('mentor', { k: 's', t: 'Крок А', st: '', at: '2026-12-10T10:00:00.000Z' }), b = w.S.add('mentor', { k: 's', t: 'Крок Б', st: '', at: '2026-12-11T10:00:00.000Z' });
  ok(/Крок А/.test(w.V.mentorDashCard()), 'на «Огляді» — найдавніший');
  w.open();
  await w.act('me-done', a.id);
  await w.act('me-skip', b.id);
  same([a.st, a.on, b.st, w.M.open().length].join(), 'done,2026-12-13,skip,0', 'записано');
  var side = w.page.querySelector('[data-me-side]').textContent;
  ok(/Зроблено: 1/.test(side) && /Крок А/.test(side) && !/Крок Б/.test(side), 'зроблене — у списку, прибране — ні');
});

scenario('Потенціал: оцінка — з підставами, її видно, вона змінюється, і з нею можна не погодитись', async function () {
  var w = world();
  function side() { return w.page.querySelector('[data-me-side]').textContent.replace(/\s+/g, ' '); }
  w.open();
  w.says = { text: 'Дивлюсь на зроблене.', portrait: [{ side: 'strong', t: 'Доводить почате — 27 справ' }, { side: 'grow', t: 'Чекає ідеалу — «ще не готово»' }] };
  await w.act('me-judge');
  same([w.sent.length, w.sent[0].log.length, w.sent[0].portrait.length].join(), '1,1,0', 'просьба пішла реплікою');
  ok(/чесно/.test(w.sent[0].log[0].t), 'саме чесно');
  ok(/Сильне.*27 справ.*Що стримує.*Чекає ідеалу/.test(side()), 'обидва боки видно поруч');
  w.says = { text: 'Бачу інакше.', portrait: [{ side: 'strong', t: 'Не боїться камери — перше відео' }], revise: [2, 9] };
  await w.write('Відео знято');
  same(JSON.stringify(w.sent[1].portrait), JSON.stringify([{ side: 'strong', t: 'Доводить почате — 27 справ' }, { side: 'grow', t: 'Чекає ідеалу — «ще не готово»' }]), 'він памʼятає свою оцінку');
  same(w.M.portrait().map(function (p) { return p.t; }).join('; '), 'Доводить почате — 27 справ; Не боїться камери — перше відео', 'застаріле зняв, нове додав');
  ok(!/Що стримує/.test(side()), 'порожнього боку не показує');
  await w.act('me-forget', w.M.portrait()[0].id);
  same(w.M.portrait().length, 1, 'з оцінкою можна не погодитись — прибрати');
});

scenario('Бачить зроблене за весь час, а не лише тиждень', function () {
  var w = world(), st = w.S.add('students', { name: 'Прізвищенко Олег', grade: '8 клас', schedule: [] });
  ['2024-03-01T10:00', '2026-12-12T10:00'].forEach(function (d) { w.S.add('lessons', { studentId: st.id, date: d, duration: 60, status: 'done' }); });
  w.S.add('study', { k: 'c', m: 'x', t: 'Безу', ok: true }); w.S.add('study', { k: 'c', m: 'x', t: 'Вієт' }); w.S.add('study', { k: 'm', t: 'х' });
  w.S.add('mentor', { k: 's', t: 'а', st: 'done' }); w.S.add('mentor', { k: 's', t: 'б', st: 'skip' });
  var life = w.M.life().join('\n');
  ok(/Усього проведено: 2 уроки, 2 год/.test(life), 'уроки');
  ok(/Кроків наставника: зроблено 1 з 2/.test(life), 'кроки');
  ok(/Нових понять розібрано: 2, із них зрозуміло 1/.test(life), 'поняття з «Розбору»');
  ok(!/Кроків|понять/.test(world().M.life().join()), 'чого ще не було — про те мовчить');
});

scenario('Манера — одним дотиком, і вона йде з розмовою', async function () {
  var w = world();
  w.open();
  same(w.M.manner(), 'lead', 'спершу веде сам');
  await w.act('me-manner', 'sensei');
  await w.act('me-manner', 'wait');
  await w.act('me-manner', 'sensei');
  same([w.M.manner(), w.S.db().mentor.length].join(), 'sensei,1', 'запис один');
  await w.write('Привіт');
  same(w.sent[0].manner, 'sensei', 'сервер знає');
});

scenario('Чужа розмітка лишається текстом', async function () {
  var w = world();
  w.open();
  w.says = { text: '**Важливо:** <img src=x onerror=1>', remember: ['<b>x</b>'] };
  await w.write('<script>1</script>');
  ok(!/<img|<script|<b>x/.test(w.page.innerHTML) && /<b>Важливо:<\/b>/.test(w.page.innerHTML), 'жирне — жирне, решта — буквально');
});

cab.run();
