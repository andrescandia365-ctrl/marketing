// The Chat consulting Dropi: a stand-in Claude asks for a read tool, the app calls the stand-in Dropi and answers with its
// result; a tool that changes something waits for the person's confirmation (a no leaves Dropi untouched, a yes runs
// it); the consultations are kept with the reply.
import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fakeDropi, seen } from "./fixtures/fakeDropi.ts";

type Sent = { tools?: { name: string }[]; system: { text: string }[]; messages: { role: string; content: unknown }[] };
const sent: Sent[] = [];
let replies: object[][] = [];

const sse = (events: object[]) => events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const start = () => ({
  type: "message_start",
  message: { id: "msg_1", type: "message", role: "assistant", model: "claude-sonnet-5-5", content: [], stop_reason: null, usage: { input_tokens: 50, output_tokens: 0 } },
});
const end = (stop: string) => [{ type: "message_delta", delta: { stop_reason: stop }, usage: { output_tokens: 10 } }, { type: "message_stop" }];
const asks = (id: string, name: string, input: object) => [
  start(),
  { type: "content_block_start", index: 0, content_block: { type: "tool_use", id, name, input: {} } },
  { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify(input) } },
  { type: "content_block_stop", index: 0 },
  ...end("tool_use"),
];
const says = (text: string) => [
  start(),
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
  { type: "content_block_stop", index: 0 },
  ...end("end_turn"),
];

const claude = createServer(async (req: IncomingMessage, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  sent.push(JSON.parse(body));
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(sse(replies.shift() ?? says("(sin más)")));
});

let base = "";
const dropi = fakeDropi(() => base);
let chat: typeof import("../server/chat.ts");

before(async () => {
  await new Promise<void>((ok) => dropi.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(dropi.address() as { port: number }).port}`;
  await new Promise<void>((ok) => claude.listen(0, "127.0.0.1", ok));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(claude.address() as { port: number }).port}`;
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  process.env.PROJECTS_DIR = mkdtempSync(join(tmpdir(), "chattools-"));
  process.env.MCP_DROPI_URL = `${base}/mcp`;
  const mcp = await import("../server/mcp.ts");
  const url = new URL(await mcp.startConnect("dropi", { permission: "cambios", allowChanges: true, redirectUrl: "http://localhost:5173/api/conexiones/dropi/callback" }));
  await mcp.finishConnect("dropi", { code: "code-ok", state: url.searchParams.get("state") ?? "" });
  await mcp.setAllowChanges("dropi", true);
  chat = await import("../server/chat.ts");
});
after(async () => {
  await (await import("../server/mcp.ts")).closeConnections();
  dropi.closeAllConnections();
  claude.closeAllConnections();
  dropi.close();
  claude.close();
});

const request = (text: string) => ({ model: "claude-sonnet-5-5" as const, effort: "low" as const, skills: [], web: false, connections: ["dropi" as const], messages: [{ role: "user" as const, text, images: [] }] });

test("a read tool runs at once; a change waits for the person, and a no leaves Dropi untouched", async () => {
  sent.length = 0;
  replies = [asks("tu_1", "dropi__get_orders", { days: 30 }), asks("tu_2", "dropi__create_order", { product: "Especiero" }), says("Listo.")];
  const lines: Record<string, unknown>[] = [];
  await chat.chatTurn(request("¿Cuántos pedidos tuve y creá uno de prueba?"), (line) => {
    const l = line as Record<string, unknown>;
    lines.push(l);
    if (l.t === "confirm") setTimeout(() => chat.confirmCall(String(l.id), false), 10);
  });
  assert.deepEqual(
    sent[0].tools?.map((t) => t.name),
    ["dropi__get_orders", "dropi__create_order"],
  );
  assert.match(sent[0].system.at(-1)!.text, /cada una|confirmación/);
  const firstResult = (sent[1].messages.at(-1)!.content as { type: string; content: string; is_error?: boolean }[])[0];
  assert.equal(firstResult.content, "3 pedidos en 30 días: 2 entregados, 1 devuelto.");
  assert.equal(firstResult.is_error, undefined);
  const secondResult = (sent[2].messages.at(-1)!.content as { content: string; is_error?: boolean }[])[0];
  assert.equal(secondResult.is_error, true);
  assert.match(secondResult.content, /no lo autorizó/);
  assert.deepEqual(seen.created, []);
  assert.deepEqual(
    lines.filter((l) => l.t === "tool").map((l) => [l.line, l.ok, l.refused ?? false]),
    [
      ["Dropi: get_orders (days: 30)", true, false],
      ["Dropi: create_order (product: Especiero)", false, true],
    ],
  );
  const done = lines.find((l) => l.t === "done") as { text: string };
  assert.match(done.text, /Listo\.\n\n\(Consultas: Dropi: get_orders\)$/);
});

test("a yes runs the change", async () => {
  sent.length = 0;
  replies = [asks("tu_3", "dropi__create_order", { product: "Lámpara" }), says("Creado.")];
  await chat.chatTurn(request("Creá el pedido de la lámpara"), (line) => {
    const l = line as Record<string, unknown>;
    if (l.t === "confirm") setTimeout(() => chat.confirmCall(String(l.id), true), 10);
  });
  assert.deepEqual(seen.created, ["Lámpara"]);
  const result = (sent[1].messages.at(-1)!.content as { content: string }[])[0];
  assert.equal(result.content, "pedido creado: Lámpara");
});

test("with the connection off nothing is offered, and an unknown answer id is ignored", async () => {
  sent.length = 0;
  replies = [says("Hola.")];
  await chat.chatTurn({ ...request("hola"), connections: [] }, () => undefined);
  assert.equal(sent[0].tools, undefined);
  assert.equal(chat.confirmCall("no-existe-1234", true), false);
});
