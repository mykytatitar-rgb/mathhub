/* Постійний розклад у формі учня: додати, поправити й прибрати час.

   Запуск:  node tools/slots-test.js

   Справжні store.js і forms.js (cabinet.js); у полях друкує й натискає
   minidom.js. Годинник кабінету — неділя, 13 грудня 2026, 15:00. */

'use strict';
var cab = require('./cabinet'), D = require('./minidom');
var same = cab.same, ok = cab.ok, scenario = cab.scenario;
var MON = 1, WED = 3, FRI = 5, SUN = 7;

/** Форма учня з таким розкладом: '1 05:00, 3 07:00'. */
function open(schedule) {
  var w = cab.world(), S = w.S;
  w.forms();
  w.said = [];
  w.screen.U.toast = function (t) { w.said.push(t); };
  var st = S.add('students', { name: 'Учень', grade: '9 клас', goal: 'НМТ', price: 500, duration: 60, currency: 'UAH',
    schedule: schedule.split(', ').filter(Boolean).map(function (x) { return { day: +x[0], time: x.slice(2) }; }) });
  S.fillStudentTemplate(st.id);
  w.F.student(st.id);
  var f = w.form();
  function slots() { return f.root.querySelectorAll('[data-slot]'); }
  return {
    w: w, f: f,
    add: function (day) { f.press('[data-add-slot="' + day + '"]'); },
    drop: function (n) { D.click(f.root.querySelectorAll('[data-drop-slot]')[n]); },
    time: function (n, t) { D.type(slots()[n], t); },
    /** Що на екрані: день і його часи. */
    seen: function () {
      return f.root.querySelectorAll('.wk-day').map(function (r) {
        return r.querySelector('b').textContent + ' ' + r.querySelectorAll('[data-slot]').map(function (e) { return e.value; }).join(' ');
      }).join(', ');
    },
    saved: function () { return S.get('students', st.id).schedule.map(function (s) { return s.day + ' ' + s.time; }).join(', '); },
    /** Уроки попереду: дні тижня й час, без повторів. */
    lessons: function () {
      var out = {};
      S.lessonsOf(st.id).forEach(function (l) { out[(new Date(l.date).getDay() || 7) + ' ' + l.date.slice(11, 16)] = 1; });
      return Object.keys(out).sort().join(', ');
    }
  };
}

scenario('Видно лише дні з уроками, кожен час — окремо', function () {
  var p = open('3 07:00, 1 07:00, 1 05:00');
  same(p.seen(), 'Пн 05:00 07:00, Ср 07:00', 'за днем і часом');
  same(p.f.root.querySelectorAll('[data-add-slot]').map(function (b) { return b.textContent.trim(); }).join(' '), 'Пн Вт Ср Чт Пт Сб Нд', 'додати можна в будь-який день');
  same(open('').seen(), '', 'без розкладу — лише кнопки днів');
});

scenario('Хрестик прибирає один час — і його уроки', function () {
  var p = open('1 05:00, 1 07:00, 3 05:00');
  p.drop(1);
  same(p.seen(), 'Пн 05:00, Ср 05:00', 'зник лише Пн 07:00');
  p.drop(1);
  same(p.seen(), 'Пн 05:00', 'останній у дні — зник і день');
  same(p.saved(), '1 05:00, 1 07:00, 3 05:00', 'до «Зберегти» нічого не змінилось');
  p.f.save();
  same([p.saved(), p.lessons()], ['1 05:00', '1 05:00'], 'збережено, зайві уроки прибрано');
});

scenario('Час правиться в полі', function () {
  var p = open('1 05:00, 1 07:00');
  p.time(0, '18:30');
  same(p.seen(), 'Пн 18:30 07:00', 'поля не стрибають, поки людина друкує');
  p.f.save();
  same([p.saved(), p.lessons()], ['1 07:00, 1 18:30', '1 07:00, 1 18:30'], 'збережено за порядком, уроки переїхали');
});

scenario('День додає урок — одразу з часом, як в інші дні', function () {
  var p = open('1 05:00, 1 07:00');
  p.add(WED);
  same(p.seen(), 'Пн 05:00 07:00, Ср 05:00', 'перший час понеділка');
  same(p.w.focused().getAttribute('data-slot'), '2', 'і поле готове до правки');
  p.add(WED);
  same(p.seen(), 'Пн 05:00 07:00, Ср 05:00 07:00', 'ще раз — другий');
  p.add(MON);
  same(p.seen(), 'Пн 05:00 07:00 08:00, Ср 05:00 07:00', 'усі часи вже є — за годину після останнього');
  same(p.w.focused().value, '08:00', 'правити — саме новий');
  p.f.save();
  same(p.saved(), '1 05:00, 1 07:00, 1 08:00, 3 05:00, 3 07:00', 'збережено');
  p = open('');
  p.add(SUN);
  same(p.seen(), 'Нд 16:00', 'перший урок учня');
  p = open('5 23:15');
  p.add(FRI);
  same(p.seen(), 'Пт 23:15 23:15', 'за північ не перескакує');
  p.f.save();
  same(p.saved(), '5 23:15', 'той самий час двічі — один урок');
});

scenario('Правка не губиться, коли додають чи прибирають інше', function () {
  var p = open('1 05:00, 3 07:00');
  p.time(0, '06:10');
  p.add(FRI);
  p.drop(1);
  same(p.seen(), 'Пн 06:10, Пт 06:10', 'виправлений час лишився');
  p = open('1 05:00, 1 07:00');
  p.time(0, '18:30');
  p.add(MON);
  same(p.seen(), 'Пн 07:00 18:30 19:30', 'новий — після найпізнішого, хай яке поле правили');
  p.time(0, '');
  p.add(WED);
  same(p.seen(), 'Пн  18:30 19:30, Ср 18:30', 'порожній час в інший день не переноситься');
});

scenario('Порожній час не зникає мовчки', function () {
  var p = open('1 05:00, 3 07:00');
  p.time(1, '');
  same(p.f.save(), false, 'вікно не закривається');
  ok(/Ср/.test(p.w.said.join()) && /хрестик/.test(p.w.said.join()), 'сказано, де й що зробити: ' + p.w.said.join());
  same([p.saved(), p.w.focused().getAttribute('data-slot')], ['1 05:00, 3 07:00', '1'], 'розклад цілий, курсор — у порожньому полі');
  p.drop(1);
  ok(p.f.save() !== false, 'прибрали — зберігається');
  same(p.saved(), '1 05:00', 'і саме так');
});

scenario('Вікно бачить змінений розклад як незбережене', function () {
  var p = open('1 05:00'), C = p.w.screen.C, was = JSON.stringify(C.readForm(p.f.root)), heard = 0;
  p.f.root.addEventListener('change', function () { heard++; });
  p.add(WED);
  ok(JSON.stringify(C.readForm(p.f.root)) !== was && heard === 1, 'додали');
  p.drop(1);
  ok(JSON.stringify(C.readForm(p.f.root)) === was && heard === 2, 'прибрали — знову як було');
});

cab.run();
