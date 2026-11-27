// Admin dashboard section "overview" (extracted from AdminDashboard.tsx).
import { Users, BookOpen, CreditCard, AlertTriangle } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import TwoFactorCard from "@/components/admin/TwoFactorCard";

import { useAdminCtx } from "../useAdminDashboard";

export default function OverviewTab() {
    const { stats, payments, complaints, t } = useAdminCtx();
    return (
        <TabsContent value="overview" className="mt-0">
            <TwoFactorCard />
            <h2 className="text-xl font-semibold mb-6">{t("adminDashboard.overview.heading")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-primary/50 transition-colors">
                    <Users className="h-8 w-8 text-primary mx-auto mb-3" />
                    <p className="text-3xl font-bold">{stats?.total_users || 0}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.totalUsers")}</p>
                </div>
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-secondary/50 transition-colors">
                    <BookOpen className="h-8 w-8 text-secondary mx-auto mb-3" />
                    <p className="text-3xl font-bold">{stats?.total_courses || 0}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.activeCourses")}</p>
                </div>
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-primary/50 transition-colors">
                    <CreditCard className="h-8 w-8 text-primary mx-auto mb-3" />
                    <p className="text-3xl font-bold">{payments.filter(p => p.status === "paid").length}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.paidSales")}</p>
                </div>
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-accent/50 transition-colors">
                    <AlertTriangle className="h-8 w-8 text-accent mx-auto mb-3" />
                    <p className="text-3xl font-bold">{complaints.filter(c => !c.is_resolved).length}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.openComplaints")}</p>
                </div>
            </div>
        </TabsContent>
    );
}
