// Staff app for confirmatrices and managers: the CRM (and order review for managers).
import { lazy, Suspense, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useToast } from "@/hooks/use-toast";
import { clearSession, logout } from "@/lib/auth";
import { useUrlTab } from "@/lib/useUrlTab";
import AdminLayout, { CRM_ICONS, type NavGroup } from "@/admin/AdminLayout";
import { Skeleton } from "@/admin/ui";
import { useMe } from "@/crm/hooks";
import CrmWorkspace from "@/crm/CrmWorkspace";

import { ShieldCheck } from "lucide-react";
import { SectionHeader } from "@/admin/ui";

const Orders = lazy(() => import("@/admin/sections/Orders"));
const TwoFactorCard = lazy(() => import("@/components/admin/TwoFactorCard"));
const SECTIONS = ["pipeline", "leads", "crmstats", "team", "orders", "security"] as const;
type Section = (typeof SECTIONS)[number];

const Crm = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { toast } = useToast();
  const role = localStorage.getItem("user_role");
  const allowed = !!localStorage.getItem("access_token") && (role === "confirmatrice" || role === "manager" || role === "admin");
  const [section, setSection] = useUrlTab<Section>("/crm", "pipeline", SECTIONS);
  const me = useMe();

  useEffect(() => {
    if (!allowed) navigate("/login?next=/crm");
    else if (role === "admin") navigate("/admin-dashboard/pipeline", { replace: true });
  }, [allowed, role, navigate]);
  useEffect(() => {
    const status = (me.error as { status?: number } | null)?.status;
    if (status === 401 || status === 403) {
      clearSession();
      toast({ variant: "destructive", title: t("admin.sessionEnded") });
      navigate("/login?next=/crm");
    }
  }, [me.error]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = `${t(`admin.nav.${section}`)} · Raouia Academy`; }, [section, t]);
  if (!allowed || role === "admin") return null;

  const supervisor = role === "manager";
  const nav: NavGroup[] = [
    { group: "crm", items: [
      { id: "pipeline", icon: CRM_ICONS.pipeline },
      { id: "leads", icon: CRM_ICONS.leads },
      { id: "crmstats", icon: CRM_ICONS.crmstats },
      ...(supervisor ? [{ id: "team", icon: CRM_ICONS.team }] : []),
    ] },
    ...(supervisor ? [{ group: "daily", items: [{ id: "orders", icon: CRM_ICONS.orders }] }] : []),
    { group: "account", items: [{ id: "security", icon: ShieldCheck }] },
  ];
  const current: Section = !supervisor && (section === "team" || section === "orders") ? "pipeline" : section;

  return (
    <AdminLayout nav={nav} brandLine={supervisor ? t("crm.brandManager") : t("crm.brandAgent")}
      active={current} onNavigate={(s) => { setSection(s as Section); window.scrollTo({ top: 0 }); }}
      counts={{ pipeline: (me.data?.new_leads ?? 0) + (me.data?.callbacks_due ?? 0) }}
      adminName={me.data?.name ?? ""} onLogout={async () => { await logout(); navigate("/login"); }}>
      <Suspense fallback={<Skeleton className="h-96" />}>
        {current === "orders" ? <Orders /> : current === "security" ? (
          <div className="max-w-3xl">
            <SectionHeader title={t("admin.nav.security")} help={t("crm.securityHelp")} />
            <TwoFactorCard />
          </div>
        ) : <CrmWorkspace view={current} />}
      </Suspense>
    </AdminLayout>
  );
};

export default Crm;
