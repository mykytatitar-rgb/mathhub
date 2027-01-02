/* «Огляд»: одне — один раз, спершу сьогоднішні уроки, поруч числа.

   Запуск:  node tools/overview-test.js

   02.01.27 (unslop-dashboard): борг стояв двічі двома різними сумами, «Записати урок» — двома кнопками,
   кількість учнів і уроків тижня повторювала меню й графік. Кабінет — tools/cabinet.js, зараз у ньому 13.12.2026, 15:00. */

'use strict';
var T = require('./cabinet');
var ok = T.ok, same = T.same, scenario = T.scenario;

/** Кабінет, де долар — 45 ₴. */
function cabinet() {
  var w = T.world();
  w.screen.Rates = { get: function (c) { return c === 'USD' ? 45 : c === 'UAH' ? 1 : null; }, sourceOf: function () { return 'nbu'; }, toUAH: function (v, c) { return c === 'USD' ? v * 45 : v; } };
  return w;
}
function plan(w, student, date, o) {
  return w.S.add('lessons', Object.assign({ studentId: student, date: date, status: 'planned', price: 500 }, o)).id;
}
/** Слова сторінки, як їх читають: пробіл між числом і знаком валюти — звичайний. */
function words(html) { return html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]*>/g, '¦').replace(/[\s\u00A0\u202F]+/g, ' ').replace(/(?:¦ ?)+/g, '¦'); }
function times(html, what) { return html.split(what).length - 1; }

scenario('Борг — один раз, у своїх валютах', function () {
  var w = cabinet(), html;
  w.lesson(w.student('Гривневий'), '2026-12-10T10:00:00');
  html = words(w.V.dashboard());
  ok(/¦Заборгованість¦500 ₴¦≈11 \$ · 1 учень винен¦/.test(html), 'лише гривні — поруч долари: ' + html.slice(html.indexOf('Заборг'), html.indexOf('Заборг') + 90));
  var usd = w.student('Доларовий');
  w.S.update('students', usd, { currency: 'USD', price: 10 });
  w.S.add('lessons', { studentId: usd, date: '2026-12-11T10:00:00', status: 'done', price: 10, currency: 'USD' });
  html = words(w.V.dashboard());
  same(times(html, 'Заборгованість'), 1, 'слово «Заборгованість» — раз');
  ok(/¦950 ₴¦500 ₴ \+ 10 \$ · 2 учні винні¦/.test(html), 'разом у гривнях, під сумою — з чого вона: ' + html.slice(html.indexOf('Заборг'), html.indexOf('Заборг') + 90));
});

scenario('Одна дія — одна кнопка', function () {
  var w = cabinet(), html = w.V.dashboard();
  same(times(html, 'data-act="lesson-add"'), 1, '«Записати урок»');
  same(times(html, 'hero-btn--solid'), 1, 'головна кнопка одна');
  ok(/hero-btn--solid" data-act="lesson-add"/.test(html), 'і це «Записати урок»');
  ok(html.indexOf('data-arg="#/finance"') > 0 && html.indexOf('data-arg="#/schedule"') > 0, 'до «Фінансів» і «Розкладу» звідси — як і було');
});

scenario('Спершу сьогоднішні уроки, далі числа', function () {
  var w = cabinet(), a = w.student('Марія');
  plan(w, a, '2026-12-13T18:00:00'); plan(w, a, '2026-12-13T20:00:00'); plan(w, a, '2026-12-08T20:00:00');
  plan(w, a, '2026-12-09T20:00:00', { status: 'cancelled' });
  var html = words(w.V.dashboard());
  ok(/¦Сьогодні¦2¦/.test(html), 'біля «Сьогодні» — скільки уроків');
  ok(html.indexOf('¦Сьогодні¦') < html.indexOf('¦Навантаження на тиждень¦') && html.indexOf('¦Навантаження на тиждень¦') < html.indexOf('¦Дохід за півроку¦'), 'порядок карток');
  ok(/¦Навантаження на тиждень¦3 уроки¦/.test(html), 'скільки уроків тижня — у графіку, скасований не лічиться');
  same([times(html, 'Уроків цього тижня'), times(html, 'Активних')], [0, 0], 'а другої картки з тими самими числами немає');
});

/** Картки уроків на «Огляді»: { text, html } кожної. */
function cards(w) {
  return w.V.dashboard().split('<article class="day-card').slice(1).map(function (h) { h = '<article class="day-card' + h.split('</article>')[0]; return { html: h, text: words(h) }; });
}

scenario('Сьогоднішній урок — картка: хто, о котрій, про що, «Дошка» одним дотиком', function () {
  var w = cabinet(), a = w.student('Марія'), b = w.student('Вікрам'), list;
  w.S.update('students', b, { meetUrl: 'https://meet.example/x' });
  var later = plan(w, b, '2026-12-13T19:00:00', { topic: 'Тригонометричні функції' }), soon = plan(w, a, '2026-12-13T18:00:00', { topic: 'Квадратні рівняння' });
  list = cards(w);
  same(list.length, 2, 'дві картки');
  ok(/¦Марія¦Квадратні рівняння¦18:00¦Дошка¦$/.test(list[0].text), 'раніший — перший: ' + list[0].text);
  ok(list[0].html.indexOf('data-act="lesson-open" data-arg="' + soon + '"') > 0 && list[0].html.indexOf('data-act="board-open" data-arg="' + soon + '"') > 0, 'відкриваються й урок, і дошка');
  ok(/¦Дошка¦Приєднатися¦$/.test(list[1].text) && list[1].html.indexOf('href="https://meet.example/x"') > 0 && list[1].html.indexOf(later) > 0, 'є посилання на дзвінок — є кнопка');
  ok(list[0].html.indexOf(w.screen.TopicArt.svg('Квадратні рівняння', a)) > 0 && list[1].html.indexOf(w.screen.TopicArt.svg('Тригонометричні функції', b)) > 0, 'у кожної теми — свій малюнок');
  ok(!/Заплановано/.test(w.V.dashboard()), 'що урок запланований, видно й без напису');
});

scenario('Тема ще не вписана — видно, що було минулого разу', function () {
  var w = cabinet(), a = w.student('Марія'), b = w.student('Вікрам'), list;
  plan(w, a, '2026-12-06T18:00:00', { status: 'done', topic: 'Логарифми' }); plan(w, a, '2026-12-01T18:00:00', { status: 'done', topic: 'Відсотки' });
  plan(w, a, '2026-12-07T18:00:00', { status: 'cancelled', topic: 'Вектори' }); plan(w, a, '2026-12-13T20:00:00', { status: 'done', topic: 'Похідна' });
  plan(w, a, '2026-12-13T18:00:00'); plan(w, b, '2026-12-13T19:00:00');
  list = cards(w);
  ok(/¦Минулого разу — Логарифми¦/.test(list[0].text), 'останній проведений — не скасований і не пізніший: ' + list[0].text);
  ok(/¦Тема не вказана¦/.test(list[1].text), 'а нічого не було — так і сказано: ' + list[1].text);
});

scenario('Проведений урок на картці позначено', function () {
  var w = cabinet(), a = w.student('Марія');
  w.lesson(a, '2026-12-13T10:00:00');
  ok(/¦Проведено¦/.test(cards(w)[0].text), cards(w)[0].text);
});

scenario('Сьогодні без уроків — поруч найближчий', function () {
  var w = cabinet(), a = w.student('Марія'), list;
  same(cards(w).length, 0, 'уроків попереду немає — карток теж');
  plan(w, a, '2026-12-16T18:00:00'); plan(w, a, '2026-12-14T11:00:00', { topic: 'Похідна' });
  list = cards(w);
  same(list.length, 1, 'один');
  ok(/¦Марія¦Похідна¦завтра¦11:00¦/.test(list[0].text), list[0].text);
  ok(/¦Сьогодні уроків немає¦/.test(words(w.V.dashboard())), 'і сказано, що сьогодні вільно');
});

scenario('Урок, якого не буде, «Огляд» не показує', function () {
  var w = cabinet(), a = w.student('Марія'), b = w.student('Вікрам'), html;
  plan(w, b, '2026-12-13T20:00:00', { status: 'cancelled' }); plan(w, b, '2026-12-13T19:00:00', { status: 'moved' });
  html = words(w.V.dashboard());
  ok(/¦Сьогодні¦Розклад¦Сьогодні уроків немає¦/.test(html) && html.indexOf('Вікрам') < 0, 'лише скасований і перенесений — уроків немає: ' + html.slice(html.indexOf('¦Сьогодні¦'), html.indexOf('¦Сьогодні¦') + 80));
  ok(/¦Навантаження на тиждень¦0 уроків¦/.test(html), 'і в графіку тижня їх немає');
  plan(w, a, '2026-12-13T18:00:00'); w.lesson(a, '2026-12-13T10:00:00');
  html = words(w.V.dashboard());
  ok(/¦Сьогодні¦2¦/.test(html) && /¦10:00¦/.test(html) && /¦18:00¦/.test(html), 'заплановане й проведене — на місці, лічаться лише вони');
});

scenario('Заголовок — день, а не привітання', function () {
  var html = words(cabinet().V.dashboard());
  ok(/^¦Неділя, 13 грудня¦Новий учень¦Записати урок¦/.test(html), 'перше на сторінці: ' + html.slice(0, 90));
  ok(!/Добр(ого|ої|ий)|колего/.test(html), 'без «Доброго дня»');
});

scenario('Графіки: колір лише там, де зараз', function () {
  var w = cabinet(), a = w.student('Марія'), html;
  plan(w, a, '2026-12-13T18:00:00'); plan(w, a, '2026-12-08T20:00:00');
  w.S.add('payments', { studentId: a, date: '2026-12-05', amount: 700, currency: 'UAH' });
  w.S.add('payments', { studentId: a, date: '2026-11-05', amount: 900, currency: 'UAH' });
  html = w.V.dashboard();
  same(times(html, 'chart__bar--on'), 2, 'грудень і неділя');
  same(times(html, 'chart__bar--none'), 4 + 5, 'чотири місяці без грошей і пʼять днів без уроків — риски, а не стовпчики');
  ok(html.indexOf('gradient') < 0, 'без переливів');
});

scenario('Кільце «Хто приносить дохід» не зникає на початку місяця', function () {
  var w = cabinet(), a = w.student('Марія'), pages = ['dashboard', 'finance'];
  function pay(date) { w.S.add('payments', { studentId: a, date: date, amount: 700, currency: 'UAH' }); }
  function each(fn) { pages.forEach(function (p) { fn(w.V[p]({}), p); }); }
  function ring(html) { var at = html.indexOf('Хто приносить дохід'); return at < 0 ? '' : html.slice(at, at + 4000); }
  pay('2026-10-20');
  each(function (html, p) { same(ring(html), '', p + ': позаминулий місяць — уже не відповідь'); });
  pay('2026-11-20');
  each(function (html, p) {
    ok(/¦оплати за листопад, у гривнях за курсом · цього місяця ще не було¦/.test(words(ring(html))), p + ': у грудні ще не платили — листопад, і це сказано: ' + words(ring(html)).slice(0, 120));
    ok(/¦700 ₴¦за листопад¦/.test(words(ring(html))), p + ': і посередині кільця');
    ok(ring(html).indexOf('data-arg="' + a + '|2026-11"') > 0, p + ': сектор відкриває листопад');
  });
  pay('2026-12-02');
  each(function (html, p) {
    ok(/¦оплати цього місяця, у гривнях за курсом¦/.test(words(ring(html))) && /¦700 ₴¦за місяць¦/.test(words(ring(html))), p + ': перша оплата грудня — знову цей місяць');
    ok(ring(html).indexOf('data-arg="' + a + '|2026-12"') > 0, p + ': сектор відкриває грудень');
  });
});

scenario('«Звідки учні» — за той самий місяць, що й кільце поруч', function () {
  var w = cabinet(), a = w.student('Марія');
  w.S.update('students', a, { channel: 'preply' });
  w.S.add('payments', { studentId: a, date: '2026-11-20', amount: 700, currency: 'UAH' });
  w.lesson(a, '2026-12-10T10:00:00');
  var html = w.V.finance({}), card = html.slice(html.indexOf('Звідки учні'));
  ok(/^Звідки учні¦дохід за каналами · листопад¦/.test(words(card)), 'підпис: ' + words(card).slice(0, 90));
  ok(/¦700 ₴¦за листопад¦/.test(words(card)) && card.indexOf('data-act="fin-channels" data-arg="2026-11"') > 0, 'кільце й «Розбір» — листопад');
  ok(card.indexOf('preply-lost') < 0, 'комісія за грудневий урок у листопадову картку не потрапляє');
});

scenario('Фінанси: таблиці балансів немає, а записати оплату й далі можна', function () {
  var w = cabinet(), a = w.student('Марія'), html;
  w.lesson(a, '2026-12-10T10:00:00');
  html = w.V.finance({});
  ok(!/Баланси учнів/.test(html), 'розділу немає');
  ok(/hero-btn--solid[^"]*" data-act="pay-add"/.test(html) && /Останні оплати/.test(html), 'оплату записують кнопкою вгорі, список оплат лишився');
  ok(/¦Заборгованість¦500 ₴¦1 учень¦/.test(words(html)), 'борг видно плиткою');
});

scenario('Скільки учнів в архіві — на сторінці «Учні»', function () {
  var w = cabinet();
  ['А', 'Б', 'В'].forEach(function (n, i) { var id = w.student(n); if (i) w.S.update('students', id, { archived: true }); });
  ok(/¦В архіві¦2¦/.test(words(w.V.students({}))), 'двоє');
});

scenario('Сторінка учня: головна дія — урок, баланс — така сама плитка', function () {
  var w = cabinet(), a = w.student('Марія'), html;
  w.lesson(a, '2026-12-10T10:00:00');
  html = w.V.student(a, 'payments');
  same(times(html, 'hero-btn--solid'), 1, 'головна кнопка одна');
  ok(/hero-btn--solid[^"]*" data-act="lesson-add-for"/.test(html), 'і це «Записати урок»');
  ok(html.indexOf('data-act="student-edit"') > 0 && html.indexOf('data-act="pay-add"') > 0, '«Редагувати» й оплата лишились');
  ok(/class="stat">(?:(?!class="stat">).)*Заборгованість/.test(html) && /¦Заборгованість¦500 ₴¦Проведено уроків на більшу суму, ніж сплачено¦/.test(words(html)), 'борг: ' + words(html).slice(-400));
  ok(html.indexOf('gradient') < 0, 'без переливів');
  w.S.add('payments', { studentId: a, date: '2026-12-05', amount: 1500, currency: 'UAH' });
  ok(/¦Баланс¦1 000 ₴¦Вистачить ще на 2 уроки¦/.test(words(w.V.student(a, 'payments'))), 'а коли сплачено наперед — баланс');
});

T.run();
