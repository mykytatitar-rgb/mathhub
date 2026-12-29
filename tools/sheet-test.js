/* Аркуш розвʼязання: рядки ↔ зміст ↔ малюнок.

   Запуск:  node tools/sheet-test.js

   Справжні frac.js, beamer.js, sheet.js; MathJax підставний: кожна формула — 100 px завширшки на знак,
   помилкова — та, у якій є «\bad». */

'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var cab = require('./cabinet'), same = cab.same, ok = cab.ok, scenario = cab.scenario;

function world() {
  var asked = [], win = { console: console, XMLSerializer: function () {} };
  win.window = win;
  win.MathJax = { tex2svg: function (tex) {
    asked.push(tex);
    var bad = /\\bad/.test(tex);
    return { querySelector: function (s) {
      if (s === 'svg') return { getAttribute: function () { return '0 -700 ' + tex.length * 100 + ' 900'; }, childNodes: [] };
      return bad ? {} : null;
    } };
  } };
  win.document = { createElement: function () { return { getContext: function () { return { measureText: function (s) { return { width: s.length * 17 }; } }; } }; } };
  vm.createContext(win);
  ['share/engine/frac.js', 'assets/js/beamer.js', 'assets/js/sheet.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), win, { filename: f }); });
  return { T: win.Sheet, B: win.Beamer, asked: asked };
}
function attrs(svg, tag) {
  return (svg.match(new RegExp('<' + tag + ' [^>]*>', 'g')) || []).map(function (s) {
    var o = {};
    s.replace(/([\w-]+)="([^"]*)"/g, function (_, k, v) { o[k] = isNaN(v) ? v : Number(v); });
    return o;
  });
}
var RED = '#D92D20';
function hatch(svg) { return attrs(svg, 'line').filter(function (l) { return l.stroke === RED && l['stroke-width'] === 2.2; }); }

var LINES = [
  '# Параметр і модуль',
  'Знайти $a$, при яких 2 розвʼязки.',
  '$$ a|x+1| + 2 = 0 $$',
  '(вісь x: -1; 1 | -- +- ++)',
  '[x \\le -1] -a(x+1) + 2 = 0',
  '! $a \\ge 2$',
  '(гілки: $a=0$ // $0=3$ — немає || $a \\ne 0$ // $x = \\frac{3}{a}$)',
  '(вісь a: -1; \\frac{1}{2} | (-\\infty; -1] \\cup (\\frac{1}{2}; +\\infty) | $x = |a|$)',
  '- перевірити межі'
].join('\n');

scenario('Рядки → зміст → ті самі рядки', function () {
  var w = world(), p = w.T.pages(LINES)[0];
  same([p.title, p.blocks.map(function (b) { return b.kind; })], ['Параметр і модуль', ['text', 'math', 'axis', 'case', 'key', 'fork', 'axis', 'item']], 'кожен рядок — свій вид');
  same(p.blocks[3], { kind: 'case', tag: 'x \\le -1', tex: '-a(x+1) + 2 = 0' }, 'випадок: мітка й формула');
  same(p.blocks[5].ways, [['$a=0$', '$0=3$ — немає'], ['$a \\ne 0$', '$x = \\frac{3}{a}$']], 'гілки й рядки в них');
  same(p.blocks[2], { kind: 'axis', name: 'x', at: ['-1', '1'], signs: '-- +- ++' }, 'вісь зі знаками');
  same(p.blocks[6], { kind: 'axis', name: 'a', at: ['-1', '\\frac{1}{2}'], on: '(-\\infty; -1] \\cup (\\frac{1}{2}; +\\infty)', tag: '$x = |a|$' }, 'вісь зі штриховкою; модуль у підписі не розрізає рядок');
  same(w.B.toLines(p), LINES, 'назад — без втрат');
  p.h = 900;
  same(w.B.fromLines(w.B.toLines(p), p), p, 'і правка лишає аркуш аркушем тієї ж висоти');
});

scenario('Кілька аркушів; звичайний слайд нових видів не знає', function () {
  var w = world(), all = w.T.pages('# Один\n$$ x $$\n---\n[x > 1] y\n---\n\n');
  same(all.map(function (p) { return [p.title, p.blocks.length]; }), [['Один', 1], ['', 1]], 'порожній аркуш не рахується');
  same(w.B.fromLines('! $a$\n[1] b', { lang: 'uk' }).blocks.map(function (b) { return b.kind; }), ['text', 'text'], 'у слайді це просто текст');
});

scenario('Зразок із підказки сервера: кожен рядок програма знає й малює без помилок', function () {
  var w = world(), src = fs.readFileSync(path.join(__dirname, '..', 'server/src/latex.ts'), 'utf8');
  var example = /=== EXAMPLE ===\n([\s\S]*?)\n=== END ===/.exec(src)[1], pages = w.T.pages(example);
  same(pages.map(function (p) { return p.title; }), ['Модуль і параметр', '', 'Скільки коренів'], 'аркуші');
  same(pages.map(function (p) { return w.B.toLines(p); }).join('\n---\n'), example, 'прочитано й записано назад без змін');
  var kinds = {};
  pages.forEach(function (p) { p.blocks.forEach(function (b) { kinds[b.kind] = 1; }); w.T.svg(p); });
  same(Object.keys(kinds).sort(), ['axis', 'case', 'fork', 'key', 'math', 'text'], 'усі види рядків');
  same(w.asked.filter(function (t) { return /^\\text/.test(t); }), [], 'жодної формули з помилкою');
  var last = pages[2].blocks;
  same([w.T.axis(last[0]).dots, w.T.axis(last[1]).dots], [['tick', 'full', 'open'], ['open', 'open', 'tick']], 'точки на осях');
});

scenario('Що модель пише не так, як просили, — стає на місце', function () {
  var T = world().T;
  function kinds(t) { return T.pages(t)[0].blocks.map(function (b) { return b.kind; }); }
  same(kinds('x = 3 - 2a\n(2a-1)x + 3 = 0\n3 - 2a \\le -1\nЗнайти $a$\nПри a = 2 коренів немає\nx\n- x = 1'), ['math', 'math', 'math', 'text', 'text', 'text', 'item'], 'формула без $$ — формулою; слова — словами');
  same(T.pages('(вісь a: -\\infty; -1; 2; +\\infty | (-\\infty; -1) \\cup (2; +\\infty))')[0].blocks[0].at, ['-1', '2'], 'нескінченність — не точка на осі');
  same(T.pages('# Т\n$$ x $$\n---\n# Т\n$$ y $$\n---\n# Інша\n$$ z $$').map(function (p) { return p.title; }), ['Т', '', 'Інша'], 'той самий заголовок удруге не пишемо');
});

scenario('Напівпорожні аркуші стають одним', function () {
  var w = world();
  function packed(t) { return w.T.pack(w.T.pages(t)).map(function (p) { return p.title + ':' + p.blocks.length; }); }
  function rows(n) { return new Array(n + 1).join('$$ x $$\n'); }
  same(packed(rows(3) + '---\n' + rows(4) + '---\n' + rows(2)), [':9'], 'усе вміщається на один');
  var tall = packed(rows(12) + '---\n' + rows(12) + '---\n' + rows(2));
  same(tall, [':12', ':14'], 'повний лишається сам, короткий кінець — до попереднього');
  same(packed(rows(2) + '---\n# Висновок\n' + rows(2)), [':2', 'Висновок:2'], 'зі своїм заголовком — своїм аркушем');
  ok(w.T.pack(w.T.pages(rows(12) + '---\n' + rows(14))).every(function (p) { return w.T.svg(p).h <= 1116; }), 'і жоден не вищий за квадратний');
});

scenario('Вісь: які точки зафарбовано і що заштриховано', function () {
  var T = world().T;
  function axis(on, at) { return T.axis({ at: at || ['-1', '2'], on: on }); }
  same(axis('(-\\infty; -1] \\cup (2; +\\infty)'), { dots: ['full', 'open'], shade: [[-1, 0], [1, 2]] }, 'дужка квадратна — зафарбована');
  same(axis('[2; +\\infty)'), { dots: ['tick', 'full'], shade: [[1, 2]] }, 'не межа — лише риска');
  same(axis('(−1; 2)'), { dots: ['open', 'open'], shade: [[0, 1]] }, 'мінус буває й довгий');
  same(axis('[f(1); 2]', ['f(1)', '2']), { dots: ['full', 'full'], shade: [[0, 1]] }, 'дужки в самому числі');
  same(T.axis({ at: ['0'], signs: '- +' }), { dots: ['full'], shade: [] }, 'лише знаки');
});

scenario('Малюнок осей: спільні вертикалі, штриховка рівно між точками', function () {
  var w = world();
  function svg(t) { return w.T.svg(w.T.pages(t)[0]).svg; }
  var two = svg('(вісь a: -1; 2 | [2; +\\infty) | $x$)\n(вісь a: -1; 2 | (-\\infty; -1) | $x = 3 - 2a$)'), dots = attrs(two, 'circle');
  same(dots.map(function (d) { return d.fill; }), ['#17163A', '#fff'], 'зафарбована й порожня');
  var dash = attrs(two, 'line').filter(function (l) { return l['stroke-dasharray']; }).map(function (l) { return l.x1; });
  same([dash.length, dash[0], dash[1]], [2, dots[1].cx, dots[0].cx], 'пунктир — через ті самі точки обох осей');
  var h = hatch(two), right = h.filter(function (l) { return l.x1 > dots[0].cx; }), left = h.filter(function (l) { return l.x2 < dots[1].cx + 1; });
  ok(right.length > 5 && left.length > 5 && right.length + left.length === h.length, 'заштриховано праворуч від 2 і ліворуч від −1, більше ніде');
  ok(attrs(svg('(вісь a: 1 | - +)'), 'line').every(function (l) { return !l['stroke-dasharray']; }), 'одна вісь — без пунктиру');
  same(hatch(svg('(вісь a: 1 | - +)')).length, 0, 'і без штриховки');
});

scenario('Аркуш цілий: усе всередині, висота росте й вирівнюється', function () {
  var w = world(), p = w.T.pages(LINES)[0], one = w.T.svg(p);
  ok(!/NaN|undefined|null/.test(one.svg), 'без порожніх чисел');
  var far = attrs(one.svg, 'rect').concat(attrs(one.svg, 'circle')).filter(function (r) { return (r.y || r.cy || 0) + (r.height || 0) > one.h; });
  same(far.length, 0, 'нічого не вилазить донизу');
  ok(one.h > w.T.svg(w.T.pages('$$ x $$')[0]).h, 'більше рядків — вищий');
  same(one.h % 36, 0, 'низ — по лінії клітинки');
  p.h = 3600;
  same(w.T.svg(p).h, 3600, 'поруч із вищим — такий самий');
  ok(w.asked.some(function (t) { return /\\dfrac/.test(t); }) && !w.asked.some(function (t) { return /\\frac/.test(t); }), 'дроби — на повний зріст');
  same(p.blocks[5].ways[1][1], '$x = \\frac{3}{a}$', 'а зміст лишився, як написали');
});

scenario('Випадок веде за собою формули; довга — вміщається; помилкова — видно', function () {
  var w = world();
  function xs(t) { return attrs(w.T.svg(w.T.pages(t)[0]).svg, 'svg').slice(1).map(function (s) { return [Math.round(s.x), Math.round(s.width)]; }); }
  var c = xs('[x > 1] a = b\n$$ c $$\n(вісь x: 1 | - +)\n$$ c $$');
  same(c[1][0], c[2][0], 'формула під формулою випадку');
  ok(c[c.length - 1][0] > c[1][0], 'після осі — знову посередині');
  var long = xs('$$ ' + new Array(500).join('x') + ' $$')[0];
  ok(long[0] >= 60 && long[1] > 900 && long[0] + long[1] <= 1020, 'довга формула — у полях');
  w.T.svg(w.T.pages('$$ \\bad{x} $$')[0]);
  same(w.asked[w.asked.length - 1], '\\text{ bad x  }'.replace('  }', ' }'), 'запис із помилкою — текстом, аркуш не падає');
});

scenario('Файл .tex знає всі рядки аркуша', function () {
  var w = world(), tex = w.B.toTex(w.T.pages(LINES + '\n$$ \\cut{ax} $$'));
  ok(tex.indexOf('\\usepackage{cancel}') > 0 && tex.indexOf('\\fbox{$a \\ge 2$}') > 0 && tex.indexOf('\\begin{columns}') > 0, 'рамка, колонки, скорочене');
  ok(tex.indexOf('x \\le -1:\\quad -a(x+1) + 2 = 0') > 0 && tex.indexOf('$a \\in (-\\infty; -1]') > 0, 'випадок і вісь');
  ok(w.B.toTex([{ title: '', blocks: [{ kind: 'math', tex: 'x' }] }]).indexOf('cancel') < 0, 'звичайному слайду зайвого не треба');
});

cab.run();
