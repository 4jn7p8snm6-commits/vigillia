import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { describe, expect, it, vi } from "vitest";
import { requireRole, roleOf } from "@/lib/roles.server";
function client(roles: string[], error: object | null = null) {
  const eq = vi.fn(async () => ({ data: roles.map((role) => ({ role })), error }));
  return { db: { from: () => ({ select: () => ({ eq }) }) } as unknown as SupabaseClient<Database>, eq };
}
describe("Verified team roles", () => {
  it("recognizes the administrator even when an agent role also exists", async () => {
    const { db, eq } = client(["agent", "admin"]);
    await expect(roleOf(db, "owner")).resolves.toBe("admin");
    expect(eq).toHaveBeenCalledWith("user_id", "owner");
  });
  it("does not disguise a failed lookup as a missing role", async () => {
    await expect(roleOf(client([], { message: "failure" }).db, "owner")).rejects.toThrow("vérifier votre rôle");
  });
  it("rejects members without a role", async () => {
    await expect(requireRole(client([]).db, "member", ["admin", "agent"])).rejects.toThrow("équipe autorisée");
  });
  it("does not let an agent perform administrator actions", async () => {
    await expect(requireRole(client(["agent"]).db, "agent", ["admin"])).rejects.toThrow("équipe autorisée");
  });
});