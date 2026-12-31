/* Сценарій відео: що питаємо в моделі і як ділимо її відповідь.
   Запуск: node --test server/test/ */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latex } from '../src/latex.ts';

async function film(body, answer, caller = 'user') {
  const sent = [], was = globalThis.fetch;
  globalThis.fetch = async (url, req) => {
    sent.push(JSON.parse(req.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] }));
  };
  try {
    const res = await latex(new Request('https://api.test/functions/v1/board-latex', { method: 'POST', body: JSON.stringify({ mode: 'video', ...body }) }), { GEMINI_API_KEY: 'k' }, caller);
    return { status: res.status, json: await res.json(), sent, asked: sent[0] && sent[0].contents[0].parts[0].text };
  } finally { globalThis.fetch = was; }
}
const GOOD = '@@TITLES\n1. Чому √(a²) — це не a\n2. «Мінус, який усі гублять»\n- Корінь із квадрата\nЗайва назва\n@@HOOK\nСкільки буде корінь із мінус пʼяти в квадраті?\n**@@SCRIPT**\nКажу: Скільки буде?\nПишу: $\\sqrt{(-5)^2}$\n\nКажу: Пʼять.\nПишу: $5$\n@@DESC\nПро модуль.\n#математика #нмт';

test('назва, формат і матеріал доходять; відповідь поділено', async () => {
  const r = await film({ title: 'Корінь із квадрата', form: 'long', about: 'sqrt(a^2) = |a|' }, GOOD);
  assert.equal(r.status, 200);
  assert.match(r.asked, /Topic of the video: Корінь із квадрата/);
  assert.match(r.asked, /4 to 6 minutes/);
  assert.match(r.asked, /sqrt\(a\^2\) = \|a\|/);
  assert.deepEqual(r.json.titles, ['Чому √(a²) — це не a', 'Мінус, який усі гублять', 'Корінь із квадрата']);
  assert.equal(r.json.hook, 'Скільки буде корінь із мінус пʼяти в квадраті?');
  assert.equal(r.json.script, 'Кажу: Скільки буде?\nПишу: $\\sqrt{(-5)^2}$\n\nКажу: Пʼять.\nПишу: $5$');
  assert.equal(r.json.desc, 'Про модуль.\n#математика #нмт');
});

test('без формату — коротке; без матеріалу про нього й не згадуємо', async () => {
  const r = await film({ title: 'Дріб' }, GOOD);
  assert.match(r.asked, /YouTube Short/);
  assert.doesNotMatch(r.asked, /Material/);
});

test('без назви питати нема чого; відповідь без сценарію — не відповідь; чужих не пускаємо', async () => {
  assert.deepEqual([(await film({ title: ' ' }, GOOD)).status, (await film({ title: 'Дріб' }, 'Ось ідея')).status >= 400, (await film({ title: 'Дріб' }, GOOD, null)).status], [400, true, 401]);
});
