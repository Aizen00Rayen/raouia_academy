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
import { track } from "@/lib/pixel";

type Errors = Partial<Record<"full_name" | "email" | "phone" | "password" | "form", string>>;

const Register = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const done = (data: SignedIn) => {
    storeSession(data);
    track("CompleteRegistration");
    toast({ title: t("auth.register.welcomeTitle"), description: t("auth.register.welcomeDesc") });
    navigate(homeForRole(data.user.role, params.get("next") || "/courses"));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (form.full_name.trim().length < 2) e.full_name = t("auth.register.fullNameRequired");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = t("auth.register.emailInvalid");
    if (form.password.length < 8) e.password = t("auth.register.passwordHint");
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const local = validate();
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const r = await fetch("/api/auth/register/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, email: form.email.trim(), full_name: form.full_name.trim() }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.access) return done(data);
      const pick = (v: unknown) => (Array.isArray(v) ? v.join(" ") : typeof v === "string" ? v : undefined);
      setErrors({
        full_name: pick(data.full_name), email: pick(data.email), phone: pick(data.phone), password: pick(data.password),
        form: r.status === 429 ? t("auth.tooManyAttempts") : (pick(data.detail) || (Object.keys(data).length ? undefined : t("auth.register.signupError"))),
      });
    } catch {
      setErrors({ form: t("auth.networkError") });
    } finally {
      setBusy(false);
    }
  };

  const field = (k: "full_name" | "email" | "phone", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <Input value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `${k}-err` : undefined} {...props} />
      {errors[k] && <span id={`${k}-err`} className="text-xs font-normal text-destructive">{errors[k]}</span>}
    </label>
  );

  return (
    <AuthShell title={t("auth.register.title")} subtitle={t("auth.register.subtitle")}>
      <GoogleButton onSignedIn={done} onError={(m) => setErrors({ form: m })} disabled={busy} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {field("full_name", t("auth.register.fullName"), { autoComplete: "name", placeholder: t("auth.register.fullNamePlaceholder") })}
        {field("email", t("auth.register.email"), { type: "email", autoComplete: "email", inputMode: "email", dir: "ltr" })}
        {field("phone", t("auth.register.phone"), { type: "tel", autoComplete: "tel", inputMode: "tel", dir: "ltr", placeholder: "05 / 06 / 07 …" })}
        <label className="grid gap-1.5 text-sm font-medium">
          {t("auth.password")}
          <PasswordInput value={form.password} onChange={set("password")} autoComplete="new-password" aria-invalid={!!errors.password} aria-describedby="password-hint" />
          <span id="password-hint" className={`text-xs font-normal ${errors.password ? "text-destructive" : "text-muted-foreground"}`}>
            {errors.password || t("auth.register.passwordHint")}
          </span>
        </label>
        {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
        <Button type="submit" className="w-full h-11 rounded-full" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : t("auth.register.submit")}
        </Button>
        <p className="text-xs text-muted-foreground">
          {t("auth.register.termsPrefix")} <Link to="/cgv" className="underline">{t("footer.terms")}</Link> · <Link to="/confidentialite" className="underline">{t("footer.privacy")}</Link>
        </p>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("auth.register.haveAccount")}{" "}
        <Link to="/login" className="font-semibold text-primary underline underline-offset-2">{t("auth.register.signIn")}</Link>
      </p>
    </AuthShell>
  );
};

export default Register;
