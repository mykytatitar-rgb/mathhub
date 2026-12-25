/* Тренажер, «Що показати?»: рядок, як у зошиті, → сцена → те, що побачить людина.

   Запуск:  node tools/trainerscene-test.js

   Справжні сцени (tools/trainer/scenes і assets/js/trainer-scenes.js) на справжній
   сторінці сцени без браузера (page із tools/scene-test.js). Кожен рядок відкривається
   в трьох вікнах — найвужчому, звичайному й широкому, — проходить усі кроки, і щоразу
   перевіряється: помилок немає, написи не налазять один на одного й не обрізані.
   Числа, з якими звіряємо, пораховано руками. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var H = require('./scene-test.js');
var DIR = path.join(__dirname, '..');

var ctx = { Math: Math, console: console };
ctx.window = ctx;
vm.createContext(ctx);
['share/engine/frac.js', 'share/engine/plot.js', 'share/engine/relation.js', 'share/engine/constructions.js', 'assets/js/figures.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f });
});
var T = ctx.Trainer;

// так само збирає scenes.json tools/trainer_build.js
var SCENES = path.join(__dirname, 'trainer', 'scenes'), lib = {};
fs.readdirSync(SCENES).forEach(function (f) {
  var code = fs.readFileSync(path.join(SCENES, f), 'utf8');
  lib[f.replace('.js', '')] = { t: (/^\/\/\s*(.+)/.exec(code) || [])[1], code: code };
});

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ': ' + got + (got === want ? '' : ' — а мало бути ' + want)); }

var SIZES = [[340, 300], [360, 420], [1000, 460]];

/** Що негаразд на екрані: помилка, напис на написі, напис за краєм. */
function wrong(p, z) {
  var B = p.boxes(), out = B.filter(function (b) { return b[0] < -1 || b[1] < -1 || b[2] > z[0] + 1 || b[3] > z[1] + 1; });
  return (p.error() ? ['помилка: ' + p.error()] : []).concat(H.clashes(B), out.map(function (b) { return 'за краєм: ' + b[4]; }));
}
/** Пройти всі кроки сцени; що негаразд — [«340×300, крок 2: …»]. */
function walk(code, z) {
  var p = H.page(code, { w: z[0], h: z[1], page: true }), bad = [], m;
  do {
    wrong(p, z).forEach(function (s) { bad.push(z.join('×') + ', ' + (p.step() || 'сцена') + ': ' + s); });
    m = /^Крок (\d+) з (\d+)/.exec(p.step());
    if (m && m[1] !== m[2]) p.next(); else m = null;
  } while (m);
  return bad;
}
/** Сцена рядка line у трьох вікнах — чиста; повертає звичайне вікно на початку. */
function show(line, title) {
  var R = T.sceneFor(line, lib);
  if (!R.code) { ok(false, line + ': не показано — ' + R.say); return H.page('S.build(function () {});'); }
  var bad = SIZES.reduce(function (all, z) { return all.concat(walk(R.code, z)); }, []);
  ok(!bad.length && (!title || R.t === title), line + ' → «' + R.t + '»' + (title && R.t !== title ? ' — а мало бути «' + title + '»' : '') + (bad.length ? ': ' + bad.join('; ') : ''));
  return H.page(R.code, { w: 360, h: 420, page: true });
}
/** Рядок, якого не показуємо: пояснення людською мовою, без падіння. */
function refuse(line, want) {
  var R = T.sceneFor(line, lib);
  ok(!R.code && R.ask === 1 && R.say.indexOf(want) >= 0, 'не показуємо «' + line + '»: ' + (R.say || R.code));
}
function captions(p, n) { var out = [p.caption()]; for (var i = 1; i < n; i++) { p.next(); out.push(p.caption()); } return out; }

/* ============================================================
   Готові сцени
   ============================================================ */
var p, c;

console.log('\n• Терези');
c = captions(show('@terezy', 'Рівняння — це терези'), 5);
same(c[1] + ' | ' + c[2], 'Зняли з обох шальок по x — рівновага лишилась | Зняли з обох шальок по 2 — рівновага лишилась', 'з обох шальок — однакове');
same(c[4], 'Перевірка: у коробці 3, тож ліворуч 3·3 + 2 = 11 і праворуч 3 + 8 = 11', 'корінь 3 перевірено');
p = show('@terezy a=2, b=7, c=5, d=1');                    // 2x + 7 = 5x + 1 → 6 = 3x
p.next(); p.next(); p.next();
same(p.step(), 'Крок 4 з 5 · 2 = x', 'коробок більше праворуч — корінь теж праворуч');
refuse('@terezy a=2, b=0, c=0, d=3', 'натуральн');            // x = 1,5: пів гирі не буває
refuse('@terezy a=2, b=1, c=2, d=5', 'натуральн');            // 2x + 1 = 2x + 5
refuse('@terezy a=-1, b=2', 'натуральн');

console.log('\n• ax = b');
p = show('@axb', 'Скільки коренів у ax = b');
same(p.caption(), '2x = 3: один корінь x = [b|a] = [3|2]', 'корінь — дробом із рискою');
p.drag(0, 0);
same(p.caption(), '0·x = 3: коренів немає — нуль, помножений на що завгодно, не дасть 3. Прямі паралельні', 'a = 0');
p.drag(1, 0);
same(p.caption(), '0·x = 0: корінь — будь-яке число. Прямі збіглися', 'a = 0 і b = 0');
same(show('@axb a=-6, b=4').caption(), '−6x = 4: один корінь x = [b|a] = −[2|3]', 'числа поза звичним повзунком');

console.log('\n• Модуль — відстань');
[['c=1, r=5', '|x − 1| = 5: від x до 1 — рівно 5\nx = 1 − 5 = −4 або x = 1 + 5 = 6'], ['c=0, r=3', '|x| = 3: від x до 0 — рівно 3\nx = −3 або x = 3'],
  ['c=0, r=4/3', '|x| = [4|3]: від x до 0 — рівно [4|3]\nx = −[4|3] або x = [4|3]'], ['c=1/3, r=2/3', '|x − [1|3]| = [2|3]: від x до [1|3] — рівно [2|3]\nx = [1|3] − [2|3] = −[1|3] або x = [1|3] + [2|3] = 1'],
  ['c=-2, r=0', '|x + 2| = 0: відстань нульова, тож корінь один — x = −2'], ['c=1, r=-5', '|x − 1| = −5: відстань не буває відʼємною, коренів немає']].forEach(function (t) {
  same(show('@modul ' + t[0], 'Модуль — це відстань').caption(), t[1], t[0]);
});
p = show('@modul c=1, r=5');
p.drag(1, -1);
ok(/коренів немає/.test(p.caption()), 'повзунок доводить r до відʼємного: ' + p.caption());

console.log('\n• Остання цифра');
// 3, 9, 7, 1; 4, 6; 6ⁿ·3 — завжди 8; 27·7, 81·49… — завжди 9
[['3^n', 'Остання цифра повторюється через кожні 4: 7 = 4·1 + 3, тож як при n = 3', '3⁷ · …7'], ['4^n', 'Остання цифра повторюється через кожні 2: 4 = 2·1 + 2, тож як при n = 2', '4⁴ · …6'],
  ['9^n', 'Остання цифра повторюється через кожні 2: 4 = 2·1 + 2, тож як при n = 2', '9⁴ · …1'], ['7^n', 'Остання цифра повторюється через кожні 4: 7 = 4·1 + 3, тож як при n = 3', '7⁷ · …3'],
  ['2^n*3^(n+1)', 'Остання цифра завжди та сама — 8', '…8'], ['3^(n+2)*7^n', 'Остання цифра завжди та сама — 9', '…9'], ['n^2', 'Остання цифра повторюється через кожні 10: 13 = 10·1 + 3, тож як при n = 3', '13² · …9']].forEach(function (t) {
  p = show('@kolo ' + t[0], 'Остання цифра ходить по колу');
  ok(p.caption() === t[1] && p.labels().slice(-t[2].length) === t[2], t[0] + ': ' + p.caption() + ' | ' + p.labels());
});
p = show('@kolo 7^(7^n)');                                  // 7ⁿ від ділення на 4 дає остачу 3 чи 1, тож остання цифра — 3 або 7
same(p.caption() + ' | ' + p.labels(), 'Остання цифра повторюється через кожні 2: 4 = 2·1 + 2, тож як при n = 2 | 3 · 1, 3, 5… · 7 · 2, 4, 6… · 7²⁴⁰¹ · …7', 'показник із сотень цифр');
refuse('@kolo 3^(n+k)', 'однією літерою');
refuse('@kolo n/2', 'остання цифра');
refuse('@modul 1, 5', 'з назвами');
refuse('@axb a=k, b=2', '«k»');

console.log('\n• Площі й обʼєми');
c = captions(show('@kvadrat', 'Квадрат суми — це площа'), 2);
same(c.join(' | '), 'Квадрат зі стороною a + b: площа (3 + 2)² = 25 | (a + b)^2 = a^2 + 2ab + b^2\n25 = 9 + 12 + 4', '(3 + 2)²');
c = captions(show('@kvadrat3', 'Квадрат суми трьох доданків'), 4);
same(c[3], '(a + b + c)^2 = a^2 + b^2 + c^2 + 2ab + 2ac + 2bc\n36 = 9 + 4 + 1 + 12 + 6 + 4', '(3 + 2 + 1)²');
p = show('@kub', 'Куб суми — вісім частин');
p.next(); p.next();
same(p.caption(), '(a + b)^3 = a^3 + 3a^2b + 3ab^2 + b^3\n125 = 27 + 54 + 36 + 8', '(3 + 2)³');
p.drag(1, 1);
ok(/64 = 27 \+ 27 \+ 9 \+ 1$/.test(p.caption()), '(3 + 1)³: ' + p.caption());
c = captions(show('@riznytsia', 'Різниця квадратів — прямокутник'), 4);
same(c[1] + ' | ' + c[3], 'Вирізали b^2: лишилось a^2 − b^2 = 21 | a^2 − b^2 = (a − b)(a + b)\n21 = 3·7', '5² − 2²');

console.log('\n• Повний квадрат');
[['@povnyi', 'x² − 10x + 27 = (x − 5)^2 + 2', 'найменше значення — 2, коли x = 5'], ['@povnyi p=6, q=11', 'x² + 6x + 11 = (x + 3)^2 + 2', 'найменше значення — 2, коли x = −3'],
  ['@povnyi p=-3, q=1', 'x² − 3x + 1 = (x − 1,5)^2 − 1,25', 'найменше значення — −1,25, коли x = 1,5'], ['@povnyi p=4, q=4', 'x² + 4x + 4 = (x + 2)^2', 'найменше значення — 0, коли x = −2']].forEach(function (t) {
  c = captions(show(t[0], 'Виділяємо повний квадрат'), 5);
  ok(c[3] === t[1] && c[4].indexOf(t[2]) > 0, t[0] + ': ' + c[3] + ' | ' + c[4]);
});
ok(/забрали двічі — за нами борг 25/.test(captions(show('@povnyi'), 3)[2]), 'відʼємне p показано чесно: смужки забираємо');

console.log('\n• Умова й вираз');
/* (a + b)² = 31 + 18; 25 − 6; 37 − 12; a² = b² + 2; (x² + y²)(2x² + y²) + y²; куб суми x² + y²; x³ = y² + 2; (x + y)³ = 9 + 18 */
[['a^2+b^2=31; ab=9 | a+b', 'У цих точках a + b дорівнює −7 або 7'], ['a+b=5; ab=3 | a^2+b^2', 'У кожній точці a² + b² = 19'], ['a^2+b^2=37; ab=6 | a-b', 'У цих точках a − b дорівнює −5 або 5'],
  ['a^2-b^2=2 | a^6-a^4b^2-2b^4-8b^2', 'a⁶ − a⁴b² − 2b⁴ − 8b² = 8 — і в будь-якій іншій на лінії теж'], ['x^2+y^2=1 | 2x^4+3x^2y^2+y^4+y^2', '= 2 — і в будь-якій іншій на лінії теж'],
  ['x^2+y^2=1 | x^6+3x^2y^2+y^6', '= 1 — і в будь-якій іншій на лінії теж'], ['x^3-y^2=2 | x^9-6x^3y^2-y^6', '= 8 — і в будь-якій іншій на лінії теж'], ['x^3+y^3=9; x^2y+xy^2=6 | x+y', 'У кожній точці x + y = 3'],
  ['x+y=4 | xy', 'в інших — інакше'], ['x^2+y^2=1; x+y=3 | xy', 'Лінії не перетинаються']].forEach(function (t) {
  p = show('@umova ' + t[0], 'Умова — це лінія, вираз на ній — число');
  if (p.step()) { p.next(); p.next(); }
  ok(p.caption().indexOf(t[1]) >= 0, t[0] + ': ' + p.caption());
});
refuse('@umova a+b+c=5 | ab', 'двома літерами');
refuse('@umova a+b>5 | ab', 'рівностями');
refuse('@umova a+b=5', 'після риски');
refuse('@umova a+*b=5 | ab', 'Не розібрав');

console.log('\n• Пробуємо малі числа');
p = show('@sproby n(n+1)(n+2)(n+3)+1', 'Пробуємо малі числа');         // 25, 121, 361, 841, 1681, 3025
ok(/^Щоразу точний квадрат: \(n² \+ 3n \+ 1\)\^2$/.test(p.caption()), 'що спільного: ' + p.caption());
refuse('@sproby n+k', 'однією літерою');

console.log('\n• Назва сцени');
same(T.sceneFor('terezy', lib).t + ' | ' + T.sceneFor('Терези', lib).t + ' | ' + T.sceneFor('  @ terezy ', lib).t, 'Рівняння — це терези | Рівняння — це терези | Рівняння — це терези', 'і без «@», і українською');
refuse('@nema', 'nema');

/* ============================================================
   Формули, фігури, тіла — рушієм дошки: рядок → що креслити
   ============================================================ */
function draws(line) { var R = T.sceneFor(line, lib); return R.say || JSON.stringify(R.draw || R.t); }
function rows(line, vals) { var R = T.sceneFor(line, lib); return R.say || T.rowsAt(R.draw.rows, vals || {}).join(' | '); }

console.log('\n• Графіки, рівняння, нерівності');
same(rows('y = x^2 - 4x + 3'), 'x² − 4x + 3', 'приклад із самого поля');
same(rows('f(x) = 1/x') + ' ; ' + rows('2√x'), '1/x ; 2√x', 'функція з назвою і зовсім без неї');
same(draws('|x - 1| = 5'), '{"rows":["|x − 1|","5"],"fit":["|x − 1| = 5"],"vars":[]}', 'рівняння з x — дві сторони двома графіками, а вікно — під корені');
same(rows('x^2 = 0'), 'x²', 'пряма y = 0 — це вісь, малювати її ще раз не треба');
same(rows('x^2 - 4x + 3 > 0') + ' ; ' + rows('1 < x ≤ 3'), 'x² − 4x + 3 | x² − 4x + 3 > 0 ; 1 < x ≤ 3', 'нерівність — графік і смуги, де вона виконується');
same(rows('x^2 + y^2 = 25; x + y = 5; x + y = 5'), 'x² + y² = 25 | x + y = 5', 'система через «;», однаковий рядок — раз');
same(draws('n(n+1)'), '{"rows":["x(x + 1)"],"fit":[],"vars":[]}', 'одна літера, і це не x, — вона й іде віссю');

console.log('\n• Літери-повзунки');
same(draws('y = ax^2 + bx + c'), '{"rows":["ax² + bx + c"],"fit":[],"vars":["a","b","c"]}', 'a, b, c — повзунки');
same([rows('y = ax^2 + bx + c', { a: -1, b: 0, c: 2.5 }), rows('y = ax^2 + bx + c', { a: 1, b: -3, c: 0 }), rows('y = kx', { k: 0.5 }), rows('y = kx', { k: 0 })].join(' | '),
  '−x² + 2,5 | x² − 3x | 0,5x | 0', 'число стає на місце літери без «1·», «+ 0» і «+ −3»');
same(rows('x^2 = a', { a: 4 }), 'x² | 4', 'параметр у рівнянні — рухома пряма');

console.log('\n• Фігури, тіла, коло');
same(['трикутник 3 4 5', 'тригонометричне коло', 'Конус', 'трикутна піраміда', 'правильна шестикутна призма', 'зрізана піраміда'].map(draws).join(' '),
  '{"figure":"трикутник 3 4 5"} {"trig":1} {"solid":"cone"} {"solid":"pyr3"} {"solid":"prism6"} {"solid":"frust4"}', 'за назвою');
same(draws('куб'), '{"solid":"cube"}', 'куб — тіло');
ok(T.sceneFor('@kub', lib).code, '«@kub» — готова сцена про куб суми, як і була');
refuse('щось дивне', 'Не знаю, як показати');
refuse('x^2 +', 'обірвалася');
refuse('2 = 2', 'немає літери');
refuse('   ', 'Напишіть, що показати');

console.log('\n• Функція зі шматків');
function shape(line) { var P = T.pieces(line); return !P ? 'ні' : P.err || P.dots.map(function (d) { return '(' + d.x + '; ' + d.y + (d.o ? ') порожня' : ')'); }).join(' '); }
same(shape('4x-2: x<=2; 3: x>2'), '(2; 6) (2; 3) порожня', 'стрибок: де графік є — повна, де немає — порожня');
same(shape('x-3: x>=0; -2x-3: x<0'), '', 'шматки зійшлись — кружечків немає');
same(shape('-1: x≠−1; 1: x=-1'), '(-1; -1) порожня (-1; 1)', 'дірка й точка');
same(shape('x-3, якщо x>=0; 5, якщо x<0'), '(0; -3) (0; 5) порожня', '«якщо» — те саме, що двокрапка');
same(shape('x: -3<=x<=1; 2x-1: 1<x<2; x^2-2: 2<=x<=3'), '(-3; -3) (2; 3) порожня (2; 2) (3; 7)', 'краї — повні, у точці 1 графік суцільний');
c = T.pieces('-1: парні; 1: непарні');
same([1, 2, 7, 8, 2.5].map(function (x) { return c.list.map(function (q) { return c.holds(q, x) ? 1 : 0; }).join(''); }).join(' '), '01 10 01 10 00', 'котрий шматок діє — за парністю');
same(shape('2-x: 1..4'), '(1; 1) (2; 0) (3; -1) (4; -2)', 'лише кілька чисел — окремі точки');
same(T.pieces('-1: парні; 1: непарні').dots.slice(0, 2).map(function (d) { return d.x + ':' + d.y; }).join(' '), '2:-1 4:-1', 'парні');
same(T.pieces('1: цілі; -1: нецілі').dots.filter(function (d) { return d.x === 3; }).map(function (d) { return d.y + (d.o ? ' порожня' : ''); }).join(', '), '1, -1 порожня', 'цілі й нецілі');
same(shape('y = x^2') + ' ' + shape('x^2 + y^2 = 25; x + y = 5') + ' ' + shape('|x-1| = 5'), 'ні ні ні', 'звичайні рядки — не шматки');
ok(/двокрапка/.test(shape('x^2: x>0; 5')) && /лише x/.test(shape('ax: x>0; 5: x<0')), 'чого бракує — сказано');
p = show('@shmatky -2x+3: x<=-2; x^2: -2<x<4; 8: x>=4 | -5..7, -2..17', 'Функція зі шматків');
show('y = 1: цілі; -1: нецілі');
show('2-x: 1..9 | -1..10, -8..3');
refuse('x^2: x>0; 5', 'двокрапка');

console.log('\n• Функції й графіки (8 клас, тема 2)');
same(['@vertykal v=2', '@vertykal v=4', '@vertykal'].map(function (l) { return T.sceneFor(l, lib).t; }).join(' | '), 'Лінія б: перевірка прямою | Лінія г: перевірка прямою | Графік функції: перевірка прямою', 'та сама сцена про іншу лінію — з іншою назвою');
['@pravylo', '@vertykal v=1', '@vertykal v=2', '@vertykal v=3', '@vertykal v=4', '@tsila', '@pryama', '@pryama k=-6, b=8', '@pryama k=0, b=-5', '@pryama k=1.5, b=-3', '@zsuv a=5', '@zsuv b=-3', '@zsuv k=2', '@zsuv m=1/2',
  '@chytaty', '@avtobus', '@korobka', '@smuzhka', '@osi v=1', '@osi v=2'].forEach(function (l) { show(l); });

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
