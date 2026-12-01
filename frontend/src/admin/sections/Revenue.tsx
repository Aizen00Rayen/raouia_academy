import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PaymentsReport from "@/components/admin/PaymentsReport";
import { Avatar, Empty, Panel, SectionHeader, useFormat } from "../ui";
import { useDashboard } from "./Overview";

const headers = () => ({ Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}`, "Content-Type": "application/json" });

const Revenue = ({ onAuthError }: { onAuthError: (res: Response) => boolean }) => {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const { data } = useDashboard();
  const months = (data?.revenue_monthly ?? []).map((m) => ({
    ...m, label: new Date(`${m.month}-01`).toLocaleDateString(i18n.language === "ar" ? "ar-DZ" : "fr-DZ", { month: "short" }),
  }));

  return (
    <div>
      <SectionHeader title={t("admin.revenue.title")} help={t("admin.revenue.help")} />
      <div className="grid lg:grid-cols-3 gap-6">
        <Panel className="lg:col-span-2" title={t("admin.revenue.byMonth")}>
          {months.length === 0 ? <Empty title={t("admin.revenue.none")} text={t("admin.revenue.noneText")} /> : (
            <div className="h-64" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#EFE2DD" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "#7A6A6E", fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: "#7A6A6E", fontSize: 12 }}
                    tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))} />
                  <Tooltip cursor={{ fill: "#F7F1EE" }} contentStyle={{ borderRadius: 14, border: "1px solid #E7D9D3", boxShadow: "none" }}
                    formatter={(v: number) => [f.money(v), t("admin.overview.revenue")]} />
                  <Bar dataKey="revenue" fill="#5A1A2B" radius={[10, 10, 4, 4]} maxBarSize={44} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title={t("admin.revenue.topStudents")}>
          {!data?.top_students.length ? <p className="text-sm text-muted-foreground">{t("admin.revenue.noneYet")}</p> : (
            <ol className="space-y-3">
              {data.top_students.map((s) => (
                <li key={s.id} className="flex items-center gap-3">
                  <Avatar name={s.name} size="sm" />
                  <span className="flex-1 truncate text-sm font-medium">{s.name}</span>
                  <span className="text-sm tabular-nums">{f.money(s.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
      <Panel className="mt-6" title={t("admin.revenue.report")}>
        <PaymentsReport getHeaders={headers} handleAuthError={onAuthError} />
      </Panel>
    </div>
  );
};

export default Revenue;
