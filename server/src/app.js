/* Маршрутизатор: запит у форматі Supabase → відповідь у форматі Supabase.

   Не залежить від Cloudflare: отримує Db і секрет, тож тести ганяють його
   прямо в Node (test/*.test.js). */

import { verifyJwt, authRoute } from './auth.js';
import { restGet, restPost, restPatch, restDelete, RestError } from './rest.js';
import { rpc } from './rpc.js';
import { storageRoute, MAX_BYTES } from './storage.js';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer, x-upsert, x-client-info, range, accept-profile, content-profile, cache-control',
  'Access-Control-Expose-Headers': 'content-range, content-length, content-type',
  'Access-Control-Max-Age': '86400'
};

function respond(status, text, type) {
  const h = Object.assign({}, CORS);
  if (text !== null && text !== undefined) h['Content-Type'] = type || 'application/json; charset=utf-8';
  return new Response(status === 204 ? null : text, { status, headers: h });
}
const jsonRes = (status, obj) => respond(status, obj === null ? null : JSON.stringify(obj));

/**
 * Хто питає. null — анонім (сторінка учня або ключ без входу).
 * Повертає { caller } або { expired: true }, якщо токен є, але недійсний.
 */
export async function whoCalls(request, secret) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  if (!m || m[1].split('.').length !== 3) return { caller: null };
  const p = await verifyJwt(m[1], secret);
  if (!p) return { expired: true };
  return { caller: p.sub || null };
}

async function readJson(request) {
  const t = await request.text();
  if (!t) return {};
  try { return JSON.parse(t); } catch (e) { throw new RestError(400, 'Тіло запиту — не JSON', 'PGRST102'); }
}

/** Головний обробник. hub = { db, secret, ownerId() }. */
export async function handle(request, hub) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const q = url.searchParams;
  const db = hub.db;

  try {
    if (path === '/' || path === '/health') return jsonRes(200, { ok: true, server: 'vektor' });

    const who = await whoCalls(request, hub.secret);

    if (path.indexOf('/auth/v1/') === 0) {
      const body = request.method === 'GET' ? {} : await readJson(request);
      const r = await authRoute(db, hub.secret, request.method, path, q, body, who.caller);
      return jsonRes(r.status, r.body);
    }

    if (who.expired) return jsonRes(401, { code: 'PGRST301', message: 'JWT expired' });
    const caller = who.caller;

    if (path.indexOf('/rest/v1/rpc/') === 0) {
      const name = path.slice('/rest/v1/rpc/'.length);
      const args = await readJson(request);
      const r = rpc(db, name, args, { caller, ownerId: hub.ownerId() });
      return respond(r.status, r.text);
    }

    if (path.indexOf('/rest/v1/') === 0) {
      if (!caller) return jsonRes(401, { code: '42501', message: 'Потрібен вхід' });
      const name = path.slice('/rest/v1/'.length);
      const prefer = request.headers.get('prefer') || '';
      if (request.method === 'GET' || request.method === 'HEAD') return respond(200, restGet(db, name, q));
      if (request.method === 'POST') {
        const out = restPost(db, name, q, await readJson(request), prefer);
        return out === null ? respond(201, null) : respond(201, out);
      }
      if (request.method === 'PATCH') { restPatch(db, name, q, await readJson(request)); return respond(204, null); }
      if (request.method === 'DELETE') { restDelete(db, name, q); return respond(204, null); }
      return jsonRes(405, { message: 'Метод не підтримується' });
    }

    if (path.indexOf('/storage/v1/') === 0) {
      const sub = path.slice('/storage/v1'.length);
      const isUpload = (request.method === 'POST' || request.method === 'PUT') && !/^\/object\/(list|sign)\//.test(sub);
      let body = null;
      if (isUpload) {
        const len = Number(request.headers.get('content-length') || 0);
        if (len > MAX_BYTES) return jsonRes(413, { message: 'Завеликий файл' });
        body = await request.arrayBuffer();
      } else if (request.method === 'POST' || request.method === 'DELETE') {
        body = await readJson(request);
      }
      const r = await storageRoute(db, hub.secret, request.method, sub, q, body, caller, request.headers);
      if (r.json !== undefined) return jsonRes(r.status, r.json);
      const h = Object.assign({}, CORS, { 'Content-Type': r.type, 'Content-Length': String(r.size), 'Cache-Control': 'max-age=3600' });
      return new Response(r.bytes, { status: r.status, headers: h });
    }

    return jsonRes(404, { message: 'Немає такого маршруту' });
  } catch (e) {
    if (e instanceof RestError) return jsonRes(e.status, { code: e.code, message: e.message, details: null, hint: null });
    console.error(e);
    return jsonRes(500, { code: 'XX000', message: String((e && e.message) || e) });
  }
}
