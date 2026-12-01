// "Lo que gana en Publicidad vuelve a Playbook": measured winners as the story writer reads them, and the block that is
// left out when there are none; the server reads them from campana.json and rereads it when it changes.
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { emptyAds, hooksFromWire, parseMetricsCsv, winnerLines, winnersBlock } from "../shared/ads.ts";

const prompts = { onScreenText: "", visualPrompt: "", videoPrompt: "" };

function state(csv: string) {
  const s = emptyAds("iman");
  s.hooks.push(
    ...hooksFromWire(
      s,
      {
        hooks: [
          { text: "¿Otra vez sin pan a las seis?", level: 2, angle: "pain", formula: "question", ...prompts },
          { text: "Pedí antes del corte", level: 4, angle: "desire", formula: "stop", ...prompts },
        ],
        note: "",
      },
      3,
      "ai",
      "approved",
    ),
  );
  s.metrics = parseMetricsCsv(csv).rows;
  return s;
}

test("the winners carry their angle, formula, level and numbers; thin data and archived hooks stay out", () => {
  const s = state("Ad name,Impressions,3-second video plays\nH1-M1-C1,5000,2000\nH2-M1-C1,300,200\n");
  assert.deepEqual(winnerLines(s), ['"¿Otra vez sin pan a las seis?" (angle pain, formula question, awareness level 2: 40% watched 3 s of 5000 impressions)']);
  s.hooks[0].status = "archived";
  assert.deepEqual(winnerLines(s), []);
  const block = winnersBlock(['"x" (angle pain)']);
  assert.match(block, /never reuse their words/);
  assert.match(block, /\n- "x" \(angle pain\)$/);
});

test("the server reads the winners from the series' file and rereads it when it changes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "winners-"));
  process.env.ADS_DIR = dir;
  const { paidWinners } = await import("../server/ads.ts");
  assert.deepEqual(paidWinners("iman"), [], "no file: nothing");
  mkdirSync(join(dir, "iman"));
  const file = join(dir, "iman", "campana.json");
  writeFileSync(file, JSON.stringify(state("Ad name,Impressions,3-second video plays\nH1-M1-C1,5000,2000\n")));
  assert.equal(paidWinners("iman").length, 1);
  writeFileSync(file, JSON.stringify(state("Ad name,Impressions,3-second video plays\nH1-M1-C1,5000,2000\nH2-M1-C1,4000,2000\n")));
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  assert.equal(paidWinners("iman").length, 2);
  assert.deepEqual(paidWinners("../x"), []);
});
