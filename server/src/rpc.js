/* /rest/v1/rpc/<функція> — ті самі функції, що були в Supabase
   (supabase/schema.sql, live-board.sql, board-visits.sql), тією ж мовою
   відповідей: скаляр — JSON-значення, таблиця — масив рядків.

   tutor — функція лише для власника (потрібен вхід). Решта — для сторінки
   учня: доступ дає лише код посилання. */

import { now, isoTime } from './db.js';
import { RestError } from './rest.js';

function oops(msg) { return new RestError(400, msg, 'P0001'); }

/* ---------- дошка: знімок і метадані ---------- */

function slideHidden(sl) {
  const h = sl && sl.hidden;
  return h === 1 || h === true || h === '1' || h === 'true';
}

/* Що треба знати про знімок без його розбору: приховані слайди, кількість
   обʼєктів і непорожніх слайдів, номери не-учнівських обʼєктів. */
function boardMeta(data) {
  const slides = (data && Array.isArray(data.slides)) ? data.slides : [];
  const hidden = [], tutorItems = [];
  let items = 0, nonEmpty = 0;
  slides.forEach((sl) => {
    if (slideHidden(sl)) hidden.push(sl.id);
    const list = Array.isArray(sl.items) ? sl.items : [];
    items += list.length;
    if (list.length) nonEmpty++;
    list.forEach((it) => { if (it && it.id != null && it.by !== 'student') tutorItems.push(String(it.id)); });
  });
  return { hidden, tutorItems, items, slides: nonEmpty };
}

/* Кеш номерів обʼєктів репетитора у знімку — перевірка кожного запису учня. */
const tutorItemsCache = new Map();
function tutorItemsOf(db, board) {
  const row = db.one('select rev from boards where board_id = ?', board);
  if (!row) return new Set();
  const c = tutorItemsCache.get(board);
  if (c && c.rev === row.rev) return c.set;
  const set = new Set(JSON.parse(db.getText('boarditems:' + board) || '[]'));
  tutorItemsCache.set(board, { rev: row.rev, set });
  return set;
}

function hiddenOf(db, board) {
  const row = db.one('select hidden from boards where board_id = ?', board);
  return row ? JSON.parse(row.hidden) : [];
}

function opVisible(o, hidden) {
  if (o.t === 's+') return !o.sl_hidden;
  if (o.s != null) return hidden.indexOf(o.s) < 0;
  return true;
}

function insertOps(db, board, ops, author) {
  const at = now();
  ops.forEach((op) => {
    const it = op && op.it;
    db.run('insert into board_ops (board, op, author, at, t, s, item, sl_hidden) values (?, ?, ?, ?, ?, ?, ?, ?)',
      board, JSON.stringify(op), author, at, op && op.t != null ? String(op.t) : null,
      op && op.s != null ? String(op.s) : null, it && it.id != null ? String(it.id) : null,
      op && op.t === 's+' && slideHidden(op.sl) ? 1 : 0);
  });
  return db.value('select max(id) as id from board_ops where board = ?', board) || 0;
}

function opRows(rows) {
  return '[' + rows.map((r) => '{"id":' + r.id + ',"op":' + r.op + ',"author":' + JSON.stringify(r.author) +
    ',"at":' + JSON.stringify(r.at) + '}').join(',') + ']';
}

function share(db, token) {
  const s = db.one('select * from shares where token = ? and revoked = 0', String(token || ''));
  if (!s) throw oops('Посилання недійсне');
  return s;
}

/* ---------- функції ---------- */

const F = {};

F.save_board = { tutor: true, run(db, a) {
  const cur = db.one('select * from boards where board_id = ?', a.p_board);
  const meta = boardMeta(a.p_data);
  const write = (rev) => {
    db.putBig('board:' + a.p_board, JSON.stringify(a.p_data));
    db.putBig('boarditems:' + a.p_board, JSON.stringify(meta.tutorItems));
    db.run('insert into boards (board_id, rev, size, hidden, items, slides, updated_at, device) values (?, ?, ?, ?, ?, ?, ?, ?) ' +
      'on conflict (board_id) do update set rev = excluded.rev, size = excluded.size, hidden = excluded.hidden, ' +
      'items = excluded.items, slides = excluded.slides, updated_at = excluded.updated_at, device = excluded.device',
      a.p_board, rev, 0, JSON.stringify(meta.hidden), meta.items, meta.slides, now(), a.p_device || null);
    return rev;
  };
  if (!cur) return db.tx(() => write(1));
  if (cur.rev !== Number(a.p_rev)) return -1;
  if (!a.p_force && cur.items > 0 && (meta.items < cur.items || meta.slides < cur.slides)) return -2;
  return db.tx(() => write(cur.rev + 1));
} };

F.append_board_ops = { tutor: true, run(db, a) {
  if (!Array.isArray(a.p_ops)) throw oops('Очікувався масив дій');
  return db.tx(() => insertOps(db, a.p_board, a.p_ops, 'tutor'));
} };

F.save_record = { tutor: true, run(db, a) {
  const t = now();
  db.run('insert into records (kind, id, data, rev, deleted, updated_at, device) values (?, ?, ?, 1, 0, ?, ?) ' +
    'on conflict (kind, id) do update set data = excluded.data, rev = records.rev + 1, deleted = 0, ' +
    'updated_at = excluded.updated_at, device = excluded.device',
    a.p_kind, a.p_id, JSON.stringify(a.p_data), t, a.p_device || null);
  return db.value('select rev from records where kind = ? and id = ?', a.p_kind, a.p_id);
} };

F.delete_record = { tutor: true, run(db, a) {
  db.run('update records set deleted = 1, rev = rev + 1, updated_at = ?, device = ? where kind = ? and id = ?',
    now(), a.p_device || null, a.p_kind, a.p_id);
  return db.value('select rev from records where kind = ? and id = ?', a.p_kind, a.p_id) || 0;
} };

F.undelete_record = { tutor: true, run(db, a) {
  db.run('update records set deleted = 0, rev = rev + 1, updated_at = ? where kind = ? and id = ?', now(), a.p_kind, a.p_id);
  return db.value('select rev from records where kind = ? and id = ?', a.p_kind, a.p_id) || 0;
} };

F.share_read = { table: true, run(db, a) {
  const s = db.one('select * from shares where token = ? and revoked = 0', String(a.p_token || ''));
  if (!s) return '[]';
  const data = s.has_data ? db.getText('share:' + s.token) : null;
  return '[{"data":' + JSON.stringify(data) + ',"rev":' + s.rev + ',"can_write":' + (s.can_write ? 'true' : 'false') +
    ',"updated_at":' + JSON.stringify(s.updated_at) + '}]';
} };

F.share_rev = { run(db, a) {
  return db.value('select rev from shares where token = ? and revoked = 0', String(a.p_token || ''));
} };

F.share_contribute = { run(db, a) {
  if (['ink', 'homework'].indexOf(a.p_kind) < 0) throw oops('Невідомий тип внеску');
  if (String(a.p_payload || '').length > 400000) throw oops('Завеликий внесок');
  const s = db.one('select * from shares where token = ?', String(a.p_token || ''));
  if (!s || s.revoked || !s.can_write) throw oops('Доступ закрито');
  if (db.value('select count(*) as n from share_contributions where token = ?', s.token) >= 500) {
    throw oops('Забагато записів за цим посиланням');
  }
  db.run('insert into share_contributions (token, kind, payload, merged, created_at) values (?, ?, ?, 0, ?)',
    s.token, a.p_kind, String(a.p_payload), now());
  return db.value('select last_insert_rowid() as id');
} };

F.share_board = { table: true, run(db, a, ctx) {
  const s = share(db, a.p_token);
  const b = db.one('select * from boards where board_id = ?', s.lesson_id);
  if (!b) return '[]';
  const data = JSON.parse(db.getText('board:' + s.lesson_id) || '{}');
  data.slides = (Array.isArray(data.slides) ? data.slides : []).filter((sl) => !slideHidden(sl));
  const since = new Date(new Date(b.updated_at).getTime() - 30000).toISOString();
  return '[{"data":' + JSON.stringify(data) + ',"since":' + JSON.stringify(since) +
    ',"can_write":' + (s.can_write ? 'true' : 'false') + ',"owner_id":' + JSON.stringify(ctx.ownerId || null) + '}]';
} };

F.share_board_ops = { table: true, run(db, a) {
  const s = share(db, a.p_token);
  const hidden = hiddenOf(db, s.lesson_id);
  const since = isoTime(a.p_since || '1970-01-01T00:00:00Z');
  const rows = db.all("select id, op, author, at, t, s, sl_hidden from board_ops where board = ? and (author = 'student' or at > ?) order by id limit 5000",
    s.lesson_id, since);
  return opRows(rows.filter((r) => opVisible(r, hidden)));
} };

F.share_ops_read = { table: true, run(db, a) {
  const s = share(db, a.p_token);
  const hidden = hiddenOf(db, s.lesson_id);
  const rows = db.all('select id, op, author, at, t, s, sl_hidden from board_ops where board = ? and id > ? order by id limit 2000',
    s.lesson_id, Number(a.p_after) || 0);
  return opRows(rows.filter((r) => opVisible(r, hidden)));
} };

F.share_ops_write = { run(db, a) {
  const s = share(db, a.p_token);
  if (!s.can_write) throw oops('На цій дошці можна лише дивитися');
  const ops = a.p_ops;
  if (!Array.isArray(ops) || ops.length > 200) throw oops('Забагато дій за раз');
  if (JSON.stringify(ops).length > 400000) throw oops('Завеликий запис');
  const board = s.lesson_id;
  const hidden = hiddenOf(db, board);
  const tutorItems = tutorItemsOf(db, board);
  /* Чий обʼєкт — за тим, чий він у собі, а не хто надіслав: гумка репетитора
     ділить учнівський штрих на частини, його «крок назад» вертає стерте —
     і те, й те приходить від репетитора, але з by: 'student'. */
  const added = (id, author) => !!db.one("select 1 as x from board_ops where board = ? and item = ? and t = 'i+' and " +
    "(author = 'student' or coalesce(json_extract(op, '$.it.by'), '') = 'student') = ? limit 1",
    board, id, author === 'student' ? 1 : 0);
  ops.forEach((o) => {
    const t = o && o.t;
    if (['i+', 'i~', 'i-'].indexOf(t) < 0) throw oops('Учень може лише писати на дошці');
    if (o.s != null && hidden.indexOf(String(o.s)) >= 0) throw oops('Цей слайд прихований');
    if (t === 'i+' || t === 'i~') {
      if (!o.it || o.it.by !== 'student') throw oops('Можна змінювати лише своє');
      const id = o.it.id == null ? null : String(o.it.id);
      if (id === null) throw oops('Обʼєкт без номера');
      if (tutorItems.has(id) || added(id, 'tutor')) throw oops('Можна змінювати лише своє');
      if (t === 'i~' && !added(id, 'student') &&
          !ops.some((y) => y && y.t === 'i+' && y.it && String(y.it.id) === id)) {
        throw oops('Можна змінювати лише своє');
      }
    }
    if (t === 'i-') {
      (Array.isArray(o.ids) ? o.ids : []).forEach((id) => {
        if (!added(String(id), 'student')) throw oops('Стерти можна лише своє');
      });
    }
  });
  return db.tx(() => insertOps(db, board, ops, 'student'));
} };

F.portal_gate = { table: true, run(db, a) {
  const p = db.one('select pin, fails from portals where token = ? and revoked = 0', String(a.p_token || ''));
  return p ? '[{"needs_pin":' + (p.pin !== null) + ',"locked":' + (p.fails >= 10) + '}]' : '[]';
} };

function portalOk(db, token, pin) {
  const p = db.one('select pin, fails from portals where token = ? and revoked = 0', token);
  if (!p || p.fails >= 10) return false;
  if (p.pin === null) return true;
  if (p.pin === String(pin || '')) {
    if (p.fails > 0) db.run('update portals set fails = 0 where token = ?', token);
    return true;
  }
  db.run('update portals set fails = fails + 1 where token = ?', token);
  return false;
}

F.portal_read = { table: true, run(db, a) {
  const token = String(a.p_token || '');
  if (!portalOk(db, token, a.p_pin)) return '[]';
  const p = db.one('select data, rev, updated_at from portals where token = ? and revoked = 0', token);
  return p ? '[' + JSON.stringify(p) + ']' : '[]';
} };

F.portal_rev = { run(db, a) {
  return db.value('select rev from portals where token = ? and revoked = 0', String(a.p_token || ''));
} };

/* Де на дошці був той, хто зайшов, від попередньої позначки «ще тут»: зупинки
   { s — слайд, v — видима частина (світові координати), a, b — секунди від входу }.
   Перевіряємо тут, де дані входять: зіпсований вигляд — лише слайд, зіпсований
   слайд чи час — нічого. sec — скільки секунд від входу зараз. */
function stopsOf(a, sec) {
  if (Array.isArray(a.p_path)) return a.p_path.slice(-PATH_MAX).map((p) => stopOf(p, sec)).filter(Boolean);
  const s = slideOf(a.p_slide);                        // сторінка, відкрита до 26.12: лише місце на цю мить
  return s ? [{ s, a: sec, b: sec, v: viewOf(a.p_view) }] : [];
}

/** Зупинка [слайд, вигляд, скільки секунд тому почалась, скільки тому скінчилась]. */
function stopOf(p, sec) {
  if (!Array.isArray(p)) return null;
  const s = slideOf(p[0]), ago = p.slice(2, 4);
  if (!s || ago.length !== 2 || !ago.every((n) => Number.isFinite(n) && n >= 0 && n < 1e6) || ago[0] < ago[1]) return null;
  const [from, to] = ago.map((n) => Math.max(0, sec - Math.round(n)));
  return { s, a: from, b: to, v: viewOf(p[1]) };
}

/* Слайд — до 64 букв, цифр, _ і -. Імена з Object.prototype («__proto__»,
   «constructor») — не слайди: 17.12 огляд показав, що такий «слайд» у
   кабінеті дописував поле всім обʼєктам сторінки. */
function slideOf(s) {
  return typeof s === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(s) && !(s in Object.prototype) ? s : null;
}

/** Видима частина — чотири скінченні числа в межах ±1e7, округлені; ширина й висота більші за нуль. */
function viewOf(v) {
  if (!Array.isArray(v) || v.length !== 4 || !v.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7)) return null;
  const r = v.map(Math.round);
  return r[2] > r[0] && r[3] > r[1] ? r : null;
}

const TRAIL_MAX = 400, PATH_MAX = 120;

/** Слід заходу. Дивиться туди ж (чи вигляд невідомий) — остання зупинка довшає; старше за неї вже записано. */
function stepTrail(trail, stops) {
  stops.forEach((x) => {
    const last = trail[trail.length - 1];
    if (last && last.s === x.s && (!x.v || String(last.v) === String(x.v))) last.b = Math.max(last.b, x.b);
    else if (!last || x.b >= last.b) trail.push(x);
  });
  return trail.slice(-TRAIL_MAX);
}

function trailOf(text) {
  try { const t = JSON.parse(text); return Array.isArray(t) ? t : []; } catch (e) { return []; }
}

/** Хто зайшов і на чию дошку: учень — за посиланням, репетитор — під своїм входом. */
function visitor(db, a, ctx) {
  if (a.p_token != null) return { lesson: share(db, a.p_token).lesson_id, who: 'student' };
  if (!ctx.caller || !a.p_lesson || String(a.p_lesson).length > 80) throw oops('Немає входу');
  return { lesson: String(a.p_lesson), who: 'tutor' };
}

F.visit_beat = { void: true, run(db, a, ctx) {
  const { lesson, who } = visitor(db, a, ctx);
  const t = now();
  const cur = db.one('select * from board_visits where id = ?', String(a.p_visit));
  if (!cur) {
    db.run('insert into board_visits (id, lesson_id, who, device, started_at, last_at, trail) values (?, ?, ?, ?, ?, ?, ?)',
      String(a.p_visit), lesson, who, String(a.p_device || '').slice(0, 40), t, t, JSON.stringify(stepTrail([], stopsOf(a, 0))));
  } else if (cur.lesson_id === lesson && cur.who === who &&
             new Date(cur.last_at).getTime() > Date.now() - 12 * 3600 * 1000) {
    const sec = Math.max(0, Math.round((Date.parse(t) - Date.parse(cur.started_at)) / 1000));
    db.run('update board_visits set last_at = ?, trail = ? where id = ?', t,
      JSON.stringify(stepTrail(trailOf(cur.trail), stopsOf(a, sec))), cur.id);
  }
  return null;
} };

/* ---------- розклад для Google Календаря ----------
   Кабінет кладе розклад сюди, а скрипт репетитора в Google щохвилини забирає
   його сам (gcal.js). Раніше кабінет стукав у скрипт — і тричі за три місяці
   Google закривав цю адресу для всіх, хто не ввійшов. Розклад один (рядок 1);
   код p_token знають лише кабінет і скрипт. */

const FEED_MAX = 600000;                // знаків: межа рядка SQLite — 2 МБ, а справжній розклад — десь 60 КБ

F.calendar_put = { tutor: true, void: true, run(db, a) {
  if (a.p_data == null) { db.run('delete from calendar_feed'); return; }
  const data = JSON.stringify(a.p_data);
  if (!/^[0-9a-f]{32,64}$/.test(String(a.p_token || ''))) throw oops('Код — від 32 до 64 знаків 0–9, a–f');
  if (data.length > FEED_MAX) throw oops('Завеликий розклад');
  db.run('insert into calendar_feed (id, token, sig, data, put_at) values (1, ?, ?, ?, ?) on conflict (id) do update set ' +
    'seen_at = case when token = excluded.token then seen_at end, ' +
    "seen = case when token = excluded.token then seen else '{}' end, " +
    'token = excluded.token, sig = excluded.sig, data = excluded.data, put_at = excluded.put_at',
    a.p_token, String(a.p_sig || '').slice(0, 40), data, now());
} };

/** Що скрипт каже про себе: v — версія, sig — розклад, який ліг у Google повністю, n — уроків, at — коли, note — що завадило. */
function seenOf(x) {
  const o = x && typeof x === 'object' ? x : {}, out = {};
  ['v', 'n', 'at'].forEach((k) => { if (Number.isFinite(o[k])) out[k] = o[k]; });
  ['sig', 'note'].forEach((k) => { if (typeof o[k] === 'string') out[k] = o[k].slice(0, 300); });
  return out;
}

/** Скрипт у Google: p_have — який розклад уже має; той самий удруге не веземо. */
F.calendar_pull = { table: true, run(db, a) {
  const f = db.one('select sig, data from calendar_feed where token = ?', String(a.p_token || ''));
  if (!f) throw oops('Код недійсний');
  db.run('update calendar_feed set seen_at = ?, seen = ?', now(), JSON.stringify(seenOf(a.p_seen)));
  return '{"sig":' + JSON.stringify(f.sig) + ',"data":' + (a.p_have === f.sig ? 'null' : f.data) + '}';
} };

/** Для картки в налаштуваннях: що покладено й коли Google заходив. */
F.calendar_state = { tutor: true, run(db) {
  const f = db.one('select sig, put_at, seen_at, seen from calendar_feed');
  return f ? { sig: f.sig, put_at: f.put_at, seen_at: f.seen_at, seen: JSON.parse(f.seen), now: now() } : null;
} };

/** Виконати функцію. Повертає { status, text }. */
export function rpc(db, name, args, ctx) {
  const f = F[name];
  if (!f) throw new RestError(404, 'Немає функції ' + name, 'PGRST202');
  if (f.tutor && !ctx.caller) throw new RestError(401, 'Потрібен вхід', '42501');
  const r = f.run(db, args || {}, ctx);
  if (f.void) return { status: 204, text: null };
  if (f.table) return { status: 200, text: r };
  return { status: 200, text: JSON.stringify(r === undefined ? null : r) };
}

export const FUNCTIONS = Object.keys(F);
