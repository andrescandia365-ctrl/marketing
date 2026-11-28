// "Lo grabé yo (sin IA)": a clip of a Publicidad piece the person filmed with a camera. Such a piece needs no Grok
// prompt, carries no "Imágenes ilustrativas" notice and fills the screen. The mark is refused when the file itself says
// an AI made it (IPTC digital source type in its C2PA or XMP metadata); nothing in the file is removed or changed.
// "Lista para grabar": the hooks to film, in order, each with its line and the file name the bulk upload reads.
import { grokSequence } from "./adsSequence.ts";
import { slotName } from "./adsBulk.ts";
import type { AdsMedia, Hook } from "./ads.ts";
import { speakerDisclosure, type SpeakerSound } from "./adsSpeaker.ts";

// IPTC "digital source type" values for media made by a generative model, as written by C2PA manifests and XMP
// (Iptc4xmpExt:DigitalSourceType): fully generated, and a capture with generated parts. Long, so a match in compressed
// video data by chance is practically impossible. A phone camera that signs its videos writes
// "digitalCapture" instead, which is not on this list.
export const AI_SOURCE_MARKERS = ["trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia"] as const;

export const FILMED_REFUSED =
  "Este archivo dice en sus datos que lo hizo una IA, así que no se puede marcar como grabado por vos. Queda como clip de IA, con su aviso.";
export const FILMED_NOTE =
  "La app revisa los datos del archivo: si dicen que lo hizo una IA, no deja marcarlo. Las marcas invisibles (como SynthID) no se pueden leer: ahí vale tu palabra.";

// Where the AI marker sits in the bytes, or null. `indexOf` is the buffer's own search (Buffer#indexOf on the server).
export function aiSourceIn(search: (needle: string) => number): string | null {
  for (const marker of AI_SOURCE_MARKERS) if (search(marker) >= 0) return marker;
  return null;
}

type ClipLike = { filmed?: boolean } | null | undefined;

// The clips a piece's render plays: one, or one per Grok slot for a meat longer than 15 s. A piece counts as filmed only
// when every one of them is a filmed clip (a missing slot would show the piece's image, made with AI).
export function pieceFilmed(media: AdsMedia | undefined, seconds: number, element?: "e1" | "e2" | "e3"): boolean {
  if (!media) return false;
  if (element) return Boolean(media.elements?.[element]?.clip?.filmed);
  if (media.clip?.explainer) return false;
  const slots = grokSequence(seconds);
  if (slots.length <= 1) return Boolean(media.clip?.filmed);
  const clips: ClipLike[] = media.clips ?? [];
  return slots.every((_, i) => Boolean(clips[i]?.filmed));
}

// Any filmed clip at all (to show the mark on the card even while a sequence is half done).
export function anyFilmed(media: AdsMedia | undefined): boolean {
  if (!media) return false;
  return Boolean(media.clip?.filmed || media.clips?.some((c) => c?.filmed) || Object.values(media.elements ?? {}).some((e) => e?.clip?.filmed));
}

const idNumber = (id: string) => Number(id.replace(/\D/g, "")) || 0;

export type RecordingRow = { id: string; file: string; seconds: number; level: number; line: string; onScreen: string; done: boolean };

// The hooks to film: approved first, then pending (rejected and archived are left out), by number (H2 before H10).
// `onlyMissing` leaves out the ones already filmed.
export function recordingRows(hooks: Hook[], media: Record<string, AdsMedia | undefined>, onlyMissing = false): RecordingRow[] {
  const rank = (h: Hook) => (h.status === "approved" ? 0 : 1);
  return hooks
    .filter((h) => h.status === "approved" || h.status === "pending")
    .sort((a, b) => rank(a) - rank(b) || idNumber(a.id) - idNumber(b.id))
    .map((h) => ({
      id: h.id,
      file: `${slotName(h.id, { count: Math.max(1, grokSequence(h.seconds).length), index: 0 })}.mp4`,
      seconds: h.seconds,
      level: h.level,
      line: h.text.trim(),
      onScreen: h.onScreenText.trim(),
      done: pieceFilmed(media[h.id], h.seconds),
    }))
    .filter((r) => !onlyMissing || !r.done);
}

export const RECORDING_TIPS = [
  "Celular en vertical (9:16), con la cámara del teléfono: sin filtros y sin apps que agreguen su logo.",
  "Un archivo por hook, nombrado como dice la lista (H12.mp4). Así «Subir clips en lote» pone cada uno en su pieza.",
  "Arrancá a grabar, esperá un segundo en silencio y recién ahí decí la línea, mirando a cámara.",
  "La pieza dura pocos segundos: si la línea no entra cómoda, decila más corta antes que más rápido.",
  "Dejá libre la franja de arriba y la de abajo: ahí van el título y los subtítulos, y la app de la red tapa los bordes.",
  "Al subirlos, prendé «Son grabaciones mías (sin IA)».",
];

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));

// The list as plain text, to print or keep on the phone.
export function recordingText(seriesName: string, rows: RecordingRow[]): string {
  const head = [`Lista para grabar · ${seriesName} · ${rows.length} ${rows.length === 1 ? "hook" : "hooks"}`, "", ...RECORDING_TIPS.map((t) => `- ${t}`), ""];
  const body = rows.map((r) =>
    [
      `${r.done ? "[x]" : "[ ]"} ${r.id} · ${fmt(r.seconds)} s · nivel ${r.level} · archivo: ${r.file}`,
      `    Decí: «${r.line || "(sin texto)"}»`,
      ...(r.onScreen ? [`    En pantalla (lo pone la app): ${r.onScreen}`] : []),
    ].join("\n"),
  );
  return [...head, ...body].join("\n") + "\n";
}

// The notice on a render. A filmed piece needs none. The AI pieces keep theirs: a character's ("Que lo diga un
// personaje", when it has footage) or the look's. In a whole-ad render (one notice for all) the notice stays while any
// piece is not filmed.
export type NoticePart = { filmed: boolean; speaker: SpeakerSound | null };
export function noticeFor(parts: NoticePart[], fallback: string): string {
  const ai = parts.filter((p) => !p.filmed);
  if (!ai.length) return "";
  const said = ai.map((p) => p.speaker).filter((s): s is SpeakerSound => s !== null);
  if (!said.length) return fallback;
  return speakerDisclosure(said.includes("clip") ? "clip" : "voice");
}

// "Cuadro completo" keeps a tool's watermark in view. A camera recording has none, so a render made only of filmed
// pieces fills the screen.
export const fullFrameFor = (filmed: boolean[], fullFrame: boolean) => fullFrame && !(filmed.length > 0 && filmed.every(Boolean));
