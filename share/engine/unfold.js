/* Розгортка: тіло розкладається на площину й складається назад.

   Грані обертаються навколо ребер, за які тримаються, а круглі поверхні розпрямляються. Ніщо не тягнеться
   й не стискається за всю дорогу, тож площа розгортки — це площа поверхні, саме те, заради чого її малюють.

   Рахує в тих самих умовних одиницях, що й solids.js; на дошку кладе board.js (solidFrame). t — наскільки
   розгорнуто: 0 — тіло, 1 — лежить на аркуші; разом із гранями повертається й погляд — до прямого. */
(function () {
  'use strict';

  var N = {}, DOWN = Math.PI / 2, STEPS = 48;

  function mix(a, b, t) { return a + (b - a) * t; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function unit(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function middle(list) {
    return list.reduce(function (c, p) { return [c[0] + p[0] / list.length, c[1] + p[1] / list.length]; }, [0, 0]);
  }
  /** Відрізки ламаної; closed — з останньої точки в першу теж. */
  function chain(list, closed) {
    return list.map(function (p, i) { var q = list[(i + 1) % list.length]; return [p[0], p[1], q[0], q[1]]; }).slice(0, closed ? list.length : -1);
  }

  /** Чи можна розгорнути. У кулі — ні, а зі зрушеною вершиною грані вже не плоскі. */
  N.can = function (kind, moved) {
    return !!Solids.KINDS[kind] && kind !== 'sphere' && !Object.keys(moved || {}).length;
  };

  /** { faces: [{ pts, base }], fold — згини, cut — розрізи, labels } — на екрані; yaw, pitch — як дивились на тіло.
      Підпис — { name, x, y, dx, dy }: точка, біля якої він стоїть, і в який бік від неї. */
  N.at = function (kind, t, yaw, pitch, own) {
    if (!N.can(kind)) return null;
    var tilt = Math.max(0.06, Math.abs(Math.sin(pitch)));       // круглі тіла — у тій самій проєкції, що й Solids.buildRound
    return kind === 'cyl' ? cylinder(t, tilt) : kind === 'cone' ? cone(t, tilt) : flatFaces(Solids.model(kind, own), t, yaw, pitch);
  };

  /* ---------- Многогранник: основа лежить, решта граней відкидається від неї ---------- */

  function flatFaces(m, t, yaw, pitch) {
    var two = m.names.indexOf('S') < 0, look = facing(m, yaw, pitch, two), put = placer(m, t, look.side);
    var turn = mix(yaw, look.yaw, t), tilt = mix(pitch, pitch < 0 ? -DOWN : DOWN, t);
    function flat(p) { return Solids.project(p, turn, tilt).slice(0, 2); }

    var faces = m.f.map(function (f, i) {
      return { pts: f.map(function (v) { return flat(put(i, m.v[v])); }), base: !i || (two && i === 1) };
    });
    var fold = [], cut = [];
    m.f.forEach(function (f, i) {
      chain(faces[i].pts, true).forEach(function (e, j) {
        var h = hinge(m, i, look.side), key = edgeKey(f[j], f[(j + 1) % f.length]);
        if (h && h.key === key) fold.push(e);
        else if (!isHinge(m, look.side, i, key)) cut.push(e);
      });
    });
    return { faces: faces, fold: fold, cut: cut, labels: corners(m, faces) };
  }

  function edgeKey(a, b) { return Math.min(a, b) + '-' + Math.max(a, b); }
  function edgeKeys(f) { return f.map(function (a, i) { return edgeKey(a, f[(i + 1) % f.length]); }); }

  /** За що тримається грань i: { on — за яку грань, key, a, b — ребро }. Основа ні за що; бічні — за неї, верхня — за бічну side. */
  function hinge(m, i, side) {
    if (!i) return null;
    return shared(m, i, 0) || shared(m, i, side);
  }
  function shared(m, i, on) {
    var mine = edgeKeys(m.f[i]), at = mine.findIndex(function (k) { return edgeKeys(m.f[on]).indexOf(k) >= 0; });
    return at < 0 ? null : { on: on, key: mine[at], a: m.f[i][at], b: m.f[i][(at + 1) % m.f[i].length] };
  }
  /** Чи ребро key грані i — згин, за який тримається якась інша. */
  function isHinge(m, side, i, key) {
    return m.f.some(function (_, j) { var h = hinge(m, j, side); return h && h.on === i && h.key === key; });
  }

  function normal(m, i) {
    var f = m.f[i];
    return unit(cross(sub(m.v[f[1]], m.v[f[0]]), sub(m.v[f[2]], m.v[f[0]])));
  }

  /** put(i, p) — де точка p грані i, коли розгорнуто на t. */
  function placer(m, t, side) {
    var hold = m.f.map(function (_, i) {
      var h = hinge(m, i, side);
      if (!h) return null;
      var from = normal(m, i), to = normal(m, h.on);
      return { on: h.on, o: m.v[h.a], d: unit(cross(from, to)), by: Math.acos(Math.max(-1, Math.min(1, dot(from, to)))) * t };
    });
    return function put(i, p) { return hold[i] ? put(hold[i].on, turned(p, hold[i])) : p; };
  }
  /** Точка p, повернута на h.by навколо прямої через h.o з напрямом h.d. */
  function turned(p, h) {
    var r = sub(p, h.o), c = Math.cos(h.by), s = Math.sin(h.by), x = cross(h.d, r), k = dot(h.d, r) * (1 - c);
    return [0, 1, 2].map(function (i) { return h.o[i] + r[i] * c + x[i] * s + h.d[i] * k; });
  }

  /** Як повернути розгортку, щоб лежала рівно: із двома основами — верхня праворуч, з однією — основа стоїть на ребрі.
      З усіх бічних граней береться та, до якої повертати найменше: { side, yaw }. */
  function facing(m, yaw, pitch, two) {
    var want = two ? 0 : pitch < 0 ? DOWN : -DOWN, best = null;
    m.f.forEach(function (_, i) {
      if (!i || !shared(m, i, 0)) return;
      var n = normal(m, i), by = want - Math.atan2(n[1], n[0]) - yaw;
      by = Math.atan2(Math.sin(by), Math.cos(by));
      if (!best || Math.abs(by) < Math.abs(best.by) - 1e-9) best = { side: i, by: by, yaw: yaw + by };
    });
    return best;
  }

  /** Підписи вершин розгортки: одна вершина тіла буває в кількох місцях — це ті, що склеюються. */
  function corners(m, faces) {
    var at = {};
    m.f.forEach(function (f, i) {
      var c = middle(faces[i].pts);
      f.forEach(function (v, j) {
        var p = faces[i].pts[j], key = v + '|' + Math.round(p[0] * 1e4) + '|' + Math.round(p[1] * 1e4);
        (at[key] = at[key] || { name: m.names[v], p: p, from: [] }).from.push(c);
      });
    });
    return Object.keys(at).map(function (k) {
      var q = at[k], c = middle(q.from), d = Math.hypot(q.p[0] - c[0], q.p[1] - c[1]) || 1;
      return { name: q.name, x: q.p[0], y: q.p[1], dx: (q.p[0] - c[0]) / d, dy: (q.p[1] - c[1]) / d };
    });
  }

  /* ---------- Тіла обертання ---------- */

  /** n + 1 значень від a до b. */
  function spread(a, b, n) {
    var out = [];
    for (var i = 0; i <= n; i++) out.push(mix(a, b, i / n));
    return out;
  }
  /** Круг радіуса 1, що торкається точки o: to — куди від неї центр. */
  function disc(o, to) {
    return spread(0, 2 * Math.PI, STEPS).slice(1).map(function (a) {
      var k = 1 - Math.cos(a);
      return [o[0] + Math.sin(a), o[1] + to[0] * k, o[2] + to[1] * k];
    });
  }
  function shape(side, discs, seams, labels, flat) {
    function all(list) { return list.map(flat); }
    return {
      faces: [{ pts: all(side), base: false }].concat(discs.map(function (d) { return { pts: all(d), base: true }; })),
      fold: [],
      cut: [].concat.apply([], seams.map(function (s) { return chain(all(s)); }).concat(discs.map(function (d) { return chain(all(d), true); }))),
      labels: labels.map(function (l) { var p = flat(l[1]); return { name: l[0], x: p[0], y: p[1], dx: l[2] || 0, dy: l[3] || 0 }; })
    };
  }

  /* Бічна поверхня розрізана спереду по твірній і розпрямляється на площину, дотичну ззаду; основи
     тримаються за той самий задній бік і відкидаються вгору й униз. */
  function cylinder(t, tilt) {
    var k = 1 - t, s = tilt * k, half = Math.PI, a = DOWN * t;                    // k — кривина: 1 — ще циліндр, 0 — уже площина
    function at(u, z) { return k < 1e-6 ? [u, 1, z] : [Math.sin(k * u) / k, 1 - (1 - Math.cos(k * u)) / k, z]; }
    function row(z) { return spread(-half, half, STEPS).map(function (u) { return at(u, z); }); }
    function wall(u) { return [at(u, -1), at(u, 1)]; }
    var top = row(1), low = row(-1), edge = DOWN / Math.max(k, 1e-6);             // де поверхня повертається до нас боком
    return shape(top.concat(low.slice().reverse()),
      [disc([0, 1, -1], [-Math.cos(a), -Math.sin(a)]), disc([0, 1, 1], [-Math.cos(a), Math.sin(a)])],
      [top, low, wall(-half), wall(half)].concat(edge < half ? [wall(-edge), wall(edge)] : []),
      [['O₁', [0, 1 - Math.cos(a), 1 + Math.sin(a)]], ['O', [0, 1 - Math.cos(a), -1 - Math.sin(a)]]]
        .concat(t === 1 ? [['2πR', at(half * 0.62, 1), 0, -1], ['H', at(half, 0), 1]] : []),
      function (p) { return [p[0], -(p[1] * s + p[2])]; });
  }

  /* Бічна поверхня розрізана ззаду й розкривається, як парасолька: кут при вершині росте, а твірна l і дуга
     2πR лишаються — на аркуші виходить сектор. Основа тримається за передню точку й перевертається під дугу. */
  function cone(t, tilt) {
    var H = 2.15, l = Math.hypot(1, H), open = mix(Math.asin(1 / l), DOWN, t), r = Math.sin(open), h = Math.cos(open);
    var half = Math.PI / (l * r), s = mix(tilt, 1, t), c = 1 - t, a = Math.PI * t, top = [0, 0, -1 + l * h];
    function at(psi, k) { return [l * r * Math.sin(psi) * k, -l * r * Math.cos(psi) * k, top[2] - l * h * k]; }
    function ray(psi) { return [top, at(psi, 1)]; }
    var rim = spread(-half, half, STEPS).map(function (psi) { return at(psi, 1); });
    var side = -r * s / (h * c || 1e-9), edge = side > -1 ? Math.acos(side) : Infinity;
    return shape([top].concat(rim), [disc([0, -l * r, -1], [Math.cos(a), -Math.sin(a)])],
      [rim, ray(-half), ray(half)].concat(edge < half ? [ray(-edge), ray(edge)] : []),
      [['S', top, 0, -1], ['O', [0, -l * r + Math.cos(a), -1 - Math.sin(a)]]]
        .concat(t === 1 ? [['l', at(half, 0.5), 0.3, -1], ['2πR', at(half * 0.55, 1), 1, 0.9]] : []),
      function (p) { return [p[0], -(p[1] * s + p[2] * c)]; });
  }

  window.Unfold = N;
})();
