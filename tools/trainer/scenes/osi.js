// Стерли осі — повертаємо їх за трьома точками
// v = 1: y = −(2k + 3)x − 1 − 2k і y = kx + k + 2; v = 2: y = ax + b і y = bx + a.
var A = Object.assign({ v: 1 }, ARGS), C = S.colors, one = A.v === 1;
S.view2d({ x: [-4.4, 4.4], y: one ? [-6.4, 5.6] : [-1.4, 6.4], fit: true });
if (one) S.param('k', { min: 0.5, max: 2.5, step: 0.25, value: 1, label: '$k$', show: S.num });
else {
  S.param('a', { min: 0.5, max: 3, step: 0.25, value: 2.5, label: '$a$', show: S.num });
  S.param('b', { min: 0.5, max: 3, step: 0.25, value: 1, label: '$b$', show: S.num });
}
S.steps(['малюнок, поки осі на місці', 'осі й графіки стерли', 'вісь $y$ — пряма $AB$', 'відстань від $M$ до неї — одиниця', 'початок координат і вісь $x$']);
function names(o) { Object.keys(o).forEach(function (n) { var q = o[n]; S.point(q, { color: C.red, r: 6 }); S.label('$' + n + '$', q, { color: C.red, size: 18, at: n === 'M' && one ? 'nw' : n === 'M' ? 'ne' : 'w', gap: 9 }); }); }
S.build(function (p) {
  var a = one ? -(2 * p.k + 3) : p.a, b = one ? -1 - 2 * p.k : p.b, c = one ? p.k : p.b, d = one ? p.k + 2 : p.a, w = S.window();
  if (a === c) { S.coords(); S.graph(function (x) { return a * x + b; }); S.caption('$a = b$: обидва графіки — та сама пряма, точки $M$ немає. Тож $a$ і $b$ різні'); return; }
  var x = one ? -1 : 1, y = a * x + b, T = { A: [0, b], B: [0, d], M: [x, y] }, n = p.step;
  if (n === 0 || n === 4) S.coords({ grid: n === 0 });
  if (n === 0) { S.graph(function (t) { return a * t + b; }); S.graph(function (t) { return c * t + d; }, { color: C.green }); }
  if (n === 2 || n === 3) S.line([0, w.y0], [0, w.y1], { color: C.blue, width: 2.6 });
  if (n === 3) { S.line([0, y], [x, y], { color: C.green, width: 4 }); S.label('$1$', [x / 2, y], { color: '#0B8A4F', at: 's', size: 18 }); }
  if (n === 4) { S.line([0, y], [x, y], { color: C.green, dashed: true }); S.point([0, 0], { color: C.blue, r: 7 }); }
  names(T);
  S.caption([
    one ? '$M(−1; 2)$ — за будь-якого $k$. Посувайте $k$: $A$ і $B$ їздять, $M$ стоїть' : '$M(1; a + b)$, $A(0; b)$, $B(0; a)$. Абсциса точки $M$ — завжди $1$',
    'Є лише три точки. Що ми про них знаємо?',
    'У точок $A$ і $B$ абсциса нуль, тож вісь $y$ проходить через них',
    one ? 'Абсциса $M$ дорівнює $−1$: до осі $y$ — рівно одиниця, і лежить $M$ ліворуч' : 'Абсциса $M$ дорівнює $1$: до осі $y$ — рівно одиниця, і лежить $M$ праворуч',
    one ? 'Ордината $M$ дорівнює $2$: від її рівня відкладаємо дві одиниці вниз (у бік від $B$ до $A$)' : 'Рівень точки $M$ — висота $a + b$. Від нього вниз стільки, скільки $A$ і $B$ разом, — там нуль'
  ][n]);
});
