import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpenCheck, LogOut, Mail, MessageCircle, Phone, Search, ShieldCheck, Trash2, Users } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { api, useApi } from "../api";
import { Avatar, Empty, Panel, SectionHeader, Skeleton, StatusPill, useFormat } from "../ui";

interface UserRow { id: number; username: string; email: string; full_name: string; phone: string; role: string; date_joined: string }
interface Detail {
  user: UserRow;
  enrollments: { course_id: number; course_title: string; is_approved: boolean; offer?: string; coaching_until?: string | null; enrolled_at: string; total_videos: number; completed_videos: number; progress_percent: number }[];
  payments: { id: number; item_id: number; amount: string; status: string; created_at: string }[];
}
interface CourseLite { id: number; title: string }

const StudentDrawer = ({ userId, onClose, onMessage }: { userId: number | null; onClose: () => void; onMessage: (id: number) => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [grantId, setGrantId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const detail = useApi<Detail>(["admin", "user", userId], `/api/users/${userId}/detail/`, { enabled: userId !== null });
  const courses = useApi<CourseLite[]>(["admin", "courses"], "/api/courses/", { enabled: userId !== null });

  const done = (msg: string) => {
    toast({ title: msg });
    qc.invalidateQueries({ queryKey: ["admin", "user", userId] });
    qc.invalidateQueries({ queryKey: ["admin", "users"] });
  };
  const fail = (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message });

  const grant = useMutation({
    mutationFn: () => api("/api/enrollments/grant/", "POST", { json: { student_id: userId, course_id: Number(grantId) } }),
    onSuccess: () => { setGrantId(""); done(t("admin.students.granted")); }, onError: fail,
  });
  const role = useMutation({
    mutationFn: (r: string) => api(`/api/users/${userId}/role/`, "PATCH", { json: { role: r } }),
    onSuccess: () => done(t("admin.students.roleChanged")), onError: fail,
  });
  const logoutAll = useMutation({
    mutationFn: () => api<{ sessions_ended: number }>(`/api/users/${userId}/logout-all/`, "POST"),
    onSuccess: (r) => done(t("admin.students.signedOut", { count: r.sessions_ended })), onError: fail,
  });
  const remove = useMutation({
    mutationFn: () => api(`/api/users/${userId}/delete/`, "DELETE"),
    onSuccess: () => { setConfirmDelete(false); done(t("admin.students.deleted")); onClose(); }, onError: fail,
  });

  const d = detail.data;
  const name = d ? d.user.full_name || d.user.username : "";
  const owned = new Set(d?.enrollments.filter((e) => e.is_approved).map((e) => e.course_id));
  const grantable = (courses.data ?? []).filter((c) => !owned.has(c.id));
  const titles = Object.fromEntries((courses.data ?? []).map((c) => [c.id, c.title]));

  return (
    <Sheet open={userId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto bg-[#FBF7F5] p-0">
        <SheetTitle className="sr-only">{name || t("admin.students.title")}</SheetTitle>
        {!d ? (
          <div className="p-6 space-y-4"><Skeleton className="h-20" /><Skeleton className="h-40" /></div>
        ) : (
          <div>
            <div className="bg-[#4A1523] text-[#F7F1EE] px-6 pt-10 pb-6">
              <div className="flex items-center gap-4">
                <Avatar name={name} size="lg" />
                <div className="min-w-0">
                  <p className="font-display text-2xl leading-tight truncate">{name}</p>
                  <p className="text-sm text-[#F3E4DE]/75">{t("admin.students.since", { date: f.date(d.user.date_joined) })} · {t(`admin.roles.${d.user.role}`)}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => onMessage(d.user.id)} className="rounded-full bg-[#C9A46A] text-[#141012] hover:bg-[#d8b57c] gap-1.5">
                  <MessageCircle className="h-4 w-4" />{t("admin.students.message")}
                </Button>
                {d.user.email && <a href={`mailto:${d.user.email}`} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15"><Mail className="h-4 w-4" />{t("admin.students.email")}</a>}
                {d.user.phone && <a href={`tel:${d.user.phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15" dir="ltr"><Phone className="h-4 w-4" />{d.user.phone}</a>}
              </div>
            </div>

            <div className="p-6 space-y-6">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-card p-3 ring-1 ring-[#EADDD7]"><dt className="text-muted-foreground">{t("admin.students.emailLabel")}</dt><dd className="mt-0.5 break-all" dir="ltr">{d.user.email || "—"}</dd></div>
                <div className="rounded-2xl bg-card p-3 ring-1 ring-[#EADDD7]"><dt className="text-muted-foreground">{t("admin.students.username")}</dt><dd className="mt-0.5" dir="ltr">{d.user.username}</dd></div>
              </dl>

              <section>
                <h3 className="font-display text-lg mb-3">{t("admin.students.courses")}</h3>
                {d.enrollments.length === 0 && <p className="text-sm text-muted-foreground">{t("admin.students.noCourses")}</p>}
                <ul className="space-y-2">
                  {d.enrollments.map((e) => (
                    <li key={e.course_id} className="rounded-2xl bg-card p-4 ring-1 ring-[#EADDD7]">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium">{e.course_title}</p>
                          {e.offer && <p className="text-sm text-primary">{t(`offers.name.${e.offer}`)}</p>}
                          {e.coaching_until && <p className="text-xs text-muted-foreground">{t("admin.coachingUntil", { date: f.date(e.coaching_until) })}</p>}
                        </div>
                        {!e.is_approved && <StatusPill status="pending" label={t("admin.status.pending")} />}
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-2 flex-1 rounded-full bg-[#F3E7E2] overflow-hidden"><div className="h-full bg-[#5A1A2B] rounded-full" style={{ width: `${e.progress_percent}%` }} /></div>
                        <span className="text-sm tabular-nums text-muted-foreground">{t("admin.students.lessonsDone", { done: e.completed_videos, total: e.total_videos })}</span>
                      </div>
                    </li>
                  ))}
                </ul>
                {grantable.length > 0 && (
                  <div className="mt-3 flex gap-2">
                    <label htmlFor="grant" className="sr-only">{t("admin.students.grant")}</label>
                    <select id="grant" value={grantId} onChange={(e) => setGrantId(e.target.value)}
                      className="flex-1 rounded-full border border-input bg-card px-4 py-2 text-sm">
                      <option value="">{t("admin.students.grantPick")}</option>
                      {grantable.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                    <Button variant="outline" className="rounded-full gap-1.5" disabled={!grantId || grant.isPending} onClick={() => grant.mutate()}>
                      <BookOpenCheck className="h-4 w-4" />{t("admin.students.grant")}
                    </Button>
                  </div>
                )}
              </section>

              <section>
                <h3 className="font-display text-lg mb-3">{t("admin.students.orders")}</h3>
                {d.payments.length === 0 ? <p className="text-sm text-muted-foreground">{t("admin.students.noOrders")}</p> : (
                  <ul className="divide-y divide-[#F0E4DF] rounded-2xl bg-card ring-1 ring-[#EADDD7]">
                    {d.payments.map((p) => (
                      <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                        <span className="flex-1 truncate">{titles[p.item_id] ?? "—"}</span>
                        <span className="tabular-nums">{f.money(p.amount)}</span>
                        <StatusPill status={p.status} label={t(`admin.status.${p.status}`)} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl bg-card p-4 ring-1 ring-[#EADDD7] space-y-3">
                <h3 className="font-display text-lg">{t("admin.students.access")}</h3>
                {d.user.role !== "admin" && (
                  <div>
                    <p className="font-medium flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" />{t("admin.students.roleTitle")}</p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t("admin.students.roleTitle")}>
                      {(["student", "manager", "confirmatrice"] as const).map((r) => (
                        <button key={r} type="button" role="radio" aria-checked={d.user.role === r} disabled={role.isPending || d.user.role === r}
                          onClick={() => role.mutate(r)}
                          className={cn("rounded-xl px-2 py-2 text-sm ring-1", d.user.role === r ? "bg-[#5A1A2B] text-[#F7F1EE] ring-[#5A1A2B]" : "ring-[#EADDD7] hover:bg-[#F7F1EE]")}>
                          {t(`admin.roles.${r}`)}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{t(`admin.students.roleHelp.${d.user.role}`, { defaultValue: "" })}</p>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">{t("admin.students.signOutHelp")}</p>
                  <Button variant="outline" size="sm" className="rounded-full shrink-0 gap-1.5" disabled={logoutAll.isPending} onClick={() => logoutAll.mutate()}>
                    <LogOut className="h-4 w-4" />{t("admin.students.signOut")}
                  </Button>
                </div>
                {d.user.role !== "admin" && (
                  <Button variant="ghost" size="sm" className="rounded-full text-destructive hover:text-destructive gap-1.5 -ms-2" onClick={() => setConfirmDelete(true)}>
                    <Trash2 className="h-4 w-4" />{t("admin.students.delete")}
                  </Button>
                )}
              </section>
            </div>

            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle>{t("admin.students.deleteTitle", { name })}</DialogTitle>
                  <DialogDescription>{t("admin.students.deleteText")}</DialogDescription>
                </DialogHeader>
                <DialogFooter className="gap-2">
                  <Button variant="outline" className="rounded-full" onClick={() => setConfirmDelete(false)}>{t("admin.common.cancel")}</Button>
                  <Button variant="destructive" className="rounded-full" disabled={remove.isPending} onClick={() => remove.mutate()}>{t("admin.students.deleteConfirm")}</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

const Students = ({ onMessage }: { onMessage: (userId: number) => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "student" | "manager" | "confirmatrice">("all");
  const [open, setOpen] = useState<number | null>(null);
  const { data, isLoading } = useApi<UserRow[]>(["admin", "users"], "/api/users/");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? [])
      .filter((u) => filter === "all" || u.role === filter)
      .filter((u) => !needle || [u.full_name, u.username, u.email, u.phone].some((v) => (v || "").toLowerCase().includes(needle)))
      .sort((a, b) => b.date_joined.localeCompare(a.date_joined));
  }, [data, q, filter]);
  const byRole = (r: string) => data?.filter((u) => u.role === r).length ?? 0;
  const counts = { all: data?.length ?? 0, student: byRole("student"), manager: byRole("manager"), confirmatrice: byRole("confirmatrice") };

  return (
    <div>
      <SectionHeader title={t("admin.students.title")} help={t("admin.students.help")} />
      <Panel flush>
        <div className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-4 border-b border-[#F0E4DF]">
          <div className="relative flex-1 min-w-[14rem]">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.students.search")} aria-label={t("admin.students.search")} className="ps-9 rounded-full bg-[#F7F1EE] border-0" />
          </div>
          <div className="flex gap-1 text-sm" role="group">
            {(["all", "student", "manager", "confirmatrice"] as const).map((v) => (
              <button key={v} type="button" onClick={() => setFilter(v)} aria-pressed={filter === v}
                className={cn("rounded-full px-3 py-1.5", filter === v ? "bg-[#5A1A2B] text-[#F7F1EE]" : "text-muted-foreground hover:bg-[#F7F1EE]")}>
                {t(`admin.students.filter.${v}`)} <span className="opacity-70 tabular-nums">{counts[v]}</span>
              </button>
            ))}
          </div>
        </div>
        {isLoading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : rows.length === 0 ? (
          <Empty icon={<Users className="h-6 w-6" />} title={q ? t("admin.students.noMatch") : t("admin.students.emptyTitle")} text={q ? undefined : t("admin.students.emptyText")} />
        ) : (
          <ul>
            {rows.map((u) => {
              const name = u.full_name || u.username;
              return (
                <li key={u.id} className="border-b border-[#F6EDE9] last:border-0">
                  <button type="button" onClick={() => setOpen(u.id)} className="flex w-full items-center gap-4 px-4 sm:px-6 py-3 text-start hover:bg-[#FBF7F5]">
                    <Avatar name={name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{name}</span>
                      <span className="block truncate text-sm text-muted-foreground" dir="ltr">{u.email}</span>
                    </span>
                    <span className="hidden md:block text-sm text-muted-foreground w-36 truncate" dir="ltr">{u.phone || "—"}</span>
                    {u.role !== "student" && <span className="hidden sm:inline rounded-full bg-[#F6EBD6] px-2.5 py-0.5 text-xs text-[#7A5517]">{t(`admin.roles.${u.role}`)}</span>}
                    <span className="text-sm text-muted-foreground whitespace-nowrap w-28 text-end">{f.date(u.date_joined)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <StudentDrawer userId={open} onClose={() => setOpen(null)} onMessage={(id) => { setOpen(null); onMessage(id); }} />
    </div>
  );
};

export default Students;
