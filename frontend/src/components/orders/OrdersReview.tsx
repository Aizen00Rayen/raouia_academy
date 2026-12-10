// Review of CCP / BaridiMob orders, for admins and managers: look at the
// receipt, then approve (the course opens for the student) or reject with a
// reason the student will see.
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

type Status = "pending" | "paid" | "rejected" | "all";

export interface ReviewOrder {
  id: number;
  reference: string;
  student: { id: number; name: string; email: string; phone: string };
  course_id: number;
  course_title: string;
  offer?: string;
  upgrade_from?: string;
  amount: string;
  coupon_code: string;
  payer_note: string;
  status: "pending" | "paid" | "rejected" | "failed" | "canceled";
  rejection_reason: string;
  receipt_url: string | null;
  created_at: string;
  reviewed_by: string;
  reviewed_at: string | null;
}

const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("access_token")}` });

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-gold/20 text-foreground",
  paid: "bg-primary/10 text-primary",
  rejected: "bg-destructive/10 text-destructive",
};

/** Shows the receipt itself when it is an image; PDFs (or failures) fall back to a link. */
const ReceiptPreview = ({ url, label }: { url: string; label: string }) => {
  const [isImage, setIsImage] = useState(true);
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="group block">
      {isImage ? (
        <img
          src={url}
          alt={label}
          onError={() => setIsImage(false)}
          className="w-full max-h-72 object-contain rounded-lg border border-border bg-muted"
        />
      ) : (
        <span className="flex items-center justify-center gap-2 rounded-lg border border-border bg-muted p-6 text-sm font-semibold text-primary">
          <ExternalLink className="h-4 w-4" /> {label}
        </span>
      )}
    </a>
  );
};

const OrdersReview = ({ onCountChange }: { onCountChange?: (pending: number) => void }) => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [status, setStatus] = useState<Status>("pending");
  const [orders, setOrders] = useState<ReviewOrder[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  const locale = i18n.language === "ar" ? "ar-DZ" : "fr-DZ";
  const money = (v: string) => Number(v).toLocaleString(locale, { maximumFractionDigits: 0 });
  // Digits-only date and time (dd/mm/yyyy hh:mm) read the same in Arabic and French.
  const when = (iso: string) => new Date(iso).toLocaleString("fr-DZ", { dateStyle: "short", timeStyle: "short" });

  const load = useCallback(async () => {
    setOrders(null);
    try {
      const r = await fetch(`/api/payment/orders/review/?status=${status}`, { headers: auth() });
      const data = r.ok ? await r.json() : [];
      setOrders(data);
      if (status === "pending") onCountChange?.(data.length);
    } catch {
      setOrders([]);
    }
  }, [status, onCountChange]);

  useEffect(() => { load(); }, [load]);

  const act = async (id: number, action: "approve" | "reject") => {
    setBusyId(id);
    try {
      const r = await fetch(`/api/payment/orders/${id}/${action}/`, {
        method: "POST",
        headers: { ...auth(), "Content-Type": "application/json" },
        body: JSON.stringify(action === "reject" ? { reason } : {}),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast({ variant: "destructive", title: t("orders.errorTitle"), description: data.error || t("orders.actionError") });
        return;
      }
      toast({ title: action === "approve" ? t("orders.approved") : t("orders.rejected") });
      setRejectingId(null);
      setReason("");
      load();
    } catch {
      toast({ variant: "destructive", title: t("orders.errorTitle"), description: t("orders.actionError") });
    } finally {
      setBusyId(null);
    }
  };

  const quickReasons = [t("orders.reasonAmount"), t("orders.reasonUnreadable"), t("orders.reasonAccount")];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {(["pending", "paid", "rejected", "all"] as Status[]).map((s) => (
          <Button
            key={s}
            size="sm"
            variant={status === s ? "default" : "outline"}
            className="rounded-full"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
          >
            {t(`orders.filters.${s}`)}
          </Button>
        ))}
        <Button size="sm" variant="ghost" className="ms-auto gap-2" onClick={load}>
          <RefreshCw className="h-4 w-4" /> {t("orders.refresh")}
        </Button>
      </div>

      {orders === null ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : orders.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
          {t(status === "pending" ? "orders.emptyPending" : "orders.empty")}
        </p>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-border bg-card p-4 md:p-5">
              <div className="grid gap-5 md:grid-cols-[1fr_280px]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold" dir="ltr">{o.reference}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[o.status] ?? "bg-muted"}`}>
                      {t(`orders.statuses.${o.status}`, { defaultValue: o.status })}
                    </span>
                    <span className="text-xs text-muted-foreground" dir="ltr">{when(o.created_at)}</span>
                  </div>

                  <p className="mt-3 text-2xl font-display font-semibold text-primary" dir="ltr">{money(o.amount)} DA</p>
                  <p className="font-semibold">{o.course_title}</p>
                  {o.offer && (
                    <p className="text-sm text-primary">
                      {t(`offers.name.${o.offer}`)}{o.upgrade_from ? ` · ${t("offers.upgradeFrom", { from: t(`offers.name.${o.upgrade_from}`) })}` : ""}
                    </p>
                  )}
                  {o.coupon_code && <p className="text-sm text-muted-foreground">{t("orders.coupon")}: <span className="font-mono" dir="ltr">{o.coupon_code}</span></p>}

                  <dl className="mt-3 grid gap-1 text-sm">
                    <div><dt className="inline text-muted-foreground">{t("orders.student")}: </dt><dd className="inline font-medium">{o.student.name}</dd></div>
                    <div><dt className="inline text-muted-foreground">{t("orders.email")}: </dt><dd className="inline" dir="ltr">{o.student.email}</dd></div>
                    {o.student.phone && (
                      <div><dt className="inline text-muted-foreground">{t("orders.phone")}: </dt><dd className="inline"><a className="underline" href={`tel:${o.student.phone}`} dir="ltr">{o.student.phone}</a></dd></div>
                    )}
                    {o.payer_note && <div><dt className="inline text-muted-foreground">{t("orders.note")}: </dt><dd className="inline">{o.payer_note}</dd></div>}
                  </dl>

                  {o.status === "rejected" && o.rejection_reason && (
                    <p className="mt-3 text-sm text-destructive">{t("orders.reason")}: {o.rejection_reason}</p>
                  )}
                  {o.reviewed_by && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t("orders.reviewedBy", { name: o.reviewed_by })}
                      {o.reviewed_at && <> · <span dir="ltr">{when(o.reviewed_at)}</span></>}
                    </p>
                  )}

                  {o.status === "pending" && (
                    <div className="mt-5">
                      {rejectingId === o.id ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {quickReasons.map((q) => (
                              <button key={q} type="button" onClick={() => setReason(q)} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted">
                                {q}
                              </button>
                            ))}
                          </div>
                          <textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            maxLength={500}
                            rows={2}
                            placeholder={t("orders.reasonPlaceholder")}
                            aria-label={t("orders.reason")}
                            className="w-full rounded-lg border border-input bg-background p-3 text-sm"
                          />
                          <div className="flex gap-2">
                            <Button size="sm" variant="destructive" disabled={!reason.trim() || busyId === o.id} onClick={() => act(o.id, "reject")}>
                              {t("orders.confirmReject")}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => { setRejectingId(null); setReason(""); }}>{t("orders.cancel")}</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <Button className="gap-2 rounded-full" disabled={busyId === o.id} onClick={() => act(o.id, "approve")}>
                            {busyId === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {t("orders.approve")}
                          </Button>
                          <Button variant="outline" className="gap-2 rounded-full" disabled={busyId === o.id} onClick={() => { setRejectingId(o.id); setReason(""); }}>
                            <X className="h-4 w-4" /> {t("orders.reject")}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {o.receipt_url ? (
                  <ReceiptPreview url={o.receipt_url} label={t("orders.openReceipt")} />
                ) : (
                  <p className="text-sm text-muted-foreground">{t("orders.noReceipt")}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default OrdersReview;
