/* Тонка обгортка над SQLite Durable Object (ctx.storage.sql).

   У тестах під неї підкладається node:sqlite (test/nodesql.js) з тим самим
   інтерфейсом exec(query, ...bindings) → { toArray() }. */

import { SCHEMA, LATER } from './schema.js';

const PART = 1000000;            // байтів в одному рядку blobs (межа SQLite DO — 2 МБ)
const enc = new TextEncoder();
const dec = new TextDecoder();

export class Db {
  /**
   * @param sql  об'єкт з exec(query, ...bindings), як ctx.storage.sql
   * @param tx   функція, що виконує fn атомарно (ctx.storage.transactionSync)
   */
  constructor(sql, tx) {
    this.sql = sql;
    this.tx = tx || ((fn) => fn());
    SCHEMA.split(';').map((s) => s.trim()).filter(Boolean).forEach((s) => this.sql.exec(s));
    for (const [table, col, def] of LATER) {
      try { this.sql.exec('select ' + col + ' from ' + table + ' limit 0'); }
      catch (e) { this.sql.exec('alter table ' + table + ' add column ' + col + ' ' + def); }
    }
  }

  all(q, ...b) { return this.sql.exec(q, ...b).toArray(); }
  one(q, ...b) { return this.all(q, ...b)[0] || null; }
  run(q, ...b) { this.sql.exec(q, ...b); }
  value(q, ...b) {
    const row = this.one(q, ...b);
    return row ? row[Object.keys(row)[0]] : null;
  }

  /** Покласти великий текст або байти під ключем (замінює попереднє). */
  putBig(key, data) {
    const bytes = typeof data === 'string' ? enc.encode(data) : new Uint8Array(data);
    this.tx(() => {
      this.run('delete from blobs where key = ?', key);
      for (let i = 0, n = 0; i < bytes.length || n === 0; i += PART, n++) {
        const piece = bytes.slice(i, i + PART);
        this.run('insert into blobs (key, n, part) values (?, ?, ?)', key, n, piece.buffer);
      }
    });
    return bytes.length;
  }

  /** Байти під ключем або null. */
  getBytes(key) {
    const rows = this.all('select part from blobs where key = ? order by n', key);
    if (!rows.length) return null;
    const parts = rows.map((r) => new Uint8Array(r.part));
    const total = parts.reduce((s, p) => s + p.length, 0);
    const out = new Uint8Array(total);
    let at = 0;
    parts.forEach((p) => { out.set(p, at); at += p.length; });
    return out;
  }

  getText(key) {
    const b = this.getBytes(key);
    return b ? dec.decode(b) : null;
  }

  delBig(key) { this.run('delete from blobs where key = ?', key); }

  hasBig(key) { return !!this.one('select 1 as x from blobs where key = ? and n = 0', key); }
}

/** Час сервера: ISO 8601 UTC з мілісекундами — однаковий формат порівнюється як рядок. */
export function now() { return new Date().toISOString(); }

/** Привести будь-який запис часу до формату now(); не час — як є. */
export function isoTime(v) {
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toISOString();
}
