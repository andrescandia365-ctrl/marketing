---
paths:
  - "server/{series,brandWeb}.ts"
  - "server/series/*.md"
  - "shared/{series,screenBatch,castRefs,webCast,brandFonts,calendar,reference,fence}.ts"
  - "src/lib/{fonts,videoProbe}.ts"
  - "src/components/{SeriesEditor,SeriesBrandLook,CastCard,CastRefs,SheetBuilder,ScreenBatch,BrandFontsBox,BrandFromWeb,ReferenceAds,ConsistencyGuide}.tsx"
---

# Series: the bible, the cast, the brand, real screens

- A series is one Markdown file, its bible (`seriesToMarkdown`/`markdownToSeries` in shared/series.ts map it to the form
  and back). The writer does not read the file but `bibleForWriter` (see `writer.md`).
- Every new cast member starts with `newMember`, with an id and an @ref nobody else in the series has (`freeId`,
  `nextNumber`, `uniqueRef` in shared/castRefs.ts): Grok cannot tell two references of the same name apart.
- Cast members carry extra references (`refs`: a crop of the sheet such as the face, or a loose view, each its own @ref,
  e.g. @MartaCara, saved in biblioteca/<series>/ by `POST/DELETE /api/series/:id/cast/:castId/refs`, server-owned like
  puppet files) and the sheet's loose views (`views`). The crop math, the naming and the cap (`referenceCap` reads "Up
  to N reference images" from server/tools/*.md) are in `shared/castRefs.ts`, the cropper is `CastRefs.tsx`, and a
  linked setup in Producción opens `SheetBuilder` prefilled with its member ("Hoja de personaje").
- "Traer la marca desde su web" (`server/brandWeb.ts`, `/api/brand/from-web`, localhost-only, public addresses only,
  checked on every redirect) proposes the brand kit. A series that is not saved yet is sent with no id, so that request
  does not read IMAN's bible. Page claims stay [VERIFY] until the person confirms them into "Lo que existe hoy".
- "Traer la marca desde su web" also offers cast pictures by series type (`sitePictures`, `bringPictures`,
  `fetchPicture`/`checkPicture` in server/brandWeb.ts: JSON-LD Product/SoftwareApplication, product og:image,
  hero/feature/gallery images; same address/redirect checks, 2.5 MB, type read from the bytes, returned as data URLs in
  `BrandFromWeb.cast`). A picked one joins the cast via `webCastMember` (shared/webCast.ts) as Producto, or as Pantalla
  real only after the person confirms the app looks like that today, with a note saying it came from the website.
- "Pantallas en lote" (`shared/screenBatch.ts`, `ScreenBatch.tsx` in Editar serie → "Pantallas reales de la app",
  software and e-commerce): many screenshots at once (drop, files, or a folder via webkitdirectory). Each one is sent on
  its own (`PUT /api/series/:id/screens`, `addScreen`: PNG/JPEG/WebP read from the bytes, `SCREEN_MAX_BYTES` 15 MB) and
  becomes a `pending` screen with its image in biblioteca/<series>/. It is named from the file (`cleanScreenName`; names
  a camera or computer made up become "Pantalla N", `nextScreenNumber`), with unique ids and @refs (`uniqueScreenId`,
  `uniqueRef`), a device guessed from its shape (`guessDevice`), and the original file name kept in its note
  (`batchFileName`). A failed file does not stop the rest and is listed. "Revisá las pantallas" edits name, function
  (`identity`), device (`CastMember.device` phone/pc), order (`reorderSubset`) and removal. Naming with no key: "Copiar
  prompt para nombrarlas en claude.ai" (`screenNamingPrompt`, batches of `PROMPT_BATCH` 20), whose answer, one line per
  file `archivo | nombre | qué muestra | celular o pc`, is pasted back and read by `parseScreenNames`, then matched by
  file name (`matchScreenNames`). With a key, "Que la IA las nombre" sends each screenshot as a small JPEG to the vision
  model (`POST /api/screens/name`, `nameScreen`). "Confirmar" (`POST .../screens/confirm`, `confirmScreens`) clears
  `pending`, saves names, order and removals at once, and offers each function as an unchecked "Lo que existe hoy" line
  (`worksTodayOffers`). Pending screens never reach the writers, the brief or the sample output. The story and explainer
  writers get the confirmed screens as a list of id, @ref, device, name and function (`screensBlock`, and only there).
  The cast holds up to `CAST_MAX` 150 members.
- "Fuentes propias de la marca" (`shared/brandFonts.ts`, `BrandFontsBox` in Editar serie → Marca): font files
  (woff2/woff/ttf/otf by bytes, `FONT_MAX_BYTES` 8 MB, `BRAND_FONT_MAX` 24) in biblioteca/<series>/fuentes/
  (`PUT/GET/DELETE /api/series/:id/fonts`), faces in `brand.fonts` {file, family, role, weight, style, name};
  displayFont/uiFont naming an uploaded family load from its files (`resolveBrandFont`), else Google Fonts. The browser
  registry (src/lib/fonts.ts) is per series (`registerBrandFonts`, `ensureBrandFonts(seriesId, brand)`,
  `fontBytes(seriesId)`), used by MotionStudio, RenderPage's font gate, the code sandbox, Imagen fija, Estáticos and
  stories with `TextStyle.font = "brand"`. The UI says "Usá fuentes que tengas permiso de usar".
- Each series can list "Momentos del calendario" ("cuándo: qué pasa"); `shared/calendar.ts` reads the "cuándo" in
  Spanish and finds its next date (a week or month that has begun is today). The brief suggests the three nearest for
  "Gancho del momento"; the story writer and Publicidad get them all, nearest first (`momentsForWriter`, after the
  prompt cache since it changes daily). A moment with no date it understands still goes to the writer.
