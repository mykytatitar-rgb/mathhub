/* /rest/v1/<таблиця> — та частина PostgREST, якою справді користується кабінет:
   select=…, фільтри eq/neq/gt/gte/lt/lte/in/is, or=(…, and(…)), order=,
   limit=, offset=; POST (з on_conflict і Prefer: resolution=merge-duplicates),
   PATCH і DELETE з фільтрами.

   Таблиці — лише перелічені в TABLES і лише для власника (учень сюди не
   ходить: усе його — через /rest/v1/rpc). Стовпці jsonb віддаються сирим
   текстом, без розбору: знімок дошки може бути на десятки МБ. */

import { now, isoTime } from './db.js';

/* json — jsonb; bool — boolean; time — timestamptz; big — стовпець, що
   лежить у blobs під ключем (prefix + первинний ключ). */
export const TABLES = {
  records: { cols: ['kind', 'id', 'data', 'rev', 'deleted', 'updated_at', 'device'], key: ['kind', 'id'],
    json: ['data'], bool: ['deleted'], time: ['updated_at'] },
  boards: { cols: ['board_id', 'rev', 'data', 'updated_at', 'device'], key: ['board_id'],
    json: ['data'], time: ['updated_at'], big: { data: 'board:' } },
  board_ops: { cols: ['id', 'board', 'op', 'author', 'at'], key: ['id'], json: ['op'], time: ['at'] },
  shares: { cols: ['token', 'lesson_id', 'title', 'can_write', 'revoked', 'data', 'rev', 'updated_at', 'created_at'],
    key: ['token'], bool: ['can_write', 'revoked'], time: ['updated_at', 'created_at'], big: { data: 'share:' } },
  share_contributions: { cols: ['id', 'token', 'kind', 'payload', 'merged', 'created_at'], key: ['id'],
    bool: ['merged'], time: ['created_at'] },
  portals: { cols: ['token', 'student_id', 'pin', 'fails', 'revoked', 'data', 'rev', 'updated_at', 'created_at'],
    key: ['token'], bool: ['revoked'], time: ['updated_at', 'created_at'] },
  state: { cols: ['id', 'rev', 'data', 'device', 'updated_at'], key: ['id'], time: ['updated_at'] },
  snapshots: { cols: ['id', 'rev', 'data', 'device', 'created_at'], key: ['id'], time: ['created_at'] },
  client_log: { cols: ['id', 'at', 'kind', 'msg', 'detail', 'build', 'device', 'page'], key: ['id'],
    json: ['detail'], time: ['at'] },
  manim_jobs: { cols: ['id', 'title', 'code', 'quality', 'status', 'video_key', 'error', 'created_at', 'updated_at'],
    key: ['id'], time: ['created_at', 'updated_at'] },
  board_visits: { cols: ['id', 'lesson_id', 'who', 'device', 'started_at', 'last_at', 'trail'], key: ['id'],
    json: ['trail'], time: ['started_at', 'last_at'] }
};

export class RestError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code || 'PGRST'; }
}

const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
/* Власник у Supabase був стовпцем кожного рядка; тут сервер на одного
   репетитора, тож кабінет його ще шле, а сервер мовчки пропускає. */
const OWNER = { owner: 1, user_id: 1 };

const RESERVED = { select: 1, order: 1, limit: 1, offset: 1, on_conflict: 1, or: 1, and: 1, columns: 1 };

/* Стовпець або поле JSON у ньому: "op->>t" — як у PostgREST (кабінет так
   вибирає з журналу лише видалення). Назва поля — лише літери й цифри. */
function colOf(t, c) {
  const j = /^([a-z_]+)->>([a-z_][a-z0-9_]*)$/i.exec(c);
  if (j && t.cols.indexOf(j[1]) >= 0) return "json_extract(" + j[1] + ", '$." + j[2] + "')";
  if (t.cols.indexOf(c) < 0) throw new RestError(400, 'Немає стовпця ' + c, '42703');
  return c;
}

/* Значення фільтра → значення для SQLite з урахуванням типу стовпця. */
function val(t, c, v) {
  if (v.length >= 2 && v[0] === '"' && v[v.length - 1] === '"') v = v.slice(1, -1).replace(/\\"/g, '"');
  if ((t.bool || []).indexOf(c) >= 0) return v === 'true' ? 1 : 0;
  if ((t.time || []).indexOf(c) >= 0) return isoTime(v);
  return v;
}

/* Розбити "a,b(c,d),e" по комах верхнього рівня. */
function splitTop(s) {
  const out = [];
  let depth = 0, quote = false, cur = '';
  for (const ch of s) {
    if (ch === '"') quote = !quote;
    if (!quote && ch === '(') depth++;
    if (!quote && ch === ')') depth--;
    if (!quote && depth === 0 && ch === ',') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/* Одна умова "col=op.value" (з рядка запиту) або "col.op.value" (усередині or=). */
function cond(t, col, expr, binds) {
  const neg = expr.indexOf('not.') === 0;
  if (neg) expr = expr.slice(4);
  if (OWNER[col]) return '1';                     // власник тут завжди той самий
  const dot = expr.indexOf('.');
  const op = expr.slice(0, dot), v = expr.slice(dot + 1);
  col = colOf(t, col);
  let sql;
  if (OPS[op]) { sql = col + ' ' + OPS[op] + ' ?'; binds.push(val(t, col, v)); }
  else if (op === 'in') {
    const list = splitTop(v.replace(/^\(/, '').replace(/\)$/, ''));
    if (!list.length) sql = '0';
    else { sql = col + ' in (' + list.map(() => '?').join(',') + ')'; list.forEach((x) => binds.push(val(t, col, x))); }
  } else if (op === 'is') {
    sql = v === 'null' ? col + ' is null' : col + ' = ' + (v === 'true' ? 1 : 0);
  } else throw new RestError(400, 'Невідомий фільтр ' + op);
  return neg ? 'not (' + sql + ')' : sql;
}

/* "or=(a.eq.1,and(b.gt.2,c.lt.3))" → SQL */
function logic(t, kind, inner, binds) {
  const parts = splitTop(inner.replace(/^\(/, '').replace(/\)$/, '')).map((p) => {
    const m = /^(and|or)\((.*)\)$/.exec(p);
    if (m) return logic(t, m[1], '(' + m[2] + ')', binds);
    const dot = p.indexOf('.');
    return cond(t, p.slice(0, dot), p.slice(dot + 1), binds);
  });
  return '(' + parts.join(kind === 'or' ? ' or ' : ' and ') + ')';
}

function where(t, q, binds) {
  const parts = [];
  for (const [k, v] of q) {
    if (k === 'or' || k === 'and') parts.push(logic(t, k, v, binds));
    else if (!RESERVED[k]) parts.push(cond(t, k, v, binds));
  }
  return parts.length ? ' where ' + parts.join(' and ') : '';
}

/* Рядок бази → JSON-текст рядка відповіді (jsonb і великі — без розбору). */
function rowJson(db, t, name, row, cols) {
  return '{' + cols.map((c) => {
    let v = row[c];
    if (t.big && t.big[c]) v = db.getText(t.big[c] + keyOf(t, row));
    let out;
    if (v === null || v === undefined) out = 'null';
    else if ((t.json || []).indexOf(c) >= 0) out = String(v);
    else if ((t.bool || []).indexOf(c) >= 0) out = v ? 'true' : 'false';
    else out = JSON.stringify(v);
    return JSON.stringify(c) + ':' + out;
  }).join(',') + '}';
}

function keyOf(t, row) { return t.key.map((k) => row[k]).join('/'); }

/** Відповідь для GET: { status, text } — текст JSON-масиву. */
export function restGet(db, name, q) {
  const t = TABLES[name];
  if (!t) throw new RestError(404, 'Немає таблиці ' + name, '42P01');
  const sel = (q.get('select') || '*').split(',').map((s) => s.trim()).filter(Boolean);
  const cols = sel[0] === '*' ? t.cols.slice() : sel.map((c) => colOf(t, c));
  const dbCols = cols.filter((c) => !(t.big && t.big[c]));
  t.key.forEach((k) => { if (dbCols.indexOf(k) < 0) dbCols.push(k); });
  const binds = [];
  let sql = 'select ' + dbCols.join(',') + ' from ' + name + where(t, q, binds);
  if (q.get('order')) {
    sql += ' order by ' + q.get('order').split(',').map((o) => {
      const [c, dir] = o.split('.');
      return colOf(t, c) + (dir === 'desc' ? ' desc' : ' asc');
    }).join(',');
  }
  const limit = Math.min(parseInt(q.get('limit') || '1000', 10) || 1000, 1000);
  sql += ' limit ' + limit;
  if (q.get('offset')) sql += ' offset ' + (parseInt(q.get('offset'), 10) || 0);
  const rows = db.all(sql, ...binds);
  return '[' + rows.map((r) => rowJson(db, t, name, r, cols)).join(',') + ']';
}

/* Значення з тіла запиту → значення для SQLite. */
function store(t, c, v) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if ((t.json || []).indexOf(c) >= 0) return JSON.stringify(v);
  if ((t.bool || []).indexOf(c) >= 0) return v ? 1 : 0;
  if ((t.time || []).indexOf(c) >= 0) return isoTime(v);
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}

/* Чим заповнюються стовпці, яких запит не назвав. */
const DEFAULTS = {
  shares: () => ({ can_write: 1, revoked: 0, rev: 0, updated_at: now(), created_at: now() }),
  portals: () => ({ fails: 0, revoked: 0, rev: 0, updated_at: now(), created_at: now() }),
  share_contributions: () => ({ merged: 0, created_at: now() }),
  client_log: () => ({ at: now() }),
  manim_jobs: () => ({ id: crypto.randomUUID(), title: '', quality: 'm', status: 'queued', created_at: now(), updated_at: now() }),
  records: () => ({ rev: 1, deleted: 0, updated_at: now() }),
  board_visits: () => ({ started_at: now(), last_at: now() })
};

/* Тригери з Postgres: зміна даних посилання/порталу піднімає rev. */
function touch(db, name, before, after) {
  if (name === 'shares' || name === 'portals') {
    if (before && after.data !== undefined && after.data !== before.data) {
      after.rev = (before.rev || 0) + 1;
      after.updated_at = now();
    }
    if (name === 'portals' && before && after.pin !== undefined && after.pin !== before.pin) after.fails = 0;
  }
  if (name === 'manim_jobs' && before) after.updated_at = now();
}

/** POST — вставка (або злиття з on_conflict). Повертає вставлені рядки (JSON-текст). */
export function restPost(db, name, q, body, prefer) {
  const t = TABLES[name];
  if (!t) throw new RestError(404, 'Немає таблиці ' + name, '42P01');
  const list = Array.isArray(body) ? body : [body];
  const merge = /resolution=merge-duplicates/.test(prefer || '');
  const keys = (q.get('on_conflict') || t.key.join(',')).split(',');
  const out = [];
  db.tx(() => {
    list.forEach((obj) => {
      const before = merge && keys.every((k) => obj[k] !== undefined)
        ? readRow(db, t, name, keys, keys.map((k) => store(t, k, obj[k]))) : null;
      const row = before ? {} : Object.assign({}, DEFAULTS[name] ? DEFAULTS[name]() : {});
      Object.keys(obj).forEach((c) => { if (OWNER[c]) return; colOf(t, c); row[c] = store(t, c, obj[c]); });
      touch(db, name, before, row);
      if (before) {
        writeRow(db, t, name, 'update', row, keys.map((k) => row[k] !== undefined ? row[k] : before[k]), keys);
        out.push(Object.assign({}, before, row));
      } else {
        const id = writeRow(db, t, name, 'insert', row);
        out.push(id !== undefined ? Object.assign({ id }, row) : row);
      }
    });
  });
  if (!/return=representation/.test(prefer || '')) return null;
  return '[' + out.map((r) => rowJson(db, t, name, r, t.cols.filter((c) => !(t.big && t.big[c])))).join(',') + ']';
}

function readRow(db, t, name, keys, vals) {
  const dbCols = t.cols.filter((c) => !(t.big && t.big[c]));
  const row = db.one('select ' + dbCols.join(',') + ' from ' + name + ' where ' +
    keys.map((k) => k + ' = ?').join(' and '), ...vals);
  if (row && t.big) Object.keys(t.big).forEach((c) => { row[c] = db.getText(t.big[c] + keyOf(t, row)); });
  return row;
}

/* Записати рядок; великі стовпці — у blobs. Повертає id вставленого (autoincrement). */
function writeRow(db, t, name, mode, row, keyVals, keys) {
  const plain = {};
  Object.keys(row).forEach((c) => {
    if (t.big && t.big[c]) return;
    if (name === 'shares' && c === 'data') return;
    plain[c] = row[c];
  });
  if (name === 'shares' && row.data !== undefined) plain.has_data = row.data === null ? 0 : 1;
  let id;
  const cs = Object.keys(plain);
  if (mode === 'insert') {
    db.run('insert into ' + name + ' (' + cs.join(',') + ') values (' + cs.map(() => '?').join(',') + ')',
      ...cs.map((c) => plain[c]));
    if (t.key[0] === 'id' && row.id === undefined) id = db.value('select last_insert_rowid() as id');
  } else if (cs.length) {
    db.run('update ' + name + ' set ' + cs.map((c) => c + ' = ?').join(',') + ' where ' +
      keys.map((k) => k + ' = ?').join(' and '), ...cs.map((c) => plain[c]), ...keyVals);
  }
  if (t.big) {
    Object.keys(t.big).forEach((c) => {
      if (row[c] === undefined) return;
      const k = t.big[c] + t.key.map((kk) => row[kk] !== undefined ? row[kk] : keyVals[keys.indexOf(kk)]).join('/');
      if (row[c] === null) db.delBig(k); else db.putBig(k, row[c]);
    });
  }
  return id;
}

/** PATCH — оновити всі рядки, що підпадають під фільтр. */
export function restPatch(db, name, q, body) {
  const t = TABLES[name];
  if (!t) throw new RestError(404, 'Немає таблиці ' + name, '42P01');
  const binds = [];
  const w = where(t, q, binds);
  if (!w) throw new RestError(400, 'PATCH без фільтра заборонено');
  const rows = db.all('select ' + t.key.join(',') + ' from ' + name + w, ...binds);
  db.tx(() => rows.forEach((k) => {
    const before = readRow(db, t, name, t.key, t.key.map((c) => k[c]));
    const row = {};
    Object.keys(body).forEach((c) => { if (OWNER[c]) return; colOf(t, c); row[c] = store(t, c, body[c]); });
    touch(db, name, before, row);
    writeRow(db, t, name, 'update', row, t.key.map((c) => k[c]), t.key);
  }));
  return null;
}

/** DELETE з фільтром. */
export function restDelete(db, name, q) {
  const t = TABLES[name];
  if (!t) throw new RestError(404, 'Немає таблиці ' + name, '42P01');
  const binds = [];
  const w = where(t, q, binds);
  if (!w) throw new RestError(400, 'DELETE без фільтра заборонено');
  db.tx(() => {
    if (t.big || name === 'shares') {
      db.all('select ' + t.key.join(',') + ' from ' + name + w, ...binds).forEach((r) => {
        Object.keys(t.big || {}).forEach((c) => db.delBig(t.big[c] + keyOf(t, r)));
        if (name === 'shares') db.run('delete from share_contributions where token = ?', r.token);
        if (name === 'boards') db.delBig('boarditems:' + r.board_id);
      });
    }
    db.run('delete from ' + name + w, ...binds);
  });
  return null;
}
