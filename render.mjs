#!/usr/bin/env node
// Final render of a motion-graphics explainer, following the studio's render contract: the page paints frame t with
// window.seek(t) (a pure function of time), and every frame goes losslessly (PNG) to ffmpeg, which encodes H.264,
// yuv420p, CRF 16, with the piece's mix (-14 LUFS) in AAC. Since a frame depends on t alone, several pages paint at
// once, one frame each in turn, and ffmpeg gets them in order.
//
// Usage (with the app running):  node render.mjs <proyecto> [vertical|horizontal|ambos] [--url http://localhost:5173]
// The video lands in the project's folder as video-final-vertical.mp4 / video-final-horizontal.mp4. Frame 0 is the
// piece's thumbnail (platforms show the first frame), also saved as portada-9x16.jpg / portada-16x9.jpg. The subtitles
// go next to it as video-final-vertical.srt / video-final-horizontal.srt.
// Browser: Google Chrome if installed, or the one at CHROME_PATH.
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { checkStreams, probeStreams } from "./scripts/renderCheck.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const url = (flag("--url") || process.env.APP_URL || "http://localhost:5173").replace(/\/$/, "");
const [project, which = "vertical"] = args;
const fail = (text) => {
  console.error(text);
  process.exit(1);
};

if (!project || !/^[a-z0-9-]{1,80}$/.test(project)) fail("Uso: node render.mjs <proyecto> [vertical|horizontal|ambos] [--url http://localhost:5173]");
const formats = which === "ambos" ? ["vertical", "horizontal"] : [which];
if (!formats.every((f) => f === "vertical" || f === "horizontal")) fail("El formato es vertical, horizontal o ambos.");
if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0) fail("No encontré ffmpeg. En la Mac: brew install ffmpeg");
const folder = join(resolve(process.env.PROJECTS_DIR || "proyectos"), project);

async function launch() {
  const tries = [...(process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : []), { channel: "chrome" }, { channel: "msedge" }, {}];
  for (const option of tries) {
    try {
      return await chromium.launch({ headless: true, ...option });
    } catch {
      // Next browser.
    }
  }
  fail("No encontré un navegador para el render. Instalá Google Chrome, o poné en .env CHROME_PATH=<ruta del navegador>.");
}

// Writes into ffmpeg's input, waiting when its buffer is full.
function feed(stream, data) {
  return new Promise((done, failed) => {
    stream.write(data, (error) => (error ? failed(error) : undefined));
    if (stream.writableNeedDrain) stream.once("drain", done);
    else done();
  });
}

// How many pages paint at once: half the processors (ffmpeg works on the others), from one to four.
const PAINTERS = Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));

// A page with the piece loaded, ready to paint any frame.
async function painter(browser, format, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  await page.goto(`${url}/?render=${encodeURIComponent(project)}&format=${format}`);
  await page.waitForFunction(() => window.motionRender || window.motionRenderError, null, { timeout: 120_000 });
  const problem = await page.evaluate(() => window.motionRenderError);
  if (problem) fail(problem);
  return page;
}

async function renderOne(browser, format, index) {
  const vertical = format === "vertical";
  const [width, height] = vertical ? [1080, 1920] : [1920, 1080];
  const pages = await Promise.all(Array.from({ length: PAINTERS }, () => painter(browser, format, { width, height })));
  const [page] = pages;
  const info = await page.evaluate(() => {
    const { width, height, fps, duration, notice, poster, srt } = window.motionRender;
    return { width, height, fps, duration, notice, poster, srt: srt ?? "" };
  });
  const temp = await mkdtemp(join(tmpdir(), "render-"));
  const wav = join(temp, "sonido.wav");
  const sound = await page.evaluate(() => window.motionRender.sound());
  if (sound) await writeFile(wav, Buffer.from(sound, "base64"));

  const out = join(folder, `video-final-${format}.mp4`);
  const partial = join(folder, `.video-final-${format}.mp4`);
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(info.fps),
      "-c:v",
      "png",
      "-i",
      "-",
      ...(sound ? ["-i", wav] : []),
      "-vf",
      "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "16",
      "-pix_fmt",
      "yuv420p",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-colorspace",
      "bt709",
      // The sound is padded with silence and the picture sets the length: -shortest alone cut the last frame
      // whenever the AAC stream ended a hair early.
      ...(sound ? ["-af", "apad", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest"] : []),
      // Says so in the file too when some pictures were made with AI (the notice is also on screen).
      ...(info.notice ? ["-metadata", `comment=${info.notice}`] : []),
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
      partial,
    ],
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let errors = "";
  ffmpeg.stderr.on("data", (d) => (errors += d.toString()));
  const finished = new Promise((done) => ffmpeg.on("close", done));

  const frames = Math.round(info.duration * info.fps);
  // frame resolves once every screen recording on screen sits on this frame's second and the frame is drawn.
  const paint = (f) => {
    const png = pages[f % pages.length].evaluate((t) => window.motionRender.frame(t), f === 0 ? info.poster : f / info.fps);
    // A frame that fails is reported when its turn comes, not while an earlier one is still being written.
    png.catch(() => undefined);
    return png;
  };
  // Every page always has its next frame under way.
  const ahead = Array.from({ length: Math.min(pages.length, frames) }, (_, f) => paint(f));
  for (let f = 0; f < frames; f++) {
    const png = await ahead.shift();
    if (f + pages.length < frames) ahead.push(paint(f + pages.length));
    await feed(ffmpeg.stdin, Buffer.from(png, "base64"));
    if (f % 15 === 0) console.log(`progreso ${format} ${((index + f / frames) / formats.length).toFixed(3)}`);
  }
  ffmpeg.stdin.end();
  const code = await finished;
  await page.evaluate((t) => window.seek(t), info.poster);
  // The thumbnail is written with the video, only once the video passed its check.
  const poster = await page.locator("canvas").screenshot({ type: "jpeg", quality: 92 });
  await rm(temp, { recursive: true, force: true });
  await Promise.all(pages.map((p) => p.close()));
  if (code !== 0) {
    await rm(partial, { force: true });
    fail(`ffmpeg falló: ${errors.trim().split("\n").slice(-3).join(" ")}`);
  }
  // The file is checked before it replaces the last good render: every frame, the size, yuv420p, the sound.
  const streams = probeStreams(partial, (cmd, argv) => spawnSync(cmd, argv, { encoding: "utf8" }));
  if (streams) {
    const problems = checkStreams(streams, { frames, fps: info.fps, width, height, sound: Boolean(sound) });
    if (problems.length) {
      await rm(partial, { force: true });
      fail(`El video ${format} no salió como se pintó (${problems.join("; ")}). Quedó el render anterior.`);
    }
  } else console.log(`aviso no encontré ffprobe para revisar el video ${format}`);
  await rename(partial, out);
  await writeFile(join(folder, `portada-${vertical ? "9x16" : "16x9"}.jpg`), poster);
  // The subtitles next to the video, with its base name (video-final-vertical.srt): the same cues the frames draw.
  // A piece with no voice has no subtitles, and an old .srt would no longer match: it goes.
  const srt = join(folder, `video-final-${format}.srt`);
  if (info.srt) {
    await writeFile(srt, info.srt);
    console.log(`subtitulos video-final-${format}.srt`);
  } else await rm(srt, { force: true });
  console.log(`listo video-final-${format}.mp4`);
}

const browser = await launch();
try {
  for (const [i, format] of formats.entries()) await renderOne(browser, format, i);
  console.log(`progreso ${formats.at(-1)} 1`);
} finally {
  await browser.close();
}
