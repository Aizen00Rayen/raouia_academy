import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus, UserCheck, UserX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api } from "@/admin/api";
import { Avatar, Empty, Panel, Skeleton, useFormat } from "@/admin/ui";
import { useCrmSettings, useTeam } from "./hooks";
import type { Member } from "./types";

const field = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const NewMember = ({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [m, setM] = useState({ full_name: "", email: "", phone: "", password: "" });
  const create = useMutation({
    mutationFn: () => api<Member>("/api/crm/team/", "POST", { json: m }),
    onSuccess: (x) => { qc.invalidateQueries({ queryKey: ["crm"] }); toast({ title: t("crm.team.created", { name: x.name }) }); onOpenChange(false); setM({ full_name: "", email: "", phone: "", password: "" }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message }),
  });
  const set = (k: keyof typeof m) => (e: React.ChangeEvent<HTMLInputElement>) => setM({ ...m, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{t("crm.team.newTitle")}</DialogTitle>
          <DialogDescription>{t("crm.team.newHelp")}</DialogDescription>
        </DialogHeader>
        <form id="new-member" className="space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <label className="block text-sm font-medium">{t("crm.fields.name")}<input className={cn(field, "mt-1")} value={m.full_name} onChange={set("full_name")} required dir="auto" /></label>
          <label className="block text-sm font-medium">{t("crm.fields.email")}<input type="email" className={cn(field, "mt-1")} value={m.email} onChange={set("email")} required dir="ltr" /></label>
          <label className="block text-sm font-medium">{t("crm.fields.phone")}<input className={cn(field, "mt-1")} value={m.phone} onChange={set("phone")} dir="ltr" /></label>
          <label className="block text-sm font-medium">{t("crm.team.password")}<input type="text" autoComplete="new-password" className={cn(field, "mt-1 font-mono")} value={m.password} onChange={set("password")} required minLength={8} dir="ltr" /></label>
          <p className="text-xs text-muted-foreground">{t("crm.team.passwordHint")}</p>
        </form>
        <DialogFooter><Button type="submit" form="new-member" className="rounded-full" disabled={create.isPending}>{t("crm.team.create")}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const SettingsPanel = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data } = useCrmSettings();
  const [template, setTemplate] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api("/api/crm/settings/", "PATCH", { json: body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm", "settings"] }); setTemplate(null); toast({ title: t("crm.settings.saved") }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message }),
  });
  if (!data) return <Skeleton className="h-48" />;
  return (
    <Panel title={t("crm.settings.title")}>
      <div className="flex items-start justify-between gap-4 rounded-2xl bg-[#FBF7F5] p-4">
        <div>
          <p className="font-medium">{t("crm.settings.autoAssign")}</p>
          <p className="text-sm text-muted-foreground max-w-[52ch]">{t("crm.settings.autoAssignHelp")}</p>
        </div>
        <button type="button" role="switch" aria-checked={data.auto_assign} aria-label={t("crm.settings.autoAssign")} onClick={() => save.mutate({ auto_assign: !data.auto_assign })}
          className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", data.auto_assign ? "bg-[#5A1A2B]" : "bg-[#D9CFCB]")}>
          <span className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all", data.auto_assign ? "start-6" : "start-1")} />
        </button>
      </div>
      <div className="mt-5">
        <label htmlFor="wa-template" className="font-medium">{t("crm.settings.template")}</label>
        <p className="text-sm text-muted-foreground">{t("crm.settings.templateHelp")}</p>
        <textarea id="wa-template" rows={5} value={template ?? data.whatsapp_template} onChange={(e) => setTemplate(e.target.value)} maxLength={1500} dir="auto"
          className="mt-2 w-full rounded-2xl border border-input bg-card p-3.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring" />
        <Button className="mt-2 rounded-full" disabled={template === null || save.isPending} onClick={() => save.mutate({ whatsapp_template: template })}>{t("crm.save")}</Button>
      </div>
    </Panel>
  );
};

const Team = ({ admin }: { admin: boolean }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useTeam();
  const [creating, setCreating] = useState(false);
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: number } & Record<string, unknown>) => api<Member & { released: number }>(`/api/crm/team/${id}/`, "PATCH", { json: body }),
    onSuccess: (m) => { qc.invalidateQueries({ queryKey: ["crm"] }); toast({ title: m.released ? t("crm.team.released", { n: m.released }) : t("crm.team.updated") }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message }),
  });
  const resetPassword = (m: Member) => {
    const pw = window.prompt(t("crm.team.newPassword", { name: m.name }));
    if (pw) update.mutate({ id: m.id, password: pw });
  };

  return (
    <div className="space-y-6">
      <Panel flush title={t("crm.team.title")} aside={admin && <Button size="sm" className="rounded-full gap-1.5" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{t("crm.team.add")}</Button>}>
        {isLoading ? <div className="p-6"><Skeleton className="h-24" /></div> : !data?.length ? (
          <Empty icon={<Users className="h-6 w-6" />} title={t("crm.team.emptyTitle")} text={t("crm.team.emptyText")}
            action={admin && <Button className="rounded-full" onClick={() => setCreating(true)}>{t("crm.team.add")}</Button>} />
        ) : (
          <ul>
            {data.map((m) => (
              <li key={m.id} className={cn("flex flex-wrap items-center gap-4 border-t border-[#F0E4DF] px-4 sm:px-6 py-4", !m.is_active && "opacity-60")}>
                <Avatar name={m.name} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{m.name} {!m.is_active && <span className="ms-1 text-xs text-muted-foreground">({t("crm.team.inactive")})</span>}</p>
                  <p className="text-sm text-muted-foreground truncate" dir="ltr">{m.email}{m.phone ? ` · ${m.phone}` : ""}</p>
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>{t("crm.team.open", { n: m.open_leads })}</p>
                  <p className="text-xs">{m.last_login ? t("crm.team.lastSeen", { when: f.relative(m.last_login) }) : t("crm.team.never")}</p>
                </div>
                {admin && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" className="rounded-full gap-1.5" onClick={() => resetPassword(m)}><KeyRound className="h-4 w-4" />{t("crm.team.password")}</Button>
                    <Button size="sm" variant="outline" className="rounded-full gap-1.5" disabled={update.isPending}
                      onClick={() => (!m.is_active || window.confirm(t("crm.team.confirmDeactivate", { name: m.name }))) && update.mutate({ id: m.id, is_active: !m.is_active })}>
                      {m.is_active ? <><UserX className="h-4 w-4" />{t("crm.team.deactivate")}</> : <><UserCheck className="h-4 w-4" />{t("crm.team.activate")}</>}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {admin && <SettingsPanel />}
      <NewMember open={creating} onOpenChange={setCreating} />
    </div>
  );
};

export default Team;
