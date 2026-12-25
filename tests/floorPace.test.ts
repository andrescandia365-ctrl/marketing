// The tone and pace of each funnel floor (idea 83): what the writer is told, how an explainer's scenes follow the floor
// and the voice, and the notices when a piece goes against its floor. With no floor everything stays as it was, and no
// notice ever blocks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { wordsFor } from "../shared/ads.ts";
import { boardProblems, storyProblems } from "../shared/checks.ts";
import { EXAMPLE_BRIEF } from "../shared/example.ts";
import { FLOOR_SCENE_SECONDS, STORY_QUIET, adPace, boardPace, hasPace, paceAsNote, paceNotes, sceneCount, scenePace, storyPace, type Voice } from "../shared/floorPace.ts";
import { FLOORS, FLOOR_INFO, funnelBlock } from "../shared/funnel.ts";
import { blankScene, quietGaps, cutPush, type MotionScene } from "../shared/motion.ts";
import { floorFact, motionPace } from "../shared/motionQuality.ts";
import { GAP_SECONDS, storyMap } from "../shared/storyMap.ts";
import type { Board, Story } from "../shared/schema.ts";
import { DEMO_BOARD, DEMO_STORY } from "../server/demo.ts";
import { motionTask, reviseMotionTask, taskPrompt } from "../server/claude.ts";

const VOICES: Voice[] = ["dry", "warm", "absurdist"];
const ids = (notes: { id: string }[]) => notes.map((n) => n.id.replace(/:[\d.]+$/, ""));

test("each floor tells the writer its own tone, opening, rhythm and weight, and leaves the voice to the person", () => {
  const parts = ["Tone", "Opening", "Rhythm", "Weight"].map((part) => {
    const said = FLOORS.map((f) => new RegExp(`^- ${part}: (.+)$`, "m").exec(funnelBlock(f))?.[1]);
    assert.ok(said.every(Boolean), part);
    assert.equal(new Set(said).size, FLOORS.length, `${part} is different on each floor`);
    return said;
  });
  assert.equal(parts.length, 4);
  for (const f of FLOORS) {
    assert.match(funnelBlock(f), /The brand's voice is still the one in the brief or the offer/);
    assert.match(funnelBlock(f), /the three beats \(the pain, one sincere line, the relief\), the hard limits and the labels stay/);
    assert.ok(FLOOR_INFO[f].tone && FLOOR_INFO[f].pace);
  }
  assert.match(funnelBlock("abajo"), /none about the offer, the price or the proof/);
});

test("with no floor, an explainer's pace is exactly the voice's", () => {
  const line = (tone: Voice) => /\n(- Pace for [^\n]*)/.exec(taskPrompt(motionTask({ ...EXAMPLE_BRIEF, tone }, null, 0)).prompt)?.[1];
  assert.equal(line("dry"), "- Pace for the brief's comic voice (dry): 3 to 5 scenes, one claim each, long holds and empty space; scenes change with hard cuts; very few sounds (the product and the logo). Played straight, never winking.");
  assert.equal(line("warm"), "- Pace for the brief's comic voice (warm): 4 to 5 scenes at a comfortable rhythm; soft pushes between scenes; a few gentle sounds, a soft one on the logo.");
  assert.equal(
    line("absurdist"),
    "- Pace for the brief's comic voice (absurdist): 6 to 8 scenes, some under 2 seconds; hard, fast changes; one comic accent at a time. The scale can be big, the claims stay what the brand does today.",
  );
});

test("on a floor, the floor sets how long the scenes last and the voice keeps how they cut", () => {
  for (const v of VOICES) {
    const [top, mid, low] = FLOORS.map((f) => FLOOR_SCENE_SECONDS[f][v]);
    assert.ok(top[0] < mid[0] && mid[0] < low[0] && top[1] < mid[1] && mid[1] < low[1], `${v}: quicker on top, calmer at the bottom`);
  }
  for (const f of FLOORS) {
    const [dry, warm, absurdist] = VOICES.map((v) => FLOOR_SCENE_SECONDS[f][v]);
    assert.ok(dry[1] > warm[1] && warm[1] > absurdist[1], `${f}: the dry voice holds longest`);
  }
  assert.deepEqual(sceneCount(45, [2, 4]), [12, 22]);
  assert.deepEqual(sceneCount(15, [4, 6]), [3, 3]);
  assert.deepEqual(sceneCount(3, [4, 6]), [1, 1]);
  assert.match(scenePace("arriba", "warm", 45), /^scenes of about 2 to 4 seconds, so 12 to 22 scenes in 45 seconds; the second scene is on screen before second 5/);
  assert.match(scenePace("abajo", "warm", 15), /so about 3 scenes in 15 seconds; few scenes, one claim each/);
  assert.doesNotMatch(scenePace("medio", "dry", null), / scenes in /);

  const asked = taskPrompt(motionTask({ ...EXAMPLE_BRIEF, tone: "dry", funnel: "abajo" }, 15, 0)).prompt;
  assert.match(asked, /- Pace for this floor \(abajo\) in the brief's voice \(dry\): scenes of about 4\.5 to 7 seconds[^\n]*scenes change with hard cuts/);
  assert.doesNotMatch(asked, /3 to 5 scenes/);
  // The director's note keeps the same pace.
  const script = { problem: "p", title: "t", durationNote: "", scenes: [{ ...blankScene("hook"), id: "a", title: "Uno" }], music: { mood: "calm" as const, bpm: 90 }, note: "", caption: "" };
  assert.match(taskPrompt(reviseMotionTask({ ...EXAMPLE_BRIEF, funnel: "arriba" }, script, "más corto", 0)).prompt, /- Pace for this floor \(arriba\)/);
});

const line = (beat: "negative" | "touching" | "good", words: number) => ({ speaker: "x", text: Array.from({ length: words }, (_, i) => `palabra${i}`).join(" "), beat, direction: "", emotion: "" });
const story = (lines: ReturnType<typeof line>[]): Story => ({ ...DEMO_STORY, topics: [{ ...DEMO_STORY.topics[0], lines }], loops: [], callbacks: [], runner: { bit: "", open: "", middle: "", tag: "" } });

test("a story is measured by its lines: the opening, what weighs and when the product comes", () => {
  // One line of 8 s opens it; the pain is a fifth; the Good comes at second 8.
  const slow = story([line("negative", 20), line("good", 40), line("touching", 10), line("good", 30)]);
  assert.deepEqual(ids(storyPace(slow, "arriba")), ["ritmo:apertura", "ritmo:peso"]);
  assert.match(storyPace(slow, "arriba")[0].text, /la primera línea dura 8 s.*partila en dos/);
  assert.match(storyPace(slow, "arriba")[1].text, /El dolor ocupa el 20 %/);
  assert.deepEqual(ids(storyPace(slow, "medio")), ["ritmo:apertura"]);
  assert.deepEqual(ids(storyPace(slow, "abajo")), ["ritmo:producto"]);
  // What the bottom floor asks for: one line of pain, then the product.
  const direct = story([line("negative", 8), line("good", 30), line("touching", 8), line("good", 20)]);
  assert.deepEqual(storyPace(direct, "abajo"), []);
  // What the top floor asks for: short lines, half of it the pain.
  const quick = story([line("negative", 6), line("negative", 8), line("negative", 14), line("negative", 12), line("touching", 10), line("good", 24)]);
  assert.deepEqual(storyPace(quick, "arriba"), []);
  assert.deepEqual(ids(storyPace(quick, "abajo")), ["ritmo:peso", "ritmo:producto"]);
  assert.deepEqual(storyPace(slow, undefined), []);
  assert.deepEqual(storyPace(slow, "todos"), []);
});

test("the piece's map calls a stretch a bache sooner on the top floor", () => {
  assert.equal(STORY_QUIET.medio, GAP_SECONDS);
  assert.ok(STORY_QUIET.arriba < GAP_SECONDS);
  // 7 s of a sincere line that opens and pays nothing after the Turn.
  const s = story([line("negative", 5), line("touching", 5), line("touching", 17), line("good", 5)]);
  assert.equal(storyMap(s).gaps.length, 0);
  assert.equal(storyMap(s, STORY_QUIET.arriba).gaps.length, 1);
});

test("a storyboard's first clip needs a change inside it, in the words the writer is given", () => {
  const board = (first: Partial<Board["shots"][number]>): Board => ({ ...DEMO_BOARD, shots: DEMO_BOARD.shots.map((s, i) => (i ? s : { ...s, seconds: 6, kind: "single", timeline: [], ...first })) });
  const opening = (first: Partial<Board["shots"][number]>, floor: string) => ids(boardPace(board(first), floor)).includes("ritmo:apertura");
  assert.ok(opening({ videoPrompt: "The owner looks at the empty shelf." }, "arriba"));
  assert.ok(opening({ videoPrompt: "The owner looks at the empty shelf." }, "medio"));
  assert.ok(!opening({ videoPrompt: "The owner looks at the empty shelf." }, "abajo"));
  // The writer is told to say it this way, and the app reads it.
  for (const jump of ["whip pan to", "snap zoom to"]) {
    assert.ok(funnelBlock("arriba").includes(jump));
    assert.ok(!opening({ videoPrompt: `The owner looks at the shelf, then a ${jump} the clock.` }, "arriba"), jump);
  }
  // The tools ask for one camera move per clip: the jump is that move.
  assert.match(funnelBlock("arriba"), /its one camera move is a quick jump to a second detail/);
  // A transform lasts 10 or 15 s and changes the whole time.
  assert.ok(!opening({ kind: "transform", seconds: 10 }, "arriba"));
  const beat = { speaker: "x", line: "", emotion: "", action: "" };
  assert.ok(!opening({ seconds: 15, timeline: [{ ...beat, from: 0, to: 3 }, { ...beat, from: 3, to: 15 }] }, "arriba"));
});

const scene = (template: MotionScene["template"], seconds: number, more: Partial<MotionScene> = {}): MotionScene => ({ ...blankScene(template), id: `${template}-${seconds}-${more.title ?? ""}`, title: "Dos palabras", seconds, ...more });

test("an explainer is measured as it plays: scenes, still stretches, the product and the call", () => {
  const slow = [scene("hook", 6), scene("stat", 6, { title: "9 pedidos" }), scene("steps", 8, { items: ["Uno", "Dos"] }), scene("logo", 3, { text: "Probalo", items: ["Escribinos"] })];
  const top = ids(motionPace(slow, "warm", "arriba"));
  assert.ok(top.includes("ritmo:apertura") && top.includes("ritmo:escenas"));
  assert.match(motionPace(slow, "warm", "arriba").find((n) => n.id === "ritmo:escenas")!.text, /va lento para Descubrir\. Con tono Cálido conviene de 2 a 4 s/);
  assert.ok(ids(motionPace(slow, "warm", "medio")).includes("ritmo:peso"), "no scene shows the product");
  const low = motionPace(slow, "warm", "abajo");
  assert.match(low.find((n) => n.id === "ritmo:producto")!.text, /El producto no aparece/);
  assert.match(low.find((n) => n.id === "ritmo:llamado")!.text, /El llamado queda 1,5 s entero en pantalla/);
  // The bottom floor done right.
  const calm = [scene("hook", 4), scene("product", 5, { items: ["Rótulo"] }), scene("logo", 5, { text: "Probalo", items: ["Escribinos"] })];
  assert.deepEqual(motionPace(calm, "warm", "abajo"), []);
  // A still stretch that already blocks (over 4 s) is not said twice.
  const push = cutPush("warm");
  for (const n of motionPace(slow, "warm", "arriba").filter((x) => x.id.startsWith("ritmo:quieto")))
    assert.ok(!quietGaps(slow, push).some((g) => Math.abs(g.from - n.at!) < 0.01));
  // The last hold is the call being read, on any floor.
  const ending = [scene("hook", 3), scene("steps", 4, { items: ["Uno", "Dos", "Tres"] }), scene("callouts", 4, { items: ["Uno", "Dos", "Tres"] }), scene("logo", 4.5, { text: "Seguinos" })];
  assert.deepEqual(motionPace(ending, "warm", "arriba"), []);
  assert.ok(quietGaps(ending, push, 3).some((g) => g.to > 15.4), "the stretch is there, and it is not named");
  // An ad's hook made as an explainer is 3 or 4 s: it has no parts to judge.
  assert.deepEqual(motionPace([scene("hook", 3)], "warm", "arriba"), []);
  assert.ok(!hasPace(3) && !hasPace(5) && hasPace(6), "and the studio says nothing about it, not even that it is right");
  assert.deepEqual(motionPace([scene("logo", 3, { text: "Probalo", items: ["Escribinos"] })], "warm", "abajo"), []);
  assert.deepEqual(motionPace(slow, "warm", undefined), []);
});

test("the quality reviewer hears the floor's pace, and nothing with no floor", () => {
  const scenes = [scene("hook", 6), scene("logo", 6)];
  assert.equal(floorFact(scenes, "warm", undefined), "");
  const fact = floorFact(scenes, "warm", "arriba");
  assert.match(fact, /^Pace of the funnel floor \(arriba, Descubrir\), on purpose: with this voice it asks for scenes of about 2 to 4 s, and they last 6\.0 s on average\./);
  assert.match(fact, /Judge the pace by this floor/);
  assert.doesNotMatch(fact, /\.\./);
});

test("an ad's piece on the bottom floor leaves air between its words", () => {
  const said = (n: number, funnel?: string) => adPace({ funnel, text: Array.from({ length: n }, () => "va").join(" "), seconds: 3 }, wordsFor(3));
  assert.equal(wordsFor(3), 8);
  assert.deepEqual(said(7, "abajo"), []);
  assert.match(said(8, "abajo")[0].text, /Son 8 palabras en 3 s: va apurado para Decidir\. Con unas 6 se dice tranquilo/);
  assert.deepEqual(said(20, "arriba"), []);
  assert.deepEqual(said(20), []);
});

test("a notice is only a notice: it never joins the checks that block, and it can become a note", () => {
  for (const floor of FLOORS) {
    assert.ok(!storyProblems(DEMO_STORY, undefined, [], { floor }).some((p) => p.id.startsWith("ritmo:")));
    assert.ok(!boardProblems(DEMO_BOARD, {}, { floor }).some((p) => p.id.startsWith("ritmo:")));
  }
  const notes = paceNotes({ floor: "abajo", total: 40, starts: [0, 4], opening: { what: "x", seconds: 4, fix: "" }, pain: 0.6, productAt: 20 });
  assert.deepEqual(ids(notes), ["ritmo:peso", "ritmo:producto"]);
  const note = paceAsNote(notes, "abajo");
  assert.match(note, /^Ajustá el ritmo al piso Decidir del embudo, sin cambiar lo que funciona:\n- El dolor ocupa el 60 %/);
  assert.equal(note.split("\n").length, 3);
  assert.equal(paceAsNote([], "abajo"), "");
  assert.equal(paceAsNote(notes, undefined), "");
});
