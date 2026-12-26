/* Рисунки до задач тренажера: рядок запису → SVG, що лягає просто в умову чи у відповідь.

     fig('x-3: x>=0; -2x-3: x<0 | -4..6, -4..5')   функція зі шматків (запис — Trainer.pieces); «|» — вікно
     fig('y=0.5x [a]; x=3; x=|y|; (4;-1) | -5..5, -4..4')   графіки, прямі «x = …», точки; у дужках — назва лінії
     fig('o 0 0 2; o 1 0 1 0.5; A -1 1 / △ 0 0 4 0 0 3')   фігури: див. SHAPE; « / » — кілька малюнків у ряд
     fig('@avtobus')                               рисунок з книжки, див. NAMED

   Складає їх tools/trainer_build.js: рядок «^ …» — рисунок умови, «^= …» — рисунок відповіді. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');

var box = { console: console };
box.window = box;
vm.createContext(box);
['share/engine/frac.js', 'share/engine/plot.js', 'share/engine/relation.js', 'assets/js/spans.js', 'assets/js/trainer.js', 'assets/js/trainer-scenes.js'].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), box, { filename: f });
});
var INK = '#17163A', AXIS = '#5B6380', GRID = '#D9E1F2', CURVE = '#4B3FDB', MORE = ['#0B8A4F', '#C2410C', '#BE185D'];

function r1(v) { return Math.round(v * 10) / 10; }
function shown(v) { return String(Math.round(v * 100) / 100).replace('.', ',').replace('-', '−'); }
function el(tag, o, inner) { return '<' + tag + Object.keys(o).map(function (k) { return o[k] == null ? '' : ' ' + k + '="' + o[k] + '"'; }).join('') + (inner == null ? '/>' : '>' + inner + '</' + tag + '>'); }

/** Площина з осями. o: x, y — вікно; ux, uy — пікселів в одиниці; grid; nx, ny — підписані числа; ax, ay — назви осей. */
function Plane(o) {
  this.o = o = Object.assign({ ux: 28, grid: true, ax: 'x', ay: 'y' }, o);
  o.uy = o.uy || o.ux;
  this.w = r1((o.x[1] - o.x[0]) * o.ux); this.h = r1((o.y[1] - o.y[0]) * o.uy);
  this.under = ''; this.over = '';
}
Plane.prototype.X = function (x) { return r1((x - this.o.x[0]) * this.o.ux); };
Plane.prototype.Y = function (y) { return r1((this.o.y[1] - y) * this.o.uy); };
Plane.prototype.line = function (P, o) {
  var self = this;
  this.under += el('polyline', Object.assign({ points: P.map(function (p) { return self.X(p[0]) + ',' + self.Y(p[1]); }).join(' '), fill: 'none', stroke: CURVE, 'stroke-width': 2.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, o));
  return this;
};
Plane.prototype.graph = function (f, a, b, color) {
  for (var P = [], n = 240, i = 0; i <= n; i++) { var x = a + (b - a) * i / n; P.push([x, Math.max(-1e4, Math.min(1e4, f(x)))]); }
  return this.line(P, { stroke: color || CURVE });
};
Plane.prototype.dot = function (x, y, open, color) {
  this.over += el('circle', { cx: this.X(x), cy: this.Y(y), r: 4.4, fill: open ? '#fff' : color || CURVE, stroke: color || CURVE, 'stroke-width': 2.2 });
  return this;
};
/** Напис біля точки: dx, dy — на скільки пікселів убік; at — start, middle, end. */
Plane.prototype.text = function (s, x, y, dx, dy, at, o) {
  this.over += el('text', Object.assign({ x: r1(this.X(x) + dx), y: r1(this.Y(y) + dy), 'text-anchor': at || 'middle', stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke' }, o), s);
  return this;
};
Plane.prototype.axes = function () {
  var o = this.o, self = this, s = '', v;
  function seg(x1, y1, x2, y2, c, w) { s += el('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: c, 'stroke-width': w }); }
  function whole(a, b, k, draw) { for (v = Math.ceil(a / k); v * k <= b + 1e-9; v++) draw(v * k); }
  if (o.grid) {
    whole(o.x[0], o.x[1], o.gx || 1, function (x) { seg(self.X(x), 0, self.X(x), self.h, GRID, 1); });
    whole(o.y[0], o.y[1], o.gy || 1, function (y) { seg(0, self.Y(y), self.w, self.Y(y), GRID, 1); });
  }
  var x0 = this.X(0), y0 = this.Y(0), end = this.w - 1;
  seg(0, y0, end - 6, y0, AXIS, 1.6); seg(x0, 7, x0, this.h, AXIS, 1.6);
  s += el('path', { d: 'M' + end + ' ' + y0 + 'l-10 -4v8zM' + x0 + ' 1l-4 10h8z', fill: AXIS });
  this.back = s;
  (o.nx || []).forEach(function (x) { seg(self.X(x), y0 - 3, self.X(x), y0 + 3, AXIS, 1.6); self.text(shown(x), x, 0, 0, 18); });
  (o.ny || []).forEach(function (y) { seg(x0 - 3, self.Y(y), x0 + 3, self.Y(y), AXIS, 1.6); self.text(shown(y), 0, y, -7, 5, 'end'); });
  this.back = s;
  this.text('0', 0, 0, -7, 17, 'end');
  this.text(o.ax, o.x[1], 0, -5, -9, 'end', /^.$/.test(o.ax) ? { 'font-style': 'italic' } : null);
  this.text(o.ay, 0, o.y[1], 9, 13, 'start', /^.$/.test(o.ay) ? { 'font-style': 'italic' } : null);
  return this;
};
function svg(w, h, inner, alt) {
  return el('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img', 'aria-label': alt || 'Рисунок до задачі', 'font-family': 'Manrope, Segoe UI, sans-serif', 'font-size': 15, 'font-weight': 600, fill: INK }, inner);
}
/** Лінії не вилазять за вікно: вкладений svg обрізає сам. */
Plane.prototype.inner = function () { return (this.back || '') + el('svg', { x: 0, y: 0, width: this.w, height: this.h, overflow: 'hidden' }, this.under) + this.over; };
Plane.prototype.svg = function (alt) { return svg(this.w, this.h, this.inner(), alt); };

/* ---------- Графіки за записом ---------- */

/** Числа на осі: не густіше, ніж читається. */
function numbers(a, b, u) {
  var k = [1, 2, 5, 10, 20].filter(function (s) { return s * u >= 26; })[0], out = [];
  for (var v = Math.ceil((a + 0.3) / k); v * k <= b - 0.8; v++) if (v) out.push(v * k);
  return out;
}
function planeFor(x, y) {
  var ux = Math.min(34, 420 / (x[1] - x[0])), uy = Math.min(ux, 400 / (y[1] - y[0]));
  return new Plane({ x: x, y: y, ux: ux, uy: uy, nx: numbers(x[0], x[1], ux), ny: numbers(y[0], y[1], uy) }).axes();
}
function pieces(P) {
  var p = planeFor(P.x, P.y);
  P.list.forEach(function (q) {
    if (q.by || q.only != null) return;
    var a = Math.max(q.lo == null ? P.x[0] : q.lo, P.x[0]), b = Math.min(q.hi == null ? P.x[1] : q.hi, P.x[1]);
    if (a < b) p.graph(q.at, a, b);
  });
  P.dots.filter(function (d) { return d.x > P.x[0] && d.x < P.x[1] && d.y >= P.y[0] && d.y <= P.y[1]; }).forEach(function (d) { p.dot(d.x, d.y, d.o); });
  return p.svg('Графік функції');
}
/** Назва біля лінії: там, де вона виходить із вікна вгорі чи праворуч. */
function named(p, P, name, color) {
  var o = p.o, seen = P.filter(function (q) { return q[0] > o.x[0] + 0.5 && q[0] < o.x[1] - 0.9 && q[1] > o.y[0] + 0.7 && q[1] < o.y[1] - 0.9; });
  var at = seen.reduce(function (a, b) { return b[0] + b[1] > a[0] + a[1] + 1e-9 ? b : a; });
  p.text(name, at[0], at[1], 12, P[240][1] > P[0][1] ? 14 : -8, 'middle', { fill: color, 'font-style': 'italic', 'font-size': 18, 'font-weight': 700 });
}
/** Один запис — «y = …», «x = …» чи точка (x; y) — на площину. */
function put(p, s, color) {
  var dot = /^\(([^;]+);([^;]+)\)$/.exec(s), m = /^(?:([xy])\s*=)?(.*?)(?:\s*\[(.)\])?$/.exec(s), side = m[1] === 'x', E = dot ? [box.Plot.expr(dot[1]), box.Plot.expr(dot[2])] : [box.Plot.expr(m[2])];
  E.forEach(function (e) { if (e.err || !e.f) throw new Error('рисунок: не розбираю «' + s + '»' + (e.err ? ' — ' + e.err : '')); });
  if (dot) return p.dot(E[0].f({}), E[1].f({}), false, '#E5484D');
  for (var P = [], W = side ? p.o.y : p.o.x, i = 0; i <= 240; i++) { var t = W[0] + (W[1] - W[0]) * i / 240, v = Math.max(-1e4, Math.min(1e4, E[0].f({ x: t, y: t }))); P.push(side ? [v, t] : [t, v]); }
  p.line(P, { stroke: color });
  if (m[3]) named(p, P, m[3], color);
  return p;
}
/** Поділити на «;», що не в дужках: точка (4; −1) — одна. */
function entries(s) { return s.match(/(?:\([^()]*\)|[^;])+/g).map(function (x) { return x.trim(); }).filter(Boolean); }
function graphs(line) {
  var m = /^(.*)\|([^|]+)$/.exec(line), W = m && box.Trainer.pieces('0: x>0 |' + m[2]);
  if (!W || W.err) throw new Error('рисунок «' + line + '»: після «|» потрібне вікно «-5..5, -4..4»');
  return entries(m[1]).reduce(function (p, s, i) { return put(p, s, i ? MORE[(i - 1) % MORE.length] : CURVE); }, planeFor(W.x, W.y)).svg('Графіки функцій');
}

/* ---------- Фігури ---------- */

/* Знак і числа: o x y r [ry] — круг чи еліпс, △ — три вершини, — і • — виділений відрізок і точка, → — стрілка; решта — напис у точці. */
var BLUE = '#1D6BF3', HOT = '#E5484D', FILL = { 'fill-opacity': 0.13, 'stroke-width': 2.4, 'stroke-linejoin': 'round' };
var SHAPE = {
  o: { n: [3, 4], draw: function (p, v, c) { p.under += el('ellipse', Object.assign({ cx: p.X(v[0]), cy: p.Y(v[1]), rx: r1(v[2] * p.o.ux), ry: r1((v[3] || v[2]) * p.o.uy), fill: c, stroke: c }, FILL)); },
    ends: function (v) { return [[v[0] - v[2], v[1] - (v[3] || v[2])], [v[0] + v[2], v[1] + (v[3] || v[2])]]; } },
  '△': { n: [6], draw: function (p, v, c) { p.under += el('polygon', Object.assign({ points: pairs(v).map(function (q) { return p.X(q[0]) + ',' + p.Y(q[1]); }).join(' '), fill: c, stroke: c }, FILL)); } },
  '—': { n: [4], draw: function (p, v) { p.line(pairs(v), { stroke: HOT, 'stroke-width': 4.5 }); } },
  '→': { n: [4], draw: function (p, v) {
    var x = p.X(v[2]), y = p.Y(v[3]), a = Math.atan2(y - p.Y(v[1]), x - p.X(v[0]));
    function back(t) { return r1(-11 * Math.cos(a + t)) + ' ' + r1(-11 * Math.sin(a + t)); }
    p.line(pairs(v), { stroke: AXIS, 'stroke-width': 2 });
    p.over += el('path', { d: 'M' + x + ' ' + y + 'l' + back(0.42) + 'L' + r1(x - 11 * Math.cos(a - 0.42)) + ' ' + r1(y - 11 * Math.sin(a - 0.42)) + 'z', fill: AXIS });
  } },
  '•': { n: [2], draw: function (p, v) { p.dot(v[0], v[1], false, HOT); } }
};
function pairs(v) { return v.reduce(function (L, x, i) { return i % 2 ? L : L.concat([[x, v[i + 1]]]); }, []); }
function shape(s) {
  var w = s.split(/\s+/), v = w.slice(1).map(Number), S = SHAPE[w[0]] || { n: [2], draw: function (p, q) { p.text(w[0], q[0], q[1], 0, 6, 'middle', { 'font-style': 'italic', 'font-size': 19 }); } };
  if (S.n.indexOf(v.length) < 0 || v.some(isNaN)) throw new Error('рисунок: не розбираю «' + s + '»');
  return { v: v, draw: S.draw, ends: (S.ends || pairs)(v), body: w[0] === 'o' || w[0] === '△' };
}
/** Один малюнок із фігур: вікно — по них, з полем у пів одиниці. */
function shapes(line) {
  var L = entries(line).map(shape), P = [].concat.apply([], L.map(function (s) { return s.ends; })), n = 0;
  function span(i) { var c = P.map(function (q) { return q[i]; }); return [Math.min.apply(null, c) - 0.5, Math.max.apply(null, c) + 0.5]; }
  return L.reduce(function (p, s) { s.draw(p, s.v, [CURVE, BLUE].concat(MORE)[n % 5]); if (s.body) n++; return p; }, new Plane({ x: span(0), y: span(1), ux: 30, grid: false }));
}
function figures(line) {
  var L = line.split(' / ').map(shapes);
  return L.length > 1 ? row(L) : L[0].svg('Рисунок');
}

/* ---------- Рисунки з книжки ---------- */

/** Плавна крива через точки без зайвих горбів. */
function smooth(K, s0, s1) {
  var D = K.map(function (p, i) {
    var a = K[i - 1], b = K[i + 1];
    if (!a || !b) return a ? s1 : s0;
    var s = (p[1] - a[1]) / (p[0] - a[0]), t = (b[1] - p[1]) / (b[0] - p[0]);
    return s * t <= 0 ? 0 : 2 * s * t / (s + t);
  });
  return function (x) {
    for (var i = 0; i < K.length - 2 && x > K[i + 1][0]; i++);
    var h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, u = 1 - t;
    return K[i][1] * (1 + 2 * t) * u * u + D[i] * h * t * u * u + K[i + 1][1] * t * t * (3 - 2 * t) - D[i + 1] * h * t * t * u;
  };
}
/** Кілька малюнків у ряд, під кожним — літера. */
function row(L) {
  var gap = 26, x = 0, h = Math.max.apply(null, L.map(function (p) { return p.h; }));
  var inner = L.map(function (p, i) {
    var s = el('g', { transform: 'translate(' + r1(x) + ' 0)' }, p.inner() + el('text', { x: r1(p.w / 2), y: h + 24, 'text-anchor': 'middle', 'font-size': 17 }, 'абвг'[i]));
    x += p.w + gap;
    return s;
  }).join('');
  return svg(r1(x - gap), h + 32, inner);
}
function bare(x, y, u) { return new Plane({ x: x, y: y, ux: u, grid: false }).axes(); }
function arc(p, a, b) { for (var P = [], i = 0; i <= 90; i++) { var t = a + (b - a) * i / 90; P.push([3 * Math.cos(t), 3 * Math.sin(t)]); } return p.line(P); }
function rect(x, y, w, h, o) { return el('rect', Object.assign({ x: x, y: y, width: w, height: h }, o)); }
function word(s, x, y, o) { return el('text', Object.assign({ x: x, y: y, 'text-anchor': 'middle' }, o), s); }
/** Розмірна лінія зі стрілками на кінцях. */
function size(x1, y1, x2, y2) {
  var v = x1 === x2, d = v ? 'M' + x1 + ' ' + y1 + 'l-3.5 8h7zM' + x1 + ' ' + y2 + 'l-3.5 -8h7z' : 'M' + x1 + ' ' + y1 + 'l8 -3.5v7zM' + x2 + ' ' + y1 + 'l-8 -3.5v7z';
  return el('line', { x1: x1, y1: y1, x2: x2, y2: y2, stroke: AXIS, 'stroke-width': 1.4 }) + el('path', { d: d, fill: AXIS });
}

var NAMED = {
  avtobus: function () {
    var p = new Plane({ x: [-0.9, 8.6], y: [-14, 150], ux: 46, uy: 1.7, gx: 0.5, gy: 15, nx: [1, 2, 3, 4, 5, 6, 7], ny: [30, 60, 90, 120], ax: 't, год', ay: 's, км' }).axes();
    return p.line([[0, 0], [2, 120], [3.5, 120], [4.5, 75], [5.5, 75], [6.5, 45], [7, 0]]).svg('Графік руху автобуса');
  },
  priama: function () { return new Plane({ x: [-4, 4], y: [-3, 4], ux: 28, nx: [-1, 1], ny: [1] }).axes().graph(function (x) { return 0.57 * (x + 1); }, -4, 4).svg('Графік лінійної функції'); },
  spad: function () { return new Plane({ x: [-2.4, 3.6], y: [-2.6, 3.6], ux: 30, grid: false, nx: [1] }).axes().graph(function (x) { return 1.4 - 1.4 * x; }, -1.4, 2.7).svg('Графік лінійної функції'); },
  zalezhnosti: function () {
    var a = bare([-0.6, 5.6], [-0.9, 4.8], 27), b = bare([-0.6, 5.6], [-0.9, 4.8], 27), c = bare([-0.6, 6.8], [-0.9, 4.8], 27);
    a.graph(function (x) { return 0.7 + 0.42 * Math.pow(Math.abs(x - 2.3), 2); }, 0, 4.8);
    [[0, 0.9], [1.5, 1.8], [3, 2.7]].forEach(function (s, i) { b.line([s, [s[0] + 1.5, s[1]]]).dot(s[0], s[1], !i).dot(s[0] + 1.5, s[1], true); });
    c.graph(function (x) { return 2.1 + 2 * Math.exp(-0.42 * x) * Math.sin(2.9 * x); }, 0, 6.4);
    return row([a, b, c]);
  },
  kola: function () {
    var L = [bare([-1.6, 4.6], [-3.9, 4.4], 19), bare([-3.8, 4.8], [-3.9, 4.4], 19), bare([-3.8, 4.8], [-3.9, 4.4], 19), bare([-4.6, 5.8], [-3.9, 4.6], 19)];
    arc(L[0], -Math.PI / 2, Math.PI / 2); arc(L[1], 0, 2 * Math.PI); arc(L[2], 0, Math.PI);
    L[3].graph(function (x) { return 3.9 - 0.01683 * Math.pow(5.2 - x, 2.588); }, -4.3, 5.2);
    return row(L);
  },
  chytaty: function () {
    var f = smooth([[-3, 0], [-2.5, -1.15], [-2, -1.7], [-1, -2], [0, -1.55], [1, 0], [2, 2], [3, 3.2], [4, 3.85], [5, 4], [6, 3.45], [6.5, 2.7], [7, 1]], -3.4, -5.2);
    return new Plane({ x: [-4, 8], y: [-3, 5], ux: 34, nx: [-3, 1, 5, 7], ny: [-2, 1, 4] }).axes().graph(f, -3, 7).svg('Графік функції');
  },
  smuzhka: function () {
    return svg(230, 226, rect(20, 34, 160, 160, { fill: '#fff', stroke: INK, 'stroke-width': 1.8 }) + rect(20, 34, 62, 160, { fill: '#FFE08A', stroke: INK, 'stroke-width': 1.8 }) +
      el('line', { x1: 82, y1: 28, x2: 82, y2: 206, stroke: '#E5484D', 'stroke-width': 2, 'stroke-dasharray': '6 4' }) +
      size(20, 22, 180, 22) + word('40 см', 100, 15) + size(194, 34, 194, 194) + word('40 см', 212, 114, { transform: 'rotate(-90 212 114)' }) + size(20, 206, 82, 206) + word('x см', 51, 223), 'Квадрат, від якого відрізали смужку');
  },
  korobka: function () {
    var a = 200, x = 44, d = 'M' + [[x, 0], [a - x, 0], [a - x, x], [a, x], [a, a - x], [a - x, a - x], [a - x, a], [x, a], [x, a - x], [0, a - x], [0, x], [x, x]].map(function (p) { return (p[0] + 14) + ' ' + (p[1] + 8); }).join('L') + 'Z';
    return svg(270, 238, rect(14, 8, a, a, { fill: 'none', stroke: '#8A93B2', 'stroke-dasharray': '2 4', 'stroke-width': 1.4 }) + el('path', { d: d, fill: '#F1EFFF', stroke: INK, 'stroke-width': 2.4 }) +
      rect(14 + x, 8 + x, a - 2 * x, a - 2 * x, { fill: 'none', stroke: AXIS, 'stroke-dasharray': '6 4', 'stroke-width': 1.4 }) +
      size(170, 218, 214, 218) + word('x см', 192, 235) + size(14, 218, 58, 218) + word('x см', 36, 235) + size(228, 164, 228, 208) + word('x см', 250, 191), 'Лист із вирізаними кутами');
  }
};

function fig(line) {
  if (/^[o△—→•]\s/.test(line)) return figures(line);
  var name = /^@(\w+)$/.exec(line), P = !name && box.Trainer.pieces(line);
  if (name && !NAMED[name[1]]) throw new Error('немає рисунка «' + line + '»');
  if (P && P.err) throw new Error('рисунок «' + line + '»: ' + P.err);
  return name ? NAMED[name[1]]() : P ? pieces(P) : graphs(line);
}

module.exports = { fig: fig };
