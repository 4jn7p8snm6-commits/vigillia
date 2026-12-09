import { beforeEach, describe, expect, it, vi } from "vitest";

type Subscription = { id: string; endpoint: string; auth: string; p256dh: string; label: string | null };
const state = vi.hoisted(() => ({ rows: new Map<string, Subscription>(), events: [] as unknown[] }));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      let command = "select";
      let update: Partial<Subscription> = {};
      const filters: [string, unknown][] = [];
      const execute = () => {
        const rows = [...state.rows.values()].filter((row) => filters.every(([key, value]) => row[key as keyof Subscription] === value));
        if (command === "delete") for (const row of rows) state.rows.delete(row.endpoint);
        if (command === "update") for (const row of rows) Object.assign(row, update);
        return { data: rows[0] ?? null, error: null };
      };
      const query = {
        async upsert(row: Omit<Subscription, "id">, options: { ignoreDuplicates?: boolean }) {
          if (!options.ignoreDuplicates || !state.rows.has(row.endpoint)) state.rows.set(row.endpoint, { ...row, id: "device" });
          return { error: null };
        },
        update(value: Partial<Subscription>) { command = "update"; update = value; return query; },
        delete() { command = "delete"; return query; },
        select() { return query; },
        eq(key: string, value: unknown) { filters.push([key, value]); return query; },
        async maybeSingle() { return execute(); },
        async insert(value: unknown) { if (table === "alert_events") state.events.push(value); return { error: null }; },
        then(resolve: (value: ReturnType<typeof execute>) => unknown) { return Promise.resolve(execute()).then(resolve); },
      };
      return query;
    },
  },
}));
vi.mock("@pushforge/builder", () => ({ buildPushHTTPRequest: vi.fn(async () => ({ endpoint: "https://push.example.test/device", headers: {}, body: "test" })) }));

import { removeOwnSubscription, saveSubscription, sendTest } from "@/lib/push.server";

const owner = { endpoint: "https://push.example.test/device", auth: "owner-secret", p256dh: "owner-key", label: "Garage" };

beforeEach(() => { state.rows.clear(); state.events.length = 0; vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 201 }))); });

describe("Device ownership", () => {
  it("cannot remove a device with another device's secret", async () => {
    await saveSubscription(owner);
    await removeOwnSubscription(owner.endpoint, "attacker-secret");
    expect(state.rows.get(owner.endpoint)?.auth).toBe("owner-secret");
    await removeOwnSubscription(owner.endpoint, owner.auth);
    expect(state.rows.size).toBe(0);
  });
  it("cannot send a test without the device secret", async () => {
    await saveSubscription(owner);
    await expect(sendTest(owner.endpoint, "attacker-secret")).rejects.toThrow("pas enregistré");
    expect(fetch).not.toHaveBeenCalled();
    expect(state.events).toHaveLength(0);
  });
  it("sends a test only with the matching device secret", async () => {
    await saveSubscription(owner);
    await expect(sendTest(owner.endpoint, owner.auth)).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(state.events).toHaveLength(1);
  });
  it("cannot replace either of an existing device's encryption keys", async () => {
    await saveSubscription(owner);
    await expect(saveSubscription({ ...owner, auth: "attacker-secret" })).rejects.toThrow("autres clés");
    await expect(saveSubscription({ ...owner, p256dh: "attacker-key" })).rejects.toThrow("autres clés");
    expect(state.rows.get(owner.endpoint)).toMatchObject(owner);
  });
  it("does not overwrite the winning registration during a race", async () => {
    const results = await Promise.allSettled([saveSubscription(owner), saveSubscription({ ...owner, auth: "attacker-secret", p256dh: "attacker-key" })]);
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    expect(state.rows.get(owner.endpoint)).toMatchObject(owner);
  });
  it("lets the same device update its camera label", async () => {
    await saveSubscription(owner);
    await saveSubscription({ ...owner, label: "Entrée" });
    expect(state.rows.get(owner.endpoint)?.label).toBe("Entrée");
  });
});