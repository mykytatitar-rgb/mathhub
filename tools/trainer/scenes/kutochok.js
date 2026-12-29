// Ділимо куточком
// «ділене | дільник»: старший член на старший, множимо, віднімаємо — і знову. Коефіцієнти — точні дроби [чисельник, знаменник].
// Запис: 2x^4-x^3+x^2-1 | x^2-3x+2
var C = S.colors, GIVEN = String(ARGS._ || '2x^4-x^3+x^2-1 | x^2-3x+2').split('|'), MOST = 6;

function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
function frac(n, d) { var g = gcd(n, d) || 1, s = d < 0 ? -g : g; return [n / s + 0, d / s]; }
function plus(a, b) { return frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]); }
function times(a, b) { return frac(a[0] * b[0], a[1] * b[1]); }
function over(a, b) { return frac(a[0] * b[1], a[1] * b[0]); }

/* Многочлен — коефіцієнти за степенями: p[k] стоїть біля x^k; старший не 0, нульовий многочлен — []. */
function trim(p) { while (p.length && !p[p.length - 1][0]) p.pop(); return p; }
function add(p, q) { return trim((p.length > q.length ? p : q).map(function (c, k) { return plus(p[k] || [0, 1], q[k] || [0, 1]); })); }
function mul(p, q) {
  return p.reduce(function (sum, a, i) { return add(sum, p.slice(0, i).map(function () { return [0, 1]; }).concat(q.map(function (b) { return times(a, b); }))); }, []);
}
function minus(p) { return mul([[-1, 1]], p); }
function term(c, k) { var p = []; for (var i = 0; i < k; i++) p.push([0, 1]); return p.concat([c]); }
function last(p) { return p[p.length - 1]; }

function wrong(text) { throw new Error('«' + text.trim() + '» — не многочлен: можна +, −, ·, натуральні степені й ділення на число'); }
function exact(v, text) { for (var d = 1; d <= 1000; d++) if (Math.abs(v * d - Math.round(v * d)) < 1e-9) return frac(Math.round(v * d), d); return wrong(text); }
var DO = {
  '+': add, '-': function (p, q) { return add(p, minus(q)); }, '*': mul, neg: minus,
  '/': function (p, q, text) { return q.length === 1 ? mul(p, [over([1, 1], q[0])]) : wrong(text); },
  '^': function (p, q, text) {
    var n = q.length ? q[0][0] : 0;
    if (q.length > 1 || (q[0] || [0, 1])[1] > 1 || n < 0 || n > 40) wrong(text);
    for (var r = [[1, 1]]; n > 0; n--) r = mul(r, p);
    return r;
  }
};
function poly(n, text) {
  if (n.op === 'num') return trim([exact(n.v, text)]);
  if (n.op === 'x' || n.op === 'v') return [[0, 1], [1, 1]];
  return (DO[n.op] || wrong)(DO[n.op] ? poly(n.a, text) : text, n.b && poly(n.b, text), text);
}

if (!(GIVEN[1] || '').trim()) throw new Error('після риски потрібен дільник: x^3+1 | x+1');
var F = GIVEN.map(S.fn), letters = F[0].vars.concat(F[1].vars).filter(function (v, i, all) { return all.indexOf(v) === i; });
if (letters.length > 1) throw new Error('потрібна одна літера, а тут ' + letters.join(', '));
var X = letters[0] || 'x', A = poly(Plot.expr(GIVEN[0]).tree, GIVEN[0]), B = poly(Plot.expr(GIVEN[1]).tree, GIVEN[1]);
if (!B.length) throw new Error('на нульовий многочлен не ділять');

/** Доданок c·x^k: «2x^3», «−x», а не перший у рядку — зі знаком: «+ 2x^3». */
function one(c, k, first) {
  var v = Math.abs(c[0]), n = c[1] > 1 ? v + '/' + c[1] : k && v === 1 ? '' : String(v);
  return (c[0] < 0 ? first ? '−' : '− ' : first ? '' : '+ ') + n + (k ? X + (k > 1 ? '^' + k : '') : '');
}
/** Доданки за спаданням степенів: [{ k, c, t }]. */
function terms(p) {
  var out = [];
  for (var k = p.length - 1; k >= 0; k--) if (p[k][0]) out.push({ k: k, c: p[k], t: one(p[k], k, !out.length) });
  return out.length ? out : [{ k: 0, c: [0, 1], t: '0' }];
}
function show(p) { return terms(p).map(function (t) { return t.t; }).join(' '); }
/** Добуток B · Q: дужки — де доданків кілька або попереду мінус. */
function product(p, q) {
  var a = show(p), b = show(q), many = / /.test(b);
  return (/ /.test(a) ? '(' + a + ')' : a) + (many ? '' : ' · ') + (many || b[0] === '−' ? '(' + b + ')' : b);
}

/* Саме ділення: на кожен доданок частки — { q, from: від чого віднімаємо, take: що, rest: що лишилось }. */
var turns = [], R = A, Q = [];
while (R.length >= B.length) {
  if (turns.length === MOST) throw new Error('тут більше ніж ' + MOST + ' кроків ділення — у вікно не вмістяться');
  var part = term(over(last(R), last(B)), R.length - B.length), take = mul(part, B), rest = add(R, minus(take));
  turns.push({ q: show(part), from: R, take: take, rest: rest });
  Q = add(Q, part); R = rest;
}

/* ---------- Де що стоїть: одиниця — розмір шрифту ---------- */

/** Ширина напису t: дріб — як довша з двох частин і поля, знак, літера, степінь. */
function wide(t) {
  var bare = t.replace(/(\d+)\/(\d+)/, function (m, a, b) { return (a.length > b.length ? a : b) + '/'; }), w = 0;
  bare.replace(/\^\d+|./g, function (s) { w += s[0] === '^' ? 0.48 * (s.length - 1) : { '/': 1, '+': 0.73, '−': 0.75, ' ': 0.26 }[s] || (/\d/.test(s) ? 0.575 : 0.5); });
  return 1.03 * w;
}
function high(list) { return list.some(function (p) { return /\//.test(show(p)); }) ? 2.4 : 1.28; }
var left = [A].concat(turns.reduce(function (all, t) { return all.concat([t.take, t.rest]); }, [])), qs = terms(Q), bs = terms(B);
var GAP = 0.28, edge = [], x = 0.75;                // edge[k] — правий край стовпця x^k
for (var k = Math.max(A.length, 1) - 1; k >= 0; k--) {
  edge[k] = x = x + GAP + Math.max.apply(null, left.map(function (p) { return terms(p).reduce(function (w, t) { return t.k === k ? wide(t.t) : w; }, 0.4); }));
}
/** Частка в n рядків: x, y кожного доданка, ширина й висота всього креслення. */
function layout(n) {
  var each = Math.ceil(qs.length / n), y = 0, corner = x + 0.45, W = 0;
  var side = [bs].concat(Array.from({ length: Math.ceil(qs.length / each) }, function (v, i) { return qs.slice(i * each, (i + 1) * each); }));
  var tops = Array.from({ length: Math.max(left.length, side.length) }, function (v, i) {
    var h = high([left[i], i ? Q : B].filter(function (p, j) { return p && (!j || i < side.length); })), top = y;
    y -= h;
    return { c: top - h / 2, low: y };
  });
  side = side.map(function (row, i) { var at = corner + 0.45; return row.map(function (t) { var w = wide(t.t), s = { t: t.t, k: t.k, x: at, w: w, y: tops[i].c }; at += w + GAP; W = Math.max(W, at); return s; }); });
  return { rows: tops, side: side, corner: corner, W: W, H: -y };
}
var ways = [1, 2, 3].map(layout);

S.view2d({ fit: true, pad: [10, 5, 6] });
S.steps(['запис'].concat(turns.reduce(function (all) { return all.concat('ділимо', 'віднімаємо'); }, []), turns.length ? 'відповідь' : []));

var gaps = A.some(function (c) { return !c[0]; });
/** A = B·Q + R; short — без самого діленого: воно й так перед очима. */
function answer(short) {
  return '$' + (short ? 'A' : show(A)) + ' = ' + product(B, Q) + (R.length ? ' ' + terms(R).map(function (t, i) { return i ? t.t : one(t.c, t.k); }).join(' ') : '') + '$';
}
function told(step, narrow) {
  var i = Math.floor((step - 1) / 2), t = turns[i];
  if (!turns.length) return 'Степінь діленого менший, ніж у дільника: частка $0$, остача $' + show(A) + '$';
  if (!step) return 'За спаданням степенів' + (gaps ? '; пропущеним — порожні місця' : '');
  if (!t) return answer(narrow && wide(answer()) > narrow);
  if (step % 2) return '$' + terms(t.from)[0].t + ' : ' + (last(B)[0] < 0 ? '(' + bs[0].t + ')' : bs[0].t) + ' = ' + t.q + '$ — старший на старший';
  if (i < turns.length - 1) return 'Множимо $' + t.q + '$ на дільник і віднімаємо';
  return R.length ? 'Лишилось $' + show(R) + '$: степінь менший, ніж у дільника, — це остача' : 'Лишився $0$ — поділилось націло';
}

S.build(function (p) {
  var w = S.window(), px = (w.x1 - w.x0) * w.sx - 20, py = (w.up - w.down) * w.sy - 11;
  function scale(L) { return Math.min(px / L.W, py / L.H); }
  // частка — одним рядком, доки написи від 15 px (формула на десяту більша за шрифт); тісно — так, щоб були найбільші
  var L = ways.filter(function (a) { return scale(a) > 15; })[0] || ways.reduce(function (a, b) { return scale(b) > scale(a) ? b : a; }), size = Math.min(40, 0.91 * scale(L));
  var now = p.step % 2 && p.step < 2 * turns.length ? (p.step - 1) / 2 : -1;
  S.fit([[0, 0], [L.W, -L.H]]);
  function write(t, right, y, color, lit) {
    var u = wide(t);
    if (lit) S.polygon([[right - u - 0.12, y - 0.6], [right + 0.12, y - 0.6], [right + 0.12, y + 0.6], [right - u - 0.12, y + 0.6]], { color: '#DEDBFC', edges: false });
    S.label('$' + t + '$', [right - u / 2, /\^/.test(t) ? y + 0.07 : y], { at: 'c', size: size, color: color });
  }
  function row(i, poly, color, lit) { terms(poly).forEach(function (t, j) { write(t.t, edge[t.k], L.rows[i].c, color, lit && !j); }); }
  row(0, A, C.ink, now === 0);
  turns.forEach(function (t, i) {
    var sum = 2 * i + 1, a = edge[t.take.length - 1] - wide(terms(t.take)[0].t), y = L.rows[2 * i + 1], end = i === turns.length - 1;
    if (p.s > sum + 0.1) {
      row(2 * i + 1, t.take, C.blue);
      S.line([a - 0.6, L.rows[2 * i].low], [a - 0.15, L.rows[2 * i].low], { width: 2 });
    }
    if (p.s <= sum + 0.6) return;
    S.line([a - 0.15, y.low], [edge[t.take.length - B.length], y.low], { width: 2 });
    row(2 * i + 2, t.rest, end ? R.length ? '#8A5A10' : '#0B8A4F' : C.ink, now === i + 1);
  });
  S.line([L.corner, 0], [L.corner, L.rows[L.side.length - 1].low], { width: 2.4 });
  S.line([L.corner, L.rows[0].low], [L.W, L.rows[0].low], { width: 2.4 });
  L.side.forEach(function (list, i) {
    list.forEach(function (s) {
      var nth = qs.map(function (t) { return t.k; }).indexOf(s.k);
      if (!i || !turns.length || p.s > 2 * nth + 0.5) write(s.t, s.x + s.w, s.y, i ? C.violet : C.ink, now >= 0 && (i ? nth === now : s === list[0]));
    });
  });
    // у низькому вікні під підпис — два рядки (формула в ньому — 17,6 px), інакше сам куточок здрібніє
  S.caption(told(p.step, (w.y1 - w.y0) * w.sy < 340 && 1.75 * px / 17.6));
});
