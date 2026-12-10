import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpenText, Clapperboard, Eye, ImagePlus, Loader2, Plus, Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import CourseStructureEditor from "@/components/admin/CourseStructureEditor";
import { api, ApiError, errorText, useApi } from "../api";
import { Empty, Panel, SectionHeader, Skeleton, StatusPill, useFormat } from "../ui";
import type { Course, Lesson } from "../types";

const field = "w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

const duration = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

/** Upload with progress (fetch can't report upload progress). */
function uploadWithProgress(url: string, form: FormData, onProgress: (pct: number) => void) {
  return new Promise<unknown>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${localStorage.getItem("access_token") ?? ""}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const data = (() => { try { return JSON.parse(xhr.responseText); } catch { return null; } })();
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(xhr.status, errorText(data) || `HTTP ${xhr.status}`, data));
    };
    xhr.onerror = () => reject(new ApiError(0, "network", null));
    xhr.send(form);
  });
}

const readDuration = (file: File) => new Promise<number>((resolve) => {
  const v = document.createElement("video");
  v.preload = "metadata";
  v.src = URL.createObjectURL(file);
  v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(Math.round(v.duration) || 0); };
  v.onerror = () => resolve(0);
});

const DetailsForm = ({ course, onSaved }: { course: Course; onSaved: (c: Course) => void }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const { toast } = useToast();
  const [form, setForm] = useState({ title: "", description: "", price: "", priceBook: "", priceCoaching: "", coachingDays: "30", featured: false, discount: "0", certificate: "", duration: "" });
  const [cover, setCover] = useState<File | null>(null);
  useEffect(() => {
    const whole = (v?: string | null) => (v == null || v === "" ? "" : String(Math.round(Number(v))));
    setForm({ title: course.title, description: course.description, price: whole(course.price_dzd),
      priceBook: whole(course.price_book_dzd), priceCoaching: whole(course.price_coaching_dzd),
      coachingDays: String(course.coaching_days ?? 30), featured: !!course.is_featured,
      discount: String(course.discount_percent ?? 0), certificate: course.certificate_title ?? "", duration: course.duration ?? "" });
    setCover(null);
  }, [course.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append("title", form.title.trim());
      fd.append("description", form.description.trim());
      fd.append("price_dzd", form.price);
      // An empty price takes the offer off sale.
      fd.append("price_book_dzd", form.priceBook);
      fd.append("price_coaching_dzd", form.priceCoaching);
      fd.append("coaching_days", form.coachingDays || "30");
      fd.append("is_featured", form.featured ? "true" : "false");
      fd.append("discount_percent", form.discount || "0");
      fd.append("certificate_title", form.certificate.trim());
      fd.append("duration", form.duration.trim());
      if (cover) fd.append("cover_image", cover);
      return api<Course>(`/api/courses/${course.id}/`, "PATCH", { form: fd });
    },
    onSuccess: (c) => { toast({ title: t("admin.course.saved") }); onSaved(c); setCover(null); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message }),
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form className="grid md:grid-cols-[1fr_15rem] gap-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium" htmlFor="c-title">{t("admin.course.fTitle")}</label>
          <input id="c-title" className={cn(field, "mt-1.5")} value={form.title} onChange={set("title")} required maxLength={255} dir="auto" />
        </div>
        <div>
          <label className="text-sm font-medium" htmlFor="c-desc">{t("admin.course.fDescription")}</label>
          <textarea id="c-desc" rows={5} className={cn(field, "mt-1.5 leading-relaxed")} value={form.description} onChange={set("description")} required dir="auto" />
        </div>
        <fieldset className="rounded-2xl bg-[#FBF7F5] p-4 ring-1 ring-[#EADDD7]">
          <legend className="px-1 text-sm font-semibold">{t("admin.course.offersTitle")}</legend>
          <p className="text-xs text-muted-foreground mb-3">{t("admin.course.offersHelp")}</p>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="text-sm font-medium" htmlFor="c-price">{t("offers.name.course")}</label>
              <input id="c-price" type="number" min={1000} step={100} className={cn(field, "mt-1.5")} value={form.price} onChange={set("price")} required dir="ltr" />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="c-price-book">{t("offers.name.book")}</label>
              <input id="c-price-book" type="number" min={1000} step={100} className={cn(field, "mt-1.5")} value={form.priceBook} onChange={set("priceBook")} placeholder={t("admin.course.notOnSale")} dir="ltr" />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="c-price-coaching">{t("offers.name.coaching")}</label>
              <input id="c-price-coaching" type="number" min={1000} step={100} className={cn(field, "mt-1.5")} value={form.priceCoaching} onChange={set("priceCoaching")} placeholder={t("admin.course.notOnSale")} dir="ltr" />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 text-sm">
              {t("admin.course.coachingDays")}
              <input type="number" min={1} max={365} className={cn(field, "w-20")} value={form.coachingDays} onChange={set("coachingDays")} dir="ltr" />
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} className="h-4 w-4 accent-[#5A1A2B]" />
              {t("admin.course.featured")}
            </label>
          </div>
        </fieldset>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium" htmlFor="c-disc">{t("admin.course.fDiscount")}</label>
            <input id="c-disc" type="number" min={0} max={100} className={cn(field, "mt-1.5")} value={form.discount} onChange={set("discount")} dir="ltr" />
          </div>
          <div>
            <p className="text-sm font-medium">{t("admin.course.fFinal")}</p>
            <p className="mt-1.5 rounded-xl bg-[#F7F1EE] px-3.5 py-2.5 text-sm font-semibold text-primary">{f.money(course.discounted_price)}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium" htmlFor="c-cert">{t("admin.course.fCertificate")}</label>
            <input id="c-cert" className={cn(field, "mt-1.5")} value={form.certificate} onChange={set("certificate")} maxLength={255} dir="auto" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="c-dur">{t("admin.course.fDuration")}</label>
            <input id="c-dur" className={cn(field, "mt-1.5")} value={form.duration} onChange={set("duration")} maxLength={100} placeholder="7 h" dir="auto" />
          </div>
        </div>
        <Button type="submit" disabled={save.isPending} className="rounded-full px-6">
          {save.isPending && <Loader2 className="h-4 w-4 animate-spin me-2" />}{t("admin.course.save")}
        </Button>
      </div>
      <div>
        <p className="text-sm font-medium">{t("admin.course.fCover")}</p>
        <label className="mt-1.5 group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-[#F3E7E2] ring-1 ring-[#EADDD7] cursor-pointer focus-within:ring-2 focus-within:ring-ring">
          {(cover || course.cover_image) ? (
            <img src={cover ? URL.createObjectURL(cover) : course.cover_image!} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-muted-foreground"><ImagePlus className="h-8 w-8" /></span>
          )}
          <span className="absolute inset-x-3 bottom-3 rounded-full bg-white/90 px-3 py-1.5 text-center text-sm opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
            {t("admin.course.changeCover")}
          </span>
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
        </label>
        <p className="mt-2 text-xs text-muted-foreground">{t("admin.course.coverHint")}</p>
      </div>
    </form>
  );
};

const LessonUpload = ({ course, onDone }: { course: Course; onDone: () => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const submit = async () => {
    if (!file || !title.trim()) return;
    setProgress(0);
    try {
      const fd = new FormData();
      fd.append("course", String(course.id));
      fd.append("title", title.trim());
      fd.append("video_file", file);
      fd.append("duration_seconds", String(await readDuration(file)));
      fd.append("order", String((course.videos?.length ?? 0) + 1));
      if (moduleId) fd.append("module", moduleId);
      await uploadWithProgress("/api/video-lessons/", fd, setProgress);
      toast({ title: t("admin.course.lessonAdded") });
      setTitle(""); setFile(null); setModuleId("");
      onDone();
    } catch (e) {
      toast({ variant: "destructive", title: t("admin.course.uploadFailed"), description: (e as Error).message });
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="rounded-2xl border border-dashed border-[#D9BFB6] bg-[#FBF7F5] p-4 sm:p-5">
      <p className="font-medium flex items-center gap-2"><Upload className="h-4 w-4 text-primary" />{t("admin.course.addLesson")}</p>
      <div className="mt-3 grid md:grid-cols-[1fr_12rem] gap-3">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("admin.course.lessonTitle")} aria-label={t("admin.course.lessonTitle")} maxLength={255} className="rounded-xl bg-card" dir="auto" />
        <select value={moduleId} onChange={(e) => setModuleId(e.target.value)} aria-label={t("admin.course.module")} className={field}>
          <option value="">{t("admin.course.noModule")}</option>
          {[...(course.modules ?? [])].sort((a, b) => a.order - b.order).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-card px-4 py-2 text-sm ring-1 ring-[#EADDD7] hover:bg-[#F7F1EE] focus-within:ring-2 focus-within:ring-ring">
          <Clapperboard className="h-4 w-4 text-primary" />
          <span className="max-w-[16rem] truncate">{file ? file.name : t("admin.course.pickVideo")}</span>
          <input type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <Button onClick={submit} disabled={!file || !title.trim() || progress !== null} className="rounded-full">
          {progress !== null ? t("admin.course.uploading", { pct: progress }) : t("admin.course.upload")}
        </Button>
      </div>
      {progress !== null && (
        <div className="mt-3 h-1.5 rounded-full bg-[#EFE2DD] overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-[#5A1A2B] transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{t("admin.course.videoHint")}</p>
    </div>
  );
};

const LessonList = ({ course, refresh }: { course: Course; refresh: () => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const lessons = [...(course.videos ?? [])].sort((a, b) => a.order - b.order || a.id - b.id);
  const modules = Object.fromEntries((course.modules ?? []).map((m) => [m.id, m.title]));
  const fail = (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message });

  const move = useMutation({
    mutationFn: ({ index, dir }: { index: number; dir: -1 | 1 }) => {
      const next = [...lessons];
      const [item] = next.splice(index, 1);
      next.splice(index + dir, 0, item);
      return api("/api/video-lessons/reorder/", "POST", { json: { updates: next.map((l, i) => ({ id: l.id, order: i + 1 })) } });
    },
    onSuccess: refresh, onError: fail,
  });
  const preview = useMutation({
    mutationFn: (l: Lesson) => api(`/api/video-lessons/${l.id}/${l.is_free_preview ? "unset_preview" : "set_preview"}/`, "POST"),
    onSuccess: refresh, onError: fail,
  });
  const remove = useMutation({
    mutationFn: (l: Lesson) => api(`/api/video-lessons/${l.id}/`, "DELETE"),
    onSuccess: () => { toast({ title: t("admin.course.lessonDeleted") }); refresh(); }, onError: fail,
  });
  const total = lessons.reduce((s, l) => s + (l.duration_seconds || 0), 0);

  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">{t("admin.course.lessonCount", { count: lessons.length, time: duration(total) })}</p>
      {lessons.length === 0 ? (
        <Empty icon={<Clapperboard className="h-6 w-6" />} title={t("admin.course.noLessons")} text={t("admin.course.noLessonsText")} />
      ) : (
        <ol className="divide-y divide-[#F0E4DF] rounded-2xl ring-1 ring-[#EADDD7] bg-card">
          {lessons.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 px-3 sm:px-4 py-3">
              <span className="font-display text-xl text-[#B4786C] w-7 text-center">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" dir="auto">{l.title}</p>
                <p className="text-xs text-muted-foreground">
                  <span dir="ltr">{duration(l.duration_seconds)}</span>
                  {l.module && modules[l.module] ? ` · ${modules[l.module]}` : ""}
                  {l.is_free_preview ? ` · ${t("admin.course.freePreview")}` : ""}
                </p>
              </div>
              <div className="flex items-center">
                <a href={l.stream_url} target="_blank" rel="noopener noreferrer" className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-[#F7F1EE]" title={t("admin.course.watch")}>
                  <Eye className="h-4 w-4" /><span className="sr-only">{t("admin.course.watch")}</span>
                </a>
                <button type="button" onClick={() => preview.mutate(l)} aria-pressed={l.is_free_preview}
                  className={cn("grid h-9 w-9 place-items-center rounded-full hover:bg-[#F7F1EE]", l.is_free_preview ? "text-[#C9A46A]" : "text-muted-foreground")}
                  title={l.is_free_preview ? t("admin.course.unsetPreview") : t("admin.course.setPreview")}>
                  <Star className={cn("h-4 w-4", l.is_free_preview && "fill-current")} />
                  <span className="sr-only">{l.is_free_preview ? t("admin.course.unsetPreview") : t("admin.course.setPreview")}</span>
                </button>
                <button type="button" disabled={i === 0 || move.isPending} onClick={() => move.mutate({ index: i, dir: -1 })}
                  className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-[#F7F1EE] disabled:opacity-30" title={t("admin.course.moveUp")}>
                  <ArrowUp className="h-4 w-4" /><span className="sr-only">{t("admin.course.moveUp")}</span>
                </button>
                <button type="button" disabled={i === lessons.length - 1 || move.isPending} onClick={() => move.mutate({ index: i, dir: 1 })}
                  className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-[#F7F1EE] disabled:opacity-30" title={t("admin.course.moveDown")}>
                  <ArrowDown className="h-4 w-4" /><span className="sr-only">{t("admin.course.moveDown")}</span>
                </button>
                <button type="button" onClick={() => window.confirm(t("admin.course.confirmDeleteLesson", { title: l.title })) && remove.mutate(l)}
                  className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-[#F6E1E1] hover:text-destructive" title={t("admin.course.deleteLesson")}>
                  <Trash2 className="h-4 w-4" /><span className="sr-only">{t("admin.course.deleteLesson")}</span>
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

const NewCourseDialog = ({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (c: Course) => void }) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const create = useMutation({
    mutationFn: () => api<Course>("/api/courses/", "POST", { json: { title: title.trim(), price_dzd: price, description: title.trim(), status: "draft" } }),
    onSuccess: (c) => { onCreated(c); onOpenChange(false); setTitle(""); setPrice(""); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message }),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{t("admin.course.newTitle")}</DialogTitle></DialogHeader>
        <form id="new-course" className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <div>
            <label className="text-sm font-medium" htmlFor="n-title">{t("admin.course.fTitle")}</label>
            <input id="n-title" className={cn(field, "mt-1.5")} value={title} onChange={(e) => setTitle(e.target.value)} required dir="auto" />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="n-price">{t("admin.course.fPrice")}</label>
            <input id="n-price" type="number" min={1000} step={100} className={cn(field, "mt-1.5")} value={price} onChange={(e) => setPrice(e.target.value)} required dir="ltr" />
          </div>
          <p className="text-sm text-muted-foreground">{t("admin.course.newHint")}</p>
        </form>
        <DialogFooter>
          <Button type="submit" form="new-course" disabled={create.isPending} className="rounded-full">{t("admin.course.create")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const TABS = ["lessons", "structure", "details"] as const;

const CourseStudio = () => {
  const { t } = useTranslation();
  const f = useFormat();
  const qc = useQueryClient();
  const { toast } = useToast();
  const list = useApi<Course[]>(["admin", "courses"], "/api/courses/");
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("lessons");
  const [creating, setCreating] = useState(false);
  const courses = list.data ?? [];
  const current = courses.find((c) => c.id === selected) ?? courses[0];

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "courses"] });
  const replace = (c: Course) => qc.setQueryData<Course[]>(["admin", "courses"], (old) => old?.map((x) => (x.id === c.id ? c : x)));

  const publish = useMutation({
    mutationFn: (c: Course) => api<Course>(`/api/courses/${c.id}/`, "PATCH", { json: { status: c.status === "approved" ? "draft" : "approved" } }),
    onSuccess: (c) => { replace(c); toast({ title: c.status === "approved" ? t("admin.course.published") : t("admin.course.unpublished") }); },
    onError: (e: Error) => toast({ variant: "destructive", title: t("admin.common.error"), description: e.message }),
  });

  if (list.isLoading) return <div className="space-y-6"><Skeleton className="h-12 w-72" /><Skeleton className="h-64" /></div>;

  return (
    <div>
      <SectionHeader title={t("admin.course.title")} help={t("admin.course.help")}
        actions={<Button variant="outline" onClick={() => setCreating(true)} className="rounded-full gap-2"><Plus className="h-4 w-4" />{t("admin.course.new")}</Button>} />

      {!current ? (
        <Panel><Empty icon={<BookOpenText className="h-6 w-6" />} title={t("admin.course.emptyTitle")} text={t("admin.course.emptyText")}
          action={<Button onClick={() => setCreating(true)} className="rounded-full">{t("admin.course.new")}</Button>} /></Panel>
      ) : (
        <>
          {courses.length > 1 && (
            <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={t("admin.course.pick")}>
              {courses.map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={c.id === current.id} onClick={() => setSelected(c.id)}
                  className={cn("shrink-0 rounded-full px-4 py-2 text-sm max-w-[18rem] truncate", c.id === current.id ? "bg-[#5A1A2B] text-[#F7F1EE]" : "bg-card ring-1 ring-[#E7D9D3] hover:bg-[#FBF7F5]")}>
                  {c.title}
                </button>
              ))}
            </div>
          )}

          {/* Course header card */}
          <div className="rounded-[1.5rem] overflow-hidden bg-card ring-1 ring-[#E7D9D3] grid sm:grid-cols-[11rem_1fr]">
            <div className="bg-[#EFE2DD] aspect-[4/3] sm:aspect-auto">
              {current.cover_image ? <img src={current.cover_image} alt="" className="h-full w-full object-cover" /> : <div className="h-full grid place-items-center text-[#B4786C]"><BookOpenText className="h-8 w-8" /></div>}
            </div>
            <div className="p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-2xl leading-snug" dir="auto">{current.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("admin.course.summary", { lessons: current.videos?.length ?? 0, modules: current.modules?.length ?? 0, files: current.attachments?.length ?? 0 })}
                  </p>
                </div>
                <StatusPill status={current.status === "approved" ? "approved" : "draft"} label={current.status === "approved" ? t("admin.course.live") : t("admin.course.draft")} />
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-auto">
                <p className="font-display text-2xl text-primary">{f.money(current.discounted_price)}</p>
                {current.discount_percent > 0 && <p className="text-sm text-muted-foreground line-through">{f.money(current.price_dzd)}</p>}
                <div className="ms-auto flex gap-2">
                  {current.status === "approved" && (
                    <a href={`/courses/${current.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-full px-4 py-2 text-sm ring-1 ring-[#E7D9D3] hover:bg-[#F7F1EE]">{t("admin.course.viewPage")}</a>
                  )}
                  <Button onClick={() => publish.mutate(current)} disabled={publish.isPending} variant={current.status === "approved" ? "outline" : "default"} className="rounded-full">
                    {current.status === "approved" ? t("admin.course.unpublish") : t("admin.course.publish")}
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex gap-1 border-b border-[#E7D9D3]" role="tablist">
            {TABS.map((id) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={cn("relative px-4 py-3 text-sm", tab === id ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground")}>
                {t(`admin.course.tabs.${id}`)}
                {tab === id && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-[#C9A46A]" />}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {tab === "lessons" && (
              <div className="space-y-5">
                <LessonUpload course={current} onDone={refresh} />
                <LessonList course={current} refresh={refresh} />
              </div>
            )}
            {tab === "structure" && <Panel><div className="pt-5"><CourseStructureEditor course={current} onCourseUpdated={replace} /></div></Panel>}
            {tab === "details" && <Panel><div className="pt-5"><DetailsForm course={current} onSaved={replace} /></div></Panel>}
          </div>
        </>
      )}
      <NewCourseDialog open={creating} onOpenChange={setCreating} onCreated={(c) => { refresh(); setSelected(c.id); setTab("details"); }} />
    </div>
  );
};

export default CourseStudio;
