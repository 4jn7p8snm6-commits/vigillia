import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Flame,
  Waves,
  ShieldCheck,
  Camera,
  CameraOff,
  Upload,
  AlertTriangle,
  Loader2,
  Trash2,

} from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeSurveillanceFrame } from "@/lib/detection.functions";
import { NotificationSettings } from "@/components/NotificationSettings";
import { NotificationHistory } from "@/components/NotificationHistory";
import { DetectionDemo } from "@/components/DetectionDemo";
import { LocationPicker } from "@/components/LocationPicker";
import { frameCoordinates, type Coordinates } from "@/lib/coordinates";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { surveillanceQuery } from "@/lib/surveillance.functions";
import { SurveillanceStats } from "@/components/SurveillanceStats";
import { SystemStatus } from "@/components/SystemStatus";
import type { DetectionResult } from "@/lib/detection.server";
import { preferences } from "@/lib/browser-safety";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "VigilIA — Détection d'incendies et d'inondations par IA" },
      {
        name: "description",
        content:
          "Surveillance en direct par intelligence artificielle : détection automatique des incendies et inondations sur le flux de votre caméra, avec alertes instantanées.",
      },
      { property: "og:title", content: "VigilIA — Détection d'incendies et d'inondations par IA" },
      {
        property: "og:description",
        content:
          "Surveillance en direct par IA : détection automatique des incendies et inondations avec alertes instantanées.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type HistoryEntry = {
  id: number;
  time: string;
  result: DetectionResult;
  alert: boolean;
};

const ANALYSIS_INTERVAL_MS = 5000;

function playAlertSound() {
  try {
    const ctx = new AudioContext();
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.value = 880;
      const start = ctx.currentTime + i * 0.25;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.start(start);
      osc.stop(start + 0.2);
    }
    setTimeout(() => ctx.close(), 1500);
  } catch {
    // audio indisponible
  }
}

function ConfidenceBar({ label, value, danger }: { label: string; value: number; danger: boolean }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={danger ? "font-semibold text-danger" : "text-muted-foreground"}>{pct} %</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all duration-500 ${danger ? "bg-danger" : "bg-safe"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

type SourceMode = "webcam" | "ipcam";

function Index() {
  const analyze = useServerFn(analyzeSurveillanceFrame);
  const queryClient = useQueryClient();
  const overviewQuery = useQuery(surveillanceQuery);
  const [deviceCoordinates, setDeviceCoordinates] = useState<Coordinates | null>(null);
  const [ipCoordinates, setIpCoordinates] = useState<Coordinates | null>(null);
  const coordinatesRef = useRef<{ webcam: Coordinates | null; ipcam: Coordinates | null }>({ webcam: null, ipcam: null });
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const busyRef = useRef(false);
  const ipUrlRef = useRef("");

  const [sourceMode, setSourceMode] = useState<SourceMode>("webcam");
  const [ipUrl, setIpUrl] = useState("");
  const [ipPreview, setIpPreview] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [monitoring, setMonitoring] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<DetectionResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [cameraLocation, setCameraLocation] = useState("");
  const locationRef = useRef("");
  const [historyKey, setHistoryKey] = useState(0);

  const alertActive =
    lastResult !== null && (lastResult.incendie.detecte || lastResult.inondation.detecte);

  const stopMonitoring = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setMonitoring(false);
  }, []);

  const stopCamera = useCallback(() => {
    stopMonitoring();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setIpPreview(null);
    setCameraOn(false);
  }, [stopMonitoring]);

  // Récupère une image depuis l'URL d'une caméra IP (snapshot JPEG)
  const captureIpFrame = useCallback(async (): Promise<string | null> => {
    const url = ipUrlRef.current.trim();
    if (!url) return null;
    try {
      const bust = (url.includes("?") ? "&" : "?") + "_t=" + Date.now();
      const res = await fetch(url + bust);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob.type.startsWith("image/")) throw new Error("La réponse n'est pas une image");
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      setIpPreview(dataUrl);
      return dataUrl;
    } catch (e) {
      setCameraError(
        "Caméra IP injoignable : " +
          (e instanceof Error ? e.message : "erreur réseau") +
          ". Vérifiez l'URL et que la caméra autorise l'accès (CORS).",
      );
      return null;
    }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      setCameraError(
        "Impossible d'accéder à la caméra. Vérifiez les autorisations du navigateur, ou utilisez l'import d'image ci-dessous.",
      );
    }
  };

  const captureFrame = (): string | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return null;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 768 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7);
  };

  const runAnalysis = useCallback(async (image: string, source: SourceMode | "upload") => {
    if (busyRef.current) return;
    busyRef.current = true;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const result = await analyze({ data: { image, location: locationRef.current || undefined, coordinates: frameCoordinates(source, source === "upload" ? null : coordinatesRef.current[source]) } });
      setLastResult(result);
      const alert = result.incendie.detecte || result.inondation.detecte;
      if (alert) {
        playAlertSound();
        setHistoryKey((k) => k + 1);
        void queryClient.invalidateQueries({ queryKey: ["surveillance"] });
      }
      setHistory((prev) =>
        [
          {
            id: Date.now(),
            time: new Date().toLocaleTimeString("fr-FR"),
            result,
            alert,
          },
          ...prev,
        ].slice(0, 50),
      );
    } catch (error) {
      setAnalysisError(
        error instanceof Error ? error.message : "L'analyse a échoué. Nouvelle tentative au prochain cycle.",
      );
    } finally {
      busyRef.current = false;
      setAnalyzing(false);
    }
  }, [analyze, queryClient]);

  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const requestWakeLock = async () => {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock) wakeLockRef.current = await nav.wakeLock.request("screen");
    } catch {
      // non pris en charge
    }
  };

  const beginMonitoringLoop = (mode: SourceMode) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setMonitoring(true);
    preferences.set("vigilia-auto", "1");
    preferences.set("vigilia-mode", mode);
    void requestWakeLock();
    const tick = async () => {
      const frame = mode === "ipcam" ? await captureIpFrame() : captureFrame();
      if (frame) void runAnalysis(frame, mode);
    };
    void tick();
    timerRef.current = setInterval(() => void tick(), ANALYSIS_INTERVAL_MS);
  };

  const startMonitoring = () => {
    if (sourceMode === "webcam") {
      if (!cameraOn) return;
      beginMonitoringLoop("webcam");
    } else {
      if (!ipUrl.trim()) {
        setCameraError("Indiquez l'URL de votre caméra IP (ex. http://192.168.1.50/snapshot.jpg).");
        return;
      }
      setCameraError(null);
      ipUrlRef.current = ipUrl;
      preferences.set("vigilia-ipurl", ipUrl.trim());
      setCameraOn(true);
      beginMonitoringLoop("ipcam");
    }
  };

  const manualStop = () => {
    preferences.remove("vigilia-auto");
    void wakeLockRef.current?.release();
    wakeLockRef.current = null;
    stopMonitoring();
  };

  // Mode 24/7 : reprise automatique à l'ouverture et au retour au premier plan
  useEffect(() => {
    const savedLoc = preferences.get("vigilia-location") ?? "";
    setCameraLocation(savedLoc);
    locationRef.current = savedLoc;
    const savedUrl = preferences.get("vigilia-ipurl");
    if (savedUrl) {
      setIpUrl(savedUrl);
      ipUrlRef.current = savedUrl;
    }
    const resume = async () => {
      if (preferences.get("vigilia-auto") !== "1") return;
      if (document.visibilityState !== "visible") return;
      const mode: SourceMode = preferences.get("vigilia-mode") === "ipcam" ? "ipcam" : "webcam";
      setSourceMode(mode);
      if (mode === "ipcam") {
        if (ipUrlRef.current) {
          setCameraOn(true);
          beginMonitoringLoop("ipcam");
        }
        return;
      }
      if (!streamRef.current || !streamRef.current.active) {
        await startCamera();
      }
      if (streamRef.current?.active) beginMonitoringLoop("webcam");
    };
    void resume();
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    // Réduit la photo (max 1280 px, JPEG) pour rester sous la limite de 2 Mo.
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) { setAnalysisError("Format d'image non reconnu."); event.target.value = ""; return; }
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    await runAnalysis(canvas.toDataURL("image/jpeg", 0.85), "upload");
    event.target.value = "";
  };

  return (
    <div className="min-h-screen bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
              <ShieldCheck className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">VigilIA</h1>
              <p className="text-xs text-muted-foreground">
                Détection d'incendies et d'inondations par IA
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                monitoring
                  ? "bg-safe/15 text-safe"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${monitoring ? "animate-pulse-alert bg-safe" : "bg-muted-foreground"}`}
              />
              {monitoring ? "Surveillance active" : "En veille"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <nav className="mb-5 flex flex-wrap gap-2" aria-label="Pages de VigillIA">
          <Button variant="ghost" size="sm" asChild><Link to="/cadre"><AlertTriangle /><span>Cadre d'utilisation</span></Link></Button>
          <Button variant="ghost" size="sm" asChild><Link to="/equipe"><ShieldCheck />Espace équipe</Link></Button>
        </nav>
        {alertActive && (
          <div className="mb-6 animate-pulse-alert rounded-xl border border-danger bg-danger/15 p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-6 w-6 shrink-0 text-danger" />
              <div>
                <p className="text-glow-danger font-bold text-danger">
                  ALERTE —{" "}
                  {[
                    lastResult.incendie.detecte ? "Incendie détecté" : null,
                    lastResult.inondation.detecte ? "Inondation détectée" : null,
                  ]
                    .filter(Boolean)
                    .join(" et ")}
                </p>
                <p className="text-sm text-foreground/80">{lastResult.resume}</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex border-b border-border">
                <button
                  onClick={() => setSourceMode("webcam")}
                  className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
                    sourceMode === "webcam"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  Caméra de l'appareil
                </button>
                <button
                  onClick={() => setSourceMode("ipcam")}
                  className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors ${
                    sourceMode === "ipcam"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  Caméra IP (24/7)
                </button>
              </div>
              {sourceMode === "ipcam" && (
                <div className="border-b border-border p-3">
                  <input
                    type="url"
                    value={ipUrl}
                    onChange={(e) => setIpUrl(e.target.value)}
                    placeholder="URL de l'image de la caméra, ex. http://192.168.1.50/snapshot.jpg"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Indiquez l'adresse d'une image (snapshot) de votre caméra IP. L'URL est mémorisée et la surveillance reprend toute seule.
                  </p>
                </div>
              )}
              <div className="relative aspect-video bg-secondary scanline">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${sourceMode === "webcam" && cameraOn ? "" : "hidden"}`}
                />
                {sourceMode === "ipcam" && ipPreview && (
                  <img src={ipPreview} alt="Flux caméra IP" className="h-full w-full object-cover" />
                )}
                {(!cameraOn || (sourceMode === "ipcam" && !ipPreview)) && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                    <CameraOff className="h-10 w-10" />
                    <p className="text-sm">
                      {sourceMode === "ipcam" ? "En attente du flux de la caméra IP…" : "Caméra désactivée"}
                    </p>
                  </div>
                )}
                {analyzing && (
                  <div className="absolute top-3 right-3 flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs backdrop-blur">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Analyse en cours…
                  </div>
                )}
                {monitoring && (
                  <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-danger/90 px-3 py-1 text-xs font-semibold text-danger-foreground">
                    <span className="h-2 w-2 animate-pulse-alert rounded-full bg-danger-foreground" />
                    REC
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-border p-4">
                {sourceMode === "webcam" &&
                  (!cameraOn ? (
                    <button
                      onClick={startCamera}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                    >
                      <Camera className="h-4 w-4" />
                      Activer la caméra
                    </button>
                  ) : (
                    <button
                      onClick={stopCamera}
                      className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground transition-colors hover:bg-accent"
                    >
                      <CameraOff className="h-4 w-4" />
                      Couper la caméra
                    </button>
                  ))}

                {(sourceMode === "ipcam" || cameraOn) &&
                  (!monitoring ? (
                    <button
                      onClick={startMonitoring}
                      className="inline-flex items-center gap-2 rounded-lg bg-safe px-4 py-2 text-sm font-semibold text-safe-foreground transition-colors hover:bg-safe/90"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Démarrer la surveillance
                    </button>
                  ) : (
                    <button
                      onClick={manualStop}
                      className="inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-danger-foreground transition-colors hover:bg-danger/90"
                    >
                      Arrêter la surveillance
                    </button>
                  ))}

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-accent">
                  <Upload className="h-4 w-4" />
                  Analyser une image
                  <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                </label>
              </div>
            </div>

            {cameraError && (
              <p className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
                {cameraError}
              </p>
            )}
            {analysisError && (
              <p className="mt-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
                {analysisError}
              </p>
            )}

            {lastResult && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-4 ${
                    lastResult.incendie.detecte
                      ? "border-danger bg-danger/10"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Flame
                      className={`h-5 w-5 ${lastResult.incendie.detecte ? "text-danger" : "text-muted-foreground"}`}
                    />
                    <h2 className="font-semibold">Incendie</h2>
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                        lastResult.incendie.detecte
                          ? "bg-danger text-danger-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {lastResult.incendie.detecte ? "DÉTECTÉ" : "Aucun signe"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{lastResult.incendie.description}</p>
                  <div className="mt-3">
                    <ConfidenceBar
                      label="Niveau de confiance"
                      value={lastResult.incendie.confiance}
                      danger={lastResult.incendie.detecte}
                    />
                  </div>
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    lastResult.inondation.detecte
                      ? "border-danger bg-danger/10"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Waves
                      className={`h-5 w-5 ${lastResult.inondation.detecte ? "text-danger" : "text-muted-foreground"}`}
                    />
                    <h2 className="font-semibold">Inondation</h2>
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${
                        lastResult.inondation.detecte
                          ? "bg-danger text-danger-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {lastResult.inondation.detecte ? "DÉTECTÉE" : "Aucun signe"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{lastResult.inondation.description}</p>
                  <div className="mt-3">
                    <ConfidenceBar
                      label="Niveau de confiance"
                      value={lastResult.inondation.confiance}
                      danger={lastResult.inondation.detecte}
                    />
                  </div>
                </div>
              </div>
            )}
            <DetectionDemo />
          </section>

          <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <label htmlFor="cam-location" className="text-sm font-semibold">Lieu de la caméra</label>
            <input
              id="cam-location"
              value={cameraLocation}
              maxLength={80}
              onChange={(e) => {
                setCameraLocation(e.target.value);
                locationRef.current = e.target.value;
                preferences.set("vigilia-location", e.target.value);
              }}
              placeholder="Ex : Entrepôt nord, Garage…"
              className="mt-2 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-muted-foreground">Indiqué dans chaque notification d'alerte.</p>
            <LocationPicker key={sourceMode} value={sourceMode === "webcam" ? deviceCoordinates : ipCoordinates} allowDevice={sourceMode === "webcam"} onChange={(coordinates) => {
              coordinatesRef.current[sourceMode] = coordinates;
              if (sourceMode === "webcam") setDeviceCoordinates(coordinates); else setIpCoordinates(coordinates);
            }} />
            <p className="mt-2 text-xs text-muted-foreground">Les photos importées ne prennent pas la position de cet appareil. Pour une caméra IP distante, saisissez sa position réelle.</p>
          </div>
          <NotificationSettings location={cameraLocation} onSent={() => setHistoryKey((k) => k + 1)} />
          <NotificationHistory refreshKey={historyKey} />
          <aside className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border p-4">
              <h2 className="font-semibold">Historique des analyses</h2>
              {history.length > 0 && (
                <button
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Effacer
                </button>
              )}
            </div>
            <div className="max-h-[32rem] overflow-y-auto p-2">
              {history.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">
                  Aucune analyse pour le moment. Démarrez la surveillance ou importez une image.
                </p>
              ) : (
                <ul className="space-y-2">
                  {history.map((entry) => (
                    <li
                      key={entry.id}
                      className={`rounded-lg border p-3 text-sm ${
                        entry.alert ? "border-danger/50 bg-danger/10" : "border-border bg-secondary/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">{entry.time}</span>
                        {entry.alert ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
                            <AlertTriangle className="h-3 w-3" />
                            Alerte
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-safe">RAS</span>
                        )}
                      </div>
                      <p className="mt-1 text-foreground/90">{entry.result.resume}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
          </div>
        </div>

        <div className="mt-8 grid gap-8 border-t border-border pt-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          {overviewQuery.data ? <SurveillanceStats overview={overviewQuery.data.overview} /> : <section><h2 className="text-lg font-semibold">Statistiques</h2><p className="mt-3 text-sm text-muted-foreground">{overviewQuery.isError ? "Statistiques indisponibles." : "Chargement…"}</p></section>}
          <SystemStatus overview={overviewQuery.data?.overview} error={overviewQuery.isError} syncing={overviewQuery.isFetching} />
        </div>
        <p className="mt-8 text-center text-xs text-muted-foreground">
          VigilIA analyse une image toutes les {ANALYSIS_INTERVAL_MS / 1000} secondes pendant la
          surveillance. Les alertes sont données à titre indicatif et ne remplacent pas les systèmes
          de sécurité certifiés.
        </p>
      </main>
    </div>
  );
}
