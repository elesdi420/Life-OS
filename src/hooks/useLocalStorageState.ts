"use client";

import { useCallback, useSyncExternalStore } from "react";

const LS_EVENT = "pos-local-storage-change";

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(LS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(LS_EVENT, handler);
  };
}

export function useLocalStorageValue(
  key: string | undefined,
  defaultValue: string,
): [string, (next: string) => void] {
  const getSnapshot = useCallback(() => {
    if (!key || typeof window === "undefined") return defaultValue;
    try {
      return window.localStorage.getItem(key) ?? defaultValue;
    } catch {
      return defaultValue;
    }
  }, [key, defaultValue]);

  const getServerSnapshot = useCallback(() => defaultValue, [defaultValue]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: string) => {
      if (!key || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(key, next);
        window.dispatchEvent(new Event(LS_EVENT));
      } catch {
        // Ignore storage write errors (e.g. private browsing quota)
      }
    },
    [key],
  );

  return [value, setValue];
}
