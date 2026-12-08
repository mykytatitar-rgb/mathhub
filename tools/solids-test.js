/* Тіла обертання на дошці (share/engine/solids.js, Solids.buildRound).

   Запуск:  node tools/solids-test.js

   05.12: конус стояв вершиною донизу. Многогранники рахуються в осях
   екрана (y — вниз), а тіла обертання були записані так, ніби y — вгору,
   і ніхто їх не перевертав. Тож і в циліндра пунктиром ішла не та основа. */

'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var ctx = { Math: Math, console: console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'share/engine/solids.js'), 'utf8'), ctx);
var S = ctx.Solids;

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }

var PITCH = 22 * Math.PI / 180;               // дивимось трохи згори, як і на куб
function label(fr, name) { return fr.labels.filter(function (l) { return l.name === name; })[0]; }
function ys(list) { return list.map(function (e) { return (e[1] + e[3]) / 2; }); }
function avg(a) { return a.reduce(function (s, x) { return s + x; }, 0) / (a.length || 1); }

console.log('• Конус: вершина вгорі, основа внизу');
var cone = S.buildRound('cone', PITCH);
ok(label(cone, 'S').y < label(cone, 'O').y, 'S (вершина) вище за O (центр основи) — y екрана менший');
ok(avg(ys(cone.hidden)) < label(cone, 'O').y, 'пунктиром — задня половина основи (дальша, вище на екрані)');

console.log('• Циліндр: верхня основа вся видима, нижня — задня половина пунктиром');
var cyl = S.buildRound('cyl', PITCH);
ok(label(cyl, 'O₁').y < label(cyl, 'O').y, 'O₁ (верхня) вище за O (нижня)');
ok(avg(ys(cyl.hidden)) > 0, 'пунктир — біля нижньої основи');

console.log('• Переріз конуса, паралельний основі: ближче до вершини — менший і вище');
var low = S.buildRound('cone', PITCH, { k: 'parallel', t: 0.2 });
var high = S.buildRound('cone', PITCH, { k: 'parallel', t: 0.8 });
function fy(fr) { return avg(fr.fill.map(function (p) { return p[1]; })); }
function fw(fr) { var x = fr.fill.map(function (p) { return p[0]; }); return Math.max.apply(null, x) - Math.min.apply(null, x); }
ok(fy(high) < fy(low), 't = 0,8 вище на екрані, ніж t = 0,2');
ok(fw(high) < fw(low), 'і вужчий');

console.log('• Осьовий переріз конуса — трикутник вершиною вгору');
var ax = S.buildRound('cone', PITCH, { k: 'axial' });
var top = ax.fill.reduce(function (m, p) { return p[1] < m[1] ? p : m; });
ok(Math.abs(top[0]) < 1e-9, 'найвища точка — вершина на осі');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
