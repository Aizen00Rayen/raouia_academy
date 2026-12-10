import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck, CalendarClock, Copy, History, Link2, Loader2, MessageCircle, NotebookPen, Pencil, Phone, PhoneCall, Trash2, UserRound,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api } from "@/admin/api";
import { Avatar, Skeleton, useFormat } from "@/admin/ui";
import { crmKeys, fillTemplate, useCrmSettings, useLead, useTeam, useUpdateLead, waLink } from "./hooks";
import { STATUSES, STATUS_TONE, type Activity, type LeadDetail, type Me, type Status } from "./types";

const field = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

/** Asked when a lead moves to "call back" (when?) or "not fit" (why?). */
export const MoveDialog = ({ move, onClose }: { move: { id: number; name: string; status: Status } | null; onClose: () => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const update = useUpdateLead();
  const [reason, setReason] = useState("");
  const [when, setWhen] = useState("");
  useEffect(() => {
    setReason("");
    const d = new Date(Date.now() + 24 * 3600e3);
    d.setMinutes(0, 0, 0);
    setWhen(new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16));
  }, [move?.id, move?.status]);
  if (!move) return null;
  const isCallback = move.status === "callback";
  const reasons = t("crm.notFitReasons", { returnObjects: true }) as string[];
  const submit = () => {
    const body = isCallback ? { next_call_at: new Date(when).toISOString() } : { status: "not_fit", reason };
    update.mutate({ id: move.id, ...body }, {
      onSuccess: () => { toast({ title: t("crm.board.moved", { name: move.name, status: t(`crm.status.${move.status}`) }) }); onClose(); },
      onError: (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message }),
    });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{isCallback ? t("crm.move.callbackTitle") : t("crm.move.notFitTitle")}</DialogTitle>
          <DialogDescription>{move.name}</DialogDescription>
        </DialogHeader>
        {isCallback ? (
          <div>
            <label htmlFor="cb-when" className="text-sm font-medium">{t("crm.move.when")}</label>
            <input id="cb-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={cn(field, "mt-1.5")} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[2, 24, 48].map((h) => (
                <button key={h} type="button" className="rounded-full bg-[#F7F1EE] px-3 py-1 text-sm hover:bg-[#EFE2DD]"
                  onClick={() => { const d = new Date(Date.now() + h * 3600e3); d.setMinutes(0, 0, 0); setWhen(new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16)); }}>
                  {t(`crm.move.in${h}`)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap gap-1.5">
              {reasons.map((r) => (
                <button key={r} type="button" onClick={() => setReason(r)} aria-pressed={reason === r}
                  className={cn("rounded-full px-3 py-1.5 text-sm", reason === r ? "bg-[#5A1A2B] text-[#F7F1EE]" : "bg-[#F7F1EE] hover:bg-[#EFE2DD]")}>{r}</button>
              ))}
            </div>
            <label htmlFor="nf-reason" className="sr-only">{t("crm.move.reason")}</label>
            <input id="nf-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder={t("crm.move.reasonPlaceholder")} className={cn(field, "mt-3")} dir="auto" />
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" className="rounded-full" onClick={onClose}>{t("crm.cancel")}</Button>
          <Button className="rounded-full" disabled={update.isPending || (isCallback ? !when : !reason.trim())} onClick={submit}>{t("crm.move.save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const activityLine = (a: Activity, t: (k: string, o?: Record<string, unknown>) => string) => {
  switch (a.kind) {
    case "status": return t("crm.activity.status", { from: t(`crm.status.${a.from_status}`), to: t(`crm.status.${a.to_status}`) });
    case "created": return t("crm.activity.created");
    case "resubmitted": return t("crm.activity.resubmitted");
    case "assign": return t("crm.activity.assign", { text: a.text });
    case "call": return t("crm.activity.call");
    case "whatsapp": return t("crm.activity.whatsapp");
    case "paid": return t("crm.activity.paid", { text: a.text });
    case "edit": return t("crm.activity.edit");
    default: return t("crm.activity.note");
  }
};

const EditDetails = ({ lead, onDone }: { lead: LeadDetail; onDone: () => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const update = useUpdateLead();
  const [d, setD] = useState({ full_name: lead.full_name, phone: lead.phone, email: lead.email, wilaya: lead.wilaya, level: lead.level, goal: lead.goal, offer: lead.offer, message: lead.message });
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD({ ...d, [k]: e.target.value });
  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); update.mutate({ id: lead.id, ...d }, { onSuccess: onDone, onError: (err: Error) => toast({ variant: "destructive", title: t("crm.error"), description: err.message }) }); }}>
      <label className="col-span-2 text-sm">{t("crm.fields.name")}<input className={cn(field, "mt-1")} value={d.full_name} onChange={set("full_name")} dir="auto" /></label>
      <label className="text-sm">{t("crm.fields.phone")}<input className={cn(field, "mt-1")} value={d.phone} onChange={set("phone")} dir="ltr" /></label>
      <label className="text-sm">{t("crm.fields.wilaya")}<input className={cn(field, "mt-1")} value={d.wilaya} onChange={set("wilaya")} dir="auto" /></label>
      <label className="text-sm">{t("crm.fields.level")}
        <select className={cn(field, "mt-1")} value={d.level} onChange={set("level")}>
          <option value="">—</option>{["beginner", "basics", "pro"].map((v) => <option key={v} value={v}>{t(`crm.level.${v}`)}</option>)}
        </select>
      </label>
      <label className="text-sm">{t("crm.fields.goal")}
        <select className={cn(field, "mt-1")} value={d.goal} onChange={set("goal")}>
          <option value="">—</option>{["self", "work"].map((v) => <option key={v} value={v}>{t(`crm.goal.${v}`)}</option>)}
        </select>
      </label>
      <label className="col-span-2 text-sm">{t("crm.fields.offer")}
        <select className={cn(field, "mt-1")} value={d.offer} onChange={set("offer")}>
          <option value="">—</option>{["course", "book", "coaching"].map((v) => <option key={v} value={v}>{t(`offers.name.${v}`)}</option>)}
        </select>
      </label>
      <label className="col-span-2 text-sm">{t("crm.fields.email")}<input className={cn(field, "mt-1")} value={d.email} onChange={set("email")} dir="ltr" /></label>
      <label className="col-span-2 text-sm">{t("crm.fields.message")}<textarea rows={2} className={cn(field, "mt-1")} value={d.message} onChange={set("message")} dir="auto" /></label>
      <div className="col-span-2 flex gap-2">
        <Button type="submit" className="rounded-full" disabled={update.isPending}>{t("crm.save")}</Button>
        <Button type="button" variant="ghost" className="rounded-full" onClick={onDone}>{t("crm.cancel")}</Button>
      </div>
    </form>
  );
};

const LeadDrawer = ({ leadId, me, onClose, onMove }: {
  leadId: number | null; me: Me; onClose: () => void; onMove: (m: { id: number; name: string; status: Status }) => void;
}) => {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: lead } = useLead(leadId);
  const settings = useCrmSettings();
  const team = useTeam(me.supervisor && leadId !== null);
  const update = useUpdateLead();
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  useEffect(() => { setEditing(false); setNote(""); }, [leadId]);

  const refresh = (l?: LeadDetail) => {
    if (l) qc.setQueryData(crmKeys.lead(l.id), l);
    qc.invalidateQueries({ queryKey: ["crm"] });
  };
  const fail = (e: Error) => toast({ variant: "destructive", title: t("crm.error"), description: e.message });
  const addNote = useMutation({
    mutationFn: (body: { kind: string; text: string }) => api(`/api/crm/leads/${leadId}/notes/`, "POST", { json: body }),
    onSuccess: () => { setNote(""); refresh(); }, onError: fail,
  });
  const assignTo = useMutation({
    mutationFn: (userId: number | null) => api<LeadDetail>(`/api/crm/leads/${leadId}/assign/`, "POST", { json: { user_id: userId } }),
    onSuccess: (l) => { refresh(l); toast({ title: t("crm.drawer.assigned") }); }, onError: fail,
  });
  const remove = useMutation({
    mutationFn: () => api(`/api/crm/leads/${leadId}/`, "DELETE"),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["crm"] }); onClose(); toast({ title: t("crm.drawer.deleted") }); }, onError: fail,
  });

  const canEdit = !!lead && (me.supervisor || !lead.assigned_to || lead.assigned_to.id === me.id);
  const setStatus = (status: Status) => {
    if (!lead || status === lead.status) return;
    if (status === "not_fit" || status === "callback") { onMove({ id: lead.id, name: lead.full_name, status }); return; }
    update.mutate({ id: lead.id, status }, { onError: fail });
  };
  const message = lead ? fillTemplate(settings.data?.whatsapp_template ?? "", lead, me.name.split(" ")[0], lead.checkout_link) : "";

  return (
    <Sheet open={leadId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-[#FBF7F5] p-0">
        <SheetTitle className="sr-only">{lead?.full_name ?? t("crm.drawer.title")}</SheetTitle>
        {!lead ? <div className="p-6 space-y-4"><Skeleton className="h-24" /><Skeleton className="h-60" /></div> : (
          <div>
            <div className="bg-[#4A1523] text-[#F7F1EE] px-6 pt-10 pb-6">
              <div className="flex items-start gap-4">
                <Avatar name={lead.full_name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-2xl leading-tight" dir="auto">{lead.full_name}</p>
                  <p className="mt-0.5 text-lg tabular-nums" dir="ltr">{lead.phone}</p>
                  <p className="text-sm text-[#F3E4DE]/75">{t("crm.drawer.since", { date: f.dateTime(lead.created_at) })} · <span className="font-mono" dir="ltr">{lead.code}</span></p>
                </div>
                {lead.paid && <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A46A] px-2.5 py-1 text-xs font-semibold text-[#141012]"><BadgeCheck className="h-3.5 w-3.5" />{t("crm.paid")}</span>}
              </div>
              {canEdit && (
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <a href={`tel:${lead.phone}`} onClick={() => addNote.mutate({ kind: "call", text: "" })}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 text-sm hover:bg-white/15"><Phone className="h-5 w-5" />{t("crm.drawer.call")}</a>
                  <a href={waLink(lead.whatsapp)} target="_blank" rel="noopener noreferrer" onClick={() => addNote.mutate({ kind: "whatsapp", text: "" })}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 text-sm hover:bg-white/15"><MessageCircle className="h-5 w-5" />{t("crm.drawer.whatsapp")}</a>
                  <a href={waLink(lead.whatsapp, message)} target="_blank" rel="noopener noreferrer" onClick={() => addNote.mutate({ kind: "whatsapp", text: t("crm.drawer.linkSent") })}
                    className="flex flex-col items-center gap-1 rounded-2xl bg-[#C9A46A] py-3 text-sm font-semibold text-[#141012] hover:bg-[#d8b57c]"><Link2 className="h-5 w-5" />{t("crm.drawer.sendLink")}</a>
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {!canEdit && <p className="rounded-2xl bg-[#F6EBD6] p-3 text-sm text-[#7A5517]">{t("crm.drawer.readOnly")}</p>}

              <section>
                <h3 className="font-display text-lg mb-2">{t("crm.drawer.status")}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" role="radiogroup" aria-label={t("crm.drawer.status")}>
                  {STATUSES.map((s) => (
                    <button key={s} type="button" role="radio" aria-checked={lead.status === s} disabled={!canEdit || update.isPending}
                      onClick={() => setStatus(s)}
                      className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-start ring-1 transition-colors disabled:opacity-60",
                        lead.status === s ? "bg-[#5A1A2B] text-[#F7F1EE] ring-[#5A1A2B]" : "bg-card ring-[#EADDD7] hover:bg-[#F7F1EE]")}>
                      <span className={cn("h-2 w-2 rounded-full shrink-0", STATUS_TONE[s].dot)} aria-hidden="true" />{t(`crm.status.${s}`)}
                    </button>
                  ))}
                </div>
                {lead.status === "callback" && lead.next_call_at && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#5B2F66]"><CalendarClock className="h-4 w-4" />{t("crm.drawer.callbackAt", { date: f.dateTime(lead.next_call_at) })}</p>
                )}
                {lead.status === "not_fit" && lead.not_fit_reason && <p className="mt-2 text-sm text-muted-foreground">{t("crm.drawer.reason")}: <span dir="auto">{lead.not_fit_reason}</span></p>}
              </section>

              <section className="rounded-2xl bg-card p-4 ring-1 ring-[#EADDD7]">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-lg">{t("crm.drawer.details")}</h3>
                  {canEdit && !editing && <Button variant="ghost" size="sm" className="rounded-full gap-1.5" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" />{t("crm.drawer.edit")}</Button>}
                </div>
                {editing ? <EditDetails lead={lead} onDone={() => setEditing(false)} /> : (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    {([
                      ["wilaya", lead.wilaya], ["level", lead.level && t(`crm.level.${lead.level}`)], ["goal", lead.goal && t(`crm.goal.${lead.goal}`)],
                      ["bestTime", lead.best_time && t(`crm.time.${lead.best_time}`)], ["offer", lead.offer && t(`offers.name.${lead.offer}`)], ["email", lead.email], ["source", [lead.utm_source || t(`crm.source.${lead.source}`), lead.utm_campaign].filter(Boolean).join(" · ")],
                    ] as const).map(([k, v]) => (
                      <div key={k}><dt className="text-muted-foreground">{t(`crm.fields.${k}`)}</dt><dd className="mt-0.5 break-words" dir="auto">{v || "—"}</dd></div>
                    ))}
                    {lead.message && <div className="col-span-2"><dt className="text-muted-foreground">{t("crm.fields.message")}</dt><dd className="mt-0.5 whitespace-pre-wrap" dir="auto">{lead.message}</dd></div>}
                  </dl>
                )}
              </section>

              <section className="rounded-2xl bg-card p-4 ring-1 ring-[#EADDD7] space-y-3">
                <h3 className="font-display text-lg flex items-center gap-2"><UserRound className="h-4 w-4 text-primary" />{t("crm.drawer.owner")}</h3>
                {me.supervisor ? (
                  <select aria-label={t("crm.drawer.owner")} value={lead.assigned_to?.id ?? ""} disabled={assignTo.isPending}
                    onChange={(e) => assignTo.mutate(e.target.value ? Number(e.target.value) : null)} className={field}>
                    <option value="">{t("crm.pool")}</option>
                    {(team.data ?? []).filter((m) => m.is_active || m.id === lead.assigned_to?.id).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                ) : lead.assigned_to ? <p className="text-sm">{lead.assigned_to.name}</p> : (
                  <Button variant="outline" className="rounded-full" onClick={() => assignTo.mutate(me.id)}>{t("crm.drawer.take")}</Button>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">{t("crm.drawer.checkout")}</span>
                  <button type="button" className="inline-flex min-w-0 items-center gap-1 text-primary hover:underline" onClick={() => { navigator.clipboard?.writeText(lead.checkout_link); toast({ title: t("crm.drawer.copied") }); }}>
                    <span className="truncate font-mono text-xs" dir="ltr">{lead.checkout_link.replace(/^https?:\/\//, "")}</span><Copy className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </section>

              <section>
                <h3 className="font-display text-lg mb-2 flex items-center gap-2"><History className="h-4 w-4 text-primary" />{t("crm.drawer.history")}</h3>
                {canEdit && (
                  <form className="mb-4 rounded-2xl bg-card p-2 ring-1 ring-[#EADDD7] focus-within:ring-[#C9A46A]"
                    onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate({ kind: "note", text: note.trim() }); }}>
                    <label htmlFor="lead-note" className="sr-only">{t("crm.drawer.note")}</label>
                    <textarea id="lead-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder={t("crm.drawer.notePlaceholder")}
                      className="w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none" dir="auto" />
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" className="rounded-full gap-1.5" onClick={() => addNote.mutate({ kind: "call", text: note.trim() })}>
                        <PhoneCall className="h-3.5 w-3.5" />{t("crm.drawer.logCall")}
                      </Button>
                      <Button type="submit" size="sm" className="rounded-full gap-1.5" disabled={!note.trim() || addNote.isPending}>
                        {addNote.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <NotebookPen className="h-3.5 w-3.5" />}{t("crm.drawer.addNote")}
                      </Button>
                    </div>
                  </form>
                )}
                <ol className="relative space-y-3 border-s-2 border-[#EFE2DD] ps-4">
                  {lead.activities.map((a) => (
                    <li key={a.id} className="relative">
                      <span className={cn("absolute -start-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[#FBF7F5]",
                        a.kind === "paid" ? "bg-[#C9A46A]" : a.kind === "status" ? "bg-[#5A1A2B]" : "bg-[#D9BFB6]")} aria-hidden="true" />
                      <p className="text-sm"><span className="font-medium">{activityLine(a, t)}</span></p>
                      {a.text && !["assign", "paid"].includes(a.kind) && <p className="text-sm whitespace-pre-wrap text-foreground/90" dir="auto">{a.text}</p>}
                      <p className="text-xs text-muted-foreground">{a.actor || t("crm.activity.system")} · {f.dateTime(a.created_at)}</p>
                    </li>
                  ))}
                </ol>
              </section>

              {me.admin && (
                <Button variant="ghost" size="sm" className="rounded-full text-destructive hover:text-destructive gap-1.5 -ms-2"
                  onClick={() => window.confirm(t("crm.drawer.confirmDelete", { name: lead.full_name })) && remove.mutate()}>
                  <Trash2 className="h-4 w-4" />{t("crm.drawer.delete")}
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

export default LeadDrawer;
