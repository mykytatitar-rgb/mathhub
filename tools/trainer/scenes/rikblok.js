// Одинадцять блоків
// Блок із чотирьох цифр можна переставляти: 10 000 дає остачу 1 при діленні на 11, тож важить лише сума остач.
var C = S.colors, W = 2.5;
S.view2d({ x: [-5.1, 5.1], y: [-6.5, 0.8], fit: true });
S.param('k', { min: 1, max: 20, step: 1, value: 1, label: 'порядок', show: S.num });
S.build(function (p) {
  var years = []; for (var i = 0; i < 11; i++) years.push(2000 + i);
  years.sort(function (a, b) { return p.k < 2 ? a - b : (a * a * p.k + 7 * a) % 101 - (b * b * p.k + 7 * b) % 101 || a - b; });
  years.forEach(function (y, i) {
    var x = -5 + W * (i % 4), top = -2.3 * Math.floor(i / 4);
    S.rect(x + 0.08, top - 0.35, W - 0.16, 1, { color: '#EDEBFD', edgeColor: C.violet, label: '$' + y + '$', labelColor: C.violet });
    S.label('$' + y % 11 + '$', [x + W / 2, top - 0.95], { room: [W, 0.9], color: '#0B8A4F' });
  });
  S.caption('під блоком — остача на $11$, усі різні\nсума завжди $55 = 11 · 5$');
});
