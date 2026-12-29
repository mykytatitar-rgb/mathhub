/* Сцена «Корінь чи заборона»: корені чисельника проти заборонених значень, з параметром і без.
   Запуск: node tools/trainerscene-zaborony-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var LIVE = '#17B26A', FADED = '#BFEBD4', RED = '#E5484D';

function round(v) { return Math.round(v * 100) / 100; }
function hex(x) { return '#' + x.material.uniforms.color.value.getHexString().toUpperCase(); }
/** Точки такого кольору на прямій x: числа за зростанням. */
function dots(p, color) {
  return p.drawn(function (x) { var U = x.material.uniforms; return U && U.open && hex(x) === color; }).map(function (x) { return round(x.position.x); }).sort(function (a, b) { return a - b; }).join('; ');
}
/** Червоні хрестики: середини навскісних рисок. */
function crosses(p) {
  var L = p.drawn(function (x) { var U = x.material.uniforms; return U && U.dash && hex(x) === RED && x.geometry.attributes.a.array[1] < x.geometry.attributes.b.array[1] && x.geometry.attributes.a.array[0] < x.geometry.attributes.b.array[0]; });
  return L.map(function (x) { return round((x.geometry.attributes.a.array[0] + x.geometry.attributes.b.array[0]) / 2) + 0; }).sort(function (a, b) { return a - b; }).join('; ');
}
/** Повзунок — на число v; повертає, скільки зупинок підряд на нього припадає. */
function go(p, v) {
  var at = [];
  for (var i = p.range(0)[0]; i <= p.range(0)[1]; i++) { p.drag(0, i, 3); if (p.value(0) === v) at.push(i); }
  ok(at.length > 0, 'на повзунку є ' + v);
  p.drag(0, at[0] || 0);
  return at.length;
}
function text(p) { return p.caption().replace('\n', ' | '); }
/** Особливі значення параметра — підписи під його прямою. */
function special(p) { return p.inked('#8A5A10').replace(/^особливі .,/, ''); }

p = show('@zaborony -2; 2 | -2', 'Корінь чи заборона');
same(text(p), 'Чисельник дорівнює 0: x = −2 або x = 2', 'крок 1'); same(dots(p, LIVE), '-2; 2', 'два корені'); same(crosses(p), '', 'заборон ще немає');
p.next(); same(text(p), 'Заборонено −2: знаменник дорівнює 0', 'крок 2'); same(crosses(p), '-2', 'хрестик');
p.next(); same(text(p), '−2 — сторонній корінь | Відповідь: x = 2', 'крок 3'); same(dots(p, LIVE), '2', 'лишився один'); same(dots(p, FADED), '-2', 'другий викреслено');
same(p.step(), 'Крок 3 з 3 · відповідь', 'кроків три');

p = show('@zaborony 1/2 | 1/2; -1/2'); p.next(); same(text(p), 'Заборонено −[1|2]; [1|2]: знаменник дорівнює 0', 'дві заборони'); same(crosses(p), '-0.5; 0.5', 'два хрестики');
p.next(); same(text(p), '[1|2] — сторонній корінь | Коренів немає', 'єдиний корінь заборонено'); same(dots(p, LIVE), '', 'живих точок немає');

p = show('@zaborony -8; 2 | x>=0'); p.next(); same(text(p), 'Дозволено лише x ≥ 0', 'умова замість заборон');
p.next(); same(text(p), '−8 — сторонній корінь | Відповідь: x = 2', '−8 < 0'); same(dots(p, FADED), '-8', 'викреслено'); same(crosses(p), '-8', 'хрестиком'); same(dots(p, LIVE), '2', 'а 2 ≥ 0');
p = show('@zaborony 1; -4 | -1'); p.next(2); p.next(); same(text(p), 'Жоден корінь не заборонений | Відповідь: x = −4 або x = 1', 'нічого не збіглось');

console.log('\n• З параметром');
p = show('@zaborony a; 2 | 2a, a=1');
same(text(p), 'a = 1: лише x = 1 | x = 2 заборонено', 'a = 1: 2a = 2 зняло корінь 2'); same(dots(p, LIVE), '1', 'живий — a'); same(dots(p, FADED), '2', 'викреслено 2'); same(crosses(p), '2', 'хрестик на 2a');
same(special(p), '0,1,2', 'особливі a: a = 2a, 2 = 2a, a = 2'); same(p.slider(0), 'a', 'повзунок — параметр');
ok(go(p, '0') > 1, 'в особливе значення влучити легко'); same(text(p), 'a = 0: лише x = 2 | x = 0 заборонено', 'a = 2a');
go(p, '2'); same(text(p), 'a = 2: лише x = 2 | корені збіглися', 'корені a і 2 злились'); same(crosses(p), '4', 'заборона поїхала на 4');
go(p, '3'); same(text(p), 'a = 3: x = 2 або x = 3 | жоден корінь не заборонений', 'звичайне a');

p = show('@zaborony a; -2 | 1'); same(text(p), 'a = 0: x = −2 або x = 0 | жоден корінь не заборонений', 'без a=… починаємо зі звичайного'); same(special(p), '−2,1', 'особливі −2 і 1');
go(p, '1'); same(text(p), 'a = 1: лише x = −2 | x = 1 заборонено', 'a = 1'); go(p, '−2'); same(text(p), 'a = −2: лише x = −2 | корені збіглися', 'a = −2');

p = show('@zaborony b/(2b+1) | 0; 1, b=-1'); same(text(p), 'b = −1: коренів немає | x = 1 заборонено', '−1/(−2 + 1) = 1'); same(special(p), '−1,−0,5,0', 'особливі b');
go(p, '0'); same(text(p), 'b = 0: коренів немає | x = 0 заборонено', 'корінь 0');
go(p, '−0,5'); same(text(p), 'b = −0,5: коренів немає | [b|2b + 1] не існує', 'на 0 не ділимо');
go(p, '1'); same(text(p), 'b = 1: x = [1|3] | жоден корінь не заборонений', '1/3');
same(p.error(), '', 'далекі точки сцену не ламають');

p = show('@zaborony 4; -2 | a'); same(special(p), '−2,4', 'заборона їде, корені стоять'); go(p, '4'); same(text(p), 'a = 4: лише x = −2 | x = 4 заборонено', 'a = 4');
p = show('@zaborony a; 5 | x>=0'); go(p, '−1'); same(text(p), 'a = −1: лише x = 5 | x = −1 заборонено', 'умова з параметром'); same(special(p), '0,5', 'a = 0 — межа, a = 5 — злились');
p = show('@zaborony 1; -3 | a; 2-a, a=1'); same(text(p), 'a = 1: лише x = −3 | x = 1 заборонено', 'дві заборони разом');
p = show('@zaborony a; -a | -1; -2'); same(special(p), '−2,−1,0,1,2', '21.7.6: a = 0 або ±a — заборонене');

console.log('\n• Крайні випадки');
p = show('@zaborony sqrt(5); -sqrt(5) | 0'); same(text(p), 'Чисельник дорівнює 0: x = −√(5) або x = √(5)', 'ірраціональні');
p = show('@zaborony 3'); p.next(2); p.next(); same(text(p), 'Жоден корінь не заборонений | Відповідь: x = 3', 'заборон немає');
p = show('@zaborony x=3; x=4 | x!=4'); p.next(2); p.next(); same(text(p), '4 — сторонній корінь | Відповідь: x = 3', 'можна й «x = 3»');
show('@zaborony 100; 1 | 100; 0');
show('@zaborony');
refuse('@zaborony 2 | (3', 'Зразок');
[['a; b | 1', 'лише одна'], ['x-2 | 1', 'самі корені']].forEach(function (t) {
  var P = X.H.page(X.T.sceneFor('@zaborony ' + t[0], X.lib).code, { w: 360, h: 420, page: true });
  ok(P.error().indexOf(t[1]) >= 0, t[0] + ' — пояснення: ' + P.error().replace(/\n/g, ' '));
});
console.log('\n• Кожне положення повзунка — чисте');
['a; 2 | 2a', 'a; -2 | 1', 'b/(2b+1) | 0; 1', 'a; -a | -1; -2'].forEach(function (t) {
  [[340, 300], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor('@zaborony ' + t, X.lib).code, { w: z[0], h: z[1], page: true }), bad = [];
    for (var i = q.range(0)[0]; i <= q.range(0)[1]; i += 3) { q.drag(0, i, 60); X.wrong(q, z).forEach(function (s) { bad.push(q.value(0) + ': ' + s); }); }
    same(bad.join(' / '), '', t + ' у ' + z.join('×'));
  });
});
X.done();
