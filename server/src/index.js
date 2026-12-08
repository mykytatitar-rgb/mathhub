/* Сервер «Вектора» на Cloudflare.

   Воркер лише пропускає запит далі — у Durable Object «hub», де лежить уся
   база (SQLite) і живий канал дошки. Один репетитор — один hub, тож усі
   записи йдуть через одного виконавця, по черзі: два пристрої не можуть
   записати одне й те саме одночасно.

   Виняток — /functions/v1/board-latex (TeX і каліграфія): він лише чекає
   на Claude, бази не чіпає, тому виконується у воркері. */

import { DurableObject } from 'cloudflare:workers';
import { Db } from './db.js';
import { handle, whoCalls, CORS } from './app.js';
import { Realtime } from './realtime.js';
import { latex } from './latex.ts';

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = new Db(ctx.storage.sql, (fn) => ctx.storage.transactionSync(fn));
    this.rt = new Realtime(ctx);
    this.hub = {
      db: this.db,
      secret: env.JWT_SECRET,
      ownerId: () => this.db.value('select id from users order by created_at limit 1')
    };
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/realtime/v1/websocket') return this.rt.accept(request);
    return handle(request, this.hub);
  }

  webSocketMessage(ws, msg) { this.rt.message(ws, msg); }
  webSocketClose(ws) { this.rt.close(ws); }
  webSocketError(ws) { this.rt.close(ws); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.replace(/\/+$/, '') === '/functions/v1/board-latex') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      const who = await whoCalls(request, env.JWT_SECRET);
      return latex(request, env, who.caller || null);
    }
    const stub = env.HUB.get(env.HUB.idFromName('main'));
    return stub.fetch(request);
  }
};
