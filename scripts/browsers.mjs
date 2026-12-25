// Which browser the headless tools open (the final render, render.mjs, and the browser walk, e2e/). Shared so both
// look in the same places, in this order:
//   1. CHROME_PATH from .env (any Chromium-based browser);
//   2. Google Chrome and Microsoft Edge where Playwright knows them (Mac, Windows, /opt/google/chrome on Linux);
//   3. on Linux, the usual binaries: Google Chrome from its .deb, Chromium from apt or snap (Ubuntu ships it as a snap);
//   4. a Chromium Playwright downloaded (`npx playwright-core install chromium`), newest first;
//   5. Playwright's default.
// Pure apart from reading the file system through the `exists`/`list` it is given, so it is tested.
import { readdirSync, statSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

export const LINUX_BROWSERS = [
  "/usr/bin/google-chrome-stable",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
  "/usr/bin/microsoft-edge",
];

function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function listDir(path) {
  try {
    return readdirSync(path);
  } catch {
    return [];
  }
}

// Chromium builds under a Playwright browsers folder: chromium-NNNN/chrome-linux*/chrome (also chrome-mac / chrome-win
// layouts), newest first.
export function playwrightChromiums(root, { list = listDir, exists = isFile } = {}) {
  if (!root || root === "0") return [];
  const found = [];
  for (const name of list(root)) {
    if (!/^chromium-\d+$/.test(name)) continue;
    for (const sub of list(join(root, name))) {
      const candidates = sub.startsWith("chrome-linux")
        ? [join(root, name, sub, "chrome")]
        : sub.startsWith("chrome-mac")
          ? [join(root, name, sub, "Chromium.app", "Contents", "MacOS", "Chromium")]
          : sub.startsWith("chrome-win")
            ? [join(root, name, sub, "chrome.exe")]
            : [];
      for (const exe of candidates) if (exists(exe)) found.push(exe);
    }
  }
  return found.sort((a, b) => Number(/chromium-(\d+)/.exec(b)?.[1] ?? 0) - Number(/chromium-(\d+)/.exec(a)?.[1] ?? 0));
}

// The launch options to try, in order. `env` is process.env; `os` is os.platform().
export function browserTries(env = process.env, os = platform(), { list = listDir, exists = isFile, home = homedir() } = {}) {
  const tries = [];
  const seen = new Set();
  const add = (option) => {
    const key = option.executablePath ?? option.channel ?? "default";
    if (seen.has(key)) return;
    seen.add(key);
    tries.push(option);
  };
  if (env.CHROME_PATH) {
    add({ executablePath: env.CHROME_PATH.replace(/^~(?=\/)/, home) });
    // The person named one: that is the one to use.
    return tries;
  }
  add({ channel: "chrome" });
  add({ channel: "msedge" });
  if (os === "linux") for (const path of LINUX_BROWSERS) if (exists(path)) add({ executablePath: path });
  const roots = [env.PLAYWRIGHT_BROWSERS_PATH, os === "darwin" ? join(home, "Library", "Caches", "ms-playwright") : join(home, ".cache", "ms-playwright")];
  for (const root of roots) for (const exe of playwrightChromiums(root, { list, exists })) add({ executablePath: exe });
  add({});
  return tries;
}

// What to tell the person when no browser opened, by system.
export function browserHelp(os = platform()) {
  if (os === "linux")
    return "No encontré un navegador para el render. En Ubuntu: sudo snap install chromium (o instalá Google Chrome), o poné en .env CHROME_PATH=<ruta del navegador>.";
  if (os === "darwin") return "No encontré un navegador para el render. Instalá Google Chrome, o poné en .env CHROME_PATH=<ruta del navegador>.";
  return "No encontré un navegador para el render. Instalá Google Chrome o Edge, o poné en .env CHROME_PATH=<ruta del navegador>.";
}

// How to install ffmpeg, by system (the render's encoder).
export function ffmpegInstall(os = platform()) {
  if (os === "linux") return "En Ubuntu: sudo apt install ffmpeg";
  if (os === "darwin") return "En la Mac: brew install ffmpeg";
  return "Bajalo de ffmpeg.org y dejalo en el PATH";
}

export function ffmpegHelp(os = platform()) {
  return `No encontré ffmpeg, que hace falta para el render final. ${ffmpegInstall(os)} (o volvé a correr bash iniciar.sh).`;
}
