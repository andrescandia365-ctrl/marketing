// "Mesa de remates" (idea 79): one line of the story, sharpened. The writer returns three versions, each with the
// technique it uses (more concrete, rule of three, misdirection, escalating exaggeration, callback, contrast); the
// person picks one or none. Pure parts: the answer, the techniques, the sample and replacing the line.
import { z } from "zod";
import type { Story } from "./schema.ts";
import { noAccents } from "./text.ts";

export const PUNCH_TECHNIQUES = ["concreto", "tres", "giro", "exageracion", "callback", "contraste"] as const;
export type PunchTechnique = (typeof PUNCH_TECHNIQUES)[number];
export const PUNCH_LABEL: Record<PunchTechnique, string> = {
  concreto: "Más concreto",
  tres: "Regla de tres",
  giro: "Giro inesperado",
  exageracion: "Exageración que escala",
  callback: "Callback",
  contraste: "Contraste",
};
export const PUNCH_HINT: Record<PunchTechnique, string> = {
  concreto: "El objeto, el número, la hora: lo que se puede filmar.",
  tres: "Dos cosas esperables y una tercera que se va de mambo.",
  giro: "Arranca para un lado y termina en otro.",
  exageracion: "La misma cosa, más grande, sin dejar de ser verdad de fondo.",
  callback: "Vuelve a algo que la pieza ya plantó.",
  contraste: "Lo que se dice al lado de lo que pasa.",
};

export const PunchWireSchema = z.object({
  options: z
    .array(
      z.object({
        text: z.string().describe("The new line, in the piece's language, said by the same speaker; about as long as the original or shorter."),
        technique: z.string().describe(`One of: ${PUNCH_TECHNIQUES.join(", ")}.`),
        why: z.string().describe("In Spanish, one short sentence: what makes it land better than the original."),
      }),
    )
    .describe("Exactly three versions, each with a different technique."),
});
export type PunchWire = z.infer<typeof PunchWireSchema>;
export type PunchOption = { text: string; technique: PunchTechnique; why: string };

const strip = (s: string) => s.replace(/^[\s"“”«»']+|[\s"“”«»']+$/g, "").replace(/\s+/g, " ").trim();

// Three at most, each different from the line and from each other, with a technique the app knows ("concreto" when not).
export function normalizePunch(wire: PunchWire, current: string): PunchOption[] {
  const seen = new Set([strip(current).toLowerCase()]);
  const out: PunchOption[] = [];
  for (const o of wire.options) {
    const text = strip(o.text);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    const t = noAccents(o.technique.trim().toLowerCase());
    const technique = (PUNCH_TECHNIQUES as readonly string[]).find((k) => t.startsWith(k) || t.includes(k)) as PunchTechnique | undefined;
    out.push({ text, technique: technique ?? "concreto", why: strip(o.why) });
    if (out.length === 3) break;
  }
  return out;
}

// The line with its neighbours, so the writer sharpens it in place (what comes before sets it up, what comes after
// must still follow).
export function punchContext(story: Story, topic: number, line: number): { before: string[]; line: string; after: string[]; speaker: string } {
  const lines = story.topics.flatMap((t, ti) => t.lines.map((l, li) => ({ ti, li, text: `${l.speaker}: ${l.text}` })));
  const at = lines.findIndex((x) => x.ti === topic && x.li === line);
  if (at < 0) throw new Error("Esa línea no existe.");
  const l = story.topics[topic].lines[line];
  return { before: lines.slice(Math.max(0, at - 3), at).map((x) => x.text), line: l.text, after: lines.slice(at + 1, at + 3).map((x) => x.text), speaker: l.speaker };
}

// The story with that one line's words replaced; its speaker, beat, emotion and direction stay.
export function replaceLine(story: Story, topic: number, line: number, text: string): Story {
  return {
    ...story,
    topics: story.topics.map((t, ti) => (ti !== topic ? t : { ...t, lines: t.lines.map((l, li) => (li !== line ? l : { ...l, text: strip(text) })) })),
  };
}

// Sample mode (no key): three shapes of the same line, marked as examples so nobody uses them as they are.
export function demoPunch(text: string): PunchOption[] {
  const base = strip(text).replace(/[.!?…]+$/, "");
  return [
    { text: `${base}. Las 21:47, tercera vez esta semana. (ejemplo)`, technique: "concreto", why: "Ejemplo: el número y la hora hacen la escena filmable." },
    { text: `${base}: una vez, dos veces… y la tercera se lo cuenta a la heladera. (ejemplo)`, technique: "tres", why: "Ejemplo: dos esperables y un tercero que se va." },
    { text: `${base}… dijo el que tenía todo bajo control. (ejemplo)`, technique: "giro", why: "Ejemplo: termina en otro lado." },
  ];
}
