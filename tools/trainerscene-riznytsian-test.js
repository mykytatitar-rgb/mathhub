/* Сцена «Чому все скорочується»: (a − b)(aⁿ⁻¹ + … + bⁿ⁻¹) множимо двома рядками. Запуск: node tools/trainerscene-riznytsian-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var TOP = '#17163A', A = '#4B3FDB', B = '#1358F5', END = '#0B8A4F', BAD = '#C2343A';

/** Одночлен «−a^4b» у точці a = 2, b = 3. */
function value(t) {
  var m = /^([−+]?)(?:a(?:\^(\d))?)?(?:b(?:\^(\d))?)?$/.exec(t);
  return (m[1] === '−' ? -1 : 1) * (/a/.test(t) ? Math.pow(2, +(m[2] || 1)) : 1) * (/b/.test(t) ? Math.pow(3, +(m[3] || 1)) : 1);
}
function sum(list) { return list.split(',').map(value).reduce(function (s, v) { return s + v; }, 0); }

console.log('\n• Різниця');
p = show('@riznytsian n=5', 'Чому все скорочується');
same(p.sliders() + ' ' + p.value(0) + ' ' + p.range(0).slice(0, 2), 'n 5 2,7', 'повзунок');
same(p.step().slice(0, 10), 'Крок 1 з 5', 'кроків пʼять');
same(p.inked(TOP), 'a^4,+a^3b,+a^2b^2,+ab^3,+b^4', 'другий множник');
same(p.caption(), 'a − b множимо на кожен доданок', 'початок');
ok(!/a\^5/.test(p.labels()), 'добутку ще немає');
p.next(); same(p.inked(A), '· a,a^5,+a^4b,+a^3b^2,+a^2b^3,+ab^4', 'рядок від a');
ok(!/−a/.test(p.labels()), 'рядка від −b ще немає');
p.next(); same(p.inked(B), '· (−b),−a^4b,−a^3b^2,−a^2b^3,−ab^4,−b^5', 'рядок від −b');
/* однакові доданки — точно один під одним */
/** Скільки пар стоять рівно поруч: i = 0 — одна під одною, 1 — в одному рядку. */
function paired(q, i) {
  var box = {};
  q.boxes().forEach(function (b) { box[b[4]] = (b[i] + b[i + 2]) / 2; });
  return ['a^4b', 'a^3b^2', 'a^2b^3', 'ab^4'].filter(function (t) { return Math.abs(box['+' + t] - box['−' + t]) < 2; }).length;
}
same(paired(p, 1), 4, 'у вузькому вікні пари — в одному рядку');
var wide = X.H.page(X.T.sceneFor('@riznytsian n=5', X.lib).code, { w: 1000, h: 460, page: true }); wide.next(); wide.next();
same(paired(wide, 0), 4, 'у широкому — одна під одною');
p.next(); same(p.caption(), 'Однакові доданки з + і − зникають', 'пари');
same((p.labels().match(/(^| )0( |$)/g) || []).length, 4, 'чотири нулі');
p.next(); same(p.caption(), 'a^5 − b^5 = (a − b)(a^4 + … + b^4)', 'рівність');
same(p.inked(END), 'a^5,−b^5', 'лишились самі краї'); ok(!/a\^4b/.test(p.labels()), 'пар більше немає');

p = show('@riznytsian', 'Чому все скорочується'); same(p.value(0), '4', 'без параметрів — четвертий степінь');
[2, 3, 4, 5, 6, 7].forEach(function (n) {
  p.drag(0, n);
  same(sum(p.inked(TOP)) * (2 - 3), Math.pow(2, n) - Math.pow(3, n), 'n = ' + n + ': на числах 2 і 3');
});
p = show('@riznytsian n=2'); X.captions(p, 5); same(p.caption(), 'a^2 − b^2 = (a − b)(a + b)', 'n = 2 — без крапок');
p = show('@riznytsian n=3'); X.captions(p, 5); same(p.caption(), 'a^3 − b^3 = (a − b)(a^2 + ab + b^2)', 'n = 3 — без крапок');
p = show('@riznytsian n=7'); p.next(); p.next(); same(p.gone().join(), '', 'сім доданків — усе влізло');

console.log('\n• Сума');
p = show('@riznytsian n=7, plus=1', 'Чому все скорочується');
same(p.inked(TOP), 'a^6,−a^5b,+a^4b^2,−a^3b^3,+a^2b^4,−ab^5,+b^6', 'знаки чергуються');
same(p.caption(), 'a + b множимо на кожен доданок', 'початок');
p.next(); p.next(); same(p.inked(A), '· a,a^7,−a^6b,+a^5b^2,−a^4b^3,+a^3b^4,−a^2b^5,+ab^6', 'рядок від a');
same(p.inked(B), '· b,+a^6b,−a^5b^2,+a^4b^3,−a^3b^4,+a^2b^5,−ab^6,+b^7', 'рядок від b');
p.next(); p.next(); same(p.caption(), 'a^7 + b^7 = (a + b)(a^6 − … + b^6)', 'рівність'); same(p.inked(END), 'a^7,+b^7', 'краї');
p = show('@riznytsian n=4, plus=1'); X.captions(p, 5);
same(p.caption(), '(a + b)(a^3 − … − b^3) = a^4 − b^4\nЗнак не той: a^4 + b^4 так не розкласти', 'парний степінь');
same(p.inked(BAD), '−b^4', 'останній знак — червоний');
p = show('@riznytsian n=2, plus=1'); X.captions(p, 5); same(p.caption().split('\n')[0], '(a + b)(a − b) = a^2 − b^2', 'n = 2');

refuse('@riznytsian слово', 'числа з назвами');
ok(/від 2 до 7/.test(X.H.page(X.T.sceneFor('@riznytsian n=10', X.lib).code, { w: 360, h: 420, page: true }).error()), 'n = 10 — кажемо, що показуємо');
X.done();
