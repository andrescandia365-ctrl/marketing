// Small texts the whole interface writes the same way.

// An error as the person reads it.
export const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// When something happened: "4 oct, 18:05".
export const when = (at: string): string => new Date(at).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
