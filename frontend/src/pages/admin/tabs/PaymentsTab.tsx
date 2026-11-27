// Admin dashboard section "payments" (extracted from AdminDashboard.tsx).
import { Clock, CreditCard, TrendingUp } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import PaymentsReport from "@/components/admin/PaymentsReport";

import { useAdminCtx } from "../useAdminDashboard";

export default function PaymentsTab() {
    const { payments, t, getHeaders, handleAuthError, totalRevenue } = useAdminCtx();
    return (
        <TabsContent value="payments" className="mt-0 space-y-6">
            <PaymentsReport getHeaders={getHeaders} handleAuthError={handleAuthError} />

            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 border border-border rounded-xl bg-background/50 text-center">
                    <TrendingUp className="h-7 w-7 text-green-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold">{totalRevenue.toLocaleString('fr-DZ')} DZD</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.payments.confirmedRevenue")}</p>
                </div>
                <div className="p-5 border border-border rounded-xl bg-background/50 text-center">
                    <CreditCard className="h-7 w-7 text-primary mx-auto mb-2" />
                    <p className="text-2xl font-bold">{payments.filter(p => p.status === 'paid').length}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.payments.successfulPayments")}</p>
                </div>
                <div className="p-5 border border-border rounded-xl bg-background/50 text-center">
                    <Clock className="h-7 w-7 text-orange-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold">{payments.filter(p => p.status === 'pending').length}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.payments.pending")}</p>
                </div>
            </div>

            {/* Payments table */}
            <div>
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-primary" /> {t("adminDashboard.payments.historyHeading")}
                </h2>
                {payments.length === 0 ? (
                    <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                        <CreditCard className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
                        <p className="text-lg font-medium">{t("adminDashboard.payments.empty")}</p>
                        <p className="text-muted-foreground text-sm">{t("adminDashboard.payments.emptyDesc")}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-muted-foreground">
                                <tr>
                                    <th className="text-left px-4 py-3 font-medium">{t("adminDashboard.payments.tableUser")}</th>
                                    <th className="text-left px-4 py-3 font-medium">{t("adminDashboard.payments.tableItem")}</th>
                                    <th className="text-left px-4 py-3 font-medium">{t("adminDashboard.payments.tableAmount")}</th>
                                    <th className="text-left px-4 py-3 font-medium">{t("adminDashboard.payments.tableStatus")}</th>
                                    <th className="text-left px-4 py-3 font-medium">{t("adminDashboard.payments.tableDate")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {payments.map(p => (
                                    <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                                        <td className="px-4 py-3 font-medium">{p.user_username || t("adminDashboard.payments.userFallback", { id: p.user })}</td>
                                        <td className="px-4 py-3">
                                            <span className={`text-xs px-2 py-0.5 rounded-full border mr-1 ${p.item_type === 'course'
                                                ? 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                                                : 'bg-purple-500/10 text-purple-500 border-purple-500/20'
                                                }`}>
                                                {p.item_type === 'course' ? t("adminDashboard.payments.itemCourse") : t("adminDashboard.payments.itemBook")}
                                            </span>
                                            #{p.item_id}
                                        </td>
                                        <td className="px-4 py-3 font-semibold">{parseFloat(p.amount).toLocaleString('fr-DZ')} DZD</td>
                                        <td className="px-4 py-3">
                                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${p.status === 'paid' ? 'bg-green-500/10 text-green-600 border-green-500/20' :
                                                p.status === 'pending' ? 'bg-orange-500/10 text-orange-500 border-orange-500/20' :
                                                    p.status === 'failed' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                                                        'bg-muted text-muted-foreground border-border'
                                                }`}>
                                                {p.status === 'paid' ? t("adminDashboard.payments.statusPaid") :
                                                    p.status === 'pending' ? t("adminDashboard.payments.statusPending") :
                                                        p.status === 'failed' ? t("adminDashboard.payments.statusFailed") :
                                                            p.status === 'canceled' ? t("adminDashboard.payments.statusCanceled") : t("adminDashboard.payments.statusExpired")}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">{new Date(p.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </TabsContent>
    );
}
