// Два прості числа
// Слова: сума різниця квадрати 12.27
// Стовпчик — p, рядок — q; у клітинці — вираз із них. Зелене — те, що шукаємо.
var C = S.colors, KEY = ARGS._ || 'сума';
function prime(n) { for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1; }
/** p більше за q — інакше різниця відʼємна. */
function more(p, q) { return p > q; }
/* [вираз, чи є клітинка, чи зелена, чим закінчити рядок, що сказати, вибрані p і q] */
var T = {
  'сума': ['p+q', function () { return true; }, prime, simple, 'без двійки сума парна', [1, 2]],
  'різниця': ['p-q', more, prime, simple, 'без двійки різниця парна', [3, 1]],
  'квадрати': ['p^2-q^2', more, function (v) { return v % 24 === 0; }, function (v) { return ' = 24 · ' + v / 24 + '$'; }, 'кожна різниця кратна $24$', [2, 1]],
  '12.27': ['p^2-2q^2', function (p, q) { return p * p > 2 * q * q; }, function (v) { return v === 1; }, function (v) { return '$ — ' + (v === 1 ? 'підходить' : 'не $1$'); }, 'інших одиниць у таблиці немає', [2, 1]]
}[KEY];
function simple(v) { return '$ — ' + (prime(v) ? 'просте' : v > 1 ? 'складене' : 'ні просте, ні складене'); }
var P = KEY === 'квадрати' ? [5, 7, 11, 13, 17, 19] : [2, 3, 5, 7, 11, 13], F = S.fn(T[0]), W = 1.45;
S.view2d({ x: [-1.5, 6 * W + 0.1], y: [-6.1, 1.2], fit: true });
S.line([-1.4, 1.1], [0, 0], { color: '#C9CBDD', width: 2 });
S.label('$p$', [-0.4, 0.75], { room: [0.8, 1], color: C.violet }); S.label('$q$', [-1, 0.25], { room: [0.8, 1], color: C.blue });
['p', 'q'].forEach(function (t, i) { S.param(t, { min: 1, max: 6, step: 1, value: T[5][i], label: '$' + t + '$', show: function (v) { return S.num(P[v - 1]); } }); });
S.build(function (s) {
  P.forEach(function (p, i) {
    S.label('$' + p + '$', [(i + 0.5) * W, 0.5], { room: [W, 1], color: C.violet }); S.label('$' + p + '$', [-0.7, -i - 0.5], { room: [1.2, 1], color: C.blue });
    P.forEach(function (q, j) {
      var v = F({ p: p, q: q }), yes = T[1](p, q) && T[2](v), on = i === s.p - 1 && j === s.q - 1;
      S.rect(i * W + 0.05, -j - 0.95, W - 0.1, 0.9, { color: yes ? '#C9F0DA' : '#FFFFFF', edgeColor: on ? C.violet : yes ? C.green : '#DEDCEC', width: on ? 4 : 2, label: T[1](p, q) ? '$' + S.num(v) + '$' : '', labelColor: yes ? '#0B8A4F' : '#8E8BAD' });
    });
  });
  var a = P[s.p - 1], b = P[s.q - 1], v = F({ p: a, q: b }), text = S.put(T[0], { p: a, q: b }, false);
  S.caption('$' + text + (T[1](a, b) ? ' = ' + S.num(v) + T[3](v) : '$ — ' + (v ? 'відʼємне' : 'нуль')) + '\n' + T[4]);
});
