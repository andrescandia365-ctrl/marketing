// "Lectura de mesa": a voice per speaker in turn, a different pitch when the voices run out, and the length verdict.
import assert from "node:assert/strict";
import { test } from "node:test";
import { castVoices, readVerdict } from "../shared/tableRead.ts";

test("each speaker gets the next voice; with fewer voices the pitch tells them apart", () => {
  const voices = [
    { name: "Elena", lang: "es-AR", local: false },
    { name: "Tomas", lang: "es-AR", local: false },
  ];
  assert.deepEqual(castVoices(["malo", "bueno", "malo", "marta"], voices), {
    malo: { voice: "Elena", pitch: 1 },
    bueno: { voice: "Tomas", pitch: 1 },
    marta: { voice: "Elena", pitch: 0.8 },
  });
  assert.deepEqual(castVoices(["a", "b"], []), { a: { voice: "", pitch: 1 }, b: { voice: "", pitch: 0.8 } });
});

test("the read is short, right or long against the piece's range", () => {
  assert.equal(readVerdict(40, { min: 60, max: 90 }), "corta");
  assert.equal(readVerdict(75, { min: 60, max: 90 }), "justa");
  assert.equal(readVerdict(110, { min: 60, max: 90 }), "larga");
});
