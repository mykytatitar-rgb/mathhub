/* Сцена «Сходи степенів»: сходинка — степінь і його значення; угору — помножити на a, униз — поділити.

   Запуск:  node tools/trainerscene-skhody-test.js

   Значення пораховано руками. */

'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var VIOLET = '#4B3FDB', BLUE = '#1358F5', GREEN = '#0B8A4F', AMBER = '#8A5A10';
function broken(line, want) { var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: 360, h: 420, page: true }); ok(q.error().indexOf(want) >= 0, line + ' — пояснення: ' + q.error()); }
/** Підпис; тисячі — через звичайний пропуск. */
function cap(q) { return q.caption().replace(/\u202F/g, ' ').replace(/<span class="mf-scr"><span>/g, '^'); }
function lines(q) { return cap(q).split('\n'); }
/** Повзунок від краю до краю: щоразу чисто в усіх трьох вікнах. */
function swept(line) {
  var bad = [];
  [[340, 300], [360, 420], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: z[0], h: z[1], page: true }), r = q.range(0);
    for (var v = r[0]; v <= r[1]; v++) { q.drag(0, v); X.wrong(q, z).concat(q.gone()).forEach(function (s) { bad.push(z.join('×') + ', ' + v + ': ' + s); }); }
  });
  ok(!bad.length, line + ': увесь повзунок чистий' + (bad.length ? ' — ' + bad.slice(0, 4).join('; ') : ''));
}

console.log('\n• Один степінь');
p = show('@skhody a=2, from=-4, to=4', 'Сходи степенів');
same(p.range(0).join(), '-4,4,-3', 'повзунок n — від краю до краю сходів');
['2^−4 · [1|16]', '2^−3 · [1|8]', '2^−2 · [1|4]', '2^−1 · [1|2]', '2^0 · 1', '2^1 · 2', '2^2 · 4', '2^3 · 8', '2^4 · 16'].forEach(function (s) { ok((' · ' + p.labels() + ' · ').indexOf(' · ' + s + ' · ') >= 0, 'сходинка ' + s); });
same(lines(p)[0], '2^−3 = [1|2^3] = [1|8]', 'від 1 три кроки вниз');
same(lines(p)[1], '2^3 = 8 — обернене число', 'дзеркальна сходинка');
same(p.inked(VIOLET), '2^−3,[1|8]', 'обрана сходинка'); same(p.inked(BLUE), '2^3,8', 'дзеркальна'); same(p.inked(AMBER), '2^0,1', 'одиниця');
p.drag(0, 0); same(cap(p), '2^0 = 1: крок униз від 2^1 — це 2 : 2\nугору — помножити на 2, униз — поділити', 'чому a⁰ = 1');
same(p.inked(BLUE), '', 'нуль сам собі дзеркало');
p.drag(0, 1); same(lines(p)[0], '2^1 = 2', 'перший степінь'); same(lines(p)[1], '2^−1 = [1|2] — обернене число', 'і обернений');
p.drag(0, -1); same(lines(p)[0], '2^−1 = [1|2]', 'мінус перший');
p.drag(0, 4); same(lines(p)[0], '2^4 = 2·2·2·2 = 16', 'звичайний степінь');

p = show('@skhody a=1/2, from=-3, to=3');
same(p.range(0).join(), '-3,3,-3', 'n від −3 до 3');
same(cap(p), '([1|2])^−3 = 2^3 = 8\n([1|2])^3 = [1|8] — обернене число', 'дріб перевернувся');
['−2 · 4', '−1 · 2', '0 · 1', '2 · [1|4]'].forEach(function (s) { ok(p.labels().indexOf(s) >= 0, 'сходинка ' + s); });

p = show('@skhody a=3, n=-4'); same(p.range(0).join(), '-4,4,-4', 'сходи самі дотяглись до −4');
same(cap(p), '3^−4 = [1|3^4] = [1|81]\n3^4 = 81 — обернене число', '3 у мінус четвертому');
p = show('@skhody a=2/3, n=-3'); same(lines(p)[0], '([2|3])^−3 = ([3|2])^3 = [27|8]', 'дріб перевернувся');
p = show('@skhody a=-9, n=-2'); same(lines(p)[0], '(−9)^−2 = [1|(−9)^2] = [1|81]', 'парний показник — плюс');
p.drag(0, -1); ok(/−1 · −\[1\|9\]/.test(p.labels()), 'непарний — мінус');
p = show('@skhody a=-7/6, n=-2'); same(lines(p)[0], '(−[7|6])^−2 = (−[6|7])^2 = [36|49]', 'відʼємний дріб');
p.drag(0, -1); same(lines(p)[0], '(−[7|6])^−1 = −[6|7]', 'непарний — мінус');
p = show('@skhody a=0,2, n=-3'); same(lines(p)[0], '([1|5])^−3 = 5^3 = 125', 'десяткова основа — дробом');
p = show('@skhody a=1, n=-24'); same(lines(p)[0], '1^−24 = [1|1^24] = 1', 'одиниця в будь-якому степені');
same(p.range(0).join(), '-25,-17,-24', 'задовгі сходи — лише шматок довкола n'); p.drag(0, -17); ok(/1\^−17/.test(p.labels()) && !p.error(), 'край шматка');
p = show('@skhody a=-1, n=-17'); same(lines(p)[0], '(−1)^−17 = [1|(−1)^17] = −1', '−1 у непарному степені');
p = show('@skhody a=10, n=-6'); same(lines(p)[0], '10^−6 = [1|10^6] = 0,000001', 'основа 10 — десятковим дробом');
show('@skhody');

console.log('\n• Два стрибки: добуток і частка');
p = show('@skhody a=9, m=5, n=-7');
same(cap(p), '9^5 · 9^−7 = 9^5 − 7 = 9^−2 = [1|81]\nна 5 сходинок угору, тоді на 7 униз', 'показники додались');
same(p.inked(GREEN).split(',')[0], '9^−2', 'приземлились на −2'); ok(/\+5/.test(p.labels()) && /−7/.test(p.labels()), 'стрибки підписано');
p.drag(0, -5); same(lines(p)[0], '9^5 · 9^−5 = 9^5 − 5 = 9^0 = 1', 'скільки вгору, стільки й униз — на одиниці');
p.drag(0, 0); same(cap(p), '9^5 · 9^0 = 9^5 + 0 = 9^5 = 59 049\nна 5 сходинок угору — і лишаємось', 'другого стрибка немає');
p = show('@skhody a=10, m=-8, n=12'); same(cap(p), '10^−8 · 10^12 = 10^−8 + 12 = 10^4 = 10 000\nна 8 сходинок униз, тоді на 12 угору', 'довгі стрибки');
ok(p.labels().indexOf('10^4') >= 0 && p.labels().indexOf('10^−8') >= 0, 'на довгих сходах підписано головні сходинки');
p = show('@skhody частка, a=2, m=3, n=5'); same(cap(p), '2^3 : 2^5 = 2^3 − 5 = 2^−2 = [1|4]\nна 3 сходинки вгору, тоді на 5 униз', 'ділення — другий стрибок униз');
p.drag(0, -1); same(cap(p), '2^3 : 2^−1 = 2^3 + 1 = 2^4 = 16\nна 3 сходинки вгору, тоді на 1 угору', 'поділити на a⁻¹ — крок угору');
p = show('@skhody добуток, a=2, m=3, n=2'); same(lines(p)[0], '2^3 · 2^2 = 2^3 + 2 = 2^5 = 32', 'слово «добуток» теж можна');
p = show('@skhody a=7, m=0, n=-2'); same(lines(p)[1], 'лишаємось на 1, тоді на 2 униз', 'перший стрибок — нульовий');

console.log('\n• Повзунок у трьох вікнах');
['@skhody a=2, from=-4, to=4', '@skhody a=2, from=-6, to=6', '@skhody a=1/2, from=-3, to=3', '@skhody a=3, n=-4', '@skhody a=9, m=5, n=-7', '@skhody a=10, m=-8, n=12', '@skhody частка, a=2, m=3, n=5', '@skhody a=-7/6, n=-2'].forEach(swept);

console.log('\n• Чого не показуємо');
broken('@skhody a=0, n=-2', 'не нуль');
broken('@skhody a=2, n=1/2', 'цілі');
broken('@skhody a=2, m=10, n=30', 'забагато');
refuse('@skhody слово', 'частка');
X.done();
