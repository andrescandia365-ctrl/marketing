// The lists of saved pieces (server/projects.ts): «Proyectos», the writers' room and the floors of the embudo read one
// digest per piece, kept until its project.json changes on disk.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = await mkdtemp(join(tmpdir(), "listas-proyectos-"));
process.env.PROJECTS_DIR = root;
const { createProject, deleteProject, listProjects, listRoom, saveState, seriesFloorTally } = await import("../server/projects.ts");
test.after(() => rm(root, { recursive: true, force: true }));

const story = (problem: string) => ({ problem, title: "Gancho", loops: [{ question: "¿Quién pide el pan?", closed: false }], topics: [] });
const state = (series: string, problem: string, funnel?: string) => ({ step: "story", pieceBrief: { series, ...(funnel && { funnel }) }, story: story(problem) });

test("the lists show each saved piece, and follow what changes on disk", async () => {
  const a = await createProject("iman", "a");
  const b = await createProject("iman", "b");
  const c = await createProject("masogar", "c");
  await saveState(a.id, state("iman", "Falta pan", "arriba"), undefined);
  await saveState(b.id, state("iman", "Sobra leche", "abajo"), undefined);
  await saveState(c.id, state("masogar", "Entra frío", "arriba"), undefined);

  assert.deepEqual((await listProjects()).map((p) => p.title).sort(), ["Entra frío", "Falta pan", "Sobra leche"]);
  assert.deepEqual((await listRoom("iman")).map((x) => x.problem).sort(), ["Falta pan", "Sobra leche"]);
  assert.deepEqual((await listRoom("iman", a.id)).map((x) => x.problem), ["Sobra leche"], "the open piece stays off the board");
  const floors = await seriesFloorTally("iman");
  assert.deepEqual([floors.arriba, floors.medio, floors.abajo], [1, 0, 1]);
  assert.equal((await seriesFloorTally("iman", b.id)).abajo, 0);

  // Saved again by the app.
  await saveState(b.id, state("iman", "Sobra yerba", "medio"), undefined);
  assert.deepEqual((await listRoom("iman", a.id)).map((x) => x.problem), ["Sobra yerba"]);
  assert.equal((await seriesFloorTally("iman")).medio, 1);

  // Changed by hand in the folder.
  const file = join(root, a.id, "project.json");
  const saved = JSON.parse(await readFile(file, "utf8"));
  await writeFile(file, JSON.stringify({ ...saved, state: state("iman", "Falta pan todos los días", "arriba") }));
  assert.ok((await listProjects()).some((p) => p.title === "Falta pan todos los días"));

  await deleteProject(c.id);
  assert.equal((await listProjects()).length, 2);
});

test("a folder that is not a piece, or a damaged one, is left out", async () => {
  await mkdir(join(root, "carpeta-suelta"));
  await mkdir(join(root, "rota"));
  await writeFile(join(root, "rota", "project.json"), "{ esto no es json");
  await writeFile(join(root, "una-nota.txt"), "hola");
  const before = await listProjects();
  assert.ok(!before.some((p) => p.id === "rota" || p.id === "carpeta-suelta"));
  // Repaired, it shows.
  await writeFile(join(root, "rota", "project.json"), JSON.stringify({ id: "rota", createdAt: "", updatedAt: "2026-01-01T00:00:00.000Z", state: {}, media: {} }));
  assert.ok((await listProjects()).some((p) => p.id === "rota" && p.title === "Sin título todavía"));
});

test("a story the room cannot read still shows in «Proyectos»", async () => {
  const p = await createProject("iman", "rara");
  await saveState(p.id, { pieceBrief: { series: "iman" }, story: { problem: "Rara", loops: 7 } }, undefined);
  assert.ok((await listProjects()).some((x) => x.id === p.id && x.title === "Rara"));
  assert.ok(!(await listRoom("iman")).some((x) => x.id === p.id));
});
