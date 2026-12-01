// Voice in the Chat, free and in the browser (Claude's API does not listen or speak): "Dictar" uses the browser's own
// speech recognition, and "Escuchar" reads a reply with the computer's own voices. Pure parts: what of a reply is read
// aloud, how it is cut for the speech engine, which voices are offered, and how dictated words join the draft.
import { splitReply } from "./chat.ts";

export const DICTATION_LANG = "es-AR";
export const SPEECH_RATES = [0.8, 0.9, 1, 1.1, 1.25, 1.5] as const;
export const CODE_SAID = "Te dejé un bloque en la pantalla.";
export const NO_DICTATION =
  "Este navegador no trae dictado (anda en Chrome y en Edge). Usá el del sistema, que escribe en cualquier cuadro: Windows + H en Windows, o Fn dos veces en Mac.";

// The part of a reply worth hearing: prose only. Code blocks (prompts, HTML) are not read; one short line says there is
// one. The «Fuentes:» list at the end is left out, a Markdown link is read by its text, a bare address is dropped, and
// Markdown marks (#, *, `, >, list dashes) go.
export function spokenText(reply: string): string {
  const parts = splitReply(reply);
  const prose = parts.filter((p) => p.kind === "text").map((p) => p.text);
  const hasCode = parts.some((p) => p.kind === "code");
  const text = prose
    .join("\n\n")
    .replace(/\n+Fuentes:\n[\s\S]*$/, "")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|[\s(])[*_](?=\S)/gm, "$1")
    .replace(/(?<=\S)[*_](?=[\s).,;:!?]|$)/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ +\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return [text, hasCode ? CODE_SAID : ""].filter(Boolean).join("\n\n");
}

// Pieces of at most `max` letters, cut after a sentence when it can (some browsers stop a long utterance midway).
export function speechChunks(text: string, max = 220): string[] {
  const sentences = text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: string[] = [];
  let cur = "";
  const push = () => {
    if (cur) out.push(cur);
    cur = "";
  };
  for (const s of sentences) {
    if (s.length > max) {
      push();
      let rest = s;
      while (rest.length > max) {
        const cut = rest.lastIndexOf(" ", max);
        const at = cut > max / 2 ? cut : max;
        out.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      cur = rest;
      continue;
    }
    if ((cur + " " + s).trim().length > max) push();
    cur = (cur ? `${cur} ` : "") + s;
  }
  push();
  return out;
}

export type VoiceInfo = { name: string; lang: string; local: boolean };

// Spanish voices only: Argentina first, then Latin America, then Spain; within each, the natural (online) ones first.
export function spanishVoices(voices: VoiceInfo[]): VoiceInfo[] {
  const region = (lang: string) => {
    const l = lang.toLowerCase().replace("_", "-");
    if (l === "es-ar") return 0;
    if (/^es-(419|us|mx|uy|cl|co|pe|py|bo|ve|ec|cr|gt|hn|ni|pa|sv|do|pr|cu)$/.test(l)) return 1;
    if (l === "es" || l === "es-es") return 2;
    return 3;
  };
  const natural = (v: VoiceInfo) => (/natural|online|neural/i.test(v.name) ? 0 : 1);
  return voices
    .filter((v) => /^es([-_]|$)/i.test(v.lang))
    .sort((a, b) => region(a.lang) - region(b.lang) || natural(a) - natural(b) || a.name.localeCompare(b.name));
}

// The voice to use: the saved one while it is still installed, else the first Spanish voice, else none (the browser's
// default reads it).
export function pickVoice(voices: VoiceInfo[], saved: string): VoiceInfo | null {
  const spanish = spanishVoices(voices);
  return spanish.find((v) => v.name === saved) ?? spanish[0] ?? null;
}

// Dictated words added to what is already in the box, with one space between.
export function joinDictation(draft: string, said: string): string {
  const words = said.trim();
  if (!words) return draft;
  if (!draft.trim()) return words.charAt(0).toUpperCase() + words.slice(1);
  return /\s$/.test(draft) ? draft + words : `${draft} ${words}`;
}

export function dictationError(code: string): string {
  if (code === "not-allowed" || code === "service-not-allowed") return "El navegador no dejó usar el micrófono: permitilo en el candado de la barra de direcciones y probá de nuevo.";
  if (code === "audio-capture") return "No encontré un micrófono. Revisá que esté conectado y elegido en el sistema.";
  if (code === "network") return "El dictado del navegador necesita internet y no pudo conectarse.";
  if (code === "language-not-supported") return "El dictado de este navegador no trae castellano.";
  return "";
}
