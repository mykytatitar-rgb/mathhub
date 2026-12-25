// Умова відбирає числа
// «|x|<3» чи «x<=15; x⋮7, n=1»: перебираємо цілі (n=1 — натуральні, m — до якого) зліва направо й беремо ті, що підходять.
var C = S.colors, RULES = String(ARGS._ || '|x|<3').split(';').map(rule), LO = ARGS.n ? 1 : -5, HI = ARGS.m || (ARGS.n ? 16 : 5);
var HOLDS = { '=': function (d) { return !d; }, '≠': function (d) { return !!d; }, '<': function (d) { return d < 0; }, '>': function (d) { return d > 0; }, '≤': function (d) { return d <= 0; }, '≥': function (d) { return d >= 0; } };
/** Одна умова → { ok(v) — чи виконується, say(v) — вона ж із числом замість x }. */
function rule(s) {
  var m = /^\s*x\s*⋮\s*(\d+)\s*$/.exec(s);
  if (m) return { ok: function (v) { return v % m[1] === 0; }, say: function (v) { return '$' + S.num(v) + '$ кратне $' + m[1] + '$'; }, not: 'не кратне $' + m[1] + '$' };
  s = s.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠');
  var ops = s.match(/[=≠<>≤≥]/g), side = s.split(/[=≠<>≤≥]/), f = side.map(S.fn);
  return {
    ok: function (v) { return ops.every(function (op, i) { var d = f[i]({ x: v }) - f[i + 1]({ x: v }); return HOLDS[op](Math.abs(d) < 1e-9 ? 0 : d); }); },
    say: function (v) { return '$' + side.map(function (e, i) { return S.put(e, { x: v }) + (ops[i] ? ' ' + ops[i] + ' ' : ''); }).join('') + '$'; }
  };
}
function fits(v) { return RULES.every(function (r) { return r.ok(v); }); }
/** Чи є ще такі за краєм: від a, крок d. */
function more(a, d) { for (var i = 0; i < 200; i++) if (fits(a + i * d)) return true; return false; }
function verdict(v) {
  var good = RULES.filter(function (r) { return r.ok(v); }), bad = RULES.filter(function (r) { return !r.ok(v); })[0];
  if (!bad) return good.map(function (r) { return r.say(v); }).join(', ') + ' — так';
  return good.length && bad.not ? good[0].say(v) + ', але ' + bad.not : bad.say(v) + ' — ні';
}
S.view2d({ x: [LO - 1, HI + 1], y: [-1.6, 1.6], fit: true });
S.param('x', { min: LO, max: HI, step: 1, value: HI, label: '$x$', show: S.num });
S.build(function (p) {
  var got = [], end = p.x === HI, W = S.window(), h = 5 / W.sy;
  S.vector([W.x0, 0], [W.x1, 0], { width: 1.8, color: '#5B6380' });
  for (var v = LO; v <= HI; v++) {
    var yes = v <= p.x && fits(v);
    if (yes) got.push(S.num(v));
    S.line([v, -h], [v, h], { width: 1.6, color: '#5B6380' });
    if (v <= p.x) S.point([v, 0], { color: yes ? C.green : '#AEB6CC', r: yes ? 8 : 5 });
    S.label('$' + S.num(v) + '$', [v, 0], { at: 's', gap: 13, soft: !yes && v !== p.x, size: 15, color: yes ? '#0B8A4F' : undefined });
  }
  S.label('$x$', [p.x, 0], { at: 'n', gap: 13, size: 18, color: C.red });
  if (got.length && !ARGS.n && more(LO - 1, -1)) got.unshift('…');
  if (got.length && end && more(HI + 1, 1)) got.push('…');
  S.caption('$x = ' + S.num(p.x) + '$: ' + verdict(p.x) + '\n' + (got.length ? (end ? 'підходять: ' : 'поки що: ') + '$' + '{' + got.join(', ') + '}$' : end ? 'не підходить жодне — порожня множина $∅$' : 'поки що жодного'));
});
