// Уривок ролика YouTube з тіла запиту: адресу перевіряємо, час — у межах того, що модель здужає за раз.

export type Video = { url: string; from: number; to: number };

const LONGEST = 40 * 60, USUAL = 25 * 60;        // с: довше за LONGEST не дивимось; кінця не вказано — USUAL

/** { url, from, to } з кабінету → уривок; не ролик — null. */
// deno-lint-ignore no-explicit-any
export function clip(v: any): Video | null {
  if (!v || !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(v.url)) return null;
  const from = Math.max(0, Math.floor(Number(v.from) || 0)), to = Math.floor(Number(v.to) || 0);
  return { url: v.url, from, to: Math.min(from + LONGEST, to > from ? to : from + USUAL) };
}
