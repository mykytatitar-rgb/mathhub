// Замість зірочок
// Слова: теорія 11.9 11.10 11.11 11.12 11.13 11.14 11.15 11.16
// Перебрано всі цифри: стовпчик — перша зірочка, рядок — друга. Зелене — годиться.
var C = S.colors;
/* [запис, на що ділиться: взаємно прості частини] */
var ALL = {
  'теорія': ['5x2y', [9, 5]],
  '11.9': ['x15y', [3, 5]], '11.10': ['x34y', [9, 5]], '11.11': ['x74y', [9, 2]], '11.12': ['3x4y', [9]], '11.13': ['187674x', [3, 11]],
  '11.14': ['283x64y', [11, 5]], '11.15': ['42x4y', [9, 8]], '11.16': ['62xy427', [9, 11]]
};
var T = ALL[ARGS._ || '11.12'], BY = T[1], ALLOF = BY.reduce(function (a, b) { return a * b; }), TWO = /y/.test(T[0]), FROM = T[0][0] === 'x' ? 1 : 0;
var INK = [[C.violet, '#EDEBFD'], [C.blue, '#E2EEFE']], YES = [C.green, '#C9F0DA'], NO = ['#DEDCEC', '#FFFFFF'];
function value(x, y) { return Number(T[0].replace('x', x).replace('y', y)); }
function look(v) { return v % ALLOF === 0 ? YES : v % BY[0] === 0 ? INK[0] : BY[1] && v % BY[1] === 0 ? INK[1] : NO; }
var FOUND = []; for (var i = FROM; i < 10; i++) for (var j = 0; j < (TWO ? 10 : 1); j++) if (value(i, j) % ALLOF === 0) FOUND.push([i, j]);
FOUND.sort(function (a, b) { return value(a[0], a[1]) - value(b[0], b[1]); });
S.view2d(TWO ? { x: [-1.2, 13.2], y: [-10.2, 1.2], fit: true } : { x: [-2.6, 10.1], y: [-3.4, 1.2], fit: true });
S.param('x', { min: FROM, max: 9, step: 1, value: FOUND[0][0], label: TWO ? 'перша' : 'цифра', show: S.num });
if (TWO) S.param('y', { min: 0, max: 9, step: 1, value: FOUND[0][1], label: 'друга', show: S.num });
function cell(x, y, ink, on) { S.rect(x + 0.05, y + 0.05, 0.9, 0.9, { color: ink[1], edgeColor: on ? C.red : ink[0], width: on ? 4 : 2 }); }
function table(p) {
  for (var y = 0; y < 10; y++) {
    S.label('$' + y + '$', [-0.6, -y - 0.5], { room: [0.9, 1], color: C.blue });
    for (var x = FROM; x < 10; x++) cell(x, -y - 1, look(value(x, y)), x === p.x && y === p.y);
  }
  BY.map(function (m, i) { return [m, INK[i]]; }).slice(0, BY[1] ? 2 : 0).concat([[ALLOF, YES]]).forEach(function (t, i) {
    cell(10.5, -2 - 1.6 * i, t[1]); S.label('$⋮ ' + t[0] + '$', [12.35, -1.5 - 1.6 * i], { room: [1.6, 1.2] });
  });
}
function rows(p) {
  BY.concat([ALLOF]).forEach(function (m, r) {
    S.label('$⋮ ' + m + '$', [-1.4, -1.1 * r - 0.5], { room: [2, 1] });
    for (var x = FROM; x < 10; x++) cell(x, -1.1 * r - 1, value(x) % m ? NO : r < BY.length ? INK[r] : YES, x === p.x);
  });
}
S.build(function (p) {
  for (var x = FROM; x < 10; x++) S.label('$' + x + '$', [x + 0.5, 0.55], { room: [0.9, 1], color: C.violet });
  (TWO ? table : rows)(p);
  var v = value(p.x, p.y), rest = v % ALLOF;
  S.caption('$' + v + ' = ' + ALLOF + ' · ' + Math.floor(v / ALLOF) + (rest ? ' + ' + rest : '') + '$' + (rest ? ' — не годиться' : ' — годиться') + '\nусього таких чисел: $' + FOUND.length + '$');
});
