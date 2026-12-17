import { useEffect, useState } from 'react';

// Bump the version when the shape of persisted data changes, so old data is ignored.
const PREFIX = 'autohelp:v1:';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked (private mode): the app keeps working in memory.
  }
}

/** useState that survives page reloads. `toStorable` trims what gets written (e.g. large photos). */
export function usePersistentState<T>(key: string, initial: T, toStorable: (value: T) => unknown = (v) => v) {
  const [value, setValue] = useState<T>(() => read(key, initial));
  useEffect(() => { write(key, toStorable(value)); }, [key, value]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, setValue] as const;
}
