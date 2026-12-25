---
paths:
  - "server/{ads,adsRoutes,adsWriter}.ts"
  - "server/ads.md"
  - "shared/{ads,adsBulk,adsFilmed,adsFromExplainer,adsHandoff,adsNext,adsSequence,adsSpeaker,adsStatic,voiceVariants,productCampaign}.ts"
  - "src/components/ads/*.tsx"
  - "src/components/{AdsSection,ExplainerToAds}.tsx"
  - "src/lib/{adsMedia,adsRender}.ts"
---

# Publicidad (Método 50-5-3)

- Publicidad (Método 50-5-3, `src/components/ads/`, `server/ads*.ts`, `shared/ads.ts`): the second section of the app,
  paid ads next to Playbook's organic content (header toggle). An ad = Hook + Meat + CTA; pieces are written and
  rendered separately and the combination hook × meat × CTA is pure code (`combine`, `varyHook`), never the AI.
- Per series, `publicidad/<series>/campana.json` holds the offer profile (product, audience, problem, promise,
  objections, proofs, tone, forbidden, landing, the audience's words, presenter: the Playbook writer reads the same
  profile via `offerOf`), the catalogue, the clips, the metrics and the batches; `clips/`, `media/`, `piezas/` (one
  render per piece, the cache) and `anuncios/<tanda>/` (videos named by id `H12-M3-C2` plus `anuncios.csv`).
- The section opens every saved clip, picture and voice by its address (`savedMedia` in src/lib/adsMedia.ts), so the
  browser asks only for what it shows, by byte range. The files' bytes are read when a render needs them (`readMedia`).
  Opening it never downloads the campaign.
- Every hook carries an awareness level 1–5 (`LEVEL_INFO`; 1–3 cold, 4–5 retargeting), an angle and a formula; meats
  have a format (demo, testimonial, education, story, faceless), the levels they serve and a neutral opening; CTAs say
  what, why, when and how easy.
- An ad lasts any whole number of seconds from 6 to 120 (`AD_MIN_SECONDS` / `AD_MAX_SECONDS`; presets 6, 10, 15, 30, 45,
  60, 90, or a typed length). `defaultSplit` gives the hook 3 s (4 s from 30 s up), the CTA 3 s up to a 15 s ad, 4 s up
  to 45 s and 6 s above, and the meat the rest (60 s = 4 + 50 + 6). A 6 s ad is the exception: 2 + 2 + 2, so every ad
  has a meat. A hand `split` on the batch is kept when the three parts are whole seconds from 0 to 120 and add up
  (`splitIssue`, in Spanish). The length fields show the raw draft (`split ?? defaultSplit`), so one edit does not snap
  back to the default.
- Words still follow `WORDS_PER_SECOND` (~2.7) through `wordsFor`. A share under 1 s is not asked of the writer
  (`noShareNote`, `lengthsForKind`). `combine` and `varyHook` only use pieces whose seconds match that batch's share.
- A meat longer than 15 s is a sequence of Grok clips of 6, 10 or 15 s (`grokSequence`, `shared/adsSequence.ts`): the
  fewest clips first, then the least waste, longer clips first, and only the last one is cut. One prompt and one upload
  per clip, the same place and look (`PLAIN_VIDEO` when the series has none), each clip continuing the action instead of
  restarting it. A normal meat's clips stay silent: the piece's voice says the line. Only "Que lo diga un personaje"
  clips speak (`speakingPrompt` per stretch). Each clip after the first says to use the last frame of the previous one
  (`continuityNote`). The render plays them in order and cuts the last to the meat (`expandPiece`, a hard cut only
  inside the sequence). A missing slot uses the piece's image, and a batch warns before it runs. A clip index outside
  the sequence is a 400 in Spanish.
- The piece's voice ducks every shot it covers, and loudness is measured per piece, not per clip. `estimate` adds the
  seconds of the pieces still to render. `RENDER_VERSION` is `l2`, so older caches render again.
- Piece `seconds` stay a number (old pieces may be 2.5 s); batch seconds are integers. Newly written 6 s pieces are 2 +
  2 + 2 and 10 s pieces are 3 + 4 + 3. Levels 1–3 suggest 45 s and levels 4–5 suggest 15 s (`suggestedSeconds`); the
  suggestion never replaces a length the person already touched (`lengthTouched`).
- "Hacer en motion graphics" writes one explainer project per approved piece of the open tab, skips one that already
  exists and stops at 20 per click.
- A single clip of 15 s or less is still `clipSecondsFor`.
- "Fuentes" ranks winning hooks: a platform CSV (`parseMetricsCsv`, Meta headers in Spanish or English; hook = 3 s views
  / impressions, meat = average watch time, CTA = clicks and conversions). A header that starts with "Costo por" or
  "Cost per", and ThruPlay, are never 3-second views. Meta's "3-second video views" and "video views at 3 seconds" are.
  TikTok's 2-second views, 6-second views, Cost and Clicks (including "Clicks (Destination)") stay in their own columns.
  When the 3-second column is missing and 2-second views exist, the hook rate uses those and is labelled "2 s" in
  Fuentes and in the pattern sent to the writer (never "0% ven 3 s").
- Under the impression minimum (1000, editable in Fuentes, not saved) the row says "sin datos suficientes" and is not
  sent as a winner. A hook that arrived from Playbook with no impressions stays "del orgánico, sin medir"; one with some
  impressions under the minimum says "sin datos suficientes".
- The CSV's id is the platform name `{ID de la serie}_N{nivel}_{anuncio}_{segundos}s_9x16` (the series id in upper case
  without accents, for example IMAN_N2_H12-M3-C2_45s_9x16, or H12v3 when that hook has several voices). The file on disk
  keeps the raw ad id. Import matches the token in any case, still reads an old name with no prefix, still reads the id
  when Meta added " - Copy" or " – Copia" or when words sit in front, and drops a name from another series (the count is
  shown in Spanish).
- Hooks sent from Playbook ("Enviar a Publicidad") and uploaded clips transcribed with whisper-1 (`transcribeClip`, same
  OPENAI_API_KEY; or a pasted transcript) and split by the writer.
- "Generar tanda" chains hooks → meats → CTAs → combine with a yes/no approval pause per stage.
- Before a run: local flags (length, near-duplicates) plus the writer's review (policy, mismatch, claims), the estimate
  and a weekly limit.
- The run renders each piece once with `renderPiece` (render.ts, `alwaysAudio`) and cuts the ads with `concatPieces`
  (encoded packets copied, no re-encode). `renderAdWhole` runs only when that cut itself failed, and only after the same
  voice-cut check; an ad that uses a piece whose render failed is skipped. Every piece's mix is brought to -14 LUFS
  (`loudness`; per piece in the whole-ad fallback, raised 20 dB at most), so the cuts never jump in level, and cached
  piece renders carry `RENDER_VERSION` in their name (older ones are rendered again); the platform texts (primary,
  headline, button) come from one writer call per 50 hook+CTA pairs. `server/ads.md` is the method the writer reads.
- Each piece can carry up to 10 voices (`VOICE_VARIANTS_MAX`, `shared/voiceVariants.ts`). The existing single voice
  (uploaded, or generated with the presenter's voice `offer.ttsVoice`) is v1 with `cutOk` when old data loads, so a
  voice that already ran past the piece still renders, and a piece with one voice keeps the old ad id (`H12-M3-C2`) and
  the old cache name (`H3.l2.mp4`); "Generar las N voces que faltan" still fills approved pieces that have none, and
  "Generar voz" on a piece with one voice replaces that voice. Extra voices are files the person made outside the app
  (mp3, wav, m4a, ogg or webm, type read from the bytes, 25 MB): the app does not call ElevenLabs or any voice API.
- A new voice is `POST .../voices`: the server allocates v1–v10 inside the save lock. `PUT .../voices/:vid` only
  replaces an id that exists (404 in Spanish otherwise). Ids are not reused after a delete while a batch still names
  that variant; when the piece has no voices left and no batch names one, `voiceSeq` goes back to 0. Files live in
  `publicidad/<series>/media/<pieceId>-voz-<vN>.<ext>` (a `.webm` voice is served as `audio/webm`).
- A voice starts 0.15 s into the piece and is cut at its end. One that runs past the piece shows "La voz N dura X s y la
  pieza Y s" and blocks a fresh render until the person accepts the cut (`cutOk`) or replaces the file. A current cache
  (session or a file whose name carries `.l2.`) is not blocked, and a blocked variant is left out of the count and the
  estimate.
- Several voices render one video each (`H3.v2.l2.mp4`, still `RENDER_VERSION` l2, −14 LUFS) and the ad id adds the
  variant only while the piece has more than one voice (`H12v3-M3v1-C2v2`). A piece whose speaker sound is `clip` stays
  off that axis: its render does not play the piece voice and is saved as the single piece file even when that piece has
  several voices. Ad ids and file names stay uppercase; `parseAdId` still reads either case from a metrics file. Going
  from one voice to two moves the cache only when that file is already current.
- Before a batch the person picks which variants enter (saved with the batch settings); over 300 ads warns and over 1000
  blocks. The weekly limit still counts ads and is enforced on the server. A stopped run keeps only the ads that were
  uploaded (`POST .../batches/:id/kept`), or removes the batch when none were.
- `campaignCsv` and the batch CSV add `voz_hook`, `voz_meat` and `voz_cta` (the variant's name). `parseMetricsCsv`
  matches the new ids.
- "Probar un anuncio" cuts one ad from three chosen pieces (the same cache; a voice select only when that piece has more
  than one and the clip is not the one speaking). A piece's cache shows its format: webm means this browser has no H.264
  encoder (the ads would be VP9 in MP4), and "Sacarlas de la caché" (DELETE .../pieces/:id/render) lets a browser that
  has one render them again.
- "Subir clips en lote" (`shared/adsBulk.ts`, `BulkUpload`; the queue lives in AdsStudio and is shared by Hooks, Meats,
  CTAs and Combinar): the file name sits next to the copy button and, in a batch, on its own line above each prompt
  (`speakerBatchText`, `allStaticPrompts`, `sequencePromptText`). It is never inside the text Grok reads. A single clip
  is the piece id (H12.mp4). Clip 2 of a longer meat is M3-c2.mp4 (1-based; the route index stays 0-based). The piece
  image is H12-img.png, H12-image.png or H12-imagen. An estático is H12-estatico.png and is not a bulk slot (its picture
  lives at estaticos/<hookId>-imagen). On a multi-clip piece the one "Copiar prompt de video" copies the piece prompt
  with no save line; only the per-clip prompts name their file, in the header. A finished explainer clip is one slot
  even when the meat is longer than 15 s. `parseSlotName` takes any case, spaces, dashes or underscores, and extra text
  after a single code (`M3-c2 (1).mp4`). A letter stuck to letters, digits or "_" (a Grok download, DSC_M100) is not a
  piece id. A `c` plus digits right after a separator is the clip marker; `M3c2` stays piece M3; two codes with words
  between them stay ambiguous. A whole ad id in the name (H12-M3-C2, with or without a series prefix like IMAN_N2_, a
  voice suffix, the _45s_9x16 ending, or Meta's " - Copy" / " – Copia") is ambiguous too, so it is not uploaded as one
  piece's clip.
- The table says nuevo, reemplaza el actual, no encontré la pieza, ese clip no existe en esta pieza, formato no válido,
  elegí el lugar, hay más de una pieza en el nombre, esa pieza es de otra pestaña, or repetido. Two files for one slot:
  every later one is repetido and waits for a hand pick. A row already listo is not uploaded again. A file that is not a
  picture or a video (a .txt, M4A, HEIC, AVIF, or a WebM with no video track) says formato no válido before the name is
  read. ftyp counts as video only for the video brands (isom, mp41, qt, 3gp…).
- "Subir N clips" sends one file at a time through the piece-media route. Parar and the progress stay up when the tab
  changes, and a second upload does not start. Replacing a clip drops that piece's cached renders. An -img file goes to
  the piece image, not to estáticos.
- "Próxima tanda" (`shared/adsNext.ts`, Combinar, once a metrics CSV is in): pure code ranks pending, approved and
  archived pieces, plus the voices named on the ad id. A rejected piece is left out of the ranking, the "N de M con
  datos" count and the mean, and `planApply` never changes it. Under MIN_IMPRESSIONS (1000, the person's own setting,
  never below 1; 0 impressions is always sin datos) a piece or voice is left as it is. With at least 3 pieces of that
  kind that have data, and a keep share above 0 (DEFAULT_KEEP_SHARE 0.2, saved as keepPercent in campana.json), the top
  share is kept and the rest with data are archived. A tie with the last kept score stays too, and the why says so. Ids
  sort by number (H2 before H10). Fewer than 3 with data, or a keep of 0 %, only shows the ranking: nothing is archived,
  Aplicar stays off at 0 %, and a pending winner can still be approved when the share is above 0.
- A missing ranking column (avgWatch for meats, clicks and conversions for CTAs), or every row of it at 0, is "sin datos
  suficientes: el CSV no trae la columna X" and is not ranked by zeros. CTA reasons show the conversion rate and the CTR
  as percentages, and the mean of those rates. A speaker piece whose sound is the clip has no voice pick. `hookPatterns`
  and `measuredWinners` skip archived and rejected hooks as winners and still leave their text in `existing`, so the
  writer does not repeat them. Fuentes shows archivado or descartado instead of a winner rate.
- Nothing is written until Aplicar: a drop becomes status "archived" (not deleted; old campana.json without that status,
  keepPercent or nextUndo still loads), a keep becomes approved, and the winning voice of a piece is ticked in "Voces de
  esta tanda" while a losing voice is unticked. A missing id is skipped. Aplicar saves the undo record (`nextUndo`) in
  campana.json, calls PATCH /api/ads/:series/pieces one status at a time, then writes the voice picks; if a later call
  fails, the record keeps only what succeeded. Deshacer reverts a piece only while its status is still the one Aplicar
  wrote, and a voice only while the pick still matches; it names the ones it skipped. A pick that was absent (`before:
  null`) is removed, so every voice of that piece is open again.
- "Variantes de los ganadores" refuses a rejected or archived hook, and a hook this ranking would archive. It asks the
  existing hook writer for N new hooks (1–20) in that winner's angle and formula, with the stored text, level and stats
  in the request (never invented numbers), by the same copy-and-paste handoff.
- With a CSV imported, each piece card shows that same verdict under the text; a piece absent from the CSV says "sin
  datos suficientes". An older ad id without a voice suffix (H12-M3-C2) still matches its pieces and does not name a
  voice.

## Statics, explainers and speakers (idea 66)

- «Estáticos» (`StaticsPanel`, carga diferida; `shared/adsStatic.ts`; Imagen fija paso 3): cada hook aprobado como
  imagen fija. `hookConcept` → `stillImagePrompt` da el prompt para Grok sin texto, con lugar libre donde va la frase.
  La persona sube la imagen a `estaticos/<hookId>-imagen.<ext>`. La app pone la frase en pantalla del hook (y opcional
  el llamado de un CTA aprobado, `ctaId`) con `drawStill`, y exporta 9:16/4:5/1:1 a
  `publicidad/<serie>/estaticos/<hookId>-<formato>.png` (variantes de texto `-vN-`, `staticFile`/`STATIC_FILE`).
  `AdsState.statics` guarda los ajustes por hook. Los controles son los de Imagen fija (`staticChecks`) más hook sin
  aprobar y claim/policy de la revisión. El CSV de la tanda (`campaignCsv`) suma las columnas tipo/formato y lista los
  estáticos de sus hooks después de los videos; `estaticos/estaticos.csv` (`staticsCsv`) lista todos. Anda sin clave:
  los prompts se copian (también todos seguidos) y las imágenes se suben a mano.
- "Usar como cuerpo o llamado" (`shared/adsFromExplainer.ts`, `ExplainerToAds` in MotionStudio, `POST
  /api/ads/:series/pieces/from-explainer`, `GET /api/ads/:series/explainers/:project`): a finished explainer's saved
  render (`explainerVideos`/`pickExplainerVideo`: video-final-<format>.mp4 first, else the browser's video-<format>)
  becomes the clip of an approved meat or CTA of the same series (`explainerTargets`) or of a new one (`explainerPiece`:
  approved, manual, all levels, its seconds `pieceSecondsFor` the ad length, its text the voice said in the stretch,
  `voiceInRange`), copied on the server into publicidad/<series>/media/ and the piece's cached render dropped. The piece
  keeps its budget: `fitClip` plays a longer explainer from an in point (`media.clip.from`, clamped) for the piece's
  seconds (up to 120 s), a shorter one holds its last frame. The render plays a clip from `ShotMedia.clipFrom` and draws
  nothing over an explainer clip (`media.clip.explainer` → `ShotMedia.finished`: it brings its own words, subtitles and
  notice). The way back: a hook, meat or CTA with no clip shows "Hacelo como explicativo" (`onToExplainer`). A hook is
  one kinetic title (`kineticExit` on the hook template: the words assemble and, when `readingNeed` still fits, fall
  apart; `kineticHookSeconds` rounds up with about half a beat of margin and may run past the 3 or 4 s slot, and
  `fitClip` uses the first seconds). The scene also fits the voice (`readingNeed(voice) + 0.25`). When the ad's share is
  longer than the capped scene, the words do not fall, so the held frame is not a scatter of words. A meat longer than
  15 s is one short hook-template scene per sentence or clause (`meatScenePlan`: 2 or 2.5 s, and those scenes add up to
  the meat). A short meat or CTA stays one line per sentence, and a CTA closes on the logo. The script's problem is the
  piece's text in plain words (`problemOf`); the id stays in the title and the project slug. The script is built with no
  AI (`starterScript`/`starterPiece`); the brief notes the piece (`seedNotes`, and `withSeedNotes` replaces an earlier
  "Desde Publicidad" line) and "Usar en Publicidad" opens on that piece (`seedPieceId` takes the last match, applied
  once). "Hacer en motion graphics" does the same for every approved piece of the open tab, skips a piece that already
  has a project (`projectForPiece`), deletes the empty folder when the save fails, and stops at 20 per click
  (`MOTION_BATCH_MAX`). A new hook is not created from this panel (`kind === "hook"` still saves a meat); an existing
  approved hook is the target.
- "Que lo diga un personaje" (`shared/adsSpeaker.ts`, `SpeakerPanel`, `SpeakerBatch`): each hook/meat/CTA can be said on
  camera by an invented adult of the cast with an approved image (`speakerCandidates`). `speakerPrompt` writes the Grok
  video prompt with no key: @ref + identity, place by series type (`defaultPlace`), one action, locked camera, the
  series look or `PLAIN_VIDEO`, the line in quotes via `speakingPrompt` (emotion as tone, `spokenLine` strips inner
  double quotes), `audioLine` with no music, and the clip that fits the words (`speakerFit`: words/2.7 + 0.4 s, at least
  the piece, 6/10/15). A meat longer than 15 s is several of those clips (`sequenceSpeakerPrompts`): the same character,
  place and look, each stretch of the line, and «Copiar todos los prompts» copies the sequence. [VERIFY], an empty line,
  or a line that does not fit the piece's seconds blocks the copy (`speakerIssues`). The choice is saved as
  `piece.speaker` (PieceSpeakerSchema in shared/ads.ts; PATCH .../pieces/:id, null removes it; a change drops the cached
  render) with `sound` (clip's voice, or clip muted via `clipGain` with the piece's voice as fallback) and `from` (the
  clip's in point). The render's notice becomes `speakerDisclosure` ("Personaje (y voz) hechos con IA",
  `pieceDisclosure` in adsRender). Lip sync is read from the tool profile's "Lip sync:" line (`lipSyncNote`,
  ToolInfo.lipSync; Grok: [NOT SURE]). "Que lo digan los personajes (lote)" copies or downloads the approved pieces'
  prompts in order, with a quantity (`speakerBatch`/`speakerBatchText`). "Que lo diga la mascota" (series with a code
  mascot) opens an explainer from `AdSeed.presenter = "mascot"` (`mascotScript`: one character scene per sentence with
  MASCOT_ASSET); "Usar en Publicidad" can also target an approved hook (`TARGET_KINDS`).

## Filmed hooks, product campaigns, winners (ideas 77 and 79)

- Filmed hooks (idea 77, `shared/adsFilmed.ts`): a Publicidad clip can be "Lo grabé yo (sin IA)" (`filmed` on
  `media.clip`, each `media.clips[]` slot and element clips; old clips have none). It is set on upload (`?filmed=1`, the
  bulk upload's "Son grabaciones mías (sin IA)") or later (`PATCH .../pieces/:id/media/clip/filmed`, `{filmed, index?,
  element?}`; an explainer clip is refused). The mark is the person's word (`FILMED_NOTE`): the app does not inspect the
  file (decided) and never changes it. A piece is filmed when every clip its render plays is (`pieceFilmed`; a missing
  sequence slot is not): its render has no notice (`noticeFor`) and fills the screen (`fullFrameFor`), and the whole-ad
  fallback keeps one notice while any piece is AI. Changing the mark drops the piece's cached renders. The card hides
  the AI prompts, "Generar clip" and "Lo generé afuera" for a filmed piece ("Ver los prompts de IA igual"). "Lista para
  grabar" (`RecordingList` in the Hooks tab, `recordingRows`/`recordingText`): approved then pending hooks by number,
  with the line, seconds and the bulk file name, as .txt, copy, or "Leer en pantalla grande" (one hook at a time,
  arrows/Esc). Removing an AI tool's watermark or provenance stays out of the app.
- "De producto a campaña" (`ProductCampaign` above the offer form, e-commerce series; `shared/productCampaign.ts`): the
  product's data (pasted, or «Traer de Dropi» = `dropiProductText`, read tools only) analysed once by `productTask`
  (server/adsWriter.ts, with the Mashogar analyzer skill as the method for series masogar; sample `SAMPLE_PRODUCT`;
  paste handoff) into productName, pattern, ficha, kitContract, offer fields, cast line and verify. `proposedOffer`
  moves a [VERIFY] proof to the list; `offerChanges`/`applyOffer` fill only the ticked fields (empty ones ticked by
  default); `productMember` adds it to the cast; the landing opens the Chat with `landingChatText` and the
  generador-landing skill. Nothing applies in sample mode.
- Paid winners reach Playbook: `paidWinners(series)` (server/ads.ts, reread when campana.json changes) and
  `winnerLines`/`winnersBlock` (shared/ads.ts) put the measured winning hooks (angle, formula, level, numbers) in the
  story and explainer writers' context after the offer; omitted when there are none.
