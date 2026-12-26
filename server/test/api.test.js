/* Сервер очима кабінету й сторінки учня: ті самі запити, що шле браузер.
   Запуск: node --test server/test/ */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodeSql } from './nodesql.js';
import { Db } from '../src/db.js';
import { handle } from '../src/app.js';

const API = 'https://api.test';

function server() {
  const s = nodeSql();
  const db = new Db(s.sql, s.tx);
  const hub = { db, secret: 'test-secret-0123456789', ownerId: () => db.value('select id from users order by created_at limit 1') };
  const call = async (method, path, body, opts = {}) => {
    const headers = Object.assign({ apikey: 'anon' }, opts.headers || {});
    if (opts.token) headers.authorization = 'Bearer ' + opts.token;
    let b = body;
    if (body !== undefined && !(body instanceof Uint8Array) && typeof body !== 'string') {
      b = JSON.stringify(body); headers['content-type'] = 'application/json';
    }
    const res = await handle(new Request(API + path, { method, headers, body: b }), hub);
    const text = res.status === 204 ? '' : await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) { json = text; }
    return { status: res.status, json, text, res };
  };
  return { db, hub, call };
}

async function tutor() {
  const s = server();
  const r = await s.call('POST', '/auth/v1/signup', { email: 'Tutor@Example.com', password: 'secret12' });
  assert.equal(r.status, 200);
  s.token = r.json.access_token;
  s.refresh = r.json.refresh_token;
  s.uid = r.json.user.id;
  return s;
}

test('перший акаунт створюється, другий — ні; вхід паролем і поновлення сесії', async () => {
  const s = await tutor();
  const again = await s.call('POST', '/auth/v1/signup', { email: 'x@y.z', password: 'secret12' });
  assert.equal(again.status, 403);

  const bad = await s.call('POST', '/auth/v1/token?grant_type=password', { email: 'tutor@example.com', password: 'nope' });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.error_description);

  const ok = await s.call('POST', '/auth/v1/token?grant_type=password', { email: 'tutor@example.com', password: 'secret12' });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.user.email, 'tutor@example.com');

  const r1 = await s.call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ok.json.refresh_token });
  assert.equal(r1.status, 200);
  const reused = await s.call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: ok.json.refresh_token });
  assert.equal(reused.status, 400, 'використаний ключ поновлення вдруге не діє');

  const me = await s.call('GET', '/auth/v1/user', undefined, { token: r1.json.access_token });
  assert.equal(me.json.id, s.uid);
});

test('чужий або зіпсований токен — 401, щоб кабінет поновив сесію', async () => {
  const s = await tutor();
  /* Підпис псуємо посередині: заміна двох останніх знаків на «xx» раз на ~1000
     запусків лишала підпис тим самим (останній знак несе біти доповнення). */
  const i = s.token.length - 10;
  const bad = s.token.slice(0, i) + (s.token[i] === 'A' ? 'B' : 'A') + s.token.slice(i + 1);
  const r = await s.call('GET', '/rest/v1/records?select=*', undefined, { token: bad });
  assert.equal(r.status, 401);
});

test('записи: збереження, читання сторінками з or=(…), видалення-позначка', async () => {
  const s = await tutor();
  const save = (id, name) => s.call('POST', '/rest/v1/rpc/save_record',
    { p_kind: 'students', p_id: id, p_data: { id, name }, p_device: 'Win' }, { token: s.token });
  assert.equal((await save('s1', 'Mila')).json, 1);
  assert.equal((await save('s1', 'Mila K')).json, 2);
  await save('s2', 'Sofia');

  const all = await s.call('GET', '/rest/v1/records?select=kind,id,data,rev,deleted,updated_at&order=updated_at.asc,kind.asc,id.asc&limit=1000',
    undefined, { token: s.token });
  assert.equal(all.status, 200);
  assert.deepEqual(all.json.map((r) => [r.id, r.data.name, r.rev, r.deleted]), [['s1', 'Mila K', 2, false], ['s2', 'Sofia', 1, false]]);

  const last = all.json[0];
  const q = (v) => '"' + v + '"';
  const or = encodeURIComponent('(updated_at.gt.' + q(last.updated_at) + ',and(updated_at.eq.' + q(last.updated_at) +
    ',kind.gt.' + q(last.kind) + '),and(updated_at.eq.' + q(last.updated_at) + ',kind.eq.' + q(last.kind) + ',id.gt.' + q(last.id) + '))');
  const next = await s.call('GET', '/rest/v1/records?select=id&order=updated_at.asc,kind.asc,id.asc&limit=1000&or=' + or,
    undefined, { token: s.token });
  assert.deepEqual(next.json.map((r) => r.id), ['s2']);

  const del = await s.call('POST', '/rest/v1/rpc/delete_record', { p_kind: 'students', p_id: 's2' }, { token: s.token });
  assert.equal(del.json, 2);
  const gone = await s.call('GET', '/rest/v1/records?select=id&deleted=eq.true', undefined, { token: s.token });
  assert.deepEqual(gone.json.map((r) => r.id), ['s2']);

  const anon = await s.call('GET', '/rest/v1/records?select=id');
  assert.equal(anon.status, 401, 'без входу таблиць не видно');
});

function board(extra) {
  return Object.assign({
    id: 'L1', lessonId: 'L1',
    slides: [
      { id: 'a', title: '1', items: [{ id: 'p1', t: 'p', d: 'M0 0' }, { id: 'p2', t: 'p', d: 'M1 1' }] },
      { id: 'h', title: 'секрет', hidden: 1, items: [{ id: 'p3', t: 'p', d: 'M2 2' }] }
    ]
  }, extra || {});
}

async function published() {
  const s = await tutor();
  const saved = await s.call('POST', '/rest/v1/rpc/save_board',
    { p_board: 'L1', p_rev: 0, p_data: board(), p_device: 'Win' }, { token: s.token });
  assert.equal(saved.json, 1);
  const share = await s.call('POST', '/rest/v1/shares?on_conflict=token',
    { token: 'tok1', lesson_id: 'L1', title: 'Урок', can_write: true, data: '{"lesson":"L1"}' },
    { token: s.token, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  assert.equal(share.status, 201);
  return s;
}

test('знімок дошки: rev, захист від втрати обʼєктів, читання власником', async () => {
  const s = await published();
  const stale = await s.call('POST', '/rest/v1/rpc/save_board', { p_board: 'L1', p_rev: 0, p_data: board() }, { token: s.token });
  assert.equal(stale.json, -1, 'старий rev — відмова');
  const fewer = board(); fewer.slides[0].items.pop();
  const lost = await s.call('POST', '/rest/v1/rpc/save_board', { p_board: 'L1', p_rev: 1, p_data: fewer }, { token: s.token });
  assert.equal(lost.json, -2, 'менше обʼєктів без force — відмова');
  const forced = await s.call('POST', '/rest/v1/rpc/save_board', { p_board: 'L1', p_rev: 1, p_data: fewer, p_force: true }, { token: s.token });
  assert.equal(forced.json, 2);

  const rows = await s.call('GET', '/rest/v1/boards?select=rev,data,updated_at&board_id=eq.L1', undefined, { token: s.token });
  assert.equal(rows.json[0].rev, 2);
  assert.equal(rows.json[0].data.slides[0].items.length, 1);
});

test('учень: бачить дошку без прихованих слайдів, урок і журнал лише видимого', async () => {
  const s = await published();
  const sb = await s.call('POST', '/rest/v1/rpc/share_board', { p_token: 'tok1' });
  assert.equal(sb.status, 200);
  assert.deepEqual(sb.json[0].data.slides.map((x) => x.id), ['a']);
  assert.equal(sb.json[0].can_write, true);
  assert.equal(sb.json[0].owner_id, s.uid);

  const read = await s.call('POST', '/rest/v1/rpc/share_read', { p_token: 'tok1' });
  assert.equal(read.json[0].data, '{"lesson":"L1"}');
  assert.equal(read.json[0].rev, 0);

  await s.call('POST', '/rest/v1/rpc/append_board_ops', { p_board: 'L1', p_ops: [
    { t: 'i+', s: 'a', it: { id: 'p9', t: 'p' } },
    { t: 'i+', s: 'h', it: { id: 'p8', t: 'p' } },
    { t: 's+', sl: { id: 'n', hidden: 1 } }
  ] }, { token: s.token });
  const ops = await s.call('POST', '/rest/v1/rpc/share_ops_read', { p_token: 'tok1', p_after: 0 });
  assert.deepEqual(ops.json.map((o) => o.op.it ? o.op.it.id : o.op.t), ['p9'], 'приховане учневі не їде');

  const bad = await s.call('POST', '/rest/v1/rpc/share_read', { p_token: 'nope' });
  assert.deepEqual(bad.json, []);
  const bad2 = await s.call('POST', '/rest/v1/rpc/share_board', { p_token: 'nope' });
  assert.equal(bad2.status, 400);
});

test('учень пише лише своє і не на прихованому', async () => {
  const s = await published();
  const w = (ops) => s.call('POST', '/rest/v1/rpc/share_ops_write', { p_token: 'tok1', p_ops: ops });
  const mine = await w([{ t: 'i+', s: 'a', it: { id: 'st1', by: 'student', t: 'p' } }]);
  assert.equal(mine.status, 200);
  assert.ok(mine.json > 0);
  assert.equal((await w([{ t: 'i~', s: 'a', it: { id: 'st1', by: 'student', t: 'p', c: 'red' } }])).status, 200);
  assert.equal((await w([{ t: 'i~', s: 'a', it: { id: 'p1', by: 'student' } }])).status, 400, 'обʼєкт репетитора');
  assert.equal((await w([{ t: 'i-', s: 'a', ids: ['p1'] }])).status, 400, 'стерти чуже');
  assert.equal((await w([{ t: 'i-', s: 'a', ids: ['st1'] }])).status, 200, 'стерти своє');
  assert.equal((await w([{ t: 'i+', s: 'h', it: { id: 'st2', by: 'student' } }])).status, 400, 'прихований слайд');
  assert.equal((await w([{ t: 's+', sl: { id: 'x' } }])).status, 400, 'учень не додає слайди');

  await s.call('PATCH', '/rest/v1/shares?token=eq.tok1', { can_write: false }, { token: s.token });
  assert.equal((await w([{ t: 'i+', s: 'a', it: { id: 'st3', by: 'student' } }])).status, 400, 'лише перегляд');
});

/* 22.12: гумка стирає частину штриха. Стерла репетиторова середину учнівського —
   друга половина приходить новим обʼєктом від репетитора, але писав її учень. */
test('частина учнівського штриха після гумки репетитора — і далі учнева', async () => {
  const s = await published();
  const student = (ops) => s.call('POST', '/rest/v1/rpc/share_ops_write', { p_token: 'tok1', p_ops: ops });
  const tutorOps = (ops) => s.call('POST', '/rest/v1/rpc/append_board_ops', { p_board: 'L1', p_ops: ops }, { token: s.token });
  await student([{ t: 'i+', s: 'a', it: { id: 'st1', by: 'student', t: 'p', d: [0, 0, 9, 0] } }]);
  assert.equal((await tutorOps([{ t: 'i~', s: 'a', it: { id: 'st1', by: 'student', t: 'p', d: [0, 0, 3, 0] } },
    { t: 'i+', s: 'a', it: { id: 'part2', by: 'student', t: 'p', d: [6, 0, 9, 0] } },
    { t: 'i+', s: 'a', it: { id: 'mine', t: 'p', d: [1, 1, 2, 2] } }])).status, 200);
  assert.equal((await student([{ t: 'i~', s: 'a', it: { id: 'part2', by: 'student', t: 'p', d: [7, 0, 9, 0] } }])).status, 200, 'змінити другу половину');
  assert.equal((await student([{ t: 'i~', s: 'a', it: { id: 'st1', by: 'student', t: 'p', ok: 0 } }])).status, 200, 'змінити своє після репетитора (питання з відповіддю — відкрити знову)');
  assert.equal((await student([{ t: 'i-', s: 'a', ids: ['part2', 'st1'] }])).status, 200, 'стерти обидві');
  assert.equal((await student([{ t: 'i-', s: 'a', ids: ['mine'] }])).status, 400, 'репетиторове — ні');
  assert.equal((await student([{ t: 'i~', s: 'a', it: { id: 'mine', by: 'student', t: 'p' } }])).status, 400, 'і не перезаписати');
  // репетитор стер учнівське й повернув «кроком назад» — воно лишається учневим
  await student([{ t: 'i+', s: 'a', it: { id: 'st5', by: 'student', t: 'p' } }]);
  await tutorOps([{ t: 'i-', s: 'a', ids: ['st5'] }, { t: 'i+', s: 'a', it: { id: 'st5', by: 'student', t: 'p' } }]);
  assert.equal((await student([{ t: 'i~', s: 'a', it: { id: 'st5', by: 'student', t: 'p', c: 'red' } }])).status, 200, 'повернуте репетитором');
});

test('зміна сторінки учня піднімає rev; видалення посилання закриває доступ', async () => {
  const s = await published();
  await s.call('POST', '/rest/v1/shares?on_conflict=token', { token: 'tok1', lesson_id: 'L1', data: '{"v":2}' },
    { token: s.token, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  assert.equal((await s.call('POST', '/rest/v1/rpc/share_rev', { p_token: 'tok1' })).json, 1);
  await s.call('DELETE', '/rest/v1/shares?token=eq.tok1', undefined, { token: s.token });
  assert.equal((await s.call('POST', '/rest/v1/rpc/share_rev', { p_token: 'tok1' })).json, null);
});

test('файли: свій кошик, публічні сторінки, фото учня, список і HEAD', async () => {
  const s = await tutor();
  const bytes = new Uint8Array(2500000).map((_, i) => i % 251);
  const path = '/storage/v1/object/boards/' + s.uid + '/img_1';
  const up = await s.call('POST', path, bytes, { token: s.token, headers: { 'content-type': 'image/png', 'x-upsert': 'true' } });
  assert.equal(up.status, 200);
  const dup = await s.call('POST', path, bytes, { token: s.token, headers: { 'content-type': 'image/png' } });
  assert.equal(dup.status, 409);

  const res = await handle(new Request(API + path, { headers: { authorization: 'Bearer ' + s.token } }), s.hub);
  const back = new Uint8Array(await res.arrayBuffer());
  assert.equal(back.length, bytes.length);
  assert.equal(back[2499999], bytes[2499999], 'великий файл збирається зі шматків без втрат');

  assert.equal((await s.call('GET', path)).status, 403, 'без входу — ні');
  assert.equal((await s.call('GET', '/storage/v1/object/public/boards/' + s.uid + '/img_1')).status, 400, 'boards не публічний');

  const list = await s.call('POST', '/storage/v1/object/list/boards', { prefix: s.uid + '/', limit: 100, offset: 0 }, { token: s.token });
  assert.deepEqual(list.json.map((r) => [r.name, r.metadata.size]), [['img_1', 2500000]]);

  await s.call('POST', '/rest/v1/shares', { token: 'tok2', lesson_id: 'L2' }, { token: s.token });
  const photo = await s.call('POST', '/storage/v1/object/uploads/tok2/img_x', new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
  assert.equal(photo.status, 200, 'учень із чинним посиланням кладе фото');
  const stranger = await s.call('POST', '/storage/v1/object/uploads/nope/img_y', new Uint8Array([1]), {});
  assert.equal(stranger.status, 403);
  const pub = await s.call('GET', '/storage/v1/object/public/uploads/tok2/img_x');
  assert.equal(pub.status, 200);

  const sign = await s.call('POST', '/storage/v1/object/sign/boards/' + s.uid + '/img_1', { expiresIn: 60 }, { token: s.token });
  const signed = await s.call('GET', '/storage/v1' + sign.json.signedURL);
  assert.equal(signed.status, 200);
});

test('портал учня: код, лічильник спроб, блокування', async () => {
  const s = await tutor();
  await s.call('POST', '/rest/v1/portals?on_conflict=token', { token: 'p1', student_id: 's1', pin: '1234', data: '{"x":1}' },
    { token: s.token, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  const gate = await s.call('POST', '/rest/v1/rpc/portal_gate', { p_token: 'p1' });
  assert.deepEqual(gate.json, [{ needs_pin: true, locked: false }]);
  assert.deepEqual((await s.call('POST', '/rest/v1/rpc/portal_read', { p_token: 'p1', p_pin: '0000' })).json, []);
  const ok = await s.call('POST', '/rest/v1/rpc/portal_read', { p_token: 'p1', p_pin: '1234' });
  assert.equal(ok.json[0].data, '{"x":1}');
  for (let i = 0; i < 10; i++) await s.call('POST', '/rest/v1/rpc/portal_read', { p_token: 'p1', p_pin: 'bad' });
  assert.deepEqual((await s.call('POST', '/rest/v1/rpc/portal_gate', { p_token: 'p1' })).json, [{ needs_pin: true, locked: true }]);
});

test('відвідування: учень за посиланням і репетитор під входом', async () => {
  const s = await published();
  assert.equal((await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'v1', p_token: 'tok1', p_device: 'phone' })).status, 204);
  assert.equal((await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'v2', p_lesson: 'L1' }, { token: s.token })).status, 204);
  assert.equal((await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'v3', p_lesson: 'L1' })).status, 400);
  const rows = await s.call('GET', '/rest/v1/board_visits?select=lesson_id,who&order=started_at.asc', undefined, { token: s.token });
  assert.deepEqual(rows.json.map((r) => r.who).sort(), ['student', 'tutor']);
});

/* 26.12: «хочу мати змогу бачити усюди, де був учень на дошці». Позначка «ще тут» несе шлях від
   попередньої позначки: [слайд, вигляд, скільки секунд тому почав дивитись, скільки тому кінчив]. */
test('відвідування: увесь шлях учня по дошці, а не лише останній вигляд', async () => {
  const s = await published();
  const at = (sec) => s.db.run('update board_visits set started_at = ? where id = ?', new Date(Date.now() - sec * 1000).toISOString(), 'p1');
  const beat = (path) => s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'p1', p_token: 'tok1', p_path: path });
  const trail = async () => (await s.call('GET', '/rest/v1/board_visits?select=id,trail&id=eq.p1', undefined, { token: s.token })).json[0].trail;
  const A = [0, 0, 400, 700], B = [0, 600, 400, 1300], C = [500, 0, 900, 700];
  assert.equal((await beat([['s1', A, 0, 0]])).status, 204);
  at(60);
  const minute = [['s1', A, 60, 40], ['s1', B, 38, 10], ['s2', C, 8, 0]];
  await beat(minute);
  const want = [{ s: 's1', a: 0, b: 20, v: A }, { s: 's1', a: 22, b: 50, v: B }, { s: 's2', a: 52, b: 60, v: C }];
  assert.deepEqual(await trail(), want, 'три місця, кожне зі своїм часом');
  await beat(minute);
  assert.deepEqual(await trail(), want, 'та сама позначка ще раз (відповідь загубилась у мережі) — нічого не подвоює');
  at(100);
  await beat([['s2', C, 40, 5], ['s1', A, 3, 0]]);
  assert.deepEqual((await trail()).slice(2), [{ s: 's2', a: 52, b: 95, v: C }, { s: 's1', a: 97, b: 100, v: A }], 'дивиться туди ж — та сама зупинка довшає; повернувся — нова');
  at(200);
  for (const bad of [[null, 5, ['s1'], ['<b>', A, 1, 0], ['s1', A, 'x', 0], ['s1', A, 0, 5], ['s1', A, 1e9, 0]], 's1', {}, []]) assert.equal((await beat(bad)).status, 204);
  assert.equal((await trail()).length, 4, 'сміття в шляху — не пишемо');
  at(10000);
  await beat(Array.from({ length: 500 }, (x, i) => ['s1', [i, 0, i + 9, 9], 1000 - 2 * i, 999 - 2 * i]));
  assert.ok((await trail()).length <= 124, 'одна позначка не роздуває слід: ' + (await trail()).length);
});

/* 16.12: «хочу мати змогу бачити, де саме учень був на дошці». Сторінка, відкрита ще до 26.12, шле
   лише місце на цю мить: слайд і видиму частину. */
test('відвідування: де був учень — слайд і видима частина', async () => {
  const s = await published();
  const beat = (place) => s.call('POST', '/rest/v1/rpc/visit_beat', Object.assign({ p_visit: 'v1', p_token: 'tok1', p_device: 'phone' }, place));
  assert.equal((await beat({ p_slide: 's1', p_view: [0, 0, 400, 700.4] })).status, 204);
  await beat({ p_slide: 's1', p_view: [100, 50, 500, 750] });     // той самий слайд, посунув
  await beat({ p_slide: 's1', p_view: null });                    // вигляду немає — лишається попередній
  await beat({ p_slide: 's2', p_view: ['x', 1, 2] });             // інший слайд, вигляд зіпсований — лише слайд
  await beat({});                                                   // старий рушій сторінки: без місця
  await beat({ p_slide: '<img src=x>', p_view: [0, 0, 1, 1] });    // сміття — не пишемо
  await beat({ p_slide: 's2', p_view: [0, 0, 5e7, 100] });         // за межами будь-якої дошки — лише слайд
  await beat({ p_slide: 's2', p_view: [0, 0, 0.2, 0.2] });         // порожня рамка — лише слайд
  // зайшов на хвилину: одна позначка — і та вже з місцем
  await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'v2', p_token: 'tok1', p_device: 'phone', p_slide: 's9', p_view: [1, 2, 3, 4] });
  const rows = await s.call('GET', '/rest/v1/board_visits?select=id,trail', undefined, { token: s.token });
  const trail = rows.json.find((r) => r.id === 'v1').trail;
  assert.deepEqual(rows.json.find((r) => r.id === 'v2').trail.map((p) => [p.s, p.v]), [['s9', [1, 2, 3, 4]]]);
  // так питає кабінет (select=*: і старий сервер без сліду віддає заходи) — слід і тут масивом
  const all = await s.call('GET', '/rest/v1/board_visits?select=*&lesson_id=eq.L1&who=eq.student&order=started_at.desc&limit=50', undefined, { token: s.token });
  assert.deepEqual(all.json.find((r) => r.id === 'v2').trail, [{ s: 's9', a: 0, b: 0, v: [1, 2, 3, 4] }]);
  assert.deepEqual(trail.map((p) => [p.s, p.v]), [['s1', [0, 0, 400, 700]], ['s1', [100, 50, 500, 750]], ['s2', null]]);
  assert.ok(trail.every((p) => Number.isInteger(p.a) && p.b >= p.a), 'коли — секунди від входу');

  // гортав слайди туди-сюди три години: слід не росте без краю, лишаються свіжі
  for (let i = 0; i < 405; i++) await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'v3', p_token: 'tok1', p_slide: 'k' + i });
  const long = (await s.call('GET', '/rest/v1/board_visits?select=id,trail&id=eq.v3', undefined, { token: s.token })).json[0].trail;
  assert.deepEqual([long.length, long[0].s, long[399].s], [400, 'k5', 'k404']);
});

/* Межі сліду (17.12, після мутаційної перевірки): дивні слайди й вигляди не
   пишемо, зіпсований слід у базі не ламає позначку, «коли» — справжні секунди
   від входу, пристрій і урок репетитора — у своїх межах. */
test('відвідування: межі сліду — сміття не пишемо, зіпсований слід починається знову', async () => {
  const s = await published();
  const beat = (id, place) => s.call('POST', '/rest/v1/rpc/visit_beat', Object.assign({ p_visit: id, p_token: 'tok1' }, place));
  const trail = async (id) => (await s.call('GET', '/rest/v1/board_visits?select=id,trail&id=eq.' + id, undefined, { token: s.token })).json[0].trail;
  const codes = [];

  // слайд — лише букви, цифри, _ і -, до 64 знаків
  codes.push((await beat('j1', { p_slide: 'ok' })).status);
  for (const bad of ['sl-1;drop', '<b>sl-1', 'x'.repeat(65), 5, ['s1'], '__proto__', 'constructor', 'toString']) codes.push((await beat('j1', { p_slide: bad, p_view: [0, 0, 800, 600] })).status);
  codes.push((await beat('j1', { p_slide: 'y'.repeat(64) })).status);
  assert.deepEqual((await trail('j1')).map((p) => p.s), ['ok', 'y'.repeat(64)]);

  // вигляд — чотири числа, ширина й висота більші за нуль, кожне менше за 1e7 за модулем
  const views = [['0', '0', '10', '10'], [5, 5, 5, 10], [5, 5, 10, 5], [0, 0, 1e7, 10], [0, 0, 10, 10, 10], '0,0,10,10'];
  for (const [i, v] of views.entries()) codes.push((await beat('w' + i, { p_slide: 's1', p_view: v })).status);
  for (const [i, v] of views.entries()) assert.deepEqual((await trail('w' + i)).map((p) => p.v), [null], JSON.stringify(v));
  codes.push((await beat('w9', { p_slide: 's1', p_view: [-9999999, 0, 9999999, 1] })).status);
  assert.deepEqual((await trail('w9'))[0].v, [-9999999, 0, 9999999, 1], 'найбільша дошка — ще вигляд');
  assert.ok(codes.every((c) => c === 204), 'жодна дивна позначка не ламає запис: ' + codes.join(','));

  // «коли» — секунди від входу; позначка без вигляду на тому ж слайді лише посуває кінець
  await beat('t1', { p_slide: 's1', p_view: [0, 0, 10, 10] });
  s.db.run('update board_visits set started_at = ?, last_at = ? where id = ?',
    new Date(Date.now() - 120000).toISOString(), new Date(Date.now() - 60000).toISOString(), 't1');   // остання позначка — хвилину тому
  assert.equal((await beat('t1', { p_slide: 's1' })).status, 204);
  const [stop] = await trail('t1');
  assert.ok(stop.a === 0 && stop.b >= 119 && stop.b <= 121, 'кінець — дві хвилини від входу: ' + JSON.stringify(stop));
  assert.deepEqual(stop.v, [0, 0, 10, 10], 'вигляд лишився той, що був');

  // зіпсований слід у базі — позначка йде, і слід починається з неї
  for (const junk of ['oops', '{}']) {
    s.db.run('update board_visits set trail = ? where id = ?', junk, 't1');
    assert.equal((await beat('t1', { p_slide: 's2' })).status, 204, junk);
    assert.deepEqual((await trail('t1')).map((p) => p.s), ['s2'], junk);
  }

  // пристрій — до 40 знаків, немає — порожньо
  await beat('d1', { p_device: 'Ж'.repeat(50) });
  await beat('d2', {});
  const devs = await s.call('GET', '/rest/v1/board_visits?select=id,device&id=in.(d1,d2)&order=id.asc', undefined, { token: s.token });
  assert.deepEqual(devs.json.map((r) => r.device), ['Ж'.repeat(40), '']);

  // чужий захід (репетитора) учень не продовжує й слід у нього не пише
  await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'tv1', p_lesson: 'L1' }, { token: s.token });
  await beat('tv1', { p_slide: 's1', p_view: [0, 0, 10, 10] });
  const tv = (await s.call('GET', '/rest/v1/board_visits?select=who,trail&id=eq.tv1', undefined, { token: s.token })).json[0];
  assert.deepEqual([tv.who, tv.trail], ['tutor', []]);
  // захід, що мовчав понад 12 годин, не продовжується
  await beat('old1', { p_slide: 's1' });
  s.db.run('update board_visits set last_at = ? where id = ?', new Date(Date.now() - 13 * 3600 * 1000).toISOString(), 'old1');
  await beat('old1', { p_slide: 's2' });
  assert.deepEqual((await trail('old1')).map((p) => p.s), ['s1']);

  // репетитор: урок до 80 знаків; без входу — відмова з поясненням
  const mine = (lesson) => s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'r' + lesson.length, p_lesson: lesson }, { token: s.token });
  assert.equal((await mine('L'.repeat(80))).status, 204);
  assert.equal((await mine('L'.repeat(81))).status, 400);
  const anon = await s.call('POST', '/rest/v1/rpc/visit_beat', { p_visit: 'r0', p_lesson: 'L1' });
  assert.deepEqual([anon.status, anon.json && anon.json.message], [400, 'Немає входу']);
});

test('стара база без сліду заходів: стовпець додається сам, давні заходи — з порожнім слідом', () => {
  const s = nodeSql();
  s.sql.exec('create table board_visits (id text primary key, lesson_id text not null, who text not null, ' +
    "device text not null default '', started_at text not null, last_at text not null)");
  s.sql.exec("insert into board_visits values ('v0', 'L1', 'student', 'phone', '2026-12-01T10:00:00.000Z', '2026-12-01T10:05:00.000Z')");
  const db = new Db(s.sql, s.tx);
  assert.equal(db.value("select trail from board_visits where id = 'v0'"), '[]');
  assert.doesNotThrow(() => new Db(s.sql, s.tx), 'другий запуск — без помилки');
});

test('кабінет шле owner/user_id (як для Supabase) — сервер їх пропускає', async () => {
  const s = await tutor();
  const r = await s.call('POST', '/rest/v1/shares?on_conflict=token',
    { token: 'tk9', owner: s.uid, lesson_id: 'L9', title: '', data: '{}', revoked: false, can_write: true },
    { token: s.token, headers: { prefer: 'resolution=merge-duplicates,return=minimal' } });
  assert.equal(r.status, 201);
  const m = await s.call('POST', '/rest/v1/manim_jobs', { user_id: s.uid, code: 'x', quality: 'm' },
    { token: s.token, headers: { prefer: 'return=representation' } });
  assert.equal(m.status, 201);
  assert.equal(m.json[0].status, 'queued');
});

test('самоперевірка кабінету: усі таблиці відповідають, фільтр owner не заважає', async () => {
  const s = await tutor();
  for (const t of ['records', 'boards', 'board_ops', 'shares', 'share_contributions', 'portals', 'snapshots', 'state']) {
    const r = await s.call('GET', '/rest/v1/' + t + '?select=*&limit=1', undefined, { token: s.token });
    assert.equal(r.status, 200, t);
  }
  const p = await s.call('GET', '/rest/v1/portals?student_id=eq.s1&owner=eq.' + s.uid + '&select=token,pin,revoked,rev,updated_at',
    undefined, { token: s.token });
  assert.equal(p.status, 200);
});

test('журнал: вибірка лише видалень за полем дії (op->>t), як шле кабінет при першому читанні дошки', async () => {
  const s = await tutor();
  await s.call('POST', '/rest/v1/rpc/append_board_ops', { p_board: 'L5', p_ops: [
    { t: 'i+', s: 'a', it: { id: 'x1', t: 'p' } },
    { t: 'i-', s: 'a', ids: ['x1'] },
    { t: 's-', s: 'b' }
  ] }, { token: s.token });
  const r = await s.call('GET', '/rest/v1/board_ops?select=id,op&board=eq.L5&id=gt.0' +
    '&op->>t=in.(%22i-%22,%22s-%22)&order=id.asc&limit=1000', undefined, { token: s.token });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.map((x) => x.op.t), ['i-', 's-']);
  const bad = await s.call('GET', '/rest/v1/board_ops?select=id&op->>t%27)--=eq.x', undefined, { token: s.token });
  assert.equal(bad.status, 400, 'дивна назва поля — відмова, а не SQL');
});

/* Адреса, якою відкрита дошка питає «що нового» (assets/js/boardops.js, fetchOps). */
const newer = (board, after) => '/rest/v1/board_ops?select=id,op,author,at&board=eq.' + board +
  '&id=gt.' + after + '&order=id.asc&limit=1000';

test('журнал дошки: хто бачив дію N, бачив і всі до неї — навіть коли пишуть і репетитор, і учень', async () => {
  const s = await published();
  const got = [];
  const read = async () => {
    const r = await s.call('GET', newer('L1', got[got.length - 1] || 0), undefined, { token: s.token });
    r.json.forEach((o) => got.push(o.id));
  };
  const jobs = [];
  for (let i = 0; i < 12; i++) {
    jobs.push(s.call('POST', '/rest/v1/rpc/append_board_ops',
      { p_board: 'L1', p_ops: [{ t: 'i+', s: 'a', it: { id: 't' + i } }, { t: 'i+', s: 'a', it: { id: 'u' + i } }] }, { token: s.token }));
    jobs.push(s.call('POST', '/rest/v1/rpc/share_ops_write',
      { p_token: 'tok1', p_ops: [{ t: 'i+', s: 'a', it: { id: 's' + i, by: 'student' } }] }));
    if (i % 3 === 0) await read();
  }
  await Promise.all(jobs);
  await read();
  const all = await s.call('GET', newer('L1', 0), undefined, { token: s.token });
  assert.equal(all.json.length, 36);
  assert.deepEqual(got, all.json.map((o) => o.id), 'читаючи лише новіше за останнє бачене, не пропустили нічого');
});

test('журнал дошки: «що нового» йде за індексом від номера, а не з початку журналу', async () => {
  const s = await published();
  const sql = s.db.sql, exec = sql.exec.bind(sql);
  let asked = null;
  sql.exec = (q, ...b) => { if (/from board_ops/.test(q)) asked = [q, b]; return exec(q, ...b); };
  await s.call('GET', newer('L1', 5), undefined, { token: s.token });
  const plan = exec('explain query plan ' + asked[0], ...asked[1]).toArray().map((r) => r.detail).join('; ');
  assert.match(plan, /SEARCH .*\(board=\? AND id>\?\)/, plan);
  assert.doesNotMatch(plan, /TEMP B-TREE/, plan);
});
