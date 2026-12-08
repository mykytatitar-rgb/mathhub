/* Сервер «Вектора».

   З 08.12.2026 — власний сервер на Cloudflare (теку server/ у репозиторії,
   викладається командою npx wrangler deploy). Supabase залишився позаду:
   безкоштовний тариф заблокував проєкт за перевищену квоту трафіку.

   Сервер розмовляє тією ж мовою, що й Supabase (/auth/v1, /rest/v1,
   /storage/v1, /realtime/v1), тому решта коду про переїзд не знає.

   Змінили адресу — serverswitch.js сам скине вхід і позначки «що вже на
   сервері», а обміни перенесуть дані на новий сервер.

   anonKey — лише ярлик, який шлеться в заголовку apikey за звичкою
   Supabase; новий сервер його не перевіряє, доступ вирішує вхід. */

window.CLOUD_CONFIG = {
  url: 'https://vektor-api.mykytatitar.workers.dev',
  anonKey: 'sb_publishable_QnaXu7Prui_8orIhc7eWRA_82NAxUPc'
};
