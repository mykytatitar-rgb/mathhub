// Усі підмножини
// Кожен елемент або беремо, або ні: з кожним новим підмножин удвічі більше. «1 2» — свої елементи, до чотирьох.
var C = S.colors, E = ARGS._ ? ARGS._.split(/\s+/) : ['a', 'b', 'c', 'd'], SHOW = [1, 2, 4, 8, 16];
S.view2d({ x: [0, 8], y: [0, 6], fit: true });
S.param('n', { min: 0, max: E.length, step: 1, value: ARGS._ ? E.length : 3, label: 'елементів', show: S.num });
/** Підмножини з n перших елементів, від порожньої до всієї. */
function subsets(n) {
  var out = [[]];
  E.slice(0, n).forEach(function (e) { out = out.concat(out.map(function (s) { return s.concat(e); })); });
  return out.sort(function (a, b) { return a.length - b.length; });
}
S.build(function (p) {
  var L = subsets(p.n), cols = Math.min(L.length, L.length > 8 ? 4 : 2), rows = L.length / cols, w = 8 / cols, h = Math.min(1.3, 6 / rows), top = 3 + rows * h / 2;
  L.forEach(function (s, i) {
    var x = (i % cols) * w, y = top - (Math.floor(i / cols) + 1) * h, ends = !s.length || s.length === p.n;
    S.rect(x + 0.08, y + 0.08, w - 0.16, h - 0.16, { color: ends ? '#FFF1CC' : '#EDEBFD', edgeColor: ends ? C.amber : C.violet });
    S.label('$' + (s.length ? '{' + s.join(', ') + '}' : '∅') + '$', [x + w / 2, y + h / 2], { at: 'c', size: cols > 2 ? 16 : 20 });
  });
  S.caption(p.n ? 'кожен елемент або беремо, або ні\n$' + E.slice(0, p.n).map(function () { return 2; }).join('·') + ' = ' + SHOW[p.n] + '$ ' + (p.n < 3 ? 'підмножини' : 'підмножин') : 'порожня множина\n$1$ підмножина — вона сама');
});
