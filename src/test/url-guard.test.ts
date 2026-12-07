import { describe, expect, it } from "vitest";
import { checkCameraUrl, isImageBytes } from "@/lib/url-guard";

describe("adresses de caméra", () => {
  it("accepte une caméra publique", () => expect(checkCameraUrl("https://cam.example.com/snapshot.jpg").ok).toBe(true));
  it.each(["http://localhost/x", "http://127.0.0.1/x", "http://192.168.1.50/snapshot.jpg", "http://10.0.0.1/", "http://169.254.169.254/latest", "http://[::1]/", "file:///etc/passwd", "http://cam.local/x", "http://user:pw@cam.example.com/", "http://cam.example.com:22/"])("refuse %s", (u) => expect(checkCameraUrl(u).ok).toBe(false));
});

describe("fichiers image", () => {
  it("reconnaît un JPEG", () => expect(isImageBytes(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0]))).toBe(true));
  it("refuse un fichier non image", () => expect(isImageBytes(new TextEncoder().encode("<html>hello</html>"))).toBe(false));
});
