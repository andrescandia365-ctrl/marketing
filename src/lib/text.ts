// Small texts the whole interface writes the same way.

// An error as the person reads it.
export const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// When something happened: "4 oct, 18:05".
export const when = (at: string): string => new Date(at).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// A note with one more line, unless it says it already.
export const withLine = (note: string, line: string): string => (note.includes(line) ? note : note.trim() ? `${note.trim()}\n${line}` : line);
