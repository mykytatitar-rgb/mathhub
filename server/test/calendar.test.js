/* Розклад для Google Календаря: кабінет кладе, скрипт репетитора в Google забирає сам.
   30.12.2026: «знову не працює гугл календар» — утретє Google закрив кабінету двері до скрипта. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tutor } from './world.js';

const TOKEN = 'ab12'.repeat(9), PLAN = { from: '2026-12-23', to: '2027-03-24', events: [{ id: 'l1', title: 'Проба' }] };
const put = (s, body, opts) => s.call('POST', '/rest/v1/rpc/calendar_put', body, opts || { token: s.token });
const pull = (s, body) => s.call('POST', '/rest/v1/rpc/calendar_pull', body);
const state = async (s) => (await s.call('POST', '/rest/v1/rpc/calendar_state', {}, { token: s.token })).json;

test('кабінет кладе розклад, скрипт забирає — без входу, лише з кодом; те саме двічі не везе', async () => {
  const s = await tutor();
  assert.equal(await state(s), null, 'ще нічого не клали');
  assert.equal((await put(s, { p_token: TOKEN, p_sig: 'a1', p_data: PLAN })).status, 204);
  const first = await pull(s, { p_token: TOKEN, p_have: '', p_seen: { v: 4 } });
  assert.deepEqual([first.status, first.json], [200, { sig: 'a1', data: PLAN }]);
  assert.deepEqual((await pull(s, { p_token: TOKEN, p_have: 'a1', p_seen: { v: 4, sig: 'a1' } })).json, { sig: 'a1', data: null });
  await put(s, { p_token: TOKEN, p_sig: 'b2', p_data: Object.assign({}, PLAN, { events: [] }) });
  assert.deepEqual((await pull(s, { p_token: TOKEN, p_have: 'a1' })).json.data.events, [], 'змінили — везе нове');
});

test('кабінет бачить, коли Google заходив і що зробив', async () => {
  const s = await tutor();
  await put(s, { p_token: TOKEN, p_sig: 'a1', p_data: PLAN });
  let st = await state(s);
  assert.deepEqual([st.sig, st.seen_at, st.seen], ['a1', null, {}], 'ще не заходив');
  await pull(s, { p_token: TOKEN, p_have: 'a1', p_seen: { v: 4, sig: 'a1', n: 1, note: 'x'.repeat(999), at: 5, junk: { a: 1 } } });
  st = await state(s);
  assert.ok(Date.parse(st.now) - Date.parse(st.seen_at) < 5000);
  assert.deepEqual([st.seen.v, st.seen.sig, st.seen.n, st.seen.at, st.seen.note.length, st.seen.junk], [4, 'a1', 1, 5, 300, undefined]);
  for (const bad of [null, 'x', [1], { v: 'три', sig: 7, n: 1e999, note: {} }]) await pull(s, { p_token: TOKEN, p_seen: bad });
  assert.deepEqual((await state(s)).seen, {}, 'зіпсоване — повз');
  await put(s, { p_token: TOKEN, p_sig: 'c3', p_data: PLAN });
  assert.notEqual((await state(s)).seen_at, null, 'новий розклад — той самий скрипт');
  await put(s, { p_token: 'cd34'.repeat(9), p_sig: 'c3', p_data: PLAN });
  assert.equal((await state(s)).seen_at, null, 'новий код — чекаємо на новий скрипт');
});

test('без входу не покласти й не глянути; чужий код нічого не дає; вимкнули — код не діє', async () => {
  const s = await tutor();
  assert.equal((await put(s, { p_token: TOKEN, p_sig: 'a1', p_data: PLAN }, {})).status, 401);
  assert.equal((await s.call('POST', '/rest/v1/rpc/calendar_state', {})).status, 401);
  assert.equal((await pull(s, { p_token: '' })).status, 400, 'порожній код, коли розкладу ще немає');
  await put(s, { p_token: TOKEN, p_sig: 'a1', p_data: PLAN });
  for (const t of ['', null, undefined, 'cd34'.repeat(9), TOKEN + 'x']) assert.equal((await pull(s, { p_token: t })).status, 400);
  assert.equal((await state(s)).seen_at, null, 'чужий захід не рахується');
  for (const t of ['', 'short', 'пароль'.repeat(8)]) assert.equal((await put(s, { p_token: t, p_sig: 'a', p_data: PLAN })).status, 400);
  assert.equal((await put(s, { p_token: TOKEN, p_sig: 'a', p_data: { events: ['я'.repeat(900000)] } })).status, 400, 'завеликий');
  await put(s, { p_token: TOKEN, p_data: null });
  assert.equal(await state(s), null);
  assert.equal((await pull(s, { p_token: TOKEN })).status, 400);
});
