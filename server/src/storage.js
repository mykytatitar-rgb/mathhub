/* /storage/v1/… — файли так само, як у Supabase Storage.

   Кошики: boards (картинки й файли дошок, лише власник), shares (сторінки
   уроків і календар; читати може будь-хто за адресою), uploads (фото
   рішень учнів; класти може учень із чинним посиланням, читати — будь-хто
   за адресою). Перший сегмент шляху в boards і shares — id власника, в
   uploads — код посилання. */

import { now } from './db.js';
import { signJwt, verifyJwt } from './auth.js';

export const MAX_BYTES = 50 * 1024 * 1024;
const PUBLIC = { shares: true, uploads: true };
const BUCKETS = { boards: true, shares: true, uploads: true };

function bigKey(bucket, name) { return 'obj:' + bucket + '/' + name; }

function canWrite(db, bucket, name, caller) {
  const first = name.split('/')[0];
  if (bucket === 'uploads') {
    if (caller) return true;
    return !!db.one('select 1 as x from shares where token = ? and revoked = 0 and can_write = 1', first);
  }
  return !!caller && first === caller;
}

function json(status, body) { return { status, json: body }; }

/**
 * Маршрут сховища. path — після /storage/v1. body — ArrayBuffer (для
 * завантаження) або розібраний JSON (для list/sign). Повертає
 * { status, json } або { status, bytes, type } для вмісту файлу.
 */
export async function storageRoute(db, secret, method, path, query, body, caller, headers) {
  let m;

  if ((m = /^\/object\/list\/([^/]+)$/.exec(path)) && method === 'POST') {
    if (!caller) return json(401, { message: 'Потрібен вхід' });
    const bucket = m[1];
    const prefix = String((body && body.prefix) || '');
    const limit = Math.min(Number(body && body.limit) || 100, 1000);
    const offset = Number(body && body.offset) || 0;
    const rows = db.all('select name, type, size, updated_at from objects where bucket = ? and name >= ? and name < ? order by name limit ? offset ?',
      bucket, prefix, prefix + '￿', limit, offset);
    return json(200, rows.map((r) => ({
      name: r.name.slice(prefix.length), id: r.name, updated_at: r.updated_at, created_at: r.updated_at,
      metadata: { size: r.size, mimetype: r.type }
    })));
  }

  if ((m = /^\/object\/sign\/([^/]+)\/(.+)$/.exec(path))) {
    const bucket = m[1], name = decodeURIComponent(m[2]);
    if (method === 'POST') {
      if (!caller || name.split('/')[0] !== caller) return json(403, { message: 'Немає доступу' });
      const exp = Math.floor(Date.now() / 1000) + Math.min(Number(body && body.expiresIn) || 3600, 7 * 86400);
      const token = await signJwt({ url: bucket + '/' + name, exp }, secret);
      return json(200, { signedURL: '/object/sign/' + bucket + '/' + m[2] + '?token=' + token });
    }
    if (method === 'GET') {
      const p = await verifyJwt(query.get('token'), secret);
      if (!p || p.url !== bucket + '/' + name) return json(400, { message: 'Посилання недійсне' });
      return serve(db, bucket, name);
    }
  }

  if ((m = /^\/object\/public\/([^/]+)\/(.+)$/.exec(path)) && (method === 'GET' || method === 'HEAD')) {
    const bucket = m[1], name = decodeURIComponent(m[2]);
    if (!PUBLIC[bucket]) return json(400, { message: 'Кошик не публічний' });
    return serve(db, bucket, name, method === 'HEAD');
  }

  if ((m = /^\/object\/([^/]+)\/(.+)$/.exec(path))) {
    const bucket = m[1], name = decodeURIComponent(m[2]);
    if (!BUCKETS[bucket]) return json(404, { message: 'Немає такого кошика' });

    if (method === 'GET' || method === 'HEAD') {
      if (!caller || (bucket !== 'uploads' && name.split('/')[0] !== caller)) return json(403, { message: 'Немає доступу' });
      return serve(db, bucket, name, method === 'HEAD');
    }

    if (method === 'POST' || method === 'PUT') {
      if (!canWrite(db, bucket, name, caller)) return json(403, { message: 'Немає доступу' });
      const bytes = new Uint8Array(body || new ArrayBuffer(0));
      if (bytes.length > MAX_BYTES) return json(413, { message: 'Завеликий файл' });
      const exists = !!db.one('select 1 as x from objects where bucket = ? and name = ?', bucket, name);
      const upsert = method === 'PUT' || String(headers.get('x-upsert') || '') === 'true';
      if (exists && !upsert) return json(409, { statusCode: '409', error: 'Duplicate', message: 'Файл уже є' });
      db.tx(() => {
        db.putBig(bigKey(bucket, name), bytes);
        db.run('insert into objects (bucket, name, type, size, updated_at) values (?, ?, ?, ?, ?) ' +
          'on conflict (bucket, name) do update set type = excluded.type, size = excluded.size, updated_at = excluded.updated_at',
          bucket, name, headers.get('content-type') || 'application/octet-stream', bytes.length, now());
      });
      return json(200, { Key: bucket + '/' + name, Id: bucket + '/' + name });
    }

    if (method === 'DELETE') {
      const first = name.split('/')[0];
      const own = bucket === 'uploads'
        ? !!caller
        : !!caller && first === caller;
      if (!own) return json(403, { message: 'Немає доступу' });
      db.tx(() => {
        db.delBig(bigKey(bucket, name));
        db.run('delete from objects where bucket = ? and name = ?', bucket, name);
      });
      return json(200, { message: 'Видалено' });
    }
  }

  if ((m = /^\/object\/([^/]+)$/.exec(path)) && method === 'DELETE') {
    if (!caller) return json(401, { message: 'Потрібен вхід' });
    const bucket = m[1];
    const names = (body && Array.isArray(body.prefixes)) ? body.prefixes : [];
    db.tx(() => names.forEach((name) => {
      if (bucket !== 'uploads' && String(name).split('/')[0] !== caller) return;
      db.delBig(bigKey(bucket, name));
      db.run('delete from objects where bucket = ? and name = ?', bucket, name);
    }));
    return json(200, names.map((n) => ({ name: n })));
  }

  return json(404, { message: 'Немає такого маршруту' });
}

function serve(db, bucket, name, headOnly) {
  const o = db.one('select type, size, updated_at from objects where bucket = ? and name = ?', bucket, name);
  if (!o) return json(404, { statusCode: '404', error: 'not_found', message: 'Файлу немає' });
  return { status: 200, type: o.type, size: o.size, bytes: headOnly ? null : db.getBytes(bigKey(bucket, name)) };
}
