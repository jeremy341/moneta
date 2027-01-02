// Some answers change only when the collectors run, yet every page asks for them.

/**
 * Keeps the answer of `read` for `ms` milliseconds. Calls that arrive while it is still being read
 * share it, and a failure is not kept. Everyone gets the same value, so nobody may change it.
 */
export function briefly<T>(read: () => Promise<T>, ms = 30_000) {
  let kept: { at: number; value: Promise<T> } | undefined;
  return () => {
    if (!kept || Date.now() - kept.at >= ms) {
      const value = read();
      kept = { at: Date.now(), value };
      value.catch(() => {
        if (kept?.value === value) kept = undefined;
      });
    }
    return kept.value;
  };
}
