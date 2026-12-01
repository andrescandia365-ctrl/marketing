// A stand-in for Dropi on this computer: its OAuth pages (discovery, registration, token, revoke) and an MCP server with
// one read tool and one write tool. Used by tests/mcp.test.ts and tests/chatTools.test.ts.
import type { IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

export const seen = { register: [] as Record<string, unknown>[], token: [] as Record<string, string>[], revoke: [] as Record<string, string>[], authorize: "", created: [] as string[] };
export const TOKEN = "tok-123";

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((ok) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => ok(b));
  });
}

export function fakeDropi(base: () => string) {
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", base());
    const json = (code: number, body: unknown) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (url.pathname.startsWith("/.well-known/oauth-protected-resource")) {
      return json(200, { resource: `${base()}/mcp`, authorization_servers: [base()], scopes_supported: ["mcp"], bearer_methods_supported: ["header"] });
    }
    if (url.pathname === "/.well-known/oauth-authorization-server") {
      return json(200, {
        issuer: base(),
        authorization_endpoint: `${base()}/login/authorize`,
        token_endpoint: `${base()}/oauth/token`,
        registration_endpoint: `${base()}/oauth/register`,
        revocation_endpoint: `${base()}/oauth/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
        scopes_supported: ["read:inventory", "read:orders", "write:orders"],
      });
    }
    if (url.pathname === "/oauth/register") {
      const body = JSON.parse(await readBody(req));
      seen.register.push(body);
      return json(201, { ...body, client_id: "client-1" });
    }
    if (url.pathname === "/oauth/token") {
      const body = Object.fromEntries(new URLSearchParams(await readBody(req)));
      seen.token.push(body);
      if (body.code !== "code-ok") return json(400, { error: "invalid_grant" });
      return json(200, { access_token: TOKEN, token_type: "Bearer", refresh_token: "ref-1", expires_in: 3600 });
    }
    if (url.pathname === "/oauth/revoke") {
      seen.revoke.push(Object.fromEntries(new URLSearchParams(await readBody(req))));
      res.writeHead(200);
      return res.end();
    }
    if (url.pathname === "/mcp") {
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { "www-authenticate": `Bearer resource_metadata="${base()}/.well-known/oauth-protected-resource/mcp"` });
        return res.end("no bearer token");
      }
      const server = new McpServer({ name: "fake-dropi", version: "1" });
      server.registerTool(
        "get_orders",
        { description: "Lista pedidos", inputSchema: { days: z.number() }, annotations: { readOnlyHint: true } },
        async ({ days }) => ({ content: [{ type: "text", text: `3 pedidos en ${days} días: 2 entregados, 1 devuelto.` }] }),
      );
      server.registerTool("create_order", { description: "Crea un pedido", inputSchema: { product: z.string() } }, async ({ product }) => {
        seen.created.push(product);
        return { content: [{ type: "text", text: `pedido creado: ${product}` }] };
      });
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      const body = req.method === "POST" ? JSON.parse(await readBody(req)) : undefined;
      await transport.handleRequest(req, res, body);
      return;
    }
    res.writeHead(404);
    res.end();
  });
}

