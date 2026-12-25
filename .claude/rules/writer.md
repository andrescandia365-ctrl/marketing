---
paths:
  - "server/{claude,kimi,adsWriter,usage,episodes,demo,settings}.ts"
  - "server/{engine,playbook,ads}.md"
  - "shared/{handoff,adsHandoff,noKey,usage,episodes}.ts"
  - "src/components/{ClaudeHandoff,EpisodesPanel,ModelsPanel,ReviewHandoff}.tsx"
  - "src/components/ads/PartsHandoff.tsx"
  - "src/lib/{api,handoffWalk,keyState}.ts"
  - "scripts/playbook*"
---

# Asking Claude: writer tasks, prompts, the no-key handoff, tokens, episodes

- A request is system blocks plus the prompt. The first block is the engine and the playbook, the same for every series.
  After it come the series' bible, the real screens this piece may show, the calendar, the offer, the winning hooks, the
  tool's profile, the hook elements and the floor (`contextBlocks` in server/claude.ts, `blocks()` in
  server/adsWriter.ts). `askClaude` puts a cache mark on the first block and on the last one: another series reuses the
  first part, and asking again about the same piece within five minutes (one more shot rewritten, one more line
  sharpened) reads both for a fraction of the price (a twentieth on Opus and Sonnet 5.5). A different answer schema
  starts a new cache. `tests/writerCache.test.ts` checks the marks.
- The writer reads `bibleForWriter` (shared/series.ts), not the bible's file: all the person wrote and, of each cast
  member, its id, name, @ref, kind, identity, note, image and extra references. What only the app reads stays out (text
  styles, font files, puppets, rigs, sheets, recordings). The real screens go once, in a block of their own
  (`screensBlock`): every confirmed one to an explainer, the brief's picks to a story. A new field of the series reaches
  the writer only when you add it there (`tests/bibleForWriter.test.ts`). Stories, boards and shots go into a prompt as
  compact JSON.
- "Sin clave" (`shared/handoff.ts`, `ClaudeHandoff.tsx`): with no AI key every writer task goes to claude.ai by copy and
  paste. A writer request is data (`WriterTask` {system, prompt, schema, finish} in server/claude.ts: `menuTask`,
  `storyTask`, `reviseStoryTask`, `hookVariantsTask`, `boardTask`, `reviseBoardTask`, `rewriteShotTask`, `motionTask`,
  `reviseMotionTask`, `reviewMotionTask`; server/adsWriter.ts: `hooksTask`, `meatsTask`, `ctasTask`, `clipTask`,
  `reviewTask`, `copiesTask`; `runTask` runs one on the writer). Routes take an optional `handoff` (`HandoffSchema`,
  `viaWriter`): `{mode: "prompt"}` → `{prompt, chars}` (`taskPrompt`/`assemblePrompt`: system blocks, request,
  `ANSWER_LINE`, JSON schema); `{mode: "paste", reply}` → `readReply` (fences, prose, <think>, a wrapper, trailing
  commas; the same helpers kimi.ts uses), the same schema and `finish`, answered like the writer (`demo: false`,
  `pasted: true`); a bad paste is `PasteError` (400, names the field). Client: `asks`/`sendAsk`/`askPrompt` in
  src/lib/api.ts. With no key each writer button reads "Ver un ejemplo" (the sample) with ClaudeHandoff next to it
  (`promptSizeText`: long over 40k, very long over 150k); with a key nothing changes. Explainer review by paste attaches
  the contact sheet by hand (`sheetFileName`, `NO_SHEET_REPLY`, `takeReview`, `ReviewHandoff`/`ManualRound`). Publicidad
  splits long requests into prompts (`PASTE_PER_PROMPT`, `part`/`parts`, `PartsHandoff`, walk state in
  src/lib/handoffWalk.ts); pasted platform texts carry their hook/CTA sig and only fresh ones are used
  (`withSigs`/`freshCopies`, shared/adsHandoff.ts).
- Every writer job works without a key (idea 81): the ones that only ran on the writer are WriterTasks too (`askTask` in
  server/claude.ts: `reviewPictureTask`, `productShotTask`, `segmentEditTask`, `referenceSheetTask`, `teardownTask`,
  `lyricIdeasTask`, `secondLinesTask`, `lyricElementsTask`, `lyricPlatesTask`, `backgroundPromptsTask`;
  `draftEpisodeTask` in server/episodes.ts) and go through `viaWriter` with `handoff`. A task with pictures puts
  `attachNote` before its request and answers the prompt with `attach` (the labels, in order); `ClaudeHandoff` lists
  them with download links (`attachments`; the upload review sends the cast references first, the picture last).
  `useNoKey` (src/lib/keyState.ts, set by App) tells far components there is no key. What no chat can do (voice,
  listening) says what to do instead from `shared/noKey.ts` (`NO_VOICE_KEY`, `NO_LISTEN_KEY`); with no voice key a
  generated-voice line offers the recorder and an upload.
- "Tokens por pedido" in Modelos: every writer reply's usage (Claude's and the OpenAI-compatible providers', streamed
  ones asking stream_options.include_usage and dropping it if rejected) is normalised by
  `claudeUsage`/`chatUsage`/`chunkUsage` (`shared/usage.ts`) and logged per askWith call by `meter` (`server/usage.ts`;
  last 200 in memory and PROJECTS_DIR/.tokens.json, kind from the route via `usageScope`/`usageKind`), shown from `GET
  /api/settings/usage` (localhost-only) with per-kind averages (`usageAverages`); tokens only, a price only when the
  provider returns one.
- "Episodios estudiados" (`EpisodesPanel`, `server/episodes.ts`, `shared/episodes.ts`, `/api/episodes*`, localhost-only)
  drafts a PLAYBOOK §2.6 EP-NN entry from a pasted summary (`EpisodeWireSchema` → `episodeMarkdown`), and with the
  person's ok appends it as the next number (`appendEpisode`, `prepareEntry`); the snapshot records only that append
  (`recordAppend` in scripts/playbookSync.ts: full rewrite if in step, else §2.6 only, never over a hand edit to §2.6),
  server/playbook.md never gets episodes, and moves on each entry's **Moves** line that repeat in 3+ episodes and are
  new to §2.5 are only proposed (`moveTally`).
- `server/playbook.md` is the trimmed operative summary (no sources, tags or 75 s template, nothing the app enforces in
  code); `tests/playbookTrim.test.ts` keeps it under 1800 words with every hard rule. Playbook examples are shapes, not
  business facts (the Contradiction example is marked illustrative).
