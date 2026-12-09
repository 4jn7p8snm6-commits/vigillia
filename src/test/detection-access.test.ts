import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: { name: "required-auth" },
  middleware: vi.fn(),
  requireRole: vi.fn(),
  analyze: vi.fn(),
  settings: vi.fn(),
  record: vi.fn(),
  health: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = {
    middleware(items: unknown[]) { mocks.middleware(items); return builder; },
    inputValidator() { return builder; },
    handler(callback: unknown) { return callback; },
  };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("https://vigillia.lovable.app") }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: mocks.auth }));
vi.mock("@/lib/roles.server", () => ({ requireRole: mocks.requireRole }));
vi.mock("@/lib/detection.server", () => ({ analyzeFrame: mocks.analyze }));
vi.mock("@/lib/system-health.server", () => ({ recordAIHealth: mocks.health }));
vi.mock("@/lib/monitor.server", () => ({ getSettings: mocks.settings, applyThreshold: (r: unknown) => r, recordDetection: mocks.record }));
import { analyzeSurveillanceFrame } from "@/lib/detection.functions";

type Invocation = { data: { image: string; location: string }; context: { supabase: object; userId: string } };
// The mock returns the actual handler so authorization ordering can be exercised.
const invoke = analyzeSurveillanceFrame as unknown as (input: Invocation) => Promise<unknown>;
const input = { data: { image: "data:image/jpeg;base64,/9j/", location: "Garage" }, context: { supabase: {}, userId: "member" } };
const result = { incendie: { detecte: true, confiance: 0.9, description: "Feu" }, inondation: { detecte: false, confiance: 0, description: "Non" }, resume: "Feu" };
beforeEach(() => {
  mocks.requireRole.mockReset(); mocks.analyze.mockReset(); mocks.settings.mockReset(); mocks.record.mockReset(); mocks.health.mockReset();
  mocks.analyze.mockResolvedValue(result); mocks.settings.mockResolvedValue({ threshold: 0.5 });
});
describe("Persisted surveillance access", () => {
  it("requires the authenticated server middleware", () => {
    expect(mocks.middleware).toHaveBeenCalledWith([mocks.auth]);
  });
  it("rejects a signed-in user without an authorized role before any side effect", async () => {
    mocks.requireRole.mockRejectedValue(new Error("Accès réservé à l'équipe autorisée."));
    await expect(invoke(input)).rejects.toThrow("équipe autorisée");
    expect(mocks.analyze).not.toHaveBeenCalled();
    expect(mocks.settings).not.toHaveBeenCalled();
    expect(mocks.health).not.toHaveBeenCalled();
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it.each(["admin", "agent"])("allows a verified %s to analyze and record a real incident", async (role) => {
    mocks.requireRole.mockResolvedValue(role);
    await expect(invoke(input)).resolves.toEqual(result);
    expect(mocks.requireRole).toHaveBeenCalledWith(input.context.supabase, "member", ["admin", "agent"]);
    expect(mocks.record).toHaveBeenCalledWith(result, input.data.image, "Garage", "appareil", undefined);
    expect(mocks.health).toHaveBeenCalledWith(true);
  });
});