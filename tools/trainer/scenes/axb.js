// Скільки коренів у ax = b
// Ліва частина — пряма y = ax, права — горизонталь y = b. Корінь — там, де вони рівні.
var A = Object.assign({ a: 2, b: 3 }, ARGS);
S.view2d({ x: [-8.6, 8.6], y: [-5.4, 5.4], fit: true });
S.param('a', { min: Math.min(-3, A.a), max: Math.max(3, A.a), step: 0.5, value: A.a, label: '$a$' });
S.param('b', { min: Math.min(-4, A.b), max: Math.max(4, A.b), step: 1, value: A.b, label: '$b$' });
S.build(function (p) {
  var x = p.b / p.a, w = S.window(), eq = '$' + (p.a ? S.put('a x', { a: p.a }) : '0·x') + ' = ' + S.num(p.b) + '$: ';
  S.coords();
  S.graph(function (t) { return p.a * t; });
  S.graph(function () { return p.b; }, { color: S.colors.green });
  // підписи — на вільних кінцях прямих
  var end = Math.min(w.x1 - 60 / w.sx, 4.6 / Math.max(Math.abs(p.a), 0.1)) * (x > 0 && Math.abs(x) > 2 ? -1 : 1);
  S.label('$y = ' + S.put('a x', { a: p.a }) + '$', [end, p.a * end], { color: S.colors.violet, dir: [Math.sign(end), 0.2], gap: 8 });
  S.label('$y = ' + S.num(p.b) + '$', [x > 0 ? w.x0 + 50 / w.sx : w.x1 - 50 / w.sx, p.b], { color: '#0B8A4F', gap: 6 });
  if (p.a) {
    S.line([x, p.b], [x, 0], { color: S.colors.red, dashed: true });
    S.point([x, p.b], { color: S.colors.red });
    S.point([x, 0], { color: S.colors.red, label: '$x = ' + S.num(x, true) + '$', at: p.b > 0 ? 's' : 'n' });
    S.caption(eq + 'один корінь $x = b/a = ' + S.num(x, true) + '$');
  } else if (p.b) S.caption(eq + 'коренів немає — нуль, помножений на що завгодно, не дасть ' + S.num(p.b) + '. Прямі паралельні');
  else {
    S.line([w.x0, 0], [w.x1, 0], { color: S.colors.red, width: 5 });
    S.caption(eq + 'корінь — будь-яке число. Прямі збіглися');
  }
});
