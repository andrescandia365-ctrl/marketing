// What image and video generations cost by the price table, logged next to the projects
// (PROJECTS_DIR/.gastos-media.json, the last 500). The provider's own bill is the truth; this is the estimate the app
// showed before each call, so the person sees how much a week of production is spending.
import { join } from "node:path";
import { logFile } from "../logFile.ts";
import { PROJECTS_DIR } from "../projects.ts";

// where: "web" for what the person made by hand on a website and noted in the app ("Lo generé afuera"); missing on
// API calls. project and slot say which clip it was for (a story's project id and "toma-03", or "ads:<series>" and a
// piece's clip), so each slot can show what was made for it.
export type SpendEntry = {
  at: string;
  provider: string;
  model: string;
  kind: "imagen" | "video";
  seconds?: number;
  usd: number;
  where?: "web";
  label?: string;
  resolution?: string;
  project?: string;
  slot?: string;
  count?: number;
};

const log = logFile<SpendEntry>(join(PROJECTS_DIR, ".gastos-media.json"), 500, (raw) => {
  const entries = (raw as { entries?: unknown } | null)?.entries;
  return Array.isArray(entries) ? (entries as SpendEntry[]).filter((e) => e && typeof e.usd === "number" && typeof e.at === "string") : [];
});

export const logSpend = (entry: Omit<SpendEntry, "at">): Promise<void> => log.add({ at: new Date().toISOString(), ...entry });

// Totals for the last 7 and 30 days (all, and the part made by hand on a website), plus the latest entries.
export async function spendView(now = Date.now()): Promise<{ week: number; month: number; webWeek: number; webMonth: number; recent: SpendEntry[] }> {
  const list = await log.all();
  const since = (days: number, web = false) =>
    list.filter((e) => now - Date.parse(e.at) <= days * 86_400_000 && (!web || e.where === "web")).reduce((s, e) => s + e.usd, 0);
  return { week: since(7), month: since(30), webWeek: since(7, true), webMonth: since(30, true), recent: list.slice(-20).reverse() };
}

// What was noted by hand for one project, newest first (every slot of it, so a page asks once).
export async function spendForProject(project: string): Promise<SpendEntry[]> {
  return (await log.all()).filter((e) => e.where === "web" && e.project === project).reverse();
}

// Takes back one hand-noted entry (a wrong note): only a "web" entry, matched by its time and slot.
export const removeWebSpend = (at: string, slot: string): Promise<boolean> => log.remove((e) => e.where === "web" && e.at === at && e.slot === slot);
