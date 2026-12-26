/* Середовище сцени «Візуалізувати» (scene.html, ізольоване вікно).

   Код сцени пише Claude чи Gemini (сервер, режим scene), сам кабінет («Дроби»,
   тренажер: trainer-scenes.js, tools/trainer/scenes) або репетитор вручну.
   Код отримує два імена: S — команди цього файлу — і THREE. Найпростіша сцена:

     S.view3d({ camera: [6, 5, 7] });
     S.axes(4);
     S.param('a', { min: -2, max: 2, value: 1, label: 'a' });
     S.build(function (p) {
       S.surface(function (x, y) { return p.a * (x * x - y * y) / 4; },
                 { x: [-3, 3], y: [-3, 3], color: '#4B3FDB' });
     });

   Усе, що малює build, будується наново після кожної зміни повзунка,
   кроку чи часу (S.steps, S.animate) — так код лишається коротким.
   p.s — той самий крок, але плавний: 0 → 0,2 → … → 1 (частини розсуваються).

   Написи: між $…$ — формула, як її пишуть від руки ($x^2 = b/a$), решта —
   слова; дріб усюди з горизонтальною рискою.

   Звʼязок із дошкою (чи сторінкою тренажера) — лише postMessage:
     дошка → сцена: { type: 'load', code, role, state, page } | { type: 'apply', state }
     сцена → дошка: { type: 'state', state } | { type: 'poster', url } |
                    { type: 'error', message } | { type: 'ready' }
   Стан: { cam: { p, t, z }, par: { імʼя: число }, step, play, time, page }.
   page — сцена стоїть посеред сторінки: колесо гортає її, а масштабує лише з Ctrl.
   Репетитор веде; учень бачить те саме, а покрутивши сам — відчіплюється,
   доки не натисне «До вчителя». */
(function () {
  'use strict';

  /* ============================================================
     Ядро без малювання: параметри, кроки, час, хто веде; числа,
     нулі функції, місця підписів. Окремо від three.js — так його
     можна перевірити без браузера (tools/scene-test.js).
     ============================================================ */

  function Core() {
    this.role = 'tutor';
    this.params = {};        // імʼя → { min, max, step, value, start, label, show }
    this.order = [];
    this.stepTitles = [];
    this.step = 0;
    this.s = 0;              // крок, що плавно наздоганяє step
    this.animated = false;
    this.auto = false;       // сцена починає рухатись сама
    this.playing = false;
    this.time = 0;
    this.detached = false;   // учень покрутив сам — чуже вже не застосовуємо
    this.cam = null;
  }

  /** o, доповнене звичайними значеннями d. */
  function opt(o, d) {
    var r = Object.assign({}, d, o);
    for (var k in d) if (r[k] == null) r[k] = d[k];
    return r;
  }
  /** Число v; не число — d. */
  function number(v, d) { v = Number(v); return isFinite(v) ? v : d; }

  Core.prototype.param = function (name, o) {
    o = opt(o, { label: name });
    var min = number(o.min, 0), max = number(o.max, min);
    if (max <= min) max = min + 1;
    var v = Math.min(max, Math.max(min, number(o.value, min))), step = number(o.step, 0);
    if (!this.params[name]) this.order.push(name);
    this.params[name] = { min: min, max: max, step: step > 0 ? step : (max - min) / 100, value: v, start: v, label: o.label, show: o.show };
    return v;
  };

  /** Те, що бачить build: значення повзунків, крок, час. */
  Core.prototype.values = function () {
    var p = { step: this.step, t: this.time };
    for (var k in this.params) p[k] = this.params[k].value;
    return p;
  };

  Core.prototype.setParam = function (name, v) {
    var d = this.params[name];
    if (!d) return false;
    v = Number(v);
    if (!isFinite(v)) return false;
    d.value = Math.min(d.max, Math.max(d.min, v));
    return true;
  };

  Core.prototype.setStep = function (n) {
    var max = Math.max(0, this.stepTitles.length - 1);
    n = Math.round(Number(n));
    if (!isFinite(n)) return false;
    this.step = Math.min(max, Math.max(0, n));
    return true;
  };

  /** Плавний крок: за dt секунд s підходить до step. false — уже на місці. */
  Core.prototype.glide = function (dt) {
    var d = this.step - this.s;
    if (!d) return false;
    this.s = Math.abs(d) < 0.004 ? this.step : this.s + d * (1 - Math.exp(-7 * dt));
    return true;
  };

  /** Чи щось уже не так, як було на початку. */
  Core.prototype.moved = function () {
    var P = this.params;
    return this.step > 0 || (this.time > 0 && !this.auto) || this.order.some(function (k) { return P[k].value !== P[k].start; });
  };

  Core.prototype.restart = function () {
    for (var k in this.params) this.params[k].value = this.params[k].start;
    this.step = 0; this.time = 0; this.playing = this.auto;
  };

  Core.prototype.state = function () {
    var par = {};
    for (var k in this.params) par[k] = this.params[k].value;
    return { cam: this.cam, par: par, step: this.step, play: this.playing, time: Math.round(this.time * 100) / 100 };
  };

  /** Чужий стан (від репетитора). Учень, що відчепився, його не бере. */
  Core.prototype.apply = function (st, force) {
    if (!st || typeof st !== 'object') return false;
    if (this.detached && !force) return false;
    var self = this;
    if (st.par && typeof st.par === 'object') {
      Object.keys(st.par).forEach(function (k) { self.setParam(k, st.par[k]); });
    }
    if (st.step != null) this.setStep(st.step);
    if (typeof st.play === 'boolean') this.playing = st.play && this.animated;
    if (typeof st.time === 'number' && isFinite(st.time)) this.time = st.time;
    if (st.cam && Array.isArray(st.cam.p) && Array.isArray(st.cam.t)) this.cam = st.cam;
    return true;
  };

  /** Людина тут щось покрутила сама. Учень відчіплюється від репетитора. */
  Core.prototype.touched = function () {
    if (this.role === 'student') this.detached = true;
  };

  /* ---------- Числа: точно, як у зошиті ----------
     Порахований корінь — це 0,44384471…, а в зошиті пишуть (5 − √17)/2. Упізнаємо
     ціле, десятковий, дріб, частку π і корінь квадратного рівняння; решту — округлюємо. */

  function near(a, b) { return Math.abs(a - b) <= 1e-9 + 1e-12 * Math.abs(b); }

  /** Десятковий запис: кома, справжній мінус, без зайвих нулів, тисячі — через пропуск. */
  function decimal(v, places) {
    var p = Math.abs(v).toFixed(places).split('.'), tail = (p[1] || '').replace(/0+$/, '');
    if (p[0].length > 4) p[0] = p[0].replace(/\B(?=(\d{3})+$)/g, '\u202F');
    var s = p[0] + (tail && ',' + tail);
    return (v < 0 && /[1-9]/.test(s) ? '−' : '') + s;
  }

  /** v = n/d, де d не більше за most; інакше null. */
  function ratio(v, most) {
    for (var d = 1; d <= most; d++) { var n = Math.round(v * d); if (near(v * d, n)) return [n, d]; }
    return null;
  }

  function over(top, d) { return d === 1 ? top : (/[+−]/.test(top.slice(1)) ? '(' + top + ')' : top) + '/' + d; }

  function ofPi(v) {
    var r = ratio(v / Math.PI, 12), n = r && Math.abs(r[0]);
    return n && n < 100 ? (v < 0 ? '−' : '') + over((n === 1 ? '' : n) + 'π', r[1]) : '';
  }

  /** (p ± k√m)/q; не воно — порожньо. */
  function radical(v) {
    for (var q = 1; q <= 12; q++) {
      for (var i = 0; i <= 80; i++) {
        var p = i % 2 ? (i + 1) / 2 : -i / 2, w = v * q - p, n = Math.round(w * w);
        if (n > 1 && n <= 900 && Math.abs(w * w - n) < 1e-10 * n) return surd(p, w < 0 ? '−' : '+', n, q);
      }
    }
    return '';
  }
  function surd(p, sign, n, q) {
    var k = 1;
    for (var f = 2; f * f <= n; f++) while (n % (f * f) === 0) { n /= f * f; k *= f; }
    var r = (k === 1 ? '' : k) + '√' + n;
    return over(p ? decimal(p, 0) + ' ' + sign + ' ' + r : (sign === '−' ? sign : '') + r, q);
  }

  function exact(v, frac) {
    if (near(v * 100, Math.round(v * 100)) && !(frac && !near(v, Math.round(v)))) return decimal(v, 2);
    var r = ratio(v, 60);
    return r ? (v < 0 ? '−' : '') + Math.abs(r[0]) + '/' + r[1] : ofPi(v) || radical(v);
  }

  function huge(v) {
    var k = Math.floor(Math.log(Math.abs(v)) / Math.LN10 + 1e-9), m = decimal(v / Math.pow(10, k), 2);
    return (m === '1' ? '' : m === '−1' ? '−' : m + '·') + '10' + String(k).replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(+d); });
  }

  /** Число як у зошиті: 3, −0,5, 4/3, √2, (5 − √17)/2, π/6; не впізнали — округлене. frac — 3/2 замість 1,5. */
  Core.num = function (v, frac) {
    if (typeof v !== 'number' || isNaN(v)) return '—';
    if (Math.abs(v) === Infinity) return v > 0 ? '∞' : '−∞';
    if (Math.abs(v) >= 1e15) return huge(v);
    return exact(v, frac) || decimal(v, Math.abs(v) < 0.1 ? 1 - Math.floor(Math.log(Math.abs(v)) / Math.LN10) : 2);
  };

  /** «x = 2» чи «x ≈ 1,26». */
  Core.eq = function (name, v) { return name + (!isFinite(v) || Math.abs(v) >= 1e15 || exact(v) ? ' = ' : ' ≈ ') + Core.num(v); };

  /* ---------- Нулі функції ----------
     Plot.roots знаходить, де графік переходить через вісь. Учневі важать ще й місця, де він
     її лише торкається ((3x − 1)² = 0), і край області визначення (√(x − 2) = 0). */

  function flat(f, x) { var v = f(x); return isFinite(v) ? Math.abs(v) : NaN; }

  /** Те саме число, але без похибки пошуку: 0,333333333333 → 1/3. */
  function snapped(x) { var r = ratio(x, 60); return r ? r[0] / r[1] : x; }

  /** Край області визначення біля x: √(x² − 2) починається в √2, а пошук дав 1,414213562373 — там ще нічого немає. */
  function edge(f, x) {
    var good = x + 1e-11, bad = x - 1e-11;
    if (isNaN(flat(f, good))) { bad = good; good = x - 1e-11; }
    for (var k = 0; k < 50; k++) { var m = (good + bad) / 2; if (isNaN(flat(f, m))) bad = m; else good = m; }
    return good;
  }

  /** Де саме нуль біля знайденого місця x; NaN — це розрив чи стрибок, а не нуль. h — відстань до сусідів. */
  function zeroAt(f, x, h) {
    var at = snapped(x);
    if (isNaN(flat(f, at)) && !ratio(x, 60)) at = edge(f, x);
    return flat(f, at) <= 1e-5 * Math.max(flat(f, at - h) || 0, flat(f, at + h) || 0) ? at : NaN;
  }

  /** Дно ями |f| між l і r. Останні знаки дає симетрія: зліва й справа від дна функція однакова. */
  function bottom(f, l, r) {
    var e = (r - l) / 16, a = l + e, b = r - e;
    function tilt(x) { return flat(f, x + e) - flat(f, x - e); }
    if (!(tilt(a) < 0 && tilt(b) > 0)) return NaN;
    for (var k = 0; k < 60; k++) { var m = (a + b) / 2; if (tilt(m) < 0) a = m; else b = m; }
    return (a + b) / 2;
  }

  function touches(f, a, b) {
    var n = 1600, h = (b - a) / n, out = [];
    for (var i = 1, p = flat(f, a), q = flat(f, a + h); i < n; i++) {
      var next = flat(f, a + h * (i + 1));
      if (q <= p && q <= next) {
        var x = bottom(f, a + h * (i - 1), a + h * (i + 1));
        if (flat(f, x) <= 1e-9 * Math.max(p, next) + 1e-15) out.push(x);
      }
      p = q; q = next;
    }
    return out;
  }

  /** Нулі f на [a, b] за зростанням. Розривів і стрибків серед них немає. */
  Core.zeros = function (f, a, b) {
    var h = (b - a) / 4000;
    return Plot.roots(f, a, b).map(function (r) { return zeroAt(f, r.x, h); }).filter(isFinite)
      .concat(touches(f, a, b).map(snapped)).sort(function (x, y) { return x - y; })
      .filter(function (x, i, all) { return !i || x - all[i - 1] > (b - a) * 1e-6; });
  };

  /* ---------- Підписи: кожен біля своєї точки, але не на сусідові ---------- */

  var WAYS = { n: [0, -1], ne: [1, -1], nw: [-1, -1], e: [1, 0], w: [-1, 0], se: [1, 1], sw: [-1, 1], s: [0, 1], c: [0, 0] };
  var ORDER = ['n', 'ne', 'nw', 'e', 'w', 'se', 'sw', 's'];

  /** Лівий верхній кут підпису l, коли він стоїть з боку way від точки: впритул чи (far) далі на свою висоту. */
  function corner(l, way, far) {
    var d = WAYS[way], g = l.gap * (d[0] && d[1] ? 0.7 : 1) + far * l.h;
    return { x: l.x + d[0] * g - l.w * (1 - d[0]) / 2, y: l.y + d[1] * g - l.h * (1 - d[1]) / 2, w: l.w, h: l.h, way: way + (far || '') };
  }

  function common(a, b) {
    return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  }

  /** Чи обидві координати a і b — по один бік від проміжку [lo, hi]. */
  function beside(a, b, lo, hi) { return Math.max(a, b) <= lo || Math.min(a, b) >= hi; }
  /** Скільки пікселів відрізка AB лежить у прямокутнику. */
  function crossing(q, A, B) {
    if (beside(A[0], B[0], q.x, q.x + q.w) || beside(A[1], B[1], q.y, q.y + q.h)) return 0;
    var t0 = 0, t1 = 1, d = [B[0] - A[0], B[1] - A[1]], lo = [q.x, q.y], hi = [q.x + q.w, q.y + q.h];
    for (var i = 0; i < 2; i++) {
      if (!d[i]) { if (A[i] <= lo[i] || A[i] >= hi[i]) return 0; continue; }
      var u = (lo[i] - A[i]) / d[i], v = (hi[i] - A[i]) / d[i];
      t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
    }
    return t1 > t0 ? (t1 - t0) * Math.hypot(d[0], d[1]) : 0;
  }

  /** Місця, які пробуємо, — від найкращого: куди просить сцена, назовні від фігури, угорі; тісно — далі від точки.
      cost — наскільки місце гірше за найкраще. */
  function wishes(l) {
    if (l.spots) return [].concat.apply([], l.spots.map(function (s) { return around(Object.assign({}, l, s), 1); }));
    return l.at === 'c' || l.soft ? [corner(l, l.at || 'n', 0)] : around(l, 3);
  }
  function around(l, rings) {
    var d = l.dir || (l.at && WAYS[l.at]), k = d ? Math.hypot(d[0], d[1]) || 1 : 1;
    function turn(way) { var w = WAYS[way]; return -(w[0] * d[0] + w[1] * d[1]) / k / Math.hypot(w[0], w[1]); }
    var sides = d ? ORDER.slice().sort(function (a, b) { return turn(a) - turn(b); }) : ORDER, list = [];
    for (var far = 0; far < rings; far++) sides.forEach(function (way) { list.push(Object.assign(corner(l, way, far), { cost: 14 * list.length })); });
    return list;
  }
  /** Наскільки шкода, що підпис перескочив: стояв (was) з іншого боку, а назва лінії — деінде. */
  function hop(l, q) { return !l.was ? 0 : l.spots ? Math.min(40, Math.hypot(q.x - l.was.x, q.y - l.was.y)) : q.way === l.was.way ? 0 : 30; }

  /**
   * Де стати підписам. list — { x, y: точка (або spots — кілька точок лінії, на вибір), w, h: розмір, gap: відступ,
   * at: бік ('c' — по центру, нерухомо), dir: куди відсунути, soft: число на осі — зникає, коли заважає,
   * was: де стояв, — без потреби не стрибає }; box — вікно { l, t, r, b }; lines — [[A, B], …], яких краще не закривати.
   * → { x, y, way } (лівий верхній кут) чи null — не видно.
   */
  Core.spread = function (list, box, lines, taken) {
    taken = (taken || []).slice();
    var frame = { x: box.l, y: box.t, w: box.r - box.l, h: box.b - box.t }, out = [];
    function inside(p) { return p.x >= box.l - 1 && p.x <= box.r + 1 && p.y >= box.t - 1 && p.y <= box.b + 1; }
    function hits(q) { return taken.reduce(function (s, t) { var c = common(q, t); return s + (c && c + 120); }, 0); }
    /** Ціна місця; уже дорожче за найкраще знайдене (least) — лінії можна не рахувати. */
    function price(q, least) {
      var c = q.cost + 2 * hits(q) + 3 * (q.w * q.h - common(q, frame));
      return c >= least ? c : c + 6 * lines.reduce(function (s, L) { return s + crossing(q, L[0], L[1]); }, 0);
    }
    function best(l) {
      var all = wishes(l), least = Infinity, q = all[0];
      if (all.length === 1) return l.soft && (hits(q) || common(q, frame) < l.w * l.h - 0.5) ? null : q;
      all.forEach(function (p) { var c = price(p, least) + hop(l, p); if (c < least) { least = c; q = p; } });
      q.x = Math.max(box.l, Math.min(box.r - q.w, q.x)); q.y = Math.max(box.t, Math.min(box.b - q.h, q.y));
      return q;
    }
    function turn(l) { return l.at === 'c' ? 0 : l.soft ? 3 : l.spots ? 2 : 1; }
    list.map(function (l, i) { return i; }).sort(function (i, j) { return turn(list[i]) - turn(list[j]) || i - j; }).forEach(function (i) {
      out[i] = (list[i].spots || [list[i]]).some(inside) ? best(list[i]) : null;
      if (out[i]) taken.push(out[i]);
    });
    return out;
  };

  if (typeof window !== 'undefined') {
    window.SceneCore = Core;
    window.ARGS = {};                              // сцени бібліотеки (tools/trainer/scenes) працюють і без параметрів
  }
  if (typeof THREE === 'undefined' || typeof document === 'undefined' || !document.getElementById('sc-root')) return;

  /* ============================================================
     Малювання (three.js)
     ============================================================ */

  function div(cls, tag) {
    var e = document.createElement(tag || 'div');
    e.className = cls;
    root.appendChild(e);
    return e;
  }

  var root = document.getElementById('sc-root');
  var core = new Core();
  var calm = !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0xffffff, 1);
  root.appendChild(renderer.domElement);

  var labelsEl = div('sc-labels'), captionEl = div('sc-caption'), boardEl = div('sc-board'), panel = div('sc-panel');
  var homeBtn = div('sc-btn sc-home', 'button'), followBtn = div('sc-btn sc-follow', 'button');
  homeBtn.innerHTML = '↺<span>На початок</span>';
  homeBtn.setAttribute('aria-label', 'На початок');
  followBtn.textContent = 'До вчителя';
  homeBtn.hidden = followBtn.hidden = boardEl.hidden = true;

  var scene = new THREE.Scene();
  // світло мʼяке з двох боків: поверхня читається, а не чорніє з тіньового боку
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe3f0, 1.6));
  var sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(6, -4, 10);
  scene.add(sun);
  var back = new THREE.DirectionalLight(0xffffff, 0.6);
  back.position.set(-6, 5, -4);
  scene.add(back);
  var built = new THREE.Group();
  scene.add(built);

  var build = null, dirty = false, smooth = false, page = false;
  var fresh = true;                                // перший кадр — обкладинка для дошки

  function post(msg) { try { parent.postMessage(msg, '*'); } catch (e) {} }

  /* Намальоване: things — обʼєкти, labels — підписи, paths і dots — лінії й точки, яких підписи обминають,
     solids — непрозорі тіла, live — що перерахувати щокадру, shown — точки, за якими сцена з fit вибирає вікно. */
  function pile(from) {
    return ['things', 'labels', 'paths', 'dots', 'solids', 'live', 'shown'].reduce(function (o, k) { o[k] = from ? from[k].slice() : []; return o; }, {});
  }
  var now = pile();

  /** Між $…$ — формула (степені, корені, дроби набрано), решта — слова, у яких дріб теж із рискою.
      Знак U+2060 тримає кому після формули в тому самому рядку. */
  function rich(text) {
    return String(text == null ? '' : text).split(/\$([^$]+)\$/).map(function (t, i) {
      return i % 2 ? '<span class="sc-f">' + slanted(Frac.html(neat(t), { strict: true })) + '</span>\u2060' : Frac.html(t);
    }).join('');
  }
  var NEAT = [[/sqrt/g, '√'], [/<=/g, '≤'], [/>=/g, '≥'], [/!=/g, '≠'], [/-/g, '−'], [/\*/g, '·']];
  function neat(t) { return NEAT.reduce(function (s, r) { return s.replace(r[0], r[1]); }, t); }
  /** Літери у формулі — похилі, назви функцій — прямі. */
  function slanted(html) {
    return html.replace(/(<[^>]*>|&[a-z#0-9]+;|(?:arc)?(?:sin|cos|tg|ctg)|l[ng]|log|НСД)|[A-Za-zα-ω]+/g, function (m, keep) { return keep ? m : '<i>' + m + '</i>'; });
  }

  /* ---------- Що видно ----------
     want — чого просить сцена; base — як воно лягає у вікно саме цього розміру; look — що людина змінила сама
     (k — збільшення, x y z — зсув, th ph — поворот). Тож вікно поширшало чи креслення виросло — а вигляд лишається її. */

  var mode = '3d';
  var cam3 = new THREE.PerspectiveCamera(45, 1, 0.05, 2000);
  var cam2 = new THREE.OrthographicCamera(-10, 10, 6, -6, -100, 100);
  var camera = cam3;
  var want = {}, look = {}, base = {};
  var usesWindow = false, capH = 0, capW = 0;

  function begin() { look = { k: 1, x: 0, y: 0, z: 0, th: want.th, ph: want.ph }; }
  function looked() { return [look.k - 1, look.x, look.y, look.z, look.th - want.th, look.ph - want.ph].some(function (d) { return Math.abs(d) > 1e-6; }); }

  function winW() { return root.clientWidth || 1; }
  function winH() { return root.clientHeight || 1; }

  /** Скільки вікна зайняли підпис угорі й повзунки внизу — разом із відступами від краю. */
  function headH() { return captionEl.innerHTML ? captionEl.offsetHeight : 0; }
  function footH() { return panel.children.length ? panel.offsetHeight + 8 : 0; }

  /** Вільне місце між ними. Підпис буває то коротший, то довший — креслення під ним не стрибає. */
  function free() {
    var W = winW(), pad = want.pad;
    if (W !== capW) { capW = W; capH = 0; }
    capH = Math.max(capH, headH());
    return { l: pad[0], r: W - pad[0], t: capH + pad[1], b: Math.max(capH + pad[1] + 40, winH() - footH() - pad[2]) };
  }

  /** Межі того, що накреслено: [[xmin, xmax], [ymin, ymax], [zmin, zmax]]. */
  function extent() {
    var P = now.shown.length ? now.shown : [new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)];
    return ['x', 'y', 'z'].map(function (k) {
      return P.reduce(function (m, p) { return [Math.min(m[0], p[k]), Math.max(m[1], p[k])]; }, [Infinity, -Infinity]);
    });
  }
  function mid(r) { return (r[0] + r[1]) / 2; }

  function frame2() {
    var W = winW(), H = winH(), E = want.x ? [want.x, want.y] : extent(), x = E[0], y = E[1];
    var A = want.fit ? free() : { l: 0, t: 0, r: W, b: H };
    var sx = (A.r - A.l) / (x[1] - x[0] || 1), sy = (A.b - A.t) / (Math.abs(y[1] - y[0]) || 1);
    if (!want.stretch) sx = sy = Math.min(sx, sy);
    return { sx: sx, sy: sy, cx: mid(x) - ((A.l + A.r) / 2 - W / 2) / sx, cy: mid(y) + ((A.t + A.b) / 2 - H / 2) / sy };
  }

  var TAN = Math.tan(cam3.fov * Math.PI / 360);
  var ROUND = [];
  for (var turn = 0; turn < 24; turn++) ROUND.push(turn * Math.PI / 12);
  /** Звідки все креслення вміщається у вільне місце A, хоч як його крутять довкола вертикальної осі;
      довгому ряду (fit: 'front') досить початкового погляду й теперішнього — так він удвічі більший. */
  function distance(c, A) {
    if (want.fit !== 'front') return away(c, A, look.ph, ROUND);
    return Math.max(away(c, A, want.ph, [want.th]), away(c, A, look.ph, [look.th]));
  }
  /** Відстань, з якої видно всі точки, коли дивимось під нахилом ph з кожного з боків sides.
      Креслення займає не більше за 53° ширини: ближче — і куби по краях перекошені. */
  function away(c, A, ph, sides) {
    var F = winH() / 2 / TAN, X = Math.min((A.r - A.l) / 2, 0.5 * F), Y = (A.b - A.t) / 2, s = Math.sin(ph), k = Math.cos(ph), r = 0.01;
    now.shown.forEach(function (p) {
      var z = p.z - c.z;
      sides.forEach(function (th) {
        var x = (p.y - c.y) * Math.cos(th) - (p.x - c.x) * Math.sin(th), y = (p.x - c.x) * Math.cos(th) + (p.y - c.y) * Math.sin(th);      // y — до ока
        r = Math.max(r, y * s + z * k + F * Math.max(Math.abs(x) / X, Math.abs(z * s - y * k) / Y));
      });
    });
    return r;
  }
  function frame3() {
    if (!want.fit) return { c: want.target, r: want.r, dx: 0, dy: 0 };
    var A = free(), c = new THREE.Vector3().fromArray(extent().map(mid));
    return { c: c, r: distance(c, A), dx: winW() / 2 - (A.l + A.r) / 2, dy: winH() / 2 - (A.t + A.b) / 2 };
  }

  function place() {
    if (mode === '2d') place2(); else place3();
    camera.updateMatrixWorld();
  }
  function place2() {
    base = frame2();
    var w = winW() / (base.sx * look.k) / 2, h = winH() / (base.sy * look.k) / 2, x = base.cx + look.x, y = base.cy + look.y;
    cam2.left = x - w; cam2.right = x + w; cam2.top = y + h; cam2.bottom = y - h;
    cam2.position.set(0, 0, 50); cam2.up.set(0, 1, 0); cam2.lookAt(0, 0, 0);
    cam2.updateProjectionMatrix();
    px.scale.value = base.sx * look.k;
  }
  function place3() {
    base = frame3();
    var r = base.r / look.k, sp = Math.sin(look.ph), W = winW(), H = winH(), t = target();
    cam3.position.set(t.x + r * sp * Math.cos(look.th), t.y + r * sp * Math.sin(look.th), t.z + r * Math.cos(look.ph));
    cam3.up.set(0, 0, 1);                          // вісь Z — вгору, як у підручнику
    cam3.lookAt(t);
    cam3.aspect = W / H;
    if (base.dx || base.dy) cam3.setViewOffset(W, H, base.dx, base.dy, W, H); else cam3.clearViewOffset();
    cam3.updateProjectionMatrix();
    px.scale.value = H / 2 / TAN / r;
  }
  function target() { return new THREE.Vector3(base.c.x + look.x, base.c.y + look.y, base.c.z + look.z); }

  /* Вигляд для другого вікна. Сцена з fit сама стає по вікну, тож їде лише те, що змінила людина;
     решта — місце й відстань як є: так їх памʼятають дошки. */
  function origin() { return want.fit ? new THREE.Vector3() : mode === '2d' ? new THREE.Vector3(base.cx, base.cy, 0) : base.c; }
  function reach() { return want.fit ? 1 : mode === '2d' ? winH() / base.sy : base.r; }
  function camState() {
    var o = origin(), t = [o.x + look.x, o.y + look.y, o.z + look.z];
    if (mode === '2d' && !want.fit) return { p: [t[0], t[1], reach() / look.k], t: [0, 0, 0], z: 1 };
    return { p: [want.fit ? look.k : reach() / look.k, look.th, look.ph], t: t, z: 1 };
  }
  function useCam(c) {
    var p = c.p.map(function (v) { return number(v, 0); }), t = c.t.map(function (v) { return number(v, 0); }), flat = mode === '2d' && !want.fit;
    place();
    var o = origin(), size = flat ? p[2] : p[0], at = flat ? [p[0], p[1], 0] : t;
    if (!(size > 0)) size = want.fit ? 1 : 12;
    look = { k: zoom(want.fit ? size : reach() / size), x: at[0] - o.x, y: at[1] - o.y, z: at[2] - o.z, th: flat ? want.th : p[1], ph: flat ? want.ph : tilt(p[2]) };
  }
  function zoom(k) { return Math.min(1000, Math.max(0.001, k)); }
  function tilt(ph) { return Math.min(3.1, Math.max(0.05, ph)); }

  /* ---------- Керування мишею й пальцями ---------- */

  /** Збільшити в f разів; у площині те, що під мишею, лишається під нею. */
  function scaleBy(f, e) {
    var was = look.k;
    look.k = zoom(was * f);
    if (mode !== '2d' || !e) return;
    var q = root.getBoundingClientRect(), d = 1 / was - 1 / look.k;
    look.x += (e.clientX - q.left - winW() / 2) / base.sx * d;
    look.y -= (e.clientY - q.top - winH() / 2) / base.sy * d;
  }
  function pan(dx, dy) {
    if (mode === '2d') { look.x -= dx / (base.sx * look.k); look.y += dy / (base.sy * look.k); return; }
    var m = base.r / look.k * 2 * TAN / winH(), M = cam3.matrixWorld;
    var d = new THREE.Vector3().setFromMatrixColumn(M, 0).multiplyScalar(-dx * m).addScaledVector(new THREE.Vector3().setFromMatrixColumn(M, 1), dy * m);
    look.x += d.x; look.y += d.y; look.z += d.z;
  }

  var drag = null, pinch = 0, pts = {};
  var cv = renderer.domElement;
  function spread() {
    var a = Object.keys(pts).map(function (k) { return pts[k]; });
    return a.length === 2 ? Math.max(10, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)) : 0;
  }
  cv.addEventListener('pointerdown', function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    pinch = spread();
    drag = pinch ? null : { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey || mode === '2d' };
  });
  cv.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pinch && spread()) { scaleBy(spread() / pinch); pinch = spread(); interacted(); return; }
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) pan(dx, dy); else { look.th -= dx * 0.008; look.ph = tilt(look.ph - dy * 0.008); }
    interacted();
  });
  function up(e) { delete pts[e.pointerId]; if (!spread()) pinch = 0; if (!Object.keys(pts).length) drag = null; }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  cv.addEventListener('wheel', function (e) {
    if (page && !e.ctrlKey && !e.metaKey) return;   // сторінка тренажера: колесо гортає її
    e.preventDefault();
    scaleBy(Math.exp(-e.deltaY * 0.0012), e);
    interacted();
  }, { passive: false });

  /* Людина змінила вигляд сама: репетитор — шле стан учневі; учень — відчіплюється. */
  var sendT = null;
  function interacted() {
    core.touched();
    followBtn.hidden = !core.detached;
    core.cam = camState();
    if (core.role === 'tutor' && !sendT) {
      sendT = setTimeout(function () { sendT = null; post({ type: 'state', state: core.state() }); }, 120);
    }
    redraw();
  }
  function changed() { dirty = true; interacted(); }

  followBtn.addEventListener('click', function () {
    core.detached = false;
    followBtn.hidden = true;
    post({ type: 'follow' });                     // дошка віддасть останній стан репетитора
  });
  homeBtn.addEventListener('click', function () {
    core.restart(); begin(); syncPanel(); changed();
  });

  /* ---------- Побудова ----------
     Повзунок шле події частіше, ніж екран малює, тож зміна лише ставить позначку, а будує кадр — раз.
     Старе звільняємо ПІСЛЯ кадру: інакше відеокарта викидала б і збирала наново програму ліній щоразу. */

  var kept = now, spare = {}, trash = [], ways = [];

  function clearBuilt() {
    var old = built.children.filter(function (o) { return kept.things.indexOf(o) < 0; });
    old.forEach(function (o) { built.remove(o); });
    trash = trash.concat(old);
    ways = now.labels.map(function (l) { return l.seat; });
    now.labels.slice(kept.labels.length).forEach(function (l) { (spare[l.key] = spare[l.key] || []).push(l.tag); });
    now = pile(kept);
    boardEl.hidden = true;
    usesWindow = false;
  }
  function freeTrash() {
    trash.forEach(function (o) {
      o.traverse(function (x) {
        if (x.geometry) x.geometry.dispose();
        if (x.material) (Array.isArray(x.material) ? x.material : [x.material]).forEach(function (m) { m.dispose(); });
      });
    });
    trash = [];
    for (var k in spare) spare[k].forEach(function (t) { t.el.remove(); });
    spare = {};
  }

  var builtFor = '';                               // вікно, у якому build востаннє малював
  function rebuild() {
    clearBuilt();
    dirty = false;
    builtFor = windowKey();
    if (!build) return;
    var p = core.values();
    // сцену без p.s плавно не ведемо — нема чого будувати її тридцять разів
    if (!('s' in p)) Object.defineProperty(p, 's', { get: function () { smooth = true; return core.s; }, enumerable: true });
    try { build(p); } catch (e) { showError(e); }
  }

  var errEl = null;
  function showError(e) {
    var msg = (e && e.message) ? e.message : String(e);
    if (!errEl) errEl = div('sc-error');
    errEl.textContent = 'Сцена не побудувалась:\n' + msg;
    post({ type: 'error', message: msg });
  }

  var raf = null, before = 0, sizeKey = '', marked = null;
  function redraw() { if (!raf) raf = requestAnimationFrame(frame); }

  /** Що змінив час: рух сцени й плавний крок. true — ще не все. */
  function tick(ms) {
    var dt = before ? Math.min(0.1, (ms - before) / 1000) : 0.016, run = core.playing && core.animated;
    before = ms;
    if (run) { core.time += dt; dirty = true; }
    if (!smooth || calm) core.s = core.step; else if (core.glide(dt)) dirty = run = true;
    return run;
  }

  function windowKey() { return [cam2.left, cam2.right, cam2.top, cam2.bottom].map(function (v) { return v.toPrecision(10); }).join(); }

  function resized() {
    var key = [winW(), winH()].join();
    if (key === sizeKey) return;
    sizeKey = key;
    renderer.setSize(winW(), winH(), false);       // кожен виклик стирає полотно — лише коли розмір справді інший
    px.size.value.set(winW(), winH());
  }

  function frame(ms) {
    raf = null;
    resized();
    var more = tick(ms);
    if (dirty) rebuild();
    place();
    // осі й графік тягнуться до країв вікна, а воно могло змінитись і через новий, довший підпис
    for (var k = 0; k < 4 && usesWindow && windowKey() !== builtFor; k++) { rebuild(); place(); }
    now.live.forEach(function (f) { f(); });
    renderer.render(scene, camera);
    homeBtn.hidden = !(core.moved() || looked());
    layLabels();
    freeTrash();
    homeBtn.style.bottom = boardEl.style.bottom = footH() + 8 + 'px';
    boardEl.style.top = headH() + 8 + 'px';
    if (marked) { boardEl.scrollTop = marked.offsetTop + marked.offsetHeight - boardEl.clientHeight; marked = null; }
    if (more) redraw(); else before = 0;
    if (fresh) poster();
  }
  function poster() {
    fresh = false;
    setTimeout(function () {
      try { post({ type: 'poster', url: renderer.domElement.toDataURL('image/jpeg', 0.85) }); } catch (e) {}
    }, 60);
  }

  window.addEventListener('resize', redraw);

  /* ---------- Підписи ---------- */

  var BIG = 26;                                    // найбільший напис усередині прямокутника

  /** Елемент підпису: такий самий із минулої побудови лишається — без блимання й без нового вимірювання. */
  function tagOf(html, o) {
    var key = [html, o.color, o.size, o.box].join('|'), tag = (spare[key] || []).pop();
    if (!tag) {
      tag = { el: document.createElement('div'), w: 0, h: 0 };
      tag.el.className = 'sc-label';
      if (o.box) tag.el.classList.add('sc-label--box');
      if (o.color === '#fff') tag.el.classList.add('sc-label--light');       // білим — на кольоровому: без білого сяйва
      tag.el.innerHTML = html;
      tag.el.style.color = o.color;
      if (o.size) tag.el.style.fontSize = o.size + 'px';
    }
    labelsEl.appendChild(tag.el);
    return { key: key, tag: tag };
  }

  /** Точка сцени → пікселі вікна; null — за спиною. */
  function toScreen(p) {
    var v = p.clone().project(camera);
    return v.z > 1 || v.z < -1 ? null : [(v.x + 1) / 2 * winW(), (1 - v.y) / 2 * winH()];
  }

  /** Чи затуляє точку непрозоре тіло. */
  function behind(p) {
    var way = p.clone().sub(cam3.position), far = way.length();
    return mode === '3d' && new THREE.Raycaster(cam3.position, way.normalize()).intersectObjects(now.solids, false).some(function (hit) { return hit.distance < far * 0.999; });
  }

  /** Багатокутник на екрані: [найдовша сторона, висота до неї]. */
  function girth(P) {
    var twice = 0, side = 1;
    P.forEach(function (p, i) { var q = P[(i + 1) % P.length]; twice += p[0] * q[1] - q[0] * p[1]; side = Math.max(side, Math.hypot(p[0] - q[0], p[1] - q[1])); });
    return [side, Math.abs(twice) / 2 / side];
  }
  /** Напис на тілі — посередині найбільшої на екрані грані з тих, що видно; де не вміщається — немає. */
  function onFace(l) {
    var most = 0, at = null;
    l.faces.forEach(function (F) {
      var P = F.map(toScreen), z = P.indexOf(null) < 0 ? girth(P) : [0, 0];
      if (z[0] * z[1] <= most || z[0] < l.tag.w || z[1] < 0.75 * l.tag.h || behind(middle(F))) return;
      most = z[0] * z[1]; at = toScreen(middle(F));
    });
    return at;
  }
  function seat(l) { return l.faces ? onFace(l) : l.hide && behind(l.p) ? null : toScreen(l.p); }

  /** У скільки разів зменшити напис, щоб він став у прямокутник room; 0 — замалий і для найменшого, 15 px. */
  function shrunk(l) {
    var w = l.room[0] * base.sx * look.k / l.tag.w, h = l.room[1] * base.sy * look.k / l.tag.h, k = Math.max(15 / BIG, Math.min(1, 0.84 * w, 0.66 * h));
    return k < 0.98 * w && k < 1.2 * h ? k : 0;
  }
  /** Скільки напис займає на екрані: at — [ширина, висота], null — місця йому немає. Підігнаний міряємо ще раз: літери ростуть не рівно за шрифтом. */
  function sizeLabels() {
    now.labels.forEach(function (l) { if (!l.tag.w) { l.tag.w = l.tag.el.offsetWidth; l.tag.h = l.tag.el.offsetHeight; l.tag.at = [l.tag.w, l.tag.h]; } });
    now.labels.filter(function (l) {
      var k = l.room ? shrunk(l) : 1, same = l.tag.k === k;
      l.tag.k = k;
      if (!l.room || same) return false;
      l.tag.at = null;
      l.tag.el.hidden = !k;
      l.tag.el.style.fontSize = BIG * k + 'px';
      return k;
    }).forEach(function (l) { l.tag.at = [l.tag.el.offsetWidth, l.tag.el.offsetHeight]; });
  }

  function layLabels() {
    sizeLabels();
    var W = winW(), H = winH(), list = now.labels.map(function (l, i) {
      var z = l.tag.at, q = (z && !l.along && seat(l)) || [-1e6, 0], o = l.from && toScreen(l.from);
      return { x: q[0], y: q[1], spots: l.along && stops(l.along), w: z ? z[0] : 0, h: z ? z[1] : 0, gap: l.gap, at: l.at, soft: l.soft, was: ways[i], dir: o ? [q[0] - o[0], q[1] - o[1]] : l.dir };
    });
    var taken = [{ x: 0, y: 0, w: W, h: headH() }, { x: 0, y: H - footH(), w: W, h: footH() }];
    if (!homeBtn.hidden) taken.push({ x: W - 10 - homeBtn.offsetWidth, y: H - footH() - 8 - homeBtn.offsetHeight, w: homeBtn.offsetWidth, h: homeBtn.offsetHeight });
    Core.spread(list, { l: 3, t: 3, r: W - 3, b: H - 3 }, linesOnScreen(), taken).forEach(function (q, i) {
      var l = now.labels[i];
      l.tag.el.hidden = !q;
      if (!q) return;
      l.seat = q;
      l.tag.el.style.left = q.x.toFixed(1) + 'px';
      l.tag.el.style.top = q.y.toFixed(1) + 'px';
    });
  }
  /** Місця вздовж ліній, де може стати їхня назва: на вільній частині вікна, рівномірно, не більше за 24. */
  function stops(lines) {
    var out = [], top = headH() + 4, low = winH() - footH() - 4, right = winW() - 6;
    lines.forEach(function (P) {
      var left = 0;
      P.map(toScreen).reduce(function (a, b) {
        var d = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
        for (; d && left <= d; left += Math.max(14, d / 200)) out.push({ x: a[0] + (b[0] - a[0]) * left / d, y: a[1] + (b[1] - a[1]) * left / d });
        left = Math.max(0, left - d);
        return b;
      });
    });
    out = out.filter(function (s) { return s.x > 6 && s.x < right && s.y > top && s.y < low; });
    var k = Math.ceil(out.length / 24);
    return out.filter(function (s, i) { return i % k === 0; });
  }
  function linesOnScreen() {
    var out = [];
    now.paths.forEach(function (P) {
      for (var i = 1, a = toScreen(P[0]); i < P.length; i++) { var b = toScreen(P[i]); if (a && b) out.push([a, b]); a = b; }
    });
    now.dots.forEach(function (p) { var q = toScreen(p); if (q) out.push([[q[0] - 5, q[1]], [q[0] + 5, q[1]]]); });
    return out;
  }

  /* ---------- Панель: повзунки, кроки, «пуск» ---------- */

  /** Значення повзунка: як каже сцена (show); інакше десятковим, а для кроку на зразок 1/3 — дробом. */
  function said(d) {
    if (d.show) return rich(d.show(d.value));
    for (var n = 0; n < 4; n++) if (near(d.step * Math.pow(10, n), Math.round(d.step * Math.pow(10, n)))) return decimal(d.value, n);
    return Frac.html(Core.num(d.value));
  }

  function slider(name) {
    var d = core.params[name], row = document.createElement('label'), t = document.createElement('span'), r = document.createElement('input'), b = document.createElement('b');
    row.className = 'sc-slider';
    t.innerHTML = rich(d.label);
    r.type = 'range'; r.min = d.min; r.max = d.max; r.step = d.step;
    row._sync = function () { r.value = d.value; b.innerHTML = said(d); };
    row._sync();
    // браузер округлює: 0.6667 замість 2/3 — беремо рівно крок
    r.addEventListener('input', function () {
      core.setParam(name, Math.round((d.min + Math.round((r.value - d.min) / d.step) * d.step) * 1e12) / 1e12 + 0);
      b.innerHTML = said(d);
      changed();
    });
    [t, r, b].forEach(function (e) { row.appendChild(e); });
    return row;
  }

  function button(text, press) {
    var b = document.createElement('button');
    b.className = 'sc-btn'; b.textContent = text;
    b.addEventListener('click', press);
    return b;
  }

  function stepper() {
    var box = document.createElement('div'), lab = document.createElement('span');
    function go(d) { return function () { core.setStep(core.step + d); box._sync(); changed(); }; }
    var prev = button('◀', go(-1)), next = button('▶', go(1));
    box.className = 'sc-steps';
    prev.setAttribute('aria-label', 'Попередній крок'); next.setAttribute('aria-label', 'Наступний крок');
    box._sync = function () {
      prev.disabled = core.step <= 0; next.disabled = core.step >= core.stepTitles.length - 1;
      lab.innerHTML = 'Крок ' + (core.step + 1) + ' з ' + core.stepTitles.length + ' · ' + rich(core.stepTitles[core.step]);
    };
    box._sync();
    [prev, lab, next].forEach(function (e) { box.appendChild(e); });
    return box;
  }

  function player() {
    var b = button('', function () { core.playing = !core.playing; b._sync(); changed(); });
    b._sync = function () { b.textContent = core.playing ? '❚❚ Пауза' : '▶ Пуск'; };
    b._sync();
    return b;
  }

  function renderPanel() {
    panel.innerHTML = '';
    core.order.forEach(function (name) { panel.appendChild(slider(name)); });
    if (core.stepTitles.length > 1) panel.appendChild(stepper());
    if (core.animated) panel.appendChild(player());
    // три повзунки з назвою-літерою — в один рядок і у вузькому вікні: більше місця кресленню
    panel.classList.toggle('sc-panel--tight', core.order.length === 3 && core.order.every(function (k) { return core.params[k].label.replace(/\$/g, '').length === 1; }));
  }

  function syncPanel() {
    Array.prototype.forEach.call(panel.children, function (c) { if (c._sync) c._sync(); });
  }

  /* ============================================================
     Лінії, точки й стрілки сталої товщини на екрані
     ============================================================
     Лінія WebGL завжди завтовшки 1 піксель — із відстані її не видно. Тож кожен відрізок —
     прямокутник, який відеокарта сама ставить уздовж нього: товщина в пікселях, кінці круглі. */

  var INK = '#17163A', AXIS = '#7E90AE';
  var px = { size: { value: new THREE.Vector2(1, 1) }, scale: { value: 1 }, soft: { value: 1 / dpr } };       // одні на всі лінії

  // точку за спиною глядача переносимо на його площину — інакше лінія перевернеться
  var ENDS = 'vec4 A = modelViewMatrix * vec4(a, 1.0), B = modelViewMatrix * vec4(b, 1.0); vec2 D = d;\n' +
    'if (projectionMatrix[2][3] < -0.5) { float z = -0.06;\n' +
    '  if (A.z > z && B.z > z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
    '  if (A.z > z) { float t = (z - B.z) / (A.z - B.z); A = mix(B, A, t); D.x = mix(d.y, d.x, t); }\n' +
    '  if (B.z > z) { float t = (z - A.z) / (B.z - A.z); B = mix(A, B, t); D.y = mix(d.x, d.y, t); } }\n' +
    'vec4 P = projectionMatrix * A, Q = projectionMatrix * B; vec2 half_ = size * 0.5, p = P.xy / P.w * half_, q = Q.xy / Q.w * half_;\n' +
    'float len = distance(p, q); vec2 t = len > 0.001 ? (q - p) / len : vec2(1.0, 0.0), n = vec2(-t.y, t.x);\n';

  // на екран їде v, помножене на w: так перспектива не викривить пікселів
  var LINE_V = 'attribute vec3 a, b; attribute vec2 d; uniform vec2 size; uniform float width, cut; varying vec4 v; varying vec2 run;\nvoid main() {\n' + ENDS +
    'float c = min(cut, len * 0.6); q -= t * c; len -= c; Q.xy = q / half_ * Q.w;\n' +
    'float h = width * 0.5 + 1.0, end = position.x; vec4 at = end < 0.5 ? P : Q; vec2 off = (t * (end * 2.0 - 1.0) + n * position.y) * h;\n' +
    'gl_Position = vec4(at.xy + off / half_ * at.w, at.zw);\n' +
    'v = vec4(end < 0.5 ? -h : len + h, position.y * h, len, 1.0) * at.w; run = D * at.w; }';
  var LINE_F = 'uniform vec3 color; uniform float width, scale, soft, alpha, local; uniform vec2 dash; varying vec4 v; varying vec2 run;\nvoid main() {\n' +
    'float along = v.x / v.w, len = v.z / v.w, past = max(max(-along, along - len), 0.0);\n' +
    'if (dash.x > 0.0) {\n' +
    '  float s = local > 0.5 ? along : mix(run.x, run.y, clamp(along / max(len, 0.001), 0.0, 1.0)) / v.w * scale, m = mod(s, dash.x + dash.y);\n' +
    '  past = max(past, m > dash.x ? min(m - dash.x, dash.x + dash.y - m) : 0.0); }\n' +
    'float k = clamp((width * 0.5 - length(vec2(past, v.y / v.w))) / soft + 0.5, 0.0, 1.0);\n' +
    'if (k < 0.01) discard;\n' +
    'gl_FragColor = vec4(color, alpha * k);\n#include <colorspace_fragment>\n}';
  var HEAD_V = 'uniform vec3 a, b; uniform vec2 size; uniform float head;\nvoid main() { vec2 d = vec2(0.0);\n' + ENDS +
    'float k = min(head, len * 0.8); vec2 at = q - t * k * position.x + n * k * 0.4 * position.y; gl_Position = vec4(at / half_ * Q.w, Q.zw); }';
  var HEAD_F = 'uniform vec3 color;\nvoid main() { gl_FragColor = vec4(color, 1.0);\n#include <colorspace_fragment>\n}';
  // точка: кружок із білим обідком, щоб не зливалась із лінією; порожня — кільце
  var DOT_V = 'uniform vec2 size; uniform float r; varying vec2 v;\nvoid main() { vec4 c = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);\n' +
    'v = position.xy * (r + 3.0); gl_Position = c + vec4(v / (size * 0.5) * c.w, -0.0004 * c.w, 0.0); }';
  var DOT_F = 'uniform vec3 color; uniform float r, soft, open; varying vec2 v;\nvoid main() { float d = length(v), k = clamp((r + 1.6 - d) / soft + 0.5, 0.0, 1.0);\n' +
    'if (k < 0.01) discard;\nfloat white = max(clamp((d - r) / soft + 0.5, 0.0, 1.0), open * clamp((r - 2.4 - d) / soft + 0.5, 0.0, 1.0));\n' +
    'gl_FragColor = vec4(mix(color, vec3(1.0), white), k);\n#include <colorspace_fragment>\n}';

  function col(c, d) { return new THREE.Color(c || d || '#4B3FDB'); }
  function vec(p) { return new THREE.Vector3(+p[0] || 0, +p[1] || 0, +(p[2] || 0)); }
  function arr(v) { return [v.x, v.y, v.z]; }
  function add(o) { built.add(o); now.things.push(o); return o; }
  var quiet = false;
  /** Осі, сітка, графік через усе вікно: за ними вікна не вибираємо. */
  function quietly(draw) { var was = quiet; quiet = true; draw(); quiet = was; }
  function see(p) { if (!quiet) now.shown.push(p); return p; }

  function shader(vertex, fragment, own, o) {
    var solid = mode === '3d', far = o.far, U = { size: px.size, scale: px.scale, soft: px.soft };
    for (var k in own) U[k] = { value: own[k] };
    // у просторі край лінії згладжує покриття: напівпрозорий край із глибиною вигризав би сусідній відрізок
    var m = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: U, transparent: !solid || !!o.top, alphaToCoverage: solid && !o.top, side: THREE.DoubleSide,
      depthTest: solid && !o.top, depthWrite: solid && !far, depthFunc: far ? THREE.GreaterDepth : THREE.LessEqualDepth });
    m.color = own.color;
    return m;
  }
  /* Порядок у просторі: непрозорі тіла → лінії → прозорі грані → точки. Лінія пише глибину, тож грань перед нею
     її притінить, а грань за нею — ні. На площині — в тому порядку, як у коді, лише сітка завжди під усім. */
  function drawn(g, m, order) {
    var x = new THREE.Mesh(g, m);
    x.frustumCulled = false;
    x.renderOrder = mode === '3d' ? order : Math.min(0, order + 1);
    return add(x);
  }

  function numbers(g, name, list, size) { g.setAttribute(name, new THREE.Float32BufferAttribute(list, size)); return g; }

  /** Ламана P (apart — окремі відрізки парами точок) → по прямокутнику на відрізок. */
  function strip(P, apart) {
    var g = new THREE.InstancedBufferGeometry(), n = apart ? P.length / 2 : P.length - 1;
    numbers(g, 'position', [0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3).setIndex([0, 1, 2, 0, 2, 3]);
    [['a', 3], ['b', 3], ['d', 2]].forEach(function (k) { g.setAttribute(k[0], new THREE.InstancedBufferAttribute(new Float32Array(n * k[1]), k[1])); });
    g.instanceCount = n;
    return fill(g, P, apart);
  }
  function fill(g, P, apart) {
    var T = g.attributes, run = 0, skew = mode === '2d' ? base.sy / base.sx : 1;
    for (var i = 0; i < g.instanceCount; i++) {
      var p = P[apart ? 2 * i : i], q = P[apart ? 2 * i + 1 : i + 1], len = Math.hypot(q.x - p.x, (q.y - p.y) * skew, q.z - p.z);
      p.toArray(T.a.array, 3 * i); q.toArray(T.b.array, 3 * i);
      T.d.array[2 * i] = run; T.d.array[2 * i + 1] = run = run + len;
    }
    T.a.needsUpdate = T.b.needsUpdate = T.d.needsUpdate = true;
    return g;
  }

  function dashes(o, far) {
    if (far) return new THREE.Vector2(4, 6);
    var d = o.dash ? Math.max(2, o.dash * px.scale.value) : 7;       // dash — в одиницях креслення, як у старих сценах
    return o.dashed ? new THREE.Vector2(d, d) : new THREE.Vector2(0, 0);
  }

  /** Лінія по точках P (THREE.Vector3). through — затулене тілом видно пунктиром. */
  function lineOf(P, o, dflt, apart) {
    var g = strip(P, apart), c = col(o.color, dflt), w = o.width || 2.4;
    function one(far) {
      return drawn(g, shader(LINE_V, LINE_F, { color: c, width: far ? w * 0.75 : w, alpha: o.opacity == null ? 1 : o.opacity, cut: o.cut || 0, dash: dashes(o, far), local: apart || P.length < 3 ? 1 : 0 }, { far: far }), o.ghost ? -2 : -1);
    }
    if (!o.ghost) remember(P, apart);
    if (o.through && mode === '3d') one(true);
    return one(false);
  }
  /** Підписи обминають лінії; довгу криву памʼятаємо рідше. */
  function remember(P, apart) {
    if (apart) { for (var i = 0; i < P.length; i += 2) now.paths.push([P[i], P[i + 1]]); return; }
    var k = Math.ceil(P.length / 120);
    now.paths.push(P.filter(function (p, i) { return i % k === 0 || i === P.length - 1; }));
  }

  /* ============================================================
     Команди для коду сцени (S)
     ============================================================ */

  var S = { THREE: THREE, num: Core.num, eq: Core.eq, zeros: Core.zeros,
    colors: { violet: '#4B3FDB', blue: '#1358F5', green: '#17B26A', red: '#E5484D', amber: '#F79009', ink: INK } };

  /** Поля довкола креслення з fit: [збоку, вгорі, внизу] у пікселях. */
  function padded(p) { p = p || [26, 22]; return [p[0], p[1], p[2] == null ? p[1] : p[2]]; }

  /** o: camera, target — звідки й куди дивимось; fit — віддалитись так, щоб усе накреслене вмістилось
      (true — з будь-якого боку; 'front' — для довгого ряду: лише з того, звідки дивимось); pad — поля. */
  S.view3d = function (o) {
    o = o || {}; mode = '3d'; camera = cam3;
    var c = o.camera || [7, 6, 5], t = vec(o.target || [0, 0, 0]), d = vec(c).sub(t), r = Math.max(0.5, d.length());
    want = { fit: o.fit, pad: padded(o.pad), target: t, r: r, th: Math.atan2(d.y, d.x), ph: Math.acos(Math.min(1, Math.max(-1, d.z / r))) };
    begin();
  };

  /** x, y — що має бути видно цілим; fit — між підписом і повзунками (без x і y — за самим кресленням); stretch — свій масштаб по кожній осі. */
  S.view2d = function (o) {
    o = o || {}; mode = '2d'; camera = cam2;
    want = { fit: !!o.fit, pad: padded(o.pad), x: o.x || (o.fit && !o.y ? null : [-10, 10]), y: o.y || [-6, 6], stretch: !!o.stretch, th: 0, ph: 1 };
    begin();
  };

  /** Видима частина площини: { x0, x1, y0, y1 — межі, down, up — без підпису й повзунків, sx, sy — пікселів в одиниці }.
      Пересунули — build будує наново. */
  S.window = function () {
    usesWindow = true;
    var sy = base.sy * look.k;
    return { x0: cam2.left, x1: cam2.right, y0: cam2.bottom, y1: cam2.top, down: cam2.bottom + footH() / sy, up: cam2.top - headH() / sy, sx: base.sx * look.k, sy: sy };
  };

  /** Ці точки теж мають вміститись у вікно (для fit). */
  S.fit = function (points) { points.map(vec).forEach(see); };

  S.caption = function (text) { captionEl.innerHTML = rich(text); };

  S.param = function (name, o) { return core.param(name, o); };

  S.steps = function (titles) { core.stepTitles = (titles || []).map(String); core.setStep(core.step); };

  S.animate = function (on) { core.animated = on !== false; if (on === 'play') core.playing = core.auto = true; };

  S.build = function (fn) { build = typeof fn === 'function' ? fn : null; };

  /** Наскільки пройдено крок k → k + 1: 0 … 1. S.part(p.s, 0) — перехід від першого кроку до другого. */
  S.part = function (s, k) { return Math.min(1, Math.max(0, s - k)); };
  /** Між a і b: t = 0 — a, t = 1 — b. */
  S.mix = function (a, b, t) { return a + (b - a) * t; };

  /** o: color, size, gap; де стояти: at ('c' — по центру, 'n', 'se' …), dir — [dx, dy] у пікселях, from — назовні від цієї точки;
      soft — зникає, коли заважає; hide — зникає за тілом; faces — грані тіла (THREE.Vector3), на одній із яких стояти;
      room — [ширина, висота] місця в одиницях креслення: напис такий великий, як вміщається, а де не вміщається — його немає;
      along — назва лінії (точки THREE.Vector3): стане там, де вздовж неї просторо. */
  S.label = function (text, p, o) {
    o = opt(o, { color: INK, size: o && o.room ? BIG : 0, at: o && o.room ? 'c' : undefined, gap: 4 });
    var t = tagOf(rich(text), o);
    now.labels.push({ key: t.key, tag: t.tag, p: p ? see(vec(p)) : null, along: o.along, at: o.at, dir: o.dir, gap: o.gap, soft: !!o.soft, from: o.from && vec(o.from), hide: o.hide, faces: o.faces, room: o.room });
  };

  /** size — радіус в одиницях креслення (куля); без нього — кружок сталого розміру. open — порожня. */
  S.point = function (p, o) {
    o = o || {};
    var P = see(vec(p)), m;
    if (o.size) m = add(new THREE.Mesh(new THREE.SphereGeometry(o.size, 16, 12), new THREE.MeshBasicMaterial({ color: col(o.color, INK) })));
    else m = drawn(numbers(new THREE.BufferGeometry(), 'position', [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3), shader(DOT_V, DOT_F, { color: col(o.color, INK), r: o.r || 5, open: o.open ? 1 : 0 }, { top: o.through }), 1);
    m.position.copy(P);
    now.dots.push(P);
    if (o.label) S.label(o.label, p, { color: o.color, gap: (o.r || 5) + 4, from: o.from, at: o.at });
    return m;
  };

  /** label — назва лінії: стане поруч із нею там, де просторо. Так само в S.line, S.curve, S.circle, S.graph, S.implicit. */
  S.polyline = function (points, o) {
    var P = (points || []).map(vec).map(see);
    if (P.length < 2) return null;
    named([P], o, INK);
    return lineOf(P, o || {}, INK);
  };
  function named(lines, o, dflt) { if (o && o.label && lines.length) S.label(o.label, null, { along: lines, color: o.labelColor || o.color || dflt, gap: 6 }); }
  function nameless(o) { return Object.assign({}, o, { label: null }); }

  S.line = function (a, b, o) { return S.polyline([a, b], o); };

  /** Окремі відрізки парами точок — однією лінією для відеокарти. */
  S.segments = function (pairs, o) {
    var P = (pairs || []).map(vec).map(see);
    return P.length > 1 ? lineOf(P, o || {}, INK, true) : null;
  };

  S.vector = function (a, b, o) {
    o = o || {};
    var A = see(vec(a)), B = see(vec(b)), head = 11 + (o.width || 2.4);
    if (A.distanceTo(B) < 1e-9) return null;
    var shaft = lineOf([A, B], { color: o.color, width: o.width, dashed: o.dashed, through: o.through, cut: head * 0.7 }, '#E5484D');
    drawn(numbers(new THREE.BufferGeometry(), 'position', [0, 0, 0, 1, 1, 0, 1, -1, 0], 3), shader(HEAD_V, HEAD_F, { color: col(o.color, '#E5484D'), a: A, b: B, head: head }, {}), -1);
    if (o.label) S.label(o.label, b, { color: o.color || '#E5484D', from: a, at: o.at });
    return shaft;
  };

  S.axes = function (size, o) {
    o = o || {};
    var n = size || 5, names = o.labels === false ? null : (o.names || ['x', 'y', 'z']);
    var dims = mode === '2d' ? 2 : 3;
    for (var i = 0; i < dims; i++) {
      var a = [0, 0, 0], b = [0, 0, 0];
      a[i] = -n; b[i] = n;
      S.vector(a, b, { color: AXIS, width: 1.6 });
      if (names) S.label(names[i], b);
    }
  };

  S.grid = function (size, o) {
    o = o || {};
    var n = size || 10, step = o.step || 1, pts = [];
    for (var v = -n; v <= n + 1e-9; v += step) pts.push([v, -n], [v, n], [-n, v], [n, v]);
    return S.segments(pts, { color: o.color || '#E3E8F2', width: 1, ghost: true });
  };

  S.curve = function (fn, o) {
    o = o || {};
    var t = o.t || [0, 1], n = o.n || 200, pts = [];
    for (var i = 0; i <= n; i++) {
      var p = fn(t[0] + (t[1] - t[0]) * i / n);
      if (p && isFinite(p[0]) && isFinite(p[1])) pts.push(p);
    }
    return S.polyline(pts, o);
  };

  S.circle = function (c, r, o) {
    o = o || {};
    var P = [];
    for (var i = 0; i < 96; i++) P.push([c[0] + r * Math.cos(i * Math.PI / 48), c[1] + r * Math.sin(i * Math.PI / 48), c[2] || 0]);
    if (o.fill) return S.polygon(P, opt({ color: o.fill, edgeColor: o.color }, o));
    return S.polyline(P.concat([P[0]]), o);
  };

  /** Довжина відрізка AB: тонка риска поруч (ліворуч від напрямку AB) і напис біля неї. */
  S.span = function (a, b, text, o) {
    o = opt(o, { gap: 9, color: INK });
    var w = S.window(), n = [(a[1] - b[1]) * w.sy, (b[0] - a[0]) * w.sx], k = Math.hypot(n[0], n[1]) || 1;
    function at(p, d) { return [p[0] + n[0] / k * d / w.sx, p[1] + n[1] / k * d / w.sy]; }
    quietly(function () {
      S.line(at(a, o.gap), at(b, o.gap), { color: o.color, width: 1.6 });
      [a, b].forEach(function (p) { S.line(at(p, o.gap - 4), at(p, o.gap + 4), { color: o.color, width: 1.6 }); });
      S.label(text, at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], o.gap), { dir: [n[0], -n[1]], color: o.color, size: o.size, gap: 5 });
    });
  };

  /** Дуга навколо c від кута a до b (радіани). */
  S.arc = function (c, r, a, b, o) {
    return S.curve(function (t) { return [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), c[2] || 0]; }, Object.assign({ t: [a, b], n: 64 }, o));
  };

  /** Кут AVB на площині: дуга, а прямий — квадратиком. */
  S.angle = function (A, V, B, o) {
    o = o || {};
    var u = Math.atan2(A[1] - V[1], A[0] - V[0]), w = Math.atan2(B[1] - V[1], B[0] - V[0]), turn = w - u;
    turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
    var r = o.r || 0.18 * Math.min(Math.hypot(A[0] - V[0], A[1] - V[1]), Math.hypot(B[0] - V[0], B[1] - V[1]));
    function at(t, k) { return [V[0] + k * r * Math.cos(t), V[1] + k * r * Math.sin(t)]; }
    if (Math.abs(Math.abs(turn) - Math.PI / 2) < 1e-6) S.polyline([at(u, 0.7), at(u + turn / 2, 0.99), at(w, 0.7)], o);
    else S.arc(V, r, u, u + turn, o);
    if (o.label) S.label(o.label, at(u + turn / 2, 1), { color: o.color, from: V });
  };

  /* ---------- Функція з розривами: графік ---------- */

  function within(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function big(v) { return !isFinite(v) || Math.abs(v) >= 1e6; }

  /** Де між a (є значення) і b (немає) функція уривається. */
  function lastPoint(f, a, b) {
    for (var k = 0; k < 40; k++) { var m = (a + b) / 2; if (big(f(m))) b = m; else a = m; }
    return [a, f(a), 0];
  }
  /** Чи між сусідніми точками стрибок, а не крутий підйом: ближче й ближче — а різниця не меншає. */
  function jumps(f, p, q, tall) {
    if (Math.abs(q[1] - p[1]) < tall) return false;
    for (var a = p, b = q, k = 0; k < 24; k++) {
      var m = (a[0] + b[0]) / 2, y = f(m);
      if (big(y)) return true;
      if (Math.abs(y - a[1]) > Math.abs(y - b[1])) b = [m, y]; else a = [m, y];
    }
    return Math.abs(a[1] - b[1]) > 0.2 * Math.abs(q[1] - p[1]);
  }
  /** Точки графіка на [a, b] — шматками між розривами. */
  function pieces(f, a, b, n, tall) {
    var out = [], cur = null, was = null;
    function start(x) { cur = was && big(was[1]) ? [lastPoint(f, x, was[0])] : []; out.push(cur); }
    for (var i = 0; i <= n; i++) {
      var x = a + (b - a) * i / n, q = [x, f(x), 0];
      if (big(q[1])) { if (cur) cur.push(lastPoint(f, was[0], x)); cur = null; } else {
        if (!cur || jumps(f, was, q, tall)) start(x);
        cur.push(q);
      }
      was = q;
    }
    return out.filter(function (s) { return s.length > 1; });
  }
  /** Те, що лежить у смузі [lo, hi], — шматками: гілка tg x сягає мільйонів, а видно лише край. */
  function inBand(P, lo, hi) {
    var out = [], cur = null;
    function at(p, q, y) { return y === q[1] ? q : y === p[1] ? p : [p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), y, 0]; }
    for (var i = 1; i < P.length; i++) {
      var p = P[i - 1], q = P[i], a = within(p[1], lo, hi), b = within(q[1], lo, hi);
      if (a === b && (a !== p[1] || b !== q[1])) { cur = null; continue; }           // обидва кінці за тим самим краєм
      if (!cur) out.push(cur = [at(p, q, a)]);
      cur.push(at(p, q, b));
      if (b !== q[1]) cur = null;
    }
    return out;
  }

  /** x — проміжок; без нього графік тягнеться через усе вікно. */
  S.graph = function (f, o) {
    var w = (o && o.x) || mode === '3d' ? null : S.window(), tall = w ? w.y1 - w.y0 : 8;
    o = opt(o, { x: w ? [w.x0, w.x1] : [-10, 10], n: w ? 600 : 400, color: '#4B3FDB', width: 3 });
    var P = pieces(f, o.x[0], o.x[1], o.n, tall);
    function draw() { named(P.map(function (s) { return s.map(vec); }), o); P.forEach(function (s) { S.polyline(s, nameless(o)); }); }
    if (!w) { draw(); return; }
    P = [].concat.apply([], P.map(function (s) { return inBand(s, w.y0 - tall, w.y1 + tall); }));
    quietly(draw);
  };

  /* ---------- Крива, задана рівнянням F(x, y) = 0 ----------
     Сітка у вікні; на кожному її ребрі, де F міняє знак, — точка кривої; клітинка зʼєднує свої точки. */

  /** Де між P і Q (значення p і q різних знаків) F стає нулем; розрив чи стрибок — null. */
  function zeroBetween(F, P, Q, p, q) {
    for (var a = P, b = Q, k = 0, m, v; k < 16; k++) {
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0];
      v = F(m[0], m[1]);
      if (isNaN(v)) return null;
      if (v < 0 === p < 0) a = m; else b = m;
    }
    return Math.abs(v) > 0.05 * Math.max(Math.abs(p), Math.abs(q)) ? null : m;
  }

  /** Криві F = 0 у вікні w (без нього — у тому, що на екрані): [[точка, …], …]; замкнена кінчається там, де почалась. */
  S.trace = function (F, w) {
    w = w || S.window();
    var hx = 6 / w.sx, hy = 6 / w.sy, n = Math.ceil((w.x1 - w.x0) / hx) + 2, m = Math.ceil((w.y1 - w.y0) / hy) + 2, V = [], spot = {}, near = {};
    function node(i, j) { return [w.x0 + (i - 0.37) * hx, w.y0 + (j - 0.41) * hy]; }       // не на круглих числах: там і корені, й розриви
    for (var j = 0; j < m; j++) for (var i = 0; i < n; i++) V.push(F.apply(null, node(i, j)));
    /** Точка на ребрі від вузла (i, j) праворуч (0) чи вгору (1): її номер або −1. */
    function on(i, j, up) {
      var k = j * n + i, l = up ? k + n : k + 1, id = 2 * k + up;
      if (!(id in spot)) spot[id] = V[k] < 0 !== V[l] < 0 && !isNaN(V[k] + V[l]) ? zeroBetween(F, node(i, j), node(i + 1 - up, j + up), V[k], V[l]) : null;
      return spot[id] ? id : -1;
    }
    function tie(a, b) { (near[a] = near[a] || []).push(b); (near[b] = near[b] || []).push(a); }
    for (j = 0; j < m - 1; j++) for (i = 0; i < n - 1; i++) {
      var E = [on(i, j, 0), on(i + 1, j, 1), on(i, j + 1, 0), on(i, j, 1)].filter(function (e) { return e >= 0; });
      if (E.length > 1) tie(E[0], E[1]);
      if (E.length > 3) tie(E[2], E[3]);
    }
    return threads(near).map(function (ids) { return ids.map(function (id) { return spot[id]; }); });
  };
  /** Сусідство точок → нитки: спершу ті, що мають кінці, тоді замкнені. */
  function threads(near) {
    var used = {}, ids = Object.keys(near), out = [];
    function walk(id) {
      var T = [];
      for (; id !== undefined; id = near[id].filter(function (k) { return !used[k]; })[0]) { used[id] = 1; T.push(id); }
      return T;
    }
    ids.filter(function (id) { return near[id].length === 1; }).forEach(function (id) { if (!used[id]) out.push(walk(id)); });
    ids.forEach(function (id) { if (!used[id]) { var T = walk(id); out.push(T.concat(T[0])); } });
    return out;
  }

  /** Намалювати криву F(x, y) = 0 на все вікно. Повертає її точки — для S.meet. */
  S.implicit = function (F, o) {
    var L = S.trace(F);
    o = opt(o, { color: '#4B3FDB', width: 3 });
    quietly(function () { named(L.map(function (P) { return P.map(vec); }), o); L.forEach(function (P) { S.polyline(P, nameless(o)); }); });
    return L;
  };

  /** Точка біля p, де обидві функції — нуль (метод Ньютона); не зійшлося — null. */
  function solved(F, G, p, h) {
    var x = p[0], y = p[1], d = h;
    function step() {
      var f = F(x, y), g = G(x, y), e = h * 1e-4;
      var fx = (F(x + e, y) - F(x - e, y)) / 2 / e, fy = (F(x, y + e) - F(x, y - e)) / 2 / e, gx = (G(x + e, y) - G(x - e, y)) / 2 / e, gy = (G(x, y + e) - G(x, y - e)) / 2 / e;
      var D = fx * gy - fy * gx, dx = (f * gy - g * fy) / D, dy = (fx * g - gx * f) / D;
      if (!isFinite(dx + dy)) return 0;
      x -= dx; y -= dy;
      return Math.abs(dx) + Math.abs(dy);
    }
    for (var k = 0; k < 60 && d > 1e-15; k++) d = step();
    function off(a, b) { return Math.abs(F(a, b)) + Math.abs(G(a, b)); }
    // дотик знаходиться лише приблизно: якщо сусіднє кругле число підходить не гірше — це воно
    var a = Math.round(x * 1e5) / 1e5, b = Math.round(y * 1e5) / 1e5;
    if (off(a, b) <= off(x, y) + 1e-13) { x = a; y = b; }
    return Math.hypot(x - p[0], y - p[1]) < 4 * h && off(x, y) < 1e-6 * off(x + h, y + h) + 1e-12 ? [x, y] : null;
  }

  /** Спільні точки кривих F = 0 і G = 0. lines — точки кривої F, які повернула S.implicit чи S.trace. */
  S.meet = function (F, G, lines) {
    var out = [];
    lines.forEach(function (P) {
      var v = P.map(function (p) { return G(p[0], p[1]); }), h = P.length > 1 ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) : 0;
      P.forEach(function (p, i) { h = Math.max(h, i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0); });
      function dip(i) { return Math.abs(v[i]) <= Math.abs(v[i - 1]) && Math.abs(v[i]) <= Math.abs(v[i + 1]); }
      P.forEach(function (p, i) {
        if (!(i && v[i] < 0 !== v[i - 1] < 0) && !(i && i < P.length - 1 && dip(i))) return;
        var q = solved(F, G, p, h);
        if (q && !out.some(function (r) { return Math.hypot(r[0] - q[0], r[1] - q[1]) < h / 50; })) out.push(q);
      });
    });
    return out;
  };

  /* ---------- Грані й тіла ---------- */

  function face(o, dflt) {
    var plane = mode === '2d', clear = o.opacity != null && o.opacity < 1;
    var m = new (plane ? THREE.MeshBasicMaterial : THREE.MeshPhongMaterial)({ color: col(o.color, dflt), side: THREE.DoubleSide,
      transparent: plane || clear, opacity: clear ? o.opacity : 1, depthTest: !plane, depthWrite: !plane && !clear });
    if (!plane) { m.shininess = 30; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = 2; }      // ребра лежать на гранях і мають бути видні
    return m;
  }

  /** hidden — як у підручнику: спершу лише глибина тіла, тоді ребра за ним видно пунктиром. */
  function body(g, o, dflt, at) {
    if (o.hidden && mode === '3d') {
      var deep = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
      deep.renderOrder = -2;
      if (at) deep.position.copy(at);
      now.solids.push(add(deep));
    }
    var m = add(new THREE.Mesh(g, face(o, dflt)));
    if (at) m.position.copy(at);
    if (!m.material.transparent) { m.renderOrder = -2; now.solids.push(m); }
    return m;
  }

  /** Сітка (n + 1) × (m + 1) точок fn(u, v) → поверхня. */
  function woven(fn, u, v, n, m) {
    var pos = [], idx = [];
    for (var i = 0; i <= n; i++) for (var j = 0; j <= m; j++) {
      var p = fn(u[0] + (u[1] - u[0]) * i / n, v[0] + (v[1] - v[0]) * j / m) || [0, 0, 0];
      pos.push(+p[0] || 0, +p[1] || 0, +p[2] || 0);
    }
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) {
      var a = i * (m + 1) + j, b = a + m + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    var g = numbers(new THREE.BufferGeometry(), 'position', pos, 3);
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  /** Лінії сітки — уздовж u і v, кожна k-та. */
  function weave(g, n, m, k) {
    var idx = [];
    for (var i = 0; i <= n; i++) for (var j = 0; j <= m; j++) {
      var a = i * (m + 1) + j;
      if (i < n && j % k === 0) idx.push(a, a + m + 1);
      if (j < m && i % k === 0) idx.push(a, a + 1);
    }
    var w = new THREE.BufferGeometry();
    w.setAttribute('position', g.attributes.position);
    w.setIndex(idx);
    add(new THREE.LineSegments(w, new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.22 })));
  }
  function seeAll(g) { for (var i = 0, P = g.attributes.position; i < P.count; i++) see(new THREE.Vector3().fromBufferAttribute(P, i)); }

  S.parametric = function (fn, o) {
    o = o || {};
    var n = o.n || 40, m = o.m || n, g = woven(fn, o.u || [0, 1], o.v || [0, 1], n, m);
    seeAll(g);
    if (o.wire !== false) weave(g, n, m, Math.max(1, Math.round(n / 14)));
    return body(g, o, '#4B3FDB');
  };

  S.surface = function (f, o) {
    o = o || {};
    return S.parametric(function (u, v) { return [u, v, f(u, v)]; },
      { u: o.x || [-3, 3], v: o.y || [-3, 3], n: o.n || 40, color: o.color || '#8B80F9', opacity: o.opacity, wire: o.wire });
  };

  function middle(P) { return P.reduce(function (s, p) { return s.add(p); }, new THREE.Vector3()).divideScalar(P.length); }

  /** Многокутник (і неопуклий) → трикутники номерами вершин. Плоску грань у просторі дивимось з того боку, де вона найширша. */
  function triangles(P) {
    var n = new THREE.Vector3();
    P.forEach(function (p, i) { n.add(new THREE.Vector3().crossVectors(p, P[(i + 1) % P.length])); });
    var a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)], drop = a.indexOf(Math.max.apply(null, a)), use = ['x', 'y', 'z'].filter(function (k, i) { return i !== drop; });
    return THREE.ShapeUtils.triangulateShape(P.map(function (p) { return new THREE.Vector2(p[use[0]], p[use[1]]); }), []);
  }
  /** Грані (списки точок) → геометрія з рівним світлом на кожній. */
  function faceted(faces) {
    var pos = [];
    faces.forEach(function (P) { triangles(P).forEach(function (t) { t.forEach(function (k) { pos.push(P[k].x, P[k].y, P[k].z); }); }); });
    var g = numbers(new THREE.BufferGeometry(), 'position', pos, 3);
    g.computeVertexNormals();
    return g;
  }

  /** o: color, opacity — заливки, alpha — і заливки, й країв (0 — немає), edges, edgeColor, width, label — напис посередині. */
  S.polygon = function (points, o) {
    o = opt(o, { opacity: 1, alpha: 1 });
    if (!points || points.length < 3 || o.alpha <= 0) return null;
    var P = points.map(vec).map(see), m = body(faceted([P]), opt({ opacity: o.opacity * o.alpha }, o), '#4B3FDB');
    if (o.edges !== false) lineOf(P.concat(P[0]), { color: o.edgeColor, width: o.width, opacity: o.alpha }, INK);
    if (o.label != null) S.label(o.label, arr(middle(P)), { at: 'c', color: o.labelColor });
    return m;
  };

  /** Коло — точками, проти годинникової стрілки. */
  S.circlePoints = function (c, r) { return ring(c, r, 0).slice(0, 96).map(function (p) { return [p.x, p.y]; }); };

  /** Спільна частина опуклих многокутників P і Q (обидва — проти годинникової стрілки): вершини без зайвих; дві — відрізок, одна — точка. */
  S.clip = function (P, Q) {
    function side(a, b, p) { return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]); }
    var near = 1e-7;
    var K = Q.reduce(function (L, a, i) {
      var b = Q[(i + 1) % Q.length], out = [];
      L.forEach(function (p, k) {
        var q = L[(k + 1) % L.length], u = side(a, b, p), v = side(a, b, q), t = u / (u - v);
        if (u >= -near) out.push(p);
        if ((u > near && v < -near) || (u < -near && v > near)) out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      });
      return out;
    }, P);
    K = K.filter(function (p, i) { return !K.slice(0, i).some(function (q) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6; }); });
    return K.length < 3 ? K : K.filter(function (p, i) { return Math.abs(side(K[(i || K.length) - 1], K[(i + 1) % K.length], p)) > 1e-6; });
  };

  /** Прямокутник від кута (x, y). label — напис у ньому, такий великий, як вміщається. */
  S.rect = function (x, y, w, h, o) {
    o = o || {};
    if (o.label) S.label(o.label, [x + w / 2, y + h / 2], { room: [w, h], color: o.labelColor });
    return S.polygon([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Object.assign({}, o, { label: null }));
  };

  /** Квадрат size × size із серединою в точці p, перпендикулярний до normal. */
  S.plane = function (p, normal, o) {
    o = opt(o, { size: 6, color: '#1358F5', opacity: 0.18, width: 1.4 });
    var n = vec(normal).normalize(), u = (Math.abs(n.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).cross(n).normalize(), v = n.clone().cross(u), k = o.size / 2;
    return S.polygon([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(function (s) { return arr(vec(p).addScaledVector(u, s[0] * k).addScaledVector(v, s[1] * k)); }), opt(o, { edgeColor: o.color }));
  };

  /** Многогранник: вершини й грані (масиви номерів вершин). hidden — невидимі ребра пунктиром, як у підручнику. */
  S.polyhedron = function (vertices, faces, o) {
    o = o || {};
    var V = vertices.map(vec).map(see), c = arr(middle(V)), once = {}, edges = [];
    faces.forEach(function (f) {
      f.forEach(function (a, i) {
        var b = f[(i + 1) % f.length], key = Math.min(a, b) + '-' + Math.max(a, b);
        if (!once[key]) { once[key] = 1; edges.push(V[a], V[b]); }
      });
    });
    var F = faces.map(function (f) { return f.map(function (k) { return V[k]; }); });
    body(faceted(F), { color: o.color, opacity: o.opacity != null ? o.opacity : 0.18, hidden: o.hidden }, '#4B3FDB');
    if (o.label) S.label(o.label, c, { at: 'c', color: o.labelColor, size: o.labelSize, faces: F });
    if (o.edges !== false) lineOf(edges, { color: o.edgeColor, width: o.width, through: o.hidden }, INK, true);
    (o.labels || []).forEach(function (name, k) { if (name && vertices[k]) S.label(name, vertices[k], { from: c }); });
  };

  /** Прямокутний паралелепіпед від кута p, розміри d. label — напис на його грані. */
  S.box = function (p, d, o) {
    var V = [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return [p[0] + (k & 1 ? d[0] : 0), p[1] + (k & 2 ? d[1] : 0), p[2] + (k & 4 ? d[2] : 0)]; });
    S.polyhedron(V, [[0, 1, 5, 4], [1, 3, 7, 5], [2, 6, 7, 3], [0, 4, 6, 2], [4, 5, 7, 6], [0, 2, 3, 1]], opt(o, { opacity: 1 }));
  };

  S.sphere = function (c, r, o) {
    var at = vec(c || [0, 0, 0]), R = r || 1;
    ['x', 'y', 'z'].forEach(function (k) { [-1, 1].forEach(function (s) { var p = at.clone(); p[k] += s * R; see(p); }); });
    return body(new THREE.SphereGeometry(R, 40, 28), o || {}, '#4B3FDB', at);
  };

  function ring(c, r, z) {
    var P = [];
    for (var i = 0; i <= 96; i++) P.push(new THREE.Vector3(c[0] + r * Math.cos(i * Math.PI / 48), c[1] + r * Math.sin(i * Math.PI / 48), z));
    return P;
  }
  /** Обрис круглого тіла залежить від того, звідки дивимось, — рахуємо щокадру. points() — пари точок або null. */
  function outline(points, o) {
    var m = lineOf([0, 0, 0, 0].map(function () { return new THREE.Vector3(); }), o, INK, true);
    now.paths.length -= 2;
    now.live.push(function () { var P = points(cam3.position); m.visible = !!P; if (P) fill(m.geometry, P, true); });
  }

  /** Циліндр, конус, зрізаний конус: r — радіус основи, r2 — угорі (0 — конус), h — висота, at — центр основи. */
  S.round = function (r, r2, h, o) {
    o = Object.assign({ opacity: 0.18, hidden: true }, o);
    var c = vec(o.at || [0, 0, 0]), z = c.z, C = [c.x, c.y], edge = { color: o.edgeColor, width: o.width, through: o.hidden };
    function wall(t, u) { var q = r + (r2 - r) * u; return [c.x + q * Math.cos(t), c.y + q * Math.sin(t), z + h * u]; }
    function lid(q, up) { return woven(function (t, u) { return [c.x + q * u * Math.cos(t), c.y + q * u * Math.sin(t), up]; }, [0, 2 * Math.PI], [0, 1], 64, 1); }
    [woven(wall, [0, 2 * Math.PI], [0, 1], 64, 1), lid(r, z)].concat(r2 ? lid(r2, z + h) : []).forEach(function (g) { body(g, o, '#4B3FDB'); });
    [[r, z]].concat(r2 ? [[r2, z + h]] : []).forEach(function (q) { lineOf(ring(C, q[0], q[1]).map(see), edge, INK); });
    see(new THREE.Vector3(c.x, c.y, z + h));
    // погляд торкається бічної поверхні там, де нормаль до неї перпендикулярна до нього
    outline(function (eye) {
      var x = eye.x - c.x, y = eye.y - c.y, k = (r - r2) / h, q = (r - k * (eye.z - z)) / Math.hypot(x, y);
      if (!(Math.abs(q) < 1)) return null;
      var th = Math.atan2(y, x), d = Math.acos(q);
      return [th - d, th - d, th + d, th + d].map(function (t, i) { return vec(wall(t, i % 2)); });
    }, { color: o.edgeColor, width: o.width });
  };

  /** Куля з обрисом і екватором. */
  S.ball = function (c, r, o) {
    o = Object.assign({ opacity: 0.18, hidden: true }, o);
    var O = vec(c), edge = { color: o.edgeColor, width: o.width, through: true };
    S.sphere(c, r, o);
    lineOf(ring(c, r, O.z), edge, INK);
    var m = lineOf(ring(c, r, O.z), { color: o.edgeColor, width: o.width }, INK);
    now.paths.pop();
    // обрис — коло дотику погляду до кулі
    now.live.push(function () {
      var n = cam3.position.clone().sub(O), d = n.length(), a = new THREE.Vector3(0, 0, 1).cross(n.divideScalar(d)).normalize(), b = n.clone().cross(a);
      var k = r * r / d, q = r * Math.sqrt(Math.max(0, 1 - r * r / d / d));
      fill(m.geometry, ring([0, 0], q, 0).map(function (p) { return O.clone().addScaledVector(n, k).addScaledVector(a, p.x).addScaledVector(b, p.y); }));
    });
  };

  /** Свій обʼєкт three.js — для того, чого немає серед команд. */
  S.add = function (o) {
    if (want.fit) { var b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) { see(b.min); see(b.max); } }
    return add(o);
  };

  /* ---------- Осі з числами ---------- */

  var STEPS = [1, 2, 5, 10], PI_STEPS = [1 / 12, 1 / 6, 1 / 4, 1 / 2, 1, 2, 5, 10, 20, 50, 100];

  /** Позначки від a до b: не частіше ніж через least пікселів, на круглих числах (pi — на частках π). */
  function ticks(a, b, scale, least, pi) {
    var u = pi ? Math.PI : Math.pow(10, Math.floor(Math.log(least / scale) / Math.LN10)), out = [];
    var step = u * ((pi ? PI_STEPS : STEPS).filter(function (k) { return k * u * scale >= least; })[0] || 100);
    for (var k = Math.ceil(a / step); k * step <= b && out.length < 400; k++) out.push(k * step);
    return out;
  }

  /** Рядок чисел уздовж осі. at(v) — де стоїть число v, side — з якого боку. */
  function scaleOf(list, at, side) {
    list.forEach(function (v) { if (Math.abs(v) > 1e-9) S.label(Core.num(v), at(v), { at: side, soft: true, gap: 6 }); });
  }

  /** Координатні осі до країв вікна. o: names, grid: false, pi — позначки на осі x частками π. */
  S.coords = function (o) {
    o = o || {};
    var w = S.window(), A = free(), up = w.y1 - (A.t - 14) / w.sy, down = w.y1 - (A.b + 14) / w.sy, names = o.names || ['x', 'y'];
    var X = ticks(w.x0, w.x1, w.sx, 34, o.pi), Y = ticks(down, up, w.sy, 34), x = within(0, w.x0 + 34 / w.sx, w.x1), y = within(0, down + 28 / w.sy, up);
    quiet = true;
    if (o.grid !== false) {
      S.segments([].concat.apply([], X.map(function (v) { return [[v, w.y0], [v, w.y1]]; }).concat(Y.map(function (v) { return [[w.x0, v], [w.x1, v]]; }))), { color: '#E6EAF4', width: 1, ghost: true });
    }
    if (y === 0) S.vector([w.x0, 0], [w.x1 - 3 / w.sx, 0], { color: AXIS, width: 1.6 });
    if (x === 0) S.vector([0, w.y0], [0, up], { color: AXIS, width: 1.6 });
    S.label('$' + names[0] + '$', [w.x1 - 6 / w.sx, y], { at: 'nw' });
    S.label('$' + names[1] + '$', [x, up], { at: 'se' });
    scaleOf(X, function (v) { return [v, y]; }, 's');
    scaleOf(Y, function (v) { return [x, v]; }, 'w');
    if (!x && !y) S.label('0', [0, 0], { at: 'sw', soft: true });
    quiet = false;
  };

  /** Числова вісь на висоті y. o: name, pi, numbers: false. */
  S.axis = function (y, o) {
    o = o || {};
    var w = S.window(), X = ticks(w.x0, w.x1, w.sx, 40, o.pi), h = 5 / w.sy;
    quiet = true;
    S.vector([w.x0, y], [w.x1 - 3 / w.sx, y], { color: INK, width: 2 });
    S.segments([].concat.apply([], X.map(function (v) { return [[v, y - h], [v, y + h]]; })), { width: 1.6 });
    if (o.numbers !== false) X.forEach(function (v) { S.label(Core.num(v), [v, y], { at: 's', soft: true, gap: 9 }); });
    if (o.name) S.label('$' + o.name + '$', [w.x1 - 6 / w.sx, y], { at: 'nw' });
    quiet = false;
  };

  /* ---------- Формула текстом ---------- */

  function treeOf(text) {
    var E = Plot.expr(String(text));
    if (E.err) throw new Error('«' + text + '»: ' + E.err);
    return E;
  }

  /** S.fn('a x^2 + 1') → функція: f({ x: 2, a: 3 }), а з однією літерою — f(2). vars — літери, text — запис. */
  S.fn = function (text) {
    var E = treeOf(text);
    function f(a) {
      if (a && typeof a === 'object') return E.f(a);
      var env = {}, args = arguments;
      E.vars.forEach(function (v, i) { env[v] = args[i]; });
      return E.f(env);
    }
    f.vars = E.vars;
    f.text = Plot.show(E.tree);
    return f;
  };

  function num(v) { return { op: 'num', v: v, s: Core.num(v) }; }
  function isNum(n, v) { return n.op === 'num' && (v === undefined || n.v === v); }
  function minus(n) { return n.op === 'neg' || (n.op === 'num' && n.v < 0) || (/[*\/]/.test(n.op) && minus(n.a)); }
  function flip(n) {
    if (n.op === 'num') return num(-n.v);
    if (n.op === 'neg') return n.a;
    return /[*\/]/.test(n.op) && minus(n) ? TIDY[n.op](flip(n.a), n.b) : { op: 'neg', a: n };
  }
  function sum(a, b) { return isNum(b, 0) ? a : isNum(a, 0) ? b : minus(b) ? { op: '-', a: a, b: flip(b) } : { op: '+', a: a, b: b }; }
  /** Після підстановки чисел: 1x → x, 0·x зникає, + −3 → − 3. */
  var TIDY = {
    '+': sum,
    '-': function (a, b) { return isNum(a, 0) ? flip(b) : minus(b) || isNum(b, 0) ? sum(a, flip(b)) : { op: '-', a: a, b: b }; },
    '*': function (a, b) {
      if (isNum(a, 0) || isNum(b, 0)) return num(0);
      return isNum(a, 1) ? b : isNum(b, 1) ? a : isNum(a, -1) ? flip(b) : { op: '*', a: a, b: b };
    },
    '/': function (a, b) { return isNum(b, 1) ? a : { op: '/', a: a, b: b }; },
    '^': function (a, b) { return isNum(b, 1) ? a : isNum(b, 0) ? num(1) : { op: '^', a: a, b: b }; },
    neg: function (a) { return flip(a); }
  };
  function lettered(n) { return n.op === 'x' || n.op === 'v' || [n.a, n.b].some(function (k) { return k && lettered(k); }); }
  /** Сума чисел у дужках — одним числом: (4 + 1) → 5. */
  function folded(n) { return /^[+-]$/.test(n.op) && isNum(n.a) && isNum(n.b) ? num(n.op === '+' ? n.a.v + n.b.v : n.a.v - n.b.v) : n; }
  function leaf(n, env) { var k = n.v || n.op; return n.op !== 'num' && typeof env[k] === 'number' ? num(env[k]) : n; }
  function filled(n, env, fold) {
    return n.a ? joined(n, filled(n.a, env, fold), n.b && filled(n.b, env, fold), fold) : leaf(n, env);
  }
  /** Та сама дія n над уже підставленими a і b. */
  function joined(n, a, b, fold) {
    if (n.op === '^' && !lettered(b)) b = num(Plot.code(b)({}));                 // 3^{n + 1} → 3²⁴, а не 3^{23 + 1}
    if (fold && /^[*\/^]$/.test(n.op)) { a = folded(a); b = folded(b); if (!lettered(a) && !lettered(b)) return { op: n.op, a: a, b: b }; }
    return TIDY[n.op] ? TIDY[n.op](a, b) : { op: n.op, v: n.v, a: a, b: b };
  }
  /** Формула з числами замість літер, як її записали б: S.put('a x^2 + b x', { a: 1, b: -5 }) → x² − 5x.
      fold — для таблиці спроб: n(n + 1) → 1·2, а не 1 + 1. */
  S.put = function (text, env, fold) { return Plot.show(filled(treeOf(text).tree, env, fold)); };

  /* ---------- Таблиця ---------- */

  /** Таблиця посеред вікна. head — назви стовпців, rows — рядки клітинок; mark — номер виділеного рядка. */
  S.table = function (head, rows, o) {
    function row(cells, tag, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (c) { return '<' + tag + '>' + rich(c) + '</' + tag + '>'; }).join('') + '</tr>'; }
    boardEl.innerHTML = '<table><thead>' + row(head, 'th') + '</thead><tbody>' + rows.map(function (r, i) { return row(r, 'td', o && o.mark === i ? 'on' : ''); }).join('') + '</tbody></table>';
    boardEl.hidden = false;
    marked = boardEl.querySelectorAll('.on')[0];
  };

  /* ============================================================
     Звʼязок із дошкою
     ============================================================ */

  function setPage(on) { page = !!on; root.classList.toggle('sc-page', page); }

  function run(code, st) {
    kept = pile();
    clearBuilt();
    build = null; smooth = false; ways = []; capH = 0;
    core = Object.assign(new Core(), { role: core.role });
    captionEl.innerHTML = '';
    if (errEl) { errEl.remove(); errEl = null; }
    S.view3d();
    try {
      // eslint-disable-next-line no-new-func
      new Function('S', 'THREE', String(code || ''))(S, THREE);
    } catch (e) { showError(e); }
    kept = now;                                      // намальоване поза build лишається, доки не прийде інша сцена
    core.apply(st, true);
    core.s = core.step;                              // відкрили посередині — без руху від першого кроку
    renderPanel();
    place();
    rebuild();
    if (core.cam) useCam(core.cam);
    place();
    core.cam = camState();
    fresh = true;
    redraw();
  }

  var INBOX = {
    load: function (m) {
      core.role = m.role === 'student' ? 'student' : 'tutor';
      setPage(m.page || (m.state && m.state.page));
      run(m.code, m.state);
    },
    apply: function (m) {
      if (m.state && typeof m.state.page === 'boolean') setPage(m.state.page);
      if (!core.apply(m.state, false)) return;
      if (core.cam) useCam(core.cam);
      syncPanel();
      dirty = true;
      redraw();
    },
    poster: function () { fresh = true; redraw(); }
  };
  window.addEventListener('message', function (e) {
    if (e.source !== parent) return;                // лише від дошки, що нас відкрила
    var m = e.data || {};
    if (Object.prototype.hasOwnProperty.call(INBOX, m.type)) INBOX[m.type](m);
  });

  post({ type: 'ready' });
})();
