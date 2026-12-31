/* Наставник: що модель знає про людину і що з її відповіді бачить кабінет.
   Запуск: node --test server/test/ */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latex } from '../src/latex.ts';

async function talk(body, answer, caller = 'user') {
  const sent = [], was = globalThis.fetch;
  globalThis.fetch = async (url, req) => {
    sent.push(JSON.parse(req.body));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] }));
  };
  try {
    const res = await latex(new Request('https://api.test/functions/v1/board-latex', { method: 'POST', body: JSON.stringify({ mode: 'mentor', ...body }) }), { GEMINI_API_KEY: 'k' }, caller);
    return { status: res.status, json: await res.json(), sent, asked: sent[0] && sent[0].contents[0].parts[0].text, told: sent[0] && sent[0].systemInstruction.parts[0].text };
  } finally { globalThis.fetch = was; }
}
const LOG = [{ who: 'mentor', t: 'Що тебе тримає?' }, { who: 'me', t: 'Боюсь камери' }];

test('модель бачить памʼять, кроки, справи й розмову — у цьому порядку розмови', async () => {
  const r = await talk({ log: LOG, facts: ['Мріє про канал'], steps: [{ t: 'Записати відео', st: '' }, { t: 'Прочитати тему', st: 'done', on: '2026-12-30' }], life: ['Уроків за 7 днів: 12'], now: '2026-12-31, четвер, 14:05', manner: 'wait' }, 'Страх — це нормально.');
  assert.equal(r.status, 200);
  assert.equal(r.json.text, 'Страх — це нормально.');
  assert.match(r.asked, /1\. Мріє про канал/);
  assert.match(r.asked, /\[open\] Записати відео\n- \[done\] Прочитати тему \(2026-12-30\)/);
  assert.match(r.asked, /Уроків за 7 днів: 12/);
  assert.match(r.asked, /четвер, 14:05/);
  assert.match(r.asked, /Mentor: Що тебе тримає\?\nPerson: Боюсь камери/);
  assert.match(r.asked, /Reply to the last message/);
  assert.match(r.told, /you wait/);
  assert.match(r.told, /7333/);
  assert.match(r.told, /\\frac\{\}\{\}/, 'риски формул доходять до моделі');
  assert.equal(r.sent[0].generationConfig.responseMimeType, undefined, 'відповідь — звичайним текстом');
});

test('службові рядки — окремо від тексту', async () => {
  const r = await talk({ log: LOG }, 'Почни з малого.\n\nДві хвилини.\n@@REMEMBER: Боїться камери\n@@STEP: Записати 2 хвилини на телефон\n**@@FORGET: 3**\n@@REMEMBER: Любить геометрію\n@@REMEMBER:\n@@FORGET: два');
  assert.deepEqual([r.json.text, r.json.remember, r.json.step, r.json.forget], ['Почни з малого.\n\nДві хвилини.', ['Боїться камери', 'Любить геометрію'], 'Записати 2 хвилини на телефон', [3]]);
});

test('оцінка потенціалу: модель бачить свою попередню й може її змінити', async () => {
  const r = await talk({ log: LOG, portrait: [{ side: 'strong', t: 'Доводить почате до кінця — 27 справ' }, { side: 'grow', t: 'Відкладає камеру' }, { side: 'інше', t: 'x' }] },
    'Бачу.\n@@STRONG: Помічає, де учень губиться — розповідь про урок\n@@GROW: Чекає ідеалу — третє «не готово»\n@@REVISE: 2\n@@REVISE: ні\n@@GROW:');
  assert.match(r.asked, /1\. \[strong\] Доводить почате до кінця — 27 справ\n2\. \[grow\] Відкладає камеру\n3\. \[grow\] x/);
  assert.deepEqual([r.json.text, r.json.portrait, r.json.revise], ['Бачу.', [{ side: 'strong', t: 'Помічає, де учень губиться — розповідь про урок' }, { side: 'grow', t: 'Чекає ідеалу — третє «не готово»' }], [2]]);
  assert.match((await talk({ log: LOG }, 'x')).asked, /Your assessment of their potential: nothing yet/);
});

test('сам відкриває день; без слів людини й без відкриття — не питаємо', async () => {
  const r = await talk({ open: true, log: [] }, 'Сьогодні останній день року.');
  assert.match(r.asked, /Open the day yourself/);
  assert.match(r.told, /you lead/, 'невідома манера — веде сам');
  assert.equal((await talk({ log: [] }, 'x')).status, 400);
  assert.equal((await talk({ log: [LOG[0]] }, 'x')).status, 400);
  assert.equal((await talk({ log: LOG }, '@@STEP: щось')).status, 422, 'самі службові рядки — не відповідь');
  const anon = await talk({ log: LOG }, 'x', null);
  assert.deepEqual([anon.status, anon.sent.length], [401, 0]);
});

test('довга розмова й довга памʼять не ростуть без міри: лишається останнє', async () => {
  const log = Array.from({ length: 90 }, (_, i) => ({ who: i % 2 ? 'me' : 'mentor', t: 'слово' + i + '.' }));
  const r = await talk({ log, facts: Array.from({ length: 200 }, (_, i) => 'факт' + i + '.') }, 'так');
  assert.ok(!r.asked.includes('слово49.') && r.asked.includes('слово50.') && r.asked.includes('слово89.'));
  assert.ok(!r.asked.includes('факт119.') && r.asked.includes('факт120.') && r.asked.includes('80. факт199.'));
});
