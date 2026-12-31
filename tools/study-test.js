/* «Розбір»: теорія з ролика, скрінів і матеріалів — поняття за поняттям.

   Запуск:  node tools/study-test.js

   Справжні store.js, sheetmaker.js і study.js (cabinet.js); друкує й натискає minidom.js. Підставні — сервер, читання картинок і PDF. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario, settle = cab.settle;
var URL = 'https://www.youtube.com/watch?v=-a-9CF4IFUk';

function world() {
  var w = cab.world(), S = w.S, x = w.screen, db = S.db();
  w.forms();
  db.students.length = db.materials.length = db.study.length = 0;
  x.Cloud.signedIn = function () { return !w.out; };
  w.sent = []; w.waits = [];
  w.says = { title: 'Тригонометричне рівняння', items: [
    { t: 'Універсальна підстановка', when: '2:49:10', role: 'зводить до $t$', what: 'Усе — через одну літеру.', formula: '$\\sin x = \\frac{2t}{1+t^2}$', care: 'Губиться $\\pi$.' },
    { t: 'ОДЗ', what: 'Де вираз має зміст.' }] };
  w.V.readBoard = function (a) { w.sent.push(a); return new Promise(function (yes, no) { w.waits.push({ yes: yes, no: no }); }); };
  /** Сервер відповів на найдавніший запит. */
  w.answer = function (r) { var p = w.waits.shift(); r = r || w.says; if (r instanceof Error) p.no(r); else p.yes(r); return settle(); };
  function show() {
    w.shows = (w.shows || 0) + 1;
    w.page = w.live('[data-study-page]');
    w.page.innerHTML = /^#\/study/.test(x.location.hash) ? w.V.study(x.location.hash.split('?')[0].split('/')[2]) : '';
    x.document.querySelector = function (s) { return w.page.querySelector(s); };
    w.V.mountStudy();
  }
  x.App.render = show;
  x.App.go = function (h) { x.location.hash = h; show(); };
  x.App.need = function () { return Promise.resolve(); };
  w.T = x.Study; w.go = x.App.go;
  w.act = function (name, arg) { w.V.studyActions[name](arg); return settle(); };
  w.text = function () { return w.page.textContent.replace(/\s+/g, ' '); };
  return w;
}

scenario('Ролик: уривок іде на розбір, поняття лягають кожне окремо, сторінка відкривається сама', async function () {
  var w = world();
  w.S.add('students', { name: 'Прізвищенко Олег', grade: '8 клас', price: 777, schedule: [] });
  w.go('#/study');
  await w.act('sd-new');
  var f = w.form();
  f.type('link', URL + '&t=10080s'); f.type('to', '3:00:00');
  f.save();
  await settle();
  same(JSON.stringify(w.sent), JSON.stringify([{ mode: 'study', video: { url: URL, from: 10080, to: 10800 } }]), 'адреса й час — і більше нічого');
  ok(/Розбирається/.test(w.text()), 'видно, що працює');
  await w.answer();
  var m = w.T.materials()[0], c = w.T.concepts(m.id);
  same([m.t, m.src.from, c.map(function (x) { return x.t; }).join('+')].join(), 'Тригонометричне рівняння,10080,Універсальна підстановка+ОДЗ', 'матеріал і поняття за порядком');
  same(w.screen.location.hash, '#/study/' + m.id, 'готове — відкрилось');
  ok(/Універсальна підстановка/.test(w.text()) && /Де помиляються/.test(w.text()) && !/\$|\\frac/.test(w.text()), 'розділи є, формули набрані');
  same(w.page.querySelectorAll('.sd-p--formula').length, 1, 'порожніх розділів немає');
  same(w.page.querySelector('.sd-when').getAttribute('href').replace('&amp;', '&'), URL + '&t=10150s', 'і можна глянути, де саме це сказано');
  w.go('#/study');
  ok(/YouTube, 2:48:00–3:00:00/.test(w.text()), 'у переліку — звідки');
});

scenario('Ctrl+V у вікно й поза дошкою; забагато — не пускає', async function () {
  var w = world(), pic = { type: 'image/png' }, f;
  w.screen.SheetMaker.jpegOf = function () { return Promise.resolve('J'); };
  function paste(files, text) { w.pastes.slice().forEach(function (fn) { fn({ preventDefault: function () {}, clipboardData: { files: files, getData: function () { return text || ''; } } }); }); return settle(); }
  w.go('#/study');
  await w.act('sd-new');
  f = w.form();
  await paste([], URL);
  same(f.get('link'), URL, 'посилання — у поле');
  f.type('link', '');
  await paste(Array(13).fill(pic));
  same([f.save(), w.sent.length].join(), 'false,0', '13 скрінів — забагато');
  f.press('[data-del="0"]');
  f.save();
  same(w.sent[0].images.length, 12, '12 — пішли');
  w.shown[0].onClose();
  same(w.pastes.length, 0, 'вікно закрите — вставку вже не ловить');
});

scenario('Час поняття: від початку ролика чи від початку уривка', function () {
  var T = world().T, src = { url: URL, from: 10080, to: 10800 };
  same([T.moment(src, '2:49:10'), T.moment(src, '1:10'), T.moment(src, ''), T.moment(src, 'десь'), T.moment({ q: 1 }, '1:10')].join(), '10150,10150,,,', 'обидва відліки — те саме місце; решта — без посилання');
});

scenario('З аркуша на дошці — сама, мовчки, раз; і людину нікуди не переносить', async function () {
  var w = world(), v = { video: { url: URL, from: 10080, to: 10800 } };
  w.screen.location.hash = '#/board/x';
  w.T.auto(v); w.T.auto(v);
  same(w.sent.length, 1, 'двічі той самий аркуш — одна теорія');
  await w.answer();
  same([w.screen.location.hash, w.T.fresh(), w.toasts.length, w.shows || 0].join(), '#/board/x,1,0,0', 'лишились на дошці; у меню — новий розбір');
  w.go('#/study/' + w.T.materials()[0].id);
  same(w.T.fresh(), 0, 'відкрили — вже не новий');
  w.go('#/study');
  same(w.T.fresh(), 0, 'і потім теж');
  w.T.auto({ images: ['Z'] });
  await w.answer();
  same(w.screen.location.hash, '#/study', 'прийшло саме — сторінку не перегортає');
  var again = world();
  again.S.add('study', { k: 'm', t: 'х', src: v.video, at: '2026-12-01' });
  again.T.auto(v);
  same(again.sent.length, 0, 'і після перезапуску памʼятає');
  var other = world();
  other.S.add('study', { k: 'm', t: 'х', src: v.video, at: '2026-12-01' });
  other.T.auto({ video: { url: URL.replace('UFk', 'UFz').replace('IFUk', 'IFUz'), from: 10080, to: 10800 } });
  same(other.sent.length, 1, 'інший ролик, той самий час — читаємо');
  again.T.auto({ images: ['A', 'B'] });
  await again.answer();
  same(again.T.materials()[0].src.shots, 2, 'зі скрінів — теж');
});

scenario('Поняття за назвою: одне, одразу докладно', async function () {
  var w = world();
  w.go('#/study');
  D.type(w.page.querySelector('[data-sd-q]'), 'теорема Безу');
  w.screen.App.render();
  same(w.page.querySelector('[data-sd-q]').value, 'теорема Безу', 'перемалювали — написане на місці');
  w.T.ask('  ');
  w.T.ask('теорема Безу');
  same(JSON.stringify(w.sent), JSON.stringify([{ mode: 'study', title: 'теорема Безу' }]), 'порожнє не йде');
  same(w.page.querySelector('[data-sd-q]').value, '', 'поле вільне');
  await w.answer({ title: '', items: [{ t: 'Теорема Безу', what: 'Про остачу.', task: 'Знайди.', answer: '$5$' }] });
  ok(/Спробувати самостійно/.test(w.text()) && w.page.querySelector('details'), 'задача, а відповідь — за дотиком');
  same([w.T.materials()[0].t, w.page.querySelector('[data-act="sd-deep"]')].join(), 'теорема Безу,', 'докладніше вже нікуди');
});

scenario('«Докладніше» доповнює поняття, а не псує його', async function () {
  var w = world(), c;
  w.T.take({ text: 'х' }, { mat: 'нема' }, 'х', true);
  await w.answer();
  w.go('#/study/' + w.T.materials()[0].id);
  c = w.T.concepts(w.T.materials()[0].id)[0];
  w.act('sd-deep', c.id); await w.act('sd-deep', c.id);
  same([w.sent.length, w.sent[1].title].join(), '2,Універсальна підстановка', 'двічі натиснули — один запит');
  ok(/одну літеру/.test(w.sent[1].context) && /докладно…/.test(w.text()), 'з тим, що вже відомо');
  await w.answer(new Error('busy'));
  ok(/ліміт Gemini/.test(w.text()) && w.page.querySelector('[data-act="sd-deep"]'), 'не вийшло — сказано чому, можна ще раз');
  await w.act('sd-deep', c.id);
  await w.answer({ title: '', items: [{ t: 'Інша назва', role: 'інше', what: 'Докладно.', task: 'Розвʼяжи.' }] });
  c = w.S.get('study', c.id);
  same([c.t, c.role, c.what, c.formula, c.task, c.deep].join('|'), 'Універсальна підстановка|зводить до $t$|Докладно.|$\\sin x = \\frac{2t}{1+t^2}$|Розвʼяжи.|true', 'нове — поверх, чого немає в новому — лишилось');
});

scenario('Не вийшло — видно причину; ще раз або прибрати', async function () {
  var w = world();
  w.go('#/study');
  w.T.ask('х');
  await w.answer(new Error('unreachable'));
  ok(/Сервер не відповідає/.test(w.text()), 'причина');
  var id = w.page.querySelector('[data-act="sd-again"]').getAttribute('data-arg');
  await w.act('sd-again', id);
  await w.answer();
  same([w.sent.length, w.T.materials().length].join(), '2,1', 'удруге вийшло');
  w.go('#/study'); w.T.ask('у');
  await w.answer(new Error('empty'));
  await w.act('sd-drop', w.page.querySelector('[data-act="sd-drop"]').getAttribute('data-arg'));
  same(w.page.querySelectorAll('.sd-job').length, 0, 'прибрано');
  w.out = true;
  w.T.ask('z'); await w.act('sd-new');
  same([w.sent.length, w.shown.length].join(), '3,0', 'без входу не питаємо й вікна не показуємо');
});

scenario('«Матеріали»: ролик, PDF, нотатка', async function () {
  var w = world(), S = w.S, x = w.screen, pages = [];
  var link = S.add('materials', { title: 'Ролик', type: 'link', url: URL }), note = S.add('materials', { title: 'Нотатка', type: 'note', note: 'лема Безу' });
  var pdf = S.add('materials', { title: 'Книжка', type: 'file', files: [{ key: 'a', name: 'відповіді.docx' }, { key: 'b', name: 'алгебра.PDF' }] });
  var none = S.add('materials', { title: 'Сайт', type: 'link', url: 'https://example.com' });
  same([link, note, pdf, none].map(w.T.can).join(), 'true,true,true,false', 'де є що розбирати');
  var html = w.V.materials({});
  same((html.match(/data-act="sd-mat"/g) || []).length, 3, 'там і кнопка');
  await w.act('sd-mat', link.id);
  same(w.form().get('link'), URL, 'ролик — те саме вікно, посилання вже є');
  await w.act('sd-mat', note.id);
  same(w.sent[0].text, 'Нотатка\n\nлема Безу', 'нотатка — самим текстом');
  x.ImgStore.get = function (k) { return Promise.resolve({ key: k }); };
  x.SheetMaker.jpegOf = function (f) { return Promise.resolve('J' + f); };
  x.PdfPages = { open: function (b) { pages.push(b.key); return Promise.resolve({ numPages: 300 }); }, parseRange: function (t) { pages.push(t); return Array.from({ length: 20 }, function (_, i) { return i + 5; }); },
    pageImage: function (d, n) { return Promise.resolve({ file: n }); }, whyFailed: function (e) { return String(e); } };
  x.ImgStore.get = function () { return Promise.resolve(null); };
  x.F.fileMissing = function (key) { pages.lost = key; };
  await w.act('sd-mat', pdf.id);
  w.form().save();
  await settle();
  same([pages.lost, w.sent.length].join(), 'b,1', 'файлу немає на місці — питаємо, де він');
  x.ImgStore.get = function (k) { return Promise.resolve({ key: k }); };
  await w.act('sd-mat', pdf.id);
  var f = w.form();
  f.type('pages', '5-24');
  f.save();
  for (var i = 0; i < 40; i++) await settle();
  same(pages.join(), 'b,5-24', 'відкрито саме PDF і саме ці сторінки');
  same([w.sent[1].images.length, w.sent[1].images[0], w.sent[1].images[11]].join(), '12,J5,J16', 'дванадцять, за порядком');
  await w.answer(); await w.answer();
  w.go('#/study');
  ok(/Книжка, с\. 5–16/.test(w.text()), 'і видно, які саме');
});

scenario('Зрозуміло, видалити, чужа розмітка', async function () {
  var w = world(), m;
  w.says.title = '<img src=x>'; w.says.items[1] = { t: '<b>x</b>', what: '<script>1</script>', care: '<i>y</i>' };
  w.T.take({ text: 'х' }, { mat: 'нема' }, 'х'); await w.answer();
  m = w.T.materials()[0];
  w.go('#/study'); ok(!/<img|<b>x/.test(w.page.innerHTML), 'перелік — текстом');
  w.go('#/study/' + m.id); ok(!/<img|<b>x|<script|<i>y/.test(w.page.innerHTML), 'сторінка — теж');
  var c = w.T.concepts(m.id)[0];
  await w.act('sd-ok', c.id);
  same([w.S.get('study', c.id).ok, w.page.querySelectorAll('.sd-ok').length].join(), 'true,1', 'позначено');
  await w.act('sd-ok', c.id);
  same(w.S.get('study', c.id).ok, false, 'і знято');
  w.screen.C.confirm = function (t, s, yes) { yes(); };
  await w.act('sd-del', m.id);
  same([w.S.db().study.length, w.screen.location.hash].join(), '0,#/study', 'разом із поняттями');
});

cab.run();
