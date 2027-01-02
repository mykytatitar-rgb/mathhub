/* «Просування»: відео від ідеї до викладеного, ідеї з уроків і бази формул, тижневий ритм.

   Запуск:  node tools/promo-test.js

   Справжні store.js і promo.js (cabinet.js); друкує й натискає minidom.js. Відповідає підставний сервер.
   Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var vm = require('vm'), cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;

function world(noBase) {
  var w = cab.world(), S = w.S, x = w.screen, db = S.db();
  function load() { ['algebra', 'plane', 'more'].forEach(function (f) { vm.runInContext(cab.src('assets/js/formulas-' + f + '.js'), x, { filename: f }); }); }
  w.forms();
  db.students.length = db.lessons.length = db.promo.length = 0;
  if (!noBase) load();
  w.sent = [];
  w.says = { titles: ['Перша', 'Друга'], hook: 'Гачок.', script: 'Кажу: Раз два три.\nПишу: $x^2$', desc: 'Опис.' };
  w.V.readBoard = function (a) { w.sent.push(a); return w.says instanceof Error ? Promise.reject(w.says) : Promise.resolve(w.says); };
  x.App.need = function () { w.needed = (w.needed || 0) + 1; load(); return Promise.resolve(); };
  /** Сторінка, як її бачить людина; App.render перемальовує її. */
  function show() {
    w.page = w.live('[data-promo-page]');
    w.page.innerHTML = w.V.promo(x.location.hash.split('/')[2]);
    x.document.querySelector = function (s) { return w.page.querySelector(s); };
    x.document.querySelectorAll = function (s) { return w.page.querySelectorAll(s); };
    w.V.mountPromo();
  }
  x.App.render = show;
  x.App.go = function (h) { x.location.hash = h; show(); };
  w.P = x.Promo;
  w.go = x.App.go;
  w.act = function (name, arg) { w.V.promoActions[name](arg); return cab.settle(); };
  w.text = function () { return w.page.textContent; };
  w.field = function (f) { return w.page.querySelector('[data-pv="' + f + '"]'); };
  return w;
}

scenario('Перший вхід: ідеї вже є, одна — і вона стає відео', async function () {
  var w = world();
  w.go('#/promo');
  var ideas = w.page.querySelectorAll('.pv-idea');
  same(ideas.length, 6, 'шість ідей');
  ok(/Типова помилка|Звідки береться/.test(ideas[0].textContent), 'з бази формул: ' + ideas[0].textContent);
  var src = ideas[0].getAttribute('data-arg');
  await w.act('pv-take', src);
  same([w.P.videos().length, w.P.videos()[0].src, w.P.videos()[0].st, w.field('t').value === w.P.videos()[0].t].join(), '1,' + src + ',idea,true', 'відкрилась її сторінка');
  w.go('#/promo');
  ok(!w.page.querySelectorAll('.pv-idea').some(function (i) { return i.getAttribute('data-arg') === src; }), 'узяту вдруге не пропонує');
  var was = w.page.querySelector('.pv-idea').textContent;
  await w.act('pv-more');
  ok(w.page.querySelector('.pv-idea').textContent !== was, '«Інші» — інші');
});

scenario('Спершу — теми, які щойно були на уроках, і не всі з однієї', async function () {
  var w = world(), st = w.S.add('students', { name: 'Прізвищенко Олег', grade: '8 клас', schedule: [] });
  function lesson(date, topic, status) { w.S.add('lessons', { studentId: st.id, date: date, duration: 60, topic: topic, status: status || 'done' }); }
  var name = w.screen.MATH_MAP.topics.filter(function (t) { return t.id === 'alg.complex'; })[0].name, root = w.screen.MATH_MAP.topics.filter(function (t) { return t.id === 'arith.gcd'; })[0].name;
  lesson('2026-12-10T10:00', name); lesson('2026-12-08T10:00', name); lesson('2026-12-09T10:00', root);
  lesson('2026-08-01T10:00', w.screen.MATH_MAP.topics.filter(function (t) { return t.id === 'geo.olympiad'; })[0].name);
  var list = w.P.ideas(w.screen.FORMULAS);
  same([list[0].topic, list[0].times, list[1].topic, list[1].times].join(), 'alg.complex,2,arith.gcd,1', 'найчастіша, далі — друга');
  ok(list[2].times === 0, 'давній урок не рахується');
  w.go('#/promo');
  ok(/на уроках 2 рази/.test(w.text()), 'і видно, чому саме вона');
});

scenario('Сценарій: іде назва й перевірене з бази, про учнів — нічого', async function () {
  var w = world();
  w.S.add('students', { name: 'Прізвищенко Олег', grade: '8 клас', price: 777, schedule: [] });
  w.go('#/promo');
  var x = w.P.ideas(w.screen.FORMULAS).filter(function (i) { return i.src === 'eqs-root'; })[0];
  await w.act('pv-take', x.src);
  var id = w.P.videos()[0].id;
  await w.act('pv-write', id);
  await cab.settle();
  var a = w.sent[0], v = w.P.videos()[0];
  same([a.mode, a.title, a.form].join(), ['video', x.t, 'short'].join(), 'назва й формат');
  ok(/sqrt/.test(a.about) && /сторонній корінь/.test(a.about) && !/Прізвищ|777/.test(JSON.stringify(a)), 'матеріал — формула, доведення й помилка');
  same([v.script === w.says.script, v.desc, v.st].join(), 'true,Опис.,script', 'сценарій на місці, відео — на кроці «Є сценарій»');
  var beat = w.page.querySelectorAll('.pv-beat')[1].textContent.replace(/\s/g, '');
  same(beat, 'Раздватри.x2', 'сказати — і поруч на дошці, формула набрана');
  ok(/Уголос: 1 с/.test(w.text()), 'скільки це вголос: лише «Кажу»');
  await w.act('pv-title', '1');
  same(w.P.videos()[0].t, 'Друга', 'назву взяли з підказаних');
  same(w.page.querySelectorAll('.pv-title').map(function (b) { return b.textContent; }).join(), 'Перша', 'і лишились інші');
  await w.act('pv-title', '0'); await w.act('pv-title', '0');
  same(w.P.videos()[0].t, 'Друга', 'кнопка дає саме ту, що на ній');
  w.says = Object.assign({}, w.says, { script: 'Кажу: Інакше.' });
  w.act('pv-write', id); await w.act('pv-write', id); await cab.settle();
  same([w.sent.length, w.P.videos()[0].script].join(), '2,Кажу: Інакше.', 'написано ще раз — і лише раз');
  await w.act('pv-back', id);
  same(w.P.videos()[0].script, 'Кажу: Раз два три.\nПишу: $x^2$', 'попередній повертається');
});

scenario('Не вийшло — сказано чому, своє лишилось', async function () {
  var w = world(), v = w.P.add({ t: 'Моє', script: 'Кажу: своє' });
  w.go('#/promo/' + v.id);
  w.says = new Error('busy');
  await w.act('pv-write', v.id); await cab.settle();
  ok(/ліміт Gemini/.test(w.text()) && w.P.videos()[0].script === 'Кажу: своє', 'причина є, сценарій цілий');
  same(w.page.querySelector('[data-act="pv-write"]').hasAttribute('disabled'), false, 'можна ще раз');
});

scenario('Написане не губиться: ні від перемальовування, ні від переходу далі', async function () {
  var w = world(), v = w.P.add({ t: 'Моє' });
  w.go('#/promo/' + v.id);
  D.type(w.field('script'), 'Кажу: пишу');
  same(w.S.get('promo', v.id).script || '', '', 'поки друкують — ще не записуємо');
  w.screen.App.render();
  same(w.field('script').value, 'Кажу: пишу', 'сторінку перемалювали — текст на місці');
  await w.act('pv-st', 'film');
  same([w.S.get('promo', v.id).script, w.S.get('promo', v.id).st].join(), 'Кажу: пишу,film', 'крок далі — записано');
  D.type(w.field('desc'), 'Опис');
  await w.wait(900);
  same(w.S.get('promo', v.id).desc, 'Опис', 'і саме собою за мить');
  ok(w.field('script'), 'поле сценарію під рукою, доки не «Готово»');
  await w.act('pv-edit', '');
  ok(!w.field('script') && /пишу/.test(w.text()), 'готово — видно кадрами');
  var b = w.P.add({ t: 'Інше' });
  await w.act('pv-edit', v.id);
  D.type(w.field('script'), 'Кажу: далі');
  w.go('#/promo/' + b.id);
  D.type(w.field('t'), 'Інше 2');
  await w.wait(900);
  same([w.S.get('promo', v.id).script, w.S.get('promo', b.id).t, w.S.get('promo', b.id).script || ''].join(), 'Кажу: далі,Інше 2,', 'перейшли на інше відео посеред слова — кожному своє');
});

scenario('Викладено — день, посилання й тиждень у смузі', async function () {
  var w = world(), v = w.P.add({ t: 'Моє' });
  w.P.add({ t: 'Давнє', st: 'out', on: '2026-12-06' });
  w.P.add({ t: 'Дуже давнє', st: 'out', on: '2026-01-06' });
  w.go('#/promo/' + v.id);
  same(w.field('url'), null, 'посилання питаємо, коли вже є що');
  await w.act('pv-st', 'out');
  same(w.S.get('promo', v.id).on, '2026-12-13', 'день — сьогодні');
  ok(w.field('url'), 'і поле для посилання');
  same(w.P.weeks().join(''), '000000000011', 'неділя 6-го — минулий тиждень, 13-го — цей');
  w.go('#/promo');
  ok(/Цього тижня: 1 з 1/.test(w.text()), 'скільки вже цього тижня');
  await w.act('pv-goal', '2'); await w.act('pv-goal', '3');
  same([w.P.goal(), w.S.db().promo.filter(function (x) { return x.k === 'w'; }).length].join(), '3,1', 'ціль — один запис');
  await w.act('pv-goal', '1');
  w.go('#/promo/' + v.id);
  await w.act('pv-st', 'film');
  same(w.S.get('promo', v.id).on, '', 'передумали — день знято');
  same(w.P.open().length, 1, 'і воно знову в роботі');
});

scenario('База формул ще не приїхала — сторінка є, ідеї зʼявляться самі', async function () {
  var w = world(true);
  w.go('#/promo');
  same(w.page.querySelectorAll('.pv-idea').length, 0, 'ще немає');
  await cab.settle(); await cab.settle();
  same([w.page.querySelectorAll('.pv-idea').length, w.needed].join(), '6,1', 'приїхала — є, і питали раз');

  var y = world(true), x = y.screen, App = x.App;           // кабінет відкрили одразу тут: перший показ — раніше за window.App
  x.App = undefined;
  try { App.go('#/promo'); } catch (e) { ok(false, 'перший показ упав: ' + e.message); }
  x.App = App;
  await cab.settle(); await cab.settle();
  same(y.page.querySelectorAll('.pv-idea').length, 6, 'відкрили кабінет одразу тут — ідеї теж є');
});

scenario('Чужа розмітка лишається текстом; немає такого відео — перелік', async function () {
  var w = world(), v = w.P.add({ t: '<img src=x>', script: '</textarea><script>1</script>', titles: ['<b>x</b>'] });
  w.go('#/promo/' + v.id);
  ok(!/<img src|<script|<b>x/.test(w.page.innerHTML), 'на сторінці відео');
  w.go('#/promo');
  ok(!/<img/.test(w.page.innerHTML), 'і в переліку');
  w.go('#/promo/nema');
  ok(/Про що зняти/.test(w.text()), 'перелік');
});

scenario('Кадри: як не написали б, нічого не зникає', function () {
  var P = world().P;
  same(JSON.stringify(P.beats('Вступ\nкажу: А\nПишу: $1$\nПишу: $2$\n\nКажу: Б')), JSON.stringify([{ say: 'Вступ', put: '' }, { say: 'А', put: '$1$' }, { say: '', put: '$2$' }, { say: 'Б', put: '' }]), 'рядок без мітки — сказати; два «Пишу» — два кадри');
});

/** Сторінка відео з обкладинкою: w.covers — що малювали, w.files — що віддали людині. */
function covers(w) {
  var x = w.screen;
  w.covers = []; w.files = [];
  x.Cover.paint = function (c, p) { w.covers.push(p); c.toDataURL = function () { return 'data:' + p.head; }; c.toBlob = function (fn) { fn({ png: 1 }); }; return Promise.resolve(); };
  x.App.giveFile = function (b, name) { w.files.push(name); };
  w.last = function () { return w.covers[w.covers.length - 1]; };
  return w;
}

scenario('Обкладинка: готова одразу, напис і формулу можна змінити', async function () {
  var w = covers(world()), src = w.screen.FORMULAS.items.filter(function (i) { return i.t === 'Формула коренів'; })[0].id;
  var v = w.P.add({ t: 'Типова помилка: формула коренів', src: src });
  w.go('#/promo/' + v.id);
  await cab.settle();
  same([w.last().tag, w.last().head, w.last().form].join('|'), 'Типова помилка|Формула коренів|short', 'намальована сама');
  ok(/frac/.test(w.last().tex), 'формула — з бази: ' + w.last().tex);
  same(w.page.querySelector('[data-pv-cover]').src, 'data:Формула коренів', 'на сторінці — картинка: зменшене полотно губить мінус і риску дробу');
  var f = w.field('cov'), n = w.covers.length;
  f.value = 'Стоп'; f.fire('input');
  await cab.settle();
  ok(w.covers.length > n && w.last().head === 'Стоп', 'змінюється, поки друкують');
  f = w.field('cf'); f.value = 'x^2'; f.fire('input');
  await cab.settle();
  same(w.last().tex, 'x^2', 'і формула');
  await w.act('pv-solid', 'cone');
  same([w.S.get('promo', v.id).cov, w.S.get('promo', v.id).cf, w.S.get('promo', v.id).solid].join(), 'Стоп,x^2,cone', 'усе записано');
  same([w.last().head, w.last().solid].join(), 'Стоп,cone', 'конус на обкладинці');
  await w.act('pv-form', 'long');
  same(w.last().form, 'long', 'формат довгого — своя обкладинка');
  await w.act('pv-png');
  same(w.files.join(), 'Стоп.png', 'файл');
  f = w.field('cov'); f.value = 'Що більше: 1/2 чи 1/3?'; f.fire('input');
  await w.act('pv-png');
  same(w.files[1], '1 2 чи 1 3.png', 'назва без знаків, яких Windows не дозволяє');
});

scenario('Кабінет відкрили одразу на сторінці відео: перший показ — раніше за window.App', async function () {
  var w = covers(world()), x = w.screen, App = x.App, id = w.P.add({ t: 'Дроби' }).id;
  x.App = undefined;
  try { App.go('#/promo/' + id); } catch (e) { ok(false, 'перший показ упав: ' + e.message); }
  x.App = App;
  await cab.settle(); await cab.settle();
  same(w.last() && w.last().head, 'Дроби', 'обкладинка намальована');
});

scenario('Обкладинка без звʼязку: сторінка відео працює', async function () {
  var w = covers(world()), need = w.screen.App.need;
  w.screen.App.need = function (n) { return n === 'board' ? Promise.reject(new Error('немає')) : need(n); };
  w.go('#/promo/' + w.P.add({ t: 'Дроби' }).id);
  await cab.settle();
  same(w.covers.length, 0, 'не намальована');
  ok(w.field('t').value === 'Дроби', 'решта на місці');
});

cab.run();
