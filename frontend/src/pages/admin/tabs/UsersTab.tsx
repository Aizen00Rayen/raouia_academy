// Admin dashboard section "users" (extracted from AdminDashboard.tsx).
import { Users, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";

export default function UsersTab() {
    const { users, t, deleteUser, openUserDetail, approvedUsers } = useAdminCtx();
    return (
        <TabsContent value="users" className="mt-0">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" /> {t("adminDashboard.users.heading")}
            </h2>
            <p className="text-sm text-muted-foreground -mt-4 mb-6">{t("adminDashboard.users.description")}</p>
            <div className="grid gap-3">
                {approvedUsers.map(user => (
                    <div
                        key={user.id}
                        className="flex items-center justify-between p-3 border-b border-border/50 hover:bg-muted/50 transition-colors cursor-pointer"
                        onClick={() => openUserDetail(user.id)}
                    >
                        <div className="w-1/3 font-medium">{user.full_name || user.username}</div>
                        <div className="w-1/3 text-sm text-muted-foreground">{user.email}</div>
                        <div className="w-1/6">
                            <span className="text-xs px-2 py-0.5 rounded-full bg-secondary/50">{user.role}</span>
                        </div>
                        <div className="w-1/6 text-right">
                            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deleteUser(user.id); }} className="h-8 w-8 text-muted-foreground hover:text-red-500">
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
        </TabsContent>
    );
}
