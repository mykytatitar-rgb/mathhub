/* Перевірка справжнього воркера (wrangler dev) — лише ЛОКАЛЬНО: створює акаунт.
   Запуск: npx wrangler dev --port 8787, тоді node test/smoke-local.mjs */

const API = process.argv[2] || 'http://127.0.0.1:8787';
if (!/127\.0\.0\.1|localhost/.test(API)) { console.error('Лише для локального сервера'); process.exit(2); }

let fails = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
async function call(method, path, body, token, headers) {
  const h = Object.assign({ apikey: 'x' }, headers || {});
  if (token) h.authorization = 'Bearer ' + token;
  let b = body;
  if (body !== undefined && !(body instanceof Uint8Array)) { b = JSON.stringify(body); h['content-type'] = 'application/json'; }
  const r = await fetch(API + path, { method, headers: h, body: b });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch (e) { j = t; }
  return { status: r.status, json: j };
}

const email = 'smoke' + Date.now() + '@local';
let s = await call('POST', '/auth/v1/signup', { email, password: 'secret12' });
if (s.status === 403) s = { json: null };
let tok = s.json && s.json.access_token;
ok(!!tok || s.status === undefined, 'вхід (акаунт створено або вже є)');
if (!tok) { console.log('Акаунт уже є з попереднього запуску — видаліть server/.wrangler/state'); process.exit(1); }
const uid = s.json.user.id;

ok((await call('POST', '/rest/v1/rpc/save_record', { p_kind: 'students', p_id: 's1', p_data: { name: 'Mila' } }, tok)).json === 1, 'запис учня');
const big = { id: 'L1', slides: [{ id: 'a', items: Array.from({ length: 30000 }, (_, i) => ({ id: 'p' + i, t: 'p', d: 'M' + 'x'.repeat(80) })) }] };
ok((await call('POST', '/rest/v1/rpc/save_board', { p_board: 'L1', p_rev: 0, p_data: big }, tok)).json === 1, 'знімок дошки ~3 МБ');
await call('POST', '/rest/v1/shares?on_conflict=token', { token: 'tk', lesson_id: 'L1', data: '{"a":1}' }, tok,
  { prefer: 'resolution=merge-duplicates,return=minimal' });
const sb = await call('POST', '/rest/v1/rpc/share_board', { p_token: 'tk' });
ok(sb.status === 200 && sb.json[0].data.slides[0].items.length === 30000, 'учень бачить дошку');

const bytes = new Uint8Array(3000000).map((_, i) => i % 7);
ok((await call('POST', '/storage/v1/object/boards/' + uid + '/img', bytes, tok, { 'content-type': 'image/png', 'x-upsert': 'true' })).status === 200, 'файл 3 МБ записано');
const back = await fetch(API + '/storage/v1/object/boards/' + uid + '/img', { headers: { authorization: 'Bearer ' + tok } });
ok((await back.arrayBuffer()).byteLength === 3000000, 'файл прочитано цілим');

const lx = await call('POST', '/functions/v1/board-latex', { image: 'AAAA' }, tok);
ok(lx.status === 503 && lx.json.error === 'no-key', 'TeX без ключа: зрозуміла відмова (' + lx.status + ')');

const ws = (u) => new Promise((res, rej) => { const w = new WebSocket(u); w.onopen = () => res(w); w.onerror = rej; });
const wsu = API.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=x&vsn=1.0.0';
const a = await ws(wsu), b = await ws(wsu);
const got = [];
b.onmessage = (m) => got.push(JSON.parse(m.data));
const topic = 'realtime:vektor-tk';
a.send(JSON.stringify({ topic, event: 'phx_join', payload: {}, ref: '1' }));
b.send(JSON.stringify({ topic, event: 'phx_join', payload: {}, ref: '1' }));
await new Promise((r) => setTimeout(r, 300));
a.send(JSON.stringify({ topic, event: 'broadcast', payload: { type: 'broadcast', event: 'cur', payload: { x: 5 } }, ref: '2' }));
await new Promise((r) => setTimeout(r, 500));
ok(got.some((m) => m.event === 'broadcast' && m.payload.payload.x === 5), 'живий канал: повідомлення дійшло');
a.close(); b.close();

console.log(fails ? fails + ' не пройдено' : 'усе гаразд');
process.exit(fails ? 1 : 0);
