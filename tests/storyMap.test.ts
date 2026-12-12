// "Mapa de la pieza": lines on the time line at the speaking pace, marks placed by their quoted words, and the gaps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { GAP_SECONDS, storyMap } from "../shared/storyMap.ts";
import type { Story } from "../shared/schema.ts";

const words = (n: number, w = "bla") => Array.from({ length: n }, () => w).join(" ");
const line = (beat: string, text: string) => ({ beat, speaker: "x", text, emotion: "", direction: "" });

test("rows follow the speaking pace, the hook, bridge, Turn and Button are marked, and loops land on their quoted words", () => {
  const story = {
    topics: [
      { lines: [line("negative", "¿Otra vez la góndola vacía?"), line("negative", words(10)), line("touching", "Me da vergüenza abrir así.")] },
      { lines: [line("good", "Ya quedó pedido a las nueve."), line("good", "La góndola, llena.")] },
    ],
    loops: [
      { question: "¿Se llena la góndola?", opens: "T1, «la góndola vacía»", closes: "T2, «La góndola, llena»", closed: true },
      { question: "Algo sin cita", opens: "T1 al principio", closes: "", closed: false },
    ],
    callbacks: [{ planted: "«góndola vacía»", payoff: "«góndola, llena»" }],
    runner: { bit: "", open: "", middle: "", tag: "" },
  } as unknown as Story;
  const map = storyMap(story);
  assert.equal(map.rows.length, 5);
  assert.equal(map.rows[1].start, map.rows[0].end);
  assert.equal(map.rows[1].end - map.rows[1].start, 4);
  const kinds = map.rows.map((r) => r.marks.map((m) => m.kind));
  assert.deepEqual(kinds[0], ["gancho", "abre", "callback"]);
  assert.deepEqual(kinds[1], ["escala"]);
  assert.deepEqual(kinds[2], ["giro"]);
  assert.deepEqual(kinds[3], ["puente"]);
  assert.deepEqual(kinds[4], ["boton", "cierra", "callback"]);
  assert.deepEqual(map.unplaced, ["Se abre: Algo sin cita"]);
  assert.deepEqual(map.gaps, []);
});

test("a long stretch with nothing new is a gap, also at the end", () => {
  const story = {
    topics: [{ lines: [line("negative", "Arranca."), line("good", words(25)), line("good", words(25)), line("good", "Fin.")] }],
    loops: [],
    callbacks: [],
  } as unknown as Story;
  const map = storyMap(story);
  assert.equal(map.gaps.length, 1);
  assert.equal(map.gaps[0].afterRow, 0);
  assert.ok(map.gaps[0].to - map.gaps[0].from > GAP_SECONDS);
  const tail = storyMap({ topics: [{ lines: [line("negative", "Arranca."), line("good", words(30))] }], loops: [], callbacks: [] } as unknown as Story);
  assert.equal(tail.gaps.length, 0, "the last row is the Button");
  assert.deepEqual(storyMap({ topics: [], loops: [], callbacks: [] } as unknown as Story), { rows: [], total: 0, gaps: [], unplaced: [] });
});
