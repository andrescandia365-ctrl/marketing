// Runs a program the person installed (Demucs, WhisperX) to its end, stopping it after `timeoutMs`. `say` puts each
// failure in the caller's words; `failed` gets the end of what the program printed as errors ("" when nothing).
import { spawn } from "node:child_process";
import { ClockError } from "../shared/clock.ts";

export function run(
  cmd: string,
  args: string[],
  o: { cwd: string; timeoutMs: number; say: { slow: string; missing: (why: string) => string; failed: (errors: string, code: number | null) => string } },
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: o.cwd, stdio: ["ignore", "pipe", "pipe"] });
    let errors = "";
    // Read and dropped: a program that fills the pipe stops and waits for ever.
    child.stdout.resume();
    child.stderr.on("data", (chunk: Buffer) => {
      errors = (errors + chunk.toString()).slice(-2000);
    });
    const fail = (why: string) => {
      clearTimeout(timer);
      reject(new ClockError(why));
    };
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      fail(o.say.slow);
    }, o.timeoutMs);
    child.on("error", (error) => fail(o.say.missing(error.message)));
    child.on("close", (code) => {
      if (code !== 0) return fail(o.say.failed(errors.trim(), code));
      clearTimeout(timer);
      resolve();
    });
  });
}
