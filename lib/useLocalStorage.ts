"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * useState that persists to localStorage. Starts with `initial` on the server and first
 * client render (avoids hydration mismatch), then loads the saved value. `ready` is true
 * once loading finished. All storage access is wrapped in try/catch (private mode etc.).
 */
export function useLocalStorage<T>(key: string, initial: T, sanitize?: (raw: unknown) => T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const sanitizeRef = useRef(sanitize);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        setValue(sanitizeRef.current ? sanitizeRef.current(parsed) : (parsed as T));
      }
    } catch {
      /* ignore corrupted or blocked storage */
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked - app still works for this session */
    }
  }, [key, value, ready]);

  const remove = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }, [key]);

  return [value, setValue, { ready, remove }] as const;
}
