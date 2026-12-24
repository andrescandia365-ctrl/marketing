// Texts compared loosely: "Ñandé" and "nande" are the same word, whoever typed it.
export const noAccents = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "");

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
