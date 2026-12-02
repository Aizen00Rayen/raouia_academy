// One CRM screen, shared by the staff app (/crm) and Raouia's admin dashboard.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, Download, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SectionHeader, Skeleton } from "@/admin/ui";
import Board from "./Board";
import CrmStats from "./CrmStats";
import LeadDrawer, { MoveDialog } from "./LeadDrawer";
import LeadsTable from "./LeadsTable";
import NewLeadDialog from "./NewLeadDialog";
import Team from "./Team";
import { crmKeys, useLeads, useMe, useTeam } from "./hooks";
import type { Me, Status } from "./types";

export type CrmView = "pipeline" | "leads" | "crmstats" | "team";

const LeadsView = ({ me, board }: { me: Me; board: boolean }) => {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState<string>(me.supervisor ? "" : "");
  const [due, setDue] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [move, setMove] = useState<{ id: number; name: string; status: Status } | null>(null);
  const [creating, setCreating] = useState(false);
  const team = useTeam(me.supervisor);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    if (board) p.set("board", "1");
    if (q.trim()) p.set("q", q.trim());
    if (owner) p.set("assigned", owner);
    if (due) p.set("due", "1");
    return p.toString();
  }, [board, q, owner, due]);
  const { data, isLoading } = useLeads(qs);
  const showOwner = me.supervisor;

  const owners: { value: string; label: string }[] = me.supervisor
    ? [{ value: "", label: t("crm.filters.everyone") }, { value: "none", label: t("crm.pool") },
       ...(team.data ?? []).filter((m) => m.is_active).map((m) => ({ value: String(m.id), label: m.name }))]
    : [{ value: "", label: t("crm.filters.mineAndPool") }, { value: "me", label: t("crm.filters.mine") }, { value: "none", label: t("crm.pool") }];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[13rem] max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("crm.filters.search")} aria-label={t("crm.filters.search")} className="ps-9 rounded-full bg-card" />
        </div>
        <label className="sr-only" htmlFor="owner-filter">{t("crm.filters.owner")}</label>
        <select id="owner-filter" value={owner} onChange={(e) => setOwner(e.target.value)} className="rounded-full border border-input bg-card px-4 py-2 text-sm">
          {owners.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="button" onClick={() => setDue(!due)} aria-pressed={due}
          className={cn("inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm ring-1", due ? "bg-[#5A1A2B] text-[#F7F1EE] ring-[#5A1A2B]" : "bg-card ring-[#E7D9D3] text-muted-foreground hover:text-foreground")}>
          <CalendarClock className="h-4 w-4" />{t("crm.filters.due")}
        </button>
        <div className="ms-auto flex gap-2">
          {me.supervisor && !board && (
            <a href={`/api/crm/export/?${qs}`} onClick={async (e) => {
              // The export needs the bearer token: fetch it, then save the file.
              e.preventDefault();
              const r = await fetch(`/api/crm/export/?${qs}`, { headers: { Authorization: `Bearer ${localStorage.getItem("access_token") ?? ""}` } });
              if (!r.ok) return;
              const url = URL.createObjectURL(await r.blob());
              const a = document.createElement("a"); a.href = url; a.download = "leads.csv"; a.click(); URL.revokeObjectURL(url);
            }} className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-2 text-sm ring-1 ring-[#E7D9D3] hover:bg-[#FBF7F5]">
              <Download className="h-4 w-4" />{t("crm.filters.export")}
            </a>
          )}
          <Button onClick={() => setCreating(true)} className="rounded-full gap-1.5"><Plus className="h-4 w-4" />{t("crm.newLead.button")}</Button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="flex gap-3 overflow-hidden">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-96 w-[17.5rem] shrink-0" />)}</div>
      ) : board ? (
        <Board leads={data} queryKey={crmKeys.leads(qs)} showOwner={showOwner} onOpen={(l) => setOpen(l.id)} onNeedsInput={(l, s) => setMove({ id: l.id, name: l.full_name, status: s })} />
      ) : (
        <LeadsTable leads={data} showOwner={showOwner} onOpen={(l) => setOpen(l.id)} />
      )}

      <LeadDrawer leadId={open} me={me} onClose={() => setOpen(null)} onMove={setMove} />
      <MoveDialog move={move} onClose={() => setMove(null)} />
      <NewLeadDialog open={creating} onOpenChange={setCreating} onCreated={setOpen} />
    </div>
  );
};

const CrmWorkspace = ({ view }: { view: CrmView }) => {
  const { t } = useTranslation();
  const { data: me } = useMe();
  if (!me) return <div className="space-y-6"><Skeleton className="h-12 w-72" /><Skeleton className="h-96" /></div>;
  const help = view === "pipeline" ? (me.supervisor ? t("crm.help.pipelineAll") : t("crm.help.pipelineMine")) : t(`crm.help.${view}`);
  return (
    <div>
      <SectionHeader title={t(`admin.nav.${view}`)} help={help}
        actions={view === "pipeline" && (me.pool > 0 || me.callbacks_due > 0) && (
          <p className="flex flex-wrap gap-2 text-sm">
            {me.pool > 0 && <span className="rounded-full bg-[#F6EBD6] px-3 py-1.5 text-[#7A5517]">{t("crm.poolCount", { n: me.pool })}</span>}
            {me.callbacks_due > 0 && <span className="rounded-full bg-[#5A1A2B] px-3 py-1.5 text-[#F7F1EE]">{t("crm.dueCount", { n: me.callbacks_due })}</span>}
          </p>
        )} />
      {view === "pipeline" && <LeadsView me={me} board />}
      {view === "leads" && <LeadsView me={me} board={false} />}
      {view === "crmstats" && <CrmStats supervisor={me.supervisor} />}
      {view === "team" && (me.supervisor ? <Team admin={me.admin} /> : null)}
    </div>
  );
};

export default CrmWorkspace;
