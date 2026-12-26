// Ріжемо прямокутник на квадрати
// Щоразу відрізаємо найбільший квадрат: НСД сторін не змінюється, а останній квадрат — сам НСД. Напр. a=525, b=231; k — скільки вже відрізано.
var C = S.colors, A = ARGS.a || 525, B = ARGS.b || 231, U = 10 / Math.max(A, B), CUT = [], LEFT = [[A, B]];
(function cut(x, y, w, h) {
  var s = Math.min(w, h);
  if (!s) return;
  CUT.push([x, y, s]); LEFT.push(w > h ? [w - s, h] : [w, h - s]);
  if (w > h) cut(x + s, y, w - s, h); else cut(x, y + s, w, h - s);
})(0, 0, A, B);
S.view2d({ x: [-1.9, 10.4], y: [-1.3, B * U + 0.4], fit: true });
S.param('k', { min: 0, max: CUT.length, step: 1, value: ARGS.k === undefined ? CUT.length : ARGS.k, label: 'відрізано', show: S.num });
function nsd(w, h) { return 'НСД(' + S.num(w) + '; ' + S.num(h) + ')'; }
/** «525 = 231 · 2 + 63» — ділення, частиною якого є k-й квадрат. */
function division(k) {
  var s = CUT[k - 1][2], first = k, last = k;
  while (first > 1 && CUT[first - 2][2] === s) first--;
  while (CUT[last] && CUT[last][2] === s) last++;
  var whole = Math.max.apply(null, LEFT[first - 1]);
  return S.num(whole) + ' = ' + S.num(s) + ' · ' + (last - first + 1) + ' + ' + S.num(whole - s * (last - first + 1));
}
S.build(function (p) {
  S.rect(0, 0, A * U, B * U, { color: '#FFFFFF', edgeColor: '#1D1B3A' });
  CUT.slice(0, p.k).forEach(function (q, i) {
    var last = q[2] === CUT[CUT.length - 1][2], s = q[2] * U, ink = last ? C.green : [C.violet, C.blue, '#B7791F'][Math.round(q[2]) % 3];
    S.rect(q[0] * U, q[1] * U, s, s, { color: last ? '#DDF5E8' : i % 2 ? '#F6F5FF' : '#EDEBFD', edgeColor: ink, label: s > 0.8 ? '$' + S.num(q[2]) + '$' : '', labelColor: last ? '#0B8A4F' : ink });
  });
  S.label('$' + S.num(A) + '$', [A * U / 2, -0.7], { room: [3, 1.1] }); S.label('$' + S.num(B) + '$', [-1, B * U / 2], { room: [1.7, 1.1] });
  var left = LEFT[p.k], done = p.k === CUT.length;
  S.caption((p.k ? '$' + division(p.k) + '$' : 'відрізаємо найбільший квадрат') + '\n$' + nsd(A, B) + (done ? ' = ' + S.num(CUT[p.k - 1][2]) + '$ — останній квадрат' : (p.k ? ' = ' + nsd(left[0], left[1]) : '') + '$'));
});
