---
paths:
  - "shared/{funnel,hookElements}.ts"
  - "src/components/{EmbudoPicker,HookElementsPanel,HookVariants}.tsx"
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
- Elementos del gancho (`shared/hookElements.ts`, `HookElementsPanel`): one striking thing in the first 1–2 seconds,
  tied to the pain, at most 3. The panel is on the story, on storyboard shot 1, on a Publicidad hook, on an explainer
  hook scene and on an Imagen fija concept. The bible keeps a library line and the previous piece's things; the writer
  reads both after the prompt cache and does not repeat the previous piece. An empty list omits the key and leaves
  prompts byte-identical. A missing tie, a real brand or insignia, or a thing in the covered bands blocks approval until
  fixed or dismissed (`elemento:nexo`, `elemento:marca`, `elemento:zona`). Up to 3 sets; the ad id gains an `e` suffix
  only when a hook has more than one (`H12e2-M3-C1`, then the voice: `H12e2v3`). Old ids stay `H12-M3-C2`. anuncios.csv
  appends an `elemento` column. Sin clave uses the same prompt via `POST /api/hook-elements`.
