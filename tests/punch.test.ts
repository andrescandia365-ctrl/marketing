// "Mesa de remates": the answer cleaned (three, distinct, known techniques), the line's neighbours and replacing it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoPunch, normalizePunch, punchContext, replaceLine } from "../shared/punch.ts";
import type { Story } from "../shared/schema.ts";

const story = {
  problem: "Armar el pedido antes del corte",
  title: "¿Otra vez?",
  topics: [
    {
      id: "T1",
      title: "Uno",
      bridge: "",
      moves: [],
      lines: [
        { beat: "negative", speaker: "malo", text: "Mañana lo pedís.", emotion: "burlón", direction: "góndola" },
        { beat: "negative", speaker: "marta", text: "Siempre lo mismo.", emotion: "cansada", direction: "" },
      ],
    },
    { id: "T2", title: "Dos", bridge: "", moves: [], lines: [{ beat: "good", speaker: "bueno", text: "Ya está pedido.", emotion: "tranquilo", direction: "" }] },
  ],
} as unknown as Story;

test("the versions are cleaned: quotes off, the original and repeats dropped, techniques known, three at most", () => {
  const out = normalizePunch(
    {
      options: [
        { text: "«Siempre lo mismo.»", technique: "giro", why: "x" },
        { text: "Tercer martes que la góndola me mira vacía.", technique: "Más concreto", why: "La hora y el día." },
        { text: "Tercer martes que la góndola me mira vacía.", technique: "tres", why: "repetida" },
        { text: "Lo pido, lo olvido y lo lloro.", technique: "Regla de tres", why: "Tres tiempos." },
        { text: "Siempre lo mismo… dijo la que nunca anota.", technique: "GIRO inesperado", why: "Termina en otro lado." },
        { text: "Una cuarta", technique: "callback", why: "sobra" },
      ],
    },
    "Siempre lo mismo.",
  );
  assert.deepEqual(
    out.map((o) => [o.text, o.technique]),
    [
      ["Tercer martes que la góndola me mira vacía.", "concreto"],
      ["Lo pido, lo olvido y lo lloro.", "tres"],
      ["Siempre lo mismo… dijo la que nunca anota.", "giro"],
    ],
  );
});

test("the line keeps its neighbours across topics, and replacing it keeps speaker, beat, emotion and direction", () => {
  const ctx = punchContext(story, 0, 1);
  assert.deepEqual(ctx, { before: ["malo: Mañana lo pedís."], line: "Siempre lo mismo.", after: ["bueno: Ya está pedido."], speaker: "marta" });
  assert.throws(() => punchContext(story, 3, 0), /no existe/);
  const next = replaceLine(story, 0, 1, " “Tercer martes sin pan.” ");
  assert.deepEqual(next.topics[0].lines[1], { beat: "negative", speaker: "marta", text: "Tercer martes sin pan.", emotion: "cansada", direction: "" });
  assert.equal(next.topics[0].lines[0], story.topics[0].lines[0]);
  assert.equal(story.topics[0].lines[1].text, "Siempre lo mismo.", "the original story is not changed");
  assert.ok(demoPunch("Hola.").every((o) => o.text.includes("(ejemplo)")));
});
