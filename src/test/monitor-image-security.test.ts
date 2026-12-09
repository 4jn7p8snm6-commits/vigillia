import { beforeEach, describe, expect, it, vi } from "vitest";
const calls = vi.hoisted(() => ({ upload: vi.fn(async () => ({ error: null })), insert: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  storage: { from: () => ({ upload: calls.upload }) },
  from: () => ({ insert: calls.insert }),
} }));
vi.mock("@/lib/push.server", () => ({ notifyDetection: vi.fn() }));
import { recordDetection } from "@/lib/monitor.server";
import { MAX_IMAGE_BYTES } from "@/lib/url-guard";

const fire = { incendie: { detecte: true, confiance: 0.9, description: "Feu" }, inondation: { detecte: false, confiance: 0, description: "Non" }, resume: "Feu" };
beforeEach(() => vi.clearAllMocks());
describe("Detection storage limits", () => {
  it.each(["appareil", "cloud"])("rejects oversized %s images without storing any record", async (source) => {
    const bytes = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    bytes[0] = 0xff; bytes[1] = 0xd8;
    await expect(recordDetection(fire, bytes.toString("base64"), "Garage", source)).rejects.toThrow("Image trop lourde");
    expect(calls.upload).not.toHaveBeenCalled();
    expect(calls.insert).not.toHaveBeenCalled();
  });
  it("stores a supported image with its actual type", async () => {
    await recordDetection(fire, "data:image/png;base64,iVBORw==", "Garage", "appareil");
    expect(calls.upload).toHaveBeenCalledWith(expect.stringMatching(/\.png$/), expect.any(Uint8Array), { contentType: "image/png" });
    expect(calls.insert).toHaveBeenCalledTimes(1);
  });
});