/* Множина точок на площині: крива рівняння з ОДЗ, область нерівностей, скільки розв'язків за кожного a (share/engine/locus.js).

   Запуск:  node tools/locus-test.js

   Правильні відповіді — пораховані руками, як на уроці. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math }; ctx.window = ctx;
['plot', 'relation', 'locus'].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); });
var Relation = ctx.Relation, Locus = ctx.Locus, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
function near(a, b, e) { return Math.abs(a - b) < (e || 1e-9); }
function r3(v) { return String(Math.round(v * 1000) / 1000).replace('-0', '-0').replace(/^-0$/, '0'); }
function pt(p) { return '(' + r3(p[0]) + '; ' + r3(p[1]) + ')'; }

function sys(rows, up) { return Locus.system(rows.map(function (s) { return Relation.read(s); }), up); }
var BOX = { xa: -5, xb: 5, ya: -5, yb: 5 };
/** Точки, які виділяє розвʼязок: повні й порожні. */
function marks(rows, up, W) {
  var G = Locus.solve(sys(rows, up), W || BOX);
  return G.marks.slice().sort(function (p, q) { return p.x - q.x || p.y - q.y; }).map(function (m) { return (m.full ? '●' : '○') + pt([m.x, m.y]); }).join(' ');
}
/** Чи проходить розвʼязок (жирна лінія) через точку. */
function through(G, x, y) {
  return G.lines.some(function (l) { return l.st === 'ok' && l.pts.some(function (p, i) { var q = l.pts[i + 1]; return q && dist([x, y], p, q) < 0.006; }); });
}
function dist(p, a, b) {
  var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function area(polys) { return polys.reduce(function (s, P) { return s + Math.abs(P.reduce(function (z, p, i) { var q = P[(i + 1) % P.length]; return z + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2; }, 0); }
/** Скільки розвʼязків: «0: a < −1, a > 1 | 1: …». */
function counts(rows, up) {
  return Locus.counts(sys(rows, up)).map(function (g) { return (g.n === Infinity ? '∞' : g.n) + ': ' + g.sets.map(range).join(', '); }).join(' | ');
}
function range(s) {
  if (s.a === s.b) return r3(s.a);
  return (s.ia ? '[' : '(') + (s.a === -Infinity ? '−∞' : r3(s.a)) + '; ' + (s.b === Infinity ? '+∞' : r3(s.b)) + (s.ib ? ']' : ')');
}

/* 23.12, задача зі скрина (№19 КИМ ЕГЭ): «найдите все a, при каждом из которых система имеет единственное решение». */
var TASK = ['(log_|x|(x^2-2x-a) - log_|x|(2|x-1|+a))/√(7x-4a) = 0', 'x^2-3x-4 <= 0'], IN = { xa: -2, xb: 5, ya: -2, yb: 2 };

console.log('• Задача з параметром: крива, ОДЗ, проколи');
var G = Locus.solve(sys(TASK, 'a'), IN), S2 = Math.SQRT2;
same(marks(TASK, 'a', IN), '○(-0.5; -0.875) ○(0; -1) ○(0.586; -0.828) ○(1.414; -0.828) ●(2; -1) ●(4; 1)', 'кінці, проколи й вершина');
var hole = G.marks.filter(function (m) { return m.x > 1 && m.x < 2; })[0];
ok(near(hole.x, S2) && near(hole.y, 2 - 2 * S2), 'прокол — точно (√2; 2 − 2√2), похибка ' + Math.abs(hole.y - 2 + 2 * S2).toExponential(1));
[[-0.25, (0.0625 - 2) / 2, true], [0.3, (0.09 - 2) / 2, true], [2, -1, true], [3, -0.5, true], [3.9, (1.9 * 1.9 - 2) / 2, true], [1.2, (0.64 - 2) / 2, false], [0.8, (0.64 - 2) / 2, false], [-1, -0.5, false], [4.5, (6.25 - 2) / 2, false]]
  .forEach(function (c) { same(through(G, c[0], c[1]), c[2], 'розвʼязок ' + (c[2] ? 'проходить через ' : 'не проходить через ') + pt(c)); });
ok(G.lines.some(function (l) { return l.st === 'odz'; }) && G.lines.some(function (l) { return l.st === 'out'; }), 'решта кривої теж є: відрізана ОДЗ і поза другою умовою');
same(counts(TASK, 'a'), '0: (−∞; -1), (1; +∞) | 1: -1, [-0.828; 1] | 3: [-0.875; -0.828) | 4: (-1; -0.875)', 'скільки розвʼязків за кожного a');

console.log('• Скільки розвʼязків: класичні задачі');
same(counts(['|x^2-2x| = a'], 'a'), '0: (−∞; 0) | 2: 0, (1; +∞) | 3: 1 | 4: (0; 1)', '|x² − 2x| = a');
same(counts(['√(x+a) = x-1'], 'a'), '0: (−∞; -1.25) | 1: -1.25, (-1; +∞) | 2: (-1.25; -1]', '√(x+a) = x − 1');
same(counts(['x^2 = a^2'], 'a'), '1: 0 | 2: (−∞; 0), (0; +∞)', 'x² = a²'); same(counts(['(x-a)(x+a-2) = 0'], 'a'), '1: 1 | 2: (−∞; 1), (1; +∞)', '(x − a)(x + a − 2) = 0');
same(counts(['|x|+|x-1| = a'], 'a'), '0: (−∞; 1) | 2: (1; +∞) | ∞: 1', '|x| + |x − 1| = a: при a = 1 — цілий відрізок');
same(counts(['(x^2-1)/(x-1) = a'], 'a'), '0: 2 | 1: (−∞; 2), (2; +∞)', 'дріб зі скороченням: прокол'); same(counts(['sin x = a'], 'a'), '0: (−∞; -1), (1; +∞) | ∞: [-1; 1]', 'sin x = a');
same(counts(['x^2 - 4x + a = 0'], 'a'), '0: (4; +∞) | 1: 4 | 2: (−∞; 4)', 'квадратне: дискримінант'); same(counts(['x^3 - 3x = a'], 'a'), '1: (−∞; -2), (2; +∞) | 2: -2, 2 | 3: (-2; 2)', 'кубічне');
same(counts(['x^2 <= a'], 'a'), '0: (−∞; 0) | 1: 0 | ∞: (0; +∞)', 'нерівність: рівно один розвʼязок'); same(counts(['x^2 - 40x = a'], 'a'), '0: (−∞; -400) | 1: -400 | 2: (-400; +∞)', 'вершина далеко за вікном');
same(counts(['(x-1)/(x-a) = 0'], 'a'), '0: 1 | 1: (−∞; 1), (1; +∞)', 'корінь, який забирає ОДЗ');
same(counts(['ln x = a'], 'a'), '1: (−∞; +∞)', 'логарифм: корінь є завжди, хоч і за тисячі'); same(counts(['e^x = a'], 'a'), '0: (−∞; 0] | 1: (0; +∞)', 'показникова: до нуля лише прямує'); same(counts(['x^3 = a'], 'a'), '1: (−∞; +∞)', 'куб');
same(counts(['1/√x = a'], 'a'), '0: (−∞; 0] | 1: (0; +∞)', 'повільно спадає до нуля'); same(counts(['arctg x = a'], 'a'), '0: (−∞; -1.571], [1.571; +∞) | 1: (-1.571; 1.571)', 'арктангенс');
same(counts(['(x^2+1)/(x^2+x+1) = a'], 'a'), '0: (−∞; 0.667), (2; +∞) | 1: 0.667, 1, 2 | 2: (0.667; 1), (1; 2)', 'горизонтальна асимптота посеред значень'); same(counts(['e^x/(e^x+1) = a'], 'a'), '0: (−∞; 0], [1; +∞) | 1: (0; 1)', 'дріб, що далеко стає ∞/∞');
same(counts(['ln x = a·x'], 'a'), '0: (0.368; +∞) | 1: (−∞; 0], 0.368 | 2: (0; 0.368)', 'дотична до логарифма: a = 1/e'); same(counts(['ln x = a·x + a'], 'a'), '0: (0.278; +∞) | 1: (−∞; 0], 0.278 | 2: (0; 0.278)', 'спрощене гірше за записане: x = e^{ax + a}'); same(counts(['e^x = a·x'], 'a'), '0: [0; 2.718) | 1: (−∞; 0), 2.718 | 2: (2.718; +∞)', 'дотична до показникової: a = e');
same(counts(['|x|/x = a'], 'a'), '0: (−∞; -1), (-1; 1), (1; +∞) | ∞: -1, 1', 'сходинка'); same(counts(['x + 1/x = a'], 'a'), '0: (-2; 2) | 1: -2, 2 | 2: (−∞; -2), (2; +∞)', 'x + 1/x');
same(counts(['tg x = a', '0 < x < 3'], 'a'), '0: [-0.143; 0] | 1: (−∞; -0.143), (0; +∞)', 'тангенс на проміжку: полюс — не корінь'); same(counts(['a·x = 1'], 'a'), '0: 0 | 1: (−∞; 0), (0; +∞)', 'лінійне'); same(counts(['a·x = a'], 'a'), '1: (−∞; 0), (0; +∞) | ∞: 0', 'лінійне: при a = 0 — будь-яке число');
same(counts(['x^2+a^2 = 400'], 'a'), '0: (−∞; -20), (20; +∞) | 1: -20, 20 | 2: (-20; 20)', 'коло радіуса 20'); same(counts(['x^2+a^2 = 0'], 'a'), '0: (−∞; 0), (0; +∞) | 1: 0', 'одна точка'); same(counts(['(x-a)^2 = a^2+1'], 'a'), '2: (−∞; +∞)', 'квадрати a скоротились'); same(counts(['|x-a| = 2'], 'a'), '2: (−∞; +∞)', '|x − a| = 2');
same(counts(['(a^2-1)·x^2 + 2(a-1)·x + 1 = 0'], 'a'), '0: [1; +∞) | 1: -1 | 2: (−∞; -1), (-1; 1)', 'старший коефіцієнт із параметром');
same(counts(['x = a^3 - a'], 'a'), '1: (−∞; +∞)', 'a в кубі, зате x — одразу'); same(counts(['x^2 = a^3 - 3a + 2'], 'a'), '0: (−∞; -2) | 1: -2, 1 | 2: (-2; 1), (1; +∞)', 'x² = a³ − 3a + 2: при a = 1 корені збігаються');
same(counts(['(e^a-2)·x = 1'], 'a'), '0: 0.693 | 1: (−∞; 0.693), (0.693; +∞)', 'коефіцієнт стає нулем там, де числа точно не записати'); same(counts(['(a^3-2)·x^2 = a'], 'a'), '0: (0; 1.26] | 1: 0 | 2: (−∞; 0), (1.26; +∞)', 'і старший у квадратному'); same(counts(['1/(x-3) = a'], 'a'), '0: 0 | 1: (−∞; 0), (0; +∞)', 'полюс x = 3'); same(counts(['1/(2-x) = a'], 'a'), '0: 0 | 1: (−∞; 0), (0; +∞)', 'полюс x = 2');
['sin a·x = 1', 'x·cos a = sin a', 'x = tg a', 'x^2 = sin a'].forEach(function (s) { same(counts([s], 'a'), '', s + ': особливих a безліч — таблиці немає'); }); same(at(['sin a·x = 1'], 'a', Math.PI), '', 'при a = π — жодного кореня'); same(at(['sin a·x = 1'], 'a', Math.PI / 6), '2', 'при a = π/6 — один');
same(counts(['x^2 = a^3-3a+2', 'x <= √2'], 'a'), '0: (−∞; -2) | 1: -2, (-1.732; 0), 1, (1.732; +∞) | 2: (-2; -1.732], [0; 1), (1; 1.732]', 'корінь рівно на межі другої умови: при a = ±√3 він ще входить'); same(counts(['x^2 = a^3-3a+2', 'x <= 1/7'], 'a'), '0: (−∞; -2) | 1: -2, (-1.998; 0.916), 1, (1.081; +∞) | 2: (-2; -1.998], [0.916; 1), (1; 1.081]', 'і там, де на межі число лише наближене');
same(counts(['a^x = 5'], 'a'), '0: (−∞; 0], 1 | 1: (0; 1), (1; +∞)', 'aˣ = 5: a = 1 — виняток'); same(counts(['2^a + 2^x = 4'], 'a'), '0: [2; +∞) | 1: (−∞; 2)', '2ᵃ + 2ˣ = 4'); same(counts(['√a + √x = 2'], 'a'), '0: (−∞; 0), (4; +∞) | 1: [0; 4]', '√a + √x = 2'); same(counts(['lg(x+a) + lg(x-a) = 1'], 'a'), '1: (−∞; +∞)', 'сума логарифмів');
same(counts(['a^x = x^a', 'x > 0'], 'a'), '', 'параметр не виражається — таблиці немає, а не неправильна'); same(at(['a^x = x^a', 'x > 0'], 'a', 2), '2 4', 'а розвʼязки на рівні є'); same(at(['2^a + 2^x = 4'], 'a', 2), '', '2ˣ = 0 — жодного, хоч для машини 2⁻²⁰⁰⁰ — нуль');
same(counts(['√(x^2+x) - x = a'], 'a'), '0: (−∞; 0), [0.5; 1) | 1: [0; 0.5), [1; +∞)', 'асимптота, до якої лише наближається'); same(counts(['x·sin x = a'], 'a'), '∞: (−∞; +∞)', 'хвилі, що ростуть'); same(counts(['sin x/x = a'], 'a'), '', 'хвилі, що згасають: таблиця була б на сотню рядків'); same(counts(['sin x·ln x = a'], 'a'), '∞: (−∞; +∞)', 'хвилі, що ростуть повільно'); same(counts(['cos(π·x/12) = a'], 'a'), '0: (−∞; -1), (1; +∞) | ∞: [-1; 1]', 'довгі хвилі'); same(counts(['100·sin x = a'], 'a'), '0: (−∞; -100), (100; +∞) | ∞: [-100; 100]', 'високі хвилі');
same(counts(['cos^2 x + sin x = a', '0 <= x <= 2π'], 'a'), '0: (−∞; -1), (1.25; +∞) | 1: -1 | 2: (-1; 1), 1.25 | 4: [1; 1.25)', 'тригонометричне на одному оберті'); same(counts(['|x-a| + |x+a| = 4'], 'a'), '0: (−∞; -2), (2; +∞) | 2: (-2; 2) | ∞: -2, 2', 'два модулі з параметром'); same(counts(['|x-3| + |x+1| = a·x'], 'a'), '0: [-2; 1.333) | 1: (−∞; -2), 1.333, [2; +∞) | 2: (1.333; 2)', 'пучок прямих'); same(counts(['x^2+2x+a = 0', 'x^2+a·x+2 = 0'], 'a'), '0: (−∞; -3), (-3; +∞) | 1: -3', 'спільний корінь двох рівнянь'); same(counts(['|x|+|a| = 4'], 'a'), '0: (−∞; -4), (4; +∞) | 1: -4, 4 | 2: (-4; 4)', '|x| + |a| = 4'); same(counts(['a^4 + x^2 = 160000'], 'a'), '0: (−∞; -20), (20; +∞) | 1: -20, 20 | 2: (-20; 20)', 'a в четвертому, далеко за вікном');
same(counts(['x^2 < a'], 'a'), '0: (−∞; 0] | ∞: (0; +∞)', 'строга нерівність: одного розвʼязку не буває'); same(counts(['e^x <= a'], 'a'), '0: (−∞; 0] | ∞: (0; +∞)', 'eˣ ≤ a: при a = 0 — жодного'); same(counts(['x^2-2x+a <= 0', 'x >= 2'], 'a'), '0: (0; +∞) | 1: 0 | ∞: (−∞; 0)', 'система нерівностей з єдиним розвʼязком'); same(counts(['ln x > a'], 'a'), '∞: (−∞; +∞)', 'ln x > a');

console.log('• Скільки розвʼязків: рідкісні випадки');
same(counts(['√(x^4+1) - x^2 = a'], 'a'), '0: (−∞; 0], (1; +∞) | 1: 1 | 2: (0; 1)', 'брижі похибки — не вершини');
same(counts(['x/1000000 = a'], 'a'), '1: (−∞; +∞)', 'дуже полога пряма'); same(counts(['e^(e^x) = a'], 'a'), '0: (−∞; 1] | 1: (1; +∞)', 'росте так, що третього значення вже не порахувати');
same(counts(['x^2 = 2^a'], 'a'), '2: (−∞; +∞)', 'два корені завжди'); same(counts(['(x+a)^2 = x^2 + 2a·x + a^2'], 'a'), '∞: (−∞; +∞)', 'тотожність'); same(counts(['(x+a)^2 = x^2 + 2a·x + a^2 + 1'], 'a'), '0: (−∞; +∞)', 'а це не справджується ніколи'); same(counts(['ln|x-√2| = a'], 'a'), '2: (−∞; +∞)', 'межа, якої точно не записати'); same(counts(['x + 1/(10000x) = a'], 'a'), '0: (-0.02; 0.02) | 1: -0.02, 0.02 | 2: (−∞; -0.02), (0.02; +∞)', 'вершина впритул до полюса');
same(counts(['(x^2 + a^3 + a)/(x-1) = 0'], 'a'), '0: (0; +∞) | 1: -0.682, 0 | 2: (−∞; -0.682), (-0.682; 0)', 'записане гірше за спрощене');
same(counts(['x^2 - 2√2·a·x + 2a^2 = 0'], 'a'), '1: (−∞; +∞)', 'корінь завжди кратний');
same(counts(['a^2 - 2a·x + 1 = 0'], 'a'), '0: 0 | 1: (−∞; 0), (0; +∞)', 'одна з гілок сходить до нуля'); same(counts(['x·a^2 + a - 1 = 0'], 'a'), '0: 0 | 1: (−∞; 0), (0; +∞)', 'гілка через полюс');
same(counts(['(x-1)(x-a) = 0', 'x+a <= 3'], 'a'), '0: (2; +∞) | 1: 1, (1.5; 2] | 2: (−∞; 1), (1; 1.5]', 'корінь x = 1 зникає після a = 2');
same(counts(['|x|+|a| <= 2'], 'a'), '0: (−∞; -2), (2; +∞) | 1: -2, 2 | ∞: (-2; 2)', 'квадрат'); same(counts(['|x|+|x-1| <= a'], 'a'), '0: (−∞; 1) | ∞: [1; +∞)', 'межа лягає на рівень цілим відрізком'); same(counts(['sin x >= a'], 'a'), '0: (1; +∞) | ∞: (−∞; 1]', 'при a = 1 — самі точки, але їх безліч');
same(counts(['(a^5-a-1)·x = 0'], 'a'), '1: (−∞; 1.167), (1.167; +∞) | ∞: 1.167', 'корінь параметра не круглий'); same(counts(['(a^3-a)·x = 0'], 'a'), '1: (−∞; -1), (-1; 0), (0; 1), (1; +∞) | ∞: -1, 0, 1', 'при трьох a — будь-яке число');
same(counts(['(a^3-a)·x^2 + x - 1 = 0'], 'a'), '0: (−∞; -1.107), (0.27; 0.838) | 1: -1.107, -1, 0, 0.27, 0.838, 1 | 2: (-1.107; -1), (-1; 0), (0; 0.27), (0.838; 1), (1; +∞)', 'квадратне стає лінійним');
same(counts(['x^2 = a^3 - 3a + 2', 'x > 1'], 'a'), '0: (−∞; -1.879], [0.347; 1.532] | 1: (-1.879; 0.347), (1.532; +∞)', 'x виразили, а умова — на нього'); same(counts(['x^5 + a^5 + a = 3', 'x = 1'], 'a'), '0: (−∞; 1), (1; +∞) | 1: 1', 'перше рівняння не виражається, зате друге — так');

console.log('• Криві');
function lines(rows, up, W) { return Locus.solve(sys(rows, up), W || BOX).lines.filter(function (l) { return l.st === 'ok'; }); }
var circle = lines(['x^2+y^2 = 9'], 'y');
ok(circle.length >= 1 && circle.every(function (l) { return l.pts.every(function (p) { return near(Math.hypot(p[0], p[1]), 3, 1e-9); }); }), 'коло: кожна точка — на відстані 3');
ok(near(circle.reduce(function (s, l) { return s + l.pts.reduce(function (z, p, i) { return i ? z + Math.hypot(p[0] - l.pts[i - 1][0], p[1] - l.pts[i - 1][1]) : 0; }, 0); }, 0), 6 * Math.PI, 0.01), 'і воно замкнене');
var kink = lines(['a = x^2 - 2x - 2|x-1|'], 'a')[0].pts.reduce(function (m, p) { var d = Math.hypot(p[0] - 1, p[1] + 1); return Math.min(m, d); }, 9);
ok(kink < 0.01, 'злам кривої не зрізано: відстань до (1; −1) — ' + kink.toFixed(4));
same(marks(['√x + √y = 2'], 'y'), '●(0; 4) ●(4; 0)', 'крива закінчується на осях'); same(marks(['(x^2-1)/(x-1) = y'], 'y'), '○(1; 2)', 'пряма з проколом');
same(marks(['x^2+y^2 = 0'], 'y'), '●(0; 0)', 'одна точка'); same(marks(['y = ln x'], 'y'), '', 'логарифм: країв у вікні немає'); ok(Locus.solve(sys(['y = ln x'], 'y'), BOX).lines.every(function (l) { return l.pts.every(function (p) { return p[0] > -1e-9; }); }), 'і ліворуч від осі немає нічого, навіть блідого'); same(Locus.solve(sys(['x^2+y^2 = -1'], 'y'), BOX).lines.length + marks(['√x + ln(-x) = y'], 'y'), '0', 'порожня множина');  same(marks(['y = 1/x'], 'y'), '', 'гіпербола — теж');
ok(!lines(['y = 1/x'], 'y').some(function (l) { return l.pts.some(function (p) { return Math.abs(p[0] * p[1] - 1) > 1e-6; }); }), 'і вертикальної риски через розрив немає');
same(marks(['x^2 + y^2 = 5', 'y = 2x'], 'y'), '●(-1; -2) ●(1; 2)', 'система двох рівнянь — точки перетину'); same(marks(['y = x^2', 'y > x + 2'], 'y'), '○(-1; 1) ○(2; 4)', 'парабола вище прямої');
same(marks(['√(x-1)·(x-y) = 0'], 'y'), '●(1; 1)', 'множник під коренем: x = 1 і промінь x = y, де x ≥ 1');
function solved(rows, up, W) { return Locus.solve(sys(rows, up), W || BOX).lines.filter(function (l) { return l.st === 'ok'; }); }
/** Найбільше відхилення від кривої посередині між сусідніми точками; g(x, y) = 0 на кривій. */
function sag(ls, g) { return ls.reduce(function (m, l) { return l.pts.reduce(function (z, p, i) { var q = l.pts[i - 1]; return q ? Math.max(z, Math.abs(g((p[0] + q[0]) / 2, (p[1] + q[1]) / 2))) : z; }, m); }, 0); }
function len(ls) { return ls.reduce(function (s, l) { return s + l.pts.reduce(function (z, p, i) { return i ? z + Math.hypot(p[0] - l.pts[i - 1][0], p[1] - l.pts[i - 1][1]) : 0; }, 0); }, 0); }
var wavy = sag(solved(['y = 3sin(5x)'], 'y'), function (x, y) { return y - 3 * Math.sin(5 * x); }); ok(wavy < 0.005, 'крива гладка: посередині між точками відхиляється на ' + wavy.toFixed(4));
var steps = solved(['y = |x-0.013|/(x-0.013)'], 'y'); same(steps.length + ' ' + r3(len(steps)), '2 10', 'сходинка — дві лінії без вертикальної риски'); same(solved(['y = 10·∛x'], 'y').length, 1, 'круте місце — не розрив');
ok(solved(['y = x^2'], 'y').every(function (l) { return l.pts.every(function (p) { return p[1] < 8; }); }), 'далеко за вікно крива не тягнеться');
var tiny = len(solved(['x^2+y^2 = 0.01'], 'y')); ok(near(tiny, 0.2 * Math.PI, 0.003), 'маленьке коло — теж кругле: довжина ' + tiny.toFixed(4));
var tan2 = solved(['tg(x^2+y^2) = 1'], 'y', { xa: -2, xb: 2, ya: -2, yb: 2 }); ok(tan2.length && tan2.every(function (l) { return l.pts.every(function (p) { return near(Math.tan(p[0] * p[0] + p[1] * p[1]), 1, 1e-6); }); }), 'розриви тангенса — не крива');
[0.002, -0.002].forEach(function (c) { var s = sag(solved(['x^2 + 4x·y + y^2 = ' + c], 'y'), function (x, y) { return x * x + 4 * x * y + y * y - c; }); ok(s < 0.0015, 'гілки гіперболи поруч не сплутано: ' + s.toFixed(4)); });
same(through({ lines: solved(['(x-1)·(x-y) = 0'], 'y') }, 1, 3), true, 'дві прямі: вертикаль x = 1'); same(through({ lines: solved(['x·y = -x'], 'y') }, 0, 3), true, 'і коли на множники не розкладено'); var wave = sag(solved(['x = y + 2sin(3y)'], 'y'), function (x, y) { return x - y - 2 * Math.sin(3 * y); }); ok(wave < 0.03, 'звивиста крива гладка в обидва боки: ' + wave.toFixed(4)); same(through({ lines: solved(['(x-0.0125)^2·y = 0'], 'y') }, 0.0125, 1), true, 'подвійна вертикаль якраз посередині між пробами');
same([through({ lines: solved(['√(x+y) = x-1'], 'y') }, 3, 1), through({ lines: solved(['√(x+y) = x-1'], 'y') }, 0, 1)].join(' '), 'true false', 'зайва гілка після піднесення до квадрата'); same(solved(['y = x^2', 'x ≠ 1'], 'y').length, 1, 'прокіл лінії не рве');
same(marks(['(x^2-2)/(x-√2) = y'], 'y'), '○(1.414; 2.828)', 'прокіл там, де число не кругле'); same(marks(['x·y^3 = x'], 'y'), '', 'прокіл, крізь який проходить інша гілка, — не прокіл');
same(marks(['x^2+y^2 = 5', 'y = 2x+5'], 'y'), '●(-2; 1)', 'дотик — одна точка'); same(marks(['x^2+y^2 = 5', 'y = 2x+5.01'], 'y'), '', 'майже дотик — жодної'); same(marks(['x^2+y^2 = 4', '(x-3)^2 + y^2 = 1'], 'y'), '●(2; 0)', 'два кола дотикаються'); same(marks(['x^2+y^2 = 4', '(x+63/29)^2 + (y-60/29)^2 = 1'], 'y'), '●(-1.448; 1.379)', 'і там, де точки кривої стоять нерівно'); same(marks(['x^2+y^2 = 5', 'y = 2x+5.000001'], 'y'), '', 'за мільйонну від дотику — теж жодної'); same(marks(['y = x^2+0.0000001', 'y = 0'], 'y'), '', 'і за десятимільйонну'); same(marks(['y = x^2', 'y = 0'], 'y', { xa: -120.5, xb: 119.5, ya: -5, yb: 5 }), '●(0; 0)', 'дотик рівно посередині між сусідніми точками графіка'); same(marks(['x^2+y^2 = -0.01'], 'y'), '', 'майже точка — теж ні'); same(marks(['x^2+y^2 = 0', 'x > 1'], 'y'), '', 'точка поза умовою');
same(marks(['x^2+y^2 = 25.3', 'y >= 0'], 'y'), '', 'кінець за краєм вікна'); same(marks(['|x|+|x-1| = a'], 'a'), '', 'рівна ділянка — не вершина'); same(marks(['y = 0', 'y >= x^2-4', 'y <= x+2'], 'y'), '●(-2; 0) ●(2; 0)', 'рівняння з нерівностями: кути самої області не позначаємо');

console.log('• Області');
function zone(rows, up, W) { return area(Locus.solve(sys(rows, up), W || BOX).area); }
ok(near(zone(['x^2+y^2 <= 9'], 'y'), 9 * Math.PI, 0.05), 'круг: площа ' + zone(['x^2+y^2 <= 9'], 'y').toFixed(3)); ok(near(zone(['y >= x^2', 'y <= x+2'], 'y'), 4.5, 0.01), 'між параболою і прямою — 4,5: ' + zone(['y >= x^2', 'y <= x+2'], 'y').toFixed(3));
ok(near(zone(['|x|+|y| <= 2'], 'y'), 8, 0.01), 'квадрат |x| + |y| ≤ 2 — 8'); ok(near(zone(['1 < x < 3'], 'y'), 20, 0.01), 'смуга'); ok(near(zone(['√(x-1) >= y'], 'y'), 4 * 5 + 2 / 3 * 8, 0.05), 'з ОДЗ: x ≥ 1 — ' + zone(['√(x-1) >= y'], 'y').toFixed(3));
ok(near(zone(['1/x > 0'], 'y'), 50, 0.01), 'дріб: знак міняє розрив'); same(zone(['x > 1', 'x < 0'], 'y'), 0, 'несумісна система'); ok(near(zone(['x ≠ 1'], 'y'), 100, 0.01), 'x ≠ 1 — уся площина без прямої');
same(marks(['y >= x^2', 'y <= x+2'], 'y'), '●(-1; 1) ●(2; 4)', 'кути області'); same(marks(['y >= x^2', 'y < x+2'], 'y'), '○(-1; 1) ○(2; 4)', 'кут на строгій межі — порожній');
same(marks(['x^2+y^2 <= 9'], 'y'), '', 'у круга кутів немає'); same(marks(['y >= x^2', 'y <= 0'], 'y'), '●(0; 0)', 'область — одна точка'); same(marks(['y >= x^2', 'x ≠ 1'], 'y'), '○(1; 1)', 'межа з проколом');
same(marks(['y > x^2', 'x ≠ 1'], 'y'), '', 'а в пунктирі прокіл ні до чого'); same(marks(['y >= x^2 - 9', 'y <= 0'], 'y'), '●(-3; 0) ●(3; 0)', 'край вікна — не кут');
function edges(rows, up) { return Locus.solve(sys(rows, up), BOX).edges.filter(function (e) { return e.st === 'ok'; }).map(function (e) { return e.dash ? 'пунктир' : 'суцільна'; }).filter(function (s, i, a) { return a.indexOf(s) === i; }).join(' і '); }
same(edges(['y > x^2'], 'y'), 'пунктир', 'межа строгої нерівності'); same(edges(['y >= x^2'], 'y'), 'суцільна', 'нестрогої'); same(edges(['y >= x^2', 'y < x+2'], 'y'), 'суцільна і пунктир', 'системи — кожна своя'); same(edges(['x ≠ 1'], 'y'), 'пунктир', 'викинута пряма');

function pieces(rows, up, W) { return Locus.solve(sys(rows, up), W || BOX).edges; }
same(marks(['|x|+|y| <= 2'], 'y'), '', 'гілки модуля сходяться: межа йде далі'); ok(pieces(['|x|+|y| <= 2'], 'y').every(function (e) { return e.pts.every(function (p) { return near(Math.abs(p[0]) + Math.abs(p[1]), 2, 1e-9); }); }), 'і зайвих продовжень немає');
same(pieces(['y > x^2', 'y < x+2'], 'y').every(function (e) { return e.dash; }), true, 'строга межа — пунктиром уся, і поза областю'); same(pieces(['√(x-1) >= y'], 'y').map(function (e) { return e.odz ? 'ОДЗ' : 'межа'; }).filter(function (s, i, a) { return a.indexOf(s) === i; }).sort().join(' '), 'ОДЗ межа', 'видно, котра межа — ОДЗ');
ok(near(zone(['(x-0.03)·(y-0.04) >= 0'], 'y'), 4.97 * 4.96 + 5.03 * 5.04, 0.001), 'хрест двох меж: ' + zone(['(x-0.03)·(y-0.04) >= 0'], 'y').toFixed(4)); ok(near(zone(['x^2+y^2 <= 0.04'], 'y'), 0.04 * Math.PI, 0.002), 'маленький круг: ' + zone(['x^2+y^2 <= 0.04'], 'y').toFixed(4));
same(Locus.solve(sys(['y >= x+0.001', 'y <= x-0.001'], 'y'), BOX).area.length, 0, 'дві межі поруч, а спільного немає — жодного многокутника');

console.log('• Пряма a = …: де вона перетинає розвʼязок');
function at(rows, up, v) { var r = Locus.at(sys(rows, up), v); return r.xs.map(r3).concat(r.spans.map(function (s) { return '[' + r3(s[0]) + '; ' + r3(s[1]) + ']'; })).join(' '); }
same(at(TASK, 'a', -0.9), '-0.447 0.447 1.553 2.447', 'a = −0,9: чотири'); same(at(TASK, 'a', 0), '3.414', 'a = 0: одна'); same(at(TASK, 'a', -1), '2', 'a = −1: одна (прокол не рахується)'); same(at(TASK, 'a', 1), '4', 'a = 1: край входить'); same(at(['x^2 = a'], 'a', -1e-6), '', 'трохи нижче вершини — жодної'); same(at(['ln x = a'], 'a', 3), r3(Math.exp(3)), 'ln x = 3');
same(at(['tg x = a', '0 < x < 3'], 'a', 1), '0.785', 'полюс тангенса — не корінь'); same(at(['|x|+|x-1| = a', 'x >= 1/2'], 'a', 1), '[0.5; 1]', 'відрізок, обрізаний умовою'); same(at(['a·x = a', 'x > a'], 'a', 0), '[0; Infinity]', 'будь-яке додатне');
same(at(['x^2 <= a'], 'a', 4), '[-2; 2]', 'нерівність: відрізок'); same(at(['|x|+|x-1| = a'], 'a', 1), '[0; 1]', 'рівняння, яке справджує цілий відрізок');

same(at(['(x-a)^2 > 0'], 'a', 1), '[-Infinity; 1] [1; Infinity]', 'усі, крім одного'); same(at(['a·x = a', 'x ≠ 2'], 'a', 0), '[-Infinity; 2] [2; Infinity]', 'будь-яке, крім 2'); same(at(['(a^3-a)·x = 0', 'x ≠ 2'], 'a', 1), '[-Infinity; 2] [2; Infinity]', 'те саме, коли a не виражається'); same(at(['|x|+|x-1| <= a'], 'a', 1), '[0; 1]', 'нерівність: відрізок без нутрощів'); same(at(['|x|+|a| <= 2'], 'a', 1), '[-1; 1]', 'квадрат на рівні 1');
same(at(['|x| + |x-a^3-a| = a^3+a'], 'a', 1), '[0; 2]', 'не виражається, а цілий відрізок є'); same(at(['|x| + |x-a^3-a| = a^3+a', 'x >= 1'], 'a', 1), '[1; 2]', 'і умова його обрізає'); same(at(['a^2 - 2a·x + 1 = 0'], 'a', 0.00001), '50000', 'близькі числа не віднімаємо');
var nn = Locus.at(sys(['sin(a·x) = 0'], 'a'), 1); same(nn.xs.length + ' ' + nn.n, '19 Infinity', 'безліч коренів: поруч — усі, від −9π до 9π'); same(Locus.at(sys(['x·sin x = a'], 'a'), 195).n, Infinity, 'високий рівень хвиль: корені лише далі');

console.log('• Кілька графіків: y = 2 перетинає котрийсь із них');
same(Locus.at(Locus.any([Relation.read('y = |x|+|x-5|'), Relation.read('y = |x-1|+|x-2|+4')], 'y'), 5).spans.map(function (s) { return s.map(r3).join('…'); }).join(' '), '0…5', 'рівні ділянки двох графіків, одна всередині другої'); same(Locus.at(Locus.any([Relation.read('y = |x|+|x-5|'), Relation.read('y = 5')], 'y'), 5).spans.map(function (s) { return s.map(r3).join('…'); }).join(' '), '-Infinity…Infinity', 'рівна ділянка на прямій y = 5: підходить кожен x');
ok(Locus.solve(sys(['y = 10^(-10)/x + x'], 'y'), { xa: 1e-9, xb: 10, ya: -5, yb: 5 }).lines.length > 0, 'вершина впритул до краю рамки — крива є');
var pole = Locus.solve(sys(['y^3 + x/(x-y) = 1'], 'y'), BOX).lines;
ok(pole.length > 0 && pole.every(function (l) { return l.pts.every(function (p) { return Math.abs(p[1]) < 0.5 || Math.abs(p[0] - p[1]) > 0.03; }); }), 'на x = y дріб не визначено — кривої там немає, хоч знак і міняється');
[['y = sin(x)/x', 1], ['y = (x^2-x)/x', -1], ['y = x·(1/x)', 0], ['y = (1-cos x)/x^2', 0.5], ['y = |x|·x/x', 0]].forEach(function (c) { same(Locus.at(Locus.any([Relation.read(c[0])], 'y'), c[1]).xs.map(r3).join(' '), '', 'прокіл — не корінь: ' + c.join(' = ')); });
var two = Locus.any([Relation.read('y = x^2'), Relation.read('y = x+2')], 'y');
same(Locus.at(two, 9).xs.map(r3).join(' '), '-3 3 7', 'точки на обох'); same(Locus.at(two, 4).xs.map(r3).join(' '), '-2 2', 'спільна точка — раз');
same(Locus.counts(two).map(function (g) { return g.n + ': ' + g.sets.map(range).join(', '); }).join(' | '), '1: (−∞; 0) | 2: 0, 1, 4 | 3: (0; 1), (1; 4), (4; +∞)', 'скільки їх на кожній висоті');
same(Locus.at(Locus.any([Relation.read('y = √x'), Relation.read('y = 1/x')], 'y'), -1).xs.map(r3).join(' '), '-1', 'ОДЗ кожного — своє: √x забороняє x < 0 лише собі');
['y = (√x)^2', 'y = e^(ln x)', 'y = ln(x^2) - ln x', 'y = x·√x/√x'].forEach(function (s) { same(Locus.at(Locus.any([Relation.read(s)], 'y'), -2).xs.map(r3).join(' '), s.indexOf('ln(x') > 0 ? '0.135' : '', 'і після спрощення лишається: ' + s); }); same(Locus.at(Locus.any([Relation.read('y = |x|+|x-5|'), Relation.read('y = |x-1|+|x-2|+4')], 'y'), 5).spans.map(pt).join(' '), '(0; 5)', 'відрізок у відрізку');

console.log('• ОДЗ на площині');
function odz(rows, up) { var Z = Locus.odz(sys(rows, up), BOX); return r3(area(Z.area)) + ' ' + Z.lines.map(function (l) { return (l.dash ? 'пунктир ' : 'суцільна ') + pt(l.pts[0]) + '–' + pt(l.pts[l.pts.length - 1]); }).join(', '); }
same(odz(['y = ln x'], 'y'), '50 пунктир (0; -5)–(0; 5)', 'логарифм: заборонено все ліворуч від осі'); same(odz(['√(x-1) >= y'], 'y'), '60 суцільна (1; -5)–(1; 5)', 'корінь: межа входить'); same(odz(['y = x^2'], 'y'), '0 ', 'без обмежень — нічого');
same(odz(['y = √x + √(1-x)'], 'y'), '90 суцільна (0; -5)–(0; 5), суцільна (1; -5)–(1; 5)', 'два корені — смуга');
same(odz(['y = √x + √(x-2)'], 'y').replace(/^\S+ /, ''), 'суцільна (2; -5)–(2; 5)', 'межа — лише та, що справді відділяє дозволене'); same(odz(['y = 1/x'], 'y'), '0 пунктир (0; -5)–(0; 5)', 'викинута пряма'); same(odz(['√x + √(x-y) = 1'], 'y'), '62.5 суцільна (0; -5)–(0; 0), суцільна (0; 0)–(5; 5)', 'дві умови: кожна межа — доти, доки ділить');

console.log('• Вікно: розвʼязок видно цілим');
function win(rows, up) { var w = Locus.view(sys(rows, up)); return [w.xa, w.xb, w.ya, w.yb].join(' '); }
same(win(TASK, 'a'), '-2 5 -1.5 1.5', 'задача з параметром'); same(win(['x^2+y^2 = 25'], 'y'), '-7.5 7.5 -6 6', 'коло радіуса 5'); same(win(['x^2+y^2 <= 9'], 'y'), '-5 5 -4 4', 'круг — квадратні клітинки'); same(win(['y > x^2'], 'y'), '-5 5 -4 4', 'парабола без краю — звичайне вікно'); same(win(['x^2 - 2x = a'], 'a'), '-2 4 -2 4', 'парабола, що йде вгору'); same(win(['4x - x^2 = a'], 'a'), '-2 6 -4 6', 'парабола, що йде вниз'); same(win(['sin x = a'], 'a'), '-5 5 -1.5 1.5', 'нескінченна ліворуч і праворуч');

var t0 = Date.now(), K = 4; for (var i = 0; i < K; i++) Locus.solve(sys(TASK, 'a'), { xa: -2, xb: 5 + i / 100, ya: -2, yb: 2 }); var ms = (Date.now() - t0) / K;
t0 = Date.now(); for (i = 0; i < 2; i++) Locus.counts(sys(TASK, 'a')); var mc = (Date.now() - t0) / 2;
ok(ms < 120 && mc < 900, 'час: картинка ' + ms.toFixed(0) + ' мс, таблиця ' + mc.toFixed(0) + ' мс');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
