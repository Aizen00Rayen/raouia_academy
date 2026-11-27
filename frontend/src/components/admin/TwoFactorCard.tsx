import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";
import { ShieldAlert, ShieldCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";


/** Admin two-factor authentication (TOTP) setup. The QR code is rendered
 *  locally: the secret never leaves the browser/server pair. */
const TwoFactorCard = () => {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [disabling, setDisabling] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get<{ enabled: boolean }>("/auth/2fa/").then((d) => setEnabled(d.enabled)).catch(() => {});
  }, []);

  const call = async (action: string, body?: Record<string, unknown>) => {
    setBusy(true);
    setError("");
    try {
      return await api.post<{ enabled?: boolean; secret?: string; otpauth_uri?: string }>(`/auth/2fa/${action}/`, body ?? {});
    } catch (e) {
      setError((e as Error).message || t("security.genericError"));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const startSetup = async () => {
    const data = await call("setup");
    if (data) setSetup({ secret: data.secret, qr: await QRCode.toDataURL(data.otpauth_uri, { margin: 1, width: 192 }) });
  };

  const confirm = async () => {
    const data = await call(disabling ? "disable" : "enable", { code });
    if (data) {
      setEnabled(data.enabled);
      setSetup(null);
      setDisabling(false);
      setCode("");
    }
  };

  if (enabled === null) return null;

  const codeForm = (
    <div className="flex flex-col sm:flex-row gap-2 mt-4">
      <Input
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="123456"
        value={code}
        onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }}
        className="sm:w-40 text-center font-mono tracking-[0.4em]"
        aria-label={t("security.codeLabel")}
      />
      <Button onClick={confirm} disabled={busy || code.length !== 6} className="gap-2">
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        {disabling ? t("security.confirmDisable") : t("security.confirmEnable")}
      </Button>
      <Button variant="ghost" onClick={() => { setSetup(null); setDisabling(false); setCode(""); setError(""); }}>
        {t("security.cancel")}
      </Button>
    </div>
  );

  return (
    <section
      className={`mb-6 rounded-2xl border p-5 ${enabled ? "border-green-500/30 bg-green-500/5" : "border-amber-500/40 bg-amber-500/10"}`}
      aria-labelledby="twofa-title"
    >
      <div className="flex items-start gap-3">
        {enabled ? <ShieldCheck className="h-6 w-6 text-green-600 shrink-0" /> : <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0" />}
        <div className="flex-1 min-w-0">
          <h2 id="twofa-title" className="font-semibold text-foreground">
            {enabled ? t("security.enabledTitle") : t("security.disabledTitle")}
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {enabled ? t("security.enabledDesc") : t("security.disabledDesc")}
          </p>

          {!enabled && !setup && (
            <Button className="mt-4" onClick={startSetup} disabled={busy}>{t("security.enable")}</Button>
          )}
          {enabled && !disabling && (
            <Button variant="outline" className="mt-4" onClick={() => setDisabling(true)}>{t("security.disable")}</Button>
          )}

          {setup && (
            <div className="mt-4 flex flex-col md:flex-row gap-5 items-start">
              <img src={setup.qr} alt={t("security.qrAlt")} width={192} height={192} className="rounded-lg border border-border bg-white p-1" />
              <div className="text-sm">
                <ol className="list-decimal ps-5 space-y-1 text-muted-foreground">
                  <li>{t("security.step1")}</li>
                  <li>{t("security.step2")}</li>
                  <li>{t("security.step3")}</li>
                </ol>
                <p className="mt-3 text-xs text-muted-foreground">{t("security.manualKey")}</p>
                <code className="block mt-1 break-all rounded border border-border bg-background px-2 py-1 font-mono text-xs text-foreground select-all">{setup.secret}</code>
                {codeForm}
              </div>
            </div>
          )}
          {disabling && codeForm}
          {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
        </div>
      </div>
    </section>
  );
};

export default TwoFactorCard;
