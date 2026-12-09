/** Preferences are optional: unavailable storage must never break the app. */
export const preferences = {
  get(key: string): string | null {
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  set(key: string, value: string): void {
    try { window.localStorage.setItem(key, value); } catch { /* Session continues without persistence. */ }
  },
  remove(key: string): void {
    try { window.localStorage.removeItem(key); } catch { /* Storage is optional. */ }
  },
};

/** Bound UI waits and release timers on both successful and failed requests. */
export async function withTimeout<T>(request: PromiseLike<T>, milliseconds = 20000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(request),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), milliseconds); }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}