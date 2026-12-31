/* «Креслення»: умова рядком ↔ фігура на дошці — і картка біля сторони, кута чи
   висоти, якої торкнулись.

   Запуск:  node tools/figurepanel-test.js

   Кабінет — tools/cabinet.js, сторінка — tools/minidom.js: перевірки роблять те
   саме, що людина, — друкують, тиснуть Enter, торкаються фігури, — і дивляться,
   що лягло на дошку. Сам розбір умови — tools/figures-test.js. */

'use strict';
var T = require('./cabinet'), D = require('./minidom');
var ok = T.ok, same = T.same, scenario = T.scenario;

/* Відкрита дошка (cabinet.js) і що на ній роблять: open() — кнопка «Креслення». */
function desk() {
  var d = T.desk(), w = d.w;
  d.open = function () { w.V.boardActions['board-figure'](); };
  d.field = function () { return d.panel.querySelector('[data-fcond]'); };
  d.says = function () { var e = d.panel.querySelector('[data-ferr]'); return e.hidden ? '' : e.textContent; };
  d.build = function (text) { D.type(d.field(), text); return D.key(d.field(), 'Enter'); };
  d.press = function (label) { D.click(D.button(d.panel, label)); };
  /* Кнопка з дією (data-act) у панелі виділеного чи деінде — як її розбирає кабінет. */
  d.act = function (root, label) {
    var b = D.button(root, label);
    if (!b) throw new Error('немає кнопки «' + label + '»');
    w.V.boardActions[b.getAttribute('data-act')](b.getAttribute('data-arg'));
  };
  /* Кнопка в рядку: «Висота» → «A» */
  d.line = function (row, name) {
    return D.button(d.panel.querySelectorAll('.fig-line').filter(function (r) { return r.querySelector('span').textContent === row; })[0], name);
  };
  d.figs = function () { return d.b.items().filter(function (x) { return x.t === 'g'; }); };
  d.lines = function () { return d.b.items().filter(function (x) { return x.t === 'd'; }).map(function (x) { return x.k + (x.i || 0) + (x.nm || ''); }).sort().join(' '); };
  return d;
}
var pid = 1;
function tap(b, x, y) {
  function ev() { return { pointerId: pid, button: 0, clientX: x, clientY: y, preventDefault: function () {} }; }
  pid++;
  b._pointerDown(ev()); b._pointerUp(ev());
}
/** Середина сторони i чи сама вершина — куди торкнутись. */
function at(d, it, k, i) {
  var P = d.w.screen.Board.shapePoints(it), p = P[i], q = k === 's' ? P[(i + 1) % P.length] : p;
  return d.b.toScreen((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
}
function touch(d, it, k, i) { var p = at(d, it, k, i); tap(d.b, p.x, p.y); }
function side(d, it, i) { var P = d.w.screen.Board.shapePoints(it), q = P[(i + 1) % P.length]; return Math.hypot(P[i][0] - q[0], P[i][1] - q[1]); }

scenario('Умова рядком і Enter — точна фігура з підписами', function () {
  var d = desk();
  d.open();
  ok(!d.panel.hidden, 'панель відкрито');
  d.build('ABC, AB=5, BC=8, B=60, висота AH');
  var it = d.figs()[0];
  same([d.figs().length, d.b.namesOf(it).join(''), it.sl[0], it.sl[1], it.ang[1], d.lines()].join(' '), '1 ABC 5 8 60 height0H', 'назви, підписи, кут і висота — як в умові');
  ok(Math.abs(side(d, it, 0) / side(d, it, 1) - 5 / 8) < 0.01, 'і сторони справді 5 до 8');
  same(d.field().value, 'ABC, AB=5, BC=8, B=60, висота AH', 'умова лишилась у полі — її можна дописати');
  d.build('ABC, AB=5, BC=8, B=90');
  same([d.figs().length, d.figs()[0].ang[1], d.lines()].join(' '), '1 90 ', 'змінили умову — та сама фігура, а не друга поверх; висоти в умові вже немає');
  d.b.undo();
  same([d.figs()[0].ang[1], d.lines()].join(' '), '60 height0H', 'крок назад — як було');
  same(d.field().value, 'ABC, AB=5, BC=8, B=60, висота AH', 'і в полі теж');
  d.build('ABC, AB=5, BC=8, B=120');
  same([d.figs().length, d.figs()[0].ang[1]].join(), '1,120', 'і далі панель міняє ту фігуру, що на дошці');
});

scenario('Умову дописують, а фігуру тим часом міняють на дошці', function () {
  var d = desk();
  d.open();
  d.build('ABC, AB=5, BC=8, B=60');
  D.type(d.field(), 'ABC, AB=5, BC=8, B=60, мед');
  d.b.setPart(d.figs()[0], 'side', 2, 'x');
  same(d.field().value, 'ABC, AB=5, BC=8, B=60, мед', 'набране лишається під руками');
  d.field().blur();
  d.b.setTool('select'); d.b.changed();
  same(d.field().value, 'ABC, AB=5, BC=8, B=60, мед', 'відійшли від поля, фігура та сама — теж');
  d.b.setPart(d.figs()[0], 'side', 2, 'y');
  same(d.field().value, 'ABC, AB=5, BC=8, AC=y, B=60', 'далі правлять на дошці — в полі те, що на ній');
  d.field().focus();
  d.b.setPart(d.figs()[0], 'side', 2, 'z');
  same(d.field().value, 'ABC, AB=5, BC=8, AC=z, B=60', 'курсор у полі, але нічого не дописано — теж');
});

scenario('Інший слайд — порожнє поле: умова з попереднього на нього не лягає', function () {
  var d = desk();
  d.open();
  d.build('ABC, AB=5, BC=8, B=60, висота AH');
  var first = d.b.slide, n = first.items.length;
  d.w.V.boardActions['board-slide-add']();
  same(d.field().value, '', 'поле порожнє');
  d.build('коло O, R=5');
  same([first.items.length === n, d.figs().length, d.figs()[0].sh, d.lines()].join(), 'true,1,circle,radius0', 'на новому слайді — лише нове коло зі своїм радіусом, без чужої висоти');
});

scenario('Помилка чи незрозуміле слово — під полем, тихо', function () {
  var d = desk();
  d.open();
  d.build('ABC, AB=2, BC=3, AC=7');
  same([d.figs().length, /2 \+ 3/.test(d.says())].join(), '0,true', 'неможливе — кажемо чому, на дошці нічого: ' + d.says());
  d.build('ABC, AB=5, щось дивне, BC=6');
  same(d.figs().length + ' ' + d.says(), '1 Не зрозумів: «щось дивне»', 'решту накреслено');
  d.build('прямокутник ABCD, AB=4, BC=6, вписане коло');
  ok(/не провести.*вписане коло/i.test(d.says()), 'побудова, якої тут не буває: ' + d.says());
  d.build('ABC, AB=5, BC=6');
  same(d.says(), '', 'усе гаразд — напису немає');
  D.type(d.field(), 'ABC, AB=5');
  var before = d.figs()[0].sl[1];
  D.key(d.field(), 'Enter', { shiftKey: true });
  same(d.figs()[0].sl[1], before, 'Shift+Enter — новий рядок, а не креслення');
});

scenario('Виділив фігуру — її умова в полі; нічого не виділено — поле для нової', function () {
  var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-right', c: '#000', w: 3, a: [100, 100, 300, 200], vn: { 0: 'K' }, sl: { 1: 'x' } };
  d.b.items().push(t);
  d.open();
  D.type(d.field(), 'ромб ABCD, AB=');
  d.b.setSelection([t]);
  same(d.field().value, 'прямокутний KBC, BC=x', 'намальована рукою — теж з умовою');
  d.b.clearSelection();
  same(d.field().value, 'ромб ABCD, AB=', 'недописане повернулось');
  var h = d.b.addConstruction(t, { k: 'height', i: 1, nm: 'H' });
  d.b.setSelection([h]);
  same(d.field().value, 'прямокутний KBC, BC=x, висота BH', 'виділено висоту — умова її трикутника');
  d.build('прямокутний KBC, KB=3, BC=4');
  same([d.figs().length, d.figs()[0].id, d.b.constructionsOf(t).length].join(), '1,T,0', 'і переробляється він, а не ставиться новий');
  ok(Math.abs(side(d, t, 0) / side(d, t, 1) - 0.75) < 0.01, 'катети 3 і 4');

  var el = { id: 'E', t: 'g', sh: 'ellipse', c: '#000', w: 3, a: [500, 100, 700, 200] };
  d.b.items().push(el); d.b.setSelection([el]);
  same(d.field().value, '', 'еліпса умовою не назвеш — поле порожнє');
  d.build('ABC, AB=5');
  same(d.figs().length, 3, 'і написане — нова фігура, а не замість еліпса');
});

scenario('З порожнього — один дотик: «прямокутний», «коло», приклад', function () {
  var d = desk();
  d.open();
  d.press('прямокутний');
  same([d.figs()[0].sh, d.b.namesOf(d.figs()[0]).join(''), d.field().value].join(' '), 'tri-right ABC прямокутний ABC', 'фігура вже на дошці, далі можна дописати');
  ok(D.button(d.panel, 'коло') === null, 'поки вона виділена — кнопки для неї, а не для нової');
  d.press('Нове');
  same([d.b.selection.length, d.field().value].join(), '0,', 'нове — порожнє поле');
  d.press('коло O, R=5, хорда AB=6, дотична');
  same([d.figs().length, d.figs()[1].sh, d.lines()].join(' '), '2 circle chord0A,B radius0 tangent0', 'приклад — теж готове креслення');
  ok(d.figs()[1].a[0] >= d.figs()[0].a[2] || d.figs()[1].a[2] <= d.figs()[0].a[0] || d.figs()[1].a[1] >= d.figs()[0].a[3] || d.figs()[1].a[3] <= d.figs()[0].a[1], 'і не поверх першого');
});

scenario('Висота, медіана, бісектриса — за літерою вершини, одним дотиком', function () {
  var d = desk();
  d.open();
  d.build('ABC, AB=5, BC=8, B=60');
  same(d.panel.querySelectorAll('.fig-line').map(function (r) { return r.querySelector('span').textContent; }).join(), 'Висота,Медіана,Бісектриса,Середня лінія', 'чотири рядки — найчастіше; решта — «Ще побудови…»');
  D.click(d.line('Висота', 'A'));
  same([d.lines(), d.field().value].join(' | '), 'height0H | ABC, AB=5, BC=8, B=60, висота AH', 'висота з літерою, і в умові вона є');
  ok(d.line('Висота', 'A').classList.contains('is-on') && !d.line('Висота', 'B').classList.contains('is-on'), 'видно, з якої вершини вже проведено');
  D.click(d.line('Медіана', 'C'));
  D.click(d.line('Висота', 'A'));
  same(d.lines(), 'median2M', 'ще раз — прибрати');
  d.press('Вписане коло');
  same(d.lines(), 'incircle0 median2M', 'коло');
  d.build('паралелограм ABCD, AB=5, AD=8, A=60');
  D.click(d.line('Діагональ', 'BD'));
  same(d.lines(), 'diagonal1', 'діагональ — за назвою');
  d.b.undo();
  same(d.lines(), '', 'крок назад прибирає її одну');
  d.press('Нове');
  d.press('коло');
  d.press('+ Радіус'); d.press('+ Дотична'); d.press('+ Хорда');
  same(d.lines(), 'chord0 radius0 tangent0', 'у колі — радіус, дотична, хорда');
});

scenario('Перевернути, повернути, накреслити точно', function () {
  var d = desk();
  d.open();
  d.build('прямокутний ABC, AC=4, BC=3');
  var it = d.figs()[0], P0 = d.w.screen.Board.shapePoints(it);
  d.act(d.bar, 'Перевернути зліва направо');
  var P1 = d.w.screen.Board.shapePoints(it);
  ok(P0[1][0] > P0[2][0] && P1[1][0] < P1[2][0], 'B була праворуч від C — стала ліворуч');
  d.act(d.bar, 'Перевернути згори донизу');
  ok(d.w.screen.Board.shapePoints(it)[0][1] > P1[0][1] + 10, 'A опинилась унизу');
  d.act(d.bar, 'Повернути на 90°');
  same(it.rot, 90, 'чверть оберту');
  // підписали сторони рукою, а намальовано абияк
  var t = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [100, 100, 300, 200], sl: { 0: '6', 1: '8', 2: '10' } };
  d.b.items().push(t); d.b.setSelection([t]);
  d.press('Точно за умовою');
  ok(Math.abs(side(d, t, 0) / side(d, t, 2) - 0.6) < 0.01, 'сторони стали 6 : 10, як підписані');
});

/* 22.12: «плутаю, де що знайти», «забагато кроків». */
scenario('Панель виділеної фігури: перевернути, повернути й «Креслення» — під рукою', function () {
  var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-right', c: '#000', w: 3, a: [100, 100, 300, 200] }, e = { id: 'E', t: 'g', sh: 'ellipse', c: '#000', w: 3, a: [500, 100, 700, 200] };
  var o = { id: 'O', t: 'o', n: 'M', p: [150, 260], r: 6, c: '#000' };
  d.b.items().push(t, e, o);
  function has(label) { return !!D.button(d.bar, label); }
  d.b.setSelection([t]);
  same([has('Побудови: висота, медіана, коло…'), has('Задати сторони й кути'), has('Назви вершин')].join(), 'false,false,false', 'окремих вікон для трикутника не треба — усе в «Кресленні»');
  d.act(d.bar, 'Креслення: умова, висота, медіана…');
  same([d.panel.hidden, d.field().value].join(), 'false,прямокутний ABC', 'відкрило його умову');
  ok(!has('Креслення: умова, висота, медіана…'), 'відкрито — кнопка вже зайва');
  d.act(d.panel, 'Розміри…');
  same(d.w.win.title, 'Розміри: Прямокутний трикутник', 'виміряне, площа й точні розміри — звідси');
  d.b.setSelection([e]);
  ok(has('Побудови: висота, медіана, коло…') && has('Задати сторони й кути') && has('Назва центра') && !has('Креслення: умова, висота, медіана…'), 'еліпса умовою не назвеш — для нього вікна, як були');
  d.b.setSelection([t, o]);
  d.act(d.bar, 'Перевернути згори донизу');
  ok(o.p[1] < 130 && d.w.screen.Board.shapePoints(t)[0][1] > 250, 'трикутник із точкою перевертаються разом, як одне креслення: ' + o.p[1]);
  d.b.setSelection([o]);
  ok(!has('Повернути на 90°'), 'саму точку крутити нема чого');
});

/* Маркер повороту стоїть над фігурою; панель лежала просто на ньому, і повернути рукою не виходило. */
scenario('Панель виділеного не закриває маркерів фігури', function () {
  var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-right', c: '#000', w: 3, a: [100, 100, 300, 200] };
  d.b.items().push(t);
  d.b.cam = { x: 0, y: -200 };
  d.b.setSelection([t]);
  var rot = d.b._handles().filter(function (h) { return h.id === 'rot'; })[0], y = d.b.toScreen(rot.x, rot.y).y, top = parseFloat(d.bar.style.top);
  ok(top >= 8 && top + d.bar.offsetHeight <= y - 6, 'маркера повороту не закриває: низ панелі ' + (top + d.bar.offsetHeight) + ', маркер ' + Math.round(y));
  d.b.cam = { x: 0, y: 0 };
  d.b.setSelection([]); d.b.setSelection([t]);
  var low = d.b.toScreen(0, d.w.screen.Board.itemBounds(t).y2).y;
  ok(parseFloat(d.bar.style.top) >= low + 14, 'вгорі немає місця — під фігурою, нижче за кутові маркери');
});

scenario('Вікно «Розміри»: підписи кутів зберігаються, одиниці — з умови', function () {
  var d = desk(), win;
  d.open();
  d.build('ABC, AB=5, BC=8, B=60');
  var it = d.figs()[0], was = JSON.stringify(d.w.screen.Board.shapePoints(it));
  d.act(d.panel, 'Розміри…');
  win = d.w.win;
  ok(/Сторона AB\s*5\s/.test(win.text) && /Сторона BC\s*8\s/.test(win.text) && /Сторона AC\s*7\s/.test(win.text), 'сторони — у числах умови: ' + win.text.slice(0, 120));
  ok(/Площа\s*17,3/.test(win.text), 'і площа теж');
  D.type(win.find('[data-ang="0"]'), 'α');
  win.press('Застосувати');
  same(JSON.stringify(it.ang), '{"0":"α","1":"60"}', 'кут A підписано, інші лишились');
  var now = d.w.screen.Board.shapePoints(it), old = JSON.parse(was);
  ok(now.every(function (p, i) { return Math.hypot(p[0] - old[i][0], p[1] - old[i][1]) < 3; }), 'а фігура та сама — не більша й не менша');

  d.press('Нове'); d.press('коло');
  d.act(d.panel, 'Розміри…');
  win = d.w.win;
  win.find('[data-mode="circle"]').click();
  D.type(win.find('[name="r"]'), '2');
  win.press('Застосувати');
  var c = d.figs()[1];
  same(Math.round((c.a[2] - c.a[0]) / 2 / d.w.screen.Board.unitOf(c)), 2, 'коло теж: радіус 2');
});

/* 22.12, скрин цього вікна й «чіткіше текст»: формули стояли тонким рядком
   символів — «d₁² + d₂² = 2(a² +», а «b²)» уже на наступному. */
scenario('«Властивості фігури»: формули набрано, як у базі формул', function () {
  var d = desk(), facts = d.w.screen.SHAPE_FACTS;
  function look(sh) {
    d.b.selection = [{ t: 'g', sh: sh }];
    d.w.V.boardActions['board-facts-sel']();
    return d.w.win.find('.modal__body');
  }
  function said(box, sel) { return box.querySelectorAll(sel).map(function (x) { return x.textContent; }).join(' | '); }
  var box = look('parallel');
  same(said(box, '.mf'), 'P = 2(a + b) | S = a·h = a·b·sinα | d12 + d22 = 2(a2 + b2)', 'паралелограм: кожна формула — окремо від слів');
  same(said(box, 'sup') + ' і ' + said(box, 'sub'), '2 | 2 | 2 | 2 і 1 | 2', 'степені вгорі, номери діагоналей унизу');
  same(said(look('tri-iso'), '.mf-under'), 'a2 − b24', 'корінь — із рискою над усім виразом');
  same(said(box, 'h3'), 'Властивості | Формули | Побудови: відрізки, діагоналі, дотичні', 'три частини, кожна зі своїм заголовком');
  var raw = [], loose = [], lost = [];
  Object.keys(facts).forEach(function (sh) {
    var b = look(sh), f = facts[sh];
    if (b.querySelectorAll('li').length !== f.props.length + f.formulas.length + f.lines.length) lost.push(sh);
    if (/[\\$^_{}²³₀-₉]/.test(b.textContent)) raw.push(sh);
    b.querySelectorAll('.mf').forEach(function (m) { m.innerHTML = ''; });
    if (/[A-Za-zα-ω=√]/.test(b.textContent)) loose.push(sh + ': ' + /.{0,20}[A-Za-zα-ω=√].{0,20}/.exec(b.textContent)[0]);
  });
  same(raw.join(), '', 'жодна з ' + Object.keys(facts).length + ' фігур не показує сирого запису');
  same(loose.join('; '), '', 'і жодної формули чи величини, що лишилась звичайним текстом');
  same(lost.join(), '', 'а всі факти на місці');
});

/* Українська розкладка: клавіша F друкує «а», V — «м». Досі такі клавіші мовчали. */
scenario('Клавіші дошки — за місцем на клавіатурі, хоч яка розкладка', function () {
  var d = desk();
  d.w.key('KeyF', 'а');
  ok(!d.panel.hidden, 'F («а») — «Креслення»');
  d.w.key('KeyF', 'f');
  ok(d.panel.hidden, 'ще раз, уже англійською, — закрити');
  d.w.key('KeyP', 'з'); same(d.b.tool, 'pen', 'P («з») — перо');
  d.w.key('KeyV', 'м'); same(d.b.tool, 'select', 'V («м») — виділення');
  d.w.key('KeyG', 'п'); ok(!d.graph.hidden, 'G («п») — графік');
  var it = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [100, 100, 300, 200] };
  d.w.draw(it);
  d.w.key('KeyA', 'ф', { ctrlKey: true });
  d.w.key('KeyD', 'в', { ctrlKey: true }); same(d.figs().length, 2, 'Ctrl+A, Ctrl+D — виділити й здублювати');
  d.w.key('KeyZ', 'я', { ctrlKey: true }); same(d.figs().length, 1, 'Ctrl+Z');
  d.w.key('KeyY', 'н', { ctrlKey: true }); same(d.figs().length, 2, 'Ctrl+Y');
  d.w.key('', 'v'); same(d.b.tool, 'select', 'клавіатура без кодів — за літерою, як і було');
});

scenario('«Креслення», «Графік» і «Що робив учень» — та сама колонка, відкрита лише одна', function () {
  var d = desk(), act = d.w.V.boardActions;
  act['board-stlog']();
  d.open();
  same([d.panel.hidden, d.graph.hidden, d.log.hidden].join(), 'false,true,true', 'креслення замість журналу');
  act['board-graph']();
  same([d.panel.hidden, d.graph.hidden, d.log.hidden].join(), 'true,false,true', 'графік замість креслення');
  d.open();
  D.key(d.field(), 'Escape');
  ok(d.panel.hidden, 'Esc закриває');
  act['board-stlog'](); act['board-stlog']();
  ok(d.log.hidden && d.panel.hidden && d.graph.hidden, 'і жодної, якщо закрили');
});

scenario('Торкнувся сторони виділеної фігури — картка поруч: написав — підписано', function () {
  var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [300, 300, 500, 400], lb: 1 };
  d.b.items().push(t);
  d.b.setTool('select');
  touch(d, t, 's', 0);
  ok(d.card.hidden, 'перший дотик лише виділяє');
  touch(d, t, 's', 0);
  ok(!d.card.hidden && /AB/.test(d.card.textContent), 'другий — картка сторони AB: ' + d.card.textContent.trim().slice(0, 30));
  var f = d.card.querySelector('[data-cval]');
  ok(d.w.focused() === f, 'поле вже чекає — можна друкувати');
  D.type(f, '2√3');
  same(t.sl && t.sl[0], '2√3', 'підписано ще під час набору');
  D.key(f, 'Tab');
  ok(/BC/.test(d.card.textContent) && d.card.querySelector('[data-cval]').value === '', 'Tab — наступна сторона, BC');
  D.type(d.card.querySelector('[data-cval]'), '5.5');
  D.key(d.card.querySelector('[data-cval]'), 'Enter');
  same([t.sl[0], t.sl[1], d.card.hidden].join(' '), '2√3 5,5 true', 'Enter — готово, картка зникла');
  d.b.undo();
  same(JSON.stringify(d.figs()[0].sl), '{"0":"2√3"}', 'крок назад — уся назва BC, а не остання літера');

  t = d.figs()[0]; d.b.setSelection([t]);
  touch(d, t, 's', 2);
  D.click(D.button(d.card, 'x'));
  same([t.sl[2], d.card.hidden].join(), 'x,true', '«x» — одним дотиком');
  touch(d, t, 's', 2);
  D.click(D.button(d.card, 'Дві рисочки'));
  same(t.tk[2], 2, 'рисочки рівності');
  D.click(D.button(d.card, 'Дві рисочки'));
  same(t.tk, null, 'і назад');
  tap(d.b, 900, 650);
  ok(d.card.hidden, 'торкнувся порожнього місця — картки немає');
});

scenario('Торкнувся кута — його величина, назва вершини, висота звідси', function () {
  var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [300, 300, 500, 500], lb: 1 };
  d.b.items().push(t); d.b.setTool('select'); d.b.setSelection([t]);
  touch(d, t, 'v', 1);
  same([d.card.querySelector('b').textContent, d.card.querySelector('[data-cname]').value].join(' '), 'Кут B', 'картка кута B');
  D.click(D.button(d.card, 'β'));
  same(t.ang[1], 'β', '«β» — одним дотиком');
  touch(d, t, 'v', 1);
  D.type(d.card.querySelector('[data-cname]'), 'K');
  same(d.b.namesOf(t).join(''), 'AKC', 'нова назва вершини');
  D.click(D.button(d.card, 'Висота'));
  same(d.lines(), 'height1H', 'висота з цієї вершини');
  ok(D.button(d.card, 'Висота').classList.contains('is-on') && !d.card.hidden, 'позначено; картка лишилась — можна ще медіану');
  D.click(D.button(d.card, 'Медіана')); D.click(D.button(d.card, 'Висота'));
  same(d.lines(), 'median1M', 'медіану додано, висоту знято');
  D.key(d.card.querySelector('[data-cval]'), 'Escape');
  ok(d.card.hidden && d.b.selection.length === 1, 'Esc закриває картку, а фігура лишається виділеною');

  var q = { id: 'Q', t: 'g', sh: 'rect', c: '#000', w: 3, a: [600, 300, 800, 400], lb: 1 };
  d.b.items().push(q); d.b.setSelection([q]);
  touch(d, q, 'v', 1);
  D.click(D.button(d.card, 'Діагональ'));
  same(d.lines(), 'diagonal1 median1M', 'у чотирикутнику — діагональ');
});

scenario('Картка живе, поки є що підписувати', function () {
  var d = desk(), q = { id: 'Q', t: 'g', sh: 'rect', c: '#000', w: 3, a: [300, 300, 500, 400], lb: 1 };
  d.b.items().push(q); d.b.setTool('select'); d.b.setSelection([q]);
  function f() { return d.card.querySelector('[data-cval]'); }
  function title() { return d.card.querySelector('b').textContent; }
  touch(d, q, 's', 3);
  var was = f(), first = title();
  D.type(was, '12');
  same([f() === was, d.w.focused() === was, q.sl[3]].join(), 'true,true,12', 'друкують — поле під руками те саме');
  D.key(f(), 'Tab', { shiftKey: true });
  ok(title() !== first && /C/.test(title()), 'Shift+Tab — попередня сторона: ' + title());
  D.key(f(), 'Tab');
  same([title(), f().value].join(), first + ',12', 'Tab — знову ця');
  D.key(f(), 'Enter');
  ok(d.card.hidden && !d.card.contains(d.w.focused()), 'закрили — клавіші знов для дошки');
  touch(d, q, 's', 3);
  d.w.screen.FigurePanel.toggle();
  d.build('ABC, AB=5');
  same([d.b.namesOf(q).length, d.card.hidden].join(), '3,true', 'чотирикутник став трикутником — четвертої сторони немає, картки теж');
});

scenario('Картка — на найближчому вільному місці й не під панеллю', function () {
  function box(c) { var l = parseFloat(c.style.left), u = parseFloat(c.style.top); return { l: l, u: u, r: l + c.offsetWidth, d: u + c.offsetHeight }; }
  var d = desk(), q = { id: 'Q', t: 'g', sh: 'rect', c: '#000', w: 3, a: [10, 200, 500, 500], lb: 1 };
  d.b.items().push(q); d.b.setTool('select'); d.b.setSelection([q]);
  var P = d.w.screen.Board.shapePoints(q), left = [0, 1, 2, 3].filter(function (i) { return P[i][0] < 20 && P[(i + 1) % 4][0] < 20; })[0];
  touch(d, q, 's', left);
  var c = box(d.card);
  ok(c.d <= 200 || c.u >= 500, 'фігура при лівому краї — картка над нею чи під нею, а не через усю дошку: ' + JSON.stringify(c));

  d = desk(); q = { id: 'Q', t: 'g', sh: 'rect', c: '#000', w: 3, a: [400, 300, 620, 400], lb: 1 };
  d.open(); d.b.items().push(q); d.b.setTool('select'); d.b.setSelection([q]);
  touch(d, q, 'v', 2);
  c = box(d.card);
  ok(c.r <= 1000 - d.w.screen.FigurePanel.inset() - 8, 'праворуч відкрита панель — картка перед нею, а не під нею: ' + JSON.stringify(c));
});

/* Вершина вгорі екрана: картка, притиснута до краю, лягала просто на неї. */
scenario('Картка не закриває того, що підписують, — хоч де на екрані фігура', function () {
  [[300, 300], [20, 10], [740, 10], [20, 560], [740, 560], [380, 10], [20, 10, 60, 45]].forEach(function (p) {
    var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [p[0], p[1], p[0] + (p[2] || 240), p[1] + (p[3] || 130)], lb: 1 }, near = [];
    d.b.items().push(t); d.b.setTool('select'); d.b.setSelection([t]);
    [['v', 0], ['v', 1], ['v', 2], ['s', 0], ['s', 1], ['s', 2]].forEach(function (x) {
      var q = at(d, t, x[0], x[1]), c = d.card, l, u;
      touch(d, t, x[0], x[1]);
      l = parseFloat(c.style.left); u = parseFloat(c.style.top);
      if (c.hidden || l < 8 || u < 8 || l + c.offsetWidth > 992 || u + c.offsetHeight > 692) near.push('за краєм');
      near.push(Math.round(Math.hypot(Math.max(l - q.x, 0, q.x - l - c.offsetWidth), Math.max(u - q.y, 0, q.y - u - c.offsetHeight))));
      D.key(c.querySelector('[data-cval]'), 'Enter');
    });
    ok(near.every(function (n) { return n >= 20; }), 'фігура в (' + p + '): від картки до частини ' + near.join(', ') + ' px');
  });
});

/* 22.12, на стенді: вершина праворуч, далі — панель, і картка лягала ліворуч, просто на кут, який підписують;
   картка висоти закривала пів трикутника, хоч поруч було порожньо. */
scenario('Поруч із фігурою є місце — картка стає там, а не на самій фігурі', function () {
  [false, true].forEach(function (panel) {
    var d = desk(), t = { id: 'T', t: 'g', sh: 'tri-sca', c: '#000', w: 3, a: [300, 270, 640, 470], lb: 1 }, out = [];
    if (panel) d.open();
    d.b.items().push(t); d.b.addConstruction(t, { k: 'height', i: 1 }); d.b.setTool('select');
    var P = d.w.screen.Board.shapePoints(t), s = d.w.screen.Constructions.resolve(d.b.constructionsOf(t)[0], t).segs[0];
    function inside(x, y) { return [0, 1, 2].every(function (i) { var p = P[i], q = P[(i + 1) % 3], o = P[(i + 2) % 3]; function side(x, y) { return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); } return side(x, y) * side(o[0], o[1]) > 0; }); }
    [P[0], P[1], P[2]].concat([0, 1, 2].map(function (i) { var q = P[(i + 1) % 3]; return [P[i][0] * 0.6 + q[0] * 0.4, P[i][1] * 0.6 + q[1] * 0.4]; }), [[s[0] * 0.4 + s[2] * 0.6, s[1] * 0.4 + s[3] * 0.6]]).forEach(function (p) {
      var c = d.card, l, u, n = 0;
      d.b.setSelection([t]); tap(d.b, p[0], p[1]);
      l = parseFloat(c.style.left); u = parseFloat(c.style.top);
      for (var i = 0; i <= 24; i++) for (var j = 0; j <= 12; j++) if (inside(l + i * 10, u + j * 10)) n++;
      out.push(Math.round(n / 3.25) + (c.hidden ? '!' : ''));
      D.key(c.querySelector('[data-cval]'), 'Enter');
    });
    ok(out.every(function (x) { return Number(x) <= 6; }), (panel ? 'панель відкрита' : 'сама дошка') + ': на фігурі — ' + out.join(', ') + ' % картки');
  });
});

scenario('Торкнувся висоти — підпис, літера, прибрати; кола — радіус у цю точку', function () {
  var d = desk();
  d.open();
  d.build('ABC, AB=5, BC=8, B=60, висота AH');
  var h = d.b.items().filter(function (x) { return x.t === 'd'; })[0], s = d.w.screen.Constructions.resolve(h, d.figs()[0]).segs[0];
  var p = d.b.toScreen((s[0] + s[2]) / 2, (s[1] + s[3]) / 2);
  tap(d.b, p.x, p.y); tap(d.b, p.x, p.y);
  ok(!d.card.hidden && /Висота/.test(d.card.textContent), 'картка висоти');
  D.type(d.card.querySelector('[data-cval]'), 'h');
  D.type(d.card.querySelector('[data-cname]'), 'P');
  same([h.sl[0], h.nm, d.field().value].join(' | '), 'h | P | ABC, AB=5, BC=8, B=60, висота AP=h', 'підпис і літера — і в умові теж');
  D.click(D.button(d.card, 'Прибрати'));
  same([d.lines(), d.card.hidden, d.b.selection[0] === d.figs()[0]].join(), ',true,true', 'прибрано, а трикутник виділено — можна провести щось інше');

  d.press('Нове');
  d.press('коло');
  var c = d.figs()[1], r = (c.a[2] - c.a[0]) / 2, x = (c.a[0] + c.a[2]) / 2, y = (c.a[1] + c.a[3]) / 2, top = d.b.toScreen(x, y - r);
  tap(d.b, top.x, top.y);
  D.click(D.button(d.card, 'Радіус'));
  same(d.b.constructionsOf(c).map(function (q) { return q.k + q.a1; }).join(), 'radius90', 'радіус — туди, де торкнулись: угору');
  D.click(D.button(d.card, 'Радіус'));
  same(d.b.constructionsOf(c).length, 0, 'ще раз — прибрати');
  D.type(d.card.querySelector('[data-cname]'), 'S');
  same(d.b.namesOf(c)[0], 'S', 'назва центра');
});

scenario('Центральний і вписаний кути — на одну дугу, з градусами й літерами', function () {
  var d = desk(), C = d.w.screen.Board.constructionPrims;
  d.open();
  d.build('коло O, R=5, хорда AB, центральний кут AOB=80, вписаний кут ACB=40');
  same(d.says(), '', 'умова зрозуміла');
  var L = d.b.constructionsOf(d.figs()[0]), g = {};
  L.forEach(function (x) { g[x.k] = C(x); });
  function pts(list) { return list.map(function (p) { return p.map(Math.round).join(); }).join(' '); }
  same(pts(g.central.ends), pts(g.inscang.ends.slice(0, 2)), 'A і B — ті самі точки кола');
  same(pts(g.chord.ends), pts(g.central.ends), 'і хорда AB — між ними');
  var V = g.inscang.ends[2], A = g.inscang.ends[0], B = g.inscang.ends[1];
  function turn(p) { return Math.atan2(p[1] - V[1], p[0] - V[0]) * 180 / Math.PI; }
  same(Math.round(Math.abs(turn(A) - turn(B))), 40, 'вписаний кут справді 40°');
  var lab = L.map(function (x) { return d.w.screen.Board.lineLabel(x, 1, d.b.items()); }).filter(Boolean).map(function (x) { return x.text; });
  same(lab.join(' '), '5 80° 40°', 'на кресленні — з градусами');
  same(d.field().value, 'коло O, R=5, хорда AB, центральний кут AOB=80, вписаний кут ACB=40', 'умова читається назад');
  d.b.clearSelection(); d.b.setSelection([d.figs()[0]]);
  same(d.field().value, 'коло O, R=5, хорда AB, центральний кут AOB=80, вписаний кут ACB=40', 'і після нового виділення');
  d.b.mirrorSelection('y');
  L = d.b.constructionsOf(d.figs()[0]);
  L.forEach(function (x) { g[x.k] = C(x); });
  var span = L.filter(function (x) { return x.k === 'central'; })[0];
  same([Math.round(((span.a2 - span.a1) % 360 + 360) % 360), pts(g.central.ends) === pts(g.inscang.ends.slice(0, 2))].join(), '80,true', 'віддзеркалили — той самий кут, а не 280°');
});

/** Креслення за умовою: що де стоїть. at(вид) — [[літера, x, y], …] кінців. */
function circleOf(text) {
  var d = desk(), B = d.w.screen.Board, S = { d: d };
  d.open();
  d.build(text);
  S.one = function (k) { return d.b.constructionsOf(d.figs()[0]).filter(function (x) { return x.k === k; })[0]; };
  S.at = function (k) { return S.spots(S.one(k)); };
  S.spots = function (x) { var P = B.constructionPrims(x), n = {}; P.ends.forEach(function (p, i) { n[x.nm[i]] = p.map(Math.round).join(); }); return n; };
  S.arc = function (k) { var x = S.one(k); return Math.round(((x.a2 - x.a1) % 360 + 360) % 360); };
  return S;
}

scenario('Кут у колі: літери стоять там, де вже стояли', function () {
  var S = circleOf('коло O, хорда BA, центральний кут AOB');
  same(S.at('central').A + ' ' + S.at('central').B, S.at('chord').A + ' ' + S.at('chord').B, 'хорду вели від B — A і B ті самі');
  ok(S.arc('central') < 180, 'і кут — менший за розгорнутий: ' + S.arc('central'));
  same(circleOf('коло O, центральний кут AOB=200').arc('central'), 200, 'більший — лише як так сказано');
  S = circleOf('коло O, хорда AB, хорда BC, вписаний кут ACB');
  same(S.at('inscang').C, S.spots(S.d.b.constructionsOf(S.d.figs()[0])[1]).C, 'вершина C — там, де її поставила хорда BC');
  var was = S.at('inscang'), mid = S.d.b.selectionBounds();
  S.d.b.mirrorSelection('y');
  var now = S.at('inscang');
  function flip(p, axis) { var q = p.split(',').map(Number); q[axis] = Math.round((axis ? mid.y1 + mid.y2 : mid.x1 + mid.x2) - q[axis]); return q; }
  var axis = Math.abs(flip(was.A, 0)[0] - Number(now.A.split(',')[0])) < 3 && Math.abs(Number(was.A.split(',')[1]) - Number(now.A.split(',')[1])) < 3 ? 0 : 1;
  ['A', 'B', 'C'].forEach(function (n) {
    var want = flip(was[n], axis), got = now[n].split(',').map(Number);
    ok(Math.abs(want[0] - got[0]) < 3 && Math.abs(want[1] - got[1]) < 3, 'дзеркало: ' + n + ' — навпроти свого місця');
  });
});

scenario('Дужка вписаного кута — завжди між його сторонами', function () {
  var S = circleOf('коло O, вписаний кут ACB=40'), x = S.one('inscang'), B = S.d.w.screen.Board, bad = [];
  for (var i = 0; i < 48; i++) {
    var a = i % 24 * 15;
    x.a1 = a; x.a2 = a + 80;
    x.av = i < 24 ? null : a + 40;                             // вершина й на меншій дузі: кут тоді тупий
    S.d.b.changed(); S.d.b.render();
    var P = B.constructionPrims(x), V = P.ends[2], m = [0, 1].map(function (i) { return (P.ends[0][i] + P.ends[1][i]) / 2 - V[i]; }), l = Math.sqrt(m[0] * m[0] + m[1] * m[1]);
    if ((m[0] * P.tag.d[0] + m[1] * P.tag.d[1]) / l < 0.99) bad.push(i);
  }
  same(bad.join(), '', 'підпис дивиться всередину кута за будь-якого повороту');
});

scenario('Підпис кута не лежить на сторонах', function () {
  var S = circleOf('коло O, вписаний кут ACB=40'), x = S.one('inscang'), B = S.d.w.screen.Board;
  S.d.figs()[0].a = [100, 100, 300, 300];                       // невелике коло; літера в заміннику полотна вузенька, тож довгий рядок тут — як «40°» насправді
  x.sl = { 0: '40,12345678901234567' };
  S.d.b.changed(); S.d.b.render();
  var P = B.constructionPrims(x), L = B.lineLabel(x, 1, S.d.b.items()), V = P.ends[2];
  [0, 1].forEach(function (i) {
    var s = P.ends[i], l = Math.hypot(s[0] - V[0], s[1] - V[1]), n = [-(s[1] - V[1]) / l, (s[0] - V[0]) / l];
    var gap = Math.abs((L.x - V[0]) * n[0] + (L.y - V[1]) * n[1]) - Math.abs(n[0]) * L.w / 2 - Math.abs(n[1]) * L.h / 2;
    ok(gap > 0, 'до сторони ще ' + gap.toFixed(1) + ' px');
  });
  x.a2 = x.a1 + 16;
  S.d.b.changed(); S.d.b.render();
  P = B.constructionPrims(x); L = B.lineLabel(x, 1, S.d.b.items());
  ok(Math.hypot(L.x - P.tag.at[0], L.y - P.tag.at[1]) < 60, 'а в гострому куті не тікає далеко від дужки');
});

scenario('Виправили градуси — кут лишається, де стояв', function () {
  var S = circleOf('коло O, центральний кут AOB=80'), x = S.one('central');
  x.a1 = 10; x.a2 = 90;
  S.d.build('коло O, центральний кут AOB=60');
  same([S.one('central').a1, S.one('central').a2].map(Math.round).join(), '20,80', 'середина — та сама, розхил — новий');
});

scenario('Коло: січна, центральний і вписаний кут — однією кнопкою', function () {
  var d = desk();
  d.open();
  d.press('коло');
  ['+ Січна', '+ Центральний кут', '+ Вписаний кут'].forEach(function (b) { d.press(b); });
  same(d.lines(), 'central0 inscang0 secant0', 'проведено');
  var L = d.b.constructionsOf(d.figs()[0]);
  same(L[1].a1 + ' ' + L[1].a2, L[2].a1 + ' ' + L[2].a2, 'обидва кути — на ту саму дугу: видно, що один удвічі менший');
});

T.run();
