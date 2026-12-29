/* Перевірка аркуша числами: що помічає і на що не нарікає дарма.

   Запуск:  node tools/sheetcheck-test.js

   Усе справжнє, крім MathJax: він тут не потрібен — малювати нічого. */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var cab = require('./cabinet'), same = cab.same, scenario = cab.scenario, raw = String.raw;

var win = { console: console, XMLSerializer: function () {} };
win.window = win;
vm.createContext(win);
function source(f) { return fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); }
['share/engine/frac.js', 'share/engine/plot.js', 'share/engine/relation.js', 'assets/js/spans.js', 'assets/js/beamer.js', 'assets/js/sheet.js', 'assets/js/sheetcheck.js']
  .forEach(function (f) { vm.runInContext(source(f), win, { filename: f }); });

function faults(text) { return win.SheetCheck.faults(win.Sheet.pages(text)); }
function said(text) { return faults(text).map(function (f) { return f.say; }); }

/* Аркуші, які Gemini зробив із ролика 29.12.26: у першому рівнянні все гаразд, у другому загублено край a = −1. */
var REAL = raw`# Параметр з модулем
Знайти $a$, при яких рівняння має 2 розв'язки.
$$ a|x+1| + (1-a)|x-1| + 2 = 0 $$
(вісь x: -1; 1 | -- +- ++)
[x \le -1] -a(x+1) - (1-a)(x-1) + 2 = 0
$$ -ax - a - x + ax + 1 - a + 2 = 0 $$
$$ -x + 3 - 2a = 0 $$
$$ x = 3 - 2a $$
$$ 3 - 2a \le -1 $$
$$ -2a \le -4 $$
! $a \ge 2$
---
[-1 < x \le 1] a(x+1) - (1-a)(x-1) + 2 = 0
$$ ax + a - x + ax + 1 - a + 2 = 0 $$
$$ (2a-1)x + 3 = 0 $$
(гілки: $2a-1=0$ // $0 \cdot x = -3$ — немає || $2a-1 \ne 0$ // $x = \frac{-3}{2a-1}$)
$$ -1 < \frac{3}{1-2a} \le 1 $$
(вісь a: \frac{1}{2}; 2 | (-\infty; -1) \cup (2; +\infty) | $\frac{3}{1-2a}$)
! $a \in (-\infty; -1) \cup (2; +\infty)$
---
[x > 1] a(x+1) + (1-a)(x-1) + 2 = 0
$$ ax + a + x - ax - 1 + a + 2 = 0 $$
$$ x + 2a + 1 = 0 $$
$$ x = -2a - 1 $$
$$ -2a - 1 > 1 $$
$$ -2a > 2 $$
! $a < -1$
(вісь a: -1; 2 | [\; 2; +\infty) | $x = 3-2a$)
(вісь a: -1; 2 | (-\infty; -1) \cup (2; +\infty) | $x = \frac{3}{1-2a}$)
(вісь a: -1; 2 | (-\infty; -1) | $x = -2a-1$)
! Відповідь: $a \in (-\infty; -1) \cup (2; +\infty)$`;
var RIGHT = REAL.replace(raw`| (-\infty; -1) \cup (2; +\infty) | $\frac`, raw`| (-\infty; -1] \cup (2; +\infty) | $\frac`)
  .replace(raw`! $a \in (-\infty; -1) \cup`, raw`! $a \in (-\infty; -1] \cup`).replace(raw`| (-\infty; -1) \cup (2; +\infty) | $x`, raw`| (-\infty; -1] \cup (2; +\infty) | $x`);

scenario('Загублений край проміжку: усі три місця, де −1 мало б увійти', function () {
  same(said(REAL), ['аркуш 2: a = −1 підходить, а в розвʼязку його немає', 'аркуш 2: a = −1 підходить, а в розвʼязку його немає', 'аркуш 3: a = −1 підходить, а в розвʼязку його немає'], 'де саме');
  var tell = faults(REAL)[0].tell;
  same([/Sheet 2/.test(tell), /a = -1/.test(tell), tell.indexOf('(−∞; −1] ∪ (2; +∞)') > 0], [true, true, true], 'моделі — ще й правильна множина: ' + tell);
  same(said(RIGHT), [], 'виправлене — без зауважень');
});

scenario('Зразок із підказки сервера сам проходить перевірку', function () {
  same(said(/=== EXAMPLE ===\n([\s\S]*?)\n=== END ===/.exec(source('server/src/latex.ts'))[1]), [], 'жодного зауваження');
});

scenario('Хибний знак у випадку: корінь не підходить', function () {
  var wrong = 'аркуш 2: корінь не задовольняє рівняння';
  same(said(RIGHT.replace('[-1 < x \\le 1] a(x+1) - (1-a)(x-1)', '[-1 < x \\le 1] -a(x+1) + (1-a)(x-1)')), [wrong], 'рядок випадку не той, далі — правильно');
  same(said(RIGHT.replace('(2a-1)x + 3', '(2a+1)x + 3')), [wrong], 'помилка посередині');
  same(said(raw`# Модуль
$$ |x - 1| = 2x $$
[x \ge 1] x - 1 = 2x
$$ x = -1 $$
---
[x < 1] 1 - x = 3x
$$ x = \frac{1}{4} $$`), [wrong], 'помилка в самому випадку — видно за умовою; корінь поза випадком не чіпаємо');
});

scenario('Закреслене — не завада', function () {
  same(said(raw`$$ \cut{ax} + 2 - \cut{ax} - x = 0 $$
$$ x = 3 $$`), ['аркуш 1: корінь не задовольняє рівняння'], 'хибний корінь після скорочення');
});

scenario('Зайве число, не той бік, штриховка й підпис', function () {
  same(said(raw`$$ x^2 - 4 \ge 0 $$
! $x \in (-\infty; -2] \cup [2; +\infty)$
$$ x^2 - 4 > 0 $$
! $x \in (-\infty; -2] \cup (2; +\infty)$
$$ -2x > 6 $$
! $x > -3$`), ['аркуш 1: x = −2 не підходить, а в розвʼязку воно є', 'аркуш 1: x = −4 підходить, а в розвʼязку його немає'], 'строгий знак; ділення на відʼємне');
  same(said(raw`(вісь a: -\frac{1}{2}; 1 | [-\frac{1}{2}; 1] | $\frac{2a+1}{1-a} \ge 0$)`), ['аркуш 1: a = 1 не підходить, а в розвʼязку воно є'], 'нуль знаменника');
  same(said(raw`(вісь a: 0 | (-\infty; +\infty) | $2a - 1 \ne 0$)`), ['аркуш 1: a = 0,5 не підходить, а в розвʼязку воно є'], 'пропущено одне число');
  same(said(raw`(вісь a: 0; 1 | (0; 1) | $a^2 - a - 1 < 0$)`), ['аркуш 1: a = 0 підходить, а в розвʼязку його немає'], 'корені не цілі');
  same(said(raw`(вісь a: \frac{1}{3} | (\frac{1}{3}; +\infty) | $3a \ge 1$)`), ['аркуш 1: a ≈ 0,3333 підходить, а в розвʼязку його немає'], 'дріб — наближено');
});

scenario('Не нарікає дарма', function () {
  [
    ['дискримінант і два випадки', raw`$$ x^2 + ax + 1 = 0 $$
$$ D = a^2 - 4 $$
$$ a^2 - 4 > 0 $$
! $a < -2$ або $a > 2$`],
    ['сторонній корінь після піднесення до квадрата', raw`$$ \sqrt{x+2} = x $$
$$ x + 2 = x^2 $$
$$ x = 2 $$
$$ x = -1 $$`],
    ['умови окремими рядками', raw`$$ x + 3 > 0 $$
$$ 5 - x \ge 0 $$
! $x \in (-3; 5]$`],
    ['разом із умовою випадку', raw`[x \ge 2] x - 2 < 3
$$ x < 5 $$
! $x \in [2; 5)$`],
    ['система', raw`$$ \begin{cases} x > 1 \\ x \le \frac{7}{2} \end{cases} $$
! $x \in (1; \frac{7}{2}]$`],
    ['сукупність', raw`$$ \left[ \begin{array}{l} a < -1 \\ a > 2 \end{array} \right. $$
! $a \in (-\infty; -1) \cup (2; +\infty)$`],
    ['«або» між рядками', raw`$$ a > 2 $$
або
$$ a < -2 $$
! $a \in (-\infty; -2) \cup (2; +\infty)$`],
    ['корінь при певному a', raw`$$ x^2 + ax + 1 = 0 $$
При $a = 2$:
$$ x = -1 $$
(гілки: $a = -2$ // $x = 1$ || $a = 3$ // $x = \frac{-3+\sqrt{5}}{2}$)`],
    ['модуль: дві гілки', raw`$$ |x| = |a| $$
(гілки: $a \ge 0$ // $x = a$ || $a < 0$ // $x = -a$)`],
    ['корінь у гілці при певному a', raw`$$ x^2 + ax + 1 = 0 $$
(гілки: $a = -2$ // $x = 1$ || $a = 2$ // $x = -1$)`],
    ['корінь лише для невідʼємних a', raw`$$ |x| = a $$
(гілки: $a \ge 0$ // $x = a$ || $a < 0$ // немає)`],
    ['x з обох боків — ще рівняння, а не корінь', raw`$$ x^2 - x - 2 = 0 $$
$$ x = x^2 - 2 $$
$$ x = 2 $$`],
    ['«або» всередині формули', raw`$$ a > 2 $$
$$ \text{або } a < -2 $$
! $a \in (-\infty; -2) \cup (2; +\infty)$`],
    ['дві задачі', raw`# Перша
$$ x^2 = 4 $$
---
# Друга
$$ x = 5 $$`],
    ['корінь через дві літери', raw`$$ x - a = b $$
$$ x = a + b $$`],
    ['заміна', raw`$$ x^4 - 5x^2 + 4 = 0 $$
$$ t = x^2 $$
$$ t^2 - 5t + 4 = 0 $$
$$ t = 1 $$
$$ t = 4 $$
$$ x = 1 $$
$$ x = -2 $$`],
    ['система рівнянь', raw`$$ x + y = 5 $$
$$ x - y = 1 $$
$$ x = 3 $$
$$ y = 2 $$`],
    ['ірраціональні межі', raw`$$ a^2 - a - 1 \le 0 $$
! $a \in [\frac{1-\sqrt{5}}{2}; \frac{1+\sqrt{5}}{2}]$`],
    ['межі далеко', raw`$$ x - 100 > 0 $$
! $x > 100$`],
    ['закреслене', raw`$$ \cut{ax} + 2 - \cut{ax} - x = 0 $$
$$ x = 2 $$`],
    ['те, чого не прочитати', raw`$$ S_{ABC} = \frac{1}{2} ab \sin C $$
$$ \angle A = 30^\circ $$
(вісь x: 0; 1 | + - +)
! $S = 6\,\text{см}^2$
! Відповідь: немає`],
    ['порожньо', '']
  ].forEach(function (c) { same(said(c[1]), [], c[0]); });
});

cab.run();
