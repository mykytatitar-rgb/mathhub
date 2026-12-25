// Розвʼязок — пара чисел, тобто точка
// ax + by = c; посуваємо x і y й дивимось, чи виходить праворуч c.
var A = Object.assign({ a: 3, b: 2, c: 14, x: 1, y: 4 }, ARGS), C = S.colors;
S.view2d({ x: [-3.4, 8.4], y: [-3.4, 8.4], fit: true });
S.param('x', { min: Math.min(-3, A.x), max: Math.max(8, A.x), step: 0.5, value: A.x, label: '$x$', show: S.num });
S.param('y', { min: Math.min(-3, A.y), max: Math.max(8, A.y), step: 0.5, value: A.y, label: '$y$', show: S.num });
function side(v, first) { var n = Math.abs(v), s = v < 0 ? '−' : first ? '' : '+'; return { s: first ? s : ' ' + s + ' ', n: n === 1 ? '' : S.num(n) }; }
/** «3·2 + 2·4»: відʼємне підставлене число — в дужках. */
function put(x, y) { var p = side(A.a, true), q = side(A.b), v = function (t) { return t < 0 ? '(' + S.num(t) + ')' : S.num(t); }; return p.s + (p.n && p.n + '·') + v(x) + q.s + (q.n && q.n + '·') + v(y); }
S.build(function (p) {
  var got = A.a * p.x + A.b * p.y, fits = Math.abs(got - A.c) < 1e-9, color = fits ? C.green : C.red;
  S.coords();
  if (A.b) S.graph(function (t) { return (A.c - A.a * t) / A.b; }); else S.line([A.c / A.a, S.window().y0], [A.c / A.a, S.window().y1]);
  S.line([p.x, 0], [p.x, p.y], { color: color, dashed: true });
  S.line([0, p.y], [p.x, p.y], { color: color, dashed: true });
  S.point([p.x, p.y], { color: color, r: 7 });
  S.label('$(' + S.num(p.x) + '; ' + S.num(p.y) + ')$', [p.x, p.y], { color: fits ? '#0B8A4F' : '#C2343A', at: 'ne', size: 18 });
  S.caption('$' + S.put('a x + b y', { a: A.a, b: A.b }) + ' = ' + S.num(A.c) + '$, беремо $x = ' + S.num(p.x) + '$, $y = ' + S.num(p.y) + '$\n$' + put(p.x, p.y) + ' = ' + S.num(got) + '$ — ' +
    (fits ? 'це розвʼязок, і точка на прямій' : 'не ' + S.num(A.c) + ', тож не розвʼязок, і точка повз пряму'));
});
