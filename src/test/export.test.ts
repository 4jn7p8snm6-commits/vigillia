import { describe, expect, it } from "vitest";
import { detectionsToCsv } from "@/lib/export";

const row = { created_at: "2026-12-01", source: "cloud", location: "=HACK()", fire: true, flood: false, fire_conf: 0.9, flood_conf: 0, severity: "CRITIQUE", summary: 'Feu "visible"', false_alert: false, reviewed_at: null };

describe("export CSV", () => {
  it("neutralise les formules et marque la vérification", () => {
    const csv = detectionsToCsv([row]);
    expect(csv).toContain(`"'=HACK()"`);
    expect(csv).toContain('"Vraie alerte"');
    expect(csv).toContain('"Feu ""visible"""');
  });
});
