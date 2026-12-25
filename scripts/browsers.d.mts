export type BrowserTry = { executablePath?: string; channel?: string };
type Fs = { list?: (path: string) => string[]; exists?: (path: string) => boolean; home?: string };
export const LINUX_BROWSERS: string[];
export function playwrightChromiums(root: string | undefined, fs?: Omit<Fs, "home">): string[];
export function browserTries(env?: Record<string, string | undefined>, os?: string, fs?: Fs): BrowserTry[];
export function browserHelp(os?: string): string;
export function ffmpegHelp(os?: string): string;
export function ffmpegInstall(os?: string): string;
