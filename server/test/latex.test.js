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

test('аркуш зі знімків: усі знімки йдуть у порядку, рядки вертаються', async () => {
  const r = await ask({ mode: 'sheet', images: ['AAAA', 'BBBB'], note: 'коротше' }, String.raw`{"lines":["# Модуль","$$ \\frac{1}{2} $$",5,"! $a \\ge 2$"]}`.replaceAll('\\\\', '\\\\'));
  assert.deepEqual([r.status, r.json.lines], [200, ['# Модуль', String.raw`$$ \frac{1}{2} $$`, String.raw`! $a \ge 2$`]]);
  const parts = r.sent[0].body.contents[0].parts;
  assert.deepEqual(parts.slice(0, 2).map((p) => p.inlineData), [{ mimeType: 'image/jpeg', data: 'AAAA' }, { mimeType: 'image/jpeg', data: 'BBBB' }]);
  assert.match(parts[2].text, /коротше/);
  assert.equal(r.sent[0].body.generationConfig.mediaResolution, undefined);
});

test('аркуш: риска, яку модель забула подвоїти, не губиться', async () => {
  const r = await ask({ mode: 'sheet', images: ['AAAA'] }, String.raw`{"lines":["$$ \frac{1}{2} \le \sqrt{x} \ne \beta \right) \text{а} \underline{b} $$"]}`);
  assert.deepEqual(r.json.lines, [String.raw`$$ \frac{1}{2} \le \sqrt{x} \ne \beta \right) \text{а} \underline{b} $$`]);
});

test('аркуш із ролика: уривок, рідкі кадри, висока якість', async () => {
  const video = { url: 'https://www.youtube.com/watch?v=abcdefghi-_', from: 10080, to: 11460 };
  const r = await ask({ mode: 'sheet', video }, '{"lines":["# Т","$$ x $$"]}');
  const { contents: [{ parts }], generationConfig } = r.sent[0].body;
  assert.deepEqual(parts[0], { fileData: { fileUri: video.url }, videoMetadata: { startOffset: '10080s', endOffset: '11460s', fps: 0.109 } });
  assert.equal(generationConfig.mediaResolution, 'MEDIA_RESOLUTION_HIGH');
  const meta = async (from, to) => (await ask({ mode: 'sheet', video: { url: video.url, from, to } }, '{"lines":["x"]}')).sent[0].body.contents[0].parts[0].videoMetadata;
  assert.deepEqual(await meta(60, 0), { startOffset: '60s', endOffset: '1560s', fps: 0.1 }, 'кінця не вказано — 25 хвилин');
  assert.deepEqual(await meta(60, 90), { startOffset: '60s', endOffset: '90s', fps: 1 }, 'короткий — кадр на секунду');
  assert.deepEqual((await meta(0, 99999)).endOffset, '2400s', 'не довше за 40 хвилин');
});

test('аркуш: чужа адреса, нічого не надіслали, порожня відповідь', async () => {
  for (const video of [{ url: 'https://example.com/watch?v=abcdefghijk' }, { url: 'https://www.youtube.com/watch?v=abcdefghijk&x=1' }, null]) {
    const r = await ask({ mode: 'sheet', video }, '{"lines":["x"]}');
    assert.deepEqual([r.status, r.sent.length], [400, 0]);
  }
  assert.equal((await ask({ mode: 'sheet', images: ['A'.repeat(16_000_001)] }, '{}')).status, 400);
  for (const said of ['{"lines":[]}', 'не бачу', '{"lines":"x"}']) assert.equal((await ask({ mode: 'sheet', images: ['AAAA'] }, said)).status, 422, said);
});

test('без входу, без картинки й коли ліміт вичерпано', async () => {
  assert.equal((await ask({ mode: 'topics', image: 'AAAA', topics: LIST }, '{}', { caller: null })).status, 401);
  assert.equal((await ask({ mode: 'topics', image: '', topics: LIST }, '{}')).status, 400);
  const r = await ask({ mode: 'topics', image: 'AAAA', topics: LIST }, { status: 429, body: { error: { message: 'quota' } } });
  assert.deepEqual([r.status, r.json.error], [429, 'busy']);
});
