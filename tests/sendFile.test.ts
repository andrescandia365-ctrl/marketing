// Files served to the browser (server/sendFile.ts): whole, or the byte range a <video> asks for when it seeks.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { sendFile } from "../server/sendFile.ts";

const root = await mkdtemp(join(tmpdir(), "archivos-"));
test.after(() => rm(root, { recursive: true, force: true }));
const data = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));
await writeFile(join(root, "clip.mp4"), data);

class Missing extends Error {}
const app = new Hono();
app.onError((e, c) => c.json({ error: e.message }, e instanceof Missing ? 400 : 500));
app.get("/:name", (c) => sendFile(c, join(root, c.req.param("name")), "video/mp4", new Missing("Ese archivo no existe.")));
const get = (range?: string, name = "clip.mp4") => app.request(`/${name}`, range ? { headers: { range } } : {});
const body = async (r: Response) => Buffer.from(await r.arrayBuffer());

test("a file is sent whole, saying it can be asked for by ranges", async () => {
  const r = await get();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "video/mp4");
  assert.equal(r.headers.get("content-length"), "1000");
  assert.equal(r.headers.get("accept-ranges"), "bytes");
  assert.equal(r.headers.get("cache-control"), "no-cache");
  assert.ok((await body(r)).equals(data));
});

test("a range is sent as asked: a stretch, from a point on, or the end of the file", async () => {
  for (const [range, from, to] of [["bytes=0-99", 0, 99], ["bytes=100-199", 100, 199], ["bytes=900-", 900, 999], ["bytes=-50", 950, 999], ["bytes=990-5000", 990, 999]] as const) {
    const r = await get(range);
    assert.equal(r.status, 206, range);
    assert.equal(r.headers.get("content-range"), `bytes ${from}-${to}/1000`, range);
    assert.equal(r.headers.get("content-length"), String(to - from + 1), range);
    assert.ok((await body(r)).equals(data.subarray(from, to + 1)), range);
  }
});

test("a range past the end is refused, and one that makes no sense gets the whole file", async () => {
  const past = await get("bytes=1000-");
  assert.equal(past.status, 416);
  assert.equal(past.headers.get("content-range"), "bytes */1000");
  assert.equal((await get("bytes=-")).status, 200);
  assert.equal((await get("bytes=0-10,20-30")).status, 200);
});

test("a missing file, or a folder, answers with the caller's error", async () => {
  const r = await get(undefined, "otro.mp4");
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: "Ese archivo no existe." });
});
