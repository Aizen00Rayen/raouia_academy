// Admin editor for a course's structure: modules (chapters), which lesson sits
// in which module, and the PDF supports students can download.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FileText, FolderPlus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { Course } from "@/pages/admin/shared";

const auth = () => ({ Authorization: `Bearer ${localStorage.getItem("access_token")}` });

interface Props {
  course: Course;
  /** Called with the fresh course after every change. */
  onCourseUpdated: (course: Course) => void;
}

const CourseStructureEditor = ({ course, onCourseUpdated }: Props) => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [moduleTitle, setModuleTitle] = useState("");
  const [pdfTitle, setPdfTitle] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const modules = [...(course.modules ?? [])].sort((a, b) => a.order - b.order);
  const attachments = [...(course.attachments ?? [])].sort((a, b) => a.order - b.order);
  const lessons = [...(course.videos ?? [])].sort((a, b) => a.order - b.order);

  const refresh = async () => {
    const r = await fetch(`/api/courses/${course.id}/`, { headers: auth() });
    if (r.ok) onCourseUpdated(await r.json());
  };

  const run = async (request: () => Promise<Response>, successKey: string) => {
    setBusy(true);
    try {
      const r = await request();
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        const detail = typeof data === "object" ? Object.values(data).flat().join(" ") : "";
        toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: detail || t("adminDashboard.structure.saveError") });
        return false;
      }
      await refresh();
      toast({ title: t(successKey) });
      return true;
    } catch {
      toast({ variant: "destructive", title: t("adminDashboard.common.error"), description: t("adminDashboard.structure.saveError") });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const json = (method: string, body: unknown) => ({
    method,
    headers: { ...auth(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const addModule = async () => {
    const title = moduleTitle.trim();
    if (!title) return;
    const ok = await run(
      () => fetch("/api/modules/", json("POST", { course: course.id, title, order: modules.length + 1 })),
      "adminDashboard.structure.moduleAdded",
    );
    if (ok) setModuleTitle("");
  };

  const renameModule = (id: number, title: string) =>
    run(() => fetch(`/api/modules/${id}/`, json("PATCH", { title })), "adminDashboard.structure.saved");

  const deleteModule = (id: number) => {
    if (!window.confirm(t("adminDashboard.structure.confirmDeleteModule"))) return;
    run(() => fetch(`/api/modules/${id}/`, { method: "DELETE", headers: auth() }), "adminDashboard.structure.deleted");
  };

  const assignLesson = (lessonId: number, moduleId: string) =>
    run(
      () => fetch(`/api/video-lessons/${lessonId}/`, json("PATCH", { module: moduleId ? Number(moduleId) : null })),
      "adminDashboard.structure.saved",
    );

  const uploadPdf = async () => {
    if (!pdfTitle.trim() || !pdfFile) return;
    const form = new FormData();
    form.append("course", String(course.id));
    form.append("title", pdfTitle.trim());
    form.append("order", String(attachments.length + 1));
    form.append("file", pdfFile);
    const ok = await run(
      () => fetch("/api/course-attachments/", { method: "POST", headers: auth(), body: form }),
      "adminDashboard.structure.pdfAdded",
    );
    if (ok) {
      setPdfTitle("");
      setPdfFile(null);
    }
  };

  const deletePdf = (id: number) => {
    if (!window.confirm(t("adminDashboard.structure.confirmDeletePdf"))) return;
    run(() => fetch(`/api/course-attachments/${id}/`, { method: "DELETE", headers: auth() }), "adminDashboard.structure.deleted");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2 mb-6">
      {/* Modules and lesson assignment */}
      <section className="rounded-xl border border-border bg-background p-4">
        <h5 className="font-semibold text-sm mb-1">{t("adminDashboard.structure.modulesHeading")}</h5>
        <p className="text-xs text-muted-foreground mb-4">{t("adminDashboard.structure.modulesHint")}</p>

        <ul className="space-y-2 mb-3">
          {modules.map((m) => (
            <li key={m.id} className="flex gap-2">
              <Input
                defaultValue={m.title}
                aria-label={t("adminDashboard.structure.moduleTitle")}
                onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== m.title && renameModule(m.id, e.target.value.trim())}
              />
              <Button variant="ghost" size="icon" onClick={() => deleteModule(m.id)} disabled={busy} aria-label={t("adminDashboard.structure.deleteModule")}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Input
            placeholder={t("adminDashboard.structure.newModulePlaceholder")}
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addModule()}
          />
          <Button onClick={addModule} disabled={busy || !moduleTitle.trim()} className="gap-2 shrink-0">
            <FolderPlus className="h-4 w-4" /> {t("adminDashboard.structure.addModule")}
          </Button>
        </div>

        {modules.length > 0 && lessons.length > 0 && (
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-xs font-semibold text-muted-foreground mb-2">{t("adminDashboard.structure.lessonsInModules")}</p>
            <ul className="space-y-2">
              {lessons.map((l) => (
                <li key={l.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{l.order}. {l.title}</span>
                  <select
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm max-w-[50%]"
                    value={l.module ?? ""}
                    onChange={(e) => assignLesson(l.id, e.target.value)}
                    disabled={busy}
                    aria-label={t("adminDashboard.structure.moduleFor", { title: l.title })}
                  >
                    <option value="">{t("adminDashboard.structure.noModule")}</option>
                    {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* PDF supports */}
      <section className="rounded-xl border border-border bg-background p-4">
        <h5 className="font-semibold text-sm mb-1">{t("adminDashboard.structure.pdfHeading")}</h5>
        <p className="text-xs text-muted-foreground mb-4">{t("adminDashboard.structure.pdfHint")}</p>

        {attachments.length === 0 ? (
          <p className="text-sm text-muted-foreground mb-3">{t("adminDashboard.structure.noPdf")}</p>
        ) : (
          <ul className="space-y-2 mb-3">
            {attachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-sm">
                <FileText className="h-4 w-4 text-primary shrink-0" />
                {a.download_url ? (
                  <a href={a.download_url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate underline underline-offset-2">{a.title}</a>
                ) : (
                  <span className="flex-1 truncate">{a.title}</span>
                )}
                <Button variant="ghost" size="icon" onClick={() => deletePdf(a.id)} disabled={busy} aria-label={t("adminDashboard.structure.deletePdf")}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-2">
          <Input placeholder={t("adminDashboard.structure.pdfTitlePlaceholder")} value={pdfTitle} onChange={(e) => setPdfTitle(e.target.value)} />
          <Input type="file" accept="application/pdf,.pdf" onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)} className="cursor-pointer file:cursor-pointer" />
          <Button onClick={uploadPdf} disabled={busy || !pdfTitle.trim() || !pdfFile} className="gap-2">
            <Upload className="h-4 w-4" /> {t("adminDashboard.structure.uploadPdf")}
          </Button>
        </div>
      </section>
    </div>
  );
};

export default CourseStructureEditor;
