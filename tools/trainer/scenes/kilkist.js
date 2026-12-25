// Скільки в обʼєднанні
// n(A), n(B) і спільні. u — скільки має бути разом: спільних шукаємо; all — скільки всього, хто поза обома.
var C = S.colors, A = Object.assign({ a: 5, b: 4, c: 2 }, ARGS), U = ARGS.u, ALL = ARGS.all, MINE = '#5B6380', least = Math.min(A.a, A.b);
S.view2d({ x: [-5.2, 5.2], y: ALL ? [-4.4, 4] : [-3.4, 3.6], fit: true });
if (!U) {
  S.param('a', { min: 0, max: Math.max(10, A.a), step: 1, value: A.a, label: '$n(A)$', show: S.num });
  S.param('b', { min: 0, max: Math.max(10, A.b), step: 1, value: A.b, label: '$n(B)$', show: S.num });
}
S.param('c', { min: 0, max: U ? least : Math.max(10, least), step: 1, value: U ? 0 : A.c, label: 'спільних', show: S.num });
/** Круги: [xA, rA, xB, rB, де стоїть спільне]. */
function circles(a, b, c) {
  if (!c) return [-2.4, 2.1, 2.4, 2.1, 0];
  if (a === c && b === c) return [0, 2.8, 0, 2.8, 0];
  return a === c ? [1, 1.7, 0, 3, 1] : b === c ? [0, 3, 1, 1.7, 1] : [-1.5, 2.7, 1.5, 2.7, 0];
}
function name(s, x, r, left, color) { S.label('$' + s + '$', [x + (left ? -0.72 : 0.72) * r, 0.72 * r], { dir: [left ? -1 : 1, -1], size: 20, color: color }); }
function put(n, x) { if (n) S.label('$' + n + '$', [x, 0], { at: 'c', size: 24, color: MINE }); }
function searched(a, b, c) {
  var n = a + b - c;
  S.caption('$' + a + ' + ' + b + ' − ' + c + ' = ' + n + '$' + (n === U ? ' — сходиться\nспільних — $' + c + '$' : ', а має бути $' + U + '$\n' + (n > U ? 'забагато: $' + (n - U) + '$ пораховано двічі' : 'замало: зайве відняли')));
}
function why(a, b, c) {
  if (ALL) return a + b - c > ALL ? 'разом більше, ніж усіх' : 'поза обома: $' + ALL + ' − ' + (a + b - c) + ' = ' + (ALL - a - b + c) + '$';
  if (!c) return 'спільних немає — просто додаємо';
  if (c < Math.min(a, b)) return 'спільні пораховано двічі, тож раз віднімаємо';
  return (a === b ? '$A = B$' : b < a ? '$B ⊂ A$' : '$A ⊂ B$') + ': спільні — уся менша';
}
S.build(function (p) {
  var a = U ? A.a : p.a, b = U ? A.b : p.b, c = Math.min(p.c, a, b), K = circles(a, b, c), out = ALL - (a + b - c);
  if (ALL) { S.rect(-5, -4.2, 10, 8, { color: '#F6F7FB', edgeColor: '#AEB6CC' }); if (out > 0) S.label('$' + out + '$', [0, -3.6], { at: 'c', size: 24, color: C.red }); }
  S.circle([K[0], 0], K[1], { fill: '#EDEBFD', color: C.violet }); S.circle([K[2], 0], K[3], { fill: '#E3EDFF', color: C.blue });
  if (c) S.polygon(S.clip(S.circlePoints([K[0], 0], K[1]), S.circlePoints([K[2], 0], K[3])), { color: '#CDEFDC', edges: false });
  S.circle([K[0], 0], K[1], { color: C.violet, width: 3 }); S.circle([K[2], 0], K[3], { color: C.blue, width: 3 });
  name('A', K[0], K[1], true, C.violet); name('B', K[2], K[3], false, C.blue);
  put(a - c, c && b === c ? -1.75 : c ? -2.6 : -2.4); put(b - c, c && a === c ? -1.75 : c ? 2.6 : 2.4); put(c, K[4]);
  if (U) searched(a, b, c); else S.caption('$n(A ∪ B) = ' + a + ' + ' + b + (c ? ' − ' + c : '') + ' = ' + (a + b - c) + '$\n' + why(a, b, c));
});
