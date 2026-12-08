/* Живий канал: учень і репетитор в одному каналі уроку бачать одне одного,
   чужий канал — ні, сам собі повідомлення не отримуєш. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Realtime } from '../src/realtime.js';

function room() {
  const sockets = [];
  const ctx = { getWebSockets: () => sockets };
  const rt = new Realtime(ctx);
  const join = () => {
    const ws = { got: [], att: { topics: [] },
      send(m) { this.got.push(JSON.parse(m)); },
      serializeAttachment(a) { this.att = a; },
      deserializeAttachment() { return this.att; } };
    sockets.push(ws);
    return ws;
  };
  const say = (ws, topic, event, payload, ref) => rt.message(ws, JSON.stringify({ topic, event, payload, ref: ref || '1' }));
  return { rt, join, say };
}

test('трансляція в каналі уроку', () => {
  const r = room();
  const tutor = r.join(), student = r.join(), stranger = r.join();
  r.say(tutor, 'realtime:vektor-tok1', 'phx_join', {}, '1');
  r.say(student, 'realtime:vektor-tok1', 'phx_join', {}, '2');
  r.say(stranger, 'realtime:vektor-other', 'phx_join', {}, '3');
  assert.equal(tutor.got[0].event, 'phx_reply');
  assert.equal(tutor.got[0].payload.status, 'ok');

  r.say(tutor, 'realtime:vektor-tok1', 'broadcast', { type: 'broadcast', event: 'cur', payload: { x: 1 } });
  const last = student.got[student.got.length - 1];
  assert.equal(last.event, 'broadcast');
  assert.deepEqual(last.payload, { type: 'broadcast', event: 'cur', payload: { x: 1 } });
  assert.equal(tutor.got.length, 1, 'собі не відлунює');
  assert.equal(stranger.got.length, 1, 'чужий канал нічого не отримав');

  r.say(student, 'phoenix', 'heartbeat', {}, '9');
  assert.equal(student.got[student.got.length - 1].ref, '9');

  r.say(student, 'realtime:vektor-tok1', 'phx_leave', {});
  const before = student.got.length;
  r.say(tutor, 'realtime:vektor-tok1', 'broadcast', { type: 'broadcast', event: 'cur', payload: {} });
  assert.equal(student.got.length, before, 'після виходу з каналу — тиша');
});

test('у канал, до якого не приєднався, писати не можна', () => {
  const r = room();
  const a = r.join(), b = r.join();
  r.say(b, 'realtime:vektor-x', 'phx_join', {});
  r.say(a, 'realtime:vektor-x', 'broadcast', { type: 'broadcast', event: 'e', payload: {} });
  assert.equal(b.got.length, 1, 'лише відповідь на приєднання');
});
