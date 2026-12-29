/* Сцена «Множники — плитки»: скорочення дробу й спільний знаменник. Запуск: node tools/trainerscene-plytky-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p, T = 'Множники — плитки';
var TOP = '#4B3FDB', LOW = '#1358F5', PAIR = '#C2343A', DONE = '#0B8A4F', LACK = '#8A5A10';
/** Написи цього кольору — за абеткою. */
function tiles(color) { return p.inked(color).split(',').sort().join(); }
/** Останній підпис рядка. */
function last(line, n) { p = show(line, T); return X.captions(p, n)[n - 1]; }
function error(line) { return X.H.page(X.T.sceneFor(line, X.lib).code, { w: 360, h: 420, page: true }).error(); }

console.log('\n• Скорочуємо дріб');
p = show('@plytky 2 3 a a a b b / 2 2 2 3 a a b b b b', T);
same(p.caption(), 'Чисельник і знаменник — добутки', 'початок');
same(tiles(TOP), '2,3,6a^3b^2,a,a,a,b,b', 'чисельник'); same(tiles(LOW), '2,2,2,24a^2b^4,3,a,a,b,b,b,b', 'знаменник');
p.next(); same(p.caption(), 'Спільне — 6a^2b^2', 'пари'); same(tiles(PAIR), '2,2,3,3,a,a,a,a,b,b,b,b', 'шість пар');
p.next(); same(p.caption(), '[6a^3b^2|24a^2b^4] = [a|4b^2]', 'скоротили'); same(tiles(DONE), '2,2,[a|4b^2],a,b,b', 'лишилось'); same(tiles(PAIR), '', 'пар немає');
same(last('@plytky y+2 y+2 / y y+2', 3), '[(y + 2)^2|y(y + 2)] = [y + 2|y]', 'двочлен'); same(tiles(DONE), '[y + 2|y],y,y + 2', 'лишилось');
p = show('@plytky a-b a+b / b-a c', T); p.next();
same(p.caption(), 'a − b = −(b − a) — лишиться −1', 'протилежні'); p.next();
same(p.caption(), '[(a − b)(a + b)|c(b − a)] = −[a + b|c]', 'мінус'); same(tiles(DONE), 'a + b,c,−1,−[a + b|c]', 'плитка −1 лишилась');
same(last('@plytky 4 a-5 / a (5-a)', 3), '[4(a − 5)|a(5 − a)] = −[4|a]', 'приклад 2, с. 100');
same(last('@plytky a-b a-b / b-a b-a', 3), '[(a − b)^2|(b − a)^2] = 1', 'дві пари протилежних — плюс');
same(last('@plytky a a+1 / a', 3), '[a(a + 1)|a] = a + 1', 'знаменник зник');
same(last('@plytky a / a b', 3), '[a|ab] = [1|b]', 'чисельник зник'); same(tiles(DONE), '1,[1|b],b', 'замість нічого — 1');
same(last('@plytky 6a^3b^2 / 24a^2b^4', 3), '[6a^3b^2|24a^2b^4] = [a|4b^2]', 'можна й степенями');
same(last('@plytky a+b x / b+a y', 3), '[x(a + b)|y(b + a)] = [x|y]', 'a + b і b + a — те саме');
same(show('@plytky a b / 3 c', T).caption(), 'Спільних множників немає', 'нічого спільного');
same(last('@plytky', 3), '[6a^3b^2|24a^2b^4] = [a|4b^2]', 'без параметрів');
same(last('@plytky 3m-2 m m+2n / 2-3m m+2n m+2n', 3), '[m(3m − 2)(m + 2n)|(2 − 3m)(m + 2n)^2] = −[m|m + 2n]', '18.16, 5)');

console.log('\n• Спільний знаменник');
p = show('@plytky 3 3 a a b b b b b b | 2 3 a a a a b b b', T);
same(p.caption(), 'Два знаменники: 9a^2b^6 і 6a^4b^3', 'початок');
p.next(); same(p.caption(), 'Кожного беремо найбільше: 18a^4b^6', 'спільний'); same(tiles(DONE), '18a^4b^6,2,3,3,a,a,a,a,b,b,b,b,b,b', 'його плитки');
p.next(); same(p.caption(), 'Бракує: першому 2a^2, другому 3b^3', 'додаткові множники'); same(tiles(LACK), '2,3,a,a,b,b,b', 'яких плиток бракує');
same(last('@plytky a+6 a-6 | a a+6', 3), 'Бракує: першому a, другому a − 6', 'двочлени');
p = show('@plytky a+6 a-6 | a a+6'); p.next(); same(p.caption(), 'Кожного беремо найбільше: a(a + 6)(a − 6)', 'спільний');
same(last('@plytky a-4 | a-2', 3), 'Бракує: першому a − 2, другому a − 4', 'нічого спільного — добуток');
same(last('@plytky a | a b', 3), 'Бракує: першому b, другому нічого', 'один кратний другому');
same(show('@plytky a b | b a', T).caption(), 'Знаменники однакові: ab', 'однакові');
p = show('@plytky n-7 n+7 | 7-n', T); X.captions(p, 3);
same(p.caption(), 'Бракує: першому нічого, другому −(n + 7)', 'протилежні знаменники'); same(tiles(LACK), 'n + 7,−1', 'і −1');

console.log('\n• Чого не показуємо');
refuse('@plytky a b / ', 'обірвалася');
ok(/без пропусків/.test(error('@plytky a + b / c')), 'a + b — без пропусків');
ok(/ділити на нуль/.test(error('@plytky a / 0 b')), 'нуль у знаменнику'); ok(/рискою/.test(error('@plytky a b c')), 'немає другої частини');
ok(/або/.test(error('@plytky a / b | c')), 'дріб і знаменники разом'); ok(/цілі/.test(error('@plytky 0.5 a / b')), 'лише цілі числа');
ok(/забагато/.test(error('@plytky a a a a a a a a a a / b b b b b b b b b b c c c c c')), 'задовгий рядок');
X.done();
