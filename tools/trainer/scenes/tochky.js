// Точка ↔ точка
// Слова: priama bik kola kolo vidrizky promin
// priama — відрізок, півколо і пряма; bik — сторона й діагональ; kola — два кола; kolo — коло без точки й пряма; vidrizky — два відрізки; promin — відрізок без O і промінь.
var C = S.colors, KIND = ARGS._ || 'priama', THIN = '#AEB6CC';
function mark(q, name, color, at) { S.point(q, { color: color, r: 6.5, label: '$' + name + '$', at: at }); }
function hole(q, name, at) { S.point(q, { color: C.violet, r: 5.5, open: true, label: name && '$' + name + '$', at: at }); }
function ray(a, b) { S.line(a, b, { color: C.red, width: 2 }); }
function turn(r, t) { return [r * Math.cos(t), r * Math.sin(t)]; }
var KINDS = {
  priama: { x: [-5, 5], y: [-3, 1], t: [-0.9, 0.9, 0.1, 0.6], say: 'P на відрізку ↔ Q на півколі ↔ R на прямій\nщо ближче $P$ до краю, то далі $R$', draw: function (t) {
    var depth = 2 * Math.sqrt(1 - t * t), P = [2 * t, 0], Q = [2 * t, -depth], R = [2 * t / Math.sqrt(1 - t * t), -2];
    S.line([-9, -2], [9, -2], { color: C.green, width: 3 }); S.line([-2, 0], [2, 0], { color: C.blue, width: 3 });
    S.polyline(S.circlePoints([0, 0], 2).filter(function (q) { return q[1] <= 1e-9; }).sort(function (a, b) { return a[0] - b[0]; }), { color: C.violet, width: 3 });
    S.line(P, Q, { color: C.red, width: 2, dashed: true }); ray([0, 0], R);
    hole([-2, 0], 'A', 'n'); hole([2, 0], 'B', 'n'); S.point([0, 0], { r: 4, label: t ? '$O$' : '', at: 'n' });
    mark(P, 'P', C.red, 'n'); if (t) mark(Q, 'Q', C.red, t > 0 ? 'e' : 'w'); mark(R, 'R', C.red, 's');
  } },
  bik: { x: [-0.8, 4.8], y: [-0.8, 4.8], t: [0, 4, 0.2, 2.6], say: 'X на стороні ↔ Y на діагоналі\nпряма через $X$ перпендикулярна до сторони', draw: function (t) {
    S.polyline([[0, 0], [0, 4], [4, 4], [4, 0], [0, 0]], { color: THIN, width: 2 });
    S.line([0, 0], [4, 0], { color: C.blue, width: 4 }); S.line([0, 0], [4, 4], { color: C.violet, width: 4 });
    ray([t, 0], [t, t]); mark([t, 0], 'X', C.red, 's'); mark([t, t], 'Y', C.red, 'nw');
  } },
  kola: { x: [-3.6, 3.6], y: [-3.6, 3.6], t: [0, 350, 10, 40], say: 'X на малому колі ↔ Y на великому\nобидві — на одному промені з центра', draw: function (t) {
    var a = t * Math.PI / 180;
    S.circle([0, 0], 1.5, { color: C.blue, width: 3 }); S.circle([0, 0], 3, { color: C.violet, width: 3 });
    ray([0, 0], turn(3, a)); S.point([0, 0], { r: 4 }); mark(turn(1.5, a), 'X', C.red, 'se'); mark(turn(3, a), 'Y', C.red, 'se');
  } },
  kolo: { x: [-5, 5], y: [-0.9, 4], t: [-4.6, 4.6, 0.2, 3], say: 'X на колі ↔ Y на прямій\nпромінь — з виколотої точки', draw: function (t) {
    var k = 12 / (t * t + 9), X = [t * k * 0.75, 3 - 3 * k * 0.75];
    S.line([-9, 0], [9, 0], { color: C.green, width: 3 }); S.circle([0, 1.5], 1.5, { color: C.violet, width: 3 });
    ray([0, 3], [t, 0]); hole([0, 3], 'O', 'n'); if (t) mark(X, 'X', C.red, t > 0 ? 'e' : 'w'); mark([t, 0], 'Y', C.red, 's');
  } },
  vidrizky: { x: [-4, 4], y: [-0.7, 4.8], t: [0, 1, 0.05, 0.7], say: 'X на AB ↔ Y на CD\nобидві — на одному промені з точки $O$', draw: function (t) {
    var X = [-1.5 + 3 * t, 2], Y = [-3 + 6 * t, 0];
    [[-3, 0], [3, 0]].forEach(function (q) { S.line([0, 4], q, { color: THIN, width: 1.6 }); });
    S.line([-1.5, 2], [1.5, 2], { color: C.blue, width: 4 }); S.line([-3, 0], [3, 0], { color: C.violet, width: 4 });
    ray([0, 4], Y); S.point([0, 4], { r: 4, label: '$O$', at: 'n' });
    S.label('$A$', [-1.5, 2], { at: 'w', gap: 9 }); S.label('$B$', [1.5, 2], { at: 'e', gap: 9 }); S.label('$C$', [-3, 0], { at: 'w', gap: 9 }); S.label('$D$', [3, 0], { at: 'e', gap: 9 });
    mark(X, 'X', C.red, 'nw'); mark(Y, 'Y', C.red, 's');
  } },
  promin: { x: [-0.6, 5.9], y: [-1.6, 1.6], t: [0.2, 1, 0.1, 0.5], draw: function (t) {
    S.line([-1, 0], [9, 0], { color: THIN, width: 2 }); S.line([0, 0], [1, 0], { color: C.blue, width: 5 }); S.line([1, 0], [9, 0], { color: C.green, width: 5 });
    S.point([5, 0], { r: 4 }); S.label('$B(5)$', [5, 0], { at: 's', gap: 10 }); S.point([1, 0], { r: 4 }); S.label('$A(1)$', [1, 0], { at: 's', gap: 10 }); hole([0, 0], 'O', 's');
    mark([1 / t, 0], 'N', C.red, 'n'); if (t < 1) mark([t, 0], 'M', C.red, 'n');
    S.caption('$M(' + S.num(t) + ')$ ↔ $N(' + S.num(1 / t) + ')$\nближче до $O$ — далі на промені');
  } }
};
var K = KINDS[KIND];
S.view2d({ x: K.x, y: K.y, fit: true });
S.param('t', { min: K.t[0], max: K.t[1], step: K.t[2], value: K.t[3], label: 'рухаємо точку', show: function () { return ''; } });
S.build(function (p) { K.draw(Math.round(p.t * 100) / 100); if (K.say) S.caption(K.say); });
