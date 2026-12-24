---
paths:
  - "shared/{lyrics,lyricAct,lyricPulse,plates,clock,syncDraw,demucs}.ts"
  - "server/{lyrics,sync,demucs,run,clock-check,clock-cli}.ts"
  - "src/lib/{lyricRender,plateDraw}.ts"
  - "src/components/{LyricStudio,LyricPreview,LyricVideoTab,LyricSync,LyricElements,LyricPlates,ClockPanel}.tsx"
---

# Lyric videos, the Reloj and Demucs

- Series of type music make lyric videos instead of stories (`LyricStudio`): song + lyrics in any language (Spanish,
  Guaraní, Japanese, Korean, romanized) with an optional second line (romanization, or a translation into Spanish,
  Guaraní, English, Portuguese, Japanese, Korean, French, Italian or a language the person types;
  `piece.secondLanguage`/`secondOther`; section headers like "Chorus (X):" are skipped by `splitLyrics`), synced
  automatically (`alignLyrics` matches the transcription letter by letter) or by tapping, drawn by `lib/lyricRender.ts`
  on an organic background or the piece's own photo/video. After sync, the Elementos tab times up to six graphics to a
  line (an app-drawn motif, or a pasted PNG, JPG or SVG rasterized with scripts removed, drawn whole). The person
  confirms the song's rights before rendering; the credit and the "Fondo hecho con IA" notice are on by default. The
  Reloj tab is the timing contract on top of that renderer (`ClockPanel`, `POST /api/projects/:id/sync`).
- Lyric and motion timing has two clocks and no third (`shared/clock.ts`, `shared/syncDraw.ts`). Cuts, clicks and body
  accents sit on the kick, measured on the drums stem only (low-pass ~150 Hz, hat onsets dropped). If Demucs and a drums
  stem are both missing, the clock stops: it never reads peaks off the master (the Reloj says so and "Armar reloj" stays
  off). The automatic lyric sync reports the lyric words it really heard (`alignLyrics`' `share`); under 70 %
  (`voiceStemHelps`) it suggests hearing the Demucs vocal stem. Lyrics sit on the word, aligned on the vocal stem
  (WhisperX, stable-ts, or whisper-1 on that stem), and are never snapped to the beat. A missing vocal time stays
  missing. Dance is written onto the kick, not extracted from audio or a pose detector. Every frame of the mute preview
  is a pure function of t (`drawSyncFrame`: no timers, no Math.random, no state between frames). Colour and type come
  from the series brand. Banned default: centred text, a gradient, a fade-in, an end logo. A big cut lands on a
  downbeat. An accent lands on a kick. Before a shot is accepted, critique (`POST .../sync/critique`, or `npx tsx
  server/clock-cli.ts critique --project ID`) renders a contact sheet (start, middle, end, and 12 frames on the hit),
  names the worst problems and applies one pass. A failed pass is not "nothing to fix". It is not done while the lyric
  gate is short of N/N or a hit sits outside one frame. `findBeats` on the master stays the story-cut helper only.
- Lyric videos pulse (organic background, Grok layers, "beat" elements) on the Reloj's kick grid when it has one
  (`shared/lyricPulse.ts`: `lyricPulse`, `pulseAt` = downbeats for the big move, kicks for small accents, `layerHits` =
  downbeats); with no drums stem they fall back to `findBeats` on the master as decoration only (never a cut, never the
  Reloj) and the Video tab says so (`pulseNote`).
- Lyric videos: "La letra actúa el canto" (`piece.act`, on for new pieces and off for old ones that already have lyrics;
  `shared/lyricAct.ts`): a word that was heard by the auto sync (`LyricWord.heard`, set by `alignLyrics`) and held at
  least 0.6 s stretches horizontally while it is sung (`stretchAt`, at most +20 %, rows break on the peak width), and a
  word in the song's loudest tenth and at least 3 dB over its median (`loudCut`) shakes slightly (`shakeAt`, half on
  calm). Loudness is `LyricWord.level`, the vocal-stem RMS from `wordLevels` (Demucs in `/api/lyrics/sync` voice=demucs
  or `/api/lyrics/levels`, or a stem uploaded and measured in the browser), never the master.
- The automatic sync and the Reloj match the lyrics to what was heard with the same `matchLetters` (shared/lyrics.ts):
  the longest run of letters both have, in order, up to `MAX_TABLE` letters × letters. Past that nothing is matched: the
  automatic sync spreads the words evenly and the Reloj leaves them missing.
