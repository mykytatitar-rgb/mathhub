// Чому все скорочується
// (a − b)(aⁿ⁻¹ + aⁿ⁻²b + … + bⁿ⁻¹) множимо двома рядками. n від 2 до 7; plus=1 — сума. Напр. @riznytsian n=7, plus=1
var N = ARGS.n || 4, SUM = !!ARGS.plus, C = S.colors, ROWS = [0, 1.2, 2.2, 3.4];      // де стоять: другий множник, рядок від a, рядок від b, підсумок
if (N < 2 || N > 7 || N % 1) throw new Error('показую цілі степені від 2 до 7, а тут n = ' + S.num(N));
var LOOK = { top: ['#F3F2F8', '#8E8BAD', C.ink], a: ['#EDEBFD', C.violet, C.violet], b: ['#E4ECFF', C.blue, C.blue], end: ['#C9F0DA', C.green, '#0B8A4F'], bad: ['#FDE8E8', C.red, '#C2343A'], none: ['#FFFFFF', '#8E8BAD', C.ink] };

function power(letter, k) { return k ? letter + (k > 1 ? '^' + k : '') : ''; }
/** Одночлен a^i·b^j зі знаком s; first — на початку, без плюса. */
function term(s, i, j, first) { return (s < 0 ? '−' : first ? '' : '+') + power('a', i) + power('b', j); }
/** Знак k-го доданка другого множника. */
function sign(k) { return SUM && k % 2 ? -1 : 1; }

/** Другий множник рядком; довгий — з крапками. */
function second(n) {
  var L = [];
  for (var k = 0; k < n; k++) L.push(term(sign(k), n - 1 - k, k, !k).replace(/^([+−])/, ' $1 '));
  return L.length < 4 ? L.join('') : L[0] + L[1].slice(0, 3) + '…' + L[n - 1];
}
var two = 'a ' + (SUM ? '+' : '−') + ' b';
function told(n) {
  var got = 'a^' + n + (sign(n - 1) > 0 === SUM ? ' + ' : ' − ') + 'b^' + n, product = '(' + two + ')(' + second(n) + ')';
  return ['$' + two + '$ множимо на кожен доданок',
    'На $a$: степінь $a$ більшає на $1$',
    'На $' + (SUM ? 'b' : '−b') + '$: степінь $b$ більшає' + (SUM ? ' на $1$' : ', знак — мінус'),
    'Однакові доданки з $+$ і $−$ зникають',
    SUM && n % 2 === 0 ? '$' + product + ' = ' + got + '$\nЗнак не той: $a^' + n + ' + b^' + n + '$ так не розкласти' : '$' + got + ' = ' + product + '$'];
}

var tall;                       // у вузькому вікні таблиця стоїть: доданки один під одним
/** Клітинка k рядка row (обидва можуть бути й дробові — коли плитка їде). */
function at(k, row) { return tall ? [row, -k] : [k, -row]; }
function tile(k, row, text, look, alpha) {
  if (alpha < 0.02) return;
  var c = at(k, row), w = tall ? 0.92 : 0.94, h = tall ? 0.94 : 0.9;
  S.rect(c[0] - w / 2, c[1] - h / 2, w, h, { color: LOOK[look][0], edgeColor: LOOK[look][1], width: 2, alpha: alpha });
  if (text && alpha > 0.5) S.label('$' + text + '$', c, { room: [w * 1.05, tall ? 1.25 : h], color: LOOK[look][2] });
}

S.view2d({ fit: true, stretch: true, pad: [8, 6, 10] });
S.param('n', { min: 2, max: 7, step: 1, value: N, label: '$n$', show: S.num });
S.steps(['добуток', 'множимо на $a$', 'множимо на $' + (SUM ? 'b' : '−b') + '$', 'пари', 'лишились краї']);
S.build(function (p) {
  var n = p.n, a = S.part(p.s, 0), b = S.part(p.s, 1), zero = S.part(p.s, 2), end = S.part(p.s, 3), w = S.window(), mid = (n - 1) / 2;
  tall = (w.x1 - w.x0) * w.sx < 600;
  S.fit([at(-1.5, -0.5), at(n + 0.5, ROWS[3] + 0.5)]);
  S.label('$· a$', at(-1, ROWS[1]), { room: [0.95, tall ? 1.25 : 0.9], color: C.violet });
  S.label(SUM ? '$· b$' : '$· (−b)$', at(-1, ROWS[2]), { room: [0.95, tall ? 1.25 : 0.9], color: C.blue });
  tile(S.mix(0, mid - 0.5, end), S.mix(S.mix(ROWS[0], ROWS[1], a), ROWS[3], end), term(1, n, 0, true), zero ? 'end' : 'a', a);
  for (var k = 0; k < n; k++) {
    var s = sign(k), t = SUM ? s : -s, wrong = SUM && t < 0, left = 1 - 0.6 * end;
    tile(k, ROWS[0], term(s, n - 1 - k, k, !k), 'top', 1);
    if (k) tile(k, S.mix(ROWS[0], ROWS[1], a), end ? '' : term(s, n - k, k), 'a', a * left);
    if (k < n - 1) tile(k + b, S.mix(ROWS[0], ROWS[2], b), end ? '' : term(t, n - 1 - k, k + 1), 'b', b * left);
    if (k && zero && end < 0.5) {
      S.line(at(k + 0.4, ROWS[1] - 0.4), at(k - 0.4, ROWS[1] + 0.4 + zero), { color: C.red, width: 2.4 });
      tile(k, ROWS[3], '0', 'none', zero * (1 - end));
    }
  }
  tile(S.mix(n - 1 + b, mid + 0.5, end), S.mix(S.mix(ROWS[0], ROWS[2], b), ROWS[3], end), term(t, 0, n), !zero ? 'b' : wrong ? 'bad' : 'end', b);
  S.caption(told(n)[p.step]);
});
