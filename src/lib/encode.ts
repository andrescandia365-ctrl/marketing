// Writes a video file in the browser: frames painted on a canvas plus a finished audio mix, with WebCodecs through
// mediabunny. H.264 first (MP4); WebM only when H.264 is not there. Every render of the app ends here: the story and
// the ads (render.ts), the lyric videos (lyricRender.ts) and the explainers (encodeFrames).
import type { AudioBufferSource, VideoCodec } from "mediabunny";

// The video library (half a megabyte) comes with the first render, not with the studio.
export const videoLibrary = () => import("mediabunny");

export type RenderResult = { blob: Blob; extension: string; mimeType: string; notes: string[] };

// The codec this browser can write at this size. A render asks first, before it loads anything.
export async function videoCodec(width: number, height: number): Promise<VideoCodec> {
  if (typeof VideoEncoder === "undefined") {
    throw new Error("Este navegador no puede generar video. Usá una versión reciente de Chrome, Edge o Safari.");
  }
  const { getFirstEncodableVideoCodec } = await videoLibrary();
  const codec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1", "vp8"], { width, height });
  if (!codec) throw new Error("Este navegador no tiene un codificador de video disponible.");
  return codec;
}

// A file being written: paint `ctx` and call frame(), once per frame; finish() closes it. `soundLost`: this browser
// cannot encode audio, so the file goes without the mix.
export async function openVideo(o: { codec: VideoCodec; width: number; height: number; fps: number; sound: AudioBuffer | null; best?: boolean }) {
  const lib = await videoLibrary();
  const mp4 = o.codec === "avc";
  const canvas = document.createElement("canvas");
  canvas.width = o.width;
  canvas.height = o.height;
  const output = new lib.Output({
    format: mp4 ? new lib.Mp4OutputFormat({ fastStart: "in-memory" }) : new lib.WebMOutputFormat(),
    target: new lib.BufferTarget(),
  });
  const video = new lib.CanvasSource(canvas, { codec: o.codec, quality: o.best && mp4 ? lib.QUALITY_VERY_HIGH : lib.QUALITY_HIGH });
  output.addVideoTrack(video, { frameRate: o.fps });

  let audio: AudioBufferSource | null = null;
  if (o.sound) {
    const codec = await lib.getFirstEncodableAudioCodec(mp4 ? ["aac", "opus"] : ["opus", "vorbis"], {
      numberOfChannels: o.sound.numberOfChannels,
      sampleRate: o.sound.sampleRate,
    });
    if (codec) {
      audio = new lib.AudioBufferSource({ codec, quality: lib.QUALITY_HIGH });
      output.addAudioTrack(audio);
    }
  }
  await output.start();
  if (audio && o.sound) await audio.add(o.sound);

  let n = 0;
  return {
    ctx: canvas.getContext("2d")!,
    mp4,
    soundLost: Boolean(o.sound && !audio),
    frame: () => video.add(n++ / o.fps, 1 / o.fps),
    finish: async (notes: string[]): Promise<RenderResult> => {
      await output.finalize();
      const mimeType = mp4 ? "video/mp4" : "video/webm";
      return { blob: new Blob([output.target.buffer!], { type: mimeType }), extension: mp4 ? "mp4" : "webm", mimeType, notes };
    },
  };
}

// An explainer: every frame drawn by a pure function of time, at the highest quality the browser allows.
export async function encodeFrames(options: {
  width: number;
  height: number;
  fps?: number;
  duration: number;
  draw: (ctx: CanvasRenderingContext2D, t: number) => void | Promise<void>;
  audio: AudioBuffer | null;
  onProgress: (fraction: number) => void;
}): Promise<RenderResult> {
  const { width, height, duration, draw, audio, onProgress } = options;
  const fps = options.fps ?? 30;
  const file = await openVideo({ codec: await videoCodec(width, height), width, height, fps, sound: audio, best: true });
  const notes: string[] = [];
  if (!file.mp4) notes.push("Este navegador no codifica H.264: salió en WebM.");
  if (file.soundLost) notes.push("El sonido quedó afuera: este navegador no puede codificar audio.");
  const frames = Math.round(duration * fps);
  for (let f = 0; f < frames; f++) {
    await draw(file.ctx, f / fps);
    await file.frame();
    if (f % 15 === 0) onProgress(f / frames);
  }
  const result = await file.finish(notes);
  onProgress(1);
  return result;
}
