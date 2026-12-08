/* Живий канал дошки — той самий протокол, що й Supabase Realtime
   (Phoenix Channels поверх WebSocket), але лише трансляція: що один
   надіслав у канал уроку, те отримують інші в цьому каналі.

   Повідомлення в каналі — лише сигнал і швидкий показ (курсор, «щось
   змінилось»); правда лежить у базі. Тому сервер нічого тут не зберігає.

   Зʼєднання «присипляються» (hibernation): поки всі мовчать, Durable Object
   не працює й не витрачає добовий ліміт. Список каналів кожного зʼєднання
   лежить у його attachment, щоб пережити сон. */

const MAX_MSG = 256 * 1024;

export class Realtime {
  constructor(ctx) { this.ctx = ctx; }

  accept(request) {
    if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') {
      return new Response('Очікувалось WebSocket-зʼєднання', { status: 426 });
    }
    const pair = new WebSocketPair();
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ topics: [] });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  topicsOf(ws) {
    const a = ws.deserializeAttachment();
    return (a && Array.isArray(a.topics)) ? a.topics : [];
  }

  reply(ws, msg, response) {
    try {
      ws.send(JSON.stringify({ topic: msg.topic, event: 'phx_reply', ref: msg.ref || null,
        payload: { status: 'ok', response: response || {} } }));
    } catch (e) { /* зʼєднання вже закрите */ }
  }

  message(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.topic !== 'string') return;

    if (msg.event === 'heartbeat') return this.reply(ws, msg);

    if (msg.event === 'phx_join') {
      const topics = this.topicsOf(ws);
      if (topics.indexOf(msg.topic) < 0 && topics.length < 20) topics.push(msg.topic);
      ws.serializeAttachment({ topics });
      return this.reply(ws, msg, { postgres_changes: [] });
    }

    if (msg.event === 'phx_leave') {
      ws.serializeAttachment({ topics: this.topicsOf(ws).filter((t) => t !== msg.topic) });
      return this.reply(ws, msg);
    }

    if (msg.event === 'broadcast') {
      if (this.topicsOf(ws).indexOf(msg.topic) < 0) return;
      const out = JSON.stringify({ topic: msg.topic, event: 'broadcast', ref: null, payload: msg.payload });
      this.ctx.getWebSockets().forEach((other) => {
        if (other === ws) return;
        if (this.topicsOf(other).indexOf(msg.topic) < 0) return;
        try { other.send(out); } catch (e) { /* закрите */ }
      });
    }
  }

  close(ws) {
    try { ws.close(1000, 'bye'); } catch (e) { /* уже закрите */ }
  }
}
