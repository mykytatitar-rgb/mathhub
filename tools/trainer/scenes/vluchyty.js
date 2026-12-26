// Чи влучає в лінію
// Слова: 11.24.1 11.24.2 11.25.1 11.25.2
// Точка — ліва частина рівняння для свого n, лінія — права. Влучила — корінь.
var C = S.colors, KEY = ARGS._ || '11.24.1';
function sum(n) { return String(n).split('').reduce(function (t, d) { return t + Number(d); }, 0); }
/* [від, до, права частина, модуль, доданки] */
var ALL = {
  '11.24.1': [973, 999, 1000, 9, function (n) { return [n, sum(n)]; }], '11.24.2': [1, 32, 1000, 3, function (n) { return [n + '^2', sum(n) + '^2']; }],
  '11.25.1': [974, 1000, 1001, 9, function (n) { return [n, sum(n)]; }], '11.25.2': [1960, 1999, 2000, 3, function (n) { return [n, sum(n), sum(sum(n))]; }]
};
var T = ALL[KEY], FROM = T[0], TO = T[1], GOAL = T[2], M = T[3];
function left(n) { return T[4](n).reduce(function (t, a) { var s = String(a).split('^'); return t + (s[1] ? s[0] * s[0] : Number(a)); }, 0); }
var VALS = [], ROOTS = [];
for (var n = FROM; n <= TO; n++) { VALS.push(left(n)); if (left(n) === GOAL) ROOTS.push(n); }
var LOW = Math.min.apply(null, VALS), HIGH = Math.max.apply(null, VALS.concat([GOAL]));
function X(n) { return -5 + 10 * (n - FROM) / (TO - FROM); }
function Y(v) { return 5 * (v - LOW) / (HIGH - LOW); }
S.view2d({ x: [-5.4, 5.4], y: [-1.2, 5.6], fit: true });
S.param('n', { min: FROM, max: TO, step: 1, value: ROOTS[0] || TO - 1, label: '$n$', show: S.num });
S.build(function (p) {
  S.line([-5.3, Y(GOAL)], [5.3, Y(GOAL)], { color: C.red, width: 3 });
  S.label('$' + GOAL + '$', [-4.6, Y(GOAL) + 0.45], { room: [1.6, 0.8], color: C.red });
  VALS.forEach(function (v, i) {
    var hit = v === GOAL, on = FROM + i === p.n;
    S.circle([X(FROM + i), Y(v)], on || hit ? 0.17 : 0.1, { fill: hit ? C.green : on ? C.violet : '#FFFFFF', color: hit ? C.green : C.violet, width: 2.4 });
  });
  S.line([X(p.n), -0.3], [X(p.n), Y(left(p.n))], { color: '#8E8BAD', width: 2 });
  S.label('$' + p.n + '$', [Math.max(-4.6, Math.min(4.6, X(p.n))), -0.75], { room: [1.6, 0.8], color: C.violet });
  var v = left(p.n);
  S.caption('$' + T[4](p.n).join(' + ') + ' = ' + v + '$' + (v === GOAL ? ' — корінь' : ', остача на $' + M + '$: $' + v % M + '$')
    + '\n' + (ROOTS.length ? (ROOTS.length > 1 ? 'корені: $' : 'корінь: $') + ROOTS.join('$, $') + '$' : 'на лінії остача $' + GOAL % M + '$ — жодна не влучає'));
});
