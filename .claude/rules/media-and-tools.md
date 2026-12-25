---
paths:
  - "server/media/*"
  - "server/images/*.ts"
  - "server/{tools,toolChecks}.ts"
  - "server/tools/*.md"
  - "shared/{mediaModels,webModels,toolLengths,toolChecks,shotKit}.ts"
  - "src/lib/{shotKit,frames,savedPick}.ts"
  - "src/components/{GenerateClip,GenerateImage,MadeOutside,ShotKit,ConsistencyGuide,ToolBench}.tsx"
---

# Images and clips by API or by hand, tool profiles, prompt testing

- Images and clips by API (idea 71, `server/media/`, `shared/mediaModels.ts`): the models and prices live in
  `server/media/modelos-api.md` (one pipe table, parsed by `parseModelTable`, which like `parseWebTable` reads it with
  `pipeTable` from shared/text.ts; edit it, never hard-code a price), keyed by `XAI_API_KEY` (xAI Grok Imagine) and
  `FAL_KEY` (fal.ai queue), both in Modelos → Otras claves. Image models join the existing image picker as providers
  `xai:<model>` / `fal:<model>` (`server/images/index.ts`). Clips: `POST /api/video` (localhost-only) starts a job
  (`videoJobs.ts`: xAI `POST /v1/videos/generations` + poll, fal queue submit + status + result), `GET /api/video/:id`
  follows it, and the file is downloaded at once into `PROJECTS_DIR/.generados/` (pruned after 24 h) and served at `GET
  /api/video/:id/file`; the browser then saves it through the slot's own upload route (`GenerateClip.tsx`, in ad piece
  clip slots, every clip of a multi-clip meat, and story shots), so a generated clip lands exactly where an uploaded one
  would. The length asked is `pickDuration` (the shortest the model accepts that covers the slot); the button shows
  `estimateCost` before running; a model that only takes a start image needs one; clip 2+ of a meat starts from the last
  frame of the clip before (`lastFrameDataUrl`). The story prompt is the one the person would copy (`speakingPrompt`
  when Grok says the line). Spend by the table is logged only when a result comes back (`SpendEntry` in
  shared/mediaModels.ts, `PROJECTS_DIR/.gastos-media.json`, Modelos → "Gasto en imágenes y clips por API").
- "Generar la imagen" (`GenerateImage.tsx`, idea 80) in Imagen fija, Estáticos and metaphor scenes sends the prompt the
  person would copy to an image API (`api.imageReady`: `/api/image` with `ready: true` uses `readyImagePrompt`, which
  only adds the no-text and no-public-figures guardrails; aspect `square` for metaphors, `imageAspectRatio`) and hands
  the file to the slot's own upload. Not for a metaphor with cast @refs (that needs Grok's references).
- Clips made by hand on a website (idea 72): a tool profile may name its clip lengths ("Clip lengths: 4-15",
  `clipLengths` in `shared/toolLengths.ts`, `ToolInfo.lengths`); without one a tool keeps Grok's 6/10/15. The board
  writer's length rule (`lengthRule`), `describeBrief`, `snapSeconds(seconds, lengths)`, the shot's length control and
  "Pasarla a N s" follow the brief's tool; a board the app sends back keeps its lengths (`ANY_LENGTH`). Ads keep Grok's
  clips. `server/tools/seedance.md` is Seedance 2.5 used by hand on Replicate or APIMart (references by number,
  reference audio for lip sync [NOT SURE], how to keep a character the same). "Bajar kit de la toma" (`ShotKit.tsx`,
  `src/lib/shotKit.ts`, pure parts in `shared/shotKit.ts`) zips LEEME.txt, prompt.txt (`kitPrompt`: a reference map,
  @refs turned into [ImageN] by `numberRefs` in the kit's file order from `kitPictures`, and with the shot's generated
  or recorded voice a lip-sync sentence on [Audio1]), imagen.txt, the first frame, the numbered cast pictures (never
  real screens) and audio1-voz.wav: the voice laid out as the render plays it (`VOICE_LEAD` 0.15 s, shared with
  render.ts, `voiceLayout`: at least 2 s, cut at the shot's end). `CONSISTENCY_STEPS` is the character-consistency
  guide, in the kit and in `ConsistencyGuide` (Producción, Editar serie → Elenco fijo). "Lo generé afuera"
  (`MadeOutside.tsx`, story shots and ad clip slots) notes a generation with a row of `server/media/modelos-web.md`
  (`parseWebTable`, sitio replicate/apimart/otro, price per resolution): `POST/GET/DELETE /api/settings/spend/web`
  (localhost-only) price it on the server and log it with `where: "web"`, project (a story's id or `ads:<series>`) and
  slot; Modelos shows the web part of the week and month.
- Lip sync, MAGI-2 and prompt testing (idea 73): Seedance with the shot's voice as [Audio1] is the lip-sync path
  (claudia.gallery's method; [NOT SURE] until the person's first try). `server/tools/magi-2.md` (Higgsfield, 4-30 s) is
  for shots with no line: it does not follow your audio. "Bajar kit de lip sync" (a shot with a clip and its own voice:
  `buildLipSyncKit`, `lipSyncReadme`) packs the clip and the voice for a lip-sync pass (Kling LipSync, sync.so);
  `modelos-web.md` has `higgsfield` and those passes. Prompt testing: "Probar otra versión del prompt…" in each shot
  edits a copy of its video prompt, prepares it like the shot's (`kitPromptFor`) and downloads it as kit B
  (`shotKitFolder(i, "B")`, clip `toma-NN-clip-B.mp4`, `PROMPT_TEST_STEPS` in its LEEME); "Ganó la B" makes it the
  shot's prompt. "Banco de pruebas" (Modelos, `ToolBench`, `shared/toolChecks.ts`, `server/toolChecks.ts`, `GET/POST
  /api/pruebas*`, localhost-only) lists each profile's tagged lines and "Tests to run"; marking a line after a try
  rewrites it in server/tools/<id>.md (`markLine`: worked → [TESTED], failed stays [NOT SURE], dated finding), reloads
  the profiles (`reloadTools`) and logs it in PROJECTS_DIR/.pruebas.json. Vite ignores server/tools so a mark does not
  reload the page. `server/tools/veo-3-1.md` (Google Flow/AI Studio or APIMart, 4/6/8 s, at most 3 reference pictures)
  is also for shots with no line; `modelos-web.md` has site `google` with the Gemini API's Veo prices. Profiles write
  other tools' caps as "at most N reference pictures": only "Up to N reference images" sets the cast-wide cap
  (`referenceLimit`, 14 from Grok; a test guards it).
