import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, MessagesSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api, useApi } from "../api";
import { Avatar, Empty, Panel, SectionHeader, Skeleton, useFormat } from "../ui";

interface Reply { id: number; user_name: string; user_role: string; content: string; created_at: string; is_read: boolean }
interface Question extends Reply { course: number; course_title: string; replies: Reply[] }

const Questions = () => {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [filter, setFilter] = useState<"open" | "all">("open");
  const { data, isLoading } = useApi<Question[]>(["admin", "questions"], "/api/comments/", { refetchInterval: 30_000 });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin", "questions"] }); qc.invalidateQueries({ queryKey: ["admin", "dashboard"] }); };
  const fail = (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message });

  // Marking a question read also marks the student's follow-ups under it.
  const readAll = (q: Question) => Promise.all(
    [q, ...q.replies].filter((c) => !c.is_read && c.user_role !== "admin").map((c) => api(`/api/comments/${c.id}/mark_read/`, "POST")));
  const reply = useMutation({
    mutationFn: (q: Question) => api("/api/comments/", "POST", { json: { course: q.course, parent: q.id, content: drafts[q.id].trim() } })
      .then(() => readAll(q)),
    onSuccess: (_d, q) => { setDrafts((d) => ({ ...d, [q.id]: "" })); refresh(); }, onError: fail,
  });
  const markRead = useMutation({ mutationFn: readAll, onSuccess: refresh, onError: fail });
  const markAll = useMutation({ mutationFn: () => api("/api/comments/mark_all_read/", "POST"), onSuccess: refresh, onError: fail });

  const waiting = (q: Question) => !q.is_read || q.replies.some((r) => !r.is_read && r.user_role !== "admin");
  const list = (data ?? []).filter((q) => filter === "all" || waiting(q));
  const openCount = (data ?? []).filter(waiting).length;

  return (
    <div>
      <SectionHeader title={t("admin.questions.title")} help={t("admin.questions.help")}
        actions={openCount > 0 && <Button variant="outline" className="rounded-full gap-2" onClick={() => markAll.mutate()}><CheckCheck className="h-4 w-4" />{t("admin.questions.markAll")}</Button>} />
      <div className="mb-4 flex gap-1 text-sm" role="group">
        {(["open", "all"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setFilter(v)} aria-pressed={filter === v}
            className={cn("rounded-full px-3 py-1.5", filter === v ? "bg-[#5A1A2B] text-[#F7F1EE]" : "text-muted-foreground hover:bg-card")}>
            {t(`admin.questions.filter.${v}`, { count: openCount })}
          </button>
        ))}
      </div>
      {isLoading ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <Panel><Empty icon={<MessagesSquare className="h-6 w-6" />} title={filter === "open" ? t("admin.questions.clearTitle") : t("admin.questions.emptyTitle")} text={t("admin.questions.emptyText")} /></Panel>
      ) : (
        <ul className="space-y-4">
          {list.map((q) => (
            <li key={q.id}>
              <Panel className={cn(waiting(q) && "ring-[#C9A46A]")}>
                <div className="pt-5 flex items-start gap-3">
                  <Avatar name={q.user_name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <p className="font-medium">{q.user_name}</p>
                      <p className="text-xs text-muted-foreground">{f.relative(q.created_at)} · {q.course_title}</p>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed" dir="auto">{q.content}</p>
                    {q.replies.length > 0 && (
                      <ul className="mt-3 space-y-2 border-s-2 border-[#EFE2DD] ps-4">
                        {q.replies.map((r) => (
                          <li key={r.id}>
                            <p className="text-sm"><span className={cn("font-medium", r.user_role === "admin" && "text-primary")}>{r.user_role === "admin" ? t("admin.questions.you") : r.user_name}</span>
                              <span className="text-xs text-muted-foreground"> · {f.relative(r.created_at)}</span></p>
                            <p className="text-sm whitespace-pre-wrap" dir="auto">{r.content}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if ((drafts[q.id] || "").trim()) reply.mutate(q); }}>
                      <label htmlFor={`r-${q.id}`} className="sr-only">{t("admin.questions.reply")}</label>
                      <textarea id={`r-${q.id}`} rows={1} value={drafts[q.id] ?? ""} onChange={(e) => setDrafts({ ...drafts, [q.id]: e.target.value })}
                        placeholder={t("admin.questions.replyPlaceholder")} maxLength={5000} dir={drafts[q.id] ? "auto" : i18n.dir()}
                        className="flex-1 resize-none rounded-2xl bg-[#F7F1EE] px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
                      <Button type="submit" size="icon" className="rounded-full shrink-0" disabled={!(drafts[q.id] || "").trim() || reply.isPending} aria-label={t("admin.questions.reply")}>
                        <Send className="h-4 w-4 rtl:-scale-x-100" />
                      </Button>
                      {waiting(q) && (
                        <Button type="button" variant="ghost" className="rounded-full shrink-0 text-sm" onClick={() => markRead.mutate(q)}>{t("admin.questions.markRead")}</Button>
                      )}
                    </form>
                  </div>
                </div>
              </Panel>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Questions;
