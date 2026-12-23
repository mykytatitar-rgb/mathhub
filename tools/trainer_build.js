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
     ## Назва                  картка теорії (далі текст, «> » — правило, «- » — перелік)
     @say …                    одним реченням, своїми словами
     %% 2                      приклад із книжки, номер
     == 1.12 2 дім ключ        задача: номер, рівень 1–4 (° • •• *), домашня, ключова
     ? підказка   1) пункт   - крок   = відповідь   ! варто знати   ~ що показати
     & …                       чим перевірити (див. trainer_check.js) */
'use strict';
var fs = require('fs'), path = require('path');
var checker = require('./trainer_check.js');

/** Лише непорожні поля, у сталому порядку — щоб незмінений пункт давав той самий файл. */
function pick(o, keys) {
  var out = {};
  keys.forEach(function (k) { if (o[k] !== undefined && o[k] !== '') out[k] = o[k]; });
  return out;
}
function tidyItem(it) { return pick(it, ['q', 'h', 's', 'a', 'note', 'v', 'ck']); }
function tidyTask(t) { return Object.assign(pick(t, ['n', 'l', 'home', 'key', 'q', 'h']), { i: t.i.map(tidyItem) }); }

/** Дописати рядок до поля: { get, add } — так працюють і рядки-продовження. */
function field(o, k) { return function (s) { o[k] = o[k] ? o[k] + '\n' + s : s; }; }
/** Текст, у якому порожній рядок — абзац. Деінде порожні рядки лише для ока. */
function paragraphs(add) { add.gaps = true; return add; }
function slot(list) { var i = list.length; list.push(''); return function (s) { list[i] = list[i] ? list[i] + '\n' + s : s; }; }

/* Що робить рядок із позначкою. S — стан читання: P — пункт, card — картка, t — задача, it — її пункт. */
function newItem(S, own) { S.it = { s: [], own: own }; S.t.i.push(S.it); return S.it; }
function item(S) { return S.it || newItem(S); }
function needTask(S) { if (!S.t) throw new Error('немає ні задачі, ні картки'); }

var MARKS = [
  [/^@title\s+(.+)/, function (S, m) { S.P.t = m[1]; }],
  [/^@pages\s+(\d+)-(\d+)$/, function (S, m) { S.P.pg = [+m[1], +m[2]]; }],
  [/^@lead\s+(.+)/, function (S, m) { S.P.lead = { q: m[1], think: [] }; return field(S.P.lead, 'q'); }],
  [/^@think\s+(.+)/, function (S, m) { var add = slot(S.P.lead.think); add(m[1]); return add; }],
  [/^@scene\s+(\S+)$/, function (S, m) { (S.card || S.P.lead).v = m[1]; }],
  [/^@say\s+(.+)/, function (S, m) { S.card.say = m[1]; return field(S.card, 'say'); }],
  [/^##\s+(.+)/, function (S, m) { S.t = S.it = null; S.card = { h: m[1] }; S.P.th.push(S.card); return paragraphs(field(S.card, 'b')); }],
  [/^%%\s+(\S+)$/, function (S, m) { S.card = S.it = null; S.t = { n: m[1], i: [] }; S.P.ex.push(S.t); return field(S.t, 'q'); }],
  [/^==\s+(\d+\.\d+)\s+([1-4])((?:\s+(?:дім|ключ))*)$/, function (S, m) {
    S.card = S.it = null;
    S.t = { n: m[1], l: +m[2], home: /дім/.test(m[3]) ? 1 : undefined, key: /ключ/.test(m[3]) ? 1 : undefined, i: [] };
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

function parse(text) {
  var S = { P: { t: '', pg: null, lead: null, th: [], ex: [], ts: [] }, more: null };
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (raw, i) {
    var line = raw.trim();
    try {
      if (/^\/\//.test(line) || (!line && !(S.more && S.more.gaps))) return;
      if (apply(MARKS, S, line) || (S.t && apply(IN_TASK, S, line))) return;
      if (/^(==|%%|@)/.test(line)) throw new Error('не розумію запису');
      if (!S.more) needTask(S);
      if (!S.more) throw new Error('до чого цей рядок?');
      S.more(line);
    } catch (e) {
      throw new Error('рядок ' + (i + 1) + ': ' + e.message + ' — «' + line.slice(0, 60) + '»');
    }
  });
  S.P.th = S.P.th.map(function (c) { c.b = (c.b || '').trim(); return pick(c, ['h', 'b', 'say', 'v']); });
  S.P.ex = S.P.ex.map(tidyTask);
  S.P.ts = S.P.ts.map(tidyTask);
  return S.P;
}

module.exports = { parse: parse, check: checker.check };
