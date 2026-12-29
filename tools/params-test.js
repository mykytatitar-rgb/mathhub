#!/usr/bin/env node
/* Літера в формулі, яку веде повзунок: node tools/params-test.js

   29.12.2026: «цей пучок прямих що ти зробив вище на дошці можна робити?» — y = (a − 1)x казало
   «Невідоме позначення «a»», і a доводилось рахувати в голові, повертаючи пряму на градуси. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');

let passed = 0, failed = 0;
function ok(cond, what) { if (cond) { passed++; return; } failed++; console.log('  ✗ ' + what); }
function same(got, want, what) { ok(JSON.stringify(got) === JSON.stringify(want), what + '\n     вийшло ' + JSON.stringify(got) + '\n     має бути ' + JSON.stringify(want)); }

const ctx = { Math }; ctx.window = ctx;
['frac', 'plot', 'relation', 'locus', 'planesys', 'params'].forEach((n) => vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine', n + '.js'), 'utf8'), ctx, { filename: n + '.js' }));
const { Plot, Params } = ctx;
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);
const letters = (up, ...rows) => Params.letters(rows.map((r) => (typeof r === 'string' ? { ex: r } : r)), up).join();

/* ---------- Котрі літери ведуть ---------- */
same(letters('y', 'x|x|+2', '(a-1)x'), 'a', 'пучок: a');
same(letters('y', 'kx+b'), 'b,k', 'y = kx + b: обидві');
same(letters('y', 'x^2', '2sin x + π - e^x'), '', 'сталі, функції й сам x — не параметри');
same(letters('a', { ex: '√(x+a) = x', rel: 1 }), '', 'a на вертикальній осі — її веде пряма a = …');
same(letters('y', { ex: 'x^2+y^2 = a', rel: 1 }), 'a', 'коло з радіусом-літерою');
same(letters('a', { ex: 'x^2 = a+b', rel: 1 }), 'b', 'друга літера, коли a вже на осі');
same(letters('a', { ex: 'x^2-1', n: 'a' }, { ex: 'ax', n: 'y' }), '', 'a — назва функції поруч');
same(letters('y', 'sen(x)'), '', 'описка — не три повзунки s, e, n');
same(letters('y', '(a-'), '', 'недописане');
same(letters('y', '(а-1)х'), 'a', 'набрано українськими літерами');

/* ---------- Літера → число ---------- */
[['x|x| - (a-1)x + 2', 1 + 2 * Math.SQRT2], ['(a-1)x', 1], ['a(x-3)+2', -0.5], ['x^a', -0.5], ['a^x', 2.5], ['log_a x', 3], ['√(x-a)', -2], ['|x-a|/(x+a)', 1.25],
  ['sin(ax)', -3], ['e^(-ax)', 0.3], ['ax^2 - 2ax - 3', 0.1], ['2^(x-a)', -7], ['(x-a)^2', -1e-5]].forEach(([ex, a]) => {
  const f = Plot.compile(Params.put(ex, { a })).f, g = Plot.expr(ex).f;
  ok([-3.7, -1.2, 0.4, 1.3, 2.9, 5.2].every((x) => { const v = g({ x, a }), w = f ? f(x) : NaN; return isNaN(v) ? isNaN(w) : near(v, w, 1e-9 * (1 + Math.abs(v))); }), ex + ' при a = ' + a + ': ' + Params.put(ex, { a }));
});
same(Params.put('x^2 + y^2 <= a', { a: 9 }), 'x² + y² <= 9', 'умова лишається умовою');
same(Params.put('(a-1)x', {}), '(a − 1)x', 'числа немає — літера стоїть');
same(Params.put('(a-', { a: 1 }), '(a-', 'недописане — як є');

/* ---------- Скільки розвʼязків ---------- */
const eq = (...exs) => Params.equation(exs.map((ex) => (typeof ex === 'string' ? { ex } : ex)));
same([eq('x|x|+2', '(a-1)x'), eq('x^2+ax+1'), eq('x', 'ax', 'x^2'), eq({ ex: 'x^2', op: '>' }, 'ax'), eq({ ex: 'x^2+y^2 = a', rel: 1 }), eq({ ex: 'x^2', tu: [30, 0, 0] }, 'ax'), eq()],
  ['x|x|+2 = (a-1)x', 'x^2+ax+1 = 0', '', '', '', '', ''], 'двоє — спільні точки, одна — нулі; трьох, нерівностей і повернутих не рахуємо');
const C = Params.counts('x|x|+2 = (a-1)x', 'a'), T = 1 + 2 * Math.SQRT2;
same([Params.at(C, 3), Params.at(C, T), Params.at(C, T + 1e-12), Params.at(C, 5)], [1, 2, 2, 3], 'задача зі скріна: 1, 2, 3');
ok(Params.stops(C).length === 1 && near(Params.stops(C)[0], T), 'межа — 1 + 2√2');
same(Params.counts('x^2 = b + ax', 'a'), [], 'лишилась ще одна літера — не порахувати');
same(Params.counts('x^2 = ', 'a'), [], 'недописане');
ok(isNaN(Params.at([], 3)), 'немає таблиці — немає й числа');

/* З якого числа починати: де розвʼязків найбільше, ціле, не впритул до межі. */
const start = (e) => Params.start(Params.counts(e, 'a'));
same([start('x|x|+2 = (a-1)x'), start('x^2+ax+1 = 0'), start('ax^2 = 0'), start('|x^2-4x| = a'), Params.start([])], [4, 3, 1, 1, 1], 'починаємо з наочного: у задачі зі скріна a = 4 — корені 1 і 2');
same([start('x^2 = a - 0,3'), start('x^2 = a - 0,95')], [1, 2], 'впритул до межі не стаємо');
const thin = start('|x^2-1| = 3a'); ok(thin > 0 && thin < 1 / 3, 'цілого всередині немає — все одно там, де їх найбільше: ' + thin);

/* ---------- Рівняння ↔ два графіки ---------- */
const split = (ex, up) => (Params.split(ex, up || 'a') || []).join(' | ');
same(split('x|x| = ax - x - 2'), 'x|x| + 2 | (a − 1)x', 'задача зі скріна: число — до кривої, x — за дужки, і центр пучка — початок координат');
same([split('x^2 = 3x + 2ax'), split('ax + 1 = |x|'), split('x^2 = ax^2 - x + 1'), split('x^2 = 5 - ax')], ['x² | (2a + 3)x', 'ax | |x| − 1', 'x² − 1 | ax² − x', 'x² − 5 | −ax'], 'так само — з іншими числами й на другому боці');
same(split('|x-a| = x + 2'), '|x − a| | x + 2', 'число при самій функції — не чіпаємо');
same(split('|x^2-4x| = a'), '|x² − 4x| | a', 'праворуч сама літера');
same(split('x^2 + ax + 1 = 0'), 'x² + 1 | −ax', 'праворуч нуль — переносимо доданки з літерою');
same(split('x^2 - ax = a - 3'), 'x² + 3 | ax + a', 'літера з обох боків — теж');
same(split('ax^2 = 0'), 'ax² | 0', 'без літери нічого не лишається — як є');
same([split('x^2+y^2 = 9', 'y'), split('x^2+y^2 = ax'), split('x^2 = 4', ''), split('√(x+a) > x'), split('x^2 = '), split('a = 3')], ['', '', '', '', '', ''], 'двома графіками не робимо: крива, без літери, нерівність, недописане, без x');
['x|x| = ax-x-2', 'x^2 = 3x+2ax', '2 - ax = |x|', 'x^2+ax+1 = 0', 'x^2-ax = a-3', '|x-a| + |x+1| = 3 - ax', 'a(x-1) - (x-a) = x^2'].forEach((ex) => {
  const [l, r] = Params.split(ex, 'a').map((s) => Plot.expr(s).f), [p, q] = Plot.parts(ex).map((s) => Plot.expr(s.s).f);
  const k = (e) => l(e) - r(e), n = (e) => p(e) - q(e);
  ok([[1.3, 2], [-2.1, -1], [0.4, 5]].every(([x, a]) => near(Math.abs(k({ x, a })), Math.abs(n({ x, a })), 1e-9)), ex + ' → ті самі корені');
});
same(Params.join(['x|x|', 'ax-x-2']), 'x|x| = ax-x-2', 'і назад');

/* ---------- Пучок: точка, крізь яку йдуть усі ---------- */
const centre = (ex, l, env) => { const c = Params.centre(ex, l || 'a', env || {}); return c && c.join(); };
same([centre('(a-1)x'), centre('ax-3a+2'), centre('ax-x-2'), centre('√a(x-1)'), centre('x/a')], ['0,0', '3,2', '0,-2', '1,0', '0,0'], 'центр');
same([centre('2x+a'), centre('2x+a^2'), centre('ax^2'), centre('|x-a|'), centre('3'), centre('(a-')], [null, null, null, null, null, null], 'паралельні, криві, стала — не пучок');
same([centre('kx+b', 'k', { b: 4 }), centre('kx+b', 'b', { k: 2 })], ['0,4', null], 'y = kx + b: з k — пучок, з b — паралельні');
same(centre('ax + a^2'), null, 'прямі без спільної точки');

/* ---------- Лінію ведуть рукою: крізь точку (x; y) ---------- */
const lead = (ex, a, x, y, l, env) => Params.lead(ex, l || 'a', { a, ...env }, x, y);
ok(near(lead('(a-1)x', 5, 2, 6), 4), 'пряма крізь (2; 6) — a = 4');
ok(near(lead('x^2+a', 0, 2, 1), -3), 'парабола крізь (2; 1)');
ok(near(lead('a^2x', 1, 1, 4), 2, 1e-6), 'квадрат — найближче значення, а не −2');
ok(near(lead('kx+b', 0, 2, 9, 'k', { k: 1, b: 1 }), 4), 'друга літера стоїть');
same([lead('(a-1)x', 5, 0, 6), lead('a^2x', 1, 1, -4), lead('√a', 1, 1, -2), lead('(a-1)x', 5, 1e-9, 6)], [5, 1, 1, 5], 'над самим центром чи там, куди лінії не дійти, — лишається, де була');

console.log(failed ? '\n' + passed + ' пройдено, ' + failed + ' не пройдено' : '✓ params: ' + passed + ' перевірок');
process.exit(failed ? 1 : 0);
