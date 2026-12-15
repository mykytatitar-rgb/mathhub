/* Екран дошки: шапка й кнопки — те, що бачить репетитор.

   Запуск:  node tools/boardview-test.js

   Кабінет і сервер — tools/cabinet.js. */

'use strict';
var T = require('./cabinet');
var world = T.world, same = T.same, scenario = T.scenario;

/* 12.12: «а що робить ця кнопка? бо клікаючи на неї, нічого не змінилося» —
   на слайді не було жодного креслення, підписувати було нічого. */
scenario('«Розміри» — лише на слайді, де є що підписати', async function () {
  var w = world(), st = w.student('Мусаед'), a = w.lesson(st, '2026-12-13T19:00:00'), button = w.part('[data-act="board-measures"]');
  w.open(a);
  same(button.hidden, true, 'на слайді самі записи — кнопки немає');
  var arc = w.draw({ id: 'it_arc', t: 'q', o: [300, 300], r: 80, a: 0, b: 1, c: '#000', w: 2 });
  same(button.hidden, false, 'провели дугу циркулем — кнопка зʼявилась');
  w.V.boardActions['board-measures']();
  same(arc.m, 1, 'натиснули — градуси підписано');
  w.V.boardActions['board-measures']();
  same(arc.m, 0, 'ще раз — сховано');
  w.V.boardActions['board-slide-add']();
  same(button.hidden, true, 'новий чистий слайд — кнопки знов немає');
});

T.run();
