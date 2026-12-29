/* Аркуш розвʼязання: білий, у клітинку, один жирний заголовок, далі майже
   самі формули — випадки збоку, гілки зі стрілками, осі зі штриховкою,
   головне в червоній рамці. Зразок вибрав власник (25 і 29.12.26).

   Аркуш — той самий слайд (beamer.js: { title, blocks }), лише look: 'sheet' і
   ще чотири види рядків. Рядок бачать двоє: його пише розпізнавач
   (server/src/latex.ts, режим sheet) і править людина («Поправити»):

     [x \le -1] -a(x+1) + 2 = 0        випадок: мітка збоку, формула; далі «$$ … $$» стають під нею
     ! $a \ge 2$                       головне — у червоній рамці
     (гілки: $a = 0$ // $0 = 3$ || $a \ne 0$ // $x = \frac{3}{a}$)
     (вісь x: -1; 1 | -- +- ++)        знаки на проміжках
     (вісь a: -1; 2 | (-\infty; -1] \cup (2; +\infty) | $x = 3 - 2a$)     штриховка й підпис збоку
     ---                               новий аркуш

   Кілька осей однієї літери підряд стоять одна під одною: ті самі точки — на одній вертикалі.

   Перевірки: tools/sheet-test.js. */

(function () {
  'use strict';

  var B = window.Beamer, K = B.kit, T = {};
  var INK = '#17163A', RED = '#D92D20', GRID = '#E8EBF4';
  var W = 1080, PAD = 60, CELL = 36, FS = 32, GAP = 20;
  var TALL = 1116;                 // квадратний аркуш: 31 клітинка

  /* ---------- Множина на осі ---------- */

  // (a; b], [a; b) чи {a; b}; дужки бувають і \left( … \right], а \; усередині — лише відступ, не межа
  var RANGE = /(?:\\left\s*)?([\[(])((?:\\;|[^;])*);((?:\\;|[^\[\]()]|\([^()]*\))*?)(?:\\right\s*)?([\])])|\\\{(.*?)\\\}/g;
  function flat(s) { return s.replace(/\\[;,:! ]|\\quad|\s+/g, '').replace(/−/g, '-'); }
  function endless(s) { return /inf|∞/.test(s); }

  /** «(−∞; −1] ∪ {2}» → [{ l: '(', from: '-\infty', to: '-1', r: ']' }, { l: '[', from: '2', to: '2', r: ']' }]. */
  T.spans = function (on) {
    var out = [];
    on.replace(RANGE, function (_, l, from, to, r, dots) {
      if (l) out.push({ l: l, from: flat(from), to: flat(to), r: r });
      else flat(dots.replace(/\\;/g, ' ')).split(';').forEach(function (p) { out.push({ l: '[', from: p, to: p, r: ']' }); });
    });
    return out;
  };
  /** Число запису; з літерами — NaN. */
  function num(tex) { var P = window.Plot, e = P.expr(P.plainTex(tex)); return e.f && !e.vars.length ? e.f({}) : NaN; }
  /** Номер точки: однаковий запис або те саме число (0,5 і 1/2). */
  function find(at, tex) {
    var s = flat(tex), v = num(tex);
    for (var i = 0; i < at.length; i++) if (flat(at[i]) === s || Math.abs(num(at[i]) - v) < 1e-9) return i;
    return -1;
  }

  /* ---------- Рядок ↔ блок ---------- */

  function trim(s) { return s.trim(); }
  function filled(s) { return !!s; }

  T.kinds = [
    { kind: 'case',
      read: function (s) { var m = /^\[([^\]]+)\]\s*(.*)$/.exec(s); return m && { kind: 'case', tag: m[1].trim(), tex: m[2] }; },
      write: function (b) { return '[' + b.tag + '] ' + b.tex; },
      tex: function (b) { return '\\[ ' + b.tag + ':\\quad ' + b.tex + ' \\]'; } },
    { kind: 'key',
      read: function (s) { return s[0] === '!' && { kind: 'key', tex: s.slice(1).trim() }; },
      write: function (b) { return '! ' + b.tex; },
      tex: function (b, say) { return '\\fbox{' + say(b.tex) + '}'; } },
    { kind: 'fork',
      read: function (s) {
        var m = /^\(гілки:\s*(.*)\)$/.exec(s);
        return m && { kind: 'fork', ways: m[1].split(/\s\|\|\s/).map(function (w) { return w.split(/\s\/\/\s/).map(trim); }) };
      },
      write: function (b) { return '(гілки: ' + b.ways.map(function (w) { return w.join(' // '); }).join(' || ') + ')'; },
      tex: function (b, say) {
        return '\\begin{columns}[t]\n' + b.ways.map(function (w) {
          return '\\column{' + (0.96 / b.ways.length).toFixed(2) + '\\textwidth}\n' + w.map(function (s) { return say(s.replace(/^!\s*/, '')); }).join('\\\\\n');
        }).join('\n') + '\n\\end{columns}';
      } },
    { kind: 'axis',
      read: function (s) {
        var m = /^\(вісь\s+([^:]+):(.*)\)$/.exec(s), b, parts;
        if (!m) return null;
        parts = m[2].split(/\s\|\s/).map(trim);
        b = { kind: 'axis', name: m[1].trim(), at: parts.shift().split(/\s*;\s*/).filter(function (p) { return p && !endless(p); }) };
        parts.forEach(function (p) {
          var on = p.replace(/^\$\s*(?:[a-z]\w*\s*\\in(?![a-z])\s*)?(.*)\$$/i, '$1');
          if (/^[+\-−\s]+$/.test(p)) b.signs = p;
          else if (/^\\(varnothing|emptyset)$/.test(on) || (T.spans(on).length && !on.replace(RANGE, '').replace(/\\cup|\s/g, ''))) b.on = on;
          else b.tag = p;
        });
        return b;
      },
      write: function (b) { return '(вісь ' + b.name + ': ' + [b.at.join('; '), b.signs, b.on, b.tag].filter(filled).join(' | ') + ')'; },
      tex: function (b, say) { return (b.tag ? say(b.tag) + ': ' : '') + (b.on ? '$' + b.name + ' \\in ' + b.on + '$' : '$' + b.name + '$: $' + b.at.join(';\\ ') + '$ (' + b.signs + ')'); } }
  ];

  /** Рядок із самої формули, записаний як текст, — формулою. */
  function dressed(s) {
    return /[=<>]|\\[a-z]/.test(s) && !/[а-яіїєґ$]/i.test(s) && !/^\s*([#!\[]|- )/.test(s) ? '$$ ' + s.trim() + ' $$' : s;
  }

  /** Текст → аркуші; рядок «---» починає новий. Заголовок, той самий, що на попередніх, удруге не пишемо. */
  T.pages = function (text) {
    var seen = {};
    return text.split(/^\s*-{3,}\s*$/m).map(function (t) {
      var p = B.fromLines(t.split('\n').map(dressed).join('\n'), { lang: 'uk', look: 'sheet' });
      if (seen[p.title]) p.title = '';
      seen[p.title] = true;
      return p;
    }).filter(function (p) { return p.title || p.blocks.length; });
  };

  /** Сусідні аркуші без власного заголовка — разом, доки вміщаються на один квадратний. */
  T.pack = function (pages) {
    return pages.reduce(function (out, p) {
      var last = out[out.length - 1], both = last && !p.title && Object.assign({}, last, { blocks: last.blocks.concat(p.blocks) });
      if (both && T.svg(both).h <= TALL) out[out.length - 1] = both;
      else out.push(p);
      return out;
    }, []);
  };

  /* ---------- Вісь: де точки, що заштриховано ---------- */

  /**
   * Вісь → { dots: ['full' | 'open' | 'tick', …], shade: [[від, до], …] }, де
   * місця — номери точок: −1 — лівий край осі (−∞), at.length — правий.
   */
  T.axis = function (b) {
    var dots = b.at.map(function () { return b.on ? 'tick' : 'full'; }), shade = [];
    function mark(i, own) { if (dots[i]) dots[i] = own || dots[i] === 'full' ? 'full' : 'open'; }
    T.spans(b.on || '').forEach(function (s) {
      var i = endless(s.from) ? -1 : find(b.at, s.from), j = endless(s.to) ? b.at.length : find(b.at, s.to);
      mark(i, s.l === '[');
      mark(j, s.r === ']');
      if (i < j && (i >= 0 || endless(s.from))) shade.push([i, j]);
    });
    return { dots: dots, shade: shade };
  };

  /** Усі точки цих осей за зростанням — разом із краями штриховки, яких у переліку забули. */
  function points(rows) {
    var at = [];
    function add(p) { if (!endless(p) && find(at, p) < 0) at.push(p); }
    rows.forEach(function (r) {
      r.at.forEach(add);
      T.spans(r.on || '').forEach(function (s) { add(s.from); add(s.to); });
    });
    return at.map(num).every(isFinite) ? at.sort(function (p, q) { return num(p) - num(q); }) : at;
  }
  /** Осі поруч: однієї літери — з тими самими точками; де є знаки — кожна зі своїми. */
  function level(rows) {
    var alike = rows.every(function (r) { return r.name === rows[0].name && !r.signs; });
    return rows.map(function (r) { return Object.assign({}, r, { at: points(alike ? rows : [r]) }); });
  }
  function shared(rows) { return rows.length > 1 && rows.every(function (r) { return r.name === rows[0].name && r.at.join() === rows[0].at.join(); }); }

  /* ---------- Малюнок ---------- */

  function line(x1, y1, x2, y2, color, w, dash) {
    return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) +
      '" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
  }
  /** Лінія зі стрілкою на кінці. */
  function arrow(x1, y1, x2, y2, color) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    function wing(d) { return line(x2, y2, x2 - 14 * Math.cos(a + d), y2 - 14 * Math.sin(a + d), color, 2.6); }
    return line(x1, y1, x2, y2, color, 2.6) + wing(0.45) + wing(-0.45);
  }
  /** Формула; з помилкою в записі — тими самими знаками: видно, що поправити. */
  function formula(tex, size, big) {
    if (/\\dfrac/.test(tex)) tex = tex.replace(/\\\\(?!\[)/g, '\\\\[8px]');            // рядки системи з дробами не злипаються
    return K.math(tex, size, big) || K.math('\\text{' + tex.replace(/[\\{}$]/g, ' ') + '}', size, big);
  }
  function put(m, x, top, color, k) { return '<g color="' + color + '">' + K.placeMath(m, x, top, k) + '</g>'; }

  /** Знак над віссю чи число під нею: { svg, h }; під ним біло — пунктир за цифри не чіпляється. */
  function small(tex, cx, top) {
    var m = formula(tex, FS * 0.8, false), h = m.asc + m.desc;
    return { svg: '<rect x="' + (cx - m.w / 2 - 3).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + (m.w + 6).toFixed(1) + '" height="' + h.toFixed(1) +
      '" fill="#fff"/>' + put(m, cx - m.w / 2, top, INK), h: h };
  }

  var DRAW = {
    math: function (b, pen) {
      var m = formula(b.tex, FS, true), left = pen.col || PAD, k = Math.min(1, (W - PAD - left) / m.w);
      var x = pen.col || (W - m.w * k) / 2;
      pen.svg += put(m, x, pen.y, INK, k);
      pen.mid = x + m.w * k / 2;
      pen.y += (m.asc + m.desc) * k + GAP;
    },

    text: function (b, pen) {
      var f = K.flow(b.tex, PAD, W - PAD, pen.y, FS * 0.88, INK);
      pen.svg += f.svg;
      pen.y = f.bottom + 6;
    },

    case: function (b, pen) {
      var tag = formula(b.tag + ':', FS, false), m = formula(b.tex, FS, true);
      pen.y += GAP;
      pen.col = Math.max(PAD + 190, PAD + tag.w + 28);
      var k = Math.min(1, (W - PAD - pen.col) / m.w), asc = Math.max(tag.asc, m.asc * k), base = pen.y + asc;
      pen.svg += put(tag, PAD, base - tag.asc, INK) + line(PAD, base + tag.desc + 7, PAD + tag.w, base + tag.desc + 7, RED, 3) +
        put(m, pen.col, base - m.asc * k, INK, k);
      pen.mid = pen.col + m.w * k / 2;
      pen.y = base + Math.max(tag.desc + 10, m.desc * k) + GAP;
    },

    key: function (b, pen) {
      var x = pen.col || PAD, f = K.flow(b.tex, x + 18, W - PAD - 18, pen.y + 8, FS, INK), w = Math.min(W - PAD - x, K.lineWidth(b.tex, FS) + 38);
      pen.svg += f.svg + '<rect x="' + x + '" y="' + pen.y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + (f.bottom + 8 - pen.y).toFixed(1) +
        '" rx="8" fill="none" stroke="' + RED + '" stroke-width="3"/>';
      pen.y = f.bottom + 8 + GAP;
    },

    fork: function (b, pen) {
      var n = b.ways.length, room = (W - PAD * 2 + 40) / n, top = pen.y + 44, bottom = top, from = pen.mid;
      b.ways.forEach(function (way, i) {
        var x = PAD + i * room, sub = { svg: '', y: top, col: x, mid: 0 }, head = x + Math.min(room - 40, K.lineWidth(way[0], FS)) / 2;
        pen.svg += arrow(from + (head - from) * 0.12, pen.y, head, top - 8, INK);
        way.forEach(function (s) {
          if (s[0] === '!') { DRAW.key({ tex: s.slice(1).trim() }, sub); return; }
          var f = K.flow(s, x, x + room - 40, sub.y, FS, INK);
          sub.svg += f.svg;
          sub.y = f.bottom;
        });
        pen.svg += sub.svg;
        bottom = Math.max(bottom, sub.y);
      });
      pen.y = bottom + GAP;
      pen.col = 0;
      pen.mid = W / 2;
    },

    /** Осі, що йдуть підряд: спільні краї, точки — на одних вертикалях. */
    axes: function (rows, pen) {
      rows = level(rows);
      var tagW = Math.max.apply(null, rows.map(function (r) { return r.tag ? K.lineWidth(r.tag, FS * 0.9) + 40 : 0; }));
      var x0 = PAD + tagW, x1 = W - PAD - 50, seen = [];
      function at(r, i) { return x0 + (x1 - x0) * (i + 1) / (r.at.length + 1); }
      pen.y += GAP;
      rows.forEach(function (r) {
        var A = T.axis(r), y = pen.y + 40, low = 0;
        if (r.tag) pen.svg += K.flow(r.tag, PAD, PAD + tagW, y - 30, FS * 0.9, INK).svg;
        A.shade.forEach(function (s) {
          for (var x = at(r, s[0]) + 5; x < at(r, s[1]) - 5; x += 13) pen.svg += line(x, y - 3, Math.min(x + 9, at(r, s[1])), y - 18, RED, 2.2);
        });
        pen.svg += arrow(x0, y, x1 + 18, y, INK) + small(r.name, x1 + 40, y - 14).svg;
        (r.signs || '').split(/\s+/).filter(filled).forEach(function (s, i) {
          pen.svg += small(s.split('').join('\\;\\;'), (at(r, i - 1) + at(r, i)) / 2, y - 34).svg;
        });
        r.at.forEach(function (p, i) {
          var x = at(r, i), name = small(p, x, y + 16);
          seen.push([x, y]);
          pen.svg += A.dots[i] === 'tick' ? line(x, y - 7, x, y + 7, INK, 2.4)
            : '<circle cx="' + x.toFixed(1) + '" cy="' + y + '" r="7" fill="' + (A.dots[i] === 'open' ? '#fff' : INK) + '" stroke="' + INK + '" stroke-width="2.6"/>';
          pen.svg += name.svg;
          low = Math.max(low, name.h);
        });
        pen.y = y + 16 + low + 14;
      });
      if (shared(rows)) pen.svg = rows[0].at.map(function (_, i) {
        return line(at(rows[0], i), seen[0][1], at(rows[0], i), pen.y - 8, '#9AA0BC', 2, '3 9');
      }).join('') + pen.svg;
      pen.y += GAP;
      pen.col = 0;
    }
  };
  DRAW.item = function (b, pen) { DRAW.text({ tex: '• ' + b.tex }, pen); };
  DRAW.figure = function (b, pen) { DRAW.text({ tex: '(' + b.tex + ')' }, pen); };

  /** Осі підряд — одним малюнком, решта — по одному. */
  function grouped(blocks) {
    var out = [];
    blocks.forEach(function (b) {
      var last = out[out.length - 1];
      if (b.kind !== 'axis') out.push(b);
      else if (last && last.kind === 'axes') last.rows.push(b);
      else out.push({ kind: 'axes', rows: [b] });
    });
    return out;
  }

  /** Аркуш → { w, h, svg }. Висота — за змістом, але не менша за tx.h (аркуші одного розвʼязання — рівні). */
  T.svg = function (tx) {
    return K.sans(function () {
      var pen = { svg: '', y: PAD * 0.8, col: 0, mid: W / 2 }, grid = '', i;
      tx = JSON.parse(JSON.stringify(tx).replace(/\\\\frac(?![a-z])/g, '\\\\dfrac'));          // дріб — на повний зріст і в рядку, і в системі
      if (tx.title) {
        var t = K.sans(function () { return K.flow(tx.title, PAD, W - PAD, pen.y, 44, INK); }, 700);
        pen.svg += t.svg;
        pen.y = t.bottom + 8;
      }
      grouped(tx.blocks).forEach(function (b) { DRAW[b.kind](b.rows || b, pen); });
      var H = Math.ceil(Math.max(tx.h || 0, pen.y + PAD * 0.6) / CELL) * CELL;
      for (i = CELL; i < W; i += CELL) grid += line(i, 0, i, H, GRID, 1.5);
      for (i = CELL; i < H; i += CELL) grid += line(0, i, W, i, GRID, 1.5);
      return {
        w: W, h: H,
        svg: '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + W + '" height="' + H +
          '" viewBox="0 0 ' + W + ' ' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + grid + pen.svg +
          '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" fill="none" stroke="#D3D8E8" stroke-width="2"/></svg>'
      };
    });
  };

  window.Sheet = T;
})();
