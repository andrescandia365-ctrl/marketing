// The preview's smooth clock over a media element (src/lib/playClock.ts): continuous between readings, never
// backwards while playing, follows a seek.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mediaClock, repaintGate } from "../src/lib/playClock.ts";

test("between coarse readings the clock keeps moving, and never goes back", (t) => {
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  const el = { currentTime: 0, paused: false, seeking: false, ended: false, readyState: 4, playbackRate: 1 } as unknown as HTMLMediaElement;
  const clock = mediaClock();
  const out: number[] = [];
  for (let frame = 0; frame < 60; frame++) {
    now += 1000 / 60;
    // The element only updates every 250 ms, and a little behind.
    if (frame % 15 === 0) (el as { currentTime: number }).currentTime = Math.max(0, (now - 1000) / 1000 - 0.01);
    out.push(clock(el));
  }
  for (let i = 1; i < out.length; i++) assert.ok(out[i] >= out[i - 1], `went back at frame ${i}`);
  const repeated = out.slice(1).filter((v, i) => v === out[i]).length;
  assert.ok(repeated < 5, `${repeated} frames did not move`);
  // A seek backwards is followed.
  (el as { currentTime: number }).currentTime = 0.2;
  now += 16;
  assert.ok(clock(el) < 0.3);
});

test("a stopped preview paints again only when something changed, or a quarter of a second later", () => {
  const paint = repaintGate();
  const selection = { sceneId: "a", key: "title" };
  assert.equal(paint(0, false, [1.5, null]), true, "the first frame");
  assert.equal(paint(16, false, [1.5, null]), false, "nothing changed");
  assert.equal(paint(32, false, [1.6, null]), true, "another second");
  assert.equal(paint(48, false, [1.6, selection]), true, "another selection");
  assert.equal(paint(64, false, [1.6, selection]), false);
  assert.equal(paint(299, false, [1.6, selection]), true, "what arrived on its own shows within a quarter of a second");
  assert.equal(paint(315, false, [1.6, selection]), false);
  // Playing, every frame is painted even if the clock did not move.
  assert.deepEqual([331, 347, 363].map((now) => paint(now, true, [1.6, selection])), [true, true, true]);
});
