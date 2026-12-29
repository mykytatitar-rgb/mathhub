/* Розпізнавання дошки: що йде до постачальника і що вертається кабінету.
   Постачальник підставний — у мережу звідси нічого не йде.
   Запуск: node --test server/test/ */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latex } from '../src/latex.ts';

const LIST = 'alg.quadratic — Квадратні рівняння\ngeo.pythagoras — Теорема Піфагора\nan.log — Логарифм\nalg.lineq — Лінійні рівняння';

/** answer — що каже Gemini: текст, або {status, body}. */
async function ask(body, answer, o = {}) {
  const sent = [], was = globalThis.fetch;
  globalThis.fetch = async (url, req) => {
    sent.push({ url: String(url), body: JSON.parse(req.body) });
    if (answer.status) return new Response(JSON.stringify(answer.body), { status: answer.status });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'думаю', thought: true }, { text: answer }] } }] }));
  };
  try {
    const res = await latex(new Request('https://api.test/functions/v1/board-latex', { method: 'POST', body: JSON.stringify(body) }),
      { GEMINI_API_KEY: 'k' }, o.caller === undefined ? 'user' : o.caller);
    return { status: res.status, json: await res.json(), sent };
  } finally { globalThis.fetch = was; }
}

test('теми уроку: модель бачить картинку, клас і перелік, кабінет — лише теми з нього', async () => {
  const r = await ask({ mode: 'topics', image: 'AAAA', grade: '8 клас', topics: LIST },
    '```json\n{"topics":["geo.pythagoras","вигадана","alg.quadratic","an.log","alg.lineq"]}\n```');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.topics, ['geo.pythagoras', 'alg.quadratic', 'an.log'], 'не більше трьох, головна перша');
  assert.equal(r.json.via, 'gemini');
  const said = JSON.stringify(r.sent[0].body);
  assert.match(said, /"data":"AAAA"/);
  assert.match(said, /8 клас/);
  assert.match(said, /Теорема Піфагора/);
  assert.match(r.sent[0].body.systemInstruction.parts[0].text, /ONE lesson/);
});

test('теми уроку: не видно чи відповіли не тим — порожньо, а не помилка', async () => {
  for (const said of ['{"topics":[]}', 'не знаю', '{"topics":"alg.quadratic"}', '{"інше":1}']) {
    const r = await ask({ mode: 'topics', image: 'AAAA', topics: LIST }, said);
    assert.deepEqual([r.status, r.json.topics], [200, []], said);
  }
});

test('рукопис у слайд — як і був', async () => {
  const r = await ask({ image: 'AAAA' }, '{"lang":"uk","title":" Тема ","blocks":[{"kind":"math","tex":"x^2=4"},{"kind":"щось","tex":"1"}],"drawings":false}');
  assert.equal(r.status, 200);
  assert.deepEqual([r.json.title, r.json.blocks, r.json.via], ['Тема', [{ kind: 'math', tex: 'x^2=4' }], 'gemini']);
  assert.match(r.sent[0].body.systemInstruction.parts[0].text, /Transcribe faithfully/);
  assert.equal((await ask({ image: 'AAAA' }, '{"blocks":[]}')).status, 422);
});

test('без входу, без картинки й коли ліміт вичерпано', async () => {
  assert.equal((await ask({ mode: 'topics', image: 'AAAA', topics: LIST }, '{}', { caller: null })).status, 401);
  assert.equal((await ask({ mode: 'topics', image: '', topics: LIST }, '{}')).status, 400);
  const r = await ask({ mode: 'topics', image: 'AAAA', topics: LIST }, { status: 429, body: { error: { message: 'quota' } } });
  assert.deepEqual([r.status, r.json.error], [429, 'busy']);
});
