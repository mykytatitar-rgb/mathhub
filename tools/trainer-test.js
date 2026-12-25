/* Тренажер «Мерзляк» у «Моє»: чи правильно він судить відповідь і коли
   просить повторити задачу.

   Запуск:  node tools/trainer-test.js */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
vm.createContext(ctx);
['share/engine/plot.js', 'assets/js/trainer.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f }); });
var T = ctx.Trainer, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b, m) { a = JSON.stringify(a); b = JSON.stringify(b); ok(a === b, m + (a === b ? '' : '   (є ' + a + ', має бути ' + b + ')')); }

/* Відповідь у книжці · що набрали · що каже тренажер. */
function says(answer, typed, want, o) {
  var c = T.expect(answer, o), r = c ? T.check(c, typed).r : 'сам';
  ok(r === want, answer + ' ← «' + typed + '»: ' + r + (r === want ? '' : '   (має бути ' + want + ')'));
}

console.log('• Число й корені');
says('$x=3$', '3', 'ok'); says('$x=3$', 'х = 3', 'ok'); says('$x=3$', '4', 'no'); says('$x=-\\frac{5}{8}$', '-5/8', 'ok'); says('$x=-\\frac{5}{8}$', '−0,625', 'ok');
says('$x=\\frac{19}{34}$', '0,56', 'near'); says('$x=\\frac{19}{34}$', '19/34', 'ok'); says('$2^{171}$', '2^171', 'ok'); says('$2^{171}$', '2^170', 'no');
says('$-4;\\ 4$', '4; -4', 'ok'); says('$-4;\\ 4$', '±4', 'ok'); says('$-4;\\ 4$', '4 і -4', 'ok'); says('$-4;\\ 4$', '4, -4', 'ok'); says('$-4;\\ 4$', 'x1 = 4, x2 = -4', 'ok'); says('$-4;\\ 4$', '4 або −4', 'ok');
says('$-4;\\ 4$', '4', 'part'); says('$-4;\\ 4$', '4; 5', 'no'); says('$-4;\\ 4$', '4; -4; 0', 'no'); says('$7$ або $-7$', '7; -7', 'ok'); says('$\\pm 7$', '-7; 7', 'ok');
says('$0;\\ -5$', '0;-5', 'ok'); says('$x=3$', '', 'bad'); says('$x=3$', 'три', 'bad'); says('$x=1\\frac{1}{2}$', '1,5', 'ok');
console.log('• Коренів немає, будь-яке число');
says('коренів немає', 'немає', 'ok'); says('коренів немає', 'Коренів немає.', 'ok'); says('коренів немає', '∅', 'ok'); says('коренів немає', '0', 'no'); says('$x=3$', 'немає', 'no');
says('$x$ — будь-яке число', 'будь-яке', 'ok'); says('$b$ — будь-яке число', 'всі числа', 'ok'); says('$x$ — будь-яке число', '0', 'no'); says('коренів немає', 'будь-яке', 'no');
console.log('• Вираз: байдуже, як записаний, — аби той самий');
says('$-7a^{14}b^{10}$', '-7a^14b^10', 'ok'); says('$-7a^{14}b^{10}$', '−7b¹⁰a¹⁴', 'ok'); says('$-7a^{14}b^{10}$', '7a^14b^10', 'no'); says('$x^{n+5}-x^{n+1}$', 'x^(n+5) - x^(n+1)', 'ok');
says('$3m^{2}n$ і $2mn^{3}$', '3m^2n', 'сам'); says('$5x^{n+1}$', 'x^n (x^(n+4)+2x)+x(3x^n-x^(2n+3))', 'form'); says('$a^{64}-b^{64}$', 'a^64-b^64', 'ok'); says('$\\frac{1}{3}m^{26}n^{28}$', 'm^26n^28/3', 'ok'); says('$2a$', '2', 'no');
console.log('• На множники: рівне — ще не все, має бути добуток');
var F = { factor: true };
says('$(x-1)(x-4)$', '(x-4)(x-1)', 'ok', F); says('$(x-1)(x-4)$', '(1-x)(4-x)', 'ok', F); says('$(x-1)(x-4)$', 'x^2-5x+4', 'form', F); says('$(x-1)(x-4)$', '(x-1)(x+4)', 'no', F);
says('$(x-1)(x+3)(x^2+2x+3)$', '(x^2+2x-3)(x^2+2x+3)', 'form', F); says('$(a-2b)(a+b)^{2}$', '(a-2b)(a+b)(a+b)', 'ok', F); says('$x^{n}(x^{3}+1)$', 'x^n(x^3+1)', 'ok', F); says('$x^{n}(x^{3}+1)$', 'x^(n+3)+x^n', 'form', F);
says('$-16\\cdot 3^{n}$', '-16*3^n', 'ok', F);
var ask = function (q, a, typed) { return T.check(T.wants({ q: q }, { a: a }), typed).r; };
same([ask('Винесіть за дужки спільний множник', '$x(x+1)$', 'x^2+x'), ask('Подайте у вигляді добутку', '$x(x+1)$', 'x(x+1)')], ['form', 'ok'], 'винести за дужки — теж добуток');
same([ask('Подайте у вигляді суми квадратів', '$(a-1)^2+(2a)^2$', '5a^2-2a+1'), ask('Подайте число у вигляді дробу', '$\\frac{4^2}{16}$', '1'), ask('Подайте у вигляді суми квадратів', '$(a-1)^2+(2a)^2$', '5a^2')], ['look', 'look', 'no'], 'просили саме такий запис: рівне — а далі звірити очима'); says('$2(x-y)$', '2x-2y', 'form', F); says('$y^{n-2}(y^{4}-1)$', 'y^(n-2)(y-1)(y+1)(y²+1)', 'ok', F);
console.log('• Порівняти, точка, а решта — на совість');
says('$3^{200}>2^{300}$', '>', 'ok'); says('$3^{200}>2^{300}$', '<', 'no'); says('$3^{200}>2^{300}$', '3^200 > 2^300', 'ok'); says('$31^{11}<17^{14}$', 'менше', 'ok');
says('$(3;\\ -2)$', '(3; -2)', 'ok'); says('$(3;\\ -2)$', 'x=3; y=-2', 'ok'); says('$(3;\\ -2)$', '(-2; 3)', 'no'); says('$(0;\\ 1);\\ (2;\\ 3)$', '(2;3), (0;1)', 'ok'); says('$(0;\\ 1);\\ (2;\\ 3)$', '(2;3)', 'part');
says('якщо $a=0$, то коренів немає; якщо $a\\ne 0$, то $x=\\frac{1}{a}$', '1/a', 'сам'); says('', '1', 'сам');  says('так, при $n=12$', '12', 'сам');
says('$(3;\\ -2)$', 'x=3, y=-2', 'ok'); says('$(3;\\ -2)$', '3; -2', 'ok'); says('$(3;\\ -2)$', 'x=3', 'bad');
says('$a=3$, $b=-\\frac{1}{2}$', 'a=3, b=-0,5', 'ok'); says('$a=3$, $b=-\\frac{1}{2}$', 'b = -1/2; a = 3', 'ok'); says('$a=3$, $b=-\\frac{1}{2}$', 'а=3 і в=-1/2', 'ok'); says('$a=3$, $b=-\\frac{1}{2}$', '3; -1/2', 'ok');
says('$a=3$, $b=-\\frac{1}{2}$', '-1/2; 3', 'no'); says('$a=3$, $b=-\\frac{1}{2}$', 'a=3', 'part'); says('$a=3$, $b=-\\frac{1}{2}$', 'a=3, b=1', 'no'); says('$a=3$, $b=-\\frac{1}{2}$', 'a=три', 'bad'); says('$a=3$, $b=-\\frac{1}{2}$', '3', 'bad'); says('$a=3$, $b=2c$', 'a=3', 'сам');
says('$a=3$, $b=1$', 'a=3, b=1, c=5', 'no'); says('$a=3$, $b=1$', 'a=5, a=3, b=1', 'bad'); says('пряма $x=2$ і пряма $y=1$', '2', 'сам');
ok(/\(3; −2\)/.test(T.check(T.expect('$(3;\\ -2)$'), 'x').say) && /a = 3, b = −2/.test(T.check(T.expect('$a=3$, $b=1$'), '3').say), 'не прочитав — показує, як записати саме таку відповідь');
ok(/ще не всі/.test(T.check(T.expect('$-4;\\ 4$'), '4').say) && /добуток/.test(T.check(T.expect('$(x-1)(x-4)$', F), 'x^2-5x+4').say) && /далі/.test(T.check(T.expect('$(x-1)(x+3)(x^2+2x+3)$', F), '(x^2+2x-3)(x^2+2x+3)').say) &&
  /точн/.test(T.check(T.expect('$x=\\frac{19}{34}$'), '0,56').say) && /коротше/.test(T.check(T.expect('$5x$'), '2x+3x+x-x').say), 'і каже, що саме не так');

console.log('• Множини');
['{0, 1}', '0; 1', '{1; 0}', '{0,1}', '0,1', 'A = {0, 1}', '{0, 1, 1}', '{0, 2/2}'].forEach(function (s) { says('$\\{0, 1\\}$', s, 'ok'); });
says('$\\{0, 1\\}$', '{0}', 'part'); says('$\\{0, 1\\}$', '{0, 2}', 'no'); says('$\\{0, 1\\}$', '∅', 'no'); says('$\\{0, 1\\}$', 'щось', 'bad'); says('$A=\\{\\frac{1}{7}, \\frac{2}{7}\\}$', '{2/7, 1/7}', 'ok'); says('$\\{1{,}5\\}$', '{1,5}', 'ok');
says('$0;\\ 1$', '{0; 1}', 'ok'); says('$0;\\ 1$', '0,1', 'no');
says('$\\varnothing$', '∅', 'ok'); says('$\\varnothing$', '{}', 'ok'); says('$\\varnothing$', 'порожня множина', 'ok'); says('$\\varnothing$', '{∅}', 'no'); says('$\\varnothing$', '{0}', 'no'); says('коренів немає', '{}', 'ok');
says('$\\{$м, а, т, е, и, к$\\}$', '{к, и, е, т, а, м}', 'ok'); says('$\\{$м, а, т$\\}$', 'М А Т', 'ok'); says('$\\{$м, а, т$\\}$', '{м, a, т, а}', 'ok'); says('$\\{$м, а, т$\\}$', '{м, а}', 'part'); says('$\\{$м, а, т$\\}$', '{м, а, х}', 'no'); says('$\\{$м, а, т$\\}$', 'мат', 'no');
ok(/\{1, 2, 3\}/.test(T.check(T.expect('$\\{0, 1\\}$'), 'щось').say), 'не прочитав множину — показує, як її записати');
console.log('• Вибір із двох');
says('так', 'так', 'ok'); says('так', 'Ні', 'no'); says('ні', 'ні', 'ok'); says('ні', 'так', 'no'); says('так', '5', 'bad');
says('$5\\in\\mathbb{N}$', '∈', 'ok'); says('$5\\in\\mathbb{N}$', '∉', 'no'); says('$0\\notin\\mathbb{N}$', '∉', 'ok'); says('$0\\notin\\mathbb{N}$', '∈', 'no'); says('$0\\notin E(f)$', 'не належить', 'ok'); says('$3\\in D(f)$', 'належить', 'ok');
same([T.choices(T.expect('так')), T.choices(T.expect('$0\\notin\\mathbb{N}$')), T.choices(T.expect('$x=3$')), T.choices(null)], [['так', 'ні'], ['∈', '∉'], null, null], 'де вибір із двох — сторінка дає кнопки');
says('$x\\in(1;3)$', '∈', 'сам'); says('$x\\in[1;3)$', '∈', 'сам');

console.log('• Коли повторити');
var D = '2026-12-23', r = {};
function mark(n, how, day) { r = T.mark(r, n, how, day || D); return r; }
mark('1.1', 'ok');
same(T.due({ 'a8.1': { t: r } }, '2027-12-23'), [], 'розвʼязали самі — повторювати нічого');
mark('1.2', 'no'); mark('1.3', 'hint');
same(T.due({ 'a8.1': { t: r } }, D), [], 'того самого дня — ні');
same(T.due({ 'a8.1': { t: r } }, '2026-12-24'), [{ id: 'a8.1', n: '1.2' }], 'не вийшло — вже завтра');
same(T.due({ 'a8.1': { t: r } }, '2026-12-26'), [{ id: 'a8.1', n: '1.2' }, { id: 'a8.1', n: '1.3' }], 'з підказкою — за три дні; давніше — перше');
mark('1.2', 'ok', '2026-12-24');
same(T.due({ 'a8.1': { t: r } }, '2026-12-30'), [{ id: 'a8.1', n: '1.3' }], 'вийшло з другого разу — ще раз за тиждень, а не завтра');
same(T.due({ 'a8.1': { t: r } }, '2026-12-31').map(function (x) { return x.n; }), ['1.3', '1.2'], 'за тиждень — просить');
mark('1.2', 'ok', '2026-12-31');
same(T.due({ 'a8.1': { t: r } }, '2028-01-01').map(function (x) { return x.n; }), ['1.3'], 'двічі самі — досить');
mark('1.2', 'no', '2027-01-05');
same(T.due({ 'a8.1': { t: r } }, '2027-01-06').map(function (x) { return x.n; }), ['1.3', '1.2'], 'знову не вийшло — знову завтра');
same(T.stat({ t: r }), { ok: 1, hint: 1, no: 1, seen: 3 }, 'скільки пройдено й скільки самі');
same(T.stat(null), { ok: 0, hint: 0, no: 0, seen: 0 }, 'ще не починали');
var clean = T.mark(r, '1.1', '', D);
ok(!('1.1' in clean) && '1.1' in r, 'позначку можна зняти, і старий запис при цьому не псується');
var P = { ts: [{ n: '1.1' }, { n: '1.2', home: 1 }, { n: '1.3' }, { n: '1.4' }, { n: '1.5', home: 1 }] };
same([T.next(P, { t: r }), T.next(P, null), T.next({ ts: [{ n: '1.1' }] }, { t: r })], ['1.4', '1.1', null], 'далі — перша, якої ще не брали');
same(['1.1', '1.2', '1.3', '1.4', '1.5'].map(function (n) { return T.twin(P, n); }), ['1.2', '1.1', null, '1.5', '1.4'], 'схожа задача: класна й домашня — пара');

same(['$x>1$', '$1<x\\le 7$', '$-3<x<1$', '$x\\ge 2$'].map(function (a) { return T.expect(a); }), [null, null, null, null], 'проміжок — не «більше чи менше»: судить людина');
same(T.expect('$\\{\\{1\\},\\ 2\\}$'), null, 'множина в множині — не перелік букв: судить людина');
console.log('• Слово серед інших — ще не відповідь');
same(['усі непарні числа й число 2', 'усі натуральні числа, крім 1', 'множина всіх квадратів', 'промінь, відрізок, точка або порожня множина', 'область значень — усі цілі числа', 'ні, таких значень не існує'].map(function (a) { return T.expect(a); }), [null, null, null, null, null, null], '«усі» чи «немає» всередині довшої відповіді: судить людина');
same(['$b$ — будь-яке число', 'усі числа', 'довільне', 'коренів немає', 'Границі не існує', 'порожня множина', 'жодної'].map(function (a) { var c = T.expect(a); return c && c.k; }), ['all', 'all', 'all', 'none', 'none', 'none', 'none'], 'а коли це і є відповідь — звіряємо');
console.log('• Дії з множинами');
says('$A\\cap B=\\{11, 31\\}$', '{31; 11}', 'ok'); says('$\\{11, 31\\}$', 'A ∩ B = {11, 31}', 'ok'); says('$\\{11, 31\\}$', 'A \\cap B = {11}', 'part'); says('$A\\setminus B=\\{1\\}$', 'A∖B={2}', 'no');
says('$A\\cap B=\\varnothing$', '∅', 'ok'); says('$\\varnothing$', 'A ∩ B = ∅', 'ok'); says('$A\\cap B=\\varnothing$', '{1}', 'no'); says('$A\\cup B=\\{1, 2\\}$', '∅', 'no');
says('$\\{(2;\\ 3)\\}$', '(2; 3)', 'ok'); says('$\\{(2;\\ 3)\\}$', '{(2; 3)}', 'ok'); says('$\\{(2;\\ 3)\\}$', 'x=2, y=3', 'ok'); says('$\\{(2;\\ 3)\\}$', '{(3; 2)}', 'no');
same(['$\\varnothing,\\ \\{1\\},\\ \\{2\\},\\ \\{1, 2\\}$', '$B\\subset C\\subset A$, $B\\subset C\\subset D$', '$\\{(x;y)\\mid y=x\\}$', '$\\{x\\mid x=12n,\\ n\\in\\mathbb{N}\\}$', '$A=\\{x\\mid x\\in\\mathbb{N}\\}$'].map(function (a) { return T.expect(a); }), [null, null, null, null, null], 'перелік підмножин, два ланцюжки, множина за ознакою — судить людина');
says('необхідно', 'Необхідно', 'ok'); says('необхідно', 'достатньо', 'no'); says('достатньо', 'достатньо', 'ok'); says('достатньо', '5', 'bad'); says('необхідно й достатньо', 'необхідно', 'сам');
says('$B$', 'B', 'ok'); says('$B$', 'в', 'ok'); says('$B$', 'A', 'no'); says('$A$', 'А', 'ok'); says('$B$', 'так', 'bad');
same(['необхідно', '$B$'].map(function (a) { return T.choices(T.expect(a)); }), [['необхідно', 'достатньо'], ['A', 'B']], 'і тут — кнопки');
console.log('• Кого більше');
['перших більше', 'порівну', 'других більше'].forEach(function (a, i, all) { same(T.choices(T.expect(a)), all, 'три кнопки: ' + a); says(a, a, 'ok'); says(a, all[(i + 1) % 3], 'no'); });
['C, A, B, D', 'CABD', 'C ⊃ A ⊃ B ⊃ D', 'c a b d', 'С А В D', 'D ⊂ B ⊂ A ⊂ C', 'C \\supset A \\supset B \\supset D'].forEach(function (s) { says('$C\\supset A\\supset B\\supset D$', s, 'ok'); });
says('$C\\supset A\\supset B\\supset D$', 'D, B, A, C', 'no'); says('$C\\supset A\\supset B\\supset D$', 'C ⊂ A ⊂ B ⊂ D', 'no'); says('$C\\supset A\\supset B\\supset D$', 'C, A', 'bad');
ok(/C ⊃ A/.test(T.check(T.expect('$C\\supset A\\supset B\\supset D$'), '5').say), 'не прочитав порядок — показує, як записати');
same(['{{1}}', '{1}', '{0, {1}}', '1'].map(function (s) { return T.check(T.expect('$\\{1\\}$'), s).r; }), ['no', 'ok', 'no', 'ok'], '{1} і {{1}} — різні множини');
same(T.expect('$2^{5}<3^{4}$').k, 'sign', 'порівняння двох чисел — так');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
