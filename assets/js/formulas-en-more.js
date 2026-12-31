/* База формул англійською: переклад formulas-more.js (правила — у formulas-en-algebra.js). */

(function () {
  'use strict';

  var E = window.FORMULAS_EN, R = String.raw;
  function sec(id, title, note) { E.sections[id] = { title: title, note: note }; }
  function f(id, t, o) { o.t = t; E.items[id] = o; }

  sec('eqs', 'Equations and inequalities: equivalent steps', 'Each line is an equivalence: both sides have the same solutions, so no extraneous roots appear.');
  f('eqs-prod', 'Zero product', { w: 'On the common domain of $f$ and $g$.', ex: R`$x(x - 3) = 0 \iff x = 0$ or $x = 3$`,
    p: ['If one factor is zero, the product is zero.', R`Conversely, let $f \cdot g = 0$ and $f \ne 0$. Divide by $f$ to get $g = 0$.`],
    err: R`In $\sqrt{x - 2} \cdot (x - 1) = 0$ the number $1$ is not a root: $\sqrt{x - 2}$ does not exist there.` });
  f('eqs-frac', 'Zero fraction', { ex: R`$\frac{x^2 - 4}{x - 2} = 0 \iff x = -2$`,
    p: [R`The fraction exists only when $g \ne 0$.`, R`Multiply $\frac{f}{g} = 0$ by $g \ne 0$ to get $f = 0$; divide back to return to the same fraction.`] });
  f('eqs-int', 'The sign of a fraction is the sign of the product', { w: R`The same for $<$, $>$ and $\ge$. Then use a sign chart.`, ex: R`$\frac{x - 1}{x + 2} \le 0 \iff x \in (-2; 1]$`,
    p: [R`For $g \ne 0$ the number $g^2$ is positive.`, R`Multiply by $g^2$: the sign is kept and $\frac{f}{g} \cdot g^2 = f \cdot g$.`],
    err: 'Do not multiply an inequality by the denominator itself: it can be negative, and then the sign flips.' });
  f('eqs-abs', 'Modulus equals an expression', { ex: R`$|x| = 2x - 3$: with $x \ge \frac{3}{2}$ only $x = 3$ works`,
    p: [R`A modulus is non-negative, so $g \ge 0$.`, R`By definition $|f|$ is $f$ or $-f$. Hence $f = g$ or $f = -g$.`, R`Conversely, if $f = \pm g$ and $g \ge 0$, then $|f| = |g| = g$.`] });
  f('eqs-absabs', 'Comparing two moduli', { w: R`The same for other signs: $|f| = |g| \iff f = \pm g$.`, ex: R`$|x - 1| < |x + 3| \iff -4(2x + 2) < 0 \iff x > -1$`,
    p: ['Both sides are non-negative, so squaring keeps the sign.', R`$|f|^2 = f^2$, hence $f^2 < g^2$.`, R`Move everything to one side and factor: $f^2 - g^2 = (f - g)(f + g) < 0$.`] });
  f('eqs-root', 'Radical equals an expression', { ex: R`$\sqrt{x + 2} = x$: from $x^2 - x - 2 = 0$ only $x = 2$ remains`,
    p: [R`By definition $\sqrt{f}$ is the non-negative number whose square is $f$. That is exactly what the right side says.`, R`The condition $f \ge 0$ is not needed separately: $f = g^2 \ge 0$.`],
    err: R`Without $g \ge 0$ an extraneous root appears: in the example it is $x = -1$.` });
  f('eqs-root2', 'Two radicals', { w: 'Check only one of the expressions, the simpler one.', ex: R`$\sqrt{x^2 - 3} = \sqrt{2x} \iff x = 3$`,
    p: ['Squares of equal numbers are equal: $f = g$.', R`A root exists only for a non-negative number; if $g \ge 0$, then $f = g \ge 0$ as well.`] });
  f('eqs-rootlt', 'Radical less than an expression', { ex: R`$\sqrt{x} < x - 2 \iff x > 4$`,
    p: [R`The root exists for $f \ge 0$.`, 'It is non-negative, so $g$ must be positive.', 'Now both sides are non-negative: square them, the sign is kept.'] });
  f('eqs-rootgt', 'Radical greater than an expression', { ex: R`$\sqrt{x + 2} > x \iff x \in [-2; 2)$`,
    p: [R`If $g < 0$, a non-negative root is always greater, provided it exists: $f \ge 0$.`, R`If $g \ge 0$, square both sides: $f > g^2$. Then $f \ge 0$ holds automatically.`],
    err: 'Forgetting the first case loses half of the answer.' });
  f('eqs-exp', 'Exponentials: compare the exponents', { w: R`For an equation it is always $f = g$ (with $a > 0$, $a \ne 1$).`, ex: R`$\left(\frac{1}{2}\right)^x > \frac{1}{8} \iff x < 3$`,
    p: [R`For $a > 1$ the function $y = a^t$ increases: a larger exponent gives a larger value, and vice versa.`, 'For $0 < a < 1$ it decreases, so the sign flips.', 'It takes each of its values once, hence equal exponents.'],
    err: 'A base less than one flips the inequality sign.' });
  f('eqs-log', 'Logarithmic equation', { w: R`$a > 0$, $a \ne 1$.`, ex: R`$\log_2(x^2 - 3) = \log_2(2x) \iff x = 3$`,
    p: ['A logarithm exists only for a positive number, so $g > 0$.', R`$f = a^{\log_a f} = a^{\log_a g} = g$. Then $f > 0$ as well.`] });
  f('eqs-logineq', 'Logarithmic inequality', { ex: R`$\log_{0{,}5} x > 2 \iff 0 < x < \frac{1}{4}$`,
    p: ['For $a > 1$ the logarithm increases: the larger number has the larger logarithm. The smaller one, $g$, must be positive.', 'For $0 < a < 1$ it decreases: the sign flips, and now $f$ is the smaller number and must be positive.'],
    err: 'The usual slip is forgetting that the argument of a logarithm is positive.' });

  sec('num', 'Divisibility', 'Letters here are natural numbers, $p$ is a prime.');
  f('num-digits', 'Divisibility by 3 and by 9', { f: R`N - S(N) \; \text{is divisible by } 9`, w: R`$S(N)$ is the sum of digits. So $N$ and $S(N)$ leave the same remainder when divided by $9$ and by $3$.`, ex: R`$S(5\,274) = 18$, so $5\,274$ is divisible by $9$`,
    p: [R`Write the number by its digits: $N = a_0 + 10a_1 + 100a_2 + \ldots$`, R`Subtract the sum of digits: $N - S(N) = 9a_1 + 99a_2 + 999a_3 + \ldots$`, 'Each term is divisible by $9$, hence also by $3$.'] });
  f('num-euclid', 'Euclidean algorithm', { f: R`\gcd(a; b) = \gcd(b; r), \quad a = bq + r`, ex: R`$\gcd(84; 36) = \gcd(36; 12) = 12$`,
    p: ['Let $d$ divide $a$ and $b$. Then $d$ divides $r = a - bq$.', 'Let $d$ divide $b$ and $r$. Then $d$ divides $a = bq + r$.', 'Both pairs have the same common divisors, so the greatest one is the same.'] });
  f('num-gcdlcm', 'GCD and LCM', { f: R`\gcd(a; b) \cdot \text{lcm}(a; b) = a \cdot b`, ex: R`$a = 12$, $b = 18$: $6 \cdot 36 = 216 = 12 \cdot 18$`,
    p: [R`Let a prime $p$ enter $a$ with exponent $\alpha$ and $b$ with exponent $\beta$.`, 'It enters the GCD with the smaller exponent and the LCM with the larger one.', R`The smaller plus the larger is $\alpha + \beta$, the same as in $ab$. This holds for every prime.`],
    err: 'For three numbers this equality is false.' });
  f('num-divs', 'Number of divisors', { w: R`$n = p_1^{\alpha_1} p_2^{\alpha_2} \ldots p_k^{\alpha_k}$ is the prime factorisation.`, ex: R`$72 = 2^3 \cdot 3^2$ has $4 \cdot 3 = 12$ divisors`,
    p: [R`A divisor has the form $p_1^{\beta_1} \ldots p_k^{\beta_k}$ with $0 \le \beta_i \le \alpha_i$.`, R`Each $\beta_i$ is chosen in $\alpha_i + 1$ ways independently, so multiply.`] });
  f('num-consec', 'Product of consecutive integers', { w: R`A product of $n$ consecutive natural numbers is divisible by $n!$.`, ex: R`$n^3 - n = (n - 1)n(n + 1)$ is divisible by $6$`,
    p: ['The fraction is $C_m^n$, the number of ways to choose $n$ objects out of $m$.', 'The number of ways is an integer.'] });
  f('num-fermat', 'Fermat’s little theorem', { f: R`a^{p - 1} - 1 \; \text{is divisible by } p`, w: '$p$ is prime and does not divide $a$.', ex: '$2^6 - 1 = 63$ is divisible by $7$',
    p: [R`The numbers $a, 2a, \ldots, (p - 1)a$ leave distinct non-zero remainders modulo $p$: otherwise $(i - j)a$ would be divisible by $p$.`,
      R`So their remainders are $1, 2, \ldots, p - 1$ in some order, and the two products have the same remainder.`,
      R`That is, $a^{p - 1} \cdot (p - 1)! - (p - 1)!$ is divisible by $p$. Since $p$ does not divide $(p - 1)!$, cancel it.`] });

  sec('cplx', 'Complex numbers', 'Numbers of the form $a + bi$, where $i$ is a new number whose square is $-1$. All other rules are the usual ones.');
  f('cx-def', 'Imaginary unit', { w: '$z = a + bi$: $a$ is the real part, $b$ is the imaginary part.', ex: '$i^3 = -i$, $i^4 = 1$, and so on in a cycle', note: 'This is a definition, so there is nothing to prove.' });
  f('cx-mul', 'Product', { ex: '$(1 + 2i)(3 - i) = 5 + 5i$', p: ['Expand: $ac + adi + bci + bdi^2$.', '$i^2 = -1$, so $bdi^2 = -bd$. Collect terms.'] });
  f('cx-conj', 'Conjugate and modulus', { w: R`$\overline{z} = a - bi$; $|z| = \sqrt{a^2 + b^2}$ is the distance from $0$ in the plane.`, ex: '$|3 + 4i| = 5$', p: ['$(a + bi)(a - bi) = a^2 - (bi)^2 = a^2 + b^2$.'] });
  f('cx-div', 'Quotient', { ex: R`$\frac{1}{1 + i} = \frac{1 - i}{2}$`, p: [R`Multiply the numerator and the denominator by $\overline{w}$.`, R`The denominator becomes the real number $w \cdot \overline{w} = |w|^2$.`] });
  f('cx-trig', 'Polar form', { w: R`$\varphi$ is the angle between the ray to $z$ and the positive axis.`, ex: R`$1 + i = \sqrt{2}\left(\cos\frac{\pi}{4} + i\sin\frac{\pi}{4}\right)$`,
    p: [R`The point $(a; b)$ lies on a circle of radius $r$, so $a = r\cos\varphi$, $b = r\sin\varphi$.`, 'Substitute into $a + bi$ and factor out $r$.'] });
  f('cx-moivre', 'De Moivre’s formula', { ex: R`$(1 + i)^8 = (\sqrt{2})^8(\cos 2\pi + i\sin 2\pi) = 16$`,
    p: [R`Multiply two numbers: $(\cos\alpha + i\sin\alpha)(\cos\beta + i\sin\beta) = (\cos\alpha\cos\beta - \sin\alpha\sin\beta) + i(\sin\alpha\cos\beta + \cos\alpha\sin\beta)$.`,
      R`This is $\cos(\alpha + \beta) + i\sin(\alpha + \beta)$: moduli multiply, angles add.`, R`Multiply $n$ equal numbers: modulus $r^n$, angle $n\varphi$.`] });
  f('cx-roots', 'Roots of a complex number', { w: R`$k = 0, 1, \ldots, n - 1$: exactly $n$ values, the vertices of a regular $n$-gon.`, ex: R`$\sqrt{-1} = \pm i$`,
    p: [R`Look for $w = \rho(\cos\psi + i\sin\psi)$ with $w^n = z$.`, R`By de Moivre $\rho^n = r$, and $n\psi$ differs from $\varphi$ by a whole number of turns: $n\psi = \varphi + 2\pi k$.`, R`Different points come from $k = 0, \ldots, n - 1$; after that they repeat.`] });
  f('cx-euler', 'Euler’s formula', { ex: R`$e^{i\pi} + 1 = 0$`,
    p: [R`Take $g(\varphi) = (\cos\varphi + i\sin\varphi) \cdot e^{-i\varphi}$ and differentiate.`, R`$g' = (-\sin\varphi + i\cos\varphi)e^{-i\varphi} - i(\cos\varphi + i\sin\varphi)e^{-i\varphi} = 0$.`, R`So $g$ is constant and $g(0) = 1$. Hence $\cos\varphi + i\sin\varphi = e^{i\varphi}$.`] });

  f('eq-zero', 'Zeros of sine and cosine', { w: R`$n \in \mathbb{Z}$`,
    p: [R`Sine is the $y$-coordinate of a point on the unit circle. It is zero at two points on the $x$-axis: $0$ and $\pi$.`, R`They are half a turn apart, so both series together are $x = \pi n$.`, R`Cosine is the $x$-coordinate. It is zero at $\frac{\pi}{2}$ and $\frac{3\pi}{2}$, again half a turn apart.`] });
  f('eq-ctg', R`Equation $\ctg x = a$`, { w: '$a$ is any number.', ex: R`$\ctg x = 1 \iff x = \frac{\pi}{4} + \pi n$`,
    p: [R`On $(0; \pi)$ cotangent decreases from $+\infty$ to $-\infty$, so it takes the value $a$ exactly once, at $\arcctg a$.`, R`Its period is $\pi$. Add $\pi n$.`] });
  f('eq-homog', 'Homogeneous equation', { w: R`$a \ne 0$`, ex: R`$\sin x - \cos x = 0 \iff \tg x = 1$`,
    p: [R`If $\cos x = 0$, then $\sin x = 0$ too. They cannot both vanish: $\sin^2 x + \cos^2 x = 1$.`, R`So $\cos x \ne 0$. Divide by it: $a\tg x + b = 0$.`] });

  f('lim-ratio', 'Limit of a rational function at infinity', { w: 'Only the leading terms matter.', ex: R`$\lim_{x \to \infty} \frac{3x^2 + x}{2x^2 - 5} = \frac{3}{2}$`,
    p: [R`Factor out the leading powers: $\frac{x^n(a + \ldots)}{x^m(b + \ldots)}$, where the other terms in brackets look like $\frac{c}{x^k}$ and tend to $0$.`, R`What remains is $\frac{a}{b} \cdot x^{n - m}$: it equals $\frac{a}{b}$ for $n = m$, tends to $0$ for $n < m$ and grows without bound for $n > m$.`] });
  f('asym-obl', 'Oblique asymptote', { w: 'Both limits must be finite; $k = 0$ gives a horizontal asymptote.', ex: R`$y = \frac{x^2 + 1}{x} = x + \frac{1}{x}$ has the asymptote $y = x$`,
    p: [R`An asymptote means $f(x) - kx - b \to 0$, that is $f(x) - kx \to b$.`, R`Divide by $x$: $\frac{f(x)}{x} - k - \frac{b}{x} \to 0$, and $\frac{b}{x} \to 0$. Hence $\frac{f(x)}{x} \to k$.`] });
  f('der-arc', 'Derivatives of arcsine and arctangent', { w: 'Arccosine and arccotangent have the same fractions with a minus sign.',
    p: [R`Let $y = \arcsin x$, so $\sin y = x$. Differentiate both sides: $\cos y \cdot y' = 1$.`, R`On $\left(-\frac{\pi}{2}; \frac{\pi}{2}\right)$ cosine is positive: $\cos y = \sqrt{1 - \sin^2 y} = \sqrt{1 - x^2}$. This gives $y'$.`,
      R`For $y = \arctg x$: $\tg y = x$, $\frac{y'}{\cos^2 y} = 1$, $y' = \cos^2 y = \frac{1}{1 + \tg^2 y} = \frac{1}{1 + x^2}$.`] });
  f('der-convex', 'Convexity and inflection point', { f: R`f'' > 0 \; \Rightarrow \; \text{concave up}, \quad f'' < 0 \; \Rightarrow \; \text{concave down}`, w: `An inflection point is where $f''$ changes sign.`, ex: `$y = x^3$: $y'' = 6x$, inflection at $x = 0$`, pt: 'Why it is so',
    p: [`$f''$ is the derivative of $f'$. If $f'' > 0$, then $f'$ increases.`, `$f'$ is the slope of the tangent. It increases, so the tangent turns upwards and the graph bends like a cup.`, `For $f'' < 0$ it is the other way round.`] });
  f('lhopital', 'L’Hôpital’s rule', { w: R`Only for $\frac{0}{0}$ and $\frac{\infty}{\infty}$, provided the right-hand limit exists.`, ex: R`$\lim_{x \to 0} \frac{e^x - 1}{x} = \lim_{x \to 0} \frac{e^x}{1} = 1$`,
    p: [R`Let $f(a) = g(a) = 0$ and $g'(a) \ne 0$. Divide the numerator and the denominator by $x - a$.`, R`$\frac{f(x)}{g(x)} = \frac{f(x) - f(a)}{x - a} : \frac{g(x) - g(a)}{x - a} \to \frac{f'(a)}{g'(a)}$ by the definition of the derivative.`],
    err: 'Differentiate the numerator and the denominator separately, not the fraction.' });
  f('int-subst', 'Substitution', { w: '$F$ is an antiderivative of $f$.', ex: R`$\int 2x\cos x^2 \, dx = \sin x^2 + C$`, p: [R`The chain rule: $(F(g(x)))' = F'(g(x)) \cdot g'(x) = f(g(x)) \cdot g'(x)$.`] });
  f('int-parts', 'Integration by parts', { ex: R`$\int xe^x \, dx = xe^x - \int e^x \, dx = xe^x - e^x + C$`, p: [`The product rule: $(uv)' = u'v + uv'$.`, R`Integrate: $uv = \int v \, du + \int u \, dv$. Move the first integral to the other side.`] });
  f('int-odd', 'Integral over a symmetric interval', { f: R`\int_{-a}^{a} f(x) \, dx = \begin{cases} 0, & f \; \text{odd} \\ 2\int_0^a f(x) \, dx, & f \; \text{even} \end{cases}`, ex: R`$\int_{-2}^{2} x^3 \, dx = 0$`,
    p: ['The graph of an odd function is symmetric about the origin: the area on the left is the same but with the opposite sign.', 'The graph of an even function is symmetric about the $y$-axis: the areas on the left and on the right are equal.'] });

  f('p-total', 'Law of total probability', { w: R`The hypotheses $H_1, \ldots, H_n$ are mutually exclusive and one of them certainly holds.`, ex: R`Two urns at random: $P = \frac{1}{2} \cdot \frac{1}{4} + \frac{1}{2} \cdot \frac{3}{4} = \frac{1}{2}$`,
    p: [R`The event $A$ happens together with one of the hypotheses, and these parts do not overlap: $P(A) = P(A \cap H_1) + \ldots + P(A \cap H_n)$.`, R`Each part is $P(A \cap H_i) = P(H_i)P(A|H_i)$.`] });
  f('p-bayes', 'Bayes’ formula', { w: 'The event $A$ has happened. How likely is the hypothesis $H_i$ now.', p: [R`Write $P(A \cap H_i)$ in two ways: $P(A)P(H_i|A) = P(H_i)P(A|H_i)$.`, 'Divide by $P(A)$.'] });
  f('p-mean', 'Expected value', { w: '$X$ takes the value $x_i$ with probability $p_i$. For $n$ Bernoulli trials $E = np$.', ex: R`A die: $E = \frac{1 + 2 + \ldots + 6}{6} = 3{,}5$`, pt: 'Why it is so',
    p: ['In $N$ trials the value $x_i$ appears about $Np_i$ times.', R`The total is about $N(x_1p_1 + \ldots + x_np_n)$, and the mean is this total divided by $N$.`] });

  sec('cubic', 'Cubic equation: Cardano’s formula', 'The path: divide by $a$ → remove $x^2$ by a substitution → look for a root as a sum $u + v$ → a quadratic equation for $u^3$ and $v^3$.');
  f('cub-norm', 'Divide by the leading coefficient', { w: R`$a \ne 0$`, ex: R`$2x^3 + 12x^2 + 6x - 20 = 0 \iff x^3 + 6x^2 + 3x - 10 = 0$`,
    p: [R`$a \ne 0$, so both sides may be divided by $a$, and the roots stay the same.`] });
  f('cub-shift', 'The substitution that removes $x^2$', { w: R`$a \ne 0$. Then $x = y - \frac{b}{3a}$.`, ex: R`$x^3 + 6x^2 + 3x - 10 = 0$, $y = x + 2$: $y^3 - 9y = 0$, so $y = 0; \pm 3$ and $x = -2; 1; -5$`,
    p: [R`Prepare the cube of a sum: $\frac{b}{a}x^2 = 3 \cdot \frac{b}{3a} \cdot x^2$.`,
      R`Add and subtract what is missing: $x^3 + 3\left(\frac{b}{3a}\right)x^2 + 3\left(\frac{b}{3a}\right)^2x + \left(\frac{b}{3a}\right)^3 - 3\left(\frac{b}{3a}\right)^2x - \left(\frac{b}{3a}\right)^3 + \frac{c}{a}x + \frac{d}{a} = 0$.`,
      R`The first four terms are the cube of a sum: $\left(x + \frac{b}{3a}\right)^3 + \left(\frac{c}{a} - \frac{b^2}{3a^2}\right)x + \frac{d}{a} - \left(\frac{b}{3a}\right)^3 = 0$.`,
      R`Substitute $x = \left(x + \frac{b}{3a}\right) - \frac{b}{3a}$: $\left(x + \frac{b}{3a}\right)^3 + \left(\frac{c}{a} - \frac{b^2}{3a^2}\right)\left(x + \frac{b}{3a}\right) - \frac{b}{3a}\left(\frac{c}{a} - \frac{b^2}{3a^2}\right) + \frac{d}{a} - \left(\frac{b}{3a}\right)^3 = 0$.`,
      R`Let $y = x + \frac{b}{3a}$. The factor at $y$ is $p$, the constant terms together are $q$.`],
    err: R`$3\left(\frac{b}{3a}\right)^2 = \frac{b^2}{3a^2}$: the denominator has $a^2$, not $a$.` });
  f('cub-pq', 'What $p$ and $q$ are', { ex: R`$x^3 + 6x^2 + 3x - 10 = 0$: $p = 3 - 12 = -9$, $q = 16 - 6 - 10 = 0$`,
    p: ['$p$ is the factor at $y$ after the substitution.', R`$q = -\frac{b}{3a}\left(\frac{c}{a} - \frac{b^2}{3a^2}\right) + \frac{d}{a} - \frac{b^3}{27a^3} = -\frac{bc}{3a^2} + \frac{b^3}{9a^3} - \frac{b^3}{27a^3} + \frac{d}{a}$.`, R`$\frac{b^3}{9a^3} - \frac{b^3}{27a^3} = \frac{2b^3}{27a^3}$.`] });
  f('cub-sum', 'Cube of a sum through $u + v$', { ex: R`$u + v = 5$, $uv = 6$: $u^3 + v^3 = 125 - 90 = 35$`,
    p: [R`$(u + v)^3 = u^3 + 3u^2v + 3uv^2 + v^3$.`, R`Factor out $3uv$: $3u^2v + 3uv^2 = 3uv(u + v)$.`] });
  f('cub-uv', 'A root as a sum of two numbers', { ex: R`$y^3 + 6y - 20 = 0$: $u^3 + v^3 = 20$, $uv = -2$`,
    p: [R`Substitute $y = u + v$ into $y^3 + py + q = 0$: $(u + v)^3 + p(u + v) + q = 0$.`, R`Expand the cube: $u^3 + v^3 + 3uv(u + v) + p(u + v) + q = 0$.`, R`Factor out $u + v$: $u^3 + v^3 + q + (3uv + p)(u + v) = 0$.`,
      R`One number $y$ splits into a sum $u + v$ in infinitely many ways, so we may choose one more condition: $3uv + p = 0$.`,
      R`What remains is $\begin{cases} u^3 + v^3 = -q \\ u^3v^3 = -\frac{p^3}{27} \end{cases}$ By Vieta, $u^3$ and $v^3$ are the roots of $t^2 + qt - \frac{p^3}{27} = 0$.`] });
  f('cub-cardano', 'Cardano’s formula', { w: R`For $y^3 + py + q = 0$ when $\frac{q^2}{4} + \frac{p^3}{27} \ge 0$.`, ex: R`$y^3 + 6y - 20 = 0$: $y = \sqrt[3]{10 + \sqrt{108}} + \sqrt[3]{10 - \sqrt{108}} = 2$`,
    p: [R`$t^2 + qt - \frac{p^3}{27} = 0$ is a quadratic equation for $u^3$ and $v^3$.`, R`$t = \frac{-q \pm \sqrt{q^2 + \frac{4p^3}{27}}}{2} = -\frac{q}{2} \pm \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}$.`,
      R`One root is $u^3$, the other is $v^3$. Their cube roots are $u$ and $v$, and $uv = \sqrt[3]{-\frac{p^3}{27}} = -\frac{p}{3}$, exactly the condition we chose.`, R`$y = u + v$.`],
    err: R`This is $y$, not $x$. At the end: $x = y - \frac{b}{3a}$.` });
  f('cub-count', 'How many real roots', { f: R`\Delta = \frac{q^2}{4} + \frac{p^3}{27}: \quad \begin{cases} \Delta > 0, & \text{one root} \\ \Delta = 0, & 2u, \; -u, \; -u \\ \Delta < 0, & \text{three roots} \end{cases}`, w: R`For $y^3 + py + q = 0$; $u = \sqrt[3]{-\frac{q}{2}}$. If $p = q = 0$, all three roots are $0$.`, ex: R`$y^3 - 3y + 2 = 0$: $\Delta = 1 - 1 = 0$, roots $-2; 1; 1$`,
    p: [R`Let $\Delta \ge 0$ and let $y_1 = u + v$ be Cardano’s root. Then $y^3 + py + q = (y - y_1)(y^2 + y_1y + y_1^2 + p)$.`, R`The discriminant of the second factor: $y_1^2 - 4y_1^2 - 4p = -3(u + v)^2 + 12uv = -3(u - v)^2$.`,
      R`$\Delta > 0$: $u \ne v$, the discriminant is negative, so there is one root.`, R`$\Delta = 0$: $u = v$, the discriminant is zero: $y_1 = 2u$ and twice $-\frac{y_1}{2} = -u$.`, R`$\Delta < 0$: the trigonometric formula gives three different roots.`] });
  f('cub-trig', 'Three roots through the cosine', { w: R`When $\frac{q^2}{4} + \frac{p^3}{27} < 0$; $k = 0, 1, 2$.`, ex: R`$y^3 - 3y + 1 = 0$: $\cos\varphi = -\frac{1}{2}$, roots $2\cos 40^\circ$, $2\cos 160^\circ$, $2\cos 280^\circ$`,
    p: [R`The condition gives $p < 0$. Let $r = \sqrt{-\frac{p}{3}}$, so $p = -3r^2$. Look for $y = 2r\cos\alpha$.`, R`$8r^3\cos^3\alpha - 6r^3\cos\alpha + q = 2r^3(4\cos^3\alpha - 3\cos\alpha) + q = 2r^3\cos 3\alpha + q = 0$.`,
      R`$\cos 3\alpha = -\frac{q}{2r^3}$. The condition gives $\frac{q^2}{4} < r^6$, so the fraction lies between $-1$ and $1$: such an angle $\varphi = 3\alpha$ exists.`, R`$3\alpha = \varphi + 360^\circ k$: for $k = 0, 1, 2$ we get three different values of $y$.`] });

  sec('quartic', 'Quartic equation: Ferrari’s method', 'The path: remove $x^3$ by a substitution → add $t$ so that both sides become squares → $t$ gives a cubic equation → two quadratics remain. For degree $5$ and higher there is no general formula in radicals: the Abel–Ruffini theorem.');
  f('qrt-shift', 'The substitution that removes $x^3$', { w: R`$a \ne 0$. Then $x = y - \frac{b}{4a}$.`, ex: R`$x^4 + 4x^3 - 9x^2 - 16x + 20 = 0$, $y = x + 1$: $y^4 - 15y^2 + 10y + 24 = 0$`,
    p: [R`Divide by $a$ and substitute $x = y - h$, where $h = \frac{b}{4a}$.`, R`$(y - h)^4 = y^4 - 4hy^3 + 6h^2y^2 - 4h^3y + h^4$, and $\frac{b}{a}(y - h)^3 = 4h(y^3 - 3hy^2 + 3h^2y - h^3)$.`, R`The terms $-4hy^3$ and $4hy^3$ cancel, so the cube is gone. Call the other coefficients $p$, $q$, $r$.`] });
  f('qrt-pqr', 'What $p$, $q$, $r$ are', { ex: R`$x^4 + 4x^3 - 9x^2 - 16x + 20 = 0$: $p = -9 - 6 = -15$, $q = -16 + 18 + 8 = 10$, $r = 20 + 16 - 9 - 3 = 24$`,
    p: [R`After $x = y - h$, $h = \frac{b}{4a}$, collect equal powers of $y$.`, R`At $y^2$: $p = 6h^2 - 12h^2 + \frac{c}{a} = \frac{c}{a} - 6h^2$.`, R`At $y$: $q = -4h^3 + 12h^3 - \frac{2ch}{a} + \frac{d}{a} = \frac{d}{a} - \frac{2ch}{a} + 8h^3$.`, R`Without $y$: $r = h^4 - 4h^4 + \frac{ch^2}{a} - \frac{dh}{a} + \frac{e}{a} = \frac{e}{a} - \frac{dh}{a} + \frac{ch^2}{a} - 3h^4$.`, R`Substitute $h = \frac{b}{4a}$.`] });
  f('qrt-biq', 'If $q = 0$: biquadratic', { w: R`$p^2 - 4r \ge 0$. Ferrari is not needed here.`, ex: R`$y^4 - 5y^2 + 4 = 0$: $y^2 = 1$ or $y^2 = 4$, so $y = \pm 1; \pm 2$`,
    p: [R`Let $z = y^2$: $z^2 + pz + r = 0$ is a quadratic equation.`], err: R`A negative value of $y^2$ gives no real roots.` });
  f('qrt-square', 'Ferrari’s idea: add $t$', { w: R`Equivalent to $y^4 + py^2 + qy + r = 0$ for any $t$.`, ex: R`$y^4 - 15y^2 + 10y + 24 = 0$, $t = 2$: $\left(y^2 - \frac{11}{2}\right)^2 = 4y^2 - 10y + \frac{25}{4}$`,
    p: [R`Expand: $\left(y^2 + \frac{p}{2} + t\right)^2 = y^4 + py^2 + 2ty^2 + \frac{p^2}{4} + pt + t^2$.`, R`From the equation $y^4 + py^2 = -qy - r$. Substitute to get the right side.`, R`The left side is a square for any $t$. It remains to choose $t$ so that the right side is a square too.`] });
  f('qrt-res', 'The cubic equation for $t$', { w: R`$q \ne 0$. Take any root $t > 0$, by Cardano’s formula or through the cosine.`, ex: R`$p = -15$, $q = 10$, $r = 24$: $8t^3 - 120t^2 + 258t - 100 = 0$, and $t = 2$ works`,
    p: [R`$2ty^2 - qy + \left(t^2 + pt + \frac{p^2}{4} - r\right)$ is a quadratic in $y$. It is a perfect square when $t > 0$ and the discriminant is zero.`, R`$q^2 - 8t\left(t^2 + pt + \frac{p^2}{4} - r\right) = 0$. Expand and change the signs.`, R`A positive root always exists: at $t = 0$ the left side is $-q^2 < 0$, and for large $t$ it is positive.`] });
  f('qrt-split', 'Two quadratic equations', { w: R`$t > 0$ is a root of the cubic equation.`, ex: R`$t = 2$, $s = 2$: $y^2 - 2y - 3 = 0$ or $y^2 + 2y - 8 = 0$`,
    p: [R`For this $t$ the right side is a square: $2t\left(y - \frac{q}{4t}\right)^2 = \left(sy - \frac{q}{2s}\right)^2$.`, R`$\left(y^2 + \frac{p}{2} + t\right)^2 = \left(sy - \frac{q}{2s}\right)^2$, so $y^2 + \frac{p}{2} + t = \pm\left(sy - \frac{q}{2s}\right)$.`, 'The plus sign gives the first equation, the minus sign the second.'] });
  f('qrt-ferrari', 'Ferrari’s formula', { w: R`$s = \sqrt{2t}$. Real roots come from the pair with a non-negative number under the root: counting repeated ones, there are $0$, $2$ or $4$.`, ex: R`$y^4 - 15y^2 + 10y + 24 = 0$: $y = \frac{2 \pm 4}{2} = 3; -1$ and $y = \frac{-2 \pm 6}{2} = 2; -4$. Then $x = y - 1$: $2; -2; 1; -5$`,
    p: [R`The discriminant of the first equation: $s^2 - 4\left(\frac{p}{2} + t + \frac{q}{2s}\right) = 2t - 2p - 4t - \frac{2q}{s} = -2p - 2t - \frac{2q}{s}$.`, R`In the second one $\frac{q}{2s}$ has the other sign: $-2p - 2t + \frac{2q}{s}$.`, 'Substitute into the quadratic formula.'],
    err: R`This is $y$, not $x$. At the end: $x = y - \frac{b}{4a}$.` });

  sec('tricen', 'Ceva, Menelaus, Ptolemy', 'The theorems behind olympiad problems and harder exam geometry.');
  f('area-ratio', 'Areas of triangles with a common angle', { w: R`$a$ and $b$ are the sides at the equal angle. The same holds when the angles add up to $180^\circ$.`,
    p: [R`$S_1 = \frac{1}{2}a_1b_1\sin\gamma$, $S_2 = \frac{1}{2}a_2b_2\sin\gamma$.`, R`Divide: the sines and halves cancel. For supplementary angles $\sin(180^\circ - \gamma) = \sin\gamma$.`] });
  f('tri-cevian', 'A cevian divides the area', { w: '$D$ is a point on side $BC$. A median splits the triangle into equal areas.', p: ['Triangles $ABD$ and $ADC$ share the height from $A$.', 'Their areas are in the ratio of the bases $BD$ and $DC$.'] });
  f('ceva', 'Ceva’s theorem', { w: '$AD$, $BE$, $CF$ meet at one point $O$ if and only if this holds.',
    p: [R`$\frac{BD}{DC} = \frac{S_{ABD}}{S_{ADC}} = \frac{S_{OBD}}{S_{ODC}}$, so the differences of areas have the same ratio: $\frac{BD}{DC} = \frac{S_{AOB}}{S_{AOC}}$.`,
      R`Similarly $\frac{CE}{EA} = \frac{S_{BOC}}{S_{AOB}}$ and $\frac{AF}{FB} = \frac{S_{AOC}}{S_{BOC}}$.`, 'Multiply: everything cancels.', R`Conversely, let $AD$ and $BE$ meet at $O$ and let $CO$ meet the side at $F_1$. Then $\frac{AF_1}{F_1B} = \frac{AF}{FB}$, so $F_1 = F$.`] });
  f('menelaus', 'Menelaus’ theorem', { w: 'A line meets $AB$ at $F$, $AC$ at $E$ and the extension of $BC$ at $D$.',
    p: ['Drop perpendiculars to the line from $A$, $B$, $C$: $h_a$, $h_b$, $h_c$.', R`From similar right triangles: $\frac{AF}{FB} = \frac{h_a}{h_b}$, $\frac{BD}{DC} = \frac{h_b}{h_c}$, $\frac{CE}{EA} = \frac{h_c}{h_a}$.`, 'Multiply: everything cancels.'] });
  f('tri-orth', 'The altitudes meet at one point', { f: R`AH_1, \; BH_2, \; CH_3 \; \text{meet at } H`, w: '$H$ is the orthocentre.',
    p: ['Through each vertex draw the line parallel to the opposite side. They form a larger triangle.', 'The parallelograms show that the vertices of the given triangle are midpoints of the sides of the larger one.', 'The altitudes of the given triangle are the perpendicular bisectors of the larger one, and those are concurrent.'] });
  f('bis-len', 'Length of an angle bisector', { w: '$a$, $b$ are the sides at the angle, $m$, $n$ are the parts of the third side.', ex: R`Sides $6$ and $3$, parts $4$ and $2$: $l = \sqrt{18 - 8} = \sqrt{10}$`,
    p: ['Extend the bisector $CL$ to the circumcircle at $K$.', R`Triangles $ACL$ and $KCB$ are similar: the angles at $C$ are equal and $\angle A = \angle K$ as inscribed angles. Hence $l \cdot CK = ab$.`, R`$CK = l + LK$, so $l^2 + l \cdot LK = ab$. By the chord theorem $l \cdot LK = mn$.`] });
  f('ptolemy', 'Ptolemy’s theorem', { w: 'For a cyclic quadrilateral with sides $a, b, c, d$: the product of the diagonals equals the sum of the products of opposite sides.', ex: 'A rectangle: $d^2 = a^2 + b^2$, the Pythagorean theorem',
    p: [R`On the diagonal $AC$ take $K$ with $\angle ABK = \angle DBC$.`, R`Triangles $ABK$ and $DBC$ are similar ($\angle BAK = \angle BDC$ as inscribed): $AK \cdot BD = AB \cdot CD$.`, R`Triangles $KBC$ and $ABD$ are similar too: $KC \cdot BD = BC \cdot AD$.`, R`Add: $(AK + KC) \cdot BD = AC \cdot BD = AB \cdot CD + BC \cdot AD$.`] });
  f('quad-area', 'Area of a quadrilateral from its diagonals', { w: R`For any convex quadrilateral; $\varphi$ is the angle between the diagonals.`, ex: R`Diagonals $6$ and $8$, angle $30^\circ$: $S = 12$`,
    p: ['The intersection point splits the diagonals into $x$, $y$ and $u$, $v$. The quadrilateral consists of four triangles.', R`Supplementary angles have equal sines, so $S = \frac{1}{2}\sin\varphi \cdot (xu + uy + yv + vx)$.`, 'The bracket is $(x + y)(u + v) = d_1 d_2$.'] });

  f('crd-centroid', 'Centroid', { p: [R`The midpoint of $BC$ is $\left(\frac{x_2 + x_3}{2}; \frac{y_2 + y_3}{2}\right)$.`, R`The point $M$ divides the median $2 : 1$ from the vertex: $x_M = \frac{x_1 + 2 \cdot \frac{x_2 + x_3}{2}}{3}$. The same for $y$.`] });
  f('crd-area', 'Area of a triangle from coordinates', { ex: R`$(0; 0)$, $(4; 0)$, $(1; 3)$: $S = \frac{1}{2}|4 \cdot 3 - 1 \cdot 0| = 6$`,
    p: [R`Let $\vec{p}(p_1; p_2)$ and $\vec{q}(q_1; q_2)$ be the side vectors from the first vertex. $S = \frac{1}{2}|\vec{p}||\vec{q}|\sin\varphi$.`, R`$4S^2 = |\vec{p}|^2|\vec{q}|^2 - (\vec{p} \cdot \vec{q})^2 = (p_1^2 + p_2^2)(q_1^2 + q_2^2) - (p_1q_1 + p_2q_2)^2$.`, 'Expand: what remains is $(p_1q_2 - p_2q_1)^2$.'] });

  sec('crd3', 'Coordinates in space', 'The same as in the plane, with a third coordinate.');
  f('c3-dist', 'Distance between points', { ex: R`$A(1; 0; 2)$, $B(3; 2; 3)$: $AB = \sqrt{4 + 4 + 1} = 3$`, p: ['$AB$ is the diagonal of a rectangular box with edges parallel to the axes.', 'Its dimensions are $|x_2 - x_1|$, $|y_2 - y_1|$, $|z_2 - z_1|$.'] });
  f('c3-sphere', 'Equation of a sphere', { w: 'Centre $(a; b; c)$, radius $R$.', p: ['A sphere is the set of points at distance $R$ from the centre. Write the distance and square it.'] });
  f('c3-dot', 'Dot product and angle', { w: 'The vectors are perpendicular when the numerator is zero.',
    p: [R`Draw the vectors from one point. By the cosine rule $|\vec{a} - \vec{b}|^2 = |\vec{a}|^2 + |\vec{b}|^2 - 2|\vec{a}||\vec{b}|\cos\varphi$.`, R`In coordinates the left side is $|\vec{a}|^2 + |\vec{b}|^2 - 2(x_1x_2 + y_1y_2 + z_1z_2)$.`, R`Compare: $|\vec{a}||\vec{b}|\cos\varphi = x_1x_2 + y_1y_2 + z_1z_2$.`] });
  f('c3-plane', 'Equation of a plane', { w: R`$\vec{n}(A; B; C)$ is a vector perpendicular to the plane.`,
    p: [R`Let $M_0(x_0; y_0; z_0)$ be a point of the plane. A point $M$ lies in it when $\overrightarrow{M_0M} \perp \vec{n}$.`, 'The dot product is zero: $A(x - x_0) + B(y - y_0) + C(z - z_0) = 0$.', 'Expand and call the constant $D$.'] });
  f('c3-point-plane', 'Distance from a point to a plane', { ex: R`From $(3; 0; 0)$ to $2x - y + 2z = 0$: $d = \frac{6}{3} = 2$`,
    p: ['Let $M(x_0; y_0; z_0)$ be the given point and $K(x_1; y_1; z_1)$ any point of the plane.', R`The distance is the projection of $\overrightarrow{KM}$ onto the normal: $d = \frac{|\overrightarrow{KM} \cdot \vec{n}|}{|\vec{n}|}$.`, 'The numerator is $A(x_0 - x_1) + B(y_0 - y_1) + C(z_0 - z_1) = Ax_0 + By_0 + Cz_0 + D$, because $K$ lies in the plane.'] });

  f('proj-area', 'Area of a projection', { w: R`$\varphi$ is the angle between the plane of the polygon and the plane of projection.`, ex: R`Area of a section: $S = \frac{S'}{\cos\varphi}$`,
    p: [R`Take a triangle with side $a$ on the line where the planes meet: its height $h$ projects to $h\cos\varphi$.`, R`By the theorem of three perpendiculars this segment is the height of the projection. $S' = \frac{1}{2}a \cdot h\cos\varphi = S\cos\varphi$.`, 'Any polygon can be cut into such triangles.'] });
  f('sim-vol', 'Similar solids', { w: '$k$ is the similarity ratio: all lengths differ by this factor.', ex: 'A sphere of twice the radius has $8$ times the volume', pt: 'Why it is so',
    p: ['A cube with edge $a$ becomes a cube with edge $ka$: the face is $k^2a^2$, the volume is $k^3a^3$.', 'Build a solid from smaller and smaller cubes: the ratio stays the same.'] });
})();
