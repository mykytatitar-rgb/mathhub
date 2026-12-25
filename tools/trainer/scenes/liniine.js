// Лінійне рівняння: що може вийти
// ax + by = c за будь-яких коефіцієнтів: похила, вертикальна, горизонтальна, уся площина чи нічого.
var A = Object.assign({ a: 2, b: 1, c: 4 }, ARGS), C = S.colors;
S.view2d({ x: [-6.4, 6.4], y: [-5.4, 5.4], fit: true });
['a', 'b', 'c'].forEach(function (n) { S.param(n, { min: Math.min(-4, A[n]), max: Math.max(4, A[n]), step: 1, value: A[n], label: '$' + n + '$', show: S.num }); });
/** Рівняння без x або без y: без y — вертикальна, без x — горизонтальна, без обох — усе або нічого. */
function bare(a, b, c) {
  if (b) return 'пряма $y = ' + S.num(c / b, true) + '$, паралельна осі $x$' + (c ? '' : ' — це вона сама') + '\n$x$ може бути будь-яким';
  if (a) return 'вертикальна пряма $x = ' + S.num(c / a, true) + '$\n$y$ може бути будь-яким. Це не графік функції';
  return c ? 'ліворуч завжди нуль — жодної точки' : 'вірно для будь-якої пари — уся площина';
}
function tilted(a, b, c) { return 'похила пряма\nвісь $x$ — при $y = 0$, у точці $x = ' + S.num(c / a, true) + '$; вісь $y$ — при $x = 0$, у точці $y = ' + S.num(c / b, true) + '$'; }
function draw(a, b, c) {
  var w = S.window();
  if (b) S.graph(function (t) { return (c - a * t) / b; });
  else if (a) S.line([c / a, w.y0], [c / a, w.y1], { color: C.violet, width: 3 });
}
S.build(function (p) {
  var a = p.a, b = p.b, c = p.c, w = S.window(), eq = '$' + (a || b ? S.put('a x + b y', p) : '0·x + 0·y') + ' = ' + S.num(c) + '$';
  if (!a && !b && !c) S.rect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0, { color: '#CDC9FA', width: 0 });
  S.coords();
  draw(a, b, c);
  if (a) S.point([c / a, 0], { color: C.blue, r: 6 });
  if (b) S.point([0, c / b], { color: C.red, r: 6 });
  S.caption(eq + ': ' + (a && b ? tilted : bare)(a, b, c));
});
