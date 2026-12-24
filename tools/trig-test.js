/* Тригонометричне коло з графіком (share/engine/trig.js): кути й значення словами, розкладка, за що взяли, куди повели, малюнок.

   Запуск:  node tools/trig-test.js

   Числа — пораховані руками. Малюнок дивимось так, як його бачить людина: де лінії, де написи й чи не лежать вони одне на одному. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ctx = { Math: Math, Map: Map }; ctx.window = ctx;
['frac', 'trig'].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../share/engine/' + f + '.js'), 'utf8'), ctx, { filename: f + '.js' }); });
var Trig = ctx.Trig, Frac = ctx.Frac, PI = Math.PI, fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(got, want, m) { ok(got === want, m + ' → ' + got + (got === want ? '' : '   (має бути ' + want + ')')); }
function near(got, want, m, eps) { ok(Math.abs(got - want) < (eps || 0.01), m + ' → ' + got + (Math.abs(got - want) < (eps || 0.01) ? '' : '   (має бути ' + want + ')')); }

/** Обʼєкт дошки: кут у градусах, решта полів — як типово. */
function put(deg, o) {
  return Object.assign({ id: 'u1', t: 'u', a: [0, 0, 1000, 380], c: '#7A5AF8', w: 3, th: deg * PI / 180, fn: ['sin'], gr: 1, ang: 'rad', val: 1, full: 0 }, o);
}

/* ---------- Полотно, що памʼятає намальоване ---------- */

/** Скільки місця займе напис s, поставлений серединою на x і рядком на y. */
function box(c, s, x, y) {
  var b = Frac.size(c, s);
  return { x1: x - b.w / 2, x2: x + b.w / 2, y1: y - b.up, y2: y + b.down, x: x, y: y + (b.down - b.up) / 2 };
}

/** Намалювати: { lines: [{ p — точки, c, w, dash, round — кінці й злами круглі }], dots, ring — коло, said — написи [{ s, c, px, x1… }] }. */
function look(it, scale) {
  var st = { font: '10px x', textAlign: 'left', textBaseline: 'alphabetic', lineWidth: 1, strokeStyle: '', fillStyle: '' }, dash = false, stack = [], subs = [], arc = null;
  var out = { lines: [], dots: [], rings: [], said: [] }, words = false, real = Frac.put;
  var c = {
    save: function () { stack.push([Object.assign({}, st), dash]); },
    restore: function () { var s = stack.pop(); Object.assign(st, s[0]); dash = s[1]; },
    setLineDash: function (a) { dash = a.length > 0; },
    beginPath: function () { subs = []; arc = null; },
    moveTo: function (x, y) { subs.push([[x, y]]); },
    lineTo: function (x, y) { subs[subs.length - 1].push([x, y]); },
    arc: function (x, y, r, from, to) { if (Math.abs(to - from - 2 * PI) > 1e-9) throw new Error('стара копія уроку знає лише ціле коло'); arc = { x: x, y: y, r: r }; },
    stroke: function () {
      if (words) return;
      if (arc) out.rings.push(Object.assign({ c: st.strokeStyle, w: st.lineWidth }, arc));
      subs.forEach(function (p) { out.lines.push({ p: p, c: st.strokeStyle, w: st.lineWidth, dash: dash, round: c.lineCap === 'round' && c.lineJoin === 'round' }); });
    },
    fill: function () { out.dots.push(Object.assign({ c: st.fillStyle }, arc)); },
    // як у Manrope: цифра — 0,6 кегля, кома й пропуск — удвічі вужчі
    measureText: function (s) { return { width: String(s).split('').reduce(function (w, ch) { return w + (/[ ,°=]/.test(ch) ? 0.3 : 0.6); }, 0) * parseFloat(/([\d.]+)px/.exec(st.font)[1]) }; },
    fillText: function () {}, strokeText: function () {}
  };
  Object.keys(st).forEach(function (k) { Object.defineProperty(c, k, { get: function () { return st[k]; }, set: function (v) { st[k] = v; } }); });
  Frac.put = function (to, s, x, y, o) {
    if (st.textAlign !== 'center' || st.textBaseline !== 'alphabetic' || dash) throw new Error('напис не від середини чи пунктиром: ' + s);
    out.said.push(Object.assign({ s: s, c: st.fillStyle, px: parseFloat(/([\d.]+)px/.exec(st.font)[1]), halo: !!(o && o.halo) }, box(to, s, x, y)));
    words = true; real.call(Frac, to, s, x, y, o); words = false;                   // риска дробу — частина напису, а не лінія малюнка
  };
  try { Trig.draw(c, it, scale || 1); } finally { Frac.put = real; }
  if (stack.length) throw new Error('save без restore');
  out.ring = out.rings.sort(function (a, b) { return b.r - a.r; })[0];
  return out;
}

var SIN = '#1358F5', COS = '#E5484D', TG = '#17B26A', CTG = '#F79009', TURN = '#7A5AF8', FNC = { sin: SIN, cos: COS, tg: TG, ctg: CTG };
function len(p) { return p.slice(1).reduce(function (s, q, i) { return s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); }, 0); }
/** Жирні лінії кольору c: крива графіка — багато точок, відрізок у колі — дві. */
function solid(d, c) { return d.lines.filter(function (l) { return l.c === c && !l.dash && l.w > 2.5; }); }
function curves(d, c) { return solid(d, c).filter(function (l) { return l.p.length > 2; }); }
function segment(d, c) { return solid(d, c).filter(function (l) { return l.p.length === 2; })[0]; }
function said(d, c) { return d.said.filter(function (t) { return t.c === c; }).map(function (t) { return t.s; }); }
function has(d, s, c) { return d.said.some(function (t) { return t.s === s && (!c || t.c === c); }); }
/** У радіусах від центра кола: праворуч і вгору — додатне. */
function rel(d, q) { return [(q[0] - d.ring.x) / d.ring.r, (d.ring.y - q[1]) / d.ring.r]; }
function show(q) { return q.map(function (v) { return (Math.round(v * 1000) / 1000 || 0); }).join('; '); }

console.log('• Кут словами');
[[0, '0'], [30, 'π/6'], [45, 'π/4'], [90, 'π/2'], [120, '2π/3'], [-135, '−3π/4'], [180, 'π'], [-180, '−π'], [270, '3π/2'], [360, '2π'], [390, '13π/6'], [75, '5π/12'], [-15, '−π/12'], [900, '5π'], [-420, '−7π/3']]
  .forEach(function (x) { same(Trig.angle(x[0] * PI / 180, 'rad'), x[1], x[0] + '°'); });
same(Trig.angle(0.64, 'rad'), '≈ 0,64', 'не кратний — наближено'); same(Trig.angle(-0.6, 'rad'), '≈ −0,6', 'мінус — справжній, зайвих нулів немає');
same([30, -135, 390, 0].map(function (d) { return Trig.angle(d * PI / 180, 'deg'); }).join(' '), '30° −135° 390° 0°', 'у градусах');
same(Trig.angle(0.64, 'deg'), '≈ 36,67°', '0,64 · 180/π = 36,669');
same(Trig.angle(0.5236, 'rad'), 'π/6', 'округлене до чотирьох знаків π/6 — теж π/6');

console.log('• Значення: табличні — точно, решта — два знаки');
var VALUES = { sin: '0 1/2 √2/2 √3/2 1 √3/2 √2/2 1/2 0 −1/2 −1', cos: '1 √3/2 √2/2 1/2 0 −1/2 −√2/2 −√3/2 −1 −√3/2 0',
  tg: '0 √3/3 1 √3 — −√3 −1 −√3/3 0 √3/3 —', ctg: '— √3 1 √3/3 0 −√3/3 −1 −√3 — √3 0' };
Object.keys(VALUES).forEach(function (f) {
  same([0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 270].map(function (d) { return Trig.value(f, d * PI / 180).replace('не існує', '—'); }).join(' '), VALUES[f], f);
});
same([Trig.value('cos', 13 * PI / 6), Trig.value('sin', -3 * PI / 4), Trig.value('tg', -PI / 2), Trig.value('ctg', -2 * PI)].join(' '), '√3/2 −√2/2 не існує не існує', 'за межами одного оберту');
same([Trig.value('sin', PI / 12), Trig.value('sin', 1), Trig.value('tg', 1.5), Trig.value('cos', 2)].join(' '), '≈ 0,26 ≈ 0,84 ≈ 14,1 ≈ −0,42', 'не табличні');
same(Trig.value('sin', PI / 6 + 0.002), '≈ 0,5', 'синус 30,1° — ще не 1/2');
same([Trig.value('sin', 0.001), Trig.value('cos', PI / 2 + 0.003)].join(' '), '≈ 0 ≈ 0', 'мінуса перед нулем немає');

console.log('• Вікно графіка їде за точкою');
same([0, 90, 360, 390, 1080, -45, -540].map(function (d) { return Math.round(Trig.windowOf(d * PI / 180) * 180 / PI); }).join(' '), '0 0 0 30 720 -45 -540', 'від 0 до 2π, далі — зсув');

console.log('• Точка на колі: кут розгортається');
var it = put(0), L = Trig.layout(it);
/** Повести точку кола послідовно через кути (у градусах); → кут обʼєкта після кожного кроку. */
function lead(from, list, o) {
  it = put(from, o); L = Trig.layout(it);
  return list.map(function (d) {
    it.th = Trig.drag(it, 'circle', L.cx + 1.3 * L.R * Math.cos(d * PI / 180), L.cy - 1.3 * L.R * Math.sin(d * PI / 180), { px: 1, free: true });
    return Math.round(it.th * 180 / PI);
  }).join(' ');
}
same(lead(350, [355, 2, 10, 350, 340]), '355 362 370 350 340', 'через 0 — без стрибка, і назад так само');
same(lead(10, [350, 300, 200, 100, 0, -20]), '-10 -60 -160 -260 -360 -380', 'за годинником — відʼємні');
same(lead(0, [90, 180, 270, 0, 90, 180, 270, 0, 30]), '90 180 270 360 450 540 630 720 750', 'два оберти порахувалися');
same(Trig.drag(put(45), 'circle', L.cx, L.cy, { px: 1, free: true }) * 180 / PI, 45, 'рівно в центрі напряму немає — кут той самий');

/** Точка на from°, а торкнулись кола в g°. */
function tap(from, g, o) {
  var t = g * PI / 180;
  return Math.round(Trig.drag(put(from), 'circle', L.cx + L.R * Math.cos(t), L.cy - L.R * Math.sin(t), Object.assign({ px: 1, first: true }, o)) * 1800 / PI) / 10;
}
same([tap(270, 85), tap(-60, 75), tap(780, 200), tap(-400, 270)].join(), '85,75,200,270', 'торкнулись деінде — кут такий, як там підписано: від 0 до 2π');
same([tap(200, 359.9), tap(200, 0.1), tap(1890, 0), tap(200, 359.9, { free: true })].join(), '0,0,0,359.9', 'біля (1; 0) — нуль, а не повний оберт, хоч скільки їх уже було');
same([tap(350, 10), tap(5, 350), tap(-200, 155), tap(425, 65)].join(), '370,-10,-205,425', 'узяли поруч — кут іде далі, оберти лишаються');

console.log('• Прилипання до кратних π/12');
/** Повести точку кола радіуса R на кут deg + зсув по дузі в пікселях. */
function stick(deg, arc, o, size) {
  var u = put(0, { a: size || [0, 0, 1000, 380] }), K = Trig.layout(u), t = deg * PI / 180 + arc / K.R;
  var th = Trig.drag(u, 'circle', K.cx + K.R * Math.cos(t), K.cy - K.R * Math.sin(t), o);
  return Math.abs(th - deg * PI / 180) < 1e-9 ? 'прилип' : Math.abs(th - t) < 1e-9 ? 'вільно' : 'не туди: ' + th;
}
same([stick(30, 5, { px: 1 }), stick(30, -5, { px: 1 }), stick(15, 5, { px: 1 }), stick(90, 5, { px: 1 })].join(), 'прилип,прилип,прилип,прилип', 'за 5 px');
same([stick(30, 7, { px: 1 }), stick(90, -7, { px: 1 })].join(), 'вільно,вільно', 'за 7 px — уже ні');
same(stick(30, 5, { px: 1, free: true }), 'вільно', 'з Alt — без прилипання');
same([stick(30, 9, { px: 2 }), stick(30, 5, { px: 0.5 })].join(), 'прилип,вільно', 'пікселі — екранні: дошку віддалили чи наблизили');
var small = [0, 0, 300, 120];
ok(Trig.layout(put(0, { a: small })).R < 32, 'на маленькому колі між сусідніми кутами 8 px');
same([stick(30, 2, { px: 1 }, small), stick(30, 3.5, { px: 1 }, small)].join(), 'прилип,вільно', 'і все одно можна стати між ними');

console.log('• За що взяли');
it = put(90, { fn: ['sin', 'cos'] }); L = Trig.layout(it);
function grab(x, y, reach, o) { return Trig.grab(Object.assign({}, it, o), x, y, reach || 18) || '—'; }
same([grab(L.cx + L.R - 17, L.cy), grab(L.cx, L.cy + L.R + 17), grab(L.cx + L.R - 19, L.cy), grab(L.cx, L.cy)].join(), 'circle,circle,—,—', 'коло — за 17 px, і будь-де, а не лише сама точка; далі — ні');
same([grab(L.cx + L.R - 25, L.cy, 28), grab(L.cx + L.R + 27, L.cy, 28)].join(), 'circle,circle', 'пальцем — щедріше');
var gx = L.sx(PI / 2);
same([grab(gx, L.cy - L.R), grab(gx + 17, L.cy - L.R / 2), grab(gx - 17, L.cy), grab(gx, L.cy + 17)].join(), 'graph,graph,graph,graph', 'точка графіка й вертикаль під нею');
same([grab(gx + 19, L.cy - L.R / 2), grab(gx, L.cy + 19), grab(gx, L.cy - L.R - 19)].join(), '—,—,—', 'поруч — уже весь малюнок');
same([grab(gx, L.cy - L.R / 2, 18, { gr: 0 }), grab(gx, L.cy - 1.2 * L.R, 18, { fn: ['tg'], th: PI / 2 })].join(), '—,—', 'графіка чи значення немає — нема за що братись');
it = put(150, { fn: ['cos'] }); L = Trig.layout(it);
same([grab(L.sx(it.th), L.cy + 0.8 * L.R), grab(L.sx(it.th), L.cy - 0.5 * L.R)].join(), 'graph,—', 'косинус 150° відʼємний — вертикаль під віссю');

console.log('• Точка на графіку');
function along(from, dx) {
  var u = put(from), K = Trig.layout(u), o = { px: 1, free: true, t0: K.t0 };
  return dx.map(function (d) { u.th = Trig.drag(u, 'graph', K.sx(from * PI / 180) + d, K.cy - 50, o); return Math.round((u.th - from * PI / 180) * K.R); }).join(' ');
}
same(along(90, [10, 40, 40, -100]), '10 40 40 -100', 'піксель у піксель; те саме місце — той самий кут');
same(along(350, [30, 60, 60, 0]), '30 60 60 0', 'за край графіка — далі 2π, теж рівномірно, хоч вікно поїхало');
same(along(10, [-60, -60]), '-60 -60', 'ліворуч від нуля');
same(along(800, [-20, -20, 5]), '-20 -20 5', 'і коли вікно вже зсунуте');
it = put(400, { a: [0, 0, 300, 114] }); L = Trig.layout(it);
near(Trig.drag(it, 'graph', L.sx(it.th) + L.R, L.cy, { px: 1, free: true, first: true, t0: L.t0 }), it.th + 1, 'малий графік узяли пальцем збоку від точки — обертів не забирає');
it = put(0); L = Trig.layout(it);
near(Trig.drag(it, 'graph', L.sx(PI / 3) + 4, L.cy, { px: 1, t0: 0 }), PI / 3, 'і тут прилипає до π/3', 1e-9);
ok(Math.abs(Trig.drag(put(0), 'graph', 1e9, 0, { px: 1, t0: 0 })) < 1000, 'кудись у нескінченність не відведе');

console.log('• Крок стрілками');
same([[30, 1], [30, -1], [0, -1], [345, 1], [40, 1], [40, -1], [-7, 1]].map(function (x) { return Math.round(Trig.step(x[0] * PI / 180, x[1]) * 180 / PI); }).join(' '), '45 15 -15 360 45 30 0', 'на π/12, а з проміжного кута — до найближчого');
var walk = 0, stops = [];
[1, -1].forEach(function (way) { for (var i = 0; i < 48; i++) { walk = Trig.step(walk, way); stops.push(Math.round(walk * 180 / PI)); } });
ok(stops.every(function (v, i) { return v === 15 * (i < 48 ? i + 1 : 95 - i); }), 'два оберти туди й назад — кожен крок рівно на 15°');
same(Math.round(Trig.step(0.5236, -1) * 180 / PI), 15, 'округлене π/6 — теж π/6: назад — одразу 15°');

console.log('• Розкладка: один масштаб, одна висота');
var d = look(put(120)), R = d.ring.r, axis = segment(d, TURN);
near((axis.p[1][0] - axis.p[0][0]) / R, 2 * PI / 3, 'відрізок на осі графіка — 2π/3 радіуса');
near(axis.p[0][1], d.ring.y, 'на висоті центра кола', 1e-6);
var bow = curves(d, TURN).filter(function (l) { return Math.abs(Math.hypot(l.p[0][0] - d.ring.x, l.p[0][1] - d.ring.y) - R) < 0.01; })[0];
near(len(bow.p) / R, 2 * PI / 3, 'і дуга по колу — така сама завдовжки');
same([show(rel(d, bow.p[0])), show(rel(d, bow.p[bow.p.length - 1]))].join(' … '), '1; 0 … -0.5; 0.866', 'від (1; 0) до точки');
near(R, 380 / 2.7 < 1000 / 10.05 ? 0 : 1000 / 10.03, 'радіус — скільки дозволяє ширина', 1.5);
ok(d.said.every(function (t) { return t.halo; }), 'написи — зі світлою обводкою');
ok(d.lines.every(function (l) { return l.round; }), 'кінці й злами ліній — круглі');

console.log('• Кегль');
/** Який на екрані завбільшки підпис кута. */
function size(o, scale) { return Math.round(look(o, scale).said.filter(function (t) { return t.c === TURN; })[0].px * (scale || 1) * 10) / 10; }
same([size(put(100)), size(put(100, { a: [0, 0, 800, 304] }))].join(), '15,15', '15 px, і коли рамка на пʼяту частину менша');
same([size(put(100), 2), size(put(100), 0.8)].join(), '29.9,15', 'дошку наблизили — ростуть разом із малюнком, трохи віддалили — не дрібнішають');
same([size(put(100), 0.5), size(put(100, { a: [0, 0, 300, 114] }))].join(), '10,10', 'далеко чи рамка крихітна — у міру кола');

console.log('• Крива малюється слідом за точкою');
var sine = curves(d, SIN), zero = axis.p[0][0];
same(sine.length, 1, 'одна крива');
near(sine[0].p[0][0], zero, 'від нуля', 1e-6); near((sine[0].p[sine[0].p.length - 1][0] - zero) / R, 2 * PI / 3, 'до точки');
ok(sine[0].p.every(function (q) { return Math.abs((d.ring.y - q[1]) / R - Math.sin((q[0] - zero) / R)) < 1e-6; }), 'це синус');
ok(len(sine[0].p) / R > 2.45 && sine[0].p.length > 20, 'гладка');
ok(!d.lines.some(function (l) { return !l.dash && l.p.length > 3 && l.c !== TURN && l.c !== SIN && Math.max.apply(null, l.p.map(function (q) { return q[0]; })) > zero + 5; }), 'далі за точкою — нічого');
var pale = look(put(120, { full: 1 })).lines.filter(function (l) { return l.p.length > 40 && l.c !== SIN && l.c !== TURN; })[0];
near((pale.p[pale.p.length - 1][0] - pale.p[0][0]) / R, 2 * PI, '«Увесь графік» — блідо до 2π');
ok(/^#[0-9a-f]{6}$/i.test(pale.c) && !pale.dash, 'суцільно й кольором, а не прозорістю: ' + pale.c);
var back = curves(look(put(-60)), SIN)[0], far = look(put(450));
near((back.p[back.p.length - 1][0] - back.p[0][0]) / R, PI / 3, 'відʼємний кут: крива від −π/3 до нуля');
near(back.p[0][1] - look(put(-60)).ring.y, R * 0.8660, 'ліворуч — значення −√3/2');
near((curves(far, SIN)[0].p.slice(-1)[0][0] - curves(far, SIN)[0].p[0][0]) / R, 2 * PI, 'понад 2π — видно останній оберт');
same(curves(look(put(0)), SIN).length, 0, 'з нуля нічого ще не пройдено');

console.log('• Зв’язок кола з графіком — пунктиром на одній висоті');
/** Пунктири кольору c: перелік «звідки → куди» в радіусах від центра кола, а по осі графіка — у радіанах. */
function links(o, c) {
  var p = look(o), g = Trig.layout(o);
  function at(q) { return q[0] < g.sx(g.t0) - 1 ? '(' + show(rel(p, q)) + ')' : 't=' + show([(q[0] - g.sx(0)) / g.R]) + ' на ' + show([rel(p, q)[1]]); }
  return p.lines.filter(function (l) { return l.dash && l.c === c; }).map(function (l) { return at(l.p[0]) + ' → ' + at(l.p[l.p.length - 1]); }).join(', ');
}
same(links(put(120), SIN), '(-0.5; 0.866) → t=2.094 на 0.866', 'синус: від точки кола — просто до графіка');
same(links(put(120, { fn: ['cos'] }), COS), '(-0.5; 0) → (0; -0.5), (0; -0.5) → t=2.094 на -0.5', 'косинус: чверть дуги з осі x на вісь y, далі горизонтально');
same(links(put(60, { fn: ['tg'] }), TG), '(1; 1.732) → t=1.047 на 1.732', 'тангенс: від лінії тангенсів');
same(links(put(120, { fn: ['ctg'] }), CTG), '(-0.577; 1) → (-0.577; 0), (-0.577; 0) → (0; -0.577), (0; -0.577) → t=2.094 на -0.577', 'котангенс: з лінії котангенсів на вісь x, чверть дуги — і до графіка');
var quarter = look(put(60, { fn: ['cos'] })), q4 = quarter.lines.filter(function (l) { return l.dash && l.c === COS; })[0];
ok(q4.p.every(function (q) { var r = rel(quarter, q); return Math.abs(Math.hypot(r[0], r[1]) - 0.5) < 1e-6 && r[0] > -1e-9 && r[1] > -1e-9; }), 'чверть дуги — навколо центра, радіуса cos t');

console.log('• Відрізки значень');
function seg(o, c) { var p = look(o), s = segment(p, c); return s ? s.p.map(function (q) { return '(' + show(rel(p, q)) + ')'; }).join(' – ') : 'немає'; }
same(seg(put(120), SIN), '(-0.5; 0) – (-0.5; 0.866)', 'sin — від осі x до точки');
same(seg(put(120, { fn: ['cos'] }), COS), '(0; 0) – (-0.5; 0)', 'cos — уздовж осі x');
same(seg(put(120, { fn: ['tg'] }), TG), '(1; 0) – (1; -1.732)', 'tg — на лінії x = 1');
same(seg(put(120, { fn: ['ctg'] }), CTG), '(0; 1) – (-0.577; 1)', 'ctg — на лінії y = 1');
var all = ['sin', 'cos', 'tg', 'ctg'], many = look(put(30, { fn: all }));
same([SIN, COS, TG, CTG].map(function (c) { return said(many, c).filter(function (s) { return !/y/.test(s); }).join('+'); }).join(' '), '1/2 √3/2 √3/3 √3', 'біля кожного — його значення, його кольору');
same(many.said.filter(function (t) { return /^y =/.test(t.s) && t.y2 < many.ring.y - 2 * many.ring.r; }).sort(function (a, b) { return a.x - b.x; }).map(function (t) { return t.s + ' ' + (FNC[t.s.split(' ')[2]] === t.c); }).join(' | '),
  'y = sin t true | y = cos t true | y = tg t true | y = ctg t true', 'назви кривих — рядком угорі, у тому ж порядку, що й кнопки, кожна свого кольору');
/** Продовження променя — пунктиром кольору кута; вертикаль на графіку сюди не входить. */
function beyond(o) {
  var p = look(o);
  return p.lines.filter(function (l) { return l.dash && l.c === TURN && l.p[0][0] < p.ring.x + 2.4 * p.ring.r + 1; }).map(function (l) { return '(' + show(rel(p, l.p[0])) + ') → (' + show(rel(p, l.p[l.p.length - 1])) + ')'; }).join(', ');
}
same(beyond(put(120, { fn: ['tg'] })), '(1; -1.732) → (0; 0)', 'промінь продовжено до лінії тангенсів — у другий бік');
same(beyond(put(60, { fn: ['tg', 'ctg'] })), '(0.5; 0.866) → (1; 1.732)', 'праворуч — далі за точку; лінія котангенсів ближче');
same(beyond(put(150, { fn: ['ctg'] })), '(-0.866; 0.5) → (-1.732; 1)', 'до лінії котангенсів');
same(beyond(put(50)), '', 'без них — лише сам промінь');

console.log('• Тангенс і котангенс: розриви');
[['tg', TG, 90], ['tg', TG, -90], ['tg', TG, 270], ['ctg', CTG, 0], ['ctg', CTG, 180]].forEach(function (x) {
  var p = look(put(x[2], { fn: [x[0]] }));
  ok(has(p, 'не існує', x[1]) && !segment(p, x[1]), x[0] + ' ' + x[2] + '° — «не існує», відрізка немає');
});
ok(!has(look(put(80, { fn: ['tg'] })), 'не існує'), 'tg 80° існує');
var par = look(put(90, { fn: ['tg'] })), up = par.lines.filter(function (l) { return l.c === TURN && l.dash && l.p.length === 2; })[0];
ok(up && Math.abs(up.p[0][0] - up.p[1][0]) < 0.01 && Math.abs(up.p[1][1] - up.p[0][1]) > 1.9 * par.ring.r, 'промінь — паралельно лінії тангенсів, на всю висоту');
[['tg', TG, 5 * PI / 2, 3], ['ctg', CTG, 5 * PI / 2, 3]].forEach(function (x) {
  var o = put(360, { fn: [x[0]], full: 1 }), p = look(o), g = Trig.layout(o), C = curves(p, x[1]);
  same(C.length, x[3] - (x[0] === 'ctg' ? 1 : 0), x[0] + ': гілки окремо');
  ok(C.every(function (l) { return l.p.every(function (q, i) { return !i || Math.abs(q[0] - l.p[i - 1][0]) < 0.2 * g.R; }); }), 'розрив не перекреслено');
  ok(C.every(function (l) { return l.p.every(function (q) { return Math.abs(q[1] - g.cy) <= 2.4 * g.R + 1e-6; }); }), 'і за край не виходить');
  ok(C.some(function (l) { return l.p.some(function (q) { return Math.abs(q[1] - g.cy) > 2.2 * g.R; }); }), 'але доходить до нього');
});
ok(Trig.layout(put(0, { fn: ['tg'] })).R < Trig.layout(put(0)).R, 'з тангенсом потрібно вище — радіус менший, рамка та сама');
same(seg(put(80, { fn: ['tg'] }), TG).replace(/[\d.]+\)$/, '…'), '(1; 0) – (1; …', 'tg 80° = 5,67 не влазить — відрізок до краю');
ok(!links(put(80, { fn: ['tg'] }), TG), 'і до графіка вести нічого');
function tips(o, c) { var p = look(o), s = segment(p, c); return p.lines.filter(function (l) { return l.c === c && l.p.length === 3 && Math.hypot(l.p[1][0] - s.p[1][0], l.p[1][1] - s.p[1][1]) < 0.01; }).length; }
same([tips(put(80, { fn: ['tg'] }), TG), tips(put(60, { fn: ['tg'] }), TG)].join(), '1,0', 'на краю — стрілка: далі ще є; влазить — без неї');

console.log('• Дуга кута');
function angleArc(o) {
  var p = look(o), l = p.lines.filter(function (x) { return x.c === TURN && !x.dash && x.p.length > 2 && Math.hypot(x.p[0][0] - p.ring.x, x.p[0][1] - p.ring.y) < 0.5 * p.ring.r; })[0];
  if (!l) return null;
  var a = l.p.map(function (q) { return Math.atan2(p.ring.y - q[1], q[0] - p.ring.x); });
  return { turned: a.slice(1).reduce(function (s, v, i) { var x = v - a[i]; return s + x - 2 * PI * Math.round(x / 2 / PI); }, 0) * 180 / PI, r: l.p.map(function (q) { return Math.hypot(q[0] - p.ring.x, q[1] - p.ring.y) / p.ring.r; }), end: l.p[l.p.length - 1], p: p };
}
[60, -45, 300, 390, -800].forEach(function (g) { near(angleArc(put(g)).turned, g, g + '° — стільки й обходить', 0.5); });
var spin = angleArc(put(800)).r, plain = angleArc(put(60)).r;
ok(spin[spin.length - 1] > spin[0] + 0.08 && spin[spin.length - 1] < 0.9, 'понад оберт — спіраллю, що розходиться, але лишається в колі');
ok(Math.abs(plain[plain.length - 1] - plain[0]) < 0.02, 'маленький кут — звичайна дуга');
function arrowAt(o) { var a = angleArc(o); return a.p.lines.filter(function (l) { return l.c === TURN && !l.dash && l.p.some(function (q) { return Math.hypot(q[0] - a.end[0], q[1] - a.end[1]) < 0.01; }); }).length; }
ok(arrowAt(put(120)) > 1 && arrowAt(put(-120)) > 1, 'на кінці — стрілка');
same(angleArc(put(0)), null, 'нуль — без дуги');
ok(Math.max.apply(null, angleArc(put(5000)).r) < 0.9, 'чотирнадцять обертів — теж у колі');
near(len(curves(look(put(800)), TURN).filter(function (l) { return Math.abs(Math.hypot(l.p[0][0] - d.ring.x, l.p[0][1] - d.ring.y) - R) < 0.01; })[0].p) / R, 2 * PI, 'а коло обведене раз', 0.02);

console.log('• 16 точок, кути й значення на осях');
function onRing(p) { return p.dots.filter(function (q) { return Math.abs(Math.hypot(q.x - p.ring.x, q.y - p.ring.y) - p.ring.r) < 0.01 && q.c === '#17163A'; }).map(function (q) { return Math.round(Math.atan2(p.ring.y - q.y, q.x - p.ring.x) * 180 / PI + 360) % 360; }).sort(function (a, b) { return a - b; }).join(' '); }
same(onRing(look(put(20))), '0 30 45 60 90 120 135 150 180 210 225 240 270 300 315 330', 'шістнадцять');
same(onRing(look(put(20, { ang: '', val: 0 }))), onRing(look(put(20))), 'і без підписів вони є');
/** Чорні написи поза колом — підписи кутів. */
function ringSaid(o) { var p = look(o); return p.said.filter(function (t) { return t.c === '#17163A' && t.x < p.ring.x + 1.5 * p.ring.r && Math.hypot(t.x - p.ring.x, t.y - p.ring.y) > p.ring.r && !/^[xyt]$/.test(t.s); }).map(function (t) { return t.s; }); }
same(ringSaid(put(100)).sort().join(' '), '0 11π/6 2π 2π/3 3π/2 3π/4 4π/3 5π/3 5π/4 5π/6 7π/4 7π/6 π π/2 π/3 π/4 π/6'.split(' ').sort().join(' '), 'усі підписано в радіанах');
same(ringSaid(put(100, { ang: 'deg' })).sort().join(' '), '0° 330° 360° 120° 270° 135° 240° 300° 225° 150° 315° 210° 180° 90° 60° 45° 30°'.split(' ').sort().join(' '), 'у градусах');
same(ringSaid(put(100, { ang: '' })).join(' '), '', 'без підписів');
function placed(o, s) { var p = look(o), t = p.said.filter(function (x) { return x.s === s && x.c === '#17163A' && x.x < p.ring.x + 1.5 * p.ring.r; })[0]; return t && rel(p, [t.x, t.y]); }
var third = placed(put(200), 'π/3');
ok(third && Math.abs(Math.atan2(third[1], third[0]) * 180 / PI - 60) < 6 && Math.hypot(third[0], third[1]) < 1.45, 'π/3 — біля своєї точки');
var AX = [['1/2', 0.5], ['√2/2', 0.7071], ['√3/2', 0.866]];
AX.forEach(function (x) {
  var hits = look(put(135, { fn: [] })), n = [];
  hits.said.forEach(function (t) { var r = rel(hits, [t.x, t.y]); if (t.s === x[0]) { if (Math.abs(r[0] - x[1]) < 0.07) n.push('x'); if (Math.abs(r[1] - x[1]) < 0.07) n.push('y'); } if (t.s === '−' + x[0]) { if (Math.abs(r[0] + x[1]) < 0.07) n.push('−x'); if (Math.abs(r[1] + x[1]) < 0.07) n.push('−y'); } });
  same(n.sort().join(' '), 'x y −x −y', x[0] + ' — на обох осях, з обох боків, навпроти свого місця');
});
ok(look(put(200)).dots.some(function (q) { var r = rel(d, [q.x, q.y]); return Math.abs(r[0] - 0.5) < 0.01 && Math.abs(r[1]) < 0.01; }), 'і крапка там є');
function onAxes(o) { var p = look(o); return p.dots.filter(function (q) { var r = rel(p, [q.x, q.y]); return q.c === '#17163A' && Math.hypot(r[0], r[1]) < 0.9; }).length; }
same([onAxes(put(200, { fn: [] })), onAxes(put(200, { val: 0, fn: [] }))].join(), '12,0', 'по три крапки на кожній півосі; вимкнули значення — немає');
same(look(put(200, { val: 0, fn: [] })).said.filter(function (t) { return /√|1\/2/.test(t.s); }).length, 0, 'і підписів теж');

console.log('• Поділки графіка');
function ticks(o) { var p = look(o), g = Trig.layout(o); return p.said.filter(function (t) { return (t.c === '#17163A' || t.c === TURN) && t.x > g.sx(g.t0) - 0.3 * g.R && /π|°|^0$/.test(t.s); }).sort(function (a, b) { return a.x - b.x; }).map(function (t) { return t.s; }).join(' '); }
same(ticks(put(120)), '0 π/2 2π/3 π 3π/2 2π', 'через π/2, і сам кут');
same(ticks(put(120, { ang: 'deg' })), '0° 90° 120° 180° 270° 360°', 'у градусах');
same(ticks(put(120, { ang: '' })), '0 π/2 2π/3 π 3π/2 2π', 'підписи точок вимкнено — на осі радіани');
same(ticks(put(720)), '2π 5π/2 3π 7π/2 4π', 'після двох обертів — останній');
same(ticks(put(-90)), '−π/2 0 π/2 π 3π/2', 'відʼємний — ліворуч від нуля');
var tick = look(put(120)), at0 = Trig.layout(put(120)), marks = tick.lines.filter(function (l) { return l.p.length === 2 && l.p[0][0] === l.p[1][0] && Math.abs((l.p[0][1] + l.p[1][1]) / 2 - at0.cy) < 0.01 && l.p[0][0] > at0.sx(0) + 1 && Math.abs(l.p[0][1] - l.p[1][1]) < 0.3 * at0.R; });
same(marks.length, 12, 'дрібні поділки — через π/6');
/** Чи стоять 1 і −1 ліворуч від графіка. */
function ones(o) { var p = look(o), g = Trig.layout(o), x = Math.max(g.sx(g.t0), g.sx(0)); return p.said.filter(function (t) { return /^−?1$/.test(t.s) && t.x2 > p.ring.x + 1.44 * p.ring.r && t.x2 <= x; }).map(function (t) { return t.s; }).join(' '); }
same([ones(put(120)), ones(put(720)), ones(put(720, { fn: ['tg'] })), ones(put(60, { fn: ['tg'] }))].join('; '), '1 −1; 1 −1; ; 1 −1', 'рівні 1 і −1 підписано — крім тангенса далеко від осі y: там їх нема до чого');
var low = put(240), lowPic = look(low), foot = lowPic.said.filter(function (t) { return t.c === TURN && t.x > Trig.layout(low).sx(0); })[0], drop = Trig.layout(low).sx(low.th);
ok(foot.s === '4π/3' && (foot.x1 > drop || foot.x2 < drop), 'пунктир униз не перекреслює підпис кута — той стає збоку');

console.log('• Лише коло');
var alone = look(put(60, { gr: 0, a: [0, 0, 420, 380] }));
ok(alone.ring.r > 130 && Math.abs(alone.ring.x - 210) < 1, 'коло — на всю рамку, посередині: ' + Math.round(alone.ring.r));
same([curves(alone, SIN).length, !!segment(alone, SIN), alone.said.some(function (t) { return /y =|^t$/.test(t.s); })].join(), '0,true,false', 'без графіка; відрізок синуса лишився');
same([said(look(put(180)), SIN).join(), !!segment(look(put(180)), SIN)].join(), 'y = sin t,false', 'нульовий синус — без відрізка й без підпису');
near(Trig.aspect(put(60)), 1000 / 380, 'рамка з графіком — 1000 : 380'); near(Trig.aspect(put(60, { gr: 0 })), 1.5 / 1.35, 'лише коло — вужча'); near(Trig.aspect({}), 1000 / 380, 'поля немає — графік є');

console.log('• Написи не лежать одне на одному, на лініях і за рамкою');
/** Що не так на малюнку. */
function trouble(o, scale) {
  var p = look(o, scale), a = o.a, bad = [];
  if (!p.ring) return bad;
  function inside(x1, y1, x2, y2) { return x1 >= a[0] - 0.01 && y1 >= a[1] - 0.01 && x2 <= a[2] + 0.01 && y2 <= a[3] + 0.01; }
  p.said.forEach(function (t, i) {
    if (!inside(t.x1, t.y1, t.x2, t.y2)) bad.push('за рамкою «' + t.s + '»');
    p.said.slice(i + 1).forEach(function (s) { if (t.x1 < s.x2 && t.x2 > s.x1 && t.y1 < s.y2 && t.y2 > s.y1) bad.push('«' + t.s + '» на «' + s.s + '»'); });
  });
  var thick = p.lines.filter(function (l) { return !l.dash && [SIN, COS, TG, CTG, TURN].indexOf(l.c) >= 0; });
  p.lines.forEach(function (l) { l.p.forEach(function (q) { if (!inside(q[0] - l.w / 2, q[1] - l.w / 2, q[0] + l.w / 2, q[1] + l.w / 2)) bad.push('лінія за рамкою ' + l.c); }); });
  p.dots.concat(p.rings).forEach(function (q) { if (!inside(q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r)) bad.push('кружок за рамкою'); });
  thick.forEach(function (l) {
    for (var i = 1; i < l.p.length; i++) {
      var A = l.p[i - 1], B = l.p[i], n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]));
      for (var k = 0; k <= n; k++) p.said.forEach(function (t) { var x = A[0] + (B[0] - A[0]) * k / (n || 1), y = A[1] + (B[1] - A[1]) * k / (n || 1); if (x > t.x1 && x < t.x2 && y > t.y1 && y < t.y2) bad.push('лінія ' + l.c + ' по «' + t.s + '»'); });
    }
  });
  return bad;
}
var states = [], sets = [['sin'], ['cos'], ['sin', 'cos'], ['tg'], all], frames = [[0, 0, 1000, 380], [50, 20, 410, 157], [0, 0, 200, 76], [10, 10, 210, 610], [0, 0, 2400, 900], [0, 0, 60, 24]];
for (var g = -400; g <= 820; g += 35) {
  var fn = sets[states.length % 5], fr = frames[states.length % 6];
  states.push([put(g, { fn: fn, a: fr, ang: ['rad', 'deg', ''][states.length % 3], full: states.length % 2, gr: states.length % 7 ? 1 : 0, val: states.length % 4 ? 1 : 0 }), [1, 0.4, 2.5][states.length % 3]]);
}
states.push([put(-350, { fn: all, a: [0, 0, 600, 228] }), 1]);
for (g = 0; g < 360; g += 15) states.push([put(g), 1], [put(g, { fn: ['sin', 'cos'] }), 1], [put(g, { fn: all }), 1]);
var wrong = [];
states.forEach(function (s) { trouble(s[0], s[1]).forEach(function (t) { wrong.push(Math.round(s[0].th * 180 / PI) + '° ' + s[0].fn + ' ' + s[0].a + ': ' + t); }); });
same(wrong.length + (wrong.length ? ': ' + wrong.slice(0, 6).join(' · ') : ''), '0', states.length + ' малюнків');
var lost = [];
for (g = 15; g < 360; g += 15) {
  var pic = look(put(g, { fn: ['sin', 'cos'] })), name = Trig.angle(g * PI / 180, 'rad');
  if (said(pic, TURN).filter(function (s) { return s === name; }).length < 2) lost.push(g + '° кут');
  [['sin', SIN], ['cos', COS]].forEach(function (f) { var v = Trig.value(f[0], g * PI / 180); if (v !== '0' && !has(pic, v, f[1])) lost.push(g + '° ' + f[0]); });
}
same(lost.join(), '', 'на звичайному розмірі кут підписано двічі — біля дуги й на осі, а значення — біля відрізків');
ok(look(put(30, { a: [0, 0, 60, 24] })).ring, 'на крихітній рамці коло все одно є');

console.log('• Зіпсовані й порожні поля — типові');
function plainLook(o) { return JSON.stringify(look(o)); }
var norm = plainLook(put(30));
[['th', undefined], ['th', NaN], ['th', '1'], ['th', 1e300], ['th', Infinity], ['fn', undefined], ['fn', 'sin'], ['fn', ['x']], ['fn', ['sin', 'x', 'sin']], ['gr', undefined], ['gr', 'так'], ['ang', undefined], ['ang', 'grad'], ['val', undefined], ['full', undefined], ['full', 'ні'], ['w', undefined], ['w', -4], ['w', NaN], ['c', undefined], ['c', 'red;x'], ['c', 7]]
  .forEach(function (x) { var o = put(30); o[x[0]] = x[1]; ok(plainLook(o) === norm, x[0] + ': ' + String(x[1])); });
['a', 'b'].forEach(function (x, i) { var o = put(30, { a: [[0, 0, NaN, 9], undefined][i] }); ok(look(o).ring, 'рамка зіпсована — малюнок є, а не помилка'); });
ok(plainLook(put(30, { a: [1000, 380, 0, 0] })) === norm, 'рамку протягнуто навпаки — те саме');
var nothing = look(put(30, { a: [5, 5, 5, 5] }));
same(nothing.lines.length + nothing.dots.length + nothing.said.length, 0, 'рамка-крапка — нічого, а не купа в одному місці');
same(look(put(30, { fn: [] })).said.filter(function (t) { return t.c === SIN; }).length, 0, 'усі функції вимкнено — лише коло й кут');
same(JSON.stringify(Object.assign({ id: 'u1' }, Trig.make([0, 0, 1000, 380]))), JSON.stringify(put(30)), 'нове коло: π/6, синус із графіком');

console.log('\n' + passes + ' пройдено, ' + fails + ' не пройдено');
process.exit(fails ? 1 : 0);
