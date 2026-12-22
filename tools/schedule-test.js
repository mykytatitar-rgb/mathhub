/* Розклад: що видно в сітці тижня, дня і в списку.

   Запуск:  node tools/schedule-test.js

   Кабінет — tools/cabinet.js; «зараз» там — 13.12.2026, неділя, 15:00. */

'use strict';
var T = require('./cabinet');
var world = T.world, ok = T.ok, same = T.same, scenario = T.scenario;

/* 22.12: «скасовані заняття не показувати — вони ніби чимось затулені». */
['week', 'day', 'list'].forEach(function (view) {
  scenario('Скасоване заняття в розкладі не показується: ' + view, async function () {
    var w = world(), anna = w.student('Анна'), bohdan = w.student('Богдан');
    function add(st, at, status) { return w.S.add('lessons', { studentId: st, date: at, status: status, price: 500, duration: 60 }).id; }
    var off = add(anna, '2026-12-13T18:00', 'cancelled'), on = add(bohdan, '2026-12-13T18:00', 'planned');
    var missed = add(anna, '2026-12-13T12:00', 'missed');
    var html = w.V.schedule({ v: view });
    ok(html.indexOf(off) < 0 && html.indexOf('Скасовано') < 0, 'скасованого немає');
    ok(html.indexOf(on) > 0 && html.indexOf(missed) > 0, 'заплановане й пропуск — на місці');
    if (view !== 'list') {
      var ev = html.split('data-ev="' + on + '"')[1].split('>')[0];
      ok(/width:calc\(100%/.test(ev), 'урок на той самий час займає всю ширину, а не половину');
    }
    same(w.S.get('lessons', off).status, 'cancelled', 'сам урок нікуди не зник');
    w.S.update('lessons', off, { status: 'planned' });
    ok(w.V.schedule({ v: view }).indexOf(off) > 0, 'знову заплановане — знову в розкладі');
  });
});

/* 22.12 (скрин Preply): «мати змогу помітити дейофф, як в преплай» — там це жовта колонка на весь день. */
['week', 'day'].forEach(function (view) {
  scenario('Вихідний: шапка й уся колонка дня — ' + view, async function () {
    var w = world(), day = '2026-12-13', html;
    var id = w.S.add('lessons', { studentId: w.student('Анна'), date: day + 'T18:00', status: 'planned', price: 500, duration: 60 }).id;
    function draw() { html = w.V.schedule({ v: view }); }
    function tag(re) { return (re.exec(html) || [''])[0]; }
    function head(d) { return tag(new RegExp('<button[^>]*data-act="day-off"[^>]*data-arg="' + d + '"[^>]*>')); }
    function col(d) { return tag(new RegExp('<div class="cal-day[^>]*data-day="' + d + '"[^>]*>')); }
    function word() { return (html.match(/>вихідний</g) || []).length; }
    draw();
    ok(/title="Позначити вихідним"/.test(head(day)) && col(day), 'дата — кнопка «Позначити вихідним»');
    ok(!/is-off/.test(html) && !word(), 'нічого не зафарбовано');
    w.S.toggleDayOff(day); draw();
    ok(/is-off/.test(head(day)) && /is-off/.test(col(day)), 'зафарбовано і шапку, і всю колонку');
    ok(/title="Знову робочий день"/.test(head(day)) && word() === 1, 'і підписано');
    ok(html.indexOf('data-ev="' + id + '"') > 0, 'урок, що стояв того дня, видно');
    if (view === 'week') ok(!/is-off/.test(head('2026-12-12') + col('2026-12-12')), 'сусідній день — звичайний');
  });
});

scenario('Шапка дня: скільки уроків і скільки за них', async function () {
  var w = world(), anna = w.student('Анна');
  [['12:00', 'moved'], ['18:00', 'planned'], ['19:30', 'planned']].forEach(function (x) {
    w.S.add('lessons', { studentId: anna, date: '2026-12-13T' + x[0], status: x[1], price: 500, duration: 60 });
  });
  var head = /<button[^>]*data-arg="2026-12-13"[^>]*>(.*?)<\/button>/.exec(w.V.schedule({ v: 'week' }))[1];
  same(head.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), 'Нд 13 2 1 000 ₴', 'перенесений не рахується');
});

scenario('Вихідні у списку — на своєму місці між уроками', async function () {
  var w = world(), anna = w.student('Анна');
  ['2026-12-13T12:00', '2026-12-15T18:00', '2026-12-18T18:00'].forEach(function (at) { w.S.add('lessons', { studentId: anna, date: at, status: 'planned', price: 500, duration: 60 }); });
  ['2026-12-14', '2026-12-18', '2026-11-01', '2027-04-01'].forEach(w.S.toggleDayOff);
  function rows() {
    return (w.V.schedule({ v: 'list' }).match(/ag-date__num">\d+|>Вихідний<|data-act="lesson-open"|>Зараз</g) || [])
      .map(function (x) { return x.replace('ag-date__num">', '').replace('data-act="lesson-open"', 'урок').replace(/[<>]/g, ''); }).join(' ');
  }
  same(rows(), '13 урок Зараз 14 Вихідний 15 урок 18 Вихідний урок', 'дні підряд; далеке — за межами списку');
  w.S.toggleDayOff('2026-12-13');
  same(rows(), '13 Вихідний урок Зараз 14 Вихідний 15 урок 18 Вихідний урок', 'сьогодні вихідний — «Зараз» після нього');
  w.S.db().lessons.length = 0;
  same(rows(), '13 Вихідний Зараз 14 Вихідний 18 Вихідний', 'і без жодного уроку');
});

T.run();
