/* Скласти тренажер «Мерзляк» із записаних пунктів.

     node tools/trainer_build.js            — усе
     node tools/trainer_build.js a8/01      — лише перевірити один пункт

   Звідки: tools/books/trainer/<книга>/_toc.txt і <пункт>.txt (поза git: умови
           задач — чужий текст), креслення — tools/trainer/scenes/*.js.
   Куди:   assets/data/trainer/… — далі їх шифрує tools/bank_seal.js.

   Запис пункту — простий текст, рядок за рядком; рядок без позначки
   продовжує попередній:
     @title, @pages 5-12       назва й сторінки книжки
     @lead, @think, @scene     задача-гачок на початку, запитання до неї, креслення
     ## Назва                  аркуш теорії (рядки «:», а далі — те саме словами: «> » — правило, «- » — перелік)
     : рядок                   рядок аркуша, у теорії чи в розвʼязанні: здебільшого сама формула; «: $=…$» продовжує попередній
     :< умова | рядок | …      гілка: випадок і що в ньому виходить; «= …» у ній — відповідь у рамці. Гілки поспіль — поруч
     :! рядок                  головне — у рамці
     @say …                    одним реченням, своїми словами
     %% 2                      приклад із книжки, номер
     == 1.12 2 дім ключ с.7    задача: номер, рівень 1–4 (° • •• *), домашня, ключова, сторінка книжки
     ? підказка   1) пункт   - крок   = відповідь   ! варто знати   ~ що показати
     ^ рисунок                 рисунок до умови;  ^= рисунок — до відповіді (див. trainer_fig.js)
     & …                       чим перевірити (див. trainer_check.js) */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var checker = require('./trainer_check.js'), fig = require('./trainer_fig.js').fig;

/** Лише непорожні поля, у сталому порядку — щоб незмінений пункт давав той самий файл. */
function pick(o, keys) {
  var out = {};
  keys.forEach(function (k) { if (o[k] !== undefined && o[k] !== '') out[k] = o[k]; });
  return out;
}
function tidyItem(it) { return pick(it, ['q', 'h', 'z', 's', 'a', 'fig', 'note', 'v', 'ck']); }
function tidyTask(t) { return Object.assign(pick(t, ['n', 'l', 'home', 'key', 'pg', 'q', 'fig', 'h']), { i: t.i.map(tidyItem) }); }

/** Дописати рядок до поля: { get, add } — так працюють і рядки-продовження. */
function field(o, k) { return function (s) { o[k] = o[k] ? o[k] + '\n' + s : s; }; }
/** Текст, у якому порожній рядок — абзац. Деінде порожні рядки лише для ока. */
function paragraphs(add) { add.gaps = true; return add; }
function slot(list) { var i = list.length; list.push(''); return function (s) { list[i] = list[i] ? list[i] + '\n' + s : s; }; }

/* Що робить рядок із позначкою. S — стан читання: P — пункт, card — картка, t — задача, it — її пункт. */
function newItem(S, own) { S.it = { s: [], own: own }; S.t.i.push(S.it); return S.it; }
function item(S) { return S.it || newItem(S); }

/* Рядок аркуша: просто рядок, { r: у рамці } або { f: [[умова, рядок, …], …] } — гілки поруч. */
var ROW = {
  '': function (z, s) { z.push(s); },
  '!': function (z, s) { z.push({ r: s }); },
  '<': function (z, s) {
    if (!(z[z.length - 1] || {}).f) z.push({ f: [] });
    z[z.length - 1].f.push(s.split(' | '));
  }
};

var MARKS = [
  [/^@title\s+(.+)/, function (S, m) { S.P.t = m[1]; }],
  [/^@pages\s+(\d+)-(\d+)$/, function (S, m) { S.P.pg = [+m[1], +m[2]]; }],
  [/^@lead\s+(.+)/, function (S, m) { S.P.lead = { q: m[1], think: [] }; return field(S.P.lead, 'q'); }],
  [/^@think\s+(.+)/, function (S, m) { var add = slot(S.P.lead.think); add(m[1]); return add; }],
  [/^@scene\s+(.+)$/, function (S, m) { (S.card || S.P.lead).v = m[1]; }],
  [/^@say\s+(.+)/, function (S, m) { S.card.say = m[1]; return field(S.card, 'say'); }],
  [/^:([<!]?)\s+(.+)/, function (S, m) { var o = S.card || (S.t && item(S)); if (!o) throw new Error('аркуш — у картці чи в задачі'); ROW[m[1]](o.z = o.z || [], m[2]); return S.card && paragraphs(field(S.card, 'b')); }],
  [/^##\s+(.+)/, function (S, m) { S.t = S.it = null; S.card = { h: m[1] }; S.P.th.push(S.card); return paragraphs(field(S.card, 'b')); }],
  [/^%%\s+(\S+)$/, function (S, m) { S.card = S.it = null; S.t = { n: m[1], i: [] }; S.P.ex.push(S.t); return field(S.t, 'q'); }],
  [/^==\s+(\d+\.\d+)\s+([1-4])((?:\s+(?:дім|ключ|с\.\d+))*)$/, function (S, m) {
    S.card = S.it = null;
    var page = /с\.(\d+)/.exec(m[3]);
    S.t = { n: m[1], l: +m[2], home: /дім/.test(m[3]) ? 1 : undefined, key: /ключ/.test(m[3]) ? 1 : undefined, pg: page ? +page[1] : undefined, i: [] };
    S.P.ts.push(S.t);
    return field(S.t, 'q');
  }]
];
/* Позначки всередині задачі: у картці теорії ті самі знаки — просто текст. */
var IN_TASK = [
  [/^(\d+)\)\s+(.+)/, function (S, m) { var add = field(newItem(S, true), 'q'); add(m[2]); return add; }],
  [/^\?\s+(.+)/, function (S, m) { var add = field(S.it && S.it.own ? S.it : S.t, 'h'); add(m[1]); return add; }],
  [/^-\s+(.+)/, function (S, m) { var add = slot(item(S).s); add(m[1]); return add; }],
  [/^=\s+(.+)/, function (S, m) { var add = field(item(S), 'a'); add(m[1]); return add; }],
  [/^!\s+(.+)/, function (S, m) { var add = field(item(S), 'note'); add(m[1]); return add; }],
  [/^~\s+(.+)/, function (S, m) { var add = field(item(S), 'v'); add(m[1]); return add; }],
  [/^\^(=)?\s*(.+)/, function (S, m) { (m[1] ? item(S) : S.t).fig = m[2]; }],
  [/^&(!|-)?\s*(.*)/, function (S, m) { var it = item(S); it.ck = (it.ck || []).concat((m[1] || '') + m[2]); }]
];

/** Перша позначка, що підходить. → чим продовжувати рядок без позначки. */
function apply(list, S, line) {
  return list.some(function (r) {
    var m = r[0].exec(line);
    if (m) S.more = r[1](S, m) || null;
    return !!m;
  });
}

/** Рядок за рядком; на чому спіткнулось — помилка з номером рядка. */
function eachLine(text, read) {
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (raw, i) {
    var line = raw.trim();
    try {
      if (!/^\/\//.test(line)) read(line);
    } catch (e) {
      throw new Error('рядок ' + (i + 1) + ': ' + e.message + ' — «' + line.slice(0, 60) + '»');
    }
  });
}

/** Рядок без позначки продовжує попередній. */
function goOn(S, line) {
  if (/^(==|%%|@)/.test(line)) throw new Error('не розумію запису');
  if (!S.more) throw new Error(S.t ? 'до чого цей рядок?' : 'немає ні задачі, ні картки');
  S.more(line);
}

function parse(text) {
  var S = { P: { t: '', pg: null, lead: null, th: [], ex: [], ts: [] }, more: null };
  eachLine(text, function (line) {
    var gap = !line && !(S.more && S.more.gaps);
    if (!gap && !apply(MARKS, S, line) && !(S.t && apply(IN_TASK, S, line))) goOn(S, line);
  });
  S.P.th = S.P.th.map(function (c) { c.b = (c.b || '').trim(); return pick(c, ['h', 'z', 'b', 'say', 'v']); });
  S.P.ex = S.P.ex.map(tidyTask);
  S.P.ts = S.P.ts.map(tidyTask);
  return S.P;
}

/* ============================================================
   Зміст книжки: _toc.txt
   ============================================================ */

var TOC = [
  [/^@(title|sub|by|src)\s+(.+)/, function (B, m) { B[m[1]] = m[2]; }],
  [/^@(year|off)\s+(-?\d+)$/, function (B, m) { B[m[1]] = +m[2]; }],
  [/^@file\s+(.+)/, function (B, m) { B.files.push(m[1]); }],
  [/^@scan$/, function (B) { B.scan = true; }],
  [/^§\s*(\d+)\s+(.+)/, function (B, m) { B.sec.push({ n: m[1], t: m[2], p: [] }); }],
  [/^(\d+)\s+(\d+)-(\d+)\s+(.+)/, function (B, m) { B.sec[B.sec.length - 1].p.push({ n: m[1], t: m[4], pg: [+m[2], +m[3]] }); }]
];

function readToc(text) {
  var B = { files: [], sec: [] };
  eachLine(text, function (line) {
    if (line && !apply(TOC, B, line)) throw new Error('не розумію запису');
  });
  return B;
}

/** Чи зміст узгоджений: усе названо, пункти — підряд, сторінки — вперед. */
function tocFaults(B) {
  var was = { n: 0, pg: [0, 0] }, out = ['title', 'sub', 'by', 'src', 'year', 'off'].filter(function (k) { return B[k] === undefined; }).map(function (k) { return 'немає @' + k; });
  points(B).forEach(function (p) {
    if (+p.n !== +was.n + 1) out.push('після пункту ' + was.n + ' іде ' + p.n);
    if (p.pg[0] < was.pg[1] || p.pg[1] < p.pg[0]) out.push('сторінки пункту ' + p.n + ' йдуть назад');
    was = p;
  });
  return out;
}
function points(B) { return B.sec.reduce(function (l, s) { return l.concat(s.p); }, []); }

/* ============================================================
   Ще не написаний пункт: самі умови з книжки
   ============================================================ */

var FN = 'arcsin|arccos|arcctg|arctg|sin|cos|ctg|tg|log|lg|ln|sgn', NUMBER = '\\d+(?:,\\d+)?', SIGN = '[<>≤≥=≠+−∪∩∈·]';
/* Формулу з PDF рве прямий шрифт: дужки, риски модуля, числа й назви функцій опиняються поза $…$. */
var BEFORE = new RegExp('(?:(?:' + FN + ')\\s*|[(\\[]\\s*−?' + NUMBER + '\\s*;\\s*|[|([√−]\\s*|\\\\\\{\\s*|' + NUMBER + '(?:\\s*' + SIGN + '\\s*)?)+$');
var AFTER = new RegExp('^(?:\\s*[|)\\]]|\\s*\\\\\\}|\\s*' + SIGN + '\\s*' + NUMBER + '(?![\\d)]))+');
var BETWEEN = new RegExp('^(?=.*\\S)(?!.*\\d\\)\\s)(?:' + FN + '|[A-Za-z]|\\\\[{}]|[ \\d|()[\\]√∖:]|' + SIGN + ')*$');

function count(s, re) { return (s.match(re) || []).length; }
/** Скільки дужок закрито, не відкривши. */
function unopened(s) { return count(s, /[)\]]/g) - count(s, /[([]/g); }

/** Номер пункту, що потрапив у формулу («$x>0; 2)$ якщо…»), — назад у текст. */
function numbersOut(s) {
  return s.replace(/\$([^$]*)\$/g, function (_, f) {
    var depth = 0;
    return '$' + f.replace(/(^|[;.,])\s*(\d{1,2}\))(?=\s|$)|[([]|[)\]]/g, function (t, sep, n) {
      if (n && !depth) return '$' + sep + ' ' + n + ' $';
      depth += /[([]/.test(t) ? 1 : -1;
      return t;
    }) + '$';
  }).replace(/\$\s*\$/g, '');
}

/* Проміжок із самих чисел і множина стоять у PDF поза $…$; у множині бувають і слова, і свої формули. */
var BOUND = '\\s*[−–+]?\\s*(?:∞|' + NUMBER + ')\\s*', ALONE = new RegExp('(\\$[^$]*\\$)|\\\\\\{(?:[^{}$\\\\]|\\$[^$]*\\$)*\\\\\\}|[(\\[]' + BOUND + ';' + BOUND + '[)\\]]', 'g');

/* Формула не починається й не закінчується знаком дії: там її розірвало. */
var TORN_END = new RegExp('(?:' + SIGN + '|[(\\[,;:])\\s*$'), TORN_START = /^\s*[=<>≤≥≠+∪∩∈)\]]/;
function torn(a, gap, b) { return !gap.trim() && (TORN_END.test(a) || TORN_START.test(b)); }

/** Формули, між якими немає слів, — одна формула. x — текст (x[0] — перед першою формулою), m — формули. */
function joined(x, m) {
  var X = [], M = [];
  m.forEach(function (f, i) {
    var last = M[M.length - 1];
    // «[2; » і «+∞)» — одна дужка, тож крапка з комою в ній формули не ділить
    if (i && (torn(last, x[i], f) || BETWEEN.test(unopened(last + x[i]) < 0 ? x[i].replace(/[;,]/g, '') : x[i]))) M[M.length - 1] += x[i] + f;
    else { X.push(x[i]); M.push(f); }
  });
  return { x: X.concat(x[m.length]), m: M };
}

/** Повернути у формулу її початок і кінець. Дужка, яку відкрито в реченні, лишається реченню. */
function whole(before, f, after) {
  var a = (BEFORE.exec(before) || [''])[0], z = (AFTER.exec(after) || [''])[0];
  while (count(a, /[([]/g) > Math.max(0, unopened(f + z))) a = a.replace(/^[^([]*[([]\s*/, '');
  while (unopened(a + f + z) > 0 && /[)\]]/.test(z)) z = z.replace(/\s*[)\]][^)\]]*$/, '');
  return { f: a + f + z, before: before.slice(0, before.length - a.length), after: after.slice(z.length) };
}

var TOKEN = new RegExp('\\\\(?:begin|end)\\{\\w+\\}|\\\\[a-zA-Z]+|\\\\[^]|' + FN + '|\\.{3}|' + NUMBER + '|[А-Яа-яІіЇїЄєҐґʼ’]+|\\s+|[^]', 'g');
var KIND = [
  ['script', /^[\^_]$/], ['open', /^([([{]|\\\{|\\begin.*)$/], ['close', /^([)\]}]|\\\}|\\end.*)$/], ['bar', /^\|$/], ['sign', /^[+−±∓]$/],
  ['wide', /^[=<>≤≥≠≈≡∈∉⊂⊆∪∩∖→⇒⇔∥⊥:]$/], ['comma', /^[,;]$/], ['tight', /^([·×\/]|\\\\)$/], ['fn', new RegExp('^(' + FN + ')$')], ['word', /^[а-яіїєґ]/i],
  ['prefix', /^([∠△√]|\\[a-z]+)$/i], ['post', /^[°′!%]$/], ['value', /[^]/]
];
var REPEATED = /^[=<>≤≥≠+−∪∩·]$/, SHOWN = { sgn: '\\mathrm{sgn}', '...': '…' };
/** Що це за знак саме тут: риска модуля відкриває чи закриває, мінус — дія чи частина числа. S.value — чи щойно закінчилось значення. */
function kindOf(S, t) {
  var kind = KIND.filter(function (k) { return k[1].test(t); })[0][0];
  if (kind === 'bar') { kind = S.value && S.bars ? 'close' : 'open'; S.bars += kind === 'open' ? 1 : -1; }
  return kind === 'sign' && !S.value ? 'prefix' : kind;
}
/** Наступний знак формули — до вже набраного. */
function put(S, t) {
  var kind = kindOf(S, t), tight = S.scripts[S.scripts.length - 1], name = SHOWN[t] || (kind === 'fn' ? '\\' + t : t);
  if (t === '{') S.scripts.push(tight || S.last === 'script');
  if (t === '}') S.scripts.pop();
  if (!/^(wide|sign)$/.test(kind)) S.out += (apart(S, t, kind) ? ' ' : '') + name;
  else S.out = tight ? S.out + t : S.out.trimEnd() + ' ' + t + ' ';
  S.value = /^(value|close|post)$/.test(kind);
  S.last = kind;
  S.gap = false;
}
/** Рівні проміжки у формулі: довкола знаків — по одному, біля дужок, рисок модуля й у степенях — жодного. */
function spaced(tex) {
  var S = { out: '', last: '', value: false, bars: 0, scripts: [], gap: false }, was = '';
  (tex.replace(/[–-]/g, '−').match(TOKEN) || []).forEach(function (t) {
    if (!t.trim()) S.gap = true;
    else if (t !== was || !REPEATED.test(t)) put(S, was = t);                    // знак, повторений на переносі рядка, — один
  });
  return S.out.trim();
}
var AFTER_FN = new RegExp('\\\\(?:' + FN + ')(?:[\\^_]\\{[^{}]*\\})+$');
/* Книжкові проміжки, які лишаємо: між розрядами числа, між відрізками, перед координатами точки. [що вже набрано, що далі] */
var KEEP = [[/\d$/, /^\d/], [/[A-Z]$/, /^[A-Z]/], [/[A-Z]{2}$/, /^\($/], [AFTER_FN, /[^]/], [/\\end\{cases\}$/, /^[^.,;:]/]];
function apart(S, t, kind) {
  if (S.last === 'fn') return /^[a-zα-ωπ\d]/i.test(t);
  return S.gap && (/^(comma|word)$/.test(S.last) || kind === 'word' || KEEP.some(function (k) { return k[0].test(S.out) && k[1].test(t); }));
}

/** Пункти, набрані в книжці стовпчиками (1, 3, 2, 4), — за номерами. */
function inOrder(s) {
  var parts = s.split(/\n(?=\d{1,2}\) )/), first = /^\d{1,2}\) /.test(parts[0]) ? [] : parts.splice(0, 1);
  var sorted = parts.slice().sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
  return first.concat(sorted.every(function (p, i) { return parseInt(p, 10) === i + 1; }) ? sorted : parts).join('\n');
}

/** Формули цілі, проміжки рівні, слова від формул відділено. */
function formulas(s) {
  s = s.replace(ALONE, function (all, formula) { return formula || '$' + all.replace(/\$/g, '') + '$'; });
  var parts = numbersOut(s.replace(/(^|[\s(;,|])–(?=\s?[\d$|\\])/g, '$1−').replace(/\\(?=\s*\$|\s+ℤ)/g, '∖')).split('$');
  var J = joined(parts.filter(function (_, i) { return i % 2 === 0; }), parts.filter(function (_, i) { return i % 2; }));
  J.m.forEach(function (f, i) {
    var w = whole(J.x[i], f, J.x[i + 1]), end = /^([^]*?)\s*([.,;:]?)\s*$/.exec(w.f);
    J.m[i] = '$' + spaced(end[1]) + '$' + end[2];
    J.x[i] = /^\s*\^/.test(w.f) ? w.before : w.before.replace(/([а-яіїєґ])$/i, '$1 ');       // «см²» — разом
    J.x[i + 1] = w.after.replace(/^([а-яіїєґ])/i, ' $1');
  });
  return J.x.map(function (text, i) { return text + (J.m[i] || ''); }).join('').replace(/ +/g, ' ');
}

/** Кожен пункт — зі свого рядка. «2)» у кінці проміжку (−1; 2) — не номер: там дужку вже відкрито. */
function lines(s) {
  var depth = 0;
  return s.replace(/\$[^$]*\$|([;.,:])\s+(\d{1,2}\))(?=\s)|(?:^|\n)\d{1,2}\)|[([]|[)\]]/g, function (t, sep, n) {
    if (t[0] === '$' || /^\n?\d/.test(t)) return t;
    if (n && !depth) return sep + '\n' + n;
    depth = Math.max(0, depth + (/^[([]/.test(t) ? 1 : -1));
    return t;
  }).split('\n').map(function (l) { return l.trim(); }).filter(Boolean).join('\n');
}

/** Умова, витягнута з PDF, → як у книжці: формули цілі, кожен пункт — зі свого рядка. */
function clean(s) { return inOrder(lines(formulas(s.replace(/\\sqrt\[[012]\]/g, '\\sqrt')))); }

/* Так витяг виглядає, коли рядки PDF перемішались: межа під «lim» чи «max» розсипана між літерами, корінь 64-го степеня, два індекси
   поспіль, самотня дужка в показнику, порожні дужки, — або умова обірвалась. */
var MUSH = /_\{[^{}]*[[\]→][^{}]*\}|_\{[^{}]*\}_\{|\^\{\(\}|\\sqrt\[\d{2,}\]|\(\s*\)|(?::|\d\))$/;

/** Умова чи відповідь, яку можна показати; '' — витяг зламаний: на екрані була б каша. */
function sound(s, tidy) {
  if (count(s, /\$/g) % 2 || count(s, /\{/g) !== count(s, /\}/g)) return '';
  var c = tidy(s);
  return MUSH.test(c.trim()) || leftover(c) ? '' : c;
}

/* Відповіді в кінці книжки: «$» там довкола слів, а не формул, тож формулою стає все, де немає кирилиці. */
function answerOf(t) {
  var next = new RegExp('\\s' + parseInt(t.n, 10) + '\\.\\s?\\d+\\.\\s[^]*$'), s = t.a.replace(/\$/g, '').replace(/\s+/g, ' ').replace(next, '').replace(/^(\s*1\) [^]*?)\s1\) [^]*$/, '$1');
  s = s.replace(/(?:В|B)\s?(?:к|k)\s?(?:а|a)-?\s?зів\s?(?:к|k)(?:а|a)/g, 'Вказівка').replace(/[^А-Яа-яІіЇїЄєҐґʼ’]+/g, function (run) {
    var m = /^((?:[\s.,;:]|\((?![^()]*\)))*)([^]*?)([\s.,;:(]*)$/.exec(run);
    return /[A-Za-zα-ωΑ-Ω\d∞ℝ∅]/.test(m[2]) ? m[1] + '$' + m[2] + '$' + m[3] : run;
  });
  return sound(s, formulas).trim().replace(/\.$/, '');
}
/** Назва наступного розділу, що прилипла до останньої задачі пункту. */
function ownText(p) { return p.replace(/\s*\|?\s*\$?\s*ВПРАВИ ДЛЯ ПОВТОРЕННЯ[^]*$/, ''); }

/** Задача, витягнута з PDF, → задача тренажера. mark — позначка книжки: 0 — жодної (вправи для повторення). */
function bareTask(t, off) {
  var own = t.mark === undefined || t.mark > 0;
  var pg = t.page - off, q = sound(ownText(t.p), clean);
  return Object.assign(pick({ n: t.n, l: own ? t.mark || t.lvl : 2, home: t.home, key: t.key, rep: own ? undefined : 1, pg: pg, pic: t.fig || t.table || !q ? 1 : undefined, q: q || 'Умова — на с. ' + pg + ' книжки.' },
    ['n', 'l', 'home', 'key', 'rep', 'pg', 'pic', 'q']), { i: [pick({ a: t.a ? answerOf(t) : '' }, ['a'])] });
}

/** Умови книжки за пунктами: { '2': [задача, …] }. Береться перший файл, що є. */
function conditions(dirs, src) {
  var f = dirs.map(function (d) { return path.join(d, src + '.json'); }).filter(fs.existsSync)[0], by = {};
  if (f) JSON.parse(fs.readFileSync(f, 'utf8')).tasks.forEach(function (t) {
    var n = parseInt(t.point, 10);                              // «13. Многогранники…» — це пункт 13
    (by[n] = by[n] || []).push(t);
  });
  return by;
}

/* ============================================================
   Чи не дійде до читача щось зламане
   ============================================================ */

var site = null;
/** Той самий MathFmt, що й на сторінці. */
function mathText(s) {
  if (!site) {
    site = { console: console };
    site.window = site;
    vm.createContext(site);
    ['share/engine/frac.js', 'share/engine/plot.js', 'assets/js/mathfmt.js'].forEach(function (f) { vm.runInContext(read(path.join(__dirname, '..', f)), site, { filename: f }); });
  }
  return site.MathFmt.text(s);
}

/** Що лишиться на екрані сирим: команда TeX, долар, степінь поза формулою, скісна риска, зірочки. '' — нічого. */
function leftover(s) {
  var html = mathText(s), m = /\\[a-z]*|\$|undefined|\*\*|\S*[\^_]\S*|[\dA-Za-z)]\s*\/\s*[\dA-Za-z(]/i.exec(html.replace(/<[^>]*>/g, ' ').replace(/ +/g, ' '));
  return m ? m[0] : /undefined/.test(html) ? 'undefined' : '';
}

/** Знаки запису, яких читач не бачить: у картці — жирне, правило й перелік, на аркуші — жирне. */
var UNSEEN = { b: /^(> |- )/gm, z: '', f: '', r: '' };
/** Усе, що бачить читач: [де, текст]. */
function shown(P) {
  var out = [];
  (function walk(o, at, key) {
    if (typeof o === 'string') {
      if (!/^(n|v|ck)$/.test(key)) out.push([at, key in UNSEEN ? o.replace(/\*\*([^*]+)\*\*/g, '$1').replace(UNSEEN[key], '') : o]);
    } else if (o && typeof o === 'object') {
      Object.keys(o).forEach(function (k) { walk(o[k], o.n || o.h || at, Array.isArray(o) ? key : k); });
    }
  })(P, 'початок', '');
  return out;
}

/** Рядки «@назва …» пункту. */
function sceneLines(P) {
  return [P.lead].concat(P.th).concat(P.ex.concat(P.ts).reduce(function (l, t) { return l.concat(t.i); }, []))
    .reduce(function (l, c) { return l.concat((c && c.v || '').match(/^@.+$/gm) || []); }, []);
}

/** Креслення, на які посилається пункт. */
function scenesOf(P) {
  var cards = [P.lead].concat(P.th).map(function (c) { return c && c.v; }).filter(function (v) { return /^\w+$/.test(v || ''); });      // рядок із формулою бібліотеки не потребує
  P.ex.concat(P.ts).forEach(function (t) {
    t.i.forEach(function (it) { (it.v || '').replace(/^@(\S+)/gm, function (_, name) { cards.push(name); }); });
  });
  return cards;
}

/** Рисунки пункту — рядками запису. */
function drawings(P) {
  return P.ex.concat(P.ts).reduce(function (l, t) { return l.concat(t.fig, t.i.map(function (it) { return it.fig; })); }, []).filter(Boolean);
}

/** Сторінка кожної задачі: або жодної (старі теми), або в усіх і з цієї теми. */
function strayPages(P) {
  if (!P.ts.some(function (t) { return t.pg; })) return [];
  return P.ts.filter(function (t) { return !(t.pg >= P.pg[0] && t.pg <= P.pg[1]); }).map(function (t) { return t.n + (t.pg ? ': с. ' + t.pg + ' — не з цієї теми (с. ' + P.pg.join('–') + ')' : ': не вказано сторінку'); });
}
/** Написаний пункт: що хибне, чого ніхто не підтвердив. n рахує підтверджене. */
function faults(P, p, lib, n) {
  var out = [];
  if (P.t !== p.t || String(P.pg) !== String(p.pg)) out.push('у змісті «' + p.t + '», с. ' + p.pg.join('–') + ', а тут «' + P.t + '», с. ' + (P.pg || []).join('–'));
  P.ex.map(function (t) { return ['приклад ' + t.n, t]; }).concat(P.ts.map(function (t) { return [t.n, t]; })).forEach(function (x) {
    var r = checker.check(x[1]);
    r.bad.forEach(function (m) { out.push(x[0] + ': хибно — ' + m); });
    r.eye.forEach(function (m) { out.push(x[0] + ': глянути самому — ' + m); });
    n[r.hand.length ? 'hand' : 'sure']++;
  });
  shown(P).forEach(function (x) { var l = leftover(x[1]); if (l) out.push(x[0] + ': на екрані лишиться «' + l + '»'); });
  out = out.concat(strayPages(P));
  drawings(P).forEach(function (f) { try { fig(f); } catch (e) { out.push(e.message); } });
  if (Object.keys(lib).length) scenesOf(P).filter(function (s) { return !lib[s]; }).forEach(function (s) { out.push('немає креслення «' + s + '»'); });
  sceneLines(P).filter(function (l) { return lib[/^@(\w+)/.exec(l)[1]]; }).forEach(function (l) {
    var say = checker.Trainer.sceneFor(l, lib).say;
    if (say) out.push('«' + l + '» не покажеться: ' + say);
  });
  return out;
}

/* ============================================================
   Скласти все
   ============================================================ */

function read(f) { return fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); }
function list(dir) { return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []; }

/** Креслення: назва файлу → { t: перший рядок-пояснення, code }. */
function library(dir) {
  var lib = {};
  list(dir).filter(function (f) { return /\.js$/.test(f); }).forEach(function (f) {
    var code = read(path.join(dir, f)), name = f.slice(0, -3);
    lib[name] = { t: (/^\/\/\s*(.+)/.exec(code) || ['', name])[1], code: code };
  });
  return lib;
}

/** Записати, лише якщо змінилось: повторний запуск не чіпає нічого. */
function save(f, o) {
  var s = JSON.stringify(o);
  if (fs.existsSync(f) && read(f) === s) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, s);
}

/** Написаний пункт: рядки перевірки читачеві не потрібні, а рисунки — вже самим SVG. */
function forReader(P) {
  var drawn = function (o) { return o.fig ? Object.assign({}, o, { fig: fig(o.fig) }) : o; };
  var clean = function (t) { return Object.assign({}, drawn(t), { i: t.i.map(function (it) { return pick(drawn(it), ['q', 'h', 'z', 's', 'a', 'fig', 'note', 'v']); }) }); };
  return Object.assign(pick(P, ['t', 'pg']), P.lead ? { lead: P.lead } : {}, { th: P.th, ex: P.ex.map(clean), ts: P.ts.map(clean) });
}

/** Файл написаного пункту. */
function textOf(o, id, n) { return path.join(o.src, id, ('0' + n).slice(-2) + '.txt'); }
function dataOf(o, id, n) { return path.join(o.out, id, n + '.json'); }

/** Дані написаного пункту; null — у ньому помилка (про неї вже сказано). */
function written(S, id, p) {
  var at = id + '/' + ('0' + p.n).slice(-2), P, wrong;
  try {
    P = parse(read(textOf(S.o, id, p.n)));
    wrong = faults(P, p, S.lib, S.n);
    S.scenes = S.scenes.concat(scenesOf(P));
  } catch (e) { wrong = [e.message]; }
  wrong.forEach(function (w) { S.bad.push(at + ' ' + w); });
  return wrong.length ? null : forReader(P);
}

/** Один пункт: записати, що є; чого вже немає — прибрати. Хибний лишається таким, яким був. */
function buildPoint(S, id, p, raw) {
  var f = dataOf(S.o, id, p.n), own = fs.existsSync(textOf(S.o, id, p.n));
  var D = own ? written(S, id, p) : raw ? { t: p.t, pg: p.pg, bare: 1, ts: raw } : null;
  if (D) save(f, D);
  else if (!own && fs.existsSync(f)) fs.unlinkSync(f);
  var now = fs.existsSync(f) ? JSON.parse(read(f)) : { ts: [], bare: 1 };
  return Object.assign({}, p, { k: now.ts.length }, now.bare ? {} : { full: 1 });
}

function buildBook(S, B) {
  var raw = B.scan ? {} : conditions(S.o.raw, B.src), known = points(B).map(function (p) { return p.n; });
  Object.keys(raw).filter(function (n) { return known.indexOf(n) < 0; }).forEach(function (n) { S.warn.push(B.id + ': пункту ' + n + ' у змісті немає, а задачі є: ' + raw[n].map(function (t) { return t.n; }).join(', ')); });
  list(path.join(S.o.src, B.id)).filter(function (f) { return /^\d+\.txt$/.test(f) && known.indexOf(String(+f.slice(0, -4))) < 0; }).forEach(function (f) { S.bad.push(B.id + '/' + f.slice(0, -4) + ' — такого пункту немає в змісті'); });
  var sec = B.sec.map(function (s) {
    return { n: s.n, t: s.t, p: s.p.map(function (p) { return buildPoint(S, B.id, p, raw[p.n] && raw[p.n].map(function (t) { return bareTask(t, B.off); })); }) };
  });
  return { id: B.id, c: +B.id.slice(1), s: B.id[0] === 'g' ? 'geo' : 'alg', t: B.title, sub: B.sub, by: B.by, y: B.year, src: B.src, files: B.files, off: B.off, sec: sec };
}

/** Книжки за класами, алгебра перед геометрією. */
function bookIds(src) {
  return list(src).filter(function (d) { return fs.existsSync(path.join(src, d, '_toc.txt')); })
    .sort(function (a, b) { return a.slice(1) - b.slice(1) || (a < b ? -1 : 1); });
}

function tocOf(o, id, bad) {
  try {
    var B = readToc(read(path.join(o.src, id, '_toc.txt')));
    tocFaults(B).forEach(function (m) { bad.push(id + '/_toc: ' + m); });
    return Object.assign({ id: id }, B);
  } catch (e) { bad.push(id + '/_toc: ' + e.message); }
}

/**
 * о: { src — теки книжок, raw — [теки з умовами], scenes — креслення, out — куди, only — 'a8/01': лише перевірити }
 * → { ok, lines: що сказати людині }
 */
function build(o) {
  var S = { o: o, lib: library(o.scenes), scenes: [], n: { sure: 0, hand: 0 }, bad: [], warn: [] };
  var books = bookIds(o.src).map(function (id) { return tocOf(o, id, S.bad); });
  if (!S.bad.length) {
    if (o.only) checkOne(S, books);
    else {
      books = books.map(function (B) { return buildBook(S, B); });
      save(path.join(o.out, 'index.json'), { v: 1, books: books });
      save(path.join(o.out, 'scenes.json'), S.lib);
    }
  }
  if (S.scenes.length && !Object.keys(S.lib).length) S.warn.push('креслень ще немає: ' + Array.from(new Set(S.scenes)).join(', '));
  return { ok: !S.bad.length, lines: S.bad.concat(S.warn, summary(S, o.only ? [] : books)) };
}

function checkOne(S, books) {
  var m = S.o.only.split('/'), B = books.filter(function (b) { return b.id === m[0]; })[0], p = B && points(B).filter(function (x) { return +x.n === +m[1]; })[0];
  if (!p || !fs.existsSync(textOf(S.o, m[0], p.n))) return S.bad.push(S.o.only + ' — такого пункту немає');
  written(S, m[0], p);
}

function summary(S, books) {
  return books.map(function (b) {
    var ps = points(b), full = ps.filter(function (p) { return p.full; }), sum = function (l) { return l.reduce(function (n, p) { return n + p.k; }, 0); };
    return b.id + ': параграфів ' + b.sec.length + ', пунктів ' + ps.length + ', написано ' + full.length + ' (задач ' + sum(full) + '), лише умови — задач ' + (sum(ps) - sum(full));
  }).concat('підтверджено: машиною ' + S.n.sure + ', людиною ' + S.n.hand + '; не так: ' + S.bad.length);
}

/** Поруч із скриптом — справжні теки; інші — параметрами --src= --raw= --scenes= --out=. */
function options(args) {
  var o = { src: path.join(__dirname, 'books', 'trainer'), raw: [path.join(__dirname, 'books', 'raw')], scenes: path.join(__dirname, 'trainer', 'scenes'), out: path.join(__dirname, '..', 'assets', 'data', 'trainer') };
  args.forEach(function (a) {
    var m = /^--(src|raw|scenes|out)=(.+)$/.exec(a);
    if (!m) o.only = a;
    else o[m[1]] = m[1] === 'raw' ? [m[2]] : m[2];
  });
  o.raw = [path.join(o.src, 'raw')].concat(o.raw);
  return o;
}

if (require.main === module) {
  var R = build(options(process.argv.slice(2)));
  console.log(R.lines.join('\n'));
  process.exit(R.ok ? 0 : 1);
}

module.exports = { parse: parse, check: checker.check, clean: clean, leftover: leftover, build: build };
