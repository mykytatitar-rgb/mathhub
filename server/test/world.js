/* Сервер для перевірок: база в памʼяті й запити, які шле браузер. */

import assert from 'node:assert/strict';
import { nodeSql } from './nodesql.js';
import { Db } from '../src/db.js';
import { handle } from '../src/app.js';

export const API = 'https://api.test';

export function server() {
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

export async function tutor() {
  const s = server();
  const r = await s.call('POST', '/auth/v1/signup', { email: 'Tutor@Example.com', password: 'secret12' });
  assert.equal(r.status, 200);
  s.token = r.json.access_token;
  s.refresh = r.json.refresh_token;
  s.uid = r.json.user.id;
  return s;
}
