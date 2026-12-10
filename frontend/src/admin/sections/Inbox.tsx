import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Inbox as InboxIcon, Loader2, Mail, PenSquare, Phone, Search, Send } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api, useApi } from "../api";
import { Avatar, Empty, SectionHeader, Skeleton, useFormat } from "../ui";

interface Member { id: number; name: string; email: string; phone: string; role: string; date_joined: string; coaching_until?: string | null }
interface Thread { id: number; member: Member; unread: number; last_message: { body: string; from_academy: boolean; sent_at: string | null } | null; updated_at: string }
interface Msg { id: number; body: string; from_academy: boolean; author: string; sent_at: string; is_read: boolean }
interface ThreadDetail { id: number; member: Member; messages: Msg[] }
interface UserRow { id: number; username: string; full_name: string; email: string; role: string }

const MAX = 4000;

const NewMessageDialog = ({ open, onOpenChange, onStarted }: { open: boolean; onOpenChange: (o: boolean) => void; onStarted: (id: number) => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const users = useApi<UserRow[]>(["admin", "users"], "/api/users/", { enabled: open });
  const start = useMutation({
    mutationFn: (userId: number) => api<Thread>("/api/admin/inbox/start/", "POST", { json: { user_id: userId } }),
    onSuccess: (thread) => { onStarted(thread.id); onOpenChange(false); setQ(""); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message }),
  });
  const list = (users.data ?? []).filter((u) => u.role !== "admin").filter((u) => {
    const needle = q.trim().toLowerCase();
    return !needle || [u.full_name, u.username, u.email].some((v) => (v || "").toLowerCase().includes(needle));
  }).slice(0, 40);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("admin.inbox.newTitle")}</DialogTitle></DialogHeader>
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.inbox.searchPeople")} className="ps-9 rounded-full" />
        </div>
        <ul className="max-h-[22rem] overflow-y-auto -mx-2">
          {users.isLoading && <li className="p-6 text-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></li>}
          {list.map((u) => {
            const name = u.full_name || u.username;
            return (
              <li key={u.id}>
                <button type="button" disabled={start.isPending} onClick={() => start.mutate(u.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-[#F7F1EE] disabled:opacity-60">
                  <Avatar name={name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block truncate text-xs text-muted-foreground" dir="ltr">{u.email}</span>
                  </span>
                  {u.role === "manager" && <span className="text-xs text-muted-foreground">{t("admin.roles.manager")}</span>}
                </button>
              </li>
            );
          })}
          {!users.isLoading && list.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">{t("admin.inbox.nobody")}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
};

const Conversation = ({ threadId, onBack }: { threadId: number; onBack: () => void }) => {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { data, isLoading } = useApi<ThreadDetail>(["admin", "inbox", threadId], `/api/admin/inbox/${threadId}/`, { refetchInterval: 10_000 });

  const send = useMutation({
    mutationFn: (body: string) => api<Msg>(`/api/admin/inbox/${threadId}/send/`, "POST", { json: { body } }),
    onSuccess: (msg) => {
      setDraft("");
      qc.setQueryData<ThreadDetail>(["admin", "inbox", threadId], (old) => old && { ...old, messages: [...old.messages, msg] });
      qc.invalidateQueries({ queryKey: ["admin", "inbox", "list"] });
    },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.inbox.notSent"), description: e.message }),
  });

  // Opening a thread marks it read: refresh the list and the sidebar badge.
  useEffect(() => {
    if (data) {
      qc.invalidateQueries({ queryKey: ["admin", "inbox", "list"] });
      qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    }
  }, [data?.id, data?.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [data?.messages.length]);

  if (isLoading || !data) return <div className="p-6 space-y-3"><Skeleton className="h-14 w-2/3" /><Skeleton className="h-14 w-1/2 ms-auto" /></div>;
  const m = data.member;

  // Group messages by day.
  const days: { day: string; items: Msg[] }[] = [];
  for (const msg of data.messages) {
    const day = msg.sent_at.slice(0, 10);
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    days.at(-1)!.items.push(msg);
  }
  const submit = () => { const body = draft.trim(); if (body && !send.isPending) send.mutate(body); };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-[#F0E4DF] px-4 sm:px-6 py-3.5">
        <button type="button" onClick={onBack} className="lg:hidden grid h-9 w-9 place-items-center rounded-full hover:bg-[#F7F1EE]" aria-label={t("admin.inbox.back")}>
          <ArrowRight className="h-5 w-5 ltr:rotate-180" />
        </button>
        <Avatar name={m.name} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight truncate">{m.name}</p>
          <p className="text-xs text-muted-foreground truncate">
            {m.coaching_until
              ? <span className="font-semibold text-[#7A5517]">{t("admin.coachingUntil", { date: f.date(m.coaching_until) })}</span>
              : t("admin.inbox.memberSince", { date: f.date(m.date_joined) })}
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-1">
          {m.email && <a href={`mailto:${m.email}`} className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#F7F1EE] text-muted-foreground" title={m.email}><Mail className="h-4 w-4" /><span className="sr-only">{m.email}</span></a>}
          {m.phone && <a href={`tel:${m.phone}`} className="grid h-9 w-9 place-items-center rounded-full hover:bg-[#F7F1EE] text-muted-foreground" title={m.phone}><Phone className="h-4 w-4" /><span className="sr-only">{m.phone}</span></a>}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-[linear-gradient(#FBF7F5,#FBF7F5)]" aria-live="polite">
        {data.messages.length === 0 && <Empty title={t("admin.inbox.firstTitle", { name: m.name.split(" ")[0] })} text={t("admin.inbox.firstText")} />}
        {days.map(({ day, items }) => (
          <div key={day}>
            <p className="my-4 text-center text-xs text-muted-foreground">{f.date(day)}</p>
            <ul className="space-y-2">
              {items.map((msg) => (
                <li key={msg.id} className={cn("flex", msg.from_academy ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[78%] rounded-[1.25rem] px-4 py-2.5 shadow-[0_1px_0_rgba(20,16,18,0.04)]",
                    msg.from_academy ? "bg-[#5A1A2B] text-[#F7F1EE] rounded-ee-md" : "bg-white ring-1 ring-[#EADDD7] rounded-es-md")}>
                    <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">{msg.body}</p>
                    <p className={cn("mt-1 text-[0.7rem]", msg.from_academy ? "text-[#F7F1EE]/70" : "text-muted-foreground")}>
                      {f.time(msg.sent_at)}{msg.from_academy && msg.is_read ? ` · ${t("admin.inbox.seen")}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div ref={end} />
      </div>

      <form className="border-t border-[#F0E4DF] p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="flex items-end gap-2 rounded-[1.5rem] bg-[#F7F1EE] p-2 ring-1 ring-transparent focus-within:ring-[#C9A46A]">
          <label htmlFor="reply" className="sr-only">{t("admin.inbox.replyLabel", { name: m.name })}</label>
          <textarea
            id="reply" rows={1} value={draft} maxLength={MAX}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={t("admin.inbox.replyPlaceholder", { name: m.name.split(" ")[0] })}
            className="flex-1 resize-none bg-transparent px-3 py-2 outline-none max-h-40 min-h-[2.5rem] [field-sizing:content]"
            dir={draft ? "auto" : i18n.dir()}
          />
          <Button type="submit" size="icon" disabled={!draft.trim() || send.isPending} className="h-10 w-10 shrink-0 rounded-full" aria-label={t("admin.inbox.send")}>
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}
          </Button>
        </div>
        <p className="mt-1.5 px-3 text-xs text-muted-foreground">{t("admin.inbox.enterHint")}</p>
      </form>
    </div>
  );
};

const InboxSection = ({ openUserId, onConsumedOpen }: { openUserId?: number | null; onConsumedOpen?: () => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const [q, setQ] = useState("");
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [composer, setComposer] = useState(false);
  const qs = new URLSearchParams();
  if (q.trim()) qs.set("q", q.trim());
  if (onlyUnread) qs.set("unread", "1");
  const { data, isLoading } = useApi<{ threads: Thread[]; unread: number }>(
    ["admin", "inbox", "list", q.trim(), onlyUnread], `/api/admin/inbox/?${qs}`, { refetchInterval: 15_000 });

  // Opened from a student's card ("Send a message").
  useEffect(() => {
    if (!openUserId) return;
    api<Thread>("/api/admin/inbox/start/", "POST", { json: { user_id: openUserId } })
      .then((th) => setSelected(th.id)).finally(() => onConsumedOpen?.());
  }, [openUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  const threads = useMemo(() => data?.threads ?? [], [data]);

  return (
    <div>
      <SectionHeader title={t("admin.inbox.title")} help={t("admin.inbox.help")}
        actions={<Button onClick={() => setComposer(true)} className="rounded-full gap-2"><PenSquare className="h-4 w-4" />{t("admin.inbox.new")}</Button>} />

      <div className="grid lg:grid-cols-[22rem_1fr] rounded-[1.25rem] bg-card ring-1 ring-[#E7D9D3] overflow-hidden h-[calc(100svh-15rem)] min-h-[30rem]">
        <div className={cn("flex flex-col border-e border-[#F0E4DF] min-h-0", selected !== null && "hidden lg:flex")}>
          <div className="p-3 space-y-2 border-b border-[#F0E4DF]">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.inbox.search")} className="ps-9 rounded-full bg-[#F7F1EE] border-0" aria-label={t("admin.inbox.search")} />
            </div>
            <div className="flex gap-1 text-sm" role="group">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" onClick={() => setOnlyUnread(v)} aria-pressed={onlyUnread === v}
                  className={cn("rounded-full px-3 py-1", onlyUnread === v ? "bg-[#5A1A2B] text-[#F7F1EE]" : "text-muted-foreground hover:bg-[#F7F1EE]")}>
                  {v ? t("admin.inbox.unreadOnly", { count: data?.unread ?? 0 }) : t("admin.inbox.all")}
                </button>
              ))}
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {isLoading && Array.from({ length: 4 }).map((_, i) => <li key={i} className="p-3"><Skeleton className="h-14" /></li>)}
            {!isLoading && threads.length === 0 && (
              <li><Empty icon={<InboxIcon className="h-6 w-6" />} title={t("admin.inbox.emptyTitle")} text={t("admin.inbox.emptyText")} /></li>
            )}
            {threads.map((th) => (
              <li key={th.id}>
                <button type="button" onClick={() => setSelected(th.id)} aria-current={selected === th.id ? "true" : undefined}
                  className={cn("flex w-full items-start gap-3 px-4 py-3.5 text-start border-b border-[#F6EDE9] transition-colors",
                    selected === th.id ? "bg-[#F7F1EE]" : "hover:bg-[#FBF7F5]")}>
                  <Avatar name={th.member.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate", th.unread ? "font-semibold" : "font-medium")}>
                        {th.member.name}
                        {th.member.coaching_until && <span className="ms-1.5 rounded-full bg-[#F6EBD6] px-1.5 py-0.5 text-[0.65rem] font-semibold text-[#7A5517]">{t("admin.coachingBadge")}</span>}
                      </span>
                      {th.last_message?.sent_at && <span className="text-[0.7rem] text-muted-foreground whitespace-nowrap">{f.relative(th.last_message.sent_at)}</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate text-sm", th.unread ? "text-foreground" : "text-muted-foreground")} dir="auto">
                        {th.last_message ? `${th.last_message.from_academy ? t("admin.inbox.you") : ""}${th.last_message.body}` : t("admin.inbox.noMessages")}
                      </span>
                      {th.unread > 0 && <span className="ms-auto min-w-[1.3rem] rounded-full bg-[#C9A46A] px-1.5 text-center text-xs font-semibold leading-[1.3rem] text-[#141012]">{th.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={cn("min-h-0", selected === null && "hidden lg:block")}>
          {selected === null
            ? <div className="h-full grid place-items-center"><Empty icon={<InboxIcon className="h-6 w-6" />} title={t("admin.inbox.pickTitle")} text={t("admin.inbox.pickText")} /></div>
            : <Conversation key={selected} threadId={selected} onBack={() => setSelected(null)} />}
        </div>
      </div>

      <NewMessageDialog open={composer} onOpenChange={setComposer} onStarted={setSelected} />
    </div>
  );
};

export default InboxSection;
