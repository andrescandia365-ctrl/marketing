---
paths:
  - "server/**/*.ts"
  - "iniciar.sh"
  - "scripts/browsers.*"
  - "vite.config.ts"
---

# The server (Hono API)

- `index.ts` has the routes. `claude.ts` writes the menu, the story, the storyboard, revisions and single-shot rewrites
  (structured output; what a request holds and how it is cached is in `writer.md`).
- `series.ts` loads, saves, creates and deletes `series/*.md` (the app's "Editar serie" form; `shared/series.ts` maps
  the Markdown to form fields and back).
- `tools/` holds one Markdown profile per image/video tool, read at startup; `images/` holds one file per image
  generator API; `demo.ts` is the sample output used when no model key is set.
- The writer is Claude (Anthropic SDK) or Kimi (`kimi.ts`, OpenAI-compatible Chat Completions, streamed, strict
  `json_schema` with a JSON-mode fallback and one retry on a schema mismatch; the schema also goes in the prompt, since
  some providers ignore `json_schema`, and `<think>` blocks or a wrapper around the object are tolerated).
- The "Modelos" panel (`ModelsPanel`, `server/settings.ts`, `/api/settings/*`, localhost-only) picks the writer (Claude,
  Moonshot, NVIDIA, OpenRouter, or a legacy KIMI_BASE_URL gateway), an optional vision model for picture requests,
  Claude's effort, and saves keys to `.env` (mode 600; only the last 4 characters are ever sent back).
- Claude options follow the Models API capabilities (adaptive thinking, effort levels, structured outputs; refusal
  fallbacks only on the models that take them).
- `ads.ts`/`adsRoutes.ts`/`adsWriter.ts` are Publicidad (`ads.md`).
- `projects.ts` saves each piece as a folder in `proyectos/` (project.json, pieza.md, toma-NN-imagen/clip, video); the
  browser autosaves into it. `savedPieces()` keeps what the lists need of each project.json while the file does not
  change, so the project list, the writers' room and the count per floor do not read every piece again.
- Each series has a type (software / e-commerce) and a fixed cast (characters, places, products, real screens) stored as
  JSON in its Markdown; approved images live in `biblioteca/<series>/`.
- `voice.ts` makes "Voz generada" with OpenAI's speech API (same `OPENAI_API_KEY`).
- `lyrics.ts` transcribes a song with word times (OpenAI, whisper-1) for lyric videos.
- `sync.ts` (with `shared/clock.ts`) writes the lyric clock into `proyectos/<id>/sync/`: kick grid from the drums stem,
  word times from the vocal stem.
- `demucs.ts` runs Demucs, which the person installs (found by `DEMUCS_BIN`, which must name a file called demucs, else
  `demucs` on the login PATH, else `python3 -m demucs`; not found is looked up again after 15 s): each song is split
  once into `PROJECTS_DIR/.demucs/<model>-<hash>/` (drums, vocals), shared by the lyric sync (`voice=demucs`), the Reloj
  and an explainer's grid; vocal stems go to whisper-1 as 16 kHz mono (`speechWav`, under its 25 MB).
- "Modelos → Demucs" (`/api/tools/demucs`, localhost-only: status, the path saved to `.env`, a 4 s test run) shows
  `shared/demucs.ts`: where the app uses it and when to turn it on; the studios show the line that applies. `iniciar.sh`
  only says whether it is there.
- Vite has `envDir: false`, so saving `.env` from Modelos never reloads the page.
- "Exportar .zip" / "Importar .zip" in ProjectsPanel (`server/projectZip.ts`, localhost-only `GET
  /api/projects/:id/export` and `POST /api/projects/import`): a node:zlib zip32 reader/writer that allows only a project
  folder's own paths (`projectPathAllowed`) and rejects traversal, symlinks, encryption and zip64; sizes are capped as
  files inflate. project.json is checked with `ProjectFileSchema` (errors via checkErrorText), and an import always
  lands in a new free id (id-2, id-3…), never overwriting.
- `sendFile.ts` sends any saved file (library, projects, ads) from the disk, whole or by byte range (206, 416), so a
  video opens and seeks without being read into memory. `logFile.ts` is the rolling JSON log next to the projects
  (tokens, spend). `run.ts` runs a program the person installed (Demucs, WhisperX) to its end, with a time limit and the
  caller's own words for each failure.

## Starting it, on Ubuntu and the Mac (idea 80)

- `iniciar.sh` runs on Ubuntu and the Mac: `--produccion` builds only when the code changed and runs `npm start` on PORT
  (8787), plain is `npm run dev`, `--acceso` writes a .desktop entry (Exec `--produccion`, with `PLAYBOOK_PAUSA=1` so an
  error stays readable), `--ia` asks the writer again. It loads nvm, offers ffmpeg with apt (Homebrew on the Mac) and,
  on Linux with no browser, `snap install chromium`, then opens the browser when the app answers (polled with node's
  fetch; curl may be missing).
- `scripts/browsers.mjs` is where render.mjs and the e2e harness look for a browser (`browserTries`: CHROME_PATH alone,
  else Chrome, Edge, the Linux binaries in `LINUX_BROWSERS`, Playwright's Chromium, the default) and the help texts by
  system (`browserHelp`, `ffmpegHelp`; finalRender uses `ffmpegHelp`).
- The API answers this computer only (`server/network.ts`, `mayUseApi` on the socket address, middleware on /api/*);
  `ALLOW_LAN=1` opens it to the local network. `onlyHere` routes stay this computer only either way.
