// The student's private conversation with Raouia (the academy).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api } from "@/admin/api";
import mark from "@/assets/brand/raouia-mark.png";

interface Msg { id: number; body: string; from_academy: boolean; author: string; sent_at: string }
interface Thread { id: number | null; academy_name: string; messages: Msg[] }

export const useInboxUnread = () =>
  useQuery({ queryKey: ["inbox", "unread"], queryFn: () => api<{ unread: number }>("/api/inbox/unread/"), refetchInterval: 30_000 });

const StudentInbox = () => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const locale = i18n.language === "ar" ? "ar-DZ" : "fr-DZ";
  const { data, isLoading } = useQuery({ queryKey: ["inbox", "thread"], queryFn: () => api<Thread>("/api/inbox/"), refetchInterval: 10_000 });

  useEffect(() => { qc.invalidateQueries({ queryKey: ["inbox", "unread"] }); }, [data?.messages.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [data?.messages.length]);

  const send = useMutation({
    mutationFn: (body: string) => api<Msg>("/api/inbox/", "POST", { json: { body } }),
    onSuccess: (msg) => { setDraft(""); qc.setQueryData<Thread>(["inbox", "thread"], (old) => old && { ...old, messages: [...old.messages, msg] }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("studentDashboard.inbox.notSent"), description: e.message }),
  });
  const submit = () => { const body = draft.trim(); if (body && !send.isPending) send.mutate(body); };
  const name = data?.academy_name ?? "Raouia";

  return (
    <div dir={i18n.dir()} className="mt-6 flex h-[calc(100svh-17rem)] min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <img src={mark} alt="" className="h-11 w-11 rounded-full bg-[#F7F1EE] object-contain p-1.5" />
        <div>
          <p className="font-display text-lg leading-tight">{name}</p>
          <p className="text-xs text-muted-foreground">{t("studentDashboard.inbox.subtitle")}</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto bg-[#FBF7F5] px-4 sm:px-6 py-5" aria-live="polite">
        {isLoading && <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {data && data.messages.length === 0 && (
          <div className="grid h-full place-items-center text-center px-6">
            <div>
              <p className="font-display text-xl">{t("studentDashboard.inbox.emptyTitle", { name: name.split(" ")[0] })}</p>
              <p className="mt-2 text-sm text-muted-foreground max-w-[40ch] mx-auto">{t("studentDashboard.inbox.emptyText")}</p>
            </div>
          </div>
        )}
        <ul className="space-y-2">
          {data?.messages.map((m) => (
            <li key={m.id} className={cn("flex", m.from_academy ? "justify-start" : "justify-end")}>
              <div className={cn("max-w-[80%] rounded-[1.25rem] px-4 py-2.5",
                m.from_academy ? "bg-white ring-1 ring-[#EADDD7] rounded-es-md" : "bg-[#5A1A2B] text-[#F7F1EE] rounded-ee-md")}>
                <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">{m.body}</p>
                <p className={cn("mt-1 text-[0.7rem]", m.from_academy ? "text-muted-foreground" : "text-[#F7F1EE]/70")}>
                  {new Date(m.sent_at).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div ref={end} />
      </div>
      <form className="border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="flex items-end gap-2 rounded-[1.5rem] bg-muted/60 p-2 focus-within:ring-2 focus-within:ring-ring">
          <label htmlFor="student-msg" className="sr-only">{t("studentDashboard.inbox.label", { name })}</label>
          <textarea id="student-msg" rows={1} value={draft} maxLength={4000} dir={draft ? "auto" : i18n.dir()}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={t("studentDashboard.inbox.placeholder", { name: name.split(" ")[0] })}
            className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent px-3 py-2 outline-none" />
          <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={!draft.trim() || send.isPending} aria-label={t("studentDashboard.inbox.send")}>
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default StudentInbox;
