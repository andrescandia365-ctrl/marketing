// What the explainer's drawing keeps between frames (src/lib/motion.ts: the timed scenes, the world's tones and the
// shapes of each scene's place) never shows: a frame is the same drawn in order, alone or after any other, and what
// was kept is worked out again when the script, the world or a font changes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoMotion } from "../server/demo.ts";
import { EMPTY_BRIEF } from "../shared/example.ts";
import type { MotionScript } from "../shared/motion.ts";
import { DEFAULT_BRAND } from "../shared/series.ts";
import { drawMotionFrame, scriptDuration, timedScenes, type MotionWorld } from "../src/lib/motion.ts";

// A context that writes down everything it is asked to do. `wide`: how wide a letter is, for the size of the font.
function recorder(wide = 0.5) {
  const log: string[] = [];
  let measured = 0;
  const state: Record<string, unknown> = { font: "10px sans" };
  const ctx = new Proxy(state, {
    get: (o, k: string) => {
      if (k === "measureText")
        return (text: string) => {
          measured++;
          return { width: text.length * Number(/([\d.]+)px/.exec(String(o.font))![1]) * wide };
        };
      if (k in o) return o[k];
      return (...args: unknown[]) => void log.push(`${k}(${args.map((a) => (typeof a === "object" ? "·" : a)).join(",")})`);
    },
    set: (o, k: string, v) => {
      o[k] = v;
      log.push(`${k}=${String(v)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, log, measured: () => measured };
}

const script = demoMotion({ ...EMPTY_BRIEF, series: "iman", piece: "explainer", tone: "warm" }, null);
const world: MotionWorld = { brand: DEFAULT_BRAND, assets: {}, logo: null, beats: [], seed: 7, disclosure: "Algunas imágenes están hechas con IA" };
// What frame t paints. Laying a scene out for its place only measures words (save, font, restore): that is what is kept,
// so it is left out of the comparison.
const frame = (t: number, s: MotionScript, w = world, wide = 0.5, [fw, fh] = [1080, 1920]) => {
  const r = recorder(wide);
  drawMotionFrame(r.ctx, fw, fh, t, s, w);
  return r.log.join("\n").replace(/save\(\)\nfont=[^\n]*\nrestore\(\)\n?/g, "");
};
// The same script with nothing kept for it.
const fresh = () => structuredClone(script);
const times = Array.from({ length: Math.floor(scriptDuration(script) / 0.35) }, (_, i) => i * 0.35);

test("the sample sits in an illustrated place, so there is something to keep", () => {
  assert.equal(script.world, "store");
  assert.ok(times.length > 60);
});

test("a frame is the same drawn in order, in any order, or alone", () => {
  const alone = new Map(times.map((t) => [t, frame(t, fresh())]));
  for (const t of times) assert.equal(frame(t, script), alone.get(t), `in order, second ${t.toFixed(2)}`);
  const shuffled = times.map((t, i) => [(i * 7919) % times.length, t]).sort((a, b) => a[0] - b[0]);
  for (const [, t] of shuffled) assert.equal(frame(t, script), alone.get(t), `out of order, second ${t.toFixed(2)}`);
});

test("two sizes of the same piece do not mix: the preview and the horizontal version", () => {
  const sizes = [[1080, 1920], [1920, 1080], [360, 640]] as [number, number][];
  for (const t of [1, 5, 12, 20]) for (const size of sizes) assert.equal(frame(t, script, world, 0.5, size), frame(t, fresh(), world, 0.5, size), `${size} at ${t}`);
});

test("a font that finishes loading, another brand, another notice or an edit are measured again", () => {
  const t = 5;
  assert.equal(frame(t, script, world, 0.62), frame(t, fresh(), world, 0.62), "the words got wider");
  assert.equal(frame(t, script), frame(t, fresh()), "and back");
  for (const other of [{ ...world, disclosure: "" }, { ...world, brand: { ...DEFAULT_BRAND, bg: "#fafafa", text: "#101010" } }, { ...world, seed: 8 }])
    assert.equal(frame(t, script, other), frame(t, fresh(), other));
  const edited: MotionScript = { ...script, scenes: script.scenes.map((s) => ({ ...s, title: `${s.title} y algo más que decir`, voice: "" })) };
  assert.equal(frame(t, edited), frame(t, structuredClone(edited)));
});

test("a scene is laid out for its place once, not on every frame", () => {
  const s = fresh();
  const cost = (t: number) => {
    const r = recorder();
    drawMotionFrame(r.ctx, 1080, 1920, t, s, world);
    return r.measured();
  };
  const scene = timedScenes(s.scenes).find((x) => x.template === "slots")!;
  const first = cost(scene.start + 1.5);
  const second = cost(scene.start + 1.5);
  assert.ok(second < first, `${second} measures against ${first}`);
  assert.equal(timedScenes(s.scenes), timedScenes(s.scenes));
});
