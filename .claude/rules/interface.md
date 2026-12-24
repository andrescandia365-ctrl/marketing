---
paths:
  - "src/**/*.tsx"
  - "src/lib/*.ts"
  - "src/*.{ts,css}"
---

# The interface (React)

- React 19 + Tailwind v4, all copy in Spanish (Rioplatense). `MenuPicker`, `StoryView`, `BoardView` and `ScriptView` are
  the steps.
- `lib/render.ts` plays each shot's uploaded clip (or still, or colour card), mixes the clips' sound, draws the speaker
  and line on top and encodes with WebCodecs via mediabunny; its `drawShot` also draws the storyboard's phone frames and
  "Ver la pieza", so the board looks like the finished piece.
- `lib/markdown.ts` exports the story, storyboard, prompts and direction log.
- The first screen stays light: `main.tsx` loads `App` and `RenderPage` lazily, `App` lazy-loads the studios,
  `BoardView`, `ProductionView`, `VideoPanel`, `SeriesEditor` and `ModelsPanel`. three.js comes in only for a rigged
  character (`import("./actor.ts")`) and mediabunny only for a render (`videoLibrary` in lib/encode.ts). Pieces the
  first screen needs stay out of heavy modules (`components/shotBits.tsx`, `lib/wav.ts`). Each lazy part sits in
  `<Lazy>` (`PartBoundary`): a part that fails to download shows a notice with "Recargar la página" and the rest of the
  app stays.
- The open story piece's project folder (autosave of project.json/pieza.md/boceto-app, each shot's media and music,
  `loadMedia`/`clearMedia`/`keep`) lives in the hook `useProject` (src/useProject.ts), and step 5 is `ProductionView`
  (lazy VideoPanel; `Lazy` is in ui.tsx).
- The studios are split by role: MotionStudio's preview (clock, canvas, playback) is `useMotionPreview`/`MotionPreview`
  and its panels are
  MotionChecks/MotionSettings/MotionOutputs/MotionSceneList/MotionScriptBar/MotionToggles/MotionStoryboardPanel (lazy
  MotionStoryboard), with `useHeardWords` and `pieceMarkdown` (src/lib/motionMarkdown.ts). LyricStudio's are
  LyricPreview/LyricVideoTab/LyricSync, SeriesEditor's are CastCard/SeriesBrandLook, and ScriptView's SetupsPanel is its
  own file (lazy SheetBuilder/CastRefs). tests/splitFiles.test.ts guards these lazy boundaries.
- Before writing a helper, look at the shared ones. `lib/files.ts`: `download`, `downloadText`, `copyText`, `loadImage`,
  how long a sound or a video is. `lib/text.ts`: `message(error)`, `when(date)`. `lib/savedPick.ts`: a choice kept in
  this browser. `components/CopyButton.tsx`: a copy button, and the long prompts for claude.ai or Grok with the text to
  copy by hand when the browser refuses. `components/StoryNotes.tsx` and `components/ads/PanelParts.tsx`: parts two
  panels show. `shared/text.ts`: `noAccents`, `fingerprint`, `pipeTable`, numbers in Spanish. `shared/seeded.ts`:
  `mulberry32` and `noise`, for anything drawn or synthesized.
