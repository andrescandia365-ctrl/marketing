# Playbook Studio

A web app (Spanish interface) for story-driven content, not ads: each piece is a back-and-forth between the Good
(the product) and the Bad (the pain it removes), built with Daily Show/SNL structure (topics, bridges, callbacks).
Flow: brief → topic menu → story in rounds with director notes → storyboard review → production (prompts, uploads,
render). `server/engine.md` is the storytelling engine; `server/series/*.md` holds one bible per series (IMAN,
Máshogar); `server/playbook.md` is the operative copy of `PLAYBOOK.md` the app sends to Claude. When `PLAYBOOK.md`'s
rules change, update it there too, then record it with `npm run playbook -- --write`: `scripts/playbook.snapshot.md`
keeps the PLAYBOOK.md sections (§1–§7, not §2.1) the summary follows, plus the summary's fingerprint, and a test fails
while either side changed alone. The summary is written by hand, never generated: it leaves out the show's name, real
people and politics. The playbook's 75 s ad template does not drive the app.

## Layout
- `shared/` — zod schemas and types (`schema.ts`), beats/roles/lengths and shot timing (`template.ts`), the checks that
  gate approval (`checks.ts`), the series format and text style (`series.ts`, with `brandContrast`), the 9:16 platform
  safe zone (`safeZone.ts`), pure mix helpers (`sound.ts`), the example brief. Helpers both sides use are in `text.ts`
  and `seeded.ts`.
- `server/` — Hono API: the routes (`index.ts`, `adsRoutes.ts`), the writer (`claude.ts`, `adsWriter.ts`, `kimi.ts`),
  what is saved (`projects.ts`, `series.ts`, `ads.ts`), the image and video tools (`tools/`, `images/`, `media/`), the
  series bibles (`series/`) and the method files the writer reads (`engine.md`, `playbook.md`, `ads.md`).
- `src/` — React 19 + Tailwind v4 UI, all copy in Spanish (Rioplatense): `components/` the screens, `lib/` what draws,
  plays and encodes.
- `skills/` — the Chat's skills. `tests/`, `e2e/` — see Commands. `IDEAS.md` — every idea, decision and what was built.

## Detail by area
Each area has its own file in `.claude/rules/`, which loads by itself when you open one of the area's files. Read it
before you change that area, also when you only search or edit from the shell (that does not load it). Write what you add
or change there, not here; a new code file goes in its `paths`.

| File | What it covers |
|---|---|
| `writer.md` | How Claude (or Kimi) is asked: the blocks of a request, the cache, copy and paste with no key, tokens, episodes |
| `stories.md` | Menu, story, checks, storyboard, production, audio, the browser's video render |
| `explainers.md` | Motion graphics: scenes, timing, checks, sound, puppets, metaphors, screen recordings, the final render |
| `code-scenes.md` | Scenes and mascots written as code, and their sandbox |
| `lyrics.md` | Lyric videos, the Reloj (the two clocks), Demucs |
| `ads.md` | Publicidad: the 50-5-3 method, voices, batches, metrics, speakers, filmed hooks, product campaigns |
| `stills.md` | Imagen fija |
| `hook-and-funnel.md` | The funnel's floors and the hook elements |
| `series.md` | The bible, the cast, the brand, real screens, fonts, the calendar |
| `media-and-tools.md` | Images and clips by API or by hand, tool profiles, kits, prompt testing |
| `chat.md` | Chat, skills, web search, voice, connections (Dropi) |
| `server.md` | The server's files, settings, saved projects, zip |
| `interface.md` | The screens' files, what downloads when, shared helpers |

## Rules (every area)
- The playbook's hard rules are product requirements: roadmap features are shown only with a Concept/Simulation label,
  unverified claims are listed as `[VERIFY]`, no show names, clips or real people's likeness in images, no politics.
- With no AI key every writer task still works: its button also gives the prompt for claude.ai and reads the pasted
  reply.
- Every drawn frame is a pure function of t: no clock, no timers, no `Math.random` (`tests/purity.test.ts`). A preview,
  a render, a contact sheet and a storyboard draw the same.
- Lyric and motion timing has two clocks and no third: cuts sit on the kicks of the drums stem, words on the vocal stem.
  It never reads beats off the master (`findBeats` on the master is only the stories' cut helper).
- 9:16 safe zone (`shared/safeZone.ts`): Reels, TikTok and Shorts cover the top bar, the caption at the bottom and the
  buttons on the right. The app's own text (subtitles, the AI notice, CONCEPTO / SIMULACIÓN, the headline, lyric
  credits) stays inside it in every renderer, and a low lyric ends above the notes; explainer titles start below the top
  bar; the explainer preview can show the bands ("Ver lo que tapa la app", never in the video). The values are [NOT
  SURE] approximations: check them against the apps when they change.
- A request or a saved file that fails its zod check answers with the first problem in Spanish, the field and what is
  wrong (`checkErrorText`, `shared/errors.ts`), never a bare "faltaban datos".
- API keys stay on the server, and the API answers this computer only (`server/network.ts`; `ALLOW_LAN=1` opens it to
  the local network). Images come back as data URLs so the video canvas is never tainted.
- Tool features change: edit the tool's `.md` in `server/tools/`, never hard-code them. Tag each line [DOCS], [NOT SURE]
  or [TESTED]. Series are edited in the app (Brief → Editar serie / + Nueva serie); their files are in Spanish, and the
  "Lo que existe hoy" list is the only thing the writer may show as real (heading name in `shared/series.ts`).
- Never crop or hide a tool's watermark: "Cuadro completo" (full frame, no zoom) is on by default for Grok. Never add
  features that strip AI metadata or provenance; the disclosure line is on by default.
- Decided: the app runs locally only (no deploy), sound effects are added by hand (no API), no GLB character (the code
  mascot covers it).

## Commands
- `bash iniciar.sh` — how the person opens the app (Ubuntu or Mac): installs what is missing and runs it. `--produccion`
  builds it and serves it on 8787, `--acceso` puts it in the applications menu, `--ia` picks the writer.
- `npm run dev` — API on 8787 + Vite on 5173 (proxied `/api`).
- `npm run typecheck`, `npm run build`, `npm start`.
- `npm test` — `node:test` + tsx over `tests/` (the pure logic in `shared/` and the timing in `src/lib`, plus a guard
  that the drawing code never reads a clock or `Math.random`).
- `npm run e2e` — Playwright (`playwright-core`) starts the API and Vite on free ports, with temporary project, ads and
  library folders and no writer keys, and walks Playbook, one explainer, and a Publicidad batch of 2 ads plus the Meta
  (Spanish and English) and TikTok CSVs. It opens the browser `scripts/browsers.mjs` finds, as the final render does
  (`CHROME_PATH`, Chrome, Edge, Chromium). `npx playwright-core install chromium` puts one there.
- `npm run playbook` — says whether `PLAYBOOK.md` and `server/playbook.md` drifted; `-- --write` records them in step.
- `npx tsx server/clock-check.ts` — lyric clock harness (kick grid, lyric gate, frames 100 and 400); needs the API on
  8787 and the same `PROJECTS_DIR`.
- CI (`.github/workflows/ci.yml`) runs typecheck, tests, build, clock-check against the API in sample mode, then the
  browser walk (`npm run e2e`, after installing Playwright's Chromium).
- `npx tsx server/clock-cli.ts sync|critique --project ID` — write or critique `proyectos/<id>/sync/`.

@PLAYBOOK.md
