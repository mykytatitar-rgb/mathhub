// Показник ділимо на p − 1
// aⁿ — це n множників. Кожні p − 1 із них разом дають остачу 1, лишаються ті, що не вмістилися. Напр. a=3, p=101, n=102.
var C = S.colors, A = Object.assign({ a: 3, p: 101, n: 102 }, ARGS), B = A.p - 1, COLS = 3, W = 10 / COLS;
S.view2d({ x: [-5.1, 5.1], y: [-3.4, 0.9], fit: true });
S.param('n', { min: 1, max: Math.max(A.n, 6 * B - 1), step: 1, value: A.n, label: 'показник', show: S.num });
function rem(k) { for (var r = 1; k--;) r = r * A.a % A.p; return r; }
/** aʳ: степінь, його значення (коли недовге) і остача. */
function tail(r) {
  var v = Math.pow(A.a, r), text = '';
  if (r > 1) text = A.a + '^{' + r + '}';
  if (r === 1 || (v < 1e4 && v < A.p)) text += (text ? ' = ' : '') + v;
  return v < A.p ? text : (text ? text + ' ≡ ' : '') + rem(r);
}
/** i-й блок: k множників і остача від їхнього добутку. */
function block(i, k, fill, edge, ink) {
  var x = -5 + (i % COLS) * W, y = -2.2 * Math.floor(i / COLS);
  S.rect(x + 0.08, y - 0.4, W - 0.16, 1.1, { color: fill, edgeColor: edge, label: '$' + A.a + '^{' + k + '}$', labelColor: ink });
  S.label('остача $' + rem(k) + '$', [x + W / 2, y - 0.85], { room: [W, 0.8], color: ink });
}
/** n = (p − 1)q + r — і що лишається від степеня; а коли блок не дає 1 — чому. */
function told(n, q, r) {
  if (rem(B) !== 1) return '$' + A.a + '^{' + B + '} ≡ ' + rem(B) + '$ за модулем $' + A.p + '$, а не $1$\n' + (A.a % A.p ? '$' + A.p + '$ складене' : '$' + A.a + '$ ділиться на $' + A.p + '$') + ' — теорема Ферма не діє';
  return (q ? '$' + n + ' = ' + B + ' · ' + q + (r ? ' + ' + r : '') + '$' : '$' + n + ' < ' + B + '$ — жодного блоку')
    + '\n$' + A.a + '^{' + n + '} ≡ ' + (!r ? 1 : q ? tail(r) : rem(r)) + '$ за модулем $' + A.p + '$';
}
S.build(function (p) {
  var q = Math.floor(p.n / B), r = p.n % B;
  for (var i = 0; i < q; i++) block(i, B, '#C9F0DA', C.green, '#0B8A4F');
  if (r) block(q, r, '#EDEBFD', C.violet, C.violet);
  S.caption(told(p.n, q, r));
});
