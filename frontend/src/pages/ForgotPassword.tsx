import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, MailCheck } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/auth/password/forgot/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (r.ok) setSent(true);
      else setError(r.status === 429 ? t("auth.tooManyAttempts") : t("auth.networkError"));
    } catch {
      setError(t("auth.networkError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t("auth.forgot.title")} subtitle={sent ? undefined : t("auth.forgot.subtitle")}>
      {sent ? (
        <div className="text-center">
          <MailCheck className="h-10 w-10 text-primary mx-auto" aria-hidden="true" />
          <p className="mt-4 text-foreground">{t("auth.forgot.sent")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("auth.forgot.sentHint")}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-1.5 text-sm font-medium">
            {t("auth.register.email")}
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" dir="ltr" required />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full h-11 rounded-full" disabled={busy || !email.includes("@")}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("auth.forgot.submit")}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-semibold text-primary underline underline-offset-2">{t("auth.forgot.backToLogin")}</Link>
      </p>
    </AuthShell>
  );
};

export default ForgotPassword;
