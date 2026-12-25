---
paths:
  - "server/{claude,voice,demo}.ts"
  - "server/engine.md"
  - "shared/{schema,template,checks,moves,segment,storyText,storyMap,punch,tableRead,prompt,setupEdit,transformScreen,musicLike,audio,sound,room}.ts"
  - "src/components/{MenuPicker,StoryView,StoryNotes,StoryTools,PunchPanel,WritersRoom,BoardView,ScriptView,ProductionView,VideoPanel,SetupsPanel,Audio,NarrationImport,ProductPanel,CorrespondentOffer,BriefForm,Checks,shotBits}.tsx"
  - "src/lib/{render,encode,sketch,sketchFiles,markdown,narration,clipMusic}.ts"
  - "src/{App,useProject}.{ts,tsx}"
---

# Stories: menu, story, storyboard, production

## Story and storyboard

- Claude returns `beat`/`role`/`disclosure` as plain strings; `normalizeStory()`/`normalizeBoard()` map them to strict
  values. Shots last exactly 6, 10 or 15 s (Grok's clip lengths; `snapSeconds`).
- Every menu idea and story has a `problem` (the problem it solves, plain words) shown before its hook `title`.
- Every story topic tags the playbook moves it really uses (`moves`, ids from `shared/moves.ts`, PLAYBOOK §2.5;
  `normalizeStory` maps names, old stories get `[]`). The story shows them per topic and as the piece's coverage; a
  tagged story with no Turn or no Button is blocked ("Sin Giro", "Sin Botón"); the writers' room counts moves across the
  series (`overusedMoves`, also in `roomBrief`). With no published piece that count is every saved piece, as before.
  Once one is published, only the published pieces are counted and an unpublished canon line is still in drafts
  (`publishedIds`; the published list itself belongs to a later phase). "5 variantes de gancho" (`POST
  /api/story/hooks`, `HookVariants`, PLAYBOOK §3) writes five hooks, each with its move and the viewer's awareness level
  1–5: one can become the story's hook, and the five go to Publicidad as pending hooks.
- The writer grades its own story (checklist, open loops, series loop, claims vs "Lo que existe hoy", practices vs "Cómo
  se trabaja hoy": pains follow how people really work, never an invented habit) and board (issues); `shared/checks.ts`
  turns that into problems that block approval until fixed ("Arreglalo") or dismissed. The checklist of PLAYBOOK §7.4 is
  part of it: the writer grades Cliente héroe, Un solo llamado and Nada prestado (and board issues `hook`, `product`),
  and the app measures what it can on its own: the brand never says the first line (`cliente-heroe`), no show or host
  names in the story or the board (`borrowedNames`), the first shot is the pain with a line or a headline (Gancho en 2
  s) and, when the series has a product or a real screen in its cast, a Good shot shows it in use (`boardChecks(board,
  castKinds)`).
- Every shot has a slate (`title`, `action`); its image prompt is one frozen moment, actions go in the video prompt. The
  storyboard opens on "Bocetos": the app's pencil sketch of each shot (`lib/sketch.ts`, from its setups, the cast kinds
  and the framing in its prompt; deterministic) or a sketch the person made with `sketchPrompt` and uploaded (image slot
  `SKETCH_BASE` + shot, saved as boceto-NN).
- A shot lists every setup in frame (`setups`, main first); a setup linked to the series cast has `castId` and is
  referenced in Grok as @ref. `kind` is single, transform (initial/middle/end frames) or screen (a real screenshot from
  the cast, never drawn by AI). `editFrom`/`editPrompt` reuse an earlier shot's image. Old saved boards go through
  `migrateBoard()`.
- Realism: a series can have a `look` (camera, flash, grain, focus, light, flaws) that goes into every prompt; prompts
  ask for flaws, never "cinematic" (`polishWords` warns). Cast members can carry a reference `sheet` (character
  girl/boy, always invented adults, or a six-panel place) written by `/api/sheet`. With `brief.takes = "continuous"`
  each shot is a 15 s handheld take with a `timeline` of beats (speaker, line, emotion, camera action); its visualPrompt
  is the hero still and its videoPrompt the director's prompt; subtitles follow the timeline and its voice defaults to
  Grok. Every story line has an `emotion`.
- "Formato del segmento" (`brief.segment`: desk/correspondent/field, default desk; `shared/segment.ts`) stages a story
  at the desk, with the series' correspondent "on location" (PLAYBOOK §2.5 Remote Stand-up, roadmap only as a labelled
  concept gag) or as a Field Visit. `segmentRules` goes into `describeBrief`, `storyProblems` blocks a tagged story
  without the format's move (`SEGMENT_MOVE`), and `demoStory` shows it in sample mode. A series names its correspondent
  in Editar serie (`correspondent`, header line "Corresponsal: id", `seriesCorrespondent`); when there is none, the
  writer invents one with the id "corresponsal" and `CorrespondentOffer` (`inventedCorrespondent`,
  `correspondentMember`, `POST /api/series/:id/correspondent`) offers to add it to the cast.
- "Mesa de remates" (`shared/punch.ts`, `PunchPanel`, «Afilar» on each story line, `POST /api/story/punch`,
  `punchTask`): three versions of one line in place, each with a technique (`PUNCH_TECHNIQUES`); «Usar esta» replaces
  only the words (`replaceLine`) and logs it. Sample: `demoPunch`.
- "Mapa de la pieza" (`shared/storyMap.ts`, `StoryMapView`): lines on a time line at 2.5 words/s with the hook, bridges,
  escalation steps, loops/callbacks/runner placed by their quoted words, the Turn and the Button; a stretch over
  `GAP_SECONDS` 8 with nothing new is a "bache" (not blocking). "Lectura de mesa" (`TableRead`, `shared/tableRead.ts`,
  `speakLine`): the story read with the computer's voices, one per character (`castVoices`), measuring each line against
  its estimate and the piece's range (`readVerdict`).

## Production

- Production extras: uploads are checked for format and reviewed by the writer (`/api/review`, pictures sent as JPEG to
  Claude or Kimi); "Cambiar un solo objeto" writes a segment edit (`/api/shot/segment`, never on a watermark);
  e-commerce series get "Producto recortado" (`ProductPanel`, the product joins the cast). `iniciar.sh --ia` picks the
  writer (Claude, Kimi direct, NVIDIA or OpenRouter). Kimi retries an empty or dropped reply once.
- Every video made in the browser goes through `src/lib/encode.ts` (`videoCodec`, `openVideo`, `encodeFrames`): one
  canvas painted frame by frame, its sound, and the file with its notes. mediabunny, the video library, downloads with
  the first render (`videoLibrary`). `renderVideo` keeps two layers whatever the number of shots, and closes each clip
  when its shot ends.
- Audio (`shared/audio.ts`): each line is heard as subtitles only, said by Grok inside the clip (`speakingPrompt`), a
  generated voice (said with the line's written emotion) or the person's recorded/uploaded voice; characters have a
  default, shots can override. Per shot, `audio.clipSound` (dialogue/ambient/effects + what is heard) rewrites the video
  prompt's "Audio:" line only when the person set it (`clipPrompt`; never music), and `audio.clipLevel` (full/low/mute)
  sets the clip's own sound in the render. A narration made outside (ElevenLabs) comes in as one file
  (`NarrationImport`, `lib/narration.ts`): cut by the words (whisper-1 via /api/lyrics/sync) or by the pauses, each cut
  on the quietest frame, one part per shot or scene. `brief.narrator = "without"`: no narrator role in the story (a
  story check blocks it) and no explainer voice. Voices and sound effects are per-shot project media; one music track
  per piece ducks under speech and can pull the cuts onto its beats (`findBeats`/`alignCuts` in render.ts). Subtitles
  always stay.
- Generated image prompts close with the series look (`lookPhrase`, sent as `look` to /api/image) or, without one, the
  plain `PLAIN_PHOTO` line, never "cinematic" (`buildImagePrompt` in shared/prompt.ts); Grok's speaking prompt carries
  the line's written emotion as "tone: …" (`speakingPrompt`, `lineEmotion` in shared/audio.ts).
- pieza.md shows each shot's sketch: the uploaded boceto-NN (MediaState.imageFile) or the app's pencil sketch, which App
  writes as boceto-app-NN.png (`src/lib/sketchFiles.ts` `sketchJobs`/`sketchPng`, `PUT/DELETE
  /api/projects/:id/sketches`, `saveAppSketch`/`pruneAppSketches`, `appSketchFile` in shared/prompt.ts) only when its
  drawn inputs change. `pieceToMarkdown(..., SketchLinks)` links them relatively, and "Descargar todo .md" adds a note
  that the images are in the project folder.
- "Cambiar descripción" in the setups panel (`SetupsPanel`) carries a setup's new identity line into every shot's
  prompts (`propagateSetupIdentity` in `shared/setupEdit.ts`: matches the old line word for word, reports shots that
  list the setup without it). It can also save the line to the series cast, and the last change can be undone
  (`undoSetupIdentity` keeps prompts edited by hand since).
- A transform shot can start or end on a real cast screen (`screenAt` "start"/"end" + `screen`;
  `shared/transformScreen.ts`: `shotFrames`, `generatesImage`, `withScreenMove` puts a "Frames (real screen):" sentence
  before "Audio:" in the video prompt, `settleScreenShot` runs after the writer). That frame is the cast screenshot,
  never generated, and is chosen in Producción with "Pantalla real en la transformación".
- "Este clip parece traer música": uploadClip listens to each new story clip once (`src/lib/clipMusic.ts`, the pure,
  conservative [NOT SURE] heuristic `musicFeatures`/`likelyMusic` in `shared/musicLike.ts`: tonal coverage, held notes,
  distinct pitches, beat regularity) and marks `audio.clipMusic` ("likely"/"ok", `withClipMusic`). The shot shows the
  notice (`clipMusicNotice`) with "Ponerlo en Mudo" (clipLevel mute) or "Tiene licencia / no es música"; it never
  blocks.
- Story text style (`TextStyleSchema`, VideoPanel "Texto · estilo"): `nameColor` ("role" or a hex), `subtitlePosition`
  bottom/center/top, `headlinePosition` top/center, `font` app/brand/other with `fontFamily`. `storyTextLayout`
  (shared/storyText.ts) places both blocks for `drawOverlay` inside the safe zone, below CONCEPTO, above the AI notice,
  never subtitle over headline; defaults give the old look.
