// Три множини: додаємо й віднімаємо
// Число в частині — скільки разів її пораховано. o — крок формули.
var C = S.colors, K = [[-1.3, 0.8], [1.3, 0.8], [0, -1.3]], R = 2.3, NAMES = ['A', 'B', 'C'], INK = [C.violet, C.blue, C.amber], TAG = [[-3.1, 2.9], [3.1, 2.9], [2.2, -3.1]];
var PART = [[[-2.4, 1.3], 1], [[2.4, 1.3], 1], [[0, -2.6], 1], [[0, 1.75], 2], [[-1.35, -0.6], 2], [[1.35, -0.6], 2], [[0, 0.1], 3]];
var TIMES = [{ 1: 1, 2: 2, 3: 3 }, { 1: 1, 2: 1, 3: 0 }, { 1: 1, 2: 1, 3: 1 }];
var SAY = ['$n(A) + n(B) + n(C)$\nспільне двох пораховано двічі, трьох — тричі', '$− n(A ∩ B) − n(B ∩ C) − n(C ∩ A)$\nспільне для трьох зникло зовсім', '$+ n(A ∩ B ∩ C)$\nтепер кожного пораховано рівно раз'];
S.view2d({ x: [-4, 4], y: [-3.9, 3.5], fit: true });
S.param('o', { min: 0, max: 2, step: 1, value: ARGS.o || 0, label: 'крок', show: function (o) { return ['додали', 'відняли', 'повернули'][o]; } });
S.build(function (p) {
  K.forEach(function (c, i) {
    S.circle(c, R, { color: INK[i], width: 3 });
    S.label('$' + NAMES[i] + '$', TAG[i], { at: 'c', size: 22, color: INK[i] });
  });
  PART.forEach(function (q) {
    var n = TIMES[p.o][q[1]];
    S.label('$' + n + '$', q[0], { at: 'c', size: 24, color: n === 1 ? '#0B8A4F' : C.red });
  });
  S.caption(SAY[p.o]);
});
