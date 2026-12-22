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

T.run();
