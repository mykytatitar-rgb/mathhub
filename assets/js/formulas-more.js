/* База формул: те, чого бракувало (31.12.26 — «храмає по наповненості»): подільність, рівносильні переходи,
   комплексні числа, чудові точки трикутника, координати в просторі — і доповнення до наявних розділів.

   Поля — як у formulas-algebra.js. Рядки — String.raw, тож риска в TeX одна. Переклад — formulas-en-more.js. */

(function () {
  'use strict';

  var D = window.FORMULAS, R = String.raw, cur = null;
  function sec(id, dom, title, map, note) { D.sections.push({ id: id, dom: dom, title: title, map: map, note: note }); cur = id; }
  /** Доповнення до розділу, який уже є. */
  function to(id) { cur = id; }
  function f(id, t, formula, o) { o.id = id; o.t = t; o.f = formula; o.sec = cur; D.items.push(o); }

  /* ================================================================ Рівносильні переходи */
  sec('eqs', 'alg', 'Рівняння й нерівності: переходи', 'alg.modeq', 'Кожен рядок — рівносильний перехід: ліворуч і праворуч ті самі розвʼязки. Сторонні корені після такого переходу не зʼявляються.');

  f('eqs-prod', 'Добуток дорівнює нулю', R`f \cdot g = 0 \iff \left[\begin{array}{l} f = 0 \\ g = 0 \end{array}\right.`, {
    en: 'Zero product', map: 'alg.factoring', w: 'На спільній області визначення $f$ і $g$.', ex: R`$x(x - 3) = 0 \iff x = 0$ або $x = 3$`,
    p: ['Якщо один із множників нульовий, то й добуток нульовий.', R`Навпаки: нехай $f \cdot g = 0$, а $f \ne 0$. Ділимо на $f$ — маємо $g = 0$.`],
    err: R`У $\sqrt{x - 2} \cdot (x - 1) = 0$ число $1$ не корінь: там $\sqrt{x - 2}$ не існує.`
  });
  f('eqs-frac', 'Дріб дорівнює нулю', R`\frac{f}{g} = 0 \iff \begin{cases} f = 0 \\ g \ne 0 \end{cases}`, {
    en: 'Zero fraction', map: 'alg.ratequations', ex: R`$\frac{x^2 - 4}{x - 2} = 0 \iff x = -2$`,
    p: [R`Дріб існує лише при $g \ne 0$.`, R`Множимо рівність $\frac{f}{g} = 0$ на $g \ne 0$ — маємо $f = 0$; ділимо назад — той самий дріб.`]
  });
  f('eqs-int', 'Знак дробу — це знак добутку', R`\frac{f}{g} \le 0 \iff \begin{cases} f \cdot g \le 0 \\ g \ne 0 \end{cases}`, {
    en: 'Sign of a fraction', map: 'alg.quadineq', w: 'Так само для $<$, $>$ і $\\ge$. Далі — метод інтервалів.', ex: R`$\frac{x - 1}{x + 2} \le 0 \iff x \in (-2; 1]$`,
    p: [R`При $g \ne 0$ число $g^2$ додатне.`, R`Множимо нерівність на $g^2$: знак не змінюється, а $\frac{f}{g} \cdot g^2 = f \cdot g$.`],
    err: 'Множити нерівність на сам знаменник не можна: він буває відʼємним, і тоді знак змінюється.'
  });
  f('eqs-abs', 'Модуль дорівнює виразу', R`|f| = g \iff \begin{cases} g \ge 0 \\ f = \pm g \end{cases}`, {
    en: 'Modulus equation', uses: ['abs-def'], ex: R`$|x| = 2x - 3$: при $x \ge \frac{3}{2}$ підходить лише $x = 3$`,
    p: [R`Модуль невідʼємний, тож $g \ge 0$.`, R`За означенням $|f|$ — це $f$ або $-f$. Отже, $f = g$ або $f = -g$.`, R`Навпаки: якщо $f = \pm g$ і $g \ge 0$, то $|f| = |g| = g$.`]
  });
  f('eqs-absabs', 'Порівняння двох модулів', R`|f| < |g| \iff (f - g)(f + g) < 0`, {
    en: 'Comparing two moduli', uses: ['abs-def', 'fsm-diffsq'], w: R`Так само для інших знаків: $|f| = |g| \iff f = \pm g$.`, ex: R`$|x - 1| < |x + 3| \iff -4(2x + 2) < 0 \iff x > -1$`,
    p: ['Обидві частини невідʼємні, тож підносимо до квадрата — знак нерівності той самий.', R`$|f|^2 = f^2$, отже, $f^2 < g^2$.`, R`Переносимо й розкладаємо: $f^2 - g^2 = (f - g)(f + g) < 0$.`]
  });
  f('eqs-root', 'Корінь дорівнює виразу', R`\sqrt{f} = g \iff \begin{cases} f = g^2 \\ g \ge 0 \end{cases}`, {
    en: 'Radical equation', map: 'an.irrational', uses: ['root-def'], ex: R`$\sqrt{x + 2} = x$: з $x^2 - x - 2 = 0$ лишається $x = 2$`,
    p: [R`За означенням $\sqrt{f}$ — це невідʼємне число, квадрат якого дорівнює $f$. Саме це й записано праворуч.`, R`Умова $f \ge 0$ окремо не потрібна: $f = g^2 \ge 0$.`],
    err: R`Без умови $g \ge 0$ зʼявляється сторонній корінь: у прикладі це $x = -1$.`
  });
  f('eqs-root2', 'Два корені', R`\sqrt{f} = \sqrt{g} \iff \begin{cases} f = g \\ g \ge 0 \end{cases}`, {
    en: 'Equality of radicals', map: 'an.irrational', uses: ['root-def'], w: R`Перевіряти досить один із виразів — той, що простіший.`, ex: R`$\sqrt{x^2 - 3} = \sqrt{2x} \iff x = 3$`,
    p: ['Квадрати рівних чисел рівні: $f = g$.', R`Корінь існує лише з невідʼємного; якщо $g \ge 0$, то й $f = g \ge 0$.`]
  });
  f('eqs-rootlt', 'Корінь менший за вираз', R`\sqrt{f} < g \iff \begin{cases} f \ge 0 \\ g > 0 \\ f < g^2 \end{cases}`, {
    en: 'Radical less than expression', map: 'an.irrational', uses: ['root-def'], ex: R`$\sqrt{x} < x - 2 \iff x > 4$`,
    p: [R`Корінь існує при $f \ge 0$.`, R`Він невідʼємний, тож $g$ має бути додатним.`, 'Тепер обидві частини невідʼємні — підносимо до квадрата, знак той самий.']
  });
  f('eqs-rootgt', 'Корінь більший за вираз', R`\sqrt{f} > g \iff \left[\begin{array}{l} f \ge 0, \; g < 0 \\ f > g^2, \; g \ge 0 \end{array}\right.`, {
    en: 'Radical greater than expression', map: 'an.irrational', uses: ['root-def'], ex: R`$\sqrt{x + 2} > x \iff x \in [-2; 2)$`,
    p: [R`Якщо $g < 0$, то невідʼємний корінь більший за нього завжди — аби лише існував: $f \ge 0$.`, R`Якщо $g \ge 0$, підносимо до квадрата: $f > g^2$. Тоді $f \ge 0$ виконується саме.`],
    err: 'Забути перший випадок — утратити половину відповіді.'
  });
  f('eqs-exp', 'Показникові: порівняти показники', R`a^f > a^g \iff \begin{cases} f > g, & a > 1 \\ f < g, & 0 < a < 1 \end{cases}`, {
    en: 'Exponential inequality', map: 'an.expfn', w: R`Для рівняння — завжди $f = g$ (при $a > 0$, $a \ne 1$).`, ex: R`$\left(\frac{1}{2}\right)^x > \frac{1}{8} \iff x < 3$`,
    p: [R`Функція $y = a^t$ при $a > 1$ зростає: більшому показнику відповідає більше значення, і навпаки.`, R`При $0 < a < 1$ вона спадає, тож знак змінюється.`, 'Кожного свого значення вона набуває один раз — звідси рівність показників.'],
    err: 'Основа менша від одиниці — знак нерівності змінюється.'
  });
  f('eqs-log', 'Логарифмічне рівняння', R`\log_a f = \log_a g \iff \begin{cases} f = g \\ g > 0 \end{cases}`, {
    en: 'Logarithmic equation', map: 'an.logfn', uses: ['log-def'], w: R`$a > 0$, $a \ne 1$.`, ex: R`$\log_2(x^2 - 3) = \log_2(2x) \iff x = 3$`,
    p: [R`Логарифм існує лише від додатного числа, тож $g > 0$.`, R`$f = a^{\log_a f} = a^{\log_a g} = g$. Тоді й $f > 0$.`]
  });
  f('eqs-logineq', 'Логарифмічна нерівність', R`\log_a f > \log_a g \iff \begin{cases} f > g > 0, & a > 1 \\ 0 < f < g, & 0 < a < 1 \end{cases}`, {
    en: 'Logarithmic inequality', map: 'an.logfn', uses: ['log-mono'], ex: R`$\log_{0{,}5} x > 2 \iff 0 < x < \frac{1}{4}$`,
    p: [R`При $a > 1$ логарифм зростає: більший логарифм — у більшого числа. Менше з чисел, $g$, має бути додатним.`, R`При $0 < a < 1$ він спадає: знак змінюється, а меншим тепер є $f$ — додатним має бути воно.`],
    err: 'Найчастіше забувають, що число під логарифмом додатне.'
  });

  /* ================================================================ Подільність */
  sec('num', 'alg', 'Подільність', 'arith.divisibility', 'Літери тут — натуральні числа, $p$ — просте.');

  f('num-digits', 'Ознаки подільності на 3 і на 9', R`N - S(N) \; \text{ділиться на } 9`, {
    en: 'Divisibility by 3 and 9', w: R`$S(N)$ — сума цифр. Отже, $N$ і $S(N)$ дають ту саму остачу при діленні на $9$ і на $3$.`, ex: R`$S(5\,274) = 18$, тож $5\,274$ ділиться на $9$`,
    p: [R`Запишемо число за цифрами: $N = a_0 + 10a_1 + 100a_2 + \ldots$`, R`Віднімемо суму цифр: $N - S(N) = 9a_1 + 99a_2 + 999a_3 + \ldots$`, R`Кожен доданок ділиться на $9$, а отже, і на $3$.`]
  });
  f('num-euclid', 'Алгоритм Евкліда', R`\text{НСД}(a; b) = \text{НСД}(b; r), \quad a = bq + r`, {
    en: 'Euclidean algorithm', map: 'arith.gcd', ex: R`$\text{НСД}(84; 36) = \text{НСД}(36; 12) = 12$`,
    p: [R`Нехай $d$ ділить $a$ і $b$. Тоді $d$ ділить і $r = a - bq$.`, R`Нехай $d$ ділить $b$ і $r$. Тоді $d$ ділить і $a = bq + r$.`, 'Спільні дільники в обох пар ті самі, тож і найбільший — той самий.']
  });
  f('num-gcdlcm', 'НСД і НСК', R`\text{НСД}(a; b) \cdot \text{НСК}(a; b) = a \cdot b`, {
    en: 'GCD and LCM', map: 'arith.gcd', ex: R`$a = 12$, $b = 18$: $6 \cdot 36 = 216 = 12 \cdot 18$`,
    p: [R`Нехай просте $p$ входить в $a$ з показником $\alpha$, а в $b$ — з показником $\beta$.`, R`У НСД воно входить із меншим показником, у НСК — із більшим.`, R`Менший плюс більший — це $\alpha + \beta$, стільки ж, як у добутку $ab$. І так для кожного простого.`],
    err: 'Для трьох чисел ця рівність уже хибна.'
  });
  f('num-divs', 'Кількість дільників', R`\tau(n) = (\alpha_1 + 1)(\alpha_2 + 1) \ldots (\alpha_k + 1)`, {
    en: 'Number of divisors', uses: ['comb-rule'], w: R`$n = p_1^{\alpha_1} p_2^{\alpha_2} \ldots p_k^{\alpha_k}$ — розклад на прості.`, ex: R`$72 = 2^3 \cdot 3^2$, дільників $4 \cdot 3 = 12$`,
    p: [R`Дільник має вигляд $p_1^{\beta_1} \ldots p_k^{\beta_k}$, де $0 \le \beta_i \le \alpha_i$.`, R`Показник $\beta_i$ обираємо $\alpha_i + 1$ способом, вибори незалежні — множимо.`]
  });
  f('num-consec', 'Добуток послідовних чисел', R`\frac{m(m - 1) \ldots (m - n + 1)}{n!} \in \mathbb{Z}`, {
    en: 'Product of consecutive integers', uses: ['comb-c'], w: R`Добуток $n$ послідовних натуральних чисел ділиться на $n!$.`, ex: R`$n^3 - n = (n - 1)n(n + 1)$ ділиться на $6$`,
    p: [R`Дріб — це $C_m^n$, кількість способів вибрати $n$ предметів із $m$.`, 'Кількість способів — ціле число.']
  });
  f('num-fermat', 'Мала теорема Ферма', R`a^{p - 1} - 1 \; \text{ділиться на } p`, {
    en: 'Fermat’s little theorem', w: R`$p$ — просте, $a$ не ділиться на $p$.`, ex: R`$2^6 - 1 = 63$ ділиться на $7$`,
    p: [R`Числа $a, 2a, \ldots, (p - 1)a$ дають при діленні на $p$ різні ненульові остачі: інакше $(i - j)a$ ділилося б на $p$.`,
      R`Отже, їхні остачі — це $1, 2, \ldots, p - 1$ у якомусь порядку, і добутки мають однакову остачу.`,
      R`Тобто $a^{p - 1} \cdot (p - 1)! - (p - 1)!$ ділиться на $p$. Число $(p - 1)!$ на $p$ не ділиться — скорочуємо на нього.`]
  });

  /* ================================================================ Комплексні числа */
  sec('cplx', 'alg', 'Комплексні числа', 'alg.complex', 'Числа вигляду $a + bi$, де $i$ — нове число з квадратом $-1$. Решта правил — звичайні.');

  f('cx-def', 'Уявна одиниця', R`i^2 = -1`, {
    en: 'Imaginary unit', w: R`$z = a + bi$: $a$ — дійсна частина, $b$ — уявна.`, ex: R`$i^3 = -i$, $i^4 = 1$, далі по колу`, note: 'Це означення — доводити тут нічого.'
  });
  f('cx-mul', 'Добуток', R`(a + bi)(c + di) = (ac - bd) + (ad + bc)i`, {
    en: 'Product of complex numbers', uses: ['cx-def'], ex: R`$(1 + 2i)(3 - i) = 5 + 5i$`,
    p: [R`Розкриваємо дужки: $ac + adi + bci + bdi^2$.`, R`$i^2 = -1$, тож $bdi^2 = -bd$. Групуємо.`]
  });
  f('cx-conj', 'Спряжене число й модуль', R`z \cdot \overline{z} = a^2 + b^2 = |z|^2`, {
    en: 'Conjugate and modulus', uses: ['cx-def', 'fsm-diffsq'], w: R`$\overline{z} = a - bi$; $|z| = \sqrt{a^2 + b^2}$ — відстань від $0$ на площині.`, ex: R`$|3 + 4i| = 5$`,
    p: [R`$(a + bi)(a - bi) = a^2 - (bi)^2 = a^2 + b^2$.`]
  });
  f('cx-div', 'Частка', R`\frac{z}{w} = \frac{z \cdot \overline{w}}{|w|^2}`, {
    en: 'Division', uses: ['cx-conj'], ex: R`$\frac{1}{1 + i} = \frac{1 - i}{2}$`,
    p: [R`Множимо чисельник і знаменник на $\overline{w}$.`, R`У знаменнику — дійсне число $w \cdot \overline{w} = |w|^2$.`]
  });
  f('cx-trig', 'Тригонометрична форма', R`z = r(\cos\varphi + i\sin\varphi), \quad r = |z|`, {
    en: 'Polar form', uses: ['trig-def'], w: R`$\varphi$ — кут між променем до $z$ і додатною віссю.`, ex: R`$1 + i = \sqrt{2}\left(\cos\frac{\pi}{4} + i\sin\frac{\pi}{4}\right)$`,
    p: [R`Точка $(a; b)$ лежить на колі радіуса $r$, тож $a = r\cos\varphi$, $b = r\sin\varphi$.`, R`Підставляємо в $a + bi$ і виносимо $r$.`]
  });
  f('cx-moivre', 'Формула Муавра', R`z^n = r^n(\cos n\varphi + i\sin n\varphi)`, {
    en: 'De Moivre’s formula', uses: ['cx-trig', 'cos-sum', 'sin-sum'], ex: R`$(1 + i)^8 = (\sqrt{2})^8(\cos 2\pi + i\sin 2\pi) = 16$`,
    p: [R`Перемножимо два числа: $(\cos\alpha + i\sin\alpha)(\cos\beta + i\sin\beta) = (\cos\alpha\cos\beta - \sin\alpha\sin\beta) + i(\sin\alpha\cos\beta + \cos\alpha\sin\beta)$.`,
      R`Це $\cos(\alpha + \beta) + i\sin(\alpha + \beta)$: модулі множаться, кути додаються.`, R`Множимо $n$ однакових чисел: модуль $r^n$, кут $n\varphi$.`]
  });
  f('cx-roots', 'Корені з комплексного числа', R`\sqrt[n]{z}: \; \sqrt[n]{r}\left(\cos\frac{\varphi + 2\pi k}{n} + i\sin\frac{\varphi + 2\pi k}{n}\right)`, {
    en: 'Roots of a complex number', uses: ['cx-moivre'], w: R`$k = 0, 1, \ldots, n - 1$ — рівно $n$ значень, вершини правильного $n$-кутника.`, ex: R`$\sqrt{-1} = \pm i$`,
    p: [R`Шукаємо $w = \rho(\cos\psi + i\sin\psi)$ з $w^n = z$.`, R`За Муавром $\rho^n = r$, а $n\psi$ відрізняється від $\varphi$ на ціле число обертів: $n\psi = \varphi + 2\pi k$.`, R`Різні точки дають $k = 0, \ldots, n - 1$; далі вони повторюються.`]
  });
  f('cx-euler', 'Формула Ейлера', R`e^{i\varphi} = \cos\varphi + i\sin\varphi`, {
    en: 'Euler’s formula', uses: ['cx-def', 'der-exp', 'der-sin', 'der-cos'], ex: R`$e^{i\pi} + 1 = 0$`, pt: 'Ідея доведення',
    p: [R`Візьмемо $g(\varphi) = (\cos\varphi + i\sin\varphi) \cdot e^{-i\varphi}$ і знайдемо похідну.`, R`$g' = (-\sin\varphi + i\cos\varphi)e^{-i\varphi} - i(\cos\varphi + i\sin\varphi)e^{-i\varphi} = 0$.`, R`Отже, $g$ стала, а $g(0) = 1$. Звідси $\cos\varphi + i\sin\varphi = e^{i\varphi}$.`]
  });

  /* ================================================================ Тригонометричні рівняння — доповнення */
  to('trig-eq');
  f('eq-zero', 'Синус і косинус дорівнюють нулю', R`\sin x = 0 \iff x = \pi n; \quad \cos x = 0 \iff x = \frac{\pi}{2} + \pi n`, {
    en: 'Zeros of sine and cosine', uses: ['trig-def'], w: R`$n \in \mathbb{Z}$`,
    p: [R`Синус — ордината точки одиничного кола. Вона нульова у двох точках на осі $x$: $0$ і $\pi$.`, R`Між ними півоберту, тож обидві серії разом — $x = \pi n$.`, R`Косинус — абсциса. Вона нульова в точках $\frac{\pi}{2}$ і $\frac{3\pi}{2}$, знову через півоберту.`]
  });
  f('eq-ctg', R`Рівняння $\ctg x = a$`, R`x = \arcctg a + \pi n, \quad n \in \mathbb{Z}`, {
    en: 'Equation cot x = a', uses: ['trig-period'], w: R`$a$ — будь-яке число.`, ex: R`$\ctg x = 1 \iff x = \frac{\pi}{4} + \pi n$`,
    p: [R`На проміжку $(0; \pi)$ котангенс спадає від $+\infty$ до $-\infty$, тож значення $a$ набуває рівно раз — у точці $\arcctg a$.`, R`Період котангенса — $\pi$. Додаємо $\pi n$.`]
  });
  f('eq-homog', 'Однорідне рівняння', R`a\sin x + b\cos x = 0 \iff \tg x = -\frac{b}{a}`, {
    en: 'Homogeneous equation', uses: ['trig-pyth', 'eq-tg'], w: R`$a \ne 0$`, ex: R`$\sin x - \cos x = 0 \iff \tg x = 1$`,
    p: [R`Якби $\cos x = 0$, то й $\sin x = 0$. Разом цього не буває: $\sin^2 x + \cos^2 x = 1$.`, R`Отже, $\cos x \ne 0$. Ділимо на нього: $a\tg x + b = 0$.`]
  });

  /* ================================================================ Аналіз — доповнення */
  to('lim');
  f('lim-ratio', 'Границя дробу на нескінченності', R`\lim_{x \to \infty} \frac{ax^n + \ldots}{bx^m + \ldots} = \begin{cases} \frac{a}{b}, & n = m \\ 0, & n < m \\ \infty, & n > m \end{cases}`, {
    en: 'Limit of a rational function at infinity', map: 'an.limitscont', w: 'Працюють лише старші члени.', ex: R`$\lim_{x \to \infty} \frac{3x^2 + x}{2x^2 - 5} = \frac{3}{2}$`,
    p: [R`Винесемо старші степені: $\frac{x^n(a + \ldots)}{x^m(b + \ldots)}$, де в дужках решта доданків має вигляд $\frac{c}{x^k}$ і прямує до $0$.`, R`Лишається $\frac{a}{b} \cdot x^{n - m}$: при $n = m$ це $\frac{a}{b}$, при $n < m$ прямує до $0$, при $n > m$ росте без меж.`]
  });
  f('asym-obl', 'Похила асимптота', R`y = kx + b: \quad k = \lim_{x \to \infty} \frac{f(x)}{x}, \quad b = \lim_{x \to \infty} (f(x) - kx)`, {
    en: 'Oblique asymptote', map: 'an.limitscont', w: R`Обидві границі мають бути скінченні; $k = 0$ — асимптота горизонтальна.`, ex: R`$y = \frac{x^2 + 1}{x} = x + \frac{1}{x}$, асимптота $y = x$`,
    p: [R`Асимптота означає $f(x) - kx - b \to 0$, тобто $f(x) - kx \to b$.`, R`Поділимо на $x$: $\frac{f(x)}{x} - k - \frac{b}{x} \to 0$, а $\frac{b}{x} \to 0$. Отже, $\frac{f(x)}{x} \to k$.`]
  });
  to('deriv');
  f('der-arc', 'Похідні арксинуса й арктангенса', R`(\arcsin x)' = \frac{1}{\sqrt{1 - x^2}}, \quad (\arctg x)' = \frac{1}{1 + x^2}`, {
    en: 'Derivatives of arcsine and arctangent', map: 'an.diffcalc', uses: ['der-chain', 'der-sin', 'der-tg', 'trig-pyth', 'trig-1tg'], w: R`Для арккосинуса й арккотангенса — ті самі дроби з мінусом.`,
    p: [R`Нехай $y = \arcsin x$, тобто $\sin y = x$. Диференціюємо обидві частини: $\cos y \cdot y' = 1$.`, R`На $\left(-\frac{\pi}{2}; \frac{\pi}{2}\right)$ косинус додатний: $\cos y = \sqrt{1 - \sin^2 y} = \sqrt{1 - x^2}$. Звідси $y'$.`,
      R`Для $y = \arctg x$: $\tg y = x$, $\frac{y'}{\cos^2 y} = 1$, $y' = \cos^2 y = \frac{1}{1 + \tg^2 y} = \frac{1}{1 + x^2}$.`]
  });
  to('deriv-rules');
  f('der-convex', 'Опуклість і точка перегину', R`f'' > 0 \; \Rightarrow \; \text{графік опуклий донизу}, \quad f'' < 0 \; \Rightarrow \; \text{догори}`, {
    en: 'Convexity and inflection point', map: 'an.diffcalc', uses: ['der-mono'], w: R`Точка перегину — там, де $f''$ змінює знак.`, ex: R`$y = x^3$: $y'' = 6x$, перегин у $x = 0$`, pt: 'Чому саме так',
    p: [R`$f''$ — похідна від $f'$. Якщо $f'' > 0$, то $f'$ зростає.`, R`$f'$ — кутовий коефіцієнт дотичної. Він зростає — дотична повертає вгору, графік вигинається, як чаша.`, R`При $f'' < 0$ — навпаки.`]
  });
  f('lhopital', 'Правило Лопіталя', R`\lim_{x \to a} \frac{f(x)}{g(x)} = \lim_{x \to a} \frac{f'(x)}{g'(x)}`, {
    en: 'L’Hôpital’s rule', map: 'an.diffcalc', uses: ['der-def'], w: R`Лише для $\frac{0}{0}$ і $\frac{\infty}{\infty}$, якщо права границя існує.`, ex: R`$\lim_{x \to 0} \frac{e^x - 1}{x} = \lim_{x \to 0} \frac{e^x}{1} = 1$`, pt: 'Ідея доведення',
    p: [R`Нехай $f(a) = g(a) = 0$ і $g'(a) \ne 0$. Поділимо чисельник і знаменник на $x - a$.`, R`$\frac{f(x)}{g(x)} = \frac{f(x) - f(a)}{x - a} : \frac{g(x) - g(a)}{x - a} \to \frac{f'(a)}{g'(a)}$ за означенням похідної.`],
    err: 'Похідну беруть окремо від чисельника й окремо від знаменника, а не від дробу.'
  });
  to('integ');
  f('int-subst', 'Заміна змінної', R`\int f(g(x)) \cdot g'(x) \, dx = F(g(x)) + C`, {
    en: 'Integration by substitution', map: 'an.integrals', uses: ['der-chain'], w: R`$F$ — первісна для $f$.`, ex: R`$\int 2x\cos x^2 \, dx = \sin x^2 + C$`,
    p: [R`Похідна складеної функції: $(F(g(x)))' = F'(g(x)) \cdot g'(x) = f(g(x)) \cdot g'(x)$.`]
  });
  f('int-parts', 'Інтегрування частинами', R`\int u \, dv = uv - \int v \, du`, {
    en: 'Integration by parts', map: 'an.integrals', uses: ['der-prod'], ex: R`$\int xe^x \, dx = xe^x - \int e^x \, dx = xe^x - e^x + C$`,
    p: [R`Похідна добутку: $(uv)' = u'v + uv'$.`, R`Інтегруємо: $uv = \int v \, du + \int u \, dv$. Переносимо перший інтеграл.`]
  });
  f('int-odd', 'Інтеграл на симетричному відрізку', R`\int_{-a}^{a} f(x) \, dx = \begin{cases} 0, & f \; \text{непарна} \\ 2\int_0^a f(x) \, dx, & f \; \text{парна} \end{cases}`, {
    en: 'Integral over a symmetric interval', map: 'an.integrals', uses: ['area-curve'], ex: R`$\int_{-2}^{2} x^3 \, dx = 0$`,
    p: ['Графік непарної функції симетричний відносно початку координат: площа ліворуч така сама, але з іншим знаком.', 'Графік парної симетричний відносно осі $y$: площі ліворуч і праворуч рівні.']
  });

  /* ================================================================ Ймовірність — доповнення */
  to('prob');
  f('p-total', 'Формула повної ймовірності', R`P(A) = P(H_1)P(A|H_1) + \ldots + P(H_n)P(A|H_n)`, {
    en: 'Law of total probability', map: 'prob.events', uses: ['p-cond', 'p-union'], w: R`Гіпотези $H_1, \ldots, H_n$ несумісні, і одна з них точно справджується.`, ex: R`Дві урни навмання: $P = \frac{1}{2} \cdot \frac{1}{4} + \frac{1}{2} \cdot \frac{3}{4} = \frac{1}{2}$`,
    p: [R`Подія $A$ настає разом з однією з гіпотез, і ці частини не перетинаються: $P(A) = P(A \cap H_1) + \ldots + P(A \cap H_n)$.`, R`Кожна частина: $P(A \cap H_i) = P(H_i)P(A|H_i)$.`]
  });
  f('p-bayes', 'Формула Баєса', R`P(H_i|A) = \frac{P(H_i)P(A|H_i)}{P(A)}`, {
    en: 'Bayes’ formula', map: 'prob.events', uses: ['p-cond', 'p-total'], w: R`Подія $A$ уже сталась. Наскільки ймовірна тепер гіпотеза $H_i$.`,
    p: [R`$P(A \cap H_i)$ записуємо двома способами: $P(A)P(H_i|A) = P(H_i)P(A|H_i)$.`, R`Ділимо на $P(A)$.`]
  });
  f('p-mean', 'Математичне сподівання', R`E(X) = x_1p_1 + x_2p_2 + \ldots + x_np_n`, {
    en: 'Expected value', map: 'prob.events', w: R`$X$ набуває значення $x_i$ з імовірністю $p_i$. Для $n$ випробувань Бернуллі $E = np$.`, ex: R`Гральний кубик: $E = \frac{1 + 2 + \ldots + 6}{6} = 3{,}5$`, pt: 'Чому саме так',
    p: [R`За $N$ дослідів значення $x_i$ випаде приблизно $Np_i$ разів.`, R`Сума — приблизно $N(x_1p_1 + \ldots + x_np_n)$, а середнє — це вона, поділена на $N$.`]
  });

  /* ================================================================ Кубічне рівняння */
  sec('cubic', 'alg', 'Кубічне рівняння: формула Кардано', 'alg.polynomials', 'Шлях: ділимо на $a$ → заміною прибираємо $x^2$ → шукаємо корінь як суму $u + v$ → квадратне рівняння для $u^3$ і $v^3$.');

  f('cub-norm', 'Ділимо на старший коефіцієнт', R`ax^3 + bx^2 + cx + d = 0 \iff x^3 + \frac{b}{a}x^2 + \frac{c}{a}x + \frac{d}{a} = 0`, {
    en: 'Monic cubic', w: R`$a \ne 0$`, ex: R`$2x^3 + 12x^2 + 6x - 20 = 0 \iff x^3 + 6x^2 + 3x - 10 = 0$`,
    p: [R`$a \ne 0$, тож ділити обидві частини на $a$ можна, а корені ті самі.`]
  });
  f('cub-shift', 'Заміна, що прибирає $x^2$', R`y = x + \frac{b}{3a} \implies y^3 + py + q = 0`, {
    en: 'Depressed cubic', w: R`$a \ne 0$. Далі $x = y - \frac{b}{3a}$.`, uses: ['fsm-cubesum', 'cub-norm'], ex: R`$x^3 + 6x^2 + 3x - 10 = 0$, $y = x + 2$: $y^3 - 9y = 0$, тож $y = 0; \pm 3$ і $x = -2; 1; -5$`,
    p: [R`Готуємо куб суми: $\frac{b}{a}x^2 = 3 \cdot \frac{b}{3a} \cdot x^2$.`,
      R`Додаємо й віднімаємо те, чого бракує: $x^3 + 3\left(\frac{b}{3a}\right)x^2 + 3\left(\frac{b}{3a}\right)^2x + \left(\frac{b}{3a}\right)^3 - 3\left(\frac{b}{3a}\right)^2x - \left(\frac{b}{3a}\right)^3 + \frac{c}{a}x + \frac{d}{a} = 0$.`,
      R`Перші чотири доданки — куб суми: $\left(x + \frac{b}{3a}\right)^3 + \left(\frac{c}{a} - \frac{b^2}{3a^2}\right)x + \frac{d}{a} - \left(\frac{b}{3a}\right)^3 = 0$.`,
      R`Підставляємо $x = \left(x + \frac{b}{3a}\right) - \frac{b}{3a}$: $\left(x + \frac{b}{3a}\right)^3 + \left(\frac{c}{a} - \frac{b^2}{3a^2}\right)\left(x + \frac{b}{3a}\right) - \frac{b}{3a}\left(\frac{c}{a} - \frac{b^2}{3a^2}\right) + \frac{d}{a} - \left(\frac{b}{3a}\right)^3 = 0$.`,
      R`Позначаємо $y = x + \frac{b}{3a}$. Множник біля $y$ — це $p$, вільні члени разом — $q$.`],
    err: R`$3\left(\frac{b}{3a}\right)^2 = \frac{b^2}{3a^2}$: у знаменнику $a^2$, а не $a$.`
  });
  f('cub-pq', 'Чому дорівнюють $p$ і $q$', R`p = \frac{c}{a} - \frac{b^2}{3a^2}, \quad q = \frac{2b^3}{27a^3} - \frac{bc}{3a^2} + \frac{d}{a}`, {
    en: 'Coefficients of the depressed cubic', uses: ['cub-shift'], ex: R`$x^3 + 6x^2 + 3x - 10 = 0$: $p = 3 - 12 = -9$, $q = 16 - 6 - 10 = 0$`,
    p: [R`$p$ — множник біля $y$ після заміни.`, R`$q = -\frac{b}{3a}\left(\frac{c}{a} - \frac{b^2}{3a^2}\right) + \frac{d}{a} - \frac{b^3}{27a^3} = -\frac{bc}{3a^2} + \frac{b^3}{9a^3} - \frac{b^3}{27a^3} + \frac{d}{a}$.`,
      R`$\frac{b^3}{9a^3} - \frac{b^3}{27a^3} = \frac{2b^3}{27a^3}$.`]
  });
  f('cub-sum', 'Куб суми через $u + v$', R`(u + v)^3 = u^3 + v^3 + 3uv(u + v)`, {
    en: 'Cube of a sum, regrouped', map: 'alg.formulas', uses: ['fsm-cubesum'], ex: R`$u + v = 5$, $uv = 6$: $u^3 + v^3 = 125 - 90 = 35$`,
    p: [R`$(u + v)^3 = u^3 + 3u^2v + 3uv^2 + v^3$.`, R`Виносимо $3uv$: $3u^2v + 3uv^2 = 3uv(u + v)$.`]
  });
  f('cub-uv', 'Корінь як сума двох чисел', R`y = u + v \implies u^3 + v^3 + q + (3uv + p)(u + v) = 0`, {
    en: 'Cardano substitution', uses: ['cub-sum', 'cub-shift', 'quad-vieta-inv'], ex: R`$y^3 + 6y - 20 = 0$: $u^3 + v^3 = 20$, $uv = -2$`,
    p: [R`Підставляємо $y = u + v$ у $y^3 + py + q = 0$: $(u + v)^3 + p(u + v) + q = 0$.`, R`Розкриваємо куб: $u^3 + v^3 + 3uv(u + v) + p(u + v) + q = 0$.`, R`Виносимо $u + v$: $u^3 + v^3 + q + (3uv + p)(u + v) = 0$.`,
      R`Одне число $y$ розбивається на суму $u + v$ безліччю способів, тож додаткову умову обираємо самі: $3uv + p = 0$.`,
      R`Лишається $\begin{cases} u^3 + v^3 = -q \\ u^3v^3 = -\frac{p^3}{27} \end{cases}$ За теоремою Вієта $u^3$ і $v^3$ — корені рівняння $t^2 + qt - \frac{p^3}{27} = 0$.`]
  });
  f('cub-cardano', 'Формула Кардано', R`y = \sqrt[3]{-\frac{q}{2} + \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}} + \sqrt[3]{-\frac{q}{2} - \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}}`, {
    en: 'Cardano formula', uses: ['cub-uv', 'quad-roots'], w: R`Для $y^3 + py + q = 0$, коли $\frac{q^2}{4} + \frac{p^3}{27} \ge 0$.`, ex: R`$y^3 + 6y - 20 = 0$: $y = \sqrt[3]{10 + \sqrt{108}} + \sqrt[3]{10 - \sqrt{108}} = 2$`,
    p: [R`$t^2 + qt - \frac{p^3}{27} = 0$ — квадратне рівняння для $u^3$ і $v^3$.`, R`$t = \frac{-q \pm \sqrt{q^2 + \frac{4p^3}{27}}}{2} = -\frac{q}{2} \pm \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}$.`,
      R`Один корінь — $u^3$, другий — $v^3$. Кубічні корені з них дають $u$ і $v$, причому $uv = \sqrt[3]{-\frac{p^3}{27}} = -\frac{p}{3}$ — саме та умова, яку ми обрали.`, R`$y = u + v$.`],
    err: R`Це $y$, а не $x$. Наприкінці: $x = y - \frac{b}{3a}$.`
  });
  f('cub-count', 'Скільки дійсних коренів', R`\Delta = \frac{q^2}{4} + \frac{p^3}{27}: \quad \begin{cases} \Delta > 0, & \text{один корінь} \\ \Delta = 0, & 2u, \; -u, \; -u \\ \Delta < 0, & \text{три корені} \end{cases}`, {
    en: 'Number of real roots', uses: ['cub-cardano', 'cub-trig', 'quad-roots'], w: R`Для $y^3 + py + q = 0$; $u = \sqrt[3]{-\frac{q}{2}}$. Якщо $p = q = 0$, усі три корені — $0$.`, ex: R`$y^3 - 3y + 2 = 0$: $\Delta = 1 - 1 = 0$, корені $-2; 1; 1$`,
    p: [R`Нехай $\Delta \ge 0$ і $y_1 = u + v$ — корінь за Кардано. Тоді $y^3 + py + q = (y - y_1)(y^2 + y_1y + y_1^2 + p)$.`, R`Дискримінант другого множника: $y_1^2 - 4y_1^2 - 4p = -3(u + v)^2 + 12uv = -3(u - v)^2$.`,
      R`$\Delta > 0$: $u \ne v$, дискримінант відʼємний — корінь один.`, R`$\Delta = 0$: $u = v$, дискримінант нульовий — $y_1 = 2u$ і двічі $-\frac{y_1}{2} = -u$.`, R`$\Delta < 0$: три різні корені дає тригонометрична формула.`]
  });
  f('cub-trig', 'Три корені: через косинус', R`y_k = 2\sqrt{-\frac{p}{3}} \cdot \cos\frac{\varphi + 360^\circ k}{3}, \quad \cos\varphi = -\frac{q}{2}\sqrt{-\frac{27}{p^3}}`, {
    en: 'Trigonometric solution', uses: ['trig-triple'], w: R`Коли $\frac{q^2}{4} + \frac{p^3}{27} < 0$; $k = 0, 1, 2$.`, ex: R`$y^3 - 3y + 1 = 0$: $\cos\varphi = -\frac{1}{2}$, корені $2\cos 40^\circ$, $2\cos 160^\circ$, $2\cos 280^\circ$`,
    p: [R`З умови $p < 0$. Позначимо $r = \sqrt{-\frac{p}{3}}$, тоді $p = -3r^2$. Шукаємо $y = 2r\cos\alpha$.`, R`$8r^3\cos^3\alpha - 6r^3\cos\alpha + q = 2r^3(4\cos^3\alpha - 3\cos\alpha) + q = 2r^3\cos 3\alpha + q = 0$.`,
      R`$\cos 3\alpha = -\frac{q}{2r^3}$. З умови $\frac{q^2}{4} < r^6$, тож дріб лежить між $-1$ і $1$: такий кут $\varphi = 3\alpha$ існує.`, R`$3\alpha = \varphi + 360^\circ k$ — для $k = 0, 1, 2$ маємо три різні значення $y$.`]
  });

  /* ================================================================ Рівняння четвертого степеня */
  sec('quartic', 'alg', 'Четвертий степінь: метод Феррарі', 'alg.polynomials', 'Шлях: заміною прибираємо $x^3$ → додаємо $t$ так, щоб обидві частини стали квадратами → $t$ дає кубічне рівняння → лишаються два квадратні. Для степеня $5$ і вище загальної формули в радикалах немає — теорема Абеля–Руффіні.');

  f('qrt-shift', 'Заміна, що прибирає $x^3$', R`ax^4 + bx^3 + cx^2 + dx + e = 0, \quad y = x + \frac{b}{4a} \implies y^4 + py^2 + qy + r = 0`, {
    en: 'Depressed quartic', w: R`$a \ne 0$. Далі $x = y - \frac{b}{4a}$.`, ex: R`$x^4 + 4x^3 - 9x^2 - 16x + 20 = 0$, $y = x + 1$: $y^4 - 15y^2 + 10y + 24 = 0$`,
    p: [R`Ділимо на $a$ і підставляємо $x = y - h$, де $h = \frac{b}{4a}$.`, R`$(y - h)^4 = y^4 - 4hy^3 + 6h^2y^2 - 4h^3y + h^4$, а $\frac{b}{a}(y - h)^3 = 4h(y^3 - 3hy^2 + 3h^2y - h^3)$.`, R`Доданки $-4hy^3$ і $4hy^3$ знищуються — куба немає. Решту коефіцієнтів позначаємо $p$, $q$, $r$.`]
  });
  f('qrt-pqr', 'Чому дорівнюють $p$, $q$, $r$', R`\begin{array}{l} p = \frac{c}{a} - \frac{3b^2}{8a^2} \\ q = \frac{d}{a} - \frac{bc}{2a^2} + \frac{b^3}{8a^3} \\ r = \frac{e}{a} - \frac{bd}{4a^2} + \frac{b^2c}{16a^3} - \frac{3b^4}{256a^4} \end{array}`, {
    en: 'Coefficients of the depressed quartic', uses: ['qrt-shift'], ex: R`$x^4 + 4x^3 - 9x^2 - 16x + 20 = 0$: $p = -9 - 6 = -15$, $q = -16 + 18 + 8 = 10$, $r = 20 + 16 - 9 - 3 = 24$`,
    p: [R`Після заміни $x = y - h$, $h = \frac{b}{4a}$, збираємо однакові степені $y$.`, R`Біля $y^2$: $p = 6h^2 - 12h^2 + \frac{c}{a} = \frac{c}{a} - 6h^2$.`, R`Біля $y$: $q = -4h^3 + 12h^3 - \frac{2ch}{a} + \frac{d}{a} = \frac{d}{a} - \frac{2ch}{a} + 8h^3$.`, R`Без $y$: $r = h^4 - 4h^4 + \frac{ch^2}{a} - \frac{dh}{a} + \frac{e}{a} = \frac{e}{a} - \frac{dh}{a} + \frac{ch^2}{a} - 3h^4$.`, R`Підставляємо $h = \frac{b}{4a}$.`]
  });
  f('qrt-biq', 'Якщо $q = 0$: біквадратне', R`y^4 + py^2 + r = 0 \iff y^2 = \frac{-p \pm \sqrt{p^2 - 4r}}{2}`, {
    en: 'Biquadratic equation', uses: ['quad-roots'], w: R`$p^2 - 4r \ge 0$. Феррарі тут не потрібен.`, ex: R`$y^4 - 5y^2 + 4 = 0$: $y^2 = 1$ або $y^2 = 4$, тож $y = \pm 1; \pm 2$`,
    p: [R`Позначаємо $z = y^2$: $z^2 + pz + r = 0$ — квадратне рівняння.`],
    err: R`Відʼємне значення $y^2$ дійсних коренів не дає.`
  });
  f('qrt-square', 'Ідея Феррарі: додати $t$', R`\left(y^2 + \frac{p}{2} + t\right)^2 = 2ty^2 - qy + t^2 + pt + \frac{p^2}{4} - r`, {
    en: 'Ferrari’s idea', uses: ['fsm-sq3', 'qrt-shift'], w: R`Рівносильне $y^4 + py^2 + qy + r = 0$ при будь-якому $t$.`, ex: R`$y^4 - 15y^2 + 10y + 24 = 0$, $t = 2$: $\left(y^2 - \frac{11}{2}\right)^2 = 4y^2 - 10y + \frac{25}{4}$`,
    p: [R`Розкриваємо дужки: $\left(y^2 + \frac{p}{2} + t\right)^2 = y^4 + py^2 + 2ty^2 + \frac{p^2}{4} + pt + t^2$.`, R`З рівняння $y^4 + py^2 = -qy - r$. Підставляємо — маємо праву частину.`, R`Ліворуч квадрат за будь-якого $t$. Лишилося обрати $t$ так, щоб квадратом стала й права частина.`]
  });
  f('qrt-res', 'Кубічне рівняння для $t$', R`8t^3 + 8pt^2 + (2p^2 - 8r)t - q^2 = 0`, {
    en: 'Resolvent cubic', uses: ['qrt-square', 'quad-roots', 'cub-cardano', 'cub-trig'], w: R`$q \ne 0$. Беремо будь-який корінь $t > 0$: за формулою Кардано чи через косинус.`, ex: R`$p = -15$, $q = 10$, $r = 24$: $8t^3 - 120t^2 + 258t - 100 = 0$, підходить $t = 2$`,
    p: [R`$2ty^2 - qy + \left(t^2 + pt + \frac{p^2}{4} - r\right)$ — тричлен відносно $y$. Він є повним квадратом, коли $t > 0$ і дискримінант нульовий.`, R`$q^2 - 8t\left(t^2 + pt + \frac{p^2}{4} - r\right) = 0$. Розкриваємо дужки й міняємо знаки.`, R`Додатний корінь є завжди: при $t = 0$ ліва частина дорівнює $-q^2 < 0$, а при великих $t$ вона додатна.`]
  });
  f('qrt-split', 'Два квадратні рівняння', R`\left[\begin{array}{l} y^2 - sy + \frac{p}{2} + t + \frac{q}{2s} = 0 \\ y^2 + sy + \frac{p}{2} + t - \frac{q}{2s} = 0 \end{array}\right. \quad s = \sqrt{2t}`, {
    en: 'Splitting into two quadratics', uses: ['qrt-res', 'fsm-diffsq'], w: R`$t > 0$ — корінь кубічного рівняння.`, ex: R`$t = 2$, $s = 2$: $y^2 - 2y - 3 = 0$ або $y^2 + 2y - 8 = 0$`,
    p: [R`При такому $t$ права частина — квадрат: $2t\left(y - \frac{q}{4t}\right)^2 = \left(sy - \frac{q}{2s}\right)^2$.`, R`$\left(y^2 + \frac{p}{2} + t\right)^2 = \left(sy - \frac{q}{2s}\right)^2$, тож $y^2 + \frac{p}{2} + t = \pm\left(sy - \frac{q}{2s}\right)$.`, R`Знак «плюс» дає перше рівняння, «мінус» — друге.`]
  });
  f('qrt-ferrari', 'Формула Феррарі', R`y = \frac{s \pm \sqrt{-2p - 2t - \frac{2q}{s}}}{2}, \quad y = \frac{-s \pm \sqrt{-2p - 2t + \frac{2q}{s}}}{2}`, {
    en: 'Ferrari formula', uses: ['qrt-split', 'quad-roots'], w: R`$s = \sqrt{2t}$. Дійсні корені дає та пара, де під коренем невідʼємне число: разом із кратними їх $0$, $2$ або $4$.`, ex: R`$y^4 - 15y^2 + 10y + 24 = 0$: $y = \frac{2 \pm 4}{2} = 3; -1$ і $y = \frac{-2 \pm 6}{2} = 2; -4$. Тоді $x = y - 1$: $2; -2; 1; -5$`,
    p: [R`Дискримінант першого рівняння: $s^2 - 4\left(\frac{p}{2} + t + \frac{q}{2s}\right) = 2t - 2p - 4t - \frac{2q}{s} = -2p - 2t - \frac{2q}{s}$.`, R`Для другого $\frac{q}{2s}$ має інший знак: $-2p - 2t + \frac{2q}{s}$.`, 'Підставляємо у формулу коренів квадратного рівняння.'],
    err: R`Це $y$, а не $x$. Наприкінці: $x = y - \frac{b}{4a}$.`
  });

  /* ================================================================ Теореми трикутника */
  sec('tricen', 'plane', 'Чеви, Менелай, Птолемей', 'geo.olympiad', 'Теореми, на яких тримаються олімпіадні задачі й друга частина НМТ.');

  f('area-ratio', 'Площі трикутників зі спільним кутом', R`\frac{S_1}{S_2} = \frac{a_1 b_1}{a_2 b_2}`, {
    en: 'Areas of triangles with a common angle', map: 'geo.areas', uses: ['area-sin'], w: R`$a$ і $b$ — сторони при рівному куті. Так само, коли кути в сумі дають $180^\circ$.`,
    p: [R`$S_1 = \frac{1}{2}a_1b_1\sin\gamma$, $S_2 = \frac{1}{2}a_2b_2\sin\gamma$.`, R`Ділимо: синуси й половини скорочуються. Для суміжних кутів $\sin(180^\circ - \gamma) = \sin\gamma$.`]
  });
  f('tri-cevian', 'Чевіана ділить площу', R`\frac{S_{ABD}}{S_{ADC}} = \frac{BD}{DC}`, {
    en: 'A cevian divides the area', map: 'geo.areas', uses: ['area-base-h'], w: R`$D$ — точка на стороні $BC$. Медіана ділить трикутник на рівновеликі.`,
    p: [R`У трикутників $ABD$ і $ADC$ спільна висота з вершини $A$.`, R`Площі відносяться як основи: $BD$ і $DC$.`],
    fig: { v: [240, 150], p: { A: [95, 18], B: [20, 128], C: [220, 128], D: [130, 128], H: [95, 128] }, s: 'AB BC CA', h: 'AD', d: 'AH', q: 'H' }
  });
  f('ceva', 'Теорема Чеви', R`\frac{AF}{FB} \cdot \frac{BD}{DC} \cdot \frac{CE}{EA} = 1`, {
    en: 'Ceva’s theorem', uses: ['tri-cevian'], w: R`$AD$, $BE$, $CF$ перетинаються в одній точці $O$ тоді й лише тоді, коли це так.`,
    p: [R`$\frac{BD}{DC} = \frac{S_{ABD}}{S_{ADC}} = \frac{S_{OBD}}{S_{ODC}}$, тож і різниці площ відносяться так само: $\frac{BD}{DC} = \frac{S_{AOB}}{S_{AOC}}$.`,
      R`Так само $\frac{CE}{EA} = \frac{S_{BOC}}{S_{AOB}}$ і $\frac{AF}{FB} = \frac{S_{AOC}}{S_{BOC}}$.`, 'Перемножуємо — усе скорочується.', R`Навпаки: нехай $AD$ і $BE$ перетнулись в $O$, а $CO$ — сторону в $F_1$. Тоді $\frac{AF_1}{F_1B} = \frac{AF}{FB}$, отже, $F_1 = F$.`],
    fig: { v: [250, 170], p: { A: [100, 18], B: [18, 148], C: [232, 148], D: [120.4, 148], E: [147.3, 64.6], F: [69, 67.2], O: [111, 88] }, s: 'AB BC CA', h: 'AD BE CF', lp: { O: [13, 13], F: [-12, -4], E: [12, -6] } }
  });
  f('menelaus', 'Теорема Менелая', R`\frac{AF}{FB} \cdot \frac{BD}{DC} \cdot \frac{CE}{EA} = 1`, {
    en: 'Menelaus’ theorem', uses: ['sim-signs'], w: R`Пряма перетинає $AB$ у $F$, $AC$ у $E$, а продовження $BC$ — у $D$.`,
    p: [R`Опустимо на пряму перпендикуляри з $A$, $B$, $C$: $h_a$, $h_b$, $h_c$.`, R`З подібних прямокутних трикутників: $\frac{AF}{FB} = \frac{h_a}{h_b}$, $\frac{BD}{DC} = \frac{h_b}{h_c}$, $\frac{CE}{EA} = \frac{h_c}{h_a}$.`, 'Перемножуємо — усе скорочується.'],
    fig: { v: [270, 160], p: { A: [80, 16], B: [18, 138], C: [170, 138], D: [250, 138], E: [131, 85.1], F: [60.7, 53.9] }, s: 'AB BC CA', d: 'CD', h: 'FD', lp: { E: [6, -11], F: [-13, 0] } }
  });
  f('tri-orth', 'Висоти перетинаються в одній точці', R`AH_1, \; BH_2, \; CH_3 \; \text{перетинаються в точці } H`, {
    en: 'The altitudes are concurrent', map: 'geo.trilines', uses: ['circumcenter', 'par-props'], w: R`$H$ — ортоцентр.`,
    p: [R`Через кожну вершину проведемо пряму, паралельну протилежній стороні. Утвориться більший трикутник.`, 'З паралелограмів видно: вершини даного трикутника — середини сторін більшого.', 'Висоти даного трикутника — це серединні перпендикуляри більшого, а вони перетинаються в одній точці.']
  });
  f('bis-len', 'Довжина бісектриси', R`l^2 = ab - mn`, {
    en: 'Length of an angle bisector', uses: ['sim-signs', 'chord-chord', 'inscribed-angle'], w: R`$a$, $b$ — сторони при куті, $m$, $n$ — відрізки, на які бісектриса ділить третю сторону.`, ex: R`Сторони $6$ і $3$, відрізки $4$ і $2$: $l = \sqrt{18 - 8} = \sqrt{10}$`,
    p: [R`Продовжимо бісектрису $CL$ до описаного кола — точка $K$.`, R`Трикутники $ACL$ і $KCB$ подібні: кути при $C$ рівні, $\angle A = \angle K$ як вписані. Звідси $l \cdot CK = ab$.`, R`$CK = l + LK$, тож $l^2 + l \cdot LK = ab$. За властивістю хорд $l \cdot LK = mn$.`]
  });
  f('ptolemy', 'Теорема Птолемея', R`d_1 \cdot d_2 = ac + bd`, {
    en: 'Ptolemy’s theorem', uses: ['sim-signs', 'inscribed-angle'], w: R`Для вписаного чотирикутника зі сторонами $a, b, c, d$: добуток діагоналей — це сума добутків протилежних сторін.`, ex: R`Прямокутник: $d^2 = a^2 + b^2$ — теорема Піфагора`,
    p: [R`На діагоналі $AC$ візьмемо точку $K$ так, що $\angle ABK = \angle DBC$.`, R`Трикутники $ABK$ і $DBC$ подібні ($\angle BAK = \angle BDC$ як вписані): $AK \cdot BD = AB \cdot CD$.`, R`Трикутники $KBC$ і $ABD$ теж подібні: $KC \cdot BD = BC \cdot AD$.`, R`Додаємо: $(AK + KC) \cdot BD = AC \cdot BD = AB \cdot CD + BC \cdot AD$.`]
  });
  to('quads');
  f('quad-area', 'Площа чотирикутника через діагоналі', R`S = \frac{1}{2}d_1 d_2 \sin\varphi`, {
    en: 'Area of a quadrilateral from its diagonals', map: 'geo.areas', uses: ['area-sin'], w: R`Для будь-якого опуклого чотирикутника; $\varphi$ — кут між діагоналями.`, ex: R`Діагоналі $6$ і $8$, кут $30^\circ$: $S = 12$`,
    p: [R`Діагоналі діляться точкою перетину на $x$, $y$ і $u$, $v$. Чотирикутник — це чотири трикутники.`, R`Синуси суміжних кутів рівні, тож $S = \frac{1}{2}\sin\varphi \cdot (xu + uy + yv + vx)$.`, R`У дужках — $(x + y)(u + v) = d_1 d_2$.`]
  });

  /* ================================================================ Координати — доповнення */
  to('crd');
  f('crd-centroid', 'Точка перетину медіан', R`M\left(\frac{x_1 + x_2 + x_3}{3}; \frac{y_1 + y_2 + y_3}{3}\right)`, {
    en: 'Centroid', uses: ['crd-mid', 'tri-medians'],
    p: [R`Середина сторони $BC$ — точка $\left(\frac{x_2 + x_3}{2}; \frac{y_2 + y_3}{2}\right)$.`, R`Точка $M$ ділить медіану $2 : 1$ від вершини: $x_M = \frac{x_1 + 2 \cdot \frac{x_2 + x_3}{2}}{3}$. Для $y$ — так само.`]
  });
  f('crd-area', 'Площа трикутника за координатами', R`S = \frac{1}{2}\left|(x_2 - x_1)(y_3 - y_1) - (x_3 - x_1)(y_2 - y_1)\right|`, {
    en: 'Area of a triangle from coordinates', map: 'geo.vectors', uses: ['area-sin', 'vec-dot'], ex: R`$(0; 0)$, $(4; 0)$, $(1; 3)$: $S = \frac{1}{2}|4 \cdot 3 - 1 \cdot 0| = 6$`,
    p: [R`Нехай $\vec{p}(p_1; p_2)$ і $\vec{q}(q_1; q_2)$ — вектори сторін із першої вершини. $S = \frac{1}{2}|\vec{p}||\vec{q}|\sin\varphi$.`, R`$4S^2 = |\vec{p}|^2|\vec{q}|^2 - (\vec{p} \cdot \vec{q})^2 = (p_1^2 + p_2^2)(q_1^2 + q_2^2) - (p_1q_1 + p_2q_2)^2$.`, R`Розкриваємо дужки: лишається $(p_1q_2 - p_2q_1)^2$.`]
  });

  /* ================================================================ Координати в просторі */
  sec('crd3', 'coord', 'Координати в просторі', 'geo.space', 'Те саме, що на площині, — з третьою координатою.');

  f('c3-dist', 'Відстань між точками', R`AB = \sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2 + (z_2 - z_1)^2}`, {
    en: 'Distance between points in space', uses: ['box-diag'], ex: R`$A(1; 0; 2)$, $B(3; 2; 3)$: $AB = \sqrt{4 + 4 + 1} = 3$`,
    p: [R`$AB$ — діагональ прямокутного паралелепіпеда з ребрами, паралельними осям.`, R`Його виміри — $|x_2 - x_1|$, $|y_2 - y_1|$, $|z_2 - z_1|$.`]
  });
  f('c3-sphere', 'Рівняння сфери', R`(x - a)^2 + (y - b)^2 + (z - c)^2 = R^2`, {
    en: 'Equation of a sphere', uses: ['c3-dist'], w: R`Центр $(a; b; c)$, радіус $R$.`,
    p: [R`Сфера — усі точки на відстані $R$ від центра. Записуємо відстань і підносимо до квадрата.`]
  });
  f('c3-dot', 'Скалярний добуток і кут', R`\cos\varphi = \frac{x_1x_2 + y_1y_2 + z_1z_2}{|\vec{a}| \cdot |\vec{b}|}`, {
    en: 'Dot product and angle in space', uses: ['cos-law', 'c3-dist'], w: R`Вектори перпендикулярні, коли чисельник нульовий.`,
    p: [R`Відкладемо вектори від однієї точки. За теоремою косинусів $|\vec{a} - \vec{b}|^2 = |\vec{a}|^2 + |\vec{b}|^2 - 2|\vec{a}||\vec{b}|\cos\varphi$.`, R`У координатах ліворуч: $|\vec{a}|^2 + |\vec{b}|^2 - 2(x_1x_2 + y_1y_2 + z_1z_2)$.`, R`Порівнюємо: $|\vec{a}||\vec{b}|\cos\varphi = x_1x_2 + y_1y_2 + z_1z_2$.`]
  });
  f('c3-plane', 'Рівняння площини', R`Ax + By + Cz + D = 0`, {
    en: 'Equation of a plane', uses: ['c3-dot'], w: R`$\vec{n}(A; B; C)$ — вектор, перпендикулярний до площини.`,
    p: [R`Нехай $M_0(x_0; y_0; z_0)$ — точка площини. Точка $M$ лежить у ній, коли $\overrightarrow{M_0M} \perp \vec{n}$.`, R`Скалярний добуток нульовий: $A(x - x_0) + B(y - y_0) + C(z - z_0) = 0$.`, R`Розкриваємо дужки, сталу позначаємо $D$.`]
  });
  f('c3-point-plane', 'Відстань від точки до площини', R`d = \frac{|Ax_0 + By_0 + Cz_0 + D|}{\sqrt{A^2 + B^2 + C^2}}`, {
    en: 'Distance from a point to a plane', uses: ['c3-plane', 'c3-dot'], ex: R`До $2x - y + 2z = 0$ від $(3; 0; 0)$: $d = \frac{6}{3} = 2$`,
    p: [R`Нехай $M(x_0; y_0; z_0)$ — дана точка, $K(x_1; y_1; z_1)$ — будь-яка точка площини.`, R`Відстань — проєкція $\overrightarrow{KM}$ на нормаль: $d = \frac{|\overrightarrow{KM} \cdot \vec{n}|}{|\vec{n}|}$.`, R`Чисельник: $A(x_0 - x_1) + B(y_0 - y_1) + C(z_0 - z_1) = Ax_0 + By_0 + Cz_0 + D$, бо $K$ лежить на площині.`]
  });

  /* ================================================================ Многогранники — доповнення */
  to('poly');
  f('proj-area', 'Площа проєкції', R`S' = S \cdot \cos\varphi`, {
    en: 'Area of a projection', map: 'geo.spaceangles', uses: ['three-perp', 'right-trig'], w: R`$\varphi$ — кут між площиною многокутника й площиною проєкції.`, ex: R`Площа перерізу: $S = \frac{S'}{\cos\varphi}$`,
    p: [R`Трикутник зі стороною $a$ на лінії перетину площин: його висота $h$ проєктується у відрізок $h\cos\varphi$.`, R`За теоремою про три перпендикуляри цей відрізок — висота проєкції. $S' = \frac{1}{2}a \cdot h\cos\varphi = S\cos\varphi$.`, 'Будь-який многокутник ріжемо на такі трикутники.']
  });
  f('sim-vol', 'Подібні тіла', R`\frac{S_1}{S_2} = k^2, \quad \frac{V_1}{V_2} = k^3`, {
    en: 'Similar solids', map: 'geo.volumes', uses: ['sim-area'], w: R`$k$ — коефіцієнт подібності: у стільки разів відрізняються всі довжини.`, ex: R`Радіус кулі вдвічі більший — обʼєм у $8$ разів`, pt: 'Чому саме так',
    p: [R`Кубик із ребром $a$ стає кубиком із ребром $ka$: грань — $k^2a^2$, обʼєм — $k^3a^3$.`, 'Тіло складаємо з дедалі менших кубиків: відношення лишається тим самим.']
  });
})();
