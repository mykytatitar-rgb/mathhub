/* Число чи вираз на числовій прямій: пишуть у панелі виділеної осі, а воно саме стає на своє місце.

   Запуск:  node tools/numline-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js. */
'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/** Дошка з віссю від −5 до 5 (100…1100 px), виділеною. */
function desk(o) {
  var d = T.desk(), S = d.w.screen;
  S.requestAnimationFrame = function () { return 1; };
  d.b._raf = null;
  d.it = Object.assign({ id: 'n1', t: 'n', c: '#17163A', w: 3, from: -5, to: 5, step: 1, fmt: 'dec', a: [100, 300, 900, 300] }, o);
  d.b.items().push(d.it);
  d.b.setSelection([d.it]);
  d.axis = function () { return d.b.items().filter(function (x) { return x.t === 'n'; })[0]; };
  d.field = function () { return d.bar.querySelector('[data-num]'); };
  d.err = function () { var e = d.bar.querySelector('[data-num-err]'); return e.hidden ? '' : e.textContent; };
  d.add = function (s) { var f = d.field(); f.focus(); f.value = s; D.key(f, 'Enter'); };
  d.nums = function () { return (d.axis().nums || []).map(function (n) { return n.s + ' = ' + Math.round(n.x * 1e4) / 1e4; }).join(' | '); };
  d.prims = function () { return S.Board.bakePrimitives(d.axis()); };
  return d;
}
/** Де на осі число x, у px світу. */
function place(it, x) { var head = Math.max(9, it.w * 3.2); return it.a[0] + (x - it.from) / (it.to - it.from) * (it.a[2] - it.a[0] - head); }

/* 25.12, зі знімком осі: «хочу мати змогу штучно додавати якесь число, або вираз, наприклад -1/2^0.5 і він автоматом
   десь ставився на прямій». */
scenario('Написали вираз, Enter — стоїть на своєму місці', function () {
  var d = desk();
  d.add('-1/2^0.5');
  same([d.nums(), d.err()].join(' # '), '−1/2^{0,5} = -0.7071 # ', 'пораховано, записано як у зошиті');
  same([d.axis().from, d.axis().to].join(), '-5,5', 'вісь та сама');
  var said = d.prims().filter(function (p) { return p.t === 'x' || p.v; }).map(function (p) { return p.v; });
  ok(said.indexOf('0,5') >= 0 && !/[{}^\/]/.test(said.join('') + d.bar.textContent), 'на дошці й у кнопці — показник угорі, дріб із рискою: ' + said.slice(-4).join(' '));
  same([d.field().value, d.w.focused() === d.field()].join(), ',true', 'поле порожнє й чекає на наступне');
  d.add('√5; pi/3; 1 1/2; -0,75');
  same(d.nums(), '−1/2^{0,5} = -0.7071 | √5 = 2.2361 | π/3 = 1.0472 | 1 1/2 = 1.5 | −0,75 = -0.75', 'кілька — через крапку з комою');
  d.b.undo();
  same(d.nums(), '−1/2^{0,5} = -0.7071', 'крок назад');
  d.b.undo();
  same(d.nums(), '', 'і ще один');
});

/* 25.12: «а як мені тут корінь чи логарифм зробити чи тригонометрію?» */
scenario('Корінь, логарифм, синус — кнопками біля поля', function () {
  var d = desk(), f = function () { return d.field(); };
  function press(label) { var b = D.button(d.bar, label); d.w.V.boardActions[b.getAttribute('data-act')](b.getAttribute('data-arg')); }
  function type(s) { var a = f().selectionStart; f().value = f().value.slice(0, a) + s + f().value.slice(f().selectionEnd); f().setSelectionRange(a + s.length, a + s.length); }
  [['√', '5', '√5 = 2.2361'], ['∛', '-8', '∛(−8) = -2'], ['log', '8', 'log_{2} 8 = 3'], ['ln', '2', 'ln 2 = 0.6931'], ['sin', '30°', 'sin 30° = 0.5'], ['cos', 'pi/3', 'cos(π/3) = 0.5'], ['tg', '1', 'tg 1 = 1.5574']].forEach(function (t) {
    d = desk(); f().focus(); f().setSelectionRange(0, 0); press(t[0]); type(t[1]); D.key(f(), 'Enter');
    same([d.nums(), d.err()].join(' '), t[2] + ' ', t[0]);
  });
  d = desk(); f().focus(); f().setSelectionRange(0, 0); type('2'); press('√'); type('3'); press('π');
  same(f().value, '2√(3π)', 'стає туди, де курсор');
  d = desk(); f().focus(); f().setSelectionRange(0, 0); type('30'); press('°');
  same(f().value, '30°', 'градус');
  d.add('log5(25)');
  same(d.nums(), 'log_{5} 25 = 2', 'основа одразу після log');
});

scenario('Число за краєм — вісь дотягується до нього, поділки на місці', function () {
  var d = desk();
  d.add('7,3');
  same([d.axis().from, d.axis().to, d.axis().step].join(), '-5,8,1', 'праворуч — до 8');
  d.add('-6');
  same([d.axis().from, d.axis().to].join(), '-6,8', 'ліворуч — рівно до −6');
  d.add('10^6');
  var it = d.axis();
  ok(it.to >= 1e6 && (it.to - it.from) / it.step <= 400 && Math.abs(it.from / it.step % 1) < 1e-9 && it.from <= -6, 'дуже далеке — і крок більший, нуль лишається поділкою: ' + [it.from, it.to, it.step]);
  d = desk({ from: 0, to: 1, step: 1 / 3 });
  d.add('4/3');
  ok(Math.abs(d.axis().to - 4 / 3) < 1e-9, 'дробовий крок: ' + d.axis().to);
});

scenario('Не число — сказано чому, на осі нічого не змінилось', function () {
  var d = desk();
  [['x+1', /літер/], ['1/0', /не існує/], ['√(-2)', /не існує/], ['(2', /дужк/], ['', /число/], ['2; 5*', /./]].forEach(function (t) {
    d.add(t[0]);
    ok(t[1].test(d.err()) && !d.nums(), '«' + t[0] + '»: ' + d.err());
    same(d.field().value, t[0], 'набране лишилось — виправити');
  });
  d.add('2');
  same([d.err(), d.nums()].join(), ',2 = 2', 'виправили — напису вже немає');
  d.add('2');
  same(d.nums(), '2 = 2', 'те саме вдруге не додається');
  d.add('4/2');
  same(d.nums(), '2 = 2 | 4/2 = 2', 'а інший запис того самого числа — так');
});

scenario('Зайве прибирають дотиком', function () {
  var d = desk();
  d.add('1; 2; 3');
  var chips = d.bar.querySelectorAll('[data-act="board-num-del"]');
  same(chips.length, 3, 'кожне число — кнопкою в панелі');
  d.w.V.boardActions['board-num-del'](chips[1].getAttribute('data-arg'));
  same(d.nums(), '1 = 1 | 3 = 3', 'друге прибрано');
  d.b.undo();
  same(d.nums(), '1 = 1 | 2 = 2 | 3 = 3', 'і повернуто');
});

scenario('Підписи близьких чисел не налазять, панель не закриває верхній', function () {
  var d = desk(), S = d.w.screen;
  var low = d.b.selectionFrame().y1;
  d.add('√2');
  var one = d.b.selectionFrame().y1;
  d.add('1,41; 1,42; 7/5');
  var four = d.b.selectionFrame().y1;
  ok(one < low - 10 && four < one - 40, 'рамка росте вгору разом із підписами: ' + [low, one, four].map(Math.round));
  var said = [], put = S.Frac.put;
  S.Frac.put = function (c, s, x, y) { var b = S.Frac.size(c, s); said.push({ s: s, x1: x - b.w / 2, x2: x + b.w / 2, y1: y - b.up, y2: y + b.down }); };
  try { S.Board.bakePrimitives(d.axis()); } finally { S.Frac.put = put; }
  var mine = said.filter(function (p) { return /√2|1,41|1,42|7\/5/.test(p.s); });
  same(mine.length, 4, 'усі чотири підписано');
  ok(mine.every(function (p, i) { return mine.every(function (q, j) { return i >= j || p.x2 <= q.x1 || q.x2 <= p.x1 || p.y2 <= q.y1 || q.y2 <= p.y1; }); }), 'жоден не на іншому');
});

scenario('Щойно намальована вісь — уже виділена, поле під рукою', function () {
  var d = T.desk(), ev = function (x, y) { return { pointerId: 7, button: 0, clientX: x, clientY: y, preventDefault: function () {} }; };
  d.b.setTool('numline');
  d.b._pointerDown(ev(150, 300)); d.b._pointerMove(ev(500, 310)); d.b._pointerMove(ev(800, 305)); d.b._pointerUp(ev(800, 305));
  same([d.b.items().length, d.b.selection[0] === d.b.items()[0], !!d.bar.querySelector('[data-num]')].join(), '1,true,true', 'малюнок, виділення, поле');
});

scenario('Зіпсоване з бази чи від учня', function () {
  var d = desk();
  [null, 'x', [null, {}, { x: 'a', s: 'a' }, { x: 1 }, { x: 99, s: '99' }], {}].forEach(function (n) {
    d.axis().nums = n;
    d.prims(); d.b.selectionFrame(); d.b.render();
    ok(true, 'не падає: ' + JSON.stringify(n));
  });
});

T.run();
