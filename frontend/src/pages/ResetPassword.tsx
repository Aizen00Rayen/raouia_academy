import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Loader2 } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import PasswordInput from "@/components/auth/PasswordInput";
import { Button } from "@/components/ui/button";

const ResetPassword = () => {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const uid = params.get("uid") || "";
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError(t("auth.register.passwordHint")); return; }
    if (password !== confirm) { setError(t("auth.reset.mismatch")); return; }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/auth/password/reset/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, token, password }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) setDone(true);
      else setError(Array.isArray(data.password) ? data.password.join(" ") : (r.status === 400 && !data.password ? t("auth.reset.invalidLink") : t("auth.networkError")));
    } catch {
      setError(t("auth.networkError"));
    } finally {
      setBusy(false);
    }
  };

  if (!uid || !token) {
    return (
      <AuthShell title={t("auth.reset.title")}>
        <p className="text-muted-foreground">{t("auth.reset.invalidLink")}</p>
        <Link to="/forgot-password" className="mt-6 inline-block font-semibold text-primary underline underline-offset-2">{t("auth.reset.newLink")}</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t("auth.reset.title")} subtitle={done ? undefined : t("auth.reset.subtitle")}>
      {done ? (
        <div className="text-center">
          <CheckCircle2 className="h-10 w-10 text-primary mx-auto" aria-hidden="true" />
          <p className="mt-4">{t("auth.reset.done")}</p>
          <Button asChild className="mt-6 rounded-full"><Link to="/login">{t("auth.reset.toLogin")}</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">
            {t("auth.reset.newPassword")}
            <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            <span className="text-xs font-normal text-muted-foreground">{t("auth.register.passwordHint")}</span>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            {t("auth.reset.confirm")}
            <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {error === t("auth.reset.invalidLink") && (
            <Link to="/forgot-password" className="block text-sm font-semibold text-primary underline underline-offset-2">{t("auth.reset.newLink")}</Link>
          )}
          <Button type="submit" className="w-full h-11 rounded-full" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("auth.reset.submit")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
};

export default ResetPassword;
