// Admin only: the CCP / BaridiMob account buyers send their transfers to.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

interface Details {
  configured?: boolean;
  holder_name: string;
  ccp_account: string;
  ccp_key: string;
  rip: string;
  instructions: string;
}

const EMPTY: Details = { holder_name: "", ccp_account: "", ccp_key: "", rip: "", instructions: "" };

const CcpDetailsForm = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [form, setForm] = useState<Details>(EMPTY);
  const [configured, setConfigured] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/payment/ccp-details/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) { setForm({ ...EMPTY, ...d }); setConfigured(!!d.configured); } })
      .catch(() => {});
  }, []);

  const set = (k: keyof Details) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setSaving(true);
    try {
      const r = await fetch("/api/payment/ccp-details/", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          holder_name: form.holder_name, ccp_account: form.ccp_account, ccp_key: form.ccp_key,
          rip: form.rip, instructions: form.instructions,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        setConfigured(!!data.configured);
        toast({ title: t("orders.ccp.saved") });
      } else {
        const msg = Object.entries(data).map(([k, v]) => `${t(`orders.ccp.${k}`, { defaultValue: k })}: ${[v].flat().join(" ")}`).join(" · ");
        toast({ variant: "destructive", title: t("orders.errorTitle"), description: msg || t("orders.actionError") });
      }
    } finally {
      setSaving(false);
    }
  };

  const field = (k: keyof Details, numeric = false) => (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{t(`orders.ccp.${k}`)}</span>
      <Input value={form[k] as string} onChange={set(k)} inputMode={numeric ? "numeric" : undefined} dir={numeric ? "ltr" : undefined} />
    </label>
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-4 md:p-5 mb-8" aria-labelledby="ccp-title">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 id="ccp-title" className="font-semibold text-lg">{t("orders.ccp.title")}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${configured ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
          {configured ? t("orders.ccp.open") : t("orders.ccp.closed")}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {field("holder_name")}
        {field("rip", true)}
        {field("ccp_account", true)}
        {field("ccp_key", true)}
      </div>
      <label className="mt-3 grid gap-1 text-sm">
        <span className="font-medium">{t("orders.ccp.instructions")}</span>
        <textarea value={form.instructions} onChange={set("instructions")} rows={2} maxLength={2000} className="rounded-md border border-input bg-background p-3 text-sm" />
      </label>
      <Button className="mt-4 rounded-full" onClick={save} disabled={saving}>{t("orders.ccp.save")}</Button>
    </section>
  );
};

export default CcpDetailsForm;
