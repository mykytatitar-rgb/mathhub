// Що лишається від розряду
// Стовпчик — цифра; під нею остача її розряду. На 3 і 9 — скрізь 1, на 11 — то 1, то −1, на 2ᵏ і 5ᵏ — нулі, крім кінця.
var C = S.colors, MODS = [3, 9, 11, 2, 5, 4, 25, 8, 125, 16, 625], TAIL = { 2: 1, 5: 1, 4: 2, 25: 2, 8: 3, 125: 3, 16: 4, 625: 4 };
var LIST = [44253, 1757217, 2223075, 485761, 2387605];
if (ARGS.n) LIST = [ARGS.n].concat(LIST.filter(function (n) { return n !== ARGS.n; }));
S.view2d({ x: [-5.1, 5.1], y: [-3.6, 0.7], fit: true });
S.param('i', { min: 1, max: LIST.length, step: 1, value: 1, label: 'число', show: function (v) { return '$' + (LIST[v - 1] < 1e7 ? LIST[v - 1] : v) + '$'; } });
S.param('j', { min: 1, max: MODS.length, step: 1, value: Math.max(0, MODS.indexOf(ARGS.m || 9)) + 1, label: 'ділимо на', show: function (v) { return '$' + MODS[v - 1] + '$'; } });
function tile(x, y, w, text, ink, fill) { S.rect(x + 0.04, y - 0.5, w - 0.08, 1, { color: fill, edgeColor: ink, label: '$' + text + '$', labelColor: ink }); }
/** Сума цифр (на 11 — зі знаками, справа наліво): [запис, значення]. */
function total(d, m) {
  var sum = 0, text = '';
  d.slice().reverse().forEach(function (c, k) {
    var minus = m === 11 && k % 2;
    sum += minus ? -c : c;
    text += k ? (minus ? ' − ' : ' + ') + c : c;
  });
  return [text, sum];
}
function verdict(rest, m) { return rest ? 'остача $' + rest + '$ — на $' + m + '$ не ділиться' : 'на $' + m + '$ ділиться'; }
S.build(function (p) {
  var n = LIST[p.i - 1], m = MODS[p.j - 1], d = String(n).split('').map(Number), L = d.length, w = Math.min(10 / L, 1.4), x0 = -L * w / 2, tail = TAIL[m] || 0;
  d.forEach(function (c, i) {
    var k = L - 1 - i, off = tail && k >= tail, minus = m === 11 && k % 2;
    tile(x0 + i * w, 0, w, c, off ? '#8E8BAD' : C.violet, off ? '#F7F6FD' : '#EDEBFD');
    if (!tail || off) tile(x0 + i * w, -1.3, w, off ? 0 : minus ? '−1' : 1, off ? '#8E8BAD' : minus ? C.red : '#0B8A4F', off ? '#FFFFFF' : minus ? '#FDE8E8' : '#DDF5E8');
  });
  if (tail) {
    var part = Math.pow(10, tail), end = n % part, from = Math.max(0, L - tail);
    tile(x0 + from * w, -1.3, (L - from) * w, end, '#0B8A4F', '#DDF5E8');
    S.label('$' + n + ' = ' + Math.floor(n / part) + ' · ' + part + ' + ' + end + '$', [0, -2.8], { room: [10, 1.1] });
    S.caption('$' + part + ' ⋮ ' + m + '$ — важить лише $' + end + '$\n' + verdict(n % m, m));
    return;
  }
  var t = total(d, m);
  S.label('$' + (L > 9 ? 'сума = ' : t[0] + ' = ') + S.num(t[1]) + '$', [0, -2.8], { room: [10, 1.1] });
  S.caption('розряди дають остачу $1$' + (m === 11 ? ' і $−1$ по черзі' : '') + '\n' + verdict(n % m, m));
});
