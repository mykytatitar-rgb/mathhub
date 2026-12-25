// Графік функції: перевірка прямою
// Фігури з рисунка 2.7:
// v=1: Лінія а: перевірка прямою
// v=2: Лінія б: перевірка прямою
// v=3: Лінія в: перевірка прямою
// v=4: Лінія г: перевірка прямою
var A = Object.assign({ v: 1 }, ARGS), C = S.colors, R = 3;
var arc = [null, [-Math.PI / 2, Math.PI / 2], [0, 2 * Math.PI], [0, Math.PI]][A.v];
function rise(x) { return 3.9 - 0.01683 * Math.pow(5.2 - x, 2.588); }
S.view2d({ x: [-4.6, 5.4], y: [-4, 4.4], fit: true });
S.param('t', { min: -4, max: 4, step: 0.5, value: 1.5, label: 'пряма', show: S.num });
S.steps(['вертикальна пряма: $y$ від $x$', 'горизонтальна: $x$ від $y$']);

/** Де фігура перетинає пряму; up — вертикальну x = t. */
function hits(t, up) {
  if (A.v === 4) {
    if (up) return t < -4.3 ? [] : [[t, rise(t)]];
    if (t > 3.9 || t < rise(-4.3)) return [];
    return [[5.2 - Math.pow((3.9 - t) / 0.01683, 1 / 2.588), t]];
  }
  if (Math.abs(t) > R) return [];
  var h = Math.sqrt(R * R - t * t);
  return (h ? [h, -h] : [0]).map(function (s) { return up ? [t, s] : [s, t]; }).filter(function (p) { return (A.v !== 1 || p[0] >= 0) && (A.v !== 3 || p[1] >= 0); });
}
var FN = [null, [false, true], [false, false], [true, false], [true, true]][A.v];
S.build(function (p) {
  var up = p.step === 0, w = S.window(), H = hits(p.t, up), a = up ? 'x' : 'y', b = up ? 'y' : 'x';
  S.coords({ grid: false });
  if (arc) S.curve(function (u) { return [R * Math.cos(u), R * Math.sin(u)]; }, { t: arc, color: C.violet, width: 3.4 });
  else S.curve(function (x) { return [x, rise(x)]; }, { t: [-4.3, 5.2], color: C.violet, width: 3.4 });
  S.line(up ? [p.t, w.y0] : [w.x0, p.t], up ? [p.t, w.y1] : [w.x1, p.t], { color: C.blue, width: 2.4 });
  H.forEach(function (q) { S.point(q, { color: C.red, r: 6 }); });
  var say = '$' + a + ' = ' + S.num(p.t) + '$: ' + (H.length > 1 ? 'дві спільні точки — двоє різних $' + b + '$' : H.length ? 'одна спільна точка' : 'спільних точок немає — такого $' + a + '$ в області визначення немає');
  var fn = FN[up ? 0 : 1];
  S.caption(say + '\n' + (fn ? 'Де пряму не постав — не більше однієї точки: $' + b + '$ є функцією від $' + a + '$' : 'Бувають дві точки, тож $' + b + '$ не є функцією від $' + a + '$'));
});
