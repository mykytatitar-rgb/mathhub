/* Розгортка тіла (share/engine/unfold.js): грані лягають на площину, не розтягуючись.

   Запуск:  node tools/unfold-test.js */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var ctx = { Math: Math, console: console };
ctx.window = ctx;
vm.createContext(ctx);
['solids', 'unfold'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f }); });
var S = ctx.Solids, N = ctx.Unfold, RAD = Math.PI / 180, PITCH = 22 * RAD;

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function near(a, b, m, eps) { ok(Math.abs(a - b) < (eps || 1e-6), m + (Math.abs(a - b) < (eps || 1e-6) ? '' : '   (є ' + a + ', має бути ' + b + ')')); }
function area(p) { var s = 0; p.forEach(function (a, i) { var b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }); return Math.abs(s / 2); }
function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
function seg(e) { return Math.hypot(e[2] - e[0], e[3] - e[1]); }
function box(list) { var x = [], y = []; list.forEach(function (p) { x.push(p[0]); y.push(p[1]); }); return [Math.max.apply(null, x) - Math.min.apply(null, x), Math.max.apply(null, y) - Math.min.apply(null, y)]; }
function at(k, t, pitch) { return N.at(k, t, S.KINDS[k].yaw0 * RAD, pitch == null ? PITCH : pitch); }
function pts(fr) { return [].concat.apply([], fr.faces.map(function (f) { return f.pts; })); }

/** Площа поверхні тіла — з вершин у просторі, не з розгортки. */
function surface(k) {
  var m = S.model(k);
  return sum(m.f.map(function (f) {
    var s = [0, 0, 0], o = m.v[f[0]];
    for (var i = 1; i + 1 < f.length; i++) {
      var a = m.v[f[i]].map(function (q, j) { return q - o[j]; }), b = m.v[f[i + 1]].map(function (q, j) { return q - o[j]; });
      s[0] += a[1] * b[2] - a[2] * b[1]; s[1] += a[2] * b[0] - a[0] * b[2]; s[2] += a[0] * b[1] - a[1] * b[0];
    }
    return Math.hypot(s[0], s[1], s[2]) / 2;
  }));
}
/** Чи лежить точка строго всередині многокутника. */
function inside(p, poly) {
  for (var i = 0, j = poly.length - 1, r = false; i < poly.length; j = i++) {
    var a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r;
  }
  return r;
}
function overlaps(faces) {
  var n = 0;
  faces.forEach(function (f, i) {
    var c = [sum(f.pts.map(function (p) { return p[0]; })) / f.pts.length, sum(f.pts.map(function (p) { return p[1]; })) / f.pts.length];
    f.pts.concat([c]).forEach(function (p) {
      var q = [c[0] + (p[0] - c[0]) * 0.97, c[1] + (p[1] - c[1]) * 0.97];
      faces.forEach(function (g, j) { if (j !== i && inside(q, g.pts)) n++; });
    });
  });
  return n;
}

var POLY = Object.keys(S.KINDS).filter(function (k) { return !S.KINDS[k].round; });

console.log('• Многогранники: площа розгортки — площа поверхні, грані не налягають');
POLY.forEach(function (k) {
  var fr = at(k, 1), m = S.model(k), edges = S.pointsOf(k).length - m.v.length;
  near(sum(fr.faces.map(function (f) { return area(f.pts); })), surface(k), S.KINDS[k].label + ': площа та сама');
  ok(fr.faces.length === m.f.length && overlaps(fr.faces) === 0, '  усі ' + m.f.length + ' граней, жодна не на іншій');
  ok(fr.fold.length === m.f.length - 1 && fr.cut.length === 2 * (edges - fr.fold.length), '  згинів ' + fr.fold.length + ', а кожне розрізане ребро — двічі');
});

console.log('• Складене — те саме тіло, що й було');
POLY.forEach(function (k) {
  var was = S.build(k, S.KINDS[k].yaw0 * RAD, PITCH).pts, now = pts(at(k, 0));
  ok(now.every(function (p) { return was.some(function (q) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9; }); }), S.KINDS[k].label);
});

console.log('• Куб: хрест 4 × 3 грані, ребра рівно вздовж аркуша');
var cube = at('cube', 1), sz = box(pts(cube));
near(sz[0], 8, 'завширшки чотири ребра'); near(sz[1], 6, 'заввишки три');
ok(cube.cut.concat(cube.fold).every(function (e) { return Math.abs(e[0] - e[2]) < 1e-9 || Math.abs(e[1] - e[3]) < 1e-9; }), 'жодного косого ребра');
ok([70, 200, 340].every(function (y) { var b = box(pts(N.at('cube', 1, y * RAD, PITCH))); return Math.abs(b[0] - 8) < 1e-6 && Math.abs(b[1] - 6) < 1e-6; }), 'і як би куб не був повернутий');
ok(cube.faces.filter(function (f) { return f.base; }).length === 2, 'основ дві');
function dir(p) { return Math.atan2(p[1], p[0]); }
ok([10, 28, 70, 130].every(function (y) {
  var was = S.project(S.model('cube').v[0], y * RAD, Math.PI / 2), now = N.at('cube', 1, y * RAD, PITCH).labels[0], by = dir(was) - dir([now.x, now.y]);
  return Math.abs(Math.atan2(Math.sin(by), Math.cos(by))) < Math.PI / 4 + 1e-6;
}), 'а дорогою обертається щонайбільше на 45°');
var names = cube.labels.map(function (l) { return l.name; });
ok(names.length === 14 && names.filter(function (n) { return n === 'A'; }).length === 1, 'вершин у хреста 14, вершини нижньої основи — по разу: ' + names.join(' '));
ok(N.at('cube', 1, 0, PITCH, { 0: 'K' }).labels.some(function (l) { return l.name === 'K'; }), 'своя назва вершини — і тут');

console.log('• Піраміда: бічні грані навколо основи, знизу — рівне ребро');
var pyr = at('pyr3', 1), tip = pyr.labels.filter(function (l) { return l.name === 'S'; });
ok(tip.length === 3, 'вершина S — у кожної бічної грані своя');
var low = Math.max.apply(null, pyr.faces[0].pts.map(function (p) { return p[1]; }));
ok(pyr.faces[0].pts.filter(function (p) { return Math.abs(p[1] - low) < 1e-9; }).length === 2, 'основа стоїть на ребрі');
ok(pyr.faces.filter(function (f) { return f.base; }).length === 1, 'основа одна');

console.log('• Дивимось знизу — теж пряма розгортка');
var up = box(pts(at('cube', 1, -PITCH)));
near(up[0], 8, 'хрест лежить так само'); near(up[1], 6, 'а не сторч');
var below = at('pyr3', 1, -PITCH), lowest = Math.max.apply(null, below.faces[0].pts.map(function (p) { return p[1]; }));
ok(below.faces[0].pts.filter(function (p) { return Math.abs(p[1] - lowest) < 1e-9; }).length === 2, 'і піраміда стоїть на ребрі');

console.log('• Посередині дороги грані вже відійшли, але ще не лежать');
var half = at('cube', 0.5), flat = sum(at('cube', 1).faces.map(function (f) { return area(f.pts); })), mid = sum(half.faces.map(function (f) { return area(f.pts); }));
ok(mid < flat - 1 && box(pts(half))[0] > box(pts(at('cube', 0)))[0] + 0.5, 'площа на екрані ще менша (' + mid.toFixed(1) + ' з ' + flat + '), а завширшки вже більше');

console.log('• Циліндр: прямокутник 2πR × H і два круги');
var cyl = at('cyl', 1), side = cyl.faces.filter(function (f) { return !f.base; })[0], disks = cyl.faces.filter(function (f) { return f.base; });
var sb = box(side.pts);
near(sb[0], 2 * Math.PI, 'бічна поверхня завширшки як коло основи'); near(sb[1], 2, 'заввишки H');
ok(disks.length === 2 && disks.every(function (d) { var b = box(d.pts); return Math.abs(b[0] - 2) < 0.01 && Math.abs(b[1] - 2) < 0.01; }), 'обидві основи — круги, не еліпси');
ok(cyl.labels.some(function (l) { return l.name === '2πR'; }) && cyl.labels.some(function (l) { return l.name === 'H'; }), 'сторони підписано: 2πR і H');
ok(!at('cyl', 0.5).labels.some(function (l) { return l.name === '2πR'; }), 'посеред дороги — ще ні');
var wide = [0, 0.3, 0.7, 1].map(function (t) { return box(at('cyl', t).faces[0].pts)[0]; });
ok(Math.abs(wide[0] - 2) < 0.01 && wide[1] > wide[0] && wide[2] > wide[1] && wide[3] > wide[2], 'розпрямляється рівномірно: ' + wide.map(function (x) { return x.toFixed(2); }).join(' → '));

var still = at('cyl', 0), tilt = Math.sin(PITCH);
ok(still.faces.every(function (f) { return Math.abs(box(f.pts)[0] - 2) < 0.01 && Math.abs(box(f.pts)[1] - (f.base ? 2 * tilt : 2 + 2 * tilt)) < 0.01; }), 'складений — той самий: еліпси основ і стінка');

console.log('• Конус: сектор із твірною l і дугою 2πR, круг торкається дуги');
var cone = at('cone', 1), sector = cone.faces.filter(function (f) { return !f.base; })[0], disk = cone.faces.filter(function (f) { return f.base; })[0];
var l = Math.hypot(1, 2.15);
near(area(sector.pts), Math.PI * l, 'площа сектора — πRl', 0.02);
var apex = sector.pts[0], rim = sector.pts.slice(1);
ok(rim.every(function (p) { return Math.abs(Math.hypot(p[0] - apex[0], p[1] - apex[1]) - l) < 1e-6; }), 'уся дуга — на відстані l від вершини');
near(sum(rim.slice(1).map(function (p, i) { return Math.hypot(p[0] - rim[i][0], p[1] - rim[i][1]); })), 2 * Math.PI, 'дуга завдовжки 2πR', 0.01);
near(area(disk.pts), Math.PI, 'основа — круг', 0.02);
var far = Math.max.apply(null, disk.pts.map(function (p) { return p[1]; })), touch = Math.min.apply(null, disk.pts.map(function (p) { return p[1]; }));
ok(Math.abs(touch - Math.max.apply(null, rim.map(function (p) { return p[1]; }))) < 1e-6 && far > touch + 1.9, 'круг — під дугою, торкається її');
ok(['S', 'O', 'l', '2πR'].every(function (n) { return cone.labels.some(function (x) { return x.name === n; }); }), 'підписано S, O, l і 2πR');

var shut = at('cone', 0), edge = shut.faces[0].pts;
ok(Math.abs(box(edge)[0] - 2) < 0.01 && Math.hypot(edge[1][0] - edge[edge.length - 1][0], edge[1][1] - edge[edge.length - 1][1]) < 1e-6, 'складений — замкнений: краї розрізу сходяться');
ok(Math.abs(box(shut.faces[1].pts)[1] - 2 * tilt) < 0.01, 'і лежить на своїй основі');

console.log('• Чого розгорнути не можна');
ok(!N.can('sphere') && N.at('sphere', 1, 0, PITCH) === null, 'куля: її поверхня на площину не лягає');
ok(!N.can('cube', { 6: [1.4, 1, 1] }), 'тіло зі зрушеною вершиною: грані вже не плоскі');
ok(N.can('cube', {}) && N.can('cube') && N.can('cyl') && !N.can('нема'), 'решту — можна');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
