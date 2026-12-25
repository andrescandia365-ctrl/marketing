// The rolling logs next to the projects (server/logFile.ts): tokens per request and what images and clips cost.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logFile } from "../server/logFile.ts";

const root = await mkdtemp(join(tmpdir(), "registro-"));
test.after(() => rm(root, { recursive: true, force: true }));
const read = (raw: unknown) => ((raw as { entries?: number[] }).entries ?? []).filter((n) => typeof n === "number");

test("the newest entries are kept, in memory and on disk, and read back after a restart", async () => {
  const file = join(root, "carpeta", ".log.json");
  const log = logFile<number>(file, 200, read);
  await Promise.all(Array.from({ length: 205 }, (_, i) => log.add(i)));
  const list = await log.all();
  assert.equal(list.length, 200);
  assert.deepEqual([list[0], list.at(-1)], [5, 204]);
  await log.saved();
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")).entries, list);
  assert.deepEqual(await logFile<number>(file, 200, read).all(), list);
  assert.deepEqual(await logFile<number>(file, 3, read).all(), [202, 203, 204]);
});

test("one entry can be taken back", async () => {
  const log = logFile<number>(join(root, ".otro.json"), 10, read);
  for (const n of [1, 2, 3]) await log.add(n);
  assert.equal(await log.remove((n) => n === 2), true);
  assert.equal(await log.remove((n) => n === 9), false);
  assert.deepEqual(await log.all(), [1, 3]);
  await log.saved();
});

test("a damaged file, or a folder that cannot be written, never stops the work", async () => {
  const file = join(root, ".roto.json");
  await writeFile(file, "{ no es json");
  const log = logFile<number>(file, 10, read);
  assert.deepEqual(await log.all(), []);
  await log.add(7);
  assert.deepEqual(await log.all(), [7]);
  await log.saved();
  const nowhere = logFile<number>(join(file, "adentro", ".log.json"), 10, read);
  await nowhere.add(1);
  await nowhere.saved();
  assert.deepEqual(await nowhere.all(), [1]);
});
