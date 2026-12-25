// Рівновіддалені від трьох точок
// Де перетинаються серединні перпендикуляри; C опускаємо на пряму AB — і спільної точки вже немає.
var C = S.colors, A = [-3, 0], B = [3, 0];
S.view2d({ x: [-5, 5], y: [-4.6, 5.2], fit: true });
S.param('h', { min: -4, max: 4, step: 1, value: 4, label: 'висота $C$', show: S.num });
S.build(function (p) {
  var W = S.window(), P = [1, p.h], k = 30;
  S.line([0, W.y0], [0, W.y1], { color: C.blue, dashed: true });
  S.line([2 - k * p.h, p.h / 2 - 2 * k], [2 + k * p.h, p.h / 2 + 2 * k], { color: C.green, dashed: true });      // напрям (h; 2) — під прямим кутом до BC
  if (p.h) S.polygon([A, B, P], { color: '#EDEBFD', edgeColor: C.violet }); else S.line(A, B, { color: C.violet, width: 3 });
  S.point(A, { label: '$A$', at: 'sw' }); S.point(B, { label: '$B$', at: 'se' }); S.point(P, { label: '$C$', at: p.h < 0 ? 'se' : 'ne' });
  if (!p.h) { S.caption('$A$, $B$, $C$ — на одній прямій: перпендикуляри паралельні\nспільної точки немає — $∅$'); return; }
  var M = [0, (p.h * p.h - 8) / (2 * p.h)];
  [A, B, P].forEach(function (q) { S.line(M, q, { color: C.red, width: 2 }); });
  S.point(M, { color: C.red, r: 7, label: '$M$', at: 'w' });
  S.caption('$MA = MB = MC ≈ ' + S.num(Math.round(Math.hypot(3, M[1]) * 10) / 10) + '$\nтака точка $M$ одна — центр описаного кола');
});
