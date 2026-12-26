// Складаємо в прямокутник
// Слова: 12.18 12.19
// 56a = 65b: a — це 65 однакових частин k, b — 56 таких самих. Разом 121 = 11 · 11.
var C = S.colors, ONE = (ARGS._ || '12.18') === '12.18', COLS = ONE ? 11 : 9, ALL = ONE ? 121 : 55, FIRST = ONE ? 65 : 18, ROWS = Math.ceil(ALL / COLS);
S.view2d({ x: [-0.1, COLS + 0.1], y: [-ROWS - 0.1, 0.1], fit: true });
S.param('k', { min: 1, max: 9, step: 1, value: 1, label: '$k$', show: S.num });
for (var i = 0; i < ALL; i++) {
  var mine = i < FIRST;
  S.rect(i % COLS + 0.05, -Math.floor(i / COLS) - 0.95, 0.9, 0.9, { color: mine ? '#D8D3FB' : '#E2EEFE', edgeColor: mine ? C.violet : C.blue });
}
S.build(function (p) {
  var k = p.k;
  S.caption(ONE ? 'клітинка — $k$: $a = 65k$, $b = 56k$\n$k = ' + k + '$: $a + b = ' + 121 * k + ' = 11 · ' + 11 * k + '$'
    : 'клітинка — $k$: $m = 55k$, $n = 37k$\n$k = ' + k + '$: $m − n = ' + 18 * k + ' = 2 · ' + 9 * k + '$');
});
