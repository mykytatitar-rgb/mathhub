/* Розділ «Формули»: аркуш, де видно всі формули розділу, а доведення — за дотиком.   node tools/formulas-view-test.js */
'use strict';
var vm = require('vm'), T = require('./cabinet.js');
var ok = T.ok, same = T.same, scenario = T.scenario;

/** Відкритий розділ: go(query) показує сторінку, як її бачить людина. */
function page(lang) {
  var w = T.world(), ctx = w.screen, parts = ['algebra', 'trig', 'analysis', 'prob', 'plane', 'space', 'more'];
  ['mathmap-data'].concat(parts.map(function (p) { return 'formulas-' + p; }), parts.map(function (p) { return 'formulas-en-' + p; }), 'views-formulas')
    .forEach(function (f) { vm.runInContext(T.src('assets/js/' + f + '.js'), ctx, { filename: f }); });
  ctx.App = { need: function () { return Promise.resolve(); }, render: function () {} };
  ctx.location.hash = '#/reference';
  if (lang) w.V.formulaActions['fx-lang'](lang);
  return { w: w, act: w.V.formulaActions, go: function (q) { return w.V.formulas(q || {}); } };
}
function plain(html) { return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
function names(html) { return (html.match(/<span class="fx__t">.*?<\/span>/g) || []).map(plain); }
function cardOf(html, id) { return html.split('<article ').filter(function (c) { return c.indexOf('id="fx-' + id + '"') > 0; })[0] || ''; }
function navOf(html) { return (html.match(/<nav[^]*?<\/nav>/) || [''])[0]; }

scenario('Аркуш: формула, коротка умова й малюнок видні одразу, решта — під дотиком', function () {
  var p = page(), html = p.go({ s: 'tricen' }), ceva = cardOf(html, 'ceva'), top = ceva.split('class="fx__more"')[0];
  ok(/fxg/.test(top) && /mf-frac|class="mf/.test(top), 'малюнок і формула — у самій клітинці');
  ok(/aria-expanded="false"/.test(top) && !/is-open/.test(top) && /Перемножуємо/.test(ceva), 'доведення є, але згорнуте');
  var root = cardOf(p.go({ s: 'eqs' }), 'eqs-log'), r = root.split('class="fx__more"');
  ok(/fx__if/.test(r[0]) && !/fx__w/.test(r[1]), 'коротка умова — під формулою, і лише там');
  ok(/fx__w/.test(ceva.split('class="fx__more"')[1]), 'довга — серед пояснень');
  p.act['fx-all']('tricen');
  ok((p.go({ s: 'tricen' }).match(/is-open/g) || []).length === names(html).length, '«Розгорнути всі» розгортає весь розділ');
  p.act['fx-all']('tricen');
  ok(!/is-open/.test(p.go({ s: 'tricen' })), 'і ще раз — згортає');
});

scenario('Скільки місця: коротке — по двоє в рядку, довге — на весь рядок', function () {
  var html = page().go({ s: 'eqs' });
  ok(!/data-wide/.test(cardOf(html, 'eqs-prod')) && /mf-cases--any/.test(cardOf(html, 'eqs-prod')), 'коротка сукупність — з квадратною дужкою, на пів рядка');
  ok(/data-wide/.test(cardOf(html, 'eqs-logineq')), 'довга система — на весь рядок');
  ok(/data-wide/.test(cardOf(page().go({ s: 'pow' }), 'pow-def')), 'довга формула — теж');
  ok(!/data-wide/.test(cardOf(page().go({ s: 'pow' }), 'pow-mul')) , 'коротка формула — на пів рядка');
});

scenario('Перелік: сім галузей, розділи — лише там, де ми є', function () {
  var p = page(), n = navOf(p.go({ s: 'cplx' }));
  same((n.match(/fxn__dom/g) || []).length, 7, 'галузей');
  ok(/Комплексні числа/.test(n) && /Подільність/.test(n) && !/Стереометрія[^]*Призма|Коло і круг/.test(n), 'розділи алгебри є, чужих немає');
  ok(/ref__t is-on"[^>]*>Комплексні числа/.test(n), 'де ми — позначено');
});

scenario('Гортати далі й вертатися туди, де зупинились', function () {
  var p = page(), order = [], id = 'pow', html;
  while (id && order.length < 60) { order.push(id); html = p.go({ s: id }); id = (html.match(/fx-next" data-act="fx-sec" data-arg="([^"]+)"/) || [])[1]; }
  same(order.length, p.w.screen.FORMULAS.sections.length, 'кнопкою «далі» проходимо всі розділи по одному разу');
  same(new Set(order).size, order.length, 'без повторів');
  var doms = order.map(function (x) { return p.w.screen.FORMULAS.sections.filter(function (s) { return s.id === x; })[0].dom; });
  same(doms.filter(function (d, i) { return d !== doms[i - 1]; }).length, 7, 'галузь за галуззю, не перескакуючи');
  p.go({ s: 'num' });
  ok(names(p.go({})).join().indexOf('Алгоритм Евкліда') >= 0, 'без адреси відкривається останній розділ');
});

scenario('Пошук — той самий, що й на дошці, обома мовами', function () {
  same(names(page().go({ q: 'Чеви' }))[0].slice(0, 12), 'Теорема Чеви', 'за назвою');
  ok(/Різниця квадратів/.test(names(page().go({ q: 'a^2-b^2' })).join()), 'за записом');
  ok(/Подільність/.test(names(page().go({ q: 'Евкліда' }))[0]), 'поруч із назвою — розділ');
  same(names(page('en').go({ q: 'Bayes' }))[0].slice(0, 14), 'Bayes’ formula', 'англійською');
  ok(/Нічого не знайшлося/.test(page().go({ q: 'щщщщщ' })), 'немає — так і сказано');
});

scenario('Формули теми карти: усі, з розділами, і шлях назад', function () {
  var html = page().go({ topic: 'alg.complex' });
  ok(names(html).length >= 8 && /формул теми/.test(plain(html)) && /Усі розділи/.test(html), 'формули теми');
  ok(names(page().go({ f: 'cx-moivre' })).join().indexOf('Формула Муавра') >= 0, 'формула в адресі відкриває свій розділ');
});

scenario('Формули креслить MathJax: видиме — одразу, доведення — коли розгорнули', function () {
  var p = page(), ctx = p.w.screen, grown = [], main = {}, card = { classList: { toggle: function () {} }, querySelector: function () { return { setAttribute: function () {} }; } };
  ctx.TexInk.grow = function (el) { grown.push(el); };
  ctx.document.querySelector = function (s) { return s === '.fx-list' ? { parentNode: main } : null; };
  ctx.document.getElementById = function (id) { return id === 'fx-ceva' ? card : null; };
  ok(/class="ti ti--main" data-tex=/.test(cardOf(p.go({ s: 'tricen' }), 'ceva')), 'головна формула чекає на набір');
  p.w.V.mountFormulas({});
  ok(grown.length === 1 && grown[0] === main, 'сторінку показано — набираємо');
  p.act['fx-proof']('ceva');
  ok(grown.length === 2 && grown[1] === card, 'розгорнули — набираємо доведення');
  p.act['fx-proof']('ceva');
  same(grown.length, 2, 'згорнули — нічого');
});

T.run();
