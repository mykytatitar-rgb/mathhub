// Число за цифрами
// Слова: 8.10 8.11 8.12 8.13 8.27 8.28 8.29 8.35 8.36
// Кожний рядок — число, кожний стовпчик — розряд; праворуч — скільки це разом.
var C = S.colors, INK = { a: C.violet, b: C.blue, c: C.amber }, KEY = ARGS._ || '8.10';
/* [рядки, знак, на що ділиться сума (різниця), решта множника, питаємо про квадрат] */
var ALL = {
  '8.10': [['ab', 'ba'], '+', 11, 'a+b'], '8.11': [['ab', 'ba'], '−', 9, 'a-b'], '8.12': [['abc', 'bca', 'cab'], '+', 111, 'a+b+c'], '8.13': [['abc', 'cba'], '−', 99, 'a-c'],
  '8.27': [['ab', 'ba'], '−', 9, 'a-b', 1], '8.28': [['abc', 'cba'], '−', 99, 'a-c', 1], '8.29': [['abc', 'bca', 'cab'], '+', 111, 'a+b+c', 1],
  '8.35': [['abc', 'bca', 'cab'], '+', 111, 'a+b+c'], '8.36': [['aba'], '+', 7, '14a+b']
};
var T = ALL[KEY], ROWS = T[0], n = ROWS[0].length, SEVEN = KEY === '8.36', BY37 = KEY === '8.35', rest = S.fn(T[3]);
S.view2d({ x: [-1.6, n + 3.4], y: [-ROWS.length - 1.5, 1.2], fit: true });
function digit(name, value) { S.param(name, { min: name === 'a' ? 1 : 0, max: 9, step: 1, value: value, label: '$' + name + '$', show: S.num }); }
if (BY37) S.param('k', { min: 3, max: 27, step: 1, value: ARGS.k || 7, label: '$k$', show: S.num });
else if (SEVEN) S.param('i', { min: 1, max: 12, step: 1, value: ARGS.i || 3, label: 'приклад', show: S.num });
else { digit('a', ARGS.a || 7); digit('b', ARGS.b || 3); if (n > 2) digit('c', ARGS.c || 5); }
var SEVENS = [];
if (SEVEN) for (var a = 1; a < 10; a++) for (var b = 0; b < 10; b++) if ((a + b) % 7 === 0) SEVENS.push({ a: a, b: b });
function digits(p) {
  if (SEVEN) return SEVENS[p.i - 1];
  if (!BY37) return { a: p.a, b: p.b, c: p.c || 0 };
  var v = 37 * p.k; return { a: Math.floor(v / 100), b: Math.floor(v / 10) % 10, c: v % 10 };
}
function value(word, d) { return word.split('').reduce(function (v, c) { return 10 * v + d[c]; }, 0); }
function square(v) { return v > 0 && Number.isInteger(Math.sqrt(v)); }
function told(d, total) {
  var k = rest(d), sum = '$' + T[2] + ' · ' + (k < 0 ? '(' + S.num(k) + ')' : k) + ' = ' + S.num(total) + '$';
  if (SEVEN) return '$a + b = ' + (d.a + d.b) + '$ ділиться на $7$\n$' + total + ' = 7 · ' + total / 7 + '$';
  if (BY37) return '$' + value('abc', d) + ' = 37 · ' + value('abc', d) / 37 + '$\nрешта: $' + total + ' − ' + value('abc', d) + ' = ' + (total - value('abc', d)) + ' = 37 · ' + (total - value('abc', d)) / 37 + '$';
  if (!T[4]) return sum + '\nмножник $' + T[2] + '$ — за будь-яких цифр';
  return sum + '\n' + (square(total) ? 'це $' + Math.sqrt(total) + '^2$ — квадрат' : total > 0 ? 'не квадрат' : 'не квадрат натурального числа');
}
S.build(function (p) {
  var d = digits(p), total = 0;
  ['сот.', 'дес.', 'од.'].slice(3 - n).forEach(function (s, i) { S.label(s, [i + 0.5, 0.75], { room: [1.05, 0.7] }); });
  ROWS.forEach(function (w, i) {
    var v = value(w, d);
    total += i && T[1] === '−' ? -v : v;
    if (i) S.label('$' + T[1] + '$', [-0.7, -i], { room: [1, 1] });
    w.split('').forEach(function (c, j) {
      S.rect(j + 0.04, -i - 0.44, 0.92, 0.88, { color: '#F7F6FD', edgeColor: INK[c] });
      S.label('$' + d[c] + '$', [j + 0.5, -i], { room: [0.92, 1.1], color: INK[c] });
    });
    S.label('$' + v + '$', [n + 1.7, -i], { room: [3, 1.1] });
  });
  var y = -ROWS.length;
  S.line([-1, y + 0.45], [n + 2.9, y + 0.45], { width: 2 });
  S.label('$' + S.num(total) + '$', [n + 1.7, y - 0.1], { room: [3, 1.1], color: T[4] ? (square(total) ? '#0B8A4F' : C.red) : '#0B8A4F' });
  S.caption(told(d, total));
});
