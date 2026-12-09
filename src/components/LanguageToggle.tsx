import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { translateToSpanish } from "@/lib/translate.functions";
import { Button } from "@/components/ui/button";
import { preferences, withTimeout } from "@/lib/browser-safety";

const CACHE_KEY = "vigillia-es-cache";
const LANG_KEY = "vigillia-lang";
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
type Pair = { fr: string; es: string };
/** Pour chaque texte : la version française d'origine et la version espagnole posée. */
const texts = new WeakMap<Text, Pair>();
const attrs = new WeakMap<Element, Map<string, Pair>>();
const hasLetters = (s: string) => /\p{L}{2,}/u.test(s);

function collect(root: HTMLElement) {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      const p = n.parentElement;
      if (!p || p.closest("script,style,noscript,[data-no-translate]")) return NodeFilter.FILTER_REJECT;
      return hasLetters(n.nodeValue ?? "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  const els = [...root.querySelectorAll<HTMLElement>(ATTRS.map((a) => `[${a}]`).join(","))].filter((e) => !e.closest("[data-no-translate]"));
  return { nodes, els };
}

function loadCache(): Record<string, string> {
  const cache: Record<string, string> = Object.create(null) as Record<string, string>;
  try {
    const stored: unknown = JSON.parse(preferences.get(CACHE_KEY) ?? "{}");
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      for (const [key, value] of Object.entries(stored)) if (typeof value === "string") cache[key] = value;
    }
  } catch { /* Ignore damaged preferences. */ }
  return cache;
}

export function LanguageToggle() {
  const translate = useServerFn(translateToSpanish);
  const [lang, setLang] = useState<"fr" | "es">("fr");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { if (preferences.get(LANG_KEY) === "es") setLang("es"); }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    const root = document.body;
    if (lang === "fr") {
      setBusy(false); setFailed(false);
      const { nodes, els } = collect(root);
      for (const n of nodes) { const p = texts.get(n); if (p && n.nodeValue === p.es) n.nodeValue = p.fr; }
      for (const e of els) for (const [a, p] of attrs.get(e) ?? []) if (e.getAttribute(a) === p.es) e.setAttribute(a, p.fr);
      return;
    }
    const cache = loadCache();
    let running = false, again = false, stopped = false;
    const run = async () => {
      if (running) { again = true; return; }
      running = true;
      const { nodes, els } = collect(root);
      // Source française actuelle de chaque texte (si React l'a changé, on repart du nouveau texte).
      const frOf = (current: string, p: Pair | undefined) => (p && current === p.es ? p.fr : current);
      const missing = new Set<string>();
      for (const n of nodes) { const k = frOf(n.nodeValue ?? "", texts.get(n)).trim(); if (cache[k] === undefined) missing.add(k); }
      for (const e of els) for (const a of ATTRS) { const v = e.getAttribute(a); if (v && hasLetters(v)) { const k = frOf(v, attrs.get(e)?.get(a)).trim(); if (cache[k] === undefined) missing.add(k); } }
      const list = [...missing].filter((s) => s.length <= 1000);
      let error = false;
      if (list.length) setBusy(true);
      for (let i = 0; i < list.length; i += 100) {
        const chunk = list.slice(i, i + 100);
        try { const { translations } = await withTimeout(translate({ data: { texts: chunk } })); chunk.forEach((s, j) => { cache[s] = translations[j] ?? s; }); }
        catch { error = true; }
        if (stopped) { running = false; return; }
      }
      if (stopped) { running = false; return; }
      preferences.set(CACHE_KEY, JSON.stringify(cache));
      setBusy(false); setFailed(error);
      obs.disconnect();
      for (const n of collect(root).nodes) {
        const cur = n.nodeValue ?? ""; const fr = frOf(cur, texts.get(n)); const es = cache[fr.trim()];
        if (es === undefined) continue;
        const out = fr.replace(fr.trim(), es);
        texts.set(n, { fr, es: out });
        if (cur !== out) n.nodeValue = out;
      }
      for (const e of collect(root).els) for (const a of ATTRS) {
        const cur = e.getAttribute(a); if (!cur || !hasLetters(cur)) continue;
        const map = attrs.get(e) ?? new Map<string, Pair>(); attrs.set(e, map);
        const fr = frOf(cur, map.get(a)); const es = cache[fr.trim()];
        if (es === undefined) continue;
        map.set(a, { fr, es }); if (cur !== es) e.setAttribute(a, es);
      }
      obs.observe(root, OBS);
      running = false;
      if (again) { again = false; void run(); }
    };
    let t: ReturnType<typeof setTimeout>;
    const OBS: MutationObserverInit = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] };
    const obs = new MutationObserver((mutations) => {
      const relevant = mutations.some(({ target }) => {
        const element = target instanceof Element ? target : target.parentElement;
        return !element?.closest("script,style,noscript,[data-no-translate]");
      });
      if (relevant) { clearTimeout(t); t = setTimeout(() => void run(), 250); }
    });
    obs.observe(root, OBS);
    void run();
    return () => { stopped = true; obs.disconnect(); clearTimeout(t); setBusy(false); };
  }, [lang, translate]);

  const toggle = () => { const next = lang === "fr" ? "es" : "fr"; preferences.set(LANG_KEY, next); setLang(next); };
  return (
    <Button type="button" variant="outline" data-no-translate onClick={toggle} aria-label={lang === "fr" ? "Traducir al español" : "Revenir en français"}
      title={failed ? "Certaines phrases n'ont pas pu être traduites" : undefined}
      className="fixed bottom-4 right-4 z-[1000] rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-lg"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      {busy ? "Traduciendo…" : lang === "fr" ? "🇪🇸 Español" : "🇫🇷 Français"}{failed && !busy ? " ⚠" : ""}
    </Button>
  );
}
