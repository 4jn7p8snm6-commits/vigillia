import { afterEach, describe, expect, it, vi } from "vitest";
import { preferences, withTimeout } from "@/lib/browser-safety";

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe("Optional preferences", () => {
  it("keeps pages usable when browser storage is denied", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("denied"); });
    expect(preferences.get("vigillia-lang")).toBeNull();
    expect(() => preferences.set("vigillia-lang", "es")).not.toThrow();
    expect(() => preferences.remove("vigillia-lang")).not.toThrow();
  });
});

describe("Bounded requests", () => {
  it("ends stalled requests after 20 seconds", async () => {
    vi.useFakeTimers();
    const request = withTimeout(new Promise<never>(() => {}));
    const assertion = expect(request).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(20000);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });
  it("clears the timeout when a request completes", async () => {
    vi.useFakeTimers();
    await expect(withTimeout(Promise.resolve("ok"))).resolves.toBe("ok");
    expect(vi.getTimerCount()).toBe(0);
  });
});