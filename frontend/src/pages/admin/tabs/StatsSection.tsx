// Admin dashboard section "stats" (extracted from AdminDashboard.tsx).
import { TrendingUp } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import StatsTab from "@/components/admin/StatsTab";

import { useAdminCtx } from "../useAdminDashboard";

export default function StatsSection() {
    const { detailedStats, statsLoading, t } = useAdminCtx();
    return (
        <TabsContent value="stats" className="mt-0">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" /> {t("adminDashboard.stats.heading")}
            </h2>
            <StatsTab detailedStats={detailedStats} loading={statsLoading} />
        </TabsContent>
    );
}
