// The series bible as the writer reads it (shared/series.ts, bibleForWriter): everything the person wrote, and only
// what a writer uses of the rest. It goes with every request, so what only the app reads stays in the file.
import test from "node:test";
import assert from "node:assert/strict";
import { CastMemberSchema, EMPTY_SERIES, WORKS_TODAY, bibleForWriter, markdownToSeries, seriesToMarkdown, type SeriesFields } from "../shared/series.ts";
import { EMPTY_BRIEF } from "../shared/example.ts";
import { screensBlock } from "../shared/screenBatch.ts";
import { storyTask } from "../server/claude.ts";
import { listSeries } from "../server/series.ts";

const member = (m: object) => CastMemberSchema.parse({ note: "", image: "", ...m });
const fields: SeriesFields = {
  ...EMPTY_SERIES,
  name: "IMAN",
  tagline: "Números claros.",
  what: "Una app de caja.",
  worksToday: ["Vender escaneando"],
  practices: ["El pedido se arma mirando la góndola"],
  loop: ["Abrir el local"],
  moments: ["Primer lunes de marzo: vuelta a clases"],
  story: "Un loop.",
  bad: "El yogur vencido.",
  good: "La rutina.",
  rules: "Nada de robots.",
  audience: "Dueños de kioscos.",
  other: "Una nota suelta.",
  hookPrevious: ["a yogurt with an old date"],
  mascot: { file: "mascota.js", name: "Tapita", description: "un frasco con anteojos", sig: "abc123" },
  cast: [
    member({ id: "mica", name: "Mica", ref: "Mica", kind: "character", identity: "24-year-old woman, navy jacket", note: "habla bajito", image: "mica.png", sheet: "Reference sheet of a woman, sixteen panels", puppet: { layers: [{ file: "mica-p0.png", role: "body", pivot: [0.5, 0.9], name: "cuerpo", place: null }] }, refs: [{ ref: "MicaCara", label: "Cara", image: "mica-ref-1.png" }], views: [{ title: "Perfil", prompt: "side profile of the woman" }] }),
    member({ id: "stock", name: "Stock", ref: "Stock", kind: "screen", identity: "lo que queda de cada producto", image: "stock.png", device: "phone" }),
    member({ id: "sin-revisar", name: "Pantalla 9", ref: "Pantalla9", kind: "screen", identity: "", image: "p9.png", pending: true }),
  ],
};

test("the writer reads everything the person wrote", () => {
  const text = bibleForWriter(fields);
  for (const said of ["# IMAN", "Números claros.", "Una app de caja.", WORKS_TODAY, "Vender escaneando", "mirando la góndola", "Abrir el local", "Un loop.", "El yogur vencido.", "La rutina.", "Nada de robots.", "Dueños de kioscos.", "Una nota suelta.", "Tapita — un frasco con anteojos", "Marca (logo, colores y fuentes"])
    assert.ok(text.includes(said), said);
  const cast = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(text)![1]) as Record<string, unknown>[];
  assert.deepEqual(cast[0], { id: "mica", name: "Mica", ref: "Mica", kind: "character", identity: "24-year-old woman, navy jacket", note: "habla bajito", image: "mica.png", refs: [{ ref: "MicaCara", label: "Cara" }] });
  assert.deepEqual(cast.map((m) => m.id), ["mica"], "the real screens have a list of their own");
});

test("what only the app reads stays in the file", () => {
  const text = bibleForWriter(fields);
  for (const own of ["mica-p0.png", "pivot", "Reference sheet", "side profile", "subtitleSize", "mascota.js", "abc123", "Pantalla9", "logo.png"]) assert.ok(!text.includes(own), own);
  // The file itself keeps it all.
  assert.deepEqual(markdownToSeries(seriesToMarkdown(fields), "x"), fields);
});

test("the calendar and the hook elements come in blocks of their own, so nothing is lost", () => {
  assert.ok(!bibleForWriter(fields).includes("vuelta a clases"));
  const id = listSeries().find((s) => s.type === "software")!.id;
  const task = storyTask({ ...EMPTY_BRIEF, series: id }, [], "", "");
  assert.ok(task.system.some((b) => b.includes("previous piece")), "the hook elements' block");
  assert.ok(!task.system.join("\n").includes('"puppet"'));
});

test("the real screens go once, apart: all of them to an explainer, the brief's picks to a story, never one to be confirmed", () => {
  const screens = (brief: { piece?: string; screens: string[] }) => screensBlock(fields.cast, brief);
  assert.match(screens({ piece: "explainer", screens: [] }), /- stock \(@Stock, phone\): Stock — lo que queda de cada producto/);
  assert.ok(!screens({ piece: "explainer", screens: [] }).includes("sin-revisar"));
  assert.equal(screens({ piece: "story", screens: [] }), "");
  assert.match(screens({ piece: "story", screens: ["stock"] }), /- stock /);
  // Fifty screens weigh nothing on a story that shows none.
  const fifty = Array.from({ length: 50 }, (_, i) => member({ id: `pantalla-${i}`, name: `Pantalla ${i}`, ref: `Pantalla${i}`, kind: "screen", identity: "la lista de productos", image: `pantalla-${i}.png` }));
  assert.equal(bibleForWriter({ ...fields, cast: [...fields.cast, ...fifty] }), bibleForWriter(fields));
});
