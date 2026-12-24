// Умова — це лінія, вираз на ній — число
// «a+b=5; ab=3 | a^2+b^2»: ліворуч від | — умови через «;», праворуч — вираз. Літер — рівно дві, будь-які.
var given = String(ARGS._ || 'a+b=5; ab=3 | a^2+b^2').split('|'), rules = given[0].split(';').map(function (s) { return s.trim(); }).filter(Boolean), goal = (given[1] || '').trim();
var sides = rules.map(function (r) { var s = r.split('='); if (s.length !== 2) throw new Error('умова має бути рівністю, а тут «' + r + '»'); return s.map(S.fn); });
var letters = [].concat.apply([], sides).concat(S.fn(goal)).reduce(function (all, f) { return all.concat(f.vars); }, []).filter(function (v, i, all) { return all.indexOf(v) === i; }).sort();
if (letters.length !== 2) throw new Error('потрібні рівно дві літери, а тут ' + (letters.join(', ') || 'жодної'));
function plane(f) { return function (x, y) { var env = {}; env[letters[0]] = x; env[letters[1]] = y; return f(env); }; }
var target = plane(S.fn(goal)), shown = S.fn(goal).text;
var F = sides.map(function (s) { var l = plane(s[0]), r = plane(s[1]); return function (x, y) { return l(x, y) - r(x, y); }; });
var names = sides.map(function (s) { return s[0].text + ' = ' + s[1].text; }), told = names.map(function (n) { return '$' + n + '$'; }).join(' і ');

/** Лінії F = 0 у квадраті [−r; r]². */
function lines(f, r) { return S.trace(f, { x0: -r, x1: r, y0: -r, y1: r, sx: 260 / r, sy: 260 / r }); }
function far(p) { return Math.max(Math.abs(p[0]), Math.abs(p[1])); }
function biggest(list) { return Math.max.apply(null, list.map(far)); }
/** Спільні точки всіх умов: шукаємо в більшому й більшому квадраті. */
function common() {
  for (var r = 8, P = []; r < 1000 && !P.length; r *= 5) {
    P = S.meet(F[0], F[1], lines(F[0], r)).filter(function (p) { return F.slice(2).every(function (f) { return Math.abs(f(p[0], p[1])) < 1e-6; }); });
  }
  return P;
}
/** Точку біля лінії f = 0 — рівно на лінію. */
function settle(f, p) {
  for (var k = 0, x = p[0], y = p[1], e = 1e-5; k < 4; k++) {
    var v = f(x, y), gx = (f(x + e, y) - f(x - e, y)) / 2 / e, gy = (f(x, y + e) - f(x, y - e)) / 2 / e, d = gx * gx + gy * gy || 1;
    x -= v * gx / d; y -= v * gy / d;
  }
  return [x, y];
}
/** Одна умова: вікно, у якому видно всю замкнену лінію, а розімкнену — від місця, найближчого до нуля. */
function room(f) {
  for (var r = 4; r < 1000; r *= 5) {
    var L = lines(f, r), P = [].concat.apply([], L), near = Math.min.apply(null, P.map(function (p) { return Math.hypot(p[0], p[1]); }));
    if (P.length) return biggest(P) < 0.98 * r ? 1.35 * biggest(P) : Math.max(1, 2.6 * near);
  }
  return 5;
}
function round2(v) { return S.num(Math.round(v * 100) / 100); }
function at(p) { return '$(' + round2(p[0]) + '; ' + round2(p[1]) + ')$'; }
function distinct(list) { return list.filter(function (v, i) { return list.slice(0, i).every(function (w) { return Math.abs(v - w) > 1e-6 * (1 + Math.abs(v)); }); }); }

var points = F.length > 1 ? common() : [], values = distinct(points.map(function (p) { return target(p[0], p[1]); }).filter(isFinite)).sort(function (a, b) { return a - b; });
var R = F.length < 2 ? room(F[0]) : points.length ? 1.5 * biggest(points) || 3 : 1.35 * Math.max(room(F[0]), room(F[1]));
S.view2d({ x: [-R, R], y: [-R, R], fit: true });
if (F.length === 1) S.param('t', { min: 0, max: 1, step: 0.005, value: 0.6, label: 'точка на лінії', show: function () { return ''; } });
else if (points.length) S.steps(['умови', 'спільні точки', 'вираз у цих точках']);

var COLOR = [S.colors.violet, S.colors.blue, S.colors.amber];
function draw() {
  S.coords({ names: letters });
  return F.map(function (f, i) { return S.implicit(f, { color: COLOR[i % 3], label: '$' + names[i] + '$' }); });
}
/** Лінія, на якій вираз дорівнює v. */
function level(v) { S.implicit(function (x, y) { return target(x, y) - v; }, { color: S.colors.green, dashed: true, label: '$' + shown + ' = ' + S.num(v) + '$', labelColor: '#0E8A50' }); }

function along(p) {
  var w = S.window(), mx = 12 / w.sx, my = 12 / w.sy;
  var L = [].concat.apply([], draw()[0]).filter(function (z) { return z[0] > w.x0 + mx && z[0] < w.x1 - mx && z[1] > w.down + my && z[1] < w.up - my; }), q = L.length && settle(F[0], L[Math.min(L.length - 1, Math.floor(p.t * L.length))]);
  if (!q) { S.caption('Умову $' + names[0] + '$ не задовольняє жодна пара чисел'); return; }
  var v = target(q[0], q[1]), same = L.every(function (z) { z = settle(F[0], z); return Math.abs(target(z[0], z[1]) - v) < 1e-5 * (1 + Math.abs(v)); });
  if (same) level(v);
  S.point(q, { color: S.colors.red, r: 7, label: at(q) });
  S.caption('У цій точці $' + shown + ' = ' + (same ? S.num(v) : round2(v)) + '$' + (same ? ' — і в будь-якій іншій на лінії теж' : ', в інших — інакше'));
}
function meeting(p) {
  draw();
  if (!points.length) { S.caption('Лінії не перетинаються: дійсних чисел, для яких ' + told + ', немає'); return; }
  if (p.step === 2) values.forEach(level);
  if (p.step) points.forEach(function (q) { S.point(q, { color: S.colors.red, r: 6, label: p.step === 1 && points.length < 5 ? at(q) : '' }); });
  S.caption(['Точка $(' + letters.join('; ') + ')$ — це пара чисел. Кожна умова — своя лінія',
    'Усі умови разом справджуються лише в ' + (points.length > 1 ? 'точках' : 'точці') + ' перетину',
    values.length === 1 ? 'У ' + (points.length > 1 ? 'кожній точці' : 'цій точці') + ' $' + shown + ' = ' + S.num(values[0]) + '$' : 'У цих точках $' + shown + '$ дорівнює ' + values.map(function (v) { return '$' + S.num(v) + '$'; }).join(' або ')][p.step]);
}
S.build(F.length === 1 ? along : meeting);
