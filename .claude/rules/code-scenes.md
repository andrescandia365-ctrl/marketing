---
paths:
  - "shared/{codeScene,codePrompt,mascot}.ts"
  - "src/lib/codeSandbox.ts"
  - "src/components/{CodeScenePanel,MascotPanel}.tsx"
---

# Code scenes and the code mascot (idea 66)

- "Escena de código" (explainer template `code`, idea 66): the scene's animation is JavaScript the person pastes
  (written by Opus in claude.ai).
  - Contract in one constant (`CODE_CONTRACT`, shared/codeScene.ts) used by the prompt and the runner:
    - the code defines `draw(ctx, t, info)`, a pure function of t on an OffscreenCanvas at full size (1080x1920 /
      1920x1080);
    - no Date, performance, Math.random, timers, network or async; `info.random(seed)` is mulberry32;
    - it returns the texts it drew as `[{text, x, y, w, h}]`;
    - `info` holds width, height, format, duration, fps, brand, tone, voice, words (scene time, from the subtitle cues),
      emotion, assets (ImageBitmaps by cast id or `layer:N`), safe and floor.
  - "Copiar el prompt para Opus" (`codePrompt`, shared/codePrompt.ts):
    - a Spanish note, then the technical brief in English: the contract and `CODE_EXAMPLE`;
    - the scene, the brand, the picked pictures with their sizes, and the scenes around it;
    - `MOTION_VOCABULARY` (idea 62's moves), `EMOTION_MOTION` (surprise pops, frustration shakes and crumbles, relief
      settles and breathes);
    - the house rules with each text's `readingNeed` and the safe zone and floor in pixels.
  - "Pegá acá el código" (`CodeScenePanel`):
    - `stripFences`, then `validateSource` (static check, Spanish, with the line);
    - `testCode` in a fresh sandbox at every `CODE_SAMPLE_STEP` (0.1 s), then saved as `scene.code = {source, assets,
      samples}`, with samples as frame shares and a sig from `samplesSig`.
  - Sandbox (src/lib/codeSandbox.ts):
    - an iframe with `sandbox="allow-scripts"` and a srcdoc with a CSP meta (`default-src 'none'; script-src
      'unsafe-inline'; img-src blob: data:; font-src blob: data:`);
    - a runtime script blocks clocks, randomness, timers and network, then the code runs as its own inline script
      (`sandboxDoc` knows its first line, so errors give the person's line);
    - only postMessage, with a per-instance token (`CodeRunner`: ready → init with fonts as ArrayBuffers via `fontBytes`
      and pictures transferred → frames one at a time, each an ImageBitmap plus the texts);
    - `CODE_FRAME_MS` 250 ms per frame; a request with no answer in `CODE_HANG_MS` tears the iframe down.
  - Drawing:
    - `CodeDeck` (one sandbox per scene and format, rebuilt when its code, pictures or info change) is `world.code`;
    - drawMotionFrame stays synchronous and paints the frame full size, with the subtitle and AI notice on top;
    - `drawReady(world, script, t, draw, size?)` awaits `world.code.ready` (duck-typed; `codeNeeds` covers the push and
      blur subframes), and the preview calls `follow` and shows the latest frame;
    - renders (RenderPage, MotionStudio.render) use a strict fork (`fork(true)`) and `check()` first: no code, a failed
      test or a failing frame stops the render.
  - Checks:
    - `codeHolds` feeds `readingIssues` (`codeReadingIssues`, key `code:<text>`, dismissible);
    - drawn texts feed `figureIssues` ([VERIFY] blocks), `revealTimes` (`codeReveals`) and the contact sheet facts
      (`codeFacts`);
    - `codeIssues` blocks the render (no code, `code.error`, stale samples, which the studio re-tests by itself once per
      sig, or `codeBreaches` out of the 9:16 safe zone or over the subtitle floor), shown in MotionChecks.
  - With a key, "Que la IA escriba la animación" sends the same prompt to `POST /api/motion/code` (`writeSceneCode`;
    sample mode answers demo).
  - pieza.md includes the code.
  - The writer never picks `code` for a new scene.
- "Mascota en código" (`shared/mascot.ts`, `MascotPanel` lazy in SeriesEditor, `GET/PUT/DELETE /api/series/:id/mascot`,
  `POST /api/mascot/code` with a key): a series can hold one original mascot as code, `drawMascot(ctx, t, pose)`
  (`MASCOT_CONTRACT`; pose = x, y feet, scale 1 = 400 px tall, facing ±1, expression
  neutral|happy|surprised|worried|talking, mouth 0..1, gesture idle|wave|point|present|cheer, reach 0..1, lookAt;
  `normalizePose`, the same as `MASCOT_POSE_JS` in the sandbox). "Copiar el prompt para Opus" (`mascotPrompt`: invented,
  never a known character or "in the style of"; brand palette only; flat or halftone/dither; blink and breath pure in t;
  NOMBRE/DESCRIPCIÓN + one js block, `mascotFromReply`). The paste box runs it in the code-scene sandbox (`testMascot`,
  `MASCOT_STUB` + `{source, main: true}`, "pose" messages measured) at `MASCOT_SAMPLES` and shows a contact sheet;
  `checkMascotSamples` blocks errors, slow calls, nothing drawn, a background, impure frames and a figure off its pose,
  and warns on faces, gestures, mouth, facing, scale, x, lookAt or t that change nothing (`offBrandColours` warns too).
  The code lives in biblioteca/<series>/mascota.js (server-owned); the bible keeps only "Mascota en código:
  {file,name,description,sig}" (`mascotLine`/`readMascotLine`; old series have none). Every code scene's sandbox gets it
  (`sandboxDoc(..., {source})`: its own wrapped script before the scene's code; `info.mascot.draw` and `drawMascot`,
  posed safely with save/restore; a scene that defines drawMascot is refused; the code prompt says "reuse drawMascot,
  never redraw the character"; `samplesSig` includes the mascot's sig). With no drawable host character, the mascot
  hosts the character scenes (asset `MASCOT_ASSET` "mascota:codigo", in hostScenes and the writer's cast): `CodeDeck`
  draws it on `MASCOT_FRAME` at `mascotPoseAt` (mouth from the voice, face from `expressionFor`, gesture eased in on its
  beat; `mascotNeeds`, `mascotKey`), frame-exact for renders, which stop on a missing or failing mascot (`NO_MASCOT`).
  "Descargar la hoja de la mascota (PNG)" exports `SHEET_SAMPLES` with no words, for Grok as an @ref.
