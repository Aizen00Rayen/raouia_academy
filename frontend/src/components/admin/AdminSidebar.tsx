import {
    CheckCircle, Clock, Users, BookOpen, MessageSquare, LayoutDashboard,
    CreditCard, TrendingUp, Ticket, AlertTriangle, Building2, Library,
    ChevronDown, PanelLeftClose, PanelLeftOpen, LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SidebarItemDef {
    value: string;
    icon: LucideIcon;
    labelKey: string;
    count?: number;
    tone?: "alert" | "neutral" | "activity";
}

interface SidebarSectionDef {
    key: string | null;
    labelKey: string | null;
    items: SidebarItemDef[];
}

export interface AdminSidebarCounts {
    pendingUsers: number;
    validations: number;
    brand: number;
    complaints: number;
    comments: number;
    paidPayments: number;
}

interface AdminSidebarProps {
    sidebarCollapsed: boolean;
    onToggleCollapse: () => void;
    collapsedSections: Record<string, boolean>;
    onToggleSection: (key: string) => void;
    counts: AdminSidebarCounts;
}

const SidebarSectionLabel = ({
    children, collapsed, onToggle,
}: { children: React.ReactNode; collapsed: boolean; onToggle: () => void }) => (
    <button
        type="button"
        onClick={onToggle}
        className="hidden lg:flex w-full items-center justify-between px-3 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/50 first:pt-1 hover:text-muted-foreground transition-colors"
    >
        <span>{children}</span>
        <ChevronDown className={`h-3 w-3 transition-transform ${collapsed ? "-rotate-90" : ""}`} />
    </button>
);

const SidebarNavItem = ({
    value, icon: Icon, label, count, tone = "alert", sidebarCollapsed,
}: {
    value: string;
    icon: LucideIcon;
    label: string;
    count?: number;
    tone?: "alert" | "neutral" | "activity";
    sidebarCollapsed: boolean;
}) => (
    <TabsTrigger
        value={value}
        title={label}
        className={`w-auto lg:w-full flex items-center gap-2.5 justify-start px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground data-[state=active]:bg-primary/10 data-[state=active]:text-primary hover:bg-muted/60 hover:text-foreground transition-colors whitespace-nowrap shrink-0 ${sidebarCollapsed ? "lg:justify-center" : ""
            }`}
    >
        <Icon className="h-4 w-4 shrink-0" />
        <span className={`flex-1 text-left ${sidebarCollapsed ? "lg:hidden" : ""}`}>{label}</span>
        {tone === "activity" ? (
            !!count && <span className={`w-2 h-2 rounded-full bg-green-500 shrink-0 ${sidebarCollapsed ? "lg:hidden" : ""}`} />
        ) : !!count ? (
            <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center shrink-0 ${sidebarCollapsed ? "lg:hidden" : ""} ${tone === "neutral" ? "bg-accent/15 text-accent" : "bg-red-500 text-white"
                }`}>
                {count}
            </span>
        ) : null}
    </TabsTrigger>
);

const AdminSidebar = ({ sidebarCollapsed, onToggleCollapse, collapsedSections, onToggleSection, counts }: AdminSidebarProps) => {
    const { t } = useTranslation();

    const sections: SidebarSectionDef[] = [
        { key: null, labelKey: null, items: [
            { value: "overview", icon: LayoutDashboard, labelKey: "adminDashboard.sidebar.overview" },
        ] },
        { key: "toProcess", labelKey: "adminDashboard.sidebar.sectionToProcess", items: [
            { value: "approvals", icon: Clock, labelKey: "adminDashboard.sidebar.approvals", count: counts.pendingUsers },
            { value: "validations", icon: CheckCircle, labelKey: "adminDashboard.sidebar.validations", count: counts.validations },
            { value: "brand", icon: Building2, labelKey: "adminDashboard.sidebar.brand", count: counts.brand, tone: "neutral" },
            { value: "complaints", icon: AlertTriangle, labelKey: "adminDashboard.sidebar.complaints", count: counts.complaints },
            { value: "comments", icon: MessageSquare, labelKey: "adminDashboard.sidebar.comments", count: counts.comments },
        ] },
        { key: "management", labelKey: "adminDashboard.sidebar.sectionManagement", items: [
            { value: "users", icon: Users, labelKey: "adminDashboard.sidebar.users" },
            { value: "courses", icon: BookOpen, labelKey: "adminDashboard.sidebar.courses" },
            { value: "books", icon: Library, labelKey: "adminDashboard.sidebar.books" },
            { value: "coupons", icon: Ticket, labelKey: "adminDashboard.sidebar.coupons" },
        ] },
        { key: "finance", labelKey: "adminDashboard.sidebar.sectionFinance", items: [
            { value: "payments", icon: CreditCard, labelKey: "adminDashboard.sidebar.payments", count: counts.paidPayments, tone: "activity" },
        ] },
        { key: "insights", labelKey: "adminDashboard.sidebar.sectionInsights", items: [
            { value: "stats", icon: TrendingUp, labelKey: "adminDashboard.sidebar.stats" },
        ] },
    ];

    return (
        <TabsList
            className={`flex flex-row lg:flex-col gap-1 w-full shrink-0 h-auto bg-card border border-border rounded-2xl p-2 overflow-x-auto lg:overflow-visible lg:sticky lg:top-24 ${sidebarCollapsed ? "lg:w-16" : "lg:w-60"
                }`}
        >
            <button
                type="button"
                onClick={onToggleCollapse}
                title={t(sidebarCollapsed ? "adminDashboard.sidebar.expandSidebar" : "adminDashboard.sidebar.collapseSidebar")}
                className="hidden lg:flex w-full items-center justify-center p-2 mb-1 rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors shrink-0"
            >
                {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>

            {sections.map((section) => (
                <div key={section.key ?? "root"} className="flex flex-row lg:flex-col lg:w-full shrink-0">
                    {section.labelKey && (
                        <SidebarSectionLabel
                            collapsed={!!collapsedSections[section.key!]}
                            onToggle={() => onToggleSection(section.key!)}
                        >
                            {t(section.labelKey)}
                        </SidebarSectionLabel>
                    )}
                    <div
                        className={`flex flex-row lg:flex-col gap-1 ${section.labelKey && !sidebarCollapsed && collapsedSections[section.key!] ? "lg:hidden" : ""
                            }`}
                    >
                        {section.items.map((item) => (
                            <SidebarNavItem
                                key={item.value}
                                value={item.value}
                                icon={item.icon}
                                label={t(item.labelKey)}
                                count={item.count}
                                tone={item.tone}
                                sidebarCollapsed={sidebarCollapsed}
                            />
                        ))}
                    </div>
                </div>
            ))}
        </TabsList>
    );
};

export default AdminSidebar;
