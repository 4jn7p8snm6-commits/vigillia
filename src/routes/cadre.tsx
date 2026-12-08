import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ChevronDown, Phone, ShieldCheck, Eye, Database, Scale, Check } from "lucide-react";

export const Route = createFileRoute("/cadre")({
  head: () => ({
    meta: [
      { title: "Cadre d’utilisation et confidentialité — VigillIA" },
      { name: "description", content: "Limites, usage prévu et traitement des données personnelles de VigillIA." },
      { property: "og:title", content: "Cadre d’utilisation et confidentialité — VigillIA" },
      { property: "og:description", content: "Ce que fait VigillIA, ses limites et le traitement des images." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Cadre,
});

const sections = [
  { icon: Eye, title: "Ce que fait VigillIA", body: ["Les images des caméras sont analysées par une IA généraliste (GPT-6 Astra), qui signale des signes visuels d’incendie ou d’inondation.", "Chaque alerte peut être vérifiée par une personne (vraie ou fausse) pour mesurer la fiabilité réelle."] },
  { icon: Database, title: "Données traitées", body: ["Seules les images ayant déclenché une alerte sont conservées dans un espace privé.", "Les images sans danger sont analysées et ne sont pas conservées.", "La position de l’appareil est utilisée uniquement avec votre consentement explicite et toujours de manière approximative.", "Les abonnements aux notifications ne contiennent ni nom ni adresse email."] },
  { icon: Scale, title: "Avant une utilisation dans l’espace public", body: ["Toute caméra filmant la voie publique nécessite les autorisations prévues par la loi et l’information des personnes filmées (RGPD).", "Le responsable du traitement, la durée de conservation et le contact pour exercer vos droits seront définis avec l’organisme qui déploiera le système."] },
];

const checks = ["Je comprends que VigillIA ne prévient pas le 112", "En cas de danger, j’appelle moi-même le 112", "J’ai l’autorisation d’utiliser cette caméra"];

function Cadre() {
  const [open, setOpen] = useState<number | null>(0);
  const [done, setDone] = useState<boolean[]>(checks.map(() => false));
  const all = done.every(Boolean);
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 text-sm sm:p-6" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
      <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Retour</Link>
      <h1 className="text-2xl font-bold">Cadre d’utilisation et confidentialité</h1>

      <section className="rounded-xl border border-danger/50 bg-danger/10 p-4">
        <h2 className="font-semibold">VigillIA est un outil d’aide, pas un service d’urgence</h2>
        <p className="mt-1">VigillIA ne prévient ni les pompiers, ni la police, ni le 112. Le système est expérimental et n’est pas certifié pour la sécurité publique.</p>
        <a href="tel:112" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-danger px-4 py-2 font-semibold text-danger-foreground transition hover:opacity-90"><Phone className="h-4 w-4" />Appeler le 112</a>
      </section>

      <div className="space-y-2">
        {sections.map((s, i) => {
          const Icon = s.icon; const isOpen = open === i;
          return (
            <section key={s.title} className="overflow-hidden rounded-xl border border-border bg-card">
              <button onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen} className="flex w-full items-center gap-3 p-4 text-left hover:bg-secondary/50">
                <Icon className="h-5 w-5 text-primary" />
                <span className="flex-1 font-semibold">{s.title}</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && <ul className="list-disc space-y-1 px-4 pb-4 pl-12 text-muted-foreground">{s.body.map((b) => <li key={b}>{b}</li>)}</ul>}
            </section>
          );
        })}
      </div>

      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><ShieldCheck className="h-5 w-5 text-primary" />Vérifiez que vous avez bien compris</h2>
        <div className="space-y-2">
          {checks.map((c, i) => (
            <button key={c} onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))} className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${done[i] ? "border-primary bg-primary/10" : "border-border hover:bg-secondary/50"}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded border ${done[i] ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{done[i] && <Check className="h-3 w-3" />}</span>
              {c}
            </button>
          ))}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-all" style={{ width: `${(done.filter(Boolean).length / checks.length) * 100}%` }} /></div>
        {all && <p className="mt-2 font-medium text-primary">Vous connaissez maintenant les limites de VigillIA.</p>}
      </section>
    </main>
  );
}
