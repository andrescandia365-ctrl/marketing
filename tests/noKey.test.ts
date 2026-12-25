// "Sin clave" for every writer job (idea 81): the requests that had only the writer are tasks too, so they give the
// prompt for claude.ai and read a pasted reply the same way; a request that looks at pictures lists them to attach.
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachNote } from "../shared/handoff.ts";
import { EXAMPLE_BRIEF } from "../shared/example.ts";
import { NO_LISTEN_KEY, NO_VOICE_KEY } from "../shared/noKey.ts";
import {
  PasteError,
  backgroundPromptsTask,
  lyricElementsTask,
  productShotTask,
  referenceSheetTask,
  reviewPictureTask,
  secondLinesTask,
  segmentEditTask,
  taskFromPaste,
  taskPrompt,
  teardownTask,
} from "../server/claude.ts";
import { draftEpisodeTask } from "../server/episodes.ts";
import { DEMO_BOARD } from "../server/demo.ts";

const JPEG = "/9j/" + "A".repeat(400);

test("a request with pictures names them to attach, in order, and never carries the picture itself", () => {
  const t = reviewPictureTask(
    EXAMPLE_BRIEF,
    { title: "La heladera", action: "Marta abre la heladera", prompt: "A fridge", what: "image" },
    [{ name: "Marta", identity: "an invented woman" }],
    JPEG,
    [{ label: "Approved reference image of Marta (an invented woman):", jpeg: JPEG }],
  );
  const p = taskPrompt(t);
  assert.ok(p.attach && p.attach.length === 2, "the picture and its reference");
  assert.match(p.attach![0], /Approved reference image of Marta/);
  assert.match(p.attach![1], /image to review/);
  assert.ok(p.prompt.includes("in this order: 1)"), "the prompt says the pictures come attached");
  assert.ok(!p.prompt.includes(JPEG), "the base64 never goes in the prompt");
  assert.equal(p.chars, p.prompt.length);
});

test("a request without pictures has no attach list", () => {
  const p = taskPrompt(productShotTask(EXAMPLE_BRIEF));
  assert.equal(p.attach, undefined);
  assert.ok(!p.prompt.includes("attached"));
});

test("attachNote counts one picture or several and drops the label's colon", () => {
  assert.match(attachNote(["The reference ad:"]), /^The person attached one picture .*1\) The reference ad\./);
  assert.match(attachNote(["A:", "B"]), /2 pictures.*1\) A; 2\) B\./);
});

test("the teardown asks for the ad as an attachment and reads a pasted teardown", () => {
  const t = teardownTask(null, JPEG, "");
  assert.deepEqual(taskPrompt(t).attach, ["The reference ad:"]);
  assert.throws(() => taskFromPaste(t, "no JSON here"), PasteError);
});

test("pasted second lines keep one line per lyric line", () => {
  const t = secondLinesTask("iman", ["uno", "dos", "tres"], "translate", "en");
  const r = taskFromPaste(t, '```json\n{"lines": ["one", "two"], "note": ""}\n```');
  assert.deepEqual(r.lines, ["one", "two", ""]);
});

test("every new task gives a prompt with the answer schema", () => {
  const prompts = [
    taskPrompt(referenceSheetTask("iman", "girl", { nombre: "Marta" }, 30)),
    taskPrompt(segmentEditTask(EXAMPLE_BRIEF, DEMO_BOARD.shots[0], "cambiá solo la taza")),
    taskPrompt(lyricElementsTask("iman", "Canción", "Alguien", ["una línea", "otra"])),
    taskPrompt(backgroundPromptsTask("iman", "grok-imagine", "Canción", ["una línea"], { palette: ["#123456"], mood: "calm" }, "vertical")),
  ];
  for (const p of prompts) assert.match(p.prompt, /JSON/);
});

test("a pasted episode becomes the next EP entry of the research file", () => {
  const root = mkdtempSync(join(tmpdir(), "episodes-nokey-"));
  mkdirSync(join(root, "server"));
  mkdirSync(join(root, "scripts"));
  for (const f of ["PLAYBOOK.md", "server/playbook.md", "scripts/playbook.snapshot.md"]) copyFileSync(new URL(`../${f}`, import.meta.url), join(root, f));
  const t = draftEpisodeTask("A made-up summary.", root);
  const wire = {
    title: '"A made-up episode"',
    source: "",
    runtime: "0:00–2:00",
    subject: "A made-up subject.",
    terminology: [],
    topics: [{ time: "0:00–2:00", duration: "", topic: "One", opens: "Cold open", beats: "A beat (1:00)", callback: "None listed" }],
    moves: ["The Callback"],
    observations: ["One topic."],
    translation: ["An occasion hook."],
    check: ["URL/date"],
  };
  const r = taskFromPaste(t, JSON.stringify(wire));
  assert.equal(r.n, 2);
  assert.match(r.entry, /EP-02/);
});

test("the hints for what still needs a key say what to do instead", () => {
  assert.match(NO_VOICE_KEY, /grabala/);
  assert.match(NO_VOICE_KEY, /Grok/);
  for (const text of Object.values(NO_LISTEN_KEY)) assert.match(text, /Sin OPENAI_API_KEY/);
});
