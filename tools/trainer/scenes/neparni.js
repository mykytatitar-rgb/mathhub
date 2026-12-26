// Пʼять чисел: зайва клітинка
// Число — клітинки у два ряди: у непарного одна без пари.
var C = S.colors, D = [3, 5, 1, 7, 3];
S.view2d({ x: [-0.6, 15.4], y: [-1.6, 3], fit: true });
S.param('k', { min: 0, max: 5, step: 1, value: typeof ARGS.k === 'number' ? ARGS.k : 5, label: 'непарних', show: S.num });
S.build(function (p) {
  var x = 0, total = 0;
  D.forEach(function (d, i) {
    var odd = i < p.k, v = odd ? d : d + 1;
    total += v;
    for (var j = 0; j < v; j++) S.rect(x + Math.floor(j / 2) * 0.8, j % 2 ? 0 : 0.8, 0.74, 0.74, { color: odd && j === v - 1 ? '#FBC9C9' : '#EDEBFD', edgeColor: odd && j === v - 1 ? C.red : C.violet });
    S.label('$' + v + '$', [x + Math.ceil(v / 2) * 0.4, -0.7], { at: 'c', size: 22, color: odd ? C.red : C.violet });
    x += Math.ceil(v / 2) * 0.8 + 0.7;
  });
  S.caption('зайвих клітинок: $' + p.k + '$\nсума $' + total + '$ — ' + (total % 2 ? 'непарна, а $200$ — парне' : 'парна') + (p.k < 5 ? '\nале є парний множник — добуток теж парний' : ''));
});
