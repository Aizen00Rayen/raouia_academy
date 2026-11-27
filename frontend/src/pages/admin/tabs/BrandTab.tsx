// Admin dashboard section "brand" (extracted from AdminDashboard.tsx).
import { MessageSquare } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function BrandTab() {
    const { brandRequests, t } = useAdminCtx();
    return (
        <TabsContent value="brand" className="mt-0">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-accent" /> {t("adminDashboard.brand.heading")}
            </h2>
            {brandRequests.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">{t("adminDashboard.brand.empty")}</p>
            ) : (
                <div className="grid gap-4">
                    {brandRequests.map((req) => (
                        <div key={req.id} className="p-5 border border-border rounded-xl bg-background/50 space-y-3">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 className="font-bold text-lg">{req.brand_name || t("adminDashboard.brand.unnamedBrand")}</h3>
                                    <p className="text-sm text-muted-foreground">{req.full_name} • {req.email} • {req.phone}</p>
                                    <p className="text-xs text-muted-foreground mt-1">{t("adminDashboard.brand.submittedOn", { date: new Date(req.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) })}</p>
                                </div>
                                <div className="text-right">
                                    <span className="inline-block px-2 py-1 bg-accent/10 text-accent text-xs font-medium rounded-md mb-1">{req.product_category}</span>
                                    {req.budget && <p className="text-xs font-semibold">{req.budget.replace('_', ' ')}</p>}
                                </div>
                            </div>
                            <div className="p-3 bg-card rounded-lg border border-border text-sm">
                                <p className="text-muted-foreground italic">"{req.description}"</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </TabsContent>
    );
}
