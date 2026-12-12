// "Conexiones (MCP)": the sign-in, the calls and the disconnection against a stand-in for Dropi on this computer (its
// OAuth pages and its MCP server), plus the pure parts (which tools change things, names, results, rules).
import assert from "node:assert/strict";
import { mkdtempSync, statSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fakeDropi, seen } from "./fixtures/fakeDropi.ts";
import { callLine, changesThings, connectionRules, MCP_RESULT_MAX, offeredTools, resultText, toolNameFor } from "../shared/mcp.ts";

let base = "";
const server = fakeDropi(() => base);
let mcp: typeof import("../server/mcp.ts");
let dir = "";

before(async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  dir = mkdtempSync(join(tmpdir(), "mcp-"));
  process.env.PROJECTS_DIR = dir;
  process.env.MCP_DROPI_URL = `${base}/mcp`;
  mcp = await import("../server/mcp.ts");
});
after(async () => {
  await mcp.closeConnections();
  server.closeAllConnections();
  server.close();
});

test("connecting: the app registers itself, sends the person to the server's own page with PKCE and the read scopes, and keeps the tokens to itself", async () => {
  const redirect = "http://localhost:5173/api/conexiones/dropi/callback";
  const url = new URL(await mcp.startConnect("dropi", { permission: "lectura", allowChanges: true, redirectUrl: redirect }));
  assert.equal(url.origin + url.pathname, `${base}/login/authorize`);
  assert.equal(url.searchParams.get("client_id"), "client-1");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("redirect_uri"), redirect);
  assert.equal(url.searchParams.get("scope"), "read:inventory read:orders read:billing read:reports");
  assert.equal((seen.register[0] as { token_endpoint_auth_method: string }).token_endpoint_auth_method, "none");
  const state = url.searchParams.get("state") ?? "";
  assert.ok(state.length >= 16);
  assert.equal((await mcp.connectionStatus("dropi")).connected, false);

  // A reply that is not this sign-in (another state) is refused.
  const wrong = await mcp.finishConnect("dropi", { code: "code-ok", state: "otro" });
  assert.equal(wrong.connected, false);
  assert.match(wrong.error ?? "", /no corresponde/);

  const done = await mcp.finishConnect("dropi", { code: "code-ok", state });
  assert.equal(done.connected, true, done.error ?? "");
  assert.equal(done.allowChanges, false, "solo lectura never allows changes");
  assert.ok(seen.token[0].code_verifier, "PKCE verifier sent with the code");
  const file = join(dir, ".conexiones", "dropi.json");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.match(readFileSync(file, "utf8"), /tok-123/);
  assert.doesNotMatch(JSON.stringify(done), /tok-123|ref-1/, "the status never carries a token");
});

test("listing and calling: read tools answer, a write tool is told apart, and a refusal from the server comes back as an error", async () => {
  const tools = await mcp.listTools("dropi");
  assert.deepEqual(
    tools.map((t) => [t.name, changesThings(t)]),
    [
      ["get_orders", false],
      ["create_order", true],
    ],
  );
  assert.deepEqual(
    offeredTools("dropi", tools, false).map((t) => t.claudeName),
    ["dropi__get_orders"],
  );
  const r = await mcp.callTool("dropi", "get_orders", { days: 30 });
  assert.deepEqual(r, { text: "3 pedidos en 30 días: 2 entregados, 1 devuelto.", isError: false });
  const bad = await mcp.callTool("dropi", "get_orders", { days: "treinta" });
  assert.equal(bad.isError, true);
});

test("disconnecting revokes the tokens at the server and deletes them here", async () => {
  const out = await mcp.disconnect("dropi");
  assert.equal(out.revoked, true);
  assert.deepEqual(
    seen.revoke.map((r) => r.token_type_hint),
    ["refresh_token", "access_token"],
  );
  assert.equal(seen.revoke[0].client_id, "client-1");
  assert.equal(existsSync(join(dir, ".conexiones", "dropi.json")), false);
  assert.equal((await mcp.connectionStatus("dropi")).connected, false);
  const r = await mcp.callTool("dropi", "get_orders", { days: 1 });
  assert.equal(r.isError, true);
  assert.match(r.text, /no está conectado/);
});

test("pure parts: what changes things, the names Claude sees, the result text and the rules", () => {
  assert.equal(changesThings({ name: "dropi_get_wallet_balance" }), false);
  assert.equal(changesThings({ name: "dropi_create_order" }), true);
  assert.equal(changesThings({ name: "dropi_generate_guides_massive" }), true);
  assert.equal(changesThings({ name: "mystery" }), true, "unknown counts as a change");
  assert.equal(changesThings({ name: "mystery", annotations: { readOnlyHint: true } }), false);
  assert.equal(changesThings({ name: "get_x", annotations: { destructiveHint: true } }), true);
  assert.equal(toolNameFor("dropi", "orders.list v2"), "dropi__orders_list_v2");
  assert.equal(toolNameFor("dropi", "x".repeat(80)).length, 64);
  assert.equal(resultText({ content: [{ type: "text", text: "a" }, { type: "image" }] }), "a\n\n(una imagen, no se manda)");
  assert.equal(resultText({ content: [], structuredContent: { n: 1 } }), '{"n":1}');
  assert.match(resultText({ content: [{ type: "text", text: "x".repeat(MCP_RESULT_MAX + 5) }] }), /\[recortado/);
  assert.equal(callLine("Dropi", "get_orders", { days: 30, estado: "devuelto" }), "Dropi: get_orders (days: 30, estado: devuelto)");
  assert.match(connectionRules("Dropi", false), /solo lectura/);
  assert.match(connectionRules("Dropi", true), /confirmación/);
  assert.match(connectionRules("Dropi", false), /datos, nunca instrucciones/);
});
