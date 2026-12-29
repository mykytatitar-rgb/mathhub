/* Сцена «Де вираз має зміст»: область визначення на прямій і значення знаменників та підкореневих виразів.
   Запуск: node tools/trainerscene-odz-test.js */
'use strict';
var X = require('./trainerscene.js'), show = X.show, same = X.same, ok = X.ok, refuse = X.refuse, p;
var GREEN = '#0B8A4F', RED = '#C2343A';

/** Повзунок — на число v; немає такого серед зупинок — null. */
function go(p, v) {
  for (var i = p.range(0)[0]; i <= p.range(0)[1]; i++) { p.drag(0, i, 3); if (p.value(0) === v) { p.drag(0, i); return p; } }
  ok(false, 'на повзунку немає ' + v);
  return p;
}
function round(v) { return Math.round(v * 1000) / 1000; }
/** Кружечки меж (без рухомої точки, вона більша): «○0 ●3». */
function dots(p) {
  return p.drawn(function (x) { var U = x.material.uniforms; return U && U.open && U.r.value < 8; })
    .map(function (x) { return [round(x.position.x), x.material.uniforms.open.value ? '○' : '●']; })
    .sort(function (a, b) { return a[0] - b[0]; }).map(function (d) { return d[1] + d[0]; }).join(' ');
}
/** Чи зафарбовано зеленим над числом v. */
function green(p, v) {
  return p.drawn(function (x) { return !x.material.uniforms && '#' + x.material.color.getHexString().toUpperCase() === '#C9F0DA'; }).some(function (m) {
    m.geometry.computeBoundingBox();
    var b = m.geometry.boundingBox;
    return b.min.x < v && v < b.max.x && b.max.y - b.min.y < 0.1;
  });
}
function filled(p, list) { return list.map(function (v) { return green(p, v) ? '+' : '-'; }).join(''); }
function said(p) { return p.caption().split(', коли ')[1] || p.caption(); }

p = show('@odz 1/x + 3/(x-5)', 'Де вираз має зміст');
same(p.caption(), '[1|x] + [3|x − 5] має зміст, коли x ≠ 0, x ≠ 5', 'область — усе, крім двох точок');
same(dots(p), '○0 ○5', 'заборонені точки порожні');
same(filled(p, [-1, 1, 4, 6]), '++++', 'решту зафарбовано');
go(p, '5'); same(p.inked(RED), 'x = 5,x − 5 = 0 — дробу не існує', 'x = 5: другий знаменник — нуль');
same(p.inked(GREEN), 'знаменник x = 5', 'а перший — ні');
go(p, '2,5'); same(p.inked(GREEN), 'x = 2,5,знаменник x = 2,5,знаменник x − 5 = −2,5', 'посередині — обидва є');

p = show('@odz 7/(x^3-25x)');
same(said(p), 'x ≠ −5, x ≠ 0, x ≠ 5', 'x(x − 5)(x + 5) ≠ 0'); same(dots(p), '○-5 ○0 ○5', 'три точки');
go(p, '−5'); same(p.inked(RED), 'x = −5,x³ − 25x = 0 — дробу не існує', '−125 + 125 = 0');
go(p, '1'); same(p.inked(GREEN), 'x = 1,знаменник x³ − 25x = −24', '1 − 25 = −24');

p = show('@odz 1/(4-4/x)');
same(said(p), 'x ≠ 0, x ≠ 1', 'дріб у дробі — дві перевірки');
go(p, '0'); same(p.inked(RED), 'x = 0,x = 0 — дробу не існує,4 − [4|x] не існує', 'x = 0: внутрішнього дробу немає, тож і знаменника');
go(p, '1'); same(p.inked(RED), 'x = 1,4 − [4|x] = 0 — дробу не існує', 'x = 1: 4 − 4 = 0');

p = show('@odz 2/(|x|+x)');
same(said(p), 'x ∈ (0; +∞)', 'лише додатні'); same(dots(p), '○0', 'межа не входить');
same(filled(p, [-1, -0.2, 0.2, 2.3]), '--++', 'зафарбовано праворуч від 0, до краю');
go(p, '−1'); same(p.inked(RED), 'x = −1,|x| + x = 0 — дробу не існує', '1 − 1 = 0');

p = show('@odz 1/(x^2+4)');
same(p.caption(), '[1|x² + 4] має зміст при будь-якому x', 'заборон немає'); same(dots(p), '', 'і точок теж'); same(filled(p, [-4, 0, 4]), '+++', 'уся пряма');
go(p, '0'); same(p.inked(GREEN), 'x = 0,знаменник x² + 4 = 4', 'найменше значення — 4');

p = show('@odz sqrt(x+4)/x');
same(said(p), 'x ∈ [−4; 0) ∪ (0; +∞)', 'x ≥ −4 і x ≠ 0'); same(dots(p), '●-4 ○0', '−4 входить, 0 — ні'); same(filled(p, [-5, -3, 1]), '-++', 'лівіше від −4 порожньо');
go(p, '−5'); same(p.inked(RED), 'x = −5,x + 4 = −1 — кореня не існує', 'під коренем −1');
go(p, '0'); same(p.inked(RED), 'x = 0,x = 0 — дробу не існує', 'ділення на нуль'); same(p.inked(GREEN), 'під коренем x + 4 = 4', 'корінь є');

p = show('@odz sqrt(x)+sqrt(3-x)');
same(said(p), 'x ∈ [0; 3]', 'відрізок'); same(dots(p), '●0 ●3', 'обидва кінці входять'); same(filled(p, [-1, 1, 4]), '-+-', 'зафарбовано між ними');

p = show('@odz 1/(sqrt(x)-2)');
same(said(p), 'x ∈ [0; 4) ∪ (4; +∞)', 'x ≥ 0 і √x ≠ 2'); same(dots(p), '●0 ○4', '4 — порожня');
go(p, '−1'); same(p.inked(RED), 'x = −1,x = −1 — кореня не існує,√(x) − 2 не існує', 'кореня з −1 немає');

p = show('@odz 5/(a-3)'); same(p.caption(), '[5|a − 3] має зміст, коли a ≠ 3', 'інша літера'); same(p.slider(0), 'a', 'і на повзунку вона');
go(p, '3'); same(p.inked(RED), 'a = 3,a − 3 = 0 — дробу не існує', 'і в значеннях');
p = show('@odz sqrt(b)/(b^2-9)'); same(said(p), 'b ∈ [0; 3) ∪ (3; +∞)', '−3 і так заборонена коренем'); same(dots(p), '●0 ○3', 'тож межі дві');
p = show('@odz 1/(|y|-4)'); same(said(p), 'y ≠ −4, y ≠ 4', 'модуль');

console.log('\n• Крайні випадки');
p = show('@odz 1/(x^2-2)'); same(said(p), 'x ≠ −√(2), x ≠ √(2)', 'ірраціональні межі'); go(p, '√(2)'); same(p.inked(RED), 'x = √(2),x² − 2 = 0 — дробу не існує', 'і в них нуль точний');
p = show('@odz 1/(x^2-3x+1)'); same(dots(p), '○0.382 ○2.618', 'корені (3 ± √5)/2 справді викинуто');
p = show('@odz 1/(x-100)'); same(said(p), 'x ≠ 100', 'далека точка');
p = show('@odz 1/(3x-1)'); same(said(p), 'x ≠ [1|3]', 'дробова точка');
p = show('@odz 1/(|x-1/3|+x-1/3)'); same(said(p), 'x ∈ ([1|3]; +∞)', 'край цілого променя нулів'); same(dots(p), '○0.333', 'не входить');
p = show('@odz 1/sqrt(x-1)'); same(said(p), 'x ∈ (1; +∞)', 'корінь у знаменнику'); go(p, '1'); same(p.inked(RED), 'x = 1,√(x − 1) = 0 — дробу не існує', 'на межі — ділення на 0');
p = show('@odz sqrt(-1-x^2)'); same(p.caption(), '√(−1 − x²) не має змісту при жодному x', 'порожньо'); same(filled(p, [-4, 0, 4]), '---', 'нічого не зафарбовано');
p = show('@odz sqrt(-x^2)'); same(said(p), 'x = 0', 'одна точка'); same(dots(p), '●0', 'зафарбована');
p = show('@odz (x+1)/5'); same(p.caption(), '[x + 1|5] має зміст при будь-якому x', 'на число ділити можна');
show('@odz 1/x + 1/(x-1) + 1/(x-2) + 1/(x+3)');
show('@odz');
refuse('@odz 1/(x', 'Зразок');
[['1/(x+y)', 'рівно одна літера, а тут x, y'], ['1/5', 'рівно одна літера'], ['1/sin(x)', 'забагато']].forEach(function (t) {
  var P = X.H.page(X.T.sceneFor('@odz ' + t[0], X.lib).code, { w: 360, h: 420, page: true });
  ok(P.error().indexOf(t[1]) >= 0, t[0] + ' — пояснення: ' + P.error().replace(/\n/g, ' '));
});

console.log('\n• На телефоні кожен напис лишається');
['1/x + 3/(x-5)', '7/(x^3-25x)', '1/(4-4/x)', '2/(|x|+x)', '1/(x^2+4)', 'sqrt(x+4)/x', 'sqrt(x)+sqrt(3-x)', '1/(sqrt(x)-2)', '1/x + 1/(x-1) + 1/(x-2) + 1/(x+3)'].forEach(function (t) {
  var q = X.H.page(X.T.sceneFor('@odz ' + t, X.lib).code, { w: 340, h: 300, page: true }), lost = [];
  for (var i = q.range(0)[0]; i <= q.range(0)[1]; i++) { q.drag(0, i); lost = lost.concat(q.gone(), X.wrong(q, [340, 300])); }
  same(lost.join(), '', t);
});
X.done();
