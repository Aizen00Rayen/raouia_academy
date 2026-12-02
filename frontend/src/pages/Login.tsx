import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { homeForRole, storeSession, type SignedIn } from "@/lib/session";

const Login = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Second step for accounts with two-factor authentication on.
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");

  const done = (data: SignedIn) => {
    storeSession(data);
    toast({ title: t("auth.login.successTitle"), description: t("auth.login.successDesc") });
    navigate(homeForRole(data.user.role, params.get("next")));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: identifier.trim(), password, ...(otpStep ? { otp: otp.trim() } : {}) }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.access) return done(data);
      if (data.otp_required) {
        if (otpStep) setError(t("auth.adminLogin.otpInvalid"));
        setOtpStep(true);
        setOtp("");
        return;
      }
      setError(r.status === 429 ? (data.detail || t("auth.tooManyAttempts")) : t("auth.login.wrongCredentials"));
    } catch {
      setError(t("auth.networkError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t("auth.login.title")} subtitle={t("auth.login.subtitle")}>
      <GoogleButton onSignedIn={done} onError={setError} disabled={busy} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <label className="grid gap-1.5 text-sm font-medium">
          {t("auth.login.identifier")}
          <Input
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            inputMode="email"
            dir="ltr"
            required
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          <span className="flex items-center justify-between">
            {t("auth.password")}
            <Link to="/forgot-password" className="text-xs font-normal text-primary underline underline-offset-2">{t("auth.login.forgot")}</Link>
          </span>
          <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </label>
        {otpStep && (
          <label className="grid gap-1.5 text-sm font-medium">
            {t("auth.adminLogin.otpLabel")}
            <span className="text-xs font-normal text-muted-foreground">{t("auth.adminLogin.otpHelp")}</span>
            <Input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus
              autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" dir="ltr" className="tracking-[0.4em] text-center text-lg" required />
          </label>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full h-11 rounded-full" disabled={busy || !identifier.trim() || !password || (otpStep && otp.length !== 6)}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("auth.login.submit")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("auth.login.noAccount")}{" "}
        <Link to={`/register${params.get("next") ? `?next=${encodeURIComponent(params.get("next")!)}` : ""}`} className="font-semibold text-primary underline underline-offset-2">
          {t("auth.login.createAccount")}
        </Link>
      </p>
    </AuthShell>
  );
};

export default Login;
