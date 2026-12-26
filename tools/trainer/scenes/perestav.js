// Ті самі цифри в іншому порядку
// Слова: зворотне
// Різниця двох чисел з тих самих цифр ділиться на 9; якщо цифр непарна кількість, а порядок зворотний, — на 99.
var C = S.colors, BACK = ARGS._ === 'зворотне', LIST = BACK ? [71523, 852, 9140627, 7415, 6103] : [7415, 52, 903, 8621, 5555];
if (ARGS.n) LIST = [ARGS.n].concat(LIST.filter(function (n) { return n !== ARGS.n; }));
S.view2d({ x: [-5.1, 5.1], y: [-3.4, 0.7], fit: true });
S.param('i', { min: 1, max: LIST.length, step: 1, value: 1, label: 'число', show: function (v) { return '$' + LIST[v - 1] + '$'; } });
if (!BACK) S.param('k', { min: 1, max: 23, step: 1, value: ARGS.k || 15, label: 'порядок', show: S.num });
/** k-й спосіб переставити: місця цифр. */
function order(L, k) {
  var left = [], out = [];
  for (var i = 0; i < L; i++) left.push(i);
  for (; left.length; k = Math.floor(k / (left.length + 1))) out.push(left.splice(k % left.length, 1)[0]);
  return out;
}
S.build(function (p) {
  var n = LIST[p.i - 1], d = String(n).split(''), L = d.length, w = 1.15, x0 = -L * w / 2;
  var at = BACK ? d.map(function (c, i) { return L - 1 - i; }) : order(L, p.k), other = Number(at.map(function (i) { return d[i]; }).join(''));
  function row(places, y) {
    places.forEach(function (from, i) {
      var odd = (L - 1 - from) % 2, ink = BACK ? (odd ? '#8A5A10' : C.violet) : C.violet;
      S.rect(x0 + i * w + 0.05, y - 0.5, w - 0.1, 1, { color: BACK && odd ? '#FFF4D6' : '#EDEBFD', edgeColor: ink, label: '$' + d[from] + '$', labelColor: ink });
    });
  }
  row(d.map(function (c, i) { return i; }), 0); row(at, -1.3);
  var big = Math.max(n, other), small = Math.min(n, other), by = BACK && L % 2 ? 99 : 9;
  S.label('$' + big + ' − ' + small + ' = ' + (big - small) + '$', [0, -2.7], { room: [10, 1.1], color: '#0B8A4F' });
  S.caption('$' + (big - small) + ' = ' + by + ' · ' + (big - small) / by + '$\n' + (!BACK ? 'сума цифр та сама — та сама остача на $9$'
    : by === 99 ? 'колір не змінився: знаки для $11$ ті самі' : 'цифр парна кількість — кольори помінялись, на $11$ не гарантовано'));
});
