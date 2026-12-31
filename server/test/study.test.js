/* «Розбір»: що питаємо в моделі й як ділимо її відповідь на поняття.
   Запуск: node --test server/test/ */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latex } from '../src/latex.ts';

async function study(body, answer, caller = 'user') {
  const sent = [], was = globalThis.fetch;
  globalThis.fetch = async (url, req) => {
    sent.push(JSON.parse(req.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] }));
  };
  try {
    const res = await latex(new Request('https://api.test/functions/v1/board-latex', { method: 'POST', body: JSON.stringify({ mode: 'study', ...body }) }), { GEMINI_API_KEY: 'k' }, caller);
    const parts = sent[0] ? sent[0].contents[0].parts : [];
    return { status: res.status, json: await res.json(), sent, parts, asked: parts.length ? parts[parts.length - 1].text : '' };
  } finally { globalThis.fetch = was; }
}
const URL = 'https://www.youtube.com/watch?v=-a-9CF4IFUk';
const GOOD = String.raw`Ось розбір:
@@TITLE: Тригонометричне рівняння
**@@CONCEPT: Універсальна підстановка**
@@WHEN: 2:49:10
@@ROLE: зводить до $\tg\frac{x}{2}$
@@WHAT
Усе — через одну літеру.

Працює завжди.
@@FORMULA
$\sin x = \frac{2t}{1+t^2}$
$\cos x = \frac{1-t^2}{1+t^2}$
@@NOTE
зайве
@@CARE
$x = \pi$ губиться
@@CONCEPT: Лише назва
@@ROLE: без пояснення`;

test('ролик: уривок, рядки «@@» → поняття; незнайоме й непояснене відкинуто', async () => {
  const r = await study({ video: { url: URL, from: 10080, to: 0 } }, GOOD);
  assert.equal(r.status, 200);
  assert.deepEqual([r.parts[0].fileData.fileUri, r.parts[0].videoMetadata.startOffset, r.parts[0].videoMetadata.endOffset], [URL, '10080s', '11580s']);
  assert.match(r.asked, /from second 10080 to second 11580/);
  assert.equal(r.json.title, 'Тригонометричне рівняння');
  assert.deepEqual(r.json.items, [{ t: 'Універсальна підстановка', when: '2:49:10', role: 'зводить до $\\tg\\frac{x}{2}$', what: 'Усе — через одну літеру.\nПрацює завжди.',
    formula: '$\\sin x = \\frac{2t}{1+t^2}$\n$\\cos x = \\frac{1-t^2}{1+t^2}$', care: '$x = \\pi$ губиться' }]);
});

test('знімки, нотатка й одне поняття докладно', async () => {
  const pics = await study({ images: ['AAAA', 'BBBB', 5] }, GOOD);
  assert.deepEqual(pics.parts.map((p) => p.inlineData && p.inlineData.mimeType), ['image/jpeg', 'image/jpeg', undefined]);
  assert.match((await study({ text: 'лема Безу' }, GOOD)).asked, /The material:\n\nлема Безу/);
  const one = await study({ title: 'Теорема Безу', context: 'остача' }, '@@CONCEPT: Теорема Безу\n@@WHAT\nПро остачу.\n@@TASK\nЗнайди.\n@@ANSWER\n$5$');
  assert.match(one.asked, /The concept: Теорема Безу\n\n[^]*остача/);
  assert.doesNotMatch(one.asked, /At most 15/);
  assert.deepEqual([one.json.items[0].task, one.json.items[0].answer], ['Знайди.', '$5$']);
});

test('підказка доходить із цілими рисками; думає глибоко', async () => {
  const r = await study({ title: 'x' }, GOOD), said = r.sent[0].systemInstruction.parts[0].text;
  assert.match(said, /\\tg, \\ctg, \\arctg/);
  assert.match(said, /\\frac\{\}\{\}/);
  assert.equal(r.sent[0].generationConfig.thinkingConfig.thinkingLevel, 'HIGH');
});

test('нема чого розбирати, чужа адреса, завелике, без входу, порожня відповідь', async () => {
  const bad = [{}, { video: { url: 'https://example.com/watch?v=-a-9CF4IFUk' } }, { images: ['A'.repeat(16_000_001)] }];
  for (const body of bad) assert.equal((await study(body, GOOD)).status, 400);
  assert.equal((await study({ title: 'x' }, GOOD, null)).status, 401);
  assert.equal((await study({ title: 'x' }, 'Не знаю такого')).status, 422);
});
