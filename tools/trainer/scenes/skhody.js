// Сходи степенів
// Слова: добуток частка
// aⁿ: угору — помножити на a, униз — поділити. З m — два стрибки: aᵐ · aⁿ або aᵐ : aⁿ. Напр. @skhody a=3, n=-4; @skhody a=9, m=5, n=-7
var A = Object.assign({ a: 2 }, ARGS), BASE = fraction(A.a), DIV = A._ === 'частка', TWO = A.m != null || !!A._;
var INK = '#17163A', KEY = { violet: ['#E4E1FC', S.colors.violet, S.colors.violet], blue: ['#E4ECFF', S.colors.blue, S.colors.blue], green: ['#C9F0DA', S.colors.green, '#0B8A4F'], amber: ['#FFF4D6', S.colors.amber, '#8A5A10'], none: ['#F4F5FB', '#B4B9D2', INK] };
if (!A.a) throw new Error('основа має бути не нуль: 0 у нульовому й відʼємному степені не має змісту');
['m', 'n', 'from', 'to'].forEach(function (k) { if (A[k] != null && !Number.isInteger(A[k])) throw new Error('показники мають бути цілі, а тут ' + k + ' = ' + S.num(A[k])); });

/** Основа — нескоротний дріб: 0,2 → [1, 5]. */
function fraction(v) {
  for (var q = 1; q <= 1000; q++) { var p = Math.round(v * q); if (Math.abs(v * q - p) < 1e-9 * q) return [p, q]; }
  throw new Error('основа має бути цілим числом або дробом, наприклад a=2/3');
}
/* Сходи: від LO до HI (задовгі — лише девʼять сходинок довкола K0); K0 — показник n на початку. */
var M = TWO ? A.m || 0 : 0, SIGN = DIV ? -1 : 1, K0 = A.n != null ? A.n : TWO ? -2 : Math.max(-3, A.from != null ? A.from : -3), FAR = Math.max(4, Math.abs(K0));
var ends = TWO ? [0, M, M + SIGN * K0] : A.from != null || A.to != null ? [A.from != null ? A.from : -4, A.to != null ? A.to : 4, K0, 0] : [-FAR, FAR];
var LO = Math.min.apply(null, ends), HI = Math.max.apply(null, ends);
if (TWO && HI - LO < 11) { LO--; HI++; }
var COUNT = HI - LO + 1, SHORT = COUNT > 15;
if (SHORT && TWO) throw new Error('сходинок забагато: ' + COUNT + ', а вміщається 15 — візьміть менші показники');
if (SHORT) { LO = K0 < 0 ? K0 - 1 : K0 - 7; HI = LO + 8; }

/* ---------- Записи ---------- */
function group(t) { return t.length > 4 ? t.replace(/\B(?=(\d{3})+$)/g, '\u202F') : t; }
function raised(v, k) { for (var r = BigInt(1), b = BigInt(Math.abs(v)); k--;) r *= b; return group(String(r)); }
/** aᵏ → { minus, top, low }, цифрами. */
function value(k) {
  var n = Math.abs(k), F = k < 0 ? [BASE[1], BASE[0]] : BASE;
  return { minus: A.a < 0 && n % 2 ? '-' : '', top: raised(F[0], n), low: raised(F[1], n) };
}
function long(v) { return Math.max(v.top.length, v.low.length); }
function shown(v) { return v.minus + v.top + (v.low === '1' ? '' : '/' + v.low); }
/** Значення в підпис: для основи 10 — десятковий дріб, задовге — порожньо. */
function told(k) {
  var v = value(k);
  if (long(v) > 9) return '';
  return k < 0 && Math.abs(A.a) === 10 ? v.minus + '0,' + '0'.repeat(-k - 1) + '1' : shown(v);
}
function based(F) { var t = (F[0] < 0 ? '-' : '') + Math.abs(F[0]) + (F[1] === 1 ? '' : '/' + F[1]); return F[0] < 0 || F[1] > 1 ? '(' + t + ')' : t; }
var a = based(BASE), turned = based([Math.sign(BASE[0]) * BASE[1], Math.abs(BASE[0])]);
function power(k) { return a + '^{' + k + '}'; }
/** aᵏ = … = значення; те, що повторюється, — раз. */
function chain(list) { return '$' + list.filter(function (t, i) { return t && list.indexOf(t) === i; }).join(' = ') + '$'; }
function middle(k) {
  var n = Math.abs(k);
  if (n < 2) return '';
  if (k < 0) return BASE[1] === 1 ? '1/' + a + '^{' + n + '}' : turned + '^{' + n + '}';
  return n < 5 && BASE[1] === 1 ? new Array(n + 1).join('·' + a).slice(1) : '';
}
function one(k) {
  if (!k) return '$' + power(0) + ' = 1$: крок униз від $' + power(1) + '$ — це $' + a + ' : ' + a + '$\nугору — помножити на $' + a + '$, униз — поділити';
  return chain([power(k), middle(k), told(k)]) + '\n' + chain([power(-k), told(-k)]) + ' — обернене число';
}
function stairs(n) { var d = n % 10, t = n % 100; return n + (t > 10 && t < 15 || d === 0 || d > 4 ? ' сходинок' : d === 1 ? ' сходинку' : ' сходинки'); }
function both(k) {
  var d = SIGN * k, t = M + d, first = Math.abs(M), way = /к$/.test(stairs(first)) ? ' угору' : ' вгору';
  return chain([power(M) + (DIV ? ' : ' : ' · ') + power(k), a + '^{' + M + (d < 0 ? ' - ' : ' + ') + Math.abs(d) + '}', power(t), told(t)]) + '\n' +
    (M ? 'на ' + stairs(first) + (M > 0 ? way : ' униз') : 'лишаємось на $1$') + (d ? ', тоді на ' + Math.abs(d) + (d > 0 ? ' угору' : ' униз') : ' — і лишаємось');
}

/* ---------- Креслення: висоти й ширини рахуємо в пікселях, щоб написи вміщались у сходинку ---------- */
S.view2d({ x: [LO - 0.5, HI + 0.5], y: [0, 1], stretch: true, fit: true, pad: [10, 6, 10] });
S.param('n', { min: TWO ? Math.min(SIGN * (LO - M), SIGN * (HI - M)) : LO, max: TWO ? Math.max(SIGN * (LO - M), SIGN * (HI - M)) : HI, step: 1, value: K0, label: '$n$', show: S.num });

var TALL = BASE[1] > 1, DIGITS = based([Math.max(Math.abs(BASE[0]), BASE[1]), 1]).length, MINUS = A.a < 0 ? 1 : 0;
/** Ширина степеня основи шрифтом f: [основа, показник]; дробова основа — висока, показник біля неї — окремий напис. */
function spread(k, f) {
  var n = String(k).length;
  return TALL ? [1.1 * f * (1.7 + DIGITS / 2 + MINUS * 0.6), 9 * n * Math.max(1, f / 21)] : [1.1 * f * (DIGITS / 2 + MINUS * 1.2), 0.5 * f * n];
}
function need(k) { var w = spread(k, 15); return w[0] + w[1] + 4; }
/** Розміри для вікна: px — піксель по висоті, wide — пікселів у сходинці; dense — степінь не вміщається, лише показник;
    rows — є місце на значення (заради них у низькому вікні стрілки без написів: said). */
function sizes() {
  var w = S.window(), dense = w.sx < Math.max(need(LO), need(HI)), head = TALL && !dense ? 42 : 25, air = TWO ? 70 : TALL ? 62 : 44, said = true;
  var big = Math.min(1.5, Math.max(1, Math.min(w.sy / 260, w.sx / 46))), rows = w.sy - head - 46 - air > 3 * COUNT, base;
  if (!rows && !TWO && w.sy - head - 70 > 3 * COUNT) { rows = true; said = false; air = 24; }
  base = head + (rows ? 46 : 2);
  return { px: 1 / w.sy, wide: w.sx, dense: dense, rows: rows, said: said, big: big, head: head * big / w.sy, base: base * big / w.sy, rise: (1 - (base * big + air) / w.sy) / (COUNT - 1) };
}
function top(z, k) { return z.base + (k - LO) * z.rise; }

/** Дуга стрибка зі сходинки i на k; lift — наскільки вигнута, у пікселях. */
function jump(z, i, k, lift, color, text) {
  var g = 5 * z.px, y0 = top(z, i) + g, y1 = top(z, k) + g, c = Math.max(y0, y1) + lift * z.px;
  function at(t) { return [S.mix(i, k, t), (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * c + t * t * y1]; }
  var tip = 1 - Math.min(0.45, 15 / z.wide / Math.abs(k - i));
  S.curve(at, { t: [0, tip], n: 40, color: color, width: 3 });
  S.vector(at(tip), at(1), { color: color, width: 3 });
  if (text) S.label('$' + text + '$', at(0.5), { at: 'n', color: color, size: 17, gap: 3 });
}
/** Степінь посеред сходинки k на висоті y. */
function named(z, k, y, color) {
  if (!TALL) { S.label('$' + power(k) + '$', [k, y], { room: [1.1, z.head * 1.1], color: color }); return; }
  var f = Math.min(15 * z.big, 14 * z.wide / need(k)), w = spread(k, f), x = k - (w[0] + w[1]) / 2 / z.wide;
  S.label('$' + a + '$', [x + w[0] / 2 / z.wide, y], { at: 'c', size: Math.max(15, f), color: color });
  S.label('$' + k + '$', [x + (w[0] + w[1] / 2) / z.wide, y + 0.8 * f * z.px], { at: 'c', size: Math.max(15, 0.7 * f), color: color });
}
/** Степінь головної сходинки внизу, коли сходинки вузькі: крайній не вилазить за вікно, а сусіда не зачіпає. */
function below(z, k, keys, color) {
  var near = keys.reduce(function (d, q) { return q === k ? d : Math.min(d, Math.abs(q - k)); }, COUNT), over = Math.max(0, (need(k) / z.wide - 1) / 2);
  if (near * z.wide > need(k) + 6) S.label('$' + power(k) + '$', [k + (k === LO ? over : k === HI ? -over : 0), 14 * z.big * z.px], { at: 'c', size: 15 * z.big, color: color });
}
/** Чи вміщається значення aᵏ у сходинку. */
function fits(z, k) { var v = value(k); return 8.3 * long(v) + (v.low !== '1' ? 9 : 4) + (v.minus ? 14 : 0) < z.wide; }
/** Сходинка k: степінь, під ним — значення, коли вміщається; far — значення головних не вміщаються, їхні степені стоять унизу. */
function stair(z, k, look, keys, far) {
  var y = top(z, k), v = value(k), c = KEY[look], mid = y - z.head / 2 - 2 * z.px, bar = v.low !== '1';
  S.rect(k - 0.5, 0, 1, y, { color: c[0], edgeColor: c[1], width: look === 'none' ? 1.5 : 3 });
  if (z.dense) S.label('$' + k + '$', [k, mid], { room: [1.1, z.head * 1.1], color: c[2] }); else named(z, k, mid, c[2]);
  if (!z.rows) return;
  if (far && look !== 'none') below(z, k, keys, c[2]);
  if (!far && fits(z, k)) S.label('$' + shown(v) + '$', [k, y - z.head - 23 * z.big * z.px], { room: [bar ? 1.3 : 1.1, 44 * z.big * z.px], color: c[2] });
}
function signed(v) { return (v > 0 ? '+' : '') + v; }
/** Два стрибки: на M, тоді на решту до t. */
function jumps(z, t) {
  if (M) jump(z, 0, M, 44, S.colors.violet, signed(M));
  if (t !== M) jump(z, M, t, M * (t - M) < 0 ? 84 : 44, S.colors.blue, signed(t - M));
}
/** Від одиниці до n — по сходинці; напис на кожній стрілці, а де тісно — лише на першій. */
function hops(z, n) {
  var d = Math.sign(n), text = (d > 0 ? '·' : ' : ') + (A.a < 0 ? a : a.replace(/[()]/g, '')), from = Math.max(LO, Math.min(HI, 0)), roomy = z.wide > 10 * DIGITS + (TALL ? 37 : 18) + 16 * MINUS;
  for (var k = from; k !== n; k += d) jump(z, k, k + d, 20, INK, z.said && (roomy || k === from) ? text : '');
}
/** Кольори головних сходинок: { показник: колір }. */
function looks(n, t) {
  var look = { 0: 'amber' };
  if (TWO) { if (M) look[M] = 'violet'; look[t] = 'green'; }
  else if (n) { look[-n] = 'blue'; look[n] = 'violet'; }
  return look;
}
S.build(function (p) {
  var z = sizes(), t = M + SIGN * p.n, look = looks(p.n, t), keys = Object.keys(look).map(Number), far = z.dense && !TALL && keys.some(function (q) { return !fits(z, q); });
  for (var k = LO; k <= HI; k++) stair(z, k, look[k] || 'none', keys, far);
  if (TWO) jumps(z, t); else hops(z, p.n);
  S.caption(TWO ? both(p.n) : one(p.n));
});
