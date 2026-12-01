// The browser's own voice tools for the Chat, free: speech recognition for "Dictar" (Chrome and Edge send the audio to
// their own service to turn it into text) and the computer's voices for "Escuchar" (speechSynthesis). Nothing here
// records or saves audio; the only thing kept is the text that lands in the message box.
import { DICTATION_LANG, dictationError, pickVoice, speechChunks, type VoiceInfo } from "../../shared/speech.ts";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionClass(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const dictationSupported = () => typeof window !== "undefined" && recognitionClass() !== null;

// Listens until stop() (or until the browser ends it). `onFinal` gets each finished phrase, `onInterim` the words still
// being heard; `onEnd` runs once, with an error message in Spanish when there was one worth showing.
export function startDictation(on: { onFinal: (text: string) => void; onInterim: (text: string) => void; onEnd: (error: string) => void }): () => void {
  const Rec = recognitionClass();
  if (!Rec) {
    on.onEnd("");
    return () => undefined;
  }
  const rec = new Rec();
  rec.lang = DICTATION_LANG;
  rec.continuous = true;
  rec.interimResults = true;
  let error = "";
  rec.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i];
      const text = result[0]?.transcript ?? "";
      if (result.isFinal) on.onFinal(text);
      else interim += text;
    }
    on.onInterim(interim);
  };
  rec.onerror = (e) => {
    error = dictationError(e.error) || error;
  };
  rec.onend = () => {
    on.onInterim("");
    on.onEnd(error);
  };
  try {
    rec.start();
  } catch {
    on.onEnd("El dictado no pudo arrancar. Probá de nuevo.");
  }
  return () => rec.stop();
}

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export function listVoices(): VoiceInfo[] {
  if (!speechSupported()) return [];
  return window.speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang, local: v.localService }));
}

// Voices arrive a moment after the page loads in some browsers.
export function onVoicesChanged(run: () => void): () => void {
  if (!speechSupported()) return () => undefined;
  window.speechSynthesis.addEventListener("voiceschanged", run);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", run);
}

// Reads the text in pieces with the chosen Spanish voice; `onEnd` runs when it finishes or is stopped.
export function speak(text: string, opts: { voice: string; rate: number; onEnd: () => void }): void {
  if (!speechSupported()) return opts.onEnd();
  const synth = window.speechSynthesis;
  synth.cancel();
  const chunks = speechChunks(text);
  if (!chunks.length) return opts.onEnd();
  const chosen = pickVoice(listVoices(), opts.voice);
  const voice = chosen ? synth.getVoices().find((v) => v.name === chosen.name) : undefined;
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang ?? DICTATION_LANG;
    if (voice) u.voice = voice;
    u.rate = opts.rate;
    if (i === chunks.length - 1) {
      u.onend = opts.onEnd;
      u.onerror = opts.onEnd;
    }
    synth.speak(u);
  });
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}

// "Lectura de mesa": one line said with a given voice and pitch; `onStart` when the first piece starts sounding and
// `onEnd` when the last one ends (or it was stopped), so the time it took can be measured.
export function speakLine(text: string, opts: { voice: string; rate: number; pitch: number; onStart: () => void; onEnd: (stopped: boolean) => void }): void {
  if (!speechSupported()) return opts.onEnd(true);
  const synth = window.speechSynthesis;
  const chunks = speechChunks(text);
  if (!chunks.length) return opts.onEnd(false);
  const voice = opts.voice ? synth.getVoices().find((v) => v.name === opts.voice) : undefined;
  chunks.forEach((chunk, i) => {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = voice?.lang ?? DICTATION_LANG;
    if (voice) u.voice = voice;
    u.rate = opts.rate;
    u.pitch = opts.pitch;
    if (i === 0) u.onstart = () => opts.onStart();
    if (i === chunks.length - 1) {
      u.onend = () => opts.onEnd(false);
      u.onerror = (e) => opts.onEnd((e as SpeechSynthesisErrorEvent).error === "interrupted" || (e as SpeechSynthesisErrorEvent).error === "canceled");
    }
    synth.speak(u);
  });
}
