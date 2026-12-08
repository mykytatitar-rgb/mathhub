/* Вхід — як Supabase Auth, але на один акаунт.

   Перший, хто реєструється на порожньому сервері, стає власником; після
   нього реєстрація закрита. Пароль — PBKDF2-SHA256, сесія — JWT (HS256)
   на годину плюс ключ поновлення, який при кожному поновленні міняється. */

import { now } from './db.js';

const enc = new TextEncoder();
const ITER = 100000;
const ACCESS_S = 3600;

function b64u(bytes) {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
function hex(bytes) { return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''); }
export function randomHex(n) { return hex(crypto.getRandomValues(new Uint8Array(n))); }
export function uuid() { return crypto.randomUUID(); }

async function pbkdf2(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return 'pbkdf2$' + ITER + '$' + hex(salt) + '$' + hex(await pbkdf2(password, salt));
}

export async function checkPassword(password, stored) {
  const [, , saltHex, want] = String(stored).split('$');
  const salt = Uint8Array.from(saltHex.match(/../g), (h) => parseInt(h, 16));
  const got = hex(await pbkdf2(password, salt));
  let diff = got.length ^ want.length;
  for (let i = 0; i < got.length && i < want.length; i++) diff |= got.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function signJwt(payload, secret) {
  const head = b64u(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(head + '.' + body));
  return head + '.' + body + '.' + b64u(new Uint8Array(sig));
}

/** Перевірений вміст токена або null. */
export async function verifyJwt(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  let ok = false;
  try {
    ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  } catch (e) { return null; }
  if (!ok) return null;
  let p;
  try { p = JSON.parse(new TextDecoder().decode(unb64u(parts[1]))); } catch (e) { return null; }
  if (!p || typeof p.exp !== 'number' || p.exp * 1000 < Date.now()) return null;
  return p;
}

function userJson(u) {
  return { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, created_at: u.created_at };
}

async function session(db, u, secret) {
  const exp = Math.floor(Date.now() / 1000) + ACCESS_S;
  const access = await signJwt({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', exp }, secret);
  const refresh = randomHex(24);
  db.run('insert into refresh_tokens (token, user_id, created_at) values (?, ?, ?)', refresh, u.id, now());
  return {
    access_token: access, token_type: 'bearer', expires_in: ACCESS_S, expires_at: exp,
    refresh_token: refresh, user: userJson(u)
  };
}

function fail(status, msg, code) {
  return { status, body: { error: code || 'invalid_request', error_code: code || 'invalid_request', error_description: msg, msg } };
}

/** Маршрути /auth/v1/… Повертає { status, body }. */
export async function authRoute(db, secret, method, path, query, body, caller) {
  if (path === '/auth/v1/signup' && method === 'POST') {
    if (db.value('select count(*) as n from users') > 0) {
      return fail(403, 'Акаунт на цьому сервері вже є — увійдіть', 'signup_disabled');
    }
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || password.length < 6) return fail(422, 'Пароль закороткий — щонайменше 6 знаків', 'weak_password');
    const u = { id: uuid(), email, created_at: now() };
    db.run('insert into users (id, email, pass, created_at) values (?, ?, ?, ?)', u.id, email, await hashPassword(password), u.created_at);
    return { status: 200, body: await session(db, u, secret) };
  }

  if (path === '/auth/v1/token' && method === 'POST') {
    if (query.get('grant_type') === 'password') {
      const email = String(body.email || '').trim().toLowerCase();
      const u = db.one('select * from users where email = ?', email);
      if (!u || !(await checkPassword(String(body.password || ''), u.pass))) {
        return fail(400, 'Невірна пошта або пароль', 'invalid_credentials');
      }
      return { status: 200, body: await session(db, u, secret) };
    }
    if (query.get('grant_type') === 'refresh_token') {
      const row = db.one('select * from refresh_tokens where token = ? and revoked = 0', String(body.refresh_token || ''));
      const u = row && db.one('select * from users where id = ?', row.user_id);
      if (!u) return fail(400, 'Сесія втратила чинність', 'refresh_token_not_found');
      db.run('update refresh_tokens set revoked = 1 where token = ?', row.token);
      return { status: 200, body: await session(db, u, secret) };
    }
    return fail(400, 'Невідомий спосіб входу');
  }

  if (path === '/auth/v1/user') {
    const u = caller && db.one('select * from users where id = ?', caller);
    if (!u) return fail(401, 'Потрібен вхід', 'no_authorization');
    if (method === 'GET') return { status: 200, body: userJson(u) };
    if (method === 'PUT') {
      const password = String(body.password || '');
      if (password.length < 6) return fail(422, 'Пароль закороткий або надто простий', 'weak_password');
      if (await checkPassword(password, u.pass)) return fail(422, 'Це й так ваш теперішній пароль', 'same_password');
      db.run('update users set pass = ? where id = ?', await hashPassword(password), u.id);
      return { status: 200, body: userJson(u) };
    }
  }

  if (path === '/auth/v1/logout') return { status: 204, body: null };
  return fail(404, 'Немає такого маршруту', 'not_found');
}
