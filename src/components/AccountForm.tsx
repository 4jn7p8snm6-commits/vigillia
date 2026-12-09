import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/browser-safety";

function authMessage(error: { code?: string | undefined; message: string }, signup: boolean) {
  if (/email.*(not allowed|invalid)|email_address_invalid/i.test(`${error.code ?? ""} ${error.message}`)) return "Cette adresse email est refusée. Utilisez une adresse réelle qui peut recevoir le lien de confirmation.";
  if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  if (error.code === "user_already_exists") return "Ce compte existe déjà. Connectez-vous avec votre email.";
  if (error.code === "weak_password") return "Mot de passe refusé : trop simple ou déjà apparu dans une fuite de données. Choisissez-en un unique avec majuscules, chiffres et symboles.";
  if (error.code === "email_not_confirmed") return "Confirmez votre adresse avec le lien reçu par email avant de vous connecter.";
  if (error.code === "signup_disabled") return "La création de comptes est actuellement désactivée.";
  if (error.code === "unexpected_failure" || /database error/i.test(error.message)) return "Le service n'a pas pu créer le compte. Réessayez plus tard.";
  if (!signup) return "Email ou mot de passe incorrect.";
  return "Création du compte impossible : " + error.message;
}

export function AccountForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !event.currentTarget.reportValidity()) return;
    const signup = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "signup";
    setBusy(true);
    setMessage(null);
    try {
      const credentials = { email: email.trim(), password };
      const result = await withTimeout(signup
        ? supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin } })
        : supabase.auth.signInWithPassword(credentials));
      if (result.error) { setMessage(authMessage(result.error, signup)); return; }
      if (signup && !result.data.session) {
        setMessage("Demande enregistrée : consultez votre boîte mail et vos courriers indésirables, confirmez votre adresse puis revenez vous connecter. Si vous avez déjà un compte, connectez-vous directement.");
        return;
      }
      if (!result.data.session) { setMessage("La connexion n’a pas été confirmée. Réessayez."); return; }
      onDone();
    } catch {
      setMessage("Le service ne répond pas. Vérifiez votre connexion Internet puis réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3 rounded-lg border border-border bg-card p-4" aria-busy={busy}>
      <h2 className="font-semibold">Connexion de l'équipe</h2>
      <label className="block text-xs">Email<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" /></label>
      <label className="block text-xs">Mot de passe<input type="password" autoComplete="current-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" /></label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" value="signin" size="sm" disabled={busy}><span>Se connecter</span></Button>
        <Button type="submit" value="signup" size="sm" variant="outline" disabled={busy}><span>Créer un compte</span></Button>
      </div>
      {busy && <p role="status" className="text-xs text-muted-foreground"><span>Veuillez patienter…</span></p>}
      {message && <p role="status" className="text-xs text-muted-foreground"><span>{message}</span></p>}
      <p className="text-[11px] text-muted-foreground">Le tout premier compte créé devient administrateur. Les suivants attendent qu'un administrateur leur donne un rôle.</p>
    </form>
  );
}