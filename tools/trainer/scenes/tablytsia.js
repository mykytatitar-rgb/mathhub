// Де вираз ділиться
// Слова: 12.20 12.21
// Без слова — добуток ab і дільник q: фіолетове — ділиться множник, червоне — ділиться лише добуток. Зі словом — вираз із задачі, a і b — остачі.
var C = S.colors, QS = [2, 3, 5, 6, 7, 10, 11, 13, 15, 21, 29, 39];
/* [вираз, модуль, перша літера, друга, яка пара спершу, що сказати] */
var T = { '12.20': ['a^2+9ab+b^2', 11, 'a', 'b', [3, 3], 'остачі однакові'], '12.21': ['m^2-15mn+n^2', 17, 'm', 'n', [3, 14], 'сума остач $0$ або $17$'] }[ARGS._];
var FROM = T ? 0 : 1, N = T ? T[1] : 13, F = T && S.fn(T[0]);
S.view2d({ x: [-1.6, N + 0.1], y: [-N - 0.1, 1.6], fit: true });
if (T) [0, 1].forEach(function (i) { S.param(T[2 + i], { min: 0, max: N - 1, step: 1, value: T[4][i], label: '$' + T[2 + i] + '$', show: S.num }); });
else S.param('q', { min: 1, max: QS.length, step: 1, value: Math.max(0, QS.indexOf(ARGS.q || 21)) + 1, label: 'ділимо на', show: function (v) { return S.num(QS[v - 1]); } });
function value(a, b) { var e = {}; if (!T) return a * b; e[T[2]] = a; e[T[3]] = b; return F(e); }
function product(q) {
  for (var a = 2; a < q; a++) if (q % a === 0) return '$' + a + ' · ' + q / a + '$ ділиться на $' + q + '$,\nхоча $' + a + '$ і $' + q / a + '$ — ні';
  return q > N ? '$' + q + '$ просте, а множники менші —\nжоден добуток не ділиться' : '$' + q + '$ просте: добуток ділиться\nлише там, де ділиться множник';
}
function chosen(a, b) {
  var v = value(a, b), k = Math.floor(v / N), rest = v - k * N;
  return '$' + T[2] + ' = ' + a + '$, $' + T[3] + ' = ' + b + '$: $' + S.num(v) + ' = ' + N + ' · ' + (k < 0 ? '(' + S.num(k) + ')' : k) + (rest ? ' + ' + rest : '') + '$\nділиться, лише коли ' + T[5];
}
/** Назва стовпчика чи рядка; де тісно — кожна друга. */
function name(n, at, i, all, ink) { if (all || i % 2 === 0) S.label('$' + n + '$', at, { room: all ? [1.1, 1.1] : [1.5, 1.6], color: ink }); }
/** Заливка й рамка клітинки. */
function look(n, m, q) {
  if (value(n, m) % q) return ['#FFFFFF', '#DEDCEC'];
  if (T) return ['#C9F0DA', C.green];
  return n % q && m % q ? ['#F7A9A9', C.red] : ['#D8D3FB', C.violet];
}
S.build(function (p) {
  var q = T ? N : QS[p.q - 1];
  for (var i = 0; i < N; i++) {
    var n = i + FROM;
    name(n, [i + 0.5, 0.6], i, N < 13, C.violet); name(n, [-0.7, -i - 0.5], i, N < 14, C.blue);
    for (var j = 0; j < N; j++) {
      var m = j + FROM, ink = look(n, m, q), on = T && n === p[T[2]] && m === p[T[3]];
      S.rect(i + 0.05, -j - 0.95, 0.9, 0.9, { color: ink[0], edgeColor: on ? C.violet : ink[1], width: on ? 4 : 2 });
    }
  }
  S.caption(T ? chosen(p[T[2]], p[T[3]]) : product(q));
});
