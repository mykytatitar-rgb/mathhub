#!/usr/bin/env node
/* Поворот функції: node tools/turn-test.js

   24.12.2026: «мати змогу крутити функцію як хочу, повернути на градуси як хочу».

   Пряма після повороту лишається функцією — міняється формула (k = tg α); решта кривих повертається як малюнок. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');

let passed = 0, failed = 0;
function ok(cond, what) { if (cond) { passed++; return; } failed++; console.log('  ✗ ' + what); }
function same(got, want, what) { ok(JSON.stringify(got) === JSON.stringify(want), what + '\n     вийшло ' + JSON.stringify(got) + '\n     має бути ' + JSON.stringify(want)); }

const ctx = { Math }; ctx.window = ctx;
['frac', 'plot', 'turn'].forEach((n) => vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine', n + '.js'), 'utf8'), ctx, { filename: n + '.js' }));
const { Plot, Turn } = ctx;

const W = { xa: -5, xb: 5, ya: -3, yb: 7 };
const fn = (ex) => Plot.compile(ex).f;
const row = (ex, tu) => (tu ? { ex, tu } : { ex });
const of = (ex, tu, w) => Turn.of(row(ex, tu), fn(ex), w || W);
// число, як його пише дошка: корені з трьох — точно, решта — до тисячних
const num = (v) => {
  for (const [p, s] of [[0, ''], [3, '3'], [1, '1']]) for (const q of [1, 2, 3]) if (p && Math.abs(v - (p - q * Math.sqrt(3))) < 1e-9) return s + ' − ' + (q > 1 ? q : '') + '√3';
  return String(Math.round(v * 1000) / 1000).replace('.', ',').replace('-', '−');
};
/** Повернути рядок до кута deg і сказати, що вийшло: формула, кут, центр. */
function to(ex, deg, tu) { const r = Turn.to(row(ex, tu), fn(ex), W, deg, num); return { ...r, of: of(r.ex, r.tu) }; }
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-9);

console.log('\nЩо крутиться');
same([of('x+3'), of('0,5x'), of('4')].map((t) => t.line), [true, true, true], 'пряма — і похила, і горизонтальна');
same(['x^2', '|x|', 'x+|x|', '1/x', 'sin x', 'x^3/x^2', '(x^2-25)/(x-5)', '√x'].map((ex) => of(ex).line), Array(8).fill(false), 'решта — криві; пряма з проколом — теж: її прокол має лишитись');
ok(Turn.of({ ex: 'x+1', op: '>' }, fn('x+1'), W) === null && Turn.of({ ex: 'x^2+y^2=9', rel: 1 }, null, W) === null && Turn.of({ ex: 'x+' }, undefined, W) === null, 'нерівність, рівняння й недописане — ні');

console.log('Кут нахилу');
same([['x', 45], ['-x', 135], ['0x+2', 0], ['√3*x', 60], ['x/√3', 30], ['-√3*x+1', 120]].map(([ex]) => Turn.say(of(ex).deg)), ['45°', '135°', '0°', '60°', '30°', '120°'], 'кут до додатного напряму осі x');
same([2, 0.5, -10].map((k) => Turn.say(of(k + 'x').deg)), ['63,4°', '26,6°', '95,7°'], 'не ціле — з десятими');
same([Turn.say(-30), Turn.say(12.04), Turn.say(-0.04)], ['−30°', '12°', '0°'], 'мінус — справжній, зайвих нулів немає');

console.log('Пряма: формула за кутом');
same(to('x+3', 60).ex, '√3·x + 3', '60° — точно, вільний член той самий: крутиться навколо точки на осі y');
same([30, 45, 0, 120, 135, 150].map((d) => to('x+3', d).ex), ['√3/3·x + 3', 'x + 3', '3', '−√3·x + 3', '−x + 3', '−√3/3·x + 3'], 'табличні кути — точно');
same([to('x+3', 37).ex, to('x', 100).ex, to('2x', 1).ex], ['0,754x + 3', '−5,671x', '0,017x'], 'решта — до тисячних');
same(to('x-2', 60).ex, '√3·x − 2', 'відʼємний вільний член');
same([to('x+3', 225).ex, to('x+3', -45).ex, to('x+3', 180).ex], ['x + 3', '−x + 3', '3'], 'пряма на 180° — та сама пряма');
{
  const wrong = [];
  for (let d = 0; d < 180; d++) {
    const r = to('x+3', d);
    if (Turn.say(r.of.deg) !== d + '°' || !near(fn(r.ex)(0), 3, 1e-3)) wrong.push(d + '° → ' + r.ex);
  }
  same(wrong, [], 'кожен цілий кут читається з формули назад тим самим, а центр стоїть');
}
{
  let r = { ex: 'x+3' };
  for (let i = 1; i <= 400; i++) r = Turn.to(r, fn(r.ex), W, (45 + i * 7) % 180, num);
  ok(near(r.tu[1], 0) && near(r.tu[2], 3), 'скільки не крути — центр на місці: ' + JSON.stringify(r.tu));
}

console.log('Прямовисна');
{
  const r = to('2x+3', 90);
  ok(r.tu[0] === 90 && r.tu[1] === 0 && r.tu[2] === 3 && r.of.line && r.of.deg === 90, 'на 90° — прямовисна крізь свій центр: ' + JSON.stringify(r));
  const back = Turn.to(r, fn(r.ex), W, 45, num);
  ok(back.ex === 'x + 3' && !back.tu[0], 'і назад — знову функція, центр той самий: ' + back.ex);
  same(Turn.to(row('x+3'), fn('x+3'), W, 270, num).tu, [90, 0, 3], '270° — теж прямовисна');
}

console.log('Центр прямої');
same(of('x+3').at, [0, 3], 'точка на осі y');
same(of('x+20', null, { xa: -25, xb: -5, ya: -3, yb: 12 }).at, [-15, 5], 'її не видно — середина видимої частини, у цілому x');
same(of('x+3', [0, 2, 5]).at, [2, 5], 'обраний раніше — лишається');
same(of('x+3', [0, 2, 6]).at, [0, 3], 'формулу переписали — старий центр уже не на прямій, тож типовий');
{
  const r = to('x+1', 60, [0, 2, 3]);
  ok(r.ex === '√3·x + 3 − 2√3' && near(fn(r.ex)(2), 3), 'навколо (2; 3) — проходить крізь неї: ' + r.ex);
  ok(near(fn(to('x+1', 20, [0, 2, 3]).ex)(2), 3, 1e-3), 'і за нетабличного кута: ' + to('x+1', 20, [0, 2, 3]).ex);
}

console.log('Інша крива: формула та сама, повертається малюнок');
{
  const r = to('x^2', 30);
  ok(r.ex === 'x^2' && JSON.stringify(r.tu) === '[30,0,0]' && r.of.deg === 30, 'парабола на 30° навколо початку координат: ' + JSON.stringify(r));
  same([400, -200, 180, -180, 360, 30.25].map((d) => to('x^2', d).tu[0]), [40, 160, 180, 180, 0, 30.25], 'кут — від −180° до 180°');
  same(of('x^2', [30, 2, 1]).at, [2, 1], 'центр — обраний');
  same(of('x^2', null, { xa: 3, xb: 9, ya: 2, yb: 8 }).at, [6, 5], 'початку координат не видно — середина вікна');
}
{
  const go = Turn.go([90, 0, 0]), p = go(2, 0), q = Turn.go([90, 1, 1])(2, 1), b = Turn.back([37, 2, -1]), g = Turn.go([37, 2, -1]);
  ok(near(p[0], 0) && near(p[1], 2) && near(q[0], 1) && near(q[1], 2), '90° — проти годинникової стрілки, навколо центра: ' + [p, q]);
  const z = b(...g(3.3, 4.4));
  ok(near(z[0], 3.3) && near(z[1], 4.4), 'назад — туди, де було');
}
{
  // парабола, повернута на 90° проти годинникової: гілки — ліворуч; видно від x = −√5 (низ рамки, y = −3 → x = −3)…
  const F = Turn.frame([90, 0, 0], W);
  ok(near(F.x[0], -3) && near(F.x[1], 7), 'які x самої функції видно в рамці після повороту: ' + F.x);
  ok(F.has(2, 4) && !F.has(2, 5.5) && !F.has(-3.5, 0), 'чи в рамці повернута точка');
  const all = Turn.frame([0, 0, 0], W).x;
  ok(near(all[0], -5) && near(all[1], 5), 'без повороту — саме вікно');
}

console.log('Центр ведуть рукою');
{
  const move = (ex, tu, x, y, o) => Turn.move(row(ex, tu), fn(ex), W, x, y, o || {}, num);
  let r = move('x+1', null, 2.1, 2.9);
  ok(near(r.tu[1], 2) && near(r.tu[2], 3) && r.ex === 'x+1', 'у прямої — ковзає по ній, формула та сама: ' + JSON.stringify(r));
  r = move('x+1', null, 2.2, 2.9, { xs: [1, 2, 3], dx: 0.15 });
  ok(r.tu[1] === 2 && r.tu[2] === 3, 'липне до поділок: ' + JSON.stringify(r));
  r = move('x+1', null, 2.4, 3.4, { xs: [1, 2, 3], dx: 0.15 });
  ok(near(r.tu[1], 2.4), 'далі — ні: ' + JSON.stringify(r));
  r = move('3', [90, 0, 3], 1.2, 4.08, { ys: [4], dy: 0.1 });
  ok(JSON.stringify(r.tu) === '[90,0,4]' && fn(r.ex)(0) === 4, 'у прямовисної — вгору-вниз: ' + JSON.stringify(r));
  r = move('x^2', [30, 0, 0], 1.05, -0.96, { xs: [1], ys: [-1], dx: 0.1, dy: 0.1 });
  same(r, { ex: 'x^2', tu: [30, 1, -1] }, 'у кривої — куди завгодно');
  r = move('x^2', [30, 0, 0], 99, -99);
  same(r.tu, [30, 5, -3], 'але не за рамку');
  r = move('x', null, 99, 99);
  ok(r.tu[1] <= 5 && r.tu[1] === r.tu[2], 'і на прямій — теж: ' + r.tu);
}

console.log('\n' + passed + ' пройдено, ' + failed + ' не пройдено');
process.exit(failed ? 1 : 0);
