// Copying a text. A button that says when it is done; and, for the long prompts that go to claude.ai or Grok, the text
// shown below to copy by hand when the browser does not let the app use the clipboard.
import { useState } from "react";
import { copyText } from "../lib/files.ts";
import { Button, Spinner, inputClass } from "./ui.tsx";

// "yes" for a moment after a copy; "error" when the browser refused it.
export function useCopied(): ["" | "yes" | "error", (text: string) => Promise<void>] {
  const [copied, setCopied] = useState<"" | "yes" | "error">("");
  async function copy(text: string) {
    try {
      await copyText(text);
      setCopied("yes");
    } catch {
      setCopied("error");
    }
    setTimeout(() => setCopied(""), 1600);
  }
  return [copied, copy];
}

export function CopyButton({
  text,
  idle = "Copiar",
  variant = "primary",
  className = "px-3 py-1.5 text-xs",
  title,
  disabled,
}: {
  text: string;
  idle?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  const [copied, copy] = useCopied();
  return (
    <Button variant={variant} className={className} title={title} disabled={disabled} onClick={() => void copy(text)}>
      {copied === "yes" ? "Copiado ✓" : copied === "error" ? "No se pudo copiar" : idle}
    </Button>
  );
}

// A prompt's copy: `status` says what to do next, `shown` is the text to copy by hand (ShownPrompt), or null.
export function usePromptCopy() {
  const [status, setStatus] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  async function copy(text: string, next: string) {
    try {
      await copyText(text);
      setShown(null);
      setStatus(next);
    } catch {
      setShown(text);
      setStatus("No pude copiar solo: seleccioná el texto de abajo y copialo.");
    }
  }
  return { status, setStatus, shown, setShown, copy };
}

export function ShownPrompt({ text, rows = 6, className = "", label = "Prompt para copiar" }: { text: string | null; rows?: number; className?: string; label?: string }) {
  if (text === null) return null;
  return <textarea readOnly className={`${inputClass} font-mono text-[11px] ${className}`} rows={rows} value={text} aria-label={label} onFocus={(e) => e.target.select()} />;
}

// Code written by Opus in claude.ai (a code scene, the series' mascot): copy the prompt, or with a key ask the writer,
// and paste the reply back.
export function OpusPrompt({
  copier,
  prompt,
  next,
  ask,
  draft,
  onDraft,
  placeholder,
  label,
}: {
  copier: ReturnType<typeof usePromptCopy>;
  prompt: () => string;
  // What to do once it is copied.
  next: string;
  // With a key: the button that sends the same prompt to the writer. Null: copy and paste only.
  ask: { label: string; working: boolean; disabled: boolean; run: () => void } | null;
  draft: string;
  onDraft: (text: string) => void;
  placeholder: string;
  label: string;
}) {
  const { shown, setShown, copy } = copier;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => void copy(prompt(), next)}>
          Copiar el prompt para Opus
        </Button>
        <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setShown(shown === null ? prompt() : null)}>
          {shown === null ? "Ver el prompt" : "Ocultar el prompt"}
        </Button>
        {ask && (
          <Button variant="secondary" className="px-2 py-1 text-xs" disabled={ask.disabled} onClick={ask.run}>
            {ask.working ? <Spinner /> : null} {ask.label}
          </Button>
        )}
      </div>
      <ShownPrompt text={shown} rows={8} label="Prompt para Opus" />
      <textarea
        className={`${inputClass} font-mono text-[11px]`}
        rows={8}
        value={draft}
        spellCheck={false}
        placeholder={placeholder}
        aria-label={label}
        onChange={(e) => onDraft(e.target.value)}
      />
    </>
  );
}
