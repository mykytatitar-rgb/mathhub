// Модуль — це відстань
// |x − c| = r: від точки c рівно r в обидва боки.
var A = Object.assign({ c: 1, r: 5 }, ARGS), R = Math.abs(A.r) || 1, C = S.colors;
var step = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12].filter(function (d) { return [A.c, A.r].every(function (v) { return Math.abs(v * d - Math.round(v * d)) < 1e-9; }); })[0] || 10;
step = 1 / (R < 3 && step < 2 ? 2 : step);
function whole(v) { return Math.round(v / step) * step; }
S.view2d({ fit: true, pad: [20, 26, /\//.test(S.num(A.c) + S.num(A.r)) ? 62 : 46] });      // дріб під віссю вищий за число
S.param('c', { min: A.c - whole(0.6 * R), max: A.c + whole(0.6 * R), step: step, value: A.c, label: '$c$', show: S.num });
S.param('r', { min: Math.min(A.r, -step), max: Math.max(A.r, whole(1.4 * R)), step: step, value: A.r, label: '$r$', show: S.num });
S.steps(['відстань на осі', 'те саме графіком']);

/** Крок від c довжиною r у бік k (−1 чи 1); t — наскільки вже видно графік. */
function hop(c, r, k, t) {
  if (t >= 1) return;
  S.curve(function (a) { return [c + k * r / 2 * (1 - Math.cos(a)), r / 2.6 * Math.sin(a)]; }, { t: [0, Math.PI * 0.97], n: 60, color: C.blue, width: 2.6, opacity: 1 - t });
  S.vector([c + k * r * 0.985, 0.036 * r], [c + k * r, 0], { color: C.blue });
  if (t < 0.5) S.label('$' + S.num(r) + '$', [c + k * r / 2, r / 2.6], { color: C.blue, size: 18 });
}
/** Графік |x − c| виростає з осі: його висота — і є відстань до c. */
function grown(c, r, t) {
  if (!t) return;
  var inside = S.put('|x - c|', { c: c }), w = S.window();
  S.graph(function (x) { return t * Math.abs(x - c); }, { width: 3 });
  S.label('$y = ' + inside + '$', [c, 1.45 * R], { color: C.violet, at: 'c' });
  S.graph(function () { return r; }, { color: C.green, opacity: t });
  if (t > 0.9) S.label('$y = ' + S.num(r) + '$', [w.x1 - 40 / w.sx, r], { color: '#0B8A4F' });
  if (r > 0) [c - r, c + r].forEach(function (x) { S.line([x, 0], [x, r * t], { color: C.red, dashed: true }); });
}
function spot(x, color) { S.point([x, 0], { color: color, r: 6 }); S.label('$' + S.num(x) + '$', [x, 0], { color: color, at: 's', gap: 12, size: 18 }); }
/** «x = 1 − 5 = −4»; від нуля рахувати нічого. */
function root(c, r, sign) { return '$x = ' + (c ? S.num(c) + ' ' + sign + ' ' + S.num(r) + ' = ' : '') + S.num(sign === '-' ? c - r : c + r) + '$'; }
function said(c, r) {
  if (r < 0) return 'відстань не буває відʼємною, коренів немає';
  if (r === 0) return 'відстань нульова, тож корінь один — $x = ' + S.num(c) + '$';
  return 'від $x$ до $' + S.num(c) + '$ — рівно $' + S.num(r) + '$\n' + root(c, r, '-') + ' або ' + root(c, r, '+');
}

S.build(function (p) {
  var c = p.c, r = p.r;
  S.fit([[A.c - 2.1 * R, 0], [A.c + 2.1 * R, S.mix(0.4, 1.5, p.s) * R]]);      // графікові треба вище вікно, ніж крокам
  S.axis(0, { name: 'x' });
  grown(c, r, p.s);
  if (r > 0) { hop(c, r, -1, p.s); hop(c, r, 1, p.s); spot(c - r, C.red); spot(c + r, C.red); }
  spot(c, r === 0 ? C.red : C.violet);
  S.caption('$' + S.put('|x - c|', { c: c }) + ' = ' + S.num(r) + '$: ' + said(c, r));
});
