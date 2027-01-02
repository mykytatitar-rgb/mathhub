/* Малюнок теми на картці уроку.

   Запуск:  node tools/topicart-test.js

   02.01.27: з девʼяти сайтів вибрано Brilliant і Tiimo — у кожної теми свій маленький малюнок. */

'use strict';
var T = require('./cabinet');
var ok = T.ok, same = T.same, scenario = T.scenario;
var w = T.world(), A = w.screen.TopicArt;

scenario('Кожна шкільна тема карти має свій малюнок', function () {
  var bare = w.screen.MATH_MAP.topics.filter(function (t) { return t.stage <= 3 && !A.kind(t.name); }).map(function (t) { return t.name; });
  same(bare, [], 'без малюнка');
});

scenario('Малюнок — про цю тему, хоч би як її написали', function () {
  [['Квадратні рівняння', 'parabola'], ['Квадратична функція', 'parabola'], ['Квадратні нерівності й метод інтервалів', 'numline'], ['Квадратний корінь', 'root'],
    ['Ірраціональні рівняння й нерівності', 'root'], ['Тригонометричні рівняння й нерівності', 'trig'], ['Тригонометрія прямокутного трикутника', 'trig'], ['Прямокутний трикутник(1)', 'triangle'],
    ['Вектори на площині', 'vector'], ['Координати на площині', 'line'], ['Площі многокутників', 'triangle'], ['Подільність чисел', 'numline'], ['Операції над подіями', 'dice'],
    ['Розкладання на множники', 'squares'], ['Множини в шкільному курсі', 'sets'], ["Об'єми", 'solid'], ['Linear Equations. Revision', 'line'], ['ПОХІДНА', 'tangent']
  ].forEach(function (x) { same(A.kind(x[0]), x[1], x[0]); });
});

scenario('Теми немає — вектор, у кожного учня свій і щоразу той самий', function () {
  same([A.kind(''), A.kind(null), A.kind('Пробний урок')], ['', '', ''], 'назви малюнка немає');
  var a = A.svg('', 's_1'), b = A.svg('', 's_2');
  ok(a !== b && a === A.svg('Пробний урок', 's_1'), 'напрям залежить від учня, а не від випадку');
  ok(/^<svg [^>]*aria-hidden="true"/.test(a), 'читачеві з екрана картинка не заважає');
});

scenario('Малюнки цілі: усі числа — числа, нічого не вилазить за рамку', function () {
  w.screen.MATH_MAP.topics.forEach(function (t) {
    var svg = A.svg(t.name, 'x');
    if (/NaN|undefined|Infinity/.test(svg)) ok(false, t.name);
    (svg.match(/ d="M[^"]*"/g) || []).forEach(function (d) {
      if (/[AQ]/.test(d)) return;
      var n = d.match(/-?\d+(\.\d+)?/g).map(Number);
      if (n.some(function (v, i) { return v < 2 || v > (i % 2 ? 130 : 238); })) ok(false, t.name + ': ' + d.slice(0, 80));
    });
  });
  ok(true, 'усі');
});

T.run();
