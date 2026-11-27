import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { startOfDay, startOfMonth, startOfYear, format } from "date-fns";
import { CalendarIcon, CreditCard, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import type { DateRange } from "react-day-picker";
import { useToast } from "@/hooks/use-toast";

interface ReportPayment {
    id: number;
    user: number;
    user_username?: string;
    item_type: string;
    item_id: number;
    status: string;
    amount: string;
    created_at: string;
}

type Preset = "today" | "month" | "year" | "custom";

interface PaymentsReportProps {
    getHeaders: () => Record<string, string>;
    handleAuthError: (res: Response) => boolean;
}

const PaymentsReport = ({ getHeaders, handleAuthError }: PaymentsReportProps) => {
    const { t } = useTranslation();
    const { toast } = useToast();

    const [preset, setPreset] = useState<Preset>("month");
    const [dateFrom, setDateFrom] = useState<Date | undefined>(startOfMonth(new Date()));
    const [dateTo, setDateTo] = useState<Date | undefined>(new Date());
    const [reportPayments, setReportPayments] = useState<ReportPayment[]>([]);
    const [reportLoading, setReportLoading] = useState(false);
    const [isExporting, setIsExporting] = useState<"excel" | "pdf" | null>(null);
    const [isRangeDialogOpen, setIsRangeDialogOpen] = useState(false);
    const [draftRange, setDraftRange] = useState<DateRange | undefined>(undefined);

    const applyPreset = (p: Preset) => {
        setPreset(p);
        const now = new Date();
        if (p === "today") { setDateFrom(startOfDay(now)); setDateTo(now); }
        else if (p === "month") { setDateFrom(startOfMonth(now)); setDateTo(now); }
        else if (p === "year") { setDateFrom(startOfYear(now)); setDateTo(now); }
    };

    const openRangeDialog = () => {
        setDraftRange({ from: dateFrom, to: dateTo });
        setIsRangeDialogOpen(true);
    };

    const applyDraftRange = () => {
        if (draftRange?.from) {
            setPreset("custom");
            setDateFrom(draftRange.from);
            setDateTo(draftRange.to ?? draftRange.from);
        }
        setIsRangeDialogOpen(false);
    };

    const buildParams = () => {
        const params = new URLSearchParams({ status: "paid" });
        if (dateFrom) params.set("date_from", format(dateFrom, "yyyy-MM-dd"));
        if (dateTo) params.set("date_to", format(dateTo, "yyyy-MM-dd"));
        return params;
    };

    useEffect(() => {
        const fetchReport = async () => {
            setReportLoading(true);
            try {
                const res = await fetch(`/api/payment/admin-payments/?${buildParams()}`, { headers: getHeaders() });
                if (handleAuthError(res)) return;
                if (res.ok) setReportPayments(await res.json());
            } finally {
                setReportLoading(false);
            }
        };
        fetchReport();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dateFrom, dateTo]);

    const downloadExport = async (fmt: "excel" | "pdf") => {
        setIsExporting(fmt);
        try {
            const params = buildParams();
            const res = await fetch(`/api/payment/admin-payments/export/${fmt}/?${params}`, { headers: getHeaders() });
            if (handleAuthError(res)) return;
            if (res.ok) {
                const blob = await res.blob();
                const objUrl = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = objUrl;
                a.download = `paiements.${fmt === "excel" ? "xlsx" : "pdf"}`;
                a.click();
                window.URL.revokeObjectURL(objUrl);
            } else {
                toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.payments.report.exportError") });
            }
        } catch {
            toast({ variant: "destructive", title: t("adminDashboard.common.networkErrorTitle"), description: t("adminDashboard.common.networkError") });
        } finally {
            setIsExporting(null);
        }
    };

    const totalForRange = reportPayments.reduce((sum, p) => sum + parseFloat(p.amount || "0"), 0);
    const rangeLabel = dateFrom && dateTo ? `${format(dateFrom, "dd/MM/yyyy")} – ${format(dateTo, "dd/MM/yyyy")}` : t("adminDashboard.payments.report.rangeLabel");

    return (
        <div className="p-5 border border-border rounded-xl bg-background/50 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <h3 className="font-semibold flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" /> {t("adminDashboard.payments.report.heading")}
                </h3>
                <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" disabled={isExporting !== null} onClick={() => downloadExport("excel")} className="gap-1.5">
                        {isExporting === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                        {t("adminDashboard.payments.report.exportExcel")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={isExporting !== null} onClick={() => downloadExport("pdf")} className="gap-1.5">
                        {isExporting === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                        {t("adminDashboard.payments.report.exportPdf")}
                    </Button>
                </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
                <Button size="sm" variant={preset === "today" ? "default" : "outline"} onClick={() => applyPreset("today")}>
                    {t("adminDashboard.payments.report.presetToday")}
                </Button>
                <Button size="sm" variant={preset === "month" ? "default" : "outline"} onClick={() => applyPreset("month")}>
                    {t("adminDashboard.payments.report.presetMonth")}
                </Button>
                <Button size="sm" variant={preset === "year" ? "default" : "outline"} onClick={() => applyPreset("year")}>
                    {t("adminDashboard.payments.report.presetYear")}
                </Button>
                <Button size="sm" variant={preset === "custom" ? "default" : "outline"} className="gap-1.5" onClick={openRangeDialog}>
                    <CalendarIcon className="h-3.5 w-3.5" /> {rangeLabel}
                </Button>
            </div>

            <Dialog open={isRangeDialogOpen} onOpenChange={setIsRangeDialogOpen}>
                <DialogContent className="w-auto max-w-[95vw] sm:max-w-fit">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CalendarIcon className="h-4 w-4 text-primary" /> {t("adminDashboard.payments.report.rangeLabel")}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="overflow-x-auto">
                        <Calendar
                            mode="range"
                            selected={draftRange}
                            onSelect={setDraftRange}
                            numberOfMonths={2}
                            defaultMonth={draftRange?.from}
                            initialFocus
                            className="mx-auto"
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsRangeDialogOpen(false)}>
                            {t("adminDashboard.payments.report.cancel")}
                        </Button>
                        <Button disabled={!draftRange?.from} onClick={applyDraftRange}>
                            {t("adminDashboard.payments.report.apply")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("adminDashboard.payments.report.totalForRange")}:</span>
                <span className="text-lg font-bold">{totalForRange.toLocaleString("fr-DZ")} DZD</span>
            </div>

            {reportLoading ? (
                <div className="text-center py-8 text-sm text-muted-foreground">{t("adminDashboard.payments.report.loading")}</div>
            ) : reportPayments.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">{t("adminDashboard.payments.report.empty")}</div>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-muted-foreground">
                            <tr>
                                <th className="text-left px-4 py-2 font-medium">{t("adminDashboard.payments.tableUser")}</th>
                                <th className="text-left px-4 py-2 font-medium">{t("adminDashboard.payments.tableItem")}</th>
                                <th className="text-left px-4 py-2 font-medium">{t("adminDashboard.payments.tableAmount")}</th>
                                <th className="text-left px-4 py-2 font-medium">{t("adminDashboard.payments.tableDate")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {reportPayments.map((p) => (
                                <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                                    <td className="px-4 py-2 font-medium">{p.user_username || t("adminDashboard.payments.userFallback", { id: p.user })}</td>
                                    <td className="px-4 py-2">
                                        <span className={`text-xs px-2 py-0.5 rounded-full border mr-1 ${p.item_type === "course"
                                            ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                            : "bg-purple-500/10 text-purple-500 border-purple-500/20"
                                            }`}>
                                            {p.item_type === "course" ? t("adminDashboard.payments.itemCourse") : t("adminDashboard.payments.itemBook")}
                                        </span>
                                        #{p.item_id}
                                    </td>
                                    <td className="px-4 py-2 font-semibold">{parseFloat(p.amount).toLocaleString("fr-DZ")} DZD</td>
                                    <td className="px-4 py-2 text-muted-foreground">{new Date(p.created_at).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default PaymentsReport;
