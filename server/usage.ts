// The rolling log of writer requests and their tokens ("Modelos → Tokens por pedido"), in PROJECTS_DIR/.tokens.json.
// Which kind of request it was comes from the route that asked (`usageScope`, set by a middleware in index.ts), so the
// writer functions need no extra argument.
import { AsyncLocalStorage } from "node:async_hooks";
import { join } from "node:path";
import { logFile } from "./logFile.ts";
import { PROJECTS_DIR } from "./projects.ts";
import { USAGE_LOG_MAX, addTokens, readUsageLog, usageAverages, type Tokens, type UsageEntry } from "../shared/usage.ts";

export const usageScope = new AsyncLocalStorage<{ kind: string }>();

const log = logFile<UsageEntry>(join(PROJECTS_DIR, ".tokens.json"), USAGE_LOG_MAX, readUsageLog);

// One writer request: the provider calls `add` with each reply's usage (a retry adds again), then `done` records it.
export function meter(provider: string, model: string) {
  let tokens: Tokens | null = null;
  let cost: number | undefined;
  let calls = 0;
  const kind = usageScope.getStore()?.kind ?? "Otro";
  return {
    // `served`: the model that really answered (a fallback may differ from the one asked).
    add(t: Tokens | null, c?: number, served?: string) {
      calls++;
      tokens = addTokens(tokens, t);
      if (c !== undefined) cost = (cost ?? 0) + c;
      if (served) model = served;
    },
    async done(ok: boolean): Promise<void> {
      // Nothing came back at all (no connection): nothing was spent that the provider told us of.
      if (!calls) return;
      const entry: UsageEntry = { at: new Date().toISOString(), kind, provider, model, tokens, ...(cost !== undefined && { cost }), calls, ok };
      await log.add(entry);
    },
  };
}

export async function usageView(): Promise<{ entries: UsageEntry[]; averages: ReturnType<typeof usageAverages> }> {
  const entries = await log.all();
  return { entries: [...entries].reverse(), averages: usageAverages(entries) };
}
