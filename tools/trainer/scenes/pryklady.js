// Перевірка на числах
// Слова: 8.1 8.2 8.3 8.4 8.5 8.6 8.7 8.8 8.9 8.14 8.15 8.16 8.17 8.18 8.19 8.30 8.31 8.32 8.33 8.34 8.38 суми множник ланцюг добуток приклад1 приклад4
// Число розбито на рівні блоки: ділиться — блоки входять цілими. Фіолетове дано, зелене треба довести.
var C = S.colors, W = 9, MAX = 12;
/* [літери, що дано, що треба]; рядок — [запис, на що ділиться]. */
var ALL = {
  '8.1': ['a', [['a', '5']], ['8a', '40']], '8.2': ['b', [['b', '7']], ['6b', '42']],
  '8.3': ['m', [['m', '6']], ['m^2-4m', '12']], '8.4': ['n', [['n', '4']], ['n^2+8n', '16']],
  '8.5': ['cd', [['c', '4'], ['d', '6']], ['6c+4d', '24']], '8.6': ['pq', [['p', '5'], ['q', '8']], ['8p-5q', '40']],
  '8.7': ['abc', [['a', 'c'], ['a+b', 'c']], ['b', 'c']], '8.8': ['ab', [['a+3', '13'], ['b+29', '13']], ['a-b', '13']],
  '8.9': ['mn', [['m+5', '17'], ['39-n', '17']], ['m+n', '17']], '8.14': ['ab', [], ['a^2*b-b^2*a', '2']],
  '8.15': ['abm', [['a*m', 'a+b']], ['b*m', 'a+b']], '8.16': ['xyz', [['x*z', 'z-y']], ['x*y', 'z-y']],
  '8.17': ['mnk', [['m-n', 'k'], ['m*n', 'k']], ['m^3+n^3', 'k']], '8.18': ['abmn', [['a*b-m*n', 'b-m']], ['a*m-b*n', 'b-m']],
  '8.19': ['abcd', [['a*b+c*d', 'a+c']], ['a*d+b*c', 'a+c']], '8.30': ['xy', [['3x+8y', '19']], ['13x+3y', '19']],
  '8.31': ['cd', [['2c+5d', '17']], ['11c+2d', '17']], '8.32': ['xy', [['3x+10y', '13']], ['(3x+10y)*(3y+10x)', '169']],
  '8.33': ['mn', [['n^2', 'm+n']], ['m^3', 'm+n']], '8.34': ['ab', [['a^3', 'a^2+b^2']], ['b^4', 'a^2+b^2']],
  '8.38': ['n', [], ['3^(2n+1)+1', '4']],
  'суми': ['abc', [['a', 'c'], ['b', 'c']], ['a+b', 'c']], 'множник': ['abk', [['a', 'b']], ['k*a', 'b']], 'ланцюг': ['abc', [['a', 'b'], ['b', 'c']], ['a', 'c']],
  'добуток': ['abmn', [['a', 'm'], ['b', 'n']], ['a*b', 'm*n']],
  'приклад1': ['abc', [['a+b', 'c'], ['a*b', 'c']], ['a^3-b^3', 'c']], 'приклад4': ['xy', [['6x+11y', '31']], ['x+7y', '31']]
};
var T = ALL[ARGS._ || 'суми'], NAMES = T[0].split(''), BARS = T[1].concat([T[2]]).map(function (b) { return { t: b[0], m: b[1], f: S.fn(b[0]), g: S.fn(b[1]) }; });
/** Не показове: дільник 1, нуль, однакові числа чи завеликі. */
function good(e, limit) {
  var seen = NAMES.map(function (n) { return e[n]; });
  return seen.every(function (v, i) { return seen.indexOf(v) === i; }) && BARS.every(function (b) {
    var v = b.f(e), m = b.g(e), k = v / m;
    return m > 1 && v > 0 && Number.isInteger(k) && k <= limit;
  });
}
/** Числа, що справджують умову: від менших сум, без повторів першого числа поспіль. */
function search(limit) {
  var out = [], top = [0, 60, 40, 24, 12][NAMES.length];
  (function pick(i, e) {
    if (i === NAMES.length) { if (good(e, limit)) out.push(Object.assign({}, e)); return; }
    for (var v = 1; v <= top; v++) { e[NAMES[i]] = v; pick(i + 1, e); }
  })(0, {});
  function sum(e) { return NAMES.reduce(function (s, n) { return s + e[n]; }, 0); }
  out.sort(function (p, q) { return sum(p) - sum(q); });
  return out.filter(function (e, i) { return !i || BARS[0].f(e) !== BARS[0].f(out[i - 1]); }).slice(0, 8);
}
var LIST = ARGS._ === '8.38' ? [1, 2, 3, 4, 5].map(function (n) { return { n: n }; }) : search(MAX);
if (LIST.length < 4) LIST = search(1e9);
var rows = BARS.length, STEP = 2.1;
S.view2d({ x: [-5, 5], y: [-STEP * rows + 0.5, 1.3], fit: true });
S.param('i', { min: 1, max: LIST.length, step: 1, value: Math.min(ARGS.i || 1, LIST.length), label: 'приклад', show: S.num });
function bar(b, e, y, wanted) {
  var v = b.f(e), m = b.g(e), k = v / m, n = Math.min(k, MAX), w = W / Math.max(n, 5), x0 = -n * w / 2, ink = wanted ? C.green : C.violet;
  S.label('$' + S.put(b.t, {}) + ' = ' + (/^[a-z]$|.{15}/.test(b.t) ? '' : S.num(v) + ' = ') + S.num(m) + ' · ' + S.num(k) + '$', [0, y + 0.72], { room: [12, 1.3], color: wanted ? '#0B8A4F' : C.violet });
  for (var i = 0; i < n; i++) {
    var gap = k > n && i === n - 2;
    S.rect(x0 + i * w, y - 0.36, w, 0.62, { color: gap ? '#FFFFFF' : wanted ? '#DDF5E8' : '#EDEBFD', edgeColor: ink, label: gap ? '…' : '$' + S.num(m) + '$', labelColor: ink });
  }
}
S.build(function (p) {
  var e = LIST[p.i - 1];
  BARS.forEach(function (b, i) { bar(b, e, -i * STEP, i === rows - 1); });
  S.caption(NAMES.map(function (n) { return '$' + n + ' = ' + S.num(e[n]) + '$'; }).join(', ') + '\nблоки по $' + S.num(BARS[rows - 1].g(e)) + '$ — цілі, без залишку');
});
