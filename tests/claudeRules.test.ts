// The notes Claude Code reads about this project: CLAUDE.md is short and always read, and each area's file in
// .claude/rules/ loads when a file its `paths` name is opened. A pattern that matches nothing (a file renamed or
// moved) would leave its notes unread without a word, so it fails here.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..");
const RULES = join(ROOT, ".claude/rules");
const names = readdirSync(RULES);
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");

// The patterns' own syntax: ** any folders, * inside one name, {a,b} either.
const toRegex = (glob: string) =>
  new RegExp(
    `^${glob
      .replace(/[.+^$()|[\]\\]/g, "\\$&")
      .replace(/\{([^}]*)\}/g, (_, list: string) => `(?:${list.split(",").join("|")})`)
      .replace(/\*\*\/|\*/g, (m) => (m === "*" ? "[^/]*" : "(?:.*/)?"))}$`,
  );
const pathsOf = (name: string) => {
  const head = /^---\npaths:\n((?: {2}- ".*"\n)+)---\n/.exec(readFileSync(join(RULES, name), "utf8"));
  assert.ok(head, `${name} opens with its paths`);
  return [...head[1].matchAll(/"(.*)"/g)].map((m) => m[1]);
};

test("every area's file names real files, one by one", () => {
  for (const name of names)
    for (const glob of pathsOf(name)) {
      // Each name inside braces on its own, so one that is gone shows.
      const each = /\{([^}]*)\}/.exec(glob)?.[1].split(",").map((one) => glob.replace(/\{[^}]*\}/, one)) ?? [glob];
      const dead = each.filter((g) => !files.some((f) => toRegex(g).test(f)));
      // {ts,tsx} endings may match only one of the two.
      if (!/\.\{ts,/.test(glob)) assert.deepEqual(dead, [], `${name}: ${glob}`);
      else assert.ok(dead.length < each.length, `${name}: ${glob}`);
    }
});

test("CLAUDE.md lists every area's file, and stays short", () => {
  const core = readFileSync(join(ROOT, "CLAUDE.md"), "utf8");
  const listed = [...core.matchAll(/^\| `([\w-]+\.md)` \|/gm)].map((m) => m[1]);
  assert.deepEqual([...listed].sort(), [...names].sort());
  assert.ok(core.split("\n").length <= 200, "what one area needs goes in its own file");
});
