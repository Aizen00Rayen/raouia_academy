import { FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { CourseFile } from "@/pages/Courses";

/** The course's downloadable PDFs (e.g. Raouia's guide). Links are signed per student. */
const CourseFiles = ({ files, courseId }: { files?: CourseFile[]; courseId?: number }) => {
  const { t } = useTranslation();
  const available = (files ?? []).filter((f) => f.download_url).sort((a, b) => a.order - b.order);
  const locked = (files ?? []).length > 0 && available.length === 0;
  if (locked) {
    // The PDF book comes with the "course + book" offers: offer the upgrade.
    return (
      <section className="rounded-xl border border-dashed border-border bg-card p-4">
        <h3 className="font-semibold text-base">{t("studentDashboard.player.bookLockedTitle")}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("studentDashboard.player.bookLockedText")}</p>
        {courseId && <Link to={`/courses/${courseId}?offer=book`} className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{t("offers.upgradeCta")}</Link>}
      </section>
    );
  }
  if (available.length === 0) return null;
  return (
    <section className="rounded-xl border border-border bg-card p-4" aria-labelledby="course-files-title">
      <h3 id="course-files-title" className="font-semibold text-base mb-3">{t("studentDashboard.player.filesTitle")}</h3>
      <ul className="space-y-2">
        {available.map((f) => (
          <li key={f.id}>
            <a
              href={f.download_url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted transition-colors"
            >
              <FileText className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
              <span className="flex-1 text-sm font-medium">{f.title}</span>
              <span className="text-xs text-primary font-semibold">{t("studentDashboard.player.openFile")}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default CourseFiles;
