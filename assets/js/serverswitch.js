/* Переїзд на інший сервер (08.12.2026: Supabase → Cloudflare).

   Пристрій памʼятає, з яким сервером обмінювався (mathhub.server). Щойно
   адреса в cloudconfig.js інша, позначки «що сервер уже знає» стають
   неправдою, бо новий сервер порожній. Тут вони стираються, а з ними й
   вхід: старого ключа сесії новий сервер не прийме.

   Дані (учні, уроки, дошки) не чіпаються. Що кому переносити, вирішують
   самі обміни:
     • записи — RecSync.migrate везе лише те, чого сервер ще не має;
     • дошки — BoardOps знає, з яким сервером знайома кожна дошка (_sync.srv);
       дошку, яку сервер уже має від іншого пристрою, бере звідти. */

(function () {
  'use strict';

  var KEY = 'mathhub.server';
  var cfg = window.CLOUD_CONFIG || {};
  var url = (cfg.url || '').replace(/\/+$/, '');
  if (!url) return;

  var was = null;
  try { was = localStorage.getItem(KEY); } catch (e) { return; }
  if (was === url) return;

  var STALE = [
    'mathhub.auth', 'mathhub.cloud',
    'mathhub.rec.since', 'mathhub.rec.hash', 'mathhub.rec.migrated', 'mathhub.rec.kinds',
    'mathhub.ops.base', 'mathhub.boards.verified', 'mathhub.boards.pending',
    'mathhub.imgcloud', 'mathhub.img.toobig', 'mathhub.sharedimgs',
    'mathhub.journal.buf', 'mathhub.journal.seen', 'mathhub.journal.checked'
  ];

  // синхронно: cloud.js, що йде слідом, не має побачити старий вхід
  STALE.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  try { localStorage.setItem(KEY, url); } catch (e) {}

  // те саме у великому сховищі (IndexedDB), щойно воно відкриється
  if (window.Disk && Disk.ready) {
    Disk.ready(function () { STALE.forEach(function (k) { try { Disk.remove(k); } catch (e) {} }); });
  }

  window.ServerSwitch = { from: was, to: url };
})();
