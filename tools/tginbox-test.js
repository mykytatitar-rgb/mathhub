// Telegram → дошка: що береться з повідомлень і як лягає.  node tools/tginbox-test.js
'use strict';
var fs = require('fs'), vm = require('vm'), path = require('path');
var SRC = fs.readFileSync(path.join(__dirname, '../assets/js/tginbox.js'), 'utf8');

var fails = 0, passes = 0;
function ok(c, m) { if (c) { passes++; console.log('  ✓ ' + m); } else { fails++; console.log('  ✗ ' + m); } }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

var win = {};
vm.runInNewContext(SRC, { window: win, Math: Math, Date: Date, JSON: JSON });
var T = win.TgInbox;

console.log('• Що береться з повідомлення');
var photo = T.parseUpdate({ update_id: 501, message: {
  message_id: 7, date: 1764150000, chat: { id: 11, type: 'private', first_name: 'Микита' },
  photo: [{ file_id: 'small', width: 90, height: 60 }, { file_id: 'big', width: 1280, height: 853 },
          { file_id: 'mid', width: 320, height: 213 }],
  caption: '#Софія Розв’яжіть рівняння'
} });
ok(photo && photo.id === 'tg501', 'запис названо за номером оновлення — двічі не ляже');
ok(photo.photo === 'big' && photo.pw === 1280 && photo.ph === 853, 'фото — найбільше з розмірів');
ok(photo.tag === 'Софія' && photo.text === 'Розв’яжіть рівняння', 'тег учня знято з підпису');
ok(photo.at === new Date(1764150000 * 1000).toISOString(), 'час повідомлення');

var post = T.parseUpdate({ update_id: 502, channel_post: {
  message_id: 3, date: 1764150100, chat: { id: -100, type: 'channel', title: 'Завдання' },
  text: 'Знайдіть 6 : 0,36\nі поясніть.'
} });
ok(post && !post.photo && post.text === 'Знайдіть 6 : 0,36\nі поясніть.', 'пост каналу — текст із переносами');
ok(post.from === 'Завдання', 'звідки — назва каналу');

var doc = T.parseUpdate({ update_id: 503, message: {
  message_id: 8, date: 1, chat: { id: 11 },
  document: { file_id: 'scan', mime_type: 'image/jpeg', file_name: 'a.jpg' }
} });
ok(doc && doc.photo === 'scan', 'картинка, надіслана файлом, — теж фото');

ok(T.parseUpdate({ update_id: 504, message: { message_id: 9, date: 1, chat: { id: 1 },
  document: { file_id: 'x', mime_type: 'application/zip' } } }) === null, 'архів — не завдання');
ok(T.parseUpdate({ update_id: 505, message: { message_id: 9, date: 1, chat: { id: 1 }, sticker: {} } }) === null,
  'стікер — не завдання');
ok(T.parseUpdate({ update_id: 506, edited_message: { message_id: 1, date: 1, chat: { id: 1 }, text: 'x' } }) === null,
  'виправлене повідомлення не дублює завдання');
ok(T.parseUpdate({ update_id: 507, message: { message_id: 2, date: 1, chat: { id: 1 }, text: '/start' } }) === null,
  'команда боту — не завдання');

console.log('• Від кого приймати');
ok(photo.kind === 'private' && post.kind === 'channel', 'особисте й канал розрізняються');
var mine = T.parseUpdate({ update_id: 510, message: { message_id: 1, date: 1,
  chat: { id: 77, type: 'private' }, from: { id: 77, first_name: 'Микита' }, text: 'задача' } });
var stranger = T.parseUpdate({ update_id: 511, message: { message_id: 1, date: 1,
  chat: { id: 99, type: 'private' }, from: { id: 99 }, text: 'реклама' } });
var group = T.parseUpdate({ update_id: 512, message: { message_id: 1, date: 1,
  chat: { id: -5, type: 'group' }, from: { id: 77 }, text: 'x' } });
ok(T.allowed(mine, 0), 'власника ще немає — перший, хто написав, ним стає');
ok(T.allowed(mine, 77) && !T.allowed(stranger, 77), 'далі — лише власник, чужі повідомлення не ляжуть');
ok(T.allowed(post, 77), 'канал приймається: бота туди додали адміністратором ви');
ok(!T.allowed(group, 77), 'групи — ні');

console.log('• Тег учня');
ok(same(T.tagOf('#Андрій_К задача 5'), { tag: 'Андрій_К', text: 'задача 5' }), 'підкреслення в тегу');
ok(same(T.tagOf('  #ольга\nТекст'), { tag: 'ольга', text: 'Текст' }), 'тег окремим рядком');
ok(same(T.tagOf('Задача #3'), { tag: '', text: 'Задача #3' }), 'решітка посеред тексту — не тег');
ok(same(T.tagOf(''), { tag: '', text: '' }), 'порожньо');

ok(T.matches('Софія', ['Софія Коваленко']), 'тег — ім’я учня');
ok(T.matches('софія', ['Софія Коваленко']), 'без різниці великих і малих');
ok(T.matches('СофіяКоваленко', ['Софія Коваленко']), 'ім’я й прізвище разом');
ok(T.matches('Коваленко', ['Софія Коваленко']), 'лише прізвище');
ok(T.matches('Соф', ['Софія Коваленко']), 'початок імені від трьох літер');
ok(!T.matches('Со', ['Софія Коваленко']), 'двох літер замало');
ok(!T.matches('Андрій', ['Софія Коваленко', 'Урок']), 'чужий учень');
ok(!T.matches('', ['Софія']), 'без тегу — нічий');

console.log('• Що показати першим і що позначити');
var items = [
  { id: 'a', at: '2026-11-26T10:00:00Z', tag: 'Андрій' },
  { id: 'b', at: '2026-11-26T10:01:00Z', tag: '' },
  { id: 'c', at: '2026-11-26T10:02:00Z', tag: 'Софія' },
  { id: 'd', at: '2026-11-26T10:03:00Z', tag: 'Софія', used: '2026-11-26T11:00:00Z' },
  { id: 'e', at: '2026-11-26T10:00:30Z', tag: 'Софія' }
];
var ord = T.order(items, ['Софія Коваленко']);
ok(same(ord.map(function (x) { return x.id; }), ['e', 'c', 'b', 'a', 'd']),
  'спершу свої (за порядком надсилання), далі без тегу, далі чужі, вставлені — в кінці');
ok(same(T.preselect(ord, ['Софія Коваленко']), ['e', 'c']), 'позначено свої невставлені');
ok(same(T.preselect(ord, ['Олег']), ['b']), 'своїх немає — позначено ті, що без тегу');
ok(same(T.preselect([{ id: 'z', tag: '', used: 'x' }], ['Олег']), []), 'вставлене вдруге саме не позначається');
ok(T.fresh(items) === 4, 'на кнопці — скільки ще не вставлено');

console.log('• Сітка: рівно, з відступами');
var g = T.grid([{ w: 1000, h: 500 }, { w: 500, h: 500 }, { w: 1000, h: 1000 }], { x: 0, y: 0 }, 600, 40);
ok(g.length === 3, 'по рамці на завдання');
ok(g.every(function (b) { return b.w === 600; }), 'однакова ширина');
ok(g[0].y === g[1].y && g[1].y === g[2].y, 'троє — одним рядком, верхи на одній лінії');
ok(g[1].x - (g[0].x + g[0].w) === 40 && g[2].x - (g[1].x + g[1].w) === 40, 'однакові проміжки');
ok(g[0].h === 300 && g[2].h === 600, 'пропорції збережено');
var cx = (g[0].x + g[2].x + g[2].w) / 2;
ok(Math.abs(cx) < 1e-9, 'сітка по центру точки вставки');

var g4 = T.grid([{ w: 1, h: 1 }, { w: 2, h: 1 }, { w: 1, h: 2 }, { w: 1, h: 1 }], { x: 0, y: 0 }, 100, 10);
ok(g4[0].y === g4[1].y && g4[2].y === g4[3].y && g4[2].x === g4[0].x, 'четверо — два на два');
ok(g4[2].y === g4[0].y + 100 + 10, 'новий рядок — під найвищим у попередньому, з тим самим проміжком');
var g7 = T.grid(new Array(7).fill({ w: 1, h: 1 }), { x: 0, y: 0 }, 100, 10);
ok(g7[3].y > g7[0].y && g7[2].y === g7[0].y && g7[6].x === g7[0].x, 'семеро — по три в рядку');
var g20 = T.grid(new Array(20).fill({ w: 1, h: 1 }), { x: 0, y: 0 }, 100, 10);
ok(g20[4].y > g20[3].y && g20[3].y === g20[0].y, 'багато — не ширше чотирьох');

console.log('• Текст картки — рядками');
function m(s) { return s.length * 10; }
ok(same(T.wrap('один два три', m, 85), ['один два', 'три']), 'переносить словами');
ok(same(T.wrap('а\n\nб', m, 100), ['а', '', 'б']), 'порожній рядок лишається');
ok(same(T.wrap('ааааааааааааа', m, 50), ['ааааа', 'ааааа', 'ааа']), 'задовге слово ріжеться');
ok(same(T.wrap('  x  ', m, 100), ['x']), 'пробіли по краях — геть');

/* 04.12: учень пише в особистий чат репетитора; бот підключено через
   Telegram Business і бачить ці чати (business_message). */
console.log('• Від учнів: Telegram Business');
function biz(id, m) {
  return T.parseUpdate({ update_id: id, business_message: Object.assign({ message_id: id, date: 1764150000,
    business_connection_id: 'bc1', chat: { id: 777, type: 'private', first_name: 'Роман', last_name: 'Коваль', username: 'Roma_K' },
    from: { id: 777, first_name: 'Роман', username: 'Roma_K' } }, m) });
}
var bp = biz(600, { photo: [{ file_id: 's', width: 90, height: 120 }, { file_id: 'b', width: 960, height: 1280 }], caption: 'ось дз' });
ok(bp && bp.kind === 'business' && bp.chat === 777 && bp.photo === 'b', 'фото від учня — у скриньку, найбільше');
ok(bp.from === 'Роман Коваль' && bp.user === 'roma_k', 'хто: імʼя й нік (нік без великих)');
ok(bp.text === '' && bp.note === 'ось дз', 'підпис учня — приміткою, на дошку картинка йде чиста');
ok(biz(601, { from: { id: 42, first_name: 'Микита' }, photo: [{ file_id: 'x', width: 1, height: 1 }] }) === null,
  'своє повідомлення учневі — не в скриньку');
var bf = biz(602, { document: { file_id: 'pdf1', file_name: 'Домашка 5.pdf', mime_type: 'application/pdf', file_size: 120000 } });
ok(bf && same(bf.file, { id: 'pdf1', name: 'Домашка 5.pdf', mime: 'application/pdf', size: 120000 }) && !bf.photo, 'файл — назва, тип, розмір');
var bv = biz(603, { video: { file_id: 'v1', mime_type: 'video/mp4', file_size: 5e6 } });
ok(bv && bv.file && bv.file.name === 'Відео.mp4', 'відео — файлом, з назвою, навіть якщо Telegram її не дав');
var bl = biz(604, { text: 'ось https://www.desmos.com/calculator/ab і ще тут',
  entities: [{ type: 'url', offset: 4, length: 36 }, { type: 'text_link', offset: 46, length: 3, url: 'https://geogebra.org/m/x' }] });
ok(bl && same(bl.links, ['https://www.desmos.com/calculator/ab', 'https://geogebra.org/m/x']), 'посилання — і голі, і сховані під словом');
ok(biz(605, { text: 'Добрий день! Можна перенести?' }) === null, 'просто текст учня — не в скриньку (це розмова, не матеріал)');
ok(biz(606, { voice: { file_id: 'vo' } }) === null && biz(607, { sticker: {} }) === null, 'голосове й стікер — ні');
ok(T.allowed(bp, 42), 'від учня приймається, хоч власник бота — ви');

console.log('• Хто з учнів це');
var studs = [{ id: 's1', name: 'Роман Коваль', telegram: '@roma_k' }, { id: 's2', name: 'Аня', telegram: 'https://t.me/anya_m' },
  { id: 's3', name: 'Ігор', tgId: 888 }];
ok(T.studentOf(bp, studs) === 's1', 'за ніком із картки учня (з @, без різниці великих)');
ok(T.studentOf({ chat: 5, user: 'anya_m' }, studs) === 's2', 'нік записано посиланням t.me — теж');
ok(T.studentOf({ chat: 888, user: '' }, studs) === 's3', 'без ніка — за запамʼятованим номером чату');
ok(T.studentOf({ chat: 1, user: 'x' }, studs) === null, 'незнайомий — нічий');

console.log('• Що чекає на вас');
var inbox = [bp, bf, bl, bv,
  { id: 'tg700', kind: 'business', chat: 999, from: 'Хтось', user: '', at: '2026-12-04T10:00:00Z', photo: 'q' },
  { id: 'tg701', kind: 'business', chat: 777, at: '2026-12-04T09:00:00Z', photo: 'old', used: 'x' },
  { id: 'tg702', kind: 'business', chat: 555, at: '2026-12-04T11:00:00Z', photo: 'z' },
  photo];
var gr = T.fromStudents(inbox, studs, [555]);
ok(gr.length === 2, 'по групі на чат; вставлене, чуже ігнороване й завдання з каналу — не тут');
ok(gr[0].chat === 999 && gr[0].student === null, 'найсвіжіше вгорі; незнайомий — без учня, його можна вказати');
var r = gr[1];
ok(r.student === 's1' && r.name === 'Роман Коваль', 'група учня');
ok(same(r.photos.map(function (x) { return x.id; }), ['tg600']) && same(r.files.map(function (x) { return x.id; }), ['tg602', 'tg603'])
  && same(r.links.map(function (x) { return x.id; }), ['tg604']), 'окремо фото, файли й посилання');
ok(T.waiting(inbox, [555]) === 5, 'скільки чекає: усе невставлене від учнів, окрім ігнорованих');
ok(same(T.tasks(inbox).map(function (x) { return x.id; }), ['tg501']), 'на дошку через «Telegram · N» — лише ваші завдання, не учнівське');


/* 04.12: мутаційне тестування (Stryker) показало, що це ніщо не перевіряло. */
console.log('• Прев’ю фото й картинки файлом');
ok(photo.th === 'mid', 'прев’ю для вибору — найменше, що ще не дрібне (від 240 px), а не найбільше');
ok(bp.th === undefined, 'якщо таке прев’ю — саме фото, окремо не тягнемо');
var b3 = biz(620, { photo: [{ file_id: 'b', width: 1280, height: 960 }, { file_id: 'tiny', width: 90, height: 60 }, { file_id: 'm', width: 320, height: 240 }] });
ok(b3.photo === 'b' && b3.th === 'm' && b3.pw === 1280 && b3.ph === 960, 'від учня так само: найбільше й прев’ю з розмірами');
var smallOnly = biz(621, { photo: [{ file_id: 'a', width: 90, height: 60 }, { file_id: 'c', width: 120, height: 80 }] });
ok(smallOnly.photo === 'c' && smallOnly.th === undefined, 'усі дрібні — прев’ю те саме фото');
var bdoc = biz(622, { document: { file_id: 'scanB', mime_type: 'image/png', file_name: 'дз.png', thumbnail: { file_id: 'tB' } } });
ok(bdoc && bdoc.photo === 'scanB' && bdoc.th === 'tB' && !bdoc.file, 'учень надіслав картинку файлом — на дошку, як фото');
var bsvg = biz(623, { document: { file_id: 'sv', mime_type: 'image/svg+xml', file_name: 'схема.svg' } });
ok(bsvg && !bsvg.photo && bsvg.file && bsvg.file.name === 'схема.svg', 'SVG від учня — файлом у матеріали, не фото');
var cdoc = T.parseUpdate({ update_id: 624, message: { message_id: 1, date: 1, chat: { id: 11 },
  document: { file_id: 'scan2', mime_type: 'image/jpeg', thumbnail: { file_id: 'th2' } }, caption: '#Аня №5' } });
ok(cdoc.photo === 'scan2' && cdoc.th === 'th2' && cdoc.tag === 'Аня' && cdoc.text === '№5', 'завдання картинкою-файлом — прев’ю й тег із підпису');
ok(bl.note === 'ось https://www.desmos.com/calculator/ab і ще тут', 'посилання від учня — текст повідомлення приміткою');
ok(biz(625, { text: 'дивись www.desmos.com', entities: [{ type: 'url', offset: 7, length: 14 }] }).links[0] === 'https://www.desmos.com',
  'адреса без https:// — дописуємо, щоб відкривалась');

console.log('• Групи «Від учнів»: порядок і підписи');
var mix = [
  { id: 'tg903', kind: 'business', chat: 1, from: '', at: '2026-12-04T12:00:00Z', photo: 'c' },
  { id: 'tg901', kind: 'business', chat: 1, from: '', at: '2026-12-04T08:00:00Z', photo: 'a' },
  { id: 'tg902', kind: 'business', chat: 1, from: '', at: '2026-12-04T10:00:00Z', photo: 'b' },
  { id: 'tg910', kind: 'business', chat: 2, from: 'Оля', user: 'olya', at: '2026-12-04T11:00:00Z', links: ['https://x.y'] }];
var g2 = T.fromStudents(mix, [], []);
ok(same(g2.map(function (g) { return g.chat; }), [1, 2]), 'вгорі той, хто написав найпізніше');
ok(same(g2[0].photos.map(function (x) { return x.id; }), ['tg901', 'tg902', 'tg903']) && g2[0].at === '2026-12-04T12:00:00Z',
  'у групі — як надсилали, час групи — останнього');
ok(g2[0].name === 'Без імені' && g2[0].user === '' && g2[1].name === 'Оля' && g2[1].user === 'olya', 'підпис: ім’я з Telegram, а немає — «Без імені»');

console.log('• «Не учень»');
var idb = { tutor: { tg: { token: 't', ignore: [5] } }, tginbox: [
  { id: 'tg1', kind: 'business', chat: 9, photo: 'x' }, { id: 'tg2', kind: 'business', chat: 3, photo: 'y' },
  { id: 'tg3', kind: 'private', chat: 9, photo: 'z' }] };
var iwin = { S: {
  db: function () { return idb; }, save: function () {},
  remove: function (k, id) { idb[k] = idb[k].filter(function (x) { return x.id !== id; }); } } };
vm.runInNewContext(SRC, { window: iwin, Math: Math, Date: Date, JSON: JSON });
iwin.TgInbox.ignore(9); iwin.TgInbox.ignore(9);
ok(same(iwin.TgInbox.ignored(), [5, 9]), 'чат більше не читаємо (двічі натиснули — один запис)');
ok(same(idb.tginbox.map(function (x) { return x.id; }), ['tg2', 'tg3']), 'уже взяте від нього стерто; інших учнів і ваші завдання не чіпає');
ok(idb.tutor.tg.token === 't', 'решта налаштувань бота лишилась');
console.log('\n' + (fails ? '✗ ' + fails + ' з ' + (fails + passes) : '✓ усі ' + passes));
process.exit(fails ? 1 : 0);
