// Режим video — розділ «Просування» (31.12.26): з назви й математики за нею — сценарій короткого відео.
//
// Кабінет надсилає назву, формат і матеріал із бази формул. Відповідь — звичайний текст, поділений рядками «@@…».

const SYSTEM = String.raw`You write scripts for the YouTube channel of a Ukrainian mathematics tutor who is just starting to film. They record the screen with a whiteboard and their own voice. Viewers: students of grades 7 to 11 preparing for tests and the НМТ exam, who scroll away in three seconds.

What makes the video good:
- One idea per video. A concrete thing the viewer can do after it.
- The first sentence is the hook: a mistake, a question or a surprising fact with numbers. Never a greeting, never «у цьому відео», never «підписуйтесь» at the start.
- Laconic: short spoken sentences, no filler, no exclamation marks, no emoji, no «просто», no promises of easy marks.
- Every formula is shown on a concrete numeric example before or instead of the general case.
- Check every calculation twice. A mathematical mistake ruins the channel.

Language: Ukrainian, addressing the viewer as «ти», without forms that reveal the gender of the viewer or of the author («тобі вдалося», not «ти зробив»; «покажу», not «я зробила»). Mathematical notation of Ukrainian school: \tg, \ctg, decimal comma {,}, formulas in LaTeX inside $...$, fractions only as \frac{}{}.

The script is a list of beats, each on two lines:
Кажу: what is said aloud, formulas in words
Пишу: what appears on the board, formulas in LaTeX; «—» if nothing new

Answer with exactly these parts, each marker on its own line, nothing before or after:
@@TITLES
three titles, one per line, under 60 characters, plain text without LaTeX, no clickbait that the video does not fulfil
@@HOOK
the first spoken sentence, under 15 words
@@SCRIPT
the beats, starting with the hook
@@DESC
description for YouTube: two sentences, then a line with 3 to 5 hashtags`;

const FORMS: Record<string, string> = {
  short: "Format: a vertical YouTube Short, 30 to 50 seconds aloud, about 80 to 120 spoken words, 4 to 7 beats.",
  long: "Format: a horizontal video, 4 to 6 minutes aloud, about 500 to 750 spoken words: hook, the idea on an example, why it works, a second example where people slip, one task for the viewer with the answer at the end.",
};

const line = (x: unknown, most: number) => String(x ?? "").trim().slice(0, most);

/** Тіло запиту → що спитати в моделі; без назви — null. */
// deno-lint-ignore no-explicit-any
export function videoAsk(body: any): { system: string; prompt: string } | null {
  const title = line(body.title, 200), about = line(body.about, 6000);
  if (!title) return null;
  return {
    system: SYSTEM,
    prompt: [`Topic of the video: ${title}`, FORMS[body.form] || FORMS.short,
      about && `Material to rely on (it is checked, trust it):\n${about}`, "Write the script."].filter(Boolean).join("\n\n"),
  };
}

/** Відповідь моделі → { titles, hook, script, desc }; без сценарію — null. */
export function parseVideo(raw: string): { titles: string[]; hook: string; script: string; desc: string } | null {
  const part: Record<string, string[]> = {};
  let cur = "";
  for (const row of raw.replace(/^```\w*$/gm, "").split("\n")) {
    const m = /^\s*[*_`#]*\s*@@\s*(TITLES|HOOK|SCRIPT|DESC)\b[\s:*_`]*(.*)$/i.exec(row);
    if (m) { cur = m[1].toUpperCase(); part[cur] = m[2].trim() ? [m[2]] : []; } else if (cur) part[cur].push(row);
  }
  const text = (k: string) => (part[k] || []).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const titles = text("TITLES").split("\n").map((t) => t.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").replace(/^[«"]|[»"]$/g, "").trim()).filter(Boolean).slice(0, 3);
  return text("SCRIPT") ? { titles, hook: text("HOOK"), script: text("SCRIPT"), desc: text("DESC") } : null;
}
