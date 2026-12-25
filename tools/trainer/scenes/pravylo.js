// Функція чи ні: рахуємо стрілки
// Ті самі числа й ті самі пари; розвернули стрілки — і правило зникло.
var C = S.colors, X = [2, 1, 0, -1, -2], Y = [4, 1, 0];
S.view2d({ x: [-3.4, 3.4], y: [-1.7, 1.7], fit: true });
S.param('n', { min: 0, max: 4, step: 1, value: 0, label: 'число', show: function (i) { return S.num(X[i]); } });
S.steps(['від числа до його квадрата', 'навпаки: від квадрата до числа']);
function top(i) { return [2.4 - 1.2 * i, 1.15]; }
function low(k) { return [1.8 - 1.8 * k, -1.15]; }
function oval(y, rx) { S.curve(function (t) { return [rx * Math.cos(t), y + 0.42 * Math.sin(t)]; }, { t: [0, 2 * Math.PI], color: '#8A93B2', width: 1.8 }); }
/** Відрізок без кінців — щоб стрілка не лізла на числа. */
function arrow(p, q, on) {
  var d = [q[0] - p[0], q[1] - p[1]], k = 0.42 / Math.hypot(d[0], d[1]);
  S.vector([p[0] + d[0] * k, p[1] + d[1] * k], [q[0] - d[0] * k, q[1] - d[1] * k], { color: on ? C.red : '#A9B1CC', width: on ? 3 : 1.8 });
}
S.build(function (p) {
  var back = p.step === 1, n = Math.round(p.n), sq = Y.indexOf(X[n] * X[n]);
  oval(1.15, 3.1); oval(-1.15, 2.5);
  X.forEach(function (x, i) { S.label('$' + S.num(x) + '$', top(i), { at: 'c', size: 18, color: !back && i === n ? C.red : undefined }); });
  Y.forEach(function (y, k) { S.label('$' + y + '$', low(k), { at: 'c', size: 18, color: back && k === sq ? C.red : undefined }); });
  X.forEach(function (x, i) {
    var k = Y.indexOf(x * x);
    if (back) arrow(low(k), top(i), k === sq); else arrow(top(i), low(k), i === n);
  });
  var r = Math.abs(X[n]);
  if (!back) S.caption('Від $' + S.num(X[n]) + '$ — рівно одна стрілка: до $' + r * r + '$. Так від кожного числа вгорі, тож це функція');
  else S.caption(r ? 'Від $' + r * r + '$ — дві стрілки: до $' + r + '$ і до $−' + r + '$. Котру вибрати, правило не каже — це не функція' : 'Від $0$ стрілка одна, але від $4$ — дві, тож це не функція');
});
