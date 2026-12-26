// Цифри по колу
// Кратне d число з n цифр; починаємо читати з іншої цифри. n=5, d=41 чи n=6, d=37.
var A = Object.assign({ n: 5, d: 41, s: 1 }, ARGS), C = S.colors, n = A.n, d = A.d, LOW = Math.ceil(Math.pow(10, n - 1) / d), STEP = 397, NAMES = 'abcdef';
S.view2d({ x: [-3.4, 3.4], y: [-3.1, 3.1], fit: true });
S.param('i', { min: 0, max: 20, step: 1, value: A.i || 3, label: 'інше число', show: function (i) { return S.num(i + 1); } });
S.param('s', { min: 0, max: n - 1, step: 1, value: A.s, label: 'починаємо з', show: function (s) { return NAMES[s]; } });
function at(i, r) { var t = Math.PI / 2 - 2 * Math.PI * i / n; return [r * Math.cos(t), r * Math.sin(t)]; }
S.build(function (p) {
  var top = Math.floor((Math.pow(10, n) - 1) / d), k = LOW + (p.i * STEP * (n === 6 ? 9 : 1) + 57) % (top - LOW), D = String(d * k).split(''), said = D.slice(p.s).concat(D.slice(0, p.s)).join('');
  S.circle([0, 0], 2, { color: '#C9CBDD', width: 2 });
  D.forEach(function (c, i) {
    var first = i === p.s;
    S.circle(at(i, 2), 0.52, { fill: first ? '#DDF5E8' : '#FFFFFF', color: first ? C.green : C.violet, width: first ? 4 : 2 });
    S.label('$' + c + '$', at(i, 2), { room: [1, 1.2], color: first ? '#0B8A4F' : C.violet });
    S.label('$' + NAMES[i] + '$', at(i, 2.95), { room: [0.9, 1] });
  });
  S.vector(at(p.s + 0.3, 1.25), at(p.s + 0.75, 1.25), { color: C.green, width: 3 });
  S.caption('$A = ' + D.join('') + ' = ' + d + ' · ' + k + '$\n' + (p.s ? '$' + said + ' = ' + d + ' · ' + Number(said) / d + '$' : 'починаємо з $a$ — це саме $A$'));
});
