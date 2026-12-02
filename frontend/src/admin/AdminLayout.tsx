// The admin shell: a bordeaux side panel (the "case"), the porcelain canvas.
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BadgePercent, BarChart3, BookOpenText, ExternalLink, Inbox, KanbanSquare, LayoutGrid, ListChecks, LogOut, Menu, MessagesSquare,
  ReceiptText, Settings2, UsersRound, Users, Wallet,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { setLanguage } from "@/i18n";
import { cn } from "@/lib/utils";
import mark from "@/assets/brand/raouia-mark-gold.png";

export const ADMIN_SECTIONS = ["overview", "orders", "inbox", "students", "course", "questions", "coupons", "revenue", "settings",
  "pipeline", "leads", "crmstats", "team"] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export type NavGroup = { group: string; items: { id: string; icon: typeof Inbox }[] };

export const CRM_ICONS = { pipeline: KanbanSquare, leads: ListChecks, crmstats: BarChart3, team: UsersRound, orders: ReceiptText };

const NAV: NavGroup[] = [
  { group: "daily", items: [
    { id: "overview", icon: LayoutGrid },
    { id: "orders", icon: ReceiptText },
    { id: "inbox", icon: Inbox },
    { id: "questions", icon: MessagesSquare },
  ] },
  { group: "crm", items: [
    { id: "pipeline", icon: KanbanSquare },
    { id: "leads", icon: ListChecks },
    { id: "crmstats", icon: BarChart3 },
    { id: "team", icon: UsersRound },
  ] },
  { group: "academy", items: [
    { id: "students", icon: Users },
    { id: "course", icon: BookOpenText },
    { id: "coupons", icon: BadgePercent },
    { id: "revenue", icon: Wallet },
  ] },
  { group: "account", items: [{ id: "settings", icon: Settings2 }] },
];

interface Props {
  active: string;
  onNavigate: (s: string) => void;
  counts: Partial<Record<string, number>>;
  adminName: string;
  onLogout: () => void;
  children: ReactNode;
  /** Defaults to Raouia's admin menu; the staff app passes its own. */
  nav?: NavGroup[];
  brandLine?: string;
}

const SideNav = ({ active, onNavigate, counts, onPick, nav = NAV }: Pick<Props, "active" | "onNavigate" | "counts" | "nav"> & { onPick?: () => void }) => {
  const { t } = useTranslation();
  return (
    <nav aria-label={t("admin.nav.label")} className="flex-1 overflow-y-auto px-4 pb-6">
      {nav.map(({ group, items }) => (
        <div key={group} className="mt-7 first:mt-2">
          <p className="px-3 mb-2 text-[0.8rem] text-[#E9CFC6]/60">{t(`admin.nav.groups.${group}`)}</p>
          <ul className="space-y-1">
            {items.map(({ id, icon: Icon }) => {
              const isActive = id === active;
              const count = counts[id] ?? 0;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => { onNavigate(id); onPick?.(); }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "group flex w-full items-center gap-3 rounded-full px-3 py-2.5 text-[0.95rem] transition-colors",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A46A]",
                      isActive ? "bg-[#F7F1EE] text-[#5A1A2B] font-semibold" : "text-[#F3E4DE]/85 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    <Icon className={cn("h-[1.15rem] w-[1.15rem] shrink-0", isActive ? "text-[#5A1A2B]" : "text-[#C9A46A]")} aria-hidden="true" />
                    <span className="flex-1 text-start">{t(`admin.nav.${id}`)}</span>
                    {count > 0 && (
                      <span className={cn("min-w-[1.4rem] rounded-full px-1.5 text-center text-xs font-semibold leading-[1.4rem]",
                        isActive ? "bg-[#5A1A2B] text-[#F7F1EE]" : "bg-[#C9A46A] text-[#141012]")}>
                        {count > 99 ? "99+" : count}
                        <span className="sr-only"> {t("admin.nav.waiting")}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
};

const Brand = ({ line }: { line?: string }) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3 px-7 pt-7 pb-4">
      <img src={mark} alt="" className="h-11 w-11 object-contain" />
      <div className="leading-tight">
        <p className="font-display text-xl text-[#F7F1EE]">Raouia Academy</p>
        <p className="text-[0.8rem] text-[#E9CFC6]/65">{line ?? t("admin.brandLine")}</p>
      </div>
    </div>
  );
};

const AdminLayout = ({ active, onNavigate, counts, adminName, onLogout, children, nav, brandLine }: Props) => {
  const { t, i18n } = useTranslation();
  const [drawer, setDrawer] = useState(false);
  const panel = "bg-[#4A1523] bg-[radial-gradient(120%_60%_at_0%_0%,#6A2436_0%,transparent_60%)]";

  return (
    <div className="min-h-screen bg-[#F7F1EE] text-foreground">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2">
        {t("nav.skipToContent", { defaultValue: t("admin.skip") })}
      </a>

      {/* Fixed side panel on large screens */}
      <aside className={cn("hidden lg:flex fixed inset-y-0 start-0 z-30 w-[17rem] flex-col", panel)}>
        <Brand line={brandLine} />
        <SideNav active={active} onNavigate={onNavigate} counts={counts} nav={nav} />
      </aside>

      {/* Drawer on phones and tablets */}
      <Sheet open={drawer} onOpenChange={setDrawer}>
        <SheetContent side={i18n.language === "ar" ? "right" : "left"} className={cn("w-[17rem] p-0 border-0 flex flex-col", panel)}>
          <SheetTitle className="sr-only">{t("admin.nav.label")}</SheetTitle>
          <Brand line={brandLine} />
          <SideNav active={active} onNavigate={onNavigate} counts={counts} nav={nav} onPick={() => setDrawer(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:ps-[17rem]">
        <header className="sticky top-0 z-20 flex items-center gap-3 bg-[#F7F1EE]/85 backdrop-blur px-4 sm:px-8 py-3 border-b border-[#E7D9D3]">
          <button type="button" onClick={() => setDrawer(true)} className="lg:hidden grid h-10 w-10 place-items-center rounded-full hover:bg-[#EFE2DD]" aria-label={t("admin.nav.open")}>
            <Menu className="h-5 w-5" />
          </button>
          <p className="text-sm text-muted-foreground truncate">
            {t("admin.hello", { name: adminName.split(" ")[0] || adminName })}
          </p>
          <div className="ms-auto flex items-center gap-1.5">
            <div className="flex rounded-full bg-[#EFE2DD] p-0.5 text-sm" role="group" aria-label={t("admin.language")}>
              {(["ar", "fr"] as const).map((lang) => (
                <button key={lang} type="button" onClick={() => setLanguage(lang)} aria-pressed={i18n.language === lang}
                  className={cn("rounded-full px-3 py-1", i18n.language === lang ? "bg-card text-primary font-semibold shadow-sm" : "text-muted-foreground")}>
                  {lang === "ar" ? "ع" : "FR"}
                </button>
              ))}
            </div>
            <Link to="/" target="_blank" className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground hover:bg-[#EFE2DD] hover:text-foreground">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> {t("admin.viewSite")}
            </Link>
            <button type="button" onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground hover:bg-[#EFE2DD] hover:text-foreground">
              <LogOut className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">{t("admin.logout")}</span>
            </button>
          </div>
        </header>
        <main id="admin-main" tabIndex={-1} className="px-4 sm:px-8 py-8 lg:py-10 max-w-[90rem] outline-none">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
