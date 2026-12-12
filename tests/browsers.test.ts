import assert from "node:assert/strict";
import { test } from "node:test";
import { browserHelp, browserTries, ffmpegHelp, playwrightChromiums } from "../scripts/browsers.mjs";

const tree: Record<string, string[]> = {
  "/pw": ["chromium-1100", "chromium-1200", "firefox-1", "ffmpeg-1"],
  "/pw/chromium-1100": ["chrome-linux"],
  "/pw/chromium-1200": ["chrome-linux64"],
};
const files = new Set(["/pw/chromium-1100/chrome-linux/chrome", "/pw/chromium-1200/chrome-linux64/chrome", "/snap/bin/chromium"]);
const fs = { list: (p: string) => tree[p] ?? [], exists: (p: string) => files.has(p), home: "/home/andres" };

test("Playwright's Chromium builds are found newest first", () => {
  assert.deepEqual(playwrightChromiums("/pw", fs), ["/pw/chromium-1200/chrome-linux64/chrome", "/pw/chromium-1100/chrome-linux/chrome"]);
  assert.deepEqual(playwrightChromiums("0", fs), []);
});

test("on Ubuntu the snap Chromium is tried after Chrome and Edge, before Playwright's and the default", () => {
  const tries = browserTries({ PLAYWRIGHT_BROWSERS_PATH: "/pw" }, "linux", fs);
  assert.deepEqual(tries, [
    { channel: "chrome" },
    { channel: "msedge" },
    { executablePath: "/snap/bin/chromium" },
    { executablePath: "/pw/chromium-1200/chrome-linux64/chrome" },
    { executablePath: "/pw/chromium-1100/chrome-linux/chrome" },
    {},
  ]);
});

test("CHROME_PATH is the only browser tried, with ~ expanded", () => {
  assert.deepEqual(browserTries({ CHROME_PATH: "~/bin/chrome" }, "linux", fs), [{ executablePath: "/home/andres/bin/chrome" }]);
});

test("the help says how to install on each system, never Homebrew on Linux", () => {
  assert.match(browserHelp("linux"), /snap install chromium/);
  assert.match(ffmpegHelp("linux"), /sudo apt install ffmpeg/);
  assert.doesNotMatch(ffmpegHelp("linux"), /brew/);
  assert.match(ffmpegHelp("darwin"), /brew install ffmpeg/);
});
