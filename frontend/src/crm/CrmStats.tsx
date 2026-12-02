import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import { Avatar, Empty, Panel, Skeleton, useFormat } from "@/admin/ui";
import { useStats } from "./hooks";
import { STATUSES, STATUS_TONE } from "./types";

const RANGES = [7, 30, 90] as const;
const pct = (n: number) => `\u2066${n}%\u2069`;
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);

const Tile = ({ label, value, foot, tone }: { label: string; value: string; foot?: string; tone: string }) => (
  <div className={cn("rounded-[1.4rem] p-5 flex flex-col min-h-[8.5rem]", tone)}>
    <p className="text-sm opacity-85">{label}</p>
    <p className="mt-auto pt-3 font-display text-[clamp(1.6rem,2.4vw,2.2rem)] leading-none whitespace-nowrap">{value}</p>
    {foot && <p className="mt-1.5 text-xs opacity-80">{foot}</p>}
  </div>
);

const CrmStats = ({ supervisor }: { supervisor: boolean }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const qs = `from=${iso(new Date(Date.now() - (days - 1) * 864e5))}&to=${iso(new Date())}`;
  const { data, isLoading } = useStats(qs);
  if (isLoading || !data) return <div className="space-y-4"><Skeleton className="h-36" /><Skeleton className="h-72" /></div>;
  const k = data.totals;
  const mins = k.avg_first_contact_minutes;
  const firstContact = mins === null ? "—" : mins < 60 ? t("crm.stats.minutes", { n: mins }) : t("crm.stats.hours", { n: Math.round(mins / 6) / 10 });
  const statusTotal = Math.max(1, STATUSES.reduce((s, x) => s + (data.by_status[x] ?? 0), 0));
  const agents = data.agents.filter((a) => a.id !== null || a.leads > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full bg-card p-1 ring-1 ring-[#E7D9D3] text-sm" role="group" aria-label={t("crm.stats.range")}>
          {RANGES.map((r) => (
            <button key={r} type="button" onClick={() => setDays(r)} aria-pressed={days === r}
              className={cn("rounded-full px-3.5 py-1.5", days === r ? "bg-[#5A1A2B] text-[#F7F1EE]" : "text-muted-foreground hover:text-foreground")}>
              {t("crm.stats.lastDays", { n: r })}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{f.date(data.from)} – {f.date(data.to)}</p>
      </div>

      <div className="rounded-[2rem] bg-[#2A0D15] p-2 grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Tile tone="bg-[#5A1A2B] text-[#F7F1EE]" label={t("crm.stats.leads")} value={f.number(k.leads)} foot={t("crm.stats.contacted", { n: k.contacted })} />
        <Tile tone="bg-[#B4786C] text-white" label={t("crm.stats.confirmed")} value={pct(k.confirm_rate)} foot={t("crm.stats.confirmedCount", { n: k.confirmed })} />
        <Tile tone="bg-[#C9A46A] text-[#141012]" label={t("crm.stats.paid")} value={pct(k.pay_rate)} foot={t("crm.stats.paidCount", { n: k.paid, money: f.money(k.revenue) })} />
        <Tile tone="bg-[#EFE2DD] text-[#4A1523]" label={t("crm.stats.firstContact")} value={firstContact} foot={t("crm.stats.callbacksDue", { n: data.callbacks_due })} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Panel className="lg:col-span-2" title={t("crm.stats.perDay")}>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EFE2DD" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "#7A6A6E", fontSize: 11 }} tickFormatter={(d: string) => d.slice(8)} minTickGap={12} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={36} tick={{ fill: "#7A6A6E", fontSize: 11 }} />
                <Tooltip cursor={{ fill: "#F7F1EE" }} contentStyle={{ borderRadius: 14, border: "1px solid #E7D9D3", boxShadow: "none" }} labelFormatter={(d: string) => f.date(d)} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar name={t("crm.stats.leads")} dataKey="leads" fill="#E4CFC8" radius={[5, 5, 1, 1]} isAnimationActive={false} />
                <Bar name={t("crm.stats.confirmed")} dataKey="confirmed" fill="#B4786C" radius={[5, 5, 1, 1]} isAnimationActive={false} />
                <Bar name={t("crm.stats.paid")} dataKey="paid" fill="#5A1A2B" radius={[5, 5, 1, 1]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title={t("crm.stats.byStatus")}>
          <div className="flex h-3 overflow-hidden rounded-full bg-[#F3E7E2]" aria-hidden="true">
            {STATUSES.map((s) => <div key={s} className={STATUS_TONE[s].dot} style={{ width: `${((data.by_status[s] ?? 0) / statusTotal) * 100}%` }} />)}
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {STATUSES.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_TONE[s].dot)} aria-hidden="true" />
                <span className="flex-1">{t(`crm.status.${s}`)}</span>
                <span className="tabular-nums text-muted-foreground">{data.by_status[s] ?? 0}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel flush title={supervisor ? t("crm.stats.team") : t("crm.stats.mine")}>
        {agents.length === 0 ? <Empty title={t("crm.stats.noTeam")} text={t("crm.stats.noTeamText")} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground">
                  {["who", "leads", "contacted", "confirmed", "paid", "revenue", "firstContact", "notFit"].map((c) => (
                    <th key={c} className="px-4 sm:px-6 py-2 text-start font-normal whitespace-nowrap">{t(`crm.stats.col.${c}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id ?? "pool"} className={cn("border-t border-[#F0E4DF]", !a.is_active && "opacity-60")}>
                    <td className="px-4 sm:px-6 py-3">
                      <span className="flex items-center gap-2.5">
                        {a.id ? <Avatar name={a.name} size="sm" /> : <span className="grid h-8 w-8 place-items-center rounded-full bg-[#F6EBD6] text-[#7A5517] text-xs">—</span>}
                        <span className="font-medium whitespace-nowrap">{a.id ? a.name : t("crm.pool")}</span>
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums">{a.leads}</td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums">{a.contacted}</td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums whitespace-nowrap">{a.confirmed} <span className="text-muted-foreground">· {pct(a.confirm_rate)}</span></td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums whitespace-nowrap font-semibold text-primary">{a.paid} <span className="font-normal text-muted-foreground">· {pct(a.pay_rate)}</span></td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums whitespace-nowrap">{f.money(a.revenue)}</td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums whitespace-nowrap">{a.avg_first_contact_minutes === null ? "—" : t("crm.stats.minutes", { n: a.avg_first_contact_minutes })}</td>
                    <td className="px-4 sm:px-6 py-3 tabular-nums">{a.not_fit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {supervisor && (
        <div className="grid md:grid-cols-2 gap-6">
          {([["bySource", (data.by_source ?? []).map((r) => [r.utm_source || t("crm.stats.direct"), r.n])],
             ["byWilaya", (data.by_wilaya ?? []).map((r) => [r.wilaya, r.n])]] as const).map(([key, rows]) => {
            const max = Math.max(1, ...rows.map((r) => Number(r[1])));
            return (
              <Panel key={key} title={t(`crm.stats.${key}`)}>
                {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("crm.stats.nothing")}</p> : (
                  <ul className="space-y-2.5">
                    {rows.map(([label, n]) => (
                      <li key={String(label)} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3 text-sm">
                        <span className="truncate" dir="auto">{label}</span>
                        <span className="h-2 rounded-full bg-[#F3E7E2] overflow-hidden"><span className="block h-full rounded-full bg-[#B4786C]" style={{ width: `${(Number(n) / max) * 100}%` }} /></span>
                        <span className="text-end tabular-nums text-muted-foreground">{n}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CrmStats;
