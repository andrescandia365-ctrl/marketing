// "Sin clave" (idea 81): what each button that still needs a key offers instead, in the same words everywhere. The
// writer's jobs go to claude.ai by copy and paste (shared/handoff.ts); these are the ones no chat can do for the app.

// A generated voice is OpenAI's speech API: without OPENAI_API_KEY the line is recorded here, uploaded from
// anywhere (a voice made on a website, for example), or said by Grok inside the clip.
export const NO_VOICE_KEY =
  "Sin clave de voz (OPENAI_API_KEY): grabala acá, subí un audio hecho en otro lado (por ejemplo en ElevenLabs) o hacé que Grok la diga en el clip.";
export const NO_VOICE_KEY_SHORT = "Sin clave de voz: grabala o subí un audio.";

// Listening to a song or a voice (whisper-1) also needs OPENAI_API_KEY; each place has a way without it.
export const NO_LISTEN_KEY = {
  lyrics: "Sin OPENAI_API_KEY no escucha la canción: sincronizá tocando, o importá un .lrc con los tiempos.",
  words: "Sin OPENAI_API_KEY los tiempos de cada palabra se estiman por el largo de la voz.",
  narration: "Sin OPENAI_API_KEY la app corta en las pausas; con la clave, encuentra cada línea por sus palabras.",
  clips: "Sin OPENAI_API_KEY: pegá la transcripción a mano.",
} as const;
