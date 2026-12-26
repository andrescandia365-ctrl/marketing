// The pace of each funnel floor in numbers (idea 83): how long an explainer's scenes last on each floor in each voice,
// and the notices when a piece goes against its floor. A notice never blocks: the person decides. Pure and light (the
// story's screen loads it); each kind of piece measures itself: storyPace and boardPace here, the explainer in
// shared/motionQuality.ts (motionPace), an ad's piece with adPace.
import { FLOOR_INFO, isFloor, type Floor } from "./funnel.ts";
import { storyMap } from "./storyMap.ts";
import { timeShots } from "./template.ts";
import { secondsText } from "./text.ts";
import type { Board, Story } from "./schema.ts";

export type Voice = "dry" | "warm" | "absurdist";
export const VOICE_NAME: Record<Voice, string> = { dry: "Seco", warm: "Cálido", absurdist: "Absurdo" };

// Seconds a scene of an explainer lasts, about. The floor sets the pace; the voice moves it a little.
export const FLOOR_SCENE_SECONDS: Record<Floor, Record<Voice, readonly [number, number]>> = {
  arriba: { dry: [2.5, 4.5], warm: [2, 4], absurdist: [2, 3] },
  medio: { dry: [4, 6], warm: [3.5, 5.5], absurdist: [2.5, 4.5] },
  abajo: { dry: [4.5, 7], warm: [4, 6], absurdist: [3.5, 5] },
};
// The synthesized score's tempo (the app plays 80 to 130).
export const FLOOR_BPM: Record<Floor, readonly [number, number]> = { arriba: [110, 125], medio: [95, 110], abajo: [80, 95] };
// In a story, a stretch with nothing new longer than this is a "bache" (shared/storyMap.ts: 8 s with no floor).
export const STORY_QUIET: Record<Floor, number> = { arriba: 6, medio: 8, abajo: 8 };
// In an explainer, the longest stretch with nothing new before it is said. Over 4 s it blocks on any floor (quietGaps).
export const SCENE_QUIET: Record<Floor, number> = { arriba: 3, medio: 4, abajo: 4 };

const OPENING = 5;
const CALL = 3;
// An ad's piece on the bottom floor leaves air: this share of the words its seconds take.
const CALM_WORDS = 0.8;
// Only a piece long enough to have parts is judged by them (an ad's hook made as an explainer lasts 3 or 4 s).
const WHOLE = 12;

const range = ([lo, hi]: readonly [number, number]) => `de ${lo.toString().replace(".", ",")} a ${hi.toString().replace(".", ",")} s`;
export const sceneRangeText = (floor: Floor, voice: Voice): string => range(FLOOR_SCENE_SECONDS[floor][voice]);

// How many scenes a piece of `total` seconds takes at that pace.
export function sceneCount(total: number, [lo, hi]: readonly [number, number]): [number, number] {
  const least = Math.max(1, Math.ceil(total / hi));
  return [least, Math.max(least, Math.floor(total / lo))];
}

// The explainer writer's pace line on a floor, before the voice's own way of cutting and sounding.
export function scenePace(floor: Floor, voice: Voice, total: number | null): string {
  const [lo, hi] = FLOOR_SCENE_SECONDS[floor][voice];
  const [bpmLo, bpmHi] = FLOOR_BPM[floor];
  const [least, most] = total ? sceneCount(total, [lo, hi]) : [0, 0];
  const count = total ? (least === most ? `, so about ${least} scene${least === 1 ? "" : "s"} in ${total} seconds` : `, so ${least} to ${most} scenes in ${total} seconds`) : "";
  const shape = {
    arriba: "the second scene is on screen before second 5 and something new comes about every 2 seconds",
    medio: "the second scene is on screen before second 5 and from there one idea per scene, held to be read",
    abajo: "few scenes, one claim each, with its words and labels arriving one by one; the last scene, the call, stays 3 seconds or more once it is all in",
  }[floor];
  return `scenes of about ${lo} to ${hi} seconds${count}; ${shape}; music of about ${bpmLo} to ${bpmHi} bpm`;
}

// A piece this short (an ad's hook made as an explainer) has no pace to measure, so nothing is said about it.
export const hasPace = (total: number): boolean => total > OPENING;

export type PaceNote = { id: string; text: string; at?: number };
export type PaceFacts = {
  floor?: string | null;
  total: number;
  // The seconds where something different comes on, the start included: shots, scenes, or spoken lines in a story.
  starts: readonly number[];
  // What the piece opens with, how long it lasts and how to give it a change ("la toma 1", 6, "hacela…").
  opening: { what: string; seconds: number; fix: string };
  // The part of the piece, 0 to 1, that is the pain, and that shows the product at work.
  pain?: number;
  product?: number;
  // When the product first comes on (null: it never does).
  productAt?: number | null;
  // Stretches with nothing new over the floor's limit.
  quiet?: readonly { from: number; to: number }[];
  // A scene's average seconds, against its floor and voice.
  scenes?: { average: number; voice: Voice };
  // How long the call stays once all of it is on screen.
  call?: number;
};

const share = (x: number) => `${Math.round(x * 100)} %`;

// What goes against the floor, in Spanish: what was measured and what this floor asks for. [] with no floor.
export function paceNotes(f: PaceFacts): PaceNote[] {
  if (!isFloor(f.floor)) return [];
  const floor = f.floor;
  const { label } = FLOOR_INFO[floor];
  const notes: PaceNote[] = [];
  const add = (id: string, text: string, at?: number) => notes.push({ id: `ritmo:${id}`, text, ...(at !== undefined && { at }) });

  if (floor !== "abajo" && hasPace(f.total) && f.starts.filter((t) => t < OPENING - 0.01).length < 2) {
    add("apertura", `En los primeros 5 segundos no cambia nada: ${f.opening.what} dura ${secondsText(f.opening.seconds)}. En ${label} conviene que algo cambie antes: ${f.opening.fix}`, 0);
  }
  for (const q of f.quiet ?? []) {
    add(`quieto:${q.from.toFixed(1)}`, `Entre ${secondsText(q.from)} y ${secondsText(q.to)} no aparece nada nuevo. En ${label} conviene que pase algo cada 2 s.`, q.from);
  }
  if (f.scenes && f.total >= WHOLE) {
    const [lo, hi] = FLOOR_SCENE_SECONDS[floor][f.scenes.voice];
    const slow = f.scenes.average > hi * 1.25;
    if (slow || f.scenes.average < lo * 0.75) {
      add("escenas", `Las escenas duran ${secondsText(f.scenes.average)} en promedio: ${slow ? "va lento" : "van apuradas"} para ${label}. Con tono ${VOICE_NAME[f.scenes.voice]} conviene ${range([lo, hi])}.`);
    }
  }
  if (f.total >= WHOLE) {
    if (floor === "arriba" && f.pain !== undefined && f.pain < 0.35) add("peso", `El dolor ocupa el ${share(f.pain)} de la pieza. En ${label} es lo que más pesa: cerca de la mitad.`);
    if (floor === "medio" && f.product !== undefined && f.product < 0.3) add("peso", `El producto en uso ocupa el ${share(f.product)} de la pieza. En ${label} es lo que más pesa: cerca de la mitad.`);
    if (floor === "abajo" && f.pain !== undefined && f.pain > 0.35) add("peso", `El dolor ocupa el ${share(f.pain)} de la pieza. En ${label} alcanza con una o dos líneas: el lugar es para la prueba y el llamado.`);
    // A storyboard's first shot can last 6 s, so the second one is still "right after".
    if (floor === "abajo" && f.productAt !== undefined && (f.productAt === null || f.productAt > 7)) {
      add("producto", f.productAt === null ? `El producto no aparece. En ${label} es lo primero que se muestra, después de una línea del dolor.` : `El producto aparece recién a los ${secondsText(f.productAt)}. En ${label} conviene mostrarlo enseguida, después de una línea del dolor.`, f.productAt ?? undefined);
    }
  }
  if (floor === "abajo" && f.total >= WHOLE && f.call !== undefined && f.call < CALL - 0.05) {
    add("llamado", `El llamado queda ${secondsText(Math.max(0, f.call))} entero en pantalla. En ${label} dale 3 s o más, para que se lea qué hacer y cómo.`, Math.max(0, f.total - 0.1));
  }
  return notes;
}

// The notices as a director's note, for the writer to fix.
export function paceAsNote(notes: readonly PaceNote[], floor?: string | null): string {
  if (!isFloor(floor) || !notes.length) return "";
  return `Ajustá el ritmo al piso ${FLOOR_INFO[floor].label} del embudo, sin cambiar lo que funciona:\n${notes.map((n) => `- ${n.text}`).join("\n")}`;
}

// The part of the seconds that `mine` says yes to.
const part = <T extends { start: number; end: number }>(rows: readonly T[], total: number, mine: (row: T) => boolean) =>
  total > 0 ? rows.filter(mine).reduce((n, r) => n + (r.end - r.start), 0) / total : 0;

// A written story, at the speaking pace: its lines are what changes.
export function storyPace(story: Pick<Story, "topics" | "loops" | "callbacks" | "runner">, floor?: string | null): PaceNote[] {
  if (!isFloor(floor)) return [];
  const { rows, total } = storyMap(story);
  if (!rows.length) return [];
  return paceNotes({
    floor,
    total,
    starts: rows.map((r) => r.start),
    opening: { what: "la primera línea", seconds: rows[0].end, fix: "partila en dos, o que le conteste otro personaje." },
    pain: part(rows, total, (r) => r.beat === "negative"),
    product: part(rows, total, (r) => r.beat === "good"),
    productAt: rows.find((r) => r.beat === "good")?.start ?? null,
  });
}

// A camera jump written in a shot's video prompt, in the words the writer is given (FLOOR_FEEL).
const JUMP = /\b(whip[- ]?pans?|snap[- ]?zooms?|crash[- ]?zooms?|cuts? to|snaps? to|whips? to)\b/i;

// A storyboard: its shots, and what changes inside the first one (a transform's frames, a continuous take's beats, or a
// jump of the camera its video prompt asks for).
export function boardPace(board: Pick<Board, "shots">, floor?: string | null): PaceNote[] {
  if (!isFloor(floor) || !board.shots.length) return [];
  const shots = timeShots(board.shots);
  const [first] = shots;
  const total = shots[shots.length - 1].end;
  // A transform changes from its first second to its last, whatever its length (10 or 15 s).
  const moves = first.kind === "transform" || JUMP.test(first.videoPrompt);
  const inside = first.timeline.length > 1 ? first.timeline.slice(1).map((b) => b.from) : moves ? [OPENING / 2] : [];
  return paceNotes({
    floor,
    total,
    starts: [...inside, ...shots.map((s) => s.start)],
    opening: { what: "la toma 1", seconds: first.seconds, fix: "pedí en su prompt de video que la cámara salte a otro detalle (whip pan o snap zoom)." },
    pain: part(shots, total, (s) => s.beat === "negative"),
    product: part(shots, total, (s) => s.beat === "good"),
    productAt: shots.find((s) => s.beat === "good")?.start ?? null,
  });
}

// One piece of an ad (a hook, a meat or a CTA) on the bottom floor: said too fast, it does not sound calm. `fits`: the
// words its seconds take (wordsFor in shared/ads.ts).
export function adPace(piece: { funnel?: string | null; text: string; seconds: number }, fits: number): PaceNote[] {
  if (piece.funnel !== "abajo") return [];
  const words = piece.text.trim().split(/\s+/).filter(Boolean).length;
  const calm = Math.max(2, Math.round(fits * CALM_WORDS));
  // One word over is not worth a notice.
  if (words <= calm + 1) return [];
  return [{ id: "ritmo:apuro", text: `Son ${words} palabras en ${secondsText(piece.seconds)}: va apurado para ${FLOOR_INFO.abajo.label}. Con unas ${calm} se dice tranquilo.` }];
}
