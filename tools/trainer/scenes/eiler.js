// Діаграми Ейлера
// «1 2 | 2 3» — елементи A і B; без них — самі круги, B можна рухати. o — дія: 0 ∩, 1 ∪, 2 A ∖ B, 3 B ∖ A.
var C = S.colors, ON = '#CDEFDC', OPS = ['A ∩ B', 'A ∪ B', 'A ∖ B', 'B ∖ A'], SAY = ['є і в $A$, і в $B$', 'є хоча б в одній', 'є в $A$, але не в $B$', 'є в $B$, але не в $A$'];
var L = ARGS._ && ARGS._.split('|').map(function (s) { return s.replace(/-/g, '−').split(/\s+/).filter(Boolean); });
function has(l) { return function (e) { return l.indexOf(e) >= 0; }; }
function hasNot(l) { return function (e) { return l.indexOf(e) < 0; }; }
function set(l) { return l.length ? '{' + l.join(', ') + '}' : '∅'; }
function ring(c) { return S.circlePoints([c.x, 0], c.r); }
/** Як стоять круги: 'A' — A всередині B, 'B' — навпаки, 'AB' — збіглись, '' — окремо, '×' — перекрились. */
function placeOf(a, b) {
  var d = Math.abs(a.x - b.x);
  if (!d && a.r === b.r) return 'AB';
  return d >= a.r + b.r ? '' : d <= a.r - b.r ? 'B' : d <= b.r - a.r ? 'A' : '×';
}
/** Круги, у яких вистачить місця елементам: спільне, лише A, лише B. */
function circlesFor(both, onlyA, onlyB) {
  var big = { x: 0, r: 3.1 }, small = { x: 1.2, r: 1.7 };
  if (!onlyA.length && !onlyB.length) return [big, big];
  if (!both.length) return [{ x: -2.4, r: 2.2 }, { x: 2.4, r: 2.2 }];
  return !onlyB.length ? [big, small] : !onlyA.length ? [small, big] : [{ x: -1.6, r: 2.8 }, { x: 1.6, r: 2.8 }];
}
function shade(o, a, b, place) {
  function disc(c, color) { S.polygon(ring(c), { color: color, edges: false }); }
  if (o === 0 && place) S.polygon(S.clip(ring(a), ring(b)), { color: ON, edges: false });
  if (o === 1 || o === 2) disc(a, ON);
  if (o === 1 || o === 3) disc(b, ON);
  if (o === 2) disc(b, '#FFFFFF');
  if (o === 3) disc(a, '#FFFFFF');
}
function outline(a, b, place) {
  S.circle([a.x, 0], a.r, { color: C.violet, width: 3 });
  if (place !== 'AB') S.circle([b.x, 0], b.r, { color: C.blue, width: 3 });
  S.label(place === 'AB' ? '$A = B$' : '$A$', [a.x - a.r * 0.72, a.r * 0.72], { dir: [-1, -1], size: 20, color: C.violet });
  if (place !== 'AB') S.label('$B$', [b.x + b.r * 0.72, b.r * 0.72], { dir: [1, -1], size: 20, color: C.blue });
}
/** Елементи стовпчиками довкола x. */
function put(l, x, on) {
  var cols = l.length > 3 ? 2 : 1, rows = Math.ceil(l.length / cols);
  l.forEach(function (e, i) {
    S.label('$' + e + '$', [x + (cols > 1 ? (i % 2 - 0.5) * 1.4 : 0), ((rows - 1) / 2 - Math.floor(i / cols)) * 1.15], { at: 'c', size: 19, color: on ? C.red : '#5B6380' });
  });
}
var REL = { A: ', $A ⊂ B$', B: ', $B ⊂ A$', AB: ', $A = B$' };
function tell(answer, place) { S.caption('$' + answer + '$\n$A = ' + set(L[0]) + '$, $B = ' + set(L[1]) + '$' + (REL[place] || '')); }
function elements(o) {
  var A = L[0], B = L[1], both = A.filter(has(B)), a = A.filter(hasNot(B)), b = B.filter(hasNot(A)), K = circlesFor(both, a, b), place = placeOf(K[0], K[1]);
  shade(o, K[0], K[1], place); outline(K[0], K[1], place);
  put(both, place === '×' ? 0 : K[place === 'A' ? 0 : 1].x, o < 2);
  put(a, place === 'B' ? -1.75 : place ? -3 : -2.4, o === 1 || o === 2);
  put(b, place === 'A' ? -1.75 : place ? 3 : 2.4, o === 1 || o === 3);
  tell(OPS[o] + ' = ' + set([both, a.concat(both, b), a, b][o]), place);
}
var WHERE = {
  '×': ['круги перекрились: спільне — «лінза»', 'спільне рахуємо один раз', 'від $A$ відкусили спільне', 'від $B$ відкусили спільне'],
  B: ['$B ⊂ A$, тож $A ∩ B = B$', '$B ⊂ A$, тож $A ∪ B = A$', '$B ⊂ A$: від $A$ лишилось кільце', '$B ⊂ A$, тож $B ∖ A = ∅$'],
  '': ['спільного немає: $A ∩ B = ∅$', 'спільного немає — беремо обидва круги', 'спільного немає, тож $A ∖ B = A$', 'спільного немає, тож $B ∖ A = B$']
};
S.view2d({ x: L ? [-5, 5] : [-3.8, 5.4], y: [-3.6, 3.6], fit: true });
S.param('o', { min: 0, max: 3, step: 1, value: ARGS.o || 0, label: 'дія', show: function (o) { return OPS[o]; } });
if (!L) S.param('d', { min: 0, max: 5, step: 0.5, value: 2.5, label: 'де $B$', show: S.num });
S.build(function (p) {
  if (L) { elements(p.o); return; }
  var a = { x: -1.2, r: 2.4 }, b = { x: p.d - 1.2, r: 1.5 }, place = placeOf(a, b);
  shade(p.o, a, b, place); outline(a, b, place);
  S.caption('$' + OPS[p.o] + '$ — те, що ' + SAY[p.o] + '\n' + WHERE[place][p.o]);
});
