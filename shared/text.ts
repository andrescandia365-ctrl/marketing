// Texts compared loosely: "Ñandé" and "nande" are the same word, whoever typed it.
export const noAccents = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "");

// A short fingerprint (FNV-1a) of a text: the same text gives the same one, so "did this change?" needs no copy of it.
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

// Numbers as the app writes them, in Spanish: "12.345" and "4,5 s".
export const thousands = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const secondsText = (n: number): string => `${(Math.round(n * 10) / 10).toString().replace(".", ",")} s`;

// The first pipe table of a Markdown text whose header names `column`: each row as a reader by column name ("" when the
// table has no such column), with the row as written.
export function pipeTable(md: string, column: string): { get: (name: string) => string; line: string }[] {
  const cells = (line: string) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim());
  const lines = md.split("\n");
  const names = (line: string) => cells(line).map((h) => noAccents(h.toLowerCase()));
  const start = lines.findIndex((l) => l.trim().startsWith("|") && new RegExp(`\\b${column}\\b`).test(noAccents(l.toLowerCase())));
  if (start < 0) return [];
  const header = names(lines[start]);
  const rows: { get: (name: string) => string; line: string }[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim().startsWith("|")) break;
    const c = cells(line);
    if (c.every((x) => /^:?-+:?$/.test(x) || x === "")) continue;
    rows.push({ get: (name) => (header.includes(name) ? (c[header.indexOf(name)] ?? "") : ""), line: line.trim() });
  }
  return rows;
}
