// Admin dashboard section "overview" (extracted from AdminDashboard.tsx).
import { Clock, Users, BookOpen, MessageSquare } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import TwoFactorCard from "@/components/admin/TwoFactorCard";

import { useAdminCtx } from "../useAdminDashboard";

export default function OverviewTab() {
    const { stats, brandRequests, t } = useAdminCtx();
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
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-orange-500/50 transition-colors">
                    <Clock className="h-8 w-8 text-orange-500 mx-auto mb-3" />
                    <p className="text-3xl font-bold">{stats?.pending_users || 0}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.pendingTeachers")}</p>
                </div>
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-blue-500/50 transition-colors">
                    <BookOpen className="h-8 w-8 text-blue-500 mx-auto mb-3" />
                    <p className="text-3xl font-bold">{stats?.total_courses || 0}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.activeCourses")}</p>
                </div>
                <div className="p-6 border border-border rounded-xl bg-background/50 text-center hover:border-accent/50 transition-colors">
                    <MessageSquare className="h-8 w-8 text-accent mx-auto mb-3" />
                    <p className="text-3xl font-bold">{stats?.brand_requests || 0}</p>
                    <p className="text-sm text-muted-foreground">{t("adminDashboard.overview.brandRequests")}</p>
                </div>
            </div>
        </TabsContent>
    );
}
