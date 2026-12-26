---
paths:
  - "shared/{funnel,floorPace,hookElements}.ts"
  - "src/components/{EmbudoPicker,PaceNotes,HookElementsPanel,HookVariants}.tsx"
---

# Embudo and hook elements

- Embudo (`shared/funnel.ts`, `EmbudoPicker`): three floors on top of awareness levels 1–5. Arriba (Descubrir) is 1–2,
  medio (Considerar) is 3, abajo (Decidir) is 4–5. The brief saves an optional `brief.funnel` for Historia, Explicativo
  and Imagen fija (missing means today's behaviour and the writers get no funnel block). Publicidad picks a floor above
  the level chips and on the first step of Generar tanda; the chips stay. The guidance block is English and goes after
  the prompt cache only when a floor is set (`funnelBlock` in `contextBlocks` and ads `blocks()`). Abajo without a
  confirmed proof or a real offer, a hard sell on arriba, and a brand that speaks before the pain on arriba block
  approval until fixed or dismissed (`embudo:prueba`, `embudo:venta`, `embudo:marca`). Old pieces with no floor are not
  checked. The floor shows as a tag, a line in pieza.md when it is set, the `embudo` column of anuncios.csv (empty when
  the level does not map), and a per-series count in the writers' room and the projects list. `levelsOf` for a floor
  lives only in `shared/funnel.ts`; `shared/ads.ts` keeps `levelsOf(chosen)`.
- Each floor has its own tone and pace (idea 83). `FLOOR_INFO` says it to the person (`tone`, `pace`, under the picker)
  and `FLOOR_FEEL` to the writer, inside `funnelBlock`: how strong the brand's voice comes out, the opening, the rhythm
  and what weighs most. The voice (dry, warm, absurdist) is always the person's; the three beats and the hard limits
  stay. Arriba is loose and quick (two or three shots in the first 5 s, about half of it the pain), medio is warm and
  clear (two shots, then one idea at a time, the product in use), abajo is calm and direct (one line of pain, then the
  product or the proof, few scenes, a call that stays 3 s, a fifth fewer words). The first-5-seconds part and the
  useful-inside-a-story part come from Google's ABCD playbook and guide (5,000 YouTube ads, with Ipsos, 2018), the
  emotion/reasons part from the IPA (996 campaigns); the rest is the house's judgement, to test with the metrics.
- The numbers are in `shared/floorPace.ts`. An explainer's scenes take their length from the floor and the voice
  together (`FLOOR_SCENE_SECONDS`, `scenePace` in the pace line of `explainerRules`, with the scene count when the
  length is known); the voice keeps how scenes cut and sound (`TONE_PACE.style`). `paceNotes` turns measured facts into
  notices in Spanish; each piece measures itself: `storyPace` (lines at the speaking pace), `boardPace` (shots, and the
  changes inside the first one: a transform, a take's beats, or a camera jump in its video prompt, `JUMP`, the words the
  writer is told to use for the clip's one camera move), `motionPace` in shared/motionQuality.ts and `adPace` (words
  against the seconds, abajo only). `floorFact` tells the quality reviewer, so no fix undoes the pace. A piece of 5 s or
  less has no pace to measure (`hasPace`), so nothing is said about it. A notice never blocks and never joins
  `Problem`s: `PaceNotes` shows it, and «Pasar a la nota» (`paceAsNote`, `withLine`) puts it in the director's note. The
  story's map calls a stretch a bache at `STORY_QUIET` (6 s on arriba, 8 elsewhere).
- With no floor every request, screen and check stays as it was (`tests/floorPace.test.ts`, `tests/funnel.test.ts`).
- Elementos del gancho (`shared/hookElements.ts`, `HookElementsPanel`): one striking thing in the first 1–2 seconds,
  tied to the pain, at most 3. The panel is on the story, on storyboard shot 1, on a Publicidad hook, on an explainer
  hook scene and on an Imagen fija concept. The bible keeps a library line and the previous piece's things; the writer
  reads both after the prompt cache and does not repeat the previous piece. An empty list omits the key and leaves
  prompts byte-identical. A missing tie, a real brand or insignia, or a thing in the covered bands blocks approval until
  fixed or dismissed (`elemento:nexo`, `elemento:marca`, `elemento:zona`). Up to 3 sets; the ad id gains an `e` suffix
  only when a hook has more than one (`H12e2-M3-C1`, then the voice: `H12e2v3`). Old ids stay `H12-M3-C2`. anuncios.csv
  appends an `elemento` column. Sin clave uses the same prompt via `POST /api/hook-elements`.
