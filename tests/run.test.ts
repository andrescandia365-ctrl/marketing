// The runner for the programs the person installed, Demucs and WhisperX (server/run.ts), tried with Node itself.
import test from "node:test";
import assert from "node:assert/strict";
import { run } from "../server/run.ts";

const say = { slow: "tardó demasiado", missing: (why: string) => `no está: ${why}`, failed: (errors: string, code: number | null) => `falló (${code}): ${errors}` };
const node = (code: string, timeoutMs = 20_000) => run(process.execPath, ["-e", code], { cwd: process.cwd(), timeoutMs, say });

test("a program runs to its end, however much it prints", async () => {
  await node("process.stdout.write('x'.repeat(3_000_000))");
});

test("each failure is said in the caller's words", async () => {
  await assert.rejects(node("console.error('se rompió el tema'); process.exit(3)"), /falló \(3\): se rompió el tema/);
  await assert.rejects(run("un-programa-que-no-existe", [], { cwd: process.cwd(), timeoutMs: 5000, say }), /no está: .*ENOENT/);
  await assert.rejects(node("setInterval(() => {}, 1000)", 300), /tardó demasiado/);
});
