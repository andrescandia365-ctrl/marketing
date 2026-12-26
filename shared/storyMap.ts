// "Mapa de la pieza" (idea 79): the story laid on a time line, second by second at the speaking pace, with what keeps
// people watching marked where it happens (the hook, each loop opening and closing, callbacks, the runner, the Turn,
// the bridges, each step of the escalation, the Button) and the "baches": stretches of more than GAP_SECONDS where nothing new opens, pays off or
// turns, which is where people scroll away. Loops, callbacks and runner landings are placed by the words they quote
// («…»); one that quotes nothing a line says stays "sin ubicar".
import type { Story } from "./schema.ts";
import { quoted, runnerLandings } from "./checks.ts";
import { spokenSeconds } from "./template.ts";
import { noAccents } from "./text.ts";

export const GAP_SECONDS = 8;
// A line never takes less than this on screen, even when it is two words.
const MIN_LINE = 0.8;

export type MapMark = { kind: "gancho" | "puente" | "escala" | "abre" | "cierra" | "callback" | "corredor" | "giro" | "boton"; label: string };
export type MapRow = { topic: number; line: number; start: number; end: number; beat: string; speaker: string; text: string; marks: MapMark[] };
export type MapGap = { from: number; to: number; afterRow: number };
export type StoryMap = { rows: MapRow[]; total: number; gaps: MapGap[]; unplaced: string[] };

const norm = (s: string) =>
  noAccents(s.toLowerCase())
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// The first row (from `from`) whose words contain one of the quotes.
function placeQuote(rows: MapRow[], text: string, from = 0): number {
  const quotes = quoted(text).map(norm).filter((q) => q.length >= 3);
  for (let i = from; i < rows.length; i++) {
    const said = norm(rows[i].text);
    if (quotes.some((q) => said.includes(q))) return i;
  }
  return -1;
}

// `gapSeconds`: from how long a stretch with nothing new is a bache (shorter on the funnel's top floor, STORY_QUIET).
export function storyMap(story: Pick<Story, "topics" | "loops" | "callbacks" | "runner">, gapSeconds = GAP_SECONDS): StoryMap {
  const rows: MapRow[] = [];
  let t = 0;
  story.topics.forEach((topic, ti) =>
    topic.lines.forEach((line, li) => {
      const d = Math.max(MIN_LINE, spokenSeconds(line.text));
      rows.push({ topic: ti, line: li, start: t, end: t + d, beat: line.beat, speaker: line.speaker, text: line.text, marks: [] });
      t += d;
    }),
  );
  const unplaced: string[] = [];
  if (!rows.length) return { rows, total: 0, gaps: [], unplaced };

  rows[0].marks.push({ kind: "gancho", label: "Gancho" });
  for (let i = 1; i < rows.length; i++) if (rows[i].topic !== rows[i - 1].topic) rows[i].marks.push({ kind: "puente", label: `Puente al tema ${rows[i].topic + 1}` });
  // The Escalator (engine: three beats of the same problem, each worse): in each topic, the Negative lines after its
  // first one, up to three, each open a slightly bigger question.
  const steps = new Map<number, number>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.beat !== "negative") continue;
    const seen = steps.get(r.topic) ?? 0;
    steps.set(r.topic, seen + 1);
    if (seen >= 1 && seen <= 3) r.marks.push({ kind: "escala", label: `Escala ${seen + 1}` });
  }
  const turn = rows.findIndex((r) => r.beat === "touching");
  if (turn >= 0) rows[turn].marks.push({ kind: "giro", label: "Giro" });
  rows[rows.length - 1].marks.push({ kind: "boton", label: "Botón" });

  for (const loop of story.loops ?? []) {
    const open = placeQuote(rows, loop.opens);
    if (open >= 0) rows[open].marks.push({ kind: "abre", label: `Abre: ${loop.question}` });
    else unplaced.push(`Se abre: ${loop.question}`);
    if (loop.closed && loop.closes) {
      const close = placeQuote(rows, loop.closes, Math.max(0, open));
      if (close >= 0) rows[close].marks.push({ kind: "cierra", label: `Cierra: ${loop.question}` });
      else unplaced.push(`Se cierra: ${loop.question}`);
    }
  }
  for (const cb of story.callbacks ?? []) {
    const planted = placeQuote(rows, cb.planted);
    const paid = placeQuote(rows, cb.payoff, Math.max(0, planted + 1));
    if (planted >= 0) rows[planted].marks.push({ kind: "callback", label: "Se siembra un callback" });
    if (paid >= 0) rows[paid].marks.push({ kind: "callback", label: "Se paga el callback" });
    if (planted < 0 && paid < 0) unplaced.push(`Callback: ${cb.planted}`);
  }
  for (const land of runnerLandings(story)) {
    if (!land.hit) continue;
    const at = placeQuote(rows, land.text);
    if (at >= 0) rows[at].marks.push({ kind: "corredor", label: `Corredor · ${land.where}` });
  }

  // A gap: from the end of the row with the last thing that happened to the start of the next row with one, when that
  // is longer than gapSeconds. The piece's last stretch counts up to its end.
  const gaps: MapGap[] = [];
  let lastAt = 0;
  let lastRow = 0;
  rows.forEach((r, i) => {
    if (!r.marks.length) return;
    if (i > 0 && r.start - lastAt > gapSeconds) gaps.push({ from: lastAt, to: r.start, afterRow: lastRow });
    lastAt = r.end;
    lastRow = i;
  });
  if (t - lastAt > gapSeconds) gaps.push({ from: lastAt, to: t, afterRow: lastRow });
  return { rows, total: t, gaps, unplaced };
}
