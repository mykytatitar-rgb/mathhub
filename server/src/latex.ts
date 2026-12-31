// Рукопис на дошці → друкований слайд LaTeX Beamer.
//
// Кабінет надсилає сюди картинку виділеного на дошці (PNG), розпізнавач
// читає рукописне й повертає зміст слайда: заголовок і блоки (текст,
// формули, пункти). Сам слайд — картинку й файл .tex — збирає вже браузер.
//
// Розпізнавач обирається за тим, який ключ лежить у секретах Supabase:
//   ANTHROPIC_API_KEY — Claude (платно, найточніше читає почерк);
//   GEMINI_API_KEY    — Gemini Flash від Google (безкоштовний рівень із
//                       лімітами; Google може використовувати надіслане
//                       для покращення своїх продуктів).
// Лежать обидва — працює Claude, а якщо він не відповів (скажімо,
// скінчились кошти), виручає Gemini.
//
// Ключі лежать лише тут і в браузер не потрапляють ніколи. Викликати
// функцію може тільки той, хто увійшов у кабінет: токен входу перевіряємо
// самі, навіть якщо шлюз Supabase перевірку JWT уже зробив.

import Anthropic from "@anthropic-ai/sdk";
import { mentorAsk, parseMentor } from "./mentor.ts";
import { parseVideo, videoAsk } from "./video.ts";
import { parseStudy, studyAsk } from "./study.ts";
import { clip, type Video } from "./clip.ts";

// Секрети воркера (ANTHROPIC_API_KEY, GEMINI_API_KEY, GEMINI_MODEL) — ставляться на кожен запит.
let ENV: Record<string, string | undefined> = {};

const ALLOWED_ORIGINS = [
  "https://mathhub-7dw.pages.dev",
  "http://localhost:8765",
];

function cors(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

const SYSTEM = `You transcribe a photo of a maths tutor's whiteboard into the content of one LaTeX Beamer slide.

The image shows a selection from a digital whiteboard: handwritten text and mathematics (mostly Ukrainian, sometimes English or Russian), possibly with hand-drawn diagrams.

Transcribe faithfully:
- Keep the original language, wording, order and line structure. Do not translate, summarise, solve, complete or correct anything — if the handwriting contains a mistake, keep the mistake.
- Write every formula in standard LaTeX that MathJax understands (amsmath, amssymb). Use Ukrainian school notation as written (tg, ctg, lg): write \\tg, \\ctg, \\lg.
- If a symbol is truly illegible, write your best reading; never invent extra content.
- Letters: Ukrainian school mathematics writes variables and coefficients with LATIN letters (a, b, c, k, m, n, p, q, x, y, z). Handwritten cursive a, b, c, k often look like α, β, γ, κ — read them as Latin a, b, c, k. Use a Greek letter only when the glyph is unmistakably Greek (α with a crossing tail, β with a long descender, π, φ, Δ, Σ, ω) or the context demands it (an angle named α, π in trigonometry). Typical patterns: ax^2 + bx + c, y = kx + b, D = b^2 - 4ac.
- When two readings are possible, choose the one that makes standard mathematical sense.

Return only a JSON object, no prose and no code fences, with this shape:
{
  "lang": "uk" | "en" | "ru",
  "title": string,
  "blocks": [ { "kind": "text" | "math" | "item" | "figure", "tex": string } ],
  "drawings": boolean
}

- "title": a short slide title only if the board clearly has a heading; otherwise "".
- "text": a line of prose; inline mathematics goes inside $...$.
- "math": one displayed formula or a chain of equalities, LaTeX without $ delimiters. For several aligned lines use \\begin{aligned} ... \\end{aligned} with \\\\ between lines.
- "item": one bullet or numbered point; inline mathematics inside $...$.
- "figure": a hand-drawn graph, diagram or geometric drawing that cannot be written as text; "tex" is a short description of it in the board's language.
- "drawings": true if there is at least one "figure" block.`;

const PROMPT = "Transcribe this board selection into the slide JSON.";

type Block = { kind: string; tex: string };
type Slide = { lang: string; title: string; blocks: Block[]; drawings: boolean };

function parseSlide(text: string): Slide | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const raw = JSON.parse(text.slice(start, end + 1));
    const kinds = ["text", "math", "item", "figure"];
    const blocks: Block[] = Array.isArray(raw.blocks)
      ? raw.blocks
        .filter((b: Block) => b && kinds.includes(b.kind) && typeof b.tex === "string" && b.tex.trim())
        .map((b: Block) => ({ kind: b.kind, tex: b.tex.trim() }))
      : [];
    return {
      lang: ["uk", "en", "ru"].includes(raw.lang) ? raw.lang : "uk",
      title: typeof raw.title === "string" ? raw.title.trim() : "",
      blocks,
      drawings: !!raw.drawings || blocks.some((b) => b.kind === "figure"),
    };
  } catch {
    return null;
  }
}

// Помилка розпізнавача з кодом, який кабінет перекладає людською мовою.
// detail — що саме сказав постачальник: кабінет показує це в повідомленні,
// щоб причину було видно одразу, без журналів Supabase.
class RecognizerError extends Error {
  code: string;
  status: number;
  detail: string;
  constructor(code: string, status: number, detail = "") {
    super(code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

function envGet(k: string): string | undefined { return ENV[k]; }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* Що прочитати й на що відповісти. video — уривок ролика YouTube: його вміє
   дивитись лише Gemini (адресу бере сам Google, нічого не качаємо). */
// solve — розвʼязати чи порадити, а не переписати в JSON: думати глибше, відповідати простим текстом
type Ask = { system: string; prompt: string; images: string[]; mime?: string; video?: Video; solve?: boolean };

async function viaClaude({ system, prompt, images, mime }: Ask): Promise<string> {
  const client = new Anthropic({ apiKey: envGet("ANTHROPIC_API_KEY") });
  try {
    const response = await client.beta.messages.create({
      /* Переписати рукопис (TeX, каліграфія) — не задача на роздуми, а
         посеред уроку чекати не можна: Opus із середніми міркуваннями
         відповідав по хвилині. Sonnet із короткими — за секунди; Opus —
         запасний, якщо Sonnet недоступний. */
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-06-01"],
      fallbacks: [{ model: "claude-opus-5" }],
      output_config: { effort: "low" },
      system,
      messages: [{
        role: "user",
        content: [
          // deno-lint-ignore no-explicit-any
          ...images.map((data) => ({ type: "image", source: { type: "base64", media_type: mime || "image/png", data } }) as any),
          { type: "text", text: prompt },
        ],
      }],
    });
    if (response.stop_reason === "refusal") throw new RecognizerError("refusal", 422);
    return response.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("\n");
  } catch (error) {
    if (error instanceof RecognizerError) throw error;
    if (error instanceof Anthropic.AuthenticationError) throw new RecognizerError("bad-key", 503, "Claude");
    if (error instanceof Anthropic.RateLimitError) throw new RecognizerError("busy", 429, "Claude");
    if (error instanceof Anthropic.APIError) {
      console.error("anthropic", error.status, error.message);
      throw new RecognizerError("api", 502, `Claude ${error.status}: ${error.message}`.slice(0, 300));
    }
    throw error;
  }
}

// Найновіша стабільна Flash, а якщо Google її вже прибрав чи перейменував —
// старша, що точно є на безкоштовному рівні. GEMINI_MODEL у секретах
// дозволяє задати свою, не чіпаючи коду.
function geminiModels() { return [envGet("GEMINI_MODEL") || "gemini-3.8-flash", "gemini-2.5-flash"]; }
const GEMINI_BLOCKED = ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "IMAGE_SAFETY", "RECITATION"];

type GeminiPart = { text?: string; thought?: boolean };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function googleMessage(body: any): string {
  const e = body && body.error;
  return String((e && (e.message || e.status)) || JSON.stringify(body)).slice(0, 240);
}

/* Google часто відповідає «модель перевантажена» (503) — тоді ще раз за
   мить, а далі запасна модель. Вичерпаний ліміт однієї моделі (429) — теж
   привід спробувати іншу: квоти в них окремі. Що саме сказав Google,
   повертаємо кабінету, щоб причину було видно одразу. */
const FRAMES = 150;      // стільки кадрів із ролика досить, щоб побачити кожен рядок, і вміщається в безкоштовний ліміт

function geminiVideo({ url, from, to }: Video) {
  return {
    fileData: { fileUri: url },
    videoMetadata: { startOffset: `${from}s`, endOffset: `${to}s`, fps: Math.min(1, Math.round(1000 * FRAMES / (to - from)) / 1000) },
  };
}

/* У режимі JSON моделі гублять риски формул («\\le» → «le»), тож solve його не просить.
   thinkingLevel знають лише моделі від третьої. */
function geminiConfig(model: string, { solve, video }: Ask) {
  return {
    ...(solve ? {} : { responseMimeType: "application/json" }),
    ...(solve && !/gemini-[12]\b/.test(model) ? { thinkingConfig: { thinkingLevel: "HIGH" } } : {}),
    // дрібний рукопис із ролика читається лише у високій якості кадру
    ...(video ? { mediaResolution: "MEDIA_RESOLUTION_HIGH" } : {}),
  };
}

async function viaGemini(ask: Ask): Promise<string> {
  const { system, prompt, images, mime, video } = ask, key = envGet("GEMINI_API_KEY")!;
  const tried: Record<string, string> = {};    // остання відповідь кожної моделі
  let limited = false;
  for (const model of geminiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{
              role: "user",
              parts: [
                ...(video ? [geminiVideo(video)] : []),
                ...images.map((data) => ({ inlineData: { mimeType: mime || "image/png", data } })),
                { text: prompt },
              ],
            }],
            generationConfig: geminiConfig(model, ask),
          }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = googleMessage(body);
        console.error("gemini", model, res.status, msg);
        tried[model] = `${model} ${res.status}: ${msg}`;
        if (res.status >= 500 && attempt === 0) { await sleep(1500); continue; }
        if (res.status >= 500 || res.status === 404) break;          // до наступної моделі
        if (res.status === 429) { limited = true; break; }
        if (/API[_ ]key/i.test(msg)) throw new RecognizerError("bad-key", 503, `Gemini: ${msg}`);
        throw new RecognizerError("api", 502, `Gemini ${res.status}: ${msg}`);
      }
      if (body.promptFeedback?.blockReason) throw new RecognizerError("refusal", 422);
      const cand = body.candidates?.[0];
      if (!cand) throw new RecognizerError("empty", 422);
      if (GEMINI_BLOCKED.includes(cand.finishReason)) throw new RecognizerError("refusal", 422);
      return ((cand.content?.parts || []) as GeminiPart[])
        .filter((p) => p.text && !p.thought)     // міркування моделі — не відповідь
        .map((p) => p.text)
        .join("\n");
    }
  }
  const detail = Object.values(tried).join(" · ").slice(0, 400);
  if (limited) throw new RecognizerError("busy", 429, detail);
  throw new RecognizerError("api", 502, detail);
}

/* Хто розпізнав і за скільки — кабінету: «довго й криво» буває тоді,
   коли Claude збився і виручав Gemini, а звідси цього не видно. */
type Read = { text: string; via: string; ms: number; fallback?: string };

async function read(ask: Ask): Promise<Read> {
  const started = Date.now();
  const done = (text: string, via: string, fallback?: string) => ({ text, via, ms: Date.now() - started, fallback });
  if (!envGet("ANTHROPIC_API_KEY") || (ask.video && envGet("GEMINI_API_KEY"))) return done(await viaGemini(ask), "gemini");
  if (ask.video) throw new RecognizerError("no-key", 503);
  try {
    return done(await viaClaude(ask), "claude");
  } catch (error) {
    if (!envGet("GEMINI_API_KEY")) throw error;
    console.error("claude failed, trying gemini", error);
    const why = error instanceof RecognizerError
      ? `${error.code}${error.detail ? ": " + error.detail : ""}`
      : String(error).slice(0, 200);
    return done(await viaGemini(ask), "gemini", why);
  }
}

/* ============================================================
   Режим topics — що проходили на уроці: шматки дошки, написані на
   одному уроці (image), і теми карти «id — назва» рядками (topics).
   Відповідь — { topics: [id, …] }, головна перша; порожньо — не видно.
   ============================================================ */

const TOPICS_SYSTEM = `You see what a maths tutor and one student wrote on a shared whiteboard during ONE lesson: several fragments of the board in the order they were written, possibly with pasted screenshots of problems. The handwriting is Ukrainian, English or Russian.

Decide what the lesson was about and pick the matching topics from the tutor's list.

- Judge by what is actually being solved: the problem statements, formulas, methods and drawings. Routine arithmetic inside a longer solution is not a topic.
- Pick 1 to 3 topics, the main one first. Prefer the most specific topic that fits; add a second or third only if the lesson clearly covered it too.
- Use only ids from the list, exactly as written.
- If the picture does not show enough to tell, return an empty list. Do not guess from the student's grade alone.

Return only a JSON object: {"topics": ["id", ...]}`;

function parseTopics(text: string, list: string): string[] {
  const known = new Set(list.split("\n").map((line) => line.split(" — ")[0].trim()));
  try {
    const raw = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return (Array.isArray(raw.topics) ? raw.topics : []).filter((id: string) => known.has(id)).slice(0, 3);
  } catch {
    return [];
  }
}

/* ============================================================
   Режим sheet — розвʼязання аркушем: знімки (images, JPEG) чи уривок
   ролика (video) → { lines: [рядки аркуша] }; потім ті самі рядки ще раз
   (draft; faults — що не сходиться за числами) — модель розвʼязує задачу
   наново й виправляє чернетку. Види рядків читає й малює
   assets/js/sheet.js — тут вони лише описані моделі.
   ============================================================ */

/* String.raw обовʼязковий: у звичайному рядку «\le» стає «le», а «\frac» — сміттям, і
   модель вчиться з підказки писати так само (29.12.26 на дошку лягло «xle − 1»). */
const SHEET_SYSTEM = String.raw`You turn a worked maths problem into a clean, laconic solution sheet for a Ukrainian maths tutor's whiteboard. The source is screenshots, photos of handwriting, or a fragment of a video lesson, in Ukrainian, Russian or English.

Style: a white squared sheet with one bold heading, the problem statement, then almost only formulas, one step per line, the way a careful teacher writes on the board. No sentences where a formula is enough. No greetings, no commentary. Write all words in Ukrainian, in your own short wording; never copy the author's speech.

Correctness comes first. Solve the problem yourself, compare with the source, and check every line: signs when a modulus or brackets open, every condition of every case, every boundary point (is it included?), the final answer. If the source has a slip, write the correct step. If the source shows only the problem, write the whole solution. Do not mention the source, the author or the mistakes.

Return only the lines of the sheet as plain text: no JSON, no code fences, nothing before or after. Each line is of one of these kinds:

# Рівняння з параметром
    heading, the first line of the first sheet, 2 to 5 words
Знайти $a$, при яких рівняння має 2 розв'язки.
    a line of text, mathematics inside $...$; under 70 characters
$$ a|x+1| + (1-a)|x-1| + 2 = 0 $$
    one displayed formula; EVERY line that is only a formula is written this way
[x \ge 2] x - 2 = ax + 1
    a case: its condition in square brackets, then the first formula of this case, both LaTeX without $; the $$ lines after it continue this case
! $a \ge 2$
    the result of a case or of the problem, drawn in a red frame; only for what matters
(гілки: $2a-1=0$ // $0 \cdot x = -3$ — немає || $2a-1 \ne 0$ // $x = \frac{3}{1-2a}$)
    two or three branches drawn with arrows under the formula above; " || " separates branches, " // " separates lines inside a branch; every branch starts with its condition
(вісь x: -1; 1 | -- +- ++)
    a number line: the variable, points in increasing order separated by ";", then the signs on each interval, one group per interval, one sign per expression
(вісь a: -1; 2 | (-\infty; -1] \cup (2; +\infty) | $x = \frac{3}{1-2a}$)
    a number line with shaded intervals and one label on the left; infinity is never one of the points
---
    starts a new sheet

Rules:
- Formulas are LaTeX with backslashes. Fractions only as \frac{}{}, never with a slash. A system is \begin{cases} ... \\ ... \end{cases} inside one formula. Cancelled terms: \cut{ax}. Use < and > as they are.
- Show every step a student needs: opening the modulus or brackets, collecting terms, the equation solved for the unknown, the condition of the case written for the root, how that inequality is solved (common fraction, then a number line), the result in a frame. Do not jump from the equation to the result.
- A number line follows the inequality it solves. To compare several conditions on the same variable write consecutive "вісь" lines, one condition each, with THE SAME full list of points in all of them; they are drawn one under another. Never put several roots into one label.
- One sheet holds one stage and is well filled, 7 to 12 lines: the statement with the first case, then each further case, then the conclusion. At most 6 sheets; a simple problem is one sheet. Only the first sheet has the statement. Do not repeat the heading on later sheets.
- The very last line is the answer: ! Відповідь: $...$

A complete sheet for another problem, to show the level of detail (never copy its content):

=== EXAMPLE ===
# Модуль і параметр
Знайти $a$, при яких рівняння має рівно 1 розв'язок.
$$ |x-2| = ax + 1 $$
(вісь x: 2 | - +)
[x \ge 2] x - 2 = ax + 1
$$ (1-a)x = 3 $$
(гілки: $1-a=0$ // $0 \cdot x = 3$ — немає || $1-a \ne 0$ // $x = \frac{3}{1-a}$)
$$ \frac{3}{1-a} \ge 2 $$
$$ \frac{3 - 2 + 2a}{1-a} \ge 0 $$
(вісь a: -\frac{1}{2}; 1 | [-\frac{1}{2}; 1) | $\frac{2a+1}{1-a} \ge 0$)
! $a \in [-\frac{1}{2}; 1)$
---
[x < 2] -x + 2 = ax + 1
$$ (a+1)x = 1 $$
(гілки: $a+1=0$ // $0 \cdot x = 1$ — немає || $a+1 \ne 0$ // $x = \frac{1}{a+1}$)
$$ \frac{1}{a+1} < 2 $$
$$ \frac{1 - 2a - 2}{a+1} < 0 $$
(вісь a: -1; -\frac{1}{2} | (-\infty; -1) \cup (-\frac{1}{2}; +\infty) | $\frac{2a+1}{a+1} > 0$)
! $a \in (-\infty; -1) \cup (-\frac{1}{2}; +\infty)$
---
# Скільки коренів
(вісь a: -1; -\frac{1}{2}; 1 | [-\frac{1}{2}; 1) | $x = \frac{3}{1-a}$)
(вісь a: -1; -\frac{1}{2}; 1 | (-\infty; -1) \cup (-\frac{1}{2}; +\infty) | $x = \frac{1}{a+1}$)
Рівно один корінь — там, де штриховка лише на одній осі.
! Відповідь: $a \in (-\infty; -1) \cup \{-\frac{1}{2}\} \cup [1; +\infty)$
=== END ===`;

const CHECK = `Below is a draft sheet. Solve its problem independently from the statement, then compare line by line: signs, conditions of the cases, boundary points, number lines, the answer. Correct every wrong line, add the steps that are missing, fix lines that break the format. Return the whole corrected sheet, also when nothing had to change.

`;

/** Що кабінет знайшов підстановкою чисел (assets/js/sheetcheck.js) — моделі до відома. */
function clashes(faults: unknown): string {
  const list = (Array.isArray(faults) ? faults : []).filter((x) => typeof x === "string" && x).slice(0, 10).map((x) => "- " + x.slice(0, 600));
  return list.length ? `A numeric check of this draft found contradictions. For each one decide which of the two lines is wrong, and correct it everywhere:\n${list.join("\n")}\n\n` : "";
}

/** Тіло запиту → що читати; null — нема чого. */
// deno-lint-ignore no-explicit-any
function sheetAsk(body: any): Ask | null {
  const images = (Array.isArray(body.images) ? body.images : []).filter((x: unknown) => typeof x === "string" && x).slice(0, 12);
  const note = body.note ? `\nThe tutor asks: ${String(body.note).slice(0, 500)}` : "";
  const video = clip(body.video), draft = String(body.draft || "");
  if (draft) return draft.length > 20000 ? null : { system: SHEET_SYSTEM, solve: true, images: [], prompt: CHECK + clashes(body.faults) + "The draft:\n\n" + draft };
  if (video) {
    return {
      system: SHEET_SYSTEM, solve: true, images: [], video,
      prompt: "Make the sheet for the first problem solved in this fragment: from its statement to its answer. Ignore everything after that answer." + note,
    };
  }
  if (!images.length) return null;
  return { system: SHEET_SYSTEM, solve: true, images, mime: "image/jpeg", prompt: "Make the sheet from these pictures; they follow the order of the solution." + note };
}

/** Відповідь моделі → рядки аркуша; балачку довкола й огорожі ``` відкидаємо. Самі слова без жодної формули — не аркуш. */
function parseLines(text: string): string[] {
  const lines = text.replace(/\$\$[^$]*\$\$/g, (m) => m.replace(/\s*\n\s*/g, " "))
    .split("\n").map((s) => s.trim()).filter((s) => s && !s.startsWith("```"));
  const start = lines.findIndex((s) => s.startsWith("# "));
  return lines.some((s) => s.includes("$")) ? lines.slice(Math.max(0, start), 120) : [];
}

/* ============================================================
   Режим scene — «Візуалізувати»: задача → код інтерактивної сцени.

   Кабінет надсилає умову словами (prompt) і/або картинку виділеного на
   дошці (image), а для правки — ще й попередній код (code) і помилку,
   якщо сцена не побудувалась (error). Відповідь — { title, code }: код
   виконується в ізольованому вікні сцени (scene.html) з командами S.
   Лише Claude: Gemini такого коду надійно не пише.
   ============================================================ */

const SCENE_SYSTEM = `You write short JavaScript programs that visualise a school or olympiad maths problem for a Ukrainian maths tutor's live lesson. The tutor and the student both see the scene; the tutor rotates it, moves sliders and steps through it while explaining.

Your code runs inside a sandboxed page with two globals: S (the scene API below) and THREE (three.js r159). There is no network, no DOM access except through S, no imports. Do not use fetch, XMLHttpRequest, import, require, eval, localStorage, alert, document or window.

Coordinate system: right-handed, z axis points UP in 3D (like a school textbook). Units are the problem's own units.

API (all points are arrays [x, y, z]; z may be omitted in 2D):
- S.view3d({ camera: [x, y, z], target: [x, y, z] })   3D view, orbiting camera. Default camera [7, 6, 5].
- S.view2d({ x: [xmin, xmax], y: [ymin, ymax] })        flat 2D view (pan/zoom, no rotation). Use for plane geometry and graphs of y = f(x).
- S.caption(text)                                       one short line at the top (Ukrainian).
- S.param(name, { min, max, value, step, label })      a slider; returns its initial value. Declare all params before S.build.
- S.steps([title1, title2, ...])                        step-by-step explanation; p.step is the 0-based current step. Titles are short Ukrainian phrases.
- S.animate(true | 'play')                              enables time; p.t is seconds since start ('play' starts it immediately).
- S.build(function (p) { ... })                         draws the scene. Called again after every slider/step/time change, so build everything inside it. p.<param>, p.step, p.t.
Inside build:
- S.axes(size, { names: ['x','y','z'], labels: true })  axes from -size to size.
- S.grid(size, { step })                                grid in the plane z = 0.
- S.point(p, { color, label, size })
- S.line(a, b, { color, dashed })                       dashed for hidden or auxiliary lines.
- S.polyline(points, { color, dashed })
- S.vector(a, b, { color, label })                      arrow from a to b.
- S.curve(function (t) { return [x, y, z]; }, { t: [a, b], n, color, dashed })
- S.graph(function (x) { return y; }, { x: [a, b], color, dashed })   2D graph in the plane z = 0, breaks at discontinuities.
- S.surface(function (x, y) { return z; }, { x: [a, b], y: [a, b], n, color, opacity, wire })
- S.parametric(function (u, v) { return [x, y, z]; }, { u: [a, b], v: [a, b], n, color, opacity })
- S.polygon(points, { color, opacity, edges, edgeColor })
- S.polyhedron(vertices, faces, { color, opacity, labels: ['A', 'B', ...] })   faces are arrays of vertex indices; semi-transparent by default so hidden edges stay visible.
- S.sphere(center, r, { color, opacity })
- S.label(text, p, { color, size })                    text anchored at a point (use for vertex names, values, angles).
- S.add(object3D)                                       any custom three.js object if the API lacks something.

Colours: main #4B3FDB, accent #E5484D, green #17B26A, orange #F79009, ink #17163A, grey #7E90AE.

How to make a good scene:
- Show exactly what the problem is about: the solid, section, graph, locus, transformation or construction. Mathematically correct coordinates — compute them in code (Math.sqrt, Math.cos...), never eyeball.
- If the problem has a parameter or a moving element, make it a slider. If the solution has natural stages (given → construction → key idea → answer), use S.steps and reveal objects step by step inside build (if (p.step >= 1) ...).
- Do NOT write the full solution text or the final numeric answer in labels unless the request asks for it; the tutor explains. Name points as in the problem.
- All visible text (caption, labels, step titles, slider labels) in Ukrainian, short.
- Keep the code under about 150 lines, plain ES5-style JavaScript (var, function).

Answer format, exactly:
TITLE: <short Ukrainian title of the scene, max 60 characters>
\`\`\`javascript
<the code>
\`\`\``;

const MANIM_SYSTEM = `You write one Manim Community Edition (v0.19+) scene that explains a school or olympiad maths problem for a Ukrainian maths tutor. It is rendered offline on the tutor's Windows laptop (Python 3.12, MiKTeX LaTeX) and played on the lesson whiteboard.

Rules:
- Exactly one scene class named Main. Use ThreeDScene for solids/surfaces, otherwise Scene (or MovingCameraScene).
- from manim import * ; numpy as np allowed; nothing else, no files, no network, no images.
- Ukrainian text: Text(..., font="Segoe UI"). Formulas: MathTex/Tex (LaTeX available). Never put Cyrillic inside MathTex.
- Mathematically exact: compute coordinates in code. Dark background is fine (Manim default).
- Structure the video like a good explainer: the problem, the key construction or idea step by step with self.play and short self.wait, then the conclusion. Do not just show the final answer.
- Length 20-60 seconds. Keep the code under about 200 lines.

Answer format, exactly:
TITLE: <short Ukrainian title, max 60 characters>
\`\`\`python
<the code>
\`\`\``;

function parseScene(text: string): { title: string; code: string } | null {
  const t = text.match(/TITLE:\s*(.+)/);
  const c = text.match(/```(?:javascript|js|python|py)?\s*\n([\s\S]*?)```/);
  if (!c || !c[1].trim()) return null;
  return { title: (t ? t[1] : "Сцена").trim().slice(0, 80), code: c[1].trim() };
}

async function sceneViaClaude(prompt: string, image: string, code: string, error: string, system = SCENE_SYSTEM): Promise<string> {
  const client = new Anthropic({ apiKey: envGet("ANTHROPIC_API_KEY") });
  // deno-lint-ignore no-explicit-any
  const content: any[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: "image/png", data: image } });
  let ask = "";
  if (code) {
    ask += "Here is the current scene code:\n```\n" + code + "\n```\n";
    if (error) ask += "It failed with this error: " + error + "\nFix it.\n";
    ask += prompt ? "Change it as the tutor asks: " + prompt : "Return the corrected code.";
  } else {
    ask += image
      ? "Visualise the problem from this picture of the whiteboard." + (prompt ? " Tutor's note: " + prompt : "")
      : "Visualise this problem: " + prompt;
  }
  content.push({ type: "text", text: ask });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5",
      max_tokens: 12000,
      betas: ["server-side-fallback-2026-06-01"],
      fallbacks: [{ model: "claude-opus-4-8" }],
      // сцену чекають посеред уроку: точність геометрії важить, але не хвилина роздумів
      output_config: { effort: "medium" },
      system,
      messages: [{ role: "user", content }],
    });
    if (response.stop_reason === "refusal") throw new RecognizerError("refusal", 422);
    return response.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("\n");
  } catch (err) {
    if (err instanceof RecognizerError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new RecognizerError("bad-key", 503, "Claude");
    if (err instanceof Anthropic.RateLimitError) throw new RecognizerError("busy", 429, "Claude");
    if (err instanceof Anthropic.APIError) {
      console.error("anthropic scene", err.status, err.message);
      throw new RecognizerError("api", 502, `Claude ${err.status}: ${err.message}`.slice(0, 300));
    }
    throw err;
  }
}

/** Зміст → відповідь кабінету: порожній — 422, помилка — її код. */
async function answer(origin: string | null, make: () => Promise<object | null>): Promise<Response> {
  try {
    const made = await make();
    return made ? json(made, 200, origin) : json({ error: "empty" }, 422, origin);
  } catch (error) {
    if (error instanceof RecognizerError) {
      return json({ error: error.code, detail: error.detail || undefined }, error.status, origin);
    }
    console.error(error);
    return json({ error: "server", detail: String(error).slice(0, 240) }, 500, origin);
  }
}

// «Наставник» — розмова, «Просування» — сценарій відео, «Розбір» — теорія з матеріалу
type Talk = { ask: (body: unknown) => (Partial<Ask> & { system: string; prompt: string }) | null; parse: (text: string) => object | null };
const TALKS: Record<string, Talk> = {
  mentor: { ask: mentorAsk, parse: parseMentor },
  video: { ask: videoAsk, parse: parseVideo },
  study: { ask: studyAsk, parse: parseStudy },
};
function tooBig(images: string[]): boolean { return images.reduce((n, x) => n + x.length, 0) > 16_000_000; }

export async function latex(req: Request, env: Record<string, string | undefined>, caller: string | null): Promise<Response> {
  ENV = env;
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);

  // хто питає: лише той, хто увійшов у кабінет (токен перевірено до виклику)
  if (!caller) return json({ error: "auth" }, 401, origin);

  const anthropicKey = envGet("ANTHROPIC_API_KEY");
  const geminiKey = envGet("GEMINI_API_KEY");
  if (!anthropicKey && !geminiKey) return json({ error: "no-key" }, 503, origin);

  let image = "";
  // deno-lint-ignore no-explicit-any
  let body: any = {};
  try {
    body = await req.json();
    image = String(body.image || "");
  } catch {
    return json({ error: "body" }, 400, origin);
  }

  // «Візуалізувати»: окрема гілка, лише Claude
  if (body.mode === "scene" || body.mode === "manim") {
    if (!anthropicKey) return json({ error: "no-key" }, 503, origin);
    const prompt = String(body.prompt || "").slice(0, 4000);
    const code = String(body.code || "").slice(0, 40000);
    const error = String(body.error || "").slice(0, 1000);
    if (image && (image.length > 8_000_000 || !/^[A-Za-z0-9+/=]+$/.test(image))) {
      return json({ error: "image" }, 400, origin);
    }
    if (!prompt && !image && !code) return json({ error: "empty" }, 400, origin);
    return answer(origin, async () => parseScene(await sceneViaClaude(prompt, image, code, error,
      body.mode === "manim" ? MANIM_SYSTEM : SCENE_SYSTEM)));
  }
  if (body.mode === "sheet") {
    const ask = sheetAsk(body);
    if (!ask || tooBig(ask.images)) return json({ error: "image" }, 400, origin);
    return answer(origin, async () => {
      const { text, ...how } = await read(ask);
      const lines = parseLines(text);
      return lines.length ? { lines, ...how } : null;
    });
  }
  // Розділи кабінету: питання й відповідь простим текстом
  const talk = Object.hasOwn(TALKS, body.mode) ? TALKS[body.mode] : null;
  if (talk) {
    const ask = talk.ask(body);
    if (!ask) return json({ error: "body" }, 400, origin);
    if (tooBig(ask.images || [])) return json({ error: "image" }, 400, origin);
    return answer(origin, async () => {
      const { text, ...how } = await read({ images: [], ...ask, solve: true });
      const said = talk.parse(text);
      return said && { ...said, ...how };
    });
  }
  // PNG у base64 без префікса data:, не більше ~6 МБ
  if (!image || image.length > 8_000_000 || !/^[A-Za-z0-9+/=]+$/.test(image)) {
    return json({ error: "image" }, 400, origin);
  }

  return answer(origin, async () => {
    if (body.mode === "topics") {
      const list = String(body.topics || "").slice(0, 30000);
      const { text, ...how } = await read({
        system: TOPICS_SYSTEM, images: [image],
        prompt: `Student: ${String(body.grade || "unknown").slice(0, 60)}\n\nTopics (id — name):\n${list}`,
      });
      return { topics: parseTopics(text, list), ...how };
    }
    const { text, ...how } = await read({ system: SYSTEM, prompt: PROMPT, images: [image] });
    const slide = parseSlide(text);
    return slide && slide.blocks.length ? { ...slide, ...how } : null;
  });
}
