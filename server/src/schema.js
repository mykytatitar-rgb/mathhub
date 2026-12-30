/* Таблиці сервера «Вектора» на Cloudflare.

   Один репетитор — один Durable Object із власною SQLite. Назви таблиць і
   стовпців ті самі, що були в Supabase: кабінет і сторінка учня ходять за
   тими самими адресами (/rest/v1/…, /storage/v1/…), змінюється лише сервер.

   Відмінності від Postgres:
   - великий текст (знімок дошки, сторінка учня, файли) не вміщається в один
     рядок SQLite (межа 2 МБ), тому лежить шматками в blobs;
   - час — текст ISO 8601 в UTC з мілісекундами, щоб порівнювався як рядок;
   - jsonb — текст JSON; сервер віддає його як є, не розбираючи. */

/* Стовпці, додані вже після першого запуску: «create table if not exists»
   у наявну таблицю їх не додасть — Db додає сам. [таблиця, стовпець, опис] */
export const LATER = [
  // де на дошці був учень (16.12.26): [{ s: слайд, a, b: секунди від входу, v: [x1, y1, x2, y2] | null }]
  ['board_visits', 'trail', "text not null default '[]'"]
];

export const SCHEMA = `
create table if not exists users (
  id         text primary key,
  email      text not null unique,
  pass       text not null,
  created_at text not null
);

create table if not exists refresh_tokens (
  token      text primary key,
  user_id    text not null,
  created_at text not null,
  revoked    integer not null default 0
);

create table if not exists blobs (
  key  text not null,
  n    integer not null,
  part blob not null,
  primary key (key, n)
);

create table if not exists objects (
  bucket     text not null,
  name       text not null,
  type       text not null default 'application/octet-stream',
  size       integer not null default 0,
  updated_at text not null,
  primary key (bucket, name)
);

create table if not exists records (
  kind       text not null,
  id         text not null,
  data       text not null,
  rev        integer not null default 1,
  deleted    integer not null default 0,
  updated_at text not null,
  device     text,
  primary key (kind, id)
);
create index if not exists records_updated on records (updated_at, kind, id);

create table if not exists boards (
  board_id   text primary key,
  rev        integer not null default 1,
  size       integer not null default 0,
  hidden     text not null default '[]',
  items      integer not null default 0,
  slides     integer not null default 0,
  updated_at text not null,
  device     text
);

create table if not exists board_ops (
  id     integer primary key autoincrement,
  board  text not null,
  op     text not null,
  author text not null default 'tutor',
  at     text not null,
  t      text,
  s      text,
  item   text,
  sl_hidden integer not null default 0
);
create index if not exists board_ops_board on board_ops (board, id);
create index if not exists board_ops_item on board_ops (board, item, t, author);

create table if not exists shares (
  token      text primary key,
  lesson_id  text not null,
  title      text,
  can_write  integer not null default 1,
  revoked    integer not null default 0,
  has_data   integer not null default 0,
  rev        integer not null default 0,
  updated_at text not null,
  created_at text not null
);

create table if not exists share_contributions (
  id         integer primary key autoincrement,
  token      text not null,
  kind       text not null,
  payload    text not null,
  merged     integer not null default 0,
  created_at text not null
);
create index if not exists contrib_token on share_contributions (token, id);

create table if not exists portals (
  token      text primary key,
  student_id text not null unique,
  pin        text,
  fails      integer not null default 0,
  revoked    integer not null default 0,
  data       text,
  rev        integer not null default 0,
  updated_at text not null,
  created_at text not null
);

create table if not exists state (
  id         text primary key,
  rev        integer not null default 0,
  data       text not null,
  device     text,
  updated_at text not null
);

create table if not exists snapshots (
  id         integer primary key autoincrement,
  rev        integer not null,
  data       text not null,
  device     text,
  created_at text not null
);

create table if not exists client_log (
  id     integer primary key autoincrement,
  at     text not null,
  kind   text not null,
  msg    text not null,
  detail text,
  build  text,
  device text,
  page   text
);
create index if not exists client_log_at on client_log (at);

create table if not exists manim_jobs (
  id         text primary key,
  title      text not null default '',
  code       text not null,
  quality    text not null default 'm',
  status     text not null default 'queued',
  video_key  text,
  error      text,
  created_at text not null,
  updated_at text not null
);

create table if not exists board_visits (
  id         text primary key,
  lesson_id  text not null,
  who        text not null,
  device     text not null default '',
  started_at text not null,
  last_at    text not null,
  trail      text not null default '[]'
);
create index if not exists board_visits_time on board_visits (started_at);

create table if not exists calendar_feed (
  id      integer primary key,
  token   text not null,
  sig     text not null,
  data    text not null,
  put_at  text not null,
  seen_at text,
  seen    text not null default '{}'
);

create table if not exists kv (
  k text primary key,
  v text not null
);
`;
