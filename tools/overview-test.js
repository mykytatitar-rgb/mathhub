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
