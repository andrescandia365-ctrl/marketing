// "Conexiones (MCP)" on the server: the app is the MCP client. It signs the person in with the server's own OAuth page
// (dynamic client registration, PKCE, refresh, revoke; the password never reaches the app), keeps the tokens on this
// computer only (PROJECTS_DIR/.conexiones/<id>.json, mode 600), lists the tools and calls them for the Chat. Nothing of
// the connection goes to the browser except its status. MCP_DROPI_URL can point the Dropi preset elsewhere (tests).
import { mkdir, readFile, rm, writeFile, chmod } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { auth, UnauthorizedError, type OAuthClientProvider, type OAuthDiscoveryState } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthClientMetadata, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { MCP_PRESETS, resultText, type McpPermission, type McpPreset, type McpToolInfo } from "../shared/mcp.ts";
import { PROJECTS_DIR } from "./projects.ts";

export class McpError extends Error {}

type Saved = {
  permission: McpPermission;
  allowChanges: boolean;
  redirectUrl?: string;
  client?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  verifier?: string;
  state?: string;
  discovery?: OAuthDiscoveryState;
  connectedAt?: string;
  error?: string;
};

export type ConnectionStatus = {
  id: string;
  name: string;
  where: string;
  connected: boolean;
  permission: McpPermission;
  allowChanges: boolean;
  connectedAt?: string;
  error?: string;
};

const DIR = () => join(PROJECTS_DIR, ".conexiones");
const fileOf = (id: string) => join(DIR(), `${id}.json`);

export function presetOf(id: string): McpPreset {
  const preset = MCP_PRESETS[id];
  if (!preset) throw new McpError("Esa conexión no existe.");
  if (id === "dropi" && process.env.MCP_DROPI_URL) return { ...preset, url: process.env.MCP_DROPI_URL };
  return preset;
}

async function load(id: string): Promise<Saved> {
  try {
    return JSON.parse(await readFile(fileOf(id), "utf8")) as Saved;
  } catch {
    return { permission: "lectura", allowChanges: false };
  }
}

async function store(id: string, saved: Saved): Promise<void> {
  await mkdir(DIR(), { recursive: true, mode: 0o700 });
  await writeFile(fileOf(id), JSON.stringify(saved), { mode: 0o600 });
  await chmod(fileOf(id), 0o600).catch(() => undefined);
}

// The SDK's view of the saved connection. Every change is written at once, so a restart in the middle of a sign-in
// keeps the verifier and the state.
class Provider implements OAuthClientProvider {
  authorizeUrl: URL | null = null;
  constructor(
    private id: string,
    private saved: Saved,
  ) {}
  private save() {
    return store(this.id, this.saved);
  }
  get redirectUrl() {
    return this.saved.redirectUrl;
  }
  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Playbook Studio",
      redirect_uris: this.saved.redirectUrl ? [this.saved.redirectUrl] : [],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }
  async state() {
    this.saved.state = randomBytes(16).toString("hex");
    await this.save();
    return this.saved.state;
  }
  clientInformation() {
    return this.saved.client;
  }
  async saveClientInformation(info: OAuthClientInformationMixed) {
    this.saved.client = info;
    await this.save();
  }
  tokens() {
    return this.saved.tokens;
  }
  async saveTokens(tokens: OAuthTokens) {
    this.saved.tokens = tokens;
    this.saved.error = undefined;
    await this.save();
  }
  redirectToAuthorization(url: URL) {
    this.authorizeUrl = url;
  }
  async saveCodeVerifier(verifier: string) {
    this.saved.verifier = verifier;
    await this.save();
  }
  codeVerifier() {
    if (!this.saved.verifier) throw new McpError("Falta el paso anterior del inicio de sesión: tocá «Conectar» de nuevo.");
    return this.saved.verifier;
  }
  async saveDiscoveryState(state: OAuthDiscoveryState) {
    this.saved.discovery = state;
    await this.save();
  }
  discoveryState() {
    return this.saved.discovery;
  }
  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery") {
    if (scope === "all" || scope === "client") this.saved.client = undefined;
    if (scope === "all" || scope === "tokens") this.saved.tokens = undefined;
    if (scope === "all" || scope === "verifier") this.saved.verifier = undefined;
    if (scope === "all" || scope === "discovery") this.saved.discovery = undefined;
    await this.save();
  }
}

export async function connectionStatus(id: string): Promise<ConnectionStatus> {
  const preset = presetOf(id);
  const saved = await load(id);
  return {
    id,
    name: preset.name,
    where: preset.where,
    connected: Boolean(saved.tokens?.access_token),
    permission: saved.permission,
    allowChanges: saved.allowChanges,
    ...(saved.connectedAt && { connectedAt: saved.connectedAt }),
    ...(saved.error && { error: saved.error }),
  };
}

export async function listConnections(): Promise<ConnectionStatus[]> {
  return Promise.all(Object.keys(MCP_PRESETS).map((id) => connectionStatus(id)));
}

// Step 1 of the sign-in: registers the app with the server when needed and returns the server's own sign-in page.
export async function startConnect(id: string, opts: { permission: McpPermission; allowChanges: boolean; redirectUrl: string }): Promise<string> {
  const preset = presetOf(id);
  const before = await load(id);
  const saved: Saved = {
    permission: opts.permission,
    allowChanges: opts.permission === "lectura" ? false : opts.allowChanges,
    redirectUrl: opts.redirectUrl,
    // A registration made for another address (the dev server vs the built app) is not reused.
    ...(before.client && before.redirectUrl === opts.redirectUrl && { client: before.client }),
    ...(before.discovery && { discovery: before.discovery }),
  };
  await store(id, saved);
  closeClient(id);
  const provider = new Provider(id, saved);
  const scope = preset.scopes[opts.permission] || undefined;
  try {
    const result = await auth(provider, { serverUrl: preset.url, ...(scope && { scope }) });
    if (result === "AUTHORIZED") return "";
  } catch (e) {
    throw new McpError(`${preset.name} no dejó empezar el inicio de sesión: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!provider.authorizeUrl) throw new McpError(`${preset.name} no devolvió su página para iniciar sesión.`);
  return provider.authorizeUrl.toString();
}

// Step 2: the server sent the browser back with a code. The state must be the one this app sent.
export async function finishConnect(id: string, params: { code?: string; state?: string; error?: string; description?: string }): Promise<ConnectionStatus> {
  const preset = presetOf(id);
  const saved = await load(id);
  if (params.error) {
    saved.error =
      params.error === "invalid_scope"
        ? `${preset.name} no aceptó esos permisos. Probá «El permiso general de ${preset.name}» en Modelos → Conexiones.`
        : `${preset.name} no autorizó la conexión (${params.description || params.error}).`;
    await store(id, saved);
    return connectionStatus(id);
  }
  if (!params.code || !params.state || params.state !== saved.state) {
    saved.error = "La respuesta del inicio de sesión no corresponde a este pedido. Tocá «Conectar» de nuevo.";
    await store(id, saved);
    return connectionStatus(id);
  }
  const provider = new Provider(id, saved);
  try {
    await auth(provider, { serverUrl: preset.url, authorizationCode: params.code });
    saved.connectedAt = new Date().toISOString();
    saved.state = undefined;
    saved.verifier = undefined;
    saved.error = undefined;
    await store(id, saved);
  } catch (e) {
    saved.error = `No se pudo terminar el inicio de sesión: ${e instanceof Error ? e.message : String(e)}`;
    await store(id, saved);
  }
  return connectionStatus(id);
}

export async function setAllowChanges(id: string, allowChanges: boolean): Promise<ConnectionStatus> {
  const saved = await load(id);
  saved.allowChanges = saved.permission === "lectura" ? false : allowChanges;
  await store(id, saved);
  return connectionStatus(id);
}

// "Desconectar": the server is asked to revoke the tokens (when it says where), then everything is deleted here.
export async function disconnect(id: string): Promise<{ revoked: boolean }> {
  const saved = await load(id);
  closeClient(id);
  let revoked = false;
  const endpoint = (saved.discovery?.authorizationServerMetadata as { revocation_endpoint?: string } | undefined)?.revocation_endpoint;
  const clientId = (saved.client as { client_id?: string } | undefined)?.client_id;
  for (const [token, hint] of [
    [saved.tokens?.refresh_token, "refresh_token"],
    [saved.tokens?.access_token, "access_token"],
  ] as const) {
    if (!endpoint || !token) continue;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token, token_type_hint: hint, ...(clientId && { client_id: clientId }) }),
      });
      revoked = revoked || res.ok;
    } catch {
      /* offline: the tokens are deleted here anyway */
    }
  }
  await rm(fileOf(id), { force: true });
  return { revoked };
}

// One client per connection, reused for a few minutes.
const clients = new Map<string, { client: Client; at: number }>();
const KEEP_MS = 5 * 60_000;

function closeClient(id: string) {
  const held = clients.get(id);
  clients.delete(id);
  held?.client.close().catch(() => undefined);
}

async function clientFor(id: string): Promise<Client> {
  const held = clients.get(id);
  if (held && Date.now() - held.at < KEEP_MS) return held.client;
  closeClient(id);
  const preset = presetOf(id);
  const saved = await load(id);
  if (!saved.tokens?.access_token) throw new McpError(`${preset.name} no está conectado: conectalo en Modelos → Conexiones.`);
  const provider = new Provider(id, saved);
  const client = new Client({ name: "playbook-studio", version: "1" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(preset.url), { authProvider: provider }));
  } catch (e) {
    if (e instanceof UnauthorizedError) {
      saved.error = `${preset.name} pidió iniciar sesión de nuevo: tocá «Conectar» en Modelos → Conexiones.`;
      saved.tokens = undefined;
      await store(id, saved);
      throw new McpError(saved.error);
    }
    throw new McpError(`No me pude conectar con ${preset.name}: ${e instanceof Error ? e.message : String(e)}`);
  }
  clients.set(id, { client, at: Date.now() });
  return client;
}

export async function listTools(id: string): Promise<McpToolInfo[]> {
  const run = async () => (await (await clientFor(id)).listTools()).tools as McpToolInfo[];
  try {
    return await run();
  } catch (e) {
    if (e instanceof McpError) throw e;
    closeClient(id);
    return run();
  }
}

export async function callTool(id: string, name: string, args: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  const run = async () => (await clientFor(id)).callTool({ name, arguments: args }, undefined, { timeout: 60_000 });
  let result;
  try {
    result = await run();
  } catch (e) {
    if (e instanceof McpError) return { text: e.message, isError: true };
    closeClient(id);
    try {
      result = await run();
    } catch (again) {
      return { text: `La consulta falló: ${again instanceof Error ? again.message : String(again)}`, isError: true };
    }
  }
  const shaped = result as { content?: { type: string; text?: string }[]; structuredContent?: unknown; isError?: boolean };
  return { text: resultText(shaped), isError: Boolean(shaped.isError) };
}

// The connection's settings for a chat turn (no tokens).
export async function connectionSettings(id: string): Promise<{ connected: boolean; allowChanges: boolean; name: string }> {
  const status = await connectionStatus(id);
  return { connected: status.connected, allowChanges: status.allowChanges, name: status.name };
}

// Closes every open connection (tests, and a clean shutdown).
export async function closeConnections(): Promise<void> {
  const held = [...clients.values()];
  clients.clear();
  await Promise.all(held.map((h) => h.client.close().catch(() => undefined)));
}
