// Графік руху
// Ланка — швидкість·час, ланки через пропуск; двоє — через « | ». 0·1/3 — стоїть, −9·2 — назустріч, «32:» — звідки почав.
// t=1 — на якій миті відкрити. Робота — так само: 1/21·14 1/24·8, уся висота 1.
// Запис: 12·1,25 | 0·0,75 30·0,5
var C = S.colors, INK = ['#4B3FDB', '#1358F5'], PALE = ['#CDC9FA', '#BCD0FD'], WHO = ['перший', 'другий'], WHOM = ['першого', 'другого'], GREEN = '#0B8A4F', EPS = 1e-9;

/** «(18-2)» → { v: 16, text: '18 − 2' }. */
function read(s, whole) {
  var E = Plot.expr(s);
  if (E.err || E.vars.length) throw new Error('у «' + whole + '» потрібні числа: швидкість·час');
  return { v: E.f({}), text: Plot.show(E.tree) };
}
/** Ланка «30·0,5», що починається в мить t у місці s. */
function link(word, t, s) {
  var m = /^(\(.*?\)|[^·(]+)·(.+)$/.exec(word);
  if (!m) throw new Error('ланку «' + word + '» пишемо як швидкість·час, наприклад 30·0,5');
  var v = read(m[1], word), d = read(m[2], word).v;
  if (!(d > 0)) throw new Error('час у «' + word + '» має бути більший за 0');
  return { v: v.v, text: v.text, t: t, d: d, s: s };
}
function mover(part) {
  var m = /^(?:([^:]*):)?(.*)$/.exec(part.replace(/\*/g, '·').replace(/\s*·\s*/g, '·').trim()), from = m[1] ? read(m[1], part).v : 0, t = 0, s = from;
  var words = m[2].match(/(?:\([^)]*\)|[^\s(])+/g);
  var links = words.map(function (w) { var k = link(w, t, s); t += k.d; s += k.v * k.d; return k; });
  return { from: from, links: links, T: t, end: s };
}
var M = String(ARGS._ || '12·1,25 | 0·0,75 30·0,5').split(/\s\|\s/).map(mover), T = Math.max.apply(null, M.map(function (m) { return m.T; })), two = M.length > 1;

function place(m, t) { return m.links.reduce(function (s, k) { return s + k.v * Math.max(0, Math.min(k.d, t - k.t)); }, m.from); }
function speed(m, t) { return m.links.filter(function (k) { return t > k.t + EPS && t <= k.t + k.d + EPS; })[0].v; }
function near(a, b) { return Math.abs(a - b) < EPS * (1 + Math.abs(a)); }
/** Шлях сумою ланок: «80·2 + 90·8/3». */
function path(m, t) {
  return m.links.filter(function (k) { return k.v && t > k.t + EPS; }).reduce(function (s, k) {
    var one = S.num(Math.abs(k.v)) + '·' + S.num(Math.min(k.d, t - k.t));
    return s ? s + (k.v < 0 ? ' - ' : ' + ') + one : (k.v < 0 ? '-' : '') + one;
  }, m.from ? S.num(m.from) : '') || S.num(m.from);
}

/* Миті, де щось міняється, і зустрічі: різниця шляхів стала нулем, а щойно ним не була. */
function unique(list) { return list.sort(function (a, b) { return a - b; }).filter(function (v, i, all) { return !i || !near(v, all[i - 1]); }); }
var turns = unique([].concat.apply([0], M.map(function (m) { return m.links.map(function (k) { return k.t + k.d; }); })));
function gap(t) { return place(M[1], t) - place(M[0], t); }
function meetings() {
  var both = Math.min(M[0].T, M[1].T) + EPS;
  return turns.slice(1).filter(function (b) { return b <= both; }).map(function (b, i) {
    var a = turns[i], g = gap(a), h = gap(b);
    if (near(g, 0) || (!near(h, 0) && g < 0 === h < 0)) return null;
    var t = near(h, 0) ? b : a + (b - a) * g / (g - h);
    return { t: t, s: place(M[0], t), who: g < 0 ? 1 : 0, facing: speed(M[0], t) * speed(M[1], t) < 0 };
  }).filter(Boolean);
}
var met = two ? meetings() : [], late = two && !met.length && near(M[0].end, M[1].end) ? M[1].T - M[0].T : 0;

/* Повзунок ходить круглими митями й не минає жодної важливої. */
function clock() {
  var key = turns.concat(met.map(function (q) { return q.t; }), typeof ARGS.t === 'number' && ARGS.t > 0 && ARGS.t < T ? ARGS.t : []), u = Math.pow(10, Math.floor(Math.log(T / 25) / Math.LN10)), list = key.slice();
  var step = [1, 2, 5, 10].map(function (k) { return k * u; }).filter(function (d) { return T / d <= 50; })[0];
  for (var i = 1; i * step < T; i++) if (key.every(function (k) { return Math.abs(k - i * step) > step / 4; })) list.push(+(i * step).toFixed(9));
  return unique(list);
}
var times = clock(), first = typeof ARGS.t === 'number' ? ARGS.t : met.length ? met[0].t : T;
var start = times.reduce(function (b, t, i) { return Math.abs(t - first) < Math.abs(times[b] - first) ? i : b; }, 0);

var ends = [].concat.apply([0], M.map(function (m) { return m.links.map(function (k) { return k.s; }).concat(m.end); })), low = Math.min.apply(null, ends), high = Math.max.apply(null, ends);
var work = !low && near(high, 1) && M.every(function (m) { return m.links.every(function (k) { return Math.abs(k.v) < 1; }); });
var tall = high - low || 1;
S.view2d({ x: [0, T], y: [low - 0.14 * tall, low + tall], fit: true, stretch: true, pad: [44, 34, 16] });            // внизу — місце на вісь t з числами
S.param('i', { min: 0, max: times.length - 1, step: 1, value: start, label: '$t$', show: function (i) { return S.num(times[i]); } });

function say(t) {
  var q = met.filter(function (z) { return near(z.t, t); })[0], now = '$t = ' + S.num(t) + '$';
  if (!two) return single(t, now);
  var same = '\n$' + path(M[0], t) + ' = ' + path(M[1], t) + ' = ' + S.num(place(M[0], t)) + '$', far = Math.abs(gap(t));
  if (q) return now + ': ' + (q.facing ? 'зустрілись' : WHO[q.who] + ' наздогнав ' + WHOM[1 - q.who]) + same;
  if (late && near(t, T)) return now + ': ' + WHO[late > 0 ? 1 : 0] + ' прибув пізніше на $' + S.num(Math.abs(late)) + '$' + same;
  return now + ': ' + M.map(function (m, k) { return WHO[k] + ' $' + S.num(place(m, t)) + '$'; }).join(', ') + '\n' + (near(far, 0) ? 'поруч' : 'між ними $' + S.num(far) + '$');
}
function single(t, now) {
  var s = place(M[0], t), sum = '\n$' + path(M[0], t) + ' = ' + S.num(s) + '$';
  if (work) return now + ': виконано ' + (near(s, 1) ? 'всю роботу' : '$' + S.num(s) + '$ роботи') + sum;
  return '$t = ' + S.num(t) + ', s = ' + S.num(s) + '$' + sum;
}

/** Уся ламана — блідо, пройдене — яскраво. */
function track(m, k, t) {
  var wide = two && !k ? 6 : 3.5;
  m.links.forEach(function (l) { S.line([l.t, l.s], [l.t + l.d, l.s + l.v * l.d], { color: PALE[k], width: wide }); });
  S.polyline(m.links.filter(function (l) { return l.t < t; }).map(function (l) { return [l.t, l.s]; }).concat([[Math.min(t, m.T), place(m, t)]]), { color: INK[k], width: wide });
}
/** Швидкість біля кожної ланки: хто вище — над лінією, хто нижче — під нею. */
function speeds(m, k) {
  m.links.filter(function (l) { return l.v; }).forEach(function (l) {
    var mid = l.t + l.d / 2, over = !two || (k ? gap(mid) > EPS : gap(mid) < EPS), d = l.d * (!over ? 0.5 : l.v > 0 ? 0.6 : 0.4), y = over ? -1 : 1;
    S.label('$v = ' + l.text + '$', [l.t + d, l.s + l.v * d], { color: INK[k], dir: [l.v > 0 ? y : -y, y], gap: 7 });
  });
}
/** «стоїть» — під ланкою; числа осі, що заважають, поступаються. */
function stands(m, k) {
  var half = 30 / S.window().sx;
  m.links.forEach(function (l) { if (!l.v) S.label('стоїть', [Math.max(half, l.t + l.d / 2), l.s], { at: 's', gap: 7, soft: true, color: INK[k] }); });
}
S.build(function (p) {
  var t = times[p.i], here = met.some(function (q) { return near(q.t, t); });
  M.forEach(stands);
  S.coords({ names: ['t', 's'], grid: false });
  if (work) S.line([0, 1], [T, 1], { color: C.green, dashed: true, width: 2, label: 'уся робота', labelColor: GREEN });
  met.forEach(function (q) {
    S.polyline([[q.t, 0], [q.t, q.s], [0, q.s]], { color: C.green, dashed: true, width: 1.6 });
  });
  if (!here) S.line([t, Math.min(low, 0)], [t, high], { color: '#8E8BAD', dashed: true, width: 1.4 });
  M.forEach(function (m, k) { track(m, k, t); });
  if (late) S.span([Math.max(M[0].T, M[1].T), M[0].end], [Math.min(M[0].T, M[1].T), M[0].end], '$' + S.num(Math.abs(late)) + '$', { color: GREEN });
  met.forEach(function (q) {
    S.point([q.t, q.s], { color: C.green, r: 7, open: !here });
    S.label('$(' + S.num(q.t) + '; ' + S.num(q.s) + ')$', [q.t, q.s], { color: GREEN, gap: 11, at: 'nw', size: 17 });
  });
  if (!here) M.forEach(function (m, k) { S.point([Math.min(t, m.T), place(m, t)], { color: INK[k], r: 7, label: '$' + S.num(place(m, t)) + '$', at: two && k === (gap(t) > 0 ? 0 : 1) ? 'se' : 'nw' }); });
  M.forEach(speeds);
  S.caption(say(t));
});
