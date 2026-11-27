// Admin dashboard section "complaints" (extracted from AdminDashboard.tsx).
import { CheckCircle, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function ComplaintsTab() {
    const { complaints, t, resolveComplaint } = useAdminCtx();
    return (
        <TabsContent value="complaints" className="mt-0 space-y-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" /> {t("adminDashboard.complaints.heading")}
            </h2>
            {complaints.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
                    <AlertTriangle className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="text-lg font-medium">{t("adminDashboard.complaints.emptyTitle")}</p>
                    <p className="text-muted-foreground text-sm">{t("adminDashboard.complaints.emptyDesc")}</p>
                </div>
            ) : (
                <div className="grid gap-4">
                    {complaints.map((complaint) => (
                        <div key={complaint.id} className={`p-5 border rounded-xl space-y-3 transition-colors ${complaint.is_resolved ? 'bg-muted/30 border-border opacity-70' : 'bg-background/50 border-red-500/30'}`}>
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex gap-2 items-center">
                                        <strong className="text-lg font-semibold">{complaint.student_details?.name}</strong>
                                        <span className="text-muted-foreground text-sm">{t("adminDashboard.complaints.against")}</span>
                                        <strong className="text-primary font-medium">{complaint.teacher_details?.name}</strong>
                                        {complaint.is_resolved && <span className="text-xs px-2 py-0.5 rounded-full border border-green-500/20 bg-green-500/10 text-green-600 ml-2">{t("adminDashboard.complaints.resolvedBadge")}</span>}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">{t("adminDashboard.complaints.submittedOn", { date: new Date(complaint.created_at).toLocaleDateString() })}</p>
                                </div>
                                {!complaint.is_resolved && (
                                    <Button size="sm" variant="outline" onClick={() => resolveComplaint(complaint.id)} className="text-green-600 hover:text-green-700 hover:bg-green-50">
                                        <CheckCircle className="w-4 h-4 mr-1.5" /> {t("adminDashboard.complaints.markResolved")}
                                    </Button>
                                )}
                            </div>
                            <div className="p-3 bg-card rounded-lg border border-border text-sm">
                                <p className="text-muted-foreground text-sm whitespace-pre-wrap">{complaint.reason}</p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </TabsContent>
    );
}
