// Лінійна функція: що роблять k і b
var A = Object.assign({ k: 2, b: -3 }, ARGS), C = S.colors;
S.view2d({ x: [-6.4, 6.4], y: [Math.min(-5.4, A.b - 1), Math.max(5.4, A.b + 1)], fit: true });
S.param('k', { min: Math.min(-4, A.k), max: Math.max(4, A.k), step: 0.25, value: A.k, label: '$k$', show: S.num });
S.param('b', { min: Math.min(-5, A.b), max: Math.max(5, A.b), step: 0.5, value: A.b, label: '$b$', show: S.num });
S.build(function (p) {
  var k = p.k, b = p.b, x = -b / k, w = S.window();
  S.coords();
  S.graph(function (t) { return k * t + b; });
  if (k) {
    S.line([0, b], [1, b], { color: C.green, width: 3 });
    S.vector([1, b], [1, b + k], { color: C.green, width: 3 });
    S.label('$' + S.num(k) + '$', [1, b + k / 2], { color: '#0B8A4F', at: 'e', size: 17, gap: 8 });
  }
  S.point([0, b], { color: C.red, r: 6 });
  if (k && b && x > w.x0 && x < w.x1) S.point([x, 0], { color: C.blue, r: 6 });
  var how = k ? 'крок праворуч на $1$ — ' + (k > 0 ? 'вгору' : 'вниз') + ' на $' + S.num(Math.abs(k)) + '$' : '$k = 0$ — пряма паралельна осі $x$, усі $y$ однакові';
  var zero = k ? '; вісь $x$ — у точці $x = ' + S.num(x, true) + '$' : '';
  S.caption('$y = ' + S.put('k x + b', { k: k, b: b }) + '$: ' + how + '\nвісь $y$ перетинає в точці $y = ' + S.num(b) + '$' + zero);
});
