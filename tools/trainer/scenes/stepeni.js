// Складаємо з двох кінців
// M = 10: 1ⁿ + 9ⁿ, 2ⁿ + 8ⁿ, …; M = 100: 1ⁿ + 99ⁿ, 2ⁿ + 98ⁿ, … Посередині — (M/2)ⁿ, пари йому немає.
var C = S.colors, M = ARGS.M || 10, H = M / 2, ROWS = M === 10 ? [1, 2, 3, 4] : [1, 2, 3, 0, H - 1];
S.view2d({ x: [-5, 5], y: [-ROWS.length - 1.6, 0.9], fit: true });
S.param('n', { min: M === 10 ? 1 : 3, max: 15, step: 1, value: ARGS.n || 3, label: '$n$', show: S.num });
/** Дві останні цифри степеня — досить, щоб бачити, чи ділиться на M. */
function tail(a, n) { for (var r = 1; n--;) r = r * a % 100; return r; }
function told(a, n) { var v = Math.pow(a, n); return v < 1e7 ? S.num(v) : '…' + String(tail(a, n) + 100).slice(1); }
function sum(k, n) { var v = Math.pow(k, n) + Math.pow(M - k, n); return v < 1e7 ? S.num(v) : '…' + String((tail(k, n) + tail(M - k, n)) % 100 + 100).slice(1); }
S.build(function (p) {
  var odd = p.n % 2 === 1;
  ROWS.forEach(function (k, i) {
    if (!k) { S.label('…', [0, -i], { room: [2, 1] }); return; }
    var fits = (tail(k, p.n) + tail(M - k, p.n)) % M === 0;
    S.label('$' + k + '^{' + p.n + '} + ' + (M - k) + '^{' + p.n + '}$', [-2.2, -i], { room: [4.8, 1.25], color: C.violet });
    S.label('$= ' + sum(k, p.n) + '$', [2.4, -i], { room: [4.6, 1.25], color: fits ? '#0B8A4F' : C.red });
  });
  var y = -ROWS.length;
  S.rect(-4.4, y - 0.42, 8.8, 0.84, { color: '#FFF4D6', edgeColor: '#B7791F' });
  S.label('$' + H + '^{' + p.n + '}$', [-2.2, y], { room: [4.4, 1.2], color: '#8A5A12' }); S.label('$= ' + told(H, p.n) + '$', [2.4, y], { room: [4, 1.2], color: '#8A5A12' });
  S.caption(!odd ? '$n$ парне — пари на $' + M + '$ можуть не ділитись' : 'кожна пара ділиться на $' + M + '$\nсередній доданок $' + H + '^{' + p.n + '}$ ' + (M === 10 ? 'закінчується на $5$' : 'закінчується на $00$'));
});
