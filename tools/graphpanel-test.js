/* Панель «Графік»: формула рядком ↔ крива на дошці, як функція зветься, кнопки під формулами.

   Запуск:  node tools/graphpanel-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js: перевірки друкують і тиснуть
   кнопки, як людина, і дивляться, що намалювалось. Самі формули — tools/plot-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/* Полотно, що памʼятає, що на ньому малювали. */
function recorder(log) {
  return new Proxy({ bake: undefined }, {                       // bake — позначка стирача, у справжнього полотна її немає
    get: function (t, k) {
      if (k in t) return t[k];
      return function () {
        log.push([k].concat([].slice.call(arguments)));
        return k === 'measureText' ? { width: String(arguments[0]).length * 8 } : undefined;
      };
    }
  });
}

/* Дошка з відкритою панеллю: ex(i), name(i), sign(i) — формула, назва й знак у рядку i, said() — підписи на графіку,
   told(sel) — що написано в частині панелі. */
function desk() {
  var d = T.desk();
  d.w.V.boardActions['board-graph']();
  function cell(sel) { return function (i) { return d.graph.querySelectorAll('[data-row]')[i].querySelector(sel); }; }
  d.ex = cell('[data-gex]'); d.name = cell('[data-gname]'); d.sign = cell('[data-gsign]');
  d.told = function (sel) { var e = d.graph.querySelector(sel); return e ? e.innerHTML.replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim() : ''; };
  d.write = function (i, text) { D.type(d.ex(i), text); D.key(d.ex(i), 'Enter'); };
  d.rows = function () { return d.graph.querySelectorAll('[data-row]').map(function (r, i) { return (d.name(i).hidden ? '' : d.name(i).value + ' ' + d.sign(i).textContent + ' ') + d.ex(i).value; }).join(' | '); };
  d.it = function () { return d.b.items().filter(function (x) { return x.t === 'f'; }).pop(); };
  d.picture = function () {
    var log = [];
    if (d.it()) d.w.screen.Board.drawItem(recorder(log), d.it(), 1);
    return log.filter(function (c) { return /^(fill|stroke|arc|(line|move|curve)To|rect)/i.test(c[0]); });          // лише те, що видно
  };
  d.said = function () { return d.picture().filter(function (c) { return c[0] === 'fillText' && !/^[−\d,]+$/.test(c[1]); }).map(function (c) { return c[1]; }).sort().join(' | '); };
  d.press = function (label) { D.click(D.button(d.graph, label)); };
  return d;
}

/* 22.12 (скрин): «в мене функція це буква "а", а не "у"». */
scenario('Функцію звуть «a»: так і пишуть — «a = x² − x − 1»', function () {
  var d = desk();
  same(d.rows(), 'y = ', 'спершу — y');
  D.type(d.ex(0), 'a = x^2 - x - 1');
  same(d.rows(), 'a = x^2 - x - 1', 'літера сама стала ліворуч, у полі лишилась формула');
  same(d.w.focused() === d.ex(0) && d.ex(0).selectionEnd, 11, 'і курсор — де був, пишемо далі');
  D.key(d.ex(0), 'Enter');
  same(d.said(), 'a | a = x² − x − 1 | x', 'на графіку — a: і в підписі, і біля осі');
  same(d.rows(), 'a = x^2 - x - 1 | a = ', 'наступна функція — теж a');
  same(d.w.focused() === d.ex(1), true, 'і курсор уже там');
  d.write(1, 'а=2х');
  same(d.rows(), 'a = x^2 - x - 1 | a = 2х | a = ', 'українська «а» — та сама літера');
  D.type(d.ex(0), 'y = x^2'); D.key(d.ex(0), 'Enter');
  same(d.name(0).value, 'y', '«y = …» — знову y');
});

scenario('Назву можна змінити й біля готової формули', async function () {
  var d = desk();
  d.write(0, 'x^2');
  D.type(d.name(0), 'f(x)');
  ok(d.said().indexOf('f(x) = x²') >= 0, 'підпис на графіку: ' + d.said());
  same(d.rows(), 'f(x) = x^2 | g(x) = ', 'наступна буде g(x)');
  D.key(d.name(0), 'Enter');
  ok(d.w.focused() === d.ex(0), 'Enter — до формули');
  d.write(1, '2x');
  same(d.rows(), 'f(x) = x^2 | g(x) = 2x | h(x) = ', 'а далі h(x)');
  D.type(d.name(1), '2'); d.name(1).fire('focusout');
  same(d.name(1).value, 'g(x)', 'не назва — лишається попередня');
  await d.w.wait(5000);
  D.type(d.name(0), ''); d.name(0).fire('focusout');
  same([d.name(0).value, d.said().indexOf('y = x²') >= 0].join(), 'y,true', 'стерли — знову y');
  d.b.undo();
  same(d.name(0).value, 'f(x)', 'крок назад — і назва назад');
  d.b.clearSelection(); D.click(D.button(d.graph, 'Новий графік'));
  same(d.rows(), 'y = ', 'новий графік — з y');
  d.b.setSelection([d.it()]);
  same(d.rows(), 'f(x) = x^2 | g(x) = 2x | h(x) = ', 'виділили попередній — його назви');
});

scenario('Інший слайд чи свіжа версія дошки — панель править те, що перед очима', async function () {
  var d = desk();
  d.write(0, 'x^2');
  var first = d.b.slide;
  d.w.V.boardActions['board-slide-add']();
  same(d.rows(), 'y = ', 'новий слайд — порожня панель');
  d.write(0, '2x');
  same([first.items.length, first.items[0].ex, d.b.items().length, d.it().ex].join(), '1,x^2,1,2x', 'графік ліг на новий слайд, а той лишився, як був');
  await d.w.wait(60000);
  d.w.S.db().boards = JSON.parse(JSON.stringify(d.w.S.db().boards));
  d.b.scale = 1.7; d.b.cam = { x: 40, y: 30 };
  ok(d.w.V.boardReload(), 'дошку перечитали: обʼєкти на ній — інші');
  same([d.b.scale, d.b.cam.x, d.b.cam.y].join(), '1.7,40,30', 'а дивимось туди ж');
  D.type(d.ex(0), '3x');
  same([d.it().ex, d.rows()].join(' / '), '3x / y = 3x | y = ', 'пишемо далі — змінюється той графік, що на дошці');
});

scenario('Самі осі: літеру обирають і без формули', function () {
  var d = desk();
  D.type(d.ex(0), 'a=');
  d.press('Лише осі');
  same(d.said(), 'a | x', 'осі x та a');
  D.type(d.name(0), 'S');
  same(d.said(), 'S | x', 'змінили літеру');
  d.write(0, '2x+1');
  same(d.said(), 'S | S = 2x + 1 | x', 'і формула — з нею');
});

scenario('Формулу ще не дописали — на графіку попередня; помилка — лише після Enter', function () {
  var d = desk();
  function err(i) { var e = d.graph.querySelectorAll('[data-gerr]')[i]; return e.hidden ? '' : e.textContent; }
  function del(i) { return d.graph.querySelectorAll('[data-gdel]')[i]; }
  D.key(d.ex(0), 'Enter');
  D.type(d.ex(0), 'x^2 +'); D.key(d.ex(0), 'Enter');
  same([d.b.items().length, d.rows(), d.w.focused() === d.ex(0), !!err(0)].join(), '0,y = x^2 +,true,true', 'порожній рядок чи недописана формула — графіка немає, курсор на місці: ' + err(0));
  D.type(d.ex(0), 'x^2'); D.key(d.ex(0), 'Enter');
  same([d.b.items().length, d.it().ex, err(0)].join(), '1,x^2,', 'дописали — є');
  D.type(d.ex(0), 'x^2 - ');
  same([d.it().ex, err(0)].join(), 'x^2,', 'правлять — крива поки та сама, і помилкою не лякаємо');
  D.key(d.ex(0), 'Enter');
  ok(err(0), 'Enter — кажемо, що не так: ' + err(0));
  D.type(d.ex(0), 'x^2 - 1');
  same([d.it().ex, err(0)].join(), 'x^2 - 1,', 'виправили — і напису немає');
  D.key(d.ex(0), 'Enter');
  same(d.b.items().length, 1, 'ще один Enter — не ще один графік');
  same([del(0).hidden, del(1).hidden].join(), 'false,true', 'прибрати можна лише написане');
  D.type(d.ex(1), '2x');
  same(del(1).hidden, false, 'почали писати — вже й цей');
  D.click(del(0));
  same([d.it().ex, (d.it().more || []).length, d.rows()].join(' / '), '2x / 0 / y = 2x | y = ', 'прибрали першу — на графіку лише друга');
});

scenario('«a=» перед готовою формулою — курсор лишається перед нею; друга назва — своя', function () {
  var d = desk(), f = d.ex(0);
  D.type(f, 'x^2'); D.key(f, 'Enter');
  f = d.ex(0); f.focus(); f.value = 'a=x^2'; f.setSelectionRange(2, 2); f.fire('input');
  same([d.rows(), f.selectionStart, f.selectionEnd].join(), 'a = x^2 | a = ,0,0', 'літера пішла ліворуч, курсор — перед x²');
  d.write(1, 'g(x) = 2x');
  D.type(d.name(0), 'f(x)');
  same(d.rows(), 'f(x) = x^2 | g(x) = 2x | h(x) = ', 'першу перейменували — друга лишилась g(x)');
  D.type(d.name(1), 'S');
  D.type(d.name(0), 'h');
  same(d.rows(), 'h = x^2 | S = 2x | S = ', 'і будь-яка інша — теж: назву міняємо лише порожньому рядку');
});

scenario('Площа прямокутниками: ліві, середні, праві; межі — теж тут', async function () {
  var d = desk();
  function kinds(i) { return d.graph.querySelectorAll('[data-grk]')[i]; }
  function num(k) { return d.graph.querySelector('[data-gnum="' + k + '"]'); }
  function sum() { return /[\d,]+$/.exec(d.said().split(' | ').filter(function (t) { return /Σ|S/.test(t); })[0] || '')[0]; }
  d.write(0, 'x^2');
  d.press('Прямокутники');
  var said = [0, 1, 2].map(function (i) { D.click(kinds(i)); return [d.it().rk, kinds(i).classList.contains('is-active'), sum()].join(' '); });
  same(said.join(' | '), 'l true 2,04 | m true 2,65 | r true 3,37', 'сума — своя в кожного виду');
  await d.w.wait(5000);
  var to = num('ib');
  D.type(to, '3');
  same([d.it().ib, num('ib') === to].join(), '3,true', 'межу дописують — поле під руками те саме');
  d.b.setGraph(d.it(), { w: 4 });
  same([num('ib') === to, to.value].join(), 'true,3', 'на дошці тим часом щось змінилось — поле все одно те саме');
  D.type(to, '3π/');
  same(Math.round(d.it().ib * 100) / 100, 9.42, 'можна й 3π; недописане «3π/» нічого не міняє');
});

scenario('Масштаб осей: ближче, далі, підібрати', function () {
  var d = desk();
  function win() { var g = d.it(); return [g.xa, g.xb, g.ya, g.yb].map(function (v) { return Math.round(v * 100) / 100; }).join(' '); }
  d.write(0, 'x^2');
  var was = win(), z = d.graph.querySelectorAll('[data-gzoom]');
  D.click(z[0]); same(win(), '-2.5 2.5 -0.5 3.5', 'ближче — удвічі менше');
  D.type(d.ex(0), 'x^2 - 4'); same(win(), '-2.5 2.5 -0.5 3.5', 'масштаб обрали самі — формула його не збиває');
  D.type(d.ex(0), 'x^2');
  D.click(d.graph.querySelectorAll('[data-gzoom]')[1]); same(win(), was, 'далі — як було');
  D.click(d.graph.querySelectorAll('[data-gzoom]')[1]); d.press('Підібрати'); same(win(), was, 'підібрати — знову найкращий');
});

/* 24.12: «мати змогу крутити функцію як хочу, повернути на градуси як хочу». */
function turning(rows) {
  var d = desk(); rows.forEach(function (r, i) { d.write(i, r); }); d.press('Крутити');
  function part(sel) { return function (i) { return d.graph.querySelectorAll('[data-gturn]')[i].querySelector(sel); }; }
  d.deg = part('[data-gdeg]'); d.slide = part('[data-gspin]'); d.note = function (i) { return part('[data-gnote]')(i).textContent; };
  d.turns = function () { return d.graph.querySelectorAll('[data-gturn]').length; };
  return d;
}
scenario('«Крутити»: кут — числом чи повзунком, формула міняється сама', function () {
  var d = turning(['x+3', 'x^2']);
  same([d.turns(), d.deg(0).value, d.slide(0).value, d.note(0)].join(' · '), '2 · 45 · 45 · k = tg 45° = 1', 'у прямої — її кут нахилу');
  D.type(d.deg(0), '60');
  same([d.ex(0).value, d.slide(0).value, d.note(0), d.deg(0).value].join(' · '), '√3·x + 3 · 60 · k = tg 60° = √3 · 60', 'набрали 60 — формула, повзунок і k уже нові');
  ok(d.w.focused() === d.deg(0), 'а курсор — там, де був');
  D.type(d.deg(0), '12,5'); same(d.ex(0).value, '0,222x + 3', 'не ціле — теж');
  D.type(d.deg(0), '360/8'); same(d.ex(0).value, 'x + 3', 'і вираз');
  D.type(d.deg(0), 'сорок'); same(d.ex(0).value, 'x + 3', 'не число — нічого');
  d.slide(0).value = '135'; d.slide(0).fire('input'); same([d.ex(0).value, d.deg(0).value].join(' · '), '−x + 3 · 135', 'повзунок — так само');
  D.type(d.deg(1), '30'); same([d.ex(1).value, d.note(1)].join('|'), 'x^2|', 'крива: формула та сама');
  ok(d.said().indexOf('поворот на 30°') >= 0, 'а повернуто малюнок: ' + d.said());
  d.b.undo(); same(d.deg(1).value, '0', 'крок назад — і панель показує, що є');
  d.press('Крутити'); same([d.turns(), d.it().turn].join(), '0,0', 'вимкнули — кутів немає');
});
scenario('Прямовисна в панелі — «x = 0», її можна переписати', function () {
  var d = turning(['x+3']); D.type(d.deg(0), '90');
  same([d.rows(), d.note(0)].join(' · '), 'x = 0 | y =  · tg 90° не існує', 'без «y =» ліворуч');
  D.key(d.ex(0), 'Enter'); same(d.w.screen.Board.graphFns(d.it())[0].tu.join(), '90,0,3', 'Enter без змін — нічого не зіпсував');
  d.write(1, 'x^2'); same(d.w.screen.Board.graphFns(d.it()).map(function (f) { return f.ex; }).join(), '3,x^2', 'дописали другу — перша стоїть, як стояла');
  D.type(d.ex(0), 'y = 2x'); same([d.rows(), d.w.screen.Board.graphFns(d.it())[0].tu].join(' · '), 'y = 2x | y = x^2 | y =  · ', 'переписали — звичайна функція');
});
scenario('Повернуту криву дописують — поворот лишається; стала прямою — зникає', function () {
  var d = turning(['x^2']); D.type(d.deg(0), '30');
  function tu() { return (d.w.screen.Board.graphFns(d.it())[0].tu || []).join(); }
  d.write(0, 'x^2+1'); same([d.it().ex, tu()].join(' '), 'x^2+1 30,0,0', 'x² + 1 — теж під 30°');
  d.write(0, '2x'); same([d.it().ex, tu()].join(' '), '2x ', 'пряма: кут у неї — у формулі');
  d.write(1, 'y > x'); d.write(1, 'y > x'); ok(!d.graph.querySelectorAll('.graph-chip').some(function (b) { return b.textContent === 'Крутити'; }), 'у системі крутити нічого');
});

/* 29.12: «цей пучок прямих що ти зробив вище на дошці можна робити?» */
function sliding(rows) {
  var d = desk(); (rows || ['x|x|+2', '(a-1)x']).forEach(function (r, i) { d.write(i, r); });
  function part(sel) { return function (l) { return d.graph.querySelector('[data-gpar="' + (l || 'a') + '"]').querySelector(sel); }; }
  d.val = part('[data-gpv]'); d.bar2 = part('[data-gpr]');
  d.at = function (l) { return d.w.screen.Board.params(d.it()).filter(function (p) { return p.l === (l || 'a'); })[0].v; };
  d.slideTo = function (v, l) { d.bar2(l).value = String(v); d.bar2(l).fire('input'); };
  d.chips = function () { return d.graph.querySelectorAll('.graph-chip').map(function (b) { return b.textContent; }).join(); };
  d.err = function (i) { return d.graph.querySelectorAll('[data-row]')[i].querySelector('[data-gerr]').textContent; };
  return d;
}
scenario('Літера у формулі — повзунок під рядками', function () {
  var d = sliding();
  same([d.rows(), d.err(1), d.val().value, d.bar2().value].join(' / '), 'y = x|x|+2 | y = (a-1)x | y =  /  / 4 / 4', 'набрали — графік є, a = 4');
  d.slideTo(3); same([d.at(), d.val().value, d.ex(1).value].join(), '3,3,(a-1)x', 'повзунок — число поруч, формула та сама');
  ok(d.said().indexOf('a = 3') >= 0, 'і на графіку: ' + d.said());
  D.type(d.val(), '1+2√2'); same([Math.abs(d.at() - 3.828427) < 1e-6, d.bar2().value].join(), 'true,3.8284271247461903', 'точне число — теж'); ok(d.w.focused() === d.val(), 'курсор — де був');
  D.type(d.val(), 'два'); ok(Math.abs(d.at() - 3.828427) < 1e-6, 'не число — нічого');
  d.slideTo(3.8); ok(Math.abs(d.at() - 1 - 2 * Math.SQRT2) < 1e-9, 'повзунок біля дотику — рівно дотик: ' + d.at()); same(d.val().value, d.w.screen.Board.num(1 + 2 * Math.SQRT2, 1000), 'і записано точно');
  d.slideTo(5); same(d.at(), 5, 'ціле лишається цілим');
  D.type(d.val(), '25'); ok(Number(d.bar2().getAttribute('max')) >= 10 && d.at() === 25, 'і за краєм повзунка');
  d.b.setParam(d.it(), 'a', 2); same(d.val().value, '2', 'повели на дошці — у панелі те саме, хоч курсор у ній');
  d.b.clearSelection(); d.b.setSelection([d.it()]); same(d.rows(), 'y = x|x|+2 | y = (a-1)x | y = ', 'виділили знову — запис із літерою');
});
scenario('Скільки розвʼязків за кожного a — і туди одним дотиком', function () {
  var d = sliding(); d.press('Скільки розв’язків');
  same(d.told('.graph-cnt'), '1 розв’язок a < 1 + 2√2 2 розв’язки a = 1 + 2√2 3 розв’язки a > 1 + 2√2'.replace(/√2/g, d.told('.graph-cnt').indexOf('√2') >= 0 ? '√2' : '√ 2'), 'таблиця');
  function on() { return d.graph.querySelectorAll('[data-gpto]').map(function (b) { return +b.classList.contains('is-on'); }).join(''); }
  same(on(), '001', 'a = 4 — у третьому рядку');
  D.click(d.graph.querySelectorAll('[data-gpto]')[1]); same([Math.abs(d.at() - 1 - 2 * Math.SQRT2) < 1e-9, on()].join(), 'true,010', 'натиснули «2 розв’язки» — пряма торкається');
  d.slideTo(1); same(on(), '100', 'повзунок — і рядок таблиці за ним'); ok(d.said().indexOf('a = 1 · 1 розв’язок') >= 0, 'на графіку теж: ' + d.said());
  d = sliding(['x^2', 'ax', '2x']); ok(d.chips().indexOf('Скільки') < 0, 'трьох кривих не лічимо');
});
scenario('Рівняння з a ↔ два графіки', function () {
  var d = sliding(['x|x| = ax - x - 2']);
  same(d.graph.querySelector('[data-gpar]'), null, 'рівняння — на площині (x; a), повзунка немає');
  d.press('Двома графіками'); same([d.rows(), d.at()].join(' / '), 'y = x|x| + 2 | y = (a − 1)x | y =  / 4', 'крива й пучок');
  same(d.w.screen.Board.graphFns(d.it()).map(function (f) { return f.c; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).length, 2, 'різними кольорами');
  ok(D.button(d.graph, 'Двома графіками').classList.contains('is-on') && /Увесь пучок/.test(d.chips()), 'кнопки: ' + d.chips());
  d.press('Увесь пучок'); same(d.it().fam, 0, 'пучок можна сховати');
  d.slideTo(3); d.press('Двома графіками'); same([d.rows(), d.it().lev].join(' / '), 'x|x| = ax - x - 2 | a =  / ', 'і назад: рівняння, як його набрали');
  d.b.setGraph(d.it(), { lev: 3 }); d.press('Двома графіками'); same(d.at(), 3, 'пряма a = 3 — і повзунок на 3');
  d.slideTo(2); d.press('Двома графіками'); same([d.rows(), d.it().lev].join(' / '), 'x|x| = ax - x - 2 | a =  / 2', 'і навпаки');
  d.press('Двома графіками'); d.write(0, 'x|x|'); d.press('Двома графіками'); same([d.rows(), d.it().lev].join(' / '), 'x|x| = (a − 1)x | a =  / 2', 'криву переписали — рівняння вже з неї');
  d.press('Двома графіками');
  same([sliding().chips(), sliding(['x^2+y^2 = 9']).chips(), sliding(['x^2']).chips(), sliding(['√(x+a) = x', 'x > 1']).chips()].join().indexOf('Двома'), -1, 'де немає з чого — кнопки немає');
});
scenario('Описки й зайві літери — як раніше, словами', function () {
  var d = sliding(['sen(x)']); ok(/Невідоме позначення «sen»/.test(d.err(0)), 'sen: ' + d.err(0)); same(d.b.items().length, 0, 'і графіка немає');
  d = sliding(['x^2', 'x+y']); ok(d.err(1), 'y у формулі — не повзунок: ' + d.err(1));
  d = sliding(['x^2+y^2 = a', 'kx+b']); same([d.err(0), d.err(1), d.graph.querySelectorAll('[data-gpar]').map(function (e) { return e.getAttribute('data-gpar'); }).join()].join('|'), '||a,b,k', 'коло й пряма з трьома літерами');
  d.slideTo(2, 'b'); same([d.at('b'), d.at('k')].join(), '2,1', 'кожна — сама');
});

/* 24.12: «щоб можна була більше графіків робити на одній вісі». */
scenario('Ще графік — на ті самі осі', function () {
  var d = desk(); d.write(0, 'x+3'); d.write(1, '-x+4');
  d.w.V.boardActions['board-graph'](); d.b.clearSelection(); d.w.V.boardActions['board-graph']();
  same(d.rows(), 'y = x+3 | y = -x+4 | y = ', 'панель відкрили, нічого не виділивши, — у ній графік, що перед очима');
  same([d.w.focused() === d.ex(2), d.b.selection[0] === d.it()].join(), 'true,true', 'курсор у порожньому рядку, площину виділено');
  d.write(2, 'x^2'); d.write(3, '2^x'); d.write(4, 'sin x'); d.write(5, '1/x'); d.write(6, 'ln x');
  same([d.b.items().length, d.w.screen.Board.graphFns(d.it()).length].join(), '1,7', 'сім функцій — на одній площині');
  same(d.w.screen.Board.graphFns(d.it()).map(function (f) { return f.c; }).filter(function (c, i, all) { return all.indexOf(c) === i; }).length, 7, 'усі різного кольору');
  D.type(d.ex(0), 'x+3'); D.click(D.button(d.graph, 'Ще графік на цих осях'));
  ok(d.w.focused() === d.ex(7), 'кнопка веде в порожній рядок'); ok(d.graph.querySelectorAll('[data-row]')[7].classList.contains('is-here'), 'і показує його');
  d.b.cam = { x: 9000, y: 9000 }; d.w.V.boardActions['board-graph'](); d.b.clearSelection(); d.w.V.boardActions['board-graph']();
  same(d.rows(), 'y = ', 'графіка на екрані не видно — починаємо новий');
});
scenario('Кнопки виділеної площини: ще графік, крутити; двох — на одні осі', function () {
  var d = desk(); d.write(0, 'x+3'); d.w.V.boardActions['board-graph']();
  function bar(title) { d.w.V.boardActions[D.button(d.bar, title).getAttribute('data-act')](); }
  bar('Ще графік на цих осях');
  same([d.graph.hidden, d.w.focused() === d.ex(1), d.rows()].join(), 'false,true,y = x+3 | y = ', 'панель відкрилась на порожньому рядку');
  bar('Крутити рукою'); same(d.it().turn, 1, 'крутити');
  ok(D.button(d.graph, 'Крутити').classList.contains('is-on'), 'і в панелі це видно');
  bar('Крутити рукою'); same(d.it().turn, 0, 'ще раз — ні');
  d.press('Новий графік'); d.write(0, 'x^2'); d.b.setSelection(d.b.items().slice());
  bar('На одні осі');
  same([d.b.items().length, d.w.screen.Board.graphFns(d.it()).length].join(), '1,2', 'дві площини стали однією');
});

scenario('«Новий графік» — поруч, а не замість виділеного', function () {
  var d = desk();
  d.write(0, 'x^2');
  d.press('Новий графік');
  same([d.b.selection.length, d.rows(), d.w.focused() === d.ex(0)].join(), '0,y = ,true', 'порожній рядок, курсор у ньому');
  d.write(0, '2x');
  same(d.b.items().map(function (x) { return x.ex; }).join(), 'x^2,2x', 'на дошці обидва');
});

/* 23.12: «робити графіки нерівностей також щоб можна було». */
scenario('Нерівність: друкують, як на папері, або міняють знак дотиком', async function () {
  var d = desk();
  function pick(i, s) { D.click(d.sign(i)); D.click(D.button(d.graph.querySelectorAll('[data-row]')[i], s)); }
  d.write(0, 'y > x^2');
  same([d.rows(), d.said()].join(' / '), 'y > x^2 | y =  / x | y | y > x²', 'знак — ліворуч від формули, на графіку — так само');
  D.type(d.ex(1), 'y <= x+2'); D.key(d.ex(1), 'Enter');
  same([d.rows(), d.it().more[0].op].join(' / '), 'y > x^2 | y ≤ x+2 | y =  / <=', '«<», тоді «=» — це ≤');
  await d.w.wait(5000);
  pick(0, '≥');
  same([d.rows(), d.said().indexOf('y ≥ x²') >= 0, d.graph.querySelectorAll('[data-gsigns]').every(function (e) { return e.hidden; })].join(), 'y ≥ x^2 | y ≤ x+2 | y = ,true,true', 'знак обрали — вибір сховався');
  d.b.undo(); same(d.rows(), 'y > x^2 | y ≤ x+2 | y = ', 'крок назад — попередній знак');
  pick(0, '='); same([d.rows(), d.it().op].join('/'), 'y = x^2 | y ≤ x+2 | y = /', 'і назад до звичайної функції');
  D.click(d.sign(0)); D.click(d.sign(0)); same(d.graph.querySelectorAll('[data-gsigns]')[0].hidden, true, 'передумали — ще один дотик');
  D.type(d.ex(2), '≥ 1'); same(d.rows(), 'y = x^2 | y ≤ x+2 | y ≥ 1', 'знак на початку формули — теж ліворуч');
  d = desk(); D.type(d.ex(0), 'a<x'); D.key(d.ex(0), 'Enter');
  same([d.rows(), d.said()].join(' / '), 'a < x | a =  / a | a < x | x', 'і в площині xOa');
});

scenario('Рівняння чи нерівність цілком — без «y =»', function () {
  var d = desk();
  function err(i) { var e = d.graph.querySelectorAll('[data-gerr]')[i]; return e.hidden ? '' : e.textContent; }
  d.write(0, 'x^2+y^2 = 9');
  same([d.rows(), d.sign(0).hidden, d.said()].join(' / '), 'x^2+y^2 = 9 | y =  / true / x | x² + y² = 9 | y', 'назви й знака ліворуч немає — вони вже в рядку');
  d.ex(0).value = 'x^2+y^2 = '; d.ex(0).fire('input', { bubbles: true }); same([d.said(), err(0)].join('/'), 'x | x² + y² = 9 | y/', 'недописане — на графіку попереднє');
  D.key(d.ex(0), 'Enter'); ok(err(0), 'Enter — кажемо, чого бракує: ' + err(0));
  D.type(d.ex(0), 'x^2+y^2 = b'); D.key(d.ex(0), 'Enter'); same([err(0), d.graph.querySelectorAll('[data-gpar]').length].join(), ',1', 'третя літера — повзунок');
  D.type(d.ex(0), 'x^2'); same([d.rows(), d.said()].join(' / '), 'y = x^2 | y =  / x | y | y = x²', 'знову звичайна функція — назва повернулась');
  d = desk(); d.write(0, 'x^2-4x = a'); same(d.rows(), 'x^2-4x = a | a = ', 'у рівнянні a — наступний рядок теж з a');
  D.type(d.ex(1), 'x+y = 1'); D.key(d.ex(1), 'Enter'); same(err(1), 'На площині дві літери: x і a, а тут ще y', 'і в усіх рядках вісь одна');
});

/* 23.12 (скрин, №19 КИМ ЕГЭ): «щоб можна було малювати графіки такий завдань, з урахуванням одз і тд». */
var EGE = ['(log_|x|(x^2-2x-a) - log_|x|(2|x-1|+a))/√(7x-4a) = 0', 'x^2-3x-4 <= 0'];
scenario('Система з параметром: ОДЗ словами, пряма a = … і скільки розвʼязків за кожного a', function () {
  var d = desk();
  EGE.forEach(function (ex, i) { d.write(i, ex); });
  same(d.graph.querySelectorAll('.graph-chip.is-on').map(function (c) { return c.textContent; }).join(), 'Система,ОДЗ,Координати,Сітка,Числа,Формули', 'рядки разом, ОДЗ і координати — одразу');
  var dom = d.told('.graph-dom');
  ok(['x² − 2x − a > 0', 'x ≠ 0', 'x ≠ ±1', '2|x − 1| + a > 0', '7x − 4a > 0', 'x² − 2x − a = 2|x − 1| + a'].every(function (s) { return dom.indexOf(s) >= 0; }), 'ОДЗ — і те, до чого зводиться рівняння: ' + dom);
  d.press('Скільки розв’язків');
  var table = d.graph.querySelector('.graph-cnt').querySelectorAll('b').map(function (b) { return b.textContent + ': ' + b.parentNode.querySelectorAll('[data-glev]').map(function (e) { return e.textContent; }).join(', '); }).join(' | ');
  same(table, 'розв’язків немає: a < −1, a > 1 | 1 розв’язок: a = −1, a ∈ [2 − 2√2; 1] | 3 розв’язки: a ∈ [−78; 2 − 2√2) | 4 розв’язки: a ∈ (−1; −78)', 'відповідь — таблицею');
  function go(label) { D.click(d.graph.querySelectorAll('[data-glev]').filter(function (e) { return e.textContent === label; })[0]); return d.said().split(' | ').filter(function (s) { return /розв/.test(s); }).join(); }
  same(go('a = −1'), 'a = −1 · 1 розв’язок', 'торкнулись — пряма стала туди');
  ok(/^a = −0,9\d? · 4 розв’язки$/.test(go('a ∈ (−1; −78)')), 'чотири корені: ' + d.said().split(' | ').filter(function (s) { return /розв/.test(s); }));
  same(d.graph.querySelectorAll('[data-glev].is-on').map(function (e) { return e.textContent; }).join(), 'a ∈ (−1; −78)', 'де пряма зараз — видно в таблиці');
  ok(/^a = 1,\d+ · розв’язків немає$/.test(go('a > 1')) && d.it().lev < d.it().yb, 'і там, де розвʼязків немає, — у межах рамки: ' + d.it().lev);
  var lev = d.graph.querySelector('[data-gnum="lev"]');
  D.type(lev, '1/2'); same([d.it().lev, d.graph.querySelector('[data-gnum="lev"]') === lev].join(), '0.5,true', 'число можна й надрукувати');
  d.press('Пряма a = …'); same([d.it().lev, d.said().indexOf('розв') < 0, !!d.graph.querySelector('[data-gnum="lev"]')].join(), ',true,false', 'прибрали пряму');
  d.press('Система'); same([d.it().sys, !!d.graph.querySelector('.graph-dom')].join(), '0,false', 'не разом — ОДЗ саме не показуємо');
});

scenario('Скільки розвʼязків не порахувати точно — так і сказано, а не навмання', function () {
  var d = desk(); d.write(0, '2sin(x)+x = a'); d.press('Скільки розв’язків');
  ok(!d.graph.querySelector('[data-glev]') && /пряму/.test(d.told('.graph-cnt')), d.told('.graph-cnt'));
});

scenario('Кнопки — лише ті, з яких є толк', function () {
  function chips(exs) { var d = desk(); exs.forEach(function (e, i) { d.write(i, e); }); return d.graph.querySelectorAll('[data-gchip]').map(function (c) { return c.textContent; }).join(', '); }
  same(chips(['x^2']), 'Перетини з осями, Пряма y = …, Скільки розв’язків, Асимптоти, Похідна f ′, Крутити, Таблиця, Точка, Дотична, Площа, Прямокутники, Сітка, Числа, Формули', 'функція');
  same(chips(['√(x-1)']).split(', ')[1], 'ОДЗ', 'з коренем — ще й ОДЗ');
  same(chips(['x^2+y^2 = 9']), 'Пряма y = …, Скільки розв’язків, Координати, Сітка, Числа, Формули', 'рівняння: ні похідної, ні асимптот');
  same(chips(['y > x^2', 'y <= x+2']), 'Система, Пряма y = …, Скільки розв’язків, Координати, Сітка, Числа, Формули', 'дві нерівності — разом чи окремо');
});

scenario('ОДЗ звичайної функції: увімкнули — заштриховано й написано', function () {
  var d = desk(); d.write(0, '√(x-1)+1/(x-3)');
  same(!!d.graph.querySelector('.graph-dom'), false, 'само не зʼявляється');
  d.press('ОДЗ'); same([d.it().odz, d.told('.graph-dom')].join(), '1,ОДЗ: x ≥ 1; x ≠ 3', 'умови — словами');
  d.press('ОДЗ'); same([d.it().odz, !!d.graph.querySelector('.graph-dom')].join(), '0,false', 'і прибрати');
});

scenario('Порожня панель показує, що вміє: приклад — одним дотиком на дошці', function () {
  var d = desk(), eg = d.graph.querySelectorAll('[data-geg]');
  ok(eg.length >= 3 && eg.some(function (b) { return /[>≤]/.test(b.textContent); }) && eg.some(function (b) { return /a/.test(b.textContent); }), 'приклади: ' + eg.map(function (b) { return b.textContent; }).join(' · '));
  D.click(eg[0]);
  same([d.b.items().length, d.graph.querySelectorAll('[data-geg]').length, d.w.focused() === d.ex(1)].join(), '1,0,true', 'натиснули — графік є, приклади сховались, курсор — у новому рядку');
});

scenario('«Точно…» — з нерівністю чи системою теж працює: формул там немає, вони в панелі', function () {
  var d = desk(); EGE.forEach(function (ex, i) { d.write(i, ex); });
  d.w.V.boardActions['board-plane']();
  same(!!d.w.win.find('[name="ex"]'), false, 'поля формули немає');
  D.type(d.w.win.find('[name="xb"]'), '6'); d.w.win.press('Застосувати');
  same([d.it().xb, d.it().ex === EGE[0], d.it().more.length].join(), '6,true,1', 'межі змінили, система та сама');
  d = desk(); d.write(0, 'x^2'); d.w.V.boardActions['board-plane']();
  D.type(d.w.win.find('[name="yb"]'), '20'); d.w.win.press('Застосувати');
  same([d.it().yb, d.it().ex, d.w.toasts.join()].join('/'), '20/x^2/', 'і у звичайної функції: точок січної на ній ще немає, та межам це не заважає');
  function put(fields) {
    d.w.toasts.length = 0; d.w.V.boardActions['board-plane']();
    Object.keys(fields).forEach(function (k) { D.type(d.w.win.find('[name="' + k + '"]'), fields[k]); });
    d.w.win.press('Застосувати');
    var it = d.it(), open = d.w.win.isOpen(); if (open) d.w.win.press('Скасувати');
    return [it.ex, it.xa, it.xb, it.ya, it.yb, it.p1, it.p2, it.ia, it.ib].join(' ') + (open ? ' ' + d.w.toasts.join() : '');
  }
  same(put({ ex: 'x^3', xa: '-2', xb: '4', p1: '-9', p2: '3', ia: '', ib: '7' }), 'x^3 -2 4 ' + d.it().ya + ' 20 -2 3 -2 4', 'формула й точки; за край вікна точка не виходить, порожній край площі — край вікна');
  var kept = put({});
  [[{ xb: '-3' }, 'По x'], [{ yb: '-99' }, 'По y'], [{ p2: 'два' }, 'x₁ і x₂'], [{ ex: 'x^' }, '']].forEach(function (c) {
    var got = put(c[0]); ok(got.indexOf(kept + ' err: ' + c[1]) === 0 && got.length > kept.length + 8, 'не те число — пояснили й нічого не змінили: ' + got.slice(kept.length));
  });
  same(put({ ex: '' }).split(' ')[0], '', 'порожня формула — самі осі');
  d = sliding(['x|x| + 2', '(a-1)x']); d.w.V.boardActions['board-plane'](); D.type(d.w.win.find('[name="yb"]'), '9'); d.w.win.press('Застосувати');
  same([d.it().yb, d.rows(), d.w.toasts.join()].join(' / '), '9 / y = x|x| + 2 | y = (a-1)x | y =  / ', 'з повзунком — межі теж ставляться, формули ті самі');
  d = sliding(['(a-1)x']); d.w.V.boardActions['board-plane'](); D.type(d.w.win.find('[name="yb"]'), '9'); d.w.win.press('Застосувати');
  same([d.it().yb, d.it().ex, d.w.toasts.join()].join(' / '), '9 / (a-1)x / ', 'і в одного рядка з літерою');
});

/* 22.12 (скрини): «функція перетини нічого не змінює». */
scenario('Кожна кнопка під формулами щось робить, а вдруге — повертає, як було', function () {
  [['x^2 - x - 1'], ['x^2', 'x+2'], ['y > x^2', 'y <= x+2'], ['√(x+a) = x'], ['x|x| = ax-x-2'], ['x^2', 'ax-3']].forEach(function (exs) {
    var d = desk(), dead = [], stuck = [];
    exs.forEach(function (ex, i) { d.write(i, ex); });
    function look() { return JSON.stringify(d.picture()) + d.graph.querySelectorAll('.graph-asy, .graph-cnt').map(function (e) { return e.textContent; }).join(); }
    var was = look(), names = d.graph.querySelectorAll('[data-gchip]').map(function (c) { return c.textContent; });
    names.forEach(function (n) {
      d.press(n); if (look() === was) dead.push(n);
      d.press(n); if (look() !== was) stuck.push(n);
    });
    same([dead.join(), stuck.join()].join('|'), '|', exs.join(' і ') + ' — ' + names.join(', '));
  });
});

/* 22.12: «символ дробу усюди має бути горизонтальним! усюди!!!!» */
scenario('Дріб у панелі — з рискою: асимптоти, кнопка дробу, зразок у порожньому рядку', function () {
  var d = desk();
  ok(!/[\/½]/.test(d.ex(0).getAttribute('placeholder')), 'зразок у порожньому рядку: ' + d.ex(0).getAttribute('placeholder'));
  d.write(0, 'tg x');
  d.press('Асимптоти');
  var said = d.graph.querySelector('.graph-asy').innerHTML, key = d.graph.querySelector('[data-gkey="/"]');
  ok(/<span class="mf-num">π<\/span><span class="mf-den">2<\/span>/.test(said) && !/π\/2/.test(said), 'x = π/2 — дробом: ' + said.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 80));
  ok(/mf-frac/.test(key.innerHTML) && !/a\/b/.test(key.innerHTML), 'кнопка дробу');
  var e = desk();
  D.click(e.graph.querySelector('[data-gkey="/"]'));
  same(e.ex(0).value, '/', 'а друкує вона косу: у рядку формули інакше дробу не набрати');
});

scenario('Перетини: з осями — завжди, графіків між собою — коли їх кілька', function () {
  var d = desk();
  function has(label) { return !!D.button(d.graph, label); }
  d.write(0, 'x^2 - x - 1');
  same([has('Перетини з осями'), has('Перетини графіків')].join(), 'true,false', 'графік один — лише з осями');
  d.press('Перетини з осями');
  ok(d.said().indexOf('(1,62; 0)') >= 0 && d.said().indexOf('(0; −1)') >= 0, 'натиснули — точки підписано: ' + d.said());
  D.type(d.ex(1), 'x+2');
  ok(has('Перетини графіків') && d.said().indexOf('(3; 5)') >= 0, 'дописують другий — кнопка вже є, і перетин видно: ' + d.said());
  D.type(d.ex(1), '');
  ok(!has('Перетини графіків'), 'другий стерли — кнопки немає');
});

/* 22.12: «хочу мати змогу і просто точку катати по графіку», «і бачити координати цієї точки». */
scenario('«Точка» — без дотичної й з координатами; «Дотична» — до тієї самої точки', function () {
  var d = desk();
  function on() { return d.graph.querySelectorAll('.graph-chip.is-on').map(function (c) { return c.textContent; }).filter(function (n) { return /Точка|Дотична/.test(n); }).join('+'); }
  d.write(0, 'x^2');
  d.press('Точка');
  same([d.said(), on()].join(' — '), '(1; 1) | (−1; 1) | x | y | y = x² — Точка', 'увімкнули — точка і її координати');
  d.press('Дотична');
  same([d.said(), on()].join(' — '), '(1; 1) | f ′(1) = 2 | x | y | y = x² — Точка+Дотична', 'дотична — в ній же');
  d.press('Дотична');
  same([d.said(), on()].join(' — '), '(1; 1) | (−1; 1) | x | y | y = x² — Точка', 'дотичну вимкнули — точка лишилась');
  d.press('Точка');
  same([d.said(), on()].join(' — '), 'x | y | y = x² — ', 'вимкнули й точку');
  d.press('Дотична');
  same(on(), 'Точка+Дотична', 'дотична без точки не буває');
  d.press('Точка');
  same(on(), '', 'прибрали точку — і дотичної немає');
  d.press('Точка');
  same([d.said(), on()].join(' — '), '(1; 1) | (−1; 1) | x | y | y = x² — Точка', 'точку повернули — без дотичної');
  function has() { return d.graph.querySelectorAll('.graph-chip').some(function (c) { return c.textContent === 'Усі x'; }); }
  function all() { return [d.said().split(' | ').length - 3, d.graph.querySelectorAll('.graph-chip.is-on').some(function (c) { return c.textContent === 'Усі x'; })].join(); }
  same(all(), '2,true', '«Усі x» увімкнено одразу: одному y — два ікси');
  d.press('Усі x'); same(all(), '1,false', 'вимкнули — лишилась одна точка');
  d.press('Усі x'); same(all(), '2,true', 'і назад');
  d.b.setGraph(d.b.items()[0], { same: undefined }); d.press('Дотична'); d.press('Усі x'); same(d.said().indexOf('(−1; 1)') >= 0, true, 'з дотичною їх немає, та попросили — є');
  d.press('Дотична'); d.press('Точка'); same(has(), false, 'без точки й кнопки немає'); d.press('Точка');
  d.write(0, 'ln(x-2)');
  ok(/^\(2,\d+; −?\d/.test(d.said()), 'формулу змінили, за x = 1 кривої вже немає — точка там, де вона є: ' + d.said());
  d.press('Новий графік'); d.write(0, 'ln(x-3)'); d.press('Точка');
  ok(/^\(3,\d+; −?\d/.test(d.said()), 'і вперше вмикають — теж там: ' + d.said());
});

/* 23.12: умова №19 лежала на дошці скрином. Розпізнавач (функція board-latex) тут підставний: відповідає тим, що дасть сценарій. */
scenario('Умова картинкою → її графік поруч; рукописна формула — так само', async function () {
  var d = T.desk(), asked = [], reply;
  d.w.screen.Cloud.request = function (path) { asked.push(path); return Promise.resolve(reply); };
  function said(blocks) { reply = { ok: true, status: 200, json: function () { return Promise.resolve({ lang: 'uk', title: '', blocks: blocks }); } }; }
  function put(o) { var it = Object.assign({ id: 'it' + d.b.items().length, a: [100, 100, 500, 300] }, o); d.b.slide.items.push(it); d.b.setSelection([it]); d.b.changed(); return it; }
  function button(title) { return D.button(d.bar, title); }
  async function graph() { d.w.toasts.length = 0; d.w.V.boardActions['board-ink-graph'](); await T.settle(); await T.settle(); return d.b.items().filter(function (x) { return x.t === 'f'; }); }
  put({ t: 'i', k: 'photo' });
  same([!!button('Графік за умовою з картинки'), !!button('Графік за написаною формулою')].join(), 'true,false', 'на картинці — кнопка про умову');
  said([{ kind: 'text', tex: 'При каждом $a$ решите систему' }, { kind: 'math', tex: '\\begin{cases} x^2-2x = a \\\\ x^2-3x-4 \\leqslant 0 \\end{cases}' }]);
  var got = await graph();
  same([asked.join(), got.length, d.w.screen.Board.graphFns(got[0]).map(function (f) { return f.ex; }).join(' ; '), d.w.toasts.length].join(' / '), '/functions/v1/board-latex / 1 / x^2-2x = a ; x^2-3x-4 ≤ 0 / 0', 'обидва рядки системи — на одній площині');
  ok(got[0].a[0] > 500, 'поруч з умовою, а не на ній: від ' + got[0].a[0]);
  d.b.setSelection([d.b.items()[0]]); said([{ kind: 'text', tex: 'Знайдіть $x$, якщо $x^2 = 4$' }]); got = await graph();
  same([got.length, d.w.toasts.length].join(), '1,1', 'малювати нічого — пояснили: ' + d.w.toasts.join());
  var ink = put({ t: 'p', d: [600, 100, 700, 140], w: 3, c: '#000' });
  same([!!button('Графік за умовою з картинки'), !!button('Графік за написаною формулою')].join(), 'false,true', 'на рукописі — своя кнопка, одна');
  said([{ kind: 'math', tex: 'y > x^2' }]); var lands; d.w.screen.Cloud.request = function () { return new Promise(function (r) { lands = function () { r(reply); }; }); };
  got = await graph();
  same([got.length, d.bar.querySelectorAll('.sel-bar__spin').length, d.bar.querySelectorAll('[data-act="board-ink-graph"]').length].join(), '1,1,0', 'поки читається — крутиться, вдруге не натиснеш');
  lands(); await T.settle(); await T.settle(); got = d.b.items().filter(function (x) { return x.t === 'f'; });
  same(d.b.selection[0] === got[1], true, 'прочитано — виділено вже графік, його й правити');
  d.b.setSelection([ink]); d.b.changed();
  same([d.bar.querySelectorAll('.sel-bar__spin').length, !!button('Графік за написаною формулою')].join(), '0,true', 'а кнопка рукопису знову на місці');
  same(JSON.stringify([got.length, got[1].ex, got[1].op]), '[2,"x^2",">"]', 'нерівність від руки — нерівністю, а не функцією');
  ['tx', 'm', 'sc'].forEach(function (k) { var o = { t: 'i', k: 'pic' }; o[k] = 'щось'; put(o); same(!!button('Графік за умовою з картинки'), false, 'набране, відео, сцена — не умова: ' + k); });
});

scenario('Точку котять — учневі живим каналом; з прихованого слайда — ні', async function () {
  var w = T.world(), sent = [];
  w.screen.Live = { connected: function () { return true; }, available: function () { return true; },
    join: function (name) { return { send: function (ev, m) { if (ev === 'pt') sent.push([name, m.x].join()); return true; }, leave: function () {} }; } };
  w.open(w.lesson(w.student('Мусаед'), '2026-12-13T19:00:00', { link: 'посилання' }));
  var b = w.V.boardEngine(), g = b.addGraph(['x^2']), s = b.slide;
  b.scale = 1; b.cam = { x: 0, y: 0 };
  b.setGraph(g, { a: [100, 100, 900, 740], xa: -5, xb: 5, ya: -3, yb: 5, pts: 1, one: 1, p1: 1, leg: 0 });
  function ev(x, y) { return { pointerId: 7, button: 0, clientX: x, clientY: y, preventDefault: function () {} }; }
  async function roll(x) { b._pointerDown(ev(580, 420)); b._pointerMove(ev(500 + 80 * x, 500 - 80 * x * x)); b._pointerUp(ev(500 + 80 * x, 500 - 80 * x * x)); await w.wait(500); }
  await roll(1.4);
  same(sent.join(' '), 'посилання,1.4', 'поїхала — і учень знає');
  b.setGraph(g, { p1: 1 }); s.hidden = 1; sent.length = 0;
  await roll(1.4);
  same(sent.join(' '), '', 'слайд прихований — учневі про нього ні слова');
});

T.run();
