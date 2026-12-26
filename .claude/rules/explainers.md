---
paths:
  - "shared/{motion,motionQuality,motionNote,metaphor,wordEntry,subtitles,world,screenVideo}.ts"
  - "src/lib/{motion,motionAudio,motionMarkdown,motionProject,motionQuality,motionStoryboard,puppet,actor,screenVideo,playClock,metaphorMedia,segmentAssemble}.ts"
  - "src/components/{MotionStudio,MotionChecks,MotionOutputs,MotionPreview,MotionSceneList,MotionScriptBar,MotionSettings,MotionStoryboard,MotionStoryboardPanel,MotionTimeline,MotionToggles,MetaphorPanel,SceneRecording,ScreenVideoBox,PuppetArranger,PuppetPreview,QualityPanel}.tsx"
  - "src/components/useHeardWords.ts"
  - "src/RenderPage.tsx"
  - "render.mjs"
  - "scripts/renderCheck.mjs"
  - "server/finalRender.ts"
---

# Explainers (motion graphics)

- Motion graphics (`brief.piece = "explainer"`, `MotionStudio`): the writer returns a scene script (`shared/motion.ts`,
  templates hook/screen/zoom/type/character/callouts/steps/beforeAfter/contradiction/product/stat/logo; contradiction is
  PLAYBOOK §2.5's move: what is said, what happens, the first struck through, built only on "Cómo se trabaja hoy");
  `src/lib/motion.ts` draws frame t as a pure function of time (seeded mulberry32 noise, never Math.random, no timers)
  with the series `brand` (logo, bg, text, one accent, display + UI Google Fonts).
- What does not change from frame to frame is worked out once and filed under the script's scenes, the scene or the
  brand it came from (`timedScenes`, `paletteOf`, `faceWidths`, `shapesOf` in src/lib/motion.ts). It is never something
  one frame leaves for the next: a frame comes out the same drawn alone or after any other
  (`tests/motionCache.test.ts`). An edit makes new objects, as the studio does, so nothing old is read.
- Studio rules: no stock defaults (centred title on gradient, everything fading in, corner labels, frame borders, glow,
  particle bursts); something new every 2-4 s (`quietGaps` blocks rendering); scenes snap to the beat grid (a cut moves
  only to a beat that leaves both its scenes `MIN_SCENE` 1.5 s, trying the next-nearest before giving up), and
  `arrangeScenes` also moves each element's template time onto a beat within 0.1 s (`snapElements`, kept in `onBeat` on
  the arranged copy only; hand-set times never move), so the drawing, the sound and the checks read one time and each
  effect lands exactly with its element.
- The checks take the tone's push between scenes (`readingIssues`/`quietGaps(scenes, cutPush)`): an entrance inside the
  push arrives with the cut.
- The preview plays the mix through Web Audio and draws from its clock (`MixPlayer`, `lib/playClock.ts`; an edit while
  playing rebuilds the mix and carries on from the same second); lyric videos keep the song's player and smooth its time
  (`mediaClock`). A stopped preview repaints when something it shows changed, and every 250 ms for what arrives late
  (`repaintGate`); a piece with recordings, code scenes or the code mascot always repaints.
- A voice longer than its scene is faded out on the cut (80 ms, `VOICE_FADE`; the mouth stops there too); "Ajustar al
  largo de la voz" (`voiceFitSeconds`, `voiceOverrun`) lengthens the scene to the voice plus 0.4 s, its cut on a beat,
  up to 8 s.
- `motionAudio.ts` synthesizes the score and hits and normalizes to -14 LUFS with the BS.1770 K-weighting (matches
  ffmpeg ebur128), peaks under -1.5 dBFS. Lyric videos can use Grok's layers (parallax).
- The timeline (`MotionTimeline`) edits each scene's `tweaks` by element key (`sceneElements`): `at` (when it enters,
  both formats) and `v`/`h` (dx, dy in units of the short side, scale) per format; `revealTimes`, the gap check and the
  sound all read the tweaked times. The preview's hit test uses the boxes `drawMotionFrame` reports to its probe.
- Quality loop (`shared/motionQuality.ts`, `src/lib/motionQuality.ts`, `/api/motion/review`): before any render, a
  contact sheet (one frame per beat) plus measured facts go to the writer, which scores six criteria 1-10 and returns up
  to 3 fixes as script edits (`applyFixes`; never the voice text); repeats to 8+ or 3 rounds.
- The final render is `render.mjs`: headless Chrome opens `/?render=<project>&format=` (`RenderPage`) in several pages
  at once (`PAINTERS`: half the cores, up to 4). Each page paints every Nth frame and hands it back as a PNG
  (`window.motionRender.frame(t)`), and the frames go to ffmpeg in order (H.264 yuv420p CRF 16, bt709, AAC); the server
  runs it for the app (`server/finalRender.ts`, localhost only). `src/lib/motionProject.ts` holds what the studio and
  the render page share, so both draw and mix the same.
- The stat counts in its title's own format and settles on the title exactly (`statCountText`); "24/7" does not count.
  Numbers the template draws or the voice says need a source in "Lo que existe hoy", "Cómo se trabaja hoy" or the brief
  (`figureIssues`, blocks the render until changed or confirmed); "[VERIFY…]" on screen always blocks. On 9:16 the
  templates' words end above the subtitle band (`floor` in drawScene).
- How things land comes from the series brand's `motion` (even/solid/soft/springy, `landFor`) or else the tone (dry no
  overshoot, absurdist more); a dry piece never bounces; soft and springy brands let pictures breathe once in
  (`idleLife`, never text); nothing grows from scale 0.
- A scene can enter by a camera journey (`entry: "through"`, `THROUGH` 0.7 s in any tone): the camera dives into the
  previous scene's main thing (`anchorOf`) and the new one opens from inside in a growing circle; every check that waits
  for a scene to arrive reads `pushOf(scene, push)`. "Antes / después" can reveal in a circle from focusX, focusY
  (`reveal: "iris"`).
- The bed dips half a beat before the product and the logo (`roomWindows`); library effects start on their attack at
  their kind's level (`sampleShape`).
- The contact sheet looks 0.3 s after each beat and also measures text under the platform UI, settled text over text
  (with the subtitle) and the brand's WCAG contrast (text 4.5:1, accent 3:1) for the reviewer.
- `render.mjs` stops when a brand font did not load (`fontLoaded`), pads the sound so the picture sets the length, and
  checks the MP4 with ffprobe (`scripts/renderCheck.mjs`: frames, size, yuv420p, sound length) before it replaces the
  last render.
- Frame 0 of every render is the poster (`posterTime`: the person's, the AI's or the hook's settled frame; saved as
  portada-*.jpg).
- `readingIssues` blocks rendering when a line stays on screen less than ~0.3 s per word.
- Effects come from `public/sfx` (CC0, credited in CREDITOS.md) or are synthesized; `soundHits` puts them at the start
  of each motion, first and last of a sequence only. The `type` template types the title into a field with key sounds.
- The script's `tone` (from brief.tone until the person picks one in the studio; another script, a note and the review
  are then asked with it, `asking` in MotionStudio) sets the cut (`cutPush`: dry hard cut, warm 0.38 s push, absurdist
  0.2 s), the effects (dry: no whoosh or pops) and the music bed (`TONE_BED`); its `caption` is the share text. The cuts
  into the product and the logo go to `strongBeats` (the synth's bar starts, or the downbeats of the track's drums stem)
  only when `readingIssues` and `quietGaps` do not get worse.
- On a funnel floor, how long the scenes last and how many there are comes from the floor and the tone
  (`shared/floorPace.ts`, see `hook-and-funnel.md`), and `motionPace` says what goes against it, without blocking.
- An explainer's own track gets its beat grid only from its drums stem (`piece.kickGrid` from `trackKicks` = `fitKicks`:
  a stem the person uploads, or Demucs through `PUT /api/motion/kicks`); with no stem it has no grid and nothing snaps,
  never peaks off the track.
- 3D-look characters are cut-out puppets (`src/lib/puppet.ts`): a cast character's `puppet.layers` (roles
  body/head/armL/armR/mouth/eyes/extra; Carpeta de Segmentos splits the front figure into head and body on one canvas)
  or its image as one piece. Grok's Segments crops each part to its own size, so a loose part has a `place` (x, y, w on
  the body's canvas) set in "Armar a mano" (`PuppetArranger`, PATCH .../puppet) or a starting place by role
  (`layerRects`); pivots come from the alpha box or are dragged. The `character` template poses it as a pure function of
  time (breath, seeded blink, gesture present/wave/point/cheer/surprise, mouth from `speechLevels` of the voice file or
  the line's rhythm). The sheet template "puppet" (`/api/sheet`) writes the 3D-look sheet and the "Para el títere" view;
  never a known character.

## Explainer craft (idea 64)

- `readingNeed` (shared/motion.ts) takes the larger of the word rule (0.3 s per word, a sentence 1.2 s, a 1-3 word label
  0.8 s) and the letters: `READ_LETTERS_PER_SECOND` (15 letters or digits a second, rounded to the tenth), so long
  Spanish words get more time. The explainer writer and reviewer prompts and the measured facts quote the same constant.
- "Foco de a uno": in callouts and steps only the newest label is at full strength. Earlier ones (with their line, dot
  or number) mix toward the background while a newer one enters (`stepDownShare`/`focusShare` in shared/motion.ts,
  `STEP_DOWN_OVER`), and `stepDownColour` (shared/series.ts) never takes them under 3:1 (`STEP_DOWN_CONTRAST`; a colour
  already under it does not dim). The contact sheet marks stepped-down labels in overlaps, and measureFacts reports
  their contrast so the reviewer does not treat them as a fault.
- Puppet gestures anticipate: a small opposite move `lead` 0.12–0.2 s before the main move (`windUp`), sized by
  `actingFor(tone, brand.motion)` like `landFor` (dry small and never overshoots, absurdist/springy further); the main
  move still starts on the gesture's beat. The explainer writer chooses each scene's `camera` (`pickCamera`, `cameraBy:
  "ai"`), and `planCameras` keeps those choices within the rules (reading scenes and zoom hold, callouts/beforeAfter
  only hold, push or pull, product/screen push in, dry hold or push, never the same move three scenes in a row); it runs
  in `normalizeMotion`, `applyFixes` and every studio edit and never changes a camera the person picked.
- "Desenfoque en los cortes" (`MotionPiece.cutBlur`, on by default, old pieces count as on via `cutBlurOn`; reaches the
  drawing as `MotionWorld.cutBlur` through `makeWorld`): inside a push window (`pushWindowAt`/`pushWindows`, the tone's
  cutPush or THROUGH) `drawMotionFrame` averages `blurSamples` — 8 subframes (`BLUR_SUBFRAMES`) over the 1/60 s before t
  (`BLUR_SHUTTER`, 180° at 30 fps), never before the push starts — drawn on a scratch canvas that is reset for every
  subframe and blended as a running mean; outside pushes and on hard cuts the frame is drawn once, as before, the
  subtitle and AI notice are always drawn once on top, and the probe hears only the frame at t.
- Explainer scenes have an optional `disclosure` (real/concept/simulation, `pickDisclosure`). `src/lib/motion.ts` draws
  CONCEPTO / SIMULACIÓN in the top right of the safe zone while the scene is on screen (`disclosureAt`, and through the
  push out of it), and a labelled scene's titles start under it (`labelFloor`). The writer grades each scene
  (`beyondToday`) and the reviewer can add flags (`flagBeyond`); a flagged scene with no label blocks the render
  (`conceptIssues`, "Lo que existe hoy" panel) until it is labelled, changed (`showsSig`) or confirmed
  (`piece.conceptsOk`, `conceptKey`).
- A series can name its explainer host ("Personaje de los explicativos", `explainerCharacter` in `shared/series.ts`,
  stored as one header line of the bible, read back by id; `explainerHost` returns it only if it is a drawable cast
  character). When it is set, the explainer writer is told who it is and `hostScenes` (shared/motion.ts) gives it every
  character scene (server: always; studio template switch and applied fixes: only scenes with no character yet), and the
  sample pieces use it (IMAN: Mica, Máshogar: Mara).
- A puppet can also carry the sheet's alternates (`mouthA`/`mouthO`/`mouthE`, `faceHappy`/`faceSurprised`/`faceWorried`,
  `view34`/`viewSide`, up to `PUPPET_MAX_LAYERS` 20). `puppetPose` picks them as pure selectors in `src/lib/puppet.ts`:
  the mouth shape from the voice held per 0.1 s block (`mouthShape`, `mouthBlockStart`; closed under `MOUTH_CLOSED`),
  the face from the scene's emotion (`expressionFor`, Spanish/English, neutral fallback; the surprise and cheer gestures
  override it) and the view while it points or presents (`viewFor`; the views face screen right and are mirrored).
  Without those layers the puppet draws exactly as before.
- "Nota del director" for an explainer (`POST /api/motion/revise`, `reviseMotionTask`, `shared/motionNote.ts`): the
  writer returns the whole script, each scene naming its current id in `from` (`MotionNoteSchema`), and `mergeNote`
  keeps untouched scenes as they were (ids, hand tweaks, the person's cameras, voices), keeps a changed scene's id and
  its tweaks on elements it still has, and reports changed/added/removed/voiceChanged. The studio drops a generated
  voice (`generatedVoice`) whose line changed and «Deshacer» restores it; sample mode changes nothing and says so.
- Explainer subtitles are word by word ("Palabra por palabra", `piece.wordByWord`, on by default via `wordByWordOn`):
  `shared/subtitles.ts` `subtitleCues` (via `pieceSubtitles` into `world.subtitles`) shows the line in chunks of up to
  two 37-character lines, each chunk still while the word being said is lit (`litWord`) and nothing outliving its scene.
  Word times come from whisper-1 (`POST /api/voice/words`, `alignWordTimes`, stored in `piece.wordTimes` while the line
  and the file still match, `wordTimesFresh`), or else are estimated by letters from the voice's length
  (`estimateWordTimes`). The same cues go out as an .srt (`toSrt`): it can be downloaded in the studio, and it is saved
  next to each video as `<video base>.srt`, by render.mjs for the final render and by `PUT /api/projects/:id/subtitles`
  for in-browser renders.
- "Continuidad" (entry "match", `SCENE_ENTRY_LABEL`): when two scenes in a row show the same main picture
  (`carriedAsset`: the picture of hook/screen/zoom/callouts/product, a character's assetB), the cut carries it from its
  last box in the old scene to its box in the new one (`carryBox` from `mediaLayout`, `lerpBox`, `carryCurve`; drawn
  once, both scenes hide their copy with `Frame.hide`) while the rest of the old scene leaves and the new scene's other
  elements enter. It applies by itself when the person picked no entry (`entryOf`; timeScenes marks it `carryIn`), a
  hand "cut" never carries and a hand "match" falls back to the cut; `pushOf` gives it `carryOf(push)` (dry 0.32 s with
  no overshoot, absurdist 0.42 s, warm 0.6 s), and the carry sounds a soft "glide" cue (none for dry).
- Avisos, Flujo y Casilleros (templates `notify`, `flow`, `slots`): their items go through `itemsOf` (empty lines
  dropped, capped by `LIST_MAX`: 3 notifications written "title | body" via `noticeParts`, 4 places, 5 boxes) and arrive
  by `sequenceTimes`, laid out by `noticeLayout`/`flowLayout`/`slotsLayout` in src/lib/motion.ts with Foco de a uno. In
  Casilleros the first slots scene with items names the boxes and each later slots scene without items fills the next
  one, from the script's order alone (`slotsPlan`, attached by `timeScenes` as `TimedScene.slots`; `normalizeMotion`
  clears the items of later slots scenes; the reviewer gets `slotsFacts`).
- Explainer scenes can sit in a flat illustrated place ("Mundo ilustrado", `shared/world.ts`: store/street/home/desk,
  `script.world` for the piece, `scene.world` to override or "none"; `worldOf`, `pickWorld`, the writer leans store/desk
  for software and home for e-commerce, `worldLean`), seeded flat shapes (`worldShapes`) in three layers that take the
  camera by depth (`WORLD_DEPTH`) and travel with the scene's push, carry and "Pasar a través"; its tones keep the
  brand's text 4.5:1 and accent 3:1 (`worldPalette`/`worldSafe`, labels step down with `worldStepDown`), and busy shapes
  are left out wherever a measuring pass of the scene finds words, the subtitle or the AI notice, at every camera
  position (`busyClear`, `wordBoxes` in src/lib/motion.ts).
- "Storyboard" in MotionStudio (`MotionStoryboard`, lazy-loaded only when opened): `storyboardPanels(arranged script,
  {music, effects, voice})` in `src/lib/motionStoryboard.ts` builds one panel per scene from the scenes as they play.
  Each panel has the settled frame time (past `pushOf`, every element's `settledAt`) drawn by `drawMotionFrame`, the
  range, template, on-screen words (`shownText`), the voice, the `soundHits` in the scene plus the bed's `roomWindows`
  dip, the entry (tone cut with seconds, hard cut, through, Continuidad), the camera and CONCEPTO / SIMULACIÓN. It
  downloads as Markdown (`storyboardMarkdown`, which links the sheet) and as one PNG sheet (`storyboardSheet`).

## Word entrances and metaphors (idea 67)

- "Entrar con la palabra" (`shared/wordEntry.ts`, `MotionPiece.enterOnWord`, on for new pieces, `enterOnWordOn`): an
  element whose words the scene's voice says enters on that word's start (`voiceWordSpans`, the subtitles' word times;
  tolerant `findSaid`). `arrangeScenes(..., words)` runs `enterOnWords` before `snapElements`; precedence tweaks.at >
  onWord > onBeat > template (`placedAt`), `onWord` on the arranged copy only. The word wins over the beat but never
  costs reading time: `readableOnWords` drops an entry that adds or worsens a `readingIssues` or `quietGaps` problem.
- "Escenas metáfora" (template `metaphor`, `shared/metaphor.ts`): one Grok picture (or muted clip) that explains an
  abstract idea, with the scene title as its line; `scene.metaphor` {image, video, cast} (`pickMetaphor`, cast from
  `metaphorCastOf`, never a screen), prompts `metaphorImagePrompt` (no text, 1:1, look or PLAIN_PHOTO) /
  `metaphorVideoPrompt`, by paste `metaphorOpusPrompt`/`parseMetaphorReply`, batch `metaphorBatch`. Uploads go to
  project slot `METAPHOR_BASE` 600 + N (`metaphorUploadSlot`, asset "metafora:N", played from a blob URL); until then a
  placeholder draws and `metaphorIssues` blocks the render. Drawn whole (watermark never cut) by `metaphorLayout` (9:16
  budgets the real text block above the floor) and `metaphorSettle`; it turns the AI notice on.

## Screen recordings (idea 66)

- "Videos de la app funcionando": a real screen of the cast can carry a screen recording (`video` on the cast member:
  file, poster, seconds, width, height, name; `ScreenVideoSchema` in shared/series.ts; server-owned like puppet files).
  - Upload: Editar serie → `ScreenVideoBox`. It goes to `PUT /api/series/:id/cast/:castId/video` (streamed,
    `SCREEN_VIDEO_MAX_BYTES` 200 MB, type read from the bytes by `videoTypeOf`: mp4/webm/mov), then `.../video/poster`
    with a JPEG taken by the browser (`probeScreenVideo`, which refuses what this browser cannot play). `DELETE
    .../video` removes it.
  - Serving: from the library by byte range (server/sendFile.ts).
  - Explainer scenes: hook/screen/zoom/callouts (asset) and a character's assetB can play it (`scene.recording` {from,
    to?, rate, end?: "loop"}; the wire field is `clip`, "2-7 x1.5", read by `pickClip`, written by `clipText`;
    `settleClips` keeps it only on a screen with a recording, clamped). It is muted. It starts at its element's time.
  - Timing (`clipTime` in shared/screenVideo.ts): the recording time follows the scene time at its rate and then holds
    the last frame before `to` (`HOLD_BACK`) or loops. `videoPlan`/`drawnAt` say which scene players a frame needs (the
    previous scene at its last moment during a push or carry).
  - Players: src/lib/screenVideo.ts `VideoDeck` keeps one player per scene. The engine only reads them (`assetOf` in
    src/lib/motion.ts; the poster stands in, at the recording's size). `world.videos` is the deck.
  - Exact captures `await deck.ready(script, t)` before drawing (`drawReady`, each with its own `fork()` via
    `withOwnVideos`): the render page's `window.seek` (now async), the in-browser render, the poster, the contact sheet
    and the storyboard (`storyboardSheet`/`storyboardPng` take a `prepare`). The preview calls `deck.follow(script, t,
    playing)` (plays at the rate, re-seeks past `PLAY_DRIFT`).
  - Unreadable recordings: the still with `VIDEO_FAILED_NOTE`. Renders stop instead (`check(used)`, `unreadableVideos`).
  - Writer and reviewer: the writer's screen list says "has a screen recording of N s". `describeScenes`,
    `noteView`/`mergeNote` and the storyboard panel (`recording`) name the stretch.
  - Stories: a screen shot can use the recording as its clip ("Usar el video de la app como clip",
    `LibraryEntry.videoUrl`).
