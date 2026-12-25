// What a writer request sends to Claude, against a stand-in for its API on this computer: the engine and the series are
// cached apart, so another series reuses the first part and the next request about the same piece reads both again.
import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { z } from "zod";

type Sent = { system: { text: string; cache_control?: { type: string } }[]; messages: { content: string }[] };
const sent: Sent[] = [];
let answer: object = {};

const server = createServer(async (req: IncomingMessage, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  sent.push(JSON.parse(body));
  const events = [
    { type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0, cache_read_input_tokens: 90 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: JSON.stringify(answer) } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 20 } },
    { type: "message_stop" },
  ];
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""));
});

let app: typeof import("../server/claude.ts");
before(async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address() as { port: number };
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`;
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  process.env.PROJECTS_DIR = mkdtempSync(join(tmpdir(), "escritor-"));
  app = await import("../server/claude.ts");
});
after(() => server.close());

test("the engine and the last block of the series are cached, nothing in between", async () => {
  answer = { ok: true };
  const who = app.currentWriter()!;
  const ask = (system: string[]) => app.askWith(who, system, "Hola", z.object({ ok: z.boolean() }));
  assert.deepEqual(await ask(["engine", "series", "screens", "tool"]), { ok: true });
  assert.deepEqual(await ask(["only one"]), { ok: true });
  const cached = sent.map((s) => s.system.map((b) => b.cache_control?.type ?? "-"));
  assert.deepEqual(cached, [["ephemeral", "-", "-", "ephemeral"], ["ephemeral"]]);
});
