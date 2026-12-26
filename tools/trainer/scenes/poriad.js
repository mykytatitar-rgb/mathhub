// Перебираємо по порядку
// Слова: 11.8 11.17 11.18
// Кандидати один за одним; праворуч — остача від ділення кінця числа. Перше зелене — відповідь.
var C = S.colors, KEY = ARGS._ || '11.18', SHOW = 6;
function spell(ds, head) { return ds.length ? ds.reduce(function (out, d, i) { return out.concat(spell(ds.filter(function (e, j) { return j !== i; }), head + d)); }, []) : [head]; }
function sum(s) { return s.split('').reduce(function (t, d) { return t + Number(d); }, 0); }
/* [кандидати, скільки цифр у кінці важать, дільник, що сказати] */
var ALL = {
  '11.8': function () { return [spell(['0', '1', '4', '7'], '').filter(function (s) { return s[0] !== '0'; }).sort(), 1, 5, 'на $3$ ділиться завжди: сума $12$\nнайменше $1470$, найбільше $7410$']; },
  '11.17': function () { return [['998', '988', '898', '888'], 3, 8, 'ділимо на $8$ три останні цифри\nнайбільша сума — $24$, у $888$']; },
  '11.18': function () { return [spell(['7', '8', '9'], '1023456').concat(spell(['6', '8', '9'], '1023457').slice(0, 4)), 2, 4, 'на $9$ ділиться завжди: сума $45$\nперше кратне $4$ — $1023457896$']; }
};
var T = ALL[KEY](), LIST = T[0], TAIL = T[1], BY = T[2], FIRST = LIST.findIndex(function (s) { return Number(s.slice(-TAIL)) % BY === 0; });
S.view2d({ x: [-5.1, 5.1], y: [-SHOW * 1.15 + 0.5, 0.65], fit: true });
S.param('k', { min: 1, max: LIST.length, step: 1, value: FIRST + 1, label: 'кандидат', show: S.num });
S.build(function (p) {
  var from = Math.max(0, Math.min(p.k - 1, LIST.length - 1) - SHOW + 1);
  LIST.slice(from, from + SHOW).forEach(function (s, i) {
    var y = -1.15 * i, end = s.slice(-TAIL), rest = Number(end) % BY, on = from + i === p.k - 1;
    S.rect(-5, y - 0.5, 4.8, 1, { color: rest ? '#FFFFFF' : '#DDF5E8', edgeColor: on ? C.violet : rest ? '#C9CBDD' : C.green, width: on ? 4 : 2, label: '$' + s + '$', labelColor: rest ? '#1D1B3A' : '#0B8A4F' });
    S.label((KEY === '11.17' ? 'сума $' + sum(s) + '$, ' : '$' + end + '$: ') + 'остача $' + rest + '$', [2.5, y], { room: [4.9, 1], color: rest ? '#8E8BAD' : '#0B8A4F' });
  });
  S.caption(T[3]);
});
