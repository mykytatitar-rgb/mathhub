// Ті самі остачі в іншому порядку
// a, 2a, …, (p − 1)a: усі остачі різні й жодна не 0 — отже, це 1, 2, …, p − 1. Напр. a=3, p=7.
var C = S.colors, PS = [3, 5, 7, 11];
S.view2d({ x: [-5.1, 5.1], y: [-3.1, 0.6], fit: true });
S.param('i', { min: 1, max: PS.length, step: 1, value: Math.max(0, PS.indexOf(ARGS.p || 7)) + 1, label: '$p$', show: function (v) { return S.num(PS[v - 1]); } });
S.param('a', { min: 2, max: 10, step: 1, value: ARGS.a || 3, label: '$a$', show: S.num });
S.build(function (p) {
  var q = PS[p.i - 1], a = p.a, zero = a % q === 0, w = 7.9 / (q - 1);
  /** Рядок клітинок: v(k) — що в k-й. */
  function row(y, head, v, ink, fill) {
    S.label(head, [-4.05, y], { room: [2.1, 1], color: ink });
    for (var k = 1; k < q; k++) {
      var x = -2.9 + (k - 1) * w;
      S.rect(x + 0.03, y - 0.5, w - 0.06, 1, { color: fill, edgeColor: ink });
      S.label('$' + v(k) + '$', [x + w / 2, y], { room: [w * 1.2, 1], color: ink });
    }
  }
  row(0, '$k$', function (k) { return k; }, C.violet, '#EDEBFD');
  if (q < 11) row(-1.25, '$' + a + 'k$', function (k) { return a * k; }, '#55527A', '#FFFFFF');
  row(-2.5, 'остача', function (k) { return a * k % q; }, zero ? C.red : '#0B8A4F', zero ? '#FDE8E8' : '#C9F0DA');
  S.caption(zero ? '$' + a + '$ ділиться на $' + q + '$ — самі нулі\nтеорема Ферма тут не діє' : 'остачі ті самі, лише в іншому порядку\n$' + a + '^{' + (q - 1) + '} ≡ 1$ за модулем $' + q + '$');
});
