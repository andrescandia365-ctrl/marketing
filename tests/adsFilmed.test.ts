// "Lo grabé yo (sin IA)": when a piece counts as filmed, what the file check refuses, and the list of hooks to film.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AdsMediaSchema, type AdsMedia, type Hook } from "../shared/ads.ts";
import { aiSourceIn, anyFilmed, pieceFilmed, recordingRows, recordingText } from "../shared/adsFilmed.ts";
import { aiProvenance } from "../server/adsFilmed.ts";

const clip = (filmed?: boolean) => ({ file: "x.mp4", name: "x.mp4", duration: 3, ...(filmed === undefined ? {} : { filmed }) });

test("a piece is filmed only when every clip its render plays is a filmed one", () => {
  assert.equal(pieceFilmed(undefined, 3), false);
  assert.equal(pieceFilmed({ clip: clip() } as AdsMedia, 3), false);
  assert.equal(pieceFilmed({ clip: clip(true) } as AdsMedia, 3), true);
  const explainer = { clip: { ...clip(true), explainer: { project: "p", file: "f", title: "t" } } } as AdsMedia;
  assert.equal(pieceFilmed(explainer, 3), false);
  // A 25 s meat is two Grok slots: one filmed and one missing is not filmed yet.
  assert.equal(pieceFilmed({ clips: [clip(true), null] } as AdsMedia, 25), false);
  assert.equal(pieceFilmed({ clips: [clip(true), clip(false)] } as AdsMedia, 25), false);
  assert.equal(pieceFilmed({ clips: [clip(true), clip(true)] } as AdsMedia, 25), true);
  assert.equal(anyFilmed({ clips: [clip(true), null] } as AdsMedia), true);
  const sets = { elements: { e2: { clip: clip(true) } } } as AdsMedia;
  assert.equal(pieceFilmed(sets, 3, "e2"), true);
  assert.equal(pieceFilmed(sets, 3, "e1"), false);
  // Old saved media has no mark and still loads.
  assert.equal(AdsMediaSchema.parse({ clip: clip() }).clip?.filmed, undefined);
  assert.equal(AdsMediaSchema.parse({ clip: clip(true) }).clip?.filmed, true);
});

test("the file check refuses the IPTC generative source types and lets a camera's own credentials through", () => {
  const xmp = Buffer.from('<rdf:Description Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>');
  assert.equal(aiProvenance(Buffer.concat([Buffer.alloc(5000, 7), xmp, Buffer.alloc(5000, 9)])), "trainedAlgorithmicMedia");
  const composite = Buffer.from("c2pa jumb digitalSourceType compositeWithTrainedAlgorithmicMedia");
  assert.equal(aiProvenance(composite), "compositeWithTrainedAlgorithmicMedia");
  const camera = Buffer.from("c2pa jumb http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture");
  assert.equal(aiProvenance(camera), null);
  assert.equal(aiSourceIn(() => -1), null);
});

const hook = (id: string, status: Hook["status"], text = `Línea ${id}`, seconds = 3): Hook =>
  ({ id, kind: "hook", text, onScreenText: id === "H2" ? "¿Otra vez?" : "", seconds, level: 2, status }) as unknown as Hook;

test("the recording list: approved first, then pending, by number, with the file name the bulk upload reads", () => {
  const hooks = [hook("H10", "approved"), hook("H2", "approved"), hook("H3", "pending"), hook("H4", "rejected"), hook("H5", "archived")];
  const media: Record<string, AdsMedia> = { H2: { clip: clip(true) } as AdsMedia };
  const rows = recordingRows(hooks, media);
  assert.deepEqual(
    rows.map((r) => [r.id, r.file, r.done]),
    [
      ["H2", "H2.mp4", true],
      ["H10", "H10.mp4", false],
      ["H3", "H3.mp4", false],
    ],
  );
  assert.deepEqual(
    recordingRows(hooks, media, true).map((r) => r.id),
    ["H10", "H3"],
  );
  const text = recordingText("Máshogar", rows);
  assert.match(text, /^Lista para grabar · Máshogar · 3 hooks\n/);
  assert.match(text, /\[x\] H2 · 3 s · nivel 2 · archivo: H2\.mp4\n {4}Decí: «Línea H2»\n {4}En pantalla \(lo pone la app\): ¿Otra vez\?/);
  assert.match(text, /\[ \] H10 · 3 s/);
  assert.match(text, /Son grabaciones mías \(sin IA\)/);
});

test("the notice: none on filmed pieces, a character's or the look's on AI ones, and one for all while any is AI", async () => {
  const { noticeFor, fullFrameFor } = await import("../shared/adsFilmed.ts");
  assert.equal(noticeFor([{ filmed: true, speaker: null }], "Imágenes ilustrativas"), "");
  assert.equal(noticeFor([{ filmed: false, speaker: null }], "Imágenes ilustrativas"), "Imágenes ilustrativas");
  // A filmed clip on a piece that also had a character set: the person filmed it, so no character notice.
  assert.equal(noticeFor([{ filmed: true, speaker: "clip" }], "x"), "");
  assert.equal(noticeFor([{ filmed: false, speaker: "voice" }], "x"), "Personaje hecho con IA");
  // The whole-ad fallback: a filmed hook with an AI meat keeps the notice for the whole ad.
  assert.equal(noticeFor([{ filmed: true, speaker: null }, { filmed: false, speaker: null }], "Imágenes ilustrativas"), "Imágenes ilustrativas");
  assert.equal(noticeFor([{ filmed: true, speaker: null }, { filmed: false, speaker: "clip" }], "x"), "Personaje y voz hechos con IA");
  assert.equal(fullFrameFor([true], true), false);
  assert.equal(fullFrameFor([true, false], true), true);
  assert.equal(fullFrameFor([], true), true);
  assert.equal(fullFrameFor([true], false), false);
});
