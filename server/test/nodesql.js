/* node:sqlite з інтерфейсом ctx.storage.sql Durable Object — для тестів. */

import { DatabaseSync } from 'node:sqlite';

export function nodeSql() {
  const db = new DatabaseSync(':memory:');
  let depth = 0;
  const conv =(v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v);
  return {
    sql: {
      exec(q, ...b) {
        const st = db.prepare(q);
        const rows = st.columns().length ? st.all(...b.map(conv)) : (st.run(...b.map(conv)), []);
        return { toArray: () => rows.map((r) => ({ ...r })) };
      }
    },
    tx(fn) {
      if (depth) return fn();
      depth++;
      db.exec('begin');
      try { const r = fn(); db.exec('commit'); return r; }
      catch (e) { db.exec('rollback'); throw e; }
      finally { depth--; }
    }
  };
}
