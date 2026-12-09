import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Download, LogOut, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getMyRole, listTeam, setTeamRole } from "@/lib/team.functions";
import { exportDetectionsCsv } from "@/lib/monitor.functions";
import { CloudMonitor } from "@/components/CloudMonitor";
import { AccountForm } from "@/components/AccountForm";
import { withTimeout } from "@/lib/browser-safety";

export const Route = createFileRoute("/equipe")({
  head: () => ({
    meta: [
      { title: "Espace équipe — VigillIA" },
      { name: "description", content: "Connexion de l'équipe, réglages caméra, rôles et export des incidents VigillIA." },
      { property: "og:title", content: "Espace équipe — VigillIA" },
      { property: "og:description", content: "Accès réservé à l'équipe autorisée." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Equipe,
});

type Me = { role: "admin" | "agent" | null; email: string | null };
type Member = Awaited<ReturnType<typeof listTeam>>[number];

function Equipe() {
  const fetchRole = useServerFn(getMyRole); const fetchTeam = useServerFn(listTeam);
  const changeRole = useServerFn(setTeamRole); const exportCsv = useServerFn(exportDetectionsCsv);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [team, setTeam] = useState<Member[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    setLoading(true); setMsg(null);
    try {
    const { data, error } = await withTimeout(supabase.auth.getUser());
    if (error && error.name !== "AuthSessionMissingError") throw error;
    setSignedIn(!!data.user);
    setMe(null); setTeam([]);
    if (!data.user) return;
    const m = await withTimeout(fetchRole()) as Me; setMe(m);
    if (m.role === "admin") setTeam(await withTimeout(fetchTeam()));
    } catch {
      setMsg("Espace équipe indisponible. Vérifiez votre connexion puis réessayez.");
    } finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);

  const signOut = async () => {
    setLoading(true); setMsg(null);
    try {
      const { error } = await withTimeout(supabase.auth.signOut({ scope: "local" }));
      if (error) throw error;
      setMe(null); setTeam([]); setSignedIn(false);
    } catch { setMsg("Déconnexion impossible. Réessayez."); }
    finally { setLoading(false); }
  };

  const download = async () => {
    try {
      const { csv } = await exportCsv();
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = `vigillia-incidents-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch { setMsg("Export impossible."); }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4 text-sm sm:p-6" style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}>
      <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Retour</Link>
      <h1 className="text-2xl font-bold">Espace équipe</h1>
      {loading && <p role="status" className="text-muted-foreground">Chargement…</p>}
      {signedIn === false && <AccountForm onDone={() => void refresh()} />}
      {signedIn && me && (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-card p-4">
            <p className="min-w-0 truncate">{me.email} · <strong>{me.role === "admin" ? "Administrateur" : me.role === "agent" ? "Agent" : "En attente d'un rôle"}</strong></p>
             <Button size="sm" variant="ghost" disabled={loading} onClick={() => void signOut()}><LogOut />Déconnexion</Button>
          </div>
          {me.role === null && <p className="text-muted-foreground">Demandez à un administrateur de vous attribuer le rôle Agent.</p>}
          {me.role && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="font-semibold">Rapport des incidents</h2>
              <p className="mt-1 text-xs text-muted-foreground">Tableau (Excel, LibreOffice) des 100 derniers incidents : date, lieu, type, confiance, gravité et vérification. Sans photos ni adresse de caméra.</p>
              <Button className="mt-3" size="sm" onClick={() => void download()}><Download />Exporter en CSV</Button>
            </div>
          )}
          {me.role && <CloudMonitor />}
          {me.role === "admin" && (
            <div className="rounded-xl border border-border bg-card p-4">
              <h2 className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4" />Membres et rôles</h2>
              <ul className="mt-3 space-y-2">
                {team.map((u) => (
                  <li key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <span className="min-w-0 truncate">{u.email}{u.me ? " (vous)" : ""}</span>
                    <select disabled={u.me} value={u.role} aria-label={`Rôle de ${u.email}`} className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                      onChange={(e) => void changeRole({ data: { user_id: u.id, role: e.target.value as "admin" | "agent" | "lecteur" } }).then(refresh).catch(() => setMsg("Changement de rôle impossible."))}>
                      <option value="admin">Administrateur</option><option value="agent">Agent</option><option value="lecteur">Sans accès</option>
                    </select>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-muted-foreground">Agent : voit les réglages et exporte les incidents. Administrateur : modifie aussi la caméra et les rôles.</p>
            </div>
          )}
        </>
      )}
      {msg && <div role="alert" className="space-y-2">
        <p className="text-xs text-danger">{msg}</p>
        <Button size="sm" variant="outline" disabled={loading} onClick={() => void refresh()}>Réessayer</Button>
        {signedIn && !me && <Button size="sm" variant="ghost" disabled={loading} onClick={() => void signOut()}><LogOut />Déconnexion</Button>}
      </div>}
    </main>
  );
}
