/* Малюнок теми: маленький креслярський знак на картці уроку — парабола для квадратних рівнянь,
   коло з хвилею для тригонометрії, дотична для похідної. Криві — справжні, пораховані, а не «на око».
   Теми немає — вектор: напрям у кожного учня свій, за його id.

   TopicArt.kind(topic) → назва малюнка чи ''; TopicArt.svg(topic, seed) → <svg>. */

(function () {
  'use strict';

  var W = 240, H = 132, INK = '#2B2947';
  /* Тло картинки й колір, яким на ній виділено головне. */
  var HUES = { blue: ['#E9EFFF', '#3D5BEF'], sun: ['#FFF1CF', '#D97A00'], mint: ['#DFF4E8', '#138A3E'], peach: ['#FFE6DA', '#DB5430'], lilac: ['#EBE5FE', '#4B3FDB'] };

  /* ---------- Чим малюють ---------- */

  function r(v) { return Math.round(v * 10) / 10; }
  function path(pts, more) { return '<path d="M' + pts.map(function (p) { return r(p[0]) + ' ' + r(p[1]); }).join('L') + '"' + (more || '') + '/>'; }
  function main(c, w) { return ' stroke="' + c + '" stroke-width="' + (w || 4) + '"'; }
  function dot(x, y, c) { return '<circle cx="' + r(x) + '" cy="' + r(y) + '" r="6" fill="' + c + '" stroke="#fff" stroke-width="2.5"/>'; }
  function thin() { return ' stroke-width="1.6" stroke-dasharray="5 5"'; }
  function arrow(x1, y1, x2, y2, more) {
    var a = Math.atan2(y2 - y1, x2 - x1), k = 11;
    return path([[x1, y1], [x2, y2]], more) + path([[x2 - k * Math.cos(a - 0.45), y2 - k * Math.sin(a - 0.45)], [x2, y2], [x2 - k * Math.cos(a + 0.45), y2 - k * Math.sin(a + 0.45)]], more);
  }

  /** Осі з початком у (ox, oy) пікселів і одиницею u; at — точка графіка на малюнку, curve — крива y = f(x) від a до b. */
  function axes(ox, oy, u) {
    function at(x, y) { return [ox + x * u, oy - y * u]; }
    return {
      at: at,
      lines: arrow(24, oy, W - 20, oy) + arrow(ox, H - 10, ox, 10),
      points: function (f, a, b) { for (var out = [], i = 0; i <= 48; i++) { var x = a + (b - a) * i / 48; out.push(at(x, f(x))); } return out; }
    };
  }
  function curve(g, f, a, b, c) { return path(g.points(f, a, b), main(c)); }

  /* ---------- Малюнки ---------- */

  var ART = {
    vector: ['lilac', function (c, seed) {
      var a = (22 + seed % 5 * 9) * Math.PI / 180, len = 92, x = W / 2 - len / 2 * Math.cos(a), y = H / 2 + len / 2 * Math.sin(a);
      var g = '';
      for (var i = 0; i < 7; i++) for (var j = 0; j < 4; j++) g += '<circle cx="' + (30 + i * 30) + '" cy="' + (21 + j * 30) + '" r="1.8" fill="' + INK + '" stroke="none" opacity=".35"/>';
      return g + arrow(x, y, x + len * Math.cos(a), y - len * Math.sin(a), main(c, 5)) + dot(x, y, c);
    }],
    line: ['blue', function (c) {
      var g = axes(96, 88, 22);
      return g.lines + path(g.points(function (x) { return 2 - x / 2; }, -2.6, 5), ' stroke-width="2.6"') + curve(g, function (x) { return x * 1.1 - 1.2; }, -0.5, 4, c) + dot(g.at(2, 1)[0], g.at(2, 1)[1], c);
    }],
    parabola: ['sun', function (c) {
      var g = axes(112, 92, 22);
      function f(x) { return x * x - 1.4; }
      return g.lines + curve(g, f, -2.25, 2.25, c) + dot(g.at(-Math.sqrt(1.4), 0)[0], 92, c) + dot(g.at(Math.sqrt(1.4), 0)[0], 92, c);
    }],
    root: ['mint', function (c) { var g = axes(52, 102, 26); return g.lines + curve(g, function (x) { return 1.35 * Math.sqrt(x); }, 0, 5.8, c) + dot(52, 102, c); }],
    hyperbola: ['peach', function (c) {
      var g = axes(118, 66, 24);
      function f(x) { return 0.8 / x; }
      return g.lines + curve(g, f, 0.37, 3.6, c) + curve(g, f, -3.6, -0.37, c);
    }],
    power: ['peach', function (c) { var g = axes(96, 104, 20); return g.lines + curve(g, function (x) { return Math.pow(2, x) * 0.9; }, -3.2, 2.3, c) + dot(g.at(0, 0.9)[0], g.at(0, 0.9)[1], c); }],
    log: ['blue', function (c) { var g = axes(62, 76, 25); return g.lines + curve(g, function (x) { return Math.log(x) * 1.2; }, 0.19, 5.6, c) + dot(g.at(1, 0)[0], 76, c); }],
    trig: ['mint', function (c) {
      var x = 62, y = 66, k = 38, wave = [], a = 0.9;
      for (var i = 0; i <= 48; i++) wave.push([112 + i * 2.25, y - k * Math.sin(a + i / 48 * 2 * Math.PI)]);
      return arrow(14, y, W - 14, y) + '<circle cx="' + x + '" cy="' + y + '" r="' + k + '"/>' + path([[x, y], [x + k * Math.cos(a), y - k * Math.sin(a)]], ' stroke-width="2.6"') +
        path([[x + k * Math.cos(a), y - k * Math.sin(a)], [112, y - k * Math.sin(a)]], thin()) + path(wave, main(c)) + dot(x + k * Math.cos(a), y - k * Math.sin(a), c);
    }],
    tangent: ['sun', function (c) {
      var g = axes(58, 108, 24);
      function f(x) { return 0.35 * (x - 0.6) * (x - 0.6) + 0.7; }
      function t(x) { return f(3) + 0.7 * 2.4 * (x - 3); }
      return g.lines + path(g.points(f, -0.9, 3.7), ' stroke-width="3"') + curve(g, t, 1.7, 3.85, c) + dot(g.at(3, f(3))[0], g.at(3, f(3))[1], c);
    }],
    area: ['blue', function (c) {
      var g = axes(52, 106, 24);
      function f(x) { return 1.9 + 1.1 * Math.sin(x * 1.1 - 0.6); }
      return path([g.at(1, 0)].concat(g.points(f, 1, 5), [g.at(5, 0)]), ' fill="' + c + '" fill-opacity=".24" stroke="none"') + g.lines + curve(g, f, 0.2, 6, c) + path([g.at(1, 0), g.at(1, f(1))], ' stroke-width="2"') + path([g.at(5, 0), g.at(5, f(5))], ' stroke-width="2"');
    }],
    triangle: ['peach', function (c) {
      return path([[56, 108], [184, 108], [184, 28], [56, 108]], ' stroke-width="3" fill="#fff"') + path([[168, 108], [168, 92], [184, 92]]) + path([[56, 108], [184, 28]], main(c, 5)) +
        path([[86, 108], [85.5, 102], [81, 92.5]], main(c, 2.6));
    }],
    circle: ['mint', function (c) {
      var x = 112, y = 70, k = 46, a = 0.62, px = x + k * Math.cos(a), py = y - k * Math.sin(a);
      return '<circle cx="' + x + '" cy="' + y + '" r="' + k + '" fill="#fff" stroke-width="3"/>' + path([[x, y], [px, py]]) + path([[px - 42 * Math.sin(a), py - 42 * Math.cos(a)], [px + 62 * Math.sin(a), py + 62 * Math.cos(a)]], main(c)) +
        '<circle cx="' + x + '" cy="' + y + '" r="3" fill="' + INK + '"/>' + dot(px, py, c);
    }],
    solid: ['lilac', function (c) {
      return path([[76, 46], [76, 116], [146, 116], [146, 46], [76, 46]], ' stroke-width="3" fill="#fff"') + path([[76, 46], [106, 20], [176, 20], [146, 46]], ' stroke-width="3" fill="#fff"') +
        path([[146, 116], [176, 90], [176, 20], [146, 46]], ' stroke-width="3" fill="#fff"') + path([[76, 116], [106, 90], [176, 90]], thin()) + path([[106, 90], [106, 20]], thin()) + path([[76, 116], [176, 20]], main(c));
    }],
    pie: ['sun', function (c) {
      var x = W / 2, y = H / 2, k = 48, out = '<circle cx="' + x + '" cy="' + y + '" r="' + k + '" fill="#fff" stroke-width="3"/>';
      function p(i) { var a = i * Math.PI / 4 - Math.PI / 2; return r(x + k * Math.cos(a)) + ' ' + r(y + k * Math.sin(a)); }
      out += '<path d="M' + x + ' ' + y + 'L' + p(0) + 'A' + k + ' ' + k + ' 0 0 1 ' + p(3) + 'Z" fill="' + c + '" stroke-width="3"/>';
      for (var i = 0; i < 8; i++) out += '<path d="M' + x + ' ' + y + 'L' + p(i) + '"/>';
      return out;
    }],
    numline: ['peach', function (c) {
      var t = '';
      for (var i = 0; i < 7; i++) t += path([[42 + i * 25, 72], [42 + i * 25, 84]]);
      return '<path d="M67 78Q104.500 16 142 78" fill="' + c + '" fill-opacity=".2" stroke="' + c + '" stroke-width="3"/>' + arrow(18, 78, W - 16, 78) + t + path([[67, 78], [142, 78]], main(c, 5)) + dot(67, 78, c) +
        '<circle cx="142" cy="78" r="6" fill="#fff" stroke="' + c + '" stroke-width="3"/>';
    }],
    steps: ['mint', function (c) {
      return [16, 26, 42, 68, 100].map(function (h, i) { return '<rect x="' + (46 + i * 31) + '" y="' + (116 - h) + '" width="23" height="' + h + '" rx="5" fill="' + (i === 4 ? c : '#fff') + '"/>'; }).join('') + path([[30, 116], [212, 116]]);
    }],
    dice: ['blue', function (c) {
      function die(x, y, turn, list, fill, ink) {
        return '<g transform="translate(' + x + ' ' + y + ') rotate(' + turn + ')"><rect x="-30" y="-30" width="60" height="60" rx="13" fill="' + fill + '" stroke-width="3"/>' +
          list.map(function (q) { return '<circle cx="' + q[0] * 15 + '" cy="' + q[1] * 15 + '" r="5" fill="' + ink + '" stroke="none"/>'; }).join('') + '</g>';
      }
      return die(84, 72, -12, [[-1, -1], [1, 1], [0, 0], [1, -1], [-1, 1]], '#fff', INK) + die(158, 60, 14, [[-1, -1], [1, 1], [0, 0]], c, '#fff');
    }],
    squares: ['lilac', function (c) {          // (a + b)² = a² + 2ab + b²
      return '<rect x="68" y="16" width="64" height="64" rx="4" fill="' + c + '"/><rect x="136" y="16" width="36" height="64" rx="4" fill="#fff"/><rect x="68" y="84" width="64" height="36" rx="4" fill="#fff"/>' +
        '<rect x="136" y="84" width="36" height="36" rx="4" fill="' + c + '" fill-opacity=".45"/>';
    }],
    sets: ['sun', function (c) {
      return '<circle cx="96" cy="66" r="44" fill="#fff" stroke-width="3"/><circle cx="146" cy="66" r="44" fill="#fff" fill-opacity=".6" stroke-width="3"/>' +
        '<path d="M121 29.800A44 44 0 0 1 121 102.200A44 44 0 0 1 121 29.800Z" fill="' + c + '" stroke-width="3"/>';
    }]
  };

  /* ---------- Яка тема — який малюнок ----------
     Перше, що підійшло: вужче стоїть вище («Квадратні нерівності» — це промені й проміжки, а не парабола). */
  var WORDS = [
    ['area', /інтеграл|первісн|integral/], ['tangent', /похідн|диференц|дослідження функц|найбільше й найменше|екстремум|derivativ|calculus/],
    ['trig', /тригоно|синус|косинус|тангенс|радіан|trig/], ['log', /логарифм|logarithm/], ['root', /ірраціон/],
    ['numline', /нерівн|модул|інтервал|цілі числа|дійсні|раціональні числа|числова пряма|наближен|inequal/],
    ['solid', /простор|стерео|многогран|переріз|тіла|обʼєм|призм|пірамід|solid/],
    ['circle', /кол[оаі](?![а-яіїєґ])|круг|дотичн|вписан|правильні|circle/], ['triangle', /трикутн|піфагор|фалес|подібн|медіан|бісектрис|кути|паралельн|чотирикут|многокут|площ(?!ин)|периметр|фігур|геометр|планіметр|triangle|geometry/],
    ['root', /корін|корен|root/], ['hyperbola', /обернена пропорц|дробово|раціональні (рівн|вираз|др)|гіпербол/],
    ['pie', /дроб|дріб|відсот|відношен|пропорц|fraction|percent/], ['power', /степ[іе]н|показник|expon|power/],
    ['steps', /прогрес|послідовн|границ|ряди|індукц|sequence|limit/], ['dice', /ймовірн|комбінат|комбінац|перебір|статист|вибірк|біном|поді[їйя]|probab|statist/],
    ['parabola', /квадрат(н|ич)|параметр|нелінійн|quadratic/], ['line', /лінійн|функці|графік|координат|прям[аоу]|систем|текстов|linear|function/],
    ['vector', /вектор|vector/], ['sets', /множин|логік|логічн|висловл|доведен/],
    ['squares', /многочлен|одночлен|множник|скорочен|вираз|тотожн|рівнян|алгебр|equation|algebra/], ['numline', /числ|дільн|ділен|нсд|порядок дій|арифмет|одиниц|величин/]
  ];

  function kind(topic) {
    var t = String(topic || '').toLowerCase().replace(/[’']/g, 'ʼ');
    var hit = WORDS.filter(function (w) { return w[1].test(t); })[0];
    return hit ? hit[0] : '';
  }
  /** Число з id учня: той самий учень — той самий вектор. */
  function seedOf(id) { return String(id || '').split('').reduce(function (s, ch) { return (s * 31 + ch.charCodeAt(0)) % 9973; }, 7); }

  window.TopicArt = {
    kind: kind,
    svg: function (topic, id) {
      var art = ART[kind(topic) || 'vector'], hue = HUES[art[0]];
      return '<svg class="t-art" viewBox="0 0 ' + W + ' ' + H + '" style="background:' + hue[0] + '" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + art[1](hue[1], seedOf(id)) + '</svg>';
    }
  };
})();
