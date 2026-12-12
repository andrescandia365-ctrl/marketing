// "Lectura de mesa" (idea 79): who reads which line. Each speaker gets a Spanish voice of the computer in turn; when
// there are fewer voices than speakers, the pitch changes so two characters never sound the same.
import type { VoiceInfo } from "./speech.ts";

const PITCHES = [1, 0.8, 1.25, 0.9, 1.15];

export function castVoices(speakers: string[], voices: VoiceInfo[]): Record<string, { voice: string; pitch: number }> {
  const out: Record<string, { voice: string; pitch: number }> = {};
  const unique = [...new Set(speakers)];
  unique.forEach((s, i) => {
    const n = Math.max(1, voices.length);
    out[s] = { voice: voices[i % n]?.name ?? "", pitch: PITCHES[Math.floor(i / n) % PITCHES.length] };
  });
  return out;
}

// The read's verdict against the piece's length: under, inside or over the range (with 15 % of slack, like the story).
export function readVerdict(seconds: number, target: { min: number; max: number }): "corta" | "justa" | "larga" {
  if (seconds < target.min * 0.8) return "corta";
  if (seconds > target.max * 1.15) return "larga";
  return "justa";
}
