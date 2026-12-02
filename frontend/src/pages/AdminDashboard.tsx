// Raouia's admin app. Sections live in src/admin/sections.
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { clearSession, logout } from "@/lib/auth";
import { useUrlTab } from "@/lib/useUrlTab";
import AdminLayout, { ADMIN_SECTIONS, type AdminSection } from "@/admin/AdminLayout";
import { useApi } from "@/admin/api";
import { useMe as useCrmMe } from "@/crm/hooks";
import { Skeleton } from "@/admin/ui";
import Overview, { useDashboard } from "@/admin/sections/Overview";

const Orders = lazy(() => import("@/admin/sections/Orders"));
const Inbox = lazy(() => import("@/admin/sections/Inbox"));
const Students = lazy(() => import("@/admin/sections/Students"));
const CourseStudio = lazy(() => import("@/admin/sections/CourseStudio"));
const Questions = lazy(() => import("@/admin/sections/Questions"));
const Coupons = lazy(() => import("@/admin/sections/Coupons"));
const Revenue = lazy(() => import("@/admin/sections/Revenue"));
const Settings = lazy(() => import("@/admin/sections/Settings"));
const CrmWorkspace = lazy(() => import("@/crm/CrmWorkspace"));

interface Me { full_name: string; username: string; role: string; totp_enabled: boolean }

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { toast } = useToast();
  const [section, setSection] = useUrlTab<AdminSection>("/admin-dashboard", "overview", ADMIN_SECTIONS);
  const [messageUser, setMessageUser] = useState<number | null>(null);
  const isAdmin = localStorage.getItem("user_role") === "admin" && !!localStorage.getItem("access_token");

  useEffect(() => { if (!isAdmin) navigate("/admin-login"); }, [isAdmin, navigate]);
  const me = useApi<Me>(["admin", "me"], "/api/users/me/", { enabled: isAdmin, staleTime: 300_000 });
  const dash = useDashboard();
  const crm = useCrmMe();

  useEffect(() => {
    const err = (me.error || dash.error) as { status?: number } | null;
    if (err?.status === 401 || err?.status === 403) {
      clearSession();
      toast({ variant: "destructive", title: t("admin.sessionEnded") });
      navigate("/admin-login");
    }
  }, [me.error, dash.error]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { document.title = `${t(`admin.nav.${section}`)} · Raouia Academy`; }, [section, t]);

  if (!isAdmin) return null;
  const name = me.data?.full_name || me.data?.username || "Raouia";
  const k = dash.data?.kpis;
  const counts = { orders: k?.pending_orders ?? 0, inbox: k?.unread_messages ?? 0, questions: k?.unread_comments ?? 0,
    pipeline: crm.data?.new_leads ?? 0 };
  const onAuthError = (res: Response) => {
    if (res.status !== 401) return false;
    clearSession(); navigate("/admin-login"); return true;
  };
  const go = (s: string) => { setSection(s as AdminSection); window.scrollTo({ top: 0 }); };

  return (
    <AdminLayout active={section} onNavigate={go} counts={counts} adminName={name}
      onLogout={async () => { await logout(); navigate("/admin-login"); }}>
      {me.data && !me.data.totp_enabled && section !== "settings" && (
        <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-[#F6EBD6] px-4 py-3 text-sm text-[#7A5517]">
          <span className="flex-1 min-w-[16rem]">{t("admin.twoFactorNudge")}</span>
          <button type="button" onClick={() => go("settings")} className="rounded-full bg-[#5A1A2B] px-4 py-1.5 text-[#F7F1EE]">{t("admin.twoFactorNudgeCta")}</button>
        </div>
      )}
      <Suspense fallback={<div className="space-y-6"><Skeleton className="h-12 w-72" /><Skeleton className="h-72" /></div>}>
        {section === "overview" && <Overview adminName={name} onNavigate={go} />}
        {section === "orders" && <Orders />}
        {section === "inbox" && <Inbox openUserId={messageUser} onConsumedOpen={() => setMessageUser(null)} />}
        {section === "students" && <Students onMessage={(id) => { setMessageUser(id); go("inbox"); }} />}
        {section === "course" && <CourseStudio />}
        {section === "questions" && <Questions />}
        {section === "coupons" && <Coupons />}
        {section === "revenue" && <Revenue onAuthError={onAuthError} />}
        {section === "settings" && <Settings />}
        {(section === "pipeline" || section === "leads" || section === "crmstats" || section === "team") && <CrmWorkspace view={section} />}
      </Suspense>
    </AdminLayout>
  );
};

export default AdminDashboard;
