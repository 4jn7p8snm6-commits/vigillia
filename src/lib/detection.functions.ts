import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { coordinatesSchema } from "./coordinates";
import { MAX_IMAGE_CHARS } from "./url-guard";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const inputSchema = z.object({
  image: z.string().max(MAX_IMAGE_CHARS, "Image trop lourde (max 2 Mo).").regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Format d'image non accepté."),
  location: z.string().max(80).optional(),
  coordinates: coordinatesSchema.optional(),
});

export const analyzeSurveillanceFrame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(inputSchema)
  .handler(async ({ data, context }) => {
    const { requireRole } = await import("./roles.server");
    await requireRole(context.supabase, context.userId, ["admin", "agent"]);
    const { analyzeFrame } = await import("./detection.server");
    const { getSettings, applyThreshold, recordDetection } = await import("./monitor.server");
    const { recordAIHealth } = await import("./system-health.server");
    let raw;
    try { raw = await analyzeFrame(data.image, getRequest()); await recordAIHealth(true); }
    catch (error) { await recordAIHealth(false); throw error; }
    const settings = await getSettings();
    const result = applyThreshold(raw, settings.threshold);
    try {
      await recordDetection(result, data.image, data.location, "appareil", data.coordinates);
    } catch (e) {
      console.error("Enregistrement de la détection échoué", e);
    }
    return result;
  });
