// Три остачі: сума і добуток різниць
// a + b + c і (a − b)(b − c)(c − a) за модулем 3: рівні лише тоді, коли всі три остачі однакові.
var C = S.colors, N = ['a', 'b', 'c'];
S.view2d({ x: [-5, 5], y: [-3.6, 1.2], fit: true });
N.forEach(function (n, i) { S.param(n, { min: 0, max: 2, step: 1, value: typeof ARGS[n] === 'number' ? ARGS[n] : i, label: '$' + n + '$', show: S.num }); });
S.build(function (p) {
  var s = (p.a + p.b + p.c) % 3, d = (((p.a - p.b) * (p.b - p.c) * (p.c - p.a)) % 3 + 3) % 3, ok = s === d;
  N.forEach(function (n, i) {
    S.circle([i * 3 - 3, 0], 0.85, { fill: '#EDEBFD', color: C.violet, width: 3 });
    S.label('$' + p[n] + '$', [i * 3 - 3, 0], { room: [1.4, 1.6], color: C.violet });
  });
  [['$a + b + c$', s], ['$(a − b)(b − c)(c − a)$', d]].forEach(function (r, i) {
    S.label(r[0], [-1.4, -1.8 - i * 1.3], { room: [6.6, 1.5] });
    S.label('$→ ' + r[1] + '$', [3.6, -1.8 - i * 1.3], { room: [2.4, 1.5], color: ok ? '#0B8A4F' : C.red });
  });
  S.caption('остачі при діленні на $3$\n' + (ok ? 'рівні — і всі три остачі однакові' : 'різні — рівність неможлива'));
});
