-- Що навантажує базу: розміри, найбільші дошки, найважчі запити.
-- Лише читає, нічого не змінює. Результат — одна таблиця.

with rows as (
  select 0 as grp, 0::bigint as ord, 'база' as what,
         pg_size_pretty(pg_database_size(current_database())) as size,
         'статистика запитів з ' ||
           coalesce(to_char((select stats_reset from extensions.pg_stat_statements_info), 'DD.MM HH24:MI'), '?') as detail
  union all
  select * from (
    select 1, pg_total_relation_size(relid), 'таблиця ' || relname,
           pg_size_pretty(pg_total_relation_size(relid)),
           n_live_tup || ' рядків, оновлень ' || n_tup_upd || ', вставок ' || n_tup_ins || ', мертвих ' || n_dead_tup
    from pg_stat_user_tables
    where schemaname in ('public', 'storage')
    order by pg_total_relation_size(relid) desc
    limit 10) t
  union all
  select * from (
    select 2, pg_column_size(data)::bigint, 'дошка ' || board_id,
           pg_size_pretty(pg_column_size(data)::bigint),
           'rev ' || rev || ', записано ' || to_char(updated_at, 'DD.MM HH24:MI') || ', з ' || coalesce(device, '?')
    from public.boards
    order by pg_column_size(data) desc
    limit 8) b
  union all
  select * from (
    select 3, coalesce(pg_column_size(data), 0)::bigint, 'учневі ' || lesson_id,
           pg_size_pretty(coalesce(pg_column_size(data), 0)::bigint),
           'rev ' || rev || ', записано ' || to_char(updated_at, 'DD.MM HH24:MI')
    from public.shares
    order by pg_column_size(data) desc nulls last
    limit 5) s
  union all
  select * from (
    select 4, total_exec_time::bigint, 'запит ×' || calls,
           round(total_exec_time / 1000) || ' с усього, ' || round(mean_exec_time) || ' мс у сер.',
           left(regexp_replace(query, '\s+', ' ', 'g'), 160)
    from extensions.pg_stat_statements
    order by total_exec_time desc
    limit 12) q
)
select what, size, detail from rows order by grp, ord desc;
