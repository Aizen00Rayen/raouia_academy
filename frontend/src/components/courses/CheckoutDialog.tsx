// Checkout by CCP / BaridiMob: show where to send the money, collect the
// receipt (photo or PDF), create the order. An admin or manager then checks the
// receipt and opens the course. Card payment (Chargily) will be added later.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Check, Copy, FileCheck2, Loader2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { track } from "@/lib/pixel";
import { leadRef } from "@/lib/leadRef";

interface CcpDetails {
  configured: boolean;
  holder_name: string;
  ccp_account: string;
  ccp_key: string;
  rip: string;
  instructions: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: number;
  courseTitle: string;
  amount: number;
  couponCode?: string;
  /** The chosen offer: course, book or coaching. */
  offer?: string;
  /** Called after the order was created, so the page can show "under review". */
  onOrdered: () => void;
}

const MAX_BYTES = 8 * 1024 * 1024;

const CopyRow = ({ label, value }: { label: string; value: string }) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked: the value is still visible to copy by hand */ }
  };
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-mono text-base font-semibold tracking-wide break-all" dir="ltr">{value}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0 gap-1.5 rounded-full">
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        {copied ? t("checkout.copied") : t("checkout.copy")}
      </Button>
    </div>
  );
};

const CheckoutDialog = ({ open, onOpenChange, courseId, courseTitle, amount, couponCode, offer = "course", onOrdered }: Props) => {
  const { t, i18n } = useTranslation();
  const [details, setDetails] = useState<CcpDetails | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [reference, setReference] = useState<string | null>(null);

  useEffect(() => {
    if (!open || details) return;
    fetch("/api/payment/ccp-details/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDetails(d ?? { configured: false, holder_name: "", ccp_account: "", ccp_key: "", rip: "", instructions: "" }))
      .catch(() => setDetails({ configured: false, holder_name: "", ccp_account: "", ccp_key: "", rip: "", instructions: "" }));
  }, [open, details]);

  const money = amount.toLocaleString(i18n.language === "ar" ? "ar-DZ" : "fr-DZ", { maximumFractionDigits: 0 });

  const pickFile = (f: File | null) => {
    setError("");
    if (f && f.size > MAX_BYTES) {
      setError(t("checkout.fileTooBig"));
      setFile(null);
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    if (!file) { setError(t("checkout.receiptRequired")); return; }
    setSending(true);
    setError("");
    const form = new FormData();
    form.append("item_type", "course");
    form.append("item_id", String(courseId));
    form.append("offer", offer);
    const ref = leadRef();
    if (ref) form.append("lead_ref", ref);
    form.append("receipt", file);
    if (note.trim()) form.append("payer_note", note.trim());
    if (couponCode) form.append("coupon_code", couponCode.toUpperCase());
    try {
      const r = await fetch("/api/payment/orders/", {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` },
        body: form,
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok) {
        setReference(data.reference);
        track("AddPaymentInfo", { content_ids: [String(courseId)], value: amount, currency: "DZD" });
        onOrdered();
      } else {
        const receiptError = Array.isArray(data.receipt) ? data.receipt.join(" ") : data.receipt;
        setError(receiptError || data.error || t("checkout.sendError"));
      }
    } catch {
      setError(t("checkout.networkError"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92svh] overflow-y-auto">
        {reference ? (
          <div className="text-center py-4">
            <FileCheck2 className="h-12 w-12 text-primary mx-auto" aria-hidden="true" />
            <DialogHeader className="mt-4 sm:text-center">
              <DialogTitle className="text-2xl">{t("checkout.sentTitle")}</DialogTitle>
              <DialogDescription className="text-base leading-relaxed">{t("checkout.sentDesc")}</DialogDescription>
            </DialogHeader>
            <p className="mt-5 text-sm text-muted-foreground">{t("checkout.reference")}</p>
            <p className="font-mono text-lg font-bold" dir="ltr">{reference}</p>
            <Button asChild className="mt-6 rounded-full">
              <Link to="/student-dashboard/purchases">{t("checkout.trackOrder")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl">{t("checkout.title")}</DialogTitle>
              <DialogDescription>{courseTitle} · {t(`offers.name.${offer}`)}</DialogDescription>
            </DialogHeader>

            <div className="rounded-xl bg-muted p-4 text-center">
              <p className="text-sm text-muted-foreground">{t("checkout.amountToSend")}</p>
              <p className="font-display text-3xl font-semibold text-primary" dir="ltr">{money} DA</p>
            </div>

            {details === null ? (
              <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : !details.configured ? (
              <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">{t("checkout.notOpen")}</p>
            ) : (
              <>
                <ol className="space-y-5 text-sm">
                  <li>
                    <p className="font-semibold">{t("checkout.step1")}</p>
                    <div className="mt-2 rounded-xl border border-border px-4 divide-y divide-border">
                      <div className="py-2.5">
                        <p className="text-xs text-muted-foreground">{t("checkout.holder")}</p>
                        <p className="font-semibold">{details.holder_name}</p>
                      </div>
                      {details.rip && <CopyRow label={t("checkout.rip")} value={details.rip} />}
                      {details.ccp_account && <CopyRow label={t("checkout.ccp")} value={details.ccp_account} />}
                      {details.ccp_account && details.ccp_key && (
                        <div className="py-2.5">
                          <p className="text-xs text-muted-foreground">{t("checkout.key")}</p>
                          <p className="font-mono text-base font-semibold" dir="ltr">{details.ccp_key}</p>
                        </div>
                      )}
                    </div>
                    {details.instructions && <p className="mt-2 text-muted-foreground whitespace-pre-line">{details.instructions}</p>}
                  </li>
                  <li>
                    <p className="font-semibold">{t("checkout.step2")}</p>
                    <label className="mt-2 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-primary/40 p-4 hover:bg-muted/60 focus-within:outline focus-within:outline-2 focus-within:outline-ring">
                      <Upload className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium truncate">{file ? file.name : t("checkout.chooseReceipt")}</span>
                        <span className="block text-xs text-muted-foreground">{t("checkout.receiptHint")}</span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </li>
                  <li>
                    <label className="font-semibold" htmlFor="payer-note">{t("checkout.noteLabel")}</label>
                    <Input
                      id="payer-note"
                      className="mt-2"
                      value={note}
                      maxLength={255}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={t("checkout.notePlaceholder")}
                    />
                  </li>
                </ol>

                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

                <Button onClick={submit} disabled={sending || !file} size="lg" className="w-full rounded-full bg-cta text-cta-foreground hover:bg-cta/90">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("checkout.send")}
                </Button>
                <p className="text-xs text-center text-muted-foreground">{t("checkout.reviewNote")}</p>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CheckoutDialog;
