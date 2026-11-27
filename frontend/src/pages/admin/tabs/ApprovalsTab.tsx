// Admin dashboard section "approvals" (extracted from AdminDashboard.tsx).
import { CheckCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function ApprovalsTab() {
    const { t, approveUser, deleteUser, pendingUsers } = useAdminCtx();
    return (
        <TabsContent value="approvals" className="mt-0">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <Clock className="h-5 w-5 text-orange-500" />
                {t("adminDashboard.approvals.heading")}
            </h2>
            <p className="text-sm text-muted-foreground -mt-4 mb-6">{t("adminDashboard.approvals.description")}</p>
            {pendingUsers.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                    <CheckCircle className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-50" />
                    <p className="text-lg font-medium">{t("adminDashboard.approvals.emptyTitle")}</p>
                    <p className="text-muted-foreground text-sm">{t("adminDashboard.approvals.emptyDesc")}</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {pendingUsers.map(user => (
                        <div key={user.id} className="flex flex-col sm:flex-row items-center justify-between p-4 border border-border rounded-xl bg-background/50">
                            <div className="space-y-1 mb-4 sm:mb-0 w-full sm:w-auto">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-lg">{user.full_name || user.username}</span>
                                    <span className="text-xs px-2 py-0.5 rounded-full border border-orange-500/30 text-orange-500 bg-orange-500/10">
                                        {t("adminDashboard.approvals.teacherBadge")}
                                    </span>
                                </div>
                                <div className="text-sm text-muted-foreground">@{user.username} • {user.email} • {t("adminDashboard.approvals.joinedOn", { date: new Date(user.date_joined).toLocaleDateString() })}</div>
                            </div>
                            <div className="flex gap-2 w-full sm:w-auto">
                                <Button variant="outline" size="sm" onClick={() => deleteUser(user.id)} className="text-red-500 hover:text-red-600 hover:bg-red-500/10">{t("adminDashboard.approvals.reject")}</Button>
                                <Button size="sm" onClick={() => approveUser(user.id)} className="gradient-primary text-white border-0 flex-1 sm:flex-none">{t("adminDashboard.approvals.approveAccess")}</Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </TabsContent>
    );
}
