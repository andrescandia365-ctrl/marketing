---
paths:
  - "shared/{still,stillLayout,stillSample,storeZip,adsStatic,safeZone}.ts"
  - "src/lib/stillDraw.ts"
  - "src/components/{StillStudio,StillControls}.tsx"
  - "src/components/ads/StaticsPanel.tsx"
---

# Imagen fija

- "Imagen fija" (`brief.piece = "still"`, `StillStudio`, lazy; IDEAS 34 points 3-5, PLAYBOOK §3.2/§5/§7.4): one picture
  with the pain and the relief. Concepts by family (`shared/still.ts`: STILL_FAMILIES, each names pain, relief, touching
  detail; offer/press/testimonial need a real `proof` the person confirms (`proofOk`, press needs its link), else
  [VERIFY] and `conceptBlocks` blocks export).
- The picked concept's Grok prompt follows §3.2's 10 slots (`stillPromptSlots`/`stillImagePrompt`): no text in the
  picture, clear space where the words go, 9:16.
- No key: "Copiar el prompt para Opus" (`stillMenuPrompt`, `stillCopyPrompt`) and a paste box read by `parseStillPaste`
  (strict "## Concepto N" / "## Texto N" blocks of "campo: valor", errors per block); sample is Máshogar
  (`shared/stillSample.ts`); with a key `POST /api/still/ask` sends the same prompt and the reply goes through the same
  parser.
- The app sets the words (`shared/stillLayout.ts`, `src/lib/stillDraw.ts`): brand fonts (blocked if not loaded), inside
  the 9:16 safe zone, never in the watermark band (`watermarkKeepOut` reads "Watermark keep-out:" from the tool profile,
  editable per picture), a brand colour at 4.5:1 on the picture's 10th percentile or a solid box only when needed
  (`pickTextStyle`; no gradient, no glow).
- Exports at full resolution (`exportSize`) in 9:16, 4:5, 1:1 ("Cuadro completo" by default; "crop" anchors on the
  watermark's corner so it is never cut).
- "Variantes de texto": headlines × CTAs × placements (`variantGrid`, MAX_VARIANTS 48) exported in one click as a stored
  zip (`shared/storeZip.ts`) and into the project as fija-NN-<format>.<png|jpg> (`PUT /api/projects/:id/still/:name`,
  `POST .../still/prune`); the picture is media slot 500 (fija-imagen). `stillChecks` gates export (§7.4 static).
- The controls, the strip of variants and the wait for the brand's fonts (`useBrandFontsReady`) are in
  `StillControls.tsx`, shared with Estáticos.
