// Три доданки з однаковим дільником
// Слова: 10.13.1 10.13.2
// Кожен доданок ділиться на m, тож і сума ділиться; а потрібне число — ні.
var C = S.colors, T = ARGS._ === '10.13.2' ? ['^3-', 6, 1004] : ['^2+', 2, 1001], M = T[1];
S.view2d({ x: [-5, 5], y: [-5.6, 0.7], fit: true });
['a', 'b', 'c'].forEach(function (v, i) { S.param(v, { min: -9, max: 9, step: 1, value: [2, 3, 4][i], label: '$' + v + '$', show: S.num }); });
S.build(function (p) {
  var sum = 0, rows = ['a', 'b', 'c'].map(function (v) { var e = {}; e[v] = p[v]; var k = S.fn(v + T[0] + v)(e); sum += k; return [S.put(v + T[0] + v, {}), k, C.violet, '#EDEBFD']; });
  rows.push(['сума', sum, '#0B8A4F', '#DDF5E8'], ['треба', T[2], C.red, '#FDE8E8']);
  rows.forEach(function (r, i) {
    var y = -1.2 * i, rest = ((r[1] % M) + M) % M, q = (r[1] - rest) / M;
    S.label(i < 3 ? '$' + r[0] + '$' : r[0], [-3.6, y], { room: [2.6, 1.05], color: r[2] });
    S.rect(-2.1, y - 0.5, 7, 1, { color: r[3], edgeColor: r[2], label: '$' + S.num(r[1]) + ' = ' + M + ' · ' + (q < 0 ? '(' + S.num(q) + ')' : S.num(q)) + (rest ? ' + ' + rest : '') + '$', labelColor: r[2] });
  });
  S.caption('сума завжди ділиться на $' + M + '$\nа $' + S.num(T[2]) + '$ — ні');
});
