import { FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CourseFile } from "@/pages/Courses";

/** The course's downloadable PDFs (e.g. Raouia's guide). Links are signed per student. */
const CourseFiles = ({ files }: { files?: CourseFile[] }) => {
  const { t } = useTranslation();
  const available = (files ?? []).filter((f) => f.download_url).sort((a, b) => a.order - b.order);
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
