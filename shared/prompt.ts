import type { SeriesLook } from "./series.ts";

// The series look as one line of camera words and flaws, in the order the look is written ("" with no look).
export function lookPhrase(look?: SeriesLook): string {
  if (!look) return "";
  return [look.camera, look.flash, look.grain, look.focus, look.light, look.extra]
    .map((v) => v.trim().replace(/[.;,]+$/, ""))
    .filter(Boolean)
    .join("; ");
}

// With no series look, an honest photo with its flaws, never the polished "cinematic" kind (polishWords).
export const PLAIN_PHOTO = "Ordinary unretouched photograph from a real camera, natural light, slight noise, real skin and surfaces";
// The same for a clip. Lives here so the ad sequence and the speaker prompt share it without importing each other.
export const PLAIN_VIDEO = "Ordinary unretouched phone video, natural light, slight noise, real skin";

// The full text sent to an image generator API for a single shot. The series look leads the closing words; without
// one, the plain photo line does.
// A prompt that is already whole (Imagen fija, Estáticos, the metaphor scenes: the look and the no-text rule are in
// it) goes as it is, with the same two guardrails added when it does not say them yet.
export const NO_TEXT_GUARD = "No text, letters, signs, logos or brand names in the image.";
export const NO_FIGURES_GUARD = "No real public figures.";
export function readyImagePrompt(prompt: string): string {
  const body = prompt.trim();
  const end = /[.!?]$/.test(body) ? body : `${body}.`;
  return [end, body.includes(NO_TEXT_GUARD) ? "" : NO_TEXT_GUARD, body.includes(NO_FIGURES_GUARD) ? "" : NO_FIGURES_GUARD].filter(Boolean).join(" ");
}

export function buildImagePrompt(prompt: string, style: string, look = ""): string {
  const parts = [prompt, style].map((p) => p.trim().replace(/\.+$/, "")).filter(Boolean);
  const camera = look.trim() ? `Look: ${look.trim().replace(/\.+$/, "")}` : PLAIN_PHOTO;
  return `${parts.join(". ")}. ${camera}. No text, letters, signs, logos or brand names in the image. No real public figures.`;
}

// Storyboard sketches made with an image tool live in the project's image slots SKETCH_BASE + shot index.
export const SKETCH_BASE = 400;
// The app's own pencil sketch of a shot (src/lib/sketch.ts), drawn by the browser and kept in the project folder so
// pieza.md can show it: boceto-app-01.png for the first shot. Uploaded sketches stay boceto-NN.<ext>.
export const appSketchFile = (index: number) => `boceto-app-${String(index + 1).padStart(2, "0")}.png`;
export const APP_SKETCH = /^boceto-app-(\d{2})\.png$/;

// The drawn storyboard's "Boceto con IA": the shot's frozen moment as a quick pencil sketch, to check framing and
// staging before paying for the real image. The look's flaws and the realism words go; no colour, no text.
export function sketchPrompt(visualPrompt: string, format: "vertical" | "horizontal"): string {
  const moment = visualPrompt
    .replace(/\b(photo-?realistic|hyper-?realistic|realistic|photograph(ic)?|photo|cinematic|film still|film grain|grain(y)?|bokeh|shallow depth of field|depth of field|muted colou?rs?|warm colou?rs?|cold colou?rs?|35mm|50mm|85mm|f\/\d(\.\d)?|skin (texture|pores)[^,.]*|visible pores|freckles)\b/gi, "")
    .replace(/\s+,/g, ",")
    .replace(/(,\s*){2,}/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*(?=[.;]|$)/g, "")
    .replace(/\s+\./g, ".")
    .trim();
  return `Rough storyboard sketch, pencil on white paper, loose confident lines, grey shading only, no colour, no text, no logos, simple faces with no likeness of any real person. ${format === "vertical" ? "Vertical 9:16 frame" : "Horizontal 16:9 frame"}. The moment: ${moment}`;
}

// What the person pastes into their image tool: the prompt is already complete for that tool,
// so only the frame shape is added as a reminder (the tool's own control sets it).
export function buildCopyPrompt(prompt: string, format: "vertical" | "horizontal"): string {
  return `${prompt.trim()} ${format === "vertical" ? "Vertical 9:16." : "Horizontal 16:9."}`;
}
