// "Charlar con Claude" on the server: the conversations saved in PROJECTS_DIR/.chats/<id>.json, and one reply
// streamed back as NDJSON lines ({"t":"text","d":...}, then {"t":"done",...} or {"t":"error",...}). The answer is
// saved with the conversation when it ends, with what it cost by the chat's price table.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import {
  CHAT_BASE,
  ChatFileSchema,
  DEFAULT_CHAT_MODEL,
  chatCost,
  chatSystem,
  chatTitle,
  newChatId,
  sourcesText,
  toClaudeMessages,
  type ChatFile,
  type ChatRequest,
  type ChatSummary,
  WEB_SEARCH_USD,
} from "../shared/chat.ts";
import { chatClaude } from "./claude.ts";
import { callTool, connectionSettings, listTools, McpError } from "./mcp.ts";
import { callLine, connectionRules, MCP_MAX_CALLS, offeredTools } from "../shared/mcp.ts";
import { dropiProductPrompt } from "../shared/productCampaign.ts";
import { PROJECTS_DIR } from "./projects.ts";
import { loadSkills } from "./skills.ts";

const DIR = join(PROJECTS_DIR, ".chats");
const file = (id: string) => join(DIR, `${id}.json`);

export async function listChats(): Promise<ChatSummary[]> {
  let names: string[] = [];
  try {
    names = (await readdir(DIR)).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const out: ChatSummary[] = [];
  for (const name of names) {
    const chat = await readChat(name.replace(/\.json$/, ""));
    if (chat) out.push({ id: chat.id, title: chat.title, updated: chat.updated, skills: chat.skills, usd: chat.usd });
  }
  return out.sort((a, b) => b.updated.localeCompare(a.updated));
}

export async function readChat(id: string): Promise<ChatFile | null> {
  try {
    const parsed = ChatFileSchema.safeParse(JSON.parse(await readFile(file(id), "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function deleteChat(id: string): Promise<boolean> {
  try {
    await rm(file(id));
    return true;
  } catch {
    return false;
  }
}

async function saveChat(chat: ChatFile): Promise<void> {
  await mkdir(DIR, { recursive: true });
  await writeFile(file(chat.id), JSON.stringify(chat));
}

// A tool that changes something (create or cancel an order…) waits for the person's yes: the stream says what it wants
// to do ({t:"confirm"}) and POST /api/chat/confirm answers. No answer in 5 minutes, or the reply stopped, is a no.
const pending = new Map<string, (ok: boolean) => void>();
export function confirmCall(id: string, ok: boolean): boolean {
  const resolve = pending.get(id);
  if (!resolve) return false;
  pending.delete(id);
  resolve(ok);
  return true;
}
function askFirst(write: (line: object) => void, line: string, signal?: AbortSignal): Promise<boolean> {
  const id = randomBytes(8).toString("hex");
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      pending.delete(id);
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), 5 * 60_000);
    signal?.addEventListener("abort", () => done(false), { once: true });
    pending.set(id, done);
    write({ t: "confirm", id, line });
  });
}

// The switched-on connections for a turn: their rules for the system prompt and the tools Claude may ask for. A
// connection that is off or failing is said once in the stream and left out.
async function turnTools(req: ChatRequest, write: (line: object) => void, signal?: AbortSignal) {
  const rules: string[] = [];
  const defs: { name: string; description: string; input_schema: Record<string, unknown> }[] = [];
  const route = new Map<string, { id: string; name: string; serverName: string; changes: boolean }>();
  for (const id of req.connections) {
    const settings = await connectionSettings(id);
    if (!settings.connected) {
      write({ t: "notice", text: `${settings.name} no está conectado: conectalo en Modelos → Conexiones.` });
      continue;
    }
    try {
      const tools = offeredTools(id, await listTools(id), settings.allowChanges);
      for (const t of tools) {
        defs.push({ name: t.claudeName, description: t.description, input_schema: t.inputSchema });
        route.set(t.claudeName, { id, name: settings.name, serverName: t.serverName, changes: t.changes });
      }
      rules.push(connectionRules(settings.name, settings.allowChanges));
    } catch (e) {
      write({ t: "notice", text: e instanceof McpError ? e.message : `No me pude conectar con ${settings.name}.` });
    }
  }
  const used: string[] = [];
  const run = async (name: string, input: Record<string, unknown>) => {
    const target = route.get(name);
    if (!target) return { text: "Esa herramienta no existe.", isError: true };
    const line = callLine(target.name, target.serverName, input);
    if (target.changes && !(await askFirst(write, line, signal))) {
      write({ t: "tool", line, ok: false, refused: true });
      return { text: "La persona no lo autorizó. No se hizo nada.", isError: true };
    }
    const result = await callTool(target.id, target.serverName, input);
    used.push(`${target.name}: ${target.serverName}`);
    write({ t: "tool", line, ok: !result.isError });
    return result;
  };
  return { rules, tools: defs.length ? { defs, run, max: MCP_MAX_CALLS } : undefined, used };
}

// The calls of a reply, kept with it so a later message knows what was consulted.
function usedNote(used: string[]): string {
  if (!used.length) return "";
  const counts = new Map<string, number>();
  for (const u of used) counts.set(u, (counts.get(u) ?? 0) + 1);
  return `\n\n(Consultas: ${[...counts].map(([u, n]) => (n > 1 ? `${u} ×${n}` : u)).join(", ")})`;
}

// One turn: the reply streams to `write` as it comes; the whole conversation is saved at the end (also when the
// reply failed, so the person's message is not lost).
export async function chatTurn(req: ChatRequest, write: (line: object) => void, signal?: AbortSignal): Promise<void> {
  const id = req.id ?? newChatId(new Date(), randomBytes(4).toString("hex"));
  const before = req.id ? await readChat(req.id) : null;
  const skills = await loadSkills(req.skills);
  const base: ChatFile = {
    id,
    title: before?.title ?? chatTitle(req.messages),
    updated: new Date().toISOString(),
    model: req.model,
    effort: req.effort,
    skills: skills.map((s) => s.id),
    web: req.web,
    connections: req.connections,
    messages: req.messages,
    usd: before?.usd ?? 0,
  };
  write({ t: "start", id, skills: base.skills });
  try {
    const conn = await turnTools(req, write, signal);
    const reply = await chatClaude({
      model: req.model,
      effort: req.effort,
      system: [...chatSystem(skills, req.web), ...conn.rules],
      ...(conn.tools && { clientTools: conn.tools }),
      messages: toClaudeMessages(req.messages),
      web: req.web,
      onText: (d) => write({ t: "text", d }),
      onSearch: (q) => write({ t: "search", q }),
      signal,
    });
    const usd = reply.tokens ? chatCost(req.model, reply.tokens, reply.searches) : reply.searches * WEB_SEARCH_USD;
    const note =
      reply.stop === "refusal"
        ? "\n\n(Claude no quiso responder esto. Reformulalo.)"
        : reply.stop === "max_tokens"
          ? "\n\n(La respuesta se cortó por larga: pedile que siga.)"
          : "";
    const text = reply.text + sourcesText(reply.sources) + usedNote(conn.used) + note;
    await saveChat({ ...base, messages: [...req.messages, { role: "assistant", text, images: [] }], usd: base.usd + usd });
    write({ t: "done", id, text, model: reply.model, usd, tokens: reply.tokens, stop: reply.stop, searches: reply.searches });
  } catch (e) {
    await saveChat(base).catch(() => undefined);
    write({ t: "error", id, error: e instanceof Error ? e.message : String(e) });
  }
}

// «Traer de Dropi» (De producto a campaña): Claude looks the product up in the account with the read tools only, and
// its answer (the product's own data, as text) fills the box. Changes are never offered here.
export async function dropiProductText(query: string): Promise<{ text: string; calls: number }> {
  const settings = await connectionSettings("dropi");
  if (!settings.connected) throw new McpError("Dropi no está conectado: conectalo en Modelos → Conexiones.");
  const tools = offeredTools("dropi", await listTools("dropi"), false);
  if (!tools.length) throw new McpError("Dropi no ofrece herramientas para leer productos.");
  const route = new Map(tools.map((t) => [t.claudeName, t.serverName]));
  const reply = await chatClaude({
    model: DEFAULT_CHAT_MODEL,
    effort: "low",
    system: [CHAT_BASE, connectionRules(settings.name, false)],
    messages: [{ role: "user", content: dropiProductPrompt(query) }],
    clientTools: {
      defs: tools.map((t) => ({ name: t.claudeName, description: t.description, input_schema: t.inputSchema })),
      run: (name, input) => {
        const server = route.get(name);
        return server ? callTool("dropi", server, input) : Promise.resolve({ text: "Esa herramienta no existe.", isError: true });
      },
      max: MCP_MAX_CALLS,
    },
    onText: () => undefined,
  });
  return { text: reply.text.trim(), calls: reply.calls };
}
