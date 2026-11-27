// Admin dashboard section "users" (extracted from AdminDashboard.tsx).
import { Users, Trash2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";

import { useAdminCtx } from "../useAdminDashboard";
import { useToast } from "@/hooks/use-toast";

export default function UsersTab() {
    const { users, setUsers, t, deleteUser, openUserDetail, approvedUsers } = useAdminCtx();
    const { toast } = useToast();

    // Ends every session of the account (e.g. one paid account shared by several people).
    const logoutEverywhere = async (userId: number, name: string) => {
        if (!window.confirm(t("adminDashboard.users.logoutAllConfirm", { name }))) return;
        const r = await fetch(`/api/users/${userId}/logout-all/`, {
            method: "POST",
            headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}` },
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok) toast({ title: t("adminDashboard.users.logoutAllDone", { count: data.sessions_ended ?? 0 }) });
        else toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.users.logoutAllError") });
    };

    // Students can be made managers (they then review payment orders), and back.
    const changeRole = async (userId: number, role: "student" | "manager") => {
        const r = await fetch(`/api/users/${userId}/role/`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${localStorage.getItem("access_token")}`, "Content-Type": "application/json" },
            body: JSON.stringify({ role }),
        });
        if (r.ok) {
            setUsers(users.map(u => u.id === userId ? { ...u, role } : u));
            toast({ title: t("adminDashboard.users.roleChanged") });
        } else {
            toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.users.roleChangeError") });
        }
    };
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
                        <div className="w-1/6" onClick={(e) => e.stopPropagation()}>
                            {user.role === "student" || user.role === "manager" ? (
                                <select
                                    value={user.role}
                                    onChange={(e) => changeRole(user.id, e.target.value as "student" | "manager")}
                                    aria-label={t("adminDashboard.users.roleLabel", { name: user.full_name || user.username })}
                                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                                >
                                    <option value="student">{t("adminDashboard.users.roles.student")}</option>
                                    <option value="manager">{t("adminDashboard.users.roles.manager")}</option>
                                </select>
                            ) : (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-secondary/50">{t(`adminDashboard.users.roles.${user.role}`, { defaultValue: user.role })}</span>
                            )}
                        </div>
                        <div className="w-1/6 text-end">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={(e) => { e.stopPropagation(); logoutEverywhere(user.id, user.full_name || user.username); }}
                                className="h-8 w-8 text-muted-foreground hover:text-primary"
                                title={t("adminDashboard.users.logoutAll")}
                                aria-label={t("adminDashboard.users.logoutAll")}
                            >
                                <LogOut className="h-4 w-4" />
                            </Button>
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
