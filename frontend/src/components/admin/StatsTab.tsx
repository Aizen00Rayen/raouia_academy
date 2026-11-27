import { useTranslation } from "react-i18next";
import {
    BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { TrendingUp, Users, Percent, ShoppingCart, Loader2 } from "lucide-react";

export interface MonthPoint { month: string; total: number }
export interface SignupMonthPoint { month: string; total: number }
export interface TopCourse { id: number; title: string; sales_count: number; revenue: number }
export interface TopBook { id: number; title: string; sales_count: number; revenue: number }
export interface TopStudent { user_id: number; name: string; total_spent: number; orders: number }
export interface TopTeacher { teacher_id: number; name: string; revenue: number }
export interface RevenueByType { item_type: string; total: number }

export interface DetailedStats {
    revenue_by_month: MonthPoint[];
    signups_by_month: SignupMonthPoint[];
    top_courses: TopCourse[];
    top_books: TopBook[];
    top_students: TopStudent[];
    top_teachers: TopTeacher[];
    revenue_by_type: RevenueByType[];
    conversion_rate: number;
    avg_order_value: number;
    signups_this_month: number;
    signup_growth_pct: number | null;
}

interface StatsTabProps {
    detailedStats: DetailedStats | null;
    loading: boolean;
}

const PIE_COLORS = ["#1a335c", "#8b5cf6"];

const KpiTile = ({ icon: Icon, label, value, sub }: { icon: typeof TrendingUp; label: string; value: string; sub?: string }) => (
    <div className="p-4 border border-border rounded-xl bg-card flex items-start gap-3">
        <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
            <Icon className="h-4 w-4" />
        </div>
        <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-bold">{value}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
    </div>
);

const StatsTab = ({ detailedStats, loading }: StatsTabProps) => {
    const { t } = useTranslation();

    if (loading || !detailedStats) {
        return (
            <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                {t("adminDashboard.stats.loading")}
            </div>
        );
    }

    const {
        revenue_by_month, signups_by_month, top_courses, top_books,
        top_students, top_teachers, revenue_by_type,
        conversion_rate, avg_order_value, signups_this_month, signup_growth_pct,
    } = detailedStats;

    const revenueByTypeData = revenue_by_type.map((r) => ({
        name: r.item_type === "course" ? t("adminDashboard.stats.courseType") : t("adminDashboard.stats.bookType"),
        value: r.total,
    }));

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiTile
                    icon={Percent}
                    label={t("adminDashboard.stats.conversionRate")}
                    value={`${conversion_rate}%`}
                />
                <KpiTile
                    icon={ShoppingCart}
                    label={t("adminDashboard.stats.avgOrderValue")}
                    value={`${avg_order_value.toLocaleString("fr-DZ")} DZD`}
                />
                <KpiTile
                    icon={Users}
                    label={t("adminDashboard.stats.signupsThisMonth")}
                    value={String(signups_this_month)}
                    sub={signup_growth_pct === null ? undefined : `${signup_growth_pct >= 0 ? "+" : ""}${signup_growth_pct}% ${t("adminDashboard.stats.growthVsLastMonth")}`}
                />
                <KpiTile
                    icon={TrendingUp}
                    label={t("adminDashboard.stats.revenueByType")}
                    value={`${revenue_by_type.reduce((s, r) => s + r.total, 0).toLocaleString("fr-DZ")} DZD`}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 border border-border rounded-xl bg-background/50">
                    <h3 className="font-semibold mb-4">{t("adminDashboard.stats.revenueByMonth")}</h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={revenue_by_month}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="month" fontSize={12} />
                            <YAxis fontSize={12} />
                            <Tooltip formatter={(v: number) => `${v.toLocaleString("fr-DZ")} DZD`} />
                            <Bar dataKey="total" fill="#1a335c" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>

                <div className="p-5 border border-border rounded-xl bg-background/50">
                    <h3 className="font-semibold mb-4">{t("adminDashboard.stats.signupsByMonth")}</h3>
                    <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={signups_by_month}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="month" fontSize={12} />
                            <YAxis fontSize={12} allowDecimals={false} />
                            <Tooltip />
                            <Line type="monotone" dataKey="total" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <RankedTable
                    heading={t("adminDashboard.stats.topCourses")}
                    rows={top_courses.map((c) => ({ title: c.title, sales: c.sales_count, revenue: c.revenue }))}
                    t={t}
                />
                <RankedTable
                    heading={t("adminDashboard.stats.topBooks")}
                    rows={top_books.map((b) => ({ title: b.title, sales: b.sales_count, revenue: b.revenue }))}
                    t={t}
                />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 border border-border rounded-xl bg-background/50 overflow-x-auto">
                    <h3 className="font-semibold mb-4">{t("adminDashboard.stats.topStudents")}</h3>
                    {top_students.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6">{t("adminDashboard.stats.empty")}</p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="text-muted-foreground">
                                <tr>
                                    <th className="text-left px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableName")}</th>
                                    <th className="text-right px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableOrders")}</th>
                                    <th className="text-right px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableTotalSpent")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {top_students.map((s) => (
                                    <tr key={s.user_id}>
                                        <td className="px-2 py-1.5 font-medium">{s.name}</td>
                                        <td className="px-2 py-1.5 text-right">{s.orders}</td>
                                        <td className="px-2 py-1.5 text-right font-semibold">{s.total_spent.toLocaleString("fr-DZ")} DZD</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                <div className="p-5 border border-border rounded-xl bg-background/50 overflow-x-auto">
                    <h3 className="font-semibold mb-4">{t("adminDashboard.stats.topTeachers")}</h3>
                    {top_teachers.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6">{t("adminDashboard.stats.empty")}</p>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="text-muted-foreground">
                                <tr>
                                    <th className="text-left px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableName")}</th>
                                    <th className="text-right px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableRevenue")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {top_teachers.map((tt) => (
                                    <tr key={tt.teacher_id}>
                                        <td className="px-2 py-1.5 font-medium">{tt.name}</td>
                                        <td className="px-2 py-1.5 text-right font-semibold">{tt.revenue.toLocaleString("fr-DZ")} DZD</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <div className="p-5 border border-border rounded-xl bg-background/50">
                <h3 className="font-semibold mb-4">{t("adminDashboard.stats.revenueByType")}</h3>
                <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                        <Pie data={revenueByTypeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                            {revenueByTypeData.map((_, i) => (
                                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                            ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => `${v.toLocaleString("fr-DZ")} DZD`} />
                        <Legend />
                    </PieChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

const RankedTable = ({
    heading, rows, t,
}: {
    heading: string;
    rows: { title: string; sales: number; revenue: number }[];
    t: (key: string) => string;
}) => (
    <div className="p-5 border border-border rounded-xl bg-background/50 overflow-x-auto">
        <h3 className="font-semibold mb-4">{heading}</h3>
        {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("adminDashboard.stats.empty")}</p>
        ) : (
            <table className="w-full text-sm">
                <thead className="text-muted-foreground">
                    <tr>
                        <th className="text-left px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableTitle")}</th>
                        <th className="text-right px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableSales")}</th>
                        <th className="text-right px-2 py-1.5 font-medium">{t("adminDashboard.stats.tableRevenue")}</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-border">
                    {rows.map((r, i) => (
                        <tr key={i}>
                            <td className="px-2 py-1.5 font-medium">{r.title}</td>
                            <td className="px-2 py-1.5 text-right">{r.sales}</td>
                            <td className="px-2 py-1.5 text-right font-semibold">{r.revenue.toLocaleString("fr-DZ")} DZD</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        )}
    </div>
);

export default StatsTab;
