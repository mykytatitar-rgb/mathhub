// Перебираємо підряд
// Слова: ейлер приклад1 приклад3 12.4 12.5 12.10 12.11 12.12.1 12.12.2 12.12.3 12.13.1 12.13.2 12.13.3 12.16 12.17 12.22 12.23 12.24 12.25 12.26 12.28 12.29 12.32 12.33 12.34 12.36 12.42
// Зелене — просте, жовте — 1, фіолетове — кратне числу, яке помічаємо. Зелений рядок — той, де прості всі, про кого питають.
var C = S.colors, SHOW = 6, N = [1, 2, 3, 4, 5, 6, 7, 8], P = [2, 3, 5, 7, 11, 13], ONE = 'просте — лише коли один множник $1$', TRI = 'одне з трьох завжди кратне $3$';
/* [стовпчики, літера, її значення, кратне чому помічаємо, що сказати]. «~» — множник чи сусід, про нього не питають; після «|» — коротка назва. */
var ALL = {
  'ейлер': [['n^2+n+41'], 'n', Array.from({ length: 42 }, function (_, i) { return i + 1; }), 0, 'перші $39$ — прості, $40$-ве — ні'],
  'приклад1': [['n+1', 'n+11', 'n+27'], 'n', N, 3, TRI], 'приклад3': [['2^y+1'], 'y', P.slice(0, 5), 3, '$y$ непарне — число кратне $3$'],
  '12.4': [['n', 'n+1'], 'n', N, 2, 'одне з двох завжди парне'], '12.5': [['n', 'n+3'], 'n', N, 2, 'одне з двох завжди парне'],
  '12.10': [['~n', '~n+1', 'n^2+n'], 'n', N, 0, ONE], '12.11': [['~n-1', '~n+1', 'n^2-1'], 'n', N, 0, ONE],
  '12.12.1': [['~n-1', '~n^2+n+1', 'n^3-1'], 'n', N, 0, ONE], '12.12.2': [['~4n-7', '~n+3', '4n^2+5n-21'], 'n', N, 0, ONE], '12.12.3': [['3^n-1'], 'n', N, 2, 'число завжди парне'],
  '12.13.1': [['~n+1', '~n^2-n+1', 'n^3+1'], 'n', N, 0, ONE], '12.13.2': [['~3n-5', '~n+3', '3n^2+4n-15'], 'n', N, 0, ONE], '12.13.3': [['8^n-1'], 'n', N, 7, 'число завжди кратне $7$'],
  '12.16': [['p', 'p+26', 'p+28'], 'p', P, 3, TRI], '12.17': [['p', '2p+1', '4p+1'], 'p', P, 3, TRI],
  '12.22': [['p', '8p^2+1'], 'p', P, 3, 'одне з двох завжди кратне $3$'], '12.23': [['p', 'p^(p+1)+2'], 'p', P.slice(0, 4), 3, '$p$ непарне — одне з двох кратне $3$'],
  '12.24': [['p', 'p^2+2', '~p^3+2'], 'p', P, 3, 'одне з перших двох кратне $3$'],
  '12.25': [['~2*10^k+3|a + b', '~4*10^(2k)-6*10^k+9|a^2 − ab + b^2', '8*10^(3k)+27|a^3 + b^3'], 'k', [1, 2, 3, 4], 0, 'сума кубів: $a = 2 · 10^k$, $b = 3$'],
  '12.26': [['~10^k-3|a − b', '~10^(2k)+3*10^k+9|a^2 + ab + b^2', '10^(3k)-27|a^3 − b^3'], 'k', [1, 2, 3], 0, 'різниця кубів: $a = 10^k$, $b = 3$'],
  '12.28': [['p', 'p^2+2'], 'p', P, 3, 'одне з двох завжди кратне $3$'], '12.29': [['~k', '~k+1', 'k(k+1)'], 'k', N, 0, '$4p + 1 = (2k + 1)^2$, тож $p = k(k + 1)$'],
  '12.32': [['2^n-1', '~2^n', '2^n+1'], 'n', N, 3, TRI], '12.33': [['~n^2-2n+2', '~n^2+2n+2', 'n^4+4'], 'n', N, 0, ONE], '12.34': [['~m^2-m+1', '~m^2+m+1', 'm^4+m^2+1'], 'm', N, 0, ONE],
  '12.36': [['p-2', 'p', 'p+2'], 'p', P, 3, TRI], '12.42': [['~x-9', '~x-3', '~x+9', '(x-11)(x+1)(x+7)+320|вираз'], 'x', [14, 20, 32, 50, 1000], 0, 'число із задачі: $x = 1000$']
};
var T = ALL[ARGS._ || '12.12.2'], X = T[1], BY = T[3], COLS = T[0].map(function (c) { var s = c.replace('~', '').split('|'); return { helps: c[0] === '~', text: s[1] || S.put(s[0], {}), f: S.fn(s[0]) }; });
function least(n) { for (var d = 2; d * d <= n; d++) if (n % d === 0) return d; return n; }
function prime(n) { return n > 1 && least(n) === n; }
var ROWS = T[2].map(function (x) { var e = {}; e[X] = x; return { x: x, v: COLS.map(function (c) { return c.f(e); }) }; });
function asked(r) { return r.v.filter(function (v, i) { return !COLS[i].helps; }); }
function good(r) { return asked(r).every(prime); }
var GOOD = ROWS.findIndex(good), LAST = GOOD < 0;
/** Число в клітинці; дуже довге — «8·10^12 + 27». */
function minus(v) { var s = String(v), k = s.length - 1; return v < 0 ? S.num(v) : k < 10 ? s : s[0] + '·10^{' + k + '} + ' + Number(s.slice(1)); }
/* Ширина стовпчика — за найдовшим написом у ньому; літери назви вужчі за цифри, тож їх рахуємо на дві менше. */
var LONG = [[X].concat(T[2])].concat(COLS.map(function (c, i) { return [c.text.replace(/[\^{}]/g, '').slice(2)].concat(ROWS.map(function (r) { return minus(r.v[i]).replace(/[\^{}]/g, ''); })); }))
  .map(function (list) { return 3 + Math.max.apply(null, list.map(function (t) { return String(t).length; })); });
var UNIT = 10.2 / LONG.reduce(function (a, b) { return a + b; }), EDGE = LONG.map(function (l, i) { return -5.1 + UNIT * LONG.slice(0, i).reduce(function (a, b) { return a + b; }, 0); });
S.view2d({ x: [-5.2, 5.2], y: [-SHOW - 0.5, 0.6], fit: true });
S.param('i', { min: 1, max: ROWS.length, step: 1, value: (LAST ? ROWS.length - 1 : GOOD) + 1, label: '$' + X + '$', show: function (i) { return S.num(T[2][i - 1]); } });
function look(v) {
  if (prime(v)) return ['#C9F0DA', C.green, '#0B8A4F'];
  if (v === 1) return ['#FFF4D6', '#B7791F', '#8A5A10'];
  return BY && v % BY === 0 ? ['#EDEBFD', C.violet, C.violet] : ['#FFFFFF', '#C9CBDD', '#1D1B3A'];
}
/** Чому рядок не годиться чи годиться. */
function why(r) {
  var A = asked(r), F = r.v.filter(function (v, i) { return COLS[i].helps; }), bad = A.find(function (v) { return !prime(v); });
  if (F.length > 1) { var t = F.map(minus).join(' · '), v = A[0]; return '$' + t + (t.length + String(v).length > 20 ? '' : ' = ' + minus(v)) + '$ — ' + (v < 1 ? 'не натуральне' : prime(v) ? 'просте' : 'складене'); }
  if (bad === undefined) return '$' + A.join('$, $') + '$ — ' + (A.length > 1 ? 'усі прості' : 'просте');
  return bad < 2 ? '$' + bad + '$ — не просте' : '$' + bad + ' = ' + least(bad) + ' · ' + bad / least(bad) + '$ — складене';
}
S.build(function (p) {
  var from = Math.max(0, p.i - SHOW);
  [{ t: X }].concat(COLS.map(function (c) { return { t: c.text }; })).forEach(function (c, i) { S.label('$' + c.t + '$', [EDGE[i] + LONG[i] * UNIT / 2, 0], { room: [LONG[i] * UNIT, 1], color: '#55527A' }); });
  ROWS.slice(from, from + SHOW).forEach(function (r, k) {
    var y = -1 - k, on = from + k === p.i - 1, yes = good(r);
    [r.x].concat(r.v).forEach(function (v, i) {
      var ink = i ? look(v) : yes ? ['#C9F0DA', C.green, '#0B8A4F'] : ['#FFFFFF', '#FFFFFF', '#1D1B3A'];
      S.rect(EDGE[i] + 0.05, y - 0.45, LONG[i] * UNIT - 0.1, 0.9, { color: ink[0], edgeColor: on && i ? C.violet : ink[1], width: on ? 4 : 2, label: '$' + minus(v) + '$', labelColor: ink[2] });
    });
  });
  S.caption('$' + X + ' = ' + ROWS[p.i - 1].x + '$: ' + why(ROWS[p.i - 1]) + '\n' + T[4]);
});
