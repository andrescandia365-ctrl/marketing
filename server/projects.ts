// Projects are folders on this computer: proyectos/<id>/ holds project.json (the app's state), pieza.md,
// one image and one clip per shot (toma-01-imagen.png, toma-01-clip.mp4…) and the rendered video. The person
// can open, copy or back up the folder like any other; the app autosaves into it.
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { APP_SKETCH, SKETCH_BASE, appSketchFile } from "../shared/prompt.ts";
import { isMetaphorSlot, metaphorFileBase } from "../shared/metaphor.ts";
import { floorTally, isFloor, type FloorCounts } from "../shared/funnel.ts";
import { storyCard, type RoomCard } from "../shared/room.ts";
import { STILL_EXPORT } from "../shared/stillLayout.ts";

export const PROJECTS_DIR = resolve(process.env.PROJECTS_DIR || "proyectos");

const ID = /^[a-z0-9-]{1,80}$/;
const FILE = /^[a-z0-9][a-z0-9.-]{0,80}$/;
const MAX_STATE = 8 * 1024 * 1024;

export class ProjectError extends Error {}

export type MediaFile = { file: string; name: string; duration: number };
// Per shot: the still, the clip, the voice (recorded, uploaded or generated) and a sound effect.
export type MediaRecord = { image?: string; clip?: MediaFile; voice?: MediaFile; sfx?: MediaFile };
export type MediaKind = "image" | "clip" | "voice" | "sfx";

export type ProjectFile = {
  id: string;
  createdAt: string;
  updatedAt: string;
  // The browser's state (brief, story, board, notes…). The server stores it as is.
  state: Record<string, unknown>;
  // Shot index → files in the folder.
  media: Record<string, MediaRecord>;
  video?: string;
  // Lyric videos keep one video per format: video-vertical.webm, video-horizontal.webm.
  videos?: Record<string, string>;
  // One music track for the whole piece.
  music?: MediaFile;
};

export type ProjectSummary = {
  id: string;
  title: string;
  series: string;
  step: string;
  updatedAt: string;
  shots: number;
  hasVideo: boolean;
  // Set only when the piece's brief names a floor. Missing: the row looks as before.
  funnel?: "arriba" | "medio" | "abajo";
};

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  weba: "audio/webm",
  md: "text/markdown; charset=utf-8",
  json: "application/json",
  srt: "application/x-subrip; charset=utf-8",
};

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "m4a",
  "audio/webm": "weba",
  // A voice recorded in the browser can come as a WebM file with only an audio track.
  "video/webm": "weba",
};

function extension(type: string, kind: MediaKind | "video" | "music"): string {
  const mime = type.split(";")[0].trim();
  if (kind === "voice" || kind === "sfx" || kind === "music") {
    const ext = AUDIO_TYPES[mime];
    if (ext) return ext;
    throw new ProjectError("Ese archivo no es un audio.");
  }
  const ext = Object.entries(TYPES).find(([, t]) => mime === t)?.[0];
  if (kind === "image" && ext && ["png", "jpg", "webp", "gif"].includes(ext)) return ext;
  if (kind !== "image" && ext && ["mp4", "webm", "mov"].includes(ext)) return ext;
  throw new ProjectError(kind === "image" ? "Ese archivo no es una imagen." : "Ese archivo no es un video.");
}

function folder(id: string): string {
  if (!ID.test(id)) throw new ProjectError("Ese proyecto no existe.");
  return join(PROJECTS_DIR, id);
}

// One write at a time per project, so autosave and uploads never overwrite each other's changes.
const locks = new Map<string, Promise<unknown>>();
function locked<T>(id: string, work: () => Promise<T>): Promise<T> {
  const run = (locks.get(id) ?? Promise.resolve()).catch(() => undefined).then(work);
  locks.set(id, run);
  return run;
}

async function read(id: string): Promise<ProjectFile> {
  try {
    return JSON.parse(await readFile(join(folder(id), "project.json"), "utf8")) as ProjectFile;
  } catch (error) {
    if (error instanceof ProjectError) throw error;
    throw new ProjectError("Ese proyecto no existe o su archivo está dañado.");
  }
}

async function write(project: ProjectFile) {
  const dir = folder(project.id);
  const tmp = join(dir, ".project.json.tmp");
  await writeFile(tmp, JSON.stringify(project, null, 2), "utf8");
  await rename(tmp, join(dir, "project.json"));
  // Two saves in the same instant can leave the same stamp on disk.
  known.delete(project.id);
}

function stamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export async function createProject(series: string, slug?: string): Promise<ProjectFile> {
  await mkdir(PROJECTS_DIR, { recursive: true });
  const now = new Date();
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const extra = clean(slug ?? "");
  // The id stays within 80 characters, with room for a collision suffix (-2, -3…).
  let base = `${stamp(now)}-${clean(series) || "pieza"}${extra ? `-${extra}` : ""}`;
  if (base.length > 76) base = base.slice(0, 76).replace(/-$/, "");
  let id = base;
  for (let n = 2; ; n++) {
    try {
      await mkdir(join(PROJECTS_DIR, id));
      break;
    } catch {
      id = `${base}-${n}`;
    }
  }
  const project: ProjectFile = { id, createdAt: now.toISOString(), updatedAt: now.toISOString(), state: {}, media: {} };
  await write(project);
  return project;
}

type SavedState = {
  story?: { problem?: string; title?: string };
  lyrics?: { title?: string; artist?: string };
  motion?: { script?: { problem?: string } | null };
  still?: { picked?: string | null; concepts?: { id?: string; problem?: string; title?: string }[] };
};

// The name a project shows in «Proyectos»: a story's problem or title, a lyric video's song, an explainer's problem,
// an «Imagen fija»'s concept (the picked one, else the first) or its kind.
export function projectTitle(state: SavedState): string {
  const concepts = state.still?.concepts ?? [];
  const concept = concepts.find((c) => c.id === state.still?.picked) ?? concepts[0];
  return (
    state.story?.problem ||
    state.story?.title ||
    (state.lyrics?.title && `♪ ${state.lyrics.title}${state.lyrics.artist ? ` · ${state.lyrics.artist}` : ""}`) ||
    (state.motion && `▶ ${state.motion.script?.problem || "Explicativo"}`) ||
    (state.still && `▣ ${concept?.problem?.trim() || concept?.title?.trim() || "Imagen fija"}`) ||
    "Sin título todavía"
  );
}

// What the lists need of a saved piece: its row in «Proyectos» (with its series and floor) and its card on the writers'
// room board. `name` is its folder.
type SavedPiece = { name: string; row: ProjectSummary; card: RoomCard | null };

function savedPiece(name: string, p: ProjectFile): SavedPiece {
  const state = p.state as SavedState & {
    pieceBrief?: { series?: string; funnel?: string };
    step?: string;
    board?: { shots?: unknown[] };
  };
  const funnel = isFloor(state.pieceBrief?.funnel) ? state.pieceBrief.funnel : undefined;
  const row: ProjectSummary = {
    id: p.id,
    title: projectTitle(state),
    series: state.pieceBrief?.series ?? "",
    step: state.step ?? "brief",
    updatedAt: p.updatedAt,
    shots: state.board?.shots?.length ?? 0,
    hasVideo: Boolean(p.video || Object.keys(p.videos ?? {}).length),
    ...(funnel ? { funnel } : {}),
  };
  let card: RoomCard | null = null;
  try {
    card = storyCard(p.id, p.updatedAt, state.story);
  } catch {
    // A story the room cannot read still shows in the list.
  }
  return { name, row, card };
}

// Every saved piece. «Proyectos», the room and each request to the writer go through all of them, so a project.json is
// read and parsed again only when it changed on disk (by the app or by hand).
const known = new Map<string, { stamp: string; piece: SavedPiece }>();
async function savedPieces(): Promise<SavedPiece[]> {
  let names: string[];
  try {
    names = await readdir(PROJECTS_DIR);
  } catch {
    return [];
  }
  const pieces = await Promise.all(
    names.filter((name) => ID.test(name)).map(async (name) => {
      try {
        const { mtimeMs, size } = await stat(join(PROJECTS_DIR, name, "project.json"));
        const stamp = `${mtimeMs}:${size}`;
        const had = known.get(name);
        if (had?.stamp === stamp) return had.piece;
        const piece = savedPiece(name, await read(name));
        known.set(name, { stamp, piece });
        return piece;
      } catch {
        // A folder without a readable project.json is not a project; leave it alone.
        return null;
      }
    }),
  );
  return pieces.filter((p) => p !== null);
}

const newestFirst = (a: { updatedAt: string }, b: { updatedAt: string }) => b.updatedAt.localeCompare(a.updatedAt);

export async function listProjects(): Promise<ProjectSummary[]> {
  return (await savedPieces()).map((p) => p.row).sort(newestFirst);
}

export function getProject(id: string): Promise<ProjectFile> {
  return read(id);
}

// The other saved pieces of a series (the open one is left out).
const otherPieces = async (seriesId: string, except: string) => (await savedPieces()).filter((p) => p.row.series === seriesId && p.name !== except);

// How many saved pieces of a series sit on each floor. Stories, explainers and stills; a piece with no floor is not counted.
export async function seriesFloorTally(seriesId: string, except = ""): Promise<FloorCounts> {
  return floorTally((await otherPieces(seriesId, except)).flatMap((p) => p.row.funnel ?? []));
}

// What earlier pieces of a series left on the writers' room board.
export async function listRoom(seriesId: string, except = ""): Promise<RoomCard[]> {
  return (await otherPieces(seriesId, except)).flatMap((p) => p.card ?? []).sort(newestFirst);
}

export function saveState(id: string, state: Record<string, unknown>, markdown: string | undefined) {
  if (JSON.stringify(state).length > MAX_STATE) throw new ProjectError("El proyecto es demasiado grande para guardarlo.");
  return locked(id, async () => {
    const project = await read(id);
    project.state = state;
    project.updatedAt = new Date().toISOString();
    await write(project);
    if (markdown) await writeFile(join(folder(id), "pieza.md"), markdown, "utf8");
    return project.updatedAt;
  });
}

const SLOT_NAME: Record<MediaKind, string> = { image: "imagen", clip: "clip", voice: "voz", sfx: "efecto" };
// Explainers keep their last contact sheets (quality loop) in slots 300 (9:16) and 301 (16:9), and the thumbnail of
// the last render in 302 and 303.
const SHEETS: Record<number, string> = {
  300: "hoja-de-contactos-9x16",
  301: "hoja-de-contactos-16x9",
  302: "portada-9x16",
  303: "portada-16x9",
  // "Imagen fija": the picture made with the image tool (STILL_PICTURE in shared/still.ts).
  500: "fija-imagen",
};
// Storyboard sketches made with an image tool (the drawn storyboard's "Boceto con IA") live in image slots 400 + shot.
const slot = (index: number, kind: MediaKind) =>
  (kind === "image" && SHEETS[index]) ||
  (kind === "image" && index >= SKETCH_BASE && index < SKETCH_BASE + 100 && `boceto-${String(index - SKETCH_BASE + 1).padStart(2, "0")}`) ||
  // "Escenas metáfora": the picture and the clip Grok made for an explainer's metaphor scene (600 + N).
  ((kind === "image" || kind === "clip") && isMetaphorSlot(index) && metaphorFileBase(index, kind)) ||
  `toma-${String(index + 1).padStart(2, "0")}-${SLOT_NAME[kind]}`;

export function saveMedia(
  id: string,
  index: number,
  kind: MediaKind,
  data: Buffer,
  type: string,
  meta: { name: string; duration: number },
) {
  if (!Number.isInteger(index) || index < 0 || index > 999) throw new ProjectError("Toma no válida.");
  const file = `${slot(index, kind)}.${extension(type, kind)}`;
  return locked(id, async () => {
    const project = await read(id);
    const record = (project.media[index] ??= {});
    const previous = kind === "image" ? record.image : record[kind]?.file;
    await writeFile(join(folder(id), file), data);
    if (previous && previous !== file) await rm(join(folder(id), previous), { force: true });
    if (kind === "image") record.image = file;
    else record[kind] = { file, name: meta.name.slice(0, 200), duration: meta.duration };
    project.updatedAt = new Date().toISOString();
    await write(project);
    return file;
  });
}

// The app's pencil sketch of one shot, as a PNG the browser drew (so pieza.md can link it). Not a media slot: the
// board's sketch view draws it live, this file is only for the Markdown and the folder.
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export async function saveAppSketch(id: string, index: number, data: Buffer) {
  if (!Number.isInteger(index) || index < 0 || index > 98) throw new ProjectError("Toma no válida.");
  if (data.length < PNG.length || !data.subarray(0, PNG.length).equals(PNG)) throw new ProjectError("Ese boceto no es un PNG.");
  if (data.length > 8 * 1024 * 1024) throw new ProjectError("El boceto es demasiado grande.");
  const file = appSketchFile(index);
  return locked(id, async () => {
    await read(id);
    await writeFile(join(folder(id), file), data);
    return file;
  });
}

// Removes the app's sketches of shots the board no longer has (count = how many shots it has now).
export function pruneAppSketches(id: string, count: number) {
  return locked(id, async () => {
    await read(id);
    const names = await readdir(folder(id));
    const gone = names.filter((name) => Number(APP_SKETCH.exec(name)?.[1] ?? 0) > count);
    await Promise.all(gone.map((name) => rm(join(folder(id), name), { force: true })));
    return gone;
  });
}

// "Imagen fija": one export (fija-NN-9x16.png…), written as the browser drew it. Only PNG or JPEG, by its bytes.
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
export const MAX_STILL_EXPORT = 40 * 1024 * 1024;
export async function saveStillExport(id: string, name: string, data: Buffer) {
  const m = STILL_EXPORT.exec(name);
  if (!m) throw new ProjectError("Ese nombre de imagen no vale.");
  const magic = m[3] === "png" ? PNG : JPEG;
  if (data.length < magic.length || !data.subarray(0, magic.length).equals(magic)) throw new ProjectError(`Esa imagen no es un ${m[3].toUpperCase()}.`);
  if (data.length > MAX_STILL_EXPORT) throw new ProjectError("La imagen es demasiado grande.");
  return locked(id, async () => {
    await read(id);
    await writeFile(join(folder(id), name), data);
    return name;
  });
}

// Removes the exports that are not in `keep` (a new export replaces the last one's files).
export function pruneStillExports(id: string, keep: string[]) {
  return locked(id, async () => {
    await read(id);
    const names = await readdir(folder(id));
    const gone = names.filter((name) => STILL_EXPORT.test(name) && !keep.includes(name));
    await Promise.all(gone.map((name) => rm(join(folder(id), name), { force: true })));
    return gone;
  });
}

export function removeMedia(id: string, index: number, kind: MediaKind) {
  return locked(id, async () => {
    const project = await read(id);
    const record = project.media[index];
    const file = kind === "image" ? record?.image : record?.[kind]?.file;
    if (!record || !file) return;
    await rm(join(folder(id), file), { force: true });
    delete record[kind];
    if (!Object.keys(record).length) delete project.media[index];
    project.updatedAt = new Date().toISOString();
    await write(project);
  });
}

// Media is keyed by shot number. When the board is rewritten the old files stay on disk but are forgotten.
export function clearMedia(id: string) {
  return locked(id, async () => {
    const project = await read(id);
    project.media = {};
    await write(project);
  });
}

export function saveVideo(id: string, data: Buffer, type: string, variant?: "vertical" | "horizontal") {
  const file = `${variant ? `video-${variant}` : "video"}.${extension(type, "video")}`;
  return locked(id, async () => {
    const project = await read(id);
    const old = variant ? project.videos?.[variant] : project.video;
    if (old && old !== file) await rm(join(folder(id), old), { force: true });
    await writeFile(join(folder(id), file), data);
    if (variant) project.videos = { ...project.videos, [variant]: file };
    else project.video = file;
    project.updatedAt = new Date().toISOString();
    await write(project);
    return file;
  });
}

// An explainer's subtitles (.srt) next to the video the browser rendered, with its base name (video-vertical.srt).
// Empty text removes the file: a video with no voice has no subtitles.
export function saveSubtitles(id: string, video: string, text: string) {
  const m = /^(video(?:-vertical|-horizontal)?)\.(?:mp4|webm|mov)$/.exec(video);
  if (!m) throw new ProjectError("Ese video no existe.");
  if (text.length > 1_000_000) throw new ProjectError("Los subtítulos son demasiado largos.");
  const file = `${m[1]}.srt`;
  return locked(id, async () => {
    await read(id);
    if (text.trim()) await writeFile(join(folder(id), file), text);
    else await rm(join(folder(id), file), { force: true });
    return file;
  });
}

export function saveMusic(id: string, data: Buffer, type: string, meta: { name: string; duration: number }) {
  const file = `musica.${extension(type, "music")}`;
  return locked(id, async () => {
    const project = await read(id);
    if (project.music && project.music.file !== file) await rm(join(folder(id), project.music.file), { force: true });
    await writeFile(join(folder(id), file), data);
    project.music = { file, name: meta.name.slice(0, 200), duration: meta.duration };
    project.updatedAt = new Date().toISOString();
    await write(project);
    return project.music;
  });
}

export function removeMusic(id: string) {
  return locked(id, async () => {
    const project = await read(id);
    if (!project.music) return;
    await rm(join(folder(id), project.music.file), { force: true });
    delete project.music;
    await write(project);
  });
}

// Where a file of a project folder is and what it holds (project.json is not served as a file).
export function projectFile(id: string, name: string): { path: string; type: string } {
  if (!FILE.test(name) || name === "project.json") throw new ProjectError("Ese archivo no existe.");
  return { path: join(folder(id), name), type: TYPES[name.split(".").pop() ?? ""] ?? "application/octet-stream" };
}

export async function readProjectFile(id: string, name: string): Promise<{ data: Buffer; type: string }> {
  const { path, type } = projectFile(id, name);
  try {
    return { data: await readFile(path), type };
  } catch {
    throw new ProjectError("Ese archivo no existe.");
  }
}

// The names of the files in a project folder (Publicidad lists an explainer's renders from them).
export async function listProjectFiles(id: string): Promise<string[]> {
  await read(id);
  return (await readdir(folder(id))).filter((name) => FILE.test(name) && name !== "project.json");
}

export function deleteProject(id: string) {
  return locked(id, () => rm(folder(id), { recursive: true, force: true }));
}
