// A rolling log: the last `max` entries, in memory and in a small JSON file next to the projects ({ entries: [...] }),
// so it survives a restart. A file that cannot be read or written is ignored: a log never stops the work it notes.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// `read`: the entries of the file's parsed JSON, kept only where their shape is right.
export function logFile<T>(file: string, max: number, read: (raw: unknown) => T[]) {
  let entries: Promise<T[]> | null = null;
  const all = (): Promise<T[]> =>
    (entries ??= readFile(file, "utf8")
      .then((text) => read(JSON.parse(text)).slice(-max))
      .catch(() => []));

  // One write at a time, in order, each with the log as it was.
  let saving: Promise<unknown> = Promise.resolve();
  const save = (list: T[]) => {
    const text = JSON.stringify({ entries: list });
    saving = saving
      .then(() => mkdir(dirname(file), { recursive: true }))
      .then(() => writeFile(file, text))
      .catch(() => undefined);
  };
  return {
    all,
    async add(entry: T): Promise<void> {
      const list = await all();
      list.push(entry);
      if (list.length > max) list.splice(0, list.length - max);
      save(list);
    },
    // Takes the first entry that matches out. False when there is none.
    async remove(match: (entry: T) => boolean): Promise<boolean> {
      const list = await all();
      const i = list.findIndex(match);
      if (i < 0) return false;
      list.splice(i, 1);
      save(list);
      return true;
    },
    // Every write asked for so far has reached the disk.
    saved: () => saving,
  };
}
