// The quality loop before any full render (the studio's rule): a contact sheet with one frame per beat, the AI scores
// six things from 1 to 10, the three worst problems are fixed as edits to the script, and it repeats until every score
// is 8 or more, up to a set number of rounds.
import { isMetaphorAsset } from "./metaphor.ts";
import { clipText, videoAssetOf } from "./screenVideo.ts";
import { z } from "zod";
import { SCENE_QUIET, FLOOR_SCENE_SECONDS, paceNotes, type PaceNote } from "./floorPace.ts";
import { FLOOR_INFO, isFloor } from "./funnel.ts";
import { DISCLOSURE_TAG, MOTION_TEMPLATES, MOTION_TEMPLATE_LABEL, beyondNow, conceptIssues, cutPush, flagBeyond, hostScenes, labelled, planCameras, pushOf, quietGaps, sceneElements, settledAt, timeScenes, tweakScene, type MotionScene, type MotionScript, type MotionTemplate, type MotionTone, type Spot } from "./motion.ts";
import { fingerprint } from "./text.ts";

export const CRITERIA = ["hook", "readability", "motion", "variety", "brand", "sync"] as const;
export type Criterion = (typeof CRITERIA)[number];
export const CRITERION_LABEL: Record<Criterion, string> = {
  hook: "Gancho en los primeros 2 s",
  readability: "Se lee en el celular",
  motion: "Calidad del movimiento",
  variety: "Variedad",
  brand: "Fiel a la marca",
  sync: "Sincronía con el sonido",
};
export const PASS = 8;
export const MAX_ROUNDS = 3;
export const MAX_FIXES = 3;

const FixWire = z.object({
  criterion: z.string().describe("Which score this fixes: hook, readability, motion, variety, brand or sync."),
  problem: z.string().describe("In Spanish, one sentence: what is wrong and where (scene and second)."),
  scene: z.number().describe("The scene to change, numbered from 1."),
  title: z.string().describe("The scene's new title (up to 6 words), or empty to keep it."),
  text: z.string().describe("The scene's new supporting text, or empty to keep it."),
  items: z.array(z.string()).describe("The scene's new labels, steps, price or call to action, or empty to keep them."),
  seconds: z.number().describe("The scene's new length, 2 to 8 seconds, or 0 to keep it."),
  template: z.string().describe("The scene's new template (one of the template names), or empty to keep it."),
  element: z.string().describe("An element of the scene to adjust (its key from the scene list: title, text, media, item0, item1…, tag, zoom, ring, wipe, voice), or empty."),
  at: z.number().describe("When that element enters, in seconds from the scene's start, or -1 to keep it."),
  scale: z.number().describe("That element's size (1 = as the template draws it, 0.4 to 2.5), or 0 to keep it."),
  dx: z.number().describe("Move that element right (+) or left (-), in shares of the frame's short side (e.g. 0.05), or 0."),
  dy: z.number().describe("Move that element down (+) or up (-), in shares of the frame's short side, or 0."),
  format: z.string().describe("Which format the size or move is for: vertical, horizontal or both."),
});

export const MotionReviewSchema = z.object({
  scores: z
    .array(
      z.object({
        criterion: z.string().describe("hook, readability, motion, variety, brand or sync."),
        score: z.number().describe("1 to 10, strict: 8 means ready to publish."),
        note: z.string().describe("In Spanish, one sentence: why, pointing at a frame (its second)."),
      }),
    )
    .describe("Exactly one score per criterion, all six."),
  fixes: z.array(FixWire).describe("The three worst problems (fewer if fewer scores are under 8), worst first, each as an edit. Empty if every score is 8 or more."),
  beyondToday: z
    .array(
      z.object({
        scene: z.number().describe("The scene, numbered from 1."),
        what: z.string().describe("In Spanish, a few words: what it shows or says that is not on the series' working-today list."),
      }),
    )
    .optional()
    .describe(
      "Scenes WITHOUT a concept or simulation label that show or say a feature, screen, result or capability not on the series' working-today list (\"Lo que existe hoy\"). Real cast screens and the cast product shown as they are count as real. Empty when there is none.",
    ),
  summary: z.string().describe("In Spanish, one or two sentences on the piece as a whole."),
  poster: z
    .number()
    .describe(
      "The second of the strongest settled frame for the video's thumbnail: text fully in, not in the middle of a cut (frames marked 'corte'); usually the hook, the product reveal or the logo.",
    ),
});
export type MotionReviewWire = z.infer<typeof MotionReviewSchema>;
export type Fix = z.infer<typeof FixWire>;
export type Scores = Record<Criterion, { score: number; note: string }>;
// beyond: the scenes the reviewer flagged as showing something not on "Lo que existe hoy" (flagBeyond).
export type MotionReview = { scores: Scores; fixes: Fix[]; summary: string; poster: number | null; beyond?: { scene: number; what: string }[] };

export function normalizeReview(wire: MotionReviewWire): MotionReview {
  const scores = Object.fromEntries(CRITERIA.map((c) => [c, { score: 0, note: "La IA no lo puntuó." }])) as Scores;
  for (const s of wire.scores) {
    const key = s.criterion.toLowerCase().replace(/[^a-z]/g, "");
    const c = CRITERIA.find((x) => key === x || key.startsWith(x) || key.includes(x));
    if (c) scores[c] = { score: Math.round(Math.min(10, Math.max(1, Number(s.score) || 1))), note: s.note };
  }
  const poster = Number(wire.poster);
  const beyond = (wire.beyondToday ?? [])
    .map((b) => ({ scene: Math.round(Number(b.scene)), what: String(b.what ?? "").trim() }))
    .filter((b) => Number.isFinite(b.scene) && b.scene >= 1 && b.what);
  return { scores, fixes: wire.fixes.slice(0, MAX_FIXES), summary: wire.summary, poster: Number.isFinite(poster) && poster >= 0 ? poster : null, beyond };
}

export const passes = (scores: Scores) => CRITERIA.every((c) => scores[c].score >= PASS);

// "Sin clave": the contact sheet goes to claude.ai as a file the person attaches, named so the prompt can ask for it.
export const sheetFileName = (format: "vertical" | "horizontal") => `hoja-de-cuadros-${format === "vertical" ? "9x16" : "16x9"}.jpg`;
// What the copied prompt asks claude.ai to answer when the image did not arrive (the app recognises it).
export const NO_SHEET_REPLY = "Falta la hoja de cuadros";
export const NO_SHEET_TEXT =
  "claude.ai dice que no le llegó la hoja de cuadros. Descargala, adjuntala en el mismo mensaje que el prompt y mandalo de nuevo.";
export const saysNoSheet = (reply: string) => reply.toLowerCase().includes(NO_SHEET_REPLY.toLowerCase()) && !reply.includes('"scores"');

// One review round taken into the script, the same with the writer in the loop or with a reply pasted from
// claude.ai: the scenes it flagged beyond "Lo que existe hoy" are marked, and when it did not pass and there is a
// round left its fixes are applied (a scene the fixes turned into a character scene gets the series' host).
export type ReviewStep = { script: MotionScript; flagged: boolean; applied: string[]; pending: string[]; passed: boolean };
export function takeReview(
  working: MotionScript,
  review: MotionReview,
  round: number,
  formats: ("vertical" | "horizontal")[],
  host: string | null,
  characters: readonly string[],
): ReviewStep {
  const passed = passes(review.scores);
  let script = flagBeyond(working, review.beyond ?? []);
  const flagged = script !== working;
  let applied: string[] = [];
  if (!passed && round < MAX_ROUNDS) {
    const fixed = applyFixes(script, review.fixes, formats);
    applied = fixed.applied;
    if (applied.length) script = { ...fixed.script, scenes: hostScenes(fixed.script.scenes, host, [...characters], true) };
  }
  const pending = !passed && !applied.length ? review.fixes.map((f) => `Escena ${Math.round(f.scene)}: ${f.problem}`) : [];
  return { script, flagged, applied, pending, passed };
}

// The rounds already taken on this very piece (the review matches it as it is now), so a pasted round continues them.
export function nextRound(quality: QualityState | null, keyNow: string): { round: number; earlier: string[] } {
  if (!quality || quality.key !== keyNow || quality.passed || quality.rounds.length >= MAX_ROUNDS) return { round: 1, earlier: [] };
  return { round: quality.rounds.length + 1, earlier: quality.rounds.flatMap((r) => r.applied) };
}

// Why a reviewed script still may not render: a scene flagged beyond "Lo que existe hoy" (by the writer or by this very
// review) with no CONCEPTO / SIMULACIÓN label and not confirmed. "" when nothing stops it.
export function conceptsBlockRender(script: MotionScript, ok: readonly string[] = []): string {
  const open = conceptIssues(script.scenes, ok);
  if (!open.length) return "";
  const which = open.map((i) => `escena ${i.index + 1} (${i.what})`).join(", ");
  return `La revisión marcó cosas que no están en «Lo que existe hoy»: ${which}. Marcalas como CONCEPTO o SIMULACIÓN, cambialas o confirmalas antes de generar.`;
}

// One round, as the studio keeps it.
// applied: the fixes made after this round; pending: what the last round still found (no rounds left to fix it).
export type QualityRound = { round: number; scores: Scores; summary: string; applied: string[]; pending: string[]; demo: boolean };
export type QualityState = {
  // What was reviewed (the scenes as they play, the music, the brand): any edit after it asks for a new review.
  key: string;
  // The formats whose contact sheets were reviewed.
  formats: ("vertical" | "horizontal")[];
  passed: boolean;
  // Every round was used and some score stayed under 8; the person chose to render anyway.
  accepted: boolean;
  rounds: QualityRound[];
};

// A short fingerprint of what the review looked at.
export function qualityKey(scenes: MotionScene[], script: MotionScript, extra: string): string {
  // The tone changes the cuts and the sound, so a new tone needs a new look; the caption does not.
  return fingerprint(JSON.stringify([scenes, script.music, script.tone ?? "warm", extra]));
}

const CAMERA_WORDS = { push: "pushes in slowly", pull: "pulls back slowly", pan: "pans across", drift: "drifts a little" } as const;

// The script as the reviewer reads it: each scene with its times, words, camera and elements (and any hand adjustment).
export function describeScenes(scenes: MotionScene[]): string {
  return timeScenes(scenes)
    .map((s) => {
      const elements = sceneElements(s)
        .map((e) => {
          const tw = s.tweaks?.[e.key];
          const spot = (f: "v" | "h") => {
            const p = tw?.[f];
            return p ? ` ${f === "v" ? "9:16" : "16:9"} moved ${(p.dx ?? 0).toFixed(2)},${(p.dy ?? 0).toFixed(2)} size ${(p.scale ?? 1).toFixed(2)}` : "";
          };
          return `${e.key} at ${e.at.toFixed(2)} s${spot("v")}${spot("h")}`;
        })
        .join("; ");
      const entry =
        s.index > 0 && s.carryIn
          ? ", enters by a match move: the same picture travels from where it was in the previous scene to its place here"
          : s.index > 0 && s.entry === "through"
            ? ", enters by a camera journey into the previous scene's main thing"
            : "";
      const reveal = s.template === "beforeAfter" && s.reveal === "iris" ? ", the after grows in a circle" : "";
      const camera = s.camera && s.camera !== "hold" ? `, camera ${CAMERA_WORDS[s.camera]}` : "";
      const label = labelled(s) ? `, labelled ${DISCLOSURE_TAG[s.disclosure as "concept" | "simulation"]} on screen` : "";
      const flagged = beyondNow(s);
      const flag = flagged ? `, flagged by the ${flagged.by === "ia" ? "writer" : "reviewer"} as not on the working-today list ("${flagged.what}")` : "";
      // "Videos de la app funcionando": the real screen plays its recording (the sheet shows the frame at each moment).
      // "Escena de código": the person's own animation code paints the whole scene.
      const code = s.template === "code" ? ", a code animation the person pasted (it paints the whole frame itself; its title, text and items are not drawn by the app, so never propose fixes to them, only describe what looks wrong)" : "";
      const played = s.recording && videoAssetOf(s) ? `, its real screen plays the app's screen recording (stretch ${clipText(s.recording)} s of the recording, muted)` : "";
      // "Escenas metáfora": the picture is made in Grok and uploaded by the person; fixes go to the line, never the picture.
      const metaphor =
        s.template === "metaphor"
          ? `, a metaphor picture made with Grok and uploaded by the person (${isMetaphorAsset(s.asset) ? "uploaded" : "not uploaded yet: the sheet shows a placeholder, do not grade it"}; what it shows: "${s.metaphor?.image ?? ""}"); the app sets the title as its line`
          : "";
      return `Scene ${s.index + 1} (${s.start.toFixed(2)}–${s.end.toFixed(2)} s, ${s.seconds.toFixed(2)} s, template ${s.template}${entry}${reveal}${camera}${label}${flag}${played}${code}${metaphor}): title "${s.title}"; text "${s.text}"; items ${JSON.stringify(s.items)}; image ${s.asset || "none"}${s.assetB ? ` → ${s.assetB}` : ""}; voice "${s.voice}". Elements: ${elements || "none"}.`;
    })
    .join("\n");
}

// Scenes where the product is at work on screen; a character counts when it presents a real screen or the product.
const AT_WORK: readonly MotionTemplate[] = ["screen", "zoom", "type", "callouts", "product", "beforeAfter"];
// How many still stretches are named: the longest ones.
const QUIET_NAMED = 3;

// What goes against the funnel floor's pace (shared/floorPace.ts) in an explainer as it plays. A notice, never a block:
// the stretches over 4 s already block on any floor (quietGaps), so they are not named again here.
export function motionPace(scenes: MotionScene[], tone: MotionTone | undefined, floor?: string | null): PaceNote[] {
  if (!isFloor(floor) || !scenes.length) return [];
  const voice = tone ?? "warm";
  const push = cutPush(voice);
  const timed = timeScenes(scenes);
  const [first] = timed;
  const last = timed[timed.length - 1];
  const total = last.end;
  const atWork = timed.filter((s) => AT_WORK.includes(s.template) || (s.template === "character" && Boolean(s.assetB)));
  const words = sceneElements(last).filter((e) => e.lane === "title" || e.lane === "text" || e.lane === "tag");
  return paceNotes({
    floor,
    total,
    starts: timed.map((s) => s.start),
    opening: { what: "la escena 1", seconds: first.seconds, fix: "acortala, o sumá otra escena antes del segundo 5." },
    product: atWork.reduce((n, s) => n + s.seconds, 0) / total,
    productAt: atWork[0]?.start ?? null,
    quiet: quietGaps(scenes, push, SCENE_QUIET[floor])
      // The last stretch is the call being read: it is meant to hold.
      .filter((g) => g.to - g.from <= 4.01 && g.to < total - 0.01)
      .sort((a, b) => b.to - b.from - (a.to - a.from))
      .slice(0, QUIET_NAMED)
      .sort((a, b) => a.from - b.from),
    scenes: { average: total / timed.length, voice },
    ...(words.length > 0 && { call: last.seconds - Math.max(...words.map((e) => settledAt(last, e, pushOf(last, push)))) }),
  });
}

// The same, for the reviewer: its fixes must not undo the floor's pace.
export function floorFact(scenes: MotionScene[], tone: MotionTone | undefined, floor?: string | null): string {
  if (!isFloor(floor) || !scenes.length) return "";
  const total = scenes.reduce((n, s) => n + s.seconds, 0);
  const [lo, hi] = FLOOR_SCENE_SECONDS[floor][tone ?? "warm"];
  const notes = motionPace(scenes, tone, floor);
  return `Pace of the funnel floor (${floor}, ${FLOOR_INFO[floor].label}), on purpose: with this voice it asks for scenes of about ${lo} to ${hi} s, and they last ${(total / scenes.length).toFixed(1)} s on average. What goes against it: ${notes.map((n) => n.text).join(" ") || "nothing."} Judge the pace by this floor, and never fix something else by going against it.`;
}

const round2 = (x: number) => Math.round(x * 1000) / 1000;

// Applies the reviewer's fixes to the script (by scene order of the script itself) and says what changed, in Spanish.
export function applyFixes(script: MotionScript, fixes: Fix[], formats: ("vertical" | "horizontal")[]): { script: MotionScript; applied: string[] } {
  const scenes = [...script.scenes];
  const applied: string[] = [];
  for (const fix of fixes.slice(0, MAX_FIXES)) {
    const i = Math.round(fix.scene) - 1;
    if (!(i >= 0 && i < scenes.length)) continue;
    let s = scenes[i];
    const changes: string[] = [];
    if (fix.template.trim()) {
      const t = MOTION_TEMPLATES.find((x) => x.toLowerCase() === fix.template.trim().toLowerCase().replace(/[^a-z]/gi, ""));
      if (t && t !== s.template) {
        s = { ...s, template: t };
        changes.push(`plantilla: ${MOTION_TEMPLATE_LABEL[t]}`);
      }
    }
    if (fix.title.trim() && fix.title.trim() !== s.title) {
      s = { ...s, title: fix.title.trim() };
      changes.push(`título: “${s.title}”`);
    }
    if (fix.text.trim() && fix.text.trim() !== s.text) {
      s = { ...s, text: fix.text.trim() };
      changes.push(`texto: “${s.text}”`);
    }
    const items = fix.items.map((x) => x.trim()).filter(Boolean).slice(0, 5);
    if (items.length && items.join("|") !== s.items.join("|")) {
      s = { ...s, items };
      changes.push(`elementos: ${items.join(" · ")}`);
    }
    if (fix.seconds > 0) {
      const seconds = Math.round(Math.min(8, Math.max(2, fix.seconds)) * 2) / 2;
      if (seconds !== s.seconds) {
        s = { ...s, seconds };
        changes.push(`dura ${seconds} s`);
      }
    }
    const key = fix.element.trim();
    const el = key ? sceneElements(s).find((e) => e.key === key) : undefined;
    if (el) {
      if (fix.at >= 0 && Math.abs(fix.at - el.at) > 0.01) {
        s = tweakScene(s, key, { at: round2(fix.at) });
        changes.push(`${el.label} entra a los ${fix.at.toFixed(2)} s`);
      }
      if (el.move && (fix.scale > 0 || fix.dx || fix.dy)) {
        const asked = fix.format.trim().toLowerCase();
        const which = asked.startsWith("v") ? ["v"] : asked.startsWith("h") ? ["h"] : asked.startsWith("b") ? ["v", "h"] : formats.map((f) => (f === "vertical" ? "v" : "h"));
        for (const f of which as ("v" | "h")[]) {
          const old = s.tweaks?.[key]?.[f] ?? {};
          const spot: Spot = {};
          if (fix.scale > 0) spot.scale = round2(Math.min(2.5, Math.max(0.4, fix.scale)));
          if (fix.dx) spot.dx = round2((old.dx ?? 0) + Math.max(-0.5, Math.min(0.5, fix.dx)));
          if (fix.dy) spot.dy = round2((old.dy ?? 0) + Math.max(-0.5, Math.min(0.5, fix.dy)));
          s = tweakScene(s, key, { [f]: spot });
        }
        changes.push(`${el.label}: ${fix.scale > 0 ? `tamaño ${Math.round(fix.scale * 100)}%` : ""}${fix.scale > 0 && (fix.dx || fix.dy) ? ", " : ""}${fix.dx || fix.dy ? "movido" : ""}`);
      }
    }
    if (!changes.length) continue;
    scenes[i] = s;
    applied.push(`Escena ${i + 1}: ${fix.problem.trim() || "arreglo"} → ${changes.join("; ")}.`);
  }
  // A scene that changed template keeps the writer's camera only if it still fits (a hand-picked camera stays).
  return { script: { ...script, scenes: planCameras(scenes, script.tone) }, applied };
}
