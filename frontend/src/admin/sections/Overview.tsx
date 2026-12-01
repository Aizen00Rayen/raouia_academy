import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Inbox, MessagesSquare, ReceiptText } from "lucide-react";
import { useApi } from "../api";
import { Avatar, Empty, Panel, SectionHeader, Skeleton, StatusPill, useFormat } from "../ui";
import type { AdminSection } from "../AdminLayout";

export interface Dashboard {
  kpis: {
    revenue_month: number; revenue_month_change: number | null; revenue_total: number;
    students_total: number; students_new_30d: number; students_new_change: number | null;
    enrolled_total: number; completion_rate: number; finished_total: number;
    pending_orders: number; unread_messages: number; unread_comments: number;
  };
  revenue_daily: { date: string; revenue: number; orders: number }[];
  revenue_monthly: { month: string; revenue: number; orders: number }[];
  lesson_funnel: { course_id: number | null; course_title: string; enrolled: number; lessons: { id: number; title: string; completed: number }[] };
  recent_orders: { id: number; reference: string; name: string; course_title: string; amount: number; status: string; created_at: string }[];
  new_students: { id: number; name: string; email: string; date_joined: string }[];
  top_students: { id: number; name: string; total: number; orders: number }[];
}

export const useDashboard = () => useApi<Dashboard>(["admin", "dashboard"], "/api/admin/dashboard/", { refetchInterval: 30_000 });

const Change = ({ value }: { value: number | null }) => {
  const { t } = useTranslation();
  if (value === null) return <span className="opacity-70">{t("admin.overview.noCompare")}</span>;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <bdi dir="ltr">{up ? "+" : ""}{value}%</bdi> {t("admin.overview.vsLast")}
    </span>
  );
};

/** One pressed-powder pan of the palette. */
const Pan = ({ tone, label, value, foot }: { tone: string; label: string; value: string; foot: React.ReactNode }) => (
  <div className={`relative overflow-hidden rounded-[1.6rem] p-5 sm:p-6 min-h-[9.5rem] flex flex-col ${tone}`}>
    <span aria-hidden="true" className="pointer-events-none absolute -top-10 -end-10 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
    <p className="text-sm opacity-85">{label}</p>
    <p className="mt-auto pt-4 font-display text-[clamp(1.55rem,2.3vw,2.35rem)] leading-none tracking-tight whitespace-nowrap" dir="auto">{value}</p>
    <p className="mt-2 text-[0.8rem] opacity-80">{foot}</p>
  </div>
);

const Overview = ({ adminName, onNavigate }: { adminName: string; onNavigate: (s: AdminSection) => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const { data, isLoading } = useDashboard();
  const first = adminName.split(" ")[0] || adminName;

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-44 w-full rounded-[2rem]" />
        <div className="grid lg:grid-cols-3 gap-6"><Skeleton className="h-80 lg:col-span-2" /><Skeleton className="h-80" /></div>
      </div>
    );
  }
  const k = data.kpis;
  const todo = [
    { id: "orders" as const, icon: ReceiptText, count: k.pending_orders, label: t("admin.overview.todoOrders", { count: k.pending_orders }) },
    { id: "inbox" as const, icon: Inbox, count: k.unread_messages, label: t("admin.overview.todoMessages", { count: k.unread_messages }) },
    { id: "questions" as const, icon: MessagesSquare, count: k.unread_comments, label: t("admin.overview.todoQuestions", { count: k.unread_comments }) },
  ];
  const funnelMax = Math.max(data.lesson_funnel.enrolled, ...data.lesson_funnel.lessons.map((l) => l.completed), 1);

  return (
    <div>
      <SectionHeader title={t("admin.overview.title", { name: first })} help={t("admin.overview.help")} />

      {/* The palette: four pans in one case */}
      <div className="rounded-[2rem] bg-[#2A0D15] p-2 sm:p-2.5 shadow-[0_24px_60px_-30px_rgba(74,21,35,0.55)]">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
          <Pan tone="bg-[#5A1A2B] text-[#F7F1EE]" label={t("admin.overview.revenueMonth")} value={f.money(k.revenue_month)} foot={<Change value={k.revenue_month_change} />} />
          <Pan tone="bg-[#B4786C] text-white" label={t("admin.overview.students")} value={f.number(k.students_total)}
            foot={t("admin.overview.newStudents", { count: k.students_new_30d })} />
          <Pan tone="bg-[#C9A46A] text-[#141012]" label={t("admin.overview.completion")} value={`${k.completion_rate}%`}
            foot={t("admin.overview.finished", { count: k.finished_total, total: k.enrolled_total })} />
          <Pan tone="bg-[#EFE2DD] text-[#4A1523]" label={t("admin.overview.revenueTotal")} value={f.money(k.revenue_total)}
            foot={t("admin.overview.enrolled", { count: k.enrolled_total })} />
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-3 gap-6">
        <Panel className="lg:col-span-2" title={t("admin.overview.chartTitle")}
          aside={<span className="text-sm text-muted-foreground">{t("admin.overview.last30")}</span>}>
          <div className="h-[17rem] -ms-2" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenue_daily} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EFE2DD" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "#7A6A6E", fontSize: 12 }}
                  tickFormatter={(d: string) => d.slice(8)} interval={4} />
                <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: "#7A6A6E", fontSize: 12 }}
                  tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                <Tooltip
                  cursor={{ fill: "#F7F1EE" }}
                  contentStyle={{ borderRadius: 14, border: "1px solid #E7D9D3", boxShadow: "none", fontFamily: "inherit" }}
                  labelFormatter={(d: string) => f.date(d)}
                  formatter={(v: number) => [f.money(v), t("admin.overview.revenue")]}
                />
                <Bar dataKey="revenue" fill="#B4786C" activeBar={{ fill: "#5A1A2B" }} radius={[6, 6, 2, 2]} maxBarSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title={t("admin.overview.todo")}>
          <ul className="space-y-2">
            {todo.map(({ id, icon: Icon, count, label }) => (
              <li key={id}>
                <button type="button" onClick={() => onNavigate(id)}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start hover:bg-[#F7F1EE] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className={`grid h-10 w-10 place-items-center rounded-full ${count ? "bg-[#5A1A2B] text-[#F7F1EE]" : "bg-[#EFE2DD] text-muted-foreground"}`}>
                    <Icon className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className={`block ${count ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{label}</span>
                  </span>
                  {count > 0 && <span className="font-display text-xl text-primary">{count}</span>}
                </button>
              </li>
            ))}
          </ul>
          {todo.every((x) => !x.count) && <p className="mt-3 px-3 text-sm text-muted-foreground">{t("admin.overview.allClear")}</p>}
        </Panel>
      </div>

      <div className="mt-6 grid lg:grid-cols-5 gap-6">
        <Panel className="lg:col-span-3" title={t("admin.overview.funnelTitle")}
          aside={<span className="text-sm text-muted-foreground">{t("admin.overview.funnelEnrolled", { count: data.lesson_funnel.enrolled })}</span>}>
          {data.lesson_funnel.lessons.length === 0 ? (
            <Empty title={t("admin.overview.funnelEmpty")} text={t("admin.overview.funnelEmptyText")} />
          ) : (
            <ol className="space-y-3">
              {data.lesson_funnel.lessons.map((l, i) => {
                const pct = Math.round((l.completed / funnelMax) * 100);
                return (
                  <li key={l.id} className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-3">
                    <span className="font-display text-muted-foreground text-center">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm">{l.title}</p>
                      <div className="mt-1.5 h-2 rounded-full bg-[#F3E7E2] overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-[#5A1A2B] to-[#B4786C] rtl:bg-gradient-to-l" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <span className="text-sm tabular-nums text-muted-foreground w-10 text-end">{l.completed}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>

        <Panel className="lg:col-span-2" title={t("admin.overview.newStudentsTitle")}
          aside={<button type="button" onClick={() => onNavigate("students")} className="text-sm text-primary hover:underline underline-offset-4">{t("admin.overview.seeAll")}</button>}>
          {data.new_students.length === 0 ? (
            <Empty title={t("admin.overview.noStudents")} />
          ) : (
            <ul className="divide-y divide-[#F0E4DF]">
              {data.new_students.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={s.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="truncate text-xs text-muted-foreground" dir="ltr">{s.email}</p>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">{f.relative(s.date_joined)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel className="mt-6" flush title={t("admin.overview.recentOrders")}
        aside={<button type="button" onClick={() => onNavigate("orders")} className="text-sm text-primary hover:underline underline-offset-4">{t("admin.overview.seeAll")}</button>}>
        {data.recent_orders.length === 0 ? (
          <Empty icon={<ReceiptText className="h-6 w-6" />} title={t("admin.overview.noOrders")} text={t("admin.overview.noOrdersText")} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground text-start">
                  <th className="px-6 py-2 text-start font-normal">{t("admin.overview.colStudent")}</th>
                  <th className="px-6 py-2 text-start font-normal hidden md:table-cell">{t("admin.overview.colCourse")}</th>
                  <th className="px-6 py-2 text-start font-normal">{t("admin.overview.colAmount")}</th>
                  <th className="px-6 py-2 text-start font-normal">{t("admin.overview.colStatus")}</th>
                  <th className="px-6 py-2 text-start font-normal hidden sm:table-cell">{t("admin.overview.colDate")}</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_orders.map((o) => (
                  <tr key={o.id} className="border-t border-[#F0E4DF]">
                    <td className="px-6 py-3">
                      <p className="font-medium">{o.name}</p>
                      <p className="text-xs text-muted-foreground font-mono" dir="ltr">{o.reference}</p>
                    </td>
                    <td className="px-6 py-3 hidden md:table-cell max-w-[16rem] truncate">{o.course_title}</td>
                    <td className="px-6 py-3 whitespace-nowrap tabular-nums">{f.money(o.amount)}</td>
                    <td className="px-6 py-3"><StatusPill status={o.status} label={t(`admin.status.${o.status}`)} /></td>
                    <td className="px-6 py-3 hidden sm:table-cell text-muted-foreground whitespace-nowrap">{f.relative(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default Overview;
