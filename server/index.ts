import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  BoardWireSchema,
  BriefSchema,
  SHEET_TEMPLATES,
  ShotWireSchema,
  StoryWireSchema,
  TopicIdeaSchema,
  normalizeBoard,
  normalizeShot,
  normalizeStory,
  type BrandFromWeb,
  type BrandSuggestion,
  type SettingsView,
  type Status,
} from "../shared/schema.ts";
import {
  WriterError,
  writeSceneCode,
  writeMascotCode,
  writeStillText,
  backgroundPromptsTask,
  currentWriter,
  lyricElementsTask,
  lyricIdeasTask,
  lyricPlatesTask,
  motionTask,
  reviseMotionTask,
  brandFromSite,
  productShotTask,
  reviewMotionTask,
  listModels,
  testModel,
  claudeEfforts,
  referenceSheetTask,
  reviewPictureTask,
  segmentEditTask,
  secondLinesTask,
  boardTask,
  hookElementsTask,
  hookVariantsTask,
  punchTask,
  menuTask,
  reviseBoardTask,
  reviseStoryTask,
  rewriteShotTask,
  storyTask,
  runTask,
  taskFromPaste,
  taskPrompt,
  PasteError,
  type WriterTask,
  teardownTask,
  nameScreen,
} from "./claude.ts";
import { readDevice, SCREEN_DEVICES } from "../shared/screenBatch.ts";
import { normalizeReference } from "../shared/reference.ts";
import { KimiError } from "./kimi.ts";
import { HandoffSchema, type Handoff } from "../shared/handoff.ts";
import { NO_SHEET_TEXT, saysNoSheet } from "../shared/motionQuality.ts";
import { LyricsError, autoSyncAvailable, hearSong } from "./lyrics.ts";
import { BrandWebError, bringPictures, fetchLogo, guessBrand, readBrandSite } from "./brandWeb.ts";
import { ClockError } from "../shared/clock.ts";
import { roomBrief } from "../shared/room.ts";
import { floorTallyWriter, isFloor } from "../shared/funnel.ts";
import { buildProjectSync, critiqueProject, loadSync } from "./sync.ts";
import { checkDemucsBin, demucsAvailable, demucsStatus, separate, speechWav, tryDemucs } from "./demucs.ts";
import { decodeWav, fitKicks } from "../shared/clock.ts";
import { withLevels, wordLevels, wordSpans } from "../shared/lyricAct.ts";
import { BrandSchema, DEFAULT_BRAND, SERIES_TYPES } from "../shared/series.ts";
import { FONT_MAX_BYTES, FONT_ROLES } from "../shared/brandFonts.ts";
import { webPictureKinds, type WebCastPick } from "../shared/webCast.ts";
import { DEFAULT_LYRIC_STYLE, LYRIC_LANGUAGES, SECOND_LANGUAGES, LyricStyleSchema, alignLyrics, cleanElements, cleanIdeas } from "../shared/lyrics.ts";
import { buildPlates, cleanPlates } from "../shared/plates.ts";
import { DEMO_BOARD, DEMO_MENU, demoHookVariants, demoStory, demoMotion, demoMotionReview } from "./demo.ts";
import { HookElementSchema, sampleHookElements } from "../shared/hookElements.ts";
import { RenderError, ffmpegAvailable, getFinal, startFinal } from "./finalRender.ts";
import {
  EFFORTS,
  OTHER_KEYS,
  PROVIDERS,
  SettingsError,
  claudeEffort,
  keyOf,
  keyVarsOf,
  labelOf,
  mask,
  modelOf,
  providerIds,
  ready,
  setEnv,
  visionChoice,
  writerChoice,
  type ProviderId,
} from "./settings.ts";
import { getProvider, listProviders } from "./images/index.ts";
import { findWebModel, mediaModels, webModels } from "./media/catalog.ts";
import { logSpend, removeWebSpend, spendForProject, spendView } from "./media/spend.ts";
import { webCost } from "../shared/webModels.ts";
import { ANY_LENGTH } from "../shared/toolLengths.ts";
import { BenchError, benchView, markTrial } from "./toolChecks.ts";
import { chatTurn, confirmCall, deleteChat, dropiProductText, listChats, readChat } from "./chat.ts";
import { demoPunch } from "../shared/punch.ts";
import { McpError, connectionStatus, disconnect, finishConnect, listConnections, listTools as listMcpTools, setAllowChanges, startConnect } from "./mcp.ts";
import { changesThings } from "../shared/mcp.ts";
import { listSkills, loadSkills, zipSkill } from "./skills.ts";
import { ChatIdSchema, ChatMessageSchema, ChatRequestSchema, SkillIdSchema, chatCopyText } from "../shared/chat.ts";
import { startVideo, videoFile, videoStatus } from "./media/videoJobs.ts";
import { addEpisode, draftEpisodeTask, episodesView } from "./episodes.ts";
import { ENTRY_MAX, EpisodeError, SUMMARY_MAX } from "../shared/episodes.ts";
import { CastMemberSchema, PUPPET_MAX_LAYERS, PUPPET_ROLES, PuppetPlaceSchema, SeriesFieldsSchema, TextStyleSchema } from "../shared/series.ts";
import {
  PROJECTS_DIR,
  ProjectError,
  clearMedia,
  createProject,
  deleteProject,
  getProject,
  listProjects,
  listRoom,
  seriesFloorTally,
  readProjectFile,
  removeMedia,
  removeMusic,
  saveMedia,
  saveAppSketch,
  saveStillExport,
  pruneStillExports,
  pruneAppSketches,
  saveMusic,
  saveState,
  saveVideo,
  saveSubtitles,
} from "./projects.ts";
import { DEFAULT_VOICE, VoiceError, speak, voiceAvailable } from "./voice.ts";
import {
  SeriesError,
  addBrandFont,
  readBrandFont,
  removeBrandFont,
  createSeries,
  deleteSeries,
  getSeriesFields,
  listSeries,
  readLibraryFile,
  saveLyricStyle,
  saveSeriesFromApp,
  setPuppetLayer,
  replacePuppetLayers,
  arrangePuppet,
  setRigFile,
  removePuppetLayer,
  setLogo,
  saveTextStyle,
  setCastImage,
  upsertCastMember,
  addCorrespondent,
  saveHookLibrary,
  addCastRef,
  removeCastRef,
  getSeries,
  addScreen,
  confirmScreens,
  libraryVideo,
  readMascot,
  removeMascot,
  setMascot,
  removeScreenVideo,
  screenVideoTemp,
  setScreenVideo,
  setScreenVideoPoster,
} from "./series.ts";
import { SCREEN_VIDEO_MAX_BYTES } from "../shared/screenVideo.ts";
import { createReadStream, createWriteStream, rmSync as removeFile } from "node:fs";
import { Readable } from "node:stream";
import { listTools, referenceLimit } from "./tools.ts";
import { AdsError, offerProof } from "./ads.ts";
import { checkErrorText } from "../shared/errors.ts";
import { CODE_MAX_CHARS } from "../shared/codeScene.ts";
import { MAX_ZIP_TOTAL, exportProjectZip, importProjectZip } from "./projectZip.ts";
import { adsRoutes } from "./adsRoutes.ts";
import { usageScope, usageView } from "./usage.ts";
import { LAN_REFUSAL, mayUseApi } from "./network.ts";
import { usageKind } from "../shared/usage.ts";
import { MotionScriptInput } from "../shared/motionNote.ts";
import type { MotionScript } from "../shared/motion.ts";

const app = new Hono();

// Only this computer, unless ALLOW_LAN=1 (server/network.ts): another device on the Wi-Fi could otherwise spend the keys.
app.use("/api/*", async (c, next) => {
  const address = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ?? "";
  if (!mayUseApi(address)) return c.json({ error: LAN_REFUSAL }, 403);
  await next();
});

// Each writer request is logged under the kind of the route that asked (Modelos → Tokens por pedido).
app.use("/api/*", (c, next) => usageScope.run({ kind: usageKind(c.req.path) }, next));

app.onError((error, c) => {
  if (error instanceof WriterError || error instanceof KimiError) return c.json({ error: error.message }, 502);
  if (error instanceof PasteError) return c.json({ error: error.message }, 400);
  if (error instanceof SeriesError || error instanceof ProjectError || error instanceof RenderError || error instanceof SettingsError) {
    return c.json({ error: error.message }, 400);
  }
  if (error instanceof VoiceError || error instanceof LyricsError) return c.json({ error: error.message }, 502);
  if (error instanceof AdsError) return c.json({ error: error.message }, error.status);
  if (error instanceof ClockError || error instanceof BrandWebError || error instanceof EpisodeError || error instanceof McpError) return c.json({ error: error.message }, 400);
  // Which field and what is wrong with it: an old project with a renamed field says which one.
  if (error instanceof z.ZodError) return c.json({ error: checkErrorText(error) }, 400);
  console.error(error);
  return c.json({ error: error.message || "Algo salió mal." }, 500);
});

// Story and board come back from the browser; parse them with the same shapes the writer returns.
// Pieces saved before a field existed get its empty value: problem and practices, each line's emotion, each shot's
// timeline, and (for the writers' room) an empty runner, tease and canon.
type Loose = Record<string, unknown> & { topics?: { lines?: Record<string, unknown>[] }[]; shots?: Record<string, unknown>[] };
function fillOld(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const v = value as Loose;
  return {
    ...v,
    ...(v.topics && { topics: v.topics.map((t) => ({ moves: [], ...t, lines: t.lines?.map((l) => ({ emotion: "", ...l })) })) }),
    ...(v.shots && { shots: v.shots.map((s) => ({ timeline: [], screenAt: "", ...s })) }),
  };
}
function fillStory(value: unknown): unknown {
  const filled = fillOld(value);
  if (!filled || typeof filled !== "object") return filled;
  const v = filled as Record<string, unknown> & { runner?: Record<string, unknown> };
  const raw = v.runner;
  return {
    ...v,
    runner: {
      bit: typeof raw?.bit === "string" ? raw.bit : "",
      open: typeof raw?.open === "string" ? raw.open : "",
      middle: typeof raw?.middle === "string" ? raw.middle : "",
      tag: typeof raw?.tag === "string" ? raw.tag : "",
    },
    tease: typeof v.tease === "string" ? v.tease : "",
    canon: Array.isArray(v.canon) ? v.canon : [],
  };
}
const StoryInput = z.preprocess(
  fillStory,
  StoryWireSchema.extend({
    problem: z.string().default(""),
    practices: StoryWireSchema.shape.practices.default([]),
    runner: StoryWireSchema.shape.runner.default({ bit: "", open: "", middle: "", tag: "" }),
    tease: z.string().default(""),
    canon: StoryWireSchema.shape.canon.default([]),
  }),
).transform(normalizeStory);
const TopicInput = TopicIdeaSchema.extend({ problem: z.string().default("") });
// A board the app sends back keeps the shot lengths it already has (Grok's or another tool's, shared/toolLengths.ts).
const BoardInput = z.preprocess(fillOld, BoardWireSchema).transform((board) => normalizeBoard(board, ANY_LENGTH));
const demo = () => currentWriter() === null;

// "Sin clave" (shared/handoff.ts): a writer route with `handoff` either returns the exact prompt for claude.ai
// ("prompt") or reads the pasted reply ("paste") through the task's schema and post-processing, and answers as if the
// writer had (demo false, pasted true). Without `handoff`: the writer when there is a key, else the sample.
const HandoffField = HandoffSchema.optional();
async function viaWriter<W, R>(
  handoff: Handoff | undefined,
  make: () => WriterTask<W, R>,
  sample: () => object,
  wrap: (result: R) => object,
): Promise<object> {
  if (handoff?.mode === "prompt") return taskPrompt(make());
  if (handoff?.mode === "paste") return { ...wrap(taskFromPaste(make(), handoff.reply)), demo: false, pasted: true };
  if (demo()) return { ...sample(), demo: true };
  return { ...wrap(await runTask(make())), demo: false };
}

// Publicidad (Método 50-5-3): its own routes, under /api/ads/:series.
adsRoutes(app);

app.get("/api/status", (c) => {
  const writer = currentWriter();
  return c.json<Status>({
    writer: writer && { label: writer.label, model: writer.model },
    imageProviders: listProviders(),
    mediaModels: mediaModels(),
    webModels: webModels(),
    chatReady: Boolean(keyOf("claude") || process.env.ANTHROPIC_AUTH_TOKEN),
    tools: listTools(),
    series: listSeries().map((s) => {
      const proof = offerProof(s.id);
      return {
        ...s,
        ...(proof.proofs.length ? { proofs: proof.proofs } : {}),
        ...(proof.landing ? { landing: proof.landing } : {}),
      };
    }),
    projectsDir: PROJECTS_DIR,
    voice: { available: voiceAvailable(), defaultVoice: DEFAULT_VOICE },
    lyrics: { autoSync: autoSyncAvailable() },
    render: { ffmpeg: ffmpegAvailable(), demucs: demucsAvailable() },
  });
});

// Series bibles, edited from the app.
async function seriesFields(c: { req: { json: () => Promise<unknown> } }) {
  const parsed = z.object({ fields: SeriesFieldsSchema }).safeParse(await c.req.json());
  if (!parsed.success) throw new SeriesError(checkErrorText(parsed.error, "Faltan datos de la serie"));
  return parsed.data.fields;
}

app.get("/api/series/:id", (c) => c.json({ fields: getSeriesFields(c.req.param("id")) }));

app.put("/api/series/:id", async (c) => {
  saveSeriesFromApp(c.req.param("id"), await seriesFields(c));
  return c.json({ series: listSeries() });
});

app.post("/api/series", async (c) => {
  const id = createSeries(await seriesFields(c));
  return c.json({ id, series: listSeries() });
});

app.put("/api/series/:id/style", async (c) => {
  const { textStyle } = z.object({ textStyle: TextStyleSchema }).parse(await c.req.json());
  saveTextStyle(c.req.param("id"), textStyle);
  return c.json({ series: listSeries() });
});

app.put("/api/series/:id/logo", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  const file = setLogo(c.req.param("id"), data, c.req.header("content-type") ?? "");
  return c.json({ file, series: listSeries() });
});

// "Fuentes propias de la marca": one font file per request as the raw body, its family, role, weight and style in the
// query (each optional: guessed from the file's name). The type is read from the bytes; the size is capped.
app.put("/api/series/:id/fonts", async (c) => {
  const q = z
    .object({
      name: z.string().max(200).default(""),
      family: z.string().max(120).optional(),
      role: z.enum(FONT_ROLES).optional(),
      weight: z.coerce.number().int().min(100, "El peso va de 100 a 900.").max(900, "El peso va de 100 a 900.").optional(),
      style: z.enum(["normal", "italic"]).optional(),
    })
    .safeParse({
      name: c.req.query("name") ?? "",
      family: c.req.query("family") || undefined,
      role: c.req.query("role") || undefined,
      weight: c.req.query("weight") || undefined,
      style: c.req.query("style") || undefined,
    });
  if (!q.success) return c.json({ error: checkErrorText(q.error, "Faltan datos de la fuente") }, 400);
  if (Number(c.req.header("content-length") ?? 0) > FONT_MAX_BYTES) return c.json({ error: `La fuente pesa más de ${FONT_MAX_BYTES / 1024 / 1024} MB.` }, 413);
  const data = Buffer.from(await c.req.arrayBuffer());
  const font = addBrandFont(c.req.param("id"), data, { fileName: q.data.name, family: q.data.family, role: q.data.role, weight: q.data.weight, style: q.data.style });
  return c.json({ font, series: listSeries() });
});

app.get("/api/series/:id/fonts/:file", (c) => {
  const { data, type } = readBrandFont(c.req.param("id"), c.req.param("file"));
  return c.body(new Uint8Array(data), 200, { "Content-Type": type, "Cache-Control": "no-cache" });
});

app.delete("/api/series/:id/fonts/:file", (c) => {
  removeBrandFont(c.req.param("id"), c.req.param("file"));
  return c.json({ series: listSeries() });
});

app.put("/api/series/:id/lyric-style", async (c) => {
  const { lyricStyle } = z.object({ lyricStyle: LyricStyleSchema }).parse(await c.req.json());
  saveLyricStyle(c.req.param("id"), lyricStyle);
  return c.json({ series: listSeries() });
});

// The series' fixed cast and its approved images.
app.put("/api/series/:id/cast/:castId", async (c) => {
  const member = CastMemberSchema.parse({ ...(await c.req.json()), id: c.req.param("castId") });
  upsertCastMember(c.req.param("id"), member);
  return c.json({ series: listSeries() });
});

// "Sumar al elenco como corresponsal": the correspondent the writer invented joins the cast as the series' own.
app.post("/api/series/:id/correspondent", async (c) => {
  const member = CastMemberSchema.parse(await c.req.json());
  addCorrespondent(c.req.param("id"), member);
  return c.json({ series: listSeries() });
});

// "Elementos de la serie": add one to the bible, remove one, or record the piece just approved as the previous.
app.put("/api/series/:id/hook-elements", async (c) => {
  const body = z
    .object({
      add: HookElementSchema.optional(),
      remove: z.string().max(80).optional(),
      previous: z.array(z.string().max(400)).max(3).optional(),
    })
    .parse(await c.req.json());
  const saved = saveHookLibrary(c.req.param("id"), body);
  return c.json({ series: listSeries(), hookLibrary: saved.hookLibrary, hookPrevious: saved.hookPrevious });
});

app.put("/api/series/:id/cast/:castId/image", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const file = setCastImage(c.req.param("id"), c.req.param("castId"), data, c.req.header("content-type") ?? "");
  return c.json({ file, series: listSeries() });
});

// "Subir muchas pantallas": one screenshot of the batch per request (the browser sends them one after the other), saved
// as a pending real screen with its image.
app.put("/api/series/:id/screens", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  const q = z
    .object({ file: z.string().trim().min(1, "Falta el nombre del archivo.").max(200), name: z.string().max(60).default(""), device: z.enum(SCREEN_DEVICES).optional() })
    .parse({ file: c.req.query("file"), name: c.req.query("name") ?? "", device: c.req.query("device") || undefined });
  const member = addScreen(c.req.param("id"), data, { fileName: q.file, name: q.name, device: q.device });
  return c.json({ member, series: listSeries() });
});

// "Confirmar" in "Revisá las pantallas": names, what each shows, device, order, and the ones taken out.
app.post("/api/series/:id/screens/confirm", async (c) => {
  const body = z
    .object({
      screens: z
        .array(
          z.object({
            id: z.string().regex(/^[a-z0-9-]{1,40}$/),
            name: z.string().trim().min(1, "Falta el nombre de una pantalla.").max(60),
            ref: z.string().regex(/^[A-Za-z0-9_]{1,30}$/, "La @referencia va sin espacios ni acentos."),
            identity: z.string().trim().max(600),
            device: z.enum(SCREEN_DEVICES).optional(),
          }),
        )
        .max(200),
      removed: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(200).default([]),
    })
    .parse(await c.req.json());
  const cast = confirmScreens(c.req.param("id"), body.screens, body.removed);
  return c.json({ cast, series: listSeries() });
});

// Extra reference images of a cast member: a crop of its sheet (the face) or a loose view, each its own @ reference.
app.post("/api/series/:id/cast/:castId/refs", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const member = addCastRef(c.req.param("id"), c.req.param("castId"), data, c.req.header("content-type") ?? "", c.req.query("label") ?? "", referenceLimit());
  return c.json({ member, series: listSeries() });
});

app.delete("/api/series/:id/cast/:castId/refs/:ref", (c) => {
  const member = removeCastRef(c.req.param("id"), c.req.param("castId"), c.req.param("ref"));
  return c.json({ member, series: listSeries() });
});

// The parts of a character's puppet (motion graphics): upload one (index = its place; one past the end adds), remove one.
app.put("/api/series/:id/cast/:castId/puppet/:index", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const role = z.enum(PUPPET_ROLES).parse(c.req.query("role") ?? "extra");
  const name = (c.req.query("name") ?? "").slice(0, 80);
  const member = setPuppetLayer(
    c.req.param("id"),
    c.req.param("castId"),
    Number(c.req.param("index")),
    data,
    c.req.header("content-type") ?? "",
    role,
    name,
  );
  return c.json({ member, series: listSeries() });
});

// Replaces the whole puppet at once (the front figure, split into head and body).
app.put("/api/series/:id/cast/:castId/puppet", async (c) => {
  const body = z
    .object({
      layers: z
        .array(
          z.object({
            role: z.enum(PUPPET_ROLES),
            name: z.string().max(80).default(""),
            png: z.string().max(12_000_000),
          }),
        )
        .min(1)
        .max(PUPPET_MAX_LAYERS),
    })
    .parse(await c.req.json());
  const parts = body.layers.map((layer) => {
    const raw = layer.png.replace(/^data:image\/\w+;base64,/, "").trim();
    return { data: Buffer.from(raw, "base64"), role: layer.role, name: layer.name };
  });
  const member = replacePuppetLayers(c.req.param("id"), c.req.param("castId"), parts);
  return c.json({ member, series: listSeries() });
});

// "Armar a mano": the place, part and turning point of each existing layer.
app.patch("/api/series/:id/cast/:castId/puppet", async (c) => {
  const { layers } = z
    .object({
      layers: z
        .array(
          z.object({
            file: z.string().max(120),
            role: z.enum(PUPPET_ROLES),
            pivot: z.tuple([z.number().min(-2).max(3), z.number().min(-2).max(3)]).nullable(),
            place: PuppetPlaceSchema.nullable(),
          }),
        )
        .max(PUPPET_MAX_LAYERS),
    })
    .parse(await c.req.json());
  const member = arrangePuppet(c.req.param("id"), c.req.param("castId"), layers);
  return c.json({ member, series: listSeries() });
});

app.delete("/api/series/:id/cast/:castId/puppet/:index", (c) => {
  const member = removePuppetLayer(c.req.param("id"), c.req.param("castId"), Number(c.req.param("index")));
  return c.json({ member, series: listSeries() });
});

// The rigged humanoid (GLB with clips). Mesh2Motion or a Mixamo FBX converted to GLB. Playback is local.
app.put("/api/series/:id/cast/:castId/rig", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const member = setRigFile(c.req.param("id"), c.req.param("castId"), data);
  return c.json({ member, series: listSeries() });
});

// "Videos de la app funcionando": a real screen's recording. The body streams to a temporary file and stops past the
// cap; the series code reads its type from the bytes. What the browser measured (length, size) comes in the query.
app.put("/api/series/:id/cast/:castId/video", async (c) => {
  const info = z
    .object({
      seconds: z.coerce.number().min(0.1, "El video dura menos de una décima de segundo.").max(3600, "El video dura más de una hora."),
      width: z.coerce.number().int().min(1).max(10000),
      height: z.coerce.number().int().min(1).max(10000),
      name: z.string().max(200).default(""),
    })
    .parse({ seconds: c.req.query("seconds"), width: c.req.query("width"), height: c.req.query("height"), name: c.req.query("name") ?? "" });
  const declared = Number(c.req.header("content-length") ?? 0);
  if (declared > SCREEN_VIDEO_MAX_BYTES) return c.json({ error: `El video pesa más de ${SCREEN_VIDEO_MAX_BYTES / 1024 / 1024} MB: acortalo o bajale la calidad.` }, 413);
  const body = c.req.raw.body;
  if (!body) return c.json({ error: "El archivo está vacío." }, 400);
  const temp = screenVideoTemp(c.req.param("id"));
  const out = createWriteStream(temp);
  let size = 0;
  try {
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > SCREEN_VIDEO_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new SeriesError(`El video pesa más de ${SCREEN_VIDEO_MAX_BYTES / 1024 / 1024} MB: acortalo o bajale la calidad.`);
      }
      if (!out.write(value)) await new Promise((done) => out.once("drain", done));
    }
    await new Promise<void>((done, failed) => out.end((e?: Error | null) => (e ? failed(e) : done())));
  } catch (e) {
    out.destroy();
    removeFile(temp, { force: true });
    throw e;
  }
  const member = setScreenVideo(c.req.param("id"), c.req.param("castId"), temp, info);
  return c.json({ member, series: listSeries() });
});

app.put("/api/series/:id/cast/:castId/video/poster", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const member = setScreenVideoPoster(c.req.param("id"), c.req.param("castId"), data);
  return c.json({ member, series: listSeries() });
});

app.delete("/api/series/:id/cast/:castId/video", (c) => {
  const member = removeScreenVideo(c.req.param("id"), c.req.param("castId"));
  return c.json({ member, series: listSeries() });
});

// "Mascota en código": the series' mascot as code (shared/mascot.ts), kept in its library; the browser tests it in its
// sandbox before saving. GET answers { mascot: null } when the series has none.
app.get("/api/series/:id/mascot", (c) => {
  const got = readMascot(c.req.param("id"));
  return c.json({ mascot: got ? { ...got.meta, source: got.source } : null });
});

app.put("/api/series/:id/mascot", async (c) => {
  const parsed = z
    .object({ source: z.string().min(1, "Falta el código.").max(CODE_MAX_CHARS + 1000), name: z.string().trim().min(1, "Falta el nombre de la mascota.").max(60), description: z.string().trim().max(600).default("") })
    .safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: checkErrorText(parsed.error, "Faltan datos de la mascota") }, 400);
  const mascot = setMascot(c.req.param("id"), parsed.data);
  return c.json({ mascot, series: listSeries() });
});

app.delete("/api/series/:id/mascot", (c) => {
  removeMascot(c.req.param("id"));
  return c.json({ series: listSeries() });
});

app.get("/api/series/:id/files/:name", (c) => {
  // A recording plays and seeks by byte ranges (the preview and the render page jump to exact frames).
  const video = libraryVideo(c.req.param("id"), c.req.param("name"));
  if (video) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "");
    const head = { "Content-Type": video.type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    if (!range || (!range[1] && !range[2])) {
      const stream = Readable.toWeb(createReadStream(video.path)) as ReadableStream;
      return c.body(stream, 200, { ...head, "Content-Length": String(video.size) });
    }
    let start = range[1] ? Number(range[1]) : Math.max(0, video.size - Number(range[2]));
    let end = range[1] && range[2] ? Math.min(Number(range[2]), video.size - 1) : video.size - 1;
    if (start >= video.size || start > end) return c.body(null, 416, { "Content-Range": `bytes */${video.size}` });
    start = Math.max(0, start);
    end = Math.max(start, end);
    const stream = Readable.toWeb(createReadStream(video.path, { start, end })) as ReadableStream;
    return c.body(stream, 206, { ...head, "Content-Range": `bytes ${start}-${end}/${video.size}`, "Content-Length": String(end - start + 1) });
  }
  const { data, type } = readLibraryFile(c.req.param("id"), c.req.param("name"));
  return c.body(new Uint8Array(data), 200, { "Content-Type": type, "Cache-Control": "no-cache" });
});

// Projects: one folder per piece on this computer (see projects.ts).
app.get("/api/projects", async (c) => c.json({ projects: await listProjects() }));

// The writers' room: plants, unpaid loops and canon from the other saved pieces of a series.
app.get("/api/room", async (c) => {
  const series = z.string().min(1).max(80).parse(c.req.query("series"));
  const except = z.string().max(80).parse(c.req.query("except") ?? "");
  return c.json({ cards: await listRoom(series, except) });
});

app.post("/api/projects", async (c) => {
  const { series, slug } = z.object({ series: z.string(), slug: z.string().max(40).optional() }).parse(await c.req.json());
  const project = await createProject(series, slug);
  return c.json({ id: project.id });
});

app.get("/api/projects/:id", async (c) => {
  const p = await getProject(c.req.param("id"));
  return c.json({
    id: p.id,
    state: p.state,
    media: p.media,
    video: p.video ?? null,
    music: p.music ?? null,
    updatedAt: p.updatedAt,
  });
});

app.put("/api/projects/:id", async (c) => {
  const { state, markdown } = z
    .object({ state: z.record(z.string(), z.unknown()), markdown: z.string().optional() })
    .parse(await c.req.json());
  return c.json({ updatedAt: await saveState(c.req.param("id"), state, markdown) });
});

app.delete("/api/projects/:id", async (c) => {
  await deleteProject(c.req.param("id"));
  return c.json({ ok: true });
});

const Kind = z.enum(["image", "clip", "voice", "sfx"]);

app.put("/api/projects/:id/media/:index/:kind", async (c) => {
  const index = Number(c.req.param("index"));
  const kind = Kind.parse(c.req.param("kind"));
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const file = await saveMedia(c.req.param("id"), index, kind, data, c.req.header("content-type") ?? "", {
    name: c.req.query("name") ?? "",
    duration: Number(c.req.query("duration")) || 0,
  });
  return c.json({ file });
});

app.delete("/api/projects/:id/media/:index/:kind", async (c) => {
  await removeMedia(c.req.param("id"), Number(c.req.param("index")), Kind.parse(c.req.param("kind")));
  return c.json({ ok: true });
});

// "Imagen fija": the exports the browser drew (fija-NN-<format>.png|jpg) go into the project folder; a new export
// first removes the last one's files that it does not write again.
app.put("/api/projects/:id/still/:name", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  return c.json({ file: await saveStillExport(c.req.param("id"), c.req.param("name"), data) });
});

app.post("/api/projects/:id/still/prune", async (c) => {
  const { keep } = z.object({ keep: z.array(z.string().max(40)).max(200) }).parse(await c.req.json());
  return c.json({ removed: await pruneStillExports(c.req.param("id"), keep) });
});

// "Imagen fija" with a key: the studio's prompt for Opus as it is; the reply comes back in the strict paste format
// and the studio reads it with the same parser as a pasted one. Without a key: demo (the studio shows the sample).
app.post("/api/still/ask", async (c) => {
  const { prompt } = z.object({ prompt: z.string().trim().min(200, "Falta el prompt.").max(60000) }).parse(await c.req.json());
  if (demo()) return c.json({ demo: true as const });
  return c.json({ ...(await writeStillText(prompt)), demo: false as const });
});

// The app's pencil sketch of a shot, drawn by the browser, for pieza.md (boceto-app-NN.png).
app.put("/api/projects/:id/sketches/:index", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  const file = await saveAppSketch(c.req.param("id"), Number(c.req.param("index")), data);
  return c.json({ file });
});

app.delete("/api/projects/:id/sketches", async (c) => {
  const count = z.coerce.number().int().min(0).max(99).parse(c.req.query("keep") ?? "0");
  return c.json({ removed: await pruneAppSketches(c.req.param("id"), count) });
});

app.delete("/api/projects/:id/media", async (c) => {
  await clearMedia(c.req.param("id"));
  return c.json({ ok: true });
});

app.put("/api/projects/:id/music", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  const music = await saveMusic(c.req.param("id"), data, c.req.header("content-type") ?? "", {
    name: c.req.query("name") ?? "",
    duration: Number(c.req.query("duration")) || 0,
  });
  return c.json({ music });
});

app.delete("/api/projects/:id/music", async (c) => {
  await removeMusic(c.req.param("id"));
  return c.json({ ok: true });
});

// A generated voice for one line. The browser stores it in the project like a recorded one.
app.post("/api/voice", async (c) => {
  const { text, voice, language, emotion } = z
    .object({
      text: z.string().trim().min(1).max(1500),
      voice: z.string().max(40).default(""),
      language: z.enum(["es", "en"]),
      // A long direction is cut, never a reason to lose the voice.
      emotion: z.string().default("").transform((e) => e.slice(0, 120)),
    })
    .parse(await c.req.json());
  const audio = await speak(text, voice, language, emotion);
  return c.body(new Uint8Array(audio), 200, { "Content-Type": "audio/mpeg" });
});

// A motion-graphics explainer script. target: seconds, or null to let the writer choose.
app.post("/api/motion", async (c) => {
  const body = await c.req.json();
  const { brief, target, layers } = z
    .object({ brief: BriefSchema, target: z.number().int().min(2).max(120).nullable(), layers: z.number().int().min(0).max(12).default(0) })
    .parse(body);
  const { handoff } = z.object({ handoff: HandoffField }).parse(body);
  return c.json(await viaWriter(handoff, () => motionTask(brief, target, layers), () => ({ script: demoMotion(brief, target) }), (script) => ({ script })));
});

// "Nota del director" for an explainer: the whole script back with only what the note asks changed (mergeNote keeps
// the rest). Sample mode changes nothing and says so.
app.post("/api/motion/revise", async (c) => {
  const { brief, script, note, layers, handoff } = z
    .object({
      brief: BriefSchema,
      script: MotionScriptInput,
      note: z.string().trim().min(1, "Escribí la nota antes de aplicarla.").max(4000),
      layers: z.number().int().min(0).max(12).default(0),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  return c.json(await viaWriter(handoff, () => reviseMotionTask(brief, script as unknown as MotionScript, note, layers), () => ({}), (merge) => merge));
});

// "Escena de código" with a key: the prompt the studio builds for Opus (shared/codePrompt.ts) goes to the writer, which
// answers the code. Sample mode writes nothing and says so (the person pastes Opus's code by hand).
app.post("/api/motion/code", async (c) => {
  const { prompt } = z.object({ prompt: z.string().trim().min(200, "Falta el prompt de la escena.").max(60000) }).parse(await c.req.json());
  if (demo()) return c.json({ demo: true as const });
  return c.json({ ...(await writeSceneCode(prompt)), demo: false as const });
});

// "Mascota en código" with a key: the editor's prompt for Opus goes to the writer. Sample mode writes nothing.
app.post("/api/mascot/code", async (c) => {
  const { prompt } = z.object({ prompt: z.string().trim().min(200, "Falta el prompt de la mascota.").max(120000) }).parse(await c.req.json());
  if (demo()) return c.json({ demo: true as const });
  return c.json({ ...(await writeMascotCode(prompt)), demo: false as const });
});

// An explainer's own track (the file as uploaded): Demucs separates its drums on this computer and the kicks are
// measured on that stem, the same clock as the Reloj. Never the track itself: without Demucs this refuses and the
// person uploads the stem. A track split before comes from the cache.
app.put("/api/motion/kicks", async (c) => {
  const master = new Uint8Array(await c.req.arrayBuffer());
  if (master.length < 44) throw new ClockError("Falta el tema.");
  const { drums, cached } = await separate(master);
  const grid = fitKicks(decodeWav(drums), 30);
  return c.json({
    kicks: { kicks: grid.kicks, downbeats: grid.downbeats, bpm: grid.bpm, medianErrorMs: grid.medianErrorMs, usable: grid.usable },
    cached,
  });
});

// A reference sheet (character girl/boy, or place) for the series' cast. People are adults only.
app.post("/api/sheet", async (c) => {
  const { series, template, details, age, handoff } = z
    .object({
      series: z.string(),
      template: z.enum(SHEET_TEMPLATES),
      details: z.record(z.string(), z.string().max(400)),
      age: z.number().int().max(90).default(25),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  if (template !== "place" && age < 18) throw new SeriesError("Los personajes son siempre adultos (18 o más).");
  const sample = () => {
    const name = details.nombre?.trim() || (template === "place" ? "Lugar" : template === "puppet" ? "Personaje 3D" : template === "girl" ? "Ella" : "Él");
    const who =
      template === "place"
        ? `a small place: ${details["qué es"] || "a corner store"}`
        : template === "puppet"
          ? `a stylized 3D-look character: ${details["qué es"] || "a friendly talking yerba mate package"}, soft rounded shapes, matte materials`
          : `an invented ${template === "girl" ? "woman" : "man"}, ${age} years old`;
    return {
      name,
      identity: who,
      sheetPrompt: `${template === "puppet" ? "Stylized 3D-look" : "Photorealistic"} reference sheet of ${who}, 16:9, plain ${template === "puppet" ? "flat mid-grey" : "light-grey"} background, no text.`,
      views:
        template === "puppet"
          ? [{ title: "Para el títere", prompt: `Full body front of ${who}, arms a little away from the body, mouth closed, plain flat mid-grey background, even light, no shadow.` }]
          : [{ title: "Frente", prompt: `Full body front of ${who}, plain light-grey background.` }],
      filled: [],
      note:
        template === "puppet"
          ? "Hoja de muestra: sin clave de IA. Hacé «Para el títere» en Grok, después Segmentos → cabeza, cuerpo, brazos, boca y ojos → Descargar todo, y subí las capas en la tarjeta (Títere 3D). Si querés, sumá de la hoja las bocas A, O y E, las caras y el cuerpo de 3/4 y de perfil como Partes sueltas."
          : "Hoja de muestra: sin clave de IA.",
    };
  };
  return c.json(await viaWriter(handoff, () => referenceSheetTask(series, template, details, age), sample, (r) => r));
});

// E-commerce: the prompt for the episode's product, clean, to cut out in the tool.
app.post("/api/product-shot", async (c) => {
  const { brief, handoff } = z.object({ brief: BriefSchema, handoff: HandoffField }).parse(await c.req.json());
  const sample = () => {
    const name = brief.product.split(/[,.:]/)[0].trim() || "Producto";
    return {
      name,
      identity: `${name.toLowerCase()}, clean and new`,
      prompt: `${name}, the product alone, whole and centred, front three-quarter view, on a plain light-grey seamless background, soft even studio light, sharp edges, nothing else in frame, no text, no logo`,
      note: "Prompt de muestra: sin clave de IA.",
    };
  };
  return c.json(await viaWriter(handoff, () => productShotTask(brief), sample, (r) => r));
});

// One object changed in a shot's image with the tool's segments. Watermarks are never a target.
const WATERMARK = /marca de agua|watermark|logo de grok|firma de la ia|metadat/i;
app.post("/api/shot/segment", async (c) => {
  const { brief, shot, note, handoff } = z
    .object({ brief: BriefSchema, shot: z.preprocess((s) => (s && typeof s === "object" ? { timeline: [], screenAt: "", ...s } : s), ShotWireSchema).transform((shot) => normalizeShot(shot, ANY_LENGTH)), note: z.string().trim().min(1).max(500), handoff: HandoffField })
    .parse(await c.req.json());
  if (WATERMARK.test(note)) {
    throw new WriterError("Eso no: los segmentos no se usan para tapar ni borrar la marca de agua o la identificación de la IA.");
  }
  const sample = () => ({ select: `Lo que dice la nota: ${note}`, prompt: `Change only the selected area: ${note}. Keep everything else exactly as it is.`, note: "Ejemplo: sin clave de IA." });
  return c.json(await viaWriter(handoff, () => segmentEditTask(brief, shot, note), sample, (r) => r));
});

// The writer looks at an uploaded image (or a frame of a clip) against its shot. JPEGs come as base64.
const Jpeg = z.string().max(3_000_000);
app.post("/api/review", async (c) => {
  const { brief, shot, setups, picture, refs, handoff } = z
    .object({
      brief: BriefSchema,
      shot: z.object({ title: z.string(), action: z.string(), prompt: z.string(), what: z.enum(["image", "clip"]) }),
      setups: z.array(z.object({ name: z.string(), identity: z.string() })).max(14),
      picture: Jpeg,
      refs: z.array(z.object({ label: z.string().max(200), jpeg: Jpeg })).max(3),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  const sample = () => ({
    checks: [{ item: "Modo de muestra", pass: true, note: "Sin clave de IA, la revisión es un ejemplo: no miró la imagen. Con «Con claude.ai» la hacés en claude.ai." }],
    fixPrompt: "",
  });
  return c.json(await viaWriter(handoff, () => reviewPictureTask(brief, shot, setups, picture, refs), sample, (r) => r));
});

// "Analizar un anuncio que funciona": the vision model tears a reference ad down into its structure. The picture is
// used for this request only (never saved, never sent to an image generator); the answer is the written teardown.
app.post("/api/reference/teardown", async (c) => {
  const { series, picture, note, handoff } = z
    .object({
      series: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable().default(null),
      picture: Jpeg.min(100, "Falta la imagen del anuncio."),
      note: z.string().max(400).default(""),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  const sample = () => ({
    reference: null,
    note: "Para desarmar un anuncio hace falta una IA que mire imágenes: cargá una clave en Modelos, o copiá el pedido y pegalo en claude.ai con la imagen. Sin eso, la app no inventa un análisis.",
  });
  return c.json(
    await viaWriter(handoff, () => teardownTask(series && getSeries(series) ? series : null, picture, note), sample, (raw) => ({
      reference: normalizeReference(raw, new Date().toISOString().slice(0, 10), note),
      note: "",
    })),
  );
});

// "Que la IA las nombre": the vision model names one real screenshot (name, what it shows, device). One per request.
app.post("/api/screens/name", async (c) => {
  const { series, picture, file } = z
    .object({
      series: z.string().regex(/^[a-z0-9-]{1,40}$/).nullable().default(null),
      picture: Jpeg.min(100, "Falta la captura."),
      file: z.string().max(200).default(""),
    })
    .parse(await c.req.json());
  if (demo()) {
    return c.json({
      screen: null,
      note: "Para que la IA nombre las pantallas hace falta una clave en Modelos. Sin clave: «Copiar prompt para nombrarlas en claude.ai» y pegá la respuesta acá.",
      demo: true as const,
    });
  }
  const raw = await nameScreen(series && getSeries(series) ? series : null, picture, file);
  const device = readDevice(raw.device);
  return c.json({ screen: { name: raw.name.trim().slice(0, 60), shows: raw.shows.trim().slice(0, 600), ...(device && { device }) }, note: "", demo: false as const });
});

// ── Modelos: keys and models, set from the app. Only from this computer: the request must come from the loopback
// address, name localhost as its host and, from a page, be sent by a localhost page (so no website or device on
// the network can read or change them).
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
// Only the app open on this computer: a loopback address, a localhost Host and Origin, and a JSON body.
// `body` is the one content type a non-GET request may carry (a JSON body by default; a .zip for the project import).
const onlyHere = (refusal: string, body = "application/json") => async (c: Context, next: () => Promise<void>) => {
  const address = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ?? "";
  const origin = c.req.header("origin");
  const typed = (c.req.header("content-type") ?? "").includes(body);
  if (!LOOPBACK.test(address) || !LOCAL_HOST.test(c.req.header("host") ?? "") || (origin && !LOCAL_ORIGIN.test(origin)) || (c.req.method !== "GET" && !typed)) {
    return c.json({ error: refusal }, 403);
  }
  await next();
};
const localOnly = onlyHere("Las claves y los modelos se cambian solo desde la app en esta compu.");
app.use("/api/settings", localOnly);
app.use("/api/settings/*", localOnly);

// "Traer la marca desde su web": the server opens a public page for the person, so only from the app on this computer
// (another machine on the network could otherwise make it fetch for them).
app.use("/api/video", onlyHere("Los clips por API se generan solo desde la app en esta compu."));
app.use("/api/video/*", onlyHere("Los clips por API se generan solo desde la app en esta compu."));
app.use("/api/brand/*", onlyHere("La marca se trae de la web solo desde la app en esta compu."));

// Demucs on this computer (Modelos → Demucs), only from the app here: looked up again now ("Volver a buscar" after
// installing it), and "Probar Demucs" runs it on four made-up seconds.
app.use("/api/tools/*", onlyHere("Demucs se revisa solo desde la app en esta compu."));
// "Charlar con Claude" spends with the Claude key, so only from this computer.
app.use("/api/chat", onlyHere("El chat con Claude se usa solo desde la app en esta compu."));
app.use("/api/chat/*", onlyHere("El chat con Claude se usa solo desde la app en esta compu."));
// "Conexiones (MCP)": the person's own accounts (Dropi), so only from this computer.
app.use("/api/conexiones", onlyHere("Las conexiones se manejan solo desde la app en esta compu."));
app.use("/api/conexiones/*", onlyHere("Las conexiones se manejan solo desde la app en esta compu."));
// "Banco de pruebas": marking a line writes the tool's profile (server/tools/*.md), so only from this computer.
app.use("/api/pruebas", onlyHere("Las pruebas de las herramientas se anotan solo desde la app en esta compu."));
app.use("/api/pruebas/*", onlyHere("Las pruebas de las herramientas se anotan solo desde la app en esta compu."));
app.get("/api/tools/demucs", (c) => c.json({ demucs: demucsStatus(true), ffmpeg: ffmpegAvailable() }));
app.post("/api/tools/demucs/test", async (c) => c.json(await tryDemucs()));
// Where Demucs is, saved in .env (null: look on the PATH again).
app.put("/api/tools/demucs", async (c) => {
  const { bin } = z.object({ bin: z.string().trim().max(400).nullable() }).parse(await c.req.json());
  await setEnv({ DEMUCS_BIN: bin ? checkDemucsBin(bin) : null });
  return c.json({ demucs: demucsStatus(true), ffmpeg: ffmpegAvailable() });
});
// "Episodios estudiados" (PLAYBOOK.md §2.6): it writes the research file and its snapshot, so only from the app on this
// computer. A draft needs the writer; the append needs the person's ok and never touches server/playbook.md.
app.use("/api/episodes", onlyHere("El registro de episodios se cambia solo desde la app en esta compu."));
app.use("/api/episodes/*", onlyHere("El registro de episodios se cambia solo desde la app en esta compu."));
app.get("/api/episodes", (c) => c.json({ ...episodesView(), demo: demo() }));
app.post("/api/episodes/draft", async (c) => {
  const { summary, handoff } = z.object({ summary: z.string().trim().min(1).max(SUMMARY_MAX), handoff: HandoffField }).parse(await c.req.json());
  if (!handoff && demo()) {
    return c.json({ error: "Para pasar un resumen a la plantilla hace falta una IA conectada: cargá una clave en Modelos, o usá «Con claude.ai»: copiás el prompt y pegás la respuesta. Mientras, podés escribir la ficha a mano." }, 400);
  }
  return c.json(await viaWriter(handoff, () => draftEpisodeTask(summary), () => ({}), (r) => r));
});
app.post("/api/episodes", async (c) => {
  const { entry } = z.object({ entry: z.string().min(1).max(ENTRY_MAX), ok: z.literal(true) }).parse(await c.req.json());
  return c.json(addEpisode(entry));
});

// "Exportar .zip" / "Importar .zip" (projectZip.ts): a whole project folder as one file. Only from the app on this
// computer: the export hands out every file of a piece, and the import writes a new folder.
app.use("/api/projects/:id/export", onlyHere("Los proyectos se exportan solo desde la app en esta compu."));
app.get("/api/projects/:id/export", async (c) => {
  const id = c.req.param("id");
  const chunks = exportProjectZip(id);
  // The first chunk is read here, so a missing project answers with its error instead of a broken download.
  const first = await chunks.next();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      if (!first.done) controller.enqueue(new Uint8Array(first.value));
    },
    async pull(controller) {
      try {
        const next = await chunks.next();
        if (next.done) controller.close();
        else controller.enqueue(new Uint8Array(next.value));
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await chunks.return(undefined);
    },
  });
  return c.body(stream, 200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="${id}.zip"`,
    "Cache-Control": "no-store",
  });
});
app.use("/api/projects/import", onlyHere("Los proyectos se importan solo desde la app en esta compu.", "application/zip"));
app.post("/api/projects/import", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > MAX_ZIP_TOTAL) return c.json({ error: "Ese .zip es demasiado grande para importarlo." }, 400);
  const data = new Uint8Array(await c.req.arrayBuffer());
  if (!data.length) return c.json({ error: "El archivo está vacío." }, 400);
  if (data.length > MAX_ZIP_TOTAL) return c.json({ error: "Ese .zip es demasiado grande para importarlo." }, 400);
  return c.json(await importProjectZip(data));
});

const HEX = /^#[0-9a-f]{6}$/i;
app.post("/api/brand/from-web", async (c) => {
  const { url, series, type } = z
    .object({
      url: z.string().trim().min(4).max(500),
      series: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
      // The series type as the form has it now: which cast pictures to bring (products or screens).
      type: z.enum(SERIES_TYPES).optional(),
      own: z.literal(true, { message: "Confirmá que es la web de la marca." }),
    })
    .parse(await c.req.json());
  const facts = await readBrandSite(/^https?:\/\//i.test(url) ? url : `https://${url}`);
  const guess = guessBrand(facts);
  const firstLine = (s: string) => s.split(/(?<=[.!?])\s/)[0]?.slice(0, 120) ?? "";
  const raw: BrandSuggestion = demo()
    ? {
        name: facts.siteName || facts.title.split(/\s[|–—-]\s/)[0].trim(),
        tagline: firstLine(facts.description),
        ...guess,
        fontNote: facts.googleFonts.length ? "" : `La web usa ${facts.fonts[0]?.family ?? "fuentes del sistema"}, que no está en Google Fonts: quedan las de siempre.`,
        logo: facts.logos.length ? 0 : -1,
        claims: facts.text.split("\n").filter((l) => l.length > 25 && l.length < 160).slice(0, 5),
        note: "Propuesta de muestra: sin clave de IA, salió de contar colores y leer los títulos.",
      }
    : await brandFromSite(facts, series && getSeries(series) ? series : null);
  const suggestion: BrandSuggestion = {
    ...raw,
    name: raw.name.trim().slice(0, 60),
    tagline: raw.tagline.trim().slice(0, 200),
    bg: HEX.test(raw.bg) ? raw.bg.toLowerCase() : guess.bg,
    text: HEX.test(raw.text) ? raw.text.toLowerCase() : guess.text,
    accent: HEX.test(raw.accent) ? raw.accent.toLowerCase() : guess.accent,
    displayFont: raw.displayFont.trim().slice(0, 60) || guess.displayFont,
    uiFont: raw.uiFont.trim().slice(0, 60) || guess.uiFont,
    claims: raw.claims.map((x) => x.trim().slice(0, 300)).filter(Boolean).slice(0, 8),
  };
  // The chosen logo, or the next candidate that loads.
  const order = [suggestion.logo, ...facts.logos.map((_, i) => i)].filter((i, k, all) => i >= 0 && i < facts.logos.length && all.indexOf(i) === k);
  let logo = "";
  const pictures = bringPictures(facts.pictures, webPictureKinds(type));
  for (const i of order) {
    logo = await fetchLogo(facts.logos[i].url).catch(() => "");
    if (logo) break;
  }
  const cast: WebCastPick[] = (await pictures).map(({ kind, name, url, source, image, width, height }) => ({ kind, name, url, source, image, width, height }));
  const result: BrandFromWeb = {
    url: facts.url,
    title: facts.title,
    colors: facts.colors.map((x) => x.hex).slice(0, 12),
    fonts: [...new Set([...facts.googleFonts, ...facts.fonts.map((f) => f.family)])].slice(0, 8),
    suggestion,
    logo,
    cast,
    demo: demo(),
  };
  return c.json(result);
});

const ProviderParam = z.string().refine((p) => (providerIds() as string[]).includes(p), "Ese proveedor no existe.");
const ModelName = z.string().trim().regex(/^[\w.\-/:@+]{1,120}$/, "Ese nombre de modelo no es válido.");
const asProvider = (p: string) => p as ProviderId;

function settingsView(): SettingsView {
  const w = writerChoice();
  const visionSet = Boolean(process.env.VISION_PROVIDER);
  const v = visionSet ? visionChoice() : null;
  return {
    writer: w,
    vision: v && (v.provider !== w?.provider || v.model !== w?.model) ? v : null,
    effort: claudeEffort(),
    providers: providerIds().map((id) => ({
      id,
      label: labelOf(id),
      ready: ready(id),
      keyEnd: mask(keyOf(id)) || (id === "claude" && ready(id) ? "(sesión de Anthropic)" : ""),
      model: modelOf(id),
      hint: id === "custom" ? "Configurado en .env (KIMI_BASE_URL)" : PROVIDERS[id].keyHint,
      editable: id !== "custom",
    })),
    keys: OTHER_KEYS.map((k) => ({ name: k.name, label: k.label, use: k.use, hint: k.hint, set: Boolean(process.env[k.name]), keyEnd: mask(process.env[k.name]) })),
  };
}

app.get("/api/settings", (c) => c.json(settingsView()));

app.put("/api/settings/key", async (c) => {
  const { name, key } = z
    .object({ name: z.string().max(40), key: z.string().trim().max(400).nullable() })
    .parse(await c.req.json());
  const other = OTHER_KEYS.find((k) => k.name === name);
  if (other) await setEnv({ [other.name]: key || null });
  else {
    const id = asProvider(ProviderParam.parse(name));
    if (id === "custom") throw new SettingsError("Ese proveedor se configura en .env.");
    if (key) await setEnv({ [PROVIDERS[id].keyVar]: key });
    else await setEnv(Object.fromEntries(keyVarsOf(id).map((v) => [v, null])));
  }
  return c.json(settingsView());
});

app.put("/api/settings/writer", async (c) => {
  const { provider, model } = z.object({ provider: ProviderParam, model: ModelName }).parse(await c.req.json());
  const id = asProvider(provider);
  if (!ready(id)) throw new SettingsError(`Primero cargá la clave de ${labelOf(id)}.`);
  await setEnv({ LLM_PROVIDER: id, [id === "custom" ? "KIMI_MODEL" : PROVIDERS[id].modelVar]: model });
  return c.json(settingsView());
});

app.put("/api/settings/vision", async (c) => {
  const { provider, model } = z.object({ provider: ProviderParam.nullable(), model: ModelName.nullable() }).parse(await c.req.json());
  if (provider && !ready(asProvider(provider))) throw new SettingsError(`Primero cargá la clave de ${labelOf(asProvider(provider))}.`);
  await setEnv(provider && model ? { VISION_PROVIDER: provider, VISION_MODEL: model } : { VISION_PROVIDER: null, VISION_MODEL: null });
  return c.json(settingsView());
});

app.put("/api/settings/effort", async (c) => {
  const { effort } = z.object({ effort: z.enum(EFFORTS as [string, ...string[]]) }).parse(await c.req.json());
  await setEnv({ WRITER_EFFORT: effort });
  return c.json(settingsView());
});

// The provider's models, and for Claude the effort levels each accepts.
app.get("/api/settings/models", async (c) => {
  const id = asProvider(ProviderParam.parse(c.req.query("provider") ?? ""));
  if (!ready(id)) throw new SettingsError(`Primero cargá la clave de ${labelOf(id)}.`);
  return c.json({ models: await listModels(id) });
});

app.get("/api/settings/efforts", (c) => c.json({ efforts: claudeEfforts(ModelName.parse(c.req.query("model") ?? "")) }));

// A tiny real request with the chosen provider and model; with vision, a red picture to name.
app.post("/api/settings/test", async (c) => {
  const { provider, model, vision } = z.object({ provider: ProviderParam, model: ModelName, vision: z.boolean().default(false) }).parse(await c.req.json());
  const id = asProvider(provider);
  if (!ready(id)) throw new SettingsError(`Primero cargá la clave de ${labelOf(id)}.`);
  return c.json({ result: await testModel({ provider: id, label: labelOf(id), model }, vision) });
});

// Tokens of the last writer requests, newest first, and the average of each kind.
app.get("/api/settings/usage", async (c) => c.json(await usageView()));
// What image and video generations by API cost, by the price table (server/media/modelos-api.md).
app.get("/api/settings/spend", async (c) => c.json(await spendView()));
// "Charlar con Claude": the saved conversations, one reply streamed as NDJSON, and the skills (skills/<id>/).
app.get("/api/chat", async (c) => c.json({ chats: await listChats() }));
app.get("/api/chat/:id", async (c) => {
  const chat = await readChat(ChatIdSchema.parse(c.req.param("id")));
  return chat ? c.json(chat) : c.json({ error: "Esa conversación ya no está." }, 404);
});
app.delete("/api/chat/:id", async (c) => {
  const ok = await deleteChat(ChatIdSchema.parse(c.req.param("id")));
  return ok ? c.json({ chats: await listChats() }) : c.json({ error: "Esa conversación ya no está." }, 404);
});
app.post("/api/chat/send", async (c) => {
  const req = ChatRequestSchema.parse(await c.req.json());
  const signal = c.req.raw.signal;
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (line: object) => {
        try {
          controller.enqueue(enc.encode(JSON.stringify(line) + "\n"));
        } catch {
          /* the browser left: the reply is still saved */
        }
      };
      await chatTurn(req, write, signal);
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
});
// A tool that changes something waits for the person's yes in the chat.
app.post("/api/chat/confirm", async (c) => {
  const { id, ok } = z.object({ id: z.string().regex(/^[a-z0-9-]{8,64}$/), ok: z.boolean() }).parse(await c.req.json());
  return c.json({ found: confirmCall(id, ok) });
});

// "Conexiones (MCP)": sign in with the server's own page, then the Chat can consult it. Tokens never leave the server.
const ConnectionId = z.enum(["dropi"]);
app.get("/api/conexiones", async (c) => c.json({ connections: await listConnections() }));
app.post("/api/conexiones/:id/connect", async (c) => {
  const id = ConnectionId.parse(c.req.param("id"));
  const body = z.object({ permission: z.enum(["lectura", "cambios", "general"]).default("lectura"), allowChanges: z.boolean().default(false) }).parse(await c.req.json());
  // The browser comes back to the address it is on (the dev server or the built app), through the same /api.
  const origin = c.req.header("origin") ?? `http://${c.req.header("host") ?? "localhost:8787"}`;
  const url = await startConnect(id, { ...body, redirectUrl: `${origin}/api/conexiones/${id}/callback` });
  return c.json({ url, status: await connectionStatus(id) });
});
app.get("/api/conexiones/:id/callback", async (c) => {
  const id = ConnectionId.parse(c.req.param("id"));
  const q = c.req.query();
  const status = await finishConnect(id, { code: q.code, state: q.state, error: q.error, description: q.error_description });
  const ok = status.connected && !status.error;
  const text = ok ? `${status.name} quedó conectado. Ya podés cerrar esta pestaña y volver a la app.` : (status.error ?? "No se pudo conectar.");
  const safe = text.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] as string);
  return c.html(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Conexión</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5"><h1 style="font-size:1.25rem">${ok ? "Listo" : "No se conectó"}</h1><p>${safe}</p><p><a href="/">Volver a la app</a></p><script>try{window.opener&&window.opener.postMessage({conexion:${JSON.stringify(id)}},location.origin)}catch(e){}</script></body></html>`,
    ok ? 200 : 400,
  );
});
app.patch("/api/conexiones/:id", async (c) => {
  const id = ConnectionId.parse(c.req.param("id"));
  const { allowChanges } = z.object({ allowChanges: z.boolean() }).parse(await c.req.json());
  return c.json({ status: await setAllowChanges(id, allowChanges) });
});
app.post("/api/conexiones/:id/disconnect", async (c) => {
  const id = ConnectionId.parse(c.req.param("id"));
  const { revoked } = await disconnect(id);
  return c.json({ revoked, status: await connectionStatus(id) });
});
// «Traer de Dropi» in «De producto a campaña»: the product's data from the account, read only.
app.post("/api/conexiones/dropi/product", async (c) => {
  const { query } = z.object({ query: z.string().trim().min(2, "Escribí el nombre o el ID del producto.").max(200) }).parse(await c.req.json());
  return c.json(await dropiProductText(query));
});
app.get("/api/conexiones/:id/tools", async (c) => {
  const id = ConnectionId.parse(c.req.param("id"));
  const tools = await listMcpTools(id);
  return c.json({ tools: tools.map((t) => ({ name: t.name, description: (t.description ?? "").slice(0, 300), changes: changesThings(t) })) });
});

app.get("/api/skills", async (c) => c.json({ skills: await listSkills() }));
app.get("/api/skills/:id/zip", async (c) => {
  const zip = await zipSkill(c.req.param("id"));
  if (!zip) return c.json({ error: "Esa skill no existe." }, 404);
  return new Response(zip as BodyInit, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${c.req.param("id")}.zip"` } });
});
app.post("/api/skills/copy", async (c) => {
  const { skills, messages } = z.object({ skills: z.array(SkillIdSchema).max(4), messages: z.array(ChatMessageSchema).max(200) }).parse(await c.req.json());
  return c.json({ text: chatCopyText(await loadSkills(skills), messages) });
});

// "Banco de pruebas" (Modelos): each tool profile's tagged lines and tests, and what the person found when they tried.
app.get("/api/pruebas", async (c) => c.json(await benchView()));
app.post("/api/pruebas/:tool/line", async (c) => {
  const { line, verdict, note } = z
    .object({ line: z.number().int().min(0).max(5000), verdict: z.enum(["worked", "failed"]), note: z.string().max(300).default("") })
    .parse(await c.req.json());
  try {
    await markTrial(c.req.param("tool"), line, verdict, note);
  } catch (e) {
    if (e instanceof BenchError) return c.json({ error: e.message }, 400);
    throw e;
  }
  return c.json(await benchView());
});
// "Lo generé afuera": the person made a clip or an image by hand on a website (server/media/modelos-web.md) and notes
// it under its slot, so the spend log counts it. The price comes from the table, never from the browser.
app.post("/api/settings/spend/web", async (c) => {
  const { model, seconds, count, project, slot } = z
    .object({
      model: z.string().min(1).max(200),
      seconds: z.number().min(0).max(600).default(0),
      count: z.number().int().min(1).max(20).default(1),
      project: z.string().min(1).max(120),
      slot: z.string().min(1).max(80),
    })
    .parse(await c.req.json());
  const row = findWebModel(model);
  if (!row) return c.json({ error: "Ese modelo no está en la tabla (server/media/modelos-web.md)." }, 400);
  const entry = {
    provider: row.site,
    model: row.model,
    kind: row.kind,
    label: row.label,
    resolution: row.resolution,
    seconds: row.unit === "segundo" ? seconds : undefined,
    count,
    usd: webCost(row, seconds, count),
    where: "web" as const,
    project,
    slot,
  };
  await logSpend(entry);
  return c.json({ entries: await spendForProject(project) });
});
app.get("/api/settings/spend/web", async (c) => {
  const project = z.string().min(1).max(120).parse(c.req.query("project"));
  return c.json({ entries: await spendForProject(project) });
});
app.delete("/api/settings/spend/web", async (c) => {
  const { at, slot, project } = z.object({ at: z.string().min(1).max(40), slot: z.string().min(1).max(80), project: z.string().min(1).max(120) }).parse(await c.req.json());
  if (!(await removeWebSpend(at, slot))) return c.json({ error: "Esa nota ya no está." }, 404);
  return c.json({ entries: await spendForProject(project) });
});

// The motion quality loop: the reviewer scores the contact sheet(s) against the app's measurements.
// "Sin clave": the sheets go to claude.ai as files the person attaches, so the prompt and the pasted reply need only
// their formats; the writer needs the pictures themselves.
app.post("/api/motion/review", async (c) => {
  const { brief, scenes, facts, sheets, round, earlier, handoff } = z
    .object({
      brief: BriefSchema,
      scenes: z.string().max(40_000),
      facts: z.string().max(10_000),
      sheets: z.array(z.object({ format: z.enum(["vertical", "horizontal"]), jpeg: Jpeg.optional() })).min(1).max(2),
      round: z.number().int().min(1).max(10),
      earlier: z.string().max(10_000).default(""),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  if (!handoff && !demo() && sheets.some((s) => !s.jpeg)) return c.json({ error: "Falta la hoja de cuadros." }, 400);
  if (handoff?.mode === "paste" && saysNoSheet(handoff.reply)) return c.json({ error: NO_SHEET_TEXT }, 400);
  return c.json(
    await viaWriter(
      handoff,
      () => reviewMotionTask(brief, scenes, facts, sheets, round, earlier, Boolean(handoff)),
      () => ({ review: demoMotionReview(round) }),
      (review) => ({ review }),
    ),
  );
});

// The final render with ffmpeg (render.mjs), and its progress.
app.post("/api/projects/:id/final", async (c) => {
  const id = c.req.param("id");
  const { formats, origin } = z
    .object({ formats: z.array(z.enum(["vertical", "horizontal"])).min(1).max(2), origin: z.string().max(100) })
    .parse(await c.req.json());
  await getProject(id);
  return c.json({ job: startFinal(id, [...new Set(formats)], origin) });
});

app.get("/api/final/:job", (c) => {
  const job = getFinal(c.req.param("job"));
  return job ? c.json({ job }) : c.json({ error: "Ese render ya no existe." }, 404);
});

// Lyric clock: drums stem (or Demucs on the master) for the kick, vocal stem for the words. Never the master peaks.
app.post("/api/projects/:id/sync", async (c) => {
  const form = await c.req.formData();
  const lyrics = String(form.get("lyrics") ?? "");
  const moves = String(form.get("moves") ?? "");
  const fpsRaw = Number(form.get("fps") ?? 24);
  const fps = Number.isFinite(fpsRaw) && fpsRaw >= 12 && fpsRaw <= 60 ? fpsRaw : 24;
  const language = z.enum(LYRIC_LANGUAGES).parse(form.get("language") ?? "auto");
  const file = async (value: FormDataEntryValue | null) =>
    value instanceof Blob && value.size ? new Uint8Array(await value.arrayBuffer()) : null;
  const built = await buildProjectSync(c.req.param("id"), {
    lyrics,
    moves,
    fps,
    language,
    drums: await file(form.get("drums")),
    vocals: await file(form.get("vocals")),
    master: await file(form.get("master")),
  });
  return c.json({ sync: built.doc, qa: built.qa });
});

app.get("/api/projects/:id/sync", async (c) => {
  const loaded = await loadSync(c.req.param("id"));
  if (!loaded) return c.json({ error: "Todavía no hay reloj." }, 404);
  return c.json({ sync: loaded.doc, qa: loaded.qa });
});

app.post("/api/projects/:id/sync/critique", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const brand = BrandSchema.parse({ ...DEFAULT_BRAND, ...((body as { brand?: unknown }).brand ?? {}) });
  const result = await critiqueProject(c.req.param("id"), brand);
  return c.json(result);
});

// Lyric videos. Automatic sync: the song (multipart "audio") is transcribed with word times and matched to the
// lyric lines ("lines" and "seconds", JSON arrays).
app.post("/api/lyrics/sync", async (c) => {
  const form = await c.req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) throw new LyricsError("Falta la canción.");
  const lines = z.array(z.string()).min(1).max(400).parse(JSON.parse(String(form.get("lines") ?? "[]")));
  const seconds = z.array(z.string()).parse(JSON.parse(String(form.get("seconds") ?? "[]")));
  const language = z.enum(LYRIC_LANGUAGES).parse(form.get("language") ?? "auto");
  // "voice=demucs": the transcription hears the vocal stem only (the same split the Reloj reuses).
  let heard;
  let vocalStem: Uint8Array | null = null;
  if (form.get("voice") === "demucs") {
    // The key first: a split takes minutes, and without the key nothing would hear it.
    if (!autoSyncAvailable()) throw new LyricsError("Para sincronizar automático falta OPENAI_API_KEY en .env.");
    const { vocals } = await separate(new Uint8Array(await audio.arrayBuffer()));
    if (!vocals) throw new ClockError("Demucs no devolvió la voz de este tema.");
    vocalStem = vocals;
    const speech = speechWav(vocals);
    heard = await hearSong(new Blob([speech.buffer as ArrayBuffer], { type: "audio/wav" }), "voz.wav", language, lines.join("\n"));
  } else {
    heard = await hearSong(audio, audio instanceof File ? audio.name : "cancion.mp3", language, lines.join("\n"));
  }
  const share = { matched: 0, total: 0 };
  let aligned = alignLyrics(lines, seconds, heard.words, heard.duration, share);
  // With the vocal stem at hand, each word's loudness comes with it ("La letra actúa el canto"; never the master).
  if (vocalStem) aligned = withLevels(aligned, wordLevels(decodeWav(vocalStem), wordSpans(aligned)));
  return c.json({ lines: aligned, heard: heard.words.length, ...share });
});

// How loud each lyric word is sung, on the vocal stem Demucs splits from the song (cached per song). The master is
// never measured: without Demucs this says so, and the studio offers to read a vocal stem the person uploads instead.
app.post("/api/lyrics/levels", async (c) => {
  const form = await c.req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) throw new LyricsError("Falta la canción.");
  const spans = z
    .array(z.object({ start: z.number(), end: z.number() }))
    .min(1)
    .max(8000)
    .parse(JSON.parse(String(form.get("words") ?? "[]")));
  if (!demucsAvailable()) {
    throw new ClockError("Para medir la fuerza del canto hace falta la voz sola: instalá Demucs (Modelos → Demucs) o subí el stem de voz.");
  }
  const { vocals } = await separate(new Uint8Array(await audio.arrayBuffer()));
  if (!vocals) throw new ClockError("Demucs no devolvió la voz de este tema.");
  return c.json({ levels: wordLevels(decodeWav(vocals), spans) });
});

// An explainer scene's voice file (multipart "audio"), heard with word times for its subtitles; the line ("text")
// helps it spell. The studio aligns the words to the written line (shared/subtitles.ts alignWordTimes).
app.post("/api/voice/words", async (c) => {
  const form = await c.req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) throw new LyricsError("Falta la voz.");
  const text = z.string().max(2000).parse(String(form.get("text") ?? ""));
  const language = z.enum(LYRIC_LANGUAGES).parse(form.get("language") ?? "auto");
  const heard = await hearSong(audio, audio instanceof File ? audio.name : "voz.mp3", language, text, "voice");
  return c.json({ words: heard.words, duration: heard.duration });
});

const LyricRequest = z.object({ series: z.string(), title: z.string().default(""), artist: z.string().default(""), lines: z.array(z.string()).min(1).max(400), handoff: HandoffField });

app.post("/api/lyrics/ideas", async (c) => {
  const { series, title, artist, lines, handoff } = LyricRequest.parse(await c.req.json());
  // Sample mode: the longest word of every other line stands out.
  const sample = () => {
    const keywords = lines
      .map((l, line) => ({ line, words: [l.split(/\s+/).sort((a, b) => b.length - a.length)[0] ?? ""] }))
      .filter((k, i) => i % 2 === 0 && k.words[0].length >= 4);
    return { palette: DEFAULT_LYRIC_STYLE.palette, mood: "calm", keywords, note: "Ideas de muestra: sin clave de IA." };
  };
  return c.json(
    await viaWriter(handoff, () => lyricIdeasTask(series, title, artist, lines), sample, (ideas) => ({ ...cleanIdeas(ideas, DEFAULT_LYRIC_STYLE), keywords: ideas.keywords, note: ideas.note })),
  );
});

app.post("/api/lyrics/second", async (c) => {
  const { series, lines, mode, language, other, handoff } = LyricRequest.extend({
    mode: z.enum(["romanize", "translate"]),
    language: z.enum(SECOND_LANGUAGES).default("es"),
    other: z.string().trim().max(40).default(""),
  }).parse(await c.req.json());
  const sample = () => ({ lines, note: "Modo de muestra: sin clave de IA, copié la letra tal cual." });
  return c.json(await viaWriter(handoff, () => secondLinesTask(series, lines, mode, language, other), sample, (r) => r));
});

app.post("/api/lyrics/elements", async (c) => {
  const { series, title, artist, lines, handoff } = LyricRequest.parse(await c.req.json());
  const sample = () => {
    const motifs = ["heart", "note", "star", "circle"] as const;
    const motions = ["pulse", "enter", "hold", "leave"] as const;
    const places = ["top", "left", "right", "top"] as const;
    const picked = lines.map((text, line) => ({ text, line })).filter((_, i) => i % 2 === 0).slice(0, 4);
    const elements = picked.map(({ text, line }, n) => ({
      label: text.split(/\s+/).slice(0, 2).join(" ").slice(0, 40) || "texto",
      motif: motifs[n % motifs.length],
      motion: motions[n % motions.length],
      place: places[n % places.length],
      line,
      seconds: 3,
    }));
    return { elements: cleanElements({ elements }, lines.length), note: "Elementos de muestra: sin clave de IA." };
  };
  return c.json(await viaWriter(handoff, () => lyricElementsTask(series, title, artist, lines), sample, (raw) => ({ elements: cleanElements(raw, lines.length), note: raw.note })));
});

app.post("/api/lyrics/plates", async (c) => {
  const { series, title, artist, lines, note, plates, handoff } = LyricRequest.extend({
    note: z.string().max(2000).default(""),
    plates: z
      .array(z.object({ title: z.string(), from: z.number(), to: z.number(), look: z.string(), motif: z.string() }))
      .max(12)
      .default([]),
  }).parse(await c.req.json());
  const sample = () => ({ plates: buildPlates("", lines), idea: "Dirección de muestra: sin clave de IA, una placa cada cuatro líneas.", note: "" });
  return c.json(
    await viaWriter(handoff, () => lyricPlatesTask(series, title, artist, lines, note, plates), sample, (raw) => ({ plates: cleanPlates(raw.plates, lines), idea: raw.idea, note: raw.note })),
  );
});

app.post("/api/lyrics/backgrounds", async (c) => {
  const { series, title, lines, tool, palette, mood, format, handoff } = LyricRequest.extend({
    tool: z.string(),
    palette: z.array(z.string()),
    mood: z.string(),
    format: z.enum(["vertical", "horizontal"]),
  }).parse(await c.req.json());
  const sample = () => {
    const look = `soft out-of-focus ${mood === "lively" ? "swirling" : "drifting"} light in the colours ${palette.join(", ")}, no people, no text`;
    return {
      prompts: [
        { title: "Estrofas: humo de color", image: `Colored smoke hanging in the dark, ${look}.`, video: "The smoke drifts slowly and folds into itself, seamless loop, static camera.", seconds: 10 },
        { title: "Estribillo: luz en el agua", image: `Light rippling on water seen from above, ${look}.`, video: "Ripples spread and glow brighter, slow continuous motion, seamless loop.", seconds: 10 },
        { title: "Final: tela al viento", image: `Thin fabric floating in warm light, ${look}.`, video: "The fabric billows gently in slow motion, seamless loop, no cuts.", seconds: 10 },
      ],
      note: "Prompts de muestra: sin clave de IA.",
    };
  };
  return c.json(await viaWriter(handoff, () => backgroundPromptsTask(series, tool, title, lines, { palette, mood }, format), sample, (r) => r));
});

app.put("/api/projects/:id/video", async (c) => {
  const data = Buffer.from(await c.req.arrayBuffer());
  const variant = z.enum(["vertical", "horizontal"]).optional().parse(c.req.query("variant") || undefined);
  const file = await saveVideo(c.req.param("id"), data, c.req.header("content-type") ?? "", variant);
  return c.json({ file });
});

app.put("/api/projects/:id/subtitles", async (c) => {
  const video = z.string().max(80).parse(c.req.query("video") ?? "");
  const file = await saveSubtitles(c.req.param("id"), video, await c.req.text());
  return c.json({ file });
});

app.get("/api/projects/:id/files/:name", async (c) => {
  const { data, type } = await readProjectFile(c.req.param("id"), c.req.param("name"));
  return c.body(new Uint8Array(data), 200, { "Content-Type": type, "Cache-Control": "no-cache" });
});

app.delete("/api/series/:id", (c) => {
  deleteSeries(c.req.param("id"));
  return c.json({ series: listSeries() });
});

app.post("/api/menu", async (c) => {
  const { brief, handoff } = z.object({ brief: BriefSchema, handoff: HandoffField }).parse(await c.req.json());
  return c.json(await viaWriter(handoff, () => menuTask(brief), () => DEMO_MENU, (menu) => menu));
});

app.post("/api/story", async (c) => {
  const { brief, topics, note, projectId, handoff } = z
    .object({
      brief: BriefSchema,
      topics: z.array(TopicInput).min(1).max(4),
      note: z.string().max(4000).default(""),
      projectId: z.string().max(80).default(""),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  const room =
    handoff || !demo()
      ? isFloor(brief.funnel)
        ? roomBrief(await listRoom(brief.series, projectId), undefined, floorTallyWriter(await seriesFloorTally(brief.series, projectId)))
        : roomBrief(await listRoom(brief.series, projectId))
      : "";
  return c.json(await viaWriter(handoff, () => storyTask(brief, topics, room, note), () => ({ story: demoStory(brief) }), (story) => ({ story })));
});

app.post("/api/story/revise", async (c) => {
  const { brief, story, note, projectId, handoff } = z
    .object({
      brief: BriefSchema,
      story: StoryInput,
      note: z.string().min(1),
      projectId: z.string().max(80).default(""),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  const room =
    handoff || !demo()
      ? isFloor(brief.funnel)
        ? roomBrief(await listRoom(brief.series, projectId), undefined, floorTallyWriter(await seriesFloorTally(brief.series, projectId)))
        : roomBrief(await listRoom(brief.series, projectId))
      : "";
  return c.json(await viaWriter(handoff, () => reviseStoryTask(brief, story, note, room), () => ({ story }), (revised) => ({ story: revised })));
});

// Five hook variants for a story (PLAYBOOK §3), each with its move and the viewer's awareness level.
app.post("/api/story/hooks", async (c) => {
  const { brief, story, handoff } = z.object({ brief: BriefSchema, story: StoryInput, handoff: HandoffField }).parse(await c.req.json());
  return c.json(await viaWriter(handoff, () => hookVariantsTask(brief, story), () => ({ variants: demoHookVariants(story) }), (variants) => ({ variants })));
});

// "Mesa de remates": three sharper versions of one line (the writer, the sample, or claude.ai by paste).
app.post("/api/story/punch", async (c) => {
  const { brief, story, topic, line, handoff } = z
    .object({ brief: BriefSchema, story: StoryInput, topic: z.number().int().min(0).max(40), line: z.number().int().min(0).max(200), handoff: HandoffField })
    .parse(await c.req.json());
  const current = story.topics[topic]?.lines[line];
  if (!current) return c.json({ error: "Esa línea no existe." }, 400);
  return c.json(await viaWriter(handoff, () => punchTask(brief, story, topic, line), () => ({ options: demoPunch(current.text) }), (options) => ({ options })));
});

// "Pedir otros elementos": the same writer path, or the sample when there is no key. An unknown series is ignored.
app.post("/api/hook-elements", async (c) => {
  const body = z
    .object({
      series: z.string().max(40).default(""),
      pain: z.string().max(2000).default(""),
      existing: z.array(HookElementSchema).max(3).optional(),
      avoid: z.array(z.string().max(400)).max(12).optional(),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  const known = body.series ? getSeries(body.series) : undefined;
  const avoid = [...new Set([...(body.avoid ?? []), ...(known?.hookPrevious ?? [])].map((s) => s.trim()).filter(Boolean))].slice(0, 12);
  const library = known?.hookLibrary ?? [];
  return c.json(
    await viaWriter(
      body.handoff,
      () => hookElementsTask({ pain: body.pain, existing: body.existing, avoid, library }),
      () => ({ elements: sampleHookElements(body.pain) }),
      (result) => result,
    ),
  );
});

app.post("/api/board", async (c) => {
  const { brief, story, handoff } = z.object({ brief: BriefSchema, story: StoryInput, handoff: HandoffField }).parse(await c.req.json());
  return c.json(await viaWriter(handoff, () => boardTask(brief, story), () => ({ board: DEMO_BOARD }), (board) => ({ board })));
});

app.post("/api/board/revise", async (c) => {
  const { brief, story, board, note, shotNotes, handoff } = z
    .object({
      brief: BriefSchema,
      story: StoryInput,
      board: BoardInput,
      note: z.string(),
      shotNotes: z.array(z.object({ index: z.number().int().min(0), note: z.string().min(1) })),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  if (!note.trim() && shotNotes.length === 0) return c.json({ error: "Escribí al menos una nota." }, 400);
  return c.json(
    await viaWriter(handoff, () => reviseBoardTask(brief, story, board, note, shotNotes), () => ({ board }), (revised) => ({ board: revised })),
  );
});

app.post("/api/shot/rewrite", async (c) => {
  const { brief, story, board, index, note, handoff } = z
    .object({
      brief: BriefSchema,
      story: StoryInput,
      board: BoardInput,
      index: z.number().int().min(0),
      note: z.string().min(1),
      handoff: HandoffField,
    })
    .parse(await c.req.json());
  if (!board.shots[index]) return c.json({ error: "Esa toma ya no existe." }, 400);
  return c.json(
    await viaWriter(handoff, () => rewriteShotTask(brief, story, board, index, note), () => ({ shot: board.shots[index] }), (shot) => ({ shot })),
  );
});

app.post("/api/image", async (c) => {
  const req = z
    .object({
      provider: z.string(),
      prompt: z.string().min(1),
      style: z.string().default(""),
      aspect: z.enum(["vertical", "horizontal", "square"]),
      beat: z.string().default(""),
      look: z.string().max(2400).default(""),
      // Imagen fija, Estáticos and the metaphor scenes send their whole prompt (readyImagePrompt).
      ready: z.boolean().default(false),
    })
    .parse(await c.req.json());
  const provider = getProvider(req.provider);
  if (!provider) return c.json({ error: `El generador de imágenes "${req.provider}" no está conectado.` }, 400);
  return c.json({ dataUrl: await provider.generate(req) });
});

// Clips by API (xAI, fal.ai): start a job, follow it, take the file. The browser saves the file through the same
// route as a hand upload, so each slot keeps its own checks. Localhost only: it spends money.
app.post("/api/video", async (c) => {
  const req = z
    .object({
      provider: z.enum(["xai", "fal"]),
      model: z.string().min(1).max(200),
      prompt: z.string().trim().min(1).max(8000),
      seconds: z.number().min(1).max(120),
      aspect: z.enum(["vertical", "horizontal"]),
      image: z
        .string()
        .max(15_000_000)
        .regex(/^data:image\/(png|jpeg|webp);base64,/, "La imagen de inicio tiene que ser PNG, JPEG o WebP.")
        .optional(),
      audio: z.boolean().default(false),
      resolution: z.enum(["480p", "720p", "1080p"]).optional(),
    })
    .parse(await c.req.json());
  return c.json(await startVideo(req));
});

app.get("/api/video/:id", async (c) => {
  const status = await videoStatus(c.req.param("id"));
  if (!status) return c.json({ error: "Ese pedido de video ya no existe (la app se reinició o pasó un día)." }, 404);
  return c.json(status);
});

app.get("/api/video/:id/file", (c) => {
  const file = videoFile(c.req.param("id"));
  if (!file) return c.json({ error: "El video todavía no está listo." }, 404);
  return new Response(file.stream, { headers: { "Content-Type": "video/mp4", "Cache-Control": "no-store" } });
});

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "./dist" }));
  app.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port }, () => {
  const writer = currentWriter();
  console.log(`API on http://localhost:${port} · ${writer ? `${writer.label} (${writer.model})` : "sin clave de IA (modo de muestra)"}`);
});
