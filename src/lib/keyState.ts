// Whether the app has an AI writer key, for the components far from App's status ("Sin clave", idea 81): App sets it
// when the status loads, and each writer button shows its claude.ai box when there is no key.
import { useSyncExternalStore } from "react";

let noKey = false;
const listeners = new Set<() => void>();

export function setNoKey(value: boolean): void {
  if (value === noKey) return;
  noKey = value;
  for (const l of listeners) l();
}

export function useNoKey(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => noKey,
    () => noKey,
  );
}
