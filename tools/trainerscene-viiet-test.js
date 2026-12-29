/* Сцена «Добуток і сума»: усі пари цілих множників p, їхні суми, пара із сумою s → корені.
   Запуск: node tools/trainerscene-viiet-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, ok = X.ok, refuse = X.refuse, p;
/** Крапка — без пропусків, знаки — самі: порівнюємо зміст, а не набір. */
function plain(s) { return String(s).replace(/(\S) · (?=[\d(−])/g, '$1·').replace(/²/g, '^2').replace(/&gt;/g, '>').replace(/&lt;/g, '<'); }
function same(got, want, m) { X.same(plain(got), plain(want), m); }
var GREEN = '#0B8A4F';
/** Написи окремо — від верху до низу, зліва направо. */
function cells(q) { return q.boxes().sort(function (a, b) { var d = (a[1] + a[3] - b[1] - b[3]) / 2; return Math.abs(d) > 6 ? d : a[0] - b[0]; }).map(function (b) { return plain(b[4]).replace(/ · /g, '·'); }).join(' | '); }
function last(q) { q.next(); q.next(); return q.caption(); }
function broken(line, want) { var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: 360, h: 420, page: true }); ok(q.error().indexOf(want) >= 0, line + ' — пояснення: ' + q.error()); }

console.log('\n• Однакові знаки');
p = show('@viiet s=5, p=4', 'Добуток і сума');
same(p.caption(), 'p = 4 > 0: знаки однакові\ns = 5 > 0: обидва додатні', 'спершу знаки');
same(cells(p), '+ і + | − і − | 1·4 | −1·(−4) | 2·2 | −2·(−2)', 'усі пари, ще без сум');
p.next(); same(p.caption(), 'шукаємо суму 5\nсеред 2 пар, а не 4', 'половину пар відкинуто');
same(cells(p), '+ і + | сума | − і − | 1·4 | 5 | −1·(−4) | 2·2 | 4 | −2·(−2)', 'суми — лише там, де шукаємо');
p.next(); same(p.caption(), 'x^2 − 5x + 4 = (x − 1)(x − 4)\nкорені 1 і 4', '39.15, 1)'); same(p.inked(GREEN), '1·4,5', 'пара — зелена');
p = show('@viiet s=-5, p=4'); same(p.caption().split('\n')[1], 's = −5 < 0: обидва відʼємні', 'сума відʼємна'); same(last(p), 'x^2 + 5x + 4 = (x + 4)(x + 1)\nкорені −4 і −1', '39.15, 2)');
p = show('@viiet s=6, p=9'); same(last(p), 'x^2 − 6x + 9 = (x − 3)^2\nкорінь 3', 'один корінь');
p = show('@viiet s=9, p=20'); same(last(p).split('\n')[1], 'корені 4 і 5', '39.15, 3)');

console.log('\n• Різні знаки');
p = show('@viiet s=-2, p=-8'); same(p.caption(), 'p = −8 < 0: знаки різні\ns < 0: більший за модулем відʼємний', 'який знак у більшого');
same(cells(p), 'сума > 0 | сума < 0 | −1·8 | −8·1 | −2·4 | −4·2', 'пари — дзеркальні');
same(last(p), 'x^2 + 2x − 8 = (x + 4)(x − 2)\nкорені −4 і 2', '39.15, 4)'); same(cells(p), 'сума > 0 | сума < 0 | −1·8 | −8·1 | −7 | −2·4 | −4·2 | −2', 'суми −7 і −2');
p = show('@viiet s=14, p=-32'); same(last(p), 'x^2 − 14x − 32 = (x + 2)(x − 16)\nкорені −2 і 16', 'сума 14');
same(cells(p), 'сума > 0 | сума < 0 | −1·32 | 31 | −32·1 | −2·16 | 14 | −16·2 | −4·8 | 4 | −8·4', 'три пари з шести');
p = show('@viiet s=0, p=-9'); same(p.caption().split('\n')[1], 's = 0: числа протилежні', 's = 0'); same(last(p), 'x^2 − 9 = (x + 3)(x − 3)\nкорені −3 і 3', 'неповне рівняння');
p = show('@viiet s=1, p=-2'); same(last(p), 'x^2 − x − 2 = (x + 1)(x − 2)\nкорені −1 і 2', '39.16, 4): −x, а не −1x');

console.log('\n• Пари немає');
p = show('@viiet s=3, p=5'); same(last(p), 'суми 3 немає\nцілих коренів немає', '1·5 дає лише 6'); same(p.inked(GREEN), '', 'зеленого немає');
p = show('@viiet s=0, p=4'); same(p.caption().split('\n')[1], 's = 0: однакові знаки такого не дадуть', 's = 0, p > 0'); same(last(p), 'суми 0 немає\nцілих коренів немає', 'x² + 4');

console.log('\n• Усі можливі суми');
p = show('@viiet p=-12'); same(p.caption(), 'p = −12 < 0: знаки різні\nцілі корені — лише для цих 6 сум', '39.31'); same(p.step(), '', 'без кроків');
same(cells(p), 'сума > 0 | сума < 0 | −1·12 | 11 | −12·1 | −11 | −2·6 | 4 | −6·2 | −4 | −3·4 | 1 | −4·3 | −1', 'усі суми');
p = show('@viiet p=-4'); same(p.caption().split('\n')[1], 'цілі корені — лише для цих 3 сум', '−2·2 — сама собі дзеркало'); same(cells(p), 'сума > 0 | сума < 0 | −1·4 | 3 | −4·1 | −3 | −2·2 | 0', 'сума 0 — раз');
p = show('@viiet p=6'); same(cells(p), '+ і + | сума | − і − | сума | 1·6 | 7 | −1·(−6) | −7 | 2·3 | 5 | −2·(−3) | −5', 'p > 0');

console.log('\n• Великі числа й помилки');
[60, -60, 48, -36].forEach(function (v) {
  var line = '@viiet p=' + v; show(line);
  [[340, 300], [360, 420]].forEach(function (z) { var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: z[0], h: z[1], page: true }); same(q.gone().join(), '', line + ', ' + z.join('×') + ' — усе влізло'); });
});
p = show('@viiet s=17, p=60'); same(last(p).split('\n')[1], 'корені 5 і 12', '60 = 5·12'); same(p.gone().join(), '', 'влізло');
p = X.H.page(X.T.sceneFor('@viiet s=17, p=60', X.lib).code, { w: 340, h: 300, page: true }); last(p); same(p.gone().join(), '', 'і на телефоні з кроками');
/* цілі корені є рівно тоді, коли D — точний квадрат */
var off = [];
[-24, -7, 12, 36].forEach(function (c) { for (var b = -40; b <= 40; b++) {
  var q = X.H.page(X.T.sceneFor('@viiet s=' + b + ', p=' + c, X.lib).code, { w: 360, h: 420, page: true, frames: 30 }), D = b * b - 4 * c, r = Math.sqrt(D), want = D >= 0 && r % 1 === 0;
  q.next(30); q.next(30); if (/^корен|^корін/.test(q.caption().split('\n')[1]) !== want || (want && r && plain(q.caption()).split('корені ')[1] !== ((b - r) / 2 + ' і ' + (b + r) / 2).replace(/-/g, '−'))) off.push(b + ';' + c);
} });
same(off.join(), '', 'пара є рівно тоді, коли D — точний квадрат, і корені ті самі');
show('@viiet', 'Добуток і сума');
broken('@viiet s=5, p=0', '0 і 5'); broken('@viiet s=5', 'p'); broken('@viiet s=1,5, p=2', 'цілі'); broken('@viiet p=5040', 'забагато'); refuse('@viiet щось', 'числа з назвами');
X.done();
