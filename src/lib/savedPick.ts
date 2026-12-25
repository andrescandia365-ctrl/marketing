// A choice kept in this browser (the model picked last). A private window keeps it only for this page.
import { useState } from "react";

export function useSavedPick(key: string): [string, (id: string) => void] {
  const [pick, setPick] = useState(() => {
    try {
      return localStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  return [
    pick,
    (id) => {
      setPick(id);
      try {
        localStorage.setItem(key, id);
      } catch {
        // Nothing to do: the page still has it.
      }
    },
  ];
}
