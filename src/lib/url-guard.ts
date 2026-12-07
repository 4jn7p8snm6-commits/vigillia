/** Refuse les adresses internes ou privées pour que l'app ne puisse pas être forcée à sonder un réseau interne. */
function privateV4(h: string) {
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

export function checkCameraUrl(raw: string): { ok: true; url: URL } | { ok: false; reason: string } {
  let url: URL;
  try { url = new URL(raw); } catch { return { ok: false, reason: "Adresse invalide." }; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, reason: "L'adresse doit commencer par http:// ou https://." };
  if (url.username || url.password) return { ok: false, reason: "Identifiants interdits dans l'adresse." };
  if (url.port && !["80", "443", "8080", "8443"].includes(url.port)) return { ok: false, reason: "Port non autorisé (80, 443, 8080 ou 8443)." };
  const h = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h.includes(".") || h === "localhost" || /\.(local|localhost|internal|lan|home|intranet)$/.test(h)) return { ok: false, reason: "Adresse interne non autorisée : la caméra doit être accessible depuis internet." };
  if (h.includes(":")) return { ok: false, reason: "Adresses IPv6 non prises en charge." };
  if (privateV4(h)) return { ok: false, reason: "Adresse de réseau privé non autorisée : la caméra doit être accessible depuis internet." };
  return { ok: true, url };
}

export const MAX_IMAGE_BYTES = 2_000_000;
/** Taille max d'une image encodée en base64 (data URL comprise). */
export const MAX_IMAGE_CHARS = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 40;

export function isImageBytes(b: Uint8Array) {
  const jpeg = b[0] === 0xff && b[1] === 0xd8;
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const webp = b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45;
  return jpeg || png || webp;
}
