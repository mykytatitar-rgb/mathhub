// Точки, рівновіддалені від сторін кута
var C = S.colors, G = Math.PI / 180, F = 70, D = 6;
S.view2d({ x: [-0.8, 8.4], y: [-1, 7.6], fit: true });
S.param('t', { min: 10, max: 60, step: 5, value: 35, label: 'напрям на точку', show: function (v) { return S.num(v) + '°'; } });
S.build(function (p) {
  function on(a, r) { return [r * Math.cos(a * G), r * Math.sin(a * G)]; }
  var X = on(p.t, D), low = on(0, D * Math.cos(p.t * G)), up = on(F, D * Math.cos((F - p.t) * G)), even = p.t * 2 === F, color = even ? '#0B8A4F' : C.red;
  function r1(v) { return S.num(Math.round(v * 10) / 10); }
  S.line([0, 0], on(0, 8), { color: C.violet, width: 3 }); S.line([0, 0], on(F, 7.6), { color: C.violet, width: 3 });
  S.line([0, 0], on(F / 2, 8), { color: C.blue, dashed: true });
  var a = r1(D * Math.sin(p.t * G)), b = r1(D * Math.sin((F - p.t) * G));
  S.line(X, low, { color: color, label: '$' + a + '$' }); S.line(X, up, { color: color, label: '$' + b + '$' });
  S.angle(X, low, [0, 0], { r: 0.4 }); S.angle(X, up, [0, 0], { r: 0.4 });
  S.point(X, { color: color, r: 7 });
  S.caption('до сторін $' + a + '$ і $' + b + '$ — ' + (even ? 'порівну\nточка на бісектрисі' : 'не порівну\nточка не на бісектрисі'));
});
