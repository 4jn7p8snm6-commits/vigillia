type Row = { created_at: string; source: string; location: string | null; fire: boolean; flood: boolean; fire_conf: number; flood_conf: number; severity: string | null; summary: string | null; false_alert: boolean | null; reviewed_at: string | null };

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // évite l'exécution de formules dans Excel
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Rapport CSV des incidents (sans photos ni adresses de caméra). */
export function detectionsToCsv(rows: Row[]) {
  const head = ["Date", "Source", "Lieu", "Type", "Confiance incendie %", "Confiance inondation %", "Gravité", "Résumé", "Vérification", "Vérifiée le"];
  const lines = rows.map((r) => [r.created_at, r.source, r.location, [r.fire && "Incendie", r.flood && "Inondation"].filter(Boolean).join(" + "), Math.round(r.fire_conf * 100), Math.round(r.flood_conf * 100), r.severity, r.summary, r.false_alert === null ? "Non vérifiée" : r.false_alert ? "Fausse alerte" : "Vraie alerte", r.reviewed_at].map(cell).join(";"));
  return "\uFEFF" + [head.map(cell).join(";"), ...lines].join("\n");
}
