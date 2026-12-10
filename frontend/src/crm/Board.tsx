// The pipeline: one column per status, cards dragged between columns
// (mouse, touch and keyboard), or moved from the lead card's menu.
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { BadgeCheck, Clock, Inbox, MapPin } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Avatar, useFormat } from "@/admin/ui";
import { useUpdateLead } from "./hooks";
import { STATUSES, STATUS_TONE, type Lead, type Status } from "./types";

interface Props {
  leads: Lead[];
  queryKey: readonly unknown[];
  showOwner: boolean;
  onOpen: (lead: Lead) => void;
  /** Moves that need more input (not fit → reason, call back → date) go through the page. */
  onNeedsInput: (lead: Lead, status: Status) => void;
}

export const LeadCard = ({ lead, showOwner, dragging, onOpen }: { lead: Lead; showOwner: boolean; dragging?: boolean; onOpen?: () => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const due = lead.status === "callback" && lead.next_call_at && new Date(lead.next_call_at).getTime() < Date.now() + 3600e3;
  return (
    <div
      role="button" tabIndex={-1} onClick={onOpen}
      className={cn("rounded-2xl bg-card p-3.5 ring-1 ring-[#EADDD7] text-start transition-shadow select-none",
        dragging ? "shadow-[0_18px_40px_-18px_rgba(74,21,35,0.55)] ring-[#C9A46A] rotate-[1.5deg]" : "hover:ring-[#D9BFB6] hover:shadow-sm")}
    >
      <div className="flex items-start gap-2">
        <p className="flex-1 min-w-0 font-medium leading-snug truncate" dir="auto">{lead.full_name}</p>
        {lead.paid && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#C9A46A] px-2 py-0.5 text-[0.7rem] font-semibold text-[#141012]">
            <BadgeCheck className="h-3 w-3" aria-hidden="true" />{t("crm.paid")}
          </span>
        )}
      </div>
      <p className="mt-0.5 text-sm text-muted-foreground tabular-nums" dir="ltr">{lead.phone}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {lead.wilaya && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{lead.wilaya}</span>}
        {lead.level && <span>{t(`crm.level.${lead.level}`)}</span>}
        {lead.offer && <span className="font-semibold text-[#5A1A2B]">{t(`offers.name.${lead.offer}`)}</span>}
        <span>{f.relative(lead.created_at)}</span>
      </div>
      {lead.status === "callback" && lead.next_call_at && (
        <p className={cn("mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs", due ? "bg-[#5A1A2B] text-[#F7F1EE]" : "bg-[#EFE4F2] text-[#5B2F66]")}>
          <Clock className="h-3 w-3" aria-hidden="true" />{f.dateTime(lead.next_call_at)}
        </p>
      )}
      {lead.status === "not_fit" && lead.not_fit_reason && <p className="mt-2 text-xs text-muted-foreground line-clamp-2" dir="auto">{lead.not_fit_reason}</p>}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[0.7rem] text-muted-foreground truncate">{lead.utm_source || t(`crm.source.${lead.source}`)}</span>
        {showOwner ? (
          lead.assigned_to
            ? <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Avatar name={lead.assigned_to.name} size="sm" /><span className="max-w-[6rem] truncate">{lead.assigned_to.name.split(" ")[0]}</span></span>
            : <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EBD6] px-2 py-0.5 text-[0.7rem] text-[#7A5517]"><Inbox className="h-3 w-3" aria-hidden="true" />{t("crm.pool")}</span>
        ) : !lead.assigned_to && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#F6EBD6] px-2 py-0.5 text-[0.7rem] text-[#7A5517]"><Inbox className="h-3 w-3" aria-hidden="true" />{t("crm.pool")}</span>
        )}
      </div>
    </div>
  );
};

const DraggableCard = ({ lead, showOwner, onOpen }: { lead: Lead; showOwner: boolean; onOpen: () => void }) => {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id, data: { lead } });
  return (
    <li ref={setNodeRef} {...attributes} {...listeners}
      aria-label={t("crm.board.cardLabel", { name: lead.full_name, status: t(`crm.status.${lead.status}`) })}
      onKeyDown={(e) => { if (e.key === "Enter") onOpen(); listeners?.onKeyDown?.(e); }}
      className={cn("touch-manipulation rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A46A]", isDragging && "opacity-30")}>
      <LeadCard lead={lead} showOwner={showOwner} onOpen={onOpen} />
    </li>
  );
};

const Column = ({ status, leads, showOwner, onOpen }: { status: Status; leads: Lead[]; showOwner: boolean; onOpen: (l: Lead) => void }) => {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section aria-label={t(`crm.status.${status}`)}
      className={cn("flex w-[17.5rem] shrink-0 snap-start flex-col rounded-[1.4rem] bg-[#F2E8E4]/70 p-2 transition-colors", isOver && "bg-[#EADBD5] ring-2 ring-[#C9A46A]")}>
      <header className="flex items-center gap-2 px-2 pt-1.5 pb-2.5">
        <span className={cn("h-2.5 w-2.5 rounded-full", STATUS_TONE[status].dot)} aria-hidden="true" />
        <h3 className="font-display text-[1.05rem]">{t(`crm.status.${status}`)}</h3>
        <span className="ms-auto rounded-full bg-card px-2 text-sm tabular-nums text-muted-foreground">{leads.length}</span>
      </header>
      <ul ref={setNodeRef} className="flex-1 space-y-2 overflow-y-auto min-h-[6rem] max-h-[calc(100svh-19rem)] p-0.5">
        {leads.map((l) => <DraggableCard key={l.id} lead={l} showOwner={showOwner} onOpen={() => onOpen(l)} />)}
        {leads.length === 0 && <li className="rounded-2xl border border-dashed border-[#DCC7BF] px-3 py-6 text-center text-xs text-muted-foreground">{t("crm.board.dropHere")}</li>}
      </ul>
    </section>
  );
};

const Board = ({ leads, queryKey, showOwner, onOpen, onNeedsInput }: Props) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const update = useUpdateLead();
  const [active, setActive] = useState<Lead | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const columns = useMemo(() => {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, [] as Lead[]])) as Record<Status, Lead[]>;
    for (const l of leads) byStatus[l.status]?.push(l);
    return byStatus;
  }, [leads]);

  const onDragStart = (e: DragStartEvent) => setActive((e.active.data.current as { lead: Lead }).lead);
  const onDragEnd = (e: DragEndEvent) => {
    setActive(null);
    const lead = (e.active.data.current as { lead: Lead } | undefined)?.lead;
    const to = e.over?.id as Status | undefined;
    if (!lead || !to || to === lead.status) return;
    if (to === "not_fit" || to === "callback") { onNeedsInput(lead, to); return; }
    // Optimistic move; the server answer (or an error) settles it.
    qc.setQueryData<Lead[]>(queryKey, (old) => old?.map((l) => (l.id === lead.id ? { ...l, status: to } : l)));
    update.mutate({ id: lead.id, status: to }, {
      onSuccess: () => toast({ title: t("crm.board.moved", { name: lead.full_name, status: t(`crm.status.${to}`) }) }),
      onError: (err: Error) => {
        qc.invalidateQueries({ queryKey });
        toast({ variant: "destructive", title: t("crm.error"), description: err.message });
      },
    });
  };

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActive(null)}
      accessibility={{
        screenReaderInstructions: { draggable: t("crm.board.a11yHelp") },
        announcements: {
          onDragStart: ({ active: a }) => t("crm.board.a11yPicked", { name: (a.data.current as { lead: Lead }).lead.full_name }),
          onDragOver: ({ over }) => (over ? t("crm.board.a11yOver", { status: t(`crm.status.${over.id}`) }) : ""),
          onDragEnd: ({ over }) => (over ? t("crm.board.a11yDropped", { status: t(`crm.status.${over.id}`) }) : t("crm.board.a11yCancel")),
          onDragCancel: () => t("crm.board.a11yCancel"),
        },
      }}>
      <div className="-mx-4 sm:mx-0 overflow-x-auto pb-3 snap-x snap-mandatory sm:snap-none">
        <div className="flex gap-3 px-4 sm:px-0 w-max">
          {STATUSES.map((s) => <Column key={s} status={s} leads={columns[s]} showOwner={showOwner} onOpen={onOpen} />)}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active ? <div className="w-[16.5rem]"><LeadCard lead={active} showOwner={showOwner} dragging /></div> : null}
      </DragOverlay>
    </DndContext>
  );
};

export default Board;
