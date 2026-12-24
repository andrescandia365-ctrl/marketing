// A file from disk as the answer to a request, streamed: whole, or the byte range asked for. A <video> seeks by ranges
// (the preview and the render page jump to exact frames), and a long clip is never read whole into memory.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import type { Context } from "hono";

// `missing`: what to throw when there is no such file.
export async function sendFile(c: Context, path: string, type: string, missing: Error): Promise<Response> {
  const size = await stat(path).then(
    (s) => (s.isFile() ? s.size : null),
    () => null,
  );
  if (size === null) throw missing;
  const stream = (options?: { start: number; end: number }) => Readable.toWeb(createReadStream(path, options)) as ReadableStream;
  const head = { "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
  const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "");
  if (!range || (!range[1] && !range[2])) return c.body(stream(), 200, { ...head, "Content-Length": String(size) });
  // "bytes=100-", "bytes=100-199", or the last bytes: "bytes=-500".
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) return c.body(null, 416, { "Content-Range": `bytes */${size}` });
  return c.body(stream({ start, end }), 206, { ...head, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) });
}
