/* Сцена «Корені й параметр»: площина (a; x), корені — лінії, заборонене — пунктир, вертикаль a = … їздить.

   Запуск: node tools/trainerscene-oax-test.js */
'use strict';
var X = require('./trainerscene.js'), same = X.same, ok = X.ok, refuse = X.refuse, p;
var NAME = 'Корені й параметр', AMBER = '#8A5A10', GREEN = '#0B8A4F';

/** Поставити повзунок точно на a = said; немає такої зупинки — false. */
function put(said) {
  var r = p.range(0), i;
  for (i = r[0]; i <= r[1]; i++) { p.drag(0, i, 0); if (p.value(0) === said) { p.drag(0, i); return true; } }
  return false;
}
/** a → підпис; порівнюємо кожен. */
function table(rows) {
  Object.keys(rows).forEach(function (a) {
    if (!put(a)) { ok(false, 'повзунок не стає на a = ' + a); return; }
    same(p.caption().split('\n')[0], 'Якщо a = ' + a.replace(/√(\d)/, '√($1)') + ', то ' + rows[a][0], 'a = ' + a);
    if (rows[a][1]) same(p.caption().split('\n')[1], rows[a][1], 'чому');
  });
}
/** Порожні червоні кружечки: «-3;4 0;-1». */
function holes() {
  return p.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r && x.material.uniforms.open.value; }).map(function (x) { return [x.position.x, x.position.y].map(function (v) { return Math.round(v * 1000) / 1000 + 0; }).join(';'); })
    .filter(function (s, i, all) { return all.indexOf(s) === i; }).sort().join(' ');
}
function special(want) { same(p.inked(AMBER).split(',').sort().join(), want.split(',').sort().join(), 'особливі a на осі'); }

console.log('\n• Приклад 3 теми 41');
p = X.show('@oax x=4; x=-a-1 | x=1-a; x=-1', NAME);
special('−5,−3,0'); same(holes(), '-3;4 0;-1', 'де корінь потрапив на заборону');
table({
  '−3': ['x = 2', 'x = 4 — заборонене значення'],
  '0': ['x = 4', 'x = −a − 1 = −1 — заборонене значення'],
  '−5': ['x = 4', 'корені збіглись'],
  '1': ['x = −2 або x = 4', 'особливі a: −5; −3; 0'],
  '−0,5': ['x = −0,5 або x = 4', '']
});

console.log('\n• Приклад 4: єдиний корінь');
p = X.show('@oax x=2a-2; x=a+1 | x=4; x=-1', NAME);
special('−2,0,5,3'); same(holes(), '-2;-1 0.5;-1 3;4', 'три заборонені точки');
table({
  '−2': ['x = −6', 'x = a + 1 = −1 — заборонене значення'],
  '0,5': ['x = 1,5', 'x = 2a − 2 = −1 — заборонене значення'],
  '3': ['коренів немає', 'корені збіглись: x = 4 — заборонене значення'],
  '0': ['x = −2 або x = 1', 'особливі a: −2; 0,5; 3']
});

console.log('\n• 41.15, 38.43, 40.19');
p = X.show('@oax x=1; x=7 | x=a', NAME);
special('1,7'); same(holes(), '1;1 7;7', 'кола на обох прямих');
table({ '1': ['x = 7', 'x = 1 — заборонене значення'], '7': ['x = 1', 'x = 7 — заборонене значення'], '4': ['x = 1 або x = 7', 'особливі a: 1; 7'] });
p = X.show('@oax x=-2a-1; x=-a', NAME);
special('−1'); same(holes(), '', 'заборон немає');
table({ '−1': ['x = 1', 'корені збіглись'], '0': ['x = −1 або x = 0', 'особливі a: −1'] });
function fraction() {
  special('−2');
  table({ '−2': ['коренів немає', 'x = [a + 3|a + 2] не існує'], '0': ['x = 1,5', 'особливі a: −2'], '−3': ['x = 0', ''] });
}
p = X.show('@oax x=(a+3)/(a+2);', NAME); fraction();
p = X.show('@oax (a+3)/(a+2)', NAME); fraction();
// «@oax x=(a+3)/(a+2)» спільний код віддає сцені як ARGS.x — сцена має розуміти й це
p = X.H.page('var ARGS = {"x":"(a+3)/(a+2)"};\n' + X.lib.oax.code, { w: 360, h: 420, page: true }); fraction();

console.log('\n• Крайні випадки');
p = X.show('@oax x=a; x=a-2 | x=a', NAME);
special(''); table({ '1': ['x = −1', 'x = a = 1 — заборонене значення'] });
p = X.show('@oax x=a^2 | x=2', NAME);
special('−√(2),√(2)'); table({ '√2': ['коренів немає', 'x = a² = 2 — заборонене значення'], '1': ['x = 1', ''] });
p = X.show('@oax x=2b-2; x=b+1 | x=4', NAME);
same(p.slider(0), 'b', 'параметр може зватись інакше'); ok(put('3') && p.caption().split('\n')[0] === 'Якщо b = 3, то коренів немає', 'і в підписі: ' + p.caption().split('\n')[0]);
p = X.show('@oax x=1-sqrt(a); x=1+sqrt(a)', NAME);
special('0'); table({ '0': ['x = 1', 'корені збіглись'], '1': ['x = 0 або x = 2', ''], '−1': ['коренів немає', ''] });
p = X.show('@oax x=1; x=7 | x=a, a=7', NAME); same(p.value(0), '7', 'a=7 у рядку — звідки починати');
p = X.show('@oax x=4; x=2a', NAME); p.drag(0, p.range(0)[1]); ok(!/збігл/.test(p.caption()), 'на краю повзунка — звичайні корені');
X.show('@oax', NAME);

console.log('\n• Поточні корені — у вікні, на кожній зупинці чисто');
['x=4; x=-a-1 | x=1-a; x=-1', 'x=2a-2; x=a+1 | x=4; x=-1', 'x=1; x=7 | x=a', 'x=-2a-1; x=-a', 'x=(a+3)/(a+2);'].forEach(function (s) {
  var z = [360, 420], q = X.H.page(X.T.sceneFor('@oax ' + s, X.lib).code, { w: z[0], h: z[1], page: true }), r = q.range(0), bad = [], n = 0;
  for (var i = r[0]; i <= r[1]; i++) {
    q.drag(0, i, 6); n++;
    var D = q.drawn(function (x) { return x.material.uniforms && x.material.uniforms.r && x.material.uniforms.color.value.getHexString() === '17b26a'; });
    var out = D.filter(function (d) { var c = q.at([d.position.x, d.position.y]); return c[0] < 2 || c[0] > 358 || c[1] < 45 || c[1] > 372; }), want = (q.caption().split('\n')[0].match(/x = /g) || []).length;
    if (out.length || D.length !== want || X.wrong(q, z).length) bad.push('a = ' + q.value(0) + ': ' + (out.length ? 'корінь за краєм ' : '') + X.wrong(q, z).join('; '));
  }
  ok(n > 12 && !bad.length, s + ' — ' + n + ' зупинок' + (bad.length ? ', негаразд ' + bad.length + ': ' + bad.slice(0, 5).join(' | ') : ''));
});

console.log('\n• Чого не показуємо');
refuse('@oax x=(a | x=1', 'Зразок');
var S = X.T.sceneFor('@oax x=a+b; x=1', X.lib), q = X.H.page(S.code, { w: 360, h: 420, page: true });
ok(/одна літера/.test(q.error()), 'два параметри: ' + q.error());
X.done();
