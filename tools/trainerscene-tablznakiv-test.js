/* Сцена «Таблиця знаків»: корені, знаки множників і всього виразу, зафарбована відповідь.

   Запуск:  node tools/trainerscene-tablznakiv-test.js

   Знаки й проміжки пораховано руками. */
'use strict';
var X = require('./trainerscene.js'), show = X.show, ok = X.ok, refuse = X.refuse, p;
/** Степінь і знак порівняння на сторінці — «²» і «&gt;». */
function same(got, want, m) { X.same(typeof got === 'string' ? got.replace(/²/g, '^2').replace(/&gt;/g, '>').replace(/&lt;/g, '<') : got, want, m); }
var GREEN = new (X.H.page('S.build(function () {});').w.THREE.Color)('#17B26A').getHex();

/** Рядки таблиці згори вниз, зліва направо; напис у два рядки («не» / «існує») — одна клітинка. */
function table(p) {
  var rows = [];
  p.boxes().filter(function (b) { return /^(не|існує)$/.test(b[4]) === false; }).sort(function (a, b) { return a[1] + a[3] - b[1] - b[3]; }).forEach(function (b) {
    var y = (b[1] + b[3]) / 2, last = rows[rows.length - 1];
    if (last && Math.abs(last.y - y) < 6) last.b.push(b); else rows.push({ y: y, b: [b] });
  });
  return rows.map(function (r) { return r.b.sort(function (a, b) { return a[0] - b[0]; }).map(function (b) { return b[4]; }).join(' '); });
}
function signs(line, want) { p = show(line, 'Таблиця знаків'); same(table(p).slice(0, want.length).join(' | '), want.join(' | '), 'знаки'); return p; }
function answer(want) { same(p.caption().split('\n')[1], want, 'відповідь'); }

/** Точки на прямій зліва направо: «●» — зелена зафарбована, «○» — порожня. */
function dots(p) {
  return p.drawn(function (x) { return x.material.uniforms && x.material.uniforms.open; }).sort(function (a, b) { return a.position.x - b.position.x; })
    .map(function (x) { return x.material.uniforms.open.value ? '○' : x.material.uniforms.color.value.getHex() === GREEN ? '●' : '?'; }).join('');
}
/** Зелені відрізки: [ліво, право] у пікселях екрана. */
function green(p) {
  return p.drawn(function (x) { return x.geometry.attributes.a && x.material.uniforms.color.value.getHex() === GREEN; }).map(function (x) {
    var g = x.geometry.attributes;
    return [p.at([g.a.getX(0), 0])[0], p.at([g.b.getX(0), 0])[0]];
  }).sort(function (a, b) { return a[0] - b[0]; });
}
/** «←» — зелене тягнеться до лівого краю, «→» — до правого, «–» — між двома точками. */
function spans(p) { return green(p).map(function (s) { return (s[0] <= 0 ? '←' : '') + '–' + (s[1] >= 360 - 16 ? '→' : ''); }).join(' '); }
function axis(points, lines) { same(dots(p) + ' ' + spans(p), points + ' ' + lines, 'на прямій'); }

console.log('\n• Рядки підручника');
signs('@tablznakiv x^2(x+1)>0', ['x^2 + + + 0 +', 'x + 1 − 0 + + +', 'вираз − 0 + 0 +']);
answer('x ∈ (−1; 0) ∪ (0; +∞)'); axis('○○', '– –→'); same(p.caption().split('\n')[0], 'x^2(x + 1) > 0', 'умова');
signs('@tablznakiv |x|(x-1)>=0', ['|x| + 0 + + +', 'x − 1 − − − 0 +', 'вираз − 0 − 0 +']); answer('x ∈ {0} ∪ [1; +∞)'); axis('●●', '–→');
signs('@tablznakiv (x+2)(x-1)^2<=0', ['x + 2 − 0 + + +', '(x − 1)^2 + + + 0 +', 'вираз − 0 + 0 +']); answer('x ∈ (−∞; −2] ∪ {1}'); axis('●●', '←–');
signs('@tablznakiv x/|x-1|>=0', ['x − 0 + + +', '|x − 1| + + + 0 +']); answer('x ∈ [0; 1) ∪ (1; +∞)'); axis('●○', '– –→');
same(p.labels().match(/не( ·)? існує/g).length, 1, 'у нулі знаменника виразу немає');
signs('@tablznakiv (x-1)(x-3)<0', ['x − 1 − 0 + + +', 'x − 3 − − − 0 +', 'вираз + 0 − 0 +']); answer('x ∈ (1; 3)'); axis('○○', '–');
signs('@tablznakiv (a+3)(a-2)', ['a + 3 − 0 + + +', 'a − 2 − − − 0 +', 'вираз + 0 − 0 +']);
same(p.caption(), 'додатний: a ∈ (−∞; −3) ∪ (2; +∞)\nвідʼємний: a ∈ (−3; 2)', 'без знака порівняння — лише знаки'); same(green(p).length, 0, 'відповіді немає');

console.log('\n• Літера-параметр — повзунок');
p = signs('@tablznakiv (x-a)^2(x-2)>=0, a=1', ['(x − 1)^2 + 0 + + +', 'x − 2 − − − 0 +', 'вираз − 0 − 0 +']); answer('x ∈ {1} ∪ [2; +∞)'); same(p.sliders(), 'a', 'повзунок');
p.drag(0, 2); same(table(p).slice(0, 3).join(' | '), '(x − 2)^2 + 0 + | x − 2 − 0 + | вираз − 0 +', 'корені злились'); answer('x ∈ [2; +∞)'); axis('●', '–→');
p.drag(0, 3); answer('x ∈ [2; +∞)'); axis('●●', '– –→'); p.drag(0, 0); same(p.caption().split('\n')[0], 'x^2(x − 2) ≥ 0', 'a = 0'); answer('x ∈ {0} ∪ [2; +∞)');
p = show('@tablznakiv (x-a)(x-1)>0'); same(p.value(0), '2', 'значення не дали — беремо 2'); p.drag(0, 1); answer('x ∈ (−∞; 1) ∪ (1; +∞)');

console.log('\n• Не лише добуток');
signs('@tablznakiv x^2-4<=0', ['x^2 − 4 + 0 − 0 +']); answer('x ∈ [−2; 2]');
signs('@tablznakiv (x-1)^2>0', ['(x − 1)^2 + 0 +']); answer('x ∈ (−∞; 1) ∪ (1; +∞)');
signs('@tablznakiv x^2+1>0', ['x^2 + 1 +']); answer('x — будь-яке число'); axis('', '←–→');
signs('@tablznakiv x^2<0', ['x^2 + 0 +']); answer('розвʼязків немає'); same(green(p).length, 0, 'і зеленого немає');
signs('@tablznakiv x^2<=0', ['x^2 + 0 +']); answer('x = 0'); axis('●', '');
signs('@tablznakiv -2(x-1)>0', ['−2 − − −', 'x − 1 − 0 +', 'вираз + 0 −']); answer('x ∈ (−∞; 1)');
signs('@tablznakiv 5(x-1)>0', ['x − 1 − 0 +', 'вираз − 0 +']); answer('x ∈ (1; +∞)');
p = show('@tablznakiv 1/x+3/(x-5)>0'); answer('x ∈ (0; 1,25) ∪ (5; +∞)'); same(p.labels().match(/існує/g).length, 2, 'два полюси');
p = show('@tablznakiv sqrt(x+1)/x>0'); answer('x ∈ (0; +∞)'); same(p.labels().match(/існує/g).length >= 2, true, 'ліворуч від −1 виразу немає');
p = show('@tablznakiv sqrt(x+1)(x-2)<=0'); answer('x ∈ [−1; 2]');
p = show('@tablznakiv (x-1)/(x-2)>=1'); answer('x ∈ (2; +∞)');
p = show('@tablznakiv (x+1)(x-2)/((x-3)(x+4))<0'); answer('x ∈ (−4; −1) ∪ (2; 3)');
p = show('@tablznakiv x^2-2<0'); answer('x ∈ (−√(2); √(2))');
p = show('@tablznakiv (2x-1)(3x+2)>=0'); answer('x ∈ (−∞; −[2|3]] ∪ [[1|2]; +∞)');
p = show('@tablznakiv x-100>0'); answer('x ∈ (100; +∞)');
p = show('@tablznakiv x(x-1)=0'); answer('x ∈ {0; 1}'); p = show('@tablznakiv x!=0'); answer('x ∈ (−∞; 0) ∪ (0; +∞)');
show('@tablznakiv', 'Таблиця знаків');

console.log('\n• Повзунки від краю до краю — чисто в усіх вікнах');
function slide(line) {
  var bad = [];
  [[340, 300], [360, 420], [1000, 460]].forEach(function (z) {
    var q = X.H.page(X.T.sceneFor(line, X.lib).code, { w: z[0], h: z[1], page: true });
    q.sliders().split(' · ').forEach(function (n, i) {
      var r = q.range(i);
      for (var k = 0; k <= 8; k++) { q.drag(i, r[0] + (r[1] - r[0]) * k / 8); X.wrong(q, z).concat(q.gone().map(function (t) { return 'не влізло: ' + t; })).forEach(function (s) { bad.push(z.join('×') + ', ' + n + ' = ' + q.value(i) + ': ' + s); }); }
      q.drag(i, r[2]);
    });
  });
  ok(!bad.length, line + (bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''));
}
slide('@tablznakiv (x-a)^2(x-2)>=0, a=1'); slide('@tablznakiv (x-a)/(x-1)<=0, a=1/2'); slide('@tablznakiv (x-a)(x-b)>0, a=1, b=3');

console.log('\n• Чого не показуємо');
refuse('@tablznakiv (x-1', 'Зразок');
function fails(line, want) { var R = X.T.sceneFor(line, X.lib), e = R.code ? X.H.page(R.code, { w: 360, h: 420, page: true }).error() : ''; ok(e.indexOf(want) >= 0, line + ': ' + e); }
fails('@tablznakiv 1<x<3', 'дві'); fails('@tablznakiv sin(x)>0', 'забагато'); fails('@tablznakiv 5>3', 'літер');
X.done();
