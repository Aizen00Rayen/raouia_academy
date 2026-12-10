import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Receipt } from "lucide-react";

interface PaymentRow {
  offer?: string;
  id: number;
  item_type: string;
  title: string;
  amount: string;
  status: "pending" | "paid" | "failed" | "canceled" | "rejected";
  reference: string;
  rejection_reason?: string;
  receipt_url?: string | null;
  created_at: string;
}

const STATUS_STYLE: Record<PaymentRow["status"], string> = {
  paid: "bg-primary/10 text-primary",
  pending: "bg-gold/20 text-foreground",
  failed: "bg-destructive/10 text-destructive",
  canceled: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/10 text-destructive",
};

/** The student's own payments, newest first. */
const PurchaseHistory = () => {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState<PaymentRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/payment/my-payments/", { headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => { if (!cancelled) setRows(data); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, []);

  const locale = i18n.language === "ar" ? "ar-DZ" : "fr-DZ";
  const money = (v: string) => Number(v).toLocaleString(locale, { maximumFractionDigits: 0 });

  if (error) return <p className="text-muted-foreground">{t("studentDashboard.purchases.loadError")}</p>;
  if (rows === null) return <p className="text-muted-foreground">{t("studentDashboard.purchases.loading")}</p>;
  if (rows.length === 0) {
    return (
      <div className="text-center py-16 rounded-2xl border border-border bg-card">
        <Receipt className="h-10 w-10 text-primary/40 mx-auto mb-4" aria-hidden="true" />
        <p className="text-lg font-medium">{t("studentDashboard.purchases.emptyTitle")}</p>
        <p className="text-sm text-muted-foreground mt-1">{t("studentDashboard.purchases.emptyDesc")}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="text-muted-foreground">
          <tr className="border-b border-border">
            <th className="text-start font-semibold p-4">{t("studentDashboard.purchases.date")}</th>
            <th className="text-start font-semibold p-4">{t("studentDashboard.purchases.item")}</th>
            <th className="text-start font-semibold p-4">{t("studentDashboard.purchases.amount")}</th>
            <th className="text-start font-semibold p-4">{t("studentDashboard.purchases.status")}</th>
            <th className="text-start font-semibold p-4">{t("studentDashboard.purchases.reference")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-border last:border-0">
              <td className="p-4 whitespace-nowrap"><span dir="ltr">{new Date(r.created_at).toLocaleDateString(locale)}</span></td>
              <td className="p-4">
                {r.title || t("studentDashboard.purchases.unknownItem")}
                {r.offer && <span className="block text-xs text-primary">{t(`offers.name.${r.offer}`)}</span>}
              </td>
              <td className="p-4 whitespace-nowrap" dir="ltr">{money(r.amount)} DA</td>
              <td className="p-4">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status] ?? STATUS_STYLE.canceled}`}>
                  {t(`studentDashboard.purchases.statuses.${r.status}`)}
                </span>
                {r.status === "rejected" && r.rejection_reason && (
                  <>
                    <p className="mt-1 text-xs text-destructive max-w-[28ch]">{r.rejection_reason}</p>
                    <p className="text-xs text-muted-foreground max-w-[28ch]">{t("studentDashboard.purchases.rejectedHint")}</p>
                  </>
                )}
                {r.receipt_url && (
                  <a href={r.receipt_url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-xs text-primary underline underline-offset-2">
                    {t("studentDashboard.purchases.viewReceipt")}
                  </a>
                )}
              </td>
              <td className="p-4 font-mono text-xs text-muted-foreground" dir="ltr">{r.reference}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default PurchaseHistory;
