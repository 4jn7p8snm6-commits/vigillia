import { describe, expect, it } from "vitest";
import { checkCameraUrl, decodeStoredImage, isImageBytes, MAX_IMAGE_BYTES, MAX_IMAGE_CHARS, readCameraImage } from "@/lib/url-guard";

describe("adresses de caméra", () => {
  it("accepte une caméra publique", () => expect(checkCameraUrl("https://cam.example.com/snapshot.jpg").ok).toBe(true));
  it.each(["http://localhost/x", "http://127.0.0.1/x", "http://192.168.1.50/snapshot.jpg", "http://10.0.0.1/", "http://169.254.169.254/latest", "http://[::1]/", "file:///etc/passwd", "http://cam.local/x", "http://user:pw@cam.example.com/", "http://cam.example.com:22/"])("refuse %s", (u) => expect(checkCameraUrl(u).ok).toBe(false));
});

describe("fichiers image", () => {
  it("reconnaît un JPEG", () => expect(isImageBytes(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0]))).toBe(true));
  it("refuse un fichier non image", () => expect(isImageBytes(new TextEncoder().encode("<html>hello</html>"))).toBe(false));
  it("refuse une image de plus de 2 000 000 octets avant le décodage", () => {
    const bytes = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    bytes[0] = 0xff; bytes[1] = 0xd8;
    expect(() => decodeStoredImage(`data:image/jpeg;base64,${bytes.toString("base64")}`)).toThrow("Image trop lourde");
  });
  it("refuse une chaîne excessive avant toute allocation", () => {
    expect(() => decodeStoredImage("A".repeat(MAX_IMAGE_CHARS + 1))).toThrow("Image trop lourde");
  });
  it("conserve le type réel du fichier enregistré", () => {
    expect(decodeStoredImage("data:image/png;base64,iVBORw==")).toMatchObject({ contentType: "image/png", extension: "png" });
  });
  it("rejette le contenu non image et le base64 invalide", () => {
    expect(() => decodeStoredImage("data:image/jpeg;base64,PGh0bWw+")).toThrow("Format");
    expect(() => decodeStoredImage("data:image/jpeg;base64,!!!!")).toThrow("Format");
  });
  it("annule un téléchargement dépassant 2 Mo sans taille annoncée", async () => {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_IMAGE_BYTES));
        controller.enqueue(new Uint8Array(1));
      },
      cancel() { cancelled = true; },
    });
    await expect(readCameraImage(new Response(stream))).rejects.toThrow("Image trop lourde");
    expect(cancelled).toBe(true);
  });
  it("lit une petite image même sans Content-Length", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff]);
    await expect(readCameraImage(new Response(bytes))).resolves.toEqual(bytes);
  });
});
