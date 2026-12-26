// Клітинок менше, ніж чисел
// Слова: числа послідовні одиниці двійки
// n клітинок-остач; якщо чисел n + 1, дві потраплять в одну — їхня різниця ділиться на n.
var C = S.colors, KIND = ARGS._ || 'числа', ROW = KIND === 'послідовні';
S.view2d({ x: [-5, 5], y: [-1.3, 4.6], fit: true });
S.param('n', { min: 2, max: KIND === 'одиниці' ? 7 : 9, step: 1, value: ARGS.n || 5, label: '$n$', show: S.num });
if (KIND === 'числа' || ROW) S.param('s', { min: 1, max: 30, step: 1, value: ARGS.s || 3, label: ROW ? 'від' : 'інші числа', show: S.num });
/** [запис, значення] j-го числа. */
var GIVE = {
  'числа': function (j, s) { var v = 1 + ((s * 37 + j * 23 + j * j * s * 5) % 97); return ['' + v, v]; },
  'послідовні': function (j, s) { return ['' + (s + j), s + j]; },
  'одиниці': function (j) { var v = +'1111111111'.slice(0, j + 1); return [j < 4 ? '' + v : '1…1', v]; },
  'двійки': function (j) { return ['2^{' + (j + 1) + '}', Math.pow(2, j + 1)]; }
};
function told(a, b, n) {
  var d = Math.abs(b[1] - a[1]), hi = b[1] > a[1] ? b : a, lo = hi === b ? a : b;
  return '$' + (KIND === 'двійки' ? hi[0] + ' − ' + lo[0] : hi[1] + ' − ' + lo[1]) + ' = ' + d + ' = ' + n + ' · ' + d / n + '$';
}
S.build(function (p) {
  var n = p.n, w = 10 / n, box = [], pair = null;
  for (var j = 0; j < n + (ROW ? 0 : 1); j++) {
    var v = GIVE[KIND](j, p.s), r = v[1] % n;
    (box[r] = box[r] || []).push(v);
    if (box[r].length === 2 && !pair) pair = { r: r, a: box[r][0], b: v };
  }
  for (var i = 0; i < n; i++) {
    var x = -5 + i * w, L = box[i] || [], h = Math.min(1, 4.4 / Math.max(L.length, 1));
    S.label('$' + i + '$', [x + w / 2, -0.7], { room: [w, 1.1], color: C.violet });
    S.line([x + 0.08, 0], [x + w - 0.08, 0], { width: 3, color: C.violet });
    L.forEach(function (v, k) {
      var on = ROW ? i === 0 : pair && pair.r === i && k < 2;
      S.rect(x + 0.1, 0.1 + k * h, w - 0.2, h - 0.1, { color: on ? '#DDF5E8' : '#EDEBFD', edgeColor: on ? C.green : C.violet, label: '$' + v[0] + '$', labelColor: on ? '#0B8A4F' : C.violet });
    });
  }
  S.caption(ROW ? 'чисел $' + n + '$, остач $' + n + '$ — у кожній клітинці по одному\nкратне $' + n + '$ лише $' + box[0][0][0] + '$'
    : 'остач $' + n + '$, а чисел $' + (n + 1) + '$\n' + told(pair.a, pair.b, n));
});
