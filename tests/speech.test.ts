// Voice in the Chat: what of a reply is read aloud, how it is cut, which voices are offered and how dictation joins.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_SAID, joinDictation, pickVoice, speechChunks, spanishVoices, spokenText, dictationError } from "../shared/speech.ts";

test("a reply is read without its code, sources, addresses or Markdown marks", () => {
  const reply = [
    "## Tres ganchos",
    "- **Uno:** la góndola vacía a las 6.",
    "> Ver [la nota](https://a.example/p) o https://b.example/q",
    "```",
    "A woman opens the fridge.",
    "```",
    "Listo.",
    "",
    "Fuentes:",
    "- [Página A](https://a.example/p)",
  ].join("\n");
  const said = spokenText(reply);
  assert.equal(said, `Tres ganchos\nUno: la góndola vacía a las 6.\nVer la nota o\n\nListo.\n\n${CODE_SAID}`);
  assert.doesNotMatch(said, /fridge|https|Página A|Fuentes/);
  assert.equal(spokenText("Hola, ¿cómo va?"), "Hola, ¿cómo va?");
  assert.equal(spokenText("NOMBRE_PRODUCTO: *Especiero* y _algo_ más"), "NOMBRE_PRODUCTO: Especiero y algo más");
});

test("long text is cut after sentences, and a sentence longer than the limit at a space", () => {
  assert.deepEqual(speechChunks("Uno. Dos. Tres.", 9), ["Uno. Dos.", "Tres."]);
  assert.deepEqual(speechChunks("Hola.\nChau.", 100), ["Hola. Chau."]);
  const long = speechChunks("palabra ".repeat(60).trim() + ".", 100);
  assert.ok(long.length >= 4 && long.every((c) => c.length <= 100));
  assert.equal(long.join(" "), "palabra ".repeat(60).trim() + ".");
  assert.deepEqual(speechChunks(""), []);
});

test("Spanish voices only: Argentina, then Latin America, then Spain, natural voices first; the saved one wins", () => {
  const voices = [
    { name: "Google español", lang: "es-ES", local: false },
    { name: "Microsoft Tomas Online (Natural) - Spanish (Argentina)", lang: "es-AR", local: false },
    { name: "Samantha", lang: "en-US", local: true },
    { name: "Paulina", lang: "es-MX", local: true },
    { name: "Microsoft Elena Online (Natural) - Spanish (Argentina)", lang: "es-AR", local: false },
  ];
  assert.deepEqual(
    spanishVoices(voices).map((v) => v.name),
    ["Microsoft Elena Online (Natural) - Spanish (Argentina)", "Microsoft Tomas Online (Natural) - Spanish (Argentina)", "Paulina", "Google español"],
  );
  assert.equal(pickVoice(voices, "Paulina")?.name, "Paulina");
  assert.equal(pickVoice(voices, "Samantha")?.name, "Microsoft Elena Online (Natural) - Spanish (Argentina)");
  assert.equal(pickVoice([{ name: "Samantha", lang: "en-US", local: true }], ""), null);
});

test("dictated words join the draft with one space, and a blank box starts with a capital", () => {
  assert.equal(joinDictation("", "dame tres ganchos"), "Dame tres ganchos");
  assert.equal(joinDictation("Hola", " para mañana "), "Hola para mañana");
  assert.equal(joinDictation("Hola ", "chau"), "Hola chau");
  assert.equal(joinDictation("Hola", "  "), "Hola");
  assert.match(dictationError("not-allowed"), /candado/);
  assert.equal(dictationError("no-speech"), "");
});
