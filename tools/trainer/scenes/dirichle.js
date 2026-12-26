// Девʼять цифр, девʼятнадцять місць
// Три однакові цифри знайдуться завжди: лишаємо їх — і маємо d · 111.
var C = S.colors;
S.view2d({ x: [-0.4, 19.4], y: [-1.2, 8.4], fit: true });
S.param('s', { min: 1, max: 30, step: 1, value: ARGS.s || 1, label: 'інше число', show: S.num });
function digits(seed) { for (var L = [], v = seed * 7919 + 13; L.length < 19;) { v = (v * 1103515245 + 12345) % 2147483648; L.push(1 + Math.floor(v / 65536) % 9); } return L; }
S.build(function (p) {
  var L = digits(p.s), box = {}, left = null;
  L.forEach(function (d, i) { (box[d] = box[d] || []).push(i); if (!left && box[d].length === 3) left = d; });
  L.forEach(function (d, i) {
    var kept = d === left && box[left].indexOf(i) < 3;
    S.label('$' + d + '$', [i + 0.5, 7.6], { at: 'c', size: 22, color: kept ? '#0B8A4F' : '#8E8BAD' });
    if (!kept) S.line([i + 0.15, 7.3], [i + 0.85, 7.9], { color: C.red, width: 1.6 });
  });
  for (var d = 1; d <= 9; d++) {
    var x = 0.7 + (d - 1) * 2;
    (box[d] || []).forEach(function (_, j) { S.rect(x, 0.1 + j * 0.92, 1.6, 0.84, { color: d === left && j < 3 ? '#DDF5E8' : '#EDEBFD', edgeColor: d === left && j < 3 ? C.green : C.violet }); });
    S.label('$' + d + '$', [x + 0.8, -0.6], { at: 'c', size: 22, color: d === left ? '#0B8A4F' : C.violet });
  }
  S.line([0.4, 0], [18.8, 0], { width: 2 });
  S.caption('цифр $19$, різних — щонайбільше $9$, а $9 · 2 = 18$\nлишаємо три однакові: $' + left + '' + left + '' + left + ' = 111 · ' + left + '$');
});
